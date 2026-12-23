#!/usr/bin/env node
// La orden de deck-content-factory. Todas reciben la carpeta de una charla: su repo, la plantilla o una
// copia en examples/ (local, fuera de git).
//
//   factory review <charla> [--wait] [--port N] [--no-open]
//                                                  el deck con el panel de review, abierto en el navegador
//                                                  (y la ronda, con --wait); si el puerto está ocupado, otro
//   factory sync <charla>                          el guion pasa al deck, con el sync de la charla
//   factory check <charla>                         falla si el deck y el guion no coinciden
//   factory steps <charla>                         las slides y los pasos que ve el review
//   factory new <carpeta> [--name "Nombre"] [--tema <tema>]
//                                                  una charla nueva desde template/; con --tema, con el
//                                                  aspecto de uno de los temas de temas/ (factory temas)
//   factory temas [--codigo]                       los temas que hay, con su idea en una línea; con --codigo,
//                                                  los que valen para enseñar código, y por qué
//
// Cada charla dice lo suyo en talk.json (todo opcional):
//   { "name": "…", "deck": "deck/index.html", "sync": "scripts/sync-deck.mjs",
//     "hashBase": 1, "jump": "hash", "reviewPort": 2031 }
// reviewPort es el puerto preferido. DECK_FACTORY_NO_OPEN=1 o CI no abren el navegador.

import { spawn } from 'node:child_process';
import { copyFileSync, cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadSteps } from '../lib/steps.mjs';

const HOME = join(dirname(fileURLToPath(import.meta.url)), '..');
const [cmd, target, ...rest] = process.argv.slice(2);

