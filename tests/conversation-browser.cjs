const {developerSetting} = require('../scripts/developer-settings.cjs');
// Exercise typed natural conversation against the same cloud transport as spoken turns.
const assert=require('node:assert/strict');
const {chromium}=require(developerSetting('PLAYWRIGHT_MODULE')||'playwright');
const root=developerSetting('STUDIO_URL')||'http://127.0.0.1:3000';
const statusCopy=require('../web/assets/learner-progress.json');
async function run(){
  const browser=await chromium.launch({headless:true,...(developerSetting('CHROMIUM')?{executablePath:developerSetting('CHROMIUM')}:{})});
  try{
    const context=await browser.newContext({locale:'hi-IN'});
    const errors=[],unexpected=[],turns=[];
    const page=await context.newPage();
    page.setDefaultTimeout(60000);page.on('pageerror',error=>errors.push(error.message));
    page.on('websocket',socket=>unexpected.push(socket.url()));
    page.on('request',req=>{if(/\/learner\/(?:speech\/|narration)|\/assets\/(?:sample|prompts)\//.test(req.url()))unexpected.push(req.url());});
    await context.route('**/api/learner/coach',route=>route.fulfill({json:{available:true}}));
    await context.route('**/api/learner/turn',async route=>{
      const body=route.request().postDataJSON();
      const language=body.replyLanguage;
      assert.equal(typeof body.text,'string');assert(!body.audio);turns.push(body);
      let action='answer',confirmed=false;
      switch(body.text){
        case 'Can you remind me where I stopped?':case 'ताना कहाँ तक पहुँचा था?':action='status';break;
        case 'I think this one is finished':action='checkNext';break;
        case 'नहीं, ज़रा रुकिए':action='negative';break;
        case 'हाँ जी, मैंने यह कर लिया':action='done';confirmed=body.context.awaitingConfirmation;break;
      }
      await route.fulfill({json:{action,confirmed,language,transcript:body.text,reply:'Fixture reply',detectedLanguage:language}});
    });
    await page.goto(new URL('/#settings',root).href,{waitUntil:'domcontentloaded'});
    await page.locator('#coach-language').selectOption('en');
    await page.locator('[data-pref=spokenFeedback]').selectOption('text');
    await page.locator('#coach-enabled').check();
    await page.locator('#nav a[href="#lessons"]').click();
    await page.locator('.library-lesson a.library-link').first().click();
    await page.locator('[data-action=start-text-mode]').click();
    const ready=()=>page.waitForFunction(()=>document.querySelector('[data-action=done]')?.disabled===false);
    const ask=async text=>{
      await ready();const field=page.locator('#coach-form [name=question]');await field.fill(text);await field.press('Enter');
      await page.waitForFunction(phrase=>document.querySelector('#heard')?.textContent.includes(phrase),text);await ready();
    };
    const counters=async n=>{
      await page.waitForFunction(count=>Number(document.querySelector('#confirmed')?.textContent)===count || count===0&&!/\d/.test(document.querySelector('#confirmed')?.textContent||''),n);
      const lastPlayed=await page.evaluate(async()=>{
        const {openStore}=await import('/store.js'),{sampleLesson}=await import('/copy.js');
        const db=await openStore(sampleLesson);
        try{return (await db.load()).attempt.lastPlayed;}finally{db.close();}
      });
      assert.equal(lastPlayed,null,'Reading must never count as heard audio');
    };
    await ask('Can you remind me where I stopped?');await counters(0);
    assert.equal(await page.locator('#response').innerText(),statusCopy.en.status_none_completed+' '+statusCopy.en.status_none_played);
    await page.locator('#practice-preferences > summary').click();
    await page.locator('#coach-language').selectOption('hi');await ready();
    await ask('ताना कहाँ तक पहुँचा था?');
    assert.equal(await page.locator('#response').innerText(),statusCopy.hi.status_none_completed+' '+statusCopy.hi.status_none_played);
    await ask('I think this one is finished');await counters(0);
    await ask('नहीं, ज़रा रुकिए');await counters(0);
    await ask('हाँ जी, मैंने यह कर लिया');await counters(0);
    assert.equal(turns.at(-1).context.awaitingConfirmation,false);
    await ask('हाँ जी, मैंने यह कर लिया');await counters(1);
    assert.equal(turns.at(-1).context.awaitingConfirmation,true);
    await ask('I think this one is finished');await page.locator('[data-action=exit-mode]').click();
    await page.locator('[data-action=start-text-mode]').click();await ready();await ask('हाँ जी, मैंने यह कर लिया');await counters(1);
    assert.equal(turns.at(-1).context.awaitingConfirmation,false);
    assert.deepEqual([...new Set(turns.map(turn=>turn.replyLanguage))],['en','hi']);
    assert.deepEqual(unexpected,[]);assert.deepEqual(errors,[]);
    console.log('PASS typed API conversation, Hindi status, natural affirmative guard, exit invalidation and muted practice.');
  }finally{await browser.close();}
}
run().catch(error=>{console.error(error);process.exitCode=1;});
