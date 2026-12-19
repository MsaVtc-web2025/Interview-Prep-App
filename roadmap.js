/* Practice tab - the roadmap (design: interview_prep_roadmap_ui.html, Dec 2026).

   Only the look changed. Everything a node does is what the old tiles and
   chapter list did:

     category pills   the courses (track-filtered, as the tiles were)
     chapter cards    one per book chapter ("Chapter 2"), in book order, and
     trail nodes      under each card its quizzes - the chapter itself, or its
                      parts 2.1, 2.2 ... when the book splits it - before the
                      next chapter's card starts
                      -> Start: startChapterQuiz()  -> Report card: Quiz.openReport()
     final milestone  that course's Mock Interview -> openCourse() (the briefing)

   Nothing is locked that was not locked before. A chapter not started yet is
   drawn in the design's grey with its number, and can be started; only a
   chapter with no attempts left and no report card shows the padlock, because
   it could not be opened before either. "Start" marks the first chapter not
   done yet - a suggestion, not a gate.

   Colours are the design's own: royal #2e4bc6, emerald #1a8a6a, amber #f28c28. */
"use strict";

const Roadmap = (function () {

  const WAVE = [-24, 0, 24, 0];            // each node's sideways step, % of the row
  let cur = null;                           // the course on screen
  let sheetFor = null;                      // { kind: "ch"|"iv", cid, chId }
  let observer = null;

  /* ---------------- Which courses ---------------- */

  /* The trades first - only the student's own trade when they picked one,
     exactly as the tiles were - and the general interview after them */
  function categories() {
    const tc = trackCourse();
    const list = COURSES.filter(c => c.mode === "interview" ? c.questions.length > 0 : (!tc || c === tc));
    return list.filter(c => c.mode !== "interview").concat(list.filter(c => c.mode === "interview"));
  }

  function chosen() {
    const list = categories();
    let c = getCourse(state.settings.pcat);
    if (!c || list.indexOf(c) < 0) {
      // First visit: their trade's chapters, the first pill
      c = trackCourse() || list.filter(x => x.mode === "technical")[0];
    }
    return c || list[0] || null;
  }

  function select(cid) {
    if (!getCourse(cid)) return;
    state.settings.pcat = cid;
    save();
    render();
    window.scrollTo(0, 0);
  }

  /* Quiz.openChapters lands here: the chapters now live on the Practice tab */
  function open(cid) {
    if (getCourse(cid)) { state.settings.pcat = cid; save(); }
    goTab("practice");
  }

  /* ---------------- Numbers ---------------- */

  function quizRec(cid, chId) { return state.quiz && state.quiz[cid] && state.quiz[cid][chId]; }

  function ivStats(c) {
    const h = (state.courses[c.id] && state.courses[c.id].history) || [];
    return { n: h.length, avg: h.length ? h.reduce((a, e) => a + e.overall, 0) / h.length : 0 };
  }

  function chapterNodes(c) {
    const chs = getChapters(c.id);
    let next = null;
    const nodes = chs.map(ch => {
      const r = quizRec(c.id, ch.id);
      const done = !!(r && r.n);
      const left = Quiz.triesLeft(c.id, ch.id);
      const node = { ch: ch, rec: done ? r : null, left: left, status: done ? "done" : left > 0 ? "todo" : "locked" };
      if (!next && node.status === "todo") next = node;
      return node;
    });
    if (next) next.status = "next";
    return nodes;
  }

  /* ---------------- Drawing ---------------- */

  function pctColor(p) { return colorFor(p / 10); }

  function nodeRow(n, i) {
    const cls = { done: "rmn-done", next: "rmn-next", todo: "rmn-todo", locked: "rmn-locked" }[n.status];
    const inner = n.status === "locked"
      ? '<svg class="svi" aria-hidden="true"><use href="#i-lock"/></svg>'
      : '<span class="rmno">' + esc(n.ch.no) + "</span>";
    const tip = n.status === "next"
      ? '<div class="rmtip" aria-hidden="true"><span>' + esc(t("road.start")) + "</span><i></i></div>" +
        '<span class="rmpulse" aria-hidden="true"></span>'
      : "";
    const badge = n.status === "done"
      ? '<span class="rmbadge" aria-hidden="true"><svg class="svi" aria-hidden="true"><use href="#i-check"/></svg></span>'
      : "";
    const score = n.rec ? '<b style="color:' + pctColor(n.rec.pct) + '"> · ' + n.rec.pct + "%</b>" : "";
    const title = Quiz.chTitle(n.ch);
    return '<div class="rmrow" style="transform:translateX(' + WAVE[i % WAVE.length] + '%)">' +
      '<div class="rmwrap">' + tip +
        '<button class="rmnode ' + cls + '" data-ch="' + esc(n.ch.id) + '" aria-label="' +
          esc(t("road.chapter", { n: n.ch.no }) + " · " + title) + '">' + inner + badge + "</button>" +
      "</div>" +
      '<div class="rmlabel"><span class="' + (Quiz.chTitleIsGu(n.ch) ? "guscript" : "") + '">' +
        esc(title) + "</span>" + score + "</div>" +
    "</div>";
  }

  /* The book chapter a node belongs to: a part of a long chapter goes under
     the chapter it was cut from, anything else is its own chapter */
  function chapterKey(ch) { return ch.part ? ch.part.srcId : ch.id; }

  /* Its number and name as the book has them - "2", "Basic Measurement" */
  function chapterHead(ch) {
    const src = ch.part || ch;
    const l = getLang();
    const own = l !== "gu" && src.titles && src.titles[l];
    return { no: String(ch.no).split(".")[0], title: own || src.title || "", gu: !own };
  }

  /* The card that opens each chapter of the book, its quizzes under it */
  function chapterBanner(list) {
    const done = list.filter(n => n.status === "done").length;
    const h = chapterHead(list[0].ch);
    return '<div class="rmunit">' +
      '<div class="rmunit-top"><div>' +
        '<span class="rmeyebrow">' + esc(t("pmode.chapter")) + "</span>" +
        "<h2>" + esc(t("road.chapter", { n: h.no })) + "</h2>" +
        '<p class="rmchname' + (h.gu ? " guscript" : "") + '">' + esc(h.title) + "</p>" +
        "<p>" + esc(t("tile.questions", { n: list.reduce((s, n) => s + n.ch.qs.length, 0) })) + "</p>" +
      "</div>" +
      '<div class="rmcount"><b>' + done + "/" + list.length + "</b><i>" + esc(t("road.done")) + "</i></div></div>" +
      '<div class="rmbar"><i style="width:' + Math.round(done / list.length * 100) + '%"></i></div>' +
    "</div>";
  }

  function boss(c) {
    const s = ivStats(c);
    return '<div class="rmboss">' +
      '<span class="rmglow" aria-hidden="true"></span>' +
      '<span class="rmbossbadge">👑 ' + esc(t("road.final")) + "</span>" +
      '<button class="rmnode rmn-boss" data-iv="' + esc(c.id) + '" aria-label="' + esc(t("pmode.interview")) + '">' +
        '<svg class="svi" aria-hidden="true"><use href="#i-mic"/></svg>' +
        (s.n ? '<span class="rmbadge big" aria-hidden="true"><svg class="svi" aria-hidden="true"><use href="#i-check"/></svg></span>' : "") +
      "</button>" +
      "<h3>" + esc(t("pmode.interview")) + "</h3>" +
      "<p>" + esc(t("prac.lead")) + "</p>" +
      (s.n ? '<span class="rmbossdone">★ ' + esc(t("tile.done", { n: s.n, a: s.avg.toFixed(1) })) + "</span>"
           : '<span class="rmbossmeta">' + esc(t("tile.questions", { n: c.questions.length })) + "</span>") +
    "</div>";
  }

  function paintPills() {
    const box = $("catPills");
    const list = categories();
    box.innerHTML = list.map(c => {
      const on = c === cur;
      return '<button class="cpill' + (on ? " on" : "") + '" role="tab" aria-selected="' + on + '" data-cat="' + esc(c.id) + '">' +
        '<span aria-hidden="true">' + esc(c.icon) + "</span><span>" + esc(tCourse(c, "name")) + "</span></button>";
    }).join("");
    Array.prototype.forEach.call(box.querySelectorAll("[data-cat]"), b =>
      b.addEventListener("click", () => { if (b.getAttribute("data-cat") !== (cur && cur.id)) select(b.getAttribute("data-cat")); }));
    const on = box.querySelector(".on");
    if (on) try { on.scrollIntoView({ block: "nearest", inline: "center" }); } catch (e) {}
  }

  /* The pill beside the bell: the interview average, or the chapter average */
  function paintAvg(c, nodes) {
    const pill = $("pAvg");
    const s = ivStats(c);
    const done = (nodes || []).filter(n => n.rec);
    let txt = "";
    if (s.n) txt = t("road.avg", { v: s.avg.toFixed(1) });
    else if (done.length) txt = Math.round(done.reduce((a, n) => a + n.rec.pct, 0) / done.length) + "%";
    pill.hidden = !txt;
    $("pAvgV").textContent = txt;
  }

  function render() {
    cur = chosen();
    const body = $("roadNodes"), lead = $("pracLead");
    paintPills();
    if (!cur) { body.innerHTML = ""; return; }

    let html = "", nodes = [];
    const book = hasBook(cur.id);
    if (book && !getChapters(cur.id).length) {
      // The book is fetched the first time - from the phone's cache, a blink
      lead.textContent = t("quiz.loading");
      body.innerHTML = "";
      $("roadTrail").innerHTML = "";
      // The spinner too, from the tap on: a book over a slow line takes a while
      const want = cur.id, tok = showLoader("load.book");
      needContent(cur.id).then(() => {
        hideLoader(tok);
        if (cur && cur.id === want && !$("scPractice").hidden) render();
      }, () => {
        hideLoader(tok);
        if (cur && cur.id === want) lead.textContent = t("quiz.loadFail");
      });
      paintAvg(cur, []);
      return;
    }
    if (book) {
      nodes = chapterNodes(cur);
      const chs = nodes.map(n => n.ch);
      lead.textContent = t("quiz.chLead", { n: chs.length }) +
        (Quiz.untranslated(chs, getLang()) ? " " + t("quiz.bookGu") : "");
      // One card per book chapter, then its quizzes, then the next chapter
      for (let i = 0; i < nodes.length;) {
        const key = chapterKey(nodes[i].ch);
        let j = i;
        while (j < nodes.length && chapterKey(nodes[j].ch) === key) j++;
        const group = nodes.slice(i, j);
        html += chapterBanner(group) + group.map((n, k) => nodeRow(n, k)).join("");
        i = j;
      }
    } else {
      lead.textContent = cur.mode === "technical" && !cur.questions.length ? t("quiz.soon") : t("prac.lead");
    }
    if (cur.questions.length) html += boss(cur);
    body.innerHTML = html;
    paintAvg(cur, nodes);

    Array.prototype.forEach.call(body.querySelectorAll("[data-ch]"), b =>
      b.addEventListener("click", () => openSheet({ kind: "ch", cid: cur.id, chId: b.getAttribute("data-ch") })));
    Array.prototype.forEach.call(body.querySelectorAll("[data-iv]"), b =>
      b.addEventListener("click", () => openSheet({ kind: "iv", cid: cur.id })));

    watch();
    drawTrail();
    jumpCheck();
  }

  /* The curved path behind the nodes - green after a finished chapter,
     dashed grey after the rest. Redrawn whenever the trail changes size
     (it is measured, so it waits until the tab is on screen). */
  function drawTrail() {
    const svg = $("roadTrail"), box = $("roadmap");
    if (!svg || !box || $("scPractice").hidden) return;
    const base = box.getBoundingClientRect();
    if (!base.width) return;
    const pts = Array.prototype.map.call(box.querySelectorAll(".rmnode"), el => {
      const r = el.getBoundingClientRect();
      return { x: r.left - base.left + r.width / 2, y: r.top - base.top + r.height / 2,
               done: el.classList.contains("rmn-done") };
    });
    let d = "";
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1], my = (a.y + b.y) / 2;
      const p = "M" + a.x.toFixed(1) + " " + a.y.toFixed(1) + "C" + a.x.toFixed(1) + " " + my.toFixed(1) + " " +
        b.x.toFixed(1) + " " + my.toFixed(1) + " " + b.x.toFixed(1) + " " + b.y.toFixed(1);
      d += '<path class="' + (a.done ? "rmpath done" : "rmpath") + '" d="' + p + '"/>';
    }
    svg.setAttribute("width", base.width);
    svg.setAttribute("height", base.height);
    svg.innerHTML = d;
  }

  function watch() {
    if (observer || typeof ResizeObserver === "undefined") return;
    observer = new ResizeObserver(() => { drawTrail(); jumpCheck(); });
    observer.observe($("roadmap"));
  }

  /* ---------------- "Current" button ---------------- */

  function nextNode() { return $("roadNodes").querySelector(".rmn-next") || $("roadNodes").querySelector(".rmn-boss"); }

  function jumpCheck() {
    const btn = $("rmJump");
    if (!btn) return;
    const el = $("scPractice").hidden ? null : nextNode();
    let show = false;
    if (el) {
      const r = el.getBoundingClientRect();
      show = r.bottom < 120 || r.top > window.innerHeight - 140;
    }
    btn.classList.toggle("on", show);
    btn.tabIndex = show ? 0 : -1;
    btn.setAttribute("aria-hidden", show ? "false" : "true");
  }

  function jump() {
    const el = nextNode();
    if (el) try { el.scrollIntoView({ behavior: "smooth", block: "center" }); } catch (e) { el.scrollIntoView(); }
  }

  /* ---------------- The sheet ---------------- */

  function sheetBox(icon, iconCls, primary, primaryCls, secondary, pill, pillCls) {
    $("rsIcon").className = "rsicon " + iconCls;
    $("rsIcon").innerHTML = icon;
    $("rsPrimary").className = primaryCls || "";
    $("rsPrimary").textContent = primary;
    $("rsSecondary").textContent = secondary;
    $("rsPill").className = "rspill " + pillCls;
    $("rsPill").textContent = pill;
  }

  function actions(list) {
    const box = $("rsActs");
    box.innerHTML = list.map((a, i) =>
      '<button class="rsbtn ' + a.cls + '" data-i="' + i + '"' + (a.off ? " disabled" : "") + ">" + esc(a.label) + "</button>").join("");
    Array.prototype.forEach.call(box.querySelectorAll("[data-i]"), b =>
      b.addEventListener("click", () => { const a = list[+b.getAttribute("data-i")]; closeSheet(); a.go(); }));
  }

  function paintSheet() {
    const f = sheetFor;
    const c = f && getCourse(f.cid);
    if (!c) return false;
    if (f.kind === "iv") {
      const s = ivStats(c);
      $("rsBadge").className = "rsbadge amber";
      $("rsBadge").textContent = "🎙️ " + t("pmode.interview");
      $("rsTitle").textContent = tCourse(c, "name");
      $("rsTitle").classList.remove("guscript");
      $("rsDesc").textContent = tCourse(c, "tagline");
      if (s.n) sheetBox("★", "green", t("tile.done", { n: s.n, a: s.avg.toFixed(1) }), "green",
        t("prac.lead"), t("road.stStarted"), "green");
      else sheetBox("🎙️", "amber", t("tile.questions", { n: c.questions.length }), "",
        t("prac.lead"), t("road.stNext"), "amber");
      actions([{ label: t("road.startIv"), cls: "amber", go: () => openCourse(c.id) }]);
      return true;
    }
    const ch = getChapters(c.id).filter(x => x.id === f.chId)[0];
    if (!ch) return false;
    const nodes = chapterNodes(c);
    const n = nodes.filter(x => x.ch.id === ch.id)[0];
    $("rsBadge").className = "rsbadge";
    $("rsBadge").textContent = "📘 " + t("road.chapter", { n: ch.no });
    $("rsTitle").textContent = Quiz.chTitle(ch);
    $("rsTitle").classList.toggle("guscript", Quiz.chTitleIsGu(ch));
    $("rsDesc").textContent = t("tile.questions", { n: ch.qs.length }) + " · " + Quiz.triesLabel(c.id, ch.id);
    const acts = [];
    if (n.rec) {
      sheetBox("★", "green", t("quiz.last", { p: n.rec.pct }), "green", Quiz.triesLabel(c.id, ch.id),
        t("road.stDone"), "green");
      if (n.left > 0) acts.push({ label: t("quiz.again"), cls: "royal", go: () => startChapterQuiz(c.id, ch.id) });
      acts.push({ label: t("quiz.viewReport"), cls: n.left > 0 ? "ghost" : "green", go: () => Quiz.openReport(c.id, ch.id) });
    } else if (n.status === "locked") {
      sheetBox('<svg class="svi" aria-hidden="true"><use href="#i-lock"/></svg>', "grey", t("tile.questions", { n: ch.qs.length }), "",
        t("quiz.triesNone"), t("road.stTodo"), "grey");
      acts.push({ label: t("quiz.triesNone"), cls: "off", off: true, go: () => {} });
    } else {
      sheetBox("⚡", "blue", t("tile.questions", { n: ch.qs.length }), "", Quiz.triesLabel(c.id, ch.id),
        t(n.status === "next" ? "road.stNext" : "road.stTodo"), "blue");
      acts.push({ label: t("road.startCh"), cls: "royal", go: () => startChapterQuiz(c.id, ch.id) });
    }
    actions(acts);
    return true;
  }

  function openSheet(f) {
    sheetFor = f;
    if (!paintSheet()) { sheetFor = null; return; }
    const box = $("roadSheet");
    box.hidden = false;
    document.body.classList.add("rsopen");
    const first = $("rsActs").querySelector("button:not([disabled])") || $("rsClose");
    try { first.focus({ preventScroll: true }); } catch (e) {}
  }

  function closeSheet() {
    const box = $("roadSheet");
    if (!box || box.hidden) return;
    box.hidden = true;
    document.body.classList.remove("rsopen");
    sheetFor = null;
  }

  function isSheetOpen() { const b = $("roadSheet"); return !!(b && !b.hidden); }

  /* The language changed */
  function relocalize() {
    if (!$("scPractice").hidden) render();
    if (isSheetOpen()) paintSheet();
  }

  /* ---------------- Wiring ----------------
     This file loads before app.js (whose start-up draws the tab), so it
     reaches the page directly here rather than through app.js's $(). */

  const byId = id => document.getElementById(id);
  byId("rmJump").addEventListener("click", jump);
  byId("rsClose").addEventListener("click", closeSheet);
  byId("roadSheet").addEventListener("click", e => { if (e.target === byId("roadSheet")) closeSheet(); });
  document.addEventListener("keydown", e => { if (e.key === "Escape" && isSheetOpen()) closeSheet(); });
  window.addEventListener("scroll", jumpCheck, { passive: true });
  window.addEventListener("resize", () => { drawTrail(); jumpCheck(); });

  return { render, open, select, closeSheet, isSheetOpen, relocalize, drawTrail };
})();
