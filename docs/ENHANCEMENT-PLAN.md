# Interview Prep App: audit and enhancement plan

**MSA-VTC (Muniseva Ashram Vocational Training Centre)**
Audit date: 16 November 2026. Covers the whole repository at commit `cbb726d`
(72 commits, 4 September to 4 November 2026).

The plan is built on one rule: keep the running cost at zero, keep the app
working with no internet, and spend engineering time only where it protects
students' data, stops a class from being blocked, or lets the institute add
content without a programmer.

> **Status, 16 November 2026.**
>
> - **Phase 0: done**, committed and pushed (`4dcaff0`). Still to do on the
>   live services: re-run `schema.sql`, turn on TOTP, `wrangler deploy`.
> - **Phase 1: done** in the working tree, all but 1.9. 1.1 build, checks and
>   CI; 1.2 books and languages load when needed; 1.3 and 1.4 multipart upload,
>   Opus for English and Hindi; 1.5 answer text kept for the newest 200; 1.6
>   Workers AI as the third pool (tested end to end); 1.7 shared quota memory
>   in KV, ready but needs a namespace made; 1.8 weekly model check, shown on
>   the admin page (no email: Email Workers need a domain the institute does
>   not have on Cloudflare).
> - **Phase 2: the code is done** (2.1 importer and templates, 2.5 reports and
>   CSVs, 2.6 assignments). 2.2 to 2.4 are trainers' content. 2.4 turned out
>   already done: every interview question has its English and Hindi tip.
> - **Phase 3: done** for 3.3 (AudioWorklet), 3.4 (dark mode), 3.5 (share the
>   report card) and 3.6 (weekly copy). 3.6 uses Supabase Storage rather than
>   R2, because Cloudflare asks for a payment method before R2 can be turned
>   on; the admin page's "Download a backup" covers the off-site copy.
> - **Not done, needs a decision or an account:** 1.9 Cloudflare Pages (moves
>   the student link), 3.1 Play Store (one-time developer fee), 3.2 Azure voice
>   (Microsoft nonprofit account; the voice decision so far is on-device only),
>   3.7 modules (only worth doing with a larger feature).

---

## 1. What the project is today

| Part | Where | What it does |
|---|---|---|
| Student app (PWA) | `index.html`, `app.js`, `quiz.js`, `speech.js`, `dictation.js`, `scoring.js`, `stats.js`, `judge.js`, `access.js` | Mock interview with a spoken avatar, chapter quizzes from the trade books, offline marking, progress dashboard |
| Content | `questions.js`, `bank-*.js`, `chapters-*.js`, `mcq-*.js`, `i18n*.js` | 13 general + 70 trade interview questions; 981 book questions (CNC 675 in 12 chapters, Nursing 306 in 14), all in Gujarati, English and Hindi, with written multiple-choice options for every one |
| AI proxy | `backend/worker/` (Cloudflare Worker) | Marks answers (Groq first, Gemini second), transcribes recordings (Whisper, Gemini), checks access codes, stores scores |
| Student records | `backend/supabase/` (Postgres, free tier) | Students, access codes, sign-up codes, quiz attempts, interview scores, daily AI counters |
| Admin page | `admin.html`, `admin.js` | Instructors add students, hand out codes, read results, export CSV |
| Hosting | GitHub Pages (public repo) | `https://msavtc-web2025.github.io/Interview-Prep-App/` |

Monthly running cost today: **₹0**. Everything sits on free tiers.

Size: about 18,000 lines of JavaScript, HTML and SQL. The phone downloads
3.1 MB of JavaScript on first open (about 875 KB compressed), and the service
worker keeps all of it for offline use.

### What is strong and should be kept

- **Offline first is real.** Every feature degrades to a working app: no
  internet, no Worker, no Supabase, no voice installed. This is rare and
  valuable for budget phones in Gujarat.
- **Privacy by construction.** Answer text and audio never reach Supabase; the
  database has no column for them. API keys live only in Worker secrets.
  Row-level security on every table. Scores carry only a client id.
