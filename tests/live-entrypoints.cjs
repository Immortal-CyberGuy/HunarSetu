'use strict';
const {developerSetting} = require('../scripts/developer-settings.cjs');
const assert = require('node:assert/strict');
const {chromium} = require(developerSetting('PLAYWRIGHT_MODULE') || 'playwright');

const base = new URL(developerSetting('STUDIO_URL') || 'http://127.0.0.1:3000');
assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(base.hostname), 'Use a local studio for this fixture.');

async function run() {
  const browser = await chromium.launch({
    headless: true,
    ...(developerSetting('CHROMIUM') ? {executablePath: developerSetting('CHROMIUM')} : {}),
    args: ['--disable-webgl', '--use-fake-device-for-media-stream']
  });
  try {
    for (const [width,height,language] of [[1440,900,'en'],[390,844,'en'],[320,650,'en'],[390,844,'ur']]) {
      const context = await browser.newContext({viewport:{width,height}, reducedMotion:'reduce', serviceWorkers:'block'});
      try {
        let mediaRequests=0;
        await context.route('**/api/learner/coach',route=>route.fulfill({json:{available:false}}));
        await context.route('**/api/learner/live/token',route=>{mediaRequests++;return route.abort();});
        await context.routeWebSocket(/.*/,socket=>{mediaRequests++;socket.close();});
        await context.addInitScript(()=>{
          window.mediaOpenCount=0;
          navigator.mediaDevices.getUserMedia=async()=>{
            window.mediaOpenCount++;
            throw new Error('No device should open during preview navigation.');
          };
        });
        const page=await context.newPage();
        page.setDefaultTimeout(65000);
        page.setDefaultNavigationTimeout(90000);
        const errors=[];
        page.on('pageerror',error=>errors.push(error.message));
        if(language!=='en'){
          await page.goto(new URL('/#settings',base).href,{waitUntil:'domcontentloaded'});
          const preview=page.locator('.preview-coach');
          const englishPreview=await preview.innerText();
          await page.locator('#coach-language').selectOption(language);
          await page.locator('.preview-turns[lang="'+language+'"]').waitFor();
          assert.notEqual(await preview.innerText(),englishPreview,'Reply preview must follow the chosen language.');
          assert.match(await preview.innerText(),/\p{Script=Arabic}/u);
          await page.waitForFunction(code=>document.documentElement.lang===code,language);
        }
        const positions=[];
        for(const screen of ['lessons','practice']){
          await page.goto(new URL('/#'+screen,base).href,{waitUntil:'domcontentloaded'});
          await page.locator('body[data-screen="'+screen+'"] main a[data-book-id]').first().waitFor();
          assert.equal(await page.locator('[data-action=open-live]').count(),0);
          const card=page.locator('main a[data-book-id]').nth(1);
          await card.focus();await page.keyboard.press('Enter');
          await page.locator('#overview-title').waitFor();
          const entry=page.locator('[data-action=setup-live-mode]');
          await entry.focus();await page.keyboard.press('Enter');
          const dialog=page.locator('#hunarsetu-live-dialog:modal');
          await dialog.waitFor();
          assert.ok(await dialog.locator('[data-live=step]').textContent());
          for(const key of ['camera','microphone'])assert.equal(await dialog.locator('[data-live='+key+']').getAttribute('aria-pressed'),'false');
          assert.equal(await page.evaluate(()=>window.mediaOpenCount),0);
          const box=await dialog.boundingBox();
          assert.ok(box.x>=0 && box.x+box.width<=width+1);
          positions.push([screen,Math.round(box.y)]);
          if(screen==='lessons' && language==='en' && width===390){
            await page.addScriptTag({path:developerSetting('AXE') || require.resolve('axe-core/axe.min.js')});
            const violations=await page.evaluate(async()=>{
              const result=await axe.run(document.querySelector('#hunarsetu-live-dialog'),{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}});
              return result.violations.map(rule=>[rule.id,rule.nodes.map(node=>node.target)]);
            });
            assert.deepEqual(violations,[],'The open Live coach must pass the automated accessibility checks.');
          }
          await page.keyboard.press('Escape');await dialog.waitFor({state:'detached'});
          await page.locator('#overview-title').waitFor();
        }
        assert.equal(mediaRequests,0,'Opening the coach must not contact a media provider.');
        assert.deepEqual(errors,[]);
        console.log('PASS Live entry, first viewport, '+width+'×'+height+' ('+language+')',positions);
      } finally { await context.close(); }
    }
  } finally { await browser.close(); }
}
run().catch(error=>{console.error(error);process.exitCode=1;});
