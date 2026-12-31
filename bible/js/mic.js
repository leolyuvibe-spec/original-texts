// Runs in the audio thread: turns the microphone into 16-bit samples at the rate the service wants, about 25 pieces a second.
registerProcessor('mic', class extends AudioWorkletProcessor {
  constructor(o) { super(); this.step = sampleRate / o.processorOptions.rate; this.at = 0; this.sum = 0; this.n = 0; this.out = new Int16Array(Math.round(o.processorOptions.rate / 25)); this.i = 0; }
  process([[x]]) {
    if (x) for (const v of x) {  // each new sample is the mean of the old ones it covers
      this.sum += v; this.n++; if (++this.at < this.step) continue; this.at -= this.step;
      const s = Math.max(-1, Math.min(1, this.sum / this.n)); this.sum = this.n = 0; this.out[this.i++] = s < 0 ? s * 32768 : s * 32767;
      if (this.i === this.out.length) { this.port.postMessage(this.out.slice()); this.i = 0; }
    }
    return true;
  }
});
