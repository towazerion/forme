import { progN } from './proglib.ts';
import { $, S, UI, dk, fmtDate, save } from './core.ts';
import { lumi } from './home.ts';
import { getLang, tr } from './i18n.ts';
import { inSess } from './pace.ts';
import { isMinor, profileOf } from './plan.ts';
import { render } from './render.ts';
import { buzz, closeSheet, ic, showSheet, toast } from './ui.ts';
/* Forme · plus.ts (v0.10.311) : Forme+, l'abonnement.
   Pour l'instant c'est un essai de l'app : un appui l'active, un autre l'arrête, aucun paiement n'existe et c'est écrit à l'écran.
   - `plusOn()` est le SEUL endroit qui dit si la personne est abonnée : un vrai paiement (magasins d'apps, serveur) se branchera ici.
   - `plusAsk(clé, faire)` se pose sur l'action FINALE d'une fonction Forme+ (jamais sur l'ouverture : on peut toujours regarder).
   - Ce qui est commencé continue sans Forme+ (programme pris, cycle lancé, menu fait) : rien n'est effacé ni caché, seuls les nouveaux départs demandent Forme+.
   - Jamais dans Forme+ : la santé et la sécurité, les charges automatiques, le social, le niveau, la série, les données et leur export.
   - L'offre ne se montre jamais d'elle-même : on touche une fonction Forme+, sa ligne dans Profil, ou la ligne discrète à la fin de la première présentation (`plusHello`).
   S.settings.plus = { on, plan: 'year' | 'month', since: jour du premier départ, at: heure du dernier changement (fusion entre appareils) }. */

export type PlusKey = 'session' | 'cycle' | 'programs' | 'muscles' | 'left' | 'menu' | 'spend' | 'month' | 'year' | 'photos';
export const PLUS_PRICE = { month: 7.99, year: 39.99 };
/** Dans l'ordre de l'écran. s : en une ligne (listes) ; d : en une phrase (l'offre ouverte depuis cette fonction) ; a : l'action qui l'ouvre. */
export const PLUS: { k: PlusKey; g: 'train' | 'food' | 'look'; ic: string; t: string; s: string; d: string; a: [string, Record<string, string>?] }[] = [
  { k: 'session', g: 'train', ic: 'zap', t: 'Séance sur mesure', s: 'Selon ton temps et tes muscles du jour', d: 'Ton temps, tes muscles du jour, ton matériel : la séance est prête, avec tes charges.', a: ['sm-open'] },
  { k: 'cycle', g: 'train', ic: 'activity', t: 'Cycles de 8 et 12 semaines', s: 'Volume, force, puis une semaine légère', d: 'Volume, force, puis une semaine légère : ta force est comparée au début et à la fin.', a: ['period-open'] },
  { k: 'programs', g: 'train', ic: 'dumbbell', t: 'Tous les programmes', s: '{n} au lieu de 6, pour tous les niveaux', d: 'Les {n} programmes tout prêts. 6 restent gratuits, pour la salle, la maison et sans matériel.', a: ['pl-list'] },
  { k: 'left', g: 'food', ic: 'food', t: 'Que manger maintenant ?', s: 'Des idées avec ce qu\'il te reste', d: 'Des idées qui tombent juste dans les calories et les protéines qu\'il te reste.', a: ['lf-open'] },
  { k: 'menu', g: 'food', ic: 'calendar', t: 'Menu de la semaine', s: 'Selon ton objectif, avec les courses', d: 'Tes repas de la semaine selon ton objectif et ton régime, et la liste de courses.', a: ['wm-open'] },
  { k: 'spend', g: 'food', ic: 'flame', t: 'Ta vraie dépense', s: 'Calculée avec tes repas et ta balance', d: 'Ce que tu dépenses par jour, calculé avec tes repas et ta balance, pas avec une formule.', a: ['sp-open'] },
  { k: 'month', g: 'look', ic: 'progress', t: 'Bilan du mois', s: 'Ce qui monte, ce qui stagne, quoi faire', d: 'Ce qui monte, ce qui stagne, muscle par muscle, et quoi faire le mois prochain.', a: ['bm-open'] },
  { k: 'year', g: 'look', ic: 'trophy', t: 'Bilan de l\'année', s: 'Tes records et tes habitudes en détail', d: 'Ton année en entier : tes records, tes meilleures semaines, tes habitudes.', a: ['by-open'] },
  { k: 'photos', g: 'look', ic: 'camera', t: 'Avant / après', s: 'Deux photos, un curseur', d: 'Deux photos de ton choix, l\'une sur l\'autre, avec un curseur.', a: ['pc-open'] },
  { k: 'muscles', g: 'look', ic: 'target', t: 'Muscles à la loupe', s: 'Tes séries sur 4 et 12 semaines', d: 'Tes séries par muscle sur 4 et 12 semaines. En mode avancé, un objectif pour chacun.', a: ['goto', { tab: 'progress', p: 'muscles' }] },
];
const GROUPS: [string, string][] = [['train', 'S\'entraîner'], ['food', 'Manger'], ['look', 'Voir ses progrès']];
/** Avant 18 ans, « Ta vraie dépense » ne donne jamais de chiffre (spend.ts) : on ne la promet pas. */
export const plusList = () => PLUS.filter((x) => x.k !== 'spend' || !isMinor(profileOf()));
/** Ce que Forme garde gratuit, dit en clair sur l'écran de l'offre. */
export const PLUS_FREE = [
  'Ton programme, tes charges calculées à chaque séance, les remplacements et les semaines légères',
  'Les calories, le code-barres, les recettes et les circuits',
  'Tes records, ton niveau de force, tes courbes et tout ton historique',
  'Tes amis, les défis et les clubs',
  'Tout ce qui touche à ta santé : cycle, grossesse, blessure, maladie',
  'Ta sauvegarde et l\'export de tes données',
];

