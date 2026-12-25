// Anaray çevrimiçi sunucusu (Cloudflare Workers + Durable Objects).
// Her oda bir nesnedir. Oyunun tek doğru kopyası buradadır; herkese yalnızca görebileceği kadarı gider.
import { DurableObject } from 'cloudflare:workers';
import E from '../src/engine.js';
import BOT from '../src/bot.js';

const LETTERS = 'ABCDEFGHJKLMNPRSTUVYZ', CODE = /^[A-Z]{5}$/;
const SEC = 1000, OFFLINE = 45 * SEC, IDLE = 180 * SEC, KEEP = 24 * 3600 * SEC, MAX = 5;
const BOTS = ['Makinist Demir', 'Kondüktör Ray', 'Makasçı Yolcu', 'Biletçi Garip', 'Şef İstasyon'];

const newCode = () => [...crypto.getRandomValues(new Uint32Array(5))].map(n => LETTERS[n % LETTERS.length]).join('');
const sameSite = req => { const o = req.headers.get('Origin'); return !o || o === new URL(req.url).origin; };

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (!sameSite(req)) return new Response('Yasak', { status: 403 });
    if (url.pathname === '/api/oda' && req.method === 'POST') {
      for (let i = 0; i < 5; i++) { const code = newCode(); if (await env.ODA.getByName(code).create(code)) return Response.json({ code }); }
      return Response.json({ hata: 'Oda açılamadı, yeniden dene.' }, { status: 503 });
    }
    const m = /^\/ws\/([A-Z]{5})$/.exec(url.pathname);
    if (m && CODE.test(m[1])) {
      if (req.headers.get('Upgrade') !== 'websocket') return new Response('WebSocket gerekli', { status: 426 });
      return env.ODA.getByName(m[1]).fetch(req);
    }
    return new Response('Bulunamadı', { status: 404 });
  }
};

const int = (v, a, b) => Number.isInteger(v) && v >= a && v <= b;
// İstemciden gelen hamleyi bilinen alanlara indirger; tanınmayanı reddeder
function cleanMove(a) {
  if (!a || typeof a !== 'object') return null;
  switch (a.type) {
    case 'deck': case 'tickets': case 'tunnelPay': case 'tunnelQuit': case 'pass': return { type: a.type };
    case 'open': return int(a.i, 0, 4) ? { type: 'open', i: a.i } : null;
    case 'keep': return Array.isArray(a.ids) && a.ids.length <= 4 && a.ids.every(t => int(t, 0, E.MAP.tickets.length - 1)) ? { type: 'keep', ids: a.ids } : null;
    case 'claim': {
      const p = a.pay; if (!int(a.rid, 0, E.MAP.routes.length - 1) || !int(a.k, 0, 1) || !p || !int(p.n, 0, 6) || !int(p.locos, 0, 6)) return null;
      return { type: 'claim', rid: a.rid, k: a.k, pay: { color: E.COLORS.includes(p.color) ? p.color : null, n: p.n, locos: p.locos } };
    }
  }
  return null;
}
const cleanName = v => String(v ?? '').replace(/[\p{C}<>]/gu, '').trim().slice(0, 18);

// Bir oyuncunun görebileceği durum. Biçim aynı kalır: gizli diziler yalnızca uzunluk taşır.
function view(s, you, waiting) {
  if (s.phase === 'over') return { ...s, seed: 0, deck: Array(s.deck.length).fill(0), tickets: Array(s.tickets.length).fill(0) };
  const hide = n => Array(n).fill(-1);
  const pick = s.phase === 'setup' && s.players[you]?.offer && !waiting; // başlangıç biletlerini herkes aynı anda seçer
  return {
    ...s, seed: 0, turn: pick ? you : s.turn, deck: hide(s.deck.length), discard: hide(s.discard.length), tickets: hide(s.tickets.length),
    players: s.players.map((p, i) => i === you ? { ...p, offer: waiting ? null : p.offer } : { ...p, hand: { gizli: E.handSize(p) }, tickets: hide(p.tickets.length), offer: null })
  };
}

