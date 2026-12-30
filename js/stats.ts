import { plusTag, plusDot } from './plusui.ts';
import { plusOn } from './plus.ts';
import { reviewDoors } from './review.ts';
import { waterTxt } from './water.ts';
import { actCounts } from './rank.ts';
import { formeProg } from './day.ts';
import { focusOf, focusPull } from './focus.ts';
import { calm } from './duo.ts';
import { buildProgram, profileOf, progTouched } from './plan.ts';
import { ROUTINES } from './mobdata.ts';
import { LOC, getLang, nf, pl, tr } from './i18n.ts';
import { WHO_MIN } from './consts.ts';
import { bestHeartWeek } from './cardio.ts';
import { cloudCache } from './cloud.ts';
import { ALSO, timed, $, MUSCLES, S, U, UI, actsOf, addDays, catalogOf, daysBetween, dk, esc, fmtDate, foodStatus, fromKey, fromKg, groupOf, kcalGoalOf, kcalOf, mealsOf, muscleBadge, muscleColor, protOf, round1, toKg, weekStart, z2, round2, BU, bwv, distT, lenV, LEN, DU, norm, shortGroup } from './core.ts';
import { MEASURES } from './progress.ts';
import { repsOf, streak } from './session.ts';
import { social } from './social.ts';
import { ic, showSheet } from './ui.ts';

/* Stedy · stats.ts : chiffres d'activité (volume, séries par muscle, calendrier, mois, badges).
   Uniquement des calculs à partir des séances enregistrées : rien n'est stocké en plus.
   Module ES : il importe ce qu'il utilise des autres fichiers de js/ (point d'entrée : js/app.ts). */

export const counted = (r) => r.outcome && r.outcome !== 'skip';
/** Séries réellement faites dans une séance. */
export const sessionSets = (s) => s.results.filter(counted).reduce((n, r) => n + (r.sets || 0), 0);
/** Tonnage : séries × reps × charge, en kg. */
export const sessionVolume = (s) => round2(toKg(s.results.filter((r) => counted(r) && !timed(r.name)).reduce((n, r) => n + (r.log?.length ? r.log.reduce((m, l) => m + Math.max(0, l.w || 0) * (l.l != null ? l.l + l.r : l.reps), 0) : r.w > 0 ? r.sets * repsOf(r) * r.w : 0), 0)));   // toujours en kg (défis, badges, amis)   // séries notées une à une (mode avancé) : le vrai tonnage
export const sessionRecords = (s) => s.results.filter((r) => r.record).length;
export const fmtTons = (kgs) => (U() === 'lb' ? `${nf(Math.round(fromKg(kgs)))} lb` : kgs >= 1000 ? `${nf(round1(kgs / 1000))} t` : `${Math.round(kgs)} kg`);

/* ---------- Séries par muscle sur 7 jours glissants ----------
   Repères courants en musculation : ~10 à 20 séries par semaine pour un gros muscle,
   ~6 à 12 pour un petit. En dessous, il progresse lentement ; au-dessus, il récupère mal. */
export const MUSCLE_RANGE = {
  'Pectoraux': [10, 20], 'Dos': [10, 20], 'Quadriceps': [8, 18], 'Ischios': [6, 14], 'Fessiers': [6, 16],
  'Épaules': [8, 16], 'Biceps': [6, 16], 'Triceps': [6, 16], 'Arr. d\'épaule': [4, 12], 'Abdos': [4, 12], 'Mollets': [6, 14],
  'Avant-bras': [4, 12], 'Cou': [4, 8],   // v0.10.318
};
/** v0.9.70 · les muscles qui aident un mouvement polyarticulaire comptent pour une demi-série
    (un développé travaille aussi les triceps, un tirage les biceps, un squat les fessiers). */
export const SECONDARY = {
  hpush: ['Triceps'], vpush: ['Triceps'], hpull: ['Biceps', 'Arr. d\'épaule'], vpull: ['Biceps'],
  squat: ['Fessiers'], lunge: ['Fessiers'], hinge: ['Fessiers', 'Ischios'],
};
/** Séries d'un exercice réparties par muscle : 1 pour le muscle principal, 0,5 pour ceux qui aident. */
export function setCredit(name, sets) {
  const g = groupOf(name);
  if (!g || !sets) return [];
  const k = shortGroup(g), out: [string, number][] = [[k, sets]];
  for (const h of SECONDARY[catalogOf(name)?.pattern] || []) if (h !== k) out.push([h, sets / 2]);
  const c = catalogOf(name)?.name; if (ALSO[c]) out.push([ALSO[c], sets]); else if (/^curl inversé/i.test(c || '')) out.push(['Biceps', sets / 2]);   // v0.10.318 : porter ou se suspendre fait travailler la poigne ; un curl inversé, le biceps aussi
  return out;
}
export function muscleSets(from, to = dk()) {
  const out = {};
  for (const s of S.sessions) {
    if (s.date < from || s.date > to) continue;
    for (const r of s.results) {
      if (!counted(r)) continue;
      for (const [k, v] of setCredit(r.name, r.sets || 0)) out[k] = (out[k] || 0) + v;
    }
  }
  for (const k of Object.keys(out)) out[k] = Math.round(out[k]);
  return out;
}
/** Groupes travaillés par le programme (pour montrer aussi ceux à 0). */
export function programGroups() {
  const set = new Set<any>();
  for (const t of S.templates) if (t.rotation) for (const x of t.exercises) { const g = groupOf(x.name); if (g) set.add(shortGroup(g)); }
  return Object.keys(MUSCLE_RANGE).filter((k) => set.has(k));
}
/* v0.9.42 · objectifs par muscle (mode avancé) : priorité (plus de séries), normal, entretien (le minimum),
   et ce que le programme prévoit par semaine, pour ajuster d'un geste. */
