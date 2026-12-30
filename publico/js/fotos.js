/* fotos.js
   Las fotos viven en la misma escena 3D que la cámara, así pasan por delante y por detrás de ella.
   Cinco formaciones: detrás de la cámara, anillo, óvalo, espiral y pilas.
   coreografia(p) recibe el avance de cada paso y mezcla una formación con la siguiente. */
(function () {
  'use strict';
  const T = window.THREE;
  if (!T) return;
  const PI = Math.PI, clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t;
  const suave = (t) => t * t * (3 - 2 * t);
  const DIST = 40;                                   // distancia del ojo al plano de las fotos
  const ALTO = 2 * Math.tan((14 * PI) / 180) * DIST; // alto visible en ese plano
  const qz = new T.Quaternion(), eu = new T.Euler();

  class Fotos {
    constructor(cam, lista, url) {
      this.cam = cam;
      this.g = new T.Group();
      cam.escena.add(this.g);
      const plano = new T.PlaneGeometry(1, 1), carga = new T.TextureLoader(), base = {};
      this.N = lista.length;
      this.f = lista.map((i, n) => {
        const mat = new T.MeshBasicMaterial({ color: 0xd9d9d7, toneMapped: false, side: T.DoubleSide });
        const m = new T.Mesh(plano, mat);
        m.userData.i = i; m.visible = false;
        this.g.add(m);
        const o = { m, mat, n, i, ai: 1, ap: 0 };
        const poner = (t) => { o.t = t.clone(); o.t.needsUpdate = true; o.ai = t.image.width / t.image.height; o.ap = 0; mat.map = o.t; mat.color.set(0xffffff); mat.needsUpdate = true; cam.sucio = true; };
        if (!base[i]) base[i] = new Promise((ok) => carga.load(url(i), (t) => { t.colorSpace = T.SRGBColorSpace; t.anisotropy = 16; ok(t); }));
        base[i].then(poner);
        return o;
      });
      this.rayo = new T.Raycaster();
      this.a = this.nueva(); this.b = this.nueva();
    }
    nueva() { return { p: new T.Vector3(), q: new T.Quaternion(), w: 1, h: 1 }; }

    // recorte tipo "cover" según la proporción de la hoja
    recorte(o, ap) {
      if (!o.t || Math.abs(o.ap - ap) < 0.002) return;
      o.ap = ap;
      if (o.ai > ap) { o.t.repeat.set(ap / o.ai, 1); o.t.offset.set((1 - ap / o.ai) / 2, 0); }
      else { o.t.repeat.set(1, o.ai / ap); o.t.offset.set(0, (1 - o.ai / ap) / 2); }
    }

    get medio() { return (ALTO * this.cam.w) / this.cam.h / 2; } // medio ancho visible

    /* ---------- Formaciones ---------- */
    centro(s, n) { s.p.set(0, 0, -1); s.q.setFromEuler(eu.set(0, 0, (n / this.N) * PI * 2 - PI)); s.w = s.h = 0.001; }

    anillo(s, n, giro) {
      const R = Math.min(ALTO * 0.425, this.medio * 0.86), a = (n / this.N) * PI * 2 + giro, u = (2 * PI * R) / this.N;
      s.p.set(Math.cos(a) * R, Math.sin(a) * R, 0);
      s.q.setFromEuler(eu.set(0, 0, a - PI / 2));
      s.w = u * 0.9; s.h = u * 1.16;
    }

    ovalo(s, n, giro) {
      const R = Math.min(12.5, this.medio * 1.12), a = (n / this.N) * PI * 2 + giro, k = R / 12.5;
      const x = Math.cos(a), z = Math.sin(a);
      const e = Math.max(k, 0.62);
      s.p.set(x * R, -z * 5.4 * e + 0.5, z * 11 * e - 2);
      s.q.setFromEuler(eu.set(0, -x * 0.5, -x * 0.13 * (z > 0 ? -1 : 1)));
      s.w = 2.75 * e; s.h = 3.5 * e;
    }

    // cascada que serpentea desde el fondo hasta quedar muy cerca del ojo
    espiral(s, n, flujo) {
      const q = (((n + flujo) / this.N) % 1 + 1) % 1, m = this.medio, e = clamp(m / 13, 0.62, 1.1);
      const z = mix(-46, 13, Math.pow(q, 0.8)), v = (DIST - z) / DIST; // v compensa la perspectiva
      s.p.set((Math.sin(q * PI * 3.1 + 0.5) * 0.5 + (q - 0.5) * 0.35) * m * mix(0.9, 1, q) * v, (mix(ALTO * 0.4, -ALTO * 0.3, q) - Math.pow(clamp((q - 0.86) / 0.14), 2) * ALTO) * v, z); // al final sale por abajo
      s.q.identity();
      const borde = Math.min(1, q * 14);
      s.h = 6.4 * e * borde; s.w = 4.9 * e * borde;
    }

    pilas(s, n, c) {
      const m = this.medio, e = clamp(m / 13, 0.5, 1.15), u = n - c, au = Math.abs(u);
      const w = 6.6 * e, h = 4.4 * e, paso = 0.62 * e;
      eu.set(0.46, -0.82, 0, 'YXZ'); qz.setFromEuler(eu); eu.order = 'XYZ';
      const N = this._n || (this._n = new T.Vector3()); N.set(0, 0, 1).applyQuaternion(qz);
      const j = Math.max(0, au - 1);
      if (u >= 0) s.p.set(m * 0.52, 4.7, -2).addScaledVector(N, -j * paso);
      else s.p.set(-m * 0.5, -5.2, -4).addScaledVector(N, j * paso);
      s.q.copy(qz); s.w = w; s.h = h;
      if (au < 1) { // la que sale al frente: se separa, gira hacia el ojo y crece
        const k = suave(clamp((1 - au) * 1.55));
        const gw = Math.min(m * 1.34, 14.4), gh = gw / 1.5;
        this._f = this._f || new T.Vector3();
        s.p.lerp(this._f.set(0, 0.6, 9), k);
        eu.set(0, 0, 0); s.q.slerp(this._q || (this._q = new T.Quaternion()), k);
        s.w = mix(w, gw * 0.9, k); s.h = mix(h, gh * 0.9, k);
      }
    }

    /* e: { sale, ov, la, es, pi (0-1 cada paso), giro, flujo (avance de la espiral), carta (cuál está al frente), llena (0-1, la foto llena la pantalla) } */
    coreografia(e) {
      const N = this.N, A = this.a, B = this.b;
      this.g.visible = e.sale > 0;
      if (!this.g.visible) return;
      const pasos = [['sale', 'centro', 'anillo'], ['ov', 'anillo', 'ovalo'], ['es', 'ovalo', 'espiral'], ['pi', 'espiral', 'pilas']];
      let act = 0;
      pasos.forEach((p, i) => { if (e[p[0]] > 0) act = i; });
      const [cl, de, a] = pasos[act], arg = (f) => (f === 'pilas' ? e.carta : f === 'espiral' ? e.flujo : e.giro);
      this.f.forEach((o, n) => {
        const demora = cl === 'pi' ? Math.abs(n - e.carta) / N : ((n * 7) % N) / N;
        const dur = cl === 'sale' ? 0.55 : cl === 'ov' ? 0.92 : 0.72, k = suave(clamp((e[cl] - demora * (1 - dur)) / dur));
        this[de](A, n, arg(de)); this[a](B, n, arg(a));
        const m = o.m;
        m.position.lerpVectors(A.p, B.p, k);
        if (k > 0 && k < 1 && (cl === 'es' || cl === 'pi')) m.position.z += Math.sin(k * PI) * (n % 3) * 1.4;
        m.quaternion.slerpQuaternions(A.q, B.q, k);
        let w = mix(A.w, B.w, k), h = mix(A.h, B.h, k);
        if (e.llena && Math.abs(n - e.carta) < 0.01) { // cubre toda la pantalla
          const z = 10, vh = (ALTO * (DIST - z)) / DIST * 1.01, vw = (vh * this.cam.w) / this.cam.h;
          const q = suave(e.llena);
          m.position.lerp(this._f.set(0, 0, z), q); w = mix(w, vw, q); h = mix(h, vh, q);
        }
        m.scale.set(w, h, 1);
        m.visible = w > 0.02;
        this.recorte(o, w / h);
      });
    }

    // foto bajo el puntero (coordenadas de pantalla) o -1
    tocar(x, y) {
      const c = this.cam, v = new T.Vector2((x / c.w) * 2 - 1, -(y / c.h) * 2 + 1);
      if (!this.g.visible) return -1;
      this.rayo.setFromCamera(v, c.ojo);
      const r = this.rayo.intersectObjects(this.g.children.filter((m) => m.visible), false)[0];
      return r ? r.object.userData.i : -1;
    }
  }
  window.Fotos3D = Fotos;
})();
