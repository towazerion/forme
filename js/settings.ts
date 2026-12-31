import { plusDot, plusName, plusState, plusTag, plusLine, plusRowHTML } from './plusui.ts';
import { plusOn } from './plus.ts';
import { spendRow, spendVs } from './spend.ts';
import { daysSum, myDays } from './day.ts';
import { render } from './render.ts';
import { newsNew } from './news.ts';
import { FICHES_N } from './content.ts';
import { SUBS, VIEWS } from './consts.ts';
import { avatar } from './amis.ts';
import { restT, CARDIO, editCardioView, tplDuration } from './cardio.ts';
import { cloudOn, cloudState, cloudUser } from './cloud.ts';
import { aimable } from './aim.ts';
import { APP_VERSION, BU, $, bwv, beforeAt, bwN, dk, equipPickHTML, esc, fmtDate, heightT, kg, S, U, UI, z2, PLACES, placeOf, haveOf, haveChips, save, glue, round1, weightStatus } from './core.ts';
import { csvPick } from './importcsv.ts';
import { AVOID, DIETS } from './home.ts';
import { cycleSettingsHTML, cycleSummary, cycleOn } from './cycle.ts';
import { accountHTML, accountSummary, agoTxt, othersHTML, shareOn } from './friends.ts';
import { fxOn } from './fx.ts';
import { LANGS, getLang, nf, pl, tr } from './i18n.ts';
import { levelRow } from './level.ts';
import { PZ_PHASES, periodAt, periodDone } from './period.ts';
import { mamaRestHero, mamaAlert, mamaKcal, postInfo, pregInfo, mamaNoGoal } from './mama.ts';
import { DAILY, GOALS, LEVELS, advisedNutrition, kcalWhy, levelUpState, profileOf, recompChoiceHTML, noteOf } from './plan.ts';
import { heroHTML, monthYear, myPublicCard } from './profile.ts';
import { TECHS, TECH_PLUS, streak, uniOf } from './session.ts';
import { appUrl } from './social.ts';
import { BADGES, badgeDone, badgesCard } from './stats.ts';
import { hasSecret } from './sync.ts';
import { thumb3d } from './demo3d.ts';
import { skinName } from './theme.ts';
import { ic, openChoices, rowLine, showSheet, themeTxt, toast } from './ui.ts';
import { NOTE_LEN } from './errors.ts';

/* Stedy · settings.ts : Réglages.
   Module ES : il importe ce qu'il utilise des autres fichiers de js/ (point d'entrée : js/app.ts). */

/* ---------- Réglages (seul endroit où l'on modifie) ---------- */
/** Le calcul du jour, partagé par « Objectif » et « Régler à la main ». */
function planNow() {
  const st = S.settings, pf = profileOf(), G = GOALS[pf.goal] || GOALS.muscle, plan = [...st.plan].sort((x, y) => x.date.localeCompare(y.date));
  // v0.10.231 : grossesse et allaitement ont leurs propres calories (js/mama.ts) : ni « perdre du gras », ni poids visé, ni calcul à appliquer
  const mk = mamaKcal(), preg = mk != null && !!pregInfo(), adv = mk != null ? null : advisedNutrition(pf), end = preg || mamaNoGoal() ? null : plan[plan.length - 1], kcalShown = mk ?? st.kcal;
  const tuned = st.kcalBy != null && st.kcalBy === st.kcal, off = adv && !tuned && Math.abs(adv.kcal - st.kcal) >= 100;
  // objectif saisi à la main au-delà de la butée (plan.ts › kcalBounds) : permis, mais signalé en rouge
  const unsafe = adv && adv.dir !== 0 && (st.kcal < adv.lo || (adv.hi != null && st.kcal > adv.hi));
  return { st, pf, G, mk, preg, adv, end, kcalShown, tuned, off, unsafe };
}
/** tap (v0.10.409) : la case du poids visé ouvre sa feuille (aim.ts) ; pas sur la carte du Profil, déjà un bouton. */
const planNums = ({ st, preg, end, kcalShown, unsafe }: ReturnType<typeof planNow>, tap = false) => `<div class="plan-tiles">
      <div class="ob-kcal ${unsafe ? 'max' : ''}"><b>${unsafe ? ic('lock') : ''}${nf(kcalShown)}</b><small>${tr('kcal / jour')}</small></div>
      <div><b>${st.protein} g</b><small>${tr('protéines')}</small></div>
      ${tap ? `<button class="pt-tap" data-action="aim-open" aria-label="${esc(`${bwN(end.kg)} ${BU()}, ${tr('vers le {d}', { d: fmtDate(end.date, { day: 'numeric', month: 'long' }) })}. ${tr('Changer le poids visé et la date')}`)}">` : '<div>'}<b>${end ? `${bwN(end.kg)}<i>${BU()}</i>` : '–'}</b><small>${end ? tr('vers le {d}', { d: fmtDate(end.date, { day: 'numeric', month: 'short' }) }) : tr(preg ? 'poids visé' : 'objectif')}</small>${tap ? `${ic('chevR', 'chev')}</button>` : '</div>'}
    </div>`;
const planTiles = (P: ReturnType<typeof planNow>) => { const { st, adv, unsafe } = P; return `${planNums(P, !!P.end && aimable())}
    ${unsafe ? `<p class="ob-limit max">${ic('info')}<span><b>${tr('Au-delà de la limite de Stedy.')}</b> ${adv.minor ? tr('Avant 18 ans, Stedy reste dans la zone conseillée : ton corps grandit encore.') + ' ' : ''}${st.kcal < adv.lo ? tr('Sous {k} kcal par jour, tu perdrais surtout du muscle et de l\'énergie.', { k: nf(adv.lo) }) : tr('Au-delà de {k} kcal par jour, c\'est surtout du gras.', { k: nf(adv.hi) })} ${tr('Pour un objectif aussi poussé, parles-en à un professionnel de santé.')}</span></p>` : ''}`; };
/** v0.10.408 · Couleur du carré d'une ligne, une par famille : entraînement bleu, corps orange, app turquoise, compte vert. */
const TINT: Record<string, string> = { goal: '#34c759', train: '#3b9cff', body: '#ff9f0a', cycle: '#ff5d73', app: '#2fc4c9', acc: '#34c759', learn: '#ffcc33', calm: '#9aa3b2' };
const tint = (k: string) => ` style="--c:${TINT[k]}"`;
/** Un groupe de lignes ou de réglages, avec son titre. */
export const setGroup = (title: string, ...rows: string[]) => `${title ? `<h2 class="set-t">${tr(title)}</h2>` : ''}<div class="card tr-set set-l">${rows.join('')}</div>`;
/** Une ligne qui ouvre une page de réglages (SETS). */
const setLine = (k: string) => { const x = SETS[k]; return rowLine('sub-open', x[0], x[1], x[2](), ` data-s="set-${k}"${tint(x[4])}`); };
/** Les pages du Profil : [icône, titre, où on en est, contenu, couleur]. Chacune s'ouvre par sa ligne, avec « Retour ». Le matériel est du côté d'Entraînement.
    v0.10.408 : « Réglages » (la roue) et « Mon objectif » sont des pages aussi, il n'y a plus d'onglets. */
