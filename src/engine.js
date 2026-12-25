// Anaray kural motoru. Ekrandan bağımsızdır; durum düz JSON'dur ve yalnızca apply() ile değişir.
(function () {
  const MAP = typeof module !== 'undefined' ? require('./map-data.js') : globalThis.DA_MAP;
  const COLORS = ['kirmizi', 'mavi', 'yesil', 'sari', 'turuncu', 'mor', 'siyah', 'beyaz'];
  const LOCO = 'lok';
  const NAMES = { kirmizi: 'kırmızı', mavi: 'mavi', yesil: 'yeşil', sari: 'sarı', turuncu: 'turuncu', mor: 'mor', siyah: 'siyah', beyaz: 'beyaz', lok: 'lokomotif', gri: 'gri' };
  const POINTS = { 1: 1, 2: 2, 3: 4, 4: 7, 5: 10, 6: 15 };
  const RULES = { trains: 40, startCards: 4, perColor: 12, locos: 14, endAt: 2, longest: 10 };

  function rnd(s) { // mulberry32, tohum durumda saklanır
    s.seed = (s.seed + 0x6D2B79F5) | 0;
    let t = s.seed;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  function shuffle(s, a) {
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd(s) * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  const label = r => `${r.a}–${r.b}`;
  function log(s, p, text) { s.log.push({ p, text, n: s.turnNo }); if (s.log.length > 200) s.log.shift(); }

  function drawTop(s) {
    if (!s.deck.length) { s.deck = shuffle(s, s.discard); s.discard = []; }
    return s.deck.pop() || null;
  }
  function refill(s) {
    const fill = () => { for (let i = 0; i < 5; i++) if (!s.open[i]) s.open[i] = drawTop(s); };
    fill();
    for (let tries = 0; tries < 10 && s.open.filter(c => c === LOCO).length >= 3; tries++) {
      const plain = [...s.open, ...s.deck, ...s.discard].filter(c => c && c !== LOCO).length;
      if (plain < 3) break; // yenilemek hiçbir şeyi değiştirmez
      s.discard.push(...s.open.filter(Boolean));
      s.open = [null, null, null, null, null];
      fill();
    }
  }

  function newGame({ players, seed, first }) {
    const s = {
      v: 1, seed: (seed ?? Math.floor(Math.random() * 2 ** 31)) | 0, phase: 'setup', turn: 0, turnNo: 0, sub: null, finalLeft: null, passes: 0,
      deck: [], discard: [], open: [null, null, null, null, null], tickets: [], owners: MAP.routes.map(r => r.colors.map(() => null)), log: [], reveal: null, result: null,
      players: players.map(p => ({ name: p.name, type: p.type, level: p.level || null, trains: RULES.trains, score: 0, hand: Object.fromEntries([...COLORS, LOCO].map(c => [c, 0])), tickets: [], offer: null }))
    };
    for (const c of COLORS) for (let i = 0; i < RULES.perColor; i++) s.deck.push(c);
    for (let i = 0; i < RULES.locos; i++) s.deck.push(LOCO);
    shuffle(s, s.deck);
    for (const p of s.players) for (let i = 0; i < RULES.startCards; i++) p.hand[drawTop(s)]++;
    refill(s);
    s.turn = first ?? Math.floor(rnd(s) * players.length);
    const ids = MAP.tickets.map((_, i) => i);
    const long = shuffle(s, ids.filter(i => MAP.tickets[i].long));
    s.tickets = shuffle(s, ids.filter(i => !MAP.tickets[i].long));
    for (const p of s.players) p.offer = { ids: [long.pop(), s.tickets.pop(), s.tickets.pop(), s.tickets.pop()], min: 2 };
    return s;
  }

  // --- sorgular
  const cardsLeft = s => s.deck.length + s.discard.length;
  const handSize = p => Object.values(p.hand).reduce((a, b) => a + b, 0);

  function slotState(s, pi, rid, k) { // null: alınabilir, yoksa neden metni
    const r = MAP.routes[rid], o = s.owners[rid];
    if (o[k] !== null) return `Bu hat ${s.players[o[k]].name} tarafından alındı.`;
    if (o.length > 1) {
      const other = o[1 - k];
      if (other === pi) return 'Paralel hattın ikisini birden alamazsın.';
      if (other !== null && s.players.length <= 3) return '2–3 kişilik oyunda çift hattın yalnızca biri kullanılır.';
    }
    if (s.players[pi].trains < r.len) return `Yeterli vagonun yok: ${r.len} gerekiyor, ${s.players[pi].trains} kaldı.`;
    return null;
  }
  // Her renk için en az lokomotifle ödeme; ayrıca tamamı lokomotif.
  function payments(s, pi, rid, k) {
    const r = MAP.routes[rid], h = s.players[pi].hand, col = r.colors[k], out = [];
    for (const c of col === 'gri' ? COLORS : [col]) {
      const locos = Math.max(r.loco, r.len - h[c]), n = r.len - locos;
      if (n > 0 && locos <= h.lok) out.push({ color: c, n, locos });
    }
    if (h.lok >= r.len) out.push({ color: null, n: 0, locos: r.len });
    return out.sort((x, y) => x.locos - y.locos || h[y.color] - h[x.color]);
  }
  function shortage(s, pi, rid, k) { // en yakın ödeme seçeneği için eksik kart sayısı
    const r = MAP.routes[rid], h = s.players[pi].hand, col = r.colors[k];
    let best = null;
    for (const c of col === 'gri' ? COLORS : [col]) {
      const ferry = Math.max(0, r.loco - h.lok);
      const total = Math.max(ferry, r.len - Math.min(h[c], r.len - r.loco) - h.lok);
      if (!best || total < best.total) best = { color: c, total, ferry };
    }
    return best;
  }
  function claimable(s, pi) {
    const out = [];
    MAP.routes.forEach((r, rid) => r.colors.forEach((_, k) => { if (!slotState(s, pi, rid, k) && payments(s, pi, rid, k).length) out.push([rid, k]); }));
    return out;
  }
  const canDraw = s => cardsLeft(s) > 0 || s.open.some(Boolean);
  const canPass = s => s.phase === 'play' && !s.sub && !canDraw(s) && !s.tickets.length && !claimable(s, s.turn).length;

  function network(s, pi) { // şehir -> bileşen bulucu
    const up = {}; const find = c => { while (up[c] !== undefined && up[c] !== c) c = up[c]; return c; };
    MAP.routes.forEach((r, i) => { if (s.owners[i].includes(pi)) { const a = find(r.a), b = find(r.b); up[r.a] ??= a; up[r.b] ??= b; if (a !== b) up[a] = b; } });
    return (a, b) => a === b || (find(a) === find(b));
  }
  const ticketDone = (s, pi, t) => network(s, pi)(MAP.tickets[t].a, MAP.tickets[t].b);
  const expressDone = (s, pi, e) => { const j = network(s, pi); return MAP.expresses[e].stops.every(c => j(MAP.expresses[e].stops[0], c)); };
  function longest(s, pi) { // aynı hattı iki kez kullanmayan en uzun yol
    const adj = {};
    MAP.routes.forEach((r, i) => { if (s.owners[i].includes(pi)) { (adj[r.a] ??= []).push([r.b, r.len, i]); (adj[r.b] ??= []).push([r.a, r.len, i]); } });
    const used = new Set(); let best = 0;
    const go = (c, d) => { if (d > best) best = d; for (const [n, l, i] of adj[c]) if (!used.has(i)) { used.add(i); go(n, d + l); used.delete(i); } };
    Object.keys(adj).forEach(c => go(c, 0));
    return best;
  }
  // Tünel ek ödemesi: önce renkten, yetmezse lokomotiften
  function tunnelExtra(s) {
    const t = s.sub, h = s.players[s.turn].hand, n = t.pay.color ? Math.min(h[t.pay.color], t.extra) : 0;
    return h.lok >= t.extra - n ? { n, locos: t.extra - n } : null;
  }

  // --- hamleler
  function endTurn(s) {
    s.sub = null;
    if (s.finalLeft !== null) { if (--s.finalLeft <= 0) return finish(s); }
    else if (s.players[s.turn].trains <= RULES.endAt) { s.finalLeft = s.players.length; log(s, s.turn, `vagonlarını bitirmek üzere (${s.players[s.turn].trains}). Herkesin son bir turu var.`); }
    s.turn = (s.turn + 1) % s.players.length; s.turnNo++;
  }
  function finish(s) {
    s.phase = 'over'; s.sub = null;
    const L = s.players.map((_, i) => longest(s, i)), max = Math.max(...L);
    const rows = s.players.map((p, i) => {
      const tickets = p.tickets.map(t => ({ t, done: ticketDone(s, i, t) }));
      const plus = tickets.filter(x => x.done).reduce((a, x) => a + MAP.tickets[x.t].pts, 0), minus = tickets.filter(x => !x.done).reduce((a, x) => a + MAP.tickets[x.t].pts, 0);
      const ex = MAP.expresses.map((_, e) => e).filter(e => expressDone(s, i, e)), exPts = ex.reduce((a, e) => a + MAP.expresses[e].pts, 0);
      const long = max > 0 && L[i] === max ? RULES.longest : 0;
      return { p: i, routes: p.score, tickets, plus, minus, length: L[i], long, ex, exPts, total: p.score + plus - minus + long + exPts };
    });
    s.result = rows.sort((a, b) => b.total - a.total || b.tickets.filter(t => t.done).length - a.tickets.filter(t => t.done).length || b.length - a.length);
    log(s, s.result[0].p, `oyunu ${s.result[0].total} puanla kazandı.`);
  }
  function build(s, rid, k, pay) {
    const p = s.players[s.turn], r = MAP.routes[rid];
    if (pay.color) for (let i = 0; i < pay.n; i++) s.discard.push(pay.color);
    for (let i = 0; i < pay.locos; i++) s.discard.push(LOCO);
    s.owners[rid][k] = s.turn; p.trains -= r.len; p.score += POINTS[r.len];
    s.last = { rid, k, p: s.turn, turnNo: s.turnNo };
    log(s, s.turn, `${label(r)} hattını aldı (+${POINTS[r.len]}).`);
    refill(s); endTurn(s);
  }
  const bad = m => { throw new Error(m); };

  function apply(s, a) {
    if (s.phase === 'over') bad('Oyun bitti.');
    const p = s.players[s.turn], sub = s.sub?.kind;
    if (a.type === 'keep') {
      if (!p.offer) bad('Seçilecek bilet yok.');
      const keep = [...new Set(a.ids)];
      if (keep.length < p.offer.min || keep.some(t => !p.offer.ids.includes(t))) bad(`En az ${p.offer.min} bilet seçmelisin.`);
      const back = p.offer.ids.filter(t => !keep.includes(t));
      p.tickets.push(...keep); p.offer = null;
      if (s.phase === 'setup') { // başlangıçta bırakılan biletler oyundan çıkar
        log(s, s.turn, `${keep.length} biletle başladı.`);
        s.turn = (s.turn + 1) % s.players.length; s.turnNo++;
        if (!s.players.some(x => x.offer)) s.phase = 'play';
      } else { s.tickets.unshift(...back); log(s, s.turn, `${keep.length} yeni bilet aldı.`); endTurn(s); }
      return s;
    }
    if (s.phase !== 'play') bad('Önce biletlerini seç.');
    if (p.offer) bad('Önce biletlerini seç.');
    if (sub === 'tunnel' && !a.type.startsWith('tunnel')) bad('Önce tüneli sonuçlandır.');
    if (sub === 'draw' && !['deck', 'open'].includes(a.type)) bad('İkinci kartını çekmelisin.');
    if (a.type !== 'pass') s.passes = 0;

    switch (a.type) {
      case 'deck': case 'open': {
        let c;
        if (a.type === 'deck') { c = drawTop(s); if (!c) bad('Destede kart kalmadı.'); }
        else {
          c = s.open[a.i]; if (!c) bad('Orada kart yok.');
          if (c === LOCO && sub === 'draw') bad('Açık lokomotif ikinci kart olarak alınamaz.');
          s.open[a.i] = null; refill(s);
        }
        p.hand[c]++; a.got = c;
        log(s, s.turn, a.type === 'deck' ? 'desteden kart çekti.' : `açıktan ${NAMES[c]} aldı.`);
        const more = cardsLeft(s) > 0 || s.open.some(x => x && x !== LOCO);
        if (sub === 'draw' || (a.type === 'open' && c === LOCO) || !more) endTurn(s); else s.sub = { kind: 'draw' };
        return s;
      }
      case 'tickets': {
        if (!s.tickets.length) bad('Bilet kalmadı.');
        p.offer = { ids: s.tickets.splice(-3).reverse(), min: 1 };
        return s;
      }
      case 'claim': {
        const r = MAP.routes[a.rid], why = !r || a.k >= r.colors.length ? 'Böyle bir hat yok.' : slotState(s, s.turn, a.rid, a.k);
        if (why) bad(why);
        const pay = { color: a.pay.n > 0 ? a.pay.color : null, n: a.pay.n, locos: a.pay.locos }, col = r.colors[a.k];
        if (!(pay.n >= 0 && pay.locos >= r.loco) || pay.n + pay.locos !== r.len) bad('Ödeme hat uzunluğuna uymuyor.');
        if (pay.color && (!COLORS.includes(pay.color) || (col !== 'gri' && col !== pay.color))) bad('Bu hat başka renk istiyor.');
        if ((pay.color && p.hand[pay.color] < pay.n) || p.hand.lok < pay.locos) bad('Elinde yeterli kart yok.');
        if (pay.color) p.hand[pay.color] -= pay.n; p.hand.lok -= pay.locos;
        if (r.type !== 'tunel') { build(s, a.rid, a.k, pay); return s; }
        const cards = []; for (let i = 0; i < 3; i++) { const c = drawTop(s); if (c) cards.push(c); }
        const extra = cards.filter(c => c === LOCO || c === pay.color).length;
        s.discard.push(...cards);
        s.reveal = { cards, extra, rid: a.rid, p: s.turn, turnNo: s.turnNo };
        if (!extra) { build(s, a.rid, a.k, pay); return s; }
        s.sub = { kind: 'tunnel', rid: a.rid, k: a.k, pay, extra, cards };
        return s;
      }
      case 'tunnelPay': {
        if (sub !== 'tunnel') bad('Bekleyen tünel yok.');
        const x = tunnelExtra(s); if (!x) bad('Ek kartları ödeyemiyorsun.');
        const { rid, k, pay } = s.sub;
        if (pay.color) p.hand[pay.color] -= x.n; p.hand.lok -= x.locos;
        build(s, rid, k, { color: pay.color, n: pay.n + x.n, locos: pay.locos + x.locos });
        return s;
      }
      case 'tunnelQuit': {
        if (sub !== 'tunnel') bad('Bekleyen tünel yok.');
        const { rid, pay } = s.sub;
        if (pay.color) p.hand[pay.color] += pay.n; p.hand.lok += pay.locos;
        log(s, s.turn, `${label(MAP.routes[rid])} tünelinden vazgeçti.`);
        refill(s); endTurn(s); return s;
      }
      case 'pass': {
        if (!canPass(s)) bad('Yapabileceğin bir hamle var.');
        log(s, s.turn, 'pas geçti.');
        if (++s.passes >= s.players.length) finish(s); else endTurn(s);
        return s;
      }
    }
    bad('Bilinmeyen hamle.');
  }

  const E = { MAP, COLORS, LOCO, NAMES, POINTS, RULES, newGame, apply, slotState, payments, shortage, claimable, canDraw, canPass, cardsLeft, handSize, ticketDone, expressDone, longest, tunnelExtra, label, rnd };
  if (typeof module !== 'undefined') module.exports = E; else globalThis.DA = E;
})();
