import { plusCalm, plusTag } from './plusui.ts';
import { afterLeft, sickOn } from './care.ts';
import { $, BU, S, UI, actKcalOf, addDays, bwT, daysBetween, dk, esc, fmtDate, kcalGoalOf, kcalOf, mealsOf, save, weightStatus } from './core.ts';
import { cyc, cycleOn, cycleRedFlag } from './cycle.ts';
import { foodLow } from './foodlog.ts';
import { nf, pl, tr } from './i18n.ts';
import { goTo } from './main.ts';
import { mamaKcal, mamaLately, mamaMode, mamaModeAt, mamaNoGoal, pregInfo } from './mama.ts';
import { GOALS, advisedNutrition, bmr, isMinor, isObese, kcalFloor, noDeficit, profileOf } from './plan.ts';
import { plusAsk, plusOn, trialLeft, trialOn } from './plus.ts';
import { chart, render } from './render.ts';
import { buzz, closeSheet, ic, rowLine, showSheet } from './ui.ts';

/* Stedy · spend.ts (v0.10.311) : « Ta vraie dépense » (Stedy+, clé 'spend').
   Ce que la personne dépense par jour, déduit de ses repas notés et de sa balance, sans formule :
     poids(t) = poids de départ + (tout ce qui a été mangé jusqu'à t − dépense × t) / 7 700
   Une droite de régression sur « poids − énergie mangée cumulée / 7 700 » donne donc la dépense : une grosse semaine au milieu ne fausse rien,
   et aucune pesée ne compte plus qu'une autre. C'est la même chose que « énergie mangée moyenne − variation des réserves ».
   La fonction INFORME : elle n'écrit rien, ne change aucun objectif. L'ajustement gratuit des calories (core.ts › nutritionAdvice) ne la lit pas.
   Ce qui n'entre jamais dans le calcul : aujourd'hui, les journées incomplètes, les premiers jours d'un changement de calories (eau),
   ce qui précède une absence, une maladie ou une grossesse. Pas de chiffre du tout : moins de 18 ans, grossesse et après, malade,
   plus de règles depuis 3 mois, trop peu mangé.
   Réglé sur 200 personnes virtuelles : la vraie dépense est dans la marge au moins 85 fois sur 100, QUAND presque tout est noté (oublis de 0 à 7 %).
   Avec 10 à 20 % d'oublis tous les jours (courant), elle est au-dessus de la marge deux fois sur trois : aucun calcul ne peut le voir. L'écran le dit
   (« Comment c'est calculé », et sous le chiffre quand il est nettement plus bas que l'estimation) ; ne jamais écrire la promesse sans sa condition. */

export const SP = {
  MIN: 14, MAX: 42,        // jours regardés
  DAYS: 10, SHARE: 0.6,    // journées complètes : au moins 10, et 6 sur 10
  W: 5, SPAN: 12,          // pesées : au moins 5, étalées sur 12 jours
  GAP: 7,                  // 7 jours de suite sans repas notés : on repart après
  WATER: 10, UP: 7,        // jours laissés de côté après une baisse, ou une hausse, des calories
  OLD: 28,                 // un résultat arrêté (calories changées, absence) se montre encore 28 jours
  WIDE: 400,               // au-delà de ± 400 kcal, le chiffre ne servirait à rien : on attend
  KG: 7700, Z: 1.3, SD: 0.5,   // kcal par kilo ; largeur de la marge ; bruit attendu de la balance (kg)
  LOW: 1.1, HIGH: 2.4,     // × le métabolisme de base : en dehors, les notes sont sans doute incomplètes
};
type Weigh = { t: number; kg: number };
export type Fit = { e: number; half: number; up: number; mean: number; sd: number; n: number; w: number; len: number; part: number };
export type Spend = Fit & { from: string; end: string; lo: number; hi: number; b: number };

/* ---------- Le calcul, sans rien lire de l'app ---------- */
/** kc : énergie de chaque jour (null : journée incomplète). part : ce qui est noté des journées incomplètes. W : pesées, t = nombre de jours écoulés.
    cy : ampleur (kg) de la rétention d'eau du cycle. sd0 : bruit de la balance attendu, corrigé par ce qu'on mesure, sauf si known. wet : eau encore en mouvement au premier jour (kg). null : pas assez pour parler. */
