/* Notifications - kept on the phone, shown under the bell (Home, Practice,
   Profile; app.js paints the bell and the Notifications screen).

   A note is stored as what happened, not as text: {id, kind, why, at, read}.
   The words come from i18n ("note.<kind>.t" and "note.<kind>.b") when the
   screen is drawn, so a note reads in whatever language the app is in now.

   Kinds so far:
     access   the Worker refused this phone (no access code, or the code was
              changed, turned off or the student removed) - contact MSA-VTC
              for an access code to use AI marking. One unread note of a kind
              at a time: a second refusal moves it to the top instead of
              piling up copies. */
"use strict";

const Notes = (function () {

  const KEY = "ip.notes.v1";
  const MAX = 50;

  let mem = null;
  let changed = null;

  function all() {
    if (!mem) {
      try { mem = JSON.parse(localStorage.getItem(KEY) || "[]"); } catch (e) { mem = []; }
      if (!Array.isArray(mem)) mem = [];
    }
    return mem;
  }

  function write() {
    try { localStorage.setItem(KEY, JSON.stringify(all())); } catch (e) {}
    if (changed) { try { changed(); } catch (e) {} }
  }

  /* Newest first */
  function list() { return all().slice().sort((a, b) => (b.at || 0) - (a.at || 0)); }

  function unread() { return all().filter(n => !n.read).length; }

  /* Add a note. Returns true when it is new (not an unread one moved up). */
  function add(kind, why) {
    const now = Date.now();
    const same = all().find(n => n.kind === kind && !n.read);
    if (same) {
      same.at = now;
      same.why = String(why || "");
      write();
      return false;
    }
    const id = now.toString(36) + Math.random().toString(36).slice(2, 6);
    all().push({ id: id, kind: String(kind), why: String(why || ""), at: now, read: false });
    if (mem.length > MAX) mem = list().slice(0, MAX);
    write();
    return true;
  }

  function markAllRead() {
    if (!unread()) return;
    all().forEach(n => { n.read = true; });
    write();
  }

  function clear() { mem = []; write(); }

  function onChange(fn) { changed = fn; }

  return { list, unread, add, markAllRead, clear, onChange };
})();

if (typeof module !== "undefined" && module.exports) module.exports = { Notes };
