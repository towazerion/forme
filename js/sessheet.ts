/* Stedy · sessheet.ts (v0.10.330) : les feuilles de la séance de muscu. L'écran ne montre que la série en cours ; tout le reste est ici :
   les options (trop facile, passer, une série de plus, échauffement, disques, finir plus vite…), la liste des exercices, les séries faites. */
import { $, S, U, barOf, catalogOf, esc, kg, plateTxt, platesHTML, timed, warmupSets } from './core.ts';
import { pl, tr } from './i18n.ts';
import { bestHTML, bestNow } from './live.ts';
import { doneOf, fastChoices, leftMin } from './pace.ts';
import { thumb3d } from './demo3d.ts';
import { voiceOn } from './restbig.ts';
import { TECHS, addBtn, canEnd, chainOf, dropNow, freeVariant, liveW, loadTxt, memoOf, partOf, sessAt, setSay, sugFor } from './session.ts';
import { routineMin } from './mobility.ts';
import { warmLeft } from './sesswarm.ts';
import { isStack, stepsTxt } from './steps.ts';
import { buzz, ic, showSheet } from './ui.ts';

const attrs = (d: Record<string, any>) => Object.entries(d).map(([k, v]) => `data-${k}="${esc(String(v))}"`).join(' ');
const row = (icon: string, action: string, d: Record<string, any>, title: string, sub = '', cls = '') => `<button class="s3-l ${cls}" data-action="${action}" ${attrs(d)}>${ic(icon)}<span class="grow"><b>${title}</b>${sub ? `<small>${sub}</small>` : ''}</span></button>`;
const group = (title: string, L: string[]) => (L.some(Boolean) ? `<div class="section-label">${title}</div><div class="s3-g">${L.filter(Boolean).join('')}</div>` : '');

