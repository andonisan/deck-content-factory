# deck-content-factory

El factor común de las charlas: el guion que manda, el deck que lo enseña y un review en el propio deck para mejorarlo en rondas con un agente. Cada charla vive en su repo; aquí está lo que comparten y una plantilla para empezar una nueva.

| Carpeta | Qué es |
| --- | --- |
| `review/` | El review: `server.mjs` sirve el deck de una charla y le inyecta `client.js`, el panel. |
| `lib/steps.mjs` | Lee los pasos de cualquier deck (su `const STEPS`). |
| `lib/ordenes.mjs` | Lanza las órdenes que una charla declara, igual en Windows, macOS y Linux. |
| `bin/factory.mjs` | La orden `factory`. |
| `template/` | Una charla nueva: guion, deck con `motor.js`, el sync y `talk.json`. |
| `temas/` | La misma charla de muestra dibujada de muchas maneras (cómic, museo, metro, plano…), con una galería para compararlas. `temas/README.md` dice cómo se añade una. |
| `skills/deck-review/` | La skill del plugin de Claude Code. |

Cada charla vive en su repo, con su `talk.json` y las órdenes `review` y `review:wait`, que llaman a `bin/factory.mjs` en `../deck-content-factory` (o en la ruta de `DECK_FACTORY`). Si tienes varias, dales un `reviewPort` distinto a cada una para poder tenerlas abiertas a la vez.

`examples/` no está en git: ahí van copias de charlas de verdad para probar la factory en local, y esas charlas no son públicas. La plantilla sirve de ejemplo público.

## Órdenes

```bash
node bin/factory.mjs review <charla>          # el deck con el panel, abierto en http://127.0.0.1:2031/?review
node bin/factory.mjs review <charla> --wait   # lo mismo, y espera la ronda: la devuelve en JSON
node bin/factory.mjs review <charla> --no-open  # sin abrir el navegador
node bin/factory.mjs review <charla> --deck deck/<nombre>/index.html   # otro deck de la charla; sus notas van a review/<nombre>/
node bin/factory.mjs sync <charla>            # el guion pasa al deck
node bin/factory.mjs check <charla>           # falla si el deck y el guion no coinciden
node bin/factory.mjs steps <charla>           # las slides y los pasos que ve el review
node bin/factory.mjs new <carpeta> --name "…" # una charla nueva desde template/
node bin/factory.mjs new <carpeta> --tema comic  # lo mismo, con el aspecto de un tema de temas/
node bin/factory.mjs temas                    # los temas que hay, con su idea en una línea
node bin/factory.mjs temas --codigo           # los que valen para enseñar código, y por qué
```

El review abre el navegador solo, como Plannotator (`open` en macOS, `xdg-open` en Linux, `start` en Windows). No lo abre con `--no-open`, con `DECK_FACTORY_NO_OPEN=1` ni si está definida `CI`. El puerto de `--port` o de `reviewPort` es el preferido: si está ocupado (otro review, otra charla), usa el siguiente libre hasta 20 más allá y, si no, el que dé el sistema. La URL de verdad sale siempre por la salida de error; con `--wait`, stdout queda solo para la ronda.

Con `npm link` (o `pnpm link --global`) en este repo, `factory` queda como orden. `pnpm check` comprueba la plantilla y, si los hay, los ejemplos de `examples/`.

### Como paquete, con npx

No tiene dependencias, así que el paquete es solo esto: `bin/`, `lib/`, el review, `template/`, `temas/` y este README (cerca de 1 MB, casi todo las fuentes de los temas; `examples/` no va). Las dos órdenes, `deck-content-factory` y `factory`, son la misma.

