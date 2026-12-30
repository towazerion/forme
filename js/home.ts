import { guestOn } from './guest.ts';
import { coachCard } from './plusui.ts';
import { onlyHere } from './sync.ts';
import { homeSocial } from './moves.ts';
import { GOALS } from './plan.ts';
import { miniHero } from './pace.ts';
import { dishesOf, mealSets, setKcal, setsHTML } from './foodlog.ts';
import { foodTile, markOf, kcalP } from './foodobj.ts';
import { bite, cpTile, famHTML, mineHTML } from './compose.ts';
import { foodPic, picOf, plateHTML } from './plate.ts';
import { softDay, dayPlan, myDays, planSub, restMoves, weekCard, weekLeft1, leftN, goalFit, goalFitHTML } from './day.ts';
import { AFTER, VIEWS } from './consts.ts';
import { CARDIO, cardioGroups, cdSoft, cdSub, stageRows, stageTxt, timelineHTML, tplDuration, trackBlocks, trackOf, cdBackTxt, cdPlan, mamaCdTxt, cdSwap, tplReady } from './cardio.ts';
import { bedHero, careHeroNote, sickOn, recovLeft } from './care.ts';
import { LOC, getLang, pl, tr, nf } from './i18n.ts';
import { cloudState, cloudUser, cloudOn } from './cloud.ts';
import { avg7, $, BU, LB, S, SPARE_ON, U, UI, addDays, bwN, daysBetween, dk, esc, fday, fmtDate, fold, foodStatus, fromKey, groupOf, kcalGoalOf, kcalToday, kg, mealsOf, muscleBadge, nextTemplate, norm, nutritionAdvice, round1, save, weekStart, weightStatus, weightTxt, NOSTORE } from './core.ts';
import { cycleCard, cycleLead, cycleOn, cycleRedFlag, cycleRough, cycleStrip } from './cycle.ts';
import { BASE, EN_FOOD_WORDS } from './foods.ts';
import { RECIPES, WORDS, contentOk, loadContent } from './content.ts';
import { mealTextHTML, tableRow, usualRow } from './mealtext.ts';
import { lfTabOn, lfTilesHTML, wmTileHTML } from './menu.ts';
import { plusSoon, trialCard } from './plus.ts';
import { forme, mineRecs, recOk, recOpen, recRow } from './recipes.ts';
import { onlineHomeInvite } from './friends.ts';
import { mamaOn, mamaRestHero, mamaWeightCard, pregInfo, mamaAlertHero, mamaNoGoal, postWeightCard, mamaHold, mamaQuiet, mamaAlert } from './mama.ts';
import { periodAt, periodHero } from './period.ts';
import { pauseOn, perWeekOf, weekLog } from './rank.ts';
import { skillHomeCard } from './skills.ts';
import { backNote } from './comeback.ts';
import { dayEase, catchUp, catchUpTxt, comeback, cutOf, deloadDue, deloadEnd, deloadOn, deloadWhy, groupsTxt, recState, recovery, streak, trainWeeks, todayGain, todayItems } from './session.ts';
import { obj3, objetOf } from './objets.ts';
import { ic } from './ui.ts';

/* Stedy · home.ts : Écran d'accueil et liste d'aliments à ajouter.
   Module ES : il importe ce qu'il utilise des autres fichiers de js/ (point d'entrée : js/app.ts). */

/* ---------- Accueil ---------- */
/* Mascotte « Lumi » (version dessinée, pour les petites tailles et sans WebGL ; la 3D est dans js/fx.ts).
   mood : happy (yeux ronds), wink (clin d'œil), cheer (bras levés), think (regard de côté). cls : bob (flotte). */
/** Son dégradé (« lmb ») est dans index.html, une seule fois et jamais caché : recopié dans chaque dessin, il disparaissait dès que le premier était dans une partie cachée, et le corps restait vide (v0.10.349). */
export function lumi(mood = 'happy', size = 96, cls = '') {
  const eye = (cx, closed) => (closed
    ? `<path d="M${cx - 6} 53 Q${cx} 46 ${cx + 6} 53" fill="none" stroke="#1a1620" stroke-width="3.2" stroke-linecap="round"/>`
    : `<ellipse cx="${cx + (mood === 'think' ? 2 : 0)}" cy="52" rx="6.2" ry="8.4" fill="#1a1620"/><circle cx="${cx + 2 + (mood === 'think' ? 2 : 0)}" cy="48.5" r="2" fill="#fff" opacity=".85"/>`);
  const arm = (x, up) => `<ellipse class="lm-arm" cx="${x}" cy="${up ? 50 : 68}" rx="7" ry="12" transform="rotate(${up ? (x < 60 ? -150 : 150) : (x < 60 ? 14 : -14)} ${x} ${up ? 58 : 60})"/>`;
  const cheer = mood === 'cheer';
  return `<svg class="lumi ${cls}" width="${size}" height="${size}" viewBox="0 0 120 120" aria-hidden="true">
    <ellipse cx="60" cy="109" rx="30" ry="5" fill="#000" opacity=".12"/>
    <g class="lm-body">
      <ellipse cx="44" cy="101" rx="13" ry="6.5" fill="#ff8f70"/><ellipse cx="76" cy="101" rx="13" ry="6.5" fill="#ff8f70"/>
      ${arm(22, cheer)}${arm(98, cheer)}
      <rect x="24" y="22" width="72" height="78" rx="25" fill="url(#lmb) #ff987c"/>
      <rect x="24" y="22" width="72" height="78" rx="25" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="1.5"/>
      <g class="lm-eyes">${eye(47, cheer)}${eye(73, cheer || mood === 'wink')}</g>
      <ellipse cx="38" cy="65" rx="6" ry="4" fill="#ff6f8a" opacity=".75"/><ellipse cx="82" cy="65" rx="6" ry="4" fill="#ff6f8a" opacity=".75"/>
      ${cheer ? '<path d="M53 72 Q60 79 67 72" fill="none" stroke="#1a1620" stroke-width="2.6" stroke-linecap="round"/>' : ''}
    </g>
  </svg>`;
}

/** v0.10.315 · sous la séance : l'essai offert, sinon le bilan de la semaine passée ; une seule carte à la fois. */
AFTER.home = () => { plusSoon('end'); };   // v0.10.320 : la fin des jours offerts a son écran, une fois, et c'est plus.ts qui décide
export const homeNews = (today = dk(), tc = trialCard(today)) => tc || weekCard(today);
/** Emplacement d'objet en verre 3D (js/fx.ts) ; sans WebGL, le logo s'affiche à la place. */
export const glassSlot = (key, cls = '', attrs = '') => `<div class="glass-obj ${cls}" data-glass="${key}" ${attrs}><img class="glass-fb" src="icons/icon.svg" alt=""></div>`;

/** Les jours entraînés (séances et activités), et la semaine en sept ronds : sur l'accueil et dans Entraînement. */
const daysDone = (today: string) => new Set<any>([...S.sessions.map((s) => s.date), ...weekLog(today).flatMap((w) => w.acts || [])]);
export function weekDots(today = dk()) {
  const done = daysDone(today), ws = weekStart(today), D = [...Array(7)].map((_, i) => addDays(ws, i)), L = D.filter((k) => done.has(k)).map((k) => fromKey(k).toLocaleDateString(LOC(), { weekday: 'long' }));
  return `<div class="week big" role="img" aria-label="${esc(L.length ? tr('Séances faites : {d}', { d: L.join(', ') }) : tr('Pas encore de séance cette semaine'))}">${D.map((k) => `<div><div class="d">${fmtDate(k, { weekday: 'narrow' })}</div><div class="dot ${done.has(k) ? 'done' : k >= today && myDays()?.includes(fromKey(k).getDay()) ? 'plan' : ''} ${k === today ? 'today' : ''}">${done.has(k) ? ic('check') : ''}</div></div>`).join('')}</div>`;
}
/** Les trois portes d'Entraînement (train.ts), sous la séance du jour. */
const doors = () => `<nav class="card racc" aria-label="${tr('Entraînement')}">${[['banc', 'Programme', 0], ['course', 'Autre séance', 1], ['halteres', 'Exercices', 2]].map(([o, t, v]) => `<button data-action="${v === 1 ? 'other-session' : 'train-go'}" data-v="${v}">${obj3(o as string)}<b>${tr(t as string)}</b></button>`).join('')}</nav>`;

