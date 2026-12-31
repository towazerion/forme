import { MUSCLES, S, UI, groupOf, nextTemplate, save } from './core.ts';
import { RANK_3D, RANK_IMG } from './rank.ts';
import { aurore, skinCols } from './skins.ts';
import type { Ev } from './types.ts';
import { tr } from './i18n.ts';

/** v0.10.398 · Emblèmes et mascotte : place, normale, matière en flottants alignés. En octets serrés (10 par point), des téléphones Android les lisaient de travers, comme le mannequin. */
export function meshFloats(v: DataView, n: number) {
  const F = new Float32Array(n * 7);
  for (let i = 0; i < n; i++) { const f = 8 + i * 10, o = i * 7; for (let k = 0; k < 3; k++) { F[o + k] = Math.max(-1, v.getInt16(f + k * 2, true) / 32767); F[o + 3 + k] = Math.max(-1, v.getInt8(f + 6 + k) / 127); } F[o + 6] = v.getUint8(f + 9); }
  return F;
}
/* v0.10.376 · Pendant qu'un écran glisse, aucune image 3D ne se dessine : chacune bloquait 50 à 300 ms, et le passage d'un écran à l'autre saccadait. */
let GLISSE = 0;
/** Un écran glisse, ou un doigt le tire : encore `ms` millisecondes. */
export const glisse = (ms: number) => { GLISSE = Math.max(GLISSE, performance.now() + ms); };
/** Dans combien de temps on peut dessiner (0 : tout de suite). */
export const calmIn = () => Math.max(0, GLISSE - performance.now());
/** Quand rien ne glisse et que l'app souffle un peu. */
export function whenCalm(fn: () => void) {
  const c = calmIn(); if (c) { setTimeout(() => whenCalm(fn), c + 20); return; }
  const go = () => (calmIn() ? whenCalm(fn) : fn());
  if (typeof requestIdleCallback === 'function') requestIdleCallback(go, { timeout: 160 }); else setTimeout(go, 30);
}
/** Un dessin → une image, compressée à côté (toDataURL arrêtait l'app le temps de la compression). */
export function picOf(c: HTMLCanvasElement, q: number, done: (u: string) => void) {
  if (typeof c.toBlob !== 'function') { done(c.toDataURL('image/webp', q)); return; }
  c.toBlob((b) => done(b ? URL.createObjectURL(b) : c.toDataURL('image/webp', q)), 'image/webp', q);
}

/* Stedy · fx.ts : fond animé « aurore » et objets 3D en verre (WebGL 1, aucune dépendance, aucun service externe).
   FX.aurora(canvas, options) et FX.glass(canvas, options) renvoient null si WebGL est absent : l'app garde alors
   son fond en CSS. Une seule boucle d'animation, en pause hors écran, quand l'app est cachée ou si l'appareil
   demande moins d'animations. La seconde partie (« Ambiance ») choisit les couleurs selon l'écran et la séance. */
