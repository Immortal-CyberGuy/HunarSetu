// Only the two built-in lessons are eligible for cached prompt-free step narration.
const library=new Set(['sample-v1','hi-plain-weave-v1']);
const memory=new Map();
export async function fetchNarration({kind,lessonId,selected,language,confirmed,lastPlayed,total},signal) {
  if(signal?.aborted || (kind==='instruction'&&!library.has(lessonId)))return null;
  const fields={kind,lessonId,selected,language,confirmed,lastPlayed,total};
  const key=kind==='instruction'?[kind,lessonId,selected,language].join('/') : JSON.stringify(fields);
  if(memory.has(key))return memory.get(key);
  const controller=new AbortController(), abort=()=>controller.abort();
  signal?.addEventListener('abort',abort,{once:true});
  const timeout=setTimeout(abort,30000);
  try{
    const r=await fetch('/api/learner/narration',{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify(fields),signal:controller.signal});
    if(!r.ok)return null;
    const audio=await r.blob();
    if(controller.signal.aborted || !audio.size || audio.size>3*1024*1024 || !audio.type.startsWith('audio/'))return null;
    if(memory.size>=12)memory.delete(memory.keys().next().value);
    memory.set(key,audio);return audio;
  }catch{return null;}
  finally{clearTimeout(timeout);signal?.removeEventListener('abort',abort);}
}
