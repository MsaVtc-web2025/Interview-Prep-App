/* Interface language layer (i18n): English (default), Gujarati, Hindi.

   The questions always stay in English and the student always answers in
   English - that is the point of the training. Changing the language only
   changes what the app itself says and writes.

   To add a new line, add the same key in English below and in i18n-gu.js and
   i18n-hi.js. A missing key falls back to English, so nothing ever renders
   blank. tools/test.js fails when a key is missing from one language.

   Only English is here. Gujarati and Hindi are loaded when chosen
   (loadLang), so a phone parses one language rather than three.
*/
"use strict";

const LANGS = [
  { id: "en", label: "English",   font: '-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Arial,sans-serif' },
  { id: "gu", label: "ગુજરાતી",   font: '"Noto Sans Gujarati","Shruti",-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Arial,sans-serif' },
  { id: "hi", label: "हिन्दी",     font: '"Noto Sans Devanagari","Nirmala UI","Mangal",-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Arial,sans-serif' }
];

/* Which voice to use when speaking the feedback */
const LANG_VOICE = { en: "en", gu: "gu", hi: "hi" };

const STRINGS = {

/* ==================== ENGLISH ==================== */
en: {
  "app.name": "Interview Prep",
  "app.tagline": "Questions in English · Answer aloud in English · Feedback in English",

  "home.heading": "Which course do you want to practise?",
  "home.lang": "App language",
  "home.chooseCat": "Choose a category",
  "home.progress": "Your overall progress",
  "home.foot2": "Scoring is automatic — it is guidance, not a final verdict.",

  "st.answered": "Answered",
  "st.avg": "Average score",
  "st.weak": "Needs work",
  "st.hours": "Time practised",
  "st.streakLab": "Day streak",
  "st.strong": "Strongest",

  "tab.home": "Home",
  "tab.practice": "Practice",
  "tab.profile": "Profile",

  "prac.heading": "Choose a category",
  "prac.lead": "Real interview questions, asked aloud. Answer aloud in English.",

  "pmode.chapter": "Chapter Quiz",
  "pmode.interview": "Interview Quiz",
  "quiz.lead": "Questions from your course book, one chapter at a time. Answer in your own words.",
  "quiz.nChapters": "{n} chapters",
  "quiz.soon": "Coming soon",
  "quiz.loading": "Opening the book…",
  "quiz.loadFail": "This book could not be opened. Connect to the internet once and try again.",
  "load.interview": "Please wait, loading your mock interview…",
  "load.quiz": "Please wait, loading your chapter quiz…",
  "load.book": "Please wait, opening the book…",
  "load.report": "Please wait, loading your report card…",
  "load.lang": "Please wait, changing the language…",
  "load.code": "Please wait, checking your code…",
  "quiz.share": "Share my result",
  "quiz.shareText": "I scored {p}% in {ch} ({trade}) on the MSA-VTC Interview Prep app.",
  "quiz.copied": "Copied - paste it where you like.",
  "assign.title": "Given by your instructor",
  "assign.due": "Due {date}",
  "assign.wasDue": "Was due {date}",
  "assign.done": "Done · {p}%",
  "assign.todo": "Not started",
  "assign.late": "Overdue",
  "err.storageFull": "This phone's storage for the app is full. Older answers keep their scores but not their words.",
  "quiz.chLead": "{n} chapters · tap one to start its quiz.",
  "quiz.bookGu": "Questions not translated yet are asked in Gujarati, as in the book.",
  "quiz.last": "Last score {p}%",
  "quiz.best": "Best {p}%",
  "quiz.viewReport": "Report card",
  "quiz.ch": "Chapter {no}",
  "quiz.part": "Part {n}",
  "quiz.skip": "Skip question",
  "quiz.seeReport": "See report card",
  "quiz.noGuVoice": "This phone has no Gujarati voice, so the question was not read aloud. Read it above, then tap “Answer”.",
  "quiz.right": "Correct!",
  "quiz.rightD": "Your answer matches the book.",
  "quiz.partial": "Partly right",
  "quiz.partialD": "Part of the answer is there. Check this question in your book.",
  "quiz.wrong": "Not correct",
  "quiz.wrongD": "Don't worry — look this question up in your book later.",
  "quiz.missing": "Also say:",
  "quiz.feedback": "Feedback",
  "quiz.sayRight": "Correct answer!",
  "quiz.stillListening": "Still listening - say your answer, then tap the button when you have finished.",
  "quiz.sayPartial": "Partly right.",
  "quiz.sayWrong": "That is not correct.",
  "quiz.report": "Report card",
  "quiz.org": "MSA-VTC · Muniseva Ashram Vocational Training Centre",
  "quiz.student": "Student: {name}",
  "quiz.asked": "{a} of {n} questions answered",
  "quiz.cRight": "Right",
  "quiz.cPart": "Partly",
  "quiz.cWrong": "Wrong",
  "quiz.cSkip": "Skipped",
  "quiz.qn": "Q{n}",
  "quiz.yourAns": "Your answer",
  "quiz.noAns": "Skipped — no answer",
  "quiz.bookAns": "Correct answer (from the book)",
  "quiz.again": "Try this chapter again",
  "quiz.checkBook": "Find the answer in your book.",
  "quiz.triesLeftN": "{n} attempts left",
  "quiz.triesLeft1": "1 attempt left",
  "quiz.triesNone": "No attempts left",
  "quiz.noTries": "You have used all {n} attempts at this chapter.",
  "quiz.recovered": "An unfinished chapter quiz was saved to its report card.",
  "quiz.toChapters": "Back to chapters",
  "prof.title": "Profile",

  "unit.h": "{v} h",
  "unit.min": "{v} min",
  "stats.title": "Your progress",
  "stats.lead": "How is your practice going?",
  "stats.nAns": "{n} answers",
  "stats.notStarted": "Not started yet",
  "stats.thisWeek": "This week",
  "stats.weekAvg": "Weekly average",

  "stats.overall": "Overall rating",
  "stats.overallD": "Across all {n} answers you have given.",
  "stats.trendNew": "Answer a few more and your trend appears here.",
  "stats.trendUp": "Up {d} on your recent answers — keep going.",
  "stats.trendDown": "Down {d} on your recent answers. Slow down and answer in full sentences.",
  "stats.trendFlat": "Holding steady on your recent answers.",

  "stats.time": "Time spent per day",
  "stats.timeD": "Minutes of practice over the last seven days.",
  "stats.noTime": "Practice time is measured from now on. Answer one question and this chart starts filling in.",

  "stats.byCrit": "Your skills",
  "stats.byCritD": "Your average on each thing the app looks at.",
  "stats.recent": "Recent answers",
  "stats.weekFoot": "{n} answers · {dur} of speaking practice",
  "stats.vsLast": "{d} min vs last week",
  "btn.keepPractising": "Keep practising",
  "rel.today": "today",
  "rel.yesterday": "yesterday",
  "rel.days": "{n} days ago",
  "stats.byMode": "By question type",
  "stats.byModeD": "General interview questions against trade questions.",
  "stats.modeInterview": "Interview",
  "stats.modeTech": "Technical",
  "stats.byCourse": "By course",
  "stats.byCourseD": "Where you are strong and where to put your next hour.",

  "stats.next": "What to do next",
  "stats.nextD": "Picked from your own answers.",
  "stats.empty": "No practice yet",
  "stats.emptyD": "Pick a category on the Practice tab and answer your first question. Your scores, practice time and suggestions all appear here.",
  "stats.goPractise": "Go to Practice",
  "stats.emptyIv": "No interview scores yet",
  "stats.emptyIvD": "Your Chapter Quiz practice counts in the streak above. Answer an Interview Quiz question on the Practice tab and your scores, skills and suggestions appear here.",

  "rec.safety.t": "Do not skip the safety points",
  "rec.safety.d": "Your recent answers were missing compulsory safety points — {n} in total. In industry an answer without them is not accepted, however good the rest is.",
  "rec.weak.t": "Work on {crit}",
  "rec.crit.communication": "Say a little more, and cut the filler words. Aim for four or five clear sentences.",
  "rec.crit.sentences": "Answer in full sentences — start with a subject and a verb, not a single word.",
  "rec.crit.thought": "Put your points in order: first what you did, then how, then the result.",
  "rec.crit.speechGrammar": "Speak slowly enough for the words to come out clean. Read the grammar corrections after each answer.",
  "rec.crit.accuracy": "Cover the key points of the question. Read the model answer before trying again.",
  "rec.crit.coherence": "Keep one thought running through the answer instead of jumping between ideas.",
  "rec.time.t": "Practise {m} more minutes this week",
  "rec.time.d": "Half an hour a week is enough to feel the difference. Two or three questions a day gets you there.",
  "rec.mock.t": "Finish a full mock interview",
  "rec.mock.d": "Interview (general) still has {n} questions to answer. Doing them all in one sitting is what gives you the real feel of an interview.",
  "rec.newCourse.t": "Try {course}",
  "rec.newCourse.d": "You have not opened this one yet. Trade questions are where employers test what you actually know.",
  "rec.good.t": "You are in good shape",
  "rec.good.d": "Scores are healthy across the board. Keep the habit going and try a course you have not touched yet.",

  "day.sun": "Sun",
  "day.mon": "Mon",
  "day.tue": "Tue",
  "day.wed": "Wed",
  "day.thu": "Thu",
  "day.fri": "Fri",
  "day.sat": "Sat",

  "road.trail": "Chapter to interview trail",
  "road.cats": "Categories",
  "road.current": "Current",
  "road.close": "Close",
  "road.start": "START",
  "road.unit": "Unit {n}",
  "road.chapter": "Chapter {n}",
  "road.chapters": "Chapters {a}–{b}",
  "road.done": "done",
  "road.final": "Final milestone · Voice interview",
  "road.avg": "{v} avg",
  "road.stDone": "Completed",
  "road.stNext": "Up next",
  "road.stTodo": "Not started",
  "road.stStarted": "Started",
  "road.startCh": "Start chapter quiz",
  "road.startIv": "Start interview quiz",

  "dl.mon": "M",
  "dl.tue": "T",
  "dl.wed": "W",
  "dl.thu": "T",
  "dl.fri": "F",
  "dl.sat": "S",
  "dl.sun": "S",
  "streak.week1": "Week Streak",
  "streak.weeks": "Week Streak",
  "streak.day1": "Day Streak",
  "streak.days": "Days Streak",
  "streak.great": "You are doing really great!",
  "streak.greatName": "You are doing really great, {name}!",
  "streak.start": "Practise today to start your streak.",
  "streak.thisWeek": "This week",
  "streak.yourStats": "Your Stats",
  "streak.sDays": "Days",
  "streak.sAnswers": "Answers",
  "streak.sQuizzes": "Quizzes",
  "streak.sMinutes": "Minutes",
  "streak.keepGoing": "You're doing great - keep the momentum going!",
  "streak.keepAlive": "Practise today to keep your streak going.",
  "streak.startNew": "Practise today to start a new streak.",
  "streak.longest": "Longest streak:",
  "streak.oneDay": "1 day",
  "streak.nDays": "{n} days",

  "tile.questions": "{n} questions",
  "tile.done": "{n} answered · avg {a}",

  "run.progress": "This course",
  "run.answerLabel": "Your answer (in English)",
  "run.typePlaceholder": "Type your answer in English here.",
  "run.back": "Back",
  "run.settings": "Settings",

  "status.ready": "Ready — tap “Answer”",
  "status.asking": "Asking the question…",
  "status.micOpening": "Getting the mic ready…",
  "status.transcribing": "Reading your answer…",
  "dict.endingIn": "Recording stops in {n} seconds — press the button when you are done.",
  "status.listening": "Listening… speak in English",
  "status.listenFree": "Listening… answer in your own words",
  "err.noVoice": "No working voice on this phone, so the question could not be read aloud. Read it above, then tap “Answer”. To fix it: Settings → Language & input → Text-to-speech.",
  "run.answerLabelFree": "Your answer",
  "run.typePlaceholderFree": "Type your answer here.",
  "res.needsNet": "This answer needs internet to be marked. Try again when you are online.",
  "status.scoring": "Checking your answer…",
  "status.feedback": "Your feedback is ready",

  "btn.answer": "🎤 Answer",
  "btn.startAnswer": "⏭ Start answering",
  "btn.done": "✓ Done answering",
  "btn.checking": "Checking…",
  "btn.next": "Next question →",
  "btn.nextIn": "Next question → ({n})",
  "btn.repeat": "Hear it again",
  "btn.skip": "Skip",
  "btn.type": "Type instead",
  "btn.clear": "Clear",
  "btn.check": "Check my answer",
  "btn.hearModel": "🔊 Hear the model answer",
  "btn.start": "Start mock interview",
  "brief.eyebrow": "Before you begin",
  "brief.meta": "{n} questions · about {m} minutes",
  "brief.i1": "Sit somewhere quiet. The mic picks up background noise too.",
  "brief.i2": "The question is asked in English. Answer aloud in English, in full sentences.",
  "brief.i2Free": "The question is asked in your language. Answer aloud in your own words, in full sentences.",
  "brief.i2NoVoice": "The question is shown in your language. Answer aloud in your own words, in full sentences.",
  "brief.i3": "Answer all {n} questions — that is what gives you the real feel of an interview.",
  "brief.i4": "Read the feedback after every answer. That is where the improvement comes from.",
  "sum.done": "Back to practice",
  "sum.again": "Start a new interview",
  "sum.retry": "Retry the {n} you skipped",
  "sum.skipped": "You skipped {n}.",
  "sum.weakest": "Needs most work: {w}",
  "sum.answered": "You answered {a} of {n} questions.",
  "sum.heading": "Well done for finishing",
  "sum.title": "Interview finished",
  "run.progA": "{a} of {n} questions answered",
  "brief.restart": "Start again",
  "brief.resume": "Continue your interview ({a}/{n} answered)",
  "btn.close": "Close",
  "btn.continue": "Continue",
  "btn.skipName": "Skip for now",
  "btn.change": "Change",
  "btn.finish": "Finish",
  "welcome.title": "Welcome",
  "welcome.lead": "Practise real job-interview questions. The interviewer asks, you answer aloud, and the feedback comes back in the language you chose.",
  "welcome.nameLabel": "What is your name? (optional)",
  "welcome.namePh": "Your full name",
  "welcome.why": "Your name is only used to greet you, and stays on this phone. To mark your answers, what you answer is sent to an AI service — never your name. You can turn AI marking off in Profile; marking then works fully offline.",

  "welcome.trackLabel": "Which course are you in?",
  "welcome.trackAll": "All courses",
  "home.hello": "Hello, {name}",
  "home.helloAnon": "Hello!",
  "q.greet": "Hello. Thank you for coming in today. Let's begin.",
  "q.greetName": "Hello {name}. Thank you for coming in today. Let's begin.",
  "set.name": "Your name",
  "set.nameNotSet": "Add your name (optional)",
  "btn.erase": "Erase",

  "splash.lead1": "Practise today.",
  "splash.lead2": "Walk in ready tomorrow.",
  "splash.f1t": "Real interview questions",
  "splash.f1d": "Across eight trades and industries",
  "splash.f2t": "Speak and improve",
  "splash.f2d": "Answer aloud, get feedback at once",
  "splash.f3t": "Build your confidence",
  "splash.f3d": "Practise as often as you like, free",
  "btn.getStarted": "Get started",
  "btn.maybeLater": "Maybe later",

  "res.score": "{v} out of 10",
  "res.meta": "{cat} · {w} words · {c}% of key words mentioned",
  "res.grammar": "Grammar corrections",
  "res.advice": "Do this next time",
  "res.tip": "Special tip for this question",
  "res.safety": "⚠ You missed a compulsory safety point",
  "res.safetyNote": "An answer without these points is not accepted in industry, so the total score cannot go above {max}.",
  "res.modelGuOnly": "The explanation below is in Gujarati — not yet translated.",
  "res.model": "See the model answer",
  "res.modelEn": "Say it in English like this:",
  "res.empty": "No answers checked in this course yet.",
  "res.thCat": "Section",
  "res.thScore": "Score",
  "res.noAnswer": "Speak or type your answer first.",
  "res.notCaught": "Your voice was recorded, but the words could not be read — the internet may be slow or the answer unclear. Tap “Answer” to say it again, or type it below.",

  "res.modelEnRef": "The same answer in English:",
  "crit.communication": "Clear communication",
  "crit.sentences": "Complete sentences",
  "crit.thought": "Clarity of thought",
  "crit.thought.tech": "Order of steps",
  "crit.speechGrammar": "Grammar and word choice",
  "crit.accuracy": "Accuracy of the answer",
  "crit.accuracy.tech": "Technical accuracy",
  "crit.coherence": "Fluency",

  "set.title": "Settings",
  "set.ask": "Ask questions aloud",
  "set.askD": "The avatar reads each question out in the app's language.",
  "set.fb": "Read the feedback aloud",
  "set.fbD": "The advice on your answer is read out. Works only if your phone has a voice for this language.",
  "set.rate": "Speaking speed",
  "set.rateD": "Keep it on “Slow” for beginners.",
  "set.rateSlow": "Slow",
  "set.rateNormal": "Normal",
  "set.rateFast": "Fast",
  "set.sec": "{n} seconds",
  "set.reset": "Erase everything and start again",
  "set.resetD": "All answers and scores in every course will be deleted permanently.",
  "set.resetAsk": "Delete all answers and scores in every course?",
  "set.grpApp": "App settings",
  "set.grpSupport": "Support",
  "set.nameChange": "Tap to change your name or course",
  "set.voice": "Voice settings",
  "set.voiceD": "How the interviewer speaks and how your answer is picked up.",
  "set.voicePick": "Interviewer voice",
  "set.voicePickD": "Automatic picks a male voice where this phone has one. Now: {name}",
  "set.voiceAuto": "Automatic (male voice)",
  "set.voiceTest": "Play sample",
  "set.voiceSample": "Hello. Tell me about yourself. What is the full form of PPE?",
  "set.voiceMale": "male",
  "set.voiceFemale": "female",
  "diag.voiceInUse": "Voice in use: {name}",
  "set.about": "About this app",
  "set.aboutD": "Made for ITI and vocational students. No ads. Your progress stays on this phone. While AI marking is on (“{profile}” → “{ai}”), your answers are sent to an AI service to be marked — never your name. Google sign-in is optional and only reads your name.",
  "set.version": "Version {v}",
  "set.diagTitle": "Device check",

  "help.title": "Help & FAQ",
  "help.q1": "How do I practise?",
  "help.a1": "Open the “{practice}” tab. Choose “{chapter}” to answer questions from your course book, chapter by chapter, or “{interview}” for a mock interview, and pick your course. When the question has been asked, tap “{answer}”, speak your reply, then tap “{done}”. Or switch to “{type}”, type your reply and tap “{check}”. Your score and advice appear right below.",
  "help.q2": "The mic turns on but my words do not appear",
  "help.a2": "Speaking your answer needs internet — check that you are online. On a computer, make sure the browser is using the right microphone, and allow mic access when it asks. If your words still do not appear, switch to “{type}” and type your answer; it is marked the same way.",
  "help.q3": "The interviewer does not speak",
  "help.a3": "Your phone needs a voice for the app's language. Open the phone's Settings → Language & input → Text-to-speech and install it. In the app, “{profile}” → “{about}” → “{devcheck}” shows what this phone has, and “{profile}” → “{voice}” lets you choose the interviewer's voice.",
  "help.q4": "Must I answer in English?",
  "help.a4": "In English mode, yes. With the app set to Gujarati or Hindi you may answer in your own language on every question, and you are marked on what you actually said. Change the language in “{profile}” → “{lang}”.",
  "help.q6": "Is my score a real judgement?",
  "help.a6": "No. The score is automatic guidance to help you notice what to improve — clearer sentences, more detail, safety points you missed. Every result says whether it was marked by AI or offline; offline marking only counts key words. A real interviewer looks at much more. Practise often and watch your average climb.",

  "diag.micYes": "✓ You can answer by speaking (needs internet)",
  "diag.micNo": "✗ This phone cannot convert speech to text — please type your answer",
  "diag.enYes": "✓ English voice found — the avatar can ask questions aloud",
  "diag.enNo": "✗ No English voice found",
  "diag.fbYes": "✓ Voice found for this language — feedback can be read aloud",
  "diag.fbNo": "✗ No voice found for this language. Download one from Settings → Language & input → Text-to-speech on your phone.",

  "err.mic.denied": "Microphone permission was not given. Turn on the mic in your browser settings, or tap “Type instead”.",
  "err.mic.network": "Speaking your answer needs internet. Without it, type your answer — the scoring still works offline.",
  "err.mic.unsupported": "This phone cannot convert speech to text. Type your answer, or use the mic button on your keyboard.",
  "err.mic.other": "The mic stopped ({e}). Try again, or type your answer.",
  "err.mic.silent": "The mic is on but nothing is being heard. Speak a little louder, check that the right microphone is selected in your browser, or tap “Type instead”.",

  "nav.exitHint": "Press back once more to close the app.",

  "hint.speak": "Speak slowly and clearly, in full sentences. Pausing is fine.",
  "hint.edit": "Fix anything that came out wrong, then tap “Check my answer”.",

  "fb.spoken": "You scored {v} out of 10. ",
  "fb.spokenSafety": "Careful — you missed a compulsory safety point: {list}. ",

  "note.accuracy.low": "The main points of the question are missing. Listen carefully and answer exactly what was asked.",
  "note.accuracy.mid": "Some of the needed points are there, but a few are missing. Compare with the model answer.",
  "note.accuracy.high": "You covered almost all the points the question needed. Well done.",
  "note.accuracyT.low": "Almost none of the technical points came through. Read the model answer and remember the key terms.",
  "note.accuracyT.mid": "Some technical points are correct, but a few are missing. Compare with the model answer.",
  "note.accuracyT.high": "You covered almost all the technical points. Well done.",
  "note.communication.low": "The answer is far too short or unclear. Speak at least two or three full sentences.",
  "note.communication.mid": "You can be understood, but add a little more detail.",
  "note.communication.high": "Your point came across clearly and at a good length.",
  "note.sentences.low": "The answer is just loose words. Speak a full sentence with a subject and a verb.",
  "note.sentences.mid": "Most sentences are complete, but a few were left unfinished.",
  "note.sentences.high": "Every sentence is complete and well formed.",
  "note.thought.low": "There is no order in your ideas. Arrange them as first, then, finally.",
  "note.thought.mid": "The thinking is fine, but connect your points in a clearer order.",
  "note.thought.high": "Your points were presented in a logical, well-ordered way.",
  "note.thoughtT.low": "The steps are out of order. Say them in sequence: “First… then… finally…”.",
  "note.thoughtT.mid": "The order is roughly right, but set the steps out more clearly, one after another.",
  "note.thoughtT.high": "The steps were given in the correct order and clearly explained.",
  "note.speechGrammar.low": "There is too little sentence here to judge the grammar. Speak in full, simple sentences.",
  "note.speechGrammar.mid": "Your grammar is mostly fine. Keep your sentences short and simple.",
  "note.speechGrammar.high": "Your grammar is correct and your language is clear.",
  "note.speechGrammar.found": "Grammar mistakes found: {n}. The corrections are given below.",
  "note.coherence.low": "The answer sounds broken, or words are repeated too often.",
  "note.coherence.mid": "The flow is alright, but join your sentences better — use “because”, “so”, “after that”.",
  "note.coherence.high": "The whole answer flows smoothly and hangs together.",

  "adv.communication": "Next time make your answer a little longer — speak at least three full sentences.",
  "adv.sentences": "Next time do not answer in one or two words. Start every answer with a full sentence, like “{ex}”",
  "adv.thought": "Next time think for two seconds before speaking and put your points in order — what first, what next, what last.",
  "adv.speechGrammar": "Next time speak slowly. Practise the grammar mistakes below by saying them correctly out loud five times.",
  "adv.accuracy": "Next time listen to the question carefully and answer only what was asked. Remember the points from the model answer.",
  "adv.coherence": "Next time use linking words — “because”, “so”, “after that” — so your answer flows as one piece.",
  "advT.accuracy": "Next time remember the key technical terms from the model answer and use them. That is what the interviewer is listening for.",
  "advT.thought": "Next time give the steps in order — “first… then… after that… finally”. It shows you have actually done the work.",
  "advT.communication": "Next time say one or two sentences more, and name each step as you go.",
  "advT.sentences": "Next time answer in full sentences, not loose words — for example “{ex}”",
  "advT.speechGrammar": "Next time speak slowly and pronounce the technical terms clearly.",
  "advT.coherence": "Next time join the steps with “then”, “after that”, “finally”, so the whole process sounds continuous.",
  "adv.missing": "Your answer is alright as language, but you missed a compulsory safety point — {list}. In industry, missing this costs you the job. Say this answer again, with those points included.",
  "adv.offTopic": "This answer does not match the question that was asked. Your language was fine, but an answer like this does not work in an interview — listen to the question properly first, and only then start speaking.",
  "adv.offTopicT": "This answer does not match the question that was asked. Listen to the question properly, then read the model answer and try again.",
  "adv.dontKnow": "You said you do not know this one. Saying so honestly is better than guessing — but in an interview it still counts as no answer. Read the model answer below, say it aloud once in your own words, then try this question again.",

  "ai.grp": "AI evaluation",
  "ai.title": "Let AI read my answers",
  "ai.stOn": "On",
  "ai.stOff": "Off",
  "ai.stOffline": "No internet",
  "ai.what": "Offline marking counts key words, so it cannot always tell a real answer from one that just contains the right words. AI reads what you actually meant, and gives closer feedback.",
  "ai.sends": "While this is on, the answer you speak is sent to an AI service to be marked. Your name is never sent. Turn it off and nothing you say leaves this phone — marking still works, fully offline.",
  "ai.turnOn": "Turn on AI evaluation",
  "ai.turnOff": "Turn off AI evaluation",
  "ai.reading": "AI is reading your answer…",
  "ai.stillReading": "Still reading — this can take up to half a minute when the AI is busy.",
  "ai.badge": "✦ Marked by AI",
  "status.micOff": "Mic is off — type your answer below",
  "status.typeReady": "Type your answer below, then tap “Check my answer”",
  "status.mcqReady": "Tap the answer you think is right",
  "res.region": "Your result",
  "run.answerHow": "How to answer",
  "inmode.type": "Type",
  "inmode.speak": "Speak",
  "ai.retry": "Try AI again",
  "btn.cancel": "Cancel",
  "set.resetYes": "Erase",
  "set.erased": "Everything was erased.",
  "acc.title": "Enter your access code",
  "acc.meTitle": "Your details",
  "acc.meLead": "Choose Student or Visitor and fill in your details. The access code comes next.",
  "acc.next": "Next",
  "acc.back": "Change my details",
  "acc.first": "First name",
  "acc.last": "Last name",
  "acc.mobile": "Mobile number",
  "acc.mobilePh": "10-digit number",
  "acc.err.need_first": "Type your first name.",
  "acc.err.need_last": "Type your last name.",
  "acc.err.bad_mobile": "Type your 10-digit mobile number.",
  "acc.cat": "I am a",
  "acc.catStudent": "Student",
  "acc.catVisitor": "Visitor",
  "acc.enroll": "Enrollment month & year",
  "acc.month": "Month",
  "acc.year": "Year",
  "acc.trade": "Your trade / course",
  "acc.tradePick": "Choose your trade",
  "acc.tradeWhy": "Practice shows General Interview and this trade. Only your instructor can change it later.",
  "acc.detTitle": "One more step",
  "acc.detLead": "Tell us the month and year you joined MSA-VTC, and your trade. You do this only once.",
  "acc.leadV": "MSA-VTC gives visitors their own code. You enter it once on this phone, with internet.",
  "acc.err.need_enroll": "Choose the month and year you enrolled.",
  "acc.err.need_trade": "Choose your trade.",
  "acc.err.wrong_category": "This code is not for this choice. Check whether you chose Student or Visitor, or ask MSA-VTC.",
  "acc.lead": "Your instructor at MSA-VTC gives you this code. You enter it once on this phone, with internet.",
  "acc.label": "Access code",
  "acc.privacy": "Your name, mobile number and scores go to MSA-VTC so your instructor can follow your progress. Your answers stay on this phone.",
  "acc.checking": "Checking…",
  "acc.welcome": "Welcome, {name}!",
  "acc.grp": "Institute",
  "acc.profileD": "Your scores (not your answers) are sent to MSA-VTC so your instructor can see your progress.",
  "acc.sendNow": "Send results now",
  "acc.waiting": "{n} result(s) will be sent when you are online.",
  "acc.allSent": "All your results have reached the institute.",
  "acc.switch": "Switch student",
  "acc.switchT": "Switch student on this phone?",
  "acc.switchB": "{name}'s results are saved at the institute. This phone's practice history will be cleared, and the next student enters their own code.",
  "acc.switchUnsent": "{n} of {name}'s results have not reached the institute yet and will be lost. Connect to the internet first if you can.",
  "acc.about": "With an access code, your name, mobile number and scores (never your answers) are sent to MSA-VTC so your instructor can follow your progress.",
  "acc.err.empty": "Type the access code your instructor gave you.",
  "acc.err.bad_code": "This code is not right. Check it with your instructor.",
  "acc.err.inactive": "This code has been turned off. Please ask your instructor.",
  "acc.err.expired": "This code has expired. Ask your instructor for a new one.",
  "acc.err.code_changed": "The institute changed your access code. Enter your new code.",
  "acc.err.removed": "This phone is no longer signed in. Enter your access code.",
  "acc.err.no_access": "This phone is no longer signed in. Enter your access code.",
  "acc.err.need_code": "You now need an access code to use this app and its AI marking. Please contact MSA-VTC (your instructor) for your access code.",
  "note.title": "Notifications",
  "note.titleN": "Notifications, {n} new",
  "note.clear": "Clear all",
  "note.emptyT": "No notifications",
  "note.empty": "Messages about your access code and AI marking will appear here.",
  "note.access.t": "Access code needed for AI marking",
  "note.access.b": "Your answer could not be marked by AI because this phone has no valid access code. Please contact MSA-VTC for an access code to use AI marking.",
  "acc.err.offline": "Connect to the internet once to check your code.",
  "acc.err.server": "The code could not be checked just now. Try again in a minute.",
  "acc.err.access_unavailable": "The code could not be checked just now. Try again in a minute.",
  "acc.err.too_many_tries": "Too many wrong codes. Wait 10 minutes, then try again.",
  "set.resetList": "This deletes, on this phone: every answer and score in every course, your interview progress, your chapter quiz report cards, and your practice streak. Your name and settings stay, and so does the count of chapter quiz attempts used. This cannot be undone.",
  "set.resetT": "Erase everything?",
  "stats.strongWait": "After {n} answers",
  "ai.infoOffline": "There is no internet, so answers are marked on this phone, which only counts key words.",
  "ai.infoOff": "Your answers are marked on this phone, which only counts key words. AI marking reads what you meant — turn it on in “{profile}” → “{ai}”.",
  "ai.infoOn": "Your answers are marked by AI, which reads what you meant. Your name is never sent. You can turn this off in “{profile}” → “{ai}”.",
  "ai.chipOffline": "Offline — no internet",
  "ai.chipQuiz": "Marked from the book",
  "ai.infoQuiz": "Chapter quiz answers are checked against the book answer, right here on this phone - no internet needed, no waiting.",
  "ai.chipBusy": "AI busy · marked on phone",
  "ai.infoBusy": "The free AI marking has reached its limit for now. Until it is back, your answers are marked on this phone and your phone takes down what you say.",
  "res.aiBusy": "AI marking is busy right now, so an answer in this language cannot be marked. Try again in a little while.",
  "ai.chipOff": "Offline marking",
  "ai.chipOn": "AI marking on",
  "ai.downNoScore": "AI marking is unavailable right now, and an answer in your own language cannot be marked offline. Try the AI again.",
  "ai.downD": "This is the offline score, which only counts key words.",
  "ai.downT": "AI marking is unavailable right now",
  "ai.offBadge": "Marked offline (counts key words)",
  "quiz.bookBadge": "Checked against the book answer",
  "adv.praise": "Very good answer. Now practise saying it out loud in front of a mirror or a friend, so you can say it confidently in the interview.",
  "ex.welding": "First I wear my welding helmet and gloves.",
  "ex.nursing": "First I wash my hands and check the Patient's name.",
  "ex.evehicle": "First I switch off the vehicle and disconnect the battery.",
  "ex.automotive": "First I check the engine oil level with the dipstick.",
  "ex.electrician": "First I switch off the main supply and check it with a tester.",
  "ex.cnc": "First I switch off the power to the machine.",
  "ex.computer": "An operating system is the software that runs the computer.",
  "ex.interview": "I have completed my ITI course this year.",
  "adv.communicationFill": "Next time make your answer a little longer — speak at least three full sentences and avoid words like “um” and “basically”.",
  "note.speechGrammar.midFill": "Your grammar is fine. Cut down the filler words.",
  "note.speechGrammar.lowFill": "There are too many filler words. Speak slowly and clearly.",
  "note.communication.lowFill": "The answer is far too short or unclear, and has filler words. Speak at least two or three full sentences.",
  "note.communication.midFill": "You can be understood, but add a little more detail and use fewer filler words.",

  "gram.myself": "“Myself Ravi” is wrong. Say “My name is Ravi”.",
  "gram.amHaving": "Say “I have” instead of “I am having”.",
  "gram.amKnowing": "“I am knowing” is wrong. Say “I know” directly.",
  "gram.didntWent": "“didn't went” is wrong. Say “didn't go”.",
  "gram.heDo": "Say “he does” instead of “he do”.",
  "gram.heHave": "Say “he has” instead of “he have”.",
  "gram.theyIs": "Say “they are” instead of “they is”.",
  "gram.iHas": "“I has” is wrong. Say “I have”.",
  "gram.iAre": "“I are” is wrong. Say “I am”.",
  "gram.doubleSubject": "Do not use the subject twice in one sentence. Say “My father is working” instead of “My father he is working”.",
  "gram.moreBetter": "“more better” is wrong. Just say “better”.",
  "gram.discussAbout": "Say just “discuss” instead of “discuss about”.",
  "gram.returnBack": "In “return back”, the word “back” is extra. Just say “return”.",
  "gram.giveExam": "Instead of “give exam”, say “appear for an exam” or “take an exam”.",
  "gram.passedOut": "Instead of “passed out”, say “graduated” or “completed my degree”.",
  "gram.cousinBrother": "Say just “cousin” instead of “cousin brother”.",
  "gram.outOfStation": "Say “out of town” instead of “out of station”.",
  "gram.prepone": "“prepone” is not an English word. Say “move it earlier”.",
  "gram.goodName": "Say just “your name” instead of “your good name”.",
  "gram.needful": "“do the needful” is old-fashioned. Say clearly what you need.",
  "gram.likeThatOnly": "Say “like that” instead of “like that only”.",
  "gram.amBelong": "“I am belong” is wrong. Say “I belong to” or “I am from”.",
  "gram.everyDays": "“every days” is wrong. Say “every day”, in the singular.",
  "gram.inNight": "Say “at night” instead of “in night”.",
  "gram.marriedWith": "Say “married to” instead of “married with”.",
  "consent.title": "Before you start",
  "consent.lead": "How this app uses your voice and your answers.",
  "consent.p1": "The interviewer asks a question aloud and you answer by speaking or typing. When your phone is online, your spoken answer is recorded and sent to an AI service (Groq and Google) to be written down and marked. Your name is not sent with it, and the recording is deleted once it has been marked.",
  "consent.p2": "Your scores, and nothing else, go to MSA-VTC so your instructor can see your progress. Your answers and your voice never go to the institute.",
  "consent.p3": "With no internet, or with AI marking turned off, nothing leaves this phone. The phone itself writes down what you say and marks the key words.",
  "consent.change": "You can change this at any time in \u201c{profile}\u201d \u2192 \u201c{ai}\u201d.",
  "consent.yes": "Continue with AI marking",
  "consent.aiT": "Where AI marking is used",
  "consent.aiIv": "Your answers are marked by AI, when AI marking is on and the phone is online.",
  "consent.aiCh": "Your answers are checked against the stored answers from your course book. No AI is used.",
  "consent.no": "Practise on this phone only"
}
};

