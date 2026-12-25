import { openGroup } from './find.ts';
import { softDay } from './day.ts';
import { dietOk, eats } from './home.ts';
import { pl, tr } from './i18n.ts';
import { cloudUser } from './cloud.ts';
import { $, addDays, daysBetween, dec, dk, esc, fmtDate, fromKey, glue, round1, S, save, smooth, UI } from './core.ts';
import { MAMA_DANGER, POST_SYM, PREG_SYM, mamaCard, mamaEnter, mamaFresh, mamaFoodTips, mamaOn, mamaRough, mamaSettingsHTML, mamaSyms, mamaTip, openMama, openMamaLearn, mamaDanger, pregInfo, mamaAlert, postInfo, mamaMode, postSymsMore, postLasts, lost, moodLong } from './mama.ts';
import { GOALS, profileOf } from './plan.ts';
import { render } from './render.ts';
import { startSession } from './session.ts';
import { buzz, closeSheet, ic, showSheet, toast, undoWord } from './ui.ts';

/* Forme · cycle.ts : cycle menstruel. Suivi des règles, phases estimées, ressenti du jour, signaux de santé,
   et ce qu'on en fait pour l'entraînement et l'assiette.

   Le parti pris, d'après les études (sources en bas de fichier et dans le README) :
   · L'app NE programme PAS les séances selon la phase. Les méta-analyses ne trouvent pas d'effet fiable de la phase
     sur la force ni sur ses progrès ; elles conseillent d'adapter à la personne. On adapte donc au RESSENTI noté
     le jour même : séance douce proposée, et un échec un jour de symptômes ne fait pas baisser les charges.
   · Les calories ne changent pas selon la phase (hausse du métabolisme faible et incertaine) ; on explique la faim
     d'avant les règles, et on ne juge pas la balance pendant la rétention d'eau.
   · Ce qui est solide est mis en avant : le fer (pertes de sang), l'activité contre les douleurs de règles,
     les signaux qui méritent un médecin (plus de règles, cycles hors norme, règles très longues ou très douloureuses),
     et l'énergie insuffisante (REDs) : plus de règles = plus de déficit calorique proposé.
   · Les phases et l'ovulation sont des ESTIMATIONS au calendrier : jamais une méthode de contraception ni de fertilité.
   · Données de santé : elles restent sur le téléphone. Jamais dans les liens, les images, le résumé ni le mode en ligne.
   Module ES : il importe ce qu'il utilise des autres fichiers de js/ (point d'entrée : js/app.ts). */

/* ---------- Repères (FIGO 2018, Bull 2019, ACOG) ---------- */
export const CY = {
  len: 28, plen: 5,          // valeurs de départ, remplacées par les cycles notés
  luteal: 13,                // phase lutéale : 12,4 ± 2,4 jours en moyenne (Bull 2019) : l'ovulation ≈ 13 j avant les règles suivantes
  normMin: 24, normMax: 38,  // FIGO 2018 : cycle habituel de 24 à 38 jours
  teenMin: 21, teenMax: 45,  // premières années après les premières règles (ACOG)
  bleedMax: 8,               // règles de plus de 8 jours : à signaler (FIGO)
  amen: 90,                  // plus de règles depuis 3 mois : aménorrhée (à voir avec un médecin)
};
export const CY_MODES = {
  natural: { name: 'Règles naturelles', sub: 'Sans hormones : rien, préservatif ou stérilet au cuivre' },
  hormonal: { name: 'Contraception hormonale', sub: 'Pilule, implant, stérilet hormonal, anneau, patch…' },
  preg: { name: 'Enceinte', sub: 'Séances adaptées semaine par semaine, assiette de grossesse' },
  post: { name: 'Après l\'accouchement', sub: 'Périnée d\'abord, reprise progressive, allaitement' },
  meno: { name: 'Ménopause', sub: 'Plus de règles depuis au moins un an, ou ménopause en cours' },
  pause: { name: 'Pas de règles en ce moment', sub: 'Allaitement sans retour des règles, traitement, autre raison' },
};
export const CY_FLOW = ['Aucun', 'Léger', 'Moyen', 'Abondant'];
export const CY_SYM = [
  ['cramps', 'Crampes'], ['pain', 'Douleur qui m\'arrête'], ['fatigue', 'Fatigue'], ['bloat', 'Ballonnements'],
  ['head', 'Maux de tête'], ['back', 'Mal de dos'], ['breast', 'Seins sensibles'], ['crave', 'Fringales'],
  ['mood', 'Moral en baisse'], ['sleep', 'Mal dormi'],
];
export const CY_ENERGY = ['', 'Épuisée', 'Basse', 'Normale', 'Bonne', 'Au top'];

/** Phases : couleur, nom, et ce qu'on en dit (court, honnête). */
export const PHASES = {
  menses: { name: 'Règles', color: '#ff5d8f', ic: 'drop',
    body: 'Hormones au plus bas. Le fer part avec le sang : c\'est le moment d\'y penser dans l\'assiette.',
    train: ['Bouger aide souvent contre les crampes : la marche, le vélo léger ou ta séance habituelle, à ton rythme.', 'Certaines se sentent moins en forme les premiers jours, d\'autres non : fie-toi à ton ressenti du jour.'],
    food: 'iron' },
  follicular: { name: 'Phase folliculaire', color: '#5b9bff', ic: 'up',
    body: 'Les œstrogènes remontent après les règles. Beaucoup se sentent pleines d\'énergie, sans que ce soit une règle.',
    train: ['Tu te sens en forme ? Bonne occasion de tenter une charge de plus : la progression suit ton ressenti, pas le calendrier.', 'Ton programme reste le même toute la phase : les études ne montrent pas d\'effet fiable de la phase sur les progrès.'],
    food: 'base' },
  ovulation: { name: 'Ovulation (estimée)', color: '#ffb020', ic: 'sun',
    body: 'Pic d\'œstrogènes vers le milieu du cycle. Date estimée au calendrier : elle varie d\'un cycle à l\'autre.',
    train: ['Rien à changer à l\'entraînement : continue comme prévu.', 'Échauffe-toi bien avant les sauts et les sprints, comme toujours.'],
    food: 'base' },
  luteal: { name: 'Phase lutéale', color: '#8b5cf6', ic: 'moon',
    body: 'La progestérone monte : la température du corps grimpe d\'environ 0,3 à 0,7 °C et la faim augmente souvent un peu.',
    train: ['Il peut faire plus chaud pendant l\'effort : bois davantage, surtout en cardio.', 'Une séance paraît plus dure ? Note ton ressenti : l\'app en tiendra compte.'],
    food: 'luteal' },
  pms: { name: 'Avant les règles', color: '#d6409f', ic: 'moon',
    body: 'Les hormones redescendent. Fatigue, ballonnements, moral en dents de scie ou sommeil moins bon sont fréquents.',
    train: ['Pas en forme ? La version douce de ta séance garde le rythme sans forcer.', 'Le poids peut monter d\'un coup avec la rétention d\'eau : ce n\'est pas du gras.'],
    food: 'pms' },
  late: { name: 'Règles attendues', color: '#d6409f', ic: 'clock',
    body: 'Tes règles devraient arriver. Un retard de quelques jours est fréquent (stress, fatigue, voyage, alimentation).',
    train: ['Continue ton programme normalement.', 'Le poids peut monter avec la rétention d\'eau : ce n\'est pas du gras.'],
    food: 'pms' },
};

/** v0.10.283 : ce qu'on dit de la phase ; au-delà de 60 jours, « un retard de quelques jours est fréquent » ne tient plus. */
const phaseBody = (C) => (C.late > 60 ? '' : glue(tr(PHASES[C.phase].body)));

/* ---------- Données : S.cycle ---------- */
/** v0.10.156 · ressenti venu d'une sauvegarde ou du compte : symptômes en liste, énergie 1-5, flux 0-3 (sinon l'accueil plantait).
    Vérifié une fois par journal (l'app n'écrit que des valeurs propres ; un import ou une synchro remplace l'objet). */
let logChecked = null;
function cleanLog(log) {
  for (const [k, L] of Object.entries<any>(log)) {
    if (!L || typeof L !== 'object' || Array.isArray(L)) { delete log[k]; continue; }
    if (L.sym != null) { if (Array.isArray(L.sym)) { if (!L.sym.every((x) => typeof x === 'string')) L.sym = L.sym.filter((x) => typeof x === 'string'); } else delete L.sym; }
    if (L.en != null && !(Number.isInteger(L.en) && L.en >= 1 && L.en <= 5)) delete L.en;
    if (L.flow != null && !(Number.isInteger(L.flow) && L.flow >= 0 && L.flow <= 3)) delete L.flow;
  }
  logChecked = log;
}
export function cyc() {
  if (!S.cycle || typeof S.cycle !== 'object') S.cycle = { on: false };
  const c = S.cycle;
  if (!Array.isArray(c.periods)) c.periods = [];
  else if (!c.periods.every((p) => p && typeof p === 'object')) c.periods = c.periods.filter((p) => p && typeof p === 'object');   // v0.10.128 : élément illisible
  if (!c.log || typeof c.log !== 'object' || Array.isArray(c.log)) c.log = {};
  if (c.log !== logChecked) cleanLog(c.log);
  if (!CY_MODES[c.mode]) c.mode = 'natural';
  // v0.10.128 : durées réglées hors de toute réalité (1 milliard de jours) → valeur par défaut (sinon boucle sans fin jour par jour)
  if (c.len != null && !(Number.isFinite(c.len) && c.len >= 15 && c.len <= 90)) delete c.len;
  if (c.plen != null && !(Number.isFinite(c.plen) && c.plen >= 1 && c.plen <= 15)) delete c.plen;
  return c;
}
export const cycleOn = () => !!S.cycle?.on;
/** Suivi des règles possible (cycle naturel ou saignements sous contraception). */
export const cycleTracks = () => cycleOn() && (cyc().mode === 'natural' || cyc().mode === 'hormonal');
export const cyAge = () => profileOf().age || null;

