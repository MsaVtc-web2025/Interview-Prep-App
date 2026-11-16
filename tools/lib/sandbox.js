/* Runs the app's plain browser scripts inside Node, for tools/build.js and
   tools/test.js. Each script is loaded into one vm context, the way a page
   loads <script> tags into one window, with the few browser objects they touch
   at load time stubbed out. Nothing here is shipped to phones. */
"use strict";

const fs = require("fs");
const path = require("path");
const vm = require("vm");

const ROOT = path.resolve(__dirname, "..", "..");

function stubElement() {
  return {
    style: { setProperty() {} }, classList: { add() {}, remove() {}, toggle() {} },
    setAttribute() {}, getAttribute() { return null }, addEventListener() {}, appendChild() {},
    querySelector() { return null }, querySelectorAll() { return [] }, children: [], hidden: true
  };
}

function sandbox(files, extra) {
  const store = {};
  const ctx = {
    console, setTimeout, clearTimeout, setInterval, clearInterval, Promise, URL,
    TextEncoder, TextDecoder,
    localStorage: {
      getItem: k => (k in store ? store[k] : null),
      setItem: (k, v) => { store[k] = String(v); },
      removeItem: k => { delete store[k]; }
    },
    navigator: { onLine: true },
    document: {
      documentElement: stubElement(), title: "", head: stubElement(), body: stubElement(),
      querySelectorAll: () => [], getElementById: () => null, createElement: () => stubElement()
    },
    // quiz.js reads state only inside functions the tests do not call; a
    // harmless one keeps a stray read from throwing
    state: { settings: { lang: "en" }, courses: {}, quiz: {}, quizLog: [] }
  };
  ctx.window = ctx;
  ctx.self = ctx;
  Object.assign(ctx, extra || {});
  vm.createContext(ctx);
  const load = f => vm.runInContext(fs.readFileSync(path.join(ROOT, f), "utf8"), ctx, { filename: f });
  (files || []).forEach(load);
  return { ctx, load, run: code => vm.runInContext(code, ctx) };
}

/* Every file a page loads with <script src="./x.js">, in order */
function pageScripts(html) {
  const src = fs.readFileSync(path.join(ROOT, html), "utf8");
  return Array.from(src.matchAll(/<script\s+src="\.\/([^"]+)"/g), m => m[1]);
}

const exists = f => fs.existsSync(path.join(ROOT, f));
const read = f => fs.readFileSync(path.join(ROOT, f), "utf8");
const write = (f, s) => fs.writeFileSync(path.join(ROOT, f), s);

module.exports = { ROOT, sandbox, pageScripts, exists, read, write };
