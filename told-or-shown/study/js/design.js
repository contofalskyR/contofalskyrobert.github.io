/* Told or shown: the study's design as plain logic (no page access).
   Works in the browser (window.TOS.design) and in Node (module.exports), so the trial lists can be tested without a screen.
   Follows DESIGN_AND_PILOT_PLAN v2 (21 December 2026), which is PROPOSED, NOT ADOPTED.
   Words used here:  place 1 = tick next to the join, place 2 = one corner further, place 3 = opposite the join.
                     pair A = a change between places 1 and 2, pair B = a change between places 2 and 3.
                     turn = how far the second drawing is turned round the core, in steps of 60 degrees. */
(function (root) {
  "use strict";
  var D = {};
  D.PLAN = "DESIGN_AND_PILOT_PLAN v2, 21 December 2026 (proposed, not adopted)";
  D.MEMBER_PLACE = { next: 1, opposite: 3 };          // which tick place makes a member under each rule
  D.BOUNDARY_PAIR = { next: "A", opposite: "B" };     // which pair crosses the boundary under each rule

  /* ---------- seeded random numbers, so a participant's lists can be rebuilt from their seed ---------- */
  D.hash = function (str) {
    var h = 1779033703 ^ str.length;
    for (var i = 0; i < str.length; i++) { h = Math.imul(h ^ str.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
    return function () { h = Math.imul(h ^ (h >>> 16), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return (h ^= h >>> 16) >>> 0; };
  };
  D.rng = function (seed) {
    var a = D.hash(String(seed))();
    return function () { a |= 0; a = (a + 0x6D2B79F5) | 0; var t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  };
  D.shuffle = function (arr, rnd) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  };
  D.mod = function (a, n) { return ((a % n) + n) % n; };
  D.rep = function (x, n) { var a = []; for (var i = 0; i < n; i++) a.push(x); return a; };
  /* Share n items over weights. Whole shares first, then the leftovers one at a time:
     to the indexes in `favor` first (in order), then to the largest remainders, ties broken at random. */
  D.spread = function (weights, n, rnd, favor) {
    var total = weights.reduce(function (s, w) { return s + w; }, 0), out = [], rem = [], used = 0, i;
    for (i = 0; i < weights.length; i++) { var share = n * weights[i] / total; out.push(Math.floor(share + 1e-9)); rem.push({ i: i, r: share - Math.floor(share + 1e-9), tie: rnd() }); used += out[i]; }
    var order = (favor || []).filter(function (k) { return rem[k].r > 1e-9; });
    rem.sort(function (a, b) { return (b.r - a.r) || (a.tie - b.tie); });
    rem.forEach(function (x) { if (x.r > 1e-9 && order.indexOf(x.i) < 0) order.push(x.i); });
    for (i = 0; used < n; i++, used++) out[order[i % order.length]]++;
    return out;
  };
  D.expand = function (values, counts) { var a = []; values.forEach(function (v, i) { a = a.concat(D.rep(v, counts[i])); }); return a; };

  /* ---------- geometry of one layout (see tools/prepare_pool.py for the fields) ---------- */
  D.cornerAngle = function (L, place) { var c = L.c[place]; return Math.atan2(L.p[2 * c + 1], L.p[2 * c]); };   // place 0 = the join's corner
  /* Height of the tick's middle minus the height of the join line's middle, in line lengths, after `turn` steps. Positive = tick higher on the screen. */
  D.tickMinusJoinHeight = function (L, place, turn) {
    var a = turn * Math.PI / 3;
    return 1.5 * (Math.sin(D.cornerAngle(L, place) + a) - Math.sin(D.cornerAngle(L, 0) + a));
  };
  /* The turn that would put the tick back where it was on the screen when it moves from place p1 to place p2. */
  D.excludedTurn = function (L, p1, p2) { return D.mod(-L.h * (p2 - p1), 6); };
  /* How many corners the tick moves on the screen between the two drawings of a trial. */
  D.screenShift = function (L, p1, p2, turn) { return D.mod(L.h * (p2 - p1) + turn, 6); };

  /* ---------- handing out layouts: each layout is used once per person, except where the plan says it comes back ---------- */
  D.Allocator = function (pool, rnd) { this.pool = pool; this.left = D.shuffle(pool.map(function (L, i) { return i; }), rnd); this.recycle = []; this.fresh = 0; };
  D.Allocator.prototype.take = function (n, want) {
    var pool = this.pool, out = [];
    function ok(i) { var L = pool[i]; return !want || ((want.h == null || L.h === want.h) && (want.s == null || L.s === want.s)); }
    function pull(list) { var keep = []; for (var j = 0; j < list.length; j++) { if (out.length < n && ok(list[j])) out.push(list[j]); else keep.push(list[j]); } return keep; }
    this.recycle = pull(this.recycle);
    var before = out.length; this.left = pull(this.left); this.fresh += out.length - before;
    if (out.length < n) throw new Error("Not enough layouts left: wanted " + n + " of " + JSON.stringify(want || {}) + ", found " + out.length);
    return out;
  };

  /* ---------- flash trials ---------- */
  /* o: { pool, alloc, rnd, same: [n at place 1, 2, 3], diff: { Af, Ar, Bf, Br }, parity: 0|1, scheme: "standard" (always turned) | "easier" (the plan's "balanced version for a test that is too hard") }
     Af = place 1 then 2, Ar = 2 then 1, Bf = 2 then 3, Br = 3 then 2.  Returns trials without an order: { kind, dir, p1, p2, turn, L }. */
  D.buildFlash = function (o) {
    var rnd = o.rnd, T = [], gentle = o.scheme === "easier";
    [1, 2, 3].forEach(function (place, pi) {
      var n = (o.same || [0, 0, 0])[pi]; if (!n) return;
      var turns;
      if (gentle) { turns = D.rep(0, Math.ceil(n / 2)); for (var g = 0; g < Math.floor(n / 2); g++) turns.push(g % 2 ? 5 : 1); }   // half no turn, half one corner either way
      else {
        // 60, 120, 180, 240, 300 degrees in the proportions 1:2:2:2:1. With 20 trials that is 2,5,5,5,3 at place 1 and 3,5,5,5,2 at place 3; swapped for every other person.
        var favor = place === 2 ? [] : ((place === 1) === (o.parity === 0) ? [4] : [0]);
        turns = D.expand([1, 2, 3, 4, 5], D.spread([1, 2, 2, 2, 1], n, rnd, favor));
      }
      turns = D.shuffle(turns, rnd);
      o.alloc.take(n).forEach(function (idx, j) { T.push({ kind: "same", dir: "", p1: place, p2: place, turn: turns[j], L: idx }); });
    });
    var groups = {};
    [["A", 1, 2, "f"], ["A", 2, 1, "r"], ["B", 2, 3, "f"], ["B", 3, 2, "r"]].forEach(function (d) {
      var n = (o.diff || {})[d[0] + d[3]] || 0; if (!n) return;
      var nPos = Math.floor(n / 2) + ((n % 2) && rnd() < 0.5 ? 1 : 0);          // half the layouts of each handedness
      o.alloc.take(nPos, { h: 1 }).concat(o.alloc.take(n - nPos, { h: -1 })).forEach(function (idx) {
        var t = { kind: d[0], dir: d[3], p1: d[1], p2: d[2], turn: null, L: idx, ex: D.excludedTurn(o.pool[idx], d[1], d[2]) };
        T.push(t); (groups[d[0] + t.ex] = groups[d[0] + t.ex] || []).push(t);
      });
    });
    Object.keys(groups).forEach(function (key) {
      var g = D.shuffle(groups[key], rnd), ex = g[0].ex, turns;
      if (gentle) { turns = D.rep(0, Math.ceil(g.length / 2)).concat(D.rep(ex, Math.floor(g.length / 2))); }        // half no turn, half the turn that puts the tick back
      else { var allowed = [1, 2, 3, 4, 5].filter(function (k) { return k !== ex; }); turns = D.expand(allowed, D.spread([1, 1, 1, 1], g.length, rnd)); }
      turns = D.shuffle(turns, rnd);
      g.forEach(function (t, j) { t.turn = turns[j]; delete t.ex; });
    });
    return T;
  };
  D.addFirstTurns = function (trials, rnd) { trials.forEach(function (t) { t.k1 = Math.floor(rnd() * 6); t.k2 = D.mod(t.k1 + t.turn, 6); }); return trials; };

  /* Deal flash trials into runs of equal make-up: half the runs for speaking, half for tapping, in an order balanced over people.
     160 trials -> 8 runs of 20 (10 same, 5 pair A, 5 pair B each). dual = false leaves the runs unlabelled. */
  D.dealRuns = function (T, rnd, parity, dual, nRuns) {
    var perHalf = nRuns / 2, buckets = {}, order = ["same1", "same3", "same2", "Af", "Ar", "Bf", "Br"], offsets = { same1: 0, same3: 2, same2: 0, Af: 0, Ar: 2, Bf: 2, Br: 0 };
    T.forEach(function (t) { var key = t.kind === "same" ? "same" + t.p1 : t.kind + t.dir; (buckets[key] = buckets[key] || []).push(t); });
    var halves = [[], []].map(function () { var r = []; for (var i = 0; i < perHalf; i++) r.push([]); return r; });
    order.forEach(function (key) {
      var b = D.shuffle(buckets[key] || [], rnd), cut = Math.ceil(b.length / 2);
      [b.slice(0, cut), b.slice(cut)].forEach(function (part, hf) { part.forEach(function (t, j) { halves[hf][(j + offsets[key]) % perHalf].push(t); }); });
    });
    var pattern = []; for (var i = 0; i < nRuns; i++) { var block = Math.floor(i / 2), first = (block % 2 === 0) ? (i % 2 === 0) : (i % 2 === 1); pattern.push(first === (parity === 0) ? "speak" : "tap"); }
    // pattern for 8 runs and parity 0: speak tap tap speak speak tap tap speak (ABBA ABBA); the other half of people get the mirror image
    var next = { speak: 0, tap: 0 };
    return pattern.map(function (label, r) {
      var hf = label === "speak" ? 0 : 1, trials = D.addFirstTurns(D.shuffle(halves[hf][next[label]++], rnd), rnd);
      return { run: r + 1, dual: dual ? label : "none", trials: trials };
    });
  };
  /* Shorter versions for looking at the study: "short" keeps one speaking and one tapping run of 10 trials, "quick" 4 trials of each. */
  D.cutRuns = function (runs, speed) {
    if (speed === "full") return runs;
    var keep = speed === "short" ? { same: 5, A: 3, B: 2 } : { same: 2, A: 1, B: 1 };
    return runs.slice(0, 2).map(function (r) {
      var c = { same: 0, A: 0, B: 0 };
      return { run: r.run, dual: r.dual, trials: r.trials.filter(function (t) { return c[t.kind]++ < keep[t.kind]; }) };
    });
  };
  D.cutList = function (list, speed, nShort, nQuick) { return speed === "full" ? list : list.slice(0, speed === "short" ? nShort : nQuick); };
  D.cutPer = function (list, key, speed, nShort, nQuick) { if (speed === "full") return list; var c = {}, keep = speed === "short" ? nShort : nQuick; return list.filter(function (t) { c[t[key]] = (c[t[key]] || 0) + 1; return c[t[key]] <= keep; }); };

  /* ---------- learning trials ---------- */
  /* o: { pool, alloc, rnd, n, blocks, clearTurns }  ->  trials { L, p, k, block } with the three places equally often, spread evenly over the blocks. */
  D.buildLearning = function (o) {
    var rnd = o.rnd, per = o.n / o.blocks, T = [], ids = o.alloc.take(o.n), highNext = [rnd() < 0.5, rnd() < 0.5, rnd() < 0.5];
    for (var b = 0; b < o.blocks; b++) {
      var places = D.shuffle(D.expand([1, 2, 3], D.spread([1, 1, 1], per, rnd, [(b + 1) % 3, (b + 2) % 3])), rnd);   // when a block cannot split evenly, a different place goes one short each time
      for (var j = 0; j < per; j++) T.push({ L: ids[b * per + j], p: places[j], k: Math.floor(rnd() * 6), block: b + 1 });
    }
    if (o.clearTurns) T.forEach(function (t) {
      // Control question "which is higher, the tick or the join line?": use a turn where they differ by at least 0.75 of a line, tick higher half the time at each place
      var L = o.pool[t.L], want = highNext[t.p - 1]; highNext[t.p - 1] = !want;
      var clear = [0, 1, 2, 3, 4, 5].filter(function (k) { return Math.abs(D.tickMinusJoinHeight(L, t.p, k)) >= 0.75; });
      var fit = clear.filter(function (k) { return (D.tickMinusJoinHeight(L, t.p, k) > 0) === want; });
      var from = fit.length ? fit : (clear.length ? clear : [0, 1, 2, 3, 4, 5]);
      t.k = from[Math.floor(rnd() * from.length)]; t.tickHigher = D.tickMinusJoinHeight(L, t.p, t.k) > 0;
    });
    return T;
  };
  /* Control, plan v2: six blocks; each place counts in two of them; the order differs from person to person. */
  D.controlBlockOrder = function (index) {
    var perms = [[1, 2, 3], [2, 3, 1], [3, 1, 2], [1, 3, 2], [3, 2, 1], [2, 1, 3]], p = perms[D.mod(index, 6)];
    return p.concat(p.slice().reverse());
  };

  /* ---------- sorting tests ---------- */
  /* The 48 end drawings: four sets of 12. Sets 1 and 2 show the tick at place 1 on layouts where the START of the chain faces it (set 1) or a far part does (set 2). */
  D.buildSets = function (o) {
    var rnd = o.rnd, n = o.perSet, T = [];
    [[1, 1, { s: 1 }], [2, 1, { s: 0 }], [3, 2, null], [4, 3, null]].forEach(function (s) {
      o.alloc.take(n, s[2]).forEach(function (idx) { T.push({ L: idx, p: s[1], k: Math.floor(rnd() * 6), set: s[0] }); });
    });
    return D.shuffle(T, rnd);
  };
  D.buildGlance = function (o) {
    var rnd = o.rnd, places = D.shuffle(D.expand([1, 2, 3], D.spread([1, 1, 1], o.n, rnd)), rnd);
    return o.alloc.take(o.n).map(function (idx, j) { return { L: idx, p: places[j], k: Math.floor(rnd() * 6) }; });
  };

  /* ---------- who gets which version ---------- */
  D.CELLS = {
    main: ["control-next", "control-opposite", "told-next", "told-opposite", "shown-next", "shown-opposite"],   // blocks of six: two Control, one of each kind of learner
    online: ["hint-next", "hint-opposite", "nohint-next"],
    labpilot: ["told-next", "told-opposite"]
  };
  /* The n-th person assigned (n counts from 1) -> their cell.
     Main study: people are assigned after flash test 1. Each person already has a 0/1 "parity" from when they started (it swaps the turn table and the
     speaking/tapping order for every other person), and n counts assigned people with the same parity (`stream`), so every cell gets both parities equally.
     Other parts: n counts people as they start, and parity is dealt here.
     `cells` can replace the list, for example Told and Control only: ["control-next","control-opposite","told-next","told-opposite","told-next","told-opposite"]. */
  D.assign = function (part, n, studySeed, stream, cells) {
    cells = cells || D.CELLS[part];
    var size = cells.length, block = Math.floor((n - 1) / size), pos = (n - 1) % size;
    var order = D.shuffle(cells.map(function (c, i) { return i; }), D.rng(studySeed + ":assign:" + part + ":" + (stream == null ? "" : stream) + ":" + block));
    var cellIndex = order[pos], cell = cells[cellIndex];
    return { cell: cell, parity: stream != null ? stream : (block + cellIndex) % 2, block: block, n: n, orderIndex: (block + (cell === "control-opposite" ? 3 : 0)) % 6 };
  };
  D.parseCell = function (cell) { var x = cell.split("-"); return { group: x[0], rule: x[1] }; };

  /* ---------- whole plans ---------- */
  function seedFor(o, what) { return o.studySeed + ":" + o.part + ":" + o.participant + ":" + what; }
  function flashTest(pool, alloc, o, name) {
    var rnd = D.rng(seedFor(o, name));
    var T = D.buildFlash({ pool: pool, alloc: alloc, rnd: rnd, same: [20, 40, 20], diff: { Af: 20, Ar: 20, Bf: 20, Br: 20 }, parity: o.parity, scheme: o.scheme });
    return D.cutRuns(D.dealRuns(T, rnd, o.parity, o.dual, 8), o.speed);
  }
  function practice(pool, alloc, o) {
    var rnd = D.rng(seedFor(o, "practice"));
    return D.addFirstTurns(D.shuffle(D.buildFlash({ pool: pool, alloc: alloc, rnd: rnd, same: [2, 4, 2], diff: { Af: 2, Ar: 2, Bf: 2, Br: 2 }, parity: o.parity, scheme: o.scheme }), rnd), rnd);      // all 16; the shorter versions are cut later
  }
  function reminders(practiceList, o, name) {      // practice layouts serve again as reminders: two same, one of each kind of change
    var rnd = D.rng(seedFor(o, name)), want = { same: 2, A: 1, B: 1 }, got = { same: 0, A: 0, B: 0 };
    var T = D.shuffle(practiceList, rnd).filter(function (t) { return got[t.kind]++ < want[t.kind]; }).map(function (t) { return { kind: t.kind, dir: t.dir, p1: t.p1, p2: t.p2, turn: t.turn, L: t.L }; });
    return D.addFirstTurns(T, rnd);
  }
  function learning(pool, alloc, o, n, blocks) {
    var T = D.buildLearning({ pool: pool, alloc: alloc, rnd: D.rng(seedFor(o, "learning")), n: n, blocks: blocks, clearTurns: o.controlVersion === "v1" && o.part === "main" });
    return D.cutPer(T, "block", o.speed, 4, 1);
  }

  /* o: { part, participant, cell (or null before assignment), parity, orderIndex, studySeed, speed: full|short|quick, dual: bool, scheme: standard|easier, controlVersion: v2|v1 } */
  D.plan = function (pool, o) {
    var alloc = new D.Allocator(pool, D.rng(seedFor(o, "layouts"))), c = D.parseCell(o.cell || "unassigned-none"), P = { part: o.part, cell: o.cell || null, group: c.group, rule: c.rule, parity: o.parity };
    // Nothing before assignment depends on the cell, so the main study builds this twice: once at the start (cell not yet known) and once after flash test 1.
    var quick = function (list, a, b) { return D.cutList(list, o.speed, a, b); };
    if (o.part !== "labpilot") P.sets = D.cutPer(D.buildSets({ alloc: alloc, rnd: D.rng(seedFor(o, "sets")), perSet: 12 }), "set", o.speed, 3, 1);   // taken first, so the layouts set 2 needs are still there (the lab pilot has no end drawings)
    if (o.part === "online") {
      P.learning = learning(pool, alloc, o, 192, 4);
    } else if (o.part === "labpilot") {
      P.practice = quick(practice(pool, alloc, o), 6, 3);
      var rs = D.rng(seedFor(o, "staircase"));
      var sa = D.buildFlash({ pool: pool, alloc: alloc, rnd: rs, same: [15, 15, 0], diff: { Af: 15, Ar: 15 }, parity: o.parity, scheme: o.scheme }).map(function (t) { t.stream = "A"; return t; });
      var sb = D.buildFlash({ pool: pool, alloc: alloc, rnd: rs, same: [0, 15, 15], diff: { Bf: 15, Br: 15 }, parity: o.parity, scheme: o.scheme }).map(function (t) { t.stream = "B"; return t; });
      P.staircase = quick(D.addFirstTurns(D.shuffle(sa.concat(sb), rs), rs), 24, 8);
      P.block1 = flashTest(pool, alloc, o, "block1");
      P.learning = learning(pool, alloc, o, 96, 2);
      P.block2 = flashTest(pool, alloc, o, "block2");
      var rc = D.rng(seedFor(o, "class"));
      var cls = D.buildFlash({ pool: pool, alloc: alloc, rnd: rc, same: [0, 0, 0], diff: { Af: 20, Ar: 20, Bf: 20, Br: 20 }, parity: o.parity, scheme: o.scheme });
      P.classBlock = D.cutRuns(D.dealRuns(cls, rc, o.parity, o.dual, 4), o.speed);
    } else {
      var practiceAll = practice(pool, alloc, o), r1 = D.rng(seedFor(o, "staircase"));
      var staircaseAll = D.addFirstTurns(D.shuffle(D.buildFlash({ pool: pool, alloc: alloc, rnd: r1, same: [10, 20, 10], diff: { Af: 10, Ar: 10, Bf: 10, Br: 10 }, parity: o.parity, scheme: o.scheme }), r1), r1);
      P.practice = quick(practiceAll, 6, 3); P.staircase = quick(staircaseAll, 24, 8);
      P.flash1 = flashTest(pool, alloc, o, "flash1");
      P.reminders2 = reminders(practiceAll, o, "reminders2");
      P.flash2 = flashTest(pool, alloc, o, "flash2");
      P.learning = learning(pool, alloc, o, 192, 6);
      if (c.group === "control" && o.controlVersion === "v2") P.controlTargets = D.controlBlockOrder(o.orderIndex || 0);
      P.reminders3 = reminders(practiceAll, o, "reminders3");
      P.glance = D.cutPer(D.buildGlance({ alloc: alloc, rnd: D.rng(seedFor(o, "glance")), n: 48 }), "p", o.speed, 4, 1);
      alloc.recycle = D.shuffle(practiceAll.concat(staircaseAll).map(function (t) { return t.L; }), D.rng(seedFor(o, "recycle")));   // practice and staircase layouts come back in flash test 3
      P.flash3 = flashTest(pool, alloc, o, "flash3");
    }
    P.layoutsUsed = alloc.fresh;
    return P;
  };

  /* ---------- the staircase for flash length: shorter after two right answers in a row, longer after one wrong one ---------- */
  D.Staircase = function (o) {
    this.frameMs = o.frameMs; this.n = Math.max(1, Math.round((o.startMs || 300) / o.frameMs)); this.max = Math.max(this.n, Math.round((o.maxMs || 800) / o.frameMs));
    this.run = 0; this.lastMove = 0; this.reversals = []; this.trials = 0;
  };
  D.Staircase.prototype.frames = function () { return this.n; };
  D.Staircase.prototype.update = function (correct) {
    var move = 0; this.trials++;
    if (correct) { if (++this.run >= 2) { move = -1; this.run = 0; } } else { move = 1; this.run = 0; }
    if (!move) return;
    if (this.lastMove && move !== this.lastMove) this.reversals.push(this.n * this.frameMs);     // a turnaround: note the flash length where the direction changed
    this.lastMove = move;
    this.n = move < 0 ? Math.max(1, Math.min(this.n - 1, Math.round(this.n * 0.8))) : Math.min(this.max, Math.max(this.n + 1, Math.round(this.n / 0.8)));
  };
  D.Staircase.prototype.result = function () {
    var last = this.reversals.slice(-4), ms = last.length ? last.reduce(function (s, x) { return s + x; }, 0) / last.length : this.n * this.frameMs;
    return { turnarounds: this.reversals.length, flashMs: ms, settled: this.reversals.length >= 6 && ms >= 50 && ms <= 400, trials: this.trials };   // "settled" as the plan defines it
  };

  /* ---------- scoring (for the experimenter's summary; the analysis itself is done from the trial file) ---------- */
  D.z = function (p) {   // inverse of the normal curve (Acklam's method)
    var a = [-39.69683028665376, 220.9460984245205, -275.9285104469687, 138.357751867269, -30.66479806614716, 2.506628277459239],
      b = [-54.47609879822406, 161.5858368580409, -155.6989798598866, 66.80131188771972, -13.28068155288572],
      c = [-0.007784894002430293, -0.3223964580411365, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783],
      d = [0.007784695709041462, 0.3224671290700398, 2.445134137142996, 3.754408661907416], q, r;
    if (p < 0.02425) { q = Math.sqrt(-2 * Math.log(p)); return (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1); }
    if (p > 1 - 0.02425) { q = Math.sqrt(-2 * Math.log(1 - p)); return -(((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1); }
    q = p - 0.5; r = q * q;
    return (((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
  };
  /* The plan's score: z(share of changes called different) minus z(share of same trials called different), with half a trial added to each count and one to each total. */
  D.dprime = function (hits, nChange, falseAlarms, nSame) { return D.z((hits + 0.5) / (nChange + 1)) - D.z((falseAlarms + 0.5) / (nSame + 1)); };
  D.scoreFlash = function (rows) {
    function one(sel) {
      var r = rows.filter(sel), n = { same: 0, A: 0, B: 0 }, d = { same: 0, A: 0, B: 0 }, right = 0;
      r.forEach(function (x) { n[x.kind]++; if (x.response === "different") d[x.kind]++; if (x.correct) right++; });
      if (!r.length) return null;
      var o = { trials: r.length, shareRight: right / r.length, sameCalledDifferent: n.same ? d.same / n.same : null, A_calledDifferent: n.A ? d.A / n.A : null, B_calledDifferent: n.B ? d.B / n.B : null };
      o.dA = n.A && n.same ? D.dprime(d.A, n.A, d.same, n.same) : null; o.dB = n.B && n.same ? D.dprime(d.B, n.B, d.same, n.same) : null;
      o.AminusB = o.dA != null && o.dB != null ? o.dA - o.dB : null;
      return o;
    }
    var s = { all: one(function () { return true; }), speaking: one(function (x) { return x.dual === "speak"; }), tapping: one(function (x) { return x.dual === "tap"; }) };
    s.sorterFlag = s.all ? D.sorterFlag(s.all) : null;
    return s;
  };
  /* The plan's sorter screen: one kind of change called "different" at most 10 points more often than same trials, and the other kind at least 30 points more. */
  D.sorterFlag = function (s) {
    if (s.A_calledDifferent == null || s.B_calledDifferent == null || s.sameCalledDifferent == null) return null;
    var a = s.A_calledDifferent - s.sameCalledDifferent, b = s.B_calledDifferent - s.sameCalledDifferent;
    return (a <= 0.10 && b >= 0.30) || (b <= 0.10 && a >= 0.30);
  };
  /* When someone got the rule: the start of their first 12 right in a row that includes 4 members (trial number, counting from 1), or null. */
  D.learnedAt = function (rows) {
    for (var i = 0; i + 12 <= rows.length; i++) {
      var ok = true, members = 0;
      for (var j = i; j < i + 12; j++) { if (!rows[j].correct) { ok = false; break; } if (rows[j].member) members++; }
      if (ok && members >= 4) return i + 1;
    }
    return null;
  };
  /* The end drawings: right answers in each of the four sets, and the plan's pass mark (9 or more right in every set). */
  D.scoreSets = function (rows) {
    var right = { 1: 0, 2: 0, 3: 0, 4: 0 }, n = { 1: 0, 2: 0, 3: 0, 4: 0 };
    rows.forEach(function (x) { n[x.set]++; if (x.correct) right[x.set]++; });
    var full = [1, 2, 3, 4].every(function (k) { return n[k] === 12; });
    return { right: right, of: n, pass: full ? [1, 2, 3, 4].every(function (k) { return right[k] >= 9; }) : null };
  };

  if (typeof module !== "undefined" && module.exports) module.exports = D;
  root.TOS = root.TOS || {}; root.TOS.design = D;
})(typeof window !== "undefined" ? window : globalThis);
