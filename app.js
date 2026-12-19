/* App logic - screens, course selection, the spoken exchange with the avatar,
   results and progress */
"use strict";

const STORE = "interview_practice_gu_v2";
const OLD_STORE = "interview_practice_gu_v1";
const APP_VERSION = "1.1";
const $ = id => document.getElementById(id);

const esc = s => String(s == null ? "" : s)
  .replace(/[&<>"]/g, m => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[m]));
const colorFor = n => n >= 7.5 ? "var(--good)" : n >= 5 ? "var(--mid)" : "var(--low)";

/* A unique id per answer, so a backup never duplicates one.
   randomUUID exists only on https/localhost, hence the fallback. */
function newCid() {
  try {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
  } catch (e) {}
  return "c" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 10);
}

/* ---------------- Storage ---------------- */

/* hands defaults to off: a mic that opens by itself picks up the student
   sitting next to you in a classroom. ai defaults to on: the offline score only
   counts words, and most students never open the settings at all. */
/* rate 0.75 ("Slow"): the setting's own hint says to keep it on Slow for
   beginners, and every new student is one. Saved settings keep their choice. */
const DEFAULTS = { hands: false, ask: true, speakFb: true, rate: 0.75, silence: 3000, lang: "en", ai: true, dflt2: true, track: "", pmode: "chapter" };

/* The consent screen (scConsent) is shown once, before anything else, and
   says what leaves the phone: the recording of a spoken answer to the AI
   service, the scores to the institute. Raise this number whenever that
   text changes and every phone is shown it again. */
const CONSENT_VERSION = 1;

/* quiz = Chapter Quiz results, apart from the interview history (see quiz.js).
   quizLog = finished chapter quizzes waiting to be sent to the institute (access.js). */
let state = { settings: Object.assign({}, DEFAULTS), courses: {}, quiz: {}, quizTries: {}, quizLog: [], user: null };

function loadState() {
  try {
    const raw = localStorage.getItem(STORE);
    if (raw) {
      const p = JSON.parse(raw);
      if (p && typeof p === "object") {
        state.settings = Object.assign({}, DEFAULTS, p.settings || {});
        /* A previously saved setting overrides the default, so a new default
           would never reach an existing phone. Both features shipped today, so
           nobody has deliberately chosen either - correct them once. */
        if (!p.settings || p.settings.dflt2 !== true) {
          state.settings.hands = false;
          state.settings.ai = true;
          state.settings.dflt2 = true;
        }
        state.courses = p.courses && typeof p.courses === "object" ? p.courses : {};
        state.quiz = p.quiz && typeof p.quiz === "object" ? p.quiz : {};
        // Attempts spent per chapter (quiz.js) - started from zero for everyone
        state.quizTries = p.quizTries && typeof p.quizTries === "object" ? p.quizTries : {};
        // A chapter sitting cut off part way (quiz.js keep) - finished at startup
        if (p.quizRun && typeof p.quizRun === "object") state.quizRun = p.quizRun;
        state.quizLog = Array.isArray(p.quizLog) ? p.quizLog : [];
        // The days practised - the streak (streak.js)
        if (p.streak && typeof p.streak === "object") state.streak = p.streak;
        state.user = (p.user && typeof p.user === "object") ? p.user : null;
        return;
      }
    }
    // Carry over data from the old version (which had only the interview section)
    const old = localStorage.getItem(OLD_STORE);
    if (old) {
      const p = JSON.parse(old);
      if (p && Array.isArray(p.history)) {
        state.courses.interview = {
          history: p.history,
          asked: Array.isArray(p.asked) ? p.asked : []
        };
      }
    }
  } catch (e) {}
}

/* Phone storage holds about 5 MB for the whole app, and every answer's text
   used to be kept for ever: a year of daily practice could fill it, and the
   failed save was swallowed, so new progress was lost without a word.

   Now only the newest KEEP_TEXT interview answers keep their text (the
   history and report rows show it); older ones keep their scores and lose
   the words. If storage is still full, older text goes too, and the student
   is told once. */
const KEEP_TEXT = 200;

function trimAnswerText(keep) {
  const withText = [];
  Object.keys(state.courses).forEach(id => {
    ((state.courses[id] && state.courses[id].history) || []).forEach(e => { if (e.answer) withText.push(e); });
  });
  if (withText.length <= keep) return 0;
  withText.sort((a, b) => (b.ts || 0) - (a.ts || 0));
  withText.slice(keep).forEach(e => { delete e.answer; });
  return withText.length - keep;
}

let storageWarned = false;
function save() {
  const put = () => { localStorage.setItem(STORE, JSON.stringify(state)); return true; };
  try { return put(); } catch (e) {}
  // Full: drop older answer text and the AI's cached replies, and try again
  trimAnswerText(40);
  try { if (typeof Judge !== "undefined") Judge.clearCache(); } catch (e) {}
  try { return put(); } catch (e) {
    if (!storageWarned) {
      storageWarned = true;
      try { toast(t("err.storageFull")); } catch (e2) {}
    }
    return false;
  }
}

function bucket(id) {
  if (!state.courses[id]) state.courses[id] = { history: [], asked: [], pos: 0 };
  const b = state.courses[id];
  if (!Array.isArray(b.history)) b.history = [];
  if (!Array.isArray(b.asked)) b.asked = [];
  if (typeof b.pos !== "number") b.pos = 0;
  return b;
}

/* ---------------- User name ---------------- */

function userName() {
  return (state.user && state.user.name) ? String(state.user.name).trim() : "";
}

/* First word of the name - for greeting them as "Hello Ravi" in the interview */
function firstName() {
  const n = userName();
  return n ? n.split(/\s+/)[0] : "";
}

function setUser(name, via, extra) {
  const clean = String(name || "").replace(/\s+/g, " ").trim().slice(0, 60);
  state.user = clean ? Object.assign({ name: clean, via: via || "typed" }, extra || {}) : null;
  save();
}

function allHistory() {
  let out = [];
  Object.keys(state.courses).forEach(k => { out = out.concat(bucket(k).history); });
  return out;
}

/* ---------------- Current session ---------------- */

let course = null;      // the current course
let current = null;      // the current question
let phase = "idle";      // idle · asking · listening · scoring · feedback
let lastResult = null;
let micWatch = null;     // catches a mic that is on but hearing nothing
let dictationSeed = "";  // text carried over when an answer is resumed

/* ---------------- Question clock ----------------

   Records how long each answer took, so the dashboard can show how much time
   was spent practising. Only real time counts - the clock pauses when the app
   goes to the background or the student switches tabs, otherwise an app left
   open overnight would add hours that never happened. */

let qClock = { start: 0, acc: 0 };

function qClockReset() { qClock = { start: Date.now(), acc: 0 }; }
function qClockPause() {
  if (qClock.start) { qClock.acc += Date.now() - qClock.start; qClock.start = 0; }
}
function qClockResume() { if (!qClock.start) qClock.start = Date.now(); }

/* Seconds spent on this question - at most ten minutes for a single answer */
function qClockSecs() {
  const acc = qClock.acc + (qClock.start ? Date.now() - qClock.start : 0);
  return Math.min(Math.round(acc / 1000), Stats.MAX_SECS);
}

/* ---------------- Home (stats) and practice tabs ---------------- */

/* Redraw both tabs - called when an answer is scored or the language changes */
function renderDash() {
  renderTiles();
  renderStats();
}

function renderStats() {
  const fn = firstName();
  // The name first, above the streak; "Hello" alone if they skipped it
  $("statsHeading").textContent = fn ? t("home.hello", { name: fn }) : t("home.helloAnon");
  Streak.renderCard($("streakCard"));
  Stats.render($("statsBody"), () => show("practice"));
}

/* The student's own course, picked on the welcome screen. Practice then shows
   only the general interview and that course. Empty means every course. */
function trackCourse() {
  const c = getCourse(state.settings.track);
  return c && c.mode === "technical" ? c : null;
}

/* ---------------- Assigned chapters ----------------

   What the instructor gave this student's batch (admin.html -> Assign a
   chapter), from the Worker's /me (access.js assignments). Shown above the
   tiles in both practice modes. A chapter counts as done once it has been
   finished after it was assigned. Tapping one opens it straight away. */

function istDay(ms) { return new Date((ms || Date.now()) + 5.5 * 3600000).toISOString().slice(0, 10); }

function dueLabel(day) {
  try {
    return new Date(day + "T00:00:00").toLocaleDateString(getLang() === "en" ? "en-IN" : getLang() + "-IN",
      { weekday: "short", day: "numeric", month: "short" });
  } catch (e) { return day; }
}

function paintAssignments() {
  const box = $("assignBox");
  if (!box) return;
  const list = Access.enabled() ? Access.assignments().filter(a => getCourse(a.course)) : [];
  if (!list.length) { box.hidden = true; box.innerHTML = ""; return; }
  const today = istDay();
  box.innerHTML = '<h2 class="sec">' + esc(t("assign.title")) + "</h2>" + list.map((a, i) => {
    const c = getCourse(a.course);
    const last = state.quiz && state.quiz[a.course] && state.quiz[a.course][a.chapter];
    const done = !!(last && last.ts >= (a.at || 0));
    /* Both attempts used: it can no longer be sat. Say so rather than show a
       "to do" that only answers with a refusal - and tapping it opens the
       report card instead, when there is one. */
    const spent = Quiz.triesLeft(a.course, a.chapter) <= 0;
    const late = !done && !spent && a.due && a.due < today;
    const status = done ? '<span class="astate done">' + esc(t("assign.done", { p: last.pct })) + "</span>"
      : spent ? '<span class="astate">' + esc(t("quiz.triesNone")) + "</span>"
      : late ? '<span class="astate late">' + esc(t("assign.late")) + "</span>"
      : '<span class="astate">' + esc(t("assign.todo")) + "</span>";
    const name = Quiz.chapterName(a.course, a.chapter) || a.title || a.chapter;
    const when = a.due ? t(late ? "assign.wasDue" : "assign.due", { date: dueLabel(a.due) }) : "";
    const dead = spent && !last;          // nothing to sit and no report to open
    return '<div class="chrow' + (dead ? " spent" : "") + '"><button class="chgo" data-a="' + i + '"' + (dead ? " disabled" : "") + ">" +
      '<span class="no">' + esc(a.no || c.icon) + "</span>" +
      '<span class="tx"><span class="nm">' + esc(name) + "</span>" +
      '<span class="mt">' + esc([tCourse(c, "name"), when].filter(Boolean).join(" · ")) + "</span>" +
      (a.note ? '<span class="anote">' + esc(a.note) + "</span>" : "") + "</span>" +
      status + "</button></div>";
  }).join("");
  box.hidden = false;
  Array.prototype.forEach.call(box.querySelectorAll("[data-a]"), b => {
    b.addEventListener("click", () => {
      const a = list[+b.getAttribute("data-a")];
      if (!a) return;
      const rec = state.quiz && state.quiz[a.course] && state.quiz[a.course][a.chapter];
      if (Quiz.triesLeft(a.course, a.chapter) <= 0 && rec) Quiz.openReport(a.course, a.chapter);
      else startChapterQuiz(a.course, a.chapter);
    });
  });
}

/* The Practice tab is the roadmap (roadmap.js): one category at a time, its
   book's chapters and then its mock interview */
function renderTiles() {
  paintAssignments();
  Roadmap.render();
}

/* The weakest criterion. Pass mode to get the technical course's label. */
function weakestLabel(h, mode) {
  const avgs = CRITERIA.map(c => ({
    label: criterionLabel(c, mode),
    v: h.reduce((a, e) => a + ((e.scores && e.scores[c.key]) || 0), 0) / h.length
  }));
  avgs.sort((a, b) => a.v - b.v);
  return avgs[0].label;
}

/* ---------------- Language ---------------- */

/* The question's coaching text (gu = explanation, tip = hint) in the current
   language.

   Add this to a question and the other language is used:
     i18n: { en: { gu: "...", tip: "..." }, hi: { gu: "...", tip: "..." } }
   Leave it out and the original Gujarati shows - the app does not break. */
function qField(q, field) {
  const lang = getLang();
  if (lang !== "gu" && q.i18n && q.i18n[lang] && q.i18n[lang][field] != null) {
    return q.i18n[lang][field];
  }
  return q[field];
}

/* ---------------- Question language ----------------

   The core rule is unchanged: the student answers in English and the scoring
   runs on English. But a question you cannot understand is a question you
   cannot answer - so if a translation exists in the app's current language, it
   is the one shown and spoken.

   A translation goes on the question like this:
       i18n: { hi: { q: "..." } }
   Without one the English question stays - the app never renders blank. */

/* This question in the current language - English when there is no translation */
function qText(q) {
  if (q && q.quiz) return q.q;            // a book question - quiz.js already picked its language
  const lang = getLang();
  if (lang !== "en" && q && q.i18n && q.i18n[lang] && q.i18n[lang].q) return q.i18n[lang].q;
  return q ? q.q : "";
}

/* Does this question have a translation? (for display - the font changes with the script) */
function qHasTranslation(q) {
  const lang = getLang();
  return lang !== "en" && !!(q && q.i18n && q.i18n[lang] && q.i18n[lang].q);
}

/* "Your answer (in English)" is an instruction, not a label, and on a question
   that never asked for English it is the wrong instruction. */
function paintAnswerLabels() {
  const en = qNeedsEnglish(current);
  const lab = $("ansLabel"), box = $("ans");
  if (lab) lab.textContent = t(en ? "run.answerLabel" : "run.answerLabelFree");
  if (box) box.placeholder = t(en ? "run.typePlaceholder" : "run.typePlaceholderFree");
}

/* Put the question text on screen.
   The .lat class pins the Latin font - it has to come off for a Devanagari or
   Gujarati translation, otherwise the glyphs render broken. */
function paintQuestionText() {
  if (!current) return;
  const el = $("qtext");
  el.textContent = qText(current);
  // The book questions are Gujarati whatever the app's language
  // A book question carries its own language (Gujarati where untranslated)
  const ql = current.quiz ? current.qlang : (qHasTranslation(current) ? getLang() : "en");
  el.classList.toggle("lat", ql === "en");
  el.classList.toggle("guscript", ql === "gu");

  /* The greeting before the first question - now in the current language */
  const g = greetingLine();
  const ge = $("qgreet");
  ge.hidden = !g;
  ge.textContent = g;
  ge.classList.toggle("lat", getLang() === "en");
}

/* Which language to speak the question in.
   Only spoken in another language when a translation exists AND the phone has a
   voice for it. With no voice we speak English - better than silence, and the
   translation stays visible on screen either way. */
function spokenQuestionLang() {
  if (current && current.quiz) return current.qlang;    // see sayQuestion()
  const lang = getLang();
  if (qHasTranslation(current) && Speech.hasVoice(lang)) return lang;
  return "en";
}

/* Does this question have to be answered in English?

   Only in English mode, where English is what the student chose to practise.
   A student who set the app to Gujarati or Hindi did so because their English
   is weak, and is never told to switch - not on the self-introduction either.
   Every question there is asked in their language and marked on what they said,
   in whatever language they said it.

   Everything that tells the student which language to answer in reads this one
   answer: the answer box label, the "Listening..." line, the offline marking,
   and the AI's instructions (sent as needsEnglish, for typed and spoken answers
   alike). Change the rule here and all of them follow. */
function qNeedsEnglish(q) {
  if (q && q.quiz) return false;           // a book quiz checks knowledge, not English
  return getLang() === "en";
}

/* Is this question's explanation untranslated? (then we tell the student) */
function qIsGuOnly(q) {
  const lang = getLang();
  return lang !== "gu" && !(q.i18n && q.i18n[lang] && q.i18n[lang].gu != null);
}

/* The language picker appears twice - first thing on the intro screen, and in
   Profile. Both are painted together. aria-pressed tells a screen reader which
   one is chosen. */
const LANG_PICKERS = ["langSeg0", "langSeg2", "langSeg3", "langSeg4"];

function paintLang() {
  LANG_PICKERS.forEach(id => {
    Array.prototype.forEach.call($(id).children, b => {
      const on = b.getAttribute("data-l") === getLang();
      b.classList.toggle("on", on);
      b.setAttribute("aria-pressed", on ? "true" : "false");
    });
  });
  $("setLangVal").textContent = langDef(getLang()).label;
}

/* Redraw the whole screen when the language changes */
function relocalize() {
  setLang(state.settings.lang);
  applyI18n();
  paintLang();
  renderDash();
  Streak.relocalize();
  Avatar.relocalize();         // Sofia in Gujarati and Hindi, Arjun in English
  if (course) {
    renderBrief();
    paintRunHead();
    paintAiTog();
    /* A language change redraws the question in that language too. A book
       question is fetched again in the new language - but not while its
       answer is being marked, which is waiting on this very question. */
    if (Quiz.on() && current && phase !== "scoring") current = Quiz.current();
    if (current) {
      $("qcat").textContent = catLabel(current);
      paintQuestionText();
      paintAnswerLabels();
      // The four options too, or they stay in the old language beside the new
      // question. Not once one is picked: that would wipe its colour.
      if (Quiz.on() && phase !== "feedback" && phase !== "scoring") paintMcq();
    }
    renderProgress();
    if (lastResult) showResult(lastResult);
    Quiz.relocalize();
    if (!$("scRun").hidden) setPhase(phase === "idle" ? "ready" : phase);
  }
  if (!$("scProfile").hidden) paintSettings();
  if (!$("scConsent").hidden) paintConsent();
  if (!$("scWelcome").hidden) paintTrackSelect();
  if (!$("scAccess").hidden) paintAccChoices();
  Roadmap.relocalize();
  if (!$("scQuizReport").hidden) Quiz.renderReport();
  if (!$("scSummary").hidden) renderSummary();
  if (!$("scNotes").hidden) renderNotes();
  paintBell();
}

/* The category line above the question. A book question's topic is already
   the book's own words - there is no translation table for it. */
function catLabel(q) { return q.quiz ? q.cat : tCat(q.cat); }

/* ---------------- Switching screens ---------------- */

const SC_ID = {
  access: "scAccess", consent: "scConsent",
  splash: "scSplash", welcome: "scWelcome", stats: "scStats", practice: "scPractice",
  brief: "scBrief", run: "scRun", profile: "scProfile", help: "scHelp",
  qreport: "scQuizReport", summary: "scSummary",
  notes: "scNotes"
};
/* The three tabs with the bottom bar - the bar hides on every other screen */
const TABS = ["stats", "practice", "profile"];

let curScreen = "splash";        // which screen is open - used by the back button

function show(which) {
  // Until this phone has an access code, the code screen is the only screen
  if (which !== "access" && !Access.allowed()) which = "access";
  // A student who joined before enrollment was asked gives it once, here
  else if (which !== "access" && accNeedsDetails()) { which = "access"; accMode("details"); }
  // And until the student has seen what leaves the phone, the consent screen
  if (which !== "access" && which !== "consent" && !consentGiven()) which = "consent";
  if (which === "consent") paintConsent();
  Roadmap.closeSheet();       // a sheet never outlives its screen
  Object.keys(SC_ID).forEach(s => { $(SC_ID[s]).hidden = s !== which; });
  curScreen = which;
  armBack();                  // keep the phone's back button inside the app

  const isTab = TABS.indexOf(which) >= 0;
  $("tabbar").hidden = !isTab;
  document.body.classList.toggle("tabs", isTab);
  if (isTab) {
    Array.prototype.forEach.call($("tabbar").querySelectorAll(".tab"), b => {
      const on = b.getAttribute("data-tab") === which;
      b.classList.toggle("on", on);
      // Tells a screen reader which tab is open
      if (on) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current");
    });
  }
  // Leaving the practice screen pauses the question clock
  if (isTab) paintBell();
  if (which === "run") paintAiTog();
  if (which !== "run") qClockPause();
  window.scrollTo(0, 0);
  reloadIfIdle();            // a pending new version is applied here
}

/* Go to a tab - refresh whatever that tab shows */
function goTab(tab) {
  Speech.stopAll();
  if (Dictation.active()) Dictation.abort();
  if (tab === "stats") renderStats();
  if (tab === "practice") renderTiles();
  if (tab === "profile") paintSettings();
  show(tab);
}

/* ---------------- The phone's back button ----------------

   This is a single-page app, so Android's back button used to close it outright
   - even mid-interview. It now behaves like the back button on the screen itself.

   How: we keep one extra entry of our own in history. Back consumes that entry
   and we get popstate - so the browser does not leave the app, and we move up
   one step ourselves. Moving up calls show(), which pushes the entry again, so
   the next back press is caught too.

   The three bottom tabs are root screens - there is nowhere above them. There we
   do not push the entry again and simply say "press again to exit", which gives
   the familiar Android double-press and stops accidental exits. */

/* Where back goes from each inner screen - exactly what that screen's own back
   button does, so the two behave identically. */
const BACK_TO = {
  access:  null,                                                  // nothing behind it
  consent: null,                                                  // a choice has to be made
  splash:  null,                                                  // the very first screen
  welcome: () => { if (state.user) goTab("stats"); else show("splash"); },
  brief:   () => leaveCourse(),      // same as $("btnBriefBack")
  run:     () => leaveCourse(),      // same as $("btnBack")
  help:    () => show("profile"),    // same as $("btnHelpBack")
  qreport: () => Quiz.backToChapters(),  // same as $("btnRepBack")
  summary: () => leaveSummary(),         // same as $("btnSumBack")
  notes:   () => leaveNotes()            // same as $("btnNotesBack")
};

/* Push our entry if history does not already hold one. Never push a second -
   that would make one "back" take several presses. */
function armBack() {
  try {
    if (!(history.state && history.state.appBack)) history.pushState({ appBack: true }, "");
  } catch (e) {}
}

window.addEventListener("popstate", () => {
  // Back while "please wait" is up gives up waiting, and goes back as usual
  if (loaderUp()) hideLoader();
  // The daily streak card is open: back closes it, like its Continue button
  if (Streak.isOpen()) { closeStreak(); return; }
  // The roadmap's sheet is open: back closes it
  if (Roadmap.isSheetOpen()) { Roadmap.closeSheet(); return; }
  const up = BACK_TO[curScreen];
  if (up) { up(); return; }          // up() -> show() -> armBack() pushes it again
  // A root screen - we do not push again, so the next back press exits the app
  toast(t("nav.exitHint"));
});

/* A message that appears briefly at the bottom */
let toastTimer = null;

function toast(msg) {
  const el = $("toast");
  if (!el) return;
  $("toastMsg").textContent = msg;
  el.hidden = false;
  // The slide only animates if the class is added a frame after hidden comes off
  requestAnimationFrame(() => el.classList.add("on"));
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    el.classList.remove("on");
    toastTimer = setTimeout(() => { el.hidden = true; }, 250);
  }, 2200);
}

