/* sitio.js
   Todo el movimiento depende del desplazamiento de la página o del puntero.
   Cada sección tiene su función; ciclo() las llama una vez por cuadro. */
(function () {
  'use strict';
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const mix = (a, b, t) => a + (b - a) * t;
  const tramo = (v, a, b) => clamp((v - a) / (b - a));
  const suave = (t) => t * t * (3 - 2 * t);
  const sale = (t) => 1 - Math.pow(1 - t, 4);
  const calma = matchMedia('(prefers-reduced-motion: reduce)');
  const PI = Math.PI;

  /* ---------- Contenido: viene de datos.js, que el panel actualiza ---------- */
  const DATOS = window.DATOS, POR = DATOS.portada, BANCO = DATOS.fotos;
  const existe = (l) => l.filter((id) => BANCO[id]);
  const PRIN = BANCO[POR.principal] ? POR.principal : existe(POR.muro)[0] || Object.keys(BANCO)[0];
  const LIB = [...new Set([PRIN, ...existe(POR.muro)])].map((id) => ({ id, ...BANCO[id], r: BANCO[id].w / BANCO[id].h })); // la primera es la principal
  const resto = LIB.length > 1 ? LIB.slice(1).map((_, i) => i + 1) : [0];
  // columnas y filas de cada hueco del mosaico (este orden hace que encaje sin espacios); el 14 es el de la foto principal
  const HUECOS = [[2, 5], [2, 5], [1, 5], [2, 4], [1, 6], [1, 5], [1, 5], [1, 4], [1, 4], [1, 6], [1, 4], [1, 6], [1, 5], [1, 4], [2, 6], [1, 6], [1, 4]], CENTRO = 14;
  // reparte las fotos por los 34 huecos: usa todas antes de repetir y busca la proporción más parecida
  const REPARTO = (function () {
    const usos = resto.map(() => 0), out = [];
    for (let k = 0; k < 2; k++) HUECOS.forEach(([w, h], s) => {
      if (!k && s === CENTRO) { out.push(0); return; }
      const ra = w / (h * 0.245); let mejor = 0, costo = 1e9;
      resto.forEach((f, i) => { const c = usos[i] * 3 + Math.abs(Math.log(LIB[f].r / ra)) + (out[out.length - 1] === f ? 9 : 0); if (c < costo) { costo = c; mejor = i; } });
      usos[mejor]++; out.push(resto[mejor]);
    });
    return out;
  })();
  (function aplicar() {
    const pon = (s, t) => { const e = $(s); if (e && t) e.textContent = t; };
    const foto = (img, id, tam) => { const f = BANCO[id] || LIB[0]; img.src = f[tam || 'm']; img.alt = img.closest('[aria-hidden=true]') ? '' : f.alt; };
    pon('.entrada', POR.entrada); pon('.frase > p', POR.frase.texto); pon('.datos > p', POR.contacto.frase);
    foto($('.revelada'), PRIN, 'g');
    $$('.flota').forEach((e, i) => { const id = existe(POR.frase.fotos)[i]; if (id) foto($('img', e), id); else e.remove(); });
    const filas = $$('.fila'), molde = filas[0].cloneNode(true);
    filas.forEach((f) => f.remove());
    POR.servicios.forEach((s) => { const f = molde.cloneNode(true); $('.palabra', f).textContent = s.titulo; $('.detalle', f).textContent = s.detalle; f.dataset.foto = (BANCO[s.foto] || LIB[0]).m; $('.servicios').insertBefore(f, $('.sigue')); });
    const c = POR.contacto, dl = $('.datos dl'); dl.replaceChildren();
    [['Correo', c.correo, 'mailto:' + c.correo], ['WhatsApp', c.whatsapp, 'https://wa.me/' + (c.whatsapp || '').replace(/\D/g, '')], ['Instagram', c.instagram && '@' + c.instagram, 'https://www.instagram.com/' + encodeURIComponent(c.instagram || '')]].forEach(([n, t, h]) => {
      if (!t) return; const d = document.createElement('div'), dt = document.createElement('dt'), dd = document.createElement('dd'), a = document.createElement('a');
      dt.textContent = IDIOMA.T(n); a.textContent = t; a.href = h; a.dataset.af = ''; if (n !== 'Correo') { a.target = '_blank'; a.rel = 'noopener'; } dd.append(a); d.append(dt, dd); dl.append(d);
    });
    const lg = $('.legales'); (DATOS.legales || []).forEach((x) => { const a = document.createElement('a'); a.href = lg.dataset.pag + '#' + x.id; a.textContent = IDIOMA.en && x.tituloEn ? x.tituloEn : x.titulo; a.dataset.af = ''; lg.append(a); });
    if (DATOS.reservar === false) $$('.a-reservar').forEach((e) => e.remove());
    if (!POR.muestra) $('.nota').remove();
  })();

  let W = innerWidth, H = innerHeight, ahora = 0;
  const raton = { x: 0, y: 0, px: 0, py: 0, sx: 0, sy: 0, vivo: false };

  /* ---------- Escena ---------- */
  let cam = null, fotos3d = null;
  // Fotos que salen de detrás de la cámara, en orden. La 14 es la principal: con ella empieza el muro.
  // Las cinco anteriores pasan al frente de a una, así que se prefieren horizontales.
  const CARTA_A = 9, CARTA_B = 14;
  const TIRA = (function () {
    const frente = [...resto].sort((a, b) => (LIB[b].r >= 1.05) - (LIB[a].r >= 1.05)).slice(0, 5), otras = resto.filter((x) => !frente.includes(x)).concat(frente), t = [];
    for (let i = 0, k = 0; i < 28; i++) t.push(i === CARTA_B ? 0 : i >= CARTA_A && i < CARTA_B ? frente[(i - CARTA_A) % frente.length] : otras[k++ % otras.length]);
    return t;
  })();
  const PANT = (existe(POR.pantalla).length ? existe(POR.pantalla) : [PRIN]).map((id) => BANCO[id].m);
  try { cam = new window.Camara($('#camara'), PANT, window.ESQUINAS); fotos3d = new window.Fotos3D(cam, TIRA, (i) => LIB[i].m); } catch (e) { cam = null; }
  if (!cam) document.body.classList.add('sin3d');

  // grano de película: una losa de ruido que se repite sobre los fondos
  (function () {
    const n = 220, c = document.createElement('canvas'); c.width = c.height = n;
    const x = c.getContext('2d'), im = x.createImageData(n, n);
    for (let i = 0; i < n * n; i++) { const g = (Math.random() + Math.random() + Math.random()) / 1.5 - 1; im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = g > 0 ? 255 : 0; im.data[i * 4 + 3] = Math.min(255, Math.abs(g) * 34); }
    x.putImageData(im, 0, 0); document.documentElement.style.setProperty('--grano', 'url(' + c.toDataURL() + ')');
  })();
  let peli = null;
  try { peli = new window.Pelicula($('#pelicula')); } catch (e) { peli = null; }

  // Guion de la cámara en la portada: gira armada, se encoge y se esconde detrás del anillo de fotos.
  // t, grados, x, y, z, tamaño. Con t = 0.06 ya se bajó una pantalla.
  const GUION = [
    [0.000, -29, 0.4, 0.2, 2, 0.95],
    [0.055, -86, 0.0, 0.3, 2, 0.93],
    [0.110, -140, 0.0, 0.1, 2, 0.63],
    [0.160, -182, 0.0, 0.0, 2, 0.42],
    [0.215, -200, 0.0, -17.0, -4, 0.40]
  ];
  function leer(t) {
    let i = 0;
    while (i < GUION.length - 2 && t > GUION[i + 1][0]) i++;
    const a = GUION[i], b = GUION[i + 1], k = tramo(t, a[0], b[0]), q = i === GUION.length - 2 ? k * k : i ? k : k * k * (2 - k);
    return { g: mix(a[1], b[1], k), x: mix(a[2], b[2], q), y: mix(a[3], b[3], q), z: mix(a[4], b[4], q), k: mix(a[5], b[5], suave(k)) };
  }

  /* ---------- Texto partido ---------- */
  const frase = $('.frase p');
  frase.innerHTML = frase.textContent.trim().split(' ').map((w) => '<b>' + w + '</b>').join(' ');
  const palabras = $$('b', frase);

  /* ---------- Medidas ---------- */
  const viaje = $('.viaje'), muro = $('.muro'), contacto = $('.contacto'), servicios = $('.servicios');
  const nombre = $$('.viaje .gigante span'), toca = $('.contacto .gigante span'), datos = $('.datos'), barra = $('.barra'), cierre = $('.cierre');
  function llenar(el, ancho) { // ajusta el tamaño para llenar el ancho de la pantalla
    el.style.fontSize = '100px';
    el.style.fontSize = (100 * ancho) / el.offsetWidth + 'px';
  }
  let caja = {};
  // capas con parallax: data-vel = velocidad respecto a la página, data-prof = cuánto responden al puntero
  const capas = $$('[data-vel]').map((e) => ({ e, v: +e.dataset.vel, p: +(e.dataset.prof || 0), g: +(e.dataset.giro || 0), y: 0, h: 0 }));
  function medir() {
    W = document.documentElement.clientWidth; H = innerHeight;
    [...nombre, toca, cierre].forEach((e) => llenar(e, W));
    if (W / H > 1.9) nombre.forEach((e) => { e.style.fontSize = Math.min(parseFloat(e.style.fontSize), H * 0.62) + 'px'; });
    // las palabras largas de los servicios se achican lo justo para no salirse
    $$('.fila .palabra').forEach((e) => { const st = e.style.fontStretch; e.style.fontSize = ''; e.style.fontStretch = '125%'; e.style.display = 'inline-block'; const r = e.getBoundingClientRect(), k = (W - 2 * r.left) / r.width; if (k < 1) e.style.fontSize = Math.floor(parseFloat(getComputedStyle(e).fontSize) * k) + 'px'; e.style.display = ''; e.style.fontStretch = st; });
    $('.sueltas').style.display = ''; // hay que verlas para medirlas; el recorrido las vuelve a ocultar
    $$('.sueltas span').forEach((e) => { e.style.marginLeft = ''; const s = e.offsetLeft + e.offsetWidth + 12 - W; if (s > 0) e.style.marginLeft = -s + 'px'; });
    const y = scrollY, top = (e) => e.getBoundingClientRect().top + y;
    caja = { v: top(viaje), vh: viaje.offsetHeight, m: top(muro), mh: muro.offsetHeight, c: top(contacto), ch: contacto.offsetHeight, s: top(servicios), sh: servicios.offsetHeight };
    // espacio libre entre el título y los datos de contacto: ahí tiene que caber la cámara en el teléfono
    // En el teléfono la barra del navegador aparece y desaparece: el lienzo mide la pantalla sin barra (caja.lz) y el contacto, la pantalla con barra (caja.esc).
    const eC = $('.contacto .escena'), eR = eC.getBoundingClientRect().top; caja.lz = $('#camara').clientHeight || H; caja.esc = eC.offsetHeight; caja.hueco = [toca.offsetTop + toca.offsetHeight, datos.getBoundingClientRect().top - eR];
    if (cam) cam.medir();
    if (peli) peli.medir();
    caja.f = top($('footer'));
    capas.forEach((c) => { c.y = top(c.e.parentElement) + c.e.offsetTop; c.h = c.e.offsetHeight; });
    armarMuro();
  }

  /* ---------- Muro infinito ---------- */
  const ventana = $('.ventana'), plano = $('.plano'), pista = $('.pista');
  if (matchMedia('(pointer: coarse)').matches) pista.textContent = 'Arrastra hacia los lados';
  let losas = [], PX = 1, PY = 1, foco = null;
  const pan = { x: 0, y: 0, vx: 0, vy: 0, on: false, id: null, mov: 0 };
  (function crear() {
    for (let k = 0; k < 2; k++) HUECOS.forEach((_, i) => {
      const f = REPARTO[k * HUECOS.length + i], alt = LIB[f].alt;
      const b = document.createElement('button');
      b.type = 'button'; b.setAttribute('aria-label', IDIOMA.T('Ampliar: {0}', alt)); if (k) b.tabIndex = -1;
      const im = new Image(); im.alt = alt; im.decoding = 'async'; im.draggable = false; im.src = LIB[f].m;
      b.append(im); plano.append(b); b.addEventListener('click', () => { if (pan.mov < 8) abrir(f); });
      losas.push({ b, im, i, k });
    });
  })();
  function empacar(col) {
    const oc = new Set(), pos = []; let alto = 0;
    HUECOS.forEach(([w, h]) => {
      for (let y = 0; ; y++) {
        let ok = -1;
        for (let x = 0; x <= col - w && ok < 0; x++) { let l = true; for (let i = 0; i < w && l; i++) for (let j = 0; j < h && l; j++) if (oc.has((x + i) + ',' + (y + j))) l = false; if (l) ok = x; }
        if (ok >= 0) { for (let i = 0; i < w; i++) for (let j = 0; j < h; j++) oc.add((ok + i) + ',' + (y + j)); pos.push([ok, y, w, h]); alto = Math.max(alto, y + h); break; }
      }
    });
    return { pos, alto };
  }
  const paq = empacar(4);
  function armarMuro() {
    const hueco = W < 760 ? 8 : Math.max(10, W * 0.012), cw = Math.max(W < 760 ? W * 0.46 : 240, W / 4.5, (H + 90) / 4.9), rh = cw * 0.245;
    PX = cw * 8; PY = rh * paq.alto;
    losas.forEach((l) => {
      const [x, y, w, h] = paq.pos[l.i];
      l.x = (x + l.k * 4) * cw; l.y = y * rh; l.w = w * cw - hueco; l.h = h * rh - hueco;
      l.b.style.width = l.w + 'px'; l.b.style.height = l.h + 'px';
      if (l.i === CENTRO && !l.k) foco = l;
    });
  }
  const mod = (a, n) => ((a % n) + n) % n;
  function pintarMuro(p, dt) {
    const quieto = calma.matches;
    if (!pan.on) {
      pan.x += pan.vx; pan.y += pan.vy; pan.vx *= 0.94; pan.vy *= 0.94;
      if (!quieto && p > 0.34) pan.x -= dt * 0.012;
    }
    const z = suave(tramo(p, 0.02, 0.34));
    const S = Math.max(W / foco.w, H / foco.h) * 1.004;
    const esc = mix(S, 1, z);
    plano.style.transform = 'scale(' + esc + ')';
    const cx = foco.x + foco.w / 2, cy = foco.y + foco.h / 2;
    const ox = pan.x - cx, oy = pan.y - cy - Math.max(0, p - 0.3) * H * 1.5;
    const mx = W / 2 + 40, my = H / 2 + 40;
    losas.forEach((l) => {
      const x = mod(l.x + ox + l.w + mx, PX) - l.w - mx, y = mod(l.y + oy + l.h + my, PY) - l.h - my;
      const ver = x < mx && y < my;
      l.b.style.visibility = ver ? '' : 'hidden';
      if (ver) {
        l.b.style.transform = 'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0)';
        const q = l === foco ? z : 1; // la foto se mueve un poco dentro de su marco
        l.im.style.transform = 'scale(' + (1 + 0.14 * q) + ') translate3d(' + (-(x + l.w / 2) / W * 5 * q).toFixed(2) + '%,' + (-(y + l.h / 2) / H * 5 * q).toFixed(2) + '%,0)';
      }
    });
    pista.classList.toggle('ver', p > 0.36 && p < 0.95 && pan.mov < 60);
  }
  ventana.addEventListener('pointerdown', (e) => { if (e.button) return; pan.on = true; pan.id = e.pointerId; pan.lx = e.clientX; pan.ly = e.clientY; pan.mov = 0; pan.vx = pan.vy = 0; });
  addEventListener('pointermove', (e) => {
    if (!pan.on || e.pointerId !== pan.id) return;
    const dx = e.clientX - pan.lx, dy = e.pointerType === 'touch' ? 0 : e.clientY - pan.ly;
    pan.lx = e.clientX; pan.ly = e.clientY; pan.x += dx; pan.y += dy; pan.vx = dx; pan.vy = dy; pan.mov += Math.abs(dx) + Math.abs(dy);
    if (pan.mov > 8) ventana.classList.add('agarrada');
  });
  const soltar = (e) => { if (e.pointerId === pan.id) { pan.on = false; ventana.classList.remove('agarrada'); } };
  addEventListener('pointerup', soltar); addEventListener('pointercancel', soltar);

  // tocar una foto del recorrido también la amplía
  viaje.addEventListener('click', (e) => { if (!fotos3d || e.target.closest('a,button')) return; const i = fotos3d.tocar(e.clientX, e.clientY); if (i >= 0) abrir(i); });
  viaje.addEventListener('pointermove', (e) => { if (fotos3d && e.pointerType === 'mouse') viaje.style.cursor = fotos3d.tocar(e.clientX, e.clientY) >= 0 ? 'zoom-in' : ''; });

  /* ---------- Foto ampliada ---------- */
  const dlg = $('.ampliada'), dimg = $('.ampliada img'); let cual = 0;
  const mostrar = (i) => { cual = mod(i, LIB.length); dimg.src = LIB[cual].g; dimg.alt = LIB[cual].alt; };
  function abrir(i) { mostrar(i); dlg.showModal(); }
  $('.cer').onclick = () => dlg.close();
  $('.ant').onclick = () => mostrar(cual - 1);
  $('.sig').onclick = () => mostrar(cual + 1);
  dlg.addEventListener('keydown', (e) => { if (e.key === 'ArrowLeft') mostrar(cual - 1); if (e.key === 'ArrowRight') mostrar(cual + 1); });

  /* ---------- Servicios ---------- */
  const filas = $$('.fila').map((e) => ({ e, w: $('.palabra', e), st: 0 }));
  const sigue = $('.sigue'), simg = $('.sigue img');
  $$('.fila').forEach((f) => {
    new Image().src = f.dataset.foto;
    f.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') { simg.src = f.dataset.foto; sigue.classList.add('ver'); } });
    f.addEventListener('pointerleave', () => sigue.classList.remove('ver'));
  });

  /* ---------- Enlaces internos ---------- */
  function destino(id) { const y = $(id).getBoundingClientRect().top + scrollY; return id === '#inicio' ? 0 : id === '#fotos' ? y + caja.mh * 0.3 : id === '#contacto' ? y + (caja.ch - H) * 0.96 : y; }
  // al llegar desde otra página con #contacto o #fotos se abre en el punto justo de la animación
  if (/^#(fotos|servicios|contacto)$/.test(location.hash)) addEventListener('load', () => setTimeout(() => scrollTo(0, destino(location.hash)), 60));
  $$('a[href^="#"]').forEach((a) => a.addEventListener('click', (e) => {
    const id = a.getAttribute('href'), d = $(id); if (!d) return;
    e.preventDefault(); irA(destino(id)); d.tabIndex = -1; d.focus({ preventScroll: true });
  }));
  let viajeA = null;
  function irA(y) {
    if (calma.matches) { scrollTo(0, y); return; }
    const a = scrollY, dur = clamp(Math.abs(y - a) / 5, 700, 2600), t0 = performance.now();
    viajeA = (t) => { const k = clamp((t - t0) / dur), q = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; scrollTo(0, mix(a, y, q)); if (k >= 1) viajeA = null; };
  }
  ['wheel', 'touchstart', 'keydown'].forEach((n) => addEventListener(n, () => { viajeA = null; }, { passive: true }));

  /* ---------- Disparador ---------- */
  const flash = $('.flash'); let tiro = -9999, nPant = 0;
  $('#disparar').addEventListener('click', () => {
    tiro = ahora; nPant++;
    if (cam) cam.pantalla(nPant);
    if (!calma.matches) flash.animate([{ opacity: 0 }, { opacity: 0.95, offset: 0.12 }, { opacity: 0 }], { duration: 520, easing: 'ease-out' });
  });

  /* ---------- Marco de enfoque que sigue al puntero ---------- */
  const enf = $('.enfoque'), E = { x: 0, y: 0, w: 46, h: 46 }; let blanco = null;
  const fino = matchMedia('(hover: hover) and (pointer: fine)').matches;
  addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    if (!raton.vivo) { raton.sx = e.clientX; raton.sy = e.clientY; E.x = e.clientX - 23; E.y = e.clientY - 23; }
    raton.vivo = true; raton.px = e.clientX; raton.py = e.clientY; raton.x = (e.clientX / W) * 2 - 1; raton.y = (e.clientY / H) * 2 - 1;
    blanco = e.target.closest ? e.target.closest('[data-af]') : null;
  });
  document.documentElement.addEventListener('pointerleave', () => { raton.vivo = false; });
  function enfocar() {
    if (!fino) return;
    enf.style.opacity = raton.vivo ? 1 : 0;
    let x = raton.px - 23, y = raton.py - 23, w = 46, h = 46;
    if (blanco && blanco.isConnected) { const r = blanco.getBoundingClientRect(); x = r.left - 10; y = r.top - 2; w = r.width + 20; h = r.height + 4; }
    const k = calma.matches ? 1 : 0.2;
    E.x = mix(E.x, x, k); E.y = mix(E.y, y, k); E.w = mix(E.w, w, k); E.h = mix(E.h, h, k);
    enf.style.transform = 'translate3d(' + E.x.toFixed(1) + 'px,' + E.y.toFixed(1) + 'px,0)'; enf.style.width = E.w.toFixed(1) + 'px'; enf.style.height = E.h.toFixed(1) + 'px';
  }

  /* ---------- Telón: el diafragma se abre ---------- */
  const telon = $('.telon'), tsvg = $('.telon svg'); let t0 = 0, listo = false;
  if (cam) cam.lista.then(() => { listo = true; });
  const N = 9;
  tsvg.innerHTML = Array.from({ length: N }, () => '<path/>').join('');
  const hojas = $$('path', tsvg);
  function abrirTelon(k) {
    const a = k * 150, giro = k * 0.9;
    hojas.forEach((h, i) => {
      const q = (i / N) * PI * 2 + giro, c = Math.cos(q), s = Math.sin(q);
      const P = (u, v) => (u * c - v * s).toFixed(1) + ' ' + (u * s + v * c).toFixed(1);
      h.setAttribute('d', 'M' + P(a, -400) + 'L' + P(a, 400) + 'L' + P(a + 420, 400) + 'L' + P(a + 420, -400) + 'Z');
      h.setAttribute('fill', i % 2 ? '#141517' : '#0d0e10');
    });
  }
  abrirTelon(0);
  if (getComputedStyle(telon).visibility === 'hidden') telon.classList.add('fuera'); // tardó tanto que ya se quitó solo

  /* ---------- Sección 1 ---------- */
  const delante = $('.delante'), pieFoto = $('.pie-foto');
  const todo = $('.todo'), revelada = $('.revelada'), entrada = $('.entrada'), baja = $('.baja');
  // palabra, x %, y %, velocidad
  const PAL = [['Retratos', 4, 22, .5], ['Bodas', 13, 30, .8], ['Quince años', 20, 17, .6], ['Cenas', 60, 12, .9], ['Estudio', 68, 21, .5], ['En tu casa', 78, 15, .8], ['Calle', 86, 27, .6], ['Vals', 5, 52, .9], ['Brindis', 14, 60, .6], ['Noche', 9, 70, .7], ['Velas', 24, 82, .9], ['Abrazo', 73, 44, .7], ['Luz de ventana', 82, 53, .9], ['Lluvia', 90, 66, .9], ['Última canción', 70, 88, .8]];
  const sueltas = $('.sueltas');
  sueltas.innerHTML = PAL.map(([w, x, y]) => '<span style="left:' + x + '%;top:' + y + '%">' + w + '</span>').join('');
  const sue = $$('span', sueltas);
  const angosta = () => clamp((1.45 - W / H) / 0.95);

  // mancha iridiscente que recorre las letras: sigue al puntero o se pasea sola
  function iluminar(e) {
    const b = e.getBoundingClientRect(), solo = !raton.vivo;
    const x = solo ? W * (0.5 + 0.42 * Math.sin(ahora / 2600)) : E.x + 23, y = solo ? b.top + b.height * (0.5 + 0.4 * Math.cos(ahora / 1900)) : E.y + 23;
    e.style.setProperty('--lx', (x - b.left).toFixed(0) + 'px'); e.style.setProperty('--ly', (y - b.top).toFixed(0) + 'px');
  }

  // del óvalo se pasa directo a la serpiente: ese tramo de la línea de tiempo se salta (dónde, cuánto)
  const SALTO = [0.4, 0.24], tiempo = (p) => { const t = p * (1 - SALTO[1]); return t > SALTO[0] ? t + SALTO[1] : t; };
  function pintarViaje(t, entradaK) {
    const s1 = suave(tramo(t, 0.0, 0.075)), estrecho = angosta();
    const nx = -raton.sx * W * 0.012, ny = -raton.sy * H * 0.014;
    nombre[0].style.transform = 'translate3d(calc(' + (-s1 * 118) + '% + ' + nx.toFixed(1) + 'px),calc(' + (1 - entradaK) * 40 + '% + ' + ny.toFixed(1) + 'px),0)';
    nombre[1].style.transform = 'translate3d(calc(' + s1 * 118 + '% + ' + (nx * 1.7).toFixed(1) + 'px),calc(' + (1 - entradaK) * -40 + '% + ' + (ny * 1.7).toFixed(1) + 'px),0)';
    if (s1 < 1) nombre.forEach((e) => iluminar(e));
    entrada.style.opacity = baja.style.opacity = 1 - tramo(t, 0.005, 0.03);

    todo.style.opacity = Math.min(tramo(t, 0.305, 0.325), 1 - tramo(t, 0.378, 0.395));
    todo.style.fontStretch = mix(62, 125, suave(tramo(t, 0.3, 0.36))) + '%';
    revelada.style.opacity = tramo(t, 0.988, 0.996);

    if (!cam) return;
    const o = leer(t), quieto = calma.matches ? 0 : 1, m = 1 - tramo(t, 0.95, 0.975);
    cam.mirar(raton.sx * 3.4 * m, -raton.sy * 2.0 * m);
    if (t < 0.215) {
      const libre = 1 - tramo(t, 0, 0.08);
      cam.estado({
        g: o.g + (1 - entradaK) * 9, x: o.x + raton.sx * 0.5, y: o.y - raton.sy * 0.3 + Math.sin(ahora / 1700) * 0.14 * libre * quieto, z: o.z, op: 1,
        k: o.k * mix(1, 0.56, estrecho) * mix(0.72, 1, entradaK), rz: Math.sin(ahora / 2400) * 0.008 * libre * quieto - tramo(t, 0.16, 0.215) * 0.25,
        ix: raton.sy * 0.07, iy: raton.sx * 0.12, lcd: tramo(t, 0.1, 0.12), lx: raton.sx * 0.6 + t * 6, ly: raton.sy * 0.6
      });
    } else cam.estado(null);

    // palabras sueltas alrededor de la espiral
    const kp = Math.min(tramo(t, 0.67, 0.715), 1 - tramo(t, 0.795, 0.82));
    sueltas.style.display = kp > 0 ? '' : 'none';
    if (kp > 0) sue.forEach((e, i) => { const v = PAL[i]; e.style.opacity = tramo(kp * 1.6, (i % 7) * 0.09, (i % 7) * 0.09 + 0.3); e.style.transform = 'translate3d(' + (-raton.sx * 46 * v[3]).toFixed(1) + 'px,' + ((0.755 - t) * H * v[3] * 9 - raton.sy * 26 * v[3]).toFixed(1) + 'px,0)'; });

    // cada foto se queda un momento al frente antes de volver a la pila
    const c = tramo(t, 0.865, 0.955) * (CARTA_B - CARTA_A), base = Math.floor(c), carta = CARTA_A + base + suave(tramo(c - base, 0.3, 1));
    const giro = (t > SALTO[0] ? t - SALTO[1] : t) * 9 + (calma.matches ? 0 : ahora / 26000);
    fotos3d.coreografia({
      sale: tramo(t, 0.04, 0.174), ov: tramo(t, 0.215, 0.3), es: tramo(t, 0.645, 0.715), pi: tramo(t, 0.8, 0.868),
      giro, flujo: (t - 0.7) * 150, carta: t > 0.955 ? CARTA_B : carta, llena: tramo(t, 0.96, 0.987)
    });
    const n = Math.round(carta), i = fotos3d.f[n].i, junto = 1 - clamp(Math.abs(carta - n) * 5);
    pieFoto.textContent = LIB[i].alt;
    pieFoto.style.opacity = Math.min(tramo(t, 0.868, 0.876), 1 - tramo(t, 0.957, 0.964), junto);
  }

  /* ---------- Contacto ---------- */
  function pintarContacto(p) {
    const e = suave(tramo(p, 0.0, 0.72)), estrecho = W <= 760 ? 1 : angosta(); // en el teléfono manda solo el hueco libre
    toca.style.transform = 'translate3d(calc(' + (1 - suave(tramo(p, 0.1, 0.6))) * 100 + '% + ' + (-raton.sx * W * 0.014).toFixed(1) + 'px),' + (-raton.sy * H * 0.016).toFixed(1) + 'px,0)';
    iluminar(toca);
    datos.style.opacity = tramo(p, 0.5, 0.62); datos.style.visibility = p > 0.5 ? '' : 'hidden';
    if (!cam) return;
    fotos3d.g.visible = false;
    // la cámara vuelve: sube girando desde abajo y termina de espaldas, con la pantalla encendida
    const clic = Math.max(0, 1 - Math.abs(ahora - tiro - 90) / 130), medio = fotos3d.medio, quieto = calma.matches ? 0 : 1;
    // en pantallas angostas la cámara se encoge y se centra en el hueco, para no tapar nunca el texto
    const u = 19.947 / caja.lz, [ha, hb] = caja.hueco, kAncho = 0.52 * clamp(medio / 14.5, 0.86, 1.12), kHueco = Math.max(0.16, (hb - ha - 38) * u / (17.14 * 0.7)), kAng = Math.min(kAncho, kHueco), yAng = (caja.lz / 2 - (ha + hb) / 2) * u + 17.14 * kAng * 0.15;
    const kf = mix(0.80 * clamp(medio / 14.5, 0.86, 1.12), kAng, estrecho), s = sale(tramo(p, 0.02, 0.7));
    cam.mirar(raton.sx * 2.2, -raton.sy * 1.4);
    cam.estado({
      g: mix(-32, -155, e), x: mix(0, mix(medio * 0.33, 0.2, estrecho), e) + raton.sx * 0.5, y: mix(-17, mix(-1.0, yAng, estrecho), s) - raton.sy * 0.3 + Math.sin(ahora / 1700) * 0.12 * quieto, z: 0,
      k: mix(1.25, 1, e) * kf * (1 - clic * 0.015), rz: mix(0.22, 0, e) - clic * 0.008, ix: raton.sy * 0.07, iy: raton.sx * 0.12, op: 1, lcd: tramo(e, 0.7, 0.95), lx: raton.sx * 0.6 + p * 1.5, ly: raton.sy * 0.6
    });
  }

  /* ---------- Ciclo ---------- */
  const raiz = document.documentElement.style;
  const lienzo = $('#camara'); let lento = 16, nivel = 0, ultimo = 0, suavY = scrollY;
  function ciclo(t) {
    const dt = Math.min(50, t - ultimo); ultimo = t; ahora = t;
    if (viajeA) viajeA(t);
    const y = scrollY, q = calma.matches ? 1 : 1 - Math.pow(0.0008, dt / 1000);
    suavY = Math.abs(y - suavY) < 0.3 ? y : mix(suavY, y, q);
    if (y >= caja.m && suavY < caja.m) suavY = caja.m; // relevo exacto entre el sensor y el muro
    raton.sx = mix(raton.sx > 1 || raton.sx < -1 ? 0 : raton.sx, raton.x, 0.06); raton.sy = mix(raton.sy > 1 || raton.sy < -1 ? 0 : raton.sy, raton.y, 0.06);

    let entradaK = 1;
    if (calma.matches) telon.classList.add('fuera'); // sin animación: la portada aparece ya armada
    if (!telon.classList.contains('fuera')) {
      if (!t0 && (!cam || listo || t > 6000)) { t0 = t; telon.style.animation = 'none'; }
      if (!t0) entradaK = 0; else {
      const k = tramo(t, t0 + 250, t0 + 1700); abrirTelon(suave(k)); entradaK = sale(tramo(t, t0 + 350, t0 + 2300)); }
      if (t0 && t > t0 + 1700) telon.style.visibility = 'hidden';
      if (entradaK >= 1) telon.classList.add('fuera');
    }

    const tv = tiempo(clamp((suavY - caja.v) / (caja.vh - H)));
    const enMuro = y >= caja.m - 0.5; ventana.style.visibility = enMuro ? '' : 'hidden';
    barra.classList.toggle('placa', (enMuro && y < caja.m + caja.mh - 40) || (!enMuro && tv > 0.4));
    barra.classList.toggle('sube', y > caja.c + caja.ch - H + 24);
    const enViaje = !enMuro; delante.style.visibility = revelada.style.visibility = enViaje ? '' : 'hidden';
    const enCont = y + H > caja.c && y < caja.c + caja.ch;
    if (enViaje) pintarViaje(tv, entradaK);
    else if (enCont) pintarContacto(clamp((suavY - caja.c + H * 0.3) / (caja.ch - H * 0.7)));
    lienzo.style.visibility = enViaje || enCont ? '' : 'hidden';
    // la cámara se va con la página al terminar la sección de contacto
    lienzo.style.transform = enCont && !enViaje ? 'translate3d(0,' + Math.min(0, caja.c + caja.ch - caja.esc - y) + 'px,0)' : '';

    if (y > caja.m - H * 2 && y < caja.m + caja.mh) pintarMuro(clamp((suavY - caja.m) / (caja.mh - H)), dt);

    const fr = frase.getBoundingClientRect();
    if (fr.top < H && fr.bottom > 0) { const k = clamp((H * 0.86 - fr.top) / (fr.height + H * 0.34)); palabras.forEach((w, i) => { w.style.opacity = mix(0.1, 1, tramo(k * (palabras.length + 3), i, i + 3)); }); }

    if (y + H > caja.s && y < caja.s + caja.sh) {
      filas.forEach((f) => { const r = f.e.getBoundingClientRect(), k = calma.matches ? 1 : suave(tramo(H - r.top, H * 0.02, H * 0.72)), st = Math.round(mix(62, 125, k) * 2) / 2; if (st !== f.st) { f.st = st; f.w.style.fontStretch = st + '%'; } });
      const sw = sigue.offsetWidth; sigue.style.transform = 'translate3d(' + clamp(E.x + 60, 0, W - sw) + 'px,' + (E.y - sigue.offsetHeight / 2) + 'px,0) rotate(' + clamp((raton.px - E.x - 23) * 0.06, -9, 9) + 'deg)';
    } else sigue.classList.remove('ver');

    // parallax del resto de la página
    capas.forEach((c) => {
      const d = c.y + c.h / 2 - (suavY + H / 2); if (Math.abs(d) > H * 1.6) return;
      const q = calma.matches ? 0 : 1;
      c.e.style.transform = 'translate3d(' + (-raton.sx * c.p * q).toFixed(1) + 'px,' + (d * c.v * q - raton.sy * c.p * 0.7 * q).toFixed(1) + 'px,0) rotate(' + (d / H * c.g * q).toFixed(2) + 'deg)';
    });
    raiz.setProperty('--foil', (50 + raton.sx * 40 + y / H * 24).toFixed(1) + '%');

    enfocar();
    if (peli && (!enMuro || y > caja.m + caja.mh - H)) {
      const pie = 1 - (caja.f - y) / H; // altura del pie, en pantallas
      peli.dibujar({ mx: raton.sx, my: raton.sy, t: calma.matches ? 4 : t / 1000, s: suavY / H * 0.35, f: enViaje ? mix(1, 0.55, tramo(tv, 0.05, 0.2)) : 0.9, pie: pie > -0.1 ? pie : -1, foco: raton.vivo ? 1 : 0 });
    }
    if (cam && (enViaje || enCont)) {
      cam.dibujar();
      // si el equipo no alcanza, baja la resolución antes que la fluidez
      if (!document.hidden && t > 5000) { lento = lento * 0.96 + dt * 0.04; if (lento > 30 && nivel < 2) { nivel++; lento = 16; cam.calidad(nivel); if (peli) { peli.escala = 0.42 / (nivel + 1); peli.medir(); } } }
    }
    requestAnimationFrame(ciclo);
  }

  let ancho = innerWidth;
  addEventListener('resize', () => { if (innerWidth !== ancho || innerWidth > 760) { ancho = innerWidth; medir(); } });
  medir();
  (document.fonts ? document.fonts.load('640 100px Archivo') : Promise.resolve()).finally(() => { medir(); suavY = scrollY; requestAnimationFrame(ciclo); });
  addEventListener('load', medir);

  /* Si el teléfono libera la memoria gráfica, los lienzos quedarían en negro: se ocultan y la página se recarga donde estaba. */
  let perdido = false;
  const repone = () => { if (!perdido || document.hidden) return; let antes = 0; try { antes = +sessionStorage.getItem('repuesto') || 0; sessionStorage.setItem('repuesto', Date.now()); } catch (e) { return; } if (Date.now() - antes > 60000) location.reload(); };
  $$('canvas').forEach((c) => c.addEventListener('webglcontextlost', (e) => { e.preventDefault(); c.style.opacity = 0; perdido = true; setTimeout(repone, 400); }));
  document.addEventListener('visibilitychange', repone);
})();
