// El deck de una charla en modo review: http://127.0.0.1:<port>/?review
//
//   node review/server.mjs <charla> [--wait] [--port N] [--no-open]
//
// El puerto de --port (o reviewPort en talk.json, 2031 si no hay) es el preferido: si está ocupado,
// prueba los 20 siguientes y, si no, el que dé el sistema. Al arrancar abre el navegador en
// http://127.0.0.1:<puerto>/?review, como Plannotator; no lo abre con --no-open, con
// DECK_FACTORY_NO_OPEN=1 ni con CI. La URL de verdad sale siempre por stderr.
//
// Sirve <charla>/deck tal cual y le inyecta review/client.js al servir la página. El deck no tiene
// que cargar nada ni saber que existe el review: le basta con cumplir el contrato del README
// (const STEPS en el HTML, [data-ov] por slide y #s<n> en la URL).
//
// - GET  /_factory/client.js   el panel
// - GET  /_factory/talk.json   la charla: nombre, base del hash, cómo saltar y los pasos del deck
// - GET  /_factory/claude.json la evaluación de referencia, <charla>/review/claude.json
// - GET  /_factory/notes       las notas guardadas ({} si no hay)
// - PUT  /_factory/notes       las reemplaza; solo desde la propia página
// - GET  /_factory/status      si alguien espera una ronda y cuándo se envió la última
// - POST /_factory/send        cierra la ronda (solo con --wait)
// - GET  /_factory/ordenes     las órdenes que la charla declara en talk.json (nombre y texto)
// - POST /_factory/orden/<id>  lanza una de ellas y va dando lo que escribe; solo desde la propia página
//
// Con --wait funciona como Plannotator: quien lo lanza (una persona o un agente) se queda esperando.
// Al pulsar «Send to Claude», la ronda se guarda en <charla>/review/rounds/<fecha>.json, sale como una
// línea JSON por stdout y el servidor termina. En la ronda van, de una vez, todas las slides tocadas
// desde la anterior:
//   { num, ov, title, vote, score, comment, marks: [{ action, text, with?, where, step }], reference }
// con action = strike | replace | add | comment, y un comentario para toda la charla en «overall».
//
// Solo escucha en 127.0.0.1.

import { createServer } from 'node:http';
import { readFile, writeFile, rename, readdir, mkdir } from 'node:fs/promises';
import { existsSync, readFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { join, normalize, extname, dirname, resolve, basename, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadSteps } from '../lib/steps.mjs';
import { ordenDe, correr } from '../lib/ordenes.mjs';

const args = process.argv.slice(2);
const talkArg = args.find((a) => !a.startsWith('--') && !['--port', '--deck'].includes(args[args.indexOf(a) - 1]));
if (!talkArg) { console.error('Uso: node review/server.mjs <charla> [--wait] [--port N] [--no-open] [--deck deck/<nombre>/index.html]'); process.exit(2); }
const TALK = resolve(talkArg);
const config = existsSync(join(TALK, 'talk.json')) ? JSON.parse(readFileSync(join(TALK, 'talk.json'), 'utf8')) : {};
// Una charla puede tener más de un deck (deck/index.html y cada deck/<nombre>/index.html). --deck elige
// cuál se revisa; la carpeta que se sirve es siempre la del deck principal, porque los demás usan lo
// que hay en ella (el motor, las fuentes). Cada deck que no es el principal lleva sus notas y sus
// rondas aparte, en review/<nombre>/, para que revisar uno no pise lo anotado en otro.
const MAIN_FILE = join(TALK, config.deck ?? 'deck/index.html');
const DECK = dirname(MAIN_FILE);
const DECK_FILE = args.includes('--deck') ? resolve(TALK, args[args.indexOf('--deck') + 1]) : MAIN_FILE;
if (DECK_FILE !== MAIN_FILE && (!DECK_FILE.startsWith(DECK + sep) || !existsSync(DECK_FILE))) { console.error(`--deck: ${DECK_FILE} no es un deck de ${DECK}.`); process.exit(2); }
// La dirección del deck dentro de lo que se sirve: «/» el principal, «/<nombre>/» los demás.
const DECK_URL = DECK_FILE === MAIN_FILE ? '/' : '/' + relative(DECK, dirname(DECK_FILE)).split(sep).join('/') + '/';
const REVIEW = DECK_FILE === MAIN_FILE ? join(TALK, 'review') : join(TALK, 'review', relative(DECK, dirname(DECK_FILE)));
const NOTES = join(REVIEW, 'notes.json');
const CLAUDE = join(REVIEW, 'claude.json');
const ROUNDS = join(REVIEW, 'rounds');
const CLIENT = join(dirname(fileURLToPath(import.meta.url)), 'client.js');
const PREFERRED = +(args.includes('--port') ? args[args.indexOf('--port') + 1] : config.reviewPort ?? 2031);
const WAIT = args.includes('--wait');
const OPEN = !args.includes('--no-open') && process.env.DECK_FACTORY_NO_OPEN !== '1' && !process.env.CI;
// El origen sale del puerto que de verdad se ocupa; se fija al escuchar, antes de la primera petición.
let ORIGIN = `http://127.0.0.1:${PREFERRED}`;
// La misma página abierta como localhost (los enlaces del panel de Aspire salen así) también es la propia:
// el servidor solo escucha en 127.0.0.1, así que las dos formas llegan aquí y a ningún otro sitio.
let ORIGINS = new Set([ORIGIN]);

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.mp4': 'video/mp4',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.txt': 'text/plain; charset=utf-8',
};

