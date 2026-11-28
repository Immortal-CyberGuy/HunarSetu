// Hold one short, in-memory microphone turn so unclear speech can be checked once.
const MAX_FRAMES = 400; // The worklet sends 20 ms of mono PCM per frame.
export class TurnAudio {
  constructor() { this.reset(); }
  reset() { this.frames=[]; this.cursor=0; }
  push(frame) {
    if (!(frame instanceof ArrayBuffer) || frame.byteLength !== 640) return;
    this.frames[this.cursor]=frame;
    this.cursor=(this.cursor+1)%MAX_FRAMES;
  }
  take() {
    const frames=this.frames.length===MAX_FRAMES
      ? this.frames.slice(this.cursor).concat(this.frames.slice(0,this.cursor)) : this.frames;
    this.reset();
    let first=-1, last=-1, active=0;
    for (let i=0;i<frames.length;i++) {
      const samples=new Int16Array(frames[i]);
      let sum=0;
      for (let j=0;j<samples.length;j+=4) sum+=samples[j]*samples[j];
      if (sum/(samples.length/4)>64*64) {
        if(first===-1)first=i;
        last=i;active++;
      }
    }
    if(active<8) return null;
    const voiced=frames.slice(Math.max(0,first-8),last+9);
    const size=voiced.length*640;
    if(size<11200) return null;
    const header=new ArrayBuffer(44);
    const view=new DataView(header);
    function label(offset,value) {
      for(let i=0;i<value.length;i++) view.setUint8(offset+i,value.charCodeAt(i));
    }
    label(0,'RIFF'); view.setUint32(4,36+size,true); label(8,'WAVE'); label(12,'fmt ');
    view.setUint32(16,16,true); view.setUint16(20,1,true); view.setUint16(22,1,true);
    view.setUint32(24,16000,true); view.setUint32(28,32000,true);
    view.setUint16(32,2,true); view.setUint16(34,16,true); label(36,'data'); view.setUint32(40,size,true);
    return new Blob([header,...voiced],{type:'audio/wav'});
  }
}

export async function secondTranscript(audio,signal) {
  const response=await fetch('/api/practice-recheck',{
    method:'POST',headers:{'Content-Type':'audio/wav'},body:audio,signal
  });
  if(!response.ok) return '';
  const result=await response.json();
  return typeof result.text==='string'?result.text.trim():'';
}
// A second opinion may request an explicit confirmation. It cannot mark or undo work.
export function repairedCommand(action) {
  if(action==='done'||action==='checkNext')return 'checkNext';
  return ['repeat','status','back','demonstration','negative'].includes(action)?action:'unclear';
}
