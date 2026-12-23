// Cuatro piezas para enseñar código y cosas técnicas en cualquier tema: código que cambia, una terminal
// grabada, un zoom sobre una captura (o un vídeo) y una traza. Se cargan antes de motor.js, con
// piezas.css, y no hace falta escribir JS: cada pieza lleva dentro sus estados, uno por clic.
//
//   <div class="pz-codigo" data-leng="ts">
//     <script type="text/plain">…el código al entrar…</script>
//     <script type="text/plain" data-at="1" data-foco="2-3"></script>      vacío: el mismo código, con foco
//     <script type="text/plain" data-at="2" data-foco="4">…otro…</script>  las líneas que siguen, viajan
//   </div>
//
// Un estado vale desde su data-at hasta el del siguiente. Como el data-at es el del motor, el guion y
// el check cuentan esos clics igual que los demás. El texto va tal cual, sin escapar los <.
//
//   pz-codigo    data-leng: ts js cs py java go rs sql sh json diff. data-foco="2-3,7": lo demás se apaga.
//   pz-terminal  data-titulo. Las líneas que empiezan por «$ » se teclean; el resto sale después. No
//                ejecuta nada. Las de ✓ ✔ van en verde y las de ✗ ✖ en rojo. Con data-sigue, el
//                estado se añade a lo que ya había en vez de sustituirlo.
//   pz-zoom      data-ancho y data-alto: las medidas de la imagen. Lleva un <img>, <svg> o <video>. Cada
//                estado es «x y ancho alto» en esas medidas; vacío, la imagen entera.
//   pz-traza     data-unidad (ms). Una línea por span: «nombre | inicio | duración | tono», con dos
//                espacios delante por nivel; el tono es mal, bien o nada. data-ventana="0-120" acerca el tiempo.
//
// Solo se anima al avanzar. Al volver, al saltar de slide o con prefers-reduced-motion se pinta el
// final directamente, así que cualquier paso se ve bien viniendo de cualquiera.
(() => {
  const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const esc = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const limpia = (t) => t.replace(/^[ \t]*\r?\n/, '').trimEnd().replace(/\r/g, '');
  // «2-4,7» → los números que entran.
  const rango = (v) => new Set((v ?? '').split(',').filter(Boolean).flatMap((t) => {
    const [a, b = a] = t.split('-').map(Number);
    return Array.from({ length: b - a + 1 }, (_, n) => a + n);
  }));
  const enfoca = (el, foco) => {
    const si = rango(foco);
    el.classList.toggle('con-foco', si.size > 0);
    el.querySelectorAll('.pz-l').forEach((l, n) => l.classList.toggle('si', si.has(n + 1)));
  };

  // --- Código ---
  const CLAVES = {
    ts: 'import export from const let var function return if else new type interface class extends implements for of in while switch case default async await readonly satisfies as throw try catch finally true false null undefined never number string boolean void unknown',
    cs: 'using namespace public internal private protected static sealed abstract class record struct interface readonly return if else new var await async foreach in switch throw try catch finally true false null is not and or this required init get set int long string bool decimal void default where base override partial',
    py: 'from import def class return if elif else for in not and or is None True False with as raise try except assert lambda match case yield async await pass self',
    java: 'package import public private protected static final class record interface sealed permits extends implements return if else new var for switch case default throw throws try catch finally true false null this int long double boolean void',
    go: 'package import func return if else for range var const type struct interface map chan go defer select switch case default nil true false string int int64 bool error',
    rs: 'use mod pub fn let mut struct enum impl trait return if else match for in while loop true false self Self crate super move async await u32 u64 usize i64 f64 bool str where as ref',
    sql: 'select from where insert into values update set delete create table view index primary key not null references unique constraint check and or on join left group by order limit begin commit rollback as',
    json: 'true false null', sh: '',
  };
  CLAVES.js = CLAVES.tsx = CLAVES.ts;
  function colorea(t, leng) {
    if (leng === 'diff') return `<span class="${t[0] === '+' ? 'pz-bien' : t[0] === '-' ? 'pz-mal' : ''}">${esc(t)}</span>`;
    if (!(leng in CLAVES)) return esc(t);
    const claves = new Set(CLAVES[leng].split(' '));
    const comentario = leng === 'py' || leng === 'sh' ? '(?<!\\S)#.*' : leng === 'sql' ? '--.*' : leng === 'json' ? '(?!)' : '//.*|/\\*.*?\\*/';
    const re = new RegExp(`(${comentario})|("(?:[^"\\\\]|\\\\.)*"|'(?:[^'\\\\]|\\\\.)*'|\`(?:[^\`\\\\]|\\\\.)*\`)|(\\b\\d[\\d_]*(?:\\.\\d+)?\\b)|([A-Za-z_]\\w*)`, 'g');
    let r = '', fin = 0;
    for (const m of t.matchAll(re)) {
      r += esc(t.slice(fin, m.index));
      const antes = t[m.index - 1];
      fin = m.index + m[0].length;
      const clase = m[1] ? 'com' : m[2] ? 'cad' : m[3] ? 'num'
        : antes !== '.' && claves.has(leng === 'sql' ? m[4].toLowerCase() : m[4]) ? 'cla'
          : t[fin] === '(' ? 'fun' : /^[A-Z]/.test(m[4]) ? 'tip' : '';
      r += clase ? `<span class="pz-${clase}">${esc(m[0])}</span>` : esc(m[0]);
    }
    return r + esc(t.slice(fin));
  }
  function codigo(el, vista, estado, anima) {
    const leng = el.dataset.leng;
    if (vista.dataset.texto !== estado.texto) {
      // Cada línea que ya estaba sale de donde estaba; las nuevas aparecen cuando las demás han llegado.
      const sangria = (l) => l.textContent.search(/\S|$/);
      const antes = new Map();
      for (const l of vista.children) {
        const clave = l.textContent.trim();
        antes.set(clave, [...(antes.get(clave) ?? []), [l.offsetTop, sangria(l)]]);
      }
      const habia = vista.children.length > 0;
      vista.dataset.texto = estado.texto;
      vista.innerHTML = estado.texto.split('\n').map((t) => `<span class="pz-l">${colorea(t, leng) || ' '}</span>`).join('');
      if (anima && habia) for (const l of vista.children) {
        const v = antes.get(l.textContent.trim())?.shift();
        if (v) l.animate([{ transform: `translate(${v[1] - sangria(l)}ch,${v[0] - l.offsetTop}px)` }, { transform: 'none' }], { duration: 550, easing: 'cubic-bezier(.3,.8,.3,1)' });
        else l.animate([{ opacity: 0 }, { opacity: 0, offset: .5 }, {}], { duration: 750 });
      }
    }
    enfoca(vista, estado.foco);
  }

  // --- Terminal ---
  const relojes = new WeakMap();
  const lineaTerminal = (t) => t.startsWith('$ ')
    ? `<span class="pz-l pz-orden"><span class="pz-signo">$</span> ${esc(t.slice(2))}</span>`
    : `<span class="pz-l ${/^\s*[✓✔]/.test(t) ? 'pz-bien' : /^\s*[✗✖✘]/.test(t) ? 'pz-mal' : ''}">${esc(t) || ' '}</span>`;
  function terminal(el, vista, estado, anima) {
    for (const r of relojes.get(vista) ?? []) clearTimeout(r);
    relojes.set(vista, []);
    if (!vista.children.length) vista.innerHTML = `<div class="pz-barra"><span></span><span></span><span></span><em>${esc(el.dataset.titulo ?? '')}</em></div><div class="pz-salida"></div>`;
    const salida = vista.lastElementChild, lineas = estado.texto.split('\n');
    const pon = (ls, cursor) => {
      salida.innerHTML = ls.map(lineaTerminal).join('');
      if (cursor) salida.lastElementChild?.insertAdjacentHTML('beforeend', '<span class="pz-cursor"></span>');
      salida.scrollTop = salida.scrollHeight;
    };
    const acaba = () => { vista.dataset.texto = estado.texto; pon(lineas, lineas.at(-1).startsWith('$ ')); enfoca(vista, estado.foco); };
    const antes = vista.dataset.texto;
    if (!anima || antes === estado.texto) { acaba(); return; }
    // Lo que ya estaba escrito se queda; solo se teclea lo nuevo.
    const desde = antes !== undefined && estado.texto.startsWith(antes + '\n') ? antes.split('\n').length : 0;
    enfoca(vista, '');
    pon(lineas.slice(0, desde), false);
    let ms = 150;
    const luego = (f) => relojes.get(vista).push(setTimeout(f, ms));
    for (let n = desde; n < lineas.length; n++) {
      const t = lineas[n];
      if (!t.startsWith('$ ')) { ms += 90; luego(() => pon(lineas.slice(0, n + 1), false)); continue; }
      const tecla = Math.min(30, 1200 / t.length);
      for (let c = 3; c <= t.length; c++) { ms += tecla; luego(() => pon([...lineas.slice(0, n), t.slice(0, c)], true)); }
      ms += 300;
    }
    ms += 60;
    luego(acaba);
  }

  // --- Zoom ---
  function zoom(el, vista, estado, anima, entra) {
    const W = +el.dataset.ancho, H = +el.dataset.alto;
    if (!vista.children.length) {
      vista.style.cssText = `width:${W}px;height:${H}px`;
      vista.append(...[...el.children].filter((h) => h !== vista && h.tagName !== 'SCRIPT'));
      vista.insertAdjacentHTML('beforeend', '<div class="pz-marca"></div>');
    }
    const caja = estado.texto.trim() ? estado.texto.trim().split(/[\s,]+/).map(Number) : null;
    const [x, y, w, h] = caja ?? [0, 0, W, H];
    const k = Math.min(el.clientWidth / w, el.clientHeight / h) * (caja ? .92 : 1);
    const marca = vista.lastElementChild;
    vista.classList.toggle('quieta', !anima || entra);
    vista.style.transform = `translate(${el.clientWidth / 2 - (x + w / 2) * k}px,${el.clientHeight / 2 - (y + h / 2) * k}px) scale(${k})`;
    Object.assign(marca.style, { left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px', opacity: caja ? 1 : 0, outlineWidth: 3 / k + 'px' });
    const video = vista.querySelector('video');
    if (video && entra) { video.muted = true; video.currentTime = 0; if (!quieto) video.play().catch(() => {}); }
  }

  // --- Traza ---
  function traza(el, vista, estado, anima, entra) {
    const unidad = el.dataset.unidad ?? 'ms';
    const spans = estado.texto.split('\n').filter((l) => l.trim()).map((l) => {
      const [nombre, ini, dura, tono = ''] = l.split('|').map((c) => c.trim());
      return { nombre, ini: +ini, dura: +dura, tono, nivel: l.search(/\S/) / 2 };
    });
    if (vista.dataset.texto !== estado.texto) {
      vista.dataset.texto = estado.texto;
      vista.innerHTML = spans.map((s) => `<div class="pz-l pz-span${s.tono ? ' pz-' + esc(s.tono) : ''}"><span class="pz-nombre" style="padding-left:${s.nivel * 28}px">${esc(s.nombre)}</span><span class="pz-carril"><span class="pz-tramo"></span><span class="pz-dura">${s.dura} ${esc(unidad)}</span></span></div>`).join('');
    }
    const [a, b] = estado.ventana?.split('-').map(Number) ?? [0, Math.max(...spans.map((s) => s.ini + s.dura))];
    vista.classList.toggle('quieta', !anima || entra);
    [...vista.children].forEach((fila, n) => {
      const s = spans[n], de = (t) => (t - a) / (b - a) * 100;
      const izq = de(s.ini), ancho = Math.max(de(s.ini + s.dura) - izq, .4), [tramo, dura] = fila.lastElementChild.children;
      tramo.style.left = izq + '%';
      tramo.style.width = ancho + '%';
      // La duración va detrás del tramo; si no cabe, delante; y si el tramo ocupa casi todo, dentro.
      const detras = izq + ancho < 82, dentro = !detras && izq < 18;
      dura.classList.toggle('dentro', dentro);
      dura.style.left = detras ? `calc(${izq + ancho}% + 12px)` : dentro ? `calc(${Math.max(izq, 0)}% + 16px)` : '';
      dura.style.right = detras || dentro ? '' : `calc(${100 - izq}% + 12px)`;
    });
    enfoca(vista, estado.foco);
    if (anima && entra) [...vista.children].forEach((f, n) => f.animate([{ opacity: 0, transform: 'translateX(-14px)' }, {}], { duration: 350, delay: n * 110, fill: 'backwards' }));
  }

  const PINTA = { 'pz-codigo': codigo, 'pz-terminal': terminal, 'pz-zoom': zoom, 'pz-traza': traza };
  function estados(el) {
    let texto = '';
    return [...el.querySelectorAll(':scope > script[type="text/plain"]')].map((s) => {
      const propio = limpia(s.textContent);
      if (el.classList.contains('pz-zoom')) texto = propio;
      else if (s.dataset.sigue !== undefined) texto += '\n' + propio;
      else if (propio) texto = propio;
      return { at: +(s.dataset.at ?? 0), texto, foco: s.dataset.foco, ventana: s.dataset.ventana };
    });
  }
  const piezas = [...document.querySelectorAll(Object.keys(PINTA).map((c) => '.' + c).join())].map((el) => {
    const vista = document.createElement('div');
    vista.className = 'pz-vista';
    const pieza = { el, vista, estados: estados(el), slide: el.closest('.s'), pinta: PINTA[[...el.classList].find((c) => c in PINTA)] };
    el.append(vista);
    return pieza;
  });

  let antes = null;
  addEventListener('paso', () => {
    const slide = document.querySelector('.s.on'), at = +slide.dataset.at;
    const orden = [...document.querySelectorAll('.s')].indexOf(slide);
    const entra = antes?.slide !== slide;
    const anima = !quieto && antes !== null && (entra ? orden > antes.orden && at === 0 : at === antes.at + 1);
    antes = { slide, at, orden };
    for (const p of piezas) {
      if (p.slide !== slide) { p.vista.querySelector('video')?.pause(); continue; }
      const estado = p.estados.findLast((e) => e.at <= at) ?? p.estados[0];
      if (!estado) continue;
      p.pinta(p.el, p.vista, estado, anima, entra);
      // Quien prepara la charla se entera de lo que no cabe; quien la ve, no.
      if (p.pinta !== zoom && (p.vista.scrollWidth > p.vista.clientWidth + 1 || p.vista.scrollHeight > p.vista.clientHeight + 1)) console.warn(`piezas: en «${slide.dataset.ov}», clic ${at}, no cabe ${p.el.className}`);
    }
  });
})();
