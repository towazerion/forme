import { progN } from './proglib.ts';
import { $, S, UI, addDays, daysBetween, dk, fmtDate, save } from './core.ts';
import { careZones, sickOn } from './care.ts';
import { lumi } from './home.ts';
import { getLang, tr } from './i18n.ts';
import { foodLow } from './foodlog.ts';
import { mamaAlert, mamaMode, mamaQuiet } from './mama.ts';
import { inSess } from './pace.ts';
import { isMinor, levelUpState, profileOf } from './plan.ts';
import { REC_FREE, forme, recOk } from './recipes.ts';
import { RECIPES } from './content.ts';
import { circuitList } from './circuits.ts';
import { render } from './render.ts';
import { buzz, closeSheet, ic, showSheet, toast } from './ui.ts';
/* Forme · plus.ts (v0.10.311, partage revu en 0.10.315) : Forme+, l'abonnement.
   Forme (gratuit) = un bon carnet guidé : la séance, la dernière fois, les repas, l'historique. Forme+ = le coach qui décide : quand monter, de combien, quoi manger, quoi changer.
   Pour l'instant c'est un essai de l'app : un appui l'active, un autre l'arrête, aucun paiement n'existe et c'est écrit à l'écran.
   - 30 jours offerts à tous (0.10.316 ; 14 avant : les calories ajustées et « Ta vraie dépense » arrivaient après la fin) (`trialStart`), sans carte, puis retour tout seul au gratuit.
   - `plusOn()` est le SEUL endroit qui dit si la personne a Forme+ (abonnée ou en essai) : un vrai paiement (magasins d'apps, serveur) se branchera ici. `paid()` : abonnée.
   - `plusAsk(clé, faire)` se pose sur l'action FINALE d'une fonction Forme+ (jamais sur l'ouverture : on peut toujours regarder).
   - Les hausses de charge passent toutes par `nextPrescription` (session.ts) : un seul verrou.
   - Ce qui est commencé continue sans Forme+ (programme pris, cycle lancé, menu fait) : rien n'est effacé ni caché, seuls les nouveaux départs demandent Forme+.
   - Jamais dans Forme+ : la santé et la sécurité (alléger, reprendre, ménager, alertes de poids et de repas), le social, le niveau, la série, l'historique, les données et leur export.
   - L'offre ne se montre jamais d'elle-même : on touche une fonction Forme+, sa ligne dans Profil, la ligne à la fin de la première présentation, ou l'annonce de fin d'essai (`trialCard`).
     Jamais en séance, enceinte ou après une naissance, malade, ou une zone à ménager.
   S.settings.plus = { on, plan: 'year' | 'month', since: jour du premier départ, at: heure du dernier changement (fusion entre appareils), trial: premier jour offert (le plus ancien gagne) }. */