/** Une ligne de la carte des messages, et un conseil replié derrière la sienne (UI[k] : ouvert). */
const lineBtn = (icon: string, txt: string, attrs: string) => `<button class="hd-line" ${attrs}>${ic(icon)}<span class="grow">${txt}</span>${ic('chevR', 'chev')}</button>`;
const tipFold = (k: 'tipGoal' | 'tipEase', icon: string, txt: string, html: string) => `${lineBtn(icon, txt, `data-action="more" data-k="${k}" aria-expanded="${!!UI[k]}"`)}${UI[k] ? html : ''}`;
/** v0.10.346 · Les crans du poids : un par kilo (ou par livre), du départ à l'objectif. Moins de 4 à faire : un par demi ; dès 40 (v0.10.347) : un pour 2 ; au-delà de 120, un pour 5 ou plus.
    done, goal en kg, signés (perdre : négatifs). Rend la part remplie de chaque cran et sa largeur (le dernier peut être plus court). */
export function kgCuts(done: number, goal: number): { w: number; f: number }[] {
  const k = BU() === 'lb' ? LB : 1, all = Math.round(Math.abs(goal) * k * 10) / 10, got = Math.max(0, Math.min(all, Math.round(done * Math.sign(goal) * k * 10) / 10)); if (!(all > 0)) return [];
  const step = all < 4 ? 0.5 : all < 40 ? 1 : all <= 120 ? 2 : all <= 300 ? 5 : Math.ceil(all / 60), n = Math.max(1, Math.floor(all / step + 1e-6)), rest = all - n * step, W = Array(n).fill(step);
  if (rest > step * 0.3) W.push(rest); else W[n - 1] += rest;
  let at = 0; return W.map((x) => { const f = Math.max(0, Math.min(1, (got - at) / x)); at += x; return { w: W.length === 1 ? 1 : Math.round((x / step) * 100) / 100, f: Math.round(f * 100) / 100 }; });
}
const kgSteps = (done: number, goal: number) => { const L = kgCuts(done, goal); return `<span class="hd-steps${L.length > 16 ? ' fine' : ''}" aria-hidden="true">${L.map((x) => `<i style="flex-grow:${x.w};--f:${x.f * 100}%"></i>`).join('')}</span>`; };