- **The quiz checker.** The offline word matcher in `quiz.js` was measured on
  24,129 generated answers at 1.3% error. That is a tested asset.
- **Resilient AI stack.** Two providers, five models, quota resting, a daily
  cap per student, and the app falls back to offline marking at every step.
- **No build step and no framework.** Anyone with a text editor can change a
  question. This plan keeps that property.
- **Three languages throughout**, including the book quizzes and the spoken
  feedback, with trade words kept in English as students actually say them.
- **Accessibility basics** are in place: focus rings, reduced motion, ARIA on
  switches and tabs, 4.5:1 text contrast.

---

## 2. Findings

Severity: **High** = can block a class or expose data; **Medium** = costs
students time, data or trust; **Low** = maintenance debt.

### 2.1 Reliability

| # | Severity | Finding | Where |
|---|---|---|---|
| R1 | High | **Version skew on update.** The service worker fetches `index.html` network-first but every script cache-first. A phone that opens the app online after a release runs the *new* HTML with the *old* JavaScript for one session, until the new worker installs and the app reloads itself. Any release that adds an element id or renames a function can throw on that first load. | `sw.js:72-98`, `app.js:2332` |
| R2 | High | **Audio goes through the Worker as base64 inside JSON.** A three-minute answer is 5.8 MB of WAV, 7.7 MB as base64. The Worker parses that JSON and then decodes it byte by byte in a loop. On the free plan a Worker gets 10 ms of CPU per request; long answers can hit that limit and fail with no useful message. It also adds a third to the upload on the student's mobile data. | `interview-judge.js:604-606`, `groq.js:140-142`, `dictation.js:278-286` |
| R3 | Medium | **Phone storage can fill silently.** Everything lives in one `localStorage` key (5 MB cap). Interview history keeps every answer's full text for ever, and `save()` swallows the quota error. A student who practises daily for a year loses new progress without any message. | `app.js:99`, `app.js:1375-1382` |
| R4 | Medium | **Supabase free projects pause after 7 days idle.** Over Diwali or summer break new sign-ins fail with "access unavailable" until someone presses Restore in the dashboard. Phones already signed in keep working. | `backend/supabase/README.md:149` |
| R5 | Medium | **Quota and throttle state is per Worker instance.** The "model is resting" table, the wrong-code throttle and the student cache are in-memory Maps. Cloudflare runs many instances, so a used-up quota is rediscovered by each one, and the wrong-code throttle is weaker than it looks. | `interview-judge.js:140`, `students.js:125,237` |
| R6 | Medium | **A failed AI call still counts against the student's daily limit.** The counter is bumped before the model is asked. On a bad day a student can reach 150 with nothing marked. | `students.js:166-174`, `interview-judge.js:615,702` |
| R7 | Low | A missing asset during service-worker install is ignored, and an offline request for it then receives `index.html` as JavaScript. | `sw.js:47,97` |
| R8 | Low | `ScriptProcessorNode` is deprecated. Chrome still ships it, but it is the one API in the app with a known end date. | `dictation.js:131` |
| R9 | Low | Model ids are pinned in code. Groq retires models; the env overrides exist but nothing tells you when a model has gone. | `groq.js:25-26`, `interview-judge.js:205` |

### 2.2 Security and privacy

