/* Stedy · i18n.ts : traduction de l'interface (v0.10.12).
   Principe : le texte français reste dans le code et sert de clé. tr('Démarrer') rend « Start » en anglais
   si le dictionnaire (js/i18n-en.ts) le connaît, sinon le français : on traduit l'app écran par écran,
   sans jamais casser l'affichage. Variables : tr('{n} exercices', { n: 6 }).
   v0.10.75 · le dictionnaire (300 Ko) est chargé à la demande (loadEN) : les francophones ne le téléchargent plus.
   Pas de flash en français : app.ts l'attend avant le premier affichage si la langue enregistrée est l'anglais.
   La langue vient du réglage S.settings.lang ('fr' par défaut). L'anglais reste à choisir dans Réglages
   tant que la traduction n'est pas complète (« English (beta) »).
   Module ES : il importe ce qu'il utilise des autres fichiers de js/ (point d'entrée : js/app.ts). */

/** Le dictionnaire anglais (vide tant que loadEN n'a pas fini) ; sert aussi à l'import Strong / Hevy. */
let EN: Record<string, string> = {};
export let DICT_EN: Record<string, string> = EN;
let enP: Promise<void> | null = null, enOK = false;
/** v0.10.75 · charge le dictionnaire anglais (une seule fois ; il est dans le cache hors ligne comme le reste). */
export function loadEN(): Promise<void> {
  return (enP ||= import('./i18n-en.ts').then((m) => { EN = m.default; DICT_EN = EN; enOK = true; }).catch((e) => { enP = null; throw e; }));
}
/** Le dictionnaire anglais est-il là ? */
export const enLoaded = () => enOK;
export const LANGS: [string, string][] = [['fr', 'Français'], ['en', 'English']];
let lang = 'fr', said: (() => void) | null = null;
/** Prévenu quand la langue change. */
export const onLang = (f: () => void) => { said = f; };
/** Langue en cours : 'fr' ou 'en'. */
export const getLang = () => lang;
/** Change la langue (sans redessiner) ; met aussi à jour <html lang> pour les lecteurs d'écran. */
export function setLang(l) {
  const was = lang; lang = l === 'en' ? 'en' : 'fr'; if (was !== lang) said?.();
  try { if (typeof document !== 'undefined' && document.documentElement) document.documentElement.lang = lang; } catch (e) { /* ignoré */ }
  // v0.10.48 · le manifest suit la langue : installée en anglais, l'app a son nom, sa description et ses raccourcis en anglais
  try {
    const m = typeof document !== 'undefined' && document.querySelector<HTMLLinkElement>('link[rel="manifest"]');
    if (m) { const h = m.getAttribute('href') || '', n = h.replace(/manifest(-en)?\.webmanifest/, lang === 'en' ? 'manifest-en.webmanifest' : 'manifest.webmanifest'); if (n !== h) m.setAttribute('href', n); }
  } catch (e) { /* ignoré */ }
  return lang;
}
/** Locale des dates et des nombres. */
export const LOC = () => (lang === 'en' ? 'en-US' : 'fr-FR');
/** Texte traduit ; {nom} est remplacé par vars.nom. */
/** v0.10.67 · noms enregistrés avec un nombre (on ne peut pas les mettre au dictionnaire) : résumé d'une journée de repas allégée. */
const dynEN = (fr) => { const m = typeof fr === 'string' && /^Journée \((\d+) aliments\)$/.exec(fr); return m ? `Day (${m[1]} foods)` : null; };
/** v0.10.161 · valeur propre d'un dictionnaire : un nom venu d'un lien (« constructor », « toString », « __proto__ ») ne doit pas trouver ce qu'Object hérite. */
export const own = (o, k) => (o && typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k) ? o[k] : undefined);
export function tr(fr: string, vars?: Record<string, unknown>) {
  let s = (lang === 'en' && (own(EN, fr) || dynEN(fr))) || fr;
  if (vars) s = s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m));
  // v0.10.54 · « 77 % » ne se coupe jamais en fin de ligne : espace insécable entre le nombre et %
  if (typeof s !== 'string') return s;
  if (s.includes(' %')) s = s.replace(/(\d) %/g, '$1\u00a0%');
  // v0.10.73 · en français, « ? », « ! », « : » et « ; » ne commencent jamais une ligne (espace insécable devant, comme « % »)
  if (lang !== 'en' && / [?!:;]/.test(s)) s = s.replace(/ ([?!:;])/g, '\u00a0$1');
  // v0.10.254 · les guillemets restent collés à leur mot (« Détails » se coupait juste après « )
  if (lang !== 'en' && (s.includes('« ') || s.includes(' »'))) s = s.replace(/« /g, '«\u00a0').replace(/ »/g, '\u00a0»');
  return s;
}
/** Faut-il le pluriel pour n ? En français à partir de 2 (0 semaine), en anglais dès que n ≠ 1 (0 weeks). */
export const pl = (n) => (lang === 'en' ? Math.abs(n) !== 1 : Math.abs(n) >= 2);
/** Nombre au format de la langue (1 950 ou 1,950). */
// v0.10.155 : formateur gardé par langue (même résultat que toLocaleString, sans en recréer un à chaque nombre)
const NF = new Map<string, Intl.NumberFormat>();
export const nf = (n) => { const l = LOC(); let f = NF.get(l); if (!f) { f = new Intl.NumberFormat(l); NF.set(l, f); } return f.format(Number(n)); };