VIEWS.home = () => {
  const today = dk();
  const nx = nextTemplate();
  const done = daysDone(today);
  const ws = weekStart(today);
  const nWeek = weekLog(today).find((w) => w.ws === ws)?.n || 0, goalW = perWeekOf();   // v0.9.58 : comme la série (jours entraînés, activités comptées)
  const bed = sickOn()?.k === 'heavy';   // v0.10.301 : fièvre = carte « Repos », et l'anneau dit la même chose ; enrhumé, le grand bouton est la version douce, la séance normale reste dans « Pas au top »
  const P = dayPlan(today), off = P?.k === 'rest' || bed;   // v0.10.236 : séance ou repos (js/day.ts)
  const W = weightStatus();
  const st = streak();
  const noAim = !!pregInfo() || mamaNoGoal(today);   // enceinte, après une naissance : le poids garde sa carte, sans rien à viser
  const sessionToday = done.has(today), foodToday = foodStatus(today), weighed = !!W.today;

  // 1. Aujourd'hui : la série sur une ligne, les 3 choses du jour en anneaux, la semaine
  const kGoal = kcalGoalOf(today), kPct = Math.min(100, Math.round((kcalToday() / kGoal) * 100));
  const lastW = S.weights.reduce((m, w) => (w.date > m && w.date < today ? w.date : m), '');   // v0.10.264 : quand je me suis pesé la dernière fois (l'objectif est déjà dans la carte Poids)
  const task = (ok, icon, label, sub, action, cls, p) => `<button class="tk ${cls} ${ok ? 'ok' : ''}" ${action ? `data-action="${action}"` : 'disabled'}>
    <span class="tk-ring" style="--p:${ok ? 100 : p}">${ic(ok ? 'check' : icon)}</span><b>${label}</b><small>${sub}</small></button>`;
  // série en semaines ; à droite, la pastille du niveau de force (ouvre l'écran Niveau, v0.9.55)
  // v0.9.97 · après l'accouchement, avant le feu vert : « Repos actif » à la place de la séance (js/mama.ts)
  const restH = mamaAlertHero(today) || (!sessionToday ? mamaRestHero(today) : '');   // v0.10.246 : un signe d'alerte passe avant tout
  const quiet = mamaQuiet(today) || !!mamaAlert(today);   // enceinte, naissance ou arrêt récent, alerte : pas de « 0/3 cette semaine »
  // v0.10.281 : sans compte, une seule invitation sur l'accueil ; elle parle de la sauvegarde un jour sur deux (deux portes ouvraient la même fenêtre)
  const urgent = backupUrgent(), invite = urgent ? '' : onlineHomeInvite(), social = homeSocial(() => invite), covered = !!invite && social === invite && !S.owner && !S.lastBackup;
  const left = quiet ? null : weekLeft1(today);
  // v0.10.346 : les trois choses du jour, le poids et la semaine dans une seule carte
  const tasks = `<div class="tks">
      ${task(sessionToday, restH ? 'steps' : off ? 'moon' : 'dumbbell', tr(restH || (off && !sessionToday) ? 'Repos' : 'Séance'), tr(sessionToday ? 'faite' : restH ? 'actif' : off ? (P?.why === 'week' && !bed ? 'semaine faite' : 'aujourd\'hui') : S.templates.length ? 'à faire' : 'à créer'), sessionToday ? '' : 'hero-open', 't-sess', off && !restH ? 100 : 0)}
      ${task(foodToday === 'ok', 'food', tr('Calories'), foodToday === 'ok' ? tr('atteintes') : `${kcalToday()} / ${kGoal}`, 'meal-add', 't-food', kPct)}
      ${task(weighed, 'scale', tr('Pesée'), weighed ? (noAim ? `${bwN(W.today.kg)} ${BU()}` : tr('faite')) : lastW ? (daysBetween(lastW, today) === 1 ? tr('hier') : tr('il y a {n} j', { n: daysBetween(lastW, today) })) : tr('à faire'), 'weigh', 't-weigh', 0)}
    </div>`;
  // la semaine sur une ligne : les semaines d'affilée quand il y en a, sinon le compte ; les sept jours à côté
  const wkTxt = st.todayOn ? tr('Semaine complète') : pauseOn() ? tr('Série en pause') : quiet ? (nWeek ? tr(pl(nWeek) ? '{n} séances' : '{n} séance', { n: nWeek }) : '') : tr('{a}/{b} cette semaine', { a: nWeek, b: goalW });
  const wkSay = st.todayOn || pauseOn() || quiet ? '' : left.t || (left.n === goalW - nWeek ? '' : leftN(left.n));
  const weekRow = `<div class="hd-week ${st.todayOn ? 'lit' : ''}"><div class="hd-n">${st.n ? `<b class="hd-fl">${ic('flame')}${tr('{n} sem.', { n: st.n })}<span class="sr-only"> ${tr(pl(st.n) ? 'semaines d\'affilée' : 'semaine d\'affilée')}</span></b><small>${wkTxt}</small>` : quiet ? `<b class="hd-q">${tr('À ton rythme')}</b><small>${wkTxt}</small>` : `<b>${nWeek}/${goalW}</b><small>${st.todayOn || pauseOn() ? wkTxt : tr('cette semaine')}</small>`}</div>${weekDots(today)}${wkSay ? `<p>${wkSay}</p>` : ''}</div>`;

  // 2. Prochaine séance : repliée (nom, durée, muscles, Démarrer), dépliable pour voir les exercices
  // séance cardio : le parcours, le palier et son ruban à la place des muscles
  const cp: any = nx?.cardio ? cdPlan(nx.cardio, today) : null, cb = cp?.back, cold = sickOn()?.k === 'light', easy = cp && cold ? cdSoft(nx!.cardio, today) : null, walk = !!cp && cold && !easy, cd = easy || cp?.c, heroName = cdSwap(cp?.why) ? trackOf(cd.track).name : nx?.name || '', T = cd ? trackOf(cd.track) : null;
  const ease = dayEase();   // v0.10.251 : le jour d'une reprise, « ~55 min » annoncées pour une séance de 35
  const todayX = nx && !cd ? todayItems(nx, cold) : [];   // v0.10.280 : la vraie séance du jour (zone ménagée, grossesse, reprise), comme elle s'ouvrira
  const mins = !nx ? 0 : cd ? tplDuration({ cardio: cd }) : Math.round(tplDuration({ ...nx, exercises: todayX }) / 5) * 5;
  const groups = !nx ? [] : cd ? cardioGroups(cd.track) : [...new Set<any>(todayX.map((x) => groupOf(x.name)).filter(Boolean))];
  const open = !!S.settings.heroOpen;
  const rec = recovery(), busy = groups.filter((g) => recState(rec, g) === 'tired');   // v0.9.70 : « en récupération » seul ne mérite pas d'alerte
  // v0.10.262 · bandeaux de la séance : la santé toujours, puis un seul conseil (le plus utile) ; les autres d'un geste (avant : jusqu'à cinq empilés au-dessus de « Démarrer »)
  const must = !nx ? [careHeroNote(null, today)] : [cp?.why && cp.why !== 'care' && !sessionToday && !bed ? `<div class="rec-note">${ic('heart')}<span>${mamaCdTxt(cp.why, trackOf(nx!.cardio.track).act)}</span></div>` : '', careHeroNote(bed ? null : nx, today), !sessionToday && !sickOn() && cycleRough(today) && softDay(today) ? `<div class="soft-offer">${ic('heart')}<span class="grow">${tr(comeback() ? 'Journée difficile notée. La version douce garde le rythme : une série de moins.' : 'Journée difficile notée. La version douce garde le rythme : une série de moins, charges gardées.')}</span><button class="tinted" data-action="start-soft" data-tpl="${nx.id}">${tr('Version douce')}</button></div>` : '',
    // v0.10.266 : ce qui change les charges du jour s'explique toujours (une zone ménagée cachait « Reprise après 5 semaines » et « Semaine légère · Arrêter »)
    !cd && !bed && ease.now && !ease.recov && !periodAt(today) ? `<div class="rec-note">${ic('history')}<span class="grow">${tr('Semaine légère jusqu\'à {d} : une série de moins, charges à 90 %.', { d: fmtDate(deloadEnd(today), { weekday: 'long' }) })}</span><button class="plain mini" data-action="deload-stop">${tr('Arrêter')}</button></div>` : '',
    cb && !bed && !walk && !sessionToday && !off ? `<div class="rec-note">${ic('history')}<span>${cdBackTxt(cold ? { ...cb, stage: cd.stage } : cb)}</span></div>` : '',
    !cd && !bed && !sessionToday && !recovLeft() ? backNote(todayX) : '',
    // v0.10.336 : muscles encore fatigués, charges rattrapées : cela touche les charges du jour, donc au-dessus de « Démarrer »
    !cd && !bed && !mamaHold() && !(comeback() && !recovLeft() && !sessionToday) && !deloadOn(today) && catchUp([{ exercises: todayX }]) ? `<div class="rec-note catch-note">${ic('up')}<span>${catchUpTxt(catchUp([{ exercises: todayX }]))}</span></div>` : '',
    !bed && busy.length && !off && !sessionToday ? `<div class="rec-note tired">${ic('history')}<span>${cd ? tr('Jambes encore fatiguées : garde une allure facile aujourd\'hui, ou choisis une autre séance.') : tr('{g} travaillés il y a peu : vas-y plus doucement, ou choisis une autre séance.', { g: groupsTxt(busy) })}</span></div>` : ''].filter(Boolean);
  const tips = !nx ? [] : [
    !bed && !cb && !cutOf() && goalFit(today) ? tipFold('tipGoal', 'target', tr('Viser {n} séances par semaine ?', { n: goalFit(today)!.n }), goalFitHTML(goalFit(today))) : '',   // v0.10.276
    !cd ? periodHero(today) : '',
    !cd && !sessionToday && !off && P?.why !== 'pause' && deloadDue(today) ? tipFold('tipEase', 'history', tr('Faire une semaine légère ?'), `<div class="soft-offer">${ic('history')}<span class="grow">${deloadWhy(today).k === 'stall' ? tr('{n} exercices stagnent depuis 4 séances : une semaine plus légère relance souvent la progression.', { n: deloadWhy(today).n }) : tr('{n} semaines d\'entraînement sans semaine légère : en faire une aide le corps à récupérer et relance la progression.', { n: trainWeeks(today) })}</span><span class="so-btns"><button class="tinted" data-action="deload-start">${tr('Semaine légère')}</button><button class="plain mini" data-action="deload-later">${tr('Plus tard')}</button></span></div>`) : ''].filter(Boolean);
  const coach = nx && !cd && !bed && !restH ? coachCard(nx, sessionToday || off) : '';   // la place du coach, en gratuit (plusui.ts)
  const gainToday = !cd && !sessionToday && !off && !must.length && !tips.length ? todayGain(nx) : ''; if (gainToday) tips.push(gainToday);   // v0.10.276 : ce qu'on va gagner aujourd'hui, si rien de plus utile n'occupe la place
  const tipRows = !nx || S.active || restH || bed ? '' : tips.filter((t, i) => !t.includes('data-k="tip') || i === tips.findIndex((y) => y.includes('data-k="tip'))).join('');   // v0.10.346 : une ligne, plus bas ; une seule question à la fois, la suivante vient après la réponse ; la carte de séance ne garde que ce qui touche la santé et les charges du jour
  const hero = S.active ? `${mamaAlertHero(today)}${miniHero()}` : restH || (bed ? bedHero(tr(P?.k === 'done' ? 'Séance du jour faite' : 'Aujourd\'hui'), must.join(''), today) : nx ? `
    <div class="card hero jour fold ${open ? 'open' : ''} ${must.length ? 'noted' : ''}" id="hero">
      ${obj3(off ? 'gourde' : walk ? 'course' : objetOf(nx), 'live')}
      <div class="jour-top"><button class="fold-head" data-action="hero-toggle" aria-expanded="${open}">
        <span class="hero-title ${heroName.length > 13 ? 'long' : ''}">${esc(tr(heroName))}</span>
        <span class="hero-meta">${walk ? tr('Une marche à la place') : cd ? `${cdSub(heroName, cd)} · ${mins} min` : !todayX.length ? tr('Rien qui te convienne aujourd\'hui : prends une autre séance') : tr(pl(todayX.length) ? '{n} exercices · ~{min} min' : '{n} exercice · ~{min} min', { n: todayX.length, min: mins })}<span class="fold-chev">${ic('chevR')}</span></span>
      </button><span class="sub">${planSub(P).replace(' · ', '<br>')}</span></div>
      ${walk ? '' : cd ? `<div class="hero-cardio"><span class="cd-ic">${ic(CARDIO[T.act].icon)}</span><span class="grow"><b>${esc(stageTxt(cd.track, cd.stage))}</b>${timelineHTML(trackBlocks(cd.track, cd.stage))}</span></div>`
        : !groups.length ? '' : `<button class="hero-muscles" data-action="goto" data-tab="progress" data-p="muscles" aria-label="${tr('Récupération de tes muscles')}">${groups.map((g) => `<span class="mrec ${recState(rec, g)}">${muscleBadge(g, 30)}</span>`).join('')}</button>`}
      <div class="fold-body" ${open ? '' : 'inert'}><div>
        ${walk ? `<p class="small muted">${tr('20 minutes suffisent, ton palier t\'attend.')}</p>` : cd ? `<div class="cd-rows">${stageRows(cd.track, cd.stage)}</div>`
          : `<div class="plan-list">${todayX.map((x) => `<button class="plan-row as-row" data-action="ex-sheet" data-name="${esc(x.name)}">${muscleBadge(groupOf(x.name))}<span>${esc(tr(x.name))}${x.orig ? `<small class="pl-orig">${tr('à la place de {x}', { x: esc(tr(x.orig)) })}</small>` : ''}</span><b>${x.sets}×${x.reps}${x.w ? ` · ${kg(x.w)} ${U()}` : ''}</b></button>`).join('')}</div><button class="plain block plan-edit" data-action="tpl-edit" data-id="${esc(nx.id)}">${ic('sliders')}${tr('Modifier cette séance')}</button>`}
      </div></div>
      ${must.join('')}
      ${off ? restMoves(P) : ''}
      <div class="hero-go"><button class="${off || sessionToday || (!cd && !todayX.length) ? 'tinted' : 'primary'} big with-ic" data-action="${cold ? 'start-soft' : 'start'}" data-tpl="${nx.id}">${ic(walk ? 'steps' : 'play')}${tr(walk ? 'Marcher' : cold ? 'Version douce' : 'Démarrer')}</button></div>
      ${!sessionToday && !off ? `<button class="plain hero-feel" data-action="feel-open" data-tpl="${nx.id}">${ic('heart')}${tr('Pas au top, ou pas le temps ?')}</button>` : !sickOn() ? `<button class="plain hero-feel" data-action="sick-open" data-tpl="${nx.id}">${ic('heart')}${tr('Maladie ou blessure ?')}</button>` : ''}
    </div>` : S.templates.some((t) => tplReady(t) && !t.emergency) ? `<div class="card hero jour" id="hero">${obj3('disques', 'live')}<div class="jour-top"><div class="hero-title">${tr('Quelle séance ?')}</div><span class="sub">${tr('À toi de choisir')}</span></div>
      <p class="small muted" style="margin:8px 0 14px">${tr('Aucune de tes séances n\'est à tour de rôle : choisis celle que tu veux, ou règle ça dans « Mon programme ».')}</p>${must.join('')}
      <button class="primary block big with-ic" data-action="other-session" data-v="0">${ic('play')}${tr('Choisir ma séance')}</button></div>`
    : `<div class="card hero jour" id="hero">${obj3('barre', 'live')}<div class="jour-top"><div class="hero-title">${tr('Ton programme')}</div><span class="sub">${tr('Bienvenue')}</span></div><p class="hero-meta">${tr('Quelques questions, puis il est prêt.')}</p><button class="primary block big" data-action="ob-replay">${tr('Créer mon programme')}</button><button class="plain block" data-action="other-session">${tr('Faire autre chose')}</button></div>`);

  // 3. Poids : une ligne, la barre, l'écart ; un geste ouvre Progrès › Corps
  const gained = W.now != null && W.start ? W.now - W.start.kg : 0;
  const toGo = W.final && W.start ? W.final.kg - W.start.kg : 0;
  // v0.10.346 · le poids dans la carte du jour : le chiffre, ce qui est gagné, où on en est, et un cran par kilo jusqu'à l'objectif
  // règles absentes en perte de poids : le poids seul, ni kilos perdus fêtés, ni crans, ni objectif
  const wt = weightTxt(W), hush = W.dir < 0 && cycleRedFlag(), plus = (v) => `${round1(v) > 0 ? '+' : ''}${bwN(v)} ${BU()}`;
  const weightRow = noAim ? '' : W.now == null ? `<button class="hd-kg wc-main none" data-action="weigh"><span class="grow"><b>${tr('Pas encore de pesée')}</b><small>${tr('Touche pour noter la première')}</small></span>${ic('chevR', 'chev')}</button>`   // v0.10.301 : jamais pesé = une phrase et la pesée au bout du doigt
    : `<button class="hd-kg wc-main" data-action="goto" data-tab="progress" data-p="body"><span class="hd-kt"><span><b>${bwN(W.now)} ${BU()}</b>${toGo && round1(gained) && !hush ? `<i class="${gained * toGo > 0 ? 'up' : ''}">${plus(gained)}</i>` : ''}<small>${tr(S.weights.length > 1 && avg7(today) != null ? 'Poids · moyenne 7 jours' : 'Poids')}</small></span>
      <span class="hd-aim"><b class="${wt.tone}">${wt.text || (toGo || !W.start ? '' : tr('{a} depuis le départ', { a: plus(gained) }))}</b>${W.final && !hush ? `<small>${tr('Objectif')} ${bwN(W.final.kg)} ${BU()}</small>` : ''}</span></span>${toGo && !hush ? kgSteps(gained, toGo) : ''}</button>`;
  const dayCard = `<div class="card today-card ${st.todayOn ? 'lit' : ''}">${tasks}${weekRow}${weightRow}</div>`;
  const adv: any = noAim || W.now == null ? null : nutritionAdvice(), advRow = !adv || adv.ask || adv.lock ? '' : adv.goal === 'reached' ? lineBtn('trophy', tr('Bravo ! Et maintenant ?'), 'data-action="goto" data-tab="food"') : lineBtn('bulb', tr('Un conseil nutrition t\'attend'), 'data-action="goto" data-tab="food"');
  // le cycle : sa carte les jours où il compte, une ligne les jours calmes
  const calmCy = cycleOn() && !mamaOn() && !cycleLead(), cyRow = calmCy ? cycleStrip() : '';
  const body = pregInfo() ? `${cycleCard()}${mamaWeightCard()}` : `${calmCy ? '' : cycleCard()}${noAim ? postWeightCard() : ''}`;
  const tc = storeCard() || urgent ? '' : trialCard(today);   // jamais à côté de la carte de sauvegarde
  const news = homeNews(today, tc), wkLine = news.startsWith('<button class="card week-line"') ? news.replace('card week-line', 'week-line') : '';
  const rows = tipRows + cyRow + advRow + wkLine + social;   // une seule carte pour tout ce qui se lit en une ligne
  return `${storeCard() || (urgent ? backupCard() : '')}${hero}${restH ? '' : doors()}${tc ? '' : coach}${skillHomeCard()}${dayCard}${body}${rows ? `<div class="card hd-list">${rows}</div>` : ''}${wkLine ? '' : news}
  ${backupDue() && !urgent && !covered && !NOSTORE && !tc ? backupCard() : ''}`;
};
/** v0.10.289 · rien ne tient plus sur ce téléphone (mémoire pleine, ou refusée par le navigateur) : dit en haut de l'accueil tant que ça dure.
    Avant : un message de quelques secondes, aussitôt recouvert par celui de la série validée, ou rien du tout. */
