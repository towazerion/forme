/* Forme · saisie.ts : ce qu'on tape dans une feuille, et par où on en revient (v0.10.295).
   Module ES : il importe ce qu'il utilise des autres fichiers de js/ (point d'entrée : js/app.ts).
   Une feuille fermée d'un appui à côté, tirée vers le bas ou quittée par Retour jetait ce qui était écrit, sans un mot (10 formulaires sur 11).
   Le contenu est gardé tel quel quelques secondes : « Modifications non enregistrées · Reprendre ». « Modifier la séance » a son propre brouillon (histedit.ts › edLeave).
   Retour du téléphone et Échap : une feuille ouverte depuis une liste ramène à cette liste, au lieu de tout fermer. */
import { $, UI } from './core.ts';
import { tr } from './i18n.ts';
import { hideToast, showSheet, toast } from './ui.ts';

/** Champs qui ne sont pas une saisie à garder : recherches, réglages à − et +, calculatrice, codes reçus, article à ajouter. */
const NOT_KEPT = '[type="search"], [type="password"], [type="file"], [type="checkbox"], [type="radio"], [type="range"], [type="date"], [type="time"], [readonly], #step-val, #mx-w, #mx-r, #scan-code, #si-code, #rc-in, #fr-code, #club-code, #link-in, #shop-in';
/** Boutons « Retour à la liste », « Tous les circuits »… : Retour et Échap les suivent. */
export const BACK = ['meal-back', 'ci-list', 'mob-list', 'learn-list', 'sk-list', 'pl-list', 'ex-peek-back', 'ex-browse-back', 'feel-back', 'rc-open'];
type Field = { value: string; defaultValue: string };
/** Y a-t-il quelque chose à perdre ? again : on a tapé dans cette feuille, redessinée depuis (la valeur d'origine a suivi). */
export const typedIn = (fields: Field[], again = false) => fields.some((f) => f.value.trim() !== '' && (again || f.value !== f.defaultValue));
const fieldsOf = (body: Element) => [...body.querySelectorAll<HTMLInputElement>('input, textarea')].filter((f) => !f.matches(NOT_KEPT) && f.getClientRects().length > 0);
const titleNow = () => $('#sheet-title')?.textContent || '';
const shut = () => { const s = $('#sheet'); return !s || s.hidden || s.classList.contains('closing'); };
let typed = '', draft: object | null = null, root = '', open = false;

/** Ce qui est tapé et pas enregistré : rend de quoi le remettre, ou rien. */
function takeDraft() {
  const s = $('#sheet'), body = $('#sheet-body'); if (!body?.querySelectorAll || shut() || body.querySelector('#he-date')) return null;
  const was = typed === titleNow(); typed = '';
  if (!typedIn(fieldsOf(body), was) && !(UI.rcE?.touched && body.querySelector('#rc-name'))) return null;
  // la feuille ne suffit pas : la recette, la fiche perso ou la séance où l'on ajoute sont dans UI, que la fermeture vide
  const title = titleNow(), nodes = [...body.childNodes], top = s.classList.contains('top'), { tray, rcE, cx, pickFor, editTpl, portion, customDay } = UI, day = tray?.day;
  return () => {
    $('#sheet-title').textContent = title; body.replaceChildren(...nodes); Object.assign(UI, { tray, rcE, cx, pickFor, portion, customDay }); if (body.querySelector('#cx-name')) UI.editTpl = editTpl;
    if (tray && tray.day !== day) { UI.customDay = tray.day; if (portion && !portion.id) portion.day = tray.day; }   // rangé à « hier soir » entre-temps
    s.classList.toggle('top', top); showSheet(); typed = title;
  };
}
/** « Reprendre » est à l'écran : un autre message ne prend pas sa place (foodlog.ts › eveSay). */
export const offered = () => !!draft && !!$('#toast')?.classList?.contains('show') && !!$('#toast').textContent?.startsWith(tr('Modifications non enregistrées'));
function offer(back: (() => void) | null) {
  if (!back) return;
  const mine = draft = {};
  toast(tr('Modifications non enregistrées'), () => { if (draft !== mine) return; draft = null; back(); }, tr('Reprendre'));
}
/** Lu juste avant la fermeture (main.ts › sheet-close). « Annuler » est une réponse : rien n'est proposé. */
const cancels = (el?: HTMLElement) => !!el?.closest?.('#sheet-body') && el.textContent.trim() === tr('Annuler');
export function keepTyping(el?: HTMLElement) {
  if (cancels(el)) { typed = ''; return; }
  offer(takeDraft());
}
/** Le bouton de retour de cette feuille, si elle a été ouverte depuis une autre. */
export function sheetBack(): HTMLElement | null {
  if (shut() || !root || titleNow() === root) return null;
  return [...document.querySelectorAll<HTMLElement>('#sheet-body button.plain[data-action]')].find((b) => BACK.includes(b.dataset.action) && b.getClientRects().length > 0) || null;
}

