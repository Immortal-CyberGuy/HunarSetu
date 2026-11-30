const {developerSetting} = require('../scripts/developer-settings.cjs');
// Explicitly opt in to switch on this computer's real camera and microphone.
// All remote requests and WebSockets are blocked. The test retains device counters only.
const assert = require('node:assert/strict');
const {chromium} = require(developerSetting('PLAYWRIGHT_MODULE') || 'playwright');

async function checkDevices() {
  const base = new URL(developerSetting('STUDIO_URL') || 'http://localhost:3000');
  assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(base.hostname));
  const browser = await chromium.launch({
    headless:true,
    ...(developerSetting('CHROMIUM') ? {executablePath:developerSetting('CHROMIUM')} : {}),
    args:['--disable-webgl', '--disable-background-networking']
  });
  try {
    const context = await browser.newContext({serviceWorkers:'block'});
    await context.grantPermissions(['camera','microphone'],{origin:base.origin});
    let providerRequests = 0;
    await context.routeWebSocket(/.*/, socket => {
      providerRequests++;
      socket.close({code:1000,reason:'Local hardware check'});
    });
    await context.route('**/*', route => {
      const req = route.request();
      const url = new URL(req.url());
      if(url.pathname==='/api/learner/live/token')providerRequests++;
      if(url.origin!==base.origin || !['GET','HEAD'].includes(req.method()))return route.abort();
      return route.continue();
    });
    await context.addInitScript(() => {
      const metrics = window.localDeviceCheck = {tracks:[],blocks:0,samples:0};
      const acquire = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
      navigator.mediaDevices.getUserMedia = async constraints => {
        const stream = await acquire(constraints);
        metrics.tracks.push(...stream.getTracks());
        return stream;
      };
      const Worklet = window.AudioWorkletNode;
      window.AudioWorkletNode = class extends Worklet {
        constructor(...args) {
          super(...args);
          if(args[1]==='talim-pcm')this.port.addEventListener('message', event => {
            if(event.data instanceof ArrayBuffer){
              metrics.blocks++;
              metrics.samples+=event.data.byteLength/2;
            }
          });
        }
      };
    });
    const page = await context.newPage();
    page.setDefaultTimeout(40000);
    await page.goto(base.href,{waitUntil:'domcontentloaded',timeout:90000});
    await page.bringToFront();
    await page.locator('#nav a[href="#lessons"]').click();
    await page.locator('main a[data-book-id]').first().click();
    await page.locator('[data-action=setup-live-mode]').click();
    const dialog = page.locator('#hunarsetu-live-dialog');
    const button = name => dialog.locator('[data-live="'+name+'"]');
    await dialog.waitFor();
    await button('camera').click();
    await button('microphone').click();
    const checked = await Promise.allSettled([
      page.waitForFunction(() => {
        const video=document.querySelector('#hunarsetu-live-dialog video');
        return video?.videoWidth>0 && video.readyState>=2 && video.currentTime>0.1 &&
          video.srcObject?.getVideoTracks().some(t=>t.readyState==='live' && t.enabled);
      },null,{timeout:25000}),
      page.waitForFunction(() => window.localDeviceCheck.blocks>=4 &&
        window.localDeviceCheck.tracks.some(t=>t.kind==='audio' && t.readyState==='live' && t.enabled),null,{timeout:25000})
    ]);
    const snapshot = await page.evaluate(() => {
      const video=document.querySelector('#hunarsetu-live-dialog video');
      return {width:video.videoWidth,height:video.videoHeight,videoAdvanced:video.currentTime>0.1,
        audioBlocks:window.localDeviceCheck.blocks,samples:window.localDeviceCheck.samples,
        cameraError:document.querySelector('[data-live=camera-error]')?.textContent.trim(),
        micError:document.querySelector('[data-live=microphone-error]')?.textContent.trim()};
    });
    if(checked[0].status==='fulfilled'){
      await button('camera').click();
      await page.waitForFunction(() => window.localDeviceCheck.tracks.filter(t=>t.kind==='video').every(t=>t.readyState==='ended'));
      if(checked[1].status==='fulfilled'){
        assert.equal(await page.evaluate(()=>window.localDeviceCheck.tracks.some(t=>t.kind==='audio' && t.readyState==='live')),true);
      }
    }
    await button('close').click();
    await page.waitForFunction(()=>window.localDeviceCheck.tracks.every(t=>t.readyState==='ended'));
    console.log('Local hardware results',JSON.stringify({...snapshot,providerRequests,tracksReleased:true}));
    assert.equal(providerRequests,0);
    assert.ok(checked.every(r=>r.status==='fulfilled'),'At least one physical input did not deliver media. See the device result above.');
  } finally {await browser.close();}
}
if(developerSetting('LOCAL_DEVICES')==='1')checkDevices().catch(error=>{console.error(error.message);process.exitCode=1;});
else console.log('Set HUNARSETU_LOCAL_DEVICES=1 to test the local camera and microphone.');