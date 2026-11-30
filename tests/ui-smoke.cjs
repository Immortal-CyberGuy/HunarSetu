'use strict';
const {developerSetting} = require('../scripts/developer-settings.cjs');
// Install Playwright then run node tests/ui-smoke.cjs. The keyless flow is real. The API voice recovery case uses a deterministic response.
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs/promises');
const path = require('node:path');
const {chromium} = require(developerSetting('PLAYWRIGHT_MODULE') || 'playwright');
const cycles=Number(developerSetting('SMOKE_CYCLES')||10);
if(!Number.isInteger(cycles)||cycles<1||cycles>50)throw new Error('Invalid recovery cycle count.');
const web = path.join(__dirname,'..','web');
const types={'.html':'text/html','.js':'application/javascript','.css':'text/css','.wav':'audio/wav'};
async function main(){
  const server=http.createServer(async(req,res)=>{
    if(req.url==='/api/learner/coach'){
      res.writeHead(200,{'Content-Type':'application/json'});res.end(JSON.stringify({available:false}));return;
    }
    const filepath=path.resolve(web, '.'+new URL(req.url,'http://localhost').pathname.replace(/\/$/,'/index.html'));
    if(!filepath.startsWith(web+path.sep)){res.writeHead(404);res.end();return;}
    try{
      const bytes=await fs.readFile(filepath);
      const headers={'Content-Type':types[path.extname(filepath)] || 'application/octet-stream','Accept-Ranges':'bytes'};
      const range=req.headers.range;
      if(typeof range==='string' && /^bytes=\d+-\d*$/.test(range)){
        const [startText,endText]=range.slice(6).split('-');
        const start=Number(startText),end=endText ? Math.min(Number(endText),bytes.length-1) : bytes.length-1;
        if(start>end || start>=bytes.length){res.writeHead(416,{'Content-Range':'bytes */'+bytes.length});res.end();return;}
        res.writeHead(206,{...headers,'Content-Length':end-start+1,'Content-Range':'bytes '+start+'-'+end+'/'+bytes.length});
        res.end(bytes.subarray(start,end+1));
      }else{
        res.writeHead(200,{...headers,'Content-Length':bytes.length});res.end(bytes);
      }
    }catch{res.writeHead(404);res.end();}
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  let browser;
  try{
    browser=await chromium.launch({headless:true,args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--autoplay-policy=no-user-gesture-required'],...(developerSetting('CHROMIUM')?{executablePath:developerSetting('CHROMIUM')}:{})});
    const base='http://127.0.0.1:'+server.address().port;
    const context=await browser.newContext({permissions:['microphone']});context.setDefaultTimeout(65000);
    const errors=[],offlineMedia=[];
    const observe=p=>{
      p.on('pageerror',e=>errors.push(e.message));
      p.on('websocket',ws=>offlineMedia.push(ws.url()));
      p.on('request',r=>{if(/\/assets\/(?:sample|prompts)\//.test(r.url()))offlineMedia.push(r.url());});
    };
    let page=await context.newPage();observe(page);
    await context.addInitScript(()=>{
      const start=MediaRecorder.prototype.start;
      MediaRecorder.prototype.start=function(...args){
        window.fixtureAudioBytes=0;
        this.addEventListener('dataavailable',event=>{window.fixtureAudioBytes+=event.data.size;});
        return start.apply(this,args);
      };
    });
    await page.goto(base);
    const click=async name=>page.locator('[data-action="'+name+'"]').click();
    const ready=p=>p.waitForFunction(()=>document.querySelector('[data-action=done]')?.disabled===false);
    const check=async(p,confirmed,index,heard=0)=>{
      await p.waitForFunction(([confirmed,index,heard])=>{
        const count=id=>parseInt(document.getElementById(id)?.textContent,10)||0;
        const selected=Number((document.querySelector('.group-index')?.textContent||'').match(/\d+/)?.[0]);
        return document.querySelector('[data-action=done]')?.disabled===false&&count('confirmed')===confirmed&&selected===index&&count('last-played')===heard;
      },[confirmed,index,heard],{timeout:65000});
    };
    await page.goto(base+'/?course=paper-dart');await click('start-text-mode');await check(page,0,1);
    for(let i=1;i<=4;i++){await click('done');await check(page,i,i+1);}
    const status=require('../web/assets/learner-progress.json').en;
    const expected=status.status_completed.replace('{step}','4')+' '+status.status_none_played;
    for(let cycle=1;cycle<=cycles;cycle++){
      await page.close();page=await context.newPage();observe(page);await page.goto(base+'/#practice');
      await page.locator('main a[data-book-id]').first().click();await click('start-text-mode');await check(page,4,5);await click('status');await ready(page);
      assert.equal(await page.locator('#response').innerText(),expected);
    }
    await page.locator('#coach-question').fill('Repeat this step');await page.locator('#coach-question').press('Enter');await check(page,4,5);await click('undo');await check(page,3,4);
    assert.deepEqual(offlineMedia,[]);
    console.log('PASS '+cycles+' close/reopen cycles, four confirmed and fifth step presented, with zero audio, read-only replay, and undo.');
    await click('exit-mode');
    await page.waitForURL(/#lesson\/[^/]+$/);
    await page.goto(base+'/#teacher');await page.locator('.legacy-editor>summary').click();await click('record-0');
    await page.waitForSelector('[data-action=stop-rec]');await page.waitForFunction(()=>window.fixtureAudioBytes>256);
    await click('stop-rec');await click('use-take');await click('publish');
    await page.waitForFunction(()=>document.querySelector('#warning')?.textContent==='Lesson published.');
    await page.locator('nav a[href="#home"]').click();
    await page.locator('.catalog-resume a').click();await click('start-text-mode');await check(page,3,4);
    await click('restart');await page.locator('#dialog-yes').click();await check(page,0,1);
    assert((await page.locator('.call').innerText()).length>0);
    await click('done');await check(page,0,1);
    console.log('PASS teacher capture and publication, existing attempt retained, new keyless audio-only revision cannot falsely mark a step heard or finished.');
    await page.locator('#nav a[href="#settings"]').click();await page.selectOption('#coach-language','hi');
    await page.waitForFunction(()=>document.documentElement.lang==='hi');
    const micRace=await page.evaluate(async()=>{
      const {VoiceInput}=await import('/audio.js');
      const probe=new AudioContext();
      const worklet=Object.getPrototypeOf(probe.audioWorklet);
      await probe.close();
      const nativeAdd=worklet.addModule;
      let entered,release;
      const waiting=new Promise(resolve=>{entered=resolve;});
      const gate=new Promise(resolve=>{release=resolve;});
      let hold=true;
      worklet.addModule=async function(...args){
        if(hold){hold=false;entered();await gate;return;}
        return nativeAdd.apply(this,args);
      };
      const voice=new VoiceInput({onMode(){},onProblem(){},onFinal(){}});
      try{
        const previous=voice.enable().then(()=>false,()=>true);
        await waiting;
        voice.stop();
        await voice.enable();
        const current=voice.stream;
        release();
        const cancelled=await previous;
        return cancelled && current===voice.stream && current.getAudioTracks()[0].readyState==='live';
      }finally{release();voice.stop();worklet.addModule=nativeAdd;}
    });
    assert.ok(micRace,'An older microphone startup must not tear down the current session.');
    console.log('PASS: cancelling a pending worklet initialization preserves the next microphone stream.');
    const denied=await browser.newContext();denied.setDefaultTimeout(65000);
    await denied.route('**/api/learner/coach',r=>r.fulfill({json:{available:true}}));
    await denied.addInitScript(()=>{navigator.mediaDevices.getUserMedia=async()=>{throw new DOMException('Fixture denial','NotAllowedError');};});
    const manualPage=await denied.newPage();await manualPage.goto(base);
    await manualPage.locator('#nav a[href="#settings"]').click();
    await manualPage.locator('#coach-enabled').check();
    await manualPage.locator('[data-pref=spokenFeedback]').selectOption('text');
    await manualPage.locator('#nav a[href="#home"]').click();
    await manualPage.locator('#nav a[href="#lessons"]').click();
    await manualPage.locator('main a[data-book-id]').filter({hasText:'Fold a paper dart'}).first().click();
    await manualPage.locator('[data-action=start-voice-mode]').click();
    await manualPage.locator('#warning:not([hidden])').waitFor();
    assert.equal(await manualPage.locator('[data-action=done]').count(),0);
    await manualPage.locator('[data-action=start-text-mode]').click();await check(manualPage,0,1);
    await manualPage.locator('[data-action=done]').click();await check(manualPage,1,2);
    await manualPage.evaluate(()=>{
      const put=IDBObjectStore.prototype.put;
      IDBObjectStore.prototype.put=function(value,key){
        if(key==='active-attempt')throw new DOMException('Injected quota failure','QuotaExceededError');
        return put.apply(this,arguments);
      };
    });
    await manualPage.locator('[data-action=done]').click();
    await manualPage.locator('[data-action=temporary-continue]').click();await check(manualPage,1,2);
    await manualPage.locator('[data-action=done]').click();await check(manualPage,2,3);
    await manualPage.reload();await manualPage.locator('[data-action=start-text-mode]').click();await check(manualPage,1,2);
    console.log('PASS mid-session write failure offers temporary practice and reload returns to the last durable checkpoint.');
    await denied.close();console.log('PASS: denied microphone displays a warning and manual practice remains usable.');
    const ephemeral=await browser.newContext();ephemeral.setDefaultTimeout(20000);
    await ephemeral.addInitScript(()=>Object.defineProperty(globalThis,'indexedDB',{get:()=>undefined}));
    const volatile=await ephemeral.newPage();
    await volatile.goto('http://127.0.0.1:'+server.address().port);
    await volatile.locator('[data-action=memory]').click();
    assert.match(await volatile.locator('main').innerText(),/session-only/);
    await ephemeral.close();console.log('PASS: unavailable storage requires explicit temporary-session choice.');
    
    // A real Web Lock held by another same-origin tab should keep this tab read-only.
    const competing=await browser.newContext({permissions:['microphone']});competing.setDefaultTimeout(65000);
    const wav=await fs.readFile(path.join(web,'assets','sample','1.wav'));
    let failNext=true;
    const requested=[];
    await competing.route('**/api/learner/coach',r=>r.fulfill({json:{available:true}}));
    await competing.route('**/api/learner/narration',r=>{
      const {selected,kind}=r.request().postDataJSON();requested.push([kind,selected]);
      if(kind==='instruction'&&selected===2&&failNext){failNext=false;return r.fulfill({status:503,json:{detail:'Fixture outage'}});}
      return r.fulfill({body:wav,contentType:'audio/wav'});
    });
    const holder=await competing.newPage();await holder.goto(base);
    await holder.evaluate(()=>{window.held=false;navigator.locks.request('talim-active-practice',()=>new Promise(resolve=>{window.held=true;window.release=resolve;}));});
    await holder.waitForFunction(()=>window.held);
    const reader=await competing.newPage();await reader.goto(base);observe(reader);
    await reader.locator('#nav a[href="#settings"]').click();
    await reader.locator('#coach-enabled').check();
    await reader.locator('#nav a[href="#lessons"]').click();await reader.locator('main a[data-book-id]').filter({hasText:'Fold a paper dart'}).first().click();
    await reader.locator('[data-action=start-voice-mode]').click();
    await reader.waitForFunction(()=>document.querySelector('#warning')?.textContent.includes('Another tab'));
    await holder.evaluate(()=>window.release());await holder.close();
    await reader.locator('[data-action=start-voice-mode]').click();await check(reader,0,1,1);
    await reader.locator('[data-action=done]').click();await check(reader,1,2,1);
    assert((await reader.locator('#warning').innerText()).length>0);
    await reader.locator('[data-action=repeat]').click();await check(reader,1,2,2);
    assert.deepEqual(requested,[['instruction',1],['instruction',2],['instruction',2]]);
    console.log('PASS competing writer lock, failed API narration preserves last played, retry plays the pending step.');
    await reader.setViewportSize({width:375,height:720});
    const noOverflow=()=>reader.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+1);
    assert.equal(await noOverflow(),true,'375px practice viewport overflow');
    await reader.addStyleTag({content:'html {zoom:2;}'});
    assert.equal(await noOverflow(),true,'200% zoom practice viewport overflow');
    await reader.locator('[data-action=pause]').focus();await reader.keyboard.press('Enter');
    await reader.locator('[data-action=start-voice-mode]').waitFor();
    await reader.locator('nav a[href="#help"]').focus();await reader.keyboard.press('Enter');
    await reader.locator('.learner-help').waitFor();
    await competing.close();console.log('PASS: 375px layout at 100% and CSS 200% zoom; keyboard pause and navigation.');
    assert.equal(errors.length,0,errors.join('\n'));console.log('PASS: bilingual settings and no uncaught page errors.');
  } finally {await browser?.close();await new Promise(resolve=>server.close(resolve));}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
