// La cámara del tema «anillos». El motor decide qué slide y qué paso se ven y avisa con «paso»; aquí se
// lleva el viewBox del dibujo al encuadre de ese paso y se le dice al dibujo dónde está (data-ov y data-at),
// para que el CSS encienda los anillos que tocan. Va antes que motor.js, para oír su primer aviso.
(() => {
  const mundo = document.getElementById('mundo');
  const quieto = matchMedia('(prefers-reduced-motion: reduce)');

  // data-cam="x,y,ancho;x,y,ancho;…": el punto del dibujo que va al centro de la pantalla y cuánto
  // dibujo cabe a lo ancho, uno por paso. Si hay menos encuadres que pasos, se queda en el último.
  const encuadre = (s, at) => {
    const lista = s.dataset.cam.split(';');
    const [x, y, w] = lista[Math.min(at, lista.length - 1)].split(',').map(Number);
    return { x, y, w };
  };
  const poner = (c) => {
    const h = c.w * 9 / 16;
    mundo.setAttribute('viewBox', [c.x - c.w / 2, c.y - h / 2, c.w, h].map((n) => n.toFixed(2)).join(' '));
  };

  // Al abrir el deck (o recargar) en un paso cualquiera no hay vuelo que esperar: ese primer encuadre sale
  // ya dibujado, sin la coreografía de anillos que se trazan y textos que llegan después de la cámara.
  const escena = document.getElementById('escena');
  const deGolpe = () => {
    escena.classList.add('de-golpe');
    void escena.offsetWidth;
    requestAnimationFrame(() => requestAnimationFrame(() => escena.classList.remove('de-golpe')));
  };

  let ahora = null;
  let vuelo = 0;
  function volar(hasta) {
    cancelAnimationFrame(vuelo);
    if (!ahora || quieto.matches) { ahora = hasta; poner(hasta); return; }
    const desde = ahora, t0 = performance.now(), dura = 1300;
    const suave = (t) => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
    const paso = (t) => {
      const u = Math.min(1, (t - t0) / dura), e = suave(u);
      // el ancho se mezcla en logaritmo: acercarse y alejarse se sienten igual de rápidos
      ahora = {
        x: desde.x + (hasta.x - desde.x) * e,
        y: desde.y + (hasta.y - desde.y) * e,
        w: Math.exp(Math.log(desde.w) + (Math.log(hasta.w) - Math.log(desde.w)) * e),
      };
      poner(ahora);
      if (u < 1) vuelo = requestAnimationFrame(paso);
    };
    vuelo = requestAnimationFrame(paso);
  }

  addEventListener('paso', () => {
    const s = document.querySelector('.s.on');
    if (!s) return;
    const at = +s.dataset.at || 0;
    mundo.dataset.ov = s.dataset.ov;
    mundo.dataset.at = at;
    if (!ahora) deGolpe();
    volar(encuadre(s, at));
  });
})();
