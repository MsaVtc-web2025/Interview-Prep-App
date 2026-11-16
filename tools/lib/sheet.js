/* Reading a trainer's spreadsheet: .xlsx straight from Excel or Google Sheets
   (File -> Download -> Microsoft Excel), or .csv. No packages - an .xlsx is a
   zip of XML files, and Node can unzip with zlib.

   readSheets(file) -> { sheetName: [ {header: value, ...} per row ] }
   Headers are the first row, lower-cased and trimmed. Empty rows are skipped. */
"use strict";

const fs = require("fs");
const path = require("path");
const zlib = require("zlib");

/* ---------------- zip ---------------- */

function unzip(buf) {
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error("not a zip file (is it really .xlsx?)");
  const count = buf.readUInt16LE(eocd + 10);
  let at = buf.readUInt32LE(eocd + 16);
  const files = {};
  for (let n = 0; n < count; n++) {
    if (buf.readUInt32LE(at) !== 0x02014b50) throw new Error("broken zip directory");
    const method = buf.readUInt16LE(at + 10);
    const size = buf.readUInt32LE(at + 20);
    const nameLen = buf.readUInt16LE(at + 28), extraLen = buf.readUInt16LE(at + 30), commentLen = buf.readUInt16LE(at + 32);
    const local = buf.readUInt32LE(at + 42);
    const name = buf.toString("utf8", at + 46, at + 46 + nameLen);
    const lName = buf.readUInt16LE(local + 26), lExtra = buf.readUInt16LE(local + 28);
    const data = buf.subarray(local + 30 + lName + lExtra, local + 30 + lName + lExtra + size);
    files[name] = method === 0 ? data : method === 8 ? zlib.inflateRawSync(data) : null;
    at += 46 + nameLen + extraLen + commentLen;
  }
  return files;
}

/* ---------------- xlsx ---------------- */

function unxml(s) {
  return s.replace(/&(lt|gt|quot|apos|amp|#x[0-9a-f]+|#\d+);/gi, (m, e) => {
    const l = e.toLowerCase();
    if (l === "lt") return "<"; if (l === "gt") return ">"; if (l === "quot") return "\"";
    if (l === "apos") return "'"; if (l === "amp") return "&";
    return String.fromCodePoint(l[1] === "x" ? parseInt(l.slice(2), 16) : parseInt(l.slice(1), 10));
  });
}

/* All the <t> text inside a fragment, runs joined (rich text has several) */
function texts(xml) {
  let out = "";
  for (const m of xml.matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>|<t(?:\s[^>]*)?\/>/g)) out += m[1] ? unxml(m[1]) : "";
  return out;
}

function colIndex(ref) {
  const letters = ref.replace(/\d+$/, "");
  let n = 0;
  for (const ch of letters) n = n * 26 + (ch.charCodeAt(0) - 64);
  return n - 1;
}

function readXlsx(buf) {
  const f = unzip(buf);
  const str = name => f[name] ? f[name].toString("utf8") : "";
  const shared = Array.from(str("xl/sharedStrings.xml").matchAll(/<si>([\s\S]*?)<\/si>/g), m => texts(m[1]));
  const rels = {};
  for (const m of str("xl/_rels/workbook.xml.rels").matchAll(/<Relationship\b[^>]*>/g)) {
    const id = (m[0].match(/\bId="([^"]+)"/) || [])[1], target = (m[0].match(/\bTarget="([^"]+)"/) || [])[1];
    if (id && target) rels[id] = target.replace(/^\/?(xl\/)?/, "xl/");
  }
  const sheets = {};
  for (const m of str("xl/workbook.xml").matchAll(/<sheet\b[^>]*>/g)) {
    const name = unxml((m[0].match(/\bname="([^"]*)"/) || [])[1] || "");
    const rid = (m[0].match(/\br:id="([^"]+)"/) || [])[1];
    const xml = str(rels[rid] || "");
    const grid = [];
    for (const row of xml.matchAll(/<row\b[^>]*>([\s\S]*?)<\/row>/g)) {
      const cells = [];
      for (const c of row[1].matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
        const attrs = c[1], inner = c[2] || "";
        const ref = (attrs.match(/\br="([A-Z]+\d+)"/) || [])[1];
        const type = (attrs.match(/\bt="([^"]+)"/) || [])[1] || "";
        const v = (inner.match(/<v>([\s\S]*?)<\/v>/) || [])[1];
        let val = "";
        if (type === "s") val = shared[Number(v)] || "";
        else if (type === "inlineStr") val = texts(inner);
        else if (type === "b") val = v === "1" ? "TRUE" : "FALSE";
        else val = v != null ? unxml(v) : "";
        cells[ref ? colIndex(ref) : cells.length] = val;
      }
      grid.push(Array.from(cells, x => x == null ? "" : x));
    }
    sheets[name] = grid;
  }
  return sheets;
}

/* ---------------- csv ---------------- */

function readCsv(text) {
  text = text.replace(/^﻿/, "");
  const rows = [];
  let row = [], cell = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) {
      if (ch === "\"") { if (text[i + 1] === "\"") { cell += "\""; i++; } else q = false; }
      else cell += ch;
    } else if (ch === "\"") q = true;
    else if (ch === ",") { row.push(cell); cell = ""; }
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(cell); rows.push(row); row = []; cell = "";
    } else cell += ch;
  }
  if (cell !== "" || row.length) { row.push(cell); rows.push(row); }
  return rows;
}

/* ---------------- rows as objects ---------------- */

function objects(grid) {
  if (!grid.length) return [];
  const head = grid[0].map(h => String(h || "").trim().toLowerCase().replace(/\s+/g, "_"));
  return grid.slice(1)
    .map((r, i) => {
      const o = { _row: i + 2 };
      head.forEach((h, j) => { if (h) o[h] = String(r[j] == null ? "" : r[j]).replace(/\r\n?/g, "\n").trim(); });
      return o;
    })
    .filter(o => head.some(h => h && o[h]));
}

function readSheets(file) {
  const buf = fs.readFileSync(file);
  const ext = path.extname(file).toLowerCase();
  if (ext === ".csv") return { [path.basename(file, ext)]: objects(readCsv(buf.toString("utf8"))) };
  if (ext === ".xlsx") {
    const grids = readXlsx(buf);
    const out = {};
    Object.keys(grids).forEach(k => { out[k] = objects(grids[k]); });
    return out;
  }
  throw new Error("Use an .xlsx or .csv file (" + file + ")");
}

module.exports = { readSheets, readCsv, readXlsx };
