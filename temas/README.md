# Temas

La misma charla de muestra, dibujada de muchas maneras. Sirve para dos cosas: para elegir cómo se va a ver una charla antes de escribirla, y como ejemplo de lo que se puede hacer con un deck de la factory.

```bash
node bin/factory.mjs review temas                                  # el tema base, con el panel de review
node bin/factory.mjs review temas --deck deck/comic/index.html     # otro tema; sus notas van a review/comic/
# y, con cualquiera de los dos abierto, /galeria.html: la misma slide en todos los temas
node bin/factory.mjs check temas                                   # todos los temas cuentan los mismos pasos
node temas/scripts/galeria.mjs                                     # rehace la lista de la galería
```

`guion-slides.md` es la charla de muestra: dieciséis slides, una de cada tipo, con un contenido corto y neutro. Un tema es `deck/index.html` (el base) o `deck/<nombre>/index.html`, con su ficha `tema.json` al lado.

| Slide (`ov`) | Qué es | Pasos |
| --- | --- | --- |
| `portada` | El título y una línea | 1 |
| `ponente` | Quién habla: retrato, nombre y dos líneas | 1 |
| `pregunta` | Una pregunta a la sala y su respuesta | 2 |
| `lista` | Tres puntos que se revelan de uno en uno | 3 |
| `cambio` | Antes y después: lo de siempre y la mejora | 3 |
| `cifra` | Un número que lo dice todo | 2 |
| `seccion` | El cambio de parte | 1 |
| `bucle` | Un proceso de cuatro pasos, que aparecen de uno en uno | 4 |
| `columnas` | Dos columnas sin antes ni después: una cosa frente a otra | 2 |
| `codigo` | Un trozo de texto con formato y la orden que lo comprueba | 2 |
| `pasos` | Un bloque de código recorrido línea a línea, con su glosa | 3 |
| `figura` | Un diagrama con su comentario al lado | 2 |
| `frase` | Una frase, sola | 1 |
| `sangre` | Una imagen a toda la slide, con su rótulo | 1 |
| `vivo` | Algo vivo dentro de la slide, con su plan B | 2 |
| `cierre` | Tres cosas para llevar, y gracias | 2 |

## Usar un tema en una charla

```bash
node bin/factory.mjs temas                                              # cuáles hay
node bin/factory.mjs new ../mi-charla --name "Mi charla" --tema plano   # una charla nueva con ese aspecto
```

La charla nueva lleva el deck del tema en `deck/index.html`, con su CSS y su JS, solo las fuentes que usa, la página de ejemplo de la slide en vivo y el guion de la charla de muestra. No depende de este repo para verse.

Las dieciséis slides son el patrón de cada tipo. Para una slide de tu charla, copia la `<section>` del tipo que toque, cámbiale el `data-ov` y el contenido, y escribe en el guion lo que dices en ella. Cuando ya no hagan falta, las de muestra se quitan del deck y del guion a la vez.

Lo que un tema no da: el dibujo de cada slide de tu charla. En los temas hechos de piezas sueltas (cómic, museo, cartel, terminal) copiar y cambiar el texto suele bastar. En los que son un solo dibujo (metro, mapa, anillos, lazo, constelación, barro) una slide nueva pide dibujar su parte.

## Una charla de código

`node bin/factory.mjs temas --codigo` dice qué temas valen para enseñar código y por qué; en la galería es un filtro. Cada `tema.json` lo lleva en `codigo`: `bien` (cabe un bloque a todo el ancho y nada compite con él), `corto` (solo un fragmento) o `no`.

Todos los temas cargan `piezas.js` y `piezas.css`, con cuatro piezas que se escriben en HTML, sin JS. `deck/piezas.html` tiene un ejemplo de cada una para copiar.

| Pieza | Qué hace |
| --- | --- |
| `pz-codigo` | Código coloreado. Con un clic se enciende un trozo o el código se convierte en otro: las líneas que siguen, viajan |
| `pz-terminal` | Una terminal grabada: teclea la orden y saca la respuesta. No ejecuta nada |
| `pz-zoom` | Se acerca a un trozo de una captura o de un vídeo y oscurece el resto |
| `pz-traza` | La cascada de spans de una petición |

Cada pieza lleva dentro sus estados, uno por clic, en `<script type="text/plain" data-at="N">`: el texto va tal cual, sin escapar los `<`, y el `check` cuenta esos clics como los demás.

```html
<div class="pz-terminal" data-titulo="biblioteca">
<script type="text/plain">$ node --test</script>
<script type="text/plain" data-at="1" data-sigue>
✔ presta un libro
✖ no presta el cuarto
</script>
<script type="text/plain" data-at="2" data-foco="3"></script>
</div>
```

