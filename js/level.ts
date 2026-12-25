import { own, tr, pl } from './i18n.ts';
import { cloudPut, cloudQueue, cloudState, cloudUser, cloudPushFresh, cloudPushSummary } from './cloud.ts';
import { S, U, addDays, avg7, dk, esc, fmtDate, fromKey, fromKg, kg, norm, toKg, weekStart, dbGear, catalogOf } from './core.ts';
import { mamaQuiet } from './mama.ts';
import { RANK_TIERS, emblem, rankOf, rankState, weekPaused } from './rank.ts';
import { BADGES } from './stats.ts';
import { ic } from './ui.ts';


/* =========================================================
   Niveau de force (v0.9.55) : remplace le rang d'engagement à l'écran.
   - 6 niveaux, les mêmes emblèmes que l'ancien rang : Bronze, Argent, Or, Platine, Diamant, Élite.
   - 5 familles de mouvements : jambes, hanches, poussée, épaules, tirage. Pour chacune, ta meilleure série
     (force max estimée, formule d'Epley, reps plafonnées à 12) est ramenée à un équivalent barre, puis
     comparée à ton poids. Les exercices au poids du corps comptent en répétitions.
   - Repères (rapport charge max / poids du corps, homme adulte) inspirés des barèmes de force courants ;
     femmes, plus de 40 ans et moins de 18 ans : repères abaissés.
   - Le niveau global est celui de la majorité de tes familles (médiane basse).
   - v0.9.56 : seules comptent les séries des 6 derniers mois, sans compter les semaines en pause (pause de
     la série, maladie, grossesse, 12 semaines après la naissance) : le niveau peut redescendre si la force
     n'est pas retrouvée. Chaque série est comparée au poids du corps du jour où elle a été faite. On prévient
     3 semaines avant une baisse ; le meilleur niveau atteint reste affiché (S.settings.lvl.best).
   - v0.9.57 : fenêtre de 3 mois, alerte 2 semaines avant ; pauses limitées (js/rank.ts) ; plus d'exception
     pour la grossesse et l'après-naissance, mais aucune alerte de baisse pendant cette période.
   - Qui le voit : S.settings.lvlShow = 'none' | 'friends' | 'all' (demandé une fois, rien par défaut).
     Il ne dit ni ton poids ni tes charges : seulement le nom du niveau.
   La régularité reste suivie par la série de semaines (js/session.ts › streak) et ses pauses (js/rank.ts).
   ========================================================= */

export const LV_NAMES = ['Bronze', 'Argent', 'Or', 'Platine', 'Diamant', 'Élite'];   // les noms et emblèmes de l'ancien rang (RANK_TIERS)
export const LV_MAX = LV_NAMES.length - 1;

/** Seuils pour atteindre Argent, Or, Platine, Diamant, Élite. 'r' : charge max / poids du corps ; 'n' : reps. */
type Fam = { k: string, label: string, up: boolean, thr: number[], bwThr?: number[] };
export const FAMS: Fam[] = [
  { k: 'legs', label: 'Jambes', up: false, thr: [1.0, 1.5, 2.0, 2.4, 2.75], bwThr: [25, 50, 0, 0, 0] },
  { k: 'hips', label: 'Hanches et dos', up: false, thr: [1.25, 1.75, 2.25, 2.6, 3.0], bwThr: [20, 40, 0, 0, 0] },
  { k: 'push', label: 'Poussée', up: true, thr: [0.75, 1.0, 1.4, 1.7, 2.0], bwThr: [10, 25, 40, 55, 70] },
  { k: 'press', label: 'Épaules', up: true, thr: [0.5, 0.7, 0.9, 1.1, 1.35], bwThr: [6, 12, 20, 0, 0] },
  { k: 'pull', label: 'Tirage', up: true, thr: [0.6, 0.85, 1.1, 1.4, 1.7], bwThr: [1, 6, 12, 18, 25] },
];
/** Exercice → famille, et facteur vers l'équivalent barre (haltères : la charge est par main).
    bw : au poids du corps, compté en reps « équivalentes » (× facteur). */
