import { coachEnd, coachOwn } from './plusui.ts';
import { hidPut, madeHid } from './made.ts';
import { plusOn } from './plus.ts';
import { dayPlan, dayName } from './day.ts';
import { sumSocial } from './after.ts';
import { awayAdjust, awayNote, gearNow, withGear } from './away.ts';
import { busySess, doneOf, fastNote, headSub } from './pace.ts';
import { isStack, stepsTxt } from './steps.ts';
import { demoThumb, moveTxt } from './demo.ts';
import { nf, own, pl, tr } from './i18n.ts';
import { sumPhotoHTML, sumPhotoChip } from './amis.ts';
import { cardioGroups, cdSoft, cardioSummaryView, cardioView, isCardio, startCardio, cdName } from './cardio.ts';
import { careAdjust, careHint, careNote, careZones, recovLeft, careLoad, sickOn, bedAsk, zoneLoad, ZONES, neckAsk, neckAsked } from './care.ts';
import { startOuting } from './outing.ts';
import { bornAt, sessOf, timed, $, MUSCLES, S, U, UI, addDays, barOf, barW, bodySvg, capacityOf, catalogOf, daysBetween, dk, esc, fmtDate, fold, fromKg, groupOf, kg, muscleBadge, nearLoads, newExercise, nextTemplate, norm, platesFor, platesHTML, plateTxt, round1, round2, save, stagnation, summarySession, tplById, uid, variantOf, warmupSets, weekStart, dumbTxt, nearLoad, upOk, topW, repsAt, ld, onePair, LB, neckEx, holdMax } from './core.ts';
import { cycleGentle, cycleRedFlag } from './cycle.ts';
import { postMoment } from './feedlife.ts';
import { SHORT_N } from './feel.ts';
import { foodLow } from './foodlog.ts';
import { onlineAfterSession } from './friends.ts';
import { backupCard, glassSlot, lumi, backupEnd } from './home.ts';
import { LV_NAMES, levelBest, levelForFriends, levelGainHTML, levelKeep, levelState, onlineLevel, levelEarly } from './level.ts';
import { mamaAdjust, mamaHold, mamaNote, mamaReset, mamaSoft, mamaSwapNote, postOf, pregInfo, mamaStop, mamaAlertBar, postInfo, mamaQuiet, lost, mamaLate, postEarly } from './mama.ts';
import { awayDays, periodAt, periodDone, periodHint, periodItem, periodNext, periodNote, periodShift } from './period.ts';
import { LEVELS, levelUpApply, profileOf, suggestWeight, cueOf, noteOf, noBench, CHAIR_ROW } from './plan.ts';
import { ACT_MIN, RANK_TIERS, emblem, perWeekOf, weekLog } from './rank.ts';
import { render } from './render.ts';
import { checkChallenges } from './social.ts';
import { BADGES, earnedBadges, sessionVolume } from './stats.ts';
import { checkGoals } from './lifts.ts';
import { lastNote } from './histedit.ts';
import { backNoteSess, gapSay } from './comeback.ts';
import { offDays, offSet } from './offapp.ts';
import { bestHTML, bestNow, canAdj, lastHTML, repAdjHTML, repsNow, restChanges, restsHTML, sumExHTML, versus } from './live.ts';
import { noteRow, exHistory } from './progress.ts';
import { routineFor, routineMin } from './mobility.ts';
import { bar, beep, buzz, closeSheet, ic, keepAwake, hideToast, setModal, showSheet, stopTimer, toast, undoWord } from './ui.ts';

/* Forme · session.ts : Séance guidée, force max, récupération, récap de fin de séance, rang, série, fêtes.
   Module ES : il importe ce qu'il utilise des autres fichiers de js/ (point d'entrée : js/app.ts). */

/* ---------- Séance guidée ---------- */

// v0.10.72 · la charge en gros chiffres rétrécit si elle est longue (« 102.5 », « +27.5 ») au lieu de sortir de sa carte à 320 px
// --n = largeur du nombre en chiffres (point ou virgule ≈ un demi-chiffre) ; la règle CSS .target .big-num[style] fait le calcul
function bnFit(v: string, sign = 0) { const n = [...String(v)].reduce((a, c) => a + (/[.,\u00a0\u202f]/.test(c) ? 0.45 : 1), sign); return ` style="--n:${n.toFixed(2)}"`; }
/** v0.10.232 · en-tête d'une séance (muscu et cardio) : une seule ligne au lieu du grand titre et du chrono l'un sous l'autre.
    Le bouton « Série terminée » se voit ainsi sans faire défiler, même sur un petit téléphone. */
export const sessionHead = (sub, name, since = '', t = '') => `<div class="session-head"><div class="grow"><div class="sub">${sub}</div><h1>${esc(tr(name))}</h1></div>
    <div class="chrono" ${since}>${t}</div><button class="icon sess-min" data-action="sess-min" aria-label="${tr('Mettre la séance en petit')}">${ic('chevR')}</button><button class="icon" data-action="quit" aria-label="${tr('Quitter la séance')}">${ic('x')}</button></div>`;
export function sessionView() {
  if (S.active.kind === 'cardio') return cardioView();
  const a = S.active;
  // v0.10.198 : l'exercice ouvert est retenu dans la séance : après une fermeture de l'app au milieu d'un superset, on revient sur celui en cours (B), pas sur le premier non validé
  const kept = Number.isInteger(a.open) && a.open >= 0 && a.open < a.items.length && !a.items[a.open].outcome ? a.open : -1;
  const openIdx = UI.open ?? (kept >= 0 ? kept : a.items.findIndex((it) => !it.outcome));
  if (UI.open != null && a.open !== UI.open) { a.open = UI.open; save(); }
  const doneN = a.items.filter((it) => it.outcome).length;
  const cards = a.items.map((it, i) => {
    if (i !== openIdx) {
      const badge = { done: `<span class="pill green">${ic('check')}${tr('Fait')}</span>`, easy: `<span class="pill blue">${ic('plus')}${it.actual} ${timed(it.name) ? 's' : 'reps'}</span>`, fail: `<span class="pill orange">${ic('x')}${it.actual} ${timed(it.name) ? 's' : 'reps'}</span>`, skip: `<span class="pill">${ic('skip')}${partOf(it) ? `${it.setsDone}/${it.sets}` : tr('Passé')}</span>` }[it.outcome] || (partOf(it) ? `<span class="pill">${it.setsDone}/${it.sets}</span>` : '');
      return `<button class="ex-row ${it.outcome ? 'validated' : ''} ${S.settings.advanced && it.ss ? 'ss-a' : ''} ${S.settings.advanced && a.items[i - 1]?.ss ? 'ss-b' : ''} ${UI.justDone === i ? `just-done ${it.outcome}` : ''}" data-action="open-ex" data-i="${i}">
        <span class="grow"><b>${esc(tr(it.name))}</b><br><span class="small muted">${it.sets} × ${it.reps}${loadTxt(it.w, it.bw) ? ` · ${loadTxt(it.w, it.bw)}` : ''}${S.settings.advanced && chainOf(a.items, i)[1] > chainOf(a.items, i)[0] ? (chainOf(a.items, i)[1] - chainOf(a.items, i)[0] >= 2 ? ' · circuit' : ' · superset') : ''}${S.settings.advanced && it.tech ? ` · ${TECHS[it.tech][0].toLowerCase()}` : ''}</span></span>${badge}</button>`;
    }
    const warm = !it.setsDone && !it.outcome ? warmupSets(it, i, a.items) : null;
    const bt = barOf(it.name), wd = it.warmDone || 0;
    const last = lastResult(it.name);
    // v0.10.128 : nombre de séries abîmé (négatif, énorme) → borné
    const dots = [...Array(Math.max(0, Math.min(20, it.sets | 0)))].map((_, k) => `<i class="${k < it.setsDone ? 'on' : ''} ${UI.justSet === i && k === it.setsDone - 1 ? 'just' : ''}"></i>`).join('');
    const pop = UI.lastOpen !== i;
    UI.lastOpen = i;
    // v0.9.71 : 1re fois, la charge suggérée est déjà là (on la change d'un appui) ; sans suggestion, il faut la choisir
    const sug = it.w == null && !it.bw ? sugFor(it) : null;
    const needW = it.w == null && !it.bw && sug == null;
    const primary = it.setsDone < it.sets
      ? `${/\(secondes/.test(it.name) ? `<button class="tinted block big with-ic hold-go" data-action="hold-go" data-i="${i}" ${needW ? 'disabled' : ''}>${ic('clock')}${tr('Lancer le chrono ({n} s)', { n: it.reps })}</button>` : ''}<button class="primary block big" data-action="set-done" data-i="${i}" ${repsNow(it, i) === it.reps ? '' : `data-reps="${repsNow(it, i)}"`} ${needW ? 'disabled' : ''}>${repsNow(it, i) === it.reps ? tr('Série {n} terminée', { n: it.setsDone + 1 }) : tr('Série {n} · {r} reps', { n: it.setsDone + 1, r: repsNow(it, i) })}</button>`
      : `<button class="primary block big" data-action="outcome" data-o="done" data-i="${i}">${ic('check')}${tr(dropNow(it, a, i) ? 'Drop set fait' : 'Exercice réussi')}</button>`;
    // en haut, ce qui sert à chaque série ; le reste (échauffement, disques, dernière fois, remplacer) dans « Détails »
    const warmLeft = warm && wd < warm.length;
    const peek = [warm ? `${tr('échauffement')} ${Math.min(wd, warm.length)}/${warm.length}` : '', !needW && bt !== 'none' ? tr('disques') : ''].filter(Boolean);
    const canSwap = !it.outcome && !it.setsDone;
    // variantes voisines : plus facile ou plus dure, selon le ressenti (et conseillées après un échec ou en haut de fourchette)
    const easier = canSwap ? freeVariant(it, -1) : null, harder = canSwap ? freeVariant(it, 1) : null;
    const lastTop = last && it.bw && (last.outcome === 'easy' || (last.outcome === 'done' && last.reps >= it.max));
    const vHint = canSwap && harder && it.w === 0 && /tractions assist/i.test(it.name) ? `<div class="hint var-hint">${ic('up')}<span class="grow">${tr('Tu n\'as plus besoin d\'assistance : passe aux vraies tractions.')}</span><button class="tinted" data-action="variant" data-i="${i}" data-d="1">${esc(tr(harder))}</button></div>`
      : canSwap && it.fails && easier ? `<div class="hint var-hint">${ic('info')}<span class="grow">${tr('Moins que prévu la dernière fois : la variante plus facile peut t\'aider à progresser.')}</span><button class="tinted" data-action="variant" data-i="${i}" data-d="-1">${esc(tr(easier))}</button></div>`
      : canSwap && lastTop && harder ? `<div class="hint var-hint">${ic('up')}<span class="grow">${tr('Tu es en haut de ta fourchette : prêt pour plus dur ?')}</span><button class="tinted" data-action="variant" data-i="${i}" data-d="1">${esc(tr(harder))}</button></div>` : '';
    // v0.10.264 : devant, ce qu'on cherche dans l'urgence (machine prise, douleur) ; les variantes sont dans Détails
    const rescue = it.outcome ? '' : `<div class="variants rescue">${canSwap || (it.setsDone < it.sets && !it.ss && !a.items[i - 1]?.ss) ? `<button class="plain with-ic" data-action="swap" data-i="${i}">${ic('swap')}${tr(catalogOf(it.name)?.equip === 'm' ? 'Machine prise ?' : 'Remplacer')}</button>` : ''}<button class="plain with-ic" data-action="care-open">${ic('shield')}${tr('Ça fait mal ?')}</button></div>`;
    const variants = easier || harder ? `<div class="variants">${easier ? `<button class="plain with-ic" data-action="variant" data-i="${i}" data-d="-1">${ic('up', 'flip')}${tr('Exercice plus facile')}</button>` : '<span></span>'}
      ${harder ? `<button class="plain with-ic" data-action="variant" data-i="${i}" data-d="1">${ic('up')}${tr('Exercice plus dur')}</button>` : ''}</div>` : '';
    // v0.10.281 : à la dernière série, « La dernière » disparaît ; « Moins de reps » prend sa place et « Trop facile » garde la sienne (l'habitude du doigt)
    const easyB = `<button data-action="outcome" data-o="easy" data-i="${i}">${ic('plus')}<span>${tr('Trop facile')}</span></button>`, failB = `<button data-action="outcome" data-o="fail" data-i="${i}">${ic('minus')}<span>${tr(timed(it.name) ? 'Moins longtemps' : 'Moins de reps')}</span></button>`;
    // relecture : validé par erreur sans cocher de série, puis rouvert : « Passer » est la seule sortie ; un drop set peut ne pas se faire
    const skipB = it.setsDone < it.sets || (it.outcome && it.outcome !== 'skip' && !it.log?.length) || dropNow(it, a, i) ? `<button data-action="outcome" data-o="skip" data-i="${i}">${ic('skip')}<span>${tr('Passer')}</span></button>` : '';
    const det = UI.exDetails, adv = !!S.settings.advanced;
    // v0.10.279 : une série de plus, une de moins, retirer : pour tout le monde (l'ordre reste au mode avancé)
    const tweak = `<div class="sx-tools ${adv ? '' : 'simple'}">
        <button class="plain" data-action="sx-set" data-i="${i}" data-d="1" aria-label="${tr('Une série de plus')}">${ic('plus')}${tr('Série')}</button>
        <button class="plain" data-action="sx-set" data-i="${i}" data-d="-1" ${it.sets <= Math.max(1, it.setsDone) ? 'disabled' : ''} aria-label="${tr('Une série de moins')}">${ic('minus')}${tr('Série')}</button>
        ${adv ? `<button class="plain" data-action="sx-move" data-i="${i}" data-d="-1" ${i ? '' : 'disabled'} aria-label="${tr('Monter l\'exercice')}">${ic('up')}</button>
        <button class="plain" data-action="sx-move" data-i="${i}" data-d="1" ${i < a.items.length - 1 ? '' : 'disabled'} aria-label="${tr('Descendre l\'exercice')}">${ic('up', 'flip')}</button>` : ''}
        ${!it.setsDone && !it.outcome ? `<button class="plain danger-text" data-action="sx-del" data-i="${i}" aria-label="${tr('Retirer de la séance')}">${ic('x')}${adv ? '' : tr('Retirer')}</button>` : ''}</div>`;
    const details = `<div class="ex-det ${det ? 'open' : ''}">
      <button class="ex-det-h" data-action="ex-details" aria-expanded="${!!det}"><span class="grow"><b>${tr('Détails')}</b><small class="${warmLeft ? 'warm-left' : ''}">${peek.join(' · ') || tr(adv ? 'séries, ordre, variantes' : variants ? 'séries, variantes, réglages' : 'séries, réglages')}</small></span>${ic('chevR', 'chev')}</button>
      ${det ? `<div class="ex-det-b">
        ${tweak}
        ${memoOf(it.name) ? '' : `<button class="plain swap" data-action="memo-edit" data-name="${esc(it.name)}">${ic('sliders')}${tr('Noter mes réglages (siège, prise…)')}</button>`}
        ${variants}
        ${isStack(it.name) ? `<button class="plain swap" data-action="steps-open" data-name="${esc(it.name)}">${ic('sliders')}${stepsTxt(it.name) || tr('Crans de cette machine')}</button>` : ''}
        ${!needW && bt !== 'none' ? platesHTML(liveW(it) ?? sug, bt) : ''}
        ${it.fails && !it.outcome ? `<div class="hint">${tr(it.w ? 'Moins que prévu la dernière fois : si ça recommence, l\'app allégera la charge.' : 'Moins que prévu la dernière fois : si ça recommence, l\'app baissera les reps et te proposera une variante plus facile.')}</div>` : ''}
        ${warm ? `<div class="warm ${wd >= warm.length ? 'done' : ''}">
          <div class="warm-head">${ic('flame')}<b>${tr('Échauffement')}</b><span class="small muted">${tr(wd >= warm.length ? 'fait, place aux séries' : 'touche chaque série faite · 1 min de repos')}</span></div>
          ${warm.map((x, k) => `<button class="warm-set ${k < wd ? 'on' : ''}" aria-pressed="${k < wd}" data-action="warm-set" data-i="${i}" data-k="${k}">
            <span class="warm-check">${ic('check')}</span><b>${x.reps} ×</b><span class="grow">${kg(x.w)} ${U()}</span>${bt !== 'none' ? `<span class="small muted">${plateTxt(x.w, bt)}</span>` : ''}</button>`).join('')}
        </div>` : ''}
      </div>` : ''}
    </div>`;   // toujours là : réglages de machine, remplacer, retouches
    return `<div class="card ex-open ${pop ? 'pop' : ''}">
      <div class="row between"><span class="sub">${tr('Exercice {i} / {n}', { i: i + 1, n: a.items.length })}${it.outcome ? ` · ${tr('modification')}` : ''}</span><button class="ex-fiche" data-action="ex-sheet" data-name="${esc(it.name)}">${it.outcome || exHistory(it.name).length >= 3 ? `${ic('progress')}${tr('Fiche')}` : `${ic('info')}${tr('Comment faire ?')}`}</button></div>
      <h2 class="ex-name">${esc(tr(it.name))}</h2>
      ${it.orig ? `<div class="sub" style="margin:-10px 0 12px">${tr('remplace {x}', { x: esc(tr(it.orig)) })}</div>` : ''}
      ${memoOf(it.name) ? `<button class="ex-memo" data-action="memo-edit" data-name="${esc(it.name)}">${ic('sliders')}<span class="grow">${esc(memoOf(it.name))}</span></button>` : ''}
      ${(() => { const d = it.outcome ? '' : demoThumb(it.name), chair = noBench(it.name, gearNow()), note = noteOf(it), n = note ? `<div class="note ex-note">${esc(tr(chair && note === cueOf(it.name) ? CHAIR_ROW : note))}</div>` : '';   // v0.10.227 : le mouvement se voit sans ouvrir la fiche (5 allers-retours, puis immobile)
        // v0.10.248 : première fois, le geste en une phrase simple (« Goblet squat » ne dit rien à un débutant)
        const plain = !it.outcome && !chair && !lastResult(it.name) ? moveTxt(it.name) : '', left = n || (plain ? `<p class="ex-plain">${esc(plain)}.</p>` : '');   // v0.10.270 : une seule consigne ; le geste en une phrase est dans « Comment faire ? »
        return d ? `<div class="ex-cue">${left ? `<div class="grow">${left}</div>` : '<span></span>'}<button class="ex-thumb" data-action="ex-sheet" data-name="${esc(it.name)}" aria-label="${esc(tr('Voir le mouvement : {x}', { x: tr(it.name) }))}">${d}</button></div>` : n; })()}
      ${mamaNote(it.name) ? `<div class="note warn ex-note mama-note">${esc(mamaNote(it.name))}</div>` : ''}
      <div class="target">
        <div><div class="big-num" style="--n:${(String(it.sets).length + String(it.reps).length + 0.75).toFixed(2)};--u:0px">${it.sets}<small>×</small>${it.reps}</div><div class="sub">${tr(/\(secondes/.test(it.name) ? 'séries × secondes' : 'séries × reps')}${it.max > it.min && it.reps <= it.max ? `\u00a0· ${it.min}\u2011${it.max}` : ''}${perSide(it) ? ` · ${tr(perSide(it))}` : ''}</div></div>
        <div>${needW
          ? `<button class="tinted" data-action="set-w" data-i="${i}">${tr('Choisir la charge')}</button><div class="sub" style="margin-top:6px">${tr('1re fois')}</div>`
          : sug != null ? `<button class="big-num as-btn sug" data-action="set-w" data-i="${i}"${bnFit(kg(sug))} aria-label="${kg(sug)} ${U()}. ${tr('Changer la charge suggérée')}">${kg(sug)}<small>${U()}</small></button><div class="sub">${tr(dumbTxt(it.name) ? 'suggestion · {x}' : 'suggestion · touche pour changer', { x: tr(dumbTxt(it.name)) })}</div>`
          : it.bw && !it.w ? `<div class="big-num bw-mark">${ic('user')}</div><div class="sub">${tr(catalogOf(it.name)?.equip === 'e' ? 'élastique' : 'poids du corps')}</div>${adv && !/secondes/i.test(it.name) ? `<button class="plain mini bw-add" data-action="set-w" data-i="${i}">${ic('plus')}${tr('lest ou assistance')}</button>` : ''}`
          : it.bw ? `<button class="big-num as-btn" data-action="set-w" data-i="${i}"${bnFit(kg(Math.abs(liveW(it))), 1)} aria-label="${loadTxt(liveW(it), true)}. ${tr('Changer le lest ou l\'assistance')}">${it.w > 0 ? '+' : '−'}${kg(Math.abs(liveW(it)))}<small>${U()}</small></button><div class="sub">${tr(it.w > 0 ? 'lest' : 'assistance')} · ${tr('poids du corps')}</div>`
          : `<button class="big-num as-btn" data-action="set-w" data-i="${i}"${bnFit(kg(liveW(it)))} aria-label="${kg(liveW(it))} ${U()}. ${tr('Changer la charge')}">${kg(liveW(it))}<small>${U()}</small></button><div class="sub">${dumbTxt(it.name) ? tr(dumbTxt(it.name)) : tr('charge')} · ${isStack(it.name) ? `<button class="plain mini" data-action="steps-open" data-name="${esc(it.name)}">${tr('crans')}</button>` : `<button class="plain mini" data-action="plates" data-i="${i}">${tr(catalogOf(it.name)?.equip === 'd' ? 'mes haltères' : 'disques')}</button>`}</div>`}</div>
      </div>
      ${lastHTML(it)}
      ${vHint}
      ${!needW && it.w > 0 && bt !== 'none' && !it.outcome && platesFor(it.w, bt).rest > 0 ? (() => { const nl = nearLoads(it.w, bt); return `<div class="hint var-hint plate-miss">${ic('info')}<span class="grow">${tr('{w} : pas faisable avec tes disques.', { w: `${kg(it.w)} ${U()}` })}</span>${[nl.lo, nl.hi].filter(Boolean).map((v) => `<button class="tinted" data-action="set-w-to" data-i="${i}" data-w="${v}">${kg(v)}</button>`).join('')}</div>`; })() : ''}
      ${(() => { const w1 = it.w > 0 && !needW ? it.w : sug, nd = !it.outcome && w1 > 0 ? nearLoad(it.name, w1) : null, db = catalogOf(it.name)?.equip === 'd', low = !!nd && db && !nd.over && !nd.lo; if (!nd || (!(it.w > 0) && !low)) return ''; return `<div class="hint var-hint plate-miss">${ic('info')}<span class="grow">${!db ? tr('{w} : pas un cran de cette machine.', { w: `${kg(w1)} ${U()}` }) : nd.over ? tr('{w} : plus lourd que tes haltères. Prends la plus lourde et fais plus de reps, ou passe à la variante plus dure.', { w: `${kg(it.w)} ${U()}` }) : low ? tr('Tu n\'as pas si léger. Prends deux petites bouteilles d\'eau ou un élastique, ou remplace l\'exercice.') : tr('Pas de paire de {w}.', { w: `${kg(w1)} ${U()}` })}</span>${(low && !upOk(it.name, w1, nd.hi) ? [] : [nd.lo, nd.hi]).filter(Boolean).map((v) => `<button class="tinted" data-action="set-w-to" data-i="${i}" data-w="${v}">${kg(v)}</button>`).join('')}${db && nd.over ? `<button class="tinted" data-action="db-have" data-w="${it.w}">${tr('J\'ai bien du {w}', { w: `${kg(it.w)} ${U()}` })}</button>` : ''}</div>`; })()}
      ${!S.sessions.length && profileOf().level !== 'adv' && i === 0 && !it.setsDone && !it.outcome && !timed(it.name) && it.sets > 1 ? `<p class="ex-reps">${tr('{r} répétitions d\'affilée, une pause, et ça {s} fois.', { r: it.reps, s: it.sets })}${it.max > it.min ? ` ${tr('{a} à {b} : ta fourchette, tu monteras petit à petit.', { a: it.min, b: it.max })}` : ''} <button class="linkish" data-action="learn" data-id="mots">${tr('Les mots de la salle')}</button></p>` : ''}
      ${needW || sug != null || (it.firstW && !it.setsDone && !it.outcome) ? `<div class="hint">${tr(S.sessions.some((s) => s.results?.length) || a.items.filter((x) => x.outcome).length > 2 ? '1re fois : tu dois pouvoir encore faire 2 ou 3 reps à la fin.' : onePair() && catalogOf(it.name)?.equip === 'd' ? '1re fois : tu dois pouvoir encore faire 2 ou 3 reps à la fin. Trop dur ? Fais-en moins, et note combien.' : sug != null || it.firstW ? '1re fois : prends une charge avec laquelle tu pourrais encore faire 2 ou 3 reps à la fin. Ajuste avant la 1re série.' : '1re fois : prends une charge avec laquelle tu pourrais encore faire 2 ou 3 reps à la fin.')}</div>` : ''}
      ${!a.back && !a.reset && !it.back && !it.pre && stagnation(it.name) && !it.outcome && !it.setsDone ? `<div class="stuck"><span class="grow"><b>${tr('Tu stagnes sur cet exercice')}</b><br><span class="small">${tr('Pas de progrès depuis 4 séances.')}</span></span>
        ${plusOn() ? `<button class="tinted" data-action="stuck" data-i="${i}">${tr('Solutions')}</button>` : ''}</div>` : ''}
      ${it.gap && !it.outcome && !it.setsDone ? `<div class="hint">${it.gapF ? tr('Pas fait depuis {n} semaines : charge à {p} %. Elle remonte vite si ça passe.', { n: Math.round(it.gap / 7), p: Math.round(it.gapF * 100) }) : tr('Pas fait depuis {t} : un peu moins de reps aujourd\'hui.', { t: it.gap >= 14 ? tr('{n} semaines', { n: Math.round(it.gap / 7) }) : tr('{n} jours', { n: it.gap }) })}</div>` : gapSay(it, a)}
      <div class="set-row ${canAdj(it) && !needW ? '' : 'solo'}"><div class="dots">${dots}</div>${needW ? '' : repAdjHTML(it, i)}</div>
      ${warmLeft && !it.setsDone && !it.outcome ? `<button class="warm-next" data-action="warm-set" data-i="${i}" data-k="${wd}">${ic('flame')}<span class="grow"><b>${tr('Pour t\'échauffer, {a} sur {b}', { a: wd + 1, b: warm.length })}</b><small>${tr('{n} reps légères à {w}', { n: warm[wd].reps, w: `${kg(warm[wd].w)}\u00a0${U()}` })}</small></span><span class="warm-check">${ic('check')}</span></button>` : ''}
      ${dropNow(it, a, i) ? `<div class="tech-line drop-now">${ic('zap')}<span>${dropLine(it)}</span></div>` : ''}
      ${techLine(it, a, i) && it.setsDone < it.sets && !it.outcome ? `<div class="tech-line">${ic('zap')}<span>${techLine(it, a, i)}</span></div>` : ''}
      ${careHint(it)}
      ${periodHint(it)}
      ${adv && uniOf(it) && !it.setsDone && sideGap(it.name)?.weak ? `<div class="tech-line">${ic('info')}<span>${tr('<b>Un côté à la fois</b> : côté {s} plus faible ({d} rep de moins par série). Commence par lui, et fais le même nombre de l\'autre côté.', { s: tr(sideGap(it.name).weak), d: nf(sideGap(it.name).d) })}</span></div>` : ''}
      ${adv && it.log?.length && !it.outcome ? `<div class="rir-quick"><span>${tr('Série {n} : il te restait combien de reps ?', { n: it.log.length })}</span><div class="rq-btns">${[0, 1, 2, 3, 4].map((v) => `<button class="${it.log[it.log.length - 1].rir === v ? 'on' : ''}" aria-pressed="${it.log[it.log.length - 1].rir === v}" data-action="rir-quick" data-i="${i}" data-v="${v}" aria-label="${tr(v === 4 ? '4 ou plus en réserve' : '{n} en réserve', { n: v })}">${v === 4 ? '4+' : v}</button>`).join('')}</div></div>` : ''}
      ${primary}
      <div class="outcomes ${it.sets - it.setsDone > 1 ? 'n4' : skipB ? 'n3' : 'n2'}">
        ${it.sets - it.setsDone > 1 ? `<button data-action="outcome" data-o="done" data-i="${i}">${ic('check')}<span>${tr(it.setsDone ? 'Les {n} dernières' : 'Les {n} séries', { n: it.sets - it.setsDone })}</span></button>` : ''}
        ${(it.sets - it.setsDone > 1 ? [easyB, failB] : [failB, easyB]).join('')}
        ${skipB}
      </div>
      ${setsRow(it, i)}
      ${rescue}
      ${details}
    </div>`;
  }).join('');
  const all = doneN === a.items.length && a.items.length > 0;
  // v0.9.73 : ajouter un exercice en séance, mode avancé ou non
  const addBtn = `<button class="tinted block with-ic sx-add" data-action="sx-add">${ic('plus')}${tr('Ajouter un exercice')}</button>`;
  const empty = !a.items.length ? `<div class="card empty-hero sx-empty"><h2>${tr('Séance libre')}</h2><p class="small muted">${tr('Ajoute les exercices au fil de la séance : tes dernières charges sont reprises si tu les as déjà faits.')}</p></div>` : '';
  return `
    ${sessionHead(headSub(a), a.name || 'Séance libre', stale(a) ? '' : `data-since="${a.start}"`)}
    ${mamaAlertBar()}
    ${bar(doneOf(a)[0], Math.max(1, doneOf(a)[1]))}
    ${fastNote(a)}
    ${a.mama || a.reset || pregInfo()?.due ? `<p class="soft-note mama-sn">${ic('heart')}<span>${tr(a.reset && a.items?.length && !a.items.some((x) => x.back > x.w) ? (lost() ? 'Première séance de reprise : moins de répétitions, une série de moins.' : 'Première séance depuis la naissance : moins de répétitions, une série de moins.') : a.reset ? (lost() ? 'Première séance de reprise : charges à 70 % de celles d\'avant, une série de moins.' : 'Première séance depuis la naissance : charges à 70 % de celles d\'avant, une série de moins.') : pregInfo() && (a.deload || a.recov || a.back) ? 'Grossesse : tu dois pouvoir parler.' : a.mama && pregInfo() ? 'Dernier trimestre : une série de moins, charges gardées. Tu dois pouvoir parler.' : a.mama ? (lost() ? 'Reprise en douceur : une série de moins.' : 'Reprise après l\'accouchement : une série de moins.') : 'Grossesse : charges gardées, tu dois pouvoir parler.')} ${tr('Arrête-toi au moindre signe inhabituel.')} <button class="linkish" data-action="mama-signs">${tr('Quand arrêter')}</button></span></p>` : ''}
    ${a.soft && (a.short || !(a.deload || a.recov)) ? `<p class="soft-note">${ic('heart')}<span>${a.short ? tr('Séance courte : les {n} exercices principaux, une série de moins.', { n: SHORT_N }) : tr('Version douce : une série de moins, charges gardées.')} ${tr('Écoute-toi, arrête-toi si ça ne va pas.')}</span></p>` : ''}
    ${a.date < dk() && begun(a) ? `<p class="soft-note">${ic('history')}<span>${tr('Séance commencée {d} : quand tu la valideras, elle comptera pour ce jour-là.', { d: fmtDate(a.date, { weekday: 'long', day: 'numeric', month: 'long' }) })}</span></p>` : ''}
    ${awayNote(a)}${mamaSwapNote(a)}${careNote(a)}
    ${periodNote(a)}
    ${a.recov ? `<p class="soft-note">${ic('heart')}<span>${tr('Retour après la maladie : une série de moins, charges à 90 % (ou 2 reps de moins). Ensuite, tu reprends comme avant.')}</span></p>` : ''}
    ${a.deload ? `<p class="soft-note">${ic('history')}<span>${tr('Semaine légère : une série de moins, charges à 90 % (ou 2 reps de moins). Tes charges habituelles reviennent la semaine prochaine.')}</span></p>` : ''}
    ${backNoteSess(a)}
    ${(() => { const n = !doneN ? lastNote(a) : null; return n ? `<p class="soft-note">${ic('chat')}<span><b>${tr('Ta note du {d}', { d: fmtDate(n.date, { day: 'numeric', month: 'long' }) })}</b><br>${esc(n.note)}</span></p>` : ''; })()}
    ${warmRow(a)}
    <div style="margin-top:14px">${empty}${cards}</div>
    ${addBtn}
    <button class="${all ? 'primary' : ''} block big" style="margin-top:6px" data-action="finish" ${doneN || a.items.some((x) => x.setsDone > 0 && x.log?.length) ? '' : 'disabled'}>${tr('Valider la séance')}</button>`;
}

