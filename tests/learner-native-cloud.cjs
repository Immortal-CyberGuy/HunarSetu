const {developerSetting} = require('../scripts/developer-settings.cjs');
// Manual live smoke. A configured local server sends the bundled synthetic English
// question to Gemini. The browser only receives Chrome's file-backed microphone.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');

function paddedFixture(source, leadingSeconds) {
  assert.equal(source.toString('ascii', 0, 4), 'RIFF');
  assert.equal(source.toString('ascii', 8, 12), 'WAVE');
  let format, samples;
  for (let offset = 12; offset + 8 <= source.length;) {
    const name = source.toString('ascii', offset, offset + 4);
    const size = source.readUInt32LE(offset + 4);
    const end = offset + 8 + size;
    assert.ok(end <= source.length);
    if (name === 'fmt ') format = source.subarray(offset + 8, end);
    if (name === 'data') samples = source.subarray(offset + 8, end);
    offset = end + (size % 2);
  }
  assert.ok(format && samples);
  assert.equal(format.readUInt16LE(0), 1);  // Linear PCM.
  assert.equal(format.readUInt16LE(2), 1);
  assert.equal(format.readUInt32LE(4), 16000);
  assert.equal(format.readUInt16LE(14), 16);
  const silence = Buffer.alloc(format.readUInt32LE(8));
  // A file-backed microphone begins immediately, even while the app is narrating.
  // Give the complete test utterance a listening window after initial API speech.
  const data = Buffer.concat([Buffer.alloc(silence.length * leadingSeconds), samples, silence, silence]);
  const header = Buffer.alloc(44);
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + data.length, 4);
  header.write('WAVEfmt ', 8);
  header.writeUInt32LE(16, 16);
  format.copy(header, 20, 0, 16);
  header.write('data', 36);
  header.writeUInt32LE(data.length, 40);
  return Buffer.concat([header, data]);
}

function observeNativeCapture() {
  const stats = window.captureStats = { frames: 0, peak: 0, track: 'none', context: 'none' };
  const getUserMedia = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
  navigator.mediaDevices.getUserMedia = async (...args) => {
    const stream = await getUserMedia(...args);
    stats.track = stream.getAudioTracks()[0].readyState;
    return stream;
  };
  const NativeContext = window.AudioContext;
  window.AudioContext = class extends NativeContext {
    constructor(...args) {
      super(...args);
      stats.context = this.state;
      this.addEventListener('statechange', () => { stats.context = this.state; });
    }
  };
  const NativeWorklet = window.AudioWorkletNode;
  window.AudioWorkletNode = class extends NativeWorklet {
    constructor(...args) {
      super(...args);
      this.port.addEventListener('message', event => {
        if (!(event.data instanceof ArrayBuffer)) return;
        stats.frames++;
        const pcm = new Int16Array(event.data);
        for (let i = 0; i < pcm.length; i += 5) {
          stats.peak = Math.max(stats.peak, Math.abs(pcm[i]));
        }
      });
      this.port.start();
    }
  };
}

