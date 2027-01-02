/* nucleo.js: reglas del negocio. No sabe nada de Cloudflare: recibe un "almacen" para guardar
   y así la misma lógica corre en el servidor y en la vista de prueba. */

export const TIPOS = ['foto', 'categoria', 'coleccion', 'reserva', 'cliente', 'entrega', 'ajuste', 'paquete', 'cotizacion', 'gasto', 'plantilla', 'recordatorio', 'mensaje', 'legal'];
export const GASTOS = ['Equipo', 'Programas', 'Transporte', 'Ayudantes', 'Impresión', 'Publicidad', 'Estudio', 'Otros'];
export const ESTADOS = ['pendiente', 'confirmada', 'realizada', 'cancelada'];

export class Falla extends Error { constructor(mensaje, estado = 400) { super(mensaje); this.estado = estado; } }

const txt = (v, max = 300) => (v == null ? '' : String(v)).trim().slice(0, max);
const num = (v) => { const n = Number(v); return Number.isFinite(n) ? Math.round(n * 100) / 100 : 0; };
const bool = (v) => v === true;
const ids = (v, max = 500) => (Array.isArray(v) ? [...new Set(v.map((x) => txt(x, 60)).filter(Boolean))].slice(0, max) : []);
const fecha = (v) => (/^\d{4}-\d{2}-\d{2}$/.test(v || '') ? v : '');
const hora = (v) => (/^([01]\d|2[0-3]):[0-5]\d$/.test(v || '') ? v : '');
const zona = (z) => { try { new Intl.DateTimeFormat('es', { timeZone: z }); return txt(z, 60) || 'America/New_York'; } catch (e) { return 'America/New_York'; } };
export const total = (c) => Math.round((c.lineas.reduce((s, l) => s + l.cantidad * l.precio, 0) - c.descuento) * 100) / 100;
const enlace = (v) => { const s = txt(v, 1000); if (!s) return ''; if (!/^https:\/\/[^\s<>"']+$/i.test(s)) throw new Falla('El enlace debe empezar con https://'); return s; };
export const slug = (s) => txt(s, 80).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

const LIMPIAR = {
  foto: (d) => ({ alt: txt(d.alt), nombre: txt(d.nombre, 120), w: Math.max(1, num(d.w)), h: Math.max(1, num(d.h)), g: txt(d.g, 200), m: txt(d.m, 200), p: txt(d.p, 200), subida: txt(d.subida, 30), clienteId: txt(d.clienteId, 60) }),
  categoria: (d) => { const nombre = txt(d.nombre, 60); if (!nombre) throw new Falla('Escribe el nombre de la categoría.'); return { nombre, orden: num(d.orden) }; },
  coleccion: (d) => {
    const titulo = txt(d.titulo, 120); if (!titulo) throw new Falla('Escribe un título.');
    if (!/^\d{4}-\d{2}$/.test(d.fecha || '')) throw new Falla('Elige el mes y el año.');
    return { titulo, cat: txt(d.cat, 60), fecha: d.fecha, lugar: txt(d.lugar, 120), texto: txt(d.texto, 6000), fotos: ids(d.fotos), publicada: bool(d.publicada) };
  },
  cliente: (d) => {
    const nombre = txt(d.nombre, 120); if (!nombre) throw new Falla('Escribe el nombre del cliente.');
    const x = { nombre, telefono: txt(d.telefono, 40), correo: txt(d.correo, 160), notas: txt(d.notas, 3000), permiso: ['si', 'no'].includes(d.permiso) ? d.permiso : '', menor: bool(d.menor), permisoDe: txt(d.permisoDe, 120), permisoRel: ['Madre', 'Padre', 'Tutor legal'].includes(d.permisoRel) ? d.permisoRel : '', permisoComo: txt(d.permisoComo, 60) };
    if (x.permiso === 'si') { if (!x.permisoDe) throw new Falla('Escribe quién dio el permiso.'); if (!x.permisoComo) throw new Falla('Elige cómo quedó el permiso.'); if (x.menor && !x.permisoRel) throw new Falla('Si es menor de edad, el permiso lo da su madre, su padre o su tutor. Elige quién fue.'); }
    if (!x.menor) x.permisoRel = ''; if (!x.permiso) x.permisoDe = x.permisoRel = x.permisoComo = ''; return x;
  },
  reserva: (d) => {
    const nombre = txt(d.nombre, 120); if (!nombre) throw new Falla('Escribe el nombre del cliente.');
    if (!fecha(d.fecha)) throw new Falla('Elige la fecha.');
    const inicio = hora(d.inicio), fin = hora(d.fin); if (inicio && fin && fin === inicio) throw new Falla('La hora de fin debe ser distinta a la de inicio.');
    return {
      nombre, clienteId: txt(d.clienteId, 60), telefono: txt(d.telefono, 40), correo: txt(d.correo, 160), tipo: txt(d.tipo, 60), fecha: d.fecha, inicio, fin, lugar: txt(d.lugar, 200),
      estado: ESTADOS.includes(d.estado) ? d.estado : 'pendiente', motivo: txt(d.motivo, 300), precio: Math.max(0, num(d.precio)), notas: txt(d.notas, 3000), paqueteId: txt(d.paqueteId, 60), cotizacionId: txt(d.cotizacionId, 60),
      pagos: (Array.isArray(d.pagos) ? d.pagos : []).slice(0, 60).map((p) => ({ fecha: fecha(p.fecha), monto: Math.max(0, num(p.monto)), nota: txt(p.nota, 80) })).filter((p) => p.monto > 0)
    };
  },
  entrega: (d) => {
    const titulo = txt(d.titulo, 120); if (!titulo) throw new Falla('Escribe un título.');
    return { titulo, cliente: txt(d.cliente, 120), reservaId: txt(d.reservaId, 60), telefono: txt(d.telefono, 40), mensaje: txt(d.mensaje, 2000), enlace: enlace(d.enlace), clave: txt(d.clave, 40), vence: fecha(d.vence), activa: d.activa !== false };
  },
  paquete: (d) => { const nombre = txt(d.nombre, 80); if (!nombre) throw new Falla('Escribe el nombre del paquete.'); return { nombre, tipo: txt(d.tipo, 60), precio: Math.max(0, num(d.precio)), horas: Math.min(14, Math.max(0.5, num(d.horas) || 1)), incluye: txt(d.incluye, 1500), publico: bool(d.publico), verPrecio: bool(d.verPrecio), orden: num(d.orden) }; },
  cotizacion: (d) => {
    const nombre = txt(d.nombre, 120); if (!nombre) throw new Falla('Escribe el nombre del cliente.');
    const lineas = (Array.isArray(d.lineas) ? d.lineas : []).slice(0, 40).map((l) => ({ concepto: txt(l.concepto, 160), detalle: txt(l.detalle, 1500), cantidad: Math.max(0, num(l.cantidad)), precio: Math.max(0, num(l.precio)) })).filter((l) => l.concepto);
    if (!lineas.length) throw new Falla('Agrega al menos un concepto.');
    const x = { nombre, clienteId: txt(d.clienteId, 60), telefono: txt(d.telefono, 40), correo: txt(d.correo, 160), tipo: txt(d.tipo, 60), fecha: fecha(d.fecha), lugar: txt(d.lugar, 200), lineas, descuento: Math.max(0, num(d.descuento)), deposito: Math.max(0, num(d.deposito)), nota: txt(d.nota, 2000), vence: fecha(d.vence), estado: ['borrador', 'enviada', 'aceptada', 'rechazada'].includes(d.estado) ? d.estado : 'borrador' };
    if (total(x) < 0) throw new Falla('El descuento es mayor que el total.'); if (x.deposito > total(x)) throw new Falla('El depósito es mayor que el total.'); return x;
  },
  gasto: (d) => { const concepto = txt(d.concepto, 120), monto = num(d.monto); if (!concepto) throw new Falla('Escribe en qué gastaste.'); if (!(monto > 0)) throw new Falla('Escribe el monto.'); if (!fecha(d.fecha)) throw new Falla('Elige la fecha.'); const hasta = /^\d{4}-\d{2}$/.test(d.hasta || '') ? d.hasta : ''; return { concepto, monto, fecha: d.fecha, categoria: GASTOS.includes(d.categoria) ? d.categoria : 'Otros', reservaId: txt(d.reservaId, 60), mensual: bool(d.mensual), hasta: bool(d.mensual) ? hasta : '', nota: txt(d.nota, 500) }; },
  plantilla: (d) => { const nombre = txt(d.nombre, 80), texto = txt(d.texto, 4000); if (!nombre) throw new Falla('Escribe el nombre de la plantilla.'); if (!texto) throw new Falla('Escribe el mensaje.'); return { nombre, asunto: txt(d.asunto, 160), texto, uso: txt(d.uso, 20), orden: num(d.orden) }; },
  recordatorio: (d) => { const texto = txt(d.texto, 200); if (!texto) throw new Falla('Escribe qué quieres recordar.'); if (!fecha(d.fecha)) throw new Falla('Elige la fecha.'); return { texto, fecha: d.fecha, hora: hora(d.hora) || '09:00', reservaId: txt(d.reservaId, 60), hecho: bool(d.hecho) }; },
  mensaje: (d) => ({ clienteId: txt(d.clienteId, 60), nombre: txt(d.nombre, 120), reservaId: txt(d.reservaId, 60), canal: ['whatsapp', 'correo', 'copia'].includes(d.canal) ? d.canal : 'copia', plantilla: txt(d.plantilla, 80), texto: txt(d.texto, 4000), cuando: new Date().toISOString() }),
  legal: (d) => {
    const titulo = txt(d.titulo, 100), texto = txt(d.texto, 40000), x = { titulo, texto, tituloEn: txt(d.tituloEn, 100), textoEn: txt(d.textoEn, 40000), publicada: bool(d.publicada), orden: num(d.orden), fecha: fecha(d.fecha) }; if (!titulo) throw new Falla('Escribe el título de la página.');
    if (x.publicada && !texto) throw new Falla('Escribe el texto antes de publicarla.'); if (x.publicada && /\[[^\]\n]+\]/.test(texto + x.textoEn)) throw new Falla('Completa lo que está entre corchetes antes de publicarla.'); return x;
  },
  ajuste: (d, id) => {
    if (id === 'ingles') return { textos: Object.fromEntries(Object.entries(d.textos && typeof d.textos === 'object' ? d.textos : {}).slice(0, 1500).map(([k, v]) => [k.trim().slice(0, 6000), txt(v, 6000)]).filter(([k, v]) => k && v)) };
    if (id === 'agenda') {
      const n = (v, a, b, x) => (Number.isFinite(+v) ? Math.min(b, Math.max(a, Math.round(+v))) : x), desde = hora(d.desde) || '09:00', hasta = hora(d.hasta) || '18:00'; if (hasta < desde) throw new Falla('La última hora debe ser después de la primera.');
      return { activa: bool(d.activa), dias: [...new Set((Array.isArray(d.dias) ? d.dias : []).map(Number).filter((x) => x >= 0 && x <= 6))], desde, hasta, maximo: n(d.maximo, 1, 12, 1), anticipacion: n(d.anticipacion, 0, 90, 2), meses: n(d.meses, 1, 18, 6), nota: txt(d.nota, 400),
        bloqueos: (Array.isArray(d.bloqueos) ? d.bloqueos : []).slice(0, 100).map((b) => ({ desde: fecha(b.desde), hasta: fecha(b.hasta) || fecha(b.desde), nota: txt(b.nota, 80) })).filter((b) => b.desde && b.hasta >= b.desde) };
    }
    if (id === 'avisos') { const n = (v, m) => Math.min(m, Math.max(0, Math.round(+v) || 0)); return { hora: hora(d.hora) || '09:00', dia: bool(d.dia), horas: n(d.horas, 24), pago: n(d.pago, 60), entrega: n(d.entrega, 90), solicitud: bool(d.solicitud) }; }
    if (id === 'negocio') return { nombre: txt(d.nombre, 80) || 'Mariana Photographer', moneda: /^[A-Z]{3}$/.test(d.moneda || '') ? d.moneda : 'USD', tipos: (Array.isArray(d.tipos) ? d.tipos : []).map((t) => txt(t, 40)).filter(Boolean).slice(0, 20), calendario: txt(d.calendario, 80), zona: zona(d.zona) };
    if (id !== 'portada') throw new Falla('Ajuste desconocido.');
    const f = d.frase || {}, c = d.contacto || {};
    return {
      entrada: txt(d.entrada, 80), principal: txt(d.principal, 60), muro: ids(d.muro, 60), pantalla: ids(d.pantalla, 12),
      inicio: ids(d.inicio, 9), seleccion: ids(d.seleccion, 24), sobre: { texto: txt((d.sobre || {}).texto, 1500), fotos: ids(dosDe(d), 2) },
      frase: { texto: txt(f.texto, 400), fotos: ids(f.fotos, 4) },
      servicios: (Array.isArray(d.servicios) ? d.servicios : []).slice(0, 6).map((s) => ({ titulo: txt(s.titulo, 24), detalle: txt(s.detalle, 400), precio: txt(s.precio, 30), foto: txt(s.foto, 60) })).filter((s) => s.titulo),
      contacto: { frase: txt(c.frase, 160), correo: txt(c.correo, 160), whatsapp: txt(c.whatsapp, 40), instagram: txt(c.instagram, 60).replace(/^@/, '') }, muestra: bool(d.muestra)
    };
  }
};

/* Dos reservas chocan si comparten día y sus horas se cruzan. Sin horas, ocupan todo el día. */
export function chocan(a, b) {
  if (a.id === b.id || a.fecha !== b.fecha || a.estado === 'cancelada' || b.estado === 'cancelada') return false;
  const r = (x) => { const m = (h) => +h.slice(0, 2) * 60 + +h.slice(3); if (!x.inicio) return [0, 1440]; const i = m(x.inicio); let f = x.fin ? m(x.fin) : i + 60; if (f <= i) f += 1440; return [i, f]; };
  const [i, f] = r(a), [j, g] = r(b); return i < g && j < f;
}
export const pagado = (r) => (r.pagos || []).reduce((s, p) => s + p.monto, 0);

/* ---------- Permiso para publicar ----------
   Una foto con clienteId solo se puede mostrar en el sitio si esa persona dio permiso ("no preguntado" también bloquea).
   '-' significa que no se reconoce a nadie; vacío, que falta asignarla. */
export function bloqueadas(regs) {
  const cl = new Map(regs.filter((r) => r[0] === 'cliente').map((r) => [r[1], r[2]])), out = new Map();
  regs.forEach(([t, id, f]) => { if (t !== 'foto' || !f.clienteId || f.clienteId === '-') return; const c = cl.get(f.clienteId); if (!c || c.permiso !== 'si') out.set(id, c ? c.nombre : 'esa persona'); });
  return out;
}
// las dos fotos junto a la frase; antes de tener campo propio salían de las de la página de la cámara
export const dosDe = (p) => { const s = p.sobre || {}; return Array.isArray(s.fotos) ? s.fotos : [...new Set([s.foto, ...((p.frase || {}).fotos || [])].filter(Boolean))].slice(0, 2); };
const fotosDe = (tipo, d) => (tipo === 'coleccion' ? d.fotos : tipo === 'ajuste' && d.muro ? [d.principal, ...d.muro, ...d.pantalla, ...d.frase.fotos, ...d.servicios.map((s) => s.foto), ...(d.inicio || []), ...(d.seleccion || []), ...dosDe(d)].filter(Boolean) : []);

/* ---------- API del panel ----------
   almacen: { todo(tipos), lista(tipo, padre), lee(tipo, id), guarda(tipo, id, datos, padre), borra(tipo, id) }
   azar(n): texto aleatorio seguro. medios.borrar(llaves).
   Responde { cambios: [[tipo, id, datos | null]] } para que el panel actualice solo lo que cambió. */
export async function api(metodo, partes, cuerpo, { almacen, azar, medios }) {
  const [tipo, idc, extra] = partes;
  if (metodo === 'GET' && tipo === 'estado') return { registros: await almacen.todo(TIPOS), archivos: await almacen.resumen() };
  if (tipo === 'entrega' && extra === 'archivos' && metodo === 'GET') return { archivos: await almacen.lista('archivo', idc) };
  if (tipo === 'archivo' && metodo === 'DELETE') { const a = await almacen.lee('archivo', idc); if (a) { await medios.borrar([a.llave, a.mini].filter(Boolean)); await almacen.borra('archivo', idc); } return { cambios: [] }; }
  if (!TIPOS.includes(tipo)) throw new Falla('No existe.', 404);
  const cambios = [], guarda = async (t, i, d) => { await almacen.guarda(t, i, d); cambios.push([t, i, d]); };

  if (tipo === 'entrega' && extra === 'enlace' && metodo === 'POST') { // un enlace nuevo deja sin efecto al anterior
    const e = await almacen.lee('entrega', idc); if (!e) throw new Falla('Esa entrega ya no existe.', 404);
    await guarda('entrega', idc, { ...e, token: azar(22) }); return { cambios };
  }
  if (metodo === 'PUT' || metodo === 'POST') {
    let id = idc; const d = LIMPIAR[tipo](cuerpo || {}, id), antes = id ? await almacen.lee(tipo, id) : null;
    if (id && !/^[\w-]{1,60}$/.test(id)) throw new Falla('Identificador no válido.');
    if (metodo === 'PUT' && !antes && tipo !== 'ajuste' && tipo !== 'foto' && !['paquete', 'plantilla'].includes(tipo)) throw new Falla('Ese registro ya no existe.', 404);
    if (!id) {
      const base = tipo === 'coleccion' ? slug(d.titulo) : tipo === 'categoria' ? slug(d.nombre) : tipo === 'legal' ? slug(d.titulo) : '';
      id = base || azar(12);
      if (base) { const usados = new Set((await almacen.todo(tipo === 'legal' ? ['legal'] : ['coleccion', 'categoria'])).map((r) => r[1])); ['todas', 'contenido'].forEach((x) => usados.add(x)); for (let n = 2; usados.has(id); n++) id = base + '-' + n; }
    }
    if (tipo === 'coleccion' && !(await almacen.lee('categoria', d.cat))) throw new Falla('Elige una categoría.');
    const pide = fotosDe(tipo, d);
    if (pide.length) { const b = bloqueadas(await almacen.todo(['foto', 'cliente'])), mal = [...new Set(pide)].filter((x) => b.has(x)); if (mal.length) throw new Falla('No puedes usar ' + (mal.length === 1 ? '1 foto' : mal.length + ' fotos') + ' sin permiso para publicar: ' + [...new Set(mal.map((x) => b.get(x)))].join(', ') + '. Quítalas o anota el permiso en el cliente.', 409); }
    if (tipo === 'foto' && d.clienteId && d.clienteId !== '-' && !(await almacen.lee('cliente', d.clienteId))) throw new Falla('Ese cliente ya no existe.');
    if (tipo === 'cliente') { // cada cambio del permiso queda anotado con fecha
      const k = (x) => (x ? [x.permiso || '', x.permisoDe || '', x.permisoRel || '', x.permisoComo || ''].join('|') : '|||'); d.permisos = (antes && antes.permisos) || [];
      if (k(d) !== k(antes)) d.permisos = [...d.permisos, { cuando: new Date().toISOString(), permiso: d.permiso, de: d.permisoDe, rel: d.permisoRel, como: d.permisoComo }].slice(-50);
    }
    if (tipo === 'reserva') {
      if (d.estado !== 'cancelada') d.motivo = '';
      if (!d.clienteId || !(await almacen.lee('cliente', d.clienteId))) {
        const igual = (x, y) => x && y && x.toLowerCase().replace(/\s+/g, ' ') === y.toLowerCase().replace(/\s+/g, ' '), tel = (x) => x.replace(/\D/g, '');
        const c = (await almacen.todo(['cliente'])).find(([, , c]) => igual(c.correo, d.correo) || (tel(c.telefono).length > 6 && tel(c.telefono) === tel(d.telefono)) || igual(c.nombre, d.nombre));
        if (c) d.clienteId = c[1]; else { d.clienteId = azar(12); await guarda('cliente', d.clienteId, { nombre: d.nombre, telefono: d.telefono, correo: d.correo, notas: '' }); }
      }
      const c = await almacen.lee('cliente', d.clienteId);
      if (c && ((d.telefono && !c.telefono) || (d.correo && !c.correo))) await guarda('cliente', d.clienteId, { ...c, telefono: c.telefono || d.telefono, correo: c.correo || d.correo });
      d.creada = (antes && antes.creada) || new Date().toISOString(); d.origen = (antes && antes.origen) || '';
      if (d.cotizacionId) { const c = await almacen.lee('cotizacion', d.cotizacionId); if (c && c.reservaId !== id) await guarda('cotizacion', d.cotizacionId, { ...c, reservaId: id }); }
    }
    if (tipo === 'cotizacion') { // lo que el cliente ya respondió no cambia a menos que se reabra a propósito
      if (antes && ['aceptada', 'rechazada'].includes(antes.estado) && !(cuerpo && cuerpo.reabrir)) ['lineas', 'descuento', 'deposito', 'estado', 'vence'].forEach((x) => (d[x] = antes[x]));
      else if (!antes && ['aceptada', 'rechazada'].includes(d.estado)) d.estado = 'borrador';
      Object.assign(d, { token: (antes && antes.token) || azar(22), creada: (antes && antes.creada) || new Date().toISOString(), respondida: ['aceptada', 'rechazada'].includes(d.estado) ? (antes && antes.respondida) || new Date().toISOString() : '', comentario: (antes && antes.comentario) || '', reservaId: (antes && antes.reservaId) || '', visitas: (antes && antes.visitas) || 0 });
    }
    if (tipo === 'entrega') Object.assign(d, { token: (antes && antes.token) || azar(22), creada: (antes && antes.creada) || new Date().toISOString(), visitas: (antes && antes.visitas) || 0, descargas: (antes && antes.descargas) || 0, ultima: (antes && antes.ultima) || '' });
    if (tipo === 'ajuste' && id === 'negocio') d.calendario = (antes && antes.calendario) || azar(24);
    await guarda(tipo, id, d);
    return { id, cambios };
  }
  if (metodo === 'DELETE') {
    if (tipo === 'ajuste') throw new Falla('No se puede borrar.');
    if (tipo === 'categoria' && (await almacen.todo(['coleccion'])).some((r) => r[2].cat === idc)) throw new Falla('Esta categoría tiene colecciones. Muévelas a otra antes de borrarla.', 409);
    if (tipo === 'cliente' && (await almacen.todo(['foto'])).some((r) => r[2].clienteId === idc)) throw new Falla('Este cliente tiene fotos en tu biblioteca. Bórralas o cambia quién aparece antes de borrarlo.', 409);
    if (tipo === 'cliente' && (await almacen.todo(['reserva'])).some((r) => r[2].clienteId === idc)) throw new Falla('Este cliente tiene reservas. Bórralas primero o déjalo como historial.', 409);
    if (tipo === 'foto') {
      const f = await almacen.lee('foto', idc), p = await almacen.lee('ajuste', 'portada'), sin = (l) => l.filter((x) => x !== idc);
      if (p && p.principal === idc) throw new Falla('Es la foto principal de la página de la cámara. Elige otra antes de borrarla, en Sitio > Portada > Editar página de la cámara.', 409);
      if (p && p.muro.length === 1 && p.muro[0] === idc) throw new Falla('Es la única foto del muro de la página de la cámara. Agrega otra antes de borrarla, en Sitio > Portada > Editar página de la cámara.', 409);
      for (const [, i, c] of await almacen.todo(['coleccion'])) if (c.fotos.includes(idc)) await guarda('coleccion', i, { ...c, fotos: sin(c.fotos) });
      if (p && JSON.stringify(p).includes('"' + idc + '"')) await guarda('ajuste', 'portada', { ...p, muro: sin(p.muro), pantalla: sin(p.pantalla), inicio: sin(p.inicio || []), seleccion: sin(p.seleccion || []), sobre: { texto: (p.sobre || {}).texto || '', fotos: sin(dosDe(p)) }, partes: undefined, frase: { ...p.frase, fotos: sin(p.frase.fotos) }, servicios: p.servicios.map((s) => ({ ...s, foto: s.foto === idc ? '' : s.foto })) });
      if (f) await medios.borrar([f.g, f.m, f.p].filter((x) => x.startsWith('/media/')).map((x) => x.slice(7)));
    }
    if (tipo === 'entrega') { const l = await almacen.lista('archivo', idc); await medios.borrar(l.flatMap((a) => [a.llave, a.mini]).filter(Boolean)); for (const a of l) await almacen.borra('archivo', a.id); }
    await almacen.borra(tipo, idc); cambios.push([tipo, idc, null]);
    return { cambios };
  }
  throw new Falla('No existe.', 404);
}

/* ---------- Lo que ve el público en la portada y en el portafolio ---------- */

/* Inglés: de todo lo traducido manda solo lo que aparece en esa página */
export const traducciones = (ing, o) => { const m = (ing && ing.textos) || {}, out = {}, ve = (x) => { if (typeof x === 'string') { const k = x.trim(); if (Object.hasOwn(m, k)) out[k] = m[k]; } else if (x && typeof x === 'object') Object.values(x).forEach(ve); }; ve(o); return out; };

/* ---------- Reservas desde el sitio ---------- */
const min = (h) => +h.slice(0, 2) * 60 + +h.slice(3), hhmm = (m) => String(Math.floor(m / 60) % 24).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
export const masDias = (f, n) => new Date(Date.parse(f + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
export function libres(a, reservas, hoy, horas = 2) {
  const porDia = {}, out = {}; reservas.forEach((r) => { if (r.estado !== 'cancelada') (porDia[r.fecha] ||= []).push(r); });
  const fin = masDias(hoy, Math.round(a.meses * 30.5));
  for (let f = masDias(hoy, a.anticipacion); f <= fin; f = masDias(f, 1)) {
    if (!a.dias.includes(new Date(f + 'T00:00:00Z').getUTCDay()) || a.bloqueos.some((b) => f >= b.desde && f <= b.hasta)) continue;
    const l = porDia[f] || []; if (l.length >= a.maximo) continue; const h = [];
    for (let m = min(a.desde); m <= min(a.hasta); m += 60) { const x = { id: '', fecha: f, inicio: hhmm(m), fin: hhmm(m + horas * 60), estado: 'pendiente' }; if (!l.some((r) => chocan(x, r))) h.push(x.inicio); }
    if (h.length) out[f] = h;
  }
  return out;
}
const HORAS_SIN_PAQUETE = 2;
// lo que el cliente puede pedir: los servicios de la portada; sin servicios, los tipos de Ajustes
const sesiones = (p, n) => { const s = [...new Set(((p && p.servicios) || []).map((x) => x.titulo))]; return s.length ? [...s, 'Otra cosa'].filter((x, i, l) => l.indexOf(x) === i) : n.tipos; };
export async function datosReserva(almacen, hoy, paqueteId) {
  const r = await almacen.todo(['ajuste', 'paquete', 'reserva', 'legal']), aj = (i) => (r.find((x) => x[0] === 'ajuste' && x[1] === i) || [])[2], a = aj('agenda'), n = aj('negocio'), p = aj('portada');
  if (!a || !a.activa) return { activa: false, estudio: n.nombre };
  const pk = r.filter((x) => x[0] === 'paquete' && x[2].publico).sort((x, y) => x[2].orden - y[2].orden), sel = pk.find((x) => x[1] === paqueteId);
  const lg = legales(r), res = { activa: true, legales: lg, privacidad: lg.find((x) => x.id === 'privacidad') || null, estudio: n.nombre, moneda: n.moneda, nota: a.nota, hoy, whatsapp: p && !p.muestra ? p.contacto.whatsapp : '', tipos: sesiones(p, n), paquetes: pk.map(([, id, x]) => ({ id, nombre: x.nombre, horas: x.horas, incluye: x.incluye, precio: x.verPrecio ? x.precio : null })), libres: libres(a, r.filter((x) => x[0] === 'reserva').map((x) => ({ id: x[1], ...x[2] })), hoy, sel ? sel[2].horas : HORAS_SIN_PAQUETE) };
  return { ...res, ingles: traducciones(aj('ingles'), [res.nota, res.tipos, res.paquetes]) };
}
export async function solicitar(c, { almacen, azar, hoy }) {
  c = c || {}; const nombre = txt(c.nombre, 120), telefono = txt(c.telefono, 40), correo = txt(c.correo, 160), tel = (x) => x.replace(/\D/g, '');
  if (!nombre) throw new Falla('Escribe tu nombre.'); if (tel(telefono).length < 7 && !/^\S+@\S+\.\S+$/.test(correo)) throw new Falla('Escribe un teléfono o un correo para poder responderte.');
  if (correo && !/^\S+@\S+\.\S+$/.test(correo)) throw new Falla('Revisa tu correo.');
  const d = await datosReserva(almacen, hoy, txt(c.paquete, 60)); if (!d.activa) throw new Falla('Las reservas en línea están cerradas por ahora.', 409);
  const p = d.paquetes.find((x) => x.id === c.paquete), completo = p && (await almacen.lee('paquete', p.id));
  if (!d.libres[c.fecha] || !d.libres[c.fecha].includes(c.hora)) throw new Falla('Esa hora se acaba de ocupar. Elige otra.', 409);
  const dato = LIMPIAR.reserva({ nombre, telefono, correo, tipo: completo ? completo.tipo || completo.nombre : d.tipos.includes(c.tipo) ? c.tipo : '', fecha: c.fecha, inicio: c.hora, fin: hhmm(min(c.hora) + (p ? p.horas : HORAS_SIN_PAQUETE) * 60), lugar: c.lugar, precio: completo ? completo.precio : 0, paqueteId: p ? p.id : '', notas: [c.idioma === 'en' ? 'Prefiere inglés.' : '', p ? 'Paquete: ' + p.nombre + '.' : '', txt(c.mensaje, 1500) ? 'Mensaje del cliente: ' + txt(c.mensaje, 1500) : ''].filter(Boolean).join('\n') });
  // solo se une a un cliente guardado si coincide su teléfono o su correo, y nunca cambia sus datos
  const ya = (await almacen.todo(['cliente'])).find(([, , x]) => (correo && x.correo.toLowerCase() === correo.toLowerCase()) || (tel(telefono).length > 6 && tel(x.telefono) === tel(telefono)));
  if (ya) dato.clienteId = ya[1]; else { dato.clienteId = azar(12); await almacen.guarda('cliente', dato.clienteId, { nombre, telefono, correo, notas: '' }); }
  const id = azar(12), r = { ...dato, creada: new Date().toISOString(), origen: 'web' }; await almacen.guarda('reserva', id, r); return { id, ...r };
}

/* ---------- Cotización que abre el cliente ---------- */
export const cotizacionPublica = (c, n, hoy, ing) => ({ ingles: traducciones(ing, [c.tipo, c.lineas]), estudio: n.nombre, moneda: n.moneda, nombre: c.nombre, tipo: c.tipo, fecha: c.fecha, lugar: c.lugar, lineas: c.lineas, descuento: c.descuento, deposito: c.deposito, total: total(c), nota: c.nota, vence: c.vence, vencida: vencida(c, hoy) && c.estado === 'enviada', estado: c.estado, respondida: c.respondida });
export async function responder(id, c, cuerpo, { almacen, hoy }) {
  if (c.estado !== 'enviada') throw new Falla('Esta cotización ya fue respondida.', 409); if (vencida(c, hoy)) throw new Falla('Esta cotización venció. Pide una nueva.', 409);
  if (!cuerpo || !['aceptada', 'rechazada'].includes(cuerpo.r)) throw new Falla('Respuesta no válida.');
  const x = { ...c, estado: cuerpo.r, respondida: new Date().toISOString(), comentario: txt(cuerpo.comentario, 600) }; await almacen.guarda('cotizacion', id, x); return x;
}

/* ---------- Recordatorios que toca enviar ahora ---------- */
export const ahoraEn = (z, d = new Date()) => { const [f, h] = new Intl.DateTimeFormat('sv-SE', { timeZone: zona(z), dateStyle: 'short', timeStyle: 'short' }).format(d).split(' '); return { fecha: f, hora: h }; };
export function avisosDe(regs, { fecha: f, hora: h }) {
  const de = (t) => regs.filter((x) => x[0] === t).map((x) => ({ id: x[1], ...x[2] })), c = de('ajuste').find((x) => x.id === 'avisos'), n = de('ajuste').find((x) => x.id === 'negocio'), out = []; if (!c) return out;
  const abs = (a, b) => Date.parse(a + 'T' + b + ':00Z') / 6e4, ya = abs(f, h), en12 = (x) => { const m = +x.slice(0, 2); return (m % 12 || 12) + ':' + x.slice(3) + (m < 12 ? ' a. m.' : ' p. m.'); }, dinero = (v) => new Intl.NumberFormat('es-US', { style: 'currency', currency: n.moneda, currencyDisplay: 'narrowSymbol', minimumFractionDigits: v % 1 ? 2 : 0 }).format(v);
  const ent = new Set(de('entrega').map((e) => e.reservaId)), manana = masDias(f, 1), dia = (x) => (x === f ? 'hoy' : x === manana ? 'mañana' : 'el ' + new Date(x + 'T12:00:00Z').toLocaleDateString('es', { day: 'numeric', month: 'long', timeZone: 'UTC' }));
  for (const r of de('reserva')) {
    const que = [r.tipo, r.inicio ? en12(r.inicio) : 'todo el día', r.lugar].filter(Boolean).join(', '), viva = r.estado === 'confirmada' || r.estado === 'pendiente';
    if (viva && c.dia && r.fecha === manana && h >= c.hora) out.push({ clave: 'dia|' + r.id + r.fecha, titulo: 'Mañana: ' + r.nombre, texto: que, ir: 'reservas' });
    if (viva && c.horas && r.inicio) { const t = abs(r.fecha, r.inicio) - ya; if (t > 0 && t <= c.horas * 60) out.push({ clave: 'hora|' + r.id + r.fecha + r.inicio, titulo: 'A las ' + en12(r.inicio) + ': ' + r.nombre, texto: [r.tipo, r.lugar].filter(Boolean).join(', '), ir: 'reservas' }); }
    const falta = r.precio - pagado(r); if (viva && c.pago && falta > 0 && h >= c.hora && r.fecha > f && r.fecha <= masDias(f, c.pago)) out.push({ clave: 'pago|' + r.id + r.fecha, titulo: r.nombre + ' debe ' + dinero(falta), texto: 'Su sesión es ' + dia(r.fecha) + '.', ir: 'mensajes' });
    if (r.estado === 'realizada' && c.entrega && !ent.has(r.id) && h >= c.hora) { const t = masDias(r.fecha, c.entrega); if (f >= t && f < masDias(t, 14)) out.push({ clave: 'entrega|' + r.id, titulo: 'Fotos por entregar: ' + r.nombre, texto: [r.tipo, 'la sesión fue ' + dia(r.fecha)].filter(Boolean).join(', '), ir: 'inicio' }); }
  }
  for (const r of de('recordatorio')) { const t = ya - abs(r.fecha, r.hora); if (!r.hecho && t >= 0 && t < 2880) out.push({ clave: 'nota|' + r.id + r.fecha + r.hora, titulo: 'Recordatorio', texto: r.texto, ir: 'recordatorios' }); }
  return out;
}

export const legales = (r, todo) => r.filter((x) => x[0] === 'legal' && x[2].publicada).sort((a, b) => a[2].orden - b[2].orden).map(([, id, x]) => ({ id, titulo: x.titulo, tituloEn: x.tituloEn, ...(todo ? { texto: x.texto, textoEn: x.textoEn, fecha: x.fecha } : {}) }));
export async function publico(almacen) {
  const r = await almacen.todo(['foto', 'categoria', 'coleccion', 'ajuste', 'legal', 'cliente']), de = (t) => r.filter((x) => x[0] === t);
  const portada0 = (de('ajuste').find((x) => x[1] === 'portada') || [])[2] || null;
  const portada = portada0 && { ...portada0, partes: undefined };
  const sinP = bloqueadas(r), deja = (l) => l.filter((f) => !sinP.has(f)), existen = new Set(de('foto').map((x) => x[1]));
  const cols = de('coleccion').map(([t, id, c]) => [t, id, { ...c, fotos: deja(c.fotos).filter((f) => existen.has(f)) }]).filter((x) => x[2].publicada && x[2].fotos.length);
  if (portada) { portada.muro = deja(portada.muro); portada.pantalla = deja(portada.pantalla); portada.frase = { ...portada.frase, fotos: deja(portada.frase.fotos) }; portada.servicios = portada.servicios.map((s) => ({ ...s, foto: sinP.has(s.foto) ? '' : s.foto })); if (sinP.has(portada.principal)) portada.principal = portada.muro[0] || ''; }
  if (portada) { // lo que no se ha elegido en el panel se completa con las fotos del muro
    const F = Object.fromEntries(de('foto').map((x) => [x[1], x[2]])), ok = (l) => [...new Set(l)].filter((f) => F[f] && !sinP.has(f)), muro = ok([portada.principal, ...portada.muro]);
    const altas = [...muro.filter((f) => F[f].h > F[f].w), ...muro.filter((f) => F[f].h <= F[f].w)]; portada.inicio = ok(portada.inicio || []); if (!portada.inicio.length) portada.inicio = altas.slice(0, 6);
    portada.seleccion = ok(portada.seleccion || []); if (!portada.seleccion.length) { const otras = muro.filter((f) => !portada.inicio.includes(f)); portada.seleccion = (otras.length > 5 ? otras : muro).slice(0, 10); }
    portada.sobre = { texto: (portada.sobre || {}).texto || '', fotos: ok(dosDe(portada)) };
  }
  const usadas = new Set(cols.flatMap((x) => x[2].fotos));
  if (portada) [portada.principal, ...portada.muro, ...portada.pantalla, ...portada.frase.fotos, ...portada.servicios.map((s) => s.foto), ...portada.inicio, ...portada.seleccion, ...portada.sobre.fotos].forEach((x) => usadas.add(x));
  const fotos = {}; de('foto').forEach(([, id, f]) => { if (usadas.has(id) && !sinP.has(id)) fotos[id] = { w: f.w, h: f.h, alt: f.alt, g: f.g, m: f.m, p: f.p }; });
  if (portada && ![portada.principal, ...portada.muro].some((x) => fotos[x])) { fotos.vacia = { w: 3, h: 2, alt: '', ...Object.fromEntries(['g', 'm', 'p'].map((k) => [k, "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='600' height='400'%3E%3Crect width='600' height='400' fill='%23dcdcda'/%3E%3C/svg%3E"])) }; portada.principal = 'vacia'; if (!portada.inicio.length) portada.inicio = ['vacia']; } // sin ninguna foto publicable el sitio sigue en pie
  const ag = (de('ajuste').find((x) => x[1] === 'agenda') || [])[2];
  const res = {
    fotos, portada, legales: legales(r), reservar: !!(ag && ag.activa),
    categorias: de('categoria').sort((a, b) => a[2].orden - b[2].orden).map((x) => [x[1], x[2].nombre]).filter(([id]) => cols.some((c) => c[2].cat === id)),
    colecciones: cols.map(([, id, c]) => ({ id, titulo: c.titulo, cat: c.cat, fecha: c.fecha, lugar: c.lugar, texto: c.texto.split(/\n\s*\n/).filter(Boolean), fotos: c.fotos.filter((f) => fotos[f]) })).filter((c) => c.fotos.length)
  };
  return { ...res, ingles: traducciones((de('ajuste').find((x) => x[1] === 'ingles') || [])[2], res) };
}
/* Lo que ve el cliente en su enlace de entrega: nada interno. */
export const entregaPublica = (e, archivos, negocio) => ({
  titulo: e.titulo, cliente: e.cliente, mensaje: e.mensaje, enlace: e.enlace, vence: e.vence, estudio: negocio,
  archivos: archivos.map((a) => ({ id: a.id, nombre: a.nombre, tam: a.tam, tipo: a.tipo, w: a.w, h: a.h, mini: !!a.mini }))
});
export const vencida = (e, hoy) => !!e.vence && e.vence < hoy;
