/* Told or shown on real molecules: the design as plain logic. Loaded after design.js, which it builds on.
   PROPOSED, NOT ADOPTED. The real-molecule version of DESIGN_AND_PILOT_PLAN v2: the same session, groups and flash test, with
     version 1 = alcohol, version 2 = aldehyde, version 3 = carboxylic acid   in place of tick places 1, 2, 3
     pair A = a change between versions 1 and 2, pair B = a change between versions 2 and 3
     rule "alcohol" (members are version 1) and rule "acid" (members are version 3)   in place of "next" and "opposite"
     turn = how far the second drawing is turned round the group's carbon, in steps of 60 degrees; letters stay upright
   and with learning on boards of 12 molecules, as in GOHR, in place of one drawing at a time.
   There are 40 molecules, so molecules come round again: every molecule is used once before any is used a second time. */
(function (root) {
  "use strict";
  var node = typeof module !== "undefined" && module.exports, D = node ? require("./design.js") : root.TOS.design;
  D.PLAN = "Real-molecule version of DESIGN_AND_PILOT_PLAN v2, 22 December 2026 (proposed, not adopted)";
  D.VERSIONS = ["alcohol", "aldehyde", "acid", "methyl ester"];
  D.MEMBER_PLACE = { alcohol: 1, acid: 3 };            // which version makes a member under each rule
  D.BOUNDARY_PAIR = { alcohol: "A", acid: "B" };       // which pair crosses the boundary under each rule
  D.CELLS = {
    main: ["control-alcohol", "control-acid", "told-alcohol", "told-acid", "shown-alcohol", "shown-acid"],
    online: ["hint-alcohol", "hint-acid", "nohint-alcohol"],
    labpilot: ["told-alcohol", "told-acid"]
  };
  var assignDrawn = D.assign;
  D.assign = function (part, n, studySeed, stream, cells) {
    var a = assignDrawn(part, n, studySeed, stream, cells); a.orderIndex = (a.block + (a.cell === "control-acid" ? 3 : 0)) % 6; return a;
  };

  /* ---------- handing out molecules ---------- */
  /* Every molecule comes round once, in a fresh random order, before any comes round again.
     take(n, true) never returns the same molecule twice in one call (a board needs 12 different ones). */
  D.Cycler = function (ids, rnd) { this.ids = ids.slice(); this.rnd = rnd; this.bag = []; this.given = 0; this.count = {}; };
  D.Cycler.prototype.take = function (n, different) {
    if (different && n > this.ids.length) throw new Error("Asked for " + n + " different molecules; there are " + this.ids.length);
    var out = [], held = [];
    while (out.length < n) {
      if (!this.bag.length) this.bag = D.shuffle(this.ids, this.rnd);
      var x = this.bag.pop();
      if (different && out.indexOf(x) >= 0) held.push(x); else { out.push(x); this.count[x] = (this.count[x] || 0) + 1; }
    }
    this.bag = this.bag.concat(held); this.given += n;
    return out;
  };

  /* ---------- geometry ---------- */
  /* How far the group's carbon sits to the right of the middle of its molecule, in bond lengths, when the molecule is upright (k = 0) or turned half way round (k = 3). */
  D.groupOffset = function (M, version, k) {
    var A = M.v[version - 1][0], lo = Infinity, hi = -Infinity;
    for (var i = 0; i < A.length; i += 3) { if (A[i] < lo) lo = A[i]; if (A[i] > hi) hi = A[i]; }
    return (k === 3 ? 1 : -1) * (lo + hi) / 2;
  };

  /* ---------- flash trials ---------- */
  /* o: { cyc, rnd, same: [n at version 1, 2, 3], diff: { Af, Ar, Bf, Br }, parity, scheme }   Af = version 1 then 2, Ar = 2 then 1, Bf = 2 then 3, Br = 3 then 2.
     "standard": the second drawing is always turned, by 60, 120, 180, 240 or 300 degrees in the proportions 1:2:2:2:1, the same for same trials and for changes,
     so the turn says nothing about the answer. "easier": half the trials are not turned and half are turned one step either way. */
  D.buildFlashMol = function (o) {
    var rnd = o.rnd, T = [], gentle = o.scheme === "easier";
    function turns(n, favor) {
      var t;
      if (gentle) { t = D.rep(0, Math.ceil(n / 2)); for (var g = 0; g < Math.floor(n / 2); g++) t.push(g % 2 ? 5 : 1); }
      else t = D.expand([1, 2, 3, 4, 5], D.spread([1, 2, 2, 2, 1], n, rnd, favor));
      return D.shuffle(t, rnd);
    }
    [1, 2, 3].forEach(function (v, vi) {
      var n = (o.same || [0, 0, 0])[vi]; if (!n) return;
      var tt = turns(n, v === 2 ? [] : ((v === 1) === (o.parity === 0) ? [4] : [0]));
      o.cyc.take(n).forEach(function (idx, j) { T.push({ kind: "same", dir: "", p1: v, p2: v, turn: tt[j], L: idx }); });
    });
    [["A", 1, 2, "f"], ["A", 2, 1, "r"], ["B", 2, 3, "f"], ["B", 3, 2, "r"]].forEach(function (d, di) {
      var n = (o.diff || {})[d[0] + d[3]] || 0; if (!n) return;
      var tt = turns(n, (di % 2 === 0) === (o.parity === 0) ? [4] : [0]);
      o.cyc.take(n).forEach(function (idx, j) { T.push({ kind: d[0], dir: d[3], p1: d[1], p2: d[2], turn: tt[j], L: idx }); });
    });
    return T;
  };

  /* ---------- boards ---------- */
  /* o: { cyc, rnd, n: how many boards, makeup: "444" | "66", memberVersion: 1 | 3 | null, sides: bool, pool }
     A board holds 12 different molecules. "444": four of each version. "66": six of the member version and three of each other (as GOHR boards are, six and six).
     Each piece is upright (k = 0) or turned half way round (k = 3). cell = its place on the board.
     sides: for the Control question "which side is the O end on?", turn each piece so that half have it on the left and half on the right. */
  D.buildBoards = function (o) {
    var rnd = o.rnd, out = [];
    for (var b = 0; b < o.n; b++) {
      var counts = (o.makeup === "66" && o.memberVersion) ? [1, 2, 3].map(function (v) { return v === o.memberVersion ? 6 : 3; }) : [4, 4, 4];
      var versions = D.shuffle(D.expand([1, 2, 3], counts), rnd), ids = o.cyc.take(12, true), cells = D.shuffle([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], rnd), wantRight = rnd() < 0.5;
      out.push({ board: b + 1, pieces: ids.map(function (idx, j) {
        var k = rnd() < 0.5 ? 0 : 3;
        if (o.sides) { wantRight = !wantRight; k = (D.groupOffset(o.pool[idx], versions[j], 0) > 0) === wantRight ? 0 : 3; }
        return { L: idx, p: versions[j], k: k, cell: cells[j] };
      }) });
    }
    return out;
  };

  /* ---------- sorting tests ---------- */
  /* The 48 end drawings: four sets of 12. Sets 1, 2 and 3 are the alcohol, aldehyde and acid versions. Set 4 is the methyl ester, a kind never shown before:
     two O's on one corner but no O-H, a member under neither rule. */
  D.buildSetsMol = function (o) {
    var rnd = o.rnd, T = [];
    [1, 2, 3, 4].forEach(function (v) { o.cyc.take(o.perSet, true).forEach(function (idx) { T.push({ L: idx, p: v, k: Math.floor(rnd() * 6), set: v }); }); });
    return D.shuffle(T, rnd);
  };
  D.buildGlanceMol = function (o) {
    var rnd = o.rnd, versions = D.shuffle(D.expand([1, 2, 3], D.spread([1, 1, 1], o.n, rnd)), rnd);
    return o.cyc.take(o.n).map(function (idx, j) { return { L: idx, p: versions[j], k: Math.floor(rnd() * 6) }; });
  };

  /* ---------- whole plans ---------- */
  /* o: { part, participant, cell (or null before assignment), parity, orderIndex, studySeed, speed, dual, scheme, controlVersion, makeup, boards }
     pool: the molecules. Those with f = 1 are small enough for the flash test; all of them go on boards and into the end drawings. */
  D.planMol = function (pool, o) {
    function seed(what) { return o.studySeed + ":" + o.part + ":" + o.participant + ":" + what; }
    var ids = pool.map(function (M, i) { return i; }), all = new D.Cycler(ids, D.rng(seed("molecules"))), fl = new D.Cycler(ids.filter(function (i) { return pool[i].f; }), D.rng(seed("flash molecules")));
    var c = D.parseCell(o.cell || "unassigned-none"), P = { part: o.part, cell: o.cell || null, group: c.group, rule: c.rule, parity: o.parity };
    var quick = function (list, a, b) { return D.cutList(list, o.speed, a, b); };
    function flash(name, same, diff, runs) {
      var rnd = D.rng(seed(name)), T = D.buildFlashMol({ cyc: fl, rnd: rnd, same: same, diff: diff, parity: o.parity, scheme: o.scheme });
      return runs ? D.cutRuns(D.dealRuns(T, rnd, o.parity, o.dual, runs), o.speed) : D.addFirstTurns(D.shuffle(T, rnd), rnd);
    }
    var FULL = [20, 40, 20], EACH20 = { Af: 20, Ar: 20, Bf: 20, Br: 20 };
    function reminders(list, name) {
      var rnd = D.rng(seed(name)), want = { same: 2, A: 1, B: 1 }, got = { same: 0, A: 0, B: 0 };
      return D.addFirstTurns(D.shuffle(list, rnd).filter(function (t) { return got[t.kind]++ < want[t.kind]; }).map(function (t) { return { kind: t.kind, dir: t.dir, p1: t.p1, p2: t.p2, turn: t.turn, L: t.L }; }), rnd);
    }
    function boards(n) {
      var B = D.buildBoards({ cyc: all, rnd: D.rng(seed("learning")), n: n, makeup: o.makeup || "444", memberVersion: c.group === "control" ? null : (D.MEMBER_PLACE[c.rule] || null), sides: c.group === "control" && o.controlVersion === "v1", pool: pool });
      if (o.speed === "short") B = B.slice(0, 2);
      if (o.speed === "quick") B = [{ board: 1, pieces: B[0].pieces.slice(0, 6) }];
      return B;
    }
    if (o.part !== "labpilot") P.sets = D.cutPer(D.buildSetsMol({ cyc: all, rnd: D.rng(seed("sets")), perSet: 12 }), "set", o.speed, 3, 1);
    if (o.part === "online") {
      P.learning = boards(o.boards || 6);
    } else if (o.part === "labpilot") {
      P.practice = quick(flash("practice", [2, 4, 2], { Af: 2, Ar: 2, Bf: 2, Br: 2 }), 6, 3);
      var rs = D.rng(seed("staircase"));
      var sa = D.buildFlashMol({ cyc: fl, rnd: rs, same: [15, 15, 0], diff: { Af: 15, Ar: 15 }, parity: o.parity, scheme: o.scheme }).map(function (t) { t.stream = "A"; return t; });
      var sb = D.buildFlashMol({ cyc: fl, rnd: rs, same: [0, 15, 15], diff: { Bf: 15, Br: 15 }, parity: o.parity, scheme: o.scheme }).map(function (t) { t.stream = "B"; return t; });
      P.staircase = quick(D.addFirstTurns(D.shuffle(sa.concat(sb), rs), rs), 24, 8);
      P.block1 = flash("block1", FULL, EACH20, 8);
      P.learning = boards(o.boards || 3);
      P.block2 = flash("block2", FULL, EACH20, 8);
      P.classBlock = flash("class", [0, 0, 0], EACH20, 4);
    } else {
      var practiceAll = flash("practice", [2, 4, 2], { Af: 2, Ar: 2, Bf: 2, Br: 2 });
      P.practice = quick(practiceAll, 6, 3);
      P.staircase = quick(flash("staircase", [10, 20, 10], { Af: 10, Ar: 10, Bf: 10, Br: 10 }), 24, 8);
      P.flash1 = flash("flash1", FULL, EACH20, 8);
      P.reminders2 = reminders(practiceAll, "reminders2");
      P.flash2 = flash("flash2", FULL, EACH20, 8);
      P.learning = boards(o.boards || 6);
      P.reminders3 = reminders(practiceAll, "reminders3");
      P.glance = D.cutPer(D.buildGlanceMol({ cyc: fl, rnd: D.rng(seed("glance")), n: 48 }), "p", o.speed, 4, 1);
      P.flash3 = flash("flash3", FULL, EACH20, 8);
    }
    if (c.group === "control" && o.controlVersion !== "v1") P.controlTargets = D.controlBlockOrder(o.orderIndex || 0);
    P.uses = { molecules: pool.length, inFlashTest: fl.ids.length, timesOnBoardsAndEndDrawings: all.given, timesInFlashTrials: fl.given };
    return P;
  };

  if (node) module.exports = D;
})(typeof window !== "undefined" ? window : globalThis);