| # | Severity | Finding | Where |
|---|---|---|---|
| S1 | High | **Consent copy does not match behaviour.** The code comments, the Worker README and parts of the main README say AI evaluation and dictation are "off by default". In the shipped app AI marking is on by default, and every online interview answer is *recorded* and sent for transcription. The student's voice leaves the phone on first use without a one-time explanation. Under India's Digital Personal Data Protection Act 2023 the institute should be able to show that notice was given. | `app.js:57`, `dictation.js:38`, `judge.js:1-27`, `README.md:273` |
| S2 | Medium | **Access tokens never expire.** A token is valid until the code is changed. A leaked token works for years. | `students.js:109-121` |
| S3 | Medium | **CORS is open unless `ALLOWED_ORIGINS` is set.** The repository cannot show whether it was set on the live Worker. If not, anyone with the URL spends the institute's AI quota. | `interview-judge.js:362-373` |
| S4 | Medium | **Admin sign-in is email and password only.** Supabase supports TOTP multi-factor at no cost; it is not turned on. One phished password exposes every student's name and mobile number. | `admin.js:195-208` |
| S5 | Medium | **Personal data without a retention rule.** Names, mobile numbers, user agents and device ids are stored indefinitely. Nothing deletes a batch after the course ends. | `schema.sql` |
| S6 | Low | **Public repository.** The converted course books (981 questions with answers and distractors) are MSA-VTC's content and are readable by anyone. | GitHub |
| S7 | Low | GitHub Pages cannot send security headers (CSP, frame options). The admin page also loads `supabase-js` from a third-party CDN at runtime. | `admin.html:326` |
| S8 | Low | The wrong-code throttle is keyed by IP plus a device id the client chooses, so a script can bypass it. Code space is 31^8, so brute force is still impractical. | `students.js:315` |

### 2.3 Performance on budget phones

| # | Severity | Finding |
|---|---|---|
| P1 | Medium | **All content for all trades loads at startup**: 3.1 MB of JavaScript parsed on every launch, including 1.3 MB of multiple-choice options and 775 KB of chapters for trades the student is not in. On an entry-level Android that is one to two seconds of blank screen, and every cache bump re-downloads all of it. |
| P2 | Medium | **Uncompressed audio upload.** A one-minute answer uploads about 2.5 MB. Opus at 24 kbps would be 180 KB. For a student on a 1.5 GB/day plan this matters, and on 3G it is the slowest part of every answer. |
| P3 | Low | `i18n.js` is 154 KB with all three languages; only one is in use at a time. |

### 2.4 Cost and quota

| # | Severity | Finding |
|---|---|---|
| C1 | High | **One class already exhausted Gemini's free tier** (1 November 2026, 20+ phones). Groq was added as a second pool. There is no third pool and no paid overflow, so a full cohort day can end with every student on offline marking. |
| C2 | Medium | **Every online interview answer costs AI quota twice**: one transcription (Whisper or Gemini audio) and one marking call. The phone's own free speech recognition is used only in the chapter quiz or when the AI is already busy. |
| C3 | Low | The optional per-IP KV rate limit is documented but not wired; the real ceiling is the providers' quotas. |

### 2.5 Content and pedagogy

| # | Severity | Finding |
|---|---|---|
| T1 | High | **Five of seven trades have no chapter quiz** (Computer, Electrician, Automobile, E-vehicle, Welding show "Coming soon"). Chapter Quiz is the default tab, so most students land on a mostly empty screen. |
| T2 | Medium | **Ten interview questions per trade** is thin for a mock interview. A student exhausts a trade in one sitting. |
| T3 | Medium | The explanation (`gu`) and tip for interview questions are partly untranslated; English and Hindi users see Gujarati with a note. |
| T4 | Low | No instructor-side way to assign a chapter, set a due date, or see who has not started. |

### 2.6 Maintainability

| # | Severity | Finding |
|---|---|---|
| M1 | High | **Dead code shipped to every phone.** The PocketBase sync path (`sync.js`, `vendor/pocketbase.umd.js`, `backend/pb_migrations`, `backend/README.md`) is superseded by Supabase and switched off (`PB_URL = ""`). Google sign-in in `app.js` is superseded by access codes. Together about 55 KB and a 250-line runbook that will mislead the next maintainer. |
| M2 | High | **README drift.** It documents hands-free mode (removed), Google sign-in as the first screen (replaced), a cache constant at v29 (now v70), "eight modes" (Chapter Quiz is now the default), and `gemini-flash-latest` as the default model (code uses other ids). |
| M3 | Medium | **No automated tests and no CI.** The 24k-answer benchmark and the mic tests are browser pages run by hand. Nothing checks that every i18n key exists in all three languages, that every `cat` and `must` label has a translation, or that the MCQ files still line up with the chapters. |
| M4 | Medium | **Adding a trade touches three files by hand** (`index.html`, `sw.js`, the bank), and the cache number must be bumped by hand on every release. Both are routine sources of "the phone is still on the old version". |
| M5 | Low | `app.js` is 2,433 lines of global functions, with `quiz.js` calling back into it. It works, but new features land in one file. |
| M6 | Low | No observability. Worker logs exist only while someone runs `wrangler tail`. Nobody is told when a model id dies or Supabase is paused. |