/** v0.10.296 · Les séries faites, sous les boutons : au-dessus, chaque série poussait « Série terminée » vers le minuteur. « Annuler » est avec elles. */
function setsRow(it, i) {
  const best = bestNow(it), log = it.log?.length ? it.log : [], undo = it.setsDone && !it.outcome;
  if (!log.length && !undo) return '';
  return `<div class="set-log">${log.map((l, k) => `<button class="set-chip ${l.reps < it.reps ? 'low' : ''} ${best?.k === k ? 'best' : ''}" data-action="set-edit" data-i="${i}" data-k="${k}"><small>S${k + 1}</small>${logTxt(l)}${best?.k === k ? ic('trophy', 'gold') : ''}</button>`).join('')}${undo
    ? `<button class="set-chip undo-set" data-action="set-undo" data-i="${i}" aria-label="${tr('Annuler la dernière série')}">${ic('undo')}${undoWord()}</button>` : ''}</div>${log.length ? bestHTML(it) : ''}`;
}
/** v0.10.206 · avant la première série : l'échauffement guidé qui va avec la séance. */
function warmRow(a) {
  if (!a.items.length || (a.warmed && a.date === dk()) || a.items.some((x) => x.outcome || x.setsDone)) return '';   // v0.10.294 : reste là pendant les séries d'échauffement : en partant, elle faisait remonter « Série 1 terminée » sous le doigt. v0.10.270 : fait, il ne se repropose pas
  const r = routineFor(a.items.map((x) => x.name), 'before');
  return r ? `<button class="warm-row" data-action="mob-open" data-id="${r.id}">${ic('waves')}<span class="grow">${tr('Échauffement guidé')}</span><span class="small muted">${routineMin(r)} min</span>${ic('chevR', 'chev')}</button>` : '';
}
/** soft : version douce (jour difficile noté, js/cycle.ts) : une série de moins par exercice, charges gardées.
    tpl : séance hors programme (« Faire cette séance » d'un ami, séance à deux : js/feedlife.ts). */
/* Reprise après une coupure (v0.9.29) : 10 jours ou plus sans séance de muscu, la première repart plus léger
   (90 % des charges ; 80 % et une série de moins après 3 semaines ; 70 % après 6), puis remonte vite si ça passe. */
/** La dernière vraie séance de muscu (jusqu'à today). */
export const lastReal = (today = '9999') => [...S.sessions].reverse().find((s) => !s.cardio && s.results?.length && s.date <= today)?.date || '';
/** Jours notés sans l'app qui valent un entraînement. Aucun si la santé explique la pause depuis la dernière vraie séance (from) : les charges notées restent, l'allègement aussi. */
export const offOk = (from: string, today = dk()) => (from && healthCut(from, today) ? [] : offDays(today));
/** v0.10.318 · La coupure elle-même, que les charges baissent ou non. Une séance notée sans l'app (js/offapp.ts) compte comme un jour d'entraînement : elle dit seulement qu'il n'y a pas eu de pause. */
export function cutOf(today = dk()) {
  const done = lastReal(), N = offOk(done, today), off = N.at(-1) || '', last = off > done ? off : done;
  if (!last || mamaReset(today)) return null;   // v0.10.246 : enceinte aussi, on revient allégé (et mamaHold empêche de remonter)
  const days = daysBetween(last, today);
  if (days < 10) return null;
  // v0.10.228 : son rythme habituel est d'une séance tous les 10 à 14 jours : ce n'est pas une coupure (avant, il restait bloqué à 90 % pour toujours)
  if (days < 21) {
    const D = [...new Set([...S.sessions.filter((s) => !s.cardio && s.results?.length).map((s) => s.date), ...N])].sort().slice(-6), g = D.slice(1).map((d, i) => daysBetween(D[i], d)).sort((a, b) => a - b);
    if (g.length >= 4 && days <= g[g.length >> 1] * 1.5) return null;
  }
  return { days, f: days < 21 ? 0.9 : days < 42 ? 0.8 : 0.7, minus: days >= 21 };
}
/* v0.10.318 · Alléger au retour est un choix : le réglage « Alléger après une pause » (settings.easeBack, false = coupé), et pour CETTE coupure « Garder mes charges » ou
   « Reprendre plus léger » (settings.backPick : « full:… », « less:… » (charges gardées, une série de moins) ou « light:… », suivi du dernier jour d'entraînement d'avant : il ne vaut donc plus rien à la coupure suivante).
   La santé décide avant tout le monde : grossesse, reprise après une naissance, maladie, zone ménagée pendant la coupure ou aujourd'hui. */
export const easeOff = () => S.settings.easeBack === false;
export const backPick = (last: string) => { const p = S.settings.backPick; return typeof p === 'string' && p.endsWith(':' + last) ? p.slice(0, -11) : ''; };
/** Zones ménagées à un moment ou un autre entre deux jours. */
const zonesIn = (from: string, to: string) => (Array.isArray(S.care?.zones) ? S.care.zones : []).filter((z: any) => z && ZONES[z.z] && z.s <= to && (!z.e || z.e >= from));
const during = (k: any, from: string, today: string) => typeof k === 'string' && k > from && k <= today;
/** Ce que la santé a à dire d'une pause (from : la dernière séance) : grossesse, naissance ou perte (même si le suivi a changé de mode depuis), maladie, zone ménagée. '' : rien. */
export const healthWhy = (from: string, today = dk()): '' | 'preg' | 'post' | 'sick' | 'zone' => {
  const C: any = S.cycle; if (pregInfo(today)) return 'preg';
  return postEarly(today) || during(C?.preg?.until, from, today) || during(C?.post?.birth, from, today) ? 'post' : sickOn() || recovLeft() > 0 || during(S.care?.at, from, today) ? 'sick' : zonesIn(from, today).length ? 'zone' : '';
};
const healthNow = (from: string, today: string) => !['', 'zone'].includes(healthWhy(from, today));
/** Cette coupure touche à la santé : l'allègement n'est pas un choix. */
export const healthCut = (from: string, today = dk()) => !!healthWhy(from, today);
/** Reprise allégée aujourd'hui, ou null (pas de coupure, ou charges gardées). */
export function comeback(today = dk()) {
  const c = cutOf(today); if (!c) return null;
  const last = addDays(today, -c.days), pick = backPick(last);
  return healthCut(last, today) || (pick ? pick === 'light' : !easeOff()) ? c : null;
}
/** Une coupure, mais des charges gardées : ce qu'elle est, ou null. */
export const keptCut = (today = dk()) => { const c = cutOf(today); return c && !comeback(today) ? c : null; };
/** Charges gardées, et une série de moins par exercice (« less:… ») : après trois semaines ou plus, le risque vient surtout du trop de séries, pas de la charge. */
export const backLess = (today = dk()) => { const c = keptCut(today); return !!c?.minus && backPick(addDays(today, -c.days)) === 'less'; };
/** v0.9.97 · Rattrapage en cours (après une coupure ou un accouchement) : où en sont les charges par rapport à celles d'avant. */
export function catchUp(tpls: any[] = S.templates) {
  const xs = tpls.flatMap((t) => t.exercises || []).filter((x) => x.pre && x.w > 0 && !x.bw);
  if (!xs.length) return null;
  return { pct: Math.round(xs.reduce((n, x) => n + x.w, 0) / xs.reduce((n, x) => n + x.pre, 0) * 100), n: xs.length };
}
export const catchUpTxt = (c) => tr('Retour à tes charges d\'avant : {p} %. Chaque séance réussie remonte de 10 % (15 % si c\'est facile), jusqu\'à les retrouver.', { p: c.pct });
export const comebackTxt = (b, bw = false) => tr(mamaHold() ? (bw ? 'Reprise après {t} : un peu moins de répétitions, et une série de moins après une longue pause.' : 'Reprise après {t} : charges à {p} %. On reste à ce niveau, sans remonter.') : bw ? (b.minus ? 'Reprise après {t} : moins de répétitions et une série de moins. Si ça passe, tu retrouves tes objectifs dès la prochaine séance.' : 'Reprise après {t} : un peu moins de répétitions. Si ça passe, tu retrouves tes objectifs dès la prochaine séance.') : b.minus ? 'Reprise après {t} : charges à {p} %, une série de moins. Si ça passe, on remonte dès la prochaine séance.' : 'Reprise après {t} : charges à {p} %. Si ça passe, on remonte dès la prochaine séance.',
  { t: b.days >= 14 ? tr('{n} semaines', { n: Math.round(b.days / 7) }) : tr('{n} jours', { n: b.days }), p: Math.round(b.f * 100) });   // v0.10.51 : traduit
/** v0.10.228 · Exercice laissé de côté bien plus longtemps que d'habitude alors que les séances ont continué (zone ménagée, remplacement) :
    jours depuis la dernière fois et part de la charge à reprendre, ou null. Quatre semaines au moins, et deux fois l'intervalle normal de la rotation. */
