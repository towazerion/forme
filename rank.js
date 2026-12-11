'use strict';

/* =========================================================
   Rang (inspiré des jeux compétitifs)
   - Les points (PL) se gagnent en s'entraînant, en progressant, en mangeant et en se pesant.
   - On en perd un peu quand la semaine n'est pas complète ou que les calories ne sont pas atteintes.
   - Saisons de 3 mois : à la fin, on garde 40 % de ses points et un badge du meilleur rang atteint.
   Le rang est recalculé à partir de l'historique : rien de plus à stocker.
   Chargé avant app.js ; les fonctions utilisent ses outils (dk, addDays, S…) au moment de l'appel.
   ========================================================= */

const RANK_TIERS = [
  { name: 'Fer',          c: ['#c9ccd2', '#6b7079', '#3f434a'] },
  { name: 'Bronze',       c: ['#f0b98a', '#a8673b', '#5e3417'] },
  { name: 'Argent',       c: ['#f4f7fa', '#a9b4c0', '#5f6b78'] },
  { name: 'Or',           c: ['#fff0a8', '#e0a92a', '#8a5a08'] },
  { name: 'Platine',      c: ['#c9fff3', '#3cb7a8', '#14625a'] },
  { name: 'Émeraude',     c: ['#b6ffcf', '#1fb86a', '#0b5d33'] },
  { name: 'Diamant',      c: ['#dceaff', '#6c8ff0', '#2b3fa3'] },
  { name: 'Maître',       c: ['#f1dcff', '#a55ee6', '#55208f'] },
  { name: 'Grand Maître', c: ['#ffd3cf', '#e2474c', '#7d1218'] },
  { name: 'Challenger',   c: ['#fff6c4', '#f2c230', '#2f7fe0'] },
];
const DIV_LP = 100, TIER_LP = 400;              // 4 divisions de 100 PL par rang
const APEX = [2800, 3300, 3900];                 // seuils Maître, Grand Maître, Challenger
const ROMAN = ['IV', 'III', 'II', 'I'];
const SEASON_KEEP = 0.4;                         // part des points gardée d'une saison à l'autre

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
  if (lp >= APEX[0]) {
    const t = lp >= APEX[2] ? 9 : lp >= APEX[1] ? 8 : 7;
    const base = APEX[t - 7], next = APEX[t - 6];
    return { t, name: RANK_TIERS[t].name, div: '', label: RANK_TIERS[t].name, lpIn: lp - base, span: next ? next - base : null, apex: true };
  }
  const t = Math.floor(lp / TIER_LP), d = Math.floor((lp % TIER_LP) / DIV_LP);
  return { t, name: RANK_TIERS[t].name, div: ROMAN[d], label: `${RANK_TIERS[t].name} ${ROMAN[d]}`, lpIn: lp % DIV_LP, span: DIV_LP, apex: false };
}

/** Rang « plus haut » ? (pour détecter une promotion) */
const rankKey = (r) => r.t * 10 + (r.div ? ROMAN.indexOf(r.div) : 0);

/* ---------------- Emblèmes (SVG originaux, un par rang) ---------------- */