export const SETS: Record<string, [string, string, () => string, () => string, string]> = {
  all: ['settings', 'Réglages', () => tr('séance, affichage, compte, aide'), () => allHTML(), 'calm'],
  goal: ['target', 'Mon objectif', () => esc(tr((GOALS[profileOf().goal] || GOALS.muscle).name)), () => goalHTML(), 'goal'],
  general: ['palette', 'Affichage et unités', () => `${themeWord()} · ${getLang() === 'en' ? 'English' : 'français'} · ${S.settings.unit || 'kg'}`, () => generalHTML(), 'app'],
  session: ['sound', 'Pendant la séance', () => tr('sons, voix, mode avancé'), () => duringHTML(), 'app'],
  cycle: ['drop', 'Cycle et grossesse', () => esc(cycleSummary()), () => cycleSettingsHTML(), 'cycle'],
  others: ['eye', 'Ce que voient les autres', () => (shareOn() ? tr('tes séances, jamais tes charges') : tr('rien : tes séances restent pour toi')), () => othersHTML(), 'acc'],
  account: ['users', 'Compte et données', () => accountSummary(), () => accountHTML(dataHTML(true)) + (cloudUser() ? '' : dataHTML(true)), 'acc'],   // v0.9.73 : sans compte aussi, exporter et importer
  data: ['database', 'Données', () => dataSummary(), () => dataHTML(), 'acc'],
  help: ['info', 'Aide et contact', () => tr('Questions fréquentes · nous écrire'), () => helpHTML(), 'calm'],
  diet: ['food', 'Régime, allergies, eau', () => { const st = S.settings; return [(st.diet || 'all') === 'all' ? ((st.avoid || []).length ? '' : tr('je mange de tout')) : tr(DIETS[st.diet]?.name || ''), ...(st.avoid || []).map((k) => tr(AVOID[k] || '')), st.waterOff ? '' : tr('eau suivie')].filter(Boolean).join(' · '); }, () => dietHTML(), 'body'],
  hand: ['sliders', 'Régler à la main', () => [...(mamaNoGoal() ? [] : [tr('dates, poids visé')]), ...(mamaKcal() != null ? [] : [tr('calories')]), tr('protéines')].join(', '), () => handHTML(), 'calm'],
  equip: ['home', 'Mon matériel', () => equipSum(profileOf()), () => equipHTML(), 'train'],
};
/** Les pages déjà faites de groupes : pas de carte autour. */
const BARE = ['all', 'goal', 'hand', 'general', 'session', 'account', 'data'];
for (const [k, x] of Object.entries(SETS)) SUBS[`set-${k}`] = [k === 'equip' ? 'train' : 'settings', x[1], () => (BARE.includes(k) ? x[3]() : `<div class="card set-page">${x[3]()}</div>`)];
const themeWord = () => tr({ light: 'clair', dark: 'sombre' }[S.settings.theme as string] || 'thème auto');

const swRow = (k: string, on: any, t: string, small: string) => `<label class="switch-row"><span><b>${tr(t)}</b><small>${tr(small)}</small></span><input type="checkbox" class="switch" data-setting="${k}" ${on ? 'checked' : ''}></label>`;
function generalHTML() {
  const st = S.settings, auto = !['light', 'dark'].includes(st.theme as string);
  const unit = (l: string, a: string, now: string, U2: string[]) => `<div class="switch-row unit-row"><span><b>${tr(l)}</b></span><div class="seg unit-seg" role="group" aria-label="${tr(l)}">${U2.map((u) => `<button class="${now === u ? 'on' : ''}" aria-pressed="${now === u}" data-action="${a}" data-u="${u}">${u}</button>`).join('')}</div></div>`;
  return setGroup('Apparence', `<div class="set-seg"><b>${tr('Thème')}</b><small${auto ? '' : ' hidden'}>${themeTxt(st.theme)}</small>
      <div class="seg mini portion-mode" role="group" aria-label="${tr('Thème')}">${[['auto', 'Auto'], ['light', 'Clair'], ['dark', 'Sombre']].map(([v, l]) => `<button class="${(st.theme || 'auto') === v ? 'on' : ''}" aria-pressed="${(st.theme || 'auto') === v}" data-action="theme" data-t="${v}">${tr(l)}</button>`).join('')}</div></div>`,
    rowLine('skin-open', 'palette', 'Couleurs', `<span class="skin-now">${skinName()}</span>`, tint('app'), plusTag()),
    swRow('fx', fxOn(), 'Fond animé', !st.fxSet && st.fx !== false && !fxOn() ? 'Coupé d\'office : ce téléphone est un peu juste pour l\'aurore et la 3D. Tu peux le rallumer.' : 'à couper pour économiser la batterie'))
    + setGroup('Langue', `<div class="set-seg"><div class="seg mini portion-mode" role="group" aria-label="${tr('Langue')}">${LANGS.map(([v, l]) => `<button class="${getLang() === v ? 'on' : ''}" aria-pressed="${getLang() === v}" data-action="lang-set" data-l="${v}" lang="${v}">${l}</button>`).join('')}</div><small>${getLang() === 'en' ? tr('Sauf tes propres noms et notes.') : 'English (beta)'}</small></div>`)
    + setGroup('Unités', unit('Charges soulevées', 'unit-set', st.unit || 'kg', ['kg', 'lb']), unit('Poids du corps', 'bwunit-set', st.bwUnit || 'kg', ['kg', 'lb']), unit('Distances et mensurations', 'dist-set', st.distUnit || 'km', ['km', 'mi']));
}
function duringHTML() {
  const st = S.settings;
  return setGroup('Sons et voix', swRow('sound', st.sound, 'Sons', 'fin de repos et record'), swRow('gymVoice', st.gymVoice, 'Voix pendant la muscu', 'annonce la série, les reps et la charge'), swRow('voice', st.voice !== false, 'Voix pendant le cardio', 'annonce chaque bloc'))
    + `<p class="small muted set-n">${tr('Les voix ont besoin des sons.')}</p>`
    + setGroup('Téléphone en poche', swRow('notif', st.notif, 'Notification', 'fin de repos et bloc suivant, app en arrière-plan'))
    + setGroup('Tes charges', swRow('easeBack', st.easeBack !== false, 'Alléger après une pause', 'Après 10 jours sans séance, tes charges baissent un peu, puis remontent.'), swRow('advanced', st.advanced, 'Mode avancé', 'reps en réserve, supersets, techniques, cycles'));
}
function dietHTML() {
  const st = S.settings;
  return `<div class="plan-lab">${tr('Ce que tu manges')}</div>
    <div class="chips diet-chips" role="group" aria-label="${tr('Régime alimentaire')}">${Object.entries<any>(DIETS).map(([k, d]) => `<button class="chip ${(st.diet || 'all') === k ? 'on' : ''}" data-action="diet-set" data-v="${k}">${tr(d.name)}</button>`).join('')}</div>
    <div class="plan-lab">${tr('Allergies et intolérances')}</div>
    <div class="chips avoid-chips" role="group" aria-label="${tr('Allergies et intolérances')}">${Object.entries<any>(AVOID).map(([k, l]) => `<button class="chip ${(st.avoid || []).includes(k) ? 'on' : ''}" data-action="avoid-set" data-v="${k}" aria-pressed="${(st.avoid || []).includes(k)}">${tr(l)}</button>`).join('')}</div>
    <p class="small muted" style="margin-top:6px">${(st.avoid || []).length ? `${tr('Vérifie toujours l\'étiquette : un plat peut contenir des traces.')} ` : ''}${tr(st.diet === 'vegan' ? 'Les idées de repas et de collations suivent ce choix. Végan : un complément de vitamine B12 est indispensable, parles-en à ton médecin ou ton pharmacien.' : 'Les idées de repas et de collations suivent ce choix. La recherche trouve toujours tout.')}</p>
    <div class="set-sub">${tr('Eau')}</div>
    ${swRow('waterOff', !st.waterOff, 'Suivre l\'eau', 'Une ligne dans Nutrition, un appui par verre')}`;
}
function equipHTML() {
  const pf = profileOf();
  return `${equipPickHTML(pf, 'plan-place', 'plan-have', true)}
    <button class="switch-row as-btn" data-action="gear-open"><span><b>${tr('Mes disques, ma barre et mes haltères')}</b><small>${tr('pour ne proposer que des charges qui existent chez toi')}</small></span>${ic('chevR', 'go-ic')}</button>`;
}
/** Réglages fins de l'objectif : les chiffres du jour restent au-dessus et suivent (main.ts › planRepaint). */
function handHTML() {
  const P = planNow(), { st } = P;
  const goal = `<p class="small muted" style="margin:0 0 10px">${tr('Pour régler toi-même tes dates et tes chiffres.')}</p>
    ${(mamaNoGoal() ? [] : st.plan).map((p, i) => `<div class="grid2" style="margin-bottom:8px">
      <label class="field"><span>${tr(i === 0 ? 'Départ' : i === st.plan.length - 1 ? 'Objectif' : 'Étape')}</span><input type="date" data-plan="${i}" data-pf="date" value="${p.date}"></label>
      <label class="field"><span>${BU()}</span><input type="number" inputmode="decimal" step="0.1" data-plan="${i}" data-pf="kg" value="${bwv(p.kg)}"></label></div>`).join('')}
    <div class="grid2" style="margin-top:6px">
      ${mamaKcal() != null ? '' : `<label class="field"><span>${tr('Calories / jour')}</span><input type="number" inputmode="numeric" step="50" data-setting="kcal" value="${st.kcal}"></label>`}
      <label class="field"><span>${tr('Protéines (g)')}</span><input type="number" inputmode="numeric" step="5" data-setting="protein" value="${st.protein}"></label>
    </div>`;
  return `<div class="card plan-card">${planTiles(P)}<div class="plan-hand">${goal}</div></div>`;
}

