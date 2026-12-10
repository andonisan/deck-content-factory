#!/usr/bin/env node
// Todo lo que comprueba este repo, con una orden que vale igual en Windows, macOS y Linux:
// los tests, la plantilla, los temas con su galería y, si las hay, las charlas de examples/.
//
//   node scripts/check.mjs
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = fileURLToPath(new URL('..', import.meta.url));
const node = (...args) => {
  const r = spawnSync(process.execPath, args, { cwd: raiz, stdio: 'inherit' });
  if (r.status !== 0) process.exit(r.status ?? 1);
};
const tests = readdirSync(join(raiz, 'test')).filter((f) => f.endsWith('.test.mjs')).map((f) => join('test', f));
node('--test', ...tests);
node('bin/factory.mjs', 'check', 'template');
node('bin/factory.mjs', 'check', 'temas');
node('temas/scripts/galeria.mjs', '--check');
const ejemplos = join(raiz, 'examples');
if (existsSync(ejemplos))
  for (const d of readdirSync(ejemplos, { withFileTypes: true }))
    if (d.isDirectory() && existsSync(join(ejemplos, d.name, 'talk.json'))) node('bin/factory.mjs', 'check', join('examples', d.name));
