// factory protege: cifra un sitio estático ya construido para publicarlo con contraseña (GitHub Pages u
// otro hosting estático). Cada página HTML se cambia por una página de desbloqueo que lleva dentro su
// contenido cifrado; los ficheros que enseñan contenido (por defecto .json, .cast y .md) se cifran tal
// cual, en la misma ruta, y la página descifrada los lee con un fetch que los descifra solo.
//
// La criptografía es la de WebCrypto, igual en Node y en el navegador: PBKDF2-SHA256 con 600 000
// iteraciones y una sal aleatoria → una clave AES-GCM de 256 bits; cada fichero lleva su IV aleatorio
// de 12 bytes. Todo el sitio usa la misma sal y la misma clave, así que basta con escribir la contraseña
// una vez: la clave derivada (nunca la contraseña) se guarda en sessionStorage y las demás páginas se
// abren solas.
//
// Esto esconde lo publicado a quien llega por casualidad. No esconde el repo de origen si es público, ni
// lo que no se cifra (JS, CSS, imágenes, fuentes), ni los nombres de los ficheros.

import { webcrypto } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, extname, join, relative, resolve, sep } from 'node:path';

const { subtle } = webcrypto;
export const ITERACIONES = 600_000;
export const CIFRADOS = ['json', 'cast', 'md'];
export const MAGIA = 'DCF1'; // los 4 primeros bytes de un fichero cifrado que no es HTML
export const MARCA = '<!-- deck-content-factory:protege -->';
const TESTIGO = '.deck-protegido'; // en la carpeta de salida: dice que es nuestra y se puede rehacer

const b64 = (bytes) => Buffer.from(bytes).toString('base64');
const desdeB64 = (s) => new Uint8Array(Buffer.from(s, 'base64'));

export async function derivaClave(password, sal, iteraciones = ITERACIONES) {
  const base = await subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey']);
  return subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: sal, iterations: iteraciones },
    base, { name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt']);
}

// IV (12 bytes) + texto cifrado con su etiqueta de AES-GCM.
export async function cifra(clave, bytes) {
  const iv = webcrypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await subtle.encrypt({ name: 'AES-GCM', iv }, clave, bytes));
  const out = new Uint8Array(12 + ct.length);
  out.set(iv); out.set(ct, 12);
  return out;
}

// Lanza si la clave no es la buena: AES-GCM comprueba la etiqueta.
export async function descifra(clave, bytes) {
  return new Uint8Array(await subtle.decrypt({ name: 'AES-GCM', iv: bytes.subarray(0, 12) }, clave, bytes.subarray(12)));
}

// Lo que se mete en cada página antes de sus scripts: window.deckFetch, y fetch, que descifran los
// ficheros cifrados del mismo origen. La clave sale de la página de desbloqueo (window.__dcfClave) o,
// si no, de sessionStorage.
const CARGADOR = `<script>(()=>{const M=${JSON.stringify(MAGIA)},E=new Set(%EXT%),S=%SAL%,T={json:'application/json',cast:'application/x-asciicast',md:'text/markdown; charset=utf-8',txt:'text/plain; charset=utf-8',csv:'text/csv; charset=utf-8'};
const f=window.fetch.bind(window);
const k=()=>window.__dcfClave||(async()=>{let r=null;try{r=sessionStorage.getItem('dcf:'+S)}catch(e){}if(!r)throw new Error('deck protegido: falta la clave');return crypto.subtle.importKey('raw',Uint8Array.from(atob(r),c=>c.charCodeAt(0)),'AES-GCM',false,['decrypt'])})();
async function deckFetch(i,o){const r=await f(i,o);let u;try{u=new URL(i instanceof Request?i.url:String(i),location.href)}catch(e){return r}
const x=u.pathname.split('.').pop().toLowerCase();if(u.origin!==location.origin||!E.has(x)||!r.ok)return r;
const b=new Uint8Array(await r.arrayBuffer());if(String.fromCharCode(...b.subarray(0,4))!==M)return new Response(b,{status:r.status,statusText:r.statusText,headers:r.headers});
const d=await crypto.subtle.decrypt({name:'AES-GCM',iv:b.subarray(4,16)},await k(),b.subarray(16));
return new Response(d,{status:200,headers:{'content-type':T[x]||'application/octet-stream'}})}
window.deckFetch=deckFetch;window.fetch=deckFetch})();</script>`;