async function run() {
  if (!process.argv.includes('--live')) {
    console.log('Skipped. To send the synthetic microphone fixture to Gemini, run node tests/learner-native-cloud.cjs --live');
    return;
  }
  const { chromium } = require(developerSetting('PLAYWRIGHT_MODULE') || 'playwright');
  const target = new URL('/?course=knot-practice', developerSetting('STUDIO_URL') || 'http://127.0.0.1:3000');
  assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(target.hostname), 'Use a local test server.');
  const source = await fs.readFile(path.join(__dirname, 'fixtures', 'conversation', 'en-status.wav'));
  const fixtureDir = await fs.mkdtemp(path.join(os.tmpdir(), 'talim-native-cloud-'));
  const fixture = path.join(fixtureDir, 'native-en-status.wav');
  let browser;
  let stage = 'preparing the fixture';
  try {
    const withVoice = process.argv.includes('--with-voice');
    await fs.writeFile(fixture, paddedFixture(source, withVoice ? 25 : 1));
    stage = 'launching Chrome';
    browser = await chromium.launch({
      ...(developerSetting('CHROMIUM') ? { executablePath: developerSetting('CHROMIUM') } : { channel: 'chrome' }),
      args: [
        '--autoplay-policy=no-user-gesture-required',
        '--use-fake-device-for-media-stream',
        '--use-fake-ui-for-media-stream',
        '--use-file-for-fake-audio-capture=' + fixture,
      ],
    });
    const context = await browser.newContext({ permissions: ['microphone'], reducedMotion: 'reduce' });
    await context.addInitScript(observeNativeCapture);
    const page = await context.newPage();
    page.setDefaultTimeout(75000);
    stage = 'opening the lesson and enabling the cloud coach';
    await page.goto(target.href, { waitUntil: 'commit' });
    await page.locator('#overview-title').waitFor();
    const lessonHash=new URL(page.url()).hash;
    await page.locator('#nav a[href="#settings"]').click();
    stage = 'finding the available Gemini coach';
    await page.locator('#coach-language').selectOption('bn');
    await page.locator('#coach-enabled').check();
    const feedback = page.locator('[data-pref=spokenFeedback]');
    stage = 'setting the spoken reply preference';
    await feedback.evaluate(el => { const panel=el.closest('details'); if(panel)panel.open=true; });
    await feedback.selectOption(withVoice ? 'voice' : 'text');
    await page.waitForFunction(expected =>
      document.querySelector('#coach-enabled')?.checked &&
      document.querySelector('#coach-language')?.value === 'bn' &&
      document.querySelector('[data-pref=spokenFeedback]')?.value === expected, withVoice ? 'voice' : 'text');
    await page.evaluate(hash=>{location.hash=hash;},lessonHash);
    await page.locator('#overview-title').waitFor();
    let statusAudio, instructionAudio;
    if (withVoice) {
      const isAudio = kind => res => {
        if (new URL(res.url()).pathname !== '/api/learner/narration' || res.request().method() !== 'POST') return false;
        const body = res.request().postDataJSON();
        return body.kind === kind && body.language === 'bn';
      };
      instructionAudio = page.waitForResponse(isAudio('instruction'), {timeout:105000});
      statusAudio = page.waitForResponse(res => isAudio('status')(res) ||
        new URL(res.url()).pathname.startsWith('/api/learner/speech/'), {timeout:120000});
      // A page or microphone failure can finish the test before these promises are consumed.
      instructionAudio.catch(()=>{});statusAudio.catch(()=>{});
    }
    stage = 'receiving the native microphone turn';
    const [response] = await Promise.all([
      page.waitForResponse(r => new URL(r.url()).pathname === '/api/learner/turn' && r.request().method() === 'POST', { timeout: 105000 }),
      page.locator('[data-action=start-voice-mode]').click(),
    ]);
    const stats = await page.evaluate(() => window.captureStats);
    console.log('Native capture:', stats.frames, 'frames, peak', stats.peak, 'context', stats.context, 'track', stats.track, 'HTTP', response.status());
    stage = 'checking the microphone, action and reply language';
    assert.ok(stats.frames > 0 && stats.peak > 0);
    assert.equal(stats.track, 'live');
    assert.equal(stats.context, 'running');
    assert.equal(response.status(), 200);
    const turn = await response.json();
    const tag=value=>typeof value==='string'&&/^[a-z-]{2,24}$/i.test(value)?value:'unknown';
    console.log('Provider interpretation:',tag(turn.detectedLanguage),'to',tag(turn.language),'action',tag(turn.action));
    assert.equal(turn.detectedLanguage.split('-')[0], 'en');
    assert.equal(turn.language.split('-')[0], 'bn');
    assert.equal(turn.action, 'status');
    if (withVoice) {
      stage = 'checking real Bengali step and status audio';
      for (const pending of [instructionAudio,statusAudio]) {
        const audio = await pending;
        assert.equal(audio.status(),200);
        assert.match(audio.headers()['content-type'],/^audio\/wav/);
        const bytes = await audio.body();
        assert.equal(bytes.subarray(0,4).toString(),'RIFF');
        assert.ok(bytes.length>44);
      }
      console.log('Verified cloud-generated Bengali instruction and status WAVs.');
    }
    console.log('Passed: English microphone input, Bengali status reply.');
  } catch (err) {
    // Only localhost URLs and repository fixtures are used in this manual test.
    const reason=String(err?.message || err?.name || 'unknown failure').split('\n').slice(0,3).join(' ');
    throw new Error('Native cloud smoke failed while ' + stage + '. ' + reason);
  } finally {
    try { await browser?.close(); } finally {
      await fs.rm(fixture, { force: true });
      await fs.rmdir(fixtureDir);
    }
  }
}

run().catch(error => {
  const failure = error.message.startsWith('Native cloud smoke failed') ? error.message :
    'Native smoke setup failed. Check the local server, Chrome, Playwright and repository fixture.';
  console.error(failure);
  process.exitCode = 1;
});
