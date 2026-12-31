import { aimable } from './aim.ts';
import { plusTag } from './plusui.ts';
import { neckShut } from './care.ts';
import { weekBoard } from './amis.ts';
import { isCardio } from './cardio.ts';
import { cloudUser, cloudOn } from './cloud.ts';
import { slotNow } from './home.ts';
import { $, CATALOG, UI, esc, fold, norm, S } from './core.ts';
import { getLang, tr } from './i18n.ts';
import { FICHES, RECIPES, contentOk, loadContent } from './content.ts';
import { CIRCUITS, circOpen } from './circuits.ts';
import { recOpen } from './recipes.ts';
import { ROUTINES } from './mobdata.ts';
import { SKILLS } from './skills.ts';
import { FAQ } from './settings.ts';
import { subOpen } from './main.ts';
import { buzz, ic, showSheet } from './ui.ts';
/* Stedy · find.ts (v0.10.247) : « Chercher dans Stedy ». Une loupe en haut de chaque onglet : écrans et réglages, exercices, recettes, fiches, circuits, questions.
   Tout se passe sur le téléphone, rien n'est envoyé ni retenu.
   [icône, titre, où ça se trouve, data-action, attributs, autres mots (français et anglais, jamais affichés)] */
type Go = [string, string, string, string, Record<string, string>, string];
export const SPOTS: Go[] = [
  ['dumbbell', 'Mon programme', 'Entraînement › Programme', 'prog-go', {}, 'seance modifier changer ajouter exercices split program edit workout ordre reordonner monter descendre rotation dupliquer order reorder ancien'],
  ['target', 'Mes priorités', 'Entraînement › Programme', 'fo-open', {}, 'muscle priorite cibler cible specialiser specialisation carrure en v large epaules dos bras avant bras cou nuque trapezes fessiers jambes mollets abdos posture polyvalent esthetique fonctionnel objectif target priority priorities focus wider v taper arms forearms neck glutes legs calves aesthetic functional'],
  ['dumbbell', 'Programmes tout prêts', 'Entraînement › Programme', 'pl-list', {}, 'modele full body ppl push pull legs upper lower 5x5 stronglifts force template ready made'],
  ['swap', 'Superset, drop set, techniques', 'Profil › Réglages › Pendant la séance', 'find-set', { k: 'session' }, 'superset superserie bi set biset dropset degressive rest pause top set amrap mode avance advanced enchainer circuit supersets'],
  ['history', 'Semaine légère', 'Accueil', 'deload-ask', {}, 'decharge deload repos fatigue legere light week'],
  ['swap', 'Autre séance', 'Entraînement', 'other-session', {}, 'choisir changer different workout'],
  ['dumbbell', 'Entraînement', 'Accueil', 'train-go', { v: '0' }, 'seances programme lancer demarrer semaine express courte training workouts start short'],
  ['search', 'Exercices en 3D', 'Entraînement › Exercices', 'train-go', { v: '2' }, 'demo mouvement demonstration bibliotheque comment faire exercise library how to'],
  ['home', 'Chez moi, en voyage', 'Entraînement › Autre séance', 'away-open', {}, 'salle fermee maison hotel voyage vacances materiel travel hotel home'],
  ['plus', 'Séance libre', 'Entraînement › Autre séance', 'other-session', {}, 'vide improviser freestyle empty'],
  ['history', 'Ajouter une séance passée', 'Progrès › Historique', 'he-past', {}, 'oubliee oublie rattraper past forgotten log'],
  ['history', 'Séances sans l\'app', 'Entraînement › Autre séance', 'off-open', {}, 'entraine sans telephone oublie carnet vacances noter charges progres mettre a jour ajuster trained without phone offline notebook update loads'],
  ['history', 'Corriger ou supprimer une séance', 'Progrès › Historique', 'hist-go', {}, 'modifier effacer erreur anciennes seances historique passee passees edit delete history past fix'],
  ['clock', 'Mon rythme', 'Entraînement › Programme', 'rhythm-open', {}, 'duree frequence temps par seance nombre de seances par semaine minutes rythme plus court plus long length duration frequency how long how many workouts per week pace schedule'],
  ['calendar', 'Mes jours et rappels', 'Entraînement › Programme', 'days-open', {}, 'a venir prochaines seances semaine upcoming next planning repos semaine lundi schedule days rest jours agenda calendrier'],
  ['sun', 'Je pars quelques jours', 'Mes jours et rappels', 'days-open', {}, 'vacances pause serie absence holiday vacation away streak'],
  ['sliders', 'Garder mes charges au retour', 'Profil › Réglages › Pendant la séance', 'find-set', { k: 'session' }, 'alleger apres une pause reprise coupure retour baisse charge pourcentage 90 garder mes charges desactiver comeback break lighter lower loads keep'],
  ['heart', 'Maladie ou blessure', 'Accueil', 'sick-open', {}, 'malade grippe covid fievre rhume douleur blessure genou epaule dos menager sick injury operation chirurgie arthrose tendinite sciatique lumbago hernie entorse surgery arthritis tendonitis sciatica'],
  ['shield', 'Ménager une zone', 'Maladie ou blessure', 'care-open', {}, 'douleur genou epaule dos coude poignet cheville hanche tendinite sciatique lumbago arthrose reeducation injury knee shoulder back ankle hip tendonitis'],
  ['sliders', 'Mes disques, ma barre et mes haltères', 'Entraînement › Mon matériel', 'gear-open', {}, 'plaques poids materiel plates bar dumbbells equipment gear'],
  ['settings', 'Langue, thème et unités', 'Profil › Réglages › Affichage et unités', 'find-set', { k: 'general' }, 'general anglais english francais sombre clair kg lb pounds livres miles km language theme dark units batterie fond anime'],
  ['palette', 'Couleurs de l\'app', 'Profil › Réglages › Affichage et unités', 'skin-open', {}, 'theme themes couleur personnaliser personnalise apparence style fond skin colors colours custom look'],
  ['home', 'Mon matériel et mon lieu', 'Entraînement › Programme', 'find-set', { k: 'equip' }, 'salle maison poids du corps elastiques halteres banc changer lieu gym home equipment place'],
  ['food', 'Régime, allergies, eau', 'Profil', 'find-set', { k: 'diet' }, 'vegetarien vegan sans porc gluten lactose fruits a coque allergie intolerance halal diet allergy vegetarian eau water verre'],
  ['eye', 'Ce que voient les autres', 'Profil › Réglages', 'find-set', { k: 'others' }, 'partager partage prive public visible visibilite fil moments photo privacy share hide'],
  ['bell', 'Sons, voix et notification', 'Profil › Réglages › Pendant la séance', 'find-set', { k: 'session' }, 'bip vibration annonce temps de repos chrono minuterie mode avance advanced sound voice notifications beep rest timer'],
  ['bell', 'Rappels dans mon agenda', 'Mes jours et rappels', 'days-open', { rm: '1' }, 'rappel notification agenda alarme heure reminder calendar'],
  ['database', 'Sauvegarde, export et import', 'Profil › Réglages', 'find-set', { k: 'data' }, 'connecter connexion deconnecter login mot passe google exporter importer sauvegarder sauver enregistrer perdre compte donnees csv strong hevy supprimer effacer telephone log login sign password backup export import account delete tableur excel'],
  ['drop', 'Cycle, grossesse et ménopause', 'Profil', 'find-set', { k: 'cycle' }, 'regles enceinte accouchement post partum allaitement allaiter cesarienne perinee fuites urinaires diastasis bebe maman naissance fausse crampes spm endometriose bouffees chaleur osteoporose contraception pilule period pregnancy pregnant postpartum baby menopause breastfeeding c section pelvic leaks leaking miscarriage cramps endometriosis hot flashes osteoporosis birth control'],
  ['info', 'Aide et contact', 'Profil › Réglages', 'find-set', { k: 'help' }, 'question bug probleme ecrire faq support help contact'],
  ['target', 'Mon objectif et mes calories', 'Profil › Mon objectif', 'plan-go', {}, 'maigrir mincir grossir regime age taille sexe niveau objectif poids perdre perte prendre muscle seche proteines goal calories protein weight lose gain plan materiel regime vegetarien vegan allergie'],
  ['target', 'Mon poids visé', 'Profil › Mon objectif', 'aim-open', {}, 'poids vise date fin objectif kg goal weight target'],
  ['sliders', 'Régler mon objectif à la main', 'Profil › Mon objectif', 'plan-go', { h: '1' }, 'date poids vise calories proteines manuel manual goal'],
  ['bulb', 'Les mots de la salle', 'Comprendre', 'learn', { id: 'mots' }, 'vocabulaire lexique glossaire definition rep serie repetition vocabulary glossary terms jargon'],
  ['food', 'Ajouter un repas', 'Nutrition', 'meal-add', {}, 'manger aliment calories noter food meal log'],
  ['heart', 'Tes repas', 'Nutrition', 'cp-all', {}, 'refaire repas garde gardes enregistre favoris reprendre composer assiette saved meals again plate'],
  ['camera', 'Scanner un produit', 'Nutrition › Ajouter un repas', 'meal-add', {}, 'code barres barcode scan'],
  ['heart', 'Choisir mes plats', 'Nutrition › Menu de la semaine', 'wm-pick', {}, 'favoris prefere sauvegarde plat recette menu semaine favorite dishes meals pick choose'],
  ['food', 'Recettes et courses', 'Nutrition', 'rc-open', {}, 'cuisine liste ingredients recipe groceries shopping'],
  ['drop', 'Eau', 'Nutrition', 'water-open', {}, 'boire verre hydratation water drink'],
  ['activity', 'Noter un sport', 'Entraînement › Autre séance', 'act-other', {}, 'autre activite sport foot natation velo tennis yoga ski activity swimming football'],
  ['scale', 'Me peser', 'Accueil', 'weigh', {}, 'poids balance pesee weight scale'],
  ['progress', 'Courbe de poids et mensurations', 'Progrès › Corps', 'goto', { tab: 'progress', p: 'body' }, 'graphique evolution progression imc tour bras taille photo mesure body measurements chart'],
  ['history', 'Historique des séances', 'Progrès › Séances', 'sub-open', { s: 'history' }, 'anciennes seances passees journal carnet retrouver corriger history past workouts log'],
  ['history', 'Mes pesées', 'Progrès › Corps', 'sub-open', { s: 'weighs' }, 'pesee poids liste corriger supprimer weigh-ins weights'],
  ['ruler', 'Mensurations', 'Progrès › Corps', 'sub-open', { s: 'measures' }, 'tour bras taille poitrine cuisse metre ruban measurements'],
  ['camera', 'Photos avant / après', 'Progrès › Corps', 'sub-open', { s: 'photos' }, 'photo comparer transformation before after pictures'],
  ['trophy', 'Records et charges', 'Progrès › Force', 'goto', { tab: 'progress', p: 'strength' }, 'force 1rm rm max record strength'],
  ['activity', 'Récupération des muscles', 'Progrès › Corps', 'goto', { tab: 'progress', p: 'muscles' }, 'fatigue repos courbature recovery sore muscle'],
  ['activity', 'Séries par muscle', 'Progrès › Corps', 'sub-open', { s: 'muscles' }, 'volume hebdo fourchette pectoraux dos sets per muscle weekly'],
  ['target', 'Objectifs de charge', 'Fiche d\'un exercice', 'ex-browse', {}, 'but viser goal'],
  ['trophy', 'Niveau de force', 'Progrès › Force', 'rank-open', {}, 'rang bronze argent or platine diamant elite level rank'],
  ['scale', 'Calculer mon max', 'Progrès › Force', 'mx-open', {}, '1rm rm calculer calculateur calculator charge maximale'],
  ['activity', 'Cycle de progression', 'Entraînement › Programme', 'period-open', {}, 'bloc periodisation progression block periodization'],
  ['sliders', 'Mon âge et ma taille', 'Profil', 'pf-edit', {}, 'niveau age height level'],
  ['dumbbell', 'Tous les exercices', 'Progrès › Force', 'ex-browse', {}, 'catalogue liste mouvement demo exercises'],
  ['user', 'Équilibre', 'Circuits guidés', 'ci-open', { id: 'balance' }, 'senior chute tomber retraite stabilite marcher canne balance fall falls elderly older steady'],
  ['zap', 'Circuits guidés', 'Entraînement › Autre séance', 'ci-list', {}, 'hiit abdos maison cardio circuit abs'],
  ['target', 'Défis solo', 'Entraînement › Autre séance', 'sk-list', {}, 'traction pompes planche challenge pull up push up plank'],
  ['steps', 'Marche, course, vélo', 'Entraînement › Autre séance', 'out-open', {}, 'marcher promenade sortie libre gps marche course velo courir distance run walk ride'],
  ['waves', 'Mobilité et étirements', 'Entraînement › Autre séance', 'mob-list', {}, 'souplesse echauffement stretch warm up cool down mobility'],
  ['clock', 'Minuteur', 'Entraînement › Autre séance', 'tm-open', {}, 'tabata emom amrap chrono intervalle timer'],
  ['users', 'Modifier mon profil', 'Profil', 'prof-edit', {}, 'nom prenom pseudo photo avatar bio image name picture profile'],
  ['trophy', 'Mes badges', 'Profil', 'badges-go', {}, 'badge trophee recompense succes achievements'],
  ['bulb', 'Comprendre', 'Profil › Réglages', 'learn-list', {}, 'fiche etude science learn'],
  ['user', 'Créer mon compte', 'Amis', 'fr-signin', {}, 'connecter connexion inscription login sign up account google'],
  ['users', 'Amis, clubs et défis', 'Amis', 'goto', { tab: 'friends' }, 'inviter invitation rendez vous social ajouter ami partager fil club duel friends share'],
  ['trophy', 'Classement de la semaine', 'Amis', 'am-board', {}, 'ranking leaderboard place semaine amis'],
  ['swords', 'Duels et défis entre amis', 'Amis › Défis', 'am-tab', { k: 'challenges' }, 'duel challenge competition rejoindre lancer'],
  ['info', 'Quoi de neuf', 'Profil › Réglages', 'news-open', {}, 'nouveaute version news mettre a jour mise a jour update'],
  ['up', 'Ton coach', 'Accueil', 'coach-open', {}, 'coach charges montees progression decisions raison pourquoi calories ajustees coach loads why progress'],
  ['plus', 'Stedy+', 'Profil', 'plus-open', {}, 'forme+ abonnement abonner payer prix tarif premium formule essai gratuit gratuite version resilier arreter subscription subscribe price premium pro upgrade cancel free trial'],
  ['zap', 'Séance sur mesure', 'Entraînement › Autre séance', 'sm-open', {}, 'generer creer proposer muscles temps duree rapide courte personnalisee ia generate custom workout builder time today quick made for me'],
  ['bulb', 'Que manger maintenant ?', 'Nutrition', 'lf-open', {}, 'idee idees repas faim quoi manger ce soir midi reste calories proteines what to eat now meal ideas hungry dinner lunch left'],
  ['calendar', 'Menu de la semaine', 'Nutrition', 'wm-open', {}, 'planning repas dejeuner diner idees courses batch cooking preparer weekly menu meals prep groceries'],
  ['flame', 'Ta vraie dépense', 'Progrès › Corps', 'sp-open', {}, 'calories brulees depenser metabolisme maintenance entretien tdee kcal balance energie burn burned expenditure spend metabolism'],
  ['progress', 'Bilan du mois', 'Progrès › Séances', 'bm-open', {}, 'mensuel resume recap progression stagne mois prochain monthly review month report summary'],
  ['trophy', 'Bilan de l\'année', 'Progrès › Séances', 'by-open', {}, 'annuel annee resume recap retrospective records habitudes yearly review year report wrapped'],
  ['camera', 'Avant / après', 'Progrès › Corps', 'pc-open', {}, 'photo photos comparer comparaison curseur transformation progres before after compare slider'],
];
/** Ce qui n'existe pas pour cette personne ne se propose pas. */
const shown = (p: Go) => (p[3] === 'fr-signin' ? !cloudUser() && cloudOn() : p[4].k === 'others' || p[3] === 'am-tab' ? !!cloudUser() : p[3] === 'am-board' ? weekBoard().length > 1 : p[3] === 'aim-open' ? aimable() : p[3] === 'period-open' ? !!S.settings.advanced : p[3] === 'away-open' ? S.templates.some((t) => !isCardio(t) && !t.emergency) : true);
const LINK = /^(?:changer|modifier|se|combien|faire|voir|comment|je|j|veux|a|au|aux|la|le|les|l|de|du|des|d|un|une|mon|ma|mes|en|et|ou|sur|pour|the|my|to|an|of|for|in|on|with|and)$/;
const words = (q: string) => { const W = fold(q).split(/[^a-z0-9]+/).filter(Boolean), K = W.filter((w) => !LINK.test(w)); return K.length ? K : W; };
/** Note d'un texte pour ces mots : tous doivent y être, au début d'un mot. mid : le milieu d'un mot compte aussi (noms d'exercices ; ailleurs, « couché » trouvait l'accouchement et « pause » la ménopause). 0 : non. */
export function hitScore(W: string[], title: string, more = '', mid = false) {
  const t = fold(title), m = fold(more), own = t.replace(/^(?:mon|ma|mes|my) /, ''),   // « Mon objectif et mes calories » commence par « objectif »
    // le mot entier passe devant son début : « plan » trouvait d'abord « planche » (Défis solo), et « objectif », les objectifs de charge
    at = (s: string, w: string) => { const n = s.startsWith(w) || (s === t && own.startsWith(w)) ? 3 : new RegExp(`[^a-z0-9]${w}`).test(s) ? 2 : mid && s === t && w.length > 3 && s.includes(w) ? 1 : 0; return n > 1 && new RegExp(`(?:^|[^a-z0-9])${w}(?:[^a-z0-9]|$)`).test(s) ? n + 0.5 : n; };
  const both = (w: string) => at(t, w) * 3 || at(` ${m}`, w);
  let n = 0; for (const w of W) { const a = both(w) || (w.length > 3 && w.endsWith('s') ? both(w.slice(0, -1)) : 0); if (!a) return 0; n += a; }
  return n;
}
export interface Hit { ic: string; t: string; s: string; a: string; d: Record<string, string>; n: number; p?: boolean }   // p : dans Stedy+
export function findAll(q: string): { l: string; hits: Hit[] }[] {
  // deux mots qui n'en font qu'un : « fausse-couche » (ou « fausse cou », en cours de frappe) trouvait le développé couché, « pelvic floor » le floor press
  const W = words(q.replace(/fausses?[\s-]+c\S*/i, 'miscarriage').replace(/pelvic\s+floor/i, 'pelvic')).slice(0, 8); if (!W.length || (W.length === 1 && W[0].length < 2)) return [];
  const G = findW(W); if (G.length || W.length < 2) return G;
  // « mal au dos », « changer de langue » : un mot de trop ne doit pas tout faire rater
  const sum = (x) => x.reduce((n, g) => n + g.hits.reduce((m, h) => m + h.n, 0), 0);
  return W.map((_, i) => findW(W.filter((_, j) => j !== i && (W.length > 2 || W[1 - i].length > 2)))).sort((a, b) => sum(b) - sum(a))[0] || [];
}
function findW(W: string[]): { l: string; hits: Hit[] }[] {
  if (!W.length) return [];
  const top = (L: Hit[], max: number) => L.filter((h) => h.n).sort((a, b) => b.n - a.n || a.t.length - b.t.length).slice(0, max);
  const both = (x: string) => (getLang() === 'en' ? x : '');   // en anglais, le nom français reste trouvable
  // v0.10.298 : ceux de ton programme, puis ceux que tu as déjà faits, passent devant (« développé » en propose vingt)
  const prog = new Set(S.templates.flatMap((t) => (t.exercises || []).map((x) => norm(x.name)))), did = new Set(S.sessions.flatMap((s) => (s.results || []).filter((r) => r.outcome !== 'skip').map((r) => norm(r.name))));
  const mine = (n: string) => (prog.has(norm(n)) ? 4 : did.has(norm(n)) ? 2 : 0), tag = (n: string) => (prog.has(norm(n)) ? ` · ${tr('dans ton programme')}` : did.has(norm(n)) ? ` · ${tr('déjà fait')}` : '');
  const ex: Hit[] = Object.entries<any[]>(CATALOG as any).filter(([g]) => g !== 'Cou' || !neckShut()).flatMap(([g, L]) => L.map((c) => { const n = hitScore(W, tr(c[0]), `${tr(g)} ${both(c[0])}`, true); return { ic: 'dumbbell', t: tr(c[0]), s: tr(g) + tag(c[0]), a: 'ex-sheet', d: { name: c[0] }, n: n && n + mine(c[0]) }; })).concat(Object.values<any>(S.customEx || {}).filter((x) => x?.name).map((x) => ({ ic: 'dumbbell', t: x.name, s: tr('Mes exercices'), a: 'ex-sheet', d: { name: x.name }, n: hitScore(W, x.name, tr(x.g || ''), true) })));
  const out = [
    { l: 'Dans l\'app', hits: top(SPOTS.filter(shown).map(([i, t, s, a, d, k]) => ({ ic: i, t: tr(t), s: tr(s), a, d, n: hitScore(W, tr(t), `${tr(s)} ${k} ${both(t)}${a === 'sick-open' ? both(' pain') : ''}`) })), 6) },   // « pain » : un aliment en français
    { l: 'Exercices', hits: top(ex, 8) },
    { l: 'Recettes', hits: top(RECIPES.map((r: any) => { const n = hitScore(W, tr(r.name), `recette recipe ${both(r.name)}`), p = !recOpen(r); return { ic: 'food', t: tr(r.name), s: tr('recette'), a: 'rc-view', d: { id: r.id }, p, n: n && n - (p ? 0.4 : 0) }; }), 5) },
    { l: 'Routines et circuits', hits: top([...CIRCUITS.map((c) => { const n = hitScore(W, tr(c.name), `${tr(c.sub)} circuit`), p = !circOpen(c.id); return { ic: 'zap', t: tr(c.name), s: tr(c.sub), a: 'ci-open', d: { id: c.id }, p, n: n && n - (p ? 0.4 : 0) }; }), ...ROUTINES.map((r: any) => ({ ic: 'waves', t: tr(r.name), s: tr(r.sub), a: 'mob-open', d: { id: r.id }, n: hitScore(W, tr(r.name), `${tr(r.sub)} mobilite etirement stretch`) })), ...SKILLS.map((k) => ({ ic: 'target', t: tr(k.name), s: tr(k.sub), a: 'sk-open', d: { id: k.id }, n: hitScore(W, tr(k.name), `${tr(k.sub)} defi challenge`) }))], 5) },
    { l: 'Comprendre', hits: top([...FICHES.map((f) => ({ ic: f.ic, t: tr(f.t), s: tr(f.s), a: 'learn', d: { id: f.id }, n: hitScore(W, tr(f.t), tr(f.s)) })), ...FAQ.map(([x, r], i) => ({ ic: 'info', t: tr(x), s: tr('Questions fréquentes'), a: 'find-faq', d: { i: String(i) }, n: hitScore(W, tr(x), W.every((w) => w.length > 3) ? tr(r) : '') }))], 6) },
  ];
  return out.filter((x) => x.hits.length);
}
const row = (h: Hit) => `<button class="food-row mob-row" data-action="${h.a}" ${Object.entries(h.d).map(([k, v]) => `data-${k}="${esc(v)}"`).join(' ')}><span class="learn-ic">${ic(h.ic)}</span><span class="grow"><b>${esc(h.t.replace(/ \((?:secondes|seconds)[^)]*\)/, ''))}${h.p ? plusTag() : ''}</b><br><span class="small muted">${esc(h.s)}</span></span>${ic('chevR', 'chev')}</button>`;
const TRY = ['Mes jours et rappels', 'Ajouter une séance passée', 'Mon objectif et mes calories', 'Mon matériel et mon lieu', 'Maladie ou blessure', 'Tous les exercices', 'Amis, clubs et défis'];
export function findHTML(q = UI.findQ || '') {
  if (fold(q).replace(/[^a-z0-9]/g, '').length < 2) return `<div class="section-label" style="margin:16px 0 6px">${tr('Souvent cherché')}</div>${TRY.map((t) => SPOTS.find((p) => p[1] === t)!).map(([i, t, s, a, d]) => row({ ic: i, t: tr(t), s: tr(s), a, d, n: 1 })).join('')}`;
  if (fold(q).trim() === 'essai notifs') return row({ ic: 'bell', t: tr('Essayer les notifications'), s: tr('Profil › Réglages'), a: 'push-try', d: {}, n: 1 });   // v0.10.387 : l'essai, depuis l'app installée (js/push.ts)
  const G = findAll(q);
  return G.length ? G.map((g) => `<div class="section-label" style="margin:16px 0 6px">${tr(g.l)}</div>${g.hits.map(row).join('')}`).join('') : `<p class="empty">${tr('Rien trouvé. Essaie un autre mot, plus court.')}</p>`;
}
export function openFind() {
  if (UI.tab !== 'food') UI.foodDay = null; UI.mealSlot = slotNow();   // un repas ajouté d'ici va à aujourd'hui, au moment présent
  UI.findQ = ''; $('#sheet-title').textContent = tr('Chercher');
  $('#sheet-body').innerHTML = `<input id="find-q" type="search" enterkeyhint="search" autocomplete="off" maxlength="60" placeholder="${tr('Un exercice, un réglage, une recette…')}" aria-label="${tr('Chercher dans Stedy')}"><div id="find-list" aria-live="polite">${findHTML()}</div>`;
  showSheet(); setTimeout(() => $('#find-q')?.focus?.({ preventScroll: true }), 60);
  if (!contentOk) loadContent().then(() => paintFind(), () => {});
}
export function paintFind() { const b = $('#find-list'); if (b) b.innerHTML = findHTML(); }
/** Ouvre une page de réglages (settings.ts › SETS), d'où que l'on vienne. */
export function openGroup(k: string, after?: () => void) {
  if (k === 'others' && !cloudUser()) k = 'account';   // sans compte, cette page n'existe pas
  if (k === 'data' && cloudOn()) k = 'account';
  subOpen(`set-${k}`); if (after) setTimeout(after, 420);
}
export const ACTIONS_FIND: Record<string, (el: any) => any> = {
  'find-open': () => { buzz(6); openFind(); },
  'find-set': (el) => openGroup(el.dataset.k, el.dataset.at ? () => document.querySelector(`[data-mama="${el.dataset.at}"]`)?.scrollIntoView({ block: 'center' }) : el.dataset.k === 'data' ? () => document.querySelector('[data-action="dt-out"]')?.scrollIntoView({ block: 'center' }) : undefined),   // « export » : jusqu'à la ligne
  'find-faq': (el) => openGroup('help', () => { const d = document.querySelectorAll<HTMLDetailsElement>('.faq details')[+el.dataset.i]; if (d) { d.open = true; d.scrollIntoView({ block: 'center' }); } }),
};
