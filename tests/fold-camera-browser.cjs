const {developerSetting} = require('../scripts/developer-settings.cjs');
// Browser integration using a synthetic camera and explicit provider fixtures.
const assert=require('node:assert/strict');
const {chromium}=require(developerSetting('PLAYWRIGHT_MODULE')||'playwright');
const base=developerSetting('STUDIO_URL')||'http://127.0.0.1:3000';
const button=(page,name)=>page.locator('[data-fold-action="'+name+'"]').last();
async function run(){
  const browser=await chromium.launch({headless:true,...(developerSetting('CHROMIUM')?{executablePath:developerSetting('CHROMIUM')}:{}),
    args:['--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--autoplay-policy=no-user-gesture-required']});
  try{
    const context=await browser.newContext({reducedMotion:'reduce',permissions:['camera'],viewport:{width:390,height:800}});
    let configured=false,replyState='one_corner',rateLimited=false,voiceInspect=false,speechCalls=0,requests=0;
    const replies={one_corner:'Fold the other top corner to the centre line.',both_corners:'Both top corners meet the line.',unclear:'Move your hand away from the fold.'};
    const errors=[];
    await context.route('**/api/learner/coach',route=>route.fulfill({json:{available:configured}}));
    const audio=await context.request.get(base+'/assets/sample/1.wav');assert.equal(audio.status(),200);
    const wav=await audio.body();
    await context.route('**/api/learner/narration',route=>route.fulfill({body:wav,contentType:'audio/wav'}));
    await context.route('**/api/learner/speech/**',route=>{speechCalls++;return route.fulfill({body:wav,contentType:'audio/wav'});});
    await context.route('**/api/learner/turn',route=>{
      const turn=route.request().postDataJSON();
      assert.equal(turn.context.lessonId,'paper-dart-v1');
      voiceInspect=true;
      return route.fulfill({json:{action:'inspect',transcript:'Can you inspect how it looks?',language:'en',reply:'Let me see the fold.'}});
    });
    await context.route('**/api/learner/fold-check',route=>{
      requests++;
      const q=route.request().postDataJSON();
      assert.deepEqual(Object.keys(q).sort(),['image','language']);
      assert.equal(q.language,'en');
      assert.equal(Buffer.from(q.image,'base64').subarray(0,2).toString('hex'),'ffd8');
      return rateLimited?route.fulfill({status:429,headers:{'Retry-After':'10'},json:{detail:{code:'provider_busy'}}}):
        route.fulfill({json:{state:replyState,language:'en',reply:replies[replyState],speechToken:'fold-valid-ticket'}});
    });
    await context.addInitScript(()=>{
      window.fixtureTracks=[];window.cameraOpens=0;window.denyCamera=false;
      const original=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
      navigator.mediaDevices.getUserMedia=async options=>{
        if(!options.video)return original(options);
        window.cameraOpens++;if(window.denyCamera)throw new DOMException('Denied','NotAllowedError');
        const stream=await original(options);window.fixtureTracks.push(...stream.getVideoTracks());return stream;
      };
    });
    const page=await context.newPage();page.setDefaultTimeout(60000);page.on('pageerror',e=>errors.push(e.message));
    const action=name=>page.locator('[data-action="'+name+'"]').first();
    async function enter(){
      await page.goto(base+'/?course=paper-dart',{waitUntil:'domcontentloaded'});
      await action('start-text-mode').click();
      await action('done').waitFor();
      assert.equal(await page.locator('[data-action=fold-check]').count(),0);
      if((await page.locator('.group-index').textContent()).includes('Step 1 /')){
        await action('exit-mode').click();
        await action('setup-live-mode').click();
        assert.equal(await page.locator('[data-live=photo]').isVisible(),false);
        await page.locator('[data-live=close]').click();
        await action('start-text-mode').click();
        await action('done').click();
        await page.waitForFunction(()=>document.querySelector('.group-index')?.textContent.includes('Step 2 /'));
      }
      await action('exit-mode').click();
      await action('setup-live-mode').click();
      await page.locator('[data-live=photo]').click();
    }
    const open=()=>action('fold-check').click();
    const shot=async()=>{await button(page,'open').click();await button(page,'capture').click();await page.locator('.fold-frame img').waitFor();
      assert.equal(await page.evaluate(()=>window.fixtureTracks.every(track=>track.readyState==='ended')),true);};
    await enter();
    assert.equal(await page.evaluate(()=>window.cameraOpens),0);
    await button(page,'examples').click();assert.equal(await page.locator('.fold-examples figure').count(),3);
    await page.waitForFunction(()=>[...document.querySelectorAll('.fold-examples img')].every(img=>img.complete&&img.naturalWidth>0));
    await button(page,'back').click();await shot();assert.equal(await button(page,'send').isDisabled(),true);
    await button(page,'close').click();assert.equal(requests,0);
    await page.evaluate(()=>window.denyCamera=true);await open();await button(page,'open').click();
    await page.getByText(/Camera unavailable/).waitFor();await page.keyboard.press('Escape');assert.equal(requests,0);
    configured=true;
    await enter();
    await shot();assert.equal(requests,0);
    await button(page,'retake').click();await button(page,'capture').click();
    const checkpoint=await page.locator('.group-index').textContent();
    for(const state of Object.keys(replies)){
      replyState=state;
      if(state!=='one_corner'){await open();await shot();}
      if(state==='one_corner'){rateLimited=true;await button(page,'send').click();await page.getByText(/service limit was reached/i).waitFor();rateLimited=false;}
      await button(page,'send').click();await page.waitForFunction(value=>document.querySelector('#coach-reply-heading + p')?.textContent===value,replies[state]);
      assert.equal(await page.locator('.group-index').textContent(),checkpoint);
    }
    await open();await button(page,'open').click();await page.locator('.fold-frame video').waitFor();
    await page.evaluate(()=>{location.hash='#home';});await page.locator('#fold-camera-dialog').waitFor({state:'detached'});
    await page.locator('body[data-screen=home]').waitFor();
    assert.equal(await page.evaluate(()=>window.fixtureTracks.every(track=>track.readyState==='ended')),true);
    await page.goto(base+'/?course=paper-dart',{waitUntil:'domcontentloaded'});
    await action('start-text-mode').click();
    await page.locator('#coach-question:enabled').waitFor();
    const closedOptions=page.locator('#practice-preferences:not([open]) > summary');
    if(await closedOptions.count())await closedOptions.click();
    await page.locator('#coach-enabled').check();
    const priorCameras=await page.evaluate(()=>window.cameraOpens);
    await page.locator('#coach-question').fill('Can you inspect how it looks?');await page.locator('#coach-form button[type="submit"]').click();
    await page.waitForFunction(()=>document.querySelector('#heard')?.textContent.includes('inspect'));
    assert.equal(voiceInspect,true);
    assert.equal(await page.locator('#fold-camera-dialog').count(),0);
    assert.equal(await page.evaluate(()=>window.cameraOpens),priorCameras);
    assert.equal(speechCalls,0,'Text practice does not synthesize a reply.');
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),true);
    await page.locator('#coach-enabled').uncheck();
    for(let step=2;step<=6;step++){
      await page.locator('[data-action="done"]:enabled').click();
      await page.waitForFunction(value=>document.getElementById('confirmed')?.textContent===String(value),step);
    }
    await page.reload();await action('start-text-mode').click();await page.waitForFunction(()=>document.getElementById('confirmed')?.textContent==='6');
    assert.match(await page.locator('.group-index').textContent(),/Step 6 \/ 6/);
    assert.deepEqual(errors,[]);
    console.log('PASS: step-two gating, consent, keyless examples, camera denial, preview, retake, three outcomes, 429 retry, explicit Live photo entry, silent Text command isolation, progress preservation, navigation cleanup, mobile layout and all six steps retained on reload.');
  }finally{await browser.close();}
}
run().catch(e=>{console.error(e);process.exitCode=1;});
