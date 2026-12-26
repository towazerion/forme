/* v0.10.243 · Ce qui manquait aux démos (js/demo.ts) : la charge dans la main, la machine ou le câble, et le muscle qui travaille.
   Tout est calculé d'après le mouvement (clé de la démo), le matériel du catalogue et le nom : rien à dessiner exercice par exercice. */
export type P = [number, number];
export interface Pose { h: P; n: P; p: P; k: P; f: P; k2?: P; f2?: P; e: P; w: P; e2?: P; w2?: P; t?: P }
/** Ce que demo.ts fournit : l'animation d'un attribut entre deux valeurs ('' si l'image est fixe). */
export interface Kit { a: Pose; b: Pose; still: boolean; an: (attr: string, A: string | number, B: string | number) => string; mv: (A: P, B: P) => string }

const add = (q: P, x: number, y: number): P => [q[0] + x, q[1] + y];
const r1 = (v: number) => Math.round(v * 10) / 10;

/* ---------- Pièces ---------- */
const PLATE = '<circle r="10.5" class="demo-gear"/><circle r="2.6" class="demo-dot"/>', PLATE_S = '<circle r="7.5" class="demo-gear"/><circle r="2.2" class="demo-dot"/>';
const DUMB = '<rect x="-8" y="-1.6" width="16" height="3.2" rx="1.6" class="demo-dot"/><rect x="-11" y="-5.5" width="6.5" height="11" rx="2.2" class="demo-gear"/><rect x="4.5" y="-5.5" width="6.5" height="11" rx="2.2" class="demo-gear"/>';
const DUMB_V = `<g transform="rotate(90)">${DUMB}</g>`;
const KB = '<path d="M-4.5 5.5Q-4.5 -1.5 0 -1.5T4.5 5.5" class="demo-line"/><circle cy="10.5" r="7.2" class="demo-gear"/>';
const GRIP = '<circle r="3.4" class="demo-dot"/>', ROLL = '<circle r="5" class="demo-gear"/>', PAD = '<rect x="-3" y="-8" width="6" height="16" rx="3" class="demo-gear"/>', PADH = '<rect x="-9" y="-3" width="18" height="6" rx="3" class="demo-gear"/>';
const RAIL = (x: number) => `<rect x="${r1(x) - 1.5}" y="4" width="3" height="112" rx="1.5" class="demo-prop"/>`;
const PULLEY = (x: number, y: number) => `<rect x="${x > 60 ? 113 : 1}" y="2" width="6" height="114" rx="3" class="demo-prop"/><circle cx="${x}" cy="${y}" r="3.6" class="demo-gear"/>`;
const TOP = (x: number) => `<rect x="${r1(x) - 16}" y="0" width="32" height="4" rx="2" class="demo-prop"/><circle cx="${r1(x)}" cy="4" r="3.6" class="demo-gear"/>`;

