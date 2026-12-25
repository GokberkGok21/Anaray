// Kural testleri + bot maçlarıyla denge ölçümü. Çalıştırma: node test.js [maç sayısı]. Maçlar 5 iş parçacığına bölünür.
const assert = require('assert'), E = require('./src/engine.js'), B = require('./src/bot.js'), { MAP } = E;
const { Worker, isMainThread, workerData, parentPort } = require('worker_threads');
const N = +process.argv[2] || 200;
const bots = (n, lv = () => 'usta') => Array.from({ length: n }, (_, i) => ({ name: 'B' + i, type: 'bot', level: lv(i) }));
const start = (n, seed) => { const s = E.newGame({ players: bots(n), seed, first: 0 }); while (s.phase === 'setup') E.apply(s, { type: 'keep', ids: s.players[s.turn].offer.ids.slice(0, 2) }); return s; };
const setHand = (p, h) => { for (const c in p.hand) p.hand[c] = h[c] || 0; };
const rid = (a, b) => MAP.routes.findIndex(r => (r.a === a && r.b === b) || (r.a === b && r.b === a));
const total = s => s.deck.length + s.discard.length + s.open.filter(Boolean).length + s.players.reduce((a, p) => a + E.handSize(p), 0) + (s.sub?.kind === 'tunnel' ? s.sub.pay.n + s.sub.pay.locos : 0);
const avg = a => (a.reduce((x, y) => x + y, 0) / a.length).toFixed(1);
function match(players, seed) {
  const s = E.newGame({ players, seed, first: 0 }); let steps = 0;
  while (s.phase !== 'over') { E.apply(s, B.decide(s, () => E.rnd(s))); if (++steps > 4000) throw new Error('bitmiyor ' + seed); assert.equal(total(s), 110); JSON.stringify(s); }
  s.players.forEach((p, i) => { assert.ok(p.trains >= 0); const used = MAP.routes.reduce((a, r, j) => a + (s.owners[j].includes(i) ? r.len : 0), 0); assert.equal(used + p.trains, 40); assert.ok(Object.values(p.hand).every(x => x >= 0)); });
  return s;
}