export function spendFit(kc: (number | null)[], W: Weigh[], cy = 0, part: number[] = [], sd0 = SP.SD, known = false, wet = 0): Fit | null {
  const len = kc.length, L = kc.filter((x): x is number => x != null), n = L.length;
  if (len < SP.MIN || n < SP.DAYS || n < len * SP.SHARE) return null;
  const mean = L.reduce((a, b) => a + b, 0) / n, sdK = Math.sqrt(L.reduce((a, b) => a + (b - mean) ** 2, 0) / (n - 1)) || 0;
  const cum = [0]; for (const x of kc) cum.push(cum[cum.length - 1] + (x ?? mean));
  const fit = (P: Weigh[]) => {
    const tm = P.reduce((a, p) => a + p.t, 0) / P.length, sxx = P.reduce((a, p) => a + (p.t - tm) ** 2, 0), y = P.map((p) => p.kg - cum[p.t] / SP.KG), ym = y.reduce((a, b) => a + b, 0) / P.length;
    const c = P.map((p) => (p.t - tm) / sxx), s = c.reduce((a, x, i) => a + x * y[i], 0);
    return { c, s, r: P.map((p, i) => y[i] - ym - s * (p.t - tm)) };
  };
  const enough = (P: Weigh[]) => P.length >= SP.W && P[P.length - 1].t - P[0].t >= SP.SPAN;
  let P = W.filter((p) => p.t >= 0 && p.t <= len).sort((a, b) => a.t - b.t); if (!enough(P)) return null;
  let F = fit(P);
  // une pesée aberrante (faute de frappe, habillé, autre balance) sort du calcul, une seule fois
  const dev = [...F.r].map(Math.abs).sort((a, b) => a - b)[P.length >> 1] * 1.48, keep = P.filter((_, i) => Math.abs(F.r[i]) <= Math.max(1.5, 4 * dev));
  if (keep.length < P.length) { P = keep; if (!enough(P)) return null; F = fit(P); }
  const e = -F.s * SP.KG, s2 = known ? sd0 ** 2 : (8 * sd0 ** 2 + F.r.reduce((a, r) => a + r * r, 0)) / (8 + P.length - 2);
  // la marge : 1. la balance ; plus de la moitié du bruit est de l'eau qui reste plusieurs jours (deux pesées voisines se trompent ensemble)
  let v = 0; for (let i = 0; i < P.length; i++) for (let j = 0; j < P.length; j++) v += F.c[i] * F.c[j] * s2 * (i === j ? 1 : 0.6 * 0.7 ** Math.abs(P[i].t - P[j].t));
  // 2. le cycle : une vague de 28 jours, au plus mauvais moment
  if (cy) { const w = (2 * Math.PI) / 28, re = F.c.reduce((a, x, i) => a + x * Math.cos(w * P[i].t), 0), im = F.c.reduce((a, x, i) => a + x * Math.sin(w * P[i].t), 0); v += (cy ** 2 / 2) * (re ** 2 + im ** 2); }
  // et ce qui reste de l'eau des premiers jours (changement de calories, retour)
  if (wet) v += (wet * F.c.reduce((a, x, i) => a + x * Math.exp(-P[i].t / 5), 0)) ** 2;
  v *= SP.KG ** 2;
  // 3. les journées qui manquent : on ne sait pas ce qui a été mangé, et on oublie plus souvent les grosses journées
  let miss = 0, low = 0;
  kc.forEach((x, d) => {
    const b = P.reduce((a, p, i) => a + (p.t > d ? F.c[i] : 0), 0);   // le poids de ce jour dans la moyenne
    if (x != null) { v += (b * 0.1 * mean) ** 2; return; }
    v += (b * Math.max(sdK, 0.15 * mean)) ** 2; miss += b; if (part[d] > 0) low += b * Math.max(0, mean - part[d]);
  });
  v += (0.12 * mean * miss) ** 2 + (0.35 * low) ** 2;
  // 4. les petits oublis de tous les jours (huile, boissons), et un kilo qui ne vaut pas toujours 7 700 kcal
  v += (0.045 * mean) ** 2 + (0.12 * (mean - e)) ** 2;
  // up : on oublie de noter bien plus souvent qu'on n'en rajoute ; la marge monte un peu plus haut, surtout avec des repas manquants
  const np = kc.filter((x, d) => x == null && part[d] > 0).length;
  return { e, half: SP.Z * Math.sqrt(v), up: mean * (0.02 + 0.15 * (np / len)), mean, sd: Math.sqrt(s2), n, w: P.length, len, part: np };
}

/* ---------- Les données de la personne ---------- */
/** Métabolisme de base (plan.ts) : il faut l'âge, la taille et une pesée. */
const base = () => bmr(profileOf(), weightStatus().now) || 0;
/** Une journée assez complète pour ce calcul, plus exigeant que la moyenne de la semaine (foodNoted) : le déjeuner et le dîner, ou au moins 80 % de l'objectif,
    et jamais moins de 60 % du métabolisme de base. Une journée à 600 kcal est une journée mal notée, pas une petite dépense. */