/** v0.10.318 : la même règle que la coupure. Réglage éteint : rien ne baisse tout seul, sauf si la santé explique le trou (la zone ménagée travaillée par cet exercice, une maladie, une grossesse). */
export function longGap(name, today = dk()) {
  const g = gapOf(name, today); if (!g) return null;
  const { from, ...x } = g;
  return easeOff() && !healthGap(name, from, today) ? null : x;
}
const healthGap = (name: string, from: string, today: string) => healthNow(from, today) || zonesIn(from, today).some((z: any) => zoneLoad(name, z.z) > 0);
/** Jours, entre deux dates, qui ne sont pas un exercice laissé de côté : une coupure où l'on a gardé ses charges, un temps où l'on s'entraînait sans l'app. */
function pausedDays(from: string, today: string, N = offDays(today)) {
  const c = keptCut(today), done = S.sessions.filter((s: any) => !s.cardio && s.results?.length), D = done.map((s) => s.date).sort();
  const P: [string, string][] = [...done.filter((s: any) => s.kept > 0).map((s: any): [string, string] => [addDays(s.date, -s.kept), s.date]), ...(c ? [[addDays(today, -c.days), today] as [string, string]] : []),
    ...N.map((d): [string, string] => [D.filter((x) => x <= d).pop() || '', d])];
  let n = 0, at = from;
  for (const [a, b] of P.sort((x, y) => (x[0] < y[0] ? -1 : x[0] > y[0] ? 1 : 0))) { const s = a > at ? a : at, e = b < today ? b : today; if (e > s) { n += daysBetween(s, e); at = e; } }
  return n;
}
/** Le trou lui-même, que la charge baisse ou non (from : la dernière fois). */
export function gapOf(name, today = dk()) {
  const k = norm(name), R = sessOf(name).filter((s) => (s.results || []).some((r) => norm(r.name) === k && r.outcome && r.outcome !== 'skip')).map((s) => s.date).sort(), real = R.at(-1) || '';
  const ok = (d) => d <= real || !real || !hurt, hurt = !!real && healthGap(name, real, today), D = [...new Set([...R, ...offDays(today, name).filter(ok)])].sort();   // la santé explique le trou : les notes n'y changent rien
  if (!D.length) return null;
  // l'intervalle habituel de CET exercice (médiane des derniers écarts), et au moins celui de la rotation au rythme réel des 8 dernières semaines : moins de séances n'est pas un exercice oublié
  const gaps = D.slice(-7).map((d, i, a) => (i ? daysBetween(a[i - 1], d) : 0)).slice(1).sort((a, b) => a - b), last = D[D.length - 1], span = daysBetween(last, today), days = span < 28 ? span : span - pausedDays(last, today, offDays(today).filter(ok));
  const n = S.templates.filter((t) => t.rotation !== false && !t.cardio).length || 1, near = S.sessions.filter((s) => !s.cardio && s.results?.length && s.date > addDays(today, -56)).map((s) => s.date).sort();
  const pace = near.length / Math.max(2, Math.min(8, near.length ? daysBetween(near[0], today) / 7 : 8));
  const usual = Math.max(gaps.length >= 2 ? gaps[gaps.length >> 1] : 0, (7 * n) / Math.max(0.25, pace));
  return days >= Math.max(28, 2.2 * usual) ? { days, f: days < 56 ? 0.9 : 0.8, from: last } : null;
}
/** v0.10.285 · Cette séance passée a-t-elle fait x comme dans t ? La même séance, ou une autre qui partage ses réglages (ce que l'app avait prévu ce jour-là est bien ce qu'il y a au programme). */
const sameUse = (s, t, x) => s.tplId === t.id || (s.results || []).some((r) => norm(r.name) === norm(x.name) && Array.isArray(r.nx) && r.nx[0] === x.w && r.nx[1] === x.reps);
/** v0.10.251 · Pas encore refait depuis la séance de reprise (ou la naissance) : easeOthers a baissé les charges qui le peuvent ; les autres (une seule paire, barre vide) baissent en reps ce jour-là.
    v0.10.285 · t et x : dans CETTE séance (le même mouvement en lourd et en léger : refait lundi, il reste à reprendre jeudi) ; un trou de cet exercice (results[].gap) compte comme une reprise. */
export function lateBack(name, today = dk(), t: any = null, x: any = null) {
  const off = offDays(today, name).pop() || '', seen = lastResult(name)?.date || ''; if (!off && !seen) return null;
  const n = norm(name), hit = (s) => (s.results || []).filter((r) => norm(r.name) === n && r.outcome !== 'skip'), I: any = postInfo(today), from = addDays(today, -28);
  const b: any = S.sessions.filter((s: any) => s.date >= from && ((s.back && s.results?.length) || (t && hit(s).some((r) => r.gap)))).pop(); if (!b && !I?.birth) return null;
  // la dernière fois ici ; jamais fait ici (programme refait, séance neuve) : la dernière fois tout court
  const here = (t && [...S.sessions].reverse().find((s) => s.tplId === t.id && hit(s).length)?.date) || seen || off, at = off > here ? off : here, days = daysBetween(at, today);
  const again = (d, k = at) => k >= d || !!t && S.sessions.some((s) => s.date >= d && hit(s).length && sameUse(s, t, x));
  if (I?.birth && daysBetween(here, today) <= 365 && !again(I.birth, here)) return { days: daysBetween(here, today), f: 0.7 };   // la santé ne lit pas les notes sans l'app
  if (!b) return null;
  // v0.10.318 : charges gardées depuis (réglage éteint, « Garder mes charges »), ou séance faite sans l'app après la reprise : plus rien à alléger. La santé, et une reprise choisie légère, restent
  const from0 = addDays(b.date, -(b.back || hit(b).find((r) => r.gap).gap)), pick = b.back ? backPick(from0) : '', sure = b.back ? healthCut(from0, b.date) : healthGap(name, from0, b.date);
  if (again(b.date, sure ? here : at)) return null;
  if (!sure && (pick === 'full' || pick === 'less' || (easeOff() && pick !== 'light') || offDays(today).some((d) => d >= b.date))) return null;
  return { days: sure ? daysBetween(here, today) : days, f: b.back ? (b.back < 21 ? 0.9 : b.back < 42 ? 0.8 : 0.7) : hit(b).find((r) => r.gap).gap < 56 ? 0.9 : 0.8 };
}
/** v0.10.228 · La séance de reprise ne fait qu'une partie du programme : les autres exercices repartent allégés eux aussi, puis remontent
    par le rattrapage (x.pre). Avant, la 2e et la 3e séance revenaient à pleine charge, soulevé de terre compris. */
/** Charge allégée du jour : une part de la charge de référence (celle d'avant la coupure, si on remonte encore vers elle), jamais plus que la charge
    actuelle ni sous la barre vide, et une paire d'haltères qui existe. */
export function easedW(x, f, name = x.name) {
  const ref = x.pre > x.w ? x.pre : x.w, inc = x.inc || 1, floor = Math.min(x.w, Math.max(inc, barW(barOf(name))));
  const w = Math.min(x.w, Math.max(floor, snapLoad({ name }, roundTo(ref * f, inc)))), n = catalogOf(name)?.equip === 'd' ? nearLoad(name, w) : null;
  if (!n) return w;
  if (!n.lo) return x.w;   // aucune paire plus légère : la charge reste, les reps baissent (stuckAt)
  return n.hi && n.hi <= x.w && n.hi - ref * f < ref * f - n.lo ? n.hi : n.lo;   // v0.10.280 : une paire qui existe (2,5 kg annoncés avec des haltères de 2 en 2)
}
function easeOthers(f, done: (name: string, t?: any, x?: any) => boolean) {
  const ease = (x, name, t = null) => {
    if (!(x.w > 0) || x.bw || done(name, t, x)) return;
    const goal = x.pre > x.w ? x.pre : x.w, w = easedW(x, f, name);
    if (w < goal - 0.01) { x.w = w; x.pre = goal; x.fails = 0; }
  };
  for (const t of S.templates) for (const x of t.exercises || []) ease(x, x.name, t);
  for (const [k, l] of Object.entries<any>(S.library || {})) if (l && typeof l === 'object') ease(l, k);
}
/** Allègement du jour, commun à la séance et à l'aperçu de l'accueil : { f: part de la charge, minus: une série de moins }. */
export function dayEase(soft = false) {
  const late = !soft && mamaLate(), mama = !soft && (mamaSoft() || late), reset = mamaReset(), back = !reset ? comeback() : null;
  const deload = !(mama && !late) && !reset && !back && deloadOn(), recov = !deload && !reset && !back && recovLeft() > 0;
  return { f: deload || recov ? 0.9 : reset ? 0.7 : back ? back.f : 1, minus: !!(soft || mama || reset || back?.minus || backLess() || deload || recov || recovLeft() > 0), now: deload || recov, recov, back: !!back };
}
/** v0.10.251 · Reprise et charge qui ne peut pas baisser (une seule paire, barre vide) : « charges à 70 % » était fait à 100 %. */
const stuckAt = (x, w) => w >= (x.back ?? (x.pre > x.w ? x.pre : x.w)) - 0.01;
/** Moins de reps aujourd'hui, celles du programme gardées pour la suite (bk). */
const fewerReps = (it, f) => { const n = backReps(it, f); if (n < it.reps) { it.bk = it.reps; it.reps = n; } };
/** v0.10.245 · Reprise sans charge (poids du corps, exercice tenu) : ce sont les reps ou les secondes qui baissent. */
export const backReps = (x, f) => { const s = timed(x.name) ? 5 : 1; return Math.min(x.reps, Math.max(s === 5 ? 10 : 3, Math.round((x.reps * f) / s) * s)); };
/** v0.10.251 · Zone ménagée depuis la dernière séance : la hausse décidée ce jour-là attend, on refait la dernière fois. null : rien à changer. */
export function czKeep(x) {
  // une séance allégée ou arrêtée entre-temps n'a rien décidé : on remonte à celle qui a prévu la hausse
  const n = norm(x.name), r: any = careLoad(x.name).l > 0 ? [...S.sessions].reverse().flatMap((s) => s.results || []).find((y) => norm(y.name) === n && y.outcome !== 'skip' && !['rest', 'soft', 'part'].includes(y.next)) : null;
  if (!r || !Array.isArray(r.nx) || !['weight', 'reps', 'range', 'own'].includes(r.next) || (r.outcome !== 'done' && r.outcome !== 'easy') || (r.nx[0] ?? null) !== (x.w ?? null) || r.nx[1] !== x.reps) return null;
  return { w: r.w ?? x.w, reps: r.reps };
}
/** Séries et charge réellement prévues aujourd'hui pour un exercice du programme. */
export function todayLoad(x, E = dayEase(), t: any = null) {
  const own1 = E.f === 1 && x.w > 0 && !x.bw && !periodAt(), g = own1 ? longGap(x.name) : null, f = g ? g.f : E.f;
  const lb = own1 && !g && !x.pre ? lateBack(x.name, dk(), t, x) : null, late = lb && stuckAt(x, easedW(x, lb.f)) ? backReps(x, lb.f) : null;
  const e: any = E, load = x.w > 0 && !x.bw, w = e.recov && x.pre > x.w ? x.w : f < 1 && load ? easedW(x, f) : x.w;
  // mêmes règles que startSession : une charge qui ne peut pas baisser retire 2 reps
  const reps = late != null ? late : load && f < 1 && !e.now && stuckAt(x, w) ? backReps(x, f) : e.back && !(x.w && !x.bw) ? backReps(x, E.f) : e.now && load && w >= x.w && x.reps > 5 ? x.reps - 2 : null;
  const keep = E.f === 1 && !g && late == null && !x.pre && !periodAt() ? czKeep(x) : null; if (keep) return { sets: E.minus ? Math.max(1, x.sets - 1) : x.sets, ...keep };
  const o: any = { min: x.min ?? x.reps, max: x.max ?? x.reps, bw: x.bw, w, reps: reps ?? x.reps }; if (f === 1) capDone(o, doneLast(x, t));
  return { sets: E.minus ? Math.max(1, x.sets - 1) : x.sets, ...(reps != null || o.kp ? { reps: o.reps } : {}), w: o.w };
}
/** v0.10.276 · Ce qui monte aujourd'hui par rapport à la dernière fois, d'après ce que l'app a déjà décidé. Rien un jour allégé, une zone ménagée, enceinte, ni si rien ne monte. */
export function todayGain(t) {
  const E = dayEase(); if (!t?.exercises?.length || E.f !== 1 || E.minus || periodAt() || mamaHold() || careZones().length || cutOf()) return '';
  let w = 0, n = 0;
  // la dernière fois en vrai : pas la semaine légère ni la reprise d'avant (l'app avait baissé les charges elle-même)
  const full = S.sessions.filter((s) => !s.deload && !s.back);
  for (const x of mamaAdjust(t.exercises).items as any[]) {
    const r: any = x.orig ? null : lastFor(t, x, full); if (!r || !r.outcome || timed(x.name) || r.w < 0) continue;   // des secondes ne sont pas des reps ; moins d'assistance n'est pas « plus lourd »
    const d: any = todayLoad(x, E, t), up = (d.w || 0) - (topW(r) || 0), reps = d.reps ?? x.reps;   // une dernière série montée à 65 kg : 62,5 aujourd'hui n'est pas « plus lourd »
    if (up > 0.01) w++; else if (Math.abs(up) <= 0.01 && reps > repsAt(r) && reps > r.reps) n++;
  }
  if (!w && !n) return '';
  const txt = w && n ? tr('Aujourd\'hui : plus lourd sur {a}, plus de reps sur {b}.', { a: tr(pl(w) ? '{n} exercices' : '{n} exercice', { n: w }), b: n }) : tr(w ? 'Aujourd\'hui : plus lourd que la dernière fois sur {a}.' : 'Aujourd\'hui : plus de reps que la dernière fois sur {a}.', { a: tr(pl(w || n) ? '{n} exercices' : '{n} exercice', { n: w || n }) });
  return `<div class="rec-note catch-note">${ic('up')}<span>${txt}</span></div>`;
}
/** v0.10.280 · La séance du jour, telle qu'elle s'ouvrira : exercices, séries, reps et charges. L'accueil, « Chez moi, en voyage » et « Démarrer » lisent
    cette même liste (avant : trois calculs, qui se contredisaient sur les remplaçants). Rien n'est modifié ici, ni le programme ni la séance en cours.
    at (v0.10.241) : matériel du jour, si la séance se fait ailleurs (js/away.ts). */
export function dayItems(t, { soft = false, short = false, at = null }: any = {}) { return withGear(at, () => dayItemsN(t, soft, short, at)); }
function dayItemsN(t, soft, short, at) {
  // après l'accouchement (js/mama.ts) : une série de moins jusqu'à 12 semaines ; 1re séance à 70 % des charges d'avant
  const late = !soft && mamaLate(), mama = !soft && (mamaSoft() || late), reset = mamaReset(), back = !reset ? comeback() : null, fewer = soft || mama || reset || back?.minus || backLess() || recovLeft() > 0;   // v0.10.245 : retour de maladie : une série de moins, même quand la coupure a déjà baissé les charges
  const deload = !(mama && !late) && !reset && !back && deloadOn();   // semaine de décharge (mode avancé) : une série de moins, charges à 90 % ; dès 28 SA aussi, sinon les charges remontaient ce jour-là
  const recov = !deload && !reset && !back && recovLeft() > 0;   // v0.9.44 · retour de maladie : comme une décharge, le temps de 2 séances
  const lift = (x) => !!(x.w && !x.bw);
  const lowW = (x) => Math.min(x.w, Math.max(x.inc || 1, barW(barOf(x.name))));   // jamais sous la barre vide (ni au-dessus de la charge d'avant)   // reprise : même en version douce ou courte, jamais plus lourd que la séance normale
  const out: any = { mama, reset, back, deload, recov, mamaSw: null, care: null, careZ: null };
  let items: any[] = (short ? t.exercises.slice(0, SHORT_N) : t.exercises || []).map((x) => (x.bw && x.w == null ? { ...x, w: assist0(x) } : x)).map((x) => ({ name: x.name, ...(x.id != null ? { slot: x.id } : {}), sets: fewer || deload || recov ? Math.max(1, x.sets - 1) : x.sets, prog: x.prog,
    ...(deload || recov || soft ? { base: x.w } : {}), reps: x.reps, min: x.min ?? x.reps, max: x.max ?? x.reps, fails: x.fails || 0, limit: x.limit, tech: x.tech, ss: x.ss, uni: uniOf(x),
    w: recov && x.pre > x.w ? x.w : (deload || recov) && lift(x) ? easedW(x, 0.9) : reset && lift(x) ? easedW(x, 0.7) : back && lift(x) ? easedW(x, back.f) : x.w,
    ...((back || reset) && lift(x) ? { back: x.pre > x.w ? x.pre : x.w } : x.pre && lift(x) ? { pre: x.pre } : {}), inc: x.inc, rest: x.rest, note: x.note, bw: !!x.bw, setsDone: 0, outcome: null, actual: null }));
  // v0.10.245 · petits haltères : 90 % de 6 kg redonne 6 kg ; on retire alors 2 reps (le programme garde les siennes, br)
  if (deload || recov) for (const it of items) if (lift(it) && it.base > 0 && it.w >= it.base && it.reps > 5) { it.br = it.reps; it.reps -= 2; }
  if (back) for (const it of items) if (!lift(it) && it.reps > 0) fewerReps(it, back.f);
  if (back || reset) for (const it of items) if (lift(it) && stuckAt(it, it.w)) { fewerReps(it, back ? back.f : 0.7); delete it.back; }
  // v0.10.246 : séries au max, drop sets et repos-pause attendent un jour léger de passer (le programme garde le réglage)
  if (soft || deload || recov || back || mama || reset || mamaHold()) for (const it of items) if (['amrap', 'drop', 'rp'].includes(it.tech)) delete it.tech;
  // v0.9.45 · cycle de 8 ou 12 semaines : reps et charge des exercices de base selon le bloc (js/period.ts)
  // v0.10.285 : en pleine remontée aussi (it.pre) : un exercice revenu à 95 % puis laissé 7 semaines repartait à 95 %
  const gone = (it, t0 = null) => { const g = longGap(it.name), w = g ? easedW(it, g.f) : it.w; if (w < it.w) { it.back = it.pre > it.w ? it.pre : it.w; it.gap = g.days; it.gapF = w / it.back; it.w = w; delete it.pre; } else if (!it.pre) { const l = g || lateBack(it.name, dk(), t0, it); if (l && stuckAt(it, easedW(it, l.f))) { fewerReps(it, l.f); if (it.bk) it.gap = l.days; } } };   // palier trop gros pour alléger : rien n'est annoncé
  if (!deload && !recov && !reset && !back && !periodAt()) for (const it of items) if (lift(it)) gone(it, t);
  if (!soft && !deload && !recov && !mama && !reset && !back) { const pz = periodAt(); if (pz) items = items.map((it) => { const z = periodItem(it, pz); return z ? { ...it, ...z, ...(['amrap', 'drop', 'rp'].includes(it.tech) ? { tech: undefined } : {}) } : it; }); }
  // v0.9.44 · zones ménagées : exercices remplacés ou retirés pour aujourd'hui (js/care.ts)
  // v0.9.96 · grossesse et post-partum : exercices sur le dos, abdos en flexion, sauts remplacés pour la séance (js/mama.ts)
  if (at) items = awayAdjust(items, at).items;
  const mz = mamaAdjust(items);
  items = mz.items; if (mz.changes.length) out.mamaSw = mz.changes;
  const cz = careAdjust(items);
  if (cz.changes.length || cz.items.some((x) => x.cz)) { items = cz.items; out.care = cz.changes; out.careZ = careZones().map((z) => z.z); }   // v0.10.140 : zones du début (séance locale seulement)
  // v0.9.96 · un exercice remplacé suit l'allègement de la séance (décharge, retour de maladie, reprise, après l'accouchement)
  const f = deload || recov ? 0.9 : reset ? 0.7 : back ? back.f : 1;
  if (f < 1) for (const it of items) if (it.orig && lift(it)) {
    const full = it.w;
    it.w = Math.min(full, Math.max(lowW(it), snapLoad(it, roundTo(full * f, it.inc || 1))));
    if (deload || recov) { it.base = full; if (it.w >= full - 0.01 && it.reps > 5) { it.br = it.reps; it.reps -= 2; } } else if (back) it.back = full;   // la charge normale revient ensuite
    if ((back || reset) && it.w >= full - 0.01) { fewerReps(it, f); delete it.back; }
  } else if (it.orig && back && it.bw && it.reps > 0) { if (it.hs != null) it.reps = Math.min(it.reps, backReps({ ...it, reps: it.hs }, back.f)); else fewerReps(it, back.f); }   // v0.10.280 : un remplaçant au poids du corps repart aussi avec moins de reps
  const preOf = (n) => S.templates.flatMap((x) => x.exercises || []).find((y) => norm(y.name) === norm(n))?.pre;
  if (f === 1 && !periodAt()) for (const it of items) if (it.orig && lift(it)) { const p0 = preOf(it.name); if (p0 && longGap(it.name)) it.pre = p0; if (!p0 || it.pre) gone(it); }   // v0.10.280 : un remplaçant laissé de côté depuis des semaines revient allégé, comme quand on le choisit à la main (itemFor)
  if (f === 1) for (const it of items) if (it.cz?.length && !it.back && !it.pre && !it.pz) { const k = it.bk ? null : czKeep(it); if (k) Object.assign(it, k, it.base != null ? { base: k.w } : {}); }
  // v0.10.301 : dans un cycle, la séance du bloc est parfois plus légère que la charge du programme (volume) : la version douce ne pèse jamais plus lourd qu'elle
  if (soft && !deload && !recov && !reset && !back) { const pz = periodAt(); if (pz) for (const it of items) if (lift(it) && !it.orig) { const z = periodItem({ ...it, w: it.base ?? it.w }, pz); if (z && z.w < it.w) it.w = z.w; } }
  if (!back && !reset) for (const it of items) if (!it.back) capDone(it, it.orig ? doneLast(it) : doneLast((t.exercises || []).find((x) => norm(x.name) === norm(it.name) && (it.slot == null || x.id === it.slot)), t), deload || recov);
  for (const it of items) it.w0 = it.w ?? null;   // v0.10.232 : la charge prévue, pour juger une séance où elle a changé (logOutcome)
  return { ...out, items };
}
/** v0.10.318 · Charges gardées au retour d'une pause : jamais plus lourd que la dernière fois. La hausse prévue avant la pause attend une séance, et celle qu'un cycle calcule aussi. Vaut le jour du retour,
    puis aux séances d'après pour ce qui n'a pas été refait depuis. x : l'exercice au programme (t). Rend ce qui a vraiment été fait, ou null : en rattrapage, noté sans l'app depuis (js/offapp.ts), jamais fait. */