export const FX = (() => {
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
      return o;
    };
    const v = sh(gl.VERTEX_SHADER, VS), f = sh(gl.FRAGMENT_SHADER, fs), p = gl.createProgram();
    gl.attachShader(p, v); gl.attachShader(p, f); gl.linkProgram(p);
    const U: Record<string, WebGLUniformLocation> = {}, P: any = { gl, U, ready: false };
    // la compilation se fait à côté : demander son état tout de suite bloquerait la page (0,1 à 0,5 s par programme)
    whenLinked(gl, p, () => {
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { if (!gl.isContextLost()) console.info('FX shader', gl.getShaderInfoLog(f)); canvas.dispatchEvent(new Event('fx-lost', { bubbles: true })); return; }
    gl.useProgram(p);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(p, 'a');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) {
      const u = gl.getActiveUniform(p, i);
      U[u.name] = gl.getUniformLocation(p, u.name);
    }
      P.ready = true; P.onready?.();
    });
    return P;
  }
  /** Appelle fn quand le programme est lié, sans bloquer si le navigateur sait le dire (KHR_parallel_shader_compile). */
  function whenLinked(gl, p, fn) {
    const x = gl.getExtension('KHR_parallel_shader_compile');
    const look = () => { if (gl.isContextLost()) return; if (!x || gl.getProgramParameter(p, x.COMPLETION_STATUS_KHR)) fn(); else setTimeout(look, 30); };
    setTimeout(look, 30);
  }

  function fit(canvas, gl, scale, cap) {
    const it = canvas.__fx, r = it.box ||= { width: canvas.clientWidth, height: canvas.clientHeight };   // mesuré une fois, puis à chaque changement de taille (ResizeObserver)
    const d = Math.min(devicePixelRatio || 1, cap) * scale;
    const w = Math.max(2, Math.round(r.width * d)), h = Math.max(2, Math.round(r.height * d));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; gl.viewport(0, 0, w, h); }
  }

  /* ---------- une seule boucle pour tous les effets, en pause hors écran ---------- */
  const items = new Set<any>();
  const DOM = typeof IntersectionObserver === 'function' && typeof ResizeObserver === 'function' && typeof requestAnimationFrame === 'function';
  if (!DOM) return { aurora: () => null, glass: () => null, mesh: () => null, reduced: true, ok: false };
  const rq = matchMedia('(prefers-reduced-motion: reduce)');
  let reduced = rq.matches;
  rq.addEventListener?.('change', () => { reduced = rq.matches; items.forEach((it) => { it.dirty = true; }); kick(); });
  let raf = 0, last = 0, tm = 0, seen = performance.now();
  // v0.10.246 : 30 images par seconde quand rien ne bouge sous le doigt, 60 dès qu'on touche ou défile (deux à trois fois moins de travail pour le téléphone)
  for (const n of ['pointerdown', 'pointermove', 'keydown', 'scroll']) window.addEventListener(n, () => { seen = performance.now(); }, { passive: true, capture: true });
  function loop(now) {
    raf = 0;
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
    last = now;
    let more = false;
    let fast = false;
    for (const it of items) if (it.visible && it.frame(dt)) { more = true; if (!it.slow) fast = true; }
    if (!more || document.hidden) { last = 0; return; }
    if (fast || now - seen < 500) raf = requestAnimationFrame(loop);
    else { raf = -1; tm = window.setTimeout(() => { tm = 0; raf = requestAnimationFrame(loop); }, 24); }
  }
  const kick = () => { if (tm) { clearTimeout(tm); tm = 0; raf = 0; } if (!raf && !document.hidden) raf = requestAnimationFrame(loop); };
  document.addEventListener('visibilitychange', kick);
  const io = new IntersectionObserver((es) => { es.forEach((e) => { if (e.target.__fx) e.target.__fx.visible = e.isIntersecting; }); kick(); });
  const ro = new ResizeObserver((es) => { es.forEach((e) => { if (e.target.__fx) { e.target.__fx.dirty = true; e.target.__fx.box = null; } }); kick(); });
  function add(it, canvas) {
    canvas.__fx = it; it.visible = true; it.dirty = true;
    items.add(it); io.observe(canvas); ro.observe(canvas);
    // v0.10.172 : le canvas perdu n'est plus observé (il restait suivi à chaque recréation)
    canvas.addEventListener('webglcontextlost', (e: Ev) => { e.preventDefault(); items.delete(it); io.unobserve(canvas); ro.unobserve(canvas); canvas.dispatchEvent(new Event('fx-lost', { bubbles: true })); });
    kick();
    return it;
  }

  function colors(list) { return { cur: list.map(hex), from: null, to: null, k: 1 }; }
  function stepColors(cs, dt) {
    if (cs.k >= 1) return false;
    cs.k = Math.min(1, cs.k + dt / 0.45);
    const e = ease(cs.k);
    cs.cur = cs.to.map((c, i) => lerp3(cs.from[i], c, e));
    return true;
  }
  function setColors(cs, list) { cs.from = cs.cur.map((c) => c.slice()); cs.to = list.map(hex); cs.k = 0; }

  /* ======================= Fond : aurore ======================= */
  const FS_AURORA = `precision highp float;
varying vec2 vUv;
uniform vec2 uRes; uniform float uTime, uDark, uFocus, uEnergy, uTint, uMulti;
uniform vec3 uC1, uC2, uC3; uniform vec2 uPtr;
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
  float k = calm * uEnergy;
  vec3 add = (uC1 * a1 + uC2 * a2 + uC3 * a3) * k;               /* les couleurs s'additionnent : jamais de brun */
  float amt = clamp((a1 + a2 + a3) * k, 0., 1.);
  vec3 hue = add / max((a1 + a2 + a3) * k, 1e-4);
  return vec4(uDark > .5 ? add * .75 : hue, amt);
}
/* v0.10.328 · thème choisi : toute la page prend ses couleurs, du haut vers le bas (uTint à 0 : rien ne change) */
vec3 skin(vec2 p, vec4 L){
  float w = fbm(p * 1.5 + vec2(uTime * .02, 4.)) - .5, y = clamp(p.y + w * .55, 0., 1.);
  vec3 g = mix(mix(uC3, uC1, smoothstep(0., .55, y)), uC2, smoothstep(.5, 1., y));
  if (uDark > .5) return vec3(.014, .013, .018) + g * g * .10 + g * .055 + L.rgb * .34;
  return mix(mix(vec3(.975, .972, .98), g, .2), mix(L.rgb, vec3(1.), .18), min(L.a, 1.) * .42);
}
/* v0.10.405 · le fond de toute l'app : des nuages lents, gris en sombre, à peine bleus en clair. Le même sur chaque écran : rien ici ne dépend des couleurs du moment */
vec3 nuage(vec2 p){
  float t = uTime;
  vec2 w = vec2(fbm(p * 1.7 + vec2(0., t * .05)), fbm(p * 1.7 + vec2(5.2, -t * .045)));
  vec2 q = p + (w - .5) * .9;
  float a = smoothstep(.30, .64, fbm(q * 3.1 + vec2(t * .035, 2.))), b = smoothstep(.32, .64, fbm(q * 2.5 + vec2(7., -t * .03)));
  if (uDark > .5) return mix(vec3(.029, .031, .036), vec3(.044, .046, .054), smoothstep(.05, 1.05, p.y)) + vec3(.090, .093, .103) * a * mix(.72, 1., p.y) + vec3(.021, .031, .050) * b;
  return mix(mix(mix(vec3(.890, .925, .958), vec3(.925, .950, .976), p.y), vec3(.735, .835, .930), b * .68), vec3(.975, .986, 1.), a * .66);
}
/* v0.10.406 · thème Aurore : le fond d'avant, une lumière par écran. En sombre, douce et un peu désaturée, pour rester derrière le contenu */
vec3 paint(vec4 L){
  if (uDark > .5) { vec3 c = L.rgb * .36; return vec3(.018, .017, .022) + mix(c, vec3(dot(c, vec3(.333))), .32); }
  return mix(vec3(.957, .952, .968), mix(L.rgb, vec3(1.), .25), min(L.a, 1.) * .42);
}
vec3 scene(vec2 p){ if (uMulti > .5) return paint(glow(p)); if (uTint < .001) return nuage(p); vec3 s = skin(p, glow(p)); return uTint > .999 ? s : mix(nuage(p), s, uTint); }
void main(){
  float asp = uRes.x / uRes.y;
  vec2 p = vec2((vUv.x - .5) * asp, vUv.y);
  vec3 col = scene(p);
  col += (h21(gl_FragCoord.xy + fract(uTime) * 61.) - .5) / 200.;
  gl_FragColor = vec4(col, 1.);
}`;

  function aurora(canvas, o) {
    const P = program(canvas, FS_AURORA);
    if (!P) return null;
    const { gl, U } = P;
    const host = o.host || canvas.parentElement;
    const s = { t: o.seed ?? Math.random() * 40, cs: colors(o.colors), dark: o.dark ? 1 : 0, focus: o.focus ?? 0.72, focusT: o.focus ?? 0.72,
      ptr: [0.5, 0.5], ptrT: [0.5, 0.5], acc: 1, breathe: !!o.breathe, energy: 1, level: o.energy ?? 1, levelT: o.energy ?? 1, tint: o.tint || 0, tintT: o.tint || 0, multi: o.multi ? 1 : 0 };
    const win = host === window;
    const rel = (e) => {
      const r = win ? { left: 0, top: 0, width: innerWidth, height: innerHeight } : host.getBoundingClientRect();
      return [(e.clientX - r.left) / r.width, 1 - (e.clientY - r.top) / r.height];
    };
    // v0.10.187 : écouteurs retirés quand le contexte est perdu (le fond est alors recréé : sinon ils s'empilaient sur la fenêtre et réveillaient l'ancien fond)
    const ac = new AbortController();
    canvas.addEventListener('fx-lost', () => ac.abort(), { once: true });
    host.addEventListener('pointermove', (e: Ev) => { s.ptrT = rel(e); kick(); }, { passive: true, signal: ac.signal });
    (win ? document.documentElement : host).addEventListener('pointerleave', () => { s.ptrT = [0.5, 0.5]; kick(); }, { signal: ac.signal });
    const it: any = {
      set colors(list) { setColors(s.cs, list); kick(); },
      set focus(v) { s.focusT = v; kick(); },
      set energy(v) { s.levelT = v; kick(); },
      set multi(v) { if (s.multi !== (v ? 1 : 0)) { s.multi = v ? 1 : 0; it.dirty = true; kick(); } },
      set tint(v) { s.tintT = v; kick(); },
      set breathe(v) { s.breathe = !!v; kick(); },
      set dark(v) { s.dark = v ? 1 : 0; it.dirty = true; kick(); },
      frame(dt) {
        if (!P.ready) return false;
        let more = stepColors(s.cs, dt);
        const kk = 1 - Math.exp(-dt * 7);
        if (Math.abs(s.focusT - s.focus) + Math.abs(s.levelT - s.level) + Math.abs(s.tintT - s.tint) > 0.002) more = true; else s.tint = s.tintT;
        s.focus += (s.focusT - s.focus) * kk; s.level += (s.levelT - s.level) * kk; s.tint += (s.tintT - s.tint) * kk;
        const k = 1 - Math.exp(-dt * 2.5);
        const dx = s.ptrT[0] - s.ptr[0], dy = s.ptrT[1] - s.ptr[1];
        if (Math.abs(dx) + Math.abs(dy) > 0.002) more = true;
        s.ptr = [s.ptr[0] + dx * k, s.ptr[1] + dy * k];
        if (!reduced) { s.t += dt; more = true; }
        s.energy = s.level * (s.breathe && !reduced ? 0.86 + 0.14 * Math.sin(s.t * 1.1) : 1);
        s.acc += dt;
        if (!more && !it.dirty) return false;
        const moving = s.cs.k < 1 || Math.abs(s.focusT - s.focus) + Math.abs(s.levelT - s.level) + Math.abs(s.tintT - s.tint) > 0.01;
        it.slow = !moving && Math.abs(dx) + Math.abs(dy) < 0.01;
        if (s.acc < (moving ? 0 : 1 / 30 - 0.006) && !it.dirty) return true;       // 30 images/s suffisent pour un fond flou immobile
        s.acc = 0; it.dirty = false;
        fit(canvas, gl, o.scale || 0.5, 2);
        const [c1, c2, c3] = s.cs.cur;
        gl.uniform2f(U.uRes, canvas.width, canvas.height);
        gl.uniform1f(U.uTime, s.t); gl.uniform1f(U.uDark, s.dark); gl.uniform1f(U.uFocus, s.focus); gl.uniform1f(U.uEnergy, s.energy); gl.uniform1f(U.uTint, s.tint); gl.uniform1f(U.uMulti, s.multi);
        gl.uniform3fv(U.uC1, c1); gl.uniform3fv(U.uC2, c2); gl.uniform3fv(U.uC3, c3);
        gl.uniform2f(U.uPtr, s.ptr[0], s.ptr[1]);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        return more;
      },
    };
    P.onready = () => { it.ready = true; it.dirty = true; o.onready?.(); kick(); };
    return add(it, canvas);
  }

  /* ======================= Objet en verre (lancer de rayons) ======================= */
  const FS_GLASS = `precision highp float;
varying vec2 vUv;
uniform vec2 uRes; uniform mat3 uRot; uniform vec3 uC1, uC2; uniform float uDark, uShape, uScale, uBob;
float cylX(vec3 p, float r, float h, float rr){ vec2 d = vec2(length(p.yz) - r + rr, abs(p.x) - h + rr); return min(max(d.x, d.y), 0.) + length(max(d, 0.)) - rr; }
float torZ(vec3 p, float R, float r){ vec2 q = vec2(length(p.xy) - R, p.z); return length(q) - r; }
float smin(float a, float b, float k){ float h = clamp(.5 + .5 * (b - a) / k, 0., 1.); return mix(b, a, h) - k * h * (1. - h); }
float shape(vec3 p){
  if (uShape < .5) {                                   /* haltère */
    vec3 q = vec3(abs(p.x), p.y, p.z);
    float d = cylX(p, .085, 1., .03);
    d = min(d, cylX(q - vec3(.5, 0., 0.), .5, .1, .045));
    d = min(d, cylX(q - vec3(.745, 0., 0.), .37, .075, .035));
    return min(d, cylX(q - vec3(.93, 0., 0.), .13, .05, .02));
  }
  if (uShape < 1.5) {                                  /* kettlebell : boule à fond plat, anse fondue dans la boule */
    float ball = max(length(p - vec3(0., -.2, 0.)) - .6, -.72 - p.y);
    vec3 h = p - vec3(0., .3, 0.); h.x /= 1.18;
    float handle = torZ(h, .34, .088) * .85;
    return smin(ball, handle, .08);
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
  /* studio doux : fond clair (ou nuit), dégradé lisse aux couleurs de la séance derrière l'objet,
     une grande boîte à lumière, des liserés fins. Pas de rayures : elles faisaient « chrome ». */
  float dk = uDark;
  vec3 grad = mix(uC2, uC1, smoothstep(-.8, .8, d.x + d.y * .5));
  vec3 c = mix(vec3(.97, .965, .98), vec3(.012, .011, .016), dk);
  float back = smoothstep(.1, -.7, d.z);
  c = mix(c, mix(mix(vec3(1.), grad, .38), mix(grad, vec3(1.), .18) * .62 + .03, dk), back * mix(.75, .9, dk));
  c *= mix(mix(.62, 1., smoothstep(-.7, .15, d.y)), 1., dk);
  c += smoothstep(.72, .9, dot(d, normalize(vec3(-.55, .62, .55)))) * mix(.6, 2.6, dk);
  c += smoothstep(.06, .02, abs(d.x - .78)) * step(-.3, d.y) * mix(.35, 1.6, dk) * mix(uC2, vec3(1.), .6);
  c += smoothstep(.05, .015, abs(d.x + .84)) * mix(.25, 1.3, dk) * mix(uC1, vec3(1.), .6);
  c += smoothstep(.9, .98, d.y) * mix(.3, 1.4, dk);
  if (dk < .5) c *= 1. - .22 * smoothstep(.28, 0., abs(d.x + .55)) * smoothstep(-.2, .3, -d.z);
  return c;
}
float gAlpha = 1.;
vec3 shade(vec3 p, vec3 rd){
  vec3 n = nor(p);
  float fr = .04 + .96 * pow(1. - clamp(dot(-rd, n), 0., 1.), 5.);
  fr = mix(fr, fr * .7, 1. - uDark);   /* en clair, moins de reflet : on voit à travers */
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
  tr = mix(tr, tr * (.62 + tint * .5) + tint * (uDark > .5 ? .08 : .04), th * (uDark > .5 ? .5 : .3));
  vec3 col = mix(tr, refl, fr);
  /* bords : en clair le verre s'assombrit sur la tranche, en sombre il s'allume */
  float edge = pow(1. - clamp(dot(-rd, n), 0., 1.), 2.5);
  col = uDark > .5 ? col + edge * .5 * mix(tint, vec3(1.), .55) : col * (1. - .38 * edge);
  float spec = pow(max(dot(rf, normalize(vec3(-.5, .7, .55))), 0.), 120.);
  col += spec * 2.;
  /* vrai verre : le centre laisse voir la carte derrière, les bords et les reflets restent pleins */
  gAlpha = clamp(mix(uDark > .5 ? .62 : .5, 1., edge * 1.4) + spec + th * .25, 0., 1.);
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
  a *= gAlpha;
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
      yaw: o.yaw ?? 0.5, pitch: o.pitch ?? 0.32, roll: o.roll ?? -0.62, vy: o.spin ?? IDLE, vp: 0, drag: false, lx: 0, ly: 0, lt: 0, pop: 1, acc: 1 };
    canvas.style.touchAction = 'none';
    canvas.addEventListener('pointerdown', (e: Ev) => {
      s.drag = true; s.lx = e.clientX; s.ly = e.clientY; s.lt = performance.now();
      canvas.setPointerCapture(e.pointerId); canvas.classList.add('grab'); e.stopPropagation(); kick();
    });
    canvas.addEventListener('pointermove', (e: Ev) => {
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
    const it: any = {
      set colors(list) { setColors(s.cs, list); kick(); },
      set shape(name) { const v = SHAPES[name] || 0; if (v !== s.shape) { s.shape = v; s.pop = 0; } it.dirty = true; kick(); },
      set dark(v) { s.dark = v ? 1 : 0; it.dirty = true; kick(); },
      spin(v) { s.vy = v; kick(); },
      frame(dt) {
        if (!P.ready) return false;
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
        it.slow = !s.drag && s.pop >= 1 && s.cs.k >= 1 && Math.abs(s.vy - idle) < 0.05 && Math.abs(s.vp) < 0.05;
        if (s.acc < (it.slow && performance.now() - seen > 500 ? 1 / 30 - 0.006 : 1 / 60 - 0.002) && !it.dirty) return true;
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
    P.onready = () => { it.ready = true; it.dirty = true; o.onready?.(); kick(); };
    return add(it, canvas);
  }

  /* ======================= Modèle 3D (emblèmes de rang) =======================
     Triangles exportés de Blender (icons/rangs/<rang>.bin), métal éclairé par un studio ; l'Élite est holographique (uHolo).
     Se fait tourner librement au doigt (deux axes), avec de l'élan ; tourne doucement seul sinon. */
  const VS_MESH = `attribute vec3 aP; attribute vec3 aN; attribute float aM;