export const PRIO = { up: ['Priorité', 'plus de séries pour le faire grossir'], norm: ['Normal', 'la fourchette conseillée'], keep: ['Entretien', 'le minimum pour garder ce que tu as'] };
/** Le choix fait pour ce groupe : les priorités du programme (js/focus.ts), sinon l'ancien réglage du mode avancé, tant qu'il n'a pas été repris. */
export const prioNow = (g: string) => (focusOf(S.settings.profile?.focus) ? focusPull(g) : (S.settings.advanced && S.settings.musclePrio?.[g]) || null);
export function muscleRange(g) {
  if (g === 'Cou') return [2, 4];   // v0.10.318 : léger pour tout le monde, le même plafond que les priorités (focus.ts) ; jamais « ajoute une série »
  const [lo0, hi0] = MUSCLE_RANGE[g] || [6, 14], p = prioNow(g);
  // v0.9.70 : un débutant progresse avec moins de séries (environ 60 %), un intermédiaire avec un peu moins qu'un confirmé
  const lvl = S.settings.profile?.level, f = lvl === 'new' ? [0.6, 0.7] : lvl === 'adv' ? [1, 1] : [0.8, 0.9];
  const lo = Math.max(2, Math.round(lo0 * f[0])), hi = Math.round(hi0 * f[1]);   // v0.9.47 : priorité ignorée (mais gardée) hors mode avancé
  return p === 'up' ? [Math.round(lo * 1.3), Math.round(hi * 1.2)] : p === 'keep' ? [Math.max(2, Math.round(lo / 2)), lo] : p === 'less' ? [Math.max(2, Math.round(lo / 2)), hi] : [lo, hi];   // less : les autres muscles, quand un but est choisi, gardent au moins l'entretien
}
/** Séries par semaine prévues par le programme : chaque séance de la rotation revient perWeek / (séances de la rotation) fois. */
export function plannedSets() {
  const rot = S.templates.filter((t) => t.rotation && (t.cardio || t.exercises.length));
  if (!rot.length) return {};
  const per = (S.settings.perWeek || 3) / rot.length, out = {};
  for (const t of rot) if (!t.cardio) for (const x of t.exercises) for (const [k, v] of setCredit(x.name, (x.sets || 0) * per)) out[k] = (out[k] || 0) + v;
  for (const k of Object.keys(out)) out[k] = Math.round(out[k]);
  return out;
}
/** Exercices du programme (rotation) qui travaillent ce muscle. */
export const muscleExercises = (g) => S.templates.filter((t) => t.rotation && !t.cardio).flatMap((t) => t.exercises.filter((x) => groupOf(x.name) && shortGroup(groupOf(x.name)) === g).map((x) => ({ t, x })));
export function openMuscle(g) {
  const n = muscleWeekly(7)[g] || 0, P = plannedSets()[g] || 0, [lo, hi] = muscleRange(g), now = prioNow(g), cur = now === 'up' || now === 'keep' ? now : 'norm';
  const exs = muscleExercises(g);
  const adv = P < lo ? 'add' : P > hi ? 'cut' : null;
  UI.mvOpen = g;
  $('#sheet-title').textContent = tr(g);
  $('#sheet-body').innerHTML = `<div class="mv-sheet-head"><div class="stats three grow">
      <div class="stat"><b>${n}</b><span>${tr('ces 7 jours')}</span></div><div class="stat ${P >= lo && P <= hi ? 'good' : ''}"><b>${P}</b><span>${tr('prévu / sem.')}</span></div><div class="stat"><b>${lo}–${hi}</b><span>${tr('conseillé')}</span></div></div></div>
    ${S.settings.advanced ? `<div class="section-label" style="margin:14px 0 6px">${tr('Objectif pour ce muscle')}${plusTag()}</div>
    <div class="seg mv-prio">${Object.entries(PRIO).map(([k, [l]]) => `<button class="${cur === k ? 'on' : ''}" data-action="mv-prio" data-g="${esc(g)}" data-v="${k}">${tr(l)}</button>`).join('')}</div>
    <p class="small muted" style="margin-top:6px">${tr('{x} : {a} à {b} séries par semaine.', { x: tr(PRIO[cur][1]).replace(/^./, (c) => c.toUpperCase()), a: lo, b: hi })}</p>` : ''}
    <div class="section-label" style="margin:16px 0 4px">${adv === 'add' ? tr(pl(lo - P) ? 'Il manque {n} séries par semaine' : 'Il manque {n} série par semaine', { n: lo - P }) : adv === 'cut' ? tr(pl(P - hi) ? '{n} séries de trop par semaine' : '{n} série de trop par semaine', { n: P - hi }) : tr('Dans ton programme')}</div>
    ${exs.length ? exs.map(({ t, x }) => `<div class="list-item mv-ex" role="group" aria-label="${esc(tr(x.name))}"><span class="grow">${esc(tr(x.name))}<br><span class="small muted">${esc(tr(t.name))} · ${tr(pl(x.sets) ? '{n} séries' : '{n} série', { n: x.sets })}</span></span>
      <button class="icon" data-action="mv-set" data-id="${x.id}" data-d="-1" ${x.sets <= 1 ? 'disabled' : ''} aria-label="${tr('Une série de moins')}">${ic('minus')}</button>
      <button class="icon ${adv === 'add' ? 'tinted' : ''}" data-action="mv-set" data-id="${x.id}" data-d="1" ${x.sets >= 8 ? 'disabled' : ''} aria-label="${tr('Une série de plus')}">${ic('plus')}</button></div>`).join('')
      : `<p class="small muted">${tr('Aucun exercice pour ce muscle dans ton programme : ajoutes-en un dans Entraînement › Programme.')}</p>`}
    ${exs.length ? `<p class="small muted" style="margin-top:8px">${tr(adv === 'add' ? 'Ajoute une série à un exercice : le prévu se met à jour.' : adv === 'cut' ? 'Avec trop de séries, tu récupères mal : retires-en une ou deux.' : 'Le programme est dans la fourchette.')}</p>` : ''}`;
  showSheet();
}
/** v0.10.234 · les 7 jours s'arrêtent hier tant que la séance du jour n'est pas faite : sinon la fenêtre n'a que 2 séances sur 3 et l'app reprochait
    « un peu juste » chaque matin d'entraînement à quelqu'un qui suit son programme. */
