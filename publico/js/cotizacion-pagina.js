/* cotizacion-pagina.js: abre /c/<enlace>. */
(async function () {
  const R = window.Reservar, el = document.querySelector('#cot'), b = '/c/' + location.pathname.split('/')[2];
  try { R.cotizacion(el, await R.pide(b + '/datos'), { responder: (r, comentario) => R.pide(b + '/responder', { r, comentario }) }); }
  catch (e) { el.innerHTML = '<div class="rsv"><h1>Cotización no disponible</h1><p class="intro"></p></div>'; el.querySelector('p').textContent = e.message; }
})();
