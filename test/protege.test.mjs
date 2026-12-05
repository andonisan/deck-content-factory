// Los tests de factory protege: node --test test/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cifra, derivaClave, descifra, inyecta, leePagina, MAGIA, MARCA, protege } from '../lib/protege.mjs';

const BIN = fileURLToPath(new URL('../bin/factory.mjs', import.meta.url));
const MARCADOR = 'MARCADOR-SECRETO-7f3a';
const PASSWORD = 'una contraseña de prueba';

const todos = (dir) => readdirSync(dir, { recursive: true, withFileTypes: true })
  .filter((e) => e.isFile()).map((e) => join(e.parentPath, e.name));

// Un sitio de prueba con el marcador en cada tipo que se cifra, y un CSS y un PNG que no.
function sitio() {
  const raiz = mkdtempSync(join(tmpdir(), 'protege-'));
  const dist = join(raiz, 'dist');
  mkdirSync(join(dist, 'deck', 'grabaciones'), { recursive: true });
  writeFileSync(join(dist, 'index.html'), `<!doctype html><html lang="es"><head><meta charset="utf-8"><title>${MARCADOR} título</title></head><body><h1>${MARCADOR} ñandú</h1></body></html>`);
  writeFileSync(join(dist, 'deck', 'index.html'), `<!DOCTYPE html><html><head></head><body>${MARCADOR}<script>fetch('talk.json')</script></body></html>`);
  writeFileSync(join(dist, 'deck', 'sin-head.htm'), `<p>${MARCADOR}</p>`);
  writeFileSync(join(dist, 'talk.json'), JSON.stringify({ name: MARCADOR }));
  writeFileSync(join(dist, 'deck', 'grabaciones', 'demo.cast'), `{"version":2}\n[0.1,"o","${MARCADOR}"]\n`);
  writeFileSync(join(dist, 'guion.MD'), `# ${MARCADOR}\n`);
  writeFileSync(join(dist, 'estilo.css'), 'body{color:red}');
  writeFileSync(join(dist, 'logo.png'), Buffer.from([0x89, 0x50, 0x4e, 0x47]));
  return { raiz, dist };
}

test('cifra y descifra con la misma contraseña; con otra, falla', async () => {
  const sal = crypto.getRandomValues(new Uint8Array(16));
  const clave = await derivaClave(PASSWORD, sal);
  const texto = new TextEncoder().encode(`hola ${MARCADOR} ñ`);
  const c = await cifra(clave, texto);
  assert.notDeepEqual(c.subarray(12), texto);
  assert.deepEqual(await descifra(await derivaClave(PASSWORD, sal), c), texto);
  await assert.rejects(descifra(await derivaClave('otra', sal), c));
  // Dos cifrados del mismo texto no se parecen: cada uno lleva su IV.
  assert.notDeepEqual(await cifra(clave, texto), c);
});

test('el cargador va después del doctype y del <head>', () => {
  assert.equal(inyecta('<!doctype html><html><head><title>x</title>', 'S'), '<!doctype html><html><head>S<title>x</title>');
  assert.equal(inyecta('<!DOCTYPE html><HTML lang=es><body>', 'S'), '<!DOCTYPE html><HTML lang=es>S<body>');
  assert.equal(inyecta('<p>x</p>', 'S'), 'S<p>x</p>');
});