const weekEnd = (today) => (S.sessions.some((s) => s.date === today && !s.cardio && s.results?.length) ? today : addDays(today, -1));
/** v0.10.42 · séries par semaine en moyenne sur span jours (7, 28 ou 84), comptées depuis la première séance si elle est plus récente. */
export function muscleWeekly(span = 7, today = dk()) {
  if (span <= 7) { const e = weekEnd(today); return muscleSets(addDays(e, -6), e); }
  const from = addDays(today, -(span - 1)), first = S.sessions.reduce((m, s) => (!m || s.date < m ? s.date : m), '');
  const days = Math.max(7, Math.min(span, first ? daysBetween(first, today) + 1 : span));
  const out = {}, raw = {};
  for (const s of S.sessions) {
    if (s.date < from || s.date > today) continue;
    for (const r of s.results) if (counted(r)) for (const [k, v] of setCredit(r.name, r.sets || 0)) raw[k] = (raw[k] || 0) + v;
  }
  for (const k of Object.keys(raw)) out[k] = Math.round((raw[k] * 7) / days);
  return out;
}
/** Les muscles sous le conseillé (et sous ce que le programme de Stedy prévoit), pour des séries par semaine données : la carte « Séries par muscle » et le bilan du mois disent la même chose. */
export function lowMuscles(sets, groups) {
  // v0.10.309 : programme construit par Stedy et suivi jusqu'au bout : rien n'est « un peu juste » (le bilan du lundi disait au même moment « Rien à changer »). Une séance manquée ou un programme à soi : on le dit toujours. Malade ou en pause (calm) : aucun compte à tenir
  // Des séries retirées à la main, ou un muscle mis en priorité, comptent comme un choix à soi
  const B = formeProg() && !progTouched() ? buildProgram(profileOf()) : null, less = !B || S.templates.some((t) => t.rotation && t.exercises?.some((x) => (B.find((b) => b.name === t.name)?.exercises.find((y) => norm(y.name) === norm(x.name))?.sets || 0) > x.sets));
  const adv = !!S.settings.advanced, due = less ? null : plannedSets(), P = programGroups(); return groups.filter((g) => (!['Avant-bras', 'Cou'].includes(g) || P.includes(g)) && (sets[g] || 0) < Math.min(muscleRange(g)[0], due && !(adv && !focusOf(S.settings.profile?.focus) && S.settings.musclePrio?.[g] === 'up') ? due[g] || 0 : Infinity));
}
export const MV_SPANS: [number, string][] = [[7, '7 jours'], [28, '4 semaines'], [84, '12 semaines']];
/** Les muscles un peu justes en une ligne, ou rien : la carte « Séries par muscle » et sa porte dans Corps disent la même chose. */
function lowTxt(span: number, sets, groups) {
  const low = S.sessions.length >= 3 && !calm() ? lowMuscles(sets, groups) : [];
  return low.length && low.length < groups.length ? tr(span > 7 ? 'Un peu juste en moyenne : {x}.' : 'Un peu juste cette semaine : {x}.', { x: esc(low.slice(0, 3).map((g) => tr(g)).join(', ')) }) : '';
}
const volGroups = (sets) => [...new Set<any>([...programGroups(), ...Object.keys(sets)])].filter((g) => MUSCLE_RANGE[g]);
export const lowWeek = () => { const s = muscleWeekly(7); return lowTxt(7, s, volGroups(s)); };
export function muscleVolumeCard() {
  const span = plusOn() && [28, 84].includes(UI.mvSpan) ? UI.mvSpan : 7;
  const sets = muscleWeekly(span);
  const groups = volGroups(sets);
  if (!groups.length) return '';
  const max = Math.max(22, ...groups.map((g) => Math.max(sets[g] || 0, muscleRange(g)[1] + 2, S.settings.advanced ? plannedSets()[g] || 0 : 0)));
  const adv = !!S.settings.advanced, plan = adv ? plannedSets() : {};
  const row = (g) => {
    const n = sets[g] || 0, [lo, hi] = muscleRange(g), pr = prioNow(g);
    const st = n === 0 ? 'none' : n < lo ? 'low' : n > hi ? 'high' : 'ok';
    const full = Object.keys(MUSCLES).find((m) => shortGroup(m) === g);
    const inner = `${muscleBadge(full, 26)}<span class="mv-name">${esc(tr(g))}${pr === 'up' || pr === 'keep' ? `<small class="mv-pr ${pr}">${tr(PRIO[pr][0])}</small>` : ''}</span>
      <span class="mv-bar"><i class="mv-zone" style="left:${(lo / max) * 100}%;width:${((hi - lo) / max) * 100}%"></i><i class="mv-fill" style="width:${(n / max) * 100}%"></i>${adv && plan[g] != null ? `<i class="mv-plan" style="left:${Math.min(100, (plan[g] / max) * 100)}%"></i>` : ''}</span>
      <b class="mv-n">${n}<span class="sr-only"> ${tr(pl(n) ? 'séries' : 'série')}, ${tr('conseillé : {a} à {b}', { a: lo, b: hi })}</span></b>`;
    return adv ? `<button class="mv-row as-btn ${st}" style="--mc:${muscleColor(full)}" data-action="mv-open" data-g="${esc(g)}">${inner}</button>` : `<div class="mv-row ${st}" style="--mc:${muscleColor(full)}">${inner}</div>`;
  };
  const low = lowTxt(span, sets, groups);
  return `<div class="card">
    <h2 style="margin-bottom:8px">${tr('Séries par muscle')}</h2>
    <div class="seg mini portion-mode mv-span" role="group" aria-label="${tr('Période')}">${MV_SPANS.map(([v, l]) => `<button class="${span === v ? 'on' : ''}" data-action="mv-span" data-v="${v}" aria-pressed="${span === v}">${tr(l)}${v > 7 ? plusDot() : ''}</button>`).join('')}</div>
    ${low ? `<div class="hint with-ic mv-low">${ic('info', 'blue')}<span>${low}</span></div>` : ''}
    <div class="mv-rows">${groups.map(row).join('')}</div>
    <p class="small muted" style="margin:10px 0 0">${span > 7 ? `${tr('Moyenne par semaine.')} ` : ''}${tr('La zone claire est la fourchette conseillée pour progresser.')}${S.settings.advanced ? ' ' + tr('Le trait : ce que ton programme prévoit par semaine. Touche un muscle pour régler son objectif.') : ''}</p>
  </div>`;
}

