import { natBoot, natif } from './natif.ts';
import { obj3, objetOf, placeObjets } from './objets.ts';
import { ACTIONS_PLUSUI } from './plusui.ts';
import { ACTIONS_CLUBMEET } from './clubmeet.ts';
import { ACTIONS_MEET } from './meet.ts';
import { movesWait, ACTIONS_MOVES } from './moves.ts';
import { reveal } from './micro.ts';
import { ACTIONS_PUSH, pushCalm, pushTidy, pushTry } from './push.ts';
import { ACTIONS_FIND, paintFind } from './find.ts';
import { ACTIONS_XSWAP, preOf, swapIn } from './exswap.ts';
import { ACTIONS_TRAIN, openTrain, trainFind } from './train.ts';
import { ACTIONS_MADE, hidPut, hidSwap } from './made.ts';
import { ACTIONS_RHYTHM } from './rhythm.ts';
import { ACTIONS_AWAY, gearNow } from './away.ts';
import { ACTIONS_REST, comingUp, nextWords, restOn, restTop } from './restbig.ts';
import { ACTIONS_3D, demoSlot, slot3d } from './demo3d.ts';
import { ACTIONS_SHEET, shutsSheet } from './sessheet.ts';
import { enterNext, keepTyping, sheetBack } from './saisie.ts';
import { ACTIONS_PACE, backToEx, inSess, quitExtra, dropSession, markPace, toOpenEx } from './pace.ts';
import { ACTIONS_COMPOSE, hereAny, hereOf, setShown, shownGrams, stageDraw } from './compose.ts';
import { ACTIONS_FOODLOG, keepScan, readCustom, scanOf, trayAdd, trayDraw, trayStart } from './foodlog.ts';
import { ACTIONS_DAY, askAdapt, remindSet, remindTime } from './day.ts';
import { merge3 } from './merge.ts';
import { ACTIONS_STEPS, stepInput, stepsAsk } from './steps.ts';
import { bestNow, repsNow, setTxt } from './live.ts';
import { LANGS, getLang, loadEN, nf, onLang, own, pl, tr } from './i18n.ts';
import { AFTER, SUBS, TABS, TAB_ORDER, tabRank } from './consts.ts';
import { ACTIONS_AMIS, addSessionPhoto, sumPhotoFeed, sumPhotoPick } from './amis.ts';
import { CARDIO, CARDIO_LV, CARDIO_MODES, cardioPlan, cardioTemplate, cdGo, cdPause, cdRaw, cdSkip, cdStop, clampStage, finishCardio, setTrack, stageLabel, stageMinutes, stageTxt, startStage, timelineHTML, tplDuration, trackBlocks, trackOf, sameTrack, cardioSplit, cdResume, cdCut, runOn, runOpen, trackFor, cdName } from './cardio.ts';
import { ACTIONS_CARDS_LAZY, cardChange, openCard } from './cardsLazy.ts';
import { noNeck } from './focus.ts';
import { ACTIONS_CARE, ACTIONS_NECK, NECK_NO, careLoad, neckAsk, neckAsked, neckNo, neckShut, sickOn } from './care.ts';
import { CLOUD, CloudError, cloudMsg, cloudPushScores, cloudPushSummary, cloudState, cloudUser, dropLost, resetOnline, isPosted } from './cloud.ts';
import { ACTIONS_CLUBS } from './clubs.ts';
import { ACTIONS_DEFIS } from './defis.ts';
import { ACTIONS_CLUBLOOK } from './clublook.ts';
import { ACTIONS_RECAP } from './clubrecap.ts';
import { ACTIONS_GUEST, pairChange } from './guest.ts';
import { timed, $, PLACES, actsOf, addDays, APP_VERSION, avg7, BU, bwk, bwN, bwT, bwv, capacityOf, CATALOG, convertLoads, daysBetween, defaults, distK, dk, DU, equipPickHTML, esc, equipSet, exerciseSetup, exFiltersHTML, exListHTML, fits, equipTxt, fday, fmtDate, foodStatus, forgetLocal, gear, groupOf, haveToggle, kg, LEN, mealsOf, MODELS, muscleBadge, newExercise, nextTemplate, norm, pickWho, num, nutritionAdvice, phoneImperial, setUnits, openCustomEx, openExPicker, openGear, openPlates, placeDefaults, placeOf, PLATES, PLATES_LB, platesList, RESTORED, round1, round2, S, save, saveCustomEx, setKcal, setPerWeek, setS, smooth, SWAP_RESET, tplById, U, UI, uid, weightStatus, summarySession, dbGear, catalogOf, onePair, addToRotation, moveRotation, setRotation, pickedTxt, againFrom, neckEx } from './core.ts';
import { ACTIONS_CYCLE, CY, cyPeriods, cyc, periodStart } from './cycle.ts';
import { errorsBoot, logAppError, sendBugNote } from './errors.ts';
import { ACTIONS_FEEDLIFE, findPost, refreshPost, setPostPhoto } from './feedlife.ts';
import { ACTIONS_FEEL } from './feel.ts';
import { ACTIONS_FRIENDS, accountChange, gateNeeded, onlineBoot, renderGate, unpostSession } from './friends.ts';
import { ambient, mountLumi } from './fx.ts';
import { SLOTS, foundTxt, lumi, mealListHTML, slotNow } from './home.ts';
import { keepOldRank, levelKeep, oldRankBadge, onlineLevel } from './level.ts';
import { ACTIONS_MAMA, mamaChange, mamaFlag, mamaEnter, mamaBoot, mamaFresh, mamaHold, mamaLeave, mamaSetDate, postOf, pregOf, mamaAlertHero, mamaRestHero, mamaNoGoal, mamaSoft, setNursing } from './mama.ts';
import { actKcal, addMeal, addMeals, lookupBarcode, openActivity, openCustomMeal, openMealSheet, openPortion, openScanner, openSnacks, mealTitle, refreshActDay, refreshActivity, refreshPortion, saveActivity, typePortionGrams, portionNums } from './nutrition.ts';
import { ACTIONS_PERIOD } from './period.ts';
import { swapRank, DAILY, EQUIPS, GOALS, LEVELS, advisedNutrition, applyPlan, cueOf, kcalWhy, nutritionFor, profileOf, recompChoiceHTML, setBands, setEquip, tplMinutes, weightGoalFor, noteOf, minHealthyKg, kcalFloor, myOwn } from './plan.ts';
import { ACTIONS_OBPLAN, floorTxt, goalFloor, goalMonths, goalReset, mineConvert, mineHTML, mineOk, minePick, mineRead, mineTemplates, obExRows, obSteps, obTemplates, readTarget } from './obplan.ts';
import { gpsStop } from './gps.ts';
import { ACTIONS_MT } from './mealtext.ts';
import { ACTIONS_OUT, showOuting } from './outing.ts';
import { ACTIONS_BACK, askFlow } from './flowback.ts';
import { ACTIONS_NEWS, NEWS_N } from './news.ts';
import { ACTIONS_LIFTS, goalsBack } from './lifts.ts';
import { ACTIONS_CIRC } from './circuits.ts';
import { ACTIONS_SKILL } from './skills.ts';
import { ACTIONS_LEARN } from './learn.ts';
import { ACTIONS_WATER } from './water.ts';
import { ACTIONS_QTY, moveDish, pickFood, typeQty } from './qty.ts';
import { ACTIONS_FOODDAY, foodRated, openSlot } from './foodday.ts';
import { ACTIONS_TOOLS, mxInput } from './tools.ts';
import { ACTIONS_REC, recInput } from './recipes.ts';
import { ACTIONS_HIST, edSheet, histPick, redoRecords, edLeave } from './histedit.ts';
import { ACTIONS_COMEBACK, offerFull, setEase } from './comeback.ts';
import { ACTIONS_OFF, offDate, offLeave, offPick, offSheet, offTyped } from './offapp.ts';
import { ACTIONS_PROG } from './proglib.ts';
import { ACTIONS_THEME } from './theme.ts';
import { TRIAL_DAYS, ACTIONS_PLUS, roomFor, plusAsk, plusHello, plusNudge, plusOn, plusSoon, trialStart } from './plus.ts';
import { ACTIONS_MENU } from './menu.ts';
import { ACTIONS_DISHES, pkInput } from './dishes.ts';
import { ACTIONS_SPEND } from './spend.ts';
import { ACTIONS_AIM, aimTyped } from './aim.ts';
import { ACTIONS_REVIEW } from './review.ts';
import { ACTIONS_COMPARE } from './compare.ts';
import { ACTIONS_FOCUS, ACTIONS_MVPRIO, focusOb } from './focusview.ts';
import { ACTIONS_FLOW, FL, openFlow } from './flow.ts';
import { ACTIONS_MOB, holdBlocks } from './mobility.ts';
import { ACTIONS_WARM } from './sesswarm.ts';
import { ACTIONS_IMPORT, openImport } from './importcsv.ts';
import { ACTIONS_PROFILE, onAvFile, watchAvatars } from './profile.ts';
import { weekSheet, PDB, PTABS, historyListHTML, PHOTOS, compressPhoto, isPhoto, loadPhotos, openStatList, openExPeek, openExSheet, openMeasures, openSession, saveMeasures, setPhotos, switchRecap } from './progress.ts';
import { ACTIONS_PUBLIC } from './public.ts';
import { pauseOn, pauseSet } from './rank.ts';
import { canRerender, countUp, fitTitle, landOn, render, repaintColors, switchPart, subNow, pageKey, PAGES, SCROLL } from './render.ts';
import { stepW, tplLoad, loadTxt, TECH_PLUS, CELEB, begun, chainOf, closeCeleb, finishSession, levelAfter, logOutcome, openMemo, openSetEdit, roundTo, sessionEnough, sessionItem, setEditHTML, setWeight, startFree, startSession, streak, streakAfter, takeSuggested, uniOf, upLoad, downLoad, freeVariant, partOf, startNow, settleItems, liveW, sugFor, deloadOn, dropNow, dropLine, addedNew, czKeep, failSays } from './session.ts';
import { downloadReminders, openBug, openData, xSummary, undoable } from './settings.ts';
import { shareSend, shareSession } from './share.ts';
import { ACTIONS_SOCIAL, handleIncoming, incomingFromUrl, social } from './social.ts';
import { csvExport, openMuscle } from './stats.ts';
import { cloudWipeData, forgetSync, photoForget, photoSync, importState, undoImport } from './sync.ts';
import { SH, backToRest, restNow, hideToast, T, setSheetExit, applyTheme, buzz, closeSheet, fitStep, ic, kbWatch, keepAwake, openChoices, openStepper, renderStep, stepAsk, stepClear, restWords, restoreRest, shiftTimer, showSheet, srSay, startRest, stopTimer, themeTxt, watchHeadings, toast, unfold, setModal, announceRest, sheetAt } from './ui.ts';
import type { Ev } from './types.ts';

/* Stedy · main.ts : Présentation, actions (data-action) et démarrage de l'app.
   Module ES : il importe ce qu'il utilise des autres fichiers de js/ (point d'entrée : js/app.ts). */

/* ---------------- Démarrage guidé ----------------
   Lumi pose 6 questions (objectif, toi, niveau, matériel, cardio, rythme) et construit le programme, les calories,
   les protéines et l'objectif de poids (js/plan.ts). On relance le même parcours depuis Profil
   (« Refaire mon programme ») : les réponses sont pré-remplies. */
export const OB_STEPS = ['hello', 'goal', 'you', 'level', 'equip', 'cardio', 'rhythm', 'plan'];
/** Brouillon des réponses, pré-rempli avec ce qu'on sait déjà. */
export function obDraft() {
  const p = profileOf(), last = [...S.weights].sort((a, b) => a.date.localeCompare(b.date)).pop();
  // v0.10.266 : on part de l'objectif du moment, cardio en complément compris (« L'adapter » remettait l'ancien nombre de séances)
  const pw = S.settings.perWeek || 3, tot = (n) => n + (p.cardio === 'add' ? cardioSplit({ ...p, days: n }).cardio : 0), days = S.onboarded ? [2, 3, 4, 5, 6].sort((a, b) => Math.abs(tot(a) - pw) - Math.abs(tot(b) - pw))[0] : p.days;
  return { name: S.settings.name || '', goal: p.goal, sex: p.sex, age: p.age, height: p.height, weight: last?.kg ?? null,
    level: p.level, equip: p.equip, bands: p.bands, bench: p.bench, kb: p.kb, pbar: p.pbar, place: placeOf(p), bulk: !!p.bulk, days, minutes: p.minutes, daily: p.daily || 'sit', goalKg: null, months: 6,
    // jamais choisi : rien par défaut, le choix est proposé selon l'objectif (voir obCardio)
    cardio: S.settings.profile?.cardio || null, cardioAct: p.cardioAct || 'walk', cardioLv: p.cardioLv ?? 0, cardioDays: p.cardioDays || 1, renfoN: S.settings.profile?.renfoN ?? null, focus: p.focus || null,
    // cycle menstruel (js/cycle.ts) : proposé si « Femme » ; null = pas encore répondu
    cycle: S.cycle?.on ? S.cycle.mode || 'natural' : S.cycle?.asked ? 'off' : null, lastPeriod: cyPeriods().slice(-1)[0]?.s || '',
    plen: S.cycle?.plen || CY.plen, len: S.cycle?.len || CY.len, due: S.cycle?.on && S.cycle.mode === 'preg' ? S.cycle.preg?.due || '' : '', ...obPost() };
}
/** v0.10.280 · Présentation refaite : la naissance déjà notée se revoit (la fiche affichait « Voie basse » à une femme césarisée). Jamais après une grossesse arrêtée, ni la naissance d'un aîné. */
function obPost() {
  const P: any = S.cycle?.post; if (!P || P.loss || (P.birth && daysBetween(P.birth, dk()) > 280 && S.cycle.mode !== 'post')) return {};
  return { birth: P.birth || '', csec: P.csec == null ? null : P.csec ? '1' : '0', breast: P.breast == null ? null : P.breast ? '1' : '0' };
}
export const obSay = {
  hello: 'Moi c\'est Lumi, ton coach. Choisis ton point de départ, tout se change ensuite.',
  goal: 'On commence par le plus important : qu\'est-ce que tu veux ?',
  you: 'Quelques repères pour calculer tes calories et ton objectif de poids. Rien ne quitte ton téléphone.',
  youC: 'Quelques repères pour calculer tes calories et ton objectif de poids. Tes amis n\'en voient rien.',   // avec un compte, les données y sont sauvegardées
  level: 'Pour choisir des exercices à ta portée et le bon nombre de séries.',
  equip: 'Je ne te proposerai que des exercices que tu peux vraiment faire.',
  cardio: 'Le cardio complète la muscu : le cœur, le souffle, et des calories en plus. Quelle place lui donner ?',
  mine: 'Garde tes exercices et ton ordre. Moi, je retiens tes charges et tes repos.',
  rhythm: 'Sois réaliste : un rythme tenu vaut mieux qu\'un rythme rêvé.',
  plan: 'Voilà ton plan ! Tout se modifie ensuite dans Profil.',
};
/** Place du cardio : celle choisie, sinon une proposition selon l'objectif (perdre du gras ou rester en forme : en complément). */
export const obCardio = (d) => (d.own ? 'none' : null) || d.cardio || (d.goal === 'fat' || d.goal === 'fit' ? 'add' : 'none');
export const obProfile = (d) => ({ goal: d.goal, sex: d.sex, age: d.age, height: d.height, weight: d.weight, level: d.level, equip: d.equip, bands: d.bands, bench: d.bench, kb: d.kb, pbar: d.pbar, place: placeOf(d), bulk: !!d.bulk, days: d.days, minutes: d.minutes, daily: d.daily,
  cardio: obCardio(d), cardioAct: d.cardioAct, cardioLv: d.cardioLv, cardioDays: d.cardioDays, renfoN: d.renfoN ?? null, focus: ['', 'care'].includes(neckShut(d)) ? d.focus || null : noNeck(d.focus) });   // v0.10.318 : cou choisi puis « Enceinte » répondu : pas de cou dans le programme
