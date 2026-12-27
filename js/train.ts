/* Stedy · train.ts (v0.10.336) : l'écran « Entraînement », ouvert par les trois portes de l'accueil : Programme, Autre séance, Exercices.
   Avant : une feuille « Autre séance » (v0.10.242) où tout s'empilait, le programme au fond du Profil et les exercices au bout de Progrès. Ces deux chemins-là marchent toujours.
   Ce n'est pas un onglet du bas : « Accueil » reste allumé, « Retour » y ramène. */
import { $, CATALOG, S, U, UI, catalogOf, dk, equipSet, esc, exerciseSetup, fits, groupOf, kg, muscleBadge, nextTemplate, norm } from './core.ts';
import { cdName, cdSoft, cdToday, stageLabel, tplDuration, tplReady } from './cardio.ts';
import { neckShut, sickOn } from './care.ts';
import { VIEWS } from './consts.ts';
import { dayName, dayPlan, formeProg, upcoming, weekLeftTxt } from './day.ts';
import { place3d, thumb3d } from './demo3d.ts';
import { hitScore } from './find.ts';
import { focusLine } from './focusview.ts';
import { weekDots } from './home.ts';
import { pl, tr } from './i18n.ts';
import { ACTIONS, goTo } from './main.ts';
import { mamaAlert, mamaQuiet, mamaRestHero } from './mama.ts';
import { obj3, objetOf } from './objets.ts';
import { inSess } from './pace.ts';
import { SCROLL, switchPart } from './render.ts';
import { profileOf } from './plan.ts';
import { plusTag, roomTag } from './plusui.ts';
import { oldProg } from './proglib.ts';
import { pauseOn } from './rank.ts';
import { groupsTxt, recovery, shortGroup, todayItems, tplFatigue } from './session.ts';
import { equipSum, periodLine, stageFold } from './settings.ts';
import { shareableProgram } from './social.ts';
import { buzz, closeSheet, ic } from './ui.ts';

const nb = (gs: string[]) => new Set(gs.map(shortGroup)).size;
const PARTS = ['Programme', 'Autre séance', 'Exercices'];

