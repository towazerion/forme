import { cloudPushSummary, cloudPut, cloudQueue, cloudState, cloudUser } from './cloud.ts';
import { S, U, avg7, dk, esc, fromKg, kg, norm, round1, toKg } from './core.ts';
import { RANK_TIERS, emblem, rankOf, rankState } from './rank.ts';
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
   - Le niveau global est celui de la majorité de tes familles (médiane basse). Il ne redescend jamais :
     le meilleur atteint est gardé (S.settings.lvl).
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
  'squat barre': ['legs', 1], 'front squat': ['legs', 1.25], 'hack squat machine': ['legs', 0.85], 'presse à cuisses': ['legs', 0.5], 'goblet squat': ['legs', 1.6],
  'squat poids du corps': ['legs', 1, true], 'squat sauté': ['legs', 1.5, true], 'pistol squat assisté': ['legs', 5, true],
  'soulevé de terre': ['hips', 1], 'soulevé de terre roumain barre': ['hips', 1.3], 'soulevé de terre roumain haltères': ['hips', 2.6], 'good morning barre': ['hips', 2],
  'hip thrust barre': ['hips', 0.6], 'hip thrust machine': ['hips', 0.6], 'hip thrust haltère': ['hips', 0.65],
  'soulevé de terre roumain une jambe (poids du corps)': ['hips', 1.5, true], 'pont fessier une jambe': ['hips', 1.2, true], 'glute bridge': ['hips', 0.6, true],
  'développé couché barre': ['push', 1], 'développé couché': ['push', 1], 'développé incliné barre': ['push', 1.2], 'développé couché haltères': ['push', 2.5], 'développé incliné haltères': ['push', 2.8],
  'chest press (prise horizontale)': ['push', 0.9], 'converging chest press': ['push', 0.9], 'développé incliné machine': ['push', 1],
  'pompes': ['push', 1, true], 'pompes déclinées (pieds surélevés)': ['push', 1.3, true], 'pompes surélevées (mains sur un support)': ['push', 0.6, true],
  'pompes sur les genoux': ['push', 0.5, true], 'pompes contre un mur': ['push', 0.25, true], 'dips (barres parallèles)': ['push', 2, true],
  'développé militaire barre': ['press', 1], 'développé militaire': ['press', 1], 'développé militaire haltères': ['press', 2.5], 'développé arnold': ['press', 2.7], 'machine shoulder press': ['press', 0.85],
  'pompes piquées (pike push-up)': ['press', 1, true], 'pompes piquées mains surélevées': ['press', 0.7, true], 'pompes piquées pieds surélevés': ['press', 1.4, true],
  'rowing barre buste penché': ['pull', 1], 'rowing t-bar': ['pull', 0.9], 'rowing haltère un bras': ['pull', 2], 'rowing haltères buste penché': ['pull', 2.4],
  'rowing assis': ['pull', 0.9], 'rowing machine appui pectoral': ['pull', 0.9], 'lat pulldown': ['pull', 1], 'tirage prise serrée': ['pull', 1],
  'tractions': ['pull', 1, true], 'tractions prise neutre': ['pull', 1, true], 'tractions supination (chin-up)': ['pull', 1, true], 'rowing inversé (sous une table ou une barre)': ['pull', 0.35, true],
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
const repsCap = (n) => Math.min(12, Math.max(1, +n || 0));
const e1 = (w, reps) => w * (1 + repsCap(reps) / 30);
/** Meilleure performance d'un résultat : force max estimée (kg) ou reps au poids du corps. */
function bestOf(r, bw) {
  if (!r || !r.outcome || r.outcome === 'skip') return null;
  const reps = r.outcome === 'fail' || r.outcome === 'easy' ? (r.actual ?? r.reps) : r.reps;
  const sets = r.log?.length ? r.log.map((l) => ({ w: +l.w || 0, n: +l.reps || 0 })) : [{ w: +r.w || 0, n: +reps || 0 }];
  if (bw) { const n = Math.max(0, ...sets.map((x) => x.n)); return n ? { v: n, w: 0, n } : null; }
  let best = null;
  for (const x of sets) if (x.w > 0) { const v = e1(toKg(x.w), x.n); if (!best || v > best.v) best = { v, w: x.w, n: x.n }; }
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

export type FamState = { k: string, label: string, t: number, pct: number, ex: string, best: string, next: string, top: boolean };
/** Calcul du niveau à partir de tout l'historique. */
export function levelCalc(sessions = S.sessions) {
  const bw = bodyKg();
  const per: Record<string, { t: number, pct: number, ex: string, best: string, next: string, top: boolean }> = {};
  for (const F of FAMS) {
    const sc = lvScale(F.up);
    let pick = null;
    const seen: Record<string, { v: number, w: number, n: number, reps: number, bw: boolean, f: number, inc: number }> = {};
    for (const s of sessions) for (const r of s.results || []) {
      const m = LV_EX[norm(r.name)];
      if (!m || m[0] !== F.k) continue;
      const b = bestOf(r, m[2]);
      if (!b) continue;
      const cur = seen[r.name];
      if (!cur || b.v > cur.v) seen[r.name] = { ...b, reps: repsCap(r.reps), bw: !!m[2], f: m[1], inc: /haltère/i.test(r.name) ? 2 : 2.5 };
    }
    for (const [name, x] of Object.entries(seen)) {
      let p;
      if (x.bw) {
        const thr = (F.bwThr || []).map((n) => (n ? n * sc : 0));
        p = place(x.v * x.f, thr);
        p.best = `${x.v} reps`;
        p.nextTxt = p.next ? `${Math.ceil(p.next / x.f)} reps` : '';
      } else {
        if (!bw) continue;   // sans pesée, pas de rapport au poids
        const thr = F.thr.map((n) => n * sc);
        p = place((x.v * x.f) / bw, thr);
        const need = p.next ? (p.next * bw) / x.f : 0;   // force max à atteindre sur cet exercice
        const w = need ? Math.ceil(fromKg(need / (1 + x.reps / 30)) / x.inc) * x.inc : 0;
        p.best = `${kg(x.w)} ${U()} × ${x.n}`;
        p.nextTxt = w ? `${kg(w)} ${U()} × ${x.reps}` : '';
      }
      const score = p.t + p.pct;
      if (!pick || score > pick.score) pick = { score, t: p.t, pct: p.pct, ex: name, best: p.best, next: p.nextTxt, top: !p.next };
    }
    if (pick) per[F.k] = { t: pick.t, pct: pick.pct, ex: pick.ex, best: pick.best, next: pick.next, top: pick.top };
  }
  const fams: FamState[] = FAMS.filter((F) => per[F.k]).map((F) => ({ k: F.k, label: F.label, ...per[F.k] }));
  const ts = fams.map((f) => f.t).sort((a, b) => a - b);
  const t = ts.length ? ts[Math.floor((ts.length - 1) / 2)] : -1;
  // avancée globale : part des familles déjà au niveau suivant, plus l'avancée de celles qui y vont
  const pct = t < 0 || t >= LV_MAX ? (t >= LV_MAX ? 1 : 0) : fams.reduce((n, f) => n + (f.t > t ? 1 : f.t === t ? f.pct : 0), 0) / Math.max(1, fams.length);
  return { t, pct, fams, bw, needWeight: !bw && sessions.some((s) => (s.results || []).some((r) => { const m = LV_EX[norm(r.name)]; return m && !m[2]; })) };
}

/** Le niveau affiché : jamais en dessous du meilleur atteint. */
export function levelState(sessions = S.sessions) {
  const c = levelCalc(sessions), peak = S.settings.lvl || { t: -1, f: {} };
  const t = Math.max(c.t, peak.t ?? -1);
  const fams = c.fams.map((f) => { const pk = peak.f?.[f.k] ?? -1; return pk > f.t ? { ...f, t: pk, pct: 0 } : f; });
  return { ...c, t, pct: t > c.t ? 0 : c.pct, fams };
}
/** Garde le meilleur niveau atteint (après une séance). Rend true si le niveau global a monté. */
export function levelKeep() {
  const c = levelCalc(), peak = S.settings.lvl || { t: -1, f: {} };
  const f = { ...(peak.f || {}) };
  for (const x of c.fams) f[x.k] = Math.max(f[x.k] ?? -1, x.t);
  const t = Math.max(peak.t ?? -1, c.t);
  const up = t > (peak.t ?? -1);
  S.settings.lvl = { t, f };
  return up;
}
export const levelName = (t) => (t >= 0 ? LV_NAMES[Math.min(LV_MAX, t)] : 'Pas encore de niveau');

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
export function onlineLevel(p = cloudState().profile) {
  if (!cloudUser()) return;
  cloudPushSummary();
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
  BADGES.push({ id: 'rk', ic: 'shield', name: `Rang ${RANK_TIERS[t].name}`, desc: 'Ton meilleur rang, avant le niveau de force', v: () => 1, goal: 1 });
}

/* ---------- Écrans ---------- */
const famRow = (f: FamState) => `<div class="lv-row">${emblem(f.t, 40)}<span class="grow"><b>${esc(f.label)}</b>
  <small>${esc(f.ex)} · ${esc(f.best)}</small>
  ${f.top ? '<small>Tout en haut</small>' : `<span class="bar"><i style="width:${Math.round(f.pct * 100)}%"></i></span><small>${LV_NAMES[f.t + 1]} : ${esc(f.next)}</small>`}</span>
  <span class="lv-pill">${LV_NAMES[f.t]}</span></div>`;

/** Petite pastille de l'accueil. */
export function levelChip() {
  const L = levelState();
  return L.t >= 0 ? `<button class="rank-chip" data-action="rank-open" aria-label="Mon niveau de force : ${levelName(L.t)}">${emblem(L.t, 30)}<b>${levelName(L.t)}</b></button>`
    : `<button class="rank-chip lv-none" data-action="rank-open" aria-label="Mon niveau de force">${emblem(0, 30, 'off')}<b>Niveau</b></button>`;
}
/** Carte de l'onglet Progrès › Muscles. */
export function levelCard() {
  const L = levelState(), cur = L.t;
  // le prochain pas utile : la famille la plus en retard (celle qui retient le niveau global)
  const lag = L.fams.filter((f) => !f.top).sort((a, b) => a.t - b.t || a.pct - b.pct)[0];
  const sub = cur < 0 ? (L.needWeight ? 'Note ton poids pour le calculer' : 'Il apparaît après tes premières séances')
    : lag ? `${esc(lag.label)} : ${esc(lag.next)} pour ${LV_NAMES[lag.t + 1]}` : 'Tout en haut';
  return `<button class="card p-rank-card" data-action="rank-open" aria-label="Voir mon niveau de force">${emblem(Math.max(0, cur), 60, cur < 0 ? 'off' : '')}
    <span class="grow"><span class="sub">Niveau de force</span><b>${levelName(cur)}</b>${cur >= 0 && cur < LV_MAX ? `<span class="bar"><i style="width:${Math.round(L.pct * 100)}%"></i></span>` : ''}
      <span class="small muted">${sub}</span></span>${ic('chevR', 'chev')}</button>`;
}
/** Ligne du profil. */
export function levelRow() {
  const L = levelState();
  const who = { none: 'visible par toi seul', friends: 'visible par tes amis', all: 'visible par tous' }[lvlShow() || 'none'];
  return `<button class="me-rank small-rank" data-action="rank-open" aria-label="Voir mon niveau de force">${emblem(Math.max(0, L.t), 34, L.t < 0 ? 'off' : '')}
    <span class="grow"><b class="p-rank">${levelName(L.t)}</b><span class="small muted">niveau de force · ${who}</span></span>${ic('chevR', 'chev')}</button>`;
}
/** Choix « qui voit mon niveau », demandé une fois (aucune réponse cochée d'avance). */
function showChoice() {
  const s = lvlShow(), opts: [string, string][] = [['none', 'Personne'], ['friends', 'Mes amis'], ...(!minor() ? [['all', 'Tout le monde'] as [string, string]] : [])];
  return `<div class="lv-show ${s ? '' : 'ask'}"><b>${s ? 'Qui voit ton niveau' : 'Qui peut voir ton niveau ?'}</b>
    <div class="seg lv-seg">${opts.map(([k, l]) => `<button class="${s === k ? 'on' : ''}" data-action="lvl-show" data-k="${k}" aria-pressed="${s === k}">${l}</button>`).join('')}</div>
    <small>${s === 'all' ? 'Sur ta fiche publique et pour tes amis.' : s === 'friends' ? 'Sur ta fiche, pour tes amis.' : 'Seulement le nom du niveau, jamais ton poids ni tes charges.'}</small></div>`;
}
/** Écran du niveau (remplace l'écran du rang). */
export function levelView() {
  const L = levelState(), cur = L.t, t = Math.max(0, cur), old = +(S.settings.oldRank ?? -1);
  const sub = cur < 0 ? (L.needWeight ? 'Note ton poids (Accueil › Pesée) : le niveau se calcule par rapport à lui.' : 'Fais une séance avec un des mouvements ci-dessous pour l\'obtenir.')
    : cur < LV_MAX ? `${Math.round(L.pct * 100)} % vers ${LV_NAMES[cur + 1]}` : 'Le plus haut niveau';
  return `
  <button class="plain" data-action="rank-close" style="margin:0 0 10px 0">${ic('chevL')}Retour</button>
  <div class="card rank-hero tier-${t}" style="--rk:${RANK_TIERS[t].c[1]}">
    <div class="rank-emblem"><div class="rank-spin ${cur < 0 ? 'off' : ''}" data-tier="${t}" aria-label="Emblème ${levelName(cur)} : fais-le tourner du doigt" role="img">${emblem(t, 180, cur < 0 ? 'off' : '')}</div></div>
    <div class="rank-name">${levelName(cur)}</div>
    <div class="sub">${sub}</div>
    ${cur >= 0 && cur < LV_MAX ? `<div class="bar rank-bar" style="margin:14px 0 4px"><i style="width:${Math.round(L.pct * 100)}%"></i></div>` : ''}
    <div class="lv-note">${ic('shield')}<span>Il ne redescend jamais : une pause, une blessure ou une grossesse ne te font rien perdre.</span></div>
    ${showChoice()}
  </div>
  <div class="card">
    <h2 style="margin-bottom:4px">Tes mouvements</h2>
    <p class="small muted" style="margin:0 0 6px">Ta meilleure série de chaque famille, comparée à des repères pour ton poids${L.bw ? ` (${kg(round1(fromKg(L.bw)))} ${U()})` : ''}, ton âge et ton sexe.</p>
    ${L.fams.length ? L.fams.map(famRow).join('') : '<p class="empty">Pas encore de mouvement compté.</p>'}
    ${FAMS.filter((F) => !L.fams.some((f) => f.k === F.k)).length ? `<p class="small muted" style="margin-top:8px">Pas encore compté : ${FAMS.filter((F) => !L.fams.some((f) => f.k === F.k)).map((F) => F.label.toLowerCase()).join(', ')}.</p>` : ''}
  </div>
  <div class="card">
    <h2 style="margin-bottom:12px">Les niveaux</h2>
    <div class="ladder">${LV_NAMES.map((x, i) => `<div class="rung ${i === cur ? 'cur' : i > cur ? 'locked' : ''}">${emblem(i, 46)}<span>${x}</span></div>`).join('')}</div>
    <p class="small muted" style="margin-top:10px">Ton niveau est celui de la majorité de tes familles de mouvements. Pas de points ni de saison : il monte quand tu deviens plus fort. Ta régularité, elle, se voit dans ta série de semaines.</p>
  </div>
  ${old >= 0 ? `<div class="card soft row nowrap">${emblem(old, 40)}<span class="grow"><b>Ancien rang : ${RANK_TIERS[old].name}</b><br><span class="small muted">Le rang d'avant est devenu un badge : il reste dans tes badges.</span></span></div>` : ''}`;
}

/** Après une séance : le niveau a-t-il monté ? (carte du récap) */
export function levelGainHTML(s) {
  if (s.lvBefore == null || s.lvAfter == null || s.lvAfter < 0) return '';
  const up = s.lvAfter > s.lvBefore, L = levelState(), t = s.lvAfter;
  const lag = L.fams.filter((f) => !f.top).sort((a, b) => a.t - b.t || a.pct - b.pct)[0];
  return `<button class="card rank-gain ${up ? 'promo' : ''}" data-action="rank-open" style="--rk:${RANK_TIERS[t].c[1]}">
    ${emblem(t, up ? 92 : 56, up ? 'promo-em' : '')}
    <span class="grow">${up ? '<span class="sub">Nouveau niveau !</span>' : '<span class="sub">Niveau de force</span>'}<b class="rank-name sm">${LV_NAMES[t]}</b>
      <span class="small muted">${lag ? `${esc(lag.label)} : ${esc(lag.next)} pour ${LV_NAMES[lag.t + 1]}` : 'Tout en haut'}</span>
      ${t < LV_MAX ? `<span class="bar rank-bar" style="margin-top:8px"><i style="width:${Math.round(L.pct * 100)}%"></i></span>` : ''}</span></button>`;
}
