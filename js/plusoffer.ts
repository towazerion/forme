import { $, S, U, UI, addDays, catalogOf, daysBetween, dk, esc, fmtDate, fromKey, glue, groupOf, kg, muscleBadge, nextTemplate, norm, timed, topW, neckEx } from './core.ts';
import { sickOn } from './care.ts';
import { RECIPES } from './content.ts';
import { CIRC_FREE, circuitList } from './circuits.ts';
import { demoSlot, demoThumb, fillDemos } from './demo.ts';
import { lumi } from './home.ts';
import { nf, tr } from './i18n.ts';
import { lastLine, moreTxt, ownTxt, riseTxt } from './live.ts';
import { mamaAlert, mamaMode } from './mama.ts';
import { SM_MIN, smAuto, smBuild, smRest, smZones } from './made.ts';
import { fragile, wmPeek } from './menu.ts';
import { isMinor, profileOf } from './plan.ts';
import { skinWire, skinsHTML } from './theme.ts';
import { PLUS, PLUS_FREE, PLUS_PRICE, PLUS_VS, TRIAL_DAYS, ageAsk, coachDemo, coachDid, coachReady, eur, freeTry, leftTxt, plusHealth, plusList, plusTxt, plusYearly, rangeOf, trialLeft, type Nudge, type PlusKey, type Ready } from './plus.ts';
import { PROGS, progFree, progOk } from './proglib.ts';
import { PHOTOS, curvePts, exHistory, freeCut } from './progress.ts';
import { REC_FREE, forme, recOk } from './recipes.ts';
import { monthDeep, reviewMonth } from './review.ts';
import { coachNext, confettiHTML, dayItems, e1rm, lastFor, loadTxt, todayLoad } from './session.ts';
import { buzz, ic, showSheet } from './ui.ts';
/* Forme · plusoffer.ts (v0.10.319) : les écrans de Forme+. La logique (qui l'a, quand un écran vient de lui-même, ce que le coach a fait) est dans plus.ts.
   - `openOffer` : la page d'offre, en plein écran. Un titre pour cette personne, puis SON app deux fois : la même séance, les mêmes repas, la même courbe, en gratuit et avec Forme+ (`viewHTML`), que l'on bascule du doigt.
     Le prix est dans le pied, toujours visible. Puis les différences, la plus grosse pour son objectif d'abord ; le détail, ce qui reste gratuit, trois questions.
   - `openAsk` : la petite feuille d'une fonction fermée. `openHi` : fin de l'inscription. `openMonthEnd` : fin des jours offerts. `openNow` : ce qui vient de s'ouvrir. `openPlusTrial`, `openPlusMine`, `openPlusStop`.
   Règles : la croix et le bouton sont là dès le début ; « Pas maintenant » est neutre ; ni compte à rebours, ni avis, ni prix barré, ni chiffre de résultat ; rien sur le corps ni le poids.
   Un chiffre affiché sort toujours des séances de la personne ou des listes de l'app. Un exemple inventé porte le mot « Exemple ».
   Plein écran : la feuille habituelle (Retour, Échap, focus, croix, geste), agrandie par le CSS dès qu'elle contient .po-full. */

const kid = () => isMinor(profileOf());
const GROUPS: [string, string][] = [['coach', 'Coach'], ['train', 'Séances'], ['food', 'Repas'], ['look', 'Progrès'], ['style', 'Style']];
/** Les fonctions les plus utiles à cette personne, selon son objectif. Une clé inconnue (pas encore là, ou retirée à cet âge) est sautée. */
const FOR: Record<string, string[]> = {
  muscle: ['coach', 'focus', 'programs', 'session', 'menu', 'unblock', 'curves', 'month'],
  strength: ['coach', 'cycle', 'unblock', 'curves', 'programs', 'session', 'month'],
  fat: ['coach', 'menu', 'session', 'left', 'kcal', 'recipes', 'circuits'],
  fit: ['coach', 'session', 'circuits', 'programs', 'away', 'recipes', 'month'],
};
const goalNow = () => S.settings.goal || S.settings.profile?.goal || '';
/** Ce qu'on ne met pas en avant quand les charges sont tenues (grossesse, zone à ménager, convalescence…) ; malade ou un signe d'alerte : aucune séance non plus ; enceinte ou après une naissance : ni calories ni dépense. */
const notNowK = () => (!plusHealth() ? [] : ['coach', 'unblock', 'cycle', 'level', 'focus', 'circuits', 'run', 'tech', 'goals', ...(sickOn() || mamaAlert() ? ['session', 'away', 'programs'] : []), ...(mamaMode() ? ['kcal', 'spend'] : [])]);
export const plusBest = (n = 4) => { const L = plusList(), no = notNowK(); return [...new Set([...(FOR[goalNow()] || FOR.muscle), ...(no.length ? ['menu', 'recipes', 'curves', 'month'] : [])])].filter((k) => !no.includes(k)).map((k) => L.find((x) => x.k === k)).filter(Boolean).slice(0, n) as typeof PLUS; };
/** De la musculation au programme, ou déjà faite : sinon (quelqu'un qui ne fait que courir), on ne lui parle pas de ses charges. */
const lifts = () => S.templates.some((t) => t.rotation && t.exercises?.length) || S.sessions.some((s) => s.results?.length);

/* ---------- Morceaux ---------- */

const hero = (mood: string, h: string, p: string, top = '') => `<div class="po-hero">${mood ? `<span class="po-lumi">${lumi(mood, 84, 'bob')}</span>` : ''}${top}<h3 class="po-h">${h}</h3>${p ? `<p class="po-p">${p}</p>` : ''}</div>`;
const label = (t: string) => `<div class="section-label">${t}</div>`;
/** « Développé couché barre », sans « (secondes) ». */
const nm = (n: string) => tr(n).replace(/ \((secondes|seconds)[^)]*\)/, '');
const amount = (r: Ready, v: { w: number | null; reps: number }) => glue(r.k === 'w' ? loadTxt(v.w, r.bw) : `${v.reps} ${timed(r.name) ? 's' : tr('reps')}`);
/** « Presse à cuisses : 100 kg, réussi 3 fois de suite. Le coach passerait à 105 kg. » */
const sayOf = (r: Ready, real: boolean) => { const o = { x: esc(nm(r.name)), a: amount(r, r), b: amount(r, r.to), n: r.n }; return !real ? tr('{x} : {a}, toutes les séries réussies. Le coach passe à {b}.', o) : r.n > 1 ? tr('{x} : {a}, réussi {n} fois de suite. Le coach passerait à {b}.', o) : tr('{x} : {a}, réussi la dernière fois. Le coach passerait à {b}.', o); };
/** L'exemple : ce que l'app redemande sans Forme+, et ce que le coach demanderait. Tiré des séances ; sinon inventé, et c'est écrit. */
function caseHTML() {
  const L = coachReady(), r = L[0] || coachDemo(); if (!r) return '';
  const real = L.length > 0, a = amount(r, r), b = amount(r, r.to), more = real ? L.filter((x) => x.k === 'w').length - +(r.k === 'w') : 0;
  return `<section class="po-case">${label(real ? tr('Avec ta dernière séance') : tr('Exemple'))}<p>${sayOf(r, real)}</p>
    <div class="po-next" aria-hidden="true"><span><small>${tr('Gratuit')}</small><b>${a}</b><em>${tr('comme avant')}</em></span>${ic('chevR')}<span class="on"><small>Forme+</small><b>${b}</b><em>${tr('le coach monte')}</em></span></div>
    ${more > 0 ? `<p class="po-more">${tr(more > 1 ? '{n} autres exercices sont prêts à monter aussi.' : 'Un autre exercice est prêt à monter aussi.', { n: more })}</p>` : ''}</section>`;
}

