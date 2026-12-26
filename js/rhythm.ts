/* v0.10.282 · « Mon rythme » : séances par semaine et temps par séance, au même endroit ; le programme suit d'un geste.
   Avant : onze gestes, tout « Refaire mon programme », pour passer de 45 à 30 minutes ; et la ligne « 45 min » ouvrait l'âge et la taille. */
import { $, S, UI, esc, norm, save, setPerWeek } from './core.ts';
import { cardioSplit } from './cardio.ts';
import { formeProg } from './day.ts';
import { pl, tr } from './i18n.ts';
import { mamaKcal } from './mama.ts';   // enceinte ou allaitante : calories calculées d'après le programme
import { obDraft, obProfile, planUndo } from './main.ts';
import { applyPlan, buildProgram, cueOf, noteOf, profileOf, progTouched } from './plan.ts';
import { render } from './render.ts';
import { buzz, ic, showSheet, toast, closeSheet } from './ui.ts';

const MIN = [30, 45, 60, 75];
/** Ce que l'app construirait avec ces réponses, sans rien changer. Le cardio du programme en place : jamais une proposition d'office (obCardio en ajoutait à qui veut perdre du gras). */
const draft = () => obProfile({ ...obDraft(), cardio: profileOf().cardio || 'none', days: UI.rh!.days, minutes: UI.rh!.minutes });
const can = (n: number) => n >= 2 && n <= 6;
/** L'objectif de la semaine qui va avec : le cardio en complément compte (3 de muscu et 1 de cardio : 4), comme applyPlan. */
const total = () => { const p = draft(); return UI.rh!.mine ? UI.rh!.days : Math.min(7, p.days + (p.cardio === 'add' ? cardioSplit(p).cardio : 0)); };
/** Ce que le bouton changerait : le programme, seulement l'objectif de la semaine (monté sans adapter le programme, il ne redescendait plus), ou rien. */
const moved = (): 'prog' | 'goal' | '' => {
  const p = profileOf(), R = UI.rh!;
  if (!R.mine && can(R.days) && (R.days !== p.days || R.minutes !== p.minutes || S.templates.filter((t) => t.rotation).length !== buildProgram(p).filter((t) => t.rotation).length)) return 'prog';
  return total() !== (S.settings.perWeek || 3) ? 'goal' : '';
};
/** Séries, repos, notes, progression ou enchaînements réglés à la main : le programme refait repart de ceux conseillés. */
export const progTuned = () => {
  const B = new Map<string, any>(buildProgram(profileOf()).flatMap((t) => t.exercises.map((x) => [`${t.name}|${norm(x.name)}`, x] as [string, any])));
  return S.templates.some((t) => t.rotation && !t.cardio && t.exercises.some((x: any) => { const b = B.get(`${t.name}|${norm(x.name)}`); return !!b && (x.sets !== b.sets || x.rest !== b.rest || (x.prog || 'auto') !== 'auto' || !!x.tech || !!x.ss || (!!x.note && noteOf(x) !== cueOf(x.name))); }));
};
export function openRhythm() {
  const d: any = obDraft(), mine = !formeProg();
  UI.rh = { mine, days: mine ? S.settings.perWeek || 3 : d.days, minutes: d.minutes };
  paint(); showSheet();
}
function paint() {
  const R = UI.rh!, p = profileOf(), mv = moved(), ch = mv === 'prog', n = S.templates.filter((t) => t.rotation).length, build = !R.mine && can(R.days) && mv !== 'goal', L = build ? buildProgram(draft()).filter((t) => t.rotation) : [];
  const chips = (k: string, list: number[], cur: number, unit = '') => `<div class="rh-row" role="group">${list.map((v) => `<button class="chip ${cur === v ? 'on' : ''}" data-action="rh-set" data-k="${k}" data-v="${v}" aria-pressed="${cur === v}">${v}${unit}</button>`).join('')}</div>`;
  $('#sheet-title').textContent = tr('Mon rythme');
  $('#sheet-body').innerHTML = `<div class="section-label" style="margin:2px 0 8px">${tr(R.mine || p.cardio === 'none' || !p.cardio ? 'Séances par semaine' : p.cardio === 'main' ? 'Séances par semaine (cardio et renforcement)' : 'Séances de muscu par semaine')}</div>${chips('days', R.mine ? [1, 2, 3, 4, 5, 6, 7] : [2, 3, 4, 5, 6], R.days)}
    ${R.mine ? '' : `<div class="section-label" style="margin:16px 0 8px">${tr('Temps par séance')}</div>${chips('minutes', [...new Set([...MIN, p.minutes])].sort((a, b) => a - b), R.minutes, ' min')}`}
    <div class="rh-say">${build ? `<p>${ic('dumbbell')}<span>${tr(ch ? 'Ton programme deviendra : {x}.' : 'Ton programme : {x}.', { x: `<b>${[...new Set(L.map((t) => esc(tr(t.name))))].join(' · ')}</b>` })}</span></p>${ch ? `<p class="small muted">${progTouched() ? `${tr('Les exercices que tu as changés ou ajoutés seront remplacés.')} ` : progTuned() ? `${tr('Séries, repos et notes reviennent à ceux que l\'app conseille.')} ` : ''}${tr(mamaKcal() != null ? 'Tes charges suivent, et tes calories s\'ajustent à ton activité.' : 'Tes charges suivent, tes calories ne changent pas.')}</p>` : ''}`
    : `<p class="small muted">${n ? tr(pl(n) ? 'Ton programme garde ses {n} séances : seul ton objectif de la semaine change.' : 'Ton programme garde sa séance : seul ton objectif de la semaine change.', { n }) : tr('Seul ton objectif de la semaine change.')}</p>`}</div>
    <button class="primary block big" data-action="rh-go" style="margin-top:14px" ${mv ? '' : 'disabled'}>${build ? tr('Adapter mon programme') : tr(pl(total()) ? 'Viser {n} séances par semaine' : 'Viser {n} séance par semaine', { n: total() })}</button>
    <button class="plain block" data-action="days-open" style="margin-top:6px">${tr('Choisir mes jours')}</button>`;
}
export const ACTIONS_RHYTHM: Record<string, (el: any) => any> = {
  'rhythm-open': () => openRhythm(),
  'rh-set': (el) => { (UI.rh as any)[el.dataset.k] = +el.dataset.v; buzz(6); const f = `[data-action="rh-set"][data-k="${el.dataset.k}"][data-v="${el.dataset.v}"]`; paint(); (document.querySelector(f) as any)?.focus?.({ preventScroll: true }); },
  'rh-go': () => {
    const R = UI.rh, mv = R && moved(); if (!R || !mv) return; const back = planUndo(), g = total();
    if (mv === 'prog') applyPlan(draft(), null, null, null);   // sans poids : ni pesée, ni calories, ni objectif de poids ne bougent
    else setPerWeek(g);
    const undo = back(); save(); buzz(12); closeSheet(); UI.rh = null; render();
    toast(mv === 'prog' ? tr('Programme adapté : {n} séances de {m} min', { n: R.days, m: R.minutes }) : tr('Objectif : {n} par semaine', { n: g }), undo);
  },
};
