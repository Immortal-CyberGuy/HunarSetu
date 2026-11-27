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
    await page.goto(origin.href);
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
    await supported.close();

    const legacy = await browser.newContext();
    await legacy.addInitScript(()=>{window.structuredClone = undefined;});
    const old = await legacy.newPage();
    for (const route of ['/','/workshop.html']) {
      await old.goto(new URL(route,origin).href);
      await old.getByRole('heading',{name:'Update your browser to open Talim Saathi'}).waitFor();
      assert.equal(await old.locator('script[type=module]').count(),0);
    }
    console.log('PASS browser '+browser.version()+': both shells, manual confirmation and reload, capability notice on both pages.');
    await legacy.close();
  } catch (error) {
    if (page && !page.isClosed()) console.error('Visible test state:',await page.locator('main').innerText());
    throw error;
  } finally { await browser.close(); }
}
main().catch(error=>{console.error(error);process.exitCode=1;});
