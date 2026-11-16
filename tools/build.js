#!/usr/bin/env node
/* Writes the two files that have to agree with everything else, so nobody has
   to keep them in step by hand:

     content-index.js  which trade has a book, its files, and how many
                       chapters it shows (courses.js needContent reads it)
     sw.js             the list of files a phone caches (ASSETS) and the cache
                       name (CACHE), which is a hash of their contents - any
                       change to any file gives a new version, so installed
                       phones always pick it up

   Run it after changing anything the app loads:

     node tools/build.js           rewrite both files
     node tools/build.js --check   change nothing; fail if either is out of date
                                   (what CI runs)

   No packages, no bundler - the app stays plain files. */
"use strict";

const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const { ROOT, sandbox, pageScripts, exists, read, write } = require("./lib/sandbox");

/* ---------------- content-index.js ---------------- */

function contentIndex() {
  const books = fs.readdirSync(ROOT).filter(f => /^chapters-[a-z0-9]+\.js$/.test(f)).sort();
  const index = {};
  books.forEach(f => {
    const sb = sandbox(["courses.js"]);
    sb.load(f);
    const ids = sb.run("Object.keys(CHAPTERS)");
    if (ids.length !== 1) throw new Error(f + " should register exactly one course, found " + ids.join(", "));
    const cid = ids[0];
    if (f !== "chapters-" + cid + ".js") throw new Error(f + " registers course " + cid + " - name the file chapters-" + cid + ".js");
    const files = [f];
    if (exists("mcq-" + cid + ".js")) files.push("mcq-" + cid + ".js");
    index[cid] = { chapters: sb.run("getChapters(" + JSON.stringify(cid) + ").length"), files: files };
  });
  const body = Object.keys(index).map(k => "  " + JSON.stringify(k) + ": " + JSON.stringify(index[k])).join(",\n");
  return {
    index,
    text: "/* Written by tools/build.js - do not edit by hand; run `node tools/build.js`.\n" +
          "   Each trade's book: the files to load (courses.js needContent) and how\n" +
          "   many chapters its tile shows before the book is loaded. */\n" +
          "\"use strict\";\n\nconst CONTENT_INDEX = {\n" + body + "\n};\n"
  };
}

/* ---------------- sw.js ---------------- */

/* Everything a phone needs offline: the page, every script it loads, every
   file loaded later (languages, books, the recorder's worklet), the manifest
   and every image the page or the manifest names. */
function assetList(index) {
  const html = read("index.html");
  const scripts = pageScripts("index.html");
  const later = ["i18n-gu.js", "i18n-hi.js", "dictation-worklet.js"].filter(exists);
  const books = [].concat(...Object.keys(index).map(k => index[k].files));
  const images = Array.from(html.matchAll(/(?:src|href)="\.\/([^"]+\.(?:png|jpg|jpeg|svg|webp))"/g), m => m[1]);
  // and any image a script names ("./interviewer.jpg" in avatar.js)
  scripts.forEach(f => {
    for (const m of read(f).matchAll(/["']\.\/([\w.-]+\.(?:png|jpg|jpeg|svg|webp))["']/g)) images.push(m[1]);
  });
  const manifest = JSON.parse(read("manifest.webmanifest"));
  (manifest.icons || []).forEach(i => images.push(i.src.replace(/^\.\//, "")));
  const files = ["index.html"].concat(scripts, later, books, ["manifest.webmanifest"], images);
  const seen = new Set();
  const list = files.filter(f => !seen.has(f) && seen.add(f));
  list.forEach(f => { if (!exists(f)) throw new Error("sw.js would cache " + f + ", which does not exist"); });
  return list;
}

function cacheName(list) {
  const h = crypto.createHash("sha256");
  list.forEach(f => { h.update(f); h.update("\0"); h.update(fs.readFileSync(path.join(ROOT, f))); });
  return "interview-practice-" + h.digest("hex").slice(0, 10);
}

function swText(list, cache) {
  const sw = read("sw.js");
  const assets = "const ASSETS = [\n  \"./\",\n" + list.map(f => "  \"./" + f + "\"").join(",\n") + "\n];";
  const out = sw
    .replace(/const CACHE = "[^"]*";/, "const CACHE = \"" + cache + "\";")
    .replace(/const ASSETS = \[[\s\S]*?\];/, assets);
  if (out === sw && !sw.includes(cache)) throw new Error("sw.js: CACHE or ASSETS not found");
  return out;
}

/* ---------------- run ---------------- */

function build(check) {
  const ci = contentIndex();
  const stale = [];
  // content-index.js is one of the cached files, so it is settled first
  if (!exists("content-index.js") || read("content-index.js") !== ci.text) {
    if (check) stale.push("content-index.js"); else write("content-index.js", ci.text);
  }
  const list = assetList(ci.index);
  const sw = swText(list, cacheName(list));
  if (read("sw.js") !== sw) {
    if (check) stale.push("sw.js"); else write("sw.js", sw);
  }
  return { stale, cache: cacheName(list), files: list.length, books: ci.index };
}

module.exports = { build };

if (require.main === module) {
  const check = process.argv.includes("--check");
  try {
    const r = build(check);
    if (r.stale.length) {
      console.error("Out of date: " + r.stale.join(", ") + ". Run `node tools/build.js` and commit the result.");
      process.exit(1);
    }
    console.log((check ? "Up to date: " : "Built: ") + r.files + " files, cache " + r.cache);
    Object.keys(r.books).forEach(k => console.log("  book " + k + ": " + r.books[k].chapters + " chapters, " + r.books[k].files.join(" + ")));
  } catch (e) {
    console.error(e.message);
    process.exit(1);
  }
}
