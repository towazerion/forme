import { profileOf } from './plan.ts';
import { getLang, pl, tr } from './i18n.ts';
import { $, esc } from './core.ts';
import { FICHES, contentOk, withContent } from './content.ts';
import type { Fiche } from './learndata.ts';
import { ic, showSheet } from './ui.ts';
/* Forme · learn.ts (v0.10.212) : « Comprendre », des fiches courtes et sourcées sur l'entraînement, la nutrition et la récupération.
   Rien n'est chargé du réseau : une source ne s'ouvre que si on la touche.
   Module ES : il importe ce qu'il utilise des autres fichiers de js/ (point d'entrée : js/app.ts). */

export const CATS: [Fiche['cat'], string][] = [['train', 'S\'entraîner'], ['food', 'Manger'], ['rest', 'Récupérer']];
/** v0.10.263 : les quatre fiches d'un premier mois d'abord ; ailleurs, quatre par thème puis les autres d'un geste (33 fiches à la suite). */
const START = ['debuter', 'mots', 'machines', 'habitude'];
const ficheRow = (f) => `<button class="food-row mob-row" data-action="learn" data-id="${f.id}"><span class="learn-ic">${ic(f.ic)}</span><span class="grow"><b>${esc(tr(f.t))}</b><br><span class="small muted">${esc(tr(f.s))}</span></span>${ic('chevR', 'chev')}</button>`;
const sect = (l: string, L: Fiche[]) => `<div class="section-label" style="margin:16px 0 6px">${tr(l)}</div>${L.slice(0, 4).map(ficheRow).join('')}${L.length > 4 ? `<details class="lr-more"><summary>${tr(pl(L.length - 4) ? 'Voir les {n} autres' : 'Voir {n} autre', { n: L.length - 4 })}${ic('chevR', 'chev')}</summary>${L.slice(4).map(ficheRow).join('')}</details>` : ''}`;
export function openLearn() {
  if (!contentOk) return withContent(openLearn);
  $('#sheet-title').textContent = tr('Comprendre');
  $('#sheet-body').innerHTML = `<p class="small muted center" style="margin:2px 0 4px">${tr('Une minute par fiche, avec les études.')}</p>
    ${sect('Pour débuter', START.map((id) => FICHES.find((f) => f.id === id)).filter(Boolean))}${CATS.map(([c, l]) => sect(l, FICHES.filter((f) => f.cat === c && !START.includes(f.id)))).join('')}
    <button class="plain block" data-action="sheet-close" style="margin-top:10px">${tr('Fermer')}</button>`;
  showSheet();
}
export function openFiche(id: string) {
  if (!contentOk) return withContent(() => openFiche(id));
  const f = FICHES.find((x) => x.id === id); if (!f) return openLearn();
  // v0.10.251 : pas de fiche qui ne le concerne pas (ménopause pour un homme, moins de 18 ans à 68 ans)
  const p = profileOf(), age = +p.age || 30, skip = (x) => x !== f && ((/^(?:femmes|menopause)$/.test(x.id) && p.sex !== 'f') || (x.id === 'menopause' && age < 40) || (x.id === 'ados' && age >= 18) || (x.id === 'senior' && age < 55));
  const same = FICHES.filter((x) => x.cat === f.cat && !skip(x)), next = same[(same.indexOf(f) + 1) % same.length];
  $('#sheet-title').textContent = tr(f.t);
  $('#sheet-body').innerHTML = `<p class="learn-s">${esc(tr(f.s))}</p>
    ${f.p.map((p) => `<p class="learn-p">${f.id === 'mots' ? esc(tr(p)).replace(/(^|\. |[.»”] )([^.:«“]{2,46}?)(\s?:)(?= )/g, '$1<b>$2</b>$3') : esc(tr(p))}</p>`).join('')}
    ${f.app ? `<div class="hint with-ic learn-app">${ic('check')}<span><b>${tr('Dans Forme')}</b><br>${esc(tr(f.app))}</span></div>` : ''}
    ${f.src.length ? `<p class="small muted learn-src">${tr('Sources')}${tr(' :')} ${f.src.map(([n, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(getLang() === 'en' ? tr(n).replace('et coll.', 'et al.').replace('(fréquence)', '(frequency)').replace('(charge)', '(load)').replace(/ et (?=[A-Z])/, ' and ') : n)}</a>`).join(' · ')}</p>` : ''}
    <p class="small muted" style="margin:6px 0 12px">${tr('Repères généraux, pas un avis médical.')}</p>
    ${next && next !== f ? `<button class="food-row mob-row" data-action="learn" data-id="${next.id}"><span class="learn-ic">${ic(next.ic)}</span><span class="grow"><span class="small muted">${tr('À lire ensuite')}</span><br><b>${esc(tr(next.t))}</b></span>${ic('chevR', 'chev')}</button>` : ''}
    <button class="plain block" data-action="learn-list">${tr('Toutes les fiches')}</button>`;
  showSheet();
}
export const ACTIONS_LEARN: Record<string, (el: any) => any> = { 'learn-list': () => openLearn(), learn: (el) => openFiche(el.dataset.id) };