export function obChoice(key, val, cur, html) { return `<button class="ob-choice ${cur === val ? 'on' : ''}" data-action="ob-set" data-k="${key}" data-v="${esc(val)}">${html}${cur === val ? `<span class="ob-tick">${ic('check')}</span>` : ''}</button>`; }
/** v0.9.99 · Après une pesée : la moyenne sur 7 jours, pour qu'une pesée isolée ne fasse pas paniquer. */
export function weighToast(d, before) {
  // v0.10.252 · première pesée après deux semaines sans : un seul chiffre ne dit pas grand-chose (retour de vacances)
  const now = S.weights.find((w) => w.date === d), last = S.weights.filter((w) => w.date < d).sort((x, y) => y.date.localeCompare(x.date))[0];
  if (now && last && daysBetween(last.date, d) >= 14 && Math.abs(now.kg - last.kg) >= 0.8 && !mamaNoGoal()) return tr('Pesée enregistrée. Après une pause, une partie de l\'écart est souvent de l\'eau : pèse-toi encore dans une semaine.');
  const a = avg7(d);
  if (before == null || a == null || S.weights.filter((w) => w.date >= addDays(d, -6) && w.date <= d).length < 2) return tr('Pesée enregistrée');
  const dd = a - before, r1 = (v) => kg(Math.round(bwv(v) * 10) / 10);   // une décimale : 79,0 kg, pas 78,98
  return `${tr('Pesée enregistrée · moyenne 7 jours : {v}', { v: `${r1(a)}\u00a0${BU()}` })}${Math.abs(dd) >= 0.05 ? ` (${dd > 0 ? '+' : '−'}${r1(Math.abs(dd))})` : ''}`;
}
/** À la butée des calories : rappeler qu'on peut toujours régler ses calories à la main (Profil › Mon plan, sans limite). */
export function manualHint(n) {
  if (n.under) return tr('Un médecin ou un diététicien te conseille autre chose ? Tes calories se règlent à la main dans Profil.');
  if (n.red) return tr('Ton médecin te conseille autre chose ? Tu peux régler tes calories à la main dans Profil.');
  if (n.minor) return tr('Un médecin ou un diététicien te conseille autre chose ? Tes calories se règlent à la main dans Profil.');
  if (n.dir > 0) return tr('Besoin de plus (métier physique, sport intense) ? Tu peux régler tes calories à la main dans Profil.');
  return tr(n.obese ? 'Un médecin t\'accompagne et te conseille moins ? Tu peux régler tes calories à la main dans Profil.'
    : 'Un médecin te suit et te conseille moins ? Tu peux régler tes calories à la main dans Profil.');
}
/** « Ton cycle » dès 60 ans : seulement Ménopause et Pas maintenant (les autres choix restent dans Profil › Cycle, et ce qui est déjà choisi reste affiché). */
const cyHide = (v, d) => +d.age >= 60 && d.cycle !== v && v !== 'meno' && v !== 'off';
const OB_OBJ: Record<string, string> = { muscle: 'halteres', fat: 'course', fit: 'mobilite', strength: 'barre' };
export function obStepHTML(step, d) {
  // v0.10.389 : deux portes d'entrée ; le coach d'abord, en grand
  if (step === 'hello') return `<div class="ob-doors">
      <button class="primary ob-door" data-action="ob-coach"><span class="ob-door-ic">${ic('zap')}</span><span class="grow"><b>${tr('Créer mon programme')}</b><small>${tr('Avec Lumi : 6 questions, et tout est prêt.')}</small></span>${ic('chevR', 'chev')}</button>
      <button class="card ob-door ob-door2" data-action="ob-own"><span class="ob-door-ic">${ic('copy')}</span><span class="grow"><b>${tr('J\'ai déjà mon programme')}</b></span>${ic('chevR', 'chev')}</button></div>`;
  if (step === 'goal') return `<div class="ob-grid">${Object.entries<any>(GOALS).map(([k, g]) => obChoice('goal', k, d.goal, `${obj3(OB_OBJ[k], 'ob-o3')}<b>${tr(g.name)}</b>`)).join('')}</div>
    <p class="ob-note">${esc(tr(GOALS[d.goal].desc))}</p>`;
  if (step === 'you') return `<div class="ob-form">
      <input id="ob-name" aria-label="${tr('Ton prénom ou pseudo')}" maxlength="20" placeholder="${tr('Ton prénom ou pseudo')}" value="${esc(d.name)}" autocomplete="nickname">
      <div class="seg mini portion-mode ob-seg" role="group" aria-label="${tr('Sexe')}">${[['m', 'Homme'], ['f', 'Femme'], ['x', 'Autre']].map(([v, l]) => `<button class="${d.sex === v ? 'on' : ''}" data-action="ob-set" data-k="sex" data-v="${v}">${tr(l)}</button>`).join('')}</div>
      <div class="grid2 ob-body">
        <label class="field"><span>${tr('Âge')}</span><input id="ob-age" type="number" inputmode="numeric" min="12" max="99" placeholder="${tr('ans')}" value="${d.age ?? d.ageOff ?? ''}"></label>
        <label class="field"><span>${getLang() === 'en' ? 'Height' : 'Taille'}</span>${LEN() === 'in' ? (() => { const h = d.height ?? d.hOff, t = h ? Math.round(h / 2.54) : null; return `<div class="ob-ftin"><input id="ob-ft" type="number" inputmode="numeric" min="4" max="7" placeholder="ft" aria-label="${tr('Pieds')}" value="${t != null ? Math.floor(t / 12) : ''}"><input id="ob-in" type="number" inputmode="numeric" min="0" max="11" placeholder="in" aria-label="${tr('Pouces')}" value="${t != null ? t % 12 : ''}"></div>`; })() : `<input id="ob-height" type="number" inputmode="numeric" min="120" max="230" placeholder="cm" value="${d.height ?? d.hOff ?? ''}">`}</label>
        <label class="field"><span>${tr('Poids')}</span><input id="ob-weight" type="number" inputmode="decimal" step="0.1" min="${Math.round(bwv(30))}" max="${Math.round(bwv(250))}" placeholder="${BU()}" value="${d.weight != null ? round1(bwv(d.weight)) : ''}"></label>
        <label class="field"><span>${tr('Poids visé (facultatif)')}</span><input id="ob-target" type="text" inputmode="decimal" autocomplete="off" enterkeyhint="done" placeholder="${BU()}" value="${d.goalPick && d.goalKg != null ? bwN(d.goalKg) : ''}"></label>
      </div>
      <button class="plain ob-unit" data-action="ob-units" data-v="${BU() === 'lb' ? 'm' : 'i'}">${tr(BU() === 'lb' ? 'Unités : livres et pieds.' : 'Unités : kilos et centimètres.')} <u>${tr('Changer')}</u></button>
      <p class="ob-note">${tr('Le sexe, l\'âge et la taille affinent le calcul des calories ; tu peux les laisser vides.')}</p>
      ${d.sex === 'f' ? `<div class="ob-lab">${tr('Ton cycle')}</div>
      <div class="chips ob-chips">${[['natural', 'Règles naturelles'], ['hormonal', 'Contraception hormonale'], ['preg', 'Enceinte'], ['post', 'Jeune maman'], ['meno', 'Ménopause'], ['off', 'Pas maintenant']].map(([v, l]) => `<button class="chip ${d.cycle === v ? 'on' : ''}" data-action="ob-set" data-k="cycle" data-v="${v}"${cyHide(v, d) ? ' hidden' : ''}>${tr(l)}</button>`).join('')}</div>
      ${d.cycle === 'natural' || d.cycle === 'hormonal' ? `<label class="field ob-period"><span>${tr('Début de tes dernières règles (si tu t\'en souviens)')}</span><input id="ob-period" type="date" max="${dk()}" min="${addDays(dk(), -90)}" value="${esc(d.lastPeriod || '')}"></label>` : ''}
      ${d.cycle === 'preg' ? `<label class="field ob-period"><span>${tr('Date prévue de l\'accouchement')}</span><input id="ob-due" type="date" min="${dk()}" max="${addDays(dk(), 287)}" value="${esc(d.due || '')}"></label>` : ''}
      ${d.cycle === 'post' ? `<label class="field ob-period"><span>${tr('Date de l\'accouchement')}</span><input id="ob-birth" type="date" max="${dk()}" min="${addDays(dk(), -730)}" value="${esc(d.birth || '')}"></label>
        <div class="ob-lab">${tr('L\'accouchement')}</div><div class="chips ob-chips">${[['0', 'Voie basse'], ['1', 'Césarienne']].map(([v, l]) => `<button class="chip ${d.csec === v ? 'on' : ''}" data-action="ob-set" data-k="csec" data-v="${v}">${tr(l)}</button>`).join('')}</div>
        <div class="ob-lab">${tr('Tu allaites ?')}</div><div class="chips ob-chips">${[['1', 'Oui'], ['0', 'Non']].map(([v, l]) => `<button class="chip ${d.breast === v ? 'on' : ''}" data-action="ob-set" data-k="breast" data-v="${v}">${tr(l)}</button>`).join('')}</div>` : ''}
      ${d.cycle === 'natural' ? `<div class="ob-cy-steps">
        <div><span>${tr('Durée des règles')}</span><span class="ob-step"><button class="icon" data-action="ob-cy" data-k="plen" data-d="-1" aria-label="${tr('Durée des règles')}${tr(' :')} ${tr('Un jour de moins')}">${ic('minus')}</button><b>${d.plen}<small> ${tr('j')}</small></b><button class="icon" data-action="ob-cy" data-k="plen" data-d="1" aria-label="${tr('Durée des règles')}${tr(' :')} ${tr('Un jour de plus')}">${ic('plus')}</button></span></div>
        <div><span>${tr('Cycle habituel')}</span><span class="ob-step"><button class="icon" data-action="ob-cy" data-k="len" data-d="-1" aria-label="${tr('Cycle habituel')}${tr(' :')} ${tr('Un jour de moins')}">${ic('minus')}</button><b>${d.len}<small> ${tr('j')}</small></b><button class="icon" data-action="ob-cy" data-k="len" data-d="1" aria-label="${tr('Cycle habituel')}${tr(' :')} ${tr('Un jour de plus')}">${ic('plus')}</button></span></div>
      </div><p class="ob-note">${tr('Une estimation suffit : Stedy apprend ensuite de tes vrais cycles.')}</p>` : ''}
      <p class="ob-note">${tr(d.cycle && d.cycle !== 'off' ? 'Stedy adaptera ta séance à ton ressenti, t\'aidera pour le fer et l\'assiette, et te signalera ce qui mérite un médecin. Données de santé : elles ne quittent pas ton téléphone sans ton accord.' : 'Facultatif : Stedy peut tenir compte de ton cycle (séance du jour, assiette, signaux de santé). Modifiable dans Profil.')}</p>` : ''}</div>`;
  if (step === 'level') return `<div class="ob-list">${Object.entries<any>(LEVELS).map(([k, l]) => obChoice('level', k, d.level, `<span class="grow"><b>${tr(l.name)}</b><small>${tr(l.sub)}</small></span>`)).join('')}</div>`;
  if (step === 'equip') return `${Object.entries({ gym: 'poulie', home: 'maison', bw: 'barrefixe' }).reduce((h, [k, o]) => h.replace(`data-v="${k}">${ic(PLACES[k].icon)}`, `data-v="${k}">${obj3(o, 'ob-p3')}`), equipPickHTML(d, 'ob-place', 'ob-have'))}${obDumbbells(d)}`;   // v0.10.4 : le lieu, puis ce qu'on a
  if (step === 'mine') return mineHTML(d);   // v0.10.201 : « J'ai déjà mon programme »
  if (step === 'cardio') {
    const mode = obCardio(d), act = CARDIO[d.cardioAct] ? d.cardioAct : 'walk', pf = obProfile(d);
    const plan = cardioPlan(pf), gentle = capacityOf(pf).gentle;
    return `<div class="ob-form">
      <div class="ob-list compact">${Object.entries<any>(CARDIO_MODES).map(([k, m]) => obChoice('cardio', k, mode, `<span class="grow"><b>${tr(m.name)}</b><small>${tr(m.sub)}</small></span>`)).join('')}</div>
      ${mode === 'none' ? `<p class="ob-note">${tr('Tu pourras en ajouter plus tard : Entraînement › Programme › Nouvelle séance › Cardio.')}</p>` : `
      <div class="ob-lab">${tr('Ton activité')}</div>
      <div class="ob-acts">${Object.entries<any>(CARDIO).map(([k, a]) => `<button class="ob-act ${act === k ? 'on' : ''}" data-action="ob-set" data-k="cardioAct" data-v="${k}">${ic(a.icon)}<b>${esc(tr(a.name))}</b><small>${esc(tr(a.sub))}</small></button>`).join('')}</div>
      <div class="ob-lab">${tr('Ta forme en cardio')}</div>
      <div class="ob-list compact">${CARDIO_LV.map((l, i) => obChoice('cardioLv', String(i), String(d.cardioLv ?? 0), `<span class="grow"><b>${tr(l.name)}</b><small>${tr(l.sub)}</small></span>`)).join('')}</div>
      ${mode === 'add' ? `<div class="ob-lab">${tr('Séances de cardio par semaine')}</div><div class="chips ob-chips">${(+d.days >= 6 ? [1] : [1, 2]).map((n) => `<button class="chip ${(d.cardioDays || 1) === n || +d.days >= 6 ? 'on' : ''}" data-action="ob-set" data-k="cardioDays" data-v="${n}">${n}</button>`).join('')}</div>` : ''}
      <p class="ob-note">${plan.length ? `${plan.map((c) => `${esc(tr(trackOf(c.track).name))} (${stageMinutes(c.track, c.stage)} min)`).join(' · ')}. ` : ''}${tr('La durée monte palier par palier, à ton rythme : tu dis si c\'était facile ou trop dur.')}${CARDIO[act].machine ? ' ' + tr('Il faut la machine : à la salle, ou chez toi.') : ''}${CARDIO[act].impact && gentle ? ' ' + tr('Sport à impact : on commence tout doucement.') : ''}</p>`}
    </div>`;
  }
  if (step === 'rhythm') {
    const mode = obCardio(d), sp = cardioSplit(obProfile(d));
    return `<div class="ob-form">
      <div class="ob-lab">${tr(mode === 'main' ? 'Séances par semaine (cardio et renforcement)' : mode === 'add' ? 'Séances de muscu par semaine' : 'Séances par semaine')}</div><div class="chips ob-chips fill">${[2, 3, 4, 5, 6].map((n) => `<button class="chip ${d.days === n ? 'on' : ''}" data-action="ob-set" data-k="days" data-v="${n}">${n}</button>`).join('')}</div>
      ${mode === 'main' && d.days >= 3 && !d.own ? `<div class="ob-lab">${tr('Dont renforcement')}</div><div class="chips ob-chips">${[1, 2].map((n) => `<button class="chip ${sp.renfo === n ? 'on' : ''}" data-action="ob-set" data-k="renfoN" data-v="${n}">${n}</button>`).join('')}</div><p class="ob-note">${tr('Pour la santé, 2 par semaine sont conseillées.')}</p>` : ''}
      ${d.own ? '' : `<div class="ob-lab">${tr('Temps par séance')}</div><div class="chips ob-chips fill">${[30, 45, 60, 75].map((n) => `<button class="chip ${d.minutes === n ? 'on' : ''}" data-action="ob-set" data-k="minutes" data-v="${n}">${n} min</button>`).join('')}</div>`}
      <p class="ob-note">${d.own ? tr(pl(mineTemplates(d).length) ? 'Tes {n} séances s\'enchaînent dans l\'ordre, quel que soit le jour.' : 'Ta séance revient à chaque fois.', { n: mineTemplates(d).length }) : mode === 'main' ? (sp.renfo ? tr(pl(sp.cardio) ? '{n} séances de cardio et {r} de renforcement (30 min, tout le corps) pour garder ton muscle.' : '{n} séance de cardio et {r} de renforcement (30 min, tout le corps) pour garder ton muscle.', { n: sp.cardio, r: sp.renfo }) : tr(pl(sp.cardio) ? '{n} séances de cardio.' : '{n} séance de cardio.', { n: sp.cardio }))
        : `${tr(d.days <= 3 ? 'Des séances complètes (full body) : tout le corps à chaque fois.' : d.days === 4 ? 'Haut et bas du corps en alternance.' : d.days === 5 ? 'Haut du corps, bas du corps, puis pousser (push), tirer (pull), jambes (legs).' : 'Pousser (push), tirer (pull), jambes (legs), deux fois chacun.')}${mode === 'add' ? ' ' + tr(pl(sp.cardio) ? 'Plus {n} séances de cardio : {t} par semaine en tout.' : 'Plus {n} séance de cardio : {t} par semaine en tout.', { n: sp.cardio, t: d.days + sp.cardio }) : ''}`}${mode !== 'none' ? ' ' + tr('Le temps par séance limite aussi la durée du cardio.') : ''}</p>
      <div class="ob-lab">${tr('Ta journée, hors sport')}</div>
      <div class="ob-list compact">${Object.entries<any>(DAILY).map(([k, l]) => obChoice('daily', k, d.daily, `<span class="grow"><b>${tr(l.name)}</b><small>${tr(l.sub)}</small></span>`)).join('')}</div>
      <p class="ob-note">${tr('Tes autres sports (foot, course, vélo…) se notent le jour même dans Nutrition : ils s\'ajoutent à tes calories de ce jour-là.')}</p></div>`;
  }
  // plan : le récap de ce qui sera créé
  const pf = obProfile(d), w = d.weight;
  const tpls = obTemplates(d);
  const g = GOALS[d.goal];
  const wg = w ? weightGoalFor(pf, w, d.months) : null;
  if (w && d.goalKg == null) d.goalKg = wg.kg;
  const rate = w ? round1((d.goalKg - w) / d.months) : null;   // kg par mois réellement visés
  const n = w ? nutritionFor(pf, w, rate) : null;
  const end = addDays(dk(), Math.round(d.months * 30.4));
  // butée des calories : le bouton qui irait au-delà est grisé ; l'appuyer secoue le chiffre (d.bump, une seule fois)
  // v0.9.61 : bloqué seulement si on s'éloigne encore du poids actuel ; au-delà de la butée (durée raccourcie), on peut toujours revenir
  const stuck = (dl) => !!w && dl < 0 && d.goalKg + dl < goalFloor(d) - 0.05 || !!w && g.dir !== 0 && Math.abs(round1(d.goalKg + dl) - w) > Math.abs(d.goalKg - w) && nutritionFor(pf, w, round1((round1(d.goalKg + dl) - w) / d.months)).capped;
  const bump = d.bump; d.bump = 0;
  const mamaOb = d.sex === 'f' && (d.cycle === 'preg' || d.cycle === 'post');   // v0.10.168 : « Enceinte » touché puis « Homme » : plan normal   // v0.9.90 : enceinte ou jeune maman : ni déficit ni objectif de perte affichés
  const limTxt = !n || n.zone === 'ok' ? '' : n.zone === 'max'
    ? `<p class="ob-limit max">${ic('lock')}<span><b>${tr('Limite atteinte.')}</b> ${n.under ? tr(n.minor ? 'Ton poids est déjà dans la zone de ton âge : Stedy ne propose pas de perte de poids. Construis plutôt du muscle, à calories stables ou en légère hausse.' : 'Ton poids est déjà bas pour ta taille : Stedy ne propose pas de perte de poids. Construis plutôt du muscle, à calories stables ou en légère hausse.') : n.red ? tr('Pas de règles depuis plus de 3 mois : ça peut arriver quand on ne mange pas assez pour ce qu\'on dépense. Stedy ne baisse pas tes calories tant que c\'est le cas, et t\'invite à en parler à un médecin.') : n.minor ? tr('Avant 18 ans, Stedy reste dans la zone conseillée : ton corps grandit encore et a besoin de cette énergie.') : n.dir < 0 ? tr(n.obese ? 'Stedy ne descend pas sous {k} kcal par jour : perdre plus d\'environ 1 kg par semaine se fait avec un suivi médical.' : 'Stedy ne descend pas sous {k} kcal par jour : en dessous, tu perdrais plus de muscle et tu manquerais d\'énergie.', { k: nf(n.lo) }) : tr('Stedy ne va pas au-delà de {k} kcal par jour : au-delà, c\'est surtout du gras.', { k: nf(n.hi) })}${n.capped ? ` ${tr('À ce rythme, l\'objectif ne sera pas atteint en {m} mois : allonge la durée ou rapproche l\'objectif.', { m: d.months })}` : ''}
      <span class="ob-manual">${manualHint(n)}</span></span></p>`
    : `<p class="ob-limit warn">${ic('info')}<span>${n.dir < 0 ? `<b>${tr('Moins de calories que conseillé.')}</b> ${tr('Faim, fatigue et perte de muscle deviennent plus probables : à tenir sur une courte période.')}` : `<b>${tr('Plus de calories que conseillé.')}</b> ${tr('Tu prendras davantage de gras avec le muscle.')}`}</span></p>`;
  if (d.openTpl === undefined) d.openTpl = 0;   // v0.10.391 : la première séance s'ouvre seule, on voit tout de suite ses exercices
  return `<div class="ob-plan">
    ${capacityOf(pf).senior ? `<p class="ob-note ob-doc">${ic('heart')}<span>${tr('Tension, cœur ou chute récente ? Parles-en à ton médecin avant de commencer.')}</span></p>` : ''}
    <div class="ob-sec"><div class="ob-lab">${tr('{n} séances par semaine', { n: d.own ? d.days : tpls.length })} · ${esc(tr(d.kb && d.equip !== 'home' && placeOf(d) === 'home' ? 'Kettlebell et poids du corps' : EQUIPS[d.equip].name).toLowerCase())}</div>
      ${tpls.map((t, i) => (t.cardio ? `<button class="ob-tpl ${d.openTpl === i ? 'open' : ''}" data-action="ob-tpl" data-i="${i}" aria-expanded="${d.openTpl === i}">${obj3(objetOf(t, tpls), 'ob-t3')}<span class="grow"><b>${esc(tr(t.name))}</b><small>${tr('cardio')} · ${stageLabel(t.cardio)} · ${tplDuration(t)} min</small></span><span class="mrow"><span class="cd-ic sm">${ic(CARDIO[trackOf(t.cardio.track).act].icon)}</span></span>${ic('chevR', 'chev')}</button>
        ${d.openTpl === i ? `<div class="ob-exs"><div><span class="grow">${esc(stageTxt(t.cardio.track, t.cardio.stage))}</span></div>${timelineHTML(trackBlocks(t.cardio.track, t.cardio.stage))}</div>` : ''}`
        : `<button class="ob-tpl ${d.openTpl === i ? 'open' : ''}" data-action="ob-tpl" data-i="${i}" aria-expanded="${d.openTpl === i}">${obj3(objetOf(t, tpls), 'ob-t3')}<span class="grow"><b>${esc(tr(t.name))}</b><small>${tr(pl(t.exercises.length) ? '{n} exercices' : '{n} exercice', { n: t.exercises.length })} · ~${Math.round(tplMinutes(t.exercises) / 5) * 5} min</small></span><span class="mrow">${[...new Set<any>(t.exercises.map((x) => groupOf(x.name)).filter(Boolean))].slice(0, 4).map((gr) => muscleBadge(gr, 22)).join('')}</span>${ic('chevR', 'chev')}</button>
        ${d.openTpl === i ? obExRows(t, d) : ''}`)).join('')}
      ${d.own ? `<p class="ob-note">${tr('Touche une séance pour la voir.')}</p>` : tpls.some((t) => !t.cardio) ? `<p class="ob-note">${tr('{x} : {y}', { x: esc(tr(LEVELS[d.level].name)), y: tr(d.level === 'adv' ? '3 à 4 séries, barres et haltères d\'abord' : d.level === 'mid' ? '3 séries' : d.equip === 'gym' ? '2 à 3 séries, machines et mouvements simples' : '2 à 3 séries, mouvements simples') })} · ${((L) => { const a = Math.min(...L), b = Math.max(...L); return a === b ? tr('{n} exercices par séance', { n: a }) : tr('{a} à {b} exercices par séance', { a, b }); })(tpls.filter((t) => !t.cardio && t.exercises.length).map((t) => t.exercises.length))}${d.goal === 'strength' ? ' · ' + tr('force : séries courtes et longs repos sur les gros mouvements') : ''}. ${tr('Touche une séance pour la voir, un exercice pour le changer.')}</p>` : `<p class="ob-note">${tr('Touche une séance pour la voir.')}</p>`}</div>
    ${focusOb(d)}
    ${(() => { const K = S.onboarded ? myOwn().filter((t) => !t.cardio || !tpls.some((x) => x.cardio?.track === t.cardio.track)) : []; return K.length ? `<p class="ob-note">${tr(K.length > 1 ? 'Tes séances à toi restent dans la liste : {x}.' : 'Ta séance à toi reste dans la liste : {x}.', { x: K.map((t) => esc(tr(t.name))).join(', ') })}</p>` : ''; })()}
    ${mamaOb ? `<div class="ob-sec"><div class="ob-lab">${tr('Nutrition')}</div><p class="ob-note">${tr(d.cycle === 'preg' ? 'Pendant la grossesse, pas de perte de poids : tu manges ce que tu dépenses, plus le supplément de chaque trimestre.' : 'Après la naissance, tu ne manges pas moins que ce que tu dépenses tant que tu n\'as pas le feu vert de ton médecin (et pendant l\'allaitement, tu manges un peu plus).')} ${tr('Ton objectif de poids pourra se fixer plus tard dans Profil.')}</p></div>`
    : n ? `<div class="ob-sec"><div class="ob-lab">${tr('Nutrition')} · ${esc(tr(g.short).toLowerCase())}</div>
      <div class="ob-tiles"><div class="ob-kcal ${n.zone}${bump ? ' bump' : ''}"><b>${n.zone === 'max' ? ic('lock') : ''}${nf(n.kcal)}</b><small>${tr('kcal / jour')}</small></div><div><b>${n.protein} g</b><small>${tr('protéines')}</small></div><div><b>${nf(n.tdee)}</b><small>${tr('dépense estimée')}</small></div></div>
      ${n.recompAsk ? recompChoiceHTML(n, 'ob-bulk') : limTxt}<button class="plain mini ob-why" data-action="ob-why" aria-expanded="${!!d.why}">${tr('Comment c\'est calculé ?')}${ic('chevR', d.why ? 'chev open' : 'chev')}</button>${d.why ? `<p class="ob-note">${kcalWhy(n, g)}</p>` : ''}</div>
    ${`<div class="ob-sec"><div class="ob-lab">${tr('Objectif de poids')}</div>
      <div class="ob-goal"><span class="ob-kg">${bwN(w)}<small>${BU()}</small></span><span class="ob-arrow">${ic('chevR')}</span>
        <span class="ob-step"><button class="icon ${stuck(-0.5) ? 'at-limit' : ''}${bump === -1 ? ' bump' : ''}" data-action="ob-goalkg" data-d="-0.5" aria-label="${tr('Poids visé')}${tr(' :')} ${tr('Moins')}">${ic('minus')}</button><label class="ob-tgt"><input id="ob-target" type="text" inputmode="decimal" autocomplete="off" enterkeyhint="done" value="${bwN(d.goalKg)}" aria-label="${tr('Poids visé')}"><small>${BU()}</small></label><button class="icon ${stuck(0.5) ? 'at-limit' : ''}${bump === 1 ? ' bump' : ''}" data-action="ob-goalkg" data-d="0.5" aria-label="${tr('Poids visé')}${tr(' :')} ${tr('Plus')}">${ic('plus')}</button></span></div>
      <div class="chips ob-chips center">${[3, 6, 9, 12].map((m) => `<button class="chip ${d.months === m ? 'on' : ''}" data-action="ob-set" data-k="months" data-v="${m}" aria-label="${tr('{n} mois', { n: m })}">${getLang() === 'en' ? `${m} mo` : tr('{n} mois', { n: m })}</button>`).join('')}</div>
      ${w > d.goalKg && d.goalKg <= goalFloor(d) + 0.05 ? `<p class="ob-limit warn">${ic('info')}<span>${floorTxt(d)}</span></p>` : ''}
      <p class="ob-note">${tr('Touche le chiffre pour taper ton poids exact.')} ${n.recomp ? tr('En recomposition, tes calories restent au niveau de ta dépense : ce poids te sert de repère.') : g.dir !== 0 && rate * g.dir < 0 ? tr(g.dir > 0 ? 'Ce poids est sous ton poids actuel alors que tu veux prendre du muscle : tes calories restent au niveau de ta dépense. Pour maigrir, choisis « Perdre du gras » à la première étape.' : 'Ce poids est au-dessus de ton poids actuel alors que tu veux perdre du gras : tes calories restent au niveau de ta dépense. Pour prendre du poids, change d\'objectif à la première étape.') : g.dir === 0 ? (Math.abs(d.goalKg - w) > 1 ? `${tr(d.goalKg < w ? '« Rester en forme » garde ton poids : ces calories ne te mèneront pas à {w}. Pour maigrir, change d\'objectif.' : '« Rester en forme » garde ton poids : ces calories ne te mèneront pas à {w}. Pour grossir, change d\'objectif.', { w: `${bwN(d.goalKg)} ${BU()}` })}</p><button class="tinted block" data-action="ob-set" data-k="goal" data-v="${d.goalKg < w ? 'fat' : 'muscle'}" style="margin:8px 0 0">${tr(d.goalKg < w ? 'Passer à « Perdre du gras »' : 'Passer à « Prendre du muscle »')}</button><p class="ob-note">` : tr('Rester autour de ce poids.')) : !rate ? tr('Rester autour de ce poids.') : `${tr('{r} {u} par mois', { r: `${rate > 0 ? '+' : ''}${bwN(rate)}`, u: BU() })}${Math.abs(rate) > Math.abs(wg.rate) + 0.05 ? tr(g.dir < 0 ? ' : plus vite que conseillé, tu risques de perdre du muscle' : ' : plus vite que conseillé, tu prendras aussi du gras') : g.dir < 0 ? tr(' : un rythme qui préserve le muscle') : n?.recompAsk ? '' : tr(' : un rythme qui limite le gras')}. ${tr('Arrivée vers le {d}.', { d: fmtDate(end, { day: 'numeric', month: 'long' }) })} ${tr('Les calories suivent ce rythme.')}`}</p></div>`}`
    : `<p class="ob-note">${tr('Sans ton poids, je garde les calories actuelles : tu pourras les régler dans Profil.')}</p>`}
  </div>`;
}
/** « 1,75 » dans le champ Taille : des mètres, pas des centimètres (la taille était effacée sans un mot). */
export const inCm = (h) => (h >= 1.2 && h <= 2.3 ? Math.round(h * 100) : h);
/** Âge ou taille tapés hors limites : le dire, au lieu de les effacer sans un mot (un enfant de 11 ans passait pour un adulte). ageOff, hOff : ce qui a été tapé, gardé à l'écran quand un choix redessine l'étape (obRead). */
export function obDoubt(d) {
  if (d.age == null && d.ageOff != null) return ['ob-age', tr('Âge entre {a} et {b} ans', { a: 12, b: 99 })];
  if (d.height == null && d.hOff != null) return LEN() === 'in' ? ['ob-ft', tr('Taille entre {a} et {b}', { a: '4\'0"', b: '7\'6"' })] : ['ob-height', tr('Taille entre {a} et {b} cm', { a: 120, b: 230 })];
  return null;
}
export function obRead(d) {
  const has = (id) => { const el = $(`#${id}`); return el && typeof el.value === 'string' ? el : null; };
  const v = (id) => num(has(id)?.value);
  if (has('ob-name')) d.name = has('ob-name').value.trim();
  if (has('ob-period')) d.lastPeriod = has('ob-period').value;
  if (has('ob-due')) d.due = has('ob-due').value;
  if (has('ob-birth')) d.birth = has('ob-birth').value;
  // v0.10.185 : taille revalidée sans changement en pieds et pouces : la taille en cm d'origine est gardée (177 cm → 5'10" → 178 cm)
  const ftIn = (inches, prev) => (prev != null && inches === Math.round(prev / 2.54) ? prev : Math.round(inches * 2.54));
  // v0.10.63 : poids saisi dans l'unité choisie (lb ou kg), taille en pieds + pouces ou en cm ; toujours stockés en kg et en cm
  if (has('ob-age')) { d.age = v('ob-age'); const wv = v('ob-weight'); d.weight = d.weight != null && wv === round1(bwv(d.weight)) ? d.weight : bwk(wv); d.height = has('ob-ft') ? (v('ob-ft') != null || v('ob-in') != null ? ftIn((v('ob-ft') || 0) * 12 + (v('ob-in') || 0), d.height) : null) : inCm(v('ob-height')); }
  if (has('ob-age')) d.ageOff = d.hOff = null;
  if (d.age != null && (d.age < 12 || d.age > 99)) { d.ageOff = d.age; d.age = null; }
  if (d.height != null && (d.height < 120 || d.height > 230)) { d.hOff = d.height; d.height = null; }
  if (d.weight != null && (d.weight < 30 || d.weight > 250)) d.weight = null;
  if (has('ob-target')) readTarget(d, has('ob-target').value, bwk);   // v0.10.201 : poids visé, au chiffre près
  mineRead(d);
}
/** v0.10.406 · une étape qui dépasse de quelques pixels ne défile pas : elle se serre. Plus que ça, elle défile normalement. */
function obTient() {
  const p = document.querySelector?.('#onboard .ob-page'), c = p?.querySelector?.('.ob-scroll'); if (!p || !c || !(c.clientHeight > 0)) return;
  const trop = () => c.scrollHeight - c.clientHeight; p.classList.remove('ob-tient', 'ob-serre'); const n = trop(); if (n <= 0 || n > 72) return;
  p.classList.add('ob-tient'); if (trop() > 0) p.classList.add('ob-serre'); if (trop() > 0) p.classList.remove('ob-tient', 'ob-serre');
}
/** soft : mise à jour d'un choix dans l'étape en cours (pas d'animation d'entrée, le défilement reste). */
export function renderOnboard(soft = false) {
  let el = $('#onboard');
  const prevCard = el?.querySelector('.ob-scroll'), keepScroll = soft && prevCard ? prevCard.scrollTop : 0;
  if ((S.onboarded && !UI.obOpen) || gateNeeded()) {   // compte d'abord (friends.ts)
    document.body.classList?.remove('ob-on');
    if (el) { el.classList.add('closing'); setModal(false); ambient(); setTimeout(() => el.remove(), 350); }
    // v0.10.104 · lien reçu avant la présentation : ouvert dès que l'app est prête, après la présentation OU après le retour
    // d'une sauvegarde (compte existant, la présentation est alors sautée et le lien était perdu)
    if (S.onboarded && !UI.obOpen && !gateNeeded() && UI.pendingLink) { const l = UI.pendingLink; UI.pendingLink = null; setTimeout(() => handleIncoming(l, true), 450); }
    return;
  }
  if (!el) { el = document.createElement('div'); el.id = 'onboard'; el.className = 'onboard'; document.body.appendChild(el); UI.ob = UI.ob || 0; }
  // v0.10.201 : première ouverture, unités selon l'endroit (jamais une fois qu'elles sont réglées)
  if (!S.onboarded && S.settings.bwUnit == null && S.settings.distUnit == null) setUnits(phoneImperial());
  UI.obP = UI.obP || obDraft();
  // iPhone : le clavier de l'étape d'avant laisse parfois la page décalée vers le haut (bouton Retour hors de l'écran)
  if (!soft) { try { (document.activeElement as HTMLElement)?.matches?.('#onboard input') && (document.activeElement as HTMLElement).blur(); window.scrollTo?.(0, 0); } catch (e) { /* hors navigateur */ } }
  const d = UI.obP, steps = obSteps(d), k = Math.min(UI.ob || 0, steps.length - 1), step = steps[k], last = k === steps.length - 1;
  document.body.classList?.add('ob-on');   // v0.10.389 : une vraie page, sur le fond de l'app ; l'écran derrière est caché
  const first = UI.obOpen ? 1 : 0, back = UI.obWas != null && k < UI.obWas; if (!soft) UI.obWas = k;
  const title = tr({ hello: 'On prépare ton programme ?', goal: 'Ton objectif', you: 'Toi', level: 'Ton niveau', equip: 'Ton matériel', cardio: 'Le cardio', mine: 'Ton programme', rhythm: 'Ton rythme', plan: 'Ton plan' }[step]);
  const say = d.own && step === 'goal' ? 'Ton programme est noté. Ton objectif sert maintenant à calculer tes calories.' : step === 'you' && cloudUser() ? obSay.youC : obSay[step];
  el.innerHTML = `<div class="ob-page ob-step-${step}${back ? ' back' : ''}" role="dialog" aria-modal="true" aria-labelledby="ob-title">
    <div class="ob-top">${k > first ? `<button class="icon ob-back" data-action="ob-back" aria-label="${tr('Retour')}">${ic('chevL')}</button>` : step === 'hello' ? `<div class="seg mini portion-mode ob-lang" role="group" aria-label="${tr('Langue')}">${LANGS.map(([v, l]) => `<button class="${getLang() === v ? 'on' : ''}" data-action="lang-set" data-l="${v}" lang="${v}">${l}</button>`).join('')}</div>` : ''}
    ${step === 'hello' ? '' : `<div class="ob-bar" role="progressbar" aria-label="${tr('Étape')}" aria-valuemin="1" aria-valuemax="${steps.length - 1}" aria-valuenow="${k}"><i style="--p:${k / (steps.length - 1)}"></i></div>`}
    ${UI.obOpen ? `<button class="plain ob-skip" data-action="ob-close">${tr('Fermer')}</button>` : step === 'hello' ? `<button class="plain ob-skip" data-action="ob-skip">${tr('Passer')}</button>` : ''}</div>
    <div class="ob-scroll"><div class="ob-slide" key="${k}">
      ${step === 'hello' ? `<div class="ob-hello"><div class="ob-lumi" data-lumi>${lumi('happy', 150, 'bob')}</div></div>` : ''}
      <div class="ob-head"><div class="grow"><h1 class="ob-title" id="ob-title">${title}</h1><p class="ob-text">${esc(tr(say))}</p></div>${step === 'hello' ? '' : lumi(step === 'plan' ? 'cheer' : step === 'goal' ? 'think' : 'happy', 64, 'bob')}</div>
      ${obStepHTML(step, d)}
    </div></div>
    ${step === 'hello' ? '' : `<div class="ob-foot"><button class="primary block big" data-action="${last ? 'ob-end' : 'ob-next'}">${tr(last ? 'C\'est parti' : 'Continuer')}</button>
      ${last && plusHello(d) ? `<p class="small muted ob-plus">${tr('Stedy+ t\'est offert {n} jours, sans carte.', { n: TRIAL_DAYS })}</p>` : ''}</div>`}
  </div>`;
  obTient();
  if (soft) { el.querySelector('.ob-page').classList.add('ob-soft'); el.querySelector('.ob-scroll').scrollTop = keepScroll; }
  if (step === 'hello') mountLumi(el);
  // v0.10.244 : l'app derrière est hors d'atteinte, et chaque étape s'annonce par son titre
  if ($('#sheet')?.hidden !== false) setModal(true, '#onboard');
  if (!soft) { const h = el.querySelector?.('#ob-title') as HTMLElement | null; if (h) { h.tabIndex = -1; try { h.focus?.({ preventScroll: true }); } catch (e) { /* ignoré */ } } }
  if (!soft && typeof countUp === 'function') countUp(el);
  setTimeout(() => { placeObjets(); }, 0);
}
/** v0.10.386 · une notification d'ami touchée (sw.js) : Amis ou Défis, sans quitter une séance à l'écran. */
function pushGo(to) { if (S.onboarded && !inSess() && cloudUser()) ACTIONS['friends-open']({ dataset: { k: to === 'defis' ? 'challenges' : 'feed' } }); }
/** v0.9.71 · raccourcis de l'icône (manifest) : ?go=session | meal | weigh ; l'adresse est nettoyée aussitôt. */
export function shortcutFromUrl() {
  let to = '';
  try { to = new URLSearchParams(location.search).get('go') || ''; } catch (e) { return; }
  if (!to) return;
  try { history.replaceState(history.state, '', location.pathname + location.hash); } catch (e) { /* ignoré */ }   // v0.10.170 : la garde du bouton Retour reste
  if (!S.onboarded) return;
  if (to === 'session') { if (S.active) return render(); const sk = sickOn()?.k; if (mamaAlertHero() || mamaRestHero() || sk === 'heavy') return render(); const t = nextTemplate(); if (t) startSession(t.id, { soft: sk === 'light' }); }
  else if (to === 'meal') { go('food'); ACTIONS['meal-add']({ dataset: {} }); }
  else if (to === 'weigh') ACTIONS.weigh();
  else if (to === 'amis' || to === 'defis') pushGo(to);
  else if (to === 'notifs' || to === 'notifs-fin') ACTIONS['push-try']({ dataset: { off: to === 'notifs' ? '' : '1' } });   // v0.10.387 : lien d'essai (js/push.ts)
}
/** v0.9.93 · après la modification d'un aliment ouvert depuis un moment de la journée, la feuille de ce moment revient. */
function slotReturn() { const b = UI.slotBack; UI.slotBack = null; if (b != null && UI.tab === 'food') setTimeout(() => openSlot(b), 280); }
/** v0.10.236 · à la maison avec des haltères : jusqu'où vont-ils ? Facultatif ; se règle aussi dans Entraînement › Mon matériel. */
function obDumbbells(d) {
  if (placeOf(d) !== 'home' || d.equip !== 'home') return '';
  const G = dbGear(), cur = d.dbAsked ? d.db : G?.max ?? null, one = d.dbOne ?? onePair();
  return `<div class="eq-pick"><div class="eq-lab">${tr('Tes haltères vont jusqu\'à')}</div><div class="eq-have">${[...new Set([...(U() === 'lb' ? [5, 10, 15, 25, 50, 75, 100] : [3, 5, 6, 8, 10, 12, 20, 30, 40]), ...(cur ? [cur] : [])])].sort((x, y) => x - y).map((v) => `<button class="chip ${cur === v ? 'on' : ''}" aria-pressed="${cur === v}" data-action="ob-db" data-v="${v}">${v} ${U()}</button>`).join('')}<button class="chip ${d.dbAsked && !d.db ? 'on' : ''}" data-action="ob-db" data-v="0">${tr('Je ne sais pas')}</button>${cur ? `<button class="chip db-one ${one ? 'on' : ''}" aria-pressed="${one}" data-action="ob-db-one">${one ? ic('check') : ''}${tr('C\'est ma seule paire')}</button>` : ''}</div></div>`;
}
/** v0.10.409 · L'objectif qu'on quitte est gardé 14 jours en entier (dates, poids visé, calories, protéines), rangé dans le plan comme `aims` :
    essayer « Perdre du gras » puis revenir changeait la date de fin, et « Annuler » ne remonte que d'un choix. */
const KEPT = 14, planSign = (P) => (P.length > 1 ? Math.sign(round1(P[P.length - 1].kg - P[0].kg)) : 0);
const goalWho = (p) => [p.sex, p.age, p.height, p.level, p.daily, p.bulk ? 1 : 0].join();   // la personne a changé ses réponses : les chiffres gardés ne valent plus
function goalKeep() {
  const st = S.settings, P: any[] = st.plan || [], g = st.goal, s = planSign(P);
  if (P.length < 2 || (s && s !== (GOALS[g] || GOALS.muscle).dir)) return;
  const { aims, was, ...p0 } = P[0];
  P[0].was = { ...goalKept(was), [g]: { at: dk(), plan: [p0, ...P.slice(1)], kcal: st.kcal, protein: st.protein, since: st.kcalSince, by: st.kcalBy, who: goalWho(profileOf()), kg: weightStatus().now } };
}
const goalKept = (was) => Object.fromEntries(Object.entries<any>(was && typeof was === 'object' ? was : {}).filter(([, w]) => { const n = daysBetween(w?.at || '2000-01-01', dk()); return n >= 0 && n <= KEPT; }));
/** Remet l'objectif gardé ; faux s'il ne convient plus (trop vieux, fini, abîmé, ou une santé qui ne permet plus de déficit) : il se recalcule. */
function goalBack(p, kg) {
  const st: any = S.settings, P: any[] = st.plan || [], { aims, was } = P[0] || {}, w = goalKept(was)[p.goal] as any, d = (GOALS[p.goal] || GOALS.muscle).dir;
  const real = (x) => typeof x === 'string' && /^\d{4}-\d\d-\d\d$/.test(x) && addDays(x, 0) === x, nb = (x, a, b) => typeof x === 'number' && x >= a && x <= b;
  if (!Array.isArray(w?.plan) || w.plan.length < 2 || !w.plan.every((x) => real(x?.date) && nb(x.kg, 25, 300)) || !nb(w.kcal, 800, 7000) || !nb(w.protein, 20, 500) || !nb(w.kg, 25, 300) || w.who !== goalWho(p) || Math.abs(w.kg - kg) > 2.5) return false;
  const L = [...w.plan].sort((a, b) => a.date.localeCompare(b.date)), end = L[L.length - 1], n: any = nutritionFor(p, kg, null, S.templates);
  if (end.date <= dk() || (d && (end.kg - kg) * d <= 0.2) || n.recomp) return false;   // fini, atteint (un déficit terminé revenait), ou recomposition
  if (d < 0 && (n.red || n.under || mamaNoGoal() || end.kg < (minHealthyKg(p) || 0) - 0.05)) return false;
  const rest = goalKept(was); delete rest[p.goal];
  const far = daysBetween(w.at, dk()) > 2, N = far ? [{ date: dk(), kg: round1(kg) }, end] : L;   // un vrai essai de plusieurs jours : même poids visé, même date, mais la courbe repart du poids d'aujourd'hui
  st.plan = N.map((x, i) => ({ date: x.date, kg: x.kg, ...(!i && aims ? { aims } : {}), ...(!i && Object.keys(rest).length ? { was: rest } : {}) }));
  setKcal(w.kcal); st.protein = w.protein; if (w.at === dk() && real(w.since)) st.kcalSince = w.since; else st.kcalOwn = dk();
  if (w.by === w.kcal) st.kcalBy = w.kcal;
  return true;
}
/** v0.10.231 · nouvel objectif depuis le Profil : le poids visé d'abord, puis les calories au rythme de ce poids
    (calculées sans rythme, elles différaient aussitôt du « calcul conseillé »). */
