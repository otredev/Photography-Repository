/* pelicula.js
   Película iridiscente detrás de toda la página, como el revestimiento de un lente.
   El color sale de una lámina holográfica en diagonal que fluye despacio y responde al puntero. */
(function () {
  'use strict';
  class Pelicula {
    constructor(c) {
      const g = (this.g = c.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'low-power' }));
      if (!g) throw new Error('sin webgl');
      this.c = c;
      const fs = `precision highp float; uniform vec2 r, m; uniform float t, s, f, pie, foco;
        float h(vec2 p){ p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
        float n(vec2 p){ vec2 i = floor(p), q = fract(p); q = q*q*q*(q*(q*6.-15.)+10.); return mix(mix(h(i), h(i+vec2(1,0)), q.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), q.x), q.y); }
        // lámina holográfica: manchas suaves en diagonal, con vetas finas de tela metalizada
        vec3 lamina(vec2 p, float t, vec2 m){
          float c = cos(.95), s = sin(.95); vec2 q = mat2(c, -s, s, c) * (p + m * .10);
          q += .22 * vec2(n(q * 1.7 + t * .06), n(q * 1.7 + 9. - t * .05));
          vec2 d = vec2(q.x * .95, q.y * 1.5);                         // estirado a lo largo de la diagonal
          float veta = (n(vec2(q.x * 9., q.y * 46.)) - .5) * .11 + (n(vec2(q.x * 22., q.y * 120.)) - .5) * .07;
          #define F(o, e, v) smoothstep(.34, .78, n(d * e + o + vec2(t * v, -t * v * .7) + m * .35) + veta)
          vec3 k = mix(vec3(.71,.70,.96), vec3(.57,.77,.97), F(3.1, 1.25, .05));
          k = mix(k, vec3(.60,.88,.83), F(17.4, 1.10, -.04) * .85);
          k = mix(k, vec3(.27,.88,.95), F(41.7, 1.45, .06) * .85);
          k = mix(k, vec3(.72,.60,.98), F(63.2, 1.70, -.05) * .72);
          k = mix(k, vec3(.98,.69,.80), F(88.9, 1.75, .04) * .74);
          k = mix(k, vec3(.99,.80,.68), F(120.3, 2.1, -.06) * .62);
          k = mix(k, vec3(.90,.97,.76), F(151.6, 1.7, .05) * .42);
          float luzB = F(203.8, 1.3, .04) * F(231.1, 2.0, -.03);
          return mix(k, vec3(1., .985, .97), luzB * .55) + veta * .10;
        }
        void main(){
          vec2 u = gl_FragCoord.xy / r, p = (gl_FragCoord.xy - .5 * r) / r.y; float asp = r.x / r.y;
          vec3 ir = lamina(p + vec2(0., s * .55), t, m);
          vec3 papel = vec3(.953, .953, .949);
          // en la página: nacarado, más fuerte cerca del puntero y en las orillas
          float orilla = smoothstep(.12, 1.0, length(p / vec2(asp, 1.) * vec2(1.7, 1.7)));
          float cerca = exp(-dot(p - m * vec2(asp, 1.) * .5, p - m * vec2(asp, 1.) * .5) * 5.) * foco;
          float k = f * clamp(orilla * .75 + cerca * .85, 0., 1.);
          vec3 suave = mix(papel, ir * .8 + .2, k * .74);
          // en el pie: saturado
          vec3 vivo = ir;
          float corte = pie + (n(vec2(p.x * 2.2 + t * .1, t * .15)) - .5) * .05;
          float z = smoothstep(corte + .004, corte - .004, u.y);
          vec3 col = mix(suave, vivo, z); col += (h(gl_FragCoord.xy) - .5) * .012;
          gl_FragColor = vec4(col, 1.);
        }`;
      const sh = (tipo, src) => { const s = g.createShader(tipo); g.shaderSource(s, src); g.compileShader(s); if (!g.getShaderParameter(s, g.COMPILE_STATUS)) throw new Error(g.getShaderInfoLog(s)); return s; };
      const p = g.createProgram(); g.attachShader(p, sh(g.VERTEX_SHADER, 'attribute vec2 a; void main(){ gl_Position = vec4(a, 0., 1.); }')); g.attachShader(p, sh(g.FRAGMENT_SHADER, fs)); g.linkProgram(p); g.useProgram(p);
      g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW); g.enableVertexAttribArray(0); g.bindAttribLocation(p, 0, 'a');
      const l = g.getAttribLocation(p, 'a'); g.enableVertexAttribArray(l); g.vertexAttribPointer(l, 2, g.FLOAT, false, 0, 0);
      this.u = {}; ['r', 'm', 't', 's', 'f', 'pie', 'foco'].forEach((n) => { this.u[n] = g.getUniformLocation(p, n); });
      this.escala = 0.42;
    }
    medir() { this.c.width = Math.max(2, Math.round(innerWidth * this.escala)); this.c.height = Math.max(2, Math.round(this.c.clientHeight * this.escala)); this.g.viewport(0, 0, this.c.width, this.c.height); }
    dibujar(o) { const g = this.g, u = this.u; g.uniform2f(u.r, this.c.width, this.c.height); g.uniform2f(u.m, o.mx, -o.my); g.uniform1f(u.t, o.t); g.uniform1f(u.s, o.s); g.uniform1f(u.f, o.f); g.uniform1f(u.pie, o.pie); g.uniform1f(u.foco, o.foco); g.drawArrays(g.TRIANGLES, 0, 3); }
  }
  window.Pelicula = Pelicula;
})();
