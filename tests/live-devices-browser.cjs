const {developerSetting} = require('../scripts/developer-settings.cjs');
// Run against the built learner studio. Chromium supplies virtual camera and microphone devices.
const assert = require('node:assert/strict');
const path = require('node:path');
const {chromium} = require(developerSetting('PLAYWRIGHT_MODULE') || 'playwright');

const app = new URL(developerSetting('STUDIO_URL') || 'http://127.0.0.1:3000');
assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(app.hostname), 'Use a local studio for this test.');
const socketUrl = 'wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContentConstrained';

async function main() {
  const browser = await chromium.launch({
    headless: true,
    ...(developerSetting('CHROMIUM') ? {executablePath: developerSetting('CHROMIUM')} : {}),
    args: ['--use-fake-device-for-media-stream', '--autoplay-policy=no-user-gesture-required',
      '--use-file-for-fake-audio-capture=' + path.join(__dirname, 'fixtures/conversation/hi-status.wav'),
      '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--disable-webgl']
  });
  try {
    const context = await browser.newContext({serviceWorkers: 'block', viewport: {width: 430, height: 860}});
    const grant = permissions => context.grantPermissions(permissions, {origin: app.origin});
    await grant(['camera', 'microphone']);
    await context.addInitScript(() => {
      const BrowserAudio = window.AudioContext;
      window.outputContexts = [];
      window.AudioContext = class extends BrowserAudio {
        constructor(...args) {
          super(...args);
          if (args[0]?.sinkId?.type !== 'none') window.outputContexts.push(this);
        }
      };
      const nativeCapture = MediaDevices.prototype.getUserMedia;
      window.observedTracks = [];
      window.captureRequests = [];
      MediaDevices.prototype.getUserMedia = async function (constraints) {
        window.captureRequests.push({camera: Boolean(constraints.video), microphone: Boolean(constraints.audio)});
        const fault = window.nextMediaFailure;
        if (fault && constraints[fault.kind]) {
          window.nextMediaFailure = null;
          throw new DOMException(fault.reason, fault.reason);
        }
        const stream = await nativeCapture.call(this, constraints);
        window.observedTracks.push(...stream.getTracks());
        if (constraints.video && window.holdCamera) {
          window.holdCamera = false;
          await new Promise(resolve => { window.releaseCamera = resolve; });
        }
        return stream;
      };
    });

    await context.route(/^https?:\/\//, route => new URL(route.request().url()).origin === app.origin ? route.continue() : route.abort());
    let ticket;
    let ticketCount = 0;
    await context.route('**/api/learner/live/token', route => { ticket = route; ticketCount++; });
    let provider;
    let setup;
    let jpeg;
    let pcmPeak = 0;
    let audioPackets = 0;
    await context.routeWebSocket(/wss:\/\/generativelanguage\.googleapis\.com\//, socket => {
      provider = socket;
      socket.onMessage(body => {
        const packet = JSON.parse(body);
        if (packet.setup) setup = packet.setup;
        if (packet.realtimeInput?.video) {
          assert.equal(packet.realtimeInput.video.mimeType, 'image/jpeg');
          jpeg = Buffer.from(packet.realtimeInput.video.data, 'base64');
        }
        if (packet.realtimeInput?.audio) {
          assert.equal(packet.realtimeInput.audio.mimeType, 'audio/pcm;rate=16000');
          const samples = Buffer.from(packet.realtimeInput.audio.data, 'base64');
          for (let i = 0; i + 1 < samples.length; i += 2) pcmPeak = Math.max(pcmPeak, Math.abs(samples.readInt16LE(i)));
          audioPackets++;
        }
      });
    });
    const page = await context.newPage();
    page.setDefaultTimeout(60000);
    const cdp = await context.newCDPSession(page);
    const {targetInfo: {browserContextId}} = await cdp.send('Target.getTargetInfo');
    const permission = (name, setting) => cdp.send('Browser.setPermission', {
      permission: {name}, setting, origin: app.origin, browserContextId
    });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    const control = name => page.locator('#hunarsetu-live-dialog [data-live="' + name + '"]');
    const open = () => page.locator('[data-action=setup-live-mode]').first().click();
    const pressed = (key, value) => page.waitForFunction(([k, v]) =>
      document.querySelector('[data-live="' + k + '"]')?.getAttribute('aria-pressed') === String(v), [key, value]);
    const playing = () => page.waitForFunction(() => {
      const video = document.querySelector('#hunarsetu-live-dialog video');
      return video?.srcObject?.active && video.videoWidth > 0 && video.currentTime > 0;
    });
    const sounding = () => page.waitForFunction(() => {
      const meter = document.querySelector('[data-live=mic-level]');
      return meter?.getClientRects().length && meter.value > 0;
    });
    const released = () => page.waitForFunction(() => window.observedTracks.every(t => t.readyState === 'ended'));
    const trace = () => page.evaluate(() => window.observedTracks.map(t => ({kind: t.kind, state: t.readyState})));
    async function waitFor(predicate, description) {
      for (const deadline = Date.now() + 45000; Date.now() < deadline;) {
        if (predicate()) return;
        await new Promise(resolve => setTimeout(resolve, 80));
      }
      throw Error(description + ' / ' + JSON.stringify({trace: await trace(), notice: await control('notice').textContent(), errors}));
    }

    await page.goto(new URL('/?course=paper-dart', app).href, {waitUntil: 'domcontentloaded'});
    await open();
    await pressed('microphone', false);
    await pressed('camera', false);
    assert.deepEqual(await page.evaluate(() => window.captureRequests), []);
    await control('camera').click();
    await playing();
    await pressed('camera', true);
    await pressed('microphone', false);
    await control('microphone').click();
    await sounding();
    await pressed('microphone', true);
    assert.equal(ticketCount, 0, 'Device checks must be local until Start.');
    await control('close').click();
    await released();

    console.log('Local preview and microphone level verified; closing released both tracks.');
    await open();
    const requestsBeforeConnect=await page.evaluate(() => window.captureRequests.length);
    await control('start').click();
    await waitFor(() => ticket, 'Expected token request');
    assert.equal(await page.evaluate(() => window.captureRequests.length), requestsBeforeConnect, 'Connecting never opens either device.');
    await control('camera').click();
    await control('microphone').click();
    await Promise.all([playing(), sounding()]);
    assert.ok(!provider, 'Local preview should work while the token is pending.');
    assert.deepEqual(await page.evaluate(() => window.captureRequests.slice(-2).map(r =>
      Number(r.camera) + Number(r.microphone))), [1, 1]);
    await ticket.fulfill({status: 503, json: {detail: {code: 'not_configured'}}});
    await page.getByText(/needs a Gemini API key/i).waitFor();
    await pressed('camera', true);
    await sounding();
    const deviceCount = await page.evaluate(() => window.observedTracks.length);
    ticket = null;
    await control('start').click();
    await waitFor(() => ticket, 'Expected retry to request a new token');
    await ticket.fulfill({json: {token: 'auth_tokens/test', model: 'models/gemini-3.8-live', socket: socketUrl}});
    await waitFor(() => setup, 'Expected provider setup');
    assert.equal(audioPackets, 0);
    assert.equal(jpeg, undefined);
    provider.send(JSON.stringify({setupComplete: {}}));
    await waitFor(() => jpeg && pcmPeak > 20, 'Expected non-silent microphone PCM and a JPEG camera frame');
    assert.ok(jpeg.length > 1000);
    assert.deepEqual([...jpeg.subarray(0, 2)], [255, 216]);
    assert.deepEqual([...jpeg.subarray(-2)], [255, 217]);
    assert.equal(await page.evaluate(() => window.observedTracks.length), deviceCount, 'Reconnect should reuse live tracks.');
    console.log('Verified connected capture and transport.', {jpegBytes: jpeg.length, pcmPeak});
    const paused = await page.evaluate(async () => {
      const active = window.outputContexts.filter(ctx => ctx.state === 'running');
      await Promise.all(active.map(ctx => ctx.suspend()));
      return active.length;
    });
    assert.ok(paused > 0, 'Exercise suspension of real speaker output.');
    const beforePause = audioPackets;
    await waitFor(() => audioPackets >= beforePause + 10, 'Suspending speaker playback must not interrupt mic capture');
    await control('camera').click();
    await pressed('camera', false);
    await sounding();
    await page.waitForFunction(() => document.querySelector('#hunarsetu-live-dialog video').srcObject === null &&
      window.observedTracks.filter(t => t.kind === 'video').every(t => t.readyState === 'ended'));
    await control('end').click();
    await released();

    // Chromium enforces actual origin permissions for both ordinary denial and recovery.
    for (const [denied, available] of [['camera', 'microphone'], ['microphone', 'camera']]) {
      await permission(available, 'granted');
      await permission(denied, 'denied');
      const actual = await page.evaluate(async name => (await navigator.permissions.query({name})).state, denied);
      assert.equal(actual, 'denied');
      await open();
      await control(denied).click();
      await control(denied + '-error').filter({hasText: /blocked/i}).waitFor();
      await pressed(denied, false);
      await control(available).click();
      await (available === 'camera' ? playing() : sounding());
      await permission(denied, 'granted');
      await control(denied).click();
      await (denied === 'camera' ? playing() : sounding());
      await pressed(denied, true);
      await pressed(available, true);
      assert.equal((await control(denied + '-error').textContent()).trim(), '');
      await control('close').click();
      await released();
    }
    for (const [key, kind, available, reason, message] of [
      ['camera', 'video', 'microphone', 'NotReadableError', /other apps/i],
      ['microphone', 'audio', 'camera', 'NotFoundError', /no microphone found/i]
    ]) {
      await open();
      await control(available).click();
      await (available === 'camera' ? playing() : sounding());
      await page.evaluate(fault => { window.nextMediaFailure = fault; }, {kind, reason});
      await control(key).click();
      await control(key + '-error').filter({hasText: message}).waitFor();
      await pressed(key, false);
      await pressed(available, true);
      await control(key).click();
      await pressed(key, true);
      await control('close').click();
      await released();
    }
    await open();
    await page.evaluate(() => { window.holdCamera = true; });
    await control('camera').click();
    await page.waitForFunction(() => typeof window.releaseCamera === 'function');
    await control('close').click();
    await page.evaluate(() => window.releaseCamera());
    await released();
    assert.deepEqual(errors, []);
    console.log('PASS built learner studio, native Chrome virtual camera and mic: local preview and mic level, permissions and retry, pending/unavailable provider, live PCM and JPEG, close and late grant cleanup.', {jpegBytes: jpeg.length, pcmPeak});
  } finally {
    await browser.close();
  }
}

main().catch(error => {console.error(error); process.exitCode = 1;});