/* ---------- Export CSV (v0.9.73) ----------
   Une ligne par série (séries notées quand elles existent), une par séance de cardio et une par pesée.
   Séparateur « ; » et virgule décimale : le fichier s'ouvre tel quel dans Excel ou LibreOffice en français. */
export function csvExport() {
  // v0.10.55 : en anglais, fichier au format des tableurs anglais (virgule entre colonnes, point décimal), en-têtes et noms traduits
  const en = getLang() === 'en', SEP = en ? ',' : ';', dec = (x) => (en ? String(x) : String(x).replace('.', ','));
  const T = (x) => (en && typeof x === 'string' && x ? tr(x) : x);
  // v0.10.168 : un texte qui commence par = + - @ n'est pas lu comme une formule par le tableur
  const cell = (v) => { let t = v == null ? '' : typeof v === 'number' ? dec(Math.round(v * 100) / 100) : String(v); if (typeof v === 'string' && /^[=+\-@\t\r]/.test(t)) t = `'${t}`; return (en ? /[,"\n\r]/ : /[;"\n\r]/).test(t) ? `"${t.replace(/"/g, '""')}"` : t; };
  const res = en ? { done: 'done', easy: 'easy', fail: 'missed', skip: 'skipped' } : { done: 'réussi', easy: 'facile', fail: 'raté', skip: 'passé' }, u = U();
  const K = en ? { cardio: 'cardio', set: 'set', weigh: 'weigh-in', meal: 'meal', sport: 'activity', day: 'day', meas: 'measurement', mob: 'mobility', water: 'water', note: 'note' } : { cardio: 'cardio', set: 'série', weigh: 'pesée', meal: 'repas', sport: 'sport', day: 'jour', meas: 'mensuration', mob: 'mobilité', water: 'eau', note: 'note' };
  // v0.10.9 : + repas, bilan calories du jour, sports en plus et mensurations (3 colonnes de plus : kcal, protéines, détail)
  const rows: any[][] = [en ? ['type', 'date', 'workout', 'name', 'muscle', 'set', 'reps', 'load', 'unit', 'result', 'duration (min)', `body weight (${BU()})`, 'kcal', 'protein (g)', 'detail'] : ['type', 'date', 'séance', 'nom', 'muscle', 'série', 'reps', 'charge', 'unité', 'résultat', 'durée (min)', `poids (${BU()})`, 'kcal', 'protéines (g)', 'détail']];
  for (const s of [...S.sessions].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))) {
    if (s.note) rows.push([K.note, s.date, T(s.name), '', '', '', '', '', '', '', '', '', '', '', String(s.note)]);
    if (s.cardio) { rows.push([K.cardio, s.date, T(s.name), '', '', '', '', '', '', '', Math.round((s.duration || 0) / 60), '', s.cardio.kcal ?? '', '', s.cardio.km ? distT(s.cardio.km) : '']); continue; }
    for (const r of s.results || []) {
      if (!r.outcome || r.outcome === 'skip') continue;
      const g = groupOf(r.name) || '', sets = r.log?.length ? r.log.map((l) => ({ reps: l.l != null ? Math.min(l.l, l.r) : l.reps, w: l.w ?? r.w })) : Array.from({ length: r.sets || 0 }, () => ({ reps: repsOf(r), w: r.w }));
      sets.forEach((x, i) => rows.push([K.set, s.date, T(s.name), T(r.name), T(g), i + 1, x.reps, x.w ?? '', x.w != null ? u : '', res[r.outcome] || r.outcome, '', '']));
    }
  }
  for (const w of [...S.weights].sort((a, b) => (a.date < b.date ? -1 : 1))) rows.push([K.weigh, w.date, '', '', '', '', '', '', '', '', '', round1(bwv(w.kg))]);
  const ST = en ? { ok: 'reached', mid: 'almost', no: 'no' } : { ok: 'atteint', mid: 'presque', no: 'non' }, days = [...new Set([...Object.keys(S.meals || {}), ...Object.keys(S.food || {}), ...Object.keys(S.activities || {})])].sort();
  for (const d of days) {
    for (const m of mealsOf(d)) rows.push([K.meal, d, '', T(m.name), '', '', '', '', '', '', '', '', m.kcal, m.p, [T(m.slot), // v0.10.162 : la quantité mangée (300 g de riz), pas le poids d'une portion (200 g)
      m.g ? `${dec(Math.round((m.q ?? 1) * m.g))} ${m.u || 'g'}` : m.q && m.q !== 1 ? `× ${dec(m.q)}` : ''].filter(Boolean).join(' · ')]);
    for (const a of actsOf(d)) rows.push([K.sport, d, '', T(a.name), '', '', '', '', '', '', a.min || '', '', a.kcal, '', '']);
    const st = foodStatus(d);
    if (st || mealsOf(d).length) rows.push([K.day, d, '', en ? 'daily calories' : 'calories du jour', '', '', '', '', '', ST[st] || '', '', '', kcalOf(d), protOf(d), en ? `goal ${kcalGoalOf(d)} kcal` : `objectif ${kcalGoalOf(d)} kcal`]);
  }
  for (const m of [...(S.measures || [])].sort((a, b) => (a.date < b.date ? -1 : 1)))
    for (const [k, l] of MEASURES) if (m[k] != null) rows.push([K.meas, m.date, '', T(l), '', '', '', '', '', '', '', '', '', '', `${dec(lenV(m[k]))} ${LEN()}`]);
  for (const [d, l] of Object.entries<any>(S.mob || {}).sort((a, b) => (a[0] < b[0] ? -1 : 1))) for (const x of Array.isArray(l) ? l : []) rows.push([K.mob, d, '', T(ROUTINES.find((r) => r.id === x.r)?.name || x.r || ''), '', '', '', '', '', '', x.min || '']);
  for (const [d, v] of Object.entries<any>(S.water || {}).sort((a, b) => (a[0] < b[0] ? -1 : 1))) rows.push([K.water, d, '', '', '', '', '', '', '', '', '', '', '', '', DU() === 'mi' ? waterTxt(v) : `${dec(Math.round(v / 10) / 100)} L`]);
  const n = rows[0].length;   // chaque ligne a toutes les colonnes (un tableur aligne mieux)
  return '\ufeff' + rows.map((r) => [...r, ...Array(Math.max(0, n - r.length)).fill('')].map(cell).join(SEP)).join('\r\n') + '\r\n';
}

