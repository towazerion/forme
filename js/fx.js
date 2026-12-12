'use strict';
/* Forme · fx.js : fond animé « aurore » et objets 3D en verre (WebGL 1, aucune dépendance, aucun service externe).
   FX.aurora(canvas, options) et FX.glass(canvas, options) renvoient null si WebGL est absent : l'app garde alors
   son fond en CSS. Une seule boucle d'animation, en pause hors écran, quand l'app est cachée ou si l'appareil
   demande moins d'animations. La seconde partie (« Ambiance ») choisit les couleurs selon l'écran et la séance. */
const FX = (() => {
  const VS = 'attribute vec2 a;varying vec2 vUv;void main(){vUv=a*.5+.5;gl_Position=vec4(a,0.,1.);}';
  const hex = (h) => { h = h.replace('#', ''); return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255); };
  const lerp3 = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
  const ease = (k) => (k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2);

  function program(canvas, fs) {
    const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'low-power' });
    if (!gl) return null;
    const sh = (type, src) => {
      const o = gl.createShader(type);
      gl.shaderSource(o, src);
      gl.compileShader(o);
      return gl.getShaderParameter(o, gl.COMPILE_STATUS) ? o : (console.info('FX shader', gl.getShaderInfoLog(o)), null);
    };
    const v = sh(gl.VERTEX_SHADER, VS), f = sh(gl.FRAGMENT_SHADER, fs);
    if (!v || !f) return null;
    const p = gl.createProgram();
    gl.attachShader(p, v); gl.attachShader(p, f); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return null;
    gl.useProgram(p);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(p, 'a');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const U = {};
    for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) {
      const u = gl.getActiveUniform(p, i);
      U[u.name] = gl.getUniformLocation(p, u.name);
    }
    return { gl, U };
  }

  function fit(canvas, gl, scale, cap) {
    const r = canvas.getBoundingClientRect();
    const d = Math.min(devicePixelRatio || 1, cap) * scale;
    const w = Math.max(2, Math.round(r.width * d)), h = Math.max(2, Math.round(r.height * d));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; gl.viewport(0, 0, w, h); }
  }

  /* ---------- une seule boucle pour tous les effets, en pause hors écran ---------- */
  const items = new Set();
  const DOM = typeof IntersectionObserver === 'function' && typeof ResizeObserver === 'function' && typeof requestAnimationFrame === 'function';
  if (!DOM) return { aurora: () => null, glass: () => null, reduced: true, ok: false };
  const rq = matchMedia('(prefers-reduced-motion: reduce)');
  let reduced = rq.matches;
  rq.addEventListener?.('change', () => { reduced = rq.matches; items.forEach((it) => { it.dirty = true; }); kick(); });
  let raf = 0, last = 0;
  function loop(now) {
    raf = 0;
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
    last = now;
    let more = false;
    for (const it of items) if (it.visible && it.frame(dt)) more = true;
    if (more && !document.hidden) raf = requestAnimationFrame(loop); else last = 0;
  }
  const kick = () => { if (!raf && !document.hidden) raf = requestAnimationFrame(loop); };
  document.addEventListener('visibilitychange', kick);
  const io = new IntersectionObserver((es) => { es.forEach((e) => { if (e.target.__fx) e.target.__fx.visible = e.isIntersecting; }); kick(); });
  const ro = new ResizeObserver((es) => { es.forEach((e) => { if (e.target.__fx) e.target.__fx.dirty = true; }); kick(); });
  function add(it, canvas) {
    canvas.__fx = it; it.visible = true; it.dirty = true;
    items.add(it); io.observe(canvas); ro.observe(canvas);
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); items.delete(it); canvas.dispatchEvent(new Event('fx-lost', { bubbles: true })); });
    kick();
    return it;
  }

  function colors(list) { return { cur: list.map(hex), from: null, to: null, k: 1 }; }
  function stepColors(cs, dt) {
    if (cs.k >= 1) return false;
    cs.k = Math.min(1, cs.k + dt / 0.8);
    const e = ease(cs.k);
    cs.cur = cs.to.map((c, i) => lerp3(cs.from[i], c, e));
    return true;
  }
  function setColors(cs, list) { cs.from = cs.cur.map((c) => c.slice()); cs.to = list.map(hex); cs.k = 0; }

  /* ======================= Fond : aurore + bulles de verre ======================= */
  const FS_AURORA = `precision highp float;
varying vec2 vUv;
uniform vec2 uRes; uniform float uTime, uDark, uFocus, uEnergy;
uniform vec3 uC1, uC2, uC3; uniform vec2 uPtr; uniform vec3 uTap;
float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3. - 2. * f);
  return mix(mix(h21(i), h21(i + vec2(1., 0.)), u.x), mix(h21(i + vec2(0., 1.)), h21(i + vec2(1., 1.)), u.x), u.y); }
float fbm(vec2 p){ float v = 0., a = .5; for (int i = 0; i < 4; i++) { v += a * noise(p); p = p * 2.03 + vec2(3.1, 1.7); a *= .5; } return v; }
vec4 glow(vec2 p){
  float t = uTime;
  vec2 w = vec2(fbm(p * 2.2 + vec2(0., t * .05)), fbm(p * 2.2 + vec2(5.2, -t * .045)));
  vec2 q = p + (w - .5) * .5;
  vec2 f = vec2((uPtr.x - .5) * .16, uFocus + (uPtr.y - .5) * .1);
  vec2 c1 = f + vec2(.12 + .09 * sin(t * .23), .05 + .06 * cos(t * .19));
  vec2 c2 = f + vec2(-.12 - .08 * cos(t * .17), -.04 + .06 * sin(t * .21));
  vec2 c3 = f + vec2(.07 * sin(t * .13 + 2.), -.25 + .07 * cos(t * .16));
  float sp = uDark > .5 ? 1.35 : 1.;
  float g1 = exp(-dot(q - c1, q - c1) * 21. * sp);
  float g2 = exp(-dot(q - c2, q - c2) * 19. * sp);
  float g3 = exp(-dot(q - c3, q - c3) * 15. * sp) * .85;
  float cur = .58 + .42 * sin(q.x * 24. + w.y * 7. + t * .3);
  float calm = mix(.42, 1., smoothstep(.97, .8, p.y));          /* en-tête plus calme : le texte reste lisible */
  float a1 = 1. - exp(-g1 * cur * 2.1), a2 = 1. - exp(-g2 * cur * 2.1), a3 = 1. - exp(-g3 * cur * 2.);
  float rip = 0.;
  float age = uTime - uTap.z;
  if (age < 2.5) {
    float d = length(p - vec2((uTap.x - .5) * uRes.x / uRes.y, uTap.y));
    rip = exp(-pow((d - age * .42) * 15., 2.)) * exp(-age * 1.7);
  }
  float k = calm * uEnergy;
  vec3 add = (uC1 * a1 + uC2 * a2 + uC3 * a3) * k;               /* les couleurs s'additionnent : jamais de brun */
  float amt = clamp((a1 + a2 + a3) * k, 0., 1.);
  vec3 hue = add / max((a1 + a2 + a3) * k, 1e-4);
  return vec4(uDark > .5 ? add * .92 : hue, amt + rip * .45);
}
vec3 paint(vec4 L){
  if (uDark > .5) return vec3(.018, .017, .022) + L.rgb + L.a * 0. ;
  return mix(vec3(.957, .952, .968), mix(L.rgb, vec3(1.), .2), min(L.a, 1.) * .56);
}
vec3 scene(vec2 p){ return paint(glow(p)); }
void main(){
  float asp = uRes.x / uRes.y;
  vec2 p = vec2((vUv.x - .5) * asp, vUv.y);
  vec3 col = scene(p);
  float px = 1.6 / uRes.y;
  for (int i = 0; i < 2; i++) {
    float fi = float(i);
    float ph = fract(.15 + fi * .52 + uTime * mix(.011, .016, fi));
    float life = smoothstep(0., .12, ph) * smoothstep(1., .86, ph);
    float R = mix(.052, .034, fi) * (.55 + .45 * life);
    vec2 oc = vec2(mix(-.13, .14, fi) * asp / .45 + .02 * sin(uTime * .3 + fi * 3.), .1 + .7 * ph);
    oc += (uPtr - .5) * vec2(.035, .025) * (1. + fi);
    vec2 dv = (p - oc) / R;
    float d = length(dv);
    if (d < 1. + px / R) {
      float z = sqrt(max(0., 1. - d * d));
      vec3 n = vec3(dv, z);
      vec3 rc = vec3(scene(oc - dv * R * 1.25).r, scene(oc - dv * R * 1.35).g, scene(oc - dv * R * 1.45).b);
      float fr = pow(1. - z, 3.);
      vec3 b = rc * (uDark > .5 ? 1.25 : 1.02) + fr * (uDark > .5 ? .32 : .2);
      b += pow(max(dot(n, normalize(vec3(-.45, .55, .7))), 0.), 70.) * .95;
      b += pow(max(dot(n, normalize(vec3(.6, -.5, .45))), 0.), 30.) * .18;
      float rim = smoothstep(.8, 1., d);
      b = uDark > .5 ? b + rim * .1 : mix(b, b * .84, rim);
      float a = (1. - smoothstep(1. - px / R, 1. + px / R, d)) * life;
      if (uDark > .5) a *= smoothstep(.04, .45, glow(oc).a);   /* en sombre, une bulle sans lumière derrière ferait un trou noir */
      col = mix(col, b, a);
    }
  }
  col += (h21(gl_FragCoord.xy + fract(uTime) * 61.) - .5) / 200.;
  gl_FragColor = vec4(col, 1.);
}`;

  function aurora(canvas, o) {
    const P = program(canvas, FS_AURORA);
    if (!P) return null;
    const { gl, U } = P;
    const host = o.host || canvas.parentElement;
    const s = { t: o.seed ?? Math.random() * 40, cs: colors(o.colors), dark: o.dark ? 1 : 0, focus: o.focus ?? 0.72, focusT: o.focus ?? 0.72,
      ptr: [0.5, 0.5], ptrT: [0.5, 0.5], tap: [0.5, 0.5, -9], acc: 1, breathe: !!o.breathe, energy: 1, level: o.energy ?? 1, levelT: o.energy ?? 1 };
    const win = host === window;
    const rel = (e) => {
      const r = win ? { left: 0, top: 0, width: innerWidth, height: innerHeight } : host.getBoundingClientRect();
      return [(e.clientX - r.left) / r.width, 1 - (e.clientY - r.top) / r.height];
    };
    host.addEventListener('pointermove', (e) => { s.ptrT = rel(e); kick(); }, { passive: true });
    (win ? document.documentElement : host).addEventListener('pointerleave', () => { s.ptrT = [0.5, 0.5]; kick(); });
    host.addEventListener('pointerdown', (e) => { if (!reduced) { s.tap = [...rel(e), s.t]; kick(); } }, { passive: true });
    const it = {
      set colors(list) { setColors(s.cs, list); kick(); },
      set focus(v) { s.focusT = v; kick(); },
      set energy(v) { s.levelT = v; kick(); },
      set breathe(v) { s.breathe = !!v; kick(); },
      set dark(v) { s.dark = v ? 1 : 0; it.dirty = true; kick(); },
      frame(dt) {
        let more = stepColors(s.cs, dt);
        const kk = 1 - Math.exp(-dt * 2.2);
        if (Math.abs(s.focusT - s.focus) + Math.abs(s.levelT - s.level) > 0.002) more = true;
        s.focus += (s.focusT - s.focus) * kk; s.level += (s.levelT - s.level) * kk;
        const k = 1 - Math.exp(-dt * 2.5);
        const dx = s.ptrT[0] - s.ptr[0], dy = s.ptrT[1] - s.ptr[1];
        if (Math.abs(dx) + Math.abs(dy) > 0.002) more = true;
        s.ptr = [s.ptr[0] + dx * k, s.ptr[1] + dy * k];
        if (!reduced) { s.t += dt; more = true; }
        s.energy = s.level * (s.breathe && !reduced ? 0.86 + 0.14 * Math.sin(s.t * 1.1) : 1);
        s.acc += dt;
        if (!more && !it.dirty) return false;
        if (s.acc < 1 / 30 && !it.dirty) return true;       // 30 images/s suffisent pour un fond flou
        s.acc = 0; it.dirty = false;
        fit(canvas, gl, o.scale || 0.5, 2);
        const [c1, c2, c3] = s.cs.cur;
        gl.uniform2f(U.uRes, canvas.width, canvas.height);
        gl.uniform1f(U.uTime, s.t); gl.uniform1f(U.uDark, s.dark); gl.uniform1f(U.uFocus, s.focus); gl.uniform1f(U.uEnergy, s.energy);
        gl.uniform3fv(U.uC1, c1); gl.uniform3fv(U.uC2, c2); gl.uniform3fv(U.uC3, c3);
        gl.uniform2f(U.uPtr, s.ptr[0], s.ptr[1]); gl.uniform3f(U.uTap, s.tap[0], s.tap[1], s.tap[2]);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        return more;
      },
    };
    return add(it, canvas);
  }

  /* ======================= Objet en verre (lancer de rayons) ======================= */
  const FS_GLASS = `precision highp float;
varying vec2 vUv;
uniform vec2 uRes; uniform mat3 uRot; uniform vec3 uC1, uC2; uniform float uDark, uShape, uScale, uBob;
float cylX(vec3 p, float r, float h, float rr){ vec2 d = vec2(length(p.yz) - r + rr, abs(p.x) - h + rr); return min(max(d.x, d.y), 0.) + length(max(d, 0.)) - rr; }
float torZ(vec3 p, float R, float r){ vec2 q = vec2(length(p.xy) - R, p.z); return length(q) - r; }
float shape(vec3 p){
  if (uShape < .5) {                                   /* haltère */
    vec3 q = vec3(abs(p.x), p.y, p.z);
    float d = cylX(p, .085, 1., .03);
    d = min(d, cylX(q - vec3(.5, 0., 0.), .5, .1, .045));
    d = min(d, cylX(q - vec3(.745, 0., 0.), .37, .075, .035));
    return min(d, cylX(q - vec3(.93, 0., 0.), .13, .05, .02));
  }
  if (uShape < 1.5) {                                  /* kettlebell */
    vec3 b = p - vec3(0., -.2, 0.);
    float d = (length(vec3(b.x, b.y / .92, b.z)) - .6) * .92;
    d = min(d, cylX(vec3(p.y + .75, p.x, p.z), .34, .035, .02));
    vec3 h = p - vec3(0., .4, 0.); h.x /= 1.2; h.y /= .88;
    return min(d, torZ(h, .36, .1) * .88);
  }
  float rim = torZ(p, .76, .14);                        /* disque */
  float disk = cylX(p.zyx, .76, .06, .02);
  float hub = cylX(p.zyx, .33, .14, .045);
  return min(rim, max(min(disk, hub), .13 - length(p.xy)));
}
float map(vec3 p){ p.y -= uBob; p = uRot * p; return shape(p / uScale) * uScale; }
vec3 nor(vec3 p){ vec2 e = vec2(.0012, -.0012);
  return normalize(e.xyy * map(p + e.xyy) + e.yyx * map(p + e.yyx) + e.yxy * map(p + e.yxy) + e.xxx * map(p + e.xxx)); }
vec3 env(vec3 d){
  /* studio : surtout sombre (ou blanc en clair), des boîtes à lumière nettes, et derrière l'objet
     un fond coloré à cannelures que la réfraction tord : c'est ce qui fait lire « verre » */
  float dk = uDark;
  vec3 grad = mix(uC2, uC1, smoothstep(-.7, .7, d.x + d.y * .4));
  vec3 c = mix(vec3(.95, .945, .96), vec3(.008), dk);
  float back = smoothstep(-.15, -.6, d.z);
  float flute = .66 + .34 * sin(d.x * 30. + d.y * 4.);
  c = mix(c, mix(mix(vec3(1.), grad, .42), grad * 1.05 + .04, dk) * flute, back * mix(.75, 1., dk));
  c += smoothstep(.8, .86, dot(d, normalize(vec3(-.55, .62, .55)))) * mix(1.1, 4., dk);
  c += smoothstep(.93, .97, dot(d, normalize(vec3(.35, .3, .88)))) * mix(.5, 1.6, dk);
  c += mix(uC2, vec3(1.), .5) * smoothstep(.05, .015, abs(d.x - .76)) * step(-.3, d.y) * mix(.6, 3., dk);
  c += mix(uC1, vec3(1.), .5) * smoothstep(.05, .015, abs(d.x + .82)) * mix(.5, 2.4, dk);
  c += smoothstep(.9, .96, d.y) * mix(.6, 2., dk);
  c += uC1 * smoothstep(-.55, -.9, d.y) * .6 * dk;
  if (dk < .5) {
    c *= 1. - .78 * smoothstep(.07, .02, abs(d.x + .42)) - .6 * smoothstep(.06, .015, abs(d.x - .3) + max(d.z, 0.));
    c *= mix(1., .55, smoothstep(-.25, -.7, d.y));
  }
  return c;
}
vec3 shade(vec3 p, vec3 rd){
  vec3 n = nor(p);
  float fr = .04 + .96 * pow(1. - clamp(dot(-rd, n), 0., 1.), 5.);
  vec3 rf = reflect(rd, n);
  vec3 refl = env(rf);
  vec3 ri = refract(rd, n, 1. / 1.47);
  vec3 q = p - n * .003;
  float s = .006;
  for (int i = 0; i < 48; i++) { float d = -map(q + ri * s); if (d < .0006) break; s += max(d, .002); if (s > 2.6) break; }
  vec3 pe = q + ri * s;
  vec3 ne = -nor(pe);
  vec3 tr, o;
  o = refract(ri, ne, 1.43); if (dot(o, o) < .001) o = reflect(ri, ne); tr.r = env(o).r;
  o = refract(ri, ne, 1.47); if (dot(o, o) < .001) o = reflect(ri, ne); tr.g = env(o).g;
  o = refract(ri, ne, 1.51); if (dot(o, o) < .001) o = reflect(ri, ne); tr.b = env(o).b;
  vec3 tint = mix(uC2, uC1, .5 + .5 * n.y);
  float th = 1. - exp(-s * 1.5);
  tr = mix(tr, tr * (.55 + tint * .7) + tint * (uDark > .5 ? .1 : .03), th * (uDark > .5 ? .55 : .35));
  vec3 col = mix(tr, refl, fr);
  col += pow(max(dot(rf, normalize(vec3(-.5, .7, .55))), 0.), 120.) * 2.;
  col += pow(max(dot(rf, normalize(vec3(.7, .2, .6))), 0.), 60.) * .6 * mix(uC2, vec3(1.), .5);
  return col;
}
void main(){
  vec2 uv = vUv * 2. - 1.; uv.x *= uRes.x / uRes.y;
  vec3 ro = vec3(0., 0., 3.6);
  vec3 rd = normalize(vec3(uv, -2.9));
  float R = 1.1 * uScale + abs(uBob);
  float b = dot(ro, rd), h = b * b - dot(ro, ro) + R * R;
  if (h < 0.) { gl_FragColor = vec4(0.); return; }
  float t = -b - sqrt(h), tEnd = -b + sqrt(h);
  float md = 1e9, tm = t;
  bool hit = false;
  for (int i = 0; i < 96; i++) {
    float d = map(ro + rd * t);
    float m = d / t; if (m < md) { md = m; tm = t; }
    if (d < .0006) { hit = true; break; }
    t += d;
    if (t > tEnd) break;
  }
  float px = 2. / (uRes.y * 2.9);
  float a = hit ? 1. : 1. - smoothstep(0., px * 1.2, md);
  if (a <= 0.) { gl_FragColor = vec4(0.); return; }
  vec3 p = ro + rd * (hit ? t : tm);
  if (!hit) p -= nor(p) * map(p);
  vec3 col = shade(p, rd);
  vec3 k = max(col - .8, 0.);
  col = min(col, .8) + .2 * (1. - exp(-k / .2));
  gl_FragColor = vec4(col * a, a);
}`;

  const SHAPES = { haltere: 0, kettle: 1, disque: 2 };
  function rot(yaw, pitch, roll) {
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), cr = Math.cos(roll), sr = Math.sin(roll);
    const Ry = [[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]], Rx = [[1, 0, 0], [0, cp, -sp], [0, sp, cp]], Rz = [[cr, -sr, 0], [sr, cr, 0], [0, 0, 1]];
    const mul = (A, B) => A.map((r) => [0, 1, 2].map((j) => r[0] * B[0][j] + r[1] * B[1][j] + r[2] * B[2][j]));
    const M = mul(Ry, mul(Rx, Rz));
    return new Float32Array([M[0][0], M[1][0], M[2][0], M[0][1], M[1][1], M[2][1], M[0][2], M[1][2], M[2][2]]);
  }

  function glass(canvas, o) {
    const P = program(canvas, FS_GLASS);
    if (!P) return null;
    const { gl, U } = P;
    const IDLE = 0.42;
    const s = { cs: colors(o.colors), dark: o.dark ? 1 : 0, shape: SHAPES[o.shape] || 0, t: Math.random() * 10,
      yaw: o.yaw ?? 0.5, pitch: o.pitch ?? 0.32, roll: o.roll ?? -0.62, vy: IDLE, vp: 0, drag: false, lx: 0, ly: 0, lt: 0, pop: 1, acc: 1 };
    canvas.style.touchAction = 'none';
    canvas.addEventListener('pointerdown', (e) => {
      s.drag = true; s.lx = e.clientX; s.ly = e.clientY; s.lt = performance.now();
      canvas.setPointerCapture(e.pointerId); canvas.classList.add('grab'); e.stopPropagation(); kick();
    });
    canvas.addEventListener('pointermove', (e) => {
      if (!s.drag) return;
      const now = performance.now(), dtm = Math.max(8, now - s.lt) / 1000;
      const dx = e.clientX - s.lx, dy = e.clientY - s.ly;
      s.yaw += dx * 0.013; s.pitch = Math.max(-1.2, Math.min(1.2, s.pitch + dy * 0.013));
      s.vy = (dx * 0.013) / dtm; s.vp = (dy * 0.013) / dtm;
      s.lx = e.clientX; s.ly = e.clientY; s.lt = now; it.dirty = true; kick();
    });
    const up = () => { s.drag = false; canvas.classList.remove('grab'); kick(); };
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', up);
    const it = {
      set colors(list) { setColors(s.cs, list); kick(); },
      set shape(name) { const v = SHAPES[name] || 0; if (v !== s.shape) { s.shape = v; s.pop = 0; } it.dirty = true; kick(); },
      set dark(v) { s.dark = v ? 1 : 0; it.dirty = true; kick(); },
      frame(dt) {
        let more = stepColors(s.cs, dt);
        const idle = reduced ? 0 : IDLE;
        if (!s.drag) {
          s.yaw += s.vy * dt; s.pitch += s.vp * dt;
          s.vy += (idle - s.vy) * Math.min(1, dt * 1.6);
          s.vp *= Math.exp(-dt * 4);
          s.pitch += (0.32 - s.pitch) * Math.min(1, dt * 0.9);
          if (Math.abs(s.vy - idle) > 0.004 || Math.abs(s.vp) > 0.004 || Math.abs(0.32 - s.pitch) > 0.002) more = true;
        } else more = true;
        if (!reduced) { s.t += dt; more = true; }
        if (s.pop < 1) { s.pop = Math.min(1, s.pop + dt / 0.55); more = true; }
        s.acc += dt;
        if (!more && !it.dirty) return false;
        if (s.acc < 1 / 60 - 0.002 && !it.dirty) return true;
        s.acc = 0; it.dirty = false;
        fit(canvas, gl, 1, 1.75);
        const k = s.pop, back = 1 + 2.2 * Math.pow(k - 1, 3) + 1.2 * Math.pow(k - 1, 2);   // petit rebond à l'apparition
        gl.uniform2f(U.uRes, canvas.width, canvas.height);
        gl.uniformMatrix3fv(U.uRot, false, rot(s.yaw, s.pitch, s.roll));
        gl.uniform3fv(U.uC1, s.cs.cur[0]); gl.uniform3fv(U.uC2, s.cs.cur[1]);
        gl.uniform1f(U.uDark, s.dark); gl.uniform1f(U.uShape, s.shape);
        gl.uniform1f(U.uScale, 0.94 * back); gl.uniform1f(U.uBob, reduced ? 0 : 0.035 * Math.sin(s.t * 1.3));
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        return more;
      },
    };
    return add(it, canvas);
  }

  return {
    aurora, glass, ok: true,
    get reduced() { return reduced; },
    set reduced(v) { reduced = !!v; items.forEach((it) => { it.dirty = true; }); kick(); },
  };
})();

