#!/usr/bin/env node
// Lanza la orden `factory` de deck-content-factory para esta charla, igual en Windows, macOS y Linux:
// las órdenes de package.json pasan por aquí en vez de escribir la ruta con sintaxis de una shell.
// Busca deck-content-factory en DECK_FACTORY y, si no, al lado de la charla.
//
//   node scripts/factory.mjs review . --wait
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const charla = fileURLToPath(new URL('..', import.meta.url));
const factory = join(resolve(charla, process.env.DECK_FACTORY ?? '../deck-content-factory'), 'bin', 'factory.mjs');
if (!existsSync(factory)) {
  console.error(`✗ No encuentro deck-content-factory en ${factory}.\n  Clónalo al lado de la charla o di dónde está con la variable DECK_FACTORY.`);
  process.exit(1);
}
const hijo = spawn(process.execPath, [factory, ...process.argv.slice(2)], { stdio: 'inherit', cwd: charla });
// La señal que llegue aquí pasa al hijo: si no, el servidor del review se queda vivo con el puerto cogido.
for (const senal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(senal, () => hijo.kill(senal));
hijo.on('exit', (codigo, senal) => process.exit(codigo ?? (senal ? 1 : 0)));
