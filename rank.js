'use strict';

/* =========================================================
   Rang
   - Les points se gagnent en s'entraînant, en progressant, en mangeant et en se pesant.
   - On en perd un peu quand la semaine n'est pas complète ou que les calories ne sont pas atteintes.
   - Saisons de 3 mois : à la fin, on garde 40 % de ses points et un badge du meilleur rang atteint.
   - 5 rangs (Bronze → Diamant) de 3 niveaux (III → I), puis Élite.
   Le rang est recalculé à partir de l'historique : rien de plus à stocker.
   Chargé avant app.js ; les fonctions utilisent ses outils (dk, addDays, S…) au moment de l'appel.
   ========================================================= */

const RANK_TIERS = [
  { name: 'Bronze',  c: ['#f6c9a0', '#b4733f', '#5e3417'] },
  { name: 'Argent',  c: ['#f7f9fb', '#a9b4c0', '#56626f'] },
  { name: 'Or',      c: ['#fff1a8', '#e2aa25', '#8a5a08'] },
  { name: 'Platine', c: ['#d4fff5', '#3fbcab', '#12605a'] },
  { name: 'Diamant', c: ['#e2edff', '#6c8ff0', '#2b3fa3'] },
  { name: 'Élite',   c: ['#ffe3f6', '#b84fe0', '#4a1680'] },
];
const DIV_LP = 100, TIER_LP = 300;   // 3 niveaux de 100 points par rang
const ELITE = RANK_TIERS.length - 1, ELITE_LP = ELITE * TIER_LP;   // Élite : 1500 points
const ROMAN = ['III', 'II', 'I'];
const SEASON_KEEP = 0.4;             // part des points gardée d'une saison à l'autre
/** Barème : visible dans l'écran Rang. */
const PTS = {
  session: 20,      // séance validée (1 par jour)
  progress: 3,      // par exercice qui progresse (reps ou charge)
  record: 10,       // par record battu
  weekFull: 25,     // semaine complète
  weekMiss: -15,    // par séance manquante dans la semaine
  kcalOk: 5, kcalMid: 2, kcalNo: -5,
  weigh: 2,         // pesée du jour
};

const addMonths = (k, n) => { const d = fromKey(k); d.setMonth(d.getMonth() + n); return dk(d); };

function seasonList(upto = dk()) {
  const out = [];
  let start = S.settings.seasonStart || dk();
  for (let n = 1; start <= upto; n++) { const end = addMonths(start, 3); out.push({ n, start, end }); start = end; }
  return out;
}

/** Tous les gains et pertes d'une saison [start, end), dans l'ordre. */
function seasonEvents(s, today = dk()) {
  const ev = [];
  const inS = (d) => d >= s.start && d < s.end && d <= today;
  const seenDay = new Set();
  for (const ss of S.sessions) {
    if (!inS(ss.date) || seenDay.has(ss.date)) continue;
    seenDay.add(ss.date);
    ev.push({ date: ss.date, pts: PTS.session, label: `Séance ${ss.name}`, kind: 'session' });
    const ups = ss.results.filter((r) => r.next === 'weight' || r.next === 'reps').length;
    if (ups) ev.push({ date: ss.date, pts: ups * PTS.progress, label: `${ups} progression${ups > 1 ? 's' : ''}`, kind: 'progress' });
    const recs = ss.results.filter((r) => r.record).length;
    if (recs) ev.push({ date: ss.date, pts: recs * PTS.record, label: `${recs} record${recs > 1 ? 's' : ''}`, kind: 'record' });
  }
  for (const [d, v] of Object.entries(foodMap())) {
    if (!inS(d)) continue;
    ev.push({ date: d, pts: { ok: PTS.kcalOk, mid: PTS.kcalMid, no: PTS.kcalNo }[v], label: { ok: 'Calories atteintes', mid: 'Calories presque', no: 'Calories manquées' }[v], kind: 'food' });
  }
  for (const w of S.weights) if (inS(w.date)) ev.push({ date: w.date, pts: PTS.weigh, label: 'Pesée', kind: 'weigh' });
  // Semaines entières (lundi → dimanche) terminées, comprises dans la saison
  for (let ws = weekStart(s.start); ws < s.end; ws = addDays(ws, 7)) {
    const we = addDays(ws, 6);
    if (ws < s.start || addDays(ws, 7) > s.end || we >= today) continue;
    const n = new Set(S.sessions.filter((x) => x.date >= ws && x.date <= we).map((x) => x.date)).size;
    const goal = S.settings.perWeek;
    ev.push(n >= goal
      ? { date: we, pts: PTS.weekFull, label: `Semaine complète (${n}/${goal})`, kind: 'week' }
      : { date: we, pts: (goal - n) * PTS.weekMiss, label: `Semaine incomplète (${n}/${goal})`, kind: 'week' });
  }
  return ev.sort((a, b) => a.date.localeCompare(b.date));
}

