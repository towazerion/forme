import { once, S, actsOf, addDays, dk, fromKey, perWeekAt, weekStart } from './core.ts';


/* =========================================================
   Rang d'engagement (v0.9.11)
   - Il mesure à quel point tu tiens TON programme et progresses par rapport à toi : jamais les charges
     comparées aux autres, ni l'alimentation, ni le poids.
   - Points : séance faite (selon ton nombre de séances par semaine), séance complète, progrès, records,
     sport noté, semaine complète et série de semaines. Séance manquée : −10, compté le dimanche.
   - Protections : palier garanti jusqu'à la fin de la saison, 1 semaine joker par mois (automatique),
     pauses (blessure, maladie, vacances ; limitées depuis v0.9.57, voir plus bas).
   - Saisons de 3 mois : à la fin, un badge du meilleur rang et on repart un palier en dessous.
   - 5 rangs (Bronze → Diamant) de 3 niveaux (III → I), puis Élite.
   Le rang est recalculé à partir de l'historique : rien de plus à stocker (sauf les pauses).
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
/** Barème : visible dans l'écran Rang. La séance vaut 45 points par semaine, répartis sur tes séances prévues. */
export const PTS = {
  weekSessions: 45, // séances prévues de la semaine (15 chacune à 3 par semaine)
  complete: 5,      // séance complète : toutes les séries faites (aucune sautée)
  extra: 10,        // 1 séance en plus du programme par semaine
  progress: 3,      // par exercice qui progresse (reps ou charge), palier validé en cardio
  record: 10,       // par record battu (3 par séance au plus)
  sport: 10,        // sport noté (1 par jour)
  weekFull: 20,     // semaine complète
  streak: 5,        // par semaine d'affilée en plus…
  streakMax: 25,    // …jusqu'à +25
  weekMiss: -10,    // par séance manquée dans la semaine
};
export const perWeekOf = () => Math.min(7, Math.max(1, +S.settings.perWeek || 3));
export const sessionPts = () => Math.round(PTS.weekSessions / perWeekOf());

export const addMonths = (k, n) => { const d = fromKey(k); d.setMonth(d.getMonth() + n); return dk(d); };

export function seasonList(upto = dk()) {
  const out = [];
  let start = S.settings.seasonStart || dk();
  for (let n = 1; start <= upto; n++) { const end = addMonths(start, 3); out.push({ n, start, end }); start = end; }
  return out;
}

/* ---------- Pauses ---------- */
export const rankPauses = (): { s: string, e?: string, care?: boolean, t?: number }[] => (Array.isArray(S.settings.rankPauses) ? S.settings.rankPauses : []);
/* v0.9.57 : la pause a des limites. Elle s'arrête à la première séance qui suit, et toutes les pauses
   ensemble ne dépassent pas 4 semaines sur 12 mois (une maladie déclarée compte dedans). Plus de pause
   automatique pendant une grossesse ou après la naissance : la série suit les mêmes règles que pour tous,
   l'accueil n'y met simplement plus de pression (js/home.ts). Le joker (1 semaine par mois) reste. */
