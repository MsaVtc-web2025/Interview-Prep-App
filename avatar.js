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

  /* ---------- TRIAL: 3D talking interviewer (Arjun, or Sofia in Gujarati and Hindi) ----------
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

     He also moves like a person: while speaking, small nods on stressed
     words, a settle at each full stop, raised brows on a question and a
     slight change of tilt at commas; while waiting, he glances around and
     back at the student, blinking as his gaze moves; while the student
     answers he looks at them and nods now and then; while marking he looks
     up and aside. The models are one mesh with no skeleton, so the head is
     turned in the vertex shader: everything above the neck rotates about a
     pivot in the neck, fading to nothing at the collar, so the shoulders
     stay put. (No eye bones either - the gaze is the head's.) Each model has
     its own neck - see FIGURES.

     This reaches into the library's private events/addEvent/heardMs/
     audioContext/renderer - safe only because the version is pinned to
     0.3.1 in the import map. */
  const TRY_3D = true;

  /* Who sits in the tile. In Gujarati and Hindi the phones' voice is a
     woman's, so the interviewer is Sofia; Arjun for English. Both are from the same
     generated set (avatars.talking-avatar.dev, MIT), so they look alike.

     Where each one's head turns, in the mesh's own units (measured from the
     .glb: the chin is near y -0.17 on both; the neck meets the collar at
     about -0.27 on Arjun and -0.31 on Sofia, whose neck is longer):
       neck   weight 0 at the first y, 1 at the second - the head turns
              fully above, the shoulders not at all below
       pivot  the point in the neck it turns about
       hair   what hangs behind the middle of the neck (Sofia's ponytail,
              and the neck skin hidden under it): within x of the middle and
              behind z, it moves with the head down to the second y and
              fades out by the first, at the top of the shoulders. Without
              it the hair stays behind as the head turns and the hidden skin
              shows through it.
       turn   how far the head turns, against Arjun's. Sofia's sides are
              rough (the generated models only match their picture from the
              front), so she glances a little less.
     tools/avatar-pose.html holds a head at any angle to check these. */
  const FIGURES = {
    arjun: { neck: [-0.25, -0.15], pivot: [0, -0.22, 0.02], hair: null, turn: 1 },
    sofia: { neck: [-0.29, -0.16], pivot: [0, -0.25, 0.07],
             hair: { y: [-0.42, -0.29], z: [0.02, -0.06], x: [0.30, 0.37] }, turn: 0.8 }
  };
  function figureFor() {
    const lang = typeof getLang === "function" ? getLang() : "en";
    return lang === "gu" || lang === "hi" ? "sofia" : "arjun";
  }

  let ta = null, is3d = false, said = null;     // said: the sentence being spoken
  let figure = null, urls = null, swapping = null;  // who is on screen; the library's AVATARS
  let bend = null;                              // fits the head motion to the model on screen
  let pose = null, held = null;                 // a head held at a set angle - for checking a neck
  let office3d = null, stage3d = null;          // kept and moved into each new tile
  let gestures = [];                            // {ms, kind} on the library's clock
  let loading3d = false, photoBusy = false;     // still coming in - see whenReady()
  let swapFailed = {};                          // figure -> when it last failed to load
  const SWAP_RETRY_MS = 60000;
  let waiters = [];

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
    gestures = gestures.filter(g => g.ms <= now);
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
      const ch = text[i], lc = ch.toLowerCase(), nx = (text[i + 1] || "").toLowerCase();
      // A word starts: a long one is stressed - the head dips with it
      if (ch !== " " && (i === 0 || text[i - 1] === " ")) {
        const len = (text.slice(i).match(/^[^\s.,!?;:\u0964]+/) || [""])[0].length;
        if (len >= 6 ? Math.random() < 0.45 : len >= 4 && Math.random() < 0.12) gestures.push({ ms: t, kind: "nod" });
      }
      if (ch === "?") { gestures.push({ ms: t - 650, kind: "ask" }); ta.addEvent({ id: 0, ms: t }); t += per + 260; continue; }
      if (".!\u0964".indexOf(ch) >= 0) { gestures.push({ ms: t, kind: "settle" }); ta.addEvent({ id: 0, ms: t }); t += per + 260; continue; }
      if (",;:\u2014\u2013".indexOf(ch) >= 0) { gestures.push({ ms: t, kind: "shift" }); ta.addEvent({ id: 0, ms: t }); t += per + 120; continue; }
      if (ch === " ") { t += per * 0.6; continue; }
      // English pairs said as one sound: th, sh, ch, ph
      if (nx === "h" && "tscp".indexOf(lc) >= 0) {
        ta.addEvent({ id: lc === "t" ? 17 : lc === "p" ? 18 : 16, ms: t });
        t += per * 1.4; i++;
        continue;
      }
      // A silent "e" at the end of a word ("make", "safe")
      if (lc === "e" && i > 1 && !/[a-z]/i.test(nx) && /[a-z]/i.test(text[i - 1]) && /[aeiou]/i.test(text.slice(Math.max(0, i - 3), i - 1))) {
        t += per * 0.4;
        continue;
      }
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
       and a phone only has a handful). The same while the first one is
       still loading - leaving and coming back must not start a second. */
    if (stage3d) {
      frame.insertBefore(office3d, ring);
      frame.insertBefore(stage3d, ring);
      if (is3d) root.classList.add("has-3d");
      useFigure();                              // the language may have changed since
      return;
    }

    const office = office3d = document.createElement("div");
    office.className = "av-office";
    const stage = stage3d = document.createElement("div");
    stage.className = "av-stage";
    frame.insertBefore(office, ring);
    frame.insertBefore(stage, ring);

    let THREE = null;
    loading3d = true;
    Promise.all([import("@interviewflowai/talking-avatar"), import("three")])
      .then(([m, three]) => {
        THREE = three;
        urls = m.AVATARS;
        figure = figureFor();
        ta = new m.TalkingAvatar({
          container: stage,
          avatarUrl: urls[figure],
          onError: e => console.warn("[avatar 3d]", e)
        });
        return ta.ready;
      })
      .then(() => {
        if (!root) return;
        is3d = true;
        root.classList.add("has-3d");
        try { attachMotion(THREE); } catch (e) { console.warn("[avatar 3d] no head motion:", e); }
        apply3dState();
        useFigure();                            // the language changed while loading
      })
      .catch(e => {
        console.warn("[avatar 3d] not available, keeping the photo:", e);
        try { ta && ta.dispose(); } catch (x) {}
        ta = null; office3d = stage3d = null;
        office.remove(); stage.remove();
      })
      .then(() => { loading3d = false; settle(); });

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

  /* ---------- Head and brows ---------- */
  const DEG = Math.PI / 180;
  const CALM = typeof window !== "undefined" && !!window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* The model on screen is swapped for the other one when the language
     changes (the library's setAvatar - same renderer, new model and
     materials). Goes once the new one is drawn; never two swaps at a time.
     One that failed (offline, the model's server down) keeps the interviewer
     already on screen and is not tried again for a minute: retrying at once
     looped without end, and held "please wait" up for the whole time. */
  function useFigure() {
    if (!ta || !is3d || !urls || swapping) return;
    const want = figureFor();
    if (want === figure) return;
    if (swapFailed[want] && Date.now() - swapFailed[want] < SWAP_RETRY_MS) return;
    swapping = want;
    ta.setAvatar(urls[want])
      .then(() => {
        figure = want;
        delete swapFailed[want];
        try { bend && bend(); } catch (e) { console.warn("[avatar 3d] no head motion:", e); }
        apply3dState();
      })
      .catch(e => {
        swapFailed[want] = Date.now();
        console.warn("[avatar 3d] could not change the interviewer:", e);
      })
      .then(() => { swapping = null; useFigure(); settle(); });   // changed again meanwhile?
  }

  /* Resolves once the interviewer is on screen and will not change under the
     student: the 3D model is drawn (or has failed, leaving the photo), no
     swap to the other interviewer is under way, and the photo has loaded or
     failed. app.js waits on this behind "Please wait" before the first
     question is asked - a question asked over a half-built tile was the
     avatar appearing mid-sentence, or not at all. */
  function busy() { return loading3d || !!swapping || photoBusy; }
  function settle() {
    if (busy()) return;
    const w = waiters; waiters = [];
    w.forEach(f => f());
  }
  function whenReady() {
    if (!busy()) return Promise.resolve();
    return new Promise(res => waiters.push(res));
  }

  function attachMotion(THREE) {
    const R = ta.renderer;
    if (!R || !R.model || R.__msaMotion) return;
    R.__msaMotion = true;

    /* Turn the head in the shader (see FIGURES). Above neck.y the head turns
       fully - jaw, teeth and all; below neck.x not at all. Hair hanging
       behind the neck follows the head down to hair.y. */
    const U = {
      uHeadRot: { value: new THREE.Matrix3() },
      uHeadPivot: { value: new THREE.Vector3() },
      uNeck: { value: new THREE.Vector2() },
      uHairY: { value: new THREE.Vector2(0, 1) },
      uHairZ: { value: new THREE.Vector2(0, 1) },
      uHairX: { value: new THREE.Vector2(0, 1) },
      uHairOn: { value: 0 }
    };
    const patched = new Set();
    bend = () => {
      const f = FIGURES[figure] || FIGURES.arjun;
      U.uNeck.value.set(f.neck[0], f.neck[1]);
      U.uHeadPivot.value.set(f.pivot[0], f.pivot[1], f.pivot[2]);
      U.uHairOn.value = f.hair ? 1 : 0;
      if (f.hair) {
        U.uHairY.value.set(f.hair.y[0], f.hair.y[1]);
        U.uHairZ.value.set(f.hair.z[1], f.hair.z[0]);   // smoothstep wants low, high
        U.uHairX.value.set(f.hair.x[0], f.hair.x[1]);
      }
      R.model.traverse(o => {
        if (!o.isMesh) return;
        (Array.isArray(o.material) ? o.material : [o.material]).forEach(mat => {
          if (!mat || patched.has(mat)) return;
          patched.add(mat);
          mat.onBeforeCompile = sh => {
            Object.assign(sh.uniforms, U);
            sh.vertexShader = sh.vertexShader
              .replace("#include <common>", "#include <common>\nuniform mat3 uHeadRot;\nuniform vec3 uHeadPivot;\nuniform vec2 uNeck;\n" +
                "uniform vec2 uHairY;\nuniform vec2 uHairZ;\nuniform vec2 uHairX;\nuniform float uHairOn;")
              .replace("#include <project_vertex>",
                "float msaHw = smoothstep(uNeck.x, uNeck.y, position.y);\n" +
                // behind the neck (z below uHairZ.y), near the middle: hair
                "float msaHair = uHairOn * smoothstep(uHairY.x, uHairY.y, position.y)\n" +
                "  * (1.0 - smoothstep(uHairZ.x, uHairZ.y, position.z))\n" +
                "  * (1.0 - smoothstep(uHairX.x, uHairX.y, abs(position.x)));\n" +
                "msaHw = max(msaHw, msaHair);\n" +
                "transformed = mix(transformed, uHeadPivot + uHeadRot * (transformed - uHeadPivot), msaHw);\n" +
                "#include <project_vertex>");
          };
          mat.customProgramCacheKey = () => "msa-head";
          mat.needsUpdate = true;
        });
      });
    };
    bend();

    // yaw (turn), pitch (+ is a nod down), roll (tilt) - each on a spring
    const ax = { yaw: [0, 0, 0], pitch: [0, 0, 0], roll: [0, 0, 0] };   // value, velocity, target
    let gazeNext = 0, speakPoseNext = 0, brow = 0, browUntil = 0, open = 0, flashUntil = 0;
    const euler = new THREE.Euler(0, 0, 0, "YXZ"), m4 = new THREE.Matrix4();
    // Avatar.pose(): the head held still at a set angle (tools/avatar-pose.html)
    pose = (y, p, r) => { held = y == null ? null : [y * DEG, p * DEG, r * DEG]; };
    const rnd = (a, b) => a + Math.random() * (b - a);
    const side = () => (Math.random() < 0.5 ? -1 : 1);
    const aim = (y, p, r) => {
      if (Math.abs(y - ax.yaw[2]) > 4 * DEG && Math.random() < 0.6) blink();
      ax.yaw[2] = y; ax.pitch[2] = p; if (r !== undefined) ax.roll[2] = r;
    };
    const blink = () => { R.blinkAt = R.clock.elapsedTime; R.nextBlinkAt = R.blinkAt + rnd(2.2, 5); };

    function gaze(now) {
      if (now < gazeNext) return;
      const r = Math.random();
      if (state === "listening") {                // the student is answering: attentive
        if (r < 0.7) { aim(rnd(-1.5, 1.5) * DEG, rnd(0.5, 2) * DEG, rnd(-1.5, 1.5) * DEG); gazeNext = now + rnd(2000, 4500); }
        else { aim(side() * rnd(3, 5) * DEG, rnd(1, 3) * DEG); gazeNext = now + rnd(700, 1400); }
        if (Math.random() < 0.35) ax.pitch[1] += 0.11;                    // a small "mm-hm" nod
        if (Math.random() < 0.15) flashUntil = now + 700;
      } else if (state === "thinking") {          // marking: looks up and aside
        aim(side() * rnd(5, 9) * DEG, -rnd(3, 5) * DEG, side() * rnd(1, 2.5) * DEG);
        gazeNext = now + rnd(1800, 3200);
      } else {                                    // waiting: looks around, back at the student
        if (r < 0.42) { aim(rnd(-1, 1) * DEG, rnd(-0.5, 1) * DEG, rnd(-1, 1) * DEG); gazeNext = now + rnd(1800, 4000); if (Math.random() < 0.2) flashUntil = now + 600; }
        else if (r < 0.8) { aim(side() * rnd(4, 9) * DEG, rnd(-2, 1.5) * DEG, rnd(-1.5, 1.5) * DEG); gazeNext = now + rnd(800, 2200); }
        else { aim(side() * rnd(2, 5) * DEG, rnd(3, 5) * DEG); gazeNext = now + rnd(1000, 2000); }   // a glance down, at notes
      }
    }

    function speaking(now, heard) {
      if (now >= speakPoseNext) {                // mostly faces the student, shifting a little
        aim(rnd(-2.5, 2.5) * DEG, rnd(-0.5, 1) * DEG, rnd(-2, 2) * DEG);
        speakPoseNext = now + rnd(1600, 3200);
      }
      if (heard === null) return;
      while (gestures.length && gestures[0].ms <= heard) {
        const g = gestures.shift();
        if (heard - g.ms > 600) continue;        // long past (tab was asleep) - skip
        if (g.kind === "nod") ax.pitch[1] += rnd(0.12, 0.2);
        else if (g.kind === "settle") { ax.pitch[1] += 0.16; ax.roll[2] *= 0.4; speakPoseNext = now + rnd(500, 900); }
        else if (g.kind === "shift") { ax.roll[2] = rnd(-2, 2) * DEG; ax.yaw[2] += rnd(-1.2, 1.2) * DEG; }
        else if (g.kind === "ask") { browUntil = now + 1000; ax.roll[2] = side() * rnd(2, 3.5) * DEG; ax.pitch[1] -= 0.08; }
      }
    }

    // The library's renderer calls these each frame, just before drawing
    const applyMouth = R.applyMouth.bind(R);
    R.applyMouth = (v, dt) => {
      applyMouth(v, dt);
      const o = Math.max(v.aa || 0, v.E || 0, v.I || 0, v.O || 0, v.U || 0);
      open += (o - open) * Math.min(1, dt / 90);
    };
    const applyBlinkAndBrows = R.applyBlinkAndBrows.bind(R);
    R.applyBlinkAndBrows = (mode, dtMs) => {
      applyBlinkAndBrows(mode, dtMs);
      if (CALM) return;
      const dt = Math.min(dtMs, 50) / 1000, now = performance.now(), T = R.clock.elapsedTime;
      gestures.sort((a, b) => a.ms - b.ms);
      if (said || state === "speaking") speaking(now, clock());
      else { gestures = []; gaze(now); }

      // springs: quicker for glances, softer while speaking
      const k = said || state === "speaking" ? 32 : 60, c = 2 * Math.sqrt(k) * 0.9;
      for (const a of [ax.yaw, ax.pitch, ax.roll]) {
        a[1] += ((a[2] - a[0]) * k - a[1] * c) * dt;
        a[0] += a[1] * dt;
      }
      // breathing and small unrest, more of it while speaking (and with the jaw)
      const live = said ? 1.6 : 1;
      const turn = (FIGURES[figure] || FIGURES.arjun).turn || 1;
      const yaw = turn * (ax.yaw[0] + live * (0.5 * Math.sin(T * 0.63) + 0.25 * Math.sin(T * 1.7 + 2)) * DEG);
      const pitch = ax.pitch[0] + (0.35 * Math.sin(T * 1.3) + live * 0.2 * Math.sin(T * 0.47 + 1)) * DEG + open * 1.1 * DEG;
      const roll = ax.roll[0] + live * 0.35 * Math.sin(T * 0.41 + 4) * DEG;
      if (held) euler.set(held[1], held[0], held[2]);
      else euler.set(pitch, yaw, roll);
      U.uHeadRot.value.setFromMatrix4(m4.makeRotationFromEuler(euler));
      // the shoulders follow the head a little, and breathe
      R.model.rotation.y = (held ? held[0] : yaw) * 0.18;
      R.model.rotation.z = (held ? held[2] : roll) * 0.12;
      R.model.position.y = 0.0012 * Math.sin(T * 1.3);

      // brows: up for a question, a quick lift now and then when attentive
      const want = now < browUntil ? 0.55 : now < flashUntil ? 0.3 : 0;
      brow += (want - brow) * Math.min(1, dtMs / (want > brow ? 120 : 260));
      if (brow > 0.01) R.setMorph("browInnerUp", Math.max(R.brow, brow), 1);
    };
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
    if (!img.complete) {
      photoBusy = true;
      const done = () => { photoBusy = false; settle(); };
      img.addEventListener("load", done);
      img.addEventListener("error", done);
    }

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
    figure = urls = swapping = bend = pose = held = null;
    root = mouth = eyes = null;
    loading3d = photoBusy = false;
    settle();
  }

  /* The app's language changed: Sofia for Gujarati and Hindi, Arjun for English */
  function relocalize() { useFigure(); }

  /* Checking a model's neck (tools/avatar-pose.html): hold the head at yaw,
     pitch and roll in degrees; pose(null) lets it move again. figure(name)
     shows that model whatever the language. Not used by the app. */
  function poseHead(y, p, r) { if (pose) pose(y, p || 0, r || 0); return !!pose; }
  function showFigure(name) {
    if (!FIGURES[name]) return Promise.reject(new Error("no figure " + name));
    if (!ta || !urls) return Promise.reject(new Error("the 3D avatar is not loaded"));
    swapping = name;
    return ta.setAvatar(urls[name]).then(() => { figure = name; bend && bend(); swapping = null; });
  }

  return { mount, setState, get, destroy, relocalize, FIGURES, pose: poseHead, figure: showFigure,
           ready: () => is3d, whenReady, busy };
})();

if (typeof module !== "undefined" && module.exports) module.exports = { Avatar };
