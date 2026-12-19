/* Service worker — caches everything so the app works with no internet.

   CACHE and ASSETS are written by tools/build.js: ASSETS is every file the
   app loads, and CACHE is a hash of their contents, so any change anywhere
   gives a new version and installed phones pick it up. After changing any
   file, run `node tools/build.js` (CI fails if you forget). */
const CACHE = "interview-practice-7e37de8692";

const ASSETS = [
  "./",
  "./index.html",
  "./i18n.js",
  "./i18n-content.js",
  "./courses.js",
  "./content-index.js",
  "./questions.js",
  "./bank-computer.js",
  "./bank-cnc.js",
  "./bank-electrician.js",
  "./bank-automotive.js",
  "./bank-evehicle.js",
  "./bank-nursing.js",
  "./bank-welding.js",
  "./bank-fitter.js",
  "./bank-beauty.js",
  "./scoring.js",
  "./stats.js",
  "./streak.js",
  "./notes.js",
  "./access.js",
  "./judge.js",
  "./speech.js",
  "./dictation.js",
  "./avatar.js",
  "./quiz.js",
  "./roadmap.js",
  "./app.js",
  "./i18n-gu.js",
  "./i18n-hi.js",
  "./dictation-worklet.js",
  "./chapters-automotive.js",
  "./mcq-automotive.js",
  "./chapters-beauty.js",
  "./mcq-beauty.js",
  "./chapters-cnc.js",
  "./mcq-cnc.js",
  "./chapters-computer.js",
  "./mcq-computer.js",
  "./chapters-electrician.js",
  "./mcq-electrician.js",
  "./chapters-evehicle.js",
  "./mcq-evehicle.js",
  "./chapters-fitter.js",
  "./mcq-fitter.js",
  "./chapters-nursing.js",
  "./mcq-nursing.js",
  "./chapters-welding.js",
  "./mcq-welding.js",
  "./manifest.webmanifest",
  "./icon-192.png",
  "./logo.png",
  "./interviewer.jpg",
  "./icon-512.png",
  "./icon-512-maskable.png"
];

self.addEventListener("install", ev => {
  ev.waitUntil(
    caches.open(CACHE)
      /* cache: "reload" goes past the browser's own HTTP cache, so a new
         version is fetched from the server rather than the copy GitHub Pages
         told the browser to keep for ten minutes. One missing file must not
         break the whole install. */
      .then(c => Promise.all(ASSETS.map(a =>
        c.add(new Request(a, { cache: "reload" })).catch(() => {}))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", ev => {
  ev.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
      // Pages already open are still running the old JS — tell them
      .then(() => self.clients.matchAll({ type: "window" }))
      .then(cs => cs.forEach(c => c.postMessage({ type: "sw-updated" })))
  );
});

self.addEventListener("fetch", ev => {
  if (ev.request.method !== "GET") return;

  /* The instructors' admin page is not part of the app: always from the
     network, never a stale copy, never the app in its place when offline. */
  if (/\/admin(\.html|\.js)?$/.test(new URL(ev.request.url).pathname)) return;

  /* Everything, the page included, comes from the cache of ONE version.

     index.html used to be fetched network-first while the scripts were
     cache-first, so a phone opening the app online right after a release ran
     the new HTML with the old scripts for one session - and any release that
     renamed an element broke on that first open. Now the whole version is
     installed together: the browser checks sw.js itself on every open (it
     never caches that file), the new worker fills a new cache, and app.js
     reloads the page as soon as the student is between screens. */
  ev.respondWith(
    caches.match(ev.request, { ignoreSearch: true }).then(hit => {
      if (hit) return hit;
      return fetch(ev.request)
        .then(res => {
          if (res && res.status === 200 && res.type === "basic") {
            const copy = res.clone();
            caches.open(CACHE).then(c => c.put(ev.request, copy)).catch(() => {});
          }
          return res;
        })
        /* Offline and not cached: the page gets the app shell; a script or
           image gets a plain error, never HTML in its place. */
        .catch(() => ev.request.mode === "navigate"
          ? caches.match("./index.html")
          : new Response("", { status: 503, statusText: "offline" }));
    })
  );
});
