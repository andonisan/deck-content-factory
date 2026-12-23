#!/usr/bin/env node
// Escribe deck/temas.json: la lista de temas que enseña deck/galeria.html. Un tema es deck/index.html
// (el base) o cualquier deck/<nombre>/index.html, y lleva al lado su tema.json: título, idea en una
// línea, de dónde viene, cuándo usarlo, si vale para enseñar código y sus fuentes.
//
//   node scripts/galeria.mjs          reescribe deck/temas.json
//   node scripts/galeria.mjs --check  sale con 1 si no está al día o si a un tema le falta su ficha
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const deck = fileURLToPath(new URL('../deck/', import.meta.url));
const CAMPOS = ['titulo', 'idea', 'origen', 'cuando', 'codigo', 'fuentes'];
const errores = [];
const carpetas = ['', ...readdirSync(deck, { withFileTypes: true }).filter((d) => d.isDirectory() && existsSync(`${deck}${d.name}/index.html`)).map((d) => d.name + '/').sort()];
const temas = carpetas.map((carpeta) => {
  const nombre = carpeta ? carpeta.slice(0, -1) : 'base';
  const ficha = `${deck}${carpeta}tema.json`;
  if (!existsSync(ficha)) { errores.push(`${nombre}: falta deck/${carpeta}tema.json`); return null; }
  const datos = JSON.parse(readFileSync(ficha, 'utf8'));
  for (const campo of CAMPOS) if (!datos[campo] || (campo === 'fuentes' && !Array.isArray(datos[campo]))) errores.push(`${nombre}: a su tema.json le falta «${campo}»`);
  if (datos.codigo && (!['bien', 'corto', 'no'].includes(datos.codigo.vale) || !datos.codigo.por)) errores.push(`${nombre}: «codigo» lleva «vale» (bien, corto o no) y «por»`);
  return { nombre, ruta: carpeta, ...datos };
}).filter(Boolean);

const texto = JSON.stringify(temas, null, 1) + '\n';
const destino = deck + 'temas.json';
if (process.argv.includes('--check') && (!existsSync(destino) || readFileSync(destino, 'utf8') !== texto)) errores.push('deck/temas.json no está al día: node scripts/galeria.mjs');
for (const error of errores) console.error('✗ ' + error);
if (errores.length) process.exit(1);
if (!process.argv.includes('--check')) writeFileSync(destino, texto);
console.log(`✓ ${temas.length} tema(s) en la galería.`);