export const plusOn = () => S.settings.plus?.on === true;
/** 7,99 € / €7.99 */
export const eur = (n: number) => { const t = n.toFixed(2); return getLang() === 'fr' ? `${t.replace('.', ',')} €` : `€${t}`; };
/** Prix par mois de l'offre à l'année, arrondi au centime du dessous, et l'économie en %. */
export const plusYearly = () => ({ perMonth: Math.floor(PLUS_PRICE.year / 12 * 100) / 100, off: Math.floor((1 - PLUS_PRICE.year / (PLUS_PRICE.month * 12)) * 100) });
/** Fin de la première présentation : une ligne discrète, une seule fois. Jamais avant 18 ans (ou sans âge connu), enceinte ou après une naissance. */
export const plusHello = (d: any) => !S.onboarded && !plusOn() && +d?.age >= 18 && !['preg', 'post'].includes(d?.cycle);
/** Petite étiquette à côté d'une fonction, tant qu'on n'est pas abonné. */
export const plusTag = (cls = '') => (plusOn() ? '' : ` <span class="plus-tag ${cls}">Forme+</span>`);

/** Dans une barre à choix étroite : un point au lieu du mot, lu « Forme+ » par le lecteur d'écran. */
export const plusDot = () => (plusOn() ? '' : `<i class="plus-dot" role="img" aria-label="Forme+"></i>`);

let after: null | (() => any) = null;
/** À poser sur l'action finale. Abonné : on fait. Sinon : l'offre s'ouvre sur cette fonction, et l'action part toute seule si la personne active Forme+. */
export function plusAsk(k: PlusKey, go: () => any) {
  if (plusOn()) { go(); return true; }
  openPlus(k, go); return false;
}
/** v0.10.313 : {n} = les programmes que cette personne voit vraiment (avant 16 ans et dès 65 ans, les plus durs n'y sont pas). */
export const plusTxt = (t: string) => tr(t, { n: progN() });
const row = (f) => `<li class="plus-row"><span class="learn-ic">${ic(f.ic)}</span><span class="grow"><b>${tr(f.t)}</b><small>${plusTxt(f.s)}</small></span></li>`;
const plans = (v: string) => { const y = plusYearly(); return `<div class="plus-plans" role="group" aria-label="${tr('Choisir une formule')}">
    ${([['year', 'À l\'année', eur(PLUS_PRICE.year), tr('soit {x} par mois', { x: eur(y.perMonth) }), `−${y.off}${tr(' %')}`], ['month', 'Au mois', eur(PLUS_PRICE.month), tr('sans engagement'), '']] as string[][]).map(([k, t, p, s, b]) =>
    `<button class="plus-plan ${v === k ? 'on' : ''}" data-action="plus-plan" data-v="${k}" aria-pressed="${v === k}"><span class="plus-plan-t">${tr(t)}${b ? `<i>${b}</i>` : ''}</span><b>${p}</b><small>${s}</small></button>`).join('')}</div>`; };
