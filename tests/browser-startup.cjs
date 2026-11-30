'use strict';
const {developerSetting} = require('../scripts/developer-settings.cjs');
// Start the local app first, then run node tests/browser-startup.cjs [http://127.0.0.1:3000/].
const assert = require('node:assert/strict');
const {chromium} = require(developerSetting('PLAYWRIGHT_MODULE') || 'playwright');

async function main() {
  const origin = new URL(process.argv[2] || 'http://127.0.0.1:3000/');
  assert.ok(['127.0.0.1','localhost','[::1]'].includes(origin.hostname));
  const browser = await chromium.launch({
    headless:true,
    ...(developerSetting('CHROMIUM') ? {executablePath:developerSetting('CHROMIUM')} : {})
  });
  let page;
  try {
    const supported = await browser.newContext();
    page = await supported.newPage();
    page.setDefaultTimeout(60000);
    const sounds=[];
    supported.on('request',req=>{
      if(/\/api\/learner\/(?:narration|lesson-step|speech\/)|\/assets\/sample\/.*\.wav/.test(req.url()))sounds.push(req.url());
    });
    await supported.route('**/api/learner/coach',route=>route.fulfill({json:{available:true,provider:'gemini',model:'fixture'}}));
    await page.goto(origin.href);
    await page.locator('main a[href="#lessons"]').first().waitFor();
    assert.equal(await page.locator('.catalog-resume').count(),0);
    await page.locator('#nav a[href="#lessons"]').click();
    const links=page.locator('.library-lesson a.library-link');
    await links.nth(2).waitFor();assert.equal(await links.count(),3);
    await page.locator('[data-filter=saved]').click();
    await page.locator('.directory-empty').waitFor();
    await page.locator('[data-filter=all]').click();
    await links.filter({hasText:'Fold a paper dart'}).click();
    await page.locator('[data-action=start-text-mode]').click();
    await page.locator('[data-action=done]').click();
    await page.waitForFunction(()=>document.querySelector('#confirmed')?.textContent==='1');
    await page.reload();
    await page.locator('[data-action=start-text-mode]').click();
    await page.waitForFunction(()=>document.querySelector('#confirmed')?.textContent==='1' &&
      document.querySelector('.group-index')?.textContent.includes('2 / 6'));
    assert.deepEqual(sounds,[],'Text practice must stay silent through a reload.');
    await page.goto(new URL('/workshop.html',origin).href);
    await page.locator('#workspace').waitFor({state:'visible'});
    await page.goto(new URL('/?course=knot-practice',origin).href);
    await page.getByRole('heading',{name:'First knot pattern',exact:true}).waitFor();
    assert.equal(new URL(page.url()).searchParams.has('course'),false);
    await page.goto(origin.href);
    await page.locator('main a[href="#lessons"]').first().waitFor();
    const persistedRevision=await page.evaluate(async()=>{
      const {openStore}=await import('/store.js'),{sampleLesson}=await import('/copy.js');
      const store=await openStore(sampleLesson);
      try{return (await store.load()).lesson.id;}finally{store.close();}
    });
    assert.equal(persistedRevision,'paper-dart-v1','Previewing a knot lesson must leave the previous practice selection intact.');
    await supported.close();

    const returning = await browser.newContext();
    const existingPage = await returning.newPage();
    await existingPage.goto(new URL('/assets/lessons/catalog.json',origin).href);
    const savedId = await existingPage.evaluate(async()=>{
      const {openStore,makeMemoryStore}=await import('/store.js');
      const {sampleLesson}=await import('/copy.js');
      const {paperDartLesson}=await import('/learner-lessons.js');
      const memory=makeMemoryStore(sampleLesson,null,paperDartLesson);
      if ((await memory.load()).lesson.id!==paperDartLesson.id) throw Error('Temporary practice should start on the dart.');
      if ((await memory.restoreSample(paperDartLesson.id)).id!==sampleLesson.id) throw Error('Restore must preserve the included sample.');
      const oldStore=await openStore(sampleLesson);
      try{return (await oldStore.createAttempt(null)).attempt.id;}finally{oldStore.close();}
    });
    await existingPage.goto(origin.href);
    await existingPage.locator('main a[href="#lessons"]').first().waitFor();
    const restoredId=await existingPage.evaluate(async()=>{
      const {openStore}=await import('/store.js');
      const {sampleLesson}=await import('/copy.js');
      const {paperDartLesson}=await import('/learner-lessons.js');
      const store=await openStore(sampleLesson,paperDartLesson);
      try{return (await store.load()).attempt.id;}finally{store.close();}
    });
    assert.equal(restoredId,savedId);
    await returning.close();

    const legacy = await browser.newContext();
    await legacy.addInitScript(()=>{window.structuredClone = undefined;});
    const old = await legacy.newPage();
    for (const route of ['/','/workshop.html']) {
      await old.goto(new URL(route,origin).href);
      await old.getByRole('heading',{name:'Update your browser to open HunarSetu'}).waitFor();
      assert.equal(await old.locator('script[type=module]').count(),0);
    }
    console.log('PASS browser '+browser.version()+': fresh dart, returning selection and attempt, explicit lesson link, temporary practice, silent text practice and reload, both shells and capability notices.');
    await legacy.close();
  } catch (error) {
    if (page && !page.isClosed()) console.error('Visible test state:',await page.locator('main').innerText());
    throw error;
  } finally { await browser.close(); }
}
main().catch(error=>{console.error(error);process.exitCode=1;});