export function spendDay(d: string, b = base()): 'ok' | 'part' | '' {
  const k = kcalOf(d); if (!(k > 0)) return '';
  const s = new Set(mealsOf(d).filter((m) => m.kcal > 0).map((m) => m.slot)), g = kcalGoalOf(d);
  return k >= Math.max(800, b * 0.6) && ((s.has('Déjeuner') && s.has('Dîner') && k >= g * 0.4) || k >= g * 0.8) ? 'ok' : 'part';
}
/** Rétention d'eau du cycle à prévoir (kg) : règles naturelles suivies, ou femme de 18 à 54 ans qui ne suit pas son cycle ici. */
function cycleKg() {
  const c = cycleOn() ? cyc() : null, p = profileOf();
  return c ? (c.mode === 'natural' ? 0.6 : 0) : p.sex === 'f' && p.age < 55 ? 0.6 : 0;
}
type Data = { from: string; end: string; kc: (number | null)[]; part: number[]; W: Weigh[]; why: '' | 'water' | 'back' | 'start' | 'sick' };
/** Les jours utilisables jusqu'au jour « end » : après le dernier changement de calories, la dernière absence, la dernière maladie, la dernière grossesse. */
function gather(end: string, b: number, min = ''): Data {
  let from = addDays(end, 1 - SP.MAX), why: Data['why'] = '';
  const later = (d: string, w: Data['why']) => { if (d > from) { from = d; why = w; } }, low = addDays(end, 1 - 2 * SP.MAX);
  const st = S.settings, ok = (d: string) => spendDay(d, b) === 'ok';
  // l'eau des premiers jours : un changement d'objectif d'au moins 250 kcal, ou le départ d'un plan (avant, on ne sait pas ce qui était mangé)
  const L = (st.kcalLog || []).filter((x) => x?.until && +x.kcal > 0);
  L.forEach((x, i) => { const at = addDays(x.until, 1), d = (+(L[i + 1]?.kcal ?? st.kcal) || 0) - x.kcal; if (at <= end && at > low && Math.abs(d) >= 250) later(addDays(at, d < 0 ? SP.WATER : SP.UP), 'water'); });
  const plan = [...(st.plan || [])].filter((x) => x?.date && x.kg).sort((x, y) => x.date.localeCompare(y.date)), p0 = plan[0]?.date, dir = plan.length > 1 ? Math.sign(plan[plan.length - 1].kg - plan[0].kg) : 0;
  if (p0 && dir && p0 <= end && p0 > low && Array.from({ length: 14 }, (_, i) => addDays(p0, -1 - i)).filter(ok).length < 4) later(addDays(p0, dir < 0 ? SP.WATER : SP.UP), 'water');
  // reprise de la muscu après au moins deux semaines d'arrêt : les muscles se regonflent d'eau
  const D = [...new Set<string>((S.sessions || []).filter((s) => !s.cardio && s.date <= end && s.date > addDays(low, -30)).map((s) => s.date))].sort();
  D.forEach((d, i) => { if (i && daysBetween(D[i - 1], d) >= 14 && d > low) later(addDays(d, SP.UP), 'back'); });
  // toute première séance d'un débutant : même eau dans les muscles (environ un kilo, soit 300 kcal par jour de moins sur trois semaines)
  if (D[0] > low && profileOf().level === 'new' && !(S.sessions || []).some((s) => !s.cardio && s.date < D[0])) later(addDays(D[0], SP.UP), 'start');
  // malade : le jour du « Je vais mieux », et les pauses de santé
  const ill = (Array.isArray(st.rankPauses) ? st.rankPauses : []).filter((p) => p?.care && p.s);
  for (const d of [S.care?.at, ...ill.map((p) => p.e)]) if (d && d <= end && d > low) later(addDays(d, 3), 'sick');
  if (ill.some((p) => p.s <= end && (!p.e || p.e >= end))) later(addDays(end, 1), 'sick');   // en pleine maladie : rien à ce jour-là
  // absence : une semaine de suite sans journée complète ; on repart trois jours après le retour (sel, voyage)
  let run = 0; for (let d = end; d >= from; d = addDays(d, -1)) {
    if (S.cycle && mamaModeAt(d)) { later(addDays(d, 1), 'back'); break; }
    run = ok(d) ? 0 : run + 1;
    if (run >= SP.GAP) { const back = addDays(d, SP.GAP), was = Array.from({ length: 28 }, (_, i) => addDays(d, -1 - i)).some(ok); later(was ? addDays(back, 3) : back, was ? 'back' : why); break; }
  }
  if (min > from) from = min;   // résultat offert : même premier jour qu'à l'ouverture, même si l'objectif a changé depuis
  const n = Math.max(0, daysBetween(from, end) + 1), days = from > end ? [] : Array.from({ length: n }, (_, i) => addDays(from, i)), raw = days.map((d) => (ok(d) ? kcalOf(d) : null));
  // une journée très en dessous des autres est sans doute incomplète, même avec un déjeuner et un dîner
  const m = raw.filter((x): x is number => x != null).sort((x, y) => x - y), mid = m[m.length >> 1] || 0, kc = raw.map((x) => (x != null && x < mid * 0.6 ? null : x));
  const by = new Map<string, number>(); for (const w of S.weights || []) if (w.date >= from && w.date <= addDays(end, 1) && +w.kg > 0) by.set(w.date, +w.kg);
  return { from, end, kc, part: days.map((d, i) => (kc[i] == null ? kcalOf(d) : 0)), W: [...by].map(([d, kg]) => ({ t: daysBetween(from, d), kg })), why };
}
/** La meilleure période : on essaie de partir plus tard, quand les notes du début sont trop pauvres. */
function best(D: Data, cy: number, step = 1, sd0 = SP.SD, known = false): (Fit & { from: string; end: string }) | null {
  let B: any = null, end = D.kc.length; while (end && D.kc[end - 1] == null) end--;   // jours vides à la fin : la période s'arrête au dernier jour complet
  for (let i = 0; end - i >= SP.MIN; i += step) {
    if (D.kc[i] == null) continue;
    const F = spendFit(D.kc.slice(i, end), D.W.filter((w) => w.t >= i).map((w) => ({ ...w, t: w.t - i })), cy, D.part.slice(i, end), sd0, known, D.why ? 0.3 * Math.exp(-i / 5) : 0);
    if (F && (!B || F.half < B.half)) B = { ...F, from: addDays(D.from, i), end: addDays(D.from, end - 1) };
  }
  return B;
}
const r50 = (x: number) => Math.round(x / 50) * 50;
/** La dépense calculée au soir du jour « end ». null : pas assez de données, ou une marge trop large. odd : les notes et la balance ne vont pas ensemble. */
export function spendAt(end: string, b = base(), D = gather(end, b)): (Spend & { odd?: 'low' | 'high' }) | null {
  const F = b ? best(D, cycleKg()) : null; if (!F || F.half > SP.WIDE) return null;
  const odd = F.e < b * SP.LOW ? 'low' : F.e > b * SP.HIGH ? 'high' : undefined;
  const lo = Math.max(Math.floor((F.e - F.half) / 50) * 50, Math.ceil(b / 50) * 50), hi = Math.min(Math.ceil((F.e + F.half + F.up) / 50) * 50, Math.floor((b * 2.5) / 50) * 50);
  return { ...F, b, lo, hi, ...(odd ? { odd } : {}) };
}
/** Ce qu'il manque : le plus petit nombre de jours complets, puis de pesées, avec lesquels la marge deviendrait utile. */
export function spendNeed(D: Data, b: number): { days: number; weighs: number; at: string } | null {
  const L = D.kc.filter((x): x is number => x != null), m = L.length ? L.reduce((a, x) => a + x, 0) / L.length : b * 1.5, cy = cycleKg(), wait = Math.max(0, daysBetween(D.end, D.from) - 1), last = D.W.length ? D.W.reduce((a, w) => (w.t >= a.t ? w : a)).kg : 70;
  const got = L.length >= SP.DAYS ? best(D, cy, 3)?.sd ?? SP.SD : SP.SD;
  const tryIt = (k: number, w: number) => { const kc = [...D.kc, ...Array(k).fill(m)], N = kc.length, W = [...D.W]; for (let i = 0; i < w; i++) W.push({ t: N - Math.round((i * k) / w), kg: last });
    // seule la marge compte ici : les pesées à venir sont posées sur la droite, leur bruit est celui déjà vu
    const P = [...new Map(W.map((x) => [x.t, x])).values()], F = best({ ...D, kc, part: [...D.part, ...Array(k).fill(0)], W: P.map((x) => ({ t: x.t, kg: 70 })) }, cy, 3, got, true); return !!F && F.half <= SP.WIDE * 0.95; };
  for (let k = 1; k <= SP.MAX; k++) { const max = Math.min(k, Math.ceil((k * 4) / 7) + 1); if (!tryIt(k, max)) continue; let w = 0; while (w < max && !tryIt(k, w)) w++;   // quatre pesées par semaine au plus : on ne demande pas de monter sur la balance tous les jours
    return { days: k, weighs: w, at: addDays(D.end, wait + k + 1) }; }
  return null;
}

