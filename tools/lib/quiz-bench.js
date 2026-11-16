/* The chapter-quiz checker, run over every book question in every language.

   For each question and each language it is written in:
     book    - the book answer, typed           -> must be "right"
     spoken  - the book answer as a phone's speech recogniser writes it down
               (no punctuation, no bullets, no line breaks, lower case)
                                                 -> must be "right"
     dunno   - "I don't know", in that language  -> must be "wrong"
     echo    - the question said back            -> "right" is a false pass
     other   - the next question's book answer   -> "right" is a false pass

   Returns the counts and the rates, so tools/test.js can hold them to a
   threshold and a change to quiz.js that makes the checker worse fails CI. */
"use strict";

const { sandbox } = require("./sandbox");

const DUNNO = { gu: "મને ખબર નથી", en: "I don't know", hi: "मुझे नहीं पता" };

function spokenForm(s) {
  return String(s).replace(/[•\n\r]+/g, " ").replace(/[.,;:!?()"'“”‘’\-–]+/g, " ")
    .replace(/\s+/g, " ").trim().toLowerCase();
}

function run(courses) {
  const sb = sandbox(["i18n.js", "i18n-content.js", "courses.js"]);
  courses.forEach(c => {
    sb.load("chapters-" + c + ".js");
    try { sb.load("mcq-" + c + ".js"); } catch (e) { /* optional */ }
  });
  sb.load("quiz.js");
  const T = sb.run("Quiz._test");
  const chaptersOf = cid => sb.run("getChapters(" + JSON.stringify(cid) + ")");

  const n = { book: 0, spoken: 0, dunno: 0, echo: 0, other: 0 };
  const bad = { book: 0, spoken: 0, dunno: 0, echo: 0, other: 0 };
  const echoPartial = { n: 0 };
  const misses = [];

  courses.forEach(cid => chaptersOf(cid).forEach(ch => ch.qs.forEach((b, i) => {
    const alts = T.versions(b);
    alts.forEach(v => {
      const q = { q: v.q, en: v.a, alts: alts, cid: cid, quiz: true };
      const check = (kind, ans, want) => {
        n[kind]++;
        const got = T.offline(ans, q).v;
        const ok = want === "right" ? got === "right" : want === "wrong" ? got === "wrong" : got !== "right";
        if (!ok) {
          bad[kind]++;
          if (misses.length < 40) misses.push(kind + " " + cid + "/" + ch.id + "#" + i + "." + v.lang + " -> " + got);
        }
        return got;
      };
      check("book", v.a, "right");
      check("spoken", spokenForm(v.a), "right");
      check("dunno", DUNNO[v.lang] || DUNNO.en, "wrong");
      if (check("echo", v.q, "not-right") === "partial") echoPartial.n++;
      const nb = ch.qs[(i + 1) % ch.qs.length];
      if (nb !== b) {
        const nv = T.versions(nb).filter(x => x.lang === v.lang)[0];
        if (nv && nv.a !== v.a) check("other", nv.a, "not-right");
      }
    });
  })));

  const total = Object.keys(n).reduce((s, k) => s + n[k], 0);
  const errors = Object.keys(bad).reduce((s, k) => s + bad[k], 0);
  const rate = k => n[k] ? bad[k] / n[k] : 0;
  return {
    total, errors, errorRate: total ? errors / total : 0,
    n, bad, rates: { book: rate("book"), spoken: rate("spoken"), dunno: rate("dunno"), echo: rate("echo"), other: rate("other") },
    echoPartial: echoPartial.n, misses
  };
}

module.exports = { run, spokenForm };

if (require.main === module) {
  const courses = process.argv.slice(2).length ? process.argv.slice(2) : ["cnc", "nursing"];
  const r = run(courses);
  const pct = x => (x * 100).toFixed(2) + "%";
  console.log("checks", r.total, "errors", r.errors, "rate", pct(r.errorRate));
  Object.keys(r.n).forEach(k => console.log(" ", k.padEnd(7), r.n[k], "bad", r.bad[k], pct(r.rates[k])));
  console.log("  echo marked partial:", r.echoPartial);
  r.misses.slice(0, 12).forEach(m => console.log("   ", m));
}
