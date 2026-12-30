/* blog.js: arma el índice, cada colección y el visor a partir de datos.js, que el panel actualiza.
   Direcciones: #todas, #bodas (una categoría) o #id-de-la-coleccion. */
(function () {
  'use strict';
  const $ = (s, c = document) => c.querySelector(s), $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const F = window.DATOS.fotos, CATS = window.DATOS.categorias, COL = window.DATOS.colecciones;
  (window.DATOS.legales || []).forEach((x) => { const l = document.querySelector('.legales'), a = document.createElement('a'); a.href = l.dataset.pag + '#' + x.id; a.textContent = IDIOMA.en && x.tituloEn ? x.tituloEn : x.titulo; l.append(a); });
  if (window.DATOS.reservar === false) document.querySelectorAll('.a-reservar').forEach((e) => e.remove());
  if (!window.DATOS.portada.muestra) document.querySelector('#muestra').textContent = '';
  const calma = matchMedia('(prefers-reduced-motion: reduce)');
  const { T, loc } = window.IDIOMA;
  const fecha = (f) => new Date(f + '-15T12:00').toLocaleDateString(loc, { month: 'long', year: 'numeric' });
  const mayus = (s) => s[0].toUpperCase() + s.slice(1);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
  const nombre = (c) => (CATS.find((x) => x[0] === c) || [, c])[1];
  const razon = (f) => F[f].w / F[f].h;
  const foto = (f, carga = 'lazy', tam = 'm') => '<img src="' + esc(F[f][tam]) + '" width="' + F[f].w + '" height="' + F[f].h + '" alt="' + esc(F[f].alt) + '" loading="' + carga + '" decoding="async">';
  const porFecha = (a, b) => b.fecha.localeCompare(a.fecha);
  const indice = $('#indice'), lista = $('#lista'), art = $('#coleccion');
  let orden = 'cat', cat = 'todas', actual = null, alturaIndice = 0;

  /* ---------- Índice ---------- */
  function fila(c, conCat) {
    return '<section class="fila"><div class="dato"><h3><a href="#' + c.id + '">' + esc(c.titulo) + '</a></h3><p>' + (conCat ? esc(nombre(c.cat)) : mayus(fecha(c.fecha))) + '</p><p>' + (c.fotos.length === 1 ? T('1 foto') : T('{0} fotos', c.fotos.length)) + '</p></div>' +
      '<div class="tira">' + c.fotos.map((f, i) => '<a href="#' + c.id + '" data-foto="' + i + '" style="--r:' + razon(f).toFixed(4) + '"' + (i ? ' tabindex="-1"' : '') + '>' + foto(f) + '</a>').join('') + '</div></section>';
  }
  function pintarIndice() {
    const ver = COL.filter((c) => cat === 'todas' || c.cat === cat).sort(porFecha);
    $('#filtros').innerHTML = [['todas', 'Todas'], ...CATS].map(([k, n]) => '<a href="#' + k + '"' + (k === cat ? ' aria-current="true"' : '') + '>' + esc(n) + '</a>').join('');
    $$('.orden button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.orden === orden));
    const grupos = orden === 'cat'
      ? CATS.map(([k, n]) => [n, ver.filter((c) => c.cat === k)])
      : [...new Set(ver.map((c) => c.fecha))].map((f) => [mayus(fecha(f)), ver.filter((c) => c.fecha === f)]);
    lista.innerHTML = grupos.filter((g) => g[1].length).map(([n, cs]) => '<div class="grupo"><h2>' + esc(n) + '</h2>' + cs.map((c) => fila(c, orden === 'fecha')).join('') + '</div>').join('');
  }
  $$('.orden button').forEach((b) => b.addEventListener('click', () => { orden = b.dataset.orden; cambiar(pintarIndice); }));

  /* ---------- Galería: renglones parejos sin recortar ninguna foto ---------- */
  function renglones(fotos, ancho, hueco) {
    const chico = ancho < 640, meta = chico ? ancho * 0.72 : Math.min(innerHeight * 0.74, ancho * 0.46), filas = [];
    let r = [], s = 0;
    fotos.forEach((f, i) => {
      r.push(i); s += razon(f);
      const alto = (ancho - hueco * (r.length - 1)) / s;
      if (alto <= meta) { filas.push([r, alto]); r = []; s = 0; }
    });
    if (r.length) { // el último renglón no se estira: se une al anterior si quedaría una foto sola y enorme
      const alto = (ancho - hueco * (r.length - 1)) / s;
      if (filas.length && alto > meta * 1.35 && !chico) {
        const u = filas.pop()[0].concat(r), t = u.reduce((x, i) => x + razon(fotos[i]), 0); filas.push([u, (ancho - hueco * (u.length - 1)) / t]);
      } else filas.push([r, Math.min(alto, innerHeight * 0.9)]);
    }
    return filas;
  }
  function pintarGaleria() {
    const g = $('.galeria', art); if (!g || !actual) return;
    const est = getComputedStyle(g), ancho = g.clientWidth - parseFloat(est.paddingLeft) - parseFloat(est.paddingRight), hueco = parseFloat(est.rowGap) || 0;
    const botones = new Map($$('button', g).map((b) => [+b.dataset.i, b]));
    g.replaceChildren(...renglones(actual.fotos, Math.floor(ancho) - 0.5, hueco).map(([r, alto]) => {
      const d = document.createElement('div'); d.className = 'renglon';
      r.forEach((i) => {
        let b = botones.get(i);
        if (!b) { b = document.createElement('button'); b.type = 'button'; b.dataset.i = i; b.setAttribute('aria-label', T('Ampliar: {0}', F[actual.fotos[i]].alt)); b.innerHTML = foto(actual.fotos[i], i < 3 ? 'eager' : 'lazy', F[actual.fotos[i]].w >= 1200 && ancho > 900 ? 'g' : 'm'); b.addEventListener('click', () => abrir(i)); }
        b.style.width = (alto * razon(actual.fotos[i])).toFixed(2) + 'px'; b.style.height = alto.toFixed(2) + 'px'; d.append(b);
      });
      return d;
    }));
  }
  function pintarColeccion(c) {
    const o = [...COL].sort((a, b) => CATS.findIndex((x) => x[0] === a.cat) - CATS.findIndex((x) => x[0] === b.cat) || porFecha(a, b)), i = o.indexOf(c), ant = o[(i - 1 + o.length) % o.length], sig = o[(i + 1) % o.length];
    art.innerHTML = '<div class="cabeza"><a class="atras" href="#' + c.cat + '">' + esc(nombre(c.cat)) + '</a><div><h1>' + esc(c.titulo) + '</h1><p class="lugar">' + (c.lugar ? esc(c.lugar) + ', ' + fecha(c.fecha) : mayus(fecha(c.fecha))) + '</p></div><div class="texto">' + c.texto.map((t) => '<p>' + esc(t) + '</p>').join('') + '</div></div>' +
      '<div class="galeria"></div><nav class="vecinas" aria-label="Otras colecciones"><a href="#' + ant.id + '"><span>Anterior</span>' + esc(ant.titulo) + '</a><a href="#' + sig.id + '"><span>Siguiente</span>' + esc(sig.titulo) + '</a></nav>';
    pintarGaleria();
  }

  /* ---------- Direcciones ---------- */
  const cambiar = (fn) => { if (document.startViewTransition && !calma.matches && !document.hidden) { const v = document.startViewTransition(fn); [v.ready, v.finished].forEach((p) => p.catch(() => {})); return v.finished.catch(() => {}); } fn(); return Promise.resolve(); };
  let tocada = null;
  document.addEventListener('click', (e) => { const a = e.target.closest('a[href^="#"]'); tocada = a && a.closest('.fila') ? a.closest('.fila').querySelector('[data-foto="0"] img') : null; });
  function ruta(primera) {
    const h = decodeURIComponent(location.hash.slice(1));
    if (h === 'contenido') return;
    const c = COL.find((x) => x.id === h), k = !c && CATS.some((x) => x[0] === h) ? h : 'todas';
    if ($('#visor').open) $('#visor').close();
    const antes = actual, mover = () => {
      if (tocada) tocada.style.viewTransitionName = '';
      if (c) {
        if (!antes) alturaIndice = scrollY;
        actual = c; indice.hidden = true; art.hidden = false; pintarColeccion(c); scrollTo(0, 0);
        const p = $('.galeria img', art); if (p && tocada) p.style.viewTransitionName = 'portada';
      } else {
        actual = null; art.hidden = true; art.innerHTML = ''; indice.hidden = false; const igual = k === cat; cat = k; pintarIndice(); scrollTo(0, antes && igual ? alturaIndice : 0);
      }
      document.title = c ? c.titulo + ' | Mariana Photographer' : T('Colecciones de Mariana Photographer');
      $('#inicio').toggleAttribute('aria-current', true);
    };
    if (primera) { mover(); return; }
    if (c && tocada) tocada.style.viewTransitionName = 'portada';
    cambiar(mover).then(() => { $$('.galeria img', art).forEach((i) => { i.style.viewTransitionName = ''; }); if (c && !antes) $('#contenido').focus({ preventScroll: true }); tocada = null; });
  }
  addEventListener('hashchange', () => ruta(false));
  $('#subir').addEventListener('click', (e) => { e.preventDefault(); scrollTo({ top: 0, behavior: calma.matches ? 'auto' : 'smooth' }); });

  /* ---------- Visor ---------- */
  const visor = $('#visor'), hojas = $('.hojas'), minis = $('.minis'), cuenta = $('#cuenta'); let n = 0;
  function marcar(i) {
    n = i; cuenta.textContent = T('{0} de {1}', i + 1, actual.fotos.length);
    $('.ant').disabled = i === 0; $('.sig').disabled = i === actual.fotos.length - 1;
    $$('button', minis).forEach((b, j) => { if (j === i) { b.setAttribute('aria-current', 'true'); minis.scrollTo({ left: b.offsetLeft - minis.clientWidth / 2 + b.offsetWidth / 2 }); } else b.removeAttribute('aria-current'); });
  }
  const ir = (i, suave) => { i = Math.max(0, Math.min(actual.fotos.length - 1, i)); hojas.scrollTo({ left: i * hojas.clientWidth, behavior: suave && !calma.matches ? 'smooth' : 'instant' }); marcar(i); };
  function abrir(i) {
    hojas.innerHTML = actual.fotos.map((f) => '<figure>' + foto(f, 'lazy', 'g') + '</figure>').join('');
    minis.innerHTML = actual.fotos.map((f, j) => '<button type="button" aria-label="' + T('Foto {0}', j + 1) + '" style="--r:' + razon(f).toFixed(4) + '">' + foto(f, 'eager', 'p').replace(/alt="[^"]*"/, 'alt=""') + '</button>').join('');
    $$('button', minis).forEach((b, j) => b.addEventListener('click', () => ir(j, true)));
    visor.showModal(); ir(i, false); hojas.focus({ preventScroll: true });
  }
  let espera = 0;
  hojas.addEventListener('scroll', () => { clearTimeout(espera); espera = setTimeout(() => { const i = Math.round(hojas.scrollLeft / hojas.clientWidth); if (visor.open && i !== n) marcar(i); }, 90); }, { passive: true });
  $('.ant').addEventListener('click', () => ir(n - 1, true)); $('.sig').addEventListener('click', () => ir(n + 1, true));
  $('#cerrar').addEventListener('click', () => visor.close());
  visor.addEventListener('keydown', (e) => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); ir(n + (e.key === 'ArrowRight' ? 1 : -1), true); } });
  visor.addEventListener('close', () => { const b = $('.galeria [data-i="' + n + '"]', art); if (b) { b.scrollIntoView({ block: 'nearest' }); b.focus({ preventScroll: true }); } });

  let w = innerWidth;
  addEventListener('resize', () => { if (innerWidth !== w) { w = innerWidth; pintarGaleria(); } if (visor.open) ir(n, false); });
  ruta(true);
})();