/* ---------- Ce que la personne voit ---------- */
/** Pas de chiffre du tout : la raison, ou ''. Vaut partout où la dépense s'affiche. */
export function spendBlock(): '' | 'age' | 'preg' | 'post' | 'red' | 'sick' | 'low' {
  if (isMinor(profileOf())) return 'age';
  if (pregInfo()) return 'preg';
  if (mamaMode() || mamaNoGoal() || mamaKcal() != null || (mamaLately() && !(cyc().post as any)?.loss)) return 'post';
  if (sickOn()) return 'sick';
  if (cycleRedFlag()) return 'red';
  return foodLow() ? 'low' : '';
}
export type SpendState = { k: 'block' | 'me' | 'need' | 'odd' | 'ready'; why?: string; r?: Spend & { odd?: string }; D?: Data; need?: ReturnType<typeof spendNeed> };
/** Où en est la personne aujourd'hui : la ligne de Progrès, celle de « Mon objectif » et la feuille lisent la même chose. */
export function spendState(today = dk(), min = ''): SpendState {
  const why = spendBlock(); if (why) return { k: 'block', why };
  const p = profileOf(); if (!p.age || !p.height) return { k: 'me' };
  const b = base(), D = gather(addDays(today, -1), b, min); let r = spendAt(D.end, b, D), need: SpendState['need'];
  if (!r) {
    need = spendNeed(D, b || 1500);
    // calories changées, vacances, rhume : ce qui a été mesuré juste avant reste bon à savoir pendant quatre semaines, avec sa date
    for (let i = 2; b && !r && i <= SP.OLD; i++) { const d = addDays(today, -i); r = spendAt(d, b, gather(d, b, min)); if (r?.odd) r = null; }
    if (!r) return { k: 'need', D, need };
  }
  // mangé moins que le plancher de Stedy, semaine après semaine : même réponse que « trop peu mangé », jamais un chiffre
  if (r.mean < kcalFloor() * 0.97) return { k: 'block', why: 'low' };
  return { k: r.odd ? 'odd' : 'ready', r, D, need };
}
/* ---------- Le premier résultat, offert (v0.10.321) ----------
   Avec un cycle, l'eau retenue cache la tendance du poids : il faut environ cinq semaines de notes, donc plus que les jours offerts. Chez une femme de moins de 55 ans,
   le premier résultat est offert, une seule fois. Il ne bouge plus et reste visible quatre semaines (SP.OLD) ; Stedy+ le tient à jour.
   settings.spendGift : le jour où il a été ouvert, ou « seen » s'il a déjà été vu avec Stedy+. */
const slow = () => { const p = profileOf(); return p.age < 55 && (cycleKg() > 0 || p.sex === 'f'); };
/** '' : rien d'offert (Stedy+, jours offerts en cours, déjà eu). 'new' : pas encore ouvert. Une date : ouvert ce jour-là, encore visible. */
export function spendGift(today = dk()): string {
  if (plusOn(today) || trialLeft(today) > 0) return '';
  const g = S.settings.spendGift, n = g && g !== 'seen' ? daysBetween(g, today) : 0;
  if (!g || n < 0) return slow() ? 'new' : '';   // n < 0 : ouvert pendant que l'horloge avançait
  return g !== 'seen' && n <= SP.OLD ? g : '';
}
/** Ce qui se montre aujourd'hui. open : le chiffre peut être vu. Résultat offert : celui du jour où il a été ouvert. */
export function spendView(today = dk()): { st: SpendState; open: boolean; gift: string; day: string } {
  const gift = spendGift(today); let day = gift && gift !== 'new' ? gift : today, st = spendState(day, gift && gift !== 'new' ? S.settings.spendFrom : '');
  if (day !== today && !['ready', 'block'].includes(st.k)) { day = today; st = spendState(today); }   // des repas ou des pesées effacés depuis
  return { st, open: !!gift || plusOn(today), gift, day };
}
const giftTag = () => (!spendGift() ? plusTag() : plusCalm() ? '' : ` <span class="plus-tag trial">${tr('Cadeau')}</span>`);
const WEEKS = 10;
/** Une valeur par semaine, la dernière est celle d'aujourd'hui. null : semaine sans assez de notes. */
export function spendWeeks(today = dk(), b = base()) {
  return Array.from({ length: WEEKS }, (_, i) => { const d = addDays(today, -1 - 7 * (WEEKS - 1 - i)), r = spendAt(d, b); return { d, e: r && !r.odd ? r50(r.e) : null }; });
}
const K = (n: number) => nf(n), sNeed = (n: NonNullable<SpendState['need']>) => {
  const a = tr(pl(n.days) ? '{n} jours complets' : '{n} jour complet', { n: n.days }), c = n.weighs ? tr(pl(n.weighs) ? '{n} pesées' : '{n} pesée', { n: n.weighs }) : '';
  return c ? tr('Encore {a} et {b}', { a, b: c }) : tr('Encore {a}', { a });
};
const day = (d: string) => fmtDate(d, { day: 'numeric', month: 'long' }).replace(/ /g, '\u00a0');   // « 14 » et « décembre » ne se séparent pas en fin de ligne
/** L'estimation de Stedy, sports notés compris, sur la même période : c'est elle qu'on compare. */
function against(r: Spend) {
  const A: any = advisedNutrition(), n = daysBetween(r.from, r.end) + 1; let act = 0; for (let i = 0; i < n; i++) act += actKcalOf(addDays(r.from, i)); act /= n;
  return { A, act, est: A ? A.tdee + act : 0, aim: S.settings.kcal + act };
}
/** En une phrase : l'objectif actuel, face à cette dépense. go : l'écart est net et fiable, l'écran de l'objectif vaut le détour.
    Maigre (sous le bas de la zone santé, quel que soit l'objectif) : aucune phrase ni aucun bouton ne pousse à manger moins. */
