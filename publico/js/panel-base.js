/* panel-base.js: piezas comunes del panel (textos seguros, ventanas, formularios, subidas y servidor). */
(function () {
  const P = (window.P = {});
  /* H`...` escapa solo todo lo que se inserta */
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const val = (v) => (v == null || v === false || v === true ? '' : Array.isArray(v) ? v.map(val).join('') : v.crudo !== undefined ? v.crudo : esc(v));
  const H = (P.H = (t, ...v) => ({ crudo: t.reduce((s, x, i) => s + x + (i < v.length ? val(v[i]) : ''), '') }));
  P.pon = (el, h) => { el.innerHTML = val(h); };
  P.$ = (s, e = document) => e.querySelector(s); P.$$ = (s, e = document) => [...e.querySelectorAll(s)];

  const p2 = (n) => String(n).padStart(2, '0');
  P.iso = (d) => d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate());
  P.hoy = () => P.iso(new Date());
  P.fecha = (f, o = { weekday: 'long', day: 'numeric', month: 'long' }) => new Date(f + 'T12:00').toLocaleDateString('es', o);
  P.mayus = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  P.hora = (h) => (h ? new Date('2000-01-01T' + h).toLocaleTimeString('es-US', { hour: 'numeric', minute: '2-digit' }) : '');
  P.dinero = (n) => new Intl.NumberFormat('es-US', { style: 'currency', currency: P.moneda || 'USD', currencyDisplay: 'narrowSymbol', minimumFractionDigits: n % 1 ? 2 : 0 }).format(n);
  P.azar = (n = 12) => [...crypto.getRandomValues(new Uint8Array(n))].map((b) => 'abcdefghijkmnpqrstuvwxyz23456789'[b % 32]).join('');
  P.correo = (a, asunto, t) => 'mailto:' + encodeURIComponent(a || '').replace(/%40/g, '@') + '?subject=' + encodeURIComponent(asunto || '') + '&body=' + encodeURIComponent(t.replace(/\n/g, '\r\n'));
  P.wa = (tel, t) => 'https://wa.me/' + String(tel || '').replace(/\D/g, '') + (t ? '?text=' + encodeURIComponent(t) : '');
  P.copia = async (t) => { try { await navigator.clipboard.writeText(t); P.aviso(/^https/.test(t) ? 'Enlace copiado' : 'Mensaje copiado'); } catch (e) { P.hoja('Copia el texto', H`<input class="solo" readonly value="${t}" aria-label="Enlace">`, { alMontar: (d) => P.$('input', d).select() }); } };

  P.aviso = (t, mal) => { const d = document.createElement('div'); d.textContent = t; if (mal) d.className = 'mal'; const z = P.$('#avisos'); z.replaceChildren(d); try { z.popover = 'manual'; z.hidePopover(); z.showPopover(); } catch (e) {} setTimeout(() => { d.remove(); if (!z.children.length) try { z.hidePopover(); } catch (e) {} }, mal ? 6000 : 2600); };

  /* Ventana: en el teléfono ocupa toda la pantalla */
  P.hoja = (titulo, cuerpo, o = {}) => {
    const d = document.createElement('dialog'); d.className = 'hoja ' + (o.clase || ''); d.sucio = false;
    P.pon(d, H`<div class="cab"><h2>${titulo}</h2><button type="button" class="plano" data-cerrar>Cerrar</button></div><div class="cuerpo">${cuerpo}</div>${o.pie ? H`<div class="pie">${o.pie}</div>` : ''}`);
    const sale = async () => { if (d.sucio && !(await P.confirma('Tienes cambios sin guardar', 'Si cierras ahora se pierden.', 'Descartar cambios'))) return; d.close(); };
    d.addEventListener('cancel', (e) => { if (e.target === d) { e.preventDefault(); sale(); } });
    d.addEventListener('click', (e) => { if (e.target.closest('[data-cerrar]')) sale(); });
    d.addEventListener('close', (e) => { if (e.target === d) { d.remove(); if (o.alCerrar) o.alCerrar(); } });
    document.body.append(d); d.showModal(); if (o.alMontar) o.alMontar(d); return d;
  };
  P.confirma = (titulo, texto, boton, o = {}) => new Promise((ok) => {
    let r = false;
    const d = P.hoja(titulo, H`<p>${texto}</p>${o.campo ? H`<label class="campo"><span>${o.campo}</span><input name="c" maxlength="300"></label>` : ''}`, { clase: 'chica', pie: H`<button class="plano" data-cerrar>Volver</button><button class="bot ${o.suave ? '' : 'rojo'}" data-si>${boton}</button>`, alCerrar: () => ok(r) });
    P.$('[data-si]', d).onclick = () => { r = o.campo ? { texto: P.$('input', d).value } : true; d.close(); };
  });

  P.campo = (r, nombre, v, o = {}) => {
    const at = { crudo: ` data-r="${esc(r)}"` + (o.max ? ` maxlength="${o.max}"` : '') + (o.req ? ' required' : '') + (o.ph ? ` placeholder="${esc(o.ph)}"` : '') + (o.extra || '') };
    const c = o.ops ? H`<select${at}>${o.ops.map(([k, t]) => H`<option value="${k}"${{ crudo: String(k) === String(v ?? '') ? ' selected' : '' }}>${t}</option>`)}</select>` : o.area ? H`<textarea rows="${o.area}"${at}>${v ?? ''}</textarea>` : H`<input type="${o.tipo || 'text'}"${at} value="${v ?? ''}">`;
    return H`<label class="campo ${o.clase || ''}"><span>${nombre}</span>${c}${o.ayuda ? H`<small>${o.ayuda}</small>` : ''}</label>`;
  };
  P.marca = (r, nombre, v, ayuda) => H`<label class="marca-c"><input type="checkbox" data-r="${r}"${{ crudo: v ? ' checked' : '' }}><span>${nombre}${ayuda ? H`<small>${ayuda}</small>` : ''}</span></label>`;

  const llega = (o, r) => { const k = r.split('.'), u = k.pop(); return [k.reduce((x, y) => x[y], o), u]; };
  /* Editor: une un borrador con los campos data-r y los botones data-h */
  P.editor = (el, d, dibuja, hace = {}) => {
    const ed = { d, el, pinta() { const s = el.scrollTop; P.pon(el, dibuja(d)); el.scrollTop = s; if (ed.tras) ed.tras(); }, ensucia() { const v = el.closest('dialog'); if (v) v.sucio = true; if (ed.alCambiar) ed.alCambiar(); } };
    el.addEventListener('input', (e) => { const t = e.target.closest('[data-r]'); if (!t) return; const [o, k] = llega(d, t.dataset.r); o[k] = t.type === 'checkbox' ? t.checked : t.type === 'number' ? +t.value || 0 : t.value; if (t.dataset.dia) { o[k] = P.$$('[data-dia]', el).filter((c) => c.checked).map((c) => +c.dataset.dia); } ed.ensucia(); if (ed.tras) ed.tras(t.dataset.r); });
    el.addEventListener('click', (e) => { const b = e.target.closest('[data-h]'); if (!b || !el.contains(b)) return; e.preventDefault(); const f = hace[b.dataset.h] || P.comunes[b.dataset.h]; f(ed, b); });
    ed.valida = () => { const x = P.$$('input,select,textarea', el).find((c) => !c.checkValidity()); if (x) x.reportValidity(); return !x; };
    ed.pinta(); return ed;
  };

  /* ---------- Fotos: elegir, ordenar ---------- */
  /* Permiso para publicar: misma regla que en el servidor. Devuelve el nombre de quien falta, o '' si se puede usar */
  P.sinPermiso = (id) => { const f = P.S.foto[id]; if (!f || !f.clienteId || f.clienteId === '-') return ''; const c = P.S.cliente[f.clienteId]; return !c ? 'esa persona' : c.permiso === 'si' ? '' : c.nombre; };
  P.porque = (id) => { const f = P.S.foto[id], c = P.S.cliente[f.clienteId]; return (c ? c.nombre : 'Esa persona') + (c && c.permiso === 'no' ? ' no dio permiso para publicar' : ' todavía no dio permiso para publicar'); };
  P.candado = (id) => (P.sinPermiso(id) ? H`<s class="cand"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><path d="M5 11h14v9H5zM8 11V8a4 4 0 0 1 8 0v3"/></svg></s>` : '');
  P.quienes = (v) => [['', 'Falta decir quién aparece'], ['-', 'No se reconoce a nadie'], ...Object.entries(P.S.cliente).sort((a, b) => a[1].nombre.localeCompare(b[1].nombre, 'es')).map(([id, c]) => [id, c.nombre + (c.permiso === 'si' ? ' (con permiso)' : c.permiso === 'no' ? ' (no autoriza)' : ' (sin permiso todavía)')])];
  P.dosDe = (p) => { const s = p.sobre || {}; return Array.isArray(s.fotos) ? s.fotos : [...new Set([s.foto, ...p.frase.fotos].filter(Boolean))].slice(0, 2); }; // fotos junto a la frase de la portada
  P.ranura = (r, nombre, v) => { const f = P.S.foto[v]; return H`<button type="button" class="ranura" data-h="ranura" data-ruta="${r}">${f ? H`<img src="${f.p}" alt="${f.alt}">${P.candado(v)}` : H`<i>Sin foto</i>`}<span>${nombre}</span></button>`; };
  let elegida = null;
  P.tira = (r, l, vacio) => { const i = elegida && elegida[0] === r ? l.indexOf(elegida[1]) : -1;
    return H`<div class="tira">${l.map((id, n) => { const f = P.S.foto[id]; return f && H`<button type="button" data-h="toca" data-ruta="${r}" data-id="${id}" aria-pressed="${n === i ? 'true' : 'false'}" aria-label="Foto ${n + 1}: ${f.alt || f.nombre}${P.sinPermiso(id) ? '. Bloqueada: ' + P.porque(id) : ''}"><img src="${f.p}" alt="" loading="lazy">${P.candado(id)}</button>`; })}<button type="button" class="mas" data-h="agregar" data-ruta="${r}">${l.length ? 'Elegir fotos' : vacio || 'Elegir fotos'}</button></div>
    ${i >= 0 ? H`<div class="orden" data-ruta="${r}"><button type="button" data-h="mueve" data-n="${-i}">Al principio</button><button type="button" data-h="mueve" data-n="-1">Antes</button><button type="button" data-h="mueve" data-n="1">Después</button><button type="button" data-h="quita">Quitar</button></div>` : l.some(P.sinPermiso) ? H`<p class="mal">Las fotos con candado no se ven en el sitio. ${P.porque(l.find(P.sinPermiso))}. Quítalas para poder guardar.</p>` : l.length > 1 ? H`<p class="nota-c">Toca una foto para moverla o quitarla.</p>` : ''}`; };
  P.comunes = {
    async ranura(ed, b) { const [o, k] = llega(ed.d, b.dataset.ruta), r = await P.elegir({ una: true, ya: [o[k]] }); if (r) { o[k] = r[0] || ''; ed.ensucia(); ed.pinta(); } },
    async agregar(ed, b) { const [o, k] = llega(ed.d, b.dataset.ruta), r = await P.elegir({ ya: o[k], max: ed.max && ed.max[b.dataset.ruta] }); if (r) { o[k] = r; ed.ensucia(); ed.pinta(); } },
    toca(ed, b) { const e = [b.dataset.ruta, b.dataset.id]; elegida = elegida && elegida.join() === e.join() ? null : e; ed.pinta(); },
    mueve(ed, b) { const [o, k] = llega(ed.d, elegida[0]), l = o[k], i = l.indexOf(elegida[1]), j = Math.max(0, Math.min(l.length - 1, i + +b.dataset.n)); l.splice(j, 0, l.splice(i, 1)[0]); ed.ensucia(); ed.pinta(); },
    quita(ed) { const [o, k] = llega(ed.d, elegida[0]); o[k] = o[k].filter((x) => x !== elegida[1]); elegida = null; ed.ensucia(); ed.pinta(); }
  };
  P.fotos = () => Object.entries(P.S.foto).sort((a, b) => (b[1].subida || '').localeCompare(a[1].subida || ''));
  P.elegir = ({ una, ya = [], max }) => new Promise((ok) => {
    let sel = ya.filter((x) => P.S.foto[x]), r = null;
    const d = P.hoja(una ? 'Elige una foto' : 'Elige las fotos', '', { clase: 'ancha', alCerrar: () => ok(r), pie: H`<label class="bot claro">Subir nuevas<input type="file" accept="image/*" ${{ crudo: una ? '' : 'multiple' }} hidden></label>${una ? '' : H`<button class="bot" data-ok></button>`}` });
    const c = P.$('.cuerpo', d), pinta = () => { P.pon(c, H`<div class="rejilla">${P.fotos().map(([id, f]) => H`<button type="button" data-id="${id}" class="${P.sinPermiso(id) ? 'bloq' : ''}" aria-pressed="${sel.includes(id) ? 'true' : 'false'}" aria-label="${f.alt || f.nombre}${P.sinPermiso(id) ? '. Bloqueada: ' + P.porque(id) : ''}"><img src="${f.p}" alt="" loading="lazy">${P.candado(id)}${sel.includes(id) && !una ? H`<b>${sel.indexOf(id) + 1}</b>` : ''}</button>`)}</div>`); if (!una) P.$('[data-ok]', d).textContent = 'Usar ' + sel.length + (sel.length === 1 ? ' foto' : ' fotos'); };
    c.addEventListener('click', (e) => { const b = e.target.closest('[data-id]'); if (!b) return; const id = b.dataset.id; if (P.sinPermiso(id) && !sel.includes(id)) return P.aviso('No puedes usar esta foto. ' + P.porque(id) + '.', true); if (una) { if (P.sinPermiso(id)) return P.aviso('No puedes usar esta foto. ' + P.porque(id) + '.', true); r = [id]; return d.close(); } if (sel.includes(id)) sel = sel.filter((x) => x !== id); else if (max && sel.length >= max) return P.aviso('Aquí caben ' + max + ' fotos. Quita una primero.', true); else sel.push(id); const s = c.scrollTop; pinta(); c.scrollTop = s; });
    P.$('input[type=file]', d).onchange = async (e) => { const todas = await P.subirFotos([...e.target.files]), n = todas.filter((x) => !P.sinPermiso(x)); if (n.length < todas.length) P.aviso('Se guardaron en tu biblioteca, pero no puedes usarlas. ' + P.porque(todas.find(P.sinPermiso)) + '.', true); if (una && n[0]) { r = [n[0]]; return d.close(); } n.forEach((x) => { if (!max || sel.length < max) sel.push(x); }); pinta(); };
    if (!una) P.$('[data-ok]', d).onclick = () => { r = sel; d.close(); };
    pinta();
  });

  /* ---------- Preparar y subir ---------- */
  const lienzo = (img, lado, q) => new Promise((ok, no) => { const e = Math.min(1, lado / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = Math.round(img.width * e); c.height = Math.round(img.height * e); const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height); c.toBlob((b) => (b ? ok({ b, w: c.width, h: c.height }) : no(new Error('lienzo'))), 'image/jpeg', q); });
  /* Antes de subir se pregunta quién aparece: de eso depende que la foto se pueda publicar */
  const deQuien = (n) => new Promise((ok) => {
    let r = null; const v = P.hoja('¿Quién aparece?', '', { clase: 'chica', alCerrar: () => ok(r), pie: H`<button class="plano" data-cerrar>Cancelar</button><button class="bot" data-si>Subir ${n === 1 ? 'foto' : n + ' fotos'}</button>` }), d = { quien: '', nuevo: '' };
    const ed = P.editor(P.$('.cuerpo', v), d, (d) => H`${P.campo('quien', n === 1 ? 'Persona o cliente de esta foto' : 'Persona o cliente de estas fotos', d.quien, { req: true, ops: [['', 'Elige una opción'], ...P.quienes().slice(1), ['+', 'Agregar una persona nueva']] })}<div data-nuevo hidden>${P.campo('nuevo', 'Nombre', '', { max: 120 })}</div><p class="aviso-c" data-av hidden></p>`);
    ed.tras = (k) => { P.$('[data-nuevo]', ed.el).hidden = d.quien !== '+'; const c = P.S.cliente[d.quien], z = P.$('[data-av]', ed.el), mal = d.quien === '+' || (c && c.permiso !== 'si'); z.hidden = !mal; z.textContent = 'Se guardan en tu biblioteca, pero no podrás usarlas en el sitio hasta anotar su permiso.'; };
    P.$('[data-si]', v).onclick = (e) => { if (!ed.valida()) return; if (d.quien === '+' && !d.nuevo.trim()) return P.aviso('Escribe el nombre.', true); P.haz(e.target, async () => { r = d.quien === '+' ? (await P.pide('POST', 'cliente', { nombre: d.nuevo })).id : d.quien; v.sucio = false; v.close(); }); };
  });
  P.subirFotos = async (lista) => {
    const hechas = [], malas = []; let n = 0; if (!lista.length) return hechas; const clienteId = await deQuien(lista.length); if (clienteId === null) return hechas;
    const v = P.hoja('Subiendo fotos', H`<p data-t></p><progress max="${lista.length}" value="0"></progress>`, { clase: 'chica' });
    for (const f of lista) {
      P.$('[data-t]', v) && (P.$('[data-t]', v).textContent = 'Foto ' + (n + 1) + ' de ' + lista.length + ': ' + f.name);
      try {
        const img = await createImageBitmap(f), id = P.azar(), g = await lienzo(img, 2560, 0.92), m = await lienzo(img, 1280, 0.88), p = await lienzo(img, 480, 0.82); img.close();
        const [ug, um, up] = await Promise.all([API.subirFoto(id, 'g', g.b), API.subirFoto(id, 'm', m.b), API.subirFoto(id, 'p', p.b)]);
        await P.pide('PUT', 'foto/' + id, { nombre: f.name, alt: '', w: g.w, h: g.h, g: ug, m: um, p: up, subida: new Date().toISOString(), clienteId }); hechas.push(id);
      } catch (e) { malas.push(f.name); }
      P.$('progress', v).value = ++n;
    }
    v.close();
    if (malas.length) P.aviso('No se pudieron subir: ' + malas.join(', ') + '. Usa JPG, PNG o WebP.', true); if (hechas.length) P.aviso(hechas.length === 1 ? 'Foto agregada' : hechas.length + ' fotos agregadas');
    return hechas;
  };
  P.miniatura = async (f) => { if (!/^image\/(jpeg|png|webp|gif|avif|heic|heif)$/.test(f.type)) return null; try { const i = await createImageBitmap(f), r = await lienzo(i, 640, 0.82), o = { b: r.b, w: i.width, h: i.height }; i.close(); return o; } catch (e) { return null; } };

  /* CRC32 por bloques de 4 bytes: el ZIP de la entrega lo necesita y así el servidor no tiene que calcularlo */
  const T = [new Uint32Array(256), new Uint32Array(256), new Uint32Array(256), new Uint32Array(256)];
  for (let i = 0; i < 256; i++) { let c = i; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; T[0][i] = c >>> 0; }
  for (let i = 0; i < 256; i++) for (let k = 1; k < 4; k++) T[k][i] = (T[k - 1][i] >>> 8) ^ T[0][T[k - 1][i] & 255];
  P.crc = (b, c = 0) => { c = ~c; let i = 0; for (const n = b.length - 3; i < n; i += 4) { c ^= b[i] | (b[i + 1] << 8) | (b[i + 2] << 16) | (b[i + 3] << 24); c = T[3][c & 255] ^ T[2][(c >>> 8) & 255] ^ T[1][(c >>> 16) & 255] ^ T[0][c >>> 24]; } for (; i < b.length; i++) c = T[0][(c ^ b[i]) & 255] ^ (c >>> 8); return ~c >>> 0; };

  /* ---------- Servidor ---------- */
  const TROZO = 20 * 1024 * 1024;
  const real = {
    async pide(m, ruta, cuerpo, crudo) {
      let r; try { r = await fetch('api/' + ruta, { method: m, headers: crudo ? { 'content-type': cuerpo.type || 'application/octet-stream' } : cuerpo ? { 'content-type': 'application/json' } : {}, body: crudo ? cuerpo : cuerpo ? JSON.stringify(cuerpo) : undefined }); } catch (e) { throw Object.assign(new Error('Sin conexión. Revisa tu internet.'), { red: true }); }
      const d = await r.json().catch(() => ({}));
      if (!r.ok) { if (r.status === 401 && ruta !== 'entrar') P.entrar(); throw Object.assign(new Error(d.error || 'No se pudo completar. Inténtalo de nuevo.'), { estado: r.status, red: r.status >= 500 }); }
      return d;
    },
    async insiste(...a) { for (let i = 0; ; i++) try { return await real.pide(...a); } catch (e) { if (!e.red || i >= 3) throw e; await new Promise((s) => setTimeout(s, 1500 * (i + 1))); } },
    subirFoto: async (id, v, b) => (await real.insiste('POST', 'subir/foto?id=' + id + '&v=' + v, b, true)).url,
    async subirArchivo(eid, f, avanza) {
      if (f.size > 3.5e9) throw new Error('pesa más de 3.5 GB'); if (!f.size) throw new Error('está vacío');
      const id = P.azar(16), q = '?entrega=' + encodeURIComponent(eid) + '&id=' + id, mini = await P.miniatura(f); let crc = 0;
      if (mini) await real.insiste('POST', 'subir/mini' + q, mini.b, true);
      if (f.size <= TROZO) { const b = await f.arrayBuffer(); crc = P.crc(new Uint8Array(b)); await real.insiste('POST', 'subir/archivo' + q, new Blob([b]), true); } else {
        const { subida } = await real.insiste('POST', 'subir/partes' + q, {}), partes = [];
        for (let n = 1, i = 0; i < f.size; n++, i += TROZO) { const b = await f.slice(i, i + TROZO).arrayBuffer(); crc = P.crc(new Uint8Array(b), crc); partes.push(await real.insiste('POST', 'subir/parte' + q + '&n=' + n + '&subida=' + encodeURIComponent(subida), new Blob([b]), true)); avanza(Math.min(1, (i + TROZO) / f.size)); }
        await real.insiste('POST', 'subir/unir' + q, { subida, partes });
      }
      return (await real.insiste('POST', 'subir/listo' + q, { nombre: f.name, tam: f.size, tipo: f.type, crc, w: mini ? mini.w : 0, h: mini ? mini.h : 0, mini: !!mini })).archivo;
    },
    mini: (e, a) => '/e/' + e.token + '/mini/' + a.id, enlace: (e) => location.origin + '/e/' + e.token, enlaceC: (c) => location.origin + '/c/' + c.token, enlaceR: () => location.origin + '/reservar', calendario: (t) => location.origin + '/calendario/' + t + '.ics', sitio: './'
  };
  window.API = window.API || real; const API = window.API;
  P.pide = async (m, ruta, c) => {
    const r = await API.pide(m, ruta, c);
    (r.cambios || []).forEach(([t, id, d]) => { if (d) P.S[t][id] = d; else delete P.S[t][id]; });
    P.moneda = P.S.ajuste.negocio && P.S.ajuste.negocio.moneda; return r;
  };
  /* Para botones: bloquea, ejecuta y muestra el error si falla */
  P.haz = async (b, f) => { if (b) b.disabled = true; try { return (await f()) || true; } catch (e) { P.aviso(e.message, true); return false; } finally { if (b) b.disabled = false; } };
})();
