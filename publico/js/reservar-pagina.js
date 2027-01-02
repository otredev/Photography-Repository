/* reservar-pagina.js: conecta el formulario con el servidor. */
(function () { const R = window.Reservar, D = window.RESERVAR_DEMO, pie = document.querySelector('.legales'), legal = pie.dataset.pag;
  const con = (o) => ({ ...o, legal, servicio: new URLSearchParams(location.search).get('servicio'), async datos(p) { const d = await o.datos(p); if (!pie.children.length) (d.legales || []).forEach((x) => { const a = document.createElement('a'); a.href = legal + '#' + x.id; a.textContent = window.IDIOMA.en && x.tituloEn ? x.tituloEn : x.titulo; pie.append(a); }); return d; } });
  R.montar(document.querySelector('#contenido'), con(D || { datos: (p) => R.pide('/r/datos?paquete=' + encodeURIComponent(p)), enviar: (c) => R.pide('/r/datos', c) })); })();