---

## 3. The plan

Four phases. Each item names the finding it fixes, the effort in working days
for one developer, and the monthly cost. Items inside a phase are independent
unless marked.

### Phase 0: this month (about 6 days, ₹0)

Quick, low-risk, and mostly removal.

| Item | Fixes | Effort | What to do |
|---|---|---|---|
| 0.1 Remove the PocketBase path and Google sign-in | M1, M2 | 1 day | Delete `sync.js`, `vendor/`, `backend/pb_migrations`, `backend/README.md`, the Google block in `app.js` and the sync UI in `index.html`; drop them from `sw.js`. Keep a note in the README of why access codes replaced them. |
| 0.2 Rewrite the README to match the app | M2, S1 | 1 day | One page for students' instructors, one for developers. State plainly: AI marking is on by default; voice answers are recorded and transcribed; how to turn each off. |
| 0.3 One-time consent screen | S1 | 1 day | On first open (and once after this release) show what leaves the phone and to whom, with "Continue" and "Practise offline only". Store the date given. Mirror the same text in Profile. |
| 0.4 Fix version skew | R1 | 0.5 day | Make `index.html` cache-first like the scripts, and let the `sw-updated` message trigger the reload (it already does). Or stamp every script URL with the cache version (`app.js?v=70`) so HTML and JS always match. |
| 0.5 Token expiry and recheck | S2 | 0.5 day | Refuse tokens older than 180 days in `readToken`; the app already re-enters the code on a 401. |
| 0.6 Lock the Worker | S3 | 0.5 hour | Confirm `ALLOWED_ORIGINS` is set on the live Worker (`wrangler secret list`). |
| 0.7 Admin multi-factor | S4 | 0.5 day | Turn on TOTP MFA in Supabase Auth; add the enrol and challenge steps to `admin.js`. |
| 0.8 Keep Supabase awake | R4 | 0.5 hour | A Cloudflare Cron Trigger (free) in `wrangler.toml` that calls `/rest/v1/students?select=id&limit=1` daily. |
| 0.9 Count AI usage on success only | R6 | 0.5 hour | Move the `bump_ai_usage` call after a successful mark; keep a cheap `select calls` check before. |
| 0.10 Worker observability | M6 | 0.5 hour | `[observability] enabled = true` in `wrangler.toml` (free tier keeps recent logs); turn on the Cloudflare email alert for error rate. |
| 0.11 Retention rule | S5 | 0.5 day | A documented policy (for example: delete a batch 12 months after `expires_on`; keep aggregate counts). Add "Delete this batch" to the admin page with a confirmation that names the count. |

### Phase 1: foundations (next 6 to 8 weeks, about 12 days, ₹0)