export function goalApply(p, kg) {
  // v0.10.255 · le poids visé avant, pour le même objectif, revient (72 kg devenait 68,9 après un aller-retour par « Stedy ») ; jamais plus vite que le rythme conseillé
  const wg = weightGoalFor(p, kg, 6), d = (GOALS[p.goal] || GOALS.muscle).dir, aims: any = (S.settings.plan as any)?.[0]?.aims, was = goalKept((S.settings.plan as any)?.[0]?.was), a = d ? aims?.[p.goal] : null, keep = a > 0 && wg.rate && (a - kg) * d > 0.5 && (d > 0 || a >= (minHealthyKg(p) || 0)) && Math.abs(a - kg) / Math.abs(wg.rate) <= 24;
  const aim = keep ? a : wg.kg, months = keep ? Math.max(6, Math.abs(a - kg) / Math.abs(wg.rate)) : 6, rate = keep ? round1((a - kg) / months) : wg.rate;
  S.settings.plan = [{ date: dk(), kg: round1(kg), ...(aims ? { aims } : {}), ...(Object.keys(was).length ? { was } : {}) }, { date: addDays(dk(), Math.round(months * 30.5)), kg: aim }] as any;
  const n = advisedNutrition(p) || nutritionFor(p, kg, rate, S.templates);
  setKcal(n.kcal); S.settings.protein = n.protein;
}
/** v0.10.231 · une pesée loin de la précédente (faute de frappe : 700 → 250 kg, 87 au lieu de 78) se confirme avant d'être gardée. */
export function weighDoubt(d, kg) {
  const near = S.weights.filter((w) => w.date !== d && w.kg).sort((a, b) => Math.abs(daysBetween(a.date, d)) - Math.abs(daysBetween(b.date, d)))[0];
  if (!near) return '';
  const gap = Math.abs(kg - near.kg), ok = Math.max(3, near.kg * 0.04) + Math.abs(daysBetween(near.date, d)) * 0.15;
  return gap <= ok ? '' : tr('{w}, c\'est {g} de {s} que ta pesée du {d}. C\'est bien ça ?', { w: bwT(kg), g: bwT(round1(gap)), s: tr(kg > near.kg ? 'plus' : 'moins'), d: fmtDate(near.date, { day: 'numeric', month: 'long' }) });
}
/** v0.10.266 · « Régler à la main » : les chiffres au-dessus suivent, sans toucher au champ qu'on remplit. Un peu après, pour ne pas déplacer le bouton qu'on vise. */
function planRepaint() {
  setTimeout(() => {
    const old = document.querySelector('.plan-card'), hand = old?.querySelector(':scope > .plan-hand'); if (!old || !hand || UI.tab !== 'settings') return;
    const box = document.createElement('div'); box.innerHTML = SUBS['set-hand'][2](); const nw = box.querySelector('.plan-card'), nh = nw?.querySelector(':scope > .plan-hand'); if (!nw || !nh) return;
    while (old.firstChild && old.firstChild !== hand) old.firstChild.remove();
    while (nw.firstChild && nw.firstChild !== nh) old.insertBefore(nw.firstChild, hand);
  }, 350);
}
const undoPart = () => ({ settings: S.settings, weights: S.weights });   // jamais S.cycle : « Annuler » le programme ne doit pas éteindre une grossesse déclarée
const PPL: Record<string, string> = { Push: 'pousser : pectoraux, épaules, triceps', Pull: 'tirer : dos, biceps', Legs: 'jambes et fessiers' };
/** Avant un changement de programme : back = planUndo() ; après : const annuler = back(). Ce qui arrive d'ailleurs entre-temps reste. */
export function planUndo() {
  const undo = JSON.stringify([S.templates, undoPart()]);
  return () => { const done = JSON.stringify(undoPart()); return () => { const [t, was] = JSON.parse(undo); S.templates = t; Object.assign(S, merge3(JSON.parse(done), undoPart(), was, 'remote')); save(); render(true); toast(tr('Ton programme d\'avant est revenu')); }; };
}
/** Termine le parcours : applique le plan (sauf si on n'a rien changé en revoyant), puis ferme. */
export function obFinish(apply) {
  const d = UI.obP || obDraft();
  obRead(d);
  const undo = apply && S.onboarded && S.sessions.length ? planUndo() : null;
  if (d.name) S.settings.name = d.name;
  if (d.level === 'adv' && S.settings.advanced == null) S.settings.advanced = true;   // v0.9.35 : confirmé → mode avancé d'office (réglable)
  // v0.10.236 : les haltères qu'on a vraiment à la maison (toute la progression en dépend)
  if (apply && d.db && placeOf(d) === 'home') S.settings.gear = { ...(S.settings.gear || {}), [U()]: { ...gear(), db: { step: d.dbOne ? d.db : U() === 'lb' ? 5 : 2, max: d.db } } };   // une seule paire : l'écart vaut la paire
  if (apply && d.focus) delete S.settings.musclePrio;   // v0.10.318 : l'ancien réglage par muscle est repris dans les priorités
  if (apply) applyPlan(obProfile(d), d.weight, d.goalKg, d.months, { keepProgram: false, swaps: d.swaps, mine: d.own && mineTemplates(d).length ? mineTemplates(d) : null });
  if (d.sex === 'f' && d.cycle) {   // cycle menstruel : réglé à la présentation (js/cycle.ts)
    const c = cyc(); c.asked = true;
    // v0.10.158 : rien de la grossesse d'avant ; v0.10.231 : quitter le mode grossesse par ici date aussi sa fin (les jours passés gardent leur objectif)
    if (d.cycle === 'off') { if (c.on) mamaLeave(c.mode); } else mamaFresh(d.cycle);
    c.on = d.cycle !== 'off';
    if (c.on) c.mode = d.cycle;
    if (c.on && d.cycle === 'natural') { c.plen = d.plen || CY.plen; c.len = d.len || CY.len; }
    if (c.on && d.cycle === 'preg' && /^\d{4}-\d{2}-\d{2}$/.test(d.due || '') && pregOf().due !== d.due) { const t = pregOf().term || (getLang() === 'fr' ? 287 : 280); mamaSetDate(pregOf(), 'due', d.due); pregOf().term = t; }   // même date : on ne touche à rien (le terme jamais précisé passait à 41 semaines, une semaine de grossesse de plus)
    if (c.on && d.cycle === 'post' && /^\d{4}-\d{2}-\d{2}$/.test(d.birth || '')) mamaSetDate(postOf(), 'birth', d.birth);
    if (c.on && d.cycle === 'post') { if (d.csec != null) postOf().csec = d.csec === '1'; if (d.breast != null) setNursing(d.breast === '1'); }
    if (c.on) mamaEnter(d.cycle);
    // v0.10.158 : par periodStart (présentation refaite : pas de doublon à un jour près, les règles encore ouvertes sont closes) ; sans flux ajouté au journal
    if (c.on && /^\d{4}-\d{2}-\d{2}$/.test(d.lastPeriod || '') && d.lastPeriod <= dk() && !c.periods.some((p) => p.s === d.lastPeriod)) {
      const hadLog = !!c.log[d.lastPeriod];
      if (periodStart(d.lastPeriod)) {
        if (!hadLog) delete cyc().log[d.lastPeriod];
        const p = cyc().periods.find((x) => x.s === d.lastPeriod);
        if (p && daysBetween(d.lastPeriod, dk()) >= (c.plen || CY.plen)) p.e = addDays(d.lastPeriod, (c.plen || CY.plen) - 1);
      }
    }
  }
  const first = !S.onboarded;
  if (!S.sessions.length) S.settings.news = NEWS_N;   // nouvelle personne : rien n'est « nouveau » pour elle
  S.onboarded = true; trialStart(); UI.ob = 0; UI.obP = null; UI.obOpen = false; keepOldRank();   // v0.10.245 : jamais d'« ancien rang » pour un nouveau
  save(); render(true); renderOnboard();
  if (first && plusNudge('hi')) return;   // v0.10.320 : « Ton mois offert » dit aussi que le programme est prêt
  if (apply) toast(first ? tr('Programme prêt, {x} !', { x: S.settings.name || tr('bienvenue') }) : tr('Programme et nutrition refaits'), undo ? undo() : undefined);
}

