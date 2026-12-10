/* AI evaluation - optional; the student chooses on the consent screen.

   scoring.js counts keywords; it does not understand meaning. So an answer like
   "I like cricket and my favourite food is pizza with speed and feed tool" still
   scores well - the words really are there, the understanding is not. Telling
   those two apart needs a model that reads for meaning.

   Four rules, never to be broken:

   1. The app is offline first. JUDGE_URL empty, no internet, the student chose
      "this phone only", or the model does not answer - in every one of those
      cases the offline result from scoring.js is used and the app works
      completely. This file never throws; on failure it returns null.

   2. Answer text - and, with dictation on, the recording of it - does not leave
      the phone until the student has read the consent screen (app.js) and
      chosen AI marking. The choice is theirs to change in Profile at any time.
      This is separate from the scores sent to the institute (access.js), which
      never carry an answer.

   3. No identity is sent. The question, the answer text and the language, and
      nothing else. No name, no email, no user id. The model does not need to know
      who is speaking. Only the fields in payload() below are sent.

   4. The API key never reaches the phone. The phone talks only to our Worker; the
      key lives in the Worker's env. See backend/worker/README.md.
*/
"use strict";

/* The Cloudflare Worker address. Leave it empty and the whole feature does not
   appear; the app stays the offline app it was before.
   Example: "https://interview-judge.<your-name>.workers.dev"  (no trailing slash) */
const JUDGE_URL = "https://interview-judge.msa-vtc.workers.dev";

