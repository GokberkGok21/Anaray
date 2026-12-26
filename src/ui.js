// Arayüz: durumu çizer, tıklamaları hamleye çevirir, botları sırayla oynatır.
(function () {
  const E = globalThis.DA, BOT = globalThis.DA_BOT, G = globalThis.DA_GEO, SES = globalThis.DA_SES, { MAP, COLORS, LOCO, NAMES, POINTS } = E;
  const $ = id => document.getElementById(id), KEY = 'demir-aglar-v1';
  const RENK = { kirmizi: ['#e8262d', '#fff', '●'], mavi: ['#1d78e6', '#fff', '■'], yesil: ['#17994a', '#fff', '▲'], sari: ['#ffcb12', '#3a2a00', '★'], turuncu: ['#ff7d1a', '#321500', '◆'], mor: ['#ae45cc', '#fff', '✚'], siyah: ['#2a2a35', '#fff', '✖'], beyaz: ['#ffffff', '#2a2a35', '○'], gri: ['#b3bac2', '#222', ''], lok: ['#444', '#fff', '✱'] };
  const OYUNCU = ['#e0112b', '#1440c9', '#009683', '#ff9d00', '#6a1fb0'], OYAZI = ['#fff', '#fff', '#fff', '#2b1800', '#fff'];
  const SAKIN = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const KART = globalThis.DA_KART;
  const LOKOM = '<svg viewBox="0 0 58 32" aria-hidden="true"><path d="M4 3h17v3h-2v5h22V4h6v7c6 0 8 3 8 7v3H4z"/><path d="M8 8h7v6H8z" fill="#000" fill-opacity=".4"/><circle cx="12" cy="25" r="6"/><circle cx="26" cy="25" r="6"/><circle cx="38" cy="27" r="4"/><circle cx="48" cy="27" r="4"/></svg>';
  const esc = t => String(t).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  const cap = t => t.charAt(0).toLocaleUpperCase('tr') + t.slice(1);

  let s = null, timer = 0, toastTimer = 0;
  let net = null; // çevrimiçi oda: { code, key, ws, you, host, seats, live, busy }
  const ui = { unlocked: -1, hold: null, sel: null, pick: new Set(), pickKey: -1, hover: null, pin: null, odak: null, drawn: [], fresh: null, seenReveal: -1, closedResult: false };
  let opts = { hizli: false, isaret: false, muzik: 55, efekt: 80 }, setup = [{ name: 'Oyuncu 1', kind: 'human' }, { name: 'Makinist Demir', kind: 'usta' }, { name: 'Kondüktör Ray', kind: 'usta' }];

  // --- kayıt
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ s: net ? stored : s, opts, setup })); } catch { /* kayıt kapalıysa oyun yine çalışır */ } };
  let stored = null;
  try { const d = JSON.parse(localStorage.getItem(KEY)); if (d) { opts = { ...opts, ...d.opts }; if (Array.isArray(d.setup) && d.setup.length > 1) setup = d.setup; if (d.s?.v === 1 && d.s.phase !== 'over') stored = d.s; } } catch { /* bozuk kayıt yok sayılır */ }

  // --- kim bakıyor?
  const humans = () => s.players.filter(p => p.type === 'human').length;
  const cur = () => s.players[s.turn];
  function viewer() {
    if (!s) return null;
    if (net) return net.you;
    if (ui.hold) return ui.hold.p;
    if (humans() === 1) return s.players.findIndex(p => p.type === 'human');
    return s.phase !== 'over' && cur().type === 'human' && ui.unlocked === s.turnNo ? s.turn : null;
  }
  const mine = () => s && s.phase !== 'over' && !ui.hold && cur().type === 'human' && viewer() === s.turn;

  // --- tahta
  // Boş raylar kâğıda basılmış gibi soluk ve düz durur ki üstüne konan trenler öne çıksın; siyah ve gri birbirine karışmasın diye daha az solar
  const SOLUK = .38, SOLUK_AZ = { siyah: .24, gri: .08 }, kagit = (h, q, t = '#efe3c8') => '#' + [1, 3, 5].map(i => Math.round(parseInt(h.slice(i, i + 2), 16) * (1 - q) + parseInt(t.slice(i, i + 2), 16) * q).toString(16).padStart(2, '0')).join('');
  function buildBoard() {
    const slots = G.SLOTS.map(({ rid, k, color, r, w, cars }) => {
      const e = (c, z) => [c.x + Math.cos(c.a * Math.PI / 180) * w / 2 * z, c.y + Math.sin(c.a * Math.PI / 180) * w / 2 * z].map(v => v.toFixed(1)).join(' ');
      const line = 'M' + [e(cars[0], -1), ...cars.map(c => `${c.x.toFixed(1)} ${c.y.toFixed(1)}`), e(cars.at(-1), 1)].join('L');
      const [renk, fg, g] = RENK[color], tun = r.type === 'tunel', q = SOLUK_AZ[color] ?? SOLUK, bg = kagit(renk, q), kenar = kagit(kagit(renk, .5, '#4a3b2a'), q * .3);
      const boxes = cars.map((c, i) => `<g transform="translate(${c.x.toFixed(1)} ${c.y.toFixed(1)}) rotate(${c.a.toFixed(1)})">` +
        (tun ? `<rect class="kare" x="${-w / 2 - 2.5}" y="-9" width="${w + 5}" height="18" rx="3" fill="#8b7760"/>` : '') +
        `<rect class="kare" x="${-w / 2}" y="-6.5" width="${w}" height="13" rx="2.5" fill="${bg}" stroke="${tun ? '#fff3d8' : kenar}" stroke-width="1.2"${tun ? ' stroke-dasharray="4 3"' : ''}/><rect class="kare ince" x="${-w / 2 + 2.4}" y="-4.1" width="${w - 4.8}" height="8.2" rx="1.4" fill="none" stroke="${kenar}" stroke-opacity=".28" stroke-width=".9"/>` +
        (g ? `<text class="isaret" y="4.3" style="fill:${fg};stroke:none">${g}</text>` : '') +
        (i < r.loco ? `<circle class="kare" r="5" fill="#fff" stroke="#33413f" stroke-width="1.3"/><circle class="kare" r="1.9" fill="#33413f"/>` : '') + '</g>').join('');
      return `<g class="yuva" data-act="hat" data-rid="${rid}" data-k="${k}" id="y${rid}-${k}"><path class="hale" d="${line}"/><path class="hedef" d="${line}"/><g class="ic">${boxes}</g></g>`;
    }).join('');
    const cities = Object.keys(G.P).map(c => `<g class="sehir" data-c="${c}"><circle cx="${G.P[c][0].toFixed(1)}" cy="${G.P[c][1].toFixed(1)}" r="8.5"/><text x="${G.LABELS[c][0].toFixed(1)}" y="${G.LABELS[c][1].toFixed(1)}">${c}</text></g>`).join('');
    if (!$('sahne').firstChild) { const m = globalThis.DA_SCENE.build(); $('sahne').innerHTML = m.fixed; $('canli').innerHTML = m.live; globalThis.DA_SCENE.etiket($('sahne')); }
    $('harita').innerHTML = RENKLER + slots + cities;
  }
  // Haritadaki tren: beyaz kenarlı, oyuncu renginde bir yatak şehirden şehre uzanır; üstünde lokomotif ve vagonlar durur
  const karis = (h, t, q) => '#' + [1, 3, 5].map(i => Math.round(parseInt(h.slice(i, i + 2), 16) * (1 - q) + t * q).toString(16).padStart(2, '0')).join('');
  const RENKLER = `<defs>${OYUNCU.map((c, i) => `<linearGradient id="vg${i}" x2="0" y2="1"><stop stop-color="${karis(c, 255, .42)}"/><stop offset=".42" stop-color="${c}"/><stop offset="1" stop-color="${karis(c, 0, .34)}"/></linearGradient>`).join('')}</defs>`;
  function tren(o, r, w, cars) {
    const L = w + 2.4, x = -L / 2, n = cars.length, uc = (c, z) => [c.x + Math.cos(c.a * Math.PI / 180) * z, c.y + Math.sin(c.a * Math.PI / 180) * z];
    const yol = 'M' + [uc(cars[0], -w / 2 - 8), ...cars.map(c => [c.x, c.y]), uc(cars[n - 1], w / 2 + 8)].map(p => p.map(v => v.toFixed(1)).join(' ')).join('L');
    const teker = [x + 7, -x - 7].map(q => `<circle cx="${q.toFixed(1)}" cy="8.4" r="2.9" fill="#0d1530" stroke="#c9d2e6" stroke-width="1"/>`).join('');
    const cam = (a, b, y, ic) => { const k = Math.max(1, Math.floor((b - a + 2.4) / 8.2)), bos = (b - a - k * 5.8) / Math.max(1, k - 1); return Array.from({ length: k }, (_, i) => `<rect x="${(k === 1 ? (a + b) / 2 - 2.9 : a + i * (5.8 + bos)).toFixed(1)}" y="${y}" width="5.8" height="5" rx="1.3" fill="${ic}" stroke="#10183c" stroke-width=".8"/>`).join(''); };
    const govde = d => `<path d="${d}" fill="none" stroke="#fff" stroke-width="5" stroke-linejoin="round"/>${teker}<path d="${d}" fill="url(#vg${o})" stroke="#10183c" stroke-width="1.6" stroke-linejoin="round"/>`;
    const vagon = govde(`M${x + 3} -9.500H${-x - 3}Q${-x} -9.500 ${-x} -6.500V7H${x}V-6.500Q${x} -9.500 ${x + 3} -9.500z`) +
      `<path d="M${x + 3.2} -7.600H${-x - 3.2}" stroke="#fff" stroke-opacity=".5" stroke-width="1.300" stroke-linecap="round"/>${cam(x + 4.5, -x - 4.5, -4.3, '#fff4c4')}`;
    const loko = govde(`M${x + 9} -9.500H${-x - 2}Q${-x} -9.500 ${-x} -7.500V7H${x + 1}Q${x - 2} 7 ${x - 1} 2.500Q${x + 2} -7.500 ${x + 9} -9.500z`) +
      `<path d="M${x + 9.5} -6.600H${x + 15}V-.8H${x + 4.6}Q${x + 6} -5 ${x + 9.500} -6.600z" fill="#bfe9ff" stroke="#10183c" stroke-width="1"/>${L > 27 ? cam(x + 18.5, -x - 3.5, -4.6, '#dfe6f7') : ''}<path d="M${x + 1.500} 3.900H${-x - 1}" stroke="#ffd23f" stroke-width="1.600"/><circle cx="${x + 2.2}" cy="1.200" r="1.900" fill="#fff6a8" stroke="#10183c" stroke-width=".8"/>`;
    return `<path d="${yol}" class="yatak" stroke="#fff" stroke-width="13"/><path d="${yol}" class="yatak" stroke="${karis(OYUNCU[o], 0, .12)}" stroke-width="7.500"/>` +
      cars.map((c, i) => `<g transform="translate(${c.x.toFixed(1)} ${c.y.toFixed(1)}) rotate(${c.a.toFixed(1)})${Math.abs(c.a) > 90 ? ' scale(1 -1)' : ''}"><g class="vagon" style="animation-delay:${i * 90}ms"><rect x="${x}" y="-5" width="${L}" height="17" rx="4" fill="#0a1236" fill-opacity=".28"/>${i ? vagon : loko}</g></g>`).join('');
  }
  const drawnOwner = {};
  function renderBoard() {
    const v = viewer(), can = new Set(mine() && s.phase === 'play' && !s.sub && !cur().offer ? E.claimable(s, s.turn).map(x => x.join('-')) : []);
    for (const { rid, k, r, w, cars } of G.SLOTS) {
      const id = `${rid}-${k}`, el = $('y' + id), o = s ? s.owners[rid][k] : null, other = s && r.colors.length > 1 ? s.owners[rid][1 - k] : null;
      if (o !== null && drawnOwner[id] !== o) {
        drawnOwner[id] = o;
        el.querySelector('.ic').innerHTML = tren(o, r, w, cars);
      }
      const isNew = !!s?.last && s.last.rid === rid && s.last.k === k && s.last.turnNo >= s.turnNo - 1;
      el.setAttribute('class', 'yuva' + (o !== null ? ' dolu' : '') + (isNew ? ' yeni' : '') + (o === null && other !== null && s.players.length <= 3 ? ' kapali' : '') + (can.has(id) ? ' alinir' : '') + (ui.sel && ui.sel[0] === rid && ui.sel[1] === k ? ' secili' : ''));
      if (can.has(id)) { el.setAttribute('tabindex', 0); el.setAttribute('role', 'button'); el.setAttribute('aria-label', `${E.label(r)}, ${r.len} vagon, ${NAMES[r.colors[k]]}. Alınabilir`); }
      else ['tabindex', 'role', 'aria-label'].forEach(a => el.removeAttribute(a));
    }
    const need = new Set(); if (v !== null && s.phase !== 'over') for (const t of s.players[v].tickets) if (!E.ticketDone(s, v, t)) { need.add(MAP.tickets[t].a); need.add(MAP.tickets[t].b); }
    document.querySelectorAll('#harita .sehir').forEach(e => e.classList.toggle('biletli', need.has(e.dataset.c)));
    $('harita').classList.toggle('isaretsiz', !opts.isaret);
    highlight();
  }
  function highlight() {
    const on = new Set(), add = t => { on.add(MAP.tickets[t].a); on.add(MAP.tickets[t].b); };
    if (mine() && cur().offer) ui.pick.forEach(add);
    const h = ui.hover ?? ui.pin;
    if (h && h[0] !== 'p') h[0] === 't' ? add(+h.slice(1)) : MAP.expresses[+h.slice(1)].stops.forEach(c => on.add(c));
    // Oyuncu odağı: üstüne gelinen ya da seçilen oyuncunun hatları öne çıkar, kalanlar soluklaşır
    const oy = !s ? null : h?.[0] === 'p' ? +h.slice(1) : h ? null : ui.odak, odakta = oy !== null && oy !== undefined && oy < s.players.length, ag = new Set();
    for (const { rid, k, r } of G.SLOTS) { const bu = odakta && s.owners[rid][k] === oy; $(`y${rid}-${k}`).classList.toggle('od', bu); if (bu) ag.add(r.a).add(r.b); }
    $('tahta').classList.toggle('odak', odakta); $('tahta').style.setProperty('--o', odakta ? OYUNCU[oy] : '');
    document.querySelectorAll('#harita .sehir').forEach(e => e.classList.toggle('od', ag.has(e.dataset.c)));
    document.querySelectorAll('#harita .sehir').forEach(e => e.classList.toggle('hedefte', on.has(e.dataset.c)));
  }

  // --- parçalar
  const card = (c, { n, tag = 'div', attr = '', cls = '', il = KART.cek() } = {}) => `<${tag} class="kart k-${c} ${c === LOCO ? 'lok' : ''} ${KART.desen(il)} ${cls}" title="${cap(NAMES[c])} · ${KART.ad(il)}" style="--k:${RENK[c][0]};--ky:${RENK[c][1]}" ${attr}><span class="s" aria-hidden="true">${RENK[c][2]}</span>${n === undefined ? `<span class="il" aria-hidden="true">${KART.ad(il)}</span>` : `<span class="n">${n}</span>`}${KART.VAGON[c]}</${tag}>`;
  // Kartların illeri: açık kart yerinde durdukça ili değişmez; çekilen kart ele aynı ille gelir.
  const il = { acik: [], renk: [], el: {}, son: null };
  function acikIl(i) { if (il.renk[i] !== s.open[i]) { il.renk[i] = s.open[i]; il.acik[i] = KART.cek(); } return il.acik[i]; }
  function elIl(v, c, n) { const k = v + c, e = il.el[k]; if (!e || n < e.n) il.el[k] = { n, il: KART.cek() }; else e.n = n; return il.el[k].il; }
  function cekilen(p, a, c) { // hangi il çekildi? a: hamle
    il.son = a?.type === 'open' && il.acik[a.i] !== undefined ? il.acik[a.i] : KART.cek(); if (a?.type === 'open') il.renk[a.i] = null;
    il.el[p + c] = { n: 0, il: il.son }; return il.son;
  }
  const ticket = (t, { pressed, done } = {}) => `<button class="bilet ${done ? 'tamam' : ''}" data-act="${pressed === undefined ? 'bilet' : 'sec'}" data-h="t${t}" data-t="${t}" ${pressed === undefined ? '' : `aria-pressed="${pressed}"`}><span class="y">${MAP.tickets[t].a} – ${MAP.tickets[t].b}</span><span class="p">${MAP.tickets[t].pts}</span></button>`;

  function renderSide() {
    $('oyuncular').innerHTML = s.players.map((p, i) => `<div class="oyuncu ${i === s.turn && s.phase !== 'over' ? 'sirada' : ''}" role="button" tabindex="0" data-act="odak" data-h="p${i}" data-f="p${i}" aria-pressed="${ui.odak === i}" title="${esc(p.name)} oyuncusunun hatlarını göster" style="--r:${OYUNCU[i]};--ry:${OYAZI[i]}"><i>${LOKOM}</i><span class="ad">${esc(p.name)}</span><span class="puan" title="Hatlardan gelen puan">${p.score}</span><span class="ek"><span class="${p.trains <= 8 ? 'az' : ''}">${p.trains} vagon</span><span>${E.handSize(p)} kart</span><span>${p.tickets.length} bilet</span>${net && !net.seats[i].on ? '<span>bağlantı yok</span>' : ''}</span><span class="cubuk"><b style="width:${p.trains / E.RULES.trains * 100}%"></b></span></div>`).join('') + `<p class="ipucu">${ui.odak === null ? 'Hatlarını görmek için bir oyuncuya bas.' : `Yalnız ${esc(s.players[ui.odak].name)} gösteriliyor. Kapatmak için yeniden bas.`}</p>`;
    $('ekspresler').innerHTML = MAP.expresses.map((x, e) => { const w = s.players.map((_, i) => i).filter(i => E.expressDone(s, i, e)); return `<button data-act="pin" data-h="e${e}" title="${x.stops.join(', ')}"><span>${x.name}</span><em>${w.map(i => `<i style="--r:${OYUNCU[i]}"></i>`).join('')}+${x.pts}</em></button>`; }).join('');
    $('gunluk').innerHTML = [...s.log].reverse().slice(0, 60).map(l => `<li><b style="--r:${OYUNCU[l.p]}">${esc(s.players[l.p].name)}</b> ${l.text}</li>`).join('');
  }
  function renderStatus() {
    const son = s.finalLeft !== null && s.phase !== 'over' ? 'Son tur. ' : '', p = cur(); let t;
    if (s.phase === 'over') t = `Oyun bitti, kazanan <b>${esc(s.players[s.result[0].p].name)}</b>`;
    else if (ui.hold) t = 'Turun bitti';
    else if (p.type !== 'human') t = `${esc(p.name)} oynuyor`;
    else if (!mine()) t = `Sıra ${esc(p.name)} oyuncusunda`;
    else if (p.offer) t = '<b>Biletlerini seç</b>';
    else if (s.sub?.kind === 'draw') t = '<b>Bir kart daha çek</b>';
    else if (s.sub?.kind === 'tunnel') t = '<b>Tünel ek kart istiyor</b>';
    else t = `<b>${humans() > 1 ? esc(p.name) + ', sıra sende' : 'Sıra sende'}:</b> kart çek, hat al ya da bilet al`;
    $('durum').innerHTML = son + t;
    $('b-sonuc').hidden = s.phase !== 'over';
  }
  function renderDock() {
    const m = $('masa'), my = mine(), p = my ? cur() : null; m.className = 'masa';
    if (my && p.offer) {
      const key = p.offer.ids.join(); if (ui.pickKey !== key) { ui.pick = new Set(); ui.pickKey = key; }
      const { ids, min } = p.offer; m.classList.add('secim');
      m.innerHTML = `<div class="yazi"><h2>${s.phase === 'setup' ? 'Başlangıç biletlerin' : 'Yeni biletler'}</h2><p>En az ${min} bilet tut. Bitiremediğin biletin puanı düşülür. Seçtiğin şehirler haritada parlar.</p></div><div class="secenek">${ids.map(t => ticket(t, { pressed: ui.pick.has(t) })).join('')}</div><div class="dugmeler"><button class="btn" data-act="biletAl" data-f="biletAl" ${ui.pick.size < min ? 'disabled' : ''}>${ui.pick.size < min ? `${min - ui.pick.size} bilet daha seç` : `${ui.pick.size} bileti tut`}</button></div>`;
      return;
    }
    if (my && s.sub?.kind === 'tunnel') {
      const x = E.tunnelExtra(s), t = s.sub, parts = x ? [x.n ? `${x.n} ${NAMES[t.pay.color]}` : '', x.locos ? `${x.locos} lokomotif` : ''].filter(Boolean).join(' + ') : '';
      m.classList.add('secim');
      m.innerHTML = `<div class="yazi"><h2>${E.label(MAP.routes[t.rid])} tüneli</h2><p>Açılan kartlardan ${t.extra} tanesi uyuyor, ${t.extra} ek kart gerekiyor. ${x ? '' : 'Elindeki kartlar yetmiyor; kartların sana dönecek.'}</p></div><div class="kartlar">${t.cards.map((c, i) => card(c, { il: (t.rid * 7 + i * 29) % 81 })).join('')}</div><div class="dugmeler">${x ? `<button class="btn" data-act="tunelOde">${parts} öde</button>` : ''}<button class="btn ikinci" data-act="tunelBirak">Vazgeç, turu bitir</button></div>`;
      return;
    }
    if (ui.hold) {
      m.classList.add('secim');
      m.innerHTML = `<div class="yazi"><h2>Çektiğin kartlar</h2><p>Baktıktan sonra sırayı devret.</p></div><div class="kartlar">${ui.hold.cards.map((c, i) => card(c, { il: ui.hold.il[i] })).join('')}</div><div class="dugmeler"><button class="btn" data-act="devret">Turu bitir</button></div>`;
      return;
    }
    const v = viewer(), P = v === null ? null : s.players[v], draw = s.sub?.kind === 'draw', free = my && s.phase === 'play';
    const market = `<div class="pazar"><h2>Kart çek</h2><div class="izgara"><button class="kart deste" data-act="deste" data-f="deste" ${free && E.cardsLeft(s) ? '' : 'disabled'}>Kapalı deste<b>${E.cardsLeft(s)}</b></button>${s.open.map((c, i) => c ? card(c, { il: acikIl(i), tag: 'button', attr: `data-act="acik" data-i="${i}" data-f="acik${i}" aria-label="Açık kart: ${NAMES[c]}" ${free && !(draw && c === LOCO) ? '' : 'disabled'}` }) : '<div class="kart bos"></div>').join('')}</div></div>`;
    const hand = P ? `<div class="el"><h2>Elin (${E.handSize(P)})</h2><div class="izgara">${[...COLORS, LOCO].map(c => card(c, { il: elIl(v, c, P.hand[c]), n: P.hand[c], cls: (P.hand[c] ? '' : 'sifir') + (ui.fresh === c ? ' taze' : ''), attr: `data-c="${c}" role="img" aria-label="${P.hand[c]} ${NAMES[c]}"` })).join('')}</div></div>` : `<div class="el"><h2>El</h2><p class="gizli">Kartlar gizli. Sırası gelen oyuncu cihazı aldığında açılır.</p></div>`;
    const tick = `<div class="biletler"><div class="bas"><h2>${P ? 'Biletlerin' : 'Biletler'}</h2>${free ? (E.canPass(s) ? '<button data-act="pas">Pas geç</button>' : `<button data-act="biletCek" ${draw || !s.tickets.length ? 'disabled' : ''}>Yeni bilet al</button>`) : ''}</div><div class="liste">${P ? P.tickets.map(t => [t, E.ticketDone(s, v, t)]).sort((a, b) => a[1] - b[1]).map(([t, done]) => ticket(t, { done })).join('') : ''}</div></div>`;
    m.innerHTML = market + hand + tick;
  }

  // --- hat penceresi
  function renderRoute() {
    const el = $('hat'); el.hidden = !ui.sel; if (!ui.sel) return;
    const [rid, k] = ui.sel, r = MAP.routes[rid], tip = { normal: '', tunel: ' · tünel', feribot: ` · feribot, en az ${r.loco} lokomotif` }[r.type], v = viewer();
    let body = ''; const p = c => `<p>${c}</p>`, why = E.slotState(s, v ?? s.turn, rid, k);
    if (why) body = p(esc(why));
    else if (!mine() || s.phase !== 'play') body = p('Sıra sende değil.');
    else if (s.sub || cur().offer) body = p('Bu tur kart çekiyorsun, hat alamazsın.');
    else {
      const pays = E.payments(s, s.turn, rid, k);
      if (pays.length) body = (r.type === 'tunel' ? p('Üç kart açılır; uyan her kart için bir ek kart ödersin.') : '') + pays.map(x => `<button class="ode" data-act="ode" data-pay='${JSON.stringify(x)}'>${Array(x.n).fill(`<span class="ornek" style="--k:${RENK[x.color || 'gri'][0]};--ky:${RENK[x.color || 'gri'][1]}">${RENK[x.color || 'gri'][2]}</span>`).join('')}${Array(x.locos).fill('<span class="ornek lok">✱</span>').join('')}<span>Bununla al</span></button>`).join('');
      else { const e = E.shortage(s, s.turn, rid, k); body = p(`Henüz alamazsın: ${e.total} kart eksik (${e.ferry === e.total ? 'lokomotif' : `${NAMES[e.color]} ya da lokomotif`}${e.ferry && e.ferry < e.total ? `, en az ${e.ferry} tanesi lokomotif` : ''}).`); }
    }
    el.innerHTML = `<button class="kapat" data-act="kapat" aria-label="Kapat">×</button><h2>${E.label(r)}</h2><p class="bilgi">${cap(NAMES[r.colors[k]])} · ${r.len} vagon · ${POINTS[r.len]} puan${tip}</p>${body}`;
    const slot = G.SLOTS.find(x => x.rid === rid && x.k === k), svg = $('harita'), q = new DOMPoint(slot.mid[0], slot.mid[1]).matrixTransform(svg.getScreenCTM()), box = $('tahta').getBoundingClientRect();
    const x = q.x - box.left, y = q.y - box.top, w = el.offsetWidth, h = el.offsetHeight;
    el.style.left = Math.max(8, Math.min(box.width - w - 8, x + 30 + w > box.width ? x - w - 30 : x + 30)) + 'px';
    el.style.top = Math.max(8, Math.min(box.height - h - 8, y - h / 2)) + 'px';
  }
  function toast(html, ms = 2600) { const b = $('bildirim'); b.innerHTML = html; b.hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => { b.hidden = true; }, ms); }

  function render() {
    const f = document.activeElement?.dataset?.f;
    if (s) { renderStatus(); renderSide(); renderDock(); }
    renderBoard(); if (s) renderRoute();
    if (f) document.querySelector(`[data-f="${f}"]`)?.focus({ preventScroll: true });
    ui.fresh = null;
  }

  // --- ses ve kutlamalar
  let fx = {};
  const doneCount = i => s.players[i].tickets.filter(t => t >= 0 && E.ticketDone(s, i, t)).length;
  const lastKey = () => s.last ? `${s.last.rid}-${s.last.k}` : '';
  const snapshot = () => ({ last: lastKey(), reveal: s.reveal ? s.reveal.turnNo : -1, final: s.finalLeft !== null, turn: -1, over: s.phase === 'over', done: s.players.map((_, i) => doneCount(i)) });
  function at(x, y) { const q = new DOMPoint(x, y).matrixTransform($('harita').getScreenCTM()), b = $('tahta').getBoundingClientRect(); return [q.x - b.left, q.y - b.top]; }
  function burst(x, y, colors, n = 18, text = '') {
    if (SAKIN) return; const box = $('efekt');
    const add = (cls, css) => { const e = document.createElement('i'); e.className = cls; e.style.cssText = `left:${x}px;top:${y}px;${css}`; box.append(e); return e; };
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283, d = 40 + Math.random() * 90, e = add('konfeti', `background:${colors[i % colors.length]}`);
      e.animate([{ transform: 'translate(-50%,-50%) scale(1)', opacity: 1 }, { transform: `translate(${Math.cos(a) * d}px,${Math.sin(a) * d - 30}px) rotate(${a * 200}deg)`, opacity: 1, offset: .6 }, { transform: `translate(${Math.cos(a) * d * 1.2}px,${Math.sin(a) * d + 50}px) rotate(${a * 400}deg)`, opacity: 0 }], { duration: 900 + Math.random() * 600, easing: 'cubic-bezier(.15,.7,.4,1)' }).onfinish = () => e.remove();
    }
    if (text) { const e = add('ucan', `color:${colors[0]}`); e.textContent = text; e.animate([{ transform: 'translate(-50%,-50%) scale(.4)', opacity: 0 }, { transform: 'translate(-50%,-90%) scale(1.25)', opacity: 1, offset: .2 }, { transform: 'translate(-50%,-190%) scale(1)', opacity: 0 }], { duration: 1700 }).onfinish = () => e.remove(); }
  }
  function flyCard(from, c) { // çekilen kart ele uçar
    const to = document.querySelector(`.el [data-c="${c}"]`); if (SAKIN || !from || !to) return;
    const b = to.getBoundingClientRect(), e = document.createElement('div'); e.innerHTML = card(c, { il: il.son }); const k = e.firstChild; k.classList.add('ucankart'); k.style.left = from.left + 'px'; k.style.top = from.top + 'px'; document.body.append(k);
    k.animate([{ transform: 'none' }, { transform: `translate(${(b.left - from.left) / 2}px,${(b.top - from.top) / 2 - 60}px) scale(1.25) rotate(6deg)`, offset: .5 }, { transform: `translate(${b.left - from.left}px,${b.top - from.top}px)` }], { duration: 480, easing: 'ease-in-out' }).onfinish = () => k.remove();
  }
  function celebrate() { // son durumla şimdiki arasındaki olayları duyurur
    const now = snapshot(), L = s.last, isMe = p => net ? p === net.you : s.players[p].type === 'human', human = L && isMe(L.p);
    now.turn = fx.turn;
    if (now.last !== fx.last && L) {
      const r = MAP.routes[L.rid], sl = G.SLOTS.find(x => x.rid === L.rid && x.k === L.k), [x, y] = at(sl.mid[0], sl.mid[1]);
      SES.play('hat', r.len, human ? .9 : .4); burst(x, y, [OYUNCU[L.p], '#ffd23f', '#fff'], human ? 24 : 9, '+' + POINTS[r.len]);
      if (human && now.done[L.p] > fx.done[L.p]) {
        const t = s.players[L.p].tickets.filter(t => E.ticketDone(s, L.p, t)).at(-1); setTimeout(() => { SES.play('tamam'); burst($('tahta').clientWidth / 2, 60, Object.values(RENK).map(z => z[0]), 46); }, 650);
        toast(`<span>${now.done[L.p] - fx.done[L.p] > 1 ? `${now.done[L.p] - fx.done[L.p]} bilet tamamlandı!` : `Bilet tamamlandı!`}</span>`, 3000);
      }
    } else if (now.reveal !== fx.reveal && s.reveal) SES.play('tunel', isMe(s.reveal.p) ? .9 : .4);
    if (now.over && !fx.over) { const w = isMe(s.result[0].p) || !humans(); SES.play(w ? 'kazan' : 'kaybet'); }
    else if (now.final && !fx.final) { SES.play('sontur'); toast('<b>Son tur! Herkesin bir hamlesi kaldı.</b>', 3600); }
    else if (mine() && fx.turn !== s.turnNo && s.phase === 'play' && (net || humans() < s.players.length)) SES.play('sira');
    if (mine()) now.turn = s.turnNo;
    fx = now; SES.mood(now.over ? 0 : now.final ? 2 : 1);
  }
  function options() {
    $('b-hizli').setAttribute('aria-pressed', opts.hizli); $('b-isaret').setAttribute('aria-pressed', opts.isaret);
    for (const k of ['muzik', 'efekt']) { $('v-' + k).value = opts[k]; SES.volume(k, opts[k] / 100); }
    const off = !opts.muzik && !opts.efekt; $('b-sustur').textContent = off ? 'Sesi aç' : 'Tümünü sustur'; $('b-ses').textContent = off ? 'Ses kapalı' : 'Ses';
  }

  // --- akış
  function tick() {
    clearTimeout(timer); save(); render(); celebrate();
    if (s.reveal && ui.seenReveal !== s.reveal.turnNo) {
      ui.seenReveal = s.reveal.turnNo; const v = s.reveal;
      if (!(mine() && s.sub?.kind === 'tunnel')) toast(`<span>${E.label(MAP.routes[v.rid])} tüneli: ${v.extra ? v.extra + ' ek kart' : 'ek kart gerekmedi'}</span>${v.cards.map(c => card(c)).join('')}`, 3200);
    }
    if (s.phase === 'over') { if (!ui.closedResult && !(net && ui.shown)) { ui.shown = true; showResult(); } return; }
    if (ui.hold || net) return;
    if (cur().type !== 'human') { timer = setTimeout(botStep, opts.hizli ? 120 : s.sub ? 550 : 950); return; }
    if (humans() > 1 && ui.unlocked !== s.turnNo) handover();
  }
  function botStep() { if (!s || s.phase === 'over' || cur().type === 'human') return; const a = BOT.decide(s); E.apply(s, a); if (a.got) SES.play('kart', .22); tick(); }
  function act(a, src) {
    if (!mine()) return;
    const from = src?.getBoundingClientRect();
    if (net) { if (!net.busy) { net.busy = true; net.from = from; net.a = a; ui.sel = ui.pin = ui.hover = null; post({ t: 'hamle', a }); } return; }
    const p = s.turn, no = s.turnNo;
    if (!s.sub) ui.drawn = [], ui.drawnIl = [];
    try { E.apply(s, a); } catch (e) { SES.play('hata'); toast(esc(e.message)); return; }
    ui.sel = null; ui.pin = null; ui.hover = null;
    if (a.got) {
      ui.drawn.push(a.got); ui.fresh = a.got; ui.drawnIl.push(cekilen(p, a, a.got));
      if (humans() > 1 && s.turnNo !== no && s.phase !== 'over') ui.hold = { p, cards: ui.drawn, il: ui.drawnIl };
      else if (a.type === 'deck') toast(`<span>Desteden ${NAMES[a.got]} geldi</span>${card(a.got, { il: il.son })}`, 1800);
    }
    if (a.got) SES.play(a.got === LOCO ? 'lok' : 'kart'); else if (a.type === 'keep' || a.type === 'tickets') SES.play('bilet');
    tick(); if (a.got) flyCard(from, a.got);
  }
  function begin(game) {
    s = game; Object.assign(il, { acik: [], renk: [], el: {}, son: null }); Object.assign(ui, { unlocked: -1, hold: null, sel: null, pickKey: -1, pin: null, hover: null, odak: null, drawn: [], drawnIl: [], closedResult: false, shown: false, seenReveal: s.reveal ? s.reveal.turnNo : -1 });
    for (const k in drawnOwner) delete drawnOwner[k];
    fx = snapshot(); buildBoard(); close(); tick();
  }

  // --- örtüler
  const memo = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch { /* kayıt kapalı */ } return null; };
  // Menü manzarası; hareketi oyuncu durdurup oynatabilir (ilk açılışta sistemin "az hareket" ayarına uyar)
  let hareket = memo('demir-aglar-hareket') ? memo('demir-aglar-hareket') === 'ac' : !SAKIN;
  const HERO = '<!--manzara-->', hareketYaz = () => { const m = document.querySelector('.mz'); if (m) { m.classList.toggle('dur', !hareket); m.querySelector('button').textContent = hareket ? 'Hareketi durdur' : 'Hareketi oynat'; } };
  function open(html, cls = '') {
    const o = $('ortu'), eski = o.querySelector('.mz'), sahne = html.startsWith(HERO); o.className = 'ortu ' + cls;
    // Menü ekranları arasında geçerken sahne yeniden kurulmaz, tren yoluna devam eder
    if (sahne && eski) { [...o.children].forEach(e => e !== eski && e.remove()); o.insertAdjacentHTML('afterbegin', html); }
    else o.innerHTML = html + (sahne ? `<div class="mz">${globalThis.DA_MANZARA}<button class="hareket" data-act="hareket"></button></div>` : '');
    hareketYaz(); o.hidden = false; o.scrollTop = 0; $('oyun').inert = true; (o.querySelector('[autofocus]') || o.querySelector('button'))?.focus({ preventScroll: true });
  }
  function close() { $('ortu').hidden = true; $('oyun').inert = false; }
  function showStart() {
    clearTimeout(timer);
    const kinds = [['human', 'İnsan'], ['usta', 'Bot: usta'], ['acemi', 'Bot: acemi']];
    SES.mood(0);
    open(`${HERO}<div class="levha"><h1>Anaray</h1><p class="alt">Türkiye'yi trenle bağla. 2–5 oyuncu, aynı ekranda ya da çevrimiçi.</p>${setup.map((p, i) => `<div class="satir" style="--r:${OYUNCU[i]}"><i></i><input data-in="ad" data-i="${i}" value="${esc(p.name)}" maxlength="18" aria-label="${i + 1}. oyuncunun adı"><select data-in="tur" data-i="${i}" aria-label="${i + 1}. oyuncunun türü">${kinds.map(([v, t]) => `<option value="${v}" ${p.kind === v ? 'selected' : ''}>${t}</option>`).join('')}</select>${setup.length > 2 ? `<button data-act="cikar" data-i="${i}" aria-label="${i + 1}. oyuncuyu çıkar">×</button>` : '<span></span>'}</div>`).join('')}<div class="sira">${setup.length < 5 ? '<button class="btn ikinci" data-act="ekle">Oyuncu ekle</button>' : ''}</div><div class="sira">${stored || (s && s.phase !== 'over') ? '<button class="btn" data-act="devam" autofocus>Kayıtlı oyuna dön</button><button class="btn ikinci" data-act="basla">Yeni oyun başlat</button>' : '<button class="btn" data-act="basla" autofocus>Yeni oyun başlat</button>'}<button class="btn ikinci" data-act="kurallar">Nasıl oynanır?</button></div>${ONLINE ? '<div class="sira cevrim"><button class="btn mavi" data-act="cevrimici">Arkadaşlarınla çevrimiçi oyna</button></div>' : ''}<p class="surum">Bu bir tam sürüm değildir. Geliştirmemi istediğiniz yerler varsa e-posta ile iletebilirsiniz: <a href="mailto:gokscloud@gmail.com?subject=Anaray">gokscloud@gmail.com</a></p></div>`, 'acilis');
  }
  function showRules() {
    open(`<div class="levha kural"><h2>Nasıl oynanır?</h2><p>Biletlerindeki şehirleri kendi hatlarınla birbirine bağla. En çok puanı toplayan kazanır.</p>
<h3>Turunda bir hamle yap</h3><ul><li><b>Kart çek:</b> iki kart al. Açık bir lokomotif alırsan tek kart sayılır.</li><li><b>Hat al:</b> haritada bir hatta tıkla. Uzunluğu kadar aynı renk kart verirsin; gri hat herhangi tek bir rengi kabul eder. Lokomotif her rengin yerine geçer. Beyaz parlayan hatları hemen alabilirsin.</li><li><b>Bilet al:</b> üç bilet gelir, en az birini tutarsın.</li></ul>
<h3>Özel hatlar</h3><ul><li><b>Tünel</b> (kesikli çerçeve): üç kart açılır, ödediğin renge uyan her kart ve her lokomotif için bir ek kart gerekir. İstemezsen vazgeçersin.</li><li><b>Feribot</b> (yuvarlak işaretli): her işaret için bir lokomotif ister.</li><li><b>Çift hat:</b> 2–3 oyuncuda yalnızca biri alınabilir.</li></ul>
<h3>Puanlar</h3><p>Hat uzunluğu 1, 2, 3, 4, 5, 6 için sırayla 1, 2, 4, 7, 10, 15 puan. Biten bilet puanını ekler, bitmeyen düşer. En uzun kesintisiz yol ${E.RULES.longest} puan.</p>
<h3>Haritada gezinme</h3><p>Fare tekerleğiyle ya da + ve − düğmeleriyle yakınlaştır, sürükleyerek gez. Sağdaki panelde bir oyuncuya basınca yalnız onun hatları öne çıkar.</p><h3>Ünlü ekspresler</h3><p>Bir ekspresin bütün duraklarını kendi ağında birbirine bağlayan her oyuncu bonusunu alır. Güzergâhın aynı olması gerekmez.</p><ul>${MAP.expresses.map(x => `<li>${x.name} (+${x.pts}): ${x.stops.join(', ')}</li>`).join('')}</ul>
<h3>Oyunun sonu</h3><p>Birinin ${E.RULES.endAt} ya da daha az vagonu kalınca herkes son bir tur oynar. Herkes ${E.RULES.trains} vagonla başlar.</p><div class="sira"><button class="btn" data-act="kuralKapat" autofocus>Anladım</button></div></div>`);
  }
  function handover() {
    const n = s.players.length, news = s.log.filter(l => l.n > s.turnNo - n && l.n < s.turnNo && !/çekti|açıktan/.test(l.text)).slice(-6);
    open(`<div class="levha devir"><h2>Sıra ${esc(cur().name)} oyuncusunda</h2><p>Cihazı ona ver. Kartları yalnızca o görmeli.</p>${news.length ? `<ul>${news.map(l => `<li><b>${esc(s.players[l.p].name)}</b> ${l.text}</li>`).join('')}</ul>` : ''}<div class="sira" style="justify-content:center"><button class="btn" data-act="hazir" autofocus>Hazırım, kartlarımı göster</button></div></div>`, 'devirme'); $('ortu').style.setProperty('--r', OYUNCU[s.turn]);
  }
  function showResult() {
    const R = s.result, z = v => v > 0 ? '+' + v : v < 0 ? '−' + -v : '0';
    open(`<div class="levha" style="width:min(820px,100%)"><h2>${esc(s.players[R[0].p].name)} kazandı</h2><div class="kaydir"><table><thead><tr><th>Oyuncu</th><th>Hatlar</th><th>Biten bilet</th><th>Bitmeyen</th><th>En uzun yol</th><th>Ekspres</th><th>Toplam</th></tr></thead><tbody>${R.map(r => `<tr><td style="--r:${OYUNCU[r.p]}">${esc(s.players[r.p].name)}</td><td>${r.routes}</td><td>${z(r.plus)}</td><td>${z(-r.minus)}</td><td>${z(r.long)} (${r.length})</td><td>${z(r.exPts)}</td><td>${r.total}</td></tr>`).join('')}</tbody></table></div>${R.map(r => `<details><summary>${esc(s.players[r.p].name)}: bilet ve ekspresler</summary>${r.tickets.map(x => `<p>${x.done ? '✓' : '✗'} ${MAP.tickets[x.t].a} – ${MAP.tickets[x.t].b} (${x.done ? '+' : '−'}${MAP.tickets[x.t].pts})</p>`).join('')}${r.ex.map(e => `<p>✓ ${MAP.expresses[e].name} (+${MAP.expresses[e].pts})</p>`).join('')}</details>`).join('')}<div class="sira">${!net ? '<button class="btn" data-act="menu" autofocus>Yeni oyun</button>' : net.host ? '<button class="btn" data-act="tekrar" autofocus>Aynı odada yeni oyun</button>' : '<p class="bekle">Yeni oyunu oda sahibi başlatır.</p>'}<button class="btn ikinci" data-act="haritayaBak">Haritaya bak</button></div></div>${SAKIN ? '' : `<div class="yagmur" aria-hidden="true">${Array.from({ length: 70 }, (_, i) => `<i style="left:${Math.random() * 100}%;background:${Object.values(RENK)[i % 6][0]};animation-delay:${(Math.random() * 2.5).toFixed(2)}s;animation-duration:${(2.6 + Math.random() * 2).toFixed(2)}s"></i>`).join('')}</div>`}`, 'saydam');
  }

  // --- çevrimiçi oda
  const ONLINE = location.protocol.startsWith('http') ? location.origin : '/*SUNUCU*/', open_ = u => window.open(u, '_blank', 'noopener');
  const roomCode = v => /^[A-Z]{5}$/.exec(String(v).trim().toUpperCase())?.[0];
  const seatKey = c => 'demir-aglar-oda-' + c;
  function readName() { const n = $('o-ad').value.trim(); if (!n) { $('o-ad').focus(); return ''; } memo('demir-aglar-ad', n); return n; }
  function post(m) { if (net?.ws?.readyState === 1) net.ws.send(JSON.stringify(m)); else if (net) { net.busy = false; toast('Bağlantı yok, yeniden bağlanılıyor.'); } }
  function connect(code, name) {
    if (s && !net && s.phase !== 'over') stored = s;
    clearTimeout(timer); save(); s = null;
    let key = memo(seatKey(code)); if (!key) { key = crypto.randomUUID(); memo(seatKey(code), key); }
    const me = net = { code, name, key, you: -1, host: false, seats: [], live: false, busy: false, tries: 0, done: false };
    history.replaceState(null, '', '#' + code); $('b-hizli').hidden = true;
    const dial = () => {
      if (net !== me || me.done) return;
      const ws = me.ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws/${code}`); let beat = 0;
      ws.onopen = () => { ws.send(JSON.stringify({ t: 'gir', anahtar: key, ad: name })); beat = setInterval(() => ws.readyState === 1 && ws.send('ping'), 25000); };
      ws.onmessage = e => { if (net === me && e.data !== 'pong') { me.tries = 0; $('baglanti').hidden = true; receive(JSON.parse(e.data)); } };
      ws.onclose = () => { clearInterval(beat); if (net !== me || me.done || me.ws !== ws) return; me.busy = false; $('baglanti').hidden = false; setTimeout(dial, Math.min(8000, 500 * 2 ** me.tries++)); };
    };
    dial();
  }
  function leaveRoom() {
    if (!net) return; net.done = true; memo(seatKey(net.code), null); const w = net.ws; setTimeout(() => w?.close(), 300);
    net = null; s = null; ui.sel = null; $('b-hizli').hidden = false; $('baglanti').hidden = true; for (const k in drawnOwner) delete drawnOwner[k]; buildBoard(); renderBoard(); $('hat').hidden = true;
    history.replaceState(null, '', location.pathname);
  }
  function receive(m) {
    if (m.t === 'yok') { leaveRoom(); showOnline(m.m); return; }
    if (m.t === 'hata') { net.busy = false; SES.play('hata'); toast(esc(m.m)); return; }
    if (m.t !== 'oda' && m.t !== 'durum') return;
    const old = net.seats, n = old.length; Object.assign(net, { you: m.you, host: m.host, seats: m.seats });
    if (m.t === 'oda') { net.live = false; net.busy = false; s = null; if (m.seats.length > n && n) SES.play('sira'); showLobby(); return; }
    if (!net.live) { net.live = true; net.busy = false; begin(m.s); return; }
    m.seats.forEach((p, i) => { if (i !== m.you && old[i] && old[i].on !== p.on) toast(p.on ? `${esc(p.name)} geri döndü.` : `${esc(p.name)} bağlantısını kaybetti. Dönmezse yerine bot oynar.`, 3600); });
    const same = s.turnNo === m.s.turnNo && s.log.at(-1)?.text === m.s.log.at(-1)?.text && s.log.length === m.s.log.length, last = m.s.log.at(-1);
    s = m.s; if (m.how) net.busy = false; // yalnızca kendi hamlemizin yanıtı 'how' taşır
    if (m.got) {
      ui.fresh = m.got; cekilen(net.you, net.a, m.got); SES.play(m.got === LOCO ? 'lok' : 'kart'); if (m.how === 'deck') toast(`<span>Desteden ${NAMES[m.got]} geldi</span>${card(m.got, { il: il.son })}`, 1800);
    } else if (!same && last && last.p !== net.you && /çekti|açıktan/.test(last.text)) SES.play('kart', .22);
    if (ui.sel && s.owners[ui.sel[0]][ui.sel[1]] !== null) ui.sel = null;
    tick(); if (m.got) flyCard(net.from, m.got);
  }
  function showOnline(err = '') {
    SES.mood(0); const c = roomCode(location.hash.slice(1)) || '', name = memo('demir-aglar-ad') || (setup[0].name === 'Oyuncu 1' ? '' : setup[0].name);
    open(`${HERO}<div class="levha"><h1>Çevrimiçi oyna</h1><p class="alt">Oda kur, kodu arkadaşlarına gönder. Üyelik gerekmez.</p>${err ? `<p class="uyari" role="alert">${esc(err)}</p>` : ''}<label class="alan">Adın<input id="o-ad" maxlength="18" value="${esc(name)}" autocomplete="nickname" ${name ? '' : 'autofocus'}></label><label class="alan">Oda kodu<input id="o-kod" class="kod" maxlength="5" value="${c}" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="Kodun varsa yaz"></label><div class="sira"><button class="btn ${c ? '' : 'ikinci'}" data-act="katil" ${name && c ? 'autofocus' : ''}>Odaya katıl</button><button class="btn ${c ? 'ikinci' : ''}" data-act="odaKur" ${name && !c ? 'autofocus' : ''}>Yeni oda kur</button><button class="btn ikinci" data-act="geri">Geri</button></div></div>`, 'acilis');
  }
  function showLobby() {
    SES.mood(0); const kind = { human: '', usta: 'Bot: usta', acemi: 'Bot: acemi' }, n = net.seats.length;
    open(`${HERO}<div class="levha"><p class="alt" style="margin:0">Oda kodu</p><h1 class="odakod">${net.code}</h1><div class="sira" style="margin:10px 0 18px"><button class="btn mavi" data-act="kopyala">Davet bağlantısını kopyala</button><input id="o-link" readonly hidden aria-label="Davet bağlantısı"></div>${net.seats.map((p, i) => `<div class="satir" style="--r:${OYUNCU[i]}"><i></i><span class="kisi">${esc(p.name)}${i === net.you ? ' (sen)' : ''}</span><span class="alt" style="margin:0">${p.on ? kind[p.kind] : 'bağlantı yok'}</span>${net.host && i !== net.you ? `<button data-act="koltuk" data-i="${i}" aria-label="${esc(p.name)} oyuncusunu çıkar">×</button>` : '<span></span>'}</div>`).join('')}${net.host ? `${n < 5 ? '<div class="sira"><button class="btn ikinci" data-act="botEkle" data-s="usta">Usta bot ekle</button><button class="btn ikinci" data-act="botEkle" data-s="acemi">Acemi bot ekle</button></div>' : ''}<div class="sira"><button class="btn" data-act="odaBasla" ${n < 2 ? 'disabled' : 'autofocus'}>${n < 2 ? 'Bir oyuncu daha bekleniyor' : `${n} kişiyle başlat`}</button><button class="btn ikinci" data-act="kurallar">Nasıl oynanır?</button><button class="btn ikinci" data-act="ayril">Odadan ayrıl</button></div>` : '<p class="bekle">Oyunu oda sahibi başlatacak.</p><div class="sira"><button class="btn ikinci" data-act="kurallar">Nasıl oynanır?</button><button class="btn ikinci" data-act="ayril">Odadan ayrıl</button></div>'}</div>`, 'acilis');
  }
  function showRoomMenu() {
    open(`<div class="levha"><h2>Oda ${net.code}</h2><p>Ayrılırsan yerine bot oynar ve bu oyuna geri dönemezsin. Sayfayı kapatırsan aynı bağlantıyla dönebilirsin. Üç dakika hamle yapmayanın turunu bot oynar.</p><div class="sira"><button class="btn" data-act="odayaDon" autofocus>Oyuna dön</button><button class="btn ikinci" data-act="ayril">Odadan ayrıl</button></div></div>`, 'saydam');
  }

  // --- olaylar
  const readSetup = () => document.querySelectorAll('[data-in]').forEach(e => { setup[e.dataset.i][e.dataset.in === 'ad' ? 'name' : 'kind'] = e.value; });
  // Harita yakınlaştırma: tekerlek, düğmeler ve sürükleme
  const yk = { k: 1, x: 0, y: 0 }; let ykBekle, surukle = null, surdu = false;
  function yakinlas(k, px, py) {
    const b = $('tahta').getBoundingClientRect(), y = Math.max(1, Math.min(3, k)), q = y / yk.k;
    px ??= b.width / 2; py ??= b.height / 2; yk.x = px - (px - yk.x) * q; yk.y = py - (py - yk.y) * q; yk.k = y; ykYaz();
  }
  function ykYaz() {
    const b = $('tahta').getBoundingClientRect(), m = $('katman'); yk.x = Math.min(0, Math.max(b.width * (1 - yk.k), yk.x)); yk.y = Math.min(0, Math.max(b.height * (1 - yk.k), yk.y));
    m.style.willChange = 'transform'; m.style.transform = yk.k === 1 ? '' : `translate(${yk.x}px,${yk.y}px) scale(${yk.k})`; $('b-tum').hidden = yk.k === 1; $('tahta').classList.toggle('yakinda', yk.k > 1);
    clearTimeout(ykBekle); ykBekle = setTimeout(() => { m.style.willChange = ''; }, 180); if (s && ui.sel) renderRoute(); // durunca harita yeni boyda net çizilir
  }
  const dar = matchMedia('(max-width:980px)');
  $('tahta').addEventListener('wheel', e => { if (dar.matches || e.target.closest('#hat')) return; e.preventDefault(); const b = $('tahta').getBoundingClientRect(); yakinlas(yk.k * Math.exp(-e.deltaY * (e.deltaMode ? .05 : .0016)), e.clientX - b.left, e.clientY - b.top); }, { passive: false });
  $('tahta').addEventListener('pointerdown', e => { surdu = false; if (yk.k > 1 && !e.button && !e.target.closest('#hat,#yakin')) surukle = { x: e.clientX, y: e.clientY, a: yk.x, b: yk.y }; });
  addEventListener('pointermove', e => { if (!surukle) return; const x = e.clientX - surukle.x, y = e.clientY - surukle.y; if (!surdu && Math.hypot(x, y) < 6) return; surdu = true; yk.x = surukle.a + x; yk.y = surukle.b + y; ykYaz(); });
  ['pointerup', 'pointercancel'].forEach(t => addEventListener(t, () => { surukle = null; }));
  $('tahta').addEventListener('click', e => { if (surdu) { surdu = false; e.stopPropagation(); } }, true); // sürükleme hat seçmesin
  dar.addEventListener('change', () => yakinlas(1));

  const ACT = {
    yakin(d) { yakinlas(+d.y ? yk.k * (+d.y > 0 ? 1.35 : 1 / 1.35) : 1); },
    odak(d) { const i = +d.h.slice(1); ui.sus = ui.odak === i ? d.h : null; ui.odak = ui.odak === i ? null : i; ui.hover = null; renderSide(); highlight(); document.querySelector(`[data-f="p${i}"]`)?.focus({ preventScroll: true }); },
    hareket() { hareket = !hareket; memo('demir-aglar-hareket', hareket ? 'ac' : 'kapali'); hareketYaz(); },
    hat(d) { ui.sel = ui.sel && ui.sel[0] === +d.rid && ui.sel[1] === +d.k ? null : [+d.rid, +d.k]; renderBoard(); renderRoute(); },
    kapat() { ui.sel = null; renderBoard(); renderRoute(); },
    ode(d) { act({ type: 'claim', rid: ui.sel[0], k: ui.sel[1], pay: JSON.parse(d.pay) }); },
    deste(d, b) { act({ type: 'deck' }, b); }, acik(d, b) { act({ type: 'open', i: +d.i }, b); },
    biletCek() { act({ type: 'tickets' }); }, pas() { act({ type: 'pass' }); },
    sec(d) { const t = +d.t; ui.pick.has(t) ? ui.pick.delete(t) : ui.pick.add(t); renderDock(); highlight(); document.querySelector(`[data-act=sec][data-t="${t}"]`)?.focus(); },
    biletAl() { act({ type: 'keep', ids: [...ui.pick] }); },
    tunelOde() { act({ type: 'tunnelPay' }); }, tunelBirak() { act({ type: 'tunnelQuit' }); },
    devret() { ui.hold = null; tick(); }, hazir() { ui.unlocked = s.turnNo; close(); tick(); },
    bilet(d) { ACT.pin(d); }, pin(d) { ui.pin = ui.pin === d.h ? null : d.h; highlight(); },
    ekle() { readSetup(); const names = ['Makinist Demir', 'Kondüktör Ray', 'Makasçı Yolcu', 'Biletçi Garip', 'Şef İstasyon'].filter(n => !setup.some(p => p.name === n)); setup.push({ name: names[0], kind: 'usta' }); showStart(); },
    cikar(d) { readSetup(); setup.splice(+d.i, 1); showStart(); },
    basla() { readSetup(); stored = null; begin(E.newGame({ players: setup.map((p, i) => ({ name: p.name.trim() || `Oyuncu ${i + 1}`, type: p.kind === 'human' ? 'human' : 'bot', level: p.kind === 'human' ? null : p.kind })) })); },
    devam() { if (s && s.phase !== 'over') { close(); tick(); } else { const g = stored; stored = null; begin(g); } },
    kurallar() { if (!$('ortu').hidden && document.querySelector('[data-in]')) readSetup(); clearTimeout(timer); showRules(); },
    kuralKapat() { if (net && !s) showLobby(); else if (s && s.phase !== 'over') { close(); tick(); } else if (s) { close(); render(); } else showStart(); },
    menu() { net ? showRoomMenu() : showStart(); }, haritayaBak() { ui.closedResult = true; close(); render(); }, sonuc() { showResult(); },
    ses() { const h = !$('ses').hidden; $('ses').hidden = h; $('b-ses').setAttribute('aria-expanded', !h); },
    sustur() { const off = !opts.muzik && !opts.efekt; if (off) Object.assign(opts, opts.once || { muzik: 55, efekt: 80 }); else { opts.once = { muzik: opts.muzik, efekt: opts.efekt }; opts.muzik = opts.efekt = 0; } options(); save(); },
    cevrimici() { if (document.querySelector('[data-in]')) readSetup(); if (!location.protocol.startsWith('http')) { open_(ONLINE); return; } showOnline(); },
    async odaKur() {
      const name = readName(); if (!name) return;
      try { const q = await (await fetch('/api/oda', { method: 'POST' })).json(); if (!q.code) throw new Error(q.hata); connect(q.code, name); } catch { showOnline('Oda açılamadı. Bağlantını kontrol edip yeniden dene.'); }
    },
    katil() { const name = readName(), c = roomCode($('o-kod').value); if (!name) return; if (!c) return showOnline('Oda kodu 5 harften oluşur.'); connect(c, name); },
    geri() { showStart(); }, odayaDon() { close(); if (s) render(); else showLobby(); },
    ayril() { post({ t: 'ayril' }); leaveRoom(); showStart(); },
    botEkle(d) { post({ t: 'bot', seviye: d.s }); }, koltuk(d) { post({ t: 'cikar', i: +d.i }); }, odaBasla() { post({ t: 'basla' }); }, tekrar() { post({ t: 'tekrar' }); },
    async kopyala(d, b) { const u = `${location.origin}/#${net.code}`; try { await navigator.clipboard.writeText(u); b.textContent = 'Kopyalandı'; } catch { $('o-link').hidden = false; $('o-link').value = u; $('o-link').select(); } },
    hizli() { opts.hizli = !opts.hizli; options(); save(); }, isaret() { opts.isaret = !opts.isaret; options(); save(); renderBoard(); }
  };
  const QUIET = new Set(['deste', 'acik', 'ode', 'biletAl', 'biletCek']);
  ['pointerdown', 'keydown'].forEach(t => document.addEventListener(t, () => SES.unlock(), true));
  for (const k of ['muzik', 'efekt']) { $('v-' + k).addEventListener('input', e => { opts[k] = +e.target.value; options(); }); $('v-' + k).addEventListener('change', () => { save(); if (k === 'efekt') SES.play('sira'); }); }
  document.addEventListener('click', e => {
    if (!$('ses').hidden && !e.target.closest('#ses,#b-ses')) ACT.ses();
    const b = e.target.closest('[data-act]');
    if (!b) { if (ui.sel && !e.target.closest('#hat')) ACT.kapat(); return; }
    if (!b.disabled && (s || b.closest('#ortu'))) { if (!QUIET.has(b.dataset.act)) SES.play('tik'); ACT[b.dataset.act](b.dataset, b); }
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && ui.sel) ACT.kapat();
    if ((e.key === 'Enter' || e.key === ' ') && e.target.classList?.contains('yuva')) { e.preventDefault(); ACT.hat(e.target.dataset); document.querySelector('#hat .ode')?.focus(); }
  });
  const hov = e => { let h = e.target.closest?.('[data-h]')?.dataset.h ?? null; if (h !== ui.sus) ui.sus = null; // yeni kapatılan oyuncu, fare üstünden ayrılana dek yeniden vurgulanmaz
    if (h && (h === ui.sus || (h[0] === 'p' && e.type === 'focusin'))) h = null; if (h !== ui.hover) { ui.hover = h; highlight(); } };
  document.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.classList?.contains('oyuncu')) { e.preventDefault(); ACT.odak(e.target.dataset); } });
  document.addEventListener('mouseover', hov); document.addEventListener('focusin', hov);
  addEventListener('resize', () => { if (yk.k > 1) ykYaz(); if (s) renderRoute(); });
  new ResizeObserver(() => globalThis.DA_SCENE.etiket($('sahne'))).observe($('sahne'));

  document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'o-kod') ACT.katil(); if (e.key === 'Enter' && e.target.id === 'o-ad') roomCode($('o-kod').value) ? ACT.katil() : ACT.odaKur(); });
  addEventListener('hashchange', () => { if (!net && roomCode(location.hash.slice(1))) showOnline(); });
  buildBoard(); options(); renderBoard();
  setTimeout(() => SES.hazirla(), 600);
  const invited = location.protocol.startsWith('http') && roomCode(location.hash.slice(1));
  if (invited && memo(seatKey(invited))) { showStart(); connect(invited, memo('demir-aglar-ad') || 'Yolcu'); } else invited ? showOnline() : showStart();
})();
