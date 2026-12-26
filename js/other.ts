/* v0.10.242 · « Autre séance » : le programme d'abord, puis tout ce qu'on peut faire d'autre, en tuiles.
   Avant : quatorze lignes à faire défiler, « Modifier mon programme » tout en bas. */
import { plusTag } from './plusui.ts';
import { dayPlan } from './day.ts';
import { $, S, UI, esc, nextTemplate } from './core.ts';
import { pl, tr } from './i18n.ts';
import { sickOn } from './care.ts';
import { CARDIO, cdSoft, stageLabel, tplDuration, tplReady, trackOf, cdToday, cdName } from './cardio.ts';
import { groupsTxt, recovery, shortGroup, tplFatigue } from './session.ts';
import { paid } from './plus.ts';
import { ic, showSheet } from './ui.ts';

/** [action, icône, titre, ce que c'est (lu par le lecteur d'écran)]. v0.10.263 : en trois colonnes, les plus simples d'abord ; tout tient sans défiler ou presque. */
export const OTHERS: [string, string, string, string][] = [
  ['away-open', 'home', 'Chez moi, en voyage', 'chez toi, à l\'hôtel : adaptée à ce que tu as sous la main'],
  ['out-open', 'steps', 'Marche, course, vélo', 'dehors, avec ou sans GPS'],
  ['mob-list', 'waves', 'Mobilité, étirements', 'routines de 4 à 9 min'],
  ['ci-list', 'zap', 'Circuits guidés', '8 à 20 min, chez toi'],
  ['sk-list', 'target', 'Pompes, traction', 'défis solo : un test, puis l\'app te guide'],
  ['free-start', 'plus', 'Séance libre', 'tu choisis au fil de la séance'],
  ['act-other', 'activity', 'Noter un sport', 'natation, foot, tennis…'],
  ['tm-open', 'clock', 'Minuteur', 'Tabata, EMOM, AMRAP'],
  // deux portes proches : ce que c'est se lit sur la tuile (WIDE)
  ['he-past', 'history', 'Séance passée', 'Compte dans ton historique et ta série'],
  ['off-open', 'dumbbell', 'Séances sans l\'app', 'Met tes charges à jour, sans compter comme une séance'],
];
/** Tuiles sur toute la largeur, avec leur explication. */
const WIDE = ['he-past', 'off-open'];
const nb = (gs) => new Set(gs.map(shortGroup)).size;
/** show (v0.10.313) : la séance à montrer, dépliée et marquée (« Voir », après « La garder dans mes séances »). */
export function openOther(show = '') {
  // la séance qui ménage le mieux les muscles encore fatigués est conseillée
  const rec = recovery(), nx = nextTemplate()?.id, seen = new Set<string>(), turn = S.templates.some((t) => t.rotation && !t.emergency && tplReady(t)), rank = (t) => (t.emergency ? 1 : t.rotation || !turn ? 0 : 2);   // mon programme, Express, le reste
  // v0.10.245 : trois courses au même palier ne font qu'une ligne (celle qui est prévue d'abord)
  const list = [...S.templates.filter(tplReady)].sort((a, b) => +(b.id === nx) - +(a.id === nx)).filter((t) => { if (!t.cardio) return true; const k = `${t.cardio.track}/${t.cardio.stage}/${t.name}`; return !seen.has(k) && !!seen.add(k); })
    .sort((a, b) => rank(a) - rank(b) || S.templates.indexOf(a) - S.templates.indexOf(b)).map((t) => ({ t, f: tplFatigue(t, rec) }));
  // une seule consigne : la séance prévue est la conseillée, sauf si l'accueil prévient lui-même (muscles fatigués ; v0.10.281 : « en récup » suffisait, et l'accueil disait B, la feuille Express) ; un jour de repos, rien n'est conseillé
  const off = ['rest', 'done'].includes(dayPlan()?.k || ''), plan = list.find(({ t }) => t.id === nx);
  const cold = !off && sickOn()?.k === 'light' ? plan?.t : null, cs = cold?.cardio ? cdSoft(cold.cardio) : null;   // v0.10.301 : enrhumé, la conseillée est la version douce (jamais un jour de repos, séance faite ou avant le feu vert)
  // v0.10.303 : enrhumé et rien à tour de rôle, chaque ligne lance sa version douce (l'accueil la promet)
  const soft = !off && !plan && sickOn()?.k === 'light', walk = (t) => soft && t.cardio && !cdSoft(t.cardio), cdNow = (t) => (soft && cdSoft(t.cardio)) || cdToday(t.cardio);
  const best = off || sickOn() ? null : plan && !plan.f.tired.length ? plan : [...list].filter(({ t }) => rank(t) < 2).sort((a, b) => a.f.score - b.f.score)[0];
  const row = ({ t, f }) => `<button class="block choice menu-item" data-action="${soft ? 'start-soft' : 'start'}" data-tpl="${esc(t.id)}"><b>${t.emergency ? ic('zap', 'zap') : t.cardio ? ic(CARDIO[trackOf(t.cardio.track).act].icon, 'cd-ic-in') : ''}${esc(tr(cdName(t))).replace(/(\d) min\b/, '$1\u00a0min')}${t.id === show ? ` <span class="pill green">${tr('gardée')}</span>` : ''}${soft ? ` <span class="pill">${tr(walk(t) ? 'Marche tranquille' : 'Version douce')}</span>` : t === best?.t && list.length > 1 ? ` <span class="pill green">${tr('conseillée')}</span>` : t.id === nx ? ` <span class="pill">${tr('prévue')}</span>` : ''}</b>
    <span class="small ${f.tired.length ? 'rec-warn' : f.busy.length ? 'muted' : 'rec-ok'}">${walk(t) ? tr('20 minutes suffisent, ton palier t\'attend.') : t.cardio ? `${tr('cardio')} · ${stageLabel(cdNow(t))} · ${tplDuration({ cardio: cdNow(t) })} min${f.tired.length ? ` · ${tr('jambes fatiguées')}` : ''}` : `${tr(pl(t.exercises.length) ? '{n} exercices' : '{n} exercice', { n: t.exercises.length })} · ${f.tired.length ? tr('{x} en récup', { x: groupsTxt(f.tired) }) : f.busy.length ? tr(pl(nb(f.busy)) ? '{n} muscles en récup' : '{n} muscle en récup', { n: nb(f.busy) }) : tr('muscles reposés')}`}</span></button>`;
  const doors = OTHERS.filter(([a]) => a !== 'away-open' || list.some(({ t }) => !t.cardio && !t.emergency)), small = doors.length - WIDE.length, half = [0, 4, 2][small % 3]!;   // jamais de trou dans la grille : la fin se range par deux
  UI.away = null;
  $('#sheet-title').textContent = tr('Autre séance');
  // v0.10.278 : mon programme d'abord ; les séances hors rotation, repliées (deux au plus : montrées)
  const on = list.filter(({ t }) => rank(t) < 2), rest = list.filter(({ t }) => rank(t) > 1), fold = rest.length > 2;   // rien à tour de rôle : tout est montré
  $('#sheet-body').innerHTML = `${cold ? `<button class="block choice menu-item" data-action="start-soft" data-tpl="${esc(cold.id)}"><b>${ic(cold.cardio && !cs ? 'steps' : 'heart', 'cd-ic-in')}${tr(cold.cardio && !cs ? 'Marche tranquille' : 'Version douce')} <span class="pill green">${tr('conseillée')}</span></b><span class="small muted">${esc(tr(cdName(cold)))} · ${tr(!cold.cardio ? 'Une série de moins, charges gardées.' : cs ? 'Un palier plus facile' : '20 minutes suffisent, ton palier t\'attend.')}</span></button>` : ''}${(fold ? on : list).map(row).join('')}${fold ? `<details class="lr-more" ${rest.some(({ t }) => t.id === show) ? 'open' : ''}><summary>${tr('Autres séances · {n}', { n: rest.length })}${ic('chevR', 'chev')}</summary>${rest.map(row).join('')}</details>` : ''}
    <div class="oth-links"><button class="plain with-ic" data-action="days-open">${ic('calendar')}${tr('Mes jours')}</button><button class="plain with-ic" data-action="prog-go">${ic('sliders')}${tr('Mon programme')}</button></div>
    <div class="section-label" style="margin:14px 0 8px">${tr('Envie d\'autre chose ?')}</div>
    <div class="oth-grid"><button class="oth sm-tile" data-action="sm-open"><span class="learn-ic">${ic('zap')}</span><span class="grow"><b>${tr('Séance sur mesure')}${plusTag()}</b><small>${tr('Déjà prête : ton temps, tes muscles')}</small></span>${ic('chevR', 'chev')}</button>${doors.map(([a, i, t, d], k) => WIDE.includes(a) ? `<button class="oth sm-tile" data-action="${a}"><span class="learn-ic">${ic(i)}</span><span class="grow"><b>${tr(t)}</b><small>${tr(d)}</small></span>${ic('chevR', 'chev')}</button>` : `<button class="oth ${k >= small - half ? 'half' : ''}" data-action="${a}" aria-label="${esc(`${tr(t)}, ${tr(d)}${a === 'away-open' && !paid() ? ', Forme+' : ''}`)}"><span class="learn-ic">${ic(i)}</span><b>${tr(t)}</b>${a === 'away-open' ? plusTag() : ''}</button>`).join('')}</div>
    `;
  showSheet();
  if (show) $('#sheet-body').querySelector(`[data-tpl="${show}"]`)?.scrollIntoView?.({ block: 'center' });
}
export const ACTIONS_OTHER: Record<string, (el: any) => any> = { 'other-session': () => openOther() };