/** Tout ce qu'on peut faire de l'exercice à l'écran, puis de la séance. */
export function optsHTML(a = S.active) {
  const i = sessAt(a), it = a.items[i], adv = !!S.settings.advanced;
  return `<div class="s3-opts">${it ? exOpts(a, it, i, adv) : ''}${group(tr('La séance'), [
    a.items.length ? row('menu', 'sess-list', {}, tr('Voir tous les exercices'), tr('{a} / {b} exercices', { a: doneOf(a)[0], b: doneOf(a)[1] })) : '',
    (() => { const r = warmLeft(a); return r ? row('waves', 'mob-open', { id: r.id }, tr('Échauffement guidé'), `${routineMin(r)} min`) : ''; })(),
    row('shield', 'care-open', {}, tr('Ça fait mal ?')),
    row('plus', 'sx-add', {}, tr('Ajouter un exercice')),
    !a.free && leftMin(a) && fastChoices(a).length ? row('clock', 'pace-open', {}, tr('Finir plus vite'), tr('Moins de séries, les exercices importants restent')) : '',
    `<button class="s3-l" role="switch" aria-checked="${voiceOn()}" data-action="rb-voice">${ic(voiceOn() ? 'sound' : 'mute')}<span class="grow"><b>${tr('Voix pendant la muscu')}</b><small>${tr('Elle dit la série suivante à la fin du repos')}</small></span><span class="s3-sw"></span></button>`,
    canEnd(a) ? row('check', 'sess-end', {}, tr('Valider la séance')) : '',
    row('x', 'quit', {}, tr('Quitter la séance'), '', 'danger-text')])}</div>`;
}
function exOpts(a, it, i, adv) {
  const n = it.sets - it.setsDone, secs = timed(it.name), bt = barOf(it.name), sug = it.w == null && !it.bw ? sugFor(it) : null, needW = it.w == null && !it.bw && sug == null, eq = catalogOf(it.name)?.equip;
  const swap = !it.outcome && !it.setsDone, easier = swap ? freeVariant(it, -1) : null, harder = swap ? freeVariant(it, 1) : null, warm = swap ? warmupSets(it, i, a.items) : null, wd = it.warmDone || 0;
  // validé par erreur sans cocher de série, puis rouvert : « Passer » est la seule sortie ; un drop set peut ne pas se faire
  const skip = n > 0 || (it.outcome && it.outcome !== 'skip' && !it.log?.length) || dropNow(it, a, i);
  const sets = `<div class="s3-l s3-n">${ic('menu')}<span class="grow"><b>${tr(pl(it.sets) ? '{n} séries' : '{n} série', { n: it.sets })}</b></span><span class="s3-pm"><button data-action="sx-set" data-i="${i}" data-d="-1" ${it.sets <= Math.max(1, it.setsDone) ? 'disabled' : ''} aria-label="${tr('Une série de moins')}">${ic('minus')}</button><button data-action="sx-set" data-i="${i}" data-d="1" ${it.sets >= 12 ? 'disabled' : ''} aria-label="${tr('Une série de plus')}">${ic('plus')}</button></span></div>`;
  return `${it.fails && !it.outcome ? `<div class="hint">${tr(it.w ? 'Moins que prévu la dernière fois : si ça recommence, l\'app allégera la charge.' : 'Moins que prévu la dernière fois : si ça recommence, l\'app baissera les reps et te proposera une variante plus facile.')}</div>` : ''}
    ${group(esc(tr(it.name)), [
    n > 1 ? row('check', 'outcome', { o: 'done', i }, tr(it.setsDone ? 'Les {n} dernières séries sont faites' : 'Les {n} séries sont faites', { n })) : '',
    row('plus', 'outcome', { o: 'easy', i }, tr('Trop facile')),
    row('minus', 'outcome', { o: 'fail', i }, tr(secs ? 'Moins longtemps' : 'Moins de reps'), tr('Note ce que tu as fait, la suite s\'adapte')),
    it.setsDone ? row('undo', 'sess-sets', { i }, tr('Corriger ou annuler une série')) : '',
    skip ? row('skip', 'outcome', { o: 'skip', i }, tr('Passer cet exercice')) : '',
    sets,
    easier ? row('up', 'variant', { i, d: -1 }, tr('Exercice plus facile'), esc(tr(easier)), 'flip') : '', harder ? row('up', 'variant', { i, d: 1 }, tr('Exercice plus dur'), esc(tr(harder))) : '',
    adv && it.bw && !it.w && !secs && !it.outcome ? row('plus', 'set-w', { i }, tr('Lest ou assistance')) : ''])}
    ${warm ? `<div class="section-label">${tr('Échauffement')}</div><div class="warm ${wd >= warm.length ? 'done' : ''}"><p class="small muted">${tr(wd >= warm.length ? 'fait, place aux séries' : 'touche chaque série faite · 1 min de repos')}</p>
      ${warm.map((x, k) => `<button class="warm-set ${k < wd ? 'on' : ''}" aria-pressed="${k < wd}" data-action="warm-set" data-i="${i}" data-k="${k}"><span class="warm-check">${ic('check')}</span><b>${x.reps} ×</b><span class="grow">${kg(x.w)} ${U()}</span>${bt !== 'none' ? `<span class="small muted">${plateTxt(x.w, bt)}</span>` : ''}</button>`).join('')}</div>` : ''}
    ${!needW && bt !== 'none' ? `<div class="section-label">${tr('Disques')}</div>${platesHTML(liveW(it) ?? sug, bt)}` : ''}
    ${group(tr('Réglages'), [
    row('info', 'ex-sheet', { name: it.name }, tr('Fiche et historique')),
    row('sliders', 'memo-edit', { name: it.name }, tr(memoOf(it.name) ? 'Mes réglages' : 'Noter mes réglages (siège, prise…)'), esc(memoOf(it.name))),
    isStack(it.name) ? row('sliders', 'steps-open', { name: it.name }, tr('Crans de cette machine'), stepsTxt(it.name)) : '',
    !isStack(it.name) && !it.bw && !needW && (bt !== 'none' || eq === 'd') ? row('dumbbell', 'plates', { i }, tr(eq === 'd' ? 'Mes haltères' : 'Mes disques')) : '',
    adv ? `<div class="s3-l s3-n">${ic('swap')}<span class="grow"><b>${tr('Ordre')}</b></span><span class="s3-pm"><button data-action="sx-move" data-i="${i}" data-d="-1" ${i ? '' : 'disabled'} aria-label="${tr('Monter l\'exercice')}">${ic('up')}</button><button data-action="sx-move" data-i="${i}" data-d="1" ${i < a.items.length - 1 ? '' : 'disabled'} aria-label="${tr('Descendre l\'exercice')}">${ic('up', 'flip')}</button></span></div>` : '',
    swap ? row('x', 'sx-del', { i }, tr('Retirer de la séance'), '', 'danger-text') : ''])}`;
}

