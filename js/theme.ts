import { $, S, UI, save, smooth } from './core.ts';
import { ambient } from './fx.ts';
import { tr } from './i18n.ts';
import { plusAsk, plusOn } from './plus.ts';
import { plusTag } from './plusui.ts';
import { render, repaintColors } from './render.ts';
import { AURORE, AURORE_C, SKINS, aurore, mineCols, mineOf, skinCols } from './skins.ts';
import { buzz, ic, showSheet } from './ui.ts';
/* v0.10.326 · Le choix du thème (Réglages › Affichage, et l'onglet Style de Stedy+). Choisir demande Stedy+ ; revenir aux couleurs d'origine est toujours libre, et le thème choisi reste après l'arrêt. */

const cur = () => (skinCols() || aurore() ? String(S.settings.skin) : '');
export const skinName = () => { const v = cur(); return tr(!v ? 'D\'origine' : v === AURORE ? 'Aurore' : mineOf(v) ? 'Le mien' : SKINS.find((x) => x.id === v)!.n); };
const hues = () => mineOf(S.settings.skin) || UI.skinMy || [265, 330];
const tile = (v: string, n: string, c: string[], on: boolean) => `<button class="skin ${on ? 'on' : ''}" data-action="skin-set" data-v="${v}" aria-pressed="${on}"><i aria-hidden="true" class="${!v ? 'gris' : v === AURORE ? '' : 'dyed'}" style="--c1:${c[0]};--c2:${c[1]};--c3:${c[2]}"><u>${on ? ic('check') : ''}</u></i><span>${tr(n)}</span></button>`;
const slide = (i: number, t: string, h: number) => `<label class="skin-hue"><span>${tr(t)}</span><input type="range" min="0" max="359" step="1" value="${h}" data-hue="${i}"></label>`;
const inner = () => { const v = cur(), my = hues(), mine = !!mineOf(v);
  return `<div class="skin-grid" role="group" aria-label="${tr('Thèmes de couleurs')}">${tile('', 'D\'origine', ['#8d95a5', '#a3abba', '#6f7889'], !v)}${tile(AURORE, 'Aurore', AURORE_C, v === AURORE)}${SKINS.map((x) => tile(x.id, x.n, x.c, v === x.id)).join('')}${tile('my', 'Le mien', mineCols(my[0], my[1]), mine)}</div>
    ${mine && plusOn() ? `<div class="skin-mine">${slide(0, 'Couleur principale', my[0])}${slide(1, 'Deuxième couleur', my[1])}</div>` : ''}
    <p class="small muted skin-say">${tr(!v ? 'Un fond neutre. Les boutons suivent ta séance et l\'écran où tu es.' : v === AURORE ? 'Le fond change de couleur avec ta séance et l\'écran où tu es.' : 'Le même thème partout. Les couleurs des muscles et des alertes ne changent pas.')}</p>`; };
export const skinsHTML = () => `<div class="skins">${inner()}</div>`;
const paint = () => { repaintColors(); ambient(); };
/** Redessine le choix là où il est affiché, et le nom dans Réglages. */
function redraw() { document.querySelectorAll('.skins').forEach((el) => { el.innerHTML = inner(); }); const n = document.querySelector('.skin-now'); if (n) n.textContent = skinName(); skinWire(); }
/** Les deux curseurs : la couleur suit le doigt, et s'enregistre quand il se lève. */
export function skinWire() {
  document.querySelectorAll<HTMLInputElement>('.skins [data-hue]').forEach((el) => {
    const go = () => { const h = [...hues()] as [number, number]; h[+el.dataset.hue!] = +el.value; UI.skinMy = h; S.settings.skin = `my:${h[0]},${h[1]}`; paint(); const c = mineCols(...h), i = el.closest('.skins')?.querySelector<HTMLElement>('[data-v="my"] i'); c.forEach((x, k) => i?.style.setProperty(`--c${k + 1}`, x)); };
    el.addEventListener?.('input', go); el.addEventListener?.('change', () => { go(); save(); });
  });
}
function put(v: string) {
  if (v === (S.settings.skin || '')) return; const my = mineOf(S.settings.skin); if (my) UI.skinMy = my;
  S.settings.skin = v; save(); buzz(8); paint(); redraw(); if (document.querySelector('canvas.chart')) render();
}
export function openSkins() { $('#sheet-title').textContent = tr('Couleurs'); $('#sheet-body').innerHTML = `${plusTag() ? `<p class="skin-tag">${plusTag()}</p>` : ''}${skinsHTML()}`; showSheet(); skinWire(); }
export const ACTIONS_THEME: Record<string, (el: any) => any> = {
  'skin-open': () => openSkins(),
  'skin-set': (el) => { const t = el.dataset.v || '', v = t === 'my' ? (mineOf(cur()) ? cur() : `my:${hues().join(',')}`) : t; if (!v || v === cur()) return put(v); const had = plusOn(); plusAsk('theme', () => { put(v); if (!had && mineOf(v)) openSkins(); if (mineOf(v)) document.querySelector('.skins .skin-mine')?.scrollIntoView?.({ block: 'center', behavior: smooth() }); }); },
};