/* ---------- Son app, deux fois : en gratuit, avec Forme+ ----------
   Les écrans sont redessinés avec les vrais composants (charge, « Dernière fois », menu, courbe) et ses vraies données ; un exemple inventé porte « Exemple ». Les deux versions sont dans la page, l'une sur l'autre :
   basculer ne change que des attributs (`data-on`, `data-s`), rien ne saute. Aucun chiffre de calories « ajusté » : l'app ne le connaît qu'avec les pesées, et sans plancher affiché ce serait risqué. */
type Scr = { k: 'train' | 'food' | 'look'; i: string; t: string; n: string; y: string; html: string };
const two = (n: string, y: string, cls = '') => `<span class="pv-2 ${cls}"><span class="n">${n}</span><span class="y">${y}</span></span>`;
const pvTop = (t: string, tag = '') => `<div class="pv-top"><span>${t}</span>${tag ? `<i class="pv-tag">${tag}</i>` : ''}</div>`;
/** Sous le chiffre du coach, celui du gratuit : les deux se lisent d'un coup d'œil, sans toucher la bascule. */
const was = (n: string, x: string) => two(n, tr('{x} en gratuit', { x: glue(x) }));
const pvRow = (i: string, t: string, n: string, y: string) => `<div class="plan-row">${i}<span>${t}</span><b>${two(n, y)}</b></div>`;
/** Sa prochaine séance : l'exercice prêt à monter comme il s'affiche en séance, puis les suivants. Null quand le coach ne ferait rien monter (coachReady, coachDemo). */
function scrTrain(): Scr | null {
  const L = coachReady(), demo = L.length ? null : coachDemo(); if (!L.length && !demo) return null;
  const nx = nextTemplate(), of = (t: any) => (t?.exercises || []).map((x: any) => ({ x, r: L.find((r) => norm(r.name) === norm(x.name) && r.reps === x.reps && r.w === (x.w ?? null) && r.rg === rangeOf(x)) }));
  const T = L.length ? [nx, ...S.templates.filter((t) => t.rotation)].map((t) => ({ t, X: of(t) as { x: any; r?: Ready }[] })).find((o) => o.X.some((e) => e.r)) : null, r = T ? L.find((q) => T.X.some((e) => e.r === q))! : L[0] || demo!;
  const me = T?.X.find((e) => e.r === r), sets = me?.x.sets || 3, s = timed(r.name), up = r.k === 'w', dw = (r.to.w || 0) - (r.w || 0), wide = (...v: string[]) => Math.max(...v.map((x) => x.length));
  const sign = (w: number | null) => (r.bw && w ? (w > 0 ? '+' : '−') : '') + kg(Math.abs(w || 0)), a = sign(r.w), b = sign(r.to.w), last = me ? lastFor(T!.t, me.x) : { name: r.name, sets, reps: r.reps, w: r.w, outcome: 'done' };
  const say = me ? lastLine(r.name, last) : lastLine(r.name, { ...last, date: dk() }).replace(/ · [^·]*$/, ''), plus = up ? `+${kg(Math.round(dw * 100) / 100)} ${U()}` : `+${r.to.reps - r.reps} ${s ? 's' : r.to.reps - r.reps > 1 ? 'reps' : 'rep'}`;
  const rest = (T?.X || []).filter((e) => e !== me).sort((p, q) => +!!q.r - +!!p.r), at = (x: any, v: { w?: number | null; reps: number }) => `${x.sets}×${v.reps}${v.w ? ` · ${loadTxt(v.w, !!x.bw)}` : ''}`;
  const day: any[] = T ? dayItems(T.t).items : [], now = (x: any) => { const i = day.find((o) => o.slot === x.id && norm(o.name) === norm(x.name)); return i ? { ...x, sets: i.sets, reps: i.reps, w: i.w ?? null } : { ...x, ...todayLoad(x, undefined, T!.t) }; };   // ce que l'app redemande aujourd'hui, allégé s'il a été laissé de côté
  // sans séance à montrer : les deux fois d'après, avec le vrai calcul du coach (même exemple que coachDemo)
  const then: { w: number | null; reps: number }[] = []; if (demo) for (let v = r.to; then.length < 2; ) { const c: any = coachNext({ name: r.name, bw: r.bw, ...v, min: 8, max: r.bw ? 15 : 12, fails: 0, outcome: 'done', log: [] }); if (c.kind !== 'reps') break; then.push((v = { w: c.w ?? null, reps: c.reps })); }
  return { k: 'train', i: 'dumbbell', t: 'Séance', n: 'C\'est toi qui montes tes charges.', y: L.length > 1 ? tr('{n} exercices prêts à monter. Voilà ce que le coach ferait.', { n: L.length }) : 'Le coach monte tes charges, et te dit pourquoi.', html: `<p class="sr-only pv-txt">${tr(me ? 'Avec ta dernière séance' : 'Exemple')}${tr(' :')} ${sayOf(r, L.length > 0)}</p><div aria-hidden="true">
    ${pvTop(T ? (T.t === nx ? tr('Prochaine séance : {x}', { x: esc(tr(T.t.name)) }) : esc(tr(T.t.name))) : tr('Pendant ta séance'), T ? '' : tr('Exemple'))}
    <div class="pv-ex"><b class="ex-name">${esc(nm(r.name))}</b><span class="ex-thumb">${demoThumb(r.name)}</span></div>
    <div class="target"><div class="${up ? '' : 'hot'}">${up ? '' : `<i class="pv-up y">${plus}</i>`}<div class="big-num" style="--n:${wide(`${sets}${r.reps}`, `${sets}${r.to.reps}`) + 0.75}">${sets}<small>×</small>${two(String(r.reps), String(r.to.reps))}</div><div class="sub">${up ? tr(s ? 'séries × secondes' : 'séries × reps') : was(tr(s ? 'séries × secondes' : 'séries × reps'), `${sets}×${r.reps}`)}</div></div>
      <div class="${up ? 'hot' : ''}">${up ? `<i class="pv-up y">${plus}</i>` : ''}${r.w || r.to.w ? `<div class="big-num" style="--n:${wide(a, b)}">${two(a, b)}<small>${U()}</small></div><div class="sub">${up ? was(tr(r.bw ? 'lest' : 'charge'), `${a} ${U()}`) : tr(r.bw ? 'lest' : 'charge')}</div>` : `<div class="big-num bw-mark">${ic('user')}</div><div class="sub">${tr('poids du corps')}</div>`}</div></div>
    <div class="ex-last">${ic('history')}<span>${esc(say)}<b>${two(ownTxt(r.w, r.bw, s), up ? riseTxt(r.to.w || 0, dw, r.to.reps, s) : moreTxt(r.to.reps - r.reps, s))}</b></span></div>
    ${rest.length ? `<div class="plan-list">${rest.slice(0, 2).map(({ x, r: q }) => pvRow(muscleBadge(groupOf(x.name), 28), esc(nm(x.name)), at(now(x), now(x)), q ? `<em>${at(now(x), q.to)}${ic('up')}</em>` : at(now(x), now(x)))).join('')}</div>` : then.length ? `<div class="plan-list">${then.map((v, i) => pvRow(`<span class="pv-i">${ic('calendar')}</span>`, tr(i ? 'Et encore après' : 'La fois d\'après'), at({ sets, bw: r.bw }, r), `<em>${at({ sets, bw: r.bw }, v)}${ic('up')}</em>`)).join('')}</div>` : ''}</div>` };
}
/** Ses repas : le menu tel qu'il s'ouvre aujourd'hui (les mêmes plats), un jour ou sept. Ni calories ni protéines avant 18 ans, enceinte ou après une naissance ; pas de ligne de calories pendant une alerte. */
function scrFood(): Scr | null {
  const M = wmPeek(); if (!M?.rows.length) return null;
  const calm = kid() || !!mamaMode(), k = !fragile() ? S.settings.kcal : 0, D = [...M.rows].sort((a, b) => +'DS'.includes(b.c) - +'DS'.includes(a.c)).slice(0, 2), rf = plusTxt('{f}'), rn = plusTxt('{r}');
  return { k: 'food', i: 'food', t: 'Repas', n: k ? 'Un objectif de départ, et le menu du jour.' : 'Le menu du jour.', y: k ? 'Tes calories suivent ta balance, ta semaine est prête.' : 'Ta semaine de repas est prête, avec les courses.', html: `<div aria-hidden="true">
    ${pvTop(tr('Menu de la semaine'))}
    ${k ? `<div class="pv-kcal"><span class="pv-ring">${ic('flame')}</span><span class="grow"><small>${tr('Calories')}</small><b>${nf(k)} <small>kcal</small></b></span>${two(`<i>${tr('De départ')}</i>`, `<i>${tr('Suit ta balance')}</i>`, 'pv-st')}</div>` : ''}
    <div class="chips days wm-days">${M.days.map(({ d, on }, i) => `<span class="chip ${on ? 'open' : 'lock'} ${i ? '' : 'on'}"><small>${fmtDate(d, { weekday: 'short' }).replace('.', '')}</small><b>${fromKey(d).getDate()}</b></span>`).join('')}</div>
    <div class="wm-list">${D.map((x) => `<div class="wm-row"><span class="wm-meal"><small>${tr(x.slot)}${x.min ? ` · ${x.min} min` : ''}</small><b>${esc(x.name)}</b></span>${calm ? '' : `<span class="pv-kc"><b>${nf(x.k)}</b> kcal</span>`}</div>`).join('')}</div>
    <div class="plan-list">${pvRow(`<span class="pv-i">${ic('check')}</span>`, tr('Courses'), tr('Par recette'), `<em>${tr('Toute la semaine')}</em>`)}${!k && rf !== rn ? pvRow(`<span class="pv-i">${ic('food')}</span>`, tr('Recettes'), rf, `<em>${rn}</em>`) : ''}</div></div>` };
}
/** Sa force : la même courbe que dans Progrès, 3 mois ou tout. Seulement s'il y a une suite à montrer. */
function scrLook(): Scr | null {
  if (mamaMode()) return null;
  const N = [...new Set(S.templates.flatMap((t) => (t.rotation ? (t.exercises || []).map((x) => x.name) : [])))].filter((n) => !timed(n) && !catalogOf(n)?.bw);
  const b = N.map((n) => { const L = freeCut(curvePts(exHistory(n).filter(({ r }) => e1rm(r))), true).L; return { n, L, C: freeCut(L, false) }; }).filter((o) => o.C.cut && o.L.length >= 10).sort((x, y) => y.L.length - x.L.length)[0]; if (!b) return null;
  const line = (L: { date: string; r: any }[], from = 0) => { const V = L.map((p) => e1rm(p.r) || 0), lo = Math.min(...V), h = Math.max(...V) - lo || 1, at = (v: number, i: number) => `${Math.round((6 + (i / Math.max(1, V.length - 1)) * 288) * 10) / 10} ${Math.round((92 - ((v - lo) / h) * 84) * 10) / 10}`, P = V.map(at), d = `M${P.join('L')}`;
    return `<span class="pv-crv"><svg viewBox="0 0 300 100"><path class="ar" d="${d}L294 100L6 100Z"/>${from ? `<path class="old" d="M${P.slice(0, from + 1).join('L')}"/><path d="M${P.slice(from).join('L')}"/>` : `<path d="${d}"/>`}<circle cx="294" cy="${P[P.length - 1].split(' ')[1]}" r="4.5"/></svg><span class="pv-ax">${[L[0], L[L.length - 1]].map((p) => `<span>${fmtDate(p.date, { day: 'numeric', month: 'short', year: daysBetween(p.date, dk()) > 300 ? 'numeric' : undefined })}<b>${kg(e1rm(p.r) || 0)} ${U()}</b></span>`).join('')}</span></span>`; };
  return { k: 'look', i: 'progress', t: 'Progrès', n: 'Tes 3 derniers mois.', y: 'Toutes tes séances, depuis la première.', html: `<div aria-hidden="true">
    ${pvTop(tr('force max estimée'))}<b class="ex-name">${esc(nm(b.n))}</b>${two(line(b.C.L), line(b.L, b.L.length - b.C.L.length), 'pv-big')}
    <div class="plan-list">${pvRow(`<span class="pv-i">${ic('target')}</span>`, tr('Séries par muscle'), tr('7 jours'), `<em>${tr('12 semaines')}</em>`)}${pvRow(`<span class="pv-i">${ic('camera')}</span>`, tr('Avant / après'), '–', `<em>${ic('check')}</em>`)}</div></div>` };
}
/** Une séance sur mesure de 30 minutes, calculée comme si elle la demandait maintenant ; rien n'est gardé. Pas le moment (à éviter aujourd'hui, grossesse, santé) : rien. */
function madeHTML() {
  if (plusHealth() || smRest()) return '';
  const min = 30, at = smAuto(min), L = smBuild({ min, zones: at.length ? at : smZones({ mode: 'full', min, zones: [], at: null }) }).items.slice(0, 3); if (L.length < 2) return '';
  return `<div class="card po-look"><span class="po-look-h"><span class="po-ic">${ic('zap')}</span><span class="grow"><b>${tr('Séance sur mesure')}</b><small>${tr('Ton temps, tes muscles : elle est prête.')}</small></span></span><div class="po-scr" aria-hidden="true">
    <div class="po-min">${SM_MIN.map((m) => `<span class="${m === min ? 'on' : ''}">${m} min</span>`).join('')}</div>
    <ul class="po-rows">${L.map((x: any) => `<li>${demoSlot(x.name)}<span class="grow"><b>${esc(nm(x.name))}</b><small>${glue(`${x.sets} × ${x.reps}${timed(x.name) ? ' s' : ''}`)}${x.w != null && loadTxt(x.w, x.bw) ? ` · ${glue(loadTxt(x.w, x.bw))}` : ''}</small></span></li>`).join('')}</ul></div></div>`;
}
/** L'aperçu. g : le thème de la fonction d'où elle vient ; sinon son objectif. Rien à montrer de vrai : rien. */
function viewHTML(g = '', from?: Nudge) {
  const order = g === 'food' ? 'food train look' : g === 'look' ? 'look train food' : !g && !from && goalNow() === 'fat' ? 'food train look' : 'train food look';
  const L = order.split(' ').map((k) => (k === 'train' ? scrTrain() : k === 'food' ? scrFood() : scrLook())).filter(Boolean) as Scr[]; if (!L.length) return '';
  const btn = (d: string, on: boolean, h: string) => `<button data-action="po-view" ${d} aria-pressed="${on}">${h}</button>`;
  return `<div class="pv" data-on="1" data-s="${L[0].k}">
    <div class="pv-tog" role="group" aria-label="${tr('Comparer les deux versions')}">${btn('data-on="0"', false, tr('Gratuit'))}${btn('data-on="1"', true, 'Forme+')}</div>
    <div class="pv-say"><div class="grow">${L.map((x) => `<p class="pv-c" data-s="${x.k}">${two(tr(x.n), tr(x.y))}</p>`).join('')}</div>${two(lumi('happy', 58), lumi('cheer', 58), 'pv-lumi')}</div>
    <div class="pv-phone"><div class="pv-in">${L.map((x) => `<section class="pv-s" data-s="${x.k}">${x.html}</section>`).join('')}</div>
      ${L.length > 1 ? `<div class="pv-tabs" role="group" aria-label="${tr('Les écrans')}">${L.map((x, i) => btn(`data-s="${x.k}"`, !i, `${ic(x.i)}<span>${tr(x.t)}</span>`)).join('')}</div>` : ''}</div></div>`;
}
/** Un appui sur la bascule ou un onglet de l'aperçu. hand : c'est la personne, l'aperçu ne bougera plus tout seul. */
export function poView(d: { on?: string; s?: string }, hand = false) {
  const b: any = $('.pv'); if (!b?.dataset) return; if (hand) { b.dataset.hand = '1'; buzz(6); }
  if (d.on != null) b.dataset.on = d.on; if (d.s) b.dataset.s = d.s;
  b.querySelectorAll('[data-action="po-view"]').forEach((x: any) => x.setAttribute('aria-pressed', String(x.dataset.on ? x.dataset.on === b.dataset.on : x.dataset.s === b.dataset.s)));
}
/** À l'ouverture : la version gratuite, puis Forme+, une seule fois ; on voit ce qui change, et que ça se touche. Animations réduites : Forme+ tout de suite. */
function poPlay() {
  const b: any = $('.pv'); if (!b?.dataset || (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches)) return;
  poView({ on: '0' }); setTimeout(() => { if (b.isConnected && !b.dataset.hand) poView({ on: '1' }); }, 1300);
}
/** Un aperçu vrai d'une fonction : des noms de la liste, ou ce que la personne a déjà noté. Rien à montrer de vrai : rien. */
function seeIt(k: string): string {
  const names = (L: string[]) => (!L.length ? '' : `<div class="po-see">${label(tr('Par exemple'))}<div class="po-chips">${L.slice(0, 3).map((x) => `<span>${x}</span>`).join('')}${L.length > 3 ? `<span>${tr('et {n} autres', { n: L.length - 3 })}</span>` : ''}</div></div>`);
  const fact = (i: string, t: string) => `<div class="po-see po-fact">${ic(i)}<span>${t}</span></div>`, today = dk(), n = (from: string) => S.sessions.filter((s) => s.date >= from && s.date <= today).length, first = S.sessions.reduce((m, s) => (!m || s.date < m ? s.date : m), '');
  if (k === 'coach') return caseHTML();
  if (k === 'programs') { const at = profileOf().place || 'gym', L = PROGS.filter((P) => progOk(P) && !progFree(P.id)); return names([...L].sort((a, b) => +(b.place === at) - +(a.place === at)).map((P) => tr(P.name))); }
  if (k === 'circuits') return names(circuitList().filter((C) => !CIRC_FREE.includes(C.id)).map((C) => tr(C.name)));
  if (k === 'recipes') return names(RECIPES.map(forme).filter((r) => recOk(r) && !REC_FREE.has(r.id)).map((r) => tr(r.name)));
  if (k === 'curves' && first && daysBetween(first, today) > 90) return fact('history', tr('Ta première séance notée date du {d}. Elle est toujours là.', { d: fmtDate(first, { day: 'numeric', month: 'long', year: 'numeric' }) }));
  if (k === 'muscles' && n(addDays(today, -83)) > 3) return fact('history', tr('{n} séances sur ces 12 semaines, déjà notées : rien à refaire.', { n: n(addDays(today, -83)) }));
  if (k === 'year' && n(`${today.slice(0, 4)}-01-01`) > 3) return fact('history', tr('{n} séances cette année, déjà notées : rien à refaire.', { n: nf(n(`${today.slice(0, 4)}-01-01`)) }));
  if (k === 'photos' && PHOTOS.length > 1) return fact('camera', tr('Tes {n} photos sont déjà là : rien à refaire.', { n: PHOTOS.length }));
  if (k === 'cycle') return `<div class="po-see po-cycle" aria-hidden="true"><span style="flex:4">${tr('Volume')}</span><span style="flex:3">${tr('Force')}</span><span style="flex:1.4">${tr('Léger')}</span></div>`;
  return '';
}
const yes = () => `<span class="po-yes">${ic('check')}<span class="sr-only">${tr('Oui')}</span></span>`, no = () => `<span class="po-dash">${ic('minus')}</span><span class="sr-only">${tr('Non')}</span>`;
type Row = [string, string | boolean, string | boolean, string?];
/** Les deux colonnes : ce que Forme+ ajoute, la plus grosse différence pour SON objectif d'abord (cinq au plus ; les repas quand ses charges sont tenues), puis trois lignes pareilles des deux côtés. Une ligne où les deux se vaudraient (peu de recettes pour ce régime) n'y est pas. */
export function plusRows(): Row[] {
  const r = plusTxt('{r}'), f = plusTxt('{f}'), c = plusTxt('{c}'), R: Record<string, Row | false> = {
    load: !mamaMode() && ['Qui monte tes charges', tr('Toi'), tr('Le coach'), 'up'], kcal: !kid() && !mamaMode() && ['Objectif de calories', tr('De départ'), tr('Ajusté'), 'scale'], menu: ['Menu et courses', tr('1 jour'), tr('7 jours'), 'calendar'], recipes: r !== f && ['Recettes', f, r, 'food'],
    session: ['Séance sur mesure', false, true, 'zap'], programs: ['Programmes tout prêts', '3', plusTxt('{n}'), 'dumbbell'], circuits: ['Circuits guidés', '8', c, 'clock'], curves: ['Courbes de force', tr('3 mois'), tr('Tout'), 'progress'] };
  const by: Record<string, string> = { muscle: 'load session menu kcal programs', strength: 'load curves session programs menu', fat: 'kcal menu load recipes session', fit: 'load session circuits programs menu' }, first = plusHealth() || (fragile() && !kid()) ? 'menu recipes session programs' : by[goalNow()] || by.muscle;
  return [...([...new Set([...first.split(' '), ...Object.keys(R)])].map((k) => R[k]).filter(Boolean) as Row[]).slice(0, 5), ['Séances guidées', true, true], ['Tout ton historique', true, true], ['Santé et sécurité', true, true]];
}
/** v0.10.326 · tout le reste, sous le tableau : aucune fonction de Forme+ n'est passée sous silence (un test le vérifie). Une fonction dont ce n'est pas le moment n'y est pas. */
export function moreRows(): Row[] {
  const L = plusList(), no = [...notNowK(), ...(fragile() ? ['kcal', 'spend'] : [])], top = plusRows().map((r) => r[0]), c = plusTxt('{c}'), r = plusTxt('{r}'), f = plusTxt('{f}');
  const R: [PlusKey, Row][] = [['coach', ['Qui monte tes charges', tr('Toi'), tr('Le coach')]], ['unblock', ['Exercice qui bloque', tr('Signalé'), true]], ['focus', ['Tes priorités', false, true]], ['level', ['Passer au niveau suivant', false, true]],
    ['session', ['Séance sur mesure', false, true]], ['away', ['La même séance ailleurs', false, true]], ['programs', ['Programmes tout prêts', '3', plusTxt('{n}')]], ['cycle', ['Cycles de 8 et 12 semaines', false, true]], ['custom', ['Exercices perso', '3', tr('Illimité')]], ['goals', ['Objectifs de charge', '2', '5']], ['circuits', ['Circuits guidés', '8', c]],
    ['run', ['Course après 30 min : endurance, fractionné', false, true]], ['tech', ['Drop set, repos-pause, progression au choix', false, true]],
    ['kcal', ['Objectif de calories', tr('De départ'), tr('Ajusté')]], ['spend', ['Ta vraie dépense', false, true]], ['menu', ['Menu et courses', tr('1 jour'), tr('7 jours')]], ['recipes', ['Recettes', f, r]], ['myrec', ['Tes recettes', '5', tr('Illimité')]], ['phrase', ['Un repas en une phrase', false, true]], ['left', ['Que manger maintenant ?', tr('1 idée'), tr('Toutes')]],
    ['curves', ['Courbes de force', tr('3 mois'), tr('Tout')]], ['muscles', ['Séries par muscle', tr('7 jours'), tr('12 sem.')]], ['month', ['Bilan du mois en détail', false, true]], ['year', ['Bilan de l\'année en détail', false, true]], ['photos', ['Photos avant / après', tr('Côte à côte'), true]], ['theme', ['Thèmes de couleurs', false, true]]];
  return R.filter(([k, x]) => L.some((p) => p.k === k) && !no.includes(k) && !top.includes(x[0]) && !(k === 'recipes' && r === f)).map(([k, x]) => [x[0], x[1], x[2], L.find((p) => p.k === k)!.ic]);
}
const cell = (v: string | boolean) => (v === true ? yes() : v === false ? no() : v), row = ([t, a, b, i]: Row) => `<tr><th scope="row"><span class="po-rt">${i ? ic(i) : ''}<span>${tr(t)}</span></span></th><td>${cell(a)}</td><td>${typeof b === 'string' ? `<b>${b}</b>` : cell(b)}</td></tr>`;
const moreFold = () => { const L = moreRows(); return L.length ? `<div class="po-folds po-more">${fold(tr('Toutes les autres différences'), `<table class="po-vs"><thead><tr><th scope="col"><span class="sr-only">${tr('Fonction')}</span></th><th scope="col">${tr('Gratuit')}</th><th scope="col"><span class="po-pill">Forme+</span></th></tr></thead><tbody>${L.map(row).join('')}</tbody></table>`)}</div>` : ''; };
const colsHTML = () => { const L = plusRows(), n = L.findIndex((r) => r[1] === r[2]);
  return `<table class="po-vs"><thead><tr><th scope="col"><span class="sr-only">${tr('Fonction')}</span></th><th scope="col">${tr('Gratuit')}</th><th scope="col"><span class="po-pill">Forme+</span></th></tr></thead>
    <tbody>${L.slice(0, n).map(row).join('')}</tbody><tbody class="same"><tr><th scope="rowgroup" colspan="2">${tr('Pareil dans les deux')}</th><td></td></tr>${L.slice(n).map(row).join('')}</tbody></table>`; };