export type PlusKey = 'coach' | 'unblock' | 'session' | 'away' | 'cycle' | 'programs' | 'level' | 'circuits' | 'kcal' | 'phrase' | 'left' | 'menu' | 'recipes' | 'spend' | 'curves' | 'muscles' | 'month' | 'year' | 'photos';
export const PLUS_PRICE = { month: 7.99, year: 39.99 };
export const TRIAL_DAYS = 30;
/** Dans l'ordre de l'écran. s : en une ligne (listes) ; d : en une phrase (l'offre ouverte depuis cette fonction) ; a : l'action qui l'ouvre. */
export const PLUS: { k: PlusKey; g: 'train' | 'food' | 'look'; ic: string; t: string; s: string; d: string; a: [string, Record<string, string>?] }[] = [
  { k: 'coach', g: 'train', ic: 'up', t: 'Le coach monte tes charges', s: 'Quand, de combien, et pourquoi', d: 'Après chaque séance, il décide quand monter, de combien, et te dit pourquoi.', a: ['goto', { tab: 'home' }] },
  { k: 'unblock', g: 'train', ic: 'swap', t: 'Débloquer un exercice', s: 'Alléger, changer ou relancer', d: 'Un exercice n\'avance plus : le coach allège, change ou relance, en un appui.', a: ['goto', { tab: 'progress', p: 'strength' }] },
  { k: 'session', g: 'train', ic: 'zap', t: 'Séance sur mesure', s: 'Selon ton temps et tes muscles du jour', d: 'Ton temps, tes muscles du jour, ton matériel : la séance est prête, avec tes charges.', a: ['sm-open'] },
  { k: 'away', g: 'train', ic: 'home', t: 'La même séance ailleurs', s: 'Adaptée à la maison ou à l\'hôtel', d: 'Ta séance du jour, adaptée à ce que tu as chez toi ou à l\'hôtel.', a: ['away-open'] },
  { k: 'cycle', g: 'train', ic: 'activity', t: 'Cycles de 8 et 12 semaines', s: 'Volume, force, puis une semaine légère', d: 'Volume, force, puis une semaine légère : ta force est comparée au début et à la fin.', a: ['period-open'] },
  { k: 'programs', g: 'train', ic: 'dumbbell', t: 'Tous les programmes', s: '{n} au lieu de 3, pour tous les niveaux', d: 'Les {n} programmes tout prêts. 3 restent gratuits : salle, maison et sans matériel.', a: ['pl-list'] },
  { k: 'level', g: 'train', ic: 'flag', t: 'Le niveau suivant', s: 'Ton programme grandit avec toi', d: 'Quand tu es prêt, ton programme passe au niveau suivant : plus de séries, d\'autres exercices.', a: ['prog-go'] },
  { k: 'circuits', g: 'train', ic: 'clock', t: 'Tous les circuits', s: '{c} au lieu de 8', d: 'Les {c} circuits guidés : intense, abdos, fessiers, haltères, kettlebell. 8 restent gratuits.', a: ['ci-list'] },
  { k: 'kcal', g: 'food', ic: 'scale', t: 'Calories ajustées', s: 'Après 2 à 3 semaines de pesées', d: 'Quand ton poids ne suit plus le plan, le coach te dit de combien changer tes calories. Tu valides.', a: ['goto', { tab: 'food' }] },
  { k: 'phrase', g: 'food', ic: 'chat', t: 'Un repas en une phrase', s: '« 2 œufs, 80 g de riz, une pomme »', d: 'Écris tout ton repas d\'un coup : il est compté en un appui.', a: ['meal-add'] },
  { k: 'left', g: 'food', ic: 'food', t: 'Que manger maintenant ?', s: 'Des idées avec ce qu\'il te reste', d: 'Des idées qui tombent juste dans les calories et les protéines qu\'il te reste.', a: ['lf-open'] },
  { k: 'menu', g: 'food', ic: 'calendar', t: 'Menu de la semaine', s: 'Selon ton objectif, avec les courses', d: 'Tes repas de la semaine selon ton objectif et ton régime, et la liste de courses.', a: ['wm-open'] },
  { k: 'recipes', g: 'food', ic: 'bulb', t: 'Toutes les recettes', s: '{r} pour ton régime, au lieu de {f}', d: 'Les {r} recettes de ton régime, avec les étapes et la liste de courses. {f} restent gratuites.', a: ['rc-open'] },
  { k: 'spend', g: 'food', ic: 'flame', t: 'Ta vraie dépense', s: 'Après 3 semaines de repas et de pesées', d: 'Ce que tu dépenses par jour, calculé avec tes repas et ta balance, pas avec une formule.', a: ['sp-open'] },
  { k: 'curves', g: 'look', ic: 'progress', t: 'Tes courbes depuis le début', s: 'Au lieu des 3 derniers mois', d: 'Ta force, exercice par exercice, depuis ta toute première séance.', a: ['goto', { tab: 'progress', p: 'strength' }] },
  { k: 'muscles', g: 'look', ic: 'target', t: 'Muscles à la loupe', s: 'Tes séries sur 4 et 12 semaines', d: 'Tes séries par muscle sur 4 et 12 semaines. En mode avancé, un objectif pour chacun.', a: ['goto', { tab: 'progress', p: 'muscles' }] },
  { k: 'month', g: 'look', ic: 'calendar', t: 'Bilan du mois', s: 'Ce qui monte, ce qui stagne, quoi faire', d: 'Ce qui monte, ce qui stagne, muscle par muscle, et quoi faire le mois prochain.', a: ['bm-open'] },
  { k: 'year', g: 'look', ic: 'trophy', t: 'Bilan de l\'année', s: 'Tes records et tes habitudes en détail', d: 'Ton année en entier : tes records, tes meilleures semaines, tes habitudes.', a: ['by-open'] },
  { k: 'photos', g: 'look', ic: 'camera', t: 'Avant / après', s: 'Deux photos, un curseur', d: 'Deux photos de ton choix, l\'une sur l\'autre, avec un curseur.', a: ['pc-open'] },
];
const GROUPS: [string, string][] = [['train', 'S\'entraîner'], ['food', 'Manger'], ['look', 'Voir ses progrès']];
/** Avant 18 ans, « Ta vraie dépense » ne donne jamais de chiffre (spend.ts) et les conseils de calories sont gratuits (nutritionAdvice) : on ne les promet pas. */
export const plusList = () => PLUS.filter((x) => (!['spend', 'kcal'].includes(x.k) || !isMinor(profileOf())) && (x.k !== 'level' || !!levelUpState()));   // plus de niveau au-dessus : on ne le promet pas
/** L'offre, sujet par sujet : ce que fait Forme+, puis ce que fait Forme. [icône, sujet, Forme+, gratuit] */
export const PLUS_VS: [string, string, string, string][] = [
  ['up', 'Tes charges', 'Le coach décide quand monter, de combien, et te dit pourquoi', 'celles de la dernière fois, c\'est toi qui montes'],
  ['dumbbell', 'Ton programme', 'Il grandit avec toi. Séance sur mesure, cycles, {n} programmes tout prêts', 'un programme sur mesure, 3 tout prêts'],
  ['swap', 'Un exercice qui bloque', 'La solution, en un appui', 'signalé'],
  ['scale', 'Tes calories', 'Ajustées avec ta balance et ta vraie dépense', 'un objectif de départ, et les alertes de santé'],
  ['food', 'Tes repas', 'Tout un repas en une phrase, le menu et les courses, {r} recettes', 'recherche, code-barres, {f} recettes'],
  ['clock', 'Circuits guidés', 'Les {c}', '8'],
  ['progress', 'Tes progrès', 'Courbes depuis le début, muscles à la loupe, bilans, avant / après', 'tout l\'historique, tes records, 3 mois de courbes'],
];
/** Ce que Forme garde gratuit, dit en clair sur l'écran de l'offre. */
export const PLUS_FREE = [
  'Ton programme, tes séances guidées, les remplacements',
  'Alléger quand il faut : reprise, fatigue, blessure, maladie, semaine légère',
  'Le journal des repas, le code-barres et les alertes si tu manges trop peu',
  'Tout ton historique, tes records, ton niveau de force et ta série',
  'Tes amis, les défis et les clubs',
  'Tout ce qui touche à ta santé : cycle, grossesse, blessure, maladie',
  'Ta sauvegarde et l\'export de tes données',
];