export function storeCard() {
  if (!NOSTORE) return '';
  const user = !!cloudUser(), on = user && !cloudState().backupErr, off = NOSTORE === 'off', here = on && !SPARE_ON ? onlyHere() : [], year = addDays(dk(), -365), slim = !off && Object.keys(S.meals || {}).some((k) => k < year && S.meals[k]?.length > 1);
  const txt = off && on ? tr('Ce navigateur bloque la mémoire de Stedy. Tes notes partent sur ton compte : reconnecte-toi à la prochaine ouverture.')
    : off && !user ? tr('Ce navigateur bloque la mémoire de Stedy. Ce que tu notes disparaît à la fermeture, sauf avec un compte.')
    : SPARE_ON ? tr('Tes nouvelles notes sont gardées à part sur ce téléphone. Fais un peu de place pour continuer sans risque.')
    : tr(on ? 'Tes nouvelles notes partent sur ton compte, mais ne tiennent plus sur ce téléphone.' : 'Ce que tu notes maintenant disparaît à la fermeture.');
  const act = slim ? ['acc-slim', tr('Alléger les vieux repas')] : !user && cloudOn() ? ['fr-signin', tr(S.owner ? 'Me reconnecter' : 'Créer mon compte')] : null;
  return `<div class="card soft backup-card urgent row two">${ic('shield', 'big-ic')}<div class="grow"><b>${tr(off ? 'Rien ne s\'enregistre ici' : 'Mémoire de Stedy pleine')}</b><br><span class="small muted">${txt}${here.length ? ` ${tr('Ne part pas : {x}.', { x: here.join(', ') })}` : ''}</span></div>
    <span class="bk-acts">${act ? `<button class="tinted" data-action="${act[0]}">${act[1]}</button><button class="plain mini" data-action="export">${tr('ou un fichier')}</button>` : `<button class="tinted" data-action="export">${tr('Garder une copie')}</button>`}</span></div>`;
}

/* Sauvegarde : rappel chaque semaine, en haut de l'accueil (et en orange) au-delà de 2 semaines. */
export const backupAge = () => (S.lastBackup ? daysBetween(S.lastBackup, dk()) : Infinity);
// avec un compte, la sauvegarde en ligne (sync.ts) remplace le rappel d'export
// backupAt = dernière ÉCRITURE du compte : une semaine sans rien noter, et l'alerte sortait alors que la synchro venait de passer. syncAt = dernière synchro réussie ; de retour après des vacances, on attend le résultat avant d'alerter
export const onlineSaved = () => { if (!cloudUser()) return false; const o = cloudState(), at = Date.parse(o.syncAt || o.backupAt || ''); return !o.backupErr || (at > 0 && Date.now() - at < 7 * 864e5); };
export const backupDue = () => S.sessions.length >= 2 && backupAge() >= 7 && !onlineSaved();
/** v0.10.281 · Fin de séance : sans aucune copie, une seule fois, à la 3e (c'était à chaque séance, en plus des deux lignes de l'accueil). Compte en panne ou export régulier : comme avant. */
export const backupEnd = () => !guestOn() && backupDue() && (!!cloudUser() || !cloudOn() || !!S.owner || !!S.lastBackup || S.sessions.length === 3);
export const backupUrgent = (k = dk()) => {
  if (!backupDue() || !(S.lastBackup ? backupAge() >= 14 : S.sessions.length >= 6)) return false;
  // v0.10.276 : sans compte, en haut un jour par semaine ; le reste du temps, en bas (c'était le premier mot de l'app à chaque retour)
  if (cloudUser() || S.owner) return true;
  const t = S.settings.bkTop || ''; if (t !== k && !(t && t < k && daysBetween(t, k) < 7)) { S.settings.bkTop = k; save(); }   // gardé tout de suite : une app ouverte sans rien noter l'oubliait, et la carte revenait en haut chaque jour
  return S.settings.bkTop === k;
};   // v0.10.245 : jamais sauvegardé : en haut à partir de 6 séances (dès la 2e avant)
export const backupCard = () => `<div class="card soft backup-card ${backupUrgent() ? 'urgent' : ''} row ${!cloudUser() && cloudOn() ? 'two' : 'nowrap'}">${ic('shield', 'big-ic')}<div class="grow"><b>${tr(!cloudUser() && S.owner ? 'Ta sauvegarde est arrêtée' : 'Sauvegarde tes données')}</b><br>
    <span class="small muted">${cloudUser() ? tr(cloudState().syncAt || cloudState().backupAt ? 'La synchronisation avec ton compte ne passe plus depuis une semaine : garde une copie en fichier' : 'Rien n\'a encore pu partir vers ton compte : garde une copie en fichier') : S.owner ? tr('Tu n\'es plus connecté à ton compte : ce que tu notes reste sur ce téléphone') : `${S.lastBackup ? tr('Dernier export il y a {n} jours', { n: backupAge() }) : tr('Aucune copie pour l\'instant')} · ${tr('sans compte, tout est sur ce téléphone')}`}</span></div>
    ${!cloudUser() && cloudOn() ? `<span class="bk-acts"><button class="tinted" data-action="fr-signin">${tr(S.owner ? 'Me reconnecter' : 'Créer mon compte')}</button><button class="plain mini" data-action="export">${tr('ou un fichier')}</button></span>` : `<button class="tinted" data-action="export">${tr('Sauver')}</button>`}</div>`;