const testNote = (on = false) => `<p class="note info plus-test">${ic('info')}<span><b>${tr('Version d\'essai.')}</b> ${tr(on ? 'Aucun paiement, aucune carte. Tu l\'arrêtes quand tu veux.' : 'Aucun paiement, aucune carte. Un appui l\'active, et tu l\'arrêtes quand tu veux.')}</span></p>`;

/** L'écran de l'offre. k : la fonction qui y mène, montrée en premier. */
export function openPlus(k: PlusKey | '' = '', go: null | (() => any) = null) {
  after = go;
  if (plusOn()) return openPlusMine();
  UI.plusPlan = UI.plusPlan || 'year'; UI.plusFrom = k;
  const f = PLUS.find((x) => x.k === k), kid = isMinor(profileOf());
  $('#sheet-title').textContent = 'Forme+';
  $('#sheet-body').innerHTML = `<div class="plus-top">${lumi('wink', 74)}<div><b>${tr(f ? f.t : 'Va plus loin')}</b><p>${plusTxt(f ? f.d : 'Des outils en plus pour t\'entraîner, manger et suivre tes progrès. Le coach reste gratuit.')}</p></div></div>
    ${f ? `<p class="plus-also">${tr('Et avec Forme+, tu as aussi :')}</p>` : ''}
    ${GROUPS.map(([g, t]) => { const L = plusList().filter((x) => x.g === g && x.k !== k); return L.length ? `<div class="section-label">${tr(t)}</div><ul class="plus-list">${L.map((x) => row(x)).join('')}</ul>` : ''; }).join('')}
    <details class="feel-more plus-free"><summary>${tr('Ce qui reste gratuit')}</summary><ul>${PLUS_FREE.map((x) => `<li>${ic('check')}<span>${tr(x)}</span></li>`).join('')}</ul></details>
    <div class="section-label">${tr('Choisir une formule')}</div>
    <div id="plus-plans">${plans(UI.plusPlan)}</div>
    ${testNote()}
    ${kid ? `<p class="small muted" style="margin:0 0 12px">${tr('Tu as moins de 18 ans : regarde ça avec un parent.')}</p>` : ''}
    <button class="primary block plus-go" data-action="plus-start"><span>${tr(kid ? 'Un parent est d\'accord : activer' : 'Activer Forme+')}</span><small>${tr('0 € pendant l\'essai, sans carte')}</small></button>
    <p class="small muted plus-legal">${tr('Quand Forme+ sera vraiment en vente, rien ne sera payé sans ton accord : cet essai ne t\'engage à rien.')}</p>`;
  showSheet();
}
/** Abonné : ce qu'on a, changer de formule, arrêter. */
export function openPlusMine() {
  const p: any = S.settings.plus || {};
  $('#sheet-title').textContent = 'Forme+';
  $('#sheet-body').innerHTML = `<div class="plus-top">${lumi('cheer', 74)}<div><b>${tr('Forme+ est actif')}</b><p>${p.since ? `${tr('Depuis le {d}', { d: fmtDate(p.since, { day: 'numeric', month: 'long', year: 'numeric' }) })}<br>` : ''}${tr(p.plan === 'month' ? 'Formule au mois' : 'Formule à l\'année')}</p></div></div>
    ${testNote(true)}
    ${GROUPS.map(([g, t]) => `<div class="section-label">${tr(t)}</div><div class="plus-mine">${plusList().filter((x) => x.g === g).map((f) => `<button class="food-row" data-action="${f.a[0]}"${Object.entries(f.a[1] || {}).map(([a, v]) => ` data-${a}="${v}"`).join('')}><span class="learn-ic">${ic(f.ic)}</span><span class="grow"><b>${tr(f.t)}</b><small>${plusTxt(f.s)}</small></span>${ic('chevR', 'chev')}</button>`).join('')}</div>`).join('')}
    <div class="section-label">${tr('Ma formule')}</div>
    <div id="plus-plans">${plans(p.plan === 'month' ? 'month' : 'year')}</div>
    <button class="plain block" data-action="plus-stop">${tr('Arrêter Forme+')}</button>`;
  showSheet();
}
/** Avant d'arrêter : ce qui reste, en clair. Un seul écran, aucun détour. */
function openPlusStop() {
  $('#sheet-title').textContent = tr('Arrêter Forme+ ?');
  $('#sheet-body').innerHTML = `<p>${tr('Tout ce que tu as déjà fait reste : tes séances, ton programme, ton cycle en cours, tes menus et tes photos.')}</p>
    <p class="muted" style="margin:10px 0 18px">${tr('Tu ne pourras plus en lancer de nouveaux avec les outils Forme+. Tu peux le réactiver quand tu veux.')}</p>
    <button class="primary block" data-action="plus-stop-ok">${tr('Arrêter Forme+')}</button>
    <button class="plain block" data-action="plus-open">${tr('Le garder')}</button>`;
  showSheet();
}
function setPlus(on: boolean, plan?: string) {
  const p: any = S.settings.plus || {};
  S.settings.plus = { on, plan: (plan || p.plan) === 'month' ? 'month' : 'year', since: on && !p.on ? dk() : p.since || dk(), at: Math.max(Date.now(), (+p.at || 0) + 1) };
  save();
}
/** La ligne du Profil : une entrée, pas une publicité. Moins de 18 ans : elle n'y est pas (l'écran reste accessible depuis une fonction ou la loupe). */
export const plusRowHTML = () => (!plusOn() && isMinor(profileOf()) ? '' : `<button class="card plus-card ${plusOn() ? 'on' : ''}" data-action="plus-open"><span class="plus-badge">+</span><span class="grow"><b>Forme+</b><small>${tr(plusOn() ? 'Actif : tes outils en plus' : 'Séance sur mesure, menus, bilans')}</small></span>${ic('chevR', 'chev')}</button>`);

