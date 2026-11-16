/* A recorded answer, read off the request.

   Phones send the recording as multipart form data: a `meta` field with the
   question and language as JSON, and an `audio` file (WebM/Opus or WAV). The
   bytes are handed on as they are - to Groq's form upload untouched, and to
   Gemini and Workers AI as base64 made once, natively, only if they are asked.

   It used to come as base64 inside JSON: a third bigger on the student's
   mobile data, and a multi-megabyte JSON.parse inside a Worker whose free plan
   allows 10 ms of CPU a request. Phones still on an older version of the app
   send that, so it is still read. */

export const MAX_AUDIO_BYTES = 6 * 1024 * 1024;   // 3 minutes of 16 kHz WAV is 5.8 MB
const MAX_REQUEST = 8000000;

const B = typeof Buffer !== "undefined" ? Buffer : null;   // nodejs_compat (wrangler.toml)

export function toBase64(bytes) {
  if (B) return B.from(bytes.buffer, bytes.byteOffset, bytes.byteLength).toString("base64");
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

export function fromBase64(s) {
  if (B) { const b = B.from(s, "base64"); return new Uint8Array(b.buffer, b.byteOffset, b.byteLength); }
  const bin = atob(s);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

/* "audio/webm;codecs=opus" -> "audio/webm" */
function baseType(t) {
  const m = String(t || "").toLowerCase().split(";")[0].trim();
  return /^audio\/[\w.+-]+$/.test(m) ? m : "audio/wav";
}

/* The file name Groq reads the format from */
export function fileNameFor(mimeType) {
  const ext = { "audio/webm": "webm", "audio/ogg": "ogg", "audio/mp4": "m4a", "audio/mpeg": "mp3", "audio/flac": "flac" }[mimeType] || "wav";
  return "answer." + ext;
}

/* The base64 of the recording, made the first time a provider needs it */
export function base64Of(body) {
  if (!body.audio) body.audio = toBase64(body.bytes);
  return body.audio;
}

/* Resolves the body with `bytes` and `mimeType`, or {error}. */
export async function readAudioBody(request) {
  if (Number(request.headers.get("Content-Length") || 0) > MAX_REQUEST) return { error: "too_large" };
  const type = request.headers.get("Content-Type") || "";

  if (/^multipart\/form-data/i.test(type)) {
    let form;
    try { form = await request.formData(); } catch (e) { return { error: "bad_body" }; }
    let meta = {};
    try { meta = JSON.parse(String(form.get("meta") || "{}")) || {}; } catch (e) { return { error: "bad_json" }; }
    const file = form.get("audio");
    if (!file || typeof file === "string") return { error: "bad_body" };
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (!bytes.length) return { error: "bad_body" };
    if (bytes.length > MAX_AUDIO_BYTES) return { error: "too_large" };
    delete meta.audio;
    return Object.assign(meta, { bytes: bytes, mimeType: baseType(file.type || meta.mimeType) });
  }

  // An older phone: {audio: base64, mimeType, ...} as JSON
  let body;
  try {
    const raw = await request.text();
    if (raw.length > MAX_REQUEST) return { error: "too_large" };
    body = JSON.parse(raw);
  } catch (e) {
    return { error: "bad_json" };
  }
  if (!body || typeof body.audio !== "string" || !body.audio) return { error: "bad_body" };
  let bytes;
  try { bytes = fromBase64(body.audio); } catch (e) { return { error: "bad_body" }; }
  if (bytes.length > MAX_AUDIO_BYTES) return { error: "too_large" };
  return Object.assign(body, { bytes: bytes, mimeType: baseType(body.mimeType) });
}