/** Barre d'onglets construite une fois : l'indicateur glisse d'un onglet à l'autre. */
export function renderTabs() {
  const nav = $('#tabs');
  if (!nav.dataset.ready) {
    nav.innerHTML = '<span class="tab-ind" aria-hidden="true"></span>' + TABS.map(([id, label]) => `<button data-action="goto" data-tab="${id}">
      ${ic(id === 'friends' ? 'users' : id)}<span>${tr(label)}</span></button>`).join('');
    nav.dataset.ready = '1';
  }
  const at = UI.tab === 'train' ? 'home' : UI.tab, i = TABS.findIndex(([id]) => id === at);   // Entraînement s'ouvre depuis l'accueil : son bouton reste allumé
  nav.style.setProperty('--i', Math.max(0, i));
  nav.classList.toggle('no-tab', i < 0);   // sur le Profil, aucun onglet n'est allumé
  nav.style.setProperty('--n', TABS.length);
  nav.querySelector('[data-tab="friends"]')?.classList.toggle('wait', UI.tab !== 'friends' && !inSess() && movesWait());   // v0.10.264
  nav.querySelectorAll('button').forEach((b) => (b.dataset.tab === at ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current')));
}

/** v0.10.266 · aller à une rubrique précise : l'onglet est redessiné, même s'il est déjà affiché. go() seul remet la page gardée en mémoire (rubrique repliée, mauvais sous-onglet). */
/* v0.10.294 · Appui de travers en séance : l'écran vient de changer et un autre bouton a pris la place de celui qu'on touchait.
   Après une série d'échauffement ou « il te restait combien de reps ? », « Série terminée » arrivait sous le doigt ; « Passer » touché deux fois passait deux exercices. */
export function strayTap(action: string, i: string, last: string, ms: number, auto = 1e9) {
  const [was, wi] = last.split('|');
  // v0.10.330 : le repos et la série se remplacent au même endroit : le 2e toucher d'un double appui ne compte pas
  if (['hold-go', 'outcome', 'w-adj', 'rep-adj', 'timer-stop', 'rest-small', 'sess-sets', 'felt-ok', 'rir-quick'].includes(action) && auto < 500) return true;
  if (was === 'set-done' && ms < 500 && ['timer-stop', 'rest-small', 'sess-sets', 'felt-ok', 'rir-quick', 'timer-add', 'w-adj', 'rep-adj', 'hold-go'].includes(action)) return true;
  if (action === 'set-done') return auto < 500 || ((was === 'warm-set' || was === 'rir-quick' || was === 'outcome') && ms < 500);
  if (action === 'outcome' && was === 'set-done') return ms < 400;
  if (was === 'outcome') return action === 'outcome' ? wi !== i && ms < 700 : ms < 400;
  return false;
}
/** v0.10.336 · L'éditeur d'une séance. v0.10.342 : il vit dans Entraînement ; « Retour » ramène d'où l'on vient. */
export function edOpen(id: string | null) {
  if (!UI.editTpl) UI.edFrom = UI.tab === 'train' ? '' : UI.tab;
  UI.openX = null; UI.rank = false; UI.sub = ''; UI.tab = 'train'; UI.editTpl = id; render(true, 'fwd');
}
function edBack() {
  const to = UI.edFrom || 'train'; UI.editTpl = null; UI.edFrom = ''; delete PAGES[to]; UI.tab = to; if (to === 'train') UI.trPart = 0; render(true, 'back');
}
/** Ouvre une page derrière son onglet (consts.ts › SUBS), d'où que l'on vienne. */
export function subOpen(k: string) {
  const s = SUBS[k]; if (!s || inSess()) return; if (!$('#sheet').hidden) closeSheet();
  // v0.10.408 : une page ouverte depuis une autre (Réglages › Affichage) : « Retour » remonte d'une page
  const up = subNow()?.[0] === s[0] ? [...(UI.subUp || []), UI.sub!] : [], seen = up.indexOf(k); UI.subUp = seen < 0 ? up : up.slice(0, seen);
  if (subNow()?.[0] !== s[0]) UI.subFrom = UI.tab === s[0] ? '' : UI.tab;   // ouverte d'ailleurs (loupe, Entraînement…) : « Retour » y ramène
  UI.editTpl = null; UI.edFrom = ''; UI.rank = false; UI.tab = s[0]; UI.sub = k; delete PAGES[`${s[0]}/${k}`]; delete (SCROLL as any)[`${s[0]}/${k}`]; render(true, 'fwd');
}
export function subBack() {
  const up = UI.subUp?.pop(); if (up && subNow()) { UI.sub = up; delete PAGES[pageKey()!]; return render(true, 'back'); }
  UI.sub = ''; if (UI.subFrom) { UI.tab = UI.subFrom; delete PAGES[UI.tab]; UI.subFrom = ''; } render(true, 'back'); }
export function goTo(tab, anim = null) { delete PAGES[tab]; if (tab === UI.tab && UI.sub) UI.sub = ''; if (tab === UI.tab && !UI.editTpl && !UI.rank) { render(true, anim); window.scrollTo({ top: 0 }); } else go(tab); }
export function go(tab) {
  // toucher l'onglet où l'on est déjà : retour en haut de l'écran
  if (tab === UI.tab && !UI.editTpl && !UI.rank && tab === 'friends' && UI.club) { ACTIONS['club-back'](); return; }   // v0.10.293 : dans un club, l'onglet Amis en sort
  if (tab === UI.tab && !UI.editTpl && !UI.rank && subNow()) { UI.sub = ''; UI.subFrom = ''; delete PAGES[tab]; return render(true, 'back'); }   // l'onglet mène à sa racine ; seul « Retour » ramène d'où l'on vient
  if (tab === UI.tab && !UI.editTpl && !UI.rank) { window.scrollTo({ top: 0, behavior: smooth() }); return; }
  const dir = tabRank(tab) >= tabRank(UI.tab) ? 'fwd' : 'back';
  if (tab === 'food' && UI.tab !== 'food') UI.foodDay = null;
  if (tab === 'settings' && UI.tab !== 'settings') UI.backTab = UI.tab;   // « Retour » ramène là d'où l'on vient
  UI.tab = tab; UI.editTpl = null; UI.edFrom = ''; UI.rank = false; UI.sub = '';
  render(true, dir);
}

/* ---------------- Actions ---------------- */

export const curItem = (el) => S.active.items[+el.dataset.i];
/** v0.10.232 · feuille ouverte sur un exercice : au moment de valider, on le retrouve par séance, place et nom. Une synchro reçue entre-temps
    recrée les objets, et la réponse se perdait dans l'ancien. */
export function itemAgain(i) { const id = S.active.id, n = norm(S.active.items[i].name); return () => { const x = S.active?.id === id ? S.active.items[i] : null; return x && norm(x.name) === n ? x : null; }; }
/** v0.10.315 · Le bouton d'un conseil de calories n'écrit que ce que le conseil dit encore (un conseil disparu appliquait +200 ou -150 sans regarder le plancher). */
function kcalGo(k: string) {
  const a: any = nutritionAdvice(); if (a?.lock) return plusAsk('kcal', () => goTo('food'));   // essai fini, page pas encore redessinée
  if (a?.action !== k || !(a.kcal > 0)) return render();
  setKcal(a.kcal); delete S.settings.kcalOwn; S.settings.kcalBy = S.settings.kcal; const e = S.settings.kcalLog?.at(-1); if (e?.until === addDays(dk(), -1)) e.by = 1; save(); render(); toast(tr('Nouvel objectif : {k} kcal', { k: nf(S.settings.kcal) }));
}
/** v0.10.315 · Sans Stedy+, charge montée soi-même avant la 1re série : l'objectif repart du bas de la fourchette, comme quand le coach monte (52,5 kg visés à 10 reps étaient ratés d'avance). Redescendue : l'objectif d'avant revient. Rend l'objectif s'il a changé. */
function ownUp(it, old) {
  const a = S.active, w0 = it.w0;   // comparée à la charge prévue, pas à la dernière touchée ; jamais quand la séance ne change rien au programme (légère, douce, reprise, zone ménagée, grossesse)
  if (it.up0 && it.w > 0 && it.w <= it.up0.w && !it.setsDone && !it.outcome) { const r = it.up0.r; delete it.up0; if (it.reps === r) return 0; it.reps = r; return r; }   // redescendue : l'objectif d'avant revient, même si une douleur vient d'être notée
  if (plusOn() || !(old > 0) || !(w0 > 0) || !(it.w > 0) || it.setsDone || it.outcome || it.bw || it.pz || it.back || it.pre || it.gap || it.base != null || it.cz?.length || a.soft || a.deload || a.recov || a.back || a.reset || mamaHold(a.date) || (S.settings.advanced && ['manual', 'linear'].includes(it.prog)) || timed(it.name)) return 0;
  if (it.w <= w0 || it.up0 || !(it.min < it.reps)) return 0;
  it.up0 = { w: w0, r: it.reps }; it.reps = it.min; return it.reps;
}
/** v0.10.232 · charge du dessus pour les séries qui restent, si la monter a un sens aujourd'hui (pas en reprise, décharge, version douce, grossesse, zone ménagée, cycle). */
function heavierFor(it) {
  const a = S.active;
  if (!(it.w > 0) || it.bw || neckEx(it.name) || it.cz?.length || it.pz || (S.settings.advanced && it.tech === 'topset') || a.mama || a.soft || a.back || a.reset || a.deload || a.recov || it.gap || mamaHold(a.date)) return null;
  const w = upLoad(it); return w && w > it.w ? w : null;
}
/** v0.10.232 · série ratée et il en reste : garder la charge, alléger, ou s'arrêter là (les séries faites restent). */
function lighterAsk(i, it) {
  const w = it.w > 0 && !it.bw && !(S.settings.advanced && it.tech === 'topset') ? downLoad(it) : null;
  if (!w || w >= it.w) return;
  openChoices(tr('{x} : et pour la suite ?', { x: tr(it.name) }), [
    { action: 'easy-up', data: { i, w }, html: `<b>${tr('Alléger à {w}', { w: `${kg(w)} ${U()}` })}</b><span class="small muted">${tr('Les séries déjà faites gardent leur charge')}</span>` },
    { action: 'sheet-close', html: `<b>${tr('Garder {w}', { w: `${kg(it.w)} ${U()}` })}</b><span class="small muted">${tr('Avec un peu plus de repos si besoin')}</span>` },
    { action: 'part-stop', data: { i }, html: `<b>${tr('M\'arrêter là pour cet exercice')}</b><span class="small muted">${tr('Les séries faites sont gardées')}</span>` }]);
}
/** Dernier choix des feuilles Quitter la séance (« Abandonner » jusqu'à la 0.10.312) : dit ce qui se passe, et qu'une séance du programme reste à faire. */
const abandonHTML = () => `<b style="color:var(--red-ink)">${tr('Quitter sans enregistrer')}</b>${tplById(S.active?.tplId)?.rotation ? `<span class="small muted">${tr('Elle reste à faire, quand tu veux')}</span>` : ''}`;

/** v0.10.4 · Changer de matériel dans Profil : si des exercices du programme doivent changer, on demande d'abord. */
function equipAsk(next) {
  const d = setEquip(next, true);
  if (!d.n) return equipChanged(setEquip(next));
  const gym = placeOf(next) === 'gym';
  openChoices(tr(pl(d.n) ? '{n} exercices à remplacer' : '{n} exercice à remplacer', { n: d.n }), [
    { action: 'plan-equip-ok', data: { next: JSON.stringify(next) }, html: `<b>${tr('Changer mon matériel')}</b><span class="small muted">${pl(d.n)
      ? tr(gym ? 'Ils sont remplacés par des exercices du même muscle, faisables avec le matériel de la salle.' : 'Ils sont remplacés par des exercices du même muscle, faisables avec ce que tu as.')
      : tr(gym ? 'Il est remplacé par un exercice du même muscle, faisable avec le matériel de la salle.' : 'Il est remplacé par un exercice du même muscle, faisable avec ce que tu as.')}</span>` },
  ]);
}
/** v0.10.4 · Après un changement de matériel dans Profil : ce qui a changé dans le programme. */
function equipChanged(r) {
  buzz(8); render();
  const rep = r.n ? tr(pl(r.n) ? '{n} exercices remplacés pour ton matériel' : '{n} exercice remplacé pour ton matériel', { n: r.n }) : '';
  const k = r.stuck?.length || 0;   // v0.10.135 : un exercice sans équivalent reste ; on le dit au lieu de se taire
  if (k) return toast((r.n ? tr(pl(r.n) ? '{n} remplacés' : '{n} remplacé', { n: r.n }) + ' · ' : '') + (k > 1 ? tr('{n} exercices gardés (pas d\'équivalent sans ce matériel) : vois ton programme', { n: k }) : tr('{x} gardé (pas d\'équivalent sans ce matériel) : vois ton programme', { x: tr(r.stuck[0]) })));
  toast(rep && r.more ? tr('{x} · « Refaire mon programme » profitera du reste', { x: rep }) : rep || tr(r.more ? 'Matériel noté : « Refaire mon programme » s\'en servira' : 'Matériel noté'));
}
/** v0.10.80 · un bouton qui plante ne reste pas muet : un message court, l'erreur signalée (errors.ts), l'app continue.
    Vaut aussi pour les actions asynchrones (promesse rejetée). */
export function runAction(fn, el) {
  const fail = (e) => { console.error(e); logAppError(e); toast(tr('Ça n\'a pas marché. Réessaie ; si ça continue, exporte une sauvegarde dans Profil.')); };
  try { const r = fn(el); if (r && typeof r.catch === 'function') r.catch(fail); return r; }
  catch (e) { fail(e); return undefined; }
}
/** v0.10.84 · nom d'exercice tapé dans Réglages (affiché traduit) : inchangé → nom d'origine gardé ; nom du catalogue
    dans la langue de l'app → nom du catalogue (fiche, démo et records suivent) ; vide → l'ancien ; sinon le texte tapé. */
export function typedExName(v, old) {
  const s = String(v ?? '').trim();
  if (!s || s === tr(old)) return old;
  const low = s.toLowerCase();
  for (const list of Object.values<any>(CATALOG)) for (const [n] of list) if (n.toLowerCase() === low || tr(n).toLowerCase() === low) return n;
  return s;
}
/** v0.10.83 · champ → bouton que la touche Entrée déclenche (feuilles à un seul champ). */
/** v0.10.163 · exercice visé par son identifiant (la liste a pu changer entre l'affichage et le toucher : synchro), sinon par sa place. */
/** v0.10.167 · charge corrigée après un exercice déjà validé : les séries notées suivent (sinon progression à 60, force et tonnage à 50). */
/** Heure du dernier pas de la présentation (garde contre le double toucher, v0.10.168). */
let obAt = 0;
// v0.10.196 : seulement si la charge a changé, et seulement les séries qui portaient l'ancienne charge (une série corrigée à la main garde sa valeur)
export function logW(it, old = undefined) {
  if (old === it.w || it.setsDone < it.sets || !Array.isArray(it.log)) return;
  const now = it.w;
  it.log.forEach((l, k) => { if (!l) return; let was = null; if (old != null) { it.w = old; was = setWeight(it, k); it.w = now; } if (old === undefined || old == null || l.w == null || Math.abs(l.w - was) < 1e-9) l.w = setWeight(it, k); });
}
export const xIndex = (a, el) => (el.dataset.id ? a.findIndex((e) => e.id === el.dataset.id) : (+el.dataset.i >= 0 && +el.dataset.i < a.length ? +el.dataset.i : -1));
export const ENTER_GO = { 'fr-code': 'fr-add-go', 'club-code': 'club-join-go', 'link-in': 'link-open', 'scan-code': 'scan-lookup', 'club-name': 'club-rename-go', 'shop-in': 'shop-add' };
/** v0.10.110 · supprimer un repas ; « Annuler » le remet à sa place sans effacer ce qui a été noté entre-temps. */
function delMeal(k, id) {
  const list = mealsOf(k), i = list.findIndex((m) => m.id === id); if (i < 0) return;
  const gone = list[i];
  S.meals[k] = list.filter((m) => m.id !== id); save(); render();
  toast(tr('Repas supprimé'), () => { const now = mealsOf(k); if (now.some((m) => m.id === id)) return; now.splice(Math.min(i, now.length), 0, gone); S.meals[k] = now; save(); render(); if (UI.tray) trayDraw(); });
}
/** v0.10.117 · enchaînements (ss = « enchaîné au suivant ») après un retrait ou un déplacement : les paires touchées par
    l'échange (lo) sont défaites plutôt que d'enchaîner deux exercices que personne n'a choisis ; le dernier n'enchaîne rien. */
export function ssTidy(a, lo = -1) {
  if (lo >= 0) for (const k of [lo - 1, lo, lo + 1]) if (a[k]?.ss) a[k].ss = false;
  if (a.length && a[a.length - 1].ss) a[a.length - 1].ss = false;
}
/** v0.10.270 · la machine se fait prendre entre deux séries : ce qui est fait reste (comme « Passer »), et les séries qui manquent se font sur l'autre exercice. Le programme ne change pas. */
export function swapRest(i: number, name: string) {
  const a = S.active, it = a?.items[i]; if (!it || it.outcome || !(it.setsDone > 0)) return;
  if (a.items.some((x) => norm(x.name) === norm(name))) { toast(tr('Déjà dans la séance : ajoute-lui des séries')); return; }
  const was = JSON.stringify(a.items), aid = a.id, nx: any = { ...sessionItem(name), sets: it.sets - it.setsDone }, cz = careLoad(name).hit;
  nx.cut = nx.want = it.want ?? it.cut ?? it.sets;   // une ou deux séries de ce remplaçant : même règle qu'une séance raccourcie (partItems), son programme ne monte pas pour une seule série
  if (cz.length) nx.cz = cz; if (a.soft && nx.base == null) nx.base = nx.w;
  if (it.ss) { nx.ss = it.ss; delete it.ss; }
  it.outcome = 'skip'; it.actual = null; a.items.splice(i + 1, 0, nx); hidSwap(a, it.name, name, it.orig || '');
  UI.open = i + 1; UI.lastOpen = null; UI.justDone = null; closeSheet(); if (T.on) T.label = tr('{x} ensuite', { x: tr(name) }); save(); render(); buzz(12);
  toast(tr(pl(it.setsDone) ? '{x} : tes {n} séries sont gardées' : '{x} : ta série est gardée', { x: tr(it.name).replace(/ \([^)]*\)$/, ''), n: it.setsDone }), () => { const L = S.active?.id === aid ? S.active.items : null, j = L ? L.findIndex((x) => norm(x.name) === norm(name)) : -1, k = L ? L.findIndex((x) => norm(x.name) === norm(it.name)) : -1; if (j < 0 || k < 0) return; if (L[j].setsDone || L[j].outcome) { toast(tr('La séance a déjà continué : rien n\'est annulé')); return; } L[k] = JSON.parse(was)[i]; L.splice(j, 1); UI.open = k - (j < k ? 1 : 0); UI.lastOpen = null; save(); render(); });
}
/** v0.10.279 · Le minuteur annonce ce qui vient vraiment : série ou exercice retiré, exercice remis à plus tard. */
function restNext() {
  if (!T.on) return; const n: any = comingUp(); if (!n) return stopTimer();
  if (!n.rp) T.label = n.it.setsDone ? tr('Repos · série {i}/{n}', { i: n.it.setsDone + 1, n: n.it.sets }) : tr('{x} ensuite', { x: tr(n.it.name) });
}
export const ACTIONS = {
  goto: (el) => { if (el.closest?.('#sheet')) closeSheet(); if (el.dataset.p) { UI.pTab = el.dataset.p === 'muscles' ? 'body' : el.dataset.p; goTo(el.dataset.tab); if (el.dataset.p === 'muscles') setTimeout(() => window.scrollTo({ top: 0 }), 160); if (el.dataset.p === 'body') setTimeout(() => document.querySelector('#view .recovery + .w-card')?.scrollIntoView({ behavior: smooth(), block: 'center' }), 160); } else go(el.dataset.tab); },
  'badges-go': () => { closeSheet(); UI.badgesAll = true; UI.editTpl = null; goTo('settings'); setTimeout(() => (document.querySelector('.badges')?.closest('.card') || document.querySelector('[data-k="badgesAll"]'))?.scrollIntoView({ behavior: smooth(), block: 'start' }), 160); },
  // v0.10.266 : âge et taille, sans refaire tout le parcours (« Indique ta taille dans les réglages » n'avait pas de réglage)
  'pf-edit': () => {
    const p = profileOf(), t = p.height ? Math.round(p.height / 2.54) : null, num0 = (id, v, lab, min, max, ph = '') => `<input id="${id}" type="number" inputmode="numeric" min="${min}" max="${max}" placeholder="${ph}" aria-label="${lab}" value="${v ?? ''}">`;
    $('#sheet-title').textContent = tr('Mon âge et ma taille');
    $('#sheet-body').innerHTML = `<div class="grid2"><label class="field"><span>${tr('Âge')}</span>${num0('pf-age', p.age, tr('Âge'), 12, 99)}</label><label class="field"><span>${getLang() === 'en' ? 'Height' : 'Taille'}</span>${LEN() === 'in' ? `<div class="ob-ftin">${num0('pf-ft', t != null ? Math.floor(t / 12) : '', tr('Pieds'), 4, 7, 'ft')}${num0('pf-in', t != null ? t % 12 : '', tr('Pouces'), 0, 11, 'in')}</div>` : num0('pf-cm', p.height, getLang() === 'en' ? 'Height' : 'Taille', 120, 230, 'cm')}</label></div>
      <button class="primary block big" data-action="pf-save" style="margin-top:14px">${tr('Enregistrer')}</button>
      <p class="small muted center" style="margin:12px 0 0">${tr('Pour changer de niveau : « Refaire mon programme ».')}</p>`;
    showSheet();
  },
  'pf-save': () => {
    const v = (id) => num($(`#${id}`)?.value), p = profileOf(), t0 = p.height ? Math.round(p.height / 2.54) : null, t = LEN() === 'in' ? (v('pf-ft') || 0) * 12 + (v('pf-in') || 0) : 0;
    const age = v('pf-age'), h = LEN() === 'in' ? (t ? (t === t0 ? p.height : Math.round(t * 2.54)) : null) : v('pf-cm');
    if (age != null && (age < 12 || age > 99)) { toast(tr('Âge : entre 12 et 99 ans')); return; }
    if (h != null && (h < 120 || h > 230)) { toast(tr('Taille : entre 120 et 230 cm')); return; }
    S.settings.profile = { ...(S.settings.profile || {}), ...(h != null ? { height: h } : {}), ...(age != null && age !== p.age ? { age: Math.round(age), ageAt: dk() } : {}) };
    save(); buzz(10); closeSheet(); render(); toast(tr('Enregistré'));
  },
  start: (el) => { closeSheet(); startSession(el.dataset.tpl); },
  'prog-go': () => openTrain(0),   // v0.10.342 : le programme vit dans Entraînement
  'plan-go': (el) => {   // v0.10.262 : « Mon plan » ouvert, d'où qu'on vienne (h : la partie « Régler à la main »)
    closeSheet(); if (el.dataset.h) return subOpen('set-hand');
    subOpen('set-goal');
  },
  'act-other': () => { UI.foodDay = null; openActivity(null, true); },
  'act-past': () => openActivity(null, true, addDays(dk(), -1), true),   // v0.10.288 : un sport d'un jour passé
  // v0.9.35 · mode avancé : séance libre et retouches pendant la séance (js/session.ts)
  'free-start': () => { closeSheet(); startFree(); },
  // v0.9.39 : réglages de machine, gardés par exercice et montrés à chaque séance
  'memo-edit': (el) => openMemo(el.dataset.name),
  'ex-sheet': (el) => { if (UI.pickFor === 'browse' && $('#ex-list') && el.closest?.('#ex-list')) UI.peekQ = $('#ex-q')?.value || ''; else if (!el.closest?.('#sheet')) UI.pickFor = UI.pickFor === 'browse' ? null : UI.pickFor; openExSheet(el.dataset.name, !!el.classList?.contains('s3-how')); },
  'ex-peek': (el) => openExPeek(el.dataset.name, document.querySelector<HTMLInputElement>('#ex-q')?.value || ''),
  'ex-peek-back': () => {   // retour à la liste des exercices, avec la recherche en cours
    openExPicker(true); const q = document.querySelector<HTMLInputElement>('#ex-q');
    if (q && UI.peekQ) { q.value = UI.peekQ; $('#ex-list').innerHTML = exListHTML(UI.peekQ); }
  },
  // v0.9.43 : unité des charges et mes disques
  'unit-set': (el) => {
    const to = el.dataset.u; if (to === U()) return;
    convertLoads(to); buzz(10); save(); render();
    toast(tr(to === 'lb' ? 'Charges en livres : programme et historique convertis' : 'Charges en kg : programme et historique convertis'));
  },
  'gear-open': () => openGear(),
  'gear-db': (el) => {   // v0.9.71 : inventaire d'haltères
    const u = U(), g = gear(), k = el.dataset.k, v = el.dataset.v;
    // v0.10.251 · une seule paire : l'écart vaut la paire, donc rien d'autre n'existe
    const was = dbGear(), one = onePair(), std = u === 'lb' ? 5 : 2;
    const db = k === 'one' ? (was ? { ...(g.db || {}), step: one ? std : was.max, max: was.max } : g.db) : k === 'step' ? (v === 'all' ? undefined : { ...(g.db || {}), step: +v }) : { ...(g.db || {}), max: +v, ...(one ? { step: +v } : {}) };
    S.settings.gear = { ...(S.settings.gear || {}), [u]: { ...g, db } };
    buzz(6); save(); render(); UI.gearI != null && S.active ? openPlates(UI.gearI) : openGear();
  },
  'set-w-to': (el) => { const it = curItem(el), old = it.w; it.w = +el.dataset.w; logW(it, old); const n = ownUp(it, old); buzz(8); save(); render(); toast(n ? tr('{w} : vise {n} reps', { w: `${kg(it.w)} ${U()}`, n }) : tr('Charge : {w}', { w: `${kg(it.w)} ${U()}` })); },
  'gear-plate': (el) => {
    const u = U(), p = +el.dataset.p, all = u === 'lb' ? PLATES_LB : PLATES, have = new Set(platesList());
    if (have.has(p)) { if (have.size <= 1) { toast(tr('Garde au moins un disque')); return; } have.delete(p); } else have.add(p);
    S.settings.gear = { ...(S.settings.gear || {}), [u]: { ...gear(), plates: all.filter((x) => have.has(x)) } };
    if (S.settings.gear[u].plates.length === all.length) delete S.settings.gear[u].plates;
    buzz(6); save(); render(); UI.gearI != null && S.active ? openPlates(UI.gearI) : openGear();
  },
  'gear-bar': (el) => { const u = U(); S.settings.gear = { ...(S.settings.gear || {}), [u]: { ...gear(), bar: +el.dataset.b } }; buzz(6); save(); render(); UI.gearI != null && S.active ? openPlates(UI.gearI) : openGear(); },
  // v0.9.42 : objectifs par muscle
  'mv-open': (el) => openMuscle(el.dataset.g),
  'crv-all': (el) => { const n = el.dataset.name; plusAsk('curves', () => { if (n) openExSheet(n); else render(); }); },   // v0.10.315 · courbe de force depuis le début
  'mv-span': (el) => { const v = +el.dataset.v, go = () => { UI.mvSpan = v; buzz(6); render(); }; v > 1 ? plusAsk('muscles', go) : go(); },   // v0.10.42 · séries par muscle : 7 jours, 4 ou 12 semaines
  'mv-set': (el) => { const x = S.templates.flatMap((t) => t.exercises).find((e) => e.id === el.dataset.id); if (!x) return; x.sets = Math.max(1, Math.min(8, x.sets + +el.dataset.d)); buzz(8); save(); render(); openMuscle(UI.mvOpen); srSay(tr(pl(x.sets) ? '{n} séries' : '{n} série', { n: x.sets })); },   // v0.9.40 : fiche de l'exercice
  'memo-chip': (el) => { const t = $('#memo-txt') as HTMLTextAreaElement; if (!t) return; const v = t.value.trim(); t.value = `${v}${v && !/[,;]$/.test(v) ? ', ' : v ? ' ' : ''}${el.dataset.t.toLowerCase()} `; t.focus(); t.setSelectionRange(t.value.length, t.value.length); },
  'memo-save': () => {
    const v = (($('#memo-txt') as HTMLTextAreaElement)?.value || '').trim().replace(/[,\s]+$/, ''), k = norm(UI.memoFor || '');
    if (!k) return;
    S.exMemo = S.exMemo || {};
    if (v) S.exMemo[k] = v.slice(0, 140); else delete S.exMemo[k];
    closeSheet(); save(); render(); toast(tr(v ? 'Réglages enregistrés' : 'Réglages effacés'));
    if (UI.exSheet === UI.memoFor) setTimeout(() => openExSheet(UI.exSheet), 320);   // ouvert depuis la fiche : on y revient
  },
  'memo-del': () => { const k = norm(UI.memoFor || ''), was = S.exMemo?.[k]; if (S.exMemo) delete S.exMemo[k]; closeSheet(); save(); render(); toast(tr('Réglages effacés'), was == null ? undefined : () => { S.exMemo ||= {}; S.exMemo[k] ??= was; save(); render(); }); },   // v0.10.295 : rattrapable, comme les autres suppressions
  // v0.9.37 : semaine de décharge et progression au choix par exercice
  // v0.10.278 : depuis la loupe (« décharge » ne trouvait rien)
  'deload-ask': () => { if (deloadOn(dk())) { closeSheet(); return goTo('home'); } openChoices(tr('Semaine légère'), [{ action: 'deload-go', html: `<b>${tr('Commencer aujourd\'hui')}</b><span class="small muted">${tr('7 jours : une série de moins et des charges à 90 %. Utile toutes les 6 à 8 semaines, ou quand la fatigue s\'accumule.')}</span>` }]); },
  'deload-go': () => { closeSheet(); goTo('home'); ACTIONS['deload-start'](); },
  'deload-start': () => { S.settings.deload = { start: dk(), end: addDays(dk(), 6) }; buzz(10); save(); render(); toast(tr('Semaine légère : 7 jours, une série de moins')); },
  'deload-later': () => { S.settings.deload = { ...(S.settings.deload || {}), snooze: addDays(dk(), 7) }; save(); render(); toast(tr('Je te le reproposerai dans une semaine')); },
  'deload-stop': () => { const d = S.settings.deload; d.end = addDays(dk(), -1); if (d.start > d.end) d.start = d.end; save(); render(); toast(tr('Semaine légère arrêtée : charges habituelles')); },
  'x-prog': (el) => { const x = S.templates.flatMap((t) => t.exercises).find((e) => e.id === el.dataset.id); if (!x) return; const v = el.dataset.v, go = () => { if (v === 'auto') delete x.prog; else x.prog = v; buzz(6); save(); render(); }; v === 'auto' || v === x.prog ? go() : plusAsk('tech', go); },   // v0.10.325 : revenir en Auto est toujours libre, un réglage posé reste
  'sx-add': () => { UI.pickFor = 'session'; openExPicker(); },
  // une série de moins : le programme sait combien étaient prévues (2 sur 3, il avance ; 1 sur 3, il ne bouge pas), comme « Finir plus vite »
  // want : le nombre prévu, retenu au premier changement (« + » puis « − » ne le déplace pas)
  'sx-set': (el) => {
    const it = curItem(el), n = Math.max(1, it.setsDone, Math.min(12, it.sets + +el.dataset.d)); if (n === it.sets) return;
    it.want ??= it.cut ?? it.sets; it.sets = n; if (n < it.want) it.cut = it.want; else delete it.cut;
    if (dropNow(it, S.active, +el.dataset.i)) stopTimer(); else restNext();
    buzz(8); save(); render(); srSay(tr(pl(n) ? '{n} séries' : '{n} série', { n }));
  },
  'sx-move': (el) => {
    const a = S.active.items, i = +el.dataset.i, j = i + +el.dataset.d; if (j < 0 || j >= a.length) return;
    [a[i], a[j]] = [a[j], a[i]]; ssTidy(a, Math.min(i, j)); UI.open = j; UI.lastOpen = j; buzz(8); save(); render();   // v0.10.141 : enchaînements défaits comme dans l'éditeur
  },
  'sx-del': (el) => {
    const a = S.active.items, i = +el.dataset.i, it = a[i]; if (!it || it.setsDone || it.outcome) return;
    const id = S.active.id, nm = (x) => norm(x?.name || ''), before = a[i - 1]?.ss ? nm(a[i - 1]) : '', after = it.ss ? nm(a[i + 1]) : '';
    a.splice(i, 1); if (a[i - 1]?.ss) a[i - 1].ss = false; ssTidy(a); UI.open = null; UI.lastOpen = null; restNext(); buzz(15); save(); render();
    // « Annuler » : à sa place, avec son superset si les voisins n'ont pas bougé, et sans changer d'exercice si un autre est ouvert ou commencé
    toast(tr('{x} retiré de la séance', { x: tr(it.name) }), () => {
      const L = S.active?.id === id ? S.active.items : null; if (!L || L.some((x) => nm(x) === nm(it))) return;
      const k = Math.min(i, L.length), at = UI.open ?? S.active.open, cur = L[at], stay = !!cur && (UI.open != null || (cur.setsDone > 0 && !cur.outcome));
      L.splice(k, 0, it); it.ss = !!after && nm(L[k + 1]) === after; if (before && nm(L[k - 1]) === before) L[k - 1].ss = true;
      UI.open = stay ? at + (at >= k ? 1 : 0) : k; UI.lastOpen = null; restNext(); save(); render();
    });
  },
  'added-keep': () => {
    const s = UI.summary, t = tplById(s?.tpl), add = addedNew(s).map((x) => { const e = newExercise(x.name), pre = S.library?.[norm(x.name)]?.pre; return { ...e, sets: Math.min(12, e.sets + (x.more || 0)), ...(pre > e.w ? { pre } : {}) }; }); if (!add.length) return;
    t.exercises.push(...add); s.added = null;
    save(); buzz(12); render(); toast(tr('Ajouté à {x}', { x: tr(t.name) }), () => { const ids = new Set(add.map((x) => x.id)), u = tplById(s.tpl); if (!u) return; u.exercises = u.exercises.filter((x) => !ids.has(x.id)); save(); render(); });
  },
  // la machine est prise : on fait l'exercice d'après, l'app revient d'elle-même à celui-ci
  'swap-later': (el) => { closeSheet(); const i = +el.dataset.i, L = S.active?.items, k = +el.dataset.k; if (!L?.[k] || L[k].outcome) return; UI.open = k; UI.lastOpen = null; restNext(); buzz(8); render(); toast(tr('{x} : on y revient juste après', { x: tr(L[i].name) })); },
  'free-keep': () => {
    const last = summarySession(), res = (last?.results || []).filter((r) => r.outcome !== 'skip');
    if (!res.length) return;
    const name = (prompt(tr('Nom de la séance dans ton programme'), tr('Ma séance')) || '').trim(); if (!name) return;
    const kept = addToRotation({ id: uid(), name: name.slice(0, 40), rotation: true, own: true, exercises: res.map((r) => ({ ...newExercise(r.name), sets: r.sets })) });
    if (UI.summary.hide?.length) hidPut(kept.id, UI.summary.hide);   // v0.10.314 : gardée, elle sait encore quels exercices taire
    UI.summary.kept = true; save(); render(); toast(tr('« {x} » ajoutée à ton programme', { x: name }));
  },

  // v0.10.232 : un exercice passé qu'on rouvre repart où il en était (avant : il s'affichait comme déjà fait)
  'open-ex': (el) => { const it = curItem(el); UI.open = +el.dataset.i; UI.restSmall = true; if (it?.outcome === 'skip') { it.outcome = null; it.actual = null; save(); } render(); },

  'ob-next': () => {
    if (Date.now() - obAt < 400) return;
    const d = UI.obP; obRead(d);
    // v0.10.153 : un poids saisi mais hors limites a son propre message (avant : « Indique ton poids », comme si le champ était vide)
    const here = obSteps(d)[UI.ob || 0];
    if (here === 'you' && d.weight == null) { const typed = ($('#ob-weight') as HTMLInputElement)?.value.trim(); toast(typed ? tr('Poids entre {a} et {b} {u}', { a: Math.round(bwv(30)), b: Math.round(bwv(250)), u: BU() }) : tr('Indique ton poids : il sert à tout le reste')); $('#ob-weight')?.focus(); return; }
    const doubt = here === 'you' ? obDoubt(d) : null; if (doubt) { toast(doubt[1]); $(`#${doubt[0]}`)?.focus(); return; }
    if (here === 'mine' && !mineOk(d)) return;
    // v0.10.389 : le programme se recopie avant l'âge et la grossesse ; un exercice du cou devenu déconseillé sort ici, et on le dit
    if (here === 'you' && d.own) { let out = 0; for (const t of d.mine || []) { const n = t.ex.length; t.ex = t.ex.filter((x) => !neckNo(x.name, d)); out += n - t.ex.length; } if (out) toast(tr(NECK_NO[neckShut(d)] || 'Pas conseillé en ce moment')); if (!mineTemplates(d).length) { UI.ob = 1; obAt = Date.now(); renderOnboard(); return; } }
    if (here === 'rhythm') { goalReset(d); goalMonths(d); }   // le récap recalcule l'objectif proposé
    if (here === 'cardio') d.cardio = obCardio(d);   // la proposition devient un choix
    UI.ob = (UI.ob || 0) + 1; obAt = Date.now(); buzz(6); renderOnboard();
  },
  'ob-back': () => { if (Date.now() - obAt < 400) return; obAt = Date.now(); obRead(UI.obP); UI.ob = Math.max(0, (UI.ob || 0) - 1); renderOnboard(); },
  'ob-set': (b) => { const d = UI.obP, k = b.dataset.k, v = b.dataset.v; obRead(d); d[k] = ['days', 'minutes', 'months', 'cardioLv', 'cardioDays', 'renfoN'].includes(k) ? +v : k === 'bands' ? v === '1' : v; if (k === 'equip') d.bands = undefined; if (k === 'days') d.daysPick = true; if (k === 'months') d.monthsPick = true; else goalReset(d); if (k === 'goal') goalMonths(d); buzz(6); renderOnboard(true);
    // v0.10.236 : le champ qui vient de s'ouvrir (date des règles, du terme, de la naissance) se voit ; il restait sous le bouton Suivant
    if (k === 'cycle') setTimeout(() => document.querySelector('#onboard .ob-period')?.scrollIntoView({ behavior: smooth(), block: 'center' }), 80);
  },
  'ob-db': (b) => { const d = UI.obP; obRead(d); d.dbOne ??= onePair(); d.db = +b.dataset.v || null; d.dbAsked = true; buzz(6); renderOnboard(true); },
  'ob-db-one': () => { const d = UI.obP, G = dbGear(); obRead(d); d.dbOne = !(d.dbOne ?? onePair()); if (!d.dbAsked) { d.db = G?.max || null; d.dbAsked = true; } buzz(6); renderOnboard(true); },
  'ob-cy': (b) => { const d = UI.obP, k = b.dataset.k; obRead(d); d[k] = Math.min(k === 'plen' ? 10 : 45, Math.max(k === 'plen' ? 2 : 20, (d[k] || CY[k]) + +b.dataset.d)); buzz(6); renderOnboard(true); srSay(`${d[k]} ${tr('j')}`); },
  'ob-why': () => { UI.obP.why = !UI.obP.why; buzz(6); renderOnboard(true); },
  'ob-tpl': (b) => { const d = UI.obP; d.openTpl = d.openTpl === +b.dataset.i ? null : +b.dataset.i; buzz(6); unfold(`[data-action="ob-tpl"][data-i="${b.dataset.i}"]`, () => renderOnboard(true)); },
  // v0.10.63 · choix des unités dès l'inscription : poids du corps et distances (les charges se règlent dans Réglages, car elles se convertissent)
  'ob-units': (b) => { const d = UI.obP; obRead(d); const imp = b.dataset.v === 'i'; if (U() !== (imp ? 'lb' : 'kg')) mineConvert(d, imp ? 'lb' : 'kg'); setUnits(imp);   // v0.10.68 : les charges suivent aussi (même conversion que dans Réglages)
    save(); buzz(6); renderOnboard(true); },
  'ob-goalkg': (b) => {
    const d = UI.obP; obRead(d);
    const next = round1((d.goalKg ?? d.weight) + +b.dataset.d), g = GOALS[d.goal]; setTimeout(() => srSay(`${bwN(d.goalKg)} ${BU()}`), 0);   // à la butée aussi : le chiffre redit qu'il n'a pas bougé
    if (+b.dataset.d < 0 && d.weight && next < goalFloor(d) - 0.05) { d.bump = -1; buzz([25, 50, 25]); renderOnboard(true); return; }   // v0.10.201 : pas sous la zone santé
    // au-delà de la butée des calories : on ne bouge pas, on le montre (chiffre et bouton qui secouent, vibration)
    const away = Math.abs(next - (d.weight || 0)) > Math.abs((d.goalKg ?? d.weight) - (d.weight || 0));   // v0.9.61 : revenir vers son poids reste toujours possible
    if (d.weight && g?.dir && away && nutritionFor(obProfile(d), d.weight, round1((next - d.weight) / d.months)).capped) { d.bump = Math.sign(+b.dataset.d); buzz([25, 50, 25]); renderOnboard(true); return; }
    d.goalKg = next; d.goalPick = true; buzz(6); renderOnboard(true);
  },
  // v0.10.168 : un double toucher sur « Suivant » ne saute pas d'étape et ne termine pas la présentation sans montrer le plan
  'ob-end': () => { if (Date.now() - obAt < 400) return; obFinish(true); },
  'ob-skip': () => { const goal = UI.obP?.goal; UI.obP = { ...obDraft(), ...(goal ? { goal } : {}) }; obFinish(true); if ($('#sheet')?.hidden !== false) toast(tr('Programme de départ créé : tout se règle dans Profil')); },
  'ob-close': () => { UI.ob = 0; UI.obP = null; UI.obOpen = false; renderOnboard(); },
  // v0.10.1 · changer de thème ne redessine plus tout l'écran : le bouton choisi et la phrase dessous changent sur place
  // v0.10.12 · langue : on redessine tout, barre d'onglets comprise
  'lang-set': (b) => {
    if ((S.settings.lang || 'fr') === b.dataset.l) return;
    S.settings.lang = b.dataset.l === 'en' ? 'en' : 'fr'; save(); buzz(8);
    // v0.10.89 · tout se redessine une fois le dictionnaire chargé (v0.10.75 : anglais à la demande). Avant, la présentation
    // se redessinait tout de suite, encore en français, à la première ouverture (dictionnaire pas encore là).
    const after = () => {
      render();   // applique la langue et refait les onglets
      if ($('#onboard')) { renderOnboard(true); ($('#onboard .ob-lang .on') as HTMLElement | null)?.focus(); }   // v0.10.21 : choisie dès l'accueil de la présentation
      if ($('#gate')) { renderGate(); ($('#gate .gate-lang .on') as HTMLElement | null)?.focus(); }   // v0.10.88 : et dès l'écran du compte (le focus reste sur le choix)
    };
    if (S.settings.lang === 'en') loadEN().catch(() => {}).finally(after); else after();
  },
  theme: (b) => {
    if (S.settings.theme === b.dataset.t) return;
    S.settings.theme = b.dataset.t; save(); applyTheme(true); buzz(8);
    (b.closest('.seg') as HTMLElement)?.querySelectorAll('[data-action="theme"]').forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', String(x === b)); });
    const sm = b.closest('.set-seg')?.querySelector('small'); if (sm) { sm.textContent = themeTxt(b.dataset.t); sm.hidden = b.dataset.t !== 'auto'; }
    if (document.querySelector('canvas.chart')) render(); else { repaintColors(); ambient(); }   // les courbes se redessinent ; sinon seulement les couleurs de la page
  },
  'remind-ics': () => downloadReminders(),
  'ob-place': (b) => { const d = UI.obP; obRead(d); if (placeOf(d) === b.dataset.v) return; Object.assign(d, placeDefaults(b.dataset.v)); goalReset(d); buzz(6); renderOnboard(true); },
  'ob-have': (b) => { const d = UI.obP; obRead(d); Object.assign(d, haveToggle(d, b.dataset.k)); buzz(6); renderOnboard(true); },
  // v0.10.4 · Profil › Mon plan : changer de lieu ou de matériel ; les exercices qui ne vont plus sont remplacés
  'plan-place': (b) => { if (placeOf(profileOf()) !== b.dataset.v) equipAsk(placeDefaults(b.dataset.v)); },
  'plan-have': (b) => equipAsk(haveToggle(profileOf(), b.dataset.k)),
  'plan-equip-ok': (b) => { closeSheet(); equipChanged(setEquip(JSON.parse(b.dataset.next))); },
  'ob-replay': () => { UI.obOpen = true; UI.ob = 1; UI.obP = obDraft(); renderOnboard(); },
  // changer d'objectif depuis Profil : calories et protéines recalculées pour le poids actuel, le programme reste
  'help-contact': () => { window.open('conditions.html', '_blank', 'noopener'); },   // v0.10.9 · le contact est dans les conditions d'utilisation
  'bug-open': () => openBug(),
  'bug-send': async (b) => {
    const f = $('#bug-txt') as HTMLTextAreaElement, t = f.value.trim(); if (t.length < 4) { toast(tr('Écris d\'abord ce qui s\'est passé')); f.focus(); return; }
    b.disabled = true;
    try { await sendBugNote(t); UI.bugTxt = ''; if (document.contains(f)) closeSheet(); toast(tr('Merci, ton message est envoyé')); }
    catch (e) { b.disabled = false; toast(cloudMsg(e)); }
  },
  'ob-bulk': (b) => { const d = UI.obP; obRead(d); d.bulk = b.dataset.v === '1'; goalReset(d); buzz(6); renderOnboard(true); },
  'plan-bulk': (b) => {   // v0.10.9 · Profil › Mon plan : recomposition conseillée ou prise de poids quand même
    S.settings.profile = { ...(S.settings.profile || {}), bulk: b.dataset.v === '1' };
    const W = weightStatus(), p = profileOf();
    if (W.now) goalApply(p, W.now);
    save(); buzz(8); render(); toast(tr(p.bulk ? 'Prise de poids · {k} kcal' : 'Recomposition · {k} kcal', { k: nf(S.settings.kcal) }));
  },
  'goal-set': (b) => {
    const KEYS = ['goal', 'plan', 'kcal', 'kcalSince', 'kcalLog', 'kcalBy', 'kcalOwn', 'protein'], St: any = S.settings, was = JSON.stringify(KEYS.map((k) => St[k])), pg = S.settings.profile?.goal, P0: any[] = S.settings.plan || [], d0 = planSign(P0), W = weightStatus();
    if (b.dataset.keep) return;   // v0.10.409 · l'objectif déjà choisi, plan en cours (settings.ts) : le toucher ne refait ni les dates ni les calories
    if (d0 && d0 === (GOALS[S.settings.goal] || GOALS.muscle).dir) P0[0].aims = { ...(P0[0].aims || {}), [S.settings.goal]: P0[P0.length - 1].kg };   // dans le plan : il suit ses règles de confidentialité
    if (b.dataset.g !== St.goal) goalKeep();
    S.settings.goal = b.dataset.g; S.settings.profile = { ...(S.settings.profile || {}), goal: b.dataset.g };
    const p = profileOf();
    if (W.now && !goalBack(p, W.now)) { const old = (St.plan?.[0] as any)?.was; if (old) delete old[p.goal]; goalApply(p, W.now); }
    save(); buzz(8); render(); toast(`${tr('Objectif : {x}', { x: tr(GOALS[b.dataset.g].name).toLowerCase() })}${W.now ? ` · ${nf(S.settings.kcal)} kcal` : ''}${W.now && nutritionFor(p, W.now).recomp ? ` (${tr('recomposition')})` : ''}`, () => { const V = JSON.parse(was), X: any = S.settings; KEYS.forEach((k, i) => { if (V[i] == null) delete X[k]; else X[k] = V[i]; }); if (X.profile) X.profile = { ...X.profile, goal: pg }; save(); render(); });
  },

  // Remplacer un exercice : alternatives du même groupe musculaire
  swap: (el) => {
    const i = +el.dataset.i, it = S.active.items[i];
    const name = it.orig || it.name, g = groupOf(name);
    const groups = g ? [g] : Object.keys(CATALOG);
    // v0.10.197 : aussi les exercices du programme absents d'une séance courte (sinon « pour toujours » doublait un exercice) ; jamais un exercice écarté (grossesse, zone ménagée)
    const inSession = new Set<any>([...S.active.items, ...(tplById(S.active.tplId)?.exercises || [])].map((x) => norm(x.name)));
    // v0.10.205 : hors salle, seulement ce qui se fait avec le matériel qu'on a (s'il en reste) ; le même mouvement d'abord, et le matériel est écrit
    const allow = equipSet(gearNow()), can = groups.flatMap((gr) => CATALOG[gr]).some((c) => fits(allow, c[0], c[5]) && !inSession.has(norm(c[0])));
    // v0.10.318 : nom sans muscle connu : tous les groupes sont proposés, le cou seulement si sa question de santé a déjà sa réponse
    const items = groups.flatMap((gr) => CATALOG[gr].filter((c) => !can || fits(allow, c[0], c[5])).map((c) => [swapRank(c, name), c]).sort((a, b) => a[0] - b[0]).map(([, c]) => c).filter(([n]) => (g === 'Cou' || neckAsked() || groupOf(n) !== 'Cou') && !inSession.has(norm(n)) && norm(n) !== norm(name) && !mamaFlag(n)?.swap && careLoad(n).l < 2).map(([n, , , , , e]) => {
      const st = exerciseSetup(n);
      return { action: 'swap-pick', data: { i, name: n }, html: `<span class="sw-row">${demoSlot(n)}<span class="grow"><b>${esc(tr(n))}</b><br><span class="small muted">${g ? '' : `${tr(gr)} · `}${equipTxt(e)}${st.w ? ` · ${kg(st.w)} ${U()}` : ''}</span></span></span>` };
    }));
    // v0.10.173 : pas de retour proposé vers un exercice écarté pour une zone ménagée ou la grossesse
    const there = !S.active.at || fits(allow, catalogOf(it.orig)?.name || '', catalogOf(it.orig)?.equip || 'm');   // v0.10.241 : ailleurs, la machine prévue n'est pas là
    if (there) if (it.orig && careLoad(it.orig).l < 2 && !mamaFlag(it.orig)?.swap) items.unshift({ action: 'swap-pick', data: { i, name: it.orig }, html: `<span class="sw-row">${demoSlot(it.orig)}<span class="grow"><b>${tr('Revenir à {x}', { x: esc(tr(it.orig)) })}</b><br><span class="small muted">${tr('exercice prévu')}</span></span></span>` });
    // v0.10.279 : souvent la meilleure réponse à « Machine prise ? » : passer à la suite et revenir. Pas au milieu d'un enchaînement
    const [cs, ce] = S.settings.advanced ? chainOf(S.active.items, i) : [i, i], later = cs === ce && !it.outcome ? S.active.items.findIndex((x, j) => j > i && !x.outcome && x.setsDone < x.sets) : -1;
    if (later >= 0) items.unshift({ action: 'swap-later', data: { i, k: later } as any, html: `<b>${tr('Faire l\'exercice suivant et revenir')}</b><span class="small muted">${esc(tr(S.active.items[later].name))}</span>` });
    openChoices(g ? tr('Remplacer ({g})', { g: tr(g).toLowerCase() }) : tr('Remplacer par'), items, true, 6);
  },
  'sheet-back': () => { buzz(6); sheetBack()?.(); },
  'ex-last': (el) => { const x = el.nextElementSibling as HTMLElement; buzz(6); x.hidden = false; el.remove(); reveal([...x.children]); },
  'choices-more': (el) => { const L = [...document.querySelectorAll<HTMLElement>('#sheet-body .menu-item[hidden]')]; L.forEach((x) => { x.hidden = false; }); el.remove(); reveal(L); L[0]?.focus({ preventScroll: true }); },
  'swap-pick': (el) => {
    const i = +el.dataset.i, it = S.active.items[i], name = el.dataset.name;
    if (it.setsDone > 0 && it.setsDone < it.sets && !it.outcome) return swapRest(i, name);
    const orig = it.orig || it.name;
    const aid = S.active.id;
    const apply = (forever) => {
      const it = S.active?.id === aid ? S.active.items[i] : null; if (!it) { closeSheet(); return; }   // v0.10.232 : une synchro a pu recréer la séance pendant le choix
      // v0.10.197 : le lien de superset appartient à l'emplacement (gardé) ; le repos suit le nouvel exercice
      // v0.10.285 : retour à l'exercice prévu : ses réglages dans CETTE séance, pas ceux d'une autre (le jour léger repartait avec la charge du jour lourd, et la gardait)
      const L = (tplById(S.active.tplId)?.exercises || []).filter((e) => norm(e.name) === norm(name)), home = norm(name) === norm(orig) ? L.find((e) => e.id === it.slot) || L[0] : null;
      const st: any = home ? { ...exerciseSetup(name), w: home.w, reps: home.reps, min: home.min ?? home.reps, max: home.max ?? home.reps, inc: home.inc, fails: home.fails || 0 } : exerciseSetup(name), ss = it.ss, rest = (home || L[0] || newExercise(name)).rest;
      const hush = hidSwap(S.active, it.name, name, orig);
      Object.assign(it, { name, w: st.w, reps: st.reps, min: st.min, max: st.max, inc: st.inc, fails: st.fails, bw: !!st.bw, note: cueOf(name), orig: norm(name) === norm(orig) ? null : orig, ...SWAP_RESET, cz: careLoad(name).hit.length ? careLoad(name).hit : undefined, log: undefined, setsDone: 0, uni: uniOf({ name }), warmDone: 0 });   // v0.10.141 : côté par côté et échauffement suivent le nouvel exercice   // v0.9.69 : rien ne reste de l'ancien exercice (décharge, reprise, cycle)
      if (ss !== undefined) it.ss = ss;
      if (rest) it.rest = rest;
      // v0.10.232 : reprise, décharge, après l'accouchement : le remplaçant suit l'allègement annoncé (avant : 100 % de la charge), et la charge normale revient ensuite
      it.w0 = undefined;
      { const li: any = sessionItem(name, home); if (li.kp) Object.assign(it, { w: li.w, reps: li.reps, kp: 1, base: li.base, ...(li.br ? { br: li.br } : {}) }); else if (li.w != null && li.w < (st.w ?? Infinity)) Object.assign(it, { w: li.w, back: li.back, base: li.base, gap: li.gap, gapF: li.gapF }); else if (li.br) Object.assign(it, { reps: li.reps, br: li.br, base: li.base }); else if (li.bk) Object.assign(it, { reps: li.reps, bk: li.bk, gap: li.gap, ...(li.hs != null ? { hs: li.hs } : {}) }); else if (li.hs != null) Object.assign(it, { reps: li.reps, hs: li.hs }); else if (S.active.soft || S.active.deload || S.active.recov) it.base = st.w; }
      if (home) { it.prog = home.prog; it.tech = home.tech; if (home.pre && !it.back) it.pre = home.pre; }
      // zone ménagée : la hausse prévue attend, comme à l'ouverture de la séance (dayItems)
      if (it.cz?.length && !it.back && !it.pre && !it.bk && !S.active.deload && !S.active.recov && !S.active.back && !S.active.reset) { const k = czKeep(it); if (k) Object.assign(it, k, it.base != null ? { base: k.w } : {}); }
      it.w0 = it.w ?? null;
      if (forever && it.orig) {
        const t = tplById(S.active.tplId), X = (t?.exercises || []).filter((e) => norm(e.name) === norm(orig)), x = X.find((e) => e.id === it.slot) || X[0];
        if (x) { Object.assign(x, { name, w: st.w, reps: st.reps, min: st.min, max: st.max, inc: st.inc, fails: st.fails, note: cueOf(name), ...(rest ? { rest } : {}) }); if (st.bw) x.bw = true; else delete x.bw; delete x.pre; delete x.uni; delete x.limit; }   // v0.10.108 : pas de rattrapage hérité de l'ancien exercice
        if (x && hush) hidPut(t.id, [...(S.care?.hid?.[t.id] || []), name]);   // v0.10.314 : gardé dans le programme, il se tait aussi les fois suivantes, dans un lien et chez un ami
        it.orig = null;
        if (!x) forever = false;   // v0.10.141 : séance libre ou exercice ajouté en séance : rien à mettre à jour dans le programme
      }
      closeSheet(); save(); UI.lastOpen = null; render();
      toast(tr(forever ? 'Programme mis à jour' : 'Remplacé pour aujourd\'hui'));
    };
    if (norm(name) === norm(orig)) return apply(false);
    UI.swapApply = apply;
    openChoices(tr('Remplacer {a} par {b} ?', { a: tr(it.name), b: tr(name) }), [
      { action: 'swap-scope', data: { f: 0 }, html: `<b>${tr('Seulement aujourd\'hui')}</b><span class="small muted">${tr('La prochaine fois, l\'exercice prévu revient')}</span>` },
      { action: 'swap-scope', data: { f: 1 }, html: `<b>${tr('Pour les prochaines séances aussi')}</b><span class="small muted">${tr('Remplace l\'exercice dans le programme')}</span>` },
    ]);
  },
  // variante plus facile (−1) ou plus dure (+1) du même mouvement, avec le même choix de portée que Remplacer
  variant: (el) => {
    const i = +el.dataset.i, name = freeVariant(S.active.items[i], +el.dataset.d);
    // v0.10.197 : une variante écartée (grossesse, zone ménagée) n'est pas prise
    if (name && (mamaFlag(name)?.swap || careLoad(name).l >= 2)) { toast(tr('Pas conseillé en ce moment')); return; }
    if (name) ACTIONS['swap-pick']({ dataset: { i, name } });
  },
  'swap-scope': (el) => { UI.swapApply?.(el.dataset.f === '1'); UI.swapApply = null; },

  // Stagnation : propositions
  stuck: (el) => {
    const i = +el.dataset.i, it = S.active.items[i];
    const light = it.w > 0 ? downLoad(it) ?? it.w : null;
    openChoices(tr('Débloquer la progression'), [
      ...(light ? [{ action: 'stuck-light', data: { i }, html: `<b>${tr('Alléger et repartir')}</b><span class="small muted">${tr('{a} → {b}, {n} reps, puis on remonte', { a: kg(it.w), b: `${kg(light)} ${U()}`, n: it.min })}</span>` }] : []),
      { action: 'swap', data: { i }, html: `<b>${tr('Changer d\'exercice')}</b><span class="small muted">${tr('Une variante relance souvent la progression')}</span>` },
      { action: 'sheet-close', html: `<b>${tr('Continuer comme prévu')}</b><span class="small muted">${tr('Sommeil et calories jouent beaucoup : vérifie-les')}</span>` },
    ]);
  },
  'stuck-light': (el) => {
    const it = S.active.items[+el.dataset.i];
    const inc = it.inc || 2.5;
    it.w = downLoad(it) ?? Math.max(inc, roundTo(it.w * 0.9, inc)); it.reps = it.min; it.fails = 0;
    (S.stuckReset || (S.stuckReset = {}))[norm(it.name)] = dk();   // v0.9.89 : la stagnation se recompte à partir d'ici
    closeSheet(); save(); render(); toast(tr('Charge allégée pour repartir'));
  },
  // v0.10.206 · exercice tenu (planche, gainage…) : chrono plein écran, la série se valide à la fin (ou aux secondes tenues)
  'hold-go': (el) => {
    const it = curItem(el), i = +el.dataset.i;
    takeSuggested(it);
    if (it.w == null && !it.bw) { toast(tr('Choisis d\'abord la charge')); return; }
    stopTimer();
    const id = S.active.id, k = it.setsDone, nm = norm(it.name);   // une synchro peut recréer les objets pendant le chrono : on retrouve la série par son contenu
    openFlow({ title: tr('Série {n}', { n: it.setsDone + 1 }), blocks: holdBlocks(it.name, it.reps, slot3d(it.name)).map((b) => (b.k === 'work' ? { ...b, cue: tr('Tu t\'arrêtes avant ? Le temps tenu est noté.') } : b)), stopTxt: 'J\'arrête', silentEnd: true,
      done: ({ held }) => { const x = S.active?.items?.[i]; if (x && S.active.id === id && norm(x.name) === nm && x.setsDone === k) ACTIONS['set-done']({ dataset: { i, ...(held && held < it.reps ? { reps: String(held) } : {}) } }); } });
  },
  'set-done': (el) => {
    const it = curItem(el), i = +el.dataset.i, adv = !!S.settings.advanced;
    startNow(S.active); takeSuggested(it);
    if (it.w == null && !it.bw) { toast(tr('Choisis d\'abord la charge')); return; }
    // v0.9.38 · dernière série au max (AMRAP) : on demande combien de reps
    if (adv && it.tech === 'amrap' && it.setsDone === it.sets - 1 && !el.dataset.reps) {
      return openStepper({ title: tr(timed(it.name) ? 'Combien de secondes à cette dernière série ?' : 'Combien de reps à cette dernière série ?'), sub: tr('Objectif : au moins {n}', { n: it.reps }), value: it.reps, min: 0, max: timed(it.name) ? 600 : Math.max(100, it.reps + 20), unit: timed(it.name) ? 's' : 'reps',
        onOk: (v) => ACTIONS['set-done']({ dataset: { i, reps: String(v) } }) });
    }
    if (it.setsDone < it.sets) { const n = el.dataset.reps != null ? +el.dataset.reps : it.reps; it.log = it.log || [];   // v0.9.71 : chaque série est notée, mode avancé ou non
      it.log.length = Math.min(it.log.length, it.setsDone); while (it.log.length < it.setsDone) it.log.push({ reps: it.reps, w: setWeight(it, it.log.length), ...(it.uni ? { l: it.reps, r: it.reps } : {}) });   // v0.10.130 : jamais de case vide (séries validées par « Tout fait » puis une annulée)
      it.log.push({ reps: n, w: setWeight(it, it.setsDone), ...(it.uni ? { l: n, r: n } : {}) }); }   // v0.9.36 : série notée à l'objectif, corrigeable
    UI.restWas = { it, k: it.setsDone, r: restNow() };
    it.setsDone = Math.min(it.sets, it.setsDone + 1); markPace(S.active, it);
    // v0.10.232 : « + Série » faite sur un exercice déjà validé : le résultat suit le carnet
    if (it.outcome && it.outcome !== 'skip' && it.setsDone === it.sets && it.log?.length >= it.sets) { const r = logOutcome(it); it.outcome = r.o; it.actual = r.o === 'done' ? null : r.actual; if (r.w != null) it.w = r.w; }
    buzz(30); UI.rep = null;
    // v0.10.235 · meilleure série : dite quand elle tombe (une fois, sauf si la suivante fait encore mieux)
    const best = bestNow(it); const top = !!best && best.k === it.setsDone - 1; if (top) buzz([30, 60, 90]); const said = best && best.k === it.setsDone - 1 ? `${tr('Meilleure série : {a}', { a: setTxt(best.x) })} · ` : '';
    // v0.9.38 · superset (2 exercices) ou circuit (v0.9.42, 3 ou plus) : on enchaîne sans repos, le repos vient après le tour
    const a = S.active.items, live = (x) => x && !x.outcome && x.setsDone < x.sets, [gs, ge] = chainOf(a, i);
    const nextIn = adv && ge > gs ? a.findIndex((x, j) => j > i && j <= ge && live(x)) : -1;
    const firstIn = adv && ge > gs && nextIn < 0 ? a.findIndex((x, j) => j >= gs && j <= i && live(x)) : -1;
    if (nextIn >= 0) { stopTimer(); UI.open = nextIn; UI.lastOpen = null; toast(`${said}${tr('Enchaîne : {x}', { x: tr(a[nextIn].name) })}`); }
    else if (firstIn >= 0 && firstIn !== i) { startRest(it.rest, tr('{x} ensuite', { x: tr(a[firstIn].name) }), it.name); UI.open = firstIn; UI.lastOpen = null; }
    else if (dropNow(it, S.active, i)) stopTimer();   // le repos partira après le drop set
    else if (adv && it.tech === 'rp' && it.setsDone === it.sets) startRest(15, tr('Repos-pause : encore quelques reps'));   // v0.9.42
    else if (it.setsDone < it.sets) startRest(it.rest, tr('Repos · série {i}/{n}', { i: it.setsDone + 1, n: it.sets }), it.name);
    // v0.10.232 : le repos continue entre deux exercices (il est compté dans la durée annoncée, mais n'était pas chronométré)
    else { const nx = a.find((x) => x !== it && !x.outcome && (x.setsDone < x.sets || (adv && x.tech === 'rp'))); if (nx) startRest(it.rest, tr('{x} ensuite', { x: tr(nx.name) }), it.name); else stopTimer(); }
    UI.justSet = i;
    save(); render();
    UI.justSet = null; restTop();
    if (top && !restOn() && nextIn < 0) toast(tr('Meilleure série : {a}', { a: setTxt(best.x) }));   // pendant le repos, elle est écrite à l'écran
    // v0.10.251 · deux reps ou plus sous l'objectif : proposer plus léger, une fois par exercice (avant, seulement après « Raté »)
    if (el.dataset.reps != null && !el.dataset.q && !it.la && !timed(it.name) && +el.dataset.reps <= it.reps - 2 && it.setsDone < it.sets && it.tech !== 'amrap' && nextIn < 0) { it.la = true; lighterAsk(i, it); }
    // v0.10.1 · lecteur d'écran : ce qui vient de se passer, en une phrase
    srSay(`${top && restOn() ? said : ''}${tr('Série {i} sur {n} validée', { i: it.setsDone, n: it.sets })}${it.setsDone < it.sets && T.on ? `. ${tr('Repos {t}', { t: restWords(Math.round(it.rest)) })}` : it.setsDone === it.sets ? `. ${dropNow(it, S.active, i) ? dropLine(it).replace(/<[^>]+>/g, '') : `${tr('{x} terminé', { x: tr(it.name) })}. ${nextWords()}`}` : ''}`);
    // v0.9.71 : dernière série faite (hors enchaînement) : l'exercice se valide seul ; « Trop facile » ou « Raté » restent possibles en le rouvrant
    // v0.10.145 : en fin d'enchaînement, TOUS les exercices du tour finis se valident (avant : seul le dernier, les autres pouvaient disparaître)
    if (nextIn < 0 && (firstIn < 0 || firstIn === i)) {
      const idx = adv && ge > gs ? Array.from({ length: ge - gs + 1 }, (_, k) => gs + k) : [i];
      const sid = S.active.id;   // v0.10.232 : retrouvé par séance et nom (une synchro recrée les objets)
      idx.forEach((j, n) => { const x = a[j];
        if (x && x.setsDone === x.sets && !x.outcome && !(adv && x.tech === 'rp') && !dropNow(x, S.active, j)) setTimeout(() => { if (S.active?.id === sid && S.active.items[j] && norm(S.active.items[j].name) === norm(x.name) && !S.active.items[j].outcome && S.active.items[j].setsDone === S.active.items[j].sets) ACTIONS.outcome({ dataset: { o: 'done', i: String(j), auto: '1' } }); }, (S.settings.advanced && !timed(x.name) && x.log?.length && x.log[x.log.length - 1].rir == null ? 7000 : 650) + n * 30); });   // v0.10.246 : en mode avancé, 7 s pour dire ce qu'il restait
    }
  },
  'x-tech': (el) => { const x = S.templates.flatMap((t) => t.exercises).find((e) => e.id === el.dataset.id); if (!x) return; const v = el.dataset.v, go = () => { if (v === 'none') delete x.tech; else x.tech = v; buzz(6); save(); render(); }; TECH_PLUS.includes(v) && v !== x.tech ? plusAsk('tech', go) : go(); },
  'x-ss': (el) => { const x = S.templates.flatMap((t) => t.exercises).find((e) => e.id === el.dataset.id); if (!x) return; if (x.ss) delete x.ss; else x.ss = true; buzz(6); save(); render(); },
  'set-undo': (el) => {
    const it = curItem(el); if (!it?.setsDone || it.outcome) return;   // déjà validé : on rouvre l'exercice d'abord
    it.setsDone--; if (it.log) it.log.length = Math.min(it.log.length, it.setsDone); const R = UI.restWas; UI.restWas = null; backToRest(R && R.it === it && R.k === it.setsDone ? R.r : null); buzz(15); save(); render(); restTop(); toast(tr('Série annulée'));
  },
  'measure-add': () => openMeasures(),
  'measure-save': () => saveMeasures(),
  // v0.10.164 : « Annuler » remet seulement la mesure supprimée (une synchro ou une saisie pendant le message reste)
  'measure-del': () => { const k = UI.mDay || dk(), gone = S.measures.find((m) => m.date === k); S.measures = S.measures.filter((m) => m.date !== k); save(); closeSheet(); render(); toast(tr('Mesure supprimée'), () => { if (gone && !S.measures.some((m) => m.date === k)) S.measures = [...S.measures, gone].sort((a, b) => a.date.localeCompare(b.date)); save(); render(); }); },
  'measure-key': (el) => { UI.mKey = el.dataset.k; render(); },
  ptab: (el) => { buzz(6); switchPart(PTABS.some(([k]) => k === UI.pTab) ? UI.pTab : 'activity', el.dataset.t, () => { UI.pTab = el.dataset.t; }); },
  'stat-list': () => openStatList(),
  'stat-pick': (el) => { closeSheet(); if (el.dataset.name === UI.statEx) return; UI.statEx = el.dataset.name; buzz(6); render(); },
  'my-ex': (el) => { UI.myEx = el.dataset.k; buzz(6); render(); },
  // bilan : semaine ou mois (v0.9.58) ; v0.9.78 : changé sur place, sans redessiner la page
  recap: (el) => { if (UI.recap === el.dataset.k || (!UI.recap && el.dataset.k === 'week')) return; UI.recap = el.dataset.k; buzz(6); if (!switchRecap(el, el.dataset.k)) render(); },
  'snacks-open': () => openSnacks(),
  // Activités en plus du programme (Nutrition)
  'act-add': () => openActivity(),
  'act-see': (el) => { const a = actsOf(el.dataset.day).find((x) => x.id === el.dataset.id); if (a) openActivity(a, false, el.dataset.day); },
  'act-edit': (el) => { const a = actsOf(fday()).find((x) => x.id === el.dataset.id); if (a) openActivity(a); },
  'act-sport': (el) => { UI.act.sport = el.dataset.s; buzz(8); refreshActivity(); },
  'act-all': () => { UI.act.all = true; refreshActivity(); $('#sheet-body .act-sport.on')?.focus({ preventScroll: true }); },
  'act-min': (el) => { UI.act.min = +el.dataset.m; buzz(8); refreshActivity(); },
  'act-step': (el) => { UI.act.min = Math.max(5, Math.min(600, (UI.act.min || 0) + +el.dataset.d)); buzz(8); refreshActivity(); srSay(`${UI.act.min} min`); },
  'act-int': (el) => { UI.act.int = el.dataset.v; buzz(8); refreshActivity(); },
  'act-ok': () => saveActivity(),
  'act-del': () => { const id = UI.act?.id, k = UI.act?.day || fday(), was = actsOf(k), gone = was.find((a) => a.id === id), at = was.indexOf(gone); closeSheet(); S.activities[k] = actsOf(k).filter((a) => a.id !== id); save(); render(); toast(tr('Activité supprimée'), () => { const cur = actsOf(k).slice(); if (gone && !cur.some((a) => a.id === id)) cur.splice(Math.min(at, cur.length), 0, gone); S.activities[k] = cur; save(); render(); if (cloudUser()) { cloudPushSummary(); cloudPushScores(); } }); if (cloudUser()) { cloudPushSummary(); cloudPushScores(); } },
  // calories conseillées recalculées (Profil › Mon objectif et nutrition)
  'kcal-advised': () => {
    const n = advisedNutrition(); if (!n) { toast(tr('Pèse-toi d\'abord : le calcul part de ton poids')); return; }
    setKcal(n.kcal); S.settings.protein = n.protein; save(); buzz(8); render();
    toast(tr('Nouvel objectif : {k} kcal · {p} g de protéines', { k: nf(n.kcal), p: n.protein }));
  },
  'avoid-set': (b) => {   // v0.10.41 · allergies : chacune s'allume ou s'éteint
    const v = b.dataset.v, cur = S.settings.avoid || [];
    S.settings.avoid = cur.includes(v) ? cur.filter((x) => x !== v) : [...cur, v]; save(); buzz(8); render();
  },
  'diet-set': (b) => {   // v0.10.40 · régime : filtre les idées de repas et de collations
    S.settings.diet = b.dataset.v; save(); buzz(8); render();
  },
  'daily-set': (b) => {
    S.settings.profile = { ...(S.settings.profile || {}), daily: b.dataset.v }; save(); buzz(8); render();
  },
  'force-update': (el) => forceUpdate(el),
  'view-retry': () => location.reload(),   // v0.10.79 : écran en erreur (render.ts safeView)
  'sub-open': (el) => { buzz(6); subOpen(el.dataset.s); },
  'sub-back': () => subBack(),
  'profile-back': () => go(UI.backTab && UI.backTab !== 'settings' ? UI.backTab : 'home'),
  more: (el) => { UI[el.dataset.k] = !UI[el.dataset.k]; unfold(`[data-action="more"][data-k="${el.dataset.k}"]`, () => render()); },
  'hist-more': (el) => {
    const n = UI.histN || 12, on = document.activeElement === el; UI.histN = n + 20; unfold('[data-action="hist-more"]', () => render());
    if (on) document.querySelectorAll<HTMLElement>('.hist-card .hist-row')[n]?.focus({ preventScroll: true });   // v0.10.312 : au clavier et au lecteur d'écran, on reprend à la première nouvelle séance (le focus restait dessous)
  },
  'hist-less': () => { UI.histN = 12; render(); const c = document.querySelector('.hist-card'); c?.getAnimations?.().forEach((a) => a.finish()); c?.scrollIntoView({ behavior: smooth(), block: 'start' }); },   // la carte glissait encore vers sa place : on visait l'ancienne
  'ag-week': (el) => { buzz(6); weekSheet(el.dataset.d); },
  'session-open': (el) => openSession(el.dataset.id),
  'session-share': (el) => shareSession(el.dataset.id),
  'share-send': () => shareSend(),
  'session-del': (el) => {
    const s = S.sessions.find((x) => x.id === el.dataset.id); if (!s) return;
    if (!confirm(tr('Supprimer la séance « {x} » du {d} ? Elle sort de l\'historique et de la série. Les charges déjà ajustées pour la prochaine fois ne changent pas.', { x: tr(s.name), d: fmtDate(s.date, { day: 'numeric', month: 'long' }) }))) return;
    // v0.10.154 : le résumé et les scores envoyés aux amis suivent tout de suite (avant : à la synchro suivante)
    S.sessions = S.sessions.filter((x) => x !== s);
    const names = new Set<string>((s.results || []).map((r) => norm(r.name))); redoRecords(names, s.date); goalsBack(names); levelKeep();   // v0.10.234 : trophées des séances suivantes et niveau recalculés, comme après une correction
    save(); closeSheet(); render();
    // elle restait dans le fil des amis sans un mot ; jamais retirée toute seule
    if (isPosted(s.id)) toast(tr('Séance supprimée'), () => unpostSession(s.id), tr('Retirer aussi du fil')); else toast(tr('Séance supprimée'));
    if (cloudUser()) { cloudPushSummary(); cloudPushScores(); }
  },
  'set-w': (el) => {
    const it = curItem(el), again = itemAgain(+el.dataset.i);
    const steps = U() === 'lb' ? [1, 2.5, 5, 10] : [0.5, 1, 2.5, 5];   // crans de − et + ; la valeur exacte se tape aussi
    // v0.10.246 · top set, série lourde faite : c'est la charge des séries allégées qu'on règle ; la lourde reste la référence
    if (S.settings.advanced && it.tech === 'topset' && it.w > 0 && it.setsDone > 0 && it.setsDone < it.sets) return openStepper({ steps, title: tr(it.name), sub: tr('Charge des séries allégées'), value: liveW(it), step: it.inc || 1, min: 0, max: U() === 'lb' ? 880 : 400, unit: U(), onOk: (v) => { const x = again(); if (!x) return; x.lw = round2(v); save(); render(); } });
    if (it.bw) return openStepper({ steps,   // v0.9.39 : lest (+) ou assistance (−) sur un exercice au poids du corps
      title: tr(it.name), sub: tr('Lest : charge ajoutée (ceinture, gilet). Assistance : en négatif (machine, élastique). 0 = poids du corps seul.'), value: it.w || 0, step: it.inc || 2.5, min: -100, max: 200, unit: U(),
      onOk: (v) => {
        const it = again(); if (!it) return;
        const old = it.w, now = round2(v) || null;
        // v0.10.232 : lest ajouté ou retiré en cours d'exercice : les séries déjà faites gardent le leur (0 = sans), sinon « 15 reps à 20 kg » pour des séries sans lest
        if (it.log?.length && it.setsDone < it.sets && (old || 0) !== (now || 0)) { for (const l of it.log) if (l && l.w == null) l.w = 0; it.w = now ?? 0; } else it.w = now;
        logW(it, old); save(); render();
      },
    });
    openStepper({ steps,
      title: tr(it.name), sub: tr(it.w == null ? 'Première fois : tu devrais pouvoir encore faire 2 ou 3 reps à la fin. Ajuste si besoin.' : 'Charge utilisée'), value: it.w ?? sugFor(it) ?? 10, step: it.inc || 1, min: 0, max: U() === 'lb' ? 880 : 400, unit: U(),
      onOk: (v) => { const it = again(); if (!it) return; const old = it.w; if (it.w == null) it.firstW = true; it.w = round2(v); logW(it, old); const n = ownUp(it, old); save(); render(); if (n) toast(tr('{w} : vise {n} reps', { w: `${kg(it.w)} ${U()}`, n })); stepsAsk(it, old ?? sugFor(it)); },
    });
  },
  // v0.10.330 · − et + à côté de la charge : la charge voisine qui existe, et le même chemin que la feuille « Charge »
  'w-adj': (el) => {
    const it = curItem(el), v = it ? stepW(it, +el.dataset.d) : null; if (v == null) return;
    const old = it.w, says = () => srSay(it.bw ? loadTxt(v, true) : `${kg(v)} ${U()}`); buzz(6); startNow(S.active);
    if (S.settings.advanced && it.tech === 'topset' && it.w > 0 && it.setsDone > 0 && it.setsDone < it.sets) { it.lw = v; save(); render(); says(); return; }   // série lourde faite : on règle les séries allégées
    if (it.bw) { if (it.log?.length && it.setsDone < it.sets) for (const l of it.log) if (l && l.w == null) l.w = 0; it.w = v; logW(it, old); save(); render(); says(); return; }   // séries déjà faites sans lest : elles le restent
    if (it.w == null) it.firstW = true;
    it.w = v; logW(it, old); const n = ownUp(it, old); save(); render(); if (n) toast(tr('{w} : vise {n} reps', { w: `${kg(v)} ${U()}`, n })); says();
  },
  'sess-end': () => { closeSheet(); ACTIONS.finish(null); },   // depuis une feuille : les questions de « Valider la séance » se posent quand même
  'warm-set': (el) => {
    const it = curItem(el), k = +el.dataset.k, on = document.activeElement === el && el.matches?.('.warm-next'); startNow(S.active);
    it.warmDone = (it.warmDone || 0) > k ? k : k + 1;   // toucher une série faite la décoche
    buzz(15); save(); render();
    if (on) $('#view .warm-next')?.focus?.({ preventScroll: true });   // au clavier : la série légère suivante, pas « Série 1 terminée »
  },
  plates: (el) => openPlates(+el.dataset.i),
  'plate-type': (el) => {
    S.settings.bars = S.settings.bars || {};
    S.settings.bars[norm(S.active.items[+el.dataset.i].name)] = el.dataset.t;
    save(); render(); openPlates(+el.dataset.i);
  },
  // v0.9.36 : corriger une série notée (reps, charge, reps en réserve)
  'set-edit': (el) => openSetEdit(+el.dataset.i, +el.dataset.k),
  'rir-quick': (el) => { const it = curItem(el), l = it.log?.[it.log.length - 1]; if (!l) return; l.rir = +el.dataset.v; buzz(8); save(); render();
    if (it.setsDone === it.sets && !it.outcome && it.tech !== 'rp' && !dropNow(it, S.active, +el.dataset.i)) ACTIONS.outcome({ dataset: { o: 'done', i: el.dataset.i, auto: '1' } }); },   // v0.9.41 : un appui, sans ouvrir la feuille
  'x-uni': (el) => { const x = S.templates.flatMap((t) => t.exercises).find((e) => e.id === el.dataset.id); if (!x) return; x.uni = !uniOf(x); buzz(6); save(); render(); },
  'se-step': (el) => {
    const e = UI.setEd, it = S.active.items[e.i], d = +el.dataset.d;
    const f = el.dataset.f;
    if (f === 'reps' || f === 'l' || f === 'r') { e[f] = Math.max(0, Math.min(timed(it.name) ? 600 : Math.max(100, e[f]), e[f] + d)); if (e.l != null) e.reps = Math.min(e.l, e.r); }
    else e.w = Math.max(it.bw ? -100 : 0, round2((e.w ?? it.w ?? 0) + d * (it.inc || 1)));   // v0.10.167 : au centième (palier 1,25 : 63,75 et non 63,8)
    buzz(6); $('#sheet-body').innerHTML = setEditHTML(); srSay(f === 'w' ? `${kg(e.w)} ${U()}` : `${e[f]} ${timed(it.name) ? 's' : 'reps'}`);
  },
  'se-rir': (el) => { const e = UI.setEd, v = +el.dataset.v; e.rir = e.rir === v ? null : v; buzz(6); $('#sheet-body').innerHTML = setEditHTML(); },
  'se-ok': () => {
    const e = UI.setEd, it = S.active.items[e.i];
    it.log[e.k] = { reps: e.reps, w: e.w, ...(e.l != null ? { l: e.l, r: e.r } : {}), ...(e.rir != null ? { rir: e.rir } : {}) };
    // v0.10.145 : série corrigée après validation → le résultat suit le carnet (avant : « fait » restait et la charge montait)
    if (it.outcome && it.outcome !== 'skip' && it.log.length >= it.sets) { const r = logOutcome(it); it.outcome = r.o; it.actual = r.o === 'done' ? null : r.actual; if (r.w != null) it.w = r.w; }
    UI.setEd = null; closeSheet(); save(); render();
  },
  outcome: (el) => {
    const it = curItem(el), i = +el.dataset.i, again = itemAgain(i), was = JSON.stringify(it), auto = el.dataset.auto === '1', dropped = dropNow(it, S.active, i), full = it.setsDone >= it.sets && it.tech !== 'rp';
    let o = el.dataset.o;
    if (o === 'skip' && it.setsDone >= it.sets && it.log?.length) o = 'done';   // v0.10.232 : toutes les séries sont faites (repos-pause, exercice rouvert) : « Passer » ne les efface pas
    if (o !== 'skip') startNow(S.active);
    // fromLog : le résultat vient du carnet (« Tout fait », validation toute seule) ; il est juste tel quel et n'est jamais réécrit
    const commit = (actual = null, fromLog = false) => {
      const it = again(); if (!it) return;
      // réponse changée pendant le repos (« Trop facile » puis « Moins de reps ») : on repart de l'exercice d'avant la première réponse
      const F = UI.feltWas, was0 = F && F.id === S.active.id && F.now === JSON.stringify(it) ? F.was : was; if (was0 !== was) { const b = JSON.parse(was0); for (const k of ['log', 'actual', 'w']) if (k in b) it[k] = b[k]; else delete it[k]; }
      // v0.10.232 : le carnet garde les séries notées (10, 10 puis « Raté » à 6 = 10 · 10 · 6). S'il est plein et qu'aucune série ne dit la réponse, la dernière la prend
      if (!fromLog && o === 'fail' && actual != null && it.log?.length >= it.sets && !it.log.some((l) => l && l.reps <= actual)) it.log.length = it.sets - 1;
      // v0.10.167 : « Trop facile : 15 reps » après toutes les séries notées à l'objectif : le carnet suit (force estimée, niveau et tonnage lisent le carnet)
      if (!fromLog && o === 'easy' && actual != null && it.log?.length >= it.sets) for (const l of it.log) if (l && l.reps < actual) { l.reps = actual; if (l.l != null) l.l = l.r = actual; }
      if ((o === 'easy' || o === 'fail') && S.settings.advanced && it.tech === 'topset' && !it.log?.length) it.log = [{ reps: actual ?? it.reps, w: setWeight(it, 0) }];   // v0.10.234 : les séries allégées comptent à leur charge
      // v0.10.189 : « Trop facile » ou « Raté » après quelques séries notées : le carnet est complété (sinon le tonnage du récap ne comptait que les séries notées)
      if ((o === 'easy' || o === 'fail') && it.log?.length) while (it.log.length < it.sets) { const n = actual ?? it.reps, side = it.log.some((l) => l?.l != null); it.log.push({ reps: n, w: setWeight(it, it.log.length), ...(side ? { l: n, r: n } : {}) }); }
      it.outcome = o; it.actual = actual; if (o !== 'skip') it.setsDone = it.sets;
      UI.feltWas = full && !fromLog && (o === 'easy' || o === 'fail') ? { id: S.active.id, was: was0, now: JSON.stringify(it) } : null;
      UI.open = null; UI.justDone = o === 'skip' ? null : i;
      // v0.10.232 : s'arrêter après 2 séries ne coupe pas le repos en cours ; il annonce l'exercice suivant
      if (o === 'skip' && T.on) { const nx = S.active.items.find((x) => !x.outcome); if (nx) T.label = tr('{x} ensuite', { x: tr(nx.name) }); else stopTimer(); } else if (dropped) { const nx = S.active.items.find((x) => x !== it && !x.outcome && x.setsDone < x.sets); if (nx) startRest(it.rest, tr('{x} ensuite', { x: tr(nx.name) }), it.name); else stopTimer(); } else if (!auto) { if (full) restNext(); else stopTimer(); }   // toutes ses séries étaient faites : le repos vers la suite continue
      buzz(40); if (auto) UI.autoAt = Date.now(); save(); render(); UI.justDone = null;
      toOpenEx();
      // v0.10.232 : « Annuler » remet l'exercice comme avant l'appui
      // v0.10.294 : validé tout seul après la dernière série : « Corriger » rouvre l'exercice (trop facile, moins de reps, une série à revoir), sans toucher au repos
      const undo = auto ? () => { const x = again(); if (!x) return; UI.open = i; UI.lastOpen = null; UI.restSmall = true; render(); toOpenEx(); } : () => { if (!again()) return; const b = JSON.parse(was); S.active.items[i] = b; UI.lastOpen = null; if (!b.outcome) { UI.open = i; UI.restSmall = true; } if (dropped) stopTimer(); save(); render(); };
      const nm = tr(it.name).replace(/ \([^)]*\)$/, '');   // v0.10.251 : sans la parenthèse, le message cachait la croix en grand texte
      if (o === 'done' && !fromLog) toast(tr('{x} : validé', { x: nm }), undo, auto ? tr('Corriger') : '');
      else if (o === 'skip') toast(tr(partOf(it) ? (pl(it.setsDone) ? '{x} : tes {n} séries sont gardées' : '{x} : ta série est gardée') : '{x} : passé', { x: nm, n: it.setsDone }), undo);
      else if (!fromLog) toast(tr(o === 'easy' ? '{x} : noté, trop facile' : timed(it.name) ? '{x} : noté, moins longtemps' : '{x} : noté, moins de reps', { x: nm }), undo);
    };
    if (o !== 'skip') takeSuggested(it);
    if (it.w == null && !it.bw && o !== 'skip') { toast(tr('Choisis d\'abord la charge')); return; }   // v0.9.69 : le poids du corps n'a pas de charge
    // v0.9.36 · séries notées : « Tout fait » complète les séries restantes à l'objectif, puis le résultat se lit dans les séries
    if (o === 'done' && S.settings.advanced && it.tech === 'topset') it.log ||= [];   // v0.10.234 : « Tout fait » sans cocher : les séries allégées comptent à leur charge
    // v0.10.235 : « − 8 reps + » puis « Tout fait » : la série en cours prend les reps choisies
    if (o === 'done' && it.setsDone < it.sets && repsNow(it, i) !== it.reps) { const v = repsNow(it, i); it.log ||= []; while (it.log.length < it.setsDone) it.log.push({ reps: it.reps, w: setWeight(it, it.log.length), ...(it.uni ? { l: it.reps, r: it.reps } : {}) }); it.log.length = it.setsDone; it.log.push({ reps: v, w: setWeight(it, it.setsDone), ...(it.uni ? { l: v, r: v } : {}) }); }
    if (o === 'done' && (it.log?.length || (it.log && S.settings.advanced && it.tech === 'topset'))) {
      while (it.log.length < it.sets) it.log.push({ reps: it.reps, w: setWeight(it, it.log.length), ...(it.uni ? { l: it.reps, r: it.reps } : {}) });
      const r = logOutcome(it);
      if (r.w != null) it.w = r.w;
      if (r.o !== 'done') { o = r.o; toast(tr(r.o === 'fail' ? failSays(it, r.actual) : '{n} {u} minimum : plus facile que prévu', { n: r.actual, u: timed(it.name) ? 's' : 'reps' })); commit(r.actual, true); return; }
    }
    const secs = timed(it.name), unit = secs ? 's' : 'reps', top = secs ? 600 : Math.max(100, it.reps + 20), partial = it.setsDone > 0 && it.setsDone < it.sets && it.log?.length > 0;
    // v0.10.232 : en cours d'exercice, « Raté » parle de la série du moment : elle est notée, les autres restent ; s'il en reste, on propose plus léger
    // v0.10.251 · rien de coché encore : la première série seulement, ou tout l'exercice (fait sans cocher) ? Avant, les séries restantes étaient comptées comme faites
    if (o === 'fail' && !it.setsDone && it.sets > 1 && !el.dataset.one && !el.dataset.all) return openChoices(tr(secs ? 'Moins longtemps : sur quoi ?' : 'Moins de reps : sur quoi ?'), [
      { action: 'outcome', data: { o: 'fail', i, one: 1 }, html: `<b>${tr('La 1re série')}</b><span class="small muted">${tr('On la note, et on adapte la suite')}</span>` },
      { action: 'outcome', data: { o: 'fail', i, all: 1 }, html: `<b>${tr('Tout l\'exercice')}</b><span class="small muted">${tr('Les {n} séries sont faites', { n: it.sets })}</span>` },
      { action: 'care-open', html: `<b>${tr('Ça fait mal')}</b><span class="small muted">${tr('Choisis l\'endroit : la suite de la séance s\'adapte')}</span>` }]);
    if (o === 'fail' && (partial || el.dataset.one)) return openStepper({ title: tr(secs ? 'Combien de secondes à la série {n} ?' : 'Combien de reps à la série {n} ?', { n: it.setsDone + 1 }), sub: tr('Objectif : {n} {u}', { n: it.reps, u: unit }), value: Math.max(0, it.reps - 2), min: 0, max: Math.max(0, it.reps - 1), unit,
      onOk: (v) => { if (!again()) return; ACTIONS['set-done']({ dataset: { i: String(i), reps: String(v), q: '1' } }); const x = again(); if (x && !x.outcome && x.setsDone < x.sets) lighterAsk(i, x); } });
    if (o === 'easy' && partial && !el.dataset.all) { const up = heavierFor(it); if (up) return openChoices(tr('Trop facile ?'), [
      { action: 'easy-up', data: { i, w: up }, html: `<b>${tr('Monter à {w} pour la suite', { w: `${kg(up)} ${U()}` })}</b><span class="small muted">${tr('Les séries déjà faites gardent leur charge')}</span>` },
      ...(catalogOf(it.name)?.equip === 'd' && !(dbGear() && it.w < dbGear()!.max) ? [{ action: 'db-top', data: { i, w: it.w }, html: `<b>${tr('Je n\'ai pas plus lourd')}</b><span class="small muted">${tr('{w} : ta paire la plus lourde. Continue avec plus de reps.', { w: `${kg(it.w)} ${U()}` })}</span>` }] : []),
      { action: 'outcome', data: { o: 'easy', i, all: 1 }, html: `<b>${tr('Tout l\'exercice est trop facile')}</b><span class="small muted">${tr(plusOn() ? 'Il est validé, et la prochaine séance montera' : 'Il est validé, avec les reps que tu as pu faire')}</span>` }]); }
    if (o === 'fail') return openStepper({ title: tr(secs ? 'Combien de secondes à ta série la plus dure ?' : 'Combien de reps à ta série la plus dure ?'), sub: tr('Objectif : {n} {u}', { n: it.reps, u: unit }), value: Math.max(0, it.reps - 2), min: 0, max: Math.max(0, it.reps - 1), unit, onOk: (v) => commit(v) });
    if (o === 'easy') return openStepper({ title: tr(secs ? 'Combien de secondes tu as tenu ?' : 'Combien de reps tu as pu faire ?'), sub: tr('Objectif : {n} {u}', { n: it.reps, u: unit }), value: it.reps + (secs ? 5 : 2), min: it.reps + 1, max: top, unit, onOk: (v) => commit(v) });
    commit();
  },
  // v0.10.245 · « Je n'ai pas plus lourd » : la paire du jour devient la plus lourde, l'exercice continue en reps
  'db-top': (el) => { const u = U(), db = dbGear(); S.settings.gear = { ...(S.settings.gear || {}), [u]: { ...gear(), db: { step: onePair() ? +el.dataset.w : db?.step || (u === 'lb' ? 5 : 2), max: +el.dataset.w } } }; save(); closeSheet(); setTimeout(() => ACTIONS.outcome({ dataset: { o: 'easy', i: el.dataset.i, all: 1 } }), 300); },
  // v0.10.251 · « J'ai bien du 6 kg » : la charge réglée au-dessus de l'inventaire devient la plus lourde
  'db-have': (el) => { const u = U(), db = dbGear(), w = +el.dataset.w; if (!(w > 0)) return; S.settings.gear = { ...(S.settings.gear || {}), [u]: { ...gear(), db: { step: db && db.step !== db.max ? db.step : u === 'lb' ? 5 : 2, max: w } } }; save(); buzz(10); render(); toast(tr('Noté : tes haltères vont jusqu\'à {w}', { w: `${kg(w)} ${U()}` })); },
  'part-stop': (el) => { closeSheet(); ACTIONS.outcome({ dataset: { o: 'skip', i: el.dataset.i } }); },
  'easy-up': (el) => { closeSheet(); ACTIONS['set-w-to'](el); },
  quit: () => (S.active?.kind === 'cardio' ? openChoices(tr('Quitter la séance ?'), [
    ...quitExtra(),
    ...(S.active.run && !S.active.ended ? [{ action: 'cd-stop', html: `<b>${tr('Terminer maintenant')}</b><span class="small muted">${tr('Ce qui est fait est enregistré')}</span>` }] : []),
    { action: 'abandon', html: abandonHTML() },
  ]) : openChoices(tr('Quitter la séance ?'), [
    ...quitExtra(),
    { action: 'finish', html: `<b>${tr('Valider ce qui est fait')}</b><span class="small muted">${tr(sessionEnough(S.active) ? 'Les séries faites sont gardées' : 'Pour compter, la séance doit avoir 2 exercices ou 6 séries')}</span>` },
    { action: 'abandon', html: abandonHTML() },
  ])),
  abandon: () => {
    // v0.10.294 : la seule perte définitive de la séance, à un doigt de « Valider ce qui est fait » : elle se rattrape quelques secondes (v0.10.309 : un cardio aussi, le chrono et le GPS repartent avec cardioTick)
    const a = S.active, keep = a && (a.kind === 'cardio' ? a.run : begun(a)) ? a : null, rest = keep && restNow();   // v0.10.302 : « Annuler » rend aussi le repos en cours
    closeSheet(); gpsStop(); S.active = null; stopTimer(); keepAwake(false); hideToast(); save(); render(true, 'zoom');
    if (keep) toast(tr('Séance non enregistrée'), () => { if (S.active || S.outing) return; S.active = keep; UI.mini = null; UI.open = null; UI.lastOpen = null; keepAwake(true); save(); if (rest) backToRest(rest); render(true, 'up'); backToEx(); });
  },
  finish: (el) => {
    const asked = !!el?.closest?.('#sheet');   // « Valider ce qui est fait » : la question est déjà posée
    closeSheet();
    if (S.active?.kind === 'cardio') {
      // v0.10.232 : arrêtée dans la première minute : rien ne compte (série, palier, historique), comme une sortie libre trop courte
      if (S.active.run && cdRaw(S.active) < 60) { (ACTIONS.abandon as any)(); toast(tr('Moins d\'une minute : rien n\'est enregistré')); return; }
      if (!S.active.ended) { cdStop(true); return; }
      if (!S.active.feel) { toast(tr('Dis-moi d\'abord comment c\'était')); return; }
      finishCardio(); return;
    }
    settleItems(S.active);
    if (!S.active.items.some((it) => (it.outcome && it.outcome !== 'skip') || partOf(it))) { toast(tr('Fais au moins une série. Pour arrêter : les options, en haut')); return; }
    // v0.9.69 : une séance presque entièrement passée ne compte pas pour la série, les défis et les badges
    if (!sessionEnough(S.active)) {
      return openChoices(tr('Séance très courte'), [
        { action: 'sheet-close', html: `<b>${tr('Continuer la séance')}</b><span class="small muted">${tr('Une séance compte à partir de 2 exercices (ou 6 séries)')}</span>` },
        { action: 'finish-light', html: `<b>${tr('Garder les charges et arrêter')}</b><span class="small muted">${tr('Les exercices faits sont gardés, la séance ne compte pas')}</span>` },
        { action: 'abandon', html: abandonHTML() },
      ]);
    }
    // v0.10.294 : « Valider la séance » touché en route enregistrait la séance sans rien demander, et sans retour possible
    const left = S.active.items.filter((x) => !x.outcome).length;
    if (left && !asked && !S.active.free) return openChoices(tr(pl(left) ? 'Il reste {n} exercices' : 'Il reste {n} exercice', { n: left }), [
      { action: 'sheet-close', html: `<b>${tr('Continuer la séance')}</b>` },
      { action: 'finish', html: `<b>${tr('Valider ce qui est fait')}</b><span class="small muted">${tr('Les séries faites sont gardées')}</span>` },
    ], false);
    finishSession();
  },
  'finish-light': () => { closeSheet(); finishSession(true); },
  // Séance cardio guidée
  'cd-go': () => cdGo(),
  'cd-pause': () => cdPause(),
  'cd-skip': () => cdSkip(),
  'cd-stop': () => { closeSheet(); cdStop(true); },
  'cd-again': () => { buzz(8); cdResume(); },
  'cd-cut': () => { buzz(8); cdCut(); },
  // v0.10.288 : « De zéro à 30 min » fini, on enchaîne sur la course d'endurance (le même parcours revenait sans fin)
  'cd-on': () => {
    if (!runOpen('run')) return plusAsk('run', () => ACTIONS['cd-on']());   // v0.10.325
    const s = UI.summary, r = runOn(); if (!r.n) return;
    const tell = () => { if (UI.summary?.track === 'run0') UI.summary.next = cdName(nextTemplate()); save(); render(); };
    if (s) s.moved = tr('La prochaine fois : {t}', { t: stageTxt('run', r.at) }); buzz(12); tell();
    toast(tr('Place à « Course : endurance »'), () => { r.undo(); if (UI.summary === s && s) delete s.moved; tell(); });
  },
  'cd-feel': (b) => { S.active.feel = b.dataset.f; buzz(8); save(); render(); },
  // Édition d'une séance cardio
  'cd-act': (b) => { const t = tplById(UI.editTpl), act = b.dataset.v; if (!t?.cardio || trackOf(t.cardio.track).act === act) return;
    setTrack(t, trackFor(act, t)); buzz(8); save(); render(); },
  'cd-track': (b) => { const t = tplById(UI.editTpl); if (!t?.cardio) return; const key = b.dataset.v, go = () => { setTrack(t, key); buzz(8); save(); render(); }; runOpen(key, t) ? go() : plusAsk('run', go); },
  'cd-stage': (b) => { const c = tplById(UI.editTpl)?.cardio; if (!c) return; c.stage = clampStage(c.track, c.stage + +b.dataset.d); c.ok = 0; c.bad = 0; if (c.top != null && c.stage > c.top) c.top = c.stage; buzz(8); save(); render(); },
  'summary-close': () => { UI.summary = null; UI.tab = 'home'; UI.editTpl = null; UI.edFrom = ''; render(true, 'zoom'); plusSoon('record'); },

  weigh: () => {
    const W = weightStatus();
    UI.weighDay = dk();
    const days = [0, 1, 2].map((i) => addDays(dk(), -i));
    openStepper({
      title: tr('Pesée'), sub: tr('Le matin, à jeun'), value: bwv(W.today?.kg ?? [...S.weights].sort((a, b) => a.date.localeCompare(b.date)).pop()?.kg ?? S.settings.plan[0]?.kg ?? 70),
      step: 0.1, min: bwv(30), max: bwv(250), unit: BU(), ok: tr('Enregistrer'),
      extra: `<div class="chips center" style="margin:-4px 0 14px">${days.map((d, i) => `<button class="chip ${i ? '' : 'on'}" data-action="weigh-day" data-d="${d}">${tr(['Aujourd\'hui', 'Hier', 'Avant-hier'][i])}</button>`).join('')}</div>`,
      check: (v) => weighDoubt(UI.weighDay || dk(), bwk(v)),
      onOk: (v) => {
        const d = UI.weighDay || dk();
        const before = avg7(d);
        S.weights = S.weights.filter((w) => w.date !== d); S.weights.push({ date: d, kg: bwk(v) }); save(); render();
        toast(weighToast(d, before)); levelAfter();   // le niveau de force dépend du poids (js/level.ts)
      },
    });
  },

  // v0.9.90 · historique des pesées (Progrès › Corps) : corriger ou supprimer une ancienne pesée
  'weigh-edit': (el) => {
    const d = el.dataset.d, w = S.weights.find((x) => x.date === d); if (!w) return;
    openStepper({
      title: tr('Pesée du {d}', { d: fmtDate(d, { day: 'numeric', month: 'long' }) }), sub: tr('Corrige la valeur'), value: bwv(w.kg), step: 0.1, min: bwv(30), max: bwv(250), unit: BU(), ok: tr('Enregistrer'),
      extra: `<button class="plain block danger-text" style="margin:-4px 0 10px" data-action="weigh-del" data-d="${d}">${tr('Supprimer cette pesée')}</button>`,
      check: (v) => (v === bwv(w.kg) ? '' : weighDoubt(d, bwk(v))),
      // v0.10.185 : validée sans changement en livres, la pesée ne dérive plus (80 kg → 176,4 lb → 80,01 kg)
      onOk: (v) => { S.weights = S.weights.filter((x) => x.date !== d).concat({ date: d, kg: v === bwv(w.kg) ? w.kg : bwk(v) }); levelKeep(); save(); render(); toast(tr('Pesée corrigée')); },   // correction : niveau recalculé sans fête
    });
  },
  'weigh-del': (el) => {
    const d = el.dataset.d, gone = S.weights.find((x) => x.date === d);
    S.weights = S.weights.filter((x) => x.date !== d); closeSheet(); save(); render();
    // v0.10.164 : « Annuler » remet seulement la pesée supprimée (une nouvelle pesée ou une synchro pendant le message reste)
    levelKeep(); save(); toast(tr('Pesée supprimée'), () => { if (gone && !S.weights.some((x) => x.date === d)) S.weights = [...S.weights, gone].sort((a, b) => a.date.localeCompare(b.date)); levelKeep(); save(); render(); });
  },
  'weigh-day': (el) => { UI.weighDay = el.dataset.d; stepClear(); document.querySelectorAll<HTMLInputElement>('[data-action="weigh-day"]').forEach((c) => c.classList.toggle('on', c === el)); const w = S.weights.find((x) => x.date === UI.weighDay); if (w) { SH.value = bwv(w.kg); renderStep(true); } },
  'dist-set': (el) => { S.settings.distUnit = el.dataset.u === 'mi' ? 'mi' : 'km'; save(); buzz(6); render(); toast(tr('Distances en {u}', { u: DU() })); },
  'bwunit-set': (el) => { S.settings.bwUnit = el.dataset.u === 'lb' ? 'lb' : 'kg'; save(); buzz(6); render(); toast(tr('Poids du corps en {u}', { u: BU() })); },
  step: (el) => { SH.value = round2(Math.min(SH.max, Math.max(SH.min, SH.value + +el.dataset.d * SH.step))); renderStep(true); },
  'step-size': (el) => { SH.step = +el.dataset.s; document.querySelectorAll('[data-action="step-size"]').forEach((c) => c.classList.toggle('on', c === el)); buzz(6); },
  'sheet-ok': () => {
    // valeur tapée au clavier : bornée, au dixième près ; une saisie vide ou illisible garde la dernière valeur valide
    const typed = num(($('#step-val') as HTMLInputElement | null)?.value);
    if (typed != null) SH.value = typed;
    const v = round2(Math.min(SH.max, Math.max(SH.min, SH.value)));
    // v0.10.231 : une valeur vérifiée (pesée) n'est jamais ramenée en silence à la borne : on le dit et la feuille reste ouverte
    if (SH.check) {
      const out = typed != null && (typed < SH.min || typed > SH.max), q = out ? tr('Entre {a} et {b} {u}.', { a: kg(SH.min), b: kg(SH.max), u: SH.unit }) : SH.sure === v ? '' : SH.check(v);
      if (q) { SH.sure = out ? null : v; if (out) SH.value = typed; stepAsk(q, !out); buzz([25, 50, 25]); return; }
    }
    if (typed != null && v !== typed) toast(tr('Valeur ramenée à {v}', { v: `${kg(v)} ${SH.unit}`.trim() }));
    const fn = SH.onOk; closeSheet(); fn?.(v);
  },
  // v0.10.211 : fermer la liste d'exercices pendant la saisie d'une séance passée ramène à la saisie (elle n'est pas perdue)
  'sheet-close': (el?) => { if (el?.classList?.contains('sheet-backdrop') && Date.now() - sheetAt < 450) return; if (UI.pickFor === 'hist' && UI.hE) return edSheet(); if (UI.pickFor === 'off' && UI.off) return offSheet(); const read = $('#sheet-title')?.textContent === tr('Bilan du mois'); offLeave(!!el?.closest?.('#sheet-body')); edLeave(); keepTyping(el); closeSheet(); if (read) plusSoon('month'); },
  'timer-add': (el) => {
    shiftTimer(+el.dataset.sec); if (T.on) announceRest(Math.max(0, Math.round((T.end - Date.now()) / 1000)));
    // v0.10.235 : le repos réglé vaut pour les séries suivantes du même exercice ; le programme, seulement si on le demande au bilan
    const it = T.on && T.who ? S.active?.items?.find((x) => norm(x.name) === norm(T.who)) : null;
    if (it) { it.rest0 ??= it.rest; it.rest = Math.max(15, Math.min(600, Math.round(T.total / 15000) * 15)); save(); }
  },
  'rest-keep': () => { const R = UI.summary?.rests || []; for (const r of R) for (const t of S.templates) for (const x of t.exercises || []) if (norm(x.name) === norm(r.name) && (t.id === r.tpl || ((x.min ?? x.reps) === r.min && (x.max ?? x.reps) === r.max))) x.rest = r.to; if (UI.summary) UI.summary.rests = null; save(); buzz(10); render(); toast(tr('Temps de repos gardés')); },
  'rep-adj': (el) => { const i = +el.dataset.i, it = S.active.items[i], v = Math.max(0, Math.min(Math.max(100, it.reps + 20), repsNow(it, i) + +el.dataset.d)); UI.rep = { id: S.active.id, i, k: it.setsDone, n: it.name, v }; buzz(6); render(); srSay(`${v} reps`); },
  'timer-stop': () => { const big = restOn(); stopTimer(); if (big) { UI.autoAt = Date.now(); render(); restTop(); } if (document.activeElement === document.body || (document.activeElement as HTMLElement)?.closest?.('#timerbar')) (document.querySelector('#view [data-action="hold-go"], #view [data-action="set-done"]') as HTMLElement | null)?.focus?.({ preventScroll: true }); },

  'edit-tpl': (el) => { UI.openX = null; UI.cdWas = undefined; if (!el.dataset.id) return edBack(); edOpen(el.dataset.id); },
  't-add': () => openChoices(tr('Nouvelle séance'), [...Object.entries<any>(MODELS).map(([n, list]) => ({ action: 't-model', data: { m: n }, html: `<b>${esc(tr(n))}</b>${PPL[n] ? `<span class="small muted">${tr(PPL[n])}</span>` : ''}<span class="mrow">${[...new Set<any>(list.map(groupOf))].map((g) => muscleBadge(g, 22)).join('')}</span>` })),
    { action: 't-cardio', html: `<b>${ic('heart', 'cd-ic-in')}${tr('Séance cardio')}</b><span class="small muted">${tr('Marche, course, vélo, elliptique, rameur ou corde, par paliers')}</span>` },
    { action: 't-model', data: { m: '' }, html: `<b>${tr('Séance vide')}</b><span class="small muted">${tr('Tu choisis tes exercices un par un')}</span>` }]),
  // v0.10.245 : reprise allégée refusée, on garde son palier
  'cd-full': () => { const a: any = S.active; if (!a?.back || a.run) return; a.stage = a.back.from; delete a.back; a.blocks = trackBlocks(a.track, a.stage); buzz(8); save(); render(); },
  't-cardio': () => {
    const p = profileOf(), act = CARDIO[p.cardioAct] ? p.cardioAct : 'walk', lv = p.cardioLv ?? 0, key = act === 'run' && (lv < 2 || !runOpen('run')) ? 'run0' : act;
    const t: any = { ...cardioTemplate(sameTrack(key) || { track: key, stage: startStage(key, lv, p), ok: 0, bad: 0 }), own: true };   // créée à la main : refaire son programme ne l'efface pas
    addToRotation(t);
    closeSheet(); save(); edOpen(t.id); toast(tr('Séance cardio créée : choisis ton activité'));
  },
  't-model': (el) => {
    const m = el.dataset.m, id = uid();
    const exercises = (MODELS[m] || []).map((n) => newExercise(n));
    addToRotation({ id, name: m || 'Nouvelle séance', rotation: true, own: true, exercises });
    closeSheet(); save(); edOpen(id); toast(m ? tr('Séance {x} créée : ajuste-la si besoin', { x: tr(m) }) : tr('Séance créée'));
  },
  't-del': () => {
    const t = tplById(UI.editTpl); if (!t) return;   // v0.10.141 : séance retirée entre-temps (synchro)
    if (!confirm(tr('Supprimer la séance « {x} » ? L\'historique est conservé.', { x: tr(t.name) }))) return;
    S.templates = S.templates.filter((x) => x !== t); save(); edBack();
  },
  'ex-eq': () => { UI.exEq = !UI.exEq; ACTIONS['ex-filt']({ dataset: { k: '' } }); },
  'ex-filt': (el) => {
    if (el.dataset.k === '0') { UI.exE = ''; UI.exG = ''; } else if (el.dataset.k) { UI[el.dataset.k] = el.dataset.v || ''; if (el.dataset.k === 'exE') UI.exEq = false; }
    buzz(6);
    const box = $('#ex-filts'), at = [...box.querySelectorAll('.ex-filt')].map((x: any) => x.scrollLeft);
    box.innerHTML = exFiltersHTML(); [...box.querySelectorAll('.ex-filt')].forEach((x: any, i) => { x.scrollLeft = at[i] || 0; });
    $('#ex-list').innerHTML = exListHTML($('#ex-q')?.value || ''); $('#ex-list').scrollTop = 0;
  },
  'x-add': () => { UI.pickFor = null; UI.xr = null; UI.picked = []; openExPicker(); },
  // v0.10.278 : du bouton de l'accueil à la séance du jour, sans repasser par la liste
  // (sans go(), qui referme l'éditeur : on tombait sur la liste)
  'tpl-edit': (el) => { closeSheet(); edOpen(tplById(el.dataset.id) ? el.dataset.id : null); },
  'x-in': (el) => { closeSheet(); if (!tplById(el.dataset.id)) return; edOpen(el.dataset.id); UI.openX = el.dataset.x; render(); setTimeout(() => document.querySelector('.xcard.open')?.scrollIntoView({ block: 'center' }), 80); },
  'tpl-turn': (el) => { const t = tplById(UI.editTpl); if (!t || !moveRotation(t, +el.dataset.d)) return; buzz(8); save(); render(); },
  // v0.10.327 : 3 fiches en gratuit (exceptions : plus.ts › roomPass)
  'cx-open': () => {
    const f = UI.pickFor, P = UI.picked, go = () => { UI.pickFor = f; UI.picked = P; UI.cx = null; openCustomEx(); };
    if (roomFor('custom')) go(); else plusAsk('custom', go);
  },
  'cx-set': (el) => { const v = $('#cx-name')?.value; if (typeof v === 'string') UI.cx.name = v; UI.cx[el.dataset.k] = el.dataset.v; buzz(6); openCustomEx(); },
  'cx-save': () => {
    if (!UI.cx) return; const was = UI.cx.edit, name = saveCustomEx(); if (!name) { toast(tr('Donne-lui un nom')); return; }
    save(); if (was) { render(); openExSheet(name); return toast(tr('Fiche enregistrée')); } ACTIONS['x-pick']({ dataset: { name } });
  },
  'cx-edit': (el) => { const x = own(S.customEx, norm(el.dataset.name)); if (!x) return; UI.cx = { name: x.name, g: x.g, equip: x.equip, kind: x.pattern === 'iso' ? 'iso' : 'comp', edit: true }; openCustomEx(); },
  'cx-del': (el) => {
    const k = norm(el.dataset.name), x = own(S.customEx, k); if (!x) return;
    if (!confirm(tr('Supprimer la fiche « {x} » ? Tes séances et ton historique la gardent, mais sans muscle ni matériel.', { x: x.name }))) return;
    const { [k]: gone, ...rest } = S.customEx; S.customEx = rest; save(); closeSheet(); render();
    toast(tr('Fiche supprimée'), () => { S.customEx = { ...(S.customEx || {}), [k]: gone }; save(); render(); });
  },
  'ex-browse': () => { UI.pickFor = 'browse'; openExPicker(); },
  'ex-browse-back': () => { UI.pickFor = 'browse'; openExPicker(true); const q = document.querySelector<HTMLInputElement>('#ex-q'); if (q && UI.peekQ) { q.value = UI.peekQ; $('#ex-list').innerHTML = exListHTML(UI.peekQ); } },
  'x-pick': (el) => {
    if (UI.pickFor === 'browse') { if (el.dataset.name) openExSheet(el.dataset.name); return; }
    if (UI.pickFor === 'hist') { const n = el.dataset.name || (prompt(tr('Nom de l\'exercice')) || '').trim().slice(0, 60); if (n) histPick(n); return; }   // v0.10.208 : séance de l'historique
    if (el.dataset.name && neckNo(el.dataset.name, pickWho())) { toast(tr(NECK_NO[neckShut(pickWho())] || 'Pas conseillé en ce moment')); return; }   // v0.10.318 : la liste le cache déjà ; ici, aucun chemin ne passe à côté
    if (UI.pickFor === 'off') { if (el.dataset.name) offPick(el.dataset.name); return; }   // v0.10.318 : « Séances sans l'app »
    // v0.10.318 : premier exercice du cou, une question de santé d'abord ; la liste revient ensuite
    if (el.dataset.name && groupOf(el.dataset.name) === 'Cou' && !neckAsked()) { const data = { ...el.dataset }, was = UI.pickFor; neckAsk(() => { UI.pickFor = was; return ACTIONS['x-pick']({ dataset: data }); }, () => { UI.pickFor = was; openExPicker(true); }); return; }
    if (UI.pickFor === 'ob' && UI.obP) { if (el.dataset.name) minePick(el.dataset.name); return; }   // v0.10.201 : programme recopié dans la présentation
    if (UI.pickFor === 'xswap') { if (el.dataset.name) swapIn(el.dataset.name); return; }   // v0.10.377 : à la place d'un exercice du programme
    if (UI.pickFor === 'session' && S.active) {   // ajout pendant la séance (mode avancé)
      const name = el.dataset.name || (prompt(tr('Nom de l\'exercice')) || '').trim(); if (!name) return;
      if (S.active.items.some((x) => norm(x.name) === norm(name))) { toast(tr('Déjà dans la séance : ajoute-lui des séries')); return; }   // v0.10.145 : un doublon réécrivait la charge du programme
      // v0.10.279 : rangé à la fin, sans quitter l'exercice en cours (avant : l'app sautait dessus) ; il s'ouvre seul quand il n'y a rien d'autre à faire
      const L = S.active.items, id = S.active.id, alone = L.every((x) => x.outcome); ssTidy(L); L.push({ ...sessionItem(name), add: true }); UI.pickFor = null;
      if (alone) { UI.open = L.length - 1; UI.lastOpen = null; }
      closeSheet(); save(); render(); toast(tr(alone ? '{x} ajouté à la séance' : '{x} ajouté à la fin', { x: tr(name) }), () => { const M = S.active?.id === id ? S.active.items : null, k = M ? M.findIndex((x) => norm(x.name) === norm(name) && x.add) : -1; if (k < 0 || M[k].setsDone || M[k].outcome) return; M.splice(k, 1); if (UI.open === k) UI.open = null; else if (UI.open != null && UI.open > k) UI.open--; UI.lastOpen = null; restNext(); save(); render(); });
      if (alone) setTimeout(() => document.querySelector<HTMLInputElement>('.ex-open')?.scrollIntoView({ behavior: smooth(), block: 'start' }), 60);
      return;
    }
    const t = tplById(UI.editTpl); if (!t) return;
    // v0.10.278 : la liste reste ouverte et coche ce qui est choisi (avant : elle se refermait, et un formulaire de 8 champs s'ouvrait à chaque exercice)
    const nm = el.dataset.name; if (!nm) return;
    const P = (UI.picked ||= []), same = (x) => norm(x.name) === norm(nm), at = t.exercises.findIndex((x) => same(x) && P.includes(x.id)), row = [...($('#ex-list')?.querySelectorAll?.('[data-action="x-pick"]') || [])].indexOf(el as any);
    if (at >= 0) { P.splice(P.indexOf(t.exercises[at].id), 1); t.exercises.splice(at, 1); if (t.exercises[at - 1]?.ss) t.exercises[at - 1].ss = false; ssTidy(t.exercises); }
    else {
      if (t.exercises.some(same) && !confirm(tr('« {x} » est déjà dans la séance. L\'ajouter une deuxième fois ?', { x: tr(nm) }))) return;
      const nx: any = newExercise(nm); Object.assign(nx, preOf(nm, nx.w)); t.exercises.push(nx); P.push(nx.id);
    }
    buzz(8); UI.openX = null; save(); render();
    const box = $('#ex-list');
    if (!box) { openExPicker(true); return; }   // retour de « Exercice perso »
    const y = box.scrollTop; box.innerHTML = exListHTML($('#ex-q')?.value || ''); box.scrollTop = y;
    { const L = [...box.querySelectorAll('[data-action="x-pick"]')] as HTMLElement[]; (L[row]?.dataset.name === nm ? L[row] : L.find((b) => b.dataset.name === nm))?.focus({ preventScroll: true }); }
    if ($('#ex-done')) $('#ex-done').textContent = pickedTxt();
  },
  'x-up': (el) => { const a = tplById(UI.editTpl)?.exercises; if (!a) return; const i = xIndex(a, el); if (!(i >= 1 && i < a.length)) return; [a[i - 1], a[i]] = [a[i], a[i - 1]]; ssTidy(a, i - 1); save(); buzz(8); render(); },
  'x-down': (el) => { const a = tplById(UI.editTpl)?.exercises; if (!a) return; const i = xIndex(a, el); if (!(i >= 0 && i < a.length - 1)) return; [a[i + 1], a[i]] = [a[i], a[i + 1]]; ssTidy(a, i); save(); buzz(8); render(); },
  'x-more': () => { UI.xMore = !UI.xMore; buzz(6); render(); },
  // v0.10.343 : − et + écrivent dans le champ, puis suivent le chemin de la saisie (bornes, « Aussi dans Push ? », résumé)
  'x-step': (el) => {
    const { id, k } = el.dataset, d = +el.dataset.d, x = S.templates.flatMap((tp) => tp.exercises || []).find((e) => e.id === id), inp = el.parentElement?.querySelector('input'); if (!x || !inp) return;
    const send = () => inp.dispatchEvent(new Event('change', { bubbles: true }));
    if (document.activeElement === inp && inp.value !== String(x[k] ?? '')) send();   // chiffre tapé, champ encore actif (Safari) : on repart de lui
    const v = k === 'w' ? tplLoad(x, d) : (x[k] || 0) + d * (k === 'rest' ? 15 : 1); if (v == null || (k === 'rest' ? v < 0 : k !== 'w' && v < 1)) return;
    if ((k === 'min' && v > x.max) || (k === 'max' && v < x.min)) return;   // l'un ne pousse pas l'autre
    const edge = (k === 'min' || k === 'max') && x.reps === x[k];   // les reps visées étaient au bord : elles le suivent, et « + » puis « − » revient au point de départ
    buzz(8); inp.value = String(v); send(); if (edge && x.reps !== x[k]) { x.reps = x[k]; const r = document.querySelector<HTMLInputElement>(`[data-xid="${id}"][data-xf="reps"]`); if (r) r.value = String(x.reps); save(); }
  },
  'x-open': (el) => { UI.xW = null; UI.openX = UI.openX === el.dataset.id ? null : el.dataset.id; buzz(6); unfold(`[data-action="x-open"][data-id="${el.dataset.id}"]`, () => render()); },

  food: (el) => {
    const k = el.dataset.d || fday(), v = el.dataset.v, sBefore = streak().n; if (k > dk()) return;
    if (S.food[k] === v) delete S.food[k]; else S.food[k] = v;
    buzz(20); save(); render(); foodRated();
    streakAfter(sBefore);
  },
  'nu-scan': (el) => { ACTIONS['meal-add'](el); openScanner(); },
  'meal-when': (el) => { const r = $('#meal-slots'); if (!r) return; r.hidden = !r.hidden; el.setAttribute?.('aria-expanded', String(!r.hidden)); buzz(6); },
  'meal-tab': (el) => { UI.mealTab = el.dataset.v; buzz(6); if (UI.tray?.sel) pickFood(UI.tray.sel); const q = $('#meal-q'), l = $('#meal-list'); if (q) q.value = ''; document.querySelectorAll<HTMLElement>('[data-action="meal-tab"]').forEach((c) => { const on = c.dataset.v === UI.mealTab; c.classList.toggle('on', on); c.setAttribute('aria-pressed', String(on)); }); if (l) { l.innerHTML = mealListHTML(); placeObjets(); } $('#sheet-body').scrollTop = 0; },
  'celeb-close': () => closeCeleb(),
  'celeb-share': () => { const sh = CELEB[0]?.share; closeCeleb(); if (sh) openCard('moment', sh, tr(sh.kind === 'rank' ? 'Partager ton niveau' : 'Partager ta série')); },
  'meal-add': (el) => { if (UI.tab !== 'food') UI.foodDay = null; UI.mealSlot = el?.dataset?.s || slotNow(); trayStart(el?.dataset?.pl); if (el?.dataset?.pl != null) UI.tray.way = 'mix'; if (el?.closest?.('#sheet') && el.closest('.dish-act, .nu-other') && UI.slotDay) { UI.tray.day = UI.slotDay; UI.tray.ok = foodStatus(UI.slotDay) === 'ok'; } openMealSheet(); },   // v0.10.351 : data-pl, compléter ce repas ; sans lui, un nouveau repas
  'food-day': (el) => { const d = el.dataset.d; if (!d || d > dk()) return; if (el.closest?.('#sheet')) closeSheet(); UI.foodDay = d === dk() ? null : d; buzz(10); render(false, d < (UI.lastFoodDay || dk()) ? 'back' : 'fwd'); UI.lastFoodDay = d; },
  'meal-slot': (el) => {
    const T0 = UI.tray, was = UI.mealSlot; UI.mealSlot = el.dataset.s; buzz(10);
    // v0.10.351 : le titre dit de quel moment est CE repas ; en changer le déplace en entier
    if (T0 && was !== UI.mealSlot) { const n = hereOf(T0.day, was, T0.pl || ''); T0.pl = moveDish(T0.day, was, T0.pl || '', UI.mealSlot); if (n) { toast(tr('Repas déplacé : {x}', { x: tr(UI.mealSlot).toLowerCase() })); } }
    const T = $('#sheet-title'), row = $('#meal-slots'); document.querySelectorAll<HTMLInputElement>('[data-action="meal-slot"]').forEach((c) => { c.classList.toggle('on', c.dataset.s === UI.mealSlot); c.setAttribute?.('aria-pressed', String(c.dataset.s === UI.mealSlot)); });
    if (T?.querySelector?.('.nu-when')) { T.innerHTML = mealTitle(UI.mealSlot); T.querySelector('.nu-when')?.focus?.({ preventScroll: true }); } if (row) row.hidden = true;
    const l = $('#meal-list'); if (l) { l.innerHTML = mealListHTML($('#meal-q')?.value || ''); l.scrollTop = 0; l.classList.remove('swap'); void l.offsetWidth; l.classList.add('swap'); placeObjets(); } if (UI.tray?.home) openMealSheet(); else stageDraw();
  },
  'meal-pick': (el) => UI.tray ? ACTIONS['meal-quick'](el) : openPortion({ name: el.dataset.name, kcal: +el.dataset.kcal, p: +el.dataset.p, c: el.dataset.c != null ? +el.dataset.c : undefined, f: el.dataset.f != null ? +el.dataset.f : undefined, g: +el.dataset.g || 0, unit: el.dataset.u, ...(el.dataset.q ? { q: +el.dataset.q } : {}), ...(el.dataset.m ? { mode: el.dataset.m } : {}), ...(el.dataset.pu ? { pu: 1 } : {}) }),   // v0.9.90 : la quantité de la dernière fois
  'meal-back': () => openMealSheet(),
  'meal-custom-open': () => openCustomMeal($('#meal-q')?.value.trim() || ''),
  'scan': () => openScanner(),
  'scan-lookup': () => lookupBarcode($('#scan-code')?.value || ''),
  'meal-slot-open': (el) => { UI.slotPl = el.dataset.pl ?? null; openSlot(el.dataset.s || '', el.closest?.('#sheet') && UI.slotDay ? UI.slotDay : fday()); },
  'meal-edit': (el) => {
    // v0.10.183 : depuis la feuille d'un moment ouverte avant minuit, le jour de la feuille (sinon le repas n'était plus trouvé)
    const day = UI.tray ? UI.tray.day : el.closest('#sheet') && UI.slotDay ? UI.slotDay : fday();
    const m = mealsOf(day).find((x) => x.id === el.dataset.id); if (!m) return;
    UI.slotBack = UI.tray ? null : el.closest('#sheet') ? (SLOTS.includes(m.slot) ? m.slot : '') : null;   // v0.9.93 : ouvert depuis un moment, on y revient après
    openPortion({ id: m.id, name: m.name, kcal: m.bk ?? m.kcal, p: m.bp ?? m.p, c: m.bc, f: m.bf, q: m.q || 1, g: m.g || 0, unit: m.u, mode: m.m, slot: m.slot || '', pu: m.pu, day });   // v0.10.110 : le jour du repas, pour un enregistrement après minuit
  },
  'portion-slot': (el) => { UI.portion.slot = el.dataset.s; document.querySelectorAll<HTMLElement>('[data-action="portion-slot"]').forEach((c) => c.classList.toggle('on', c === el)); buzz(6); },   // v0.9.99 : déplacer vers un autre moment
  'portion-q': (el) => { UI.portion.q = +el.dataset.q; buzz(10); refreshPortion(); },
  'portion-step': (el) => { UI.portion.q = Math.max(0.5, Math.min(10, Math.round((UI.portion.q + +el.dataset.d) * 2) / 2)); buzz(10); refreshPortion(); srSay(`${UI.portion.q} · ${portionNums().kc} kcal`); },
  'portion-mode': (el) => {
    const P = UI.portion; if (P.mode === el.dataset.m) return;
    P.mode = el.dataset.m;
    if (P.mode === 'q') P.q = Math.max(0.5, Math.round(P.q * 2) / 2); // retour aux portions : la demi-portion la plus proche
    buzz(10); refreshPortion();
  },
  'portion-g': (el) => { const P = UI.portion; if (!(P?.g > 0)) return; const g = Math.max(5, Math.min(3000, Math.round((shownGrams(P) + +el.dataset.d) / 5) * 5)); P.typed = true; setShown(P, g); buzz(10); refreshPortion(); srSay(`${g} ${P.unit || 'g'} · ${portionNums().kc} kcal`); },
  'portion-gset': (el) => { if (!(UI.portion?.g > 0)) return; UI.portion.q = +el.dataset.g / UI.portion.g; buzz(10); refreshPortion(); },
  'portion-ok': () => {
    const P = UI.portion;
    if (!(P.q > 0) || !Number.isFinite(P.q)) { toast(tr('Indique une quantité')); return; }   // v0.9.59 : eau, thé… (0 kcal) s'ajoutent quand même ; v0.10.111 : 2 g d'un aliment léger (arrondi à 0 kcal) aussi ; v0.10.130 : jamais une quantité infinie
    const extra = P.g ? { g: P.g, u: P.unit || 'g', m: P.mode } : {};
    if (!P.id && P.code) { const s = scanOf(P.code); if (s) keepScan(P.code, { ...s, q: P.q, m: P.mode }); }   // v0.10.237 : la quantité de ce produit, pour la prochaine fois
    // v0.10.237 : venu de « Ajouter un repas », on y revient, l'aliment dans l'assiette
    if (!P.id && UI.tray) { trayAdd([{ name: P.name, kcal: P.kcal, p: P.p, q: P.q, ...extra, c: P.c, f: P.f, ...(P.pu ? { pu: 1 } : {}) }], P.day); UI.tray.sel = ''; openMealSheet(); return; }   // sa quantité vient d'être choisie
    const T = P.id ? UI.tray : null; if (!T) closeSheet();   // v0.10.350 : réglé depuis l'assiette, on y revient
    if (!P.id) return addMeal(P.name, P.kcal, P.p, P.q, { ...extra, c: P.c, f: P.f, ...(P.pu ? { pu: 1 } : {}) }, P.day);   // v0.10.123 : protéines inconnues, toujours
    const k = P.day || fday(), m = mealsOf(k).find((x) => x.id === P.id); if (!m) return;
    const sBefore = streak().n, wasOk = foodStatus(k) === 'ok';
    const moved = P.slot != null && P.slot !== (m.slot || '') ? P.slot : null;
    if (moved != null) { m.slot = moved; if (UI.slotBack != null) UI.slotBack = moved; }
    Object.assign(m, { bk: P.kcal, bp: P.p, q: P.q, kcal: Math.round(P.kcal * P.q), p: Math.round(P.p * P.q), ...extra,
      ...(P.c != null ? { bc: P.c, bf: P.f, c: Math.round(P.c * P.q), f: Math.round(P.f * P.q) } : {}) });
    save(); render(); toast(moved != null ? tr('{x} : déplacé vers {s}', { x: tr(m.name), s: tr(moved || 'Autre') }) : tr('{x} : {k} kcal', { x: tr(m.name), k: nf(m.kcal) }));
    if (T) return openMealSheet();
    if (foodStatus(k) === 'ok' && !wasOk) streakAfter(sBefore);
    else slotReturn();
  },
  'portion-del': () => { const id = UI.portion.id, k = UI.portion.day || fday(); if (UI.tray) { delMeal(k, id); openMealSheet(); return; } closeSheet(); delMeal(k, id); slotReturn(); },
  // v0.9.99 · copier toute une journée : un jour passé vers aujourd'hui, ou hier vers aujourd'hui
  'day-copy': (el) => {
    const from = el.dataset.y ? addDays(dk(), -1) : el.dataset.d, list = mealsOf(from);   // v0.10.111 : « Même menu qu'hier » touché après minuit : la veille du nouveau jour
    if (!list.length) return;
    if (!el.dataset.to) UI.foodDay = null;
    // v0.10.245 : seulement les moments encore vides (le petit-déj déjà noté était compté deux fois), et un appui pour annuler
    const k = el.dataset.to || dk(), have = new Set(mealsOf(k).map((m) => m.slot || '')), add = list.filter((m) => !have.has(m.slot || ''));
    if (!add.length) { toast(tr('Ces repas sont déjà notés aujourd\'hui')); return; }
    const ids = addMeals(add.map((m) => ({ name: m.name, kcal: m.bk ?? m.kcal, p: m.bp ?? m.p, c: m.bc, f: m.bf, q: m.q || 1, slot: m.slot, g: m.g, u: m.u, m: m.m, pu: m.pu, pl: m.pl })), k, true);
    toast(tr(pl(ids.length) ? '{n} aliments copiés' : '{n} aliment copié', { n: ids.length }), () => { S.meals[k] = mealsOf(k).filter((m) => !ids.includes(m.id)); save(); render(); });
  },
  'meal-copy': (el) => {
    const day = UI.tray?.day || fday(), from = mealsOf(addDays(day, -1)).filter((m) => m.slot === el.dataset.s);   // v0.10.237 : le jour de la feuille, même après minuit
    // v0.10.283 : « Pour hier soir » : par l'assiette, la fermeture dit où c'est rangé
    const put = UI.tray?.eve ? (L, d) => { UI.tray.ids.push(...addMeals(L, d, true)); closeSheet(); } : (L, d) => { closeSheet(); addMeals(L, d); };
    if (!from.length) { closeSheet(); return; }
    put(from.map((m) => ({ name: m.name, kcal: m.bk ?? m.kcal, p: m.bp ?? m.p, c: m.bc, f: m.bf, q: m.q || 1, slot: m.slot, g: m.g, u: m.u, m: m.m, pu: m.pu, pl: m.pl })), day);   // v0.10.110 : protéines inconnues gardées, comme pour la journée
  },  'meal-custom': () => {
    const x = readCustom(); if (!x) return;   // v0.10.237 : par portion ou pour 100 g, macros facultatives (js/foodlog.ts)
    if (UI.cmFix) {
      const { id, day, q: q0 } = UI.cmFix, L = mealsOf(day), i = L.findIndex((y) => y.id === id), o = L[i]; UI.cmFix = null; const T = UI.tray; if (!T) closeSheet(); if (!o) return void (T && openMealSheet());
      const q = (q0 || o.q || 1) * (x.q || 1), rd = (v) => Math.round(v * q), next: any = { ...o, name: x.n, q, bk: Math.round(x.k), bp: x.p, kcal: rd(x.k), p: rd(x.p) };
      for (const k of ['bc', 'bf', 'c', 'f', 'pu']) delete next[k];
      if (x.c != null) Object.assign(next, { bc: x.c, bf: x.f || 0, c: rd(x.c), f: rd(x.f || 0) }); if (x.pu) next.pu = 1; if (x.g) { next.g = x.g; next.u ||= 'g'; next.m = x.q ? 'g' : next.m || 'q'; } else { delete next.g; delete next.u; delete next.m; }
      S.meals[day] = L.map((y) => (y.id === id ? next : y)); save(); buzz(10); render(); if (T) openMealSheet();
      toast(tr('Repas corrigé : {k} kcal', { k: nf(next.kcal) }), () => { S.meals[day] = mealsOf(day).map((y) => (y.id === id ? o : y)); save(); render(); if (UI.tray) trayDraw(); }); return;
    }
    if (UI.cmCode) keepScan(UI.cmCode, { ...x, u: 'g', own: true });
    const m = { name: x.n, kcal: x.k, p: x.p, c: x.c, f: x.f, q: x.q || 1, ...(x.g ? { g: x.g, u: 'g', m: x.m || 'q' } : {}), ...(x.pu ? { pu: 1 } : {}) };
    if (UI.tray) { trayAdd([m], UI.customDay || ''); openMealSheet(); } else { closeSheet(); addMeals([m], UI.customDay || ''); }
  },
  'meal-del': (el) => delMeal(fday(), el.dataset.id),   // v0.9.90 : « Annuler » pendant 5 s
  'hero-toggle': () => { S.settings.heroOpen = !S.settings.heroOpen; save(); const h = $('#hero'); h?.classList.toggle('open', S.settings.heroOpen); { const b = h?.querySelector('.fold-body') as HTMLElement | null; if (b) b.inert = !S.settings.heroOpen; } h?.querySelector('.fold-head')?.setAttribute('aria-expanded', S.settings.heroOpen); buzz(10); },
  'hero-open': () => { if (sickOn()?.k !== 'heavy' && !nextTemplate()) return ACTIONS['train-go']({ dataset: { v: '0' } }); if (!S.settings.heroOpen && $('#hero.fold')) ACTIONS['hero-toggle'](); $('#hero')?.scrollIntoView({ behavior: smooth(), block: 'start' }); },
  'rank-open': () => { closeSheet(); UI.summary = null; UI.editTpl = null; UI.rank = true; render(true, 'fwd'); },   // v0.10.293 : l'onglet reste le même, « Retour » y ramène (avant : toujours l'accueil)
  'rank-close': () => { UI.rank = false; render(true, 'back'); },
  // qui voit le niveau de force (v0.9.55) : personne, les amis, tout le monde
  'lvl-show': (el) => { S.settings.lvlShow = el.dataset.k; save(); render(); onlineLevel(); if (cloudUser()) cloudPushSummary(); toast(tr({ none: 'Niveau visible par toi seul', friends: 'Niveau visible par tes amis', all: 'Niveau visible par tous' }[el.dataset.k])); },
  // pause de la série : blessure, maladie, vacances (aucune semaine ne compte contre toi)
  'rank-pause': () => {
    const was = pauseOn();
    if (!pauseSet(!was)) { toast(tr('Plus de pause disponible : 4 semaines sur 12 mois au plus')); return; }
    toast(tr(was ? 'Pause terminée : bon retour !' : 'Série en pause'));
    save(); render();
  },
  // v0.10.245 : l'objectif ajusté d'après la balance est retenu (kcalBy) : le Profil ne propose plus aussitôt de revenir en arrière
  'kcal-up': () => kcalGo('kcal-up'),
  'kcal-down': () => kcalGo('kcal-down'),

  'photo-add': () => $('#photo-file').click(),
  'photo-open': (el) => {
    const p = PHOTOS.find((x) => x.id === el.dataset.id);
    if (!p) return;
    $('#sheet-title').textContent = fmtDate(p.date, { day: 'numeric', month: 'long', year: 'numeric' });
    $('#sheet-body').innerHTML = `<img class="photo-big" src="${esc(p.data)}" alt="">
      <button class="block danger" data-action="photo-del" data-id="${esc(p.id)}">${tr('Supprimer la photo')}</button>`;
    showSheet();
  },
  'photo-del': async (el) => {
    if (!confirm(tr('Supprimer cette photo ?'))) return;
    const gone = PHOTOS.find((x) => x.id === el.dataset.id);
    closeSheet(); await PDB.del(el.dataset.id); await loadPhotos(); render(); toast(tr('Photo supprimée'));
    photoForget(gone);
  },

  export: async () => {
    const name = `stedy-sauvegarde-${dk()}.json`;
    const blob = new Blob([JSON.stringify({ ...S, photos: PHOTOS })], { type: 'application/json' });
    const file = new File([blob], name, { type: 'application/json' });
    try {
      if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], title: tr('Sauvegarde Stedy') });
      else {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob); a.download = name; a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      }
      S.lastBackup = dk(); save(); render(); toast(tr('Sauvegarde créée'));
    } catch (e) { if (e?.name !== 'AbortError') toast(tr('Fichier impossible à créer : vérifie la place libre, puis réessaie')); }   // annulé : rien ; autre erreur : le dire
  },
  'body-local': () => {   // v0.9.73 : données de santé gardées sur le téléphone (ou de nouveau sauvegardées en ligne)
    const on = S.settings.bodyLocal !== true;
    if (on && cloudUser() && !confirm(tr('Garder poids, mensurations et repas seulement sur ce téléphone ? Ils seront retirés de la sauvegarde en ligne à la prochaine synchronisation, et tes autres appareils garderont leur propre copie.'))) { render(); return; }
    S.settings.bodyLocal = on; if (on) S.settings.bodyN = (S.settings.bodyN || 0) + 1; save(); buzz(8);   // bodyN : le compte va être vidé de ces listes, l'autre appareil doit le savoir (sync.ts)
    render(); toast(tr(on ? 'Poids, mensurations et repas : seulement sur ce téléphone' : 'Poids, mensurations et repas : de nouveau sauvegardés'));
  },
  'export-csv': async () => {   // v0.9.73 : séances (une ligne par série) et pesées, pour un tableur
    const name = `stedy-${getLang() === 'en' ? 'workouts' : 'seances'}-${dk()}.csv`, blob = new Blob([csvExport()], { type: 'text/csv;charset=utf-8' }), file = new File([blob], name, { type: 'text/csv' });
    try {
      if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], title: tr('Séances Stedy') });
      else { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); }
      toast(tr('Tableau exporté'));
    } catch (e) { if (e?.name !== 'AbortError') toast(tr('Fichier impossible à créer : vérifie la place libre, puis réessaie')); }
  },
  'dt-out': () => { buzz(6); openData('out'); }, 'dt-in': () => { buzz(6); openData('in'); }, 'dt-wipe': () => { buzz(6); openData('wipe'); },
  'dt-go': (el) => { closeSheet(); return ACTIONS[el.dataset.a]?.(el); },   // la feuille se ferme, puis le geste choisi
  import: () => $('#import-file').click(),
  // v0.10.82 · revenir aux données d'avant un import (v0.10.274 : avec un compte aussi ; ce qui a été noté depuis reste, voir undoImport dans sync.ts)
  'undo-import': () => {
    if (!undoable()) return;
    if (!confirm(tr('Remettre les données d\'avant l\'import ? Ce que tu as noté depuis reste. Tu pourras revenir en arrière. Les photos ne changent pas.'))) return;
    try { if (!undoImport()) { toast(tr('Mémoire pleine : exporte une sauvegarde dans Profil › Réglages › Compte et données')); return; } } catch (e) { toast(tr('Fichier invalide')); return; }
    render(true); toast(tr('Données d\'avant remises'));
  },
  reset: async () => {
    const acct = !!cloudUser();
    if (!confirm(acct
      ? `${tr('Repartir de zéro ? Tes séances, repas, mesures et photos seront effacés sur ce téléphone ET sur ton compte (tes autres appareils aussi). Action irréversible.')}\n\n${tr('Restent : ton compte, ton profil, tes amis et tes clubs. Tu quittes les défis en cours (ton score n\'y retombera pas à zéro).')}`
      : tr('Effacer TOUTES tes données, photos comprises ? Action irréversible.'))) return;
    // v0.9.62 : les anciennes publications du fil, au choix
    const pubs = acct && confirm(`${tr('Tes anciennes publications du fil (séances, records, badges, photos) restent visibles par tes amis.')}\n\n${tr('OK : les effacer aussi · Annuler : les garder')}`);
    let left = [];
    if (acct) {
      try {
        left = await resetOnline(pubs);
        await cloudWipeData();
      } catch (e) { toast(tr('Connexion nécessaire pour effacer aussi ton compte ({e})', { e: cloudMsg(e) })); return; }
    }
    // v0.10.151 : tout effacer garde la langue (un anglophone retombait sur l'accueil en français)
    const plus = S.settings?.plus, seen = S.settings?.plusSeen, pop = S.settings?.plusPop, gift = S.settings?.spendGift; const lang = S.settings?.lang; dropSession(); forgetLocal(); setS(defaults()); if (lang) S.settings.lang = lang; if (plus) S.settings.plus = acct ? plus : { ...plus, at: 0 }; if (seen) S.settings.plusSeen = seen; if (pop) S.settings.plusPop = pop; if (gift) S.settings.spendGift = gift;   // v0.10.311 : l'abonnement n'est pas une donnée à effacer
    if (acct) S.owner = cloudUser()?.id; else { forgetSync(); dropLost(); }   // v0.10.233 : le téléphone sait encore à qui il est ; sans compte connecté, il ne se compare plus à l'ancien état commun
    if (left.length) social().chLeft = Object.fromEntries(left.map((id) => [id, dk()]));   // défis de club quittés : pas de réinscription d'office
    save(); await PDB.clear().catch(() => {}); setPhotos([]); UI.tab = 'home'; render(true); renderOnboard(); toast(tr('Données effacées'));
  },
};

    // cycle menstruel (cycle.ts), grossesse et post-partum (mama.ts)