export const LV_EX: Record<string, [string, number, boolean?]> = {
  'squat barre': ['legs', 1], 'front squat': ['legs', 1.25], 'hack squat machine': ['legs', 0.85], 'squat à la smith machine': ['legs', 0.85], 'presse à cuisses': ['legs', 0.5], 'goblet squat': ['legs', 1.6],
  'squat poids du corps': ['legs', 1, true], 'squat sauté': ['legs', 1.5, true], 'pistol squat assisté': ['legs', 5, true],
  'soulevé de terre': ['hips', 1], 'soulevé de terre roumain barre': ['hips', 1.3], 'soulevé de terre roumain haltères': ['hips', 2.6], 'good morning barre': ['hips', 2],
  'hip thrust barre': ['hips', 0.6], 'hip thrust machine': ['hips', 0.6], 'hip thrust haltère': ['hips', 0.65],
  'soulevé de terre roumain une jambe (poids du corps)': ['hips', 1.5, true], 'pont fessier une jambe': ['hips', 1.2, true], 'glute bridge': ['hips', 0.6, true],
  'développé couché barre': ['push', 1], 'développé couché': ['push', 1], 'développé incliné barre': ['push', 1.2], 'développé couché haltères': ['push', 2.5], 'développé incliné haltères': ['push', 2.8],
  'chest press': ['push', 0.9], 'chest press convergente': ['push', 0.9], 'développé incliné machine': ['push', 1], 'développé couché à la smith machine': ['push', 0.9], 'développé incliné à la smith machine': ['push', 1.1],
  'pompes': ['push', 1, true], 'pompes déclinées (pieds surélevés)': ['push', 1.3, true], 'pompes surélevées (mains sur un support)': ['push', 0.6, true],
  'pompes sur les genoux': ['push', 0.5, true], 'pompes contre un mur': ['push', 0.25, true], 'dips': ['push', 2, true],
  'développé militaire barre': ['press', 1], 'développé militaire': ['press', 1], 'développé militaire haltères': ['press', 2.5], 'développé arnold': ['press', 2.7], 'développé épaules machine': ['press', 0.85],
  'pompes piquées': ['press', 1, true], 'pompes piquées mains surélevées': ['press', 0.7, true], 'pompes piquées pieds surélevés': ['press', 1.4, true],
  'rowing barre buste penché': ['pull', 1], 'rowing t-bar': ['pull', 0.9], 'rowing haltère un bras': ['pull', 2], 'rowing haltères buste penché': ['pull', 2.4],
  'rowing assis': ['pull', 0.9], 'rowing machine appui pectoral': ['pull', 0.9], 'tirage vertical': ['pull', 1], 'tirage vertical machine': ['pull', 0.9], 'rowing poulie basse un bras': ['pull', 1.8], 'tirage prise serrée': ['pull', 1],
  'tractions': ['pull', 1, true], 'tractions prise neutre': ['pull', 1, true], 'tractions supination': ['pull', 1, true], 'rowing inversé (sous une table ou une barre)': ['pull', 0.35, true],
};

/** Repères abaissés selon le sexe et l'âge (profil du démarrage). */
export function lvScale(up: boolean) {
  const p = S.settings.profile || {};
  let f = p.sex === 'f' ? (up ? 0.6 : 0.67) : p.sex === 'm' ? 1 : (up ? 0.8 : 0.83);
  const a = +p.age || 0;
  if (a && a < 18) f *= 0.85;
  else if (a >= 70) f *= 0.65; else if (a >= 60) f *= 0.75; else if (a >= 50) f *= 0.85; else if (a >= 40) f *= 0.95;
  return f;
}
/** Poids du corps (kg) : moyenne des 7 derniers jours, sinon la dernière pesée. */
export function bodyKg() {
  const k = dk();
  return avg7(k) ?? [...(S.weights || [])].sort((a, b) => a.date.localeCompare(b.date)).pop()?.kg ?? null;
}
/** Poids du corps le jour d'une séance : moyenne des 7 jours avant, sinon la pesée d'avant, sinon la première d'après. */
export function bodyKgAt(d) {
  const a = avg7(d); if (a != null) return a;
  const w = [...(S.weights || [])].sort((x, y) => x.date.localeCompare(y.date));
  return w.filter((x) => x.date <= d).pop()?.kg ?? w[0]?.kg ?? null;
}

