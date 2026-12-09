// Los trazos de la pizarra. Cada <path data-r="tipo números…"> de un <svg class="d"> se convierte
// aquí en una línea hecha a pulso: el mismo dibujo siempre (el azar sale de una semilla), pero
// ninguna recta es recta del todo. Tipos:
//   linea x1 y1 x2 y2        caja x y ancho alto        circulo cx cy rx ry
//   flecha x1 y1 x2 y2 [curva]   (la punta es un trazo aparte, que se dibuja después)
//   visto x y tamaño         equis x y tamaño
// Todos llevan pathLength=1, así el CSS los traza con stroke-dashoffset sin medir nada.
(() => {
  const NS = 'http://www.w3.org/2000/svg';
  const azarDe = (semilla) => () => {
    semilla = (semilla + 0x6d2b79f5) | 0;
    let t = Math.imul(semilla ^ (semilla >>> 15), 1 | semilla);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const n = (v) => v.toFixed(1);

  // Una curva suave que pasa por todos los puntos (Catmull-Rom a Bézier).
  function suave(p, seguir) {
    let d = (seguir ? 'L' : 'M') + n(p[0][0]) + ' ' + n(p[0][1]);
    for (let i = 0; i < p.length - 1; i++) {
      const a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], e = p[Math.min(p.length - 1, i + 2)];
      d += 'C' + n(b[0] + (c[0] - a[0]) / 6) + ' ' + n(b[1] + (c[1] - a[1]) / 6) + ' '
        + n(c[0] - (e[0] - b[0]) / 6) + ' ' + n(c[1] - (e[1] - b[1]) / 6) + ' ' + n(c[0]) + ' ' + n(c[1]);
    }
    return d;
  }
  // Los puntos de una recta a pulso: se desvía un poco por el camino.
  function pulso(az, x1, y1, x2, y2) {
    const largo = Math.hypot(x2 - x1, y2 - y1);
    const tramos = Math.max(2, Math.round(largo / 220));
    const desvio = Math.min(6, 2 + largo * 0.006);
    const nx = -(y2 - y1) / largo, ny = (x2 - x1) / largo;
    const p = [];
    for (let i = 0; i <= tramos; i++) {
      const t = i / tramos, k = i === 0 || i === tramos ? 0.3 : 1;
      const o = (az() - 0.5) * 2 * desvio * k;
      p.push([x1 + (x2 - x1) * t + nx * o, y1 + (y2 - y1) * t + ny * o]);
    }
    return p;
  }

  const tipos = {
    linea: (az, [x1, y1, x2, y2]) => suave(pulso(az, x1, y1, x2, y2)),
    caja(az, [x, y, w, h]) {
      const s = () => (az() - 0.5) * 10;
      const e = [[x + s(), y + s()], [x + w + s(), y + s()], [x + w + s(), y + h + s()], [x + s(), y + h + s()]];
      let d = '';
      for (let i = 0; i < 4; i++) {
        const a = e[i], b = i === 3 ? [e[0][0] + s(), e[0][1] - 14] : e[i + 1];
        d += suave(pulso(az, a[0], a[1], b[0], b[1]), i > 0);
      }
      return d;
    },
    circulo(az, [cx, cy, rx, ry]) {
      const p = [], pasos = 16, a0 = -2.2 + az() * 0.4;
      for (let i = 0; i <= pasos + 1; i++) {
        const t = i / pasos, a = a0 + t * Math.PI * 2;
        const k = 0.97 + t * 0.07 + (az() - 0.5) * 0.035;
        p.push([cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k]);
      }
      return suave(p);
    },
    flecha(az, [x1, y1, x2, y2, curva = 0], el) {
      const largo = Math.hypot(x2 - x1, y2 - y1);
      const nx = -(y2 - y1) / largo, ny = (x2 - x1) / largo;
      const c = curva + (az() - 0.5) * 16;
      const mx = (x1 + x2) / 2 + nx * c, my = (y1 + y2) / 2 + ny * c;
      // La punta: dos trazos cortos que salen de donde llega la flecha.
      const a = Math.atan2(y2 - my, x2 - mx), l = Math.min(44, 18 + largo * 0.12);
      const ala = (g) => [x2 - Math.cos(a + g) * l, y2 - Math.sin(a + g) * l];
      const u = ala(0.5 + az() * 0.1), v = ala(-0.5 - az() * 0.1);
      const punta = document.createElementNS(NS, 'path');
      punta.setAttribute('class', (el.getAttribute('class') || '') + ' punta');
      if (el.getAttribute('style')) punta.setAttribute('style', el.getAttribute('style'));
      punta.setAttribute('d', 'M' + n(u[0]) + ' ' + n(u[1]) + 'L' + n(x2) + ' ' + n(y2) + 'L' + n(v[0]) + ' ' + n(v[1]));
      punta.setAttribute('pathLength', '1');
      el.after(punta);
      return 'M' + n(x1) + ' ' + n(y1) + 'Q' + n(mx) + ' ' + n(my) + ' ' + n(x2) + ' ' + n(y2);
    },
    visto: (az, [x, y, t]) => suave([[x, y + t * 0.5], [x + t * 0.18, y + t * 0.72], [x + t * 0.36, y + t], [x + t * 0.62, y + t * 0.45], [x + t * 1.05, y - t * 0.1 + az() * 6]]),
    equis: (az, [x, y, t]) => suave(pulso(az, x, y, x + t, y + t)) + suave(pulso(az, x + t, y + az() * 6, x, y + t)),
  };

  let i = 0;
  for (const el of document.querySelectorAll('svg.d path[data-r]')) {
    const [tipo, ...nums] = el.dataset.r.trim().split(/\s+/);
    if (!tipos[tipo]) continue;
    el.setAttribute('d', tipos[tipo](azarDe(977 * ++i + 13), nums.map(Number), el));
    el.setAttribute('pathLength', '1');
  }
})();
