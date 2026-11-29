'use strict';
// Start the local app first, then run node tests/browser-startup.cjs [http://127.0.0.1:3000/].
const assert = require('node:assert/strict');
const {chromium} = require(process.env.TALIM_PLAYWRIGHT_MODULE || 'playwright');

async function main() {
  const origin = new URL(process.argv[2] || 'http://127.0.0.1:3000/');
  assert.ok(['127.0.0.1','localhost','[::1]'].includes(origin.hostname));
  const browser = await chromium.launch({
    headless:true,
    ...(process.env.TALIM_CHROMIUM ? {executablePath:process.env.TALIM_CHROMIUM} : {})
  });
  let page;
  try {
    const supported = await browser.newContext();
    page = await supported.newPage();
    page.setDefaultTimeout(60000);
    // Supply a known server-delivered voice so the playback assertion is independent of Google quota.
    const clip = await supported.request.get(new URL('/assets/sample/1.wav',origin).href);
    assert.equal(clip.status(),200);
    const audio = await clip.body();
    await supported.route('**/api/learner/coach',route=>route.fulfill({json:{available:true,provider:'gemini',model:'fixture'}}));
    await supported.route('**/api/learner/narration',route=>route.fulfill({body:audio,contentType:'audio/wav'}));
    await page.goto(origin.href);
    await page.locator('#lesson-name').filter({hasText:'Fold a paper dart'}).waitFor();
    assert.equal(await page.locator('.library-lesson').count(),0);
    await page.locator('#nav a[href="#lessons"]').click();
    await page.locator('.library-lesson').first().waitFor();
    assert.equal(await page.locator('.library-lesson').count(),3);
    await page.locator('[data-filter=saved]').click();
    await page.locator('.directory-empty').waitFor();
    await page.locator('#nav a[href="#settings"]').click();
    await page.locator('#coach-enabled').check();
    await page.locator('#nav a[href="#home"]').click();
    await page.locator('[data-action=manual-start]').click();
    await page.waitForFunction(()=>document.querySelector('#last-played')?.textContent==='1'
      && !document.querySelector('[data-action=done]')?.disabled, null, {timeout:60000});
    await page.locator('[data-action=done]').click();
    const recovered = () => document.querySelector('#confirmed')?.textContent==='1'
      && document.querySelector('#last-played')?.textContent==='2';
    await page.waitForFunction(recovered,null,{timeout:60000});
    await page.reload();
    await page.waitForFunction(recovered,null,{timeout:60000});
    await page.goto(new URL('/workshop.html',origin).href);
    await page.locator('#workspace').waitFor({state:'visible'});
    await page.goto(new URL('/?course=knot-practice',origin).href);
    await page.locator('#lesson-name').filter({hasText:'First knot pattern'}).waitFor();
    assert.equal(new URL(page.url()).searchParams.has('course'),false);
    await page.goto(origin.href);
    await page.locator('#lesson-name').filter({hasText:'First knot pattern'}).waitFor();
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
    await existingPage.locator('#lesson-name').filter({hasText:'First knot pattern'}).waitFor();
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
      await old.getByRole('heading',{name:'Update your browser to open Kram Studio'}).waitFor();
      assert.equal(await old.locator('script[type=module]').count(),0);
    }
    console.log('PASS browser '+browser.version()+': fresh dart, returning selection and attempt, explicit lesson link, temporary practice, playback and reload, both shells and capability notices.');
    await legacy.close();
  } catch (error) {
    if (page && !page.isClosed()) console.error('Visible test state:',await page.locator('main').innerText());
    throw error;
  } finally { await browser.close(); }
}
main().catch(error=>{console.error(error);process.exitCode=1;});