export class Oda extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
    this.ctx.blockConcurrencyWhile(async () => { this.r = (await this.ctx.storage.get('oda')) || null; });
  }
  // r: { code, seats:[{name, kind, key, off}], host, s, picks, since, auto, touched }
  async create(code) {
    if (this.r) return false;
    this.r = { code, seats: [], host: null, s: null, picks: {}, since: 0, auto: -1, touched: Date.now() };
    await this.save(); return true;
  }
  async save() { await this.ctx.storage.put('oda', this.r); await this.plan(); }

  async fetch() {
    const [client, server] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(server);
    if (!this.r) { this.send(server, { t: 'yok', m: 'Böyle bir oda yok. Kodu kontrol et.' }); server.close(4004, 'oda yok'); }
    return new Response(null, { status: 101, webSocket: client });
  }

  // --- yardımcılar
  send(ws, m) { try { ws.send(JSON.stringify(m)); } catch { /* kapanmış bağlantı */ } }
  key(ws) { return ws.deserializeAttachment()?.key; }
  sockets(key, except) { return this.ctx.getWebSockets().filter(w => w !== except && w.readyState === 1 && this.key(w) && (!key || this.key(w) === key)); }
  online(i) { const k = this.r.seats[i]; return k.kind !== 'human' || !k.off; }
  hostKey() { const h = this.r.seats.filter(p => p.kind === 'human'); return (h.find(p => p.key === this.r.host && !p.off) || h.find(p => !p.off) || h[0])?.key; }
  broadcast(got) {
    const { r } = this, host = this.hostKey();
    for (const ws of this.sockets()) {
      const key = this.key(ws), you = r.seats.findIndex(p => p.key === key); if (you < 0) continue;
      const base = { you, host: key === host, code: r.code, seats: r.seats.map((p, i) => ({ name: p.name, kind: p.kind, on: this.online(i) })) };
      if (!r.s) this.send(ws, { t: 'oda', ...base });
      else this.send(ws, { t: 'durum', ...base, s: view(r.s, you, !!r.picks[you]), ...(got && got.key === key ? { got: got.card, how: got.how } : {}) });
    }
  }

  // --- bağlantılar
  async webSocketMessage(ws, raw) {
    if (typeof raw !== 'string' || raw.length > 2000) return ws.close(1009, 'mesaj çok büyük');
    let m; try { m = JSON.parse(raw); } catch { return; }
    if (!this.r) return this.send(ws, { t: 'yok', m: 'Oda kapanmış.' });
    const { r } = this;
    if (m?.t === 'gir') return this.join(ws, m);
    const key = this.key(ws), me = r.seats.findIndex(p => p.key === key); if (!key || me < 0) return;
    const no = t => this.send(ws, { t: 'hata', m: t }), host = key === this.hostKey();
    r.touched = Date.now();
    switch (m?.t) {
      case 'hamle': return this.move(ws, me, cleanMove(m.a));
      case 'ad': { const n = cleanName(m.ad); if (r.s || !n) return; r.seats[me].name = n; break; }
      case 'bot': if (!host || r.s) return; if (r.seats.length >= MAX) return no('Oda dolu.'); r.seats.push({ name: BOTS.find(n => !r.seats.some(p => p.name === n)) || 'Bot', kind: m.seviye === 'acemi' ? 'acemi' : 'usta', key: null }); break;
      case 'cikar': {
        if (!host || r.s || !int(m.i, 0, r.seats.length - 1) || m.i === me) return;
        const [p] = r.seats.splice(m.i, 1); if (p.key) for (const w of this.sockets(p.key)) { this.send(w, { t: 'yok', m: 'Oda sahibi seni odadan çıkardı.' }); w.close(4003, 'çıkarıldı'); }
        break;
      }
      case 'basla':
        if (!host || r.s) return; if (r.seats.length < 2) return no('En az iki oyuncu gerekli.');
        r.s = E.newGame({ players: r.seats.map(p => ({ name: p.name, type: p.kind === 'human' ? 'human' : 'bot', level: p.kind === 'human' ? null : p.kind })), seed: crypto.getRandomValues(new Int32Array(1))[0] });
        r.picks = {}; r.auto = -1; r.since = Date.now(); this.settle(); break;
      case 'tekrar': if (!host || r.s?.phase !== 'over') return; r.s = null; r.seats = r.seats.filter(p => p.kind !== 'human' || !p.off); break;
      case 'ayril': this.leave(me); this.send(ws, { t: 'ayrildin' }); ws.close(1000, 'ayrıldı'); if (!r.seats.some(p => p.kind === 'human')) return this.wipe(); break;
      default: return;
    }
    await this.save(); this.broadcast();
  }
  async join(ws, m) {
    const { r } = this, key = String(m.anahtar || ''), name = cleanName(m.ad) || 'Yolcu';
    if (!/^[\w-]{16,64}$/.test(key)) return;
    let p = r.seats.find(x => x.key === key);
    if (!p) {
      const full = r.s ? 'Bu odada oyun başlamış.' : r.seats.length >= MAX ? 'Oda dolu.' : null;
      if (full) { this.send(ws, { t: 'yok', m: full }); return ws.close(4005, 'girilemez'); }
      const used = n => r.seats.some(x => x.name === n); let n = name; for (let i = 2; used(n); i++) n = `${name.slice(0, 15)} ${i}`;
      p = { name: n, kind: 'human', key }; r.seats.push(p); r.host ??= key;
    }
    ws.serializeAttachment({ key }); p.off = 0; r.touched = Date.now();
    await this.save(); this.broadcast();
  }
  leave(i) { // oyun sürüyorsa yerini bot alır
    const { r } = this, p = r.seats[i];
    if (!r.s) { r.seats.splice(i, 1); return; }
    p.kind = 'usta'; p.key = null; r.s.players[i].type = 'bot'; r.s.players[i].level = 'usta';
    if (r.s.phase === 'setup') this.settle();
  }
  async wipe() { this.r = null; await this.ctx.storage.deleteAlarm(); await this.ctx.storage.deleteAll(); }
  async gone(ws) {
    const key = this.key(ws), p = this.r?.seats.find(x => x.key && x.key === key); if (!p || this.sockets(key, ws).length) return;
    p.off = Date.now(); await this.save(); this.broadcast();
  }
  async webSocketClose(ws, code) { try { ws.close(code === 1005 || code === 1006 ? 1000 : code); } catch { /* zaten kapalı */ } await this.gone(ws); }
  async webSocketError(ws) { await this.gone(ws); }

  // --- oyun
  apply(a) { // hata olursa durum bozulmaz
    const next = structuredClone(this.r.s); E.apply(next, a);
    if (next.turnNo !== this.r.s.turnNo) this.r.since = Date.now();
    this.r.s = next; return a.got;
  }
  settle() { // başlangıç: hazır olan bilet seçimlerini sırayla işler
    const { r } = this;
    while (r.s.phase === 'setup') {
      const i = r.s.turn, bot = r.s.players[i].type !== 'human';
      if (!bot && !r.picks[i]) return;
      this.apply(bot ? BOT.decide(r.s) : { type: 'keep', ids: r.picks[i] }); delete r.picks[i];
    }
    r.since = Date.now();
  }
  async move(ws, me, a) {
    const { r } = this, no = t => this.send(ws, { t: 'hata', m: t });
    if (!r.s || r.s.phase === 'over') return; if (!a) return no('Geçersiz hamle.');
    let got;
    if (r.s.phase === 'setup') {
      const o = r.s.players[me].offer, ids = a.type === 'keep' ? [...new Set(a.ids)] : [];
      if (!o || r.picks[me]) return; if (ids.length < o.min || ids.some(t => !o.ids.includes(t))) return no(`En az ${o.min} bilet seçmelisin.`);
      r.picks[me] = ids; this.settle();
    } else {
      if (r.s.turn !== me) return no('Sıra sende değil.');
      try { got = this.apply(a); } catch (e) { return no(e.message); }
    }
    await this.save(); this.broadcast({ key: r.seats[me].key, card: got, how: a.type });
  }

  // --- zamanlayıcı: bot hamleleri, bağlantısı kopan ya da dalan oyuncular, eski odaları silme
  due() {
    const { r } = this, now = Date.now(), end = r.touched + KEEP;
    if (!r.s || r.s.phase === 'over' || !r.seats.some(p => p.kind === 'human' && !p.off)) return end; // kimse yokken oyun bekler
    const wait = i => { const p = r.seats[i]; return p.kind !== 'human' ? 0 : p.off ? Math.max(p.off + OFFLINE, r.since) : r.since + IDLE; };
    if (r.s.phase === 'setup') return Math.min(...r.seats.map((p, i) => p.kind === 'human' && !r.picks[i] && r.s.players[i].offer ? wait(i) : Infinity), end);
    const i = r.s.turn, pace = now + (r.s.sub ? 600 : 1000);
    return r.auto === r.s.turnNo ? pace : Math.max(pace, wait(i));
  }
  async plan() { await this.ctx.storage.setAlarm(Math.max(Date.now() + 50, this.due())); }
  async alarm() {
    const { r } = this; if (!r) return; const now = Date.now();
    if (now >= r.touched + KEEP) { for (const w of this.ctx.getWebSockets()) w.close(1001, 'oda kapandı'); return this.wipe(); }
    const s = r.s; if (!s || s.phase === 'over' || !r.seats.some(p => p.kind === 'human' && !p.off)) return this.plan();
    const late = i => { const p = r.seats[i]; return p.kind !== 'human' || (p.off ? now >= p.off + OFFLINE : now >= r.since + IDLE); };
    if (s.phase === 'setup') {
      let any = false; r.seats.forEach((p, i) => { if (p.kind === 'human' && !r.picks[i] && s.players[i].offer && late(i)) { r.picks[i] = s.players[i].offer.ids.slice(0, s.players[i].offer.min); any = true; } });
      if (!any) return this.plan(); this.settle();
    } else {
      if (r.auto !== s.turnNo && !late(s.turn)) return this.plan();
      r.auto = s.turnNo; this.apply(BOT.decide(s));
    }
    await this.save(); this.broadcast();
  }
}
