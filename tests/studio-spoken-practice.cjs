const {developerSetting} = require('../scripts/developer-settings.cjs');
// Opt-in regular Google narration and user-gesture playback test against a running studio.
const assert = require('node:assert/strict');
const { chromium } = require(developerSetting('PLAYWRIGHT_MODULE') || 'playwright');

async function run() {
  const base = developerSetting('STUDIO_URL') || 'http://127.0.0.1:3000';
  const course=developerSetting('NARRATION_COURSE') || 'knot-practice';
  assert.ok(['knot-practice','paper-dart','hi-plain-weave'].includes(course));
  const browser = await chromium.launch({
    headless:true,
    ...(developerSetting('CHROMIUM') ? {executablePath:developerSetting('CHROMIUM')} : {}),
    args:['--disable-webgl','--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream']
  });
  try {
    const page=await browser.newPage({permissions:['microphone']});
    await page.addInitScript(()=>{
      window.narrationPlays=0;
      const play=HTMLMediaElement.prototype.play;
      HTMLMediaElement.prototype.play=function(...args){
        if(this.src.startsWith('blob:')){
          this.addEventListener('playing',()=>{window.narrationPlays++;},{once:true});
        }
        return play.apply(this,args);
      };
    });
    const scripts=[];
    page.on('request',r=>{if(r.url().endsWith('/api/learner/narration'))scripts.push(r.postDataJSON());});
    page.setDefaultTimeout(90000);
    await page.goto(new URL('/?course='+course,base).href,{waitUntil:'domcontentloaded',timeout:90000});
    await page.locator('#overview-title').waitFor();
    const lessonHash=new URL(page.url()).hash;
    await page.locator('#nav a[href="#settings"]').click();
    await page.locator('#coach-language').selectOption('hi');
    await page.evaluate(hash=>{location.hash=hash;},lessonHash);
    await page.locator('[data-action=start-voice-mode]').click();
    await page.locator('#decision[open]').waitFor();
    const response=page.waitForResponse(r=>r.url().endsWith('/api/learner/narration'),{timeout:90000});
    await page.locator('#dialog-yes').click();
    const audio=await response;
    if(!audio.ok()){
      const response=await audio.json();
      assert.fail('Narration returned '+audio.status()+' '+String(response.detail?.code||'')+' retry='+String(response.detail?.retryAfterSeconds||0));
    }
    const data=await audio.body();
    assert.equal(data.toString('ascii',0,4),'RIFF');
    let samples=0, energy=0;
    for(let pos=12;pos+8<=data.length;){
      const length=data.readUInt32LE(pos+4);
      if(data.toString('ascii',pos,pos+4)==='data'){
        for(let offset=pos+8;offset+2<=Math.min(data.length,pos+8+length);offset+=2){
          energy+=data.readInt16LE(offset)**2;samples++;
        }
        break;
      }
      pos+=8+length+(length%2);
    }
    const rms=Math.sqrt(energy/samples);
    assert.ok(samples>4800 && rms>50,'Audio must contain a non-silent waveform');
    const waitForPlay=async count=>{
      await page.waitForFunction(n=>window.narrationPlays===n && document.querySelector('[data-action=listen-reply]')?.disabled===false,count,{timeout:90000});
    };
    await waitForPlay(1);
    const reply=page.locator('.coach-listen-reply');
    for(let n=2;n<=3;n++){await reply.click();await waitForPlay(n);}
    assert.equal(scripts.length,1);
    assert.equal(scripts[0].language,'hi');
    assert.notEqual(await page.locator('#confirmed').innerText(),'1');
    console.log('PASS: real Hindi '+course+' audio, '+samples+' PCM samples, RMS '+Math.round(rms)+', three Chrome playbacks from a single API request.');
  } finally {await browser.close();}
}
if(developerSetting('REAL_NARRATION')==='1')run().catch(e=>{console.error(e.message);process.exitCode=1;});
else console.log('Set HUNARSETU_REAL_NARRATION=1 to test the configured Google speech service.');