/* ---------------- Please wait ----------------

   A cover over the screen (#loader) while the next step waits on something
   still coming in. showLoader(key) puts it up with that i18n text the
   moment the option is tapped, and returns a token. Once up it stays at
   least LOADER_MIN_MS, so a wait that turns out to be a blink (a book or a
   language from the phone's cache) shows a short, steady "please wait"
   rather than a flicker.

   The token is also the wait's ticket: a newer showLoader, a hideLoader, or
   the phone's back button (popstate, below) makes it stale, and loaderLive()
   tells the waiting code that nobody is waiting for it any more. */
let loaderTok = 0, loaderDownTimer = null, loaderOffTimer = null, loaderAt = 0;
const LOADER_MIN_MS = 350;

function showLoader(key) {
  const tok = ++loaderTok;
  clearTimeout(loaderDownTimer);
  clearTimeout(loaderOffTimer);
  const el = $("loader");
  $("loaderMsg").textContent = t(key);
  el.setAttribute("aria-busy", "true");
  if (el.hidden || !el.classList.contains("on")) loaderAt = performance.now();
  el.hidden = false;
  el.classList.add("on");          // straight on: no fade-in to wait through
  return tok;
}

/* With a token, only that wait's cover comes down - not a newer one. The
   wait itself is over at once (loaderLive turns false); only the cover
   lingers to its minimum time on screen. */
function hideLoader(tok) {
  if (tok !== undefined && tok !== loaderTok) return;
  const mine = ++loaderTok;
  clearTimeout(loaderDownTimer);
  const el = $("loader");
  el.setAttribute("aria-busy", "false");
  const down = () => {
    if (mine !== loaderTok) return;          // a new wait put it up again
    el.classList.remove("on");
    clearTimeout(loaderOffTimer);
    loaderOffTimer = setTimeout(() => { if (mine === loaderTok) el.hidden = true; }, 220);
  };
  const left = LOADER_MIN_MS - (performance.now() - loaderAt);
  if (left > 0) loaderDownTimer = setTimeout(down, left); else down();
}

/* Put the cover up, let the phone draw it, then do the work - so the tap
   answers at once even when the work holds the page for a moment */
function withLoader(key, work) {
  const tok = showLoader(key);
  // Never longer than a blink, even where frames come slowly
  Promise.race([nextFrame(), wait(120)]).then(() => { if (loaderLive(tok)) work(tok); });
  return tok;
}

function loaderLive(tok) { return tok === loaderTok; }
function loaderUp() { return !$("loader").hidden; }

/* ---------------- Consent screen ----------------

   One screen, before anything else, that says what leaves the phone: the
   recording of a spoken answer goes to the AI service to be written down and
   marked (never with the student's name), and the scores go to MSA-VTC.
   Nothing is sent until a choice is made here. "AI marking" and "this phone
   only" set the same switch as Profile -> AI evaluation, so the choice can be
   changed later. Shown again when CONSENT_VERSION changes, and for the next
   student on a shared phone (switchStudent). */

function consentGiven() { return (state.settings.consentVer || 0) >= CONSENT_VERSION; }

function paintConsent() {
  $("consentChange").textContent = t("consent.change", { profile: uiLabels().profile, ai: uiLabels().ai });
}

function giveConsent(ai) {
  state.settings.ai = !!ai;
  state.settings.consentVer = CONSENT_VERSION;
  state.settings.consentAt = Date.now();
  if (!ai) Judge.clearCache();
  save();
  firstScreen();
}

$("btnConsentYes").addEventListener("click", () => { Speech.prime(); giveConsent(true); });

/* ---------------- First-run screen (name) ---------------- */

/* The course dropdown - "All courses" first, then every trade course */
function paintTrackSelect() {
  const sel = $("utrack");
  const keep = sel.options.length ? sel.value : state.settings.track;
  sel.innerHTML = '<option value="">' + esc(t("welcome.trackAll")) + "</option>" +
    COURSES.filter(c => c.mode === "technical").map(c =>
      '<option value="' + esc(c.id) + '">' + esc(c.icon + " " + tCourse(c, "name")) + "</option>").join("");
  sel.value = getCourse(keep) ? keep : "";
}

/* Signed in with an access code, the trade is the one given at sign-up (a
   visitor sees every course), so the dropdown is not offered */
function trackLocked() { return Access.enabled() && !!Access.student(); }

