// El motor de los decks de deck/<nombre>/: pasos, teclado, notas, demos con su plan B y el mando.
// Es el mismo código que lleva dentro deck/index.html. Cada deck pone sus slides, su CSS y su
// escena; el motor solo decide qué slide y qué paso se ven, y avisa con el evento «paso».
//
// Contrato con el deck:
// - <div id="escena"> de 1920×1080 con las <section class="s" data-ov="…"> dentro, y <aside id="notas">.
// - El bloque GUION (CHAPTERS y STEPS) en un <script> anterior: lo escribe scripts/sync-deck.mjs.
// - La slide visible lleva la clase «on» y data-at con su paso; lo ya revelado, la clase «visto».
// - <body> lleva data-ov y data-ch del paso actual. Tras cada cambio se lanza el evento «paso».
// - Sin barra de progreso: quien mira no sabe cuánto queda. Si el deck tiene [data-hud="slide"] y
//   [data-hud="tiempo"], el motor escribe ahí el número de la slide actual y los minutos transcurridos.
//   El reloj arranca al salir de la portada; la tecla 0 lo pone a cero.
// - Un .marco con data-src es una demo: iframe si responde, su .planb si no. Igual que en el base.

// Dónde viven las demos. Se cambian en la URL: ?terminal=…&app=…&trazas=…
const q = new URLSearchParams(location.search);
const DEMO = {
  terminal: q.get('terminal') ?? 'http://127.0.0.1:2028',
  app: q.get('app') ?? 'http://127.0.0.1:2029',
  trazas: q.get('trazas') ?? 'http://127.0.0.1:2030',
};

const escena = document.getElementById('escena');
const baranda = document.getElementById('baranda'); // opcional: cada deck pinta su progreso como quiera
const notas = document.getElementById('notas');
const slides = new Map([...document.querySelectorAll('.s')].map((s) => [s.dataset.ov, s]));

// Sin guion sincronizado, los pasos salen del propio diseño.
const pasos = STEPS.length ? STEPS : [...slides].flatMap(([ov, s]) => {
  const max = Math.max(0, ...[...s.querySelectorAll('[data-at]')].map((e) => +e.dataset.at));
  return Array.from({ length: max + 1 }, (_, at) => ({ ov, at, t: ov, n: '', ch: -1 }));
});

const fin = Math.max(1, pasos.reduce((u, p, i) => (p.ch >= 0 ? i : u), 0));
if (baranda) CHAPTERS.forEach((c, i) => {
  const primero = pasos.findIndex((p) => p.ch === i);
  if (primero < 0 || !c.min) return;
  const poste = document.createElement('div');
  poste.className = 'poste';
  poste.dataset.ch = i;
  poste.style.left = (primero / fin) * 100 + '%';
  poste.innerHTML = '<span>' + (c.short || c.long) + '</span>';
  baranda.appendChild(poste);
});

// El contador: número de slide (no de paso, y sin total) y minutos desde que se salió de la portada.
const hudSlide = document.querySelector('[data-hud="slide"]');
const hudTiempo = document.querySelector('[data-hud="tiempo"]');
const numeroDe = new Map([...new Set(pasos.map((p) => p.ov))].map((ov, i) => [ov, i + 1]));
let inicio = 0;
function reloj() {
  if (!hudTiempo) return;
  const seg = inicio ? Math.floor((Date.now() - inicio) / 1000) : 0;
  // Solo minutos: los segundos distraen a quien habla y no le dicen nada.
  hudTiempo.textContent = Math.floor(seg / 60) + ' min';
}
setInterval(reloj, 1000);

