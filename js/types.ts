// Types partagés de l'app. Les annotations disparaissent à la construction : aucun effet sur le code produit.

/** État de l'interface (écran ouvert, brouillons, feuilles…), jamais sauvegardé. */
export interface UiState {
  tab: string;
  mvSpan?: number;
  bmM?: string; bmAll?: boolean; byY?: number; byI?: number;   // v0.10.311 : bilans, mois ou année ouverts, page de l'année
  pcA?: string; pcB?: string; pcSide?: string; pcX?: number;   // v0.10.311 : photos comparées, celle qu'on change, place du curseur
  plusPlan?: string; plusFrom?: string;   // v0.10.311 : formule choisie, fonction qui a ouvert l'offre
  lf?: any; wmDay?: string; wmSeen?: Record<string, string[]>;   // v0.10.311 : idées de repas montrées, jour ouvert du menu, plats déjà vus en remplaçant (js/menu.ts)
  wmPk?: any;   // v0.10.363 : plats en train d'être choisis (js/dishes.ts)
  wmPrev?: { k: string; x: any } | null;   // v0.10.315 : journée du menu vue en aperçu
  rcQ?: { id: string; q: number } | null;   // v0.10.311 : portion prévue par le menu pour la recette ouverte
  rcF?: string; rcN?: { id: string; n: number } | null; rcE?: any;   // v0.10.209 : recettes (filtre, portions affichées, saisie)
  hE?: any; noteFor?: string | null; histQ?: string;   // v0.10.208 : séance de l'historique en cours de saisie, note, recherche
  ciId?: string | null; ciSoft?: boolean;   // v0.10.213 : circuit ouvert, version douce
  tray?: { day: string; ids: string[]; adds: { name: string; ids: string[] }[]; ok: boolean; pl: string; way?: 'meal' | 'mix'; home?: boolean; sel?: string; eve?: boolean; noFat?: string[] } | null; cpFat?: { k: string; i: number } | null; cpAll?: { s: string; all: boolean } | null; cmPer?: string; cmCode?: string; cmSure?: string;   // v0.10.237 (js/foodlog.ts)
  fo?: any;   // v0.10.318 : « Mes priorités », ce qui est choisi et pas encore appliqué (js/focus.ts)
  sm?: any;   // v0.10.311 : « Séance sur mesure », ce qui est choisi (js/made.ts)
  away?: { tpl: string; at: any } | null;   // v0.10.241 : feuille « La même séance, ailleurs »
  mini?: string | null;   // v0.10.239 : séance réduite (son identifiant)
  pace?: number;   // minutes choisies dans « Finir plus vite »
  stepFor?: { name: string; w: number | null; s: number; o: number; l: number[]; list: boolean } | null;   // v0.10.238 : machine dont on règle les crans
  recapW?: number;   // v0.10.236 : semaine du bilan (0 = en cours, −1 = la précédente)
  rep?: { id: string; i: number; k: number; n: string; v: number } | null;   // v0.10.235 : reps choisies pour la série en cours
  skAim?: number | null; skV?: number | null; skFeel?: string | null;   // défis solo (js/skills.ts)
  lgE?: { id: string | null; x: string } | null;   // v0.10.214 : objectif de charge en cours de saisie
  outOn?: boolean;   // v0.10.214 : écran de la sortie libre affiché
  plPlace?: string;   // v0.10.207 : lieu choisi dans les programmes tout prêts
  exG?: string; exE?: string;   // v0.10.205 : filtres de la liste d'exercices (muscle, matériel ; 'mine' = ce que j'ai)
  peekQ?: string;   // v0.10.46 : recherche gardée en revenant de « Bien faire »   // v0.10.42 : séries par muscle sur 7, 28 ou 84 jours
  cx?: any;   // v0.9.71 : fiche « exercice perso » en cours
  pe?: any;   // fiche « Modifier le profil » en cours (js/profile.ts)
  act?: any;
  xr?: any;   // v0.10.377 : exercice du programme qu'on remplace { id, all, more } (js/exswap.ts)
  picked?: string[];   // exercices ajoutés depuis que la liste est ouverte (éditeur de séance)
  feel?: any;   // « Pas au top, ou pas le temps ? » : réponses du jour, en mémoire seulement (js/feel.ts)
  restWas?: any;   // v0.10.296 : repos en cours avant la dernière série validée (rendu par « Annuler »)
  backTab?: string;   // onglet d'où l'on a ouvert le Profil (bouton « Retour »)
  slotBack?: string | null;
  weighAll?: boolean;   // v0.9.90 : historique des pesées déplié (Progrès › Corps)
  pickFor?: string | null;   // ajout d'exercice : 'session' pendant une séance (mode avancé), 'off' dans « Séances sans l'app », sinon le programme
  off?: any;   // v0.10.318 : feuille « Séances sans l'app » en cours (js/offapp.ts)
  setEd?: any;
  memoFor?: string;
  bugTxt?: string;   // « Signaler un problème » : le texte pas encore envoyé
  mvOpen?: string;
  gearI?: number | null;
  care?: { z: string | null; len: number };   // v0.9.44 : feuille « Ménager une zone »   // v0.9.43 : exercice dont la feuille Disques est ouverte (null : depuis les réglages)   // v0.9.42 : muscle dont l'objectif est ouvert
  exSheet?: string | null;   // v0.9.40 : fiche d'exercice ouverte   // v0.9.39 : exercice dont on note les réglages de machine   // v0.9.36 : série notée en cours de correction { i, k, reps, w, rir }
  allEx?: any;
  allStuck?: any;
  meet?: any;
  sumAll?: any;
  weekOpen?: any;
  justCheer?: number | null;   // bravo qui vient de partir : « Un mot avec ? »
  tipGoal?: boolean;   // v0.10.346 : conseils de l'accueil dépliés
  tipEase?: boolean;
  daysRm?: boolean;   // « Me le rappeler » ouvert, dans Mes jours et rappels
  rh?: { days: number; minutes: number; mine: boolean } | null;   // « Mon rythme »
  myEx?: any;
  amisTab?: any;
  club?: string | null;
  cl?: any;   // allure du club en cours de choix (js/clublook.ts)
  df?: { k: string; id: string; g: number } | null;   // défi en cours de choix (js/defis.ts)
  badgesAll?: any;
  cyModes?: boolean;   // réglage du cycle : les six situations ouvertes
  feedMark?: { seen: number; t: number; by?: Record<string, { seen: number; t: number }> };   // v0.10.269 : où j'en étais dans le fil avant cette visite (by : par compte et par filtre)
  duoTop?: string;
  allBravo?: boolean;   // v0.10.286 : « Bravo à tous » est à l'écran, dans « À toi de jouer »
  chLifts?: any;
  cyDraft?: any;
  editTpl?: any;
  xW?: { id: string; w: number } | null;   // charge de départ de l'exercice qu'on règle (« Aussi dans Push ? »)
  exEq?: boolean;   // liste des exercices : le choix du matériel est ouvert
  xMore?: boolean;   // v0.10.343 : « Plus de réglages » d'un exercice du programme
  subUp?: string[];   // v0.10.408 : les pages d'où l'on vient (Réglages › Affichage), la dernière en bout
  subFrom?: string;   // la page a été ouverte depuis un autre onglet : « Retour » y ramène
  sub?: string;   // v0.10.341 : page ouverte derrière l'onglet (consts.ts › SUBS)
  edFrom?: string;   // v0.10.336 : « train » : l'éditeur de séance a été ouvert depuis Entraînement, « Retour » y ramène
  trPart?: number; trShow?: string; trQ?: string; trG?: string;   // Entraînement : partie ouverte, séance à montrer, recherche et muscle choisis
  cdWas?: Record<string, Record<string, any>>;   // v0.10.288 : paliers quittés en changeant l'activité d'une séance (pour les retrouver)
  restSmall?: boolean;   // v0.10.330 : repos réduit dans sa barre
  feltWas?: any;   // l'exercice avant « Trop facile » / « Moins de reps » (séance, avant, après)
  felt?: string;   // « c'était comment ? » : bien (séance|exercice)
  feedAll?: any;
  foodDay?: any;
  mealTab?: string;   // v0.10.349 : « Ajouter un repas » : habitudes (vide) ou idées
  lfTab?: boolean;   // les idées en mémoire viennent de cet onglet
  nuDay?: string | null;   // le jour choisi dans « 4 semaines »
  friendView?: any;
  gate?: any;
  gateHold?: any;
  gateOpen?: any;
  healthAsked?: any;
  histN?: any;
  incoming?: any;
  incomingTpl?: any;
  justDone?: any;
  justSet?: any;
  lastFoodDay?: any;
  lastOpen?: any;
  plusAt?: number;   // v0.10.320 : heure du dernier écran de Stedy+ venu de lui-même (plus.ts › stray)
  autoAt?: any;   // heure de la dernière validation automatique d'un exercice (strayTap, js/main.ts)
  mKey?: any;
  mamaBreast?: any;
  findQ?: string;
  mamaCsec?: any; mamaTerm?: any; sickAgo?: number;
  cmFix?: { id: string; day: string; q?: number } | null;
  mealSlot?: any;
  ob?: any;
  obOpen?: any;
  obPick?: number;   // présentation : séance à laquelle on ajoute un exercice (js/obplan.ts)
  obMiss?: number | null;
  obSw?: { t: string; x: string; more?: boolean } | null;
  obWas?: number | null;
  obP?: any;
  open?: any;
  openX?: any;
  otherBackup?: any;
  pTab?: any;
  poTab?: string;   // v0.10.326 : onglet ouvert dans Stedy+
  skinMy?: [number, number];   // v0.10.326 : les deux teintes du thème perso
  mt?: { q: string; alt: Record<string, number>; off?: string[]; list: any[]; many?: boolean; one?: Record<string, any>; done?: Record<string, { ids: string[]; x: any }> } | null;   // repas écrit en une phrase (v0.10.223)
  recap?: 'week' | 'month';   // bilan de Progrès › Activité (v0.9.58)
  pastCh?: any; clFeed?: boolean; clMore?: string; chMore?: boolean;
  pendingLink?: any;
  pairClub?: boolean; pairT?: string;   // v0.10.380 : « On la fait à deux ? » (guest.ts)
  feedSrc?: string;        // fil : 'all', 'friends', 'clubs' ou 'discover' (js/public.ts)
  cmDraft?: Record<number, string>;   // commentaires pas partis, rendus au champ (v0.10.309)
  cmOpen?: number | null;   // ligne du fil dont les commentaires sont ouverts (js/feedlife.ts)
  invPrev?: any;   // aperçu d'une invitation reçue avant d'avoir un compte (js/friends.ts)
  portion?: any;
  customDay?: string;
  slotDay?: string; slotPl?: string | null; slotOn?: string; qOpen?: string;
  mDay?: string;
  prevFood?: any;
  rank?: any;
  restore?: any;
  shareLink?: any;
  signin?: any;
  statEx?: any;
  summary?: any;
  swapApply?: any;
  weighDay?: any;
}

