import { eats } from './home.ts';
import { gearNow } from './away.ts';
import { getLang, nf, pl, tr } from './i18n.ts';
import { LIB } from './library.ts';
import { $, BU, CATALOG, autoPick, JOINT, S, SWAP_RESET, UI, addDays, avg7, bwN, capacityOf, catalogOf, lvOf, daysBetween, dk, equipSet, esc, exerciseSetup, fits, fmtDate, groupOf, kcalGoalOf, norm, bwk, bwv, num, round1, save, weightStatus, timed } from './core.ts';
import { cyLogOf, cyc, cycleOn, healthWhere } from './cycle.ts';
import { GOALS, cueOf, nutritionFor, profileOf } from './plan.ts';
import { render } from './render.ts';
import { roundTo } from './session.ts';
import { buzz, closeSheet, ic, openChoices, showSheet, toast } from './ui.ts';

/* Forme · mama.ts : grossesse et après l'accouchement (post-partum).
   Deux modes du suivi du cycle (js/cycle.ts, S.cycle.mode) : 'preg' (enceinte) et 'post' (après l'accouchement).
   Données : S.cycle.preg = { due: terme prévu (AAAA-MM-JJ) } · S.cycle.post = { birth, csec, breast, ok, reset } ·
   S.cycle.pf = { jour: true } (exercices du périnée faits). Tout reste sur le téléphone, comme le reste du cycle.

   Le parti pris, d'après les recommandations (sources dans MAMA_SOURCES et le README) :
   - Grossesse sans complication : bouger est recommandé (au moins 150 min d'activité modérée par semaine), muscu comprise.
     Forme garde le programme, n'ajoute plus de charge (les répétitions peuvent encore monter), signale les exercices à
     adapter selon le terme, et rappelle les signes qui doivent faire arrêter. Toujours l'accord de la sage-femme ou du
     médecin d'abord : il existe des contre-indications.
   - Jamais de déficit de calories pendant la grossesse ; un supplément aux 2e et 3e trimestres ; la prise de poids est
     comparée aux repères de l'IOM selon l'IMC d'avant la grossesse, sans objectif de poids.
   - Après l'accouchement : périnée et marche d'abord, muscu reprise doucement après la consultation postnatale
     (charges d'avant × 0,7 à la première séance, une série de moins), sauts et course pas avant 12 semaines.
     Allaitement : supplément de calories, perte de poids lente seulement. */

export const MAMA_MODES = ['preg', 'post'];
export const PREG_DAYS = 280;   // terme : 40 semaines d'aménorrhée (SA) après le début des dernières règles
/** v0.10.246 · En France, la date prévue d'accouchement est fixée à 41 SA (287 jours) ; ailleurs, le plus souvent à 40. Choisi avec la date ; sans réponse, 40 SA comme avant. */
export const pregDays = (P = cyc().preg) => (P?.term === 287 ? 287 : P?.term === 280 || P?.due ? 280 : getLang() === 'fr' ? 287 : 280);

/* ---------- Données ---------- */
export const mamaOn = () => cycleOn() && MAMA_MODES.includes(cyc().mode);
export const pregOf = () => { const c = cyc(); if (!c.preg || typeof c.preg !== 'object') c.preg = {}; return c.preg; };
export const postOf = () => { const c = cyc(); if (!c.post || typeof c.post !== 'object') c.post = {}; return c.post; };

/** Grossesse au jour k : semaines d'aménorrhée (SA), trimestre, jours restants. null sans terme connu. */
export function pregInfo(k = dk(), any = false) {
  if (!any && (!cycleOn() || cyc().mode !== 'preg')) return null;
  const due = pregOf().due;
  if (!due) return { due: null };
  const start = addDays(due, -pregDays()), days = Math.max(0, daysBetween(start, k));
  const sa = Math.floor(days / 7), d = days % 7;
  // trimestres (ACOG) : 1er jusqu'à 13 SA + 6 j, 2e jusqu'à 27 SA + 6 j, 3e ensuite
  const tri = sa < 14 ? 1 : sa < 28 ? 2 : 3;
  return { due, sa, d, days, tri, left: daysBetween(k, due), over: days > 42 * 7 };
}

/** Après l'accouchement : semaines depuis la naissance et étape de reprise.
    rest : avant 6 semaines, ou tant que la consultation postnatale n'a pas donné le feu vert · rebuild : muscu reprise,
    pas encore d'impacts · run : à partir de 12 semaines, course et sauts possibles si aucun symptôme · done : après 1 an. */
export function postInfo(k = dk(), any = false) {
  if (!any && (!cycleOn() || cyc().mode !== 'post')) return null;
  const P = postOf();
  if (!P.birth) return { birth: null };
  const days = Math.max(0, daysBetween(P.birth, k)), wk = Math.floor(days / 7);
  const ok = !!P.ok && !(P.okAt && k < P.okAt);   // v0.10.231 : le feu vert compte à partir du jour où il est noté
  const stage = days >= 365 ? 'done' : wk < (P.csec ? 8 : 6) || !ok ? 'rest' :   // v0.10.246 : césarienne, 8 semaines au moins (HAS 2022)
    wk < 12 ? 'rebuild' : 'run';
  return { birth: P.birth, days, wk, stage, csec: !!P.csec, breast: nursing(P, k, days), ok };
}

/** v0.10.231 · allaite-t-elle le jour k ? Jusqu'à deux ans ; la réponse « Non » ou la case décochée vaut à partir de ce jour (bfEnd), et le supplément
    après un an, nouveau, à partir de la mise à jour pour une ancienne sauvegarde (bfFrom) : les jours déjà vécus ne sont pas rejugés. */
const nursing = (P, k, days) => days < 730 && (P.bfEnd ? k < P.bfEnd : !!P.breast) && !(days >= 365 && P.bfFrom && k < P.bfFrom);
export function setNursing(on) { const P = postOf(); if (on) { P.breast = true; delete P.bfEnd; } else if (P.breast) { P.breast = false; P.bfEnd = dk(); } }
/** Au démarrage : une ancienne sauvegarde qui allaite depuis plus d'un an date une seule fois le début du nouveau supplément. */
export function mamaBoot() {
  const P = cyc().post;
  if (cyc().mode === 'post' && P?.breast && P.birth && !P.since && !P.bfFrom && daysBetween(P.birth, dk()) >= 365) { P.bfFrom = dk(); save(); }
}
export const POST_STAGES = {
  rest: { name: 'Récupération', body: 'Les premières semaines : repos, marche qui s\'allonge peu à peu, respiration et périnée. La muscu attend le feu vert de la consultation postnatale (vers 6 à 8 semaines).' },
  rebuild: { name: 'Reprise en douceur', body: 'Muscu reprise avec des charges plus légères qui remontent séance après séance. Pas encore de course ni de sauts : le périnée se renforce d\'abord.' },
  run: { name: 'Retour aux impacts', body: 'Course et sauts possibles, progressivement, si tu n\'as ni fuites, ni sensation de pesanteur, ni douleur. Sinon, un ou une kiné spécialisée en périnée t\'aidera.' },
  done: { name: 'Un an après', body: 'Ton corps a fait du chemin. Si tes règles sont revenues, repasse en « Règles naturelles » dans les réglages.' },
};

/* ---------- Séance ---------- */
/** La séance du jour passe-t-elle en version douce d'office ? Après l'accouchement, tant que les impacts ne sont pas repris. */
export function mamaSoft(k = dk()) {
  const I = postInfo(k);
  return !!(I && (!I.birth || I.stage === 'rest' || I.stage === 'rebuild'));   // v0.10.236 : sans la date, on fait comme si c'était récent
}
/** Pendant la grossesse (et avant le feu vert postnatal) : les charges ne montent plus. */
export function mamaHold(k = dk()) {
  const G = pregInfo(k);
  if (G) return true;
  const I = postInfo(k);
  return !!(I && (!I.birth || I.stage === 'rest'));
}
/** v0.10.236 · après une naissance : pas encore tout repris (sans la date, on fait comme si c'était récent), ou encore au repos. */
export const postEarly = (k = dk()) => { const I = postInfo(k); return !!(I && (!I.birth || I.stage !== 'done')); };
export const postRest = (k = dk()) => { const I = postInfo(k); return !!(I && (!I.birth || I.stage === 'rest')); };
/** Première séance après la naissance : on repart à 70 % des charges d'avant (une seule fois). */
export function mamaReset(k = dk()) {
  const I = postInfo(k);
  return !!(I && I.birth && !postOf().reset && I.stage !== 'done');
}

/* v0.9.97 · Récupération (avant 6 semaines, ou tant que le feu vert postnatal n'est pas coché) : pas de séance de muscu
   proposée. L'accueil montre « Repos actif » : une marche qui s'allonge chaque semaine (10 min la 1re, +5 par semaine,
   jusqu'à 30 ; 5 de moins après une césarienne), les exercices du périnée et la respiration. Après 6 semaines, un bouton
   coche le feu vert ; une séance douce reste possible. Repères : HAS 2015 (rééducation du post-partum), ACOG 2020. */
