// Kart çizimleri: her renge ayrı vagon ve arka planda rastgele bir ilin sınırları.
(function () {
  const IL = globalThis.DA_IL, INK = '#10183c';
  const teker = (x, y = 30, r = 3.7) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${INK}"/><circle cx="${x}" cy="${y}" r="${r * .5}" fill="#c4cde8"/>`;
  const alt = `<path d="M1 25.5h70" stroke="${INK}" stroke-width="2"/><path d="M8 24.5h56v3.5H8z" fill="${INK}"/><path d="M9 28h18M45 28h18" stroke="#6b769f" stroke-width="1.2"/>${[13, 23, 49, 59].map(x => teker(x)).join('')}`;
  const sar = (govde, on = '') => `<svg viewBox="0 0 72 35" aria-hidden="true"><g class="golge"><ellipse cx="36" cy="33.6" rx="34" ry="1.6"/></g>${alt}<g stroke="${INK}" stroke-width="1.5" stroke-linejoin="round">${govde}</g>${on}</svg>`;
  const kez = (a, f) => a.map(f).join('');
  const VAGON = {
    kirmizi: sar(`<path d="M5 8q2-5 9-5h44q7 0 9 5z" fill="#fff3dc"/><path d="M6 8h60v17H6z" fill="#b80f1f"/>`, // yolcu vagonu
      `<path d="M7 9h58v2.6H7z" fill="#ff7468"/><path d="M7 20h58v2H7z" fill="#ffe2a8"/>${kez([18, 27.5, 37, 46.5], x => `<rect x="${x}" y="11.5" width="7.5" height="6.5" rx="1.2" fill="#ffefad" stroke="${INK}" stroke-width="1"/><path d="M${x + 1} 17l4-5" stroke="#fff" stroke-width="1"/>`)}${kez([9, 58], x => `<path d="M${x} 11h5.5v13.5H${x}z" fill="#7c0612"/><path d="M${x + 1.2} 12.5h3v4h-3z" fill="#ffefad"/>`)}`),
    mavi: sar(`<rect x="30" y="2.5" width="12" height="6" rx="2" fill="#3d92ee"/><rect x="5" y="6.5" width="62" height="18" rx="9" fill="#1764c8"/>`, // sarnıç
      `<path d="M12 10.5h48" stroke="#a9d6ff" stroke-width="2.8" stroke-linecap="round"/><path d="M11 21.5h50" stroke="#0b3f86" stroke-width="2.6" stroke-linecap="round"/>${kez([20, 52], x => `<path d="M${x} 6.8v17.4" stroke="${INK}" stroke-width="1.6"/>`)}<path d="M34 9v15M38 9v15M34 12h4M34 15h4M34 18h4M34 21h4" stroke="#e6f1ff" stroke-width="1"/><path d="M26.5 12.5q-3 4 0 5.500q3-1.500 0-5.500z" fill="#fff"/>`),
    yesil: sar(`<path d="M9 2.5h54l4 4H5z" fill="#d8f0d6"/><path d="M6 6.500h60V25H6z" fill="#12803d"/><path d="M27 8.500h18V25H27z" fill="#35b565"/>`, // kapalı yük
      `${kez([10, 14, 18, 22, 50, 54, 58, 62], x => `<path d="M${x} 8v16" stroke="#0a5a29" stroke-width="1.1"/>`)}<path d="M28 10l16 14M44 10L28 24" stroke="#e5f8e6" stroke-width="1.8"/><path d="M7 7.800h58" stroke="#7be09c" stroke-width="1.3"/><path d="M25 9h22" stroke="${INK}" stroke-width="1.6"/>`),
    sari: sar(`<path d="M10 8q5-5 12-3.500q7-4 14-.5q8-3 13 .3q7-1 13 3.700z" fill="#fff6c9"/><path d="M5 7.500h62v7l-8 10.500H13L5 14.500z" fill="#e39b00"/>`, // tahıl
      `<path d="M6 9.500h60" stroke="#ffe27a" stroke-width="2"/>${kez([16, 26, 36, 46, 56], x => `<path d="M${x} 9v14" stroke="#9c6200" stroke-width="1.500"/>`)}<path d="M31 21v-8M31 13l-2.500 2M31 13l2.500 2M31 16l-2.500 2M31 16l2.500 2M41 21v-8M41 13l-2.500 2M41 13l2.500 2M41 16l-2.500 2M41 16l2.500 2" stroke="#fff6c9" stroke-width="1.200" fill="none"/>`),
    turuncu: sar(`<path d="M6 5h29v19.500H6z" fill="#d95200"/><path d="M37 5h29v19.500H37z" fill="#fff0dc"/>`, // konteyner
      `${kez([10, 14, 18, 22, 26, 30], x => `<path d="M${x} 8v13.500" stroke="#ff9d57" stroke-width="1.700"/>`)}${kez([41, 45, 58, 62], x => `<path d="M${x} 8v13.500" stroke="#e5bd92" stroke-width="1.700"/>`)}<path d="M52 9l1.700 3.600 4 .5-3 2.700.8 4-3.500-2-3.500 2 .8-4-3-2.700 4-.5z" fill="#e8262d"/><path d="M7 6.300h27M38 6.300h27" stroke="#fff" stroke-opacity=".6" stroke-width="1.200"/>`),
    mor: sar(`<path d="M6 10q0-7.500 9-7.500h42q9 0 9 7.500v15H6z" fill="#7e2a9e"/>`, // yataklı vagon
      `<path d="M9 7.500q2-3.500 7-3.500h40q5 0 7 3.500" stroke="#d9a0ee" stroke-width="1.800" fill="none"/><path d="M7 21.500h58" stroke="#ffd23f" stroke-width="1.500"/>${kez([11, 21, 43, 53], x => `<path d="M${x} 18.500v-5q0-3 4-3t4 3v5z" fill="#fff0b0" stroke="${INK}" stroke-width="1"/><path d="M${x + .6} 18v-5q0-2 3-2.300q-.5 4-3 7.300zM${x + 7.400} 18v-5q0-2-3-2.300q.5 4 3 7.300z" fill="#e05a8a"/>`)}<circle cx="36" cy="14.500" r="4.300" fill="#ffd23f"/><circle cx="37.800" cy="13.500" r="3.600" fill="#7e2a9e"/>`),
    siyah: sar(`<path d="M8 11q3-6 8-5l4-3 6 2 5-2.500 6 2.500 6-2 5 3 6-1.500 5 3q4 0 5 3.500z" fill="#1c1c28"/><path d="M5 10h62l-3 15H8z" fill="#5d5d78"/>`, // kömür
      `<path d="M15 8l4-2M27 7l4-1.500M39 7.500l5-1.500M52 8l4-1.500" stroke="#9a9ab8" stroke-width="1.500"/><path d="M6 11.500h60" stroke="#a9a9c6" stroke-width="1.800"/>${kez([15, 25.500, 36, 46.500, 57], x => `<path d="M${x} 13v11" stroke="#34344a" stroke-width="2"/><path d="M${x + 1.500} 13v11" stroke="#8686a4" stroke-width=".8"/>`)}`),
    beyaz: sar(`<path d="M9 2.500h54l4 4H5z" fill="#9fd2f5"/><path d="M6 6.500h60V25H6z" fill="#fff"/><path d="M42 9h14v16H42z" fill="#dcebf8"/>`, // soğuk hava
      `<path d="M7 20.500h34M57 20.500h8" stroke="#1d78e6" stroke-width="2"/><path d="M53 15v4" stroke="${INK}" stroke-width="1.500"/><path d="M24 8.500v10M19.700 11l8.600 5M28.300 11l-8.600 5" stroke="#1d78e6" stroke-width="1.500"/><path d="M22.500 9.500l1.500 1.300 1.500-1.300M22.500 17.500l1.500-1.300 1.500 1.300" stroke="#1d78e6" stroke-width="1" fill="none"/>${kez([10, 14, 34, 38, 60], x => `<path d="M${x} 9v9" stroke="#c7d6e6" stroke-width="1"/>`)}`),
    lok: `<svg viewBox="0 0 72 35" aria-hidden="true"><g class="golge"><ellipse cx="36" cy="33.600" rx="34" ry="1.600"/></g><g stroke="${INK}" stroke-width="1.500" stroke-linejoin="round"><path d="M4 21h60v5H4z" fill="#2b3566"/><path d="M62 21l8 9H59z" fill="#ffcb12"/><path d="M24 9h34q6 1 6 6.500T58 22H24z" fill="#232c5c"/><path d="M6 6h18v16H6z" fill="#e8262d"/><path d="M3 2.500h24v4H3z" fill="#fff3dc"/><path d="M50 9l-2-7h10l-2 7z" fill="#232c5c"/><path d="M47 1.500h12v2.500H47z" fill="#ffcb12"/><path d="M32 9q0-5 4.500-5T41 9z" fill="#ffcb12"/><rect x="10" y="9" width="9" height="7" rx="1" fill="#fff0b0"/></g><path d="M27 12h30" stroke="#7f8fd8" stroke-width="2" stroke-linecap="round"/><path d="M31 9.500v12M45 9.500v12" stroke="#ffcb12" stroke-width="1.500"/><circle cx="65" cy="14.500" r="2.600" fill="#fff6b8" stroke="${INK}" stroke-width="1.200"/><path d="M7 19h16" stroke="#ffcb12" stroke-width="1.500"/>${kez([13, 27, 41], x => `<circle cx="${x}" cy="27.500" r="5.800" fill="${INK}"/><circle cx="${x}" cy="27.500" r="4.100" fill="#e8262d"/><path d="M${x} 23.500v8M${x - 4} 27.500h8" stroke="#fff3dc" stroke-width="1"/><circle cx="${x}" cy="27.500" r="1.400" fill="#fff"/>`)}${teker(54, 29.800)}<path d="M13 29h28" stroke="#d5dcf2" stroke-width="2" stroke-linecap="round"/></svg>`
  };

  // İl desenleri: maske olarak kullanılır, rengi kart verir. Yalnızca gereken il için üretilir.
  const KUTU = IL.map(([, d]) => { // her ilin sınır kutusu
    let x = 0, y = 0, b = [1e9, 1e9, -1e9, -1e9];
    for (const [, cmd, body] of d.matchAll(/([Ml])([^Mlz]*)/g)) { const v = body.match(/-?\d+/g).map(Number); for (let i = 0; i < v.length; i += 2) { if (cmd === 'M') { x = v[i]; y = v[i + 1]; } else { x += v[i]; y += v[i + 1]; } b = [Math.min(b[0], x), Math.min(b[1], y), Math.max(b[2], x), Math.max(b[3], y)]; } }
    return b;
  });
  const svgUrl = (x, y, w, h, ic, sig = 'slice') => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='${[x, y, w, h].map(Math.round).join(' ')}' preserveAspectRatio='xMidYMid ${sig}'><g fill='none' stroke='#000' stroke-linejoin='round'>${ic}</g></svg>`)}")`;
  const ORAN = 84 / 64, hazir = new Set(); let sayfa = null;
  const kural = t => { if (!sayfa) { sayfa = document.createElement('style'); document.head.append(sayfa); } sayfa.sheet.insertRule(t); };
  function desen(i) { // i: plaka - 1. Sınıf adını döndürür.
    if (!hazir.has(i)) {
      hazir.add(i);
      const [a, b, c, d] = KUTU[i], h = Math.max(120, (d - b) * 1.35, (c - a) * 1.2 / ORAN), w = h * ORAN, x = (a + c - w) / 2, y = (b + d) / 2 - h * .4, px = h / 64;
      const kom = IL.map((_, k) => k).filter(k => k !== i && KUTU[k][0] < x + w && KUTU[k][2] > x && KUTU[k][1] < y + h && KUTU[k][3] > y);
      kural(`.il-${i}{--il:${svgUrl(x, y, w, h, `<path d='${kom.map(k => IL[k][1]).join('')}' stroke-width='${(px * 1.1).toFixed(1)}' stroke-opacity='.55'/><path d='${IL[i][1]}' fill='#000' fill-opacity='.34' stroke-width='${(px * 2).toFixed(1)}'/>`)}}`);
    }
    return 'il-' + i;
  }
  kural(`.deste{--il:${svgUrl(20, 20, 2060, 940, `<path d='${IL.map(x => x[1]).join('')}' stroke-width='13' fill='#000' fill-opacity='.25'/>`, 'meet')}}`);
  // Karıştırılmış torba: 81 il bitmeden aynı il yinelenmez
  let torba = [];
  const cek = () => { if (!torba.length) { torba = IL.map((_, i) => i); for (let i = 80; i; i--) { const j = Math.floor(Math.random() * (i + 1)); [torba[i], torba[j]] = [torba[j], torba[i]]; } } return torba.pop(); };
  globalThis.DA_KART = { VAGON, desen, cek, ad: i => IL[i][0] };
})();
