import { tr } from './i18n.ts';
import { $, DU, S, dec, dk, fday, save } from './core.ts';
import { obj3 } from './objets.ts';
import { postInfo, pregInfo } from './mama.ts';
import { profileOf } from './plan.ts';
import { render } from './render.ts';
import { buzz, ic, showSheet, toast, srSay } from './ui.ts';
/* Stedy · water.ts (v0.10.210) : l'eau bue, un appui par verre.
   Repère par défaut : apports adéquats de l'EFSA (2010) pour un adulte en bonne santé, 2,5 L d'eau par jour pour un homme et
   2 L pour une femme, aliments compris ; environ 20 % vient des aliments, reste 2 L et 1,6 L à boire. Grossesse : +300 ml,
   allaitement : +700 ml. Le repère se change, et la ligne se masque. Rien ne dépend de l'eau (ni série, ni objectif, ni calories).
   Stocké en ml, par jour (S.water) ; affiché en litres, ou en onces liquides quand les distances sont en miles.
   Module ES : il importe ce qu'il utilise des autres fichiers de js/ (point d'entrée : js/app.ts). */

const OZ = 29.5735;
export const waterOn = () => S.settings.waterOff !== true;
/** Repère par défaut, en ml. */
export function waterAuto(p = profileOf(), k = dk()) {
  let v = p.sex === 'f' ? 1600 : p.sex === 'm' ? 2000 : 1800;
  if (p.age && p.age < 14) v = 1500;
  if (pregInfo(k)) v += 300;
  const P: any = postInfo(k); if (P?.birth && P.breast && P.days < 730) v += 700;
  return v;
}
export const waterGoal = () => { const g = +S.settings.waterGoal; return g >= 500 && g <= 6000 ? g : waterAuto(); };
export const waterGlass = () => { const g = +S.settings.waterGlass; return g >= 50 && g <= 2000 ? g : DU() === 'mi' ? Math.round(8 * OZ) : 250; };
export const waterOf = (k) => { const v = +(S.water?.[k] ?? 0); return Number.isFinite(v) ? Math.max(0, v) : 0; };
/** « 1,25 L » ou « 42 fl oz » ; petites quantités : « 25 cl ». */
export const waterTxt = (ml: number) => (DU() === 'mi' ? `${Math.round(ml / OZ)} fl oz` : ml < 1000 ? `${Math.round(ml / 10)} cl` : `${dec(Math.round(ml / 50) / 20)} L`);
export function waterAdd(ml: number, k = fday()) {
  const v = Math.min(15000, Math.max(0, waterOf(k) + ml));
  S.water = { ...(S.water || {}) };
  if (v) S.water[k] = Math.round(v); else delete S.water[k];
  save();
  return v;
}
export function waterRow(day: string) {
  if (!waterOn()) return '';
  const v = waterOf(day), g = waterGoal(), done = v >= g;
  return `<div class="nu-cell water ${done ? 'done' : ''}"><button class="nu-open" data-action="water-open" aria-label="${tr('Eau : {a} sur {b}. Modifier', { a: waterTxt(v), b: waterTxt(g) })}">${obj3('gourde')}<span class="nu-t"><b>${waterTxt(v)}</b><small>${tr('sur {x}', { x: waterTxt(g) })}</small></span></button><button class="nu-plus b" data-action="water-add" aria-label="${tr('Ajouter {x} d\'eau', { x: waterTxt(waterGlass()) })}">${ic('plus')}</button><span class="bar thin"><i style="width:${Math.min(100, (v / g) * 100)}%"></i></span></div>`;
}
export function openWater(more = false) {
  const oz = DU() === 'mi', day = fday(), v = waterOf(day), g = waterGoal(), sizes = oz ? [8, 12, 16, 20].map((x) => Math.round(x * OZ)) : [150, 250, 330, 500, 750], gl = waterGlass(), step = oz ? Math.round(4 * OZ) : 100;
  $('#sheet-title').textContent = tr('Eau');
  $('#sheet-body').innerHTML = `<div class="portion-val rc-val"><b>${waterTxt(v)}</b><span>${tr('repère : {x}', { x: waterTxt(g) })}</span></div>
    <div class="grid2"><button class="tinted big with-ic" data-action="water-add" data-d="-1" data-s="1" ${v ? '' : 'disabled'} aria-label="${tr('Retirer {x}', { x: waterTxt(gl) })}">${ic('minus')}${waterTxt(gl)}</button><button class="primary big with-ic" data-action="water-add" data-d="1" data-s="1" aria-label="${tr('Ajouter {x} d\'eau', { x: waterTxt(gl) })}">${ic('plus')}${waterTxt(gl)}</button></div>
    <div class="section-label" style="margin:18px 0 6px">${tr('Mon verre ou ma gourde')}</div>
    <div class="chips">${sizes.map((s) => `<button class="chip ${Math.abs(s - gl) < 2 ? 'on' : ''}" data-action="water-glass" data-v="${s}">${waterTxt(s)}</button>`).join('')}</div>
    <details class="nu-more"${more ? ' open' : ''}><summary><span class="grow">${tr('Repère du jour')}</span><b>${waterTxt(g)}</b>${ic('chevR', 'chev')}</summary>
    <div class="se-row tm-row"><span>${tr('Repère du jour')}</span><button class="icon" data-action="water-goal" data-d="${-step}" aria-label="${tr('Repère du jour')}${tr(' :')} ${tr('Moins')}">${ic('minus')}</button><b class="se-val">${waterTxt(g)}</b><button class="icon" data-action="water-goal" data-d="${step}" aria-label="${tr('Repère du jour')}${tr(' :')} ${tr('Plus')}">${ic('plus')}</button></div>
    <p class="small muted" style="margin:12px 0">${tr('Repère européen (EFSA) pour un adulte en bonne santé, le reste vient des aliments. Bois plus quand il fait chaud ou que tu transpires. Si ton médecin t\'a donné une limite, suis-la.')}</p>
    ${S.settings.waterGoal ? `<button class="tinted block" data-action="water-auto">${tr('Revenir au repère conseillé')}</button>` : ''}</details>
    <button class="plain block" data-action="water-hide">${tr('Ne plus afficher l\'eau')}</button>`;
  showSheet();
}
const again = () => { render(); const y = $('#sheet-body').scrollTop; openWater(!!$('#sheet-body').querySelector?.('.nu-more')?.open); $('#sheet-body').scrollTop = y; };
export const ACTIONS_WATER: Record<string, (el: any) => any> = {
  'water-open': () => openWater(),
  'water-add': (el) => {
    const day = fday(), was = waterOf(day), v = waterAdd((el.dataset.d === '-1' ? -1 : 1) * waterGlass(), day); buzz(8); srSay(tr('Eau : {a} sur {b}. Modifier', { a: waterTxt(v), b: waterTxt(waterGoal()) }).split('.')[0]);
    if (el.dataset.s) again(); else render();
    if (was < waterGoal() && v >= waterGoal()) toast(tr('Repère d\'eau atteint'));
  },
  'water-glass': (el) => { S.settings.waterGlass = +el.dataset.v; save(); buzz(6); again(); },
  'water-goal': (el) => { S.settings.waterGoal = Math.min(6000, Math.max(500, Math.round((waterGoal() + +el.dataset.d) / 10) * 10)); save(); buzz(6); again(); srSay(waterTxt(waterGoal())); },
  'water-auto': () => { delete S.settings.waterGoal; save(); again(); },
  'water-hide': () => { S.settings.waterOff = true; save(); $('#sheet').querySelector('[data-action="sheet-close"]')?.click(); render(); toast(tr('Eau masquée : Profil › Réglages › Affichage et unités pour la revoir'), () => { delete S.settings.waterOff; save(); render(); }); },
};