/* ---------- Programme ---------- */
/** Les séances qu'on peut lancer, et celle qui est conseillée. */
export function trainPlan() {
  // la séance qui ménage le mieux les muscles encore fatigués est conseillée
  const rec = recovery(), nx = nextTemplate()?.id, seen = new Set<string>(), turn = S.templates.some((t) => t.rotation && !t.emergency && tplReady(t)), rank = (t) => (t.emergency ? 1 : t.rotation || !turn ? 0 : 2);   // mon programme, Express, le reste
  // v0.10.245 : trois courses au même palier ne font qu'une ligne (celle qui est prévue d'abord)
  const list = [...S.templates.filter(tplReady)].sort((a, b) => +(b.id === nx) - +(a.id === nx)).filter((t) => { if (!t.cardio) return true; const k = `${t.cardio.track}/${t.cardio.stage}/${t.name}`; return !seen.has(k) && !!seen.add(k); })
    .sort((a, b) => rank(a) - rank(b) || S.templates.indexOf(a) - S.templates.indexOf(b)).map((t) => ({ t, f: tplFatigue(t, rec) }));
  // une seule consigne : la séance prévue est la conseillée, sauf si l'accueil prévient lui-même (muscles fatigués) ; un jour de repos, rien n'est conseillé
  const P = dayPlan(), off = ['rest', 'done'].includes(P?.k || ''), plan = list.find(({ t }) => t.id === nx);
  const cold = !off && sickOn()?.k === 'light' ? plan?.t : null, cs = cold?.cardio ? cdSoft(cold.cardio) : null;   // v0.10.301 : enrhumé, la conseillée est la version douce (jamais un jour de repos, séance faite ou avant le feu vert)
  // v0.10.303 : enrhumé et rien à tour de rôle, chaque ligne lance sa version douce (l'accueil la promet)
  const soft = !off && !plan && sickOn()?.k === 'light';
  const best = off || sickOn() ? null : plan && !plan.f.tired.length ? plan : [...list].filter(({ t }) => rank(t) < 2).sort((a, b) => a.f.score - b.f.score)[0];
  // v0.10.278 : mon programme d'abord ; les séances hors rotation, repliées (deux au plus : montrées)
  const rest = list.filter(({ t }) => rank(t) > 1), fold = rest.length > 2;
  return { list, on: fold ? list.filter(({ t }) => rank(t) < 2) : list, rest: fold ? rest : [], nx, off, cold, cs, soft, best: best?.t || null };
}
type Plan = ReturnType<typeof trainPlan>;
function row({ t, f }: Plan['list'][0], T: Plan, show: string) {
  const walk = T.soft && t.cardio && !cdSoft(t.cardio), cd = t.cardio ? (T.soft && cdSoft(t.cardio)) || cdToday(t.cardio) : null, name = esc(tr(cdName(t))).replace(/(\d) min\b/, '$1\u00a0min'), today = t.id === T.nx && !T.off;
  const mins = cd ? tplDuration({ cardio: cd }) : Math.round(tplDuration({ ...t, exercises: todayItems(t, T.soft || t.id === T.cold?.id) }) / 5) * 5, pill = (l: string, c = '') => ` <span class="pill ${c}">${tr(l)}</span>`;
  const mus = t.cardio ? [] : [...new Set<string>(t.exercises.map((x) => groupOf(x.name)).filter(Boolean))].slice(0, 7);   // v0.10.338 : les mêmes pastilles que sur l'accueil
  const what = walk ? tr('20 minutes suffisent, ton palier t\'attend.') : `${today ? `<span class="ok-t">${tr('Aujourd\'hui')}</span>${cd ? ` · ${stageLabel(cd)}` : ''}` : cd ? stageLabel(cd) : tr(pl(t.exercises.length) ? '{n} exercices' : '{n} exercice', { n: t.exercises.length })} · ${mins}\u00a0min${t.emergency ? ` · ${tr('pour les jours pressés')}` : ''}`;
  return `<div class="tr-row" data-row="${esc(t.id)}"><button class="tr-main" data-action="tpl-edit" data-id="${esc(t.id)}">${obj3(objetOf(t))}<span class="grow"><b>${name}${t.id === show ? pill('gardée', 'green') : T.soft ? pill(walk ? 'Marche tranquille' : 'Version douce') : t.id === T.best?.id && T.best.id !== T.nx && T.list.length > 1 ? pill('conseillée', 'green') : ''}</b><small>${what}</small>${mus.length ? `<span class="tr-mus" aria-hidden="true">${mus.map((g) => muscleBadge(g, 20)).join('')}</span>` : ''}${f.tired.length ? `<small class="rec-warn">${t.cardio ? tr('jambes fatiguées') : tr('{x} en récup', { x: groupsTxt(f.tired) })}</small>` : f.busy.length ? `<small>${tr(pl(nb(f.busy)) ? '{n} muscles en récup' : '{n} muscle en récup', { n: nb(f.busy) })}</small>` : ''}</span></button>
    <button class="tr-go ${today && t.id === T.best?.id ? 'main' : ''}" data-action="${T.soft ? 'start-soft' : 'start'}" data-tpl="${esc(t.id)}" aria-label="${esc(tr('Démarrer {x}', { x: tr(cdName(t)) }))}">${ic('play')}</button></div>`;
}
/** Enrhumé : la version douce d'abord, ou une marche. */
const coldCard = ({ cold, cs }: Plan) => { if (!cold) return ''; const w = !!cold.cardio && !cs;
  return `<div class="card tr-cold"><b>${ic(w ? 'steps' : 'heart')}${tr(w ? 'Marche tranquille' : 'Version douce')} <span class="pill green">${tr('conseillée')}</span></b><p>${esc(tr(cdName(cold)))} · ${tr(!cold.cardio ? 'Une série de moins, charges gardées.' : cs ? 'Un palier plus facile' : '20 minutes suffisent, ton palier t\'attend.')}</p>
    <div class="tr-two"><button class="tinted" data-action="start-soft" data-tpl="${esc(cold.id)}">${tr(w ? 'Marcher' : 'Version douce')}</button>${w ? '' : `<button class="tinted" data-action="out-open">${tr('Marcher')}</button>`}</div></div>`; };
