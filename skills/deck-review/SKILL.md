---
name: deck-review
description: Abre el deck de la charla con el panel de review de deck-content-factory, espera la ronda que manda quien da la charla y la aplica al guion y al deck.
argument-hint: "[--port N]"
allowed-tools: Bash(npm run -s review:wait:*), Bash(npm run -s sync:*), Bash(npm run -s check:*)
disable-model-invocation: true
---

# Deck review

Se lanza desde la carpeta de una charla que use deck-content-factory: con su `talk.json` y las órdenes `review:wait`, `sync` y `check` en su `package.json`. La orden de abajo abre el deck con el panel en el navegador, sola, y se queda esperando hasta que pulsan **Send to Claude**. La URL sale en la salida de error (`http://127.0.0.1:<puerto>/?review`): si el puerto preferido estaba ocupado, es otro, y lo avisa.

## La ronda

!`npm run -s review:wait -- $ARGUMENTS`

## Tu tarea

La salida de arriba es una de estas:

1. **Una línea JSON con `"decision": "sent"`.** Es la ronda; aplícala como se explica abajo.
2. **Un error.** Dilo con la frase justa y para:
   - Sin `review:wait` en `package.json`: la carpeta no usa deck-content-factory; el README de deck-content-factory explica el `talk.json` y las órdenes.
   - Un puerto ocupado ya no es un error: el review usa otro libre y lo dice en la salida de error. Si quien da la charla no ve el navegador, pásale esa URL.
   - No encuentra `bin/factory.mjs`: deck-content-factory no está al lado de la charla; se apunta con la variable `DECK_FACTORY`.
3. **Se pasó a segundo plano o se cortó por tiempo antes de que llegara la ronda.** Dilo. Si piden seguir, vuelve a lanzar `npm run -s review:wait` con `run_in_background` y `timeout: 7200000`; lo evaluado no se pierde, está en `review/notes.json`.

### Cómo se aplica una ronda

Antes de tocar nada, lee las reglas de la charla (`AGENTS.md` o `CLAUDE.md`): mandan sobre esto.

- **El texto se cambia en `guion-slides.md`**, que es la fuente; nunca en las notas del deck, que el sync reescribe. **El diseño**, en el deck (`deck/index.html` o lo que diga `talk.json`).
- **Slide a slide, en orden.** Cada una trae `num`, `ov`, `title`, `vote`, `score`, `comment`, `marks` y, si la hay, `reference`.
- **Las marcas** traen el texto exacto (`text`), dónde está (`where`, un selector) y el clic (`step`):
  - `strike`: quita ese texto.
  - `replace`: pon `with` en su lugar.
  - `add`: falta `with` junto a ese texto o elemento.
  - `comment`: una indicación sobre ese texto; aplícala si es concreta, y si no, proponla.
  Busca `text` en el guion y en el deck; si sale en los dos, cambia los dos.
- **`comment`, `vote` y `score`** son la opinión sobre la slide entera. Un comentario concreto se aplica; un dislike o un score bajo sin nada concreto no autoriza a reescribir la slide: propón qué cambiarías y deja la decisión.
- **`overall`** es para toda la charla: aplícalo si es concreto, y si no, propónlo.
- **Lo que no se inventa:** cifras, datos o citas que no estén en la ronda o en la charla. Si una marca pide un dato que no tienes, márcalo como pendiente según las reglas de la charla.
- Si una marca no se puede aplicar (no aparece el texto, choca con una regla de la charla), no la fuerces: dilo.

### Si la charla lleva un tema

Una charla creada con `factory new --tema <nombre>` lo dice en su `talk.json` (`"tema"`). Su deck nació con la charla de muestra: dieciséis slides, una de cada tipo (`portada`, `ponente`, `pregunta`, `lista`, `cambio`, `cifra`, `seccion`, `bucle`, `columnas`, `codigo`, `pasos`, `figura`, `frase`, `sangre`, `vivo`, `cierre`), dibujadas con los recursos de ese tema. Esas dieciséis son el patrón.

- **Una slide nueva, o rehacer una, se hace copiando el patrón de su tipo.** Elige el tipo que más se parezca a lo que pide la ronda (una comparación es `cambio`, un dato es `cifra`, una secuencia es `bucle`…), copia su `<section>`, cámbiale el `data-ov` y pon el contenido de la charla. Si la ronda dice «como la de antes y después», es eso.
- **Si el patrón ya no está en el deck** porque se quitó, está en la factory: `temas/deck/<tema>/index.html`, en `../deck-content-factory` o en la ruta de `DECK_FACTORY`. Al copiarlo de allí, las rutas `../assets/`, `../motor.js` y `../vivo.html` pierden el `../`.
- **Los clics van con el guion.** El patrón trae sus `data-at`; si la slide de la charla tiene otros pasos, ajusta los dos: una línea en negrita en el guion por cada clic y el `data-at` que le toca en el deck.
- **Dentro del vocabulario del tema.** Usa sus clases, sus colores y sus fuentes; no añadas una caja o un color que el tema no tiene. Si lo que pide la ronda no cabe en ningún patrón, propón cómo lo resolvería el tema y deja la decisión.
- **En los temas que son un solo dibujo** (un plano de metro, un mapa, unos anillos, una cinta), una slide nueva suele pedir un trozo nuevo de ese dibujo: dilo en el resumen, porque es más trabajo que cambiar un texto.
- **Las slides de muestra se quitan cuando ya no hacen falta,** del deck y del guion a la vez, para que `check` siga pasando.

Después:

1. `npm run -s sync` y `npm run -s check`. Si `check` falla porque los clics del guion y del deck no coinciden, arréglalo antes de seguir.
2. Resume por slide qué has cambiado, qué no y por qué. Incluye la ruta de la ronda (`file`).
3. No hagas commit ni borres la ronda: `review/rounds/` es el registro de lo que se pidió.
4. Para la siguiente ronda, `/deck-content-factory:deck-review` otra vez.
