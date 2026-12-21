import type * as Cards from './cards.ts';
/* Forme · cardsLazy.ts (v0.10.1) : les cartes à partager (cards.ts : dessin sur canvas, objet en verre, QR code)
   ne se chargent qu'au premier partage, pas à l'ouverture de l'app. Ce fichier ne contient que des relais.
   Le service worker garde aussi ce morceau : le partage marche hors ligne comme avant. */

export const loadImg = (src) => new Promise<any>((res) => { if (typeof Image === 'undefined') return res(null); const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });

let mod: Promise<typeof Cards> | null = null;
// v0.10.120 · un chargement raté (hors ligne, mise à jour entre-temps) n'est pas gardé : le prochain partage réessaie, et on le dit
export const cardsMod = () => (mod ||= import('./cards.ts').catch((e) => { mod = null; import('./ui.ts').then((u) => import('./i18n.ts').then((i) => u.toast(i.tr('Partage indisponible pour le moment, réessaie')))).catch(() => {}); throw e; }));
export const openCard = (...a: Parameters<typeof Cards.openCard>) => cardsMod().then((m) => m.openCard(...a));
export const cardChange = (t) => cardsMod().then((m) => m.cardChange(t));
export const drawCard = (...a: Parameters<typeof Cards.drawCard>) => cardsMod().then((m) => m.drawCard(...a));
export const sessionContent = (s) => cardsMod().then((m) => m.sessionContent(s));
/** Les gestes de la feuille de partage : mêmes noms que ACTIONS_CARDS de cards.ts (un test vérifie la liste). */
export const CARD_ACTIONS = ['card-link', 'card-fmt', 'card-style', 'card-ratio', 'card-copy'];
export const ACTIONS_CARDS_LAZY = Object.fromEntries(CARD_ACTIONS.map((k) => [k, (el, ev) => cardsMod().then((m) => m.ACTIONS_CARDS[k](el, ev))]));
