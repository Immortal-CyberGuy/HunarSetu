'use strict';
const assert = require('node:assert/strict');
const {chromium} = require(process.env.TALIM_PLAYWRIGHT_MODULE || 'playwright');

const base = new URL(process.env.TALIM_STUDIO_URL || 'http://127.0.0.1:3000');
assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(base.hostname), 'Use a local studio for this fixture.');

async function run() {
  const browser = await chromium.launch({
    headless: true,
    ...(process.env.TALIM_CHROMIUM ? {executablePath: process.env.TALIM_CHROMIUM} : {}),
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
        for(const screen of ['home','lessons','practice']){
          await page.goto(new URL('/#'+screen,base).href,{waitUntil:'domcontentloaded'});
          await page.locator('body[data-screen="'+screen+'"] main h1').waitFor();
          await page.evaluate(async()=>{await document.fonts.ready;window.scrollTo(0,0);});
          const entries=page.locator('main [data-action=open-live]');
          await entries.first().waitFor();
          // Measure before clicking. Playwright would otherwise scroll a misplaced CTA into view.
          const entryIndex=await entries.evaluateAll(elements=>elements.findIndex(el=>{
            const r=el.getBoundingClientRect();
            if(el.disabled || r.width<1 || r.height<1 || r.top<0 || r.bottom>innerHeight || r.left<0 || r.right>innerWidth)return false;
            return el.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));
          }));
          assert.ok(entryIndex>=0,screen+' must offer an unobstructed Live entry in the first viewport at '+width+'px ('+language+').');
          const entry=entries.nth(entryIndex);
          positions.push([screen,Math.round((await entry.boundingBox()).y)]);
          await entry.focus();
          await page.keyboard.press('Enter');
          const dialog=page.locator('#kram-live-dialog:modal');
          await dialog.waitFor();
          assert.ok(await dialog.locator('[data-live=step]').textContent());
          for(const key of ['camera','microphone']){
            assert.equal(await dialog.locator('[data-live='+key+']').getAttribute('aria-pressed'),'false');
          }
          assert.equal(await page.evaluate(()=>window.mediaOpenCount),0);
          if(screen==='home' && language==='en' && width===390){
            await page.addScriptTag({path:process.env.TALIM_AXE || require.resolve('axe-core/axe.min.js')});
            const violations=await page.evaluate(async()=>{
              const result=await axe.run(document.querySelector('#kram-live-dialog'),{
                runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}
              });
              return result.violations.map(rule=>[rule.id,rule.nodes.map(node=>node.target)]);
            });
            assert.deepEqual(violations,[],'The open Live coach must pass the automated accessibility checks.');
          }
          await page.keyboard.press('Escape');
          await dialog.waitFor({state:'detached'});
        }
        if(language==='ur'){
          for(const screen of ['settings','help']){
            await page.locator('#nav a[href="#'+screen+'"]').click();
            await page.locator('body[data-screen="'+screen+'"] main [data-action=open-live]').click();
            const dialog=page.locator('#kram-live-dialog:modal');
            await dialog.waitFor();
            assert.equal(await page.evaluate(()=>window.mediaOpenCount),0);
            await page.keyboard.press('Escape');
            await dialog.waitFor({state:'detached'});
          }
        }
        assert.equal(mediaRequests,0,'Opening the coach must not contact a media provider.');
        assert.deepEqual(errors,[]);
        console.log('PASS Live entry, first viewport, '+width+'×'+height+' ('+language+')',positions);
      } finally { await context.close(); }
    }
  } finally { await browser.close(); }
}
run().catch(error=>{console.error(error);process.exitCode=1;});