export function doneLast(x, t: any = null, today = dk()): { w: number | null; reps: number; r: any } | null {
  if (!x || x.pre > x.w) return null;
  const since = keptCut(today) ? today : S.sessions.filter((s: any) => s.kept > 0 && s.date >= addDays(today, -28)).pop()?.date; if (!since) return null;
  // la dernière fois à cette place (lourd et léger ont chacun la leur) ; reprise et semaine légère sont plus légères exprès
  const n = norm(x.name), full = S.sessions.filter((s) => !s.back && !s.deload), r: any = (t && !asleep(t, x, today) && lastFor(t, x, full)) || lastResult(x.name, full);
  if (!r || r.date >= since) return null;
  const own1 = (s) => (s.results || []).filter((y) => norm(y.name) === n && y.outcome !== 'skip'), z = full.filter((s) => s.date === r.date && own1(s).length).pop(); if (z && offSet(x, t, sessionEnd(z))) return null;
  // kp : la hausse a déjà attendu une séance, elle passe. Le jour du retour, il faut qu'elle ait attendu un jour de retour : un exercice qui tombe toujours là ne monterait jamais, les autres montent à la séance d'après
  if (r.kp && (since < today || (z as any)?.kept > 0)) return null;
  // réglée depuis à la main, ou par un programme refait : c'est elle, sans monter plus haut (un changement d'unité n'est pas un réglage) ; un nouvel objectif de reps aussi
  const inc = x.inc || 2.5, eq = (v) => [v, v * LB, v / LB].some((a, i) => Math.abs((a || 0) - (x.w || 0)) < (i ? inc / 2 : 0.01));
  const hand = Array.isArray(r.nx) && !eq(r.nx[0]); if (x.bw && Array.isArray(r.nx) && !hand && r.nx[1] !== x.reps) return null;
  let w = topW(r) ?? null; if (w != null && Math.abs(w * 20 - Math.round(w * 20)) > 1e-6) w = roundTo(w, inc);   // passée d'une unité à l'autre
  const g = w > 0 && !x.bw ? nearLoad(x.name, w) : null; if (g?.lo) w = g.lo;
  if (hand && (x.w || 0) > (w || 0)) return { w: x.w, reps: x.reps, r };
  return { w, reps: r.outcome === 'easy' ? Math.max(r.reps, r.actual ?? 0) : r.reps, r };
}
/** Applique doneLast à un exercice de la séance (kp : la hausse attend, pour le dire). calm : semaine légère, ses reps restent. */
function capDone(it, d: ReturnType<typeof doneLast>, calm = false) {
  if (!d || (d.w == null && !it.bw)) return;
  const w = d.w || 0, up = (it.w || 0) > w + 0.01, had = it.reps;
  if (up) {
    it.w = d.w;
    if (it.pz) { if (d.r.pz) { it.reps = d.r.reps; it.prir = d.r.prir ?? it.prir; } else it.reps = Math.min(it.reps, d.reps); }   // cycle : la dernière fois, telle quelle ; le bloc repart à la séance d'après
    else if (!calm) it.reps = Math.min(it.max, Math.max(it.min, d.reps));
  } else if (it.bw && Math.abs((it.w || 0) - w) < 0.01 && d.reps > 0) it.reps = Math.min(it.reps, d.reps);   // sans charge, ce sont les reps qui montaient
  if (up || it.reps < had) it.kp = 1;
}
/** Les exercices du jour, pour l'accueil. */
export const todayItems = (t, soft = false) => dayItems(t, { soft }).items;
/** v0.9.59 : programmes d'avant, assistance de départ. v0.10.147 : seulement si jamais faites (une assistance remise à 0 par l'utilisateur ne revient plus). */
const assist0 = (x) => (/tractions assist/i.test(x.name) && !S.sessions.some((z) => z.results?.some((r) => norm(r.name) === norm(x.name) && r.outcome && r.outcome !== 'skip')) ? suggestWeight(x.name) ?? null : x.w);
export function startSession(tplId, { soft = false, tpl = null, short = false, at = null, ok = false }: any = {}) {
  if (busySess()) return;   // v0.10.239 : une séance réduite n'est jamais écrasée
  if (mamaStop()) return;   // v0.10.246
  const t = tpl || tplById(tplId), cd = isCardio(t);
  if (!ok && (cd || t?.exercises?.length) && bedAsk(() => startSession(tplId, { soft: true, tpl, short, at, ok: true }), tr(!cd ? 'Une série de moins, charges gardées.' : cdSoft(t.cardio) ? 'Un palier plus facile' : '20 minutes suffisent, ton palier t\'attend.'))) return;
  if (cd) { if (soft && !cdSoft(t.cardio)) startOuting('walk', ok); else startCardio(t, soft); return; }
  if (!t || !t.exercises.length) return;
  for (const x of t.exercises) if (x.bw && x.w == null) x.w = assist0(x);
  // v0.10.318 : la question de santé du cou, sur tous les chemins (séance reçue d'un ami, du fil, à deux, « Refaire cette séance ») ; « Oui » : la même séance, sans le cou
  const neck = (x) => neckEx(x.name);
  if (!neckAsked() && dayItems(t, { soft, short, at }).items.some(neck)) { const go = (tpl) => () => { closeSheet(); startSession(tplId, { soft, tpl, short, at, ok: true }); }; neckAsk(go(t), go({ ...t, exercises: t.exercises.filter((x) => !neck(x)) })); return; }
  const { items, mama, reset, back, deload, recov, mamaSw, care, careZ } = dayItems(t, { soft, short, at }), hid = madeHid(t);
  S.active = {
    id: uid(), tplId: t.id, name: t.name, date: dk(), start: Date.now(), soft, short, mama, reset, back, deload, recov, ...(at ? { at } : {}),
    items, ...(mamaSw ? { mamaSw } : {}), ...(care ? { care, careZ } : {}), ...(hid.length ? { hid } : {}), ...(tpl ? { src: tpl.exercises.map((x) => ({ ...x })) } : {}),   // src : séance hors programme, pour refaire ses charges si l'on change d'avis (js/comeback.ts)
  };
  UI.open = null; UI.lastOpen = null;
  save();
  render(true, 'up');
  keepAwake(true);
}

/* v0.9.41 · un côté à la fois : reps notées à gauche et à droite (mode avancé) */
/** v0.10.245 · « par bras », « par jambe » : une débutante faisait 6 et 6 au lieu de 12 et 12. */
export const perSide = (x) => { const n = fold(x.name || ''); return /^(?:step-up|fentes|squat bulgare|pistol)|une jambe|sur le cote|coquillage/.test(n) && !/marchees|croisees/.test(n) ? 'par jambe' : /un bras/.test(n) ? 'par bras' : uniOf(x) ? 'par côté' : ''; };
export const uniOf = (x) => (x.uni != null ? !!x.uni : /un bras|une jambe|unilat|bulgare/i.test(fold(x.name || '')));
export const sideTxt = (l) => (l.l != null ? `G ${l.l} · D ${l.r}` : `${l.reps}`);
/** Écart gauche/droite sur les dernières séances : côté faible et reps de moins par série en moyenne, ou null. */
export function sideGap(name, sessions = S.sessions) {
  const sets = sessions.flatMap((s) => s.results.filter((r) => norm(r.name) === norm(name)).flatMap((r) => (r.log || []).filter((l) => l.l != null))).slice(-15);
  if (sets.length < 3) return null;
  const d = sets.reduce((n, l) => n + (l.l - l.r), 0) / sets.length;
  const avg = sets.reduce((n, l) => n + (l.l + l.r) / 2, 0) / sets.length;
  return { weak: Math.abs(d) < Math.max(0.5, avg * 0.06) ? null : d < 0 ? 'gauche' : 'droite', d: round1(Math.abs(d)), n: sets.length };
}

/* v0.9.39 · réglages de machine (pour tous) et lest ou assistance (mode avancé) */
export const memoOf = (name) => own(S.exMemo, norm(name)) || '';
/** Charge lisible : « 60 kg », ou pour un exercice au poids du corps « +10 kg » (lest) et « −20 kg » (assistance). */
export const loadTxt = (w, bw = false) => (w == null || (bw && !w) ? '' : bw ? `${w > 0 ? '+' : '−'}${ld(Math.abs(w))} ${U()}` : `${ld(w)} ${U()}`);
export function openMemo(name) {
  const tags = ['Siège', 'Dossier', 'Prise', 'Poulie', 'Pieds', 'Cran', 'Banc'];
  UI.memoFor = name;
  $('#sheet-title').textContent = tr('Mes réglages');
  $('#sheet-body').innerHTML = `<p class="small muted center" style="margin:2px 0 12px">${esc(tr(name))} · ${tr('ils s\'afficheront à chaque séance')}</p>
    <textarea id="memo-txt" data-focus rows="3" maxlength="140" placeholder="${tr('Ex. siège 4, dossier 2, prise large')}">${esc(memoOf(name))}</textarea>
    <div class="chips memo-chips">${tags.map((t) => `<button class="chip" data-action="memo-chip" data-t="${tr(t)}">${tr(t)}</button>`).join('')}</div>
    <button class="primary block" data-action="memo-save" style="margin-top:14px">${tr('Enregistrer')}</button>
    ${memoOf(name) ? `<button class="plain block danger-text" data-action="memo-del">${tr('Effacer')}</button>` : ''}`;
  showSheet();
  setTimeout(() => $('#memo-txt')?.focus(), 250);
}

/* v0.9.37 · mode avancé : semaine de décharge proposée après 5 semaines d'entraînement d'affilée (la 6e), « plus tard » la repousse d'une semaine */
export const DELOAD_AFTER = 5;
/** Semaines pleines d'affilée avec au moins une séance de muscu (sans la semaine en cours), depuis la dernière décharge. */
export function trainWeeks(today = dk()) {
  const since = S.settings.deload?.end || '';
  let n = 0, w = addDays(weekStart(today), -7);
  const from = addDays(w, -52 * 7), L = S.sessions.filter((s) => s.date >= from && !s.cardio && s.results?.length);
  while (n < 52 && w > since) {
    const end = addDays(w, 6);
    if (!L.some((s) => s.date >= w && s.date <= end)) break;
    n++; w = addDays(w, -7);
  }
  return n;
}
export const deloadOn = (today = dk()) => { const d = S.settings.deload; return !!(d?.start && today >= d.start && today <= d.end) || (periodAt(today)?.ph === 'dl' && !cutOf(today)); };   // v0.10.318 : de retour d'une pause : la semaine légère du cycle commence à la séance suivante
/** v0.10.311 · Aujourd'hui, pas une série de plus que dans le programme ni des repos plus courts : séance que l'app allège, grossesse, trop peu mangé, plus de règles depuis 3 mois (« Séance sur mesure »). */
export const easedDay = () => !!(sickOn() || mamaHold() || mamaSoft() || mamaReset() || cutOf() || deloadOn() || recovLeft() || cycleRedFlag() || foodLow());
/** Fin de la décharge en cours (semaine posée à la main, ou semaine de décharge du cycle). */
export const deloadEnd = (today = dk()) => (periodAt(today)?.ph === 'dl' ? addDays(weekStart(today), 6) : S.settings.deload?.end || today);
/** v0.10.309 : le message d'une série ratée dit ce que la fin de séance dira (« un peu plus léger », puis « moins de reps : 6 → 4 » à la même charge ; « on ajuste », puis « on retente 35 kg »). Mêmes réglages que finishSession : séance douce, semaine légère, zone ménagée, progression manuelle */
export function failSays(it, actual, a: any = S.active) {
  const cz = it.cz?.length ? it.cz : careLoad(it.name).hit, same = (x) => norm(x.name) === norm(it.name), here = tplById(a?.tplId)?.exercises?.find(same);
  const first = !it.pz && !a?.deload && !a?.recov && !a?.back && !a?.reset && !S.sessions.some((x) => x.results?.some((r) => same(r) && r.outcome && r.outcome !== 'skip'));
  const p: any = nextPrescription({ ...it, outcome: 'fail', actual, cz, first, prog: S.settings.advanced ? (here ? here.prog : it.prog) : undefined, soft: !!a?.soft, dlw: !!a?.deload || !!a?.recov, gentle: cycleGentle(a?.date), hold: mamaHold(a?.date) || cz.length > 0, ...(it.pz ? { pw: periodNext(it) } : {}) });
  if (p.kind === 'calib') return '{n} {u} à la série la plus dure : on ajuste la prochaine fois';
  if (p.kind !== 'deload') return '{n} {u} à la série la plus dure : on retente la prochaine fois';
  if (p.w < it.w) return '{n} {u} à la série la plus dure : la prochaine fois, un peu plus léger';   // assistance comprise : −20 → −25 kg, c'est plus d'aide
  return timed(it.name) ? '{n} {u} à la série la plus dure : la prochaine fois, un peu moins longtemps' : '{n} {u} à la série la plus dure : la prochaine fois, un peu moins de reps';
}
/** v0.9.45 · exercices du programme qui stagnent (aucun mieux sur les 4 dernières séances). */
export const stalled = () => [...new Set<any>(S.templates.filter((t) => t.rotation !== false && !t.cardio).flatMap((t) => (t.exercises || []).filter((x) => x.w > 0 && !x.bw).map((x) => x.name)))].filter((n) => stagnation(n, true));
/** Pourquoi proposer une semaine de décharge : 5 semaines d'affilée, ou 3 exercices qui stagnent après 3 semaines ; null sinon. */
export function deloadWhy(today = dk()) {
  // v0.9.70 : proposée aussi hors mode avancé à partir du niveau intermédiaire (après 8 semaines, ou quand ça stagne)
  const lvl = S.settings.profile?.level, simple = !S.settings.advanced;
  if ((simple && lvl !== 'mid' && lvl !== 'adv') || deloadOn(today) || (S.settings.deload?.snooze || '') > today || pregInfo(today)?.due || S.care?.sick || periodAt(today) || periodDone(today)) return null;
  const n = trainWeeks(today);
  if (n >= (simple ? 8 : DELOAD_AFTER)) return { k: 'weeks', n };
  if (n >= 3) { const st = stalled(); if (st.length >= 3) return { k: 'stall', n: st.length }; }
  return null;
}
export const deloadDue = (today = dk()) => !!deloadWhy(today);

/* v0.9.36 · mode avancé : chaque série est notée (reps, charge, reps en réserve) ; corrigeable d'un appui */
export const logTxt = (l) => `${l.l != null ? `G${l.l}·D${l.r}` : l.reps} × ${l.w != null && l.w !== 0 ? (l.w < 0 ? loadTxt(l.w, true) : `${ld(l.w)} ${U()}`) : tr('PC')}${l.rir != null ? ` · ${tr('{n} en réserve', { n: l.rir >= 4 ? '4+' : l.rir })}` : ''}`;
/** Résultat de l'exercice tiré des séries notées : toutes à l'objectif = réussi, une en dessous = raté (reps de la plus dure), toutes au-dessus = facile. */
/** v0.9.38 · techniques avancées (mode avancé) : charge de la série k (top set puis séries allégées à 90 %). */
export const backoffW = (it) => (it.w > 0 ? Math.min(it.w, Math.max(it.inc || 1, snapLoad(it, roundTo(it.w * 0.9, it.inc || 1)))) : it.w);
/** v0.10.246 · Charge de la série à faire : après la série lourde d'un top set, c'est la série allégée qu'il faut afficher (chiffres et disques). */
export const liveW = (it) => (it.outcome || it.setsDone >= it.sets ? it.w : setWeight(it, it.setsDone));
/** Charge proposée la première fois, pour les reps prévues. */
export const sugFor = (it) => suggestWeight(it.name, undefined, undefined, it.reps);
export const setWeight = (it, k) => (it.w == null ? null : S.settings.advanced && it.tech === 'topset' && k > 0 ? it.lw ?? backoffW(it) : it.w);   // lw : charge des séries allégées choisie à la main
/** v0.10.325 · posées avec Forme+ ; une technique déjà posée continue. Le superset, « Max » et la série lourde restent libres. */
export const TECH_PLUS = ['drop', 'rp'];
export const TECHS = { amrap: ['Max', 'Dernière série au max', 'La dernière série va jusqu\'au max de reps propres : si tu dépasses l\'objectif de 2 ou plus, il est temps de monter la charge.'],
  drop: ['Drop set', 'Drop set à la fin', 'Après la dernière série, enchaîne tout de suite à 80 % de la charge jusqu\'à l\'échec.'],
  rp: ['Repos-pause', 'Repos-pause à la fin', 'Après la dernière série : 15 s de pause, encore quelques reps, deux fois. Pour finir le muscle sans ajouter de séries.'],
  topset: ['Top set', 'Top set puis allégées', 'Une première série lourde, puis les autres à 90 % de la charge.'] };
/** v0.9.42 · exercices enchaînés (chaque « ss » lie au suivant) : début et fin de la chaîne qui contient i. */
export function chainOf(items, i) {
  let s = i, e = i;
  while (s > 0 && items[s - 1]?.ss) s--;
  while (e < items.length - 1 && items[e]?.ss) e++;
  return [s, e];
}
/** Ligne d'aide de la série en cours selon la technique ; null sans technique. */
const dropTxt = (it) => (it.w ? `${kg(Math.min(it.w, Math.max(it.inc || 1, snapLoad(it, roundTo(it.w * 0.8, it.inc || 1)))))} ${U()}` : '80 %');
/** v0.10.279 · Dernière série faite, le drop set reste à faire : la consigne disparaissait et le repos partait à cet instant. Pas au milieu d'un enchaînement. */
export const dropLine = (it) => tr('<b>Drop set</b> : tout de suite, à {w}, jusqu\'à l\'échec', { w: dropTxt(it) });
export const dropNow = (it, a, i) => { const [s, e] = chainOf(a.items, i); return !!S.settings.advanced && it.tech === 'drop' && !it.outcome && it.setsDone > 0 && it.setsDone >= it.sets && s === e; };
export function techLine(it, a, i) {
  if (!S.settings.advanced) return null;
  const k = it.setsDone, last = k === it.sets - 1, out = [];
  if (it.tech === 'topset' && it.w) out.push(k === 0 ? tr('<b>Top set</b> : {r} × {w}, la série lourde', { r: it.reps, w: `${kg(it.w)} ${U()}` }) : tr('<b>Série allégée</b> : {r} × {w}{p}', { r: it.reps, w: `${kg(it.lw ?? backoffW(it))} ${U()}`, p: it.lw != null ? '' : ` (90${tr(' %')})` }));
  if (it.tech === 'amrap' && last) out.push(tr('<b>Dernière série au max</b> : au moins {r} reps, autant que possible en restant propre', { r: it.reps }));
  if (it.tech === 'drop' && last) out.push(tr('<b>Puis drop set</b> : enchaîne à {w} jusqu\'à l\'échec', { w: dropTxt(it) }));
  if (it.tech === 'rp' && last) out.push(tr('<b>Puis repos-pause</b> : 15 s de pause, encore quelques reps, deux fois'));
  const [gs, ge] = chainOf(a.items, i), kind = ge - gs >= 2 ? 'Circuit' : 'Superset';
  if (ge > gs && i < ge) out.push(tr('<b>{k}</b> : enchaîne avec {x} sans repos', { k: kind, x: esc(tr(a.items[i + 1].name)) }));
  else if (ge > gs) out.push(tr('<b>{k}</b> : fin du tour, repos puis {x}', { k: kind, x: esc(tr(a.items[gs].name)) }));
  return out.length ? out.join('<br>') : null;
}
export function logOutcome(it) {
  const log = it.log || [], reps = log.map((l) => l.reps), lo = Math.min(...reps);
  const adv = !!S.settings.advanced;
  if (adv && it.tech === 'topset' && log.length) {   // la série lourde décide : les allégées doivent juste passer
    const top = log[0].reps, rest = log.slice(1).map((l) => l.reps), bad = top < it.reps || rest.some((r) => r < it.reps);
    return { o: bad ? 'fail' : top >= it.reps + 2 ? 'easy' : 'done', actual: bad ? Math.min(top, ...rest) : top, w: log[0].w ?? it.w };
  }
  if (adv && it.tech === 'amrap' && log.length === it.sets && lo >= it.reps && log[log.length - 1].reps >= it.reps + 2) return { o: 'easy', actual: log[log.length - 1].reps, w: it.w };
  // v0.10.232 · charge changée en cours d'exercice : on juge sur la charge prévue (w0). Plus lourd ensuite et raté : réussi à la charge prévue. Raté puis allégé :
  // raté à la charge prévue. Montée par paliers (40, 60, 60) : c'est 60 qui compte. Charge inconnue au départ : la plus lourde.
  // (avant, les reps venaient de la pire série et la charge de la plus utilisée : 60 réussi, 62,5 raté → le programme descendait à 55)
  if (log.length) {
    const W = (l) => l.w ?? 0, cap = it.w0 != null || it.bw ? Math.max(it.w0 ?? 0, W(log[0])) : Infinity, wp = Math.max(...log.map(W).filter((v) => v <= cap)), keep = (v) => (log[0].w == null && log.every((l) => l.w == null) ? null : v), base = log.filter((l) => W(l) <= wp), up = log.filter((l) => W(l) > wp);
    const low = Math.min(...base.map((l) => l.reps)), first = Math.min(...base.filter((l) => W(l) === wp).map((l) => l.reps));
    if (low < it.reps) return { o: 'fail', actual: first < it.reps ? first : low, w: keep(wp) };
    if (up.some((l) => l.reps < it.reps)) return { o: first > it.reps ? 'easy' : 'done', actual: first, w: keep(wp) };
  }
  const ws = log.map((l) => l.w).filter((w) => w != null), count = {};
  ws.forEach((w) => { count[w] = (count[w] || 0) + 1; });
  const w = ws.length ? +Object.keys(count).sort((a, b) => count[b] - count[a] || +b - +a)[0] : null;   // la charge la plus utilisée
  // v0.10.245 : montée en cours d'exercice et réussie (10 à 75, 10 à 75, 10 à 90) : c'était trop facile
  if (w != null && lo >= it.reps && log.some((l) => l.w > w)) return { o: 'easy', actual: lo, w };
  return { o: lo < it.reps ? 'fail' : lo > it.reps ? 'easy' : 'done', actual: lo, w };
}
export function setEditHTML() {
  const e = UI.setEd, it = S.active.items[e.i];
  const row = (f, label, val) => `<div class="se-row"><span class="grow"><b>${label}</b></span>
    <button class="icon" data-action="se-step" data-f="${f}" data-d="-1" aria-label="${label}${tr(' :')} ${tr('Moins')}">${ic('minus')}</button><b class="se-val">${val}</b>
    <button class="icon" data-action="se-step" data-f="${f}" data-d="1" aria-label="${label}${tr(' :')} ${tr('Plus')}">${ic('plus')}</button></div>`;
  return `<p class="small muted center" style="margin:2px 0 12px">${esc(tr(it.name))} · ${it.w != null ? tr('objectif {n} {u} à {w}', { n: it.reps, u: timed(it.name) ? 's' : 'reps', w: `${kg(it.w)} ${U()}` }) : tr('objectif {n} {u}', { n: it.reps, u: timed(it.name) ? 's' : 'reps' })}</p>
    ${e.l != null ? `${row('l', tr('Gauche'), e.l)}${row('r', tr('Droite'), e.r)}` : row('reps', tr(timed(it.name) ? 'Secondes tenues' : 'Reps faites'), e.reps)}
    ${it.bw && e.w == null ? '' : row('w', tr(it.bw ? (e.w < 0 ? 'Assistance' : 'Lest') : 'Charge'), it.bw ? loadTxt(e.w, true) || `0 ${U()}` : `${ld(e.w ?? 0)} ${U()}`)}
    <div class="se-rir"><span class="small muted">${tr('Reps en réserve (facultatif) : combien tu aurais pu en faire de plus')}</span>
      <div class="chips">${[0, 1, 2, 3, 4].map((v) => `<button class="chip ${e.rir === v ? 'on' : ''}" data-action="se-rir" data-v="${v}">${v === 4 ? '4+' : v}</button>`).join('')}</div></div>
    <button class="primary block" data-action="se-ok" style="margin-top:14px">${tr('Enregistrer')}</button>`;
}
export function openSetEdit(i, k) {
  const it = S.active.items[i], l = it.log[k];
  if (!l) return;   // v0.10.130
  UI.setEd = { i, k, reps: l.reps, w: l.w, rir: l.rir ?? null, ...(l.l != null ? { l: l.l, r: l.r } : {}) };
  $('#sheet-title').textContent = tr('Série {n}', { n: k + 1 });
  $('#sheet-body').innerHTML = setEditHTML();
  showSheet();
}

