/* reservar.js: el formulario para pedir fecha. La página real y la vista previa del panel usan el mismo. */
(function () {
  const I = window.IDIOMA || { loc: 'es', T: (s, ...p) => s.replace(/\{(\d)\}/g, (m, i) => (p[i] === undefined ? m : p[i])), suma() {} }, T = I.T;
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const dia = (f, o) => new Date(f + 'T12:00').toLocaleDateString(I.loc, o || { weekday: 'long', day: 'numeric', month: 'long' }), may = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const hora = (h) => new Date('2000-01-01T' + h).toLocaleTimeString('es-US', { hour: 'numeric', minute: '2-digit' });
  const dinero = (n, m) => new Intl.NumberFormat('es-US', { style: 'currency', currency: m, currencyDisplay: 'narrowSymbol', minimumFractionDigits: n % 1 ? 2 : 0 }).format(n);
  const flecha = (d) => '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="' + d + '"/></svg>';
  const wa = (t, m) => 'https://wa.me/' + String(t).replace(/\D/g, '') + '?text=' + encodeURIComponent(m);
  /* o: { datos(paquete) -> promesa, enviar(solicitud) -> promesa } */
  async function montar(el, o) {
    el.innerHTML = '<div class="rsv"><p>Buscando fechas libres…</p></div>'; let d, mes, sel = { paquete: '', fecha: '', hora: '' };
    try { d = await o.datos(''); } catch (e) { el.innerHTML = '<div class="rsv"><h1>No se pudo cargar</h1><p class="intro">Revisa tu internet y vuelve a abrir la página.</p></div>'; return; }
    if (!d.activa) { el.innerHTML = '<div class="rsv"><h1>Reservas cerradas</h1><p class="intro">Por ahora no se reciben reservas desde aquí. Escríbeme directamente y vemos tu fecha.</p></div>'; return; }
    I.suma(d.ingles); const hayP = d.paquetes.length > 0;
    let ini = 7; try { const L = new Intl.Locale(navigator.language); ini = (L.getWeekInfo ? L.getWeekInfo() : L.weekInfo).firstDay; } catch (e) {} ini %= 7;
    const meses = () => [...new Set(Object.keys(d.libres).map((f) => f.slice(0, 7)))]; mes = meses()[0] || d.hoy.slice(0, 7);
    // las opciones son los paquetes publicados o, si no hay, los servicios de la portada
    const op = (v, t) => '<option value="' + esc(v) + '">' + esc(t) + '</option>', NINGUNA = '-';
    const ops = op(NINGUNA, T('Elige una opción')) + (hayP ? d.paquetes.map((p) => op(p.id, [T(p.nombre), p.precio ? dinero(p.precio, d.moneda) : ''].filter(Boolean).join(', '))).join('') + op('', T('Otra cosa')) : d.tipos.map((t) => op(t, T(t))).join(''));
    const PASOS = ['Elige el día', 'Elige la hora', 'Tus datos'], paso = (i, c) => '<section class="etapa e' + (i + 1) + '" aria-labelledby="rsv-' + i + '"><h2 id="rsv-' + i + '" tabindex="-1">' + PASOS[i] + '</h2>' + c + '</section>';
    const cam = (nom, tit, at) => '<label class="cam c-' + nom + '"><span>' + tit + '</span><input name="' + nom + '" ' + at + '></label>';
    // En pantallas anchas se ve todo a la vez y las horas salen al elegir un día; en el teléfono, un paso por pantalla (data-paso).
    el.innerHTML = '<div class="rsv pide"><div class="cab"><h1>Reserva tu fecha</h1>' + (d.nota ? '<p class="intro">' + esc(T(d.nota)) + '</p>' : '') + '</div><div class="avance"><button type="button" data-atras>' + flecha('m14.500 5-7 7 7 7') + '<span>Atrás</span></button><div class="tramos" role="img" data-num><i></i><i></i><i></i></div></div><form novalidate data-paso="1">' +
      paso(0, '<div data-cal></div>') + paso(1, '<div data-horas></div>') +
      paso(2, '<div class="campos"><label class="cam c-sesion"><span>¿Qué quieres fotografiar?</span><select name="sesion">' + ops + '</select></label><p class="chico det" data-det hidden></p>' + cam('nombre', 'Nombre', 'autocomplete="name" maxlength="120" required') + cam('telefono', 'WhatsApp o teléfono', 'type="tel" autocomplete="tel" maxlength="40"') + cam('correo', 'Correo (opcional)', 'type="email" autocomplete="email" maxlength="160"') + cam('lugar', 'Lugar (opcional)', 'maxlength="200"') + '<label class="cam c-mensaje"><span>Cuéntame un poco más (opcional)</span><textarea name="mensaje" rows="2" maxlength="1500"></textarea></label></div><label class="trampa" aria-hidden="true">Sitio<input name="sitio" tabindex="-1" autocomplete="off"></label>' +
      '<p class="resumen" data-res aria-live="polite"></p><p class="mal" role="alert" hidden></p><button class="enviar">Pedir esta fecha</button><p class="chico">Todavía no pagas nada. Uso tus datos solo para responderte.' + (d.privacidad && o.legal ? ' <a href="' + esc(o.legal + '#' + d.privacidad.id) + '">' + esc(I.en && d.privacidad.tituloEn ? d.privacidad.tituloEn : d.privacidad.titulo) + '</a>' : '') + '</p>') +
      '<button type="button" class="enviar sigue" data-sigue>Continuar</button></form></div>';
    const f = el.querySelector('form'), cal = el.querySelector('[data-cal]'), mal = el.querySelector('.mal'), res = el.querySelector('[data-res]'), hrs = el.querySelector('[data-horas]'), sig = el.querySelector('[data-sigue]');
    if (!hayP && d.tipos[o.servicio]) f.elements.sesion.value = d.tipos[o.servicio]; // viene de un servicio de la portada
    const enPasos = () => getComputedStyle(sig.parentElement).display === 'block';
    // cambia de paso en el teléfono y lleva ahí el foco; en pantallas anchas no se nota
    function va(n, foco) { f.dataset.paso = n; marca(); if (foco && enPasos()) { el.querySelector('#rsv-' + (n - 1)).focus({ preventScroll: true }); scrollTo(0, 0); } }
    function marca() { const n = +f.dataset.paso; el.querySelector('[data-num]').setAttribute('aria-label', T('Paso {0} de {1}', n, 3)); el.querySelectorAll('.tramos i').forEach((x, i) => x.classList.toggle('ya', i < n)); el.querySelector('.pide').dataset.en = n; el.querySelector('[data-atras]').hidden = n === 1; f.classList.toggle('con-dia', !!sel.fecha); sig.hidden = n === 3 || (n === 1 && !sel.fecha) || (n === 2 && !sel.hora); }
    // la hora elegida ya no sirve: avisa y, en el teléfono, vuelve al paso donde se elige otra
    function choque(t) { falla(t); if (!sel.hora && enPasos()) { va(sel.fecha ? 2 : 1, true); el.querySelector('.e' + f.dataset.paso + ' h2').insertAdjacentHTML('afterend', '<p class="mal" role="alert" data-choque>' + esc(T(t)) + '</p>'); } }
    el.querySelector('[data-atras]').onclick = () => va(Math.max(1, f.dataset.paso - 1), true); sig.onclick = () => va(+f.dataset.paso + 1, true);
    const falla = (t, c) => { const v = el.querySelector('[data-choque]'); if (v) v.remove(); mal.textContent = T(t); mal.hidden = !t; if (t && c) { c.focus(); c.scrollIntoView({ block: 'center' }); } };
    function pinta() {
      const ms = meses(), [y, m] = mes.split('-').map(Number), uno = new Date(y, m - 1, 1, 12), n = new Date(y, m, 0).getDate(), salto = (uno.getDay() - ini + 7) % 7;
      const sem = Array.from({ length: 7 }, (_, i) => '<span>' + new Date(2023, 0, 1 + ini + i).toLocaleDateString(I.loc, { weekday: 'short' }).replace('.', '') + '</span>').join('');
      let c = ''; for (let i = 1; i <= n; i++) { const k = mes + '-' + String(i).padStart(2, '0'); c += d.libres[k] ? '<button type="button" data-f="' + k + '" aria-pressed="' + (sel.fecha === k) + '" aria-label="' + dia(k) + '">' + i + '</button>' : '<i aria-hidden="true">' + i + '</i>'; }
      cal.innerHTML = '<div class="mes"><button type="button" data-m="-1" aria-label="Mes anterior"' + (ms.some((x) => x < mes) ? '' : ' disabled') + '>' + flecha('m14.500 5-7 7 7 7') + '</button><span aria-live="polite">' + may(uno.toLocaleDateString(I.loc, { month: 'long', year: 'numeric' })) + '</span><button type="button" data-m="1" aria-label="Mes siguiente"' + (ms.some((x) => x > mes) ? '' : ' disabled') + '>' + flecha('m9.500 5 7 7-7 7') + '</button></div><div class="dias">' + sem + '<div style="grid-column:span ' + Math.max(1, salto) + ';' + (salto ? '' : 'display:none') + '"></div>' + c + '</div>' +
        (!ms.length ? '<p class="chico">No quedan fechas libres. Escríbeme y buscamos una.</p>' : sel.fecha ? '' : '<p class="chico">Los días en azul están libres.</p>');
      hrs.innerHTML = sel.fecha ? '<p class="dia-e">' + may(dia(sel.fecha)) + '</p><div class="horas">' + d.libres[sel.fecha].map((h) => '<button type="button" data-hora="' + h + '" aria-pressed="' + (sel.hora === h) + '">' + hora(h) + '</button>').join('') + '</div>' : '';
      const se = f.elements.sesion, que = se.value === NINGUNA ? '' : hayP && se.value ? T(d.paquetes.find((p) => p.id === se.value).nombre) : se.selectedOptions[0].text; res.classList.toggle('falta', !(sel.fecha && sel.hora));
      res.innerHTML = sel.fecha && sel.hora ? (que ? '<b>' + esc(que) + '</b>' : '') + '<span>' + esc(may(dia(sel.fecha)) + ', ' + hora(sel.hora)) + '</span>' : '<span>' + (sel.fecha ? 'Falta elegir la hora.' : 'Falta elegir el día y la hora.') + '</span>'; marca();
    }
    async function refresca() { cal.classList.add('cargando'); const q = sel.paquete; try { const n = await o.datos(q); if (q !== sel.paquete) return; d = n; } catch (e) { falla('No se pudieron cargar las fechas. Revisa tu internet.'); } if (!d.libres[sel.fecha]) sel.fecha = sel.hora = ''; else if (!d.libres[sel.fecha].includes(sel.hora)) sel.hora = ''; if (!meses().includes(mes)) mes = meses()[0] || mes; cal.classList.remove('cargando'); pinta(); }
    f.addEventListener('click', (e) => {
      const b = e.target.closest('[data-m],[data-f],[data-hora]'); if (!b) return; falla('');
      if (b.dataset.m) { const [y, m] = mes.split('-').map(Number), x = new Date(y, m - 1 + +b.dataset.m, 1, 12); mes = x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0'); }
      if (b.dataset.f) { sel.fecha = b.dataset.f; sel.hora = d.libres[sel.fecha].length === 1 ? d.libres[sel.fecha][0] : d.libres[sel.fecha].includes(sel.hora) ? sel.hora : ''; } if (b.dataset.hora) sel.hora = b.dataset.hora;
      const k = b.dataset.f ? '[data-f="' + b.dataset.f + '"]' : b.dataset.hora ? '[data-hora="' + b.dataset.hora + '"]' : '[data-m="' + b.dataset.m + '"]'; pinta(); const x = f.querySelector(k); if (x) x.focus({ preventScroll: true });
      if (b.dataset.f) va(2, true); if (b.dataset.hora) va(3, true);
    });
    f.addEventListener('change', (e) => { 
      if (e.target.name !== 'sesion') return; if (!hayP) return pinta();
      const p = d.paquetes.find((x) => x.id === e.target.value), det = el.querySelector('[data-det]'), antes = sel.hora; det.hidden = !p; det.textContent = p ? [T(p.horas === 1 ? '{0} hora' : '{0} horas', p.horas), ...T(p.incluye || '').split('\n')].filter(Boolean).join(', ') : '';
      sel.paquete = p ? p.id : ''; refresca().then(() => { if (antes && !sel.hora) choque('Esa sesión dura más y no cabe a esa hora. Elige otra.'); });
    });
    f.addEventListener('input', () => falla(''));
    f.addEventListener('submit', async (e) => {
      e.preventDefault(); falla(''); const v = (n) => (f.elements[n] ? f.elements[n].value.trim() : '');
      if (!sel.fecha) { if (enPasos()) va(1, true); return falla('Elige un día en el calendario.'); } if (!sel.hora) { if (enPasos()) va(2, true); return falla('Elige una hora.'); }
      if (v('sesion') === NINGUNA) return falla('Elige qué quieres fotografiar.', f.elements.sesion);
      if (!v('nombre')) return falla('Escribe tu nombre.', f.elements.nombre); if (v('telefono').replace(/\D/g, '').length < 7 && !v('correo')) return falla('Escribe un teléfono o un correo para poder responderte.', f.elements.telefono);
      const b = f.querySelector('.enviar'); b.disabled = true; b.textContent = 'Enviando…';
      try {
        await o.enviar({ paquete: sel.paquete, tipo: hayP ? '' : v('sesion'), fecha: sel.fecha, hora: sel.hora, nombre: v('nombre'), telefono: v('telefono'), correo: v('correo'), lugar: v('lugar'), mensaje: v('mensaje'), idioma: I.en ? 'en' : 'es', sitio: v('sitio') });
        const c = [dia(sel.fecha), hora(sel.hora)];
        el.innerHTML = '<div class="rsv"><div class="listo"><h1 tabindex="-1">Recibí tu solicitud</h1><p>' + esc(T('{0}, aparté tu lugar para el {1} a las {2}.', v('nombre').split(' ')[0], ...c)).replace(/\.\.$/, '.') + '</p><p>Te escribo pronto para confirmarlo.</p>' + (d.whatsapp ? '<a class="enviar" target="_blank" rel="noopener" href="' + esc(wa(d.whatsapp, T('Hola, soy {0}. Acabo de pedir el {1} a las {2} desde tu página', v('nombre'), ...c))) + '">Escribirme por WhatsApp</a>' : '') + '</div></div>';
        const h = el.querySelector('h1'); h.focus({ preventScroll: true }); el.scrollIntoView();
      } catch (x) { falla(x.message); b.disabled = false; b.textContent = 'Pedir esta fecha'; if (x.estado === 409) { await refresca(); choque(x.message); } }
    });
    pinta();
  }
  /* Cotización. o: { responder(r, comentario) -> promesa con los datos nuevos } */
  function cotizacion(el, c, o) {
    I.suma(c.ingles); const $ = (n) => dinero(n, c.moneda), sub = c.lineas.reduce((s, l) => s + l.cantidad * l.precio, 0);
    const est = c.estado === 'aceptada' ? 'Aceptaste esta cotización. Te escribo para confirmar los detalles.' : c.estado === 'rechazada' ? 'Respondiste que no por ahora. Si cambias de idea, escríbeme.' : c.vencida ? 'Esta cotización venció. Escríbeme y te preparo una nueva.' : '';
    el.innerHTML = '<div class="rsv cot"><p class="marca">' + esc(c.estudio) + '</p><h1>' + esc(T('Cotización para {0}', c.nombre)) + '</h1><p class="intro">' + esc([T(c.tipo || ''), c.fecha && dia(c.fecha, { day: 'numeric', month: 'long', year: 'numeric' }), c.lugar].filter(Boolean).join(', ')) + '</p>' + (est ? '<p class="estado">' + est + '</p>' : '') +
      '<table><thead><tr><th scope="col">Qué incluye</th><th scope="col">Precio</th></tr></thead><tbody>' + c.lineas.map((l) => '<tr><td><b>' + (l.cantidad !== 1 ? esc(l.cantidad) + ' × ' : '') + esc(T(l.concepto)) + '</b>' + (l.detalle ? '<small>' + esc(T(l.detalle)) + '</small>' : '') + '</td><td>' + $(l.cantidad * l.precio) + '</td></tr>').join('') + (c.descuento ? '<tr><td>Subtotal</td><td>' + $(sub) + '</td></tr><tr><td>Descuento</td><td>−' + $(c.descuento) + '</td></tr>' : '') + '</tbody><tfoot><tr class="tot"><th scope="row">Total</th><td>' + $(c.total) + '</td></tr>' + (c.deposito ? '<tr><td>Para apartar la fecha</td><td>' + $(c.deposito) + '</td></tr>' : '') + '</tfoot></table>' +
      (c.nota ? '<p class="nota-cot">' + esc(c.nota) + '</p>' : '') + (c.vence && c.estado === 'enviada' && !c.vencida ? '<p class="chico" style="margin-top:20px">' + T('Válida hasta el {0}.', dia(c.vence, { day: 'numeric', month: 'long', year: 'numeric' })) + '</p>' : '') +
      (c.estado === 'enviada' && !c.vencida ? '<div class="resp"><label class="cam"><span>¿Algo que quieras decirme? (opcional)</span><textarea rows="3" maxlength="600"></textarea></label><p class="mal" role="alert" hidden></p><button type="button" class="enviar" data-r="aceptada">Aceptar cotización</button><button type="button" class="enviar claro" data-r="rechazada">No por ahora</button></div>' : '') + '<button type="button" class="plano" data-pdf style="margin-top:20px">Guardar como PDF o imprimir</button></div>';
    el.querySelectorAll('[data-r]').forEach((b) => (b.onclick = async () => { const m = el.querySelector('.mal'); m.hidden = true; el.querySelectorAll('[data-r]').forEach((x) => (x.disabled = true)); try { cotizacion(el, await o.responder(b.dataset.r, el.querySelector('textarea').value), o); el.scrollIntoView(); } catch (e) { m.textContent = T(e.message); m.hidden = false; el.querySelectorAll('[data-r]').forEach((x) => (x.disabled = false)); } }));
    el.querySelector('[data-pdf]').onclick = () => window.print();
  }
  const pide = async (u, c) => { let r; try { r = await fetch(u, c ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(c) } : {}); } catch (e) { throw new Error('Sin conexión. Revisa tu internet e inténtalo de nuevo.'); } const d = await r.json().catch(() => ({})); if (!r.ok) throw Object.assign(new Error(d.error || 'No se pudo enviar. Inténtalo de nuevo.'), { estado: r.status }); return d; };
  window.Reservar = { montar, cotizacion, pide };
})();
