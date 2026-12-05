# deck-content-factory

Lo común de las charlas: guion, deck, sync y review en rondas. El detalle está en `README.md`.

## Dónde está cada cosa

| Para | Mira |
| --- | --- |
| Qué es y las órdenes | `README.md` |
| El panel de review | `review/client.js` |
| El servidor y la ronda | `review/server.mjs` |
| Cómo se leen los pasos de un deck | `lib/steps.mjs` |
| La orden `factory` | `bin/factory.mjs` |
| Publicar un sitio con contraseña | `lib/protege.mjs`; en «Publicar con contraseña» del README |
| Los tests | `test/`, con `npm test` |
| Una charla nueva | `template/` |
| La skill del plugin | `skills/deck-review/SKILL.md` |
| Ejemplos locales | `examples/`, fuera de git: copias de charlas privadas |

## Cómo se trabaja una ronda

1. `node bin/factory.mjs review <charla> --wait` en segundo plano, y se espera.
2. Cuando llega la ronda (una línea JSON por stdout), se aplica slide a slide: el texto se cambia en `guion-slides.md`, el diseño en el deck. Las marcas traen el texto exacto y dónde está.
3. `node bin/factory.mjs sync <charla>` y `node bin/factory.mjs check <charla>`.
4. Se vuelve a lanzar `--wait` para la siguiente ronda.

## Reglas

- **El review no toca el deck.** Se inyecta al servirlo; el fichero en disco no cambia. Un deck nuevo solo tiene que cumplir el contrato del README.
- **El texto vive en el guion**, nunca en las notas del deck: el sync las reescribe.
- **Las rondas no se borran ni se reescriben.** Son el registro de lo que se pidió.
- **El servidor solo escucha en 127.0.0.1** y no acepta escrituras de otro origen.
- **La contraseña de `factory protege` solo sale del entorno.** Nunca de un argumento, nunca a un fichero ni a la salida; y el README no promete más de lo que hace: esconde lo publicado, no el repo de origen.
- **La interfaz del panel, en inglés**; lo que se escribe, en el idioma de la charla. El código lleva los comentarios en castellano, como los repos de las charlas.
- **Los ejemplos son copias y no se suben.** `examples/` está en `.gitignore` porque son charlas privadas. Si cambia la charla de verdad, se vuelve a copiar; no se edita el ejemplo como si fuera la charla.