function saveTrack() {
  if (trackLocked()) return;
  state.settings.track = $("utrack").value;
  save();
  renderTiles();
}

function openWelcome() {
  $("uname").value = userName();
  $("utrack").innerHTML = "";        // reread the saved choice
  paintTrackSelect();
  $("utrack").closest(".fld").hidden = trackLocked();
  show("welcome");
}

function finishWelcome(name, via) {
  saveTrack();
  setUser(name, via || "typed");
  relocalize();          // redraws "Hello, Ravi" and the rest
  goTab("stats");        // Home first - a new student starts there
}

/* Course picked -> the briefing screen first, questions after */
function openCourse(id) {
  const c = getCourse(id);
  if (!c) return;
  Speech.prime();                 // a user tap - TTS has to be woken right here
  Quiz.drop();
  course = c;
  renderBrief();
  show("brief");
}

function renderBriefIfOpen() {
  if (course && !$("scBrief").hidden) renderBrief();
}

function renderBrief() {
  const n = course.questions.length;
  /* Part way through a round: offer to carry on where they left off, or to
     start again - leaving and coming back used to silently continue. */
  const r = openRound(course);
  const resumable = !!r && roundAnswered(r) + r.skipped.length > 0;
  $("btnResume").hidden = !resumable;
  if (resumable) $("btnResume").textContent = t("brief.resume", { a: roundAnswered(r), n: r.order.length });
  $("btnStart").textContent = t(resumable ? "brief.restart" : "btn.start");
  $("btnStart").className = "act" + (resumable ? " ghost" : "");
  $("briefIcon").textContent = course.icon;
  $("briefName").textContent = tCourse(course, "name");
  // Roughly a minute and a half per question - being asked, answering, reading feedback
  $("briefMeta").textContent = t("brief.meta", { n: n, m: Math.round(n * 1.5) });
  /* Say what will actually happen. In English mode: asked in English, answer in
     English. In Gujarati or Hindi every question is shown in that language and
     answered in the student's own words - and it is read aloud in that language
     only if the phone has a voice for it (spokenQuestionLang falls back to
     English otherwise), so the promise depends on the voice. */
  const ownLang = getLang() !== "en";
  $("briefI2").textContent = t(!ownLang ? "brief.i2"
    : Speech.hasVoice(getLang()) ? "brief.i2Free" : "brief.i2NoVoice");
  $("briefI3").textContent = t("brief.i3", { n: n });
}

/* "Start mock interview" - a new round from the first question */
function startInterview() {
  if (!course) { show("practice"); return; }
  Speech.prime();                 // the tap that must precede the first speak()
  bucket(course.id).round = newRound(course);
  save();
  withLoader("load.interview", () => openRun());
}

/* "Continue your interview" - the round already under way */
function resumeInterview() {
  if (!course) { show("practice"); return; }
  Speech.prime();
  if (!openRound(course)) bucket(course.id).round = newRound(course);
  withLoader("load.interview", () => openRun());
}

/* A chapter of the book, from the chapter list or "Try again" on the report
   card. It opens straight on the first question - the student picked the
   chapter themselves, so there is nothing to brief. */
/* ---------------- Chapter quiz answer mode ----------------
   A chapter quiz is always multiple choice: four answers to tap, no mic.
   (Speak or type, and the switch between them, were taken out 2026-12-15;
   a saved settings.qmode is ignored.) The interview stays speak or type. */
function quizMode() { return Quiz.on() ? "mcq" : "normal"; }

/* Which parts of the answer card show */
function paintQuizModeUi() {
  const mcq = quizMode() === "mcq";
  $("inModeSeg").hidden = mcq;
  $("ansLabel").hidden = mcq;
  $("heard").hidden = mcq || inputMode === "type";
  $("typeWrap").hidden = mcq || inputMode !== "type";
  $("btnClear").parentNode.hidden = mcq;
  $("mcqBox").hidden = !mcq;
}

/* Multiple choice: the four answers for the question on screen */
function paintMcq() {
  const box = $("mcqBox");
  if (quizMode() !== "mcq") { box.innerHTML = ""; return; }
  const list = Quiz.choices();
  box.innerHTML = list.map((c, i) =>
    '<button data-i="' + i + '"><span class="k">' + "ABCD"[i] + '</span><span class="' + (current.qlang === "gu" ? "guscript" : "") + '">' +   // same font as the question
    esc(c.text) + "</span></button>").join("");
  box.__list = list;
}

function chooseMcq(i) {
  const box = $("mcqBox"), list = box.__list;
  if (!list || !list[i] || phase === "feedback" || phase === "scoring") return;
  Speech.cancelSpeech();
  const q = current, pick = list[i];
  /* Only the option the student ticked is coloured - green if right, red if
     wrong. A wrong pick does not light up the right one: the student finds
     that in the book. */
  Array.prototype.forEach.call(box.children, (b, j) => {
    b.disabled = true;
    if (j === i) b.classList.add(pick.right ? "right" : "wrong");
  });
  const r = { v: pick.right ? "right" : "wrong", miss: [], fb: "", byAi: false };
  streakQuiz(q);
  Quiz.record(q, pick.full, r);
  Quiz.showResult(r);
  setPhase("feedback");
  Quiz.speak(r);
}

/* From the chapter list the book is already loaded. From an assignment on the
   Practice tab it may not be yet (courses.js needContent). */
function startChapterQuiz(cid, chId) {
  const c = getCourse(cid);
  if (!c) return;
  // Every way into a chapter comes through here - the list, the report card,
  // an assignment - so this is where a used-up chapter is turned away
  if (Quiz.triesLeft(cid, chId) <= 0) { toast(t("quiz.noTries", { n: Quiz.MAX_TRIES })); return; }
  Speech.prime();                 // a user tap - TTS has to be woken right here
  // Up at once and drawn before the work starts: openRun keeps it up until
  // the interviewer is ready
  withLoader("load.quiz", tok => {
    const go = () => {
      if (!loaderLive(tok)) return;                   // back was pressed meanwhile
      if (!Quiz.begin(cid, chId)) { hideLoader(tok); return; }
      course = c;
      openRun();
    };
    if (getChapters(cid).length) go();
    else needContent(cid).then(go, () => {
      if (!loaderLive(tok)) return;
      hideLoader(tok);
      toast(t("quiz.loadFail"));
    });
  });
}

function openRun() {
  paintRunHead();
  paintInputMode();
  show("run");
  Avatar.mount($("av"));
  renderProgress();

  /* The first question is asked only once everything it needs is in: the
     interviewer on screen (the 3D model comes from the internet the first
     time), the phone's voices listed, and the screen drawn. Asking straight
     away spoke over a blank or half-built tile. "Please wait" covers the
     screen meanwhile - always, at least briefly, so the interview starts
     from a calm, finished screen. Never longer than RUN_WAIT_MAX: on a very
     slow line the interview starts with the photo, and the 3D interviewer
     takes over when it arrives. */
  const tok = showLoader(Quiz.on() ? "load.quiz" : "load.interview");
  const ready = Promise.race([
    Promise.all([Avatar.whenReady(), Speech.whenVoices()]),
    wait(RUN_WAIT_MAX)
  ]);
  Promise.all([ready, wait(RUN_WAIT_MIN)])
    .then(nextFrame)
    .then(() => {
      if (!loaderLive(tok) || curScreen !== "run") return;    // left meanwhile
      hideLoader(tok);
      pickQuestion(false);
    });
}

const RUN_WAIT_MIN = 600, RUN_WAIT_MAX = 20000;
function wait(ms) { return new Promise(res => setTimeout(res, ms)); }
/* After the browser has drawn the screen (two frames: the one that lays it
   out, and the one that paints it) */
function nextFrame() {
  return new Promise(res => requestAnimationFrame(() => requestAnimationFrame(() => res())));
}

/* The run screen's title, and the parts that differ in a chapter quiz: the
   skip button really skips, and the interview's own progress panel is not
   about this quiz at all. */
function paintRunHead() {
  const quiz = Quiz.on();
  paintQuizModeUi();
  $("runName").textContent = tCourse(course, "name") + (quiz ? " · " + Quiz.title() : "");
  $("skipLbl").textContent = t(quiz ? "quiz.skip" : "btn.skip");
  $("runStats").hidden = quiz;
}

/* Leaving a chapter quiz part way still gives the report card for what was
   answered - nothing the student did is thrown away. */
function leaveCourse() {

  if (loaderUp()) hideLoader();          // left while the interview was loading
  Speech.stopAll();
  if (Dictation.active()) Dictation.abort();
  Avatar.setState("idle");
  phase = "idle";
  if (Quiz.on()) {
    const done = Quiz.finish();
    course = null;
    if (done) Quiz.openReport(done.cid, done.chId);
    else Quiz.openChapters();
    return;
  }
  course = null;
  show("practice");
  renderDash();
}

/* ---------------- Question selection ---------------- */

/* Is this a sequential course? (general interview - follows the order list) */
function isSequential() { return !!(course && Array.isArray(course.order) && course.order.length); }

/* ---------------- A round ----------------

   A mock interview is one round through the course's questions - in the set
   order for the general interview, shuffled for a trade. It used to have no
   end: the counter ran 10/10 back to 1/10, a skipped question counted as
   progress, and coming back carried on silently.

   round = { order: [question index], pos, done: { index: {o, s} }, skipped: [index], finished }
   done holds every answer of the round (o = overall, s = the six scores), and
   is kept when the skipped questions are retried, so the summary covers them
   all. Lives in the course's bucket, so it survives leaving the app. */
function newRound(c, only) {
  const qs = c.questions;
  let order;
  if (only) order = only.slice();
  else if (Array.isArray(c.order) && c.order.length) {
    order = c.order.map(id => qs.findIndex(q => q.id === id)).filter(i => i >= 0);
  } else {
    order = qs.map((_, i) => i);
    for (let i = order.length - 1; i > 0; i--) {          // shuffle
      const j = Math.floor(Math.random() * (i + 1));
      const x = order[i]; order[i] = order[j]; order[j] = x;
    }
  }
  // id: the answers of one mock interview share it, so the institute can count rounds
  return { id: newCid(), order: order, pos: 0, done: {}, skipped: [], finished: false };
}

/* The round in progress for this course, or null. One that refers to
   questions the bank no longer has is dropped. */
function openRound(c) {
  const r = bucket(c.id).round;
  if (!r || r.finished || !Array.isArray(r.order) || !r.order.length) return null;
  if (r.order.some(i => !c.questions[i])) return null;
  if (!r.done || typeof r.done !== "object") r.done = {};
  if (!Array.isArray(r.skipped)) r.skipped = [];
  if (typeof r.pos !== "number" || r.pos >= r.order.length) r.pos = 0;
  return r;
}

function round() {
  let r = openRound(course);
  if (!r) { r = bucket(course.id).round = newRound(course); }
  return r;
}

/* Answered in this round's order - what the counter shows */
function roundAnswered(r) { return r.order.filter(i => r.done[i]).length; }

function paintRoundProgress() {
  const r = round();
  $("runProg").textContent = roundAnswered(r) + "/" + r.order.length;
  $("runProg").setAttribute("aria-label", t("run.progA", { a: roundAnswered(r), n: r.order.length }));
}

/* Have we reached the last question? */
function atLastQuestion() {
  if (Quiz.on()) return Quiz.atLast();
  if (!course) return false;
  const r = round();
  return r.pos >= r.order.length - 1;
}

/* advance = true moves forward in the order; false stays where we are */
function pickQuestion(advance) {
  if (Quiz.on()) {
    // A chapter goes through the book in order, once
    current = Quiz.next(advance);
    $("runProg").textContent = Quiz.progress();
  } else {
    pickCourseQuestion(advance);
  }

  $("qcat").textContent = catLabel(current);
  paintQuestionText();
  paintMcq();
  $("heard").textContent = "";
  $("ans").value = "";
  $("result").hidden = true;
  $("result").innerHTML = "";
  // Speak or type stays as the student left it (setInputMode); multiple
  // choice has neither box
  const mcq = quizMode() === "mcq";
  $("heard").hidden = mcq || inputMode === "type";
  $("typeWrap").hidden = mcq || inputMode !== "type";
  lastResult = null;

  paintAnswerLabels();
  qClockReset();          // this question's timing starts here
  askQuestion();
}

function pickCourseQuestion(advance) {
  const r = round();
  if (advance && r.pos < r.order.length - 1) r.pos++;
  current = course.questions[r.order[r.pos]];
  paintRoundProgress();
  save();
}

/* Skip this question: it counts as skipped, not as progress, unless it was
   already answered. Skipping the last one ends the round. */
function skipQuestion() {
  const r = round();
  const idx = r.order[r.pos];
  if (!r.done[idx] && r.skipped.indexOf(idx) === -1) r.skipped.push(idx);
  save();
  if (atLastQuestion()) endRound();
  else pickQuestion(true);
}

/* An answer, into the round - a retried AI mark replaces the earlier one */
function roundRecord(q, r) {
  if (Quiz.on() || !course) return;
  const rd = round();
  const idx = course.questions.indexOf(q);
  if (idx < 0) return;
  rd.done[idx] = { o: r.overall, s: r.scores };
  rd.skipped = rd.skipped.filter(i => i !== idx);
  save();
  paintRoundProgress();
}

/* ---------------- End of the round ---------------- */

function endRound() {
  Speech.stopAll();
  if (Dictation.active()) Dictation.abort();
  Avatar.setState("idle");
  phase = "idle";
  const r = round();
  r.finished = true;
  save();
  renderSummary();
  show("summary");
}

/* The summary: how many were answered, the average, the weakest criterion,
   and the skipped ones to go back to. */
