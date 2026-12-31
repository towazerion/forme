/* Stedy · saisie.ts : ce qu'on tape dans une feuille, et par où on en revient (v0.10.295).
   Module ES : il importe ce qu'il utilise des autres fichiers de js/ (point d'entrée : js/app.ts).
   Une feuille fermée d'un appui à côté, tirée vers le bas ou quittée par Retour jetait ce qui était écrit, sans un mot (10 formulaires sur 11).
   Le contenu est gardé tel quel quelques secondes : « Modifications non enregistrées · Reprendre ». « Modifier la séance » a son propre brouillon (histedit.ts › edLeave).
   Retour du téléphone et Échap : une feuille ouverte depuis une liste ramène à cette liste, au lieu de tout fermer. */
import { $, DATA_V, UI } from './core.ts';
import { hereAny } from './compose.ts';
import { eveSay } from './foodlog.ts';
import { mealTitle } from './nutrition.ts';
import { edLeave } from './histedit.ts';
import { tr } from './i18n.ts';
import { offLeave } from './offapp.ts';
import { ACTIONS } from './main.ts';
import { refreshFollowBtn } from './public.ts';
import { buzz, hideToast, ic, showSheet, toast } from './ui.ts';

/** Champs qui ne sont pas une saisie à garder : recherches, réglages à − et +, calculatrice, codes reçus, article à ajouter. */
const NOT_KEPT = '[type="search"], [type="password"], [type="file"], [type="checkbox"], [type="radio"], [type="range"], [type="date"], [type="time"], [readonly], #step-val, #mx-w, #mx-r, #scan-code, #si-code, #rc-in, #fr-code, #club-code, #link-in, #shop-in, #q-in';
/** Boutons « Retour à la liste », « Tous les circuits »… : Retour et Échap les suivent. */
export const BACK = ['meal-back', 'ci-list', 'mob-list', 'learn-list', 'sk-list', 'pl-list', 'ex-peek-back', 'ex-browse-back', 'rc-open', 'plus-open', 'cp-all'];
/** Boutons qui ouvrent une feuille de lecture ou une liste par-dessus une autre : Retour rend celle d'avant, à la même place. Depuis la loupe : tous.
    Jamais une feuille qui enregistre (série, charge, repas) : revenir dessus la validerait deux fois. */
export const OPENS = ['plus-open', 'bravo-list', 'fr-open', 'period-open', 'ex-sheet', 'sess-list', 'sess-sets', 'ex-peek', 'xr-find', 'learn', 'rc-view', 'rc-new', 'rc-edit', 'ci-open', 'mob-open', 'sk-open', 'pl-open', 'session-open', 'act-see', 'away-open', 'out-open', 'ci-list', 'mob-list', 'sk-list', 'learn-list', 'pl-list', 'rc-open', 'act-other', 'he-past', 'tm-open', 'mv-open', 'pub-profile', 'pub-follows', 'note-open', 'shop-open', 'days-open', 'feel-sick', 'feel-help', 'care-open', 'rc-eat', 'he-edit', 'sk-test', 'sk-start', 'sm-open', 'sm-start', 'sm-keep', 'lf-open', 'lf-see', 'lf-more', 'lf-tray', 'wm-open', 'wm-day', 'wm-week', 'wm-new', 'wm-shop', 'wm-pick', 'sp-open', 'bm-open', 'by-open', 'pc-open', 'year-card', 'mv-prio', 'plus-stop', 'off-open', 'off-edit', 'plus-all', 'fo-open', 'fo-own', 'fo-see', 'fo-t', 'sm-z'];
/** Listes et bilans à refaire au retour si quelque chose a changé entre-temps (séance corrigée, recette renommée) ; les abonnements viennent du serveur : toujours. */
export const REDO = ['ag-week', 'rc-open', 'rc-view', 'sk-list', 'sk-open', 'days-open', 'session-open', 'shop-open', 'pub-follows', 'feel-open', 'feel-sick', 'sick-open', 'lf-open', 'wm-open', 'wm-pick', 'bm-open', 'off-open'];
const ALWAYS = ['pub-follows', 'feel-open'];   // la feuille d'avant ne se devine pas de ses seuls boutons : réponses « Comment tu te sens ? », liste du serveur
type By = { a: string; d: Record<string, string>; at: number };
type Snap = { title: string; nodes: ChildNode[]; y: number; top: boolean; from: HTMLElement; at: number; by: By | null; v: number; ctx: Partial<typeof UI>; view: string; inner: [string, number, number][] };
let stack: Snap[] = [], next: Snap | null = null, popping = false, tap: By | null = null, by: By | null = null;
/** Ce qu'une feuille garde dans UI : l'assiette et son jour, la recette ou l'exercice en cours. Il revient avec elle (sinon l'assiette « d'hier soir » recevait le repas suivant). */
const ctxNow = () => { const { tray, rcE, cx, pickFor, portion, customDay, mealSlot, off, xr } = UI; return { tray, rcE, cx, pickFor, portion, customDay, mealSlot, off, xr }; };
type Field = { value: string; defaultValue: string };
/** Y a-t-il quelque chose à perdre ? again : on a tapé dans cette feuille, redessinée depuis (la valeur d'origine a suivi). */
export const typedIn = (fields: Field[], again = false) => fields.some((f) => f.value.trim() !== '' && (again || f.value !== f.defaultValue));
const fieldsOf = (body: Element) => [...body.querySelectorAll<HTMLInputElement>('input, textarea')].filter((f) => !f.matches(NOT_KEPT) && f.getClientRects().length > 0);
const titleNow = () => { const t = $('#sheet-title'); return t?.querySelector?.('.nu-when') ? tr('Ajouter un repas') : t?.textContent || ''; };   // v0.10.349 : son titre est le moment, qui change ; la feuille reste la même
const putTitle = (title: string) => { const t = $('#sheet-title'); t.textContent = title; if (title === tr('Ajouter un repas') && UI.mealSlot) t.innerHTML = mealTitle(UI.mealSlot); };
const shut = () => { const s = $('#sheet'); return !s || s.hidden || s.classList.contains('closing'); };
let typed = '', draft: object | null = null, root = '', open = false, shown = '';

