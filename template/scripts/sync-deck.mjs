#!/usr/bin/env node
// Escribe en deck/index.html los pasos y los capítulos que dice guion-slides.md, para que el texto
// de la charla viva en un solo sitio. El diseño de cada slide sigue en deck/index.html.
//
//   node scripts/sync-deck.mjs          reescribe el bloque GUION del deck
//   node scripts/sync-deck.mjs --check  sale con 1 si el deck no está al día, sin escribir
//   node scripts/sync-deck.mjs deck/x/index.html   solo ese deck (también con --check)
//
// Cómo se lee el guion:
// - "## Título (N min)" es un capítulo. Los que no llevan minutos (apertura, reserva) no tienen
//   poste en la barandilla.
// - "### N. Título <!-- ov=nombre [hide] [corte30] -->" es una slide; ov es su data-ov en el deck.
// - Dentro de una slide, una línea solo en negrita abre el paso siguiente con ese nombre.
//   [clic] es una pista para quien habla, no un paso. El código y las tablas no pasan a las notas.
//
// Hay más de un deck: deck/index.html y cada deck/<nombre>/index.html. Todos se comprueban contra
// el guion y todos reciben el mismo bloque GUION.
//
// Falla, sin escribir, si una slide del guion no existe en el deck, si sobra una en el deck, o si
// sus pasos no coinciden con los de su diseño: una slide con data-at hasta N tiene N + 1 pasos.

import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const guionPath = root + 'guion-slides.md';
const check = process.argv.includes('--check');
const errores = [];

const guion = readFileSync(guionPath, 'utf8');

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const chapters = [];
const slides = [];
let ch = -1;
let slide = null;
let fence = false;
let cabecera = true;

for (const raw of guion.split('\n')) {
  const line = raw.trimEnd();
  if (line.startsWith('```')) { fence = !fence; continue; }
  if (fence) continue;

  const chap = line.match(/^## (.+?)(?: \((\d+) min\))?(?:\s*<!--\s*short=(.+?)\s*-->)?$/);
  if (chap) {
    cabecera = false; slide = null;
    ch = chapters.length;
    chapters.push({ long: chap[1].trim(), min: chap[2] ? +chap[2] : 0, short: chap[3] || chap[1].split(' · ')[0].trim() });
    continue;
  }
  const head = line.match(/^### [^ ]+\. (.+?)\s*(?:<!--\s*ov=(\S+)((?:\s+\w+)*)\s*-->)?$/);
  if (head) {
    if (!head[2]) { errores.push(`«${head[1]}» no dice qué slide del deck es: añade <!-- ov=… -->.`); continue; }
    slide = { title: head[1], ov: head[2], hide: /\bhide\b/.test(head[3] || ''), ch, steps: [{ name: head[1], paras: [] }] };
    slides.push(slide);
    continue;
  }
  if (cabecera || !slide || !line || line === '---' || line.startsWith('|')) continue;

  const paso = line.match(/^\*\*(.+)\*\*$/);
  if (paso) { slide.steps.push({ name: paso[1], paras: [] }); continue; }
  slide.steps[slide.steps.length - 1].paras.push(line);
}

// Un deck es deck/index.html o cualquier deck/<nombre>/index.html. Todos cuentan el mismo guion:
// cada uno tiene que tener las mismas slides y los mismos pasos.
// Se puede limitar a unos decks: node scripts/sync-deck.mjs deck/index.html
const todos = ['deck/index.html', ...readdirSync(root + 'deck', { withFileTypes: true })
  .filter((d) => d.isDirectory() && existsSync(`${root}deck/${d.name}/index.html`))
  .map((d) => `deck/${d.name}/index.html`)];
const pedidos = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const decks = pedidos.length ? todos.filter((d) => pedidos.includes(d)) : todos;
if (pedidos.length && decks.length !== pedidos.length) { console.error('✗ No existe: ' + pedidos.filter((p) => !todos.includes(p)).join(', ')); process.exit(1); }
const html = new Map(decks.map((d) => [d, readFileSync(root + d, 'utf8')]));

for (const [nombre, deck] of html) {
  // Lo que el diseño dice de cada slide.
  const diseno = new Map();
  for (const m of deck.matchAll(/<section class="s[^"]*" data-ov="([^"]+)"[^>]*>([\s\S]*?)<\/section>/g)) {
    const ats = [...m[2].matchAll(/data-at="(\d+)"/g)].map((a) => +a[1]);
    diseno.set(m[1], Math.max(0, ...ats) + 1);
  }
  for (const s of slides) {
    if (!diseno.has(s.ov)) { errores.push(`${nombre}: «${s.title}» (ov=${s.ov}) está en el guion y no en el deck.`); continue; }
    if (diseno.get(s.ov) !== s.steps.length) {
      errores.push(`${nombre}: «${s.title}» (ov=${s.ov}): el guion tiene ${s.steps.length} pasos y el diseño ${diseno.get(s.ov)}.`);
    }
  }
  const enGuion = new Set(slides.map((s) => s.ov));
  for (const ov of diseno.keys()) if (!enGuion.has(ov)) errores.push(`${nombre}: la slide ov=${ov} está en el deck y no en el guion.`);
  if (!/\/\*GUION:inicio[\s\S]*?\/\*GUION:fin\*\//.test(deck)) errores.push(`${nombre}: falta el bloque /*GUION:inicio*/ … /*GUION:fin*/.`);
}

if (errores.length) {
  console.error(errores.map((e) => '✗ ' + e).join('\n'));
  process.exit(1);
}

const nota = (t) => esc(t).replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\[clic\]/g, '<b>[clic]</b>');
const steps = slides.flatMap((s) => s.steps.map((st, at) => ({
  ov: s.ov, at, t: at ? `${s.title} · ${st.name}` : s.title,
  n: st.paras.map((p) => `<p>${nota(p)}</p>`).join(''),
  ch: chapters[s.ch]?.min ? s.ch : -1,
  ...(s.hide ? { hide: 1 } : {}),
})));

const bloque = '/*GUION:inicio — lo escribe scripts/sync-deck.mjs desde guion-slides.md. No editar a mano.*/\n'
  + `const CHAPTERS = ${JSON.stringify(chapters)};\n`
  + `const STEPS = ${JSON.stringify(steps).replace(/<\/script/g, '<\\/script')};\n`
  + '/*GUION:fin*/';
// Un checkout de Windows trae los ficheros con CRLF: el bloque se escribe con el fin de línea que ya tiene el deck.
const puesto = (deck) => deck.replace(/\/\*GUION:inicio[\s\S]*?\/\*GUION:fin\*\//, () => (deck.includes('\r\n') ? bloque.replace(/\n/g, '\r\n') : bloque));
const atrasados = [...html].filter(([, deck]) => puesto(deck) !== deck);

const minutos = chapters.reduce((t, c) => t + c.min, 0);
const cuenta = `${slides.length} slides, ${steps.length} pasos, ${minutos} minutos, ${decks.length} deck(s)`;
if (!atrasados.length) {
  console.log(`✓ Al día: ${cuenta}.`);
} else if (check) {
  console.error(`✗ No está al día con el guion: ${atrasados.map(([n]) => n).join(', ')}. Ejecuta: factory sync`);
  process.exit(1);
} else {
  for (const [nombre, deck] of atrasados) writeFileSync(root + nombre, puesto(deck));
  console.log(`✓ Actualizado: ${cuenta}.`);
}
