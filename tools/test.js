#!/usr/bin/env node
/* Every check that can run without a phone, in one command:

     node tools/test.js            all of them (about half a minute)
     node tools/test.js --quick    skip the chapter-quiz benchmark

   CI (.github/workflows/check.yml) runs this and tools/build.js --check on
   every push. No packages: the app's own files are loaded the way a page
   loads them (tools/lib/sandbox.js). */
"use strict";

const { sandbox, pageScripts, read } = require("./lib/sandbox");

let passed = 0, failed = 0;
function check(ok, name, detail) {
  if (ok) { passed++; console.log("  ok    " + name); }
  else { failed++; console.log("  FAIL  " + name + (detail ? "\n        " + String(detail).split("\n").join("\n        ") : "")); }
}
function section(name) { console.log("\n" + name); }
const list = (a, n) => a.slice(0, n || 12).join(", ") + (a.length > (n || 12) ? " … (" + a.length + ")" : "");

/* ---------------- 1. The build is current ---------------- */

section("Build");
{
  const r = require("./build").build(true);
  check(!r.stale.length, "content-index.js and sw.js are up to date", r.stale.length && "run `node tools/build.js`: " + r.stale.join(", "));
}

/* ---------------- Spoken text: no "asterisk" ---------------- */

section("Spoken text");
{
  const g = global.window;
  global.window = global.window || {};
  const { Speech } = require("../speech.js");
  if (g === undefined) delete global.window;
  const say = Speech.plainForVoice;
  const cases = [
    ["**Safety first.** Always wear *gloves* and `PPE`.", "Safety first. Always wear gloves and PPE."],
    ["Next time:\n- mention the **fuse**\n* say why it trips", "Next time: mention the fuse. say why it trips."],
    ["## Advice\nSpeak slowly", "Advice. Speak slowly."],
    ["See [this guide](https://x.y/z) first.", "See this guide first."],
    ["5 * 3 = 15", "5 \u00d7 3 = 15."],
    ["\u0ab8\u0ab2\u0abe\u0aae\u0aa4\u0ac0 **Safety** gloves\u0964", "\u0ab8\u0ab2\u0abe\u0aae\u0aa4\u0ac0 Safety gloves\u0964"],
    ["Plain sentence, it stays the same.", "Plain sentence, it stays the same."]
  ];
  cases.forEach(([inp, want]) => {
    const got = say(inp);
    check(got === want, "said as: " + JSON.stringify(want), "got " + JSON.stringify(got));
  });
}

/* ---------------- Practice streak ---------------- */

section("Streak");
{
  const at = (y, m, d, h) => new Date(y, m - 1, d, h == null ? 12 : h).getTime();
  const hist = [{ ts: at(2026, 11, 2), secs: 90 }, { ts: at(2026, 11, 2, 18), secs: 30 }];
  const sb = sandbox(["streak.js"], { allHistory: () => hist, Stats: { MAX_SECS: 600 }, save() {} });
  const S = sb.run("Streak");
  const st = sb.ctx.state;
  st.quiz = { cnc: { ch1: { ts: at(2026, 11, 3), entries: [{ v: "right" }, { v: "skip" }, { v: "wrong" }] } } };
  const days = list => { st.streak = { v: 1, d: {} }; list.forEach(k => { st.streak.d[k] = { a: 1 }; }); };
  const FRI = at(2026, 12, 11);      // a Friday; that week starts Monday 7 Dec

  // Seeded once from what is already on the phone
  st.streak = undefined;
  let s = S.summary(FRI);
  check(s.practised === 2 && s.answers === 4 && s.quizzes === 1 && s.minutes === 2,
    "first run counts the answers and chapter quizzes already saved", JSON.stringify(s));

  days(["2026-12-08", "2026-12-09", "2026-12-10"]);
  s = S.summary(FRI);
  check(s.days === 3 && !s.doneToday, "today still open: the streak runs to yesterday", JSON.stringify(s));
  days(["2026-12-08", "2026-12-09", "2026-12-10", "2026-12-11"]);
  check(S.summary(FRI).days === 4 && S.summary(FRI).doneToday, "practised today: today counts");
  days(["2026-12-08", "2026-12-09"]);
  check(S.summary(FRI).days === 0, "a missed day ends the streak");
  days(["2026-11-28", "2026-11-29", "2026-11-30", "2026-12-01", "2026-12-02", "2026-12-10", "2026-12-11"]);
  s = S.summary(FRI);
  check(s.longest === 5 && s.days === 2, "longest streak crosses a month end", JSON.stringify(s));
  days(["2026-11-24", "2026-12-03", "2026-12-07"]);
  check(S.summary(FRI).weeks === 3, "three weeks in a row with practice");
  days(["2026-11-24", "2026-12-03"]);
  check(S.summary(FRI).weeks === 2, "this week still open: the week streak runs to last week");
  days(["2026-11-17", "2026-12-03"]);
  check(S.summary(FRI).weeks === 1, "a week with no practice ends the week streak");
  s = S.summary(FRI);
  check(s.week.length === 7 && s.week[0].dow === 0 && s.week[4].today && s.week[5].future && s.week[3].done === false,
    "this week runs Monday to Sunday, today is Friday");

  st.streak.seen = "2026-12-11";
  S.clear();
  check(!Object.keys(st.streak.d).length && st.streak.seen === "2026-12-11", "erasing keeps the day the card was shown");
  S.mark("c", 45);
  const k = S.keyOf(Date.now());
  check(st.streak.d[k].c === 1 && st.streak.d[k].s === 45, "an answer marks today, with its time");
}