const Judge = (function () {

  const TIMEOUT_MS = 25000;              // no reply within this time -> use the offline score
  const MAX_ANSWER = 4000;               // do not send text longer than this
  /* v3: v2 holds marks for the self-introduction and "About Me" questions made
     while those two demanded English in every language, so in Gujarati or Hindi
     its advice tells the student to answer in English - and the same answer
     would replay it from here. (v2 itself replaced v1 for the same reason, when
     no question sent the flag at all.) Start again, and drop the old caches
     rather than leave them filling the phone's storage. */
  const CACHE_KEY = "interview_judge_cache_v3";
  const CACHE_MAX = 150;                 // keep this many results, then drop the oldest
  try {
    ["interview_judge_cache_v1", "interview_judge_cache_v2"].forEach(k => localStorage.removeItem(k));
  } catch (e) {}

  const CRIT_KEYS = ["communication", "sentences", "thought", "speechGrammar", "accuracy", "coherence"];

  /* ---------------- Is it on? ---------------- */

  function enabled() { return !!JUDGE_URL; }

  /* Has the student said yes? No by default. */
  function consented() { return !!(state && state.settings && state.settings.ai); }

  /* With no internet there is no point asking the model - the student waits
     25 seconds and ends up with the offline score anyway. Go offline at once. */
  function online() { return typeof navigator === "undefined" || navigator.onLine !== false; }

  /* The Worker said "AI busy": the free AI quota is used up for now. Stop
     asking until the time it gave - answers are marked on the phone at once
     meanwhile, and voice goes through the phone's own speech recognition
     (app.js), instead of every student waiting on a call that cannot work. */
  const BUSY_KEY = "interview_ai_busy_until";
  function busy() {
    try { return Date.now() < Number(localStorage.getItem(BUSY_KEY) || 0); } catch (e) { return false; }
  }
  function setBusy(seconds, upTo) {
    const s = Math.min(Math.max(Number(seconds) || 60, 30), upTo || 6 * 3600);
    try { localStorage.setItem(BUSY_KEY, String(Date.now() + s * 1000)); } catch (e) {}
    if (typeof onBusy === "function") { try { onBusy(); } catch (e) {} }
  }
  function noteBusy(res) {
    if (!res || res.status !== 429) return;
    res.clone().json().then(j => {
      if (j && j.error === "ai_busy") setBusy(j.retry_after);
      /* This student's AI answers for today are used up: stop asking until
         midnight in India, when the Worker's count starts again. Retrying
         before then cannot work, and each try still counted against them. */
      if (j && j.error === "daily_limit") {
        const ist = new Date(Date.now() + 5.5 * 3600000);
        const left = 86400 - (ist.getUTCHours() * 3600 + ist.getUTCMinutes() * 60 + ist.getUTCSeconds());
        setBusy(left, 86400);
      }
    }).catch(() => {});
  }
  let onBusy = null;
  function setOnBusy(fn) { onBusy = fn; }

  function active() { return enabled() && consented() && online() && !busy(); }

  function setConsent(on) {
    state.settings.ai = !!on;
    if (!on) clearCache();               // saying no also drops the cached results
    save();
  }

  /* ---------------- Cached results ----------------
     The question bank is small and the free tier is tight, so the model is not
     asked twice for the same question-and-answer pair. Stays on this phone only. */

  function readCache() {
    try { return JSON.parse(localStorage.getItem(CACHE_KEY)) || {}; } catch (e) { return {}; }
  }

  function writeCache(c) {
    try { localStorage.setItem(CACHE_KEY, JSON.stringify(c)); } catch (e) {}
  }

  function clearCache() { try { localStorage.removeItem(CACHE_KEY); } catch (e) {} }

  /* Make text comparable - lower case, no punctuation, no extra spaces */
  function norm(s) {
    return String(s || "").toLowerCase().replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ").trim();
  }

  /* A short key - using the whole text as the key would fill up storage */
  function hash(s) {
    let h = 5381;
    for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
    return (h >>> 0).toString(36);
  }

  function cacheKey(question, answer, lang) {
    const qid = question && question.id != null ? String(question.id) : "";
    return qid + "." + lang + "." + hash(norm(answer));
  }

  function cacheGet(k) {
    const c = readCache();
    return c[k] ? c[k].r : null;
  }

  function cacheSet(k, r) {
    const c = readCache();
    c[k] = { at: Date.now(), r: r };
    const keys = Object.keys(c);
    if (keys.length > CACHE_MAX) {
      keys.sort((a, b) => (c[a].at || 0) - (c[b].at || 0))
          .slice(0, keys.length - CACHE_MAX)
          .forEach(k2 => { delete c[k2]; });
    }
    writeCache(c);
  }

  /* ---------------- What is sent to the model ----------------
     No identity goes with it - see rule 3. */

  /* Same Worker, different path: /answer takes audio and returns the transcript
     with the marks. */
  function audioUrl() { return JUDGE_URL.replace(/\/+$/, "") + "/answer"; }

  const AUDIO_TIMEOUT_MS = 45000;   // a recording has to upload first, so longer

  function payload_(answer, question, mode, lang, needsEnglish) {
    const kw = Array.isArray(question.kw)
      ? question.kw.map(g => (Array.isArray(g) ? g[0] : String(g))).filter(Boolean)
      : [];
    const must = Array.isArray(question.must)
      ? question.must.map(m => (m && m.gu) || "").filter(Boolean)
      : [];
    return {
      question: String(question.q || ""),
      answer: String(answer || "").slice(0, MAX_ANSWER),
      modelAnswer: String(question.en || ""),
      keyPoints: kw,
      mustPoints: must,
      mode: mode === "technical" ? "technical" : "interview",
      lang: lang === "gu" || lang === "hi" ? lang : "en",
      /* Whether this question has to be answered in English. The Worker treats a
         missing value as true, so leaving it out tells the model to demand English -
         which is exactly what a Gujarati or Hindi student must never be told. */
      needsEnglish: !!needsEnglish
    };
  }

  /* ---------------- Making the model's reply trustworthy ----------------
     The model can return text in any shape, so every field is checked; anything
     malformed is dropped and the offline score is left in its place. */

  function num(v) {
    const n = typeof v === "number" ? v : parseFloat(v);
    if (!isFinite(n)) return null;
    return Math.max(1, Math.min(10, Math.round(n * 10) / 10));
  }

  function str(v, max) {
    if (typeof v !== "string") return "";
    const s = v.replace(/\s+/g, " ").trim();
    return s.length > (max || 400) ? s.slice(0, max || 400) : s;
  }

  function clean(raw) {
    if (!raw || typeof raw !== "object") return null;

    const scores = {};
    if (raw.scores && typeof raw.scores === "object") {
      CRIT_KEYS.forEach(k => {
        const n = num(raw.scores[k]);
        if (n !== null) scores[k] = n;
      });
    }
    // If all six criteria did not arrive, use none of them - a half merge is wrong
    const haveAll = CRIT_KEYS.every(k => scores[k] != null);

    const out = {
      scores: haveAll ? scores : null,
      overall: num(raw.overall),
      advice: str(raw.advice, 600),
      classification: str(raw.classification, 40),
      missed: Array.isArray(raw.missed) ? raw.missed.map(m => str(m, 120)).filter(Boolean).slice(0, 6) : []
    };

    if (!out.scores && out.overall === null && !out.advice) return null;
    return out;
  }

  /* ---------------- Merging with the offline result ----------------
     The offline result is always the base - every field in it is sound. Only what
     the model got right is layered on top. So even a half-formed model reply
     leaves nothing missing on screen. */

  function merge(offline, judged) {
    // Trust nothing: sanitise whatever arrives. evaluate() already hands over
    // sanitised data, but merge can be called from outside too - and a raw reply
    // there used to leave overall as undefined. Sanitising twice changes nothing.
    judged = clean(judged);
    if (!judged) return offline;

    const r = Object.assign({}, offline);
    r.scores = Object.assign({}, offline.scores);
    r.notes = Object.assign({}, offline.notes);

    if (judged.scores) {
      CRIT_KEYS.forEach(k => { r.scores[k] = judged.scores[k]; });
      // The notes describe the scores, so they follow the AI's (scoring.js)
      if (offline.noteCtx && typeof notesFor === "function") r.notes = notesFor(r.scores, offline.noteCtx);
      // Find the weakest criterion again, using the new scores
      let weakest = CRIT_KEYS[0];
      CRIT_KEYS.forEach(k => { if (r.scores[k] < r.scores[weakest]) weakest = k; });
      r.weakest = weakest;
    }

    if (judged.overall !== null) r.overall = judged.overall;
    if (judged.advice) r.advice = judged.advice;

    /* The safety gate stays offline. If a mandatory point was missed, the score
       is capped at 6 whatever the model says - missing these costs you the job in
       industry, and that rule is not being handed to a model. */
    if (offline.missingMust && offline.missingMust.length && r.overall > 6) r.overall = 6;

    r.byAi = true;
    return r;
  }

  /* ---------------- Marking a recording ----------------
     One call that both transcribes and marks. Asking separately meant two
     round trips - about twenty-five seconds of a student watching a blank
     screen - and reading the recording is the same work either way.

     Resolves {text, ...marks} or null. Never rejects; the caller falls back to
     a transcript-only call, so a failure costs time rather than the answer. */

  function fromAudio(payload, question, mode, lang, needsEnglish) {
    if (!active() || !payload) return Promise.resolve(null);

    const meta = payload_(null, question, mode, lang, needsEnglish);
    delete meta.answer;                     // there is no text yet; that is the point

    // The recording goes up as a file, Opus or WAV (dictation.js send)
    return Dictation.send(audioUrl(), meta, payload, AUDIO_TIMEOUT_MS)
      .then(res => { if (!res) return null; noteBusy(res); return workerSeen(res) && res.ok ? res.json() : null; })
      .then(raw => {
        const text = raw && typeof raw.text === "string" ? raw.text.replace(/\s+/g, " ").trim() : "";
        /* Written down but not marked - the marking models are busy. The
           words still count: the app marks them itself (unmarked). */
        if (raw && raw.unmarked) {
          if (raw.busy_for) setBusy(raw.busy_for);
          return text ? { text: text, unmarked: true } : null;
        }
        const r = clean(raw);
        if (!r) return null;
        r.text = text;
        return r;
      })
      .catch(() => null);
  }

  /* ---------------- The main job ----------------
     Always returns a Promise and never rejects. On failure, null. */

  function evaluate(answer, question, mode, lang, needsEnglish) {
    if (!active() || !answer || !question) return Promise.resolve(null);

    const key = cacheKey(question, answer, lang);
    const hit = cacheGet(key);
    if (hit) return Promise.resolve(hit);

    let ctrl = null, timer = null;
    try { ctrl = new AbortController(); } catch (e) { ctrl = null; }

    const opts = {
      method: "POST",
      headers: workerHeaders(),
      body: JSON.stringify(payload_(answer, question, mode, lang, needsEnglish))
    };
    if (ctrl) opts.signal = ctrl.signal;
    if (ctrl) timer = setTimeout(() => { try { ctrl.abort(); } catch (e) {} }, TIMEOUT_MS);

    return fetch(JUDGE_URL, opts)
      .then(res => { noteBusy(res); return workerSeen(res) && res.ok ? res.json() : null; })
      .then(raw => {
        const r = clean(raw);
        if (r) cacheSet(key, r);
        return r;
      })
      .catch(() => null)
      .then(r => { if (timer) clearTimeout(timer); return r; });
  }

  return { enabled, consented, active, online, busy, noteBusy, setOnBusy, setConsent, evaluate, fromAudio, merge, clearCache };
})();

if (typeof module !== "undefined" && module.exports) module.exports = { Judge };
