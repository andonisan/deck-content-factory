# deck-content-factory

El factor común de las charlas: el guion que manda, el deck que lo enseña y un review en el propio deck para mejorarlo en rondas con un agente. Cada charla vive en su repo; aquí está lo que comparten y una plantilla para empezar una nueva.

| Carpeta | Qué es |
| --- | --- |
| `review/` | El review: `server.mjs` sirve el deck de una charla y le inyecta `client.js`, el panel. |
| `lib/steps.mjs` | Lee los pasos de cualquier deck (su `const STEPS`). |
| `bin/factory.mjs` | La orden `factory`. |
| `lib/protege.mjs` | Cifra un sitio ya construido para publicarlo con contraseña (`factory protege`). |
| `test/` | Los tests: `npm test`. |
| `template/` | Una charla nueva: guion, deck con `motor.js`, el sync y `talk.json`. |
| `skills/deck-review/` | La skill del plugin de Claude Code. |

Cada charla vive en su repo, con su `talk.json` y las órdenes `review` y `review:wait`, que llaman a `bin/factory.mjs` en `../deck-content-factory` (o en la ruta de `DECK_FACTORY`). Si tienes varias, dales un `reviewPort` distinto a cada una para poder tenerlas abiertas a la vez.

`examples/` no está en git: ahí van copias de charlas de verdad para probar la factory en local, y esas charlas no son públicas. La plantilla sirve de ejemplo público.

## Órdenes

```bash
node bin/factory.mjs review <charla>          # el deck con el panel, abierto en http://127.0.0.1:2031/?review
node bin/factory.mjs review <charla> --wait   # lo mismo, y espera la ronda: la devuelve en JSON
node bin/factory.mjs review <charla> --no-open  # sin abrir el navegador
node bin/factory.mjs sync <charla>            # el guion pasa al deck
node bin/factory.mjs check <charla>           # falla si el deck y el guion no coinciden
node bin/factory.mjs steps <charla>           # las slides y los pasos que ve el review
node bin/factory.mjs new <carpeta> --name "…" # una charla nueva desde template/
node bin/factory.mjs protege <sitio> [--out <carpeta>]  # el sitio ya construido, cifrado para publicarlo con contraseña ($DECK_PASSWORD)
```

El review abre el navegador solo, como Plannotator (`open` en macOS, `xdg-open` en Linux, `start` en Windows). No lo abre con `--no-open`, con `DECK_FACTORY_NO_OPEN=1` ni si está definida `CI`. El puerto de `--port` o de `reviewPort` es el preferido: si está ocupado (otro review, otra charla), usa el siguiente libre hasta 20 más allá y, si no, el que dé el sistema. La URL de verdad sale siempre por la salida de error; con `--wait`, stdout queda solo para la ronda.

Con `npm link` (o `pnpm link --global`) en este repo, `factory` queda como orden. `pnpm check` comprueba la plantilla y, si los hay, los ejemplos de `examples/`.

### Como paquete, con npx

No tiene dependencias, así que el paquete es solo esto: `bin/`, `lib/`, el review, `template/` y este README (unos 70 kB; `examples/` no va). Las dos órdenes, `deck-content-factory` y `factory`, son la misma.

```bash
npm pack                                                                 # deck-content-factory-0.2.0.tgz
npx -y --package=./deck-content-factory-0.2.0.tgz deck-content-factory review <charla>
npx -y github:andonisan/deck-content-factory review <charla>
npx -y deck-content-factory review <charla>                              # cuando esté publicado
```

`"private": true` impide publicarlo por error; para publicarlo en npm hay que quitarlo.

### Como plugin de Claude Code

`skills/deck-review/SKILL.md` hace con el review lo que las skills de Plannotator con `plannotator annotate`: al escribir `/deck-content-factory:deck-review` en la carpeta de una charla, lanza `npm run -s review:wait`, que abre el deck en el navegador, y, cuando llega la ronda, le dice al agente cómo aplicarla (guion, deck, `sync`, `check`). Acepta `--port N` (el preferido; si está ocupado, usa otro y lo dice). Solo la lanza una persona (`disable-model-invocation`).

El repo es a la vez el plugin (`.claude-plugin/plugin.json`) y su marketplace (`.claude-plugin/marketplace.json`):

```bash
claude plugin marketplace add andonisan/deck-content-factory
claude plugin install deck-content-factory@deck-content-factory
```