/* Collations faciles et caloriques (valeurs approximatives). */
export const SNACKS = [
  { n: 'Shaker maison', d: '300 ml de lait entier, 40 g de flocons d\'avoine, 1 banane, 1 c. à soupe de beurre de cacahuète (au mixeur)', kcal: 620, p: 24, c: 75, f: 24 },
  { n: 'Fromage blanc gourmand', d: '200 g de fromage blanc, 40 g de granola, 1 c. à soupe de miel', kcal: 420, p: 20, c: 55, f: 10 },
  { n: 'Tartines beurre de cacahuète', d: '2 tranches de pain complet, 2 c. à soupe de beurre de cacahuète, 1 banane', kcal: 520, p: 17, c: 60, f: 22 },
  { n: 'Œufs et pain', d: '3 œufs brouillés, 1 tranche de pain, un peu de fromage râpé', kcal: 430, p: 27, c: 25, f: 25 },
  { n: 'Wrap thon', d: '1 grande tortilla, 1 boîte de thon, 1 c. à soupe de mayonnaise, salade', kcal: 480, p: 32, c: 40, f: 18 },
  { n: 'Poignée d\'oléagineux', d: '40 g d\'amandes ou de noix de cajou, à grignoter', kcal: 240, p: 8, c: 8, f: 20 },
  { n: 'Riz au lait', d: '1 pot de riz au lait (ou semoule au lait)', kcal: 151, p: 4, c: 24, f: 4 },
  { n: 'Huile d\'olive en plus', d: '1 c. à soupe dans tes pâtes, ton riz ou ta salade : le plus facile, ça ne cale pas', kcal: 117, p: 0, c: 0, f: 13 },
  { n: 'Skyr et fruits secs', d: '1 skyr, 30 g de raisins secs ou de dattes', kcal: 240, p: 16, c: 40, f: 0 },
  { n: 'Lait chocolaté', d: '500 ml de lait entier avec du cacao : se boit en 1 minute', kcal: 380, p: 17, c: 45, f: 17 },
  // v0.10.40 · idées sans produit animal (valeurs approchées d'après la table Ciqual)
  { n: 'Shaker végétal', d: '300 ml de boisson au soja, 40 g de flocons d\'avoine, 1 banane, 1 c. à soupe de beurre de cacahuète (au mixeur)', kcal: 460, p: 20, c: 60, f: 15 },
  { n: 'Houmous et pain pita', d: '80 g de houmous, 1 pain pita, quelques crudités', kcal: 400, p: 11, c: 50, f: 17 },
  { n: 'Edamame', d: '150 g de fèves de soja (surgelées, 5 min à l\'eau bouillante), une pincée de sel', kcal: 180, p: 18, c: 13, f: 8 },
];
/* v0.10.40 · Ce que contient un aliment proposé : m viande, k porc, f poisson, d produit laitier, e œuf ;
   v0.10.41 : g gluten (blé, avoine), n fruits à coque ou arachide.
   Sert à filtrer les idées selon le régime choisi (Profil › Mon plan). La recherche, elle, trouve toujours tout. */
export const DIET_TAGS: Record<string, string> = {
  'Bol de céréales + lait': 'dg', 'Flocons d\'avoine + lait': 'dg', 'Tartines beurre-confiture (2)': 'dg', 'Croissant': 'deg', 'Café au lait': 'd', 'Lait entier': 'd',
  'Whey (1 dose) + lait': 'd', 'Yaourt nature': 'd', 'Fromage blanc': 'd', 'Blanc de poulet': 'm', 'Steak haché 5 %': 'm', 'Saumon': 'f', 'Thon en boîte': 'f',
  'Assiette poulet-riz': 'm', 'Salade composée': 'meg', 'Omelette 3 œufs': 'e', '2 œufs': 'e', 'Fromage': 'd', 'Sandwich jambon-beurre': 'mkdg',
  'Burger fast-food': 'mdg', 'Menu burger + frites': 'mdg', 'Pizza (moitié)': 'mkdg', 'Kebab': 'mdg', 'Sushis (12 pièces)': 'fg', 'Pain': 'g', 'Pâtes cuites': 'g',
  'Amandes': 'n', 'Beurre de cacahuète': 'n', 'Seitan': 'g',
  // aliments repères du cycle (js/cycle.ts, CY_FOODS)
  'Boudin noir': 'mk', 'Foie de volaille': 'm', 'Moules': 'f', 'Bavette de bœuf': 'm', 'Flocons d\'avoine': 'g', 'Pain complet': 'g', 'Œufs': 'e', 'Sardines à l\'huile': 'f', 'Maquereau': 'f', 'Thon au naturel': 'f', 'Comté': 'd', 'Lait demi-écrémé': 'd',
  'Shaker maison': 'dgn', 'Fromage blanc gourmand': 'dgn', 'Tartines beurre de cacahuète': 'gn', 'Œufs et pain': 'edg', 'Wrap thon': 'feg', 'Poignée d\'oléagineux': 'n',
  'Riz au lait': 'd', 'Skyr et fruits secs': 'd', 'Lait chocolaté': 'd', 'Shaker végétal': 'gn', 'Houmous et pain pita': 'g',
};
/** v0.10.41 · Allergies et intolérances : ce que chacune écarte (le lactose suit les produits laitiers). */
export const AVOID = { g: 'Sans gluten', l: 'Sans lactose', n: 'Sans fruits à coque' };
const AVOID_TAG = { g: 'g', l: 'd', n: 'n' };
/** Régimes : ce que chacun écarte des idées. */
export const DIETS = { all: { name: 'Tout', no: '' }, vege: { name: 'Végétarien', no: 'mkf' }, vegan: { name: 'Végan', no: 'mkfde' }, nopork: { name: 'Sans porc', no: 'k' } };
/** v0.10.255 · Mange-t-on de ça (m viande, f poisson, d laitages, e œufs, n fruits à coque…) ? Pour les textes de conseil. */
export const eats = (tags: string, diet = S.settings.diet, avoid = S.settings.avoid) => { const no = (DIETS[diet]?.no || '') + (avoid || []).map((a) => AVOID_TAG[a] || '').join(''); return ![...tags].some((t) => no.includes(t)); };
/** L'aliment proposé convient-il au régime choisi ? */
export const dietOk = (name, diet = S.settings.diet, avoid = S.settings.avoid) => {
  const no = (DIETS[diet]?.no || '') + (avoid || []).map((a) => AVOID_TAG[a] || '').join('');
  return !no || ![...(DIET_TAGS[name] || '')].some((t) => no.includes(t));
};