/* ---------- Fenêtre de 3 mois ---------- */
export const LV_DAYS = 91;    // 3 mois (v0.9.57 ; 6 mois en v0.9.56)
export const LV_WARN = 14;    // on prévient 2 semaines avant une baisse
const daysBetween = (a, b) => Math.round((fromKey(b).getTime() - fromKey(a).getTime()) / 864e5);
/** Début de la fenêtre : 3 mois avant, reculé d'autant de semaines qu'il y a eu de pauses (4 au plus par an). */
export function levelFrom(today = dk()) {
  let from = addDays(today, -LV_DAYS);
  for (let i = 0; i < 8; i++) {
    let paused = 0;
    for (let ws = weekStart(from); ws <= today; ws = addDays(ws, 7)) if (weekPaused(ws, addDays(ws, 6))) paused += 7;
    const nf = addDays(today, -LV_DAYS - paused);
    if (nf === from) break;
    from = nf;
  }
  return from;
}
const repsCap = (n) => Math.min(12, Math.max(1, +n || 0));
const e1 = (w, reps) => w * (1 + repsCap(reps) / 30);
/** Meilleure performance d'un résultat : force max estimée (kg) ou reps au poids du corps. */
function bestOf(r, bw) {
  if (!r || !r.outcome || r.outcome === 'skip') return null;
  const reps = r.outcome === 'fail' || r.outcome === 'easy' ? (r.actual ?? r.reps) : r.reps;
  const sets = r.log?.length ? r.log.map((l) => ({ w: +l.w || 0, n: +l.reps || 0 })) : [{ w: +r.w || 0, n: +reps || 0 }];
  // v0.10.234 : une traction assistée n'est pas une traction (« Platine » avec 40 kg d'aide)
  if (bw) { const n = Math.max(0, ...sets.filter((x) => x.w >= 0).map((x) => x.n)); return n ? { v: n, w: 0, n } : null; }
  let best = null;
  // v0.10.171 : une série ratée à 0 rep n'est pas un 1RM
  for (const x of sets) if (x.w > 0 && x.n > 0) { const v = e1(toKg(x.w), x.n); if (!best || v > best.v) best = { v, w: x.w, n: x.n }; }
  return best;   // v : force max estimée (kg) ; w × n : la série elle-même (unité de l'utilisateur)
}

/** Niveau d'une valeur dans une échelle de seuils (Bronze = 0) et avancée vers le suivant (0..1). */
function place(v, thr: number[]) {
  const T = [0, ...thr.filter((x) => x > 0)];
  let t = 0;
  for (let i = 1; i < T.length; i++) if (v >= T[i]) t = i;
  const lo = T[t], hi = T[t + 1];
  return { t, pct: hi ? Math.max(0, Math.min(1, (v - lo) / (hi - lo))) : 1, next: hi ?? null, top: T.length - 1 };
}

