// El cielo del tema «Constelación»: 120 estrellas que, en cada paso, se recolocan para dibujar lo
// que cuenta la slide, y las líneas que las unen se trazan cuando llegan. Las figuras se calculan
// aquí mismo, en coordenadas de la escena (1920×1080). Se carga antes que el motor para oír su
// primer aviso «paso»; la slide sale de document.body.dataset.ov y el paso, de su data-at.
(() => {
  const N = 120;
  const cv = document.getElementById('cielo');
  const ctx = cv.getContext('2d');
  const quieto = matchMedia('(prefers-reduced-motion: reduce)');
  const COLOR = { a: [242, 179, 61], m: [243, 236, 217], h: [156, 192, 255] };

  // Azar con semilla: el cielo es el mismo en cada carga.
  let semilla = 20270;
  const azar = () => {
    semilla = (semilla + 0x6d2b79f5) | 0;
    let t = Math.imul(semilla ^ (semilla >>> 15), 1 | semilla);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const gauss = () => Math.sqrt(-2 * Math.log(1 - azar())) * Math.cos(2 * Math.PI * azar());

  // Polvo: un fondo fijo de puntos tenues que no se mueven, para que haya cielo.
  const polvo = Array.from({ length: 260 }, () => ({ x: azar() * 1920, y: azar() * 1080, r: 0.5 + azar() * 0.9, b: 0.12 + azar() * 0.25 }));
  // Cada estrella tiene un sitio propio en el cielo, donde espera cuando la figura no la usa.
  const casa = Array.from({ length: N }, () => ({ x: 40 + azar() * 1840, y: 30 + azar() * 1020, r: 1 + azar() * 0.8, b: 0.3 + azar() * 0.25, c: azar() < 0.5 ? 'h' : 'm' }));
  const estrellas = casa.map((h) => ({ x: h.x, y: h.y, r: h.r, b: h.b, rgb: COLOR[h.c].slice(), de: null, a: null, t0: 0, fase: azar() * 6.28, vel: 0.6 + azar() * 1.4 }));

  // ---- Cómo se dibuja una figura: trazos (polilíneas) sobre los que se reparten estrellas. ----
  function figura() {
    const pts = [], lineas = [];
    return {
      pts, lineas,
      punto(x, y, o = {}) { pts.push({ x, y, r: o.r ?? 2.6, b: o.b ?? 0.95, c: o.c ?? 'a' }); return pts.length - 1; },
      hueco(n) { for (let i = 0; i < n; i++) pts.push(null); },
      une(i, j) { lineas.push([i, j]); },
      // Reparte n estrellas a lo largo de la polilínea y las une en orden.
      trazo(poli, n, o = {}) {
        const cerrado = !!o.cerrado;
        const segs = [];
        let total = 0;
        const v = cerrado ? [...poli, poli[0]] : poli;
        for (let i = 0; i < v.length - 1; i++) { const l = Math.hypot(v[i + 1][0] - v[i][0], v[i + 1][1] - v[i][1]); segs.push(l); total += l; }
        const ids = [];
        const en = (s, f) => ids.push(this.punto(v[s][0] + (v[s + 1][0] - v[s][0]) * f, v[s][1] + (v[s + 1][1] - v[s][1]) * f, o));
        const huecos = cerrado ? n : n - 1;
        if (segs.length * 2 <= huecos) {
          // Pocos vértices (una página, un «1»): cada tramo se lleva estrellas según su largo y cada
          // esquina tiene la suya, para que se vea.
          const cuenta = segs.map((l) => Math.max(1, Math.round((huecos * l) / total)));
          let sobra = cuenta.reduce((x, y) => x + y, 0) - huecos;
          while (sobra !== 0) { const m = cuenta.indexOf(Math.max(...cuenta)); cuenta[m] -= Math.sign(sobra); sobra -= Math.sign(sobra); }
          cuenta.forEach((c, s) => { for (let k = 0; k < c; k++) en(s, k / c); });
          if (!cerrado) en(segs.length - 1, 1);
        } else {
          // Una curva: reparto uniforme a lo largo.
          for (let k = 0; k < n; k++) {
            let d = total * (cerrado ? k / n : n === 1 ? 0 : k / (n - 1));
            let s = 0;
            while (s < segs.length - 1 && d > segs[s]) { d -= segs[s]; s++; }
            en(s, segs[s] ? Math.min(1, d / segs[s]) : 0);
          }
        }
        if (o.lineas !== false) {
          for (let k = 0; k < ids.length - 1; k++) this.une(ids[k], ids[k + 1]);
          if (cerrado && ids.length > 2) this.une(ids[ids.length - 1], ids[0]);
        }
        return ids;
      },
    };
  }
  const arco = (cx, cy, rx, ry, a0, a1, pasos = 24) => Array.from({ length: pasos + 1 }, (_, i) => {
    const a = a0 + (a1 - a0) * (i / pasos);
    return [cx + rx * Math.cos(a), cy + ry * Math.sin(a)];
  });
  const caja = (x, y, w, h) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
  // Una página con la esquina doblada y sus renglones.
  function pagina(F, x, y, w, h, doblez, renglones, n, o = {}) {
    F.trazo([[x, y], [x + w - doblez, y], [x + w, y + doblez], [x + w, y + h], [x, y + h]], n, { ...o, cerrado: true });
    F.trazo([[x + w - doblez, y], [x + w - doblez, y + doblez], [x + w, y + doblez]], 3, o);
    renglones.forEach(([fy, fl], i) => F.trazo([[x + w * 0.12, y + h * fy], [x + w * (0.12 + fl), y + h * fy]], o.porRenglon ?? 5, { ...o, c: 'm', b: 0.8, r: 2.1 }));
  }
  // Una nube suelta, sin líneas.
  function nube(F, cx, cy, sx, sy, n, o = {}) {
    for (let i = 0; i < n; i++) F.punto(cx + gauss() * sx, cy + gauss() * sy, { r: 1.2 + azar() * (o.rmax ?? 1.8), b: 0.35 + azar() * 0.6, c: azar() < 0.55 ? 'm' : azar() < 0.5 ? 'h' : 'a' });
  }

  // Las dieciséis figuras. Cada paso posterior de una slide añade estrellas al final, así las que ya
  // estaban no se mueven y sus líneas no se vuelven a trazar.
  const FIGURAS = {
    portada() {
      const F = figura();
      pagina(F, 1250, 100, 440, 520, 90, [[0.32, 0.62], [0.46, 0.72], [0.6, 0.5], [0.74, 0.68], [0.88, 0.4]], 34, { r: 3 });
      return F;
    },
    ponente() {
      // Un anillo alrededor del retrato.
      const F = figura();
      F.trazo(arco(380, 550, 264, 264, -Math.PI / 2, Math.PI * 1.5, 72).slice(0, 72), 72, { cerrado: true, r: 2.8 });
      return F;
    },
    lista(at) {
      // Tres estrellas, una por señal, y al lado lo que se pierde: la nota, las dos versiones y lo
      // que se dijo en el ensayo, que no llega a figura.
      const F = figura();
      const Y = [424, 614, 804];
      Y.forEach((y, k) => F.punto(190, y, k <= at ? { r: 9, b: 1, c: 'a' } : { r: 4.5, b: 0.35, c: 'm' }));
      for (let k = 0; k < 2; k++) {
        const ids = [];
        for (let i = 1; i <= 4; i++) ids.push(F.punto(190, Y[k] + ((Y[k + 1] - Y[k]) * i) / 5, k < at ? { r: 1.8, b: 0.75, c: 'm' } : { r: 1.2, b: 0.25, c: 'm' }));
        if (k < at) { F.une(k, ids[0]); for (let i = 0; i < 3; i++) F.une(ids[i], ids[i + 1]); F.une(ids[3], k + 1); }
      }
      pagina(F, 1250, 330, 220, 280, 50, [[0.4, 0.62], [0.58, 0.72], [0.76, 0.48]], 20, { r: 2.8, porRenglon: 4 });
      if (at < 1) return F;
      pagina(F, 1540, 400, 220, 280, 50, [[0.4, 0.5], [0.58, 0.7], [0.76, 0.6]], 20, { r: 2.8, porRenglon: 4, c: 'h' });
      if (at < 2) return F;
      semilla = 58;
      nube(F, 1500, 850, 130, 50, 30);
      return F;
    },
    seccion() {
      // La pausa: todas las estrellas en un solo círculo.
      const F = figura();
      F.trazo(arco(960, 500, 410, 410, -Math.PI / 2, Math.PI * 1.5, N).slice(0, N), N, { cerrado: true, r: 2.8 });
      return F;
    },
    columnas(at) {
      // Dos gemelos: una estrella grande por sitio y tres más, una por cada cosa que va en él.
      const F = figura();
      const Y = [400, 560, 680, 800];
      const gemelo = (x) => {
        const g = Y.map((y, k) => F.punto(x, y, { r: k ? 5 : 10, b: 1, c: 'a' }));
        for (let k = 0; k < 3; k++) {
          const n = k ? 3 : 4, ids = [];
          for (let i = 1; i <= n; i++) ids.push(F.punto(x, Y[k] + ((Y[k + 1] - Y[k]) * i) / (n + 1), { r: 1.8, b: 0.75, c: 'm' }));
          F.une(g[k], ids[0]); for (let i = 0; i < n - 1; i++) F.une(ids[i], ids[i + 1]); F.une(ids[n - 1], g[k + 1]);
        }
      };
      gemelo(200);
      if (at >= 1) gemelo(1060);
      return F;
    },
    pasos(at) {
      // Como en «codigo», una fila de estrellas bajo cada renglón; aquí brillan solo las del
      // renglón que se explica, y una estrella grande señala su glosa.
      const F = figura();
      const s = document.querySelector('[data-ov="pasos"]');
      const pre = s.querySelector('pre');
      const cs = getComputedStyle(pre);
      const x0 = pre.offsetLeft + parseFloat(cs.paddingLeft) + parseFloat(cs.borderLeftWidth);
      const y0 = pre.offsetTop + parseFloat(cs.paddingTop) + parseFloat(cs.borderTopWidth);
      const alto = parseFloat(cs.lineHeight), ancho = parseFloat(cs.fontSize) * 0.6;
      const glosa = s.querySelector('.glosa[data-at="' + at + '"]');
      F.punto(1085, glosa ? glosa.offsetTop + 34 : 365, glosa ? { r: 9, b: 1, c: 'a' } : { r: 2, b: 0, c: 'm' });
      [...pre.querySelectorAll('.l')].forEach((l, i) => {
        const fin = l.textContent.trimEnd().length;
        if (!fin) return;
        const on = at === 0 || l.classList.contains('f' + at);
        const y = y0 + i * alto + alto * 0.92;
        const n = Math.max(2, Math.round((fin * ancho) / 46) + 1);
        F.trazo([[x0, y], [x0 + fin * ancho, y]], n, on ? { r: 3.4, b: 1, c: 'a' } : { r: 1.6, b: 0.3, c: 'm', lineas: false });
      });
      return F;
    },
    figura() {
      // Las estrellas se posan sobre el diagrama: la página del guion, el sync y los tres decks.
      const F = figura();
      pagina(F, 200, 450, 220, 280, 50, [[0.4, 0.62], [0.58, 0.72], [0.76, 0.48]], 18, { r: 2.8, porRenglon: 4 });
      F.trazo([[420, 590], [640, 590]], 6, { r: 2.6 });
      for (const y of [390, 590, 790]) {
        const curva = [];
        for (let i = 1; i <= 16; i++) {
          const t = i / 16, u = 1 - t;
          curva.push([u * u * u * 640 + 3 * u * u * t * 800 + 3 * u * t * t * 800 + t * t * t * 940, u * u * u * 590 + 3 * u * u * t * 590 + 3 * u * t * t * y + t * t * t * y]);
        }
        F.trazo(curva, 8, { r: 2.2, c: 'm', b: 0.85 });
        F.trazo(caja(960, y - 60, 200, 120), 12, { cerrado: true, r: 2.8 });
      }
      return F;
    },
    sangre() {
      // Lo que se oye: tres ondas que salen de quien habla y cruzan la sala, por delante de la foto.
      const F = figura();
      [[330, 24], [520, 40], [710, 56]].forEach(([r, n]) => F.trazo(arco(960, 1150, r, r * 0.86, -Math.PI + 0.42, -0.42, 40), n, { r: 3, b: 1 }));
      return F;
    },
    pregunta(at) {
      const F = figura();
      if (at === 0) {
        semilla = 7;
        F.trazo([...arco(1600, 420, 150, 150, Math.PI, Math.PI * 2.5, 30), [1600, 700]], 34, { r: 3.2 });
        F.trazo(arco(1600, 815, 20, 20, 0, Math.PI * 2, 6).slice(0, 6), 6, { cerrado: true, r: 3.2 });
        return F;
      }
      // Tres constelaciones separadas, sin una sola línea entre ellas.
      F.trazo(caja(220, 520, 320, 185), 20, { cerrado: true, r: 2.8 });
      F.trazo([[240, 575], [520, 575]], 6, { c: 'm', r: 2.2, b: 0.8 });
      pagina(F, 860, 500, 200, 250, 45, [[0.4, 0.66], [0.58, 0.72], [0.76, 0.48]], 16, { r: 2.8, porRenglon: 4 });
      F.trazo([[1490, 770], [1478, 705], [1445, 645], [1442, 565], [1472, 512], [1530, 485], [1595, 492], [1642, 525], [1662, 575], [1665, 610], [1692, 650], [1666, 660], [1670, 700], [1650, 712], [1642, 745], [1600, 750], [1598, 778]], 26, { r: 2.8, c: 'h' });
      return F;
    },
    cambio(at) {
      const F = figura();
      if (at === 0) return F;
      // Lo de siempre: un cielo revuelto, con líneas que se cruzan.
      semilla = 99;
      const izq = [];
      for (let i = 0; i < 40; i++) izq.push(F.punto(190 + azar() * 660, 290 + azar() * 250, { r: 1.6 + azar() * 1.8, b: 0.55 + azar() * 0.4, c: azar() < 0.5 ? 'h' : 'm' }));
      for (let i = 0; i < 34; i++) F.une(izq[i], izq[Math.floor(azar() * izq.length)]);
      if (at < 2) return F;
      // La mejora: las estrellas en renglones, como un guion.
      [[320, 1740], [410, 1680], [500, 1560]].forEach(([y, x1]) => F.trazo([[1060, y], [x1, y]], 15, { r: 2.8 }));
      return F;
    },
    cifra(at) {
      const F = figura();
      semilla = 31;
      if (at === 0) { nube(F, 1470, 540, 140, 230, 44); return F; }
      F.trazo([[1330, 340], [1480, 170]], 9, { r: 4 });
      F.trazo([[1480, 170], [1480, 900]], 26, { r: 4, lineas: true });
      F.trazo([[1340, 905], [1620, 905]], 9, { r: 4 });
      return F;
    },
    bucle(at) {
      const F = figura();
      const X = [330, 750, 1170, 1590], Y = 460;
      // Las cuatro estrellas grandes: encendidas hasta el paso actual, apagadas las demás.
      X.forEach((x, k) => F.punto(x, Y, k <= at ? { r: 10, b: 1, c: 'a' } : { r: 5, b: 0.35, c: 'm' }));
      for (let k = 0; k < 3; k++) {
        if (k + 1 > at) { F.hueco(6); continue; }
        const ids = [];
        for (let i = 1; i <= 6; i++) ids.push(F.punto(X[k] + ((X[k + 1] - X[k]) * i) / 7, Y, { r: 1.8, b: 0.75, c: 'm' }));
        F.une(k, ids[0]); for (let i = 0; i < 5; i++) F.une(ids[i], ids[i + 1]); F.une(ids[5], k + 1);
      }
      if (at === 3) {
        // Y se vuelve a empezar: un arco de la última a la primera.
        const arc = [];
        for (let i = 1; i < 24; i++) {
          const t = i / 24, u = 1 - t;
          arc.push(F.punto(u * u * X[3] + 2 * u * t * 960 + t * t * X[0], u * u * Y + 2 * u * t * 200 + t * t * Y, { r: 1.8, b: 0.8, c: 'h' }));
        }
        F.une(3, arc[0]); for (let i = 0; i < arc.length - 1; i++) F.une(arc[i], arc[i + 1]); F.une(arc[arc.length - 1], 0);
      }
      return F;
    },
    codigo(at) {
      // Las estrellas en fila, una por cada pocas letras de cada renglón, detrás de los bloques.
      const F = figura();
      const s = document.querySelector('[data-ov="codigo"]');
      const bloques = [...s.querySelectorAll('pre')].slice(0, at + 1);
      for (const pre of bloques) {
        const cs = getComputedStyle(pre);
        const x0 = pre.offsetLeft + parseFloat(cs.paddingLeft) + parseFloat(cs.borderLeftWidth);
        const y0 = pre.offsetTop + parseFloat(cs.paddingTop) + parseFloat(cs.borderTopWidth);
        const alto = parseFloat(cs.lineHeight), ancho = parseFloat(cs.fontSize) * 0.6;
        pre.textContent.split('\n').forEach((linea, i) => {
          const ini = linea.length - linea.trimStart().length, fin = linea.trimEnd().length;
          if (fin <= ini) return;
          const a = x0 + ini * ancho, b = x0 + fin * ancho, y = y0 + i * alto + alto * 0.92;
          const n = Math.max(2, Math.round((b - a) / 46) + 1);
          if (F.pts.length + n > N) return;
          F.trazo([[a, y], [b, y]], n, { r: 3.4, b: 1, c: 'a' });
        });
      }
      return F;
    },
    frase() {
      const F = figura();
      semilla = 404;
      for (let i = 0; i < N; i++) {
        const u = gauss() * 420, v = gauss() * 150;
        F.punto(960 + u * 0.97 - v * 0.26, 520 + u * 0.24 + v * 0.97, { r: 1.2 + azar() * 2.6, b: 0.45 + azar() * 0.55, c: azar() < 0.45 ? 'a' : azar() < 0.5 ? 'h' : 'm' });
      }
      return F;
    },
    vivo(at) {
      const F = figura();
      if (at === 0) { F.trazo(arco(960, 630, 590, 330, -Math.PI / 2, Math.PI * 1.5, 60).slice(0, 60), 96, { cerrado: true, lineas: false, r: 2.4, c: 'm', b: 0.8 }); return F; }
      // Un rectángulo de esquinas redondas a 44 px del marco.
      const x = 286, y = 286, w = 1348, h = 688, rr = 70, p = [];
      const esquina = (cx, cy, a0) => arco(cx, cy, rr, rr, a0, a0 + Math.PI / 2, 6);
      p.push(...esquina(x + w - rr, y + rr, -Math.PI / 2), ...esquina(x + w - rr, y + h - rr, 0), ...esquina(x + rr, y + h - rr, Math.PI / 2), ...esquina(x + rr, y + rr, Math.PI));
      F.trazo(p, 96, { cerrado: true, r: 2.6, c: 'a' });
      return F;
    },
    cierre(at) {
      const F = figura();
      if (at === 0) {
        // Tres figuras pequeñas, una por cada cosa: la página, el dibujo y la orden que comprueba.
        pagina(F, 1400, 150, 150, 180, 36, [[0.45, 0.6], [0.65, 0.5]], 16, { r: 2.8, porRenglon: 4 });
        F.trazo(arco(1475, 450, 80, 80, -Math.PI / 2, Math.PI * 1.5, 30).slice(0, 30), 18, { cerrado: true, r: 2.8, c: 'h' });
        F.trazo([[1405, 650], [1455, 705], [1560, 590]], 13, { r: 3 });
        return F;
      }
      // Todas forman una sola figura: una estrella de ocho puntas.
      const p = [];
      for (let k = 0; k < 16; k++) {
        const a = -Math.PI / 2 + (k * Math.PI) / 8;
        const r = k % 4 === 0 ? 360 : k % 2 === 0 ? 210 : 82;
        p.push([1480 + r * Math.cos(a), 500 + r * Math.sin(a)]);
      }
      F.trazo(p, N, { cerrado: true, r: 2.6, c: 'a' });
      return F;
    },
  };

  // ---- El movimiento: cada estrella vuela a su sitio y luego se trazan las líneas. ----
  const VUELO = 1300, TRAZO = 1000;
  let lineas = [], hechas = new Set(), tTrazo = 0, nebulosa = 0, nebulosaObj = 0, ultimo = '';
  const suave = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

  function colocar() {
    const ov = document.body.dataset.ov;
    const s = document.querySelector('.s.on');
    const at = s ? +s.dataset.at || 0 : 0;
    const clave = ov + ':' + at;
    if (clave === ultimo || !FIGURAS[ov]) return;
    const antes = ultimo.split(':')[0];
    ultimo = clave;
    const F = FIGURAS[ov](at);
    const ahora = performance.now();
    const misma = antes === ov;
    estrellas.forEach((e, i) => {
      const p = F.pts[i] || { ...casa[i] };
      const a = { x: p.x, y: p.y, r: p.r, b: p.b, rgb: COLOR[p.c] };
      if (e.a && e.a.x === a.x && e.a.y === a.y && e.a.r === a.r && e.a.b === a.b) return;
      e.de = { x: e.x, y: e.y, r: e.r, b: e.b, rgb: e.rgb.slice() };
      e.a = a;
      e.t0 = ahora + (misma ? 0 : (i % 40) * 9);
    });
    // Las líneas que ya estaban en el paso anterior de la misma slide se quedan trazadas.
    const previas = misma ? new Set(lineas.map(([i, j]) => i + '-' + j)) : new Set();
    lineas = F.lineas.filter(([i, j]) => i < N && j < N);
    hechas = new Set(lineas.map(([i, j]) => i + '-' + j).filter((k) => previas.has(k)));
    tTrazo = ahora + (quieto.matches ? 0 : VUELO * 0.75);
    nebulosaObj = ov === 'frase' ? 1 : 0;
  }
  addEventListener('paso', colocar);

  function escala() {
    const d = Math.min(2, devicePixelRatio || 1);
    if (cv.width !== 1920 * d) { cv.width = 1920 * d; cv.height = 1080 * d; }
    ctx.setTransform(d, 0, 0, d, 0, 0);
  }

  function dibujar(ahora) {
    escala();
    ctx.clearRect(0, 0, 1920, 1080);
    const rm = quieto.matches;
    nebulosa += (nebulosaObj - nebulosa) * (rm ? 1 : 0.04);
    if (nebulosa > 0.01) {
      ctx.globalCompositeOperation = 'lighter';
      for (const [x, y, r, c, a] of [[820, 470, 620, [90, 70, 180], 0.32], [1140, 600, 520, [242, 179, 61], 0.13], [700, 640, 420, [80, 130, 230], 0.2]]) {
        const g = ctx.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, `rgba(${c},${a * nebulosa})`);
        g.addColorStop(1, `rgba(${c},0)`);
        ctx.fillStyle = g;
        ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
      }
      ctx.globalCompositeOperation = 'source-over';
    }
    ctx.fillStyle = '#dfe6ff';
    for (const p of polvo) { ctx.globalAlpha = p.b; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.283); ctx.fill(); }
    ctx.globalAlpha = 1;

    for (const e of estrellas) {
      if (!e.a) continue;
      const t = rm ? 1 : Math.max(0, Math.min(1, (ahora - e.t0) / VUELO));
      const k = suave(t);
      e.x = e.de.x + (e.a.x - e.de.x) * k;
      e.y = e.de.y + (e.a.y - e.de.y) * k;
      e.r = e.de.r + (e.a.r - e.de.r) * k;
      e.b = e.de.b + (e.a.b - e.de.b) * k;
      for (let c = 0; c < 3; c++) e.rgb[c] = Math.round(e.de.rgb[c] + (e.a.rgb[c] - e.de.rgb[c]) * k);
    }

    // Las líneas, trazándose una tras otra a partir de la primera estrella de cada una.
    const p = rm ? 1 : Math.max(0, Math.min(1, (ahora - tTrazo) / TRAZO));
    ctx.strokeStyle = 'rgba(242,179,61,.55)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    lineas.forEach(([i, j], n) => {
      const a = estrellas[i], b = estrellas[j];
      const o = lineas.length > 1 ? n / (lineas.length - 1) : 0;
      const f = hechas.has(i + '-' + j) ? 1 : Math.max(0, Math.min(1, (p - o * 0.6) / 0.4));
      if (f <= 0) return;
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(a.x + (b.x - a.x) * f, a.y + (b.y - a.y) * f);
    });
    ctx.stroke();

    ctx.globalCompositeOperation = 'lighter';
    for (const e of estrellas) {
      const brillo = e.b * (rm ? 1 : 0.82 + 0.18 * Math.sin(ahora / 1000 * e.vel + e.fase));
      const c = e.rgb.join(',');
      const halo = e.r * 4.5;
      const g = ctx.createRadialGradient(e.x, e.y, 0, e.x, e.y, halo);
      g.addColorStop(0, `rgba(${c},${0.45 * brillo})`);
      g.addColorStop(1, `rgba(${c},0)`);
      ctx.fillStyle = g;
      ctx.fillRect(e.x - halo, e.y - halo, 2 * halo, 2 * halo);
      ctx.fillStyle = `rgba(255,250,236,${brillo})`;
      ctx.beginPath(); ctx.arc(e.x, e.y, e.r * 0.62, 0, 6.283); ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
    requestAnimationFrame(dibujar);
  }
  requestAnimationFrame(dibujar);
})();
