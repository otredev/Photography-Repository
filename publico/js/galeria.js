/* galeria.js: piezas que comparten la portada y el portafolio: fotos en columnas sin recortar y visor a pantalla completa. */
(function () {
  'use strict';
  const $ = (s, c = document) => c.querySelector(s), D = window.DATOS, F = D.fotos, { T, en } = window.IDIOMA, calma = matchMedia('(prefers-reduced-motion: reduce)');
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
  const foto = (f, carga = 'lazy', tam = 'm') => '<img src="' + esc(F[f][tam]) + '" width="' + F[f].w + '" height="' + F[f].h + '" alt="' + esc(F[f].alt) + '" loading="' + carga + '" decoding="async">';

  /* partes comunes del pie */
  (D.legales || []).forEach((x) => { const l = $('.legales'), a = document.createElement('a'); a.href = l.dataset.pag + '#' + x.id; a.textContent = en && x.tituloEn ? x.tituloEn : x.titulo; l.append(a); });
  if (D.reservar === false) document.querySelectorAll('.a-reservar').forEach((e) => e.remove());
  if (!D.portada.muestra) $('#muestra').remove();

  /* ---------- Columnas: fotos con su proporción original, repartidas para que todas terminen casi a la misma altura ---------- */
  const grupos = [];
  function repartir(g) {
    const n = Math.min(innerWidth < 760 ? 2 : 3, g.fotos.length), alto = Array(n).fill(0), cols = alto.map(() => { const d = document.createElement('div'); d.className = 'col'; return d; });
    const h = g.fotos.map((f) => F[f].h / F[f].w + 0.05), l = alto.map(() => []);
    h.map((x, i) => i).sort((a, b) => h[b] - h[a]).forEach((i) => { const k = alto.indexOf(Math.min(...alto)); alto[k] += h[i]; l[k].push(i); });
    l.forEach((x) => x.sort((a, b) => a - b)); l.sort((a, b) => a[0] - b[0]).forEach((x, k) => cols[k].append(...x.map((i) => g.botones[i]))); // dentro de cada columna se respeta el orden elegido
    g.el.style.setProperty('--n', n); g.el.replaceChildren(...cols);
  }
  function columnas(el, fotos, prisa) {
    const g = { el, fotos, botones: fotos.map((f, i) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'foto'; b.setAttribute('aria-label', T('Ampliar: {0}', F[f].alt)); b.innerHTML = foto(f, prisa && i < 3 ? 'eager' : 'lazy'); b.onclick = () => abrir(fotos, i, b); return b; }) };
    grupos.push(g); repartir(g);
  }
  let w = innerWidth;
  addEventListener('resize', () => { if (innerWidth !== w) { w = innerWidth; grupos.filter((g) => g.el.isConnected).forEach(repartir); if (visor.open) ir(n, false); } });

  /* ---------- Visor ---------- */
  const visor = $('#visor'), hojas = $('.hojas'), cuenta = $('#cuenta'); let n = 0, lista = [], vuelve = null, espera = 0;
  const marcar = (i) => { n = i; cuenta.textContent = T('{0} de {1}', i + 1, lista.length); $('.ant', visor).disabled = i === 0; $('.sig', visor).disabled = i === lista.length - 1; };
  const ir = (i, suave) => { i = Math.max(0, Math.min(lista.length - 1, i)); hojas.scrollTo({ left: i * hojas.clientWidth, behavior: suave && !calma.matches ? 'smooth' : 'instant' }); marcar(i); };
  function abrir(fotos, i, boton) { lista = fotos; vuelve = boton; hojas.innerHTML = fotos.map((f) => '<figure>' + foto(f, 'lazy', 'g') + '</figure>').join(''); visor.showModal(); ir(i, false); hojas.focus({ preventScroll: true }); }
  hojas.addEventListener('scroll', () => { clearTimeout(espera); espera = setTimeout(() => { const i = Math.round(hojas.scrollLeft / hojas.clientWidth); if (visor.open && i !== n) marcar(i); }, 90); }, { passive: true });
  $('.ant', visor).onclick = () => ir(n - 1, true); $('.sig', visor).onclick = () => ir(n + 1, true); $('#cerrar').onclick = () => visor.close();
  visor.addEventListener('keydown', (e) => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); ir(n + (e.key === 'ArrowRight' ? 1 : -1), true); } });
  visor.addEventListener('close', () => { if (vuelve && vuelve.isConnected) vuelve.focus({ preventScroll: true }); });

  window.Galeria = { foto, esc, columnas, abrir, calma };
})();
