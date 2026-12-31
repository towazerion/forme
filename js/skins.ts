import { S } from './core.ts';
/* v0.10.326 · Thèmes de couleurs : trois lumières qui remplacent celles du moment, partout dans l'app. Depuis la 0.10.328, elles teintent aussi tout le fond.
   La première colore les boutons : assez sombre pour un texte blanc (un test le mesure).
   Sans thème (S.settings.skin vide), rien ne change : les couleurs suivent l'écran et la séance.
   Les écrans sont dans theme.ts ; ici, rien que des couleurs, lues par fx.ts dès le démarrage. */
export const SKINS: { id: string; n: string; c: [string, string, string] }[] = [
  { id: 'couchant', n: 'Couchant', c: ['#d9443f', '#ff9440', '#9a4dff'] },
  { id: 'boreale', n: 'Boréale', c: ['#0f9168', '#8a5cff', '#22b8d8'] },
  { id: 'bonbon', n: 'Bonbon', c: ['#d93a94', '#48b9ff', '#b06bff'] },
  { id: 'ocean', n: 'Océan', c: ['#2673f2', '#1ba8d6', '#5f6bff'] },
  { id: 'foret', n: 'Forêt', c: ['#1b9359', '#7ab83c', '#17a398'] },
  { id: 'braise', n: 'Braise', c: ['#e8433a', '#ff8a2a', '#ff4d8a'] },
  { id: 'rose', n: 'Rose', c: ['#e23f8b', '#ff7ab8', '#b45bff'] },
  { id: 'lavande', n: 'Lavande', c: ['#8159f5', '#c86bff', '#6d8bff'] },
  { id: 'menthe', n: 'Menthe', c: ['#0c9094', '#34c49a', '#2bb5dc'] },
  { id: 'minuit', n: 'Minuit', c: ['#4353d2', '#4a5fdc', '#8658e6'] },
  { id: 'or', n: 'Or', c: ['#a8720a', '#f2b632', '#e0913a'] },
  { id: 'cafe', n: 'Café', c: ['#96603c', '#cf9a68', '#b07a62'] },
  { id: 'ardoise', n: 'Ardoise', c: ['#64748b', '#94a3b8', '#7c8aa5'] },
];
/** v0.10.406 · « Aurore » : le fond d'avant la 0.10.405, une lumière de couleur par écran et par séance. Pas de couleurs à lui : skinCols() rend null, les boutons ne changent pas. */
export const AURORE = 'aurore', AURORE_C = ['#ff5d73', '#7a7bff', '#34c46e'];
export const aurore = () => S.settings?.skin === AURORE;
/** Le fond uni posé avant l'animation ; vide : le fond de l'app (--fond, index.html). */
export const fondOf = (dark: boolean): string => { const c = skinCols(); return c ? skinBg(c, dark) : aurore() ? (dark ? '#050506' : '#f4f3f7') : ''; };
const lin = (v: number) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
/** Clarté perçue d'une couleur, de 0 (noir) à 1 (blanc). */
export const lumOf = (hex: string) => { const [r, g, b] = [1, 3, 5].map((i) => lin(parseInt(hex.slice(i, i + 2), 16) / 255)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const hsl = (h: number, s: number, l: number) => { const a = s * Math.min(l, 1 - l), f = (n: number) => { const k = (n + h / 30) % 12; return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0'); }; return `#${f(0)}${f(8)}${f(4)}`; };
/** Une teinte à la clarté voulue : quelle que soit la couleur choisie, le texte blanc des boutons reste lisible. */
const tone = (h: number, y: number) => { let a = 0, b = 1; for (let i = 0; i < 14; i++) { const m = (a + b) / 2; if (lumOf(hsl(h, 0.8, m)) < y) a = m; else b = m; } return hsl(h, 0.8, a); };
/** Le thème de la personne : deux teintes (0 à 359), la troisième est entre les deux. */
export const mineCols = (h: number, k: number): [string, string, string] => { const d = ((k - h + 540) % 360) - 180; return [tone(h, 0.24), tone(k, 0.36), tone((h + d / 2 + 360) % 360, 0.36)]; };
export const mineOf = (v: any): [number, number] | null => { const m = /^my:(\d{1,3}),(\d{1,3})$/.exec(String(v || '')); return m ? [+m[1] % 360, +m[2] % 360] : null; };
/** Les trois couleurs du thème choisi, ou null : les couleurs d'origine. Un thème inconnu (venu d'une version plus récente) ne casse rien. */
export function skinCols(v: any = S.settings?.skin): [string, string, string] | null {
  if (!v) return null; const my = mineOf(v); return my ? mineCols(...my) : SKINS.find((x) => x.id === v)?.c || null;
}
/** v0.10.328 · le fond uni qui va avec un thème (barre du téléphone, fond sans animation) : la même teinte que le haut de la page animée. */
export const skinBg = (c: string[], dark: boolean) => { const at = (i: number) => parseInt(c[1].slice(i, i + 2), 16) / 255; return `#${[1, 3, 5].map((i, k) => { const v = at(i), b = dark ? [0.014, 0.013, 0.018][k] + v * v * 0.1 + v * 0.055 : [0.975, 0.972, 0.98][k] * 0.8 + v * 0.2; return Math.round(b * 255).toString(16).padStart(2, '0'); }).join('')}`; };