/* =========================================================
   Ambiance : la lumière du fond suit l'écran et la séance
   ========================================================= */
/* Couleurs vives de l'aurore pour chaque groupe musculaire [clair, sombre]. Différentes des pastilles :
   ici c'est de la lumière. En sombre, les jaunes deviennent violets (un orange peu lumineux vire au brun). */
const AURA = {
  pecs: ['#ff5d73', '#ff4d6d'], delts: ['#ff9a3d', '#ff8a2a'], rdelt: ['#ff8f6b', '#ff7a59'], tri: ['#ffc247', '#b45bff'],
  abs: ['#b5d94a', '#b9e04a'], quads: ['#34c46e', '#2fc46a'], hams: ['#22bfae', '#19c2b0'], glutes: ['#ff66b5', '#ff4fa8'],
  calves: ['#2bb5dc', '#1fb0d8'], lats: ['#4d8dff', '#3d8bff'], back: ['#7a7bff', '#6b6bff'], bi: ['#9a7bff', '#8f6bff'],
};
const AURA_SCREEN = {
  home: [['#7a7bff', '#ff5d8f', '#4d8dff'], ['#6b6bff', '#ff4d8a', '#3d8bff']],
  food: [['#ff9a3d', '#ff5d73', '#ffc247'], ['#ff8a2a', '#ff4d6d', '#b45bff']],
  progress: [['#34c46e', '#2bb5dc', '#b5d94a'], ['#2fc46a', '#1fb0d8', '#b9e04a']],
  settings: [['#9a7bff', '#6d8bff', '#c97bff'], ['#8f6bff', '#5c7cff', '#c86bff']],
  rank: [['#ffc247', '#ff9a3d', '#ff5d73'], ['#ffb020', '#ff8a2a', '#ff4d6d']],
  summary: [['#ffc247', '#34c46e', '#ff5d73'], ['#ffb020', '#2fc46a', '#ff4d6d']],
};
/** Jusqu'à 3 couleurs d'aurore pour une liste de groupes (les premiers comptent le plus). */
function auraOf(groups, dark, fallback) {
  const out = [];
  for (const g of groups) { const m = MUSCLES[g]; const c = m && AURA[m.c] && AURA[m.c][dark ? 1 : 0]; if (c && !out.includes(c)) out.push(c); }
  const fb = fallback || AURA_SCREEN.home[dark ? 1 : 0];
  for (const c of fb) if (out.length < 3 && !out.includes(c)) out.push(c);
  return out.slice(0, 3);
}
/** Objet en verre d'une séance : haltère (pousser ou mixte), kettlebell (tirer), disque (jambes). */
function objOf(groups) {
  const fam = { pecs: 'push', delts: 'push', tri: 'push', lats: 'pull', back: 'pull', bi: 'pull', rdelt: 'pull', quads: 'legs', hams: 'legs', glutes: 'legs', calves: 'legs' };
  const n = { push: 0, pull: 0, legs: 0 };
  for (const g of groups) { const f = fam[MUSCLES[g]?.c]; if (f) n[f]++; }
  const best = ['pull', 'legs'].reduce((a, b) => (n[b] > n[a] ? b : a), 'push');   // à égalité : haltère
  return { push: 'haltere', pull: 'kettle', legs: 'disque' }[best];
}
const tplGroups = (t) => (t ? [...new Set(t.exercises.map((x) => groupOf(x.name)).filter(Boolean))] : []);

