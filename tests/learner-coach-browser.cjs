const {developerSetting} = require('../scripts/developer-settings.cjs');
const assert=require('node:assert/strict');
const {chromium}=require(developerSetting('PLAYWRIGHT_MODULE')||'playwright');
const catalog = require('../web/assets/lessons/catalog.json');
const progress = require('../web/assets/learner-progress.json');
const root=developerSetting('STUDIO_URL')||'http://127.0.0.1:3000';
async function run(){
 const browser=await chromium.launch({headless:true,...(developerSetting('CHROMIUM')?{executablePath:developerSetting('CHROMIUM')}:{}),
   args:['--autoplay-policy=user-gesture-required','--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']});
 let debugPage;
 try{
  const ctx=await browser.newContext({permissions:['microphone']});
  const page=await ctx.newPage();debugPage=page;page.setDefaultTimeout(55000);
  const errors=[],narrations=[],turns=[],unexpected=[];
  page.on('pageerror',e=>{errors.push(e.message);console.error('Learner page error',e.message);});
  page.on('console',m=>{if(m.type()==='error')console.error('Browser',m.text().slice(0,200));});
  let configured=false, failSpeech=false;
  let rejectPendingReply;
  const speechRequests=[];
  await ctx.route('**/api/learner/coach',async route=>{
   console.log('Fixture speech availability:',configured);
   await route.fulfill({json:{available:configured,provider:'gemini',model:'fixture'}});
  });
  page.on('requestfailed',request=>{
   if(request.url().endsWith('/api/learner/coach'))console.error('Availability request:',request.failure()?.errorText);
  });
  const sample=await ctx.request.get(root+'/assets/sample/1.wav');assert.equal(sample.status(),200);const wav=await sample.body();
  await ctx.route('**/api/learner/narration',r=>{narrations.push(r.request().postDataJSON());if(failSpeech)return r.fulfill({status:503,json:{detail:{code:'provider_busy'}}});return r.fulfill({body:wav,contentType:'audio/wav'});});
  await ctx.route('**/api/learner/speech/**',async route=>{
   speechRequests.push(route.request().url());
   if(rejectPendingReply){
    await rejectPendingReply;
    return route.fulfill({status:429,json:{detail:{code:'provider_busy'}}});
   }
   return route.fulfill({body:wav,contentType:'audio/wav'});
  });
  const queue=[];
  await ctx.route('**/api/learner/turn',async route=>{
   const body=route.request().postDataJSON();turns.push(body);
   if(!queue.length){await route.fulfill({status:503,json:{detail:{code:'fixture-offline'}}});return;}
   const result=queue.shift();
   if(result.wait){await result.wait;}
   try{await route.fulfill({json:{action:result.action,confirmed:result.confirmed===true,authorization:result.authorization,language:'ta',transcript:result.transcript??body.text,reply:result.reply||'இந்தப் படி.',speechToken:'test-narration-ticket'}});}catch{}
  });
  await ctx.routeWebSocket('**/ws/commands',ws=>{
    unexpected.push('local recognition socket');ws.close();
  });
  await ctx.route('**/api/practice-recheck',route=>{
    unexpected.push('local speech recheck');return route.abort();
  });
  await ctx.route(/\/assets\/(?:sample|lessons|prompts)\/.*\.wav(?:\?|$)/,route=>{
    unexpected.push('bundled learner speech');return route.abort();
  });
  await page.addInitScript(()=>{
    window.deviceSpeechCalls=0;
    window.startedClips=0;
    window.primedPlayers=new WeakSet();
    window.playedOnPrimedPlayer=false;
    if(globalThis.speechSynthesis){
      Object.defineProperty(speechSynthesis,'getVoices',{value:()=>[
        {localService:true,lang:'en-IN'},{localService:true,lang:'hi-IN'},{localService:true,lang:'ta-IN'}]});
      Object.defineProperty(speechSynthesis,'speak',{value:()=>{window.deviceSpeechCalls++;throw Error('unexpected device voice');}});
    }
    const rawPlay=HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play=function(){
      if(this.src.startsWith('data:audio/')&&navigator.userActivation.isActive){
        window.primedPlayers.add(this);
      }
      if(this.src.startsWith('blob:')){
        this.addEventListener('playing',()=>{
          window.startedClips++;
          if(window.primedPlayers.has(this))window.playedOnPrimedPlayer=true;
        },{once:true});
      }
      this.playbackRate=3;
      return rawPlay.apply(this,arguments);
    };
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
  await page.goto(root+'/?course=hi-plain-weave#settings',{waitUntil:'domcontentloaded'});
  await page.locator('#coach-language').selectOption('hi');
  await page.goto(root+'/?course=hi-plain-weave',{waitUntil:'domcontentloaded'});
  await page.locator('[data-action=start-text-mode]').click();
  const replyPanel=page.locator('[aria-labelledby="coach-reply-heading"]');
  const transcript=replyPanel.locator('#response');
  async function assertReply(expected){
   await page.waitForFunction(expected=>document.querySelector('#response')?.textContent===expected,expected);
   const echo=page.locator('.practice-step-echo:not([open]) > summary');
   if(await echo.count())await echo.click();
   assert.ok(await replyPanel.isVisible());
   assert.ok(await replyPanel.locator('#coach-reply-heading').isVisible());
   assert.equal(await transcript.innerText(),expected);
  }
  await assertReply(catalog['hi-plain-weave-v1'].hi[0]);
  await page.waitForFunction(()=>document.querySelector('[data-action=done]')?.disabled===false);
  assert.equal(await page.locator('#last-played').count(),0);
  await page.locator('[data-action=done]').click();
  await page.waitForFunction(()=>document.querySelector('#confirmed')?.textContent==='1');
  assert.equal(await page.locator('#last-played').count(),0);
  assert.equal(narrations.length,0);assert.equal(turns.length,0);
  configured=true;
  await page.goto(root+'/?course=knot-practice#settings',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>document.querySelector('#coach-enabled')?.disabled===false);
  assert.equal(await page.locator('#coach-enabled').isChecked(),false);
  await page.locator('#coach-language').selectOption('en');
  await page.goto(root+'/?course=knot-practice',{waitUntil:'domcontentloaded'});
  await page.locator('[data-action=start-voice-mode]').click();
  await page.locator('#dialog-yes').click();
  const ready=()=>page.waitForFunction(()=>document.querySelector('[data-action=done]')?.disabled===false&&document.querySelector('#confirmed'));
  await page.waitForFunction(()=>document.querySelector('#last-played')?.textContent==='1');await ready();
  assert(narrations.some(x=>x.language==='en'&&x.kind==='instruction'&&x.selected===1));
  const firstInstruction=narrations.find(x=>x.kind==='instruction'&&x.selected===1);
  await assertReply(catalog[firstInstruction.lessonId].en[0]);
  assert.ok(await page.evaluate(()=>window.playedOnPrimedPlayer));
  const voiceOptions=page.locator('#practice-preferences:not([open]) > summary');
  if(await voiceOptions.count())await voiceOptions.click();
  for(const language of ['hi','ta']){
    const count=narrations.length;
    await page.locator('#coach-language').selectOption(language);
    await page.waitForFunction(code=>document.querySelector('#coach-language')?.value===code,language);
    await ready();
    await page.locator('[data-action=repeat]').click();
    await ready();
    assert(narrations.slice(count).some(x=>x.language===language&&x.kind==='instruction'&&x.selected===1));
    await assertReply(catalog[firstInstruction.lessonId][language][0]);
    assert.notEqual(await page.locator('#confirmed').innerText(),'1');
  }
  console.log('English, Hindi and Tamil instructions all used the API.');
  queue.push({action:'status',transcript:'நான் எங்கே இருந்தேன்?',reply:'test status receipt'});
  await page.evaluate(()=>window.fixtureSpeak());
  await page.waitForFunction(()=>document.querySelector('#heard')?.textContent.includes('நான் எங்கே இருந்தேன்'));
  await ready();
  assert(turns[0].audio && !turns[0].text);const bytes=Buffer.from(turns[0].audio,'base64');
  assert.equal(bytes.toString('ascii',0,4),'RIFF');assert.equal(bytes.readUInt32LE(24),16000);
  assert(narrations.some(x=>x.kind==='status'&&x.language==='ta'&&x.lastPlayed===1));
  const input=page.locator('#coach-form input[name=question], #coach-form textarea[name=question]');
  await assertReply(progress.ta.status_none_completed+' '+progress.ta.status_played.replace('{step}','1'));
  // A reply must remain readable before synthesis resolves, after rejection, and on a manual retry.
  const exactAnswer='முதலில் இரண்டு சிவப்பு முடிச்சுகளைப் போடுங்கள். & என்பதைப் படிக்கவும்.';
  let releaseFailure;
  rejectPendingReply=new Promise(resolve=>{releaseFailure=resolve;});
  queue.push({action:'answer',reply:exactAnswer});
  const failedReply=page.waitForResponse(res=>res.url().includes('/api/learner/speech/')&&res.status()===429);
  const pendingClip=page.waitForRequest(req=>req.url().includes('/api/learner/speech/'));
  await input.fill('Which yarn goes first?');
  await input.press('Enter');
  await pendingClip;
  await assertReply(exactAnswer);
  assert.equal(await transcript.getAttribute('lang'),'ta');
  releaseFailure();
  await failedReply;
  rejectPendingReply=null;
  await ready();
  await assertReply(exactAnswer);
  const beforeRetry={turns:turns.length,clips:await page.evaluate(()=>window.startedClips),requests:speechRequests.length};
  const checkpoint=await page.locator('#confirmed').innerText();
  await replyPanel.locator('[data-action=listen-reply]').click();
  await page.waitForFunction(previous=>window.startedClips>previous,beforeRetry.clips);
  await ready();
  await assertReply(exactAnswer);
  assert.equal(speechRequests.length,beforeRetry.requests+1);
  assert.equal(speechRequests.at(-1),speechRequests.at(-2));
  assert.equal(turns.length,beforeRetry.turns,'Retrying the voice must not ask the coach to answer again.');
  assert.equal(await page.locator('#confirmed').innerText(),checkpoint);
  assert.equal(await page.locator('#last-played').innerText(),'1');

  async function ask(text, action, authorization) {
    queue.push({action, transcript:text, confirmed:Boolean(authorization), authorization});
    await input.fill(text);
    await input.press('Enter');
    await page.waitForFunction(t=>document.querySelector('#heard')?.textContent.includes(t),text);
    await ready();
    return turns.at(-1).context;
  }
  assert.equal((await ask('शायद पूरा हो गया','checkNext')).awaitingConfirmation,false);
  queue.push({action:'clarify', transcript:'', reply:'I could not hear that.'});
  const unclearAudio = page.waitForResponse(response=>response.url().endsWith('/api/learner/turn'));
  await page.evaluate(()=>window.fixtureSpeak());
  await unclearAudio;
  await ready();
  assert.equal((await ask('हाँ, लेकिन फिर से सुनाओ','repeat')).awaitingConfirmation,true);
  assert.equal((await ask('ஆம்','clarify')).awaitingConfirmation,false);
  assert.notEqual(await page.locator('#confirmed').innerText(),'1');
  const direct = 'हो गया, अगला बताओ';
  queue.push({action:'done', transcript:direct, confirmed:true, authorization:'direct'});
  await page.evaluate(()=>window.fixtureSpeak());
  await page.waitForFunction(()=>document.querySelector('#confirmed')?.textContent==='1'
    && document.querySelector('#last-played')?.textContent==='2');
  await ready();
  assert.ok(turns.at(-1).audio);
  assert.equal(turns.at(-1).context.awaitingConfirmation,false);
  assert(narrations.some(x=>x.kind==='instruction'&&x.selected===2&&x.language==='ta'));
  await assertReply(catalog[firstInstruction.lessonId].ta[1]);
  let release;queue.push({action:'done',transcript:'ஆம்',wait:new Promise(r=>release=r)});
  await input.fill('later reply');await input.press('Enter');await page.waitForTimeout(120);
  await page.locator('[data-action=pause]').click();release();await page.waitForTimeout(280);
  assert.equal(await page.locator('#confirmed').innerText(),'1');
  const spokenCount=narrations.length;
  await page.locator('[data-pref=spokenFeedback]').evaluate(el=>{const d=el.closest('details');if(d)d.open=true;});
  await page.locator('[data-pref=spokenFeedback]').selectOption('text');
  await page.locator('[data-action=start-voice-mode]').click();await ready();
  await page.locator('[data-action=repeat]').click();await ready();
  assert.equal(narrations.length,spokenCount,'Text feedback must not request synthesis.');
  assert.equal((await ask('शायद अब पूरा हुआ','checkNext')).awaitingConfirmation,false);
  assert.equal((await ask('unclear sounds','clarify')).awaitingConfirmation,true);
  assert.equal((await ask('yes','clarify')).awaitingConfirmation,false);
  assert.equal((await ask('I may be done now','checkNext')).awaitingConfirmation,false);
  assert.equal((await ask('Go ahead with that','done','pending')).awaitingConfirmation,true);
  assert.equal(await page.locator('#confirmed').innerText(),'2');
  assert.equal((await ask('सिर्फ अगला सुनाओ','next')).awaitingConfirmation,false);
  assert.equal(await page.locator('[data-loom-stage]').getAttribute('data-step'),'4');
  assert.equal(await page.locator('#confirmed').innerText(),'2');
  await input.fill('எத்தனை முடிச்சுகள்');await input.press('Enter');
  await page.waitForFunction(()=>document.querySelector('#coach-enabled')?.checked===false);
  await ready();assert.equal(await page.locator('#confirmed').innerText(),'2');
  // The Hindi lesson was only read earlier. A failed API reply cannot turn it into heard progress.
  await page.goto(root+'/?course=hi-plain-weave#settings',{waitUntil:'domcontentloaded'});
  await page.locator('#coach-language').selectOption('hi');
  await page.locator('#coach-enabled').check();
  await page.locator('[data-pref=spokenFeedback]').evaluate(el=>{const d=el.closest('details');if(d)d.open=true;});
  await page.locator('[data-pref=spokenFeedback]').selectOption('voice');
  // Navigating the studio keeps the consent given in Settings for this tab.
  await page.locator('#nav a[href="#lessons"]').click();
  await page.locator('article:has(img[src*="plain-weave"]) a[data-book-id]').first().click();
  failSpeech=true;
  const failedAudio=page.waitForResponse(resp=>resp.url().endsWith('/api/learner/narration')&&resp.status()===503);
  await page.locator('[data-action=start-voice-mode]').click();
  await failedAudio;
  await ready();
  assert.equal(await page.locator('#confirmed').innerText(),'1');
  assert.notEqual(await page.locator('#last-played').innerText(),'2');
  // On a spoken-instruction failure, the precise script remains available for reading and retry.
  await page.locator('[data-action=repeat]').click();
  await ready();
  await assertReply(catalog['hi-plain-weave-v1'].hi[1]);
  assert.notEqual(await page.locator('#last-played').innerText(),'2');
  failSpeech=false;
  await replyPanel.locator('[data-action=listen-reply]').click();
  await page.waitForFunction(()=>document.querySelector('#last-played')?.textContent==='2');
  await ready();
  await assertReply(catalog['hi-plain-weave-v1'].hi[1]);
  assert.equal(await page.locator('#confirmed').innerText(),'1');
  assert.equal(await page.evaluate(()=>window.deviceSpeechCalls),0);
  assert.ok(await page.evaluate(()=>window.playedOnPrimedPlayer),'API audio must start on a player primed by a learner gesture.');
  assert.deepEqual(unexpected,[]);
  assert.deepEqual(errors,[]);
  console.log('PASS visible replies before and after an API failure, retry on the same learner-activated player, consent, multilingual VAD from worklet PCM, audible Tamil instructions and status without device voices, direct spoken completion, confirmation redirection, navigation-only next, next translated instruction, stale-turn cancellation, text-only recovery and zero local listening or speech playback.');
 }catch(error){if(debugPage)console.error('Visible learner state:',(await debugPage.locator('body').innerText({timeout:5000}).catch(()=>'' )).slice(0,1600));throw error;}finally{await browser.close();}
}
run().catch(e=>{console.error(e);process.exitCode=1});