export type FamState = { k: string, label: string, t: number, pct: number, ex: string, best: string, next: string, top: boolean, d: string, exp: string, drop?: boolean };
/** Calcul du niveau sur les 3 derniers mois (hors pauses). */
export function levelCalc(sessions = S.sessions, today = dk()) {
  const bw = bodyKg(), from = levelFrom(today), span = daysBetween(from, today);
  sessions = sessions.filter((s) => s.date >= from && s.date <= today);
  const per: Record<string, { t: number, pct: number, ex: string, best: string, next: string, nw?: number, top: boolean, d: string, exp: string }> = {};
  for (const F of FAMS) {
    const sc = lvScale(F.up);
    let pick = null;
    const seen: Record<string, { v: number, r: number, w: number, n: number, reps: number, bw: boolean, f: number, inc: number, at: number, d: string }> = {};
    for (const s of sessions) for (const r of s.results || []) {
      const m = own(LV_EX, norm(r.name));
      if (!m || m[0] !== F.k) continue;
      const b = bestOf(r, m[2]);
      if (!b) continue;
      const at = m[2] ? 0 : bodyKgAt(s.date);   // le poids du jour de la série
      if (!m[2] && !at) continue;
      const rr = m[2] ? b.v : (b.v * m[1]) / at;
      const cur = seen[r.name];
      if (!cur || rr > cur.r) seen[r.name] = { ...b, r: rr, reps: repsCap(r.reps), bw: !!m[2], f: m[1], inc: U() === 'lb' ? 5 : /haltère/i.test(r.name) ? 2 : 2.5, at, d: s.date };
    }
    for (const [name, x] of Object.entries(seen)) {
      let p;
      if (x.bw) {
        const thr = (F.bwThr || []).map((n) => (n ? n * sc : 0));
        p = place(x.v * x.f, thr);
        p.best = `${x.v} reps`;
        p.nextTxt = p.next ? `${Math.ceil(p.next / x.f)} reps` : '';
      } else {
        const thr = F.thr.map((n) => n * sc);
        p = place(x.r, thr);
        const need = p.next ? (p.next * (bw || x.at)) / x.f : 0;   // force max à atteindre sur cet exercice, au poids d'aujourd'hui
        const w = need ? Math.ceil(fromKg(need / (1 + x.reps / 30)) / x.inc) * x.inc : 0;
        p.nw = w; p.best = `${kg(x.w)} ${U()} × ${x.n}`;
        // v0.10.240 : plus léger qu'à cette série-là, le même poids suffit : on le dit, au lieu d'annoncer un objectif déjà atteint
        p.nextTxt = w ? (x.v >= need * 0.995 ? tr('{x}, à ton poids d\'aujourd\'hui', { x: `${kg(w)} ${U()} × ${x.reps}` }) : `${kg(w)} ${U()} × ${x.reps}`) : '';
      }
      const score = p.t + p.pct;
      if (!pick || score > pick.score) pick = { score, nw: x.bw ? 0 : +(p.nw || 0), t: p.t, pct: p.pct, ex: name, best: p.best, next: p.nextTxt, top: !p.next, d: x.d };
    }
    if (pick) per[F.k] = { t: pick.t, pct: pick.pct, ex: pick.ex, best: pick.best, next: pick.next, nw: pick.nw, top: pick.top, d: pick.d, exp: addDays(pick.d, span + 1) };
  }
  const fams: FamState[] = FAMS.filter((F) => per[F.k]).map((F) => ({ k: F.k, label: F.label, ...per[F.k] }));
  const ts = fams.map((f) => f.t).sort((a, b) => a - b);
  const t = ts.length ? ts[Math.floor((ts.length - 1) / 2)] : -1;
  // avancée globale : part des familles déjà au niveau suivant, plus l'avancée de celles qui y vont
  const pct = t < 0 || t >= LV_MAX ? (t >= LV_MAX ? 1 : 0) : fams.reduce((n, f) => n + (f.t > t ? 1 : f.t === t ? f.pct : 0), 0) / Math.max(1, fams.length);
  return { t, pct, fams, bw, from, needWeight: !bw && sessions.some((s) => (s.results || []).some((r) => { const m = own(LV_EX, norm(r.name)); return m && !m[2]; })) };
}

