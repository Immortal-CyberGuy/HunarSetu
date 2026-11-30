'use strict';
const {developerSetting} = require('../scripts/developer-settings.cjs');
// Browser integration of the teacher editor with a deterministic server response.
// Against a running app: node tests/lesson-take.cjs
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {chromium} = require(developerSetting('PLAYWRIGHT_MODULE') || 'playwright');

async function run() {
  const base = developerSetting('TEST_URL') || 'http://127.0.0.1:3000';
  const browser = await chromium.launch({headless:true,
    ...(developerSetting('CHROMIUM')?{executablePath:developerSetting('CHROMIUM')}:{}),
    args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--autoplay-policy=no-user-gesture-required']});
  const profile = await browser.newContext({permissions:['microphone']});
  const page = await profile.newPage();
  page.setDefaultTimeout(35000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  let failNext=true, count=0, delayCaptions=false, releaseCaptions;
  const captionsGate=new Promise(resolve=>{releaseCaptions=resolve;});
  try {
    await page.route('**/api/lesson-draft?*',async route=>{
      count++;
      const req=route.request(),data=req.postDataBuffer();
      assert.equal(req.method(),'POST');
      assert.match(req.headers()['content-type'],/^audio\/wav/);
      assert.equal(data.toString('ascii',0,4),'RIFF');
      assert.equal(data.readUInt16LE(22),1);
      assert.equal(data.readUInt32LE(24),16000);
      const duration=data.readUInt32LE(40)/32000;
      assert.ok(duration>0.6, 'Audio from upload or mic should be playable');
      if(failNext){failNext=false;await route.fulfill({status:503,body:'Busy'});return;}
      if(delayCaptions&&new URL(req.url()).searchParams.get('language')==='auto'){
        await captionsGate;
        await route.fulfill({json:{method:'transcript',duration,language:'en',segments:[
          {start:0,end:duration,transcript:'Suggested words'}],warnings:[]}});
        return;
      }
      await route.fulfill({json:{method:'pauses',duration,segments:[
        {start:0,end:duration/2,transcript:''},{start:duration/2,end:duration,transcript:''}],warnings:[]}});
    });
    await page.goto(base+'/#teacher');
    await page.addScriptTag({path:require.resolve('axe-core/axe.min.js')});
    async function audit(state) {
      const issues=await page.evaluate(async()=>{
        const scan=await window.axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}});
        return scan.violations.map(rule=>({id:rule.id,targets:rule.nodes.map(node=>node.target)}));
      });
      assert.deepEqual(issues,[],state+' accessibility');
    }
    await page.locator('#take-language').waitFor();await audit('teacher entry');
    const act=key=>page.locator('[data-take="'+key+'"]').click();
    await page.locator('#take-language').selectOption('other');
    const file=await fs.readFile(path.join(__dirname,'../web/assets/sample/1.wav'));
    await page.locator('#take-file').setInputFiles({name:'teacher-intro.wav',mimeType:'audio/wav',buffer:file});
    await page.locator('[data-take=retry]').waitFor();
    await act('retry');
    await page.locator('#take-name').waitFor();
    assert.equal(await page.locator('#take-name').inputValue(),'teacher intro');
    await audit('teacher review');
    const duration=await page.locator('#take-player').evaluate(async media=>{
      if(!Number.isFinite(media.duration))await new Promise(r=>media.addEventListener('loadedmetadata',r,{once:true}));
      return media.duration;
    });
    await page.locator('#take-name').fill('One-take loom lesson');
    await page.locator('[data-words="0"]').fill('Prepare the loom');
    await page.locator('[data-words="1"]').fill('Tie the knots');
    await page.locator('[data-cut="0"]').fill('1000');
    await page.locator('[data-cut="0"]').press('Tab');
    assert.match(await page.locator('.take-notice').innerText(),/quarter/);
    await page.locator('[data-cut="0"]').fill(String(duration * .55));
    await page.locator('[data-cut="0"]').press('Tab');
    await act('join-0');
    assert.equal(await page.locator('.take-steps li').count(),1);
    await page.locator('#take-player').evaluate(async (el,time)=>{
      if(el.readyState<1)await new Promise(r=>el.addEventListener('loadedmetadata',r,{once:true}));
      el.currentTime=time;
    },duration*.6);
    await act('split');
    assert.equal(await page.locator('.take-steps li').count(),2);
    await page.locator('[data-words="0"]').fill('Prepare the loom');
    await page.locator('[data-words="1"]').fill('Tie the knots');
    await act('play-0');
    await act('save');
    await page.getByRole('heading',{name:'Lesson published'}).waitFor();
    await audit('teacher published');
    const saved=await page.evaluate(async()=>{
      const {openStore}=await import('/store.js'),{sampleLesson}=await import('/copy.js');
      const db=await openStore(sampleLesson);
      const lesson=await db.currentLesson(),library=await db.workspace();
      const groups=await Promise.all(lesson.groups.map(async g=>{
        const bytes=new DataView(await g.blob.arrayBuffer());
        return {rate:bytes.getUint32(24,true),frames:bytes.getUint32(40,true)/2,text:g.transcript,source:g.source};
      }));
      db.close();return {title:lesson.title,groups,books:library.books.length};
    });
    assert.equal(saved.title,'One-take loom lesson');
    assert.equal(saved.books,2,'Original lesson should remain in the library');
    assert.deepEqual(saved.groups.map(g=>g.text),['Prepare the loom','Tie the knots']);
    assert.ok(saved.groups.every(g=>g.source==='teacher'&&g.rate===22050));
    assert.ok(Math.abs(saved.groups.reduce((n,g)=>n+g.frames,0)/22050-duration)<.001,'Published steps cover the recording');
    await act('another'); await act('record');
    await page.locator('[data-take=stop]').waitFor();
    await page.waitForTimeout(3000); await act('stop');
    await page.locator('#take-name').waitFor();
    assert.equal(await page.locator('#take-name').inputValue(),'Recorded lesson');
    assert.equal(count,3);
    page.once('dialog',d=>d.accept());await act('replace');
    await page.locator('#take-language').selectOption('auto');delayCaptions=true;
    await page.locator('#take-file').setInputFiles({name:'delayed.wav',mimeType:'audio/wav',buffer:file});
    await act('fast');await page.locator('#take-name').waitFor();
    await page.locator('[data-words="0"]').fill('My corrected wording');
    releaseCaptions();
    await page.locator('#take-suggestions summary').waitFor();
    assert.equal(await page.locator('[data-words="0"]').inputValue(),'My corrected wording');
    assert.equal(await page.locator('[data-take="use-suggestions"]').count(),0);
    assert.equal(await page.locator('.take-steps li').count(),2);
    assert.deepEqual(errors,[]);
    console.log('PASS upload, retained retry, canonical PCM request, cut correction, join, split, preview, publish, sample preservation, fake microphone one-take draft, immediate review and protection from late captions');
  }catch(error){
    console.error('Teacher screen at failure:',await page.locator('.lesson-composer').innerText().catch(()=>'(unavailable)'));
    throw error;
  }finally {await browser.close();}
}
run().catch(error=>{console.error(error);process.exitCode=1;});
