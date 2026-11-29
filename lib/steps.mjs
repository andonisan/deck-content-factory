// Los pasos de un deck, leídos de su HTML: el `const STEPS = [...]` que escribe el sync de cada charla.
// Vale para el formato del motor ({ ov, at, t }) y para el de Claude Design ({ ov, name }, sin at).
// Devuelve [{ ov, at, title }], con at contado dentro de cada slide cuando el deck no lo dice.

export function loadSteps(html) {
  const start = html.indexOf('const STEPS = [');
  if (start < 0) throw new Error('El deck no tiene «const STEPS = [»: no cumple el contrato del README.');
  const from = html.indexOf('[', start);
  const raw = JSON.parse(html.slice(from, closing(html, from) + 1));
  const seen = new Map();
  return raw.map((s) => {
    const at = s.at ?? (seen.has(s.ov) ? seen.get(s.ov) + 1 : 0);
    seen.set(s.ov, at);
    return { ov: s.ov, at, title: String(s.t ?? s.name ?? s.ov) };
  });
}

// El corchete que cierra el que abre en `from`, sin contar los que van dentro de cadenas.
function closing(text, from) {
  let depth = 0;
  let quote = null;
  for (let i = from; i < text.length; i++) {
    const c = text[i];
    if (quote) {
      if (c === '\\') i++;
      else if (c === quote) quote = null;
      continue;
    }
    if (c === '"' || c === "'") quote = c;
    else if (c === '[' || c === '{') depth++;
    else if (c === ']' || c === '}') { depth--; if (depth === 0) return i; }
  }
  throw new Error('El array STEPS del deck no se cierra.');
}