test('protege cifra cada HTML y los .json, .cast y .md, y no deja el marcador en ningún sitio', async () => {
  const { raiz, dist } = sitio();
  const out = join(raiz, 'publica');
  try {
    const r = await protege(dist, { password: PASSWORD, out });
    assert.deepEqual({ paginas: r.paginas, cifrados: r.cifrados, copiados: r.copiados }, { paginas: 3, cifrados: 3, copiados: 2 });

    // Ni un byte del marcador en la salida, ni en texto ni en base64.
    const b64 = Buffer.from(MARCADOR).toString('base64').slice(0, 12);
    for (const f of todos(out)) {
      const bytes = readFileSync(f);
      assert.ok(!bytes.includes(MARCADOR), `${f} lleva el marcador`);
      assert.ok(!bytes.includes(b64), `${f} lleva el marcador en base64`);
    }

    // Cada HTML es una página de desbloqueo con la misma sal, y se descifra al original más el cargador.
    const htmls = todos(out).filter((f) => /\.html?$/i.test(f));
    assert.equal(htmls.length, 3);
    const sales = new Set();
    let clave;
    for (const f of htmls) {
      const html = readFileSync(f, 'utf8');
      assert.ok(html.includes(MARCA));
      assert.match(html, /<title>Protegido<\/title>/);
      const p = leePagina(html);
      sales.add(Buffer.from(p.sal).toString('hex'));
      clave ??= await derivaClave(PASSWORD, p.sal, p.iteraciones);
      const claro = new TextDecoder().decode(await descifra(clave, p.datos));
      const original = readFileSync(join(dist, relative(out, f)), 'utf8');
      assert.ok(claro.includes('window.deckFetch='));
      assert.equal(claro.replace(/<script>\(\(\)=>\{const M=[\s\S]*?<\/script>/, ''), original);
      await assert.rejects(descifra(await derivaClave('mala', p.sal, p.iteraciones), p.datos));
    }
    assert.equal(sales.size, 1, 'todas las páginas comparten la sal');

    // Los ficheros cifrados empiezan por la marca y se descifran con la misma clave.
    for (const rel of ['talk.json', join('deck', 'grabaciones', 'demo.cast'), 'guion.MD']) {
      const bytes = new Uint8Array(readFileSync(join(out, rel)));
      assert.equal(Buffer.from(bytes.subarray(0, 4)).toString(), MAGIA);
      assert.deepEqual(Buffer.from(await descifra(clave, bytes.subarray(4))), readFileSync(join(dist, rel)));
    }
    // Lo demás, tal cual.
    assert.deepEqual(readFileSync(join(out, 'estilo.css')), readFileSync(join(dist, 'estilo.css')));
    assert.deepEqual(readFileSync(join(out, 'logo.png')), readFileSync(join(dist, 'logo.png')));

    // Se puede rehacer sobre la misma salida (es nuestra), y no sobre una carpeta ajena con cosas.
    await protege(dist, { password: PASSWORD, out });
    const ajena = join(raiz, 'ajena');
    mkdirSync(ajena); writeFileSync(join(ajena, 'x.txt'), 'x');
    await assert.rejects(protege(dist, { password: PASSWORD, out: ajena }), /no está vacía/);
  } finally { rmSync(raiz, { recursive: true, force: true }); }
});

test('en el sitio: cambia dist y no cifra dos veces', async () => {
  const { raiz, dist } = sitio();
  try {
    await protege(dist, { password: PASSWORD });
    for (const f of todos(dist)) assert.ok(!readFileSync(f).includes(MARCADOR), f);
    await assert.rejects(protege(dist, { password: PASSWORD }), /ya está protegida/);
    assert.ok(!readdirSync(raiz).some((n) => n.includes('.protege-')), 'no quedan carpetas temporales');
  } finally { rmSync(raiz, { recursive: true, force: true }); }
});

test('la orden lee la contraseña del entorno y falla sin ella', () => {
  const { raiz, dist } = sitio();
  try {
    const env = { ...process.env };
    delete env.DECK_PASSWORD; delete env.OTRA;
    const sin = spawnSync(process.execPath, [BIN, 'protege', dist, '--out', join(raiz, 'o')], { env, encoding: 'utf8' });
    assert.equal(sin.status, 1);
    assert.match(sin.stderr, /falta la contraseña: define DECK_PASSWORD/);
    assert.ok(!existsSync(join(raiz, 'o')));

    const con = spawnSync(process.execPath, [BIN, 'protege', dist, '--out', join(raiz, 'o'), '--password-env', 'OTRA'],
      { env: { ...env, OTRA: PASSWORD }, encoding: 'utf8' });
    assert.equal(con.status, 0, con.stderr);
    assert.match(con.stdout, /3 páginas y 3 ficheros/);
    assert.ok(!con.stdout.includes(PASSWORD) && !con.stderr.includes(PASSWORD));
    for (const f of todos(join(raiz, 'o'))) assert.ok(!readFileSync(f).includes(PASSWORD), `${f} lleva la contraseña`);
  } finally { rmSync(raiz, { recursive: true, force: true }); }
});

test('los scripts de la página de desbloqueo y del cargador son JavaScript válido', async () => {
  const { raiz, dist } = sitio();
  try {
    await protege(dist, { password: PASSWORD });
    const html = readFileSync(join(dist, 'index.html'), 'utf8');
    const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
    const p = leePagina(html);
    const claro = new TextDecoder().decode(await descifra(await derivaClave(PASSWORD, p.sal, p.iteraciones), p.datos));
    scripts.push(claro.match(/<script>(\(\(\)=>\{const M=[\s\S]*?)<\/script>/)[1]);
    assert.equal(scripts.length, 2);
    for (const s of scripts) assert.doesNotThrow(() => new Function(s));
  } finally { rmSync(raiz, { recursive: true, force: true }); }
});
