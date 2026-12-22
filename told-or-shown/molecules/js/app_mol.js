/* Told or shown on real molecules: the study itself. Screens, timing, answers, and the set-up page that lets you look at every version.
   The real-molecule version of DESIGN_AND_PILOT_PLAN v2 (22 December 2026). PROPOSED, NOT ADOPTED.
   Same session, groups and flash test as the made-up-drawings study (app.js), with three versions of a real molecule in place of three tick places
   and with learning on boards of 12 molecules, as in GOHR, in place of one drawing at a time.
   Needs design.js + design_mol.js (trial lists), texts.js + texts_mol.js (wording), draw.js + draw_mol.js (drawing) and save.js (where answers go). */
(function () {
  "use strict";
  var TOS = window.TOS, D = TOS.design, TX = TOS.text, Draw = TOS.draw, Save = TOS.save;
  var App = TOS.app = { version: "real molecules 1, 22 December 2026" };

  /* ---------- settings (config.js can change any of them) ---------- */
  var DEFAULTS = {
    mode: "preview",                 // preview | local | cloudflare | pavlovia   (see save.js)
    studyKey: "told-or-shown-molecules",       // names the saved files and the counts
    studySeed: "told-or-shown-molecules-1",   // fixes who gets which version; change it and the order of versions changes
    station: "A",                    // one name per lab computer, if several run the study without a shared count
    launcher: "open",                // "open": the set-up page shows first.  "param": only with ?setup=1.  "off": never
    defaultPart: "online",           // the part a plain link runs
    pxPerLine: "auto",               // pixels per bond in the flash test: 44 fits a 1920 by 1080 screen; "auto" fits the window
    pxWant: 44, boardPx: 34,         // the size aimed for in the flash test; the largest size of a molecule on a board
    fullscreen: false,
    buttons: "auto",                 // on-screen answer buttons: true, false, or "auto" (touch screens only)
    timing: { dotMs: 500, maskMs: 200, itiMs: 300, practiceMs: 500, reminderMs: 500, stairStartMs: 300, stairMaxMs: 800, learnMaxMs: 6000, feedbackMs: 1000, demoFlashMs: 150, minReadMs: 5000 },
    mask: { perSquare: 0.8, letters: 0.12 },   // lines and labels per square bond; the mask is as wide as the widest flash drawing
    dual: { main: true, labpilot: true, online: false },                 // speaking and tapping
    mic: true,                                                           // listen to how loud the room is during speaking runs (no sound is kept)
    chemistry: { main: "stop", labpilot: "record", online: "record" },   // "stop", "record" or "off"
    stopIfNotSettled: { main: true, labpilot: false },
    learningCentre: "drawing",       // learning and end drawings: middle of the whole drawing ("drawing") or of the core ("core") at the middle of the screen
    controlVersion: "v2",            // Control on the boards. v2: sort by a rule given for each board.   v1: "which side is the O end on?"
    told: "chemist",                 // what a told rule says: "chemist" (the chemist's definition) or "drawing" (what it looks like in the drawing)
    hint: true,                      // the Shown group reads the hint before flash test 2 (the plan); false: no hint (as in GOHR)
    makeup: "444",                   // a board holds 4 of each version ("444") or 6 members and 6 others ("66", as GOHR boards do)
    colours: "gohr",                 // letters coloured as in GOHR drawings ("gohr") or all black ("black")
    boards: { main: 6, labpilot: 3, online: 6 },
    scheme: "standard",              // standard: the second drawing is always turned.  easier: the plan's fallback for a test that is too hard
    cells: null,                     // e.g. { main: [...] } to run Told and Control only
    completionCode: "", completionUrl: "",
    homeUrl: "", homeLabel: "",      // a link back from the set-up page, for a copy that sits inside another site
    poolUrl: "stim/pool_mol.json"
  };
  function merge(a, b) { var o = {}, k; for (k in a) o[k] = a[k]; for (k in b) o[k] = (b[k] && typeof b[k] === "object" && !Array.isArray(b[k]) && a[k] && typeof a[k] === "object") ? merge(a[k], b[k]) : b[k]; return o; }
  var CFG = merge(DEFAULTS, window.TOS_CONFIG || {});
  App.config = CFG;

  var PARTS = {
    online: { name: "Online pilot", about: "Can people learn these classes from accepted and rejected? Six boards of 12 molecules, then 48 end drawings without feedback, one question. About 20 minutes.",
      steps: [["welcome", "the beginning"], ["learning", "the boards"], ["sets", "the 48 end drawings"], ["questions", "the question"]] },
    labpilot: { name: "Lab pilot", about: "Can people do the flash test on molecules? Practice, two staircases, two blocks of 160, three boards, 80 “same class or not?” trials. About 50 minutes.",
      steps: [["welcome", "the beginning"], ["practice", "instructions and practice"], ["staircase", "finding the flash length"], ["block1", "block 1"], ["learning", "the rule and the boards"], ["block2", "block 2"], ["class", "same class or not?"]] },
    main: { name: "Main study", about: "One session of about an hour: three flash tests of 160 trials, six boards of 12 molecules, two sorting tests of 48, two questions.",
      steps: [["welcome", "the beginning"], ["practice", "instructions and practice"], ["staircase", "finding the flash length"], ["flash1", "flash test 1"], ["groupIntro", "what each group is told"], ["flash2", "flash test 2"],
        ["learning", "the boards"], ["flash3", "flash test 3"], ["glance", "sorting at a glance"], ["sets", "sorting with the drawing left up"], ["questions", "the two questions"]] }
  };
  var CELL_NAMES = { "told-alcohol": "Told, rule “alcohols”", "told-acid": "Told, rule “carboxylic acids”", "shown-alcohol": "Shown, rule “alcohols”", "shown-acid": "Shown, rule “carboxylic acids”",
    "control-alcohol": "Control (given “alcohols” before the last sorting)", "control-acid": "Control (given “carboxylic acids” before the last sorting)",
    "hint-alcohol": "Picture and hint, rule “alcohols”", "hint-acid": "Picture and hint, rule “carboxylic acids”", "nohint-alcohol": "No picture, no hint, rule “alcohols”" };
  App.parts = PARTS; App.cellNames = CELL_NAMES;

  /* ---------- things that live for the whole page ---------- */
  var stage, ctx, ui, bar, W = 0, H = 0, dpr = 1, cx = 0, cy = 0, px = 44, RMAX = 10.7;
  var frameMs = 1000 / 60, hz = 60, pool = null, waiting = null, bufs = [], bufSize = 0, useButtons = false;
  var S = null, O = null, maskRnd = Math.random, sessRnd = Math.random;
  var ABORT = new Error("stopped"), escapes = [];

  function nextFrame() { return new Promise(function (r) { requestAnimationFrame(r); }); }
  function sleep(t) { return new Promise(function (r) { setTimeout(r, t); }); }
  function ms(x) { return O && O.fast ? Math.max(frameMs, x / 20) : x; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function r1(x) { return Math.round(x * 10) / 10; }
  function logEvent(name, info) { if (!S) return; var e = { t: Math.round(performance.now()), event: name }; for (var k in (info || {})) e[k] = info[k]; S.events.push(e); }
  function addRow(r) {
    var base = { row: S.rows.length + 1, participant: S.meta.participant, session: S.meta.session, part: S.meta.part, cell: S.meta.cell || "", group: S.meta.group || "", rule: S.meta.rule || "", parity: S.meta.parity, demo: S.meta.demo ? 1 : 0, simulated: O.auto ? 1 : 0 };
    for (var k in r) base[k] = r[k];
    S.rows.push(base); return base;
  }

  /* ---------- the page ---------- */
  function buildDom() {
    if (stage) return;
    stage = document.createElement("canvas"); stage.id = "tos-stage"; document.body.appendChild(stage); ctx = stage.getContext("2d");
    ui = document.createElement("div"); ui.id = "tos-ui"; ui.hidden = true; document.body.appendChild(ui);
    bar = document.createElement("div"); bar.id = "tos-bar"; bar.hidden = true; bar.innerHTML = '<button type="button" id="tos-left"></button><button type="button" id="tos-right"></button>'; document.body.appendChild(bar);
    bar.querySelector("#tos-left").addEventListener("pointerdown", function (e) { e.preventDefault(); press(TX.keys.left, e.timeStamp); });
    bar.querySelector("#tos-right").addEventListener("pointerdown", function (e) { e.preventDefault(); press(TX.keys.right, e.timeStamp); });
    for (var i = 0; i < 4; i++) bufs.push(document.createElement("canvas"));
    window.addEventListener("keydown", function (e) {
      if (e.repeat) return;
      var k = e.key === " " ? "space" : String(e.key).toLowerCase();
      if (k === "escape" && S && !S.done) {       // Escape three times within two seconds stops the session and saves what there is
        var now = performance.now(); escapes = escapes.filter(function (x) { return now - x < 2000; }); escapes.push(now);
        if (escapes.length >= 3) { escapes = []; S.abort = true; S.meta.stopped = "by the experimenter (Escape three times)"; if (waiting) waiting.reject(ABORT); }
        return;
      }
      if (waiting && waiting.keys.indexOf(k) >= 0) { e.preventDefault(); press(k, e.timeStamp); }
    });
    window.addEventListener("resize", function () { if (S && !S.done) { logEvent("window resized", { w: window.innerWidth, h: window.innerHeight }); fit(); } });
    document.addEventListener("visibilitychange", function () { logEvent(document.hidden ? "window hidden" : "window shown"); });
    document.addEventListener("fullscreenchange", function () { logEvent(document.fullscreenElement ? "full screen on" : "full screen off"); });
    window.addEventListener("blur", function () { logEvent("window lost focus"); });
    window.addEventListener("beforeunload", function (e) { if (S && !S.done && !O.auto && CFG.mode !== "preview") { e.preventDefault(); e.returnValue = ""; } });
    useButtons = CFG.buttons === true || (CFG.buttons === "auto" && window.matchMedia && window.matchMedia("(pointer: coarse)").matches);
  }
  function press(key, time) {
    var now = performance.now(); if (!time || Math.abs(time - now) > 5000) time = now;       // some browsers stamp events on another clock
    if (waiting && waiting.keys.indexOf(key) >= 0) waiting.resolve({ key: key, time: time });
  }

  /* Size the canvas to the window and choose how many pixels one line gets. */
  function fit() {
    dpr = window.devicePixelRatio || 1; W = window.innerWidth; H = window.innerHeight; cx = Math.round(W / 2); cy = Math.round(H / 2);
    stage.width = Math.round(W * dpr); stage.height = Math.round(H * dpr); stage.style.width = W + "px"; stage.style.height = H + "px"; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var room = Math.min(W / 2 - 8, H / 2 - (useButtons ? 84 : 52)), fits = Math.floor(room / (RMAX + 0.3)), want = O && O.px !== "auto" ? Number(O.px) : CFG.pxWant;
    px = Math.max(10, Math.min(want, fits));
    if (S) { if (px < want && O.px !== "auto" && S.meta.px_per_bond !== px) logEvent("drawings made smaller to fit the window", { wanted: want, used: px }); S.meta.px_per_bond = px; S.meta.window = { w: W, h: H }; S.meta.pixel_ratio = dpr; }
    bufSize = Math.ceil(2 * (RMAX + 0.6) * px);
    bufs.forEach(function (b) { b.width = Math.round(bufSize * dpr); b.height = Math.round(bufSize * dpr); b.getContext("2d").setTransform(dpr, 0, 0, dpr, 0, 0); });
    Draw.clear(ctx, W, H);
    return fits;
  }
  function measureRefresh() {
    return new Promise(function (resolve) {
      var ts = [], done = false;
      function finish() { if (done) return; done = true; if (ts.length > 12) { var d = []; for (var i = 6; i < ts.length; i++) d.push(ts[i] - ts[i - 1]); d.sort(function (a, b) { return a - b; }); frameMs = d[Math.floor(d.length / 2)]; hz = Math.round(1000 / frameMs); } resolve(); }
      function tick(t) { ts.push(t); if (ts.length < 50 && !done) requestAnimationFrame(tick); else finish(); }
      requestAnimationFrame(tick); setTimeout(finish, 2500);      // a hidden window gets no frames: give up and assume 60 Hz
    });
  }
  function loadPool() {
    if (pool) return Promise.resolve();
    var got = window.TOS_POOL ? Promise.resolve(window.TOS_POOL) : fetch(CFG.poolUrl).then(function (r) { if (!r.ok) throw new Error("The drawings could not be loaded (" + r.status + ")."); return r.json(); });
    return got.then(function (p) { pool = p.molecules; Draw.setGlyphs(p.glyphs); RMAX = pool.reduce(function (m, L) { return L.f ? Math.max(m, L.r) : m; }, 0); });      // the widest molecule in the flash test
  }

  /* ---------- text screens ---------- */
  function showUi(html) { ui.innerHTML = html; ui.hidden = false; ui.scrollTop = 0; document.body.classList.remove("tos-trial"); bar.hidden = true; }
  function hideUi() { ui.hidden = true; ui.innerHTML = ""; }
  function trialMode(labels) {
    hideUi(); document.body.classList.toggle("tos-trial", !useButtons); Draw.clear(ctx, W, H);
    if (useButtons && labels) { bar.querySelector("#tos-left").textContent = labels.left; bar.querySelector("#tos-right").textContent = labels.right; bar.hidden = false; } else bar.hidden = true;
  }
  function autoDelay() { return O.fast ? 6 : 450 + Math.random() * 400; }
  /* Wait for one of the keys. Resolves to { key, time }, or to null when the time runs out. */
  function waitKey(keys, o) {
    o = o || {};
    return new Promise(function (resolve, reject) {
      if (S && S.abort) { reject(ABORT); return; }
      var over = false, timer = null, auto = null;
      function finish(v) { if (over) return; over = true; waiting = null; clearTimeout(timer); clearTimeout(auto); resolve(v); }
      waiting = { keys: keys, resolve: finish, reject: function (e) { if (over) return; over = true; waiting = null; clearTimeout(timer); clearTimeout(auto); reject(e); } };
      if (o.timeoutMs) timer = setTimeout(function () { finish(null); }, ms(o.timeoutMs));
      if (O && O.auto && o.autoKey) auto = setTimeout(function () { var k = o.autoKey(); if (k) finish({ key: k, time: performance.now() }); }, o.autoMs != null ? o.autoMs : autoDelay());
    });
  }
  /* A screen of text with a "go on" button (Space works too). o: { id, title, lines, big, picture, pulse, button, minMs, noSpace, onClick } */
  function page(o) {
    var html = '<div class="tos-card">' + (o.title ? "<h1>" + o.title + "</h1>" : "") + (o.lines || []).filter(Boolean).map(function (l) { return "<p>" + l + "</p>"; }).join("") +
      (o.big ? '<p class="tos-big">' + o.big + "</p>" : "") + (o.picture ? '<canvas class="tos-pic"></canvas>' : "") + (o.after || []).map(function (l) { return "<p>" + l + "</p>"; }).join("") + (o.pulse ? '<div class="tos-pulse"></div>' : "") +
      '<p class="tos-go"><button type="button" class="tos-btn" id="tos-go" disabled>' + (o.button || TX.goButton) + "</button>" + (o.noSpace ? "" : '<span class="tos-hint">' + TX.go + "</span>") + "</p></div>";
    showUi(html);
    if (o.picture) o.picture(ui.querySelector("canvas.tos-pic"));
    var t0 = performance.now(), btn = ui.querySelector("#tos-go"), goKey = o.noSpace ? "click" : "space";      // no real key is called "click", so such a screen needs the button
    return sleep(ms(o.minMs || 350)).then(function () {
      if (S && S.abort) throw ABORT;
      btn.disabled = false;
      btn.onclick = function () { if (o.onClick) o.onClick(); press(goKey); };
      return waitKey([goKey], { autoKey: function () { return goKey; } });
    }).then(function () { logEvent("screen read", { id: o.id || "", ms: Math.round(performance.now() - t0) }); hideUi(); });
  }
  /* A question with buttons. Resolves to the index of the button pressed. */
  function choose(question, options, autoIndex) {
    showUi('<div class="tos-card"><p class="tos-q">' + question + '</p><p class="tos-go">' + options.map(function (t, i) { return '<button type="button" class="tos-btn" data-i="' + i + '">' + t + "</button>"; }).join(" ") + "</p></div>");
    return new Promise(function (resolve, reject) {
      if (S.abort) { reject(ABORT); return; }
      waiting = { keys: [], resolve: function () {}, reject: reject };
      var over = false;
      function pick(i) { if (over) return; over = true; waiting = null; hideUi(); resolve(i); }
      Array.prototype.forEach.call(ui.querySelectorAll("button"), function (b) { b.onclick = function () { pick(Number(b.getAttribute("data-i"))); }; });
      if (O.auto) setTimeout(function () { pick(autoIndex); }, autoDelay());
    });
  }
  /* A question answered in writing. Resolves to the text. */
  function ask(question, autoText) {
    showUi('<div class="tos-card"><p class="tos-q">' + question + '</p><p class="tos-small">' + TX.qHelp + '</p><textarea id="tos-answer" rows="4" maxlength="2000"></textarea><p class="tos-go"><button type="button" class="tos-btn" id="tos-go" disabled>' + TX.qButton + "</button></p></div>");
    var box = ui.querySelector("#tos-answer"), btn = ui.querySelector("#tos-go"), t0 = performance.now();
    box.focus(); box.oninput = function () { btn.disabled = box.value.trim().length < 2; };
    return new Promise(function (resolve, reject) {
      if (S.abort) { reject(ABORT); return; }
      waiting = { keys: [], resolve: function () {}, reject: reject };
      var over = false;
      function done(text) { if (over) return; over = true; waiting = null; hideUi(); addRow({ phase: "question", question: question, answer_text: text, rt_ms: Math.round(performance.now() - t0) }); resolve(text); }
      btn.onclick = function () { done(box.value.trim()); };
      if (O.auto) setTimeout(function () { done(autoText || "(made-up answer from the computer)"); }, autoDelay());
    });
  }
  function mono() { return (O ? O.colours : CFG.colours) === "black"; }
  function stim(c, M, version, k, x, y, size, centre) { return Draw.mol(c, M, version, k, x, y, size, centre, mono()); }
  function mask(c, x, y) { Draw.maskMol(c, x, y, px, maskRnd, RMAX + 0.5, CFG.mask.perSquare, CFG.mask.letters, mono()); }
  function threePlacesPicture(canvas) { Draw.threeVersions(canvas, pool, mono()); }

  /* ---------- timing: paint steps on screen refreshes ---------- */
  /* steps: [{ paint: function, ms: how long it stays }].  atEnd(t) runs on the refresh that ends the last step.  Resolves to the times each step went up. */
  function frames(steps, atEnd) {
    return new Promise(function (resolve, reject) {
      var i = -1, onset = [], start = 0, last = 0, drops = 0, settle = 2;
      function tick(t) {
        if (S.abort) { reject(ABORT); return; }
        if (settle > 0) { settle--; requestAnimationFrame(tick); return; }      // two refreshes for the browser to finish preparing the pictures before anything is timed
        if (last && t - last > 1.5 * frameMs) drops += Math.round((t - last) / frameMs) - 1;
        last = t;
        if (i < 0 || t - start >= steps[i].ms - 0.5 * frameMs) {
          i++;
          if (i >= steps.length) { if (atEnd) atEnd(t); resolve({ onset: onset, end: t, drops: drops }); return; }
          steps[i].paint(); onset.push(t); start = t;
        }
        requestAnimationFrame(tick);
      }
      requestAnimationFrame(tick);
    });
  }
  function bctx(i) { var c = bufs[i].getContext("2d"); Draw.clear(c, bufSize, bufSize); return c; }
  function blit(i) { Draw.clear(ctx, W, H); ctx.drawImage(bufs[i], cx - bufSize / 2, cy - bufSize / 2, bufSize, bufSize); }
  function legend(labels, note) {
    Draw.clear(ctx, W, H);
    if (!useButtons) { Draw.text(ctx, TX.keyNames.left + "  =  " + labels.left, cx - Math.min(260, W / 4), H - 28); Draw.text(ctx, TX.keyNames.right + "  =  " + labels.right, cx + Math.min(260, W / 4), H - 28); }
    if (note) Draw.text(ctx, note, cx, 28, { color: "#888888", size: 18 });
  }

  /* ---------- the microphone: how loud the room is, never the sound itself ---------- */
  var Mic = { on: false, samples: [], threshold: null, ambient: null, speech: null, status: "not used" };
  Mic.open = function () {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return Promise.reject(new Error("no microphone support"));
    return navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }).then(function (stream) {
      var AC = window.AudioContext || window.webkitAudioContext, ac = new AC(), an = ac.createAnalyser(), buf; an.fftSize = 2048; ac.createMediaStreamSource(stream).connect(an); buf = new Float32Array(an.fftSize);
      Mic.on = true; Mic.stream = stream; Mic.ac = ac;
      Mic.timer = setInterval(function () { an.getFloatTimeDomainData(buf); var s = 0; for (var i = 0; i < buf.length; i++) s += buf[i] * buf[i]; Mic.samples.push([performance.now(), Math.sqrt(s / buf.length)]); if (Mic.samples.length > 6000) Mic.samples.splice(0, 3000); }, 50);
      return ac.resume ? ac.resume() : null;
    });
  };
  Mic.between = function (t0, t1) { return Mic.samples.filter(function (x) { return x[0] >= t0 && x[0] <= t1; }).map(function (x) { return x[1]; }); };
  Mic.stats = function (t0, t1) {
    if (!Mic.on) return {};
    var v = Mic.between(t0, t1); if (!v.length) return {};
    var mean = v.reduce(function (s, x) { return s + x; }, 0) / v.length, peak = Math.max.apply(null, v), act = Mic.threshold ? v.filter(function (x) { return x > Mic.threshold; }).length / v.length : "";
    return { mic_mean: Number(mean.toPrecision(3)), mic_peak: Number(peak.toPrecision(3)), mic_active: act === "" ? "" : Math.round(act * 100) / 100 };
  };
  Mic.close = function () { if (Mic.timer) clearInterval(Mic.timer); if (Mic.stream) Mic.stream.getTracks().forEach(function (t) { t.stop(); }); if (Mic.ac && Mic.ac.close) Mic.ac.close(); Mic.on = false; };
  function micSetup() {
    if (!O.dual || !CFG.mic || O.auto || CFG.mode === "preview" || Mic.on || S.micTried) return Promise.resolve();
    S.micTried = true;
    return page({ id: "microphone", title: TX.micTitle, lines: TX.micAsk }).then(function () { return Mic.open(); }).then(function () {
      showUi('<div class="tos-card"><p>' + TX.micQuiet[0] + "</p></div>"); var t0 = performance.now();
      return sleep(1800).then(function () {
        var q = Mic.between(t0 + 300, performance.now()).sort(function (a, b) { return a - b; }); Mic.ambient = q.length ? q[Math.floor(q.length / 2)] : 0;
        showUi('<div class="tos-card"><p>' + TX.micSpeak[0] + "</p></div>"); t0 = performance.now(); return sleep(3200);
      }).then(function () {
        var v = Mic.between(t0 + 300, performance.now()).sort(function (a, b) { return a - b; }); Mic.speech = v.length ? v[Math.floor(v.length * 0.9)] : 0;
        Mic.threshold = Math.sqrt(Math.max(Mic.ambient, 1e-5) * Math.max(Mic.speech, 1e-5));
        Mic.status = Mic.speech > 3 * Mic.ambient ? "working" : "weak: speech was not much louder than the room";
        S.meta.microphone = { status: Mic.status, room_level: Number(Mic.ambient.toPrecision(3)), speech_level: Number(Mic.speech.toPrecision(3)), cut: Number(Mic.threshold.toPrecision(3)) };
        return page({ id: "microphone ok", lines: TX.micOk });
      });
    }).catch(function (e) { if (e === ABORT) throw e; Mic.status = "not available: " + (e && e.name ? e.name : e); S.meta.microphone = { status: Mic.status }; return page({ id: "microphone missing", lines: TX.micNone }); });
  }

  /* ---------- made-up answers, for looking at the study and for testing it ---------- */
  function coin(p) { return Math.random() < p; }
  function autoFlashKey(truthIsLeft, flashMs) { var pc = 0.5 + 0.45 * (1 - Math.exp(-flashMs / 150)); return coin(pc) === truthIsLeft ? TX.keys.left : TX.keys.right; }
  function autoKeyFor(truthIsLeft, pc) { return coin(pc) === truthIsLeft ? TX.keys.left : TX.keys.right; }

  /* ---------- one flash trial ---------- */
  /* t: { kind, dir, p1, p2, k1, k2, turn, L, stream }.  o: { phase, run, dual, trial, frames, question: "flash"|"klass", shown: show the answer afterwards } */
  function flashTrial(t, o) {
    var L = pool[t.L], T = CFG.timing, flashMs = o.frames * frameMs, klass = o.question === "klass", labels = klass ? TX.labels.klass : TX.labels.flash, tStart = performance.now(), tPrompt = 0, answer;
    stim(bctx(0), L, t.p1, t.k1, bufSize / 2, bufSize / 2, px, "core"); mask(bctx(1), bufSize / 2, bufSize / 2);
    stim(bctx(2), L, t.p2, t.k2, bufSize / 2, bufSize / 2, px, "core"); mask(bctx(3), bufSize / 2, bufSize / 2);
    var truthLeft, truth;
    if (klass) { var mp = D.MEMBER_PLACE[S.meta.rule], sameClass = (t.p1 === mp) === (t.p2 === mp); truthLeft = sameClass; truth = sameClass ? labels.left : labels.right; }
    else { truthLeft = t.kind === "same"; truth = truthLeft ? "same" : "different"; }
    var note = o.dual === "speak" ? "keep saying “ba”" : o.dual === "tap" ? "keep tapping" : "";
    var steps = [{ paint: function () { Draw.clear(ctx, W, H); }, ms: ms(T.itiMs) }, { paint: function () { Draw.clear(ctx, W, H); Draw.dot(ctx, cx, cy); }, ms: ms(T.dotMs) },
      { paint: function () { blit(0); }, ms: O.fast ? frameMs : flashMs }, { paint: function () { blit(1); }, ms: ms(T.maskMs) }, { paint: function () { blit(2); }, ms: O.fast ? frameMs : flashMs }, { paint: function () { blit(3); }, ms: ms(T.maskMs) }];
    return frames(steps, function (tt) {
      legend(labels, note); tPrompt = tt;
      answer = waitKey([TX.keys.left, TX.keys.right], { autoKey: function () { return klass ? autoKeyFor(truthLeft, 0.62) : autoFlashKey(truthLeft, flashMs); } });
    }).then(function (seq) {
      return answer.then(function (a) {
        var left = a.key === TX.keys.left, response = klass ? (left ? labels.left : labels.right) : (left ? "same" : "different"), correct = left === truthLeft, on = seq.onset;
        var row = { phase: o.phase, run: o.run || "", dual: o.dual || "none", trial: o.trial, question: klass ? "same class or not" : "same or different", kind: t.kind, dir: t.dir || "", place1: t.p1, place2: t.p2, turn1: t.k1, turn2: t.k2, turn: t.turn,
          molecule: L.n, layout: L.i, version1: D.VERSIONS[t.p1 - 1], version2: D.VERSIONS[t.p2 - 1], stream: t.stream || "", flash_frames: o.frames, flash_ms: r1(flashMs),
          dot_ms: r1(on[2] - on[1]), first_ms: r1(on[3] - on[2]), mask1_ms: r1(on[4] - on[3]), second_ms: r1(on[5] - on[4]), mask2_ms: r1(seq.end - on[5]), dropped_frames: seq.drops,
          truth: truth, response: response, key: a.key, correct: correct ? 1 : 0, rt_ms: Math.round(a.time - tPrompt), answer_shown: o.shown ? 1 : 0, px_per_bond: px, t_start: Math.round(tStart) };
        var m = Mic.stats(tStart, a.time); for (var k in m) row[k] = m[k];
        addRow(row);
        Draw.clear(ctx, W, H);
        return o.shown ? showAnswer(t, L, correct, truth).then(function () { return row; }) : row;
      });
    });
  }
  /* After a practice trial: both drawings side by side, with the right answer. */
  function showAnswer(t, L, correct, truth) {
    var small = Math.min(px, (W / 4 - 12) / (RMAX + 0.3), (H / 2 - 110) / (RMAX + 0.3)), t0 = performance.now();
    Draw.clear(ctx, W, H);
    stim(ctx, L, t.p1, t.k1, cx - W / 4, cy + 10, small, "core"); stim(ctx, L, t.p2, t.k2, cx + W / 4, cy + 10, small, "core");
    Draw.text(ctx, (correct ? TX.practiceRight : TX.practiceWrong) + "  " + (truth === "same" ? TX.practiceSame : TX.practiceDifferent), cx, 44, { color: "#000000", size: Math.min(24, W / 34), weight: "600" });
    Draw.text(ctx, "first drawing", cx - W / 4, 84, { size: 16 }); Draw.text(ctx, "second drawing", cx + W / 4, 84, { size: 16 });
    return sleep(ms(700)).then(function () {
      if (useButtons) { bar.hidden = true; showGoBar(); } else Draw.text(ctx, TX.go, cx, H - 28);
      return waitKey(["space"], { autoKey: function () { return "space"; } });
    }).then(function () { hideGoBar(); if (useButtons) bar.hidden = false; logEvent("answer looked at", { ms: Math.round(performance.now() - t0) }); Draw.clear(ctx, W, H); });
  }
  var goBar = null;
  function showGoBar() { if (!goBar) { goBar = document.createElement("div"); goBar.id = "tos-gobar"; goBar.innerHTML = '<button type="button">' + TX.goButton + "</button>"; document.body.appendChild(goBar); goBar.firstChild.addEventListener("pointerdown", function (e) { e.preventDefault(); press("space", e.timeStamp); }); } goBar.hidden = false; }
  function hideGoBar() { if (goBar) goBar.hidden = true; }

  /* ---------- phases built from flash trials ---------- */
  function each(list, fn) { return list.reduce(function (p, item, i) { return p.then(function () { return fn(item, i); }); }, Promise.resolve()); }
  function flashInstructions(o) {
    return page({ id: "three places", lines: TX.threePlaces, picture: threePlacesPicture, minMs: 1500 }).then(function () { return page({ id: "flash task", lines: TX.flashHow({ easier: O.scheme === "easier", knowsMembers: o.knowsMembers }), minMs: 1500 }); });
  }
  function slowTrials(phase, list, lengthMs, intro) {
    var n = Math.max(1, Math.round(lengthMs / frameMs));
    return page({ id: phase + " intro", lines: intro }).then(function () { fit(); trialMode(TX.labels.flash); return each(list, function (t, i) { return flashTrial(t, { phase: phase, trial: i + 1, frames: n, question: "flash", shown: true }); }); });
  }
  function staircasePhase(list) {
    var stairs = {}, T = CFG.timing;
    return page({ id: "staircase intro", lines: TX.staircaseIntro(list.length) }).then(function () {
      fit(); trialMode(TX.labels.flash);
      return each(list, function (t, i) {
        var key = t.stream || "all"; stairs[key] = stairs[key] || new D.Staircase({ frameMs: frameMs, startMs: T.stairStartMs, maxMs: T.stairMaxMs });
        return flashTrial(t, { phase: "staircase", trial: i + 1, frames: stairs[key].frames(), question: "flash" }).then(function (row) { stairs[key].update(!!row.correct); row.stair_ms_next = r1(stairs[key].frames() * frameMs); });
      });
    }).then(function () {
      var detail = {}, sum = 0, n = 0, all = true;
      Object.keys(stairs).forEach(function (k) { var r = stairs[k].result(); detail[k] = { flash_ms: r1(r.flashMs), turnarounds: r.turnarounds, settled: r.settled, trials: r.trials }; sum += r.flashMs; n++; if (!r.settled) all = false; });
      var mean = n ? sum / n : T.demoFlashMs, used = all ? mean : Math.max(50, Math.min(400, mean)), f = Math.max(1, Math.round(used / frameMs));
      S.flash = { frames: f, ms: r1(f * frameMs), settled: all, staircases: detail, how: n > 1 ? "the average of the two staircases" : "the average of the last four turnarounds" };
      logEvent("flash length set", S.flash);
    });
  }
  function demoFlash() { var f = Math.max(1, Math.round(CFG.timing.demoFlashMs / frameMs)); S.flash = { frames: f, ms: r1(f * frameMs), settled: null, how: "no staircase was run (looking at a later step)" }; }
  function dualPage(kind, k, n) {
    return page({ id: "run " + k + " " + kind, title: (kind === "speak" ? TX.speakTitle : TX.tapTitle) + " (run " + k + " of " + n + ")", lines: kind === "speak" ? TX.speak : TX.tap, pulse: true, minMs: 2000 });
  }
  /* runs: [{ run, dual, trials }].  o: { question, intro } */
  function flashPhase(phase, runs, o) {
    var total = runs.reduce(function (s, r) { return s + r.trials.length; }, 0), labels = o.question === "klass" ? TX.labels.klass : TX.labels.flash, count = 0;
    return page({ id: phase + " intro", lines: o.intro || TX.flashIntro(total, runs.length, { dual: O.dual }) }).then(function () {
      return each(runs, function (r, ri) {
        var before = r.dual !== "none" ? dualPage(r.dual, ri + 1, runs.length) : Promise.resolve();
        return before.then(function () {
          fit(); trialMode(labels);
          return each(r.trials, function (t) { return flashTrial(t, { phase: phase, run: r.run, dual: r.dual, trial: ++count, frames: S.flash.frames, question: o.question || "flash" }); });
        }).then(function () { return page({ id: phase + " run " + (ri + 1) + " done", lines: TX.runDone(ri + 1, runs.length, r.dual) }); });
      });
    });
  }

  /* ---------- learning: boards of 12 molecules, as in GOHR ---------- */
  /* A piece is dragged into the left or the right tube (or clicked, then F or J). The move is accepted or rejected; a rejected piece goes back on the board.
     Accepted pieces stay in view in their tube. The pieces can be taken in any order.
     What the right tube means: for learners "member"; for Control "fits this board's rule" (plan v2) or "the O end is on the right" (plan v1). */
  function boardKind() { return S.meta.group !== "control" ? "member" : O.controlVersion === "v1" ? "side" : "yesno"; }
  function boardPhase(boards) {
    var kind = boardKind(), n = boards.length, mv = D.MEMBER_PLACE[S.meta.rule], members = O.makeup === "66" ? 6 : 4, intro, st = { move: 0, before: 0 };
    if (kind === "yesno") intro = TX.boardControlV2(n);
    else if (kind === "side") intro = TX.boardControlV1(n);
    else if (S.meta.group === "nohint") intro = TX.boardOnlineNoHint(n, members);
    else if (S.meta.group === "hint") intro = TX.boardOnlineHint(n, members);
    else intro = TX.boardMember(n, members).concat(S.meta.group === "shown" ? TX.boardShownExtra : []);
    var first = S.meta.group === "hint" ? page({ id: "three versions", lines: TX.threePlaces, picture: threePlacesPicture, minMs: 1500 }) : Promise.resolve();
    return first.then(function () { return page({ id: "learning intro", lines: intro, minMs: 1500 }); }).then(function () {
      return each(boards, function (B, bi) {
        var target = kind === "yesno" ? S.plan.controlTargets[bi % S.plan.controlTargets.length] : 0;
        var pre = kind === "yesno" ? page({ id: "control board " + (bi + 1), title: TX.controlBoardTitle(bi + 1, n), big: TX.controlBlock[O.told][target], minMs: 1500 }) : Promise.resolve();
        return pre.then(function () { return oneBoard(B, bi, n, kind, mv, target, st); }).then(function () { return page({ id: "board " + (bi + 1) + " done", lines: TX.boardDone(bi + 1, n) }); });
      });
    });
  }
  function oneBoard(B, bi, nBoards, kind, mv, target, st) {
    return new Promise(function (resolve, reject) {
      if (S.abort) { reject(ABORT); return; }
      fit(); hideUi(); bar.hidden = true; document.body.classList.remove("tos-trial");
      var labels = TX.tube[kind], T = CFG.timing, nP = B.pieces.length, top = 58, foot = 44, gap = 14, tubeW = Math.max(110, Math.round(W * 0.2));
      var bw = W - 2 * tubeW - 4 * gap, bh = H - top - foot, cols = bw / bh > 1.6 ? 3 : 2, rows = Math.ceil(12 / cols), cw = Math.floor(bw / cols), ch = Math.floor(bh / rows), x0 = tubeW + 2 * gap, y0 = top;
      var tubes = { left: { x: gap, y: top, w: tubeW, h: rows * ch }, right: { x: W - gap - tubeW, y: top, w: tubeW, h: rows * ch } };
      var unit = Math.min(CFG.boardPx, (cw - 14) / 11.5, (ch - 10) / 5.2), slots = Math.max(6, 12 - (O.makeup === "66" ? 6 : 4)), slotW = tubeW - 10, slotH = (rows * ch - 36) / slots;
      var pieces = B.pieces.map(function (t) {
        var M = pool[t.L], box = Draw.molBox(M, t.p, t.k), size = Math.min(unit, (cw - 14) / box.w, (ch - 10) / box.h), img = document.createElement("canvas"), truthRight;
        img.width = Math.round(cw * dpr); img.height = Math.round(ch * dpr); var c = img.getContext("2d"); c.setTransform(dpr, 0, 0, dpr, 0, 0); stim(c, M, t.p, t.k, cw / 2, ch / 2, size, "drawing");
        if (kind === "member") truthRight = t.p === mv; else if (kind === "yesno") truthRight = t.p === target; else truthRight = D.groupOffset(M, t.p, t.k) > 0;
        return { t: t, M: M, box: box, img: img, small: null, size: size, truthRight: truthRight, hx: x0 + (t.cell % cols) * cw, hy: y0 + Math.floor(t.cell / cols) * ch, tube: null, slot: 0, tries: 0 };
      });
      var drag = null, picked = null, word = null, done = false, tBoard = performance.now(), tLast = tBoard, onBoard = nP, placed = { left: 0, right: 0 }, autoTimer = null, lockUntil = 0;
      S.meta.board_px_per_bond = r1(unit); if (unit < 14 && bi === 0) logEvent("boards drawn small: the window is small for 12 molecules", { px_per_bond: r1(unit), window: [W, H] });
      function tubeAt(x) { return x < tubes.left.x + tubes.left.w + gap ? "left" : x > tubes.right.x - gap ? "right" : null; }
      function pieceAt(x, y) { for (var i = pieces.length - 1; i >= 0; i--) { var p = pieces[i]; if (!p.tube && x >= p.hx && x < p.hx + cw && y >= p.hy && y < p.hy + ch) return p; } return null; }
      function paint() {
        Draw.clear(ctx, W, H);
        Draw.text(ctx, TX.boardTop(bi + 1, nBoards), cx, 20, { size: 17, color: "#777777" });
        if (kind === "yesno") Draw.text(ctx, TX.controlBlock[O.told][target], cx, 43, { size: Math.max(11, Math.min(16, W / 90)), color: "#333333" });
        Draw.text(ctx, unit < 14 ? TX.boardSmall : TX.boardKeys, cx, H - 16, { size: Math.max(10, Math.min(15, W / 60)), color: "#888888" });
        ["left", "right"].forEach(function (side) {
          var t = tubes[side], hot = (drag && drag.moved && tubeAt(drag.x) === side) || (word && word.side === side);
          ctx.save(); ctx.lineWidth = hot ? 3 : 1.5; ctx.strokeStyle = word && word.side === side ? word.color : hot ? "#333333" : "#999999"; ctx.fillStyle = "#fafafa";
          ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(t.x, t.y, t.w, t.h, 12); else ctx.rect(t.x, t.y, t.w, t.h); ctx.fill(); ctx.stroke(); ctx.restore();
          Draw.text(ctx, labels[side], t.x + t.w / 2, t.y + 17, { size: Math.max(11, Math.min(16, t.w / 11)), color: "#444444", weight: "600" });
          if (word && word.side === side) Draw.text(ctx, word.text, t.x + t.w / 2, t.y + t.h + 14, { size: 20, color: word.color, weight: "700" });
        });
        pieces.forEach(function (p) {
          if (p.tube) ctx.drawImage(p.small, tubes[p.tube].x + 5, tubes[p.tube].y + 31 + p.slot * slotH, slotW, slotH);
          else if (!drag || drag.p !== p) { if (picked === p) { ctx.save(); ctx.strokeStyle = "#1436e8"; ctx.lineWidth = 2; ctx.strokeRect(p.hx + 3, p.hy + 3, cw - 6, ch - 6); ctx.restore(); } ctx.drawImage(p.img, p.hx, p.hy, cw, ch); }
        });
        if (drag) { ctx.save(); ctx.globalAlpha = 0.9; ctx.drawImage(drag.p.img, drag.x - drag.dx, drag.y - drag.dy, cw, ch); ctx.restore(); }
      }
      function move(p, side, how, time) {
        if (done || p.tube) return;
        var right = side === "right", okay = right === p.truthRight, now = time || performance.now();
        p.tries++; st.move++;
        addRow({ phase: "learning", board: bi + 1, trial: st.move, move_on_board: st.move - st.before, question: kind === "member" ? "member or not" : kind === "yesno" ? "does it fit this board's rule" : "which side is the O end on",
          target_version: target ? D.VERSIONS[target - 1] : "", molecule: p.M.n, layout: p.M.i, place1: p.t.p, version1: D.VERSIONS[p.t.p - 1], turn1: p.t.k, board_cell: p.t.cell + 1, try_number: p.tries, member: kind === "member" ? (p.truthRight ? 1 : 0) : "",
          o_end_offset: kind === "side" ? Math.round(D.groupOffset(p.M, p.t.p, p.t.k) * 100) / 100 : "", truth: p.truthRight ? labels.right : labels.left, response: right ? labels.right : labels.left, how: how, correct: okay ? 1 : 0, accepted: okay ? 1 : 0,
          rt_ms: Math.round(now - tLast), left_on_board: onBoard - (okay ? 1 : 0), piece_px_per_bond: r1(p.size), px_per_bond: r1(unit), t_start: Math.round(tLast) });
        tLast = now; picked = null;
        if (okay) {       // into the tube: drawn again to fit its slot, never larger than on the board
          p.tube = side; p.slot = placed[side]++; onBoard--; p.small = document.createElement("canvas"); p.small.width = Math.round(slotW * dpr); p.small.height = Math.round(slotH * dpr);
          var sc = p.small.getContext("2d"); sc.setTransform(dpr, 0, 0, dpr, 0, 0); stim(sc, p.M, p.t.p, p.t.k, slotW / 2, slotH / 2, Math.min(p.size, (slotW - 10) / p.box.w, (slotH - 6) / p.box.h), "drawing");
        }
        var mine = word = { side: side, text: okay ? TX.accepted : TX.rejected, color: okay ? "#0a6b2d" : "#a4161a" }; lockUntil = performance.now() + ms(250);
        setTimeout(function () { if (word === mine) { word = null; if (!done) paint(); } }, ms(T.feedbackMs));
        paint();
        if (!onBoard) { done = true; setTimeout(finish, ms(T.feedbackMs)); }
      }
      function at(e) { var r = stage.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
      function down(e) {
        if (done || performance.now() < lockUntil) return;
        var q = at(e), p = pieceAt(q.x, q.y);
        if (!p) {       // a click on a tube sends the picked piece there (handy on a touch screen); a click anywhere else lets go of it
          var to = picked ? tubeAt(q.x) : null; if (to) move(picked, to, "click and click", 0); else if (picked) { picked = null; paint(); }
          return;
        }
        e.preventDefault(); drag = { p: p, x: q.x, y: q.y, dx: q.x - p.hx, dy: q.y - p.hy, sx: q.x, sy: q.y, moved: false }; try { stage.setPointerCapture(e.pointerId); } catch (err) {} paint();
      }
      function drift(e) { if (!drag) return; var q = at(e); drag.x = q.x; drag.y = q.y; if (Math.hypot(q.x - drag.sx, q.y - drag.sy) > 6) drag.moved = true; paint(); }
      function up(e) {
        if (!drag) return; var d = drag, side = d.moved ? tubeAt(d.x) : null; drag = null;
        if (side) move(d.p, side, "drag", e.timeStamp && Math.abs(e.timeStamp - performance.now()) < 5000 ? e.timeStamp : 0); else { if (!d.moved) picked = picked === d.p ? null : d.p; paint(); }
      }
      function key(a) { arm(); if (picked && performance.now() >= lockUntil) move(picked, a.key === TX.keys.right ? "right" : "left", "click and key", a.time); }
      function arm() { if (!done) waiting = { keys: [TX.keys.left, TX.keys.right], resolve: key, reject: stop }; }
      function again() { if (!done) setTimeout(paint, 0); }       // the window changed size: the page was wiped, so draw the board again
      function clean() { done = true; waiting = null; clearTimeout(autoTimer); window.removeEventListener("resize", again); stage.removeEventListener("pointerdown", down); stage.removeEventListener("pointermove", drift); stage.removeEventListener("pointerup", up); stage.removeEventListener("pointercancel", up); }
      function stop(err) { clean(); reject(err); }
      function finish() { clean(); logEvent("board done", { board: bi + 1, ms: Math.round(performance.now() - tBoard), moves: st.move - st.before }); Draw.clear(ctx, W, H); resolve(); }
      function autoMove() {
        if (done) return;
        var rest = pieces.filter(function (p) { return !p.tube; }), p = rest[Math.floor(Math.random() * rest.length)];
        var pc = p.tries ? 0.97 : (S.meta.group === "told" || S.meta.group === "control") ? 0.93 : Math.min(0.93, 0.5 + 0.43 * st.move / 40);
        move(p, coin(pc) === p.truthRight ? "right" : "left", "made up", 0);
        if (!done) autoTimer = setTimeout(autoMove, autoDelay() + ms(260));
      }
      st.before = st.move;
      window.addEventListener("resize", again); stage.addEventListener("pointerdown", down); stage.addEventListener("pointermove", drift); stage.addEventListener("pointerup", up); stage.addEventListener("pointercancel", up);
      arm(); paint();
      if (O.auto) autoTimer = setTimeout(autoMove, autoDelay());
    });
  }

  /* ---------- the two sorting tests ---------- */
  function glancePhase(list) {
    var labels = TX.labels.member, mp = D.MEMBER_PLACE[S.meta.rule], T = CFG.timing, flashMs = S.flash.frames * frameMs;
    return page({ id: "glance intro", lines: TX.glance(list.length), minMs: 1500 }).then(function () {
      fit(); trialMode(labels);
      return each(list, function (t, i) {
        var L = pool[t.L], member = t.p === mp, tPrompt = 0, tStart = performance.now(), answer;
        stim(bctx(0), L, t.p, t.k, bufSize / 2, bufSize / 2, px, "core"); mask(bctx(1), bufSize / 2, bufSize / 2);
        return frames([{ paint: function () { Draw.clear(ctx, W, H); }, ms: ms(T.itiMs) }, { paint: function () { Draw.clear(ctx, W, H); Draw.dot(ctx, cx, cy); }, ms: ms(T.dotMs) }, { paint: function () { blit(0); }, ms: O.fast ? frameMs : flashMs }, { paint: function () { blit(1); }, ms: ms(T.maskMs) }],
          function (tt) { legend(labels, ""); tPrompt = tt; answer = waitKey([TX.keys.left, TX.keys.right], { autoKey: function () { return autoKeyFor(!member, 0.8); } }); }).then(function (seq) {
          return answer.then(function (a) {
            var right = a.key === TX.keys.right;
            addRow({ phase: "glance", trial: i + 1, question: "member or not", molecule: L.n, layout: L.i, place1: t.p, version1: D.VERSIONS[t.p - 1], turn1: t.k, member: member ? 1 : 0, truth: member ? labels.right : labels.left, response: right ? labels.right : labels.left, key: a.key,
              correct: right === member ? 1 : 0, rt_ms: Math.round(a.time - tPrompt), flash_frames: S.flash.frames, flash_ms: r1(flashMs), dot_ms: r1(seq.onset[2] - seq.onset[1]), first_ms: r1(seq.onset[3] - seq.onset[2]), mask1_ms: r1(seq.end - seq.onset[3]), dropped_frames: seq.drops, px_per_bond: px, t_start: Math.round(tStart) });
            Draw.clear(ctx, W, H);
          });
        });
      });
    });
  }
  function setsPhase(list) {
    var labels = TX.labels.member, mp = D.MEMBER_PLACE[S.meta.rule], T = CFG.timing;
    return page({ id: "end drawings intro", lines: TX.sets(list.length), minMs: 1500 }).then(function () {
      fit(); trialMode(labels);
      return each(list, function (t, i) {
        var L = pool[t.L], member = t.p === mp, tOn = 0, tStart = performance.now(), answer;
        return frames([{ paint: function () { Draw.clear(ctx, W, H); }, ms: ms(T.itiMs) }], function (tt) {
          legend(labels, ""); stim(ctx, L, t.p, t.k, cx, cy, px, CFG.learningCentre); tOn = tt;
          answer = waitKey([TX.keys.left, TX.keys.right], { autoKey: function () { return autoKeyFor(!member, 0.92); } });
        }).then(function () { return answer; }).then(function (a) {
          var right = a.key === TX.keys.right;
          addRow({ phase: "sets", trial: i + 1, set: t.set, question: "member or not", molecule: L.n, layout: L.i, place1: t.p, version1: D.VERSIONS[t.p - 1], turn1: t.k, member: member ? 1 : 0, truth: member ? labels.right : labels.left, response: right ? labels.right : labels.left, key: a.key,
            correct: right === member ? 1 : 0, rt_ms: Math.round(a.time - tOn), centre: CFG.learningCentre, px_per_bond: px, t_start: Math.round(tStart) });
          Draw.clear(ctx, W, H);
        });
      });
    });
  }

  /* ---------- who gets which version ---------- */
  function counter(what) { return [CFG.studyKey, O.part, CFG.station, what].join(":"); }
  function cellsFor(part) { return (CFG.cells && CFG.cells[part]) || D.CELLS[part]; }
  function planOptions(cell, orderIndex) {
    return { part: O.part, participant: S.meta.participant + ":" + S.meta.session, cell: cell, parity: S.meta.parity, orderIndex: orderIndex || 0, studySeed: CFG.studySeed, speed: O.speed, dual: O.dual, scheme: O.scheme, controlVersion: O.controlVersion, makeup: O.makeup, boards: CFG.boards[O.part] };
  }
  function setCell(a) {
    var c = D.parseCell(a.cell);
    S.meta.cell = a.cell; S.meta.group = c.group; S.meta.rule = c.rule; S.meta.assignment = { by: a.by, number: a.n || null, block_order: a.orderIndex };
    if (a.parity != null) S.meta.parity = a.parity;
    S.plan = D.planMol(pool, planOptions(a.cell, a.orderIndex));
    S.rows.forEach(function (r) { r.cell = a.cell; r.group = c.group; r.rule = c.rule; r.parity = S.meta.parity; });
    logEvent("version given", { cell: a.cell, by: a.by, number: a.n || null });
  }
  function randomOf(list) { return list[Math.floor(sessRnd() * list.length)]; }
  /* Online pilot and lab pilot: the version is dealt at the start. */
  function assignAtStart() {
    if (O.cell !== "auto") { S.meta.parity = sessRnd() < 0.5 ? 0 : 1; setCell({ cell: O.cell, by: "chosen on the set-up page or in the link", orderIndex: 0 }); return Promise.resolve(); }
    return (S.meta.demo && !O.counts ? Promise.resolve(null) : Save.nextNumber(counter("started"))).then(function (n) {
      if (n) { var a = D.assign(O.part, n, CFG.studySeed + ":" + CFG.station, null, cellsFor(O.part)); a.by = "count"; setCell(a); }
      else { S.meta.parity = sessRnd() < 0.5 ? 0 : 1; setCell({ cell: randomOf(cellsFor(O.part)), by: "at random (no count available)", orderIndex: 0 }); }
    });
  }
  /* Main study: every other person who starts gets the other turn table and run order; the version is dealt after flash test 1. */
  function parityAtStart() {
    var pid = S.meta.participant;
    if (/^\d+$/.test(pid)) { S.meta.parity = Number(pid) % 2; S.meta.parity_by = "participant number"; return Promise.resolve(); }
    return (S.meta.demo && !O.counts ? Promise.resolve(null) : Save.nextNumber(counter("started"))).then(function (n) {
      if (n) { S.meta.parity = n % 2; S.meta.parity_by = "count"; } else { S.meta.parity = sessRnd() < 0.5 ? 0 : 1; S.meta.parity_by = "at random"; }
    });
  }
  function assignMain() {
    if (S.meta.cell) return Promise.resolve();
    if (O.cell !== "auto") { setCell({ cell: O.cell, by: "chosen on the set-up page or in the link", orderIndex: Math.floor(sessRnd() * 6) }); return Promise.resolve(); }
    return (S.meta.demo && !O.counts ? Promise.resolve(null) : Save.nextNumber(counter("assigned:" + S.meta.parity))).then(function (n) {
      if (n) { var a = D.assign("main", n, CFG.studySeed + ":" + CFG.station, S.meta.parity, cellsFor("main")); a.by = "count"; setCell(a); }
      else setCell({ cell: randomOf(cellsFor("main")), by: "at random (no count available)", orderIndex: Math.floor(sessRnd() * 6) });
    });
  }

  /* ---------- the parts ---------- */
  function welcome() {
    var online = O.part === "online", chem = CFG.chemistry[O.part];
    return page({ noSpace: true, id: "consent", title: TX.consentTitle, lines: TX.consent(TX.minutes[O.part]), button: TX.consentButton, minMs: 800, onClick: function () { if (O.fullscreen && document.documentElement.requestFullscreen) { try { var p = document.documentElement.requestFullscreen(); if (p && p.catch) p.catch(function () {}); } catch (e) {} } } }).then(function () {
      if (chem === "off") return null;
      return choose(TX.chemistryQuestion, [TX.chemistryNo, TX.chemistryYes], 0).then(function (i) {
        S.meta.organic_chemistry = i === 1 ? "yes" : "no"; logEvent("organic chemistry", { answer: S.meta.organic_chemistry });
        if (i === 1 && chem === "stop") { S.stop = "has taken organic chemistry"; S.stopLines = TX.chemistryStop; }
      });
    }).then(function () { if (S.stop) return null; fit(); return page({ id: "fingers", lines: (online ? TX.fingersOnline : TX.fingers).concat(useButtons ? [TX.touchNote] : []) }); });
  }
  function ruleScreen(intro, rule, after) { return page({ id: "rule " + rule, lines: intro, big: TX.rule[O.told][rule], after: after || [], minMs: CFG.timing.minReadMs }); }
  function groupIntro() {
    var g = S.meta.group;
    if (g === "told") return ruleScreen(TX.toldIntro, S.meta.rule, TX.flashAgain);
    if (g === "shown") return page({ id: O.hint ? "hint" : "no hint", lines: TX.shownIntro, big: O.hint ? TX.hint : "", after: TX.flashAgain, minMs: CFG.timing.minReadMs });
    return page({ id: "control keys", lines: TX.controlIntro[O.controlVersion].concat(TX.flashAgain), minMs: 2500 });
  }
  function knowsMembers() { return S.meta.group === "told" || S.meta.group === "shown"; }
  function buildSteps() {
    var P = function () { return S.plan; }, T = CFG.timing;
    if (O.part === "online") return [
      { id: "welcome", run: welcome },
      { id: "learning", run: function () { return boardPhase(P().learning); } },
      { id: "sets", run: function () { return setsPhase(P().sets); } },
      { id: "questions", run: function () { return ask(TX.qMemberOnline); } }];
    if (O.part === "labpilot") return [
      { id: "welcome", run: welcome },
      { id: "practice", run: function () { return flashInstructions({ knowsMembers: false }).then(function () { return slowTrials("practice", P().practice, T.practiceMs, TX.practiceIntro(P().practice.length)); }); } },
      { id: "staircase", run: function () { return staircasePhase(P().staircase); }, skip: demoFlash },
      { id: "block1", run: function () { return micSetup().then(function () { return flashPhase("block1", P().block1, {}); }).then(function () { return ask(TX.qKept); }); } },
      { id: "learning", run: function () { return ruleScreen(TX.toldIntro, S.meta.rule).then(function () { return boardPhase(P().learning); }); } },
      { id: "block2", run: function () { return micSetup().then(function () { return page({ id: "flash again", lines: TX.flashHow({ easier: O.scheme === "easier", knowsMembers: true }) }); }).then(function () { return flashPhase("block2", P().block2, {}); }).then(function () { return ask(TX.qKept); }); } },
      { id: "class", run: function () { var runs = P().classBlock, n = runs.reduce(function (s, r) { return s + r.trials.length; }, 0); return micSetup().then(function () { return flashPhase("class", runs, { question: "klass", intro: TX.klass(n, runs.length, { dual: O.dual }) }); }); } }];
    return [
      { id: "welcome", run: welcome },
      { id: "practice", run: function () { return flashInstructions({ knowsMembers: false }).then(function () { return slowTrials("practice", P().practice, T.practiceMs, TX.practiceIntro(P().practice.length)); }); } },
      { id: "staircase", run: function () { return staircasePhase(P().staircase).then(function () { if (!S.flash.settled && CFG.stopIfNotSettled.main && !S.meta.demo) { S.stop = "flash length did not settle"; S.stopLines = TX.notSettled; } }); }, skip: demoFlash },
      { id: "flash1", run: function () { return micSetup().then(function () { return flashPhase("flash1", P().flash1, {}); }); } },
      { id: "assign", hidden: true, run: assignMain, skip: assignMain },
      { id: "groupIntro", run: groupIntro },
      { id: "flash2", run: function () { return micSetup().then(function () { return slowTrials("reminder2", P().reminders2, T.reminderMs, TX.flashHow({ easier: O.scheme === "easier", knowsMembers: knowsMembers() }).concat(TX.reminderIntro(P().reminders2.length))); }).then(function () { return flashPhase("flash2", P().flash2, {}); }); } },
      { id: "learning", run: function () { return boardPhase(P().learning); } },
      { id: "flash3", run: function () { return micSetup().then(function () { return slowTrials("reminder3", P().reminders3, T.reminderMs, TX.flashHow({ easier: O.scheme === "easier", knowsMembers: knowsMembers() }).concat(TX.reminderIntro(P().reminders3.length))); }).then(function () { return flashPhase("flash3", P().flash3, {}); }); } },
      { id: "glance", run: function () { return (S.meta.group === "control" ? ruleScreen(TX.controlRuleIntro, S.meta.rule) : Promise.resolve()).then(function () { return glancePhase(P().glance); }); } },
      { id: "sets", run: function () { return setsPhase(P().sets); } },
      { id: "questions", run: function () { return ask(TX.qMember).then(function () { return ask(TX.qKept); }); } }];
  }

  /* ---------- a short account of the session for the experimenter ---------- */
  function share(rows, f) { return rows.length ? Math.round(1000 * rows.filter(f).length / rows.length) / 1000 : null; }
  function roundAll(o) { if (o && typeof o === "object") { for (var k in o) o[k] = typeof o[k] === "number" ? Math.round(o[k] * 1000) / 1000 : roundAll(o[k]); } return o; }
  function summarize() {
    var by = {}, sum = { note: "A quick look for the experimenter. The analysis itself should be done from the trial file." };
    S.rows.forEach(function (r) { (by[r.phase] = by[r.phase] || []).push(r); });
    sum.flash_length = S.flash || null;
    ["flash1", "flash2", "flash3", "block1", "block2"].forEach(function (p) { if (by[p]) sum[p] = roundAll(D.scoreFlash(by[p])); });
    if (by.learning) {
      var lr = by.learning, firsts = lr.filter(function (r) { return r.try_number === 1; });
      sum.learning = { boards: lr[lr.length - 1].board, moves: lr.length, share_accepted: share(lr, function (r) { return r.correct; }), right_at_the_first_try: share(firsts, function (r) { return r.correct; }),
        first_12_accepted_in_a_row_start_at_move: lr[0].question === "member or not" ? D.learnedAt(lr) : null };
    }
    if (by.glance) sum.sorting_at_a_glance = { trials: by.glance.length, share_right: share(by.glance, function (r) { return r.correct; }) };
    if (by.sets) sum.end_drawings = D.scoreSets(by.sets);
    if (by["class"]) { var sp = by["class"].filter(function (r) { return r.dual === "speak"; }), tp = by["class"].filter(function (r) { return r.dual === "tap"; });
      sum.same_class = { share_right: share(by["class"], function (r) { return r.correct; }), speaking: share(sp, function (r) { return r.correct; }), tapping: share(tp, function (r) { return r.correct; }) }; }
    sum.trials_with_dropped_frames = S.rows.filter(function (r) { return r.dropped_frames > 0; }).length;
    sum.trials = S.rows.filter(function (r) { return r.phase !== "question" && r.phase !== "session"; }).length;
    return sum;
  }

  /* ---------- running one session ---------- */
  function sessionId() { var d = new Date(), p = function (n) { return (n < 10 ? "0" : "") + n; }; return d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + "-" + p(d.getHours()) + p(d.getMinutes()) + p(d.getSeconds()) + "-" + Math.random().toString(36).slice(2, 6); }
  function cleanId(s) { return String(s || "").trim().replace(/[^A-Za-z0-9_-]/g, "_").slice(0, 64); }
  /* opts: { part, participant, cell, controlVersion, dual, scheme, speed, auto, fast, px, startAt, fullscreen } */
  App.run = function (opts) {
    buildDom();
    O = { told: opts.told === "drawing" || opts.told === "chemist" ? opts.told : CFG.told, hint: opts.hint != null ? !!opts.hint : !!CFG.hint, makeup: opts.makeup === "66" || opts.makeup === "444" ? opts.makeup : CFG.makeup,
      colours: opts.colours === "black" || opts.colours === "gohr" ? opts.colours : CFG.colours, part: PARTS[opts.part] ? opts.part : CFG.defaultPart, cell: opts.cell || "auto", controlVersion: opts.controlVersion || CFG.controlVersion, scheme: opts.scheme || CFG.scheme, speed: opts.speed || "full", auto: !!opts.auto, fast: !!opts.fast,
      px: opts.px || CFG.pxPerLine, startAt: opts.startAt || "", fullscreen: opts.fullscreen != null ? !!opts.fullscreen : CFG.fullscreen,
      counts: !!opts.counts };        // counts: a dry run that uses the real counts although it is a demo (link only: counts=1)
    O.dual = opts.dual != null ? !!opts.dual : !!CFG.dual[O.part]; if (O.part === "online") O.dual = false;
    if (O.cell !== "auto" && D.CELLS[O.part].indexOf(O.cell) < 0) O.cell = "auto";
    var pid = cleanId(opts.participant) || "p-" + Math.random().toString(36).slice(2, 8);
    S = { rows: [], events: [], summary: {}, meta: { study: CFG.studyKey, status: "PROPOSED, NOT ADOPTED", plan: D.PLAN, site: App.version, mode: CFG.mode, part: O.part, participant: pid, session: sessionId(), started: new Date().toISOString(), station: CFG.station,
      demo: !!(O.startAt || O.speed !== "full" || O.auto || O.fast || CFG.mode === "preview"), simulated: O.auto, options: O, seed: CFG.studySeed, browser: navigator.userAgent, screen: { w: screen.width, h: screen.height }, refresh_hz: hz, frame_ms: r1(frameMs), cell: "", group: "", rule: "", parity: 0 } };
    Save.sentRows = 0; Save.sentEvents = 0; Save.seq = 0; Save.failed = []; Save.chain = Promise.resolve();
    sessRnd = D.rng(CFG.studySeed + ":session:" + pid + ":" + S.meta.session); maskRnd = D.rng(CFG.studySeed + ":mask:" + pid + ":" + S.meta.session);
    fit();
    var steps, started = !O.startAt;
    return (O.part === "main" ? parityAtStart().then(function () { S.plan = D.planMol(pool, planOptions(null, 0)); }) : assignAtStart()).then(function () {
      steps = buildSteps();
      return each(steps, function (s) {
        if (S.stop) return null;
        if (!started && s.id === O.startAt) started = true;
        if (!started) return s.skip ? s.skip() : null;
        logEvent("step begins", { step: s.id });
        return Promise.resolve(s.run()).then(function () { logEvent("step ends", { step: s.id }); if (!s.hidden) Save.phase(S, s.id); });
      });
    }).catch(function (e) { if (e !== ABORT) { S.meta.error = String(e && e.stack ? e.stack : e); if (window.console) console.error(e); } }).then(function () { return finish(); });
  };
  function finish() {
    S.done = true; hideGoBar(); bar.hidden = true; document.body.classList.remove("tos-trial"); Mic.close();
    S.meta.ended = new Date().toISOString(); S.meta.minutes = Math.round((Date.parse(S.meta.ended) - Date.parse(S.meta.started)) / 600) / 100;
    S.meta.finished = !S.stop && !S.abort && !S.meta.error; if (S.stop) S.meta.stopped = S.stop;
    S.meta.flash_length = S.flash || null; S.summary = summarize();
    addRow({ phase: "session", session_json: JSON.stringify({ meta: S.meta, summary: S.summary }) });      // the last line of the trial file: everything about the session, so the file stands on its own
    showUi('<div class="tos-card"><p>' + TX.saving + "</p></div>");
    if (document.fullscreenElement && document.exitFullscreen) { try { document.exitFullscreen().catch(function () {}); } catch (e) {} }
    return Save.finish(S).then(function (res) {
      S.saved = res; endScreen(res);
      if (App.onFinish) App.onFinish(S);
      return S;
    });
  }
  function endScreen(res) {
    var lab = CFG.mode === "local", lines = S.meta.error ? ["Something went wrong and the session stopped. Please tell the researcher.", "<code>" + esc(S.meta.error.split("\n")[0]) + "</code>"] : S.abort ? [TX.stopped] : S.stopLines ? S.stopLines : ["<b>" + TX.endTitle + "</b>"];
    var h = '<div class="tos-card">' + lines.map(function (l) { return "<p>" + l + "</p>"; }).join("");
    if (CFG.mode !== "preview") h += '<p id="tos-save-msg">' + esc(res.message) + "</p>";
    if (lab) h += "<p>" + TX.tellExperimenter + "</p>"; else if (CFG.mode !== "preview" && res.ok) h += (CFG.completionCode ? "<p>Your completion code: <b>" + esc(CFG.completionCode) + "</b></p>" : "") + (CFG.completionUrl ? '<p><a class="tos-btn" href="' + esc(CFG.completionUrl) + '">Finish</a></p>' : "<p>" + TX.closeNow + "</p>");
    var canSave = CFG.mode === "local" || (CFG.mode === "cloudflare" && !res.ok);
    if (canSave) h += '<p class="tos-go"><button type="button" class="tos-btn tos-quiet" id="tos-save1">Save the trial file</button> <button type="button" class="tos-btn tos-quiet" id="tos-save2">Save the full file</button></p>';
    if (CFG.mode === "preview" || lab || S.meta.demo) {
      h += '<details class="tos-details"' + (CFG.mode === "preview" ? " open" : "") + "><summary>For the experimenter</summary><p class=\"tos-small\">" + (CFG.mode === "preview" ? "This is the preview copy. Nothing was saved or sent. Below is what the study would have saved." : "A quick look at this session.") +
        " Version: <b>" + esc(CELL_NAMES[S.meta.cell] || "not yet given") + "</b>. Trials: " + S.summary.trials + "." + (S.meta.simulated ? " <b>The answers were made up by the computer.</b>" : "") + '</p><pre class="tos-pre">' + esc(JSON.stringify(S.summary, null, 1)) + "</pre>" +
        '<p class="tos-small">First lines of the trial file (' + S.rows.length + ' lines in all):</p><pre class="tos-pre">' + esc(Save.toCsv(S.rows.slice(0, 6))) + "</pre></details>";
    }
    if (App.launcherAllowed() && CFG.mode !== "pavlovia") h += '<p class="tos-go"><button type="button" class="tos-btn tos-quiet" id="tos-back">Back to the set-up page</button></p>';
    h += "</div>"; showUi(h);
    var b1 = ui.querySelector("#tos-save1"), b2 = ui.querySelector("#tos-save2"), bb = ui.querySelector("#tos-back");
    if (b1) b1.onclick = function () { Save.download(Save.files.csvName, Save.files.csv, "text/csv"); };
    if (b2) b2.onclick = function () { Save.download(Save.files.jsonName, Save.files.json, "application/json"); };
    if (bb) bb.onclick = function () { App.launcher(); };
  }

  /* The Pavlovia wrapper calls this when its upload has finished. */
  App.saved = function (message) { var e = document.getElementById("tos-save-msg"); if (e) e.textContent = message; };

  /* ---------- the set-up page ---------- */
  function params() {
    var out = {}, add = function (str) { str.replace(/^[?#]/, "").split("&").forEach(function (kv) { if (!kv) return; var i = kv.indexOf("="); try { out[decodeURIComponent(i < 0 ? kv : kv.slice(0, i))] = i < 0 ? "1" : decodeURIComponent(kv.slice(i + 1).replace(/\+/g, " ")); } catch (e) {} }); };
    add(location.search || ""); add(location.hash || ""); return out;
  }
  App.launcherAllowed = function () { var q = params(); return CFG.launcher === "open" || (CFG.launcher === "param" && q.setup === "1"); };
  function optionsFromParams(q) {
    return { told: q.told, hint: q.hint == null ? null : q.hint === "1", makeup: q.boards, colours: q.letters, part: q.part, participant: q.participant || q.pid || q.id || q.PROLIFIC_PID || q.sona_id || "", cell: q.cell || q.version || "auto", controlVersion: q.control, scheme: q.turns, speed: q.length, auto: q.auto === "1", fast: q.fast === "1",
      dual: q.dual == null ? null : q.dual === "1", px: q.px ? (q.px === "auto" ? "auto" : Number(q.px)) : null, startAt: q.start || "", fullscreen: q.fullscreen == null ? null : q.fullscreen === "1", counts: q.counts === "1" };
  }
  function sel(id, label, options, value, help) {
    return '<label class="tos-field"><span>' + label + '</span><select id="' + id + '">' + options.map(function (o) { return '<option value="' + esc(o[0]) + '"' + (String(o[0]) === String(value) ? " selected" : "") + ">" + esc(o[1]) + "</option>"; }).join("") + "</select>" + (help ? "<small>" + help + "</small>" : "") + "</label>";
  }
  var setup = { part: null, values: {} };      // what is chosen on the set-up page
  App.launcher = function (q) {
    q = q || {}; buildDom(); S = null; O = null; fit();
    var part = PARTS[setup.part] ? setup.part : PARTS[q.part] ? q.part : (CFG.mode === "local" ? "main" : CFG.defaultPart), lab = CFG.mode === "local";
    var modeLine = { preview: "Preview copy: nothing is saved or sent.", local: "Lab copy: answers are saved as files on this computer.", cloudflare: "Self-hosted copy: answers go to your Cloudflare storage.", pavlovia: "Pavlovia copy: answers go to your Pavlovia project." }[CFG.mode];
    function draw() {
      var d = function (id, v) { var e = ui.querySelector("#" + id); return e ? e.value : setup.values[id] != null ? setup.values[id] : v; }, keep = { told: d("o_told", CFG.told), hint: d("o_hint", CFG.hint ? "1" : "0"), makeup: d("o_makeup", CFG.makeup), colours: d("o_colours", CFG.colours), cell: d("o_cell", q.cell || "auto"), control: d("o_control", CFG.controlVersion), dual: d("o_dual", CFG.dual[part] ? "1" : "0"), scheme: d("o_scheme", CFG.scheme), speed: d("o_speed", lab ? "full" : "short"),
        start: d("o_start", ""), auto: d("o_auto", "0"), fast: d("o_fast", "0"), px: d("o_px", String(CFG.pxPerLine)), pid: d("o_pid", q.participant || ""), full: d("o_full", CFG.fullscreen ? "1" : "0") };
      var info = PARTS[part], flashPart = part !== "online";
      var need = flashPart ? ((hz < 118 ? "The plan asks for 120 Hz or faster; this screen runs at about " + hz + " Hz. " : "") + (W < 1900 || H < 1000 ? "The plan asks for 1920 by 1080; this window is " + W + " by " + H + ". " : "") + (Math.abs(dpr - 1) > 0.01 ? "The browser or system zoom is " + Math.round(dpr * 100) + "%, so 44 pixels per bond is not 44 screen pixels. " : "")) : "";
      var h = '<div class="tos-card tos-wide">' + (CFG.homeUrl ? '<p class="tos-small"><a href="' + esc(CFG.homeUrl) + '">\u2190 ' + esc(CFG.homeLabel || "Back") + "</a></p>" : "") + '<p class="tos-tag">PROPOSED, NOT ADOPTED · the real-molecule version of the design and pilot plan, version 2 · ' + esc(modeLine) + "</p><h1>Told or shown on real molecules: set-up</h1>" +
        '<div class="tos-tabs">' + Object.keys(PARTS).map(function (p) { return '<button type="button" class="tos-tab' + (p === part ? " tos-on" : "") + '" data-part="' + p + '">' + PARTS[p].name + "</button>"; }).join("") + "</div><p>" + info.about + "</p><div class=\"tos-grid\">" +
        sel("o_cell", "Version", [["auto", "Dealt by the plan’s rule"]].concat(D.CELLS[part].map(function (c) { return [c, CELL_NAMES[c]]; })), keep.cell) +
        (part === "main" ? sel("o_control", "Control’s task on the boards", [["v2", "Sort by a rule given for each board (plan v2)"], ["v1", "Which side is the O end on? (plan v1)"]], keep.control) +
          sel("o_hint", "Shown group’s hint", [["1", "Given, as in the plan"], ["0", "Not given, as in GOHR"]], keep.hint) : "") +
        sel("o_told", "What a told rule says", [["chemist", "The chemist’s definition"], ["drawing", "What it looks like in the drawing"]], keep.told) +
        sel("o_makeup", "Each board holds", [["444", "4 of each version, so 4 members"], ["66", "6 members and 6 others, as GOHR boards do"]], keep.makeup) +
        sel("o_colours", "Letters", [["gohr", "Coloured, as in GOHR drawings"], ["black", "All black"]], keep.colours) +
        (flashPart ? sel("o_dual", "Speaking and tapping", [["1", "On: half the runs each"], ["0", "Off"]], keep.dual) + sel("o_scheme", "Turn of the second drawing", [["standard", "Always turned (the plan’s test)"], ["easier", "Easier: the plan’s fallback if the test is too hard"]], keep.scheme) : "") +
        sel("o_speed", "How much of it", [["full", "All of it"], ["short", "A short version of every step"], ["quick", "A few trials of every step"]], keep.speed) +
        sel("o_start", "Start at", [["", "the beginning"]].concat(info.steps.slice(1).map(function (s) { return [s[0], s[1]]; })), keep.start) +
        sel("o_auto", "Who answers", [["0", "I do"], ["1", "The computer, with made-up answers"]], keep.auto) + sel("o_fast", "Clock", [["0", "Real timing"], ["1", "20 times faster (for a look only)"]], keep.fast) +
        sel("o_px", "Size of the drawings", [["44", "44 pixels per bond (fits a 1920 by 1080 screen)"], ["auto", "Fit this window"]], keep.px) + sel("o_full", "Full screen", [["1", "Yes"], ["0", "No"]], keep.full) +
        '<label class="tos-field"><span>Participant</span><input id="o_pid" type="text" maxlength="64" placeholder="number or code" value="' + esc(keep.pid) + '"><small>Left empty, a random code is made.</small></label></div>' +
        '<p class="tos-go"><button type="button" class="tos-btn" id="o_go">Start</button> <button type="button" class="tos-btn tos-quiet" id="o_gallery">Look at the molecules</button></p>' +
        '<p class="tos-small">This window: ' + W + " by " + H + " pixels, about " + hz + " screen refreshes a second. " + (need ? "<b>" + need + "</b>" : (flashPart ? "That matches the plan’s lab screen. " : "")) +
        "A session counts as real only with “All of it”, “the beginning”, “I do” and “Real timing”; anything else is marked as a demo in the saved file and does not use up a place in the dealing of versions. Pressing Escape three times within two seconds stops a session and saves what there is.</p>" +
        (lab ? '<p class="tos-small" id="o_folder"></p><p class="tos-small" id="o_counts"></p>' : "") + "</div>";
      showUi(h); setup.part = part;
      Array.prototype.forEach.call(ui.querySelectorAll("select, input"), function (e) { var note = function () { setup.values[e.id] = e.value; }; note(); e.addEventListener("change", note); e.addEventListener("input", note); });
      Array.prototype.forEach.call(ui.querySelectorAll(".tos-tab"), function (b) { b.onclick = function () { part = b.getAttribute("data-part"); ["o_cell", "o_start", "o_dual"].forEach(function (id) { var e = ui.querySelector("#" + id); if (e) e.remove(); delete setup.values[id]; }); draw(); }; });
      ui.querySelector("#o_go").onclick = function () {
        var v = function (id, dflt) { var e = ui.querySelector("#" + id); return e ? e.value : dflt; }, full = v("o_full", "0") === "1";
        if (full && document.documentElement.requestFullscreen) { try { var p = document.documentElement.requestFullscreen(); if (p && p.catch) p.catch(function () {}); } catch (e) {} }
        App.run({ told: v("o_told", CFG.told), hint: v("o_hint", CFG.hint ? "1" : "0") === "1", makeup: v("o_makeup", CFG.makeup), colours: v("o_colours", CFG.colours), part: part, cell: v("o_cell", "auto"), controlVersion: v("o_control", CFG.controlVersion), dual: v("o_dual", "0") === "1", scheme: v("o_scheme", CFG.scheme), speed: v("o_speed", "full"), startAt: v("o_start", ""), auto: v("o_auto", "0") === "1", fast: v("o_fast", "0") === "1",
          px: v("o_px", "auto") === "auto" ? "auto" : Number(v("o_px", "44")), participant: v("o_pid", ""), fullscreen: full });
      };
      ui.querySelector("#o_gallery").onclick = gallery;
      if (lab) { counts(); folder(); }
    }
    function folder() {
      var el = ui.querySelector("#o_folder"); if (!el) return;
      el.innerHTML = "Where the data go: " + (Save.folder ? "the folder “" + esc(Save.folder.name) + "”, written after every step. " : "this computer’s Downloads folder, at the end of the session. ") + (Save.canPickFolder() ? '<a href="#" id="o_pick">' + (Save.folder ? "Choose another folder" : "Choose a folder instead (safer: it is written after every step)") + "</a>" : "(This browser cannot write to a folder of your choice; Chrome and Edge can.)");
      var a = el.querySelector("#o_pick"); if (a) a.onclick = function (e) { e.preventDefault(); Save.pickFolder().then(folder, function () {}); };
    }
    function counts() {
      var el = ui.querySelector("#o_counts"); if (!el) return;
      var c = function (what) { return Save.peekNumber([CFG.studyKey, part, CFG.station, what].join(":")); };
      el.innerHTML = "Counts kept in this browser for “" + PARTS[part].name + "” (station " + esc(CFG.station) + "): started " + c("started") + (part === "main" ? ", given a version " + (c("assigned:0") + c("assigned:1")) : "") + '. <a href="#" id="o_reset">Set them back to zero</a>';
      el.querySelector("#o_reset").onclick = function (e) { e.preventDefault(); if (window.confirm("Set the counts for this part back to zero? Do this only before the first real participant.")) { ["started", "assigned:0", "assigned:1"].forEach(function (w) { Save.setNumber([CFG.studyKey, part, CFG.station, w].join(":"), 0); }); counts(); } };
    }
    draw();
  };

  /* ---------- a page for looking at the molecules ---------- */
  function gallery() {
    var id = Math.floor(Math.random() * pool.length), version = 3, k = 0, masked = false, black = CFG.colours === "black", nFlash = pool.filter(function (M) { return M.f; }).length;
    showUi('<div class="tos-card tos-wide"><h1>The molecules</h1><p class="tos-small">' + pool.length + ' real carboxylic acids. Each is drawn in four versions that share one layout: alcohol, aldehyde, acid (the real molecule) and methyl ester (end drawings only). ' +
      nFlash + ' of them are small enough for the flash test; all of them go on the boards and into the end drawings. Counting, not data from people.</p>' +
      '<div class="tos-row"><label>Molecule <input id="g_id" type="number" min="1" max="' + pool.length + '" style="width:5.5em"></label> <button type="button" class="tos-btn tos-quiet" id="g_rand">Another</button>' +
      ' <span class="tos-seg"><button type="button" data-p="1">Alcohol</button><button type="button" data-p="2">Aldehyde</button><button type="button" data-p="3">Acid</button><button type="button" data-p="4">Methyl ester</button></span>' +
      ' <button type="button" class="tos-btn tos-quiet" id="g_turn">Turn 60°</button> <button type="button" class="tos-btn tos-quiet" id="g_mask">Mask</button> <button type="button" class="tos-btn tos-quiet" id="g_ink">Colours or black</button></div>' +
      '<canvas id="g_c" class="tos-gallery"></canvas><p class="tos-small" id="g_info"></p><p class="tos-small">The picture of the three versions, as participants see it:</p><canvas class="tos-pic" id="g_three"></canvas>' +
      '<p class="tos-go"><button type="button" class="tos-btn" id="g_back">Back to the set-up page</button></p></div>');
    var c = ui.querySelector("#g_c"), g = c.getContext("2d");
    function paint() {
      var w = c.clientWidth, h = Math.min(w, 560), M = pool[id], b = Draw.molBox(M, version, k), p = Math.min(CFG.pxWant, (w - 16) / b.w, (h - 16) / b.h);
      c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); c.style.height = h + "px"; g.setTransform(dpr, 0, 0, dpr, 0, 0); Draw.clear(g, w, h);
      if (masked) Draw.maskMol(g, w / 2, h / 2, p, Math.random, Math.max(w, h) / p / 2, CFG.mask.perSquare, CFG.mask.letters, black); else Draw.mol(g, M, version, k, w / 2, h / 2, p, "drawing", black);
      ui.querySelector("#g_id").value = id + 1;
      Array.prototype.forEach.call(ui.querySelectorAll(".tos-seg button"), function (b2) { b2.classList.toggle("tos-on", Number(b2.getAttribute("data-p")) === version); });
      ui.querySelector("#g_info").textContent = "Molecule " + (id + 1) + " of " + pool.length + ": " + M.n + ", as the " + D.VERSIONS[version - 1] + ". Turned " + k * 60 + "°. It reaches " + M.r + " bond lengths from its group, so it is " +
        (M.f ? "in the flash test." : "not in the flash test (boards and end drawings only).") + " Shown at " + Math.round(p) + " pixels per bond.";
    }
    ui.querySelector("#g_rand").onclick = function () { id = Math.floor(Math.random() * pool.length); masked = false; paint(); };
    ui.querySelector("#g_id").onchange = function () { id = Math.max(0, Math.min(pool.length - 1, (parseInt(this.value, 10) || 1) - 1)); masked = false; paint(); };
    Array.prototype.forEach.call(ui.querySelectorAll(".tos-seg button"), function (b) { b.onclick = function () { version = Number(b.getAttribute("data-p")); masked = false; paint(); }; });
    ui.querySelector("#g_turn").onclick = function () { k = (k + 1) % 6; masked = false; paint(); };
    ui.querySelector("#g_mask").onclick = function () { masked = !masked; paint(); };
    ui.querySelector("#g_ink").onclick = function () { black = !black; paint(); Draw.threeVersions(ui.querySelector("#g_three"), pool, black); };
    ui.querySelector("#g_back").onclick = function () { App.launcher(); };
    paint(); Draw.threeVersions(ui.querySelector("#g_three"), pool, black);
  }
  App.gallery = gallery;

  /* ---------- start ---------- */
  App.boot = function () {
    buildDom();
    return loadPool().then(measureRefresh).then(function () {
      var q = params(), hot = window.claude && window.claude.hot;
      function start(data) {
        if (data && data.setup && data.setup.values) setup = { part: data.setup.part, values: data.setup.values };
        if (App.launcherAllowed() && !(q.part && q.go === "1")) { App.launcher(optionsFromParams(q)); return null; }
        return App.run(optionsFromParams(q));
      }
      /* In the preview on claude.ai a new version reloads the page: hand the set-up choices over, and take them back. */
      if (hot && typeof hot.snapshot === "function") { try { hot.snapshot(function () { return { setup: setup }; }); } catch (e) {} }
      if (hot && typeof hot.ready === "function") return new Promise(function (resolve) { var over = false, go = function (data) { if (over) return; over = true; resolve(start(data || {})); }; try { hot.ready(go); } catch (e) { go({}); } setTimeout(function () { go({}); }, 1500); });
      return start((hot && hot.data) || {});
    }).catch(function (e) { buildDom(); ui.hidden = false; ui.innerHTML = '<div class="tos-card"><p>The study could not start.</p><p><code>' + esc(String(e && e.message ? e.message : e)) + "</code></p></div>"; if (window.console) console.error(e); });
  };
  App._test = { get state() { return S; }, get options() { return O; }, get hz() { return hz; } };
})();