/* ---------- Bouton Retour d'Android (et Échap au clavier) ----------
   Retour ferme d'abord ce qui est ouvert (feuille, fête, niveau, édition d'une séance), puis ramène à l'accueil ;
   l'app ne se quitte que depuis l'accueil. Pour cela une entrée « garde » est posée dans l'historique tant qu'il y a
   quelque chose à fermer : Retour la consomme, on ferme, et on la repose s'il reste autre chose. */
export function backTarget() {
  if ($('#celebrate')?.isConnected === true) return () => closeCeleb();   // v0.10.218 : la fête passe devant les lecteurs plein écran
  if (UI.outOn && ($('#sheet').hidden || $('#sheet').classList.contains('closing'))) return () => ACTIONS[S.outing ? 'out-quit' : 'out-close']();   // v0.10.214 : sortie libre
  if (FL.o && ($('#sheet').hidden || $('#sheet').classList.contains('closing'))) return () => ACTIONS['flow-quit']();   // v0.10.206 : lecteur minuté ; une feuille ouverte par-dessus se ferme d'abord
  if (!$('#sheet').hidden && !$('#sheet').classList.contains('closing')) return sheetBack() || (() => ACTIONS['sheet-close']());   // v0.10.295 : d'abord la liste d'où l'on vient
  if ($('#gate') && UI.gateOpen && cloudState().skip && !CLOUD.required) return () => ACTIONS['gate-skip']();
  // v0.9.89 · présentation : Retour revient à l'étape d'avant (ou referme « Revoir la présentation ») au lieu de quitter l'app
  if ($('#onboard') && (UI.ob || 0) > (UI.obOpen ? 1 : 0)) return () => ACTIONS['ob-back']();
  if ($('#onboard') && UI.obOpen) return () => ACTIONS['ob-close']();
  if ($('#onboard') || $('#gate')) return null;
  if (restOn()) return () => ACTIONS['rest-small']();   // v0.10.330 : Retour réduit le repos et montre la série suivante
  if (inSess()) return () => ACTIONS.quit();   // en séance : on demande avant de quitter
  if (UI.summary) return () => ACTIONS['summary-close']();
  if (UI.rank) return () => ACTIONS['rank-close']();
  if (UI.editTpl) return edBack;
  if (subNow()) return subBack;
  // v0.10.293 : comme les boutons « Retour » de l'écran : du Profil à l'onglet d'avant, d'un club à la liste des clubs
  if (UI.tab === 'settings') return () => ACTIONS['profile-back']();
  if (UI.tab === 'friends' && UI.club) return () => ACTIONS['club-back']();
  if (UI.tab !== 'home') return () => go('home');
  return null;
}
export const NAV = { skip: 0, at: 0 };
export const hasGuard = () => { try { return !!history.state?.formeGuard; } catch (e) { return false; } };
/** Pose ou retire la garde selon qu'il y a quelque chose à fermer. */
export function syncBack() {
  // v0.10.222 : un retour est déjà parti (il n'agit qu'un instant plus tard) : deux événements rapprochés reculaient deux fois, hors de l'app
  if (NAV.skip) { if (Date.now() - NAV.at < 1500) return; NAV.skip = 0; }
  try {
    const need = !!backTarget();
    if (need && !hasGuard()) history.pushState({ formeGuard: 1 }, '');
    else if (!need && hasGuard()) { NAV.skip = 1; NAV.at = Date.now(); history.back(); }
  } catch (e) { /* historique indisponible */ }
}

