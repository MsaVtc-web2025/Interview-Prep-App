/* Cloudflare Workers AI - the third free pool, after Groq and Gemini.

   It runs on the same Cloudflare account as this Worker: no key, no sign-up,
   one binding in wrangler.toml ([ai] binding = "AI"). The free allowance is
   counted in "neurons" per day (check the current figure on Cloudflare's
   Workers AI pricing page); when it is used up a call fails with error 4006
   and the model rests until the next day, like a Groq or Gemini quota.

     marking: Llama 3.3 70B, given the same prompt and the same JSON shape as
              Groq (groq.js shapeMarks checks the reply)
     voice:   Whisper large v3 turbo writes the recording down; the marking
              stack then marks the words

   Model ids can be changed without code with the CF_AI_MODELS and
   CF_STT_MODELS secrets (comma-separated). */

import { shapeMarks, JSON_SHAPE, STT_HINT } from "./groq.js";
import { base64Of } from "./audio.js";

const CHAT_MODELS = ["@cf/meta/llama-3.3-70b-instruct-fp8-fast"];
const STT_MODELS = ["@cf/openai/whisper-large-v3-turbo"];

const list = (v, dflt) => v ? String(v).split(",").map(s => s.trim()).filter(Boolean) : dflt;
export const cfChatModels = env => env.AI ? list(env.CF_AI_MODELS, CHAT_MODELS) : [];
export const cfSttModels = env => env.AI ? list(env.CF_STT_MODELS, STT_MODELS) : [];

/* env.AI.run takes no abort signal, so the time cap is a race */
function capped(p, capMs) {
  let t = null;
  return Promise.race([
    p.finally(() => clearTimeout(t)),
    new Promise((_, no) => { t = setTimeout(() => no(new Error("timeout")), capMs); })
  ]);
}

/* What a failed call means. 4006 is the daily free allowance used up - rest
   the model until tomorrow; capacity errors are worth one more try. Only the
   error code is read; nothing is passed on. */
function failure(e) {
  const m = String((e && e.message) || e || "");
  if (/\b4006\b|neurons|daily free/i.test(m)) {
    return { ok: false, error: "upstream_429", retry: false, quota: { limit: "per_day", id: "cf-4006", retryS: 0 } };
  }
  if (/timeout/i.test(m)) return { ok: false, error: "upstream_unreachable", retry: true };
  if (/\b3040\b|capacity|overloaded|\b5\d\d\b/i.test(m)) return { ok: false, error: "upstream_503", retry: true };
  return { ok: false, error: "upstream_error", retry: false };
}

function jsonFrom(r) {
  const v = r && r.response;
  if (v && typeof v === "object") return v;
  if (typeof v !== "string") return null;
  const s = v.replace(/^\s*```(?:json)?\s*/i, "").replace(/\s*```\s*$/, "");
  try { return JSON.parse(s); } catch (e) {
    const m = s.match(/\{[\s\S]*\}/);
    try { return m ? JSON.parse(m[0]) : null; } catch (e2) { return null; }
  }
}

export async function cfMark(env, model, prompt, capMs) {
  try {
    const r = await capped(env.AI.run(model, {
      messages: [
        { role: "system", content: "You mark interview practice answers for an Indian vocational training centre. You reply with JSON only." },
        { role: "user", content: prompt + "\n\n" + JSON_SHAPE }
      ],
      temperature: 0.2,
      max_tokens: 700,
      response_format: { type: "json_object" }
    }), capMs);
    const parsed = jsonFrom(r);
    if (!parsed) return { ok: false, error: "unparsable", retry: true };
    const marks = shapeMarks(parsed);
    return marks ? { ok: true, data: marks } : { ok: false, error: "bad_shape", retry: true };
  } catch (e) {
    return failure(e);
  }
}

/* b: {bytes, mimeType, lang} from audio.js */
export async function cfTranscribe(env, model, b, capMs) {
  const lang = STT_HINT[b.lang] ? b.lang : "en";
  try {
    const r = await capped(env.AI.run(model, {
      audio: base64Of(b),
      language: lang,
      initial_prompt: STT_HINT[lang],
      task: "transcribe"
    }), capMs);
    let text = typeof (r && r.text) === "string" ? r.text.replace(/\s+/g, " ").trim() : "";
    // Whisper repeats the prompt back on a silent recording - that is not an answer
    if (text && STT_HINT[lang].indexOf(text) >= 0) text = "";
    return { ok: true, data: { text: text } };
  } catch (e) {
    return failure(e);
  }
}

/* For the weekly model check (health.js): one token, to see the model answers */
export async function cfProbe(env, model) {
  try {
    await capped(env.AI.run(model, { messages: [{ role: "user", content: "Reply with OK." }], max_tokens: 2 }), 15000);
    return { ok: true };
  } catch (e) {
    return { ok: false, error: String((e && e.message) || e).slice(0, 120) };
  }
}