export const PAUSE_DAYS = 28;
type PauseEff = { s: string, e: string, on: boolean, cap: string };
/** v0.9.58 : jours de pause consommés depuis « from », en semaines entières (un jour de pause protège toute la semaine). */
function pauseUsed(list: PauseEff[], from: string) {
  const wk = new Set<string>();
  for (const x of list) { if (x.e < from) continue; for (let w = weekStart(x.s > from ? x.s : from); w <= x.e; w = addDays(w, 7)) wk.add(w); }
  return wk.size * 7;
}
let effMemo = { k: '', v: [] as PauseEff[] };
/** Les pauses telles qu'elles comptent : coupées à la première séance qui suit et au plafond de 4 semaines sur 12 mois. */
export const pausesEff = (today = dk()): PauseEff[] => once('pe|' + today, () => pausesEffN(today));
function pausesEffN(today = dk()): PauseEff[] {
  // v0.10.171 : les dates des séances dans la clé (une séance remplacée par une autre, à nombre égal, après une synchro)
  const raw = rankPauses(), key = `${today}|${S.sessions.map((x) => x.date).join()}|${JSON.stringify(raw)}`;
  if (effMemo.k === key) return effMemo.v;
  const days = [...new Set<string>(S.sessions.map((x) => x.date))].sort(), out: PauseEff[] = [];
  for (const p of [...raw].sort((a, b) => a.s.localeCompare(b.s))) {
    if (!p.s || p.s > today) continue;
    const from = addDays(p.s, -364);
    const left = PAUSE_DAYS - pauseUsed(out, from), ws = weekStart(p.s);
    const shared = out.some((x) => x.e >= ws);   // semaine déjà couverte par la pause d'avant : elle ne compte pas deux fois
    const wl = Math.floor(left / 7) + (shared ? 1 : 0);
    if (wl <= 0) continue;
    const cap = addDays(ws, wl * 7 - 1);
    let e = p.e && p.e < today ? p.e : today;
    const next = days.find((d) => d > p.s);
    // v0.10.171 : séance faite le jour même, après la pause posée : elle la referme aussi
    if (p.t && S.sessions.some((x) => x.date === p.s && +x.end > p.t)) continue;
    if (next && addDays(next, -1) < e) e = addDays(next, -1);
    if (cap < e) e = cap;
    if (e >= p.s) out.push({ s: p.s, e, on: !p.e && e === today, cap });
  }
  effMemo = { k: key, v: out };
  return out;
}
export const pauseOn = (today = dk()) => pausesEff(today).some((x) => x.on);
/** Jours de pause encore disponibles sur les 12 derniers mois. */
export function pauseLeft(today = dk()) {
  const from = addDays(today, -364);
  return Math.max(0, PAUSE_DAYS - pauseUsed(pausesEff(today), from));
}
/** Date de fin au plus tard de la pause en cours. */
export const pauseCap = (today = dk()) => pausesEff(today).find((x) => x.on)?.cap ?? null;
/** Met en pause ou reprend. care : la pause posée au nom d'une maladie (on ne ferme pas une pause posée à la main). Rend false si plus de pause disponible. */
export function pauseSet(on: boolean, care = false, today = dk()) {
  const eff = pausesEff(today);
  // les pauses restées ouvertes mais finies (séance faite, plafond atteint) sont refermées à leur vraie fin
  const list = rankPauses().map((p) => ({ ...p })).filter((p) => {
    if (p.e) return true;
    const x = eff.find((y) => y.s === p.s);
    if (!x) return false;
    if (!x.on) p.e = x.e;
    return true;
  });
  S.settings.rankPauses = list;
  const open = list.find((p) => !p.e);
  if (on) {
    if (open) return true;
    if (pauseLeft(today) <= 0) return false;
    list.push({ s: today, t: Date.now() });
    // v0.10.140 : « posée pour maladie » est une donnée de santé → dans S.care (jamais synchronisé), plus dans les réglages
    if (care) S.care = { zones: [], sick: null, after: 0, ...(S.care || {}), pauseS: today };
    return true;
  }
  if (open && (!care || open.care || S.care?.pauseS === open.s)) { if (open.s === today) list.splice(list.indexOf(open), 1); else open.e = addDays(today, -1); }
  if (S.care?.pauseS && (!open || !care || open.care || S.care.pauseS === open.s)) { const { pauseS, ...rest } = S.care; S.care = rest; }
  return true;
}
/** Une semaine [ws, we] touchée par une pause qui compte. */
export function weekPaused(ws, we) {
  return pausesEff().some((x) => x.s <= we && x.e >= ws);
}

/* ---------- Semaines : complètes, manquées, joker, pause ----------
   Depuis la semaine de la première séance. status : full · miss · joker (1 par mois, la 1re semaine manquée
   du mois de son dimanche) · pause · current (semaine en cours, pas encore jugée sauf si déjà complète). */
/* Autre activité (v0.9.27) : un jour avec une activité notée de 20 min ou plus (hors travaux) compte comme une séance
   de la semaine, une fois par semaine pour garder la muscu au cœur du programme ; toutes avec « Surtout du cardio ». */