function renderSummary() {
  if (!course) return;
  const r = bucket(course.id).round;
  if (!r) return;
  const total = course.questions.length;
  const done = Object.keys(r.done).map(k => r.done[k]);
  const avg = done.length ? done.reduce((a, e) => a + e.o, 0) / done.length : 0;
  const C = 2 * Math.PI * 33, off = C * (1 - avg / 10);

  $("sumName").textContent = course.icon + " " + tCourse(course, "name");
  let h = '<div class="ring big"><svg viewBox="0 0 74 74"><circle class="bgc" cx="37" cy="37" r="33"/>' +
    '<circle class="fgc" cx="37" cy="37" r="33" stroke="' + colorFor(avg) + '" stroke-dasharray="' +
    C.toFixed(1) + '" stroke-dashoffset="' + off.toFixed(1) + '"/></svg><b style="color:' + colorFor(avg) +
    '">' + (done.length ? avg.toFixed(1) : "—") + "</b></div>" +
    '<p class="sumline">' + esc(t("sum.answered", { a: done.length, n: total })) + "</p>";
  if (done.length) {
    h += '<p class="sumline">' + esc(t("sum.weakest", {
      w: weakestLabel(done.map(e => ({ scores: e.s })), course.mode) })) + "</p>";
  }
  if (r.skipped.length) h += '<p class="sumline">' + esc(t("sum.skipped", { n: r.skipped.length })) + "</p>";
  $("sumBody").innerHTML = h;

  $("btnSumRetry").hidden = !r.skipped.length;
  $("btnSumRetry").textContent = t("sum.retry", { n: r.skipped.length });
}

/* The greeting - only on the first question of a sequential course, and only
   when greet:true.
   Pass lang to get it in that language - speaking uses the voice's language,
   which can differ from the screen's. An English voice reading Devanagari comes
   out as nonsense, so what is spoken and what is written are kept separate. */
function greetingLine(lang) {
  if (!course || !course.greet || !isSequential()) return "";
  const r = openRound(course);
  if (!r || r.pos !== 0 || roundAnswered(r)) return "";
  const fn = firstName();
  const l = lang || getLang();
  return fn ? tIn(l, "q.greetName", { name: fn }) : tIn(l, "q.greet");
}

/* ---------------- The avatar asks the question ---------------- */

function askQuestion() {

  Speech.stopAll();
  if (Dictation.active()) Dictation.abort();

  if (!state.settings.ask || !Speech.supported()) {
    setPhase("ready");
    return;
  }
  setPhase("asking");

  /* Only the most recent ask may act on its result. Two asks can overlap - the
     student skips, or changes language mid-question - and the older one settles
     as "cancelled", which must not be mistaken for "this phone cannot speak". */
  const gen = ++askGen;
  sayQuestion(gen).then(spoken => { if (gen === askGen) afterAsking(spoken); });
}

let askGen = 0;

/* Speak the question, falling back to English if the chosen voice says nothing.

   A phone can list a Gujarati or Hindi voice that produces no audio at all -
   the voice is offered but its data was never downloaded - and the app has no
   way to tell the two apart until it tries. Asking in silence is the worst
   outcome, and the question exists in English natively, so that is what it
   falls back to. The translation stays on screen to read.

   `gen` is this ask's generation. Speech.speak() resolves false for "nothing was
   heard", and a cancel counts as nothing heard - so an ask that was interrupted
   by the next question looks exactly like a phone with no Gujarati voice. Acting
   on it would cancel the question now being asked and read it out in English,
   which is what skipping mid-sentence used to do. A stale generation therefore
   falls back to nothing: the ask that replaced it is already speaking. */
function sayQuestion(gen) {
  const lang = spokenQuestionLang();
  const rate = state.settings.rate;

  /* A Gujarati or Hindi book question read by an English voice comes out as
     noise, so with no voice for its language it is not read at all - it is
     on screen. */
  if (current.quiz && current.qlang !== "en" && !Speech.hasVoice(current.qlang)) return Promise.resolve(false);

  return Speech.speak(spokenQuestion(), { lang: lang, rate: rate }).then(spoken => {
    if (gen !== askGen) return spoken;        // a newer ask owns the speaker now
    if (spoken || lang === "en" || current.quiz || phase !== "asking") return spoken;
    const g = greetingLine("en");
    return Speech.speak((g ? g + " " : "") + current.q, { lang: "en", rate: rate });
  });
}

/* What to do once the avatar has finished asking - or failed to.

   `spoken` is false when nothing was heard: no voice installed, or a TTS engine
   that errors instantly. Opening the mic then is the wrong move, because from
   the student's side the app never asked anything and is suddenly recording
   them. Wait on "Ready" instead, with the question on screen to read, and let
   them press Answer when they are ready. */
function afterAsking(spoken) {
  if (phase !== "asking") return;                  // the student did something meanwhile

  if (!spoken) {
    setPhase("ready");
    $("hint").className = "hint warn";
    $("hint").textContent = t(current.quiz && current.qlang === "gu" && !Speech.hasVoice("gu")
      ? "quiz.noGuVoice" : "err.noVoice");
    return;
  }

  /* The question has been asked, so open the mic and leave it open. The student
     talks when they are ready and presses the button when they are done -
     nothing closes it in between, not even a long pause. A student who chose
     to type, or multiple choice, gets no mic at all. */
  if (quizMode() === "mcq") setPhase("ready");          // the answer is a tap
  else if (inputMode === "speak" && canListen()) beginListen();
  else setPhase("ready");
}

/* Can this phone take a spoken answer at all? Either engine will do - dictation
   records the audio itself and needs no SpeechRecognition. */
function canListen() {
  return (Dictation.enabled() && navigator.onLine !== false && Judge.consented()) || Speech.micSupported();
}

/* What the avatar says - the greeting (if any) and then the question, both in
   the same language. What is on screen can differ: with a translation but no
   voice for it, the screen stays Hindi while the speech is English. */
function spokenQuestion() {
  const lang = spokenQuestionLang();
  const g = greetingLine(lang);
  const q = lang === "en" ? current.q : qText(current);
  return (g ? g + " " : "") + q;
}

/* ---------------- The student speaks ---------------- */

/* The language the answer is written down in. The interview is answered in
   English. A book-quiz answer comes in the language the question was asked
   in - Gujarati or Hindi with English words in it, which heard as English
   comes back as nonsense. Taken down as Gujarati or Hindi, the English words
   stay in English letters. */
function answerLang() {
  if (!current || !current.quiz) return "en";
  return current.qlang;
}

/* Stop listening, whichever engine is running. Dictation holds a real
   microphone, so leaving it open is not a cosmetic bug - every call site that
   used to stop SpeechRecognition has to release that too. */
function stopListening() {
  if (Dictation.active()) Dictation.abort();
  return Speech.stopListen(true);
}

/* Record the whole answer as one unbroken stream and transcribe it at the end.

   Android ends a SpeechRecognition session after every sentence and there is no
   setting that stops it, so the path below is the only way to give a student a
   microphone that is still open after their third sentence. It is off until
   DICTATION_URL is set in dictation.js, and the app falls back to the old
   engine whenever it is unavailable - including offline, where no server can
   transcribe anything. */
function beginDictation(seed) {
  Speech.cancelSpeech();
  setPhase("listening");
  micLive(false);

  dictationSeed = String(seed || "").trim();
  $("heard").textContent = dictationSeed;
  $("micMeter").hidden = false;
  paintLevel(0);

  Dictation.start({
    onLive: () => micLive(true),
    onLevel: v => paintLevel(v),
    onTick: secs => {
      // The ceiling is a real stop, so say so before it arrives rather than
      // cutting the student off mid-word with no warning.
      const left = Dictation.MAX_SECONDS - secs;
      if (left <= 20) $("hint").textContent = t("dict.endingIn", { n: Math.max(0, left) });
      if (left <= 0) $("btnAct").click();
    },
    onError: err => { $("micMeter").hidden = true; onMicError(err); }
  });
}

/* The meter is the only sign the mic is live now that there is no interim text
   to watch, so it has to move whenever the student speaks. */
function paintLevel(v) {
  const el = $("micLevel");
  if (el) el.style.transform = "scaleX(" + Math.max(0.04, v).toFixed(3) + ")";
}

/* seed = text already heard, when an answer is being picked back up after the
   mic was taken away from us. */
/* Recording to the AI (dictation) costs AI quota, and it sends the student's
   voice off the phone. The chapter quiz, any answer while the AI is busy, and
   a student who chose "this phone only" on the consent screen use the phone's
   own speech recognition instead - free, and nothing leaves the phone. A phone
   without one still records, but only with AI marking on. */
function phoneListens() {
  return Speech.micSupported() && (Quiz.on() || Judge.busy() || !Judge.consented());
}

function beginListen(seed) {
  // Multiple choice is answered with a tap - never a mic, whatever path
  // (Hear it again, coming back to the app, any language) gets here
  if (quizMode() === "mcq") { Speech.stopListen(true); setPhase("ready"); return; }
  if (Dictation.enabled() && navigator.onLine !== false && Judge.consented() && !phoneListens()) return beginDictation(seed);
  if (!Speech.micSupported()) {
    setPhase("ready");
    micOff = true;
    showTypeFallback(t("err.mic.unsupported"));
    return;
  }
  Speech.cancelSpeech();
  setPhase("listening");
  micLive(false);

  const ok = Speech.listen({
    lang: answerLang() + "-IN",
    seed: seed || "",
    // 0 = never submit on a silence; the mic stays open until the student
    // presses the button. (Hands-free, which ended the answer on a pause,
    // was taken out of Profile 2026-11-03.)
    silenceMs: 0,
    onStart: () => { micLive(true); armMicWatch(); },
    onInterim: txt => { $("heard").textContent = txt; if (txt.trim()) clearMicWatch(); },
    onSilence: txt => { $("heard").textContent = txt; submit(txt); },
    onError: err => onMicError(err)
  });
  if (!ok) setPhase("ready");
}

/* Android's screen timeout is short - often 30 seconds - and a student speaking
   a long answer is not touching the screen. When the screen goes off the page
   goes hidden, the visibilitychange handler stops the mic mid-sentence, and
   everything said from then on is gone with nothing on screen to explain why.

   Holding a screen wake lock while we are listening stops that happening at
   all. Not every browser has one and the request can be refused, so the resume
   path in that handler stays as the safety net. */
let wakeLock = null;

function keepScreenAwake(on) {
  try {
    if (!navigator.wakeLock) return;
    if (on) {
      if (wakeLock) return;
      navigator.wakeLock.request("screen")
        .then(w => { wakeLock = w; w.addEventListener("release", () => { wakeLock = null; }); })
        .catch(() => { wakeLock = null; });
    } else if (wakeLock) {
      const w = wakeLock;
      wakeLock = null;
      w.release().catch(() => {});
    }
  } catch (e) { wakeLock = null; }
}

/* The mic is not live the moment we ask for it. speech.js first waits for the
   speaker to let go of the audio (about 600ms), and Android then takes its own
   time to reach the recognition service - close to a second in total, during
   which nothing said is heard.

   Telling the student "speak in English" through that window costs them the
   opening words of every answer, which is exactly when they start talking. So
   the prompt and the red ring are held back until the mic really opens, and
   until then the screen says the mic is still getting ready. */
function micLive(on) {
  if (phase !== "listening") return;
  const live = qNeedsEnglish(current) ? "status.listening" : "status.listenFree";
  $("status").textContent = t(on ? live : "status.micOpening");
  Avatar.setState(on ? "listening" : "thinking");
}

/* On some desktop browsers the mic opens but not a single word is picked up
   (the wrong microphone is selected, or the browser has no such service). After
   a while we tell the student so they are not left waiting - listening carries
   on regardless. */
function armMicWatch() {
  clearMicWatch();
  micWatch = setTimeout(() => {
    micWatch = null;
    if (phase !== "listening" || $("heard").textContent.trim()) return;
    /* Chapter quiz: a student thinking before they answer is not a broken
       mic. The mic stays on until they tap the button - only a note. */
    if (Quiz.on()) {
      $("hint").className = "hint";
      $("hint").textContent = t("quiz.stillListening");
      return;
    }
    $("hint").className = "hint warn";
    $("hint").textContent = t("err.mic.silent");
    showTypeFallback(null);
  }, 9000);
}

function clearMicWatch() { if (micWatch) { clearTimeout(micWatch); micWatch = null; } }

function onMicError(err) {
  setPhase("ready");
  // Refused or missing: the status line says the mic is off from now on
  micOff = err === "not-allowed" || err === "service-not-allowed" || err === "unsupported";
  const h = $("hint");
  h.className = "hint warn";
  if (err === "not-allowed" || err === "service-not-allowed") h.textContent = t("err.mic.denied");
  else if (err === "network") h.textContent = t("err.mic.network");
  else if (err === "unsupported") h.textContent = t("err.mic.unsupported");
  else h.textContent = t("err.mic.other", { e: err });
  showTypeFallback(null);
}

/* The recorder heard a voice, but no words came back from transcribing it -
   no internet, the server busy, or speech it could not make out. "Speak or
   type your answer first" would tell a student who just spoke that they did
   not, so say what really happened and open the box to type it. */
function notCaught() {
  setPhase("ready");
  $("result").hidden = false;
  $("result").innerHTML = '<div class="err">' + esc(t("res.notCaught")) + "</div>";
  showTypeFallback(null);
  revealResult();
}

/* Speak or type - one place to answer at a time.

   Speaking shows what was heard; typing shows one editable box, filled with
   anything already heard, and the big Answer button steps aside for "Check my
   answer". Chosen by the student with the Speak | Type switch, or by the app
   when the mic cannot be used - and then the status line says the mic is off
   instead of "tap Answer". The choice stays from one question to the next. */