/** Entrée au dernier champ enregistre, pour ces boutons seulement : ce qui reste sur le téléphone et se corrige. Publier, inviter, créer un club, ajouter une séance passée : le bouton, exprès. */
export const ENTER_SAVES = ['portion-ok', 'meal-custom', 'rc-save', 'measure-save', 'pf-save', 'lg-save', 'cx-save', 'act-ok', 'goal-set'];
/** Entrée : le champ suivant, sinon le bouton qui enregistre, sinon le clavier se ferme. */
export const nextField = <T>(list: T[], from: T): T | null => { const i = list.indexOf(from); return i < 0 ? null : list[i + 1] || null; };
const goBtn = (body: Element) => [...body.querySelectorAll<HTMLButtonElement>('button.primary')].filter((b) => !b.disabled && ENTER_SAVES.includes(b.dataset.action) && b.getClientRects().length > 0).at(-1) || null;
export function enterNext(f: HTMLInputElement) {
  const body = f.closest('#sheet-body'); if (!body || f.matches(NOT_KEPT)) return false;   // un interrupteur, une date : Entrée garde son rôle
  const nx = nextField(fieldsOf(body), f); if (nx) { nx.focus(); if (nx.tagName === 'INPUT') nx.select?.(); } else { const b = goBtn(body); if (b) b.click(); else f.blur(); }
  return true;
}

if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
  document.addEventListener('input', (e) => { const t = e.target as HTMLInputElement; if (t?.closest?.('#sheet-body') && t.matches('input, textarea') && !t.matches(NOT_KEPT)) typed = titleNow(); });
  // « Retour à la liste » avec un formulaire commencé : même message
  document.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement)?.closest?.<HTMLElement>('#sheet-body [data-action]'); if (!b || !BACK.includes(b.dataset.action)) return;
    if (cancels(b) && e.isTrusted) { typed = ''; return; }   // le doigt sur « Annuler » ; la touche Retour du téléphone, elle, garde la saisie
    const back = takeDraft(); if (back) setTimeout(() => offer(back), 0);
  }, true);
  // la touche du clavier dit ce qu'elle fera : « Suivant » ou « OK »
  document.addEventListener('focusin', (e) => { const t = e.target as HTMLInputElement, body = t?.closest?.('#sheet-body'); if (!body || t.tagName !== 'INPUT' || t.matches(NOT_KEPT) || t.hasAttribute('enterkeyhint')) return; t.enterKeyHint = nextField(fieldsOf(body), t) ? 'next' : 'done'; });
  addEventListener('forme:sheet', () => {
    const s = $('#sheet'); if (!s) return;
    if (s.hidden) { open = false; root = typed = ''; return; }
    if (shut()) return;
    if (!open) { open = true; root = titleNow(); }
    if (typed !== titleNow()) typed = '';   // validée ou quittée : la prochaine feuille du même nom repart de zéro
    // une autre feuille s'ouvre : l'ancienne saisie ne se propose plus (elle prendrait sa place)
    if (draft) { draft = null; if ($('#toast')?.textContent?.startsWith(tr('Modifications non enregistrées'))) hideToast(); }
  });
}
