const {developerSetting} = require('../scripts/developer-settings.cjs');
/* Isolated browser regression for the importer. The composed studio suite covers its dashboard entry. */
const assert=require('node:assert/strict');
const {chromium}=require(developerSetting('PLAYWRIGHT_MODULE')||'playwright');
const fs=require('node:fs/promises');
const path=require('node:path');
const host=developerSetting('STUDIO_URL')||'http://127.0.0.1:3000';
const sample={
  title:'Paper sleeve',language:'en',tutorial:{kind:'captions',sourceLabel:'Supplied transcript',
    videoId:'gZQI1Z_viNg',materials:['Paper'],gaps:[],engine:'gemini'},
  groups:['Fold the sheet in half.','Press the crease.'].map((transcript,i)=>({source:'tutorial',transcript,
    sourceEvidence:{kind:'caption',text:transcript,visualCue:'',lines:[i+1,i+1],start:5+i*10,end:9+i*10}}))
};
(async()=>{
  const browser=await chromium.launch({headless:true,...(developerSetting('CHROMIUM')?{executablePath:developerSetting('CHROMIUM')}:{})});
  try{
    const ctx=await browser.newContext({viewport:{width:390,height:844}});
    // The isolated dialog test serves the current checkout even while the development backend restarts.
    await ctx.route(host+'/**',async route=>{
      const pathname=new URL(route.request().url()).pathname.slice(1);
      if(!/^[a-zA-Z0-9_/.-]+\.(?:js|css|json)$/.test(pathname)||pathname.split('/').includes('..'))return route.abort();
      try {
        const data=await fs.readFile(path.join(__dirname,'../web',pathname));
        const type=pathname.endsWith('.js')?'text/javascript':pathname.endsWith('.css')?'text/css':'application/json';
        await route.fulfill({body:data,contentType:type});
      } catch { await route.fulfill({status:404,body:'Missing test asset'}); }
    });
    await ctx.route('**/__tutorial_probe__',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width"><link rel="stylesheet" href="/tutorial-import.css"><main></main>'}));
    let requests=0;
    await ctx.route('**/api/tutorials/import',async route=>{
      requests++;const input=route.request().postDataJSON();
      if(input.url.includes('uz6rjbw0ZA0')){
        return route.fulfill({json:{...sample,title:'Fold a shirt',tutorial:{...sample.tutorial,kind:'youtube',videoId:'uz6rjbw0ZA0'}}});
      }
      if(!input.transcript)return route.fulfill({status:422,json:{detail:{code:'unavailable'}}});
      assert.ok(input.transcript.includes('Fold'));return route.fulfill({json:sample});
    });
    const page=await ctx.newPage();page.setDefaultTimeout(35000);
    const uncaught=[];page.on('pageerror',e=>uncaught.push(e.message));
    async function open(language="en",initialUrl="",generateOnOpen=false,initialLanguage=""){
      await page.evaluate(async ({language,initialUrl,generateOnOpen,initialLanguage})=>{
        const [{openTutorialImporter},{openStore},{sampleLesson}]=await Promise.all([import('/tutorial-import.js'),import('/store.js'),import('/copy.js')]);
        window.probeDb ||= await openStore(sampleLesson);
        window.tutorialResult=null;
        void openTutorialImporter({database:window.probeDb,language,initialUrl,initialLanguage,generateOnOpen,onLesson:({lesson,attempt})=>{window.tutorialResult={lesson,attempt};}}).then(result=>window.tutorialDestination=result?.destination);
      },{language,initialUrl,generateOnOpen,initialLanguage});
      await page.locator('#tutorial-import-dialog').waitFor();
    }
    const action=name=>page.locator('[data-tutorial="'+name+'"]');
    await page.goto(host+'/__tutorial_probe__');await open();
    await action('example').click();
    assert.equal(await page.locator('#tutorial-url').inputValue(),'https://www.youtube.com/watch?v=xkM2CJf9hiM');
    assert.equal(requests,0);
    assert.equal(await action('example').isVisible(),false);
    await page.locator('#tutorial-url').fill('https://youtu.be/gZQI1Z_viNg');
    await action('generate').click();await page.getByText(/Google could not open this video/).waitFor();
    await page.locator('#tutorial-file').setInputFiles({name:'fold.vtt',mimeType:'text/vtt',
      buffer:Buffer.from('WEBVTT\n\n00:00:05.000 --> 00:00:09.000\nFold the sheet in half.\n\n00:00:15.000 --> 00:00:19.000\nPress the crease.')});
    await page.getByText('Transcript loaded.').waitFor();
    const raw=await page.locator('#tutorial-transcript').inputValue();
    await action('generate').click();await action('preview').waitFor();
    assert.match(await action('source').nth(1).getAttribute('href'),/t=15s$/);
    await page.locator('#tutorial-title').fill('My fold lesson');
    await action('step-text').first().fill('Fold the sheet along its middle.');
    assert.equal(await page.locator('#tutorial-import-dialog').evaluate(el=>el.scrollWidth<=el.clientWidth+2),true);
    await action('save').click();await page.waitForFunction(()=>window.tutorialResult?.lesson?.title==='My fold lesson');
    assert.equal(await page.evaluate(()=>window.tutorialResult.lesson.groups[0].edited),true);
    await action('saved').waitFor();assert.match(await action('saved').innerText(),/Saved to your library/);
    await action('another').click();
    assert.equal(await page.locator('#tutorial-url').inputValue(),'');
    assert.equal(await page.locator('#tutorial-transcript').inputValue(),'');
    await page.locator('#tutorial-url').fill('https://youtu.be/uz6rjbw0ZA0');
    await action('generate').click();await action('preview').waitFor();
    await action('save').click();await action('saved').waitFor();
    await action('library').click();await page.waitForFunction(()=>window.tutorialDestination==='library');
    await page.reload();await open();
    const books=await page.evaluate(async()=>(await window.probeDb.learnerShelf([])).books.filter(b=>b.tutorial));
    assert.deepEqual(books.map(b=>[b.title,b.tutorial.videoId]),[['My fold lesson','gZQI1Z_viNg'],['Fold a shirt','uz6rjbw0ZA0']]);
    await page.locator('#tutorial-url').fill('https://www.youtube.com/watch?v=gZQI1Z_viNg');
    await action('transcript-toggle').click();await page.locator('#tutorial-transcript').fill(raw);await action('generate').click();
    await page.waitForFunction(()=>window.tutorialResult?.lesson?.title==='My fold lesson');
    assert.equal(requests,3);
    await action('saved').waitFor();assert.match(await action('saved').innerText(),/Already in your library/);
    await action('overview').click();await page.waitForFunction(()=>window.tutorialDestination==='overview');
    await open('en','https://youtu.be/uz6rjbw0ZA0',true);
    await action('saved').waitFor();assert.equal(requests,3);
    await action('library').click();
    await open('en','https://youtu.be/uz6rjbw0ZA0',false,'hi');
    assert.equal(await page.locator('#tutorial-language').inputValue(),'hi');
    assert.equal(await page.locator('#tutorial-import-dialog').getAttribute('lang'),'en');
    await page.keyboard.press('Escape');
    await open('ur');
    assert.equal(await page.locator('#tutorial-import-dialog').getAttribute('dir'),'rtl');
    assert.match(await page.locator('.tutorial-hint').textContent(),/منتخب/);
    await action('generate').click();
    assert.match(await action('status').textContent(),/تحریری نقل/);
    await page.keyboard.press('Escape');
    await open('hi');
    assert.match(await action('generate').textContent(),/चरण/);
    assert.match(await page.locator('.tutorial-hint').textContent(),/विश्लेषण/);
    await page.keyboard.press('Escape');assert.deepEqual(uncaught,[]);
    console.log('PASS: invalid/unavailable source, timed VTT upload, source review, editable steps, narrow layout, two consecutive imports, reloadable library metadata, home prefill language and duplicate reuse without a second model call.');
  }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