/** Événement du DOM tel que l'app l'utilise : la cible est un champ ou un élément HTML (value, checked, dataset…). */
export type Ev = KeyboardEvent & PointerEvent & TouchEvent & { target: HTMLInputElement };

/** Options d'un appel au serveur (js/cloud.ts) : body = JSON envoyé, raw = fichier envoyé, blob = fichier reçu. */
export interface CloudOpts {
  method?: string;
  body?: unknown;
  raw?: Blob;
  blob?: boolean;
  auth?: boolean;
  headers?: Record<string, string>;
  /** temps laissé au serveur pour répondre, en ms (sinon netWait, js/cloud.ts) */
  wait?: number;
}

/* ---------- Données sauvegardées (S, localStorage « forme.v3 » et sauvegarde en ligne) ---------- */

/** Un exercice d'une séance type : fourchette de répétitions, charge, progression. */
export interface Exercise {
  id: string;
  name: string;
  sets: number;
  min: number;
  reps: number;
  max: number;
  w: number | null;      // charge en kg (null = à trouver à la première séance)
  inc: number;           // pas de progression en kg
  rest: number;          // repos en secondes
  note: string;
  fails: number;         // échecs d'affilée (allègement après deux)
  bw?: boolean;          // au poids du corps
  [k: string]: any;
}
/** Une séance type du programme (muscu ou parcours cardio). */
export interface Template {
  id: string;
  name: string;
  rotation?: boolean;
  exercises: Exercise[];
  cardio?: any;          // parcours cardio : { track, stage, top… } (js/cardio.ts)
  emergency?: boolean;
  [k: string]: any;
}
/** Une séance faite. */
export interface Session {
  id: string;
  tplId?: string;
  name: string;
  date: string;          // AAAA-MM-JJ
  duration?: number;     // secondes
  results: any[];        // { name, sets, reps, w, outcome, actual, next, record, kp?: 1, la hausse a attendu cette séance (charges gardées au retour d'une pause) ; ratée : wait, cette hausse [charge, reps], pour une correction ; cx : la hausse du coach (js/plusui.ts), 0 : jugé, rien à annoncer }
  note?: string;         // v0.10.208 : note personnelle, jamais partagée
  cardio?: any;          // { track, stage, feel, kcal, km, mod, vig, up }
  [k: string]: any;
}
export interface Settings {