/** Les deux formules : même taille, même contraste ; l'année choisie d'avance. */
export const plans = (v: string) => { const y = plusYearly(); return `<div class="plus-plans" role="group" aria-label="${tr('Choisir une formule')}">
    ${([['year', 'À l\'année', eur(PLUS_PRICE.year), tr('soit {x} par mois', { x: eur(y.perMonth) })], ['month', 'Au mois', eur(PLUS_PRICE.month), tr('sans engagement')]] as string[][]).map(([k, t, p, s]) =>
    `<button class="plus-plan ${v === k ? 'on' : ''}" data-action="plus-plan" data-v="${k}" aria-pressed="${v === k}"><i class="po-dot" aria-hidden="true">${v === k ? ic('check') : ''}</i><span class="plus-plan-t">${tr(t)}</span><b>${p}</b><small>${s}</small></button>`).join('')}</div>`; };
const saveTxt = () => `<p class="po-save">${tr('À l\'année : −{p} par rapport à 12 mois payés au mois ({t}).', { p: `${plusYearly().off}${tr(' %')}`, t: eur(Math.round(PLUS_PRICE.month * 1200) / 100) })}</p>`;
const testNote = (on = false) => `<p class="note info plus-test">${ic('info')}<span><b>${tr('Rien n\'est encore en vente.')}</b> ${tr(on ? 'Aucun paiement, aucune carte. Tu l\'arrêtes quand tu veux.' : 'Aucun paiement, aucune carte. Un appui l\'active, et tu l\'arrêtes quand tu veux.')}</span></p>`;
const pick = () => `<div id="plus-plans">${plans(UI.plusPlan || 'year')}</div>`;
/** Le prix, en clair. Sur la page d'offre, les deux formules sont dans le pied (toujours visibles) : ici, seulement ce qu'il faut savoir. */
const priceHTML = (foot = false) => `${foot ? `${label(tr('Le prix'))}${testNote()}${saveTxt()}` : `${label(tr('Choisir une formule'))}${pick()}${saveTxt()}${testNote()}`}<p class="small muted plus-legal">${tr('Si tu arrêtes, rien de ce que tu as fait ne s\'efface. Quand Forme+ sera vraiment en vente, rien ne sera payé sans ton accord.')}</p>
    ${kid() ? `<p class="small muted plus-legal">${tr('Tu as moins de 18 ans : regarde ça avec un parent.')}</p>` : ''}`;