/* ---------------- Language handling ---------------- */

let LANG = "en";

function langDef(id) {
  for (let i = 0; i < LANGS.length; i++) if (LANGS[i].id === id) return LANGS[i];
  return LANGS[0];
}

function getLang() { return LANG; }

/* Load a language's text (i18n-gu.js, i18n-hi.js) if it is not in yet.
   Resolves with the language that can actually be used: the one asked for,
   or "en" if its file could not be loaded. English is always here. */
const langLoading = Object.create(null);
function loadLang(id) {
  if (STRINGS[id]) return Promise.resolve(id);
  if (langDef(id).id !== id || typeof document === "undefined") return Promise.resolve("en");
  if (!langLoading[id]) {
    langLoading[id] = new Promise(resolve => {
      const s = document.createElement("script");
      s.src = "./i18n-" + id + ".js";
      s.onload = () => resolve(STRINGS[id] ? id : "en");
      s.onerror = () => { delete langLoading[id]; resolve("en"); };
      document.head.appendChild(s);
    });
  }
  return langLoading[id];
}

function setLang(id) {
  LANG = STRINGS[id] ? id : "en";
  const d = langDef(LANG);
  document.documentElement.lang = LANG;
  document.documentElement.setAttribute("data-lang", LANG);
  document.documentElement.style.setProperty("--font", d.font);
  document.title = t("app.name");
  return LANG;
}