export const restWalk = (I) => Math.max(5, Math.min(30, 10 + 5 * I.wk - (I.csec ? 5 : 0)));
export function mamaRestHero(k = dk()) {
  const I = postInfo(k);
  if (!I?.birth || I.stage !== 'rest') return '';
  const pf = !!cyc().pf?.[k], early = I.wk < (I.csec ? 8 : 6);
  const when = I.wk < 1 ? tr(pl(I.days) ? '{n} jours' : '{n} jour', { n: I.days }) : tr(pl(I.wk) ? '{n} semaines' : '{n} semaine', { n: I.wk });
  return `<div class="card rest-hero" id="hero">
    <span class="sub">${tr('Récupération · {w} après la naissance', { w: when })}</span>
    <span class="hero-title">${tr('Repos actif')}</span>
    <p class="rest-intro">${tr(early ? 'Pas de séance de muscu pour l\'instant : ton corps se répare. Voici ce qui aide dès maintenant.' : 'La muscu reprendra avec le feu vert de la consultation postnatale. En attendant :')}</p>
    <div class="rest-list">
      <div class="rest-row"><span class="rest-ic walk">${ic('steps')}</span><span class="grow"><b>${tr('Marche · {n} min', { n: restWalk(I) })}</b><small>${tr(I.csec ? 'À ton allure, la poussette compte. Un peu plus chaque semaine, la cicatrice d\'abord.' : 'À ton allure, la poussette compte. Un peu plus chaque semaine.')}</small></span></div>
      <button class="rest-row" data-action="mama-pf"><span class="rest-ic pf">${ic(pf ? 'check' : 'heart')}</span><span class="grow"><b>${tr('Périnée')}${pf ? tr(' · fait aujourd\'hui') : ''}</b><small>${tr('3 minutes, trois fois par jour')}</small></span>${ic('chevR', 'chev')}</button>
      <div class="rest-row"><span class="rest-ic br">${ic('waves')}</span><span class="grow"><b>${tr('Respiration')}</b><small>${tr('Une main sur le ventre : inspire en le laissant gonfler, expire en rentrant le nombril et en remontant le périnée. 10 fois.')}</small></span></div>
    </div>
    ${early ? '' : `<button class="primary block" data-action="mama-ok">${tr('J\'ai eu le feu vert : reprendre la muscu')}</button>`}
  </div>`;
}

/* Exercices à adapter. Repères : OMS 2020 (pas d'exercice sur le dos après le 1er trimestre ; sports avec risque de
   chute), recommandation canadienne 2019, et le bon sens du ventre qui grossit (équilibre, abdos en flexion). */
export const MAMA_FLAGS = [
  // v0.10.199 : « rowing inversé » se fait sur le dos (sous une table ou une barre) ; « relevés de genoux » est aussi un abdo en flexion
  { c: 'B', re: /couché|barre au front|écarté haltères|pullover haltère|dead bug|allongé|glute bridge|pont fessier|floor press|rowing inversé/i, preg: 13, swap: true,
    txt: 'Sur le dos : à partir du 2e trimestre, fais-le sur un banc incliné (30 à 45°), assise ou sur le côté. Arrête si la tête tourne.' },
  { c: 'A', re: /crunch|relevés de jambes|relevés de genoux|crunch machine|sit-up|v-up|russian twist|roulette abdominale|ab wheel/i, preg: 14, post: 'rebuild', swap: true,
    txt: 'Abdos en flexion : remplace par du gainage adapté (planche sur les genoux, gainage latéral). Si le ventre forme un dôme, c\'est trop.' },
  // v0.10.219 : ces deux crunchs se font aussi sur le dos : dès 13 SA
  { c: 'C', re: /crunch obliques|^crunch$/i, preg: 13, swap: true,
    txt: 'Abdos en flexion : remplace par du gainage adapté (planche sur les genoux, gainage latéral). Si le ventre forme un dôme, c\'est trop.' },
  { c: 'J', re: /saut|burpee|jump|box|corde à sauter/i, preg: 14, post: 'rebuild', swap: true,
    txt: 'Sauts : prends la version sans saut. Pendant la grossesse l\'équilibre change ; après l\'accouchement, pas d\'impacts avant 12 semaines.' },
  { c: 'p', re: /^leg curl$|leg curl allongé|leg curl couché/i, preg: 14, swap: true,
    txt: 'À plat ventre : prends le leg curl assis.' },
  { c: 'H', re: /soulevé de terre$|squat barre|front squat|militaire barre|good morning barre/i, preg: 0, post: 'rebuild',
    txt: 'Charge lourde : garde 2 ou 3 répétitions en réserve, souffle pendant l\'effort, ne bloque pas ta respiration.' },
  // v0.10.205 : exercices de js/library.ts posés sur le ventre (banc incliné, sol)
  { c: 'P', re: /^$/, preg: 14, swap: true,
    txt: 'À plat ventre : à partir du 2e trimestre, prends une version assise ou debout.' },
  // v0.10.211 : équilibre (HAS 2022 : éviter les activités à risque de chute) et charge posée sur le bas-ventre
  { c: 'E', re: /^$/, preg: 14, swap: true,
    txt: 'Équilibre : prends un appui ou une version à deux jambes.' },
  { c: 'S', re: /^$/, preg: 0, post: 'rebuild', swap: true,
    txt: 'Mouvement explosif : prends plutôt un soulevé de terre léger et contrôlé.' },
  // v0.10.218 : quitter une chaise suspendue à la barre, ou se tenir dans un élastique tendu
  { c: 'F', re: /^$/, preg: 0, post: 'rebuild', swap: true,
    txt: 'Risque de chute : prends un tirage ou un rowing, les pieds au sol.' },
  { c: 'V', re: /^hip thrust (barre|machine)$/i, preg: 14,
    txt: 'Pas de barre ni de ceinture sur le ventre : prends la version sans charge.' },
];
/** Repère actif pour un exercice selon la grossesse ou le post-partum (ou null). */
export function mamaFlag(name, k = dk(), G = pregInfo(k), I = postInfo(k)) {
  const lib = LIB[catalogOf(name)?.name];   // v0.10.205 : repères écrits dans la fiche ; sinon, d'après le nom
  let soft = null;   // un simple conseil laisse la place à un remplacement, s'il y en a un aussi
  for (const f of MAMA_FLAGS) {
    if (lib ? !(lib.f || '').includes(f.c) : !f.re.test(name)) continue;
    // v0.10.236 : terme pas encore donné : prudence du 2e trimestre (rien sur le dos), et après la naissance, celle des premières semaines
    if (G && f.preg != null && (G.sa ?? 14) >= f.preg) { if (f.swap) return f; soft ||= f; continue; }
    if (I && f.post && (!I.birth || I.stage === 'rest' || I.stage === f.post)) { if (f.swap) return f; soft ||= f; }
  }
  return soft;
}
/** Conseil pour un exercice selon la grossesse ou le post-partum (ou ''). */
export const mamaNote = (name, k = dk()) => tr(mamaFlag(name, k)?.txt || '');

/* v0.9.96 · Les exercices à adapter sont remplacés d'office pour la séance (sur le dos, abdos en flexion, sauts,
   à plat ventre) : même muscle, matériel du profil, même mouvement de préférence, sans repère actif.
   Le programme ne change pas : le jour où le repère ne s'applique plus, l'exercice prévu revient.
   Rien d'équivalent : l'exercice reste, avec son conseil. Les charges lourdes gardent seulement leur conseil. */
