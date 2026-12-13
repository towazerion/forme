import { S, addDays, dk, foodMap, fromKey, weekStart } from './core.ts';


/* =========================================================
   Rang
   - Les points se gagnent en s'entraînant, en progressant, en mangeant et en se pesant.
   - On en perd un peu quand la semaine n'est pas complète ou que les calories ne sont pas atteintes.
   - Saisons de 3 mois : à la fin, on garde 40 % de ses points et un badge du meilleur rang atteint.
   - 5 rangs (Bronze → Diamant) de 3 niveaux (III → I), puis Élite.
   Le rang est recalculé à partir de l'historique : rien de plus à stocker.
   Chargé avant app.ts ; les fonctions utilisent ses outils (dk, addDays, S…) au moment de l'appel.
   ========================================================= */

export const RANK_TIERS = [
  { name: 'Bronze',  c: ['#f6c9a0', '#b4733f', '#5e3417'] },
  { name: 'Argent',  c: ['#f7f9fb', '#a9b4c0', '#56626f'] },
  { name: 'Or',      c: ['#fff1a8', '#e2aa25', '#8a5a08'] },
  { name: 'Platine', c: ['#d4fff5', '#3fbcab', '#12605a'] },
  { name: 'Diamant', c: ['#e2edff', '#6c8ff0', '#2b3fa3'] },
  { name: 'Élite',   c: ['#ffe3f6', '#b84fe0', '#4a1680'] },
];
export const DIV_LP = 100, TIER_LP = 300;   // 3 niveaux de 100 points par rang
export const ELITE = RANK_TIERS.length - 1, ELITE_LP = ELITE * TIER_LP;   // Élite : 1500 points
export const ROMAN = ['III', 'II', 'I'];
export const SEASON_KEEP = 0.4;             // part des points gardée d'une saison à l'autre
/** Barème : visible dans l'écran Rang. */
export const PTS = {
  session: 20,      // séance validée (1 par jour)
  progress: 3,      // par exercice qui progresse (reps ou charge)
  record: 10,       // par record battu
  weekFull: 25,     // semaine complète
  weekMiss: -15,    // par séance manquante dans la semaine
  kcalOk: 5, kcalMid: 2, kcalNo: -5,
  weigh: 2,         // pesée du jour
};

export const addMonths = (k, n) => { const d = fromKey(k); d.setMonth(d.getMonth() + n); return dk(d); };

export function seasonList(upto = dk()) {
  const out = [];
  let start = S.settings.seasonStart || dk();
  for (let n = 1; start <= upto; n++) { const end = addMonths(start, 3); out.push({ n, start, end }); start = end; }
  return out;
}

/** Tous les gains et pertes d'une saison [start, end), dans l'ordre. */
export function seasonEvents(s, today = dk()) {
  const ev = [];
  const inS = (d) => d >= s.start && d < s.end && d <= today;
  const seenDay = new Set<any>();
  for (const ss of S.sessions) {
    if (!inS(ss.date) || seenDay.has(ss.date)) continue;
    seenDay.add(ss.date);
    ev.push({ date: ss.date, pts: PTS.session, label: `Séance ${ss.name}`, kind: 'session' });
    // progrès : une charge ou des reps en plus en muscu, un palier validé en cardio
    const ups = ss.results.filter((r) => r.next === 'weight' || r.next === 'reps' || r.next === 'range').length + (ss.cardio?.up ? 1 : 0);
    if (ups) ev.push({ date: ss.date, pts: ups * PTS.progress, label: `${ups} progression${ups > 1 ? 's' : ''}`, kind: 'progress' });
    const recs = ss.results.filter((r) => r.record).length;
    if (recs) ev.push({ date: ss.date, pts: recs * PTS.record, label: `${recs} record${recs > 1 ? 's' : ''}`, kind: 'record' });
  }
  for (const [d, v] of Object.entries<any>(foodMap())) {
    if (!inS(d)) continue;
    ev.push({ date: d, pts: { ok: PTS.kcalOk, mid: PTS.kcalMid, no: PTS.kcalNo }[v], label: { ok: 'Calories atteintes', mid: 'Calories presque', no: 'Calories manquées' }[v], kind: 'food' });
  }
  for (const w of S.weights) if (inS(w.date)) ev.push({ date: w.date, pts: PTS.weigh, label: 'Pesée', kind: 'weigh' });
  // Semaines entières (lundi → dimanche) terminées, comprises dans la saison
  for (let ws = weekStart(s.start); ws < s.end; ws = addDays(ws, 7)) {
    const we = addDays(ws, 6);
    if (ws < s.start || addDays(ws, 7) > s.end || we >= today) continue;
    const n = new Set<any>(S.sessions.filter((x) => x.date >= ws && x.date <= we).map((x) => x.date)).size;
    const goal = S.settings.perWeek;
    ev.push(n >= goal
      ? { date: we, pts: PTS.weekFull, label: `Semaine complète (${n}/${goal})`, kind: 'week' }
      : { date: we, pts: (goal - n) * PTS.weekMiss, label: `Semaine incomplète (${n}/${goal})`, kind: 'week' });
  }
  return ev.sort((a, b) => a.date.localeCompare(b.date));
}

