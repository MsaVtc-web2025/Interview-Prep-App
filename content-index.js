/* Written by tools/build.js - do not edit by hand; run `node tools/build.js`.
   Each trade's book: the files to load (courses.js needContent) and how
   many chapters its tile shows before the book is loaded. */
"use strict";

const CONTENT_INDEX = {
  "automotive": {"chapters":40,"files":["chapters-automotive.js","mcq-automotive.js"]},
  "beauty": {"chapters":22,"files":["chapters-beauty.js","mcq-beauty.js"]},
  "cnc": {"chapters":28,"files":["chapters-cnc.js","mcq-cnc.js"]},
  "computer": {"chapters":29,"files":["chapters-computer.js","mcq-computer.js"]},
  "electrician": {"chapters":16,"files":["chapters-electrician.js","mcq-electrician.js"]},
  "evehicle": {"chapters":10,"files":["chapters-evehicle.js","mcq-evehicle.js"]},
  "fitter": {"chapters":28,"files":["chapters-fitter.js","mcq-fitter.js"]},
  "nursing": {"chapters":14,"files":["chapters-nursing.js","mcq-nursing.js"]},
  "welding": {"chapters":23,"files":["chapters-welding.js","mcq-welding.js"]}
};
