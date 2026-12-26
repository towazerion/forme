import { $, S, UI, addDays, catalogOf, daysBetween, dk, fmtDate, glue, timed, topW } from './core.ts';
import { sickOn } from './care.ts';
import { RECIPES } from './content.ts';
import { CIRC_FREE, circuitList } from './circuits.ts';
import { lumi } from './home.ts';
import { nf, tr } from './i18n.ts';
import { mamaAlert, mamaMode } from './mama.ts';
import { isMinor, profileOf } from './plan.ts';
import { PLUS, PLUS_FREE, PLUS_PRICE, PLUS_VS, TRIAL_DAYS, ageAsk, coachDemo, coachDid, coachReady, eur, freeTry, leftTxt, plusHealth, plusList, plusTxt, plusYearly, trialLeft, type Nudge, type PlusKey, type Ready } from './plus.ts';
import { PROGS, progFree, progOk } from './proglib.ts';
import { PHOTOS } from './progress.ts';
import { REC_FREE, forme, recOk } from './recipes.ts';
import { monthDeep, reviewMonth } from './review.ts';
import { confettiHTML, loadTxt } from './session.ts';
import { ic, showSheet } from './ui.ts';
/* Forme · plusoffer.ts (v0.10.320) : les écrans de Forme+. La logique (qui l'a, quand un écran vient de lui-même, ce que le coach a fait) est dans plus.ts.
   - `openOffer` : la page d'offre, en plein écran. Un titre pour cette personne, un exemple tiré de ses séances, deux colonnes, le prix, le risque nul ; puis le détail, ce qui reste gratuit, trois questions.
   - `openAsk` : la petite feuille d'une fonction fermée. `openHi` : fin de l'inscription. `openMonthEnd` : fin des jours offerts. `openNow` : ce qui vient de s'ouvrir. `openPlusTrial`, `openPlusMine`, `openPlusStop`.
   Règles : la croix et le bouton sont là dès le début ; « Pas maintenant » est neutre ; ni compte à rebours, ni avis, ni prix barré, ni chiffre de résultat ; rien sur le corps ni le poids.
   Un chiffre affiché sort toujours des séances de la personne ou des listes de l'app. Un exemple inventé porte le mot « Exemple ».
   Plein écran : la feuille habituelle (Retour, Échap, focus, croix, geste), agrandie par le CSS dès qu'elle contient .po-full. */

const kid = () => isMinor(profileOf());
const GROUPS: [string, string][] = [['train', 'S\'entraîner'], ['food', 'Manger'], ['look', 'Voir ses progrès']];
/** Les fonctions les plus utiles à cette personne, selon son objectif. Une clé inconnue (pas encore là, ou retirée à cet âge) est sautée. */
const FOR: Record<string, string[]> = {
  muscle: ['coach', 'focus', 'programs', 'session', 'menu', 'unblock', 'curves', 'month'],
  strength: ['coach', 'cycle', 'unblock', 'curves', 'programs', 'session', 'month'],
  fat: ['coach', 'menu', 'session', 'left', 'kcal', 'recipes', 'circuits'],
  fit: ['coach', 'session', 'circuits', 'programs', 'away', 'recipes', 'month'],
};
const goalNow = () => S.settings.goal || S.settings.profile?.goal || '';
/** Ce qu'on ne met pas en avant quand les charges sont tenues (grossesse, zone à ménager, convalescence…) ; malade ou un signe d'alerte : aucune séance non plus ; enceinte ou après une naissance : ni calories ni dépense. */
const notNowK = () => (!plusHealth() ? [] : ['coach', 'unblock', 'cycle', 'level', 'focus', 'circuits', ...(sickOn() || mamaAlert() ? ['session', 'away', 'programs'] : []), ...(mamaMode() ? ['kcal', 'spend'] : [])]);
export const plusBest = (n = 4) => { const L = plusList(), no = notNowK(); return [...new Set([...(FOR[goalNow()] || FOR.muscle), ...(no.length ? ['menu', 'recipes', 'curves', 'month'] : [])])].filter((k) => !no.includes(k)).map((k) => L.find((x) => x.k === k)).filter(Boolean).slice(0, n) as typeof PLUS; };
/** De la musculation au programme, ou déjà faite : sinon (quelqu'un qui ne fait que courir), on ne lui parle pas de ses charges. */
const lifts = () => S.templates.some((t) => t.rotation && t.exercises?.length) || S.sessions.some((s) => s.results?.length);