/* Text in a specific language. Use t() most of the time - this is for the
   cases where the spoken language differs from the interface language (for
   example, having to speak English because no Hindi voice is installed). */
function tIn(lang, key, vars) {
  let s = (STRINGS[lang] && STRINGS[lang][key]);
  if (s == null) s = STRINGS.en[key];
  if (s == null) return key;
  if (vars) {
    Object.keys(vars).forEach(k => {
      s = s.split("{" + k + "}").join(String(vars[k]));
    });
  }
  return s;
}

/* t("key", {n:3}) - falls back to English, then to the key itself */
function t(key, vars) { return tIn(LANG, key, vars); }

/* Fill in every element in the HTML that carries data-i18n */
/* Interface labels by name, for text that talks about them. Help says
   "{practice}" rather than spelling the tab's name out, so it always matches
   what the screen says - it used to send students to a "home screen" and a
   "Settings" tab the app does not have. Icons and arrows are dropped from
   button labels ("🎤 Answer" -> "Answer"). */
const LABEL_KEYS = {
  practice: "tab.practice", profile: "tab.profile",
  chapter: "pmode.chapter", interview: "pmode.interview",
  start: "btn.start", answer: "btn.answer", done: "btn.done",
  type: "inmode.type", check: "btn.check",
  voice: "set.voice", about: "set.about", devcheck: "set.diagTitle", lang: "home.lang",
  ai: "ai.grp"
};

function uiLabels() {
  const out = {};
  Object.keys(LABEL_KEYS).forEach(k => {
    out[k] = t(LABEL_KEYS[k]).replace(/^[^\p{L}\p{N}]+/u, "").replace(/[\s→›]+$/u, "").trim();
  });
  return out;
}

function applyI18n(root) {
  const scope = root || document;
  const labels = uiLabels();
  Array.prototype.forEach.call(scope.querySelectorAll("[data-i18n]"), el => {
    el.textContent = t(el.getAttribute("data-i18n"), labels);
  });
  Array.prototype.forEach.call(scope.querySelectorAll("[data-i18n-ph]"), el => {
    el.setAttribute("placeholder", t(el.getAttribute("data-i18n-ph")));
  });
  Array.prototype.forEach.call(scope.querySelectorAll("[data-i18n-aria]"), el => {
    el.setAttribute("aria-label", t(el.getAttribute("data-i18n-aria")));
  });
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = { LANGS, STRINGS, t, tIn, setLang, getLang, loadLang, applyI18n, LANG_VOICE };
}
