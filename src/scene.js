// Haritanın manzarası: bölge renkleri, dağlar, ağaçlar, simge yapılar ve hareketli balon, gemi, bulutlar.
// Hiçbiri tıklanmaz; süsler hatlara, şehirlere ve etiketlere değmeyen boşluklara yerleşir.
(function () {
  const G = globalThis.DA_GEO, { X, Y } = G, SINIR = globalThis.DA_SINIR;
  // Komşu ülkeler boş bırakılır; yalnızca kıyıları, sınırları ve soluk adları görünür.
  const KOMSULAR = [['BULGARİSTAN', 96, 62], ['YUNANİSTAN', 47, 200, 0, 'dar'], ['GÜRCİSTAN', 1650, 122], ['ERMENİSTAN', 1750, 250, 0, 'dar'], ['AZERBAYCAN', 1838, 420, 0, 'dar'], ['İRAN', 1822, 545], ['IRAK', 1640, 770], ['SURİYE', 1240, 806], ['KIBRIS', 735, 935]];
  const poly = a => 'M' + a.map(([l, e]) => `${X(l).toFixed(0)} ${Y(e).toFixed(0)}`).join('L') + 'Z';
  const REGIONS = [
    ['#ffd9b8', [[25, 43], [30.9, 43], [30.9, 40.5], [29.8, 39.9], [28, 39.25], [26.5, 39.4], [25, 39.4]]], // Marmara
    ['#fff0a8', [[25, 39.4], [26.5, 39.4], [28, 39.25], [29.8, 39.9], [30.3, 39.3], [31.3, 38.9], [31, 38.2], [30, 37.6], [29.3, 36.9], [28.9, 36.3], [28.9, 35], [25, 35]]], // Ege
    ['#ffcf9a', [[28.9, 35], [28.9, 36.3], [29.3, 36.9], [30, 37.6], [31, 38.2], [31.7, 37.6], [33, 36.8], [34.4, 37.5], [35.8, 38], [36.9, 38.5], [37.5, 38], [37, 37.2], [36.8, 35]]], // Akdeniz
    ['#b9e6a4', [[30.9, 43], [30.9, 40.5], [32.5, 40.6], [34.3, 40.5], [35.2, 39.9], [37, 40.2], [38.8, 40.4], [40.5, 40.5], [41.6, 40.9], [42.6, 41.2], [42.9, 43]]], // Karadeniz
    ['#fbe39a', [[29.8, 39.9], [30.9, 40.5], [32.5, 40.6], [34.3, 40.5], [35.2, 39.9], [37, 40.2], [38.8, 40.4], [38.3, 39.5], [36.9, 38.5], [35.8, 38], [34.4, 37.5], [33, 36.8], [31.7, 37.6], [31, 38.2], [31.3, 38.9], [30.3, 39.3]]], // İç Anadolu
    ['#ffc3ad', [[37, 37.2], [37.5, 38], [38.7, 38.1], [40.2, 38.5], [41.4, 38.3], [42.6, 37.8], [42.8, 37], [42.8, 35], [36.8, 35]]], // Güneydoğu
    ['#d9d2f5', [[38.8, 40.4], [40.5, 40.5], [41.6, 40.9], [42.6, 41.2], [42.9, 43], [46, 43], [46, 35], [42.8, 35], [42.8, 37], [42.6, 37.8], [41.4, 38.3], [40.2, 38.5], [38.7, 38.1], [37.5, 38], [36.9, 38.5], [38.3, 39.5]]] // Doğu Anadolu
  ];
  const ICON = {
    kule: '<path d="M-10 24V-4h20v28z" fill="#e9c9a0"/><path d="M-13-4h26v-7h-26z" fill="#c98f5c"/><path d="M-12-11 0-29 12-11z" fill="#3b6fc4"/><path d="M-5 24V12a5 5 0 0 1 10 0v12z" fill="#7a4a2b"/><path d="M-6 1h4v5h-4zM2 1h4v5H2z" fill="#7a4a2b"/>',
    truva: '<path d="M-17-2h26v13h-26z" fill="#b5702f"/><path d="M4-2 9-24l12 3v7l-7 1-3 13z" fill="#c98240"/><path d="M-16 11h5v8h-5zM3 11h5v8H3z" fill="#8a4f1d"/><path d="M-21 19h34v3h-34z" fill="#6d3d15"/><circle cx="-13" cy="24" r="4" fill="#3d2410"/><circle cx="6" cy="24" r="4" fill="#3d2410"/><path d="M-17-2-23 9h4l3-5zM8-24l-6 9-1 9 4-3z" fill="#6d3d15"/><circle cx="14" cy="-17" r="1.5" fill="#2b1808"/>',
    efes: '<path d="M-24-10 0-25l24 15z" fill="#fff"/><path d="M-22-9h44v5h-44z" fill="#e5dccb"/><path d="M-20-4h6v24h-6zM-9-4h6v24h-6zM3-4h6v24H3zM14-4h6v24h-6z" fill="#fff"/><path d="M-24 20h48v5h-48z" fill="#d9ccb4"/>',
    pamukkale: '<path d="M-26 22c0-9 8-12 12-12 0-8 7-11 12-11 2-9 9-12 16-10 9 2 12 9 12 33z" fill="#fff"/><path d="M-20 18c4-4 12-4 15 0zM-9 8c4-4 12-4 15 0zM4-2c3-4 11-4 14 0z" fill="#35c3dc"/>',
    semazen: '<path d="M-24 14C-14 10-8 0-6-6H6c2 6 8 16 18 20-8 8-40 8-48 0z" fill="#fff"/><path d="M-6-6h12v9H-6z" fill="#f3ead9"/><path d="M-5-4-20-15l2-4L-2-9zM5-4l13-5-1-4L3-9z" fill="#fff"/><circle cy="-13" r="5" fill="#e8b48a"/><path d="M-4-16h8l-1-10h-6z" fill="#8a5a33"/><path d="M-7 1H7v3H-7z" fill="#33333d"/>',
    peri: '<path d="M-23 24c0-16 3-24 6-30l6 0c3 8 5 16 5 30zM3 24c0-20 4-30 8-36h4c5 8 8 20 8 36z" fill="#f0cfa2"/><path d="M-23-5c1-10 14-10 14 0zM5-10c1-13 17-13 17 0z" fill="#a8714a"/><path d="M-9 24c0-9 2-14 5-18h4c3 5 4 10 4 18z" fill="#e3b985"/><path d="M-8 7c1-7 12-7 11 0z" fill="#8f5d39"/><circle cx="13" cy="8" r="2.5" fill="#7a4a2b"/>',
    nemrut: '<path d="M-15 24V-4c0-22 30-22 30 0v28z" fill="#d6c3a5"/><path d="M-15-6-8-27H8l7 21z" fill="#bda683"/><path d="M-9-2h6v3h-6zM3-2h6v3H3z" fill="#5d4c36"/><path d="M-2-1h4l2 10h-8z" fill="#bfa885"/><path d="M-9 12c5-3 13-3 18 0l-3 12H-6z" fill="#a78f6b"/>',
    agri: '<path d="M-34 22-6-24 6-10l6-6 24 38z" fill="#7f86c9"/><path d="M-16-7-6-24 6-10l6-6 7 12-7-2-5 5-6-6-6 7-5-5z" fill="#fff"/>',
    kedi: '<path d="M-17-20-8-15H8l9-5 1 22C18 18 9 23 0 23S-18 18-18 2z" fill="#fff"/><circle cx="-7" cy="-1" r="4" fill="#2f9be8"/><circle cx="7" cy="-1" r="4" fill="#f5a30a"/><circle cx="-7" cy="-1" r="1.6"/><circle cx="7" cy="-1" r="1.6"/><path d="M-2.500 6h5L0 9z" fill="#f08aa0"/><path d="M0 9c-1 4-5 4-6 2M0 9c1 4 5 4 6 2M-12 7l-12-2M-12 10l-12 2M12 7l12-2M12 10l12 2" fill="none" stroke="#666" stroke-width="1.200"/>',
    karpuz: '<path d="M-25-8h50C25 10 14 21 0 21S-25 10-25-8z" fill="#1f9445"/><path d="M-21-8h42C21 7 12 16 0 16S-21 7-21-8z" fill="#eafbe0"/><path d="M-18-8h36C18 5 10 13 0 13S-18 5-18-8z" fill="#f2374a"/><path d="M-9-3v5M-2 1v5M6-3v5M0-6v4M11-5v3" stroke="#33141a" stroke-width="2.400" stroke-linecap="round"/>',
    cay: '<path d="M-11-18h22c1 12-4 14-4 20s5 8 4 16h-22c-1-8 4-10 4-16s-5-8-4-20z" fill="#fff" fill-opacity=".85"/><path d="M-10-11h20c0 7-4 8-4 13s5 8 4 14h-20c-1-6 4-9 4-14s-4-6-4-13z" fill="#d1321f"/><path d="M-18 19h36l-5 5h-26z" fill="#fff"/><path d="M-4-22c-3-4 3-5 0-9M4-22c-3-4 3-5 0-9" stroke="#fff" stroke-width="2" fill="none"/>',
    portakal: '<circle cx="-7" cy="5" r="14" fill="#ff8a1c"/><circle cx="11" cy="9" r="12" fill="#ffa033"/><path d="M-7-9c4-10 14-12 20-8-3 8-12 12-20 8z" fill="#2ea04d"/><circle cx="-12" cy="0" r="3" fill="#ffd09a"/>',
    fistik: '<path d="M-4 20C-22 8-20-14-6-22-2-8 2 6-4 20z" fill="#e6c79a"/><path d="M4 20C22 8 20-14 6-22 2-8-2 6 4 20z" fill="#d8b27c"/><path d="M0 18C-8 6-7-9 0-17 7-9 8 6 0 18z" fill="#7cb83a"/>',
    anit: '<path d="M-27 18h54v6h-54z" fill="#c9a66a"/><path d="M-22-10h44v28h-44z" fill="#e8c98e"/><path d="M-25-16h50v7h-50z" fill="#f3dcab"/><path d="M-18-9h4v27h-4zM-10-9h4v27h-4zM-2-9h4v27h-4zM6-9h4v27H6zM14-9h4v27h-4z" fill="#a9824a"/>',
    yelken: '<path d="M-2-24v34h-18z" fill="#fff"/><path d="M2-18v28h15z" fill="#ff5a4a"/><path d="M-22 13h44l-7 9h-30z" fill="#7a4326"/>',
    hamsi: '<path d="M-22 0C-10-11 8-10 16-1L26-9v18L16 1C8 10-10 11-22 0z" fill="#e4f1fb"/><path d="M-20-2C-9-10 8-9 16-1-2-3-10-3-20-2z" fill="#3e7fc0"/><circle cx="-14" cy="0" r="1.800"/>',
    yunus: '<path d="M-26 8C-16-14 8-18 20 2l8-3-3 9 4 7-10-3C4 4-10 2-26 8z" fill="#2c6fb3"/><path d="M-4-10 4-20l3 11z" fill="#235c96"/><circle cx="-14" cy="0" r="1.700" fill="#fff"/>'
  };
  const PLACES = [['anit', 32.2, 39.4, 28], ['peri', 34, 38.2, 26], ['semazen', 32, 37.4, 25], ['efes', 28, 38, 26], ['pamukkale', 29.5, 37.4, 26], ['truva', 27, 39.9, 25], ['agri', 43.6, 39.5, 31], ['kedi', 43, 39, 24], ['karpuz', 40.5, 37.7, 25], ['nemrut', 38.9, 38, 27], ['fistik', 37.8, 37.4, 22], ['cay', 40.8, 40.7, 24], ['portakal', 33.4, 36.7, 24], ['kule', 28.5, 41.3, 26]];
  const SEAS = [['yelken', 26.3, 37.3, 25], ['hamsi', 37.8, 42, 25], ['yunus', 30.6, 42, 26], ['yelken', 33.4, 35.7, 25], ['yunus', 27.7, 36.1, 26]];

  function build() {
    const ctx = document.createElement('canvas').getContext('2d'), paths = G.LAND.map(d => new Path2D(d)), komsu = new Path2D(SINIR.KOMSU), onLand = (x, y) => paths.some(p => ctx.isPointInPath(p, x, y)), used = KOMSULAR.map(([, x, y]) => [x, y, 34]);
    const free = (x, y, R) => G.POINTS.every(p => Math.hypot(p[0] - x, p[1] - y) > R + 10) && Object.values(G.P).every(p => Math.hypot(p[0] - x, p[1] - y) > R + 11) &&
      G.BOXES.every(b => Math.hypot(Math.max(b[0] - x, 0, x - b[2]), Math.max(b[1] - y, 0, y - b[3])) > R - 3) && used.every(u => Math.hypot(u[0] - x, u[1] - y) > R + u[2]);
    const whole = (x, y, R, land) => [0, 1, 2, 3, 4, 5, 6, 7].every(i => { const u = x + Math.cos(i * .785) * R, v = y + Math.sin(i * .785) * R; return onLand(u, v) === land && !ctx.isPointInPath(komsu, u, v); });
    const place = (l, e, R, land) => {
      for (let d = 0; d < 190; d += 7) for (let k = 0; k < 24; k++) {
        const x = X(l) + Math.cos(k * .2618) * d, y = Y(e) + Math.sin(k * .2618) * d;
        if (x > 45 && x < 1770 && y > 66 && y < 798 && whole(x, y, R * .9, land) && free(x, y, R)) { used.push([x, y, R]); return [x, y]; }
      }
      return null;
    };
    const put = (list, land) => list.map(([n, l, e, R]) => { const p = place(l, e, R, land); return p ? `<g transform="translate(${p[0].toFixed(0)} ${p[1].toFixed(0)})"><ellipse cy="25" rx="24" ry="5" fill="#123" fill-opacity=".14"/><g stroke="#2a3550" stroke-width="1.300" stroke-linejoin="round">${ICON[n]}</g></g>` : ''; }).join('');
    const icons = put(PLACES, true) + put(SEAS, false);
    const skies = [[33.6, 38.9], [34.9, 38.3], [33.6, 38.3]].map(([l, e], i) => place(l, e, i ? 21 : 27, true)).filter(Boolean);
    // Küçük doğa süsleri: kuzeyde çam, doğuda karlı dağ, içeride başak, güneyde palmiye
    let seed = 11, nature = ''; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    const shapes = {
      cam: '<path d="M-1.500 8h3v6h-3z" fill="#7a4a2b"/><path d="M0-15 9-1H5l6 10h-22l6-10h-4z" fill="#2f9e58"/><path d="M0-15 9-1H5l6 10H0z" fill="#23854a"/>',
      dag: '<path d="M-19 12-3-14 4-4l4-5 12 21z" fill="#8f8fc9"/><path d="M-3-14 4-4l-5 1-3-3-4 3z" fill="#fff"/>',
      basak: '<path d="M0 13V-4M-7 13-4-1M7 13 4-1" stroke="#c98f12" stroke-width="1.800"/><path d="M0-14c4 4 4 8 0 12-4-4-4-8 0-12zM-5-9c4 3 4 7 1 10-4-2-4-7-1-10zM5-9c-4 3-4 7-1 10 4-2 4-7 1-10z" fill="#f0b429"/>',
      palm: '<path d="M-1 13c0-8 0-12 2-18l3 1c-2 6-2 10-1 17z" fill="#96602f"/><path d="M2-5c-6-8-13-6-15-1 5-2 9-1 15 1zM2-5c0-9 7-12 12-8-5 0-8 3-12 8zM2-5c7-3 13 0 13 5-4-4-8-5-13-5zM2-5c-7 0-11 5-9 9 2-4 5-7 9-9z" fill="#2fa565"/>',
      dag2: '<path d="M-17 11-4-10 3-1l4-4L18 11z" fill="#d99a63"/><path d="M-4-10 3-1l-4 1-3-2-3 1z" fill="#f3c795"/>'
    };
    for (let i = 0, n = 0; i < 1600 && n < 74; i++) {
      const l = 26 + rnd() * 18.700, e = 36 + rnd() * 6, x = X(l), y = Y(e), R = 15; if (!whole(x, y, 15, true) || !free(x, y, R)) continue;
      const kind = e > 40.450 && l > 30.600 && l < 42 ? 'cam' : l > 39.200 && e > 37.900 ? 'dag' : l > 36.900 && e < 38.200 ? 'dag2' : l > 31 && l < 37.500 && e > 37.900 ? 'basak' : e < 37.800 ? 'palm' : 'cam';
      used.push([x, y, R]); n++; nature += `<g transform="translate(${x.toFixed(0)} ${y.toFixed(0)}) scale(${(.85 + rnd() * .25).toFixed(2)})">${shapes[kind]}</g>`;
    }
    let waves = ''; for (let i = 0, n = 0; i < 900 && n < 70; i++) { const x = rnd() * 1800, y = 30 + rnd() * 830; if (!whole(x, y, 34, false) || !free(x, y, 14)) continue; n++; waves += `<path d="M${x.toFixed(0)} ${y.toFixed(0)}q6-7 12 0t12 0"/>`; }
    const lands = (attr) => G.LAND.map(d => `<path d="${d}" ${attr}/>`).join('');
    const fixed = `<defs><radialGradient id="g-deniz" cx=".5" cy=".5" r=".75"><stop offset="0" stop-color="#6fdbe6"/><stop offset=".55" stop-color="#35b3dc"/><stop offset="1" stop-color="#1c7fc4"/></radialGradient><clipPath id="k-kara">${lands('')}</clipPath><filter id="f-suluboya" x="-5%" y="-5%" width="110%" height="110%"><feGaussianBlur stdDeviation="16"/></filter></defs>
<rect x="-2000" y="-2000" width="6000" height="5000" fill="#1c7fc4"/><rect x="-300" y="-300" width="2400" height="1500" fill="url(#g-deniz)"/>
<g fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="2.500" stroke-linecap="round">${waves}</g>
<g fill="none" stroke-linejoin="round">${lands('stroke="#a9f0ea" stroke-opacity=".35" stroke-width="46"')}${lands('stroke="#d6fbf3" stroke-opacity=".55" stroke-width="20"')}<path d="${SINIR.KOMSU}" stroke="#d6fbf3" stroke-opacity=".5" stroke-width="14"/></g>
<path d="${SINIR.KOMSU}" fill="#e6e2d3" stroke="#fffdf2" stroke-width="2.5" stroke-linejoin="round"/><path d="${SINIR.DIS}" fill="none" stroke="#a49c86" stroke-width="2" stroke-dasharray="9 5" stroke-linejoin="round"/>
<g class="komsu">${KOMSULAR.map(([n, x, y, r, c = '']) => `<text class="${c}" data-ulke="${n}" transform="translate(${x} ${y})${r ? ` rotate(${r})` : ''}">${n}</text>`).join('')}</g>
<g transform="translate(0 7)" fill="#b57c3f" stroke="#b57c3f" stroke-width="3" stroke-linejoin="round">${lands('')}</g>
<g clip-path="url(#k-kara)"><rect width="1800" height="900" fill="#fbe39a"/><g filter="url(#f-suluboya)">${REGIONS.map(([c, a]) => `<path d="${poly(a)}" fill="${c}"/>`).join('')}</g></g>
<g fill="none" stroke="#fffbe8" stroke-width="3.500" stroke-linejoin="round">${lands('')}</g><path d="${SINIR.SINIR}" fill="none" stroke="#fffbe8" stroke-width="7" stroke-linejoin="round" stroke-linecap="round"/><path d="${SINIR.SINIR}" fill="none" stroke="#c0282d" stroke-width="3.2" stroke-dasharray="13 5 2 5" stroke-linejoin="round"/>
<g fill="#35b3dc" stroke="#e9fffb" stroke-width="3"><ellipse transform="translate(${X(42.880)} ${Y(38.620)}) rotate(-12)" rx="46" ry="30"/><ellipse transform="translate(${X(33.400)} ${Y(38.720)}) rotate(20)" rx="11" ry="26"/></g>${nature}${icons}
<text class="deniz" x="1010" y="66">KARADENİZ</text><text class="deniz" x="572" y="818">AKDENİZ</text><text class="deniz" transform="translate(40 398) rotate(-90)">EGE</text>`;
    const balloon = (x, y, a, b, c, d, z = 1) => `<g transform="translate(${x} ${y}) scale(${z})"><g class="suzul" style="animation-delay:${d}s"><path d="M0-26c18 0 22 20 12 33L5 16h-10l-7-9C-22-6-18-26 0-26z" fill="${a}"/><path d="M0-26c8 0 9 20 5 42h-10C-9-4-8-26 0-26z" fill="${b}"/><path d="M-5 16l1 6M5 16l-1 6" stroke="#5a3a20"/><path d="M-5 22H5v6H-5z" fill="${c}"/></g></g>`;
    const cloud = (y, z, t, d) => `<g class="bulut" style="animation-duration:${t}s;animation-delay:${d}s"><path transform="translate(0 ${y}) scale(${z})" d="M-46 12c-16 0-16-20 0-20 2-16 26-18 32-6 12-10 32-2 30 10 18-2 20 16 4 16z" fill="#fff" fill-opacity=".5"/></g>`;
    const ship = (x, y, dx, t, c) => `<g transform="translate(${x} ${y})"><g class="gemi" style="--dx:${dx}px;animation-duration:${t}s"><path d="M-24 3h48l-7 10h-32z" fill="${c}"/><path d="M-15-5h28v8h-28z" fill="#fff"/><path d="M2-14h7v9H2z" fill="#ffc914"/><path d="M-11-3h4v3h-4zM-4-3h4v3h-4zM3-3h4v3H3z" fill="#1c5a8c"/></g></g>`;
    const live = cloud(90, 1.300, 150, -30) + cloud(250, 1, 190, -120) + cloud(800, 1.200, 170, -80) + cloud(560, .8, 210, -190) +
      ship(850, 800, 130, 34, '#e5262b') + ship(1180, 60, 230, 52, '#173a86') + skies.map(([x, y], i) => balloon(x.toFixed(0), y.toFixed(0), ['#ff5a4a', '#7a4fd0', '#18b6a4'][i], ['#ffd23f', '#ff9ed1', '#fff'][i], '#8a5a33', -i * 3, i ? .72 : .95)).join('');
    return { fixed, live };
  }
  // Doğu komşularının adı, pencerede ne kadar yer göründüğüne göre yerleşir: geniş ekranda Azerbaycan'ın ana kısmına, dar ekranda Nahçıvan'a
  function etiket(svg) {
    const m = svg.getScreenCTM(); if (!m || !m.a) return;
    const sag = 1890 + Math.max(0, (svg.getBoundingClientRect().right - (m.e + m.a * 1890)) / m.a), genis = sag >= 2010;
    const koy = (ad, x, y, c) => { const t = svg.querySelector(`[data-ulke="${ad}"]`); if (t) { t.setAttribute('transform', `translate(${x.toFixed(0)} ${y})`); t.setAttribute('class', c); } };
    if (genis) koy('AZERBAYCAN', Math.min(2050, sag - 70), 300, ''); else koy('AZERBAYCAN', 1838, 420, 'dar');
    koy('İRAN', genis ? Math.min(1990, sag - 60) : 1822, 545, '');
  }
  globalThis.DA_SCENE = { build, etiket };
})();
