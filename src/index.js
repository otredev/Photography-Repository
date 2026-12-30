/* index.js: servidor de Cloudflare. Guarda los datos en D1 y los archivos en R2.
   Todo lo que empieza con /api/ (menos entrar y entrega) exige la sesión del panel. */
import { api, publico, entregaPublica, vencida, datosReserva, solicitar, cotizacionPublica, responder, avisosDe, ahoraEn, legales, bloqueadas, Falla } from './nucleo.js';
import { SEMILLA, NUEVOS, INGLES, LEGALES, PERMISOS } from './semilla.js';
import { crearLlaves, enviar } from './push.js';

const json = (d, estado = 200, h = {}) => new Response(JSON.stringify(d), { status: estado, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...h } });
const LETRAS = 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const azar = (n) => { let s = ''; while (s.length < n) for (const b of crypto.getRandomValues(new Uint8Array(n * 2))) if (b < 224 && s.length < n) s += LETRAS[b % 56]; return s; };
const huella = async (s) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].map((b) => b.toString(16).padStart(2, '0')).join('');
const iguales = async (a, b) => { const [x, y] = [await huella(a), await huella(b)]; let d = 0; for (let i = 0; i < 64; i++) d |= x.charCodeAt(i) ^ y.charCodeAt(i); return d === 0; };
const galleta = (req, n) => { const m = (req.headers.get('cookie') || '').match(new RegExp('(?:^|; )' + n + '=([^;]+)')); return m ? m[1] : ''; };
const hoy = () => new Date(Date.now() - 12 * 3600e3).toISOString().slice(0, 10); // margen para que nada venza antes de tiempo en ninguna zona horaria

