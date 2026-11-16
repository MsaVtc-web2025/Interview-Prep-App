# Interview Prep

**MSA-VTC (Muniseva Ashram Vocational Training Centre)**

A phone app that prepares vocational training students for job interviews.
An on-screen interviewer asks a question aloud, the student answers by
speaking or typing, and the marks, advice and a model answer come back in the
student's language. It also quizzes them chapter by chapter on their trade's
course book.

- Students: `https://msavtc-web2025.github.io/Interview-Prep-App/`
- Instructors: the same address with `/admin.html`

It is a progressive web app: it installs from Chrome, works with no internet,
and costs nothing to run. The audit and the plan for what comes next are in
[`docs/ENHANCEMENT-PLAN.md`](docs/ENHANCEMENT-PLAN.md). What is kept about a
student, and for how long, is in [`docs/DATA-RETENTION.md`](docs/DATA-RETENTION.md).

---

## Part 1: for instructors

### Putting it on a phone

1. Open the student link in **Chrome** on the phone.
2. Chrome menu (⋮) → **Add to Home screen** → **Install**.

After that the app opens from its own icon, with or without internet. Only the
first opening needs internet.

### The first time it opens

1. **Language**: English, ગુજરાતી or हिन्दी. It changes the whole interface,
   the questions, the feedback and the voice. It can be changed any time.
2. **Access**: the student types their first name, last name, mobile number and
   the code the institute gave them (a personal code from the admin page, or
   the one sign-up code shared with a whole batch). A phone keeps its access;
   the code is typed once.
3. **Consent**: one screen that says what leaves the phone. The student picks
   **Continue with AI marking** or **Practise on this phone only**. Either
   way the app works fully; the choice can be changed under Profile → AI
   evaluation. It is shown again to the next student on a shared phone.

### What students see

Three tabs: **Home** (progress), **Practice**, **Profile**.

**Practice** opens on **Chapter Quiz**: the trade's course book, one quiz per
chapter, asked in the app's language. Answers are checked on the phone against
the book answer, instantly and offline. A long chapter is offered as parts,
one per section of the book. There is a multiple-choice mode for phones whose
microphone works badly. Every finished chapter gives a report card.

| Trade | Chapter quiz |
|---|---|
| CNC machining | 12 chapters, 675 questions |
| Nursing (General Duty Assistant) | 14 chapters, 306 questions |
| Computer, Electrician, Automobile, E-vehicle, Welding | Coming soon |

**Interview Quiz** is the mock interview: 13 general questions every trade
sits (self-introduction, hometown, family, education, salary, shifts), and 10
technical questions per trade. The interviewer asks aloud and the student
answers aloud. Each answer is marked out of 10 on six criteria, with advice,
grammar corrections and a model answer.

### How answers are marked

- **Chapter quiz**: on the phone, against the book answer, in all three
  languages at once. It weighs rare words more than common ones, gives no
  credit for repeating the question, and marks an opposite ("minimum" for
  "maximum") wrong. Measured on 24,129 generated answers, 1.3% of verdicts are
  off.
- **Interview, with AI marking on** (the default): the answer goes to an AI
  service that reads it for meaning and writes the advice in the student's
  language. A badge on the result says **Marked by AI**.
- **Interview, with AI off or no internet**: the phone counts key words and
  checks grammar. The badge says **Marked offline (counts key words)**. This is
  guidance, not a teacher's judgement.
- **The safety gate** is always on the phone: miss a mandatory point ("emergency
  stop" on CNC, "switch off the supply" for an electrician, "helmet" for
  welding, "wash your hands" for nursing) and the score is capped at 6,
  whatever the AI says.

### What leaves the phone

| Leaves the phone | Goes to | Never leaves |
|---|---|---|
| A spoken interview answer (the recording) and a typed one, with the question and a language code, **when AI marking is on and the phone is online** | The AI service, through the institute's own Cloudflare Worker. Not stored. | The student's name or number with it |
| Scores, right/partial/wrong counts, chapter, dates | MSA-VTC's database (Supabase), shown on the admin page | The answer text or the recording |
| Nothing, with AI marking off or no internet | | |

Chapter quiz answers never leave the phone at all. The full rule, with
retention periods, is in `docs/DATA-RETENTION.md`.

### The admin page

