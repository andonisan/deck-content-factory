// La escena del tema «Barro»: un grafo de 64 nodos pintado en #lienzo, detrás de todas las slides.
// Cada slide (y cada paso dentro de ella) le da una forma: un ovillo, tres nudos encendidos, una mitad
// ordenada, un solo nodo, un ciclo, una fila por línea de código, un hueco para el marco, un grafo limpio;
// y también un anillo alrededor del retrato, nudos sacados del ovillo, una línea de pausa, dos hilos
// iguales y el camino del guion a los decks.
// Los nodos y las aristas no saltan: persiguen su forma nueva con un suavizado, así que el cambio de
// slide se ve como el grafo desenredándose. Escucha el evento «paso» del motor y lee body[data-ov].
(() => {
  const lienzo = document.getElementById('lienzo');
  const g = lienzo.getContext('2d');
  const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const N = 64;

  // Azar con semilla: el ovillo sale igual cada vez.
  let semilla = 7;
  const azar = () => { semilla = (semilla + 0x6d2b79f5) | 0; let t = Math.imul(semilla ^ (semilla >>> 15), 1 | semilla); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

  // Cada nodo tiene un sitio fijo dentro del ovillo (un disco unidad), un tamaño y su forma de temblar.
  const base = Array.from({ length: N }, () => {
    const a = azar() * Math.PI * 2, d = Math.sqrt(azar());
    return { ux: Math.cos(a) * d, uy: Math.sin(a) * d, t: azar(), w: 0.6 + azar() * 1.2, f: azar() * 6.3, k: 3 + azar() * 2.5 };
  });
  // Las aristas del barro: cada nodo se ata a dos al azar, y cada atadura se curva a su manera.
  const barro = [];
  for (let i = 0; i < N; i++) for (let n = 0; n < 2; n++) {
    let j = Math.floor(azar() * N); if (j === i) j = (j + 1) % N;
    barro.push([Math.min(i, j), Math.max(i, j), (azar() * 2 - 1) * 0.9]);
  }
  const clave = (a, b) => (a < b ? a + '-' + b : b + '-' + a);

  // ---- Formas ----
  // Una forma devuelve, para el instante t, el destino de cada nodo y las aristas que se ven.
  const nodo = (x, y, r, m = 0, amb = 0) => ({ x, y, r, m, amb });
  function ovillo(cx, cy, rx, ry = rx * 0.85, quien = null) {
    const nodos = base.map((b) => nodo(cx + b.ux * rx, cy + b.uy * ry, 6 + b.t * 9));
    const aristas = new Map();
    for (const [a, b, c] of barro) if (!quien || (quien(a) && quien(b))) aristas.set(clave(a, b), { curva: c, m: 0 });
    return { nodos, aristas, temblor: 5 };
  }
  // Un camino cerrado (lista de vértices) por el que se reparten los nodos, y la cadena que los une.
  function circuito(vertices, cuantos, desfase, colorDe) {
    const lados = vertices.map((p, i) => { const q = vertices[(i + 1) % vertices.length]; return { p, q, l: Math.hypot(q[0] - p[0], q[1] - p[1]) }; });
    const total = lados.reduce((s, l) => s + l.l, 0);
    const en = (s) => {
      s = ((s % total) + total) % total;
      for (let i = 0; i < lados.length; i++) { const L = lados[i]; if (s <= L.l) { const u = s / L.l; return [L.p[0] + (L.q[0] - L.p[0]) * u, L.p[1] + (L.q[1] - L.p[1]) * u, i]; } s -= L.l; }
      return [vertices[0][0], vertices[0][1], 0];
    };
    return Array.from({ length: cuantos }, (_, j) => { const [x, y, lado] = en((j / cuantos) * total + desfase); return { x, y, m: colorDe(lado) }; });
  }

  const FORMAS = {
    portada: () => ovillo(1290, 430, 430),
    pregunta: (at) => {
      const f = ovillo(1400, 600, 360);
      f.temblor = 4;
      if (at >= 1) {
        // Tres nudos del ovillo se encienden, y se ve que están atados entre sí.
        const nudos = [[5, 1150, 322], [23, 1284, 626], [41, 1084, 910]];
        for (const [i, x, y] of nudos) f.nodos[i] = nodo(x, y, 17, 0, 1);
        f.tenue = 0.5;
        for (let a = 0; a < 3; a++) f.aristas.set(clave(nudos[a][0], nudos[(a + 1) % 3][0]), { curva: 0.35, m: 0, amb: 1 });
      }
      return f;
    },
    cambio: (at) => {
      if (at < 2) { const f = ovillo(960, 850, 820, 150); return f; }
      // La mitad izquierda sigue enredada; la derecha, en rejilla.
      const f = ovillo(560, 830, 420, 165, (i) => i < 32);
      for (let i = 32; i < N; i++) {
        const k = i - 32, col = k % 8, fila = Math.floor(k / 8);
        f.nodos[i] = nodo(1110 + col * 90, 712 + fila * 78, 10, 1);
        if (col < 7) f.aristas.set(clave(i, i + 1), { curva: 0, m: 1 });
        if (fila < 3) f.aristas.set(clave(i, i + 8), { curva: 0, m: 1 });
      }
      f.temblorDe = (i) => (i < 32 ? 1 : 0);
      return f;
    },
    cifra: (at) => {
      if (at < 1) return ovillo(1340, 600, 380);
      // Todo el ovillo cae en un nodo: el número.
      return { nodos: base.map(() => nodo(1340, 600, 230, 1)), aristas: new Map(), temblor: 0 };
    },
    bucle: (at, t) => {
      const V = [[230, 400], [1690, 400], [1690, 920], [230, 920]];
      const hecho = (lado) => (lado < at || at >= 3 ? 1 : 0);
      const cuentas = circuito(V, N - 4, at >= 3 && !quieto ? t * 60 : 0, hecho);
      const nodos = [], aristas = new Map();
      // Los cuatro primeros nodos son los pasos; el resto, las cuentas del collar.
      for (let k = 0; k < 4; k++) nodos.push(nodo(V[k][0], V[k][1], 26, k <= at ? 1 : 0));
      cuentas.forEach((c, j) => nodos.push(nodo(c.x, c.y, 6, c.m)));
      for (let j = 0; j < N - 4; j++) aristas.set(clave(4 + j, 4 + ((j + 1) % (N - 4))), { curva: 0, m: cuentas[j].m });
      return { nodos, aristas, temblor: 0 };
    },
    codigo: (at) => {
      // Cada línea de código cuelga de un nodo; los nodos de un bloque, en columna.
      const lineas = [[186, 7, [1, 3, 5]], [1066, 6, [2]]];
      const nodos = [], aristas = new Map();
      const bloque = (i) => (i < 7 ? 0 : i < 13 ? 1 : i < 38 ? 0 : 1);
      const linea = (i) => (i < 13 ? (i < 7 ? i : i - 7) : i < 38 ? (i - 13) % 7 : (i - 38) % 6);
      const primero = (b, l) => (b === 0 ? l : 7 + l);
      for (let i = 0; i < N; i++) {
        const b = bloque(i), l = linea(i), [x, , vacias] = lineas[b];
        nodos.push(nodo(x, 380 + 24 + 48 * l, vacias.includes(l) ? 5 : 11, 1));
      }
      for (let l = 0; l < 6; l++) aristas.set(clave(primero(0, l), primero(0, l + 1)), { curva: 0, m: 1 });
      for (let l = 0; l < 5; l++) aristas.set(clave(primero(1, l), primero(1, l + 1)), { curva: 0, m: 1 });
      if (at >= 1) return { nodos, aristas, temblor: 0 };
      // Antes del clic, lo que comprueba aún es un nudo pequeño.
      const derecha = (i) => bloque(i) === 1;
      const nudo = ovillo(1420, 640, 190);
      for (let i = 0; i < N; i++) if (derecha(i)) nodos[i] = nudo.nodos[i];
      for (const k of [...aristas.keys()]) { const [a] = k.split('-').map(Number); if (derecha(a)) aristas.delete(k); }
      for (const [k, v] of nudo.aristas) { const [a, b] = k.split('-').map(Number); if (derecha(a) && derecha(b)) aristas.set(k, v); }
      return { nodos, aristas, temblor: 4, temblorDe: (i) => (derecha(i) ? 1 : 0) };
    },
    ponente: () => {
      // El barro rodea a quien habla: un anillo flojo, aún de arcilla, alrededor del retrato.
      const nodos = [], aristas = new Map();
      for (let i = 0; i < N; i++) {
        const b = base[i], a = (i / N) * Math.PI * 2, r = 280 + b.t * 50;
        nodos.push(nodo(410 + Math.cos(a) * r, 540 + Math.sin(a) * r, 5 + b.t * 7));
        aristas.set(clave(i, (i + 1) % N), { curva: b.ux * 0.6, m: 0 });
      }
      return { nodos, aristas, temblor: 3 };
    },
    lista: (at) => {
      // Cada señal es un nudo que se saca del ovillo, todavía atado a él por sus hilos.
      const f = ovillo(1500, 620, 290);
      f.temblor = 4; f.tenue = 0.55;
      const sacados = [[5, 1040, 470], [23, 1040, 640], [41, 1040, 810]].slice(0, at + 1);
      const fuera = new Set(sacados.map(([i]) => i));
      for (const [i, x, y] of sacados) f.nodos[i] = nodo(x, y, 16, 0, 1);
      for (const [a, b, c] of barro) if (fuera.has(a) || fuera.has(b)) f.aristas.set(clave(a, b), { curva: c * 0.4, m: 0, amb: 1 });
      f.temblorDe = (i) => (fuera.has(i) ? 0 : 1);
      return f;
    },
    seccion: () => {
      // Una pausa: todo el grafo en una sola línea, que pasa de arcilla a agua de una punta a otra.
      const nodos = [], aristas = new Map();
      for (let i = 0; i < N; i++) {
        const u = i / (N - 1);
        nodos.push(nodo(150 + u * 1620, 700, i % 9 === 0 ? 11 : 5, u));
        if (i < N - 1) aristas.set(clave(i, i + 1), { curva: 0, m: u });
      }
      return { nodos, aristas, temblor: 0 };
    },
    columnas: (at) => {
      // Dos hilos iguales, uno por sitio: una cabecera, tres puntos y cuentas entre ellos.
      // El segundo está recogido en su cabecera hasta el clic.
      const X = [170, 1010], Y = [420, 545, 655, 765], nodos = [], aristas = new Map();
      for (let c = 0; c < 2; c++) {
        const recogido = c === 1 && at < 1, hilo = [];
        for (let k = 0; k < 32; k++) {
          const y = k < 4 ? Y[k] : Y[0] + ((k - 3) * (800 - Y[0])) / 29;
          const r = k === 0 ? 20 : k < 4 ? 11 : 4;
          nodos.push(nodo(X[c], recogido ? Y[0] : y, recogido && k ? 0 : r, recogido ? 0.4 : 1));
          hilo.push([c * 32 + k, y]);
        }
        if (recogido) continue;
        hilo.sort((p, q) => p[1] - q[1]);
        for (let k = 0; k < hilo.length - 1; k++) aristas.set(clave(hilo[k][0], hilo[k + 1][0]), { curva: 0, m: 1 });
      }
      return { nodos, aristas, temblor: 0 };
    },
    pasos: (at) => {
      // Como en «código», cada línea cuelga de un nodo; con cada clic se encienden las suyas.
      const vacias = [1, 3, 5], enciende = [[], [0], [4, 6]][at] || [];
      const nodos = [], aristas = new Map();
      for (let i = 0; i < N; i++) {
        const l = i % 7, on = enciende.includes(l);
        const r = i >= 7 ? 0 : vacias.includes(l) ? 5 : on ? 17 : at ? 8 : 11;
        nodos.push(nodo(190, 362 + 64 * l, r, 1, on ? 1 : 0));
      }
      for (let l = 0; l < 6; l++) aristas.set(clave(l, l + 1), { curva: 0, m: 1 });
      return { nodos, aristas, temblor: 0 };
    },
    figura: () => {
      // El camino del texto: el guion, un nudo (el sync) y tres decks, con cuentas por los hilos.
      const G = [360, 620], H = [640, 620], D = [[960, 400], [960, 620], [960, 840]];
      const nodos = [nodo(G[0], G[1], 54, 1), nodo(H[0], H[1], 15, 1)], aristas = new Map();
      D.forEach((d, k) => { nodos.push(nodo(d[0], d[1], 34, 1)); aristas.set(clave(1, 2 + k), { curva: 0, m: 1 }); });
      aristas.set(clave(0, 1), { curva: 0, m: 1 });
      const tramos = [[G, H], ...D.map((d) => [H, d])];
      for (let j = 0; nodos.length < N; j++) {
        const [p, q] = tramos[j % 4], u = (Math.floor(j / 4) + 1) / 16;
        nodos.push(nodo(p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u, 4, 1));
      }
      return { nodos, aristas, temblor: 0 };
    },
    sangre: () => { const f = ovillo(960, 560, 820, 420); f.temblor = 3; f.tenue = 0.3; return f; },
    frase: () => { const f = ovillo(960, 560, 820, 420); f.temblor = 9; f.tenue = 0.55; return f; },
    vivo: (at, t) => {
      // El grafo hace de orla: un circuito alrededor del hueco donde va el marco.
      const V = [[424, 284], [1496, 284], [1496, 996], [424, 996]];
      const cuentas = circuito(V, N, at >= 1 && !quieto ? t * 35 : 0, () => (at >= 1 ? 1 : 0.35));
      const aristas = new Map();
      for (let j = 0; j < N; j++) aristas.set(clave(j, (j + 1) % N), { curva: 0, m: cuentas[j].m });
      return { nodos: cuentas.map((c) => nodo(c.x, c.y, 7, c.m)), aristas, temblor: 0 };
    },
    cierre: (at) => {
      // Limpio: un árbol. Cada nodo cuelga de uno solo de la capa anterior, y ninguna arista se cruza.
      const capas = [1, 3, 9, 27], xs = [1180, 1360, 1540, 1720], paso = 30;
      const nodos = [], aristas = new Map(), primero = [];
      let i = 0;
      capas.forEach((n, c) => {
        primero.push(i);
        const hueco = paso * (27 / n);
        for (let k = 0; k < n; k++) { nodos.push(nodo(xs[c], 540 + (k - (n - 1) / 2) * hueco, [22, 15, 11, 8][c] + (at >= 1 ? 2 : 0), 1)); if (c) aristas.set(clave(i, primero[c - 1] + Math.floor(k / 3)), { curva: 0, m: 1 }); i++; }
      });
      // Lo que sobra se recoge en la raíz.
      while (nodos.length < N) nodos.push({ ...nodos[0] });
      return { nodos, aristas, temblor: 0 };
    },
  };

  // ---- Estado y pintura ----
  const estado = base.map(() => ({ x: 960, y: 540, r: 0, m: 0, amb: 0, tb: 0 }));
  const aristas = new Map(); // clave -> { a, b, alfa, curva, m, amb }
  let forma = null, at = 0, primera = true;

  function leer() {
    const ov = document.body.dataset.ov;
    const s = document.querySelector('.s.on');
    forma = FORMAS[ov] || FORMAS.portada;
    at = s ? +s.dataset.at || 0 : 0;
  }
  addEventListener('paso', leer);

  const lerp = (a, b, k) => a + (b - a) * k;
  const mezcla = (c1, c2, m) => c1.map((v, i) => Math.round(lerp(v, c2[i], m)));
  const ARCILLA = [217, 154, 86], LIMO = [150, 116, 80], AGUA = [127, 220, 196], AMBAR = [245, 196, 106];

  let antes = performance.now();
  function cuadro(ahora) {
    const dt = Math.min(0.1, (ahora - antes) / 1000); antes = ahora;
    const t = ahora / 1000;
    if (!forma) { if (document.body.dataset.ov) leer(); requestAnimationFrame(cuadro); return; }
    const f = forma(at, t);
    const salta = primera || quieto;
    primera = false;

    // Los nodos persiguen su destino, cada uno a su paso: así el grafo se desenreda en vez de saltar.
    f.nodos.forEach((d, i) => {
      const e = estado[i], b = base[i];
      const k = salta ? 1 : 1 - Math.exp(-dt * b.k);
      const tb = (f.temblorDe ? f.temblorDe(i) : 1) * (f.temblor || 0) * (quieto ? 0 : 1);
      e.x = lerp(e.x, d.x, k); e.y = lerp(e.y, d.y, k); e.r = lerp(e.r, d.r, k);
      e.m = lerp(e.m, d.m, k); e.amb = lerp(e.amb, d.amb, k); e.tb = lerp(e.tb, tb, k);
    });
    // Las aristas que dejan de estar se desvanecen; las nuevas aparecen.
    for (const [c, v] of f.aristas) if (!aristas.has(c)) { const [a, b] = c.split('-').map(Number); aristas.set(c, { a, b, alfa: 0, curva: v.curva, m: v.m, amb: 0 }); }
    const ka = salta ? 1 : 1 - Math.exp(-dt * 3.5);
    for (const [c, e] of aristas) {
      const v = f.aristas.get(c);
      e.alfa = lerp(e.alfa, v ? (v.amb ? 1 : f.tenue ?? 1) : 0, ka);
      if (v) { e.curva = lerp(e.curva, v.curva, ka); e.m = lerp(e.m, v.m, ka); e.amb = lerp(e.amb, v.amb || 0, ka); }
      if (!v && e.alfa < 0.01) aristas.delete(c);
    }

    const pos = estado.map((e, i) => {
      const b = base[i];
      return [e.x + Math.sin(t * b.w + b.f) * e.tb, e.y + Math.cos(t * b.w * 0.8 + b.f) * e.tb];
    });

    g.clearRect(0, 0, 1920, 1080);
    g.lineCap = 'round';
    for (const e of aristas.values()) {
      const [x1, y1] = pos[e.a], [x2, y2] = pos[e.b];
      const l = Math.hypot(x2 - x1, y2 - y1);
      if (l < 1 || e.alfa < 0.01) continue;
      const cx = (x1 + x2) / 2 - ((y2 - y1) / l) * e.curva * l * 0.5, cy = (y1 + y2) / 2 + ((x2 - x1) / l) * e.curva * l * 0.5;
      const col = e.amb > 0.5 ? AMBAR : mezcla(LIMO, AGUA, e.m);
      g.strokeStyle = 'rgba(' + col + ',' + (e.alfa * lerp(0.6, 0.85, Math.max(e.m, e.amb))) + ')';
      g.lineWidth = lerp(2.5, 3.5, Math.max(e.m, e.amb));
      g.beginPath(); g.moveTo(x1, y1); g.quadraticCurveTo(cx, cy, x2, y2); g.stroke();
    }
    for (let i = N - 1; i >= 0; i--) {
      const e = estado[i];
      if (e.r < 0.5) continue;
      const [x, y] = pos[i];
      if (e.amb > 0.05) {
        // Un nudo encendido late.
        const halo = e.r * (2.2 + (quieto ? 0 : Math.sin(t * 3) * 0.4));
        g.fillStyle = 'rgba(' + AMBAR + ',' + 0.22 * e.amb + ')';
        g.beginPath(); g.arc(x, y, halo, 0, 7); g.fill();
      }
      const col = e.amb > 0.5 ? AMBAR : mezcla(ARCILLA, AGUA, e.m);
      g.fillStyle = 'rgb(' + col + ')';
      g.beginPath(); g.arc(x, y, e.r, 0, 7); g.fill();
      g.strokeStyle = 'rgba(23,18,13,.9)'; g.lineWidth = 3; g.stroke();
    }
    requestAnimationFrame(cuadro);
  }
  requestAnimationFrame(cuadro);
})();