/* ---------- Le Profil (v0.10.408, choix du propriétaire) ----------
   Une page : ma carte, mon objectif, mon programme, mon corps. Tout ce qui règle l'app est derrière la roue (page « Réglages »).
   Avant (0.10.342), trois onglets : il fallait deviner lequel ouvrir. */
function meTab() {
  const P = planNow();
  const st = S.settings, sk = streak(), pf = profileOf(), me = myPublicCard(), nSess = S.sessions.length, bDone = BADGES.filter(badgeDone).length;
  const inRot = S.templates.filter((t) => t.rotation), mainT = inRot.length ? inRot : S.templates.filter((t) => !t.emergency), member = plusState() === 'paid';   // v0.10.322 : abonné, la carte Stedy+ sert moins : tout en bas
  // v0.10.236 : le point vert de l'avatar mène à quelque chose : la nouveauté est en haut tant qu'on ne l'a pas ouverte
  return `${newsNew() ? `<button class="plain block with-ic news-btn fresh" data-action="news-open">${ic('bulb')}${tr('Quoi de neuf')}<span class="pill green">${tr('nouveau')}</span></button>` : ''}
  <div class="card me-card ${plusOn() ? 'fp-ring' : ''}">
    ${cloudUser() ? `<button class="me-ib l" data-action="prof-preview" aria-label="${tr('Aperçu')}" title="${tr('Aperçu')}">${ic('eye')}</button>` : ''}<button class="me-ib" data-action="profile-card" aria-label="${tr('Partager')}" title="${tr('Partager')}">${ic('share')}</button>
    ${heroHTML({ ...me, tag: plusName(), name: st.name || tr('Toi'), me: true, goal: st.showGoal ? pf.goal : '', per_week: st.showGoal ? st.perWeek : 0,
      line: me.since ? tr('membre depuis {x}', { x: monthYear(me.since) }) : esc(tr(LEVELS[pf.level]?.name || 'Débutant')) }, avatar(me.id, st.name, true, 'xl'))}
    <div class="me-stats">
      <div><b>${nSess}</b><small>${tr(pl(nSess) ? 'séances' : 'séance')}</small></div>
      <div><b>${sk.n}</b><small>${tr(pl(sk.n) ? 'semaines d\'affilée' : 'semaine d\'affilée')}</small></div>
      <button data-action="more" data-k="badgesAll" aria-expanded="${!!UI.badgesAll}"><b>${bDone}<i>/${BADGES.length}</i></b><small>${tr('badges')} ${ic('chevR', UI.badgesAll ? 'chev open' : 'chev')}</small></button>
    </div>
    ${levelRow()}
    <button class="tinted block me-edit" data-action="prof-edit">${tr('Modifier le profil')}</button>
  </div>
  ${UI.badgesAll ? badgesCard() : ''}
  ${member ? '' : plusRowHTML()}
  ${goalCard(P)}
  ${setGroup('', rowLine('prog-go', 'dumbbell', 'Mon programme', mainT.length ? `${tr(pl(mainT.length) ? '{n} séances' : '{n} séance', { n: mainT.length })} · ${esc(namesShort(mainT.map((t) => tr(t.name))))}` : tr('Aucune séance pour l\'instant'), tint('train')), rowLine('days-open', 'calendar', 'Mes jours et rappels', daysSum(), ` data-rm="1"${tint('train')}`))}
  ${setGroup('Mon corps', rowLine('pf-edit', 'user', 'Âge, taille et niveau', [pf.age ? tr('{n} ans', { n: pf.age }) : '', pf.height ? heightT(pf.height) : '', esc(tr(LEVELS[pf.level]?.name || 'Débutant')), pf.cardio && pf.cardio !== 'none' ? `${tr(pf.cardio === 'main' ? 'Surtout du cardio' : 'Cardio en complément')}${tr(' :')} ${esc(tr((CARDIO[pf.cardioAct] || CARDIO.walk).name).toLowerCase())}` : ''].filter(Boolean).join(' · '), tint('body')), setLine('diet'), pf.sex === 'm' && !cycleOn() ? '' : setLine('cycle'))}
  ${setGroup('', setLine('all'))}
  ${member ? plusRowHTML() : ''}`;
}
/** Mon objectif en un coup d'œil ; ce qui demande une décision remplace le petit titre. Toute la carte ouvre la page. */
function goalCard(P: ReturnType<typeof planNow>) {
  const { G, preg, unsafe, off, adv } = P;
  return `<button class="card goal-card" data-action="plan-go"${tint('goal')}><span class="gc-h">${ic('target')}<span class="grow">${unsafe || off ? `<small class="rec-warn">${unsafe ? tr('Au-delà de la limite de Stedy.') : tr('Calcul conseillé : {k} kcal', { k: nf(adv.kcal) })}</small>` : `<small>${tr('Mon objectif')}</small>`}<b>${tr(preg || pregInfo() ? 'Grossesse' : mamaNoGoal() ? 'Récupération' : G.name)}</b></span>${ic('chevR', 'chev')}</span>${planNums(P)}</button>`;
}
/** La page « Réglages », derrière la roue. */
function allHTML() {
  return setGroup('L\'app', setLine('session'), setLine('general'))
    + setGroup('Compte et partage', cloudUser() ? setLine('others') : '', setLine(cloudOn() ? 'account' : 'data'))
    + setGroup('Aide et nouveautés', rowLine('learn-list', 'bulb', 'Comprendre', tr('{n} fiches courtes et sourcées', { n: FICHES_N }), tint('learn')), setLine('help'), rowLine('news-open', 'zap', 'Quoi de neuf', `Stedy v${APP_VERSION}`, tint('calm')));
}
function goalHTML() {
  const P = planNow(), { st, pf, G, mk, preg, adv, tuned, off } = P, vs = adv ? spendVs() : '';   // v0.10.311 : la dépense mesurée contredit la formule
  const L = [...st.plan].sort((x, y) => x.date.localeCompare(y.date)), z = L[L.length - 1], up = L.length > 1 ? Math.sign(round1(z.kg - L[0].kg)) : 9, now = weightStatus().now;
  // v0.10.409 : objectif en cours, le retoucher ne change rien ; atteint, ou quand la santé demande autre chose, il se recalcule
  const inPlan = L.length > 1 && z.date > dk() && !adv?.under && !adv?.red && (G.dir && !adv?.recomp ? up === G.dir && (now == null || (z.kg - now) * G.dir > 0.2) : !up && (now == null || Math.abs(z.kg - now) < 1.5))
  // ce qui demande une décision (calcul qui a changé, grossesse) reste écrit ; l'explication ordinaire s'ouvre d'un geste
  return `<div class="card plan-card"><h2>${tr(preg ? 'Grossesse' : 'Je veux')}</h2>
    ${preg ? '' : `<div class="goal-four" role="group" aria-label="${tr('Mon objectif')}">${Object.entries<any>(GOALS).map(([k, g]) => `<button class="chip ${pf.goal === k ? 'on' : ''}" aria-pressed="${pf.goal === k}" data-action="goal-set" data-g="${k}"${pf.goal === k && inPlan ? ' data-keep="1"' : ''}>${tr(g.name)}</button>`).join('')}</div>`}
    ${planTiles(P)}
    ${mk != null ? `<div class="note info plan-why">${preg ? tr('Grossesse : ce que tu dépenses, plus le supplément de ton trimestre. Pas de perte de poids ni de poids visé : ton objectif reprendra ensuite.') : postInfo()?.breast ? (postInfo().stage === 'done' || (postInfo().wk >= 8 && postInfo().ok)) ? tr(G.dir < 0 ? 'Allaitement : ce que tu dépenses, plus l\'énergie du lait, moins un peu pour une perte de poids lente.' : 'Allaitement : ce que tu dépenses, plus l\'énergie du lait.') : tr('Allaitement : ce que tu dépenses, plus l\'énergie du lait. Une perte de poids lente sera possible après 8 semaines et le feu vert postnatal.') : tr((postInfo() as any)?.loss ? 'Pour l\'instant, tu manges de quoi garder ton poids : la récupération d\'abord.' : 'Après l\'accouchement : tu manges de quoi garder ton poids. La perte de poids attend 8 semaines et le feu vert postnatal.')}</div>` : ''}
    ${recompChoiceHTML(adv, 'plan-bulk')}
    ${off ? `<div class="note warn plan-why"><b>${tr('Calcul conseillé : {k} kcal', { k: nf(adv.kcal) })}</b> ${tr('({d} par rapport à ton objectif actuel).', { d: `${adv.kcal > st.kcal ? '+' : '−'}${nf(Math.abs(adv.kcal - st.kcal))}` })}</div>
      <button class="tinted block" style="margin-top:8px" data-action="kcal-advised">${tr('Appliquer {k} kcal · {p} g', { k: nf(adv.kcal), p: adv.protein })}</button>` : ''}
    ${adv ? `<details class="why-fold"><summary>${tr('Pourquoi ces chiffres ?')}${ic('chevR', 'chev')}</summary><p>${esc(tr(adv.recomp ? 'Tu montes tes charges petit à petit, avec beaucoup de protéines, et tu manges ce que tu dépenses : le muscle se construit.' : G.desc))}</p>
      <p>${tuned ? `<b>${tr('Ajusté d\'après ta balance.')}</b> ${tr('Le calcul de départ donnait {k} kcal.', { k: nf(adv.kcal) })} ` : ''}${esc(kcalWhy(off || tuned ? adv : { ...adv, kcal: st.kcal }, G))}</p>${vs ? `<p class="plan-vs">${vs}</p>` : ''}</details>` : ''}
  </div>
  <h2 class="set-t">${tr('Ma journée, hors sport')}</h2>
  <div class="seg mini portion-mode day-seg" role="group" aria-label="${tr('Activité de la journée')}">${Object.entries<any>(DAILY).map(([k, d]) => `<button class="${(pf.daily || 'sit') === k ? 'on' : ''}" aria-pressed="${(pf.daily || 'sit') === k}" data-action="daily-set" data-v="${k}">${tr(d.short)}</button>`).join('')}</div>
  <p class="small muted day-note">${tr('Tes sports s\'ajoutent le jour même : Nutrition › Sport.')}</p>
  ${setGroup('Aller plus loin', mk != null ? '' : spendRow('tr'), setLine('hand'), rowLine('ob-replay', 'dumbbell', 'Refaire mon programme', '', tint('train')))}`;
}
VIEWS.settings = () => meTab();

