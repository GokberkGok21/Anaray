// Müzik ve ses efektleri. Hepsi tarayıcıda anında sentezlenir; dosya ya da telif gerektiren kayıt yok.
// Müzik: 9/8 karşılama ritmi (2+2+2+3), re hicaz, tren temposunda.
(function () {
  const HZ = n => 440 * 2 ** ((n - 69) / 12), D4 = 62;

  function kit(ctx, ham) { // bir AudioContext için çalgılar. ham: müzik sıkıştırıcıya girmeden çıkar
    const master = ctx.createDynamicsCompressor(); master.threshold.value = -14; master.ratio.value = 5; master.attack.value = .004; master.release.value = .18;
    const trim = ctx.createGain(); trim.gain.value = .66; master.connect(trim).connect(ctx.destination);
    const music = ctx.createGain(), sfx = ctx.createGain(); const boost = ctx.createGain(); boost.gain.value = 2.4; music.connect(ham ? ctx.destination : master); sfx.connect(boost).connect(master);
    const len = Math.floor(ctx.sampleRate * 1.5), imp = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = imp.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3; }
    const room = ctx.createConvolver(); room.buffer = imp;
    const wetM = ctx.createGain(), wetS = ctx.createGain(); wetM.gain.value = wetS.gain.value = 1;
    const roomS = ctx.createConvolver(); roomS.buffer = imp; wetM.connect(room).connect(music); wetS.connect(roomS).connect(sfx);
    const nb = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate), nd = nb.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;

    const env = (t, a, d, v, bus, wet = 0) => {
      const g = ctx.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + d);
      g.connect(bus); if (wet) { const w = ctx.createGain(); w.gain.value = wet; g.connect(w).connect(bus === music ? wetM : wetS); }
      return g;
    };
    const osc = (type, f, t, end, to, det = 0) => { const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); o.detune.value = det; o.connect(to); o.start(t); o.stop(end); return o; };
    const noise = (t, dur, type, f, q, v, bus = music, a = .002, wet = 0) => {
      const s = ctx.createBufferSource(); s.buffer = nb; s.loop = true; const b = ctx.createBiquadFilter(); b.type = type; b.frequency.setValueAtTime(f, t); b.Q.value = q;
      s.connect(b).connect(env(t, a, dur, v, bus, wet)); s.start(t, Math.random() * .9); s.stop(t + a + dur + .05); return b;
    };
    const I = {
      dum(t, v = 1) { const o = osc('sine', 150, t, t + .4, env(t, .002, .3, .75 * v, music)); o.frequency.exponentialRampToValueAtTime(58, t + .11); noise(t, .03, 'lowpass', 900, 1, .25 * v); },
      tek(t, v = 1) { noise(t, .07, 'bandpass', 3100, 2.2, .55 * v, music, .001, .15); osc('triangle', 830, t, t + .1, env(t, .001, .05, .16 * v, music)); },
      ka(t, v = 1) { noise(t, .04, 'bandpass', 4300, 3, .3 * v, music, .001); },
      chug(t, v = 1) { noise(t, .055, 'highpass', 5600, .7, .11 * v, music, .004); },
      crash(t) { noise(t, 1.3, 'highpass', 4200, .5, .2, music, .003, .4); },
      bass(t, n, d) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(950, t); f.frequency.exponentialRampToValueAtTime(220, t + d); f.Q.value = 5; f.connect(env(t, .006, d, .38, music)); osc('sawtooth', HZ(n), t, t + d + .1, f); osc('sine', HZ(n), t, t + d + .1, f); },
      saz(t, n, d, v = 1) { // çift telli mızraplı saz
        for (const [k, dt] of [[0, 0], [12, .012]]) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = 3; f.frequency.setValueAtTime(5200, t + dt); f.frequency.exponentialRampToValueAtTime(900, t + dt + .22); f.connect(env(t + dt, .003, Math.max(.22, d * 1.3), (k ? .07 : .17) * v, music, .22)); osc('sawtooth', HZ(n + k), t + dt, t + dt + d * 1.3 + .4, f, -6); osc('sawtooth', HZ(n + k), t + dt, t + dt + d * 1.3 + .4, f, 7); }
        noise(t, .015, 'bandpass', 2600, 1, .12 * v);
      },
      klarnet(t, n, d, v = 1) {
        const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1900; f.Q.value = 1.5; const g = ctx.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(.13 * v, t + .03); g.gain.setValueAtTime(.12 * v, t + d * .8); g.gain.linearRampToValueAtTime(.0001, t + d + .05);
        f.connect(g).connect(music); const w = ctx.createGain(); w.gain.value = .35; g.connect(w).connect(wetM);
        const o = osc('square', HZ(n) * .965, t, t + d + .1, f); o.frequency.exponentialRampToValueAtTime(HZ(n), t + .045); const l = ctx.createOscillator(), lg = ctx.createGain(); l.frequency.value = 5.6; lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(HZ(n) * .012, t + d * .7); l.connect(lg).connect(o.frequency); l.start(t); l.stop(t + d + .1);
      },
      yayli(t, notes, d, v = 1) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1500; const g = ctx.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(.035 * v, t + d * .3); g.gain.linearRampToValueAtTime(.0001, t + d); f.connect(g).connect(music); g.connect(wetM); notes.forEach((n, i) => { osc('sawtooth', HZ(n), t, t + d, f, i % 2 ? 6 : -6); }); },
      vurgu(t, notes) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(3200, t); f.frequency.exponentialRampToValueAtTime(700, t + .2); f.connect(env(t, .006, .24, .1, music, .4)); notes.forEach(n => osc('sawtooth', HZ(n), t, t + .3, f)); }
    };
    return { ctx, music, sfx, I, env, osc, noise };
  }

  // Ezgiler: [vuruş (0-8), süre, re'den yarım ses]
  const A = [[[0, 2, 7], [2, 1, 8], [3, 1, 7], [4, 2, 5], [6, 1, 4], [7, 1, 5], [8, 1, 7]], [[0, 2, 5], [2, 1, 4], [3, 1, 1], [4, 2, 4], [6, 3, 0]], [[0, 2, 7], [2, 1, 10], [3, 1, 8], [4, 2, 7], [6, 1, 5], [7, 1, 7], [8, 1, 8]], [[0, 4, 7], [4, 1, 5], [5, 1, 4], [6, 3, 7]],
    [[0, 2, 12], [2, 1, 10], [3, 1, 8], [4, 2, 10], [6, 1, 8], [7, 1, 7], [8, 1, 5]], [[0, 2, 8], [2, 1, 7], [3, 1, 5], [4, 2, 7], [6, 1, 5], [7, 1, 4], [8, 1, 1]], [[0, 2, 4], [2, 1, 5], [3, 1, 4], [4, 2, 1], [6, 1, 4], [7, 1, 1], [8, 1, 0]], [[0, 2, 0], [2, 1, 0], [3, 1, 1], [4, 1, 4], [5, 1, 5], [6, 3, 0]]];
  const Bz = [[[0, 3, 12], [3, 1, 13], [4, 2, 12], [6, 1, 10], [7, 1, 8], [8, 1, 10]], [[0, 6, 12], [6, 1, 8], [7, 1, 10], [8, 1, 12]], [[0, 2, 13], [2, 1, 12], [3, 1, 10], [4, 2, 12], [6, 1, 10], [7, 1, 8], [8, 1, 7]], [[0, 4, 8], [4, 1, 7], [5, 1, 5], [6, 3, 7]],
    [[0, 3, 12], [3, 1, 13], [4, 2, 15], [6, 1, 13], [7, 1, 12], [8, 1, 10]], [[0, 4, 12], [4, 1, 10], [5, 1, 8], [6, 3, 10]], [[0, 2, 8], [2, 1, 7], [3, 1, 5], [4, 2, 7], [6, 1, 5], [7, 1, 4], [8, 1, 1]], [[0, 2, 4], [2, 1, 5], [3, 1, 7], [4, 2, 4], [6, 3, 0]]];
  const RIFF = [0, 0, 1, 0, 4, 1, 0, -2, 0].map((n, i) => [i, 1, n]), Cc = [0, 0, 0, 0, 5, 5, 0, 0].map(k => RIFF.map(([b, d, n]) => [b, d, n === 4 && k ? 3 + k : n + k]));
  const AK = { D: [38, [57, 62, 66]], Gm: [43, [55, 62, 67, 70]], Cm: [36, [55, 60, 63]], Bb: [34, [58, 62, 65]], F: [41, [57, 60, 65]] };
  const FORM = [['A', A, ['D', 'D', 'Gm', 'D', 'Gm', 'D', 'D', 'D']], ['A2', A, ['D', 'D', 'Gm', 'D', 'Gm', 'D', 'Cm', 'D']], ['B', Bz, ['Gm', 'Gm', 'Cm', 'D', 'Bb', 'F', 'Gm', 'D']], ['A2', A, ['D', 'D', 'Gm', 'D', 'Gm', 'D', 'Cm', 'D']], ['C', Cc, ['D', 'D', 'D', 'D', 'Gm', 'Gm', 'D', 'D']], ['B', Bz, ['Gm', 'Gm', 'Cm', 'D', 'Bb', 'F', 'Gm', 'D']]];
  const beat = mood => mood === 2 ? .172 : mood === 1 ? .198 : .222; // sekizlik süresi

  // Bir ölçüyü zamanla. mood: 0 menü (sakin), 1 oyun, 2 son tur (hızlı ve dolu)
  function bar(K, n, t, mood) {
    const q = beat(mood), sec = FORM[Math.floor(n / 8) % FORM.length], i = n % 8, [name, mel, ch] = sec, [root, chord] = AK[ch[i]], { I } = K, full = mood > 0 && name !== 'A', at = b => t + b * q;
    if (mood > 0) {
      I.dum(at(0)); I.tek(at(2)); I.dum(at(4), .8); I.tek(at(6)); I.tek(at(8), .7);
      [1, 3, 5, 7].forEach(b => I.ka(at(b), .7)); if (full) [6.5, 7.5].forEach(b => I.ka(at(b), .9));
      if (i === 7) [6, 6.5, 7, 7.5, 8, 8.5].forEach((b, k) => I.tek(at(b), .4 + k * .12));
      if (i === 0 && full) I.crash(at(0));
    } else { I.dum(at(0), .5); I.ka(at(2), .8); I.ka(at(4), .6); I.ka(at(6), .8); I.ka(at(8), .6); }
    for (let b = 0; b < 18; b++) I.chug(at(b / 2), (b % 4 === 0 ? 1.5 : b % 2 ? .5 : .85) * (mood ? 1 : .6));
    if (name === 'C') mel[i].forEach(([b, , x]) => I.bass(at(b), 38 + x, q * .9)); else [[0, 0], [2, 12], [4, 0], [6, 7], [8, 12]].forEach(([b, k]) => I.bass(at(b), root + k, q * (b === 6 ? 1.6 : 1.2)));
    mel[i].forEach(([b, d, x]) => {
      if (name === 'B') { I.klarnet(at(b), D4 + x, d * q * .95); if (mood === 2) I.saz(at(b), D4 + x, d * q, .5); }
      else { I.saz(at(b), D4 + x, d * q, name === 'C' ? .8 : 1); if (d >= 2 && name !== 'C') I.saz(at(b + 1), D4 + x, q * .7, .5); if (name === 'A2') I.klarnet(at(b), D4 + x, d * q * .9, .55); }
    });
    I.yayli(at(0), chord, 9 * q, name === 'B' ? 1.5 : 1);
    if (name === 'C' && i % 2 === 1 || mood === 2 && i % 4 === 3) [6, 7, 8].forEach(b => I.vurgu(at(b), chord));
    return 9 * q;
  }

  // Efektler. v: ses düzeyi (rakip hamleleri kısık)
  function effects(K) {
    const { ctx, sfx, env, osc, noise } = K, now = () => ctx.currentTime + .01;
    const tone = (t, f, d, v, type = 'sine', wet = .2) => osc(type, f, t, t + d + .1, env(t, .005, d, v, sfx, wet));
    const whistle = (t, d, v) => [620, 740, 932].forEach(f => { const o = osc('sawtooth', f * .93, t, t + d + .3, (() => { const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1700; const g = ctx.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(.075 * v, t + .05); g.gain.setValueAtTime(.075 * v, t + d); g.gain.linearRampToValueAtTime(.0001, t + d + .15); lp.connect(g).connect(sfx); const w = ctx.createGain(); w.gain.value = .5; g.connect(w).connect(sfx); return lp; })()); o.frequency.linearRampToValueAtTime(f, t + .09); o.frequency.setValueAtTime(f, t + d); o.frequency.linearRampToValueAtTime(f * .9, t + d + .15); });
    const bell = (t, f, v) => [[1, 1], [2.76, .45], [5.4, .2]].forEach(([m, a]) => tone(t, f * m, 1.1 / m ** .4, .2 * v * a, 'sine', .4));
    return {
      tik() { tone(now(), 720, .05, .3, 'triangle', 0); },
      kart(v = 1) { const t = now(), b = noise(t, .13, 'bandpass', 900, 1.2, .8 * v, sfx, .01); b.frequency.exponentialRampToValueAtTime(3800, t + .12); noise(t + .12, .03, 'lowpass', 1500, 1, .6 * v, sfx, .001); },
      lok(v = 1) { this.kart(v); const t = now() + .12; [659, 880, 1175].forEach((f, i) => tone(t + i * .06, f, .25, .13 * v, 'triangle', .4)); },
      hat(n = 2, v = 1) { const t = now(); whistle(t, .16, v); whistle(t + .27, .42, v); let x = t + .1; for (let i = 0; i < n * 2 + 3; i++) { noise(x, .09, 'bandpass', i % 2 ? 420 : 620, .9, .75 * v, sfx, .006); noise(x, .05, 'highpass', 3500, .7, .12 * v, sfx, .004); x += .15 - Math.min(.07, i * .008); } },
      tunel(v = 1) { const t = now(), b = noise(t, 1.1, 'lowpass', 140, 3, 1.1 * v, sfx, .15, .5); b.frequency.linearRampToValueAtTime(420, t + .5); [0, .3, .6].forEach(d => tone(t + d, 196, .16, .22 * v, 'triangle', .8)); },
      bilet() { const t = now(); [0, .07, .14].forEach((d, i) => noise(t + d, .05, 'highpass', 2200 + i * 500, .7, .28, sfx, .004)); },
      tamam() { const t = now(); [587, 740, 880, 1175, 1480].forEach((f, i) => { tone(t + i * .085, f, .5, .17, 'triangle', .5); tone(t + i * .085, f * 2, .3, .05, 'sine', .5); }); },
      sira() { const t = now(); bell(t, 784, .8); bell(t + .2, 1047, .8); },
      sontur() { const t = now(); for (let i = 0; i < 8; i++) bell(t + i * .13, i % 2 ? 988 : 880, .75); whistle(t + 1.1, .7, 1); },
      kazan() { const t = now(); [[0, 587], [.14, 587], [.28, 587], [.42, 784], [.72, 740], [.86, 784], [1, 880], [1.3, 1175]].forEach(([d, f], i, a) => { const L = i === a.length - 1 ? 1.3 : .26; [1, 1.26, 1.5].forEach(m => tone(t + d, f * m, L, .075, 'sawtooth', .4)); tone(t + d, f / 2, L, .16, 'triangle', .2); }); whistle(t + 1.5, .8, .9); },
      kaybet() { const t = now(); [587, 523, 466, 440].forEach((f, i) => tone(t + i * .22, f, i === 3 ? 1.1 : .35, .17, 'triangle', .5)); },
      hata() { const t = now(); tone(t, 180, .12, .25, 'square', 0); tone(t + .11, 140, .16, .25, 'square', 0); }
    };
  }

  // Tarayıcı ilk tıklamadan önce sese izin vermez; unlock() o anda çağrılır.
  // Müzik notaları canlı üretilmez: dört ölçülük parçalar arka planda işlenip hazır kayıt olarak sıraya konur.
  // Böylece bilgisayar meşgulken ya da zamanlayıcı yavaşlayınca ezgi kesilmez.
  const PARCA = 4, KUYRUK = 1.9, HIZ = 32000, ONDE = 9, olcu = m => 9 * beat(m), TUR = FORM.length * 8;
  // K: efektler (gecikmesiz çıkış), M: müzik (geniş tamponlu çıkış)
  let K = null, M = null, FX = null, timer = 0, mood = 0, istek = 0, sira = [], bekleyen = false; const vol = { muzik: .55, efekt: .8 }, raf = new Map();
  function parca(m, n) { // n. ölçüden başlayan parçanın kaydı
    const sec = Math.floor(n / 8) % FORM.length, ilk = FORM.findIndex(f => f[0] === FORM[sec][0]), k = `${m}/${ilk * 8 + n % 8}`;
    let p = raf.get(k); if (p) { raf.delete(k); raf.set(k, p); return p; }
    const c = new OfflineAudioContext(2, Math.ceil((PARCA * olcu(m) + KUYRUK) * HIZ), HIZ), k2 = kit(c, true);
    for (let i = 0; i < PARCA; i++) bar(k2, n + i, i * olcu(m), m);
    p = c.startRendering().then(b => { const z = Math.floor(.25 * HIZ); for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); for (let i = 1; i <= z; i++) d[d.length - i] *= (i - 1) / z; } return b; });
    raf.set(k, p); while (raf.size > 10) raf.delete(raf.keys().next().value); return p;
  }
  const apply = () => { if (!K) return; M.music.gain.setTargetAtTime(vol.muzik ** 1.6, M.ctx.currentTime, .06); K.sfx.gain.setTargetAtTime(vol.efekt ** 1.4, K.ctx.currentTime, .03); };
  function koy(buf, t, n, m, ofs = 0) { const s = M.ctx.createBufferSource(), g = M.ctx.createGain(); s.buffer = buf; s.connect(g).connect(M.music); s.start(t, ofs * olcu(m)); sira.push({ t, n: n + ofs, m, s, g, son: t + (PARCA - ofs) * olcu(m) }); }
  async function pump() {
    if (!M || bekleyen || M.ctx.state !== 'running' || vol.muzik <= 0) return; bekleyen = true;
    try {
      sira = sira.filter(x => x.son + KUYRUK > M.ctx.currentTime);
      const uc = sira.at(-1), m = istek;
      if (uc && uc.m !== m) { // hız değişti: sıradaki ölçü başında yeni kayda geç
        const kal = m && uc.m, simdi = M.ctx.currentTime, tahmin = konum(simdi + .5), hedef = kal ? tahmin.n : 0, bas = hedef - hedef % PARCA, buf = await parca(m, bas), y = konum(M.ctx.currentTime + .08), ofs = kal ? Math.min(PARCA - 1, Math.max(0, y.n - bas)) : 0;
        if (kal && y.n - bas >= PARCA) return void setTimeout(pump, 0);
        for (const x of sira) { x.g.gain.setTargetAtTime(0, Math.max(0, y.t - .01), .03); x.s.stop(y.t + .3); }
        sira = []; mood = m; koy(buf, y.t, bas, m, ofs);
      } else if (!uc || uc.son < M.ctx.currentTime + ONDE) {
        const n = uc ? (uc.n - uc.n % PARCA + PARCA) % TUR : 0, buf = await parca(m, n);
        if (m === istek) { mood = m; koy(buf, Math.max(uc ? uc.son : 0, M.ctx.currentTime + .06), n, m); }
        parca(m, (n + PARCA) % TUR);
      }
    } catch { /* müzik işlenemezse oyun sessiz sürer */ } finally { bekleyen = false; }
  }
  function konum(x) { // x anından sonraki ilk ölçü başı: { t, n }
    const p = sira.findLast(q => q.t <= x) || sira[0], b = olcu(p.m), k = Math.max(0, Math.ceil((x - p.t) / b - 1e-6)); return { t: p.t + k * b, n: (p.n + k) % TUR };
  }
  const S = {
    unlock() { if (K) { if (!document.hidden) for (const x of [K, M]) if (x.ctx.state === 'suspended') x.ctx.resume(); return; } const C = globalThis.AudioContext; if (!C) return; try { K = kit(new C()); M = kit(new C({ latencyHint: .09 })); } catch { K = M = null; return; } M.music.gain.value = 0; FX = effects(K); apply(); timer = setInterval(pump, 400); pump(); M.ctx.addEventListener('statechange', pump); document.addEventListener('visibilitychange', () => { for (const x of [K, M]) document.hidden ? x.ctx.suspend() : x.ctx.resume(); }); },
    volume(k, v) { vol[k] = v; apply(); },
    hazirla() { if (globalThis.OfflineAudioContext && vol.muzik > 0) { parca(0, 0); } }, // ilk tıklamada beklemesin
    mood(m) { if (m === istek) return; istek = m; pump(); },
    play(name, ...a) { if (FX && vol.efekt > 0 && K.ctx.state === 'running') FX[name](...a); },
    state: () => K && { ctx: K.ctx.state, bar: sira.length ? konum(M.ctx.currentTime).n : 0, mood, onde: sira.length ? sira.at(-1).son - M.ctx.currentTime : 0, vol: { ...vol } },
    // Sınama için: verilen bölümü sessizce işleyip örnekleri döndürür
    async render(what, arg, sec) { const c = new OfflineAudioContext(2, 44100 * sec, 44100), k = kit(c); if (what === 'muzik') { let t = .05, i = arg.from; while (t < sec - 2) t += bar(k, i++, t, arg.mood); } else effects(k)[what](...(arg || [])); return c.startRendering(); }
  };
  globalThis.DA_SES = S;
})();