/* Aliments et plats courants (portion type, valeurs approximatives). */
// [nom, kcal, protéines, glucides, lipides (pour 1 portion), moments (P petit-déj, D déjeuner, C collation, S dîner), grammes (ou ml) d'une portion, unité]
// v0.10.283 : mêmes valeurs que la table et que la phrase (« une pizza » valait 560, 784 ou 1 300 kcal selon l'endroit) ; un test le vérifie.
// Avec un poids, l'aliment se règle aussi au gramme près (riz, pâtes, viande…). La recherche fouille aussi BASE puis CIQUAL (foods.ts, Anses Ciqual 2025).
export const FOODS: any[][] = [
  ['Tofu', 221, 20, 4, 13, 'DS', 150], ['Tempeh', 157, 16, 8, 5, 'DS', 100], ['Seitan', 134, 21, 7, 3, 'DS', 100],   // Ciqual 2025
  ['Bol de céréales + lait', 270, 12, 46, 4, 'P'], ['Flocons d\'avoine + lait', 341, 15, 47, 9, 'PC'], ['Tartines beurre-confiture (2)', 405, 11, 61, 10, 'P'],
  ['Croissant', 247, 4, 29, 13, 'P'], ['Jus d\'orange', 113, 2, 23, 1, 'P', 250, 'ml'], ['Café au lait', 44, 3, 5, 2, 'P'],
  ['Lait entier', 163, 9, 12, 9, 'PC', 250, 'ml'], ['Whey (1 dose) + lait', 234, 31, 15, 6, 'PC'],
  ['Yaourt nature', 63, 5, 5, 2, 'PCS'], ['Fromage blanc', 152, 15, 8, 6, 'PCS', 200], ['Banane', 106, 1, 24, 0, 'PC'], ['Pomme', 81, 0, 17, 0, 'C'],
  ['Amandes', 185, 6, 3, 15, 'C', 30], ['Beurre de cacahuète', 206, 7, 6, 16, 'PC', 32],
  ['Pâtes cuites', 418, 15, 79, 3, 'DS', 250], ['Riz cuit', 310, 6, 66, 1, 'DS', 200], ['Pommes de terre', 228, 5, 47, 1, 'DS', 300], ['Lentilles cuites', 250, 20, 32, 1, 'DS', 200],
  ['Blanc de poulet', 212, 45, 0, 3, 'DS', 150], ['Steak haché 5 %', 194, 32, 0, 7, 'DS', 125], ['Saumon', 249, 29, 1, 14, 'DS', 125], ['Thon en boîte', 200, 38, 0, 5, 'DS', 140],
  ['Assiette poulet-riz', 522, 51, 66, 4, 'DS'], ['Salade composée', 450, 20, 30, 25, 'DS'], ['Omelette 3 œufs', 323, 23, 1, 25, 'PDS'], ['2 œufs', 154, 14, 0, 11, 'PS'],
  ['Pain', 234, 9, 41, 2, 'PDS', 100], ['Fromage', 112, 8, 0, 9, 'DS', 30], ['Avocat', 305, 2, 0, 31, 'DS', 150], ['Huile d\'olive (1 c. à soupe)', 117, 0, 0, 13, 'DS'],
  ['Sandwich jambon-beurre', 570, 23, 70, 21, 'DC', 200], ['Burger fast-food', 552, 29, 65, 18, 'DS'], ['Menu burger + frites', 939, 34, 114, 36, 'DS'], ['Pizza (moitié)', 392, 15, 52, 13, 'DS'], ['Kebab', 812, 53, 60, 38, 'DS'], ['Sushis (12 pièces)', 616, 24, 97, 13, 'DS'],
];
/** v0.10.283 · Le même aliment dans la table (js/foods.ts) : une seule ligne quand on cherche. */
export const SAME_FOOD: Record<string, string> = {
  'Riz cuit': 'Riz blanc cuit', 'Pommes de terre': 'Pommes de terre vapeur', 'Blanc de poulet': 'Blanc de poulet cuit', 'Steak haché 5 %': 'Steak haché 5 % cuit', 'Saumon': 'Saumon cuit', 'Thon en boîte': 'Thon au naturel (boîte)',
  'Fromage blanc': 'Fromage blanc 3 %', 'Fromage': 'Emmental', 'Pain': 'Pain complet', 'Huile d\'olive (1 c. à soupe)': 'Huile d\'olive', 'Burger fast-food': 'Burger classique',
};
const same = (n: string) => norm(SAME_FOOD[n] || n);
/** Protéines végétales, proposées seulement à qui ne mange pas de viande (la recherche les trouve toujours). */
const VEG_P = new Set(['Tofu', 'Tempeh', 'Seitan']);
export const SLOT_CODE = { 'Petit-déj': 'P', 'Déjeuner': 'D', 'Collation': 'C', 'Dîner': 'S' };

/** Repas déjà notés, du plus fréquent au moins fréquent (pour les ajouter en un geste). */
// v0.9.90 : la dernière fois l'emporte (valeurs corrigées, quantité habituelle) ; sans limite quand on cherche
export function recentMeals(limit = 8) {
  const n = new Map<any, any>(), days = Object.keys(S.meals || {}).sort(), last = days[days.length - 1] || '';
  for (const d of days) { const w = 1 / (1 + Math.max(0, daysBetween(d, last)) / 30); for (const m of S.meals[d]) {   // v0.10.246 : le poids du jour calculé une fois, pas par aliment
    if (String(m.id).startsWith('sum-')) continue;   // v0.10.162 : « Journée (7 aliments) » (historique allégé) n'est pas un aliment à reproposer
    const k = norm(m.name), e = n.get(k) || { count: 0, score: 0, slots: new Set<any>() };
    // la quantité de la dernière fois (gramme ou portions) revient, avec ses valeurs
    Object.assign(e, { name: m.name, kcal: m.bk ?? m.kcal, p: m.bp ?? m.p, c: m.bc, f: m.bf, g: m.g, u: m.u, q: m.q, m: m.m, pu: m.pu ? 1 : undefined });   // v0.10.123 : « protéines inconnues » suit
    e.count++; e.score += w; if (m.slot) e.slots.add(m.slot); n.set(k, e);
  } }
  return [...n.values()].sort((a, b) => b.score - a.score).slice(0, limit);
}
/** Noms pliés (sans accents ni majuscules) gardés en mémoire : la recherche ne refait pas ce travail à chaque lettre. */
const FOLD = new Map<string, string>();
const folded = (n: string) => { let x = FOLD.get(n); if (x == null) { x = fold(n); FOLD.set(n, x); } return x; };
export const SLOTS = ['Petit-déj', 'Déjeuner', 'Collation', 'Dîner'];
/** v0.10.283 · un jour passé : le premier repas encore vide, puis la collation (le dîner oublié d'hier était proposé en « Petit-déj »). De minuit à 4 h, c'est encore le dîner. */
export const slotNow = (day = fday()) => {
  if (day < dk()) { const on = new Set(mealsOf(day).map((m) => m.slot)); return ['Petit-déj', 'Déjeuner', 'Dîner'].find((s) => !on.has(s)) || 'Collation'; }
  const d = new Date(), h = d.getHours() + d.getMinutes() / 60; return h < 4 ? 'Dîner' : h < 11 ? 'Petit-déj' : h < 15 ? 'Déjeuner' : h < 18.5 ? 'Collation' : 'Dîner';
};

