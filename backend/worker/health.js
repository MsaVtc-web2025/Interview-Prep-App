/* The two Monday jobs (the weekly cron in wrangler.toml).

   checkModels  Every model the Worker is set to use, checked against what each
                provider serves today. Groq and Google retire models; a retired
                id fails every call, and the first anyone used to hear of it was
                a class stuck on offline marking. Listing models costs no quota.
                Workers AI has no list, so its marking model is asked for two
                tokens instead. The result goes to system_status, and the admin
                page shows a warning when a model is gone.

   weeklyBackup Every table copied as CSV into the private Supabase Storage
                bucket "backups" (schema.sql), eight weeks kept. The free plan has
                no backups of its own, and this is what undoes a "Delete this
                batch" pressed by mistake. It is inside Supabase, so it does not
                guard against losing the project itself: the admin page's
                "Download a backup" is for that, once a term.

   Nothing here touches a student's answers - there are none on the server. */

import { supa, sb, setStatus, accessOn } from "./students.js";
import { groqModelIds } from "./groq.js";
import { cfProbe } from "./workers-ai.js";
import { vllmModelIds } from "./vllm.js";

async function geminiModelIds(key) {
  const ids = [];
  let page = "";
  for (let i = 0; i < 5; i++) {
    const res = await fetch("https://generativelanguage.googleapis.com/v1beta/models?pageSize=1000" +
      (page ? "&pageToken=" + encodeURIComponent(page) : ""), { headers: { "x-goog-api-key": key } });
    if (!res.ok) throw new Error("gemini_models_" + res.status);
    const j = await res.json();
    ((j && j.models) || []).forEach(m => ids.push(String(m.name || "").replace(/^models\//, "")));
    page = j && j.nextPageToken;
    if (!page) break;
  }
  return ids;
}

/* m: {groq: [...ids], gemini: [...], cf: [...], cfStt: [...], vllm: [...]} */
export async function checkModels(env, m) {
  const out = { ok: [], missing: [], unchecked: [], errors: [] };
  const sort = (via, wanted, served) => wanted.forEach(id => (served.indexOf(id) >= 0 ? out.ok : out.missing).push(via + ": " + id));

  if (env.GROQ_API_KEY && m.groq.length) {
    try { sort("groq", m.groq, await groqModelIds(env.GROQ_API_KEY)); }
    catch (e) { out.errors.push("groq: " + e.message); }
  }
  if (env.GEMINI_API_KEY && m.gemini.length) {
    try { sort("gemini", m.gemini, await geminiModelIds(env.GEMINI_API_KEY)); }
    catch (e) { out.errors.push("gemini: " + e.message); }
  }
  if (m.vllm && m.vllm.length) {
    // The desktop may simply be off on a Monday morning: an error, not a missing model
    try { sort("vllm", m.vllm, await vllmModelIds(env)); }
    catch (e) { out.errors.push("vllm: " + (e.message || e)); }
  }
  for (const id of m.cf || []) {
    const r = await cfProbe(env, id);
    (r.ok ? out.ok : out.missing).push("workers-ai: " + id + (r.ok ? "" : " (" + r.error + ")"));
  }
  (m.cfStt || []).forEach(id => out.unchecked.push("workers-ai: " + id));

  console.log(JSON.stringify(Object.assign({ cron: "check-models" }, out)));
  if (accessOn(env)) await setStatus(env, "models", out);
  return out;
}

/* ---------------- Backup ---------------- */

const TABLES = [
  ["students", "id"], ["signup_codes", "id"], ["devices", "student_id,device_id"],
  ["quiz_attempts", "id"], ["interview_answers", "id"], ["ai_usage", "student_id,day"],
  ["assignments", "id"], ["admins", "user_id"]
];
const PAGE = 1000;
const KEEP_DAYS = 56;

/* A whole table as CSV, a thousand rows at a time (PostgREST's page) */
async function tableCsv(env, table, order) {
  let csv = "", rowsSeen = 0;
  for (let from = 0; ; from += PAGE) {
    const res = await sb(env, table + "?select=*&order=" + order.split(",").map(c => c + ".asc").join(","), {
      headers: { Accept: "text/csv", Range: from + "-" + (from + PAGE - 1), "Range-Unit": "items" }
    });
    if (res.status === 416) break;                    // past the end
    if (!res.ok) throw new Error(table + ": supabase_" + res.status);
    const text = await res.text();
    const lines = text.split("\n");
    const body = lines.slice(1).filter(Boolean);
    if (!csv) csv = lines[0] + "\n";
    if (body.length) csv += body.join("\n") + "\n";
    rowsSeen += body.length;
    if (body.length < PAGE) break;
  }
  return { csv: csv, rows: rowsSeen };
}

export async function weeklyBackup(env) {
  const day = new Date(Date.now() + 5.5 * 3600000).toISOString().slice(0, 10);   // IST
  const done = {}, errors = [];
  for (const [table, order] of TABLES) {
    try {
      const t = await tableCsv(env, table, order);
      const res = await supa(env, "/storage/v1/object/backups/" + day + "/" + table + ".csv", {
        method: "POST", headers: { "Content-Type": "text/csv; charset=utf-8", "x-upsert": "true" }, body: "﻿" + t.csv
      });
      if (!res.ok) throw new Error(table + ": storage_" + res.status);
      done[table] = t.rows;
    } catch (e) {
      errors.push(String(e.message || e));
    }
  }

  // Drop the weeks older than KEEP_DAYS
  let removed = 0;
  try {
    const res = await supa(env, "/storage/v1/object/list/backups", {
      method: "POST", body: JSON.stringify({ prefix: "", limit: 1000, sortBy: { column: "name", order: "asc" } })
    });
    const folders = res.ok ? (await res.json()).map(o => o.name).filter(n => /^\d{4}-\d{2}-\d{2}$/.test(n)) : [];
    const cutoff = new Date(Date.now() - KEEP_DAYS * 86400000).toISOString().slice(0, 10);
    const old = folders.filter(n => n < cutoff);
    if (old.length) {
      const paths = [];
      old.forEach(d => TABLES.forEach(([t]) => paths.push(d + "/" + t + ".csv")));
      const del = await supa(env, "/storage/v1/object/backups", { method: "DELETE", body: JSON.stringify({ prefixes: paths }) });
      if (del.ok) removed = old.length;
    }
  } catch (e) {
    errors.push("cleanup: " + (e.message || e));
  }

  const out = { day: day, rows: done, removedWeeks: removed, errors: errors };
  console.log(JSON.stringify(Object.assign({ cron: "backup" }, out)));
  await setStatus(env, "backup", out);
  return out;
}
