// Las órdenes que una charla deja lanzar desde una slide, y cómo se lanzan igual en Windows, macOS y Linux.
//
// Se declaran en talk.json. La página solo manda el nombre: lo que se ejecuta lo dice el fichero.
//
//   "ordenes": {
//     "version": "node --version",
//     "tests":   { "default": "npm test", "win32": "npm.cmd test", "cwd": "../app", "max": 60 }
//   }
//
// Una orden es un texto, o un objeto con el texto por sistema (win32, darwin, linux) y «default» para
// el resto, la carpeta donde corre («cwd», relativa a la charla) y los segundos que puede durar («max»,
// 120 si no se dice). Corre en la shell del sistema (cmd en Windows, sh en los demás) sin terminal
// de verdad: sirve para lo que escribe y termina, no para lo que pregunta o pinta la pantalla entera.

import { spawn, spawnSync } from 'node:child_process';
import { resolve } from 'node:path';

export function ordenDe(config, id, platform = process.platform) {
  const dicha = Object.hasOwn(config.ordenes ?? {}, id) ? config.ordenes[id] : null;
  if (dicha == null) return null;
  const o = typeof dicha === 'string' ? { default: dicha } : dicha;
  const texto = o[platform] ?? o.default;
  if (typeof texto !== 'string' || !texto.trim()) return null;
  return { id, texto, cwd: o.cwd ?? '.', max: Number(o.max) > 0 ? Number(o.max) : 120 };
}

// Lanza la orden y va dando lo que escribe. Devuelve cómo pararla; «fin» recibe el código de salida
// (null si se paró o se pasó de tiempo) y el motivo si no terminó sola.
export function correr(orden, charla, { dato, fin }) {
  const windows = process.platform === 'win32';
  const hijo = spawn(orden.texto, {
    cwd: resolve(charla, orden.cwd),
    shell: true,
    // En POSIX la orden lleva su propio grupo, para poder parar también lo que ella lance.
    detached: !windows,
    windowsHide: true,
    stdio: ['ignore', 'pipe', 'pipe'],
    // Sin terminal, casi todo calla los colores: se le piden, que la página los sabe pintar.
    env: { ...process.env, FORCE_COLOR: '1', CLICOLOR_FORCE: '1', PYTHONIOENCODING: 'utf-8', PYTHONUNBUFFERED: '1' },
  });
  let motivo = null;
  let acabada = false;
  const parar = (por = 'parada') => {
    if (acabada) return;
    motivo = por;
    try {
      if (windows) spawnSync('taskkill', ['/pid', String(hijo.pid), '/T', '/F'], { windowsHide: true });
      else process.kill(-hijo.pid, 'SIGTERM');
    } catch { hijo.kill(); }
  };
  const reloj = setTimeout(() => parar('tiempo'), orden.max * 1000);
  hijo.stdout.on('data', (d) => dato(d.toString('utf8')));
  hijo.stderr.on('data', (d) => dato(d.toString('utf8')));
  const cerrar = (codigo, por) => {
    if (acabada) return;
    acabada = true;
    clearTimeout(reloj);
    fin(motivo ? null : codigo, motivo ?? por ?? null);
  };
  hijo.on('error', (e) => { dato(String(e.message) + '\n'); cerrar(null, 'error'); });
  hijo.on('close', (codigo) => cerrar(codigo));
  return parar;
}