/** L'accord d'un parent est dans le bouton : avant 18 ans, et quand l'âge n'est pas connu (il reste visible sans faire défiler). */
const goBtn = (t: string) => `<button class="primary block plus-go po-go" data-action="plus-start"><span>${tr(kid() ? 'Un parent est d\'accord : activer' : t)}</span><small>${tr('0 € pour l\'instant, sans carte')}${!kid() && ageAsk() ? `<br>${tr('Moins de 18 ans : avec un parent')}` : ''}</small></button>`;
const notNow = (t = 'Pas maintenant') => `<button class="plain block po-no" data-action="plus-no">${tr(t)}</button>`;
const fold = (t: string, html: string, cls = '') => `<details class="feel-more po-fold ${cls}"><summary><span>${t}</span>${ic('chevR', 'chev')}</summary>${html}</details>`;
const ticks = (L: string[], i = 'check') => `<ul class="po-list">${L.map((x) => `<li>${ic(i)}<span>${x}</span></li>`).join('')}</ul>`;
const freeFold = () => fold(tr('Ce qui reste toujours gratuit'), ticks(PLUS_FREE.map((x) => tr(x))), 'plus-free');
/** Un sujet : ce que fait Forme+, et ce que Forme fait gratuitement. */
const vsRow = ([i, t, more, free]: any) => `<li class="plus-vs"><span class="learn-ic">${ic(i)}</span><span class="grow"><b>${tr(t)}</b><span class="pv-more">${plusTxt(more)}</span><small>${tr('Gratuit : {x}', { x: plusTxt(free) })}</small></span></li>`;
const vsList = () => `<ul class="plus-list">${PLUS_VS.filter((x) => x[0] !== 'scale' || !kid()).map(vsRow).join('')}</ul>`;
const toolRow = (f: (typeof PLUS)[number]) => `<button class="food-row" data-action="${f.a[0]}"${Object.entries(f.a[1] || {}).map(([a, v]) => ` data-${a}="${v}"`).join('')}><span class="learn-ic">${ic(f.ic)}</span><span class="grow"><b>${tr(f.t)}</b><small>${plusTxt(f.s)}</small></span>${ic('chevR', 'chev')}</button>`;
const tabNow = () => (GROUPS.some(([g]) => g === UI.poTab) ? UI.poTab : notNowK().includes('coach') ? 'food' : 'coach');   // charges tenues : le coach n'est pas mis en avant
const tabBody = () => (tabNow() === 'style' ? skinsHTML() : `<div class="plus-mine">${plusList().filter((x) => x.g === tabNow()).map(toolRow).join('')}</div>`);
/** v0.10.326 · les outils, un onglet par sujet : vingt lignes à la suite, on ne s'y retrouvait pas. */
const toolTabs = () => `<div class="po-tabbed"><div class="ptabs po-tabs" role="tablist" aria-label="${tr('Tout ce que fait Forme+')}">${GROUPS.map(([g, t]) => `<button role="tab" aria-selected="${g === tabNow()}" class="${g === tabNow() ? 'on' : ''}" data-action="po-tab" data-v="${g}">${tr(t)}</button>`).join('')}</div><div class="po-tab" role="tabpanel">${tabBody()}</div></div>`;
export function poTab(v: string) { UI.poTab = v; const h = document.querySelector('.po-tabs'), b = document.querySelector('.po-tab'); if (!h || !b) return; h.querySelectorAll<HTMLElement>('button').forEach((x) => { const on = x.dataset.v === v; x.classList.toggle('on', on); x.setAttribute('aria-selected', String(on)); }); b.innerHTML = tabBody(); skinWire(); }
/** Tout ce que Forme+ fait, par thème : replié, à lire si on veut. */
const themes = () => GROUPS.map(([g, t]) => { const L = plusList().filter((x) => x.g === g); return fold(`${tr(t)}<small>${tr(L.length > 1 ? '{n} outils' : 'Un outil', { n: L.length })}</small>`, `<ul class="po-tools">${L.map((f) => `<li><span class="learn-ic">${ic(f.ic)}</span><span class="grow"><b>${tr(f.t)}</b><small>${plusTxt(f.d)}</small></span></li>`).join('')}</ul>`); }).join('');
/** Des faits comptés dans l'app, à la place des avis. */
const facts = () => { const L = [[plusTxt('{n}'), 'programmes'], [plusTxt('{r}'), 'recettes'], [plusTxt('{c}'), 'circuits']]; return `<div class="po-nums">${L.map(([n, t]) => `<span><b>${n}</b><small>${tr(t)}</small></span>`).join('')}</div>`; };
const faq = () => ([['Comment le coach décide ?', 'Avec ce que tu notes en séance : tes séries, tes répétitions et ton ressenti. Tout est réussi en haut de la fourchette, il monte d\'un cran. Deux échecs de suite, il allège : ça, c\'est gratuit aussi. Tout se calcule sur ton téléphone.'],
  ['Et si j\'arrête ?', 'Tu repasses en gratuit tout de suite. Tes séances, ton programme, tes menus et tes photos restent. C\'est toi qui montes tes charges.'],
  ['Est-ce que je vais payer ?', 'Non. Forme+ n\'est pas encore en vente et l\'app ne demande aucune carte. Le jour où il le sera, il te faudra dire oui.']]).map(([q, a]) => fold(tr(q), `<p>${tr(a)}</p>`)).join('');