export const ACT_MIN = 20;
export const actCounts = (a) => !!a && a.sport !== 'work' && (a.min || 0) >= ACT_MIN;
export const actAllCount = () => S.settings.profile?.cardio === 'main';
/** Jours d'activité (sans séance ce jour-là) qui comptent, par semaine. */
export function actWeekDays(ws, today = dk(), sessDays = new Set<any>(S.sessions.map((x) => x.date))) {
  const we = addDays(ws, 6), list = Object.entries<any>(S.activities || {})
    .filter(([d, l]) => d >= ws && d <= we && d <= today && !sessDays.has(d) && Array.isArray(l) && l.some(actCounts)).map(([d]) => d).sort();
  return actAllCount() ? list : list.slice(0, 1);
}
/** Jours d'activité comptés comme séance entre deux dates (incluses) : même règle que la série, pour les amis aussi (v0.9.28). */
export function countedActDays(from, to, today = dk()) {
  const out = [];
  for (let ws = weekStart(from); ws <= to; ws = addDays(ws, 7)) out.push(...actWeekDays(ws, today).filter((d) => d >= from && d <= to));
  return out;
}
/** La place « activité » de la semaine est-elle déjà prise (hors le jour donné) ? */
export const actSlotTaken = (day = dk()) => !actAllCount() && actWeekDays(weekStart(day)).some((d) => d !== day);
export const weekLog = (today = dk()) => once('wl|' + today, () => weekLogN(today));
function weekLogN(today = dk()): any[] {
  const pe = pausesEff(today === dk() ? today : dk());
  const sessDays = new Set<any>(S.sessions.map((x) => x.date));
  const actAny = Object.keys(S.activities || {}).filter((d) => d <= today && actsOf(d).some(actCounts));
  const days = [...new Set<any>([...sessDays, ...actAny])].filter((d) => d <= today).sort();
  if (!days.length) return [];
  const out = [], jokerUsed = new Set<string>();
  const cur = weekStart(today);
  // v0.10.246 · un seul passage : les jours rangés par semaine (avant, tout l'historique était relu pour chaque semaine : lent après 2 ou 3 ans)
  const bySess = new Map<string, string[]>(), byAct = new Map<string, string[]>(), one = !actAllCount(), all = S.activities || {};
  for (const d of days) { const w = weekStart(d), m = sessDays.has(d) ? bySess : Array.isArray(all[d]) ? byAct : null; if (!m) continue; const l = m.get(w); if (l) l.push(d); else m.set(w, [d]); }
  for (let ws = weekStart(days[0]); ws <= cur; ws = addDays(ws, 7)) {
    const we = addDays(ws, 6);
    const acts = one ? (byAct.get(ws) || []).slice(0, 1) : byAct.get(ws) || [];
    const list = [...(bySess.get(ws) || []), ...acts].sort(), n = list.length;
    let status;
    const goal = perWeekAt(ws);   // v0.9.70 : l'objectif de cette semaine-là, pas celui d'aujourd'hui
    if (n >= goal) status = 'full';
    else if (pe.some((x) => x.s <= we && x.e >= ws)) status = 'pause';
    else if (ws === cur) status = 'current';
    else if (!jokerUsed.has(we.slice(0, 7))) { status = 'joker'; jokerUsed.add(we.slice(0, 7)); }
    else status = 'miss';
    out.push({ ws, we, n, goal, days: list, acts, status, doneOn: n >= goal ? list[goal - 1] : null });
  }
  // série : semaines complètes d'affilée (joker et pause la gardent sans l'allonger)
  let run = 0;
  for (const w of out) { if (w.status === 'full') run++; else if (w.status === 'miss') run = 0; w.run = run; }
  return out;
}
/** Joker du mois en cours encore disponible ? */
export const jokerFree = (today = dk()) => !weekLog(today).some((w) => w.status === 'joker' && w.we.slice(0, 7) === today.slice(0, 7));

/** Tous les gains et pertes d'une saison [start, end), dans l'ordre. */
export function seasonEvents(s, today = dk(), log = weekLog(today)) {
  const ev = [];
  const inS = (d) => d >= s.start && d < s.end && d <= today;
  const base = sessionPts();
  const byDate = new Map<string, any>();
  for (const ss of S.sessions) if (!byDate.has(ss.date)) byDate.set(ss.date, ss);
  for (const w of log) {
    w.days.forEach((d, i) => {
      if (!inS(d)) return;
      const ss = byDate.get(d);
      if (!ss) {   // jour d'activité compté comme séance (pas de séries, pas de records)
        const a = actsOf(d).find(actCounts);
        if (i < w.goal) ev.push({ date: d, pts: base, label: `Activité : ${a?.name || 'sport'}`, kind: 'session' });
        else if (i === w.goal) ev.push({ date: d, pts: PTS.extra, label: `Activité en plus : ${a?.name || 'sport'}`, kind: 'extra' });
        return;
      }
      if (i < w.goal) {
        ev.push({ date: d, pts: base, label: `Séance ${ss.name}`, kind: 'session' });
        const full = ss.cardio || (ss.results.length && ss.results.every((r) => r.outcome && r.outcome !== 'skip'));
        if (full) ev.push({ date: d, pts: PTS.complete, label: 'Séance complète', kind: 'complete' });
      } else if (i === w.goal) ev.push({ date: d, pts: PTS.extra, label: `Séance en plus : ${ss.name}`, kind: 'extra' });
      // progrès : une charge ou des reps en plus en muscu, un palier validé en cardio
      const ups = ss.results.filter((r) => r.next === 'weight' || r.next === 'reps' || r.next === 'range' || (r.next === 'own' && r.rise && r.outcome !== 'fail')).length + (ss.cardio?.up ? 1 : 0);
      if (ups) ev.push({ date: d, pts: ups * PTS.progress, label: `${ups} progression${ups > 1 ? 's' : ''}`, kind: 'progress' });
      const recs = Math.min(3, ss.results.filter((r) => r.record).length);
      if (recs) ev.push({ date: d, pts: recs * PTS.record, label: `${recs} record${recs > 1 ? 's' : ''}`, kind: 'record' });
    });
    if (w.status === 'full' && inS(w.doneOn)) {
      ev.push({ date: w.doneOn, pts: PTS.weekFull, label: `Semaine complète (${w.n}/${w.goal})`, kind: 'week' });
      const b = Math.min(PTS.streakMax, (w.run - 1) * PTS.streak);
      if (b > 0) ev.push({ date: w.doneOn, pts: b, label: `${w.run} semaines d'affilée`, kind: 'streak' });
    }
    if (w.status === 'miss' && inS(w.we) && w.we < today) ev.push({ date: w.we, pts: (w.goal - w.n) * PTS.weekMiss, label: `Semaine incomplète (${w.n}/${w.goal})`, kind: 'week' });
    if (w.status === 'joker' && inS(w.we) && w.we < today) ev.push({ date: w.we, pts: 0, label: `Semaine joker (${w.n}/${w.goal}) : rien de perdu`, kind: 'joker' });
  }
  for (const [d, list] of Object.entries<any>(S.activities || {})) {
    if (inS(d) && Array.isArray(list) && list.length) ev.push({ date: d, pts: PTS.sport, label: `Sport : ${list.length > 1 ? `${list.length} activités` : 'activité notée'}`, kind: 'sport' });
  }
  return ev.sort((a, b) => a.date.localeCompare(b.date));
}