/** Règles notées, de la plus ancienne à la plus récente ; une règle sans fin depuis trop longtemps est close d'office. */
export function cyPeriods() {
  const c = cyc(), plen = c.plen || CY.plen;
  return [...c.periods].filter((p) => isDayKey(p.s)).sort((a, b) => a.s.localeCompare(b.s))
    .map((p) => ({ s: p.s, e: isDayKey(p.e) && p.e >= p.s ? p.e : null, open: !p.e, end: isDayKey(p.e) && p.e >= p.s ? p.e : addDays(p.s, plen - 1) }));
}
// v0.10.128 : « 2026-13-45 » a la bonne forme mais n'est pas une date : il faisait tourner sans fin les boucles jour par jour
export const isDayKey = (k) => typeof k === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(k) && !Number.isNaN(fromKey(k).getTime());
export const median = (a) => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };

/** Durées des cycles notés (entre deux débuts de règles). */
/** v0.10.246 · Fin de la dernière grossesse ou naissance : les règles d'avant ne disent plus rien du cycle en cours. '' : jamais. */
export const cycleBase = () => { const c = cyc(), s = c.preg?.since || '', pu = c.preg?.until, a = [pu && pu >= s && !(c.post?.birth >= s) ? pu : '', c.post?.birth].filter(isDayKey).sort(); return c.mode === 'preg' ? '' : a[a.length - 1] || ''; };
export function cycleLens(P = cyPeriods()) {
  const out = [], b = cycleBase();
  for (let i = 1; i < P.length; i++) out.push(b && P[i - 1].s < b && P[i].s >= b ? 0 : daysBetween(P[i - 1].s, P[i].s));   // 0 : une grossesse entre les deux, pas un cycle
  return out;
}
/** Mon cycle habituel : durée et règles (médiane des 6 derniers), régularité. */
export function cycleUsual() {
  const c = cyc(), P = cyPeriods();
  const lens = cycleLens(P).filter((n) => n >= 15 && n <= 60).slice(-6);   // au-delà de 60 j : probablement des règles non notées
  const closed = P.filter((p) => p.e).map((p) => daysBetween(p.s, p.e) + 1).filter((n) => n >= 1 && n <= 15).slice(-6);
  const len = lens.length ? Math.round(median(lens)) : c.len || CY.len;
  const plen = closed.length ? Math.round(median(closed)) : c.plen || CY.plen;
  const spread = lens.length >= 2 ? Math.max(...lens) - Math.min(...lens) : null;
  const age = cyAge(), varMax = age && (age <= 25 || age >= 42) ? 9 : 7;   // FIGO : écart normal jusqu'à 7 à 9 jours selon l'âge
  return { len, plen, n: lens.length, lens, spread, varMax, regular: spread == null ? null : spread <= varMax, known: P.length };
}

/**
 * Où j'en suis à une date : jour du cycle, phase estimée, prochaines règles, ovulation estimée.
 * null si le suivi est coupé, ou si aucune règle n'est notée. En contraception hormonale : seulement les saignements.
 */
export function cycleDay(k = dk()) {
  if (!cycleTracks()) return null;
  const P = cyPeriods().filter((p) => p.s <= k);
  const last = P[P.length - 1];
  if (!last || last.s < cycleBase()) return null;
  const U = cycleUsual(), day = daysBetween(last.s, k) + 1;
  // règles en cours sans fin notée : saignement les jours habituels, puis seulement si un flux est noté (jusqu'à 10 j)
  const flowNear = (cyLogOf(k)?.flow || 0) > 0 || (cyLogOf(addDays(k, -1))?.flow || 0) > 0;
  const bleeding = last.open ? day <= U.plen || (day <= 10 && flowNear) : k <= last.e;
  if (cyc().mode === 'hormonal') return { day, start: last.s, bleeding, phase: bleeding ? 'menses' : null, hormonal: true, U };
  const ovDay = Math.max(U.plen + 2, U.len - CY.luteal);
  const next = addDays(last.s, U.len);
  let phase;
  if (bleeding) phase = 'menses';
  else if (day > U.len) phase = 'late';
  else if (day >= U.len - 4) phase = 'pms';
  else if (day > ovDay + 1) phase = 'luteal';
  else if (day >= ovDay - 2) phase = 'ovulation';
  else phase = 'follicular';
  const conf = U.n >= 2 && U.regular !== false ? 'ok' : 'low';
  return { day, start: last.s, next, late: Math.max(0, day - U.len - 1), ov: addDays(last.s, ovDay - 1), ovDay, phase, bleeding, conf, U };
}

/* ---------- Saisie ---------- */
/** Début des règles (aujourd'hui par défaut). Les règles précédentes encore ouvertes sont closes la veille au plus tard. */
export function periodStart(k = dk()) {
  const c = cyc();
  // v0.10.246 : règles revenues avant le jour où la fin de la grossesse a été déclarée : c'est elles qui comptent
  const g = c.preg; if (c.mode !== 'preg' && g?.until && k <= g.until && k >= (g.since || '')) g.until = addDays(k, -1);
  if (c.mode !== 'preg' && c.post?.loss && !c.post.until && k < c.post.birth && k >= (g?.since || '')) c.post.birth = c.post.since = k;   // grossesse arrêtée déclarée après coup
  if (c.periods.some((p) => p.s === k)) return false;
  // un début noté dans des règles déjà en cours (deux jours de suite) : on garde le premier
  if (c.periods.some((p) => p.s < k && (p.e || addDays(p.s, 9)) >= k && daysBetween(p.s, k) < 3)) return false;
  for (const p of c.periods) if (!p.e && p.s < k) p.e = addDays(p.s, Math.min((c.plen || CY.plen) - 1, daysBetween(p.s, k) - 1));
  c.periods.push({ s: k, e: null });
  c.periods.sort((a, b) => a.s.localeCompare(b.s));
  c.periods = c.periods.slice(-36);
  const L = cyc().log[k] = { ...(c.log[k] || {}) }; if (!L.flow) L.flow = 2;
  save();
  return true;
}
/** Fin des règles : le dernier jour de saignement. */
export function periodEnd(k = dk()) {
  const p = [...cyc().periods].filter((x) => x.s <= k).sort((a, b) => a.s.localeCompare(b.s)).pop();
  if (!p) return false;
  p.e = k >= p.s ? k : p.s; save();
  return true;
}
/* « J'ai mes règles » touché par erreur : pendant PERIOD_UNDO_MS le bouton devient « Annuler »,
   ensuite l'annulation passe dans la feuille « Mon cycle » (plus discrète). */
export const PERIOD_UNDO_MS = 6 * 3600 * 1000;
/** Retient l'état d'avant le début noté depuis l'accueil, pour pouvoir l'annuler proprement. */
export function periodStartUndoable(k = dk(), now = Date.now()) {
  const c = cyc(), before = { periods: JSON.parse(JSON.stringify(c.periods)), flow: c.log[k]?.flow || 0 };
  if (!periodStart(k)) return false;
  c.undo = { at: now, k, ...before };
  save();
  return true;
}
/** Règles en cours qu'on peut encore annuler d'un geste (bouton de l'accueil). */
export function periodUndoable(now = Date.now()) {
  const u = cyc().undo, P = cyPeriods(), last = P[P.length - 1];
  return !!(u && last && last.open && u.k === last.s && now - u.at >= 0 && now - u.at < PERIOD_UNDO_MS);
}
/** Annule le dernier début de règles : l'état d'avant s'il a été retenu, sinon on retire simplement ces règles. */
export function periodUndo() {
  const c = cyc(), P = cyPeriods(), last = P[P.length - 1];
  if (!last || !last.open) return false;
  const u = c.undo;
  if (u && u.k === last.s && Array.isArray(u.periods)) {
    // v0.10.156 : on retire ces règles et on rouvre seulement celles qu'elles avaient closes ; les règles notées ou supprimées depuis restent comme elles sont
    const reopen = new Set(u.periods.filter((p) => p && !p.e && p.s < u.k).map((p) => p.s));
    c.periods = c.periods.filter((p) => p.s !== u.k);
    for (const p of c.periods) if (reopen.has(p.s) && p.e && p.e < u.k) p.e = null;
    const L = c.log[u.k];
    if (L) { if (u.flow) L.flow = u.flow; else delete L.flow; if (!L.flow && !(L.sym || []).length && !L.en) delete c.log[u.k]; }
  } else c.periods = c.periods.filter((p) => p.s !== last.s);
  delete c.undo;
  save();
  return true;
}
export function periodDel(s) { const c = cyc(); c.periods = c.periods.filter((p) => p.s !== s); save(); }
/** Ressenti d'un jour : flux (0-3), symptômes, énergie (1-5). */
export function cycleLog(k, patch) {
  const c = cyc(), L = { ...(c.log[k] || {}), ...patch };
  if (Array.isArray(L.sym)) L.sym = L.sym.filter((s) => [...CY_SYM, ...PREG_SYM, ...POST_SYM].some(([id]) => id === s));
  if (!L.flow && !(L.sym || []).length && !L.en) delete c.log[k]; else c.log[k] = L;
  // le journal ne garde qu'un an
  const old = addDays(dk(), -400);
  for (const d of Object.keys(c.log)) if (d < old) delete c.log[d];
  save();
}
export const cyLogOf = (k) => S.cycle?.log?.[k] || null;

/** Jour difficile : énergie basse, douleur qui arrête, ou plusieurs symptômes. Base de la séance douce. */
export function cycleRough(k = dk()) {
  if (!cycleOn()) return false;
  if (mamaOn()) return mamaRough(k);
  const L = cyLogOf(k);
  if (!L) return false;
  const sym = Array.isArray(L.sym) ? L.sym : [];
  if (mamaMode(k) && mamaRough(k)) return true;   // après une naissance, suivi des règles repris
  return (L.en && L.en <= 2) || sym.includes('pain') || sym.filter((s) => ['cramps', 'fatigue', 'head', 'back', 'sleep'].includes(s)).length >= 2;
}
/** Jour avec des symptômes notés : un échec ce jour-là ne fait pas baisser la charge. */
export function cycleGentle(k = dk()) {
  if (!cycleOn()) return false;
  const L = cyLogOf(k);
  return !!L && ((L.en && L.en <= 2) || (L.sym || []).length > 0);
}
/** Rétention d'eau probable (avant et au début des règles, pic le 1er jour : White 2011) : la balance ne dit rien du gras. */
/** v0.10.255 · Règles en retard de plus d'une semaine : la rétention d'eau n'explique plus un poids qui ne descend pas. */
export const cycleLate = (k = dk()) => { const C: any = cycleDay(k); return C?.phase === 'late' && (C.late || 0) > 7; };
export function cycleWater(k = dk()) {
  const C = cycleDay(k);
  if (!C || C.hormonal) return false;
  return C.phase === 'pms' || C.phase === 'late' || (C.phase === 'menses' && C.day <= 3);
}