  // profil (v0.9.53, js/profile.ts) : bio, avatar ('' initiale, 'lumi', 'photo'), photo en data URL (256 px), version serveur,
  // objectif montré, vitrine de 3 badges, modification ou photo en attente d'envoi
  bio?: string; av?: string; avPhoto?: string; avV?: number; showGoal?: boolean; showcase?: string[]; profDirty?: boolean; avPending?: boolean;
  advanced?: boolean;
  assistMig?: boolean;
  period?: { start: string; len: number };   // v0.9.45 : cycle de 8 ou 12 semaines (lundi de la 1re semaine)
  unit?: 'kg' | 'lb';   // v0.9.43 : unité des charges
  distUnit?: 'km' | 'mi';   // v0.10.61 : unité des distances (stocké en km)
  bwUnit?: 'kg' | 'lb';   // v0.9.99 : unité du poids du corps (stocké en kg)
  diet?: 'all' | 'vege' | 'vegan' | 'nopork';   // v0.10.40 : régime, filtre les idées de repas
  avoid?: string[];   // v0.10.41 : allergies ou intolérances (g gluten, l lactose, n fruits à coque)
  gear?: Record<string, { plates?: number[]; bar?: number; db?: { step?: number; max?: number } }>;   // v0.9.43 : mes disques et ma barre, par unité
  musclePrio?: Record<string, string>;   // v0.9.42 : objectif par muscle (« up » priorité, « keep » entretien)   // v0.9.39 : tractions assistées passées en assistance négative (fait une fois)   // v0.9.35 : mode avancé (séance libre, retouches en séance, saisie par série, progression au choix, techniques)
  waterOff?: boolean; waterGoal?: number; waterGlass?: number;   // v0.10.210 : eau (masquée, repère et verre en ml)
  news?: number;   // v0.10.214 : dernières nouveautés vues
  gps?: boolean;   // v0.10.213 : mesurer la distance avec le téléphone (cardio dehors)
  timer?: { w: number; r: number; n: number };   // v0.10.206 : minuteur d'intervalles à ta façon (effort, repos, tours)
  deload?: any;   // v0.9.37 : semaine de décharge { start, end, snooze }
  easeBack?: boolean;   // v0.10.318 : false = ne pas alléger tout seul après une pause (absent : allumé)
  backPick?: string;    // v0.10.318 : choix pour une seule coupure, « full », « less » ou « light », puis « :AAAA-MM-JJ » (dernier jour d'entraînement avant elle)
  name: string;
  perWeek: number;
  perWeekLog?: { until: string; n: number }[];
  badgesWon?: string[];
  sound: boolean;
  voice: boolean;
  away?: any;   // v0.10.241 : dernier matériel choisi pour une séance faite ailleurs
  kcalOwn?: string;   // v0.10.409 : jour où la personne a changé elle-même son poids visé ou son objectif : ce changement de calories n'est pas compté au coach
  kcalBy?: number;   // v0.10.245 : objectif de calories choisi d'après la balance (conseil de Nutrition)
  gymVoice?: boolean;   // v0.10.239 : la voix dit la série à venir à la fin du repos
  notif: boolean;
  theme: string;
  skin?: string;   // v0.10.326 : thème de couleurs (js/skins.ts) : un nom, ou « my:teinte,teinte » ; vide : les couleurs d'origine
  /** v0.10.12 · langue de l'interface : 'fr' (par défaut) ou 'en' */
  lang?: string;
  fx: boolean;
  fxSet?: boolean;   // v0.9.95 : choisi dans Réglages (l'emporte sur la détection)
  fxSlow?: boolean;  // trop lent mesuré au démarrage
  kcal: number;
  protein: number;
  kcalSince: string;
  kcalLog?: { until: string; kcal: number; by?: number }[];   // by (v0.10.318) : ce jour-là, l'objectif a changé d'après la balance (Stedy+)
  seasonStart: string;
  rankPauses?: { s: string, e?: string, care?: boolean }[];   // pauses de la série (blessure, maladie, vacances)
  levelUps?: { date: string, from: string, to: string, rebuilt?: boolean }[];   // passages de niveau automatiques (js/plan.ts, v0.9.58)
  lvl?: { t: number, best?: number, f?: Record<string, number> };   // niveau de force du jour et meilleur atteint (js/level.ts)
  lvlShow?: 'none' | 'friends' | 'all';   // qui voit le niveau (rien tant que pas choisi)
  oldRank?: number;   // meilleur rang d'avant la v0.9.55, gardé en badge (-1 : aucun)
  plan: { date: string; kg: number }[];   // courbe d'objectif de poids
  profile?: any;         // réponses de la présentation (js/plan.ts) ; focus: { id, t? } = « Mes priorités » (js/focus.ts)
  goal?: string;
  remind?: any;          // rappel d'entraînement (agenda) ; picked : jours choisis par la personne (js/day.ts)
  plus?: { on: boolean; plan: 'year' | 'month'; since: string; at: number; trial?: string };   // v0.10.311 : Stedy+ (js/plus.ts) ; v0.10.315 : trial = premier jour de l'essai offert
  plusFree?: string;     // v0.10.317 : depuis ce jour, la personne regarde la version gratuite pendant ses jours offerts (à part de plus : ce choix ne doit jamais l'emporter sur un abonnement)
  plusSeen?: 'soon' | 'end';   // v0.10.315 : fin d'essai déjà annoncée sur l'accueil
  plusPop?: { hi?: string; end?: string; up?: string[]; me?: string };   // v0.10.320 : pleins écrans de Stedy+ venus d'eux-mêmes : « Ton mois offert », « Ton mois avec Stedy+ », puis chaque invitation ; me : le dernier jour où la personne a ouvert l'offre elle-même (jours ; js/plus.ts › plusMay). À part de plus, dont la date départage deux appareils
  spendGift?: string;    // v0.10.321 : « Ta vraie dépense », jour où le premier résultat offert a été ouvert, ou « seen » : déjà vu avec Stedy+ (js/spend.ts)
  spendFrom?: string;    // v0.10.321 : premier jour compté dans ce résultat offert : il ne bouge pas quand l'objectif change (le plus ancien des deux téléphones, comme spendGift)
  plusGift?: string;     // v0.10.318 : jour où le coach a offert sa dernière décision (une charge, ou une répétition de plus), en gratuit (une par semaine, js/plusui.ts)
  prevProg?: { ids: string[]; n: number };   // v0.10.278 : séances en rotation avant le dernier changement de programme
  goalAsk?: string;      // v0.10.276 : jour de la réponse à « Viser 2 par semaine ? »
  bkTop?: string;        // v0.10.276 : jour où la carte de sauvegarde a été montrée en haut
  weekSeen?: string;     // v0.10.236 : lundi de la dernière semaine dont le bilan a été vu sur l'accueil
  heroOpen?: boolean;
  healthCloud?: boolean; // accord pour sauvegarder le cycle en ligne (null = jamais demandé)
  bodyLocal?: boolean;  // v0.9.73 : poids, mensurations et repas gardés sur ce téléphone (pas dans la sauvegarde en ligne)
  bodyN?: number;       // combien de fois ce réglage a été coché : le compte a alors été vidé de ces listes (sync.ts)
  healthN?: number;     // combien de fois l'accord pour le cycle a été retiré : pareil
  bars?: any;
  feedPhoto?: boolean;   // proposer une photo de séance pour le fil
  share?: boolean;
  shareKg?: boolean;     // cartes à partager : montrer les charges (non par défaut)
  shareLink?: boolean;   // cartes à partager : QR code et lien d'invitation (oui par défaut)
  shareMsg?: boolean; shareClub?: boolean;   // v0.10.380 · lien dans le message (oui par défaut), mon club sur l'image (non)
  sharePhotoLink?: boolean;   // v0.9.85 · sur ta photo : lien en bas (non par défaut)
  photoStyle?: string;   // v0.9.85 · 'chiffres' | 'bandeau'
  photoRatio?: string;   // v0.9.85 · 'story' | 'post'
  pcHide?: boolean;   // v0.10.311 · « Avant / après » : poids masqué
  photoToFeed?: boolean;   // v0.9.85 · photo de fin de séance aussi dans le fil (oui par défaut)
  socialHide?: boolean;
  feedVis?: 'a' | 'f' | 'p';
  postMoments?: boolean;
}
/** Cycle menstruel, grossesse, post-partum (js/cycle.ts, js/mama.ts). */
export interface Cycle {
  on: boolean;
  mode?: string;         // 'natural' | 'pill' | … | 'preg' | 'post'
  len?: number;
  askNo?: string;        // v0.9.96 : « Pas encore » répondu à « Tes règles sont-elles venues ? » (AAAA-MM-JJ)
  leakOk?: string; medStop?: string; why?: string; advAt?: string;        // v0.10.246 : « J'ai eu un avis médical » : les signes d'alerte notés jusqu'à ce jour sont réglés
  plen?: number;
  pf?: any;
  periods?: { s: string; e?: string }[];
  undo?: { at: number; k: string; periods: any[]; flow: number };
  log?: Record<string, { flow?: number; sym?: string[]; en?: number }>;
  asked?: boolean;
  preg?: any;
  post?: any;
}
export interface State {
  settings: Settings;
  templates: Template[];
  sessions: Session[];
  active: any;                                   // séance en cours
  weights: { date: string; kg: number }[];
  food: Record<string, 'ok' | 'mid' | 'no'>;
  lastBackup: string | null;
  library: Record<string, any>;
  /** v0.10.318 : entraînements faits sans l'app (js/offapp.ts). Ce ne sont pas des séances : rien d'autre que les charges ne les lit. */
  off?: { id: string; d: string; at: number; x: { name: string; inc: number; bw?: boolean; at?: number; p: any[] }[] }[];
  customEx?: Record<string, { name: string; g: string; equip: string; pattern: string }>;   // v0.9.71 : fiches des exercices perso
  care?: { zones: { z: string; s: string; e: string | null; q?: number }[]; sick: { s: string; k: 'light' | 'heavy' } | null; after: number; at?: string; pauseS?: string; hid?: Record<string, string[]>; neckOk?: boolean };   // neckOk (v0.10.318) : a répondu « aucun » à la question de santé sur le cou   // v0.10.140 pauseS : pause de série posée pour maladie ; v0.9.44 : zones ménagées, maladie (sur ce téléphone seulement)
  exMemo?: Record<string, string>;   // v0.9.39 : réglages de machine par exercice (nom normalisé → « siège 4, dossier 2 »)
  meals: Record<string, any[]>;
  measures: any[];
  activities: Record<string, any[]>;
  outing?: any;   // v0.10.214 : sortie libre en cours (sur ce téléphone seulement)
  water?: Record<string, number>;   // v0.10.210 : eau bue par jour, en ml
  skills?: { id: string; at: string; k: number; m: number | null; n: number; adj: number; aim: number; last?: string; hist: { id: string; k: number; v: number }[]; done?: string }[];   // v0.10.230 : défis solo (js/skills.ts)
  goals?: { id: string; x: string; w: number; r: number; at: string; s0: number; done?: string }[];   // v0.10.214 : objectifs de charge (js/lifts.ts)
  recipes?: { id: string; name: string; n: number; ing: any[][]; steps: string[] }[];   // v0.10.209 : recettes de l'utilisateur (js/recipes.ts)
  steps?: Record<string, { s?: number; o?: number; l?: number[] }>;   // v0.10.238 : crans de chaque machine (nom normalisé), dans l'unité des charges ; {} : demandé, inconnu
  scans?: Record<string, any>;   // v0.10.237 : codes-barres retenus (js/foodlog.ts)
  mealSets?: any[];              // v0.10.237 : repas types
  favs?: Record<string, number>;   // v0.10.363 : recettes au cœur, { identifiant : date } (js/dishes.ts)
  shop?: { id: string; n: string; g?: number; u?: string; ok?: boolean; c?: number }[];   // liste de courses
  menu?: { s: string; g: number; at: number; d: Record<string, Partial<Record<'P' | 'D' | 'C' | 'S', [string, number, number?]>>>; sh?: Record<string, Partial<Record<'P' | 'D' | 'C' | 'S', [string, number, number?]>>> };   // v0.10.311 : menu de la semaine (js/menu.ts)
  mob?: Record<string, { id: string; r: string; min: number }[]>;   // v0.10.206 : routines de mobilité faites, par jour
  social: { pid: string; challenges: any[]; friends: any[]; chLeft?: Record<string, string>, duos?: Record<string, string>, meetOk?: Record<string, string> };
  cycle: Cycle;
  onboarded: boolean;
  owner?: string;                                // compte auquel ces données appartiennent
  stuckReset?: Record<string, string>;            // v0.9.89 : « Alléger et repartir » : date à partir de laquelle la stagnation se recompte
}
