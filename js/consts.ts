// Constantes partagées sans dépendance : un module « feuille », chargé avant tous les autres.
// Y mettre ce qu'un module lit dès son chargement (au premier niveau) et qui est défini ailleurs,
// pour éviter les erreurs d'ordre de chargement entre modules qui s'importent mutuellement.

/** Repère de l'OMS : 150 min d'effort soutenu par semaine. */
export const WHO_MIN = 150;

/** Écran de chaque onglet (VIEWS.home…) et ce qu'il faut faire juste après son affichage (AFTER). Remplis par chaque module. */
export const VIEWS: Record<string, () => string> = {}, AFTER: Record<string, () => void> = {};

/** v0.10.341 · Une page derrière un onglet (Historique, Mes pesées…) : [onglet, titre, contenu]. Elle s'ouvre par une ligne, « Retour » ramène à l'onglet. UI.sub dit laquelle est ouverte. Une page : une ligne ici. */
export const SUBS: Record<string, [string, string, () => string]> = {};

/** Onglets de la barre du bas, dans l'ordre, et titre de chaque écran. */
// v0.9.31 : le Profil n'est plus un onglet, il s'ouvre en touchant l'avatar en haut à droite (il reste au bout du balayage)
export const TABS = [['home', 'Accueil'], ['food', 'Nutrition'], ['progress', 'Progrès'], ['friends', 'Amis']];
export const TITLES = { home: 'Salut', food: 'Nutrition', progress: 'Progrès', friends: 'Amis', settings: 'Profil', train: 'Entraînement' };
export const TAB_ORDER = [...TABS.map(([id]) => id), 'settings'];
/** Place d'un écran, de gauche à droite : dit dans quel sens il glisse. Entraînement (v0.10.336) s'ouvre depuis l'accueil, juste après lui ; il n'a pas de bouton en bas. */
export const tabRank = (id: string) => (id === 'train' ? 0.5 : TAB_ORDER.indexOf(id));