/* ---------- Calendrier d'activité (style « contributions ») ---------- */
/** v0.10.245 · Les badges de tonnage, dits en livres pour qui compte en livres (mêmes seuils). */
const LB_T: Record<string, [string, string]> = { t10: ['22 000 lb', '22 000 lb soulevées au total'], t100: ['220 000 lb', '220 000 lb soulevées au total'], t500: ['1 100 000 lb', '1 100 000 lb soulevées au total'], big: ['', '11 000 lb soulevées en une séance'] };
export const badgeName = (b) => tr((U() === 'lb' && LB_T[b.id]?.[0]) || b.name);
export const badgeDesc = (b) => tr((U() === 'lb' && LB_T[b.id]?.[1]) || b.desc);
export function activityGrid(weeks = 18) {
  const today = dk(), start = addDays(weekStart(today), -7 * (weeks - 1));
  const byDay = {};
  for (const s of S.sessions) { byDay[s.date] = (byDay[s.date] || 0) + 1; }
  const actOf = (k) => actsOf(k).find(actCounts);   // v0.10.245 : une sortie ou un sport de 20 min se voit aussi
  const cols = [];
  for (let w = 0; w < weeks; w++) {
    const days = [];
    for (let d = 0; d < 7; d++) {
      const k = addDays(start, w * 7 + d);
      const n = byDay[k] || 0, ac = !n && k <= today ? actOf(k) : null;
      const cls = `${k > today ? 'fut' : n ? 'l2' : ac ? 'l1' : ''}${k === today ? ' today' : ''}`;
      const tip = `${fmtDate(k, { weekday: 'long', day: 'numeric', month: 'long' })}${n ? ` · ${tr(n > 1 ? '{n} séances' : '{n} séance', { n })}` : ac ? ` · ${esc(tr(ac.name))}` : ''}`;
      days.push(`<i class="${cls}" title="${tip}"></i>`);
    }
    const first = addDays(start, w * 7);
    const soon = w === 0 && [7, 14].some((d) => addDays(first, d).slice(8) <= '07');   // v0.10.368 : « août » écrivait sur « sept »
    const label = ((w === 0 && !soon) || first.slice(8) <= '07') && w < weeks - 2 ? fmtDate(first, { month: 'short' }).replace('.', '') : '';
    const nb = Array.from({ length: 7 }, (_, d) => addDays(first, d)).reduce((t, k) => t + (byDay[k] || (k <= today && actOf(k) ? 1 : 0)), 0);
    // v0.10.297 : la semaine entière se touche (une case faisait 15 px : on ouvrait la voisine) ; la feuille passe d'une semaine à l'autre
    cols.push(`<div class="ag-col" role="button" tabindex="${w === weeks - 1 ? 0 : -1}" data-action="ag-week" data-d="${first}" aria-label="${tr('Semaine du {d}', { d: fmtDate(first, { day: 'numeric', month: 'long' }) })} · ${tr(pl(nb) ? '{n} séances' : '{n} séance', { n: nb })}"><span class="ag-m">${label}</span>${days.join('')}</div>`);
  }
  // v0.10.244 : les cases se touchent, mais ne font plus 49 arrêts au clavier (l'historique, dessous, mène aux mêmes séances)
  return `<div class="ag" role="group" aria-label="${tr('Séances des {n} dernières semaines', { n: weeks })}">${cols.join('')}</div>`;
}
/** Semaines d'affilée à ton objectif : la série de js/session.ts (joker et pauses compris). */
export const weekStreak = () => streak().n;