/* v0.9.35 · mode avancé : séance libre (vide au départ, on ajoute les exercices au fil de l'eau) */
/** slot (v0.10.285) : l'exercice du programme à reprendre tel quel, si le même mouvement y est plusieurs fois (lourd et léger). */
export function sessionItem(name, slot: any = null) { const x: any = itemFor(name, slot), a = S.active; if (!a?.back && !a?.reset && !x.back) { const t = tplById(a?.tplId), P = (y) => norm(y.name) === norm(name), h = slot && t ? t : S.templates.find((o) => (o.exercises || []).some((y) => P(y) && y.w === x.w)); capDone(x, doneLast(slot || h?.exercises.find((y) => P(y) && y.w === x.w) || x, h), !!(a?.deload || a?.recov)); } x.w0 = x.w ?? null; if (pregInfo() && timed(name)) { x.hs ??= x.bk ?? x.reps; x.reps = Math.min(25, x.reps); } return x; }
function itemFor(name, slot: any = null) {
  const x = slot ? { ...newExercise(name), ...slot } : newExercise(name), a = S.active, f = a?.back ? a.back.f : a?.reset ? 0.7 : 1;
  // v0.10.228 : ajouté pendant une séance de reprise (ou une séance libre après une coupure) : allégé comme les autres
  const pre = (slot || S.templates.flatMap((t) => t.exercises || []).find((y) => norm(y.name) === norm(name)))?.pre, ref = { ...x, name, pre }, light = f < 1 && x.w > 0 && !x.bw;
  // v0.10.232 : semaine de décharge ou retour de maladie : 90 %, une série de moins, et la charge du programme gardée pour la suite (base)
  if ((a?.deload || a?.recov) && x.w > 0 && !x.bw) { const w = easedW({ ...ref, pre: 0 }, 0.9), y: any = { ...plainItem(x, name), w, base: x.w, sets: Math.max(1, x.sets - 1) }; if (w >= x.w - 0.01 && y.reps > 5) { y.br = y.reps; y.reps -= 2; } return y; }   // v0.10.280 : rien de plus léger : 2 reps de moins, comme au départ
  if (f === 1 && x.w > 0 && !x.bw && !periodAt() && !a?.soft && (!a?.mama || pregInfo())) { const g = longGap(name), w = g ? easedW(ref, g.f) : x.w, top = pre > x.w ? pre : x.w; if (w < x.w) return { ...plainItem(x, name), w, back: top, gap: g.days, gapF: w / top }; const l = pre ? null : g || lateBack(name, dk(), slot && tplById(a?.tplId), slot && x); if (l && stuckAt(ref, easedW(ref, l.f))) { const y: any = plainItem(x, name); fewerReps(y, l.f); if (y.bk) y.gap = l.days; return y; } }   // laissé de côté depuis longtemps
  if (light && stuckAt(ref, easedW(ref, f))) { const y: any = { ...plainItem(x, name), sets: a.back?.minus || a.reset ? Math.max(1, x.sets - 1) : x.sets }; fewerReps(y, f); return y; }
  if (light) return { ...plainItem(x, name), w: easedW(ref, f), back: pre > x.w ? pre : x.w, sets: a.back?.minus || a.reset ? Math.max(1, x.sets - 1) : x.sets };
  if (a?.back && x.bw && x.reps > 0) { const y: any = { ...plainItem(x, name), sets: a.back.minus ? Math.max(1, x.sets - 1) : x.sets }; fewerReps(y, f); return y; }   // v0.10.280 : au poids du corps, ajouté ou choisi pendant une reprise : moins de reps aussi, comme au départ
  return a && !a.reset && backLess() ? { ...plainItem(x, name), sets: Math.max(1, x.sets - 1) } : plainItem(x, name);
}
function plainItem(x, name) {
  return { uni: uniOf(x), name, sets: x.sets, reps: x.reps, min: x.min ?? x.reps, max: x.max ?? x.reps, fails: x.fails || 0, w: x.w, inc: x.inc || 2.5, rest: x.rest, note: x.note, bw: !!x.bw, setsDone: 0, outcome: null, actual: null, added: true };
}
export function startFree(ok = false) {
  if (busySess() || mamaStop() || (!ok && bedAsk(() => startFree(true)))) return;
  S.active = { id: uid(), tplId: null, free: true, name: 'Séance libre', date: dk(), start: Date.now(), back: mamaReset() ? null : comeback(), ...(mamaReset() ? { reset: true } : {}), items: [] };
  UI.open = null; UI.lastOpen = null;
  save(); render(true, 'up'); keepAwake(true);
}

/** v0.10.232 · variante plus facile (−1) ou plus dure (+1) qui n'est pas déjà dans la séance ni dans son programme : sinon l'exercice y serait deux
    fois, et le second résultat écraserait le premier. */
export function freeVariant(it, d) {
  const a = S.active, taken = new Set([...(a?.items || []), ...(tplById(a?.tplId)?.exercises || [])].filter((x) => x !== it).map((x) => norm(x.name)));
  for (let n = variantOf(it.name, d), k = 0; n && k < 20; n = variantOf(n, d), k++) if (!taken.has(norm(n)) || (it.orig && norm(n) === norm(it.orig))) return n;
  return null;
}
/** Dernier résultat enregistré pour un exercice. */
export function lastResult(name, sessions = S.sessions) {
  for (let i = sessions.length - 1; i >= 0; i--) {
    const r = sessions[i].results.find((x) => norm(x.name) === norm(name) && x.outcome !== 'skip');
    if (r) return { ...r, date: sessions[i].date };
  }
  return null;
}
/** v0.10.285 · Lourd un jour, léger l'autre : la dernière fois du même genre (100 kg × 5 après 70 kg × 10 n'est ni « plus lourd que la dernière fois », ni une charge « réglée depuis »). Un seul réglage au programme : la dernière fois. */
export function lastFor(t, x, sessions = S.sessions) {
  const n = norm(x.name), twin = (o) => (o.exercises || []).filter((y) => norm(y.name) === n);
  if (!t || (twin(t).length < 2 && !S.templates.some((o) => (o.rotation !== false || o.id === t.id) && twin(o).some((y) => !sameRange(x, y))))) return lastResult(x.name, sessions);
  for (let i = sessions.length - 1; i >= 0; i--) {
    const s = sessions[i], L = sameUse(s, t, x) ? (s.results || []).filter((r) => norm(r.name) === n) : [], did = (r) => r.outcome !== 'skip', T2 = twin(t);
    // deux fois dans la séance : la sienne, même si l'autre a été passée ce jour-là
    const r = L.find((o) => did(o) && o.nx?.[0] === x.w && o.nx[1] === x.reps) || (L.length === T2.length ? L[T2.findIndex((y) => y.id === x.id)] : null) || L.find(did);
    if (r && did(r)) return { ...r, date: s.date };
  }
  return null;
}

/** Meilleure charge réussie (Fait ou Facile) pour un exercice. */
export function bestWeight(name, sessions = S.sessions) {
  let best = null;
  const nn = norm(name); for (const s of sessOf(name, sessions)) for (const r of s.results) if (norm(r.name) === nn && r.w && (r.outcome === 'done' || r.outcome === 'easy')) best = Math.max(best ?? 0, topW(r));
  return best;
}

export const roundTo = (v, inc) => round2(Math.round(v / inc) * inc);

/* ---------- Force max estimée (1RM) ----------
   Formule d'Epley : charge × (1 + reps / 30). 10 reps à 50 kg ≈ 66,7 kg sur 1 rep.
   Elle monte si la charge OU les reps montent : c'est la vraie mesure du progrès. */
export const repsOf = (r) => (r.outcome === 'fail' || r.outcome === 'easy' ? (r.actual ?? r.reps) : r.reps);
/** v0.10.234 : à 1 rep, la charge soulevée EST le max (la formule l'augmentait de 3 %). */
export const max1 = (w, reps) => (reps === 1 ? w : w * (1 + reps / 30));
export const e1rm = (r) => {
  if (timed(r?.name)) return null;
  if (!r || !r.outcome || r.outcome === 'skip') return null;
  // v0.10.171 : 0 rep (série ratée) n'est pas une force max
  if (r.log?.length) { const best = Math.max(...r.log.map((l) => (l.w > 0 && l.reps > 0 ? max1(l.w, l.reps) : 0))); return best ? round1(best) : null; }   // la meilleure série notée
  return r.w > 0 && repsOf(r) > 0 ? round1(max1(r.w, repsOf(r))) : null;
};
export function bestE1rm(name, sessions = S.sessions) {
  let best = null;
  const nn = norm(name); for (const s of sessOf(name, sessions)) for (const r of s.results) if (norm(r.name) === nn) { const v = e1rm(r); if (v) best = Math.max(best ?? 0, v); }
  return best;
}

/* ---------- Récupération des muscles ----------
   v0.9.70 : avec le volume modéré du programme, environ 36 h (petits muscles) à 48 h (gros muscles) : un full body
   tous les deux jours (le programme des débutants) retrouve des muscles prêts. Avant : 48 h et 72 h, ce qui affichait
   « encore en récupération » à presque chaque séance prévue.
   tired : moins de la moitié du temps · mid : en récupération · ready : prêt. */
export const BIG_REC = ['Pectoraux', 'Dos (tirage vertical)', 'Dos (tirage horizontal)', 'Quadriceps', 'Ischios', 'Fessiers'];
export const recHours = (g) => (BIG_REC.includes(g) || g === 'Cou' ? 48 : 36);   // v0.10.318 : le cou reste à deux jours d'écart
/** Moment de fin d'une séance (les anciennes n'ont que la date : on prend 18 h ce jour-là). */
export const sessionEnd = (s) => s.end || new Date(`${s.date}T18:00:00`).getTime();
export const ACT_LEGS = { run: ['Quadriceps', 'Ischios', 'Mollets'], rope: ['Mollets', 'Quadriceps'], foot: ['Quadriceps', 'Ischios', 'Mollets'],
  basket: ['Mollets', 'Quadriceps'], racket: ['Mollets', 'Quadriceps'], hike: ['Quadriceps', 'Mollets'], fight: ['Quadriceps', 'Mollets'] };
export function recovery(now = Date.now()) {
  const out = {};
  for (const s of S.sessions) {
    const t = sessionEnd(s);
    if (now - t > 4 * 86400e3 || t > now + 60e3) continue;   // v0.9.70 : une fin « dans le futur » (horloge d'un autre appareil) ne compte pas
    // on garde, pour chaque muscle, la séance qui le libère le plus tard
    const mark = (g, need) => { if (g && (!out[g] || out[g].t + out[g].need * 3600e3 < t + need * 3600e3)) out[g] = { t, need }; };
    for (const r of s.results) if (r.outcome !== 'skip') { const g = groupOf(r.name); mark(g, recHours(g)); }
    // course et corde : les jambes encaissent les chocs (24 h, 36 h avec du fractionné intense)
    if (s.cardio) for (const g of cardioGroups(s.cardio.track)) mark(g, s.cardio.vig ? 36 : 24);
  }
  // activités notées (v0.9.27) : les sports à impacts fatiguent les jambes, comme la course du programme
  for (const [d, list] of Object.entries<any>(S.activities || {})) {
    if (!Array.isArray(list)) continue;
    for (const a of list) {
      const legs = ACT_LEGS[a.sport]; if (!legs || (a.min || 0) < ACT_MIN) continue;
      const t = a.at || Date.parse(`${d}T18:00:00`);
      if (now - t > 4 * 86400e3 || t > now) continue;
      for (const g of legs) if (!out[g] || out[g].t + out[g].need * 3600e3 < t + (a.int === 'hard' ? 36 : 24) * 3600e3) out[g] = { t, need: a.int === 'hard' ? 36 : 24 };
    }
  }
  for (const o of Object.values<any>(out)) {
    const h = (now - o.t) / 3600e3, need = o.need, pct = Math.min(1, h / need);
    Object.assign(o, { h, need, left: Math.max(0, Math.ceil(need - h)), state: pct < 0.5 ? 'tired' : pct < 1 ? 'mid' : 'ready' });
  }
  return out;
}
export const recState = (rec, g) => rec[g]?.state || 'ready';
/** Muscles d'une séance pas encore récupérés. */
export function tplFatigue(t, rec = recovery()) {
  const groups = isCardio(t) ? cardioGroups(t.cardio.track) : [...new Set<any>(t.exercises.map((x) => groupOf(x.name)).filter(Boolean))];
  const busy = groups.filter((g) => recState(rec, g) !== 'ready');
  const tired = busy.filter((g) => recState(rec, g) === 'tired');
  return { groups, busy, tired, score: busy.length + tired.length };
}
export const shortGroup = (g) => g.replace(/ \(.*\)/, '').replace('Arrière d\'épaule', 'Arr. d\'épaule');
/** « Pectoraux, Dos » : noms courts, sans doublon (les deux dos ne font qu'un). */
export const groupsTxt = (gs) => [...new Set<any>(gs.map(shortGroup))].map((g) => tr(g)).join(', ');
export const leftTxt = (h) => (h >= 24 ? `~${Math.round(h / 24)} ${tr('j')}` : `~${h} h`);
/** Silhouettes face et dos : chaque zone prend l'état de récupération du muscle qui la couvre (le plus fatigué l'emporte). */
export function bodyMap(rec, view, label) {
  const rank = { ready: 0, mid: 1, tired: 2 }, colors = {};
  for (const [g, m] of Object.entries<any>(MUSCLES)) for (const z of m[view] || []) {
    const st = recState(rec, g);
    if (!colors[z] || rank[st] > rank[colors[z]]) colors[z] = st;
  }
  for (const z of Object.keys(colors)) colors[z] = `var(--rec-${colors[z]})`;
  return `<figure class="body-map">${bodySvg(view, colors)}<figcaption>${label}</figcaption></figure>`;
}
export function recoveryCard() {
  const rec = recovery();
  // un seul « Dos » (tirage vertical et horizontal), avec le temps de récupération le plus long
  const merged = {};
  for (const [g, o] of Object.entries<any>(rec)) {
    if (o.state === 'ready') continue;
    const k = shortGroup(g);
    if (!merged[k] || merged[k][1].left < o.left) merged[k] = [g, o];
  }
  const busy = Object.entries<any>(merged).map(([k, v]) => [k, v[1], v[0]]).sort((a, b) => b[1].left - a[1].left);
  return `<div class="card recovery">
    <div class="row between" style="margin-bottom:6px"><h2>${tr('Récupération')}</h2><span class="pill ${busy.length ? 'orange' : 'green'}">${busy.length ? tr('{n} en récup', { n: busy.length }) : tr('tout est prêt')}</span></div>
    <div class="body-maps">${bodyMap(rec, 'f', tr('Face'))}${bodyMap(rec, 'b', tr('Dos'))}</div>
    <div class="legend center"><span><i class="lg-ready"></i>${tr('prêt')}</span><span><i class="lg-mid"></i>${tr('en récupération')}</span><span><i class="lg-tired"></i>${tr('fatigué')}</span></div>
    ${busy.length ? [...busy.reduce((M, x) => { const t = leftTxt(x[1].left); M.set(t, [...(M.get(t) || []), x]); return M; }, new Map<string, any[]>())].map(([t, L]) => `<div class="list-item rc-line"><span class="mrow">${L.slice(0, 4).map((x) => muscleBadge(x[2], 26)).join('')}</span><span class="grow">${L.map((x, i) => esc(i ? tr(x[0]).toLowerCase() : tr(x[0]))).join(', ')}</span><span class="small muted">${tr(L.length > 1 ? 'prêts dans {x}' : 'prêt dans {x}', { x: t })}</span></div>`).join('')
      : `<p class="small muted center" style="margin-top:8px">${tr('Tous tes muscles ont récupéré : tu peux tout travailler.')}</p>`}
  </div>`;
}

/**
 * Prochaine prescription : double progression.
 * Réussi : +1 rep jusqu'au haut de la fourchette, puis +1 palier de charge et retour au bas de la fourchette.
 * Facile : on saute directement au nombre de reps réussi (et on monte la charge si on dépasse le haut).
 * Raté : on retente ; au 2e échec d'affilée, on allège d'environ 10 % pour repartir.
 * Séance douce (it.soft) : rien ne bouge, c'est une séance d'entretien.
 * Jour difficile noté (it.gentle : symptômes, énergie basse) : un échec ne compte pas pour l'allègement.
 */
/** Charge estimée pour le bas de la fourchette avec 2 reps de marge (Epley ; au-delà de 30 reps la formule ne vaut plus rien). */
const estLoad = (it, lo) => roundTo((it.w * (1 + Math.min(30, Math.max(1, it.actual)) / 30)) / (1 + (lo + 2) / 30), it.inc || 1);
const downTo = (w, inc) => round2(Math.floor(w / inc + 1e-6) * inc);
/** Haltères réglés dans l'app, crans d'une machine (v0.10.238) : la charge qui existe juste en dessous (sinon au-dessus) ; autres matériels : inchangé. */
export const snapLoad = (it, w) => { const n = nearLoad(it.name, w); return n ? n.lo || (upOk(it.name, w, n.hi) ? n.hi : w) : w; };
/** Remontée : la paire du dessous si elle est plus lourde que celle du jour, sinon celle du dessus. */
export const snapUp = (it, w) => { const n = nearLoad(it.name, w); return !n ? w : n.lo && n.lo > it.w ? n.lo : n.hi || w; };
/** Charge suivante qui existe vraiment ; null : il n'a pas plus lourd. */
export function upLoad(it, k = 1) {
  const w = round2(it.w + k * (it.inc || 2.5)), n = nearLoad(it.name, w);
  // v0.10.251 : à 2 kg avec des bouteilles, sa seule paire de 6 kg n'est pas la charge suivante (elle triplait) : ce sont les reps qui montent
  const at = catalogOf(it.name)?.equip === 'd' ? nearLoad(it.name, it.w) : null;
  if (at) return upOk(it.name, it.w, at.hi) ? at.hi : null;   // charge qui n'existe pas chez lui : la paire juste au-dessus, si elle est proche
  return !n ? w : n.over ? null : n.hi && n.hi > it.w ? n.hi : null;
}
/** Sa paire la plus légère : la charge calculée en dessous n'existe pas chez lui. */
const noLighter = (it, w) => catalogOf(it.name)?.equip === 'd' && !nearLoad(it.name, it.w) && !!nearLoad(it.name, w);
/** v0.10.232 · charge du dessous qui existe (environ 10 % de moins, un palier au moins), jamais sous la barre vide ; null : déjà au plus léger. */
export function downLoad(it) {
  const inc = it.inc || 1, w = Math.max(inc, barW(barOf(it.name)), snapLoad(it, Math.min(round2(it.w - inc), roundTo(it.w * 0.9, inc))));
  return w < it.w && !noLighter(it, w) ? w : null;
}
/** v0.10.315 · Ce que le coach décide pour monter. Tout le reste (alléger, retenter, protéger, reprendre, suivre un cycle lancé) est le même pour tous. */
const RISES = ['weight', 'reps', 'range', 'max', 'limit'];   // « calib » (la toute 1re fois recale la charge proposée) : la mise en route, pour tous
/** La suite d'un exercice : LE passage obligé (fin de séance, série ratée, séance corrigée). Avec Forme+, le coach. Sans : rien ne monte tout seul, une réussite garde ce qui vient d'être FAIT
    (la charge montée soi-même en séance, les reps en plus). La remontée vers les charges d'avant une coupure (x.pre) se calcule ensuite, dans finishSession : elle reste pour tous. */