export function spendMeans(r: Spend, today = dk()): { t: string; go: boolean; tone: 'info' | 'warn'; low?: boolean } {
  const { A, act, est, aim } = against(r); if (!A) return { t: '', go: false, tone: 'info' };
  const p = profileOf(), kg = weightStatus().now || 0, thin = !!A.under || noDeficit(p, kg), d = aim - r.e, dir = A.recomp ? 0 : (GOALS[p.goal] || GOALS.muscle).dir;
  if (A.under || (thin && d < -100)) return { t: tr('Ton poids est déjà bas pour ta taille : mange au moins ça chaque jour.'), go: false, tone: 'info', low: d < -100 };
  const o = tr(act >= 50 ? 'Ton objectif ({k} kcal avec tes sports)' : 'Ton objectif ({k} kcal)', { k: K(act >= 50 ? r50(aim) : S.settings.kcal) }), n = K(Math.max(50, r50(Math.abs(d))));
  const rest = d < 0 && !isObese(p, kg) && S.settings.kcal < r.b;   // sous le métabolisme de base : l'écran de l'objectif le signale déjà (kcalBounds), la phrase aussi
  const deep = rest || (dir < 0 && d < -Math.max(750, kg * 11)), much = dir > 0 && d > 700 && !thin;   // 1 % du poids par semaine
  const t = rest ? tr('{o} est sous ce que ton corps dépense même au repos : c\'est trop peu. Remonte un peu, tu gardes ton muscle et ton énergie.', { o })
    : dir < 0 ? (deep ? tr('{o} est {n} kcal sous ta dépense : c\'est beaucoup. Remonte un peu, tu gardes ton muscle et ton énergie.', { o, n })
      : d > -100 ? tr('{o} n\'est pas sous ta dépense : ton poids ne baissera presque pas.', { o }) : tr('{o} est environ {n} kcal sous ta dépense : à peu près {w} de moins par semaine.', { o, n, w: bwT((-d * 7) / SP.KG) }))
    : dir > 0 ? (d < 100 ? tr('{o} ne dépasse presque pas ta dépense : ton poids ne montera presque pas.', { o })
      : much ? tr('{o} est {n} kcal au-dessus de ta dépense : au-delà de 500, c\'est surtout du gras.', { o, n }) : tr('{o} est environ {n} kcal au-dessus de ta dépense : à peu près {w} de plus par mois.', { o, n, w: bwT(d / 350) }))
    : Math.abs(d) < 150 ? tr('{o} est proche de ta dépense : ton poids devrait rester stable.', { o }) : d > 0 ? tr('{o} est environ {n} kcal au-dessus de ta dépense : ton poids va monter doucement.', { o, n }) : tr('{o} est environ {n} kcal sous ta dépense : ton poids va baisser doucement.', { o, n });
  // net et fiable : marge serrée, l'estimation est en dehors, et l'objectif s'écarte du même côté. Une dépense très basse vient plus souvent d'oublis : pas de bouton.
  // Vers MOINS de calories, jamais : maigre ; dès 70 ans (perdre du muscle coûte plus cher que quelques kilos) ; en reprise après une maladie ;
  // sur un résultat arrêté ; ou dans les 14 jours après un changement de calories (même délai que l'ajustement gratuit, nutritionAdvice)
  const calm = thin || p.age >= 70 || afterLeft(today) > 0 || daysBetween(r.end, today) > 8 || daysBetween(S.settings.kcalSince || '2000-01-01', today) < 14;
  const out = est > r.hi ? (calm ? 0 : 1) : est < r.lo ? -1 : 0, off = d - (A.kcal - A.tdee);
  return { t, go: r.half <= 300 && (deep || (out !== 0 && Math.sign(off) === out && Math.abs(off) >= 150 && r.e >= est * 0.8)), tone: deep || much ? 'warn' : 'info', low: deep };
}
/** « Mon objectif » propose un chiffre tiré d'une formule : quand la dépense mesurée la contredit nettement, une phrase le dit à côté, au lieu de deux chiffres qui s'opposent.
    Vers le bas, jamais chez qui on ne pousse pas à manger moins (mêmes gardes que spendMeans). '' : rien à dire. */
