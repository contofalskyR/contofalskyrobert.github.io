/* Told or shown on real molecules: how a molecule, its mask and the picture of the three versions are put on a canvas.
   Loaded after draw.js. A molecule (see tools/prepare_pool_mol.py) is in bond lengths, with the group's carbon at (0, 0) and y pointing up.
   version: 1 alcohol, 2 aldehyde, 3 carboxylic acid, 4 methyl ester.  k = the turn round the group's carbon, in steps of 60 degrees. Letters stay upright.
   The look follows the GOHR drawing code (RDKit with a line of 8, letters of 34, bonds 66 pixels long): the same proportions, letter outlines, colours and
   rules for where an H goes. One difference on purpose: the group's C=O is always drawn as a centred pair of lines, so the aldehyde and the acid differ only by the O-H.
   PROPOSED, NOT ADOPTED. */
(function (root) {
  "use strict";
  var TOS = root.TOS = root.TOS || {}, Draw = TOS.draw;
  var LINE = 8 / 66, EM = 34 / 66, PAIR = 0.15, PAD = 0.037, SUB = 0.66, SHORT = 0.0866, BACK = 0.044, TIGHT = 0.03, VERT = Math.tan(70 * Math.PI / 180);
  var COLOURS = { O: "#FF0000", N: "#0000FF", S: "#CCCC00" }, G = null, paths = {}, boxes = {};
  Draw.molLook = { line: LINE, em: EM, pair: PAIR };
  Draw.setGlyphs = function (g) { G = g; paths = {}; boxes = {}; };
  function glyph(ch) { return paths[ch] || (paths[ch] = new Path2D(G[ch].d)); }
  function parse(code) { var m = /^([A-Z][a-z]?)(H(\d*))?$/.exec(code); return m ? { sym: m[1], h: m[2] ? (m[3] ? Number(m[3]) : 1) : 0 } : { sym: code, h: 0 }; }

  /* The letters of one label: where each goes (pen position x, baseline y, size factor k), in font units from the atom, y down. hw, hh: half the symbol's width and height.
     side: "E" the H follows the symbol, "W" it comes before it, "N" above, "S" below, as RDKit decides it from where the atom's bonds lead. */
  function label(code, side) {
    var p = parse(code), cap = G.H.box[3], sb = G[p.sym].box, x0 = -(sb[0] + sb[2]) / 2, base = cap / 2, tight = TIGHT * G.em, items = [{ ch: p.sym, x: x0, y: base, k: 1 }];
    if (p.h) {
      var hb = G.H.box, digit = p.h > 1 ? String(p.h) : "", pen;
      if (side === "N" || side === "S") {
        var hy = base + (side === "N" ? -1.1 : 1.1) * cap; pen = -(hb[0] + hb[2]) / 2; items.push({ ch: "H", x: pen, y: hy, k: 1 });
        if (digit) items.push({ ch: digit, x: pen + G.H.adv, y: hy + 0.5 * cap, k: SUB });
      } else if (side === "W") {
        pen = x0;
        if (digit) { pen -= G[digit].adv * SUB; items.push({ ch: digit, x: pen, y: base + 0.5 * cap, k: SUB }); }
        pen -= G.H.adv - tight; items.push({ ch: "H", x: pen, y: base, k: 1 });
      } else {
        pen = x0 + G[p.sym].adv - tight; items.push({ ch: "H", x: pen, y: base, k: 1 });
        if (digit) items.push({ ch: digit, x: pen + G.H.adv, y: base + 0.5 * cap, k: SUB });
      }
    }
    return { items: items, hw: (sb[2] - sb[0]) / 2, hh: (sb[3] - sb[1]) / 2, sym: p.sym };
  }
  function sideOf(i, X, Y, nb) {
    var sx = 0, sy = 0, list = nb[i], j;
    if (!list.length) return "E";
    for (j = 0; j < list.length; j++) { sx += X[list[j]] - X[i]; sy += Y[list[j]] - Y[i]; }
    var slope = Math.abs(sx) > 1e-4 ? sy / sx : 1000, o = Math.abs(slope) <= VERT ? (sx > 0 ? "W" : "E") : (sy > 0 ? "N" : "S");
    return (o === "N" || o === "S") && list.length === 1 ? "E" : o;
  }
  /* Everything needed to draw one version at one turn, in bond lengths and screen directions (x right, y down), relative to the group's carbon. */
  function prepare(M, version, k) {
    var ver = M.v[version - 1], A = ver[0], B = ver[1], n = A.length / 3, a = k * Math.PI / 3, c = Math.cos(a), s = Math.sin(a), X = new Array(n), Y = new Array(n), nb = [], lab = new Array(n), i;
    for (i = 0; i < n; i++) { X[i] = A[3 * i] * c - A[3 * i + 1] * s; Y[i] = -(A[3 * i] * s + A[3 * i + 1] * c); nb.push([]); }
    for (i = 0; i < B.length; i += 3) { nb[B[i]].push(B[i + 1]); nb[B[i + 1]].push(B[i]); }
    for (i = 0; i < n; i++) lab[i] = A[3 * i + 2] ? label(A[3 * i + 2], sideOf(i, X, Y, nb)) : null;
    return { X: X, Y: Y, nb: nb, lab: lab, B: B, n: n };
  }
  /* The box round a drawing, letters and line width included, in bond lengths from the group's carbon. */
  Draw.molBox = function (M, version, k) {
    var key = M.i + ":" + version + ":" + k; if (boxes[key]) return boxes[key];
    var P = prepare(M, version, k), u = EM / G.em, x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, i;
    function grow(xa, ya, xb, yb) { if (xa < x0) x0 = xa; if (xb > x1) x1 = xb; if (ya < y0) y0 = ya; if (yb > y1) y1 = yb; }
    for (i = 0; i < P.n; i++) {
      grow(P.X[i] - LINE / 2, P.Y[i] - LINE / 2, P.X[i] + LINE / 2, P.Y[i] + LINE / 2);
      if (P.lab[i]) P.lab[i].items.forEach(function (g) { var b = G[g.ch].box; grow(P.X[i] + (g.x + b[0] * g.k) * u, P.Y[i] + (g.y - b[3] * g.k) * u, P.X[i] + (g.x + b[2] * g.k) * u, P.Y[i] + (g.y - b[1] * g.k) * u); });
    }
    return (boxes[key] = { x0: x0, x1: x1, y0: y0, y1: y1, w: x1 - x0, h: y1 - y0, mx: (x0 + x1) / 2, my: (y0 + y1) / 2 });
  };
  function drawLabel(ctx, L, x, y, s, colour) {
    ctx.fillStyle = colour;
    L.items.forEach(function (g) { ctx.save(); ctx.translate(x + g.x * s, y + g.y * s); ctx.scale(g.k * s, -g.k * s); ctx.fill(glyph(g.ch)); ctx.restore(); });
  }
  /* Draw one molecule. centre: "core" puts the group's carbon at (cx, cy); "drawing" puts the middle of the whole drawing there. mono: all black instead of the GOHR colours. */
  Draw.mol = function (ctx, M, version, k, cx, cy, px, centre, mono) {
    var P = prepare(M, version, k), X = P.X, Y = P.Y, B = P.B, lab = P.lab, s = EM * px / G.em, ox = cx, oy = cy, col = [], i;
    if (centre === "drawing") { var bx = Draw.molBox(M, version, k); ox = cx - bx.mx * px; oy = cy - bx.my * px; }
    for (i = 0; i < P.n; i++) col.push(!lab[i] || mono ? Draw.INK : (COLOURS[lab[i].sym] || Draw.INK));
    function clear(i, ux, uy) {       // how far from atom i, going along (ux, uy), a line must start to stay clear of the atom's letter
      if (!lab[i]) return 0;
      return Math.min(Math.abs(ux) > 1e-6 ? lab[i].hw * s / Math.abs(ux) : 1e9, Math.abs(uy) > 1e-6 ? lab[i].hh * s / Math.abs(uy) : 1e9) + PAD * px;
    }
    function sameSide(at, other, nx, ny) { return P.nb[at].some(function (w) { return w !== other && (X[w] - X[at]) * nx + (Y[w] - Y[at]) * ny > 0.05; }); }
    function stroke(xa, ya, xb, yb, colour) { ctx.strokeStyle = colour; ctx.beginPath(); ctx.moveTo(ox + xa, oy + ya); ctx.lineTo(ox + xb, oy + yb); ctx.stroke(); }
    ctx.save(); ctx.lineWidth = Math.max(1, LINE * px); ctx.lineCap = "butt";
    for (i = 0; i < B.length; i += 3) {
      var p = B[i], q = B[i + 1], kind = B[i + 2], xa = X[p] * px, ya = Y[p] * px, xb = X[q] * px, yb = Y[q] * px, len = Math.hypot(xb - xa, yb - ya), ux = (xb - xa) / len, uy = (yb - ya) / len;
      var nx = uy, ny = -ux, tp = clear(p, ux, uy), tq = clear(q, -ux, -uy), lines;      // (nx, ny): the left of p->q as the data file sees it
      if (kind === 1) lines = [[0, 0, 0]];
      else if (kind === 2) lines = [[PAIR / 2, lab[p] ? 0 : -BACK, lab[q] ? 0 : -BACK], [-PAIR / 2, lab[p] ? 0 : -BACK, lab[q] ? 0 : -BACK]];
      else { var sg = kind === 3 ? 1 : -1; lines = [[0, 0, 0], [sg * PAIR, sameSide(p, q, sg * nx, sg * ny) ? SHORT : 0, sameSide(q, p, sg * nx, sg * ny) ? SHORT : 0]]; }
      for (var j = 0; j < lines.length; j++) {
        var off = lines[j][0] * px, a0 = tp + lines[j][1] * px, a1 = len - tq - lines[j][2] * px, mid = len / 2;
        if (a1 <= a0) continue;
        var bxp = xa + nx * off, byp = ya + ny * off;
        if (col[p] === col[q]) stroke(bxp + ux * a0, byp + uy * a0, bxp + ux * a1, byp + uy * a1, col[p]);
        else {
          if (a0 < mid) stroke(bxp + ux * a0, byp + uy * a0, bxp + ux * Math.min(mid, a1), byp + uy * Math.min(mid, a1), col[p]);
          if (a1 > mid) stroke(bxp + ux * Math.max(mid, a0), byp + uy * Math.max(mid, a0), bxp + ux * a1, byp + uy * a1, col[q]);
        }
      }
    }
    ctx.fillStyle = Draw.INK;
    for (i = 0; i < P.n; i++) if (!lab[i] && P.nb[i].length) { ctx.beginPath(); ctx.arc(ox + X[i] * px, oy + Y[i] * px, Math.max(0.5, LINE * px / 2), 0, 2 * Math.PI); ctx.fill(); }     // round off the corners where lines meet
    for (i = 0; i < P.n; i++) if (lab[i]) drawLabel(ctx, lab[i], ox + X[i] * px, oy + Y[i] * px, s, col[i]);
    ctx.restore();
    return { ox: ox, oy: oy };
  };
  /* A mask for molecules: bond-length lines at random places and angles, some of them doubled, and letters of the kinds the drawings use.
     half: half the mask's width in bond lengths. perSquare, letters: how many lines and how many labels in a square one bond wide. */
  Draw.maskMol = function (ctx, cx, cy, px, rnd, half, perSquare, letters, mono) {
    var area = 4 * half * half, n = Math.round(perSquare * area), m = Math.round(letters * area), i, kinds = ["O", "OH", "O", "OH", "N", "NH2", "S", "NH", "SH"], sides = ["E", "W", "E", "W", "S"];
    ctx.save(); ctx.strokeStyle = Draw.INK; ctx.lineWidth = Math.max(1, LINE * px); ctx.lineCap = "round"; ctx.beginPath();
    for (i = 0; i < n; i++) {
      var x = (rnd() * 2 - 1) * half, y = (rnd() * 2 - 1) * half, a = rnd() * Math.PI, dx = Math.cos(a) * 0.5, dy = Math.sin(a) * 0.5, twin = rnd() < 0.15;
      ctx.moveTo(cx + (x - dx) * px, cy + (y - dy) * px); ctx.lineTo(cx + (x + dx) * px, cy + (y + dy) * px);
      if (twin) { ctx.moveTo(cx + (x - dx - dy * 2 * PAIR) * px, cy + (y - dy + dx * 2 * PAIR) * px); ctx.lineTo(cx + (x + dx - dy * 2 * PAIR) * px, cy + (y + dy + dx * 2 * PAIR) * px); }
    }
    ctx.stroke();
    for (i = 0; i < m; i++) {
      var code = kinds[Math.floor(rnd() * kinds.length)], L = label(code, sides[Math.floor(rnd() * sides.length)]);
      drawLabel(ctx, L, cx + (rnd() * 2 - 1) * half * px, cy + (rnd() * 2 - 1) * half * px, EM * px / G.em, mono ? Draw.INK : (COLOURS[L.sym] || Draw.INK));
    }
    ctx.restore();
  };
  /* The molecule used in the picture of the three versions: a small, plain one. */
  Draw.exampleMolecule = function (pool) { return pool.filter(function (M) { return M.n === "hexanoic acid"; })[0] || pool[Math.min(5, pool.length - 1)]; };
  /* The picture of the three versions: one molecule three times, as alcohol, aldehyde and acid, with no names on it. */
  Draw.threeVersions = function (canvas, pool, mono, M) {
    M = M || Draw.exampleMolecule(pool);
    var dpr = root.devicePixelRatio || 1, w = canvas.clientWidth || 720, ctx = canvas.getContext("2d"), wide = 0, tall = 0, v;
    for (v = 1; v <= 3; v++) { var b = Draw.molBox(M, v, 0); wide = Math.max(wide, b.w); tall = Math.max(tall, b.h); }
    var px = Math.min(44, (w / 3 - 16) / wide), h = Math.round(tall * px + 28);
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); canvas.style.height = h + "px"; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); Draw.clear(ctx, w, h);
    var b3 = Draw.molBox(M, 3, 0);
    for (v = 1; v <= 3; v++) Draw.mol(ctx, M, v, 0, (v - 0.5) * w / 3 - b3.mx * px, h / 2 - b3.my * px, px, "core", mono);     // the three share one place for every shared atom
  };
})(window);
