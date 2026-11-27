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
    try{const bytes=await fs.readFile(filepath);res.writeHead(200,{'Content-Type': types[path.extname(filepath)]||'application/octet-stream'});res.end(bytes);}
    catch{res.writeHead(404);res.end();}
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
        if(JSON.parse(raw).type==='start'){activeSocket=socket;socket.send(JSON.stringify({type:'ready'}));}
      });
    });
    await context.addInitScript(()=>{
      const play=HTMLMediaElement.prototype.play;
      HTMLMediaElement.prototype.play=function(){this.playbackRate=4;return play.apply(this,arguments);};
    });
    await page.goto('http://127.0.0.1:'+server.address().port);
    const click=async n=>page.locator('[data-action="'+n+'"]').click();
    const listen=async()=>{
      try {await page.waitForFunction(()=>document.querySelector('#mode')?.textContent==='Listening for your command');}
      catch(e) {console.error('Mic startup evidence:',await page.locator('main').innerText());throw e;}
    };
    async function utter(text){await listen();activeSocket.send(JSON.stringify({type:'final',id:++id,text,confidence:0.99}));}
    const group=async(c,p)=>page.waitForFunction(([a,b])=>document.querySelector('#confirmed')?.textContent===a&&document.querySelector('#last-played')?.textContent===b,[c,p]);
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
    await page.locator('nav a[href="#teacher"]').click();await click('record-0');
    await page.waitForSelector('[data-action="stop-rec"]');await page.waitForTimeout(800);
    await click('stop-rec');await click('use-take');await click('publish');await page.waitForFunction(()=>document.querySelector('#warning')?.textContent==='Lesson published.');
    await page.locator('nav a[href="#home"]').click();
    await page.waitForFunction(()=>document.querySelector('h1')?.textContent==='First knot pattern');
    assert.match(await page.locator('main').innerText(),/3\/6/);
    await click('restart');await page.locator('#dialog-yes').click();await group('None yet','1');await listen();
    await page.waitForFunction(()=>document.querySelector('.call')?.textContent.includes('teacher'));
    console.log('PASS: captured a teacher clip, published a revision, resumed pinned audio, started new revision.');
    await page.locator('nav a[href="#home"]').click();await page.selectOption('#replyLanguage','hi');
    await page.waitForFunction(()=>document.documentElement.lang==='hi');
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
    await manualPage.locator('[data-action=done]').click();
    await manualPage.waitForFunction(()=>document.querySelector('#confirmed')?.textContent==='1'&&document.querySelector('#last-played')?.textContent==='2');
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