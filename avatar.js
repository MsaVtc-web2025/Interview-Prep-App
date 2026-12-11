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
     library cannot hear, so real lip-sync is not possible yet. While the
     interviewer is "speaking" we feed it a made-up stream of mouth shapes
     instead (the same trick the drawn face uses). This reaches into the
     library's private addEvent/heardMs/audioContext - safe only because the
     version is pinned to 0.3.1 in the import map. */
  const TRY_3D = true;
  let ta = null, is3d = false, talkTimer = null;

  const VOWELS = [1, 2, 3, 4, 6, 7, 9, 11];                // aa O E I U shapes
  const CONSONANTS = [12, 13, 14, 15, 16, 17, 18, 19, 21]; // kk RR nn SS CH TH FF DD PP
  const pick = a => a[Math.floor(Math.random() * a.length)];

  function load3d() {
    if (!TRY_3D || !root) return;
    if (!(window.HTMLScriptElement && HTMLScriptElement.supports && HTMLScriptElement.supports("importmap"))) return;
    const frame = root.querySelector(".av-frame");
    const office = document.createElement("div");
    office.className = "av-office";
    const stage = document.createElement("div");
    stage.className = "av-stage";
    const ring = frame.querySelector(".av-ring");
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
        ta = null;
        office.remove(); stage.remove();
      });

    /* The mouth runs on the library's audio clock, which a browser only
       starts after a tap. Open it on the first tap or key press. */
    const unlock = () => {
      if (!ta) return;                          // not loaded yet - try next tap
      ta.audioContext().then(() => {
        document.removeEventListener("pointerdown", unlock, true);
        document.removeEventListener("keydown", unlock, true);
        if (state === "speaking") startTalk();
      }).catch(() => {});
    };
    document.addEventListener("pointerdown", unlock, true);
    document.addEventListener("keydown", unlock, true);
  }

  function startTalk() {
    stopTalk(false);
    if (!ta || !ta.context) return;
    let next = ta.heardMs() + 30, vowel = Math.random() < 0.5;
    const feed = () => {
      if (!ta || !ta.context) return;
      const horizon = ta.heardMs() + 300;
      if (next < horizon - 400) next = horizon - 300;    // tab was asleep - catch up
      while (next < horizon) {
        const pause = Math.random() < 0.06;
        ta.addEvent({ id: pause ? 0 : vowel ? pick(VOWELS) : pick(CONSONANTS), ms: next });
        next += pause ? 160 : vowel ? 90 + Math.random() * 80 : 55 + Math.random() * 45;
        vowel = pause ? true : !vowel;
      }
    };
    feed();
    talkTimer = setInterval(feed, 100);
  }

  function stopTalk(closeMouth) {
    if (talkTimer) { clearInterval(talkTimer); talkTimer = null; }
    if (closeMouth !== false && ta && ta.context) ta.addEvent({ id: 0, ms: ta.heardMs() });
  }

  function apply3dState() {
    if (!ta) return;
    if (state === "speaking") { startTalk(); return; }
    stopTalk();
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
    stopTalk(false);
    try { ta && ta.dispose(); } catch (e) {}
    ta = null; is3d = false;
    root = mouth = eyes = null;
  }

  return { mount, setState, get, destroy };
})();

if (typeof module !== "undefined" && module.exports) module.exports = { Avatar };
