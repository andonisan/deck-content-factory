// Las órdenes de una charla se lanzan desde la slide igual en Windows, macOS y Linux, y solo las declaradas.
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { ordenDe } from '../lib/ordenes.mjs';

const HOME = fileURLToPath(new URL('..', import.meta.url));
const carpeta = mkdtempSync(join(tmpdir(), 'factory-ordenes-'));
const charla = join(carpeta, 'charla');
let servidor;
let origen;

before(async () => {
  assert.equal(spawnSync(process.execPath, [join(HOME, 'bin', 'factory.mjs'), 'new', charla]).status, 0);
  const talk = JSON.parse(readFileSync(join(charla, 'talk.json'), 'utf8'));
  talk.ordenes = {
    version: 'node --version',
    color: 'node -e "console.log(String.fromCharCode(27)+\'[32mverde\'+String.fromCharCode(27)+\'[0m\')"',
    falla: 'node -e "console.error(\'mal\');process.exit(3)"',
    lenta: { default: 'node -e "setTimeout(()=>{},60000)"', max: 1 },
    dos: 'node -e "console.log(String(1))" && node -e "console.log(String(2))"',
  };
  writeFileSync(join(charla, 'talk.json'), JSON.stringify(talk));
  servidor = spawn(process.execPath, [join(HOME, 'review', 'server.mjs'), charla, '--no-open', '--port', '0'], { stdio: ['ignore', 'ignore', 'pipe'] });
  origen = await new Promise((ok, ko) => {
    let visto = '';
    servidor.stderr.on('data', (d) => { visto += d; const m = visto.match(/review at (http:\/\/127\.0\.0\.1:\d+)/); if (m) ok(m[1]); });
    servidor.on('exit', () => ko(new Error('el servidor no arrancó: ' + visto)));
  });
});
after(() => { servidor?.kill(); rmSync(carpeta, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); });

// Lanza una orden como lo hace la página y devuelve lo que escribió y cómo acabó.
async function lanza(id, cabeceras = { origin: origen }) {
  const r = await fetch(`${origen}/_factory/orden/${id}`, { method: 'POST', headers: cabeceras });
  if (!r.ok) return { status: r.status };
  const lineas = (await r.text()).trim().split('\n').map((l) => JSON.parse(l));
  return { status: 200, salida: lineas.map((l) => l.dato ?? '').join(''), ...lineas.at(-1) };
}

test('una orden es un texto o un texto por sistema', () => {
  const config = { ordenes: { a: 'x', b: { default: 'sh', win32: 'cmd', max: 5, cwd: 'app' }, c: { darwin: 'solo mac' } } };
  assert.deepEqual(ordenDe(config, 'a', 'linux'), { id: 'a', texto: 'x', cwd: '.', max: 120 });
  assert.deepEqual(ordenDe(config, 'b', 'win32'), { id: 'b', texto: 'cmd', cwd: 'app', max: 5 });
  assert.equal(ordenDe(config, 'b', 'darwin').texto, 'sh');
  assert.equal(ordenDe(config, 'c', 'linux'), null);
  assert.equal(ordenDe(config, 'constructor', 'linux'), null);
  assert.equal(ordenDe({}, 'a', 'linux'), null);
});

test('la charla dice qué órdenes tiene', async () => {
  const ordenes = await (await fetch(`${origen}/_factory/ordenes`)).json();
  assert.deepEqual(ordenes.find((o) => o.id === 'version'), { id: 'version', texto: 'node --version' });
});

test('una orden declarada corre, da lo que escribe y deja su grabación', async () => {
  const r = await lanza('version');
  assert.equal(r.codigo, 0);
  assert.match(r.salida, /^v\d+\./);
  const grabada = JSON.parse(readFileSync(join(charla, 'deck', 'grabaciones', 'version.json'), 'utf8'));
  assert.equal(grabada.salida, r.salida);
});

test('los colores llegan, y dos órdenes encadenadas con && corren en la shell de cada sistema', async () => {
  assert.match((await lanza('color')).salida, /\x1b\[32mverde/);
  assert.deepEqual((await lanza('dos')).salida.trim().split(/\r?\n/), ['1', '2']);
});

test('una orden que falla da su código y no deja grabación', async () => {
  const r = await lanza('falla');
  assert.equal(r.codigo, 3);
  assert.match(r.salida, /mal/);
  assert.ok(!existsSync(join(charla, 'deck', 'grabaciones', 'falla.json')));
});

test('una orden que se pasa de su tiempo se corta', async () => {
  const r = await lanza('lenta');
  assert.equal(r.codigo, null);
  assert.equal(r.motivo, 'tiempo');
});

test('lo que talk.json no declara no corre, ni lo que pide otra página', async () => {
  assert.equal((await lanza('rm')).status, 404);
  assert.equal((await lanza('version', {})).status, 403);
  assert.equal((await lanza('version', { origin: 'http://otra.example' })).status, 403);
});

test('el servidor no atiende a otro nombre de máquina ni se cae con una ruta rota', async () => {
  const puerto = new URL(origen).port;
  const cruda = (ruta, host) => new Promise((ok, ko) => {
    import('node:http').then(({ request }) => request({ host: '127.0.0.1', port: puerto, path: ruta, headers: { host } }, (res) => { res.resume(); ok(res.statusCode); }).on('error', ko).end());
  });
  assert.equal(await cruda('/', 'otra.example:' + puerto), 403);
  assert.equal(await cruda('/%', '127.0.0.1:' + puerto), 400);
  assert.equal(await cruda('/', 'localhost:' + puerto), 200);
});