const line = (a: string, i: string, t: string, s: string, d = '') => `<button class="tr-line" data-action="${a}"${d}>${ic(i)}<span class="grow"><b>${tr(t)}</b>${s ? `<small>${s}</small>` : ''}</span>${ic('chevR', 'chev')}</button>`;
function progHTML() {
  const T = trainPlan(), show = UI.trShow || '', st = S.settings, today = dk(), turn = S.templates.some((t) => t.rotation), quiet = mamaQuiet(today) || !!mamaAlert(today) || pauseOn();
  const todo = S.templates.filter((t) => !tplReady(t));   // une séance encore vide se remplit d'ici aussi
  const U1 = turn && !quiet && !mamaRestHero(today) ? upcoming(2).find((x) => x.d > today) : null;
  const say = quiet ? '' : weekLeftTxt(today), nextTxt = U1 ? tr('Prochaine : {d}, {x}', { d: dayName(U1.d), x: esc(tr(cdName(U1.t, U1.d))) }) : '';
  return `${coldCard(T)}
  ${T.list.length || todo.length ? '' : `<div class="card tr-none"><p>${tr('Aucune séance dans ton programme.')}</p><button class="primary block" data-action="ob-replay">${tr('Créer mon programme')}</button></div>`}
  <div class="card tr-list">${T.on.map((x) => row(x, T, show)).join('')}${todo.map((t) => line('tpl-edit', 'dumbbell', esc(t.name), tr('à construire'), ` data-id="${esc(t.id)}"`)).join('')}${T.rest.length ? `<details class="lr-more" ${T.rest.some(({ t }) => t.id === show) ? 'open' : ''}><summary>${tr('Autres séances · {n}', { n: T.rest.length })}${ic('chevR', 'chev')}</summary>${T.rest.map((x) => row(x, T, show)).join('')}</details>` : ''}
    <button class="tr-line add" data-action="t-add">${ic('plus')}<span class="grow"><b>${tr('Nouvelle séance')}</b></span></button></div>
  ${oldProg().length ? `<button class="tinted block with-ic tr-old" data-action="prog-back">${ic('undo')}${tr('Reprendre l\'ancien programme')}</button>` : ''}
  <div class="section-label tr-h"><span>${tr('Ma semaine')}</span>${turn ? `<button class="plain mini" data-action="days-open">${tr('Mes jours')}</button>` : ''}</div>
  <div class="card tr-week">${weekDots(today)}${say || nextTxt ? `<p>${[say, nextTxt].filter(Boolean).map((x) => x.replace(/\.$/, '')).join('. ')}.</p>` : ''}</div>
  <div class="section-label">${tr('Régler mon programme')}</div>
  <div class="card tr-set">${line('rhythm-open', 'clock', 'Mon rythme', `${tr(pl(st.perWeek) ? '{n} séances par semaine' : '{n} séance par semaine', { n: st.perWeek })}${formeProg() ? ` · ${esc(profileOf().minutes)} min` : ''}`)}
    ${S.templates.some((t) => !t.cardio && !t.emergency) ? focusLine() : ''}${line('find-set', 'home', 'Mon matériel', equipSum(profileOf()), ' data-k="equip"')}${S.settings.advanced ? line('period-open', 'activity', 'Cycle de progression', periodLine()) : ''}${stageFold()}</div>
  <div class="tr-two">${`<button class="tinted" data-action="pl-list">${tr('Programmes tout prêts')}</button>`}${shareableProgram().length >= 2 ? `<button class="tinted with-ic" data-action="prog-share">${ic('share')}${tr('Partager')}</button>` : ''}</div>
  <button class="plain block prog-redo" data-action="ob-replay">${tr('Refaire mon programme')}</button>`;
}