/* ---------------- 2. Interface text in three languages ---------------- */

section("Interface text");
const lang = sandbox(["i18n.js", "i18n-gu.js", "i18n-hi.js"]);
const STR = lang.run("STRINGS");
{
  // Text that is the same in every language on purpose
  const SAME_EVERYWHERE = new Set(["quiz.org"]);
  const en = Object.keys(STR.en);
  ["gu", "hi"].forEach(l => {
    const have = new Set(Object.keys(STR[l]));
    const missing = en.filter(k => !have.has(k) && !SAME_EVERYWHERE.has(k));
    const extra = [...have].filter(k => !(k in STR.en));
    check(!missing.length, l + ": every English key is translated", "missing: " + list(missing));
    check(!extra.length, l + ": no key that English lacks", "extra: " + list(extra));
    const vars = s => (String(s).match(/\{[a-zA-Z]+\}/g) || []).sort().join(" ");
    const bad = en.filter(k => k in STR[l] && vars(STR.en[k]) !== vars(STR[l][k]));
    check(!bad.length, l + ": the same {placeholders} as English", "differ: " + list(bad));
  });

  // Every key the page or the scripts name literally exists
  const html = read("index.html");
  const htmlKeys = Array.from(html.matchAll(/data-i18n(?:-ph|-aria)?="([^"]+)"/g), m => m[1]);
  const js = ["app.js", "quiz.js", "stats.js", "streak.js", "roadmap.js", "scoring.js", "judge.js", "access.js"].map(read).join("\n");
  // Only a complete key: one followed by `+` ("ai.chip" + state) is built at run time
  const jsKeys = Array.from(js.matchAll(/\bt(?:In\([^,]+,)?\(\s*"([a-zA-Z][\w.]*\.[\w.]+)"\s*[,)]/g), m => m[1]);
  const unknown = [...new Set(htmlKeys.concat(jsKeys))].filter(k => !(k in STR.en));
  check(!unknown.length, "every key in index.html and the scripts exists", "unknown: " + list(unknown));
}

/* ---------------- 3. Question banks ---------------- */

section("Interview question banks");
const app = sandbox(["i18n.js", "i18n-content.js", "courses.js"]);
pageScripts("index.html").filter(f => /^(questions|bank-[\w-]+)\.js$/.test(f)).forEach(app.load);
{
  const courses = app.run("COURSES");
  const CAT = app.run("CAT_I18N"), MUST = app.run("MUST_I18N"), CI = app.run("COURSE_I18N");
  const probs = [];
  courses.forEach(c => {
    if (!CI[c.id] || !CI[c.id].en || !CI[c.id].hi) probs.push(c.id + ": no COURSE_I18N row");
    const ids = new Set();
    c.questions.forEach(q => {
      const at = c.id + "#" + q.id;
      if (ids.has(q.id)) probs.push(at + ": id used twice");
      ids.add(q.id);
      if (!q.q || !q.en) probs.push(at + ": needs q and en");
      if (!Array.isArray(q.kw) || !q.kw.length || q.kw.some(g => !Array.isArray(g) || !g.length)) probs.push(at + ": kw must be a list of word groups");
      if (!CAT[q.cat] || CAT[q.cat].en == null || CAT[q.cat].hi == null) probs.push(at + ": category «" + q.cat + "» not in CAT_I18N");
      (q.must || []).forEach(m => { if (!MUST[m.gu]) probs.push(at + ": safety point «" + m.gu + "» not in MUST_I18N"); });
    });
    if (Array.isArray(c.order)) {
      const lost = c.order.filter(id => !c.questions.some(q => q.id === id));
      const never = c.questions.filter(q => c.order.indexOf(q.id) < 0).map(q => q.id);
      if (lost.length) probs.push(c.id + ": order names missing ids " + lost.join(","));
      if (never.length) probs.push(c.id + ": ids never asked (not in order) " + never.join(","));
    }
  });
  check(!probs.length, courses.length + " courses, " + courses.reduce((n, c) => n + c.questions.length, 0) + " questions are well formed", probs.join("\n"));
  const tips = [];
  courses.forEach(c => c.questions.forEach(q => {
    ["en", "hi"].forEach(l => { if (!(q.i18n && q.i18n[l] && q.i18n[l].tip)) tips.push(c.id + "#" + q.id + "." + l); });
  }));
  // Reported, not failed: the plan's item 2.4 is trainers' work
  console.log("  info  tips still in Gujarati only: " + tips.length);
}

/* ---------------- 4. Chapter Quiz books ---------------- */

section("Chapter Quiz books");
{
  const idx = sandbox(["content-index.js"]).run("CONTENT_INDEX");
  Object.keys(idx).forEach(cid => {
    const sb = sandbox(["courses.js"]);
    sb.run("var __raw = {}; var __reg = registerChapters; registerChapters = function (c, l) { __raw[c] = l; return __reg(c, l); };");
    idx[cid].files.forEach(sb.load);
    const raw = sb.run("__raw[" + JSON.stringify(cid) + "]");
    const MCQ = sb.run("MCQ[" + JSON.stringify(cid) + "]") || {};
    const probs = [];
    const chIds = new Set();
    let n = 0;
    raw.forEach(ch => {
      if (chIds.has(ch.id)) probs.push(ch.id + ": chapter id used twice");
      chIds.add(ch.id);
      if (!ch.titles || !ch.titles.en || !ch.titles.hi) probs.push(ch.id + ": needs titles.en and titles.hi");
      ch.qs.forEach((b, i) => {
        n++;
        const at = ch.id + "#" + i;
        if (!b.q || !b.a) probs.push(at + ": needs q and a");
        ["en", "hi"].forEach(l => { if (!(b[l] && b[l].q && b[l].a)) probs.push(at + ": no " + l + " translation"); });
      });
      const rows = MCQ[ch.id];
      if (rows) {
        if (rows.length !== ch.qs.length) probs.push(ch.id + ": mcq has " + rows.length + " rows for " + ch.qs.length + " questions");
        rows.forEach((r, i) => {
          if (!r) return;
          ["gu", "en", "hi"].forEach(l => {
            const right = l === "gu" ? ch.qs[i] && ch.qs[i].a : ch.qs[i] && ch.qs[i][l] && ch.qs[i][l].a;
            if (!Array.isArray(r[l]) || r[l].length !== 3) probs.push(ch.id + "#" + i + "." + l + ": needs 3 wrong options");
            else if (right && r[l].some(x => String(x).trim() === String(right).trim())) probs.push(ch.id + "#" + i + "." + l + ": a wrong option is the book answer");
          });
        });
      }
    });
    check(!probs.length, cid + ": " + raw.length + " chapters, " + n + " questions, every one in gu/en/hi with its options", list(probs, 20));
  });
}

/* ---------------- 5. Offline interview marking ---------------- */

section("Offline interview marking (the cases in tools/scoring-test.html)");
{
  const S = sandbox(["i18n.js", "i18n-content.js", "courses.js"]);
  pageScripts("index.html").filter(f => /^(questions|bank-[\w-]+)\.js$/.test(f)).forEach(S.load);
  S.load("scoring.js");
  const courses = S.run("COURSES");
  const scoreAnswer = S.run("scoreAnswer");
  const cnc = courses.filter(c => c.id === "cnc")[0];
  const q1 = cnc.questions.filter(q => q.id === 1)[0];
  const q5 = cnc.questions.filter(q => q.id === 5)[0];
  const sc = (txt, q, mode) => scoreAnswer(txt, q || q5, mode || "technical");

  let worst = null, falseSafety = [], falseFlag = [];
  courses.forEach(c => c.questions.forEach(q => {
    if (!q.en) return;
    const r = sc(q.en, q, c.mode);
    if (!worst || r.overall < worst.overall) worst = { overall: r.overall, at: c.id + "#" + q.id };
    if (r.missingMust.length) falseSafety.push(c.id + "#" + q.id);
    if (r.offTopic || r.noAnswer) falseFlag.push(c.id + "#" + q.id);
  }));
  check(worst.overall >= 7.5, "every model answer scores 7.5 or more", "lowest " + worst.overall + " at " + worst.at);
  check(!falseSafety.length, "no model answer trips the safety gate", list(falseSafety));
  check(!falseFlag.length, "no model answer is called off-topic or «don't know»", list(falseFlag));

  const salad = sc("feed speed tool fast finish");
  check(salad.overall < 5.5, "a bare keyword list scores under 5.5", salad.overall);
  const dk = sc("I do not know about feed rate but I will learn it");
  check(dk.overall <= 2 && dk.noAnswer, "«I don't know» scores 2 or less", dk.overall);
  check(sc("feedback feedback feedback").stats.coverage === 0, "«feedback» does not count as «feed»");
  check(sc("my programme comment summer").stats.coverage === 0, "«programme», «comment», «summer» do not count as «mm»");
  const honest = sc("I do not know the exact number but feed rate is how fast the tool moves into the job in mm per minute and cutting speed is the spindle rpm");
  check(honest.overall >= 7.5 && !honest.noAnswer, "«not sure of the number, but…» is a good answer", honest.overall);
  const infl = sc("The tool feeds into the job at a set rate and the spindle speed decides how fast it rotates in mm per minute for a good finish");
  check(infl.stats.coverage === 100, "«feeds», «rotates» count", infl.stats.coverage);
  const shortOk = sc("Cutting speed is the spindle rotation speed. Feed rate is how fast the tool moves into the job.");
  check(shortOk.overall >= 7.5, "a short correct technical answer scores 7.5+", shortOk.overall);
  const noPPE = sc("I close all the guards and doors, I check the coolant level, I check the tool is tight in the holder and the job is clamped in the vice, then I verify the program and zero offset.", q1);
  check(noPPE.missingMust.length === 2 && noPPE.overall <= 6, "missing e-stop and PPE caps the score at 6", noPPE.overall);
  check(!sc(q1.en, q1).missingMust.length, "the full safety answer passes the gate");
}

/* ---------------- 6. The chapter-quiz checker ---------------- */

if (!process.argv.includes("--quick")) {
  section("Chapter-quiz checker, over every book answer in every language");
  const idx = sandbox(["content-index.js"]).run("CONTENT_INDEX");
  const r = require("./lib/quiz-bench").run(Object.keys(idx));
  const pct = x => (x * 100).toFixed(2) + "%";
  /* Thresholds a little above what it does today (16 Nov 2026: 48 errors in
     14,706 checks, 0.33%). A change that makes the checker worse fails here;
     one that makes it better should lower them. */
  check(r.bad.book === 0, "the book answer, typed, is always right", r.misses.filter(m => /^book/.test(m)).join("\n"));
  check(r.bad.dunno === 0, "«I don't know» is always wrong");
  check(r.rates.spoken <= 0.005, "the book answer as speech recognition writes it is right (" + pct(1 - r.rates.spoken) + ")", "limit 99.5%");
  check(r.rates.echo <= 0.003, "the question said back is not passed (" + pct(r.rates.echo) + " passed)", "limit 0.3%");
  check(r.rates.other <= 0.015, "another question's answer is not passed (" + pct(r.rates.other) + " passed)", "limit 1.5%");
  check(r.errorRate <= 0.004, "overall " + r.errors + " errors in " + r.total + " checks (" + pct(r.errorRate) + ")", "limit 0.4%");
}

/* ---------------- Notifications (notes.js) ---------------- */

section("Notifications");
{
  const store = {};
  global.localStorage = { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } };
  delete require.cache[require.resolve("../notes.js")];
  const { Notes } = require("../notes.js");
  let calls = 0;
  Notes.onChange(() => { calls++; });
  check(Notes.list().length === 0 && Notes.unread() === 0, "notes: empty to start");
  check(Notes.add("access", "no_access") === true && Notes.unread() === 1, "notes: a refusal adds one unread note");
  check(Notes.add("access", "code_changed") === false && Notes.list().length === 1 && Notes.list()[0].why === "code_changed",
    "notes: a second refusal moves the unread note up instead of copying it");
  Notes.markAllRead();
  check(Notes.unread() === 0, "notes: opening the list marks them seen");
  check(Notes.add("access", "no_access") === true && Notes.list().length === 2, "notes: a refusal after that is a new note");
  check(JSON.parse(store["ip.notes.v1"]).length === 2, "notes: kept on the phone");
  check(calls >= 4, "notes: the bell is told of every change");
  for (let i = 0; i < 60; i++) { Notes.add("k" + i, ""); }
  check(Notes.list().length === 50, "notes: at most 50 kept");
  Notes.clear();
  check(Notes.list().length === 0 && Notes.unread() === 0, "notes: Clear all empties the list");
  ["note.title", "note.titleN", "note.clear", "note.emptyT", "note.empty", "note.access.t", "note.access.b", "acc.err.need_code"].forEach(k => {
    ["i18n.js", "i18n-gu.js", "i18n-hi.js"].forEach(f => {
      check(read(f).indexOf('"' + k + '"') >= 0, f + " has " + k);
    });
  });
}

