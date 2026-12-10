---
description: "La charla de muestra de la factory: dieciséis slides, una de cada tipo, para ver cada tema con el mismo contenido."
---

# El guion manda

Guion de la charla de muestra. No es una charla de verdad: es el mismo contenido, corto y neutro, que cada tema de `deck/<tema>/` dibuja a su manera, para poder compararlos. Tiene una slide de cada tipo que suele hacer falta: portada, quién habla, pregunta, una lista que se revela, antes y después, una cifra, un cambio de parte, un proceso, dos columnas, código, código línea a línea, una figura comentada, una frase, una imagen a sangre, algo en vivo y el cierre.

El formato es el de cualquier charla de la factory: una slide por título de tercer nivel con su `ov`, y una línea solo en negrita por cada clic.

---

## Apertura

### 1. Portada <!-- ov=portada -->

Portada. El título y de qué va: una charla se escribe en un sitio y se enseña en otro.

### 2. Quién habla <!-- ov=ponente -->

Quién habla: un nombre, a qué se dedica y por qué le importa esto. Aquí va el tuyo, con tu foto.

---

## El problema (2 min)

### 3. ¿Dónde está el texto? <!-- ov=pregunta -->

Una pregunta a la sala. El texto de vuestra última charla, lo que ibais a decir en cada slide, ¿dónde está ahora? [clic]

**En tres sitios**

En las notas del deck, en un documento aparte y en vuestra cabeza. Y los tres dicen cosas distintas.

### 4. Las señales <!-- ov=lista -->

Tres señales de que el texto se ha perdido. La primera: la nota de la slide dice otra cosa que tú. [clic]

**Dos versiones**

La segunda: hay dos versiones del deck y no sabes cuál es la buena. [clic]

**Lo ensayado**

La tercera: lo mejor que dijiste en el ensayo no está escrito en ningún sitio.

### 5. Antes y después <!-- ov=cambio -->

Así se prepara casi siempre una charla. [clic]

**Lo de siempre**

Se escribe en las notas de cada slide. Se ensaya, se cambia de palabra una frase, y la nota se queda vieja. Con dos versiones del deck, se queda vieja dos veces. [clic]

**La mejora**

El texto vive en un guion, en un fichero. El deck solo dibuja. Una orden lleva el guion a las notas, y otra falla si el dibujo y el guion no cuentan los mismos pasos.

### 6. Una cifra <!-- ov=cifra -->

¿Cuántos sitios hay que tocar para cambiar una frase? [clic]

**Uno**

Uno. El guion. Los decks que haya se ponen al día solos.

---

## El bucle (3 min)

### 7. Segunda parte <!-- ov=seccion -->

Segunda parte. Hasta aquí, el problema. Desde aquí, cómo se trabaja: el bucle.

### 8. Cuatro pasos <!-- ov=bucle -->

El trabajo es un bucle de cuatro pasos. Primero, escribir: el guion, en Markdown. [clic]

**Sincronizar**

Segundo: sincronizar. El guion pasa a las notas de cada deck. [clic]

**Revisar**

Tercero: revisar. Se abre el deck con un panel encima y se puntúa cada slide, se tacha, se cambia, se comenta. [clic]

**La ronda**

Cuarto: la ronda. Todo lo anotado sale junto, como datos, y quien lo recibe lo aplica. Y se vuelve a empezar.

### 9. Qué va en cada sitio <!-- ov=columnas -->

Qué va en cada sitio. En el guion, lo que se dice: el texto, los clics y los minutos. [clic]

**El deck**

En el deck, lo que se ve: el dibujo, el orden y lo que aparece con cada clic.

### 10. Así se escribe <!-- ov=codigo -->

Esto es una slide en el guion: un título con su nombre, lo que se dice, y una línea en negrita por cada clic. [clic]

**Y se comprueba**

Y esto es lo que la comprueba. Si el guion dice tres pasos y el dibujo tiene dos, falla, y dice cuál.

```markdown
### 2. Una idea <!-- ov=idea -->

Lo que dices al entrar. [clic]

**El remate**

Lo que dices en el segundo paso.
```

```bash
factory check mi-charla
```

### 11. Línea a línea <!-- ov=pasos -->

El mismo trozo de guion, ahora línea a línea. [clic]

**El título**

El título lleva el nombre de la slide. Ese nombre es lo que une el guion con el dibujo. [clic]

**Los clics**

Y cada línea en negrita es un clic: lo que hay debajo se dice cuando aparece.

### 12. El camino del texto <!-- ov=figura -->

El camino del texto, en un dibujo: del guion salen las notas de todos los decks. [clic]

**Nunca al revés**

Y nunca al revés. Lo que se cambia en un deck no vuelve al guion: se cambia en el guion.

### 13. La frase <!-- ov=frase -->

La frase que más se oye la víspera de una charla: «luego lo cambio en las slides». Y no se cambia.

### 14. La sala <!-- ov=sangre -->

Una imagen que habla sola: la sala, vista desde donde hablas. Ellos no ven el guion. Lo oyen.

### 15. En vivo <!-- ov=vivo -->

Una slide puede llevar dentro algo vivo: una terminal, una página, una aplicación. [clic]

**Con su plan B**

Aquí hay una página de verdad, contando. Si lo de dentro no responde, la slide enseña su plan B y la charla sigue.

---

## Cierre (1 min)

### 16. Para llevar <!-- ov=cierre -->

Tres cosas para llevar. El texto, en un sitio. El dibujo, en otro. Y una orden que comprueba que cuentan lo mismo. [clic]

**Gracias**

Gracias. Preguntas.
