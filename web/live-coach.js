import {languagePicker} from './studio-language.js';
import {liveCopy} from './live-coach-copy.js';
import {modeCopy} from './studio-mode-copy.js';
import {foldCopy} from './fold-copy.js';
import {coachLanguages} from './learner-coach.js';
import {base64Bytes, canApplyAction, closeMessage, extendCaption, liveContext, LiveSound} from './live-coach-session.js';

const socketBase='wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContentConstrained';
const stopTracks=stream=>stream?.getTracks().forEach(track=>track.stop());
const AudioOutput=()=>window.AudioContext||window.webkitAudioContext;
const supported=()=>window.isSecureContext && AudioOutput() && window.WebSocket;
const languageNames=new Intl.DisplayNames(['en'],{type:'language'});
function captionLanguage(text,preferred,fallback) {
  if(preferred!=='auto')return preferred;
  const scripts=[['Bengali','bn'],['Tamil','ta'],['Telugu','te'],['Gujarati','gu'],['Kannada','kn'],['Malayalam','ml'],['Gurmukhi','pa'],['Arabic','ur']];
  if(/\p{Script=Devanagari}/u.test(text))return fallback==='mr'?'mr':'hi';
  return scripts.find(([script])=>new RegExp('\\p{Script='+script+'}','u').test(text))?.[1] || fallback;
}

function layout(c,lang,replyLanguage){
  const dialog=document.createElement('dialog');
  dialog.id='hunarsetu-live-dialog';dialog.className='hunarsetu-live-dialog';dialog.setAttribute('aria-labelledby','klv-title');
  dialog.innerHTML=`<header><h2 id="klv-title" tabindex="-1">Live coaching</h2><span class="klv-state" data-live="connection"><i></i><span>Offline</span></span><button type="button" data-live="close" aria-label="Close live coaching">×</button></header>
  <p class="klv-metadata" id="klv-disclosure" data-live="disclosure"></p>
  <div class="klv-devices"><div class="klv-row"><button type="button" data-live="camera" aria-pressed="false"></button>
    <button type="button" data-live="microphone" aria-pressed="false"></button></div>
    <div class="klv-view" hidden><video playsinline muted autoplay aria-label="Your work surface"></video>
    <div class="klv-hud"><span data-live="view-label"></span></div></div>
    <div class="klv-device-feedback">
      <label data-live="meter-wrap" hidden><span data-live="meter-label"></span> <meter data-live="mic-level" min="0" max="1" value="0"></meter></label>
      <p data-live="camera-error" role="status" hidden></p><p data-live="microphone-error" role="status" hidden></p>
    </div></div>
  <div class="klv-launch"><button type="button" class="klv-primary" data-live="start" aria-describedby="klv-disclosure"></button>
    <button type="button" data-live="end" hidden></button><button type="button" data-live="text" hidden></button></div>
  <p class="klv-status" data-live="notice" role="status"></p>
  <div class="klv-body"><div class="klv-panel"><div class="klv-step"><div class="klv-lesson-context"><small data-live="step-number"></small><span data-live="lesson-title" dir="auto"></span></div><p data-live="step" dir="auto"></p>
    <button type="button" data-live="photo" hidden></button></div>
    <div class="klv-speech"><h3>Coach reply</h3><p data-live="answer" dir="auto" aria-live="polite"></p>
    <div class="klv-audio-controls"><button type="button" data-live="replay" disabled></button><button type="button" data-live="speaker" hidden></button></div>
    <audio data-live="native-speaker" controls hidden preload="metadata"></audio>
    <p class="klv-heard" data-live="heard" dir="auto"></p></div>
    <form class="klv-input" hidden><input data-live="question" aria-label="Ask the live coach" maxlength="700" placeholder="Or type your question"><button type="submit">Send</button></form></div></div>
    <div class="klv-preferences">${languagePicker({id:'live-reply-language',purpose:'live',locale:lang,value:replyLanguage,label:c.replyLanguage})}</div>`;
  dialog.lang=lang;dialog.dir=lang==='ur'?'rtl':'ltr';
  const select=selector=>dialog.querySelector(selector);
  select('#klv-title').textContent=modeCopy(lang).live;select('[data-live=close]').ariaLabel=c.close;
  select('[data-live=meter-label]').textContent=c.micLevel;
  select('[data-live=text]').textContent=modeCopy(lang).continueText;
  select('[data-live=photo]').textContent=foldCopy(lang).check;
  select('video').ariaLabel=c.preview;select('.klv-speech h3').textContent=c.reply;
  select('[data-live=question]').placeholder=c.ask;select('[data-live=question]').ariaLabel=c.ask;
  select('[type=submit]').textContent=c.send;
  select('[data-live=replay]').textContent=c.replay;select('[data-live=speaker]').textContent=c.enableSpeaker;
  for(const [name,word] of Object.entries({start:c.start,end:c.end,disclosure:c.consent})){
    select('[data-live="'+name+'"]').textContent=word;
  }
  return dialog;
}

