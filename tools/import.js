#!/usr/bin/env node
/* Trainers' spreadsheets into the app's question files.

     node tools/import.js questions.xlsx            write the files
     node tools/import.js questions.xlsx --dry-run  check only, write nothing
     node tools/import.js book.xlsx --replace       a book that already exists is rewritten
     node tools/import.js book.xlsx --out some/dir  write somewhere else, to compare first

   The templates are tools/templates/*.csv (open them in Excel or Google
   Sheets; keep the first row as it is). One file can hold several sheets:

   INTERVIEW QUESTIONS - a sheet with a `kw` column. Each row becomes a new
   question at the end of that course's bank (questions.js for "interview",
   bank-<course>.js otherwise). Existing questions are never changed here;
   ids must be new.
     course, id, cat, q, kw, must, gu, en, tip,
     q_gu, q_hi, gu_en, tip_en, gu_hi, tip_hi, cat_en, cat_hi, must_en, must_hi
     kw    key points, ";" between points, "|" between words for one point:
           door|guard; coolant|oil
     must  safety points, ";" between them, each "words = label":
           emergency stop|e-stop = ઇમરજન્સી સ્ટોપ બટન તપાસવું
           must_en / must_hi give the label's English and Hindi, same order,
           for a label the app does not know yet (i18n-content.js)
     cat_en / cat_hi the same for a new category
     (There is no needs_english column any more: whether an answer must be in
     English follows the app's language - English mode only - not the question.
     A sheet that still has one gets a warning, and the column is ignored.)

   A CHAPTER QUIZ BOOK - a sheet with a `chapter_no` column. The whole book is
   written as chapters-<course>.js, with mcq-<course>.js when wrong options
   are given. Rows of one chapter stay together, in book order.
     course, chapter_no, chapter_title, chapter_title_en, chapter_title_hi,
     topic, topic_en, topic_hi, q, a, q_en, a_en, q_hi, a_hi,
     wrong1, wrong2, wrong3, wrong1_en, wrong2_en, wrong3_en,
     wrong1_hi, wrong2_hi, wrong3_hi

   Every problem is reported with its sheet and row before anything is
   written. Afterwards run `node tools/build.js` and `node tools/test.js`. */
"use strict";

const fs = require("fs");
const path = require("path");
const { ROOT, sandbox, pageScripts, read } = require("./lib/sandbox");
const { readSheets } = require("./lib/sheet");

const args = process.argv.slice(2);
const file = args.find(a => !a.startsWith("--") && args[args.indexOf(a) - 1] !== "--out");
const dry = args.includes("--dry-run");
const replace = args.includes("--replace");
const outDir = args.includes("--out") ? path.resolve(args[args.indexOf("--out") + 1]) : ROOT;

if (!file) {
  console.log("Usage: node tools/import.js <file.xlsx|file.csv> [--dry-run] [--replace] [--out dir]\nTemplates: tools/templates/");
  process.exit(1);
}

const errors = [], warnings = [];
const err = (where, msg) => errors.push(where + ": " + msg);
const warn = (where, msg) => warnings.push(where + ": " + msg);

/* What the app knows today */
const app = sandbox(["i18n.js", "i18n-content.js", "courses.js"]);
pageScripts("index.html").filter(f => /^(questions|bank-[\w-]+)\.js$/.test(f)).forEach(app.load);
const COURSES = app.run("COURSES");
const CAT = app.run("CAT_I18N"), MUST = app.run("MUST_I18N");
const bankFile = id => id === "interview" ? "questions.js" : "bank-" + id + ".js";

/* The words students actually say are English (memory: English trade terms);
   the formal Gujarati and Hindi ones are flagged, not refused */
const FORMAL = ["સલામતી", "દર્દી", "દબાણ", "ચોકસાઈ", "સુરક્ષા", "सुरक्षा", "मरीज़", "मरीज", "रोगी", "दबाव"];
function checkWords(where, text) {
  const hit = FORMAL.filter(w => String(text || "").includes(w));
  if (hit.length) warn(where, "says " + hit.join(", ") + " - students say the English word (Safety, Patient, Pressure)");
}

const js = v => JSON.stringify(v);
const splitList = s => String(s || "").split(";").map(x => x.trim()).filter(Boolean);

/* ---------------- interview questions ---------------- */