/** Le meilleur niveau jamais atteint (avant v0.9.56, lvl.t était déjà ce meilleur). */
export const levelBest = () => { const l = S.settings.lvl; return l ? (l.best ?? l.t ?? -1) : -1; };
/** Le niveau d'aujourd'hui, le meilleur atteint, et ce qui baissera dans 3 semaines faute de séance. */
export function levelState(sessions = S.sessions, today = dk()) {
  const c = levelCalc(sessions, today), later = levelCalc(sessions, addDays(today, LV_WARN));
  const fams = c.fams.map((f) => { const l = later.fams.find((x) => x.k === f.k); return { ...f, drop: !l || l.t < f.t }; });
  return { ...c, fams, best: Math.max(c.t, levelBest()), dropTo: later.t < c.t ? later.t : null };
}
/** Retient le niveau du jour et le meilleur atteint. Rend true si le niveau global a monté. */
export function levelKeep() {
  const c = levelCalc(), prev = S.settings.lvl || { t: -1 };
  const best = Math.max(levelBest(), c.t);
  const up = c.t > (prev.t ?? -1);
  S.settings.lvl = { t: c.t, best };
  return up;
}
/** Le texte d'alerte : quelle série refaire, avant quand, pour garder son niveau. */
export function levelWarn(L = levelState()) {
  if (L.dropTo == null || mamaQuiet()) return '';   // enceinte ou après la naissance : pas d'incitation à soulever lourd
  const f = L.fams.filter((x) => x.drop).sort((a, b) => a.exp.localeCompare(b.exp))[0];
  if (!f) return '';
  return tr('Pour garder {l}, refais {b} ({e}) avant le {d}.', { l: tr(LV_NAMES[L.t]), b: esc(f.best), e: esc(tr(f.ex).toLowerCase()), d: fmtDate(f.exp, { day: 'numeric', month: 'long' }) });
}
export const levelName = (t) => tr(t >= 0 ? LV_NAMES[Math.min(LV_MAX, t)] : 'Pas encore de niveau');   // v0.10.13 : traduit à l'affichage

/* ---------- Qui voit le niveau ---------- */
export const lvlShow = () => (['none', 'friends', 'all'].includes(S.settings.lvlShow) ? S.settings.lvlShow : null);
const minor = () => { const a = +S.settings.profile?.age || 0; return !!a && a < 18; };
/** Niveau envoyé aux amis (résumé) : seulement si montré. */
export const levelForFriends = () => { const s = lvlShow(); const t = levelState().t; return (s === 'friends' || s === 'all') && t >= 0 ? t : undefined; };
/** Niveau public (fiche publique) : seulement si « tous » et adulte. */
export const levelForPublic = () => { const t = levelState().t; return lvlShow() === 'all' && !minor() && t >= 0 ? t : null; };

/** Niveau reçu d'un ami (0..5), sinon undefined (caché ou ancienne version). */
export const friendLv = (v) => (Number.isInteger(+v) && v !== null && v !== '' && +v >= 0 && +v <= LV_MAX ? +v : undefined);
/** Emblème d'un niveau reçu : grisé s'il n'est pas montré. */
export const lvEmblem = (v, size) => (friendLv(v) != null ? emblem(friendLv(v), size) : emblem(0, size, 'off'));
export const lvLabel = (v) => (friendLv(v) != null ? LV_NAMES[friendLv(v)] : '');

/** En ligne : résumé des amis à jour, et niveau public posé ou retiré sur le serveur (set_level). */
export function onlineLevel(p = cloudState().profile, auto = false) {   // auto : après une lecture, pas un geste de la personne
  if (!cloudUser()) return;
  if (auto) cloudPushFresh(); else cloudPushSummary();
  const want = levelForPublic();
  if (p && 'lvl' in p && (p.lvl ?? null) === want) return;
  cloudQueue('set_level', { p_lv: want ?? -1 }, 'lvl');
  const o = cloudState(); if (o.profile) { o.profile.lvl = want; cloudPut(o); }
}

/* ---------- Ancien rang : gardé en badge (v0.9.55) ---------- */
/** Le meilleur rang jamais atteint, mémorisé une fois (-1 si aucun). */
export function keepOldRank() {
  if (S.settings.oldRank !== undefined) return false;
  if (!S.sessions.length) { S.settings.oldRank = -1; return true; }
  try {
    const R = rankState();
    const best = Math.max(R.peak || 0, R.lp || 0, ...(R.past || []).map((p) => p.peak || 0));
    S.settings.oldRank = best > 0 ? rankOf(best).t : -1;
  } catch { S.settings.oldRank = -1; }
  return true;
}