/* ---------- Rappels ----------
   Sans serveur, une app web ne peut pas programmer une notification quand elle est fermée.
   L'agenda du téléphone, lui, le fait très bien : on lui donne un fichier .ics (événements répétés chaque semaine). */
/* ---------- Réglages › Données : où est quoi, sans ambiguïté ---------- */
/** v0.10.308 · « Full body A, B, C » plutôt que trois fois le même début ; sinon les noms à la suite, jamais coupés en deux (sauf les longs). */
export function namesShort(L: string[]): string {
  const M = L.map((n) => /^(.+) (\S{1,2})$/.exec(n));
  if (L.length > 1 && M.every((m) => m && m[1] === M[0][1])) return `${M[0][1]} ${M.map((m) => m[2]).join(',\u00a0')}`;
  return L.map((n) => (n.length > 18 ? n : n.replace(/ /g, '\u00a0'))).join(' · ');
}
export function dataSummary() {
  if (cloudUser()) { const o = cloudState(), at = o.syncAt || o.backupAt; return at ? `${tr('sur ton compte')} · ${agoTxt(at)}` : tr('sur ton compte'); }
  return S.lastBackup ? tr('sur ce téléphone · exporté le {d}', { d: fmtDate(S.lastBackup, { day: 'numeric', month: 'long' }) }) : tr('sur ce téléphone · jamais exporté');
}
/** inAccount : affiché sous le compte (v0.9.32, groupe « Compte et données ») : sans redire la synchro ni « Créer un compte » */
/** Import qui peut s'annuler : la copie d'avant existe et ces données sont bien celles du compte ouvert (ou d'aucun compte). */
export const undoable = () => ((cloudUser() ? S.owner === cloudUser().id : !S.owner) ? beforeAt() : 0);
/** v0.10.82 · après un import de fichier : revenir aux données d'avant, pendant 14 jours. */
export function undoImportHTML() {
  const at = undoable();
  if (!at) return '';
  return `<button class="plain block with-ic" data-action="undo-import" style="margin-top:8px">${ic('undo')}${tr('Revenir aux données d\'avant l\'import')}</button>
    <p class="small muted center" style="margin:4px 0 0">${tr('Copie du {d}, gardée 14 jours.', { d: fmtDate(dk(new Date(at)), { day: 'numeric', month: 'long' }) })}</p>`;
}
export function dataHTML(inAccount = false) {
  // v0.10.408 : trois lignes ; le choix du fichier s'ouvre d'un appui (openData), « Effacer » reste tout en bas
  const rows = [rowLine('dt-out', 'share', 'Exporter', tr('copie complète ou tableau'), tint('train')), rowLine('dt-in', 'download', 'Importer', tr('une copie, Strong ou Hevy'), tint('train'))];
  const files = `${csvPick}<input type="file" id="import-file" accept="application/json,.json" hidden>${undoImportHTML()}`;
  const wipe = setGroup('Effacer', rowLine('reset', 'trash', 'Effacer mes données', tr('sur ce téléphone, sans retour'), tint('cycle')));
  if (!cloudUser()) {
    return `${inAccount ? '' : `<div class="card set-page">`}${inAccount ? '' : `<p class="small muted">${tr('Sans compte, tout reste sur ce téléphone, photos comprises : rien n\'est envoyé. Si tu le perds ou changes de téléphone, seul un fichier exporté permet de tout retrouver.')}</p>
      ${cloudOn() ? `<button class="tinted block" style="margin-top:12px" data-action="fr-signin">${tr(S.owner ? 'Me reconnecter à mon compte' : 'Créer un compte : tout sera sauvegardé')}</button>` : ''}</div>`}${setGroup('Mes données', ...rows)}${inAccount ? `<p class="small muted set-n">${tr('Sans compte, tout reste sur ce téléphone, photos comprises : rien n\'est envoyé. Si tu le perds ou changes de téléphone, seul un fichier exporté permet de tout retrouver.')}</p>` : ''}${files}${wipe}`;
  }
  const cy = hasSecret(), ok = S.settings.healthCloud === true, bl = S.settings.bodyLocal === true;
  const online = ['Séances, programme et charges', ...(bl ? [] : ['Nutrition et repas', 'Pesées et mensurations']), 'Sports en plus', 'Photos de progression', 'Réglages'];
  if (cy && ok) online.push('Cycle et grossesse (avec ton accord)');
  const here = ['La séance en cours, jusqu\'à ce que tu la valides', ...(bl ? ['Repas, pesées et mensurations (ton choix, ci-dessous)'] : [])];
  if (S.care?.zones?.length || S.care?.sick) here.push('Blessure ou maladie notée (donnée de santé)');
  if (cy && !ok) here.push(inAccount ? 'Ton cycle : « Sauvegarder mon cycle » est coupé, plus haut' : 'Ton cycle : tu n\'as pas accepté de le sauvegarder (Compte et données)');
  const li = (xs) => `<ul class="data-list">${xs.map((x) => `<li>${esc(tr(x))}</li>`).join('')}</ul>`;
  return `${setGroup('Mes données', ...rows,
    `<label class="switch-row"><span><b>${tr('Santé sur ce téléphone')}</b><small>${tr(bl ? 'Poids, mensurations et repas ne partent plus en ligne : seul un fichier exporté les garde.' : 'Allumé, ton poids, tes mensurations et tes repas ne quittent plus ce téléphone.')}</small></span><input type="checkbox" class="switch" data-action="body-local" ${bl ? 'checked' : ''}></label>`,
    `<details class="dt-where"${tint('train')}><summary>${ic('lock')}<span class="grow"><b>${tr('Où sont mes données ?')}</b></span>${ic('chevR', 'chev')}</summary><div class="data-where"><b>${tr('Sur ton compte')}</b>${li(online)}<b>${tr('Seulement sur ce téléphone')}</b>${li(here)}</div></details>`)}${files}${inAccount ? '' : wipe}`;
}
/** v0.10.408 · Exporter, importer, effacer : ce que chaque choix fait, dans une feuille. */
export function openData(k: 'out' | 'in' | 'wipe') {
  const it = (a: string, t: string, s: string, red = false) => ({ action: 'dt-go', data: { a }, html: `<b${red ? ' class="danger-text"' : ''}>${tr(t)}</b><small>${tr(s)}</small>` });
  if (k === 'out') return openChoices(tr('Exporter'), [it('export', 'Copie complète', 'tout, photos comprises : pour retrouver tes données ailleurs'), it('export-csv', 'Tableau (CSV)', 'séances, repas et pesées')]);
  if (k === 'in') return openChoices(tr('Importer'), [it('import', 'Une copie de Stedy', cloudUser() ? 'remplace tes données, ici et en ligne' : 'remplace tes données'), it('imp-pick', 'Importer depuis Strong ou Hevy', 's\'ajoute, sans rien remplacer')]);
  openChoices(tr('Effacer ou supprimer'), [it('reset', 'Effacer mes données', 'séances, repas, mesures et photos ; ton compte reste', true), it('acc-del', 'Supprimer mon compte', 'tout est effacé, compte et amis compris', true)]);
}

