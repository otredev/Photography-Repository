/* panel.js: las secciones del panel. */
(function () {
  const { H, $, $$, pon, fecha, mayus, hora, dinero, campo, marca, editor, hoja, confirma, aviso, pide, haz } = window.P, P = window.P, API = window.API, app = $('#app');
  const S = (P.S = { foto: {}, categoria: {}, coleccion: {}, reserva: {}, cliente: {}, entrega: {}, ajuste: {}, paquete: {}, cotizacion: {}, gasto: {}, plantilla: {}, recordatorio: {}, mensaje: {}, legal: {} }); P.arch = {};
  const EST = { pendiente: 'Por confirmar', confirmada: 'Confirmada', realizada: 'Realizada', cancelada: 'Cancelada' };
  const lista = (t) => Object.entries(S[t]).map(([id, d]) => ({ id, ...d }));
  const pagado = (r) => r.pagos.reduce((s, p) => s + p.monto, 0), debe = (r) => (r.estado === 'cancelada' ? 0 : Math.max(0, r.precio - pagado(r)));
  const orden = (a, b) => (a.fecha + (a.inicio || '00:00')).localeCompare(b.fecha + (b.inicio || '00:00'));
  const norma = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const horas = (r) => (r.inicio ? hora(r.inicio) + (r.fin ? ' a ' + hora(r.fin) : '') : 'Todo el día');
  const pl = (n, u, v) => n + ' ' + (n === 1 ? u : v);
  const copiar = (o) => JSON.parse(JSON.stringify(o));
  const chocan = (a, b) => { if (a.id === b.id || a.fecha !== b.fecha || a.estado === 'cancelada' || b.estado === 'cancelada') return false; const r = (x) => { const m = (h) => +h.slice(0, 2) * 60 + +h.slice(3); if (!x.inicio) return [0, 1440]; const i = m(x.inicio); let f = x.fin ? m(x.fin) : i + 60; if (f <= i) f += 1440; return [i, f]; }; const [i, f] = r(a), [j, g] = r(b); return i < g && j < f; };
  const icono = (d) => ({ crudo: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true">' + d + '</svg>' });
  const SEC = [
    ['inicio', 'Inicio', '<path d="M4 11 12 4l8 7v9h-5v-6H9v6H4z"/>'], ['reservas', 'Reservas', '<path d="M4 6h16v14H4zM4 10.500h16M8 3v5M16 3v5"/>'],
    ['entregas', 'Entregas', '<path d="M12 4v11M7.500 10.500 12 15l4.500-4.500M4 16v4h16v-4"/>'], ['clientes', 'Clientes', '<circle cx="12" cy="8" r="4"/><path d="M4.500 20c.5-4 3.500-6 7.500-6s7 2 7.500 6"/>'],
    ['mensajes', 'Mensajes', '<path d="M4 5h16v11.500H10L5.500 20v-3.500H4z"/>'], ['cotizaciones', 'Cotizaciones', '<path d="M6 3.500h12v17l-3-2-3 2-3-2-3 2zM9 8.500h6M9 12.500h6"/>'],
    ['dinero', 'Dinero', '<path d="M4 20V11h4v9M10 20V5h4v15M16 20v-6h4v6"/>'], ['recordatorios', 'Recordatorios', '<path d="M6 16.500V11a6 6 0 0 1 12 0v5.500l1.500 1.500h-15zM10 20.500h4"/>'],
    ['sitio', 'Sitio', '<path d="M3.500 5h17v14h-17zM3.500 15.500l5-5 4.500 4.500 3-3 4.500 4.500"/><circle cx="15.500" cy="9" r="1.300"/>']
  ];
  const AJ = '<path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.700"/><circle cx="8" cy="17" r="2.700"/>';
  const FIJAS = ['inicio', 'reservas', 'mensajes', 'entregas']; // las que caben en la barra del teléfono; las demás van en Más
  const V = { mes: P.hoy().slice(0, 7), dia: P.hoy(), vista: 'mes', filtro: '', q: '', qc: '', sitio: 'fotos', fotos: '' };
  let ruta = 'inicio', portada = null, abierto = null;

  /* ---------- Entrada ---------- */
  P.entrar = () => {
    $$('dialog').forEach((d) => { d.sucio = false; d.close(); });
    pon(app, H`<main class="entrar"><p class="marca">Mariana Photographer</p><h1>Panel</h1><form><input type="text" name="usuario" autocomplete="username" value="mariana" hidden><label class="campo"><span>Contraseña</span><input type="password" name="clave" autocomplete="current-password" required></label><p class="mal" role="alert" hidden></p><button class="bot">Entrar</button></form></main>`);
    const f = $('form', app), m = $('.mal', app);
    f.onsubmit = async (e) => { e.preventDefault(); m.hidden = true; const b = $('.bot', f); b.disabled = true; try { await API.pide('POST', 'entrar', { clave: f.clave.value }); await cargar(); } catch (x) { m.textContent = x.message; m.hidden = false; } b.disabled = false; };
  };
  async function cargar() {
    let r; try { r = await API.pide('GET', 'estado'); } catch (e) { if (e.estado !== 401) pon(app, H`<main class="entrar"><h1>No se pudo abrir</h1><p>${e.message}</p><button class="bot" data-ac="recargar">Volver a intentar</button></main>`); return; }
    Object.keys(S).forEach((t) => (S[t] = {})); r.registros.forEach(([t, id, d]) => (S[t][id] = d)); P.arch = r.archivos; P.moneda = S.ajuste.negocio.moneda;
    pon(app, H`<header class="barra"><a href="#inicio" class="marca">${S.ajuste.negocio.nombre}</a><nav aria-label="Secciones">${SEC.map(([id, n, d]) => H`<a href="#${id}" class="${FIJAS.includes(id) ? 'f-' + id : 'extra'}">${icono(d)}<span>${n}</span></a>`)}<a href="#mas" class="mas-n">${icono('<path d="M4 7h16M4 12h16M4 17h16"/>')}<span>Más</span></a></nav><div class="util"><a href="#ajustes" aria-label="Ajustes">${icono(AJ)}<span>Ajustes</span></a></div></header>${API.demo ? H`<p class="demo">Vista de prueba: los datos son inventados y lo que cambies se borra al recargar.</p>` : ''}<main id="vista" tabindex="-1"></main>`);
    ir(); if (!S.ajuste.negocio.zona) haz(null, () => pide('PUT', 'ajuste/negocio', { ...S.ajuste.negocio, zona: Intl.DateTimeFormat().resolvedOptions().timeZone })); if (P.push) P.push.arranca();
  }
  function ir() {
    if (!$('#vista')) return; const r = (location.hash.slice(1) || 'inicio').split('/'); const n = VISTAS[r[0]] ? r[0] : 'inicio';
    if (n === 'sitio' && ['fotos', 'portada', 'camara', 'colecciones', 'ingles', 'legales'].includes(r[1])) V.sitio = r[1];
    if (r[1] && P.SUB[n]) P.SUB[n](r[1]); if (n !== ruta || r[1]) scrollTo(0, 0); ruta = n; ver();
  }
  function ver() {
    const v = $('#vista'); if (!v) return; $$('.barra a').forEach((a) => a.getAttribute('href') === '#' + ruta || (a.matches('.mas-n') && !FIJAS.includes(ruta)) ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
    v.className = 'v-' + ruta; pon(v, VISTAS[ruta]()); if (TRAS[ruta]) TRAS[ruta](v);
  }
  P.SUB = { reservas: (x) => { V.vista = x === 'en-linea' ? 'linea' : V.vista; } };
  const pestanas = (l, cual) => H`<div class="pestanas">${l.map(([k, t]) => H`<button data-ac="vista" data-v="${k}" aria-pressed="${cual === k ? 'true' : 'false'}">${t}</button>`)}</div>`;
  const titulo = (t, b) => H`<div class="titulo"><h1>${t}</h1>${b || ''}</div>`;

  /* ---------- Reservas: filas ---------- */
  const fila = (r, conFecha) => H`<li><button class="fila e-${r.estado}" data-ac="reserva" data-id="${r.id}">${conFecha ? H`<span class="cuando"><b>${+r.fecha.slice(8)}</b>${fecha(r.fecha, { month: 'short' })}</span>` : ''}<span class="que"><b>${r.nombre}</b><small>${[r.origen === 'web' && r.estado === 'pendiente' ? 'Pedida desde tu sitio' : '', r.tipo, horas(r), r.lugar].filter(Boolean).join(', ')}</small></span><span class="lado"><i class="est">${EST[r.estado]}</i>${debe(r) ? H`<small>Debe ${dinero(debe(r))}</small>` : ''}</span></button></li>`;

  const VISTAS = {
    inicio() {
      const h = P.hoy(), rs = lista('reserva').sort(orden), prox = rs.filter((r) => r.fecha >= h && r.estado !== 'cancelada' && r.estado !== 'realizada'), mes = h.slice(0, 7);
      const conEntrega = new Set(lista('entrega').map((e) => e.reservaId)), pend = prox.filter((r) => r.estado === 'pendiente'), pasadas = rs.filter((r) => r.fecha < h && ['confirmada', 'pendiente'].includes(r.estado)), sinEntregar = rs.filter((r) => r.estado === 'realizada' && !conEntrega.has(r.id));
      const cobrado = rs.reduce((s, r) => s + r.pagos.filter((p) => p.fecha.slice(0, 7) === mes).reduce((a, p) => a + p.monto, 0), 0), cobrar = rs.filter(debe), tareas = [
        ...pasadas.map((r) => ['Marca si se hizo: ' + r.nombre, fecha(r.fecha, { day: 'numeric', month: 'long' }), 'reserva', r.id]), ...pend.map((r) => [(r.origen === 'web' ? 'Responde la solicitud de ' : 'Confirma a ') + r.nombre, [r.tipo, fecha(r.fecha, { day: 'numeric', month: 'long' })].filter(Boolean).join(', '), 'reserva', r.id]), ...sinEntregar.map((r) => ['Entrega las fotos de ' + r.nombre, [r.tipo, fecha(r.fecha, { day: 'numeric', month: 'long' })].filter(Boolean).join(', '), 'entrega-de', r.id])];
      const extra = P.tareas ? P.tareas() : []; tareas.unshift(...extra); const p = prox[0], dias = p && Math.round((new Date(p.fecha + 'T12:00') - new Date(h + 'T12:00')) / 864e5);
      return H`${titulo(mayus(fecha(h)), H`<button class="bot" data-ac="nueva-reserva">Nueva reserva</button>`)}
        ${p ? H`<button class="proxima" data-ac="reserva" data-id="${p.id}"><span>${dias === 0 ? 'Hoy' : dias === 1 ? 'Mañana' : 'En ' + dias + ' días'}</span><b>${p.nombre}</b><span>${[p.tipo, fecha(p.fecha), horas(p), p.lugar].filter(Boolean).join(', ')}</span></button>` : H`<div class="vacio"><p>No tienes reservas próximas.</p></div>`}
        <dl class="cifras"><div><dt>Cobrado este mes</dt><dd>${dinero(cobrado)}</dd></div><div><dt>Por cobrar</dt><dd>${dinero(cobrar.reduce((s, r) => s + debe(r), 0))}</dd></div><div><dt>Reservas este mes</dt><dd>${rs.filter((r) => r.fecha.slice(0, 7) === mes && r.estado !== 'cancelada').length}</dd></div></dl>
        <div class="dos"><section><h2>Por hacer</h2>${tareas.length ? H`<ul class="lista">${tareas.slice(0, 10).map(([t, s, a, id]) => H`<li><button class="fila" data-ac="${a}" data-id="${id}" data-ir="${id}"><span class="que"><b>${t}</b><small>${s}</small></span></button></li>`)}</ul>` : H`<p class="nota-c">Todo al día.</p>`}</section>
        <section><h2>Próximas reservas</h2>${prox.length > 1 ? H`<ul class="lista">${prox.slice(1, 6).map((r) => fila(r, true))}</ul>` : H`<p class="nota-c">No hay más reservas en la agenda.</p>`}</section></div>`;
    },
    reservas() {
      const rs = lista('reserva').sort(orden), [y, m] = V.mes.split('-').map(Number);
      const cab = H`${titulo('Reservas', H`<button class="bot" data-ac="nueva-reserva" data-dia="${V.vista === 'mes' ? V.dia : ''}">Nueva reserva</button>`)}${pestanas([['mes', 'Calendario'], ['lista', 'Lista'], ['linea', 'En línea']], V.vista)}`;
      if (V.vista === 'linea') return H`${cab}<div id="ed-agenda"></div>`; const bl = S.ajuste.agenda.bloqueos, cerrado = (f) => bl.find((b) => f >= b.desde && f <= b.hasta);
      if (V.vista === 'lista') {
        const q = norma(V.q), l = rs.filter((r) => (!V.filtro || r.estado === V.filtro) && (!q || norma([r.nombre, r.tipo, r.lugar, r.telefono].join(' ')).includes(q))), h = P.hoy(), a = l.filter((r) => r.fecha >= h), b = l.filter((r) => r.fecha < h).reverse();
        return H`${cab}<div class="buscar"><input type="search" data-q="q" value="${V.q}" placeholder="Buscar por nombre, tipo o lugar" aria-label="Buscar reservas"><select data-filtro aria-label="Estado"><option value="">Todas</option>${Object.entries(EST).map(([k, t]) => H`<option value="${k}"${{ crudo: V.filtro === k ? ' selected' : '' }}>${t}</option>`)}</select></div>
          ${l.length ? '' : H`<div class="vacio"><p>${rs.length ? 'Ninguna reserva coincide con la búsqueda.' : 'Aún no hay reservas.'}</p></div>`}${a.length ? H`<h2>Próximas</h2><ul class="lista">${a.map((r) => fila(r, true))}</ul>` : ''}${b.length ? H`<h2>Anteriores</h2><ul class="lista">${b.map((r) => fila(r, true))}</ul>` : ''}`;
      }
      let ini = 7; try { const L = new Intl.Locale(navigator.language); ini = (L.getWeekInfo ? L.getWeekInfo() : L.weekInfo).firstDay; } catch (e) {} ini %= 7;
      const uno = new Date(y, m - 1, 1, 12), salto = (uno.getDay() - ini + 7) % 7, n = Math.ceil((salto + new Date(y, m, 0).getDate()) / 7) * 7, dias = Array.from({ length: n }, (_, i) => new Date(y, m - 1, 1 - salto + i, 12));
      const de = {}; rs.forEach((r) => (de[r.fecha] ||= []).push(r)); const hoyD = de[V.dia] || [];
      return H`${cab}<div class="cal-marco"><section class="cal" aria-label="Calendario"><div class="cal-cab"><h2>${mayus(uno.toLocaleDateString('es', { month: 'long', year: 'numeric' }))}</h2><div><button data-ac="mes" data-n="-1" aria-label="Mes anterior">${icono('<path d="m14.500 5-7 7 7 7"/>')}</button><button data-ac="mes" data-n="0">Hoy</button><button data-ac="mes" data-n="1" aria-label="Mes siguiente">${icono('<path d="m9.500 5 7 7-7 7"/>')}</button></div></div>
        <div class="cal-sem" aria-hidden="true">${dias.slice(0, 7).map((d) => H`<span>${d.toLocaleDateString('es', { weekday: 'short' }).replace('.', '')}</span>`)}</div>
        <div class="cal-dias">${dias.map((d) => { const f = P.iso(d), l = de[f] || []; return H`<button data-ac="dia" data-dia="${f}" class="${d.getMonth() !== m - 1 ? 'fuera' : ''} ${f === P.hoy() ? 'hoy' : ''} ${cerrado(f) ? 'cerrado' : ''}" aria-pressed="${f === V.dia ? 'true' : 'false'}" aria-label="${fecha(f)}${l.length ? ', ' + pl(l.length, 'reserva', 'reservas') : ''}"><b>${d.getDate()}</b>${l.slice(0, 3).map((r) => H`<i class="e-${r.estado}">${r.nombre}</i>`)}${l.length > 3 ? H`<em>+${l.length - 3}</em>` : ''}</button>`; })}</div>
        <p class="leyenda">${Object.entries(EST).map(([k, t]) => H`<span class="e-${k}">${t}</span>`)}</p></section>
        <section class="del-dia"><h2>${mayus(fecha(V.dia))}</h2>${cerrado(V.dia) ? H`<p class="aviso-c">Bloqueado en tu sitio${cerrado(V.dia).nota ? ': ' + cerrado(V.dia).nota : ''}.</p>` : ''}${hoyD.length ? H`<ul class="lista">${hoyD.map((r) => fila(r))}</ul>` : H`<p class="nota-c">Día libre.</p>`}<button class="bot claro" data-ac="nueva-reserva" data-dia="${V.dia}">Agregar en este día</button></section></div>`;
    },
    entregas() {
      const l = lista('entrega').sort((a, b) => b.creada.localeCompare(a.creada)), h = P.hoy();
      return H`${titulo('Entregas', H`<button class="bot" data-ac="nueva-entrega">Nueva entrega</button>`)}${l.length ? H`<ul class="lista">${l.map((e) => { const a = P.arch[e.id] || { n: 0, tam: 0 }, mal = !e.activa ? 'Enlace apagado' : e.vence && e.vence < h ? 'Venció' : ''; return H`<li class="ent-f"><button class="fila" data-ac="entrega" data-id="${e.id}"><span class="que"><b>${e.titulo}</b><small>${[e.cliente, a.n ? pl(a.n, 'archivo', 'archivos') + ', ' + Entrega.peso(a.tam) : '', e.enlace ? 'enlace externo' : '', !a.n && !e.enlace ? 'sin archivos' : ''].filter(Boolean).join(', ')}</small></span><span class="lado">${mal ? H`<i class="est apagado">${mal}</i>` : H`<i class="est">${e.visitas ? 'Vista ' + pl(e.visitas, 'vez', 'veces') : 'Sin abrir'}</i>`}${e.descargas ? H`<small>${pl(e.descargas, 'descarga', 'descargas')}</small>` : ''}</span></button>${mal ? '' : H`<button class="bot claro" data-ac="copiar" data-id="${e.id}" aria-label="Copiar enlace de ${e.titulo}">Copiar enlace</button>`}</li>`; })}</ul>` : H`<div class="vacio"><p>Sube las fotos terminadas y comparte un enlace para que tu cliente las vea y las descargue.</p></div>`}`;
    },
    clientes() {
      const q = norma(V.qc), l = lista('cliente').filter((c) => !q || norma([c.nombre, c.telefono, c.correo].join(' ')).includes(q)).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')), rs = lista('reserva');
      return H`${titulo('Clientes', H`<button class="bot" data-ac="cliente">Nuevo cliente</button>`)}<div class="buscar"><input type="search" data-q="qc" value="${V.qc}" placeholder="Buscar por nombre, teléfono o correo" aria-label="Buscar clientes"></div>${l.length ? H`<ul class="lista">${l.map((c) => { const suyas = rs.filter((r) => r.clienteId === c.id), d = suyas.reduce((s, r) => s + debe(r), 0); return H`<li><button class="fila" data-ac="cliente" data-id="${c.id}"><span class="que"><b>${c.nombre}</b><small>${[c.telefono || c.correo || 'Sin contacto', c.permiso === 'si' ? 'permite publicar' : c.permiso === 'no' ? 'no permite publicar' : ''].filter(Boolean).join(', ')}</small></span><span class="lado"><i class="est">${suyas.length ? pl(suyas.length, 'reserva', 'reservas') : 'Sin reservas'}</i>${d ? H`<small>Debe ${dinero(d)}</small>` : ''}</span></button></li>`; })}</ul>` : H`<div class="vacio"><p>${q ? 'Ningún cliente coincide con la búsqueda.' : 'Cada reserva que guardes agrega a su cliente aquí.'}</p></div>`}`;
    },
    sitio() {
      const p = V.sitio, cab = H`${titulo('Sitio', API.sitio ? H`<a class="bot claro" href="${API.sitio}${p === 'ingles' && !API.demo ? '?lang=en' : ''}" target="_blank" rel="noopener">Ver el sitio</a>` : '')}<div class="pestanas">${[['fotos', 'Fotos'], ['portada', 'Portada'], ['colecciones', 'Portafolio'], ['ingles', 'Inglés'], ['legales', 'Legales']].map(([k, t]) => H`<a href="#sitio/${k}" aria-pressed="${p === k ? 'true' : 'false'}">${t}</a>`)}</div>`;
      if (p === 'legales') return H`${cab}${P.vistaLegales()}`;
      if (p === 'ingles') return H`${cab}<div id="ed-ingles"></div>`;
      if (p === 'camara') return H`<p class="linea"><a class="bot claro" href="#sitio/portada">Volver a Portada</a></p>${titulo('Página de la cámara', API.sitio && !API.demo ? H`<a class="bot claro" href="/dynamic" target="_blank" rel="noopener">Ver la página</a>` : '')}<div id="ed-portada"></div>`;
      if (p === 'portada') return H`${cab}<div id="ed-portada"></div>`;
      if (p === 'colecciones') {
        const cats = lista('categoria').sort((a, b) => a.orden - b.orden), cols = lista('coleccion').sort((a, b) => b.fecha.localeCompare(a.fecha));
        return H`${cab}<div class="linea"><button class="bot" data-ac="coleccion">Nueva colección</button><button class="bot claro" data-ac="categorias">Categorías</button></div>${cats.map((c) => { const l = cols.filter((x) => x.cat === c.id); return H`<h2>${c.nombre}</h2>${l.length ? H`<div class="cols">${l.map((x) => { const f = S.foto[x.fotos[0]]; return H`<button class="col" data-ac="coleccion" data-id="${x.id}">${f ? H`<img src="${f.m}" alt="" loading="lazy">` : H`<i></i>`}<b>${x.titulo}</b><small>${mayus(fecha(x.fecha + '-01', { month: 'long', year: 'numeric' }))}, ${pl(x.fotos.length, 'foto', 'fotos')}</small>${x.publicada && x.fotos.length ? '' : H`<small class="oculta">${x.publicada ? 'No se ve: le faltan fotos' : 'Borrador, no se ve en el sitio'}</small>`}</button>`; })}</div>` : H`<p class="nota-c">Sin colecciones. No aparece en el sitio.</p>`}`; })}`;
      }
      const us = usos(), todas = P.fotos(), F = { '': () => true, libres: ([id]) => !us[id], bloqueadas: ([id]) => P.sinPermiso(id), faltan: ([, f]) => !f.clienteId }, l = todas.filter(F[V.fotos]), enUso = todas.filter(([id]) => us[id] && P.sinPermiso(id));
      return H`${cab}<div class="linea"><label class="bot">Subir fotos<input type="file" accept="image/*" multiple hidden data-subir></label><select data-fotos aria-label="Mostrar">${[['', 'Todas'], ['libres', 'Sin usar'], ['bloqueadas', 'Sin permiso'], ['faltan', 'Falta decir quién aparece']].map(([k, t]) => H`<option value="${k}"${{ crudo: V.fotos === k ? ' selected' : '' }}>${t} (${todas.filter(F[k]).length})</option>`)}</select><p class="nota-c">${pl(l.length, 'foto', 'fotos')}</p></div>${enUso.length ? H`<p class="aviso-c">${enUso.length === 1 ? '1 foto está' : enUso.length + ' fotos están'} en tu portada o tus colecciones sin permiso. No se ve${enUso.length === 1 ? '' : 'n'} en el sitio. <button type="button" class="plano" data-ac="ver-bloq">Ver cuáles</button></p>` : ''}${l.length ? H`<div class="rejilla grande">${l.map(([id, f]) => H`<button data-ac="foto" data-id="${id}" class="${P.sinPermiso(id) ? 'bloq' : ''}" aria-label="${f.alt || f.nombre}${P.sinPermiso(id) ? '. Bloqueada: ' + P.porque(id) : ''}"><img src="${f.p}" alt="" loading="lazy">${P.candado(id)}</button>`)}</div>` : H`<div class="vacio"><p>${todas.length ? 'No hay fotos en este grupo.' : 'Sube tus primeras fotos.'}</p></div>`}`;
    },
    ajustes() {
      const n = S.ajuste.negocio, tam = Object.values(P.arch).reduce((s, a) => s + a.tam, 0);
      return H`${titulo('Ajustes')}<div class="estrecho"><div id="ed-negocio"></div>
        <h2>Agenda en tu teléfono</h2><p>Agrega este enlace en Google Calendar (en computadora: Otros calendarios, Desde URL) o en el calendario del iPhone y verás tus reservas ahí. Quien lo tenga puede ver tu agenda, así que no lo compartas.</p><button class="bot claro" data-ac="agenda">Copiar enlace de la agenda</button>
        <h2>Espacio en entregas</h2><p>${Entrega.peso(tam)} guardados. Cloudflare incluye 10 GB; borra entregas viejas para liberar espacio.</p>
        <h2>Copia de seguridad</h2><p>Descarga un archivo con reservas, clientes, textos y colecciones. No incluye las fotos.</p><button class="bot claro" data-ac="copia">Descargar copia</button>
        ${API.demo ? '' : H`<h2>Sesión</h2><button class="bot claro" data-ac="salir">Cerrar sesión</button>`}</div>`;
    }
  };
  VISTAS.mas = () => H`${titulo('Más')}<ul class="lista">${[...SEC.filter(([id]) => !FIJAS.includes(id)), ['ajustes', 'Ajustes', AJ]].map(([id, n, d]) => H`<li><a class="fila" href="#${id}">${icono(d)}<span class="que"><b>${n}</b></span></a></li>`)}</ul>`;
  const TRAS = {
    reservas(v) { if (V.vista === 'linea') P.montarAgenda($('#ed-agenda', v)); },
    sitio(v) { if (V.sitio === 'ingles') P.montarIngles($('#ed-ingles', v)); if (V.sitio === 'portada' || V.sitio === 'camara') montarPortada($('#ed-portada', v), V.sitio === 'camara'); },
    ajustes(v) {
      const n = copiar(S.ajuste.negocio); n.tiposT = n.tipos.join('\n');
      const ed = editor($('#ed-negocio', v), n, (d) => H`${campo('nombre', 'Nombre del estudio', d.nombre, { ayuda: 'Aparece en el panel y en las entregas.', max: 80 })}${campo('moneda', 'Moneda', d.moneda, { ops: [['USD', 'Dólar'], ['MXN', 'Peso mexicano'], ['EUR', 'Euro'], ['DOP', 'Peso dominicano'], ['COP', 'Peso colombiano'], ['GTQ', 'Quetzal'], ['HNL', 'Lempira'], ['CRC', 'Colón'], ['PEN', 'Sol'], ['CLP', 'Peso chileno'], ['ARS', 'Peso argentino']] })}${campo('tiposT', 'Tipos de sesión', d.tiposT, { area: 5, ayuda: 'Uno por línea. Salen al crear una reserva.' })}<button class="bot" data-h="guarda">Guardar ajustes</button><p class="nota-c" style="margin-top:14px">Zona horaria: ${(d.zona || '').replace(/_/g, ' ')}. <button type="button" class="plano" data-h="zona">Usar la de este aparato</button></p>`,
        { zona: (e, b) => haz(b, async () => { e.d.zona = Intl.DateTimeFormat().resolvedOptions().timeZone; await pide('PUT', 'ajuste/negocio', { ...S.ajuste.negocio, zona: e.d.zona }); ver(); aviso('Zona horaria guardada'); }), guarda: (e, b) => haz(b, async () => { await pide('PUT', 'ajuste/negocio', { ...e.d, tipos: e.d.tiposT.split('\n') }); $('.barra .marca').textContent = S.ajuste.negocio.nombre; aviso('Ajustes guardados'); }) }); void ed;
    }
  };

  /* ---------- Editor de reserva ---------- */
  function abrirReserva(id, base = {}) {
    const n = S.ajuste.negocio, d = id ? copiar({ id, ...S.reserva[id] }) : { nombre: '', clienteId: '', telefono: '', correo: '', tipo: n.tipos[0] || '', fecha: V.dia >= P.hoy() ? V.dia : P.hoy(), inicio: '', fin: '', lugar: '', estado: 'pendiente', motivo: '', precio: 0, pagos: [], notas: '', paqueteId: '', cotizacionId: '', ...base }, paqs = lista('paquete').sort((a, b) => a.orden - b.orden);
    const tipos = [...new Set([...n.tipos, d.tipo].filter(Boolean))], ent = id && lista('entrega').find((e) => e.reservaId === id);
    const v = hoja(id ? d.nombre : 'Nueva reserva', H`<div class="ed"></div>`, { pie: H`${id ? d.estado === 'cancelada' ? H`<button class="plano rojo" data-b="borra">Borrar</button><button class="bot claro" data-b="reactiva">Reactivar</button>` : H`<button class="plano rojo" data-b="cancela">Cancelar reserva</button>` : ''}<button class="bot" data-b="guarda">Guardar</button>` });
    const ed = editor($('.cuerpo', v), d, (d) => H`${d.estado === 'cancelada' ? H`<p class="aviso-c">Esta reserva está cancelada${d.motivo ? ': ' + d.motivo : '.'}</p>` : ''}
      ${campo('nombre', 'Cliente', d.nombre, { req: true, max: 120, extra: ' list="clientes" autocomplete="off"' })}<datalist id="clientes">${lista('cliente').map((c) => H`<option value="${c.nombre}">`)}</datalist>
      <div class="par">${campo('telefono', 'WhatsApp o teléfono', d.telefono, { tipo: 'tel', max: 40 })}${campo('correo', 'Correo', d.correo, { tipo: 'email', max: 160 })}</div>
      <div class="par">${campo('tipo', 'Tipo de sesión', d.tipo, { ops: [['', 'Sin tipo'], ...tipos.map((t) => [t, t])] })}${d.estado === 'cancelada' ? '' : campo('estado', 'Estado', d.estado, { ops: Object.entries(EST).filter(([k]) => k !== 'cancelada') })}</div>
      ${paqs.length ? campo('paqueteId', 'Paquete', d.paqueteId, { ops: [['', 'Sin paquete'], ...paqs.map((p) => [p.id, p.nombre + (p.precio ? ', ' + dinero(p.precio) : '')])] }) : ''}
      <div class="tres">${campo('fecha', 'Fecha', d.fecha, { tipo: 'date', req: true })}${campo('inicio', 'Empieza', d.inicio, { tipo: 'time' })}${campo('fin', 'Termina', d.fin, { tipo: 'time' })}</div><p class="aviso-c" data-choque hidden></p>
      ${campo('lugar', 'Lugar', d.lugar, { max: 200 })}
      <fieldset><legend>Cobro</legend><div class="par">${campo('precio', 'Precio total', d.precio || '', { tipo: 'number', extra: ' min="0" step="0.01" inputmode="decimal"' })}<p class="saldo" data-saldo></p></div>
      ${d.pagos.map((p, i) => H`<div class="pago">${campo('pagos.' + i + '.fecha', 'Fecha', p.fecha, { tipo: 'date' })}${campo('pagos.' + i + '.monto', 'Pago', p.monto || '', { tipo: 'number', extra: ' min="0" step="0.01" inputmode="decimal"' })}${campo('pagos.' + i + '.nota', 'Nota', p.nota, { ph: 'Depósito, efectivo…', max: 80 })}<button type="button" class="plano" data-h="quitaPago" data-i="${i}">Quitar</button></div>`)}<button type="button" class="bot claro" data-h="pago">Agregar pago</button></fieldset>
      ${campo('notas', 'Notas', d.notas, { area: 4, ayuda: 'Solo las ves tú.' })}
      ${id ? H`<div class="linea"><button type="button" class="bot claro" data-h="wa">Enviar mensaje</button><button type="button" class="bot claro" data-h="recuerda">Crear recordatorio</button><button type="button" class="bot claro" data-h="entrega">${ent ? 'Abrir su entrega' : 'Crear entrega de fotos'}</button></div>` : ''}`,
    {
      pago(e) { e.d.pagos.push({ fecha: P.hoy(), monto: 0, nota: '' }); e.ensucia(); e.pinta(); const c = $$('.pago', e.el).pop(); c.querySelector('[type=number]').focus(); }, quitaPago(e, b) { e.d.pagos.splice(+b.dataset.i, 1); e.ensucia(); e.pinta(); },
      async wa() { if (v.sucio && !(await guarda())) return; const r = S.reserva[id]; v.close(); P.mensaje({ clienteId: r.clienteId, reservaId: id, uso: r.estado === 'pendiente' ? 'pendiente' : 'recordar' }); }, async recuerda() { if (v.sucio && !(await guarda())) return; v.close(); P.recordatorio('', { reservaId: id, texto: d.nombre + ': ' }); },
      async entrega() { if (v.sucio && !(await guarda())) return; v.close(); ent ? abrirEntrega(ent.id) : entregaDe(id); }
    });
    ed.tras = (r) => {
      if (r === 'paqueteId' || (r === 'inicio' && d.paqueteId && !d.fin)) { const p = S.paquete[d.paqueteId]; if (p) { if (r === 'paqueteId') { if (p.precio) d.precio = p.precio; if (p.tipo && tipos.includes(p.tipo)) d.tipo = p.tipo; } if (d.inicio) { const m = +d.inicio.slice(0, 2) * 60 + +d.inicio.slice(3) + p.horas * 60; d.fin = String(Math.floor(m / 60) % 24).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); } ['precio', 'tipo', 'fin'].forEach((k) => ($('[data-r=' + k + ']', ed.el).value = d[k] || '')); } }
      if (r === 'nombre') { const c = lista('cliente').find((c) => c.nombre === d.nombre); if (c) { d.clienteId = c.id; ['telefono', 'correo'].forEach((k) => { if (!d[k] && c[k]) { d[k] = c[k]; $('[data-r=' + k + ']', ed.el).value = c[k]; } }); } else if (!id) d.clienteId = ''; }
      const c = d.fecha ? lista('reserva').filter((x) => chocan({ ...d, id: id || '-' }, x)) : [], z = $('[data-choque]', ed.el); z.hidden = !c.length; z.textContent = c.length ? 'Ojo: se cruza con ' + c.map((x) => x.nombre + ' (' + horas(x).toLowerCase() + ')').join(' y ') + '.' : '';
      const p = pagado(d), f = d.precio - p; $('[data-saldo]', ed.el).textContent = !d.precio && !p ? '' : f > 0 ? 'Pagado ' + dinero(p) + ', faltan ' + dinero(f) : 'Pagado completo';
    }; ed.tras();
    const guarda = async (b, cambio = {}) => { if (!ed.valida()) return false; return haz(b, async () => { const r = await pide(id ? 'PUT' : 'POST', 'reserva' + (id ? '/' + id : ''), { ...d, ...cambio }); id = r.id; v.sucio = false; V.dia = d.fecha; V.mes = d.fecha.slice(0, 7); ver(); return true; }); };
    $('.pie', v).onclick = async (e) => {
      const b = e.target.closest('[data-b]'); if (!b) return; const k = b.dataset.b;
      if (k === 'guarda' && (await guarda(b))) { v.close(); aviso('Reserva guardada'); }
      if (k === 'cancela') { const r = await confirma('¿Cancelar esta reserva?', 'El día queda libre. La reserva se conserva en tu historial y puedes reactivarla.', 'Cancelar reserva', { campo: 'Motivo (opcional)' }); if (r && (await guarda(b, { estado: 'cancelada', motivo: r.texto }))) { v.close(); aviso('Reserva cancelada'); } }
      if (k === 'reactiva' && (await guarda(b, { estado: 'pendiente', motivo: '' }))) { v.close(); aviso('Reserva reactivada, por confirmar'); }
      if (k === 'borra' && (await confirma('¿Borrar esta reserva?', 'Se elimina de tu historial y no se puede recuperar.', 'Borrar reserva'))) if (await haz(b, () => pide('DELETE', 'reserva/' + id))) { v.sucio = false; v.close(); ver(); aviso('Reserva borrada'); }
    };
  }

  /* ---------- Cliente ---------- */
  function abrirCliente(id) {
    const d = { permiso: '', menor: false, permisoDe: '', permisoRel: '', permisoComo: '', permisos: [], ...(id ? copiar(S.cliente[id]) : { nombre: '', telefono: '', correo: '', notas: '' }) }, suyas = P.fotos().filter(([, f]) => id && f.clienteId === id), antesP = d.permiso, rs = lista('reserva').filter((r) => id && r.clienteId === id).sort(orden).reverse();
    const v = hoja(id ? d.nombre : 'Nuevo cliente', '', { pie: H`${id ? H`<button class="plano rojo" data-b="borra">Borrar</button>` : ''}<button class="bot" data-b="guarda">Guardar</button>` });
    const ed = editor($('.cuerpo', v), d, (d) => H`${campo('nombre', 'Nombre', d.nombre, { req: true, max: 120 })}<div class="par">${campo('telefono', 'WhatsApp o teléfono', d.telefono, { tipo: 'tel', max: 40 })}${campo('correo', 'Correo', d.correo, { tipo: 'email', max: 160 })}</div>${campo('notas', 'Notas', d.notas, { area: 3, ayuda: 'Gustos, familia, fechas importantes. Solo las ves tú.' })}
      <fieldset class="permiso"><legend>Permiso para publicar sus fotos</legend><p class="nota-c">Sin permiso, el panel no te deja usar sus fotos en el sitio. Sus entregas privadas no cambian.</p>${marca('menor', 'Es menor de edad', d.menor, 'El permiso lo da su madre, su padre o su tutor.')}<p class="aviso-c" data-quince hidden>Tiene una sesión de quince años. Revisa si es menor de edad.</p>
        ${campo('permiso', '¿Autoriza publicar?', d.permiso, { ops: [['', 'Todavía no le pregunto'], ['si', 'Sí, dio permiso'], ['no', 'No dio permiso']] })}<div data-detalle hidden><div class="par">${campo('permisoDe', '¿Quién respondió?', d.permisoDe, { max: 120 })}<div data-rel>${campo('permisoRel', 'Es su', d.permisoRel, { ops: [['', 'Elige'], ['Madre', 'Madre'], ['Padre', 'Padre'], ['Tutor legal', 'Tutor legal']] })}</div></div>${campo('permisoComo', '¿Cómo quedó?', d.permisoComo, { ops: [['', 'Elige'], ...['Contrato firmado', 'Formulario en papel', 'Mensaje de WhatsApp', 'Correo'].map((x) => [x, x])], ayuda: 'Guarda la prueba: el papel, el mensaje o el correo.' })}</div>
        ${id ? H`<div class="linea"><button type="button" class="bot claro" data-h="pedir">Pedir permiso por mensaje</button>${suyas.length ? H`<span class="nota-c">${pl(suyas.length, 'foto suya', 'fotos suyas')} en tu biblioteca</span>` : ''}</div>` : ''}${d.permisos.length ? H`<details class="tabla"><summary>Historial del permiso</summary><ul>${d.permisos.slice().reverse().map((x) => H`<li class="nota-c">${new Date(x.cuando).toLocaleString('es', { day: 'numeric', month: 'long', year: 'numeric', hour: 'numeric', minute: '2-digit' })}: ${x.permiso === 'si' ? 'sí' : x.permiso === 'no' ? 'no' : 'sin respuesta'}${x.de ? ', ' + x.de : ''}${x.rel ? ' (' + x.rel.toLowerCase() + ')' : ''}${x.como ? ', ' + x.como.toLowerCase() : ''}</li>`)}</ul></details>` : ''}</fieldset>
      ${id ? H`<div class="linea"><button type="button" class="bot claro" data-h="mensaje">Enviar mensaje</button><button type="button" class="bot claro" data-h="cotiza">Nueva cotización</button><button type="button" class="bot claro" data-h="reserva">Nueva reserva</button></div>${rs.length ? H`<h3>Historial, ${dinero(rs.reduce((s, r) => s + pagado(r), 0))} pagados</h3><ul class="lista">${rs.map((r) => fila(r, true))}</ul>` : ''}${P.historial(id)}` : ''}`, { async pedir() { if (v.sucio && !(await guardaC())) return; v.close(); P.mensaje({ clienteId: id, uso: 'permiso' }); }, mensaje() { v.close(); P.mensaje({ clienteId: id }); }, cotiza() { v.close(); P.cotizacion('', { nombre: d.nombre, clienteId: id, telefono: d.telefono, correo: d.correo }); }, reserva() { v.close(); abrirReserva('', { nombre: d.nombre, clienteId: id, telefono: d.telefono, correo: d.correo }); } });
    ed.tras = (r) => { if (r === 'permiso' && d.permiso && !d.permisoDe && !d.menor) { d.permisoDe = d.nombre; $('[data-r=permisoDe]', ed.el).value = d.nombre; } $('[data-detalle]', ed.el).hidden = !d.permiso; $('[data-rel]', ed.el).hidden = !d.menor; $('[data-quince]', ed.el).hidden = d.menor || !rs.some((x) => /quince/i.test(x.tipo)); }; ed.tras();
    const guardaC = async (b) => { if (!ed.valida()) return false; const u = usos(), en = suyas.filter(([f]) => u[f]).length;
      if (antesP === 'si' && d.permiso !== 'si' && en && !(await confirma('¿Quitar el permiso?', pl(en, 'foto suya dejará', 'fotos suyas dejarán') + ' de verse en tu sitio en este momento.', 'Quitar permiso'))) return false;
      return haz(b, async () => { await pide(id ? 'PUT' : 'POST', 'cliente' + (id ? '/' + id : ''), d); v.sucio = false; ver(); return true; }); };
    $('.pie', v).onclick = async (e) => { const b = e.target.closest('[data-b]'); if (!b) return;
      if (b.dataset.b === 'guarda') { if (await guardaC(b)) { v.close(); aviso('Cliente guardado'); } }
      else if (await confirma('¿Borrar a ' + d.nombre + '?', 'Se eliminan sus datos de contacto y notas. No se puede recuperar.', 'Borrar cliente')) if (await haz(b, () => pide('DELETE', 'cliente/' + id))) { v.sucio = false; v.close(); ver(); } };
  }

  /* ---------- Entregas ---------- */
  const entregaDe = (rid) => { const r = S.reserva[rid], e = lista('entrega').find((x) => x.reservaId === rid); if (e) return abrirEntrega(e.id); abrirEntrega('', { titulo: (r.tipo ? r.tipo + ' de ' : '') + r.nombre, cliente: r.nombre, telefono: r.telefono, reservaId: rid }); };
  async function abrirEntrega(id, base = {}) {
    const d = id ? copiar(S.entrega[id]) : { titulo: '', cliente: '', telefono: '', mensaje: '', enlace: '', clave: '', vence: '', activa: true, reservaId: '', ...base };
    let arch = [], cola = [], sube = 0; const v = hoja(id ? d.titulo : 'Nueva entrega', '', { clase: 'ancha', pie: H`${id ? H`<button class="plano rojo" data-b="borra">Borrar</button>` : ''}<button class="bot" data-b="guarda">${id ? 'Guardar' : 'Crear y subir fotos'}</button>`, alCerrar: () => { if (abierto === v) abierto = null; } }); abierto = v;
    const ed = editor($('.cuerpo', v), d, (d) => H`${id ? H`<div class="enlace"><p>${API.enlace(S.entrega[id])}</p><div class="linea"><button type="button" class="bot" data-h="copia">Copiar enlace</button><button type="button" class="bot claro" data-h="manda">Enviar al cliente</button><button type="button" class="bot claro" data-h="mira">Ver como cliente</button></div></div>
      <div class="zona" data-zona><label class="bot claro">Subir fotos o videos<input type="file" multiple hidden data-archivos></label><p>Se guardan en calidad original. También puedes arrastrarlos aquí.</p></div><div data-arch></div><h3>Detalles</h3>` : ''}
      ${campo('titulo', 'Título', d.titulo, { req: true, max: 120, ph: 'Boda de Ana y Luis' })}<div class="par">${campo('cliente', 'Cliente', d.cliente, { max: 120 })}${campo('telefono', 'WhatsApp', d.telefono, { tipo: 'tel', max: 40 })}</div>${campo('mensaje', 'Mensaje para el cliente', d.mensaje, { area: 3, max: 2000 })}
      <div class="par">${campo('vence', 'Disponible hasta', d.vence, { tipo: 'date', ayuda: 'Vacío: no vence.' })}${campo('clave', 'Clave', d.clave, { max: 40, ayuda: 'Vacía: entra cualquiera con el enlace.', extra: ' autocomplete="off" autocapitalize="none"' })}</div>
      ${campo('enlace', 'Carpeta de Drive, Dropbox u otra', d.enlace, { tipo: 'url', ph: 'https://', ayuda: 'Opcional. Se agrega un botón que abre esa carpeta.', max: 1000 })}
      ${id ? H`${marca('activa', 'Enlace encendido', d.activa, 'Apágalo para que nadie pueda entrar.')}<button type="button" class="plano" data-h="nuevo">Cambiar el enlace por uno nuevo</button>` : ''}`,
    {
      copia: () => P.copia(API.enlace(S.entrega[id])),
      async manda() { if (v.sucio && !(await guarda())) return; P.mensaje({ entregaId: id, reservaId: d.reservaId, clienteId: (S.reserva[d.reservaId] || {}).clienteId, uso: 'entrega' }); },
      async mira() { if (v.sucio && !(await guarda())) return; if (API.mirar) return API.mirar(id); open(API.enlace(S.entrega[id]), '_blank', 'noopener'); },
      async nuevo(e, b) { if (await confirma('¿Cambiar el enlace?', 'El enlace anterior deja de funcionar y tendrás que enviar el nuevo.', 'Cambiar enlace')) if (await haz(b, () => pide('POST', 'entrega/' + id + '/enlace', {}))) { $('.enlace p', ed.el).textContent = API.enlace(S.entrega[id]); ver(); aviso('Enlace nuevo listo'); } },
      async quitaA(e, b) { if (await confirma('¿Borrar este archivo?', 'Tu cliente ya no podrá descargarlo.', 'Borrar archivo')) if (await haz(b, () => API.pide('DELETE', 'archivo/' + b.dataset.id))) { arch = arch.filter((a) => a.id !== b.dataset.id); cuenta(); archivos(); } }
    });
    const cuenta = () => { P.arch[id] = { n: arch.length, tam: arch.reduce((s, a) => s + a.tam, 0) }; ver(); };
    const archivos = () => { const z = $('[data-arch]', ed.el); if (!z) return; const malos = cola.filter((c) => c.mal), van = cola.filter((c) => !c.mal && !c.ok);
      pon(z, H`${van.length ? H`<div class="sube" role="status"><p>Subiendo, faltan ${pl(van.length, 'archivo', 'archivos')}. No cierres esta página.</p><progress max="1" value="${cola.reduce((s, c) => s + (c.ok || c.mal ? 1 : c.p || 0), 0) / cola.length}"></progress></div>` : ''}${malos.map((c) => H`<p class="mal">${c.f.name}: ${c.mal}</p>`)}
        ${arch.length ? H`<p class="nota-c">${pl(arch.length, 'archivo', 'archivos')}, ${Entrega.peso(arch.reduce((s, a) => s + a.tam, 0))}</p><ul class="arch">${arch.map((a) => H`<li>${a.mini ? H`<img src="${API.mini(S.entrega[id], a)}" alt="" loading="lazy">` : H`<i>${(a.nombre.split('.').pop() || '').slice(0, 4)}</i>`}<span>${a.nombre}<small>${Entrega.peso(a.tam)}</small></span><button type="button" class="plano" data-h="quitaA" data-id="${a.id}" aria-label="Borrar ${a.nombre}">Borrar</button></li>`)}</ul>` : ''}`); };
    async function mete(fs) {
      if (!cola.some((c) => !c.ok && !c.mal)) cola = []; cola.push(...fs.map((f) => ({ f }))); archivos();
      const obrero = async () => { let c; while ((c = cola.find((x) => !x.va))) { c.va = true; try { arch.push(await API.subirArchivo(id, c.f, (p) => { c.p = p; const b = $('.sube progress', ed.el); if (b) b.value = cola.reduce((s, x) => s + (x.ok || x.mal ? 1 : x.p || 0), 0) / cola.length; })); c.ok = true; } catch (e) { c.mal = e.message; } arch.sort((a, b) => a.nombre.localeCompare(b.nombre, 'es', { numeric: true })); cuenta(); archivos(); } };
      while (sube < 3 && cola.some((x) => !x.va)) { sube++; obrero().finally(() => sube--); }
    }
    addEventListener('beforeunload', (e) => { if (sube) e.preventDefault(); }, { once: false });
    ed.el.addEventListener('change', (e) => { if (e.target.matches('[data-archivos]')) { mete([...e.target.files]); e.target.value = ''; } });
    ['dragover', 'drop'].forEach((t) => ed.el.addEventListener(t, (e) => { if (!id) return; e.preventDefault(); if (t === 'drop') mete([...e.dataTransfer.files]); }));
    const guarda = async (b) => ed.valida() && haz(b, async () => { const n = !id, r = await pide(id ? 'PUT' : 'POST', 'entrega' + (id ? '/' + id : ''), d); id = r.id; v.sucio = false; ver(); if (n) { v.close(); abrirEntrega(id); aviso('Entrega creada. Ahora sube las fotos.'); } return true; });
    $('.pie', v).onclick = async (e) => { const b = e.target.closest('[data-b]'); if (!b) return; if (b.dataset.b === 'guarda') { const era = id; if ((await guarda(b)) && era) { aviso('Entrega guardada'); $('h2', v).textContent = d.titulo; } }
      else if (await confirma('¿Borrar esta entrega?', 'Se borran sus ' + pl(arch.length, 'archivo', 'archivos') + ' y el enlace deja de funcionar. No se puede recuperar.', 'Borrar entrega')) if (await haz(b, () => pide('DELETE', 'entrega/' + id))) { cola = []; delete P.arch[id]; v.sucio = false; v.close(); ver(); aviso('Entrega borrada'); } };
    if (id) haz(null, async () => { arch = (await API.pide('GET', 'entrega/' + id + '/archivos')).archivos; archivos(); });
  }

  /* ---------- Sitio: fotos ---------- */
  function usos() {
    const u = {}, p = S.ajuste.portada, m = (id, t) => { if (id) (u[id] ||= new Set()).add(t); };
    [p.principal, ...p.muro, ...p.pantalla, ...p.frase.fotos, ...p.servicios.map((s) => s.foto)].forEach((x) => m(x, 'Página de la cámara')); [...(p.inicio || []), ...(p.seleccion || []), ...P.dosDe(p)].forEach((x) => m(x, 'Portada'));
    lista('coleccion').forEach((c) => c.fotos.forEach((x) => m(x, c.titulo))); return u;
  }
  function abrirFoto(id) {
    const f = S.foto[id], d = copiar(f), u = [...(usos()[id] || [])];
    const v = hoja('Foto', '', { clase: 'ancha', pie: H`<button class="plano rojo" data-b="borra">Borrar</button><button class="bot" data-b="guarda">Guardar</button>` });
    const ed = editor($('.cuerpo', v), d, (d) => H`<img class="vista-f" src="${f.m}" alt="${f.alt}">${campo('clienteId', '¿Quién aparece?', d.clienteId || '', { ops: P.quienes() })}<p class="aviso-c" data-per hidden></p>${campo('alt', 'Descripción', d.alt, { max: 300, ayuda: 'Qué se ve en la foto. Ayuda a Google y a quien no puede verla.' })}<p class="nota-c">${f.nombre}, ${f.w} × ${f.h}. ${u.length ? 'Se usa en: ' + u.join(', ') + '.' : 'No se usa en el sitio.'}</p>`);
    ed.tras = () => { const c = S.cliente[d.clienteId], mal = c && c.permiso !== 'si', z = $('[data-per]', ed.el); z.hidden = !mal; z.textContent = mal ? c.nombre + (c.permiso === 'no' ? ' no dio permiso' : ' todavía no dio permiso') + ' para publicar. No puedes usar esta foto en el sitio' + (u.length ? ' y se ocultará de: ' + u.join(', ') : '') + '.' : ''; }; ed.tras();
    $('.pie', v).onclick = async (e) => { const b = e.target.closest('[data-b]'); if (!b) return;
      if (b.dataset.b === 'guarda') { if (await haz(b, () => pide('PUT', 'foto/' + id, d))) { v.sucio = false; v.close(); ver(); aviso('Foto guardada'); } }
      else if (await confirma('¿Borrar esta foto?', (u.length ? 'También se quita de: ' + u.join(', ') + '. ' : '') + 'No se puede recuperar.', 'Borrar foto')) if (await haz(b, () => pide('DELETE', 'foto/' + id))) { portada = null; v.sucio = false; v.close(); ver(); aviso('Foto borrada'); } };
  }

  /* ---------- Sitio: portada ---------- */
  /* Las dos páginas comparten textos, servicios y contacto, que se editan en Portada.
     Lo que solo usa la página de la cámara (/dynamic) se edita aparte, en #sitio/camara. */
  function montarPortada(el, camara) {
    if (!portada) { portada = { d: copiar(S.ajuste.portada), sucia: false }; const d = portada.d; d.inicio ||= []; d.seleccion ||= []; d.sobre = { texto: (d.sobre || {}).texto || '', fotos: P.dosDe(d) }; }
    const barra = () => H`<div class="guardar"${{ crudo: portada.sucia ? '' : ' hidden' }}><span>Cambios sin guardar</span><button type="button" class="plano" data-h="deshace">Descartar</button><button type="button" class="bot" data-h="guarda">${camara ? 'Guardar página' : 'Guardar portada'}</button></div>`;
    const ed = editor(el, portada.d, camara ? (d) => H`<div class="estrecho">
      <p class="nota-c">Estas fotos son solo para /dynamic. Los textos, los servicios y el contacto son los mismos en las dos páginas y se editan en Portada. Si en Portada no has elegido fotos de arriba o trabajos seleccionados, se toman del muro de aquí.</p>
      <h2>Fotos del recorrido y del muro</h2><p class="nota-c">Salen de detrás de la cámara y llenan el muro. Si son pocas, se repiten.</p>${P.tira('muro', d.muro)}
      <h2>Foto principal</h2><p class="nota-c">Se abre a pantalla completa al final del recorrido. Mejor horizontal.</p><div class="ranuras">${P.ranura('principal', 'Foto principal', d.principal)}</div>
      <h2>Fotos en la pantalla de la cámara</h2>${P.tira('pantalla', d.pantalla)}
      <h2>Fotos junto a la frase grande (4)</h2>${P.tira('frase.fotos', d.frase.fotos)}
      <h2>Foto de cada servicio</h2><div class="ranuras">${d.servicios.map((s, i) => P.ranura('servicios.' + i + '.foto', s.titulo, s.foto))}</div></div>${barra()}` : (d) => H`<div class="estrecho">
      <h2>Fotos de arriba</h2><p class="nota-c">Se ven de tres en tres y se pasan con las flechas. Mejor verticales. Si no eliges ninguna, se eligen solas.</p>${P.tira('inicio', d.inicio)}
      <h2>Textos</h2>${campo('entrada', 'Frase de la entrada', d.entrada, { max: 80 })}${campo('frase.texto', 'Frase grande', d.frase.texto, { area: 3, max: 400 })}${campo('sobre.texto', 'Sobre ti (opcional)', d.sobre.texto, { area: 5, max: 1500, ayuda: 'Aparece debajo de la frase grande. Deja una línea en blanco entre párrafos.' })}
      <h3>Fotos junto a la frase (2)</h3><p class="nota-c">Una puede ser tuya. Mejor verticales.</p>${P.tira('sobre.fotos', d.sobre.fotos)}
      <h2>Trabajos seleccionados</h2><p class="nota-c">Tus mejores fotos, sin recortar. Si no eliges ninguna, se eligen solas.</p>${P.tira('seleccion', d.seleccion)}
      <h2>Servicios</h2>${d.servicios.map((s, i) => H`<div class="servicio solo"><div>${campo('servicios.' + i + '.titulo', 'Nombre', s.titulo, { max: 24, req: true })}${campo('servicios.' + i + '.detalle', 'Descripción', s.detalle, { area: 4, max: 400, ayuda: 'Qué incluye: horas, fotos, entrega.' })}${campo('servicios.' + i + '.precio', 'Precio (opcional)', s.precio || '', { max: 30, ayuda: 'Como quieras que se lea, por ejemplo: Desde $250.' })}<button type="button" class="plano" data-h="quitaS" data-i="${i}">Quitar servicio</button></div></div>`)}${d.servicios.length < 6 ? H`<button type="button" class="bot claro" data-h="masS">Agregar servicio</button>` : ''}
      <h2>Contacto</h2>${campo('contacto.frase', 'Frase', d.contacto.frase, { max: 160 })}${campo('contacto.correo', 'Correo', d.contacto.correo, { tipo: 'email', max: 160 })}${campo('contacto.whatsapp', 'WhatsApp', d.contacto.whatsapp, { tipo: 'tel', max: 40, ayuda: 'Con código de país, por ejemplo +1 555 555 0142.' })}${campo('contacto.instagram', 'Instagram', d.contacto.instagram, { max: 60, ayuda: 'Solo tu usuario, sin @.' })}
      ${marca('muestra', 'Mostrar el aviso de contenido de muestra', d.muestra, 'Quítalo cuando el sitio tenga tus fotos y tus datos.')}
      <h2>Página de la cámara</h2><p class="nota-c">Es la portada anterior y está en la dirección /dynamic. Sus fotos se editan aparte.</p><a class="bot claro" href="#sitio/camara">Editar página de la cámara</a></div>${barra()}`,
    {
      quitaS(e, b) { e.d.servicios.splice(+b.dataset.i, 1); e.ensucia(); e.pinta(); }, masS(e) { e.d.servicios.push({ titulo: '', detalle: '', precio: '', foto: '' }); e.ensucia(); e.pinta(); },
      deshace() { portada = null; ver(); }, async guarda(e, b) { if (!e.d.muro.length) return aviso('Elige al menos una foto para el muro de la página de la cámara.', true); if (!ed.valida()) return; if (await haz(b, () => pide('PUT', 'ajuste/portada', e.d))) { portada = null; ver(); aviso(camara ? 'Página guardada' : 'Portada guardada'); } }
    });
    ed.max = { 'frase.fotos': 4, pantalla: 12, muro: 60, inicio: 9, seleccion: 24, 'sobre.fotos': 2 }; ed.alCambiar = () => { portada.sucia = true; $('.guardar', el).hidden = false; };
  }

  /* ---------- Sitio: colecciones y categorías ---------- */
  function abrirColeccion(id) {
    const cats = lista('categoria').sort((a, b) => a.orden - b.orden); if (!cats.length) { aviso('Primero crea una categoría.', true); return abrirCategorias(); }
    const d = id ? copiar(S.coleccion[id]) : { titulo: '', cat: cats[0].id, fecha: P.hoy().slice(0, 7), lugar: '', texto: '', fotos: [], publicada: true }; d.mes = d.fecha.slice(5); d.ano = +d.fecha.slice(0, 4);
    const meses = Array.from({ length: 12 }, (_, i) => [String(i + 1).padStart(2, '0'), mayus(new Date(2024, i, 5).toLocaleDateString('es', { month: 'long' }))]);
    const v = hoja(id ? d.titulo : 'Nueva colección', '', { clase: 'ancha', pie: H`${id ? H`<button class="plano rojo" data-b="borra">Borrar</button>` : ''}<button class="bot" data-b="guarda">Guardar</button>` });
    const ed = editor($('.cuerpo', v), d, (d) => H`${campo('titulo', 'Título', d.titulo, { req: true, max: 120 })}<div class="tres">${campo('cat', 'Categoría', d.cat, { ops: cats.map((c) => [c.id, c.nombre]) })}${campo('mes', 'Mes', d.mes, { ops: meses })}${campo('ano', 'Año', d.ano, { tipo: 'number', extra: ' min="1950" max="2100" required' })}</div>${campo('lugar', 'Lugar', d.lugar, { max: 120 })}${campo('texto', 'Texto', d.texto, { area: 5, ayuda: 'Deja una línea en blanco para separar párrafos.', max: 6000 })}<h3>Fotos</h3><p class="nota-c">La primera es la que se ve en la lista de colecciones.</p>${P.tira('fotos', d.fotos)}${marca('publicada', 'Mostrar en el sitio', d.publicada)}`);
    $('.pie', v).onclick = async (e) => { const b = e.target.closest('[data-b]'); if (!b) return;
      if (b.dataset.b === 'guarda') { if (ed.valida() && (await haz(b, () => pide(id ? 'PUT' : 'POST', 'coleccion' + (id ? '/' + id : ''), { ...d, fecha: d.ano + '-' + d.mes })))) { v.sucio = false; v.close(); ver(); aviso('Colección guardada'); } }
      else if (await confirma('¿Borrar esta colección?', 'Las fotos se quedan en tu biblioteca.', 'Borrar colección')) if (await haz(b, () => pide('DELETE', 'coleccion/' + id))) { v.sucio = false; v.close(); ver(); aviso('Colección borrada'); } };
  }
  function abrirCategorias() {
    const v = hoja('Categorías', ''), c = $('.cuerpo', v), pinta = () => { const l = lista('categoria').sort((a, b) => a.orden - b.orden);
      pon(c, H`<p class="nota-c">Este es el orden de las categorías en tu portafolio.</p><ul class="cats">${l.map((x, i) => H`<li><input value="${x.nombre}" data-id="${x.id}" maxlength="60" aria-label="Nombre de ${x.nombre}"><button class="plano" data-k="sube" data-i="${i}" ${{ crudo: i ? '' : 'disabled' }}>Subir</button><button class="plano rojo" data-k="borra" data-id="${x.id}">Borrar</button></li>`)}</ul><form class="nueva"><input name="n" placeholder="Nueva categoría" aria-label="Nueva categoría" maxlength="60" required><button class="bot">Agregar</button></form>`);
      $('form', c).onsubmit = async (e) => { e.preventDefault(); if (await haz($('.nueva .bot', c), () => pide('POST', 'categoria', { nombre: $('.nueva input', c).value, orden: l.length ? l[l.length - 1].orden + 1 : 0 }))) { pinta(); ver(); } };
      $$('[data-k]', c).forEach((b) => (b.onclick = async () => { if (b.dataset.k === 'sube') { const i = +b.dataset.i, n = l.slice(); n.splice(i - 1, 0, n.splice(i, 1)[0]); await haz(b, async () => { for (let k = 0; k < n.length; k++) if (n[k].orden !== k) await pide('PUT', 'categoria/' + n[k].id, { nombre: S.categoria[n[k].id].nombre, orden: k }); }); } else if (!(await confirma('¿Borrar la categoría?', 'Solo se puede si no tiene colecciones.', 'Borrar categoría')) || !(await haz(b, () => pide('DELETE', 'categoria/' + b.dataset.id)))) return; pinta(); ver(); }));
      $$('.cats input', c).forEach((i) => (i.onchange = async () => { if (await haz(null, () => pide('PUT', 'categoria/' + i.dataset.id, { ...S.categoria[i.dataset.id], nombre: i.value }))) { aviso('Categoría guardada'); ver(); } else i.value = S.categoria[i.dataset.id].nombre; })); };
    pinta();
  }

  /* ---------- Acciones generales ---------- */
  const ACC = {
    recargar: () => location.reload(), reserva: (b) => { const h = b.closest('dialog'); if (h && !h.sucio) h.close(); abrirReserva(b.dataset.id); }, 'nueva-reserva': (b) => abrirReserva('', b.dataset.dia ? { fecha: b.dataset.dia } : {}),
    vista: (b) => { if (ruta === 'reservas') V.vista = b.dataset.v; else V[ruta] = b.dataset.v; ver(); }, ir: (b) => { location.hash = b.dataset.ir; }, dia: (b) => { V.dia = b.dataset.dia; V.mes = V.dia.slice(0, 7); ver(); const x = $('[data-dia="' + V.dia + '"]'); if (x) x.focus({ preventScroll: true }); },
    mes: (b) => { const n = +b.dataset.n; if (!n) { V.dia = P.hoy(); V.mes = V.dia.slice(0, 7); } else { const [y, m] = V.mes.split('-').map(Number); V.mes = P.iso(new Date(y, m - 1 + n, 1)).slice(0, 7); V.dia = V.mes === P.hoy().slice(0, 7) ? P.hoy() : V.mes + '-01'; } ver(); },
    entrega: (b) => abrirEntrega(b.dataset.id), 'nueva-entrega': () => abrirEntrega(''), 'entrega-de': (b) => entregaDe(b.dataset.id), copiar: (b) => P.copia(API.enlace(S.entrega[b.dataset.id])),
    cliente: (b) => abrirCliente(b.dataset.id), foto: (b) => abrirFoto(b.dataset.id), 'ver-bloq': () => { V.fotos = 'bloqueadas'; ver(); }, coleccion: (b) => abrirColeccion(b.dataset.id), categorias: abrirCategorias,
    agenda: () => P.copia(API.calendario(S.ajuste.negocio.calendario)), salir: async () => { try { await API.pide('POST', 'salir', {}); } catch (e) {} P.entrar(); },
    copia: () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(S, null, 1)], { type: 'application/json' })); a.download = 'copia-panel-' + P.hoy() + '.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }
  };
  document.addEventListener('click', (e) => { const b = e.target.closest('[data-ac]'); if (b && ACC[b.dataset.ac]) ACC[b.dataset.ac](b); });
  document.addEventListener('input', (e) => { const k = e.target.dataset && e.target.dataset.q; if (!k) return; V[k] = e.target.value; const p = e.target.selectionStart; ver(); const n = $('[data-q=' + k + ']'); n.focus(); try { n.setSelectionRange(p, p); } catch (x) {} });
  document.addEventListener('change', async (e) => { if (e.target.matches('[data-fotos]')) { V.fotos = e.target.value; ver(); } if (e.target.matches('[data-filtro]')) { V.filtro = e.target.value; ver(); } if (e.target.matches('[data-subir]')) { await P.subirFotos([...e.target.files]); ver(); } });
  addEventListener('hashchange', ir); addEventListener('beforeunload', (e) => { if (!API.demo && portada && portada.sucia) e.preventDefault(); });
  Object.assign(P, { V, VISTAS, TRAS, ACC, EST, lista, pagado, debe, orden, horas, pl, copiar, norma, titulo, pestanas, fila, ver, abrirReserva, abrirCliente, abrirEntrega, cargar });
})();