const AMB = { bg: null, obj: null, objCanvas: null, key: '' };
/** Appelée après chaque affichage (render) et à chaque changement de thème ou de minuteur. */
function ambient() {
  if (!FX.ok || typeof document === 'undefined' || !document.body) return;
  const on = S.settings.fx !== false;
  document.body.classList.toggle('fx-on', on && !!AMB.bg);
  if (!on) { if (AMB.bg) AMB.bg.energy = 0; return; }
  const dark = document.documentElement.classList.contains('dark');
  const scr = document.body.dataset.screen || 'home';
  let cols, focus = 0.84, energy = 0.55, groups = [];
  if (scr === 'session' && S.active) {
    const a = S.active, i = UI.open ?? a.items.findIndex((it) => !it.outcome);
    groups = [...new Set(a.items.slice(Math.max(0, i)).concat(a.items).map((x) => groupOf(x.name)).filter(Boolean))];
    cols = auraOf(groups, dark); focus = 0.64; energy = 0.95;
  } else if (scr === 'home') {
    groups = tplGroups(nextTemplate());
    cols = auraOf(groups, dark); focus = 0.76; energy = 1;
  } else cols = (AURA_SCREEN[scr] || AURA_SCREEN.settings)[dark ? 1 : 0];
  const root = document.documentElement.style;
  root.setProperty('--a1', cols[0]); root.setProperty('--a2', cols[1]); root.setProperty('--a3', cols[2]);
  // fond
  if (!AMB.bg) {
    const c = document.getElementById('fx-bg');
    AMB.bg = c ? FX.aurora(c, { host: window, colors: cols, dark, focus, energy, scale: 0.5 }) : null;
    if (!AMB.bg) return;
    document.body.classList.add('fx-on');
    c.addEventListener('fx-lost', () => { AMB.bg = null; document.body.classList.remove('fx-on'); });
  }
  const key = cols.join() + dark;
  if (key !== AMB.key) { AMB.bg.colors = cols; AMB.key = key; }
  AMB.bg.dark = dark; AMB.bg.focus = focus; AMB.bg.energy = energy;
  AMB.bg.breathe = document.body.classList.contains('has-timer');
  // objet en verre dans la carte « Prochaine séance » (le même canvas est replacé à chaque affichage)
  const slot = document.getElementById('hero-obj');
  if (slot) {
    if (!AMB.objCanvas) {
      AMB.objCanvas = document.createElement('canvas');
      AMB.objCanvas.setAttribute('aria-label', 'Objet en verre : fais-le tourner du doigt');
      AMB.objCanvas.setAttribute('role', 'img');
    }
    slot.appendChild(AMB.objCanvas);
    if (!AMB.obj) AMB.obj = FX.glass(AMB.objCanvas, { colors: cols, dark, shape: objOf(groups) });
    if (AMB.obj) { AMB.obj.colors = cols; AMB.obj.dark = dark; AMB.obj.shape = objOf(groups); slot.closest('.hero')?.classList.add('has-obj'); }
    else slot.remove();
  }
}
if (FX.ok && typeof MutationObserver === 'function') {
  // thème (classe .dark) et minuteur de repos (classe .has-timer) : l'ambiance suit sans attendre un affichage
  let last = '';
  const mo = new MutationObserver(() => {
    const k = document.documentElement.className + '|' + document.body.classList.contains('has-timer');
    if (k !== last) { last = k; ambient(); }
  });
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
  mo.observe(document.body, { attributes: true, attributeFilter: ['class'] });
  // reflet des cartes qui suit le doigt
  document.addEventListener('pointermove', (e) => {
    const c = e.target.closest?.('.card');
    if (!c) return;
    const r = c.getBoundingClientRect();
    c.style.setProperty('--mx', `${e.clientX - r.left}px`); c.style.setProperty('--my', `${e.clientY - r.top}px`);
  }, { passive: true });
}
