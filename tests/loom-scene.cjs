'use strict';
const {developerSetting} = require('../scripts/developer-settings.cjs');

// Uses the built, shipped bundle. Run after npm run build.
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs/promises');
const path = require('node:path');
const {chromium} = require(developerSetting('PLAYWRIGHT_MODULE') || 'playwright');

async function main() {
  const web = path.resolve(__dirname, '..', 'web');
  const server = http.createServer(async (request, response) => {
    const pathname = new URL(request.url, 'http://localhost').pathname;
    if (pathname === '/') {
      response.writeHead(200, {'Content-Type':'text/html'}).end(
        '<!doctype html><html lang="en"><title>Scene test</title><div id="stage" style="position:relative;width:520px;height:360px">' +
        '<img alt="Woven practice rug" style="width:100%;height:100%;object-fit:contain" src="/assets/studio/atelier-loom.webp"></div></html>');
      return;
    }
    const file = path.resolve(web, '.' + pathname);
    if (!file.startsWith(web + path.sep)) return response.writeHead(404).end();
    const mime = {'.js':'application/javascript', '.webp':'image/webp'}[path.extname(file)];
    if (!mime) return response.writeHead(404).end();
    try {response.writeHead(200, {'Content-Type':mime}).end(await fs.readFile(file));}
    catch {response.destroy();}
  });
  await new Promise(resolve => server.listen(0,'127.0.0.1',resolve));
  let browser;
  try {
    browser = await chromium.launch({
      headless:true,
      args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-webgl'],
      ...(developerSetting('CHROMIUM') ? {executablePath:developerSetting('CHROMIUM')} : {})
    });
    const page = await browser.newPage({viewport:{width:800,height:600},reducedMotion:'reduce'});
    page.setDefaultTimeout(30000);
    const errors = [];
    page.on('pageerror',error=>errors.push(error.message));
    await page.addInitScript(()=>{
      window.drawCalls=0;
      const proto=WebGL2RenderingContext.prototype;
      for(const method of ['drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced']){
        const draw=proto[method];
        proto[method]=function(...args){window.drawCalls++;return draw.apply(this,args);};
      }
    });
    await page.goto('http://127.0.0.1:'+server.address().port);
    const stage = page.locator('#stage');
    async function mount(scene, step=1) {
      await stage.evaluate(async (host,options)=>{
        window.disposeLoom?.();
        host.dataset.scene=options.scene;
        host.dataset.step=String(options.step);
        const {mountLoom}=await import('/ui-dist/loom-scene.js');
        window.disposeLoom=await mountLoom(host);
      },{scene,step});
      assert.equal(await stage.locator('canvas').count(),1);
    }
    await mount('loom');
    async function pixels() {
      await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
      return stage.screenshot();
    }
    assert.equal(await stage.locator('canvas').count(),1);
    await stage.focus();
    const original = await pixels();
    const draws=await page.evaluate(()=>window.drawCalls);
    assert.ok(draws>0,'The renderer must issue real GPU draw calls.');
    const idleDraws=await page.evaluate(async()=>{
      for(let i=0;i<6;i++)await new Promise(resolve=>requestAnimationFrame(resolve));
      return window.drawCalls;
    });
    assert.equal(idleDraws,draws,'A still exhibit should leave the GPU idle under reduced motion.');
    await stage.press('Shift+ArrowRight');
    assert.equal(original.equals(await pixels()),false,'The arrow key should rotate the textile.');
    await stage.press('Home');
    assert.ok(original.equals(await pixels()),'Home should restore the initial view.');
    await page.mouse.move(260,210);
    await page.mouse.down();
    await page.mouse.move(340,235,{steps:3});
    await page.mouse.up();
    assert.equal(original.equals(await pixels()),false,'Dragging should rotate the textile.');
    await stage.press('Home');
    const touch=await page.context().newCDPSession(page);
    await touch.send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:1});
    try{
      const bounds=await stage.boundingBox(),x=bounds.x+bounds.width/2,y=bounds.y+bounds.height/2;
      await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
      await touch.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x+65,y:y+10}]});
      await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
      assert.equal(original.equals(await pixels()),false,'A touchscreen drag should rotate the textile.');
    }finally{
      await touch.send('Emulation.setTouchEmulationEnabled',{enabled:false});
      await touch.detach();
    }
    const exhibitImages=[original];
    for(const scene of ['knots','plain-weave','paper-dart']){
      await mount(scene);
      const first=await pixels();
      assert.ok(exhibitImages.every(image=>!image.equals(first)),scene+' should show its own craft.');
      exhibitImages.push(first);
      await mount(scene,2);
      assert.ok(!first.equals(await pixels()),scene+' should illustrate the selected practice step.');
    }
    await page.evaluate(()=>window.disposeLoom());
    assert.equal(await stage.locator('canvas').count(),0);
    assert.ok(await stage.locator('img').isVisible());

    await page.evaluate(async () => {
      const {mountLoom} = await import('/ui-dist/loom-scene.js');
      const host = document.querySelector('#stage');
      window.disposeLoom = await mountLoom(host);
      const canvas = host.querySelector('canvas');
      const gpu = canvas.getContext('webgl2');
      host.addEventListener('loomcontextlost',()=>{host.dataset.lost='true';},{once:true});
      gpu.getExtension('WEBGL_lose_context').loseContext();
    });
    await page.waitForFunction(()=>document.querySelector('#stage').dataset.lost==='true');
    assert.equal(await stage.locator('canvas').count(),0);
    assert.ok(await stage.locator('img').isVisible());
    await page.evaluate(()=>window.disposeLoom());

    const fallback = await page.evaluate(async () => {
      const {mountLoom} = await import('/ui-dist/loom-scene.js');
      const originalContext = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function(type,...args) {
        if (type.startsWith('webgl')) return null;
        return originalContext.call(this,type,...args);
      };
      try {await mountLoom(document.querySelector('#stage')); return false;}
      catch {return true;}
      finally {HTMLCanvasElement.prototype.getContext = originalContext;}
    });
    assert.ok(fallback,'The unavailable GPU must decline the interactive mode.');
    assert.ok(await stage.locator('img').isVisible());
    assert.equal(await stage.locator('canvas').count(),0);
    assert.deepEqual(errors,[]);
    console.log('PASS Three.js loom, knots and plain weave; lesson-step visuals, keyboard, touch and pointer rotation, reset, on-demand reduced-motion rendering, cleanup, GPU loss and poster fallback.');
  } finally {
    if (browser) await browser.close();
    await new Promise(resolve=>server.close(resolve));
  }
}

main().catch(error=>{console.error(error);process.exitCode=1;});