/* ---------- Signaux de santé (jamais un diagnostic : une invitation à en parler) ---------- */
export function cycleAlerts(k = dk()) {
  if (!cycleTracks()) return [];
  const out = [], c = cyc(), P = cyPeriods(), U = cycleUsual(), age = cyAge(), teen = age && age < 18;
  const last = P[P.length - 1], base = cycleBase(), after = !!last && last.s < base;
  if (!last) return out;
  const nurse = after && !!(postInfo(k) as any)?.breast, since = daysBetween(after ? (isDayKey(c.post?.until) && c.post.until > base ? c.post.until : base) : last.s, k);
  const deficit = (GOALS[S.settings.goal] || GOALS.muscle).dir < 0;
  // v0.9.96 · règles en retard ou absentes : on demande d'abord si elles ne sont pas venues sans être notées
  // (« Pas encore » répondu : plus de question pendant 3 semaines)
  const ask = !(c.askNo && c.askNo > last.s && daysBetween(c.askNo, k) < 21);
  if (c.mode === 'natural') {
    // v0.10.275 · autour de 50 ans, ce n'est pas la même histoire : ni « tu ne manges pas assez », ni calories bloquées
    if (nurse) { /* allaitement sans retour des règles : habituel */ }
    else if (since >= CY.amen && age >= 45) out.push({ id: 'peri', tone: 'info', ask, red: deficit && age < 50, title: tr('Pas de règles depuis {n} jours', { n: since }),
      text: tr('Autour de 50 ans, des règles qui s\'espacent puis s\'arrêtent annoncent le plus souvent la ménopause (51 ans en moyenne). {g}Bouffées de chaleur, sommeil haché, saignements qui reprennent : parles-en à ton médecin, il y a des solutions.', { g: age < 55 ? tr('Une grossesse reste possible : un test lève le doute. ') : '' }) + (deficit && age < 50 ? tr(' Manger trop peu peut aussi les arrêter : en attendant, Forme ne te proposera plus de baisser tes calories.') : '') });
    else if (since >= CY.amen) out.push({ id: 'amen', tone: 'warn', ask, title: tr('Pas de règles depuis {n} jours', { n: since }),
      text: tr('Trois mois sans règles, ça mérite un rendez-vous chez ton médecin ou ta gynécologue. Une cause fréquente chez les sportives : ne pas manger assez pour ce que l\'on dépense (on parle de REDs). Grossesse, stress, thyroïde ou ovaires polykystiques sont d\'autres pistes.') + (deficit ? tr(' En attendant, Forme ne te proposera plus de baisser tes calories.') : '') });
    else if (!after && U.n >= 1 && since + 1 > U.len + 7) out.push({ id: 'late', tone: 'info', ask, title: tr('Règles en retard de {n} jours', { n: since - U.len }),
      text: tr('Un retard est fréquent (stress, fatigue, voyage, alimentation, entraînement plus dur). Si une grossesse est possible, un test lève le doute. Au-delà de 3 mois sans règles, parles-en à un médecin.') });
    const recent = cycleLens(P).filter(Boolean).slice(-3), m = recent.length >= 3 ? median(recent) : null;
    const lo = teen ? CY.teenMin : CY.normMin, hi = teen ? CY.teenMax : CY.normMax;
    if (m != null && (m < lo || m > hi)) out.push({ id: 'range', tone: 'warn', title: tr(m < lo ? 'Cycles courts : {n} jours' : 'Cycles longs : {n} jours', { n: Math.round(m) }),
      text: tr(teen ? 'Un cycle dure d\'habitude de {lo} à {hi} jours dans les années qui suivent les premières règles. Plusieurs cycles en dehors de cette plage, c\'est à signaler à un médecin : souvent rien de grave, mais ça se vérifie.' : 'Un cycle dure d\'habitude de {lo} à {hi} jours. Plusieurs cycles en dehors de cette plage, c\'est à signaler à un médecin : souvent rien de grave, mais ça se vérifie.', { lo, hi }) });
    if (U.n >= 4 && U.regular === false && !teen) out.push({ id: 'irregular', tone: 'info', title: tr('Cycles irréguliers'),
      text: tr('Tes cycles varient de {s} jours (jusqu\'à {v} jours reste habituel à ton âge). Les dates prévues sont donc moins sûres.', { s: U.spread, v: U.varMax }) + tr(age && age >= 42 ? ' Après 40 ans, des cycles qui changent peuvent annoncer la périménopause : ton médecin peut t\'en parler.' : ' Si ça dure, parles-en à un médecin.') });
  }
  const done = P.filter((p) => p.e);
  const lastDone = done[done.length - 1];
  if (lastDone && daysBetween(lastDone.s, lastDone.e) + 1 > CY.bleedMax) out.push({ id: 'long', tone: 'warn', title: tr('Règles de {n} jours', { n: daysBetween(lastDone.s, lastDone.e) + 1 }),
    text: tr('Des règles de plus de 8 jours sont à signaler à un médecin. Pense aussi au fer : un manque fatigue et essouffle à l\'effort.') });
  const periodDays = (p) => { const out2 = []; for (let d = p.s; d <= p.end; d = addDays(d, 1)) out2.push(d); return out2; };
  const lastPs = P.slice(-3);
  const heavy = lastPs.filter((p) => periodDays(p).filter((d) => cyLogOf(d)?.flow === 3).length >= 3).length;
  if (heavy >= 2) out.push({ id: 'heavy', tone: 'info', title: tr('Règles abondantes'),
    text: tr('Si tes règles te gênent (protections changées très souvent, débordements, caillots, grosse fatigue), parles-en à un médecin : ça se soigne, et une prise de sang peut vérifier ton fer.') });
  const painful = lastPs.filter((p) => periodDays(p).some((d) => (cyLogOf(d)?.sym || []).includes('pain'))).length;
  if (painful >= 2) out.push({ id: 'pain', tone: 'warn', title: tr('Douleurs de règles fortes'),
    text: tr('Avoir mal au point de devoir s\'arrêter n\'est pas « normal » : parles-en à un médecin. Ça se traite, et ça peut révéler une endométriose.') });
  if (c.mode === 'natural' && U.n >= 2) {
    const moodCycles = P.slice(-3).filter((p, i, a) => { const start = addDays(p.s, -7); return Object.entries<any>(c.log).some(([d, L]) => d >= start && d < p.s && (L.sym || []).includes('mood')); }).length;
    if (moodCycles >= 2) out.push({ id: 'mood', tone: 'info', title: tr('Moral en baisse avant les règles'),
      text: tr('C\'est fréquent. Quand ça pèse vraiment sur ta vie (tristesse, irritabilité, anxiété fortes), il existe une forme plus sévère, le trouble dysphorique prémenstruel : il se soigne, parles-en à un médecin.') });
  }
  return out;
}
/** Signal qui interdit de proposer un déficit : plus de règles (énergie insuffisante possible). */
export const cycleRedFlag = (k = dk()) => cycleAlerts(k).some((a) => a.id === 'amen' || a.red) || pauseUnknown(k);
/** v0.10.275 · Mode « Pas de règles en ce moment » sans raison connue, depuis 3 mois ou plus : le même signal (choisir ce mode l'éteignait). */
export const pauseUnknown = (k = dk()) => { const c = cyc(), P = cyPeriods(), last = P[P.length - 1]; return cycleOn() && c.mode === 'pause' && c.why === 'unknown' && !(cyAge() >= 45) && !(last && daysBetween(last.s, k) < CY.amen); };
/** Un an sans règles à partir de 45 ans : on propose le mode Ménopause (repère : 12 mois, 51 ans en moyenne). */
export const menoAsk = (k = dk()) => { const c = cyc(), P = cyPeriods(), last = P[P.length - 1]; return cycleTracks() && c.mode === 'natural' && cyAge() >= 45 && !!last && last.s >= cycleBase() && daysBetween(last.s, k) >= 365 && !(c.askNo && daysBetween(c.askNo, k) < 90); };

/* ---------- Assiette : aliments repères (Ciqual 2025, Anses), par portion ----------
   [nom, portion (g ou ml), libellé de la portion, fer, magnésium, calcium (mg / 100 g), oméga-3 EPA+DHA (g / 100 g), vitamine C (mg / 100 g)] */
