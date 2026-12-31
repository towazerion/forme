import { natif } from './natif.ts';
import { tr } from './i18n.ts';
import { $, S, esc, save, APP_VERSION } from './core.ts';
import { isMinor, profileOf } from './plan.ts';
import { plusQuiet } from './plus.ts';
import { render } from './render.ts';
import { ic, showSheet } from './ui.ts';
/* Stedy · news.ts (v0.10.214) : « Quoi de neuf », pour trouver les nouveautés sans fouiller.
   Une pastille sur l'avatar tant qu'on ne l'a pas ouvert (seulement si on a déjà utilisé l'app), jamais de fenêtre qui s'impose.
   n : numéro de la dernière livraison de nouveautés ; à augmenter quand on ajoute une ligne en tête de liste.
   a : le bouton qui y mène [data-action, attributs]. */
export const NEWS_N = 25;
export const NEWS: { ic: string; t: string; d: string; a: [string, Record<string, string>?] }[] = [
  { ic: 'settings', t: 'Un profil plus clair', d: 'Ton objectif, ton programme et ton corps sur une page. Tous les réglages sont derrière la roue, en haut.', a: ['goto', { tab: 'settings' }] },
  { ic: 'flag', t: 'Des défis clairs, à ta mesure', d: 'Une règle en une phrase, trois niveaux, et des routes à parcourir à plusieurs dans ton club.', a: ['am-tab', { k: 'challenges' }] },
  { ic: 'users', t: 'Ton club a son visage', d: 'Choisis une icône parmi quinze, ou une photo que seuls les membres voient.', a: ['am-tab', { k: 'clubs' }] },
  { ic: 'calendar', t: 'Ton menu, avec tes plats', d: 'Coche ce qui te fait envie : ta semaine se remplit autour, et les courses suivent, rangées par rayon.', a: ['wm-open'] },
  { ic: 'food', t: 'Ajouter un repas, plus vite', d: 'Refais un repas d\'un appui ou compose le tien. La quantité se règle dès l\'ajout, et tout se supprime d\'un geste.', a: ['meal-add'] },
  { ic: 'dumbbell', t: 'Séance : un seul exercice à l\'écran', d: 'Le mouvement en 3D, ta série, ton repos. Tout le reste est dans les options, en haut à droite.', a: ['goto', { tab: 'home' }] },
  { ic: 'target', t: 'Mes priorités', d: 'Avec Stedy+ : choisis un à trois muscles, ton programme penche de ce côté, sans rallonger tes séances.', a: ['fo-open'] },
  { ic: 'up', t: 'Ton coach', d: 'Avec Stedy+, il dit ce qui monte et pourquoi. En version gratuite, il t\'offre une décision par semaine.', a: ['coach-open'] },
  { ic: 'sliders', t: 'Règle ta séance avec − et +', d: 'Une seule liste, et chaque exercice se règle d\'un geste. Pour en ajouter un, choisis le muscle en images.', a: ['prog-go'] },
  { ic: 'info', t: 'Forme s\'appelle maintenant Stedy', d: 'Seul le nom change. Ton compte, tes séances et ta série restent les mêmes.', a: ['sheet-close'] },
  { ic: 'history', t: 'Au retour d\'une pause, tu choisis', d: 'Reprendre plus léger, garder tes charges, ou dire que tu as continué sans l\'app. Pour couper la baisse : Réglages.', a: ['off-open'] },
  { ic: 'plus', t: 'Stedy+, le coach complet', d: 'Il monte tes charges, ajuste tes calories et fait ton menu.', a: ['plus-open'] },
  { ic: 'trophy', t: 'Ton année en images', d: 'Ton année mois par mois, et une image à partager. Le détail est dans Stedy+.', a: ['by-open'] },
  { ic: 'progress', t: 'Touche une courbe', d: 'La valeur et la date du point s\'affichent : ta force, ton poids, tes mesures.', a: ['goto', { tab: 'progress', p: 'strength' }] },
  { ic: 'swap', t: 'Tout suit ton doigt', d: 'Balaie pour changer d\'écran, tire une feuille vers le bas pour la fermer.', a: ['goto', { tab: 'progress' }] },
  { ic: 'undo', t: 'Rien de tapé ne se perd', d: 'Une feuille fermée par erreur ? « Reprendre » remet ce que tu avais écrit.', a: ['meal-add'] },
  { ic: 'heart', t: 'Malade, l\'accueil s\'adapte', d: 'Une séance douce avec un rhume, du repos avec de la fièvre, puis un retour en douceur.', a: ['sick-open'] },
  { ic: 'clock', t: 'Mon rythme', d: 'Le nombre et la durée de tes séances : ton programme s\'adapte d\'un geste, tes charges suivent.', a: ['rhythm-open'] },
  { ic: 'chat', t: 'Tes amis te répondent', d: 'Leur mot arrive sur l\'accueil, avec un bouton pour répondre. Un défi d\'équipe annonce son résultat.', a: ['am-tab', { k: 'feed' }] },
  { ic: 'plus', t: 'Ta séance, à ta main', d: 'Dans les options de la séance : une série de plus ou de moins, un exercice à retirer. Machine prise ? Fais le suivant et reviens.', a: ['goto', { tab: 'home' }] },
  { ic: 'dumbbell', t: 'Tes séances à toi restent', d: 'Refaire ton programme ne les efface plus, et l\'ancien programme se reprend d\'un geste.', a: ['prog-go'] },
  { ic: 'food', t: 'Un mot suffit', d: '« café », « chips », « cassoulet » : l\'aliment courant, avec sa vraie portion.', a: ['meal-add'] },
  { ic: 'users', t: 'À toi de jouer', d: 'Dans Amis : répondre, féliciter, faire signe. Une à trois choses à faire, chacune en un geste.', a: ['am-tab', { k: 'feed' }] },
  { ic: 'flame', t: 'Vos semaines à deux', d: 'La série continue après 10 semaines, et une semaine manquée par mois ne la coupe plus.', a: ['am-tab', { k: 'challenges' }] },
  { ic: 'calendar', t: 'Se donner rendez-vous', d: 'Depuis la fiche d\'un ami : la séance, le jour et l\'heure.', a: ['am-tab', { k: 'feed' }] },
  { ic: 'progress', t: 'Progrès en trois parties', d: 'Séances, Force, Corps : une question chacune, et une seule liste d\'exercices.', a: ['goto', { tab: 'progress', p: 'strength' }] },
  { ic: 'shield', t: 'Ça fait mal ?', d: 'En séance, un bouton sous l\'exercice : choisis l\'endroit, et la suite s\'adapte.', a: ['care-open'] },
  { ic: 'dumbbell', t: 'Une seule paire d\'haltères', d: 'Indique la tienne : on progresse en répétitions, pas en charge.', a: ['gear-open'] },
  { ic: 'bulb', t: 'Les mots de la salle', d: 'Rep, fourchette, gainage, décharge : une phrase pour chacun.', a: ['learn', { id: 'mots' }] },
  { ic: 'bulb', t: '12 fiches et 24 recettes de plus', d: 'Le poids qui bouge, le ventre, le mal de dos, les compléments. Et des plats végans, express ou à congeler.', a: ['learn-list'] },
  { ic: 'search', t: 'Chercher dans Stedy', d: 'La loupe en haut de l\'écran : un réglage, un exercice, une recette, une question.', a: ['find-open'] },
  { ic: 'sun', t: 'Je pars quelques jours', d: 'Ta série se met en pause, et le retour se fait en douceur.', a: ['days-open'] },
  { ic: 'eye', t: 'Des dessins plus clairs', d: 'Le geste, le matériel et le muscle qui travaille, pour les 295 exercices.', a: ['ex-browse'] },
  { ic: 'home', t: 'Pas à la salle aujourd\'hui ?', d: 'Avec Stedy+ : la même séance, adaptée à ce que tu as chez toi ou à l\'hôtel.', a: ['away-open'] },
  { ic: 'clock', t: 'Pressé ? Finis plus vite', d: 'En séance, touche le temps restant : moins de séries, les exercices importants restent.', a: ['goto', { tab: 'home' }] },
  { ic: 'dumbbell', t: 'Une séance plus claire', d: 'La dernière fois sous les yeux, le repos en grand, l\'échauffement, et les vrais crans de tes machines.', a: ['goto', { tab: 'home' }] },
  { ic: 'moon', t: 'Séance ou repos ?', d: 'L\'accueil le dit chaque jour. Choisis tes jours, ou laisse l\'app décider.', a: ['days-open'] },
  { ic: 'food', t: 'Repas plus vite', d: 'Le + ajoute sans fermer la liste. Garde ton petit-déj habituel, et tes produits scannés sont retenus.', a: ['meal-add'] },
  { ic: 'target', t: 'Défis solo', d: 'Première traction, 30 pompes d\'affilée, planche : un test, puis l\'app te guide.', a: ['sk-list'] },
  { ic: 'food', t: 'Écris ton repas', d: '« 80 g de riz », « 2 œufs » : l\'app comprend la quantité et compte, même sans réseau.', a: ['meal-add'] },
  { ic: 'heart', t: 'Sur une chaise', d: 'Un circuit assis du début à la fin, pour reprendre ou bouger en douceur.', a: ['ci-open', { id: 'chair' }] },
  { ic: 'zap', t: 'Circuits guidés', d: '8 à 20 minutes chez toi : l\'app compte et montre chaque mouvement.', a: ['ci-list'] },
  { ic: 'waves', t: 'Mobilité et étirements', d: 'Avant la séance, après, ou au bureau : 15 routines de 5 à 9 min.', a: ['mob-list'] },
  { ic: 'dumbbell', t: 'Programmes tout prêts', d: 'Haltères à la maison, force, fessiers, reprise… adaptés à ton matériel.', a: ['pl-list'] },
  { ic: 'food', t: 'Recettes et courses', d: 'Des recettes selon ton régime, les tiennes, et la liste de courses.', a: ['rc-open'] },
  { ic: 'target', t: 'Objectifs de charge', d: 'Ouvre un exercice, puis « Fixer un objectif ».', a: ['ex-browse'] },
  { ic: 'history', t: 'Séance oubliée ?', d: 'Ajoute-la après coup, corrige une ancienne, garde une note.', a: ['he-past'] },
  { ic: 'steps', t: 'Sortie libre et GPS', d: 'Marche, course ou vélo : temps, distance, allure. Le trajet n\'est jamais gardé.', a: ['out-open'] },
  { ic: 'clock', t: 'Minuteur', d: 'Tabata, EMOM, AMRAP ou à ta façon', a: ['tm-open'] },
  { ic: 'bulb', t: 'Comprendre', d: '33 fiches d\'une minute, avec les études.', a: ['learn-list'] },
];
/** v0.10.311 · avant 18 ans, les lignes qui parlent de Stedy+ ne sont pas là (v0.10.315 : ni enceinte, malade ou blessé) : on n'y vient que depuis une fonction, le Profil ou la loupe. */
export const newsList = () => (isMinor(profileOf()) || plusQuiet() ? NEWS.filter((x) => x.a[0] === 'by-open' || !/Stedy\+/.test(x.t + x.d)) : NEWS);
export const newsNew = () => S.onboarded && S.sessions.length > 0 && (+S.settings.news || 0) < NEWS_N;
export function openNews() {
  const L = newsList();
  S.settings.news = NEWS_N; save();
  const row = (x) => `<button class="food-row mob-row" data-action="${x.a[0]}" ${Object.entries(x.a[1] || {}).map(([k, v]) => `data-${k}="${esc(v)}"`).join(' ')}><span class="learn-ic">${ic(x.ic)}</span><span class="grow"><b>${esc(tr(x.t))}</b><br><span class="small muted">${esc(tr(x.d))}</span></span>${ic('chevR', 'chev')}</button>`;
  $('#sheet-title').textContent = tr('Quoi de neuf');
  $('#sheet-body').innerHTML = `<div class="news">${L.slice(0, 8).map(row).join('')}<details class="lr-more"><summary>${tr('Voir les plus anciennes')}${ic('chevR', 'chev')}</summary>${L.slice(8).map(row).join('')}</details></div>
    <div class="app-version"><span>Stedy v${APP_VERSION}</span>${natif ? '' : `<button class="tinted" data-action="force-update">${ic('history')}${tr('Mettre à jour')}</button>`}</div>`;
  showSheet();
}
export const ACTIONS_NEWS: Record<string, (el: any) => any> = { 'news-open': () => { openNews(); render(); } };