/** Tous les exercices : où on en est, et rouvrir l'un d'eux. */
export function listHTML(a = S.active) {
  const at = sessAt(a), adv = !!S.settings.advanced;
  const rows = a.items.map((it, i) => {
    const u = timed(it.name) ? 's' : 'reps', [g0, g1] = adv ? chainOf(a.items, i) : [0, 0];
    const badge = { done: `<span class="pill green">${ic('check')}${tr('Fait')}</span>`, easy: `<span class="pill blue">${ic('plus')}${it.actual} ${u}</span>`, fail: `<span class="pill orange">${ic('x')}${it.actual} ${u}</span>`, skip: `<span class="pill">${ic('skip')}${partOf(it) ? `${it.setsDone}/${it.sets}` : tr('Passé')}</span>` }[it.outcome] || (i === at ? `<span class="pill">${tr('En cours')}</span>` : partOf(it) ? `<span class="pill">${it.setsDone}/${it.sets}</span>` : '');
    return `<button class="s3-l ${it.outcome ? 'over' : ''} ${g1 > g0 && i < g1 ? 'link' : ''}" data-action="open-ex" data-i="${i}" ${i === at ? 'aria-current="true"' : ''}>${thumb3d(it.name)}<span class="grow"><b>${esc(tr(it.name))}</b><small>${it.sets} × ${it.reps}${timed(it.name) ? ' s' : ''}${loadTxt(it.w, it.bw) ? ` · ${loadTxt(it.w, it.bw)}` : ''}${g1 > g0 ? (g1 - g0 >= 2 ? ' · circuit' : ' · superset') : ''}${adv && it.tech ? ` · ${TECHS[it.tech][0].toLowerCase()}` : ''}</small></span>${badge}</button>`;
  }).join('');
  return `<div class="s3-list"><div class="s3-g">${rows}</div>${addBtn()}<button class="block big" data-action="sess-end" ${canEnd(a) ? '' : 'disabled'}>${tr('Valider la séance')}</button></div>`;
}

/** Les séries faites d'un exercice : une ligne chacune, à toucher pour corriger. */
export function doneSetsHTML(it, i) {
  const best = bestNow(it), log = it.log?.length ? it.log : [];
  return `<div class="s3-sets" data-i="${i}"><p class="small muted">${esc(tr(it.name))}</p>${log.length ? `<div class="s3-g">${log.map((l, k) => `<button class="s3-l" data-action="set-edit" data-i="${i}" data-k="${k}"><span class="grow"><b>${tr('Série {n}', { n: k + 1 })}${tr(' :')} ${setSay(it, l)}${best?.k === k ? ic('trophy', 'gold') : ''}</b></span><span class="small muted">${tr('Corriger')}</span></button>`).join('')}</div>${bestHTML(it)}` : ''}
    ${it.setsDone && !it.outcome ? `<button class="tinted block with-ic" data-action="set-undo" data-i="${i}">${ic('undo')}${tr('Annuler la dernière série')}</button>` : ''}</div>`;
}

const put = (title: string, html: string) => { $('#sheet-title').textContent = title; $('#sheet-body').innerHTML = html; showSheet(); };
/** Après chaque affichage : la feuille ouverte suit la séance (une série de plus, un échauffement coché). */
export function sheetSync() {
  const s = $('#sheet'), b = $('#sheet-body'); if (!S.active?.items || !s || s.hidden !== false || !b?.querySelector) return;
  const box = b.querySelector('.s3-opts, .s3-list, .s3-sets') as HTMLElement | null; if (!box?.outerHTML) return;
  const at = +(box.dataset?.i ?? -1), its = S.active.items[at];
  const f = document.activeElement as HTMLElement | null, k = f && box.contains(f) ? `[data-action="${f.dataset.action}"]${f.dataset.d ? `[data-d="${f.dataset.d}"]` : ''}${f.dataset.k ? `[data-k="${f.dataset.k}"]` : ''}` : '';
  box.outerHTML = box.classList.contains('s3-list') ? listHTML() : box.classList.contains('s3-sets') ? (its ? doneSetsHTML(its, at) : '') : optsHTML(); if (k) (b.querySelector(k) as HTMLElement | null)?.focus?.({ preventScroll: true });
}
const SHUTS = ['outcome', 'sx-del', 'sx-move', 'open-ex', 'set-undo'];
/** Ces boutons changent l'écran de derrière : la feuille se ferme juste avant qu'ils n'agissent (main.ts). */
export const shutsSheet = (el) => SHUTS.includes(el.dataset.action) && !!el.closest('#sheet-body :is(.s3-opts, .s3-list, .s3-sets)');
export const ACTIONS_SHEET: Record<string, (el: any) => any> = {
  'sess-opts': () => { buzz(6); put(tr('Options'), optsHTML()); },
  'sess-list': () => { buzz(6); put(tr(S.active.name || 'Séance libre'), listHTML()); },
  'sess-sets': (el) => { const i = +el.dataset.i, it = S.active?.items?.[i]; if (it) put(tr('Tes séries'), doneSetsHTML(it, i)); },
};
