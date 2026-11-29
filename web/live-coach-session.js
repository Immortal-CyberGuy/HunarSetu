import {textIntent} from './learner-coach.js';

const supportedActions = new Set(['done','next','back','repeat','source']);
const normalize = value => String(value || '').normalize('NFKC').toLocaleLowerCase()
  .replace(/[^\p{L}\p{M}\p{N}\s]+/gu,' ').replace(/\s+/g,' ').trim();

export function liveContext(context) {
  const steps = (context.steps || []).slice(0,100).map(s=>String(s).trim().slice(0,1800));
  const sources = (context.sources || []).slice(0,steps.length).map(item=>item ? {
    evidence:String(item.evidence || '').slice(0,900),
    visualCue:String(item.visualCue || '').slice(0,500),
    start:Number.isFinite(item.start) && item.start>=0 && item.start<=86400 ? item.start : null,
  } : null);
  return {lessonId:String(context.lessonId || '').slice(0,140), title:String(context.title || '').slice(0,180),
    steps,sources,selected:context.selected,confirmed:context.confirmed,language:context.language || 'auto'};
}

export function extendCaption(previous, fragment) {
  if(!fragment) return previous;
  if(fragment === previous || fragment.startsWith(previous) && previous) return fragment;
  return (previous+fragment).slice(-4500);
}

export function canApplyAction(args, context, utterance) {
  if(!args || !supportedActions.has(args.action) || !Number.isInteger(args.step) || args.step!==context.selected) return false;
  const heard=normalize(utterance), quoted=normalize(args.learner_words);
  if(!heard || !quoted || quoted.length<2 || !(' '+heard+' ').includes(' '+quoted+' ')) return false;
  if(args.action==='done') {
    // Preserve sentence boundaries: a later correction or question can change the meaning of a quote.
    const interpreted=textIntent(utterance);
    if(/[?？؟]/u.test(utterance)) return false;
    if(heard!==quoted && (interpreted!=='done' || textIntent(args.learner_words)!=='done')) return false;
    if(/^(?:y|yes|yeah|yep|yup|sure|ok|okay|right|correct|affirmative|absolutely|haan|han|ji|हाँ|हां|जी|ठीक|ঠিক|হ্যাঁ|ஆம்|ஆமாம்|ஆமா|సరే|అవును|हो|होय|હા|હાં|ಹೌದು|അതെ|ആം|ਹਾਂ|جی|ہاں)(?:\s+(?:please|जी|ji))?$/u.test(heard)) return false;
    if(['yes','no','negative','checkNext','clarify','checkUndo','undo','next','repeat','pause','status','back','question','explain','translate'].includes(interpreted)) return false;
    if(/(?:\b(?:not|never|maybe|didn't|didn t|haven t|haven't|probably|whether|should|could|am i|did i|is it|if|no)\b|नहीं|नही|शायद|नको|नाही|இல்லை|இன்னும்|இல்ல|లేదు|కాదు|இருக்கா|ಇಲ್ಲ|ಇನ್ನೂ|ഇല്ല|ഇനിയും|নেই|না(?:\s|$)|নয়|હજુ|નથી|ਨਹੀਂ|نہیں|شاید)/u.test(heard)) return false;
  }
  return true;
}

export function closeMessage(event) {
  const reason=String(event?.reason || '');
  if(event?.code===1013 || /quota|resource.exhausted|rate.?limit|too many/i.test(reason))
    return 'Google Live has reached its service limit. Your lesson and written steps are available.';
  if(event?.code===1008 || /denied|permission|unsupported|not found/i.test(reason))
    return 'Google did not authorize this Live session. Check Live model access and quota. Your lesson is saved.';
  return 'The live connection ended. Reconnect to continue from the current step.';
}

export function base64Bytes(bytes) {
  let result='';
  for(let i=0;i<bytes.length;i+=8192) result+=String.fromCharCode(...bytes.subarray(i,i+8192));
  return btoa(result);
}

// Retain only the current and last completed model utterances in this dialog.
const MAX_REPLY_SECONDS = 120;

export class LiveSound {
  constructor(context) {
    this.context=context;
    this.playing=new Set();
    this.next=0;
    this.completed=null;
    this.resetTurn();
  }
  resetTurn() {
    this.turn=[];
    this.turnSeconds=0;
    this.overflow=false;
  }
  schedule(buffer) {
    if(this.context.state!=='running')return false;
    const source=this.context.createBufferSource();
    source.buffer=buffer;
    source.connect(this.context.destination);
    source.onended=()=>{source.disconnect();this.playing.delete(source);};
    this.playing.add(source);
    const start=Math.max(this.context.currentTime+.015,this.next);
    source.start(start);
    this.next=start+buffer.duration;
    return true;
  }
  play(inline) {
    if(!inline?.mimeType?.startsWith('audio/pcm') || !inline.data)return false;
    const raw=atob(inline.data), count=Math.floor(raw.length/2);
    if(!count)return false;
    const rate=Number(/rate=(\d+)/.exec(inline.mimeType)?.[1] || 24000);
    if(rate<8000 || rate>96000)return false;
    const buffer=this.context.createBuffer(1,count,rate), channel=buffer.getChannelData(0);
    const bytes=new Uint8Array(count*2);
    for(let i=0;i<count;i++){
      const lo=raw.charCodeAt(2*i),hi=raw.charCodeAt(2*i+1);
      bytes[2*i]=lo;bytes[2*i+1]=hi;
      const value=lo | hi<<8;
      channel[i]=(value>=32768?value-65536:value)/32768;
    }
    if(this.replaying)this.interrupt();
    this.turnSeconds+=buffer.duration;
    if(this.turnSeconds>MAX_REPLY_SECONDS || (this.turn.length && rate!==this.turn[0].buffer.sampleRate)){
      this.overflow=true;this.turn=[];
    }
    if(!this.overflow)this.turn.push({buffer,bytes});
    this.schedule(buffer);
    return true;
  }
  finish() {
    this.completed=this.turn.length&&!this.overflow?this.turn:null;
    this.resetTurn();
    return Boolean(this.completed);
  }
  wav() {
    if(!this.completed)return null;
    const size=this.completed.reduce((sum,p)=>sum+p.bytes.byteLength,0);
    const head=new DataView(new ArrayBuffer(44));
    const tag=(offset,s)=>{for(let i=0;i<s.length;i++)head.setUint8(offset+i,s.charCodeAt(i));};
    const rate=this.completed[0].buffer.sampleRate;
    tag(0,'RIFF');head.setUint32(4,size+36,true);tag(8,'WAVE');tag(12,'fmt ');
    head.setUint32(16,16,true);head.setUint16(20,1,true);head.setUint16(22,1,true);
    head.setUint32(24,rate,true);head.setUint32(28,rate*2,true);head.setUint16(32,2,true);head.setUint16(34,16,true);
    tag(36,'data');head.setUint32(40,size,true);
    return new Blob([head,...this.completed.map(p=>p.bytes)],{type:'audio/wav'});
  }
  async replay() {
    if(!this.completed)return false;
    const chunks=this.completed;
    if(this.context.state!=='running')await this.context.resume();
    if(this.context.state!=='running' || this.completed!==chunks)return false;
    this.interrupt();
    this.replaying=true;
    for(const {buffer} of chunks)this.schedule(buffer);
    return true;
  }
  interrupt() {
    for(const source of this.playing){try{source.stop();}catch{}}
    this.playing.clear();this.next=0;this.replaying=false;
  }
}
