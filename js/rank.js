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
/* Emblèmes : bouclier puis gemme, avec ailes et couronne qui grandissent avec le rang.
   Bronze : bouclier · Argent : + ailes · Or : + couronne · Platine : gemme ailée
   Diamant : gemme ailée couronnée · Élite : grand bouclier couronné, ailes déployées et rayons.
   div (III, II, I) : 1 à 3 chevrons sous l'emblème. */
const EMB = [
  { body: 'shield', wings: 0, crown: 0 },
  { body: 'shield', wings: 1, crown: 0 },
  { body: 'shield', wings: 2, crown: 1 },
  { body: 'gem',    wings: 2, crown: 0, halo: 1 },
  { body: 'gem',    wings: 3, crown: 1, halo: 1 },
  { body: 'royal',  wings: 3, crown: 2, halo: 1, rays: 1 },
];
function emblem(t, size = 96, cls = '', div = '') {
  const id = `em${++embN}`, E = EMB[t] || EMB[0];
  const [hi, mid, lo] = RANK_TIERS[t].c;
  const big = E.wings >= 3;
  const body = {
    shield: 'M50 16 L76 25 V49 C76 66 65 78 50 86 C35 78 24 66 24 49 V25 Z',
    gem: 'M50 12 L77 28 V62 L50 88 L23 62 V28 Z',
    royal: 'M50 12 L60 21 L78 23 V50 C78 68 66 80 50 90 C34 80 22 68 22 50 V23 L40 21 Z',
  }[E.body];
  const inner = {
    shield: 'M50 25 L68 31 V49 C68 61 61 70 50 76 C39 70 32 61 32 49 V31 Z',
    gem: 'M50 23 L67 33 V57 L50 76 L33 57 V33 Z',
    royal: 'M50 23 L57 30 L69 31 V50 C69 63 61 71 50 78 C39 71 31 63 31 50 V31 L43 30 Z',
  }[E.body];
  const wing = (side) => {
    const x = (v) => (side === 'L' ? v : 100 - v);
    let p = '';
    for (let i = 0; i < E.wings; i++) {
      const o = i * (big ? 9 : 7.5), len = (big ? 31 : 24) - i * 5;
      p += `<path d="M${x(30)} ${44 + o * 0.6} C ${x(30 - len * 0.5)} ${40 + o}, ${x(30 - len)} ${30 + o}, ${x(30 - len)} ${18 + o * 1.1} C ${x(30 - len * 0.55)} ${28 + o}, ${x(26)} ${32 + o * 0.8}, ${x(30)} ${34 + o * 0.7} Z" fill="url(#${id}w)" stroke="${lo}" stroke-opacity=".4" stroke-width=".8"/>`;
    }
    return p;
  };
  const cy = E.crown === 2 ? 2 : 7;
  const crown = E.crown
    ? `<path d="M37 ${cy + 11} L41 ${cy} L46 ${cy + 7} L50 ${cy - 2} L54 ${cy + 7} L59 ${cy} L63 ${cy + 11} Z" fill="url(#${id}c)" stroke="#8a5a08" stroke-width="1" stroke-linejoin="round"/>
       <circle cx="50" cy="${cy}" r="2.1" fill="#fff6c9"/><circle cx="41" cy="${cy + 1.5}" r="1.3" fill="#fff6c9"/><circle cx="59" cy="${cy + 1.5}" r="1.3" fill="#fff6c9"/>` : '';
  const rays = E.rays
    ? `<g opacity=".55">${[...Array(12)].map((_, i) => { const a = (i * Math.PI) / 6; return `<path d="M50 50 L${(50 + 50 * Math.cos(a - 0.08)).toFixed(1)} ${(50 + 50 * Math.sin(a - 0.08)).toFixed(1)} L${(50 + 50 * Math.cos(a + 0.08)).toFixed(1)} ${(50 + 50 * Math.sin(a + 0.08)).toFixed(1)} Z" fill="${hi}"/>`; }).join('')}</g>` : '';
  const k = t; // la pierre centrale grossit avec le rang
  const gem = E.body === 'shield'
    ? `<circle cx="50" cy="50" r="${7 + k}" fill="url(#${id}g)" stroke="${lo}" stroke-width="1"/><circle cx="${47 - k * 0.3}" cy="${47 - k * 0.3}" r="${2 + k * 0.3}" fill="#fff" opacity=".7"/>`
    : `<path d="M50 ${37 - k} L${61 + k} 50 L50 ${63 + k} L${39 - k} 50 Z" fill="url(#${id}g)" stroke="${lo}" stroke-width="1"/>
       <path d="M50 ${37 - k} L50 ${63 + k} M${39 - k} 50 L${61 + k} 50" stroke="#fff" stroke-opacity=".5" stroke-width=".8"/>`;
  const n = { III: 1, II: 2, I: 3 }[div] || 0;
  const chevrons = n ? [...Array(n)].map((_, i) => { const y = 90 + i * 4.2; return `<path d="M42 ${y} L50 ${y + 3.6} L58 ${y}" fill="none" stroke="${mid}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>`; }).join('') : '';
  return `<svg class="emblem ${cls}" width="${size}" height="${size}" viewBox="-4 -4 108 ${n ? 116 : 108}" aria-hidden="true">
    <defs>
      <linearGradient id="${id}b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${hi}"/><stop offset=".55" stop-color="${mid}"/><stop offset="1" stop-color="${lo}"/></linearGradient>
      <linearGradient id="${id}i" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${lo}"/><stop offset="1" stop-color="${mid}"/></linearGradient>
      <linearGradient id="${id}w" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${hi}"/><stop offset="1" stop-color="${mid}"/></linearGradient>
      <linearGradient id="${id}c" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff2a8"/><stop offset="1" stop-color="#e2a925"/></linearGradient>
      <radialGradient id="${id}g" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#fff"/><stop offset=".35" stop-color="${hi}"/><stop offset="1" stop-color="${mid}"/></radialGradient>
      <radialGradient id="${id}h" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="${mid}" stop-opacity=".5"/><stop offset="1" stop-color="${mid}" stop-opacity="0"/></radialGradient>
      <linearGradient id="${id}s" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".75"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/></linearGradient>
    </defs>
    ${E.halo ? `<circle cx="50" cy="52" r="50" fill="url(#${id}h)"/>` : ''}
    ${rays}
    ${wing('L')}${wing('R')}
    <path d="${body}" fill="url(#${id}b)" stroke="${lo}" stroke-width="1.6" stroke-linejoin="round"/>
    <path d="${inner}" fill="url(#${id}i)" opacity=".9"/>
    <path d="${inner}" fill="none" stroke="${hi}" stroke-opacity=".75" stroke-width="1.2"/>
    ${gem}
    ${crown}
    <path d="${body}" fill="url(#${id}s)"/>
    ${chevrons}
  </svg>`;
}