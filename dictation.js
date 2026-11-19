/* Continuous dictation - one microphone, open from the first word to the button.

   Why this exists at all. Everything else in this app records speech through
   the browser's SpeechRecognition API, and on Android that API is not one
   continuous microphone: the platform ends the recognition session after every
   sentence, plays its own chime, and hands back control a moment later. The app
   reopens it immediately, but the moment in between is real, it is audible, and
   words spoken into it are gone. That behaviour belongs to Android and no
   setting in the Web Speech API turns it off - `continuous = true` is already
   set and ignored. Four rounds of tightening the restart made the gap smaller
   and never made it disappear, because the gap is not ours.

   So this module does not use that API at all. It opens ONE audio stream with
   getUserMedia and holds it for the whole answer. Nothing closes it, nothing
   restarts it, there are no sessions and therefore no gaps and no chimes. The
   student speaks for as long as they like, with whatever pauses they like, and
   the microphone is still the same microphone it was when they started. It is
   released only when they press the button.

   The cost of that: the browser is now only a recorder. Turning the audio into
   text happens on the server, so speech needs internet, and the recording of
   the student's voice leaves the phone to be transcribed. Neither is true of
   the SpeechRecognition path, which is why this is kept behind DICTATION_URL,
   and why app.js (beginListen) only records for a student who chose AI
   marking on the consent screen - everyone else is heard by the phone itself.

   Two recordings of the one stream are kept while the student speaks:

   - the raw samples, from an AudioWorklet (dictation-worklet.js), which tell
     us whether anyone spoke at all and become a 16 kHz WAV file;
   - an Opus recording from MediaRecorder, where the phone has one: a minute
     of speech is about 200 KB instead of the WAV's 1.9 MB, which on a
     student's mobile data is the difference that matters.

   Opus goes up for English and Hindi (OPUS_LANGS), which Groq's Whisper hears
   first and reads in any format. Gujarati goes to Gemini first, whose
   documented formats do not include WebM, so it is sent as WAV. If the
   Worker ever has only Gemini left for an Opus answer and Gemini refuses it,
   it answers 415 needs_wav and the same answer is sent again as WAV - the
   student loses a second, not the answer.

   Sent as multipart form data, the file as it is, never base64.
*/
"use strict";

/* The Cloudflare Worker endpoint that turns audio into text. Empty means the
   whole feature is off and the app keeps using SpeechRecognition exactly as
   before - that is the one line to clear if this ever needs turning off in a
   hurry. See backend/worker/README.md. */
const DICTATION_URL = "https://interview-judge.msa-vtc.workers.dev/transcribe";