/* ---------- Chiffres d'une période ---------- */
export function periodStats(from, to) {
  const ss = S.sessions.filter((s) => s.date >= from && s.date <= to);
  return {
    n: ss.length,
    min: Math.round(ss.reduce((t, s) => t + (s.duration || 0), 0) / 60),
    vol: ss.reduce((t, s) => t + sessionVolume(s), 0),
    sets: ss.reduce((t, s) => t + sessionSets(s), 0),
    rec: ss.reduce((t, s) => t + sessionRecords(s), 0),
  };
}
export const monthStart = (k = dk()) => `${k.slice(0, 7)}-01`;
/** L'année à proposer : en décembre l'année en cours, en janvier celle qui vient de finir (null s'il n'y a rien à montrer). */
export function yearToShare(today = dk()) {
  const m = +today.slice(5, 7), y = +today.slice(0, 4), yr = m === 12 ? y : m === 1 ? y - 1 : null;
  return yr && periodStats(`${yr}-01-01`, `${yr}-12-31`).n ? yr : null;
}

export function monthCard(seg = '') {
  const today = dk(), ms = monthStart(today);
  const prevStart = monthStart(addDays(ms, -1)), prevSame = addDays(prevStart, daysBetween(ms, today));
  const a = periodStats(ms, today), b = periodStats(prevStart, [prevSame, addDays(ms, -1)].sort()[0]);
  const delta = (x, y) => { if (!y) return ''; const p = Math.round(((x - y) / y) * 100); return p === 0 ? '<span class="muted">=</span>' : `<span class="${p > 0 ? 'up' : 'muted'}"><span class="sr-only">${tr(p > 0 ? 'en hausse de' : 'en baisse de')} </span><span aria-hidden="true">${p > 0 ? '▲' : '▼'} </span>${Math.abs(p)}${tr(' %')}</span>`; };
  const name = fromKey(today).toLocaleDateString(LOC(), { month: 'long' });
  const v = fmtTons(a.vol), total = S.sessions.length, allVol = S.sessions.reduce((t, s) => t + sessionVolume(s), 0);
  return `<div class="card">
    <div class="row between recap-head"><h2>${tr('Bilan')}</h2>${seg}</div>
    <p class="small muted recap-sub">${tr('{m}, comparé au même moment en {p}', { m: name[0].toUpperCase() + name.slice(1), p: fromKey(prevStart).toLocaleDateString(LOC(), { month: 'long' }) })}</p>
    <div class="stats">
      <div class="stat"><b>${a.n}</b><span>${tr(pl(a.n) ? 'séances' : 'séance')} ${delta(a.n, b.n)}</span></div>
      <div class="stat"><b>${a.min >= 60 ? `${Math.floor(a.min / 60)}<small>h</small>${getLang() === 'en' ? `${a.min % 60}<small>min</small>` : z2(a.min % 60)}` : `${a.min}<small>min</small>`}</b><span>${tr('d\'entraînement')} ${delta(a.min, b.min)}</span></div>
      ${a.vol || b.vol ? `<div class="stat good${v.length > 8 ? ' long' : ''}"><b>${v.replace(/ (t|kg|lb)$/, '<small>$1</small>')}</b><span>${tr('soulevés')} ${delta(a.vol, b.vol)}</span></div>` : `<div class="stat good"><b>${a.sets}</b><span>${tr(pl(a.sets) ? 'séries' : 'série')} ${delta(a.sets, b.sets)}</span></div>`}
      <div class="stat ${a.rec ? 'good' : ''}"><b>${a.rec}</b><span>${tr(pl(a.rec) ? 'records' : 'record')}</span></div>
    </div>
    ${total ? `<p class="small muted center" style="margin-top:12px">${allVol ? tr(total > 1 ? 'Depuis le début : {n} séances · {v} soulevés' : 'Depuis le début : {n} séance · {v} soulevés', { n: total, v: fmtTons(allVol) }) : tr(total > 1 ? 'Depuis le début : {n} séances' : 'Depuis le début : {n} séance', { n: total })}</p>` : ''}
    ${total ? reviewDoors(yearToShare(today)) : ''}
    ${a.n || (+today.slice(8) <= 7 && periodStats(prevStart, addDays(ms, -1)).n) ? `<button class="plain block with-ic" data-action="month-card" style="margin-top:6px">${ic('share')}${tr('Partager le bilan du mois')}</button>` : ''}
  </div>`;
}