export function mamaSwap(name, taken, k = dk()) {
  const g = groupOf(name), P = catalogOf(name)?.pattern, ok = equipSet(gearNow());
  if (!g) return null;
  const G = pregInfo(k), I = postInfo(k), known = (n) => !!exerciseSetup(n).w;
  // v0.10.173 : à la portée du profil (niveau, âge), comme pour une zone ménagée
  const { cap, gentle } = capacityOf(profileOf());
  const list = CATALOG[g].filter((c) => autoPick(c, ok) && fits(ok, c[0], c[5]) && !taken.has(norm(c[0])) && norm(c[0]) !== norm(name) && !mamaFlag(c[0], k, G, I)?.swap && lvOf(c) <= cap && !(gentle && JOINT.has(c[0])))
    .sort((a, b) => +(b[6] === P) - +(a[6] === P) || +known(b[0]) - +known(a[0]));
  // v0.10.246 : abdos en flexion → gainage sur les genoux, pas une planche complète (HAS 2019 et 2022 : pas de contraction tenue longtemps)
  const flag = mamaFlag(name, k, G, I)?.c;
  if (flag === 'A' || flag === 'C') { const knee = list.find((c) => /sur les genoux \(secondes/.test(c[0])) || list.find((c) => !timed(c[0])); if (knee) return knee[0]; }
  return list[0]?.[0] || null;
}
const DOME = 'Reste sur les genoux, corps aligné, et respire. Si le ventre forme un dôme, raccourcis ou passe sur le côté.';
export function mamaAdjust(items, k = dk()) {
  const G = pregInfo(k), I = postInfo(k);
  if (!G && !I) return { items, changes: [] };
  const taken = new Set<any>(items.map((x) => norm(x.name))), out = [], changes = [];
  for (const it of items) {
    // enceinte : 25 s au plus par exercice tenu, sans allongement ; la durée d'avant (hs) reste dans le programme
    const held = (x) => (G && timed(x.name) && x.reps > 25 ? { ...x, reps: 25, hs: x.hs ?? x.bk ?? x.reps } : G && timed(x.name) ? { ...x, hs: x.hs ?? x.bk ?? x.reps } : x);
    if (!mamaFlag(it.name, k, G, I)?.swap) { out.push(held(it)); continue; }
    const alt = mamaSwap(it.name, taken, k);
    if (!alt) { out.push(held(it)); continue; }
    taken.add(norm(alt));
    const st = exerciseSetup(alt);
    out.push(held({ ...it, name: alt, w: st.w, reps: st.reps, min: st.min, max: st.max, inc: st.inc, fails: st.fails, bw: !!st.bw, note: /sur les genoux/.test(alt) && timed(alt) ? DOME : cueOf(alt), orig: it.orig || it.name, ...SWAP_RESET, hs: undefined }));
    changes.push({ from: it.name, to: alt });
  }
  return { items: out, changes };
}
/** Note en tête de séance : ce qui a été remplacé pour la grossesse ou le post-partum. */
export function mamaSwapNote(a) {
  if (!a.mamaSw?.length) return '';
  const G = pregInfo(a.date);
  const why = G ? tr(!G.tri ? 'Grossesse' : G.tri === 1 ? '1er trimestre' : G.tri === 2 ? '2ᵉ trimestre' : '3ᵉ trimestre') : tr('Après l\'accouchement');
  return `<p class="soft-note mama-sn">${ic('heart')}<span>${why}${tr(' :')} ${a.mamaSw.map((c) => `${esc(tr(c.from))} → <b>${esc(tr(c.to))}</b>`).join(', ')}. ${tr('L\'exercice prévu reviendra quand il sera de nouveau adapté.')}</span></p>`;
}

/* ---------- Nutrition ----------
   Grossesse : besoins d'avant + supplément par trimestre (IOM 2005/2009 : 0, +340, +452 kcal/j ; l'EFSA donne
   +70, +260, +500). Allaitement : +330 kcal/j les 6 premiers mois, +400 ensuite (IOM : le lait coûte ~500 kcal, une
   partie vient des réserves de la grossesse). Pas de déficit pendant la grossesse ni les 6 premières semaines. */
export const PREG_KCAL = [0, 0, 340, 452];
/** v0.10.231 · mode en cours le jour k : un jour passé garde celui d'alors (déclarer une grossesse, ou la fin du suivi, ne rejuge
    pas les jours d'avant, même suivi coupé). Sans date de début (anciennes sauvegardes) : le mode actuel, comme avant. */
export function mamaModeAt(k = dk()) {
  const c = cyc(), now = cycleOn() && MAMA_MODES.includes(c.mode) ? c.mode : null;
  if (k >= dk()) return now;
  for (const m of ['post', 'preg']) { const P = c[m]; if (P?.since && k >= P.since && (now === m || (P.until && k <= P.until))) return m; }
  return now && !c[now]?.since ? now : null;
}
/** Fin d'un mode : il s'arrête hier. Ancienne sauvegarde sans date de début : le début de la grossesse, ou la naissance. */
export function mamaLeave(m) {
  const P = m === 'preg' ? pregOf() : m === 'post' ? postOf() : null;
  if (!P) return;
  P.since ||= mamaStart(m, P); P.until = addDays(dk(), -1);
}
const mamaStart = (m, P) => (m === 'preg' ? (P.due ? addDays(P.due, -pregDays(P)) : '') : P.birth) || '2000-01-01';
/** Calories du jour imposées par la grossesse ou l'allaitement (null : l'objectif habituel s'applique). */
export function mamaKcal(k = dk()) {
  const mode = mamaModeAt(k);
  if (!mode) return null;
  const G = mode === 'preg' ? pregInfo(k, true) : null, I = mode === 'post' ? postInfo(k, true) : null;
  const w0 = (G ? w0Of() : postOf().w0) || weightStatus().now || S.settings.plan?.[0]?.kg;
  if (!w0) return null;
  const keep = nutritionFor({ ...profileOf(), goal: 'fit' }, w0).kcal;
  if (G) return roundTo(keep + (G.sa != null ? PREG_KCAL[G.tri] : 0), 50);   // sans date du terme : au moins le maintien, jamais de déficit
  if (I && !I.birth) return roundTo(keep, 50);   // v0.10.231 : sans date de naissance, l'entretien, jamais de déficit
  if (I) {
    // v0.10.231 : perte de poids seulement après 8 semaines ET le feu vert postnatal ; le supplément dure tant qu'on allaite (même après un an)
    const lose = GOALS[profileOf().goal]?.dir < 0, ready = I.stage === 'done' || (I.wk >= 8 && I.ok);
    if (I.breast) return roundTo(keep + (I.days < 183 ? 330 : 400) - (ready && lose ? 300 : 0), 50);
    if (I.wk < 6 || (lose && !ready)) return roundTo(keep, 50);
  }
  return null;
}

/* Prise de poids pendant la grossesse : repères IOM 2009 selon l'IMC d'avant la grossesse.
   tot : prise totale conseillée (kg) · wk : prise par semaine aux 2e et 3e trimestres (kg) · 1er trimestre : 0,5 à 2 kg. */
export const PREG_GAIN = [
  { max: 18.5, name: 'IMC sous 18,5', tot: [12.5, 18], wk: [0.44, 0.58] },
  { max: 25, name: 'IMC de 18,5 à 25', tot: [11.5, 16], wk: [0.35, 0.5] },
  { max: 30, name: 'IMC de 25 à 30', tot: [7, 11.5], wk: [0.23, 0.33] },
  { max: Infinity, name: 'IMC de 30 ou plus', tot: [5, 9], wk: [0.17, 0.27] },
];
/** Où en est la prise de poids : { gained, lo, hi, band } au jour k (null si poids ou taille inconnus). */
export function pregGain(k = dk()) {
  const G = pregInfo(k), w0 = w0Of(), h = profileOf().height;
  if (!G || G.sa == null || !w0 || !h) return null;
  const W = weightStatus(), now = W.now;
  if (now == null || W.stale) return null;   // v0.10.231 : pas de verdict tiré d'une pesée de plus de deux semaines
  const bmi = w0 / (h / 100) ** 2, band = PREG_GAIN.find((b) => bmi < b.max);
  const w13 = Math.min(G.days, 13 * 7) / (13 * 7), after = Math.max(0, (G.days - 13 * 7) / 7);
  const lo = 0.5 * w13 + band.wk[0] * after, hi = 2 * w13 + band.wk[1] * after;
  return { gained: round1(now - w0), lo: round1(lo), hi: round1(hi), band, bmi: round1(bmi) };
}

/** Conseils assiette du jour (même forme que cycleFoodTips : t titre, p texte, key aliments repères). */
export function mamaFoodTips(k = dk()) {
  const G = pregInfo(k), I = postInfo(k), out = [];
  if (S.settings.diet === 'vegan' && (G || I?.breast)) out.push({ t: tr('Vitamine B12'), p: tr('Sans aucun produit animal, un complément de vitamine B12 est indispensable, encore plus enceinte ou en allaitant. Vois la dose avec ton médecin ou ta sage-femme.') });
  if (G && G.sa != null) {
    if (G.tri === 1) out.push({ t: tr('Acide folique'), p: tr('Un comprimé de 400 µg par jour, idéalement dès le projet de grossesse et jusqu\'à la fin du 3e mois : il protège contre certaines malformations. Les légumes verts en apportent aussi.') });
    out.push({ t: tr('Ce qu\'on évite'), p: tr('Alcool : zéro. À éviter : lait cru et fromages au lait cru (le comté et les pâtes pressées cuites passent), fromages à croûte fleurie ou persillés, rillettes, pâtés, foie et foie gras (le foie, très riche en vitamine A, s\'évite sous toutes ses formes), poisson cru ou fumé, sushis, coquillages crus, œufs crus, graines germées crues (risque de listériose et de salmonelle). Viande bien cuite, légumes lavés deux fois (toxoplasmose). Pas de régime, et pas de complément sans avis médical.') });
    if (!eats('f')) out.push({ t: tr('Iode, oméga-3, fer'), p: tr('Sans poisson, demande à ta sage-femme ou à ton médecin si un complément d\'iode et d\'oméga-3 (algues) est utile. Sel iodé. Le fer est surveillé par prise de sang ; lentilles, tofu et vitamine C aident.') });
    else out.push({ t: tr('Poisson, iode, fer'), p: tr('Deux portions de poisson par semaine dont un gras (sardine, maquereau, saumon), mais pas d\'espadon, marlin, siki ou requin, et peu de thon (mercure). Sel iodé. Le fer est surveillé par prise de sang ; viande, lentilles et vitamine C aident.'), key: 'o3' });
    out.push({ t: tr('Calories'), p: G.tri === 1 ? tr('Pas besoin de manger plus au 1er trimestre. Nausées : petits repas fréquents, ce qui passe.') : tr('Environ {k} kcal de plus par jour au {t} trimestre : une collation en plus suffit. « Deux fois mieux, pas deux fois plus. » Café : pas plus de 3 tasses par jour.', { k: PREG_KCAL[G.tri], t: tr(G.tri === 2 ? '2e' : '3e') }) });
  } else if (I && I.birth && (I.stage !== 'done' || I.breast)) {
    if (I.breast) out.push({ t: tr('Allaitement'), p: tr('Le lait demande de l\'énergie : environ {k} kcal de plus par jour, déjà comptées dans ton objectif. Bois à ta soif. Le sport ne change ni la quantité ni la qualité du lait.', { k: I.days < 183 ? 330 : 400 }) });
    if (!eats('f')) out.push({ t: tr('Fer et oméga-3'), p: tr('Après l\'accouchement, le fer remonte avec les lentilles, le tofu et la vitamine C. Sans poisson, parle à ton médecin d\'un complément d\'oméga-3 (algues), surtout si tu allaites.'), key: 'fe' });
    else out.push({ t: tr('Fer et poisson'), p: tr('Après l\'accouchement, le fer remonte avec la viande, les lentilles et la vitamine C. Le poisson gras (sardine, maquereau) apporte des oméga-3, utiles aussi pendant l\'allaitement.'), key: 'fe' });
    out.push({ t: tr('Perdre du poids ?'), p: I.wk < 8 ? tr('Pas maintenant : la récupération passe d\'abord. On en reparle après 2 mois.') : !I.ok && I.stage !== 'done' ? tr('Après la consultation postnatale : coche « Feu vert pour reprendre » dans Réglages › Cycle menstruel. D\'ici là, tu manges de quoi garder ton poids.') : I.breast ? tr('Doucement : jusqu\'à environ 0,5 kg par semaine ne gêne pas l\'allaitement. Forme ne propose pas plus.') : tr('C\'est possible, au rythme habituel de Forme, avec beaucoup de protéines.') });
  }
  return out;
}

/* ---------- Signes d'alerte ---------- */
export const PREG_STOP = [
  'Saignements ou perte de liquide par le vagin',
  'Contractions régulières et douloureuses',
  'Essoufflement avant même l\'effort, douleur dans la poitrine',
  'Vertiges, malaise, maux de tête forts ou troubles de la vue',
  'Faiblesse qui fait perdre l\'équilibre',
  'Douleur ou gonflement d\'un mollet',
  'Bébé qui bouge moins que d\'habitude',
];
export const POST_SEE = [
  'Saignements qui augmentent, caillots, fièvre ou cicatrice rouge et douloureuse : appelle la maternité',
  'Fuites d\'urine ou de selles, ou besoin pressant difficile à retenir',
  'Sensation de pesanteur ou de boule dans le vagin',
  'Douleur au bassin, au dos ou à la cicatrice pendant l\'effort',
  'Écart entre les abdominaux qui ne se referme pas, ventre qui forme un dôme à l\'effort',
  'Saignements au-delà de 8 semaines (hors retour des règles)',
  'Tristesse, angoisse ou épuisement qui durent plus de 2 semaines',
];
/** Symptômes graves notés dans le ressenti du jour : arrêter et appeler. */
export const MAMA_DANGER = ['bleed', 'fluid', 'contract', 'vision', 'calf', 'fever'];

/* ---------- Ressenti du jour : symptômes propres à la grossesse et au post-partum ---------- */
export const PREG_SYM = [
  ['nausea', 'Nausées'], ['fatigue', 'Fatigue'], ['back', 'Mal de dos'], ['pelvis', 'Douleur au bassin'], ['legs', 'Jambes lourdes'],
  ['breath', 'Essoufflée'], ['sleep', 'Mal dormi'], ['mood', 'Moral en baisse'],
  ['bleed', 'Saignements'], ['fluid', 'Perte de liquide'], ['contract', 'Contractions'], ['vision', 'Maux de tête forts, vue trouble'], ['calf', 'Mollet gonflé ou douloureux'],
];
export const POST_SYM = [
  ['fatigue', 'Fatigue'], ['sleep', 'Mal dormi'], ['leak', 'Fuites urinaires'], ['heavy', 'Pesanteur'], ['scar', 'Douleur cicatrice'],
  ['back', 'Mal de dos'], ['mood', 'Moral en baisse'], ['bleed', 'Saignements qui augmentent'], ['fever', 'Fièvre'],
];
export const mamaSyms = () => (cyc().mode === 'preg' ? PREG_SYM : POST_SYM);
export function mamaDanger(k = dk()) {
  if (!mamaOn()) return false;
  return (cyLogOf(k)?.sym || []).some((s) => MAMA_DANGER.includes(s));
}
/** v0.10.246 · Un signe d'alerte reste ouvert (3 semaines au plus) tant qu'elle n'a pas dit « J'ai eu un avis » : aucune séance proposée d'ici là. Rend le jour du signe, ou ''. */
export function mamaAlert(k = dk()) {
  if (!mamaOn()) return '';
  const c = cyc(), from = (c.mode === 'preg' ? pregOf() : postOf()).since || '';
  for (let i = 0; i < 21; i++) { const d = addDays(k, -i); if (d < from || (c.advAt && d <= c.advAt)) return ''; if (mamaDanger(d)) return d; }
  return '';
}
/** Garde commune : aucune séance, sortie, circuit ni défi avant un avis médical. Vrai : on s'arrête là. */
export const mamaStop = () => { if (!mamaAlert()) return false; openSigns(); toast(tr('Pas de séance avant un avis médical')); return true; };
/** En tête d'une séance déjà commencée. */
export const mamaAlertBar = () => (mamaAlert() ? `<div class="card cy-ask mama-bar"><b>${tr('Signe d\'alerte noté : arrête-toi et appelle ta maternité (urgence : 15).')}</b><div class="cy-ask-btns"><button class="tinted" data-action="mama-signs">${tr('Voir les signes d\'alerte')}</button><button class="plain" data-action="mama-adv">${tr('J\'ai eu un avis médical')}</button></div></div>` : '');
/** À la place de la séance : arrêter et appeler. */
export function mamaAlertHero(k = dk()) {
  const d = mamaAlert(k); if (!d) return '';
  return `<div class="card rest-hero" id="hero">
    <span class="sub">${tr(d === k ? 'Signe d\'alerte noté aujourd\'hui' : 'Signe d\'alerte noté le {d}', { d: fmtDate(d, { day: 'numeric', month: 'long' }) })}</span>
    <span class="hero-title">${tr('Pas de sport')}</span>
    <p class="rest-intro">${tr('Appelle ta maternité, ta sage-femme ou ton médecin, même si tu te sens mieux. En urgence : 15 ou 112. Forme ne te propose pas de séance d\'ici là.')}</p>
    <button class="primary block" data-action="mama-signs">${tr('Voir les signes d\'alerte')}</button>
    <button class="plain hero-feel" data-action="mama-adv">${tr('J\'ai eu un avis médical : je peux reprendre')}</button>
  </div>`;
}
/** Jour difficile (même rôle que cycleRough) : énergie basse ou 2 gênes physiques. */
export function mamaRough(k = dk()) {
  const L = cyLogOf(k);
  if (!L) return false;
  const sym = L.sym || [];
  return (L.en && L.en <= 2) || sym.filter((s) => ['nausea', 'fatigue', 'back', 'pelvis', 'legs', 'breath', 'sleep', 'scar', 'heavy', 'leak'].includes(s)).length >= 2;
}

/* ---------- Conseil du jour ---------- */
export const PREG_TIPS = {
  1: ['Fatigue et nausées sont fréquentes ce trimestre : une séance plus courte vaut mieux que rien.', 'Tu dois pouvoir parler (mais pas chanter) pendant l\'effort. Charges gardées, pas de record à battre.', 'Exercices du périnée : quelques minutes par jour réduisent les fuites urinaires en fin de grossesse et après.'],
  2: ['Souvent le trimestre le plus confortable pour s\'entraîner. Plus d\'exercices allongée sur le dos : banc incliné, assise ou sur le côté.', 'Bois, aère la salle, évite la chaleur : la température du corps ne doit pas trop monter.', 'Le ventre change l\'équilibre : machines et haltères plutôt que mouvements instables.'],
  3: ['Séances plus courtes, charges un peu plus légères si besoin : le but est de rester active jusqu\'au bout.', 'Gêne au bassin ? Évite les fentes larges et les mouvements sur une jambe.', 'Marche, vélo d\'appartement, natation : excellents jusqu\'à l\'accouchement si tout va bien.'],
};
export function mamaTip(k = dk()) {
  const G = pregInfo(k), I = postInfo(k), day = daysBetween('2024-01-01', k);
  if (G) {
    if (!G.due) return tr('Indique ta date prévue d\'accouchement pour un suivi semaine par semaine.');
    if (G.over) return tr('Bébé est arrivé ? Passe en « Après l\'accouchement » dans les réglages.');
    if (!pregOf().ok) return tr('Avant de t\'entraîner, demande l\'accord de ta sage-femme ou de ton médecin, puis coche-le dans les réglages. Certaines situations le contre-indiquent (voir « Quand arrêter »).');
    const T = PREG_TIPS[G.tri];
    return tr(T[day % T.length]);
  }
  if (I) {
    if (!I.birth) return tr('Indique la date de l\'accouchement pour une reprise étape par étape.');
    if (I.stage === 'rest' && I.wk >= (I.csec ? 8 : 6) && !I.ok) return tr('Après la consultation postnatale et avec le feu vert, coche « Feu vert pour reprendre » dans les réglages.');
    return tr(POST_STAGES[I.stage].body);
  }
  return '';
}

/* ---------- Carte de l'accueil ---------- */
export function mamaRing(pct, label, sub, color) {
  const r = 30, L = 2 * Math.PI * r;
  return `<svg class="cy-ring" viewBox="0 0 76 76" width="76" height="76" aria-hidden="true">
    <circle cx="38" cy="38" r="${r}" class="cy-track"/>
    <circle cx="38" cy="38" r="${r}" stroke="${color}" stroke-dasharray="${(L * Math.min(1, Math.max(0.02, pct))).toFixed(1)} ${L.toFixed(1)}" transform="rotate(-90 38 38)"/>
    <text x="38" y="36" class="cy-n">${label}</text><text x="38" y="49" class="cy-u">${sub}</text></svg>`;
}
export function mamaCard() {
  if (!mamaOn()) return '';
  const today = dk(), G = pregInfo(today), I = postInfo(today), L = cyLogOf(today), pf = cyc().pf?.[today];
  const color = G ? '#a78bfa' : '#f0abfc';
  let ring, sub, head;
  if (G && G.due) {
    ring = mamaRing(G.days / pregDays(), G.sa, tr('SA'), color);
    sub = tr(G.tri === 1 ? '1er trimestre' : G.tri === 2 ? '2e trimestre' : '3e trimestre');
    head = G.over ? tr('Terme dépassé') : G.left <= 0 ? tr('C\'est le terme') : `${tr('{n} SA', { n: G.sa })}${G.d ? ` + ${tr('{n} j', { n: G.d })}` : ''} · ${tr('terme dans {x}', { x: G.left > 13 ? tr('{n} semaines', { n: Math.round(G.left / 7) }) : tr(pl(G.left) ? '{n} jours' : '{n} jour', { n: G.left }) })}`;
  } else if (I && I.birth) {
    ring = mamaRing(Math.min(1, I.wk / 12), I.wk, tr('sem.'), color);
    sub = tr('Après l\'accouchement');
    head = tr(POST_STAGES[I.stage].name);
  } else {
    ring = `<span class="cy-badge">${ic('heart')}</span>`;
    sub = tr(G ? 'Grossesse' : 'Après l\'accouchement');
    head = tr(G ? 'Ta date de terme ?' : 'Date de l\'accouchement ?');
  }
  const danger = !!mamaAlert(today), born = G && G.due && G.sa >= 37;
  return `<div class="card cycle-card mama-card" style="--cy:${color}">
    <div class="cy-top">${ring}
      <span class="grow"><span class="sub">${esc(sub)}</span><b class="cy-head">${esc(head)}</b><span class="cy-tip">${esc(mamaTip(today))}</span></span></div>
    ${danger ? `<button class="cy-alert warn" data-action="mama-signs">${ic('info')}<span class="grow">${tr('Symptôme à signaler : arrête le sport et appelle ta maternité ou ton médecin (urgence : 15)')}</span>${ic('chevR', 'chev')}</button>` : ''}
    ${G && G.due && !pregOf().term && getLang() === 'fr' ? `<div class="cy-ask"><b>${tr('Ton terme est compté à 41 ou 40 semaines ?')}</b><small>${tr('En France, la date prévue est fixée à 41 SA. Forme comptait 40 : une semaine d\'écart avec ton dossier.')}</small><div class="cy-ask-btns"><button class="tinted" data-action="mama-term" data-now="1" data-v="287">${tr('41 SA (France)')}</button><button class="plain" data-action="mama-term" data-now="1" data-v="280">${tr('40 SA')}</button></div></div>` : ''}
    ${born ? `<button class="primary block with-ic mama-born" data-action="mama-born">${ic('heart')}${tr('Bébé est né')}</button>` : ''}
    <div class="cy-acts">
      ${(G && !G.due) || (I && !I.birth) ? `<button class="tinted with-ic" data-action="goto-cycle-settings">${ic('calendar')}${tr('Indiquer la date')}</button>` : `<button class="tinted with-ic ${pf ? 'on' : ''}" data-action="mama-pf" aria-label="${tr('Exercices du périnée')}">${ic(pf ? 'check' : 'heart')}${tr('Périnée')}</button>`}
      <button class="tinted with-ic" data-action="cycle-checkin" aria-label="${tr('Noter mon ressenti du jour')}">${ic(L ? 'check' : 'plus')}${tr('Ressenti')}</button>
      <button class="icon cy-go" data-action="mama-open" aria-label="${tr('Voir le détail')}">${ic('chevR')}</button>
    </div>
  </div>`;
}

/* ---------- Feuilles ---------- */
export const PF_STEPS = [
  ['Repère les bons muscles', 'Ceux qui retiennent l\'urine et les gaz. Fesses, cuisses et ventre restent détendus, tu respires normalement.'],
  ['Contractions longues', 'Serre et remonte vers l\'intérieur 5 à 10 secondes, relâche autant de temps. 10 fois.'],
  ['Contractions rapides', 'Serre fort 1 seconde, relâche. 10 fois.'],
  ['Trois fois par jour', 'Couchée, assise ou debout. Les études montrent un effet après quelques semaines de pratique régulière.'],
];
export function openPelvic() {
  const P = postInfo();
  $('#sheet-title').textContent = tr('Exercices du périnée');
  $('#sheet-body').innerHTML = `<p class="small muted" style="margin:2px 0 10px">${tr('Commencés pendant la grossesse, ils réduisent nettement les fuites urinaires de fin de grossesse (risque divisé par 2,5) et des mois qui suivent (revue Cochrane 2020).')}${P ? tr(' Après l\'accouchement, reprends-les dès que tu peux. Fuites, pesanteur ou gêne : parles-en à ta sage-femme ou à ton médecin, qui peut te prescrire une rééducation du périnée.') : ''}</p>
    ${PF_STEPS.map(([t, p], i) => `<div class="cy-ft"><b>${i + 1}. ${esc(tr(t))}</b><p class="small muted">${esc(tr(p))}</p></div>`).join('')}
    <p class="small muted" style="margin-top:8px">${tr('Douleur, ou tu n\'arrives pas à sentir la contraction : parles-en à ta sage-femme.')}</p>
    <button class="primary block big" data-action="mama-pf-done" style="margin-top:14px">${tr(cyc().pf?.[dk()] ? 'Fait aujourd\'hui ✓' : 'C\'est fait pour aujourd\'hui')}</button>`;
  showSheet();
}
export function openSigns() {
  const G = cyc().mode === 'preg';
  $('#sheet-title').textContent = tr(G ? 'Quand arrêter' : 'Quand consulter');
  $('#sheet-body').innerHTML = `<p class="small muted" style="margin:2px 0 10px">${tr(G ? 'Arrête l\'effort et appelle ta maternité, ta sage-femme ou ton médecin si tu as :' : 'Parles-en à ta sage-femme, ton médecin ou un ou une kiné si tu as :')}</p>
    <ul class="mama-list">${(G ? PREG_STOP : POST_SEE).map((s) => `<li>${esc(tr(s))}</li>`).join('')}</ul>
    <p class="note warn" style="margin-top:12px">${tr('Urgence : 15 (ou 112).')}${G ? '' : tr(' Idées noires : 3114, jour et nuit, gratuit.')}</p>
    ${G ? `<p class="small muted" style="margin-top:10px">${tr('Avant de t\'entraîner, demande l\'accord de ta sage-femme ou de ton médecin : certaines situations le contre-indiquent (poche des eaux rompue, menace d\'accouchement prématuré, saignements persistants, placenta bas après 28 SA, pré-éclampsie, col qui s\'ouvre, retard de croissance du bébé, triplés ou plus, diabète, tension ou thyroïde mal équilibrés, maladie grave du cœur ou des poumons). D\'autres demandent d\'en parler d\'abord : fausses couches à répétition, accouchement prématuré passé, hypertension de grossesse, anémie, jumeaux après 28 SA, trouble alimentaire.')}</p>` : ''}
    <button class="plain block" data-action="sheet-close" style="margin-top:8px">${tr('Fermer')}</button>`;
  showSheet();
}
export function openMama() {
  const G = pregInfo(), I = postInfo(), gain = pregGain();
  const stages = I ? Object.entries<any>(POST_STAGES).filter(([k]) => k !== 'done').map(([k, s]) => `<div class="mama-stage ${I.stage === k ? 'on' : ''}"><b>${esc(tr(s.name))}</b><small>${tr(k === 'rest' ? (I.csec ? '0 à 8 semaines, jusqu\'au feu vert' : '0 à 6 semaines, jusqu\'au feu vert') : k === 'rebuild' ? (I.csec ? '8 à 12 semaines' : '6 à 12 semaines') : 'à partir de 12 semaines')}</small></div>`).join('') : '';
  $('#sheet-title').textContent = tr(G ? 'Ma grossesse' : 'Après l\'accouchement');
  $('#sheet-body').innerHTML = `
    ${G && G.due ? `<div class="cy-stats"><div><b>${G.sa}<small> ${tr('SA')}</small></b><span>${G.d ? `+ ${tr('{n} j', { n: G.d })}` : tr('pile')}</span></div><div><b>${G.tri}<small>${getLang() === 'en' ? ['st', 'nd', 'rd'][G.tri - 1] : G.tri === 1 ? 'er' : 'e'}</small></b><span>${tr('trimestre')}</span></div><div><b>${fmtDate(G.due, { day: 'numeric', month: 'short' })}</b><span>${tr('terme prévu')}</span></div></div>` : ''}
    ${I && I.birth ? `<div class="mama-stages">${stages}</div>` : ''}
    ${gain ? `<div class="cy-ft"><b>${tr('Prise de poids : {g}', { g: `${gain.gained >= 0 ? '+' : ''}${bwN(gain.gained)} ${BU()}` })}</b><p class="small muted">${tr('Repère à ce terme ({b} avant la grossesse) : {lo} à {hi} {u}, {t0} à {t1} {u} au total (IOM). Un écart se discute avec ta sage-femme : Forme ne fixe pas d\'objectif de poids pendant la grossesse.', { b: esc(tr(gain.band.name)), lo: bwN(gain.lo), hi: bwN(gain.hi), t0: bwN(gain.band.tot[0]), t1: bwN(gain.band.tot[1]), u: BU() })}</p></div>` : G && G.due ? `<p class="small muted">${tr('Pèse-toi de temps en temps et indique ta taille dans Profil : Forme comparera ta prise de poids aux repères.')}</p>` : ''}
    <div class="cy-ft"><b>${tr('Ta séance')}</b><p class="small muted">${tr(G ? 'Ton programme continue : charges gardées (les répétitions peuvent encore monter), un conseil sur les exercices à adapter selon le terme. Tu dois pouvoir parler (mais pas chanter) pendant l\'effort. Repère : au moins 150 minutes d\'activité modérée par semaine, sur au moins 3 jours, muscu comprise.' : I && I.stage === 'rest' ? 'Marche, respiration et périnée. Si tu fais une séance, elle sera en version douce, charges gardées.' : 'Version douce (une série de moins) jusqu\'à 12 semaines. À ta première séance, les charges repartent à 70 % de celles d\'avant puis remontent normalement.')}</p></div>
    <div class="grid2" style="margin-top:12px"><button class="tinted" data-action="mama-pf">${tr('Périnée')}</button><button class="tinted" data-action="mama-signs">${tr(G ? 'Quand arrêter' : 'Quand consulter')}</button></div>
    <div class="grid2" style="margin-top:8px"><button class="tinted" data-action="mama-learn">${tr('Comprendre')}</button><button class="tinted" data-action="goto-cycle-settings">${tr('Réglages')}</button></div>
    ${G ? `<div class="cy-life"><span>${tr('La situation a changé ?')}</span><div class="grid2"><button class="tinted" data-action="mama-born">${tr('Bébé est né')}</button><button class="tinted" data-action="mama-stop">${tr('Ma grossesse s\'est arrêtée')}</button></div></div>` : ''}`;
  showSheet();
}

export const MAMA_LEARN = [
  ['Bouger enceinte : recommandé', 'Sans complication, l\'activité physique pendant la grossesse est recommandée : au moins 150 minutes d\'effort modéré par semaine, réparties sur au moins 3 jours. Dans les essais, elle réduit d\'environ 40 % le risque de diabète gestationnel, d\'hypertension et de pré-éclampsie, et aussi la dépression pendant la grossesse et la prise de poids excessive, sans lien avec fausse couche ou prématurité. On peut commencer même sans avoir été sportive avant, en douceur.'],
  ['Et la muscu ?', 'Elle fait partie des recommandations. Garde des charges que tu maîtrises, 2 ou 3 répétitions en réserve, et souffle pendant l\'effort sans bloquer ta respiration. Pas de record à battre : Forme n\'augmente plus les charges. Si tu soulevais lourd avant, continuer à un niveau proche est possible avec l\'accord de ta sage-femme.'],
  ['Sur le dos', 'Quand tu es allongée sur le dos, le poids du bébé peut comprimer une grosse veine et faire baisser la tension (tête qui tourne, malaise). L\'OMS conseille de ne plus faire d\'exercices sur le dos après le 1er trimestre : banc incliné, assise ou sur le côté.'],
  ['À éviter', 'Sports de contact ou avec risque de chute (combat, ski, équitation, sports collectifs), plongée sous-marine, chaleur forte (yoga ou pilates chauds, salle étouffante : bois et aère), effort intense en altitude sans être habituée. Les abdos en flexion (crunch) deviennent peu utiles quand le ventre s\'arrondit : le gainage adapté les remplace.'],
  ['Le périnée', 'Les exercices du périnée pendant la grossesse réduisent nettement les fuites urinaires de fin de grossesse et après (revue Cochrane 2020). Quelques minutes par jour suffisent.'],
  ['Manger pour deux ?', 'Non : rien de plus au 1er trimestre, environ 340 kcal de plus au 2e et 450 au 3e. Acide folique jusqu\'à la fin du 3e mois, zéro alcool, pas de régime pendant la grossesse. La prise de poids conseillée dépend de l\'IMC d\'avant : 11,5 à 16 kg pour un IMC entre 18,5 et 25.'],
  ['Après l\'accouchement', 'Marche, respiration et périnée dès que tu te sens prête. Repères : squats, fentes et ponts légers vers 2 à 4 semaines, vélo d\'appartement vers 4 à 6 semaines, puis la consultation postnatale (vers 6 à 8 semaines) fait le point. Après une césarienne, la reprise se décide avec ta sage-femme ou ton médecin. Course et sauts pas avant 12 semaines (idéalement 3 à 6 mois), seulement sans fuites, pesanteur ni douleur, en commençant par 1 à 2 minutes de course facile.'],
  ['Écart des abdos (diastasis)', 'L\'écart entre les grands droits est normal en fin de grossesse et se referme en partie dans les mois qui suivent. Exercices progressifs de gainage et respiration ; un ou une kiné fait le point si l\'écart reste large ou si le ventre forme un dôme à l\'effort.'],
  ['Allaitement et sport', 'Le sport ne réduit ni la quantité ni la qualité du lait et ne gêne pas la croissance du bébé. Allaiter ou tirer son lait avant la séance est plus confortable. Une perte de poids lente (jusqu\'à environ 0,5 kg par semaine) ne gêne pas l\'allaitement.'],
  ['Le moral', 'Le baby blues des premiers jours passe en une à deux semaines. Une tristesse, une angoisse, une culpabilité ou un épuisement qui durent plus longtemps peuvent être une dépression post-partum : elle touche environ une mère sur cinq et se soigne. Parles-en à ta sage-femme ou ton médecin. Idées noires : 3114.'],
];
export const MAMA_SOURCES = [
  'ACOG Committee Opinion 804, 2020 : activité physique pendant la grossesse et le post-partum',
  'Mottola et al. 2019, Br J Sports Med : recommandation canadienne sur l\'activité physique pendant la grossesse (et contre-indications)',
  'Davenport et al. 2018, Br J Sports Med : activité physique et diabète gestationnel, hypertension, pré-éclampsie, dépression',
  'Ravanelli et al. 2019, Br J Sports Med : chaleur et exercice pendant la grossesse',
  'OMS 2020 : lignes directrices sur l\'activité physique (femmes enceintes et en post-partum)',
  'Woodley et al. 2020, Cochrane : exercices du périnée et incontinence pendant et après la grossesse',
  'Institute of Medicine 2009 : prise de poids pendant la grossesse (repères selon l\'IMC)',
  'Institute of Medicine 2005 et EFSA 2013 : besoins en énergie pendant la grossesse et l\'allaitement',
  'Santé publique France, 1000 premiers jours : alimentation pendant la grossesse (acide folique, alcool, listériose, toxoplasmose)',
  'Anses : poissons à éviter ou limiter pendant la grossesse (mercure)',
  'Goom, Donnelly, Brockwell 2019 : recommandations pour le retour à la course après l\'accouchement',
  'HAS : sortie de maternité et post-partum ; Santé publique France : baby blues et dépression post-partum',
  'UK Chief Medical Officers 2019 : activité physique pendant la grossesse et après l\'accouchement',
  'Lovelady et al. 2000, N Engl J Med : perte de poids et allaitement',
];
export function openMamaLearn() {
  $('#sheet-title').textContent = tr(cyc().mode === 'preg' ? 'Grossesse et sport' : 'Après l\'accouchement');
  $('#sheet-body').innerHTML = `<p class="small muted" style="margin:2px 0 8px">${tr('Ce que disent les recommandations officielles. Forme ne remplace pas ta sage-femme ni ton médecin.')}</p>
    ${MAMA_LEARN.map(([t, p]) => `<details class="cy-learn"><summary>${esc(tr(t))}${ic('chevR', 'chev')}</summary><p>${esc(tr(p))}</p></details>`).join('')}
    <details class="cy-learn"><summary>${tr('Sources')}${ic('chevR', 'chev')}</summary><ul class="cy-src">${MAMA_SOURCES.map((s) => `<li>${esc(tr(s))}</li>`).join('')}</ul></details>
    <button class="plain block" data-action="sheet-close" style="margin-top:8px">${tr('Fermer')}</button>`;
  showSheet();
}

/* ---------- Réglages (dans le groupe Cycle menstruel) ---------- */
/** v0.10.231 · poids d'avant la grossesse, dans l'unité du poids du corps. */
const w0Field = (P) => `<label class="field"><span>${tr('Poids avant ({u})', { u: BU() })}</span><input type="number" inputmode="decimal" step="0.1" min="${Math.round(bwv(30))}" max="${Math.round(bwv(250))}" data-mama="w0" value="${esc((P === pregOf() ? w0Of() : P.w0) ? bwv(P === pregOf() ? w0Of() : P.w0) : '')}"></label>`;
/** Poids d'avant tapé (unité affichée) : en kilos, ou null s'il ne peut pas être juste. */
const w0Read = (v) => { const n = num(v), x = n == null ? null : bwk(n); return x >= 30 && x <= 250 ? x : null; };
/** Le poids d'avant qui compte. Avant la v0.10.231, le poids du jour était pris d'office, même au 6e mois : s'il est égal à une pesée
    d'après 14 SA (et pas tapé, w0a : false), on cherche mieux dans les pesées ; rien trouvé = inconnu, et on le demande. */
export function w0Of() {
  const P = pregOf();
  if (!P.w0 || P.w0a !== undefined || !P.due) return P.w0 || null;
  const late = addDays(P.due, 14 * 7 - pregDays(P)), same = S.weights.filter((w) => Math.abs(w.kg - P.w0) < 0.06 || Math.abs((avg7(w.date) ?? 0) - P.w0) < 0.06);   // une pesée, ou la moyenne sur 7 jours
  return same.length && same.every((w) => w.date >= late) ? w0Guess(P.due) : P.w0;
}
export function mamaSettingsHTML() {
  const c = cyc();
  if (c.mode === 'preg') {
    const P = pregOf();
    return `<div class="grid2" style="margin-top:10px">
      <label class="field"><span>${tr('Terme prévu')}</span><input type="date" data-mama="due" min="${dk()}" max="${addDays(dk(), 287)}" value="${esc(P.due || '')}"></label>
      ${w0Field(P)}</div>
      ${termPick(pregDays(P), true)}
      <label class="switch-row" style="margin-top:10px"><span><b>${tr('Accord pour m\'entraîner')}</b><small>${tr('donné par ta sage-femme ou ton médecin')}</small></span><input type="checkbox" class="switch" data-mama="ok" ${P.ok ? 'checked' : ''}></label>
      <p class="small muted" style="margin-top:6px">${tr('Le terme figure sur ton compte rendu d\'échographie. Le poids d\'avant la grossesse sert aux calories et aux repères de prise de poids.')}</p>`;
  }
  if (c.mode === 'post') {
    const P = postOf();
    return `<div class="grid2" style="margin-top:10px">
      <label class="field"><span>${tr('Accouchement le')}</span><input type="date" data-mama="birth" max="${dk()}" min="${addDays(dk(), -730)}" value="${esc(P.birth || '')}"></label>
      ${w0Field(P)}</div>
      <label class="switch-row"><span><b>${tr('Césarienne')}</b><small>${tr('la cicatrice demande un peu plus de temps')}</small></span><input type="checkbox" class="switch" data-mama="csec" ${P.csec ? 'checked' : ''}></label>
      <label class="switch-row"><span><b>${tr('J\'allaite')}</b><small>${tr('calories en plus, perte de poids lente seulement')}</small></span><input type="checkbox" class="switch" data-mama="breast" ${P.breast ? 'checked' : ''}></label>
      <label class="switch-row"><span><b>${tr('Feu vert pour reprendre')}</b><small>${tr('donné à la consultation postnatale')}</small></span><input type="checkbox" class="switch" data-mama="ok" ${P.ok ? 'checked' : ''}></label>`;
  }
  return '';
}
/** Changement d'un réglage grossesse / post-partum (data-mama). */
export function mamaChange(el) {
  const k = el.dataset.mama, P = cyc().mode === 'preg' ? pregOf() : postOf();
  if (k === 'breast') setNursing(el.checked);
  else if (el.type === 'checkbox') { P[k] = el.checked; if (k === 'ok' && el.checked) P.okAt ||= dk(); }
  else if (k === 'w0') { const v = w0Read(el.value); if (v) { P.w0 = v; P.w0a = false; } else { delete P.w0; delete P.w0a; } }
  else if (el.value) { if (k === 'due' || k === 'birth') mamaSetDate(P, k, el.value); else P[k] = el.value; }
  else delete P[k];
  save(); render();
}
/** v0.10.231 · poids d'avant la grossesse retrouvé dans les pesées : la plus proche du début (6 mois avant, jusqu'à 14 SA).
    Plus tard dans la grossesse, le poids du jour n'est plus celui d'avant : mieux vaut le demander que se tromper. */
export function w0Guess(due) {
  const start = addDays(due, -pregDays()), far = (w) => Math.abs(daysBetween(start, w.date));
  return S.weights.filter((w) => w.kg && w.date >= addDays(start, -180) && w.date < addDays(start, 14 * 7)).sort((a, b) => far(a) - far(b))[0]?.kg ?? null;
}
/** Passage en mode grossesse ou post-partum. Grossesse sans terme connu : le poids actuel sert en attendant (w0a : deviné, pas tapé). */
export function mamaEnter(mode) {
  const now = weightStatus().now, P = mode === 'preg' ? pregOf() : mode === 'post' ? postOf() : null;
  if (!P) return;
  if (mode === 'preg' && !P.w0) { if (P.due) w0Refresh(P); else if (now) { P.w0 = round1(now); P.w0a = true; } }
  if (mode === 'post' && !P.w0 && w0Of()) P.w0 = w0Of();
  // date de début du mode : les jours d'avant gardent leur objectif ; quitter puis reprendre la même grossesse garde la date
  if (!P.since || (P.until && P.until < addDays(dk(), -1) && !(mode === 'preg' ? P.due : P.birth))) P.since = dk();
  delete P.until;
}
/** Le terme est connu (ou corrigé) : le poids d'avant deviné est recalculé ; celui qu'elle a tapé reste. */
function w0Refresh(P) {
  if (P.w0 && !P.w0a) return;
  const g = w0Guess(P.due);
  if (g) { P.w0 = round1(g); P.w0a = true; } else { delete P.w0; delete P.w0a; }
}

/** Passer en grossesse ou en post-partum depuis l'accueil ou la fiche « Mon cycle », puis demander la date. */
/** v0.10.113 · nouvelle grossesse ou nouveau bébé : rien de la précédente ne reste (terme dépassé, feu vert, césarienne,
    1re séance à 70 % déjà faite, poids d'avant). v0.10.158 : aussi depuis Réglages › Cycle (avant, seul l'accueil le faisait). */
export function mamaFresh(mode, born = false) {
  const c = cyc();
  const was = c.on && MAMA_MODES.includes(c.mode) ? c.mode : null;
  if (c.mode === mode) { if (was) { const P = was === 'preg' ? pregOf() : postOf(); P.since ||= mamaStart(was, P); } return; }
  if (was) mamaLeave(was);   // v0.10.231
  if (was) c.advAt = dk();   // les signes de la grossesse ne suivent pas après la naissance
  if (mode === 'preg' && (c.preg?.stop || (c.preg?.due && c.preg.due < dk()))) c.preg = {};   // v0.10.246 : une grossesse arrêtée ne laisse ni terme ni accord à la suivante
  if (mode === 'post' && c.post?.birth && (born || daysBetween(c.post.birth, dk()) > 280)) c.post = {};
}
/** v0.10.158 · terme ou date de naissance : une date d'une autre grossesse (plus de 280 jours d'écart) repart de zéro, comme un nouveau bébé. */
export function mamaSetDate(P, k, v) {
  if (P[k] && /^\d{4}-\d{2}-\d{2}$/.test(String(P[k])) && /^\d{4}-\d{2}-\d{2}$/.test(v) && Math.abs(daysBetween(P[k], v)) > 280) for (const x of Object.keys(P)) if (x !== 'since' && x !== 'until') delete P[x];
  P[k] = v;
  if (k === 'due') w0Refresh(P);
}
export function mamaSwitch(mode, { born = false } = {}) {
  const c = cyc();
  mamaFresh(mode, born);
  c.on = true; c.asked = true; c.mode = mode;
  mamaEnter(mode);
  if (mode === 'post' && born) postOf().birth = dk();
  save(); render();
  openMamaDate();
}
const termPick = (v, now = false) => `<div class="section-label">${tr('Terme compté à')}</div><div class="seg mini portion-mode" role="group" aria-label="${tr('Terme compté à')}">${[[287, '41 SA (France)'], [280, '40 SA']].map(([d, t]) => `<button class="${v === d ? 'on' : ''}" data-action="mama-term" ${now ? 'data-now="1"' : ''} data-v="${d}">${tr(String(t))}</button>`).join('')}</div>`;
export function openMamaDate() {
  const G = cyc().mode === 'preg', P = G ? pregOf() : postOf();
  // v0.10.246 : sans date d'échographie encore, celle que donnent les dernières règles notées
  const lastP = (cyc().periods || []).map((p) => p.s).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)).sort().pop(), sug = G && !P.due && lastP && daysBetween(lastP, dk()) < 280 ? addDays(lastP, pregDays()) : '';
  UI.mamaBreast = !!postOf().breast; UI.mamaCsec = !!postOf().csec; UI.mamaTerm = pregDays();
  $('#sheet-title').textContent = tr(G ? 'Ta grossesse' : 'Bienvenue au bébé');
  $('#sheet-body').innerHTML = `<p class="small muted" style="margin:2px 0 12px">${tr(G ? 'Forme adapte tes séances semaine par semaine, tes calories et ton assiette.' : 'Forme passe en reprise progressive : périnée d\'abord, puis la muscu en douceur.')} ${healthWhere()}</p>
    <label class="field"><span>${tr(G ? 'Date prévue de l\'accouchement (sur l\'échographie)' : 'Date de l\'accouchement')}</span><input type="date" id="mama-date" ${G ? `min="${dk()}" max="${addDays(dk(), 287)}"` : `max="${dk()}" min="${addDays(dk(), -730)}"`} value="${esc((G ? P.due || sug : P.birth) || '')}"></label>
    ${sug ? `<p class="small muted" style="margin-top:6px">${tr('D\'après tes règles du {d}. À corriger après l\'échographie.', { d: fmtDate(lastP, { day: 'numeric', month: 'long' }) })}</p>` : ''}
    ${G ? termPick(UI.mamaTerm) : ''}
    ${G ? `<label class="field" style="margin-top:12px"><span>${tr('Ton poids avant la grossesse ({u}), si tu le connais', { u: BU() })}</span><input type="number" inputmode="decimal" step="0.1" min="${Math.round(bwv(30))}" max="${Math.round(bwv(250))}" id="mama-w0" value="${esc(P.w0 && !P.w0a && w0Of() ? bwv(w0Of()) : '')}"></label>` : `<div class="section-label">${tr('L\'accouchement')}</div><div class="seg mini portion-mode" role="group" aria-label="${tr('L\'accouchement')}"><button class="${UI.mamaCsec ? '' : 'on'}" data-action="mama-csec" data-v="0">${tr('Voie basse')}</button><button class="${UI.mamaCsec ? 'on' : ''}" data-action="mama-csec" data-v="1">${tr('Césarienne')}</button></div>
    <div class="section-label">${tr('Tu allaites ?')}</div><div class="seg mini portion-mode" role="group" aria-label="${tr('Allaitement')}"><button class="${UI.mamaBreast ? 'on' : ''}" data-action="mama-breast" data-v="1">${tr('Oui')}</button><button class="${UI.mamaBreast ? '' : 'on'}" data-action="mama-breast" data-v="0">${tr('Non')}</button></div>`}
    <p class="small muted" style="margin-top:10px">${tr(G ? 'Avant de t\'entraîner, demande l\'accord de ta sage-femme ou de ton médecin.' : 'La muscu reprend avec le feu vert de la consultation postnatale : tu le cocheras sur l\'accueil.')}</p>
    <button class="primary block big" data-action="mama-date-save" style="margin-top:14px">${tr('Enregistrer')}</button>`;
  showSheet();
}

