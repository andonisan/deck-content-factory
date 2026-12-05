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
//   factory new <carpeta> [--name "Nombre"]        una charla nueva desde template/
//   factory protege <sitio> [--out <carpeta>] [--password-env VAR] [--cifra json,cast,md]
//                                                  cifra un sitio estático ya construido para publicarlo
//                                                  con contraseña; la lee de $DECK_PASSWORD (o de VAR)
//
// Cada charla dice lo suyo en talk.json (todo opcional):
//   { "name": "…", "deck": "deck/index.html", "sync": "scripts/sync-deck.mjs",
//     "hashBase": 1, "jump": "hash", "reviewPort": 2031 }
// reviewPort es el puerto preferido. DECK_FACTORY_NO_OPEN=1 o CI no abren el navegador.

import { spawn } from 'node:child_process';
import { cpSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadSteps } from '../lib/steps.mjs';
import { protege, CIFRADOS } from '../lib/protege.mjs';

const HOME = join(dirname(fileURLToPath(import.meta.url)), '..');
const [cmd, target, ...rest] = process.argv.slice(2);

const fail = (msg) => { console.error('✗ ' + msg); process.exit(1); };
const usage = () => {
  console.error(readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').slice(1, 19).map((l) => l.replace(/^\/\/ ?/, '')).join('\n'));
  process.exit(2);
};
if (!cmd || !target) usage();

const talk = resolve(target);
const config = () => (existsSync(join(talk, 'talk.json')) ? JSON.parse(readFileSync(join(talk, 'talk.json'), 'utf8')) : {});
// La señal que reciba factory (kill, Ctrl-C, un agente que corta la espera) pasa al hijo: si no, el
// servidor del review se queda vivo y con el puerto cogido.
const run = (args) => {
  const child = spawn(process.execPath, args, { stdio: 'inherit', cwd: talk });
  for (const sig of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(sig, () => child.kill(sig));
  child.on('exit', (code, signal) => process.exit(code ?? (signal ? 128 + ({ SIGINT: 2, SIGTERM: 15, SIGHUP: 1 }[signal] ?? 0) : 1)));
};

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
  case 'new': {
    if (existsSync(talk)) fail(`${talk} ya existe.`);
    cpSync(join(HOME, 'template'), talk, { recursive: true });
    const name = rest.includes('--name') ? rest[rest.indexOf('--name') + 1] : basename(talk);
    writeFileSync(join(talk, 'talk.json'), JSON.stringify({ name, hashBase: 1, jump: 'hash' }, null, 2) + '\n');
    console.log(`✓ ${name} en ${talk}.\n  Escribe el guion en guion-slides.md, el diseño en deck/index.html y luego:\n  factory sync ${target}\n  factory review ${target}`);
    break;
  }
  case 'protege': {
    // La contraseña solo se lee del entorno: nunca de un argumento (se vería en ps y en el historial).
    const opt = (n) => (rest.includes(n) ? rest[rest.indexOf(n) + 1] : undefined);
    const variable = opt('--password-env') ?? 'DECK_PASSWORD';
    const password = process.env[variable];
    if (!password) fail(`falta la contraseña: define ${variable} en el entorno (en GitHub Actions, como secret).`);
    const out = resolve(opt('--out') ?? target);
    const cifra = (opt('--cifra') ?? CIFRADOS.join(',')).split(',').map((e) => e.trim()).filter(Boolean);
    try {
      const r = await protege(talk, { password, out, cifrados: cifra });
      const resto = Object.entries(r.sinCifrar).map(([x, n]) => `${n} .${x}`).join(', ');
      console.log(`✓ ${out}: ${r.paginas} páginas y ${r.cifrados} ficheros (${cifra.map((e) => '.' + e).join(' ')}) cifrados.`);
      if (resto) console.log(`  Sin cifrar, tal cual: ${resto}.`);
    } catch (e) {
      fail(e.message);
    }
    break;
  }
  default:
    usage();
}