/* ---------------- 7. The Worker's pure parts ---------------- */

(async () => {
  section("Worker");
  try {
    const groq = await import("../backend/worker/groq.js");
    const good = groq.shapeMarks({ classification: "answered", scores: { communication: 7, sentences: 8, thought: 6, speechGrammar: 7, accuracy: 9, coherence: 7 }, overall: 7.5, advice: "Good." });
    check(good && good.overall === 7.5, "groq: a well-formed reply is accepted");
    check(groq.shapeMarks({ scores: { communication: 7 }, overall: 5, advice: "x" }) === null, "groq: a reply missing a criterion is refused");
    const audio = await import("../backend/worker/audio.js");
    const fd = new FormData();
    fd.append("meta", JSON.stringify({ lang: "gu", question: "Q?" }));
    fd.append("audio", new Blob([new Uint8Array([82, 73, 70, 70, 1, 2, 3])], { type: "audio/wav" }), "a.wav");
    const req = new Request("https://x/answer", { method: "POST", body: fd });
    const body = await audio.readAudioBody(req);
    check(body && body.lang === "gu" && body.mimeType === "audio/wav" && body.bytes.length === 7, "audio: a multipart upload is read with its metadata");
    const legacy = await audio.readAudioBody(new Request("https://x/answer", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ audio: btoa("RIFFabc"), mimeType: "audio/wav", lang: "en" })
    }));
    check(legacy && legacy.bytes.length === 7 && legacy.lang === "en", "audio: the older base64 JSON upload still works");
    check(audio.toBase64(new Uint8Array([1, 2, 3, 250])) === btoa(String.fromCharCode(1, 2, 3, 250)), "audio: base64 matches btoa");

    // Sign-up: student or visitor, and a student's enrollment month and trade
    const stu = await import("../backend/worker/students.js");
    const ym = new Date(Date.now() + 5.5 * 3600000).toISOString().slice(0, 7);
    const ok = stu.cleanSignup({ category: "student", enroll: ym, trade: "cnc" });
    check(ok.category === "student" && ok.enroll === ym && ok.trade === "cnc", "signup: a student with this month and a trade is accepted");
    check(stu.cleanSignup({ category: "student", trade: "cnc" }).error === "need_enroll", "signup: a student without enrollment is refused");
    check(stu.cleanSignup({ category: "student", enroll: "2026-13", trade: "cnc" }).error === "need_enroll", "signup: month 13 is refused");
    check(stu.cleanSignup({ category: "student", enroll: (+ym.slice(0, 4) + 1) + "-01", trade: "cnc" }).error === "need_enroll", "signup: a month still to come is refused");
    check(stu.cleanSignup({ category: "student", enroll: ym, trade: "interview" }).error === "need_trade", "signup: General Interview is not a trade");
    check(stu.cleanSignup({ category: "student", enroll: ym }).error === "need_trade", "signup: a student without a trade is refused");
    const vis = stu.cleanSignup({ category: "visitor", enroll: "junk", trade: "cnc" });
    check(vis.category === "visitor" && !vis.enroll && !vis.trade, "signup: a visitor needs neither, and gets no trade");
    check(stu.cleanSignup({}).error === "need_enroll", "signup: no category means student, who must give enrollment");

    // vLLM (our own server): off without both secrets, then a stubbed fetch
    const vllm = await import("../backend/worker/vllm.js");
    check(vllm.vllmChatModels({ VLLM_URL: "https://llm.x" }).length === 0, "vllm: off without VLLM_API_KEY");
    const venv = { VLLM_URL: "https://llm.x/v1/", VLLM_API_KEY: "k" };
    check(vllm.vllmChatModels(venv)[0] === "google/gemma-4-E4B-it", "vllm: default model name");
    const realFetch = globalThis.fetch;
    const marks = { classification: "answered", scores: { communication: 7, sentences: 8, thought: 6, speechGrammar: 7, accuracy: 9, coherence: 7 }, overall: 7, missed: [], advice: "Good." };
    let sent = null;
    const reply = (status, content) => async (url, init) => {
      sent = { url: url, init: init };
      return new Response(JSON.stringify({ choices: [{ message: { content: content } }] }), { status: status });
    };
    try {
      globalThis.fetch = reply(200, JSON.stringify(marks));
      let r = await vllm.vllmMark(venv, "m", "prompt", 2000);
      const req = JSON.parse(sent.init.body);
      check(sent.url === "https://llm.x/v1/chat/completions" && sent.init.headers.Authorization === "Bearer k", "vllm: right address and key");
      check(req.response_format && req.response_format.type === "json_schema", "vllm: asks for guided JSON");
      check(r.ok && r.data.overall === 7, "vllm: a well-formed reply is accepted");
      globalThis.fetch = reply(200, "```json\n" + JSON.stringify(marks) + "\n```");
      r = await vllm.vllmMark(venv, "m", "prompt", 2000);
      check(r.ok, "vllm: a fenced reply is still read");
      globalThis.fetch = reply(530, "");
      r = await vllm.vllmMark(venv, "m", "prompt", 2000);
      check(!r.ok && r.quota && r.quota.retryS === 120, "vllm: desktop off rests the server for two minutes");
      globalThis.fetch = async () => { throw new Error("refused"); };
      r = await vllm.vllmMark(venv, "m", "prompt", 2000);
      check(!r.ok && r.quota, "vllm: unreachable rests the server");
    } finally {
      globalThis.fetch = realFetch;
    }
  } catch (e) {
    check(false, "worker modules load", e.stack || e.message);
  }

  console.log("\n" + passed + " passed, " + failed + " failed");
  process.exit(failed ? 1 : 0);
})();