export const CY_FOODS: any[][] = [
  ['Boudin noir', 100, '1 portion', 22.8, 8.5, 27.2, 0, 0],                  // 8704
  ['Foie de volaille', 100, '1 portion', 12, 24, 6.6, 0, 0],                 // 40109
  ['Moules', 150, '1 assiette', 3.99, 66.6, 59.4, 0.51, 5.87],               // 10013
  ['Lentilles', 200, '1 assiette', 2.45, 33.9, 39.3, 0, 0],                  // 20360
  ['Haricots rouges', 200, '1 assiette', 2.3, 39, 55, 0, 0],                 // 20503
  ['Épinards cuits', 200, '1 assiette', 2.14, 54.4, 140, 0, 0],              // 20027
  ['Bavette de bœuf', 125, '1 pièce', 3.38, 24.8, 0, 0, 0],                  // 6211
  ['Steak haché 5 %', 125, '1 steak', 2.83, 22, 7, 0, 0],                    // 6251
  ['Tofu', 150, '1 portion', 2.4, 100, 100, 0, 0],                           // 20904
  ['Pois chiches', 200, '1 assiette', 1.3, 44, 72, 0, 0],                    // 20507
  ['Graines de courge', 30, '1 poignée', 8.82, 592, 46, 0, 0],               // 15064
  ['Flocons d\'avoine', 60, '1 bol', 3.8, 101, 52, 0, 0],                    // 32140
  ['Chocolat noir 70 %', 20, '2 carrés', 11, 200, 62, 0, 0],                 // 31074
  ['Amandes', 30, '1 poignée', 3.4, 270, 260, 0, 0],                         // 15000
  ['Quinoa', 180, '1 assiette', 1.6, 71, 23, 0, 0],                          // 9341
  ['Pain complet', 100, '4 tranches', 2, 54.2, 83.2, 0, 0],                  // 7110
  ['Œufs', 100, '2 œufs', 1.72, 14, 41, 0, 0],                               // 22010
  ['Sardines à l\'huile', 100, '1 boîte', 1.97, 38.5, 333, 1.67, 0],         // 26034
  ['Maquereau', 100, '1 filet', 1.57, 28.5, 12.8, 2.14, 0],                  // 26019
  ['Saumon', 125, '1 pavé', 0.36, 28.4, 10.2, 2.02, 0],                      // 25996
  ['Thon au naturel', 100, '1 boîte', 0.76, 24, 6.26, 1.07, 0],              // 26039
  ['Yaourt nature', 125, '1 pot', 0, 12.4, 137, 0, 0],                       // 19593
  ['Fromage blanc', 200, '1 bol', 0, 11.9, 131, 0, 0],                       // 19646
  ['Comté', 30, '1 portion', 0.49, 43.7, 907, 0, 0],                         // 12110
  ['Lait demi-écrémé', 250, '1 grand verre', 0.04, 10.7, 121, 0, 0],        // 19033
  ['Eau riche en calcium (type Hépar)', 1000, '1 litre', 0, 11.9, 54.9, 0, 0],   // 76022
  ['Poivron rouge cru', 100, '1/2 poivron', 0.21, 8.2, 4.8, 0, 121],         // 20087
  ['Kiwi', 75, '1 kiwi', 0.16, 12, 29, 0, 81.9],                             // 13021
  ['Orange', 150, '1 orange', 0.57, 15, 66, 0, 47.5],                        // 13034
  ['Fraises', 150, '1 bol', 0.19, 12, 18, 0, 54],                            // 13014
];
export const CY_NUT = { fe: 3, mg: 4, ca: 5, o3: 6, vc: 7 };
/** Les meilleurs aliments pour un nutriment, par portion, selon le régime : [{ n, por, v }]. */
export function cyTop(key, n = 5) {
  const i = CY_NUT[key];
  return CY_FOODS.filter((f) => dietOk(f[0])).map((f) => ({ n: f[0], por: f[2], v: f[i] * f[1] / 100 })).filter((x) => x.v > 0).sort((a, b) => b.v - a.v).slice(0, n);
}
export const cyAmt = (key, v) => (key === 'o3' ? `${dec(round1(v))} g` : `${v >= 10 ? Math.round(v) : dec(round1(v))} mg`);

/** Conseils d'assiette du jour selon la phase et les symptômes notés : [{ t: titre, p: texte, key?: nutriment }]. */
export function cycleFoodTips(k = dk()) {
  if (!cycleOn()) return [];
  if (mamaOn()) return mamaFoodTips(k);
  const c = cyc(), C = cycleDay(k), L = cyLogOf(k) || {}, sym = L.sym || [];
  const out = (postInfo(k) as any)?.breast ? mamaFoodTips(k).slice(0, S.settings.diet === 'vegan' ? 2 : 1) : [];
  if (c.mode === 'meno') {
    out.push({ t: tr('Protéines'), p: tr('Avec l\'âge, le muscle en demande davantage : vise au moins 1,2 g par kilo et par jour, réparti sur les repas.') });
    out.push({ t: tr('Calcium et vitamine D'), p: tr('Repère courant après la ménopause : environ 1 000 à 1 200 mg de calcium par jour, surtout par l\'alimentation. La vitamine D se voit avec ton médecin.'), key: 'ca' });
    return out;
  }
  if (!C) return out;
  const ph = cycleLate(k) ? '' : C.phase;   // v0.10.275 : après une semaine de retard, plus de « faim d'avant les règles »
  if (ph === 'menses' || L.flow) out.push({ t: tr('Fer'), p: tr(eats('m') ? 'Les règles font perdre du fer. Repère Anses : 11 mg par jour, 16 mg si tes règles sont abondantes. Le fer de la viande et du poisson passe le mieux ; celui des légumineuses passe mieux avec de la vitamine C dans le même repas (poivron, kiwi, agrumes). Thé et café plutôt à distance des repas.' : 'Les règles font perdre du fer. Repère Anses : 11 mg par jour, 16 mg si tes règles sont abondantes. Sans viande, mise sur les légumineuses, le tofu et les graines, avec de la vitamine C dans le même repas (poivron, kiwi, agrumes). Thé et café plutôt à distance des repas.'), key: 'fe' });
  if (sym.includes('cramps') || sym.includes('pain')) out.push({ t: tr('Contre les crampes'), p: tr('Ce qui a le plus de preuves : bouger (marche, vélo, séance légère). La chaleur sur le ventre soulage beaucoup de femmes. Le gingembre a un petit effet dans quelques études. Si la douleur t\'arrête, parles-en à un médecin.') });
  if (ph === 'luteal' || ph === 'pms' || ph === 'late' || sym.includes('crave')) out.push({ t: tr('Faim d\'avant les règles'), p: tr(eats('den') ? 'Manger un peu plus avant les règles est fréquent : en moyenne environ 170 kcal de plus par jour dans les études. Des collations riches en protéines et en fibres calent mieux (fromage blanc et fruit, œufs, pois chiches grillés, une poignée d\'amandes).' : 'Manger un peu plus avant les règles est fréquent : en moyenne environ 170 kcal de plus par jour dans les études. Des collations riches en protéines et en fibres calent mieux (pois chiches grillés, houmous et crudités, yaourt au soja et fruit).') });
  if (ph === 'pms' || ph === 'late' || sym.includes('bloat') || sym.includes('mood')) out.push({ t: tr('Calcium'), p: tr(eats('d') ? 'Dans un grand essai, 1 200 mg de calcium par jour ont réduit les symptômes d\'avant les règles (ballonnements, humeur, fringales). Les laitages et certaines eaux minérales en apportent beaucoup.' : 'Dans un grand essai, 1 200 mg de calcium par jour ont réduit les symptômes d\'avant les règles (ballonnements, humeur, fringales). Certaines eaux minérales, le tofu et les boissons végétales enrichies en apportent.'), key: 'ca' });
  if ((ph === 'pms' || ph === 'late') && (sym.includes('bloat') || sym.includes('breast'))) out.push({ t: tr('Ballonnements'), p: tr('Moins de sel, d\'alcool et de café peut aider (conseil courant, peu étudié). Boire assez reste utile : la rétention d\'eau n\'empêche pas de boire.') });
  if (ph === 'luteal') out.push({ t: tr('Protéines'), p: tr('Rien à changer : vise tes protéines tous les jours. Certains experts conseillent d\'être plutôt dans le haut de ta fourchette en phase lutéale.') });
  if (!out.length && !eats('f')) out.push({ t: tr('Oméga-3'), p: tr('Sans poisson, l\'huile de colza et les graines de lin ou de chia en apportent un peu chaque jour. Des compléments à base d\'algues existent aussi.') });
  if (!out.length) out.push({ t: tr('Oméga-3'), p: tr('Deux portions de poisson par semaine, dont un poisson gras (sardine, maquereau, saumon) : bon pour le cœur, et un léger effet possible sur les douleurs de règles.'), key: 'o3' });
  return out;
}

/** Conseil d'entraînement du jour (une phrase), selon le ressenti noté puis la phase. */
export function cycleTrainTip(k = dk()) {
  if (!cycleOn()) return '';
  if (mamaOn()) return mamaTip(k);
  const c = cyc();
  if (c.mode === 'meno') {
    const T = ['La muscu régulière aide les os, les muscles et le sommeil. Commence léger et monte petit à petit : ton programme s\'en occupe.', 'Ce qui entretient le mieux les os : des charges qui montent au fil des mois, avec un geste bien tenu. Ostéoporose connue ou fracture : demande d\'abord à ton médecin quels mouvements éviter.', 'Bouffées de chaleur pendant l\'effort ? Salle aérée, eau fraîche, tenue légère.'];
    return tr(T[daysBetween('2026-01-01', k) % T.length]);
  }
  if (c.mode === 'pause' && pauseUnknown(k)) return tr('Plus de trois mois sans règles et sans raison connue : parles-en à un médecin. Mange à ta faim : Forme ne te proposera pas de baisser tes calories.');
  if (c.mode === 'pause' && c.why) return tr(c.why === 'nurse' ? 'Allaiter retarde souvent le retour des règles. Elles peuvent revenir sans prévenir : note-les ce jour-là.' : 'Ton programme continue normalement. Un doute sur ton traitement ou sur l\'absence de règles ? Parles-en à ton médecin.');
  if (c.mode === 'pause' && c.post?.loss) return tr('Tes règles peuvent mettre quelques semaines à revenir. Toujours rien 8 semaines après : parles-en à ta sage-femme ou à ton médecin.');
  if (c.mode === 'pause') return tr('Grossesse ou allaitement : demande à ta sage-femme ou à ton médecin quels efforts sont adaptés. Forme a aussi un mode grossesse et un mode après l\'accouchement, dans les réglages du cycle.');
  if (cycleRough(k) && softDay(k)) return tr('Journée difficile notée : la version douce de ta séance retire une série par exercice et garde tes charges. Même 20 minutes comptent.');
  const C = cycleDay(k);
  if (!C) return '';
  if (C.hormonal) return tr('Sous contraception hormonale, pas de phases à suivre : l\'effet sur la performance est minime. Note juste tes jours difficiles.');
  const T = PHASES[C.phase].train;
  return tr(T[C.day % T.length]);
}

/* =========================================================
   Affichage
   ========================================================= */