export function mealListHTML(q = '') {
  if (!fold(q) && UI.mealTab === 'idea' && lfTabOn()) return lfTilesHTML(UI.mealSlot || slotNow());   // v0.10.349
  if (!fold(q) && UI.mealTab) { const h = famHTML(UI.mealTab); if (h) return h; }   // v0.10.350 : une famille d'aliments
  const mt0 = UI.mt, f = fold(q), slot = UI.mealSlot || slotNow(), code = SLOT_CODE[slot] || '';
  // v0.10.237 : toucher le nom règle la quantité ; le + ajoute tout de suite (la dernière quantité), et la liste reste ouverte
  const pick = (x) => `data-action="meal-pick" data-name="${esc(x.n)}" data-kcal="${x.k}" data-p="${x.p}"${x.pu ? ' data-pu="1"' : ''}${x.c != null ? ` data-c="${x.c}" data-f="${x.f}"` : ''}${x.g ? ` data-g="${x.g}" data-u="${x.u || 'g'}"` : ''}${x.q && x.q !== 1 ? ` data-q="${x.q}"` : ''}${x.m ? ` data-m="${x.m}"` : ''}`, quick = (x) => `data-action="meal-quick" aria-label="${esc(tr('Ajouter {x}', { x: tr(x.n) }))}"`;
  const nums = (x) => `${x.g ? `${Math.round(x.g * (x.q || 1))} ${x.u || 'g'} · ` : x.q && x.q !== 1 ? `× ${nf(round1(x.q))} · ` : ''}${kcalP(Math.round(x.k * (x.q || 1)), Math.round(x.p * (x.q || 1)))}`;
  // v0.10.349 : les premiers en tuiles avec leur image, la suite en lignes
  const tile = (x) => cpTile(x);
  const row = (x) => { const m = markOf(tr(x.n)); return `<div class="food-split${m.cls}"${m.attr}><button class="food-row" ${pick(x)}>
    ${foodPic(picOf(x.n), 'class="cp-ri"')}<span class="grow"><b>${esc(tr(x.n))}</b><br><span class="small muted">${nums(x)}</span></span></button><button class="icon food-plus" ${quick(x)}>${ic('plus')}</button>${m.html}</div>`; };
  const fromMeal = (m) => ({ n: m.name, k: m.kcal, p: m.p, c: m.c, f: m.f, g: m.g, u: m.u, q: m.q, m: m.m, pu: m.pu });
  // v0.10.44 : en anglais, le nom traduit compte aussi (« chicken » trouve « Blanc de poulet »)
  // v0.10.223 : tous les mots tapés, dans n'importe quel ordre (« poulet riz » trouve « Assiette poulet-riz »)
  const parts = f.split(/\s+/).filter(Boolean), all = (x) => x.includes(f) || (parts.length > 1 && parts.every((w) => x.includes(w)));
  const match = (n) => !f || all(folded(n)) || (getLang() === 'en' && all(fold(tr(n))));
  // tes repas déjà notés : ceux de ce moment de la journée d'abord
  const recAll = recentMeals(Infinity).filter((m) => match(m.name)).slice(0, f ? 20 : 8);
  // v0.10.283 : ce qu'on veut dire d'habitude par ce mot passe d'abord (« café » : un café noir, pas 100 g de café moulu), déjà noté ou non
  const us = f ? usualRow(q) : null, isUs = (n) => !!us && same(n) === same(us[0]), text = f ? mealTextHTML(q) : (UI.mt = null, '');
  const rec = recAll.filter((m) => m.slots.has(slot) || isUs(m.name)).sort((a, b) => +isUs(b.name) - +isUs(a.name)), recOther = recAll.filter((m) => !rec.includes(m));
  // v0.10.40 : sans recherche, seules les idées qui conviennent au régime ; en recherche, tout
  const items = [...FOODS.map(([n, k, p, c, f, s, g, u]) => ({ n, k, p, c, f, s, g, u })), ...SNACKS.map((x) => ({ n: x.n, k: x.kcal, p: x.p, c: x.c, f: x.f, s: 'C' }))].filter((x) => match(x.n) && (f || (dietOk(x.n) && (x.n !== 'Huile d\'olive en plus' || (GOALS[S.settings.goal] || GOALS.muscle).dir > 0) && (!VEG_P.has(x.n) || !eats('m')))))
    .filter((x) => !f || match(x.n.replace(/ \([^)]*\)/, '')) || !/\(1 c\. /.test(x.n));   // v0.10.255 : « soupe » trouvait d'abord « Huile d'olive (1 c. à soupe) »
  const known = new Set<any>(recAll.map((m) => same(m.name)));
  const toRow = ([n, k, p, c, fat, g, u]: any[]) => ({ n, k: Math.round((k * g) / 100), p: round1((p * g) / 100), c: round1((c * g) / 100), f: round1((fat * g) / 100), g, u });
  const top: any = us && !text && !known.has(same(us[0])) ? items.find((x) => isUs(x.n)) || toRow(us) : null; if (top) known.add(same(top.n));
  // au déjeuner et au dîner, les plats passent avant les petits extras (yaourt, œufs…)
  const extra = (x) => (code === 'D' || code === 'S') && /[PC]/.test(x.s) ? 1 : 0;
  const fit = items.filter((x) => x.s.includes(code) && !known.has(same(x.n))).sort((a, b) => extra(a) - extra(b));
  const other = [...recOther.map(fromMeal), ...items.filter((x) => !x.s.includes(code) && !known.has(same(x.n)))];
  // en recherche : la base d'aliments (foods.ts), une portion habituelle, réglable au gramme
  const seen = new Set<any>([...known, ...items.map((x) => same(x.n))]);
  const starts = (n) => folded(n).startsWith(f) || (getLang() === 'en' && fold(tr(n)).startsWith(f));   // v0.10.65 : en anglais, le nom traduit compte aussi
  const base = !f ? [] : [...BASE, ...(contentOk ? WORDS.MORE_FOODS : [])].filter(([n]) => match(n) && !seen.has(same(n)))
    .sort((a, b) => (starts(a[0]) ? 0 : 1) - (starts(b[0]) ? 0 : 1)).slice(0, 25)
    .map(toRow);
  // puis le reste de la table Ciqual (noms officiels, 100 g proposés ou la portion d'un plat, v0.10.283) : tous les mots tapés doivent y être
  // v0.10.66 : en anglais, chaque mot cherche aussi ses équivalents français (« chicken » → « poulet »)
  // v0.10.390 : en anglais, une table en anglais ; plats du monde dans les deux langues (js/world.ts)
  if (f && !bigRows()) loadCiqual();
  const ciq = !f || base.length >= 25 ? [] : bigHits(f).filter(([n]) => !seen.has(norm(n))).slice(0, 25 - base.length).map((r) => toRow(tableRow(r)));
  const lower = tr(slot === 'Petit-déj' ? 'le petit-déj' : slot === 'Collation' ? 'la collation' : slot === 'Déjeuner' ? 'le déjeuner' : 'le dîner');
  // « Comme hier » : refaire le même repas qu'hier à ce moment, en un geste
  const on = UI.tray?.day || fday(), y = f ? [] : mealsOf(addDays(on, -1)).filter((m) => m.slot === slot);
  const copy = y.length ? foodTile({ name: tr(on === dk() ? 'Comme hier' : 'Comme la veille'), sub: `${esc(y.map((m) => tr(m.name)).join(' + '))} · ${y.reduce((s, m) => s + m.kcal, 0)} kcal`, pic: plateHTML(y.map(bite), '', true), tap: `data-action="meal-copy" data-s="${slot}"` }) : '';
  // v0.10.352 : « Tes repas » : le menu, la veille quand elle a plusieurs repas, puis chacun d'eux
  if (!f && UI.mealTab === 'mine') { const w = `${wmTileHTML(slot)}${dishesOf(y).length > 1 ? copy : ''}`; return `${w ? `<div class="tiles nu-tiles aw-w">${w}</div>` : ''}${mineHTML(slot, on)}`; }
  // v0.10.223 : un repas écrit en une phrase (js/mealtext.ts) ; les recettes qui portent ces mots
  if (f && !contentOk) loadContent().then(() => { const i = $('#meal-q'); if (i?.value?.trim?.()) i.dispatchEvent(new Event('input', { bubbles: true })); }).catch(() => {});
  const recs = f.length > 2 ? [...mineRecs(), ...RECIPES.map(forme)].filter((r) => match(r.name) && (r.mine || recOk(r))).sort((a, b) => +recOpen(b) - +recOpen(a)).slice(0, 5) : [];
  if (!f) {
    const foods = UI.tray?.way === 'mix', sets = foods ? [] : mealSets().filter((s) => s.slot === slot), menu = foods ? '' : wmTileHTML(slot), main = [...rec.map(fromMeal), ...fit], n = Math.max(4, 8 - sets.length - +!!menu - +!!copy), more = main.slice(n);
    return `<div class="tiles nu-tiles">${menu}${foods ? '' : copy}${sets.map((s) => foodTile({ name: esc(s.name), sub: `${esc(s.items.map((x) => tr(x.n)).join(' + '))} · ${nf(setKcal(s))} kcal`, pic: plateHTML(s.items.map(bite), '', true), tap: `data-action="set-add" data-id="${esc(s.id)}"`, mark: s.name }).replace(/<\/div>$/, `<button class="icon nu-edit" data-action="mset-open" data-id="${esc(s.id)}" aria-label="${esc(tr('Modifier {x}', { x: s.name }))}">${ic('sliders')}</button></div>`)).join('')}${main.slice(0, n).map(tile).join('')}</div>${more.length || other.length ? `<div class="section-label">${tr('Autres idées')}</div>${[...more, ...other].map(row).join('')}` : ''}`;
  }
  const out = setsHTML(slot, q) + text + [
    rec.length ? `<div class="section-label">${tr('Tes repas')}</div>${rec.map((m) => row(fromMeal(m))).join('')}` : '',
    top ? `<div class="section-label">${tr('Le plus courant')}</div>${row(top)}` : '',
    fit.length ? `<div class="section-label">${tr('Pour {x}', { x: lower })}</div>${fit.map(row).join('')}` : '',
    other.length ? `<div class="section-label">${tr('Autres idées')}</div>${other.map(row).join('')}` : '',
    recs.length ? `<div class="section-label">${tr('Recettes')}</div>${recs.map((x) => recRow(x)).join('')}` : '',
    base.length ? `<div class="section-label">${tr('Aliments')}</div>${base.map(row).join('')}` : '',
    ciq.length ? `<div class="section-label">${tr('Plus d\'aliments')}</div>${ciq.map(row).join('')}<p class="small muted nu-src">${tr('Tables officielles : France, Canada, États-Unis, Allemagne, Japon. Certains plats sont calculés depuis une recette courante.')} <a href="conditions.html#aliments" target="_blank" rel="noopener">${tr('Sources')}</a></p>` : '',
  ].join('');
  // v0.10.289 : la grande liste pas encore arrivée (première visite, réseau coupé) n'est pas « rien trouvé »
  return out || (f ? (UI.mt ||= mt0, mealTextHTML(q, true)) : '') || `<p class="empty">${tr(f && (!bigRows() || !contentOk) ? 'La grande liste d\'aliments n\'est pas encore arrivée. Réessaie avec du réseau, ou crée-le avec « Repas perso ».' : 'Rien trouvé. Crée-le avec « Repas perso ».')}</p>`;
}
/** v0.10.312 · Ce que dit le lecteur d'écran après une recherche. Un repas compris en une phrase est lu avec son bouton (« Ton repas : Ajouter les 3 aliments · 650 kcal ») : il était annoncé « 0 résultat ». */
export function foundTxt(html: string) {
  const go = /mt-go"[^>]*>([^<]+)/.exec(html)?.[1], n = html.split('data-action="meal-pick"').length - 1;
  const one = html.split('data-action="mt-one"').length - 1;   // v0.10.315 : sans Stedy+, chaque aliment a son +
  return [go ? `${tr('Ton repas')}${tr(' :')} ${go}` : one ? `${tr('Ton repas')}${tr(' :')} ${tr(pl(one) ? '{n} aliments à ajouter' : '{n} aliment à ajouter', { n: one })}` : '', n || !(go || one) ? tr(pl(n) ? '{n} résultats' : '{n} résultat', { n }) : ''].filter(Boolean).join('. ');
}
/** v0.10.209 · aliments trouvés pour une recette : [nom, kcal, prot., gluc., lip. pour 100 g, portion habituelle], aliments courants d'abord. */
export function foodHits(q: string, limit = 12): any[][] {
  const f = fold(q).trim(); if (!f) return [];
  if (!bigRows()) loadCiqual();
  const en = getLang() === 'en', words = foodWords(f, en);
  const at = (n) => (folded(n).startsWith(f) || (en && fold(tr(n)).startsWith(f)) ? 0 : 1);
  const base = BASE.filter(([n]) => words.every((a) => a.some((w) => folded(n).includes(w))) || (en && fold(tr(n)).includes(f))).sort((a, b) => at(a[0]) - at(b[0])).map((b) => b.slice(0, 6));
  if (base.length >= limit) return base.slice(0, limit);
  const more = bigHits(f).slice(0, limit - base.length).map((r) => [...r.slice(0, 5), r[5] || 100, ...(r[6] ? [r[6]] : [])]);
  return [...base, ...more];
}
/** Chaque mot tapé et ses variantes : pluriel ou singulier (« tacos », « berries »), et les mots français de l'anglais quand `lex`. */
function foodWords(f: string, lex = false): string[][] {
  return f.split(/\s+/).filter(Boolean).map((w) => { const o = [w];
    if (w.length > 3) { if (w.endsWith('ies')) o.push(`${w.slice(0, -3)}y`); else if (/[^s]s$/.test(w)) o.push(w.slice(0, -1)); else if (/[^aeiou]y$/.test(w)) o.push(`${w.slice(0, -1)}ies`); }
    return lex && Object.prototype.hasOwnProperty.call(EN_FOOD_WORDS, w) ? [...o, ...EN_FOOD_WORDS[w]] : o; });
}
/** Le nom sans ses précisions : « Paëlla, préemballée » et « Riz cajun (dirty rice) ». */
const HEAD = (n: string) => folded(n).replace(/[,(].*$/, '').trim();
/** v0.10.390 · La grande table de la langue affichée. Une ligne : [nom, kcal, prot., gluc., lip. pour 100 g, portion, unité, autres mots cherchés, rang].
    Rang : 0 plat du monde, 1 table du pays, 2 table canadienne en français. Une ligne Ciqual s'arrête aux lipides. */
let bigT: Record<string, any[][] | null> = {};
const bigRows = () => bigT[getLang()] || null;
function bigHits(f: string): any[][] {
  const T = bigRows(); if (!T) return [];
  // le texte cherché de chaque ligne ne se prépare qu'une fois ; les dernières recherches se gardent (une phrase relit les mêmes mots)
  if (idxT !== T) { idxT = T; memo.clear(); idx = T.map((r) => { const x = fold(r[0]); return [x, r[7] ? `${x} ${fold(r[7])}` : x, ` ${x}`.replace(/[^a-z0-9]/g, ' ')]; }); }
  const old = memo.get(f); if (old) return old;
  const words = foodWords(f), out: any[] = [], own = T.some((r, i) => r[8] === undefined && idx[i][0].startsWith(f) && HEAD(r[0]) === f);   // « paella » : la ligne de la table qui porte ce nom avant « Paella aux fruits de mer »
  for (let i = 0; i < T.length; i++) {
    const r = T[i], [x, y, z] = idx[i];
    if (!words.every((a) => a.some((w) => y.includes(w)))) continue;
    // un début de nom, puis un début de mot (« ham » : le jambon avant le hamburger au « graham »), puis le reste
    const k = x.startsWith(f) ? (/^[a-z]/.test(x.slice(f.length)) ? 1 : 0) : words.every((a) => a.some((w) => z.includes(` ${w}`))) ? 2 : words.every((a) => a.some((w) => x.includes(w))) ? 4 : 3;
    out.push([k, r[8] === 0 && own && HEAD(r[0]) !== f ? 1.5 : r[8] ?? 1, r]);
  }
  const res = out.sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2][0].length - b[2][0].length).map((x) => x[2]);
  if (memo.size > 40) memo.clear();
  memo.set(f, res); return res;
}
let idxT: any[][] | null = null, idx: string[][] = [];
const memo = new Map<string, any[][]>();
/** Rang d'une ligne de la grande table (voir plus haut), -1 si le nom n'y est pas. Le repas en une phrase s'en sert. */
export function bigRank(name: string): number {
  const T = bigRows(); if (!T) return -1;
  if (rankT !== T) { rankT = T; ranks = new Map(T.map((r) => [r[0], r])); }
  const r = ranks.get(name); return r ? r[8] ?? 1 : -1;
}
/** La ligne qui porte ce nom exact dans la grande table. */
export const bigRow = (name: string): any[] | null => (bigRank(name) < 0 ? null : ranks.get(name)!);
let rankT: any[][] | null = null, ranks = new Map<string, any[]>();
/** Les grandes tables (ciqual.ts, world.ts, foodsca.ts ; foodsen.ts en anglais) ne servent qu'en recherche : on les charge à la
    première recherche, pas à l'ouverture. Une fois chargées, la recherche en cours se relance. */