function interviewRows(sheet, rows) {
  const byCourse = {};
  const newCats = {}, newMust = {};
  const seen = {};
  rows.forEach(r => {
    const at = sheet + " row " + r._row;
    const c = COURSES.find(x => x.id === r.course);
    if (!c) return err(at, "course «" + r.course + "» is not one of " + COURSES.map(x => x.id).join(", "));
    const id = Number(r.id);
    if (!Number.isInteger(id) || id <= 0) return err(at, "id must be a whole number");
    seen[c.id] = seen[c.id] || new Set(c.questions.map(q => q.id));
    if (seen[c.id].has(id)) return err(at, "id " + id + " is already used in " + bankFile(c.id));
    seen[c.id].add(id);
    ["cat", "q", "kw", "gu", "en", "tip"].forEach(k => { if (!r[k]) err(at, "needs " + k); });

    const kw = splitList(r.kw).map(g => g.split("|").map(w => w.trim().toLowerCase()).filter(Boolean)).filter(g => g.length);
    if (r.kw && !kw.length) err(at, "kw has no words");

    if (r.cat && !CAT[r.cat] && !newCats[r.cat]) {
      if (r.cat_en && r.cat_hi) newCats[r.cat] = { en: r.cat_en, hi: r.cat_hi };
      else err(at, "category «" + r.cat + "» is new - give cat_en and cat_hi");
    }

    const mustEn = splitList(r.must_en), mustHi = splitList(r.must_hi);
    const must = splitList(r.must).map((m, i) => {
      const eq = m.lastIndexOf("=");
      if (eq < 0) { err(at, "must «" + m + "» needs «words = label»"); return null; }
      const label = m.slice(eq + 1).trim();
      const words = m.slice(0, eq).split("|").map(w => w.trim().toLowerCase()).filter(Boolean);
      if (!MUST[label] && !newMust[label]) {
        if (mustEn[i] && mustHi[i]) newMust[label] = { en: mustEn[i], hi: mustHi[i] };
        else err(at, "safety point «" + label + "» is new - give its English and Hindi in must_en and must_hi");
      }
      return { kw: words, gu: label };
    }).filter(Boolean);

    [["q_gu", r.q_gu], ["gu", r.gu], ["tip", r.tip], ["q_hi", r.q_hi], ["gu_hi", r.gu_hi], ["tip_hi", r.tip_hi]]
      .forEach(([k, v]) => checkWords(at + " " + k, v));
    ["q_gu", "q_hi", "gu_en", "tip_en", "gu_hi", "tip_hi"].forEach(k => { if (!r[k]) warn(at, "no " + k + " - shown in Gujarati or English until it is added"); });
    if (/^(yes|true|1|y)$/i.test(r.needs_english || "")) {
      warn(at, "needs_english is no longer used - English is asked for in English mode only, on every question; ignored");
    }

    const i18n = {};
    if (r.q_gu) i18n.gu = { q: r.q_gu };
    if (r.q_hi || r.gu_hi || r.tip_hi) i18n.hi = Object.assign({}, r.q_hi && { q: r.q_hi }, r.gu_hi && { gu: r.gu_hi }, r.tip_hi && { tip: r.tip_hi });
    if (r.gu_en || r.tip_en) i18n.en = Object.assign({}, r.gu_en && { gu: r.gu_en }, r.tip_en && { tip: r.tip_en });

    const lines = ["{", "  id: " + id + ",", "  cat: " + js(r.cat) + ",", "  q: " + js(r.q) + ","];
    if (Object.keys(i18n).length) {
      lines.push("  i18n: {");
      const langs = Object.keys(i18n);
      langs.forEach((l, i) => lines.push("    " + l + ": { " + Object.keys(i18n[l]).map(k => k + ": " + js(i18n[l][k])).join(", ") + " }" + (i < langs.length - 1 ? "," : "")));
      lines.push("  },");
    }
    lines.push("  kw: " + js(kw) + ",");
    if (must.length) lines.push("  must: [" + must.map(m => "{ kw: " + js(m.kw) + ", gu: " + js(m.gu) + " }").join(", ") + "],");
    lines.push("  gu: " + js(r.gu) + ",", "  en: " + js(r.en) + ",", "  tip: " + js(r.tip));
    lines.push("}");
    (byCourse[c.id] = byCourse[c.id] || []).push({ id: id, text: lines.join("\n") });
  });
  return { byCourse, newCats, newMust };
}