const put = (title: string, html: string, full = false) => { $('#sheet-title').textContent = title; $('#sheet-body').innerHTML = full ? `<div class="po-full">${html}</div>` : html; showSheet(); skinWire(); };
/** Le bas de l'écran, toujours visible : hors de .po-full, collé par .go-stick. */
const stick = (title: string, html: string, foot: string, full = true) => { $('#sheet-title').textContent = title; $('#sheet-body').innerHTML = `<div class="po${full ? ' po-full' : ''}">${html}</div><div class="go-stick po-foot">${foot}</div>`; showSheet(); skinWire(); };

/* ---------- Écrans ---------- */

/** Le titre : l'endroit d'où elle vient, sinon son objectif. */
function headFor(k: string, from?: Nudge): [string, string] {
  const f = PLUS.find((x) => x.k === k), goal = mamaMode() ? '' : goalNow(), rest = tr(mamaMode() ? 'Forme te guide. Forme+ ajoute des séances sur mesure, des menus et des bilans.' : 'Forme te guide. Forme+ décide pour toi : quand monter, quoi manger, quoi changer.');
  if (from === 'record') { const r = [...S.sessions].reverse().find((s) => s.date === dk() && s.results?.some((x) => x?.record && !neckEx(x.name)))?.results.find((x) => x?.record && !neckEx(x.name)); return [tr('Nouveau record !'), r ? tr('{x} : {w}. Avec Forme+, le coach décide de la suite : quand monter, et de combien.', { x: nm(r.name), w: glue(loadTxt(topW(r), !!catalogOf(r.name)?.bw)) }) : rest]; }
  if (from === 'month') { const n = monthDeep(UI.bmM || reviewMonth()).up.length; return [tr('Un bon mois'), tr(n > 1 ? '{n} exercices ont avancé. Avec Forme+, le coach décide de la suite : quand monter, et de combien.' : 'Un exercice a avancé. Avec Forme+, le coach décide de la suite : quand monter, et de combien.', { n })]; }
  const h = f?.g === 'food' ? 'Tes repas, réglés sur ton objectif' : f?.g === 'look' ? 'Tout ton chemin, depuis le début' : ({ muscle: 'Ton coach pour prendre du muscle', strength: 'Ton coach pour gagner en force', fat: 'Ton coach pour tenir ton objectif', fit: 'Ton coach pour garder la forme' } as Record<string, string>)[goal] || 'Ton coach complet';
  return [tr(h), f ? plusTxt(f.d) : rest];
}
/** La page d'offre. from : venue d'elle-même après un bon moment (plus.ts › plusNudge). */
export function openOffer(k: PlusKey | '' = '', from?: Nudge) {
  const [h, p] = headFor(k, from), f = PLUS.find((x) => x.k === k), V = viewHTML(f?.g, from);
  // l'aperçu montre déjà la fonction : la phrase d'à côté suffit
  const said = V && !from && !mamaMode() && (!f || ['coach', 'kcal', 'menu', 'curves'].includes(k));
  stick('Forme+', `${hero(V ? '' : from ? 'cheer' : 'wink', h, said ? '' : p)}
    ${freeTry() ? `<button class="tinted block plus-back" data-action="plus-back">${tr('Reprendre mes jours offerts')}</button>` : ''}
    ${V}${f && k !== 'coach' ? seeIt(k) : ''}
    ${label(tr('Ce qui change pour toi'))}${colsHTML()}${moreFold()}
    ${k === 'session' ? '' : madeHTML()}
    ${priceHTML(true)}
    ${label(tr('Tout ce que fait Forme+'))}${facts()}<div class="po-folds">${themes()}</div>
    <div class="po-folds">${freeFold()}</div>
    ${label(tr('Trois questions'))}<div class="po-folds">${faq()}</div>`, `<p class="po-soon">${tr('Prix prévus. Rien n\'est encore en vente.')}</p>${pick()}${goBtn('Activer Forme+')}${notNow()}`);
  fillDemos($('#sheet-body')); poPlay();
}
/** Une fonction fermée vient d'être touchée : elle, et rien d'autre. « Tout voir » mène à la page. */
export function openAsk(k: PlusKey) {
  const f = PLUS.find((x) => x.k === k)!, back = freeTry();
  stick('Forme+', `<div class="po-one"><span class="po-ic">${ic(f.ic)}</span><h3 class="po-h">${tr(f.t)}</h3><p class="po-p">${plusTxt(f.d)}</p></div>
    ${seeIt(k)}
    <p class="po-price">${kid() ? tr('Tu as moins de 18 ans : regarde ça avec un parent.') : tr('Rien n\'est encore en vente. Plus tard : {y} par an, ou {m} par mois.', { y: eur(PLUS_PRICE.year), m: eur(PLUS_PRICE.month) })}</p>`,
  `${back ? `<button class="tinted block plus-back" data-action="plus-back">${tr('Reprendre mes jours offerts')}</button>` : ''}${goBtn('Activer Forme+')}<button class="plain block po-no" data-action="plus-all">${tr('Tout voir')}</button>`, false);
}
/** Fin de l'inscription, une fois : ce qui est offert, et quand ça s'arrête. On ne demande rien. Chaque étape est vraie pour tous : pas de date pour « Ta vraie dépense », simulée sur 30 personnes par profil,
    elle arrive entre le jour 25 et le jour 31 chez les hommes, et après le jour 34, donc après l'essai, chez les femmes (l'eau du cycle élargit la marge). */
