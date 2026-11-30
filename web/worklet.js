// A 20 ms PCM packet gives the recognizer steady input without retaining raw audio.
class HunarSetuPCM extends AudioWorkletProcessor {
  constructor() {
    super();
    this.packet = new Int16Array(320);
    this.index = 0;
    this.phase = 0;
    this.sum = 0;
    this.samples = 0;
  }
  process(inputs) {
    const channel = inputs[0]?.[0];
    if (!channel) return true;
    for (const raw of channel) {
      this.sum += raw;
      this.samples++;
      this.phase += 16000;
      if (this.phase < sampleRate) continue;
      this.phase -= sampleRate;
      const v = Math.max(-1, Math.min(1, this.sum / this.samples));
      this.packet[this.index++] = Math.round(v * (v < 0 ? 32768 : 32767));
      this.sum = 0; this.samples = 0;
      if (this.index === this.packet.length) {
        this.port.postMessage(this.packet.buffer, [this.packet.buffer]);
        this.packet = new Int16Array(320); this.index = 0;
      }
    }
    return true;
  }
}
registerProcessor('hunarsetu-pcm', HunarSetuPCM);