/* ---------- Morceaux ---------- */

const hero = (mood: string, h: string, p: string, top = '') => `<div class="po-hero"><span class="po-lumi">${lumi(mood, 84, 'bob')}</span>${top}<h3 class="po-h">${h}</h3>${p ? `<p class="po-p">${p}</p>` : ''}</div>`;
const label = (t: string) => `<div class="section-label">${t}</div>`;
/** « Développé couché barre », sans « (secondes) ». */
const nm = (n: string) => tr(n).replace(/ \((secondes|seconds)[^)]*\)/, '');
const amount = (r: Ready, v: { w: number | null; reps: number }) => glue(r.k === 'w' ? loadTxt(v.w, r.bw) : `${v.reps} ${timed(r.name) ? 's' : tr('reps')}`);
/** L'exemple : ce que l'app redemande sans Forme+, et ce que le coach demanderait. Tiré des séances ; sinon inventé, et c'est écrit. */
function caseHTML() {
  const L = coachReady(), r = L[0] || coachDemo(); if (!r) return '';
  const real = L.length > 0, a = amount(r, r), b = amount(r, r.to), more = real ? L.filter((x) => x.k === 'w').length - +(r.k === 'w') : 0;
  const say = !real ? tr('{x} : {a}, toutes les séries réussies. Le coach passe à {b}.', { x: nm(r.name), a, b })
    : r.n > 1 ? tr('{x} : {a}, réussi {n} fois de suite. Le coach passerait à {b}.', { x: nm(r.name), a, n: r.n, b }) : tr('{x} : {a}, réussi la dernière fois. Le coach passerait à {b}.', { x: nm(r.name), a, b });
  return `<section class="po-case">${label(real ? tr('Avec ta dernière séance') : tr('Exemple'))}<p>${say}</p>
    <div class="po-next" aria-hidden="true"><span><small>${tr('Gratuit')}</small><b>${a}</b><em>${tr('comme avant')}</em></span>${ic('chevR')}<span class="on"><small>Forme+</small><b>${b}</b><em>${tr('le coach monte')}</em></span></div>
    ${more > 0 ? `<p class="po-more">${tr(more > 1 ? '{n} autres exercices sont prêts à monter aussi.' : 'Un autre exercice est prêt à monter aussi.', { n: more })}</p>` : ''}</section>`;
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
/** Les deux colonnes : ce qui est pareil d'abord, puis ce que Forme+ ajoute. Une ligne où les deux se vaudraient (peu de recettes pour ce régime) n'y est pas. */
export function plusRows(): [string, string | boolean, string | boolean][] {
  const r = plusTxt('{r}'), f = plusTxt('{f}'), food: [string, string | boolean, string | boolean][] = [...(kid() || mamaMode() ? [] : [['Objectif de calories', tr('De départ'), tr('Ajusté')] as [string, string, string]]), ...(r !== f ? [['Recettes', f, r] as [string, string, string]] : [])];
  const train: [string, string | boolean, string | boolean][] = [['Programmes tout prêts', '3', plusTxt('{n}')], ['Séance sur mesure', false, true]], c = plusTxt('{c}');
  return ([['Séances guidées', true, true], ['Tout ton historique', true, true], ['Santé et sécurité', true, true], ...(mamaMode() ? [] : [['Qui monte tes charges', tr('Toi'), tr('Le coach')]]),
    ...(goalNow() === 'fat' ? [...food, ...train] : [...train, ...food]), ['Circuits guidés', '8', c], ['Courbes de force', tr('3 mois'), tr('Tout')]] as [string, string | boolean, string | boolean][]).slice(0, 8);
}
const colsHTML = () => { const cell = (v: string | boolean) => (v === true ? yes() : v === false ? no() : v); return `<table class="po-vs"><thead><tr><th scope="col"><span class="sr-only">${tr('Fonction')}</span></th><th scope="col">${tr('Gratuit')}</th><th scope="col"><span class="po-pill">Forme+</span></th></tr></thead>
    <tbody>${plusRows().map(([t, a, b]) => `<tr><th scope="row">${tr(t)}</th><td>${cell(a)}</td><td>${cell(b)}</td></tr>`).join('')}</tbody></table>`; };
/** Les deux formules : même taille, même contraste ; l'année choisie d'avance. */
export const plans = (v: string) => { const y = plusYearly(); return `<div class="plus-plans" role="group" aria-label="${tr('Choisir une formule')}">
    ${([['year', 'À l\'année', eur(PLUS_PRICE.year), tr('soit {x} par mois', { x: eur(y.perMonth) })], ['month', 'Au mois', eur(PLUS_PRICE.month), tr('sans engagement')]] as string[][]).map(([k, t, p, s]) =>
    `<button class="plus-plan ${v === k ? 'on' : ''}" data-action="plus-plan" data-v="${k}" aria-pressed="${v === k}"><i class="po-dot" aria-hidden="true">${v === k ? ic('check') : ''}</i><span class="plus-plan-t">${tr(t)}</span><b>${p}</b><small>${s}</small></button>`).join('')}</div>
    <p class="po-save">${tr('À l\'année : −{p} par rapport à 12 mois payés au mois ({t}).', { p: `${y.off}${tr(' %')}`, t: eur(Math.round(PLUS_PRICE.month * 1200) / 100) })}</p>`; };
const testNote = (on = false) => `<p class="note info plus-test">${ic('info')}<span><b>${tr('Rien n\'est encore en vente.')}</b> ${tr(on ? 'Aucun paiement, aucune carte. Tu l\'arrêtes quand tu veux.' : 'Aucun paiement, aucune carte. Un appui l\'active, et tu l\'arrêtes quand tu veux.')}</span></p>`;
const priceHTML = () => `${label(tr('Choisir une formule'))}<div id="plus-plans">${plans(UI.plusPlan || 'year')}</div>${testNote()}<p class="small muted plus-legal">${tr('Si tu arrêtes, rien de ce que tu as fait ne s\'efface. Quand Forme+ sera vraiment en vente, rien ne sera payé sans ton accord.')}</p>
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
const toolList = () => GROUPS.map(([g, t]) => `${label(tr(t))}<div class="plus-mine">${plusList().filter((x) => x.g === g).map(toolRow).join('')}</div>`).join('');
/** Tout ce que Forme+ fait, par thème : replié, à lire si on veut. */
const themes = () => GROUPS.map(([g, t]) => { const L = plusList().filter((x) => x.g === g); return fold(`${tr(t)}<small>${tr('{n} outils', { n: L.length })}</small>`, `<ul class="po-tools">${L.map((f) => `<li><span class="learn-ic">${ic(f.ic)}</span><span class="grow"><b>${tr(f.t)}</b><small>${plusTxt(f.d)}</small></span></li>`).join('')}</ul>`); }).join('');
/** Des faits comptés dans l'app, à la place des avis. */
const facts = () => { const L = [[plusTxt('{n}'), 'programmes'], [plusTxt('{r}'), 'recettes'], [plusTxt('{c}'), 'circuits']]; return `<div class="po-nums">${L.map(([n, t]) => `<span><b>${n}</b><small>${tr(t)}</small></span>`).join('')}</div>`; };
const faq = () => ([['Comment le coach décide ?', 'Avec ce que tu notes en séance : tes séries, tes répétitions et ton ressenti. Tout est réussi en haut de la fourchette, il monte d\'un cran. Deux échecs de suite, il allège : ça, c\'est gratuit aussi. Tout se calcule sur ton téléphone.'],
  ['Et si j\'arrête ?', 'Tu repasses en gratuit tout de suite. Tes séances, ton programme, tes menus et tes photos restent. C\'est toi qui montes tes charges.'],
  ['Est-ce que je vais payer ?', 'Non. Forme+ n\'est pas encore en vente et l\'app ne demande aucune carte. Le jour où il le sera, il te faudra dire oui.']]).map(([q, a]) => fold(tr(q), `<p>${tr(a)}</p>`)).join('');
const put = (title: string, html: string, full = false) => { $('#sheet-title').textContent = title; $('#sheet-body').innerHTML = full ? `<div class="po-full">${html}</div>` : html; showSheet(); };
/** Le bas de l'écran, toujours visible : hors de .po-full, collé par .go-stick. */
const stick = (title: string, html: string, foot: string, full = true) => { $('#sheet-title').textContent = title; $('#sheet-body').innerHTML = `<div class="po${full ? ' po-full' : ''}">${html}</div><div class="go-stick po-foot">${foot}</div>`; showSheet(); };

/* ---------- Écrans ---------- */

/** Le titre : l'endroit d'où elle vient, sinon son objectif. */
function headFor(k: string, from?: Nudge): [string, string] {
  const f = PLUS.find((x) => x.k === k), goal = mamaMode() ? '' : goalNow(), rest = tr(mamaMode() ? 'Forme te guide. Forme+ ajoute des séances sur mesure, des menus et des bilans.' : 'Forme te guide. Forme+ décide pour toi : quand monter, quoi manger, quoi changer.');
  if (from === 'record') { const r = [...S.sessions].reverse().find((s) => s.date === dk() && s.results?.some((x) => x?.record))?.results.find((x) => x?.record); return [tr('Nouveau record !'), r ? tr('{x} : {w}. Avec Forme+, le coach décide de la suite : quand monter, et de combien.', { x: nm(r.name), w: glue(loadTxt(topW(r), !!catalogOf(r.name)?.bw)) }) : rest]; }
  if (from === 'month') { const n = monthDeep(UI.bmM || reviewMonth()).up.length; return [tr('Un bon mois'), tr(n > 1 ? '{n} exercices ont avancé. Avec Forme+, le coach décide de la suite : quand monter, et de combien.' : 'Un exercice a avancé. Avec Forme+, le coach décide de la suite : quand monter, et de combien.', { n })]; }
  const h = f?.g === 'food' ? 'Tes repas, réglés sur ton objectif' : f?.g === 'look' ? 'Tout ton chemin, depuis le début' : ({ muscle: 'Ton coach pour prendre du muscle', strength: 'Ton coach pour gagner en force', fat: 'Ton coach pour tenir ton objectif', fit: 'Ton coach pour garder la forme' } as Record<string, string>)[goal] || 'Ton coach complet';
  return [tr(h), f ? plusTxt(f.d) : rest];
}
/** La page d'offre. from : venue d'elle-même après un bon moment (plus.ts › plusNudge). */
export function openOffer(k: PlusKey | '' = '', from?: Nudge) {
  const [h, p] = headFor(k, from), f = PLUS.find((x) => x.k === k);
  stick('Forme+', `${hero(from ? 'cheer' : 'wink', h, p)}
    ${freeTry() ? `<button class="tinted block plus-back" data-action="plus-back">${tr('Reprendre mes jours offerts')}</button>` : ''}
    ${(f && f.g !== 'train' && seeIt(k)) || caseHTML()}
    ${colsHTML()}
    ${priceHTML()}
    ${label(tr('Tout ce que fait Forme+'))}${facts()}<div class="po-folds">${themes()}</div>
    <div class="po-folds">${freeFold()}</div>
    ${label(tr('Trois questions'))}<div class="po-folds">${faq()}</div>`, goBtn('Activer Forme+') + notNow());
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
const STOPS = () => [...(mamaMode() || !lifts() ? [] : [tr('Le coach qui monte tes charges : c\'est toi qui les montes')]), tr('Les nouvelles séances sur mesure, les nouveaux menus et cycles'), ...(kid() || mamaMode() ? [] : [tr('Les calories ajustées avec ta balance')])];
const STAYS = () => [tr('Ton programme, tes séances guidées et tout ton historique'), tr('Ce que tu as commencé : programme, cycle, menus, photos'), tr('Tout ce qui touche à ta santé et à ta sécurité')];
const stopStay = () => `<div class="po-two"><div>${label(tr('Ce qui s\'arrête'))}${ticks(STOPS(), 'minus')}</div><div>${label(tr('Ce qui reste'))}${ticks(STAYS())}</div></div>`;
/** Fin des jours offerts, une fois : ce que le mois a donné, ce qui change. Deux boutons de même taille. */
export function openMonthEnd() {
  const t = S.settings.plus?.trial || addDays(dk(), -TRIAL_DAYS), d = coachDid(t, addDays(t, TRIAL_DAYS - 1));
  const [h, p] = d.ups > 1 ? [tr('Le coach a décidé {n} hausses pour toi', { n: nf(d.ups) }), tr('Tes {n} jours offerts sont finis. Tu continues gratuitement, et tout ce que tu as fait reste.', { n: TRIAL_DAYS })]
    : d.sessions ? [tr('Tes {n} jours offerts sont finis', { n: TRIAL_DAYS }), d.ups ? tr('Le coach a décidé une hausse pour toi. Tu continues gratuitement, et tout ce que tu as fait reste.') : d.ex.length ? tr('Tu as monté tes charges toi-même, et ça continue gratuitement. Tout ce que tu as fait reste.') : tr('Le coach n\'a rien fait monter ce mois-ci. Ça arrive, et tes séances comptent quand même.')]
      : [tr('Tes {n} jours offerts sont finis', { n: TRIAL_DAYS }), d.runs ? tr(d.runs > 1 ? 'Tu as fait {n} séances de cardio. Le cardio guidé et les sorties restent gratuits, et tout ce que tu as fait reste.' : 'Tu as fait une séance de cardio. Le cardio guidé et les sorties restent gratuits, et tout ce que tu as fait reste.', { n: nf(d.runs) }) : tr('Ton programme t\'attend, gratuitement. Reprends quand tu veux.')];
  stick(tr('Ton mois avec Forme+'), `${hero(d.ups ? 'cheer' : 'happy', h, p)}${didTiles(d)}${didList(d)}${stopStay()}
    <p class="small muted plus-legal">${tr('Garder Forme+ : 0 € pour l\'instant, sans carte. Rien ne sera payé sans ton accord.')}</p>
    <button class="plain block po-det" data-action="plus-all">${tr('Voir le détail et les prix')}</button>`,
  `<div class="po-pair"><button class="primary po-go" data-action="plus-start">${tr('Garder Forme+')}</button><button class="tinted" data-action="plus-no">${tr('Continuer en gratuit')}</button></div>`);
}
/** Juste après l'activation : par quoi commencer. */
export function openNow() {
  stick('Forme+', `${hero('cheer', tr('Forme+ est actif'), tr(trialLeft() > 0 ? 'Aucun paiement, aucune carte. Tu gardes tout, même après tes jours offerts.' : 'Aucun paiement, aucune carte. Voilà ce qui vient de s\'ouvrir.'))}
    ${label(tr('Pour commencer'))}<div class="plus-mine po-start">${plusBest(4).map(toolRow).join('')}</div>
    <div class="po-folds">${fold(tr('Tout ce que fait Forme+'), toolList())}</div>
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
  const none = d?.ups || plusHealth() ? '' : tr(d?.sessions ? 'Le coach n\'a encore rien fait monter. Il monte quand tes séries sont réussies en entier.' : d?.runs ? 'Le coach monte les charges de musculation, dès ta première séance. Le cardio guidé avance tout seul, et reste gratuit.' : 'Le coach commence après ta prochaine séance.');
  const html = `<div class="plus-top">${lumi('cheer', 74)}<div><b>${tr('Forme+ t\'est offert')}${tr(' :')} ${leftTxt(n)}</b><p>${tr('Sans carte. Ensuite, tu repasses tout seul en gratuit, et tout ce que tu as fait reste.')}</p></div></div>
    ${left ? `<div class="po-bar" role="img" aria-label="${tr('Jour {a} sur {b}', { a: day, b: TRIAL_DAYS })}"><i style="width:${Math.round((day / TRIAL_DAYS) * 100)}%"></i></div><p class="po-day">${tr('Jour {a} sur {b}', { a: day, b: TRIAL_DAYS })}</p>` : ''}
    ${got || none ? label(tr('Ton mois avec le coach')) : ''}${got}${none ? `<p class="po-none">${none}</p>` : ''}
    ${un.length ? `${label(tr('Pas encore essayé'))}<div class="plus-mine">${un.map(toolRow).join('')}</div>` : ''}
    <div class="po-folds">${fold(tr('Tout ce qui est ouvert'), toolList())}${fold(tr('Ce qui changera après l\'essai'), vsList(), 'plus-then')}${freeFold()}</div>
    ${left ? `<button class="plain block plus-try" data-action="plus-free">${tr('Essayer la version gratuite')}</button>` : ''}
    ${kid() ? '' : priceHTML()}`;
  if (kid()) put('Forme+', html); else stick('Forme+', html, goBtn('Garder Forme+'), false);
}
/** Abonnée : ce qu'on a, changer de formule, arrêter. */
export function openPlusMine() {
  const p: any = S.settings.plus || {}, d = p.since ? coachDid(p.since) : null, got = d ? didTiles(d) + didList(d) : '';
  put('Forme+', `<div class="plus-top">${lumi('cheer', 74)}<div><b>${tr('Forme+ est actif')}</b><p>${p.since ? `${tr('Depuis le {d}', { d: fmtDate(p.since, { day: 'numeric', month: 'long', year: 'numeric' }) })}<br>` : ''}${tr(p.plan === 'month' ? 'Formule au mois' : 'Formule à l\'année')}</p></div></div>
    ${testNote(true)}
    ${got ? label(tr('Depuis que tu as Forme+')) + got : ''}
    ${toolList()}
    ${label(tr('Ma formule'))}
    <div id="plus-plans">${plans(p.plan === 'month' ? 'month' : 'year')}</div>
    <button class="plain block" data-action="plus-stop">${tr('Arrêter Forme+')}</button>`);
}
/** Avant d'arrêter : ce qui s'arrête, ce qui reste. Un seul écran, aucun détour, deux boutons de même taille. */
export function openPlusStop() {
  const left = trialLeft() > 0;
  stick(tr('Arrêter Forme+ ?'), `${left ? `<p class="po-p">${tr('Tout ce que tu as déjà fait reste : tes séances, ton programme, ton cycle en cours, tes menus et tes photos.')}</p>` : ''}
    <p class="po-p">${tr(left ? 'Il te reste tes jours offerts : le coach continue jusque-là. Ensuite, c\'est toi qui montes tes charges.' : 'Tu repasses en gratuit tout de suite. Tu peux le réactiver quand tu veux.')}</p>
    ${left ? '' : stopStay()}`, `<div class="po-pair"><button class="primary" data-action="plus-stop-ok">${tr('Arrêter Forme+')}</button><button class="tinted" data-action="plus-open">${tr('Le garder')}</button></div>`, false);
}