// Mete el cargador después del <head> (o del <html>, o del doctype), nunca antes del doctype: el
// documento seguiría en modo estándar.
export function inyecta(html, script) {
  for (const re of [/<head\b[^>]*>/i, /<html\b[^>]*>/i, /<!doctype[^>]*>/i]) {
    const m = html.match(re);
    if (m) return html.slice(0, m.index + m[0].length) + script + html.slice(m.index + m[0].length);
  }
  return script + html;
}

// La página de desbloqueo. Lleva la sal, las iteraciones y el contenido cifrado; nada más del original
// (ni el título).
export function paginaDesbloqueo({ sal, iteraciones, datos }) {
  const conf = JSON.stringify({ v: 1, sal, it: iteraciones, datos });
  return `<!doctype html>
${MARCA}
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<meta name="color-scheme" content="light dark">
<title>Protegido</title>
<style>
:root{--fondo:#f4f5f7;--caja:#fff;--borde:#d5d8de;--tinta:#16181d;--gris:#555b66;--acento:#2f5bd3;--ko:#b3261e}
@media (prefers-color-scheme:dark){:root{--fondo:#111318;--caja:#1a1d24;--borde:#2c313b;--tinta:#eceef2;--gris:#a3a9b5;--acento:#8fb0ff;--ko:#ff8a80}}
*{box-sizing:border-box}
html,body{margin:0;min-height:100%;background:var(--fondo);color:var(--tinta);font:16px/1.5 system-ui,-apple-system,"Segoe UI",sans-serif}
body{display:grid;place-items:center;min-height:100vh;padding:16px}
form{width:100%;max-width:360px;background:var(--caja);border:1px solid var(--borde);border-radius:12px;padding:24px}
h1{font-size:1.25rem;margin:0 0 4px}
p{margin:0 0 16px;color:var(--gris);font-size:.95rem}
label{display:block;font-size:.9rem;margin-bottom:6px}
input{width:100%;font:inherit;padding:10px 12px;border-radius:8px;border:1px solid var(--borde);background:var(--fondo);color:var(--tinta)}
input:focus,button:focus{outline:2px solid var(--acento);outline-offset:2px}
button{margin-top:12px;width:100%;font:inherit;font-weight:600;padding:10px 12px;border:0;border-radius:8px;background:var(--acento);color:var(--caja);cursor:pointer}
button:disabled{opacity:.6;cursor:progress}
#estado{min-height:1.5em;margin:12px 0 0;font-size:.9rem}
#estado.ko{color:var(--ko)}
[hidden]{display:none!important}
</style>
</head>
<body>
<form id="f" hidden>
<h1>Contenido protegido</h1>
<p>Escribe la contraseña para verlo. Se recuerda mientras no cierres esta pestaña.</p>
<label for="c">Contraseña</label>
<input id="c" type="password" autocomplete="current-password" required autofocus>
<button id="b" type="submit">Abrir</button>
<p id="estado" role="status" aria-live="polite"></p>
</form>
<noscript><p>Hace falta JavaScript para abrir esta página.</p></noscript>
<script id="dcf" type="application/json">${conf}</script>
<script>
(async () => {
  const C = JSON.parse(document.getElementById('dcf').textContent);
  const CLAVE = 'dcf:' + C.sal;
  const bytes = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
  const datos = bytes(C.datos);
  const f = document.getElementById('f'), c = document.getElementById('c'), b = document.getElementById('b'), estado = document.getElementById('estado');
  const guarda = (v) => { try { v ? sessionStorage.setItem(CLAVE, v) : sessionStorage.removeItem(CLAVE); } catch (e) {} };
  const lee = () => { try { return sessionStorage.getItem(CLAVE); } catch (e) { return null; } };
  if (!window.crypto || !crypto.subtle) {
    f.hidden = false; b.disabled = true;
    estado.textContent = 'Este navegador no puede descifrar la página (hace falta HTTPS y un navegador actual).'; estado.className = 'ko';
    return;
  }
  // Descifra (lanza si la clave no es la buena), recuerda la clave si se pide y cambia el documento.
  async function abre(clave, recordar) {
    const html = new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: datos.subarray(0, 12) }, clave, datos.subarray(12)));
    if (recordar) guarda(btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.exportKey('raw', clave)))));
    window.__dcfClave = clave;
    document.open(); document.write(html); document.close();
  }
  const guardada = lee();
  if (guardada) {
    try {
      return await abre(await crypto.subtle.importKey('raw', bytes(guardada), 'AES-GCM', false, ['decrypt']), false);
    } catch (e) { guarda(null); }
  }
  f.hidden = false; c.focus();
  f.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    b.disabled = true; estado.className = ''; estado.textContent = 'Abriendo…';
    try {
      const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(c.value), 'PBKDF2', false, ['deriveKey']);
      const clave = await crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: bytes(C.sal), iterations: C.it }, base, { name: 'AES-GCM', length: 256 }, true, ['decrypt']);
      try { await abre(clave, true); }
      catch (e) { throw new Error('mal'); }
    } catch (e) {
      b.disabled = false; estado.className = 'ko';
      estado.textContent = e.message === 'mal' ? 'Contraseña incorrecta. Prueba otra vez.' : 'No se ha podido abrir la página.';
      c.select();
    }
  });
})();
</script>
</body>
</html>
`;
}

