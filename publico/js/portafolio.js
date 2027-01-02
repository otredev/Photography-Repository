/* portafolio.js: portadas por categoría y, dentro, sus fotos en columnas. Lo llena el panel, en Sitio > Portafolio.
   Direcciones: sin nada, las categorías; #bodas, una categoría; #id-de-la-coleccion, una sola colección. */
(function () {
  'use strict';
  const el = document.querySelector('#contenido'), D = window.DATOS, F = D.fotos, CATS = D.categorias, COL = D.colecciones, G = window.Galeria, { esc, foto } = G, { T, loc } = window.IDIOMA;
  const fecha = (f) => { const s = new Date(f + '-15T12:00').toLocaleDateString(loc, { month: 'long', year: 'numeric' }); return s; }, may = (s) => s[0].toUpperCase() + s.slice(1);
  const de = (k) => COL.filter((c) => c.cat === k).sort((a, b) => b.fecha.localeCompare(a.fecha)), lugar = (c) => may([c.lugar, fecha(c.fecha)].filter(Boolean).join(', '));
  const textos = (c) => c.texto.map((t) => '<p>' + esc(t) + '</p>').join('');
  const tapa = (k) => { const l = de(k).flatMap((c) => c.fotos); return l.find((f) => F[f].h > F[f].w) || l[0]; }; // mejor una foto vertical
  const reserva = D.reservar === false ? '' : '<a class="boton lleno" href="reservar.html">Reservar una fecha</a>';

  function indice() {
    document.title = T('Portafolio de Mariana Photographer');
    el.innerHTML = '<div class="franja"><h1>Portafolio</h1><p>' + esc(D.portada.entrada) + '</p></div><ul class="tapas" data-n="' + CATS.length + '">' + CATS.map(([k, n], i) => '<li><a href="#' + esc(k) + '">' + foto(tapa(k), i < 2 ? 'eager' : 'lazy', innerWidth > 900 ? 'g' : 'm') + '<span>' + esc(n) + '</span></a></li>').join('') + '</ul>';
  }
  function galeria(titulo, cols, k) {
    const una = cols.length === 1, c0 = cols[0]; document.title = titulo + ' | Mariana Photographer';
    el.innerHTML = '<div class="franja' + (una ? ' con-fotos' : '') + '"><a class="atras" href="#todas">Portafolio</a><h1>' + esc(titulo) + '</h1>' + (una ? '<p class="lugar">' + (c0.titulo !== titulo ? esc(c0.titulo) + '. ' : '') + esc(lugar(c0)) + '</p><div class="texto">' + textos(c0) + '</div>' : '') + '</div>' +
      cols.map((c, i) => '<section class="serie' + (una ? ' primera' : '') + '">' + (una ? '' : '<div class="cab-s"><h2>' + esc(c.titulo) + '</h2><p class="lugar">' + esc(lugar(c)) + '</p><div class="texto">' + textos(c) + '</div></div>') + '<div class="columnas"></div></section>').join('') +
      '<nav class="otras" aria-label="Otras categorías"><h2>Sigue viendo</h2><div>' + CATS.filter((x) => x[0] !== k).map(([id, n]) => '<a href="#' + esc(id) + '">' + esc(n) + '</a>').join('') + '</div>' + reserva + '</nav>';
    el.querySelectorAll('.columnas').forEach((x, i) => G.columnas(x, cols[i].fotos, !i));
  }
  let y = 0, dentro = false;
  function ruta(primera) {
    const h = decodeURIComponent(location.hash.slice(1)); if (h === 'contenido') return; if (document.querySelector('#visor').open) document.querySelector('#visor').close();
    const c = COL.find((x) => x.id === h), k = CATS.find((x) => x[0] === h); if (!dentro && !primera) y = scrollY;
    if (c) galeria(c.titulo, [c], c.cat); else if (k) galeria(k[1], de(k[0]), k[0]); else indice();
    const volvio = dentro && !c && !k; dentro = !!(c || k); if (!primera) { scrollTo({ top: volvio ? y : 0, behavior: 'instant' }); el.focus({ preventScroll: true }); }
  }
  addEventListener('hashchange', () => ruta(false)); ruta(true);
})();
