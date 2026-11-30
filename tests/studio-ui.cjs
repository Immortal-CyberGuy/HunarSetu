'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {chromium}=require(process.env.TALIM_PLAYWRIGHT_MODULE || 'playwright');
const axe=process.env.TALIM_AXE || require.resolve('axe-core/axe.min.js');
const http=require('node:http');
const web=path.resolve(__dirname,'..','web');
const types={'.js':'application/javascript','.css':'text/css','.html':'text/html','.svg':'image/svg+xml','.webp':'image/webp','.woff2':'font/woff2','.wav':'audio/wav'};
async function localSite(){
  if(process.env.TALIM_STUDIO_URL){
    const base=new URL(process.env.TALIM_STUDIO_URL);
    if(!['127.0.0.1','localhost','[::1]'].includes(base.hostname)) throw new Error('Use a local test server.');
    return {base,close:()=>{}};
  }
  const server=http.createServer(async(req,res)=>{
    const url=new URL(req.url,'http://test.local');
    const file=path.resolve(web,'.'+(url.pathname==='/'?'/index.html':url.pathname));
    if(!file.startsWith(web+path.sep)){res.writeHead(404).end();return;}
    try{
      const body=await fs.readFile(file);
      const headers={'Content-Type':types[path.extname(file)] || 'application/octet-stream','Accept-Ranges':'bytes'};
      const range=/^bytes=(\d+)-(\d*)$/.exec(req.headers.range || '');
      if(range){
        const start=Number(range[1]),end=range[2]?Math.min(Number(range[2]),body.length-1):body.length-1;
        if(start>end){res.writeHead(416,{'Content-Range':'bytes */'+body.length}).end();return;}
        res.writeHead(206,{...headers,'Content-Range':'bytes '+start+'-'+end+'/'+body.length,'Content-Length':end-start+1}).end(body.subarray(start,end+1));
      }else res.writeHead(200,{...headers,'Content-Length':body.length}).end(body);
    }catch{res.writeHead(404).end();}
  });
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
  return {base:new URL('http://127.0.0.1:'+server.address().port),close:()=>new Promise(resolve=>server.close(resolve))};
}
const shots=process.env.TALIM_SCREENSHOTS;
const issues=[];
let audits=0;
async function audit(page,name){
  await page.addScriptTag({path:axe});
  const result=await page.evaluate(()=>axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}}));
  audits++;console.log('Audited '+name+' ('+result.violations.length+' rules flagged)');
  for(const v of result.violations){
    const detail={screen:name,rule:v.id,nodes:v.nodes.map(n=>({target:n.target,reason:n.failureSummary}))};
    issues.push(detail);console.error(JSON.stringify(detail));
  }
}
async function shot(page,name){
  if(shots){await fs.mkdir(shots,{recursive:true});await page.screenshot({path:path.join(shots,name+'.png'),animations:'disabled',fullPage:true});}
}
async function readable(page,label){
  const widths=await page.evaluate(()=>[document.documentElement.clientWidth,document.documentElement.scrollWidth]);
  assert.ok(widths[1]<=widths[0]+1,label+' horizontally overflows: '+widths.join('/'));
  const navFits=await page.locator('#nav').evaluate(el=>el.scrollWidth<=el.clientWidth+1);
  assert.ok(navFits,label+' clips navigation links');
}
async function renderedScene(stage) {
  const canvas=stage.locator('canvas.loom-renderer');
  await canvas.waitFor({state:'visible',timeout:90000});
  assert.equal(await canvas.count(),1);
  const rendered=await canvas.evaluate(element=>{
    const gl=element.getContext('webgl2');
    return gl && !gl.isContextLost() && gl.drawingBufferWidth>0 && gl.drawingBufferHeight>0;
  });
  assert.ok(rendered,'The visible exhibit should have a live WebGL drawing buffer.');
  return canvas;
}

async function assertPoster(stage,suffix){
  const image=stage.locator('img');
  await image.evaluate(el=>el.decode());
  assert.ok(await image.evaluate((el,expected)=>el.naturalWidth>0 && new URL(el.currentSrc).pathname.endsWith(expected),suffix),suffix);
}