export const paid = () => S.settings.plus?.on === true;
/** Jours offerts qui restent (aujourd'hui compris). Une horloge remise à l'heure ne donne jamais plus que l'essai entier. */
export const trialLeft = (today = dk()) => { const t = S.settings.plus?.trial; return t ? Math.min(TRIAL_DAYS, Math.max(0, TRIAL_DAYS - daysBetween(t, today))) : 0; };
/** v0.10.317 · la personne a choisi de voir la version gratuite, à partir de ce jour : une séance d'avant, corrigée depuis, reste comptée par le coach. Aujourd'hui compte toujours, même si l'horloge avançait quand elle a choisi. */
const freeFrom = (today: string) => { const f = S.settings.plusFree; return !!f && (today >= f || today === dk()); };
/** L'essai est en cours, ou n'a pas encore commencé (rien de noté) : dans le doute, on n'enferme personne. */
export const trialOn = (today = dk()) => !paid() && (!S.settings.plus?.trial || (trialLeft(today) > 0 && !freeFrom(today)));
/** v0.10.317 · la version gratuite, essayée pendant les jours offerts : tout se comporte comme après l'essai, et on revient d'un appui. Les jours continuent de compter. */
export const freeTry = (today = dk()) => !paid() && freeFrom(today) && trialLeft(today) > 0;
export const plusOn = (today = dk()) => paid() || trialOn(today);
/** Départ de l'essai, une fois pour toutes : fin de la présentation, première ouverture de la 0.10.315 pour qui est déjà là, compte retrouvé sur un nouveau téléphone. Rend vrai s'il vient de partir.
    Une date un peu dans le futur reste (c'est peut-être CE téléphone qui retarde, et la plus ancienne gagne partout) ; très loin dans le futur, l'horloge était fausse : on repart d'aujourd'hui. */