const bigLoad: Record<string, boolean> = {};
/** Donne la table une fois chargée (aussi utilisé par les tests, pour les deux langues à la fois). */
export function useCiqual(rows: any[][] | null, lang = '') { if (lang) bigT[lang] = rows; else bigT = { fr: rows, en: rows }; }
export const bigFoods = () => !!bigRows();
/** Réunit les tables d'une langue. `W` : lignes de world.ts. */
export function bigTable(lang: string, W: any[][], main: any[][], ca: any[][] = []): any[][] {
  // en français, un plat que Ciqual a déjà sous le même nom (paella, moussaka) garde la ligne Ciqual
  const en = lang === 'en', has = new Set(en ? [] : main.map((r) => HEAD(r[0]))), names = new Set<string>(), put = (r: any[]) => { const n = fold(r[0]); return names.has(n) ? false : (names.add(n), true); };
  return [...W.filter((w) => !has.has(fold(w[0]))).map((w): any[] => [w[en ? 1 : 0], w[2], w[3], w[4], w[5], w[6], w[7] || undefined, en ? w[8] : `${w[8] || ''} ${w[1]}`, 0]), ...main, ...ca.map((r): any[] => [...r.slice(0, 6), r[6] || undefined, '', 2])].filter(put);
}
export function loadCiqual() {
  const l = getLang(); if (bigLoad[l]) return;
  bigLoad[l] = true;
  const W = import('./world.ts').then((m) => m.WORLD);
  (l === 'en' ? Promise.all([W, import('./foodsen.ts')]).then(([w, m]) => bigTable(l, w, m.FOODS_EN)) : Promise.all([W, import('./ciqual.ts'), import('./foodsca.ts').catch(() => ({ FOODS_CA: [] as any[][] }))]).then(([w, m, c]) => bigTable(l, w, m.CIQUAL, c.FOODS_CA))).then((rows) => {
    useCiqual(rows, l);
    const q = typeof document.querySelector === 'function' && $('#meal-q');
    for (const x of [q, typeof document.querySelector === 'function' && $('#rc-iq')]) if (x && x.value?.trim?.()) x.dispatchEvent(new Event('input', { bubbles: true }));
  }).catch(() => { bigLoad[l] = false; });
}