/** État du rang : saison en cours, points, pic, historique des saisons. */
function rankState(today = dk()) {
  let carry = 0;
  const past = [];
  let cur = null;
  for (const s of seasonList(today)) {
    let lp = carry, peak = carry;
    const ev = seasonEvents(s, today);
    for (const e of ev) { lp = Math.max(0, lp + e.pts); e.after = lp; peak = Math.max(peak, lp); }
    if (s.end <= today) { past.push({ ...s, lp, peak }); carry = Math.floor(lp * SEASON_KEEP); }
    else cur = { ...s, lp, peak, ev, startLp: carry };
  }
  return { ...cur, past };
}

/** Rang correspondant à un total de points. */
function rankOf(lp) {
  if (lp >= ELITE_LP) return { t: ELITE, name: 'Élite', div: '', label: 'Élite', lpIn: lp - ELITE_LP, span: null, apex: true };
  const t = Math.floor(lp / TIER_LP), d = Math.floor((lp % TIER_LP) / DIV_LP);
  return { t, name: RANK_TIERS[t].name, div: ROMAN[d], label: `${RANK_TIERS[t].name} ${ROMAN[d]}`, lpIn: lp % DIV_LP, span: DIV_LP, apex: false };
}

/** Rang « plus haut » ? (pour détecter une promotion) */
const rankKey = (r) => r.t * 10 + (r.div ? ROMAN.indexOf(r.div) : 0);

/** Palier suivant (null tout en haut). */
function nextRank(r) {
  if (r.apex) return null;
  if (r.div !== 'I') return `${r.name} ${ROMAN[ROMAN.indexOf(r.div) + 1]}`;
  return r.t + 1 === ELITE ? 'Élite' : `${RANK_TIERS[r.t + 1].name} III`;
}
/* ---------------- Emblèmes (SVG originaux, un par rang) ---------------- */

let embN = 0;
/* Médaille : ruban + corps qui s'enrichit avec le rang.
   Bronze : médaille ronde · Argent : + lauriers · Or : + étoile dorée et lauriers pleins
   Platine : médaille à 8 pans · Diamant : gemme taillée · Élite : gemme couronnée avec rayons */
