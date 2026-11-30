'use strict';
const {developerSetting} = require('../scripts/developer-settings.cjs');
const assert = require('node:assert/strict');
const {chromium} = require(developerSetting('PLAYWRIGHT_MODULE') || 'playwright');

const base = new URL(developerSetting('STUDIO_URL') || 'http://127.0.0.1:3000');
assert.ok(['localhost','127.0.0.1','[::1]'].includes(base.hostname));

async function shelf(page) {
  return page.evaluate(async () => {
    const [{openStore},{sampleLesson}] = await Promise.all([import('/store.js'),import('/copy.js')]);
    const db = await openStore(sampleLesson);
    try { return (await db.learnerShelf([])).books.map(({id,title,progress})=>({id,title,progress})); }
    finally { db.close(); }
  });
}

async function lightSurface(locator) {
  const looksLight=await locator.evaluate(el=>{
    const style=getComputedStyle(el);
    const channels=style.backgroundColor.match(/[\d.]+/g)?.map(Number) || [];
    return {scheme:style.colorScheme, background:style.backgroundColor,
      light:channels.length>=3 && channels[3]!==0 && channels.slice(0,3).every(n=>n>=185)};
  });
  assert.match(looksLight.scheme,/light/);
  assert.ok(looksLight.light,'Expected an opaque light surface, found '+JSON.stringify(looksLight));
}

async function verify() {
  const browser=await chromium.launch({headless:true,
    ...(developerSetting('CHROMIUM')?{executablePath:developerSetting('CHROMIUM')}:{}),args:['--disable-webgl']});
  try {
    const context=await browser.newContext({viewport:{width:390,height:844},colorScheme:'dark',reducedMotion:'reduce'});
    const events=[];
    await context.exposeBinding('reportSensitiveCall',(_,kind)=>events.push(kind));
    await context.addInitScript(()=>{
      // Expose every attempted use, even if a browser permission would have denied it.
      navigator.mediaDevices.getUserMedia=async constraints=>{
        await window.reportSensitiveCall(constraints.video?'camera':'microphone');
        throw new DOMException('Devices intentionally denied in this fixture.','NotAllowedError');
      };
      HTMLMediaElement.prototype.play=async function(){await window.reportSensitiveCall('play');};
      const start=AudioBufferSourceNode.prototype.start;
      AudioBufferSourceNode.prototype.start=function(...args){window.reportSensitiveCall('audio buffer');return start.apply(this,args);};
    });
    await context.route('**/api/learner/coach',route=>route.fulfill({json:{available:true}}));
    await context.route('**/api/learner/live',route=>route.fulfill({json:{configured:true}}));
    await context.route('**/api/learner/**',route=>{
      const req=route.request(), path=new URL(req.url()).pathname;
      if(req.method()==='GET' && ['/api/learner/coach','/api/learner/live'].includes(path))return route.fallback();
      events.push(req.method()+' '+path);
      return route.fulfill({status:503,json:{detail:{code:'provider_busy'}}});
    });
    await context.routeWebSocket(/.*/,socket=>{events.push('websocket');socket.close();});
    const page=await context.newPage();
    page.setDefaultTimeout(30000);
    const errors=[];
    page.on('pageerror',err=>errors.push(err.message));
    await page.goto(new URL('/#settings',base).href,{waitUntil:'domcontentloaded'});
    await page.locator('#coach-enabled').check();
    await page.locator('#coach-playback').selectOption('voice');
    events.length=0;
    await page.locator('#nav a[href="#lessons"]').click();
    const links=page.locator('.library-lesson :is(h2,h3) a.library-link');
    await links.nth(2).waitFor();
    await page.evaluate(()=>document.fonts.ready);
    const visible=await links.evaluateAll(els=>els.filter(el=>{
      const box=el.getBoundingClientRect();return box.top>=0 && box.bottom<=innerHeight;
    }).map(el=>el.textContent));
    assert.ok(new Set(visible).size>=2,'At least two real lesson titles fit on mobile: '+JSON.stringify(visible));
    await lightSurface(page.locator('html'));
    const before=await shelf(page);
    assert.ok(before.length>=3 && before.every(book=>book.progress===null));
    const link=links.filter({hasText:/plain weave/i});
    const title=(await link.innerText()).trim();
    const url=await link.getAttribute('href');
    const id=decodeURIComponent(url.slice('#lesson/'.length));
    const selected=before.find(book=>book.id===id);
    assert.ok(selected);
    await link.focus();
    await page.keyboard.press('Enter');
    await page.locator('[data-action=start-text-mode]').waitFor();
    assert.equal(new URL(page.url()).hash,url);
    assert.equal((await page.locator('main h1').innerText()).trim(),title);
    await page.goBack();
    await link.waitFor();
    assert.ok(await link.evaluate(el=>el===document.activeElement),'Back should restore focus to the originating lesson');
    await page.keyboard.press('Enter');
    await page.locator('[data-action=setup-live-mode]').click();
    const dialog=page.locator('#hunarsetu-live-dialog:modal');
    await dialog.waitFor();
    await lightSurface(dialog);
    assert.equal(await dialog.locator('[data-live=camera]').getAttribute('aria-pressed'),'false');
    assert.equal(await dialog.locator('[data-live=microphone]').getAttribute('aria-pressed'),'false');
    await page.keyboard.press('Escape');
    await dialog.waitFor({state:'detached'});
    await page.locator('[data-action=start-text-mode]').waitFor();
    assert.deepEqual(await shelf(page),before,'Preview and Live setup preserve all checkpoints');
    assert.deepEqual(events,[],'Browsing and prejoin cannot open media, play a reply or connect to a provider');
    await page.locator('[data-action=start-text-mode]').click();
    await page.locator('[data-action=done]').click();
    await page.waitForFunction(()=>document.querySelector('#confirmed')?.textContent==='1');
    await page.locator('[data-action=exit-mode]').click();
    await page.locator('[data-action=start-text-mode]').waitFor();
    const marked=(await shelf(page)).find(book=>book.id===id).progress;
    assert.equal(marked.confirmed,1);assert.equal(marked.selected,2);
    assert.deepEqual(events,[],'Read & type stays silent with spoken feedback enabled');
    for(const mode of ['voice','live']){
      await page.goto(new URL('/'+url+'/'+mode,base).href,{waitUntil:'domcontentloaded'});
      await page.waitForFunction(name=>document.body.dataset.practiceMode===name,mode);
      assert.deepEqual((await shelf(page)).find(book=>book.id===id).progress,marked);
      assert.deepEqual(events,[],'A restored '+mode+' route waits for an explicit start');
    }
    await page.goto(new URL('/#home',base).href,{waitUntil:'domcontentloaded'});
    await page.locator('[data-action=open-import]').click();
    await lightSurface(page.locator('#tutorial-import-dialog:modal'));
    await page.keyboard.press('Escape');
    await page.goto(new URL('/workshop.html',base).href,{waitUntil:'domcontentloaded'});
    await page.locator('#workspace').waitFor();
    await lightSurface(page.locator('.workshop-heading'));
    assert.deepEqual(errors,[]);
    console.log('PASS quiet previews, two mobile titles, keyboard return, isolated text practice, restored voice and Live links, dark OS with light surfaces.');
  }finally{await browser.close();}
}
verify().catch(error=>{console.error(error);process.exitCode=1;});