| Item | Fixes | Effort | What to do |
|---|---|---|---|
| 1.1 A tiny toolchain, no bundler | M3, M4, R1 | 2 days | One Node script `tools/build.js` that (a) generates the `ASSETS` list and a content hash for `sw.js`, (b) validates i18n keys across the three languages, every `cat` and `must` against `i18n-content.js`, MCQ rows against chapters, and (c) runs the scoring and quiz benchmarks headless with a regression threshold (error rate must stay under 1.5%). Run it in GitHub Actions on every push (free on public repos; 2,000 minutes a month on private). The app itself stays plain files. |
| 1.2 Load content per trade | P1, P3 | 2 days | Split `chapters-*.js` and `mcq-*.js` so the app loads only the student's trade (`state.settings.track`) and the general interview. The service worker still precaches everything in the background, so offline is unchanged, but first paint drops from 3.1 MB to under 700 KB. Load `i18n.js` per language the same way. |
| 1.3 Binary audio upload | R2, P2 | 1.5 days | Post the WAV as the request body (`Content-Type: audio/wav`, metadata in headers), not base64 in JSON. In the Worker pass `request.blob()` straight into the Groq form and read it once for Gemini. CPU per request drops to near zero and upload shrinks by a third. |
| 1.4 Compress audio on the phone | P2 | 1.5 days | Use `MediaRecorder` with `audio/webm;codecs=opus` where available (all Android Chrome). Groq Whisper accepts WebM; for Gemini convert in the Worker only when WebM is unsupported, or keep WAV as fallback. One-minute answer: 2.5 MB to about 200 KB. Do this after 1.3. |
| 1.5 Storage that cannot fill silently | R3 | 1.5 days | Keep the full answer text for the last 200 interview answers only, scores for all. Catch the quota error and show a toast. Longer term, move history to IndexedDB (no size worry) behind the same `save()` call. |
| 1.6 Third AI pool: Cloudflare Workers AI | C1 | 1 day | It runs on the same account with no extra key: a binding in `wrangler.toml`, Whisper for transcription and a Llama 3.x instruct model for marking, added to the existing provider stack after Groq and Gemini. Free daily allowance; check current limits on the Cloudflare pricing page. |
| 1.7 Shared quota state | R5 | 1 day | Put the "model resting until" table in Workers KV (free: 100k reads a day) so every instance learns at once. Leave the wrong-code throttle in memory; it is not the real defence. |
| 1.8 Model health probe | R9, M6 | 0.5 day | A weekly Cron Trigger that sends one tiny request to each configured model and emails (Cloudflare Email Workers, free) when any returns 404. |
| 1.9 Optional: move hosting to Cloudflare Pages | S6, S7 | 1 day | Free, supports a private GitHub repo, lets you set a `_headers` file (CSP, no-sniff, frame-ancestors) and serve the Worker on the same domain, which removes CORS from the picture. GitHub Pages keeps working until the switch; students need the new link once. |

### Phase 2: content at scale (quarter, mostly content time, ₹0)

This is where the app's value grows. The code cost is small; the content time
is the institute's trainers.

