/* Practice streak - the flame card at the top of the home tab, and the card
   that greets the student the first time the app opens each day.

   A day counts once the student has answered something that day: an
   interview question or a chapter-quiz question. Each such day is kept in
   state.streak.d, keyed by the phone's own date ("2026-12-11"):

     a = interview answers   c = chapter-quiz answers
     q = chapter quizzes finished   s = seconds spent answering

   They are kept apart from the scores because the chapter quiz keeps only a
   chapter's latest attempt - the days it was practised would be lost.
   state.streak.seen is the last day the greeting card was shown.

   Colours are taken from the two reference designs (Dec 2026):
     home card   coral  #fba870 -> #f0805a, number #22252d
     daily card  amber  #fd990b, inner flame #ffde08, number #121929,
                 button #f18412 -> #f09910 */
"use strict";

const Streak = (function () {

  const KEEP = 800;          // days kept - a little over two years
  const DOW = ["dl.mon", "dl.tue", "dl.wed", "dl.thu", "dl.fri", "dl.sat", "dl.sun"];

  /* ---------------- Dates ---------------- */

  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function keyOf(ts) {
    const d = new Date(ts);
    return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  }
  function parse(k) { const p = k.split("-"); return new Date(+p[0], +p[1] - 1, +p[2]).getTime(); }
  function startOfDay(ts) { const d = new Date(ts); d.setHours(0, 0, 0, 0); return d.getTime(); }
  /* By the calendar, not by 24 hours - a clock change must not skip a day */
  function addDays(ts, n) { const d = new Date(ts); d.setDate(d.getDate() + n); return d.getTime(); }
  function monday(ts) {
    const d = new Date(startOfDay(ts));
    d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
    return d.getTime();
  }

  /* ---------------- Keeping the days ---------------- */

  function bump(s, ts, field, n, secs) {
    const k = keyOf(ts);
    const r = s.d[k] || (s.d[k] = {});
    if (n) r[field] = (r[field] || 0) + n;
    if (secs > 0) r.s = (r.s || 0) + secs;
  }

  /* The first time this version runs: the days already on the phone - every
     interview answer, and each chapter's latest quiz */
  function seed(s) {
    const cap = v => (typeof v === "number" && v > 0) ? Math.min(v, Stats.MAX_SECS) : 0;
    allHistory().forEach(e => { if (e && e.ts) bump(s, e.ts, "a", 1, cap(e.secs)); });
    Object.keys(state.quiz || {}).forEach(cid => {
      const chs = state.quiz[cid] || {};
      Object.keys(chs).forEach(id => {
        const r = chs[id];
        if (!r || !r.ts) return;
        const said = (r.entries || []).filter(e => e && e.v && e.v !== "skip").length;
        bump(s, r.ts, "q", 1, 0);
        bump(s, r.ts, "c", said, 0);
      });
    });
  }

  function store() {
    if (!state.streak || typeof state.streak !== "object") state.streak = {};
    const s = state.streak;
    if (!s.d || typeof s.d !== "object") s.d = {};
    if (!s.v) { seed(s); s.v = 1; }
    return s;
  }

  /* Something was practised now. kind: "a" interview answer, "c" chapter-quiz
     answer, "q" a chapter quiz finished. The caller saves. */
  function mark(kind, secs) {
    const s = store();
    bump(s, Date.now(), kind, 1, secs || 0);
    const ks = Object.keys(s.d);
    if (ks.length > KEEP) ks.sort().slice(0, ks.length - KEEP).forEach(k => { delete s.d[k]; });
  }

  /* "Erase everything" and a new student - the days go with the scores. The
     day the greeting was shown stays, so it does not pop up again today. */
  function clear() {
    const seen = state.streak && state.streak.seen;
    state.streak = { d: {}, v: 1 };
    if (seen) state.streak.seen = seen;
  }

  /* ---------------- The numbers ---------------- */

  function summary(now) {
    now = now || Date.now();
    const s = store();
    const did = k => { const r = s.d[k]; return !!(r && ((r.a || 0) + (r.c || 0) + (r.q || 0)) > 0); };
    const today = startOfDay(now);
    const doneToday = did(keyOf(today));

    // Days in a row - through today, or through yesterday while today is still open
    let days = 0, cur = doneToday ? today : addDays(today, -1);
    while (did(keyOf(cur))) { days++; cur = addDays(cur, -1); }

    // The longest run there has ever been
    const keys = Object.keys(s.d).filter(did).sort();
    let longest = 0, run = 0, prev = null;
    keys.forEach(k => {
      run = (prev && keyOf(addDays(parse(prev), 1)) === k) ? run + 1 : 1;
      prev = k;
      if (run > longest) longest = run;
    });

    // Weeks in a row (Monday to Sunday) with at least one day of practice
    const wk = new Set(keys.map(k => keyOf(monday(parse(k)))));
    const thisMon = monday(now);
    let weeks = 0, w = wk.has(keyOf(thisMon)) ? thisMon : addDays(thisMon, -7);
    while (wk.has(keyOf(w))) { weeks++; w = addDays(w, -7); }

    // This week, Monday first
    const week = [];
    for (let i = 0; i < 7; i++) {
      const ts = addDays(thisMon, i);
      week.push({ ts: ts, dow: i, done: did(keyOf(ts)), today: ts === today, future: ts > today });
    }

    let answers = 0, quizzes = 0, secs = 0;
    keys.forEach(k => {
      const r = s.d[k];
      answers += (r.a || 0) + (r.c || 0);
      quizzes += r.q || 0;
      secs += r.s || 0;
    });

    return {
      days: days, longest: Math.max(longest, days), weeks: weeks, doneToday: doneToday,
      week: week, practised: keys.length, answers: answers, quizzes: quizzes,
      minutes: Math.round(secs / 60), any: keys.length > 0
    };
  }

  /* ---------------- Pictures ---------------- */

  /* The rounded flame of the home card - coral, with a white heart */
  function flameCoral() {
    return '<svg class="stkfl" viewBox="0 0 64 64" aria-hidden="true">' +
      '<defs><linearGradient id="stkgC" x1="0" y1="0" x2="0" y2="1">' +
        '<stop offset="0" stop-color="#fbaa72"/><stop offset="1" stop-color="#f07e58"/>' +
      "</linearGradient></defs>" +
      '<path d="M33 6c3 9 15 15 15 31 0 11-7 19-16 19s-16-8-16-19c0-7 3-12 7-16 0 5 2 9 5 10-1-9 1-17 5-25z" ' +
        'fill="url(#stkgC)" stroke="url(#stkgC)" stroke-width="5" stroke-linejoin="round"/>' +
      '<path d="M32 33c3 4 8 7 8 13 0 5-4 8-8 8s-8-3-8-8c0-6 5-9 8-13z" fill="#fff" stroke="#fff" ' +
        'stroke-width="3" stroke-linejoin="round"/>' +
      "</svg>";
  }

  /* The flame of the daily card - amber, with a yellow heart */
  function flameAmber() {
    return '<svg class="stkfl" viewBox="0 0 64 64" aria-hidden="true">' +
      '<defs><linearGradient id="stkgA" x1="0" y1="0" x2="0" y2="1">' +
        '<stop offset="0" stop-color="#f88d04"/><stop offset="1" stop-color="#fd990b"/>' +
      '</linearGradient><linearGradient id="stkgY" x1="0" y1="0" x2="0" y2="1">' +
        '<stop offset="0" stop-color="#ffc21a"/><stop offset="1" stop-color="#ffde08"/>' +
      "</linearGradient></defs>" +
      '<path d="M33 4c3 9 16 16 16 33 0 12-8 21-17 21S15 49 15 37c0-7 3-13 8-17 0 5 2 9 5 10-1-9 1-18 5-26z" ' +
        'fill="url(#stkgA)" stroke="url(#stkgA)" stroke-width="3" stroke-linejoin="round"/>' +
      '<path d="M32 30c4 5 10 9 10 17 0 6-5 10-10 10s-10-4-10-10c0-8 6-11 10-17z" fill="url(#stkgY)"/>' +
      "</svg>";
  }

  function tick() { return '<svg class="svi" aria-hidden="true"><use href="#i-check"/></svg>'; }

  /* ---------------- The home card ---------------- */

  function renderCard(el) {
    if (!el) return;
    const s = summary();
    const fn = typeof firstName === "function" ? firstName() : "";
    let sub;
    if (!s.weeks) sub = t("streak.start");
    else sub = fn ? t("streak.greatName", { name: fn }) : t("streak.great");

    const days = s.week.map(d => {
      const cls = d.done ? "done" : d.today ? "today" : d.future ? "future" : "missed";
      const label = esc(t(DOW[d.dow]));
      const inner = d.done ? tick() : new Date(d.ts).getDate();
      return '<div class="stkd ' + cls + '"><em>' + label + "</em><span>" + inner + "</span></div>";
    }).join("");

    const stat = (v, k) => "<div><i>" + esc(t(k)) + "</i><b>" + v + "</b></div>";

    el.innerHTML =
      '<div class="stkcard">' +
        '<div class="stkhalo">' + flameCoral() + "</div>" +
        '<div class="stknum">' + s.weeks + "</div>" +
        '<p class="stkt">' + esc(t(s.weeks === 1 ? "streak.week1" : "streak.weeks")) + "</p>" +
        '<p class="stks">' + esc(sub) + "</p>" +
        '<div class="stkweek" role="list" aria-label="' + esc(t("streak.thisWeek")) + '">' + days + "</div>" +
        '<div class="stkstats"><p>' + esc(t("streak.yourStats")) + "</p>" +
          '<div class="stkgrid">' +
            stat(s.practised, "streak.sDays") + stat(s.answers, "streak.sAnswers") +
            stat(s.quizzes, "streak.sQuizzes") + stat(s.minutes, "streak.sMinutes") +
          "</div>" +
        "</div>" +
      "</div>";
    return s;
  }

  /* ---------------- The daily card ---------------- */

  /* Shown once a day, the first time the app opens on a tab - and only to
     someone who has practised at least once. Returns true if it opened. */
  function greet() {
    const box = document.getElementById("streakDaily");
    if (!box || !box.hidden) return false;
    const st = store();
    const today = keyOf(Date.now());
    if (st.seen === today) return false;
    const s = summary();
    if (!s.any) return false;
    st.seen = today;
    save();
    paintDaily(s);
    box.hidden = false;
    document.body.classList.add("stkopen");
    const go = document.getElementById("btnStreakGo");
    if (go) try { go.focus({ preventScroll: true }); } catch (e) {}
    return true;
  }

  function paintDaily(s) {
    s = s || summary();
    document.getElementById("stkDailyFlame").innerHTML = flameAmber();
    document.getElementById("stkDailyNum").textContent = s.days;
    document.getElementById("stkDailyT").textContent = t(s.days === 1 ? "streak.day1" : "streak.days");
    document.getElementById("stkDailyS").textContent =
      t(s.doneToday ? "streak.keepGoing" : s.days ? "streak.keepAlive" : "streak.startNew");
    document.getElementById("stkDailyWeek").innerHTML = s.week.map(d => {
      const cls = d.today ? (d.done ? "today done" : "today") : d.done ? "done" : "";
      const inner = d.done && !d.today ? tick() : esc(t(DOW[d.dow]));
      return '<span class="stkc ' + cls + '" role="listitem" aria-label="' + esc(t(DOW[d.dow])) +
        (d.done ? " ✓" : "") + '">' + inner + "</span>";
    }).join("");
    document.getElementById("stkDailyLong").innerHTML = esc(t("streak.longest")) + " <b>" +
      esc(t(s.longest === 1 ? "streak.oneDay" : "streak.nDays", { n: s.longest })) + "</b>";
  }

  function isOpen() {
    const box = document.getElementById("streakDaily");
    return !!(box && !box.hidden);
  }

  function close() {
    const box = document.getElementById("streakDaily");
    if (!box || box.hidden) return;
    box.hidden = true;
    document.body.classList.remove("stkopen");
  }

  /* The language changed while the card was open */
  function relocalize() { if (isOpen()) paintDaily(); }

  return { mark, clear, summary, renderCard, greet, close, isOpen, relocalize, keyOf };
})();

if (typeof module !== "undefined" && module.exports) module.exports = { Streak };