uniform mat3 uR; uniform float uAsp, uDist, uF, uScale, uBlink, uEyeY; varying vec3 vN, vV, vP; varying float vM;
void main(){
  vec3 a = aP * 1.6; vP = a;
  if (aM > 3.5 && aM < 4.5) a.y = uEyeY + (a.y - uEyeY) * (1. - uBlink);   /* yeux : clignement = écrasement vertical */
  vec3 p = uR * a * uScale; vN = uR * aN; vM = aM;
  vec3 eye = vec3(0., 0., uDist); vV = normalize(p - eye);
  float z = uDist - p.z, n = uDist - 2.2, f = uDist + 2.2;
  gl_Position = vec4(p.x * uF / uAsp, p.y * uF, ((z - n) / (f - n) * 2. - 1.) * z, z);
}`;
  const FS_MESH = `precision highp float;
varying vec3 vN, vV, vP; varying float vM; uniform vec3 uC1, uC2, uG; uniform float uHolo;
/* Élite : feuille holographique, l'arc-en-ciel et les paillettes glissent quand l'emblème tourne */
vec3 holo(vec3 r, float plate){
  float d = vP.x * .9 + vP.y * .65 + r.x * .55 + r.y * .3;
  vec3 c = .5 + .5 * cos(6.2832 * (d + vec3(0., .33, .67)));
  c = plate > .5 ? mix(c, vec3(dot(c, vec3(.333))), .3) * .62 + .1 : mix(c, vec3(1.), .55);
  float b = .5 + .5 * sin((vP.x - vP.y * .45) * 13. + r.x * 7.); b *= b; b *= b;
  c += b * (plate > .5 ? .3 : .22);
  if (plate > .5) {
    vec2 g = vP.xy * 17., id = floor(g), f = fract(g) - .5;
    float h = fract(sin(dot(id, vec2(12.99, 78.23))) * 437.58), k = fract(h * 57.3);
    f -= (vec2(h, k) - .5) * .6;
    c += smoothstep(.13, .03, length(f)) * smoothstep(.55, 1., sin(6.2832 * (h + r.x * 1.6 + r.y)) * .5 + .5) * 1.1;
  }
  return c;
}
vec3 env(vec3 d){
  vec3 c = mix(vec3(.1, .1, .12), vec3(.42, .42, .46), smoothstep(-.6, .8, d.y));
  c += smoothstep(.6, .9, dot(d, normalize(vec3(-.5, .62, .6)))) * 3.6;
  c += smoothstep(.07, .0, abs(d.x - .74)) * step(-.25, d.y) * 1.8;
  c += smoothstep(.07, .0, abs(d.x + .8)) * 1.4 * mix(uG, vec3(1.), .3);
  c += smoothstep(.85, .97, d.y) * 1.6;
  c += smoothstep(.1, .95, d.z) * .3;
  return c;
}
void main(){
  vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n;
  vec3 v = normalize(vV), r = reflect(v, n);
  float fr = pow(1. - clamp(dot(-v, n), 0., 1.), 5.);
  vec3 col;
  if (vM > 2.5) {                                   /* mascotte : matière douce (corps, joues) et yeux brillants */
    vec3 L = normalize(vec3(-.45, .7, .6));
    float wrap = clamp((dot(n, L) + .55) / 1.55, 0., 1.);
    vec3 base = vM > 4.5 ? uG : vM > 3.5 ? vec3(.07, .06, .09) : uC1;
    col = base * (.42 + .68 * wrap) + base * uC2 * .25 * (1. - wrap);
    if (vM > 3.5 && vM < 4.5) col += pow(max(dot(r, L), 0.), 60.) * .9 + pow(max(dot(r, normalize(vec3(.6, .3, .7))), 0.), 24.) * .25;
    else { col += pow(max(dot(r, L), 0.), 18.) * .08; col += pow(1. - clamp(dot(-v, n), 0., 1.), 3.) * uC2 * .35; }
  } else if (vM > 1.5) {
    col = uG * (1.15 + .5 * fr) + env(r) * .35 * (.3 + fr) + pow(max(dot(r, normalize(vec3(-.5, .62, .6))), 0.), 80.) * 1.4;
  } else {
    vec3 base = vM < .5 ? uC1 : uC2;
    if (uHolo > .5) col = holo(r, vM) * (.72 + .28 * env(r)) + pow(max(dot(r, normalize(vec3(-.5, .62, .6))), 0.), 60.) * .6; else
    col = base * (env(r) * mix(.85, 1.2, fr) + (vM < .5 ? .36 : .1)) + mix(base, vec3(1.), .6) * pow(max(dot(r, normalize(vec3(-.5, .62, .6))), 0.), 60.) * .9;
  }
  vec3 k = max(col - .82, 0.); col = min(col, .82) + .18 * (1. - exp(-k / .18));
  gl_FragColor = vec4(col, 1.);
}`;
  function mesh(canvas, o) {
    const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: true, depth: true, powerPreference: 'low-power' });
    if (!gl) return null;
    const sh = (t, src) => { const x = gl.createShader(t); gl.shaderSource(x, src); gl.compileShader(x); return x; };
    const vs = sh(gl.VERTEX_SHADER, VS_MESH), fs = sh(gl.FRAGMENT_SHADER, FS_MESH);
    const pr = gl.createProgram(); gl.attachShader(pr, vs); gl.attachShader(pr, fs); gl.linkProgram(pr);
    const U: Record<string, WebGLUniformLocation> = {}, A = { p: 0, n: 0, m: 0 };
    const linked = new Promise<void>((ok, ko) => whenLinked(gl, pr, () => {
      if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return ko(new Error('programme'));
      gl.useProgram(pr); ['uR', 'uAsp', 'uDist', 'uF', 'uScale', 'uC1', 'uC2', 'uG', 'uBlink', 'uEyeY', 'uHolo'].forEach((n) => { U[n] = gl.getUniformLocation(pr, n); });
      A.p = gl.getAttribLocation(pr, 'aP'); A.n = gl.getAttribLocation(pr, 'aN'); A.m = gl.getAttribLocation(pr, 'aM'); ok();
    }));
    const soft = o.kind === 'mascot';   // la mascotte se balance et revient de face ; les emblèmes tournent
    const s = { yaw: soft ? 0 : -0.35, pitch: soft ? 0.04 : 0.12, vy: soft ? 0 : 0.5, vp: 0, drag: false, lx: 0, ly: 0, lt: 0, n: 0, big: false, ready: false, pop: 0, cols: o.colors.map(hex), t: Math.random() * 9, blink: 0, nextBlink: 2 + Math.random() * 3 };
    const IDLE = soft ? 0 : 0.45;
    canvas.style.touchAction = 'none';
    canvas.addEventListener('pointerdown', (e: Ev) => { s.drag = true; s.lx = e.clientX; s.ly = e.clientY; s.lt = performance.now(); canvas.setPointerCapture(e.pointerId); canvas.classList.add('grab'); e.stopPropagation(); kick(); });
    canvas.addEventListener('pointermove', (e: Ev) => {
      if (!s.drag) return;
      const now = performance.now(), dtm = Math.max(8, now - s.lt) / 1000, dx = e.clientX - s.lx, dy = e.clientY - s.ly;
      s.yaw += dx * 0.012; s.pitch = Math.max(-1.3, Math.min(1.3, s.pitch + dy * 0.012));
      s.vy = (dx * 0.012) / dtm; s.vp = (dy * 0.012) / dtm; s.lx = e.clientX; s.ly = e.clientY; s.lt = now; it.dirty = true; kick();
    });
    const up = () => { s.drag = false; canvas.classList.remove('grab'); kick(); };
    canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
    Promise.all([fetch(o.url).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(r.status))), linked]).then(([buf]) => {
      const dv = new DataView(buf), nv = dv.getUint32(0, true), ni = dv.getUint32(4, true);
      s.big = nv > 65535;
      if (s.big && !gl.getExtension('OES_element_index_uint')) throw new Error('index 32 bits');
      const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, meshFloats(dv, nv), gl.STATIC_DRAW);
      const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, s.big ? new Uint32Array(buf.slice(8 + nv * 10)) : new Uint16Array(buf.slice(8 + nv * 10, 8 + nv * 10 + ni * 2)), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(A.p); gl.vertexAttribPointer(A.p, 3, gl.FLOAT, false, 28, 0);
      gl.enableVertexAttribArray(A.n); gl.vertexAttribPointer(A.n, 3, gl.FLOAT, false, 28, 12);
      gl.enableVertexAttribArray(A.m); gl.vertexAttribPointer(A.m, 1, gl.FLOAT, false, 28, 24);
      gl.enable(gl.DEPTH_TEST); gl.clearColor(0, 0, 0, 0);
      s.n = ni; s.ready = true; it.dirty = true; kick();
      o.onready?.();
    }).catch(() => o.onfail?.());
    const it: any = {
      set colors(list) { s.cols = list.map(hex); it.dirty = true; kick(); },
      frame(dt) {
        if (!s.ready) return false;
        let more = false;
        const idle = reduced ? 0 : IDLE;
        if (!reduced) s.t += dt;
        if (soft) {   // clignement toutes les 2 à 5 s, deux fois de temps en temps
          s.nextBlink -= dt;
          if (s.nextBlink <= 0) { s.blink = 0.001; s.nextBlink = 2 + Math.random() * 3 + (Math.random() < 0.25 ? -1.7 : 0); }
          if (s.blink > 0) { s.blink += dt / 0.11; if (s.blink >= 2) s.blink = 0; more = true; }
        }
        if (!s.drag) {
          s.yaw += s.vy * dt; s.pitch += s.vp * dt;
          if (soft) {   // ressort vers la position de face, qui se balance doucement
            const ty = reduced ? 0 : Math.sin(s.t * 0.9) * 0.22, tp = reduced ? 0.04 : 0.04 + Math.sin(s.t * 1.7) * 0.03;
            s.vy += ((ty - s.yaw) * 6 - s.vy * 3) * dt; s.vp += ((tp - s.pitch) * 6 - s.vp * 3) * dt;
          } else {
            s.vy += (idle - s.vy) * Math.min(1, dt * 1.4); s.vp *= Math.exp(-dt * 3.5);
            s.pitch += (0.12 - s.pitch) * Math.min(1, dt * 1.2);
          }
          if (Math.abs(s.vy - idle) > 0.004 || Math.abs(s.vp) > 0.004 || Math.abs(0.12 - s.pitch) > 0.002) more = true;
        } else more = true;
        if (!reduced) more = true;
        if (s.pop < 1) { s.pop = Math.min(1, s.pop + dt / 0.6); more = true; }
        if (!more && !it.dirty) return false;
        it.dirty = false;
        fit(canvas, gl, 1, 2);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        const k = s.pop, sc = 1 + 2.2 * Math.pow(k - 1, 3) + 1.2 * Math.pow(k - 1, 2);
        gl.uniformMatrix3fv(U.uR, false, rot(s.yaw, s.pitch, soft && !reduced ? Math.sin(s.t * 1.3) * 0.04 : 0));
        gl.uniform1f(U.uBlink, s.blink > 0 ? Math.sin(Math.min(1, s.blink / 2) * Math.PI) * 0.92 : 0); gl.uniform1f(U.uEyeY, (o.eyeY ?? 0.12) * 1.6);
        if (soft && !reduced) { const bob = Math.sin(s.t * 1.6) * 0.012; gl.uniform1f(U.uScale, (o.scale || 1.55) * sc * (1 + bob)); } else gl.uniform1f(U.uScale, (o.scale || 1.55) * sc);
        gl.uniform1f(U.uAsp, canvas.width / canvas.height); gl.uniform1f(U.uDist, 5.2); gl.uniform1f(U.uF, 3.4);
        gl.uniform3fv(U.uC1, s.cols[0]); gl.uniform3fv(U.uC2, s.cols[1]); gl.uniform3fv(U.uG, s.cols[2]); gl.uniform1f(U.uHolo, o.holo ? 1 : 0);
        gl.drawElements(gl.TRIANGLES, s.n, s.big ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT, 0);
        return more;
      },
    };
    return add(it, canvas);
  }

  /** v0.10.172 · libère un canvas qui ne sert plus (son contexte WebGL compte dans la limite du navigateur, ~16). */
  function drop(canvas) {
    if (!canvas) return;
    items.delete(canvas.__fx); io.unobserve(canvas); ro.unobserve(canvas);
    try { canvas.getContext('webgl')?.getExtension('WEBGL_lose_context')?.loseContext(); } catch (e) { /* déjà perdu */ }
  }
  return {
    aurora, glass, mesh, drop, ok: true,
    get reduced() { return reduced; },
    set reduced(v) { reduced = !!v; items.forEach((it) => { it.dirty = true; }); kick(); },
  };
})();

/* =========================================================
   Ambiance : la lumière du fond suit l'écran et la séance
   ========================================================= */
/* Couleurs vives de l'aurore pour chaque groupe musculaire [clair, sombre]. Différentes des pastilles :
   ici c'est de la lumière. En sombre, les jaunes deviennent violets (un orange peu lumineux vire au brun). */
export const AURA = {
  pecs: ['#ff5d73', '#ff4d6d'], delts: ['#ff9a3d', '#ff8a2a'], rdelt: ['#ff8f6b', '#ff7a59'], tri: ['#ffc247', '#b45bff'],
  abs: ['#b5d94a', '#b9e04a'], quads: ['#34c46e', '#2fc46a'], hams: ['#22bfae', '#19c2b0'], glutes: ['#ff66b5', '#ff4fa8'],
  calves: ['#2bb5dc', '#1fb0d8'], lats: ['#4d8dff', '#3d8bff'], fore: ['#c76bff', '#b85cff'], neck: ['#d9c25a', '#8f7bff'], back: ['#7a7bff', '#6b6bff'], bi: ['#9a7bff', '#8f6bff'],
};
export const AURA_SCREEN = {
  home: [['#7a7bff', '#ff5d8f', '#4d8dff'], ['#6b6bff', '#ff4d8a', '#3d8bff']],
  food: [['#ff9a3d', '#ff5d73', '#ffc247'], ['#ff8a2a', '#ff4d6d', '#b45bff']],
  progress: [['#34c46e', '#2bb5dc', '#b5d94a'], ['#2fc46a', '#1fb0d8', '#b9e04a']],
  settings: [['#9a7bff', '#6d8bff', '#c97bff'], ['#8f6bff', '#5c7cff', '#c86bff']],
  rank: [['#ffc247', '#ff9a3d', '#ff5d73'], ['#ffb020', '#ff8a2a', '#ff4d6d']],
  summary: [['#ffc247', '#34c46e', '#ff5d73'], ['#ffb020', '#2fc46a', '#ff4d6d']],
  cardio: [['#ff5d73', '#2bb5dc', '#ff9a3d'], ['#ff4d6d', '#1fb0d8', '#ff8a2a']],   // le souffle : corail, ciel, orange
};
/** v0.10.330 · la couleur de chaque muscle (clair, sombre), la même que --m-… dans styles.css : le mannequin 3D et les boutons de la séance. */
export const HUE: Record<string, [string, string]> = {
  pecs: ['#e03e52', '#f2616f'], delts: ['#e06100', '#ee8236'], rdelt: ['#b5653a', '#cf8a62'], tri: ['#b98200', '#d4a020'], abs: ['#6a9a12', '#8db534'], quads: ['#2f9e44', '#45b862'], hams: ['#0b9a8d', '#27b3a3'],
  calves: ['#1296b8', '#33aacf'], lats: ['#2f7bf0', '#5c9dff'], back: ['#4c5fe0', '#7d8cff'], bi: ['#8b5cf6', '#a488f7'], glutes: ['#d6409f', '#e668aa'], fore: ['#b14fcf', '#cf80e6'], neck: ['#8a7f2c', '#bfb253'],
};
/** Jusqu'à 3 couleurs d'aurore pour une liste de groupes (les premiers comptent le plus). */
export function auraOf(groups, dark, fallback?) {
  const out = [];
  for (const g of groups) { const m = MUSCLES[g]; const c = m && AURA[m.c] && AURA[m.c][dark ? 1 : 0]; if (c && !out.includes(c)) out.push(c); }
  const fb = fallback || AURA_SCREEN.home[dark ? 1 : 0];
  for (const c of fb) if (out.length < 3 && !out.includes(c)) out.push(c);
  return out.slice(0, 3);
}
/** Objet en verre d'une séance : haltère (pousser ou mixte), kettlebell (tirer), disque (jambes). */
export function objOf(groups) {
  const fam = { pecs: 'push', delts: 'push', tri: 'push', lats: 'pull', back: 'pull', bi: 'pull', fore: 'pull', rdelt: 'pull', quads: 'legs', hams: 'legs', glutes: 'legs', calves: 'legs' };
  const n = { push: 0, pull: 0, legs: 0 };
  for (const g of groups) { const f = fam[MUSCLES[g]?.c]; if (f) n[f]++; }
  const best = ['pull', 'legs'].reduce((a, b) => (n[b] > n[a] ? b : a), 'push');   // à égalité : haltère
  return { push: 'haltere', pull: 'kettle', legs: 'disque' }[best];
}
export const tplGroups = (t) => (t ? [...new Set<any>(t.exercises.map((x) => groupOf(x.name)).filter(Boolean))] : []);

/** Couleurs, foyer et intensité de l'aurore pour un écran (aussi pour l'aperçu de l'onglet voisin). */
export function ambientFor(scr, dark) {
  let cols, focus = 0.86, energy = 0.32, groups = [];
  if (scr === 'session' && S.active?.kind === 'cardio') {
    cols = AURA_SCREEN.cardio[dark ? 1 : 0]; focus = 0.66; energy = S.active.run && !S.active.run.pause && !S.active.ended ? 0.7 : 0.5;
  } else if ((['home', 'train'].includes(scr) && nextTemplate()?.cardio) || (scr === 'summary' && UI.summary?.kind === 'cardio')) {
    cols = AURA_SCREEN.cardio[dark ? 1 : 0]; focus = 0.76; energy = 0.6;
  } else if (scr === 'session' && S.active) {
    const a = S.active, i = UI.open ?? a.items.findIndex((it) => !it.outcome);
    groups = [...new Set<any>(a.items.slice(Math.max(0, i)).concat(a.items).map((x) => groupOf(x.name)).filter(Boolean))];
    const now = a.items[i], h = now && HUE[MUSCLES[groupOf(now.name)]?.c]?.[dark ? 1 : 0];
    cols = auraOf(groups, dark); if (h) cols = [h, ...cols.slice(1)]; focus = 0.66; energy = 0.55;   // la couleur du muscle travaillé, à l'écran et sur le mannequin
  } else if (['home', 'train'].includes(scr)) {
    groups = tplGroups(nextTemplate());
    cols = auraOf(groups, dark); focus = 0.78; energy = 0.62;
  } else if (scr === 'summary' && UI.summary) {
    groups = [...new Set<any>((UI.summary.results || []).map((r) => groupOf(r.name)).filter(Boolean))];
    cols = auraOf(groups, dark, AURA_SCREEN.summary[dark ? 1 : 0]); focus = 0.74; energy = 0.6;
  } else cols = (AURA_SCREEN[scr] || AURA_SCREEN.settings)[dark ? 1 : 0];
  return { cols: skinCols() || cols, focus, energy, groups };
}
export const AMB = { bg: null, key: '', objs: {} };
/** v0.9.95 · téléphone un peu juste (peu de mémoire ou de cœurs, économie de données) : fond animé coupé d'office. */
export function weakDevice() {
  const n: any = typeof navigator !== 'undefined' ? navigator : {};
  return !!n.connection?.saveData || (n.deviceMemory > 0 && n.deviceMemory <= 3) || (n.hardwareConcurrency > 0 && n.hardwareConcurrency <= 4);
}
/** Fond animé allumé ? Le choix fait dans Réglages l'emporte ; sinon, coupé sur un téléphone juste ou trop lent à l'usage. */
export const fxOn = () => S.settings.fxSet ? S.settings.fx !== false : S.settings.fx !== false && !S.settings.fxSlow && !weakDevice();
/** Mesure la fluidité une fois au démarrage : sous ~22 images par seconde, on coupe (et on s'en souvient). */
let fxWatched = false;
function watchFps() {
  if (fxWatched || S.settings.fxSet || typeof requestAnimationFrame !== 'function') return;
  fxWatched = true;
  setTimeout(() => {
    const dts: number[] = []; let prev = 0;
    const tick = (t) => {
      if (document.hidden) return;   // en arrière-plan, la mesure ne veut rien dire
      if (prev) dts.push(t - prev); prev = t;
      if (dts.length < 90) { requestAnimationFrame(tick); return; }
      const med = dts.sort((a, b) => a - b)[45];
      if (med > 45 && !S.settings.fxSet) { S.settings.fxSlow = true; save(); ambient(); globalThis.dispatchEvent?.(new Event('forme:fx')); }
    };
    requestAnimationFrame(tick);
  }, 2500);
}
/** Place un objet en verre dans chaque élément [data-glass] (data-shape, data-c1/data-c2, data-spin facultatifs).
    Le canvas de chaque clé est gardé et replacé à chaque affichage : un seul contexte WebGL par objet. */
export function mountGlass(root, cols, dark, shape) {
  if (!FX.ok || !fxOn() || document.querySelector('#gate:not(.closing), #onboard:not(.closing)')) return;   // caché par l'écran du compte ou la présentation : rien à dessiner
  root.querySelectorAll('[data-glass]').forEach((slot) => {
    const key = slot.dataset.glass;
    let o = AMB.objs[key];
    const c = slot.dataset.c1 ? [slot.dataset.c1, slot.dataset.c2 || slot.dataset.c1] : cols;
    const sh = slot.dataset.shape || shape;
    if (!o) {
      const cv = document.createElement('canvas');
      cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', tr('Objet en verre : fais-le tourner du doigt'));
      slot.appendChild(cv);
      const fx = FX.glass(cv, { colors: c, dark, shape: sh, spin: slot.dataset.spin ? +slot.dataset.spin : undefined, onready: () => { cv.closest('[data-glass]')?.classList.add('has-gl'); } });
      if (!fx) { slot.classList.add('no-gl'); return; }
      o = AMB.objs[key] = { cv, fx, slot };
      // v0.10.172 : contexte perdu (iOS en arrière-plan) : l'image de secours revient au lieu d'une case vide
      cv.addEventListener('fx-lost', () => { if (AMB.objs[key]?.cv === cv) delete AMB.objs[key]; cv.closest('[data-glass]')?.classList.remove('has-gl'); cv.remove(); });
    } else {
      slot.appendChild(o.cv); o.cv.style.animation = 'none';   // v0.10.292 : déjà là : il ne s'efface plus pour réapparaître à chaque petit changement de l'écran
      o.fx.colors = c; o.fx.dark = dark; o.fx.shape = sh;
      if (slot.dataset.spin && o.slot !== slot) o.fx.spin(+slot.dataset.spin);
      o.slot = slot;
    }
    if (o.fx.ready) slot.classList.add('has-gl');
    slot.closest('.hero')?.classList.add('has-obj');
  });
}
let FX_GO = false, FX_WAIT = false, FX_NO = false, ROOT_K = '';
/** null : les couleurs écrites dans styles.css. */
export function rootColors(cols) { const k = cols ? cols.join() : ''; if (k === ROOT_K) return; ROOT_K = k; const root = document.documentElement.style; if (!cols) { ['--a1', '--a2', '--a3'].forEach((v) => root.removeProperty(v)); return; } root.setProperty('--a1', cols[0]); root.setProperty('--a2', cols[1]); root.setProperty('--a3', cols[2]); }
/** Appelée après chaque affichage (render) et à chaque changement de thème ou de minuteur. */
export function ambient() {
  if (!FX.ok || typeof document === 'undefined' || !document.body) return;
  const on = fxOn();
  document.body.classList.toggle('fx-on', on && !!AMB.bg?.ready);
  document.body.classList.toggle('fx-wait', on && !AMB.bg?.ready && !FX_NO);   // v0.10.404 : le fond animé se prépare : un fond uni, pas les halos de secours (d'autres couleurs, remplacées une demi-seconde après)
  if (!on) { if (AMB.bg) AMB.bg.energy = 0; return; }
  const dark = document.documentElement.classList.contains('dark');
  const { cols, focus, energy, groups } = ambientFor(document.body.dataset.screen || 'home', dark);
  rootColors(cols);
  // fond : le tout premier attend que la page soit affichée (contexte WebGL et programmes : du travail pour le téléphone)
  if (!FX_GO) { if (!FX_WAIT) { FX_WAIT = true; requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(() => { FX_GO = true; ambient(); mountSpin(); mountLumi(); }, 0))); } return; }
  watchFps();
  if (!AMB.bg) {
    const c = document.getElementById('fx-bg');
    AMB.bg = c ? FX.aurora(c, { host: window, colors: cols, dark, focus, energy, tint: skinCols() ? 1 : 0, multi: aurore(), scale: 0.5, seed: 12, onready: () => { document.body.classList.add('fx-on'); document.body.classList.remove('fx-wait'); } }) : null;   // seed : la même lumière à chaque ouverture
    if (!AMB.bg) { FX_NO = true; document.body.classList.remove('fx-wait'); return; }
    c.addEventListener('fx-lost', () => { AMB.bg = null; document.body.classList.remove('fx-on', 'fx-wait'); }, { once: true });
  }
  const key = cols.join() + dark;
  if (key !== AMB.key) { AMB.bg.colors = cols; AMB.key = key; }
  AMB.bg.dark = dark; AMB.bg.focus = focus; AMB.bg.energy = energy; AMB.bg.tint = skinCols() ? 1 : 0; AMB.bg.multi = aurore();
  AMB.bg.breathe = document.body.classList.contains('has-timer');
  mountGlass(document, cols, dark, objOf(groups));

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
  // (v0.9.26) le reflet des cartes ne suit plus le pointeur : inutile au doigt, source de repeints sur ordinateur
}


/* =========================================================
   Emblème en vraie 3D sur l'écran du rang (modèle icons/rangs/<rang>.bin, temps réel)
   ========================================================= */
/** Mascotte en 3D temps réel : chaque élément [data-lumi] reçoit Lumi (un seul modèle, replacé si l'élément change). */
export const LUMI = { cv: null, fx: null };
export const LUMI_COLORS = ['#ff9a7a', '#ff5d8f', '#ff6f8a'];   // corps, teinte des ombres, joues
export function mountLumi(root = document) {
  if (!FX.ok || !fxOn() || !FX_GO) return;
  const slot = root.querySelector<HTMLInputElement>('[data-lumi]');
  if (!slot) return;
  if (!LUMI.cv) {
    LUMI.cv = document.createElement('canvas'); LUMI.cv.setAttribute('aria-hidden', 'true');
    slot.appendChild(LUMI.cv);
    LUMI.fx = FX.mesh(LUMI.cv, { url: 'icons/lumi.bin', colors: LUMI_COLORS, kind: 'mascot', scale: 1.9, eyeY: 0.12, onready: () => LUMI.cv.closest('[data-lumi]')?.classList.add('has-gl'), onfail: () => { LUMI.cv.remove(); LUMI.cv = null; } });
    if (!LUMI.fx) { LUMI.cv.remove(); LUMI.cv = null; }
    // v0.10.172 : contexte perdu : Lumi redevient l'image (au lieu d'une case vide), et sera recréé au prochain affichage
    else { const cv = LUMI.cv; cv.addEventListener('fx-lost', () => { if (LUMI.cv === cv) { LUMI.cv = null; LUMI.fx = null; } cv.closest('[data-lumi]')?.classList.remove('has-gl'); cv.remove(); }); }
  } else if (LUMI.cv.parentNode !== slot) { slot.appendChild(LUMI.cv); slot.classList.add('has-gl'); }
}
export function mountSpin() {
  if (!FX.ok || !fxOn()) return;   // v0.10.122 : effets coupés → l'emblème reste une image, comme l'objet en verre et Lumi
  if (!FX_GO) return;
  const box = document.querySelector<HTMLInputElement>('.rank-spin');
  if (!box || box.dataset.ready) return;
  box.dataset.ready = '1';
  const t = +box.dataset.tier || 0;
  // v0.10.172 : un seul emblème 3D gardé et replacé (avant : un nouveau contexte WebGL à chaque ouverture de l'écran ;
  // vers la 16e, le navigateur supprimait le plus ancien, le fond animé)
  if (SPIN.cv && SPIN.t === t) { box.prepend(SPIN.cv); if (SPIN.ready) box.classList.add('spinning'); return; }
  if (SPIN.cv) { FX.drop(SPIN.cv); SPIN.cv.remove(); SPIN.cv = null; }
  const cv = document.createElement('canvas');
  cv.setAttribute('aria-hidden', 'true');
  box.prepend(cv);
  Object.assign(SPIN, { cv, t, ready: false });
  const gone = () => { if (SPIN.cv === cv) SPIN.cv = null; cv.remove(); };
  const m = FX.mesh(cv, { url: `icons/rangs/${RANK_IMG[t]}.bin`, colors: RANK_3D[t], holo: t === RANK_3D.length - 1,
    onready: () => { if (SPIN.cv === cv) SPIN.ready = true; cv.closest('.rank-spin')?.classList.add('spinning'); }, onfail: gone });
  if (!m) gone();
  else cv.addEventListener('fx-lost', () => { cv.closest('.rank-spin')?.classList.remove('spinning'); gone(); });
}
export const SPIN: { cv: HTMLCanvasElement | null, t: number, ready: boolean } = { cv: null, t: -1, ready: false };