export const ACTIONS_MAMA = {
  'mama-switch': (el) => mamaSwitch(el.dataset.v),
  'mama-born': () => mamaSwitch('post', { born: true }),
  // v0.10.246 : le suivi des règles repart de zéro, sans alerte ni question
  'mama-stop': () => openChoices(tr('Ma grossesse s\'est arrêtée'), [{ action: 'mama-stop-ok', html: `<b>${tr('Revenir au suivi des règles')}</b><span class="small muted">${tr('Forme ne parle plus de grossesse. Prends le temps qu\'il te faut, et vois ta sage-femme ou ton médecin avant de reprendre le sport.')}</span>` }]),
  'mama-stop-ok': () => { mamaLeave('preg'); pregOf().stop = true; cyc().mode = 'natural'; save(); closeSheet(); render(); toast(tr('C\'est noté. Prends soin de toi')); },
  'mama-breast': (el) => { UI.mamaBreast = el.dataset.v === '1'; document.querySelectorAll<HTMLInputElement>('[data-action="mama-breast"]').forEach((b) => b.classList.toggle('on', b === el)); buzz(6); },
  'mama-csec': (el) => { UI.mamaCsec = el.dataset.v === '1'; document.querySelectorAll<HTMLInputElement>('[data-action="mama-csec"]').forEach((b) => b.classList.toggle('on', b === el)); buzz(6); },
  // v0.10.246 : terme à 41 SA (France) ou 40 SA (ailleurs)
  'mama-term': (el) => { const v = +el.dataset.v === 287 ? 287 : 280; if (el.dataset.now) { pregOf().term = v; save(); render(); toast(tr('Semaines recalculées')); return; } UI.mamaTerm = v; document.querySelectorAll<HTMLInputElement>('[data-action="mama-term"]').forEach((b) => b.classList.toggle('on', b === el)); buzz(6); },
  'mama-date-save': () => {
    const G = cyc().mode === 'preg', v = $('#mama-date')?.value;
    if (G) pregOf().term = UI.mamaTerm; else postOf().csec = !!UI.mamaCsec;
    if (/^\d{4}-\d{2}-\d{2}$/.test(v || '')) mamaSetDate(G ? pregOf() : postOf(), G ? 'due' : 'birth', v);
    if (G) { const w = w0Read($('#mama-w0')?.value); if (w) { pregOf().w0 = w; pregOf().w0a = false; } }
    if (!G) setNursing(!!UI.mamaBreast);
    save(); closeSheet(); render(); buzz(10);
    toast(tr(G ? 'Mode grossesse activé' : 'Mode après l\'accouchement activé'));
  },
  // v0.10.231 · après un an, la case « J'allaite » oubliée ajouterait 400 kcal par jour : on demande, tous les 3 mois
  'mama-bf': () => openChoices(tr('Tu allaites toujours ?'), [
    { action: 'mama-bf-set', data: { v: 1 }, html: `<b>${tr('Oui')}</b><span class="small muted">${tr('le supplément reste')}</span>` },
    { action: 'mama-bf-set', data: { v: 0 }, html: `<b>${tr('Non')}</b><span class="small muted">${tr('ton objectif habituel reprend')}</span>` }]),
  'mama-bf-set': (el) => { const P = postOf(); if (el.dataset.v === '1') P.bfAsk = dk(); else setNursing(false); save(); closeSheet(); render(); buzz(8); toast(tr('C\'est noté : {k} kcal par jour', { k: nf(kcalGoalOf(dk())) })); },
  'mama-open': () => openMama(),
  'mama-learn': () => openMamaLearn(),
  'mama-signs': () => openSigns(),
  'mama-adv': () => { cyc().advAt = dk(); save(); buzz(10); render(); toast(tr('Noté. Reprends en douceur, et arrête au moindre doute'), () => { delete cyc().advAt; save(); render(); }); },
  'mama-pf': () => openPelvic(),
  'mama-ok': () => { postOf().ok = true; postOf().okAt ||= dk(); save(); buzz(10); render(); toast(tr('Feu vert noté : la muscu reprend en douceur')); },
  'mama-pf-done': () => {
    const c = cyc(), k = dk();
    if (!c.pf || typeof c.pf !== 'object') c.pf = {};
    if (c.pf[k]) delete c.pf[k]; else c.pf[k] = true;
    save(); buzz(10); closeSheet(); render();
    if (c.pf[k]) toast(tr('Périnée : c\'est noté pour aujourd\'hui'));
  },
};