let inputMode = "speak";
let micOff = false;            // the mic was refused or is missing on this phone

function paintInputMode() {
  Array.prototype.forEach.call($("inModeSeg").children, b => {
    const on = b.getAttribute("data-m") === inputMode;
    b.classList.toggle("on", on);
    b.setAttribute("aria-pressed", on ? "true" : "false");
  });
}

function setInputMode(m, keepHint) {
  inputMode = m === "type" ? "type" : "speak";
  const typing = inputMode === "type";
  paintInputMode();

  if (typing) {
    if (phase === "listening") stopListening();
    if (phase === "asking") Speech.cancelSpeech();
    const heard = $("heard").textContent.trim();
    if (heard && !$("ans").value.trim()) $("ans").value = heard;
  } else if ($("ans").value.trim()) {
    $("heard").textContent = $("ans").value.trim();
  }
  const mcq = quizMode() === "mcq";
  $("heard").hidden = mcq || typing;
  $("typeWrap").hidden = mcq || !typing;
  const hint = { cls: $("hint").className, txt: $("hint").textContent };
  if (phase === "listening" || phase === "asking") setPhase("ready");
  else setPhase(phase === "idle" ? "ready" : phase);
  if (keepHint) { $("hint").className = hint.cls; $("hint").textContent = hint.txt; }
  else clearHint();
}

/* Switch to typing because the mic cannot be used; msg says why */
function showTypeFallback(msg) {
  setInputMode("type", true);
  if (msg) { $("hint").className = "hint warn"; $("hint").textContent = msg; }
}

/* ---------------- Score the answer ---------------- */

/* judged = marks that already came back alongside the transcript, from the one
   call that does both. When it is there, the answer is scored already. */
function submit(text, judged) {
  const ans = String(text || "").trim();
  stopListening();

  /* Said right under the answer field, where the student is looking - it
     used to appear below the fold, so the tap seemed to do nothing. */
  if (!ans) {
    setPhase("ready");
    $("result").hidden = true;
    $("hint").className = "hint warn";
    $("hint").textContent = t("res.noAnswer");
    try { $("hint").scrollIntoView({ behavior: "smooth", block: "center" }); } catch (e) {}
    return;
  }

  setPhase("scoring");
  $("heard").textContent = ans;
  const secs = qClockSecs();          // real time spent on this question

  // The chapter quiz is checked against the book on the phone: show it at once
  if (Quiz.on()) { markQuiz(ans, judged); return; }

  // Scoring is instant; a short pause so the avatar is seen to think. The
  // question is taken now: a skip or Back during the pause must not mark this
  // answer against the next question (or crash on a closed course).
  const q = current, c = course;      // so we can tell if the student moved on
  setTimeout(() => {
    if (current !== q || course !== c) return;

    // The offline score is always computed first, even with AI on. It is the
    // base, and it is what shows if the AI never arrives.
    const offline = scoreAnswer(ans, q, c.mode, qNeedsEnglish(q), c.id);

    let entry = null;                 // this answer's history row, once saved

    function finish(r) {
      if (current !== q || course !== c) return;   // another question came up meanwhile
      lastResult = r;
      clearHint();

      /* `q` and `answer` stay on this phone. `cid` is for the institute - the
         server keeps (student, cid) unique, so re-sending the queue never
         duplicates anything. See access.js for which fields actually leave.

         A retried AI mark replaces the offline one in the same row, so one
         answer is never counted twice. */
      const fields = {
        overall: r.overall, scores: r.scores,
        words: r.stats.words, coverage: r.stats.coverage,
        weakest: r.weakest, missed: r.missingMust, byAi: !!r.byAi
      };
      if (entry) {
        Object.assign(entry, fields);
        delete entry.sent;             // send it again: the institute gets the AI mark too
      } else {
        entry = Object.assign({
          // The question id is a number but used as an identifier - store it as text
          ts: Date.now(), cid: newCid(), course: c.id,
          sid: Access.sid(), rid: (openRound(c) || {}).id || "",
          qid: q.id == null ? "" : String(q.id),
          q: q.q, cat: q.cat, answer: ans, secs: secs
        }, fields);
        bucket(c.id).history.push(entry);
        Streak.mark("a", secs);        // today counts towards the streak
        trimAnswerText(KEEP_TEXT);
      }
      save();
      Access.flush();                // the scores to the institute - nothing when codes are off
      roundRecord(q, r);

      /* The card waits until the feedback has been spoken: scrolling while
         the interviewer talks takes him off screen mid-sentence. */
      showResult(r, r.aiFailed ? askAi : null, true);
      renderProgress();
      setPhase("feedback");
      const shown = ++resultShown;
      speakFeedback(r).then(() => {
        if (shown === resultShown && phase === "feedback") revealResult();
      });
    }

    // Already marked, in the same call that transcribed it.
    if (judged) { finish(Judge.merge(offline, judged)); return; }

    if (!Judge.active()) {
      /* Their own language, and no AI to read it: scoring.js measures English
         and would hand back a low number that means nothing. Say why instead. */
      if (offline.unmarkableOffline) {
        setPhase("ready");
        $("result").hidden = false;
        $("result").innerHTML = '<div class="err">' + esc(t(Judge.busy() ? "res.aiBusy" : "res.needsNet")) + "</div>";
        revealResult();
        return;
      }
      finish(offline);
      return;
    }

    /* Ask the AI. When it does not answer - busy, offline, an error - the
       student is told so, plainly, and gets the offline score labelled as
       such with a button to try the AI again. Before, "AI is reading..." sat
       there for ever next to a score that was really the offline one. */
    function askAi() {
      if (current !== q || course !== c) return;
      setPhase("scoring");
      showAiWaiting();
      Judge.evaluate(ans, q, c.mode, getLang(), qNeedsEnglish(q)).then(j => {
        stopAiWaiting();
        if (j) return finish(Judge.merge(offline, j));
        if (current !== q || course !== c) return;
        /* Their own language, and no AI to read it: an offline number would
           mean nothing, so there is no score to show - only the retry. */
        if (offline.unmarkableOffline) return aiDown(askAi);
        finish(Object.assign({}, offline, { aiFailed: true }));
      });
    }
    askAi();
  }, 420);
}

/* "AI is reading your answer..." while it does - and after a while, that it is
   still going, since a busy model can take half a minute and one unchanging
   line that long makes the app look frozen. */
let aiPatience = null;

function showAiWaiting() {
  $("hint").className = "hint";
  $("hint").textContent = t("ai.reading");
  if (aiPatience) clearTimeout(aiPatience);
  aiPatience = setTimeout(() => {
    if (phase === "scoring") $("hint").textContent = t("ai.stillReading");
  }, 7000);
}

function stopAiWaiting() {
  if (aiPatience) { clearTimeout(aiPatience); aiPatience = null; }
  clearHint();
}

function clearHint() {
  $("hint").className = "hint";
  $("hint").textContent = "";
}

/* The AI did not answer and there is nothing offline to fall back on (an
   answer in Gujarati or Hindi). Say so, and offer to try again. */
function aiDown(retry) {
  setPhase("ready");
  $("result").hidden = false;
  $("result").innerHTML = '<div class="err" role="status">' + esc(t("ai.downNoScore")) + "</div>" +
    '<div class="row" style="margin-top:10px"><button class="act ghost sm" id="btnAiRetry">' +
    esc(t("ai.retry")) + "</button></div>";
  $("btnAiRetry").addEventListener("click", retry);
  revealResult();
}

/* A chapter-quiz answer counts towards the streak once - asking the AI
   again for the same answer does not count it twice */
const streakCounted = new WeakSet();
function streakQuiz(q) {
  if (!q || streakCounted.has(q)) return;
  streakCounted.add(q);
  Streak.mark("c", qClockSecs());
}

/* A chapter quiz answer - marked against the book answer, and kept out of the
   interview history. With the AI on the student waits for its verdict, the
   same as in the interview. */
function markQuiz(ans, judged) {
  const q = current;

  Quiz.mark(ans, q, judged).then(r => {
    stopAiWaiting();
    if (!Quiz.on() || current !== q) return;   // skipped or left meanwhile
    streakQuiz(q);
    Quiz.record(q, ans, r);
    // The AI did not answer: the word-match verdict shows, with a retry
    Quiz.showResult(r, false, r.aiFailed ? () => {
      if (!Quiz.on() || current !== q) return;
      setPhase("scoring");
      markQuiz(ans);
    } : null);
    setPhase("feedback");
    Quiz.speak(r);
  });
}

/* Speak the feedback in the current language - the safety point missed and
   the advice. The score is not read out: it is on the card, and hearing
   "5 out of 10" first is what a student remembers instead of the correction. */
/* The number as it is spoken. toFixed(1) always gives "4.0", which a voice reads
   as "four point zero" - wrong to the ear. Drop the decimal on a whole number;
   leave something like "4.2" alone. */
function sayScore(v) {
  const n = Math.round(Number(v) * 10) / 10;
  if (!isFinite(n)) return "0";
  return Number.isInteger(n) ? String(n) : n.toFixed(1);
}

/* Resolves when the feedback has been said - or at once if there is none */
function speakFeedback(r) {
  const voice = LANG_VOICE[getLang()] || "en";
  if (!state.settings.speakFb || !Speech.hasVoice(voice)) return Promise.resolve();

  let msg = "";
  if (r.missingMust && r.missingMust.length) {
    msg += t("fb.spokenSafety", { list: r.missingMust.map(tMust).join(", ") });
  }
  msg += r.advice || "";
  if (!msg.trim()) { Avatar.setState("idle"); return Promise.resolve(); }

  return Speech.speak(msg, { lang: voice, rate: state.settings.rate }).then(() => {
    if (phase === "feedback") Avatar.setState("idle");
  });
}

/* ---------------- Screen state by phase ---------------- */

/* Avatar, status text and button per phase. The text values are i18n keys. */
const PHASE_UI = {
  ready:     { av: "idle",      cls: "",    st: "status.ready",     btn: "btn.answer",      rec: false },
  asking:    { av: "speaking",  cls: "",    st: "status.asking",    btn: "btn.startAnswer", rec: false },
  listening: { av: "listening", cls: "rec", st: "status.listening", btn: "btn.done",        rec: true  },
  scoring:   { av: "thinking",  cls: "",    st: "status.scoring",   btn: "btn.checking",    rec: false },
  feedback:  { av: "speaking",  cls: "ok",  st: "status.feedback",  btn: "btn.next",        rec: false }
};

function setPhase(p) {

  if (!PHASE_UI[p]) p = "ready";
  if (p !== "listening") clearMicWatch();
  keepScreenAwake(p === "listening");
  // Shown by beginDictation; hidden again as soon as we stop listening, so a
  // fallback to SpeechRecognition never leaves a meter sitting there frozen.
  const meter = $("micMeter");
  if (meter && p !== "listening") meter.hidden = true;
  phase = p;
  const u = PHASE_UI[p];
  const typing = inputMode === "type";
  Avatar.setState(u.av);
  /* Typing: "tap Answer" would be wrong - there is no mic to answer with. */
  const mcqTap = quizMode() === "mcq" && p === "ready";        // multiple choice: no Answer button
  $("status").textContent = t(mcqTap ? "status.mcqReady"
    : typing && p === "ready" ? (micOff ? "status.micOff" : "status.typeReady") : u.st);
  $("status").className = "status " + u.cls;
  const b = $("btnAct");
  // After the last question of a sequential course: "Finish", not "Next question"
  b.textContent = (p === "feedback" && atLastQuestion())
    ? t(Quiz.on() ? "quiz.seeReport" : "btn.finish") : t(u.btn);
  b.className = "act" + (u.rec ? " rec" : "");
  b.disabled = p === "scoring";
  // While typing, "Check my answer" is the button; this one returns for "Next"
  b.hidden = (typing && (p === "ready" || p === "asking" || p === "listening")) ||
    (quizMode() === "mcq" && p !== "feedback");               // multiple choice: tap an answer
  if (p === "ready" || p === "asking") { $("hint").className = "hint"; $("hint").textContent = ""; }
}

/* ---------------- Show the result ---------------- */

/* onRetry: given when the AI did not answer - the card then says so and
   offers to try the AI again. */
/* The card reads top to bottom as the student needs it: who marked it, the
   advice and corrections, the model answer - and the ratings below them. */
/* Counts result cards, so a reveal waiting on the voice is dropped once a
   newer card (or a new question) has replaced the one it was for. */
let resultShown = 0;

