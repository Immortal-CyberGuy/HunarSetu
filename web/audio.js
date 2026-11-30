import {MAX_VIDEO_BYTES as MAX_MEDIA_BYTES, validateVideoClip} from './transfer.js';

import {TurnAudio} from './speech-repair.js';
import {UtteranceCapture} from './utterance-capture.js';

// Five milliseconds of silence let a tap authorize the same element that will play the API reply.
const gestureSilence = 'data:audio/wav;base64,UklGRnQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YVAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA==';

export class Playback {
  constructor() {
    this.active = null;
    this.media = null;
    this.gestureMedia = null;
    this.epoch = 0;
  }
  unlock() {
    if (this.active || this.gestureMedia) return;
    const media = this.media || new Audio();
    this.media = media;
    this.gestureMedia = media;
    media.src = gestureSilence;
    const allowRetry = () => {
      if (this.gestureMedia === media && media.src === gestureSilence) this.gestureMedia = null;
    };
    try { media.play().catch(allowRetry); }
    catch { allowRetry(); }
  }
  stop() {
    this.epoch++;
    if (this.active) this.active();
    else if (this.media && this.media.src !== gestureSilence) {
      this.media.removeAttribute('src');
      this.media.load();
      if (this.media !== this.gestureMedia) this.media = null;
    }
  }
  async sequence(parts, onStarted) {
    const epoch = this.epoch;
    for (const part of parts) {
      if (epoch !== this.epoch) return false;
      try {
        if (!await this.one(part,onStarted)) return false;
      } catch (error) {
        if (epoch !== this.epoch) return false;
        if (error.name !== 'PlaybackStartTimeout') throw error;
        // A fresh element can recover a renderer that never began playback.
        // Replaying an instruction after any audible progress would be ambiguous.
        if (!await this.one(part,onStarted)) return false;
      }
    }
    return true;
  }
  one(part, onStarted) {
    if (this.active) this.active();
    return new Promise((resolve, reject) => {
      const media = this.media || new Audio();
      this.media = media;
      const isBlob = part instanceof Blob;
      const url = isBlob ? URL.createObjectURL(part) : part;
      let finished = false, started = false;
      let idleTimer, loadTimer;
      let progressTime = 0, bufferedEnd = -1, readyState = -1;
      const clear = timer => {if (timer !== undefined) clearTimeout(timer);};
      const finish = (value, error) => {
        if (finished) return;
        finished = true;
        clear(idleTimer); clear(loadTimer);
        media.onplaying = media.ontimeupdate = media.onended = media.onerror = null;
        media.onprogress = media.onloadedmetadata = media.oncanplay = null;
        if (!value || isBlob) {
          media.pause(); media.removeAttribute('src'); media.load();
          if (error && this.gestureMedia === media) this.gestureMedia = null;
          if (!value && media !== this.gestureMedia) this.media = null;
        }
        if (isBlob) URL.revokeObjectURL(url);
        if (this.active === cancel) this.active = null;
        if (error) reject(error); else resolve(value);
      };
      const cancel = () => finish(false);
      const startTimedOut = () => {
        const error = new Error('Audio did not start.');
        if (!started && media.currentTime === 0) error.name = 'PlaybackStartTimeout';
        finish(false,error);
      };
      const checkRunning = () => {
        clear(idleTimer);
        progressTime = media.currentTime;
        idleTimer = setTimeout(()=>{
          idleTimer = undefined;
          if (media.ended) finish(true);
          else if (media.currentTime > progressTime) checkRunning();
          else finish(false,new Error('Audio playback stopped responding.'));
        },12000);
      };
      const checkLoading = () => {
        if (started || finished) return;
        const ranges = media.buffered;
        const end = ranges?.length ? ranges.end(ranges.length-1) : 0;
        if (end <= bufferedEnd && media.readyState <= readyState) return;
        bufferedEnd = end; readyState = media.readyState;
        clear(idleTimer);
        idleTimer = setTimeout(()=>{idleTimer=undefined;startTimedOut();},25000);
      };
      this.active = cancel;
      media.onprogress = media.onloadedmetadata = media.oncanplay = checkLoading;
      media.ontimeupdate = () => {if(started && media.currentTime !== progressTime) checkRunning();};
      media.onended = () => { if (started) finish(true); else startTimedOut(); };
      media.onerror = () => finish(false,new Error('Unable to play this audio.'));
      media.onplaying = () => {
        if (started) return;
        started = true;
        clear(loadTimer); loadTimer = undefined;
        checkRunning();
        onStarted?.();
      };
      media.src = url;
      loadTimer = setTimeout(()=>{loadTimer=undefined;startTimedOut();},45000);
      checkLoading();
      media.play().catch(error=>finish(false,error));
    });
  }
}