/** Réglage des rappels, à modifier. v0.10.282 : plus de jours d'office (« lundi, mercredi, vendredi » s'allumaient ici, et rien dans « Mes jours »). */
export function remindCfg() {
  const st = S.settings;
  if (!st.remind || !Array.isArray(st.remind.days)) st.remind = { days: [], time: '18:00', weigh: '' };
  if (!/^\d\d:\d\d$/.test(st.remind.time || '')) st.remind.time = '18:00';
  return st.remind;
}
/** Le même, seulement pour lire : ouvrir le Profil ne crée rien (des jours vides partaient au compte et effaçaient ceux choisis sur l'autre téléphone). */
export const remindNow = (): any => { const r: any = S.settings.remind, o = r && Array.isArray(r.days) ? r : { days: [], time: '18:00', weigh: '' }; return /^\d\d:\d\d$/.test(o.time || '') ? o : { ...o, time: '18:00' }; };
/** Ce que l'agenda contient : jours, heure, pesée. */
export const remindKey = () => { const c = remindNow(); return `${(myDays() || []).join()}|${c.time}|${c.weigh || ''}`; };
/** Fichier d'agenda (iCalendar) : séances les jours choisis, et pesée du matin si demandée. */
export function remindIcs(cfg, link = '', now = new Date()) {
  const BY = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
  const stamp = now.toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  const event = (id, title, desc, days, time, mins) => {
    if (!days.length) return [];
    const d = new Date(now);   // première fois : le prochain jour choisi (aujourd'hui compris)
    for (let i = 0; i < 7 && !days.includes(d.getDay()); i++) d.setDate(d.getDate() + 1);
    return ['BEGIN:VEVENT', `UID:${id}@forme`, `SEQUENCE:${Math.floor(+now / 60e3)}`, `DTSTAMP:${stamp}`, `DTSTART:${d.getFullYear()}${z2(d.getMonth() + 1)}${z2(d.getDate())}T${time.replace(':', '')}00`, `DURATION:PT${mins}M`,
      `RRULE:FREQ=WEEKLY;BYDAY=${days.map((x) => BY[x]).join(',')}`, `SUMMARY:${title}`, `DESCRIPTION:${desc}`, ...(link ? [`URL:${link}`] : []),
      'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${title}`, 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT'];
  };
  const weigh = cfg.weigh === 'daily' ? [0, 1, 2, 3, 4, 5, 6] : cfg.weigh === 'weekly' ? [1] : [];
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Stedy//Rappels//FR', 'CALSCALE:GREGORIAN',
    ...event('seance', tr('Séance Stedy'), tr('Ta séance est prête : ouvre Stedy.'), cfg.days, cfg.time, 60),
    ...event('pesee', tr('Pesée du matin'), tr('À jeun. Note ton poids dans Stedy.'), weigh, '07:30', 5),
    // v0.10.162 : lignes longues pliées (norme des agendas : 75 octets au plus, suite précédée d'un espace)
    'END:VCALENDAR'].map((l) => (l.length > 60 ? l.match(/.{1,60}/gu).join('\r\n ') : l)).join('\r\n') + '\r\n';
}
export function downloadReminders() {
  const cfg = remindCfg(), days = myDays() || [];   // seulement les jours choisis
  if (!days.length && !cfg.weigh) { toast(tr('Choisis au moins un jour')); return; }
  const blob = new Blob([remindIcs({ ...cfg, days }, appUrl())], { type: 'text/calendar;charset=utf-8' }), a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = 'stedy-rappels.ics'; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  (cfg as any).sent = true; (cfg as any).sentDays = days.join(); (cfg as any).sentKey = remindKey(); save(); render();
  toast(tr('Ouvre le fichier : ton agenda ajoute les rappels'));
}

