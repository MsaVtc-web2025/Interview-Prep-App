/* The institute's own vLLM server - the first stop for interview marking.

   MSA-VTC runs Gemma 4 on a desktop GPU with vLLM, reached through a
   Cloudflare Tunnel. It has no daily quota, so when it is up it marks every
   typed answer, and every spoken answer once a Whisper has written it down
   (vLLM is text-only here). When the desktop is off or busy, the Worker
   moves on to Groq, Gemini and Workers AI exactly as before.

     VLLM_URL      the tunnel's address, e.g. https://llm.example.org
                   (no /v1 on the end)
     VLLM_API_KEY  the --api-key the server was started with
     VLLM_MODEL    optional; the served model name (default below)

   Off until VLLM_URL and VLLM_API_KEY are both set. The key is a Worker
   secret: the phone never sees it, and the browser never talks to vLLM.

   vLLM's guided decoding (response_format json_schema) makes the model emit
   exactly the shape the app reads - no ``` fences, no missing fields - and
   groq.js shapeMarks still checks every reply before it is used. */

import { shapeMarks, JSON_SHAPE } from "./groq.js";

const DEFAULT_MODEL = "google/gemma-4-E4B-it";

const CRITERIA = ["communication", "sentences", "thought", "speechGrammar", "accuracy", "coherence"];
const SCHEMA = {
  type: "object",
  properties: {
    classification: { type: "string", enum: ["answered", "partial", "off_topic", "dont_know", "word_list"] },
    scores: {
      type: "object",
      properties: CRITERIA.reduce((o, k) => (o[k] = { type: "number", minimum: 1, maximum: 10 }, o), {}),
      required: CRITERIA,
      additionalProperties: false
    },
    overall: { type: "number", minimum: 1, maximum: 10 },
    missed: { type: "array", items: { type: "string" }, maxItems: 6 },
    advice: { type: "string" }
  },
  required: ["classification", "scores", "overall", "missed", "advice"],
  additionalProperties: false
};

const base = env => String(env.VLLM_URL || "").trim().replace(/\/+$/, "").replace(/\/v1$/, "");
export const vllmOn = env => !!(base(env) && env.VLLM_API_KEY);
export const vllmChatModels = env => vllmOn(env) ? [String(env.VLLM_MODEL || DEFAULT_MODEL).trim()] : [];

/* The desktop off, the tunnel down, or the GPU queue full. Rest the server
   for a short while so the next students go straight to the other pools
   instead of each waiting out the same failure. */
const OFFLINE = { limit: "per_minute", id: "vllm-offline", retryS: 120 };
const BUSY = { limit: "per_minute", id: "vllm-busy", retryS: 20 };

function timer(capMs) {
  let ctrl = null, t = null;
  try { ctrl = new AbortController(); } catch (e) { ctrl = null; }
  if (ctrl) t = setTimeout(() => { try { ctrl.abort(); } catch (e) {} }, capMs);
  return { signal: ctrl ? ctrl.signal : undefined, done: () => { if (t) clearTimeout(t); } };
}

/* Mark one answer. prompt: the same marking prompt every pool gets. */
export async function vllmMark(env, model, prompt, capMs) {
  const tm = timer(capMs);
  try {
    const res = await fetch(base(env) + "/v1/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + env.VLLM_API_KEY },
      body: JSON.stringify({
        model: model,
        messages: [
          { role: "system", content: "You mark interview practice answers for an Indian vocational training centre. You reply with JSON only." },
          { role: "user", content: prompt + "\n\n" + JSON_SHAPE }
        ],
        temperature: 0.2,
        max_tokens: 600,
        response_format: { type: "json_schema", json_schema: { name: "interview_marks", strict: true, schema: SCHEMA } },
        // Gemma 4 can think before it answers; marking does not need it
        chat_template_kwargs: { enable_thinking: false }
      }),
      signal: tm.signal
    });
    if (!res.ok) {
      // Never pass the body on: it is the server's, and not the student's business
      if (res.status === 429 || res.status === 503) return { ok: false, error: "upstream_" + res.status, retry: false, quota: BUSY };
      // 502/530/1033: the tunnel has no desktop behind it
      if (res.status === 502 || res.status === 530 || res.status === 504) return { ok: false, error: "upstream_" + res.status, retry: false, quota: OFFLINE };
      return { ok: false, error: "upstream_" + res.status, retry: false };
    }
    const data = await res.json();
    const text = data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
    if (!text) return { ok: false, error: "empty_response", retry: false };
    let parsed;
    try { parsed = JSON.parse(String(text).replace(/^\s*```(?:json)?\s*/i, "").replace(/\s*```\s*$/, "")); }
    catch (e) { return { ok: false, error: "unparsable", retry: false }; }
    const marks = shapeMarks(parsed);
    return marks ? { ok: true, data: marks } : { ok: false, error: "bad_shape", retry: false };
  } catch (e) {
    // Timed out or could not connect
    return { ok: false, error: "upstream_unreachable", retry: false, quota: OFFLINE };
  } finally {
    tm.done();
  }
}

/* For the weekly model check (health.js): the names the server serves */
export async function vllmModelIds(env) {
  const tm = timer(15000);
  try {
    const res = await fetch(base(env) + "/v1/models", { headers: { Authorization: "Bearer " + env.VLLM_API_KEY }, signal: tm.signal });
    if (!res.ok) throw new Error("vllm_models_" + res.status);
    const j = await res.json();
    return ((j && j.data) || []).map(m => m.id);
  } finally {
    tm.done();
  }
}