// The capture graph only feeds PCM to the recognizer. A silent sink lets its
// clock run independently from the speaker used by the lesson's HTMLAudioElement.
export function captureContext(Context=AudioContext){
  if('setSinkId' in Context.prototype){
    try{return new Context({sinkId:{type:'none'}});}
    catch(error){if(!['TypeError','NotAllowedError','NotSupportedError'].includes(error.name))throw error;}
  }
  return new Context();
}

export class VoiceInput {
  constructor({onFinal, onProblem, onMode}) {
    this.turnAudio = new TurnAudio();
    this.utterance = new UtteranceCapture(); this.onUtterance=null;
    this.packetWatch=null;this.receivedPCM=false;
    this.onFinal = onFinal; this.onProblem = onProblem; this.onMode = onMode;
    this.stream = null; this.socket = null; this.context = null;
    this.epoch = 0; this.ready = false; this.worklet = null;
    this.timer = null; this.wantsInput = false; this.canReset = false;
    this.turn = null; this.nextTurn = 0; this.language = null;
  }
  async enable() {
    if (this.stream && this.context) { await this.context.resume(); return; }
    if (!navigator.mediaDevices?.getUserMedia || !window.AudioWorkletNode)
      throw new Error('secure-mic');
    const generation = this.epoch;
    const constraints={audio:{channelCount:1,echoCancellation:true,noiseSuppression:true},video:false};
    let stream;
    for(let attempt=0;attempt<2;attempt++){
      try{stream=await navigator.mediaDevices.getUserMedia(constraints);break;}
      catch(error){
        if(attempt>0 || !['AbortError','NotReadableError'].includes(error.name) || generation!==this.epoch)throw error;
        await new Promise(resolve=>setTimeout(resolve,250));
        if(generation!==this.epoch)throw new Error('cancelled');
      }
    }
    if (generation !== this.epoch) {stream.getTracks().forEach(track=>track.stop()); throw new Error('cancelled');}
    this.stream = stream;
    try {
      const context = captureContext();
      this.context = context;
      await context.audioWorklet.addModule('/worklet.js');
      if (generation !== this.epoch) throw new Error('cancelled');
      const node = new AudioWorkletNode(context,'hunarsetu-pcm');
      this.worklet = node;
      const silence = context.createGain(); silence.gain.value = 0;
      const source = context.createMediaStreamSource(stream);
      source.connect(node).connect(silence).connect(context.destination);
      node.port.onmessage = ({data}) => {
        if(this.onUtterance){
          this.captureUtteranceFrame(data);return;
        }
        if (this.ready && this.socket?.readyState === WebSocket.OPEN && this.socket.bufferedAmount < 128000) {
          this.turnAudio.push(data);
          this.socket.send(data);
        }
      };
      stream.getAudioTracks().forEach(track => track.addEventListener('ended', () => {
        if (this.stream === stream) { this.stop(); this.onProblem('microphone'); }
      }, {once:true}));
      await context.resume();
    } catch (e) {
      // A cancelled worklet can finish loading after another session owns the mic.
      if (this.stream === stream) this.stop();
      throw e;
    }
  }
  disconnect() {
    clearInterval(this.packetWatch);this.packetWatch=null;
    this.onUtterance=null;this.utterance.reset();
    this.turnAudio.reset();
    this.epoch++;
    this.ready = false; this.canReset = false; this.wantsInput = false; this.turn = null;
    clearTimeout(this.timer);
    const old = this.socket;
    this.socket = null;
    if (old && old.readyState < WebSocket.CLOSING) old.close();
  }
  pause() {
    clearInterval(this.packetWatch);this.packetWatch=null;
    this.onUtterance=null;this.utterance.reset();
    this.turnAudio.reset();
    this.ready = false; this.wantsInput = false; this.turn = null;
    clearTimeout(this.timer);
    // Older peers need a fresh connection to isolate consecutive utterances.
    if (!this.canReset) this.disconnect();
  }
  failed(ws) {
    if (this.socket !== ws) return;
    const report = this.wantsInput;
    this.disconnect();
    if (report) this.onProblem('recognizer');
  }
  waitForReply(ws, ms) {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.failed(ws), ms);
  }
  acceptInput() {
    this.turnAudio.reset();
    clearTimeout(this.timer);
    this.ready = true;
    this.onMode('listening');
  }
  captureUtteranceFrame(data) {
    if(!this.onUtterance || !(data instanceof ArrayBuffer) || data.byteLength!==640)return;
    this.receivedPCM=true;
    const result=this.utterance.push(data);
    if(result){
      const notify=this.onUtterance;
      this.onUtterance=null;clearInterval(this.packetWatch);this.packetWatch=null;
      notify(result);
    }
  }
  listenForUtterance(onUtterance) {
    if(!this.stream || !this.context)return;
    this.disconnect();
    this.onUtterance=onUtterance;this.receivedPCM=false;
    this.packetWatch=setInterval(()=>{
      if(this.onUtterance!==onUtterance)return;
      if(!this.receivedPCM){this.disconnect();this.onProblem('input-stalled');return;}
      this.receivedPCM=false;
    },8000);
    this.onMode('listening');
  }
  listen(language) {
    clearInterval(this.packetWatch);this.packetWatch=null;
    this.onUtterance=null;this.utterance.reset();
    if (!this.stream || !this.context) return;
    const existing = this.socket;
    if (this.canReset && existing?.readyState === WebSocket.OPEN && this.language === language) {
      this.ready = false; this.wantsInput = true;
      this.turn = String(++this.nextTurn);
      this.onMode('connecting');
      this.waitForReply(existing, 20000);
      // TCP ordering places the acknowledgement after any old finals in flight.
      try { existing.send(JSON.stringify({type:'reset',turn:this.turn})); }
      catch { this.failed(existing); }
      return;
    }
    this.disconnect();
    this.wantsInput = true; this.language = language;
    const scheme = location.protocol === 'https:' ? 'wss:' : 'ws:';
    const socketTag = globalThis.crypto?.randomUUID?.() || String(Date.now())+'-'+Math.random();
    const ws = new WebSocket(scheme+'//'+location.host+'/ws/commands');
    this.socket = ws;
    this.onMode('connecting');
    const loadingDeadline = Date.now() + 5 * 60 * 1000;
    this.waitForReply(ws, 20000);
    ws.onopen = () => {
      if (this.socket === ws) ws.send(JSON.stringify({type:'start',language,reportLoading:true,turnReset:true}));
    };
    ws.onmessage = event => {
      if (this.socket !== ws) return;
      let msg;
      try { msg = JSON.parse(event.data); } catch { this.failed(ws); return; }
      if (msg.type === 'loading' && this.wantsInput && !this.ready && this.turn === null) {
        this.waitForReply(ws, Math.min(20000, Math.max(0, loadingDeadline - Date.now())));
        this.onMode('loadingModel');
      } else if (msg.type === 'ready' && this.wantsInput && this.turn === null) {
        this.canReset = msg.turnReset === true;
        this.acceptInput();
      } else if (msg.type === 'listening' && this.wantsInput && this.turn !== null && msg.turn === this.turn) {
        this.acceptInput();
      } else if (msg.type === 'error') {
        this.failed(ws);
      } else if (msg.type === 'final' && this.ready && typeof msg.text === 'string' && msg.text.trim()) {
        this.onFinal(msg.text, msg.confidence, String(socketTag)+'/'+String(msg.id), msg.meanConfidence);
      }
    };
    ws.onerror = ws.onclose = () => this.failed(ws);
  }
  stop() {
    this.disconnect();
    this.worklet?.disconnect(); this.worklet = null;
    this.stream?.getTracks().forEach(track=>track.stop()); this.stream = null;
    if (this.context && this.context.state !== 'closed') this.context.close().catch(()=>{});
    this.context = null;
  }
}

