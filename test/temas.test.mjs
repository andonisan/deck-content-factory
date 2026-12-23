// `factory new --tema`: una charla nueva con cada tema tiene que quedar entera y al día.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const raiz = fileURLToPath(new URL('..', import.meta.url));
const factory = (...args) => spawnSync(process.execPath, [join(raiz, 'bin/factory.mjs'), ...args], { encoding: 'utf8' });
const temas = JSON.parse(readFileSync(join(raiz, 'temas/deck/temas.json'), 'utf8')).map((t) => t.nombre);

test('hay temas, y el base es uno de ellos', () => {
  assert.ok(temas.length > 1);
  assert.ok(temas.includes('base'));
});

for (const tema of temas) {
  test(`una charla nueva con el tema «${tema}» pasa su check y no depende de nada de fuera`, () => {
    const carpeta = mkdtempSync(join(tmpdir(), 'factory-tema-'));
    const charla = join(carpeta, 'charla');
    try {
      const nueva = factory('new', charla, '--name', 'Prueba', '--tema', tema);
      assert.equal(nueva.status, 0, nueva.stderr);
      const deck = join(charla, 'deck');
      for (const fichero of readdirSync(deck).filter((f) => /\.(html|css|js|mjs)$/.test(f))) {
        const texto = readFileSync(join(deck, fichero), 'utf8');
        // Nada apunta fuera de deck/: ni al nivel de arriba ni a la red.
        assert.doesNotMatch(texto, /["'(]\.\.\//, `${fichero} sigue apuntando a ../`);
        assert.doesNotMatch(texto.replaceAll('http://www.w3.org/', ''), /(?:src|href|url\()\s*=?\s*["']?https?:\/\//, `${fichero} carga algo de la red`);
        for (const [, fuente] of texto.matchAll(/assets\/([\w.-]+\.woff2)/g)) assert.ok(existsSync(join(deck, 'assets', fuente)), `falta la fuente ${fuente}`);
      }
      for (const fichero of ['index.html', 'motor.js', 'piezas.js', 'piezas.css', 'vivo.html']) assert.ok(existsSync(join(deck, fichero)), `falta deck/${fichero}`);
      assert.equal(JSON.parse(readFileSync(join(charla, 'talk.json'), 'utf8')).tema, tema);
      const check = factory('check', charla);
      assert.equal(check.status, 0, check.stdout + check.stderr);
    } finally {
      rmSync(carpeta, { recursive: true, force: true });
    }
  });
}

test('lo que ya se ha visto se apaga con su slide', () => {
  // Un `visibility:visible` en lo que lleva data-at gana al `hidden` de la slide y se queda pintado encima de las demás.
  for (const tema of temas) {
    const css = readFileSync(join(raiz, 'temas/deck', tema === 'base' ? '' : tema, 'index.html'), 'utf8');
    for (const [regla] of css.matchAll(/^[^\n{]*\[data-at\][^\n{]*\.visto\s*\{[^}]*visibility:\s*visible/gm)) assert.match(regla, /\.s\.on\s/, `${tema}: ${regla}`);
  }
});

test('un tema que no existe no crea nada y dice cuáles hay', () => {
  const carpeta = mkdtempSync(join(tmpdir(), 'factory-tema-'));
  try {
    const nueva = factory('new', join(carpeta, 'charla'), '--tema', 'no-existe');
    assert.equal(nueva.status, 1);
    assert.match(nueva.stderr, /Los que hay: base/);
    assert.ok(!existsSync(join(carpeta, 'charla')));
  } finally {
    rmSync(carpeta, { recursive: true, force: true });
  }
});

test('sin --tema, la charla nueva es la plantilla y trae las órdenes que pide la skill', () => {
  const carpeta = mkdtempSync(join(tmpdir(), 'factory-tema-'));
  try {
    assert.equal(factory('new', join(carpeta, 'charla')).status, 0);
    const ordenes = JSON.parse(readFileSync(join(carpeta, 'charla', 'package.json'), 'utf8')).scripts;
    for (const orden of ['review:wait', 'sync', 'check']) assert.ok(ordenes[orden], `falta la orden ${orden}`);
    // Ninguna orden usa sintaxis de una shell concreta: tienen que valer en cmd, en PowerShell y en bash.
    for (const [orden, texto] of Object.entries(ordenes)) assert.doesNotMatch(texto, /[$`|;&<>]|\bif\b|\bfor\b/, `la orden ${orden} depende de una shell`);
    assert.equal(factory('check', join(carpeta, 'charla')).status, 0);
  } finally {
    rmSync(carpeta, { recursive: true, force: true });
  }
});

test('un deck con fines de línea de Windows sigue al día con el guion, y el sync los respeta', () => {
  const carpeta = mkdtempSync(join(tmpdir(), 'factory-crlf-'));
  try {
    const charla = join(carpeta, 'charla');
    assert.equal(factory('new', charla).status, 0);
    for (const fichero of ['deck/index.html', 'guion-slides.md']) {
      const ruta = join(charla, fichero);
      writeFileSync(ruta, readFileSync(ruta, 'utf8').replace(/\r?\n/g, '\r\n'));
    }
    assert.equal(factory('check', charla).status, 0);
    // Un cambio en el guion se escribe en el deck sin mezclar fines de línea.
    const guion = join(charla, 'guion-slides.md');
    writeFileSync(guion, readFileSync(guion, 'utf8').replace(/\(1 min\)/, '(2 min)'));
    assert.equal(factory('sync', charla).status, 0);
    assert.doesNotMatch(readFileSync(join(charla, 'deck/index.html'), 'utf8'), /[^\r]\n/);
    assert.equal(factory('check', charla).status, 0);
  } finally {
    rmSync(carpeta, { recursive: true, force: true });
  }
});
