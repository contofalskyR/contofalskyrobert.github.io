/* GOHR as it runs: a copy to click through.
   Saves nothing and sends nothing: no storage, and no requests except for this page's own files.
   The screen, the wording and the side panel's rules follow the game's own page; the code here is new. */
(function () {
  "use strict";
  var D = window.GOHR_DATA;
  var Q = new URLSearchParams(window.location.search);
  // The game's page keeps the face on the bucket, and the board locked, for one second after each move.
  var PAUSE = Q.get("fast") === "1" ? 40 : 1000;

  var ICON = {
    bucket: '<svg viewBox="0 0 70 70" aria-hidden="true"><path d="M5 12H65L55 66H15Z" fill="#f00"/>' +
      '<ellipse cx="35" cy="12" rx="30" ry="7.5" fill="#ff4a40"/>' +
      '<ellipse cx="35" cy="12.8" rx="25.5" ry="5" fill="#c80000"/></svg>',
    happy: '<svg viewBox="0 0 100 100" aria-hidden="true">' +
      '<circle cx="50" cy="50" r="46" fill="#ffd93b" stroke="#333" stroke-width="3"/>' +
      '<circle cx="35" cy="41" r="5" fill="#333"/><circle cx="65" cy="41" r="5" fill="#333"/>' +
      '<path d="M30 61Q50 80 70 61" fill="none" stroke="#333" stroke-width="4" stroke-linecap="round"/></svg>',
    unhappy: '<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="49" fill="#e8251f"/>' +
      '<circle cx="50" cy="50" r="35" fill="#ffd93b" stroke="#333" stroke-width="3"/>' +
      '<circle cx="39" cy="44" r="4.2" fill="#333"/><circle cx="61" cy="44" r="4.2" fill="#333"/>' +
      '<path d="M37 68Q50 55 63 68" fill="none" stroke="#333" stroke-width="4" stroke-linecap="round"/></svg>',
    tick: '<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M14 56 40 80 88 20" fill="none" stroke="#0a8f0a" ' +
      'stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/></svg>'
  };

  var S = null;   // the rule being played: its boards share one row of faces and one count of good moves in a row
  var T = null;   // totals for the end page
  var drag = null, timer = null;
  var board, cols = [], tubes = [], buckets = [];

  function el(id) { return document.getElementById(id); }
  function src(pic) { return "img/" + pic + ".png"; }
  function show(id) {
    ["intro", "play", "end"].forEach(function (k) { el(k).hidden = k !== id; });
    window.scrollTo(0, 0);
  }
  function button(label, cls, fn, id) {
    var b = document.createElement("button");
    b.type = "button"; b.className = cls; b.textContent = label; b.id = id;
    b.addEventListener("click", fn);
    return b;
  }
  function picture(pic) {
    var im = document.createElement("img");
    im.src = src(pic); im.alt = "molecule"; im.draggable = false;
    return im;
  }

  /* ---------- size: everything is a fraction of g, the height of the grid ---------- */
  function layout() {
    var w = window.innerWidth, h = window.innerHeight, wide = w >= 760 && w / h >= 1.3;
    var g = wide ? Math.min((h - 46) / 1.22, (w - 30) / 2.21) : Math.min((w - 26) / 1.26, (h - 46) / 1.22);
    g = Math.max(240, Math.min(900, Math.floor(g)));
    document.documentElement.style.setProperty("--g", g + "px");
    el("game").classList.toggle("stacked", !wide);
  }

  /* ---------- session ---------- */
  function begin(rule) {
    T = { moves: 0, rejected: 0, boards: 0, rules: 0 };
    startRule(rule);
    show("play");
    layout();
  }
  function startRule(r) {
    S = { rule: r, faces: [] };
    startBoard(0);
  }
  function startBoard(b) {
    if (timer) { clearTimeout(timer); timer = null; }
    S.board = b; S.moves = 0; S.paused = false; S.done = false; S.achieved = false; S.face = -1; S.faceOk = false;
    S.pieces = D.rules[S.rule][b].map(function (p, i) {
      return { i: i, pic: p[0], x: p[1], y: p[2], side: p[3], dropped: null, el: null };
    });
    board.innerHTML = ""; tubes[0].innerHTML = ""; tubes[1].innerHTML = "";
    board.setAttribute("data-rule", S.rule + 1);
    board.setAttribute("data-board", b + 1);
    S.pieces.forEach(function (p) {
      var d = document.createElement("div");
      d.className = "piece";
      d.setAttribute("data-i", p.i); d.setAttribute("data-x", p.x); d.setAttribute("data-y", p.y);
      d.style.left = ((p.x - 1) / 6 * 100) + "%";     // column 1 is on the left
      d.style.top = ((6 - p.y) / 6 * 100) + "%";      // row 6 is at the top
      d.appendChild(picture(p.pic));
      board.appendChild(d);
      p.el = d;
    });
    el("howto").hidden = true;
    under(false); panel(); bucketsNow(); preload();
  }
  function preload() {
    var r = S.rule, b = S.board + 1;
    if (b >= D.rules[r].length) { r += 1; b = 0; }
    if (r < D.rules.length) D.rules[r][b].forEach(function (p) { new Image().src = src(p[0]); });
  }
  function next() {
    T.boards += 1;
    if (!S.achieved && S.board + 1 < D.rules[S.rule].length) startBoard(S.board + 1); else nextRule();
  }
  function nextRule() {
    T.rules += 1;
    if (S.rule + 1 < D.rules.length) startRule(S.rule + 1); else finish();
  }
  function finish() {
    if (timer) { clearTimeout(timer); timer = null; }
    function n(k, one, many) { return k + " " + (k === 1 ? one : many); }
    el("endLine").textContent = "You went through " + n(T.rules, "rule", "rules") + " and finished " +
      n(T.boards, "board", "boards") + ". You made " + n(T.moves, "move", "moves") + "; " +
      T.rejected + (T.rejected === 1 ? " was" : " were") + " rejected.";
    S = null;
    show("end");
  }

  /* ---------- the side panel (same rules as the game's page) ---------- */
  function trailing(f) {
    var n = 0, i;
    for (i = f.length - 1; i >= 0 && f[i]; i--) n += 1;
    return n;
  }
  // The latest earlier run of good moves that was long enough to double the score, if there was one.
  function earlier(f, n, x2) {
    var c = 0, i;
    for (i = f.length - 1 - n; i >= 0; i--) {
      if (f[i]) c += 1;
      else { if (c >= x2) return c; c = 0; }
    }
    return c >= x2 ? c : undefined;
  }
  function message() {
    var f = S.faces, n = trailing(f), good = f.filter(Boolean).length, before = earlier(f, n, D.x2);
    if (n >= D.x4) {
      return "Your " + n + " good moves in a row has <b>re-doubled</b> your score. Please tell us what the hidden rule is.";
    }
    if (before !== undefined && n >= D.x2) {
      return "Great. You did make <b>" + before + "</b> good moves in a row before. Now that you've got <b>" + n +
        "</b> in a row again, see if you can extend it to <b>" + D.x4 + "</b> this time.";
    }
    if (good > 0 && n === 0) return "Too bad... please keep trying!";
    if (n >= D.x2) {
      return "Your " + n + " good moves in a row has <b>doubled</b> your score. Now add <b>" + (D.x4 - n) +
        " more</b> good moves to <b>double it again</b>.";
    }
    if (f.length === 0) return "Welcome!";
    return "Please keep trying...";
  }
  function panel() {
    var f = S.faces, h = "", i, fb = el("faces"), m = el("msg"), a, c, k;
    el("streakN").textContent = trailing(f);
    for (i = 0; i < f.length; i++) h += "<span data-ok=\"" + (f[i] ? 1 : 0) + "\">" + (f[i] ? ICON.happy : ICON.unhappy) + "</span>";
    fb.innerHTML = h;
    fb.scrollTop = fb.scrollHeight;
    m.innerHTML = "<div id=\"msgText\">" + message() + "</div>";
    if (S.done && S.achieved) {
      a = document.createElement("textarea"); a.placeholder = "Explain your idea here";
      c = document.createElement("textarea"); c.placeholder = "How did you figure it out?";
      k = document.createElement("div"); k.className = "kept"; k.textContent = "This copy keeps nothing you type.";
      m.appendChild(a); m.appendChild(c); m.appendChild(button("Submit", "primary", next, "next")); m.appendChild(k);
    } else if (S.done) {
      m.appendChild(button("Next", "primary", next, "next"));
    }
    el("nmoves").textContent = S.moves;
    el("nboard").textContent = (S.board + 1) + " of " + D.rules[S.rule].length;
    el("title").textContent = "Rule " + (S.rule + 1);
  }
  function bucketsNow() {
    var k, face;
    for (k = 0; k < 2; k++) {
      face = S.paused && S.face === k;
      buckets[k].innerHTML = face ? (S.faceOk ? ICON.happy : ICON.unhappy) : ICON.bucket;
      cols[k].classList.toggle("dim", !face && (S.paused || S.done));
    }
  }
  function under(asking) {
    var u = el("under"), t;
    u.innerHTML = "";
    if (asking) {
      t = document.createElement("span");
      t.textContent = "Are you sure you want to give up Rule " + (S.rule + 1) + " and advance to the next rule if any?";
      u.appendChild(t);
      u.appendChild(button("Yes", "primary", nextRule, "giveYes"));
      u.appendChild(button("No", "outline", function () { under(false); }, "giveNo"));
    } else {
      u.appendChild(button("Give up on this rule", "outline", function () { under(true); }, "giveup"));
    }
  }

  /* ---------- a move ---------- */
  function move(p, side) {
    if (!S || S.paused || S.done || p.dropped !== null) return;
    var ok = p.side === side, t;
    S.moves += 1; T.moves += 1;
    S.faces.push(ok);
    if (ok) {
      p.dropped = side;
      p.el.classList.add("placed");
      t = document.createElement("span"); t.className = "tick"; t.innerHTML = ICON.tick;
      p.el.appendChild(t);
      tubes[side].appendChild(picture(p.pic));   // the tube fills from the bottom, in the order of the moves
    } else {
      T.rejected += 1;                           // a rejected molecule stays where it was
    }
    if (trailing(S.faces) >= D.x4) { S.done = true; S.achieved = true; }
    else if (S.pieces.every(function (q) { return q.dropped !== null; })) S.done = true;
    S.paused = true; S.face = side; S.faceOk = ok;
    panel(); bucketsNow();
    timer = setTimeout(function () {
      timer = null;
      if (!S) return;
      S.paused = false; S.face = -1;
      bucketsNow();
    }, PAUSE);
  }

  /* ---------- dragging ---------- */
  function sideAt(x, y) {
    var k, r;
    for (k = 0; k < 2; k++) {
      r = cols[k].getBoundingClientRect();
      if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) return k;
    }
    return -1;
  }
  function follow(e) {
    var s = sideAt(e.clientX, e.clientY);
    drag.ghost.style.left = (e.clientX - drag.dx) + "px";
    drag.ghost.style.top = (e.clientY - drag.dy) + "px";
    cols[0].classList.toggle("over", s === 0);
    cols[1].classList.toggle("over", s === 1);
  }
  function stop() {
    window.removeEventListener("pointermove", follow);
    window.removeEventListener("pointerup", up);
    window.removeEventListener("pointercancel", stop);
    if (!drag) return;
    drag.ghost.remove();
    drag.p.el.classList.remove("lifted");
    cols[0].classList.remove("over"); cols[1].classList.remove("over");
    drag = null;
  }
  function up(e) {
    var p = drag.p, s = sideAt(e.clientX, e.clientY);
    stop();
    if (s >= 0) move(p, s);    // let go anywhere else and nothing happens
  }
  function down(e) {
    var t = e.target.closest ? e.target.closest(".piece") : null, p, r, g;
    if (!t || !S || drag || S.paused || S.done || (e.button !== undefined && e.button > 0)) return;
    p = S.pieces[+t.getAttribute("data-i")];
    if (p.dropped !== null) return;
    e.preventDefault();
    r = t.getBoundingClientRect();
    g = picture(p.pic);
    g.className = "ghost";
    g.style.width = r.width + "px"; g.style.height = r.height + "px";
    document.body.appendChild(g);
    drag = { p: p, ghost: g, dx: e.clientX - r.left, dy: e.clientY - r.top };
    t.classList.add("lifted");
    follow(e);
    window.addEventListener("pointermove", follow);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", stop);
  }

  function init() {
    var r = parseInt(Q.get("rule"), 10);
    board = el("board");
    Array.prototype.forEach.call(document.querySelectorAll(".col"), function (c) {
      var k = +c.getAttribute("data-side");
      cols[k] = c; tubes[k] = c.querySelector(".tube"); buckets[k] = c.querySelector(".bucket > span");
    });
    board.addEventListener("pointerdown", down);
    el("start").addEventListener("click", function () { begin(0); });
    el("help").addEventListener("click", function () { el("howto").hidden = !el("howto").hidden; });
    el("howtoClose").addEventListener("click", function () { el("howto").hidden = true; });
    window.addEventListener("resize", layout);
    if (r >= 1 && r <= D.rules.length) begin(r - 1);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