async function assertFallback(stage,suffix) {
  await stage.and(stage.page().locator('[data-exhibit-state="fallback"]')).waitFor({state:'attached',timeout:90000});
  await assertPoster(stage,suffix);
  assert.ok(await stage.locator('img').isVisible());
  assert.equal(await stage.locator('canvas').count(),0);
}

async function main(){
 const {base,close}=await localSite();
 let browser;
 try{browser=await chromium.launch({headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required'],...(process.env.TALIM_CHROMIUM?{executablePath:process.env.TALIM_CHROMIUM}:{})});
  const context=await browser.newContext({viewport:{width:1440,height:1000},reducedMotion:'reduce'});
  context.setDefaultTimeout(30000);context.setDefaultNavigationTimeout(90000);
  const page=await context.newPage(),errors=[],external=new Set();
  const voiceRequests=[];
  let testingMissingScene=false;
  page.on('console',message=>{
    if(message.type()!=='error')return;
    const location=message.location().url;
    const blockedModule=testingMissingScene && location.endsWith('/ui-dist/loom-scene.js');
    if(!blockedModule)errors.push((location?location+' ':'')+message.text());
  });
  await page.route('**/api/learner/coach',route=>route.fulfill({json:{available:false,provider:'gemini'}}));
  page.on('request',req=>{
    if(req.method()==='POST' && new URL(req.url()).pathname.startsWith('/api/learner/')) voiceRequests.push(req.url());
  });
  page.on('websocket',socket=>voiceRequests.push(socket.url()));
  await page.addInitScript(()=>{
    window.audioAttempts={media:0,deviceVoice:0,microphone:0};
    const play=HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play=function(...args){window.audioAttempts.media++;return play.apply(this,args);};
    if(window.speechSynthesis){
      const synth=window.speechSynthesis, speak=synth.speak.bind(synth);
      synth.speak=(...args)=>{window.audioAttempts.deviceVoice++;return speak(...args);};
    }
    if(navigator.mediaDevices){
      const devices=navigator.mediaDevices,capture=devices.getUserMedia.bind(devices);
      devices.getUserMedia=(...args)=>{window.audioAttempts.microphone++;return capture(...args);};
    }
  });
  page.on('pageerror',err=>errors.push(err.message));
  page.on('request',req=>{const u=new URL(req.url());if(['https:','http:'].includes(u.protocol)&&u.origin!==base.origin)external.add(u.origin);});
  await page.goto(new URL('/?course=knot-practice',base).href,{waitUntil:'domcontentloaded'});
  const guide=page.locator('[data-command-guide]');
  const nav=key=>page.locator('#nav a[href="#'+key+'"]');
  const home=page.locator('.studio-directory-home');
  await guide.waitFor({timeout:90000});await home.waitFor({timeout:90000});await page.evaluate(()=>document.fonts.ready);
  const loadedImages=await page.locator('.studio-main img').evaluateAll(images=>Promise.all(images.map(async img=>{await img.decode();return img.naturalWidth>0;})));
  assert.ok(loadedImages.length>=2 && loadedImages.every(Boolean));
  assert.equal(await page.locator('#nav a[href="#teacher"],#nav a[href*="workshop"]').count(),0);
  await readable(page,'Desktop home');await shot(page,'desktop');await audit(page,'desktop home');
  const homeLoom=page.locator('[data-exhibit-key="home-loom"]');
  await homeLoom.scrollIntoViewIfNeeded();
  await renderedScene(homeLoom);
  assert.equal(await page.locator('[data-loom-toggle]').count(),0);
  assert.equal(await page.getByRole('button',{name:/view in 3d|close 3d/i}).count(),0);
  assert.ok(await homeLoom.evaluate(stage=>stage.tabIndex===0 && stage!==document.activeElement),'Automatic mounting must preserve the learner’s keyboard focus.');
  console.log('Artwork, guide and fonts ready.');
  await guide.focus();await page.keyboard.press('Enter');
  const dialog=page.getByRole('dialog');await dialog.waitFor();await audit(page,'command dialog');
  await page.keyboard.press('Tab');assert.ok(await dialog.evaluate(n=>n.contains(document.activeElement)));
  await page.keyboard.press('Escape');await dialog.waitFor({state:'hidden'});assert.ok(await guide.evaluate(n=>n===document.activeElement));
  await nav('settings').click();
  await page.locator('#voice-settings').waitFor();
  assert.equal(await nav('settings').getAttribute('aria-current'),'page');
  assert.ok(await page.locator('#app').evaluate(n=>n===document.activeElement));
  assert.ok(await page.locator('#coach-language').getAttribute('aria-describedby'));
  assert.ok(await page.locator('#coach-enabled').isDisabled());
  assert.equal(await page.locator('#commandLanguage').count(),0);
  await audit(page,'language and voice');
  await page.locator('#coach-language').selectOption('hi');await page.waitForFunction(()=>document.documentElement.lang==='hi');
  await guide.click();await dialog.waitFor();assert.match(await dialog.innerText(),/[\u0900-\u097f]/);await page.keyboard.press('Escape');
  await page.locator('#coach-language').selectOption('en');await page.waitForFunction(()=>document.documentElement.lang==='en');
  await nav('home').click();
  await homeLoom.scrollIntoViewIfNeeded();
  await renderedScene(homeLoom);
  await assertPoster(homeLoom,'/atelier-loom.webp');
  await homeLoom.focus();await homeLoom.press('ArrowRight');await homeLoom.press('Home');

  // Context loss and a failed lazy import should both leave a readable lesson.
  await homeLoom.locator('canvas').evaluate(canvas=>canvas.getContext('webgl2').getExtension('WEBGL_lose_context').loseContext());
  await assertFallback(homeLoom,'/atelier-loom.webp');
  testingMissingScene=true;
  await page.route('**/ui-dist/loom-scene.js',route=>route.abort());
  await page.reload({waitUntil:'domcontentloaded'});
  await homeLoom.scrollIntoViewIfNeeded();
  await assertFallback(homeLoom,'/atelier-loom.webp');
  await page.unroute('**/ui-dist/loom-scene.js');
  testingMissingScene=false;
  const noGPU=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'});
  try{
    await noGPU.addInitScript(()=>{
      const getContext=HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext=function(type,...args){
        if(/^webgl|^experimental-webgl/.test(type))return null;
        return getContext.call(this,type,...args);
      };
    });
    await noGPU.route('**/api/learner/coach',route=>route.fulfill({json:{available:false,provider:'gemini'}}));
    await noGPU.goto(new URL('/?course=knot-practice',base).href,{waitUntil:'domcontentloaded'});
    const noGPUHero=noGPU.locator('[data-exhibit-key="home-loom"]');
    await noGPUHero.scrollIntoViewIfNeeded();
    await assertFallback(noGPUHero,'/atelier-loom.webp');
    await noGPU.locator('[data-action=manual-start]').click();
    const fallbackStudy=noGPU.locator('.practice-exhibit [data-loom-stage]');
    await fallbackStudy.scrollIntoViewIfNeeded();
    await assertFallback(fallbackStudy,'/atelier-knots-1.webp');
    await noGPU.locator('[data-action=done]').click();
    await fallbackStudy.and(noGPU.locator('[data-step="2"]')).waitFor();
    await assertFallback(fallbackStudy,'/atelier-knots-2.webp');
    assert.equal(await noGPU.locator('#confirmed').innerText(),'1');
  }finally{await noGPU.close();}
  // Reload the document to clear the browser's failed module import.
  await page.reload({waitUntil:'domcontentloaded'});
  await nav('lessons').click();
  const library=page.locator('.studio-directory-lessons');
  await library.waitFor();
  assert.equal(await nav('lessons').getAttribute('aria-current'),'page');
  await readable(page,'Desktop library');
  await audit(page,'lesson library');
  const savedFilter=library.locator('[data-filter=saved]');
  await savedFilter.click();
  assert.equal(await savedFilter.getAttribute('aria-pressed'),'true');
  assert.ok(await library.locator('.directory-empty').isVisible());
  await audit(page,'empty saved tutorials');
  await library.locator('.directory-filter-row [data-filter=all]').click();
  const knotBook=page.locator('[data-action=choose-lesson]').filter({hasText:'First knot pattern'});
  const paperBook=page.locator('[data-action=choose-lesson]').filter({hasText:'Plain weave'});
  await paperBook.click();
  await page.waitForFunction(()=>document.body.dataset.screen==='practice');
  assert.equal(await nav('practice').getAttribute('aria-current'),'page');
  const paperStage=page.locator('[data-loom-stage][data-scene="plain-weave"][data-step="1"]');
  await paperStage.waitFor();
  await paperStage.scrollIntoViewIfNeeded();
  await renderedScene(paperStage);
  await assertPoster(paperStage,'/atelier-plain-weave-1.webp');
  await nav('lessons').click();
  await paperBook.waitFor();
  assert.equal(await paperBook.getAttribute('aria-pressed'),'true');
  await knotBook.click();
  await page.waitForFunction(()=>document.body.dataset.screen==='practice');
  await nav('home').click();
  await page.locator('#lesson-name').filter({hasText:'First knot pattern'}).waitFor();
  await page.bringToFront();
  await page.locator('[data-action=start]').click();
  await page.waitForFunction(()=>document.querySelector('#voice-settings')?.contains(document.activeElement));
  assert.equal(await nav('settings').getAttribute('aria-current'),'page');
  assert.equal(await page.locator('#coach-enabled').isChecked(),false);
  await nav('home').click();
  await page.locator('[data-action=manual-start]').click();
  await page.locator('#confirmed').waitFor();
  const practicePreferences=page.locator('#practice-preferences');
  const preferencesToggle=practicePreferences.locator('summary');
  assert.equal(await practicePreferences.evaluate(el=>el.open),false);
  await preferencesToggle.focus();await page.keyboard.press('Enter');
  assert.ok(await practicePreferences.locator('#coach-language').isVisible());
  await preferencesToggle.press('Enter');
  assert.equal(await practicePreferences.evaluate(el=>el.open),false);
  const readStep=number=>page.waitForFunction(number=>{
    const marker=document.querySelector('.group-index')?.textContent||'';
    return marker.includes(number+' /') && document.querySelector('[data-action=done]')?.disabled===false;
  },number);
  await readStep(1);
  const neverPlayed=await page.locator('#last-played').innerText();
  assert.ok(neverPlayed.length>0 && !/^[1-9]\d*$/.test(neverPlayed));
  assert.equal(await page.locator('#confirmed').innerText(),neverPlayed);
  const knotStage=page.locator('[data-loom-stage][data-scene="knots"]');
  const progress=()=>Promise.all(['#confirmed','#last-played','.group-index'].map(id=>page.locator(id).innerText()));
  const beforeModel=await progress();
  await knotStage.waitFor();
  assert.equal(await knotStage.getAttribute('data-step'),'1');
  await assertPoster(knotStage,'/atelier-knots-1.webp');
  await knotStage.scrollIntoViewIfNeeded();
  const originalCanvas=await (await renderedScene(knotStage)).elementHandle();
  await knotStage.focus();
  await knotStage.press('Shift+ArrowRight');
  assert.deepEqual(await progress(),beforeModel,'Exploring the model should keep both practice checkpoints intact.');
  await page.locator('[data-action=done]').click();
  await readStep(2);
  assert.equal(await knotStage.getAttribute('data-step'),'2');
  await assertPoster(knotStage,'/atelier-knots-2.webp');
  await knotStage.locator('canvas').waitFor({state:'visible'});
  assert.ok(await knotStage.evaluate((stage,original)=>stage.querySelector('canvas')===original,originalCanvas),'Advancing should update the existing WebGL canvas.');
  await knotStage.focus();
  const rotatedStep=await knotStage.locator('canvas').screenshot();
  const beforeReset=await progress();
  await knotStage.press('Home');
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  assert.ok(!rotatedStep.equals(await knotStage.locator('canvas').screenshot()),'The step should retain the rotated view until Home resets the camera.');
  assert.deepEqual(await progress(),beforeReset,'Resetting the camera must preserve learner progress.');
  assert.equal(await page.locator('[data-loom-toggle]').count(),0);
  assert.equal(await page.locator('#confirmed').innerText(),'1');
  assert.equal(await page.locator('#last-played').innerText(),neverPlayed);
  assert.deepEqual(await page.evaluate(()=>window.audioAttempts),{media:0,deviceVoice:0,microphone:0});
  assert.deepEqual(voiceRequests,[],'Keyless practice should use text and buttons throughout.');
  console.log('Keyless practice reads steps, saves explicit completion and never records a step as spoken.');
  await shot(page,'practice');await audit(page,'practice');
  await guide.click();await dialog.waitFor();await page.keyboard.press('Escape');
  await page.waitForFunction(()=>document.querySelector('#mode')?.textContent==='Practice paused');
  await nav('home').click();
  await home.waitFor();
  assert.ok(await originalCanvas.evaluate(canvas=>!canvas.isConnected),'Leaving practice should dispose the old exhibit.');
  await originalCanvas.dispose();
  await page.goto(new URL('/#teacher',base).href);await page.locator('#take-language').waitFor();
  await shot(page,'teacher');await audit(page,'teacher');
  await page.locator('nav a[href="#help"]').click();await page.locator('.help-grid').waitFor();await audit(page,'help');
  await page.goto(new URL('/workshop.html',base).href,{waitUntil:'domcontentloaded'});await page.locator('#workspace').waitFor();
  await shot(page,'workshop');await audit(page,'workshop');
  await page.goto(new URL('/workshop.html?lesson=short',base).href,{waitUntil:'domcontentloaded'});
  await page.locator('#feedback').filter({hasText:'incomplete'}).waitFor();await audit(page,'learner link error');
  await page.setViewportSize({width:390,height:844});await page.goto(base.href,{waitUntil:'domcontentloaded'});await home.waitFor();await page.evaluate(()=>document.fonts.ready);
  await homeLoom.scrollIntoViewIfNeeded();await renderedScene(homeLoom);
  await shot(page,'mobile');await audit(page,'mobile home');
  for(const url of ['#teacher','/workshop.html','/?course=paper-dart#practice']){
    assert.ok(await home.locator('[aria-labelledby="directory-tools-heading"] a[href="'+url+'"]').isVisible(),url);
  }
  const responsiveRoutes=[['/#home','.studio-directory-home'],['/#lessons','.studio-directory-lessons'],['/#practice','.learner-practice'],['/#settings','#voice-settings'],['/#teacher','#take-language'],['/#help','.help-grid'],['/workshop.html','#workspace']];
  for(const [route,locator] of responsiveRoutes){
    await page.goto(new URL(route,base).href,{waitUntil:'domcontentloaded'});await page.locator(locator).waitFor();
    for(const width of [320,375,768,1280]){
      await page.setViewportSize({width,height:850});
      await readable(page,width+' '+route);
    }
  }
  await page.setViewportSize({width:320,height:740});
  await page.goto(new URL('/?course=hi-plain-weave',base).href,{waitUntil:'domcontentloaded'});
  await nav('settings').click();
  await page.locator('#coach-language').selectOption('ur');
  await page.waitForFunction(()=>document.documentElement.lang==='ur' && document.documentElement.dir==='rtl');
  await readable(page,'Urdu mobile settings');
  await nav('lessons').click();await library.waitFor();
  await readable(page,'Urdu mobile lessons');
  await nav('home').click();await home.waitFor();
  await readable(page,'Urdu mobile home');
  await page.locator('[data-action=manual-start]').click();
  const mobilePractice=page.locator('.practice-exhibit [data-loom-stage]');
  await mobilePractice.scrollIntoViewIfNeeded();await renderedScene(mobilePractice);
  await readable(page,'Urdu mobile practice');
  assert.deepEqual([...external],[],'All media and UI libraries should come from this host.');
  assert.deepEqual(errors,[],'Uncaught browser errors');
  assert.deepEqual(issues,[],JSON.stringify(issues,null,2));
  console.log('PASS '+audits+' WCAG A/AA axe scans, '+(responsiveRoutes.length*4)+' viewport/screen combinations, Hindi, keyboard focus, reduced motion, default 3D and automatic poster fallback, guide pauses practice, zero external origins or uncaught errors.');
 }finally{await browser?.close();await close();}
}
main().catch(err=>{console.error(err);process.exitCode=1;});