/** Le badge de l'ancien rang, ajouté à la liste des badges s'il y en a un (au démarrage). */
export function oldRankBadge() {
  const t = +(S.settings.oldRank ?? -1);
  if (t < 0 || BADGES.some((b) => b.id === 'rk')) return;
  // v0.10.138 : nom calculé à la lecture, donc traduit (avant : « Rang Or » même en anglais)
  BADGES.push({ id: 'rk', ic: 'shield', get name() { return tr('Ancien rang : {r}', { r: tr(RANK_TIERS[t].name) }); }, desc: 'Ton meilleur rang, avant le niveau de force', v: () => 1, goal: 1 });
}

/* ---------- Écrans ---------- */
const famRow = (f: FamState) => `<div class="lv-row">${emblem(f.t, 40)}<span class="grow"><b>${esc(tr(f.label))}</b>
  <small>${esc(tr(f.ex))} · ${esc(f.best)}</small>${f.drop && !mamaQuiet() ? `<small class="lv-exp">${tr('compte jusqu\'au {d}', { d: fmtDate(addDays(f.exp, -1), { day: 'numeric', month: 'long' }) })}</small>` : ''}
  ${f.top ? `<small>${tr('Tout en haut')}</small>` : `<span class="bar"><i style="width:${Math.round(f.pct * 100)}%"></i></span><small>${tr('{a} : {b}', { a: tr(LV_NAMES[f.t + 1]), b: esc(f.next) })}</small>`}</span>
  <span class="lv-pill">${tr(LV_NAMES[f.t])}</span></div>`;