/** Anneau du cycle : les phases en arcs, un point sur le jour. */
export function cycleRing(C, size = 76) {
  const U = C.U, len = Math.max(U.len, C.day), R = 30, L = 2 * Math.PI * R;
  const seg = (from, to, color) => {
    if (to < from) return '';
    const a = (from - 1) / len, b = to / len;
    return `<circle cx="38" cy="38" r="${R}" stroke="${color}" stroke-dasharray="${Math.max(0.1, (b - a) * L - 2)} ${L}" stroke-dashoffset="${-a * L}"/>`;
  };
  const ov = C.ovDay || Math.max(U.plen + 2, U.len - CY.luteal);
  const parts = C.hormonal ? seg(1, U.plen, PHASES.menses.color) + seg(U.plen + 1, len, 'var(--fill)')
    : seg(1, U.plen, PHASES.menses.color) + seg(U.plen + 1, ov - 3, PHASES.follicular.color) + seg(ov - 2, ov + 1, PHASES.ovulation.color)
      + seg(ov + 2, U.len - 5, PHASES.luteal.color) + seg(U.len - 4, U.len, PHASES.pms.color) + (len > U.len ? seg(U.len + 1, len, PHASES.late.color) : '');
  const ang = ((Math.min(C.day, len) - 0.5) / len) * 2 * Math.PI - Math.PI / 2;
  return `<svg class="cy-ring" width="${size}" height="${size}" viewBox="0 0 76 76" aria-hidden="true">
    <circle cx="38" cy="38" r="${R}" class="cy-track"/><g transform="rotate(-90 38 38)">${parts}</g>
    <circle class="cy-dot" cx="${(38 + R * Math.cos(ang)).toFixed(1)}" cy="${(38 + R * Math.sin(ang)).toFixed(1)}" r="5.5"/>
    <text x="38" y="36" class="cy-n">${C.day}</text><text x="38" y="49" class="cy-u">${tr('jour')}</text></svg>`;
}

export const PAUSE_WHY = [['nurse', 'J\'allaite'], ['treat', 'Traitement ou contraception'], ['unknown', 'Je ne sais pas']];
/** Les raisons proposées : jamais l'allaitement après une grossesse arrêtée. */
const pauseWhys = () => (cyc().post?.loss ? PAUSE_WHY.filter(([k]) => k !== 'nurse') : PAUSE_WHY);
/** Moral en baisse depuis deux semaines, après une naissance ou un arrêt : aussi quand le suivi a changé de mode. */
const moodLine = (k = dk()) => (moodLong(k) ? `<button class="cy-alert info" data-action="mama-signs">${ic('heart')}<span class="grow">${tr('Moral en baisse depuis deux semaines : ça se soigne, parles-en. 3114, jour et nuit.')}</span>${ic('chevR', 'chev')}</button>` : '');
/** Carte de l'accueil. */
export function cycleCard(foot = '') {
  if (!cycleOn()) return '';
  if (mamaOn()) return mamaCard();
  const c = cyc(), today = dk();
  if (c.mode === 'meno' || c.mode === 'pause') {
    return `<div class="card cycle-card"><div class="cy-top"><span class="cy-badge">${ic(c.mode === 'meno' ? 'heart' : 'info')}</span>
      <span class="grow"><span class="sub">${esc(tr(CY_MODES[c.mode].name))}</span><span class="cy-tip">${esc(cycleTrainTip(today))}</span></span></div>
      ${moodLine(today)}
      ${c.mode === 'pause' && !c.why && !(lost(today) && postInfo(today).wk < 12) ? `<div class="cy-ask"><b>${tr('Pourquoi, en ce moment ?')}</b><div class="cy-ask-btns">${pauseWhys().map(([k, l]) => `<button class="${k === 'unknown' ? 'plain' : 'tinted'}" data-action="cy-why" data-v="${k}">${tr(l)}</button>`).join('')}</div></div>` : ''}
      <button class="plain cy-more" data-action="cycle-learn">${ic('bulb')}${tr('Comprendre')}</button>${foot}</div>`;
  }
  const C = cycleDay(today), L = cyLogOf(today), alerts = cycleAlerts(today);
  const P = cyPeriods(), last = P[P.length - 1], open = last && last.open && daysBetween(last.s, today) < 10;
  const feel = L ? [L.en ? tr('énergie {e}', { e: tr(CY_ENERGY[L.en]).toLowerCase() }) : '', ...(L.sym || []).map((s) => tr([...CY_SYM, ...POST_SYM].find(([id]) => id === s)?.[1] || ''))].filter(Boolean).slice(0, 3).join(' · ') : '';
  const ph = C && C.phase ? PHASES[C.phase] : null;
  return `<div class="card cycle-card" style="--cy:${ph ? ph.color : 'var(--muted)'}${C?.phase === 'ovulation' ? ';--cy-k:50%' : ''}">
    <div class="cy-top">
      ${C && !(C.late > 60) ? cycleRing(C) : `<span class="cy-badge">${ic('drop')}</span>`}
      <span class="grow"><span class="sub">${C ? (C.hormonal ? tr('Contraception hormonale') : ph ? tr(ph.name) : '') : tr('Ton cycle')}${C && !C.hormonal && C.conf === 'low' && C.phase !== 'menses' ? ` <span class="pill">${tr('estimé')}</span>` : ''}</span>
        <b class="cy-head">${!C ? tr('Note le début de tes prochaines règles') : C.phase === 'menses' ? tr('Jour {n} des règles', { n: C.day }) : C.hormonal ? tr('Jour {n} depuis les derniers saignements', { n: C.day }) : C.late > 60 ? tr('Pas de règles notées depuis le {d}', { d: fmtDate(C.start, { day: 'numeric', month: 'long' }) }) : C.phase === 'late' ? !C.late ? tr('Règles attendues aujourd\'hui') : tr(pl(C.late) ? 'Règles attendues depuis {n} jours' : 'Règles attendues depuis {n} jour', { n: C.late }) : tr(pl(daysBetween(today, C.next)) ? 'Règles dans ~{n} jours' : 'Règles dans ~{n} jour', { n: daysBetween(today, C.next) })}</b>
        <span class="cy-tip">${esc(alerts.some((a) => a.id === 'amen') ? tr('Tu peux continuer à t\'entraîner. Mange à ta faim et parles-en à un médecin.') : alerts.some((a) => a.id === 'peri') ? tr('Autour de 50 ans, c\'est souvent la ménopause qui arrive. Ton programme continue.') : (cycleRough(today) && ph && phaseBody(C) || cycleTrainTip(today)) || (ph ? phaseBody(C) : tr('Les phases s\'afficheront ici, avec des conseils adaptés.')))}</span></span>
    </div>
    ${feel ? `<p class="cy-feel">${ic('check')}<span>${tr('Aujourd\'hui : {f}', { f: esc(feel) })}</span></p>` : ''}
    ${moodLine(today)}
    ${menoAsk(today) ? menoAskHTML() : alerts[0]?.ask ? cyAskHTML(last) : alerts[0] ? `<button class="cy-alert ${alerts[0].tone}" data-action="cycle-open">${ic('info')}<span class="grow">${esc(alerts[0].title)}</span>${ic('chevR', 'chev')}</button>` : ''}
    <div class="cy-acts">
      ${open && periodUndoable() ? `<button class="tinted with-ic cy-undo" data-action="period-undo" aria-label="${tr('Annuler « J\'ai mes règles »')}">${ic('undo')}${undoWord()}</button>`
        : `<button class="tinted with-ic" data-action="${open ? 'period-end' : 'period-start'}" aria-label="${tr(open ? 'Règles finies : noter la fin aujourd\'hui' : 'J\'ai mes règles : noter le début aujourd\'hui')}">${ic('drop')}${tr(open ? 'Règles finies' : 'J\'ai mes règles')}</button>`}
      <button class="tinted with-ic" data-action="cycle-checkin" aria-label="${tr('Noter mon ressenti du jour')}">${ic(L ? 'check' : 'plus')}${tr('Ressenti')}</button>
      <button class="icon cy-go" data-action="cycle-open" aria-label="${tr('Voir mon cycle')}">${ic('chevR')}</button>
    </div>${foot}
  </div>`;
}

const menoAskHTML = () => `<div class="cy-ask"><b>${tr('Un an sans règles : passer en mode Ménopause ?')}</b><small>${tr('On parle de ménopause après 12 mois sans règles. Si elles reviennent ensuite, parles-en à un médecin.')}</small>
    <div class="cy-ask-btns"><button class="tinted" data-action="cycle-mode" data-v="meno">${tr('Oui, passer')}</button><button class="plain" data-action="cy-ask-no">${tr('Pas encore')}</button></div></div>`;
/** v0.9.96 · Règles en retard ou absentes depuis longtemps : venues sans être notées, ou vraiment pas là ? */
export function cyAskHTML(last) {
  return `<div class="cy-ask"><b>${tr('Tes règles sont-elles venues ?')}</b>
    <small>${tr('Les dernières notées datent du {d}. Oublier de les noter arrive souvent.', { d: fmtDate(last.s, { day: 'numeric', month: 'long' }) })}</small>
    <div class="cy-ask-btns"><button class="tinted" data-action="cy-ask-yes">${tr('Oui, je note la date')}</button><button class="plain" data-action="cy-ask-no">${tr('Pas encore')}</button></div></div>`;
}
/** v0.9.94 · le cycle prend la grande place de l'accueil les jours où il y a quelque chose à faire ou à savoir. */
export function cycleLead() {
  const c = cyc(), today = dk();
  if (moodLong(today)) return true;
  if (c.mode === 'meno') return false;
  if (c.mode === 'pause') return !c.why || pauseUnknown(today);
  const C = cycleDay(today), P = cyPeriods(), last = P[P.length - 1];
  if (last && last.open && daysBetween(last.s, today) < 10) return true;
  if (cycleAlerts(today).length) return true;
  if (!C) return false;
  return C.phase === 'menses' || C.phase === 'late' || (!C.hormonal && C.next && daysBetween(today, C.next) <= 2);
}
/** Ligne du cycle en bas de la carte Poids (les jours calmes). Pas un bouton : elle est dans la carte, qui en est un. */
export function cycleStrip() {
  const c = cyc(), today = dk();
  const C = (c.mode === 'meno' || c.mode === 'pause') ? null : cycleDay(today), ph = C && C.phase ? PHASES[C.phase] : null;
  const title = c.mode === 'meno' || c.mode === 'pause' ? tr(CY_MODES[c.mode].name) : !C ? tr('Cycle') : tr('Cycle · jour {n}', { n: C.day });
  const sub = !C ? tr(c.mode === 'meno' || c.mode === 'pause' ? 'Voir les conseils' : 'Note le début de tes prochaines règles') : C.hormonal ? tr('Depuis les derniers saignements') : `${ph ? tr(ph.name) : ''}${C.next ? ` · ${tr('règles dans ~{n} j', { n: daysBetween(today, C.next) })}` : ''}`;
  return `<span class="duo-strip" role="button" tabindex="0" data-action="cycle-open"><span class="duo-dot" style="background:${ph ? ph.color : 'var(--muted)'}"></span>
    <span class="grow"><b>${esc(title)}</b><small>${esc(sub)}</small></span>${ic('chevR', 'chev')}</span>`;
}

