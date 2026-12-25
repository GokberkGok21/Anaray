// Oda sunucusunu gerçek bağlantılarla sınar. Önce: npx wrangler dev --port 8787. Sonra: node test-online.js [adres]
const assert = require('assert'), crypto = require('crypto'), E = require('./src/engine.js'), BOT = require('./src/bot.js');
const base = (process.argv[2] || 'http://127.0.0.1:8787').replace(/\/$/, ''), wait = t => new Promise(r => setTimeout(r, t));
const until = async (f, ms, what) => { const t = Date.now(); while (!f()) { if (Date.now() - t > ms) throw new Error('zaman aşımı: ' + what); await wait(15); } };
const room = async () => (await (await fetch(base + '/api/oda', { method: 'POST' })).json()).code;
function client(code, ad, key = crypto.randomUUID()) {
  const c = { key, ad, msgs: [], errs: [], last: null, gone: null }; c.ws = new WebSocket(base.replace('http', 'ws') + '/ws/' + code);
  c.send = m => c.ws.send(JSON.stringify(m)); c.ws.onopen = () => c.send({ t: 'gir', anahtar: key, ad });
  c.ws.onmessage = e => { const m = JSON.parse(e.data); if (m.t === 'hata') c.errs.push(m.m); else if (m.t === 'yok') c.gone = m.m; else { c.last = m; c.msgs.push(m); } };
  c.ws.onerror = () => {}; return c;
}
const checkSecret = m => { // başkasının kartı, bileti, destenin sırası ve tohum sızmamalı
  if (m.t !== 'durum' || m.s.phase === 'over') return; assert.equal(m.s.seed, 0); assert.ok(m.s.deck.every(x => x === -1) && m.s.discard.every(x => x === -1) && m.s.tickets.every(x => x === -1));
  m.s.players.forEach((p, i) => { if (i !== m.you) { assert.deepEqual(Object.keys(p.hand), ['gizli']); assert.ok(p.tickets.every(x => x === -1)); assert.equal(p.offer, null); } });
  assert.ok(!('key' in m.seats[0]) && !JSON.stringify(m).includes('anahtar'));
};
async function fullGame() {
  const code = await room(); assert.match(code, /^[A-Z]{5}$/); const c = []; for (const n of ['Ayşe', '<b>Çağrı</b>', 'Ayşe']) { c.push(client(code, n)); await until(() => c.at(-1).last, 5000, 'katılma'); }
  await until(() => c[0].last.seats.length === 3, 3000, 'lobi'); const names = c[0].last.seats.map(p => p.name); assert.equal(new Set(names).size, 3); assert.ok(!names.join().includes('<'));
  c[1].send({ t: 'basla' }); c[1].send({ t: 'bot' }); await wait(200); assert.equal(c[0].last.t, 'oda'); assert.equal(c[0].last.seats.length, 3, 'yalnızca oda sahibi yönetir');
  c[0].send({ t: 'bot', seviye: 'usta' }); await until(() => c[0].last.seats.length === 4, 3000, 'bot'); c[0].send({ t: 'basla' }); await until(() => c.every(x => x.last.t === 'durum'), 5000, 'başlama');
  assert.ok(c.every(x => x.last.s.turn === x.last.you && x.last.s.players[x.last.you].offer), 'biletler aynı anda seçilir');
  const late = client(code, 'Geç'); await until(() => late.gone, 3000, 'geç gelen'); let moves = 0, tried = false, cut = false; const t0 = Date.now(), acted = new Map();
  while (!c.every(x => x.last.s?.phase === 'over')) {
    if (Date.now() - t0 > 100000) throw new Error('oyun bitmedi, tur ' + c[0].last.s.turnNo);
    for (const x of c) {
      const m = x.last, s = m.s; if (!s || s.phase === 'over' || x.ws.readyState !== 1 || acted.get(x) === m || s.turn !== m.you) continue; acted.set(x, m);
      if (!s.players[m.you].offer && s.phase === 'setup') continue;
      if (!tried && s.phase === 'play') { // geçersiz ve sıra dışı hamleler durumu bozmamalı
        tried = true; const o = c.find(y => y !== x), n = s.turnNo; await wait(150); o.errs.length = x.errs.length = 0; o.send({ t: 'hamle', a: { type: 'deck' } }); x.send({ t: 'hamle', a: { type: 'claim', rid: 0, k: 0, pay: { color: 'mavi', n: 1.5, locos: 1.5 } } }); x.send({ t: 'hamle', a: { type: 'open', i: '__proto__' } }); x.send({ t: 'hamle', a: { type: 'tunnelPay' } }); x.ws.send('{bozuk');
        await wait(250); assert.equal(x.last.s.turnNo, n); assert.ok(o.errs.length === 1 && x.errs.length === 3, 'hata yanıtları ' + o.errs + x.errs);
      }
      if (!cut && s.turnNo > 20) { cut = true; const i = c.indexOf(x), y = c[i]; y.ws.close(); await wait(200); c[i] = client(code, 'başka', y.key); c[i].msgs = y.msgs; await until(() => c[i].last, 4000, 'geri dönme'); assert.equal(c[i].last.you, m.you); assert.equal(c[i].last.s.turnNo, s.turnNo); assert.ok(E.handSize(c[i].last.s.players[m.you]) === E.handSize(s.players[m.you])); break; }
      const view = structuredClone(s); view.players.forEach((p, i) => { if (i !== m.you) p.tickets = []; }); view.players[m.you].level = 'usta'; x.send({ t: 'hamle', a: BOT.decide(view) }); moves++;
    }
    await wait(4);
  }
  c.forEach(x => x.msgs.forEach(checkSecret)); assert.ok(cut && c[0].last.s.result.length === 4); const tot = c.map(x => JSON.stringify(x.last.s.result)); assert.ok(tot.every(x => x === tot[0]));
  c[0].send({ t: 'tekrar' }); await until(() => c.every(x => x.last.t === 'oda'), 3000, 'aynı odada yeni oyun'); c.forEach(x => x.ws.close());
  console.log(`tam oyun: ${moves} hamle, ${((Date.now() - t0) / 1000).toFixed(0)} sn, hatalar ${c.flatMap(x => x.errs).length}`);
}
async function leaving() {
  const code = await room(), a = client(code, 'Bir'); await until(() => a.last, 4000, 'a'); const b = client(code, 'İki'); await until(() => a.last.seats.length === 2, 4000, 'b'); a.send({ t: 'basla' }); await until(() => a.last.s && b.last.s, 4000, 'başla');
  a.send({ t: 'ayril' }); await until(() => b.last.seats[0].kind === 'usta', 4000, 'ayrılanın yerine bot'); b.send({ t: 'hamle', a: { type: 'keep', ids: b.last.s.players[1].offer.ids.slice(0, 2) } });
  await until(() => b.last.s.phase === 'play', 6000, 'oyun'); assert.ok(b.last.host); if (b.last.s.turn === 1) b.send({ t: 'hamle', a: { type: 'deck' } }), await wait(150), b.send({ t: 'hamle', a: { type: 'deck' } }); const n = b.last.s.turnNo; await until(() => b.last.s.turnNo > n || b.last.s.turn === 1, 9000, 'bot oynuyor'); b.ws.close(); console.log('ayrılma: bot devraldı');
}
async function dropped() { // 45 sn dönmeyen oyuncunun yerine bot oynar
  const code = await room(), a = client(code, 'Bir'); await until(() => a.last, 4000, 'a'); const b = client(code, 'İki'); await until(() => a.last.seats.length === 2, 4000, 'b'); a.send({ t: 'basla' }); await until(() => a.last.s && b.last.s, 4000, 'başla');
  a.send({ t: 'hamle', a: { type: 'keep', ids: a.last.s.players[0].offer.ids.slice(0, 2) } }); b.ws.close(); const t = Date.now(); await until(() => !a.last.seats[1].on, 5000, 'kopma görünür'); await until(() => a.last.s.phase === 'play', 56000, 'bot devralma'); assert.ok(Date.now() - t > 40000);
  const b2 = client(code, 'x', b.key); await until(() => b2.last && a.last.seats[1].on, 4000, 'dönüş'); assert.equal(b2.last.s.players[1].tickets.length, 2); a.ws.close(); b2.ws.close(); console.log('kopma: 45 sn sonra bot oynadı, oyuncu geri dönebildi');
}
async function guards() {
  const z = client('ZZZZZ', 'x'); await until(() => z.gone, 4000, 'olmayan oda'); assert.equal((await fetch(base + '/api/oda', { method: 'POST', headers: { Origin: 'https://baska.example' } })).status, 403); assert.equal((await fetch(base + '/api/x')).status, 404);
  const page = await fetch(base + '/'); assert.equal(page.status, 200); assert.ok(page.headers.get('content-security-policy')); assert.ok((await page.text()).includes('Anaray')); console.log('korumalar: tamam');
}
Promise.all([fullGame(), leaving(), dropped(), guards()]).then(() => { console.log('çevrimiçi testler geçti'); process.exit(0); }, e => { console.error('HATA', e); process.exit(1); });