function writeInterview(plan) {
  const out = [];
  Object.keys(plan.byCourse).forEach(cid => {
    const f = bankFile(cid);
    let src = read(f);
    const end = src.lastIndexOf("\n}\n]");
    if (end < 0) throw new Error(f + ": could not find the end of its questions list");
    src = src.slice(0, end) + "\n},\n" + plan.byCourse[cid].map(q => q.text).join(",\n") + src.slice(end + 2);
    // The general interview asks in a set order - a new id is added to the end of it
    if (cid === "interview") {
      src = src.replace(/(order:\s*\[)([^\]]*)\]/, (m, a, b) => a + b.trim() + ", " + plan.byCourse[cid].map(q => q.id).join(", ") + "]");
    }
    out.push([f, src, plan.byCourse[cid].length + " question(s) added"]);
  });
  const addMap = (name, map) => {
    if (!Object.keys(map).length) return;
    let src = (out.find(o => o[0] === "i18n-content.js") || [null, read("i18n-content.js")])[1];
    const start = src.indexOf("const " + name + " = {");
    const close = src.indexOf("\n};", start);
    if (start < 0 || close < 0) throw new Error("i18n-content.js: " + name + " not found");
    const rows = Object.keys(map).map(k => "  " + js(k) + ": { en: " + js(map[k].en) + ", hi: " + js(map[k].hi) + " }").join(",\n");
    src = src.slice(0, close).replace(/\s*$/, "") + ",\n" + rows + src.slice(close);
    const i = out.findIndex(o => o[0] === "i18n-content.js");
    if (i >= 0) out[i][1] = src; else out.push(["i18n-content.js", src, ""]);
    out.find(o => o[0] === "i18n-content.js")[2] += Object.keys(map).length + " new " + (name === "CAT_I18N" ? "categories" : "safety labels") + " ";
  };
  addMap("CAT_I18N", plan.newCats);
  addMap("MUST_I18N", plan.newMust);
  return out;
}

/* ---------------- chapter quiz books ---------------- */

function bookRows(sheet, rows) {
  const books = {};
  rows.forEach(r => {
    const at = sheet + " row " + r._row;
    const c = COURSES.find(x => x.id === r.course);
    if (!c) return err(at, "course «" + r.course + "» is not one of " + COURSES.map(x => x.id).join(", "));
    if (c.mode !== "technical") return err(at, "Chapter Quiz is for the trades, not «" + c.id + "»");
    if (!r.chapter_no) return err(at, "needs chapter_no");
    ["q", "a", "q_en", "a_en", "q_hi", "a_hi"].forEach(k => { if (!r[k]) err(at, "needs " + k); });
    ["q", "a", "q_hi", "a_hi"].forEach(k => checkWords(at + " " + k, r[k]));
    const b = books[c.id] = books[c.id] || { chapters: [], byNo: {} };
    let ch = b.byNo[r.chapter_no];
    if (!ch) {
      ch = b.byNo[r.chapter_no] = { no: r.chapter_no, title: r.chapter_title, en: r.chapter_title_en, hi: r.chapter_title_hi, qs: [] };
      b.chapters.push(ch);
      if (!ch.title || !ch.en || !ch.hi) err(at, "the first row of chapter " + r.chapter_no + " needs chapter_title, chapter_title_en and chapter_title_hi");
    } else if (ch.qs.length && b.chapters[b.chapters.length - 1] !== ch) {
      err(at, "chapter " + r.chapter_no + " is split up - keep its rows together");
    }
    const wrong = l => [1, 2, 3].map(n => r["wrong" + n + (l ? "_" + l : "")]).filter(Boolean);
    const opts = { gu: wrong(""), en: wrong("en"), hi: wrong("hi") };
    const given = Object.keys(opts).filter(l => opts[l].length);
    if (given.length && given.some(l => opts[l].length !== 3)) err(at, "wrong options: three in each language, or none");
    if (given.length && given.length !== 3) err(at, "wrong options: give them in gu, en and hi");
    const topic = r.topic ? (r.topic_en && r.topic_hi ? { gu: r.topic, en: r.topic_en, hi: r.topic_hi } : r.topic) : null;
    ch.qs.push({ t: topic, q: r.q, a: r.a, en: { q: r.q_en, a: r.a_en }, hi: { q: r.q_hi, a: r.a_hi }, opts: given.length === 3 ? opts : null });
  });
  return books;
}