/** Feuille « Comment je me sens » : flux, symptômes, énergie (pour aujourd'hui). */
export function openCheckin(k = dk()) {
  const L = cyLogOf(k) || {};
  UI.cyDraft = { k, flow: L.flow || 0, sym: [...(L.sym || [])], en: L.en || 0 };
  renderCheckin();
  showSheet();
}
export function renderCheckin() {
  const d = UI.cyDraft, C = cycleDay(d.k);
  $('#sheet-title').textContent = d.k === dk() ? tr('Comment je me sens') : fmtDate(d.k, { weekday: 'long', day: 'numeric', month: 'long' });
  $('#sheet-body').innerHTML = `<p class="small muted" style="margin:2px 0 12px">${tr('Quelques touches suffisent. Ça sert à adapter ta séance du jour et à repérer ce qui revient d\'un cycle à l\'autre. Personne d\'autre ne le voit.')}</p>
    <div class="section-label" style="margin-top:4px">${tr('Énergie')}</div>
    <div class="cy-energy" role="group" aria-label="${tr('Énergie')}">${CY_ENERGY.slice(1).map((l, i) => `<button class="${d.en === i + 1 ? 'on' : ''}" data-action="cy-en" data-v="${i + 1}"><b>${i + 1}</b><small>${tr(l)}</small></button>`).join('')}</div>
    ${cycleTracks() ? `<div class="section-label">${tr('Saignements')}</div>
    <div class="seg mini portion-mode cy-flow" role="group" aria-label="${tr('Saignements')}">${CY_FLOW.map((l, i) => `<button class="${d.flow === i ? 'on' : ''}" data-action="cy-flow" data-v="${i}">${tr(l)}</button>`).join('')}</div>` : ''}
    <div class="section-label">${tr('Symptômes')}</div>
    <div class="chips cy-syms">${(mamaOn() ? mamaSyms() : [...CY_SYM, ...postSymsMore()]).map(([id, l]) => `<button class="chip ${d.sym.includes(id) ? 'on' : ''}" data-action="cy-sym" data-v="${id}">${tr(l)}</button>`).join('')}</div>
    ${C && C.phase !== 'menses' && d.flow > 0 && cyc().mode === 'natural' ? `<p class="small muted" style="margin-top:10px">${tr('Des saignements hors des règles prévues ? Si ce sont tes règles, touche « J\'ai mes règles » sur l\'accueil. Des saignements entre les règles qui reviennent sont à signaler à un médecin.')}</p>` : ''}
    ${mamaMode() && d.sym.some((s) => MAMA_DANGER.includes(s)) ? `<p class="note warn" style="margin-top:12px">${tr('Arrête le sport aujourd\'hui et appelle ta maternité, ta sage-femme ou ton médecin. Urgence : 15.')}</p>` : ''}
    <button class="primary block big" data-action="cy-save" style="margin-top:16px">${tr('Enregistrer')}</button>`;
}

/** Feuille « Mon cycle » : où j'en suis, cycles passés, signaux, réglages rapides. */
export function openCycle() {
  // v0.10.245 · ménopause : ses conseils, pas « ajoute tes règles » ni « enceinte ? »
  if (cyc().mode === 'meno') {
    $('#sheet-title').textContent = tr('Ménopause');
    $('#sheet-body').innerHTML = `<div class="note info" style="margin-top:6px">${esc(cycleTrainTip())}</div>
      <p class="small muted" style="margin:12px 0">${tr('La muscu régulière aide les os, les muscles et le sommeil. Commence léger et monte petit à petit : ton programme s\'en occupe. Ostéoporose connue ou fracture : demande d\'abord à ton médecin quels mouvements éviter.')}</p>
      <button class="tinted block with-ic" data-action="cycle-learn">${ic('bulb')}${tr('Comprendre')}</button>
      <button class="plain block" data-action="goto-cycle-settings">${tr('Réglages du cycle')}</button>`;
    showSheet(); return;
  }
  const today = dk(), C = cycleDay(today), U = cycleUsual(), P = cyPeriods(), alerts = cycleAlerts(today), c = cyc();
  const lens = cycleLens(P);
  const rows = P.slice(-6).reverse().map((p, i, a) => {
    const idx = P.indexOf(p), len = idx < P.length - 1 ? lens[idx] : null, pl = daysBetween(p.s, p.end) + 1;
    return `<div class="cy-row"><span class="grow"><b>${fmtDate(p.s, { day: 'numeric', month: 'long' })}</b><small>${p.open && idx === P.length - 1 ? tr('en cours') : tr(p.e ? 'règles {n} j' : 'règles {n} j (estimé)', { n: pl })}${len ? ` · ${tr('cycle de {n} j', { n: len })}` : idx === P.length - 1 ? tr(' · cycle en cours') : ''}</small></span>
      ${len ? `<span class="cy-bar" style="--w:${Math.min(100, Math.round(len / 45 * 100))}%;--p:${Math.round(pl / Math.max(len, 1) * 100)}%"></span>` : ''}
      <button class="icon" data-action="period-del" data-s="${p.s}" aria-label="${tr('Supprimer les règles du {d}', { d: fmtDate(p.s, { day: 'numeric', month: 'long' }) })}">${ic('x')}</button></div>`;
  }).join('');
  $('#sheet-title').textContent = tr('Mon cycle');
  const inP = P.length && P[P.length - 1].open && daysBetween(P[P.length - 1].s, today) < 10;
  $('#sheet-body').innerHTML = `
    <div class="grid2 cy-quick">${inP ? '' : `<button class="tinted with-ic" data-action="period-start">${ic('drop')}${tr('J\'ai mes règles')}</button>`}<button class="tinted with-ic" data-action="cycle-checkin">${ic(cyLogOf(today) ? 'check' : 'plus')}${tr('Ressenti')}</button></div>
    ${C && !C.hormonal ? `<div class="cy-now" style="--cy:${PHASES[C.phase].color}${C.phase === 'ovulation' ? ';--cy-k:50%' : ''}">${cycleRing(C, 92)}<div class="grow">${C.late > 60 ? `<b>${tr('Pas de règles notées depuis le {d}', { d: fmtDate(C.start, { day: 'numeric', month: 'long' }) })}</b></div></div>` : `<b>${tr(PHASES[C.phase].name)}</b>
      <p class="small muted">${esc(phaseBody(C))}</p>
      <p class="small">${C.next < today ? tr('Elles étaient attendues vers le <b>{d}</b>', { d: fmtDate(C.next, { day: 'numeric', month: 'long' }) }) : tr('Prochaines règles vers le <b>{d}</b>', { d: fmtDate(C.next, { day: 'numeric', month: 'long' }) })}${C.conf === 'low' ? tr(' (estimation : il faut 2 ou 3 cycles notés pour qu\'elle s\'affine)') : ''}.</p></div></div>`}` : ''}
    ${alerts.map((a) => `<div class="note ${a.tone} cy-note"><b>${esc(a.title)}</b><br>${esc(a.text)}${a.ask ? `<div class="cy-ask-btns"><button class="tinted" data-action="cy-ask-yes">${tr('Elles sont venues : noter la date')}</button><button class="plain" data-action="cy-ask-no">${tr('Pas encore')}</button></div>` : ''}${a.id === 'late' ? `<button class="tinted block mama-late" data-action="mama-switch" data-v="preg">${tr('Enceinte ? Passer en mode grossesse')}</button>` : ''}</div>`).join('')}
    ${c.mode === 'natural' ? `<div class="cy-stats"><div><b>${tr('{n} j', { n: U.len })}</b><small>${tr(U.n ? 'cycle habituel' : 'cycle (réglage)')}</small></div><div><b>${tr('{n} j', { n: U.plen })}</b><small>${tr('règles')}</small></div>
      <div><b>${U.regular == null ? '–' : tr(U.regular ? 'oui' : 'non')}</b><small>${tr('régulier')}</small></div></div>` : ''}
    <div class="section-label">${tr('Règles notées')}</div>
    ${rows || `<p class="small muted">${tr('Aucune pour l\'instant.')}</p>`}
    ${P.length && P[P.length - 1].open ? `<button class="plain mini cy-undo-late" data-action="period-undo-late">${tr('Noté par erreur ? Annuler le {d}', { d: fmtDate(P[P.length - 1].s, { day: 'numeric', month: 'long' }) })}</button>` : ''}
    <div class="cy-add"><label class="field grow"><span>${tr('Ajouter un début de règles passé')}</span><input type="date" id="cy-past" max="${today}" min="${addDays(today, -400)}"></label>
      <button class="tinted" data-action="period-past">${tr('Ajouter')}</button></div>
    ${C && !C.hormonal ? `<p class="small muted" style="margin-top:12px">${tr('Phases et ovulation sont estimées au calendrier (ovulation vers le jour {n}). Le vrai jour varie d\'un cycle à l\'autre : <b>ce n\'est ni une contraception ni un outil de fertilité.</b>', { n: C.ovDay })}</p>` : ''}
    <button class="tinted block with-ic" data-action="cycle-learn" style="margin-top:12px">${ic('bulb')}${tr('Comprendre mon cycle')}</button>
    ${postInfo()?.birth && postInfo().stage !== 'done' ? `<button class="tinted block with-ic" data-action="mama-open" style="margin-top:8px">${ic('heart')}${tr('Ma reprise en douceur')}</button>` : ''}
    ${cyAge() >= 55 || lost() ? '' : `<div class="cy-life"><span>${tr('Enceinte ? Tu viens d\'accoucher ?')}</span><div class="grid2"><button class="tinted" data-action="mama-switch" data-v="preg">${tr('Enceinte')}</button><button class="tinted" data-action="mama-switch" data-v="post">${tr('J\'ai accouché')}</button></div></div>`}
    <button class="plain block" data-action="goto-cycle-settings" style="margin-top:4px">${tr('Réglages du cycle')}</button>`;
  showSheet();
}

