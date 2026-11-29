// El panel de review de deck-content-factory. Lo inyecta review/server.mjs en la página del deck;
// el deck no lo carga ni sabe que existe. Se abre con ?review en la URL o con la tecla R.
//
// Por cada slide: like o dislike, un score del 0 al 10, un comentario y marcas sobre la slide misma
// («Annotate slide», o la tecla A): strike, replace, add o comment, como en Plannotator. Se guarda en
// el navegador y en <charla>/review/notes.json. Con `--wait`, «Send to Claude» manda de una vez todas
// las slides tocadas desde la ronda anterior, más un comentario para toda la charla.
//
// No depende del motor de ningún deck. Del deck solo usa el contrato del README:
// - los pasos, que el servidor lee de su `const STEPS` y sirve en /_factory/talk.json;
// - la slide de cada paso, que es el elemento con su [data-ov];
// - el paso actual, que es el #s<n> de la URL (n empieza en hashBase, 0 o 1, según talk.json).
// Para saltar a una slide cambia el hash; si el deck no lo escucha (jump: "reload"), recarga.

(async () => {
  let talk;
  try { talk = await (await fetch('/_factory/talk.json', { cache: 'no-store' })).json(); } catch { return; }
  const steps = talk.steps;
  const stepIndex = () => {
    const m = location.hash.match(/s(\d+)/);
    return Math.max(0, Math.min(steps.length - 1, m ? +m[1] - talk.hashBase : 0));
  };
  const currentStep = () => steps[stepIndex()];
  const currentOv = () => currentStep().ov;
  const slideEl = (ov) => document.querySelector(`[data-ov="${CSS.escape(ov)}"]:not(html):not(body)`);
  function go(i) {
    location.hash = '#s' + (i + talk.hashBase);
    if (talk.jump === 'reload') location.reload();
  }
  // Los decks cambian el hash con replaceState, que no avisa: se mira cada poco.
  let lastHash = location.hash;
  setInterval(() => { if (location.hash !== lastHash) { lastHash = location.hash; dispatchEvent(new CustomEvent('rv-step')); } }, 200);

  const KEY = 'deck-content-factory:' + talk.name;
  const KEY_OVERALL = KEY + ':overall';
  // Una entrada por slide, con el título y el índice de su primer paso.
  const deck = [];
  steps.forEach((p, i) => { if (!deck.some((d) => d.ov === p.ov)) deck.push({ ov: p.ov, title: p.title.split(' · ')[0], first: i, num: deck.length + 1 }); });
  const byOv = new Map(deck.map((s) => [s.ov, s]));

  let notes = {};
  let claude = {};
  let saved = false;
  let waiting = false;
  let lastSent = null;
  let justSent = null;
  let open = false;
  let mounted = false;
  let annotating = false;
  let target = null;
  let closeBar = () => {};

  const readLocal = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
  const writeLocal = () => { try { localStorage.setItem(KEY, JSON.stringify(notes)); } catch { /* sin almacenamiento */ } };
  const readOverall = () => { try { return localStorage.getItem(KEY_OVERALL) || ''; } catch { return ''; } };
  const writeOverall = (t) => { try { localStorage.setItem(KEY_OVERALL, t); } catch { /* sin almacenamiento */ } };
  const marksOf = (ov) => notes[ov]?.marks || [];
  // Lo que va en el próximo envío: todas las slides tocadas desde la última ronda, no solo la actual.
  const pending = () => deck.filter((s) => notes[s.ov] && (!lastSent || (notes[s.ov].updated || '') > lastSent));
  const esc = (t) => String(t ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

  // Las dos copias se juntan slide a slide: gana la que se tocó la última.
  const merge = (a, b) => {
    const r = { ...a };
    for (const [ov, n] of Object.entries(b)) if (!r[ov] || (n.updated || '') > (r[ov].updated || '')) r[ov] = n;
    return r;
  };

  let pendingSave;
  function save() {
    writeLocal();
    clearTimeout(pendingSave);
    pendingSave = setTimeout(async () => {
      try {
        const r = await fetch('/_factory/notes', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify(notes) });
        saved = r.ok;
      } catch { saved = false; }
      paintStatus();
    }, 300);
  }

  function touch(change) {
    const ov = currentOv();
    const n = { vote: null, score: null, comment: '', marks: [], ...notes[ov], ...change, title: byOv.get(ov).title, updated: new Date().toISOString() };
    if (n.vote === null && n.score === null && !n.comment && !n.marks.length) delete notes[ov]; else notes[ov] = n;
    save();
    paint();
  }

  const css = `
#rv{position:fixed;left:16px;bottom:16px;width:360px;z-index:60;background:#0b1020f2;color:#f4f6fb;border:1px solid #283049;border-radius:14px;
  font:15px/1.4 Outfit,system-ui,sans-serif;box-shadow:0 20px 60px #0009;backdrop-filter:blur(8px)}
#rv header{display:flex;align-items:baseline;gap:10px;padding:14px 16px 6px}
#rv header b{font:700 13px Mono,ui-monospace,monospace;color:#97a0b8}
#rv header span{flex:1;font-weight:600}
#rv .x{background:none;border:0;color:#97a0b8;font-size:20px;cursor:pointer;padding:0 4px}
#rv .body{padding:6px 16px 14px;display:grid;gap:10px}
#rv .vote{display:grid;grid-template-columns:1fr 1fr;gap:8px}
#rv button.b{border:1px solid #283049;background:#0d1220;color:#f4f6fb;border-radius:8px;padding:8px 0;cursor:pointer;font:600 14px Outfit,system-ui,sans-serif}
#rv button.b:hover{border-color:#97a0b8}
#rv .like.on{background:#3ddc97;color:#06130d;border-color:#3ddc97}
#rv .dislike.on{background:#ff4d5e;color:#1a0508;border-color:#ff4d5e}
#rv .score{display:grid;grid-template-columns:repeat(11,1fr);gap:4px}
#rv .score button{padding:6px 0;font:600 13px Mono,ui-monospace,monospace}
#rv .score button.on{background:#3d8bff;border-color:#3d8bff}
#rv textarea{width:100%;box-sizing:border-box;min-height:64px;resize:vertical;background:#0d1220;color:#f4f6fb;border:1px solid #283049;border-radius:8px;padding:8px;font:14px/1.4 Outfit,system-ui,sans-serif}
#rv .ref{font-size:13px;color:#97a0b8;border-left:3px solid #9b7bff;padding-left:10px}
#rv .ref b{color:#f4f6fb}
#rv footer{display:flex;align-items:center;gap:8px;padding:0 16px 14px;font-size:12px;color:#97a0b8}
#rv footer span{flex:1}
#rv footer .live{color:#3ddc97}
#rv footer button{font-size:12px;padding:6px 10px}
#rv .send{display:none;margin:0 16px 14px;width:calc(100% - 32px);background:#9b7bff;border-color:#9b7bff;color:#0b0620}
#rv.waiting .send{display:block}
#rv .send:disabled{opacity:.5;cursor:default}
#rv .annotate.on{background:#f5c542;border-color:#f5c542;color:#1a1302}
#rv .marks{display:grid;gap:6px;max-height:180px;overflow:auto;margin:0;padding:0;list-style:none;font-size:13px}
#rv .marks:empty{display:none}
#rv .marks li{display:flex;gap:8px;align-items:flex-start;background:#0d1220;border:1px solid #283049;border-radius:8px;padding:6px 8px}
#rv .marks li span{flex:1}
#rv .marks li i{font-style:normal;font-weight:600;color:#f5c542}
#rv .marks li q{color:#97a0b8}
#rv .marks li button{background:none;border:0;color:#97a0b8;cursor:pointer;font-size:16px;line-height:1;padding:0 2px}
#rv-summary{position:fixed;inset:24px 24px 24px 392px;z-index:61;background:#0b1020f7;color:#f4f6fb;border:1px solid #283049;border-radius:14px;
  overflow:auto;font:15px/1.4 Outfit,system-ui,sans-serif;display:none;padding:18px 20px}
#rv-summary.on{display:block}
#rv-summary h3{margin:0 0 4px;font-size:20px}
#rv-summary p{margin:0 0 12px;color:#97a0b8;font-size:13px}
#rv-summary p b{color:#9b7bff}
#rv-summary .overall{display:none;margin:0 0 14px}
#rv-summary .overall.on{display:block}
#rv-summary .overall textarea{width:100%;box-sizing:border-box;min-height:60px;background:#0d1220;color:#f4f6fb;border:1px solid #283049;border-radius:8px;padding:8px;font:14px/1.4 Outfit,system-ui,sans-serif}
#rv-summary table{border-collapse:collapse;width:100%}
#rv-summary th{text-align:left;color:#97a0b8;font-weight:600;font-size:12px;padding:6px 8px;border-bottom:1px solid #283049;position:sticky;top:-18px;background:#0b1020}
#rv-summary td{padding:6px 8px;border-bottom:1px solid #161c2e;vertical-align:top}
#rv-summary tr{cursor:pointer}
#rv-summary tr:hover td{background:#141b30}
#rv-summary tr.current td{background:#16224a}
#rv-summary .n{font-family:Mono,ui-monospace,monospace;text-align:right;white-space:nowrap}
#rv-summary .like{color:#3ddc97}#rv-summary .dislike{color:#ff4d5e}
#rv-summary .gap{color:#f5c542}
#rv-summary .sub{color:#97a0b8;font-size:13px}
#rv-summary .out{color:#9b7bff;text-align:center}
body.rv-annotating [data-ov]:not(body){cursor:text}
body.rv-annotating .rv-target{outline:3px dashed #f5c542;outline-offset:6px;border-radius:6px}
::highlight(rv-strike){text-decoration:line-through 4px #ff4d5e;background-color:rgba(255,77,94,.22)}
::highlight(rv-replace){background-color:rgba(61,139,255,.35)}
::highlight(rv-add){background-color:rgba(61,220,151,.3)}
::highlight(rv-comment){background-color:rgba(245,197,66,.32)}
#rv-bar{position:fixed;z-index:62;display:none;background:#0b1020f7;border:1px solid #283049;border-radius:10px;padding:6px;box-shadow:0 12px 40px #000a;font:14px Outfit,system-ui,sans-serif}
#rv-bar.on{display:block}
#rv-bar .actions{display:flex;gap:4px}
#rv-bar button{border:1px solid #283049;background:#0d1220;color:#f4f6fb;border-radius:7px;padding:6px 10px;cursor:pointer;font:600 13px Outfit,system-ui,sans-serif}
#rv-bar button:hover{border-color:#97a0b8}
#rv-bar [data-a=strike]{color:#ff4d5e}#rv-bar [data-a=replace]{color:#3d8bff}#rv-bar [data-a=add]{color:#3ddc97}#rv-bar [data-a=comment]{color:#f5c542}
#rv-bar form{display:flex;gap:4px;margin-top:6px}
#rv-bar form[hidden]{display:none}
#rv-bar input{width:300px;background:#0d1220;color:#f4f6fb;border:1px solid #283049;border-radius:7px;padding:6px 8px;font:14px Outfit,system-ui,sans-serif}
@media (max-width:900px){#rv-summary{inset:16px}}`;

  function mount() {
    if (mounted) return;
    mounted = true;
    const style = document.createElement('style');
    style.textContent = css;
    document.head.appendChild(style);

    const panel = document.createElement('section');
    panel.id = 'rv';
    panel.dataset.sinClic = '';
    panel.innerHTML = `
      <header><b class="num"></b><span class="title"></span><button class="x" title="Close (R)">×</button></header>
      <div class="body">
        <div class="vote"><button class="b like">Like</button><button class="b dislike">Dislike</button></div>
        <div class="score">${Array.from({ length: 11 }, (_, i) => `<button class="b" data-n="${i}">${i}</button>`).join('')}</div>
        <button class="b annotate" title="Select text or click an element on the slide (A)">Annotate slide</button>
        <ul class="marks"></ul>
        <textarea placeholder="What would you change, cut or add…"></textarea>
        <div class="ref"></div>
      </div>
      <footer><span class="status"></span><button class="b show">Summary</button></footer>
      <button class="b send">Send to Claude</button>`;
    document.body.appendChild(panel);

    const summary = document.createElement('section');
    summary.id = 'rv-summary';
    summary.dataset.sinClic = '';
    document.body.appendChild(summary);

    // Lo que se escribe o se pincha aquí no llega al deck: ni pasa de slide ni toca el reloj.
    for (const el of [panel, summary]) {
      // Las teclas solo se quedan aquí al escribir; con el foco en un botón, las flechas siguen pasando slides.
      el.addEventListener('keydown', (e) => { if (e.key !== 'Escape' && e.target.matches('textarea, input')) e.stopPropagation(); });
      el.addEventListener('click', (e) => e.target.closest('button')?.blur());
      for (const t of ['click', 'mousedown', 'mouseup', 'pointerdown', 'pointerup']) el.addEventListener(t, (e) => e.stopPropagation());
    }

    panel.querySelector('.x').onclick = () => hide();
    panel.querySelector('.like').onclick = () => touch({ vote: notes[currentOv()]?.vote === 'like' ? null : 'like' });
    panel.querySelector('.dislike').onclick = () => touch({ vote: notes[currentOv()]?.vote === 'dislike' ? null : 'dislike' });
    panel.querySelector('.score').onclick = (e) => {
      const b = e.target.closest('[data-n]');
      if (b) touch({ score: notes[currentOv()]?.score === +b.dataset.n ? null : +b.dataset.n });
    };
    const area = panel.querySelector('textarea');
    area.oninput = () => touch({ comment: area.value });
    panel.querySelector('.show').onclick = () => { summary.classList.toggle('on'); paintSummary(); };
    panel.querySelector('.send').onclick = send;
    summary.addEventListener('input', (e) => { if (e.target.matches('.overall textarea')) { writeOverall(e.target.value); paintStatus(); } });
    summary.onclick = (e) => {
      const row = e.target.closest('tr[data-ov]');
      if (row) go(byOv.get(row.dataset.ov).first);
    };
    mountAnnotate(panel);
  }

  // ---- Annotate: marcas sobre la slide ----

  const PIECES = '.nodo, .rotulo, .etiqueta, .pildora, .sello, .cifra, .escalon, .codigo, pre, h1, h2, h3, p, li, td, th, .texto, b, i, span';
  const ACTIONS = { strike: 'Strike', replace: 'Replace', add: 'Add', comment: 'Comment' };
  const HINTS = { replace: 'Replace with…', add: 'What is missing here…', comment: 'Your comment…' };
  const currentSlide = () => slideEl(currentOv());

  // Una pista corta de dónde está, para encontrarlo en el HTML: hasta tres niveles por debajo de la slide.
  function describe(el) {
    const s = el.closest('[data-ov]:not(body)');
    const parts = [];
    for (let e = el; e && e !== s && parts.length < 3; e = e.parentElement) {
      const classes = [...e.classList].filter((c) => !['visto', 'on', 'rv-target'].includes(c));
      parts.unshift(e.tagName.toLowerCase() + classes.map((c) => '.' + c).join('') + (e.dataset.at ? `[data-at="${e.dataset.at}"]` : ''));
    }
    return `${s.tagName.toLowerCase()}[data-ov="${s.dataset.ov}"] ` + parts.join(' > ');
  }

  function mountAnnotate(panel) {
    const bar = document.createElement('div');
    bar.id = 'rv-bar';
    bar.dataset.sinClic = '';
    bar.innerHTML = `<div class="actions">${Object.entries(ACTIONS).map(([a, l]) => `<button data-a="${a}">${l}</button>`).join('')}</div>
      <form hidden><input><button>OK</button></form>`;
    document.body.appendChild(bar);
    const form = bar.querySelector('form');
    const input = bar.querySelector('input');
    let action = null;

    bar.addEventListener('keydown', (e) => { if (e.key === 'Escape') dismiss(); e.stopPropagation(); });
    for (const t of ['click', 'mousedown', 'mouseup', 'pointerdown', 'pointerup']) bar.addEventListener(t, (e) => e.stopPropagation());
    bar.querySelector('.actions').onclick = (e) => {
      const b = e.target.closest('[data-a]');
      if (!b) return;
      action = b.dataset.a;
      if (action === 'strike') return addMark('');
      form.hidden = false;
      input.placeholder = HINTS[action];
      input.value = action === 'replace' ? target.text : '';
      input.focus();
      input.select();
    };
    form.onsubmit = (e) => { e.preventDefault(); if (input.value.trim()) addMark(input.value.trim()); };

    function addMark(withText) {
      const mark = { action, text: target.text, where: target.where, step: currentStep().at };
      if (withText) mark.with = withText;
      touch({ marks: [...marksOf(currentOv()), mark] });
      dismiss();
    }

    function dismiss() {
      bar.classList.remove('on');
      form.hidden = true;
      input.blur();
      document.querySelector('.rv-target')?.classList.remove('rv-target');
      getSelection().removeAllRanges();
      target = null;
    }

    function showAt(rect) {
      bar.classList.add('on');
      form.hidden = true;
      bar.style.left = Math.max(8, Math.min(innerWidth - bar.offsetWidth - 8, rect.left)) + 'px';
      bar.style.top = (rect.bottom + 70 < innerHeight ? rect.bottom + 8 : Math.max(8, rect.top - bar.offsetHeight - 8)) + 'px';
    }

    // Anotando, lo que se pincha en la slide es para el review: el deck no se entera (ni pasa de slide).
    for (const type of ['click', 'mousedown', 'mouseup', 'pointerdown', 'pointerup']) addEventListener(type, (e) => {
      if (!annotating || e.target.closest?.('#rv, #rv-bar, #rv-summary')) return;
      const s = currentSlide();
      if (!s || !s.contains(e.target)) return;
      e.stopImmediatePropagation();
      if (type === 'mouseup') pick(e, s);
    }, true);
    function pick(e, s) {
      setTimeout(() => {
        document.querySelector('.rv-target')?.classList.remove('rv-target');
        const sel = getSelection();
        if (!sel.isCollapsed && s.contains(sel.anchorNode)) {
          const r = sel.getRangeAt(0);
          const base = r.commonAncestorContainer.nodeType === 1 ? r.commonAncestorContainer : r.commonAncestorContainer.parentElement;
          target = { text: sel.toString().replace(/\s+/g, ' ').trim(), where: describe(base) };
          if (target.text) return showAt(r.getBoundingClientRect());
        }
        const el = e.target.closest(PIECES) || e.target;
        if (el === s) return dismiss();
        el.classList.add('rv-target');
        target = { text: el.innerText.replace(/\s+/g, ' ').trim().slice(0, 300), where: describe(el) };
        showAt(el.getBoundingClientRect());
      });
    }
    addEventListener('rv-step', dismiss);
    closeBar = dismiss;

    panel.querySelector('.annotate').onclick = () => toggleAnnotate();
    panel.querySelector('.marks').onclick = (e) => {
      const b = e.target.closest('[data-remove]');
      if (b) touch({ marks: marksOf(currentOv()).filter((_, i) => i !== +b.dataset.remove) });
    };
  }

  function toggleAnnotate(on = !annotating) {
    annotating = on;
    document.body.classList.toggle('rv-annotating', on);
    document.querySelector('#rv .annotate')?.classList.toggle('on', on);
    if (!on) closeBar();
  }

  // Vuelve a pintar las marcas de la slide con la Highlight API: el DOM del deck no se toca.
  function paintMarks() {
    const ov = currentOv();
    const marks = marksOf(ov);
    const short = (t) => esc(t.length > 70 ? t.slice(0, 70) + '…' : t);
    document.querySelector('#rv .marks').innerHTML = marks.map((m, i) => `<li><span><i>${ACTIONS[m.action]}</i> <q>${short(m.text)}</q>${m.with ? ' → ' + esc(m.with) : ''}</span>
      <button data-remove="${i}" title="Remove">×</button></li>`).join('');
    if (!window.CSS?.highlights) return;
    for (const a of Object.keys(ACTIONS)) CSS.highlights.delete('rv-' + a);
    const s = slideEl(ov);
    const groups = {};
    for (const m of marks) {
      const r = s && find(s, m.text);
      if (r) (groups[m.action] ||= []).push(r);
    }
    for (const [a, rs] of Object.entries(groups)) CSS.highlights.set('rv-' + a, new Highlight(...rs));
  }

  // El texto marcado, dentro de un solo nodo de texto; si no, el elemento más pequeño que lo contiene.
  function find(s, text) {
    if (!text) return null;
    const walker = document.createTreeWalker(s, NodeFilter.SHOW_TEXT);
    for (let n; (n = walker.nextNode());) {
      const i = n.textContent.indexOf(text);
      if (i >= 0) { const r = new Range(); r.setStart(n, i); r.setEnd(n, i + text.length); return r; }
    }
    let best = null;
    for (const el of s.querySelectorAll('*')) {
      if (el.innerText && el.innerText.replace(/\s+/g, ' ').trim().startsWith(text.slice(0, 40)) && (!best || best.contains(el))) best = el;
    }
    if (!best) return null;
    const r = new Range();
    r.selectNodeContents(best);
    return r;
  }

  // ---- Referencia, estado, envío ----

  const reference = (ov) => {
    const c = claude[ov];
    if (!c) return null;
    return { score: Math.round(((c.knowhow + c.evidence + c.impact) / 15) * 100) / 10, action: c.action };
  };

  function paintStatus() {
    const el = document.querySelector('#rv .status');
    if (!el) return;
    const done = Object.keys(notes).length;
    el.innerHTML = (justSent != null ? `Round sent: ${justSent} slide${justSent === 1 ? '' : 's'}. Claude is on it.`
      : saved ? '<b class="live">●</b> Saved to review/notes.json' : 'Only in this browser · run <code>factory review</code>')
      + ` · ${done} of ${deck.length} reviewed`;
    const panel = document.getElementById('rv');
    panel.classList.toggle('waiting', waiting);
    const b = panel.querySelector('.send');
    const n = pending().length;
    b.disabled = !n && !readOverall().trim();
    b.textContent = n ? `Send to Claude · ${n} slide${n === 1 ? '' : 's'}` : 'Send to Claude';
    b.title = n ? 'Sends every slide below at once: ' + pending().map((s) => s.num).join(', ') : '';
  }

  async function send() {
    const b = document.querySelector('#rv .send');
    b.disabled = true;
    try {
      const r = await fetch('/_factory/send', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ notes, overall: readOverall(), slides: deck.map(({ ov, num, title }) => ({ ov, num, title })) }),
      });
      const data = await r.json();
      if (!r.ok) throw new Error(data.error);
      justSent = data.slides;
      waiting = false;
      lastSent = new Date().toISOString();
      writeOverall('');
    } catch (e) {
      b.disabled = false;
      alert('Could not send: ' + e.message);
    }
    paint();
  }

  // Mientras el panel está abierto, se mira cada pocos segundos si alguien espera una ronda.
  async function checkStatus() {
    try {
      const r = await fetch('/_factory/status', { cache: 'no-store' });
      if (!r.ok || !(r.headers.get('content-type') || '').includes('json')) throw new Error();
      const st = await r.json();
      if (st.waiting && !waiting) justSent = null;
      waiting = st.waiting;
      lastSent = st.lastSent;
    } catch { waiting = false; }
    if (open) { paintStatus(); paintSummary(); }
  }
  setInterval(() => { if (open) checkStatus(); }, 4000);

  function paint() {
    if (!open) return;
    const ov = currentOv();
    const s = byOv.get(ov);
    const n = notes[ov] || {};
    const panel = document.getElementById('rv');
    panel.querySelector('.num').textContent = String(s.num).padStart(2, '0');
    panel.querySelector('.title').textContent = s.title;
    panel.querySelector('.like').classList.toggle('on', n.vote === 'like');
    panel.querySelector('.dislike').classList.toggle('on', n.vote === 'dislike');
    for (const b of panel.querySelectorAll('[data-n]')) b.classList.toggle('on', +b.dataset.n === n.score);
    const area = panel.querySelector('textarea');
    if (document.activeElement !== area) area.value = n.comment || '';
    paintMarks();
    const r = reference(ov);
    panel.querySelector('.ref').innerHTML = r
      ? `Claude: <b>${r.score}</b> · ${esc(r.action)}`
      : 'No reference score for this slide.';
    paintStatus();
    paintSummary();
  }

  function paintSummary() {
    const el = document.getElementById('rv-summary');
    if (!el?.classList.contains('on')) return;
    const area = el.querySelector('.overall textarea');
    if (area && document.activeElement === area) return;
    const ov = currentOv();
    const out = new Set(pending().map((s) => s.ov));
    const rows = deck.map((s) => {
      const n = notes[s.ov] || {};
      const r = reference(s.ov);
      const gap = r && n.score != null && Math.abs(r.score - n.score) >= 3;
      const m = n.marks?.length || 0;
      return `<tr data-ov="${s.ov}" class="${s.ov === ov ? 'current' : ''}">
        <td class="n">${String(s.num).padStart(2, '0')}</td>
        <td>${esc(s.title)}${m ? ` <span class="sub">· ${m} mark${m === 1 ? '' : 's'}</span>` : ''}${n.comment ? `<div class="sub">${esc(n.comment)}</div>` : ''}</td>
        <td class="${n.vote || ''}">${n.vote === 'like' ? 'Like' : n.vote === 'dislike' ? 'Dislike' : ''}</td>
        <td class="n ${gap ? 'gap' : ''}">${n.score ?? ''}</td>
        <td class="n">${r ? r.score : ''}</td>
        <td class="out">${out.has(s.ov) ? '●' : ''}</td></tr>`;
    }).join('');
    const n = out.size;
    el.innerHTML = `<h3>Summary</h3>
      <p>${waiting
        ? `<b>Send to Claude</b> sends every slide marked ● at once (${n} now), plus the note for the whole talk.`
        : 'Nobody is waiting for a round: run <code>factory review --wait</code> to send one.'}
        Click a row to go to the slide. Yellow: your score and Claude's are 3 or more apart.</p>
      <div class="overall ${waiting ? 'on' : ''}"><textarea placeholder="For the whole talk: what would you change overall…">${esc(readOverall())}</textarea></div>
      <table><thead><tr><th class="n">#</th><th>Slide</th><th>Vote</th><th class="n">You</th><th class="n">Claude</th><th>Send</th></tr></thead><tbody>${rows}</tbody></table>`;
  }

  async function load() {
    notes = readLocal();
    try {
      const [rn, rc] = await Promise.all([fetch('/_factory/notes', { cache: 'no-store' }), fetch('/_factory/claude.json', { cache: 'no-store' })]);
      if (rn.ok && (rn.headers.get('content-type') || '').includes('json')) {
        saved = true;
        notes = merge(await rn.json(), notes);
        save();
      }
      if (rc.ok && (rc.headers.get('content-type') || '').includes('json')) claude = await rc.json();
    } catch { saved = false; }
    await checkStatus();
    paint();
  }

  function show() {
    mount();
    open = true;
    document.getElementById('rv').hidden = false;
    paint();
  }
  function hide() {
    open = false;
    toggleAnnotate(false);
    document.getElementById('rv').hidden = true;
    document.getElementById('rv-summary').classList.remove('on');
  }

  addEventListener('rv-step', paint);
  addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === 'r' || e.key === 'R') open ? hide() : show();
    else if ((e.key === 'a' || e.key === 'A') && open) toggleAnnotate();
    else if (e.key === 'Escape' && annotating) document.getElementById('rv-bar')?.classList.contains('on') ? closeBar() : toggleAnnotate(false);
  });

  // Hay decks que montan sus slides después de cargar: se repintan las marcas cuando aparezcan.
  setTimeout(() => open && paint(), 1500);
  if (new URLSearchParams(location.search).has('review')) { show(); load(); }
  else addEventListener('keydown', function first(e) {
    if ((e.key === 'r' || e.key === 'R') && !e.metaKey && !e.ctrlKey) { load(); removeEventListener('keydown', first); }
  });
})();
