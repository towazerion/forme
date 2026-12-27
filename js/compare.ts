import { plusTag } from './plusui.ts';
import { isDayKey } from './cycle.ts';
import { $, S, UI, addDays, avg7, bwT, daysBetween, dk, esc, fmtDate, save } from './core.ts';
import { lumi } from './home.ts';
import { tr } from './i18n.ts';
import { subOpen } from './main.ts';
import { mamaModeAt, mamaNoGoal } from './mama.ts';
import { isMinor, profileOf } from './plan.ts';
import { plusAsk, plusOn } from './plus.ts';
import { PHOTOS } from './progress.ts';
import { buzz, closeSheet, ic, showSheet } from './ui.ts';
/* Stedy · compare.ts (v0.10.311) : « Avant / après » (Stedy+). Deux photos de progrès l'une sur l'autre, un curseur au doigt ou au clavier.
   Gratuit : la première et la dernière, côte à côte. Stedy+ : le curseur et le choix des dates.
   Aucun partage, aucun envoi, aucun commentaire sur le corps : seulement les dates, et le poids si la personne le veut (S.settings.pcHide).
   Le poids ne se montre jamais avant 18 ans, ni enceinte ou après une naissance (ces jours-là comme aujourd'hui). */

const dated = (p) => isDayKey(p?.date) && p.date > '1900';
/** « Avant » et « Après », tirés du titre : seul, « Après » se traduit « Later » (flèche des semaines). */
const word = (i: number) => { const w = tr('Avant / après').split(' / ')[i]; return w.charAt(0).toUpperCase() + w.slice(1); };
const dateT = (p, year = true) => (dated(p) ? fmtDate(p.date, { day: 'numeric', month: 'short', ...(year ? { year: 'numeric' } : {}) }) : tr('sans date'));
/** Le poids de ce moment-là : moyenne des 7 jours, sinon la pesée la plus proche à dix jours au plus. */
export function weightNear(d: string): number | null {
  const a = avg7(d); if (a != null) return a;
  const w = S.weights.filter((x) => Math.abs(daysBetween(x.date, d)) <= 10).sort((x, y) => Math.abs(daysBetween(x.date, d)) - Math.abs(daysBetween(y.date, d)))[0]; return w ? w.kg : null;
}
const kgOk = () => !isMinor(profileOf()) && !mamaNoGoal() && !mamaModeAt(dk());
const kgOf = (p) => (dated(p) && kgOk() && !mamaModeAt(p.date) ? weightNear(p.date) : null);
/** Les deux photos à comparer : celles choisies, sinon la première et la dernière. */
export function pair(L = PHOTOS) {
  const by = (id) => L.find((p) => p.id === id), a = by(UI.pcA) || L[0], b = by(UI.pcB) || L[L.length - 1];
  return a === b && L.length > 1 ? { a: L[0], b: L[L.length - 1] } : { a, b };
}
const pose = (open = false) => `<details class="feel-more pc-pose" ${open ? 'open' : ''}><summary>${tr('La même pose à chaque fois')}</summary><ul>${['Le même endroit, avec la lumière en face de toi.', 'Le téléphone posé, à hauteur du nombril, à deux mètres.', 'De face, debout, bras relâchés, une fois par mois.'].map((x) => `<li>${ic('check')}<span>${tr(x)}</span></li>`).join('')}</ul></details>`;
const capT = (p, label: string, on: boolean) => { const w = on ? kgOf(p) : null; return `<div class="pc-cap"><small>${label}</small><b>${dateT(p)}</b>${w != null ? `<span>${bwT(w)}</span>` : ''}</div>`; };
export function compareHTML(full = plusOn(), L = PHOTOS) {
  const add = (t: string) => `${pose(true)}<button class="primary block with-ic" data-action="pc-add">${ic('camera')}${tr(t)}</button>`;
  if (!L.length) return `<div class="pc-none">${lumi('happy', 96)}<p>${tr('Prends une première photo aujourd\'hui. Dans un mois, tu en prendras une autre, et tu verras les deux ensemble.')}</p></div>${add('Prendre ma première photo')}`;
  if (L.length < 2) { const next = dated(L[0]) ? addDays(L[0].date, 28) : dk(), soon = next > dk(); return `<img class="pc-one" src="${esc(L[0].data)}" alt="${tr('Ta première photo, {d}', { d: dateT(L[0]) })}">
    <p class="pc-say">${soon ? tr('Première photo faite. Prends la deuxième vers le {d}, dans la même pose.', { d: fmtDate(next, { day: 'numeric', month: 'long' }) }) : tr('Il ne manque que la deuxième : reprends la même pose.')}</p>${add('Ajouter une photo')}`; }
  const { a, b } = pair(L), on = S.settings.pcHide !== true, has = kgOf(a) != null || kgOf(b) != null, hide = has ? `<button class="plain with-ic pc-eye" data-action="pc-kg" aria-pressed="${!on}">${ic('eye')}${tr(on ? 'Masquer le poids' : 'Afficher le poids')}</button>` : '';
  const caps = `<div class="pc-caps">${capT(a, word(0), on)}${capT(b, word(1), on)}</div>`, alt = (p, i: number) => `${word(i)}, ${dateT(p)}`;
  if (!full) return `<div class="compare pc-two">${[a, b].map((p, i) => `<span class="photo"><img src="${esc(p.data)}" alt="${alt(p, i)}"></span>`).join('')}</div>${caps}${hide}
    <p class="small muted center pc-why">${tr('Avec le curseur, tu passes d\'une photo à l\'autre au doigt, et tu choisis les dates.')}</p>
    <button class="primary block" data-action="pc-full">${tr('Comparer au curseur')}${plusTag('on-btn')}</button>${pose()}`;
  const side = UI.pcSide === 'b' ? 'b' : 'a', cur = side === 'a' ? a : b;
  return `<div class="pc-stage" id="pc-stage" data-nodrag style="--x:50%"><img src="${esc(a.data)}" alt="${alt(a, 0)}" draggable="false"><img class="pc-top" src="${esc(b.data)}" alt="${alt(b, 1)}" draggable="false">
      <input type="range" id="pc-range" min="0" max="100" value="50" aria-label="${tr('Curseur entre avant et après')}"><i class="pc-line" aria-hidden="true"><span>${ic('chevL')}${ic('chevR')}</span></i></div>
    ${caps}${hide}
    <div class="section-label">${tr('Choisir les photos')}</div>
    <div class="seg mini portion-mode pc-side" role="group" aria-label="${tr('Photo à changer')}">${['a', 'b'].map((k, i) => `<button class="${side === k ? 'on' : ''}" data-action="pc-side" data-k="${k}" aria-pressed="${side === k}">${word(i)}</button>`).join('')}</div>
    <div class="pc-strip" id="pc-strip">${L.map((p) => { const other = p === (side === 'a' ? b : a); return `<button class="${p === cur ? 'on' : ''}" data-action="pc-pick" data-id="${esc(p.id)}" aria-pressed="${p === cur}" ${other ? 'disabled' : ''} aria-label="${dateT(p)}"><img src="${esc(p.data)}" alt="" loading="lazy"><small>${dated(p) ? `${fmtDate(p.date, { day: 'numeric', month: 'short', year: undefined }).replace('.', '')}<br>${p.date.slice(0, 4)}` : '–'}</small></button>`; }).join('')}</div>
    ${pose()}<p class="small muted center pc-why">${tr('Cette comparaison ne sort pas de l\'app : rien n\'est partagé.')}</p>`;
}
/** Le curseur : le doigt n'importe où sur la photo, ou les flèches du clavier sur le réglage. */
function bindStage() {
  const s = $('#pc-stage'), r = $('#pc-range'); if (!s?.addEventListener || !r?.addEventListener) return;
  const put = (v: number) => { const x = Math.max(0, Math.min(100, v)); s.style.setProperty('--x', `${x}%`); r.setAttribute('aria-valuetext', tr('{n} % de la photo d\'avant', { n: Math.round(x) })); UI.pcX = x; };
  const at = (e) => { const b = s.getBoundingClientRect(), v = ((e.clientX - b.left) / b.width) * 100; r.value = String(Math.round(v)); put(v); };
  let on = false, from: { x: number; y: number } | null = null;   // au doigt : un geste vers le haut fait défiler la feuille sans déplacer le curseur ; un geste de côté ou un appui le déplace
  s.addEventListener('pointerdown', (e) => { if (e.button) return; if (e.pointerType === 'touch') { from = { x: e.clientX, y: e.clientY }; return; } on = true; try { s.setPointerCapture(e.pointerId); } catch (_) { /* pointeur déjà levé */ } at(e); });
  s.addEventListener('pointermove', (e) => { if (from && Math.abs(e.clientX - from.x) > 5 && Math.abs(e.clientX - from.x) > Math.abs(e.clientY - from.y)) { from = null; on = true; } if (on) at(e); });
  s.addEventListener('pointerup', (e) => { if (from) at(e); });
  for (const k of ['pointerup', 'pointercancel']) s.addEventListener(k, () => { on = false; from = null; });
  r.addEventListener('input', () => put(+r.value));
  const x0 = UI.pcX ?? 50; r.value = String(Math.round(x0)); put(x0);
  const strip = $('#pc-strip'), cur = strip?.querySelector?.('.on') as HTMLElement | null; if (cur) strip.scrollLeft = cur.offsetLeft - strip.clientWidth / 2 + cur.offsetWidth / 2;
}
function paintPair() { $('#sheet-body').innerHTML = compareHTML(); bindStage(); }
export function openBefore() { $('#sheet-title').textContent = tr('Avant / après'); $('#sheet-body').innerHTML = compareHTML(); showSheet(); bindStage(); }
/** Redessiné sans remonter en haut, le focus reste sur le bouton touché. */
function repaintPair(sel: string) { const b = $('#sheet-body'), y = b.scrollTop; paintPair(); b.scrollTop = y; b.querySelector?.(sel)?.focus?.({ preventScroll: true }); }

