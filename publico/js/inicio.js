/* inicio.js: la portada. Todo el contenido sale del panel, en Sitio > Portada. */
(function () {
  'use strict';
  const $ = (s, c = document) => c.querySelector(s), D = window.DATOS, P = D.portada, F = D.fotos, G = window.Galeria, { T } = window.IDIOMA, hay = (l) => l.filter((f) => F[f]);
  const parrafos = (t, el) => String(t || '').split(/\n\s*\n/).filter((x) => x.trim()).forEach((x) => { const p = document.createElement('p'); p.textContent = x.trim(); el.append(p); });

  /* 1. Tres fotos a la vez; con las flechas o el dedo se ven las demás */
  const carril = $('.carril'), ini = hay(P.inicio); carril.style.setProperty('--n', Math.min(3, ini.length));
  ini.forEach((f, i) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'foto'; b.setAttribute('aria-label', T('Ampliar: {0}', F[f].alt)); b.innerHTML = G.foto(f, i < 3 ? 'eager' : 'lazy', innerWidth > 900 && F[f].w > 1000 ? 'g' : 'm'); b.onclick = () => G.abrir(ini, i, b); carril.append(b); });
  const mueve = (d) => { const paso = carril.children[0].getBoundingClientRect().width, tope = carril.scrollWidth - carril.clientWidth; let x = carril.scrollLeft + d * paso; if (d > 0 && carril.scrollLeft > tope - 4) x = 0; else if (d < 0 && carril.scrollLeft < 4) x = tope; carril.scrollTo({ left: x, behavior: G.calma.matches ? 'instant' : 'smooth' }); };
  document.querySelectorAll('.flechas button').forEach((b) => (b.onclick = () => mueve(+b.dataset.ir)));
  const sobra = () => ($('.flechas').hidden = carril.scrollWidth - carril.clientWidth < 4); sobra(); addEventListener('resize', sobra);

  /* 2. Frase y sobre mí */
  $('.lema h1').textContent = P.entrada;
  const s = P.sobre, dos = hay(s.fotos);
  if (!P.frase.texto && !s.texto) $('.sobre').remove();
  else { const h = $('.dice h2'); if (P.frase.texto) h.textContent = P.frase.texto; else h.remove(); parrafos(s.texto, $('.sobre .texto')); $('.dos').innerHTML = dos.map((f) => G.foto(f)).join(''); $('.dos').dataset.n = dos.length; }

  /* 3. Trabajos seleccionados */
  const sel = hay(P.seleccion); if (sel.length) G.columnas($('.columnas'), sel); else $('.seleccion').remove();

  /* 4. Servicios: cada uno lleva a reservar con esa opción elegida */
  $('.servicios ul').dataset.n = P.servicios.length;
  if (P.servicios.length) $('.servicios ul').innerHTML = P.servicios.map((x, i) => '<li><span class="num" aria-hidden="true">' + T('N.º {0}', '0' + (i + 1)) + '</span><h3>' + G.esc(x.titulo) + '</h3><p class="det">' + G.esc(x.detalle) + '</p><p class="precio">' + G.esc(x.precio || '') + '</p>' + (D.reservar === false ? '' : '<a class="boton" href="reservar.html?servicio=' + i + '" aria-label="' + G.esc(T('Reservar') + ': ' + x.titulo) + '">' + T('Reservar') + '</a>') + '</li>').join('');
  else $('.servicios').remove();

  /* 5. Contacto */
  const c = P.contacto, l = []; $('.contacto h2').textContent = c.frase || T('Contacto');
  if (c.correo) l.push([T('Correo'), c.correo, 'mailto:' + c.correo]);
  if (c.whatsapp) l.push(['WhatsApp', c.whatsapp, 'https://wa.me/' + c.whatsapp.replace(/\D/g, '')]);
  if (c.instagram) l.push(['Instagram', '@' + c.instagram, 'https://www.instagram.com/' + encodeURIComponent(c.instagram) + '/']);
  $('.contacto ul').innerHTML = l.map(([t, v, h]) => '<li><span>' + t + '</span><a href="' + G.esc(h) + '"' + (h.startsWith('http') ? ' target="_blank" rel="noopener"' : '') + '>' + G.esc(v) + '</a></li>').join('');

  if (location.hash.length > 1) { const e = document.getElementById(decodeURIComponent(location.hash.slice(1))); if (e) e.scrollIntoView({ behavior: 'instant' }); } // el contenido llega después que la página
})();
