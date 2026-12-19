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

Or install the **Android app** (`Interview Prep.apk`, shared by WhatsApp or
Drive): open the file, allow installing from WhatsApp or Files when Android
asks, then **Install**. It is the same app with the same saved progress, opened
by Chrome without an address bar. A phone with both shows two icons; either can
be removed. How the APK is built is in [`twa/README.md`](twa/README.md).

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
microphone works badly. Every finished chapter gives a report card, which the
student can share as a picture (WhatsApp, a parent) with **Share my result**:
the score and counts only, never the answers.

**The quiz never shows the book's answer** - not after a question, not in the
report card, and not what a partly right answer missed. Multiple choice colours
only the option the student ticked. Every question not answered right sends the
student to the book instead. **Each chapter can be sat twice** (`MAX_TRIES` in
`quiz.js`): an attempt is spent on the first answer or skip of a sitting, so
closing the app part way does not get a free retry, and "Erase everything" does
not hand attempts back (switching student does, since it is a different person).
The sitting is saved on the phone as it goes, so if the app is closed or killed
part way its answers become the chapter's report card at the next start.
The count lives on the phone, so clearing the browser's data would reset it.

Chapters an instructor has **assigned** to the student's batch appear at the
top of Practice, with the due date and whether the student has done them.
Tapping one opens it.

The app follows the phone's **dark mode** setting.

| Trade | Chapter quiz |
|---|---|
| CNC machining | 12 chapters, 675 questions |
| Nursing (General Duty Assistant) | 14 chapters, 306 questions |
| Computer, Electrician, Automobile, E-vehicle, Welding | Coming soon |

**Mock Interview**: 13 general questions every trade
sits (self-introduction, hometown, family, education, salary, shifts), and 10
technical questions per trade. The interviewer asks aloud and the student
answers aloud. Each answer is marked out of 10 on six criteria, with advice,
grammar corrections and a model answer.

### How answers are marked

- **Chapter quiz**: on the phone, against the book answer, in all three
  languages at once. It weighs rare words more than common ones, gives no
  credit for repeating the question, and marks an opposite ("minimum" for
  "maximum") wrong. Every change is checked against every book answer in
  every language, typed and as speech recognition writes it (14,706 checks):
  0.33% of verdicts are off, most of them another question's answer passed.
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
an authenticator app. From there:

- add students one at a time or a whole batch, make a sign-up code for
  everyone, hand out codes (print or CSV), change or switch off a code, set an
  access end date and each student's AI marks per day (150 by default);
- **assign a chapter** to a batch with a due date, and see who has done it;
- see results chapter by chapter, and **Reports**: a month by batch (who used
  the app, quizzes, averages, who is improving), the month by student as CSV,
  and a batch's full results as CSV;
- **download a backup** of everything to keep on the institute's drive, and
  delete a finished batch.

A line at the top says when the Worker's daily check last ran, whether every
AI model is still offered, and when the weekly copy was made. The set-up steps
are in [`backend/supabase/README.md`](backend/supabase/README.md).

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
- **In Gujarati or Hindi mode the student is never told to use English** -
  not on screen, not in the spoken feedback, not by the AI, and not on the
  self-introduction either. Every question is shown in their language (and
  read aloud in it when the phone has that voice), and they are marked on what
  they said in whatever language they said it. The rule lives in one place,
  `qNeedsEnglish()` in `app.js`: English is required only in English mode. With
  AI off, an answer in their own language cannot be marked offline, and the app
  says so rather than showing a meaningless number.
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

AI providers, in the order tried: Groq (Llama, Whisper), then Gemini, then
Cloudflare Workers AI (Llama, Whisper) on the Worker's own account. All on free
tiers. The Worker rests a model whose quota is used up and tells the app
"busy" when all are. Details in [`backend/worker/README.md`](backend/worker/README.md).

Spoken answers go up as Opus (about a twelfth of the size of WAV) for English
and Hindi, and as WAV for Gujarati, whose first reader is Gemini.

### Running it on a computer

Any static server works; `file://` does not. For example:

```bash
npx --yes http-server . -p 8123 -c-1
```

Then open `http://localhost:8123`. The service worker, the microphone and
speech all work on `localhost`.

### Before every commit

```bash
node tools/build.js
```

```bash
node tools/test.js
```

`tools/build.js` writes `content-index.js` (which trade has a book) and the
file list and cache name in `sw.js`. The cache name is a hash of every file the
app loads, so any change gives a new version, and a phone that opens the app
online installs it as a whole and reloads itself between screens. Nothing is
bumped by hand any more.

`tools/test.js` checks that every interface key exists in all three
languages, that every question bank and book is complete in gu, en and hi,
the offline interview scorer's cases, and runs the chapter-quiz checker over
every book answer in every language (14,706 checks, 48 errors today). Add
`--quick` to skip that last part.

GitHub runs both on every push (`.github/workflows/check.yml`) and marks the
commit red if either fails. Nothing to install: plain Node, no packages.

The Worker is deployed separately, from `backend/worker/` only, with
`wrangler deploy`. The database schema is applied by pasting
`backend/supabase/schema.sql` into the Supabase SQL editor; it is safe to run
again.

### What a phone loads