/* ---------- Almacén en D1 ---------- */
let listo = null;
function almacenD1(db) {
  return {
    async preparar() {
      await db.batch([
        db.prepare('CREATE TABLE IF NOT EXISTS registros (tipo TEXT NOT NULL, id TEXT NOT NULL, padre TEXT, datos TEXT NOT NULL, PRIMARY KEY (tipo, id))'),
        db.prepare('CREATE INDEX IF NOT EXISTS por_padre ON registros (tipo, padre)'),
        db.prepare('CREATE TABLE IF NOT EXISTS intentos (quien TEXT PRIMARY KEY, n INTEGER NOT NULL, hasta INTEGER NOT NULL)'),
        db.prepare('CREATE TABLE IF NOT EXISTS sesiones (huella TEXT PRIMARY KEY, hasta INTEGER NOT NULL)'),
        db.prepare('CREATE TABLE IF NOT EXISTS aparatos (huella TEXT PRIMARY KEY, datos TEXT NOT NULL)'),
        db.prepare('CREATE TABLE IF NOT EXISTS enviados (clave TEXT PRIMARY KEY, cuando INTEGER NOT NULL)'),
        db.prepare('CREATE TABLE IF NOT EXISTS secretos (id TEXT PRIMARY KEY, datos TEXT NOT NULL)')
      ]);
      if (!(await db.prepare("SELECT 1 FROM registros WHERE tipo = 'ajuste' AND id = 'portada'").first())) {
        const s = [...SEMILLA, ['ajuste', 'negocio', { nombre: 'Mariana Photographer', moneda: 'USD', tipos: ['Boda', 'Quince años', 'Retrato', 'Cena o aniversario', 'Otro'], calendario: azar(24) }]];
        await db.batch(s.map(([t, i, d]) => db.prepare('INSERT OR IGNORE INTO registros (tipo, id, datos) VALUES (?, ?, ?)').bind(t, i, JSON.stringify(d))));
      }
      const hay = new Set((await db.prepare("SELECT id FROM registros WHERE tipo = 'ajuste'").all()).results.map((r) => r.id));
      // lo que agregó cada versión nueva también llega a los sitios que ya estaban en uso
      if (!hay.has('agenda')) await db.batch(NUEVOS.map(([t, i, d]) => db.prepare('INSERT OR IGNORE INTO registros (tipo, id, datos) VALUES (?, ?, ?)').bind(t, i, JSON.stringify(d))));
      if (!hay.has('v4')) await db.batch(PERMISOS.map(([t, i, d]) => db.prepare('INSERT OR IGNORE INTO registros (tipo, id, datos) VALUES (?, ?, ?)').bind(t, i, JSON.stringify(d))));
      if (!hay.has('ingles')) await db.batch([INGLES, ...LEGALES].map(([t, i, d]) => db.prepare('INSERT OR IGNORE INTO registros (tipo, id, datos) VALUES (?, ?, ?)').bind(t, i, JSON.stringify(d))));
    },
    async todo(tipos) { const { results } = await db.prepare('SELECT tipo, id, datos FROM registros WHERE tipo IN (' + tipos.map(() => '?').join(',') + ')').bind(...tipos).all(); return results.map((r) => [r.tipo, r.id, JSON.parse(r.datos)]); },
    async resumen() { const { results } = await db.prepare("SELECT padre, COUNT(*) AS n, SUM(json_extract(datos, '$.tam')) AS tam FROM registros WHERE tipo = 'archivo' GROUP BY padre").all(); return Object.fromEntries(results.map((r) => [r.padre, { n: r.n, tam: r.tam || 0 }])); },
    async lista(tipo, padre) { const { results } = await db.prepare('SELECT id, datos FROM registros WHERE tipo = ? AND padre = ?').bind(tipo, padre).all(); return results.map((r) => ({ id: r.id, ...JSON.parse(r.datos) })).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es', { numeric: true })); },
    async lee(tipo, id) { const r = await db.prepare('SELECT datos FROM registros WHERE tipo = ? AND id = ?').bind(tipo, id || '').first(); return r ? JSON.parse(r.datos) : null; },
    guarda: (tipo, id, d, padre = null) => db.prepare('INSERT INTO registros (tipo, id, padre, datos) VALUES (?1, ?2, ?3, ?4) ON CONFLICT (tipo, id) DO UPDATE SET datos = ?4').bind(tipo, id, padre, JSON.stringify(d)).run(),
    sumar: (id, campo, tipo = 'entrega') => db.prepare("UPDATE registros SET datos = json_set(datos, '$." + campo + "', COALESCE(json_extract(datos, '$." + campo + "'), 0) + 1, '$.ultima', ?) WHERE tipo = ? AND id = ?").bind(new Date().toISOString(), tipo, id).run(),
    borra: (tipo, id) => db.prepare('DELETE FROM registros WHERE tipo = ? AND id = ?').bind(tipo, id).run()
  };
}

/* Fotos sin permiso: su dirección directa también deja de abrir para el público (la lista se renueva cada 30 segundos) */
let sinPermiso = { hasta: 0, ids: new Set() };
async function oculta(req, env, db, llave) {
  if (Date.now() > sinPermiso.hasta) sinPermiso = { hasta: Date.now() + 3e4, ids: new Set(bloqueadas(await db.todo(['foto', 'cliente'])).keys()) };
  return sinPermiso.ids.has(llave.replace(/^f\//, '').replace(/-[gmp]\.jpg$/, '')) && !(await huellaSesion(req, env));
}

/* ---------- Límite de intentos: 8 fallos bloquean 15 minutos ---------- */
async function frenar(db, quien) { const r = await db.prepare('SELECT n, hasta FROM intentos WHERE quien = ?').bind(quien).first(); if (r && r.hasta > Date.now() && r.n >= 8) throw new Falla('Demasiados intentos. Espera 15 minutos.', 429); }
const fallo = (db, quien) => db.prepare('INSERT INTO intentos (quien, n, hasta) VALUES (?1, 1, ?2) ON CONFLICT (quien) DO UPDATE SET n = CASE WHEN hasta < ?3 THEN 1 ELSE n + 1 END, hasta = ?2').bind(quien, Date.now() + 9e5, Date.now()).run();

// tope general para lo que puede enviar cualquiera: cuenta y revisa en un solo paso
async function tope(db, quien, max, ms, aviso) { const t = Date.now(), r = await db.prepare('INSERT INTO intentos (quien, n, hasta) VALUES (?1, 1, ?2) ON CONFLICT (quien) DO UPDATE SET n = CASE WHEN hasta < ?3 THEN 1 ELSE n + 1 END, hasta = CASE WHEN hasta < ?3 THEN ?2 ELSE hasta END RETURNING n').bind(quien, t + ms, t).first(); if (r.n > max) throw new Falla(aviso, 429); }

/* ---------- Avisos en el teléfono ---------- */
async function llaves(env) {
  const lee = () => env.DB.prepare("SELECT datos FROM secretos WHERE id = 'push'").first(); let r = await lee();
  if (!r) { await env.DB.prepare("INSERT OR IGNORE INTO secretos VALUES ('push', ?)").bind(JSON.stringify(await crearLlaves())).run(); r = await lee(); } return JSON.parse(r.datos);
}
async function avisar(env, a) { // devuelve a cuántos aparatos llegó
  const { results } = await env.DB.prepare('SELECT huella, datos FROM aparatos LIMIT 20').all(); if (!results.length) return 0;
  const k = await llaves(env), rs = await Promise.all(results.map(async (r) => { try { const d = JSON.parse(r.datos), x = await enviar(d, { titulo: a.titulo, texto: a.texto, ir: a.ir, marca: a.clave }, k, d.origen); if (x === 404 || x === 410) await env.DB.prepare('DELETE FROM aparatos WHERE huella = ?').bind(r.huella).run(); return x >= 200 && x < 300; } catch (e) { console.error('push', e.message); return false; } }));
  return rs.filter(Boolean).length;
}
async function revisarAvisos(env) {
  const db = almacenD1(env.DB); await (listo ||= db.preparar().catch((e) => { listo = null; throw e; }));
  if (!(await env.DB.prepare('SELECT 1 FROM aparatos LIMIT 1').first())) return;
  const regs = await db.todo(['reserva', 'recordatorio', 'entrega', 'ajuste']), n = regs.find((x) => x[1] === 'negocio')[2]; let van = 0;
  for (const a of avisosDe(regs, ahoraEn(n.zona))) {
    if (van >= 8) break; const x = await env.DB.prepare('INSERT OR IGNORE INTO enviados VALUES (?, ?)').bind(a.clave, Date.now()).run(); if (!x.meta.changes) continue;
    van++; if (!(await avisar(env, a))) await env.DB.prepare('DELETE FROM enviados WHERE clave = ?').bind(a.clave).run(); // no llegó: se intenta en la próxima vuelta
  }
  await env.DB.prepare('DELETE FROM enviados WHERE cuando < ?').bind(Date.now() - 180 * 864e5).run();
}
async function push(req, env, partes, cuerpo, url) {
  if (req.method === 'GET') return { llave: (await llaves(env)).publica };
  if (partes[1] === 'probar') { const n = await avisar(env, { titulo: 'Los avisos funcionan', texto: 'Así te llegarán los recordatorios.', ir: 'recordatorios', clave: 'prueba' }); if (!n) throw new Falla('No se pudo enviar. Apaga y vuelve a encender los avisos en este aparato.'); return { n }; }
  if (!cuerpo || !/^https:\/\//.test(cuerpo.endpoint || '') || cuerpo.endpoint.length > 1000) throw new Falla('Este navegador no entregó los datos para los avisos.');
  const h = await huella(cuerpo.endpoint);
  if (partes[1] === 'quitar') { await env.DB.prepare('DELETE FROM aparatos WHERE huella = ?').bind(h).run(); return {}; }
  if (!cuerpo.keys || !/^[\w-]{80,100}=*$/.test(cuerpo.keys.p256dh || '') || !/^[\w-]{20,30}=*$/.test(cuerpo.keys.auth || '')) throw new Falla('Este navegador no entregó los datos para los avisos.');
  await env.DB.prepare('INSERT OR REPLACE INTO aparatos VALUES (?, ?)').bind(h, JSON.stringify({ endpoint: cuerpo.endpoint, keys: { p256dh: cuerpo.keys.p256dh, auth: cuerpo.keys.auth }, origen: url.origin })).run(); return {};
}

/* ---------- Reservar desde el sitio y responder cotizaciones ---------- */
const hoyEn = async (db) => ahoraEn((await db.lee('ajuste', 'negocio')).zona).fecha;
async function reservas(req, env, ctx, db, url) {
  const hoy = await hoyEn(db);
  if (req.method === 'GET') return json(await datosReserva(db, hoy, url.searchParams.get('paquete') || ''));
  const c = await req.json().catch(() => ({})); if (c.sitio) return json({ ok: true }); // casilla trampa: solo la llenan los robots
  const ip = req.headers.get('cf-connecting-ip') || ''; await tope(env.DB, 'web:' + ip, 5, 36e5, 'Ya enviaste varias solicitudes. Inténtalo más tarde o escríbeme directamente.');
  await tope(env.DB, 'web:todas', 60, 864e5, 'Hoy no se pueden recibir más solicitudes en línea. Escríbeme directamente.');
  const r = await solicitar(c, { almacen: db, azar, hoy }), av = await db.lee('ajuste', 'avisos');
  if (av && av.solicitud) ctx.waitUntil(avisar(env, { clave: 'web|' + r.id, titulo: 'Nueva solicitud: ' + r.nombre, texto: [r.tipo, new Date(r.fecha + 'T12:00:00Z').toLocaleDateString('es', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }), r.lugar].filter(Boolean).join(', '), ir: 'inicio' }));
  return json({ ok: true, fecha: r.fecha, hora: r.inicio });
}
async function cotizaciones(req, env, ctx, db, url) {
  const [, , token, que] = url.pathname.split('/');
  if (!que) return pagina(env, url, '/cotizacion');
  const fila = (await db.todo(['cotizacion'])).find((r) => r[2].token === token), duena = !!(await huellaSesion(req, env));
  if (!fila || (fila[2].estado === 'borrador' && !duena)) return json({ error: 'Esta cotización ya no está disponible.' }, 404);
  const [, id, c] = fila, n = await db.lee('ajuste', 'negocio'), hoy = ahoraEn(n.zona).fecha;
  if (que === 'datos') { if (!duena) await db.sumar(id, 'visitas', 'cotizacion'); return json(cotizacionPublica(c, n, hoy, await db.lee('ajuste', 'ingles'))); }
  if (que === 'responder' && req.method === 'POST') {
    await tope(env.DB, 'cot:' + (req.headers.get('cf-connecting-ip') || ''), 20, 36e5, 'Demasiados intentos. Espera un momento.');
    const x = await responder(id, c, await req.json().catch(() => ({})), { almacen: db, hoy });
    ctx.waitUntil(avisar(env, { clave: 'cot|' + id, titulo: x.nombre + (x.estado === 'aceptada' ? ' aceptó tu cotización' : ' rechazó tu cotización'), texto: x.comentario || x.tipo || '', ir: 'cotizaciones' })); return json(cotizacionPublica(x, n, hoy, await db.lee('ajuste', 'ingles')));
  }
  return json({ error: 'No encontrado.' }, 404);
}
async function pagina(env, url, ruta) { const r = await env.ASSETS.fetch(new URL(ruta, url)), h = new Headers(r.headers); h.set('referrer-policy', 'no-referrer'); h.set('x-robots-tag', 'noindex'); h.set('cache-control', 'no-store'); return new Response(r.body, { status: r.status, headers: h }); }

const TIPO_OK = /^(image\/(jpeg|png|webp|gif|avif|heic|heif)|video\/[\w.+-]+|audio\/[\w.+-]+)$/;
const nombreCab = (n) => "attachment; filename=\"" + n.replace(/[^\x20-\x7e]|["\\%]/g, '_') + "\"; filename*=UTF-8''" + encodeURIComponent(n).replace(/['()*]/g, (c) => '%' + c.charCodeAt(0).toString(16));

async function servir(req, env, llave, { nombre, tipo, cache }) {
  const o = await env.ARCHIVOS.get(llave, { range: req.headers, onlyIf: req.headers });
  if (!o) return new Response('No encontrado', { status: 404 });
  const h = new Headers({ 'content-type': tipo && TIPO_OK.test(tipo) ? tipo : 'application/octet-stream', etag: o.httpEtag, 'accept-ranges': 'bytes', 'cache-control': cache, 'x-content-type-options': 'nosniff', 'content-security-policy': "default-src 'none'; sandbox" });
  if (nombre) h.set('content-disposition', nombreCab(nombre));
  if (!('body' in o) || !o.body) return new Response(null, { status: 304, headers: h });
  if (req.headers.has('range') && o.range) { const ini = o.range.offset ?? o.size - o.range.suffix, largo = o.range.length ?? o.size - ini; h.set('content-range', `bytes ${ini}-${ini + largo - 1}/${o.size}`); h.set('content-length', String(largo)); return new Response(o.body, { status: 206, headers: h }); }
  h.set('content-length', String(o.size));
  return new Response(o.body, { headers: h });
}

/* ---------- ZIP sin compresión: el tamaño y el CRC ya se conocen, así casi no usa procesador ---------- */
const TOPE_ZIP = 3.5e9, TOPE_N = 400;
export function partesZip(l) { const p = [[]]; let t = 0; l.forEach((a) => { if (p.at(-1).length && (t + a.tam > TOPE_ZIP || p.at(-1).length >= TOPE_N)) { p.push([]); t = 0; } p.at(-1).push(a); t += a.tam; }); return p; }
function zip(env, ctx, lista, nombre) {
  const te = new TextEncoder(), usados = new Set(), f = new Date(), hora = (f.getUTCHours() << 11) | (f.getUTCMinutes() << 5), dia = ((f.getUTCFullYear() - 1980) << 9) | ((f.getUTCMonth() + 1) << 5) | f.getUTCDate();
  let pos = 0; const centro = [];
  const items = lista.map((a) => {
    let n = a.nombre.replace(/[\\/:*?"<>|\x00-\x1f]/g, '_') || 'archivo'; const m = n.match(/^(.*?)(\.[^.]*)?$/); for (let i = 2; usados.has(n.toLowerCase()); i++) n = m[1] + ' (' + i + ')' + (m[2] || ''); usados.add(n.toLowerCase());
    const nb = te.encode(n), c = new Uint8Array(30 + nb.length), v = new DataView(c.buffer), d = new Uint8Array(46 + nb.length), w = new DataView(d.buffer);
    v.setUint32(0, 0x04034b50, true); v.setUint16(4, 20, true); v.setUint16(6, 0x0800, true); v.setUint16(10, hora, true); v.setUint16(12, dia, true); v.setUint32(14, a.crc >>> 0, true); v.setUint32(18, a.tam, true); v.setUint32(22, a.tam, true); v.setUint16(26, nb.length, true); c.set(nb, 30);
    w.setUint32(0, 0x02014b50, true); w.setUint16(4, 20, true); w.setUint16(6, 20, true); w.setUint16(8, 0x0800, true); w.setUint16(12, hora, true); w.setUint16(14, dia, true); w.setUint32(16, a.crc >>> 0, true); w.setUint32(20, a.tam, true); w.setUint32(24, a.tam, true); w.setUint16(28, nb.length, true); w.setUint32(42, pos, true); d.set(nb, 46);
    centro.push(d); pos += c.length + a.tam; return { cab: c, llave: a.llave };
  });
  const largoC = centro.reduce((s, d) => s + d.length, 0), fin = new Uint8Array(22), v = new DataView(fin.buffer);
  v.setUint32(0, 0x06054b50, true); v.setUint16(8, items.length, true); v.setUint16(10, items.length, true); v.setUint32(12, largoC, true); v.setUint32(16, pos, true);
  const { readable, writable } = new FixedLengthStream(pos + largoC + 22);
  const escribir = async (b) => { const e = writable.getWriter(); await e.write(b); e.releaseLock(); };
  ctx.waitUntil((async () => {
    try {
      for (const it of items) { await escribir(it.cab); const o = await env.ARCHIVOS.get(it.llave); if (!o) throw new Error('falta ' + it.llave); await o.body.pipeTo(writable, { preventClose: true }); }
      for (const d of centro) await escribir(d); await escribir(fin); await writable.close();
    } catch (e) { await writable.abort(e).catch(() => {}); }
  })());
  return new Response(readable, { headers: { 'content-type': 'application/zip', 'content-disposition': nombreCab(nombre), 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' } });
}

/* ---------- Entregas: lo que abre el cliente ---------- */
async function entregas(req, env, ctx, db, url) {
  const [, , token, que, id] = url.pathname.split('/');
  if (!que) return pagina(env, url, '/entrega');
  const fila = (await db.todo(['entrega'])).find((r) => r[2].token === token);
  if (!fila || !fila[2].activa || vencida(fila[2], hoy())) return json({ error: 'Este enlace ya no está disponible. Escríbele a tu fotógrafa para pedir uno nuevo.' }, 404);
  const [, eid, e] = fila, pase = e.clave ? await huella(token + '|' + e.clave + '|' + (env.CLAVE_ADMIN || '')) : '', nombreG = 'e_' + eid.replace(/\W/g, '');
  const duena = !!(await huellaSesion(req, env)); let dentro = duena || !e.clave || galleta(req, nombreG) === pase, extra = {}; // la dueña del panel entra sin clave y no suma visitas
  if (que === 'datos') {
    if (!dentro && req.method === 'POST') {
      const quien = 'entrega:' + eid + ':' + (req.headers.get('cf-connecting-ip') || ''); await frenar(env.DB, quien);
      const c = await req.json().catch(() => ({}));
      if (await iguales(String(c.clave || '').trim().toLowerCase(), e.clave.toLowerCase())) { dentro = true; extra = { 'set-cookie': `${nombreG}=${pase}; Path=/e/${token}; HttpOnly; Secure; SameSite=Lax; Max-Age=2592000` }; }
      else { await fallo(env.DB, quien); return json({ error: 'Esa clave no es correcta.', clave: true }, 401); }
    }
    if (!dentro) return json({ clave: true, titulo: e.titulo }, 401);
    const l = await db.lista('archivo', eid), n = await db.lee('ajuste', 'negocio');
    if (!duena) await db.sumar(eid, 'visitas');
    return json({ ...entregaPublica(e, l, n ? n.nombre : ''), partes: partesZip(l).map((p) => ({ n: p.length, tam: p.reduce((s, a) => s + a.tam, 0) })) }, 200, extra);
  }
  if (!dentro) return json({ error: 'Falta la clave.' }, 401);
  if (que === 'zip') {
    const p = partesZip(await db.lista('archivo', eid)), i = Math.max(1, +url.searchParams.get('parte') || 1); if (!p[i - 1] || !p[i - 1].length) return json({ error: 'No hay archivos.' }, 404);
    if (!duena) await db.sumar(eid, 'descargas');
    return zip(env, ctx, p[i - 1], e.titulo + (p.length > 1 ? ' ' + i + ' de ' + p.length : '') + '.zip');
  }
  const a = await db.lee('archivo', id); if (!a || a.entrega !== eid) return json({ error: 'No encontrado.' }, 404);
  if (que === 'mini') return a.mini ? servir(req, env, a.mini, { tipo: 'image/jpeg', cache: 'private, max-age=86400' }) : json({}, 404);
  if (que === 'ver') return servir(req, env, a.llave, { tipo: a.tipo, cache: 'private, max-age=3600' });
  if (que === 'bajar') return servir(req, env, a.llave, { nombre: a.nombre, tipo: a.tipo, cache: 'private, no-store' });
  return json({ error: 'No encontrado.' }, 404);
}

/* ---------- Calendario para suscribirse desde el teléfono ---------- */
async function calendario(db, token) {
  const n = await db.lee('ajuste', 'negocio'); if (!n || !n.calendario || token !== n.calendario + '.ics') return new Response('No encontrado', { status: 404 });
  const x = (s) => String(s || '').replace(/[\\;,]/g, '\\$&').replace(/\r?\n/g, '\\n'), sello = new Date().toISOString().replace(/[-:]|\.\d+/g, ''), dia = (f, d = 0) => new Date(Date.parse(f + 'T00:00:00Z') + d * 864e5).toISOString().slice(0, 10).replace(/-/g, '');
  const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Mariana Photographer//Panel//ES', 'X-WR-CALNAME:' + x(n.nombre)];
  for (const [, id, r] of await db.todo(['reserva'])) {
    if (r.estado === 'cancelada') continue; const h = (t) => t.replace(':', '') + '00';
    L.push('BEGIN:VEVENT', 'UID:' + id + '@panel', 'DTSTAMP:' + sello);
    if (r.inicio) { L.push('DTSTART:' + dia(r.fecha) + 'T' + h(r.inicio)); if (r.fin) L.push('DTEND:' + dia(r.fecha, r.fin < r.inicio ? 1 : 0) + 'T' + h(r.fin)); else L.push('DURATION:PT1H'); } else L.push('DTSTART;VALUE=DATE:' + dia(r.fecha), 'DTEND;VALUE=DATE:' + dia(r.fecha, 1));
    L.push('SUMMARY:' + x((r.tipo ? r.tipo + ': ' : '') + r.nombre), 'LOCATION:' + x(r.lugar), 'STATUS:' + (r.estado === 'pendiente' ? 'TENTATIVE' : 'CONFIRMED'), 'END:VEVENT');
  }
  L.push('END:VCALENDAR');
  const te = new TextEncoder(), doblar = (l) => { const o = []; let s = ''; for (const c of l) { if (te.encode(s + c).length > 73) { o.push(s); s = ' '; } s += c; } o.push(s); return o.join('\r\n'); };
  return new Response(L.map(doblar).join('\r\n') + '\r\n', { headers: { 'content-type': 'text/calendar; charset=utf-8', 'cache-control': 'no-store' } });
}

/* ---------- Subidas ---------- */
async function subir(req, env, db, partes, url) {
  const [, que] = partes, q = url.searchParams, id = q.get('id') || '';
  if (que === 'foto') { // tres tamaños ya preparados por el panel: g (grande), m (mediana), p (miniatura)
    const v = q.get('v'); if (!/^[\w-]{6,40}$/.test(id) || !['g', 'm', 'p'].includes(v)) throw new Falla('Datos de foto no válidos.');
    if (!/^image\/(jpeg|webp|png)$/.test(req.headers.get('content-type') || '')) throw new Falla('Solo se aceptan imágenes.');
    const llave = `f/${id}-${v}.jpg`; await env.ARCHIVOS.put(llave, req.body, { httpMetadata: { contentType: req.headers.get('content-type') } }); return { url: '/media/' + llave };
  }
  const eid = q.get('entrega') || ''; if (!(await db.lee('entrega', eid))) throw new Falla('Esa entrega ya no existe.', 404);
  if (!/^[\w-]{6,40}$/.test(id)) throw new Falla('Datos de archivo no válidos.');
  const llave = `e/${eid}/${id}`;
  if (que === 'mini') { await env.ARCHIVOS.put(llave + '-mini.jpg', req.body, { httpMetadata: { contentType: 'image/jpeg' } }); return {}; }
  if (que === 'archivo') { await env.ARCHIVOS.put(llave, req.body); return {}; }
  if (que === 'partes') { const m = await env.ARCHIVOS.createMultipartUpload(llave); return { subida: m.uploadId }; }
  if (que === 'parte') { const m = env.ARCHIVOS.resumeMultipartUpload(llave, q.get('subida')); return await m.uploadPart(+q.get('n'), req.body); }
  const c = await req.json();
  if (que === 'unir') { await env.ARCHIVOS.resumeMultipartUpload(llave, c.subida).complete(c.partes); return {}; }
  if (que === 'listo') {
    const o = await env.ARCHIVOS.head(llave); if (!o || o.size !== c.tam) throw new Falla('El archivo no llegó completo. Vuelve a subirlo.');
    const a = { entrega: eid, nombre: String(c.nombre || 'archivo').slice(0, 200), tam: c.tam, tipo: String(c.tipo || '').slice(0, 80), crc: c.crc >>> 0, w: +c.w || 0, h: +c.h || 0, llave, mini: c.mini ? llave + '-mini.jpg' : '' };
    await db.guarda('archivo', id, a, eid); return { archivo: { id, ...a } };
  }
  throw new Falla('No existe.', 404);
}

// cambiar la contraseña cierra todas las sesiones, porque forma parte de la huella
async function huellaSesion(req, env) {
  const s = galleta(req, 'sesion'); if (!s || !env.CLAVE_ADMIN) return '';
  const h = await huella(s + env.CLAVE_ADMIN); return (await env.DB.prepare('SELECT 1 FROM sesiones WHERE huella = ? AND hasta > ?').bind(h, Date.now()).first()) ? h : '';
}

async function atender(req, env, ctx) {
  const url = new URL(req.url), p = url.pathname, db = almacenD1(env.DB);
  await (listo ||= db.preparar().catch((e) => { listo = null; throw e; }));
  if (p === '/datos.js') return new Response('window.DATOS = ' + JSON.stringify(await publico(db)).replace(/</g, '\\u003c') + ';', { headers: { 'content-type': 'text/javascript; charset=utf-8', 'cache-control': 'no-cache' } });
  if (p === '/legales.js') return new Response('window.LEGALES = ' + JSON.stringify(legales(await db.todo(['legal']), true)).replace(/</g, '\\u003c') + ';', { headers: { 'content-type': 'text/javascript; charset=utf-8', 'cache-control': 'no-cache' } });
  if (p.startsWith('/media/f/')) return (await oculta(req, env, db, p.slice(7))) ? new Response('No encontrado', { status: 404, headers: { 'cache-control': 'no-store' } }) : servir(req, env, p.slice(7), { tipo: 'image/jpeg', cache: 'public, max-age=3600' });
  if (p.startsWith('/calendario/')) return calendario(db, p.slice(12));
  if (req.method !== 'GET' && req.method !== 'HEAD' && req.headers.get('origin') !== url.origin) throw new Falla('Origen no permitido.', 403);
  if (p.startsWith('/e/')) return entregas(req, env, ctx, db, url);
  if (p === '/r/datos') return reservas(req, env, ctx, db, url);
  if (p.startsWith('/c/')) return cotizaciones(req, env, ctx, db, url);
  if (!p.startsWith('/api/')) return env.ASSETS.fetch(req);

  const partes = p.slice(5).split('/').map(decodeURIComponent);
  if (partes[0] === 'entrar' && req.method === 'POST') {
    if (!env.CLAVE_ADMIN) throw new Falla('Falta crear la contraseña del panel: npm run password. Mira la guía.', 503);
    const quien = 'panel:' + (req.headers.get('cf-connecting-ip') || ''); await frenar(env.DB, quien);
    const c = await req.json().catch(() => ({}));
    if (!(await iguales(String(c.clave || ''), env.CLAVE_ADMIN))) { await fallo(env.DB, quien); throw new Falla('La contraseña no es correcta.', 401); }
    const t = azar(40), hasta = Date.now() + 30 * 864e5;
    await env.DB.batch([env.DB.prepare('DELETE FROM intentos WHERE quien = ?').bind(quien), env.DB.prepare('DELETE FROM sesiones WHERE hasta < ?').bind(Date.now()), env.DB.prepare('INSERT INTO sesiones VALUES (?, ?)').bind(await huella(t + env.CLAVE_ADMIN), hasta)]);
    return json({ ok: true }, 200, { 'set-cookie': `sesion=${t}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=2592000` });
  }
  const h = await huellaSesion(req, env);
  if (!h) throw new Falla('Entra de nuevo.', 401);
  if (partes[0] === 'salir') { await env.DB.prepare('DELETE FROM sesiones WHERE huella = ?').bind(h).run(); return json({ ok: true }, 200, { 'set-cookie': 'sesion=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0' }); }
  if (partes[0] === 'subir' && req.method === 'POST') return json(await subir(req, env, db, partes, url));
  const cuerpo = ['PUT', 'POST'].includes(req.method) ? await req.json().catch(() => { throw new Falla('Datos no válidos.'); }) : null;
  if (partes[0] === 'push') return json(await push(req, env, partes, cuerpo, url));
  const medios = { borrar: async (l) => { for (let i = 0; i < l.length; i += 900) await env.ARCHIVOS.delete(l.slice(i, i + 900)); } };
  sinPermiso.hasta = 0; return json(await api(req.method, partes, cuerpo, { almacen: db, azar, medios }));
}

export default {
  async scheduled(ev, env, ctx) { ctx.waitUntil(revisarAvisos(env)); },
  async fetch(req, env, ctx) {
    try { return await atender(req, env, ctx); } catch (e) {
      if (e instanceof Falla) return json({ error: e.message }, e.estado);
      console.error(e.stack || e); return json({ error: 'Algo falló en el servidor. Inténtalo de nuevo.' }, 500);
    }
  }
};