const json = (res, code, body) => {
  res.writeHead(code, { 'content-type': TYPES['.json'], 'cache-control': 'no-store' });
  res.end(typeof body === 'string' ? body : JSON.stringify(body));
};

// Cuándo se envió la última ronda: los ficheros se llaman por su fecha, así que el último es el más nuevo.
async function lastSent() {
  if (!existsSync(ROUNDS)) return null;
  const f = (await readdir(ROUNDS)).filter((n) => n.endsWith('.json')).sort().pop();
  return f ? JSON.parse(await readFile(join(ROUNDS, f), 'utf8')).sent : null;
}

const readBody = async (req) => {
  let body = '';
  for await (const chunk of req) {
    body += chunk;
    if (body.length > 1_000_000) throw new Error('too large');
  }
  return JSON.parse(body);
};
const saveNotes = async (notes) => {
  // Se escribe a un temporal y se renombra: un corte a medias no deja el fichero roto.
  await mkdir(dirname(NOTES), { recursive: true });
  await writeFile(NOTES + '.tmp', JSON.stringify(notes, null, 1) + '\n');
  await rename(NOTES + '.tmp', NOTES);
};
const readClaude = async () => (existsSync(CLAUDE) ? JSON.parse(await readFile(CLAUDE, 'utf8')) : {});
const reference = (c) => (c ? { score: Math.round(((c.knowhow + c.evidence + c.impact) / 15) * 100) / 10, action: c.action } : null);

// Lo que escribió la última vez que salió bien se queda en deck/grabaciones/<id>.json: es el plan B
// de la slide cuando el deck se abre sin este servidor.
const GRABACIONES = join(DECK, 'grabaciones');
const enMarcha = new Map();
async function lanzar(req, res, id) {
  if (!ORIGINS.has(req.headers.origin)) return json(res, 403, { error: 'origin' });
  const orden = ordenDe(config, id);
  if (!orden) return json(res, 404, { error: 'la charla no declara esa orden en talk.json' });
  if (enMarcha.has(id)) return json(res, 409, { error: 'ya está en marcha' });
  res.writeHead(200, { 'content-type': 'application/x-ndjson; charset=utf-8', 'cache-control': 'no-store', 'x-accel-buffering': 'no' });
  const linea = (o) => res.write(JSON.stringify(o) + '\n');
  let salida = '';
  linea({ orden: orden.texto });
  const parar = correr(orden, TALK, {
    dato: (t) => { salida += t; linea({ dato: t }); },
    fin: async (codigo, motivo) => {
      enMarcha.delete(id);
      if (codigo === 0 && /^[\w.-]+$/.test(id)) {
        await mkdir(GRABACIONES, { recursive: true });
        await writeFile(join(GRABACIONES, id + '.json'), JSON.stringify({ orden: orden.texto, codigo, salida }, null, 1) + '\n');
      }
      linea({ codigo, motivo });
      res.end();
    },
  });
  enMarcha.set(id, parar);
  // Si la página se va (se pasa de slide, se cierra), la orden no se queda corriendo.
  res.on('close', () => { if (enMarcha.get(id) === parar) parar('parada'); });
}