export function trialStart(today = dk()) {
  const p: any = S.settings.plus, t = p?.trial;
  const late = () => S.sessions.some((s) => s.date > today) || S.weights.some((w) => w.date > today) || Object.keys(S.meals || {}).some((k) => k > today);   // des notes d'après « aujourd'hui » : c'est ce téléphone qui retarde, la date ne bouge pas
  if (!S.onboarded || today < '2026-10-01' || (t && (t <= addDays(today, 60) || late()))) return false;
  S.settings.plus = { on: false, plan: 'year', since: '', at: 0, ...(p || {}), trial: today }; return true;
}
/** 7,99 € / €7.99 */
export const eur = (n: number) => { const t = n.toFixed(2); return getLang() === 'fr' ? `${t.replace('.', ',')} €` : `€${t}`; };
/** Prix par mois de l'offre à l'année, arrondi au centime du dessous, et l'économie en %. */
export const plusYearly = () => ({ perMonth: Math.floor(PLUS_PRICE.year / 12 * 100) / 100, off: Math.floor((1 - PLUS_PRICE.year / (PLUS_PRICE.month * 12)) * 100) });
/** Fin de la première présentation : l'essai offert, en une ligne. Jamais enceinte ou après une naissance ; sans prix, donc à tout âge. */
export const plusHello = (d: any) => !S.onboarded && !paid() && !S.settings.plus?.trial && !['preg', 'post'].includes(d?.cycle);
/** Pas le moment de parler d'abonnement de nous-mêmes. */
export const plusQuiet = () => !!S.active || !!mamaMode() || mamaQuiet() || !!mamaAlert() || !!sickOn() || careZones().length > 0;
/** Petite étiquette à côté d'une fonction, tant qu'on n'est pas abonné (pendant l'essai aussi : on sait ce qui est prêté). */
export const plusTag = (cls = '') => (paid() ? '' : ` <span class="plus-tag ${cls}">Forme+</span>`);

/** Dans une barre à choix étroite : un point au lieu du mot, lu « Forme+ » par le lecteur d'écran. */
export const plusDot = () => (paid() ? '' : `<i class="plus-dot" role="img" aria-label="Forme+"></i>`);
/** Une fonction Forme+ là où le gratuit s'arrête : une ligne discrète, qui mène à l'offre. Rien pendant une séance, avant 18 ans, ni quand ce n'est pas le moment. */
export const plusLine = (k: PlusKey, txt: string, cls = '') => (plusOn() || plusQuiet() || isMinor(profileOf()) ? '' : `<button class="plus-line ${cls}" data-action="plus-see" data-k="${k}"><span class="grow">${txt}</span><span class="plus-tag">Forme+</span>${ic('chevR', 'chev')}</button>`);

