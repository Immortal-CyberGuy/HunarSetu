const ARCHIVE_RATE = 22050;
// The serverless host accepts 4.5 MB per request. At 16 kHz mono, two minutes fit.
export const MAX_SECONDS = globalThis.document?.documentElement?.dataset?.recordingLimit === '120' ? 120 : 180;
export const MAX_FILE_BYTES = 24 * 1024 * 1024;

export function waveClip(samples, rate, start = 0, end = samples.length / rate) {
  const from = Math.max(0, Math.round(start * rate));
  const to = Math.min(samples.length, Math.round(end * rate));
  if (from >= to) throw new RangeError('Empty audio selection.');
  const frames = to - from;
  const bytes = new ArrayBuffer(44 + frames * 2);
  const view = new DataView(bytes);
  function tag(at, value) {
    for (let i = 0; i < value.length; i++) view.setUint8(at + i, value.charCodeAt(i));
  }
  tag(0, 'RIFF'); view.setUint32(4, bytes.byteLength - 8, true); tag(8, 'WAVE');
  tag(12, 'fmt '); view.setUint32(16, 16, true); view.setUint16(20, 1, true);
  view.setUint16(22, 1, true); view.setUint32(24, rate, true); view.setUint32(28, rate * 2, true);
  view.setUint16(32, 2, true); view.setUint16(34, 16, true);
  tag(36, 'data'); view.setUint32(40, frames * 2, true);
  for (let i = 0; i < frames; i++) {
    const level = Math.max(-1, Math.min(1, samples[from + i]));
    view.setInt16(44 + i * 2, Math.round(level * (level < 0 ? 32768 : 32767)), true);
  }
  return new Blob([bytes], {type:'audio/wav'});
}

export async function readLessonAudio(file) {
  if (!file?.size || file.size > MAX_FILE_BYTES) throw new Error('size');
  const Context = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  if (!Context) throw new Error('unsupported');
  const context = new Context(1, 1, ARCHIVE_RATE);
  let decoded;
  try { decoded = await context.decodeAudioData(await file.arrayBuffer()); }
  catch { throw new Error('decode'); }
  if (decoded.duration < 0.3 || decoded.duration > MAX_SECONDS + 0.05) throw new Error('duration');
  // Browser decoding resamples to the context rate. A mono mix keeps even a full three-minute
  // instruction under the 8 MiB per-clip transfer limit, with ample range for speech.
  const samples = new Float32Array(Math.min(decoded.length, MAX_SECONDS * ARCHIVE_RATE));
  for (let ch = 0; ch < decoded.numberOfChannels; ch++) {
    const input = decoded.getChannelData(ch);
    for (let i = 0; i < samples.length; i++) samples[i] += input[i] / decoded.numberOfChannels;
  }
  const duration = samples.length / ARCHIVE_RATE;
  const analysis = new Context(1, Math.round(duration * 16000), 16000);
  const mono = analysis.createBuffer(1, samples.length, ARCHIVE_RATE);
  mono.copyToChannel(samples, 0);
  const source = analysis.createBufferSource();
  source.buffer = mono;
  source.connect(analysis.destination); source.start();
  const rendered = await analysis.startRendering();
  return {duration, samples, rate:ARCHIVE_RATE, request:waveClip(rendered.getChannelData(0), 16000)};
}

export function reviewSegments(draft, duration) {
  if (!Array.isArray(draft?.segments) || draft.segments.length < 1 || draft.segments.length > 6
      || !Number.isFinite(draft.duration) || Math.abs(draft.duration - duration) > 0.1) throw new Error('response');
  let previousEnd = 0;
  return draft.segments.map((item, i) => {
    const end = i === draft.segments.length - 1 ? duration : item.end;
    if (!Number.isFinite(item.start) || !Number.isFinite(item.end) || Math.abs(previousEnd - item.start) > 0.03
        || end <= previousEnd || end > duration || Math.abs(end - item.end) > 0.1) throw new Error('response');
    const start = previousEnd;
    previousEnd = end;
    return {start, end, transcript:String(item.transcript || '').slice(0, 1200)};
  });
}