/** Petite pastille de l'accueil. */
export function levelChip() {
  const L = levelState();
  return L.t >= 0 ? `<button class="rank-chip" data-action="rank-open" aria-label="${tr('Mon niveau de force')}${tr(' :')} ${levelName(L.t)}">${emblem(L.t, 30)}<b>${levelName(L.t)}</b></button>`
    : `<button class="rank-chip lv-none" data-action="rank-open" aria-label="${tr('Mon niveau de force')}">${emblem(0, 30, 'off')}<b>${tr('Niveau')}</b></button>`;
}
/** Carte de l'onglet Progrès › Force. */
export function levelCard() {
  const L = levelState(), cur = L.t;
  // le prochain pas utile : la famille la plus en retard (celle qui retient le niveau global)
  const lag = lagOf(L);
  const warn = levelWarn(L);
  const sub = cur < 0 ? (L.needWeight ? tr('Note ton poids pour le calculer') : L.best >= 0 ? tr('Meilleur : {x}. Il revient avec tes prochaines séances', { x: tr(LV_NAMES[L.best]) }) : tr('Il apparaît après tes premières séances'))
    : warn ? `<span class="lv-warn">${warn}</span>` : lag ? lagTxt(lag, cur) : tr('Tout en haut');
  return `<button class="card p-rank-card" data-action="rank-open">${emblem(Math.max(0, cur), 60, cur < 0 ? 'off' : '')}
    <span class="grow"><span class="sub">${tr('Niveau de force')}</span><b>${levelName(cur)}</b>${cur >= 0 && cur < LV_MAX ? `<span class="bar"><i style="width:${Math.round(L.pct * 100)}%"></i></span>` : ''}
      <span class="small muted">${sub}</span></span>${ic('chevR', 'chev')}</button>`;
}
/** La famille à travailler ensuite : la plus en retard ; v0.10.245 : de préférence avec une charge qu'on a (haltères de 10 kg : pas « 17,5 kg pour Argent »). */
const lagOf = (L) => { const A = L.fams.filter((f) => !f.top).sort((a, b) => a.t - b.t || a.pct - b.pct), max = dbGear()?.max; return (max && A.find((f: any) => !(f.nw > max && catalogOf(f.ex)?.equip === 'd'))) || A[0]; };
/** Ligne du profil. */
export function levelRow() {
  const L = levelState();
  const who = tr({ none: 'visible par toi seul', friends: 'visible par tes amis', all: 'visible par tous' }[lvlShow() || 'none']);
  return `<button class="me-rank small-rank" data-action="rank-open">${emblem(Math.max(0, L.t), 34, L.t < 0 ? 'off' : '')}
    <span class="grow"><b class="p-rank">${levelName(L.t)}</b><span class="small muted">${tr('niveau de force')} · ${who}</span></span>${ic('chevR', 'chev')}</button>`;
}
/** Choix « qui voit mon niveau », demandé une fois (aucune réponse cochée d'avance). */
function showChoice() {
  const s = lvlShow(), opts: [string, string][] = [['none', 'Personne'], ['friends', 'Mes amis'], ...(!minor() ? [['all', 'Tout le monde'] as [string, string]] : [])];
  return `<div class="lv-show ${s ? '' : 'ask'}"><b>${tr(s ? 'Qui voit ton niveau' : 'Qui peut voir ton niveau ?')}</b>
    <div class="seg lv-seg">${opts.map(([k, l]) => `<button class="${s === k ? 'on' : ''}" data-action="lvl-show" data-k="${k}" aria-pressed="${s === k}">${tr(l)}</button>`).join('')}</div>
    <small>${tr(s === 'all' ? 'Sur ta fiche publique et pour tes amis.' : s === 'friends' ? 'Sur ta fiche, pour tes amis.' : 'Seulement le nom du niveau, jamais ton poids ni tes charges.')}</small></div>`;
}
/** Écran du niveau (remplace l'écran du rang). */
export function levelView() {
  const L = levelState(), cur = L.t, t = Math.max(0, cur), old = +(S.settings.oldRank ?? -1);
  const sub = cur < 0 ? tr(L.needWeight ? 'Note ton poids (Accueil › Pesée) : le niveau se calcule par rapport à lui.' : 'Fais une séance avec un des mouvements ci-dessous pour l\'obtenir.')
    : cur < LV_MAX ? tr('{p} % vers {l}', { p: Math.round(L.pct * 100), l: tr(LV_NAMES[cur + 1]) }) : tr('Le plus haut niveau');
  return `
  <h1 class="sr-only">${tr('Mon niveau de force')}</h1>
  <button class="plain" data-action="rank-close" style="margin:0 0 10px 0">${ic('chevL')}${tr('Retour')}</button>
  <div class="card rank-hero tier-${t}" style="--rk:${RANK_TIERS[t].c[1]}">
    <div class="rank-emblem"><div class="rank-spin ${cur < 0 ? 'off' : ''}" data-tier="${t}" aria-label="${tr('Emblème {l} : fais-le tourner du doigt', { l: levelName(cur) })}" role="img">${emblem(t, 180, cur < 0 ? 'off' : '')}</div></div>
    <div class="rank-name">${levelName(cur)}</div>
    <div class="sub">${sub}</div>
    ${cur >= 0 && cur < LV_MAX ? `<div class="bar rank-bar" style="margin:14px 0 4px"><i style="width:${Math.round(L.pct * 100)}%"></i></div>` : ''}
    ${levelWarn(L) ? `<div class="lv-note warn">${ic('clock')}<span>${levelWarn(L)}</span></div>` : ''}
    ${L.best > cur ? `<div class="lv-best">${emblem(L.best, 26)}<span>${tr('Meilleur niveau atteint :')} <b>${tr(LV_NAMES[L.best])}</b></span></div>` : ''}
    ${showChoice()}
  </div>
  <div class="card">
    <h2 style="margin-bottom:4px">${tr('Tes mouvements')}</h2>
    <p class="small muted" style="margin:0 0 6px">${tr('Ta meilleure série de chaque famille sur les 3 derniers mois, comparée à des repères pour ton poids du moment, ton âge et ton sexe.')}</p>
    ${L.fams.length ? L.fams.map(famRow).join('') : `<p class="empty">${tr('Pas encore de mouvement compté.')}</p>`}
    ${FAMS.filter((F) => !L.fams.some((f) => f.k === F.k)).length ? `<p class="small muted" style="margin-top:8px">${tr('Pas encore compté : {x}.', { x: FAMS.filter((F) => !L.fams.some((f) => f.k === F.k)).map((F) => tr(F.label).toLowerCase()).join(', ') })}</p>` : ''}
  </div>
  <div class="card">
    <h2 style="margin-bottom:12px">${tr('Les niveaux')}</h2>
    <div class="ladder">${LV_NAMES.map((x, i) => `<div class="rung ${i === cur ? 'cur' : i > cur ? 'locked' : ''}">${emblem(i, 46)}<span>${tr(x)}</span></div>`).join('')}</div>
    <p class="small muted" style="margin-top:10px">${tr('Ton niveau est celui de la majorité de tes familles de mouvements. Il compte tes 3 derniers mois : il monte quand ta force augmente, et redescend si tu ne la retrouves pas. Les semaines de pause ne comptent pas dans ces 3 mois. Ton meilleur niveau reste affiché.')}</p>
  </div>
  ${old >= 0 ? `<div class="card soft row nowrap">${emblem(old, 40)}<span class="grow"><b>${tr('Ancien rang : {r}', { r: tr(RANK_TIERS[old].name) })}</b><br><span class="small muted">${tr('Le rang d\'avant est devenu un badge : il reste dans tes badges.')}</span></span></div>` : ''}`;
}