export async function microphoneRecorder(kind = 'audio') {
  if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) throw new Error('secure-mic');
  const camera = kind === 'video';
  const stream = await navigator.mediaDevices.getUserMedia({
    audio:true, video:camera ? {facingMode:{ideal:'environment'},width:{ideal:640},height:{ideal:480}} : false
  });
  let recorder;
  try {
    const types = camera ? ['video/webm;codecs=vp8,opus','video/mp4','video/webm'] : ['audio/webm;codecs=opus','audio/mp4','audio/webm'];
    const mime = types.find(type => MediaRecorder.isTypeSupported(type));
    if (camera && !mime) throw new Error('unsupported-video');
    const options = mime ? {mimeType:mime} : {};
    if (camera) options.videoBitsPerSecond = 600000;
    recorder = new MediaRecorder(stream, options);
  } catch(e) { stream.getTracks().forEach(t=>t.stop()); throw e; }
  const chunks = [];
  let bytes = 0;
  let timeout;
  const stop = () => {if (recorder.state !== 'inactive') recorder.stop();};
  const release = () => {clearTimeout(timeout);stream.getTracks().forEach(track=>track.stop());};
  const result = new Promise((resolve,reject)=>{
    recorder.ondataavailable = ({data}) => {
      bytes += data.size;
      if (bytes > MAX_MEDIA_BYTES) {stop();return;}
      if (data.size) chunks.push(data);
    };
    recorder.onerror = () => {release();reject(new Error('recording'));};
    recorder.onstop = () => {
      release();
      const clip = new Blob(chunks,{type:recorder.mimeType || chunks[0]?.type || 'audio/webm'});
      if (bytes > MAX_MEDIA_BYTES) {reject(new DOMException('Recording exceeds 8 MiB.','RecordingLimitError'));return;}
      if (!clip.size) {reject(new Error('empty-recording'));return;}
      try {resolve(camera ? validateVideoClip(clip) : clip);} catch(error) {reject(error);}
    };
  });
  try {
    recorder.start(250);
    if (camera) timeout = setTimeout(stop,60000);
  } catch(e) {release();throw e;}
  return {result,stream,stop,state:()=>recorder.state};
}