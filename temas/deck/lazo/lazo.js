// La cámara del tema «lazo». El motor decide qué slide y qué paso se ven y avisa con «paso»; aquí se
// lleva la cámara al encuadre de esa slide y se pinta la cinta por donde toca.
// Va antes que motor.js, para oír su primer aviso.
(() => {
  const mundo = document.getElementById('mundo');
  const cam = document.getElementById('cam');
  const quieto = matchMedia('(prefers-reduced-motion: reduce)');

  // data-cam="x,y,escala[,giro]": el punto del mundo que va al centro de la pantalla, cuánto se acerca
  // y cuántos grados gira el mundo.
  const encuadre = (s) => { const [x, y, k, r = 0] = s.dataset.cam.split(',').map(Number); return { x, y, k, r }; };
  const aPantalla = (c, wx, wy) => {
    const a = c.r * Math.PI / 180, dx = (wx - c.x) * c.k, dy = (wy - c.y) * c.k;
    return [960 + dx * Math.cos(a) - dy * Math.sin(a), 540 + dx * Math.sin(a) + dy * Math.cos(a)];
  };
  const poner = (c) => cam.setAttribute('transform', `translate(960 540) rotate(${c.r.toFixed(3)}) scale(${c.k.toFixed(4)}) translate(${(-c.x).toFixed(2)} ${(-c.y).toFixed(2)})`);

  // Lo que cuelga de la cinta: cada [data-w] se queda en su punto del mundo, visto desde su slide.
  for (const s of document.querySelectorAll('.s[data-cam]')) {
    const c = encuadre(s);
    for (const e of s.querySelectorAll('[data-w]')) {
      const [x, y] = aPantalla(c, ...e.dataset.w.split(',').map(Number));
      e.style.left = x.toFixed(1) + 'px';
      e.style.top = y.toFixed(1) + 'px';
    }
  }

  // Qué tramo de la cinta va pintado en cada paso, en milésimas de vuelta: a ámbar, c coral, m menta.
  // 0 es el extremo izquierdo; 250 y 750, el cruce; 500, el extremo derecho.
  const PINTA = {
    portada: [{ a: [0, 1000] }],
    ponente: [{ a: [845.7, 1154.3] }],
    lista: [{ c: [1026.9, 1125] }, { c: [1000, 1125] }, { c: [973.1, 1125] }],
    cambio: [{}, { c: [767.2, 1250] }, { c: [767.2, 1250], m: [250, 767.2] }],
    cifra: [{}, { a: [845.7, 1154.3] }],
    seccion: [{ a: [0, 1000] }],
    bucle: [{}, { a: [0, 202] }, { a: [0, 500] }, { a: [0, 1000] }],
    columnas: [{ a: [845.7, 1154.3] }, { a: [845.7, 1654.3] }],
    figura: [{ a: [845.7, 1654.3] }, { a: [845.7, 1654.3] }],
    frase: [{ a: [500, 845.7] }],
    sangre: [{ a: [0, 1000] }],
    vivo: [{}, { a: [345.7, 654.3] }],
    cierre: [{}, { a: [0, 1000] }],
  };
  // Cada color tiene dos capas: la cinta entera y, encima, el tramo de vuelta en el cruce (empieza en 654.3).
  const VUELTA = 654.3;
  const capas = Object.fromEntries(['a', 'c', 'm'].map((k) => [k, [...mundo.querySelectorAll('.pinta.' + k)]]));
  function pintar(ov, at) {
    const tramos = (PINTA[ov] || [])[at] || {};
    for (const [k, [entera, encima]] of Object.entries(capas)) {
      const t = tramos[k];
      const largo = t ? t[1] - t[0] : 0;
      entera.style.strokeDasharray = encima.style.strokeDasharray = largo + ' ' + (1000 - largo);
      if (!t) continue;
      entera.style.strokeDashoffset = -t[0];
      encima.style.strokeDashoffset = VUELTA - t[0];
    }
  }

  let ahora = null;
  let vuelo = 0;
  function volar(hasta) {
    cancelAnimationFrame(vuelo);
    if (!ahora || quieto.matches) { ahora = hasta; poner(hasta); return; }
    const desde = ahora, t0 = performance.now(), dura = 1150;
    const suave = (t) => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
    const paso = (t) => {
      const u = Math.min(1, (t - t0) / dura), e = suave(u);
      // la escala se mezcla en logaritmo: acercarse y alejarse se sienten igual de rápidos
      ahora = {
        x: desde.x + (hasta.x - desde.x) * e,
        y: desde.y + (hasta.y - desde.y) * e,
        k: Math.exp(Math.log(desde.k) + (Math.log(hasta.k) - Math.log(desde.k)) * e),
        r: desde.r + (hasta.r - desde.r) * e,
      };
      poner(ahora);
      if (u < 1) vuelo = requestAnimationFrame(paso);
    };
    vuelo = requestAnimationFrame(paso);
  }

  addEventListener('paso', () => {
    const s = document.querySelector('.s.on');
    if (!s) return;
    mundo.dataset.ov = s.dataset.ov;
    mundo.dataset.paso = s.dataset.at;
    pintar(s.dataset.ov, +s.dataset.at);
    const c = encuadre(s);
    if (!ahora || c.x !== ahora.x || c.y !== ahora.y || c.k !== ahora.k || c.r !== ahora.r) volar(c);
  });
})();