const fail = (msg) => { console.error('✗ ' + msg); process.exit(1); };
const usage = () => {
  console.error(readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').slice(1, 20).map((l) => l.replace(/^\/\/ ?/, '')).join('\n'));
  process.exit(2);
};
if (!cmd || (!target && cmd !== 'temas')) usage();

const talk = resolve(target ?? '.');
const config = () => (existsSync(join(talk, 'talk.json')) ? JSON.parse(readFileSync(join(talk, 'talk.json'), 'utf8')) : {});
// La señal que reciba factory (kill, Ctrl-C, un agente que corta la espera) pasa al hijo: si no, el
// servidor del review se queda vivo y con el puerto cogido.
const run = (args) => {
  const child = spawn(process.execPath, args, { stdio: 'inherit', cwd: talk });
  for (const sig of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(sig, () => child.kill(sig));
  child.on('exit', (code, signal) => process.exit(code ?? (signal ? 128 + ({ SIGINT: 2, SIGTERM: 15, SIGHUP: 1 }[signal] ?? 0) : 1)));
};

// Los temas de temas/: la misma charla de muestra, dibujada de cada manera (temas/README.md).
function temas() {
  const lista = join(HOME, 'temas', 'deck', 'temas.json');
  if (!existsSync(lista)) fail('Esta copia de deck-content-factory no trae los temas (temas/).');
  return JSON.parse(readFileSync(lista, 'utf8'));
}

// Deja una charla recién creada con el aspecto de un tema: su deck pasa a ser el del tema, con su
// CSS y su JS, las fuentes que usa y la página de ejemplo de la slide en vivo; y su guion, el de la
// charla de muestra, para que el deck y el guion cuenten lo mismo desde el primer momento. En temas/
// un tema vive en deck/<nombre>/ y lo común un nivel más arriba; en la charla todo queda en deck/.
function vestir(charla, tema) {
  const origen = join(HOME, 'temas', 'deck');
  const carpeta = tema === 'base' ? origen : join(origen, tema);
  const deck = join(charla, 'deck');
  const TEXTO = /\.(html|css|js|mjs)$/;
  const fuentes = new Set();
  // Del tema base solo es suyo index.html: lo demás de esa carpeta es lo común o son otros temas.
  const ficheros = readdirSync(carpeta, { withFileTypes: true }).filter((f) => f.isFile() && f.name !== 'tema.json' && (tema !== 'base' || f.name === 'index.html'));
  for (const { name: fichero } of ficheros) {
    if (!TEXTO.test(fichero)) { copyFileSync(join(carpeta, fichero), join(deck, fichero)); continue; }
    let texto = readFileSync(join(carpeta, fichero), 'utf8');
    if (tema !== 'base') texto = texto.replaceAll('../assets/', 'assets/').replaceAll('../motor.js', 'motor.js').replaceAll('../piezas.', 'piezas.').replaceAll('../vivo.html', 'vivo.html').replaceAll('../terminal.html', 'terminal.html');
    for (const [, fuente] of texto.matchAll(/assets\/([\w.-]+\.woff2)/g)) fuentes.add(fuente);
    writeFileSync(join(deck, fichero), texto);
  }
  mkdirSync(join(deck, 'assets'), { recursive: true });
  // Las fuentes de la plantilla que el tema no usa no se quedan.
  for (const f of readdirSync(join(deck, 'assets'))) if (f.endsWith('.woff2') && !fuentes.has(f)) rmSync(join(deck, 'assets', f));
  for (const fuente of fuentes) copyFileSync(join(origen, 'assets', fuente), join(deck, 'assets', fuente));
  copyFileSync(join(origen, 'assets', 'FUENTES.md'), join(deck, 'assets', 'FUENTES.md'));
  for (const comun of ['vivo.html', 'terminal.html', 'motor.js', 'piezas.js', 'piezas.css']) copyFileSync(join(origen, comun), join(deck, comun));
  copyFileSync(join(HOME, 'temas', 'guion-slides.md'), join(charla, 'guion-slides.md'));
}

switch (cmd) {
  case 'review':
    run([join(HOME, 'review', 'server.mjs'), talk, ...rest]);
    break;
  case 'sync':
  case 'check': {
    const sync = join(talk, config().sync ?? 'scripts/sync-deck.mjs');
    if (!existsSync(sync)) fail(`${talk} no tiene ${sync}. Dilo en talk.json con "sync".`);
    run([sync, ...(cmd === 'check' ? ['--check'] : []), ...rest]);
    break;
  }
  case 'steps': {
    const steps = loadSteps(readFileSync(join(talk, config().deck ?? 'deck/index.html'), 'utf8'));
    const slides = [];
    for (const s of steps) if (!slides.some(([ov]) => ov === s.ov)) slides.push([s.ov, s.title.split(' · ')[0]]);
    slides.forEach(([ov, title], i) => console.log(String(i + 1).padStart(3), ov.padEnd(18), title));
    console.log(`\n${slides.length} slides, ${steps.length} pasos.`);
    break;
  }
  case 'temas': {
    const codigo = process.argv.includes('--codigo');
    const lista = codigo ? temas().filter((t) => t.codigo.vale === 'bien') : temas();
    const ancho = Math.max(...lista.map((t) => t.nombre.length));
    for (const t of lista) console.log(`${t.nombre.padEnd(ancho)}  ${codigo ? t.codigo.por : t.idea}`);
    console.log(`\n${lista.length} temas${codigo ? ' que valen para enseñar código, de ' + temas().length : ''}. Para verlos: factory review ${join(HOME, 'temas')} y, en el navegador, /galeria.html`);
    break;
  }
  case 'new': {
    if (existsSync(talk)) fail(`${talk} ya existe.`);
    const tema = rest.includes('--tema') ? rest[rest.indexOf('--tema') + 1] : null;
    if (tema !== null && !temas().some((t) => t.nombre === tema)) fail(`No hay ningún tema «${tema ?? ''}». Los que hay: ${temas().map((t) => t.nombre).join(', ')}.`);
    cpSync(join(HOME, 'template'), talk, { recursive: true });
    const name = rest.includes('--name') ? rest[rest.indexOf('--name') + 1] : basename(talk);
    if (tema) vestir(talk, tema);
    writeFileSync(join(talk, 'talk.json'), JSON.stringify({ name, hashBase: 1, jump: 'hash', ...(tema ? { tema } : {}), ordenes: { version: 'node --version' } }, null, 2) + '\n');
    console.log(tema
      ? `✓ ${name} en ${talk}, con el tema «${tema}».\n  Trae la charla de muestra: nueve slides, una de cada tipo, para copiar la que haga falta.\n  Cambia el guion en guion-slides.md y las slides en deck/index.html, y luego:\n  factory sync ${target}\n  factory review ${target}`
      : `✓ ${name} en ${talk}.\n  Escribe el guion en guion-slides.md, el diseño en deck/index.html y luego:\n  factory sync ${target}\n  factory review ${target}`);
    break;
  }
  default:
    usage();
}