/** État du rang : saison en cours, points, pic, historique des saisons. */
export function rankState(today = dk()) {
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
export function rankOf(lp) {
  if (lp >= ELITE_LP) return { t: ELITE, name: 'Élite', div: '', label: 'Élite', lpIn: lp - ELITE_LP, span: null, apex: true };
  const t = Math.floor(lp / TIER_LP), d = Math.floor((lp % TIER_LP) / DIV_LP);
  return { t, name: RANK_TIERS[t].name, div: ROMAN[d], label: `${RANK_TIERS[t].name} ${ROMAN[d]}`, lpIn: lp % DIV_LP, span: DIV_LP, apex: false };
}

/** Rang « plus haut » ? (pour détecter une promotion) */
export const rankKey = (r) => r.t * 10 + (r.div ? ROMAN.indexOf(r.div) : 0);

/** Palier suivant (null tout en haut). */
export function nextRank(r) {
  if (r.apex) return null;
  if (r.div !== 'I') return `${r.name} ${ROMAN[ROMAN.indexOf(r.div) + 1]}`;
  return r.t + 1 === ELITE ? 'Élite' : `${RANK_TIERS[r.t + 1].name} III`;
}
/* ---------------- Emblèmes (rendus 3D, un par rang) ----------------
   Blasons ailés en métal avec, au centre, le chevron du logo Forme en gemme. Les ornements se multiplient
   d'un rang à l'autre (Bronze : une paire de lames · Argent : + aile en V · Or : + couronne · Platine : + lames
   et gemmes · Diamant : + pointe · Élite : + anneau doré). Images de face dans icons/rangs/<rang>.webp,
   et un tour complet (36 vues) dans icons/rangs/tour-<rang>.webp pour l'écran du rang (js/fx.ts).
   div (III, II, I) : 1 à 3 chevrons sous l'emblème. */
export const RANK_IMG = ['bronze', 'argent', 'or', 'platine', 'diamant', 'elite'];
/** Teintes du modèle 3D (écran du rang) : métal principal, métal secondaire, gemme. */
export const RANK_3D = [['#c9794a', '#8a532f', '#ff9a4a'], ['#d6dde6', '#98a4b4', '#a6d4ff'], ['#f7cd66', '#c4943a', '#ffe27a'], ['#7fd8cd', '#4a9c98', '#8ffff0'], ['#a4b2ff', '#6d73c8', '#b7e3ff'], ['#c69aff', '#f3cf78', '#ff8ce0']];
export const emblemSrc = (t) => `icons/rangs/${RANK_IMG[t] || RANK_IMG[0]}.webp`;
export function emblem(t, size = 96, cls = '', div = '') {
  const mid = (RANK_TIERS[t] || RANK_TIERS[0]).c[1];
  const n = { III: 1, II: 2, I: 3 }[div] || 0;
  const chev = n ? `<svg class="em-div" viewBox="0 0 24 ${5 + n * 5}" aria-hidden="true">${[...Array(n)].map((_, i) => `<path d="M5 ${2.5 + i * 5} L12 ${6.5 + i * 5} L19 ${2.5 + i * 5}" fill="none" stroke="${mid}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>`).join('')}</svg>` : '';
  return `<span class="emblem ${cls}" style="--es:${size}px" data-tier="${t}" aria-hidden="true"><img src="${emblemSrc(t)}" alt="" width="${size}" height="${size}" draggable="false">${chev}</span>`;
}