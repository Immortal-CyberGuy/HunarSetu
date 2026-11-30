const FORMAT = 'talim-saathi-practice';
const MAX_MEDIA = 8 * 1024 * 1024;
export const MAX_VIDEO_BYTES = MAX_MEDIA;
export const MAX_BUNDLE = 50 * 1024 * 1024;

const samplePath = /^\/assets\/(?:sample\/[1-6]|lessons\/hi-plain-weave\/[1-4]|lessons\/en-paper-dart\/[1-6])\.wav$/;
const audioMime = /^audio\/[a-z0-9.+-]+(?:[; ][a-z0-9;= .,"+_-]+)?$/i;
const videoMime = /^video\/(?:webm|mp4)(?:;\s*codecs\s*=\s*(?:[a-z0-9.,_+-]+|"[a-z0-9.,_+ -]+"))?$/i;

function validateMedia(blob, mimePattern, label) {
  if (!(blob instanceof Blob) || !blob.size || blob.size > MAX_MEDIA) {
    throw new Error(label + ' must be a nonempty recording of at most 8 MiB.');
  }
  if (blob.type.length > 100 || !mimePattern.test(blob.type)) {
    throw new Error('Unsupported ' + label.toLowerCase() + ' format.');
  }
  return blob;
}

export function validateVideoClip(blob) {
  return validateMedia(blob, videoMime, 'Video');
}

function encodedLength(size) {
  return 4 * Math.ceil(size / 3);
}

async function encodeBlob(blob) {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let binary = '';
  for (let i = 0; i < bytes.length; i += 16384) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 16384));
  }
  return btoa(binary);
}

function decodeBlob(data, mime, mimePattern, label) {
  if (typeof data !== 'string' || !data.length || data.length > encodedLength(MAX_MEDIA)
      || typeof mime !== 'string' || mime.length > 100 || !mimePattern.test(mime)) {
    throw new Error('Invalid ' + label.toLowerCase() + ' entry.');
  }
  let binary;
  try { binary = atob(data); }
  catch { throw new Error('Invalid ' + label.toLowerCase() + ' encoding.'); }
  if (!binary.length || binary.length > MAX_MEDIA) throw new Error(label + ' exceeds import limits.');
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < bytes.length; i++) bytes[i] = binary.charCodeAt(i);
  return new Blob([bytes], {type:mime});
}

function validateHeader(lesson) {
  if (!lesson || typeof lesson.title !== 'string' || !lesson.title.trim() || lesson.title.length > 80
      || !Array.isArray(lesson.groups) || lesson.groups.length < 1 || lesson.groups.length > 6) {
    throw new Error('A motif needs a name and 1–6 groups.');
  }
}

async function packGroup(group) {
  const item = {transcript:String(group.transcript ?? '').slice(0, 1200)};
  if (group.blob != null) {
    item.mime = group.blob.type;
    item.audio = await encodeBlob(group.blob);
  } else {
    if (!samplePath.test(group.url || '')) throw new Error('The clip cannot be transferred.');
    item.sample = group.url;
  }
  if (group.video != null) {
    item.video = {mime:group.video.type, data:await encodeBlob(group.video)};
  }
  return item;
}

export async function packLesson(lesson, attempt) {
  validateHeader(lesson);
  let encodedMediaSize = 0;
  let version = 1;
  for (const group of lesson.groups) {
    if (group.blob != null) {
      validateMedia(group.blob, audioMime, 'Audio');
      encodedMediaSize += encodedLength(group.blob.size);
    }
    if (group.video != null) {
      validateVideoClip(group.video);
      encodedMediaSize += encodedLength(group.video.size);
      version = 2;
    }
  }
  if (encodedMediaSize >= MAX_BUNDLE) throw new Error('The lesson package would exceed 50 MiB.');
  const groups = [];
  for (const group of lesson.groups) groups.push(await packGroup(group));
  const payload = {format:FORMAT, version, lesson:{title:lesson.title, language:lesson.language || 'und', groups}};
  if (attempt) {
    const {total,confirmed,completionOrder,selected,lastPlayed,lastPresented,pending,complete} = attempt;
    payload.attempt = {total,confirmed,completionOrder,selected,lastPlayed,lastPresented,pending,complete};
  }
  const file = new Blob([JSON.stringify(payload)], {type:'application/json'});
  if (file.size > MAX_BUNDLE) throw new Error('The lesson package would exceed 50 MiB.');
  return file;
}

function unpackGroup(item, version) {
  if (!item || typeof item.transcript !== 'string' || item.transcript.length > 1200) {
    throw new Error('Invalid group transcript.');
  }
  let group;
  if (Object.hasOwn(item, 'sample')) {
    if (typeof item.sample !== 'string' || !samplePath.test(item.sample) || Object.hasOwn(item, 'audio') || Object.hasOwn(item, 'mime')) {
      throw new Error('Choose one bundled sample or teacher audio recording per group.');
    }
    group = {source:'sample', url:item.sample, transcript:item.transcript};
  } else {
    group = {source:'teacher', transcript:item.transcript, blob:decodeBlob(item.audio, item.mime, audioMime, 'Audio')};
  }
  if (Object.hasOwn(item, 'video')) {
    if (version !== 2 || !item.video) throw new Error('Invalid video entry for this package version.');
    group.video = decodeBlob(item.video.data, item.video.mime, videoMime, 'Video');
  }
  return group;
}

export async function unpackLesson(file) {
  if (!(file instanceof Blob) || !file.size || file.size > MAX_BUNDLE) {
    throw new Error('Choose a nonempty HunarSetu lesson package of at most 50 MiB.');
  }
  const data = JSON.parse(await file.text());
  if (data?.format !== FORMAT || ![1, 2].includes(data.version)) throw new Error('Unknown HunarSetu lesson package format or version.');
  validateHeader(data.lesson);
  const {title, language} = data.lesson;
  const groups = data.lesson.groups.map(item => unpackGroup(item, data.version));
  return {
    lesson:{title, language:(typeof language === 'string' && /^[a-zA-Z-]{2,20}$/.test(language)) ? language : 'und', groups},
    attempt:data.attempt ?? null
  };
}
