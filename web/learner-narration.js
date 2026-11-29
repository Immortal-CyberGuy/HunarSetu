import {readLessonAudio} from './take-audio.js';

export const builtInLesson = id => id === 'sample-v1' || id === 'hi-plain-weave-v1';

async function request(path, body, signal, audio, timeoutMs) {
  signal.throwIfAborted();
  const controller=new AbortController();
  const cancel=()=>controller.abort();
  signal.addEventListener('abort',cancel,{once:true});
  const timer=setTimeout(cancel,timeoutMs);
  try {
    const options={method:'POST',signal:controller.signal,cache:'no-store'};
    if(body){options.headers={'Content-Type':'application/json'};options.body=JSON.stringify(body);}
    const res=await fetch(path,options);
    if(!res.ok){
      let code;
      try{code=(await res.json()).detail?.code;}catch{}
      const error=new Error(typeof code==='string'?code:'voice-service-'+res.status);
      error.status=res.status;
      throw error;
    }
    if(!audio)return await res.json();
    const clip=await res.blob();
    if(!clip.size||clip.size>12*1024*1024||!clip.type.startsWith('audio/'))throw new Error('voice-format');
    return clip;
  }finally{clearTimeout(timer);signal.removeEventListener('abort',cancel);}
}

export function fetchNarration(fields,signal){
  return request('/api/learner/narration',fields,signal,true,65000);
}

export function fetchReplyAudio(token,signal){
  if(typeof token!=='string'||!/^[-\w]{12,160}$/.test(token))throw new Error('voice-ticket');
  return request('/api/learner/speech/'+encodeURIComponent(token),null,signal,true,65000);
}

// Local decoding prepares the recorded step for upload. Only the server interprets or voices it.
export async function fetchCustomStep({language,sourceLanguage,instruction,clip},signal){
  const body={language};
  if(/^[a-z]{2,3}(?:-[a-z0-9]{2,8})*$/i.test(sourceLanguage||''))body.sourceLanguage=sourceLanguage;
  if(instruction?.trim())body.instruction=instruction.trim();
  else {
    let recording=clip?.blob;
    if(!recording && /^\/assets\/(?:sample\/[1-6]|lessons\/hi-plain-weave\/[1-4])\.wav$/.test(clip?.url||'')){
      const res=await fetch(clip.url,{signal});
      if(res.ok)recording=await res.blob();
    }
    if(!recording)throw new Error('missing-instruction');
    const {request:wave}=await readLessonAudio(recording);
    signal.throwIfAborted();
    const bytes=new Uint8Array(await wave.arrayBuffer());
    const pieces=[];
    for(let i=0;i<bytes.length;i+=8192)pieces.push(String.fromCharCode(...bytes.subarray(i,i+8192)));
    body.audio=btoa(pieces.join(''));
  }
  const data=await request('/api/learner/lesson-step',body,signal,false,70000);
  if(typeof data.instruction!=='string'||!data.instruction.trim()||typeof data.translation!=='string'||!data.translation.trim())
    throw new Error('step-translation');
  return data;
}
