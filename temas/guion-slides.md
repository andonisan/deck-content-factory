---
description: "La charla de muestra de la factory: nueve slides, una de cada tipo, para ver cada tema con el mismo contenido."
---

# El guion manda

Guion de la charla de muestra. No es una charla de verdad: es el mismo contenido, corto y neutro, que cada tema de `deck/<tema>/` dibuja a su manera, para poder compararlos. Tiene una slide de cada tipo que suele hacer falta: portada, pregunta, antes y después, una cifra, un proceso, código, una frase, algo en vivo y el cierre.

El formato es el de cualquier charla de la factory: una slide por título de tercer nivel con su `ov`, y una línea solo en negrita por cada clic.

---

## Apertura

### 1. Portada <!-- ov=portada -->

Portada. El título y de qué va: una charla se escribe en un sitio y se enseña en otro.

---

## El problema (2 min)

### 2. ¿Dónde está el texto? <!-- ov=pregunta -->

Una pregunta a la sala. El texto de vuestra última charla, lo que ibais a decir en cada slide, ¿dónde está ahora? [clic]

**En tres sitios**

En las notas del deck, en un documento aparte y en vuestra cabeza. Y los tres dicen cosas distintas.

### 3. Antes y después <!-- ov=cambio -->

Así se prepara casi siempre una charla. [clic]

**Lo de siempre**

Se escribe en las notas de cada slide. Se ensaya, se cambia de palabra una frase, y la nota se queda vieja. Con dos versiones del deck, se queda vieja dos veces. [clic]

**La mejora**

El texto vive en un guion, en un fichero. El deck solo dibuja. Una orden lleva el guion a las notas, y otra falla si el dibujo y el guion no cuentan los mismos pasos.

### 4. Una cifra <!-- ov=cifra -->

¿Cuántos sitios hay que tocar para cambiar una frase? [clic]

**Uno**

Uno. El guion. Los decks que haya se ponen al día solos.

---

## El bucle (3 min)

### 5. Cuatro pasos <!-- ov=bucle -->

El trabajo es un bucle de cuatro pasos. Primero, escribir: el guion, en Markdown. [clic]

**Sincronizar**

Segundo: sincronizar. El guion pasa a las notas de cada deck. [clic]

**Revisar**

Tercero: revisar. Se abre el deck con un panel encima y se puntúa cada slide, se tacha, se cambia, se comenta. [clic]

**La ronda**

Cuarto: la ronda. Todo lo anotado sale junto, como datos, y quien lo recibe lo aplica. Y se vuelve a empezar.

### 6. Así se escribe <!-- ov=codigo -->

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

### 7. La frase <!-- ov=frase -->

La frase que más se oye la víspera de una charla: «luego lo cambio en las slides». Y no se cambia.

### 8. En vivo <!-- ov=vivo -->

Una slide puede llevar dentro algo vivo: una terminal, una página, una aplicación. [clic]

**Con su plan B**

Aquí hay una página de verdad, contando. Si lo de dentro no responde, la slide enseña su plan B y la charla sigue.

---

## Cierre (1 min)

### 9. Para llevar <!-- ov=cierre -->

Tres cosas para llevar. El texto, en un sitio. El dibujo, en otro. Y una orden que comprueba que cuentan lo mismo. [clic]

**Gracias**

Gracias. Preguntas.