const Dictation = (function () {

  const SAMPLE_RATE = 16000;      // what the transcription model wants
  const MAX_SECONDS = 180;        // a hard ceiling, so nothing can record forever
  const TIMEOUT_MS = 40000;       // upload + transcription; longer than judging

  /* Languages whose answer goes up as Opus - see the note above. Add "gu"
     once Gemini is confirmed to read WebM; nothing else needs changing. */
  const OPUS_LANGS = ["en", "hi"];
  const OPUS_TYPE = "audio/webm;codecs=opus";

  /* Asked to transcribe near-silence, the model does not return nothing - it
     invents. Four seconds of a quiet room came back as "I am from", which would
     then be scored as if the student had said it. Prompting against it does not
     hold, so silence is caught here instead: if the recording never carried a
     voice, it is never sent. That is also the only case where we can be certain
     without spending anything to find out.

     The floor is deliberately well above room noise and well below speech; a
     real answer peaks far higher. Raise it if a noisy workshop gets through,
     lower it if quiet students are being told they said nothing. */
  const VOICE_FLOOR = 0.035;      // amplitude, 0..1
  const MIN_VOICED_MS = 400;      // and it has to last, so a cough does not pass

  let stream = null;              // the one open microphone
  let ctx = null;
  let source = null, capture = null, analyser = null, mute = null;
  let recorder = null, opusParts = [], recorderDone = null;
  let chunks = [];                // captured audio, at the context's own rate
  let captured = 0;               // samples kept, for the length ceiling
  let recording = false;
  let peak = 0;                   // loudest sample in the whole recording
  let voicedMs = 0;               // how long it was actually above the floor
  let startedAt = 0;
  let handlers = {};
  let levelTimer = null;
  let opening = 0;                // the start() still waiting for the mic, 0 = none
  let opens = 0;

  function supported() {
    return !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia &&
              (window.AudioContext || window.webkitAudioContext));
  }

  function enabled() { return !!DICTATION_URL && supported(); }
  // Also while the mic is still opening (the permission prompt), so Back or
  // the next question calls abort() and the late mic is let go at once
  function active() { return recording || opening !== 0; }
  function seconds() { return recording ? Math.round((Date.now() - startedAt) / 1000) : 0; }

  function opusSupported() {
    try { return !!(window.MediaRecorder && MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(OPUS_TYPE)); }
    catch (e) { return false; }
  }

  /* ---------------- capture ---------------- */

  /* One block of samples, from the worklet or the ScriptProcessor fallback */
  function takeBlock(block, blockPeak) {
    if (!recording || !ctx) return;
    if (captured / ctx.sampleRate >= MAX_SECONDS) return;      // ceiling reached, ignore the rest
    if (blockPeak > peak) peak = blockPeak;
    if (blockPeak > VOICE_FLOOR) voicedMs += (block.length / ctx.sampleRate) * 1000;
    chunks.push(block);
    captured += block.length;
  }

  /* The worklet where the browser has one (all current Android Chrome); the
     old ScriptProcessor where it does not. Either way the node is wired to a
     silent gain into the speakers, which is what keeps it running without
     playing the student back to themselves. */
  function startCapture() {
    mute = ctx.createGain();
    mute.gain.value = 0;
    mute.connect(ctx.destination);

    const viaWorklet = ctx.audioWorklet && window.AudioWorkletNode
      ? ctx.audioWorklet.addModule("./dictation-worklet.js").then(() => {
          capture = new AudioWorkletNode(ctx, "dictation-capture");
          capture.port.onmessage = ev => takeBlock(ev.data.samples, ev.data.peak);
          return true;
        })
      : Promise.reject(new Error("no worklet"));

    return viaWorklet.catch(() => {
      capture = ctx.createScriptProcessor(4096, 1, 1);
      capture.onaudioprocess = ev => {
        const inBuf = ev.inputBuffer.getChannelData(0);
        let p = 0;
        for (let i = 0; i < inBuf.length; i++) { const a = inBuf[i] < 0 ? -inBuf[i] : inBuf[i]; if (a > p) p = a; }
        takeBlock(new Float32Array(inBuf), p);                 // copy: the buffer is reused
      };
      return true;
    }).then(() => {
      source.connect(capture);
      capture.connect(mute);
    });
  }

  function startOpus() {
    opusParts = [];
    recorderDone = null;
    if (!opusSupported()) return;
    try {
      recorder = new MediaRecorder(stream, { mimeType: OPUS_TYPE, audioBitsPerSecond: 24000 });
      recorderDone = new Promise(resolve => { recorder.onstop = () => resolve(); });
      recorder.ondataavailable = ev => { if (ev.data && ev.data.size) opusParts.push(ev.data); };
      recorder.start();
    } catch (e) {
      recorder = null;
      recorderDone = null;
    }
  }

  /* Open the microphone and keep it open. Resolves true once audio is really
     flowing - the caller uses that to tell the student to start speaking, so it
     must not resolve early. */
  function start(opts) {
    handlers = opts || {};
    if (recording) return Promise.resolve(true);
    if (!enabled()) return Promise.resolve(false);
    const me = opening = ++opens;

    chunks = [];
    captured = 0;
    peak = 0;
    voicedMs = 0;

    return navigator.mediaDevices.getUserMedia({
      audio: {
        channelCount: 1,
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true
      }
    }).then(s => {
      if (opening !== me) {                 // aborted while the mic was opening
        try { s.getTracks().forEach(t => t.stop()); } catch (e) {}
        return false;
      }
      stream = s;
      const AC = window.AudioContext || window.webkitAudioContext;
      ctx = new AC();

      // Some phones hand back a suspended context until something resumes it.
      if (ctx.state === "suspended" && ctx.resume) { try { ctx.resume(); } catch (e) {} }

      source = ctx.createMediaStreamSource(stream);

      /* An analyser drives the level meter. It is the only thing the student
         has to tell them the mic is live, now that there is no interim text. */
      analyser = ctx.createAnalyser();
      analyser.fftSize = 512;
      source.connect(analyser);

      return startCapture().then(() => {
        if (opening !== me) { teardown(); return false; }   // aborted while the worklet loaded
        opening = 0;
        startOpus();
        recording = true;
        startedAt = Date.now();
        startLevelMeter();
        if (handlers.onLive) handlers.onLive();
        return true;
      });
    }).catch(err => {
      if (opening !== me) return false;     // aborted meanwhile: nothing to report
      opening = 0;
      teardown();
      const name = (err && err.name) || "unknown";
      if (handlers.onError) {
        // Map to the same reasons the SpeechRecognition path reports, so the
        // app's existing error messages keep working unchanged.
        handlers.onError(name === "NotAllowedError" || name === "SecurityError"
          ? "not-allowed"
          : name === "NotFoundError" ? "audio-capture" : "start-failed");
      }
      return false;
    });
  }

  function startLevelMeter() {
    stopLevelMeter();
    const buf = new Uint8Array(analyser.frequencyBinCount);
    levelTimer = setInterval(() => {
      if (!recording || !analyser) return;
      analyser.getByteTimeDomainData(buf);
      let p = 0;
      for (let i = 0; i < buf.length; i++) {
        const d = Math.abs(buf[i] - 128);
        if (d > p) p = d;
      }
      if (handlers.onLevel) handlers.onLevel(Math.min(1, p / 64));
      if (handlers.onTick) handlers.onTick(seconds());
    }, 100);
  }

  function stopLevelMeter() { if (levelTimer) { clearInterval(levelTimer); levelTimer = null; } }

  /* Let the microphone go. Kept separate from stop() because aborting must
     release the hardware without spending anything on transcription. */
  function teardown() {
    recording = false;
    opening = 0;
    stopLevelMeter();
    try { if (recorder && recorder.state !== "inactive") recorder.stop(); } catch (e) {}
    recorder = null;
    try {
      if (capture) {
        if (capture.port) capture.port.onmessage = null;
        if ("onaudioprocess" in capture) capture.onaudioprocess = null;
        capture.disconnect();
      }
    } catch (e) {}
    try { if (source) source.disconnect(); } catch (e) {}
    try { if (analyser) analyser.disconnect(); } catch (e) {}
    try { if (mute) mute.disconnect(); } catch (e) {}
    try { if (stream) stream.getTracks().forEach(t => t.stop()); } catch (e) {}
    try { if (ctx && ctx.close) ctx.close(); } catch (e) {}
    capture = source = analyser = mute = stream = ctx = null;
  }

  /* Throw the answer away and release the mic. Nothing is uploaded. */
  function abort() {
    chunks = [];
    captured = 0;
    peak = 0;
    voicedMs = 0;
    opusParts = [];
    teardown();
  }

  /* Did anyone actually speak? Kept separate and pure so it can be tested. */
  function hasSpeech(peakSeen, msVoiced) {
    return peakSeen >= VOICE_FLOOR && msVoiced >= MIN_VOICED_MS;
  }

  /* ---------------- audio -> WAV ---------------- */

  function flatten(list, total) {
    const out = new Float32Array(total);
    let at = 0;
    for (let i = 0; i < list.length; i++) { out.set(list[i], at); at += list[i].length; }
    return out;
  }

  /* Average down to SAMPLE_RATE. Averaging rather than picking every Nth sample
     keeps the aliasing out that would otherwise sound like a lisp to the model. */
  function downsample(data, from, to) {
    if (to >= from) return data;
    const ratio = from / to;
    const out = new Float32Array(Math.floor(data.length / ratio));
    for (let i = 0; i < out.length; i++) {
      const start = Math.floor(i * ratio);
      const end = Math.min(data.length, Math.floor((i + 1) * ratio));
      let sum = 0, n = 0;
      for (let j = start; j < end; j++) { sum += data[j]; n++; }
      out[i] = n ? sum / n : 0;
    }
    return out;
  }

  function toWav(samples, rate) {
    const bytes = samples.length * 2;
    const buf = new ArrayBuffer(44 + bytes);
    const v = new DataView(buf);
    const str = (off, s) => { for (let i = 0; i < s.length; i++) v.setUint8(off + i, s.charCodeAt(i)); };

    str(0, "RIFF");
    v.setUint32(4, 36 + bytes, true);
    str(8, "WAVE");
    str(12, "fmt ");
    v.setUint32(16, 16, true);          // PCM header size
    v.setUint16(20, 1, true);           // PCM
    v.setUint16(22, 1, true);           // mono
    v.setUint32(24, rate, true);
    v.setUint32(28, rate * 2, true);    // byte rate
    v.setUint16(32, 2, true);           // block align
    v.setUint16(34, 16, true);          // bits per sample
    str(36, "data");
    v.setUint32(40, bytes, true);

    let off = 44;
    for (let i = 0; i < samples.length; i++, off += 2) {
      const s = Math.max(-1, Math.min(1, samples[i]));
      v.setInt16(off, s < 0 ? s * 0x8000 : s * 0x7fff, true);
    }
    return buf;
  }

  /* ---------------- stop ---------------- */

  /* Stop recording, release the mic, and resolve with the answer ready to
     send - {wav, opus} as Blobs, opus null where the phone has no recorder -
     or null if nothing was actually said.

     It does not send anything itself. What the recording is for depends on
     whether the student has AI marking on: with it on, one call both
     transcribes and marks (judge.js fromAudio), which is a whole round trip
     less for them to sit through. The caller knows which, this does not. */
  function stop() {
    if (!recording) return Promise.resolve(null);

    const rate = ctx ? ctx.sampleRate : SAMPLE_RATE;
    const flushed = capture && capture.port
      ? new Promise(resolve => {            // the worklet's last part-block
          const port = capture.port;
          const done = () => resolve();
          port.onmessage = ev => { takeBlock(ev.data.samples, ev.data.peak); done(); };
          try { port.postMessage("flush"); } catch (e) { done(); }
          setTimeout(done, 150);
        })
      : Promise.resolve();
    const opusDone = recorder && recorderDone
      ? (() => { try { recorder.stop(); } catch (e) {} return Promise.race([recorderDone, new Promise(r => setTimeout(r, 1500))]); })()
      : Promise.resolve();

    return Promise.all([flushed, opusDone]).then(() => {
      recording = false;
      const audio = flatten(chunks, captured);
      const spoke = hasSpeech(peak, voicedMs);
      const opus = opusParts.length ? new Blob(opusParts, { type: "audio/webm" }) : null;
      chunks = [];
      opusParts = [];
      teardown();

      // Nothing was said: report that honestly rather than paying to be told a
      // story about it. The app shows its "no answer" result, same as ever.
      if (!audio.length || !spoke) return null;

      const wav = new Blob([toWav(downsample(audio, rate, SAMPLE_RATE), SAMPLE_RATE)], { type: "audio/wav" });
      return { wav: wav, opus: opus && opus.size > 1000 ? opus : null };
    });
  }

  /* ---------------- sending ---------------- */

  /* The worker headers without Content-Type: FormData sets its own, with the
     boundary, and a JSON one would break it */
  function uploadHeaders() {
    const h = Object.assign({}, workerHeaders());
    delete h["Content-Type"];
    return h;
  }

  /* A Blob as base64, for the older upload format below */
  function blobBase64(blob) {
    return new Promise(resolve => {
      const r = new FileReader();
      r.onload = () => resolve(String(r.result || "").replace(/^data:[^,]*,/, ""));
      r.onerror = () => resolve("");
      r.readAsDataURL(blob);
    });
  }

  /* Post a recorded answer to url with meta (the question, the language...).
     Resolves the Response, or null on no connection or the time running out.
     Never rejects. Sends Opus where it can (see the note at the top); a 415
     needs_wav sends the same answer again as WAV.

     A Worker older than this file reads only base64 inside JSON, and answers
     the multipart upload with 400 - which reached the student as "nothing was
     heard" (19 Nov 2026, when the live Worker had been deployed without this
     repository's backend/worker). So a 400 sends the same answer once more,
     as WAV in that older format. A current Worker never needs it. */
  function send(url, meta, payload, timeoutMs) {
    const lang = (meta && meta.lang) || "en";
    const useOpus = !!(payload && payload.opus) && OPUS_LANGS.indexOf(lang) >= 0;

    const request = (body, headers) => {
      let ctrl = null, timer = null;
      try { ctrl = new AbortController(); } catch (e) { ctrl = null; }
      const opts = { method: "POST", headers: headers, body: body };
      if (ctrl) {
        opts.signal = ctrl.signal;
        timer = setTimeout(() => { try { ctrl.abort(); } catch (e) {} }, timeoutMs || TIMEOUT_MS);
      }
      return fetch(url, opts)
        .catch(() => null)
        .then(res => { if (timer) clearTimeout(timer); return res; });
    };

    const post = blob => {
      const form = new FormData();
      form.append("meta", JSON.stringify(Object.assign({}, meta, { mimeType: blob.type })));
      form.append("audio", blob, blob.type === "audio/wav" ? "answer.wav" : "answer.webm");
      return request(form, uploadHeaders());
    };

    const postOld = () => blobBase64(payload.wav).then(b64 => b64
      ? request(JSON.stringify(Object.assign({}, meta, { audio: b64, mimeType: "audio/wav" })), workerHeaders())
      : null);

    if (!payload || !payload.wav) return Promise.resolve(null);
    return (useOpus ? post(payload.opus) : post(payload.wav))
      .then(res => res && res.status === 415 && useOpus ? post(payload.wav) : res)
      .then(res => res && res.status === 400 ? postOld() : res);
  }

  /* Transcript only - used when AI marking is off, so there is nothing to mark
     with. Never rejects: on any failure it resolves with "" and the caller
     falls back to whatever it already had. */
  function transcribe(payload, lang) {
    if (!payload) return Promise.resolve("");
    return send(DICTATION_URL, { lang: lang || "en" }, payload, TIMEOUT_MS)
      .then(res => {
        if (!res) return null;
        Judge.noteBusy(res);
        return workerSeen(res) && res.ok ? res.json() : null;
      })
      .then(r => r && typeof r.text === "string" ? r.text.replace(/\s+/g, " ").trim() : "")
      .catch(() => "");
  }

  return {
    enabled, supported, active, start, stop, transcribe, send, abort, seconds,
    MAX_SECONDS, DICTATION_URL, OPUS_LANGS,
    // exposed for tests - a malformed WAV header is rejected by the model with
    // nothing on screen to say why, so it is worth checking byte by byte
    _wav: { toWav, downsample, flatten, hasSpeech, VOICE_FLOOR, MIN_VOICED_MS }
  };
})();

if (typeof module !== "undefined" && module.exports) module.exports = { Dictation };