export function spendVs(today = dk()): string {
  const v = spendView(today), r = v.open && v.gift !== 'new' && v.st.k === 'ready' ? v.st.r! : null; if (!r || r.half > 300) return '';
  const { A, est, aim } = against(r); if (!A || (est >= r.lo && est <= r.hi)) return '';
  const k = K(r50(r.e)), off = aim - r.e - (A.kcal - A.tdee);   // l'écart entre l'objectif actuel et celui que donnerait la dépense mesurée
  if (est < r.lo) return `${tr('D\'après tes repas et ta balance, tu dépenses plus que ce calcul : environ {k} kcal par jour.', { k })}${A.kcal < S.settings.kcal && off < 100 ? ` ${tr('Inutile de baisser tes calories.')}` : ''}`;
  const M = spendMeans(r, today); return !M.go || M.low || off < 0 ? '' : tr('D\'après tes repas et ta balance, tu dépenses moins que ce calcul : environ {k} kcal par jour.', { k });
}
const WHY: Record<string, [string, string]> = {
  age: ['Pas de chiffre avant 18 ans.', 'Ton corps grandit encore et il a besoin d\'énergie pour ça : un chiffre serait trompeur. Mange à ta faim, des repas variés.'],
  preg: ['Pas de chiffre pendant la grossesse.', 'Ton poids monte pour de bonnes raisons, et ce calcul ne veut plus rien dire. Pour tes repas, ta sage-femme est la mieux placée.'],
  post: ['Pas de chiffre pour l\'instant.', 'Ton corps récupère, et ton poids bouge pour beaucoup de raisons. Mange à ta faim : le calcul reviendra tout seul, plus tard.'],
  red: ['Pas de chiffre pour l\'instant.', 'Pas de règles depuis plus de 3 mois : parles-en à un médecin. Un corps qui manque d\'énergie dépense moins, et ce calcul te ferait manger trop peu.'],
  sick: ['Pas de chiffre pendant une maladie.', 'Tu manges et tu bouges autrement, et ton poids suit. Soigne-toi d\'abord : le calcul reprendra après.'],
  low: ['Pas de chiffre pour l\'instant.', 'Tes repas notés sont bien en dessous de ce dont ton corps a besoin. S\'il en manque, ajoute-les. Sinon, mange un peu plus : c\'est le plus important, le calcul attendra.'],
};
const LATE: Record<string, string> = {
  water: 'Tes calories ont changé il y a peu. Les premiers jours, la balance montre surtout de l\'eau : on compte à partir du {d}.',
  back: 'Après une coupure, le poids bouge à cause de l\'eau : on compte à partir du {d}.',
  start: 'Tu débutes la muscu : les premiers jours, tes muscles se chargent d\'eau. On compte à partir du {d}.',
  sick: 'Tu reviens de maladie : on compte à partir du {d}.',
};
const note = (icon: string, b: string, t: string, cls = 'info') => `<div class="note ${cls} sp-note">${ic(icon)}<span>${b ? `<b>${b}</b> ` : ''}${t}</span></div>`;
const how = (mine = '') => `<details class="feel-more sp-how"><summary>${tr('Comment c\'est calculé')}</summary>
    ${mine ? `<p class="sp-mine">${mine}</p>` : ''}
    <ul>${['On prend ce que tu manges en moyenne, sur tes journées complètes.',
    'On suit la tendance de ton poids sur toutes tes pesées : une seule ne change presque rien.',
    BU() === 'lb' ? 'Une livre de réserve vaut environ {k} kcal. Ton poids baisse : tu dépenses plus que tu ne manges. Il monte : c\'est l\'inverse.' : 'Un kilo de réserve vaut environ {k} kcal. Ton poids baisse : tu dépenses plus que tu ne manges. Il monte : c\'est l\'inverse.',
    'On laisse de côté aujourd\'hui, les journées incomplètes, les premiers jours d\'un changement de calories, les absences et les maladies.',
    'La marge dit ce qu\'on ne sait pas : l\'eau, le cycle, les repas oubliés. Dans nos simulations, quand presque tout est noté, la vraie valeur est dedans plus de 8 fois sur 10.',
    'L\'huile, les boissons et le grignotage s\'oublient souvent : dans ce cas, ta vraie dépense est plus haute que le chiffre, parfois au-dessus de la marge.',
    'Ce calcul se fait sur ton téléphone. Il ne change jamais ton objectif et ne remplace pas un avis médical.'].map((x) => `<li>${ic('check')}<span>${tr(x, { k: BU() === 'lb' ? nf(3500) : nf(SP.KG) })}</span></li>`).join('')}</ul></details>`;
