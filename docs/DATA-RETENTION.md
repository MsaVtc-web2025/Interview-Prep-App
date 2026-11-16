# Student data: what is kept, where, and for how long

**MSA-VTC (Muniseva Ashram Vocational Training Centre)**
Applies to the Interview Prep app. Reviewed 16 November 2026.

India's Digital Personal Data Protection Act 2023 asks three things of the
institute: tell the student what is collected and why, keep it only as long
as it is needed, and delete it after that. This page is how the app meets
them. Keep it current when anything below changes.

## What the student is told

The first time the app opens, before anything else, the student sees the
consent screen (`scConsent` in `index.html`). In their own language it says:

- the interviewer asks aloud and they answer by voice or by typing;
- online, a spoken answer is recorded and sent to an AI service (Groq and
  Google) to be written down and marked, without their name, and the
  recording is deleted once marked;
- their scores, and nothing else, go to MSA-VTC;
- with no internet, or with AI marking turned off, nothing leaves the phone.

They choose **Continue with AI marking** or **Practise on this phone only**,
and can change that at any time under Profile → AI evaluation. The screen is
shown again whenever its text changes (`CONSENT_VERSION` in `app.js`), and to
the next student on a shared phone (Profile → Institute → Switch student).

## What is kept, and where

| Data | Where | Why | Kept until |
|---|---|---|---|
| Answer text (typed or transcribed) | The student's phone only (`localStorage`) | The student's own history and report cards | The student erases it (Profile → Erase everything), or switches student |
| The recording of a spoken answer | Nowhere. It passes through the Cloudflare Worker to the AI service (Groq, Google, or Cloudflare Workers AI) and is not stored or logged; the log line has only its size, type and the model | Transcription and marking | Deleted by the AI service once the reply is sent. Groq, Google and Cloudflare state they do not use API audio to train models; check their current terms once a year |
| Name, trade, batch, mobile number, access code | Supabase (`students`) | To give access and to show results to the instructor | 12 months after the batch's access end date (`expires_on`), or when the batch is deleted, whichever is first |
| First name, last name and mobile typed on the phone | Supabase (`students`) | To match a student to their record on a new phone; a different name flags a shared code | Same as the row above |
| Device id and browser user-agent | Supabase (`devices`) | To spot a code shared across many phones | Deleted with the student |
| Chapter quiz scores and interview scores | Supabase (`quiz_attempts`, `interview_answers`) | Progress by student and by batch; reports to funders in aggregate | Deleted with the student. Aggregate numbers (batch averages) may be kept in reports without names |
| AI calls per day | Supabase (`ai_usage`) | The daily cap per student | Deleted with the student |
| Admin email | Supabase (`admins`, `auth.users`) | Who may open the admin page | While they are staff |
| Chapters assigned to a batch | Supabase (`assignments`) | Shown on the batch's phones | Until an instructor removes it; deleted with nothing else, as it names no student |
| Weekly copy of every table above | Supabase Storage, private `backups` bucket | Undo a mistake (a batch deleted by error) | Eight weeks, then the Worker deletes it |
| A downloaded backup file | The institute's own drive (admin page → Download a backup) | Recovery if the Supabase project is lost | The same 12 months as the batch it holds; never emailed or shared |
| The report-card picture a student shares | Wherever the student sends it, from their own phone | The student's own choice | Not the institute's to keep; it holds the chapter, score and counts, never answers |
| Cron status (when the checks ran, which AI models exist) | Supabase (`system_status`) | Warn instructors when something stops working | Overwritten each run; holds nothing about students |

Nothing on the server ever holds an answer or a recording. The tables have
no column for them (`backend/supabase/schema.sql`).

## The rule

1. **A batch is deleted 12 months after its access end date**, or sooner once
   its results have been exported. Its rows leave the weekly copies within
   eight weeks after that. Admin page: choose the batch in the filter,
   press **Download list (CSV)** if the numbers are still needed, then
   **Delete this batch**. Deletion cascades to codes, phones, scores and AI
   counters.
2. **A student who asks** to have their data removed is deleted the same day:
   open the student, **Delete student**.
3. **Exports** (CSV files) are kept on the institute's own drive under the
   same 12-month rule, and never shared outside MSA-VTC with names attached.
4. **Reports to funders and partners** use counts and averages only.

## Who can see what

- Students see their own phone's data only. They never talk to the database.
- Instructors listed in `public.admins` see every student, after signing in
  with a password and, once set up, an authenticator code.
- The AI services see the question, the answer or recording, and a language
  code. Never a name, mobile number or id.
- Cloudflare sees request logs (size, timing, model, result code). Never the
  answer text.

## Where this is enforced in code

| Rule | Where |
|---|---|
| Consent before anything leaves the phone | `app.js` `giveConsent`, `phoneListens`, `beginListen` |
| No answer text to the institute | `access.js` `interviewRow`, `quizRow`; the schema has no column for it |
| No recording stored | `backend/worker/interview-judge.js` and `groq.js`: audio is forwarded, never written |
| Row-level security | `backend/supabase/schema.sql` |
| Batch deletion | `admin.js` `deleteBatch` |
| Token expiry (180 days) | `backend/worker/students.js` `TOKEN_MAX_MS` |
