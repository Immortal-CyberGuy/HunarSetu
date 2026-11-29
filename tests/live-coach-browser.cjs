// Exercise the actual browser media pipeline with synthetic devices and a controlled Google WebSocket.
const assert=require('node:assert/strict');
const http=require('node:http');
const fs=require('node:fs');
const path=require('node:path');
const {chromium}=require(process.env.TALIM_PLAYWRIGHT_MODULE||'playwright');
const web=path.resolve(__dirname,'../web');
const lesson={lessonId:'practice',title:'Fold the sleeve',steps:['Place the card','Fold the sleeve'],selected:1,confirmed:0,language:'en'};
const shell='<!doctype html><html><head><link rel="stylesheet" href="/live-coach.css"></head><body><button id="open">Live coaching</button><script type="module">import {openLiveCoach} from "/live-coach.js";window.state='+JSON.stringify(lesson)+';window.commands=[];window.replies=[];document.querySelector("#open").onclick=()=>openLiveCoach({getContext:()=>window.state,onReply:t=>window.replies.push(t),onCommand:(a,s)=>{window.commands.push(a);if(a==="done" && s===window.state.selected){window.state.confirmed=s;window.state.selected=2;}return true;}});window.ready=true;</script></body></html>';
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
    browser=await chromium.launch({headless:true,...(process.env.TALIM_CHROMIUM?{executablePath:process.env.TALIM_CHROMIUM}:{}),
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
      window.deviceTracks=[];
      navigator.mediaDevices.getUserMedia=async constraints=>{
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
    const open=async()=>{await page.locator('#open').click();await page.locator('#kram-live-dialog').waitFor();};
    const until=async check=>{for(const deadline=Date.now()+35000;Date.now()<deadline;){if(check())return;await new Promise(res=>setTimeout(res,80));}throw Error('Timed out waiting for protocol message: '+JSON.stringify({tickets:tickets.length,packets:packets.slice(-3).map(p=>Object.keys(p.realtimeInput||p)),notice:await control('notice').textContent(),state:await control('connection').textContent(),tracks:await page.evaluate(()=>window.deviceTracks.map(t=>[t.kind,t.readyState,t.muted])),errors}));};
    await page.goto(base);await page.waitForFunction(()=>window.ready);
    await open();await control('start').click();await page.getByText(/needs a Gemini API key/).waitFor();
    assert.equal(await page.evaluate(()=>window.deviceTracks.length),0);
    keyless=false;await control('start').click();
    await until(()=>packets.some(p=>p.realtimeInput?.video)&&packets.some(p=>p.realtimeInput?.audio));console.log('Browser transmitted microphone PCM and JPEG frames.');
    assert.ok(packets.some(p=>p.realtimeInput?.audio?.mimeType==='audio/pcm;rate=16000'));
    await control('camera').click();
    await page.waitForFunction(()=>window.deviceTracks.filter(t=>t.kind==='video').every(t=>t.readyState==='ended'));
    const ask={id:'c1',name:'practice_action',args:{action:'done',step:1,learner_words:'I finished this step'}};
    await socket.send(JSON.stringify({toolCall:{functionCalls:[ask]}}));
    await until(()=>packets.some(p=>p.toolResponse?.functionResponses[0].id==='c1'));
    assert.equal(await page.evaluate(()=>window.state.confirmed),0);
    await socket.send(JSON.stringify({serverContent:{inputTranscription:{text:'I finished this step'}}}));
    await socket.send(JSON.stringify({toolCall:{functionCalls:[{...ask,id:'c2'}]}}));
    await page.waitForFunction(()=>window.state.confirmed===1);
    assert.equal((await control('step').innerText()),'Fold the sleeve');
    const audio=Buffer.alloc(480).toString('base64');
    await socket.send(JSON.stringify({serverContent:{modelTurn:{parts:[{inlineData:{mimeType:'audio/pcm;rate=24000',data:audio}}]},
      outputTranscription:{text:'Fold the sleeve.'},turnComplete:true}}));
    await page.waitForFunction(()=>window.replies.includes('Fold the sleeve.'));
    assert.equal((await control('answer').innerText()),'Fold the sleeve.');
    await socket.send(JSON.stringify({serverContent:{interrupted:true}}));
    await socket.send(JSON.stringify({sessionResumptionUpdate:{resumable:true,newHandle:'resume-fixture'}}));
    await page.waitForTimeout(160);
    await socket.close({code:1012,reason:'renewal'});
    await until(()=>tickets.some(t=>t.handle==='resume-fixture'&&t.context.selected===2));
    await page.locator('.klv-state[data-on="true"]').waitFor();
    await control('end').click();
    await page.waitForFunction(()=>!document.querySelector('#kram-live-dialog') && window.deviceTracks.every(t=>t.readyState==='ended'));
    quota=true;await open();await control('start').click();
    await page.getByText(/Google Live has reached its service limit/).waitFor();
    assert.ok(await control('start').isDisabled());await control('close').click();
    assert.deepEqual(errors,[]);console.log('PASS: keyless start, actual browser PCM/JPEG streaming, camera mute/cleanup, grounded commands, captions, interruption, resumption, 429 and mobile dialog.');
  }finally{server.closeAllConnections?.();await browser?.close();await new Promise(resolve=>server.close(resolve));}
})().catch(e=>{console.error(e);process.exitCode=1;});