export let rz;

/* ---------------- Démarrage ---------------- */

/* Mises à jour : l'app s'ouvre depuis le téléphone ; quand une nouvelle version est téléchargée,
   une barre propose « Mettre à jour » (on ne recharge jamais l'app sans le demander). */
export function showUpdate(worker) {
  if ($('#update')) return;
  const el = document.createElement('div');
  el.id = 'update'; el.className = 'update-bar'; el.setAttribute('role', 'status'); el.setAttribute('aria-live', 'polite');   // v0.10.144 : annoncée par les lecteurs d'écran
  el.innerHTML = `<span>${ic('zap')}${tr('Nouvelle version prête')}</span><button class="primary">${tr('Mettre à jour')}</button>`;
  el.querySelector<HTMLInputElement>('button').onclick = () => {
    let done = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (!done) { done = true; location.reload(); } });
    // v0.10.190 : le worker en attente est relu au toucher (celui de l'affichage a pu être remplacé par une version plus récente, ou déjà activé par une autre fenêtre : le bouton restait sur « … »)
    navigator.serviceWorker.getRegistration().then((r) => { const w = r?.waiting || worker; if (w && w.state !== 'redundant' && w.state !== 'activated') w.postMessage('skip'); else if (!done) { done = true; location.reload(); } }).catch(() => worker.postMessage('skip'));
    setTimeout(() => { if (!done && !S.active) { done = true; location.reload(); } }, 10000);
    el.querySelector<HTMLInputElement>('button').textContent = '…';
  };
  document.body.appendChild(el);
}
/** v0.10.137 · une partie chargée à la demande (traduction anglaise, aliments Ciqual, cartes de partage) introuvable : une
    nouvelle version a remplacé l'ancienne pendant que cette fenêtre restait ouverte. On propose de recharger (jamais sans le demander). */