/* ---------- Pose ajustée au matériel ---------- */
const back = (q: Pose): Pose => ({ ...q, w: add(q.n, -5, -3), e: add(q.n, -11, 12) });            // barre sur le haut du dos
const front = (q: Pose): Pose => ({ ...q, w: add(q.n, 9, 1), e: add(q.n, 18, 7) });                // front squat
const goblet = (q: Pose): Pose => ({ ...q, w: add(q.n, 11, 9), e: add(q.n, 5, 20) });              // haltère contre la poitrine
const hang = (q: Pose, x = 3): Pose => ({ ...q, w: add(q.n, x, 32), e: add(q.n, x / 2, 16) });     // bras le long du corps
const ahead = (q: Pose): Pose => ({ ...q, w: add(q.n, 28, 7), e: add(q.n, 14, 6) });               // bras devant, pour l'équilibre
export function fitPose(name: string, key: string, eq: string, a: Pose, b: Pose): [Pose, Pose] {
  if (key === 'bentrow' && /smith/i.test(name)) return [{ ...a, e: [72, 68], w: [66, 84] }, { ...b, w: [65, 67] }];
  if (key === 'incpress' && /smith/i.test(name)) return [{ ...a, e: [43, 43], w: [48, 28] }, b];
  if (/^Pompes explosives/.test(name)) return [{ ...a, h: [24, 64], n: [32, 69], p: [68, 90], k: [88, 102], e: [32, 88], w: [32, 106] }, b];
  const n = name.toLowerCase(), both = (f: (q: Pose) => Pose): [Pose, Pose] => [f(a), f(b)];
  if (/^front squat/.test(n)) return both(front);
  if (key === 'boxsquat') return both(back); if (key === 'heelsquat') return both(goblet);
  if (key === 'squat') return eq === 'w' ? [hang(a), ahead(b)] : eq === 'c' || /goblet/.test(n) ? both(goblet) : eq === 'd' ? both((q) => hang(q, /sumo/.test(n) ? 8 : 3)) : /belt/.test(n) ? both(ahead) : both(back);
  if (/^(lunge|splitlunge|revlunge|bulgarian)$/.test(key) && (eq === 'b' || eq === 'm')) return both(back);
  if (key === 'calf' && (eq === 'b' || eq === 'm')) return both(back);
  if (/^good morning/.test(n)) return both(back);
  // presse inclinée : les poignées partent vers le haut ; déclinée : vers le bas
  if (key === 'chestseat' && /incliné/.test(n)) return [a, { ...b, e: [70, 49], w: [85, 42] }];
  if (key === 'chestseat' && /décliné/.test(n)) return [a, { ...b, e: [70, 63], w: [86, 70] }];
  if (key === 'flycable' && /basse/.test(n)) return [{ ...a, e: [56, 54], w: [50, 66] }, { ...b, e: [76, 38], w: [88, 28] }];
  if (key === 'flycable' && /haute/.test(n)) return [{ ...a, e: [56, 38], w: [49, 28] }, { ...b, h: [70, 30], n: [67, 41], e: [74, 56], w: [83, 68] }];
  if (key === 'hpush' && /smith/.test(n)) return [{ ...a, e: [45, 65], w: [51, 51] }, b];
  if (key === 'vpushseat' && /smith/.test(n)) return [{ ...a, w: [61, 45] }, { ...b, e: [60, 36], w: [61, 20] }];
  if (/^push press/.test(n)) return [{ ...a, h: [61, 33], n: [60, 45], p: [55, 74], k: [68, 94], e: [72, 55], w: [66, 43] }, b];
  if (/^curl poulie un bras/.test(n)) return [{ ...a, e: [55, 54], w: [51, 73] }, { ...b, e: [55, 54], w: [68, 41] }];
  if (/^pull-through/.test(n)) return [{ ...a, e: [62, 56], w: [62, 74] }, { ...b, e: [66, 73], w: [51, 82] }];
  if (/coudes ouverts/.test(n)) return [a, { ...b, e: [73, 42], w: [73, 61] }];
  if (/hexagonale/.test(n)) return [{ h: [79, 49], n: [72, 59], p: [46, 82], k: [71, 91], f: [62, 116], e: [68, 82], w: [64, 104] }, b];
  if (/roumain à la smith/.test(n)) return [{ ...a, w: [66, 72] }, b];
  if (key === 'wrist') return [{ ...a, w: [80, 78] }, { ...b, w: [80, 78] }];
  if (key === 'standpress' && /incliné/.test(n)) return [{ ...a, e: [57, 58], w: [68, 46] }, { ...b, e: [78, 36], w: [90, 24] }];
  if (key === 'calf' && /une jambe/.test(n)) return [{ ...a, k2: [65, 90], f2: [48, 103] }, { ...b, k2: [65, 82], f2: [48, 95] }];
  if (key === 'deadlift' && eq === 'c') return [{ ...a, e: [73, 79], w: [71, 95] }, b];   // la kettlebell est posée au sol
  return [a, b];
}