let embN = 0;
function emblem(t, size = 96, cls = '') {
  const id = `em${++embN}`;
  const [hi, mid, lo] = RANK_TIERS[t].c;
  const wings = t >= 2;
  const big = t >= 7;
  const feathers = t >= 7 ? 3 : t >= 4 ? 2 : 1;
  // forme du corps : bouclier (Fer → Or), gemme (Platine → Diamant), bouclier couronné (Maître et +)
  const body = t <= 3
    ? 'M50 16 L76 25 V49 C76 66 65 78 50 86 C35 78 24 66 24 49 V25 Z'
    : t <= 6
      ? 'M50 12 L77 28 V62 L50 88 L23 62 V28 Z'
      : 'M50 10 L60 20 L78 22 V50 C78 68 66 80 50 90 C34 80 22 68 22 50 V22 L40 20 Z';
  const inner = t <= 3
    ? 'M50 25 L68 31 V49 C68 61 61 70 50 76 C39 70 32 61 32 49 V31 Z'
    : t <= 6
      ? 'M50 23 L67 33 V57 L50 76 L33 57 V33 Z'
      : 'M50 22 L57 29 L69 30 V50 C69 63 61 71 50 78 C39 71 31 63 31 50 V30 L43 29 Z';
  const wing = (side) => {
    const s = side === 'L' ? 1 : -1, x = (v) => (side === 'L' ? v : 100 - v);
    let p = '';
    for (let i = 0; i < feathers; i++) {
      const o = i * (big ? 9 : 7), len = (big ? 30 : 22) - i * 5;
      p += `<path d="M${x(30)} ${44 + o * 0.6} C ${x(30 - len * 0.5)} ${40 + o}, ${x(30 - len)} ${30 + o}, ${x(30 - len - 2 * s * 0)} ${18 + o * 1.1} C ${x(30 - len * 0.55)} ${28 + o}, ${x(26)} ${32 + o * 0.8}, ${x(30)} ${34 + o * 0.7} Z" fill="url(#${id}w)" stroke="${lo}" stroke-opacity=".35" stroke-width=".8"/>`;
    }
    return p;
  };
  const crown = [3, 6, 7, 8, 9].includes(t)
    ? `<path d="M37 ${t >= 7 ? 13 : 18} L41 ${t >= 7 ? 2 : 7} L46 ${t >= 7 ? 9 : 13} L50 ${t >= 7 ? 0 : 5} L54 ${t >= 7 ? 9 : 13} L59 ${t >= 7 ? 2 : 7} L63 ${t >= 7 ? 13 : 18} Z" fill="url(#${id}b)" stroke="${lo}" stroke-width="1"/>
       <circle cx="50" cy="${t >= 7 ? 3.5 : 8}" r="2" fill="${hi}"/>` : '';
  const rays = t === 9
    ? `<g opacity=".55">${[...Array(12)].map((_, i) => `<path d="M50 50 L${50 + 48 * Math.cos((i * Math.PI) / 6 - 0.08)} ${50 + 48 * Math.sin((i * Math.PI) / 6 - 0.08)} L${50 + 48 * Math.cos((i * Math.PI) / 6 + 0.08)} ${50 + 48 * Math.sin((i * Math.PI) / 6 + 0.08)} Z" fill="${hi}"/>`).join('')}</g>` : '';
  const gem = t <= 3
    ? `<circle cx="50" cy="50" r="${6 + t}" fill="url(#${id}g)" stroke="${lo}" stroke-width="1"/>`
    : `<path d="M50 ${38 - (t - 4)} L${60 + (t - 4)} 50 L50 ${62 + (t - 4)} L${40 - (t - 4)} 50 Z" fill="url(#${id}g)" stroke="${lo}" stroke-width="1"/>
       <path d="M50 ${38 - (t - 4)} L50 ${62 + (t - 4)} M${40 - (t - 4)} 50 L${60 + (t - 4)} 50" stroke="#fff" stroke-opacity=".45" stroke-width=".8"/>`;
  return `<svg class="emblem ${cls}" width="${size}" height="${size}" viewBox="-4 -4 108 108" aria-hidden="true">
    <defs>
      <linearGradient id="${id}b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${hi}"/><stop offset=".55" stop-color="${mid}"/><stop offset="1" stop-color="${lo}"/></linearGradient>
      <linearGradient id="${id}i" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${lo}"/><stop offset="1" stop-color="${mid}"/></linearGradient>
      <linearGradient id="${id}w" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${hi}"/><stop offset="1" stop-color="${mid}"/></linearGradient>
      <radialGradient id="${id}g" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#fff"/><stop offset=".35" stop-color="${hi}"/><stop offset="1" stop-color="${t === 9 ? RANK_TIERS[9].c[2] : mid}"/></radialGradient>
      <radialGradient id="${id}h" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="${t === 9 ? RANK_TIERS[9].c[1] : mid}" stop-opacity=".5"/><stop offset="1" stop-color="${mid}" stop-opacity="0"/></radialGradient>
      <linearGradient id="${id}s" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".75"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/></linearGradient>
    </defs>
    ${t >= 4 ? `<circle cx="50" cy="52" r="50" fill="url(#${id}h)"/>` : ''}
    ${rays}
    ${wings ? wing('L') + wing('R') : ''}
    <path d="${body}" fill="url(#${id}b)" stroke="${lo}" stroke-width="1.6" stroke-linejoin="round"/>
    <path d="${inner}" fill="url(#${id}i)" opacity=".9"/>
    <path d="${inner}" fill="none" stroke="${hi}" stroke-opacity=".7" stroke-width="1.2"/>
    ${gem}
    ${crown}
    <path d="${body}" fill="url(#${id}s)"/>
  </svg>`;
}