/** Ce qui est tapé et pas enregistré : rend de quoi le remettre, ou rien. */
function takeDraft() {
  const s = $('#sheet'), body = $('#sheet-body'); if (!body?.querySelectorAll || shut() || body.querySelector('#he-date, #he-km, #off-list')) return null;
  const was = typed === titleNow(); typed = '';
  if (!typedIn(fieldsOf(body), was) && !(UI.rcE?.touched && body.querySelector('#rc-name'))) return null;
  // la feuille ne suffit pas : la recette, la fiche perso ou la séance où l'on ajoute sont dans UI, que la fermeture vide
  const title = titleNow(), nodes = [...body.childNodes], top = s.classList.contains('top'), { tray, rcE, cx, pickFor, editTpl, portion, customDay, xr } = UI, day = tray?.day;
  return () => {
    putTitle(title); body.replaceChildren(...nodes); Object.assign(UI, { tray, rcE, cx, pickFor, portion, customDay, xr }); if (body.querySelector('#cx-name')) UI.editTpl = editTpl;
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
function backBtn(): HTMLElement | null {
  if (shut() || !root || titleNow() === root) return null;
  return [...document.querySelectorAll<HTMLElement>('#sheet-body button.plain[data-action]')].find((b) => BACK.includes(b.dataset.action) && b.getClientRects().length > 0) || null;
}

/** La feuille d'avant, s'il y en a une : à appeler pour y revenir. */
export function sheetBack(): (() => void) | null {
  if (shut()) return null;
  if (stack.length) return popSheet;
  if (UI.tray?.way && !UI.tray.home && $('#add-home') && !hereAny()) return () => ACTIONS['add-home']({ dataset: {} });   // v0.10.352 : rien dans l'assiette : retour au choix
  const b = backBtn(); return b ? () => b.click() : null;
}
function popSheet() {
  const p = stack.pop(); if (!p) return;
  const back = takeDraft(), s = $('#sheet'), body = $('#sheet-body');
  const again = p.by && REDO.includes(p.by.a) && (p.v !== DATA_V || ALWAYS.includes(p.by.a));
  const seek = p.nodes.map((n) => (n as HTMLInputElement).matches?.('input[type="search"]') ? n as HTMLInputElement : null).find((x) => x?.value);
  if (UI.hE) edLeave();   // « Modifier la séance » a son propre brouillon
  offLeave();   // « Séances sans l'app » aussi
  if (UI.tray && UI.tray !== p.ctx.tray) eveSay();
  Object.assign(UI, p.ctx); if (UI.feel && p.view) UI.feel.view = p.view;   // « Pas au top » : choix, questions ou maladie, la vue de cette feuille-là
  s.classList.toggle('top', p.top); by = p.by;
  popping = true;
  try { if (again) ACTIONS[p.by.a]({ dataset: { ...p.by.d }, closest: () => null, back: true }); if (!again || titleNow() !== p.title) { putTitle(p.title); body.replaceChildren(...p.nodes); showSheet(); } } finally { popping = false; }
  const q = again && seek?.id ? document.getElementById(seek.id) as HTMLInputElement | null : null; if (q && q.value !== seek.value) { q.value = seek.value; q.dispatchEvent(new Event('input', { bubbles: true })); }   // liste refaite : la recherche aussi
  const fo: HTMLElement | null = again ? null : body.querySelector('[data-action="pub-follow"]'); if (fo) refreshFollowBtn(fo.dataset.id);   // suivi depuis la feuille quittée
  body.scrollTop = p.y; for (const [id, y, x] of p.inner) { const e = document.getElementById(id); if (e) { e.scrollTop = y; e.scrollLeft = x; } }   // v0.10.311 : de côté aussi (la page du bilan de l'année)
  if (p.from.isConnected) p.from.focus({ preventScroll: true });
  offer(back);
}
/** Flèche en haut à gauche : seulement quand il y a une feuille où revenir. Croix en haut à droite : toujours, sur toutes les feuilles (v0.10.299 : « Fermer » était au bout de la liste, et sept feuilles n'avaient rien pour sortir). */
function drawBack() {
  const p = $('#sheet')?.querySelector?.('.sheet-panel'); if (!p?.append) return;
  let b = p.querySelector('.sheet-back'); const on = !!sheetBack();
  if (!b && on) { b = document.createElement('button'); b.type = 'button'; b.className = 'icon sheet-back'; b.dataset.action = 'sheet-back'; b.innerHTML = ic('chevL'); p.insertBefore(b, p.querySelector('h2')); }
  if (b) { b.hidden = !on; b.setAttribute('aria-label', tr('Retour')); }
  if (!p.querySelector('.sheet-x')) { const x = document.createElement('button'); x.type = 'button'; x.className = 'icon sheet-x'; x.dataset.action = 'sheet-close'; x.innerHTML = ic('x'); p.insertBefore(x, $('#sheet-body')); }
  p.querySelector('.sheet-x').setAttribute('aria-label', tr('Fermer'));   // la langue peut changer
}

/** L'assiette n'est plus vide (ou l'est de nouveau) : la flèche suit. */
export const refreshBack = () => { if (open) drawBack(); };

/** Entrée au dernier champ enregistre, pour ces boutons seulement : ce qui reste sur le téléphone et se corrige. Publier, inviter, créer un club, ajouter une séance passée : le bouton, exprès. */
export const ENTER_SAVES = ['portion-ok', 'q-ok', 'meal-custom', 'rc-save', 'measure-save', 'pf-save', 'lg-save', 'cx-save', 'act-ok', 'aim-save', 'goal-set'];
/** Entrée : le champ suivant, sinon le bouton qui enregistre, sinon le clavier se ferme. */
export const nextField = <T>(list: T[], from: T): T | null => { const i = list.indexOf(from); return i < 0 ? null : list[i + 1] || null; };
const goBtn = (body: Element) => [...body.querySelectorAll<HTMLButtonElement>('button.primary, button.q-ok')].filter((b) => !b.disabled && ENTER_SAVES.includes(b.dataset.action) && b.getClientRects().length > 0).at(-1) || null;
export function enterNext(f: HTMLInputElement) {
  const body = f.closest('#sheet-body'); if (!body || f.matches(NOT_KEPT)) return false;   // un interrupteur, une date : Entrée garde son rôle
  const nx = nextField(fieldsOf(body), f); if (nx) { nx.focus(); if (nx.tagName === 'INPUT') nx.select?.(); } else { const b = goBtn(body); if (b) b.click(); else f.blur(); }
  return true;
}

if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
  document.addEventListener('input', (e) => { const t = e.target as HTMLInputElement; if (t?.closest?.('#sheet-body') && t.matches('input, textarea') && !t.matches(NOT_KEPT)) typed = titleNow(); });
  // « Retour à la liste » avec un formulaire commencé : même message
  document.addEventListener('click', (e) => {
    const any = (e.target as HTMLElement)?.closest?.<HTMLElement>('[data-action]'); tap = any ? { a: any.dataset.action, d: { ...any.dataset } as Record<string, string>, at: Date.now() } : null;
    const b = any?.closest<HTMLElement>('#sheet-body [data-action]'); next = null; if (!b || shut()) return;
    if (cancels(b) && e.isTrusted) { typed = ''; return; }   // le doigt sur « Annuler » ; la touche Retour du téléphone, elle, garde la saisie
    const a = b.dataset.action, body = $('#sheet-body');
    // « Tous les circuits » en bas : la même chose que la flèche, à la même place dans la liste
    if (b.matches('button.plain') && BACK.includes(a) && stack.at(-1)?.by?.a === a) { e.stopPropagation(); buzz(6); popSheet(); return; }
    if (BACK.includes(a) && !OPENS.includes(a) || b.matches('button.plain') && BACK.includes(a)) { const back = takeDraft(); if (back) setTimeout(() => offer(back), 0); return; }
    // v0.10.311 : un bouton marqué « Stedy+ » ouvre l'offre par-dessus : Retour rend la feuille d'où l'on vient
    if (OPENS.includes(a) || b.querySelector('.plus-tag') || (a === 'meal-pick' && !UI.tray) || (body.querySelector('#find-q') && a !== 'sheet-close')) next = { title: titleNow(), nodes: [...body.childNodes], y: body.scrollTop, top: $('#sheet').classList.contains('top'), from: b, at: Date.now(), by, v: DATA_V, ctx: ctxNow(), view: UI.feel?.view, inner: [...body.querySelectorAll('[id]')].filter((e) => e.scrollTop > 0 || e.scrollLeft > 0).map((e): [string, number, number] => [e.id, e.scrollTop, e.scrollLeft]) };
  }, true);
  // recherche : la feuille ne rétrécit plus à chaque lettre
  document.addEventListener('focusin', (e) => { const t = e.target as HTMLElement, p = t?.closest?.<HTMLElement>('.sheet-panel'); if (!p || !t.matches('[type="search"]') || p.classList.contains('hold')) return; p.style.setProperty('--hold', `${p.offsetHeight}px`); p.classList.add('hold'); });
  // la touche du clavier dit ce qu'elle fera : « Suivant » ou « OK »
  document.addEventListener('focusin', (e) => { const t = e.target as HTMLInputElement, body = t?.closest?.('#sheet-body'); if (!body || t.tagName !== 'INPUT' || t.matches(NOT_KEPT) || t.hasAttribute('enterkeyhint')) return; t.enterKeyHint = nextField(fieldsOf(body), t) ? 'next' : 'done'; });
  addEventListener('forme:sheet', () => {
    const s = $('#sheet'); if (!s) return;
    if (s.hidden) { open = false; root = typed = ''; stack = []; next = null; return; }
    if (shut()) return;
    const t = titleNow(), was = shown; shown = t;
    if (t !== was || !open) s.querySelector('.sheet-panel')?.classList.remove('hold');
    if (!popping && (!open || t !== was)) by = tap && Date.now() - tap.at < 3000 ? tap : null;   // le bouton qui a ouvert cette feuille
    if (!open) { open = true; root = t; stack = []; next = null; }
    else if (!popping && t !== was) {   // une autre feuille a pris la place : ouverte d'ici (on garde celle d'avant), déjà traversée (on y revient), ou autre chose (on repart de zéro)
      const k = stack.findIndex((x) => x.title === t);
      if (next && next.title === was && Date.now() - next.at < 3000) stack.push(next); else { if (k >= 0) by = stack[k].by; stack = k >= 0 ? stack.slice(0, k) : []; }
    }
    next = null; drawBack();
    if (typed !== titleNow()) typed = '';   // validée ou quittée : la prochaine feuille du même nom repart de zéro
    // une autre feuille s'ouvre : l'ancienne saisie ne se propose plus (elle prendrait sa place) ; revenir en arrière n'en ouvre pas
    if (draft && !popping) { draft = null; if ($('#toast')?.textContent?.startsWith(tr('Modifications non enregistrées'))) hideToast(); }
  });
}