export function showReload() {
  if ($('#update')) return;
  const el = document.createElement('div');
  el.id = 'update'; el.className = 'update-bar'; el.setAttribute('role', 'status'); el.setAttribute('aria-live', 'polite');   // v0.10.144 : annoncée par les lecteurs d'écran
  el.classList.add('again');
  el.innerHTML = `<span>${ic('zap')}${tr('Nouvelle version installée')}</span><button class="primary">${tr('Recharger')}</button>`;
  el.querySelector<HTMLInputElement>('button').onclick = () => location.reload();
  document.body.appendChild(el);
}
/** Bouton « Mettre à jour » du Profil : va chercher la dernière version tout de suite et l'installe ;
    si l'app est déjà à jour, le dit. */
export async function forceUpdate(btn) {
  if (!('serviceWorker' in navigator) || !location.protocol.startsWith('http')) { location.reload(); return; }
  btn.disabled = true; btn.textContent = tr('Recherche…');
  try {
    const reg = await navigator.serviceWorker.getRegistration();
    if (reg) await reg.update();
    const w = reg && (reg.waiting || reg.installing);
    if (w) {
      btn.textContent = tr('Installation…');
      const apply = () => { navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true }); w.postMessage('skip'); };
      if (w.state === 'installed') apply(); else w.addEventListener('statechange', () => { if (w.state === 'installed') apply(); });
      // v0.10.190 : installation ratée → on le dit et on ne recharge pas ; filet de 10 s seulement hors séance et sans saisie en cours (sinon la barre de mise à jour reste proposée)
      let gone = false;
      w.addEventListener('statechange', () => { if (w.state === 'redundant' && !gone) { gone = true; btn.disabled = false; btn.textContent = tr('Mettre à jour'); toast(tr('Pas de connexion : réessaie plus tard')); } });
      setTimeout(() => { if (gone) return; const typing = document.activeElement?.matches?.('input, textarea, select'); if (!S.active && !typing) location.reload(); else if (reg.waiting) showUpdate(reg.waiting); }, 10000);
      return;
    }
    toast(tr('Stedy est à jour (v{v})', { v: APP_VERSION }));
  } catch (e) { toast(tr('Pas de connexion : réessaie plus tard')); }
  btn.disabled = false; btn.textContent = tr('Mettre à jour');
}

