/* The microphone's samples, off the main thread (dictation.js).

   Runs in the audio thread. Collects 4096 samples at a time (about a tenth
   of a second) and hands each block over, with its loudest sample, so the
   page can measure the voice and keep the audio for the WAV file. Replaces
   ScriptProcessorNode, which browsers have deprecated. */
class DictationCapture extends AudioWorkletProcessor {
  constructor() {
    super();
    this.buf = new Float32Array(4096);
    this.n = 0;
    this.peak = 0;
    this.port.onmessage = ev => { if (ev.data === "flush") this.flush(); };
  }

  flush() {
    if (!this.n) return;
    const out = this.buf.slice(0, this.n);
    this.port.postMessage({ samples: out, peak: this.peak }, [out.buffer]);
    this.n = 0;
    this.peak = 0;
  }

  process(inputs) {
    const ch = inputs[0] && inputs[0][0];
    if (ch) {
      for (let i = 0; i < ch.length; i++) {
        const s = ch[i];
        const a = s < 0 ? -s : s;
        if (a > this.peak) this.peak = a;
        this.buf[this.n++] = s;
        if (this.n === this.buf.length) this.flush();
      }
    }
    return true;
  }
}

registerProcessor("dictation-capture", DictationCapture);
