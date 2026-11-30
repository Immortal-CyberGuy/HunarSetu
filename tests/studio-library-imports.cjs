const {developerSetting} = require('../scripts/developer-settings.cjs');
// With HUNARSETU_REAL_LIBRARY=1 the second import calls Google for a public shirt-folding tutorial in Hindi.
const assert = require('node:assert/strict');
const {chromium} = require(developerSetting('PLAYWRIGHT_MODULE') || 'playwright');
const base = developerSetting('STUDIO_URL') || 'http://127.0.0.1:3000';
const shirt = 'uz6rjbw0ZA0', garden = 'xkM2CJf9hiM';
const real = developerSetting('REAL_LIBRARY') === '1';

function fixture(videoId){
  const hindi=videoId===shirt;
  const instructions=hindi?['शर्ट को समतल रखें।','कंधे और बीच का हिस्सा पकड़ें।']:['Fill the tray with compost.','Place seeds in the tray.'];
  return {
    title:hindi?'शर्ट मोड़ना':'Sow aubergine seeds',language:hindi?'hi':'en',
    tutorial:{kind:'youtube',sourceLabel:'AI-derived from video narration',videoId,materials:[],gaps:[],engine:'gemini'},
    groups:instructions.map((transcript,i)=>({source:'tutorial',transcript,sourceEvidence:{
      kind:'narration',text:i?'Perform the second action.':'Lay it flat.',visualCue:'',lines:null,start:8+4*i,end:11+4*i
    }}))
  };
}

async function run(){
  const browser=await chromium.launch({headless:true,...(developerSetting('CHROMIUM')?{executablePath:developerSetting('CHROMIUM')}:{}),
    args:['--disable-webgl','--disable-gpu','--autoplay-policy=no-user-gesture-required']});
  let page,phase='home';
  try{
    const context=await browser.newContext({viewport:{width:1050,height:850}});
    const calls=[];
    await context.route('**/api/tutorials/import',route=>{
      const request=route.request().postDataJSON();
      const id=new URL(request.url).searchParams.get('v');
      calls.push([id,request.language]);
      if(real && id===shirt)return route.continue();
      return route.fulfill({json:fixture(id)});
    });
    page=await context.newPage();page.setDefaultTimeout(50000);
    const uncaught=[];page.on('pageerror',e=>uncaught.push(e.message));
    const action=key=>page.locator('[data-tutorial='+key+']');
    const currentStage=()=>page.locator('#tutorial-import-dialog [aria-current=step]').getAttribute('data-import-stage');
    const card=id=>page.locator('.library-lesson[data-book-id="'+id+'"]');
    const importFromHome=async(url,language)=>{
      await page.locator('main [data-action=open-import]').first().click();
      const dialog=page.locator('#tutorial-import-dialog:modal');
      await dialog.locator('#tutorial-url').fill(url);
      await dialog.locator('#tutorial-language').selectOption(language);
      await dialog.locator('[data-tutorial=generate]').click();
    };
    await page.goto(base,{waitUntil:'domcontentloaded',timeout:120000});
    await importFromHome('https://youtu.be/'+garden,'en');
    await action('preview').waitFor({timeout:100000});
    assert.equal(await currentStage(),'1');
    await action('save').click();await action('saved').waitFor();
    assert.equal(await currentStage(),'2');
    await action('another').click();
    assert.equal(await currentStage(),'0');
    phase='public video in Hindi';
    await page.locator('#tutorial-url').fill('https://youtu.be/'+shirt);
    await page.locator('#tutorial-language').selectOption('hi');
    await action('generate').click();await action('preview').waitFor({timeout:198000});
    const title=await page.locator('#tutorial-title').inputValue();
    const lines=await action('step-text').evaluateAll(nodes=>nodes.map(el=>el.value));
    assert.ok(lines.length>=2);assert.ok(lines.every(line=>/[\u0900-\u097f]/.test(line)));
    const anchors=await action('preview').locator('a[data-tutorial=source]').evaluateAll(nodes=>nodes.map(el=>el.href));
    assert.ok(anchors.length>=2 && anchors.every(url=>url.includes(shirt)&&url.includes('t=')));
    await action('save').click();await action('saved').waitFor();await action('library').click();
    phase='library and progress';
    const saved=page.locator('.library-lesson').filter({hasText:title});
    await saved.waitFor();
    const shirtBook=await saved.getAttribute('data-book-id');
    assert.match(await saved.locator('.library-language').textContent(),/YouTube/);
    assert.equal(await saved.locator('.library-video-cover').count(),1);
    await page.reload({waitUntil:'domcontentloaded',timeout:120000});await card(shirtBook).waitFor();
    assert.equal(await page.locator('.library-lesson').filter({hasText:'Sow aubergine seeds'}).count(),1);
    assert.equal(await card(shirtBook).getAttribute('data-open-tutorial'),'true');
    await card(shirtBook).locator('a.library-link').click();
    await page.locator('[data-action=start-text-mode]').click();
    await page.locator('.group-index').waitFor();
    await page.locator('[data-action=done]').click();
    await page.waitForFunction(()=>document.querySelector('#confirmed')?.textContent==='1');
    await page.locator('#nav a[href="#lessons"]').click();await card(shirtBook).waitFor();
    assert.match(await card(shirtBook).locator('.library-progress').textContent(),/1/);
    phase='reopen and reuse';
    await page.locator('#nav a[href="#home"]').click();
    await importFromHome('https://www.youtube.com/watch?v='+shirt,'hi');
    await action('saved').waitFor();
    await action('overview').click();await page.locator('[data-action=start-text-mode]').click();
    await page.locator('.group-index').waitFor();
    assert.equal(await page.locator('#confirmed').innerText(),'1');
    assert.match(await page.locator('.group-index').innerText(),/2\s*\//);
    assert.deepEqual(calls,[[garden,'en'],[shirt,'hi']]);assert.deepEqual(uncaught,[]);
    console.log('PASS:',real?'real public video':'controlled video',JSON.stringify({title,steps:lines.length,sourceMoments:anchors.map(url=>new URL(url).searchParams.get('t'))}),
      'two saved cards, thumbnail, reload, checkpoint and equivalent-link reuse');
  }catch(e){
    const status=await page?.locator('[data-tutorial=status]').first().textContent({timeout:600}).catch(()=>'');
    throw Error(phase+' / '+e.message+' / '+(status||''));
  }finally{await browser.close();}
}
run().catch(e=>{console.error(e.message);process.exitCode=1;});