export function nextPrescription(it) { const p = coachNext(it), d = it.day || S.active?.date; return plusOn(d) || periodAt(d) || RISES.includes(it.coach) ? p : ownNext(it, p); }   // coach : ce qu'il avait prévu pour une séance corrigée (sa hausse ne se perd pas le jour où l'on passe en gratuit) ; d : le jour de la séance (finie après minuit le dernier jour de l'essai, ou corrigée plus tard, le coach la compte encore) ; un cycle commencé avec Forme+ va à son terme, exercices d'isolation compris
/** v0.10.318 · Le cou : « trop facile » y compte comme réussi. Une rep ou un palier de plus, jamais un saut. */
const slow = (it) => (it.outcome === 'easy' && neckEx(it.name) ? { ...it, outcome: 'done', actual: null } : it);
export function ownNext(it, p) {
  it = slow(it);
  if ((it.outcome !== 'done' && it.outcome !== 'easy') || !RISES.includes(p.kind)) return p;
  const lo = it.min ?? it.reps, hi = Math.max(it.max ?? it.reps, it.reps), log = it.log || [];
  // une partie des séries montée soi-même et tenue dans la fourchette : cette charge-là, en bas de la fourchette (10, 10 puis 8 à la charge du dessus : la montée n'est pas perdue)
  const rise = ['weight', 'reps', 'range'].includes(p.kind);   // le rang compte les progrès de la même façon pour tous (rank.ts)
  const ups = (it.w > 0 || (it.bw && it.w != null)) && !it.hold && !it.pre && !it.back ? log.filter((l) => (l.w ?? 0) > it.w) : [];   // lest en plus, ou moins d'assistance, aussi
  if (ups.length && ups.every((l) => l.reps >= lo)) return { w: Math.min(...ups.map((l) => l.w ?? 0)), reps: lo, fails: 0, kind: 'own', rise };
  const did = it.outcome !== 'easy' ? it.reps : log.length && it.tech !== 'topset' ? Math.min(...log.map((l) => (l.l != null ? Math.min(l.l, l.r) : l.reps))) : it.actual ?? it.reps;
  // rien de plus lourd à prendre (pompes, gainage, une seule paire) : 20 pompes faites sur 12 demandées en redemandent 20, dans les mêmes limites que le coach
  const top = timed(it.name) ? holdMax(it.name) : it.bw || !it.w ? 30 : 25;
  if (did > hi && hi < top && !it.hold && !(it.w < 0) && (it.bw || !it.w || timed(it.name) || upLoad(it) == null)) { const max = Math.min(top, did); return { w: it.w, reps: max, min: Math.max(lo, max - (hi - lo)), max, fails: 0, kind: 'own', rise }; }
  return { w: it.w, reps: Math.min(hi, Math.max(it.reps, did)), fails: 0, kind: 'own', rise };
}
export function coachNext(it) {
  const neck = neckEx(it.name); it = slow(it);
  const p: any = { w: it.w, reps: it.reps, fails: it.fails || 0, kind: 'same' };
  const lo = it.min ?? it.reps, hi = it.max ?? it.reps;
  if (it.dlw && it.outcome !== 'skip') { p.w = it.base ?? it.w; if (it.br) p.reps = it.br; else if (it.hs != null) p.reps = it.hs; p.kind = 'rest'; return p; }   // semaine de décharge : on reprend la charge d'avant
  if (it.hs != null && it.hold && it.outcome !== 'skip') { p.reps = it.hs; p.fails = 0; p.kind = 'hold'; return p; }   // v0.10.246 : enceinte, un exercice tenu ne s'allonge pas (mama.ts)
  if (it.bk && !it.hold && !it.part && (it.outcome === 'done' || it.outcome === 'easy')) { p.reps = it.bk; p.fails = 0; p.kind = 'back'; return p; }   // reprise au poids du corps réussie : on retrouve ses reps d'avant
  if (it.pz && it.outcome !== 'skip') { p.w = it.pw ?? it.base; if (it.hold && p.w > it.base) p.w = it.base; p.reps = it.br; p.fails = 0; p.kind = 'period'; return p; }   // cycle : la charge du programme suit la force
  // v0.10.173 : séance douce : la charge du programme reste celle d'avant, même si elle a été changée pendant la séance
  if (it.soft && it.outcome !== 'skip') { p.w = it.base ?? it.w; p.reps = it.bk ?? it.reps; p.kind = 'soft'; return p; }
  if (it.prog === 'manual' && it.outcome !== 'skip') { p.reps = it.bk ?? it.reps; p.kind = 'manual'; return p; }   // progression manuelle : l'app ne change rien
  if (it.gentle && it.outcome === 'fail') { p.kind = 'gentle'; return p; }
  // v0.9.41 · reps en réserve notées : « à la limite » (0 à la dernière) on consolide ; 3 ou plus partout, on avance plus vite
  const rirs = (it.log || []).map((l) => l.rir).filter((v) => v != null), lastRir = [...(it.log || [])].reverse().find((l) => l.rir != null)?.rir;
  // v0.9.58 : une seule séance de consolidation (it.limit : la précédente l'était déjà), et seulement avant une montée de charge
  if (it.outcome === 'done' && rirs.length && lastRir === 0 && it.prog !== 'linear' && !it.limit && it.w && it.reps + 1 > hi) { p.fails = 0; p.kind = 'limit'; p.limit = true; return p; }
  // v0.9.90 · 1re fois avec une charge suggérée : « trop facile » ou raté, on recale tout de suite la charge sur la force
  // estimée de la série faite (Epley), visée en bas de fourchette avec 2 reps en réserve, au lieu d'avancer palier par palier
  // v0.10.228 : au poids du corps aussi, un objectif de départ trop haut est recalé tout de suite sur ce qui a été fait
  if (it.first && it.bw && !it.w && it.outcome === 'fail' && it.actual > 0) { p.reps = Math.max(1, Math.min(it.actual, it.reps - 1)); p.fails = 0; p.kind = 'calib'; return p; }
  if ((it.firstW || it.first) && it.w > 0 && !it.bw && !timed(it.name) && it.prog !== 'manual' && (it.outcome === 'easy' || it.outcome === 'fail') && it.actual != null) {
    const inc = it.inc || 1, est = estLoad(it, lo);
    const w = Math.max(inc, barW(barOf(it.name)), snapLoad(it, Math.min(est, downTo(it.w * 1.5, inc))));   // au plus moitié plus lourd d'un coup
    const done = it.outcome === 'fail' ? (it.log || []).filter((l) => l.w != null && Math.abs(l.w - w) < 0.01).map((l) => l.reps) : [];   // v0.10.251 : 8 et 8 réussies à 17,5 kg : on redemande 8, pas 6
    if (it.outcome === 'easy' ? w > it.w + inc && !it.hold : w < it.w) { p.w = w; p.reps = done.length ? Math.min(hi, Math.max(lo, Math.min(...done))) : lo; p.fails = 0; p.kind = 'calib'; return p; }
  }
  // v0.10.228 · très loin au-dessus de la fourchette : la charge est recalée elle aussi (25 % de plus au maximum, 15 % s'il faut ménager), au lieu de monter palier par palier pendant des mois
  if (it.outcome === 'easy' && it.actual >= hi + 5 && it.w > 0 && !it.bw && !it.hold && !timed(it.name) && it.prog !== 'linear' && !it.pre && !it.back) {
    const w = snapLoad(it, Math.min(estLoad(it, lo), downTo(it.w * (capacityOf(profileOf()).gentle ? 1.15 : 1.25), it.inc || 1)));
    if (w > round2(it.w + (it.inc || 1))) { p.w = w; p.reps = lo; p.fails = 0; p.kind = 'weight'; return p; }
  }
  // v0.10.245 : une charge plus lourde déjà réussie pendant la séance devient celle de la prochaine fois, en bas de fourchette
  const ups = it.outcome === 'easy' && it.w > 0 && !it.bw && !it.hold && !it.pre && !it.back && it.prog !== 'linear' ? (it.log || []).filter((l) => l.w > it.w) : [];
  if (ups.length && ups.every((l) => l.reps >= it.reps)) { p.w = Math.min(...ups.map((l) => l.w)); p.reps = lo; p.fails = 0; p.kind = 'weight'; return p; }
  const roomy = !neck && it.outcome === 'done' && rirs.length > 0 && rirs.length >= Math.min(2, it.log.length) && Math.min(...rirs) >= 3;
  // linéaire : +1 palier à chaque réussite (+2 s'il restait de la marge partout)
  if (it.prog === 'linear' && !neck && it.w && (it.outcome === 'done' || it.outcome === 'easy')) { p.fails = 0; if (it.hold) { p.kind = 'hold'; return p; } p.w = it.w > 0 && !it.bw ? upLoad(it, roomy ? 2 : 1) : round2(it.w + (roomy ? 2 : 1) * (it.inc || 2.5)); if (p.w == null) { p.w = it.w; p.kind = 'max'; p.top = true; return p; } p.kind = 'weight'; if (it.w < 0 && p.w > 0) { p.w = 0; p.harder = variantOf(it.name, 1) || null; } if (roomy) p.why = 'rir'; return p; }
  // v0.10.251 · zone ménagée : ni charge ni répétition en plus tant qu'elle fait mal (les reps des pompes montaient quand même)
  if (it.cz?.length && (it.outcome === 'done' || it.outcome === 'easy')) { p.reps = it.bk ?? it.reps; p.fails = 0; p.kind = 'hold'; return p; }
  if (it.outcome === 'done' || it.outcome === 'easy') {
    p.fails = 0;
    if (roomy) p.why = 'rir';
    // v0.10.245 : « trop facile » à 12 reps demande 13, pas 12 encore (sauf série au max, déjà à la limite)
    const got = it.outcome === 'easy' ? (it.tech === 'amrap' ? Math.max(it.reps + 1, it.actual ?? it.reps) : Math.max(it.reps, it.actual ?? it.reps) + 1) : it.reps + (roomy ? 2 : 1);
    if (got > hi && it.w && it.hold) { p.reps = hi; p.kind = 'hold'; }   // grossesse : la charge ne monte plus
    else if (got > hi && it.w < 0 && round2(it.w + (it.inc || 5)) >= 0) { p.w = 0; p.reps = lo; p.kind = 'weight'; p.harder = variantOf(it.name, 1) || null; }   // plus d'assistance : place aux vraies tractions
    else if (got > hi && it.w > 0 && !it.bw) {
      const next = upLoad(it), jump = next ? next / it.w - 1 : 0, extra = timed(it.name) || jump <= 0.15 ? 0 : Math.min(8, Math.ceil((jump - 0.15) * 25));
      if (next == null) {   // v0.10.228 : plus lourd que ses haltères : la fourchette monte (25 reps au plus), et la variante plus dure est proposée
        if (hi >= 25) { p.reps = hi; p.kind = 'max'; p.top = true; p.far = !!nearLoad(it.name, it.w); } else { p.min = Math.min(25 - (hi - lo), lo + 2); p.max = Math.min(25, hi + 2); p.reps = Math.min(p.max, Math.max(p.min, got)); p.kind = 'range'; }
        p.harder = variantOf(it.name, 1) || null;
      }
      // v0.10.228 : gros palier (4 → 6 kg) : encore quelques reps à cette charge avant de monter, sinon c'est l'échec assuré puis le retour en arrière
      else if (got <= hi + extra) { p.reps = got; p.kind = 'reps'; p.toward = next; }
      else { p.w = next; p.reps = lo; p.kind = 'weight'; }
    }
    else if (got > hi && it.w) { p.w = round2(it.w + (it.inc || 2.5)); p.reps = lo; p.kind = 'weight'; }
    else if (got > hi && it.bw) {
      // poids du corps : la fourchette monte (secondes : +5 s, jusqu'à 120 s ; reps : +2, jusqu'à 30, puis la variante plus dure est proposée)
      const secs = /secondes/i.test(it.name || ''), cap = secs ? holdMax(it.name) : 30, step = secs ? 5 : 2;
      if (hi >= cap) { p.reps = hi; p.kind = 'max'; p.harder = variantOf(it.name, 1) || null; }
      else { p.min = Math.min(cap - (hi - lo), lo + step); p.max = Math.min(cap, hi + step); p.reps = Math.min(p.max, Math.max(p.min, got)); p.kind = 'range'; }
    }
    else if (got > hi) { p.reps = hi; p.kind = 'max'; }  // sans charge : on reste au max, à toi de monter la poulie
    else { p.reps = got; p.kind = 'reps'; }
  } else if (it.outcome === 'fail') {
    p.fails += 1;
    const did = it.actual ?? 0;
    // v0.10.228 : deux échecs, mais dans la fourchette : la charge est bonne, c'est l'objectif de reps qui redescend
    if (p.fails >= 2 && it.w > 0 && !it.bw && !timed(it.name) && did >= lo && it.reps > lo) { p.reps = Math.max(lo, did - 1); p.fails = 0; p.kind = 'deload'; }
    else if (p.fails >= 2 && it.w) {
      // au moins un palier de moins, jamais sous la barre vide ; assistance (charge négative) : on en remet un peu
      // v0.10.167 : au poids du corps, le dernier palier de lest peut être retiré (avant : il restait, et la variante plus facile était proposée)
      const floor = it.bw ? 0 : Math.max(it.inc || 1, barW(barOf(it.name)));
      p.w = it.w > 0 ? Math.max(floor, it.bw ? Math.min(round2(it.w - (it.inc || 1)), roundTo(it.w * 0.9, it.inc || 1)) : snapLoad(it, Math.min(round2(it.w - (it.inc || 1)), roundTo(it.w * 0.9, it.inc || 1)))) : round2(it.w - Math.max(it.inc || 2.5, roundTo(-it.w * 0.1, it.inc || 2.5)));
      if (p.w >= it.w || (it.w > 0 && !it.bw && noLighter(it, p.w))) { p.w = it.w; p.reps = Math.max(1, Math.min(it.reps, lo - 2)); p.easier = variantOf(it.name, -1) || null; }   // déjà au plus léger : moins de reps cette fois (v0.9.70 : la fourchette, elle, ne baisse plus pour de bon)
      else {
        p.reps = lo;
        // gros palier vers le bas : d'abord le bas de la fourchette à la même charge ; sinon on repart du haut de la fourchette à la charge du dessous
        if (it.w > 0 && !it.bw && !timed(it.name) && 1 - p.w / it.w > 0.15) { if (it.reps > lo) p.w = it.w; else p.reps = hi; }
      }
      p.fails = 0; p.kind = 'deload';
    }
    // v0.9.89 · au poids du corps : au 2e échec, moins de reps cette fois et la variante plus facile proposée
    // v0.10.228 : dans la fourchette, on repart juste sous ce qui a été fait (12 pompes sur 13 ne redescend plus à 7)
    else if (p.fails >= 2) { const ok = did >= lo; p.reps = ok ? Math.max(lo, timed(it.name) ? Math.round(did * 0.95) : did - 1) : Math.max(1, Math.min(it.actual ?? lo, lo) - 1); if (!ok) p.easier = variantOf(it.name, -1) || null; p.fails = 0; p.kind = 'deload'; }
    else p.kind = 'retry';
  }
  return p;
}

/**
 * v0.9.46 · durée retenue : le temps écoulé, sauf séance oubliée ouverte (plus de 3 h et plus du double de l'estimation) :
 * on garde alors l'estimation (séries faites × (repos + 45 s)), pour ne pas afficher « 1 200 min » aux amis.
 */
export function sessionDuration(a, now = Date.now()) {
  const el = Math.round((now - a.start) / 1000);
  const est = a.items.reduce((t, it) => t + (it.outcome === 'skip' ? 0 : it.setsDone || (it.outcome ? it.sets : 0)) * ((it.rest || 90) + 45), 0);
  // v0.10.309 : heure du téléphone reculée pendant la séance : la durée était négative, gardée telle quelle dans l'historique
  return el < 0 || el > Math.max(3 * 3600, 2 * est) ? Math.max(60, est) : el;
}

/** v0.9.69 · assez fait pour compter comme une séance (série, défis, badges, fil) : 2 exercices, ou 6 séries. */
export function sessionEnough(a) {
  const done = a.items.filter((it) => it.outcome && it.outcome !== 'skip');
  const sets = done.reduce((t, it) => t + (it.setsDone || it.sets || 0), 0) + a.items.reduce((t, it) => t + (partOf(it) ? it.setsDone : 0), 0);   // v0.10.232 : séries d'un exercice pas fini comprises
  return done.length >= Math.min(2, a.items.length) || sets >= 6;
}
/** light : séance trop courte pour compter ; les charges des exercices faits progressent quand même, rien d'autre. */
/** v0.9.71 · 1re fois : on part de la charge suggérée si aucune n'a été choisie. */
export function takeSuggested(it) {
  if (it && it.w == null && !it.bw) { const s = sugFor(it); if (s != null) { it.w = s; it.firstW = true; } }
}
const sameRange = (x, y) => (x.min ?? x.reps) === (y.min ?? y.reps) && (x.max ?? x.reps) === (y.max ?? y.reps);
/** v0.10.232 · cet exercice du programme suit-il le résultat de la séance ? Celui de la séance faite, et ceux d'une même fourchette de reps.
    Le même mouvement réglé autrement (lourd 3-5, léger 12-15) garde ses propres charges : avant, « léger » passait à 102,5 kg.
    v0.10.278 : hors rotation aussi (mon 5 × 5 à 100 kg, gardé à côté du programme, devenait « 60 kg × 10 ») ; voir asleep. */
export const sameSlot = (a, it, t, x) => norm(x.name) === norm(it.name) && (t.id === a.tplId ? inPlace(it, t, x) : sameRange(x, it));
/** v0.10.285 · Deux fois le même mouvement dans la séance (5 × 5, puis 3 × 10) : chacun suit sa place au programme (it.slot, l'identifiant de l'exercice) ;
    une séance ouverte avant cette version n'en a pas : la fourchette décide. Avant, le second écrasait le premier (70 kg × 10 à la place de 100 × 5). */
function inPlace(it, t, x) {
  const L = t.exercises.filter((y) => norm(y.name) === norm(it.name)); if (L.length < 2) return true;
  const id = it.slot ?? it.id; if (id != null && L.some((y) => y.id === id)) return x.id === id;
  return !L.some((y) => sameRange(y, it)) || sameRange(x, it);
}
/** Exercice d'une séance hors rotation que l'on n'y fait plus depuis 4 semaines (ancien programme, ou exercice passé à chaque fois) : il suit la force du moment, dans SA fourchette, pour être prêt si on le reprend.
    Mis à la main il y a moins de 4 semaines et jamais fait là : sa charge vient d'être choisie, on n'y touche pas. */
export function asleep(t, x, k) {
  if (t.rotation !== false) return false;
  const from = addDays(k, -28), n = norm(x.name), L = S.sessions.filter((s) => s.tplId === t.id), D = L.filter((s) => s.results?.some((r) => norm(r.name) === n && r.outcome && r.outcome !== 'skip')), late = (l) => l.length > 0 && !l.some((s) => s.date > from);
  if (D.length) return late(D);
  const at = bornAt(x.id), old = at != null && dk(new Date(at)) <= from;
  return old || (!(at != null && t.own === true) && (L.length ? late(L) : t.own !== true));
}
/** Même force estimée au nombre de reps de x (comme « Refaire mon programme », plan.ts). */
export function asStrong(x, w, reps) {
  const r = Math.min(x.max ?? x.reps, Math.max(x.min ?? x.reps, reps)), inc = x.inc || 2.5, e = (n) => 1 + Math.min(12, n) / 30;
  return { reps: r, w: r === reps ? w : snapLoad(x, Math.max(inc, Math.min(w, barW(barOf(x.name))), roundTo((w * e(reps)) / e(r), inc))) };
}
/** v0.10.285 · Charge trouvée la première fois, dans la fourchette d'une AUTRE séance : même force estimée, arrondie vers le bas (100 kg × 3 donnait « 100 × 12 »).
    Au-delà de 12 reps la formule flatte : elles comptent toutes dans ce qui est demandé, 12 au plus dans ce qui a été fait. null : rien d'assez léger (une seule paire, barre vide), la charge reste à trouver. */
export function firstAs(x, w, reps) {
  const r = Math.min(x.max ?? x.reps, Math.max(x.min ?? x.reps, reps)), inc = x.inc || 2.5, e = (n) => 1 + Math.min(12, n) / 30;
  if (r === reps) return { reps: r, w };
  const v = (w * e(reps)) / (r > reps ? 1 + r / 30 : e(r));
  const n = snapLoad(x, Math.max(inc, Math.min(w, barW(barOf(x.name))), downTo(v, inc)));
  return n > v + 0.01 ? null : { reps: r, w: n };
}
/** Ramène x (exercice endormi) à la force du moment : p = ce que l'app prévoit après cet exercice, sans dépasser ce qui vient d'être FAIT (raté, ou rattrapage qui
    remonte d'un coup). Sur un échec, enceinte ou en zone ménagée (stay), il ne monte jamais. Rend vrai si sa charge suit maintenant ce qui a été fait (rien de plus à alléger). */
