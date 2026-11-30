const {developerSetting} = require('../scripts/developer-settings.cjs');
// Exercise the actual browser media pipeline with synthetic devices and a controlled Google WebSocket.
const assert=require('node:assert/strict');
const http=require('node:http');
const fs=require('node:fs');
const path=require('node:path');
const {chromium}=require(developerSetting('PLAYWRIGHT_MODULE')||'playwright');
const web=path.resolve(__dirname,'../web');
const lesson={lessonId:'practice',title:'Fold the sleeve',steps:['Place the card','Fold the sleeve'],selected:1,confirmed:0,language:'en'};
const shell='<!doctype html><html><head><link rel="stylesheet" href="/live-coach.css"></head><body><button id="open">Live coaching</button><script type="module">import {openLiveCoach} from "/live-coach.js";window.state='+JSON.stringify(lesson)+';window.commands=[];window.replies=[];window.clips=[];document.querySelector("#open").onclick=()=>openLiveCoach({getContext:()=>window.state,onReply:t=>window.replies.push(t),onReplyAudio:(blob,text,lang)=>window.clips.push({blob,text,lang}),onCommand:(a,s)=>{window.commands.push(a);if(a==="done" && s===window.state.selected){window.state.confirmed=s;window.state.selected=2;}return true;}});window.ready=true;</script></body></html>';
function serve() {
  const server=http.createServer((req,res)=>{
    const name=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
    if(name==='/'){res.setHeader('Content-Type','text/html');return res.end(shell);}
    const f=path.resolve(web,'.'+name);
    if(!f.startsWith(web+path.sep)||!fs.existsSync(f)||!fs.statSync(f).isFile()){res.statusCode=404;return res.end();}
    const type={'.js':'text/javascript','.json':'application/json','.css':'text/css'}[path.extname(f)];
    if(type)res.setHeader('Content-Type',type);fs.createReadStream(f).pipe(res);
  });
  return new Promise(resolve=>server.listen(0,'127.0.0.1',()=>resolve(server)));
}
(async()=>{
  const server=await serve(), base='http://127.0.0.1:'+server.address().port;
  let browser;
  try{
    browser=await chromium.launch({headless:true,...(developerSetting('CHROMIUM')?{executablePath:developerSetting('CHROMIUM')}:{}),
      args:['--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--autoplay-policy=no-user-gesture-required','--disable-renderer-backgrounding','--disable-background-timer-throttling']});
    const ctx=await browser.newContext({permissions:['camera','microphone'],viewport:{width:390,height:820}});
    let keyless=true, quota=false, socket;
    const tickets=[],packets=[];
    await ctx.route('**/api/learner/live/token',async route=>{
      tickets.push(route.request().postDataJSON());
      if(keyless)return route.fulfill({status:503,json:{detail:{code:'not_configured'}}});
      if(quota)return route.fulfill({status:429,headers:{'Retry-After':'74'},json:{detail:{code:'provider_busy'}}});
      return route.fulfill({json:{token:'auth_tokens/unit-ephemeral',model:'models/gemini-3.8-live',socket:'wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContentConstrained'}});
    });
    await ctx.exposeBinding('recordLiveMessage',(_,msg)=>packets.push(msg));
    await ctx.addInitScript(()=>{
      const Native=window.WebSocket;
      class ProviderSocket {
        static OPEN=1;
        constructor(url){
          if(!url.startsWith('wss://generativelanguage.googleapis.com/'))return new Native(url);
          this.readyState=0;this.bufferedAmount=0;window.mockProvider=this;
          setTimeout(()=>{this.readyState=1;this.onopen?.();},0);
        }
        receive(data){this.onmessage?.({data});}
        send(body){
          const msg=JSON.parse(body);window.recordLiveMessage(msg);
          if(msg.setup)setTimeout(()=>this.receive(JSON.stringify({setupComplete:{}})),0);
        }
        close(code=1000,reason=''){if(this.readyState>=2)return;this.readyState=3;this.onclose?.({code,reason});}
      }
      window.WebSocket=ProviderSocket;
    });
    await ctx.addInitScript(()=>{
      window.deviceTracks=[];window.playback=[];window.testAudioContexts=[];
      const NativeAudio=window.AudioContext;window.AudioContext=class extends NativeAudio{constructor(...args){super(...args);window.testAudioContexts.push(this);}};
      const original=AudioBufferSourceNode.prototype.start;
      AudioBufferSourceNode.prototype.start=function(...args){if(this.buffer){const v=this.buffer.getChannelData(0);window.playback.push(v.reduce((sum,n)=>sum+n*n,0));}return original.apply(this,args);};
      navigator.mediaDevices.getUserMedia=async constraints=>{
        if(window.noCamera && constraints.video)throw new DOMException('Camera unavailable','NotFoundError');
        const stream=new MediaStream();
        if(constraints.audio){
          const context=new AudioContext();await context.resume();
          const osc=context.createOscillator(),out=context.createMediaStreamDestination();
          osc.connect(out);osc.start();window.fixtureAudio={context,osc,out};
          stream.addTrack(out.stream.getAudioTracks()[0]);
        }
        if(constraints.video){
          const canvas=document.createElement('canvas');canvas.width=320;canvas.height=240;
          const brush=canvas.getContext('2d');let frame=0;
          const draw=()=>{brush.fillStyle=frame++%2?'#888':'#777';brush.fillRect(0,0,320,240);};draw();
          const timer=setInterval(draw,130);const generated=canvas.captureStream(6);
          window.fixtureCamera={canvas,timer,generated};stream.addTrack(generated.getVideoTracks()[0]);
        }
        window.deviceTracks.push(...stream.getTracks());return stream;
      };
    });
    const page=await ctx.newPage();page.setDefaultTimeout(35000);
    socket={send:data=>page.evaluate(body=>window.mockProvider.receive(body),data),close:opts=>page.evaluate(({code,reason})=>window.mockProvider.close(code,reason),opts)};
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    const control=k=>page.locator('[data-live="'+k+'"]');
    const open=async()=>{await page.locator('#open').click();await page.locator('#hunarsetu-live-dialog').waitFor();};
    const until=async check=>{for(const deadline=Date.now()+35000;Date.now()<deadline;){if(check())return;await new Promise(res=>setTimeout(res,80));}throw Error('Timed out waiting for protocol message: '+JSON.stringify({tickets:tickets.length,packets:packets.slice(-3).map(p=>Object.keys(p.realtimeInput||p)),notice:await control('notice').textContent(),state:await control('connection').textContent(),tracks:await page.evaluate(()=>window.deviceTracks.map(t=>[t.kind,t.readyState,t.muted])),audio:await page.evaluate(()=>window.testAudioContexts.map(c=>[c.state,c.currentTime,c.sampleRate])),errors}));};
    await page.goto(base);await page.waitForFunction(()=>window.ready);
    await open();
    for(const name of ['microphone','camera']) assert.equal(await control(name).getAttribute('aria-pressed'),'false');
    assert.equal(await page.evaluate(()=>window.deviceTracks.length),0);
    await control('start').click();await page.getByText(/needs a Gemini API key/).waitFor();
    assert.equal(await page.evaluate(()=>window.deviceTracks.length),0,'Connecting by text must not request devices.');
    assert.equal(await control('text').isVisible(),true);
    await control('microphone').click();await control('camera').click();
    await page.waitForFunction(()=>document.querySelector('video').videoWidth>0 &&
      ['microphone','camera'].every(name=>document.querySelector('[data-live='+name+']').getAttribute('aria-pressed')==='true'));
    assert.equal(packets.length,0,'Local preview must never transmit before a provider is ready.');
    const previewTracks=await page.evaluate(()=>window.deviceTracks.length);
    keyless=false;await control('language').selectOption('hi');await control('start').click();
    await until(()=>packets.some(p=>p.realtimeInput?.video)&&packets.some(p=>p.realtimeInput?.audio));console.log('Browser transmitted microphone PCM and JPEG frames.');
    assert.ok(packets.some(p=>p.realtimeInput?.audio?.mimeType==='audio/pcm;rate=16000'));
    assert.equal(await page.evaluate(()=>window.deviceTracks.length),previewTracks,'Connecting must reuse the live preview tracks.');
    assert.equal(tickets.at(-1).context.language,'hi');
    assert.equal(packets.filter(p=>p.realtimeInput?.text?.includes('in Hindi introducing')).length,1);
    await control('camera').click();
    await page.waitForFunction(()=>window.deviceTracks.filter(t=>t.kind==='video').every(t=>t.readyState==='ended'));
    await socket.send(JSON.stringify({toolCall:{functionCalls:[{id:'position',name:'practice_status',args:{}}]}}));
    await until(()=>packets.some(p=>p.toolResponse?.functionResponses[0].id==='position'));
    assert.deepEqual(packets.find(p=>p.toolResponse?.functionResponses[0].id==='position').toolResponse.functionResponses[0].response,
      {currentStep:1,totalSteps:2,confirmedCount:0,lastConfirmedStep:null,lastPlayedStep:null,currentInstruction:'Place the card'});
    const ask={id:'c1',name:'practice_action',args:{action:'done',step:1,learner_words:'I finished this step'}};
    await socket.send(JSON.stringify({toolCall:{functionCalls:[ask]}}));
    await until(()=>packets.some(p=>p.toolResponse?.functionResponses[0].id==='c1'));
    assert.equal(await page.evaluate(()=>window.state.confirmed),0);
    await socket.send(JSON.stringify({serverContent:{inputTranscription:{text:'I finished this step'}}}));
    await socket.send(JSON.stringify({toolCall:{functionCalls:[{...ask,id:'c2'}]}}));
    await page.waitForFunction(()=>window.state.confirmed===1);
    assert.equal((await control('step').innerText()),'Fold the sleeve');
    const pcm=Buffer.alloc(4800);for(let i=0;i<pcm.length;i+=2)pcm.writeInt16LE(Math.round(7500*Math.sin(i/13)),i);
    const audio=pcm.toString('base64');
    await socket.send(JSON.stringify({serverContent:{modelTurn:{parts:[{inlineData:{mimeType:'audio/pcm;rate=24000',data:audio}}]},
      outputTranscription:{text:'Fold the sleeve.'},turnComplete:true}}));
    await page.waitForFunction(()=>window.replies.includes('Fold the sleeve.'));
    assert.equal((await control('answer').innerText()),'Fold the sleeve.');
    assert.equal(await page.evaluate(()=>window.clips.at(-1).lang),'hi');
    const wave=await page.evaluate(async()=>Array.from(new Uint8Array(await window.clips.at(-1).blob.arrayBuffer())));
    assert.deepEqual(Buffer.from(wave.slice(44)),pcm);
    const calls=packets.filter(p=>p.realtimeInput?.text).length;
    await control('replay').click();await control('replay').click();
    const power=await page.evaluate(()=>window.playback);
    assert.equal(power.length,3);assert.ok(power[0]>1);assert.deepEqual(power,[power[0],power[0],power[0]]);
    assert.equal(packets.filter(p=>p.realtimeInput?.text).length,calls);
    const native=control('native-speaker');
    assert.equal(await native.isVisible(),true);
    await native.evaluate(async a=>{a.currentTime=0;await a.play();});
    await page.waitForFunction(()=>document.querySelector('[data-live=native-speaker]').currentTime>0);
    await native.evaluate(a=>a.pause());
    await socket.send(JSON.stringify({serverContent:{interrupted:true}}));
    await socket.send(JSON.stringify({sessionResumptionUpdate:{resumable:true,newHandle:'resume-fixture'}}));
    await page.waitForTimeout(160);
    await socket.close({code:1012,reason:'renewal'});
    await until(()=>tickets.some(t=>t.handle==='resume-fixture'&&t.context.selected===2));
    await page.locator('.klv-state[data-on="true"]').waitFor();
    assert.equal(packets.filter(p=>p.realtimeInput?.text?.includes('Start our session')).length,1);
    await control('end').click();
    await page.waitForFunction(()=>!document.querySelector('#hunarsetu-live-dialog') && window.deviceTracks.every(t=>t.readyState==='ended'));
    quota=true;await open();await control('start').click();
    await page.getByText(/Google Live has reached its service limit/).waitFor();
    assert.ok(await control('start').isDisabled());await control('close').click();
    quota=false;await page.evaluate(()=>{window.noCamera=true;});await open();
    const oldAudio=packets.filter(p=>p.realtimeInput?.audio).length;
    await control('camera').click();await control('microphone').click();
    await control('start').click();
    await until(()=>packets.filter(p=>p.realtimeInput?.audio).length>oldAudio);
    assert.equal(await control('camera').getAttribute('aria-pressed'),'false');
    assert.equal(await control('microphone').getAttribute('aria-pressed'),'true');
    await control('end').click();
    assert.deepEqual(errors,[]);console.log('PASS: keyless preview, browser PCM/JPEG streaming, camera mute/cleanup, grounded commands, captions, interruption, resumption, 429 and mobile dialog.');
  }finally{server.closeAllConnections?.();await browser?.close();await new Promise(resolve=>server.close(resolve));}
})().catch(e=>{console.error(e);process.exitCode=1;});