function emblem(t, size = 96, cls = '') {
  const id = `em${++embN}`;
  const [hi, mid, lo] = RANK_TIERS[t].c;
  const ribbon = `<path d="M34 8 L46 8 L56 44 L44 44 Z" fill="${lo}" opacity=".9"/><path d="M66 8 L54 8 L44 44 L56 44 Z" fill="${mid}"/>
    <path d="M34 8 L46 8 L48 14 L36 14 Z M66 8 L54 8 L52 14 L64 14 Z" fill="#fff" opacity=".25"/>`;
  const cx = 50, cy = 60;
  const poly = (n, r, rot = 0) => [...Array(n)].map((_, i) => { const a = rot + (i * 2 * Math.PI) / n; return `${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`; }).join(' ');
  let body, inner;
  if (t <= 2) { body = `<circle cx="${cx}" cy="${cy}" r="27"/>`; inner = `<circle cx="${cx}" cy="${cy}" r="20"/>`; }
  else if (t === 3) { body = `<polygon points="${poly(8, 29, Math.PI / 8)}"/>`; inner = `<polygon points="${poly(8, 21, Math.PI / 8)}"/>`; }
  else { const g = (s) => `<polygon points="${cx - 24 * s},${cy - 10 * s} ${cx - 12 * s},${cy - 24 * s} ${cx + 12 * s},${cy - 24 * s} ${cx + 24 * s},${cy - 10 * s} ${cx},${cy + 28 * s}"/>`; body = g(1.08); inner = g(0.72); }
  const fill = (el, f, extra = '') => el.replace('/>', ` fill="${f}" ${extra}/>`);
  const leaf = (side, i) => {
    // feuilles posées le long du bord, légèrement inclinées vers le haut, comme une couronne de laurier
    const phi = -45 + i * 24, R = 33;
    const th = side === 'L' ? 180 - phi : phi;
    const x = cx + R * Math.cos(th * Math.PI / 180), y = cy + R * Math.sin(th * Math.PI / 180);
    const rot = th + (side === 'L' ? -25 : 25);
    return `<ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="2.7" ry="6.4" transform="rotate(${rot.toFixed(0)} ${x.toFixed(1)} ${y.toFixed(1)})" fill="${t >= 2 ? `url(#${id}b)` : mid}" stroke="${lo}" stroke-width=".5" stroke-opacity=".5"/>`;
  };  const laurel = t >= 1 && t <= 3 ? ['L', 'R'].map((s) => [0, 1, 2, 3, 4].slice(0, t === 1 ? 3 : 5).map((i) => leaf(s, i)).join('')).join('') : '';
  const star = (r, f) => `<polygon points="${[...Array(10)].map((_, i) => { const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? r * 0.45 : r; return `${(cx + rr * Math.cos(a)).toFixed(1)},${(cy + rr * Math.sin(a)).toFixed(1)}`; }).join(' ')}" fill="${f}" stroke="${lo}" stroke-width=".8"/>`;
  const facets = t >= 4 ? `<path d="M${cx - 26} ${cy - 11} H${cx + 26} M${cx - 13} ${cy - 26} L${cx - 6} ${cy - 11} L${cx} ${cy + 30} L${cx + 6} ${cy - 11} L${cx + 13} ${cy - 26}" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="1"/>` : '';
  const center = t >= 4 ? facets : star(t === 0 ? 9 : t === 1 ? 10 : 12, t === 2 ? '#fff6c9' : `url(#${id}g)`);
  const crown = t === ELITE ? `<path d="M37 34 L41 22 L46 29 L50 18 L54 29 L59 22 L63 34 Z" fill="#ffd34d" stroke="#8a5a08" stroke-width="1"/><circle cx="50" cy="19" r="2" fill="#fff6c9"/>` : '';
  const rays = t >= 4 ? `<g opacity="${t === ELITE ? .6 : .35}">${[...Array(12)].map((_, i) => { const a1 = (i * Math.PI) / 6 - 0.07, a2 = a1 + 0.14; return `<path d="M${cx} ${cy} L${cx + 48 * Math.cos(a1)} ${cy + 48 * Math.sin(a1)} L${cx + 48 * Math.cos(a2)} ${cy + 48 * Math.sin(a2)} Z" fill="${hi}"/>`; }).join('')}</g>` : '';
  return `<svg class="emblem ${cls}" width="${size}" height="${size}" viewBox="0 0 100 100" aria-hidden="true">
    <defs>
      <linearGradient id="${id}b" x1="0" y1="0" x2=".3" y2="1"><stop offset="0" stop-color="${hi}"/><stop offset=".55" stop-color="${mid}"/><stop offset="1" stop-color="${lo}"/></linearGradient>
      <linearGradient id="${id}i" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${mid}"/><stop offset="1" stop-color="${hi}"/></linearGradient>
      <radialGradient id="${id}g" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#fff"/><stop offset=".4" stop-color="${hi}"/><stop offset="1" stop-color="${mid}"/></radialGradient>
      <linearGradient id="${id}s" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".7"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/></linearGradient>
    </defs>
    ${rays}
    ${t === ELITE ? '' : ribbon}
    ${laurel}
    ${fill(body, `url(#${id}b)`, `stroke="${lo}" stroke-width="1.4" stroke-linejoin="round"`)}
    ${fill(inner, `url(#${id}i)`, 'opacity=".85"')}
    ${fill(inner, 'none', `stroke="${hi}" stroke-opacity=".8" stroke-width="1.1"`)}
    ${center}
    ${crown}
    ${fill(body, `url(#${id}s)`)}
  </svg>`;
}