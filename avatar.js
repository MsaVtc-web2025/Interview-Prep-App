/* Avatar — the interviewer the student sees on screen.

   The photo comes from `interviewer.jpg` and sits in a video-call style tile.
   To change it, drop in a square file with the same name — nothing else to edit.
   If the photo is missing, the SVG face below is shown instead, so the app
   never looks empty.

   A photo cannot move its lips, so the badge below shows what the avatar is
   doing: speaking -> sound bars, listening -> red dot, thinking -> three dots.
*/
"use strict";

const Avatar = (function () {

  /* In the artifact build the photo is inlined as a data: URI */
  const PHOTO = (typeof window !== "undefined" && window.AVATAR_PHOTO) || "./interviewer.jpg";

  /* Shown when there is no photo — head on top, shoulders below */
  const FACE_SVG =
    '<svg viewBox="0 0 120 120" class="av-svg" aria-hidden="true">' +
      '<path   class="av-body" d="M16 116q0-32 44-32t44 32z"/>' +
      '<circle class="av-face" cx="60" cy="44" r="32"/>' +
      '<g class="av-eyes">' +
        '<ellipse class="av-eye" cx="49" cy="41" rx="3.8" ry="5"/>' +
        '<ellipse class="av-eye" cx="71" cy="41" rx="3.8" ry="5"/>' +
      '</g>' +
      '<path class="av-brow" d="M44 31q5-2.5 10 0"/>' +
      '<path class="av-brow" d="M66 31q5-2.5 10 0"/>' +
      '<ellipse class="av-mouth" cx="60" cy="58" rx="9" ry="2.6"/>' +
    '</svg>';

  const MARKUP =
    '<div class="av-frame">' +
      '<img class="av-photo" alt="" src="' + PHOTO + '">' +
      '<div class="av-fallback">' + FACE_SVG + '</div>' +
      '<span class="av-ring"></span><span class="av-ring2"></span>' +
    '</div>' +
    '<span class="av-badge">' +
      '<span class="b-speak"><i></i><i></i><i></i></span>' +
      '<span class="b-listen"></span>' +
      '<span class="b-think"><i></i><i></i><i></i></span>' +
    '</span>';

  let root = null, mouth = null, eyes = null, photoOk = true, state = "idle";
  let mouthTimer = null, blinkTimer = null;

  /* ---------- TRIAL: 3D talking interviewer (Arjun) ----------
     Set TRY_3D to false (or delete this block and the import map in
     index.html) to go back to the photo. Needs the internet: the library and
     the model come from jsDelivr and avatars.talking-avatar.dev. If anything
     fails to load, the photo simply stays.

     Questions are read by the phone's own voice (speechSynthesis), which the
     library cannot hear, so real lip-sync is not possible yet. Instead
     speech.js sends "voice-cue" events - a sentence starts (with its text),
     the voice reaches a word, the voice stops - and we turn the text into
     mouth shapes on the library's clock: lips close at commas and full stops,
     and the mouth rests the moment the voice ends, never frozen open.
     This reaches into the library's private events/addEvent/heardMs/
     audioContext - safe only because the version is pinned to 0.3.1 in the
     import map. */
  const TRY_3D = true;
  let ta = null, is3d = false, said = null;     // said: the sentence being spoken
  let office3d = null, stage3d = null;          // kept and moved into each new tile

  const LATIN = { a: 1, e: 4, i: 6, y: 6, o: 3, u: 7, w: 7,
    p: 21, b: 21, m: 21, f: 18, v: 18, s: 15, z: 15, c: 15, x: 15,
    j: 16, k: 12, g: 12, q: 12, r: 13, n: 14, l: 14, h: 14, t: 19, d: 19 };
  const INDIC_VOWELS = [1, 3, 4, 6, 7];
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const clock = () => ta && ta.context ? ta.heardMs() : null;

  /* Drop every mouth shape still waiting to be shown */
  function clearAhead(now) {
    ta.events = ta.events.filter(e => e.ms <= now);
    ta.segments = null;
  }

  /* Close the mouth now - end of a sentence, a cancel, or a new screen */
  function rest() {
    said = null;
    const now = clock();
    if (now === null) return;
    clearAhead(now);
    ta.addEvent({ id: 0, ms: now });
  }

  /* Shapes for said.text from character `from`, starting now. Timed at the
     same letters-per-second speech.js budgets for the voice; a word cue from
     the voice re-anchors it, so it cannot drift far. Ends closed. */
  function mouthFrom(from) {
    const now = clock();
    if (now === null || !said) return;
    clearAhead(now);
    const text = said.text, per = 1000 / Math.max(4, said.cps);
    let t = now + 20;
    for (let i = from; i < text.length; i++) {
      const ch = text[i], lc = ch.toLowerCase();
      if (".!?\u0964".indexOf(ch) >= 0) { ta.addEvent({ id: 0, ms: t }); t += per + 260; continue; }
      if (",;:\u2014\u2013".indexOf(ch) >= 0) { ta.addEvent({ id: 0, ms: t }); t += per + 120; continue; }
      if (ch === " ") { t += per * 0.6; continue; }
      if (LATIN[lc]) { ta.addEvent({ id: LATIN[lc], ms: t }); t += per; continue; }
      if (/\d/.test(ch)) { ta.addEvent({ id: pick(INDIC_VOWELS), ms: t }); t += per * 2; continue; }
      if (/\p{M}/u.test(ch)) { ta.addEvent({ id: pick(INDIC_VOWELS), ms: t }); t += per; continue; }
      if (/\p{L}/u.test(ch)) {
        // Gujarati/Hindi letter: a consonant, with its own "a" unless a vowel sign follows
        ta.addEvent({ id: pick([12, 13, 14, 15, 19, 21]), ms: t });
        if (!/\p{M}/u.test(text[i + 1] || "")) ta.addEvent({ id: 1, ms: t + per * 0.5 });
        t += per;
        continue;
      }
      t += per * 0.5;                            // anything else: a brief beat
    }
    ta.addEvent({ id: 0, ms: t });
  }

  function onVoice(ev) {
    if (!ta) return;
    const d = ev.detail || {};
    if (d.type === "start") { said = { text: String(d.text || ""), cps: d.cps || 11 }; mouthFrom(0); }
    else if (d.type === "word" && said) mouthFrom(Math.min(d.index || 0, said.text.length));
    else if (d.type === "end") rest();
  }

  function load3d() {
    if (!TRY_3D || !root) return;
    if (!(window.HTMLScriptElement && HTMLScriptElement.supports && HTMLScriptElement.supports("importmap"))) return;
    const frame = root.querySelector(".av-frame");
    const ring = frame.querySelector(".av-ring");

    /* A new interview re-mounts the tile: move the avatar already on screen
       into it instead of building another (each one holds a WebGL context,
       and a phone only has a handful). */
    if (ta && stage3d) {
      frame.insertBefore(office3d, ring);
      frame.insertBefore(stage3d, ring);
      if (is3d) root.classList.add("has-3d");
      return;
    }

    const office = office3d = document.createElement("div");
    office.className = "av-office";
    const stage = stage3d = document.createElement("div");
    stage.className = "av-stage";
    frame.insertBefore(office, ring);
    frame.insertBefore(stage, ring);

    import("@interviewflowai/talking-avatar")
      .then(m => {
        ta = new m.TalkingAvatar({
          container: stage,
          avatarUrl: m.AVATARS.arjun,
          onError: e => console.warn("[avatar 3d]", e)
        });
        return ta.ready;
      })
      .then(() => {
        if (!root) return;
        is3d = true;
        root.classList.add("has-3d");
        apply3dState();
      })
      .catch(e => {
        console.warn("[avatar 3d] not available, keeping the photo:", e);
        try { ta && ta.dispose(); } catch (x) {}
        ta = null; office3d = stage3d = null;
        office.remove(); stage.remove();
      });

    /* The mouth runs on the library's audio clock, which a browser only
       starts after a tap. Open it on the first tap or key press. */
    const unlock = () => {
      if (!ta) return;                          // not loaded yet - try next tap
      ta.audioContext().then(() => {
        document.removeEventListener("pointerdown", unlock, true);
        document.removeEventListener("keydown", unlock, true);
      }).catch(() => {});
    };
    document.addEventListener("pointerdown", unlock, true);
    document.addEventListener("keydown", unlock, true);
    window.addEventListener("voice-cue", onVoice);
  }

  function apply3dState() {
    if (!ta) return;
    if (state !== "speaking") rest();          // never left with the mouth open
    ta.setStatus(state === "thinking" ? "thinking" : "listening");
  }

  function mount(el) {
    root = el;
    root.className = "avatar is-idle";
    root.innerHTML = MARKUP;
    load3d();

    const img = root.querySelector(".av-photo");
    mouth = root.querySelector(".av-mouth");
    eyes = root.querySelector(".av-eyes");

    /* Fall back to the drawn face if the photo fails to load */
    img.addEventListener("error", useFallback);
    if (img.complete && img.naturalWidth === 0) useFallback();

    scheduleBlink();
    return root;
  }

  function useFallback() {
    photoOk = false;
    if (root) root.classList.add("no-photo");
  }

  /* Blink the eyes while the drawn face is showing */
  function scheduleBlink() {
    clearTimeout(blinkTimer);
    blinkTimer = setTimeout(() => {
      if (!photoOk && eyes) {
        eyes.classList.add("blink");
        setTimeout(() => eyes && eyes.classList.remove("blink"), 150);
      }
      scheduleBlink();
    }, 2600 + Math.random() * 3800);
  }

  /* Lips on the drawn face — not needed when there is a photo */
  function startMouth() {
    stopMouth();
    if (photoOk) return;
    mouthTimer = setInterval(() => {
      if (!mouth) return;
      mouth.setAttribute("ry", (1.8 + Math.random() * 5.5).toFixed(1));
      mouth.setAttribute("rx", (7.5 + Math.random() * 3).toFixed(1));
    }, 115);
  }

  function stopMouth() {
    if (mouthTimer) { clearInterval(mouthTimer); mouthTimer = null; }
    if (mouth) { mouth.setAttribute("ry", "2.6"); mouth.setAttribute("rx", "9"); }
  }

  function setState(s) {
    if (!root || s === state) return;
    state = s;
    root.className = "avatar is-" + s + (photoOk ? "" : " no-photo") + (is3d ? " has-3d" : "");
    if (s === "speaking") startMouth(); else stopMouth();
    apply3dState();
  }

  function get() { return state; }

  function destroy() {
    clearTimeout(blinkTimer);
    stopMouth();
    window.removeEventListener("voice-cue", onVoice);
    try { ta && ta.dispose(); } catch (e) {}
    ta = null; is3d = false; office3d = stage3d = null;
    root = mouth = eyes = null;
  }

  return { mount, setState, get, destroy };
})();

if (typeof module !== "undefined" && module.exports) module.exports = { Avatar };