/** Carte poids de l'accueil pendant la grossesse : la prise de poids et son repère, sans objectif. */
export function mamaWeightCard() {
  const W = weightStatus(), g = pregGain();
  return `<button class="card weight-card" data-action="goto" data-tab="progress" data-p="body" aria-label="${tr('Poids : voir ma courbe')}">
    <div class="row between nowrap"><div><div class="sub">${tr('Poids')}</div><div class="metric">${W.now != null ? bwN(W.now) : '–'}<small>${BU()}</small></div></div>
      <div style="text-align:right"><div class="sub">${tr('Depuis le début')}</div><div class="metric dim">${g ? `${g.gained >= 0 ? '+' : ''}${bwN(g.gained)}` : '–'}<small>${BU()}</small></div></div></div>
    <p class="small muted" style="margin-top:8px">${g ? tr('Repère à ce terme : {lo} à {hi} {u} (IOM, {b}). Pas d\'objectif de poids pendant la grossesse.', { lo: bwN(g.lo), hi: bwN(g.hi), u: BU(), b: esc(tr(g.band.name)) }) : W.stale && w0Of() && profileOf().height ? tr('Dernière pesée il y a {n} jours : pèse-toi pour comparer au repère. Pas d\'objectif de poids pendant la grossesse.', { n: W.stale }) : tr('Indique ton poids d\'avant la grossesse (Profil › Réglages › Cycle) et ta taille (Profil › Mon plan) pour suivre ta prise de poids.')}</p>
  </button>`;
}
/** v0.10.246 · Enceinte, et après la naissance tant que la perte de poids n'est pas d'actualité (2 mois et feu vert) : aucun objectif ni écart affiché. */
export function mamaNoGoal(k = dk()) { const I = postInfo(k); return !!pregInfo(k) || !!(I && (!I.birth || !(I.stage === 'done' || (I.wk >= 8 && I.ok)))); }
/** Carte poids après la naissance : le poids, et rien à viser. */
export function postWeightCard() {
  const W = weightStatus(), w0 = postOf().w0, d = W.now != null && w0 ? W.now - w0 : null;
  return `<button class="card weight-card" data-action="goto" data-tab="progress" data-p="body" aria-label="${tr('Poids : voir ma courbe')}">
    <div class="sub">${tr('Poids')}</div><div class="metric">${W.now != null ? bwN(W.now) : '–'}<small>${BU()}</small></div>
    <p class="small muted" style="margin-top:8px">${d != null ? `${tr('{g} par rapport à avant la grossesse.', { g: `${d >= 0 ? '+' : ''}${bwN(round1(d))} ${BU()}` })} ` : ''}${tr('Rien à viser pour l\'instant : la récupération d\'abord.')}</p>
  </button>`;
}
/** Note sous la courbe de poids (Progrès › Corps). */
export function mamaGainNote() {
  const g = pregGain();
  if (!pregInfo()?.due) return '';
  return `<p class="note info cy-water">${ic('heart')}<span>${g ? tr('Grossesse : {g} depuis le début, repère à ce terme {lo} à {hi} {u}. La ligne d\'objectif ne s\'applique pas pendant la grossesse.', { g: `${g.gained >= 0 ? '+' : ''}${bwN(g.gained)} ${BU()}`, lo: bwN(g.lo), hi: bwN(g.hi), u: BU() }) : w0Of() && profileOf().height ? tr('Grossesse : la ligne d\'objectif ne s\'applique pas. Pèse-toi pour voir ta prise de poids.') : tr('Grossesse : la ligne d\'objectif ne s\'applique pas. Indique ta taille (Profil › Mon plan) et ton poids d\'avant (Profil › Réglages › Cycle) pour voir ta prise de poids.')}</span></p>`;
}