/* ---------- Badges ----------
   Calculés à partir de l'historique (rien à stocker) ; ceux gagnés pendant une séance sont fêtés à la fin. */
export const BADGES = [
  { id: 's1', ic: 'zap', name: 'Premier pas', desc: 'Termine ta première séance', v: () => S.sessions.length, goal: 1 },
  { id: 's10', ic: 'dumbbell', name: 'Habitude prise', desc: '10 séances', v: () => S.sessions.length, goal: 10 },
  { id: 's25', ic: 'dumbbell', name: 'Pilier de la salle', desc: '25 séances', v: () => S.sessions.length, goal: 25 },
  { id: 's50', ic: 'dumbbell', name: 'Machine', desc: '50 séances', v: () => S.sessions.length, goal: 50 },
  { id: 's100', ic: 'trophy', name: 'Centurion', desc: '100 séances', v: () => S.sessions.length, goal: 100 },
  { id: 't10', ic: 'up', name: '10 tonnes', desc: '10 t soulevées au total', v: () => S.sessions.reduce((t, s) => t + sessionVolume(s), 0) / 1000, goal: 10 },
  { id: 't100', ic: 'up', name: '100 tonnes', desc: '100 t soulevées au total', v: () => S.sessions.reduce((t, s) => t + sessionVolume(s), 0) / 1000, goal: 100 },
  { id: 't500', ic: 'up', name: 'Demi-millier', desc: '500 t soulevées au total', v: () => S.sessions.reduce((t, s) => t + sessionVolume(s), 0) / 1000, goal: 500 },
  { id: 'r1', ic: 'trophy', name: 'Premier record', desc: 'Bats un record', v: () => S.sessions.reduce((t, s) => t + sessionRecords(s), 0), goal: 1 },
  { id: 'r25', ic: 'trophy', name: 'Chasse aux records', desc: '25 records battus', v: () => S.sessions.reduce((t, s) => t + sessionRecords(s), 0), goal: 25 },
  { id: 'w4', ic: 'flame', name: 'Un mois carré', desc: '4 semaines d\'affilée à ton objectif', v: () => streak().best, goal: 4 },   // v0.9.58 : un badge gagné le reste
  { id: 'w12', ic: 'flame', name: 'Trimestre de fer', desc: '12 semaines d\'affilée à ton objectif', v: () => streak().best, goal: 12 },
  { id: 'big', ic: 'zap', name: 'Grosse séance', desc: '5 t soulevées en une séance', v: () => Math.max(0, ...S.sessions.map(sessionVolume)) / 1000, goal: 5 },
  { id: 'c1', ic: 'heart', name: 'Premier souffle', desc: 'Termine ta première séance de cardio', v: () => S.sessions.filter((s) => s.cardio).length, goal: 1 },
  { id: 'c10h', ic: 'heart', name: 'Dix heures de cardio', desc: '10 h de séances cardio au total', v: () => S.sessions.reduce((t, s) => t + (s.cardio ? s.duration || 0 : 0), 0) / 3600, goal: 10 },
  { id: 'who', ic: 'activity', name: 'Cœur en forme', desc: '150 min d\'effort soutenu en 7 jours (repère de l\'OMS)', v: () => bestHeartWeek(), goal: WHO_MIN },
  { id: 'ctop', ic: 'flag', name: 'Au sommet', desc: 'Valide le dernier palier d\'un parcours cardio', v: () => (S.sessions.some((s) => s.cardio?.next === 'top' || (s.cardio?.up && s.cardio.stage + 2 >= (s.cardio.n || 99))) ? 1 : 0), goal: 1 },
  { id: 'km42', ic: 'steps', name: 'Marathon', desc: '42 km de cardio au total', v: () => cardioKm('0000-01-01'), goal: 42 },   // v0.10.213
  { id: 'mob10', ic: 'waves', name: 'Souple', desc: '10 routines de mobilité', v: () => Object.values<any>(S.mob || {}).reduce((t, l) => t + (Array.isArray(l) ? l.length : 0), 0), goal: 10 },
  { id: 'goal1', ic: 'target', name: 'Parole tenue', desc: 'Atteins un objectif de charge', v: () => (Array.isArray(S.goals) ? S.goals : []).filter((g) => g?.done).length, goal: 1 },
  { id: 'early', ic: 'sun', name: 'Lève-tôt', desc: 'Une séance finie avant 9 h', v: () => (S.sessions.some((s) => { const h = s.end ? new Date(s.end).getHours() : 12; return h >= 4 && h < 9; }) ? 1 : 0), goal: 1 },
  { id: 'inv3', ic: 'users', name: 'Bouche-à-oreille', desc: '3 personnes inscrites avec ton lien d\'invitation', v: () => +(cloudCache()?.invited || 0), goal: 3 },
  { id: 'duel1', ic: 'swords', name: 'Duelliste', desc: 'Gagne un duel de la semaine', v: () => social().challenges.filter((c) => c.t === 'p' && c.done).length, goal: 1 },
  { id: 'night', ic: 'moon', name: 'Oiseau de nuit', desc: 'Une séance finie après 21 h', v: () => (S.sessions.some((s) => { const h = s.end ? new Date(s.end).getHours() : 12; return h >= 21 || h < 4; }) ? 1 : 0), goal: 1 },
];
/* v0.9.70 : un badge gagné le reste (séance supprimée, objectif changé, ami parti...) : on garde la liste dans settings.badgesWon */
/** Kilomètres de cardio depuis un jour : séances et sorties libres. */
export const cardioKm = (from: string, to = dk()) => S.sessions.reduce((t, s) => t + (s.date >= from && s.date <= to ? +s.cardio?.km || 0 : 0), 0) + Object.entries<any>(S.activities || {}).reduce((t, [d, l]) => t + (d >= from && d <= to && Array.isArray(l) ? l.reduce((u, a) => u + (a?.km > 0 ? +a.km : 0), 0) : 0), 0);
export const badgeDone = (b) => (S.settings.badgesWon || []).includes(b.id) || b.v() >= b.goal;
export function earnedBadges() {
  const ids = BADGES.filter(badgeDone).map((b) => b.id), won = S.settings.badgesWon || [];
  const all = [...new Set([...won, ...ids])];   // v0.10.138 : union (un badge inconnu de cette version, venu d'un autre appareil, n'est plus effacé)
  if (all.length > won.length) S.settings.badgesWon = all;   // enregistré à la prochaine sauvegarde
  return ids;
}
export function badgesCard() {
  // v0.10.155 : chaque valeur calculée une seule fois (la série était recalculée 3 fois par badge : 37 ms avec 3 ans d'historique)
  const won = S.settings.badgesWon || [], val = new Map(BADGES.map((b) => [b.id, b.v()]));
  const isDone = (b) => won.includes(b.id) || val.get(b.id) >= b.goal;
  const done = BADGES.filter(isDone);
  // le prochain à débloquer : celui dont on est le plus proche
  const next = BADGES.filter((b) => !isDone(b)).map((b) => ({ b, p: Math.min(1, val.get(b.id) / b.goal) })).sort((x, y) => y.p - x.p)[0];
  return `<div class="card">
    <div class="row between" style="margin-bottom:12px"><h2>${tr('Badges')}</h2><span class="pill">${done.length} / ${BADGES.length}</span></div>
    <div class="badges">${BADGES.map((b) => `<div class="badge ${isDone(b) ? 'on' : ''}" title="${esc(badgeDesc(b))}"><span class="badge-ic">${ic(b.ic)}</span><span class="badge-name">${esc(badgeName(b))}</span></div>`).join('')}</div>
    ${next ? `<div class="badge-next"><span class="small"><b>${tr('Prochain : {x}', { x: esc(badgeName(next.b)) })}</b> · ${esc(badgeDesc(next.b))}</span><span class="bar"><i style="width:${Math.round(next.p * 100)}%"></i></span></div>` : ''}
  </div>`;
}
