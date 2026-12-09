# Temas

La misma charla de muestra, dibujada de muchas maneras. Sirve para dos cosas: para elegir cómo se va a ver una charla antes de escribirla, y como ejemplo de lo que se puede hacer con un deck de la factory.

```bash
node bin/factory.mjs review temas                                  # el tema base, con el panel de review
node bin/factory.mjs review temas --deck deck/comic/index.html     # otro tema; sus notas van a review/comic/
# y, con cualquiera de los dos abierto, /galeria.html: la misma slide en todos los temas
node bin/factory.mjs check temas                                   # todos los temas cuentan los mismos pasos
node temas/scripts/galeria.mjs                                     # rehace la lista de la galería
```

`guion-slides.md` es la charla de muestra: nueve slides, una de cada tipo, con un contenido corto y neutro. Un tema es `deck/index.html` (el base) o `deck/<nombre>/index.html`, con su ficha `tema.json` al lado.

| Slide (`ov`) | Qué es | Pasos |
| --- | --- | --- |
| `portada` | El título y una línea | 1 |
| `pregunta` | Una pregunta a la sala y su respuesta | 2 |
| `cambio` | Antes y después: lo de siempre y la mejora | 3 |
| `cifra` | Un número que lo dice todo | 2 |
| `bucle` | Un proceso de cuatro pasos, que aparecen de uno en uno | 4 |
| `codigo` | Un trozo de texto con formato y la orden que lo comprueba | 2 |
| `frase` | Una frase, sola | 1 |
| `vivo` | Algo vivo dentro de la slide, con su plan B | 2 |
| `cierre` | Tres cosas para llevar, y gracias | 2 |

## Un tema nuevo

1. Copia `deck/index.html` a `deck/<nombre>/index.html` y cambia el dibujo. Las rutas a lo común suben un nivel: `../motor.js`, `../assets/…`, `../vivo.html`.
2. Mantén el contrato del motor: `<div id="escena">` de 1920×1080, una `<section class="s" data-ov="…">` por slide, `data-at="N"` en lo que aparece con el clic N, `<aside id="notas">`, el bloque `GUION` y `motor.js` al final.
3. Mismas slides y mismos pasos que la tabla. El contenido de cada slide es el de la charla de muestra, con las palabras que el tema necesite: un tema puede contarlo como un cómic o como un mapa, pero cuenta lo mismo.
4. Escribe `deck/<nombre>/tema.json`: `titulo`, `idea` (una línea), `origen`, `cuando` (para qué charla encaja) y `fuentes`.
5. `node temas/scripts/sync-deck.mjs deck/<nombre>/index.html`, `node bin/factory.mjs check temas` y `node temas/scripts/galeria.mjs`.

## Reglas de un tema

- **Se lee desde el fondo de una sala.** A 1920×1080, ningún texto que haya que leer baja de 28 px.
- **Sin red.** Las fuentes son ficheros `woff2` con licencia abierta en `deck/assets/`, no enlaces. Ni imágenes de fuera, ni CDN.
- **Nada privado ni de un evento.** Los temas son públicos: ni nombres de charlas, de personas o de empresas, ni fechas, ni marcas.
- **El texto de quien habla no va en el deck.** Va en el guion; el `sync` lo lleva a las notas.
- **La slide `vivo` lleva un `.marco` con `data-src`** a `../vivo.html` (acepta `?fondo=&tinta=&acento=` en hexadecimal, sin almohadilla) y un `.planb` dentro, que se ve si lo de dentro no responde.
- **Un tema, una idea.** Lo que lo distingue tiene que verse en la portada y sostenerse en las nueve slides.
