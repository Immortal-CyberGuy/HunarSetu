import {liveCopy} from './live-coach-copy.js';
import {coachLanguages} from './learner-coach.js';
import {base64Bytes, canApplyAction, closeMessage, extendCaption, liveContext, LiveSound} from './live-coach-session.js';

const socketBase='wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContentConstrained';
const stopTracks=stream=>stream?.getTracks().forEach(track=>track.stop());
const AudioOutput=()=>window.AudioContext||window.webkitAudioContext;
const supported=()=>window.isSecureContext && navigator.mediaDevices?.getUserMedia && AudioOutput() && window.WebSocket;
const languageNames=new Intl.DisplayNames(['en'],{type:'language'});
function captionLanguage(text,preferred,fallback) {
  if(preferred!=='auto')return preferred;
  const scripts=[['Bengali','bn'],['Tamil','ta'],['Telugu','te'],['Gujarati','gu'],['Kannada','kn'],['Malayalam','ml'],['Gurmukhi','pa'],['Arabic','ur']];
  if(/\p{Script=Devanagari}/u.test(text))return fallback==='mr'?'mr':'hi';
  return scripts.find(([script])=>new RegExp('\\p{Script='+script+'}','u').test(text))?.[1] || fallback;
}

function layout(c,lang){
  const dialog=document.createElement('dialog');
  dialog.id='kram-live-dialog';dialog.className='kram-live-dialog';dialog.setAttribute('aria-labelledby','klv-title');
  dialog.innerHTML=`<header><h2 id="klv-title">Live coaching</h2><button type="button" data-live="close" aria-label="Close live coaching">×</button></header>
  <div class="klv-body"><div class="klv-view"><video playsinline muted autoplay aria-label="Your work surface"></video>
    <div class="klv-hud"><span class="klv-state" data-live="connection"><i></i><span>Offline</span></span><span data-live="view-label">Camera off</span></div></div>
    <div class="klv-panel"><div class="klv-step"><small data-live="step-number">Current step</small><p data-live="step"></p></div>
    <div class="klv-speech"><h3>Coach reply</h3><p data-live="answer" aria-live="polite">Ask a question when you’re ready.</p>
    <div class="klv-audio-controls"><button type="button" data-live="replay" disabled></button><button type="button" data-live="speaker" hidden></button></div>
    <audio data-live="native-speaker" controls hidden preload="metadata"></audio>
    <p class="klv-heard" data-live="heard"></p></div></div></div>
    <label class="klv-language"><span data-live="language-label"></span><select data-live="language"></select></label>
    <p class="klv-metadata" data-live="disclosure">Starting shares microphone audio and up to one camera frame per second with Google while this session is active. Camera and microphone can be switched off independently.</p>
    <p class="klv-status" data-live="notice" role="status"></p>
    <form class="klv-input" hidden><input data-live="question" aria-label="Ask the live coach" maxlength="700" placeholder="Or type your question"><button type="submit">Send</button></form>
    <footer class="klv-foot"><div class="klv-row"><button type="button" data-live="microphone" aria-pressed="true">Mic on</button>
    <button type="button" data-live="camera" aria-pressed="true">Camera on</button></div>
    <div class="klv-row"><button type="button" class="klv-primary" data-live="start">Start live coaching</button>
    <button type="button" data-live="end" hidden>End live session</button></div></footer>`;
  dialog.lang=lang;dialog.dir=lang==='ur'?'rtl':'ltr';
  const select=selector=>dialog.querySelector(selector);
  select('#klv-title').textContent=c.title;select('[data-live=close]').ariaLabel=c.close;
  select('video').ariaLabel=c.preview;select('.klv-speech h3').textContent=c.reply;
  select('[data-live=question]').placeholder=c.ask;select('[data-live=question]').ariaLabel=c.ask;
  select('[type=submit]').textContent=c.send;
  select('[data-live=language-label]').textContent=c.replyLanguage;
  select('[data-live=language]').replaceChildren(...coachLanguages.map(({code,label})=>new Option(label,code)));
  select('[data-live=replay]').textContent=c.replay;select('[data-live=speaker]').textContent=c.enableSpeaker;
  for(const [name,word] of Object.entries({start:c.start,end:c.end,answer:c.prompt,disclosure:c.consent})){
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

export function openLiveCoach({getContext,onCommand,onReply,onReplyAudio,onReplyLanguage,signal}){
  if(signal?.aborted || document.getElementById('kram-live-dialog'))return Promise.resolve();
  const initial=getContext(), preference=initial.language;
  let replyLanguage=initial.replyLanguage||preference||'auto';
  const docLang=(document.documentElement.lang||'en').split('-')[0];
  const lang=String(preference&&preference!=='auto'?preference:docLang).split('-')[0];
  const c=liveCopy(lang,docLang);
  const dialog=layout(c,lang), el=name=>dialog.querySelector('[data-live="'+name+'"]');
  const video=dialog.querySelector('video'), inputForm=dialog.querySelector('form');
  const choices={microphone:true,camera:true};
  const canvas=document.createElement('canvas');
  const openControl=document.activeElement;
  let current=null, handle='', closed=false, automaticRetries=0, retryUntil=0, cooldownTimer=0;
  let audio=null,sound=null,lastCaption='',clipUrl='',introduced=false;
  const nativeSpeaker=el('native-speaker');nativeSpeaker.setAttribute('aria-label',c.replay);
  el('language').value=replyLanguage;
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
    el('step-number').textContent=c.step.replace('{x}',view.selected).replace('{n}',view.steps.length);
    el('step').textContent=view.steps[view.selected-1]||'';
  }
  function notice(text){el('notice').textContent=text;}
  function state(label,on=false){
    const badge=el('connection');badge.dataset.on=String(on);badge.lastElementChild.textContent=({Connected:c.online,Offline:c.offline,Connecting:c.connecting,Disconnected:c.disconnected})[label]||label;
    for(const key of Object.keys(choices)){
      const button=el(key);
      button.textContent=c[(key==='camera'?'cam':'mic')+(choices[key]?'On':'Off')];
      button.setAttribute('aria-pressed',String(choices[key]));
    }
    el('view-label').textContent=current?.ready&&video.srcObject?c.cameraLive:c.camOff;
    el('start').hidden=!!current;el('end').hidden=!current;inputForm.hidden=!current?.ready;
  }
  function send(run, packet) {
    if(current!==run || run.ws?.readyState!==WebSocket.OPEN)return false;
    run.ws.send(JSON.stringify(packet));return true;
  }
  function stopMic(run) {
    if(!run)return;
    run.source?.disconnect();run.processor?.disconnect();run.sink?.disconnect();
    if(run.processor)run.processor.port.onmessage=null;
    run.source=null;run.processor=null;run.sink=null;run.chunks=[];stopTracks(run.mic);run.mic=null;
  }
  function stopCamera(run) {
    if(!run)return;
    stopTracks(run.camera);run.camera=null;video.srcObject=null;run.frameAt=0;
  }
  function release(run) {
    if(!run || current!==run)return;
    current=null;lockDevices(false);run.abort.abort();clearTimeout(run.timeout);clearInterval(run.frameTimer);
    run.sound?.interrupt();run.sound?.resetTurn();
    if(audio && !sound?.completed && !closed){
      audio.onstatechange=null;audio.close().catch(()=>{});audio=null;sound=null;
    }
    if(!closed){el('replay').disabled=!sound?.completed;if(lastCaption)el('answer').textContent=lastCaption;}
    stopMic(run);stopCamera(run);
    if(run.ws && run.ws.readyState<2){try{run.ws.close(1000,'Session ended');}catch{}}
  }
  function end(){
    if(closed)return;
    closed=true;clearTimeout(cooldownTimer);if(current)release(current);handle='';
    signal?.removeEventListener('abort',end);window.removeEventListener('pagehide',end);
    setClip(null);
    if(audio){audio.onstatechange=null;if(audio.state!=='closed')audio.close().catch(()=>{});}
    if(dialog.open)dialog.close();dialog.remove();
    if(openControl?.isConnected)openControl.focus({preventScroll:true});
    finish();
  }
  function closeText(evt){
    const text=closeMessage(evt);
    if(text.includes('service limit'))return c.quota;
    if(text.includes('authorize'))return c.access+' '+c.saved;
    return c.failure+' '+c.saved;
  }
  function failed(run,text){
    if(current!==run)return;
    release(run);notice(text);el('start').textContent=c.reconnect;state('Disconnected');
  }
  async function mic(run,stream){
    run.mic=stream;
    for(const track of stream.getAudioTracks())track.addEventListener('ended',()=>{
      if(current!==run || run.mic!==stream)return;
      choices.microphone=false;stopMic(run);send(run,{realtimeInput:{audioStreamEnd:true}});
      state('Connected',true);notice(c.permission);
    },{once:true});
    if(run.audio.state!=='running')await Promise.race([run.audio.resume().catch(outputState),new Promise(resolve=>setTimeout(resolve,800))]);
    if(!run.worklet)run.worklet=run.audio.audioWorklet.addModule('/worklet.js');
    await run.worklet;
    if(current!==run||run.mic!==stream||!choices.microphone){stopTracks(stream);return;}
    run.source=run.audio.createMediaStreamSource(stream);
    run.processor=new AudioWorkletNode(run.audio,'talim-pcm');
    run.sink=run.audio.createGain();run.sink.gain.value=0;
    run.processor.port.onmessage=event=>{
      if(current!==run||!run.ready||run.ws.bufferedAmount>262144)return;
      run.chunks.push(new Uint8Array(event.data));
      if(run.chunks.length<4)return;
      const packet=new Uint8Array(run.chunks.reduce((n,x)=>n+x.length,0));
      let offset=0;for(const chunk of run.chunks){packet.set(chunk,offset);offset+=chunk.length;}run.chunks=[];
      send(run,{realtimeInput:{audio:{mimeType:'audio/pcm;rate=16000',data:base64Bytes(packet)}}});
    };
    run.source.connect(run.processor);run.processor.connect(run.sink);run.sink.connect(run.audio.destination);
  }
  async function camera(run,stream) {
    if(current!==run||!choices.camera){stopTracks(stream);return;}
    run.camera=stream;video.srcObject=stream;
    for(const track of stream.getVideoTracks())track.addEventListener('ended',()=>{
      if(current!==run||run.camera!==stream)return;
      choices.camera=false;stopCamera(run);state('Connected',true);notice(c.permission);
    },{once:true});
    await video.play().catch(()=>{});
    if(current===run)state('Connected',true);
  }
  const cameraSettings={facingMode:{ideal:'environment'},width:{ideal:960},height:{ideal:720},frameRate:{ideal:20,max:30}};
  const micSettings={echoCancellation:true,noiseSuppression:true,autoGainControl:true};
  async function devices(run){
    if(!choices.microphone&&!choices.camera)return;
    let incoming;
    try{
      incoming=await navigator.mediaDevices.getUserMedia({audio:choices.microphone&&micSettings,video:choices.camera&&cameraSettings});
    }catch(error){
      if(current!==run || !choices.microphone || !choices.camera)throw error;
      // A laptop can have a working microphone even when its camera is unavailable.
      const parts=await Promise.allSettled([
        navigator.mediaDevices.getUserMedia({audio:micSettings}),
        navigator.mediaDevices.getUserMedia({video:cameraSettings})
      ]);
      incoming=new MediaStream(parts.flatMap(p=>p.status==='fulfilled'?p.value.getTracks():[]));
      if(current!==run){stopTracks(incoming);return;}
      if(!incoming.getTracks().length)throw error;
      choices.microphone=!!incoming.getAudioTracks().length;choices.camera=!!incoming.getVideoTracks().length;
      notice(c.permission);
    }
    if(current!==run){stopTracks(incoming);return;}
    try{
      if(incoming.getVideoTracks().length){
        const source=new MediaStream(incoming.getVideoTracks());
        if(choices.camera)await camera(run,source);else stopTracks(source);
      }
      if(incoming.getAudioTracks().length){
        const source=new MediaStream(incoming.getAudioTracks());
        if(choices.microphone&&current===run)await mic(run,source);else stopTracks(source);
      }
    }catch(error){stopTracks(incoming);throw error;}
  }
  function lockDevices(value){el('microphone').disabled=value;el('camera').disabled=value;}
  function frame(run){
    if(!run.ready || !run.camera || video.readyState<2 || !video.videoWidth || run.ws.bufferedAmount>196608)return;
    const scale=Math.min(1,720/Math.max(video.videoWidth,video.videoHeight));
    canvas.width=Math.max(1,Math.round(video.videoWidth*scale));canvas.height=Math.max(1,Math.round(video.videoHeight*scale));
    canvas.getContext('2d',{alpha:false}).drawImage(video,0,0,canvas.width,canvas.height);
    const data=canvas.toDataURL('image/jpeg',.65).split(',')[1];
    if(data && send(run,{realtimeInput:{video:{mimeType:'image/jpeg',data}}}))run.frameAt=performance.now();
  }
  async function toggle(key) {
    const run=current;
    choices[key]=!choices[key];
    state(run?.ready?'Connected':run?'Connecting':'Offline',!!run?.ready);
    if(!run?.ready)return;
    const field=key==='camera'?'camera':'mic';
    if(!choices[key]){
      if(key==='camera'){stopCamera(run);}else{stopMic(run);send(run,{realtimeInput:{audioStreamEnd:true}});}
      state('Connected',true);return;
    }
    if(run[field]||run.toggling.has(key))return;
    run.toggling.add(key);el(key).disabled=true;
    try {
      const stream=await navigator.mediaDevices.getUserMedia(key==='camera'?{video:cameraSettings,audio:false}:{audio:micSettings,video:false});
      if(current!==run || !choices[key])stopTracks(stream);
      else if(key==='camera')await camera(run,stream);else await mic(run,stream);
    }catch{choices[key]=false;notice(c.permission);}
    finally{run.toggling.delete(key);el(key).disabled=false;if(current===run)state('Connected',true);}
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
        result={cameraVisible:!!run.camera && age!==null && age<2400,frameAgeMs:age};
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
  async function activateDevices(run){
    lockDevices(true);
    try{await devices(run);}catch{
      if(current!==run)return;
      stopMic(run);stopCamera(run);choices.microphone=false;choices.camera=false;
      notice(c.permission);
    }
    if(current!==run)return;
    lockDevices(false);state('Connected',true);frame(run);
    run.frameTimer=setInterval(()=>frame(run),1050);
  }
  async function packet(run,raw){
    if(current!==run)return;
    let msg;
    try{msg=JSON.parse(raw instanceof Blob?await raw.text():raw);}catch{return;}
    if(current!==run)return;
    if(msg.error){failed(run,closeText({code:msg.error.code===429?1013:1008,reason:msg.error.status}));return;}
    if(msg.setupComplete){
      clearTimeout(run.timeout);run.ready=true;state('Connected',true);notice(c.prompt);
      if(!introduced){
        const lessonLanguage=getContext().lessonLanguage;
        const greetingLanguage=coachLanguages.some(({code})=>code===lessonLanguage && code!=='auto')?lessonLanguage:lang;
        const language=languageNames.of(replyLanguage==='auto'?greetingLanguage:replyLanguage);
        introduced=send(run,{realtimeInput:{text:'Start our session with a single short spoken sentence in '+language+
          ' introducing the current step and inviting a question. Keep my place. For later answers use my selected language, or match my speech in automatic mode.'}});
      }
      outputState();activateDevices(run).catch(()=>{if(current===run)notice(c.permission);});return;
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
    if(!supported()){notice(c.secure);return;}
    if(!auto)automaticRetries=0;
    const run={abort:new AbortController(),ready:false,newInput:true,newAnswer:true,caption:'',heard:'',heardAt:0,frameAt:0,
      chunks:[],answered:new Set(),cancelled:new Set(),toggling:new Set()};
    current=run;state('Connecting');notice(c.connecting+' · Google Live');
    try{
      unlock();run.audio=audio;run.sound=sound;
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
    else if(a==='close'||a==='end')end();else if(a==='start')begin();else if(a==='camera'||a==='microphone')toggle(a);
  });
  dialog.addEventListener('cancel',e=>{e.preventDefault();end();});dialog.addEventListener('close',end);
  signal?.addEventListener('abort',end,{once:true});window.addEventListener('pagehide',end,{once:true});
  refreshStep();state('Offline');dialog.showModal();el('start').focus();return finished;
}