| Item | Fixes | Effort | What to do |
|---|---|---|---|
| 2.1 Spreadsheet to bank converter | T1, T2, M4 | 2 days | `tools/import.js`: a trainer fills a shared spreadsheet (one sheet per trade: question, category, key points, safety points, model answer in three languages, tip); the script writes `bank-*.js` and `chapters-*.js` and runs the validator. This is the agreed workflow (banks stay in the repo; a spreadsheet is the input). |
| 2.2 Chapter quizzes for the five missing trades | T1 | 1 day code, trainers' time for content | Same pipeline as CNC and Nursing: book chapter questions, trilingual, three distractors each. Aim for 150 to 300 questions per trade. The multiple-choice distractors can be drafted by the marking model from the book answer and then checked by a trainer, which is how the existing files were made. |
| 2.3 Thirty interview questions per trade | T2 | trainers' time | Grow each bank from 10 to 30, grouped by category so a round can draw 10 at random without repeating last week's. The round logic already supports this. |
| 2.4 Finish translations | T3 | trainers' time | Fill `i18n.en.gu/tip` and `i18n.hi.gu/tip` for the 83 interview questions. The validator from 1.1 reports what is missing. |
| 2.5 Outcomes reporting for the institute and funders | T4 | 2 days | Two things the admin page lacks: a batch-level CSV (every student's chapters and interview averages in one file) and a monthly summary (active students, quizzes finished, first-versus-last interview average per student). These are the numbers a CSR donor or TechSoup partner asks for. SQL views already exist; it is mostly UI. |
| 2.6 Instructor assignments | T4 | 3 days | "Assign chapter 3 to batch NUR-2026-Nov by Friday." A small `assignments` table, a row on the student's Practice tab, and a "not started" column for the instructor. |

### Phase 3: later, each optional (₹0 to small)

| Item | Why | Effort | Notes |
|---|---|---|---|
| 3.1 Play Store listing as a Trusted Web Activity | Install rate, mic permission persistence, trust | 1 day plus a one-time ₹2,100 developer fee | PWABuilder packages the existing PWA; no code change. |
| 3.2 Consistent male Gujarati and Hindi voice | Memory: online Google voice was shelved for lack of billing | 2 days | Microsoft for Nonprofits grants Azure credits; Azure AI Speech has `gu-IN` and `hi-IN` neural male voices (Niranjan, Madhur) and a free 0.5 million characters a month. Synthesise once per question in the Worker, cache the MP3 in R2 (free 10 GB), serve it to the phone and precache per trade. The on-device voice stays as the offline fallback. |
| 3.3 AudioWorklet in place of ScriptProcessor | R8 | 1 day | Same WAV output; one extra file registered by the worklet. |
| 3.4 Dark mode for the student app | Battery on OLED phones, night use | 1 day | The admin page already has it; the CSS variables are in place. |
| 3.5 Share the report card | Motivation, parents | 0.5 day | Web Share API with a PNG of the report card; works with WhatsApp on Android. |
| 3.6 Weekly database export to R2 | Backups without Supabase Pro | 0.5 day | A Cron Trigger that writes each table as CSV to an R2 bucket. Supabase free has no point-in-time recovery. |
| 3.7 Modules | M5 | 3 days | Split `app.js` into `run.js`, `settings.js`, `access-ui.js` as plain `<script type="module">` files. No bundler needed on modern Android Chrome; the service worker caches them the same way. Only worth doing when a larger feature is planned. |

---

## 4. Cost model

All figures indicative at ₹85 per US dollar. Verify on the providers' pricing
pages before budgeting.

### Today

| Service | Plan | Monthly |
|---|---|---|
| GitHub Pages | free | ₹0 |
| Cloudflare Workers | free (100k requests a day, 10 ms CPU each) | ₹0 |
| Supabase | free (500 MB, pauses after 7 idle days) | ₹0 |
| Groq | free tier | ₹0 |
| Gemini | free tier (no billing on the project) | ₹0 |
| **Total** | | **₹0** |

### After the plan (recommended)

| Service | Plan | Monthly | Why |
|---|---|---|---|
| Cloudflare Pages + Workers + KV + R2 + Cron + Workers AI | free | ₹0 | Everything stays inside the free allowances once audio is passed through as binary |
| Supabase | free, kept awake by cron | ₹0 | Weekly export to R2 covers backup |
| Groq, Gemini, Workers AI | three free pools | ₹0 | Each pool is independent; a class rarely empties all three |
| Azure AI Speech (optional, 3.2) | nonprofit credit | ₹0 | Covered by the Microsoft for Nonprofits grant |
| GitHub Actions | free on a public repo | ₹0 | 2,000 free minutes a month on private; the checks take about a minute |
| **Total** | | **₹0** |

### The safety net, if the institute scales past the free pools

Per answer, on paid tiers (one minute of audio plus one marking call):

| Step | Indicative cost |
|---|---|
| Transcription, 1 minute (Groq Whisper turbo) | about ₹0.06 |
| Marking, about 1,000 tokens (Gemini Flash-Lite) | about ₹0.02 |
| Marking, about 1,000 tokens (Groq Llama 3.3 70B) | about ₹0.06 |
| **One voice answer, marked** | **₹0.08 to ₹0.12** |

For 100 students doing 20 answers a day on 22 teaching days (44,000 answers a
month) the fully paid worst case is about ₹3,500 to ₹5,500 a month. In
practice the free pools absorb most of it. Recommendation: put a paid Gemini
key on a *separate* Google Cloud project with a ₹2,000 monthly budget alert
as the last model in the chain. It only spends when the three free pools are
empty, and it stops a class being pushed to offline marking.

Workers Paid (₹420 a month) is not needed once audio is handled as binary.
Supabase Pro (₹2,100 a month) is not needed while the cron keeps the project
awake and R2 holds the exports.

---

## 5. Decisions for the institute

1. **Consent and copy.** Agree the wording of the one-time notice (what is
   recorded, where it goes, how to practise offline only). Phase 0.3 cannot
   ship without it.
2. **Retention.** How long to keep a finished batch's names and mobile
   numbers. The plan assumes 12 months after access ends.
3. **Public or private repository.** The course books are readable by anyone
   today. If that matters, Phase 1.9 moves hosting to Cloudflare Pages and the
   repository can go private at no cost.
4. **Content owners.** Phase 2 needs a trainer per trade to fill the
   spreadsheet. The code work is two days; the content is the real schedule.

---

## 6. Order of work and milestones

| When | Milestone | Students notice |
|---|---|---|
| Week 1 to 2 | Phase 0 complete; one release (cache bump) | Consent screen once; app otherwise the same |
| Week 3 to 8 | Phase 1; CI green on every push | Opens in under a second; voice answers upload in a fifth of the time; AI marking rarely "busy" |
| Month 3 to 5 | Phase 2; five more trades with chapter quizzes; 30 questions per trade | Chapter Quiz has content for every trade |
| Ongoing | Monthly outcomes export for reports; weekly model probe emails | Nothing visible; the institute has numbers for funders |

### Metrics to watch (all free to collect)

- Cloudflare dashboard: requests per day, error rate, CPU time per request
  (should fall sharply after 1.3).
- Worker logs: share of marks by provider, and how often `ai_busy` is returned.
  Target: under 2% of answers on a teaching day.
- Admin page tiles: students active this week, quizzes finished, AI marks today.
- CI: quiz benchmark error rate (today 1.3%), i18n completeness (today 100%
  for the interface, partial for question tips).

---

## 7. Appendix: file-by-file notes

| File | Lines | Notes |
|---|---|---|
| `app.js` | 2,433 | Screens, rounds, speech flow, settings, access UI. Google sign-in block (lines 25 to 633) can go. `DEFAULTS.hands` and `silence` are vestiges of hands-free mode. |
| `quiz.js` | 933 | Offline checker and chapter flow. The pure matching functions (`norm`, `words`, `against`, `decide`) should be exported for headless tests. |
| `speech.js` | 711 | Mature handling of Android TTS and recognition quirks. Keep. |
| `dictation.js` | 356 | Recorder. Change to binary upload (1.3), Opus (1.4), AudioWorklet (3.3). |
| `judge.js` | 335 | AI client with cache and busy state. Header comment says "off by default"; update it. |
| `access.js` | 275 | Access codes and score upload. Sound. |
| `scoring.js` | 419 | Offline interview scorer with grammar rules for Indian English. Keep. |
| `stats.js` | 402 | Dashboard. Fine. |
| `sync.js` | 258 | PocketBase backup. Remove. |
| `sw.js` | 100 | Manual asset list and cache name. Generate both (1.1). Fix skew (0.4). |
| `i18n.js` | 1,621 | 1,318 keys in three languages. Split per language (1.2). |
| `courses.js` | 126 | Registry and chapter splitting. Keep. |
| `admin.js` / `admin.html` | 1,057 | Clean. Add MFA (0.7), batch delete (0.11), batch export and monthly summary (2.5). |
| `backend/worker/interview-judge.js` | 730 | Provider stack and routes. Binary audio (1.3), KV resting (1.7), Workers AI (1.6). |
| `backend/worker/students.js` | 380 | Tokens, codes, progress. Add expiry (0.5), count on success (0.9). |
| `backend/worker/groq.js` | 165 | Fine. Stream the blob instead of decoding base64 (1.3). |
| `backend/supabase/schema.sql` | 300 | Good RLS. Add `assignments` (2.6) and a batch-delete function (0.11). |
| `backend/pb_migrations/`, `backend/README.md`, `vendor/` | | PocketBase. Remove. |
| `tools/*.html` | | Keep as manual checks; the benchmark moves to CI as well. |
| `design/` | | Design canvas export. Keep for reference; not shipped. |