export function asNow(x, it, p, preNext = undefined, stay = false) {
  // lest, assistance, secondes : la formule ne vaut rien ; seulement jamais plus dur pour autant de reps
  if (it.bw || x.bw || timed(x.name)) { if (x.w != null && (p.w != null || x.bw) && x.reps >= p.reps && x.w > (p.w ?? 0)) Object.assign(x, { w: p.w ?? 0, fails: 0, pre: undefined }); return; }
  if (!(p.w > 0)) return;
  const e = (o) => o.w * (1 + Math.min(12, o.reps) / 30), bad = it.outcome === 'fail', did = bad ? it.actual ?? (it.min ?? it.reps) - 1 : it.outcome === 'easy' ? Math.max(it.reps, it.actual ?? 0) : it.reps; let o = asStrong(x, p.w, p.reps);
  // jour allégé ou cycle : la charge du jour est plus légère exprès, c'est celle du programme qui dit la force
  if (it.w > 0 && !['rest', 'soft', 'gentle', bad ? '' : 'period'].includes(p.kind)) { const g = asStrong(x, it.w, Math.max(1, did)); if (e(g) < e(o)) o = g; }
  if (p.kind === 'own') o.w = Math.min(o.w, Math.max(it.w, p.w, x.w || 0));   // sans Forme+ : jamais plus lourd que ce qui a été fait, même ramené à moins de reps
  if (bad || stay) { if (x.w > 0 ? e(o) > e(x) : o.w > p.w) { if (x.w > 0) return true; o.w = p.w; } }
  const top = preNext || ((it.back || it.pre) && p.w > it.w ? p.w : 0), pre = top ? asStrong(x, top, p.reps).w : 0;   // rattrapage en cours : x remontera de son côté
  Object.assign(x, o, { fails: 0, limit: undefined, pre: pre > o.w ? pre : undefined });
  return true;
}
export function finishSession(light = false) {
  const a = S.active, nms = new Set(a.items.map((it) => norm(it.name))), still = new Set(S.templates.flatMap((t) => (t.exercises || []).filter((x) => nms.has(norm(x.name)) && asleep(t, x, a.date))));
  const lvBefore = levelState().t, lvBest = levelBest(), streakBefore = streak().n;
  const badgesBefore = earnedBadges();
  const changes = [], records = [], strength = [];
  const gentle = cycleGentle(a.date);   // jour difficile noté : un échec ne fait pas baisser la charge (js/cycle.ts)
  const hold = mamaHold(a.date);        // grossesse : plus de charge en plus (js/mama.ts)
  // v0.10.173 : une séance douce, courte ou trop courte ne « consomme » pas la reprise à 70 % après l'accouchement
  if (a.reset && !a.soft && !a.short && !light) postOf().reset = true;
  // v0.10.189 : une séance trop courte (light) ne consomme pas non plus une séance allégée après maladie
  const kept = !a.back && !a.reset ? cutOf(a.date) : null;   // v0.10.318 : de retour, charges gardées
  if (!light) { const n = awayDays(a.date); if (n) periodShift(n, a.date); }
  if ((a.recov || a.back) && S.care?.after > 0 && !light) S.care.after = S.care.after - 1;   // retour de maladie : une séance allégée de moins ; v0.9.89 : une reprise après coupure la remplace (pas d'allègement en double)
  settleItems(a); partItems(a);
  // v0.10.285 · ce que chaque exercice fait avancer au programme, relevé avant tout changement (mode avancé : pas ce que tu règles toi-même dans une autre séance) ;
  // les exercices endormis déjà ramenés à la force du jour ; les mouvements laissés de côté depuis des semaines et refaits aujourd'hui (longGap)
  const slots = new Map<any, Set<any>>(a.items.map((it) => [it, new Set(S.templates.flatMap((t) => (t.exercises || []).filter((x) => sameSlot(a, it, t, x) && !(S.settings.advanced && x.prog === 'manual' && t.id !== a.tplId))))])), slept = new Set<any>(), holes = new Map<string, any>();
  // deux fois le même exercice dans la même fourchette (5 × 5 à 100, puis 5 × 5 à 80) : dans une autre séance, x suit celui dont la charge est la plus proche, pas le dernier fait
  // (celui qu'on a retiré de la séance du jour compte aussi : la série lourde d'ailleurs ne suit pas l'allégée à sa place)
  const far = (w, x) => Math.abs((w ?? 0) - (x.pre ?? x.w ?? 0)), load = (it) => it.back ?? it.pre ?? it.base ?? it.w0 ?? it.w, gone = (tplById(a.tplId)?.exercises || []).filter((y) => !a.items.some((o) => o.slot === y.id));
  for (const [it, X] of slots) for (const x of [...X]) if (x.id !== it.slot || x.id == null) {
    const others = [...a.items.filter((o) => o !== it && slots.get(o).has(x)).map(load), ...(it.slot != null ? gone.filter((y) => norm(y.name) === norm(it.name) && sameRange(y, it)).map((y) => y.pre ?? y.w) : [])];
    if (others.some((w) => far(w, x) < far(load(it), x))) X.delete(x);
  }
  if (!a.deload && !a.recov && !a.reset && !a.back && !periodAt(a.date)) for (const it of a.items) { const g = it.outcome && it.outcome !== 'skip' && it.w > 0 && !it.bw ? longGap(it.name, a.date) : null; if (g) holes.set(norm(it.name), g); }
  const mine: any[] = [];   // sans Forme+ : ce que le coach aurait monté (plusui.ts › coachOwn)
  const results = a.items.filter((it) => it.outcome).map((it, i) => {
    // v0.9.47 : hors mode avancé, la progression choisie (linéaire, manuelle) est ignorée mais gardée
    const first = !it.pz && !a.deload && !a.recov && !a.back && !a.reset && !S.sessions.some((x) => x.results?.some((r) => norm(r.name) === norm(it.name) && r.outcome && r.outcome !== 'skip'));   // v0.9.90 : 1re fois de cet exercice
    const cz = it.cz?.length ? it.cz : careLoad(it.name).hit;   // un exercice ajouté ou remplacé en séance aussi
    const frozen = hold || cz.length > 0;   // v0.10.228 : zone ménagée : la charge ne monte pas tant que la douleur est là
    // v0.10.232 : revenu d'un remplacement ou ajouté en séance, l'exercice suit quand même la progression choisie dans le programme
    const nm = (x) => norm(x.name) === norm(it.name), here = tplById(a.tplId)?.exercises?.find((x) => slots.get(it).has(x)), prog = here ? here.prog : it.prog ?? S.templates.flatMap((t) => t.exercises || []).find(nm)?.prog;   // dans la séance : son réglage fait foi, même vide
    // 1re fois faite en une seule série (séance raccourcie) : « trop facile » recale quand même la charge, ce ne sera plus la 1re fois ensuite
    if (it.part && it.cut && it.outcome === 'easy' && (first || it.firstW)) it.part = false;
    const q = { ...it, cz, first, prog: S.settings.advanced ? prog : undefined, soft: !!a.soft, dlw: !!a.deload || !!a.recov, gentle, hold: frozen, ...(it.pz ? { pw: periodNext(it) } : {}) };
    const p = it.part ? { w: it.w, reps: it.reps, fails: it.fails || 0, kind: 'part' } as any : nextPrescription(q);
    // v0.10.318 · charges gardées au retour d'une pause, et réussies : la hausse qui attendait (it.kp) est toujours au programme, on la garde, avec ou sans Forme+. Pas si la personne a baissé sa charge elle-même ; le coach qui consolide (« à la limite ») la redonne à la séance d'après
    let wait: any = null;
    if (it.kp) {
      const X = [...slots.get(it)!], x: any = X.find((y) => y.id != null && y.id === it.slot) || X.sort((y, z) => far(it.w, y) - far(it.w, z))[0] || S.library?.[norm(it.name)], up = (x?.w || 0) > (p.w || 0) + 0.01;
      if (a.back && !it.bw && it.w > 0 && x?.w > it.w) it.back = x.w;   // malade ou zone notée en séance, et déjà plus léger que l'allègement : la charge d'avant se retrouve comme pour les autres
      if (x && it.outcome === 'fail' && !it.part && p.kind !== 'manual') wait = [x.w ?? null, x.reps];   // raté : elle n'attend plus au programme, mais « raté » par erreur se corrige (js/histedit.ts › reNext)
      if (x && (['soft', 'rest'].includes(p.kind) || (p.kind === 'manual' && (it.w ?? null) === (it.w0 ?? null)))) Object.assign(p, { w: x.w, reps: x.reps });   // séance douce ou légère, progression manuelle : le programme ne change pas, reps comprises
      else if (!frozen && (it.outcome === 'done' || it.outcome === 'easy') && (p.kind === 'own' || RISES.includes(p.kind)) && p.kind !== 'limit' && (it.w || 0) > (it.w0 || 0) - 0.01 && (up || (it.bw && x && Math.abs((x.w || 0) - (p.w || 0)) < 0.01 && x.reps > p.reps))) { Object.assign(p, { w: x.w, reps: x.reps, kind: up ? 'weight' : 'reps' }); for (const k of ['min', 'max', 'rise', 'limit', 'toward', 'harder', 'top', 'far', 'why']) delete p[k]; }
      if (x && q.prog === 'linear' && !it.bw && p.reps > x.reps) p.reps = x.reps;   // linéaire : les reps faites « facile » avant la pause, redemandées ce jour-là, ne deviennent pas son objectif
    }
    // reprise : si la charge allégée passe, on remonte d'un coup vers celle d'avant (+15 points, sans la dépasser)
    // v0.10.199 : grossesse ou repos post-partum (hold) : la charge reste celle du jour, pas de retour d'un coup à la charge d'avant
    // v0.9.58 : la charge d'avant reste celle du programme ; v0.10.228 : sauf après une coupure (elle ne sera plus détectée) : la charge du jour reste, le rattrapage suit
    const eased = !!a.back || !!it.gap || (!!a.reset && !a.soft && !a.short);
    if (it.back && !hold && ['soft', 'manual', 'gentle', 'hold', 'limit', 'same'].includes(p.kind)) p.w = eased && p.kind !== 'manual' ? it.w : it.back;
    // v0.9.97 · rattrapage : après une coupure ou un accouchement, la force revient plus vite qu'elle ne s'est construite.
    // 1re séance réussie : +15 points vers la charge d'avant ; ensuite, chaque séance réussie remonte de 10 % de la
    // charge d'avant (15 % si c'était facile), sans la dépasser. Un échec arrête le rattrapage : progression normale.
    const pre = it.back || it.pre, f0 = a.back ? a.back.f : a.reset ? 0.7 : 0;
    let preNext;
    // v0.10.167 : un exercice qui ne connaissait pas le rattrapage (remis après un remplacement, ajouté en séance) ne l'efface pas du programme
    // v0.10.108 : semaine de décharge, retour de maladie, séance douce : la charge ne monte pas (comme l'annoncent ces
    // séances) ; le rattrapage reprend à la séance normale suivante
    const calm = !!(a.deload || a.recov || a.soft) && !a.back;
    // v0.10.199 : pendant la grossesse (hold), le rattrapage ne fait pas monter la charge ; il reprendra plus tard
    if (it.part) { /* le programme garde tout */ }
    else if (pre && (calm || frozen) && it.outcome !== 'skip') preNext = pre;
    else if (pre && it.outcome !== 'skip' && it.outcome !== 'fail' && (it.outcome === 'done' || it.outcome === 'easy')) {
      const up = Math.min(pre, snapUp(it, it.back && f0 ? roundTo(it.w + pre * 0.15, it.inc || 1) : roundTo(it.w + pre * (it.outcome === 'easy' ? 0.15 : 0.1), it.inc || 1)));
      if (up > p.w) Object.assign(p, { w: up, reps: it.br ?? it.reps, kind: 'weight' });   // la charge remonte : les reps restent celles d'aujourd'hui
      if (p.w < pre - 0.01) preNext = pre;
    }
    else if (it.back && eased && it.outcome !== 'skip' && it.outcome !== 'fail' && p.w < pre - 0.01) preNext = pre;
    if (eased && a.soft && it.outcome !== 'skip' && !it.part) { p.w = Math.min(p.w ?? it.w, it.w); preNext = pre || undefined; }
    if (p.kind === 'own' && p.rise && !pre && !calm && !frozen && !it.gap) mine.push({ it, p, c: coachNext(q), X: [...slots.get(it)!], i });
    let record = false;
    const was = bestE1rm(it.name), now = e1rm(it);
    // v0.10.189 : au poids du corps lesté, la force estimée ne compterait que le lest (« Tractions 3,2 → 6,3 kg ») : pas de carte
    if (!it.bw && was && now && now > was + 0.05) strength.push({ name: it.name, from: was, to: now });
    if (it.outcome !== 'skip') {
      // v0.10.232 : le même exercice réglé autrement dans une autre séance (lourd 3-5, léger 12-15) garde ses propres charges
      if (it.part) { for (const t of S.templates) for (const x of t.exercises) if (norm(x.name) === norm(it.name) && x.w == null && !x.bw && it.w != null) { const got = it.outcome === 'easy' ? Math.max(it.reps, it.actual ?? 0) : it.reps; if (slots.get(it).has(x)) { x.w = it.w; if (t.id !== a.tplId && !timed(x.name) && x.reps > got) x.reps = Math.max(x.min ?? x.reps, got); } else if (!timed(x.name) && it.w > 0) Object.assign(x, firstAs(x, it.w, got)); else if (x.reps <= got) x.w = it.w; } }   // 1re fois : la charge trouvée reste ; dans une autre séance, ramenée à SA fourchette
      else for (const t of S.templates) for (const x of t.exercises) if (slots.get(it).has(x)) { x.w = p.w; x.reps = p.reps; x.fails = p.fails; x.limit = p.limit || undefined; if (pre != null || !x.pre) x.pre = preNext; if (p.max) { x.min = p.min; x.max = p.max; } }
        else if (norm(x.name) === norm(it.name) && !slept.has(x) && (still.has(x) || (t.rotation === false && x.w == null)) && !(S.settings.advanced && x.prog === 'manual') && !S.templates.some((o) => o.rotation && o.exercises.some((y) => sameSlot({}, x, o, y))) && asNow(x, it, p, preNext, frozen)) slept.add(x);
        // jamais fait dans cette autre séance et raté ici (70 kg × 6 sur 10) : sa charge de départ ne dépasse pas ce qui vient d'être fait (70 kg × 10 y était encore proposé)
        else if (norm(x.name) === norm(it.name) && x.w == null && !x.bw && it.outcome === 'fail' && it.actual > 0 && it.w > 0 && !timed(x.name)) { const n = firstAs(x, it.w, it.actual), s = n && suggestWeight(x.name, undefined, undefined, x.reps); if (s > n?.w) Object.assign(x, n); }
      // exercices hors programme (remplacements) : on garde leur progression pour la prochaine fois
      S.library = S.library || {};
      if (!it.part) S.library[norm(it.name)] = { w: p.w, reps: p.reps, min: p.min ?? it.min, max: p.max ?? it.max, inc: it.inc, fails: p.fails, bw: !!it.bw, ...(preNext ? { pre: preNext } : {}) };
      let txt2 = '';
      // v0.10.189 : exercices tenus « (secondes) » : la progression se lit en secondes, pas en reps
      const txt = {
        // v0.10.51 : traduit (ces lignes ne vivent que dans l'écran de fin, rien n'est enregistré)
        weight: it.bw && it.w < 0 ? tr('moins d\'assistance : {a} → {b}', { a: loadTxt(it.w, true), b: loadTxt(p.w, true) || tr('poids du corps') }) : it.bw ? tr('lest : {a} → {b} · {r} reps', { a: loadTxt(it.w, true), b: loadTxt(p.w, true), r: p.reps }) : `${kg(it.w)} → ${kg(p.w)} ${U()} · ${p.reps} ${timed(it.name) ? 's' : 'reps'}`,
        reps: /secondes/i.test(it.name) ? `${it.reps} → ${p.reps} s` : `${it.reps} → ${p.reps} reps${p.toward ? ` · ${tr('quelques-unes de plus avant {w}', { w: `${kg(p.toward)} ${U()}` })}` : ''}`,
        max: p.far ? tr('ta paire est encore trop lourde : garde {n} reps', { n: p.reps }) : p.top ? tr('c\'est ta plus lourde paire : garde {n} reps', { n: p.reps }) : tr(neckEx(it.name) ? 'inchangé' : 'haut de fourchette : monte la charge'),
        range: /secondes/i.test(it.name) ? tr('fourchette relevée : {a}-{b} s', { a: p.min, b: p.max }) : tr('fourchette relevée : {a}-{b} reps', { a: p.min, b: p.max }),
        calib: !it.w || it.bw ? tr('1re fois : objectif recalé, {a} → {b}', { a: it.reps, b: p.reps }) : tr('1re fois : charge recalée sur ta série, {a} → {b} · {r} reps', { a: kg(it.w), b: `${kg(p.w)} ${U()}`, r: p.reps }),
        deload: !it.w || p.w === it.w ? tr(timed(it.name) ? 'moins longtemps : {a} s → {b} s' : 'moins de reps : {a} → {b}', { a: it.reps, b: p.reps }) + (p.easier ? ` · ${tr('essaie {x}', { x: tr(p.easier) })}` : '') : it.w < 0 ? tr('plus d\'assistance : {a} → {b}', { a: loadTxt(it.w, true), b: loadTxt(p.w, true) }) : tr('on allège : {a} → {b}', { a: kg(it.w), b: `${kg(p.w)} ${U()}` }),
        retry: tr('on retente {x}', { x: it.w ? `${kg(it.w)} ${U()}`  : `${it.reps} ${timed(it.name) ? 's' : 'reps'}` }),
        soft: tr('séance douce : inchangé'),
        rest: tr(a.recov ? 'séance allégée : ton programme ne change pas' : it.w > 0 ? 'semaine légère : charge d\'avant gardée' : 'semaine légère : ton programme ne change pas'),
        back: tr('reprise réussie : {n} {u} la prochaine fois', { n: p.reps, u: timed(it.name) ? 's' : 'reps' }),
        manual: tr('progression manuelle : à toi de régler'),
        limit: tr('à la limite : on consolide avant de monter'),
        gentle: tr('jour difficile : on retente, sans alléger'),
        hold: hold ? tr(pregInfo() ? 'charge gardée (grossesse)' : 'charge gardée jusqu\'au feu vert') : tr(it.w > 0 ? 'charge gardée (zone ménagée)' : 'même objectif (zone ménagée)'),
        period: p.w > it.base ? tr('cycle : charge habituelle {a} → {b}', { a: kg(it.base), b: `${kg(p.w)} ${U()}` }) : tr('cycle : charge habituelle gardée'),
        same: tr('inchangé'),
        own: tr(p.w === it.w && p.reps === (it.outcome === 'easy' ? it.actual ?? it.reps : it.reps) ? 'comme aujourd\'hui : {x}' : '{x}', { x: `${p.w ? `${loadTxt(p.w, !!it.bw)} · ` : ''}${p.reps} ${timed(it.name) ? 's' : 'reps'}` }),   // v0.10.315 : sans Forme+, rien ne monte tout seul
        part: tr(a.back || a.reset || holes.has(norm(it.name)) ? (pl(it.sets) ? '{a} séries sur {b}' : '{a} série sur {b}') : pl(it.sets) ? '{a} séries sur {b} · programme inchangé' : '{a} série sur {b} · programme inchangé', { a: it.sets, b: it.planned }),
      }[p.kind];
      if (p.harder && it.w > 0 && !it.bw && (p.kind === 'range' || p.kind === 'max')) txt2 = ` · ${tr('essaie {x}', { x: tr(p.harder) })}`;
      changes.push({ name: it.name, txt: p.why === 'rir' ? `${txt} · ${tr('il te restait de la marge')}` : `${txt}${txt2}`, up: p.kind === 'weight' || p.kind === 'reps' || p.kind === 'range' || (p.kind === 'period' && p.w > it.base), nx: ['weight', 'reps', 'range', 'deload', 'retry', 'own'].includes(p.kind) });   // nx : se lit « La prochaine fois, … »
      const prev = bestWeight(it.name);
      if ((it.outcome === 'done' || it.outcome === 'easy') && it.w && prev != null && topW(it) > prev + 0.01) { record = true; records.push({ name: it.name, w: topW(it), prev }); }
    }
    return { name: it.name, sets: it.sets, reps: it.reps, w: it.w, outcome: it.outcome, actual: it.actual, next: p.kind, ...(p.kind === 'own' && p.rise ? { rise: 1 } : {}), ...(pre && p.kind === 'weight' && p.w <= pre + 0.01 ? { re: 1 } : {}), record, ...(it.log?.length && it.outcome !== 'skip' ? { log: it.log } : {}), ...(it.pz ? { pz: it.pz, prir: it.prir } : {}), ...(it.planned > it.sets ? { of: it.planned } : {}), ...(it.outcome !== 'skip' && !it.part ? { nx: [p.w ?? null, p.reps] } : {}), ...(a.back && it.outcome === 'fail' && it.back > it.w ? { was: it.back } : {}), ...(it.kp && it.outcome !== 'skip' && it.outcome !== 'fail' && !it.part ? { kp: 1 } : {}), ...(wait ? { wait } : {}), ...(it.outcome !== 'skip' && holes.has(norm(it.name)) ? { gap: holes.get(norm(it.name)).days } : {}) };   // nx (v0.10.235) : ce que l'app a prévu pour la suite, pour en dire la raison (js/live.ts)
  });
  if (!light) {
    const done = a.items.filter((x) => x.outcome && x.outcome !== 'skip' && !x.part), ok = (name, t, x) => slept.has(x) || done.some((it) => (t ? slots.get(it).has(x) : norm(it.name) === norm(name)));
    if (a.back || (a.reset && !a.soft && !a.short)) easeOthers(a.back ? a.back.f : 0.7, ok);
    // v0.10.285 · repris aujourd'hui après des semaines de côté : dans les autres séances (lourd 3-5, léger 8-12) il repart allégé lui aussi, puis remonte ; avant, 92,5 kg × 5 plein pot trois jours après
    for (const [n, g] of holes) easeOthers(g.f, (name, t, x) => norm(name) !== n || ok(name, t, x));
  }
  // v0.10.279 : un exercice ajouté en route et fait : le garder dans le programme ? Pas ailleurs, ni un jour adapté (zone ménagée, grossesse)
  const T0 = a.free || a.at || mamaHold() || careZones().length ? null : tplById(a.tplId), added = !T0 || T0.cardio ? [] : a.items.filter((x) => x.add && x.outcome && x.outcome !== 'skip' && !T0.exercises.some((e) => norm(e.name) === norm(x.name))).map((x) => ({ name: x.name, more: Math.max(0, x.sets - (x.want ?? x.cut ?? x.planned ?? x.sets)) }));   // more : « + Série » faites ; une semaine légère ou une reprise (une série de moins) n'entre pas dans le programme
  if (light) {
    S.active = null; stopTimer(); keepAwake(false); UI.tab = 'home'; save();
    toast(tr('Charges enregistrées. Trop court pour compter comme une séance.'));
    render(true, 'zoom');
    return;
  }
  S.sessions.push({ id: a.id, tplId: a.tplId, name: a.name, date: a.date, end: Math.min(Date.now(), a.start + sessionDuration(a) * 1000), duration: sessionDuration(a), results, ...(a.soft ? { soft: true } : {}), ...(a.short ? { short: true } : {}), ...(a.fast ? { fast: true } : {}), ...(a.at ? { away: true } : {}), ...(a.back ? { back: a.back.days } : kept ? { kept: kept.days } : {}), ...(a.deload || a.recov ? { deload: true } : {}) });   // v0.10.140 : plus de « recov » (retour de maladie) dans l'historique synchronisé ; même effet que deload
  S.active = null;
  stopTimer();
  keepAwake(false);
  save();
  const promo = levelKeep(); save();   // niveau de force sur 3 mois (js/level.ts)
  const lvAfter = levelState().t, lvAgain = lvAfter <= lvBest;
  // v0.10.199 : pas de passage de niveau automatique (charges et reps recalculées plus lourd) pendant la grossesse ou le repos post-partum
  const stage = mamaHold() || !plusOn(a.date) ? null : levelUpApply(); if (stage) save();   // v0.9.58 : débutant → intermédiaire → confirmé (js/plan.ts)
  const badges = earnedBadges().filter((id) => !badgesBefore.includes(id));
  UI.sumAll = false;
  UI.summary = { id: a.id, hide: [...[...(a.mamaSw || []), ...(a.care || [])].map((x) => x?.to), ...((a as any).hid || [])].filter(Boolean), free: !!a.free, added, tpl: a.tplId, name: a.name, date: a.date, changes, records, strength, badges, results, rests: restChanges(a), duration: sessionDuration(a), next: cdName(nextTemplate()), lvBefore, lvAfter, lvAgain };
  coachOwn(a, mine, UI.summary);
  hidPut(a.id, UI.summary.hide); save();   // v0.10.313 : refaite plus tard, elle ne le dit pas non plus ; v0.10.314 : même vide, « rien à taire » se retient (sinon, dans le doute, refaite elle ne dirait que sa durée)
  onlineAfterSession(S.sessions[S.sessions.length - 1]);   // amis, défis en ligne (js/friends.ts)
  if (promo) onlineLevel();
  if ((!promo || levelEarly()) && records.length) { buzz([60, 60, 60, 60, 120]); beep(880, 0.12); setTimeout(() => beep(1175, 0.12), 130); setTimeout(() => beep(1568, 0.3), 260); }
  else if (!promo) { buzz([40, 50, 80]); beep(784, 0.1, 0.18); setTimeout(() => beep(1047, 0.22, 0.18), 120); }
  render(true, 'zoom');
  hideToast();   // v0.10.235 : « validé · Annuler » du dernier exercice ne sert plus à rien ici
  // Fêtes après le récap : promotion, puis palier de série
  setTimeout(() => { if (promo && !levelEarly()) celebrateLevel(lvBefore, lvAfter, lvAgain); if (stage) celebrateStage(stage); checkGoals(); streakAfter(streakBefore); checkChallenges(); }, 650);
}

