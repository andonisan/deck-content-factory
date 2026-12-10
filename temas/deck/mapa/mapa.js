// El mapa del tema: una sola carta de 5760×3240 (tres hojas por tres) dibujada aquí, a trazo, con
// una semilla fija para que salga siempre igual. Cada slide es un lugar de la carta: la cámara va
// hasta su hoja, y la hoja pasa de «tierra incógnita» (costa a trazo discontinuo) a cartografiada.
(() => {
  const W = 5760, H = 3240, CW = 1920, CH = 1080;
  const carta = document.getElementById('carta');

  // Azar con semilla: el mismo mapa en cada carga.
  let semilla = 20417;
  const R = () => { semilla = semilla + 0x6D2B79F5 | 0; let t = Math.imul(semilla ^ semilla >>> 15, 1 | semilla); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const rr = (a, b) => a + (b - a) * R();
  const f = (p) => p[0].toFixed(0) + ',' + p[1].toFixed(0);

  // Una línea recta se vuelve trazo a mano: se parte por la mitad y se desplaza, varias veces.
  function rugosa(pts, amp, n, cerrada) {
    let p = pts;
    for (let k = 0; k < n; k++) {
      const o = [], L = p.length;
      for (let i = 0; i < (cerrada ? L : L - 1); i++) {
        const a = p[i], b = p[(i + 1) % L], dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1;
        const m = rr(-amp, amp) * Math.min(1, d / 260);
        o.push(a, [(a[0] + b[0]) / 2 - dy / d * m, (a[1] + b[1]) / 2 + dx / d * m]);
      }
      if (!cerrada) o.push(p[L - 1]);
      p = o; amp *= .55;
    }
    return p;
  }
  // Curva suave por los puntos (Catmull-Rom).
  function curva(pts, cerrada) {
    const L = pts.length; let s = 'M' + f(pts[0]);
    for (let i = 0; i < (cerrada ? L : L - 1); i++) {
      const p0 = pts[cerrada ? (i - 1 + L) % L : Math.max(0, i - 1)], p1 = pts[i], p2 = pts[(i + 1) % L], p3 = pts[cerrada ? (i + 2) % L : Math.min(L - 1, i + 2)];
      s += 'C' + f([p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6]) + ' ' + f([p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6]) + ' ' + f(p2);
    }
    return s + (cerrada ? 'Z' : '');
  }
  function mancha(cx, cy, rx, ry, amp, n = 9) {
    const p = [];
    for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, k = rr(.82, 1.15); p.push([cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k]); }
    return rugosa(p, amp, 2, true);
  }
  function dentro(p, pol) {
    let c = false;
    for (let i = 0, j = pol.length - 1; i < pol.length; j = i++) {
      const a = pol[i], b = pol[j];
      if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) c = !c;
    }
    return c;
  }

  // ── El territorio ──────────────────────────────────────────────────────────────────────────
  const costa = rugosa([[-80, 2195], [450, 2205], [850, 2190], [1150, 2265], [1330, 2480], [1265, 2750], [1420, 2960], [1650, 3070], [1850, 2960], [1960, 2700], [2110, 2560], [2400, 2440], [2900, 2500], [3300, 2420], [3650, 2620], [4000, 2680], [4300, 2950], [4520, 3330]], 46, 3, false);
  const tierra = [...costa, [W + 80, H + 80], [W + 80, -80], [-80, -80]];
  const islas = [mancha(430, 2900, 170, 110, 26), mancha(3640, 3060, 120, 70, 20), mancha(250, 2520, 70, 45, 12)];
  const lago = mancha(2920, 610, 330, 150, 26, 11);
  const esTierra = (p) => (dentro(p, tierra) && !dentro(p, lago)) || islas.some((i) => dentro(p, i));
  const dCosta = curva(costa, false), dTierra = dCosta + 'L' + f([W + 80, H + 80]) + 'L' + f([W + 80, -80]) + 'L-80,-80Z';
  const dIslas = islas.map((i) => curva(i, true)).join('');

  // ── Los signos ─────────────────────────────────────────────────────────────────────────────
  const monte = (x, y, s) => {
    let h = `<path class="monte" d="M${x - s},${y}Q${x - s * .5},${y - s * .5} ${x},${y - s * 1.05}Q${x + s * .5},${y - s * .45} ${x + s * 1.08},${y}"/>`;
    let r = '';
    for (let i = 1; i <= 4; i++) { const px = x + s * .2 * i, py = y - s * 1.05 + s * .2 * i + s * .07; const l = s * (.52 - i * .09); r += `M${px.toFixed(0)},${py.toFixed(0)}l${(-l * .55).toFixed(0)},${(l * .62).toFixed(0)}`; }
    return h + `<path class="raya" d="${r}"/>`;
  };
  const arbol = (x, y, s) => R() < .5
    ? `<path class="arbol" d="M${x},${y}v${-s * .5}m${-s * .5},0q${-s * .3},${-s * .7} ${s * .5},${-s * .9}q${s * .8},${s * .2} ${s * .5},${s * .9}z"/>`
    : `<path class="arbol pino" d="M${x},${y}v${-s * .4}m${-s * .45},0l${s * .45},${-s * 1.1}l${s * .45},${s * 1.1}z"/>`;
  const ola = (x, y) => `<path class="ola" d="M${x},${y}q11,-13 22,0t22,0${R() < .4 ? 't22,0' : ''}"/>`;
  const loma = (x, y, s) => `<path class="loma" d="M${x - s},${y}q${s},${-s * .9} ${s * 2},0m${-s * .5},${-s * .1}l${-s * .25},${-s * .2}m${-s * .1},${s * .25}l${-s * .25},${-s * .2}"/>`;
  const mata = (x, y) => `<path class="mata" d="M${x - 14},${y}h28M${x - 8},${y}v-12M${x},${y}v-17M${x + 8},${y}v-12"/>`;
  const pueblo = (x, y) => `<g class="pueblo"><path d="M${x - 26},${y}v-22l13,-13l13,13v22zM${x + 4},${y}v-34l14,-14l14,14v34z"/><path d="M${x + 18},${y - 48}v-16h14l-14,8"/></g>`;

  // Siembra signos dentro de una elipse, sin amontonar y solo donde toca (tierra o mar).
  function sembrar(signo, cx, cy, rx, ry, n, sep, enMar = false, tam = [1, 1]) {
    const hechos = []; let s = '';
    for (let k = 0; k < n * 14 && hechos.length < n; k++) {
      const a = R() * Math.PI * 2, q = Math.sqrt(R()), p = [cx + Math.cos(a) * rx * q, cy + Math.sin(a) * ry * q];
      if (esTierra(p) === enMar) continue;
      if (hechos.some((h) => Math.hypot(h[0] - p[0], (h[1] - p[1]) * 1.6) < sep)) continue;
      hechos.push(p);
    }
    hechos.sort((a, b) => a[1] - b[1]);
    for (const p of hechos) s += signo(Math.round(p[0]), Math.round(p[1]), rr(tam[0], tam[1]));
    return s;
  }

  // Cada entrada: en qué hoja cae (columna, fila) y qué lleva.
  const hojas = Array.from({ length: 9 }, () => '');
  const en = (c, r, s) => { hojas[r * 3 + c] += s; };

  // Hoja (0,2), la pregunta: mar, una isla y la costa. Poca cosa, que ahí van los tres lugares.
  en(0, 2, sembrar(ola, 620, 2760, 520, 150, 12, 120, true) + sembrar(ola, 1000, 3150, 800, 60, 8, 130, true));
  en(0, 2, sembrar(arbol, 1780, 2330, 110, 110, 9, 52, false, [36, 50]) + sembrar(mata, 430, 2900, 90, 50, 4, 50) + sembrar(loma, 1700, 3000, 110, 40, 2, 120, false, [34, 40]));
  // Hoja (0,1), antes y después: llano con algo de bosque arriba a la derecha y matas.
  en(0, 1, sembrar(arbol, 1500, 1190, 330, 70, 16, 56, false, [36, 52]) + sembrar(mata, 960, 2110, 800, 40, 9, 150) + sembrar(loma, 1250, 1640, 260, 60, 3, 190, false, [36, 44]));
  // Hoja (0,0), la cifra: la sierra alrededor de la cumbre, que va con curvas de nivel.
  const cumbre = [1310, 580];
  let niveles = '';
  { const base = Array.from({ length: 12 }, () => rr(.86, 1.14));
    for (let i = 1; i <= 7; i++) {
      const pts = base.map((k, j) => { const a = j / 12 * Math.PI * 2, e = k + rr(-.03, .03); return [cumbre[0] + Math.cos(a) * 66 * i * e * 1.12, cumbre[1] + Math.sin(a) * 56 * i * e]; });
      niveles += `<path class="nivel${i % 3 === 0 ? ' maestra' : ''}" d="${curva(pts, true)}"/>`;
    } }
  en(0, 0, niveles + sembrar(monte, 420, 640, 300, 170, 7, 150, false, [70, 110]) + sembrar(monte, 420, 1000, 360, 36, 4, 190, false, [60, 90]) + sembrar(monte, 1560, 130, 300, 50, 4, 170, false, [60, 85]));
  // Hoja (1,0), el bucle: el lago y bosque en las esquinas.
  en(1, 0, `<path class="agua" d="${curva(lago, true)}"/><path class="orilla" d="${curva(lago.map((p) => [2920 + (p[0] - 2920) * .86, 610 + (p[1] - 610) * .8]), true)}"/>`
    + sembrar(ola, 2920, 610, 220, 80, 5, 110, true)
    + sembrar(arbol, 3620, 960, 190, 90, 12, 56, false, [36, 52]) + sembrar(arbol, 3560, 170, 240, 60, 10, 56, false, [36, 52]) + sembrar(arbol, 2130, 940, 60, 90, 5, 54, false, [36, 50]));
  // Hoja (1,1), la leyenda: llano; lo tapan las cartelas, solo asoma por los bordes.
  en(1, 1, sembrar(loma, 2880, 2100, 800, 40, 5, 240, false, [36, 46]) + sembrar(arbol, 3770, 1620, 50, 420, 10, 60, false, [36, 50]) + sembrar(mata, 2880, 1290, 700, 30, 5, 200));
  // Hoja (1,2), el mar del sur: olas, y la rosa de los vientos y el barco van aparte.
  en(1, 2, sembrar(ola, 2350, 2930, 300, 190, 9, 130, true) + sembrar(ola, 3420, 3030, 330, 150, 8, 130, true) + sembrar(arbol, 2700, 2300, 500, 90, 14, 62, false, [36, 50]) + sembrar(mata, 3640, 3060, 60, 30, 2, 50));
  // Hoja (2,2), el catalejo: la bahía y unas lomas.
  en(2, 2, sembrar(ola, 4050, 3050, 200, 130, 7, 110, true) + sembrar(loma, 5350, 2330, 330, 100, 4, 210, false, [38, 48]) + sembrar(arbol, 5560, 2900, 120, 250, 9, 60, false, [36, 50]) + pueblo(4180, 2760));
  // Hoja (2,1), el paso: la cordillera que cruza la ruta.
  en(2, 1, sembrar(monte, 5150, 1500, 480, 300, 11, 160, false, [70, 115]) + sembrar(arbol, 4200, 1900, 260, 160, 14, 60, false, [36, 52]) + sembrar(loma, 4300, 1300, 300, 120, 4, 200, false, [38, 48]));
  // Hoja (2,0), el final: montes al norte y un claro para la X.
  en(2, 0, sembrar(monte, 4300, 330, 330, 200, 6, 170, false, [70, 105]) + sembrar(monte, 5450, 400, 200, 300, 5, 170, false, [65, 95]) + sembrar(arbol, 4800, 930, 400, 80, 12, 62, false, [36, 50]));

  // El río: baja de la sierra al mar por el oeste.
  const rio = curva(rugosa([[1120, 800], [1010, 1120], [1120, 1420], [960, 1700], [1040, 1980], [960, 2200]], 50, 2, false), false);
  // Lo que sigue se añadió después: va detrás de todo lo que tira del azar, para que lo de antes salga igual.
  // La desembocadura: al llegar al Mar de las Notas el río se abre en tres brazos (la slide «figura»).
  const delta = 'M1004,2086Q912,2118 850,2212M1004,2086Q1094,2150 1112,2262';
  // El río de los Llanos: nace en una fuente bajo el lago y baja al golfo; parte los llanos en dos orillas.
  const rio2 = curva(rugosa([[2960, 1250], [3010, 1420], [2960, 1650], [3040, 1900], [2990, 2150], [3030, 2470]], 40, 2, false), false);
  const rios = `<path class="rio" d="${rio}"/><path class="rio" d="${delta}"/><path class="rio" d="${rio2}"/><circle class="fuente" cx="2960" cy="1250" r="16"/>`;

  // ── La ruta: una parada por lugar, y un tramo de puntos hasta cada una ─────────────────────
  // Cada tramo se anda al llegar a la slide que nombra. Quién habla, la sección y la figura no son
  // paradas: son vistas de la carta (el margen, la carta entera, la cuenca del río).
  const tramos = [
    ['lista', [[1560, 2490], [1700, 2440], [1810, 2310], [1870, 2140]]],                                              // pregunta → la encrucijada
    ['cambio', [[1870, 2140], [1890, 1960], [1880, 1810], [1700, 1750]]],                               // encrucijada → cambio
    ['cifra', [[1700, 1750], [1850, 1520], [1845, 1180], [1810, 900], [1760, 640]]],                    // cambio → cifra
    ['bucle', [[1760, 640], [1960, 628], [2220, 632], [2480, 610]]],                                    // cifra → bucle
    ['codigo', [[2480, 610], [2260, 760], [2030, 950], [1975, 1250], [1970, 1700], [1985, 2060]]],      // bucle → leyenda
    ['pasos', [[1985, 2060], [2010, 2240], [2060, 2400]]],                                              // leyenda → la orilla
    ['frase', [[2060, 2400], [2250, 2660], [2800, 2670], [3350, 2950]]],                                // orilla → mar (la frase)
    ['vivo', [[3350, 2950], [3760, 2900], [4170, 2810]]],                                               // mar → catalejo
    ['cierre', [[4170, 2810], [3930, 2560], [3900, 2200], [4250, 1760], [4800, 1380], [5010, 1000], [4850, 560]]], // catalejo → la X
  ];
  let ruta = `<g class="tramo" data-hasta="pregunta"><circle cx="1560" cy="2490" r="24"/></g>`;
  for (const [hasta, t] of tramos) {
    ruta += `<g class="tramo" data-hasta="${hasta}"><path d="${curva(t, false)}"/><circle cx="${t.at(-1)[0]}" cy="${t.at(-1)[1]}" r="${hasta === 'cierre' ? 0 : 24}"/></g>`;
  }
  ruta += `<g class="tramo equis" data-hasta="cierre"><path d="M4750,455l200,210M4955,460l-210,200"/></g>`;

  // ── Marco, cuadrícula y rosa de los vientos: lo que la carta tiene desde el principio ─────
  let rejilla = '';
  for (let x = 480; x < W; x += 480) rejilla += `M${x},70V${H - 70}`;
  for (let y = 540; y < H; y += 540) rejilla += `M70,${y}H${W - 70}`;
  const rosa = (x, y, r) => {
    let s = `<circle cx="${x}" cy="${y}" r="${r * .62}" class="aro"/><circle cx="${x}" cy="${y}" r="${r * .56}" class="aro fino"/>`;
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4 - Math.PI / 2, l = i % 2 ? r * .55 : r, w = i % 2 ? r * .1 : r * .16;
      const px = x + Math.cos(a) * l, py = y + Math.sin(a) * l, n = a + Math.PI / 2;
      const ax = x + Math.cos(n) * w, ay = y + Math.sin(n) * w, bx = x - Math.cos(n) * w, by = y - Math.sin(n) * w;
      s += `<path class="punta clara" d="M${x},${y}L${ax.toFixed(0)},${ay.toFixed(0)}L${px.toFixed(0)},${py.toFixed(0)}Z"/><path class="punta" d="M${x},${y}L${bx.toFixed(0)},${by.toFixed(0)}L${px.toFixed(0)},${py.toFixed(0)}Z"/>`;
    }
    return `<g class="rosa">${s}<text x="${x}" y="${y - r - 22}" text-anchor="middle">N</text></g>`;
  };
  const barco = (x, y) => `<g class="barco" transform="translate(${x},${y})"><path class="vela" d="M-6,-150q70,40 60,118h-60zM-18,-128q-52,40 -50,96h50z"/><path d="M-12,-158v136"/><path class="casco" d="M-96,-22h196q-14,56 -60,56h-84q-40,0 -52,-56z"/><path class="ola" d="M-130,52q11,-13 22,0t22,0M40,58q11,-13 22,0t22,0t22,0"/></g>`;

  // Rótulos de la carta: solo se leen con el mapa entero, en el cierre.
  const rotulos = [
    [900, 2830, 'Mar de las Notas', -4, 120], [800, 330, 'Sierra del Guion', -3, 120], [2920, 250, 'Lago del Bucle', 0, 110],
    [2900, 1650, 'Llanos de la Leyenda', 3, 120], [3000, 3150, 'Golfo de la Víspera', 0, 100], [4900, 2500, 'Bahía del Directo', -5, 110], [4750, 1950, 'Paso de la Ronda', -24, 100],
  ].map(([x, y, t, g, s]) => `<text x="${x}" y="${y}" font-size="${s}" text-anchor="middle" transform="rotate(${g} ${x} ${y})">${t}</text>`).join('');
  const incognitas = [[1300, 420, -3, 0], [2880, 1750, 4, 4], [4400, 400, 3, 2], [2700, 2950, 2, 7]]
    .map(([x, y, g, h]) => `<text data-hoja="${h}" x="${x}" y="${y}" text-anchor="middle" transform="rotate(${g} ${x} ${y})">Tierra incógnita</text>`).join('');

  let svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}"><defs>
    <path id="costa" d="${dCosta}"/><path id="tierra" d="${dTierra}"/><path id="islas" d="${dIslas}"/>`;
  for (let i = 0; i < 9; i++) svg += `<clipPath id="hoja${i}"><rect x="${(i % 3) * CW}" y="${Math.floor(i / 3) * CH}" width="${CW}" height="${CH}"/></clipPath>`;
  svg += `</defs><g class="sin"><use href="#costa"/><use href="#islas"/><path d="${curva(lago, true)}"/><g class="incognita">${incognitas}</g></g>`;
  for (let i = 0; i < 9; i++) {
    const x = (i % 3) * CW, y = Math.floor(i / 3) * CH;
    svg += `<g class="hoja" data-hoja="${i}" clip-path="url(#hoja${i})">
            <rect class="mar" x="${x}" y="${y}" width="${CW}" height="${CH}"/>
      <use href="#costa" class="bajo b1"/><use href="#islas" class="bajo b1"/><use href="#costa" class="bajo b2"/><use href="#islas" class="bajo b2"/>
      <use href="#tierra" class="suelo"/><use href="#islas" class="suelo"/>
      ${rios}
      <use href="#costa" class="tinta"/><use href="#islas" class="tinta"/>
      ${hojas[i]}</g>`;
  }
  svg += `<path class="rejilla" d="${rejilla}"/>
    <g class="fijo">${rosa(2880, 2935, 190)}${barco(3490, 2915)}</g>
    <g class="rotulos">${rotulos}</g><g class="ruta">${ruta}</g>
    <rect class="marco1" x="40" y="40" width="${W - 80}" height="${H - 80}"/><rect class="marco2" x="55" y="55" width="${W - 110}" height="${H - 110}"/><rect class="marco3" x="70" y="70" width="${W - 140}" height="${H - 140}"/></svg>`;
  carta.innerHTML = svg;

  // ── La cámara ──────────────────────────────────────────────────────────────────────────────
  // Por slide: dónde mira (x, y, escala) y qué hojas quedan cartografiadas al llegar.
  const orden = ['portada', 'ponente', 'pregunta', 'lista', 'cambio', 'cifra', 'seccion', 'bucle', 'columnas', 'codigo', 'pasos', 'figura', 'frase', 'sangre', 'vivo', 'cierre'];
  const vista = {
    portada: [0, 0, 1 / 3], ponente: [0, 2690, 1], pregunta: [0, 2160, 1], lista: [945, 1230, 1], cambio: [0, 1080, 1], cifra: [0, 0, 1],
    seccion: [0, 0, 1 / 3], bucle: [1920, 0, 1], columnas: [2000, 1120, 1], codigo: [1920, 1080, 1], pasos: [1920, 1480, 1], figura: [0, 640, .55],
    frase: [1920, 2690, 1], sangre: [3796, 2524, 2.5], vivo: [3840, 2160, 1], cierre: [0, 0, 1 / 3],
  };
  // Qué hojas quedan cartografiadas al llegar a cada slide.
  const llega = { pregunta: [6], cambio: [3], cifra: [0], bucle: [1], columnas: [4], pasos: [7], sangre: [8], cierre: [5, 2] };
  const hojasEl = [...carta.querySelectorAll('[data-hoja]')], tramosEl = [...carta.querySelectorAll('.tramo')];
  let primera = true;
  addEventListener('paso', () => {
    const ov = document.body.dataset.ov, n = orden.indexOf(ov), [x, y, k] = vista[ov] || vista.portada;
    carta.style.transform = `scale(${k}) translate(${-x}px,${-y}px)`;
    const hechas = new Set(orden.slice(0, n + 1).flatMap((o) => llega[o] || []));
    for (const h of hojasEl) h.classList.toggle('hecha', hechas.has(+h.dataset.hoja));
    for (const t of tramosEl) t.classList.toggle('andado', n >= orden.indexOf(t.dataset.hasta));
    document.body.classList.toggle('entera', k < .5);
    if (primera) { primera = false; requestAnimationFrame(() => requestAnimationFrame(() => document.body.classList.add('listo'))); }
  });
})();