/** Résumé d'un exercice du programme : « 3 × 6-10 · 50 kg · repos 2 min » (comme la liste de la séance : tient sur une ligne). */
export const xSummary = (x, rest = true) => glue(`${x.sets} × ${x.min === x.max ? x.reps : `${x.min}-${x.max}`}${/\(secondes/.test(x.name) ? ' s' : /\(pas\)/.test(x.name) ? ` ${tr('pas')}` : ''}${x.w ? ` · ${x.bw ? `${x.w > 0 ? '+' : '−'}${kg(Math.abs(x.w))}` : kg(x.w)} ${U()}` : ''}${rest ? ` · ${restT(x.rest)}` : ''}${x.prog && S.settings.advanced ? ` · ${tr(x.prog === 'linear' ? 'linéaire' : 'manuelle')}` : ''}${x.ss && S.settings.advanced ? ` · ${tr('enchaîné au suivant')}` : ''}`);
/** v0.10.278 · L'ordre des séances à tour de rôle, et l'objectif de la semaine quand on vient d'en ajouter une. */
function turnHTML(t) {
  const R = S.templates.filter((x) => x.rotation), i = R.indexOf(t); if (i < 0 || R.length < 2) return '';
  return `<div class="turn"><p class="small muted">${tr('Ordre :')} ${R.map((x) => (x === t ? `<b>${esc(tr(x.name))}</b>` : esc(tr(x.name)))).join(' → ')}</p>
    <div class="xacts"><button class="plain with-ic" data-action="tpl-turn" data-d="-1" ${i ? '' : 'disabled'}>${ic('up')}${tr('Plus tôt')}</button><button class="plain with-ic" data-action="tpl-turn" data-d="1" ${i < R.length - 1 ? '' : 'disabled'}>${ic('up', 'flip')}${tr('Plus tard')}</button></div></div>`;
}
/** v0.10.299 · Nom, tour de rôle, ordre : sous les exercices (on ouvre une séance pour ses exercices ; son nom est déjà le titre). En haut tant qu'elle est vide. */
export const tplCard = (t) => `<div class="card">
    <label class="field"><span>${tr('Nom de la séance')}</span><input value="${esc(tr(t.name))}" data-tid="${t.id}" data-tf="name"></label>
    <label class="switch-row" style="margin-top:8px"><span><b>${tr('À tour de rôle')}</b><small>${tr('Proposée à son tour sur l\'accueil')}</small></span><input type="checkbox" class="switch" data-tid="${t.id}" data-tf="rotation" ${t.rotation ? 'checked' : ''}></label>
    ${turnHTML(t)}
  </div>`;
/* ---------- Édition d'une séance (v0.10.343) ----------
   Une seule liste, une ligne par exercice. On en touche un : les cinq réglages courants, avec − et +, le chiffre restant modifiable au clavier.
   Le reste (nom, palier, reps visées, note, mode avancé) est sous « Plus de réglages ». Les − et + passent par le même chemin que la saisie (main.ts › change). */