/** Le prochain pas : vers le niveau suivant, ou pour rattraper son niveau quand un mouvement est en retard. v0.10.284 : le nom de l'exercice (« Hanches et dos : 22 kg × 11 » ne disait pas lequel). */
const lagTxt = (lag, cur) => (lag.t + 1 <= cur ? tr('{a} : {b} pour rattraper ton niveau', { a: esc(tr(lag.ex || lag.label)), b: esc(lag.next) }) : tr('{a} : {b} pour {c}', { a: esc(tr(lag.ex || lag.label)), b: esc(lag.next), c: tr(LV_NAMES[lag.t + 1]) }));
/** v0.10.245 · Les deux premières semaines, tant que les 5 mouvements ne sont pas mesurés : une estimation, pas une fête (Argent un jour, Bronze le lendemain). */
export const levelEarly = (L = levelState()) => L.fams.length < FAMS.length && !!S.sessions.length && daysBetween(S.sessions[0].date, dk()) < 14;
/** Après une séance : le niveau a-t-il monté ? (carte du récap) */
export function levelGainHTML(s) {
  if (s.lvBefore == null || s.lvAfter == null || s.lvAfter < 0) return '';
  const up = s.lvAfter > s.lvBefore, L = levelState(), t = s.lvAfter;
  const lag = lagOf(L);
  // v0.10.245 : on est Argent et les jambes sont Bronze : « pour Argent » ne se comprenait pas
  const early = levelEarly(L), pull = (early || S.sessions.length < 4) && t < LV_MAX ? tr('Prochain niveau : {x}', { x: tr(LV_NAMES[t + 1]) }) : lag ? lagTxt(lag, t) : tr('Tout en haut');   // v0.10.271 : premier jour, pas « 16 kg × 12 » (le double de ce qu'on vient de soulever, sans dire sur quoi)
  return `<button class="card rank-gain ${up && !early ? 'promo' : ''}" data-action="rank-open" style="--rk:${RANK_TIERS[t].c[1]}">
    ${emblem(t, up && !early ? 92 : 56, up && !early ? 'promo-em' : '')}
    <span class="grow">${early ? `<span class="sub">${tr(pl(L.fams.length) ? 'Première estimation : {a} mouvements sur {b}' : 'Première estimation : {a} mouvement sur {b}', { a: L.fams.length, b: FAMS.length })}</span>` : up ? `<span class="sub">${tr(s.lvAgain ? 'Niveau retrouvé !' : 'Nouveau niveau !')}</span>` : `<span class="sub">${tr('Niveau de force')}</span>`}<b class="rank-name sm">${tr(LV_NAMES[t])}</b>
      <span class="small muted">${pull}</span>
      ${t < LV_MAX ? `<span class="bar rank-bar" style="margin-top:8px"><i style="width:${Math.round(L.pct * 100)}%"></i></span>` : ''}</span></button>`;
}
