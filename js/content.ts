import { tr } from './i18n.ts';
import { $, S, UI } from './core.ts';
import type { Fiche } from './learndata.ts';
import type { Recipe } from './recipedata.ts';
import { toast } from './ui.ts';
/* Forme · content.ts (v0.10.222) : recettes, fiches « Comprendre » et placements, chargés juste après le premier affichage
   (contentdata.ts) pour que l'app s'ouvre plus vite. Vides tant que ce n'est pas fini : un écran qui en dépend passe par withContent. */
export let RECIPES: Recipe[] = [];
export let FICHES: Fiche[] = [];
export let HOWTO_SETUP: Record<string, string> = {};
/** Nombre de fiches, écrit ici pour l'afficher sans attendre (un test le vérifie). */
/** Vocabulaire du repas écrit en une phrase (js/mealwords.ts). */
export let WORDS: Pick<typeof import('./mealwords.ts'), 'MORE_FOODS' | 'USUAL' | 'USUAL_EN' | 'PIECE' | 'SLICE' | 'CUP'> = { MORE_FOODS: [], USUAL: {}, USUAL_EN: {}, PIECE: {}, SLICE: {}, CUP: {} };
export const FICHES_N = 33;
export let contentOk = false;
let P: Promise<void> | null = null;
export function loadContent(): Promise<void> {
  return (P ||= import('./contentdata.ts').then((m) => { RECIPES = m.RECIPES; FICHES = m.FICHES; HOWTO_SETUP = m.HOWTO_SETUP; WORDS = m; contentOk = true; }).catch((e) => { P = null; throw e; }));
}
/** Lance fn tout de suite si le contenu est là, sinon dès qu'il arrive. */
export function withContent(fn: () => void) {
  if (contentOk) return fn();
  const at = `${UI.tab}|${!!S.active}|${$('#sheet')?.hidden}`;   // parti ailleurs entre-temps (réseau lent) : on n'ouvre rien
  const slow = setTimeout(() => toast(tr('Chargement…')), 700);   // v0.10.289 : réseau lent, le bouton semblait mort
  loadContent().finally(() => clearTimeout(slow)).then(() => { if (at === `${UI.tab}|${!!S.active}|${$('#sheet')?.hidden}`) fn(); }, () => toast(tr('Contenu pas encore chargé : réessaie avec du réseau')));
}
