// Los dos cursores del tema «Viaje»: persona y agente se pasean por la slide y señalan lo mismo.
// El motor avisa con el evento «paso»; aquí solo se decide adónde va cada cursor en cada paso.
// Cada entrada: [x, y] de la punta del cursor «persona» y [x, y] de la del «agente», en la escena de 1920×1080.
const SITIOS = {
  'portada:0': [250, 690, 560, 690],
  'pregunta:0': [1500, 420, 1600, 540],
  'pregunta:1': [1360, 730, 1440, 830],
  'cambio:0': [1300, 330, 1400, 450],
  'cambio:1': [1180, 420, 1420, 420],
  'cambio:2': [760, 660, 1000, 660],
  'cifra:0': [1400, 420, 1500, 540],
  'cifra:1': [660, 420, 660, 880],
  'bucle:0': [300, 660, 520, 660],
  'bucle:1': [750, 660, 970, 660],
  'bucle:2': [1190, 660, 1410, 660],
  'bucle:3': [1250, 840, 1470, 840],
  'codigo:0': [560, 860, 780, 860],
  'codigo:1': [1200, 800, 1420, 800],
  'frase:0': [640, 900, 860, 900],
  'vivo:0': [1300, 250, 1520, 250],
  'vivo:1': [1340, 880, 1560, 880],
  'cierre:0': [900, 400, 1120, 400],
  'cierre:1': [1150, 620, 1370, 620],
};
const cursores = [...document.querySelectorAll('.cur')];
addEventListener('paso', () => {
  const s = document.querySelector('.s.on');
  if (!s) return;
  const p = SITIOS[s.dataset.ov + ':' + s.dataset.at] ?? SITIOS[s.dataset.ov + ':0'];
  if (!p) return;
  cursores.forEach((c, i) => {
    c.style.setProperty('--x', p[i * 2] + 'px');
    c.style.setProperty('--y', p[i * 2 + 1] + 'px');
  });
});
