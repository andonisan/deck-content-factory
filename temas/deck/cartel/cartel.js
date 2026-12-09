// El ajuste de los titulares: cada [data-ancho] crece o encoge hasta medir ese ancho en px de la
// escena (1920×1080). Así una palabra llega de margen a margen, o lo pasa y sangra, sin tantear.
function ajustar() {
  for (const e of document.querySelectorAll('[data-ancho]')) {
    e.style.fontSize = '200px';
    const ancho = e.offsetWidth; // el ancho de la caja, sin contar giros ni la escala de la escena
    if (ancho) e.style.fontSize = (200 * +e.dataset.ancho / ancho).toFixed(2) + 'px';
  }
}
ajustar();
document.fonts.ready.then(ajustar);