Only English and the interview banks load at start. Gujarati and Hindi
(`i18n-gu.js`, `i18n-hi.js`) load when chosen, and a trade's book
(`chapters-*.js`, `mcq-*.js`) when it is first opened. The student's own trade
and any trade with a chapter assigned load in the background a moment after
start. The service worker still caches all of it at install, so everything
works offline. A launch parses about 0.9 MB of script instead of 3.1 MB.

### File layout

| File | What it does |
|---|---|
| `index.html` | Every screen and all the CSS |
| `app.js` | Screens, the interview round, the spoken exchange, settings, consent, access UI |
| `quiz.js` | Chapter Quiz: chapter list, the offline checker, report card and its share picture |
| `speech.js` | Speaking and listening through the Web Speech API, with the Android quirks handled |
| `dictation.js` | Records a whole answer (Opus and WAV) and uploads it to the Worker (AI marking on only) |
| `dictation-worklet.js` | The recorder's audio-thread part (AudioWorklet) |
| `judge.js` | AI marking client: payload, cache, busy state, merge with the offline score |
| `access.js` | Access codes and sending scores to the institute |
| `scoring.js` | Offline interview marking, grammar rules, the safety gate |
| `stats.js` | The Home dashboard |
| `avatar.js` | The interviewer tile and its status badge |
| `i18n.js` | Every interface string in English, and the language loader |
| `i18n-gu.js`, `i18n-hi.js` | The same strings in Gujarati and Hindi |
| `i18n-content.js` | Course names, category names and safety-point labels in three languages |
| `courses.js` | Course and chapter registry; splits long chapters into parts; loads a book when needed |
| `content-index.js` | Written by `tools/build.js`: each trade's book files and chapter count |
| `questions.js`, `bank-*.js` | Interview questions: 13 general, 10 per trade |
| `chapters-*.js`, `mcq-*.js` | Book questions and their multiple-choice distractors (CNC, Nursing) |
| `sw.js` | Offline cache; its file list and cache name are written by `tools/build.js` |
| `admin.html`, `admin.js` | The instructors' page |
| `twa/` | The Android app (Trusted Web Activity): its Bubblewrap config and README |
| `backend/worker/` | The Cloudflare Worker and its README |
| `backend/supabase/` | `schema.sql`, optional `insights.sql` for Looker Studio, and the README |
| `tools/build.js`, `tools/test.js` | The build and the checks (see above) |
| `tools/import.js`, `tools/templates/` | Trainers' spreadsheets into question files (see below) |
| `tools/*.html` | Manual test pages: scoring, microphone, voices |
| `.github/workflows/check.yml` | Runs the build check and the tests on every push |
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

### New questions from a spreadsheet

Trainers fill in a copy of a template in `tools/templates/`, in Excel or Google
Sheets, keeping the first row as it is:

- `interview-questions.csv`: new interview questions for any course;
- `chapter-book.csv`: a whole trade's book for Chapter Quiz, with optional
  wrong answers for multiple choice.

One `.xlsx` can hold both kinds on separate sheets. Then:

```bash
node tools/import.js trainers-file.xlsx --dry-run
```

```bash
node tools/import.js trainers-file.xlsx
```

The first command only checks: every problem is listed with its sheet and row
(a missing translation, an id already used, a category with no English or
Hindi name), and formal words students do not say (સલામતી, दबाव) are flagged.
Nothing is written until there are no problems. New interview questions go at
the end of the course's bank; a book becomes `chapters-<trade>.js` and
`mcq-<trade>.js` (an existing book needs `--replace`). Then run the build and
the tests as above. A new book needs no other change: the build adds it.

### Adding an interview question by hand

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
3. Add the trade to `TRADES` in `admin.js` and to `COURSE_I18N` in `i18n-content.js`.
4. Run `node tools/build.js` and `node tools/test.js`.

### Adding a trade's book to Chapter Quiz by hand

The spreadsheet route above is easier. By hand:

1. Create `chapters-<course id>.js` with `registerChapters("<course id>", [...])`:
   one `{ id, no, title, titles: { en, hi }, qs: [{ t, q, a, en: { q, a }, hi: { q, a } }] }`
   per chapter. `q` is the question and `a` the book answer in Gujarati; `t`
   the section name; `en` and `hi` the translations, keeping the answer's lines
   and numbers exactly and keeping trade words in English. Copy
   `chapters-nursing.js`.
2. Optionally `mcq-<course id>.js` with three wrong options per question and
   language (copy `mcq-nursing.js`). Without it the multiple-choice mode uses
   other questions' answers.
3. Run `node tools/build.js`. Books are not `<script>` tags; the build lists
   them in `content-index.js` and the app loads one when it is opened.

A chapter of more than 25 questions whose sections each hold at least 10 is
offered as parts (`PART_MAX`, `PART_MIN` in `courses.js`). Write each question
the way an interviewer says it aloud: the full name of a tool or unit, no
brackets, acronyms only where they are said as letters at work.

### Manual test pages

`tools/test.js` covers what can run without a phone. For the rest,
`tools/mic-test.html` and `tools/mic-restart-test.html` exercise the
microphone handling and `tools/voices.html` previews installed voices; open
them on a phone. `tools/scoring-test.html` is the browser version of the
scoring cases.

### What was removed, and why

Earlier versions had a Google sign-in on the welcome screen and an optional
PocketBase backup of scores. Both were replaced by access codes and Supabase
(November 2026): the institute needs to know which student a score belongs
to, and a code it hands out does that without a Google account on every
phone. The old code is in the git history before this README.
