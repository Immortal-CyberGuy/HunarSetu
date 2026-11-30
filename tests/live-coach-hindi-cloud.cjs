const {developerSetting} = require('../scripts/developer-settings.cjs');
// Opt-in. Uses the configured Google project and a synthetic Hindi microphone recording.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const os=require('node:os');
const {chromium}=require(developerSetting('PLAYWRIGHT_MODULE')||'playwright');
const base=new URL(developerSetting('STUDIO_URL')||'http://127.0.0.1:3000');
const lang=developerSetting('TEST_REPLY_LANGUAGE')||'hi';
const question=fs.readFileSync(path.join(__dirname,'fixtures','conversation','hi-status.wav'));
// Chrome starts this virtual mic on demand after the welcome. Pad the clip to allow natural VAD turn-end.
function microphoneWav(){
  const offset=question.indexOf('data',12)+8;
  assert.ok(offset>8);
  const rate=question.readUInt32LE(24);
  const align=question.readUInt16LE(32);
  const silence=seconds=>Buffer.alloc(Math.round(rate*seconds)*align);
  const pcm=Buffer.concat([silence(.8),question.subarray(offset,offset+question.readUInt32LE(offset-4)),silence(18)]);
  const head=Buffer.from(question.subarray(0,offset));
  head.writeUInt32LE(head.length+pcm.length-8,4);head.writeUInt32LE(pcm.length,offset-4);
  return Buffer.concat([head,pcm]);
}