/* ---------- Le matériel ---------- */
/** under : derrière la silhouette ; over : devant. */
export function gearSvg(name: string, key: string, eq: string, K: Kit): { under: string; over: string } {
  const n = name.toLowerCase(), { a, b, still, an, mv } = K, smith = /smith/.test(n), out = { under: '', over: '' };
  const on = (A: P, B: P, inner: string, over = true) => { const g = `<g transform="translate(${still ? B : A})">${mv(A, B)}${inner}</g>`; if (over) out.over += g; else out.under += g; };
  const hand = (inner: string) => on(a.w, b.w, inner), at = (k: keyof Pose, inner: string, x = 0, y = 0) => on(add((a[k] || a.f) as P, x, y), add((b[k] || b.f) as P, x, y), inner);
  /** câble, élastique ou levier : d'un point fixe à un point du corps */
  const line = (from: P, k: keyof Pose, cls: string) => { const A = (a[k] || a.f) as P, B = (b[k] || b.f) as P, q = still ? B : A; out.under += `<line x1="${from[0]}" y1="${from[1]}" x2="${q[0]}" y2="${q[1]}" class="${cls}">${an('x2', A[0], B[0])}${an('y2', A[1], B[1])}</line>`; };
  const cable = (from: P, k: keyof Pose = 'w', post = true) => { if (post) out.under += PULLEY(from[0], from[1]); line(from, k, 'demo-cable'); };
  const between = (i: keyof Pose, j: keyof Pose) => { const g = (q: Pose, k: keyof Pose) => (q[k] || q.f) as P, q = still ? b : a; out.over += `<line x1="${g(q, i)[0]}" y1="${g(q, i)[1]}" x2="${g(q, j)[0]}" y2="${g(q, j)[1]}" class="demo-band">${an('x1', g(a, i)[0], g(b, i)[0])}${an('y1', g(a, i)[1], g(b, i)[1])}${an('x2', g(a, j)[0], g(b, j)[0])}${an('y2', g(a, j)[1], g(b, j)[1])}</line>`; };

  if (key === 'wrist') { const A = [a.w, [88, 84]], B = [b.w, [86, 68]]; out.over += `<polyline class="demo-arm" points="${still ? B.join(' ') : A.join(' ')}">${an('points', A.join(' '), B.join(' '))}</polyline>`; if (eq === 'e') { const q = still ? [86, 68] : [88, 84]; out.under += `<circle cx="92" cy="115" r="2.6" class="demo-dot"/><line x1="92" y1="115" x2="${q[0]}" y2="${q[1]}" class="demo-band">${an('x2', 88, 86)}${an('y2', 84, 68)}</line>`; } on([88, 84], [86, 68], eq === 'b' ? PLATE_S : eq === 'e' ? GRIP : DUMB); return out; }
  if (key === 'wring') { const r = (q: Pose) => `${q.w[0] - 7},${q.w[1] + 3} ${q.w[0] + 8},${q.w[1] - 3}`; out.over += `<polyline class="demo-bar" points="${r(still ? b : a)}">${an('points', r(a), r(b))}</polyline>`; return out; }
  if (key === 'wristturn') { hand(DUMB_V); return out; }
  if (key === 'rackpull') out.under += '<rect x="62" y="91" width="36" height="3.5" rx="1.5" class="demo-prop"/><rect x="94" y="16" width="4" height="100" rx="2" class="demo-prop"/>';
  if (eq === 'b') {
    if (/t-bar/.test(n)) { out.under += '<circle cx="8" cy="113" r="3" class="demo-dot"/>'; line([8, 113], 'w', 'demo-bar'); }
    if (key === 'hipthrust') { on(add(a.p, -2, -10), add(b.p, -2, -10), PLATE); return out; }
    if (key === 'landmine') { out.under += '<circle cx="114" cy="113" r="3" class="demo-dot"/>'; line([114, 113], 'w', 'demo-bar'); hand(PLATE_S); return out; }
    if (key === 'pinch') { on(add(a.w, 0, 9), add(b.w, 0, 9), PLATE_S); return out; }   // v0.10.318 : un disque, pas une barre
    hand(/^(curl|skull|preacher|upright|neck)/.test(key) ? PLATE_S : PLATE); return out;
  }
  if (eq === 'g' && key === 'abwheel') { hand('<circle r="6.5" class="demo-gear"/><circle r="2.2" class="demo-dot"/>'); return out; }
  if (eq === 'g' && /avec élastique/.test(n)) { line([53, 23], 'f', 'demo-band'); return out; }
  if (eq === 'w' && key === 'nordic') { on(add(a.f, -7, -7), add(b.f, -7, -7), PADH); return out; }
  if (eq === 'w' && key === 'towelrow') { line([99, 58], 'w', 'demo-bar'); return out; }
  if (eq === 'w' && key === 'towelcurl') { const q = still ? b : a; out.over += `<line x1="${q.f[0]}" y1="${q.f[1] + 3}" x2="${q.w[0]}" y2="${q.w[1]}" class="demo-bar">${an('x1', a.f[0], b.f[0])}${an('y1', a.f[1] + 3, b.f[1] + 3)}${an('x2', a.w[0], b.w[0])}${an('y2', a.w[1], b.w[1])}</line>`; return out; }
  if (eq === 'd') {
    if (key === 'renegade') at('w2', DUMB);
    if (key === 'latraise' || key === 'latseat') { hand(DUMB); at('w2', DUMB); return out; }
    if (key === 'hipthrust' || key === 'bridge') { on(add(a.p, -2, -9), add(b.p, -2, -9), DUMB); return out; }
    if (key === 'seatcalf') { at('k', DUMB, -4, -8); return out; }
    hand(/goblet|sumo|pullover|nuque/.test(n) ? DUMB_V : DUMB); return out;
  }
  if (eq === 'c') { hand(KB); return out; }
  if (eq === 'e') {
    const band = (from: P, k: keyof Pose = 'w') => { out.under += `<circle cx="${from[0]}" cy="${from[1]}" r="2.6" class="demo-dot"/>`; line(from, k, 'demo-band'); };
    if (/^neckband/.test(key)) { band(key === 'neckbandback' ? [116, 25] : [4, 25], 'h'); return out; }
    if (key === 'latraise') { band([60, 114]); band([60, 114], 'w2'); at('w2', GRIP); hand(GRIP); return out; }
    if (key === 'abduct') between('k', 'k2'); else if (key === 'latwalk') between('k', 'k2'); else if (key === 'clam') between('k', 'k2'); else if (key === 'kickback') between('f', 'f2');
    else if (key === 'vpull') { out.under += TOP(62); band([62, 4]); } else if (/^(pushdown|pullover)$/.test(key)) band([92, 3]);
    else if (key === 'facepull') band([116, 32]); else if (key === 'standrow') band([116, 54]); else if (key === 'rotator') band([112, 58]); else if (key === 'vpush') band([a.f[0] + 9, 114]); else if (key === 'overtri') band([a.f[0] - 6, 114]);
    else if (key === 'flycable' || key === 'standpress') band([5, 46]); else if (key === 'standfly') between('w', 'w2');
    else if (key === 'pallof') band([116, 50]); else if (key === 'hpull' || key === 'floorrow') { band([a.f[0] + 2, a.f[1] - 2]); } else band([a.f[0] + 1, 114]);
    if (key === 'standfly') at('w2', GRIP); if (!/^(abduct|latwalk|clam|kickback)$/.test(key)) hand(GRIP); return out;
  }
  if (eq !== 'm') return out;

  // machines guidées par un rail
  if (smith) {
    if (key === 'hipthrust') { out.under += RAIL(b.p[0] - 2); on(add(a.p, -2, -10), add(b.p, -2, -10), PLATE); } else { out.under += RAIL((a.w[0] + b.w[0]) / 2); hand(PLATE); }
    return out;
  }
  // poulies et câbles
  const low = /basse|kickback|adduction|abduction|curl poulie|élévations/.test(n) && !/vis-à-vis|haute/.test(n);
  switch (key) {
    case 'vpull': out.under += TOP(a.w[0]); line([a.w[0], 4], 'w', 'demo-cable'); if (/assist/.test(n)) at('k', PADH, -4, 5); hand(GRIP); return out;
    case 'highrow': case 'facepull': cable([114, key === 'highrow' ? 16 : 32]); hand(GRIP); return out;
    case 'hpull': cable([114, 64]); out.under += '<rect x="97" y="74" width="4" height="26" rx="2" class="demo-prop"/>'; if (/appui pectoral/.test(n)) at('n', PAD, 9, 12); hand(GRIP); return out;
    case 'pushdown': if (/machine/.test(n)) line([62, 58], 'w', 'demo-bar'); else cable([92, 4], 'w', false), out.under += TOP(92); hand(GRIP); return out;
    case 'chop': out.under += TOP(104); line([104, 4], 'w', 'demo-cable'); hand(GRIP); return out;
    case 'pullover': out.under += TOP(100); line([100, 4], 'w', 'demo-cable'); hand(GRIP); return out;
    case 'kneelcrunch': line([67, 24], 'w', 'demo-cable'); hand(GRIP); return out;
    case 'curl': cable([/un bras/.test(n) ? 6 : 114, 112]); hand(GRIP); return out;
    case 'latseat': case 'latraise': if (/machine/.test(n)) { at('e', PAD, -4, 0); at('e2', PAD, 4, 0); } else { cable([114, 112]); hand(GRIP); } return out;
    case 'raise': cable([6, 112]); hand(GRIP); return out;
    case 'overtri': cable([6, 112]); hand(GRIP); return out;
    case 'flycable': cable([6, low ? 112 : /haute/.test(n) ? 8 : 36]); hand(GRIP); return out;
    case 'standpress': cable([6, 46]); hand(GRIP); return out;
    case 'pallof': cable([114, 52], 'w2'); hand(GRIP); return out;
    case 'standfly': cable([114, 41]); cable([6, 41], 'w2'); hand(GRIP); at('w2', GRIP); return out;
    case 'rotator': cable([114, 58]); hand(GRIP); return out;
    case 'kickback': if (/machine/.test(n)) at('f2', PAD, -3, 0); else { cable([114, 112], 'f2'); at('f2', GRIP); } return out;
    case 'standabd': cable([6, 112], 'f'); at('f', GRIP); return out;
    case 'standadd': cable([114, 112], 'f2'); at('f2', GRIP); return out;
    case 'hinge': cable([4, 108]); hand(GRIP); return out;
  }
  // machines assises ou guidées
  switch (key) {
    case 'chestseat': out.under += '<polygon points="40,86 46,86 48,40 42,40" class="demo-prop"/>'; line([72, 8], 'w', 'demo-bar'); hand(GRIP); return out;
    case 'vpushseat': line([24, 40], 'w', 'demo-bar'); hand(GRIP); return out;
    case 'dipseat': out.under += '<polygon points="34,86 40,86 41,40 35,40" class="demo-prop"/>'; line([22, 92], 'w', 'demo-bar'); hand(GRIP); return out;
    case 'flyseat': case 'revfly': hand(PAD); at('w2', PAD); return out;
    case 'seattwist': at('e', PAD, -4, 0); at('e2', PAD, 4, 0); return out;
    case 'triseat': out.under += '<polygon points="52,72 57,67 72,76 68,82" class="demo-prop"/>'; line([62, 68], 'w', 'demo-bar'); hand(ROLL); return out;
    case 'pullassist': out.under += '<rect x="24" y="24" width="4" height="92" rx="2" class="demo-prop"/>'; on(add(a.k, -8, 7), add(b.k, -8, 7), '<rect x="-28" y="-2.5" width="40" height="6" rx="3" class="demo-gear"/>'); return out;
    case 'hack': { const pad = '<g transform="rotate(-20.7)"><rect x="-10" y="-2" width="5" height="38" rx="2.5" class="demo-gear"/><rect x="-6" y="-7" width="15" height="5" rx="2.5" class="demo-gear"/></g>'; on(a.n, b.n, pad); return out; }
    case 'hpress': on(add(a.f, 4, -2), add(b.f, 4, -2), '<rect x="-1" y="-17" width="5.5" height="34" rx="2.5" class="demo-gear"/><rect x="0" y="17" width="3" height="12" class="demo-dot"/>'); return out;
    case 'preacher': line([a.e[0], a.e[1]], 'w', 'demo-bar'); hand(PLATE_S); return out;
    case 'legext': out.under += '<polygon points="34,86 40,86 41,42 35,42" class="demo-prop"/>'; on(add(a.f, 7, -6), add(b.f, -4, -8), ROLL); return out;
    case 'legcurl': out.under += '<polygon points="34,86 40,86 41,42 35,42" class="demo-prop"/>'; on(add(a.f, -4, 6), add(b.f, -8, -4), ROLL); return out;
    case 'pronecurlleg': on(add(a.f, -4, -8), add(b.f, -8, 4), ROLL); return out;
    case 'standcurl': out.under += '<rect x="70" y="58" width="4" height="58" rx="2" class="demo-prop"/><rect x="64" y="74" width="10" height="16" rx="4" class="demo-prop"/>'; on(add(a.f, -7, -5), add(b.f, 5, -7), ROLL); return out;
    case 'legpress': case 'presscalf': out.under += '<polygon points="14,72 20,68 50,108 44,112" class="demo-prop"/><rect x="38" y="106" width="28" height="6" rx="3" class="demo-prop"/><line x1="70" y1="104" x2="114" y2="60" class="demo-bar"/>'; on(key === 'presscalf' ? [96, 72] : add(a.f, 4, -1), key === 'presscalf' ? [105, 67] : add(b.f, 4, -1), '<g transform="rotate(22)"><rect x="-1" y="-17" width="5.5" height="32" rx="2.5" class="demo-gear"/></g>'); return out;
    case 'squat': if (/belt/.test(n)) { line([(a.p[0] + b.p[0]) / 2, 112], 'p', 'demo-cable'); on([(a.p[0] + b.p[0]) / 2, 110], [(a.p[0] + b.p[0]) / 2, 110], PLATE_S, false); return out; } out.under += RAIL(43); at('n', PAD, -8, 14); at('n', PADH, 1, -5); return out;
    case 'calf': at('n', PADH, 1, -6); out.under += RAIL(40); return out;
    case 'seatcalf': at('k', PADH, -4, -7); return out;
    case 'hipthrust': at('p', PADH, -2, -9); return out;
    case 'abduct': case 'adduct': { const s = key === 'abduct' ? 6 : -6; at('k', PAD, -s, 0); at('k2', PAD, s, 0); return out; }
    case 'seatcrunch': out.under += '<polygon points="34,86 40,86 41,42 35,42" class="demo-prop"/>'; at('w', PADH, 0, 4); return out;
    case 'backseat': on(add(a.n, -10, 0), add(b.n, -8, 8), PAD); return out;
    case 'shrug': hand(PLATE_S); return out;
  }
  return out;
}

