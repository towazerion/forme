import { cloudFetch, cloudOn } from './cloud.ts';
import { APP_VERSION, S, UI } from './core.ts';
/* Stedy · errors.ts : quand l'app plante sur un téléphone, on l'apprend (sinon personne ne le saurait).
   · Seulement les erreurs que l'app n'a pas prévues (window « error » et « unhandledrejection ») ; pas les coupures
     de réseau, ni les erreurs d'extensions du navigateur.
   · Envoyé : version, écran, message, pile d'appels (noms de fichiers et lignes), type d'appareil (« Android 14 · Chrome »).
     Rien qui identifie la personne : ni compte, ni e-mail (masqués s'il y en avait un dans le message), ni données.
   · Au plus 5 erreurs différentes par ouverture de l'app ; le serveur en garde au plus 300 par heure, 90 jours
     (table app_errors, lisible seulement dans le tableau de bord Supabase).
   Module ES : il importe ce qu'il utilise des autres fichiers de js/ (point d'entrée : js/app.ts). */

export const ERR_MAX = 5;
export const errSent = new Set<string>();

/** « Android 14 · Chrome », « iPhone iOS 17 · Safari », « Windows · Edge »… (jamais la chaîne complète du navigateur). */
export function deviceTxt(ua = typeof navigator !== 'undefined' ? navigator.userAgent || '' : '') {
  const os = /Android (\d+)/.exec(ua)?.[0]
    || (/iPhone|iPad/.test(ua) ? `${/iPad/.test(ua) ? 'iPad' : 'iPhone'} iOS ${/OS (\d+)/.exec(ua)?.[1] || ''}`.trim() : '')
    || (/Windows/.test(ua) ? 'Windows' : /Mac OS X/.test(ua) ? 'Mac' : /Linux/.test(ua) ? 'Linux' : '');
  const br = /Edg\//.test(ua) ? 'Edge' : /SamsungBrowser/.test(ua) ? 'Samsung Internet' : /Firefox\//.test(ua) ? 'Firefox'
    : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : '';
  return [os, br].filter(Boolean).join(' · ');
}

/** Écran où l'erreur est arrivée (onglet, séance en cours, édition…). */
export const screenTxt = () => [UI.tab, S.active ? 'séance' : '', UI.editTpl ? 'édition' : '', UI.summary ? 'bilan' : ''].filter(Boolean).join(' › ');

/** Erreurs qui ne disent rien de l'app : réseau, extensions, bruit connu des navigateurs. */
export function ignoredError(msg: string, stack = '') {
  return !msg
    || /Failed to fetch|NetworkError|Load failed|network|offline|cloud_off|AbortError|The user aborted/i.test(msg)
    || /ResizeObserver loop|^Script error\.?$/i.test(msg)
    || /(chrome|moz|safari)-extension:\/\//.test(stack);
}

/** Ce qui part au serveur : textes raccourcis, adresses e-mail masquées, chemins réduits au nom du fichier. */
export function errorPayload(err, screen = screenTxt(), device = deviceTxt()) {
  const msg = String(err?.message ?? err ?? '').replace(/[^\s@]+@[^\s@]+\.[^\s@]+/g, '[e-mail]').slice(0, 300);
  // v0.10.165 : les lignes de pile de Safari et Firefox (« fn@index.js:12:34 ») ne sont plus prises pour des e-mails
  const stack = String(err?.stack || '').replace(/https?:\/\/[^\s)]*\/([^/\s)]+)/g, '$1').split('\n').map((l) => (/:\d+:\d+\)?$/.test(l.trim()) ? l : l.replace(/[^\s@]+@[^\s@]+\.[^\s@]+/g, '[e-mail]'))).join('\n').slice(0, 1500);
  return { p_app: APP_VERSION, p_screen: String(screen || '').slice(0, 40), p_msg: msg, p_stack: stack, p_device: device };
}

/** Envoie une erreur (une seule fois par message et par ouverture, 5 au plus). Ne fait jamais planter l'app. */
export function reportError(err) {
  try {
    if (import.meta.env?.DEV || !cloudOn()) return false;
    const p = errorPayload(err);
    if (ignoredError(p.p_msg, p.p_stack) || errSent.has(p.p_msg) || errSent.size >= ERR_MAX) return false;
    errSent.add(p.p_msg);
    cloudFetch('/rest/v1/rpc/log_error', { method: 'POST', body: p, auth: false }).catch(() => {});
    return true;
  } catch (e) { return false; }
}

/** v0.10.407 · Message écrit dans « Signaler un problème » : la même route que les rapports d'erreur (écran « message »), avec ou sans compte, sans rien qui dise de qui il vient.
    Une panne de réseau remonte à l'écran : le texte reste, on réessaie. En développement, rien ne part (le journal est celui de la vraie app). */
export const NOTE_LEN = 480;
export async function sendBugNote(txt: string) {
  const p = errorPayload({ message: '' }, 'message'), clean = String(txt).trim().replace(/[^\s@]+@[^\s@]+\.[^\s@]+/g, '[e-mail]').slice(0, NOTE_LEN);
  if (import.meta.env?.DEV) return;
  await cloudFetch('/rest/v1/rpc/log_error', { method: 'POST', body: { ...p, p_msg: clean, p_stack: '' }, auth: false });
}

/** v0.10.1 · même chose, sous un nom à nous (reportError existe aussi dans le navigateur : on pourrait appeler le sien sans le voir). */
export const logAppError = (err) => reportError(err);
/** Au démarrage : écoute les erreurs non prévues. */
export function errorsBoot() {
  try {
    addEventListener('error', (e: ErrorEvent) => reportError(e.error || e.message));
    addEventListener('unhandledrejection', (e: PromiseRejectionEvent) => reportError(e.reason));
  } catch (e) { /* hors navigateur */ }
}
