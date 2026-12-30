/* entrega-pagina.js: abre /e/<enlace> y pide los datos al servidor. */
(async function () {
  const el = document.querySelector('#entrega'), base = '/e/' + location.pathname.split('/')[2], E = window.Entrega;
  const pide = async (o) => { const r = await fetch(base + '/datos', o); return { ok: r.ok, estado: r.status, d: await r.json().catch(() => ({})) }; };
  const abre = (d) => { document.title = d.titulo; E.pintar(el, d, { mini: (i) => base + '/mini/' + i, ver: (i) => base + '/ver/' + i, bajar: (i) => base + '/bajar/' + i, zip: (p) => base + '/zip?parte=' + p }); };
  try {
    const r = await pide();
    if (r.ok) return abre(r.d);
    if (r.d.clave) return E.clave(el, r.d.titulo, async (clave) => { const x = await pide({ method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ clave }) }); if (x.ok) abre(x.d); else return x.d.error || 'No se pudo abrir. Inténtalo de nuevo.'; });
    E.mensaje(el, 'Enlace no disponible', r.d.error || 'Inténtalo de nuevo en un momento.');
  } catch (e) { E.mensaje(el, 'Sin conexión', 'Revisa tu internet y vuelve a cargar la página.'); }
})();