async function api(req, res, path) {
  if (path === 'ordenes') return json(res, 200, Object.keys(config.ordenes ?? {}).map((id) => ordenDe(config, id)).filter(Boolean).map(({ id, texto }) => ({ id, texto })));
  if (path.startsWith('orden/') && req.method === 'POST') return lanzar(req, res, decodeURIComponent(path.slice('orden/'.length)));
  if (path === 'client.js') {
    res.writeHead(200, { 'content-type': TYPES['.js'], 'cache-control': 'no-store' });
    return res.end(await readFile(CLIENT));
  }
  if (path === 'talk.json') {
    const steps = loadSteps(await readFile(DECK_FILE, 'utf8'));
    return json(res, 200, { name: config.name ?? basename(TALK), hashBase: config.hashBase ?? 1, jump: config.jump ?? 'hash', steps });
  }
  if (path === 'claude.json') return json(res, 200, await readClaude());
  if (path === 'notes' && req.method === 'GET') {
    return json(res, 200, existsSync(NOTES) ? await readFile(NOTES, 'utf8') : '{}');
  }
  if (path === 'notes' && req.method === 'PUT') {
    if (!ORIGINS.has(req.headers.origin)) return json(res, 403, { error: 'origin' });
    let notes;
    try { notes = await readBody(req); } catch { return json(res, 400, { error: 'not JSON' }); }
    if (!notes || typeof notes !== 'object' || Array.isArray(notes)) return json(res, 400, { error: 'not an object' });
    await saveNotes(notes);
    return json(res, 200, { ok: true });
  }
  if (path === 'status') return json(res, 200, { waiting: WAIT, lastSent: await lastSent() });
  if (path === 'send' && req.method === 'POST') {
    if (!WAIT) return json(res, 409, { error: 'nobody is waiting for this round' });
    if (!ORIGINS.has(req.headers.origin)) return json(res, 403, { error: 'origin' });
    let payload;
    try { payload = await readBody(req); } catch { return json(res, 400, { error: 'not JSON' }); }
    const { notes = {}, slides = [], overall = '' } = payload || {};
    await saveNotes(notes);
    const since = await lastSent();
    const claude = await readClaude();
    const sent = new Date().toISOString();
    const touched = slides
      .filter((s) => notes[s.ov] && (!since || (notes[s.ov].updated || '') > since))
      .map((s) => {
        const { vote, score, comment, marks = [] } = notes[s.ov];
        return { num: s.num, ov: s.ov, title: s.title, vote, score, comment, marks, reference: reference(claude[s.ov]) };
      });
    const round = { decision: 'sent', talk: config.name ?? basename(TALK), sent, since, overall: String(overall).trim(), slides: touched, reviewed: Object.keys(notes).length, total: slides.length };
    await mkdir(ROUNDS, { recursive: true });
    const file = join(ROUNDS, sent.replace(/[:.]/g, '-') + '.json');
    await writeFile(file, JSON.stringify(round, null, 1) + '\n');
    json(res, 200, { ok: true, slides: touched.length });
    process.stdout.write(JSON.stringify({ ...round, file }) + '\n');
    server.close();
    setTimeout(() => process.exit(0), 200);
    return;
  }
  return json(res, 404, { error: 'not found' });
}

