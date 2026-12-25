// Tahta çizimi: şehir konumları, vagon yuvaları, etiketler ve kıyı çizgisi.
(function () {
  const { MAP } = globalThis.DA;
  const X = l => 40 + (l - 25.7) * 91, Y = l => 70 + (42.2 - l) * 121;
  const P = {}; for (const c in MAP.cities) P[c] = [X(MAP.cities[c][0]), Y(MAP.cities[c][1])];
  const LAND = globalThis.DA_SINIR.TR; // gerçek kıyı ve sınır
  function curve(r) {
    const a = P[r.a], b = P[r.b], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy);
    const m = [(a[0] + b[0]) / 2 - dy / L * r.bend * 2, (a[1] + b[1]) / 2 + dx / L * r.bend * 2];
    const pts = [a], d = [0];
    for (let i = 1; i <= 200; i++) {
      const t = i / 200, u = 1 - t, p = [0, 1].map(k => u * u * a[k] + 2 * t * u * m[k] + t * t * b[k]);
      d.push(d[i - 1] + Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1])); pts.push(p);
    }
    const at = q => {
      let i = 1; while (i < 200 && d[i] < q) i++;
      const A = pts[i - 1], B = pts[i], u = (q - d[i - 1]) / (d[i] - d[i - 1] || 1);
      return [A[0] + (B[0] - A[0]) * u, A[1] + (B[1] - A[1]) * u, Math.atan2(B[1] - A[1], B[0] - A[0])];
    };
    return { len: d[200], at };
  }
  const all = [];
  const SLOTS = MAP.routes.flatMap((r, rid) => {
    const c = curve(r), pad = 15, u = (c.len - 2 * pad) / r.len, w = u - 4;
    return r.colors.map((color, k) => {
      const off = r.colors.length > 1 ? (k ? 10.5 : -10.5) : 0, cars = [];
      for (let i = 0; i < r.len; i++) {
        const [x0, y0, a] = c.at(pad + u * (i + .5)), x = x0 - Math.sin(a) * off, y = y0 + Math.cos(a) * off;
        cars.push({ x, y, a: a * 180 / Math.PI });
        for (let z = -1; z <= 1; z += .5) all.push([x + Math.cos(a) * w / 2 * z, y + Math.sin(a) * w / 2 * z]);
      }
      return { rid, k, color, r, w, cars, mid: c.at(c.len / 2) };
    });
  });
  // Etiketler: vagonlara, şehirlere ve birbirine en az değen konum
  const LABELS = {}, boxes = [], cp = Object.values(P);
  Object.keys(P).sort((a, b) => P[a][0] - P[b][0]).forEach(c => {
    const [x, y] = P[c], w = c.length * 9.6 + 4, h = 18; let best;
    for (const r of [13, 18, 24]) for (let k = 0; k < 16; k++) {
      const a = k * Math.PI / 8, cx = x + Math.cos(a) * (r + w / 2), cy = y + Math.sin(a) * (r + h / 2), b = [cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2];
      let v = (r - 13) * .25; const hit = (p, m) => p[0] > b[0] - m && p[0] < b[2] + m && p[1] > b[1] - m && p[1] < b[3] + m;
      for (const p of all) if (hit(p, 9)) v += 1.5;
      for (const p of cp) if (hit(p, 9)) v += 20;
      for (const o of boxes) if (b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1]) v += 40;
      if (b[0] < 6 || b[2] > 1794) v += 50;
      if (!best || v < best.v) best = { v, b, cx, cy };
    }
    boxes.push(best.b); LABELS[c] = [best.cx, best.cy + 6.5];
  });
  globalThis.DA_GEO = { P, SLOTS, LABELS, LAND, X, Y, POINTS: all, BOXES: boxes };
})();
