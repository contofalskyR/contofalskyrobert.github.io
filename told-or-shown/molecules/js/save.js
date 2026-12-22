/* Told or shown: where the answers go. One small interface, four ways of saving, chosen by TOS_CONFIG.mode:
     "preview"    nothing leaves the page (the click-through copy)
     "local"      lab computer: files are written into a folder you choose (or the Downloads folder), with a spare copy kept in the browser after every step
     "cloudflare" self-hosted site: every step is posted to /api/save and stored in your Cloudflare R2 bucket
     "pavlovia"   the Pavlovia wrapper (index.html in the Pavlovia folder) uploads the trial file when the study ends */
(function (root) {
  "use strict";
  var TOS = root.TOS = root.TOS || {}, CFG = root.TOS_CONFIG || {};
  var Save = { mode: CFG.mode || "preview", sentRows: 0, sentEvents: 0, seq: 0, chain: Promise.resolve(), failed: [], lastError: "", folder: null, files: null };

  Save.toCsv = function (rows) {
    var cols = [], seen = {};
    rows.forEach(function (r) { Object.keys(r).forEach(function (k) { if (!seen[k]) { seen[k] = 1; cols.push(k); } }); });
    function cell(v) { if (v === null || v === undefined) return ""; var s = typeof v === "object" ? JSON.stringify(v) : String(v); return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }
    return [cols.join(",")].concat(rows.map(function (r) { return cols.map(function (c) { return cell(r[c]); }).join(","); })).join("\n") + "\n";
  };
  Save.download = function (filename, text, type) {
    try {
      var url = URL.createObjectURL(new Blob([text], { type: type || "text/plain" })), a = document.createElement("a");
      a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
      return true;
    } catch (e) { Save.lastError = String(e); return false; }
  };
  Save.fileStem = function (state) { return (CFG.filePrefix || "told_or_shown") + "_" + state.meta.part + "_" + state.meta.participant + "_" + state.meta.session + (state.meta.simulated ? "_MADE-UP" : state.meta.demo ? "_demo" : ""); };
  function store(key, value) { try { localStorage.setItem(key, value); return true; } catch (e) { return false; } }
  function read(key) { try { return localStorage.getItem(key); } catch (e) { return null; } }
  function backup(stem, text) {      // keep the three newest spare copies, so the browser's store does not fill up
    try { var keys = []; for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (k.indexOf("tos_backup_") === 0 && k !== "tos_backup_" + stem) keys.push(k); } keys.sort(); while (keys.length > 2) localStorage.removeItem(keys.shift()); } catch (e) {}
    return store("tos_backup_" + stem, text);
  }

  /* Lab computer: a folder for the data, chosen once per page load (Chrome and Edge). Without one, files go to the Downloads folder. */
  Save.canPickFolder = function () { return typeof root.showDirectoryPicker === "function"; };
  Save.pickFolder = function () { return root.showDirectoryPicker({ mode: "readwrite" }).then(function (h) { Save.folder = h; return h.name; }); };
  function writeToFolder(name, text) {
    return Save.folder.getFileHandle(name, { create: true }).then(function (fh) { return fh.createWritable(); }).then(function (w) { return w.write(text).then(function () { return w.close(); }); });
  }

  function post(path, body, tries) {
    var text = JSON.stringify(body), base = (CFG.apiBase || "/api").replace(/\/$/, "");
    function attempt(k) {
      return fetch(base + path, { method: "POST", headers: { "content-type": "application/json" }, body: text, keepalive: text.length < 60000 })
        .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok || j.ok === false) throw new Error((j && j.error) || ("HTTP " + r.status)); return j; }); })
        .catch(function (e) { if (k + 1 >= tries) throw e; return new Promise(function (res) { setTimeout(res, 800 * Math.pow(3, k)); }).then(function () { return attempt(k + 1); }); });
    }
    return attempt(0);
  }

  /* The next number of a count (1, 2, 3, ...), or null if this copy keeps no count. The counts deal out versions in the plan's blocks. */
  Save.nextNumber = function (key) {
    if (Save.mode === "cloudflare") return post("/assign", { study: CFG.studyKey || "told-or-shown", key: key }, 2).then(function (j) { return j.n || null; }).catch(function (e) { Save.lastError = String(e); return null; });
    if (Save.mode === "local") { var n = Save.peekNumber(key) + 1; return Promise.resolve(store("tos_count_" + key, String(n)) ? n : null); }
    return Promise.resolve(null);
  };
  Save.peekNumber = function (key) { return parseInt(read("tos_count_" + key) || "0", 10) || 0; };
  Save.setNumber = function (key, n) { return store("tos_count_" + key, String(n)); };

  function everything(state) { return JSON.stringify({ meta: state.meta, summary: state.summary, rows: state.rows, events: state.events }); }

  /* Called after every step. Sends or stores what is new since the last call. Never holds the participant up. */
  Save.phase = function (state, phase) {
    var rows = state.rows.slice(Save.sentRows), events = state.events.slice(Save.sentEvents); Save.sentRows = state.rows.length; Save.sentEvents = state.events.length;
    if (Save.mode === "local") {
      var stem = Save.fileStem(state), text = everything(state); backup(stem, text);
      if (Save.folder) Save.chain = Save.chain.then(function () { return writeToFolder(stem + "_all.json", text); }).catch(function (e) { Save.lastError = String(e); });
      return Promise.resolve(true);
    }
    if (Save.mode !== "cloudflare") return Promise.resolve(true);
    var body = { study: CFG.studyKey || "told-or-shown", participant: state.meta.participant, session: state.meta.session, seq: ++Save.seq, phase: phase, meta: state.meta, rows: rows, events: events };
    Save.chain = Save.chain.then(function () { return post("/save", body, 3); }).then(function () { return true; }, function (e) { Save.failed.push(body.seq); Save.lastError = String(e); return false; });
    return Save.chain;
  };

  /* Called once at the end. Resolves to { ok, message } for the last screen. */
  Save.finish = function (state) {
    var stem = Save.fileStem(state), csv = Save.toCsv(state.rows), full = everything(state);
    Save.files = { csvName: stem + "_trials.csv", csv: csv, jsonName: stem + "_all.json", json: full };
    if (Save.mode === "local") {
      backup(stem, full);
      if (Save.folder) return Save.chain.then(function () { return writeToFolder(Save.files.jsonName, full); }).then(function () { return writeToFolder(Save.files.csvName, csv); })
        .then(function () { return { ok: true, message: "Two files were saved in the folder “" + Save.folder.name + "”: " + Save.files.csvName + " and " + Save.files.jsonName + "." }; },
          function (e) { Save.lastError = String(e); return { ok: false, message: "The files could not be written to the folder. Use the buttons below to save them." }; });
      var a = Save.download(Save.files.csvName, csv, "text/csv");
      return new Promise(function (res) { setTimeout(function () { var b = Save.download(Save.files.jsonName, full, "application/json"); res({ ok: a && b, message: a && b ? "Two files were sent to this computer’s Downloads folder: " + Save.files.csvName + " and " + Save.files.jsonName + ". If only one arrived, use the buttons below." : "The files could not be saved by themselves. Use the buttons below." }); }, 500); });
    }
    if (Save.mode === "cloudflare") {
      return Save.chain.then(function () {
        var all = Save.failed.length > 0;       // if any step did not arrive, send everything again in the last message
        var body = { study: CFG.studyKey || "told-or-shown", participant: state.meta.participant, session: state.meta.session, seq: 999, phase: "final", complete: true, meta: state.meta, summary: state.summary, total_rows: state.rows.length,
          rows: all ? state.rows : state.rows.slice(Save.sentRows), events: all ? state.events : state.events.slice(Save.sentEvents), holds_everything: all };
        return post("/save", body, 4);
      }).then(function () { return { ok: true, message: "Your answers have been saved." }; }, function (e) { Save.lastError = String(e); backup(stem, full); return { ok: false, message: "Your answers could not be sent. Please use the buttons below to save two files, and send them to the researcher." }; });
    }
    if (Save.mode === "pavlovia") return Promise.resolve({ ok: true, message: "Your answers are being sent. Please keep this window open for a few seconds." });
    return Promise.resolve({ ok: true, message: "This is the preview copy. Nothing was saved." });
  };
  TOS.save = Save;
})(window);