const xStep = (x, k, label, small = '', attrs = 'inputmode="numeric" type="number"') => `<div class="x-step"><span class="grow"><b>${label}</b>${small ? `<small>${small}</small>` : ''}</span><button class="icon" data-action="x-step" data-id="${esc(x.id)}" data-k="${k}" data-d="-1" aria-label="${tr('Moins : {x}', { x: label })}">${ic('minus')}</button><input ${attrs} value="${esc(x[k] ?? '')}" data-xid="${esc(x.id)}" data-xf="${k}" aria-label="${label}"><button class="icon" data-action="x-step" data-id="${esc(x.id)}" data-k="${k}" data-d="1" aria-label="${tr('Plus : {x}', { x: label })}">${ic('plus')}</button></div>`;
function xBody(t, x, i) {
  const n = t.exercises.length, more = UI.xMore, f = (k, label, attrs) => `<label class="field"><span>${label}</span><input ${attrs} value="${esc(x[k] ?? '')}" data-xid="${esc(x.id)}" data-xf="${k}"></label>`;
  return `<div class="xbody">
      ${xStep(x, 'sets', tr('Séries'))}
      ${xStep(x, 'min', tr('Reps min'))}
      ${xStep(x, 'max', tr('Reps max'))}
      ${xStep(x, 'w', `${tr(x.bw ? 'Lest / aide' : 'Charge')} (${U()})`, '', x.bw ? 'type="text" inputmode="text" placeholder="0"' : 'type="number" inputmode="decimal"')}
      ${xStep(x, 'rest', tr('Repos (s)'))}
      <button class="plain block x-more" data-action="x-more" aria-expanded="${!!more}">${tr('Plus de réglages')}${ic('chevR', 'chev')}</button>
      ${more ? `<div class="x-extra"><label class="field"><span>${tr('Nom')}</span><input value="${esc(tr(x.name))}" data-xid="${esc(x.id)}" data-xf="name"></label>
        <div class="grid2">${f('reps', tr('Reps visées'), 'type="number" inputmode="numeric"')}${f('inc', `${tr('Palier')} (${U()})`, 'type="number" inputmode="decimal"')}</div>
        <label class="field"><span>${tr('Note')}</span><input value="${esc(x.note ? tr(noteOf(x)) : '')}" placeholder="${tr('Note (optionnelle)')}" data-xid="${esc(x.id)}" data-xf="note"></label>
      ${S.settings.advanced ? `<div class="x-prog"><span class="small muted">${tr('Progression')}${plusTag()}</span><div class="seg">${[['auto', 'Auto'], ['linear', 'Linéaire'], ['manual', 'Manuelle']].map(([v, l]) => `<button class="${(x.prog || 'auto') === v ? 'on' : ''}" data-action="x-prog" data-id="${x.id}" data-v="${v}">${tr(l)}</button>`).join('')}</div>
        <p class="small muted">${tr({ auto: 'D\'abord des reps en plus, puis un cran de charge en haut de fourchette.', linear: 'Un cran de charge à chaque réussite, toujours les mêmes reps.', manual: 'L\'app ne change rien : tu règles charge et reps toi-même.' }[x.prog || 'auto'])}</p>
        <span class="small muted" style="display:block;margin-top:12px">${tr('Technique')}</span><div class="seg n5">${[['none', 'Aucune'], ...Object.entries(TECHS).map(([k, v]) => [k, v[0]])].map(([v, l]) => `<button class="${(x.tech || 'none') === v ? 'on' : ''}" data-action="x-tech" data-id="${x.id}" data-v="${v}">${tr(l)}${TECH_PLUS.includes(v) && x.tech !== v ? plusDot() : ''}</button>`).join('')}</div>
        ${x.tech ? `<p class="small muted">${tr(TECHS[x.tech][2])}</p>` : ''}
        <button class="x-ss ${uniOf(x) ? 'on' : ''}" data-action="x-uni" data-id="${x.id}" aria-pressed="${uniOf(x)}"><span class="grow"><b>${tr('Un côté à la fois')}</b><small>${tr('reps notées à gauche et à droite, écart suivi')}</small></span><i class="x-ss-sw"></i></button>
        ${i < n - 1 ? `<button class="x-ss ${x.ss ? 'on' : ''}" data-action="x-ss" data-id="${x.id}" aria-pressed="${!!x.ss}"><span class="grow"><b>${tr('Enchaîner avec le suivant')}</b><small>${tr('{x} sans repos · superset à 2, circuit à 3 ou plus', { x: esc(tr(t.exercises[i + 1].name)) })}</small></span><i class="x-ss-sw"></i></button>` : ''}</div>` : ''}</div>` : ''}
      <div class="x-acts"><button data-action="x-up" data-i="${i}" data-id="${esc(x.id)}" ${i ? '' : 'disabled'}>${ic('up')}<span>${tr('Monter')}</span></button>
        <button data-action="x-down" data-i="${i}" data-id="${esc(x.id)}" ${i < n - 1 ? '' : 'disabled'}>${ic('up', 'flip')}<span>${tr('Descendre')}</span></button>
        <button data-action="ex-sheet" data-name="${esc(x.name)}" aria-label="${tr('Fiche : records, courbe, réglages')}">${ic('progress')}<span>${tr('Fiche')}</span></button>
        <button class="danger-text" data-action="x-del" data-i="${i}" data-id="${esc(x.id)}">${ic('x')}<span>${tr('Retirer')}</span></button></div>
    </div>`;
}
const xPic = (n) => thumb3d(n);   // nom inconnu : un haltère
export function editTplView(t) {
  if (!t) { UI.editTpl = null; return VIEWS.train(); }
  if (t.cardio) return editCardioView(t);
  const n = t.exercises.length, go = n && !S.active && !mamaRestHero() && !mamaAlert();
  return `
  ${n ? `<div class="section-label x-h"><span>${tr(pl(n) ? '{n} exercices' : '{n} exercice', { n })} · ${tr('environ {n} min', { n: Math.round(tplDuration(t) / 5) * 5 })}</span></div>` : tplCard(t)}
  <div class="card tr-list x-list">
  ${t.exercises.map((x, i) => { const open = UI.openX === x.id, name = `<b>${esc(tr(x.name))}</b>`; return `<div class="xcard ${open ? 'open' : ''}" data-x="${esc(x.id)}">
    <div class="x-top"><button class="xhead" data-action="x-open" data-id="${x.id}" aria-expanded="${open}">${xPic(x.name)}<span class="grow">${name}<span class="x-sum"><span class="small muted">${xSummary(x, false)}</span>${ic('chevR', 'chev')}</span></span></button><button class="icon x-sw" data-action="x-swap" data-id="${esc(x.id)}" aria-label="${esc(tr('Remplacer {x}', { x: tr(x.name) }))}">${ic('swap')}</button></div>
    ${open ? xBody(t, x, i) : ''}
  </div>`; }).join('')}
    <button class="tr-line add" data-action="x-add">${ic('plus')}<span class="grow"><b>${tr('Ajouter un exercice')}</b></span></button></div>${n > 1 ? `<p class="small muted center x-hint">${tr('Maintiens un exercice pour le déplacer')}</p>` : ''}
  ${n ? `<div class="tpl-two">${go ? `<button class="primary with-ic" data-action="start" data-tpl="${t.id}" aria-label="${tr('Faire cette séance')}">${ic('play')}${tr('Faire')}</button>` : ''}<button class="tinted with-ic" data-action="tpl-share" data-id="${t.id}" aria-label="${tr('Partager cette séance')}">${ic('share')}${tr('Partager')}</button></div>
  <div class="section-label">${tr('Nom et place dans le programme')}</div>${tplCard(t)}` : ''}
  <button class="plain block danger-text" data-action="t-del">${tr('Supprimer cette séance')}</button>`;
}

/** v0.9.58 · vers le niveau d'entraînement suivant : les critères, cochés au fur et à mesure. */
/** « Salle », « Maison · haltères, banc » : le lieu et ce qu'on a, en une ligne. */
/** Où en est le cycle de progression, en une ligne. */
export const periodLine = () => periodAt() ? `${tr('Semaine {w} sur {n}', { w: periodAt().wi + 1, n: periodAt().len })} · ${tr('bloc {b}', { b: tr(PZ_PHASES[periodAt().ph].n) })}` : periodDone() ? tr('Terminé : vois ton bilan') : S.settings.period ? tr('Démarre le {d}', { d: fmtDate(S.settings.period.start, { weekday: 'long', day: 'numeric', month: 'long' }) }) : tr('8 ou 12 semaines par blocs, pour les confirmés');
export const equipSum = (pf) => { const pl = placeOf(pf), h = haveOf(pf); return [tr(PLACES[pl].name), ...haveChips(pl).filter(([k]) => h[k]).map(([, n]) => tr(n).toLowerCase())].join(' · '); };
/** Une ligne, dépliée d'un geste : la liste de ce qui n'est pas encore fait n'accueille personne. */
export function stageFold() { const u = levelUpState(); if (!u) return ''; return `<details class="stage-fold"><summary>${ic('up')}<span class="grow">${tr('Vers {x}', { x: esc(tr(LEVELS[u.to].name)) })}</span><small>${tr('{a} sur {b}', { a: u.crit.filter((c) => c.ok).length, b: u.crit.length })}</small>${ic('chevR', 'chev')}</summary>${stageHTML()}</details>`; }
function stageHTML() {
  const u = levelUpState();
  if (!u) return '';
  const done = u.crit.filter((c) => c.ok).length;
  return `<div class="stage-next"><div class="row between"><b>${tr('Vers {x}', { x: esc(tr(LEVELS[u.to].name)) })}</b><small>${tr('{a} sur {b}', { a: done, b: u.crit.length })}</small></div>
    <div class="bar"><i style="width:${Math.round(u.pct * 100)}%"></i></div>
    <ul>${u.crit.map((c) => `<li class="${c.ok ? 'ok' : ''}">${ic(c.ok ? 'check' : 'minus')}<span class="grow">${esc(c.txt)}</span>${!c.ok && c.now ? `<small>${esc(c.now)}</small>` : ''}</li>`).join('')}</ul>
    <small class="muted">${tr(plusOn() ? 'Le passage se fait tout seul à la fin d\'une séance : ton programme suit, tes charges sont gardées.' : 'Tout est coché ? Choisis ce niveau avec « Refaire mon programme » : tes charges sont gardées.')}</small>${plusLine('level', tr('Laisser le coach faire le passage'))}</div>`;
}