// Recorre el sitio: [ruta relativa, ruta absoluta] de cada fichero, sin seguir enlaces simbólicos.
function* ficheros(raiz, dir = raiz) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) yield* ficheros(raiz, p);
    else if (e.isFile()) yield [relative(raiz, p).split(sep).join('/'), p];
  }
}

// protege(dist, { password, out, cifrados, iteraciones }) → { paginas, cifrados, copiados, sinCifrar }
// out es dist por defecto (en el sitio). Se escribe en una carpeta temporal y se cambia al final, así
// que un fallo a medias no deja el sitio medio cifrado.
export async function protege(dist, { password, out = dist, cifrados = CIFRADOS, iteraciones = ITERACIONES } = {}) {
  if (!password) throw new Error('falta la contraseña');
  if (iteraciones < ITERACIONES) throw new Error(`hacen falta al menos ${ITERACIONES} iteraciones`);
  dist = resolve(dist); out = resolve(out);
  if (!existsSync(dist) || !statSync(dist).isDirectory()) throw new Error(`${dist} no es una carpeta`);
  if (out !== dist && (out + sep).startsWith(dist + sep)) throw new Error(`la salida (${out}) no puede estar dentro de ${dist}`);
  if (out !== dist && existsSync(out) && readdirSync(out).length && !existsSync(join(out, TESTIGO))) {
    throw new Error(`${out} no está vacía. Vacíala o elige otra con --out.`);
  }
  const ext = new Set(cifrados.map((e) => e.replace(/^\./, '').toLowerCase()));
  const sal = webcrypto.getRandomValues(new Uint8Array(16));
  const clave = await derivaClave(password, sal, iteraciones);
  const cargador = CARGADOR.replace('%EXT%', JSON.stringify([...ext])).replace('%SAL%', JSON.stringify(b64(sal)));

  const tmp = `${out}.protege-${process.pid}`;
  rmSync(tmp, { recursive: true, force: true });
  const res = { paginas: 0, cifrados: 0, copiados: 0, sinCifrar: {} };
  try {
    for (const [rel, abs] of ficheros(dist)) {
      if (rel === TESTIGO) continue;
      const destino = join(tmp, rel);
      mkdirSync(dirname(destino), { recursive: true });
      const x = extname(rel).slice(1).toLowerCase();
      if (x === 'html' || x === 'htm') {
        const html = readFileSync(abs, 'utf8');
        if (html.includes(MARCA)) throw new Error(`${rel} ya está protegida: parte del sitio sin cifrar`);
        const datos = await cifra(clave, new TextEncoder().encode(inyecta(html, cargador)));
        writeFileSync(destino, paginaDesbloqueo({ sal: b64(sal), iteraciones, datos: b64(datos) }));
        res.paginas++;
      } else if (ext.has(x)) {
        const datos = await cifra(clave, readFileSync(abs));
        writeFileSync(destino, Buffer.concat([Buffer.from(MAGIA), datos]));
        res.cifrados++;
      } else {
        cpSync(abs, destino);
        res.copiados++;
        res.sinCifrar[x || '(sin extensión)'] = (res.sinCifrar[x || '(sin extensión)'] ?? 0) + 1;
      }
    }
    writeFileSync(join(tmp, TESTIGO), 'Cifrado con deck-content-factory protege. Se rehace entero en cada publicación.\n');
    rmSync(out, { recursive: true, force: true });
    renameSync(tmp, out);
  } catch (e) {
    rmSync(tmp, { recursive: true, force: true });
    throw e;
  }
  return res;
}

// Para los tests y para quien quiera comprobar una salida: saca el contenido cifrado de una página de
// desbloqueo.
export function leePagina(html) {
  const m = html.match(/<script id="dcf" type="application\/json">([\s\S]*?)<\/script>/);
  if (!m) return null;
  const c = JSON.parse(m[1]);
  return { sal: desdeB64(c.sal), iteraciones: c.it, datos: desdeB64(c.datos) };
}