export const ACTIONS_PLUS: Record<string, (el: any) => any> = {
  'plus-open': () => openPlus((UI.plusFrom = '')),
  'plus-plan': (el) => {
    const v = el.dataset.v === 'month' ? 'month' : 'year', same = plusOn() ? S.settings.plus.plan === v : UI.plusPlan === v; if (same) return;
    buzz(6); if (plusOn()) { setPlus(true, v); toast(tr(v === 'month' ? 'Formule au mois' : 'Formule à l\'année')); } UI.plusPlan = v;
    const b = $('#plus-plans'); if (b) { b.innerHTML = plans(v); (b.querySelector?.(`[data-v="${v}"]`) as any)?.focus?.({ preventScroll: true }); }
  },
  'plus-start': () => {
    if (plusOn()) return; const go = after; after = null;
    setPlus(true, UI.plusPlan); buzz(20); closeSheet(); if (!inSess()) render();
    toast(tr('Forme+ est actif. Aucun paiement.'));
    if (go) setTimeout(go, 260);   // la feuille se ferme d'abord : la fonction demandée s'ouvre toute seule
    else setTimeout(() => openPlusMine(), 260);
  },
  'plus-stop': () => openPlusStop(),
  'plus-stop-ok': () => { setPlus(false); UI.plusPlan = S.settings.plus.plan; buzz(10); closeSheet(); if (!inSess()) render(); toast(tr('Forme+ est arrêté. Tout ce que tu as fait reste.'), () => { setPlus(true); if (!inSess()) render(); }); },
};