let after: null | (() => any) = null;
/** À poser sur l'action finale. Abonné ou en essai : on fait. Sinon : l'offre s'ouvre sur cette fonction, et l'action part toute seule si la personne active Forme+.
    En pleine séance, aucune offre : un mot, et la séance continue. */
export function plusAsk(k: PlusKey, go: () => any) {
  if (plusOn()) { go(); return true; }
  if (inSess()) { toast(tr('Forme+ : à voir après ta séance')); return false; }
  openPlus(k, go); return false;
}
/** v0.10.313 : ce que cette personne voit vraiment, selon son âge, son matériel et son régime. {n} programmes, {c} circuits, {r} recettes dont {f} gratuites. */
export const plusTxt = (t: string) => { const R = /\{[rf]\}/.test(t) ? RECIPES.map(forme).filter(recOk) : []; return tr(t, { n: progN(), c: circuitList().length, r: R.length, f: R.filter((x) => REC_FREE.has(x.id)).length }); };
/** Un sujet : ce que fait Forme+, et ce que Forme fait gratuitement. */
const vsRow = ([i, t, more, free]: any) => `<li class="plus-vs"><span class="learn-ic">${ic(i)}</span><span class="grow"><b>${tr(t)}</b><span class="pv-more">${plusTxt(more)}</span><small>${tr('Gratuit : {x}', { x: plusTxt(free) })}</small></span></li>`;
/** « encore 9 jours », « dernier jour » : aujourd'hui compris. */
const leftTxt = (n = trialLeft()) => tr(n <= 1 ? 'dernier jour' : 'encore {n} jours', { n });
const plans = (v: string) => { const y = plusYearly(); return `<div class="plus-plans" role="group" aria-label="${tr('Choisir une formule')}">
    ${([['year', 'À l\'année', eur(PLUS_PRICE.year), tr('soit {x} par mois', { x: eur(y.perMonth) }), `−${y.off}${tr(' %')}`], ['month', 'Au mois', eur(PLUS_PRICE.month), tr('sans engagement'), '']] as string[][]).map(([k, t, p, s, b]) =>
    `<button class="plus-plan ${v === k ? 'on' : ''}" data-action="plus-plan" data-v="${k}" aria-pressed="${v === k}"><span class="plus-plan-t">${tr(t)}${b ? `<i>${b}</i>` : ''}</span><b>${p}</b><small>${s}</small></button>`).join('')}</div>`; };
const testNote = (on = false) => `<p class="note info plus-test">${ic('info')}<span><b>${tr('Rien n\'est encore en vente.')}</b> ${tr(on ? 'Aucun paiement, aucune carte. Tu l\'arrêtes quand tu veux.' : 'Aucun paiement, aucune carte. Un appui l\'active, et tu l\'arrêtes quand tu veux.')}</span></p>`;

const freeFold = () => `<details class="feel-more plus-free"><summary>${tr('Ce qui reste toujours gratuit')}</summary><ul>${PLUS_FREE.map((x) => `<li>${ic('check')}<span>${tr(x)}</span></li>`).join('')}</ul></details>`;
const vsList = () => `<ul class="plus-list">${PLUS_VS.filter((x) => x[0] !== 'scale' || !isMinor(profileOf())).map(vsRow).join('')}</ul>`;
const toolList = () => GROUPS.map(([g, t]) => `<div class="section-label">${tr(t)}</div><div class="plus-mine">${plusList().filter((x) => x.g === g).map((f) => `<button class="food-row" data-action="${f.a[0]}"${Object.entries(f.a[1] || {}).map(([a, v]) => ` data-${a}="${v}"`).join('')}><span class="learn-ic">${ic(f.ic)}</span><span class="grow"><b>${tr(f.t)}</b><small>${plusTxt(f.s)}</small></span>${ic('chevR', 'chev')}</button>`).join('')}</div>`).join('');
/** Le choix de la formule et le bouton. trial : pendant l'essai offert, on ne fait que garder ce qu'on a. */
const buy = (trial = false) => { const kid = isMinor(profileOf()); return `<div class="section-label">${tr('Choisir une formule')}</div>
    <div id="plus-plans">${plans(UI.plusPlan)}</div>
    ${testNote()}
    ${kid ? `<p class="small muted" style="margin:0 0 12px">${tr('Tu as moins de 18 ans : regarde ça avec un parent.')}</p>` : ''}
    <button class="primary block plus-go" data-action="plus-start"><span>${tr(kid ? 'Un parent est d\'accord : activer' : trial ? 'Garder Forme+' : 'Activer Forme+')}</span><small>${tr('0 € pour l\'instant, sans carte')}</small></button>
    <p class="small muted plus-legal">${tr('Quand Forme+ sera vraiment en vente, rien ne sera payé sans ton accord.')}</p>`; };