- **La medida la pone la slide.** La pieza ocupa su sitio y la letra se cambia con `font-size` en la propia pieza (34 px de serie, nunca menos de 28). Si algo no cabe, lo dice la consola del navegador con la slide y el clic.
- **Los colores son suyos**, un panel oscuro que se lee en cualquier tema. Se cambian con las variables `--pz-…` de `piezas.css`.
- **Grabada o de verdad.** `pz-terminal` enseña lo que tú pegas, así que pega una salida real. Para lanzar la orden en directo está `terminal.html` (README de la factory).
- **Una captura es una foto.** Antes de usarla en `pz-zoom`, mira que no lleve nombres, correos ni direcciones que no deban salir.

## Un tema nuevo

1. Copia `deck/index.html` a `deck/<nombre>/index.html` y cambia el dibujo. Las rutas a lo común suben un nivel: `../motor.js`, `../piezas.js`, `../piezas.css`, `../assets/…`, `../vivo.html`.
2. Mantén el contrato del motor: `<div id="escena">` de 1920×1080, una `<section class="s" data-ov="…">` por slide, `data-at="N"` en lo que aparece con el clic N, `<aside id="notas">`, el bloque `GUION` y `motor.js` al final.
3. Mismas slides y mismos pasos que la tabla. El contenido de cada slide es el de la charla de muestra, con las palabras que el tema necesite: un tema puede contarlo como un cómic o como un mapa, pero cuenta lo mismo.
4. Escribe `deck/<nombre>/tema.json`: `titulo`, `idea` (una línea), `origen`, `cuando` (para qué charla encaja), `codigo` (si vale para enseñar código: `vale` y `por`) y `fuentes`. Si el tema es en tres dimensiones, también `tresd`: por qué le sienta bien.
5. `node temas/scripts/sync-deck.mjs deck/<nombre>/index.html`, `node bin/factory.mjs check temas` y `node temas/scripts/galeria.mjs`.

## Reglas de un tema

- **Se lee desde el fondo de una sala.** A 1920×1080, ningún texto que haya que leer baja de 28 px.
- **Sin red.** Las fuentes son ficheros `woff2` con licencia abierta en `deck/assets/`, no enlaces. Ni imágenes de fuera, ni CDN.
- **Nada privado ni de un evento.** Los temas son públicos: ni nombres de charlas, de personas o de empresas, ni fechas, ni marcas.
- **El texto de quien habla no va en el deck.** Va en el guion; el `sync` lo lleva a las notas.
- **Una terminal en la slide** es el mismo `.marco` con `data-src="../terminal.html?orden=<nombre>"`: lanza una orden de `talk.json` y vale en Windows, macOS y Linux (README de la factory, «Una terminal en la slide»). La charla de muestra declara `version`.
- **La slide `vivo` lleva un `.marco` con `data-src`** a `../vivo.html` (acepta `?fondo=&tinta=&acento=` en hexadecimal, sin almohadilla) y un `.planb` dentro, que se ve si lo de dentro no responde.
- **La sección también lleva `data-at`.** El motor pone en cada `.s` el paso en el que está. Un tema que esconde o desplaza lo que lleva `[data-at]` lo limita a lo de dentro (`.s [data-at]`), o moverá la slide entera.
- **Código por pasos.** En la slide `pasos` cada línea del bloque es un `.l`, y las que se quedan encendidas con el clic N llevan `.fN`. El motor deja el paso en la sección (`data-at`), así que el tema las enciende con `.s[data-at="N"] .l.fN`. No hace falta JS.
- **Las imágenes se cambian.** `ponente` lleva un `.retrato` y `sangre` un `.foto`, con un dibujo de muestra dentro. El tema encaja y trata igual un `<img>` puesto en su lugar (`object-fit:cover` y su filtro, si lo tiene), y el rótulo se lee sobre cualquier foto.
- **Lo apagado no se ve.** Lo que aparece con un clic se enseña con `visibility:inherit`, no con `visible`: un `visible` se ve también con su slide apagada, encima de las demás. Lo mira un test.
- **En tres dimensiones, el texto se queda quieto.** Los temas en 3D (baraja, vidriera, museo, maqueta y espacio) son CSS y lienzo, sin librerías. Lo que hay que leer va en el plano de la pantalla y se mece el punto de vista (`perspective-origin`), no la slide. Con `prefers-reduced-motion` no se mueve nada. Dos cosas que rompen el 3D: una opacidad o un filtro en la slide, que la aplana, y una sombra difusa que atraviesa otra pieza, que la parte.
- **Un tema, una idea.** Lo que lo distingue tiene que verse en la portada y sostenerse en todas las slides.