function writeBook(cid, book) {
  const letter = cid[0];
  const ids = new Set();
  book.chapters.forEach(ch => {
    ch.id = letter + String(ch.no).replace(/[^\w]+/g, "-");
    if (ids.has(ch.id)) err(cid, "two chapters numbered " + ch.no);
    ids.add(ch.id);
  });
  const n = book.chapters.reduce((s, ch) => s + ch.qs.length, 0);
  const head = "/* " + cid + " - chapter quiz bank. MSA-VTC (Muniseva Ashram Vocational Training Centre).\n" +
    "   Written by tools/import.js from a trainer's spreadsheet; edit the sheet and\n" +
    "   import again, or edit here. One entry per chapter; t = the section, q = the\n" +
    "   question, a = the book answer, en / hi = the translations. */\n";
  const chapters = head + "registerChapters(" + js(cid) + ", [\n" + book.chapters.map(ch =>
    "{ id: " + js(ch.id) + ", no: " + js(ch.no) + ", title: " + js(ch.title) + ", titles: { en: " + js(ch.en) + ", hi: " + js(ch.hi) + " }, qs: [\n" +
    ch.qs.map(q => "  { " + (q.t ? "t: " + js(q.t) + ", " : "") + "q: " + js(q.q) + ", a: " + js(q.a) + ",\n" +
      "    en: { q: " + js(q.en.q) + ", a: " + js(q.en.a) + " },\n" +
      "    hi: { q: " + js(q.hi.q) + ", a: " + js(q.hi.a) + " } }").join(",\n") + "\n]}").join(",\n") + "\n]);\n";
  const out = [["chapters-" + cid + ".js", chapters, book.chapters.length + " chapters, " + n + " questions"]];
  if (book.chapters.some(ch => ch.qs.some(q => q.opts))) {
    const mcq = "/* " + cid + " - multiple-choice wrong options for the chapter quiz. MSA-VTC.\n" +
      "   Written by tools/import.js. Three per question and language, in the order of\n" +
      "   chapters-" + cid + ".js; null = none written yet. */\n" +
      "registerMcq(" + js(cid) + ", {\n" + book.chapters.map(ch => js(ch.id) + ": [\n" +
        ch.qs.map(q => "  " + (q.opts ? js(q.opts) : "null")).join(",\n") + "\n]").join(",\n") + "\n});\n";
    out.push(["mcq-" + cid + ".js", mcq, "multiple-choice options"]);
  }
  out.forEach(o => {
    if (fs.existsSync(path.join(ROOT, o[0])) && !replace && outDir === ROOT) err(o[0], "already exists - add --replace to rewrite this book");
  });
  return out;
}

/* ---------------- run ---------------- */

let sheets;
try { sheets = readSheets(path.resolve(file)); } catch (e) { console.error(e.message); process.exit(1); }

const writes = [];
let interview = { byCourse: {}, newCats: {}, newMust: {} };
const books = {};
Object.keys(sheets).forEach(name => {
  const rows = sheets[name];
  if (!rows.length) return;
  const cols = Object.keys(rows[0]);
  if (cols.includes("chapter_no")) Object.assign(books, bookRows(name, rows));
  else if (cols.includes("kw")) {
    const r = interviewRows(name, rows);
    Object.keys(r.byCourse).forEach(c => { interview.byCourse[c] = (interview.byCourse[c] || []).concat(r.byCourse[c]); });
    Object.assign(interview.newCats, r.newCats);
    Object.assign(interview.newMust, r.newMust);
  } else warn(name, "skipped - no kw or chapter_no column");
});

if (!errors.length) {
  try {
    writes.push(...writeInterview(interview));
    Object.keys(books).forEach(cid => writes.push(...writeBook(cid, books[cid])));
  } catch (e) { errors.push(e.message); }
}

warnings.forEach(w => console.log("  note  " + w));
if (errors.length) {
  errors.forEach(e => console.log("  FIX   " + e));
  console.log("\n" + errors.length + " problem(s) - nothing was written.");
  process.exit(1);
}
if (!writes.length) { console.log("Nothing to import."); process.exit(0); }
writes.forEach(([f, text, what]) => {
  if (!dry) { fs.mkdirSync(outDir, { recursive: true }); fs.writeFileSync(path.join(outDir, f), text); }
  console.log((dry ? "  would write " : "  wrote ") + path.relative(process.cwd(), path.join(outDir, f)) + (what ? " - " + what.trim() : ""));
});
if (!dry && outDir === ROOT) {
  console.log("\nNext: node tools/build.js && node tools/test.js" +
    (Object.keys(books).length ? "\n(a new book is picked up by tools/build.js - no <script> tag to add)" : ""));
}
