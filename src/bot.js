// Bot rakipler. Yalnızca kendi elini, kendi biletlerini ve herkesin gördüğü bilgileri kullanır.
(function () {
  const E = typeof module !== 'undefined' ? require('./engine.js') : globalThis.DA;
  const { MAP, COLORS, LOCO, POINTS } = E;
  const CITIES = Object.keys(MAP.cities);
  const ID = Object.fromEntries(CITIES.map((c, i) => [c, i])), V = CITIES.length;
  const ADJ = CITIES.map(() => []);
  MAP.routes.forEach((r, i) => { ADJ[ID[r.a]].push([ID[r.b], i]); ADJ[ID[r.b]].push([ID[r.a], i]); });

  // Her hattın bu oyuncuya maliyeti: kendi hattı 0, kapalı hat sonsuz
  function costs(s, pi) {
    const few = s.players.length <= 3;
    return MAP.routes.map((r, i) => {
      const o = s.owners[i];
      if (o.includes(pi)) return 0;
      if (few ? o.some(x => x !== null) : o.every(x => x !== null)) return Infinity;
      return r.len + (r.type === 'tunel' ? .5 : 0) + r.loco * .8;
    });
  }
  function path(cost, from, to, free) { // Dijkstra
    const a = ID[from], b = ID[to], d = new Float64Array(V).fill(Infinity), via = new Int16Array(V), prev = new Int16Array(V), done = new Uint8Array(V);
    d[a] = 0;
    for (;;) {
      let c = -1, m = Infinity; for (let x = 0; x < V; x++) if (!done[x] && d[x] < m) { m = d[x]; c = x; }
      if (c < 0) return null;
      if (c === b) break;
      done[c] = 1;
      for (const [n, i] of ADJ[c]) { const w = m + (free && free.has(i) ? 0 : cost[i]); if (w < d[n]) { d[n] = w; via[n] = i; prev[n] = c; } }
    }
    const used = []; for (let c = b; c !== a; c = prev[c]) used.push(via[c]);
    return { cost: d[b], used };
  }
  function perms(a) { return a.length < 2 ? [a] : a.flatMap((x, i) => perms([...a.slice(0, i), ...a.slice(i + 1)]).map(p => [x, ...p])); }
  // Biletlerin hepsini bağlayan ucuz bir hat kümesi
  function plan(cost, pairs) {
    const open = pairs.filter(([a, b]) => path(cost, a, b));
    const orders = open.length <= 4 ? perms(open) : [open, [...open].reverse()];
    let best = null;
    for (const o of orders) {
      const set = new Set();
      for (const [a, b] of o) for (const i of path(cost, a, b, set).used) set.add(i);
      let trains = 0, total = 0; for (const i of set) if (cost[i] > 0) { trains += MAP.routes[i].len; total += cost[i]; }
      if (!best || total < best.total) best = { set, trains, total };
    }
    return { set: best ? best.set : new Set(), trains: best ? best.trains : 0, lost: pairs.length - open.length };
  }
  const pairOf = t => [MAP.tickets[t].a, MAP.tickets[t].b];

  function chooseTickets(s, pi, level) {
    const p = s.players[pi], o = p.offer, cost = costs(s, pi);
    const held = p.tickets.filter(t => !E.ticketDone(s, pi, t)).map(pairOf);
    const base = plan(cost, held).trains, limit = p.trains - (level === 'usta' ? 5 : 2);
    let best = null;
    for (let m = 1; m < 1 << o.ids.length; m++) {
      const ids = o.ids.filter((_, i) => m >> i & 1); if (ids.length < o.min) continue;
      const q = plan(cost, [...held, ...ids.map(pairOf)]);
      const pts = ids.reduce((a, t) => a + (path(cost, ...pairOf(t)) ? 1 : -1) * MAP.tickets[t].pts, 0);
      const extra = q.trains - base;
      let v = pts - extra * (level === 'usta' ? .45 : .8);
      if (q.trains > limit) v = -200 - (q.trains - limit) * 3 - ids.reduce((a, t) => a + MAP.tickets[t].pts, 0);
      if (!best || v > best.v) best = { v, ids };
    }
    return { type: 'keep', ids: best.ids };
  }

  function decide(s, random = Math.random) {
    const pi = s.turn, p = s.players[pi], usta = p.level !== 'acemi';
    if (p.offer) return chooseTickets(s, pi, p.level);
    if (s.sub?.kind === 'tunnel') return { type: E.tunnelExtra(s) ? 'tunnelPay' : 'tunnelQuit' };

    const cost = costs(s, pi), lastTurn = s.finalLeft !== null, minOther = Math.min(...s.players.filter((_, i) => i !== pi).map(x => x.trains));
    let todo = p.tickets.filter(t => !E.ticketDone(s, pi, t) && path(cost, ...pairOf(t))).sort((a, b) => MAP.tickets[b].pts - MAP.tickets[a].pts);
    let q = plan(cost, todo.map(pairOf));
    while (q.trains > p.trains && todo.length) { // sığmayan planda en verimsiz bileti bırak
      let pick = 0, bv = Infinity;
      todo.forEach((t, i) => { const v = MAP.tickets[t].pts / (path(cost, ...pairOf(t)).cost + .1); if (v < bv) { bv = v; pick = i; } });
      todo.splice(pick, 1); q = plan(cost, todo.map(pairOf));
    }
    if (usta && !q.trains && !lastTurn) { // biletler bitti: ucuza tamamlanacak ekspres var mı?
      let b = null;
      MAP.expresses.forEach((x, e) => {
        if (E.expressDone(s, pi, e)) return;
        const y = plan(cost, x.stops.slice(1).map((c, i) => [x.stops[i], c]));
        if (!y.lost && y.trains <= Math.min(p.trains, 9, minOther) && (!b || y.trains < b.trains)) b = y;
      });
      if (b) q = b;
    }
    const wanted = [...q.set].filter(i => cost[i] > 0);

    // Planın renk ihtiyacı
    const need = Object.fromEntries(COLORS.map(c => [c, 0]));
    for (const i of wanted) {
      const r = MAP.routes[i], cs = r.colors.filter((c, k) => c !== 'gri' && !E.slotState(s, pi, i, k)).sort((a, b) => p.hand[b] - p.hand[a]);
      if (cs[0]) need[cs[0]] += r.len;
    }
    const able = s.sub ? [] : E.claimable(s, pi);
    const bestPay = (rid, k) => {
      let b = null;
      for (const pay of E.payments(s, pi, rid, k)) {
        const gray = MAP.routes[rid].colors[k] === 'gri';
        const steal = usta && gray && pay.color ? Math.max(0, pay.n - Math.max(0, p.hand[pay.color] - need[pay.color])) : 0;
        const v = -pay.locos * 1.3 - steal * .9; if (!b || v > b.v) b = { v, pay };
      }
      return b;
    };
    const claim = ([rid, k], pay) => ({ type: 'claim', rid, k, pay });

    if (!usta && able.length && random() < .22) { const c = able[Math.floor(random() * able.length)]; return claim(c, bestPay(...c).pay); }

    let best = null;
    for (const c of able) {
      const [rid, k] = c, r = MAP.routes[rid], b = bestPay(rid, k); let v;
      if (wanted.includes(rid)) {
        const alt = cost.slice(); alt[rid] = Infinity;
        const d = path(alt, r.a, r.b), detour = usta ? Math.min(9, (d ? d.cost : 20) - cost[rid]) : 3;
        const free = r.colors.filter((_, j) => !E.slotState(s, pi, rid, j)).length;
        v = 6 + detour * .5 / free + POINTS[r.len] * .4 + b.v;
      } else if (lastTurn || !wanted.length || minOther <= 4) {
        v = POINTS[r.len] + b.v * (lastTurn ? 0 : 1) - (wanted.length && !lastTurn ? 8 : 0) - (p.trains - r.len < q.trains ? 20 : 0);
        if (!lastTurn && r.len < 3 && p.trains > 6) v -= 4;
      } else continue;
      if (!best || v > best.v) best = { v, a: claim(c, b.pay) };
    }
    if (lastTurn) {
      // son tur: bilet tamamlayan hamle puandan önce gelir
      let top = null;
      for (const c of able) {
        const o = s.owners[c[0]]; o[c[1]] = pi;
        const gain = p.tickets.reduce((a, t) => a + (E.ticketDone(s, pi, t) ? 2 * MAP.tickets[t].pts : 0), 0) + MAP.expresses.reduce((a, x, e) => a + (E.expressDone(s, pi, e) ? x.pts : 0), 0) + POINTS[MAP.routes[c[0]].len];
        o[c[1]] = null; if (!top || gain > top.gain) top = { gain, c };
      }
      if (top) return claim(top.c, bestPay(...top.c).pay);
    }
    if (best && best.v > 0 && !s.sub) return best.a;

    if (usta && !s.sub && !wanted.length && s.tickets.length && p.trains >= 11 && minOther >= 9 && p.tickets.length < 7) return { type: 'tickets' };

    // Kart çekme: hedef hatlara en çok yarayan renk
    let targets = wanted;
    if (!targets.length) targets = MAP.routes.map((_, i) => i).filter(i => cost[i] > 0 && cost[i] < Infinity && MAP.routes[i].len <= p.trains)
      .sort((a, b) => MAP.routes[b].len - MAP.routes[a].len).slice(0, 4);
    const w = Object.fromEntries(COLORS.map(c => [c, 0])); let wantLoco = 0;
    for (const i of targets) MAP.routes[i].colors.forEach((c, k) => {
      if (E.slotState(s, pi, i, k)) return;
      const len = MAP.routes[i].len;
      if (MAP.routes[i].loco > p.hand.lok) wantLoco++;
      if (c === 'gri') { const m = COLORS.slice().sort((a, b) => (p.hand[b] - need[b]) - (p.hand[a] - need[a]))[0]; if (p.hand[m] < need[m] + len) w[m] += .6; }
      else if (p.hand[c] < need[c] || !wanted.length) w[c] += 1 + 1 / Math.max(1, len - p.hand[c]);
    });
    let pick = -1, pv = .5;
    s.open.forEach((c, i) => { if (c && c !== LOCO && w[c] > pv) { pv = w[c]; pick = i; } });
    if (!s.sub && s.open.includes(LOCO)) {
      const near = targets.some(i => MAP.routes[i].colors.some((_, k) => !E.slotState(s, pi, i, k) && E.shortage(s, pi, i, k).total === 1));
      if (wantLoco || (near && pick < 0)) return { type: 'open', i: s.open.indexOf(LOCO) };
    }
    if (pick >= 0) return { type: 'open', i: pick };
    if (E.cardsLeft(s)) return { type: 'deck' };
    const any = s.open.findIndex(c => c && (!s.sub || c !== LOCO));
    if (any >= 0) return { type: 'open', i: any };
    if (able.length) return claim(able[0], bestPay(...able[0]).pay);
    if (s.tickets.length) return { type: 'tickets' };
    return { type: 'pass' };
  }
  const B = { decide, plan, costs, path };
  if (typeof module !== 'undefined') module.exports = B; else globalThis.DA_BOT = B;
})();