/** Démarrage de l'app : appelé par js/app.ts une fois tous les modules chargés. */
export function boot() {
  errorsBoot();   // erreurs non prévues : envoyées pour qu'on les corrige (errors.ts)
  ACTIONS['push-try'] = (el) => { if (pushTry(!el.dataset.off) && !inSess()) ACTIONS['find-set']({ dataset: { k: 'others' } }); };   // v0.10.387
  Object.assign(ACTIONS, ACTIONS_DEFIS, ACTIONS_CLUBLOOK, ACTIONS_CLUBMEET, ACTIONS_FEEL, ACTIONS_CARE, ACTIONS_PERIOD, ACTIONS_SOCIAL, ACTIONS_FRIENDS, ACTIONS_PUSH, ACTIONS_AMIS, ACTIONS_CLUBS, ACTIONS_RECAP, ACTIONS_GUEST, ACTIONS_CARDS_LAZY, ACTIONS_FEEDLIFE, ACTIONS_PUBLIC, ACTIONS_IMPORT, ACTIONS_PROFILE);
  watchAvatars();   // photos de profil chargées à la demande (profile.ts)
  try { kbWatch(); } catch (e) { /* hors navigateur */ }   // v0.10.1 : clavier ouvert (ui.ts)
  // v0.9.55 : l'ancien rang devient un badge ; le niveau de force du jour est retenu (sans fête, v0.9.56 : il peut baisser)
  if (trialStart()) save();   // v0.10.315 : qui est déjà là a ses jours offerts aussi
  if (S.onboarded) { const a = keepOldRank(), was = JSON.stringify(S.settings.lvl ?? null); levelKeep(); if (a || JSON.stringify(S.settings.lvl) !== was) save(); }
  oldRankBadge();
  mamaBoot();   // v0.10.231 : supplément d'allaitement après un an (js/mama.ts)
  // défis, liens (social.ts) ; amis en ligne, compte (friends.ts) ; onglet Amis (amis.ts)
  Object.assign(ACTIONS, ACTIONS_AIM, ACTIONS_COMPOSE, ACTIONS_DISHES, ACTIONS_WARM, ACTIONS_FIND, ACTIONS_XSWAP, ACTIONS_TRAIN, ACTIONS_COMEBACK, ACTIONS_OFF, ACTIONS_RHYTHM, ACTIONS_PLUS, ACTIONS_THEME, ACTIONS_MADE, ACTIONS_MOVES, ACTIONS_MEET, ACTIONS_AWAY, ACTIONS_PACE, ACTIONS_REST, ACTIONS_3D, ACTIONS_SHEET, ACTIONS_STEPS, ACTIONS_CYCLE, ACTIONS_MAMA, ACTIONS_OBPLAN, ACTIONS_FLOW, ACTIONS_BACK, ACTIONS_MOB, ACTIONS_PROG, ACTIONS_HIST, ACTIONS_REC, ACTIONS_WATER, ACTIONS_FOODDAY, ACTIONS_QTY, ACTIONS_TOOLS, ACTIONS_LEARN, ACTIONS_CIRC, ACTIONS_SKILL, ACTIONS_LIFTS, ACTIONS_OUT, ACTIONS_NEWS, ACTIONS_MT, ACTIONS_DAY, ACTIONS_FOODLOG, ACTIONS_MENU, ACTIONS_SPEND, ACTIONS_REVIEW, ACTIONS_COMPARE, ACTIONS_PLUSUI, ACTIONS_FOCUS, ACTIONS_MVPRIO, ACTIONS_NECK);
  ACTIONS['scan-refresh'] = () => { const c = UI.portion?.code; if (c) lookupBarcode(c, true); };
  const CSV_MAX = 20e6, BACKUP_MAX = 100e6;   // historique CSV : 20 Mo ; sauvegarde (photos comprises, une par mois pendant des années) : 100 Mo
  const ONCE = new Set(['ob-end', 'ob-skip', 'set-done', 'celeb-close', 'finish', 'meal-copy', 'day-copy', 'meal-custom', 'act-add', 'x-pick', 'x-del', 'portion-ok', 'sheet-ok', 'amrap-ok', 'meal-add', 'mt-add', 'mt-one', 'finish-light', 'share-send', 'food', 'cd-skip', 'cd-pause', 'plus-start', 'plus-stop-ok', 'ob-next', 'ob-back', 'set-undo', 'meal-quick', 'set-add', 'sx-del', 'lf-add', 'lf-tray', 'wm-add', 'wm-tray', 'wm-shop', 'wm-new', 'off-save', 'back-keep', 'back-ease', 'plus-no', 'fo-go', 'fo-add', 'cp-add', 'meal-pick', 'cp-again', 'dish-del', 'q-del', 'cp-fat-ok', 'wm-now', 'rc-eat', 'pk-go', 'wm-fill', 'wm-none']);   // v0.10.109 : finish-light aussi (double toucher)
  let lastTap = { key: '', at: 0 }, foundT: any = 0;
  document.addEventListener('click', (ev: Ev) => {
    const el = ev.target.closest<HTMLInputElement>('[data-action]');
    if (!el || el.disabled) return;
    // v0.9.89 · une feuille qui se ferme n'accepte plus rien (double appui = repas ou série en double)
    if (el.closest('#sheet.closing, .celebrate.closing, #onboard.closing')) { ev.preventDefault(); return; }
    // v0.10.183 : feuille remplacée il y a moins de 400 ms : toucher ignoré (« Valider ce qui est fait » touché deux fois tombait sur « Garder les charges et arrêter »)
    // v0.10.196 : seulement si le 2e toucher vise une autre action (« + » touché deux fois vite dans une feuille qui se redessine compte deux fois) ; data-v distingue les choix d'une même action
    const key = `${el.dataset.action}|${el.dataset.i ?? ''}|${el.dataset.k ?? ''}|${el.dataset.v ?? ''}|${el.dataset.action === 'set-add' ? el.dataset.id : el.dataset.action === 'x-pick' || el.dataset.action === 'cp-add' ? el.dataset.name : el.dataset.action === 'meal-quick' || el.dataset.action === 'meal-pick' ? el.closest('.food-split')?.querySelector<HTMLElement>('[data-name]')?.dataset.name : ''}`;
    if (el.closest('#sheet') && key !== lastTap.key && Date.now() - +($('#sheet').dataset.swap || 0) < 400) { ev.preventDefault(); return; }
    // et les gestes qui ajoutent ou valident ne comptent qu'une fois en cas de double appui
    if (ONCE.has(el.dataset.action) && key === lastTap.key && Date.now() - lastTap.at < 400) { ev.preventDefault(); return; }
    // v0.10.279 : « Série 3 terminée » touché deux fois tombait sur « Drop set fait », apparu au même endroit : la consigne passait sans être vue
    if (el.closest('#view') && strayTap(el.dataset.action, el.dataset.i ?? '', lastTap.key, Date.now() - lastTap.at, Date.now() - (UI.autoAt || 0))) { ev.preventDefault(); return; }
    if (el.closest('.gest-row, .mv-line') && Date.now() - lastTap.at < 500) { ev.preventDefault(); return; }
    lastTap = { key, at: Date.now() };
    const fn = ACTIONS[el.dataset.action];
    if (fn) { ev.preventDefault(); if (shutsSheet(el)) closeSheet(); runAction(fn, el); }
  });
  document.addEventListener('focusin', (ev: Ev) => { if (ev.target.id === 'q-in') ev.target.select?.(); if (ev.target.id === 'meal-q' && UI.tray?.sel) pickFood(UI.tray.sel); });
  document.addEventListener('focusout', (ev: Ev) => { if (ev.target.id === 'q-in' && !(parseFloat(ev.target.value) > 0)) ev.target.value = ev.target.dataset.was || ''; });   // champ laissé vide : la quantité d'avant   // v0.10.352 : on cherche le suivant, la boîte de quantité laisse la place
  // Recherche en direct (repas, exercices)
  document.addEventListener('input', (ev: Ev) => runAction(() => {   // v0.10.81 : même filet que les boutons (v0.10.80)
    if (ev.target.id === 'q-in') return typeQty(ev.target);
    if (ev.target.id === 'aim-kg' || ev.target.id === 'aim-date') return aimTyped(ev.target);
    if (ev.target.id === 'bug-txt') { UI.bugTxt = ev.target.value; return; }
    if (ev.target.id === 'meal-q' && !ev.target.value && UI.tray?.home && hereAny()) return openMealSheet();   // cherché depuis le choix, puis effacé : l'assiette
    if (ev.target.id === 'meal-q') { $('#meal-list').innerHTML = mealListHTML(ev.target.value); placeObjets(); clearTimeout(foundT); if (ev.target.value.trim()) foundT = setTimeout(() => srSay(foundTxt($('#meal-list').innerHTML)), 700); }
    if (ev.target.dataset?.rc != null || ev.target.id === 'rc-q' || ev.target.id === 'rc-iq') recInput(ev.target);
    if (ev.target.id === 'pk-q') pkInput(ev.target);
    if (ev.target.id === 'steps-o' || ev.target.id === 'steps-l') stepInput(ev.target);
    if (ev.target.id === 'mx-w' || ev.target.id === 'mx-r') mxInput();
    if (ev.target.id === 'find-q') { UI.findQ = ev.target.value; paintFind(); return; }
    if (ev.target.id === 'hist-q') { UI.histQ = ev.target.value; UI.histN = 12; $('#hist-list').innerHTML = historyListHTML(); }
    if (ev.target.id === 'tr-q') { trainFind(ev.target.value); return; }
    if (ev.target.id === 'ex-q') { $('#ex-list').innerHTML = exListHTML(ev.target.value); }
    if (ev.target.id === 'portion-g') typePortionGrams(ev.target.value);
    if (ev.target.id === 'step-val') { const v = num(ev.target.value); if (v != null) SH.value = v; stepClear(); fitStep(); }   // − et + repartent de la valeur tapée
    if (ev.target.id === 'cd-km' && S.active?.kind === 'cardio') { const v = distK(num(ev.target.value)); S.active.km = v != null && v > 0 && v < 500 ? v : null; save(); }
    if (ev.target.id === 'act-own' && UI.act) {
      UI.act.own = Math.min(3000, Math.max(0, num(ev.target.value) || 0));
      const kc = actKcal(UI.act); $('#act-k').textContent = kc; const k2 = $('#act-k2'); if (k2) k2.textContent = kc;
    }
  }, ev));
  // Modifications : uniquement dans Réglages
  document.addEventListener('change', (ev: Ev) => runAction(() => {   // v0.10.81 : même filet que les boutons (v0.10.80)
    const t = ev.target;
    // v0.10.201 : poids visé tapé dans le plan : calories et rythme recalculés (un peu après, pour ne pas avaler l'appui qui a fermé le clavier)
    if (t.id === 'ob-target' && UI.obP && obSteps(UI.obP)[UI.ob || 0] === 'plan') { setTimeout(() => { if (UI.obP && document.activeElement?.id !== 'ob-target' && $('#ob-target')) { obRead(UI.obP); renderOnboard(true); } }, 250); return; }
    if (t.id === 'ob-age' && UI.obP) { document.querySelectorAll<HTMLElement>('#onboard [data-k="cycle"]').forEach((b) => { b.hidden = cyHide(b.dataset.v, { age: t.value, cycle: UI.obP.cycle }); }); return; }
    if (t.id === 'aim-kg' || t.id === 'aim-date') return aimTyped(t);
    if (t.dataset.off !== undefined) return offTyped(t);   // v0.10.318 : « Séances sans l'app »
    if (t.id === 'off-date' && UI.off) { offDate(t); return; }
    if (t.id === 'act-day' && UI.act) { const v = t.value; if (/^\d{4}-\d\d-\d\d$/.test(v) && v >= '2000-01-01' && v <= dk()) { UI.act.day = v; refreshActDay(); } return; }
    if (t.id === 'act-own-on' && UI.act) { UI.act.own = t.checked ? actKcal(UI.act) : null; refreshActivity(); if (t.checked) $('#act-own')?.select(); return; }
    if (t.dataset.xid) {
      const x = S.templates.flatMap((tp) => tp.exercises).find((e) => e.id === t.dataset.xid);
      if (!x) return;   // v0.10.161 : exercice retiré entre-temps (synchro)
      const f = t.dataset.xf, w0 = x.w;
      if (['sets', 'reps', 'rest', 'min', 'max'].includes(f)) {
        x[f] = Math.min({ sets: 20, rest: 900 }[f] ?? 100, Math.max(f === 'rest' ? 0 : 1, parseInt(t.value, 10) || 0));   // v0.10.117 : plafonds (20 séries, 15 min de repos, 100 reps)
        if (f === 'min' && x.max < x.min) x.max = x.min;
        if (f === 'max' && x.min > x.max) x.min = x.max;
        // v0.10.161 : les reps visées restent dans la fourchette (50 visées pour un max de 12 montait la charge tout de suite)
        if (['reps', 'min', 'max'].includes(f) && x.min != null && x.max != null) x.reps = Math.min(x.max, Math.max(x.min, x.reps));
      }
      // v0.10.161 : assistance bornée à -500 (on pouvait taper -5000)
      else if (f === 'w') x.w = Math.min(1000, x.bw ? (num(t.value) == null ? null : Math.max(-500, num(t.value))) : Math.max(0, num(t.value) || 0));   // v0.10.117 : charge négative seulement pour l'assistance (poids du corps)
      // v0.10.161 : palier entre 0,5 et 50 (250 ajoutait 250 kg à la réussite suivante ; 0 devient 0,5)
      else if (f === 'inc') x.inc = Math.min(50, Math.max(0.5, num(t.value) ?? x.inc ?? 2.5));
      else if (f === 'name') x.name = typedExName(t.value, x.name);
      else if (f === 'note') { const v = t.value.trim(); if (!x.note || v !== tr(noteOf(x))) x.note = v; }   // conseil du catalogue affiché traduit : gardé tel quel s'il n'a pas bougé
      else x[f] = t.value.trim();
      // l'en-tête de la ligne suit, sans redessiner l'écran (le champ suivant garde le focus)
      const head = t.closest?.('.xcard')?.querySelector<HTMLInputElement>('.xhead');
      // v0.10.161 : les champs chiffrés montrent la valeur retenue (bornée), pas celle tapée
      for (const k of ['sets', 'reps', 'rest', 'min', 'max', 'inc']) {
        const inp = document.querySelector?.<HTMLInputElement>(`[data-xid="${x.id}"][data-xf="${k}"]`);
        if (inp && x[k] != null && num(inp.value) !== x[k]) inp.value = String(x[k]);
      }
      if (head) { head.querySelector<HTMLInputElement>('b').textContent = tr(x.name); head.querySelector<HTMLInputElement>('.small').textContent = xSummary(x, false); }
      // v0.10.249 · charge réglée ici : la même ailleurs, si elle y était égale (Haut corrigé, Push restait à l'ancienne)
      if (f === 'w' && x.w !== w0 && x.w != null) {
        // v0.10.343 : plusieurs « + » de suite comptent depuis la charge de départ, et « Oui » prend la charge affichée à ce moment-là
        const from = UI.xW?.id === x.id ? UI.xW.w : w0; UI.xW = { id: x.id, w: from };
        const L = x.w === from ? [] : S.templates.flatMap((tp) => (tp.exercises || []).filter((y) => y !== x && norm(y.name) === norm(x.name) && y.w === from && y.min === x.min && y.max === x.max).map((y) => ({ y, n: tr(tp.name) })));
        if (L.length) { save(); toast(tr('Aussi dans {x} ?', { x: [...new Set(L.map((z) => z.n))].join(', ') }), () => { for (const { y } of L) y.w = x.w; UI.xW = null; save(); render(); }, tr('Oui')); return; }
      }
      return save();
    }
    if (t.dataset.tid) {
      const tp = tplById(t.dataset.tid);
      if (!tp) return;   // v0.10.161 : séance retirée entre-temps
      if (t.dataset.tf === 'name') { tp.name = t.value.trim() || 'Séance'; $('#title').textContent = tr(tp.name); fitTitle(); }
      if (t.dataset.tf === 'rotation') { setRotation(tp, t.checked); save(); return render(); }
      return save();
    }
    if (t.dataset.plan !== undefined) {
      const p = S.settings.plan[+t.dataset.plan];
      // v0.10.151 : saisi dans l'unité du poids du corps (en lb, 180 devenait 180 kg)
      const v = t.dataset.pf === 'kg' ? bwk(num(t.value)) : t.value;
      if (t.dataset.pf === 'kg' ? !(+v > 0) : !/^\d{4}-\d{2}-\d{2}$/.test(String(v))) return;   // v0.10.142 : un champ vidé ne met plus l'objectif à 0 kg ni n'efface l'étape
      p[t.dataset.pf] = v; planRepaint();
      return save();
    }
    // v0.10.161 : heure de rappel vidée : on remet l'heure gardée dans le champ au lieu d'enregistrer un vide (18:00 en silence)
    if (t.dataset.remind) { if (t.dataset.remind === 'time' && !/^\d\d:\d\d$/.test(t.value)) { t.value = remindTime(); return; } remindSet(t.dataset.remind, t.value); return; }
    if (t.dataset.pair) return pairChange(t);
    if (t.dataset.card) return cardChange(t);   // feuille de partage des cartes (js/cards.ts)
    if (t.dataset.cloud) return accountChange(t);   // compte en ligne (js/friends.ts)
    if (t.dataset.mama) return mamaChange(t);   // grossesse, post-partum (js/mama.ts)
    if (t.dataset.cycle) {   // réglages du cycle (Profil › Cycle et grossesse)
      const c = cyc(), k = t.dataset.cycle;
      if (k === 'on' && !t.checked && mamaSoft() && !confirm(tr('Moins de 12 semaines : reprendre tout de suite, sans étapes ? Seulement si ta sage-femme ou ton médecin est d\'accord, ou si la date notée est fausse.'))) { t.checked = true; return; }   // v0.10.275 : couper le suivi retire aussi la reprise prudente
      if (k === 'on') { if (c.on && !t.checked) mamaLeave(c.mode); c.on = t.checked; c.asked = true; UI.cyModes = c.on; if (c.on) mamaEnter(c.mode); save(); return render(); }   // v0.10.302 : le choix s'ouvre au premier réglage, puis se replie
      const v = parseInt(t.value, 10);
      if (k === 'len' && v >= 15 && v <= 60) c.len = v;
      if (k === 'plen' && v >= 1 && v <= 12) c.plen = v;
      return save();
    }
    if (t.dataset.setting) {
      const k = t.dataset.setting, val = t.type === 'checkbox' ? (t.checked ? '1' : '0') : t.value;
      const off = () => { if (t.type === 'checkbox') t.checked = false; else t.value = '0'; };
      if (k === 'notif' && val === '1') {
        if (!('Notification' in window)) { toast(tr('Notifications non disponibles ici')); off(); return; }
        Promise.resolve(Notification.requestPermission()).then((p) => {   // v0.10.142 : anciens Safari sans promesse
          S.settings.notif = p === 'granted'; save();
          if (p !== 'granted') { off(); toast(tr('Notifications refusées par le téléphone')); }
        });
        return;
      }
      if (k === 'name') { S.settings.name = t.value.trim(); return save(); }
      if (k === 'fx') { S.settings.fx = val === '1'; S.settings.fxSet = true; save(); ambient(); return render(); }   // v0.9.95 : le choix fait ici l'emporte sur la détection
      if (k === 'bands') { const n = setBands(val === '1'); render(); toast(val === '1' ? tr(profileOf().equip === 'gym' ? 'Élastiques notés : ils serviront aux remplacements' : 'Élastiques notés') : n ? tr(pl(n) ? 'Élastiques retirés : {n} exercices remplacés' : 'Élastiques retirés : {n} exercice remplacé', { n }) : tr('Élastiques retirés')); return; }
      if (k === 'gps') {   // la question du téléphone arrive ici, pas au premier pas
        S.settings.gps = val === '1'; save();
        if (val === '1') navigator.geolocation?.getCurrentPosition?.(() => {}, (e) => { if (e.code === 1) { S.settings.gps = false; save(); if (t.isConnected) t.checked = false; toast(tr('Position refusée par le téléphone')); } }, { enableHighAccuracy: true, timeout: 15000 });
        return;
      }
      if (k === 'easeBack') { setEase(val === '1'); if (val !== '1') offerFull(); return; }   // v0.10.318 (js/comeback.ts)
      if (k === 'waterOff') { if (val === '1') delete S.settings.waterOff; else S.settings.waterOff = true; save(); return; }
      if (k === 'advanced') { S.settings.advanced = val === '1'; save(); toast(tr(val === '1' ? 'Mode avancé activé' : 'Mode avancé coupé')); return; }
      if (k === 'perWeek') { const v = num(val); if (v != null && v > 0) setPerWeek(v); t.value = String(S.settings.perWeek); save(); planRepaint(); if (!askAdapt()) toast(tr('Objectif : {n} par semaine', { n: S.settings.perWeek })); return; }   // 7 jours au plus ; le passé garde son objectif
      if (k === 'kcal') { const v = num(val); if (v != null && v > 0) setKcal(Math.min(6000, Math.max(1000, v))); t.value = String(S.settings.kcal); save(); planRepaint(); const lo = kcalFloor(); if (v != null && S.settings.kcal < lo) toast(tr('{k} kcal, c\'est sous le plancher de Stedy ({l}). À voir avec un médecin ou un diététicien.', { k: nf(S.settings.kcal), l: nf(lo) })); return; }
      if (k === 'protein') { const v = num(val); if (v != null && v > 0) S.settings.protein = Math.min(400, Math.max(20, Math.round(v))); t.value = String(S.settings.protein); planRepaint(); return save(); }   // v0.9.89 : vide = inchangé
      S.settings[k] = k === 'sound' || k === 'notif' || k === 'voice' || k === 'gymVoice' ? val === '1' : Math.max(1, num(val) || 1);
      return save();
    }
    if (t.id === 'sum-photo-file') { const f = t.files[0]; t.value = ''; sumPhotoPick(f); return; }
    if (t.id === 'post-photo-file') {   // v0.9.85 · photo ajoutée après coup, depuis le détail de ma séance
      const f = t.files[0], p = findPost(+t.dataset.id); t.value = '';
      if (!f || !p?.e.data?.u) return;
      toast(tr('Envoi de la photo…'));
      addSessionPhoto(f, p.e.data.u).then(() => { setPostPhoto(p, 1); toast(tr('Photo ajoutée à ta séance')); refreshPost(); render(); })
        .catch((e) => toast(e instanceof CloudError ? cloudMsg(e) : tr('Impossible de lire cette photo')));
      return;
    }
    if (t.id === 'sum-photo-feed') { S.settings.photoToFeed = t.checked; save(); sumPhotoFeed(t.checked); return; }
    if (t.id === 'av-file') { onAvFile(t); return; }
    if (t.id === 'photo-file') {
      const f = t.files[0];
      t.value = '';
      if (!f) return;
      let read = false;   // v0.10.289 : une photo lisible mais pas rangée n'est pas « impossible à lire »
      compressPhoto(f).then(async (data) => {
        read = true; await PDB.put({ id: uid(), date: dk(), data });
        await loadPhotos(); render(); toast(tr('Photo ajoutée'));
        photoSync();
      }).catch((e) => toast(tr(!read ? 'Impossible de lire cette photo' : /quota/i.test(e?.name || '') ? 'Photo pas enregistrée : plus assez de place sur ce téléphone' : 'Photo pas enregistrée sur ce téléphone')));
      return;
    }
    if (t.id === 'stat-ex') { UI.statEx = t.value; render(); }
    if (t.id === 'csv-file') {   // v0.10.32 : historique Strong ou Hevy (js/importcsv.ts)
      const f = t.files[0];
      if (f && f.size > CSV_MAX) { toast(tr('Fichier trop lourd')); t.value = ''; return; }   // v0.10.109 : un fichier énorme figeait le téléphone
      if (f) f.text().then(async (txt) => { await loadEN().catch(() => {}); openImport(txt); }).catch(() => toast(tr('Fichier invalide')));   // v0.10.75 : les noms anglais (Strong, Hevy) se reconnaissent avec le dictionnaire
      t.value = '';
      return;
    }
    if (t.id === 'import-file') {
      const f = t.files[0];
      if (!f) return;
      if (f.size > BACKUP_MAX) { toast(tr('Fichier trop lourd')); t.value = ''; return; }
      f.text().then(async (txt) => {
        const d = JSON.parse(txt);
        if (!d || !Array.isArray(d.templates) || !Array.isArray(d.sessions)) throw new Error('format');
        if (!confirm(tr(cloudUser() ? 'Remplacer tes données par celles du fichier, sur ce téléphone et sur ton compte ?' : 'Remplacer les données actuelles par celles du fichier ?'))) return;
        const photos = Array.isArray(d.photos) ? d.photos : null;
        delete d.photos;
        const kept = importState(d);
        if (kept === null) { toast(tr('Pas assez de place sur ce téléphone pour ce fichier')); return; }
        // v0.10.141 : seulement de vraies images (un fichier fabriqué pouvait glisser du code dans la page)
        // v0.10.149 : image base64 stricte (« data:image/x" onerror=… » passait) et date valide
        const good = (photos || []).filter((p) => isPhoto(p) && typeof p.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(p.date));
        if (good.length) { await PDB.clear(); for (const p of good) await PDB.put(p); await loadPhotos(); }   // v0.10.142 : sans photo lisible dans le fichier, les tiennes restent
        render(true); toast(tr('Données restaurées') + (kept ? '' : ` · ${tr('pas de place pour une copie : import non annulable')}`));
      }).catch(() => toast(tr('Fichier invalide')));
      t.value = '';
    }
  }, ev));
  // Lecteur d'écran : les choix à bascule (segments, pastilles, options) annoncent s'ils sont sélectionnés.
  if (typeof MutationObserver === 'function') {
    let raf = 0;
    // v0.10.193 : aussi les choix maison (énergie, ressenti cardio, présentation) ; jamais les simples actions (menus, boutons à rôle propre) ;
    // suivi aussi quand seule la classe « on » change (pesée Hier/Aujourd'hui, cran du stepper)
    const PICK = '.seg button:not([role]), button.chip:not([role]), button.choice:not([role]):not(.menu-item), .cy-energy button, .cd-feel button, .cd-acts button, button.ob-choice, button.ob-act';
    const sync = () => { raf = 0; document.querySelectorAll<HTMLInputElement>(PICK).forEach((b) => { const v = String(b.classList.contains('on')); if (b.getAttribute('aria-pressed') !== v) b.setAttribute('aria-pressed', v); }); };
    new MutationObserver(() => { if (!raf) raf = requestAnimationFrame(sync); }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
    // v0.10.193 : feuille ou présentation redessinée sur place après un choix : le focus revient sur le même bouton (sinon il retombait en haut de page)
    let back = null;
    document.addEventListener('click', (e: Ev) => {
      const el = e.target.closest?.('[data-action]'), root = el?.closest?.('#sheet-body, #onboard');
      const attrs = el ? [...el.attributes].filter((a) => a.name.startsWith('data-') && a.name !== 'data-from' && a.name !== 'data-to') : [];
      // v0.10.196 : pas pour les pas de la présentation (Suivant, Retour) : la lecture doit repartir du titre de la nouvelle étape
      back = root && attrs.length && !['ob-next', 'ob-back', 'ob-end', 'ob-skip'].includes(el.getAttribute('data-action')) ? { root, name: root.id === 'sheet-body' ? $('#sheet-title')?.textContent : '', sig: el.tagName.toLowerCase() + attrs.map((a) => `[${a.name}="${CSS.escape(a.value)}"]`).join('') } : null;
      if (back) setTimeout(() => { const b = back; back = null; if (!b) return; const s = $('#sheet'), a = document.activeElement as HTMLElement | null;
        // la même feuille redessinée par showSheet() (portions d'une recette) : le focus vient d'y être posé en haut, il revient sur le bouton touché ; grisé, sur son voisin
        if (a && a !== document.body) { if (b.name && a.matches('#sheet .sheet-panel') && $('#sheet-title').textContent === b.name && b.root.querySelector(b.sig)) landOn(b.root, b.sig)?.focus({ preventScroll: true }); return; }
        const n = b.root.isConnected && (b.root.querySelector(b.sig) || (b.root.id === 'sheet-body' && !s.hidden && !s.classList.contains('closing') ? s.querySelector('.sheet-panel') : null)); if (n) try { n.focus({ preventScroll: true }); } catch (x) {} }, 0);
    }, true);
  }
  // Clavier : les éléments qui ne sont pas de vrais boutons (cases du calendrier) se déclenchent aussi avec Entrée ou Espace.
  document.addEventListener('keydown', (e: Ev) => {
    const el = e.target.closest?.<HTMLElement>('[role="button"][data-action]');
    if (el && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); el.click(); }
  });
  document.addEventListener('click', () => setTimeout(syncBack, 0));
  addEventListener('forme:sheet', () => setTimeout(syncBack, 0));
  addEventListener('forme:nav', () => setTimeout(syncBack, 0));   // v0.10.170 : onglet changé par un balayage (pas de clic)
  addEventListener('forme:store', () => setTimeout(() => { if (UI.tab === 'home' && canRerender()) render(); }, 0));   // v0.10.289 : la carte « rien ne s'enregistre » arrive et part tout de suite
  addEventListener('forme:fx', () => { if (canRerender()) render(); });   // v0.9.95 : fond coupé car trop lent : on redessine sans la 3D
  // v0.10.293 : fermer une feuille avec le retour du téléphone renvoyait la page tout en haut (le navigateur remettait le défilement de l'entrée d'avant) ; l'app garde elle-même la place de chaque écran
  try { history.scrollRestoration = 'manual'; } catch (e) { /* hors navigateur */ }
  window.addEventListener('popstate', () => {
    if (NAV.skip) { NAV.skip = 0; syncBack(); return; }
    const fn = backTarget();
    if (fn) { fn(); setTimeout(syncBack, 0); }
  });
  natBoot(() => { const fn = backTarget(); if (fn) { fn(); setTimeout(syncBack, 0); } return !!fn; }, toast);   // v0.10.382 : app installée (js/natif.ts)
  document.addEventListener('focusin', (e: Ev) => { if (e.target.id === 'step-val') e.target.select(); });   // taper remplace la valeur
  document.addEventListener('keydown', (e: Ev) => {
    // v0.10.170 : Entrée répétée pendant la fermeture de la feuille ne valide pas deux fois (deux défis, deux séries)
    if (e.key === 'Enter' && e.target.id === 'step-val') { e.preventDefault(); if ($('#sheet')?.classList.contains('closing') || $('#sheet')?.hidden) return; (ACTIONS['sheet-ok'] as () => void)(); return; }
    // v0.10.83 · Entrée (touche « OK » du clavier du téléphone) valide les champs à un seul bouton, et ferme le clavier dans les recherches
    if (e.key === 'Enter' && e.target.tagName === 'INPUT') {
      const go = ENTER_GO[e.target.id];
      // v0.10.163 : sans bouton à valider (nom d'un nouveau club : la couleur reste à choisir), Entrée ferme le clavier
      if (go) { e.preventDefault(); const b = $(`#sheet [data-action="${go}"]`) as HTMLElement | null; if (b) b.click(); else e.target.blur(); return; }
      if (e.target.closest('#onboard')) { e.preventDefault(); e.target.blur(); return; }   // v0.10.201 : « OK » ferme le clavier dans la présentation
      if (e.target.type === 'search') { e.preventDefault(); e.target.blur(); (e.target.closest('.sheet-panel') as HTMLElement | null)?.focus({ preventScroll: true }); return; }   // le focus reste dans la feuille
      if (!e.isComposing && enterNext(e.target)) { e.preventDefault(); return; }   // v0.10.295 : champ suivant, puis bouton principal
    }
    if (e.key !== 'Escape') return;
    if ($('#celebrate')) closeCeleb(); else if (!$('#sheet').hidden) (sheetBack() || (() => ACTIONS['sheet-close']()))(); else if (UI.outOn) ACTIONS[S.outing ? 'out-quit' : 'out-close'](); else if (FL.o) ACTIONS['flow-quit'](); else if (restOn()) ACTIONS['rest-small'](); else if ($('#celebrate')) closeCeleb();
  });
  window.addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => (obTient(), !inSess()) && AFTER[UI.tab]?.(), 150); });
  applyTheme();
  watchHeadings();
  const again = againFrom(); if (again && S.onboarded && [...TAB_ORDER, 'train'].includes(again.tab)) UI.tab = again.tab;
  document.documentElement?.classList?.add('pret');   // v0.10.404 : l'écran arrive d'un coup, à sa place et à ses couleurs (index.html)
  render();
  renderOnboard();
  $('#boot')?.remove();   // v0.10.290 : Lumi laisse la place
  if (again?.tap) toast(tr('À jour avec ton autre fenêtre : refais ton geste'));
  if (RESTORED) { save(); toast(tr('Données récupérées depuis la copie de secours')); }
  // Lien de défi ou de résumé d'un ami : à l'ouverture, ou quand l'app est déjà ouverte
  // v0.10.99 · l'écran du compte est dessiné avant la lecture du lien : on le redessine pour annoncer le défi, la séance ou le programme reçus
  const linkIn = async () => { await incomingFromUrl(); if (UI.pendingLink && $('#gate') && !$('#si-email')?.value && !$('#si-name')?.value && !$('#si-code')?.value) renderGate(); };   // v0.10.104 : sans effacer ce qui est en cours de saisie
  linkIn();
  shortcutFromUrl();
  window.addEventListener('hashchange', linkIn);
  setSheetExit(() => ACTIONS['sheet-close']());   // tirer la feuille vers le bas suit le même chemin que « Fermer »
  if (S.active) { keepAwake(true); restoreRest(); backToEx(); }
  if (S.outing && S.onboarded) showOuting();   // v0.10.214 : l'app fermée pendant une sortie la retrouve
  else if (S.onboarded && !$('#gate') && $('#sheet').hidden) askFlow();   // v0.10.288 : un circuit laissé en route aussi
  loadPhotos().then(() => { if (PHOTOS.length && UI.tab === 'progress' && !inSess()) render(); });
  // Demande au navigateur de ne pas effacer les données de l'app pour faire de la place.
  navigator.storage?.persist?.().catch(() => {});
  // Mode en ligne (js/cloud.ts, friends.ts) : ne fait rien tant que le projet Supabase n'est pas configuré.
  onlineBoot();
  // pas de service worker en développement (vite) : il garderait d'anciennes versions des fichiers
  if (!natif && 'serviceWorker' in navigator && location.protocol.startsWith('http') && !import.meta.env?.DEV) {
    window.addEventListener('vite:preloadError', () => { if (navigator.onLine !== false) showReload(); });   // v0.10.137 : l'erreur suit son cours (chaque appel a son repli)
    pushTidy(); navigator.serviceWorker.addEventListener('message', (e) => { if (e.data?.go) pushGo(e.data.go); });
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') pushCalm(); });
    const dit = () => navigator.serviceWorker.ready.then((r) => r.active?.postMessage({ langue: getLang() })).catch(() => {}); setTimeout(dit, 4000); onLang(dit);   // v0.10.393 : les mises à jour ne chargent que sa langue
    navigator.serviceWorker.register('sw.js').then((reg) => {
      const watch = (w) => w && w.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) showUpdate(w); });
      if (reg.waiting && navigator.serviceWorker.controller) showUpdate(reg.waiting);
      watch(reg.installing);
      reg.addEventListener('updatefound', () => watch(reg.installing));
      // revérifier quand on revient sur l'app (elle reste souvent ouverte des jours)
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') reg.update().catch(() => {}); });
    }).catch(() => {});
  }
}