/** La ligne de la carte « Photos », dès qu'il y en a deux. */
export const compareDoor = () => (PHOTOS.length < 2 ? '' : `<button class="tinted block with-ic pc-door" data-action="pc-open">${ic('swap')}<span>${tr('Comparer au curseur')}</span>${plusTag()}</button>`);

export const ACTIONS_COMPARE: Record<string, (el: any) => any> = {
  'pc-open': () => { buzz(6); UI.pcX = 50; UI.pcSide = 'a'; openBefore(); },
  'pc-full': () => plusAsk('photos', openBefore),
  'pc-side': (el) => { UI.pcSide = el.dataset.k; buzz(6); repaintPair(`[data-action="pc-side"][data-k="${el.dataset.k}"]`); },
  'pc-pick': (el) => { if (!plusOn()) return plusAsk('photos', openBefore); const { a, b } = pair(); UI.pcA = a.id; UI.pcB = b.id; if (UI.pcSide === 'b') UI.pcB = el.dataset.id; else UI.pcA = el.dataset.id;
    const d = (id) => PHOTOS.find((p) => p.id === id)?.date || ''; if (d(UI.pcA) > d(UI.pcB)) { [UI.pcA, UI.pcB] = [UI.pcB, UI.pcA]; UI.pcSide = UI.pcSide === 'b' ? 'a' : 'b'; }   // « Avant » reste la plus ancienne
    buzz(6); repaintPair(`[data-action="pc-pick"][data-id="${el.dataset.id}"]`); },
  'pc-kg': () => { S.settings.pcHide = S.settings.pcHide !== true; save(); buzz(6); repaintPair('[data-action="pc-kg"]'); },
  // la photo se range dans Progrès › Corps : on y va, puis l'appareil photo ou la galerie s'ouvre
  'pc-add': () => { closeSheet(); UI.pTab = 'body'; subOpen('photos'); $('#photo-file')?.click?.(); },
};