function ruleTests() {
let t = 0; const test = (n, f) => { f(); t++; };

test('bilet puanı en kısa yol', () => { const c = MAP.routes.map(r => r.len); MAP.tickets.forEach(x => assert.equal(B.path(c, x.a, x.b).cost, x.pts)); });
test('açık lokomotif turu bitirir, ikinci kart olamaz', () => {
  const s = start(3, 1); s.open = ['lok', 'mavi', 'sari', 'mor', 'siyah']; E.apply(s, { type: 'open', i: 0 }); assert.equal(s.turn, 1);
  s.open = ['lok', 'mavi', 'sari', 'mor', 'siyah']; E.apply(s, { type: 'open', i: 1 }); assert.equal(s.turn, 1); s.open[0] = 'lok';
  assert.throws(() => E.apply(s, { type: 'open', i: 0 })); assert.throws(() => E.apply(s, { type: 'tickets' })); E.apply(s, { type: 'deck' }); assert.equal(s.turn, 2);
});
test('hat alma, puan ve yanlış renk', () => {
  const s = start(3, 2), i = rid('Edirne', 'İstanbul'), col = MAP.routes[i].colors[0], other = E.COLORS.find(c => !MAP.routes[i].colors.includes(c));
  setHand(s.players[0], { [col]: 2, [other]: 5, lok: 1 }); assert.throws(() => E.apply(s, { type: 'claim', rid: i, k: 0, pay: { color: other, n: 3, locos: 0 } }));
  assert.throws(() => E.apply(s, { type: 'claim', rid: i, k: 0, pay: { color: col, n: 3, locos: 0 } }));
  E.apply(s, { type: 'claim', rid: i, k: 0, pay: { color: col, n: 2, locos: 1 } }); assert.equal(s.players[0].score, 4); assert.equal(s.players[0].trains, 37); assert.equal(s.turn, 1);
  assert.ok(E.slotState(s, 1, i, 1), '3 kişide paralel kapalı'); assert.ok(E.slotState(s, 1, i, 0));
  const z = start(4, 2); z.owners[i][0] = 0; assert.equal(E.slotState(z, 1, i, 1), null); assert.ok(E.slotState(z, 0, i, 1));
});
test('feribot lokomotif ister', () => {
  const s = start(2, 3), i = rid('Samsun', 'Trabzon'); setHand(s.players[0], { mavi: 5, lok: 1 }); assert.equal(E.payments(s, 0, i, 0).length, 0); assert.equal(E.shortage(s, 0, i, 0).total, 1);
  setHand(s.players[0], { mavi: 5, lok: 2 }); assert.deepEqual(E.payments(s, 0, i, 0)[0], { color: 'mavi', n: 3, locos: 2 });
});
test('tünel: ek ödeme, vazgeçme, ek yok', () => {
  const i = rid('Van', 'Hakkari'), c = MAP.routes[i].colors[0], o = E.COLORS.find(x => x !== c), go = (deck, hand) => { const s = start(2, 4); s.deck.push(...deck); setHand(s.players[0], hand); E.apply(s, { type: 'claim', rid: i, k: 0, pay: { color: c, n: 2, locos: 0 } }); return s; };
  let s = go([c, 'lok', o], { [c]: 3, lok: 1 }); assert.equal(s.sub.extra, 2); E.apply(s, { type: 'tunnelPay' }); assert.equal(s.owners[i][0], 0); assert.equal(E.handSize(s.players[0]), 0);
  s = go([c, o, o], { [c]: 2 }); assert.equal(E.tunnelExtra(s), null); assert.throws(() => E.apply(s, { type: 'tunnelPay' })); E.apply(s, { type: 'tunnelQuit' }); assert.equal(s.players[0].hand[c], 2); assert.equal(s.owners[i][0], null); assert.equal(s.turn, 1);
  s = go([o, o, o], { [c]: 2 }); assert.equal(s.owners[i][0], 0);
});
test('en uzun yol ve ekspres', () => {
  const s = start(2, 5), own = (...c) => { for (let j = 1; j < c.length; j++) s.owners[rid(c[j - 1], c[j])][0] = 0; };
  own('Ankara', 'Yozgat', 'Kayseri', 'Sivas', 'Yozgat'); assert.equal(E.longest(s, 0), 2 + 2 + 2 + 3); assert.ok(!E.expressDone(s, 0, 0));
  own('Sivas', 'Erzincan', 'Erzurum', 'Kars'); assert.ok(E.expressDone(s, 0, 0)); assert.ok(!E.expressDone(s, 1, 0));
});
test('son tur herkese bir hamle verir', () => { const s = start(3, 6); s.players[0].trains = 2; let n = 0; while (s.phase === 'play') { E.apply(s, { type: 'deck' }); if (s.phase === 'play' && s.sub) E.apply(s, { type: 'deck' }); n++; } assert.equal(n, 4); });
console.log(t, 'kural testi geçti');
}
// Bir maç grubu oynar ve toplanabilir sonuç döndürür
function batch({ n, from, to, mixed }) {
  const R = { n, mixed, games: to - from, T: [], W: [], turns: [], done: [], ex: {}, seat: Array(n).fill(0), use: MAP.routes.map(() => 0), usta: 0 };
  for (let g = from; g < to; g++) {
    const s = match(mixed ? bots(4, i => i === g % 4 ? 'usta' : 'acemi') : bots(n), mixed ? 9000 + g : g * 7 + n);
    if (s.result[0].p === g % 4) R.usta++;
    R.turns.push(s.turnNo / n); R.seat[s.result[0].p]++; R.W.push(s.result[0].total);
    s.result.forEach(r => { R.T.push(r.total); R.done.push(r.tickets.filter(x => x.done).length / r.tickets.length * 100); r.ex.forEach(e => { const k = MAP.expresses[e].name; R.ex[k] = (R.ex[k] || 0) + 1; }); });
    s.owners.forEach((o, i) => { if (o.some(x => x !== null)) R.use[i]++; });
  }
  return R;
}
function report(rs) {
  const n = rs[0].n, G = rs.reduce((a, r) => a + r.games, 0), all = k => rs.flatMap(r => r[k]), sum = k => rs[0][k].map((_, i) => rs.reduce((a, r) => a + r[k][i], 0));
  if (rs[0].mixed) return console.log(`\n1 usta, 3 acemi: usta %${Math.round(rs.reduce((a, r) => a + r.usta, 0) / G * 100)} kazandı (şans payı %25)`);
  const ex = {}; rs.forEach(r => Object.entries(r.ex).forEach(([k, v]) => ex[k] = (ex[k] || 0) + v));
  console.log(`\n${n} bot, ${G} maç: ort puan ${avg(all('T'))}, kazanan ${avg(all('W'))}, tur ${avg(all('turns'))}, bilet başarı %${avg(all('done'))}, koltuk galibiyet ${sum('seat').map(x => Math.round(x / G * 100)).join('/')}%`);
  console.log('  ekspres/maç:', Object.entries(ex).map(([k, v]) => `${k} ${(v / G).toFixed(2)}`).join(', ') || 'yok');
  const o = sum('use').map((u, i) => [E.label(MAP.routes[i]), Math.round(u / G * 100)]).sort((a, b) => b[1] - a[1]);
  console.log('  en çok:', o.slice(0, 5).join(' '), '| en az:', o.slice(-5).join(' '));
}
if (!isMainThread) parentPort.on('message', job => parentPort.postMessage(batch(job)));
else {
  ruleTests();
  const jobs = [], step = 10, t0 = Date.now();
  for (const c of [{ n: 5 }, { n: 4 }, { n: 4, mixed: true }, { n: 3 }, { n: 2 }]) for (let g = 0; g < N; g += step) jobs.push({ ...c, from: g, to: Math.min(N, g + step) });
  const out = [], total = jobs.length;
  for (let i = 0; i < 5; i++) {
    const w = new Worker(__filename, { argv: process.argv.slice(2) }), next = () => { const j = jobs.shift(); j ? w.postMessage(j) : w.terminate(); };
    w.on('error', e => { console.error(e); process.exit(1); });
    w.on('message', r => { out.push(r); next(); if (out.length === total) { for (const [n, m] of [[2], [3], [4], [5], [4, true]]) report(out.filter(r => r.n === n && r.mixed === m)); console.log(`\n${((Date.now() - t0) / 1000).toFixed(0)} sn`); } });
    next();
  }
}
