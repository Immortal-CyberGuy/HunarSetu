import {MAX_VIDEO_BYTES as MAX_MEDIA_BYTES, validateVideoClip} from './transfer.js';

export class Playback {
  constructor() { this.active = null; this.epoch = 0; }
  stop() {
    this.epoch++;
    if (this.active) this.active();
  }
  async sequence(parts, onStarted) {
    const epoch = this.epoch;
    for (const part of parts) {
      if (epoch !== this.epoch) return false;
      const ok = await this.one(part, onStarted);
      if (!ok) return false;
    }
    return true;
  }
  one(part, onStarted) {
    return new Promise((resolve, reject) => {
      const voice = new Audio();
      const url = part instanceof Blob ? URL.createObjectURL(part) : part;
      let finished = false;
      const finish = (value, error) => {
        if (finished) return;
        finished = true;
        voice.onended = voice.onerror = voice.onplaying = null;
        voice.pause(); voice.removeAttribute('src'); voice.load();
        if (part instanceof Blob) URL.revokeObjectURL(url);
        if (this.active === cancel) this.active = null;
        if (error) reject(error); else resolve(value);
      };
      const cancel = () => finish(false);
      this.active = cancel;
      voice.onended = () => finish(true);
      voice.onerror = () => finish(false, new Error('Unable to play this audio.'));
      let started = false;
      voice.onplaying = () => {
        if (!started) { started = true; onStarted?.(); }
      };
      voice.src = url;
      voice.play().catch(err => finish(false, err));
    });
  }
}

export class VoiceInput {
  constructor({onFinal, onProblem, onMode}) {
    this.onFinal = onFinal; this.onProblem = onProblem; this.onMode = onMode;
    this.stream = null; this.socket = null; this.context = null;
    this.epoch = 0; this.ready = false; this.worklet = null; this.retryTimer = null;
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
      const context = new AudioContext();
      this.context = context;
      await context.audioWorklet.addModule('/worklet.js');
      if (generation !== this.epoch) throw new Error('cancelled');
      const node = new AudioWorkletNode(context,'talim-pcm');
      this.worklet = node;
      const silence = context.createGain(); silence.gain.value = 0;
      const source = context.createMediaStreamSource(stream);
      source.connect(node).connect(silence).connect(context.destination);
      node.port.onmessage = ({data}) => {
        if (this.ready && this.socket?.readyState === WebSocket.OPEN && this.socket.bufferedAmount < 128000)
          this.socket.send(data);
      };
      stream.getAudioTracks().forEach(track => track.addEventListener('ended', () => {
        if (this.stream === stream) { this.stop(); this.onProblem('microphone'); }
      }, {once:true}));
      await context.resume();
    } catch (e) { this.stop(); throw e; }
  }
  pause() {
    this.epoch++;
    this.ready = false;
    clearTimeout(this.retryTimer);
    const old = this.socket; this.socket = null;
    if (old && old.readyState < WebSocket.CLOSING) old.close();
  }
  listen(language) {
    this.pause();
    if (!this.stream || !this.context) return;
    const epoch = this.epoch;
    const scheme = location.protocol === 'https:' ? 'wss:' : 'ws:';
    const socketTag = globalThis.crypto?.randomUUID?.() || String(Date.now())+'-'+Math.random();
    const ws = new WebSocket(scheme+'//'+location.host+'/ws/commands');
    this.socket = ws; this.onMode('connecting');
    const timeout = setTimeout(() => fail('recognizer'), 20000);
    const fail = reason => {
      if (epoch !== this.epoch || this.socket !== ws) return;
      clearTimeout(timeout); this.pause(); this.onProblem(reason);
    };
    ws.onopen = () => {
      if (epoch !== this.epoch) return;
      ws.send(JSON.stringify({type:'start',language}));
    };
    ws.onmessage = event => {
      if (epoch !== this.epoch || this.socket !== ws) return;
      let msg;
      try { msg = JSON.parse(event.data); } catch { fail('recognizer'); return; }
      if (msg.type === 'ready') { clearTimeout(timeout); this.ready = true; this.onMode('listening'); }
      else if (msg.type === 'error') fail('recognizer');
      else if (msg.type === 'final' && typeof msg.text === 'string' && msg.text.trim()) {
        this.onFinal(msg.text, msg.confidence, String(socketTag)+'/'+String(msg.id));
      }
    };
    ws.onerror = () => fail('recognizer');
    ws.onclose = () => { clearTimeout(timeout); fail('recognizer'); };
  }
  stop() {
    this.pause();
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