/** Début du rang (Bronze, Argent…) d'un total : le palier garanti jusqu'à la fin de la saison. */
export const tierFloor = (lp) => Math.min(ELITE, Math.floor(lp / TIER_LP)) * TIER_LP;

/** État du rang : saison en cours, points, pic, palier garanti, historique des saisons. */
export function rankState(today = dk()) {
  let carry = 0;
  const past = [];
  let cur = null;
  const log = weekLog(today);
  for (const s of seasonList(today)) {
    let lp = carry, peak = carry, floor = tierFloor(carry);
    const ev = seasonEvents(s, today, log);
    for (const e of ev) { lp = Math.max(floor, lp + e.pts); e.after = lp; peak = Math.max(peak, lp); floor = Math.max(floor, tierFloor(peak)); }
    if (s.end <= today) { past.push({ ...s, lp, peak }); carry = Math.max(0, Math.min(ELITE, Math.floor(lp / TIER_LP)) - 1) * TIER_LP; }
    else cur = { ...s, lp, peak, ev, startLp: carry, floor };
  }
  return { ...cur, past };
}

/** Ce qu'il manque pour le niveau suivant, en séances (complètes), et la date estimée du rang suivant. */
export function rankNext(R, today = dk()) {
  const r = rankOf(R.lp);
  if (r.apex) return { r, sessions: 0, next: null, tierName: null, eta: null };
  const per = sessionPts() + PTS.complete;
  const sessions = Math.max(1, Math.ceil((r.span - r.lpIn) / per));
  // rythme des 4 dernières semaines → date du rang suivant (si avant la fin de la saison)
  const since = addDays(today, -28), gained = (R.ev || []).filter((e) => e.date > since).reduce((n, e) => n + e.pts, 0);
  const target = Math.min(ELITE_LP, (r.t + 1) * TIER_LP), perWeek = gained / 4;
  const eta = perWeek > 0 ? addDays(today, Math.ceil(((target - R.lp) / perWeek) * 7)) : null;
  return { r, sessions, next: nextRank(r), tierName: RANK_TIERS[Math.min(ELITE, r.t + 1)].name, eta: eta && eta < R.end ? eta : null };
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
   Le niveau (III, II, I) n'est plus dessiné sous l'emblème (v0.9.12) : il est écrit dans le libellé. */
export const RANK_IMG = ['bronze', 'argent', 'or', 'platine', 'diamant', 'elite'];
/** Teintes du modèle 3D (écran du rang) : métal principal, métal secondaire, gemme. */
export const RANK_3D = [['#c9794a', '#8a532f', '#ff9a4a'], ['#d6dde6', '#98a4b4', '#a6d4ff'], ['#f7cd66', '#c4943a', '#ffe27a'], ['#7fd8cd', '#4a9c98', '#8ffff0'], ['#a4b2ff', '#6d73c8', '#b7e3ff'], ['#c69aff', '#f3cf78', '#ff8ce0']];
export const emblemSrc = (t) => `icons/rangs/${RANK_IMG[t] || RANK_IMG[0]}.webp`;
export function emblem(t, size = 96, cls = '', _div = '') {   // le niveau (III, II, I) est écrit à côté, plus de chevrons sous l'emblème
  return `<span class="emblem ${cls}" style="--es:${size}px" data-tier="${t}" aria-hidden="true"><img src="${emblemSrc(t)}" alt="" width="${size}" height="${size}" draggable="false"></span>`;
}