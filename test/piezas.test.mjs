// Las piezas para enseñar código: que todos los temas las carguen, que sus clics cuenten y que se lean.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const raiz = fileURLToPath(new URL('..', import.meta.url));
const factory = (...args) => spawnSync(process.execPath, [join(raiz, 'bin/factory.mjs'), ...args], { encoding: 'utf8' });
const deck = (...ruta) => readFileSync(join(raiz, 'temas/deck', ...ruta), 'utf8');
const temas = JSON.parse(deck('temas.json'));

test('todos los temas cargan las piezas: el CSS antes del suyo y el JS antes del motor', () => {
  for (const { nombre, ruta } of temas) {
    const html = deck(ruta, 'index.html');
    const js = html.indexOf('piezas.js"');
    assert.match(html.match(/<style>|<link rel="stylesheet"[^>]*>/)[0], /piezas\.css/, `${nombre}: piezas.css va antes que su CSS`);
    // El tema base lleva el motor dentro, en el mismo <script> que el guion.
    const motor = ruta ? html.indexOf('motor.js"') : html.indexOf('/*GUION:inicio');
    assert.ok(js > 0 && js < motor, `${nombre}: piezas.js va antes del motor`);
  }
});

test('los clics de una pieza cuentan en el check como los demás', () => {
  const carpeta = mkdtempSync(join(tmpdir(), 'factory-piezas-'));
  try {
    const charla = join(carpeta, 'charla');
    assert.equal(factory('new', charla, '--tema', 'base').status, 0);
    const ruta = join(charla, 'deck/index.html'), antes = readFileSync(ruta, 'utf8');
    // La slide «codigo» tiene un clic en el guion: con una pieza de un clic cuadra; con una de dos, no.
    const con = (clics) => antes.replace(/(data-ov="codigo">)[\s\S]*?(<\/section>)/, (_, a, b) => `${a}<div class="pz-terminal"><script type="text/plain">$ node --test</script>${clics.map((n) => `<script type="text/plain" data-at="${n}" data-sigue>✔ va</script>`).join('')}</div>${b}`);
    writeFileSync(ruta, con([1]));
    const bien = factory('check', charla);
    assert.equal(bien.status, 0, bien.stdout + bien.stderr);
    writeFileSync(ruta, con([1, 2]));
    assert.notEqual(factory('check', charla).status, 0);
  } finally {
    rmSync(carpeta, { recursive: true, force: true });
  }
});

test('los colores de las piezas se leen sobre su panel', () => {
  const color = Object.fromEntries([...deck('piezas.css').matchAll(/--pz-(\w+):#([0-9a-f]{6})/g)].map(([, n, hex]) => [n, hex]));
  const luz = (hex) => hex.match(/../g).map((c) => parseInt(c, 16) / 255).map((c) => (c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4)).reduce((s, c, i) => s + c * [.2126, .7152, .0722][i], 0);
  assert.ok(Object.keys(color).length > 8);
  for (const [nombre, hex] of Object.entries(color)) {
    if (nombre === 'fondo') continue;
    const contraste = (luz(hex) + .05) / (luz(color.fondo) + .05);
    assert.ok(contraste >= 4.5, `--pz-${nombre}: contraste ${contraste.toFixed(1)}`);
  }
});

test('factory temas --codigo enseña solo los que valen, con su porqué', () => {
  const { stdout, status } = factory('temas', '--codigo');
  assert.equal(status, 0);
  for (const t of temas) assert.equal(stdout.includes(t.codigo.por), t.codigo.vale === 'bien', t.nombre);
});