/** Ce que dit la science, en clair, avec les sources. */
export const CY_LEARN = [
  ['Les phases, en bref', 'Règles (jours 1 à 5 environ), phase folliculaire (les œstrogènes remontent), ovulation vers le milieu du cycle, phase lutéale (la progestérone domine), puis les jours d\'avant les règles. Un cycle dure d\'habitude de 24 à 38 jours, et seule une femme sur huit a vraiment un cycle de 28 jours. L\'ovulation arrive en moyenne 12 à 13 jours avant les règles suivantes, mais ça varie : les dates de l\'app sont des estimations.'],
  ['Muscu : faut-il s\'entraîner selon sa phase ?', 'Non, d\'après les études actuelles. La plus grande méta-analyse (78 études) ne trouve qu\'une baisse minime et incertaine en tout début de cycle, et conclut qu\'il faut adapter à chaque femme plutôt que suivre des règles générales. Une revue de 2023 ne trouve aucun effet de la phase sur la force ni sur les progrès. Forme garde donc ton programme et s\'adapte à ton ressenti du jour.'],
  ['Cardio et chaleur', 'En phase lutéale, la température du corps monte d\'environ 0,3 à 0,7 °C. Les performances d\'endurance ne changent pas de façon nette, mais l\'effort peut paraître plus chaud : bois davantage.'],
  ['Calories et faim', 'Le métabolisme au repos monte un peu en phase lutéale, peu et de façon incertaine. On mange en moyenne environ 170 kcal de plus par jour à cette période. Forme ne change donc pas ton objectif, mais t\'aide à placer des collations qui calent.'],
  ['La balance', 'La rétention d\'eau culmine autour du premier jour des règles. Une hausse soudaine du poids à ce moment-là n\'est pas du gras : Forme ne te propose pas de baisser tes calories pendant ces jours.'],
  ['Le fer', 'Les règles font perdre du fer, et le manque est fréquent chez les sportives (fatigue, essoufflement). Repère Anses : 11 mg par jour, 16 mg en cas de règles abondantes. Le fer animal passe mieux ; la vitamine C aide le fer végétal. En cas de fatigue durable, une prise de sang (ferritine) le vérifie.'],
  ['Douleurs de règles', 'L\'activité physique réduit la douleur des règles (revue Cochrane, 9 essais). Le gingembre a un petit effet. Une douleur qui t\'empêche de vivre normalement mérite un médecin (l\'endométriose existe et se soigne).'],
  ['Avant les règles', 'Dans un grand essai, 1 200 mg de calcium par jour ont réduit les symptômes d\'avant les règles. Moins de sel, de café et d\'alcool est un conseil courant mais peu étudié. Un moral très bas à chaque fois avant les règles peut être un trouble dysphorique prémenstruel (environ 3 % des femmes) : il se soigne.'],
  ['Énergie insuffisante (REDs)', 'Ne pas manger assez pour ce qu\'on dépense peut faire disparaître les règles, et fragiliser les os et la santé. Des règles qui s\'arrêtent 3 mois sont un signal d\'alarme : Forme arrête alors de proposer un déficit et t\'invite à consulter.'],
  ['Contraception hormonale', 'Pilule, implant ou stérilet hormonal remplacent le cycle naturel : les phases ne s\'appliquent pas, et les saignements sous pilule ne sont pas de vraies règles. L\'effet sur la performance est minime, semaine de pause comprise.'],
  ['Ménopause', 'C\'est le moment où la muscu compte le plus : charges lourdes et sauts entretiennent os et muscles (dans l\'essai LIFTMOR, la densité osseuse du dos a gagné 2,9 % en 8 mois). Protéines : au moins 1,2 g par kilo. Calcium et vitamine D : à voir avec ton médecin.'],
  ['Idées reçues', '« Cycle syncing » (caler sport et repas sur sa phase) et « seed cycling » (manger des graines selon la phase) : aucune étude sérieuse ne les soutient.'],
  ['Tes données', 'Ton cycle est une donnée de santé. Il n\'apparaît jamais dans les liens, les images partagées, ton résumé, ni chez tes amis. Il n\'est sauvegardé sur ton compte qu\'avec ton accord (Profil › Réglages › Compte) ; sinon il reste sur ce téléphone. Tu peux tout effacer dans Profil › Réglages › Cycle.'],
];
export const CY_SOURCES = [
  'McNulty et al. 2020, Sports Medicine : phase du cycle et performance (méta-analyse, 78 études)',
  'Colenso-Semple et al. 2023, Frontiers in Sports and Active Living : pas d\'effet de la phase sur la force ni sur les progrès',
  'Elliott-Sale et al. 2020, Sports Medicine : contraception orale et performance',
  'Munro et al. 2018 (FIGO), Int J Gynecol Obstet : repères d\'un cycle normal',
  'Bull et al. 2019, npj Digital Medicine : 612 613 cycles, phase lutéale de 12,4 jours en moyenne',
  'Baker et al. 2020, Temperature : température du corps selon la phase',
  'Benton et al. 2020, PLoS One : métabolisme de repos selon la phase',
  'Tucker et al. 2025, Nutrition Reviews : apports caloriques selon la phase',
  'White et al. 2011, Obstet Gynecol Int : rétention d\'eau sur un an (765 cycles)',
  'Anses 2021 : références nutritionnelles en fer ; table Ciqual 2025 (valeurs des aliments)',
  'Armour et al. 2019, Cochrane : activité physique et douleurs de règles',
  'Pattanittum et al. 2016, Cochrane : compléments et douleurs de règles',
  'Thys-Jacobs et al. 1998, Am J Obstet Gynecol : calcium et syndrome prémenstruel',
  'Reilly et al. 2024, J Affect Disord : fréquence du trouble dysphorique prémenstruel',
  'Mountjoy et al. 2023, consensus du CIO : déficit énergétique relatif dans le sport (REDs)',
  'Watson et al. 2018, J Bone Miner Res : essai LIFTMOR (muscu et os après la ménopause)',
  'Sims et al. 2023, ISSN : nutrition et entraînement chez la femme',
];
export function openLearn() {
  $('#sheet-title').textContent = tr('Comprendre mon cycle');
  $('#sheet-body').innerHTML = `<p class="small muted" style="margin:2px 0 8px">${tr('Ce que disent les études, sans le marketing. Forme ne remplace pas un médecin.')}</p>
    ${CY_LEARN.map(([t, p]) => `<details class="cy-learn"><summary>${esc(tr(t))}${ic('chevR', 'chev')}</summary><p>${esc(tr(p))}</p></details>`).join('')}
    <details class="cy-learn"><summary>${tr('Sources')}${ic('chevR', 'chev')}</summary><ul class="cy-src">${CY_SOURCES.map((s) => `<li>${esc(tr(s))}</li>`).join('')}</ul></details>`;
  showSheet();
}

/** Carte de Nutrition : les aliments repères du jour. */
export function cycleFoodCard(k = dk()) {
  const tips = cycleFoodTips(k);
  if (!tips.length) return '';
  const C = cycleDay(k);
  return `<div class="card cy-food">
    <div class="row between" style="margin-bottom:4px"><h2>${tr({ meno: 'Ménopause et assiette', preg: 'Grossesse et assiette', post: 'Après bébé : ton assiette' }[cyc().mode] || 'Ton cycle et ton assiette')}</h2>${C && C.phase ? `<span class="pill" style="color:${PHASES[C.phase].color}">${esc(tr(PHASES[C.phase].name))}</span>` : ''}</div>
    ${tips.slice(0, S.settings.diet === 'vegan' && mamaOn() ? 4 : 3).map((t) => `<div class="cy-ft"><b>${esc(t.t)}</b><p class="small muted">${esc(t.p)}</p>
      ${t.key && cyTop(t.key).length ? `<div class="cy-foods">${cyTop(t.key, pregInfo() ? 8 : 5).filter((f) => !pregInfo() || !/thon/i.test(f.n)).slice(0, 5).map((f) => `<span><b>${esc(tr(f.n))}</b><small>${esc(tr(f.por))} · ${cyAmt(t.key, f.v)}</small></span>`).join('')}</div>` : ''}
      ${t.key === 'fe' ? `<div class="cy-foods vc"><span class="cy-lab">${tr('+ vitamine C')}</span>${cyTop('vc', 3).map((f) => `<span><b>${esc(tr(f.n))}</b><small>${esc(tr(f.por))} · ${cyAmt('vc', f.v)}</small></span>`).join('')}</div>` : ''}</div>`).join('')}
    <p class="small muted cy-srcline">${tr('Valeurs : table Ciqual 2025 (Anses), par portion.')}</p>
  </div>`;
}

