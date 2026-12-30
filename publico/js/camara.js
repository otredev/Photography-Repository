/* camara.js
   Escena 3D del sitio. La cámara de fotos es un giro prerenderizado con trazado de rayos:
   181 cuadros (img/vuelta/000.webp ... 180.webp), uno por grado, de -20 a -200.
   Siempre se muestra un solo cuadro completo; nunca se mezclan dos.
   Se dibuja sobre un plano dentro de la escena, así las fotos pasan por delante y por detrás.
   Dos posiciones de reposo tienen versión en alta: la portada (9) y el contacto (135). */
(function () {
  'use strict';
  const T = window.THREE;
  if (!T) return;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const TOTAL = 181, ANCHO = 25.2, PROP = 1200 / 816, ALTAS = [9, 135], M = 10;
  const BASE = 6; // uno de cada seis cuadros queda siempre listo en memoria
  const VERT = 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }';

  class Camara {
    constructor(canvas, fotos, esquinas) {
      this.canvas = canvas; this.fotos = fotos || []; this.esq = esquinas || {};
      const r = (this.r = new T.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' }));
      r.setClearColor(0, 0);
      this.escena = new T.Scene();
      this.ojo = new T.PerspectiveCamera(28, 1, 0.05, 400);
      this.ojo.position.z = 40;
      this.cuadros = new Array(TOTAL).fill(null);
      this.archivos = new Array(TOTAL).fill(null); this.pidiendo = {}; this.act = -1; this.nit = 0; this.dir = 1;
      this.cupo = window.innerWidth < 760 ? 22 : 36;

      const vacia = () => { const t = new T.Texture(); t.minFilter = T.LinearMipmapLinearFilter; t.anisotropy = 4; t.flipY = false; return t; }; // con mipmaps no centellea al encogerse
      this.ta = vacia();
      this.th = ALTAS.map(() => { const t = new T.Texture(); t.anisotropy = 4; return t; });
      this.mat = new T.ShaderMaterial({
        transparent: true, depthWrite: false, vertexShader: VERT,
        uniforms: { a: { value: this.ta }, h: { value: this.th[0] }, kh: { value: 0 }, luz: { value: new T.Vector2() }, op: { value: 1 } },
        // el brillo iridiscente solo aparece donde la cámara ya refleja luz (cristal, cantos, metal)
        fragmentShader: 'varying vec2 u; uniform sampler2D a, h; uniform float kh, op; uniform vec2 luz;' +
          'vec4 pre(vec4 c){ return vec4(c.rgb * c.a, c.a); }' +
          'void main(){ vec4 c = pre(texture2D(a, u)); c = mix(c, pre(texture2D(h, u)), kh);' +
          ' if (c.a < .004) discard; vec3 col = c.rgb / c.a; float l = dot(col, vec3(.3, .6, .1));' +
          ' float d = dot(u - .5, vec2(.8, .6)) * 2.2 + dot(luz, vec2(.7, -.5));' +
          ' vec3 ir = .5 + .5 * cos(6.2831 * (d * vec3(1., 1.18, 1.42) + vec3(0., .33, .62)));' +
          ' col += (ir - .35) * smoothstep(.28, .8, l) * .12 * (1. - smoothstep(.75, 1., l));' +
          ' gl_FragColor = vec4(col, c.a * op); }'
      });
      this.plano = new T.Mesh(new T.PlaneGeometry(1, 1), this.mat);
      this.plano.renderOrder = 5;
      this.cuerpo = new T.Group(); this.cuerpo.add(this.plano); this.escena.add(this.cuerpo);

      // foto encendida en la pantalla trasera; una malla que sigue sus cuatro esquinas
      this.lg = new T.PlaneGeometry(1, 1, M, M);
      this.lm = new T.ShaderMaterial({
        transparent: true, side: T.DoubleSide, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcColorFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor, vertexShader: VERT,
        uniforms: { t: { value: null }, rec: { value: new T.Vector4(1, 1, 0, 0) }, on: { value: 0 } },
        fragmentShader: 'varying vec2 u; uniform sampler2D t; uniform vec4 rec; uniform float on; void main(){ vec3 c = texture2D(t, u * rec.xy + rec.zw).rgb; vec2 e = smoothstep(vec2(0.), vec2(.008), u) * smoothstep(vec2(0.), vec2(.008), 1. - u); gl_FragColor = vec4(c * on * e.x * e.y, 1.); }'
      });
      this.lcd = new T.Mesh(this.lg, this.lm); this.lcd.renderOrder = 6; this.lcd.frustumCulled = false; this.lcd.visible = false;
      this.cuerpo.add(this.lcd);
      this.cargar(); this.pantalla(0); this.medir();
    }

    /* ---------- Carga ----------
       Primero la portada, luego de grueso a fino. Los archivos quedan comprimidos en memoria y solo
       se mantienen decodificados los cuadros base y los cercanos al que se ve. */
    cargar() {
      const ruta = (i) => 'img/vuelta/' + String(i).padStart(3, '0') + '.webp';
      const bajar = (src) => fetch(src).then((r) => { if (!r.ok) throw new Error(src); return r.blob(); });
      const alta = (j) => bajar('img/vuelta/alta-' + ALTAS[j] + '.webp').then((b) => this.abrir(b)).then((m) => { const t = this.th[j]; t.flipY = false; t.image = m; t.needsUpdate = true; this.r.initTexture(t); t.lista = true; }).catch(() => {});
      this.lista = new Promise((r) => { this._ya = r; });
      const orden = [9]; [24, 12, 6, 3, 1].forEach((p) => { for (let i = 0; i < TOTAL; i += p) if (!orden.includes(i)) orden.push(i); });
      let n = 0;
      const sig = () => {
        if (n >= orden.length) return;
        const i = orden[n++];
        bajar(ruta(i)).then((b) => { this.archivos[i] = b; return i % BASE === 0 || i === 9 ? this.decodificar(i) : null; })
          .then(() => { if (i === 9) { this._ya(); alta(0); setTimeout(() => alta(1), 3000); } }).catch(() => { if (i === 9) this._ya(); }).then(sig);
      };
      for (let c = 0; c < 6; c++) sig();
    }
    abrir(b) { return createImageBitmap(b, { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); }
    decodificar(i) {
      if (this.cuadros[i] || !this.archivos[i]) return Promise.resolve();
      if (this.pidiendo[i]) return this.pidiendo[i];
      return (this.pidiendo[i] = this.abrir(this.archivos[i]).then((m) => { this.cuadros[i] = m; this.sucio = true; }).catch(() => {}).then(() => { delete this.pidiendo[i]; }));
    }
    // Prepara los cuadros hacia donde va el giro y suelta los lejanos.
    preparar(i) {
      const ade = Math.round(this.cupo * 0.6), atr = this.cupo - ade;
      let vivos = Object.keys(this.pidiendo).length;
      for (let d = 0; d <= ade && vivos < 6; d++) [i + d * this.dir, i - d * this.dir].forEach((j, l) => { if (j >= 0 && j < TOTAL && (!l || d <= atr) && !this.cuadros[j] && this.archivos[j] && !this.pidiendo[j]) { vivos++; this.decodificar(j); } });
      for (let j = 0; j < TOTAL; j++) if (this.cuadros[j] && j % BASE && j !== 9 && j !== this.act && Math.abs(j - i) > ade + 4) { if (this.cuadros[j].close) this.cuadros[j].close(); this.cuadros[j] = null; }
    }
    cerca(i) { for (let d = 0; d < TOTAL; d++) { if (this.cuadros[i - d * this.dir]) return i - d * this.dir; if (this.cuadros[i + d * this.dir]) return i + d * this.dir; } return -1; }

    pantalla(i) {
      const src = this.fotos[i % this.fotos.length]; if (!src) return;
      new T.TextureLoader().load(src, (t) => {
        const ai = t.image.width / t.image.height, ap = 1.5, r = this.lm.uniforms.rec.value;
        if (ai > ap) r.set(ap / ai, 1, (1 - ap / ai) / 2, 0); else r.set(1, ai / ap, 0, (1 - ai / ap) * 0.6);
        this.lm.uniforms.t.value = t; this.sucio = true;
      });
    }

    medir() {
      const w = window.innerWidth, h = this.canvas.clientHeight || window.innerHeight;
      this.w = w; this.h = h;
      this.r.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.tope || 2));
      this.r.setSize(w, h, false);
      this.ojo.aspect = w / h; this.ojo.updateProjectionMatrix();
      this.sucio = true;
    }
    calidad(n) { this.tope = n > 1 ? 1 : 1.25; /* nunca por debajo de la resolución normal, para no degradar las fotos */ this.medir(); }

    // Parallax: el ojo se desplaza y sigue mirando al centro, así lo cercano se mueve más que lo lejano.
    mirar(x, y) { this.ojo.position.set(x, y, 40); this.ojo.lookAt(0, 0, 0); this.ojo.updateMatrixWorld(true); this.sucio = true; }

    /* e: { g (grados), x, y, z, k (tamaño), rz, ix, iy (inclinación), op, lcd (0-1), lx, ly (luz) } */
    estado(e) {
      const c = this.cuerpo; c.visible = !!e && e.op > 0.001;
      if (!c.visible) return;
      const f = clamp(-20 - e.g, 0, TOTAL - 1), u = this.mat.uniforms;
      // histéresis: no salta entre dos cuadros cuando el giro casi se detiene
      let q = Math.round(f); if (this.pide !== undefined && Math.abs(f - this.pide) < 0.62) q = this.pide;
      if (this.pide !== undefined && q !== this.pide) this.dir = q > this.pide ? 1 : -1;
      this.pide = q; this.preparar(q);
      const i = this.cerca(q);
      if (i < 0) { c.visible = false; return; }
      if (i !== this.act) { this.act = i; this.ta.image = this.cuadros[i]; this.ta.needsUpdate = true; this.nit = 0; }
      // en reposo aparece poco a poco la versión en alta de ese mismo cuadro
      const j = ALTAS.indexOf(i);
      if (j >= 0 && this.th[j].lista) { u.h.value = this.th[j]; this.nit = Math.min(1, this.nit + 0.06); } else this.nit = 0;
      const kh = this.nit * this.nit * (3 - 2 * this.nit);
      u.kh.value = kh; u.op.value = e.op; u.luz.value.set(e.lx || 0, e.ly || 0);
      this.plano.scale.set(ANCHO, ANCHO / PROP, 1);
      c.position.set(e.x, e.y, e.z || 0); c.scale.setScalar(e.k); c.rotation.set(e.ix || 0, e.iy || 0, e.rz || 0);
      const A = this.esq[i];
      this.lcd.visible = !!(e.lcd > 0.01 && A && i > 96 && this.lm.uniforms.t.value);
      if (this.lcd.visible) { this.lm.uniforms.on.value = e.lcd * e.op; this.esquinas(A); }
      this.sucio = true;
    }

    // Homografía del cuadrado unidad a las cuatro esquinas de la pantalla.
    esquinas(q) {
      const X = (i) => (q[i * 2] - 0.5) * ANCHO, Y = (i) => (0.5 - q[i * 2 + 1]) * (ANCHO / PROP);
      const x = [0, 1, 2, 3].map(X), y = [0, 1, 2, 3].map(Y);
      const dx1 = x[1] - x[2], dx2 = x[3] - x[2], sx = x[0] - x[1] + x[2] - x[3], dy1 = y[1] - y[2], dy2 = y[3] - y[2], sy = y[0] - y[1] + y[2] - y[3];
      const D = dx1 * dy2 - dx2 * dy1; if (D < 0) { /* de espaldas al ojo */ this.lcd.visible = false; return; }
      const g = (sx * dy2 - dx2 * sy) / D, h = (dx1 * sy - sx * dy1) / D;
      const a = x[1] - x[0] + g * x[1], b = x[3] - x[0] + h * x[3], d = y[1] - y[0] + g * y[1], e = y[3] - y[0] + h * y[3];
      const p = this.lg.attributes.position;
      for (let j = 0, n = 0; j <= M; j++) for (let i = 0; i <= M; i++, n++) { const s = i / M, t = j / M, w = g * s + h * t + 1; p.setXYZ(n, (a * s + b * t + x[0]) / w, (d * s + e * t + y[0]) / w, 0.01); }
      p.needsUpdate = true;
    }

    dibujar() { if (!this.sucio) return; this.sucio = false; this.r.render(this.escena, this.ojo); }
  }
  window.Camara = Camara;
})();