let actual = 0;
function ir(n) {
  actual = Math.max(0, Math.min(pasos.length - 1, n));
  const paso = pasos[actual];
  for (const [ov, s] of slides) s.classList.toggle('on', ov === paso.ov);
  const s = slides.get(paso.ov);
  for (const e of s.querySelectorAll('[data-at]')) e.classList.toggle('visto', +e.dataset.at <= paso.at);
  s.dataset.at = paso.at;
  if (actual > 0 && !inicio) inicio = Date.now();
  if (hudSlide) hudSlide.textContent = String(numeroDe.get(paso.ov)).padStart(2, '0');
  reloj();
  document.body.dataset.ov = paso.ov;
  document.body.dataset.ch = paso.ch;
  if (baranda) {
    baranda.classList.toggle('oscura', s.classList.contains('oscura'));
    baranda.classList.toggle('fuera', !!paso.hide || paso.ch < 0);
    baranda.querySelector('.hecho').style.width = Math.min(100, (actual / fin) * 100) + '%';
    for (const p of baranda.querySelectorAll('.poste')) p.classList.toggle('actual', +p.dataset.ch === paso.ch);
  }
  for (const m of s.querySelectorAll('.marco')) montar(m);
  for (const m of document.querySelectorAll('.marco.max')) if (!s.contains(m)) m.classList.remove('max');
  notas.innerHTML = '<h4>' + (actual + 1) + ' / ' + pasos.length + ' · ' + paso.t + '</h4>' + (paso.n || '');
  history.replaceState(null, '', '#s' + (actual + 1));
  // Cada deck mueve su escena con este aviso.
  dispatchEvent(new CustomEvent('paso'));
}
// Un marco carga su iframe la primera vez que su slide sale, y solo si lo de detrás responde.
// Si no responde se queda con su plan B, y lo vuelve a intentar cada vez que se entra en la slide.
async function montar(m) {
  if (m.querySelector('iframe') || m.dataset.probando) return;
  const src = m.dataset.src.replace(/\{(\w+)\}/g, (_, k) => DEMO[k]);
  const estado = m.querySelector('.estado');
  m.dataset.probando = 1;
  let vivo = false;
  try {
    const terminal = src.startsWith(DEMO.terminal);
    const r = await fetch(terminal ? DEMO.terminal + '/salud' : src, { mode: terminal ? 'cors' : 'no-cors', signal: AbortSignal.timeout(1500) });
    vivo = terminal ? r.ok : true;
  } catch { /* no responde */ }
  delete m.dataset.probando;
  m.classList.toggle('caido', !vivo);
  if (estado) estado.textContent = vivo ? '' : 'plan B · ' + new URL(src, location.href).host + ' no responde';
  if (!vivo) return;
  const f = document.createElement('iframe');
  f.src = src;
  f.title = m.classList.contains('app') ? 'Aplicación' : 'Terminal';
  m.insertBefore(f, m.firstChild);
}
addEventListener('click', (e) => {
  const boton = e.target.closest('.marco button');
  if (!boton) return;
  const m = boton.closest('.marco');
  if (boton.dataset.max !== undefined) { m.classList.toggle('max'); return; }
  const f = m.querySelector('iframe');
  if (f && boton.dataset.orden) { f.contentWindow.postMessage({ t: 'orden', texto: boton.dataset.orden }, DEMO.terminal); f.focus(); }
});
// La terminal devuelve AvPág y RePág para que el mando siga pasando slides con el foco dentro.
addEventListener('message', (e) => { if (e.origin === DEMO.terminal && e.data?.t === 'deck') { ir(actual + e.data.ir); focus(); } });

function encajar() {
  const k = Math.min(innerWidth / 1920, innerHeight / 1080);
  escena.style.transform = 'scale(' + k + ') translate(-50%,-50%)';
}
addEventListener('resize', encajar);
addEventListener('keydown', (e) => {
  if (['ArrowRight', ' ', 'PageDown', 'Enter'].includes(e.key)) { e.preventDefault(); ir(actual + 1); }
  else if (['ArrowLeft', 'PageUp', 'Backspace'].includes(e.key)) { e.preventDefault(); ir(actual - 1); }
  else if (e.key === '0') { inicio = 0; reloj(); }
  else if (e.key === 'Home') ir(0);
  else if (e.key === 'End') ir(pasos.length - 1);
  else if (e.key === 'n' || e.key === 'N') notas.classList.toggle('on');
  else if (e.key === 'm' || e.key === 'M') document.querySelector('.s.on .marco')?.classList.toggle('max');
  else if (e.key === 'Escape') document.querySelector('.marco.max')?.classList.remove('max');
  else if (e.key === 'f' || e.key === 'F') document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
});
addEventListener('click', (e) => { if (!notas.contains(e.target) && !e.target.closest('.marco, button, a, [data-sin-clic]')) ir(actual + (e.clientX < innerWidth / 4 ? -1 : 1)); });
addEventListener('hashchange', () => { const m = location.hash.match(/^#s(\d+)$/); if (m && +m[1] - 1 !== actual) ir(+m[1] - 1); });
encajar();
ir((+(location.hash.match(/^#s(\d+)$/) || [])[1] || 1) - 1);
