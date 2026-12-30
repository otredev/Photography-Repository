/* legal.js: muestra las páginas legales que se escriben en el panel. Dirección: legal.html#privacidad */
(function () {
  const { T, en, loc } = window.IDIOMA, L = window.LEGALES || [], el = document.querySelector('#contenido'), pie = document.querySelector('.legales'), tit = (x) => (en && x.tituloEn ? x.tituloEn : x.titulo);
  const mk = (t, x, c) => { const e = document.createElement(t); if (x) e.textContent = x; if (c) e.className = c; return e; };
  L.forEach((x) => { const a = mk('a', tit(x)); a.href = '#' + x.id; pie.append(a); });
  function ver() {
    const x = L.find((p) => p.id === decodeURIComponent(location.hash.slice(1))) || L[0], c = mk('article', '', 'legal'); el.replaceChildren(c);
    if (!x) { c.append(mk('h1', T('Información legal')), mk('p', T('Todavía no hay páginas legales publicadas.'), 'fecha')); return; }
    const ingles = en && x.textoEn; document.title = tit(x) + ' | Mariana Photographer'; c.append(mk('h1', tit(x)));
    if (x.fecha) c.append(mk('p', T('Última actualización: {0}', new Date(x.fecha + 'T12:00').toLocaleDateString(loc, { day: 'numeric', month: 'long', year: 'numeric' })), 'fecha'));
    if (x.muestra) c.append(mk('p', T('Texto de muestra, pendiente de revisión.'), 'fecha')); if (en && !ingles) c.append(mk('p', T('Esta página está disponible solo en español.'), 'fecha'));
    const b = mk('div', '', 'cuerpo-l'); if (en && !ingles) b.lang = 'es'; window.textoLegal(ingles || x.texto, b); c.append(b); pie.querySelectorAll('a').forEach((a) => a.toggleAttribute('aria-current', a.hash === '#' + x.id));
  }
  addEventListener('hashchange', () => { ver(); scrollTo(0, 0); }); ver();
})();