Instructors sign in with their email, password and (once set up) a code from
an authenticator app. From there: add students one at a time or a whole batch,
make a sign-up code for everyone, hand out codes (print or CSV), change or
switch off a code, set an access end date, set each student's AI marks per
day (150 by default), see results chapter by chapter, download CSVs, and delete
a finished batch. The set-up steps are in
[`backend/supabase/README.md`](backend/supabase/README.md).

### Settings students can change (Profile)

| Setting | What it does |
|---|---|
| App language | English, Gujarati, Hindi |
| Ask questions aloud | Turn the interviewer's voice off |
| Speaking speed | Slow (default), normal, fast |
| Interviewer voice | Which installed voice reads aloud; automatic (a male voice where the phone has one) unless an instructor picks |
| Read the feedback aloud | The advice, in the student's language |
| AI evaluation | The consent choice, on or off |
| Institute | Who this phone is signed in as; send results now; switch student on a shared phone |
| Erase everything | Clears this phone's practice history |

Profile → About also reports whether the phone has a microphone and a voice
for each language.

### Things worth knowing

- **Speaking** works offline if the voice is installed on the phone. With no
  Gujarati voice the app shows the Gujarati text but speaks English. To install
  one: phone Settings → Language & input → Text-to-speech.
- **Listening** needs internet on every path: the phone's own recognition is
  Google's, and AI marking records and uploads. With no internet, students
  type, and marking still works.
- **A student answering in Gujarati or Hindi** is marked on what they said,
  not on their English, except on the two self-presentation questions a real
  interviewer insists on hearing in English. With AI off, an answer in their
  own language cannot be marked offline, and the app says so rather than
  showing a meaningless number.
- **The free AI pools run out** on a heavy day. The app then says "AI busy",
  marks on the phone, and tries again later. Nobody is blocked.
- **The phone's back button** moves within the app; on the three tabs it takes
  two presses to leave.

---

## Part 2: for developers

### Stack

| Part | Where | Runs on | Cost |
|---|---|---|---|
| Student app (plain HTML, CSS and JavaScript, no build step) | this folder | GitHub Pages | ₹0 |
| AI proxy, access codes, score upload | `backend/worker/` (Cloudflare Worker) | Cloudflare free plan | ₹0 |
| Students and results | `backend/supabase/` (Postgres) | Supabase free plan | ₹0 |
| Admin page | `admin.html`, `admin.js` | GitHub Pages, talks to Supabase directly | ₹0 |

AI providers, in the order tried: Groq (Llama, Whisper), then Gemini. Both on
free tiers. The Worker rests a model whose quota is used up and tells the app
"busy" when all are. Details in [`backend/worker/README.md`](backend/worker/README.md).

### Running it on a computer

Any static server works; `file://` does not. For example:

```bash
npx --yes http-server . -p 8123 -c-1
```

Then open `http://localhost:8123`. The service worker, the microphone and
speech all work on `localhost`.

### Releasing

Every file the phone uses is listed in `ASSETS` in `sw.js` and cached under one
name. **Whenever any file changes, bump `CACHE` in `sw.js`** (v71 → v72). A
phone that opens the app online then installs the new version as a whole and
reloads itself between screens. Without the bump, installed phones keep the
old version for ever.

The Worker is deployed separately, from `backend/worker/`, with
`wrangler deploy`. The database schema is applied by pasting
`backend/supabase/schema.sql` into the Supabase SQL editor; it is safe to run
again.

### File layout

| File | What it does |
|---|---|
| `index.html` | Every screen and all the CSS |
| `app.js` | Screens, the interview round, the spoken exchange, settings, consent, access UI |
| `quiz.js` | Chapter Quiz: chapter list, the offline checker, report card |
| `speech.js` | Speaking and listening through the Web Speech API, with the Android quirks handled |
| `dictation.js` | Records a whole answer as one WAV and sends it to the Worker (AI marking on only) |
| `judge.js` | AI marking client: payload, cache, busy state, merge with the offline score |
| `access.js` | Access codes and sending scores to the institute |
| `scoring.js` | Offline interview marking, grammar rules, the safety gate |
| `stats.js` | The Home dashboard |
| `avatar.js` | The interviewer tile and its status badge |
| `i18n.js` | Every interface string in three languages |
| `i18n-content.js` | Course names, category names and safety-point labels in three languages |
| `courses.js` | Course and chapter registry; splits long chapters into parts |
| `questions.js`, `bank-*.js` | Interview questions: 13 general, 10 per trade |
| `chapters-*.js`, `mcq-*.js` | Book questions and their multiple-choice distractors (CNC, Nursing) |
| `sw.js` | Offline cache; `CACHE` is the release number |
| `admin.html`, `admin.js` | The instructors' page |
| `backend/worker/` | The Cloudflare Worker and its README |
| `backend/supabase/` | `schema.sql`, optional `insights.sql` for Looker Studio, and the README |
| `tools/*.html` | Manual test pages: scoring benchmark, microphone, voices |
| `docs/` | The enhancement plan and the data-retention rule |