const server = createServer(async (req, res) => {
  // Solo se atiende a quien pregunta por esta máquina con su nombre: otra página no llega aquí
  // haciendo pasar su dominio por 127.0.0.1.
  if (!ORIGINS.has('http://' + req.headers.host)) { res.writeHead(403); return res.end(); }
  let url;
  try { url = new URL(req.url, ORIGIN); decodeURIComponent(url.pathname); } catch { res.writeHead(400); return res.end(); }
  if (url.pathname.startsWith('/_factory/')) return api(req, res, url.pathname.slice('/_factory/'.length));
  if (req.method !== 'GET') return json(res, 405, { error: 'method' });

  // Con --deck, la raíz lleva al deck elegido, en su carpeta: así sus rutas relativas siguen valiendo.
  if (url.pathname === '/' && DECK_URL !== '/') { res.writeHead(302, { location: DECK_URL + url.search }); return res.end(); }
  const pedido = decodeURIComponent(url.pathname === '/' ? '/' + basename(MAIN_FILE) : url.pathname.endsWith('/') ? url.pathname + 'index.html' : url.pathname);
  const path = normalize(join(DECK, pedido));
  if (path !== DECK && !path.startsWith(DECK + sep)) { res.writeHead(403); return res.end(); }
  try {
    let data = await readFile(path);
    // La página del deck sale con el panel dentro; el fichero en disco no cambia.
    if (path === DECK_FILE) {
      const html = data.toString('utf8');
      const tag = '<script src="/_factory/client.js" defer></script>';
      data = html.includes('</body>') ? html.replace(/<\/body>(?![\s\S]*<\/body>)/, tag + '\n</body>') : html + tag;
    }
    res.writeHead(200, { 'content-type': TYPES[extname(path).toLowerCase()] ?? 'application/octet-stream', 'cache-control': 'no-store' });
    res.end(data);
  } catch {
    res.writeHead(404);
    res.end('Not found');
  }
});
// Escucha en el puerto dado; si está ocupado, falla con EADDRINUSE y se prueba otro.
const listen = (port) => new Promise((ok, ko) => {
  const onError = (err) => { server.off('listening', onListening); ko(err); };
  const onListening = () => { server.off('error', onError); ok(server.address().port); };
  server.once('error', onError);
  server.once('listening', onListening);
  server.listen(port, '127.0.0.1');
});

// El preferido, los 20 siguientes y, si todos están ocupados, el que dé el sistema (puerto 0).
async function bind() {
  const tries = [];
  for (let p = PREFERRED; p <= Math.min(PREFERRED + 20, 65535); p++) tries.push(p);
  for (const p of [...tries, 0]) {
    try { return await listen(p); } catch (err) {
      if (err.code !== 'EADDRINUSE' && err.code !== 'EACCES') throw err;
    }
  }
  throw new Error('no free port');
}

// Abre el navegador sin esperarlo; si no hay con qué abrirlo, la URL ya está en stderr.
function openBrowser(url) {
  const [cmd, argv, opts] = process.platform === 'darwin' ? ['open', [url], {}]
    : process.platform === 'win32' ? ['cmd', ['/c', 'start', '""', url], { windowsVerbatimArguments: true }]
    : ['xdg-open', [url], {}];
  try {
    spawn(cmd, argv, { ...opts, detached: true, stdio: 'ignore' }).on('error', () => {}).unref();
  } catch {}
}

// Con --wait, stdout es solo para la ronda: el arranque y los avisos van a stderr.
const port = await bind();
ORIGIN = `http://127.0.0.1:${port}`;
ORIGINS = new Set([ORIGIN, `http://localhost:${port}`]);
if (port !== PREFERRED) console.error(`! Port ${PREFERRED} is busy (another review?); using ${port}.`);
console.error(`${config.name ?? basename(TALK)} · review at ${ORIGIN}${DECK_URL}?review · notes go to ${NOTES}`
  + (WAIT ? ' · waiting for a round' : ''));
if (OPEN) openBrowser(`${ORIGIN}${DECK_URL}?review`);

// Al cerrar el servidor no queda ninguna orden corriendo.
process.on('exit', () => { for (const parar of enMarcha.values()) parar('parada'); });
for (const señal of ['SIGINT', 'SIGTERM']) process.on(señal, () => process.exit(0));