/* ---------- Récap de fin de séance : la récompense ----------
   Confettis, chiffres qui défilent (durée, séries, tonnage, points), records et gains de force mis en avant. */
export const LIFT_FUN: any[][] = [[12000, 'd\'un bus', 'bus'], [5000, 'd\'un éléphant', 'éléphants'], [1200, 'd\'une voiture', 'voitures'], [400, 'd\'un piano à queue', 'pianos à queue'], [180, 'd\'une moto', 'motos']];
/** « soit le poids de 3 voitures » : le tonnage de la séance rendu parlant. */
export function liftFun(vol) {
  const o = LIFT_FUN.find(([w]) => vol >= w);
  if (!o) return '';
  const n = Math.floor(vol / o[0]);
  return n > 1 ? tr('soit le poids de {n} {x}', { n, x: tr(o[2]) }) : tr('soit le poids {x}', { x: tr(o[1]) });
}
export function confettiHTML(colors, n = 28) {
  return [...Array(n)].map(() => {
    const x = Math.round(Math.random() * 100), dl = (Math.random() * 0.6).toFixed(2), du = (1.8 + Math.random() * 1.4).toFixed(2), r = Math.round(Math.random() * 720 - 360);
    return `<i style="--x:${x}%;--dl:${dl}s;--du:${du}s;--r:${r}deg;--c:${colors[Math.floor(Math.random() * colors.length)]}"></i>`;
  }).join('');
}
/** Exercices ajoutés en route qui ne sont pas (ou plus) dans la séance du programme. */
export const addedNew = (s) => { const t = tplById(s?.tpl); return t ? (s.added || []).filter((x) => !t.exercises.some((e) => norm(e.name) === norm(x.name))) : []; };
export function summaryView() {
  const s = UI.summary;
  if (s.kind === 'cardio') { const first = !s.shown; s.shown = true; return cardioSummaryView(s, first); }
  const res = (s.results || []).filter((r) => r.outcome && r.outcome !== 'skip');
  const sets = res.reduce((n, r) => n + (r.sets || 0), 0);
  const vol = sessionVolume({ results: res });
  const me = summarySession(), vs = me ? versus(me)?.rows || [] : [], dirs = (d) => vs.filter((r) => r.dir === d).length;
  const strong = dirs(-1) > dirs(1) ? [] : s.strength || [];   // v0.10.309 : un exercice en hausse et deux ratés, ce n'est pas « Mieux que la dernière fois ! »
  const before = me ? [...S.sessions].filter((x) => x.id !== me.id && x.date <= me.date).map((x) => x.date).sort().pop() : null, far = ((me as any)?.back || (me as any)?.kept) && before ? daysBetween(before, me.date) : 0;   // v0.10.276 : retour après deux semaines ou plus ; back : l'app l'a traitée comme une reprise (qui vient tous les 14 jours n'est pas parti)
  const mama = mamaQuiet(), say = tr(mama ? 'Séance faite. Tu restes active, c\'est l\'essentiel.' : far >= 14 ? 'Te revoilà. C\'était la plus dure à faire.' : s.records?.length ? 'Nouveau record ! Ça paie.' : strong.length ? 'Mieux que la dernière fois !' : res.length ? 'Bien joué !' : 'C\'est noté. À la prochaine !');
  const first = !s.shown; s.shown = true;   // confettis et défilement : seulement à l'arrivée
  const cnt = (v) => (first ? `data-from="0"` : '');
  const tile = (val, unit, label, cls = '', i = 0) => `<div class="stat ${cls} ${val >= 1e4 ? 'long' : ''}" style="--d:${i * 90}ms"><b><span ${cnt(val)} ${val >= 1000 ? `data-fmt="sp" data-to="${val}"` : ''}>${val >= 1000 ? nf(val) : val}</span><small>${unit}</small></b><span>${label}</span></div>`;
  return `${first ? `<div class="sum-confetti" aria-hidden="true">${confettiHTML(['#5b9bff', '#2f5bea', '#ffd60a', '#34c759', '#ff9500', '#ffffff'], 36)}</div>` : ''}
    <div class="card hero sum-hero" style="text-align:center">
      <div class="sum-glow"></div>
      <div class="sum-say">${lumi(!mama && (s.records?.length || strong.length) ? 'cheer' : 'happy', 54, 'bob')}<div class="sum-bubble">${say}</div></div>
      ${glassSlot('sum', 'sum-obj', 'data-spin="9"')}
      <div class="hero-title" role="heading" aria-level="1" style="margin-top:10px">${tr('{x} terminé', { x: esc(tr(s.name)) })}</div>
      <div class="sub">${(() => { const D = dayPlan(), d = D?.next && daysBetween(dk(), D.next) <= 6 ? dayName(D.next) : ''; return d && s.next ? tr('Prochaine séance : {x}, {d}', { x: esc(tr(s.next)), d }) : tr('Prochaine séance : {x}', { x: esc(s.next ? tr(s.next) : '–') }); })()}</div>
    </div>
    <div class="card sum-stats">
      <div class="stats three">
        ${tile(Math.max(1, Math.round(s.duration / 60)), 'min', tr('durée'), '', 0)}
        ${tile(sets, '', tr('séries'), '', 1)}
        ${vol ? tile(Math.round(U() === 'lb' ? fromKg(vol) : vol), U(), tr('soulevés'), 'good', 2) : tile(res.length, '', tr(pl(res.length) ? 'exercices' : 'exercice'), 'good', 2)}
      </div>
      ${vol ? `<p class="small muted center sum-fun">${liftFun(vol)}</p>` : ''}
    </div>
    ${mama || !(s.lvAfter > s.lvBefore || levelEarly()) ? '' : levelGainHTML(s)}
    ${badgesWonHTML(s)}
    ${S.sessions.length === 1 && res.length ? `<p class="soft-note sum-note">${ic('heart')}<span>${tr('Demain ou après-demain, tes muscles peuvent être raides. C\'est normal, et ça passe en quelques jours.')}</span></p>` : ''}
    ${coachEnd(s)}
    ${sumExHTML(s, me?.id === s.id ? me : null, mama)}
    ${sumSocial()}
    ${sumActs(res.length ? routineFor(res.map((x) => x.name), 'after')?.id : '')}
    ${restsHTML(s)}
    ${addedNew(s).length ? `<div class="card soft row nowrap sx-keep">${ic('plus')}<span class="grow"><b>${tr('Garder dans {x} ?', { x: esc(tr(tplById(s.tpl).name)) })}</b><br><span class="small muted">${esc(addedNew(s).map((x) => tr(x.name)).join(', '))} · ${tr('ajouté aujourd\'hui')}</span></span><button class="tinted" data-action="added-keep">${tr('Garder')}</button></div>` : ''}
    ${s.free && !s.kept && res.length ? `<div class="card soft row nowrap sx-keep">${ic('plus')}<span class="grow"><b>${tr('Garder cette séance ?')}</b><br><span class="small muted">${tr('Elle rejoint ton programme, avec ces exercices et ces séries.')}</span></span><button class="tinted" data-action="free-keep">${tr('Garder')}</button></div>` : ''}
    ${backupEnd() ? backupCard() : ''}
    <div class="sum-actions"><button class="tinted with-ic" data-action="session-share" data-id="${summarySession()?.id || ''}">${ic('share')}${tr('Partager')}</button>
      <button class="primary big grow" data-action="summary-close">${tr('Terminer')}</button></div>`;
}


/** v0.10.281 · Photo, étirements, note : trois pastilles sur une ligne (trois cartes avant, les mêmes à chaque séance). Une photo choisie, une note écrite : en entier, juste dessous. */
export function sumActs(stretch = '') {
  const s = UI.summary, me = summarySession(), mine = me?.id === s.id ? me : null, L = [sumPhotoChip(), stretch ? `<button class="chip" data-action="mob-open" data-id="${stretch}">${ic('waves')}${tr('Étirements')}</button>` : '', mine && !mine.note ? `<button class="chip" data-action="note-open" data-id="${esc(mine.id)}">${ic('chat')}${tr('Note')}</button>` : ''].filter(Boolean);
  return `${L.length ? `<div class="sum-acts n${L.length}">${L.join('')}</div>` : ''}${sumPhotoHTML()}${mine?.note ? noteRow(mine) : ''}`;
}
/** Badges débloqués pendant la séance. */
export function badgesWonHTML(s) {
  return `${s.badges?.length ? `<div class="card badge-won">${s.badges.map((id, i) => { const b = BADGES.find((x) => x.id === id); return b ? `<div class="badge-won-row stagger" style="--d:${250 + i * 150}ms"><span class="badge on"><span class="badge-ic">${ic(b.ic)}</span></span><span class="grow"><span class="sub">${tr('Badge débloqué')}</span><b>${esc(tr(b.name))}</b><br><span class="small muted">${esc(tr(b.desc))}</span></span></div>` : ''; }).join('')}</div>` : ''}`;
}

/* ---------- Série (streak) ----------
   En semaines, comme les séries à deux et celle du club : une semaine compte quand tes séances prévues sont
   faites. La semaine joker et les pauses la gardent (js/rank.ts › weekLog). La semaine en cours compte dès
   qu'elle est complète. */
export const STREAK_STEPS = [2, 4, 8, 12, 26, 52];
// v0.10.145 · filet : un exercice aux séries toutes faites mais pas encore validé (« Valider la séance » touché juste après) compte
// v0.10.189 : appelé aussi avant les gardes de « Valider la séance » (sinon « Séance très courte » s'ouvrait à tort)
export function settleItems(a) {
  for (const it of a?.items || []) if (!it.outcome && it.sets > 0 && it.setsDone >= it.sets && it.log?.length) { while (it.log.length < it.sets) it.log.push({ reps: it.reps, w: setWeight(it, it.log.length), ...(it.uni ? { l: it.reps, r: it.reps } : {}) }); const r = logOutcome(it); it.outcome = r.o; it.actual = r.o === 'done' ? null : r.actual; if (r.w != null) it.w = r.w; }
}
/** v0.10.232 · exercice commencé mais pas fini (« Passer » après 2 séries, ou « Valider la séance » avant la fin) : les séries faites sont
    gardées telles quelles. Séries réussies : le programme ne bouge pas (finishSession), ce n'est ni une réussite ni un échec. */
export const partOf = (it) => (!it.outcome || it.outcome === 'skip') && it.setsDone > 0 && it.setsDone < it.sets && it.log?.length > 0;
export function partItems(a) {
  for (const it of a?.items || []) {
    if (partOf(it)) {
      it.log.length = Math.min(it.log.length, it.setsDone); it.planned = it.want ?? it.cut ?? it.sets; it.sets = it.setsDone = it.log.length;
      const r = logOutcome(it); it.outcome = r.o; it.actual = r.o === 'done' ? null : r.actual; if (r.w != null) it.w = r.w;
      it.part = r.o !== 'fail' && it.sets < it.planned;   // v0.10.279 : « + Série » jamais faite, tout le prévu est fait : ce n'est pas un exercice arrêté en route
      // une série ratée dans le lot : c'est un échec, la progression le sait (sinon la charge se figeait à force de s'arrêter après un raté)
    // v0.10.239 : séance raccourcie. Au moins 2 séries et la moitié du prévu, toutes réussies : la progression continue (sinon, à force de raccourcir, plus rien ne monte) ; moins que ça : le programme ne bouge pas
    } else if (it.cut > it.sets && it.setsDone >= it.sets && (it.outcome === 'done' || it.outcome === 'easy')) { it.part = !(it.sets >= 2 && it.sets * 2 >= it.cut); it.planned = it.cut; }
    else if (it.outcome && it.outcome !== 'skip' && it.setsDone > 0 && it.setsDone < it.sets) {
      it.sets = Math.max(it.setsDone, it.log?.length || 0);   // « + Série » sur un exercice validé, jamais faite : pas comptée
      const n = it.want ?? it.cut; if (n > it.sets && (it.outcome === 'done' || it.outcome === 'easy')) { it.part = !(it.sets >= 2 && it.sets * 2 >= n); it.planned = n; }   // v0.10.279 : validé après une série sur trois, il ne monte pas pour autant
    }
  }
}
/** Un premier geste d'entraînement a été fait (un exercice passé n'en est pas un). */
export const begun = (a) => a.items.some((x) => x.setsDone || (x.outcome && x.outcome !== 'skip') || x.warmDone);
/** v0.10.279 · Séance d'un autre jour restée ouverte : son chrono (« 21:10:10 ») ne dit plus rien. Pas à minuit passé en plein entraînement. */
export const stale = (a) => a.date < dk() && begun(a) && Date.now() - a.start > 3 * 3600e3;
/** v0.10.232 · rien de fait et séance ouverte un autre jour (« Démarrer » hier pour regarder) : elle compte pour aujourd'hui, comme le cardio. */
export function startNow(a) {
  if (!a || a.kind === 'cardio' || a.date >= dk() || begun(a)) return;
  a.date = dk(); a.start = Date.now();
}
export function streak(today = dk()) {
  const log = weekLog(today), last = log[log.length - 1];
  const todayOn = last?.status === 'full' && last.ws === weekStart(today);
  const curRun = last ? (last.status === 'current' ? (log[log.length - 2]?.run || 0) : last.run) : 0;
  const best = log.reduce((m, w) => Math.max(m, w.run), 0);
  return { n: curRun, todayOn, best, week: last && last.ws === weekStart(today) ? last.n : 0, goal: perWeekOf() };
}
export function streakAfter(before) {
  const s = streak();
  if (s.n > before && STREAK_STEPS.includes(s.n)) celebrateStreak(s.n);
}

/* ---------- Écran de fête (promotion, palier de série) ---------- */
export const CELEB = [];
export function celebrate(c) { if (c.share) postMoment(c.share); CELEB.push(c); if (CELEB.length === 1) showCeleb(); }   // moments publiés si choisi (js/feedlife.ts)
export function showCeleb() {
  const c = CELEB[0];
  if (!c) return;
  const el = document.createElement('div');
  el.id = 'celebrate'; el.className = 'celebrate';
  el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'cel-title');   // v0.9.72
  el.style.setProperty('--rk', c.color);
  const conf = confettiHTML(c.confetti);
  el.innerHTML = `<div class="cel-rays"></div><div class="cel-confetti">${conf}</div>
    <div class="cel-body">
      <div class="cel-art">${c.art}</div>
      <div class="cel-eyebrow">${c.eyebrow}</div>
      <div class="cel-title" id="cel-title">${c.title}</div>
      <div class="cel-sub">${c.sub}</div>
      <button class="primary block big" data-action="celeb-close">${tr('Continuer')}</button>
      ${c.share ? `<button class="plain block with-ic cel-share" data-action="celeb-share">${ic('share')}${tr('Partager')}</button>` : ''}
    </div>`;
  document.body.appendChild(el);
  globalThis.dispatchEvent?.(new Event('forme:sheet'));   // v0.10.222 : garde du bouton Retour, la fête s'ouvre souvent sans appui
  setModal(true, '#celebrate'); el.querySelector<HTMLElement>('[data-action="celeb-close"]')?.focus?.({ preventScroll: true });
  buzz([70, 60, 70, 60, 220]);
  [659, 784, 1047, 1568].forEach((f, i) => setTimeout(() => beep(f, i === 3 ? 0.45 : 0.12, 0.22), 250 + i * 130));
}
export function closeCeleb() {
  const el = $('#celebrate');
  if (!el || el.classList.contains('closing') === true) return;   // v0.10.222 : Retour deux fois de suite n'en saute pas une
  el.classList.add('closing');
  setTimeout(() => { el.remove(); CELEB.shift(); if (CELEB.length) showCeleb(); else if ($('#sheet')?.hidden !== false) ($('#flow')?.isConnected === true ? setModal(true, '#flow') : setModal(false)); globalThis.dispatchEvent?.(new Event('forme:sheet')); }, 320);
}
/** Nouveau niveau de force : l'emblème change, comme l'ancienne promotion de rang. */
export function celebrateLevel(from, to, again = false) {
  const t = Math.max(0, to), next = LV_NAMES[t + 1];
  celebrate({
    color: RANK_TIERS[t].c[1], confetti: [RANK_TIERS[t].c[0], RANK_TIERS[t].c[1], '#ffffff', '#ffd60a'],
    art: from >= 0 ? `<div class="cel-swap"><div class="em-out">${emblem(from, 170)}</div><div class="em-in">${emblem(t, 190)}</div></div>` : `<div class="em-in solo">${emblem(t, 190)}</div>`,
    eyebrow: tr(again ? 'Niveau retrouvé' : from >= 0 ? 'Nouveau niveau' : 'Ton niveau de force'), share: levelForFriends() != null ? { kind: 'rank', lv: t } : null,
    title: tr(LV_NAMES[t]),
    sub: `${from >= 0 ? `${tr(LV_NAMES[from])} → ${tr(LV_NAMES[t])}<br>` : `${tr('Calculé sur tes meilleures séries.')}<br>`}${next ? tr('Prochain : {x}', { x: tr(next) }) : tr('Tu es tout en haut.')}`,
  });
}
/** Hors séance (pesée) : le niveau peut monter ; on le garde et on fête. */
export function levelAfter() {
  const before = S.settings.lvl?.t ?? -1, best = levelBest();
  if (levelKeep()) { save(); const t = levelState().t; celebrateLevel(before, t, t <= best); }
}
/** Passage au niveau d'entraînement suivant (v0.9.58). */
export function celebrateStage(st) {
  const to = LEVELS[st.to]?.name || st.to;
  celebrate({
    color: '#30d158', confetti: ['#30d158', '#64d2ff', '#ffffff', '#ffd60a'],
    art: `<div class="cel-flame">${ic('trophy')}</div>`,
    eyebrow: tr('Nouveau palier'), title: tr(to),
    sub: `${tr(st.to === 'adv' ? '2 ans de régularité et une vraie force :' : '6 mois de régularité et des progrès nets :')} ${st.rebuilt ? tr('ton programme passe au niveau {x}, tes charges sont gardées.', { x: tr(to).toLowerCase() }) : tr('plus de séries dans ton programme, tes exercices sont gardés.')}<br>${tr('Pour choisir ton niveau toi-même : Profil › Refaire mon programme.')}`,
  });
}
export function celebrateStreak(n) {
  celebrate({
    color: '#ff9500', confetti: ['#ff9500', '#ffcc00', '#ff3b30', '#ffffff'],
    art: `<div class="cel-flame">${ic('flame')}</div>`,
    eyebrow: tr('Série de semaines'), share: { kind: 'streak', n },
    title: tr('{n} semaines d\'affilée', { n }),
    sub: tr(n >= 12 ? 'Une vraie habitude est née. Continue comme ça.' : 'Toutes tes séances prévues, semaine après semaine. Continue !'),
  });
}
