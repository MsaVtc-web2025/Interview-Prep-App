# AI evaluation proxy — Cloudflare Worker

The offline scorer in `scoring.js` counts key words. It cannot tell a real answer
from one that merely contains the right words — `I like cricket and my favourite
food is pizza with speed and feed tool` scores 7.3 out of 10 on a question about
feed rate, because those words genuinely are present in a genuine sentence.
Telling that apart needs something that reads meaning.

This Worker is the piece that lets the app do that **without putting an API key
on the student's phone**. The phone POSTs an answer here; the Worker adds the
key, asks a model (Groq first, Gemini behind), and returns a small
fixed-shape JSON object.

The live Worker is `https://interview-judge.msa-vtc.workers.dev`, set in
`judge.js` (`JUDGE_URL`), `dictation.js` (`DICTATION_URL`) and `access.js`
(`ACCESS_URL`). Empty any of those and that part of the app switches off.

---

## What reaches this Worker

| Sent | Not sent |
|---|---|
| The question text | The student's name |
| The answer text they spoke | Their email or any user id |
| The model answer and key points from the question bank | Anything from their progress history |
| A language code (`en` / `gu` / `hi`) | The audio — never recorded anywhere |

`judge.js` builds that payload in `payload_()`. Nothing identifying is in it:
the access token says which student may use the Worker, but no name or number
travels with the answer, and none reaches the model.

**This is the one place answer text, or a recording of it, leaves the phone.**
It happens only for a student who chose *Continue with AI marking* on the
consent screen the app shows before anything else (`docs/DATA-RETENTION.md`),
and who can change that under Profile → AI evaluation. A student who chose
*this phone only* is heard by the phone's own speech recognition and marked
on the phone; nothing comes here.

---

## 1. Get a Gemini key