/* ---------- Autre séance ---------- */
/** [action, objet, titre, ce que c'est]. Les plus simples d'abord. */
export const OTHERS: [string, string, string, string][] = [
  ['away-open', 'maison', 'Chez moi, en voyage', 'avec ce que tu as'],
  ['out-open', 'course', 'Marche, course, vélo', 'dehors, avec ou sans GPS'],
  ['ci-list', 'corde', 'Circuits guidés', '8 à 20 min, chez toi'],
  ['sk-list', 'barrefixe', 'Pompes, traction', 'un défi, pas à pas'],
  ['mob-list', 'mobilite', 'Mobilité, étirements', 'routines de 4 à 9 min'],
  ['free-start', 'disques', 'Séance libre', 'tu choisis au fil de la séance'],
  ['tm-open', 'chrono', 'Minuteur', 'Tabata, EMOM, AMRAP'],
  ['act-other', 'ballon', 'Noter un sport', 'natation, foot, tennis…'],
];
/** v0.10.338 · rangées par envie : on trouve sans tout lire. */
const SHELF: [string, string[]][] = [['Muscu', ['away-open', 'free-start']], ['Bouger', ['out-open', 'ci-list', 'sk-list', 'mob-list']], ['Et aussi', ['tm-open', 'act-other']]];
/** Deux portes proches : ce que c'est se lit sur la ligne. */
export const PAST: [string, string, string, string][] = [
  ['he-past', 'history', 'Séance passée', 'Compte dans ton historique et ta série'],
  ['off-open', 'dumbbell', 'Séances sans l\'app', 'Met tes charges à jour, sans compter comme une séance'],
];
function otherHTML() {
  const T = OTHERS.filter(([a]) => a !== 'away-open' || S.templates.some((t) => tplReady(t) && !t.cardio && !t.emergency));   // il faut une séance à adapter
  const tile = ([a, o, t, d]: (typeof T)[0], wide: boolean) => `<button class="card tile ${wide ? 'wide' : ''}" data-action="${a}">${obj3(o)}<b>${tr(t)}${a === 'away-open' ? plusTag() : ''}</b><small>${tr(d)}</small></button>`;
  return `${SHELF.map(([h, K], k) => { const L = K.map((a) => T.find(([x]) => x === a)).filter((x) => !!x); return `<div class="section-label">${tr(h)}</div><div class="tiles">${k ? '' : `<button class="card tile wide" data-action="sm-open">${obj3('halteres')}<b>${tr('Séance sur mesure')}${plusTag()}</b><small>${tr('Déjà prête : ton temps, tes muscles')}</small></button>`}${L.map((x, i) => tile(x, L.length % 2 > 0 && i === L.length - 1)).join('')}</div>`; }).join('')}
  <div class="section-label">${tr('Déjà fait ?')}</div><div class="card tr-set">${PAST.map(([a, i, t, d]) => line(a, i, t, tr(d))).join('')}</div>`;
}

/* ---------- Exercices ---------- */
const GROUPS: [string, string[]][] = [['Tous', []], ['Jambes', ['Quadriceps', 'Ischios', 'Fessiers', 'Mollets']], ['Pectoraux', ['Pectoraux']], ['Dos', ['Dos (tirage vertical)', 'Dos (tirage horizontal)', 'Arrière d\'épaule']], ['Bras', ['Biceps', 'Triceps', 'Avant-bras']], ['Épaules', ['Épaules', 'Arrière d\'épaule']], ['Abdos', ['Abdos']]];
const MAX = 12;
const exCount = () => Object.values<any[]>(CATALOG as any).reduce((n, L) => n + L.length, 0);
/** Ceux du programme, puis ceux déjà faits, puis ce que le matériel permet ; une recherche passe outre le muscle choisi. */
export function exPick(q = '', g = ''): string[] {
  const W = norm(q).normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(/[^a-z0-9]+/).filter(Boolean), G = GROUPS.find(([k]) => k === g)?.[1] || [], shut = neckShut(), ok = equipSet(profileOf());
  const prog = new Set(S.templates.flatMap((t) => (t.exercises || []).map((x) => norm(x.name)))), did = new Set(S.sessions.slice(-60).flatMap((s) => (s.results || []).filter((r) => r.outcome !== 'skip').map((r) => norm(r.name))));
  const L: [string, string, number][] = [];
  const add = (n: string, k: string, e: string) => { if (k === 'Cou' && shut) return; const hit = W.length ? hitScore(W, tr(n), `${tr(k)} ${n}`, true) : 1; if (!hit || (!W.length && G.length && !G.includes(k))) return; const mine = prog.has(norm(n)) ? 40 : did.has(norm(n)) ? 20 : 0; if (!W.length && !G.length && !mine) return; L.push([n, k, hit + mine + (fits(ok, n, e) ? 10 : 0)]); };
  for (const x of Object.values<any>(S.customEx || {})) if (x?.name && !catalogOf(x.name)?.min) add(x.name, x.g, x.equip); else if (x?.name && catalogOf(x.name)?.custom) add(x.name, x.g, x.equip);
  for (const [k, l] of Object.entries<any[]>(CATALOG as any)) for (const c of l) add(c[0], k, c[5]);
  return L.map((x, i) => [x, i] as const).sort((a, b) => b[0][2] - a[0][2] || a[1] - b[1]).map(([x]) => x[0]).slice(0, MAX);
}
function gridHTML() {
  const L = exPick(UI.trQ, UI.trG), mine = L.length > 0; if (!L.length && !UI.trQ && !UI.trG) L.push(...Object.values<any[]>(CATALOG as any).map((l) => l[0][0]).slice(0, MAX));
  return `${L.length && !UI.trQ && !UI.trG ? `<div class="section-label">${tr(mine ? 'Tes exercices' : 'Pour commencer')}</div>` : ''}${L.length ? `<div class="tiles">${L.map((n) => { const s = exerciseSetup(n), g = groupOf(n); return `<button class="card tile ex" data-action="ex-sheet" data-name="${esc(n)}">${thumb3d(n, true)}<b>${esc(tr(n))}</b><small>${g ? tr(shortGroup(g)) : ''}${s.w ? ` · ${kg(s.w)}\u00a0${U()}` : ''}</small></button>`; }).join('')}</div>` : `<p class="empty">${tr('Aucun exercice trouvé.')}</p>`}`;
}
const exosHTML = () => `<label class="tr-find">${ic('search')}<input type="search" id="tr-q" enterkeyhint="search" autocomplete="off" maxlength="60" placeholder="${tr('Presse, curl, dos…')}" aria-label="${tr('Rechercher un exercice')}" value="${esc(UI.trQ || '')}"></label>
  <div class="ex-filt tr-chips" role="group" aria-label="${tr('Muscle principal')}">${GROUPS.map(([k]) => { const v = k === 'Tous' ? '' : k, on = (UI.trG || '') === v; return `<button class="chip ${on ? 'on' : ''}" aria-pressed="${on}" data-action="train-g" data-v="${v}">${tr(k)}</button>`; }).join('')}</div>
  <div id="tr-grid">${gridHTML()}</div>
  <div class="tr-two"><button class="tinted with-ic" data-action="train-cx">${ic('plus')}${tr('Exercice perso')}${roomTag('custom')}</button><button class="tinted" data-action="ex-browse">${tr('Voir les {n} exercices', { n: exCount() })}</button></div>`;
