import EN from './i18n-en.ts';
/* Forme · i18n.ts : traduction de l'interface (v0.10.12).
   Principe : le texte français reste dans le code et sert de clé. tr('Démarrer') rend « Start » en anglais
   si le dictionnaire (js/i18n-en.ts) le connaît, sinon le français : on traduit l'app écran par écran,
   sans jamais casser l'affichage. Variables : tr('{n} exercices', { n: 6 }).
   Le dictionnaire est inclus dans l'app (pas chargé à la demande) : pas de flash en français au démarrage.
   La langue vient du réglage S.settings.lang ('fr' par défaut). L'anglais reste à choisir dans Réglages
   tant que la traduction n'est pas complète (« English (beta) »).
   Module ES : il importe ce qu'il utilise des autres fichiers de js/ (point d'entrée : js/app.ts). */

/** Le dictionnaire, pour les tests. */
export const DICT_EN: Record<string, string> = EN;
export const LANGS: [string, string][] = [['fr', 'Français'], ['en', 'English']];
let lang = 'fr';
/** Langue en cours : 'fr' ou 'en'. */
export const getLang = () => lang;
/** Change la langue (sans redessiner) ; met aussi à jour <html lang> pour les lecteurs d'écran. */
export function setLang(l) {
  lang = l === 'en' ? 'en' : 'fr';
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
export function tr(fr: string, vars?: Record<string, unknown>) {
  let s = (lang === 'en' && ((EN as Record<string, string>)[fr] || dynEN(fr))) || fr;
  if (vars) s = s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m));
  // v0.10.54 · « 77 % » ne se coupe jamais en fin de ligne : espace insécable entre le nombre et %
  if (typeof s !== 'string') return s;
  if (s.includes(' %')) s = s.replace(/(\d) %/g, '$1\u00a0%');
  // v0.10.73 · en français, « ? », « ! », « : » et « ; » ne commencent jamais une ligne (espace insécable devant, comme « % »)
  if (lang !== 'en' && / [?!:;]/.test(s)) s = s.replace(/ ([?!:;])/g, '\u00a0$1');
  return s;
}
/** Faut-il le pluriel pour n ? En français à partir de 2 (0 semaine), en anglais dès que n ≠ 1 (0 weeks). */
export const pl = (n) => (lang === 'en' ? Math.abs(n) !== 1 : Math.abs(n) >= 2);
/** Nombre au format de la langue (1 950 ou 1,950). */
export const nf = (n) => Number(n).toLocaleString(LOC());
