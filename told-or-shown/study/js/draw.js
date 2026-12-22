/* Told or shown: how drawings, masks and the dot are put on a canvas.
   A layout (see tools/prepare_pool.py) is in units of one line length, centred on the middle of the core, y pointing up.
   place = where the tick sits (1 next to the join, 2 one corner further, 3 opposite). k = the turn round the core, in steps of 60 degrees. */
(function (root) {
  "use strict";
  var TOS = root.TOS = root.TOS || {};
  var Draw = {};
  Draw.INK = "#000000"; Draw.PAPER = "#ffffff";

  /* The drawing's points after the turn, in screen directions (x right, y down), still in line lengths and still centred on the core.
     The last two numbers are the far end of the tick. */
  Draw.points = function (L, place, k) {
    var a = k * Math.PI / 3, c = Math.cos(a), s = Math.sin(a), n = L.p.length / 2, out = new Float64Array(2 * n + 2), i, x, y;
    for (i = 0; i < n; i++) { x = L.p[2 * i]; y = L.p[2 * i + 1]; out[2 * i] = x * c - y * s; out[2 * i + 1] = -(x * s + y * c); }
    x = L.t[2 * (place - 1)]; y = L.t[2 * (place - 1) + 1]; out[2 * n] = x * c - y * s; out[2 * n + 1] = -(x * s + y * c);
    return out;
  };
  /* Middle of the box round the whole turned drawing, relative to the middle of the core, and half its width and height. In line lengths. */
  Draw.box = function (pts) {
    var x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (var i = 0; i < pts.length; i += 2) { if (pts[i] < x0) x0 = pts[i]; if (pts[i] > x1) x1 = pts[i]; if (pts[i + 1] < y0) y0 = pts[i + 1]; if (pts[i + 1] > y1) y1 = pts[i + 1]; }
    return { mx: (x0 + x1) / 2, my: (y0 + y1) / 2, hw: (x1 - x0) / 2, hh: (y1 - y0) / 2 };
  };
  Draw.lineWidth = function (px) { return Math.max(1.5, px / 30); };       // 2 pixels at the plan's 60 pixels per line

  /* Draw one layout. centre: "core" puts the middle of the core at (cx, cy); "drawing" puts the middle of the whole drawing there. */
  Draw.layout = function (ctx, L, place, k, cx, cy, px, centre) {
    var pts = Draw.points(L, place, k), n = L.p.length / 2, ox = cx, oy = cy, i;
    if (centre === "drawing") { var b = Draw.box(pts); ox = cx - b.mx * px; oy = cy - b.my * px; }
    ctx.save(); ctx.strokeStyle = Draw.INK; ctx.lineWidth = Draw.lineWidth(px); ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.beginPath();
    for (i = 0; i < L.b.length; i += 2) { var a = L.b[i], c = L.b[i + 1]; ctx.moveTo(ox + pts[2 * a] * px, oy + pts[2 * a + 1] * px); ctx.lineTo(ox + pts[2 * c] * px, oy + pts[2 * c + 1] * px); }
    var corner = L.c[place]; ctx.moveTo(ox + pts[2 * corner] * px, oy + pts[2 * corner + 1] * px); ctx.lineTo(ox + pts[2 * n] * px, oy + pts[2 * n + 1] * px);     // the tick
    ctx.stroke(); ctx.restore();
    return { ox: ox, oy: oy };
  };
  /* A mask: short lines, one line length each, at random places and angles, as dense as in the plan's picture (230 lines in a square 9.2 lines wide). */
  Draw.mask = function (ctx, cx, cy, px, rnd, halfWidth, perSquare) {
    var n = Math.round(perSquare * 4 * halfWidth * halfWidth);
    ctx.save(); ctx.strokeStyle = Draw.INK; ctx.lineWidth = Draw.lineWidth(px); ctx.lineCap = "round"; ctx.beginPath();
    for (var i = 0; i < n; i++) {
      var x = (rnd() * 2 - 1) * halfWidth, y = (rnd() * 2 - 1) * halfWidth, a = rnd() * Math.PI, dx = Math.cos(a) * 0.5, dy = Math.sin(a) * 0.5;
      ctx.moveTo(cx + (x - dx) * px, cy + (y - dy) * px); ctx.lineTo(cx + (x + dx) * px, cy + (y + dy) * px);
    }
    ctx.stroke(); ctx.restore();
  };
  Draw.dot = function (ctx, cx, cy) { ctx.save(); ctx.fillStyle = Draw.INK; ctx.beginPath(); ctx.arc(cx, cy, 4, 0, 2 * Math.PI); ctx.fill(); ctx.restore(); };
  Draw.clear = function (ctx, w, h) { ctx.save(); ctx.fillStyle = Draw.PAPER; ctx.fillRect(0, 0, w, h); ctx.restore(); };
  Draw.text = function (ctx, str, x, y, o) {
    o = o || {}; ctx.save(); ctx.fillStyle = o.color || "#555555"; ctx.font = (o.weight || "500") + " " + (o.size || 20) + "px " + (o.font || "system-ui, -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif");
    ctx.textAlign = o.align || "center"; ctx.textBaseline = "middle"; ctx.fillText(str, x, y); ctx.restore();
  };
  /* The layout used in the picture of the three places: a middling one, picked much as the plan's own picture script picks it. */
  Draw.exampleLayout = function (pool) {
    var counts = pool.map(function (L) { return L.p.length / 2; }).sort(function (a, b) { return a - b; }), med = (counts[counts.length / 2 - 1] + counts[counts.length / 2]) / 2, best = null, bestScore = Infinity;
    pool.forEach(function (L) { if (L.r >= 5.5) return; var s = Math.abs(L.p.length / 2 - med) + Math.abs(L.r - 5.2); if (s < bestScore) { bestScore = s; best = L; } });
    return best || pool[0];
  };
  /* The picture of the three places: one layout three times, tick at place 1, 2, 3, with no names on it. */
  Draw.threePlaces = function (canvas, pool, k) {
    var L = Draw.exampleLayout(pool), dpr = root.devicePixelRatio || 1, w = canvas.clientWidth || 720, h = Math.round(w / 3), ctx = canvas.getContext("2d");
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); canvas.style.height = h + "px"; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); Draw.clear(ctx, w, h);
    var px = (w / 3 / 2 - 6) / (L.r + 0.2);
    for (var place = 1; place <= 3; place++) Draw.layout(ctx, L, place, k || 0, (place - 0.5) * w / 3, h / 2, px, "core");
  };
  TOS.draw = Draw;
})(window);