async function main(){
  assert.ok(['127.0.0.1','localhost','[::1]'].includes(base.hostname));
  const temp=fs.mkdtempSync(path.join(os.tmpdir(),'hunarsetu-hindi-mic-'));
  const micFile=path.join(temp,'question.wav');fs.writeFileSync(micFile,microphoneWav());
  const browser=await chromium.launch({headless:true,
    ...(developerSetting('CHROMIUM')?{executablePath:developerSetting('CHROMIUM')}:{}),
    args:['--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--use-file-for-fake-audio-capture='+micFile,'--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-webgl']});
  let diagnosticPage,stage='opening studio';
  try{
    const context=await browser.newContext({permissions:['microphone','camera']});
    await context.addInitScript(()=>{
      // Observe only PCM connected to the real speaker destination.
      window.testAudioContexts=[];const NativeAudio=window.AudioContext;
      window.AudioContext=class extends NativeAudio{constructor(...args){super(...args);window.testAudioContexts.push(this);}};
      window.statusReads=[];
      const send=WebSocket.prototype.send;WebSocket.prototype.send=function(data){
        if(typeof data==='string' && data.includes('"toolResponse"')){
          for(const item of JSON.parse(data).toolResponse.functionResponses)if(item.name==='practice_status')window.statusReads.push(item.response);
        }
        return send.call(this,data);
      };
      const connect=AudioNode.prototype.connect;
      window.audioEvidence={samples:0,energy:0,peak:0,chunks:[]};
      const meters=new WeakMap();
      AudioNode.prototype.connect=function(dest,...rest){
        const result=connect.call(this,dest,...rest);
        if(this instanceof AudioBufferSourceNode && dest===this.context.destination && this.buffer){
          const samples=this.buffer.getChannelData(0);
          window.audioEvidence.samples+=samples.length;
          let hash=2166136261;
          for(const n of samples){window.audioEvidence.energy+=n*n;hash=Math.imul(hash^(Math.round(n*32768)&65535),16777619);}
          window.audioEvidence.chunks.push([samples.length,hash>>>0]);
          let meter=meters.get(this.context);
          if(!meter){
            meter=this.context.createAnalyser();meter.fftSize=1024;meters.set(this.context,meter);
            const zero=this.context.createGain();zero.gain.value=0;
            connect.call(meter,zero);connect.call(zero,dest);
            const signal=new Float32Array(meter.fftSize);
            setInterval(()=>{meter.getFloatTimeDomainData(signal);for(const n of signal)window.audioEvidence.peak=Math.max(window.audioEvidence.peak,Math.abs(n));},15);
          }
          connect.call(this,meter);
        }
        return result;
      };
    });
    if(developerSetting('TEST_CHART')==='1'){
      await context.addInitScript(()=>{
        // The browser also runs with Chrome's fake-device flag. No hardware input is used.
        const acquire=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
        navigator.mediaDevices.getUserMedia=async constraints=>{
          if(!constraints.video)return acquire(constraints);
          const chart=document.createElement('canvas');
          chart.width=640;chart.height=360;
          const ctx=chart.getContext('2d');
          const paint=()=>{
            ctx.fillStyle='white';ctx.fillRect(0,0,640,360);
            ctx.fillStyle='#004dff';ctx.beginPath();ctx.arc(160,180,70,0,2*Math.PI);ctx.fill();
            ctx.fillStyle='#ed1717';ctx.fillRect(400,100,160,160);
          };
          paint();
          const stream=chart.captureStream(6);
          const timer=setInterval(paint,180);
          window.addEventListener('pagehide',()=>clearInterval(timer),{once:true});
          if(constraints.audio){
            for(const track of (await acquire({audio:constraints.audio})).getTracks())stream.addTrack(track);
          }
          return stream;
        };
        window.liveChartFrames=0;
        const send=WebSocket.prototype.send;
        WebSocket.prototype.send=function(data){
          if(typeof data==='string' && data.includes('"image/jpeg"'))window.liveChartFrames++;
          return send.call(this,data);
        };
      });
    }
    const page=await context.newPage();diagnosticPage=page;page.setDefaultTimeout(55000);
    if(developerSetting('LIVE_MODULE_TEST')==='1'){
      await context.route('**/__kram_hindi_test',r=>r.fulfill({contentType:'text/html',body:
        '<button id="open" data-action="setup-live-mode">Open</button><script type="module">import {openLiveCoach} from "/live-coach.js";document.querySelector("button").onclick=()=>openLiveCoach({getContext:()=>({lessonId:"dart",title:"Fold a paper dart",steps:["Fold the sheet in half, then open it."],selected:1,confirmed:0,replyLanguage:"auto",language:"en"})});window.ready=true;</script>'}));
      await page.goto(new URL('/__kram_hindi_test',base).href);await page.waitForFunction(()=>window.ready);
    }else await page.goto(new URL('/?course=paper-dart',base).href);
    const control=k=>page.locator('#hunarsetu-live-dialog [data-live="'+k+'"]');
    await page.locator('[data-action=setup-live-mode]').first().click();
    await control('language').selectOption(lang);
    // Explicitly choose no local inputs during the welcome. The Hindi mic recording must start at the question.
    assert.equal(await control('camera').getAttribute('aria-pressed'),'false');
    assert.equal(await control('microphone').getAttribute('aria-pressed'),'false');
    stage='hear spoken welcome';await control('start').click();
    await page.waitForFunction(()=>!document.querySelector('[data-live=replay]').disabled && window.audioEvidence.peak>.002,null,{timeout:65000});
    const welcome=await control('answer').textContent();
    if(lang==='hi')assert.match(welcome,/\p{Script=Devanagari}/u);
    await control('microphone').waitFor();
    const before=await page.evaluate(()=>({...window.audioEvidence}));
    stage='receive Hindi question and answer';await control('microphone').click();
    await page.waitForFunction(first=>{
      const heard=document.querySelector('[data-live=heard]')?.textContent||'';
      const answer=document.querySelector('[data-live=answer]')?.textContent||'';
      return /\p{Script=Devanagari}/u.test(heard)&&/\p{Script=Devanagari}/u.test(answer)&&answer!==first&&!document.querySelector('[data-live=replay]').disabled;
    },welcome,{timeout:65000});
    await control('microphone').click();
    const heard=await control('heard').textContent(),answer=await control('answer').textContent();
    const status=await page.evaluate(()=>window.statusReads.at(-1));
    assert.equal(status?.currentStep,1,'The spoken position question must read the current checkpoint.');
    assert.equal(status.confirmedCount,0);
    assert.match(answer,/पहल[ेाी]|प्रथम|(?:चरण|स्टेप|कदम)[^।]{0,12}(?:एक|१|1)/u);
    const evidence=()=>page.evaluate(()=>({...window.audioEvidence}));
    const native=await evidence();
    assert.ok(native.samples>before.samples && native.energy>before.energy && native.peak>.002);
    const chunks=native.samples-before.samples;
    // A deliberate replay restarts the same answer even if the original speech is still playing.
    await page.waitForTimeout(350);
    stage='replay completed answer';for(let i=0;i<2;i++){
      const snapshot=await evidence();await page.evaluate(()=>{window.audioEvidence.peak=0;});
      await control('replay').click();
      await page.waitForFunction(v=>window.audioEvidence.samples>v&&window.audioEvidence.peak>.002,snapshot.samples);
      const after=await evidence();
      assert.equal(after.samples-snapshot.samples,chunks);
      assert.deepEqual(after.chunks.slice(snapshot.chunks.length),native.chunks.slice(before.chunks.length));
      assert.ok(Math.abs((after.energy-snapshot.energy)-(native.energy-before.energy))<.01);
    }
    console.log(JSON.stringify({mode:lang,heard,answer,currentStep:status.currentStep,confirmedCount:status.confirmedCount,nativeSeconds:+(chunks/24000).toFixed(2),speakerPeak:+native.peak.toFixed(3),identicalReplays:2}));
    if(developerSetting('TEST_CHART')==='1'){
      stage='show synthetic camera chart and ask about the live view';
      await control('camera').click();
      await page.waitForFunction(()=>window.liveChartFrames>=3,null,{timeout:20000});
      const field=control('question');
      await field.fill('Look at the current camera view. What colour and shape is on each side? Please name all four details.');
      await field.press('Enter');
      const answerMatches=text=>({blue:/blue|नील|ब्लू/i.test(text),circle:/circl|round|वृत्त|गोल|सर्कल/i.test(text),red:/red|लाल|रेड/i.test(text),square:/square|वर्ग|चौकोर|स्क्वेयर/i.test(text)});
      await page.waitForFunction(old=>{
        const current=document.querySelector('[data-live=answer]')?.textContent||'';
        return current!==old && /blue|नील|ब्लू/i.test(current) && /red|लाल|रेड/i.test(current) && !document.querySelector('[data-live=replay]').disabled;
      },answer,{timeout:55000});
      const visualAnswer=await control('answer').textContent();
      assert.ok(Object.values(answerMatches(visualAnswer)).every(Boolean),visualAnswer);
      console.log(JSON.stringify({syntheticCameraFrames:await page.evaluate(()=>window.liveChartFrames),visualAnswer}));
    }
    await control('end').click();
  }catch(error){
    const info=await diagnosticPage?.evaluate(()=>({dialog:document.querySelector('#hunarsetu-live-dialog')?.innerText?.slice(-1100),evidence:window.audioEvidence,audio:window.testAudioContexts?.map(c=>[c.state,c.currentTime,c.sampleRate])})).catch(()=>null);
    throw Error(stage+' / '+error.message+' / '+JSON.stringify(info));
  }finally{await browser.close();fs.rmSync(micFile,{force:true});fs.rmdirSync(temp);}
}
main().catch(e=>{console.error(e.message);process.exitCode=1;});
