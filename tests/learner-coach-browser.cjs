const assert=require('node:assert/strict');
const {chromium}=require(process.env.TALIM_PLAYWRIGHT_MODULE||'playwright');
const root=process.env.TALIM_STUDIO_URL||'http://127.0.0.1:3000';
async function run(){
 const browser=await chromium.launch({headless:true,...(process.env.TALIM_CHROMIUM?{executablePath:process.env.TALIM_CHROMIUM}:{}),
   args:['--autoplay-policy=no-user-gesture-required','--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']});
 let debugPage;
 try{
  const ctx=await browser.newContext({permissions:['microphone']});
  const page=await ctx.newPage();debugPage=page;page.setDefaultTimeout(55000);
  const errors=[],narrations=[],turns=[];
  page.on('pageerror',e=>{errors.push(e.message);console.error('Learner page error',e.message);});
  page.on('console',m=>{if(m.type()==='error')console.error('Browser',m.text().slice(0,200));});
  await ctx.route('**/api/learner/coach',r=>r.fulfill({json:{available:true,provider:'gemini',model:'fixture'}}));
  const sample=await ctx.request.get(root+'/assets/sample/1.wav');assert.equal(sample.status(),200);const wav=await sample.body();
  await ctx.route('**/api/learner/narration',r=>{narrations.push(r.request().postDataJSON());return r.fulfill({body:wav,contentType:'audio/wav'});});
  await ctx.route('**/api/learner/speech/**',r=>r.fulfill({body:wav,contentType:'audio/wav'}));
  const queue=[];
  await ctx.route('**/api/learner/turn',async route=>{
   const body=route.request().postDataJSON();turns.push(body);
   if(!queue.length){await route.fulfill({status:503,json:{detail:{code:'fixture-offline'}}});return;}
   const result=queue.shift();
   if(result.wait){await result.wait;}
   try{await route.fulfill({json:{action:result.action,language:'ta',transcript:result.transcript||body.text,reply:result.reply||'இந்தப் படி.',speechToken:'test-narration-ticket'}});}catch{}
  });
  await ctx.routeWebSocket('**/ws/commands',ws=>ws.onMessage(data=>{
    if(typeof data!=='string')return;const m=JSON.parse(data);
    if(m.type==='start')ws.send(JSON.stringify({type:'ready',turnReset:true}));
    if(m.type==='reset')ws.send(JSON.stringify({type:'listening',turn:m.turn}));
  }));
  await page.addInitScript(()=>{
    if(globalThis.speechSynthesis)Object.defineProperty(speechSynthesis,'getVoices',{value:()=>[]});
    const rawPlay=HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play=function(){this.playbackRate=3;return rawPlay.apply(this,arguments);};
    // Exercise the browser worklet-to-VAD boundary with reproducible 16 kHz audio.
    // Headless Windows may supply silent media even when microphone permission is granted.
    const NativeWorklet=window.AudioWorkletNode;
    window.AudioWorkletNode=class extends NativeWorklet{
      get port(){return this.fixturePort ??= {onmessage:null};}
      constructor(...args){super(...args);window.fixturePort=this.port;}
    };
    setInterval(()=>window.fixturePort?.onmessage?.({data:new Int16Array(320).buffer}),60);
    window.fixtureSpeak=()=>{
      if(!window.fixturePort)throw new Error('Practice has no active worklet.');
      for(let n=0;n<78;n++){
        const frame=new Int16Array(320);
        if(n>=5 && n<33)for(let i=0;i<320;i++)frame[i]=Math.round(Math.sin(i*.12)*1700);
        window.fixturePort.onmessage({data:frame.buffer});
      }
    };
  });
  await page.goto(root,{waitUntil:'domcontentloaded'});
  await page.locator('#coach-enabled').waitFor();console.log('Learner controls loaded.');
  assert.equal(await page.locator('#coach-enabled').isChecked(),false);
  await page.locator('#coach-language').selectOption('ta');await page.locator('#coach-enabled').check();
  await page.locator('[data-action=start]').click();
  const ready=()=>page.waitForFunction(()=>document.querySelector('[data-action=done]')?.disabled===false&&document.querySelector('#confirmed'));
  await page.waitForFunction(()=>document.querySelector('#last-played')?.textContent==='1');await ready();
  console.log('First translated instruction played.');
  assert(narrations.some(x=>x.language==='ta'&&x.kind==='instruction'&&x.selected===1));
  queue.push({action:'status',transcript:'நான் எங்கே இருந்தேன்?',reply:'test status receipt'});
  await page.evaluate(()=>window.fixtureSpeak());
  await page.waitForFunction(()=>document.querySelector('#heard')?.textContent.includes('நான் எங்கே இருந்தேன்'));
  await ready();
  assert(turns[0].audio && !turns[0].text);const bytes=Buffer.from(turns[0].audio,'base64');
  assert.equal(bytes.toString('ascii',0,4),'RIFF');assert.equal(bytes.readUInt32LE(24),16000);
  assert(narrations.some(x=>x.kind==='status'&&x.language==='ta'&&x.lastPlayed===1));
  const input=page.locator('#coach-form input[name=question], #coach-form textarea[name=question]');
  async function ask(text,action){queue.push({action,transcript:text});await input.fill(text);await input.press('Enter');await page.waitForFunction(t=>document.querySelector('#heard')?.textContent.includes(t),text);await ready();}
  await ask('முடித்துவிட்டேன்','done');
  assert.notEqual(await page.locator('#confirmed').innerText(),'1');
  await ask('ஆம்','done');
  await page.waitForFunction(()=>document.querySelector('#last-played')?.textContent==='2');
  assert.equal(await page.locator('#confirmed').innerText(),'1');
  assert(narrations.some(x=>x.kind==='instruction'&&x.selected===2&&x.language==='ta'));
  let release;queue.push({action:'done',transcript:'ஆம்',wait:new Promise(r=>release=r)});
  await input.fill('later reply');await input.press('Enter');await page.waitForTimeout(120);
  await page.locator('[data-action=pause]').click();release();await page.waitForTimeout(280);
  assert.equal(await page.locator('#confirmed').innerText(),'1');
  const spokenCount=narrations.length;
  await page.locator('[data-pref=spokenFeedback]').selectOption('text');
  await page.locator('[data-action=continue]').click();await ready();
  await page.locator('[data-action=repeat]').click();await ready();
  assert.equal(narrations.length,spokenCount,'Text feedback must not request synthesis.');
  await input.fill('எத்தனை முடிச்சுகள்');await input.press('Enter');
  await page.waitForFunction(()=>document.querySelector('#coach-enabled')?.checked===false);
  await ready();assert.equal(await page.locator('#confirmed').innerText(),'1');
  assert.deepEqual(errors,[]);
  console.log('PASS consent, multilingual VAD from worklet PCM, audible Tamil instructions and status without device voices, confirmation, next translated instruction, stale-turn cancellation, muted practice and keyless fallback.');
 }catch(error){if(debugPage)console.error('Visible learner state:',(await debugPage.locator('body').innerText({timeout:5000}).catch(()=>'' )).slice(0,1600));throw error;}finally{await browser.close();}
}
run().catch(e=>{console.error(e);process.exitCode=1});