function showResult(r, onRetry, later) {
  const C = 2 * Math.PI * 33;
  const off = C * (1 - r.overall / 10);

  let ratings = '<div class="score">' +
    '<div class="ring"><svg viewBox="0 0 74 74">' +
      '<circle class="bgc" cx="37" cy="37" r="33"/>' +
      '<circle class="fgc" cx="37" cy="37" r="33" stroke="' + colorFor(r.overall) + '" ' +
        'stroke-dasharray="' + C.toFixed(1) + '" stroke-dashoffset="' + off.toFixed(1) + '"/>' +
    '</svg><b style="color:' + colorFor(r.overall) + '">' + r.overall.toFixed(1) + "</b></div>" +
    '<div class="txt"><div class="t">' + esc(t("res.score", { v: r.overall.toFixed(1) })) + "</div>" +
    '<div class="s">' + esc(t("res.meta", {
        cat: tCat(current.cat), w: r.stats.words, c: r.stats.coverage
      })) + "</div></div></div>";

  /* Who marked it, on every result - the student should know. Offline
     marking only counts key words, and says so. */
  let h = markedBy(r, onRetry);

  if (r.missingMust && r.missingMust.length) {
    h += '<div class="box safe"><b>' + esc(t("res.safety")) + "</b><ul>" +
      r.missingMust.map(m => "<li>" + esc(tMust(m)) + "</li>").join("") +
      '</ul><div style="margin-top:7px;font-size:13px">' +
      esc(t("res.safetyNote", { max: 6 })) + "</div></div>";
  }

  ratings += '<div style="margin-top:2px">';
  CRITERIA.forEach(c => {
    const v = r.scores[c.key];
    ratings += '<div class="crit"><div class="cline">' +
      '<span class="cname">' + esc(criterionLabel(c, r.mode, r.process)) + "</span>" +
      '<span class="bar2"><i style="width:' + (v * 10) + "%;background:" + colorFor(v) + '"></i></span>' +
      '<span class="cnum" style="color:' + colorFor(v) + '">' + v.toFixed(1) + "</span></div>" +
      '<div class="cnote">' + esc(r.notes[c.key]) + "</div></div>";
  });
  ratings += "</div>";

  h += '<div class="box adv"><b>' + esc(t("res.advice")) + "</b>" + esc(r.advice) + "</div>";
  if (r.grammar && r.grammar.length) {
    h += '<div class="box gerr"><b>' + esc(t("res.grammar")) + "</b><ul>" +
      r.grammar.map(g => "<li>" + esc(g) + "</li>").join("") + "</ul></div>";
  }
  if (r.tip) h += '<div class="box tip"><b>' + esc(t("res.tip")) + '</b><span class="' +
    (qIsGuOnly(current) ? "guscript" : "") + '">' + esc(qField(current, "tip")) + "</span></div>";

  /* The explanation in the current language. Not needed in English mode - the
     "say it in English like this" section below carries the same words in the
     same language, and reading one paragraph twice confuses rather than helps. */
  h += '<details class="model"><summary>' + esc(t("res.model")) + "</summary>" +
    (getLang() === "en" ? "" :
      (qIsGuOnly(current) ? '<span class="enlab" style="margin-top:0">' + esc(t("res.modelGuOnly")) + "</span>" : "") +
      '<p class="gu' + (qIsGuOnly(current) ? " guscript" : "") + '">' + esc(qField(current, "gu")) + "</p>") +
    /* "Say it in English like this" is an instruction, and in Gujarati or Hindi
       mode the student is never told to answer in English. The English answer
       is still worth seeing there, as a reference, so only the label changes. */
    '<span class="enlab">' + esc(t(getLang() === "en" ? "res.modelEn" : "res.modelEnRef")) + "</span>" +
    '<p class="en" id="modelEn">' + esc(current.en) + "</p>" +
    '<div class="row" style="margin-top:10px;justify-content:flex-start">' +
    '<button class="mini" id="btnHear">' + esc(t("btn.hearModel")) + "</button></div></details>";

  h += '<div class="ratings">' + ratings + "</div>";

  $("result").hidden = false;
  $("result").innerHTML = h;
  if (onRetry) $("btnAiRetry").addEventListener("click", onRetry);

  $("btnHear").addEventListener("click", () => {

    Speech.stopListen(true);
    Avatar.setState("speaking");
    Speech.speak(current.en, { lang: "en", rate: state.settings.rate })
      .then(() => { if (phase === "feedback") Avatar.setState("idle"); });
  });

  if (!later) { resultShown++; revealResult(); }
}

/* "Marked by AI" or "Marked offline (counts key words)" - and when the AI was
   asked but did not answer, a plain notice that this is the offline score,
   with a button to try the AI again. Shared with the chapter quiz. */
function markedBy(r, onRetry) {
  if (r.byAi) return '<div class="aibadge">' + esc(t("ai.badge")) + "</div>";
  let h = '<div class="aibadge off">' + esc(t("ai.offBadge")) + "</div>";
  if (r.aiFailed) {
    h += '<div class="box aidown" role="status"><b>' + esc(t("ai.downT")) + "</b>" + esc(t("ai.downD")) +
      (onRetry ? '<div style="margin-top:9px"><button class="act ghost sm" id="btnAiRetry">' +
        esc(t("ai.retry")) + "</button></div>" : "") + "</div>";
  }
  return h;
}

/* Bring the result into view and tell a screen reader. On a small phone the
   card lands below the fold, and a tap that seems to do nothing reads as
   broken. Focus goes to the card itself, which is labelled as a status. */
function revealResult() {
  const el = $("result");
  if (!el || el.hidden) return;
  try { el.scrollIntoView({ behavior: "smooth", block: "start" }); } catch (e) { el.scrollIntoView(); }
  try { el.focus({ preventScroll: true }); } catch (e) {}
}

/* ---------------- Progress ---------------- */

function renderProgress() {
  if (Quiz.on()) return;          // that panel is hidden in a chapter quiz
  const h = bucket(course.id).history;
  $("cCount").textContent = h.length;

  if (!h.length) {
    $("cAvg").textContent = "—";
    $("cWeak").textContent = "—";
    $("histwrap").innerHTML = '<div class="empty">' + esc(t("res.empty")) + "</div>";
    return;
  }

  const avg = h.reduce((a, e) => a + e.overall, 0) / h.length;
  $("cAvg").textContent = avg.toFixed(1);
  $("cAvg").style.color = colorFor(avg);
  $("cWeak").textContent = weakestLabel(h, course.mode);

  const rows = h.slice().reverse().slice(0, 12).map(e =>
    "<tr><td>" + esc(tCat(e.cat)) + '</td><td class="n" style="color:' +
    colorFor(e.overall) + '">' + e.overall.toFixed(1) + "</td></tr>").join("");
  $("histwrap").innerHTML =
    "<table><thead><tr><th>" + esc(t("res.thCat")) + "</th><th>" +
    esc(t("res.thScore")) + "</th></tr></thead><tbody>" + rows + "</tbody></table>";
}

/* ---------------- Profile and settings ---------------- */

function paintSettings() {
  const s = state.settings;
  const nm = userName();
  $("setNameVal").textContent = nm || t("set.nameNotSet");
  // Initials of the name in the round avatar - a person icon when there is none
  $("setAva").textContent = nm
    ? nm.trim().split(/\s+/).slice(0, 2).map(w => w.charAt(0).toUpperCase()).join("")
    : "👤";
  $("setVer").textContent = t("set.version", { v: APP_VERSION });
  Stats.renderProfileStats($("profStats"));
  paintAi();
  paintAccess();
  $("swAsk").classList.toggle("on", !!s.ask);
  $("swFb").classList.toggle("on", !!s.speakFb);
  $("swAsk").setAttribute("aria-checked", !!s.ask);
  $("swFb").setAttribute("aria-checked", !!s.speakFb);

  // aria-pressed: a screen reader hears which option is chosen
  Array.prototype.forEach.call($("segRate").children, b => {
    const on = Math.abs(parseFloat(b.dataset.r) - s.rate) < 0.02;
    b.classList.toggle("on", on);
    b.setAttribute("aria-pressed", on ? "true" : "false");
  });

  paintVoicePick();

  const fbVoice = LANG_VOICE[getLang()] || "en";
  const inUse = Speech.voiceFor(fbVoice);
  const lines = [
    t(Speech.micSupported() ? "diag.micYes" : "diag.micNo"),
    t(Speech.hasVoice("en") ? "diag.enYes" : "diag.enNo"),
    t(Speech.hasVoice(fbVoice) ? "diag.fbYes" : "diag.fbNo")
  ];
  if (inUse) lines.push(t("diag.voiceInUse", { name: voiceLabel(inUse) }));
  $("setDiag").innerHTML = lines.map(l => esc(l)).join("<br>");
}

/* ---------------- The interviewer's voice ----------------

   Automatic by default: a male voice for the app's language wherever the
   phone has one (speech.js). Phones name their voices differently and do not
   say which are male, so an instructor setting a phone up can pick the right
   one here and hear it first. Kept per language. */

function voiceLabel(v) {
  const g = Speech.gender(v);
  return v.name + (g === "m" ? " · " + t("set.voiceMale") : g === "f" ? " · " + t("set.voiceFemale") : "");
}

function paintVoicePick() {
  const lang = LANG_VOICE[getLang()] || "en";
  const list = Speech.voicesFor(lang);
  const sel = $("voiceSel");
  const chosen = (state.settings.voices || {})[lang] || "";
  sel.innerHTML = '<option value="">' + esc(t("set.voiceAuto")) + "</option>" +
    list.map(v => '<option value="' + esc(v.name) + '">' + esc(voiceLabel(v)) + "</option>").join("");
  sel.value = list.some(v => v.name === chosen) ? chosen : "";
  sel.disabled = !list.length;
  $("btnVoiceTest").disabled = !list.length;
  const auto = Speech.voiceFor(lang);
  $("voicePickD").textContent = !list.length ? t("diag.fbNo")
    : t("set.voicePickD", { name: auto ? voiceLabel(auto) : "—" });
}

/* ---------------- Access code (access.js) ----------------

   The code screen, and the student this phone is signed in as in Profile. */

const ACC_ERRORS = ["need_first", "need_last", "bad_mobile", "need_enroll", "need_trade", "wrong_category", "empty", "bad_code", "inactive", "expired", "code_changed", "removed",
  "no_access", "need_code", "offline", "server", "too_many_tries", "access_unavailable"];

function accError(why) {
  return t("acc.err." + (ACC_ERRORS.indexOf(why) >= 0 ? why : "server"));
}

/* why: the reason the phone was sent here ("" on first opening) */
function openAccess(why) {
  Speech.stopAll();
  if (Dictation.active()) Dictation.abort();
  $("accMsg").hidden = !why;
  $("accMsg").textContent = why ? accError(why) : "";
  $("btnAccess").disabled = false;
  const me = Access.lastDetails();
  $("accFirst").value = me.first || "";
  $("accLast").value = me.last || "";
  $("accMobile").value = me.mobile || "";
  paintAccChoices(me.enroll || "", me.trade || "");
  setAccCat(me.category || "student");
  accMode("signup");
  accStep("me");
  show("access");
}

/* Student or visitor. A visitor gives only name and mobile number, and gets
   the institute's Visitor code; a student also gives when they enrolled and
   their one trade. */
let accCat = "student";

function setAccCat(c) {
  accCat = c === "visitor" ? "visitor" : "student";
  Array.prototype.forEach.call($("accCat").children, b =>
    b.classList.toggle("on", b.getAttribute("data-c") === accCat));
  $("accStudentBox").hidden = accCat !== "student";
  $("accCodeLead").hidden = accCat !== "student";
  $("accCodeLeadV").hidden = accCat === "student";
}

/* "signup": the whole form. "details": only enrollment and trade, for a
   student who joined before they were asked (Access.student().needs). */
function accMode(m) {
  const det = m === "details";
  $("accCatBox").hidden = $("accWhoBox").hidden = $("accMeHead").hidden = det;
  $("accDetHead").hidden = !det;
  $("btnAccNext").hidden = det;
  $("btnAccSave").hidden = !det;
  if (det) {
    const st = Access.student() || {};
    if (!$("accTrade").options.length) paintAccChoices(st.enroll || "", st.trade || "");
    setAccCat("student");
    accStep("me");
  }
}

function accNeedsDetails() {
  const st = Access.enabled() && Access.student();
  return !!(st && st.needs);
}

/* The month and year boxes (this year back to ten years ago) and the trades:
   every course with a trade of its own, one to choose */
function paintAccChoices(enroll, trade) {
  const keepM = $("accMonth").value || String(enroll).slice(5, 7);
  const keepY = $("accYear").value || String(enroll).slice(0, 4);
  const keepT = $("accTrade").value || trade;
  const loc = { en: "en-IN", gu: "gu-IN", hi: "hi-IN" }[getLang()] || "en-IN";
  let months = "";
  for (let m = 1; m <= 12; m++) {
    let name;
    try { name = new Date(Date.UTC(2000, m - 1, 15)).toLocaleString(loc, { month: "long", timeZone: "UTC" }); }
    catch (e) { name = String(m); }
    months += '<option value="' + (m < 10 ? "0" : "") + m + '">' + esc(name) + "</option>";
  }
  $("accMonth").innerHTML = '<option value="">' + esc(t("acc.month")) + "</option>" + months;
  const y = +istDay().slice(0, 4);
  let years = "";
  for (let i = y; i >= y - 10; i--) years += '<option value="' + i + '">' + i + "</option>";
  $("accYear").innerHTML = '<option value="">' + esc(t("acc.year")) + "</option>" + years;
  $("accTrade").innerHTML = '<option value="">' + esc(t("acc.tradePick")) + "</option>" +
    COURSES.filter(c => c.mode === "technical").map(c =>
      '<option value="' + esc(c.id) + '">' + esc(c.icon + " " + tCourse(c, "name")) + "</option>").join("");
  $("accMonth").value = keepM;
  $("accYear").value = keepY;
  $("accTrade").value = getCourse(keepT) ? keepT : "";
}

/* What the form holds now, in the shape Access.enter and saveDetails take */
function accForm() {
  const m = $("accMonth").value, y = $("accYear").value;
  return {
    first: $("accFirst").value, last: $("accLast").value, mobile: $("accMobile").value,
    category: accCat, enroll: m && y ? y + "-" + m : "", trade: $("accTrade").value
  };
}

/* The student's trade decides Practice: General Interview and that trade.
   A visitor sees every course. */
function applyStudentTrade(st) {
  if (!st) return;
  if (st.category === "visitor") state.settings.track = "";
  else if (st.trade && getCourse(st.trade)) state.settings.track = st.trade;
}

