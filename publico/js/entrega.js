/* entrega.js: dibuja la página que recibe el cliente. La usan el enlace real y la vista previa del panel. */
(function () {
  const I = window.IDIOMA || { loc: 'es', T: (s, ...p) => s.replace(/\{(\d)\}/g, (m, i) => (p[i] === undefined ? m : p[i])) }, T = I.T;
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const peso = (b) => { const u = ['B', 'KB', 'MB', 'GB']; let i = 0; while (b >= 1000 && i < 3) { b /= 1000; i++; } return b.toLocaleString('es-US', { maximumFractionDigits: b < 10 && i ? 1 : 0 }) + ' ' + u[i]; };
  const dia = (f) => new Date(f + 'T12:00').toLocaleDateString(I.loc, { day: 'numeric', month: 'long', year: 'numeric' });
  /* r: { mini(id), ver(id), bajar(id), zip(parte) } devuelve direcciones */
  function pintar(el, d, r) {
    const f = d.archivos.filter((a) => a.mini), o = d.archivos.filter((a) => !a.mini), partes = d.partes || [];
    el.innerHTML = '<div class="ent"><div class="marca">' + esc(d.estudio) + '</div><header><h1>' + esc(d.titulo) + '</h1>' +
      (d.mensaje ? '<p>' + esc(d.mensaje) + '</p>' : '') + '<div class="acciones">' +
      (d.archivos.length ? partes.map((p, i) => '<a class="bot fuerte" data-baja href="' + esc(r.zip(i + 1)) + '">' + (partes.length > 1 ? T('Descargar parte {0} de {1} ({2})', i + 1, partes.length, peso(p.tam)) : T('Descargar todo ({0})', peso(p.tam))) + '</a>').join('') : '') +
      (d.enlace ? '<a class="bot" href="' + esc(d.enlace) + '" target="_blank" rel="noopener noreferrer">Abrir carpeta compartida</a>' : '') + '</div>' +
      '<p class="chico">' + [d.archivos.length ? T(d.archivos.length === 1 ? '1 archivo en calidad original.' : '{0} archivos en calidad original.', d.archivos.length) : '', d.vence ? T('Disponible hasta el {0}.', dia(d.vence)) : ''].filter(Boolean).join(' ') + '</p></header>' +
      (!d.archivos.length && !d.enlace ? '<p>Todavía no hay archivos aquí. Vuelve a abrir este enlace más tarde.</p>' : '') +
      '<div class="fotos">' + f.map((a, i) => { const p = (a.w || 3) / (a.h || 2); return '<button data-i="' + i + '" style="flex:' + p.toFixed(3) + ' 1 calc(' + p.toFixed(3) + ' * clamp(120px, 20vw, 260px));aspect-ratio:' + p.toFixed(3) + '" aria-label="' + esc(T('Ver {0}', a.nombre)) + '"><img src="' + esc(r.mini(a.id)) + '" alt="" loading="lazy"></button>'; }).join('') + '</div>' +
      (o.length ? '<ul class="otros">' + o.map((a) => '<li><span>' + esc(a.nombre) + '<small>' + peso(a.tam) + '</small></span><a data-baja href="' + esc(r.bajar(a.id)) + '">Descargar</a></li>').join('') + '</ul>' : '') + '</div>';
    if (r.alBajar) el.addEventListener('click', (e) => { if (e.target.closest('[data-baja]')) { e.preventDefault(); r.alBajar(); } });
    el.querySelectorAll('.fotos button').forEach((b) => b.addEventListener('click', () => ver(+b.dataset.i)));
    function ver(i) {
      const v = document.createElement('dialog'); v.className = 'ent-visor';
      v.innerHTML = '<div><b></b><button data-x>Cerrar</button></div><img alt=""><div><button data-n="-1">Anterior</button><a data-baja>Descargar</a><button data-n="1">Siguiente</button></div>';
      const im = v.querySelector('img'), a = v.querySelector('a'); let x0 = null;
      const pon = (n) => { i = (n + f.length) % f.length; im.src = r.ver(f[i].id); im.alt = f[i].nombre; a.href = r.bajar(f[i].id); v.querySelector('b').textContent = T('{0} de {1}: {2}', i + 1, f.length, f[i].nombre); };
      v.addEventListener('click', (e) => { const n = e.target.closest('[data-n]'); if (n) pon(i + +n.dataset.n); if (e.target.closest('[data-x]')) v.close(); if (r.alBajar && e.target.closest('[data-baja]')) { e.preventDefault(); r.alBajar(); } });
      v.addEventListener('keydown', (e) => { if (e.key === 'ArrowLeft') pon(i - 1); if (e.key === 'ArrowRight') pon(i + 1); });
      im.addEventListener('touchstart', (e) => { x0 = e.touches.length === 1 ? e.touches[0].clientX : null; }, { passive: true });
      im.addEventListener('touchend', (e) => { if (x0 === null) return; const m = e.changedTouches[0].clientX - x0; if (Math.abs(m) > 50) pon(i + (m < 0 ? 1 : -1)); });
      v.addEventListener('close', () => v.remove()); document.body.append(v); pon(i); v.showModal();
    }
  }
  function clave(el, titulo, enviar) {
    el.innerHTML = '<div class="ent"><header><h1>' + esc(titulo) + '</h1><p>Escribe la clave que te compartieron para ver tus fotos.</p><form><input name="clave" aria-label="Clave" autocomplete="off" autocapitalize="none" required><p class="mal" role="alert" hidden></p><button class="bot fuerte">Ver mis fotos</button></form></header></div>';
    const f = el.querySelector('form'), m = el.querySelector('.mal');
    f.addEventListener('submit', async (e) => { e.preventDefault(); m.hidden = true; const mal = await enviar(f.clave.value); if (mal) { m.textContent = T(mal); m.hidden = false; f.clave.select(); } });
  }
  const mensaje = (el, t, x) => { el.innerHTML = '<div class="ent"><header><h1>' + esc(t) + '</h1><p>' + esc(x) + '</p></header></div>'; };
  window.Entrega = { pintar, clave, mensaje, peso };
})();