/** L'écran de l'offre. k : la fonction qui y mène, montrée en premier. */
export function openPlus(k: PlusKey | '' = '', go: null | (() => any) = null) {
  after = go;
  if (paid()) return openPlusMine();
  UI.plusPlan = UI.plusPlan || 'year'; UI.plusFrom = k;
  if (trialOn()) return openPlusTrial();
  const f = PLUS.find((x) => x.k === k);
  $('#sheet-title').textContent = 'Forme+';
  $('#sheet-body').innerHTML = `<div class="plus-top">${lumi('wink', 74)}<div><b>${tr(f ? f.t : 'Ton coach complet')}</b><p>${plusTxt(f ? f.d : 'Forme te guide. Forme+ décide pour toi : quand monter, quoi manger, quoi changer.')}</p></div></div>
    ${freeTry() ? `<button class="tinted block plus-back" data-action="plus-back">${tr('Reprendre mes jours offerts')}</button>` : ''}
    ${f ? `<p class="plus-also">${tr('Et avec Forme+ :')}</p>` : ''}${vsList()}${freeFold()}${buy()}`;
  showSheet();
}
/** Pendant l'essai offert : les outils d'abord, ce qui changera ensuite, puis comment garder Forme+. */
function openPlusTrial() {
  const n = trialLeft() || TRIAL_DAYS;
  $('#sheet-title').textContent = 'Forme+';
  $('#sheet-body').innerHTML = `<div class="plus-top">${lumi('cheer', 74)}<div><b>${tr('Forme+ t\'est offert')}${tr(' :')} ${leftTxt(n)}</b><p>${tr('Sans carte. Ensuite, tu repasses tout seul en gratuit, et tout ce que tu as fait reste.')}</p></div></div>
    ${trialLeft() ? `<button class="plain block plus-try" data-action="plus-free">${tr('Essayer la version gratuite')}</button>` : ''}
    ${toolList()}
    <details class="feel-more plus-free plus-then"><summary>${tr('Ce qui changera après l\'essai')}</summary>${vsList()}</details>${freeFold()}${isMinor(profileOf()) ? '' : buy(true)}`;
  showSheet();
}
/** Abonné : ce qu'on a, changer de formule, arrêter. */
export function openPlusMine() {
  const p: any = S.settings.plus || {};
  $('#sheet-title').textContent = 'Forme+';
  $('#sheet-body').innerHTML = `<div class="plus-top">${lumi('cheer', 74)}<div><b>${tr('Forme+ est actif')}</b><p>${p.since ? `${tr('Depuis le {d}', { d: fmtDate(p.since, { day: 'numeric', month: 'long', year: 'numeric' }) })}<br>` : ''}${tr(p.plan === 'month' ? 'Formule au mois' : 'Formule à l\'année')}</p></div></div>
    ${testNote(true)}
    ${toolList()}
    <div class="section-label">${tr('Ma formule')}</div>
    <div id="plus-plans">${plans(p.plan === 'month' ? 'month' : 'year')}</div>
    <button class="plain block" data-action="plus-stop">${tr('Arrêter Forme+')}</button>`;
  showSheet();
}
/** Avant d'arrêter : ce qui reste, en clair. Un seul écran, aucun détour. */
function openPlusStop() {
  $('#sheet-title').textContent = tr('Arrêter Forme+ ?');
  $('#sheet-body').innerHTML = `<p>${tr('Tout ce que tu as déjà fait reste : tes séances, ton programme, ton cycle en cours, tes menus et tes photos.')}</p>
    <p class="muted" style="margin:10px 0 18px">${tr(trialLeft() > 0 ? 'Il te reste tes jours offerts : le coach continue jusque-là. Ensuite, c\'est toi qui montes tes charges.' : isMinor(profileOf()) ? 'Mais le coach ne montera plus tes charges : c\'est toi qui décides. Tu peux le réactiver quand tu veux.' : 'Mais le coach ne montera plus tes charges et n\'ajustera plus tes calories : c\'est toi qui décides. Tu peux le réactiver quand tu veux.')}</p>
    <button class="primary block" data-action="plus-stop-ok">${tr('Arrêter Forme+')}</button>
    <button class="plain block" data-action="plus-open">${tr('Le garder')}</button>`;
  showSheet();
}
const seenIt = () => { S.settings.plusSeen = trialLeft() ? 'soon' : 'end'; save(); };
function setPlus(on: boolean, plan?: string) {
  const p: any = S.settings.plus || {};
  S.settings.plus = { ...(p.trial ? { trial: p.trial } : {}), on, plan: (plan || p.plan) === 'month' ? 'month' : 'year', since: on && !p.on ? dk() : p.since || dk(), at: Math.max(Date.now(), (+p.at || 0) + 1) };
  delete S.settings.plusFree; save();
}
/** Rangé à part de `plus`, sans toucher sa date : regarder la version gratuite ne doit jamais effacer un abonnement pris sur un autre appareil. S'abonner ou arrêter y met fin (setPlus) ; « Tout effacer » aussi. */
function setFree(free: boolean) { if (free) S.settings.plusFree = dk(); else delete S.settings.plusFree; save(); }
/** La ligne du Profil : une entrée, pas une publicité. Moins de 18 ans : elle n'y est plus après l'essai (l'écran reste accessible depuis une fonction ou la loupe). */
export const plusRowHTML = () => (!plusOn() && !freeTry() && isMinor(profileOf()) ? '' : `<button class="card plus-card ${plusOn() ? 'on' : ''}" data-action="plus-open"><span class="plus-badge">+</span><span class="grow"><b>Forme+</b><small>${paid() ? tr('Actif : ton coach complet') : trialOn() ? `${tr('Offert')}${tr(' :')} ${leftTxt(trialLeft() || TRIAL_DAYS)}` : freeTry() ? tr('Tu essaies la version gratuite') : tr('Le coach qui décide avec toi')}</small></span>${ic('chevR', 'chev')}</button>`);
/** Accueil : l'essai se termine dans trois jours ou moins, puis il est fini. Chacune une fois, fermée d'un geste, jamais quand ce n'est pas le moment ; sans prix. */
export function trialCard(today = dk()) {
  const t = S.settings.plus?.trial, n = trialLeft(today), seen = S.settings.plusSeen; if (!t || paid() || freeFrom(today) || !S.onboarded || plusQuiet() || foodLow(today)) return '';
  const end = n === 0; if (end ? seen === 'end' || daysBetween(t, today) > TRIAL_DAYS + 30 : n > 3 || !!seen) return '';
  // avant 18 ans, Forme+ n'est jamais proposé d'office : seulement ce qui change dans ses séances
  if (isMinor(profileOf())) return !end ? '' : `<div class="card soft plus-end">${lumi('happy', 48)}<span class="grow"><b>${tr('Tes charges, c\'est toi qui les montes')}</b><small>${tr('Elles ne montent plus toutes seules. Tout ce que tu as fait reste.')}</small>
    <span class="pe-b"><button class="plain" data-action="plus-seen">${tr('D\'accord')}</button></span></span></div>`;
  return `<div class="card soft plus-end">${lumi(end ? 'happy' : 'wink', 48)}<span class="grow"><b>${end ? tr('Tes {n} jours de Forme+ sont finis', { n: TRIAL_DAYS }) : `${tr('Forme+ offert')}${tr(' :')} ${leftTxt(n)}`}</b><small>${tr(end ? 'Tu continues gratuitement, et tout ce que tu as fait reste. Tes charges ne montent plus toutes seules : c\'est toi qui les montes.' : 'Ensuite, tu repasses en gratuit : c\'est toi qui monteras tes charges. Rien ne s\'efface.')}</small>
    <span class="pe-b"><button class="tinted" data-action="plus-see" data-seen="1">${tr('Voir Forme+')}</button><button class="plain" data-action="plus-seen">${tr('D\'accord')}</button></span></span></div>`;
}