/** Réglages du cycle (Profil › Réglages). */
export function cycleSettingsHTML() {
  const c = cyc(), on = cycleOn();
  return `<p class="small muted" style="margin-bottom:10px">${tr('Forme tient compte de ton cycle pour ta séance du jour et ton assiette, et repère ce qui mérite un médecin.')} ${healthWhere()}</p>
    <label class="switch-row"><span><b>${tr('Suivre mon cycle')}</b>${on ? '' : `<small>${tr('Désactivé')}</small>`}</span><input type="checkbox" class="switch" data-cycle="on" ${on ? 'checked' : ''}></label>
    ${on && !UI.cyModes ? `<div class="ob-list compact cy-modes"><button class="ob-choice shut" data-action="more" data-k="cyModes" aria-expanded="false"><span class="grow"><b>${tr(CY_MODES[c.mode].name)}</b><small>${tr(c.mode === 'pause' && postLasts() ? 'Traitement, autre raison' : CY_MODES[c.mode].sub)}</small></span><span class="cy-chg">${tr('Changer')}</span></button></div>` : ''}
    ${on ? `${!UI.cyModes ? '' : `<div class="ob-list compact cy-modes">${Object.entries<any>(CY_MODES).map(([k, m]) => `<button class="ob-choice ${c.mode === k ? 'on' : ''}" data-action="cycle-mode" data-v="${k}"><span class="grow"><b>${tr(m.name)}</b><small>${tr(k === 'pause' && postLasts() ? 'Traitement, autre raison' : m.sub)}</small></span>${c.mode === k ? `<span class="ob-tick">${ic('check')}</span>` : ''}</button>`).join('')}</div>`}
      ${c.mode === 'natural' ? `<div class="grid2" style="margin-top:10px">
        <label class="field"><span>${tr('Cycle habituel (jours)')}</span><input type="number" inputmode="numeric" min="15" max="60" data-cycle="len" value="${c.len || CY.len}"></label>
        <label class="field"><span>${tr('Règles (jours)')}</span><input type="number" inputmode="numeric" min="1" max="12" data-cycle="plen" value="${c.plen || CY.plen}"></label></div>
        <p class="small muted" style="margin-top:6px">${tr('Utilisés tant que moins de 2 cycles sont notés ; ensuite, Forme se base sur tes vrais cycles.')}</p>` : ''}
      ${c.mode === 'pause' ? `<div class="section-label">${tr('Pourquoi, en ce moment ?')}</div><div class="chips">${pauseWhys().map(([k, l]) => `<button class="chip ${c.why === k ? 'on' : ''}" aria-pressed="${c.why === k}" data-action="cy-why" data-v="${k}">${tr(l)}</button>`).join('')}</div>` : ''}
      ${mamaSettingsHTML()}
      <div class="grid2" style="margin-top:12px"><button class="tinted" data-action="cycle-open">${tr(mamaOn() ? (pregInfo() ? 'Ma grossesse' : 'Mon suivi') : c.mode === 'meno' ? 'Ménopause' : 'Mon cycle')}</button><button class="tinted" data-action="cycle-learn">${tr('Comprendre')}</button></div>
      <button class="plain block danger-text" data-action="cycle-wipe" style="margin-top:6px">${tr('Effacer les données du cycle')}</button>` : ''}`;
}
export const cycleSummary = () => tr(cycleOn() ? CY_MODES[cyc().mode].name : 'désactivé');

/** Où sont les données de santé (cycle, grossesse) : sur le compte seulement avec l'accord. */
export function healthWhere() {
  if (!cloudUser()) return tr('Les données restent sur ce téléphone.');
  if (S.settings.healthCloud === true) return tr('Données de santé : sauvegardées sur ton compte avec ton accord, jamais montrées à tes amis.');
  return tr('Données de santé : elles restent sur ce téléphone tant que tu n\'acceptes pas de les sauvegarder sur ton compte.');
}

/* ---------- Actions ---------- */
/** Pour « Annuler » : remet les règles notées comme avant l'appui. */
export function periodsUndo() {
  const before = JSON.parse(JSON.stringify(cyc().periods));
  return () => { cyc().periods = before; save(); render(); toast(tr('Annulé')); };
}
/** v0.10.170 · « Annuler » de « Fin des règles » : seule la fin posée est retirée (des règles passées ajoutées ou une synchro pendant le message restent). */
export function periodEndUndo() {
  const before = JSON.parse(JSON.stringify(cyc().periods));
  return () => {
    for (const b of before) { const cur = cyc().periods.find((x) => x?.s === b?.s); if (cur) { if (b.e === undefined) delete cur.e; else cur.e = b.e; } }
    save(); render(); toast(tr('Annulé'));
  };
}
export const ACTIONS_CYCLE = {
  'period-start': () => {
    // v0.10.156 : « Annuler » du message fait comme le bouton de l'accueil (le flux « Moyen » du jour part aussi)
    const C = cycleDay(), undo = () => { if (periodUndo()) { render(); toast(tr('Annulé')); } };
    if (!periodStartUndoable(dk())) { toast(tr('Déjà noté')); return; }
    buzz(8); render();
    toast(C && C.phase === 'follicular' && C.day < 12 ? tr('Règles notées. Rapprochées : si ça se répète, parles-en à un médecin') : tr('Règles notées aujourd\'hui'), undo);
  },
  'period-undo': () => { if (periodUndo()) { buzz(8); render(); toast(tr('Annulé')); } },
  'period-undo-late': () => {
    const P = cyPeriods(), last = P[P.length - 1];
    if (!last || !confirm(tr('Annuler les règles notées le {d} ?', { d: fmtDate(last.s, { day: 'numeric', month: 'long' }) }))) return;
    periodUndo(); openCycle(); render(); toast(tr('Annulé'));
  },
  'period-end': () => { const undo = periodEndUndo(); periodEnd(dk()); buzz(8); render(); toast(tr('Fin des règles notée'), undo); },
  'period-past': () => {
    const v = $('#cy-past')?.value;
    if (!isDayKey(v) || v > dk()) { toast(tr('Choisis une date')); return; }
    const hadFlow = cyc().log[v]?.flow;
    if (!periodStart(v)) { toast(tr('Déjà noté')); return; }
    const p = cyc().periods.find((x) => x.s === v);
    if (p && v < dk()) { const next = cyc().periods.find((x) => x.s > v); p.e = addDays(v, Math.min((cyc().plen || CY.plen) - 1, next ? daysBetween(v, next.s) - 1 : 99, daysBetween(v, dk()))); const L = cyc().log[v]; if (L && !hadFlow) { delete L.flow; if (!Object.keys(L).length) delete cyc().log[v]; } save(); }   // v0.10.113 : symptômes et énergie du jour gardés
    openCycle(); render();
  },
  'cy-ask-yes': () => {
    openCycle();
    setTimeout(() => { const i = $('#cy-past'); if (!i) return; i.scrollIntoView({ block: 'center', behavior: smooth() }); i.focus(); try { i.showPicker?.(); } catch { /* pas d'ouverture automatique sur ce navigateur */ } }, 320);
  },
  'cy-ask-no': () => {
    const amen = cycleAlerts().some((a) => a.id === 'amen');
    cyc().askNo = dk(); save(); buzz(8);
    if ($('#sheet') && !$('#sheet').hidden && $('#sheet-title')?.textContent === tr('Mon cycle')) openCycle();
    render();
    toast(amen ? tr('Noté. Prends rendez-vous chez ton médecin pour en parler') : tr('Noté. Je te redemanderai dans 3 semaines'));
  },
  'period-del': (el) => { if (!confirm(tr('Supprimer ces règles ?'))) return; periodDel(el.dataset.s); openCycle(); render(); },
  'cycle-checkin': () => openCheckin(),
  'cy-en': (el) => { const d = UI.cyDraft; d.en = d.en === +el.dataset.v ? 0 : +el.dataset.v; buzz(6); renderCheckin(); },
  'cy-flow': (el) => { UI.cyDraft.flow = +el.dataset.v; buzz(6); renderCheckin(); },
  'cy-sym': (el) => { const d = UI.cyDraft, v = el.dataset.v; d.sym = d.sym.includes(v) ? d.sym.filter((x) => x !== v) : [...d.sym, v]; buzz(6); renderCheckin(); },
  'cy-save': () => {
    const d = UI.cyDraft, had = new Set(cyLogOf(d.k)?.sym || []), fresh = !!mamaMode() && d.sym.some((s) => MAMA_DANGER.includes(s) && !had.has(s));   // un NOUVEAU signe d'alerte
    cycleLog(d.k, { flow: d.flow, sym: d.sym, en: d.en });
    if (cyc().leakOk === d.k && ['leak', 'heavy'].some((s) => d.sym.includes(s) && !had.has(s))) { cyc().leakOk = addDays(d.k, -1); save(); }   // « C'est passé » touché ce matin, et ça revient le soir
    // saignements notés sans règles en cours : on propose de noter le début
    // v0.10.158 : pas pendant des règles encore ouvertes (moins de 10 jours, la borne de cycleDay) : elles étaient coupées en deux
    const P = cyPeriods(), last = P[P.length - 1];
    if (d.flow >= 2 && cycleTracks() && (!last || daysBetween(last.end, d.k) > 3) && !(last?.open && daysBetween(last.s, d.k) < 10) && cyc().mode === 'natural' && d.k === dk() && confirm(tr('Ce sont tes règles ? Noter leur début aujourd\'hui'))) periodStart(d.k);
    closeSheet(); render();
    if (fresh || (mamaDanger(d.k) && mamaAlert(d.k))) { const run: any = S.active?.kind === 'cardio' ? S.active.run : null; if (run && !run.pause) run.pause = Date.now(); if (cyc().advAt >= d.k) cyc().advAt = addDays(d.k, -1); if (fresh) delete cyc().medStop; save(); render(); toast(tr('Noté. Pas de sport : appelle ta maternité (urgence : 15)')); return; }
    toast(cycleRough(d.k) && d.k === dk() && softDay() ? tr('Noté. Une version douce de ta séance t\'attend') : tr('Ressenti noté'));
  },
  'cy-why': (el) => { const v = el.dataset.v; if (!PAUSE_WHY.some(([k]) => k === v)) return; cyc().why = v; save(); buzz(8); render(); if (pauseUnknown()) toast(tr('Noté. Prends rendez-vous chez ton médecin pour en parler')); },
  'cycle-open': () => (mamaOn() ? openMama() : openCycle()),
  'cycle-learn': () => (mamaOn() ? openMamaLearn() : openLearn()),
  'cycle-mode': (el) => { mamaFresh(el.dataset.v); if (el.dataset.v !== cyc().mode) delete cyc().why; cyc().mode = el.dataset.v; mamaEnter(el.dataset.v); UI.cyModes = false; save(); render(); document.querySelector('.cy-modes')?.scrollIntoView?.({ block: 'nearest' }); },
  'cycle-wipe': () => {
    if (!confirm(tr('Effacer toutes les données du cycle (règles, ressentis) ? Action irréversible.'))) return;
    S.cycle = { on: false }; save(); render(); toast(tr('Données du cycle effacées'));
  },
  'goto-cycle-settings': () => openGroup('cycle'),
  'start-soft': (el) => { closeSheet(); startSession(el.dataset.tpl, { soft: true }); },
};