function quotaDetail(status, detail, retry, c, lang) {
  if(status===429) {
    const delay=Number(retry||detail?.retryAfterSeconds);
    const unit=delay>=3600?'hour':delay>=60?'minute':'second';
    const value=delay>=3600?Math.ceil(delay/3600):delay>=60?Math.ceil(delay/60):Math.ceil(delay);
    const wait=delay>0?new Intl.RelativeTimeFormat(lang).format(value,unit):'';
    return c.quota+(wait?' '+c.retry+' · '+wait:'');
  }
  if(detail?.code==='not_configured')return c.missing;
  if(detail?.code==='credential_rejected')return c.access;
  return c.failure;
}

export function openLiveCoach({getContext,onStart,onCommand,onReply,onReplyAudio,onReplyLanguage,allowFoldCheck=false,signal}){
  if(signal?.aborted || document.getElementById('hunarsetu-live-dialog'))return Promise.resolve();
  const initial=getContext(), preference=initial.language;
  let replyLanguage=initial.replyLanguage||preference||'auto';
  const docLang=(document.documentElement.lang||'en').split('-')[0];
  const lang=String(preference&&preference!=='auto'?preference:docLang).split('-')[0];
  const c=liveCopy(lang,docLang);
  const dialog=layout(c,lang,replyLanguage), el=name=>dialog.querySelector('[data-live="'+name+'"]');
  const video=dialog.querySelector('video'), inputForm=dialog.querySelector('form');
  const inputs={
    microphone:{stream:null,request:0,pending:false,error:''},
    camera:{stream:null,request:0,pending:false,error:''}
  };
  let capture=null,source=null,processor=null,sink=null;
  let cancelWarmup=null,recoverTimer=0;
  const meter=el('mic-level');
  const canvas=document.createElement('canvas');
  const openControl=document.activeElement;
  let sessionStarted=false, providerFailed=false;
  let current=null, handle='', closed=false, automaticRetries=0, retryUntil=0, cooldownTimer=0;
  let audio=null,sound=null,lastCaption='',clipUrl='',introduced=false;
  const nativeSpeaker=el('native-speaker');nativeSpeaker.setAttribute('aria-label',c.replay);
  let finish;
  const finished=new Promise(resolve=>finish=resolve);
  document.body.append(dialog);

  function context(){return liveContext({...getContext(),language:replyLanguage});}
  function outputState(){
    if(!audio || closed)return;
    const paused=audio.state!=='running';
    el('speaker').hidden=!paused;
    if(paused && current?.ready)notice(c.pausedSpeaker);
    else if(!paused && el('notice').textContent===c.pausedSpeaker)notice(c.prompt);
  }
  function unlock(){
    if(!audio){
      const Output=AudioOutput();audio=new Output();
      sound=new LiveSound(audio);audio.onstatechange=outputState;
    }
    if(audio.state!=='running')audio.resume().catch(()=>{if(!closed)outputState();});
    outputState();
  }
  nativeSpeaker.addEventListener('play',()=>sound?.interrupt());
  function setClip(blob){
    nativeSpeaker.pause();nativeSpeaker.removeAttribute('src');nativeSpeaker.hidden=true;
    if(clipUrl)URL.revokeObjectURL(clipUrl);
    clipUrl=blob?URL.createObjectURL(blob):'';
    if(clipUrl){nativeSpeaker.src=clipUrl;nativeSpeaker.hidden=false;}
    nativeSpeaker.load();
  }
  async function playNative(){
    if(!clipUrl)return;
    sound?.interrupt();nativeSpeaker.hidden=false;nativeSpeaker.currentTime=0;
    try{await nativeSpeaker.play();}catch{if(!closed)notice(c.pausedSpeaker);}
  }
  async function replay(){
    if(!sound?.completed || closed)return;
    if(audio.state!=='running'){await playNative();return;}
    nativeSpeaker.pause();
    try {
      if(await sound.replay() && !closed){
        if(lastCaption)el('answer').textContent=lastCaption;outputState();
      }
    } catch {if(!closed){el('speaker').hidden=false;notice(c.pausedSpeaker);}}
  }
  function refreshStep(){
    const view=context();
    el('lesson-title').textContent=view.title;
    el('step-number').textContent=c.step.replace('{x}',view.selected).replace('{n}',view.steps.length);
    el('step').textContent=view.steps[view.selected-1]||'';
    el('photo').hidden=!allowFoldCheck || view.selected!==2;
  }
  function notice(text){el('notice').textContent=text;}
  function state(label,on=false){
    const badge=el('connection');badge.dataset.on=String(on);badge.lastElementChild.textContent=({Connected:c.online,Offline:c.offline,Connecting:c.connecting,Disconnected:c.disconnected})[label]||label;
    renderDevices();
    el('start').hidden=!!current;el('end').hidden=!current;inputForm.hidden=!current?.ready;
  }
  function renderDevices(){
    for(const [key,input] of Object.entries(inputs)){
      const active=!!input.stream && !input.pending;
      const button=el(key),detail=el(key+'-error');
      button.textContent=key==='camera'?(active?c.camOn:c.enableCam):(active?c.micOn:c.enableMic);
      button.setAttribute('aria-pressed',String(active));
      button.setAttribute('aria-busy',String(input.pending));
      button.disabled=input.pending;
      const message=input.pending?c.devicePending:input.error;
      detail.textContent=message?message.replace('{device}',c[key]):'';
      detail.hidden=!message;
    }
    el('text').hidden=!providerFailed && !inputs.camera.error && !inputs.microphone.error;
    const preview=!!inputs.camera.stream && !inputs.camera.pending;
    dialog.querySelector('.klv-view').hidden=!inputs.camera.stream;
    el('view-label').textContent=preview?(current?.ready?c.cameraLive:c.localCamera):c.camOff;
    el('meter-wrap').hidden=!inputs.microphone.stream || inputs.microphone.pending;
  }
  function send(run, packet) {
    if(current!==run || run.ws?.readyState!==WebSocket.OPEN)return false;
    run.ws.send(JSON.stringify(packet));return true;
  }
  function stopInput(key,error=''){
    const input=inputs[key];
    ++input.request;
    input.pending=false;input.error=error;
    if(key==='microphone'){
      clearTimeout(recoverTimer);cancelWarmup?.();cancelWarmup=null;
      if(processor){processor.port.onmessage=null;processor.onprocessorerror=null;}
      source?.disconnect();processor?.disconnect();sink?.disconnect();
      source=null;processor=null;sink=null;meter.value=0;
      if(capture){
        capture.onstatechange=null;
        if(capture.state!=='closed')capture.close().catch(()=>{});
        capture=null;
      }
      if(current){
        current.chunks=[];
        if(input.stream && current.ready)send(current,{realtimeInput:{audioStreamEnd:true}});
      }
    }else{
      video.pause();video.srcObject=null;
      if(current)current.frameAt=0;
    }
    stopTracks(input.stream);input.stream=null;
    if(!closed)renderDevices();
  }
  function release(run) {
    if(!run || current!==run)return;
    current=null;run.abort.abort();clearTimeout(run.timeout);clearInterval(run.frameTimer);
    run.sound?.interrupt();run.sound?.resetTurn();
    if(!closed){el('replay').disabled=!sound?.completed;if(lastCaption)el('answer').textContent=lastCaption;}
    if(run.ws && run.ws.readyState<2){try{run.ws.close(1000,'Session ended');}catch{}}
  }
  function end(destination){
    if(closed)return;
    closed=true;clearTimeout(cooldownTimer);if(current)release(current);handle='';
    stopInput('camera');stopInput('microphone');
    signal?.removeEventListener('abort',end);window.removeEventListener('pagehide',end);
    setClip(null);
    if(audio){audio.onstatechange=null;if(audio.state!=='closed')audio.close().catch(()=>{});}
    if(dialog.open)dialog.close();dialog.remove();
    if(openControl?.isConnected)openControl.focus({preventScroll:true});
    finish(destination==='text'||destination==='photo'?destination:undefined);
  }
  function closeText(evt){
    const text=closeMessage(evt);
    if(text.includes('service limit'))return c.quota;
    if(text.includes('authorize'))return c.access+' '+c.saved;
    return c.failure+' '+c.saved;
  }
  function failed(run,text){
    if(current!==run)return;
    providerFailed=true;release(run);notice(text);el('start').textContent=c.reconnect;state('Disconnected');
  }
  const cameraSettings={facingMode:{ideal:'environment'},width:{ideal:960},height:{ideal:720},frameRate:{ideal:20}};
  const micSettings={echoCancellation:true,noiseSuppression:true,autoGainControl:true};
  function deviceError(error){
    switch(error?.name){
      case 'NotAllowedError': case 'SecurityError': case 'PermissionDeniedError': return c.deviceDenied;
      case 'NotFoundError': case 'DevicesNotFoundError': case 'OverconstrainedError': return c.deviceMissing;
      case 'NotReadableError': case 'TrackStartError': case 'AbortError': return c.deviceBusy;
      default: return c.deviceFailed;
    }
  }
  function openMicContext(request){
    const Context=AudioOutput();
    // A silent rendering clock can keep capturing even when speaker playback is suspended.
    const ctx='setSinkId' in Context.prototype?new Context({sinkId:{type:'none'}}):new Context();
    capture=ctx;
    ctx.onstatechange=()=>{
      if(capture!==ctx || closed)return;
      clearTimeout(recoverTimer);
      if(ctx.state==='running' || inputs.microphone.pending)return;
      meter.value=0;
      ctx.resume().catch(()=>{});
      recoverTimer=setTimeout(()=>{
        if(inputs.microphone.request===request && ctx.state!=='running')stopInput('microphone',c.deviceFailed);
      },2500);
    };
    ctx.resume().catch(()=>{});
    return ctx;
  }
  async function attachMic(stream,request,ctx){
    await ctx.audioWorklet.addModule('/worklet.js');
    if(closed || inputs.microphone.request!==request)return;
    source=ctx.createMediaStreamSource(stream);
    processor=new AudioWorkletNode(ctx,'hunarsetu-pcm');
    sink=ctx.createGain();sink.gain.value=0;
    let markReady;
    const firstBlock=new Promise(resolve=>{markReady=resolve;});
    cancelWarmup=()=>markReady?.(false);
    processor.onprocessorerror=()=>{
      if(inputs.microphone.request===request)stopInput('microphone',c.deviceFailed);
    };
    let measuredAt=-Infinity;
    processor.port.onmessage=({data})=>{
      if(closed || inputs.microphone.request!==request)return;
      if(markReady){markReady(true);markReady=null;}
      const time=performance.now();
      if(time-measuredAt>=80){
        const samples=new Int16Array(data);
        let energy=0;
        for(const sample of samples)energy+=(sample/32768)**2;
        // Map the speech range (-60 to 0 dBFS) to the visual meter.
        const db=10*Math.log10(Math.max(energy/Math.max(1,samples.length),1e-6));
        meter.value=Math.max(0,Math.min(1,(db+60)/60));measuredAt=time;
      }
      const run=current;
      if(!run?.ready||run.ws.bufferedAmount>262144){if(run)run.chunks=[];return;}
      run.chunks.push(new Uint8Array(data));
      if(run.chunks.length<4)return;
      const packet=new Uint8Array(run.chunks.reduce((n,x)=>n+x.length,0));
      let offset=0;for(const chunk of run.chunks){packet.set(chunk,offset);offset+=chunk.length;}run.chunks=[];
      send(run,{realtimeInput:{audio:{mimeType:'audio/pcm;rate=16000',data:base64Bytes(packet)}}});
    };
    source.connect(processor);processor.connect(sink);sink.connect(ctx.destination);
    if(ctx.state!=='running')ctx.resume().catch(()=>{});
    // Permission alone does not prove the input graph receives audio. Silence still yields PCM.
    const timeout=setTimeout(()=>markReady?.(false),8000);
    const running=await firstBlock;
    clearTimeout(timeout);
    if(inputs.microphone.request!==request)return;
    cancelWarmup=null;
    if(!running)throw new Error('No microphone samples');
  }
  async function enableInput(key){
    const input=inputs[key];
    if(closed||input.pending||input.stream)return;
    const request=++input.request;
    input.pending=true;input.error='';renderDevices();
    if(!window.isSecureContext || !navigator.mediaDevices?.getUserMedia){
      stopInput(key,c.secure);return;
    }
    const camera=key==='camera';
    try{
      // Unlock audio and ask for media inside the user's click, before awaiting a provider.
      const micContext=camera?null:openMicContext(request);
      const stream=await navigator.mediaDevices.getUserMedia(camera
        ?{video:cameraSettings,audio:false}:{audio:micSettings,video:false});
      if(closed || request!==input.request){stopTracks(stream);return;}
      input.stream=stream;
      const track=camera?stream.getVideoTracks()[0]:stream.getAudioTracks()[0];
      if(!track || track.readyState==='ended'){stopInput(key,c.deviceMissing);return;}
      track.addEventListener('ended',()=>{
        if(input.request===request)stopInput(key,c.deviceMissing);
      },{once:true});
      if(camera){
        renderDevices();
        video.muted=true;video.playsInline=true;video.srcObject=stream;
        await video.play();
      }else{
        await attachMic(stream,request,micContext);
      }
      if(closed || request!==input.request)return;
      input.pending=false;renderDevices();
      if(camera && current?.ready)frame(current);
    }catch(error){
      if(!closed && request===input.request)stopInput(key,deviceError(error));
    }
  }
  function toggle(key){
    if(inputs[key].stream)stopInput(key);
    else enableInput(key);
  }
  function frame(run){
    if(!run.ready || !inputs.camera.stream || inputs.camera.pending || video.readyState<2 || !video.videoWidth || run.ws.bufferedAmount>196608)return;
    if(run.frameAt && performance.now()-run.frameAt<1000)return;
    const scale=Math.min(1,720/Math.max(video.videoWidth,video.videoHeight));
    canvas.width=Math.max(1,Math.round(video.videoWidth*scale));canvas.height=Math.max(1,Math.round(video.videoHeight*scale));
    canvas.getContext('2d',{alpha:false}).drawImage(video,0,0,canvas.width,canvas.height);
    const data=canvas.toDataURL('image/jpeg',.65).split(',')[1];
    if(data && send(run,{realtimeInput:{video:{mimeType:'image/jpeg',data}}}))run.frameAt=performance.now();
  }
  async function toolCalls(run,calls){
    const responses=[];
    for(const call of (calls||[]).slice(0,8)){
      if(current!==run) return;
      if(!call.id||run.cancelled.has(call.id))continue;
      let result={applied:false};
      if(run.answered.has(call.id))continue;
      run.answered.add(call.id);
      if(call.name==='practice_status'){
        const view=context(), record=getContext();
        const stepOrNull=step=>Number.isInteger(step)&&step>=1&&step<=view.steps.length?step:null;
        result={currentStep:view.selected,totalSteps:view.steps.length,confirmedCount:view.confirmed,
          lastConfirmedStep:stepOrNull(record.lastConfirmedStep),lastPlayedStep:stepOrNull(record.lastPlayedStep),
          currentInstruction:view.steps[view.selected-1]};
      }else if(call.name==='view_status'){
        const age=run.frameAt?Math.round(performance.now()-run.frameAt):null;
        result={cameraVisible:!!inputs.camera.stream && age!==null && age<2400,frameAgeMs:age};
      }else if(call.name==='practice_action'){
        const view=context(), args=call.args||{};
        const utterance=performance.now()-run.heardAt<15000?run.heard:'';
        if(canApplyAction(args,view,utterance) && !(args.action==='done' && run.mutationAt===run.heardAt)){
          if(args.action==='done')run.mutationAt=run.heardAt;
          try{result.applied=(await onCommand?.(args.action,args.step))===true;}catch{}
        }
        if(current!==run)return;
        refreshStep();const saved=context();
        result.step=saved.selected;result.confirmed=saved.confirmed;result.instruction=saved.steps[saved.selected-1];
      }
      responses.push({id:call.id,name:call.name,response:result});
    }
    if(responses.length)send(run,{toolResponse:{functionResponses:responses}});
  }
  async function packet(run,raw){
    if(current!==run)return;
    let msg;
    try{msg=JSON.parse(raw instanceof Blob?await raw.text():raw);}catch{return;}
    if(current!==run)return;
    if(msg.error){failed(run,closeText({code:msg.error.code===429?1013:1008,reason:msg.error.status}));return;}
    if(msg.setupComplete){
      if(run.ready)return;
      clearTimeout(run.timeout);
      if(!sessionStarted){
        try{
          if(await onStart?.()===false)throw Error(c.failure);
        }catch{if(current===run)failed(run,c.failure);return;}
        if(current!==run)return;
        sessionStarted=true;
      }
      run.ready=true;state('Connected',true);refreshStep();notice(c.prompt);
      if(!introduced){
        const lessonLanguage=getContext().lessonLanguage;
        const greetingLanguage=coachLanguages.some(({code})=>code===lessonLanguage && code!=='auto')?lessonLanguage:lang;
        const language=languageNames.of(replyLanguage==='auto'?greetingLanguage:replyLanguage);
        introduced=send(run,{realtimeInput:{text:'Start our session with a single short spoken sentence in '+language+
          ' introducing the current step and inviting a question. Keep my place. For later answers use my selected language, or match my speech in automatic mode.'}});
      }
      outputState();frame(run);
      run.frameTimer=setInterval(()=>frame(run),1050);return;
    }
    const update=msg.sessionResumptionUpdate;
    if(update?.resumable && update.newHandle)handle=update.newHandle;
    if(msg.goAway)notice(c.renew+' '+c.saved);
    const sc=msg.serverContent;
    if(sc){
      if(sc.interrupted){
        nativeSpeaker.pause();run.sound.interrupt();run.sound.resetTurn();run.caption='';run.newAnswer=true;
        if(lastCaption)el('answer').textContent=lastCaption;
        el('replay').disabled=!sound.completed;
      }
      if(sc.inputTranscription?.text){
        if(run.newInput){run.heard='';run.newInput=false;}
        run.heard=extendCaption(run.heard,sc.inputTranscription.text);
        run.heardAt=performance.now();el('heard').textContent=c.you+' · '+run.heard;
      }
      if(sc.outputTranscription?.text){
        if(run.newAnswer){run.caption='';run.newAnswer=false;}
        el('replay').disabled=true;
        run.caption=extendCaption(run.caption,sc.outputTranscription.text);el('answer').textContent=run.caption;
      }
      for(const part of sc.modelTurn?.parts||[]){
        if(run.sound.play(part.inlineData)){nativeSpeaker.pause();el('replay').disabled=true;}
      }
      if(sc.turnComplete){
        if(!run.newAnswer || run.sound.turnSeconds){
          const playable=run.sound.finish(), caption=run.newAnswer?'':run.caption;
          const wave=playable?run.sound.wav():null;setClip(wave);
          lastCaption=caption;el('replay').disabled=!playable;outputState();
          if(playable && audio.state!=='running')playNative();
          if(caption){
            const language=captionLanguage(caption,replyLanguage,lang);
            el('answer').lang=language;
            try{onReply?.(caption,language);}catch{}
            if(playable&&onReplyAudio){try{onReplyAudio(wave,caption,language);}catch{}}
            if(!playable)notice(c.textOnly);
          }
        }
        run.newAnswer=true;run.newInput=true;
      }
    }
    for(const id of msg.toolCallCancellation?.ids||[])run.cancelled.add(id);
    if(msg.toolCall)await toolCalls(run,msg.toolCall.functionCalls);
  }
  async function begin(auto=false) {
    if(closed||current||Date.now()<retryUntil)return;
    if(!supported()){providerFailed=true;notice(c.secure);renderDevices();return;}
    providerFailed=false;
    if(!auto)automaticRetries=0;
    const run={abort:new AbortController(),ready:false,newInput:true,newAnswer:true,caption:'',heard:'',heardAt:0,frameAt:0,
      chunks:[],answered:new Set(),cancelled:new Set()};
    current=run;state('Connecting');notice(c.connecting+' · Google Live');
    try{
      unlock();run.sound=sound;
      if(current!==run)return;
      const response=await fetch('/api/learner/live/token',{method:'POST',cache:'no-store',signal:run.abort.signal,
        headers:{'Content-Type':'application/json'},body:JSON.stringify({context:context(),...(handle?{handle}:{})})});
      const data=await response.json();
      if(current!==run)return;
      if(!response.ok){
        if(response.status===429){
          const delay=Number(response.headers.get('Retry-After')||data.detail?.retryAfterSeconds);
          if(delay>0){retryUntil=Date.now()+delay*1000;el('start').disabled=true;
            cooldownTimer=setTimeout(()=>{el('start').disabled=false;},Math.min(delay*1000,2147483000));}
        }
        throw Error(quotaDetail(response.status,data.detail,response.headers.get('Retry-After'),c,lang));
      }
      if(data.socket!==socketBase || typeof data.token!=='string' || !data.token.startsWith('auth_tokens/'))
        throw Error(c.failure);
      const ws=new WebSocket(socketBase+'?access_token='+encodeURIComponent(data.token));
      run.ws=ws;
      run.timeout=setTimeout(()=>failed(run,c.failure),22000);
      ws.onopen=()=>send(run,{setup:{model:data.model}});
      let received=Promise.resolve();
      ws.onmessage=event=>{received=received.then(()=>packet(run,event.data)).catch(()=>failed(run,c.failure+' '+c.saved));};
      ws.onerror=()=>{if(current===run)notice(c.checking);};
      ws.onclose=event=>{
        if(current!==run)return;
        const canResume=run.ready&&handle&&automaticRetries<1&&[1000,1001,1006,1011,1012].includes(event.code);
        failed(run,closeText(event));
        if(canResume){automaticRetries++;begin(true);}
        else if(!run.ready)handle='';
      };
    }catch(error){if(current===run)failed(run,error?.message==='Failed to fetch'?c.failure+' '+c.saved:error.message);}
  }
  inputForm.onsubmit=event=>{
    event.preventDefault();const q=el('question'),text=q.value.trim(),run=current;
    if(!run?.ready || !text)return;
    if(send(run,{realtimeInput:{text}})){
      run.heard=text;run.heardAt=performance.now();run.newInput=true;el('heard').textContent=c.you+' · '+text;q.value='';
    }
  };
  el('language').onchange=()=>{
    const value=el('language').value;
    if(!coachLanguages.some(({code})=>code===value))return;
    replyLanguage=value;
    Promise.resolve(onReplyLanguage?.(value)).catch(()=>{});
    if(current?.ready)send(current,{realtimeInput:{text:value==='auto'?
      'From now on match the language I speak in each turn. Confirm briefly.':
      'From now on speak to me in '+languageNames.of(value)+'. Confirm briefly in that language.'}});
  };
  dialog.addEventListener('click',e=>{
    const b=e.target.closest('button[data-live]');if(!b)return;
    const a=b.dataset.live;
    if(a==='replay')replay();
    else if(a==='speaker'){if(sound?.completed&&audio.state!=='running')playNative();unlock();}
    else if(a==='text'||a==='photo')end(a);
    else if(a==='close'||a==='end')end();else if(a==='start')begin();else if(a==='camera'||a==='microphone')toggle(a);
  });
  dialog.addEventListener('cancel',e=>{e.preventDefault();end();});dialog.addEventListener('close',end);
  signal?.addEventListener('abort',end,{once:true});window.addEventListener('pagehide',end,{once:true});
  refreshStep();state('Offline');dialog.showModal();dialog.querySelector('#klv-title').focus({preventScroll:true});return finished;
}