[aistudio.google.com](https://aistudio.google.com/apikey) → **Create API key**.
No credit card. The free tier is roughly 15 requests/minute and 1,500/day, which
comfortably covers a classroom given the client caches repeat answers.

> **Do not enable billing on that Google Cloud project.** The moment you do, the
> free tier stops applying to it and every call bills from the first token. If
> you need billing for something else, use a separate project for this key.

Model ids change. The code asks `gemini-3.1-flash-lite` first and
`gemini-3.6-flash` as the backup (`geminiModels()` in `interview-judge.js`);
check the current list at
[ai.google.dev/gemini-api/docs/models](https://ai.google.dev/gemini-api/docs/models)
and set the `GEMINI_MODEL` secret to change the backup without touching code.

## Three free pools: Groq, Gemini, Workers AI

Interview marking and voice answers go to **Groq** first (`groq.js`), then
**Gemini**, then **Cloudflare Workers AI** (`workers-ai.js`). They are separate
free allowances, so a class has three pools instead of one.

| Step | Order tried |
|---|---|
| Mark a typed answer (`/`) | `llama-3.3-70b-versatile` → `openai/gpt-oss-120b` → `openai/gpt-oss-20b` → `gemini-3.1-flash-lite` → `gemini-3.6-flash` → `@cf/meta/llama-3.3-70b-instruct-fp8-fast` |
| Voice answer (`/answer`, `/transcribe`) | Groq Whisper (`whisper-large-v3-turbo` → `whisper-large-v3`) writes it down, then the row above marks it; if Whisper is out, Gemini reads the recording itself; last, Workers AI's `@cf/openai/whisper-large-v3-turbo` writes it down |

**Gujarati goes to Gemini first** - typed and spoken - because Gemini hears
and writes Gujarati far better than Whisper and Llama (tried live,
2026-11-01); Groq is its backup. English and Hindi go to Groq first. Workers
AI is last for all three.

## Our own server first: vLLM (Gemma 4)

When the `VLLM_URL` and `VLLM_API_KEY` secrets are set, every answer is
marked first by MSA-VTC's own Gemma 4 server (`vllm.js`) - no quota, no cost
per call. Spoken answers are still written down by Whisper (vLLM runs
text-only), then marked there. If the desktop is off, the tunnel is down or
the GPU queue is full, the server rests for two minutes (20 seconds when it
is only busy) and the pools below take over, so students never notice.

```
wrangler secret put VLLM_URL        # https://<tunnel hostname>, no /v1
wrangler secret put VLLM_API_KEY    # the key in /etc/vllm-gemma.env
wrangler secret put VLLM_MODEL      # optional; default google/gemma-4-E4B-it
```

Server setup (systemd unit, tunnel): [`../vllm/README.md`](../vllm/README.md).
To switch it off: `wrangler secret delete VLLM_URL`.

**Gemma only** (`MARK_WITH` secret set to `vllm`, on since 2026-12-08 to
measure its reliability): answers are marked by Gemma and nothing else. If it
is down, the app marks offline ("Marked offline") until it is back - no
other AI is asked. Spoken answers are still written down by Whisper or
Gemini, which only write, never mark. Back to every pool:
`wrangler secret delete MARK_WITH`.

**Workers AI needs no key.** It runs on this Worker's own Cloudflare account
(`[ai]` in `wrangler.toml`), with a daily free allowance counted in "neurons"
(see Cloudflare's Workers AI pricing page for today's figure). When it is used
up a call fails with code 4006 and the model rests until the next day. Tested
locally on 2026-11-16 with Workers AI alone: a 12-second spoken answer was
written down word for word and marked in 6 seconds. To switch it off, remove
the two `[ai]` lines; to change its models, set `CF_AI_MODELS` and
`CF_STT_MODELS` (comma-separated) as secrets.

**How a recording arrives.** Phones send it as multipart form data: a `meta`
field (the question, language and so on, as JSON) and an `audio` file. English
and Hindi answers come as WebM/Opus, about a twelfth of the WAV size;
Gujarati comes as WAV, because Gemini, its first reader, does not list WebM.
If Gemini ever refuses a WebM file and nothing else could write it down, the
Worker answers `415 needs_wav` and the phone sends the same answer again as
WAV. The bytes go to Groq untouched; base64 for Gemini and Workers AI is made
natively (`nodejs_compat`), not in a loop that spends the free plan's 10 ms of
CPU. Phones still on an older version send base64 inside JSON, which is still
read (`audio.js`).

The **chapter quiz never calls the Worker**: it is checked on the phone
against the book answer (`quiz.js`).

**Quota.** A model that answers 429 (quota used up) is not asked again: it
rests - for the provider's own delay on a per-minute limit, for half an hour
on a per-day one - and the next model gets one go. Cloudflare runs many
copies of this Worker at once; with a KV namespace bound as `QUOTA` they share
what is resting, so a used-up quota is found once instead of once per copy:

```bash
wrangler kv namespace create QUOTA
```

then paste the id it prints into the commented `QUOTA` block in
`wrangler.toml` and uncomment it. Without it each copy keeps its own memory. When every model is
resting the app is told `{"error":"ai_busy","retry_after":…}` at once, and
the phone marks answers itself until then. Each attempt is one log line in
`wrangler tail`, with the provider, the model and, on a 429, which limit:

```
{"via":"groq","model":"llama-3.3-70b-versatile","attempt":1,"ms":412,"result":"upstream_429","limit":"per_day","quota_id":"groq-RPD","retry_s":1200}
```

**Setup:** make a free key at [console.groq.com/keys](https://console.groq.com/keys)
(no card) and give it to the Worker:

```bash
wrangler secret put GROQ_API_KEY
```

Without it the Worker uses Gemini alone, as before. Groq retires models from
time to time ([its model list](https://console.groq.com/docs/models)); to
change them without touching code, set `GROQ_MODELS` and `GROQ_STT_MODELS`
(comma-separated) as secrets.

## The endpoints

| Path | Body | Returns |
|---|---|---|
| `/` | the question and the student's answer, as text | the six scores and advice |
| `/answer` | a recording of the student answering, with the question | the transcript and the marks, in one call |
| `/transcribe` | a recording | `{text}` only |
| `/access` | a student's access code and details | a token for that phone (`students.js`) |
| `/me` | (the token) | is this phone still allowed? |
| `/progress` | (the token) chapter quiz attempts and interview scores | `{ok}` — saved in Supabase |

The last three, and the access check on the first three, are off until the
Supabase secrets are set — see [`../supabase/README.md`](../supabase/README.md).
Once they are, the AI paths answer only a phone with a valid token. A token
is good for 180 days (`TOKEN_MAX_MS`); after that the phone asks for the code
again.

**The daily limit** (AI marks per student per day, set on the admin page) is
counted only when a model has actually answered. A call that came back
"busy" or failed costs the student nothing.

`/me` and `/access` also return the chapters assigned to the student's batch
(`assignments` in Supabase), which the app lists on its Practice tab.

**Two cron triggers** (`[triggers]` in `wrangler.toml`):

| When | What (`health.js`) |
|---|---|
| Every day, 09:00 IST | One tiny read of Supabase so the free project never pauses for lack of activity |
| Mondays, 09:30 IST | Every configured model checked against what Groq and Google list today, and Workers AI's marking model asked for two tokens; every table copied as CSV into the private `backups` bucket in Supabase Storage, eight weeks kept |

Each writes what it found to the `system_status` table, and the admin page
shows it: when the daily check last ran, any model a provider has retired,
and the date of the last weekly copy. Listing models costs no quota.

**Logs** of recent requests, including every `console.log` line below, are in
the Cloudflare dashboard under the Worker's *Logs* tab (`[observability]` in
`wrangler.toml`), so `wrangler tail` is no longer needed to see what happened
yesterday.

**Run wrangler only from this folder.** From the repository root, newer
wrangler versions offer to create a config that would publish the whole
repository as a website.

`/transcribe` exists because Android will not give a web page a microphone that
stays open across a whole answer. `dictation.js` records the answer in one piece
and sends it here; the audio is transcribed and dropped. It is never stored,
never logged (only its size is), and never reaches the progress database.

It is only reached if `DICTATION_URL` is filled in on the client, so deploying
this Worker does not by itself start any recording.

A recording may be up to 6 MB (`MAX_AUDIO_BYTES` in `audio.js`): just over three
minutes of the 16 kHz WAV, past the phone's own 3-minute limit. A bigger one is
refused with `413 too_large` before it is read.

## 2. Deploy the Worker

```bash
npm install -g wrangler
```

```bash
wrangler login
```

`wrangler.toml` is already in this folder:

```toml
name = "interview-judge"
main = "interview-judge.js"
compatibility_date = "2024-11-01"
```

Then deploy and set the key as a secret (a secret is encrypted and never shows
in the dashboard or in `wrangler.toml` — do not put the key in a `[vars]` block):

```bash
wrangler deploy
```

```bash
wrangler secret put GEMINI_API_KEY
```

Wrangler prints the URL, something like
`https://interview-judge.<your-account>.workers.dev`.

## 3. Point the app at it

In `judge.js`, line 32:

```js
const JUDGE_URL = "https://interview-judge.<your-account>.workers.dev";
```

Bump `CACHE` in `sw.js` so installed phones pick up the change, and redeploy the
site. The consent screen and the **AI evaluation** section in Profile now
appear.

---

## Lock it down before sharing the link

Until you set `ALLOWED_ORIGINS`, anyone who finds the URL can spend your quota.

```bash
wrangler secret put ALLOWED_ORIGINS
```

Give it the exact origin the app is served from, comma-separated if more than
one — scheme and host only, no path:

```
https://msavtc-web2025.github.io
```

With that set, a request from any other origin gets `403 bad_origin`, and so does
a request with no `Origin` header at all (which is what `curl` sends). This is
modest protection — a determined person can forge an origin header outside a
browser — but it stops casual copying of the URL. The real ceiling is Gemini's
own free-tier quota.

### Optional: a per-IP daily cap

Create a KV namespace, bind it as `RATE`, and set `DAILY_LIMIT`:

```bash
wrangler kv namespace create RATE
```

Add the binding it prints to `wrangler.toml`, then:

```bash
wrangler secret put DAILY_LIMIT
```

With `DAILY_LIMIT` unset or `0`, no counting happens and KV is never touched.
Note the KV free tier allows 1,000 writes/day, and each evaluated answer is one
write — so this caps abuse, not scale.

---

## Checking it works

```bash
curl -X POST https://interview-judge.<your-account>.workers.dev -H "Content-Type: application/json" -H "Origin: https://msavtc-web2025.github.io" -d '{"question":"What is feed rate?","answer":"Feed rate is how fast the tool moves into the job, in mm per minute.","lang":"en","mode":"technical"}'
```

You should get back `classification`, six `scores`, `overall`, `missed` and
`advice`. Errors are deliberately terse so nothing about the key can leak:

| Response | Meaning |
|---|---|
| `403 bad_origin` | `ALLOWED_ORIGINS` is set and this origin is not in it |
| `500 not_configured` | no vLLM, Groq or Gemini key and no Workers AI binding |
| `502 upstream_400` | Gemini rejected the request — usually a bad or expired key |
| `502 upstream_429` | Free-tier quota exhausted for now |
| `502 unparsable` | The model returned prose instead of JSON |
| `429 rate_limited` | Your own `DAILY_LIMIT` was hit |

Every one of these makes the app fall back to offline scoring silently. The
student still gets marked; they just do not get the AI badge. If you want to see
which is happening, open the Worker's live log:

```bash
wrangler tail
```

---

## If you ever turn it off

Set `JUDGE_URL` in `judge.js` and `DICTATION_URL` in `dictation.js` to `""`
and redeploy the site. The setting disappears, cached AI results on each phone
are dropped the next time a student switches the toggle, and everything
reverts to offline scoring. (`ACCESS_URL` in `access.js` is separate: leave it
to keep access codes working.) Then:

```bash
wrangler delete
```