Claude Code instala una copia, no el repo: un cambio en la skill no llega hasta que se sube `version` en `plugin.json` y se hace `claude plugin update deck-content-factory@deck-content-factory`. La copia lleva `examples/` (unos 13 MB).

## El bucle

1. **El texto** se escribe en `guion-slides.md`: capítulos con sus minutos, una slide por título con su `ov` y una línea en negrita por cada clic.
2. **El diseño** va en el deck. `factory sync` lleva el guion a sus notas y `factory check` falla si los clics del guion y los del diseño no coinciden.
3. **El review**: `factory review <charla> --wait` y se abre `?review`. Por cada slide:
   - **Like** o **Dislike**, un **score** del 0 al 10 y un comentario.
   - **Annotate slide** (tecla A): seleccionas un texto o pinchas un elemento y eliges **Strike**, **Replace**, **Add** o **Comment**, como en Plannotator. Las marcas se pintan sobre la slide sin tocar el HTML.
   - Al lado, la nota de referencia si la charla tiene `review/claude.json`.

   **Send to Claude** manda de una vez todas las slides tocadas desde la ronda anterior, más un comentario para toda la charla. Quien lanzó `--wait` recibe la ronda como una línea JSON y la aplica: cambia el guion o el diseño, sincroniza y vuelve a lanzar `--wait`.

R abre y cierra el panel. Summary enseña todas las slides, tu score frente al de referencia y, con ●, las que irán en el próximo envío.

## La ronda

```json
{ "decision": "sent", "talk": "…", "sent": "…", "since": "…", "overall": "…",
  "slides": [{ "num": 8, "ov": "experimento", "title": "El experimento",
    "vote": "like", "score": 9, "comment": "…",
    "marks": [{ "action": "replace", "text": "El mismo apaño", "with": "Lo que ya hay se copia",
      "where": "section[data-ov=\"experimento\"] h2", "step": 3 }],
    "reference": { "score": 9.3, "action": "Se queda." } }],
  "reviewed": 3, "total": 55, "file": "…/review/rounds/….json" }
```

`action` es `strike`, `replace`, `add` o `comment`; `with` es el texto nuevo o lo que falta; `where`, por dónde buscarlo en el HTML; `step`, el clic en el que estaba la slide.

En la charla se quedan `review/notes.json` (lo evaluado hasta ahora) y `review/rounds/` (cada ronda enviada, tal cual).

## El contrato de un deck

El review no depende del motor del deck. Le basta con tres cosas:

1. **Los pasos**, en un `const STEPS = [...]` dentro del HTML, con `ov` en cada paso y `t` o `name` como título. Es lo que escriben los dos sync que hay.
2. **Cada slide**, en un elemento con su `data-ov`.
3. **El paso actual**, en la URL como `#s<n>`. En `talk.json`, `hashBase` dice si `n` empieza en 1 (motor.js) o en 0 (Claude Design), y `jump` cómo saltar: `hash` si el deck escucha `hashchange`, `reload` si solo lo lee al cargar.

```json
{ "name": "…", "deck": "deck/index.html", "sync": "scripts/sync-deck.mjs",
  "hashBase": 1, "jump": "hash", "reviewPort": 2031 }
```

Todo es opcional; esos son los valores por defecto.

## La referencia

`review/claude.json` es una evaluación previa, slide a slide, para comparar con la tuya: `knowhow` (si te llevas algo que aplicar), `evidence` (si lo respalda una demo, un dato propio o una historia vivida) e `impact` (si la frase se recuerda), del 1 al 5, y `action`, qué hacer con la slide. El panel la pasa a 0–10. Sin ese fichero, el review funciona igual, sin referencia.

## Publicar con contraseña

`factory protege` cifra un sitio estático ya construido (la carpeta que se sube a GitHub Pages) para que lo publicado solo se lea con una contraseña.

```bash
read -rs DECK_PASSWORD && export DECK_PASSWORD     # así no queda en el historial
node bin/factory.mjs protege dist                  # en el sitio: dist queda cifrado
node bin/factory.mjs protege dist --out publica    # o en otra carpeta, y dist no se toca
node bin/factory.mjs protege dist --password-env OTRA --cifra json,cast,md,txt
```

En GitHub Actions, la contraseña va como secret, después del build y antes de subir el artefacto de Pages:

```yaml
- run: npx -y github:andonisan/deck-content-factory protege dist
  env:
    DECK_PASSWORD: ${{ secrets.DECK_PASSWORD }}
```

- **La contraseña** solo se lee del entorno: `DECK_PASSWORD`, u otra variable con `--password-env`. Si falta, la orden falla. No se acepta como argumento (se vería en `ps` y en el historial) y no se escribe en ningún fichero ni en la salida.
- **Cada página HTML** (`.html`, `.htm`) se cambia por una página de desbloqueo que lleva dentro el original cifrado. Con la contraseña buena lo descifra y lo pone en su lugar con `document.write`: la URL, el `#s<n>` del deck y las rutas relativas no cambian, y los scripts de la página corren como siempre, `DOMContentLoaded` y `load` incluidos. Con una mala dice «Contraseña incorrecta». La página de desbloqueo sigue el modo claro u oscuro del sistema, cabe en un móvil, no lleva el título del original y pide no indexarse.
- **Se pide una vez por pestaña.** Todo el sitio se cifra con la misma sal y la misma clave, y la clave derivada (nunca la contraseña) se guarda en `sessionStorage`: las demás páginas y los iframes del mismo sitio se abren solos. Al cerrar la pestaña se olvida.
- **Los ficheros que enseñan contenido**, por defecto `.json`, `.cast` y `.md` (otros con `--cifra`), se cifran en la misma ruta, con `DCF1` delante. Había dos maneras de leerlos: meterlos dentro de la página que los usa, o dejarlos aparte y descifrarlos al pedirlos. La primera obliga a saber qué página pide qué fichero; la segunda no, y es la elegida. La página descifrada lleva al principio un cargador que cambia `window.fetch` por `window.deckFetch`: hace el mismo `fetch` y, si la respuesta es del mismo origen, de una extensión cifrada y empieza por `DCF1`, la descifra y devuelve un `Response` normal. El deck no cambia: sigue con su `fetch('talk.json')`. Lo que no pasa por `fetch` (un `XMLHttpRequest`, un `<img>`, un `<link>`, un `import`) no se descifra; un deck que lea así un fichero cifrado tiene que pasarse a `fetch` o a `window.deckFetch`.
- **Lo demás se copia tal cual**: JS, CSS, imágenes, fuentes, vídeo. La orden dice cuántos ficheros de cada tipo quedan sin cifrar.
- **La criptografía** es la de WebCrypto, la misma en Node y en el navegador, sin dependencias: PBKDF2-SHA256 con 600 000 iteraciones y una sal aleatoria de 16 bytes, nueva en cada publicación, que da una clave AES-GCM de 256 bits; cada fichero lleva su IV aleatorio de 12 bytes. WebCrypto solo existe en HTTPS o en `localhost`: GitHub Pages sirve en HTTPS.
- **Rehacer.** Se cifra en una carpeta temporal y se cambia al final: un fallo a medias no deja el sitio medio cifrado. Sobre un sitio ya cifrado falla, para no cifrar dos veces. Con `--out`, solo escribe en una carpeta vacía o en una que creó antes (lleva `.deck-protegido`), y la rehace entera. Cada publicación lleva sal nueva, así que se vuelve a pedir la contraseña.

**Lo que esconde y lo que no.** Esconde el sitio publicado de quien llega por casualidad o por un enlace: sin la contraseña solo ve la página de desbloqueo, los nombres de los ficheros y lo que no se cifra. **No esconde el repo de origen**: si el repo que se construye es público, todo está ahí en claro, y en una cuenta gratuita GitHub Pages solo publica repos públicos. Tampoco es un control de acceso: quien tiene la contraseña puede guardar lo descifrado y pasarlo; la contraseña no se puede retirar (lo ya descargado se sigue abriendo con la vieja, aunque se publique con otra); y quien descargue las páginas puede probar contraseñas sin límite en su máquina: las 600 000 iteraciones lo hacen lento, no imposible, así que mejor una contraseña larga.

## Seguridad

El servidor solo escucha en `127.0.0.1` y solo acepta escrituras que vengan de la propia página: el origen se comprueba contra el puerto que de verdad ocupa, aunque no sea el preferido. Sirve la carpeta del deck y nada más.

## Licencia

MIT, en [`LICENSE`](LICENSE). `package.json` sigue con `"private": true`: por ahora el paquete no se publica en npm, se usa desde GitHub (`npx -y github:andonisan/deck-content-factory`) o en local.