/* "details" mode: send the enrollment month and trade, then carry on */
function saveAccDetails() {
  const b = $("btnAccSave");
  if (b.disabled) return;
  $("accMsg").hidden = true;
  b.disabled = true;
  const tok = showLoader("load.code");
  Access.saveDetails(accForm()).then(r => {
    hideLoader(tok);
    b.disabled = false;
    if (!r.ok) {
      accShowError(r.error);
      if (ACC_BOX[r.error]) $(ACC_BOX[r.error]).focus();
      return;
    }
    applyStudentTrade(r.student);
    save();
    renderDash();
    firstScreen();
  });
}

/* The code screen has two steps: the student's name and mobile number first,
   then the access code at the end */
function accStep(which) {
  $("accStepMe").hidden = which !== "me";
  $("accStepCode").hidden = which !== "code";
  window.scrollTo(0, 0);
}

function accShowError(why) {
  $("accMsg").textContent = accError(why);
  $("accMsg").hidden = false;
}

/* Step 1 -> step 2, once the name and mobile number look right */
function accNext() {
  const me = Access.cleanDetails(accForm());
  if (me.error) { accShowError(me.error); $(ACC_BOX[me.error]).focus(); return; }
  $("accMsg").hidden = true;
  accStep("code");
  $("accCode").focus();
}

/* The box a wrong entry belongs to - focused, so the student sees where */
const ACC_BOX = { need_first: "accFirst", need_last: "accLast", bad_mobile: "accMobile",
  need_enroll: "accMonth", need_trade: "accTrade" };

function submitAccess() {
  const b = $("btnAccess");
  if (b.disabled) return;
  b.disabled = true;
  b.textContent = t("acc.checking");
  $("accMsg").hidden = true;
  const details = accForm();
  const tok = showLoader("load.code");
  Access.enter($("accCode").value, details).then(r => {
    hideLoader(tok);
    b.disabled = false;
    b.textContent = t("btn.continue");
    if (!r.ok) {
      accShowError(r.error);
      if (ACC_BOX[r.error]) accStep("me");          // a detail is wrong - back to step 1
      $(ACC_BOX[r.error] || "accCode").focus();
      return;
    }
    $("accCode").value = "";
    setUser(r.me.first + " " + r.me.last, "code");
    // Practice shows General Interview and the student's trade; a visitor, every course
    applyStudentTrade(r.student);
    save();
    toast(t("acc.welcome", { name: firstName() }));
    goTab("stats");                                   // Home first
    Access.flush();
  });
}

function paintAccess() {
  const on = Access.enabled() && !!Access.student();
  $("accWrap").hidden = !on;
  $("accAbout").hidden = !Access.enabled();
  if (!on) return;
  const st = Access.student() || {};
  $("accWho").textContent = st.name || "—";
  $("accState").textContent = st.batch || "";
  const n = Access.unsent();
  $("accDetail").textContent = n ? t("acc.waiting", { n: n }) : t("acc.allSent");
}

/* A phone shared by several students: send this student's results, clear the
   phone's progress (it is theirs, and it is safe at the institute), and ask
   the next student for their own code. */
function switchStudent() {
  const name = (Access.student() || {}).name || "";
  Access.flush().then(() => {
    const n = Access.unsent();
    return askDialog(n
      ? { title: t("acc.switchT"), body: t("acc.switchUnsent", { n: n, name: name }), yes: t("acc.switch"), danger: true }
      : { title: t("acc.switchT"), body: t("acc.switchB", { name: name }), yes: t("acc.switch") });
  }).then(ok => {
    if (!ok) return;
    Access.signOut(true);
    state.courses = {};
    state.quiz = {};
    state.quizTries = {};        // a different student - their own attempts
    Streak.clear();              // and their own streak
    delete state.quizRun;
    state.quizLog = [];
    state.user = null;
    delete state.settings.consentVer;      // the next student makes their own choice
    delete state.settings.consentAt;
    save();
    course = null;
    renderDash();
    $("accCode").value = "";
    openAccess("");
  });
}

$("mcqBox").addEventListener("click", ev => {
  const b = ev.target.closest("button[data-i]");
  if (b) chooseMcq(+b.getAttribute("data-i"));
});

$("btnAccess").addEventListener("click", submitAccess);
$("accCode").addEventListener("keydown", ev => {
  if (ev.key === "Enter") { ev.preventDefault(); submitAccess(); }
});
// Enter in a box moves on to the next one; in the mobile box, to the code step
[["accFirst", "accLast"], ["accLast", "accMobile"]].forEach(p =>
  $(p[0]).addEventListener("keydown", ev => {
    if (ev.key === "Enter") { ev.preventDefault(); $(p[1]).focus(); }
  }));
$("accMobile").addEventListener("keydown", ev => {
  if (ev.key === "Enter") { ev.preventDefault(); accNext(); }
});
$("btnAccNext").addEventListener("click", accNext);
$("btnAccSave").addEventListener("click", saveAccDetails);
$("accCat").addEventListener("click", ev => {
  const b = ev.target.closest("button[data-c]");
  if (!b) return;
  setAccCat(b.getAttribute("data-c"));
  $("accMsg").hidden = true;
});
$("btnAccBack").addEventListener("click", () => { $("accMsg").hidden = true; accStep("me"); $("accFirst").focus(); });
$("btnAccSend").addEventListener("click", () => {
  Access.flush().then(paintAccess);
});
$("btnAccSwitch").addEventListener("click", switchStudent);

/* ---------------- Notifications (notes.js) ----------------

   The bell is at the right end of the top bar on the three tabs - Home,
   Practice, Profile - and nowhere else (not in a mock interview). Its number
   is how many notes have not been seen; opening the list marks them seen. */

let notesFrom = "stats";        // the tab the bell was pressed on

function paintBell() {
  const n = Notes.unread();
  Array.prototype.forEach.call(document.querySelectorAll("[data-bell]"), b => {
    const num = b.querySelector(".bellnum");
    num.hidden = !n;
    num.textContent = n > 9 ? "9+" : String(n);
    b.setAttribute("aria-label", n ? t("note.titleN", { n: n }) : t("note.title"));
  });
}