/** Les jours regardés, deux semaines par ligne : complet, incomplet, et un point pour chaque pesée. */
function strip(b: number, r?: Spend, today = dk()) {
  const first = [...Object.keys(S.meals || {}).filter((d) => kcalOf(d) > 0), ...(S.weights || []).map((w) => w.date)].sort()[0] || today, len = first > addDays(today, -28) ? 28 : SP.MAX, W = new Set((S.weights || []).map((w) => w.date));
  const L = Array.from({ length: len }, (_, i) => { const d = addDays(today, i - len); return { d, s: spendDay(d, b), w: W.has(d) }; }), n = L.filter((x) => x.s === 'ok').length, w = L.filter((x) => x.w).length, N = r?.n ?? n, P = r?.w ?? w;
  const half = L.filter((x) => x.s === 'part' && x.d >= addDays(today, -14)).reverse().slice(0, 2);
  return `<div class="stats two sp-stats"><div class="stat"><b>${N}</b><span>${tr(pl(N) ? 'jours complets' : 'jour complet')}</span></div><div class="stat"><b>${P}</b><span>${tr(pl(P) ? 'pesées' : 'pesée')}</span></div></div>
    <div class="sp-days" role="img" aria-label="${tr('Sur les {n} derniers jours : {a} jours complets, {b} pesées', { n: len, a: n, b: w })}">${L.map((x) => `<i class="${x.s}${x.w ? ' w' : ''}"></i>`).join('')}</div>
    <div class="legend center sp-leg"><span><i class="ok"></i>${tr('jour complet')}</span><span><i class="part"></i>${tr('incomplet')}</span><span><i class="w"></i>${tr('pesée')}</span></div>
    ${half.length ? `<div class="section-label">${tr('À compléter')}</div>${half.map((x) => `<button class="food-row" data-action="sp-day" data-d="${x.d}">${ic('food')}<span class="grow"><b>${fmtDate(x.d, { weekday: 'long', day: 'numeric', month: 'long' })}</b><br><span class="small muted">${tr('{k} kcal : un repas oublié ?', { k: K(kcalOf(x.d)) })}</span></span>${ic('chevR', 'chev')}</button>`).join('')}` : ''}`;
}
const todo = () => `<div class="grid2 sp-todo">${weightStatus().today ? '' : `<button class="tinted with-ic" data-action="weigh">${ic('scale')}${tr('Me peser')}</button>`}<button class="tinted with-ic" data-action="meal-add">${ic('food')}${tr('Noter un repas')}</button></div>`;
/** L'échelle : la marge, le milieu, et l'estimation de départ. */
function scale(r: Spend, est: number) {
  const a = Math.min(r.lo, est) - 150, z = Math.max(r.hi, est) + 150, x = (v: number) => (((v - a) / (z - a)) * 100).toFixed(1);
  return `<div class="sp-scale" aria-hidden="true"><i class="rng" style="left:${x(r.lo)}%;right:${(100 - +x(r.hi)).toFixed(1)}%"></i><i class="mid" style="left:${x(r.e)}%"></i>${est ? `<i class="est" style="left:${x(est)}%"></i>` : ''}</div>`;
}
const curve = (W: ReturnType<typeof spendWeeks>) => (W.filter((x) => x.e != null).length < 3 ? '' : `<div class="section-label">${tr('Semaine après semaine')}</div><canvas class="chart small-chart" id="ch-spend"></canvas><div class="legend center"><span><i style="background:var(--brand)"></i>${tr('ta dépense')}</span><span><i class="dash"></i>${tr('estimation de départ')}</span></div>`);
function drawCurve(W: ReturnType<typeof spendWeeks>, est: number) {
  const i = W.findIndex((x) => x.e != null), L = W.slice(Math.max(0, i));
  setTimeout(() => { if ($('#ch-spend')) chart('ch-spend', { title: tr('Ta dépense par jour'), unit: 'kcal', labels: L.map((x) => fmtDate(x.d, { day: 'numeric', month: 'numeric' })), series: [...(est ? [{ data: L.map(() => r50(est)), color: '--faint', dash: true, dots: false, width: 1.5 }] : []), { data: L.map((x) => x.e), color: '--brand', width: 2.6 }] }); }, 60);
}
/** Le résultat (Stedy+). */
function resultHTML(r: Spend, old = '', more = '') {
  const { est } = against(r), e = r50(r.e), g = e - r50(est), M = spendMeans(r), m = Math.round(r.mean / 10) * 10, s = Math.round((r.e - r.mean) / 10) * 10;
  const cmp = !est ? '' : Math.abs(g) < 100 ? tr('C\'est proche de l\'estimation de départ : elle te va bien.')
    : `${tr(g > 0 ? 'C\'est environ {n} kcal de plus que l\'estimation de départ.' : 'C\'est environ {n} kcal de moins que l\'estimation de départ.', { n: K(Math.abs(g)) })}${est >= r.lo && est <= r.hi ? ` ${tr('Elle reste dans ta marge.')}` : est > r.hi ? ` ${tr('Un écart aussi grand vient souvent d\'oublis : huile, boissons, grignotage.')}` : ''}`;
  const mine = Math.abs(s) < 30 ? tr('Toi : {a} kcal mangées par jour, et un poids stable : tu dépenses ce que tu manges.', { a: K(m) }) : tr(s > 0 ? 'Toi : {a} kcal mangées par jour, plus {b} prises dans tes réserves = {c}.' : 'Toi : {a} kcal mangées par jour, moins {b} mises en réserve = {c}.', { a: K(m), b: K(Math.abs(s)), c: K(m + s) });
  return `<div class="sp-num"><b>${K(e)}<small>${tr('kcal par jour')}</small></b><p>${tr('entre {a} et {b}', { a: K(r.lo), b: K(r.hi) })}</p>${scale(r, est)}</div>
    ${old}
    <div class="stats two sp-stats"><div class="stat"><b>${est ? K(r50(est)) : '–'}</b><span><i class="sp-est"></i>${tr('estimation de départ')}</span></div><div class="stat"><b>${K(r50(r.mean))}</b><span>${tr('mangé par jour')}</span></div></div>
    ${cmp ? `<p class="sp-cmp">${cmp}</p>` : ''}
    ${M.t ? note(M.tone === 'warn' ? 'info' : 'target', '', M.t, M.tone) : ''}
    ${M.go ? `<button class="plain block" data-action="plan-go" data-h="1">${tr('Revoir mon objectif')}</button>` : ''}
    ${r.part >= 4 && r.part * 7 >= r.len ? `<p class="small muted sp-sub">${tr('{n} journées incomplètes sont laissées de côté. Si c\'était du jeûne, ta vraie dépense est plus basse que ce chiffre.', { n: r.part })}</p>` : ''}
    ${r.half > 300 ? `<p class="small muted sp-sub">${tr('Ta marge est encore large : elle se resserre à chaque semaine notée.')}</p>` : ''}
    <div id="sp-curve"></div>
    <p class="small muted sp-sub">${tr('Du {a} au {b} : {n} jours complets, {w} pesées.', { a: day(r.from), b: day(r.end), n: r.n, w: r.w })}</p>
    ${more}${how(mine)}`;
}
/** Le contenu de la feuille. Sans Stedy+, ni le chiffre, ni la marge, ni la courbe n'y sont : pas même cachés. */
export function spendHTML() {
  const { st, open, gift, day: at } = spendView(), b = base(), today = dk(), intro = `<p class="muted sp-intro">${tr('Ce que tu dépenses par jour, sport compris, d\'après tes repas notés et ta balance.')}</p>`;
  const D = st.D, late = D?.why && D.from > addDays(today, -SP.MIN) ? tr(LATE[D.why], { d: day(D.from) }) : '';
  let H = '', W: ReturnType<typeof spendWeeks> | null = null, est = 0;
  if (st.k === 'block') { const [t, d] = WHY[st.why!]; H = `${note(st.why === 'low' ? 'food' : 'heart', tr(t), tr(d))}${st.why === 'red' ? `<button class="tinted block" data-action="cycle-open">${tr('Voir mon cycle')}</button>` : st.why === 'low' ? `<button class="tinted block with-ic" data-action="meal-add">${ic('food')}${tr('Noter un repas')}</button>` : ''}`; }
  else if (st.k === 'me') H = `${intro}${note('info', '', tr('Il manque ton âge et ta taille : ils servent à vérifier que le résultat tient debout.'))}<button class="primary block" data-action="pf-edit">${tr('Indiquer mon âge et ma taille')}</button>${how()}`;
  else if (st.k === 'odd') H = `${intro}${note('info', tr('Tes notes et ta balance ne vont pas ensemble.'), tr(st.r!.odd === 'low' ? 'D\'après elles, tu dépenserais à peine plus qu\'en restant au lit. Il manque sans doute des repas, des boissons ou de l\'huile dans tes notes.' : 'D\'après elles, tu dépenserais plus qu\'un sportif de haut niveau. Tes notes sont sans doute incomplètes, ou des portions comptées trop grandes.'), 'warn')}<p class="small muted sp-sub">${tr('Pas de chiffre plutôt qu\'un chiffre faux : note tout pendant une à deux semaines, il viendra.')}</p>${strip(b)}${todo()}${how()}`;
  else if (st.k === 'need') {
    H = `${intro}${note('clock', st.need ? sNeed(st.need) : tr('Note tes repas et pèse-toi trois fois par semaine'), st.need ? `<small>${tr('Si tu notes tout d\'ici là, ton résultat arrive vers le {d}.', { d: day(st.need.at) })}${trialOn() && trialLeft() > 0 && trialLeft(st.need.at) === 0 ? ` ${tr(slow() && S.settings.spendGift !== 'seen' ? 'Ce sera après tes jours offerts, mais ce premier résultat est offert.' : 'Ce sera après tes jours offerts : pour le voir, il faudra Stedy+.')}` : gift === 'new' ? ` ${tr('Ton premier résultat est offert.')}` : ''}</small>` : '')}${late ? `<p class="small muted sp-sub">${late}</p>` : ''}${strip(b)}
      <p class="small muted sp-sub">${tr('Un jour complet : tous tes repas notés, avec au moins le déjeuner et le dîner.')}</p>${todo()}${how()}`;
  } else if (!open) H = `${intro}<div class="sp-done">${ic('check')}<span><b>${tr('Ton résultat est prêt')}</b><small>${tr('Calculé du {a} au {b}', { a: day(st.r!.from), b: day(st.r!.end) })}</small></span></div>${spendMeans(st.r!, today).low ? note('heart', '', tr('Ton objectif est nettement sous ce que tu dépenses. Mange un peu plus : tu gardes ton muscle et ton énergie.'), 'warn') : ''}
      <button class="primary block" data-action="sp-see">${tr('Voir ma dépense')}${plusTag('on-btn')}</button>${strip(b, st.r)}${how()}`;
  else if (gift) { const g = gift === 'new' ? today : gift;
    H = resultHTML(st.r!, note('check', tr('Ton premier résultat, offert.'), tr('Il s\'arrête au {d} et reste ici jusqu\'au {x}. Avec Stedy+, il suit tes repas et ton poids chaque jour.', { d: day(st.r!.end), x: day(addDays(g, SP.OLD)) })),
      plusCalm() ? '' : `<button class="plus-line" data-action="sp-see"><span class="grow">${tr('Suivre ma dépense chaque jour')}</span>${plusTag()}${ic('chevR', 'chev')}</button>`); W = spendWeeks(at, b); est = against(st.r!).est; }
  else { H = resultHTML(st.r!, st.need ? `${note('clock', '', `${tr('Ce chiffre s\'arrête au {d}. Le prochain arrive vers le {x}, si tu notes tout.', { d: day(st.r!.end), x: day(st.need.at) })}${late ? `<small>${late}</small>` : ''}`)}` : ''); W = spendWeeks(today, b); est = against(st.r!).est; }
  return { H, W, est };
}
export function openSpend() {
  const v = spendView();
  if (v.open && v.st.k === 'ready') { if (v.gift === 'new') { S.settings.spendGift = dk(); S.settings.spendFrom = v.st.r!.from; save(); render(); } else if (!v.gift && !S.settings.spendGift && slow()) { S.settings.spendGift = 'seen'; save(); } }
  const { H, W, est } = spendHTML();
  $('#sheet-title').textContent = tr('Ta vraie dépense');
  $('#sheet-body').innerHTML = `<div class="sp">${H}</div>`;
  const c = $('#sp-curve'), C = W ? curve(W) : ''; if (c && C) c.innerHTML = C;
  showSheet(); if (W && C) drawCurve(W, est);
}
/** La ligne discrète (Progrès › Corps, Mon objectif). Rien quand il n'y aura pas de chiffre pour raison de santé ou d'âge, ni avant la première pesée. */
function rowTxt() {
  const { st, open, gift } = spendView(); if (st.k === 'block') return '';
  return st.k === 'me' ? tr('Il manque ton âge et ta taille') : st.k === 'odd' ? tr('Tes notes semblent incomplètes') : st.k === 'ready' ? (gift === 'new' ? tr('Ton premier résultat est prêt') : open ? tr('Environ {k} kcal par jour', { k: K(r50(st.r!.e)) }) : tr('Ton résultat est prêt'))
    : !Object.keys(S.meals || {}).length ? tr('Calculée avec tes repas et ta balance') : st.need ? sNeed(st.need) : tr('Calculée avec tes repas et ta balance');
}
export function spendRow(cls = 'card') {
  const t = (S.weights || []).length ? rowTxt() : ''; if (!t) return '';
  if (cls === 'tr') return rowLine('sp-open', 'flame', 'Ta vraie dépense', esc(t), '', giftTag());   // v0.10.341 : dans une liste de lignes
  return cls === 'card' ? `<button class="card cy-link sp-row" data-action="sp-open">${ic('flame', 'big-ic')}<span class="grow"><b>${tr('Ta vraie dépense')}${giftTag()}</b><small>${esc(t)}</small></span>${ic('chevR', 'chev')}</button>`
    : `<button class="prof-line plan-prof" data-action="sp-open"><span class="grow"><b>${tr('Ta vraie dépense')}${giftTag()}</b><small>${esc(t)}</small></span>${ic('chevR', 'chev')}</button>`;
}

export const ACTIONS_SPEND: Record<string, (el: any) => any> = {
  'sp-open': () => openSpend(),
  'sp-see': () => plusAsk('spend', openSpend),
  'sp-day': (el) => { const d = el.dataset.d; if (!d || d > dk()) return; closeSheet(); buzz(8); goTo('food'); UI.foodDay = d; UI.lastFoodDay = d; goTo('food'); },   // la page de ce jour, pour ajouter ce qui manque
};