/* ---------- v0.10.9 · Aide et contact ----------
   Quelques réponses, puis « Nous écrire » (la page des conditions d'utilisation, où se trouve le contact) et « Signaler un problème » :
   depuis la 0.10.407, un message écrit ici même et envoyé par l'app, sans nom ni donnée (errors.ts › sendBugNote). */
export const FAQ: [string, string][] = [
  ['Comment sont calculées mes calories ?', 'Stedy estime ce que tu dépenses : ton corps au repos, ta journée et tes séances. Puis elle ajoute un peu pour prendre du muscle, ou retire un peu pour perdre du gras. Le détail est dans Profil › Mon objectif.'],
  ['Mes calories changent-elles toutes seules ?', 'Non, rien ne change sans ton appui. Si tu manges trop peu ou si tu perds trop vite, Stedy te prévient. Avec Stedy+, le coach te propose aussi un nouvel objectif d\'après ta balance.'],
  ['Pourquoi la charge proposée a-t-elle changé ?', 'Si c\'est trop dur, elle reste ou baisse. Après une coupure de 10 jours ou plus, tu reprends un peu plus léger, puis tu remontes (ça se coupe dans Réglages, « Pendant la séance »). Quand tu réussis tout, le coach de Stedy+ la monte pour toi. Sans Stedy+, c\'est toi qui la montes : touche-la pendant la séance.'],
  ['Je ne suis pas à la salle aujourd\'hui', 'Avec Stedy+ : Accueil › « Autre séance » › « Chez moi, en voyage ». Dis ce que tu as sous la main, l\'app remplace ce qui n\'est pas faisable. Sans Stedy+ : les circuits guidés gratuits se font partout, sans matériel.'],
  ['Je manque de temps pendant une séance', 'Touche « encore … min » en haut de la séance, puis choisis le temps que tu as. L\'app garde les exercices importants avec moins de séries. La séance compte, et tes charges ne baissent pas.'],
  ['Ma machine n\'a pas la charge proposée', 'Pendant la séance, touche « crans » sous la charge et dis de combien en combien va ta machine. L\'app ne proposera plus que des charges qui existent.'],
  ['Pourquoi l\'accueil dit « repos » ?', 'Tes muscles n\'ont pas fini de récupérer, ou ta semaine est complète. Tu peux t\'entraîner quand même. Pour choisir tes jours : « Mes jours », sous la carte de repos.'],
  ['J\'ai mal pendant un exercice', 'Arrête cet exercice. Touche « Ça fait mal ? », sous les boutons : choisis l\'endroit, et la suite de la séance s\'adapte. Douleur vive ou soudaine, gonflement, perte de force ou fourmillements : consulte un médecin.'],
  ['La machine est prise', 'Touche « Machine prise ? » sous l\'exercice, avant ta première série : l\'app propose les mêmes muscles avec autre chose. Tu peux aussi faire l\'exercice suivant et revenir.'],
  ['Je n\'ai pas le matériel pour un exercice', 'Pendant la séance, « Machine prise ? » ou « Remplacer », sous l\'exercice, propose un exercice qui travaille les mêmes muscles. Pour tout le programme, change ton matériel dans Entraînement › Mon matériel.'],
  ['Où sont mes données ?', 'Sur ton téléphone. Avec un compte, une copie est aussi sauvegardée en ligne. Le cycle n\'y va qu\'avec ton accord ; blessures et maladie restent sur le téléphone. Tes amis ne voient jamais tes charges, ton poids, tes repas ni ton cycle.'],
  ['Mon niveau de force a baissé', 'Il se calcule sur tes 3 derniers mois, il peut donc baisser après une coupure. Blessure, maladie ou vacances : mets ta série en pause depuis « Pas au top, ou pas le temps ? ».'],
  ['Je viens de Strong ou Hevy', 'Exporte ton historique en CSV depuis l\'autre appli, puis dans Profil › Réglages › Compte et données : « Importer », « Importer depuis Strong ou Hevy ». Tout se passe sur ton téléphone, rien n\'est envoyé.'],
  ['Partager mon programme avec un ami', 'Dans Entraînement › Programme : « Partager mon programme », ou « Partager » en ouvrant une de tes séances. Le lien contient les exercices, séries, reps et repos, jamais tes charges ni ton historique. Ton ami choisit d\'en faire son programme ou de juste ajouter les séances.'],
  ['Passer Stedy en anglais', 'Profil › Réglages › Affichage et unités › Langue. Tes propres noms de séances et tes notes restent comme tu les as écrits.'],
  ['Installer Stedy sur mon téléphone', 'Dans le menu du navigateur : « Ajouter à l\'écran d\'accueil » (Safari : bouton Partager). Stedy s\'ouvre alors comme une app, même hors ligne. Sur iPhone, l\'app installée repart de zéro : crée ton compte ou exporte un fichier avant, pour y retrouver tes données.'],
];
/** Le message d'un problème. Le texte reste si on ferme la feuille ou si l'envoi échoue. */
export function openBug() {
  $('#sheet-title').textContent = tr('Signaler un problème');
  $('#sheet-body').innerHTML = `<label class="field"><span>${tr('Que s\'est-il passé ?')}</span><textarea id="bug-txt" data-focus rows="5" maxlength="${NOTE_LEN}" placeholder="${tr('Ex. pendant la séance, le bouton « Série terminée » ne répond plus')}">${esc(UI.bugTxt || '')}</textarea></label>
    <p class="small muted" style="margin:10px 0 0">${tr('Avec ton message partent la version de Stedy et le type de téléphone. Ni ton nom, ni tes données. Pour avoir une réponse, utilise « Nous écrire ».')}</p>
    <button class="primary block" data-action="bug-send" style="margin-top:14px">${tr('Envoyer')}</button>`;
  showSheet();
}
export function helpHTML() {
  return `<div class="faq">${FAQ.map(([q, a]) => `<details><summary><span class="grow">${esc(tr(q))}</span>${ic('chevR', 'chev')}</summary><p>${esc(tr(a))}</p></details>`).join('')}</div>
    <div class="help-acts"><button class="tinted block" data-action="help-contact">${ic('chat')}${tr('Nous écrire')}</button><button class="tinted block" data-action="bug-open">${ic('flag')}${tr('Signaler un problème')}</button></div>
    <p class="small muted help-legal"><a href="conditions.html" target="_blank" rel="noopener">${tr('Conditions d\'utilisation')}</a> · <a href="confidentialite.html" target="_blank" rel="noopener">${tr('Confidentialité')}</a></p>`;
}