export function openHi() {
  const end = addDays(S.settings.plus?.trial || dk(), TRIAL_DAYS), step = (cls: string, i: string, t: string, d: string) => `<li class="${cls}"><span class="po-pin">${ic(i)}</span><span class="grow"><b>${t}</b><small>${d}</small></span></li>`;
  stick(tr('Ton mois offert'), `${hero('cheer', tr('Tout est ouvert pendant {n} jours', { n: TRIAL_DAYS }), tr('Forme+ t\'est offert, sans carte. Voilà comment ça se passe.'))}
    <ol class="po-line">
      ${step('done', 'check', tr('Ton programme est prêt'), S.settings.name ? tr('Bienvenue, {x}.', { x: S.settings.name.replace(/[<>&"]/g, '') }) : tr('Ta première séance t\'attend sur l\'accueil.'))}
      ${step('now', 'zap', tr('Aujourd\'hui'), plusTxt('Le coach décide de tes charges. Les {n} programmes et les {r} recettes sont à toi.'))}
      ${kid() ? '' : step('', 'scale', tr('À partir du jour {n}', { n: 15 }), tr('Le coach peut ajuster tes calories, si tu notes tes repas et te pèses deux ou trois fois par semaine.'))}
      ${step('end', 'flag', fmtDate(end, { day: 'numeric', month: 'long' }), tr('Retour au gratuit, tout seul. 0 €, et rien ne s\'efface.'))}
    </ol>
    <p class="po-told">${tr('Les jours qui restent sont écrits dans Profil › Forme+.').replace(' › ', '\u00a0›\u00a0')}</p>`, `<button class="primary block po-go" data-action="plus-no">${tr('C\'est parti')}</button>`);
}
/** Les vrais comptes du coach, en tuiles. Un zéro ne s'affiche pas : ce n'est pas un reproche. */
const didTiles = (d: ReturnType<typeof coachDid>) => { const L = ([[d.ups, d.ups > 1 ? 'hausses décidées' : 'hausse décidée'], [d.ex.length, d.ex.length > 1 ? 'exercices en hausse' : 'exercice en hausse'], [d.runs, d.runs > 1 ? 'séances de cardio' : 'séance de cardio'], [d.meals, d.meals > 1 ? 'repas notés' : 'repas noté']] as [number, string][]).filter(([n]) => n > 0); return L.length ? `<div class="po-nums n${L.length}">${L.map(([n, t]) => `<span><b>${nf(n)}</b><small>${tr(t)}</small></span>`).join('')}</div>` : ''; };
const didList = (d: ReturnType<typeof coachDid>) => (!d.ex.length && !d.kcal ? '' : `<ul class="po-ups">${d.ex.slice(0, 3).map((x) => `<li><span class="grow">${nm(x.name)}</span><b>${glue(loadTxt(x.a, x.bw))} ${ic('chevR')}<span class="sr-only">→</span> ${glue(loadTxt(x.b, x.bw))}</b></li>`).join('')}${d.kcal ? `<li><span class="grow">${tr('Tes calories')}</span><b>${tr('ajustées')}</b></li>` : ''}</ul>`);
const STOPS = () => [...(mamaMode() || !lifts() ? [] : [tr('Le coach qui monte tes charges : c\'est toi qui les montes')]), tr('Les nouvelles séances sur mesure, les nouveaux menus et cycles'), ...(plusHealth() ? [] : [tr('Commencer la course après 30 min, ou une technique avancée')]), ...(kid() || mamaMode() ? [] : [tr('Les calories ajustées avec ta balance')])];
const STAYS = () => [tr('Ton programme, tes séances guidées et tout ton historique'), tr('Ce que tu as commencé : programme, cycle, menus, photos'), tr('Tout ce qui touche à ta santé et à ta sécurité')];
const stopStay = () => `<div class="po-two"><div>${label(tr('Ce qui s\'arrête'))}${ticks(STOPS(), 'minus')}</div><div>${label(tr('Ce qui reste'))}${ticks(STAYS())}</div></div>`;
/** Fin des jours offerts, une fois : ce que le mois a donné, ce qui change. Deux boutons de même taille. */
export function openMonthEnd() {
  const t = S.settings.plus?.trial || addDays(dk(), -TRIAL_DAYS), d = coachDid(t, addDays(t, TRIAL_DAYS - 1));
  const [h, p] = d.ups > 1 ? [tr('Le coach a décidé {n} hausses pour toi', { n: nf(d.ups) }), tr('Tes {n} jours offerts sont finis. Tu continues gratuitement, et tout ce que tu as fait reste.', { n: TRIAL_DAYS })]
    : d.sessions ? [tr('Tes {n} jours offerts sont finis', { n: TRIAL_DAYS }), d.ups ? tr('Le coach a décidé une hausse pour toi. Tu continues gratuitement, et tout ce que tu as fait reste.') : d.ex.length ? tr('Tu as monté tes charges toi-même, et ça continue gratuitement. Tout ce que tu as fait reste.') : tr('Le coach n\'a rien fait monter ce mois-ci. Ça arrive, et tes séances comptent quand même.')]
      : [tr('Tes {n} jours offerts sont finis', { n: TRIAL_DAYS }), d.runs ? tr(d.runs > 1 ? 'Tu as fait {n} séances de cardio. Ton parcours en cours et les sorties restent gratuits, et tout ce que tu as fait reste.' : 'Tu as fait une séance de cardio. Ton parcours en cours et les sorties restent gratuits, et tout ce que tu as fait reste.', { n: nf(d.runs) }) : tr('Ton programme t\'attend, gratuitement. Reprends quand tu veux.')];
  stick(tr('Ton mois avec Forme+'), `${hero(d.ups ? 'cheer' : 'happy', h, p)}${didTiles(d)}${didList(d)}${stopStay()}
    <p class="small muted plus-legal">${tr('Garder Forme+ : 0 € pour l\'instant, sans carte. Rien ne sera payé sans ton accord.')}</p>
    <button class="plain block po-det" data-action="plus-all">${tr('Voir le détail et les prix')}</button>`,
  `<div class="po-pair"><button class="primary po-go" data-action="plus-start">${tr('Garder Forme+')}</button><button class="tinted" data-action="plus-no">${tr('Continuer en gratuit')}</button></div>`);
}
/** Juste après l'activation : par quoi commencer. */
export function openNow() {
  stick('Forme+', `${hero('cheer', tr('Forme+ est actif'), tr(trialLeft() > 0 ? 'Aucun paiement, aucune carte. Tu gardes tout, même après tes jours offerts.' : 'Aucun paiement, aucune carte. Voilà ce qui vient de s\'ouvrir.'))}
    ${label(tr('Pour commencer'))}<div class="plus-mine po-start">${plusBest(4).map(toolRow).join('')}</div>
    <div class="po-folds">${fold(tr('Tout ce que fait Forme+'), toolTabs())}</div>
    <p class="small muted plus-legal">${tr('Pour changer de formule ou arrêter : Profil › Forme+.')}</p>`, `<button class="primary block po-go" data-action="plus-no">${tr('C\'est parti')}</button>`);
}
/** Confettis à la première activation, jamais deux fois ; rien si la personne a réduit les animations. */
export function plusBurst() {
  if (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const d = document.createElement('div'); d.className = 'po-burst sum-confetti'; d.setAttribute('aria-hidden', 'true'); d.innerHTML = confettiHTML(['#8b74ff', '#c13fe0', '#ff6f91', '#ffd60a', '#ffffff'], 34);
  document.body.append(d); setTimeout(() => d.remove(), 4200);
}
/** Ce qu'on n'a pas encore essayé, seulement quand l'app en est sûre : une fonction qui ne laisse pas de trace n'est jamais dite « pas essayée ». */
export function plusUntried(n = 3) {
  const st: any = S.settings, days = Object.values(S.activities || {}).flat() as any[], no = notNowK();
  const done: Record<string, boolean> = { session: S.templates.some((t) => t.made) || S.sessions.some((s) => s.made || /^Séance sur mesure/.test(s.name || '')), away: !!st.away || S.sessions.some((s) => s.away), cycle: !!st.period || S.sessions.some((s) => s.results?.some((r) => r?.next === 'period')), menu: !!S.menu, circuits: days.some((a) => a?.circ && !CIRC_FREE.includes(a.circ) && !String(a.circ).startsWith('sk-')) };
  const order = [...plusBest(9).map((x) => x.k as string), 'session', 'menu', 'cycle', 'away', 'circuits'];
  return [...new Set(order)].filter((k) => k in done && !done[k] && !no.includes(k) && (k !== 'cycle' || lifts())).map((k) => plusList().find((x) => x.k === k)).filter(Boolean).slice(0, n) as typeof PLUS;
}
/** Pendant l'essai offert : ce que le coach a déjà fait, ce qui reste à essayer, ce qui changera ensuite, puis comment garder Forme+. */
export function openPlusTrial() {
  const left = trialLeft(), n = left || TRIAL_DAYS, t = S.settings.plus?.trial, day = TRIAL_DAYS - n + 1, d = t ? coachDid(t) : null, un = plusUntried(), got = d ? didTiles(d) + didList(d) : '';
  // rien à dire de vrai sur les charges quand elles sont tenues : pas de phrase
  const none = d?.ups || plusHealth() ? '' : tr(d?.sessions ? 'Le coach n\'a encore rien fait monter. Il monte quand tes séries sont réussies en entier.' : d?.runs ? 'Le coach monte les charges de musculation, dès ta première séance. Ton parcours de cardio avance tout seul, et reste gratuit.' : 'Le coach commence après ta prochaine séance.');
  const html = `<div class="plus-top">${lumi('cheer', 74)}<div><b>${tr('Forme+ t\'est offert')}${tr(' :')} ${leftTxt(n)}</b><p>${tr('Sans carte. Ensuite, tu repasses tout seul en gratuit, et tout ce que tu as fait reste.')}</p></div></div>
    ${left ? `<div class="po-bar" role="img" aria-label="${tr('Jour {a} sur {b}', { a: day, b: TRIAL_DAYS })}"><i style="width:${Math.round((day / TRIAL_DAYS) * 100)}%"></i></div><p class="po-day">${tr('Jour {a} sur {b}', { a: day, b: TRIAL_DAYS })}</p>` : ''}
    ${got || none ? label(tr('Ton mois avec le coach')) : ''}${got}${none ? `<p class="po-none">${none}</p>` : ''}
    ${un.length ? `${label(tr('Pas encore essayé'))}<div class="plus-mine">${un.map(toolRow).join('')}</div>` : ''}
    ${label(tr('Tout ce qui est ouvert'))}${toolTabs()}
    <div class="po-folds">${fold(tr('Ce qui changera après l\'essai'), vsList(), 'plus-then')}${freeFold()}</div>
    ${left ? `<button class="plain block plus-try" data-action="plus-free">${tr('Essayer la version gratuite')}</button>` : ''}
    ${kid() ? '' : priceHTML()}`;
  if (kid()) put('Forme+', html); else stick('Forme+', html, goBtn('Garder Forme+'), false);
}
/** Abonnée : ce qu'on a, changer de formule, arrêter. */
export function openPlusMine() {
  const p: any = S.settings.plus || {}, d = p.since ? coachDid(p.since) : null, got = d ? didTiles(d) + didList(d) : '';
  put('Forme+', `<div class="plus-top">${lumi('cheer', 74)}<div><b>${tr('Forme+ est actif')}</b><p>${p.since ? `${tr('Depuis le {d}', { d: fmtDate(p.since, { day: 'numeric', month: 'long', year: 'numeric' }) })}<br>` : ''}${tr(p.plan === 'month' ? 'Formule au mois' : 'Formule à l\'année')}</p></div></div>
    ${toolTabs()}
    ${got ? label(tr('Depuis que tu as Forme+')) + got : ''}
    ${label(tr('Ma formule'))}
    ${testNote(true)}
    <div id="plus-plans">${plans(p.plan === 'month' ? 'month' : 'year')}</div>${saveTxt()}
    <button class="plain block" data-action="plus-stop">${tr('Arrêter Forme+')}</button>`);
}
/** Avant d'arrêter : ce qui s'arrête, ce qui reste. Un seul écran, aucun détour, deux boutons de même taille. */
export function openPlusStop() {
  const left = trialLeft() > 0;
  stick(tr('Arrêter Forme+ ?'), `${left ? `<p class="po-p">${tr('Tout ce que tu as déjà fait reste : tes séances, ton programme, ton cycle en cours, tes menus et tes photos.')}</p>` : ''}
    <p class="po-p">${tr(left ? 'Il te reste tes jours offerts : le coach continue jusque-là. Ensuite, c\'est toi qui montes tes charges.' : 'Tu repasses en gratuit tout de suite. Tu peux le réactiver quand tu veux.')}</p>
    ${left ? '' : stopStay()}`, `<div class="po-pair"><button class="primary" data-action="plus-stop-ok">${tr('Arrêter Forme+')}</button><button class="tinted" data-action="plus-open">${tr('Le garder')}</button></div>`, false);
}