function noteTime(at) {
  try {
    return new Date(at).toLocaleString(getLang() === "en" ? "en-IN" : getLang() + "-IN",
      { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
  } catch (e) { return new Date(at).toLocaleString(); }
}

function renderNotes() {
  const list = Notes.list(), box = $("notesList");
  box.textContent = "";
  list.forEach(n => {
    const el = document.createElement("article");
    el.className = "note" + (n.read ? "" : " new");
    const b = document.createElement("b");
    b.textContent = t("note." + n.kind + ".t");
    const p = document.createElement("p");
    p.textContent = t("note." + n.kind + ".b");
    const tm = document.createElement("time");
    tm.dateTime = new Date(n.at).toISOString();
    tm.textContent = noteTime(n.at);
    el.appendChild(b); el.appendChild(p); el.appendChild(tm);
    box.appendChild(el);
  });
  $("notesEmpty").hidden = list.length > 0;
  $("btnNotesClear").hidden = !list.length;
}

function openNotes() {
  if (TABS.indexOf(curScreen) >= 0) notesFrom = curScreen;
  renderNotes();          // unread ones drawn marked as new...
  show("notes");
  Notes.markAllRead();    // ...and counted as seen from now on
}

function leaveNotes() { goTab(notesFrom); }

Array.prototype.forEach.call(document.querySelectorAll("[data-bell]"), b =>
  b.addEventListener("click", openNotes));
$("btnNotesBack").addEventListener("click", leaveNotes);
$("btnNotesClear").addEventListener("click", () => { Notes.clear(); renderNotes(); });
Notes.onChange(paintBell);

/* The Worker refused this phone - no access code, or it was changed or
   turned off. Noted under the bell: contact MSA-VTC for a code. */
Access.onDenied(why => {
  if (Notes.add("access", why)) toast(t("note.access.t"));
});

/* The institute changed or turned off the code, or removed the student */
Access.onLocked(why => {
  if (Quiz.on()) Quiz.drop();
  openAccess(why);
});

/* ---------------- AI evaluation ----------------

   With JUDGE_URL empty in judge.js the whole section does not appear.

   The choice is first made on the consent screen (giveConsent), which every
   phone sees once before anything else. Here it is a button, not a switch:
   the student presses "turn on" only after reading what leaves the phone,
   and a stray finger must not send answer text out. */

/* The AI button on the interview screen. It shares one setting with the button
   in settings - change either and the other follows. */
function paintAiTog() {
  const w = $("aiTog"), b = $("btnAiTog");
  if (!w || !b) return;
  if (!Judge.enabled()) { w.hidden = true; $("aiInfo").hidden = true; return; }
  w.hidden = false;

  w.classList.toggle("on", aiState() === "on");
  b.textContent = t("ai.chip" + AI_KEY[aiState()]);
  if (!$("aiInfo").hidden) paintAiInfo();
}

/* Who marks the answer on the run screen right now */
const AI_KEY = { quiz: "Quiz", offline: "Offline", busy: "Busy", on: "On", off: "Off" };
function aiState() {
  if (Quiz.on()) return "quiz";
  if (!Judge.online()) return "offline";
  if (!Judge.consented()) return "off";
  return Judge.busy() ? "busy" : "on";
}

/* What the badge means, in a sentence or two - and where to change it */
function paintAiInfo() {
  $("aiInfo").textContent = t("ai.info" + AI_KEY[aiState()], { profile: uiLabels().profile, ai: uiLabels().ai });
}

// The AI says it is busy: the chip says so at once
Judge.setOnBusy(() => { if (curScreen === "run") paintAiTog(); });

function paintAi() {
  const wrap = $("aiWrap");
  if (!Judge.enabled()) { wrap.hidden = true; return; }
  wrap.hidden = false;

  const on = Judge.consented();
  const net = Judge.online();
  $("aiState").textContent = t(!net ? "ai.stOffline" : (on ? "ai.stOn" : "ai.stOff"));
  $("btnAiOn").hidden = on;
  $("btnAiOff").hidden = !on;
}

function toggle(key, el) {
  state.settings[key] = !state.settings[key];
  save();
  paintSettings();
}

/* ---------------- Confirmation dialog ----------------

   In place of the browser's confirm(): states exactly what will happen, in
   the app's language, and colours the button by what it does - red for
   erasing. Focus starts on Cancel, so a stray Enter never erases anything;
   Escape or a tap outside cancels. Resolves true or false. */
function askDialog(o) {
  return new Promise(resolve => {
    const dlg = $("dlg"), yes = $("dlgYes"), no = $("dlgNo");
    const back = document.activeElement;
    $("dlgT").textContent = o.title;
    $("dlgB").textContent = o.body;
    yes.textContent = o.yes;
    no.textContent = o.no || t("btn.cancel");
    yes.className = "act" + (o.danger ? " erase" : "");
    dlg.hidden = false;
    no.focus();

    function done(v) {
      dlg.hidden = true;
      yes.onclick = no.onclick = dlg.onclick = null;
      document.removeEventListener("keydown", onKey, true);
      try { if (back && back.focus) back.focus(); } catch (e) {}
      resolve(v);
    }
    function onKey(ev) {
      if (ev.key === "Escape") { ev.preventDefault(); done(false); }
      // Keep Tab inside the dialog
      if (ev.key === "Tab") {
        ev.preventDefault();
        (document.activeElement === no ? yes : no).focus();
      }
    }
    yes.onclick = () => done(true);
    no.onclick = () => done(false);
    dlg.onclick = ev => { if (ev.target === dlg) done(false); };
    document.addEventListener("keydown", onKey, true);
  });
}

/* ---------------- Wiring ---------------- */

/* The bottom tab bar */
Array.prototype.forEach.call($("tabbar").querySelectorAll(".tab"), b =>
  b.addEventListener("click", () => goTab(b.getAttribute("data-tab"))));

$("btnAiOn").addEventListener("click", () => { Judge.setConsent(true); paintAi(); paintAiTog(); });
$("btnAiOff").addEventListener("click", () => { Judge.setConsent(false); paintAi(); paintAiTog(); });

$("btnAiTog").addEventListener("click", () => {
  const box = $("aiInfo");
  box.hidden = !box.hidden;
  $("btnAiTog").setAttribute("aria-expanded", box.hidden ? "false" : "true");
  if (!box.hidden) paintAiInfo();
});

/* Show the connection coming and going in both places at once - the student
   should know who is marking them right now. */
window.addEventListener("online", () => { paintAiTog(); if (curScreen === "profile") paintAi(); });
window.addEventListener("offline", () => { paintAiTog(); if (curScreen === "profile") paintAi(); });

$("btnHelp").addEventListener("click", () => show("help"));
$("btnHelpBack").addEventListener("click", () => show("profile"));

$("swAsk").addEventListener("click", () => toggle("ask"));
$("swFb").addEventListener("click", () => toggle("speakFb"));

$("voiceSel").addEventListener("change", () => {
  const lang = LANG_VOICE[getLang()] || "en";
  if (!state.settings.voices || typeof state.settings.voices !== "object") state.settings.voices = {};
  state.settings.voices[lang] = $("voiceSel").value;
  save();
  paintSettings();
});
$("btnVoiceTest").addEventListener("click", () => {
  Speech.prime();
  const lang = LANG_VOICE[getLang()] || "en";
  Speech.speak(t("set.voiceSample"), { lang: lang, rate: state.settings.rate });
});

Array.prototype.forEach.call($("segRate").children, b =>
  b.addEventListener("click", () => { state.settings.rate = parseFloat(b.dataset.r); save(); paintSettings(); }));

/* Both language pickers - on the intro screen and in Profile */
LANG_PICKERS.forEach(id =>
  Array.prototype.forEach.call($(id).children, b =>
    b.addEventListener("click", () => {
      Speech.stopAll();
      if (Dictation.active()) Dictation.abort();
      // Gujarati and Hindi load on first use (i18n.js loadLang) - from the cache, so offline too
      const tok = showLoader("load.lang");
      // A frame for the cover to show, then the whole app redraws under it
      Promise.all([loadLang(b.getAttribute("data-l")), Promise.race([nextFrame(), wait(120)])]).then(([got]) => {
        state.settings.lang = got;
        save();
        relocalize();
        hideLoader(tok);
      });
    })));

$("btnReset").addEventListener("click", () => {
  askDialog({ title: t("set.resetT"), body: t("set.resetList"), yes: t("set.resetYes"), danger: true })
    .then(ok => { if (ok) eraseEverything(); });
});

function eraseEverything() {
  state.courses = {};
  state.quiz = {};
  // state.quizTries stays: erasing scores must not hand back chapter attempts
  Streak.clear();
  delete state.quizRun;
  save();
  // Only pull a new question if practice is running - not on the briefing screen
  if (course && !$("scRun").hidden) { renderProgress(); pickQuestion(false); }
  renderBriefIfOpen();
  renderDash();
  paintSettings();       // the profile summary empties too
  toast(t("set.erased"));
}

$("btnSaveName").addEventListener("click", () => finishWelcome($("uname").value));
$("btnSkipName").addEventListener("click", () => { saveTrack(); goTab("stats"); });
$("uname").addEventListener("keydown", ev => {
  if (ev.key === "Enter") { ev.preventDefault(); finishWelcome($("uname").value); }
});
$("btnChangeName").addEventListener("click", openWelcome);

/* Intro screen - "Get started" asks for a name, "Maybe later" goes straight to
   Home */
$("btnGetStarted").addEventListener("click", () => { Speech.prime(); openWelcome(); });
$("btnMaybeLater").addEventListener("click", () => { Speech.prime(); goTab("stats"); });

$("btnStart").addEventListener("click", startInterview);
$("btnResume").addEventListener("click", resumeInterview);

/* The end-of-round summary */
function leaveSummary() {
  course = null;
  show("practice");
  renderDash();
}
$("btnSumBack").addEventListener("click", leaveSummary);
$("btnSumDone").addEventListener("click", leaveSummary);
$("btnSumAgain").addEventListener("click", () => {
  if (!course) return leaveSummary();
  startInterview();
});
// Just the skipped questions, as a short round of their own
$("btnSumRetry").addEventListener("click", () => {
  if (!course) return leaveSummary();
  const old = bucket(course.id).round;
  if (!old || !old.skipped.length) return;
  const r = newRound(course, old.skipped);
  r.done = old.done;                   // the summary still covers the whole round
  bucket(course.id).round = r;
  save();
  Speech.prime();
  openRun();
});
$("btnBriefBack").addEventListener("click", leaveCourse);
$("btnBack").addEventListener("click", leaveCourse);
$("btnSkip").addEventListener("click", () => {
  if (!course) return;
  if (Quiz.on()) {
    // Skipping on the last question ends the chapter
    Quiz.skip(current);
    if (Quiz.atLast()) leaveCourse();
    else pickQuestion(true);
    return;
  }
  skipQuestion();
});

/* The chapter quiz's own screens */
$("btnRepBack").addEventListener("click", () => Quiz.backToChapters());
$("btnRepAgain").addEventListener("click", () => Quiz.again());
$("btnRepDone").addEventListener("click", () => Quiz.backToChapters());
$("btnRepShare").addEventListener("click", () => Quiz.shareReport());
$("btnRepeat").addEventListener("click", () => {
  /* After the answer is marked, and in multiple choice (no mic to open after),
     only read the question again: the result, the four options and the Next
     button stay as they are. Going back to "asking" there hid Next and left
     the options locked - the student was stuck. */
  if (phase === "feedback" || quizMode() === "mcq") {
    Speech.cancelSpeech();
    sayQuestion(++askGen);
    return;
  }
  /* Both engines, not just the phone's recognition: in the interview the
     answer is usually being recorded (Dictation). Left running, it recorded
     the question being read out, and the mic "opening" again afterwards found
     it already open - no onLive, so the screen stayed on "opening the mic"
     and the student could not answer. The answer starts afresh after the
     replay. */
  stopListening();
  $("heard").textContent = "";
  setPhase("asking");
  /* Through sayQuestion, on the same generation counter as askQuestion. Repeating
     while the question is still being asked cancels that ask, and a cancelled ask
     that still held the current generation would fall back to English on top of
     this one - the same fault as skipping mid-sentence. */
  const gen = ++askGen;
  sayQuestion(gen).then(() => {
    if (gen !== askGen || phase !== "asking") return;
    /* The student asked to hear it and was answering already, so the mic opens
       again whether or not the phone reported the replay as heard - unlike the
       first ask (afterAsking), where a silent phone must not start recording. */
    if (inputMode === "speak" && canListen()) beginListen();
    else setPhase("ready");
  });
});

$("btnAct").addEventListener("click", () => {
  if (phase === "asking") { Speech.cancelSpeech(); beginListen(); return; }
  if (phase === "listening") {
    if (Dictation.active()) {
      /* The recording still has to travel and be transcribed, which is seconds,
         not milliseconds. Say so: an unexplained pause here reads as a crash. */
      setPhase("scoring");
      $("status").textContent = t("status.transcribing");

      const q = current, lang = getLang(), needsEn = qNeedsEnglish(current);
      /* Transcript only, for the word match: a book-quiz answer is taken
         down in the question's language (see answerLang). With AI marking
         the app's own language stays, because that call also writes the
         feedback in it. */
      const sttLang = q.quiz ? answerLang() : lang;
      const useText = txt => {
        const full = [dictationSeed, txt].filter(Boolean).join(" ").trim();
        $("heard").textContent = full;
        return full;
      };

      /* A voice was recorded but no words came back. Transcribed as English,
         an answer given in Gujarati can come back empty (and the other way
         round), so try the student's other language once before giving up -
         that costs seconds, not the answer. */
      const otherLang = sttLang === "en" ? (lang === "hi" ? "hi" : "gu") : "en";
      const transcribeOnly = payload => Dictation.transcribe(payload, sttLang)
        .then(txt => txt || (Judge.busy() ? "" : Dictation.transcribe(payload, otherLang)))
        .then(txt => {
          const full = useText(txt);
          if (full) return submit(full);
          notCaught();
        });

      Dictation.stop().then(payload => {
        if (!payload) return submit("");          // nothing was said

        /* With AI marking on, one call transcribes AND marks - a whole round
           trip less for the student to sit through. If it comes back empty,
           fall back to transcribing alone: that costs time, not the answer. */
        if (Judge.active() && !Quiz.on()) {
          return Judge.fromAudio(payload, q, course.mode, lang, needsEn).then(r => {
            if (r && r.text) return r.unmarked ? submit(useText(r.text)) : submit(useText(r.text), r);
            return transcribeOnly(payload);
          });
        }
        return transcribeOnly(payload);
      });
      return;
    }
    // Not `t`: that shadows the i18n t() for this whole block, and the
    // dictation branch above calls it.
    const said = Speech.stopListen(true);
    submit(said || $("heard").textContent);
    return;
  }
  if (phase === "feedback") {
    Speech.cancelSpeech();
    if (atLastQuestion()) {                // the end of the chapter / the round
      if (Quiz.on()) leaveCourse();
      else endRound();
      return;
    }
    pickQuestion(true);                    // the next question in the order
    return;
  }
  if (phase === "ready") { beginListen(); return; }
});

Array.prototype.forEach.call($("inModeSeg").children, b =>
  b.addEventListener("click", () => {
    const m = b.getAttribute("data-m");
    if (m === "speak") micOff = false;          // they want to try the mic again
    setInputMode(m);
    if (m === "type") $("ans").focus();
  }));

// Once: a second tap while marking, or on the result, would save the answer twice
$("btnCheck").addEventListener("click", () => {
  if (phase === "scoring" || phase === "feedback") return;
  submit($("ans").value);
});

/* ---------------- When a new version arrives ----------------
   sw.js serves scripts from the cache, so even once a new service worker takes
   over, an open page keeps running the old JS - the student would have to reopen
   the app themselves, and nobody does. So we refresh it for them.

   But never mid-answer: reloading while they are speaking loses everything they
   said. It happens only on leaving the interview. */
let swFresh = false;

function reloadIfIdle() {
  if (!swFresh) return;
  if (curScreen === "run" || curScreen === "brief") return;
  swFresh = false;
  location.reload();
}

if (navigator.serviceWorker) {
  navigator.serviceWorker.addEventListener("message", ev => {
    if (!ev.data || ev.data.type !== "sw-updated") return;
    swFresh = true;
    reloadIfIdle();
  });
}

$("btnClear").addEventListener("click", () => {
  $("heard").textContent = "";
  $("ans").value = "";
  if (phase === "listening") { stopListening(); setPhase("ready"); }
});

/* Mic and speaker both stop when the app goes to the background - for battery
   and for privacy. The question clock pauses too, so time spent with the app put
   away is never counted.

   Going hidden is not always the student walking away: with the wake lock
   unavailable or refused, Android's screen timeout lands here too, in the middle
   of an answer. So remember that we were listening, and pick the answer back up
   on return with everything heard so far - rather than silently dropping them on
   "Ready" having lost the rest of what they said. */
let micCutWhileHidden = false;

document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    qClockPause();

    /* Dictation is ONE recording for the whole answer, and unlike the
       SpeechRecognition path there is no interim text on screen to fall back
       on - tearing it down here would throw away everything the student has
       said so far. So leave it running: the browser suspends and resumes the
       capture itself, and what was already recorded survives. Only the speaker
       is stopped. */
    if (Dictation.active()) { Speech.cancelSpeech(); return; }

    micCutWhileHidden = phase === "listening";
    Speech.stopAll();
    if (phase === "listening" || phase === "asking") setPhase("ready");
  } else if (TABS.indexOf(curScreen) >= 0) {
    greetStreak();               // a new day since the app was last looked at
  } else if (!$("scRun").hidden) {
    qClockResume();
    if (micCutWhileHidden) {
      micCutWhileHidden = false;
      beginListen($("heard").textContent);
    }
  }
});

/* ---------------- Startup ---------------- */

loadState();
// The voice an instructor picked in Profile, per language ("" = automatic)
Speech.setChooser(lang => (state.settings.voices && state.settings.voices[lang]) || "");
/* Phones list their voices late. Repaint what depends on them when they
   arrive: the voice picker, if Profile is open, and the briefing - which says
   whether the question will be read aloud in the student's language, and
   would otherwise go on saying it will only be shown. */
if (window.speechSynthesis && window.speechSynthesis.addEventListener) {
  window.speechSynthesis.addEventListener("voiceschanged", () => {
    setTimeout(() => {
      if (curScreen === "profile") paintSettings();
      renderBriefIfOpen();
    }, 0);
  });
}

/* Where the app opens - also once the Worker says codes are not in use yet.
   No name yet: introduce the app first. Otherwise Home, new student or not:
   its empty card points the way to Practice. */
function firstScreen() {
  if (!state.user) show("splash");
  else goTab("stats");
  greetStreak();
}

/* The daily streak card - once a day, the first time the app opens on one of
   the three tabs. Also when a phone left open overnight is picked up again. */
function greetStreak() {
  if (TABS.indexOf(curScreen) < 0) return;
  Streak.greet();
}

function closeStreak() {
  Streak.close();
  if (curScreen === "stats") renderStats();
}
$("btnStreakGo").addEventListener("click", closeStreak);

/* Every screen starts hidden, so nothing shows until the chosen language's
   text is in (i18n.js loadLang - from the cache, a few milliseconds). */
function boot(lang) {
  state.settings.lang = lang;
  setLang(lang);
  hideLoader();          // the start-up "please wait" in index.html
  applyI18n();
  paintLang();
  paintSettings();
  renderDash();

  if (!Access.allowed()) {
    openAccess("");
    Access.probe().then(open => { if (open && curScreen === "access") firstScreen(); });
  } else firstScreen();

  // A chapter quiz the app was closed in the middle of: its answers become the
  // chapter's report card now, since the attempt was spent on them
  Quiz.recover().then(done => { if (done) toast(t("quiz.recovered")); });

  /* Not right at startup but slightly after, so the first screen paints first:
     ask the institute whether this phone is still allowed, and send it the
     results it has not had yet. A no-op while access codes are off. Then
     load the student's own trade's book in the background, so Chapter Quiz
     opens at once when they tap it. */
  setTimeout(() => {
    Access.recheck().then(() => {
      // The institute may have moved the student to another trade
      const before = state.settings.track;
      applyStudentTrade(Access.student());
      if (state.settings.track !== before) { save(); renderTiles(); }
      // Joined before enrollment was asked: ask it now
      if (accNeedsDetails() && curScreen !== "access" && curScreen !== "consent") show(curScreen);
      Access.flush();
      paintAssignments();
    }).catch(() => {});
    // The student's trade, and any trade with a chapter given to them, so the
    // names show in the app's language and the chapter opens at once
    const want = new Set(Access.assignments().map(a => a.course));
    const tc = trackCourse();
    if (tc) want.add(tc.id);
    want.forEach(cid => needContent(cid).then(paintAssignments, () => {}));
  }, 2500);
}

loadLang(state.settings.lang).then(boot);

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  });
}