export const ACTIONS_PLUS: Record<string, (el: any) => any> = {
  'plus-open': () => openPlus((UI.plusFrom = '')),
  // une ligne « Forme+ » dans un écran (k : la fonction), ou l'annonce de fin d'essai (seen : elle ne revient pas)
  'plus-see': (el) => { if (el.dataset.seen) { seenIt(); render(); } openPlus((el.dataset.k || '') as PlusKey, ['unblock', 'kcal', 'level'].includes(el.dataset.k) ? () => {} : null); },   // activé d'ici : on retrouve l'écran, déjà redessiné
  'plus-seen': () => { seenIt(); buzz(6); render(); },
  'plus-plan': (el) => {
    const v = el.dataset.v === 'month' ? 'month' : 'year', same = paid() ? S.settings.plus!.plan === v : UI.plusPlan === v; if (same) return;
    buzz(6); if (paid()) { setPlus(true, v); toast(tr(v === 'month' ? 'Formule au mois' : 'Formule à l\'année')); } UI.plusPlan = v;
    const b = $('#plus-plans'); if (b) { b.innerHTML = plans(v); (b.querySelector?.(`[data-v="${v}"]`) as any)?.focus?.({ preventScroll: true }); }
  },
  'plus-start': () => {
    if (paid()) return; const go = after; after = null;
    setPlus(true, UI.plusPlan); buzz(20); closeSheet(); if (!inSess()) render();
    toast(tr('Forme+ est actif. Aucun paiement.'));
    if (go) setTimeout(go, 260);   // la feuille se ferme d'abord : la fonction demandée s'ouvre toute seule
    else setTimeout(() => openPlusMine(), 260);
  },
  // pendant les jours offerts : voir la version gratuite, puis revenir (et ouvrir la fonction demandée, s'il y en avait une)
  'plus-free': () => { if (!trialOn() || !trialLeft()) return; setFree(true); buzz(10); closeSheet(); if (!inSess()) render(); toast(tr('Version gratuite. Pour revenir : Profil › Forme+'), () => { setFree(false); if (!inSess()) render(); }); },
  'plus-back': () => { if (!freeTry()) return; const go = after; after = null; setFree(false); buzz(10); closeSheet(); if (!inSess()) render(); toast(`${tr('Forme+ t\'est offert')}${tr(' :')} ${leftTxt()}`); if (go) setTimeout(go, 260); },
  'plus-stop': () => openPlusStop(),
  'plus-stop-ok': () => { if (!trialLeft()) S.settings.plusSeen = 'end'; setPlus(false); UI.plusPlan = S.settings.plus.plan; buzz(10); closeSheet(); if (!inSess()) render(); toast(tr(trialOn() ? 'Forme+ est arrêté. Il te reste tes jours offerts.' : 'Forme+ est arrêté. Tout ce que tu as fait reste.'), () => { setPlus(true); if (!inSess()) render(); }); },
};
