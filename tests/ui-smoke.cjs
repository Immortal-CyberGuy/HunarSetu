'use strict';
// Install Playwright then run node tests/ui-smoke.cjs. The recognizer is a fixture.
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs/promises');
const path = require('node:path');
const {chromium} = require(process.env.TALIM_PLAYWRIGHT_MODULE || 'playwright');
const cycles=Number(process.env.TALIM_SMOKE_CYCLES||10);
if(!Number.isInteger(cycles)||cycles<1||cycles>50)throw new Error('Invalid recovery cycle count.');
const web = path.join(__dirname,'..','web');
const types={'.html':'text/html','.js':'application/javascript','.css':'text/css','.wav':'audio/wav'};
async function main(){
  const server=http.createServer(async(req,res)=>{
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
    browser=await chromium.launch({headless:true,args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--autoplay-policy=no-user-gesture-required'],...(process.env.TALIM_CHROMIUM?{executablePath:process.env.TALIM_CHROMIUM}:{})});
    const context=await browser.newContext({permissions:['microphone']});context.setDefaultTimeout(20000);
    let page=await context.newPage();const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    let activeSocket, id=0;
    await context.routeWebSocket('**/ws/commands',socket=>{
      socket.onMessage(raw=>{
        if(typeof raw!=='string')return;
        const control=JSON.parse(raw);
        if(control.type==='start'){activeSocket=socket;socket.send(JSON.stringify({type:'ready',turnReset:true}));}
        if(control.type==='reset')socket.send(JSON.stringify({type:'listening',turn:control.turn}));
      });
    });
    await context.addInitScript(()=>{
      const play=HTMLMediaElement.prototype.play;
      window.talimTrace=[];
      const trace=(event,data='')=>{
        window.talimTrace.push([Math.round(performance.now()),event,data]);
        if(window.talimTrace.length>40) window.talimTrace.shift();
      };
      const originalStart=MediaRecorder.prototype.start;
      MediaRecorder.prototype.start=function(...args){
        window.fixtureAudioBytes=0;
        this.addEventListener('dataavailable',e=>{window.fixtureAudioBytes+=e.data.size;});
        return originalStart.apply(this,args);
      };
      const getMic=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
      navigator.mediaDevices.getUserMedia=async constraints=>{
        trace('request capture');
        try {const stream=await getMic(constraints);trace('capture granted');return stream;}
        catch(error){trace('capture failed',error.name);throw error;}
      };
      HTMLMediaElement.prototype.play=function(){
        const clip=this;
        this.playbackRate=4;
        for(const event of ['playing','ended','stalled','error']) {
          if(!clip.dataset.traced)clip.addEventListener(event,()=>trace(event,[clip.currentSrc,clip.currentTime,clip.readyState]));
        }
        clip.dataset.traced='1';
        trace('request playback',this.src);
        return play.apply(this,arguments);
      };
    });
    await page.goto('http://127.0.0.1:'+server.address().port);
    const click=async n=>page.locator('[data-action="'+n+'"]').click();
    const listen=async()=>{
      try {await page.waitForFunction(()=>document.querySelector('#mode')?.textContent==='Listening for your command',null,{timeout:65000,polling:100});}
      catch(e) {console.error('Mic startup evidence:',await page.locator('main').innerText(),await page.evaluate(()=>window.talimTrace));throw e;}
    };
    async function utter(text){await listen();activeSocket.send(JSON.stringify({type:'final',id:++id,text,confidence:0.99}));}
    // Give each browser time to load and play the next instruction after a confirmation.
    const group=async(c,p)=>{
      try{await page.waitForFunction(([a,b])=>document.querySelector('#confirmed')?.textContent.trim()===a&&document.querySelector('#last-played')?.textContent.trim()===b,[c,p],{timeout:65000,polling:100});}
      catch(error){
        console.error('Group evidence', {expected:[c,p],screen:await page.locator('main').innerText(),errors,
          trace:await page.evaluate(()=>window.talimTrace)});
        throw error;
      }
    };
    await click('start');await group('None yet','1');await listen();
    for(let i=1;i<=4;i++){await utter('done');await group(String(i),String(i+1));}
    console.log('PASS: four fixture voice confirmations; played=5, confirmed=4.');
    // Repeat real audio/startup recovery ten times using the same stored browser profile.
    for(let cycle=1;cycle<=cycles;cycle++){ 
      console.log('Recovery cycle '+cycle+'/'+cycles);
      await page.close(); page=await context.newPage();page.on('pageerror',e=>errors.push(e.message)); await page.goto('http://127.0.0.1:'+server.address().port+'/#practice');await click('continue');await utter('where was i');
      await page.waitForFunction(()=>document.querySelector('#response')?.textContent.includes('Group 5 was the last call I played.'));
      await listen();await group('4','5');
    }
    console.log('PASS: '+cycles+'/'+cycles+' browser close/reopen-and-resume checks at four confirmed and five played.');
    await page.reload();await click('continue');await utter('where was i');
    await page.waitForFunction(()=>document.querySelector('#response')?.textContent.includes('You marked group 4 complete. Group 5 was the last call I played.'));
    await listen();await utter('say again');await listen();await group('4','5');
    await utter('abhi done nahi hua');await page.waitForFunction(()=>document.querySelector('#response')?.textContent.includes('Your place has not changed'));await listen();await group('4','5');
    await utter('undo');await group('3','4');await listen();
    console.log('PASS: post-refresh status, repeat, negation and undo.');
    await click('pause');
    await page.locator('nav a[href="#teacher"]').click();await page.locator('.legacy-editor>summary').click();await click('record-0');
    await page.waitForSelector('[data-action="stop-rec"]');
    await page.waitForFunction(()=>window.fixtureAudioBytes>256);
    await click('stop-rec');await click('use-take');await click('publish');await page.waitForFunction(()=>document.querySelector('#warning')?.textContent==='Lesson published.');
    await page.locator('nav a[href="#home"]').click();
    await page.waitForFunction(()=>document.querySelector('#lesson-name')?.textContent==='First knot pattern');
    assert.match(await page.locator('.lesson-meta').innerText(),/3\s*\/\s*6/);
    await click('restart');await page.locator('#dialog-yes').click();await group('None yet','1');await listen();
    await page.waitForFunction(()=>document.querySelector('.call')?.textContent.includes('teacher'));
    console.log('PASS: captured a teacher clip, published a revision, resumed pinned audio, started new revision.');
    await page.locator('nav a[href="#home"]').click();await page.selectOption('#replyLanguage','hi');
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
    const denied = await browser.newContext();denied.setDefaultTimeout(20000);
    await denied.addInitScript(()=>{
      navigator.mediaDevices.getUserMedia=async()=>{throw new DOMException('Fixture denial','NotAllowedError');};
      const play=HTMLMediaElement.prototype.play;
      HTMLMediaElement.prototype.play=function(){this.playbackRate=4;return play.apply(this,arguments);};
    });
    const manualPage=await denied.newPage();
    await manualPage.goto('http://127.0.0.1:'+server.address().port);
    await manualPage.locator('[data-action=start]').click();
    await manualPage.waitForFunction(()=>document.querySelector('#last-played')?.textContent==='1'&&document.querySelector('#mode')?.textContent==='Waiting for you');
    assert.match(await manualPage.locator('#warning').innerText(),/Microphone access is unavailable/);
    const spokenPrompts=[];
    manualPage.on('request',request=>{if(request.url().includes('/assets/prompts/'))spokenPrompts.push(request.url());});
    await manualPage.locator('[data-action=done]').click();
    try {
      await manualPage.waitForFunction(()=>document.querySelector('#confirmed')?.textContent==='1'&&document.querySelector('#last-played')?.textContent==='2',null,{timeout:65000,polling:100});
    } catch(error) {
      console.error('Manual confirmation did not play the next instruction:',await manualPage.locator('main').innerText());
      throw error;
    }
    await manualPage.waitForFunction(()=>document.querySelector('#mode')?.textContent==='Waiting for you');
    assert.deepEqual(spokenPrompts, [], 'Finishing a step should immediately play the next teacher recording.');
    let faultInjected=false;
    await manualPage.route('**/assets/prompts/en/confirmed-1.wav',route=>{
      faultInjected=true;
      return route.fulfill({status:503,body:'status audio unavailable'});
    },{times:1});
    await manualPage.locator('[data-action=status]').click();
    await manualPage.waitForFunction(()=>document.querySelector('#mode')?.textContent==='Waiting for you' && !document.querySelector('#warning')?.hidden);
    assert.ok(faultInjected);
    assert.equal(await manualPage.locator('#confirmed').innerText(),'1');
    assert.equal(await manualPage.locator('#last-played').innerText(),'2');
    await manualPage.evaluate(()=>{
      const put=IDBObjectStore.prototype.put;
      IDBObjectStore.prototype.put=function(value,key){
        if(key==='active-attempt')throw new DOMException('Injected quota failure','QuotaExceededError');
        return put.apply(this,arguments);
      };
    });
    await manualPage.locator('[data-action=done]').click();
    await manualPage.locator('[data-action=temporary-continue]').click();
    await manualPage.waitForFunction(()=>document.querySelector('#mode')?.textContent==='Waiting for you');
    assert.equal(await manualPage.locator('#confirmed').innerText(),'1');
    assert.equal(await manualPage.locator('#last-played').innerText(),'2');
    await manualPage.locator('[data-action=done]').click();
    await manualPage.waitForFunction(()=>document.querySelector('#confirmed')?.textContent==='2' && document.querySelector('#last-played')?.textContent==='3');
    await manualPage.reload();
    await manualPage.waitForFunction(()=>document.querySelector('#confirmed')?.textContent==='1' && document.querySelector('#last-played')?.textContent==='2');
    console.log('PASS: mid-practice quota failure offers an explicit temporary copy and a reload returns to the last durable checkpoint.');
    await denied.close();console.log('PASS: denied microphone displays a warning and manual practice remains usable.');
    const ephemeral=await browser.newContext();ephemeral.setDefaultTimeout(20000);
    await ephemeral.addInitScript(()=>Object.defineProperty(globalThis,'indexedDB',{get:()=>undefined}));
    const volatile=await ephemeral.newPage();
    await volatile.goto('http://127.0.0.1:'+server.address().port);
    await volatile.locator('[data-action=memory]').click();
    assert.match(await volatile.locator('main').innerText(),/session-only/);
    await ephemeral.close();console.log('PASS: unavailable storage requires explicit temporary-session choice.');
    
    // A real Web Lock held by another same-origin tab should keep this tab read-only.
    const competing=await browser.newContext();competing.setDefaultTimeout(20000);
    const holder=await competing.newPage();const testURL='http://127.0.0.1:'+server.address().port;
    await holder.goto(testURL);
    await holder.evaluate(()=>{window.held=false;navigator.locks.request('talim-active-practice',()=>new Promise(resolve=>{window.held=true;window.release=resolve;}));});
    await holder.waitForFunction(()=>window.held);
    const reader=await competing.newPage();await reader.goto(testURL);
    await reader.locator('[data-action=manual-start]').click();
    await reader.waitForFunction(()=>document.querySelector('#warning')?.textContent.includes('Another tab'));
    await holder.evaluate(()=>window.release());await holder.close();
    await reader.locator('[data-action=manual-start]').click();
    await reader.waitForFunction(()=>document.querySelector('#last-played')?.textContent==='1');
    await reader.waitForFunction(()=>document.querySelector('#mode')?.textContent==='Waiting for you');
    let breakNext=true;
    await reader.route('**/assets/sample/2.wav',async route=>{
      if(breakNext){breakNext=false;await route.fulfill({status:503,headers:{'cache-control':'no-store'},body:'unavailable'});}
      else await route.continue();
    });
    await reader.locator('[data-action=done]').click();
    await reader.waitForFunction(()=>document.querySelector('#warning')?.textContent.includes('Audio could not play'));
    assert.equal(await reader.locator('#confirmed').innerText(),'1');
    assert.equal(await reader.locator('#last-played').innerText(),'1');
    await reader.locator('[data-action=repeat]').click();
    await reader.waitForFunction(()=>document.querySelector('#last-played')?.textContent==='2');
    assert.equal(await reader.locator('#confirmed').innerText(),'1');
    console.log('PASS: same-origin writer lock blocks a second tab, release permits takeover, failed next clip preserves both counts, retry plays without reconfirming.');
    await reader.setViewportSize({width:375,height:720});
    const noOverflow=()=>reader.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+1);
    assert.equal(await noOverflow(),true,'375px practice viewport overflow');
    await reader.addStyleTag({content:'html {zoom:2;}'});
    assert.equal(await noOverflow(),true,'200% zoom practice viewport overflow');
    await reader.locator('[data-action=pause]').focus();await reader.keyboard.press('Enter');
    await reader.waitForFunction(()=>document.querySelector('#mode')?.textContent==='Practice paused');
    await reader.locator('nav a[href="#help"]').focus();await reader.keyboard.press('Enter');
    await reader.waitForFunction(()=>document.querySelector('h1')?.textContent==='Help');
    await competing.close();console.log('PASS: 375px layout at 100% and CSS 200% zoom; keyboard pause and navigation.');
    assert.equal(errors.length,0,errors.join('\n'));console.log('PASS: bilingual settings and no uncaught page errors.');
  } finally {await browser?.close();await new Promise(resolve=>server.close(resolve));}
}
main().catch(e=>{console.error(e);process.exitCode=1;});