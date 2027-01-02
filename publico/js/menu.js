/* menu.js: menú de teléfono. Es una ventana nativa: atrapa el foco y se cierra con Atrás, Escape o la X. */
(function () {
  // flecha del pie: vuelve al inicio de la página
  const s = document.querySelector('.sube'); if (s) s.addEventListener('click', () => { scrollTo({ top: 0 }); const c = document.querySelector('#contenido'); if (c) c.focus({ preventScroll: true }); });
  const m = document.querySelector('.menu'), b = document.querySelector('.abre-menu'); if (!m || !b) return;
  const calma = matchMedia('(prefers-reduced-motion: reduce)'); let espera = 0;
  const abre = () => { clearTimeout(espera); m.classList.remove('sale'); m.showModal(); document.documentElement.classList.add('con-menu'); b.setAttribute('aria-expanded', 'true'); };
  const cierra = (ya) => { document.documentElement.classList.remove('con-menu'); b.setAttribute('aria-expanded', 'false'); if (ya || calma.matches) return m.close(); m.classList.add('sale'); espera = setTimeout(() => { m.close(); m.classList.remove('sale'); }, 180); };
  b.addEventListener('click', abre); m.querySelector('.cierra-menu').addEventListener('click', () => cierra());
  m.addEventListener('cancel', (e) => { e.preventDefault(); cierra(); });
  m.addEventListener('close', () => { document.documentElement.classList.remove('con-menu'); b.setAttribute('aria-expanded', 'false'); });
  m.addEventListener('click', (e) => { const a = e.target.closest('a'); if (a && !a.target) cierra(true); }, true); // primero se cierra y después la página se mueve
  matchMedia('(min-width: 761px)').addEventListener('change', (e) => { if (e.matches && m.open) cierra(true); }); // al girar o agrandar vuelve el menú normal
})();
