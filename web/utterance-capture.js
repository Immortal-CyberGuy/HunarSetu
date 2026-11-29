// The worklet produces 20 ms mono PCM frames at 16 kHz.
const MAX_FRAMES = 750;
const PRE_ROLL = 12;
const END_SILENCE = 38;

export function pcmWav(frames) {
  const bytes = frames.reduce((sum, frame) => sum + frame.byteLength, 0);
  const header = new ArrayBuffer(44);
  const view = new DataView(header);
  const tag = (at, word) => {
    for(let i=0; i<word.length; i++) view.setUint8(at+i, word.charCodeAt(i));
  };
  tag(0,'RIFF'); view.setUint32(4,bytes+36,true); tag(8,'WAVE'); tag(12,'fmt ');
  view.setUint32(16,16,true); view.setUint16(20,1,true); view.setUint16(22,1,true);
  view.setUint32(24,16000,true); view.setUint32(28,32000,true);
  view.setUint16(32,2,true); view.setUint16(34,16,true);
  tag(36,'data'); view.setUint32(40,bytes,true);
  return new Blob([header,...frames],{type:'audio/wav'});
}

export class UtteranceCapture {
  constructor() { this.reset(); }
  reset() {
    this.noise=65;
    this.frames=[]; this.pre=[]; this.active=false;
    this.onset=0; this.voiced=0; this.quiet=0;
  }
  push(frame) {
    if (!(frame instanceof ArrayBuffer) || frame.byteLength!==640) return null;
    const samples = new Int16Array(frame);
    let sum=0;
    for(let i=0; i<samples.length; i+=4) sum+=samples[i]*samples[i];
    const rms = Math.sqrt(sum/(samples.length/4));
    const speech = rms > Math.max(120, this.noise*(this.active?1.9:2.8));
    if (!this.active) {
      if (!speech) this.noise = Math.max(30, this.noise*.94+rms*.06);
      this.pre.push(frame);
      if(this.pre.length>PRE_ROLL)this.pre.shift();
      this.onset = speech ? this.onset+1 : 0;
      if(this.onset<3)return null;
      this.active=true; this.voiced=this.onset; this.frames=this.pre; this.pre=[];
    } else {
      this.frames.push(frame);
      if(speech){this.voiced++;this.quiet=0;}else this.quiet++;
    }
    if(this.quiet>=END_SILENCE){
      // Keep a little trailing room for soft consonants.
      const result=this.voiced>=7 ? {audio:pcmWav(this.frames.slice(0,-(END_SILENCE-8)))} : null;
      this.reset(); return result;
    }
    if(this.frames.length>=MAX_FRAMES){this.reset();return {tooLong:true};}
    return null;
  }
}