```bash
npm pack                                                                 # deck-content-factory-0.3.0.tgz
npx -y --package=./deck-content-factory-0.3.0.tgz deck-content-factory review <charla>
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

## Temas

`temas/` es una charla de muestra, corta y neutra, con una slide de cada tipo (portada, ponente, pregunta, lista que se revela, antes y después, cifra, cambio de parte, proceso, dos columnas, código, código línea a línea, figura comentada, frase, imagen a sangre, algo en vivo y cierre). Cada tema la dibuja a su manera en `temas/deck/<nombre>/`, con las mismas slides y los mismos pasos, así que se pueden comparar de verdad.

```bash
node bin/factory.mjs review temas          # y en el navegador, /galeria.html
```

La galería enseña la misma slide en todos los temas a la vez. Para puntuar uno con el panel, `--deck deck/<nombre>/index.html`. Para empezar una charla con uno:

```bash
node bin/factory.mjs temas                                   # cuáles hay
node bin/factory.mjs new ../mi-charla --name "Mi charla" --tema metro
```

La charla nueva lleva el deck del tema, sus fuentes y la charla de muestra entera, guion incluido, así que `check` pasa desde el primer momento. Las dieciséis slides de muestra son el patrón de cada tipo: para una slide tuya, copia la `<section>` del tipo que más se le parezca, cámbiale el `data-ov` y el contenido, y escribe su texto en el guion. Un tema da el aspecto y un ejemplo de cada tipo de slide; el dibujo de cada slide de tu charla sigue siendo trabajo de diseño, sobre todo en los temas que son un solo dibujo (metro, mapa, anillos, lazo).

Para enseñar código, todos los temas traen cuatro piezas que se escriben en HTML: código que cambia de un clic a otro, una terminal grabada, un zoom sobre una captura o un vídeo y la traza de una petición. Los ejemplos están en `temas/deck/piezas.html` y cómo se usan, en `temas/README.md`.

## Una terminal en la slide

Una charla declara en `talk.json` las órdenes que se pueden lanzar desde el deck, y una slide las enseña con `terminal.html?orden=<nombre>` dentro de su `.marco`:

```json
"ordenes": {
  "version": "node --version",
  "tests": { "default": "npm test", "win32": "npm.cmd test", "cwd": "../app", "max": 60 }
}
```

```html
<div class="marco" data-at="1" data-src="terminal.html?orden=tests&amp;fondo=0b1410&amp;tinta=d7ffe0&amp;acento=39ff88"></div>
```

- **Vale en Windows, macOS y Linux.** La orden corre en la shell de cada sistema (`cmd` o `sh`), sin dependencias que compilar. Si el texto cambia de un sistema a otro, se da uno por sistema (`win32`, `darwin`, `linux`) y `default` para el resto. El CI lo prueba en los tres.
- **Solo corre lo declarado.** La página manda el nombre; el texto lo pone `talk.json`. Lo que no está ahí no corre.
- **Lleva su plan B.** Cada vez que una orden sale bien, lo que escribió se guarda en `deck/grabaciones/<nombre>.json`. Con el deck abierto sin `factory review`, la slide reproduce esa grabación y lo dice.
- **No es una terminal de verdad.** Pinta colores y da el código de salida, pero no hay teclado: sirve para lo que escribe y termina (un test, un check, un build), no para lo que pregunta o pinta la pantalla entera. `max` son los segundos que puede durar (120 si no se dice); al pasar de slide o cerrar el servidor, la orden se para.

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

## Seguridad

El servidor solo escucha en `127.0.0.1` y solo acepta escrituras que vengan de la propia página: el origen se comprueba contra el puerto que de verdad ocupa, aunque no sea el preferido. Sirve la carpeta del deck y nada más. No atiende peticiones que lleguen con otro nombre de máquina que `127.0.0.1` o `localhost`. De órdenes, lanza solo las que la charla declara en `talk.json` y solo cuando lo pide la propia página: quien puede editar ese fichero ya puede ejecutar en la máquina, así que no abre nada nuevo.

## Licencia

MIT, en [`LICENSE`](LICENSE). `package.json` sigue con `"private": true`: por ahora el paquete no se publica en npm, se usa desde GitHub (`npx -y github:andonisan/deck-content-factory`) o en local.
