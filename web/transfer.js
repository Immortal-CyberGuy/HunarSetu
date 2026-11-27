const FORMAT = 'talim-saathi-practice';
const MAX_BLOB = 8 * 1024 * 1024;
export const MAX_BUNDLE = 50 * 1024 * 1024;

function encode(bytes) {
  let binary = '';
  for (let i=0;i<bytes.length;i+=16384) binary += String.fromCharCode(...bytes.subarray(i,i+16384));
  return btoa(binary);
}

function packageGroup(group) {
  const transcript = String(group.transcript ?? '').slice(0,1200);
  if (group.blob instanceof Blob) {
    if (!group.blob.size || group.blob.size>MAX_BLOB) throw new Error('One recording is empty or exceeds 8 MB.');
    if (!/^audio\/[a-z0-9.+-]+(?:[; ].*)?$/i.test(group.blob.type)) throw new Error('The clip does not have a supported audio MIME type.');
    return group.blob.arrayBuffer().then(ab => ({transcript,mime:group.blob.type,audio:encode(new Uint8Array(ab))}));
  }
  if (!/^\/assets\/sample\/[1-6]\.wav$/.test(group.url || '')) throw new Error('The clip cannot be transferred.');
  return {sample:group.url,transcript};
}

export async function packLesson(lesson,attempt) {
  let totalBytes = 0;
  for (const group of lesson.groups) totalBytes += group.blob?.size ?? 0;
  if (totalBytes > (MAX_BUNDLE - 65536)*0.75) throw new Error('The lesson package would exceed 50 MB.');
  const entries = await Promise.all(lesson.groups.map(packageGroup));
  const payload = {format:FORMAT,version:1,lesson:{title:lesson.title,language:lesson.language || 'und',groups:entries}};
  if (attempt) {
    const {total,confirmed,selected,lastPlayed,pending,complete}=attempt;
    payload.attempt={total,confirmed,selected,lastPlayed,pending,complete};
  }
  return new Blob([JSON.stringify(payload)],{type:'application/json'});
}

export async function unpackLesson(file) {
  if (!(file instanceof Blob) || !file.size || file.size>MAX_BUNDLE) throw new Error('Choose a nonempty Talim package under 50 MB.');
  const data = JSON.parse(await file.text());
  if (data?.format!==FORMAT || data.version!==1) throw new Error('Unknown Talim package format or version.');
  const incoming=data.lesson;
  if (!incoming || typeof incoming.title!=='string' || !incoming.title.trim() || incoming.title.length>80
      || !Array.isArray(incoming.groups) || incoming.groups.length<1 || incoming.groups.length>6) throw new Error('The motif must have a name and 1–6 groups.');
  const groups = incoming.groups.map(item => {
    if (!item || typeof item.transcript!=='string' || item.transcript.length>1200) throw new Error('Invalid group transcript.');
    if (typeof item.sample==='string' && /^\/assets\/sample\/[1-6]\.wav$/.test(item.sample)) {
      return {source:'sample',url:item.sample,transcript:item.transcript};
    }
    if (typeof item.audio!=='string' || !item.audio.length || item.audio.length > Math.ceil(MAX_BLOB/3)*4
       || typeof item.mime!=='string' || item.mime.length>100 || !/^audio\/[a-z0-9.+-]+(?:[; ][a-z0-9;= .,+_-]+)?$/i.test(item.mime)) throw new Error('Invalid audio entry.');
    const binary=atob(item.audio);
    if (!binary.length || binary.length>MAX_BLOB) throw new Error('Recording exceeds import limits.');
    return {source:'teacher',transcript:item.transcript,blob:new Blob([Uint8Array.from(binary,c=>c.charCodeAt(0))],{type:item.mime})};
  });
  return {lesson:{title:incoming.title,language:(typeof incoming.language==='string' && /^[a-zA-Z-]{2,20}$/.test(incoming.language)) ? incoming.language : 'und',groups},attempt:data.attempt ?? null};
}