/* ---------- Le muscle qui travaille ---------- */
/** Silhouettes à plat ventre, tête à gauche : la poitrine est en bas. */
const PRONE = new Set(['pikeup', 'pikedown', 'sidehold', 'sideknee', 'sideplank', 'copenhagen', 'pushup', 'decpush', 'incpush', 'kneepush', 'plank', 'kneeplank', 'climber', 'taps', 'renegade', 'superman', 'ytw', 'pronepull', 'pronecurlleg', 'pike', 'burpee', 'wallpush', 'invrow']);
/** Démos vues de face : pas d'avant ni d'arrière. */
export const FACE = new Set(['flyseat', 'revfly', 'standfly', 'pallof', 'chop', 'seattwist', 'rotator', 'abduct', 'adduct', 'sidelunge', 'standabd', 'standadd', 'latwalk', 'sidebend', 'latraise', 'latseat', 'neckside', 'neckbandside']);
export function workSvg(group: string, color: string, name: string, key: string, K: Kit): string {
  const flip = PRONE.has(key) && key !== 'wallpush' && key !== 'invrow' ? -1 : 1, flat = FACE.has(key), n = name.toLowerCase();
  /** morceau de membre, de t0 à t1, décalé vers l'avant (+) ou l'arrière (−) du corps */
  const cut = (q: Pose, i: keyof Pose, j: keyof Pose, t0: number, t1: number, off: number) => {
    const A = (q[i] || q.k) as P, B = (q[j] || q.f) as P, dx = B[0] - A[0], dy = B[1] - A[1], L = Math.hypot(dx, dy) || 1, o = flat ? 0 : off * flip, nx = (dy / L) * o, ny = (-dx / L) * o;
    return [t0, t1].map((t) => `${r1(A[0] + dx * t + nx)},${r1(A[1] + dy * t + ny)}`).join(' ');
  };
  const seg = (i: keyof Pose, j: keyof Pose, t0: number, t1: number, off: number, w: number) => { const A = cut(K.a, i, j, t0, t1, off), B = cut(K.b, i, j, t0, t1, off); return `<polyline class="demo-work" style="stroke:${color};stroke-width:${w}" points="${K.still ? B : A}">${K.an('points', A, B)}</polyline>`; };
  const dot = (i: keyof Pose, j: keyof Pose, t: number, off: number, r: number) => { const A = cut(K.a, i, j, t, t, off).split(' ')[0].split(','), B = cut(K.b, i, j, t, t, off).split(' ')[0].split(','), q = K.still ? B : A; return `<circle class="demo-work-dot" style="fill:${color}" r="${r}" cx="${q[0]}" cy="${q[1]}">${K.an('cx', A[0], B[0])}${K.an('cy', A[1], B[1])}</circle>`; };
  const two = !!K.a.k2;
  switch (group) {
    case 'Pectoraux': return seg('n', 'p', 0.12, 0.42, 3, 6);
    case 'Dos (tirage vertical)': return seg('n', 'p', 0.2, 0.62, -3, 6);
    case 'Dos (tirage horizontal)': return /lombaires/.test(n) ? seg('n', 'p', 0.6, 0.95, -3, 6) : seg('n', 'p', 0.06, 0.5, -3, 6);
    case 'Épaules': return dot('n', 'e', flat ? 0.3 : 0.12, 0, 4.8) + (flat && K.a.e2 && key !== 'rotator' && !/poulie/.test(n) ? dot('n', 'e2', 0.3, 0, 4.8) : '');
    case 'Arrière d\'épaule': return dot('n', 'e', flat ? 0.3 : 0.12, -1, 4.8) + (flat && K.a.e2 ? dot('n', 'e2', 0.3, 0, 4.8) : '');
    case 'Abdos': return seg('n', 'p', 0.45, 0.92, 3, 6);
    case 'Avant-bras': return seg('e', 'w', 0.08, 0.7, 1.4, 5);
    case 'Cou': return seg('n', 'h', -0.12, 0.42, 0, 6);
    case 'Biceps': return seg('n', 'e', 0.3, 0.88, 1.4, 5);
    case 'Triceps': return seg('n', 'e', 0.25, 0.9, -1.4, 5);
    case 'Quadriceps': return seg('p', 'k', 0.18, 0.86, 1.8, 6) + (flat && two ? seg('p', 'k2', 0.18, 0.86, 0, 6) : '');
    case 'Ischios': if (/lombaires|superman/.test(n)) return seg('n', 'p', 0.55, 0.95, -3, 6) + dot('p', 'k', 0.02, -3, 6); return seg('p', 'k', 0.2, 0.9, -1.8, 6);
    case 'Fessiers': if (/^adduct/.test(n) && two) return (key === 'standadd' ? '' : seg('p', 'k', 0.2, 0.85, 0, 5)) + (key === 'sideadd' ? '' : seg('p', 'k2', 0.2, 0.85, 0, 5)); if (flat) { const hip = (x: number) => { const A = add(K.a.p, x, -1), B = add(K.b.p, x, -1), q = K.still ? B : A; return `<circle class="demo-work-dot" style="fill:${color}" r="5" cx="${q[0]}" cy="${q[1]}">${K.an('cx', A[0], B[0])}${K.an('cy', A[1], B[1])}</circle>`; }; return hip(6) + (key === 'standabd' ? '' : hip(-6)); } return key === 'kickback' ? dot('p', 'k2', 0.06, -3, 7) : dot('p', 'k', 0.02, flat ? 0 : -3, 7);
    case 'Mollets': return /pointes/.test(n) ? seg('k', 'f', 0.15, 0.7, 1.6, 5) : seg('k', 'f', 0.1, 0.62, -1.6, 5.5);
  }
  return '';
}