/** Frappe dans la recherche, ou muscle choisi : seule la grille change. */
export function trainFind(q?: string) { if (q != null) UI.trQ = q; const b = $('#tr-grid'); if (b) { b.innerHTML = gridHTML(); place3d(); } }

/* ---------- L'écran ---------- */
export const trainHTML = (part: number) => [progHTML, otherHTML, exosHTML][part]!();
VIEWS.train = () => {
  const p = UI.trPart ?? 0;
  return `<div class="ptabs" role="tablist" style="--i:${p}">${PARTS.map((l, i) => `<button role="tab" aria-selected="${i === p}" class="${i === p ? 'on' : ''}" data-action="train-part" data-v="${i}">${tr(l)}</button>`).join('')}</div>
  ${trainHTML(p)}`;
};
export function openTrain(part = 0, show = '') {
  if (inSess()) return;
  closeSheet(); UI.trPart = part; UI.trShow = show; UI.trQ = ''; UI.trG = ''; UI.rank = false; delete (SCROLL as any).train; goTo('train');
  if (show) setTimeout(() => document.querySelector(`.tr-row[data-row="${CSS.escape(show)}"]`)?.scrollIntoView({ block: 'center' }), 60);
}
export const ACTIONS_TRAIN: Record<string, (el?: any) => any> = {
  'train-go': (el) => { buzz(6); openTrain(+(el?.dataset?.v ?? 0)); },
  'other-session': (el) => openTrain(+(el?.dataset?.v ?? 1)),
  'train-part': (el) => { const v = +el.dataset.v; if (v === (UI.trPart ?? 0)) return; buzz(6); switchPart(String(UI.trPart ?? 0), String(v), () => { UI.trPart = v; UI.trShow = ''; }); },
  'train-g': (el) => { UI.trG = el.dataset.v || ''; UI.trQ = ''; const q = $('#tr-q'); if (q) q.value = ''; buzz(6); document.querySelectorAll('[data-action="train-g"]').forEach((b: any) => { const on = b.dataset.v === UI.trG; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); }); trainFind(); },
  'train-cx': () => { UI.pickFor = 'browse'; ACTIONS['cx-open'](); },
};