### The six interview criteria

| Interview modes | Technical modes | What is measured |
|---|---|---|
| Clear communication | Clear communication | Length, relevance, filler words |
| Complete sentences | Complete sentences | Sentences with a subject and a verb, not a word list |
| Clarity of thought | Order of steps | Structure; on a "how do you" question, the order |
| Grammar and word choice | Grammar and word choice | Common Indian-English mistakes, Gujarati or Hindi words in an English answer |
| Answer accuracy | Technical accuracy | Expected points covered (offline) or meaning (AI) |
| Coherence of speech | Coherence of speech | Flow, repetition |

Technical modes weight accuracy most and accept a short correct answer.

### Adding an interview question

Open the file for the course (`questions.js`, `bank-cnc.js` and so on) and add
after the last question:

```js
{
  id: 11,
  cat: "સલામતી",                    // category, in Gujarati (the key into i18n-content.js)
  q: "Question in English?",
  kw: [["keyword1", "synonym"], ["keyword2"]],
  must: [{ kw: ["emergency stop", "e-stop"], gu: "ઇમરજન્સી સ્ટોપ બટન તપાસવું" }],
  gu: "Model answer and explanation, in Gujarati.",
  en: "Sample answer in English.",
  tip: "A specific hint, in Gujarati.",
  needsEnglish: false,              // true only where an interviewer insists on English
  i18n: {
    gu: { q: "..." },                                   // the question in Gujarati
    hi: { q: "...", gu: "explanation", tip: "hint" },   // and in Hindi
    en: { gu: "explanation", tip: "hint" }
  }
}
```

- Each `[...]` in `kw` is one expected point; any word in it counts.
- `must` is only for mandatory points. Missing one caps the score at 6.
- A new `cat` or `must` label needs a row in `CAT_I18N` or `MUST_I18N` in
  `i18n-content.js`; without it the label shows in Gujarati.
- Write technical words the way students say them: `Safety`, `Patient`,
  `Pressure`, not the formal Gujarati.

### Adding a course

1. Copy any `bank-*.js` to `bank-<name>.js` and change the `registerCourse` call.
2. Add its `<script>` line in `index.html` after the other banks.
3. Add the filename to `ASSETS` in `sw.js` and bump `CACHE`.
4. Add the trade to `TRADES` in `admin.js` and to `COURSE_I18N` in `i18n-content.js`.

### Adding a trade's book to Chapter Quiz

1. Create `chapters-<course id>.js` with `registerChapters("<course id>", [...])`:
   one `{ id, no, title, titles: { en, hi }, qs: [{ t, q, a, en: { q, a }, hi: { q, a } }] }`
   per chapter. `q` is the question and `a` the book answer in Gujarati; `t`
   the section name; `en` and `hi` the translations, keeping the answer's lines
   and numbers exactly and keeping trade words in English. Copy
   `chapters-nursing.js`.
2. Optionally `mcq-<course id>.js` with three wrong options per question and
   language (copy `mcq-nursing.js`). Without it the multiple-choice mode uses
   other questions' answers.
3. Add both `<script>` lines in `index.html`, both files to `ASSETS` in
   `sw.js`, and bump `CACHE`.

A chapter of more than 25 questions whose sections each hold at least 10 is
offered as parts (`PART_MAX`, `PART_MIN` in `courses.js`). Write each question
the way an interviewer says it aloud: the full name of a tool or unit, no
brackets, acronyms only where they are said as letters at work.

### Tests

`tools/scoring-test.html` runs the offline interview scorer over every
question; `tools/mic-test.html` and `tools/mic-restart-test.html` exercise the
microphone handling; `tools/voices.html` previews installed voices. Open them
in a browser; every line should be green. The chapter-quiz benchmark numbers in
Part 1 come from a run over every book answer in every language.

### What was removed, and why

Earlier versions had a Google sign-in on the welcome screen and an optional
PocketBase backup of scores. Both were replaced by access codes and Supabase
(November 2026): the institute needs to know which student a score belongs
to, and a code it hands out does that without a Google account on every
phone. The old code is in the git history before this README.
