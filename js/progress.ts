import { inSess } from './pace.ts';
import { plusLine, curveBox, weekCoach } from './plusui.ts';
import { calm } from './duo.ts';
import { compareDoor } from './compare.ts';
import { plusOn } from './plus.ts';
import { isStack, stepsTxt } from './steps.ts';
import { weekFacts, weekSpan, upsOf } from './day.ts';
import { versusLine, setsLine } from './live.ts';
import { skillCard } from './skills.ts';
import { exGoalRow, liftGoalsCard } from './lifts.ts';
import { exLoads } from './tools.ts';
import { histMatch } from './histedit.ts';
import { mobWeekTxt } from './mobility.ts';
import { LOC, own, pl, tr, nf } from './i18n.ts';
import { AFTER, SUBS, VIEWS } from './consts.ts';
import { CARDIO, cardioCard, paceTxt, stageTxt, trackOf, withKm } from './cardio.ts';
import { cloudPut, cloudState, cloudUser } from './cloud.ts';
import { sessOf, MUSCLES, bodySvg, catalogOf, muscleColor, timed, $, addDays, avg7, BU, bwN, daysBetween, dec, distT, distV, dk, DU, esc, fmtDate, fmtMin, foodStatus, fromKey, groupOf, kg, LB, LEN, lenK, lenV, muscleBadge, norm, num, progressList, round1, S, save, stagnation, targetAt, U, UI, weekStart, weightStatus, weightTxt, bwv, actsOf, glue, ld, clockT, topW, ALSO, shortGroup } from './core.ts';
import { PHASES, cycleDay, cycleTracks, cycleUsual, cycleWater } from './cycle.ts';
import { demoSvg } from './demo.ts';
import { has3d, musHex, sides3d, slot3d, thumb3d } from './demo3d.ts';
import { mamaIn } from './review.ts';
import { howtoHTML } from './howto.ts';
import { glassSlot } from './home.ts';
import { levelLine } from './level.ts';
import { mamaGainNote, pregInfo, mamaNoGoal, mamaQuiet } from './mama.ts';
import { cueOf } from './plan.ts';
import { pauseCap, pauseOn, perWeekOf, weekLog, actCounts } from './rank.ts';
import { chart, render } from './render.ts';
import { bestE1rm, bestWeight, e1rm, loadTxt, memoOf, recoveryCard, repsOf, sideGap, cutOf } from './session.ts';
import { offExRow } from './offapp.ts';
import { focusLine } from './focusview.ts';
import { activityGrid, fmtTons, monthCard, lowWeek, muscleVolumeCard, sessionRecords, sessionSets, sessionVolume, weekStreak, monthStart, periodStats, yearToShare } from './stats.ts';
import { spendRow } from './spend.ts';
import { bar, buzz, closeSheet, ic, rowLine, showSheet, toast } from './ui.ts';

/* Stedy · progress.ts : Progrès et photos.
   Module ES : il importe ce qu'il utilise des autres fichiers de js/ (point d'entrée : js/app.ts). */

/* ---------- Progrès : quatre onglets pour ne pas tout empiler (v0.10.261 : « Muscles » coupé en deux) ----------
   Activité (calendrier, semaine, mois, historique) · Force (niveau, courbe d'un exercice, records) · Muscles (récupération,
   séries par muscle) · Corps (poids, mensurations, photos). Badges : Profil ; amis et défis : onglet Amis. */
export const PTABS = [['activity', 'Séances'], ['strength', 'Force'], ['body', 'Corps']];
VIEWS.progress = () => {
  const tab = PTABS.some(([k]) => k === UI.pTab) ? UI.pTab : 'activity';
  const seg = `<div class="ptabs" role="tablist" style="--i:${PTABS.findIndex(([k]) => k === tab)}">${PTABS.map(([k, l]) => `<button role="tab" aria-selected="${k === tab}" class="${k === tab ? 'on' : ''}" data-action="ptab" data-t="${k}">${tr(l)}</button>`).join('')}</div>`;
  return seg + `<div class="ptab-body">${tab === 'strength' ? strengthTab() : tab === 'body' ? bodyTab() : activityTab()}</div>`;
};

/** v0.9.55 : le niveau de force vit en haut de Force (js/level.ts) ; Activité garde la régularité. */
/** v0.10.368 · L'exercice dont la charge a le plus monté : sur trois mois, sinon depuis le début. Charges réussies seulement ; ni poids du corps, ni exercice délaissé depuis 45 jours,
    ni quand on est malade, en pause ou enceinte, ni sur une période de grossesse. */
export function bestGain(today = dk()): { n: string, from: number, to: number, p: number, days: number } | null {
  if (calm(today)) return null;
  const by = new Map<string, { n: string, L: { d: string, w: number }[] }>();
  for (const s of S.sessions) for (const r of s.results || []) {
    if (!(r.w > 0) || (r.outcome !== 'done' && r.outcome !== 'easy') || catalogOf(r.name)?.bw || timed(r.name)) continue;
    const k = norm(r.name), e = by.get(k) || { n: r.name, L: [] }; e.L.push({ d: s.date, w: topW(r) }); by.set(k, e);
  }
  const pick = (since: string) => {
    let best: ReturnType<typeof bestGain> = null;
    for (const { n, L: all } of by.values()) {
      const L = all.filter((x) => x.d >= since).sort((a, b) => a.d.localeCompare(b.d)), a = L[0], late = L.filter((x) => x.d >= addDays(today, -45));
      if (!a || L.length < 3 || !late.length) continue;
      const top = late.reduce((x, y) => (y.w > x.w ? y : x)), days = daysBetween(a.d, top.d), p = Math.round(((top.w - a.w) / a.w) * 100);
      if (days >= 14 && p > 0 && p < 400 && (!best || p > best.p) && !mamaIn(a.d, today)) best = { n, from: a.w, to: top.w, p, days };
    }
    return best;
  };
  return pick(addDays(today, -91)) || pick('');
}
/** v0.10.371 · Force : un exercice en grand, avec sa force et sa courbe. La plus belle progression d'abord ; « Autre exercice » en change. */
function liftCard(names: string[], prog: any[]) {
  const n = UI.statEx, g = bestGain(), top = g && norm(g.n) === norm(n) ? g : null, p = top ? null : prog.find((x) => norm(x.name) === norm(n) && x.to > x.from && !x.r1);
  const m = top ? Math.round(top.days / 30.4) : 0, sub = top ? tr('de {a} à {b} en {t}', { a: ld(top.from), b: `${ld(top.to)} ${U()}`, t: m >= 2 ? tr('{n} mois', { n: m }) : tr('{n} semaines', { n: Math.round(top.days / 7) }) }) : p ? tr('de {a} à {b} depuis le début', { a: ld(p.from), b: `${ld(p.to)} ${U()}` }) : '';
  const pct = top ? top.p : p && !calm() ? Math.round(((p.to - p.from) / p.from) * 100) : 0, few = S.sessions.filter((s) => s.results.some((r) => r.name === n && r.w > 0 && r.outcome !== 'skip')).length < 2;
  return `<div class="card am-post pg-gain"><button class="am-open vis" style="--c:${musHex(n)}" data-action="ex-sheet" data-name="${esc(n)}">${top ? `<span class="pg-t">${tr('Ta plus belle progression')}</span>` : ''}
    ${has3d(n) ? `<span class="am-art" aria-hidden="true">${thumb3d(n, 'xl')}</span>` : ''}<span class="pg-b"><span class="grow"><b>${esc(tr(n))}</b>${sub ? `<small>${sub}</small>` : ''}</span>${pct > 0 ? `<strong>+${pct}${tr(' %')}</strong>` : ''}</span></button>
    <div class="pg-c">${strengthTiles(n)}
      ${few ? `<p class="small muted center" style="margin:14px 0 2px">${tr('La courbe commence à ta 2e séance avec cet exercice.')}</p>` : `${curveBox('<canvas class="chart" id="ch-ex"></canvas>', freeCut(statPts()).cut)}
      <div class="legend">${timed(n) ? '' : `<span><i style="background:var(--brand)"></i>${tr('force max estimée')}</span>`}<span><i class="dash"></i>${tr('charge utilisée')}</span></div>${curveLine(statPts())}`}
      <div class="pg-f"><button class="plain with-ic" data-action="ex-sheet" data-name="${esc(n)}" aria-label="${tr('Records par reps et historique')}">${tr('Historique')}${ic('chevR')}</button>${names.length > 1 ? `<button class="plain" data-action="stat-list">${tr('Autre exercice')}</button>` : ''}</div></div></div>`;
}
/** Les exercices qui ont une charge : ceux dont on peut tracer la courbe. */
const liftNames = () => [...new Set<any>(S.sessions.flatMap((s) => s.results.filter((r) => r.w > 0 && r.outcome !== 'skip').map((r) => r.name)))].filter((n) => !catalogOf(n)?.bw);   // v0.10.266 : ni les tractions lestées (la formule ne voyait que le lest : « 9 kg de force max »). v0.10.114 : pas les tractions assistées (charge négative : pas de force estimée)
export function openStatList() {
  $('#sheet-title').textContent = tr('Autre exercice');
  $('#sheet-body').innerHTML = liftNames().map((n) => `<button class="list-item as-row" data-action="stat-pick" data-name="${esc(n)}"${n === UI.statEx ? ' aria-current="true"' : ''}>${muscleBadge(groupOf(n), 28)}<span class="grow my-ex-n">${esc(tr(n))}</span>${n === UI.statEx ? ic('check') : ''}</button>`).join('');
  showSheet();
}
export function activityTab() {
  const ws = weekStreak();
  // nouvel utilisateur : un mot d'accueil plutôt qu'un mur de zéros (les badges montrent déjà ce qui l'attend)
  if (!S.sessions.length) return `<div class="card empty-hero">${glassSlot('empty', 'empty-obj')}<h2>${tr('Ton activité s\'affichera ici')}</h2>
    <p class="small muted">${tr('Régularité, bilan de la semaine et du mois, historique : tout se remplit dès ta première séance.')}</p>
    <button class="primary block with-ic" data-action="goto" data-tab="home">${ic('play')}${tr('Voir ma séance du jour')}</button>
    <button class="plain block" data-action="he-past">${tr('Ajouter une séance passée')}</button></div>${cardioCard()}`;
  // le calendrier d'abord : c'est la vue la plus parlante (régularité d'un coup d'œil). v0.10.341 : le mois en trois chiffres et les trois dernières séances ; bilans et historique ont leur page
  const paused = pauseOn();
  return `<div class="card pg-month">${monthStrip()}
    <div class="row between" style="margin-bottom:12px"><h2>${tr('Régularité')}</h2>${ws ? `<span class="pill green with-ic">${ic('flame')}${tr('{n} sem. d\'affilée', { n: ws })}</span>` : ''}</div>
    ${activityGrid()}
    <div class="ag-legend small muted"><span><i class="l2"></i>${tr('séance')}</span><span><i class="l1"></i>${tr('autre activité')}</span></div>
    ${paused ? `<div class="ag-pause small muted"><span class="grow">${tr('Série en pause jusqu\'à ta prochaine séance, au plus tard le {d}.', { d: fmtDate(pauseCap(), { day: 'numeric', month: 'long' }) })}</span><button class="plain" data-action="rank-pause">${tr('Reprendre')}</button></div>` : ''}
  </div>
  <div class="section-label tr-h"><span>${tr('Dernières séances')}</span><button class="plain mini with-ic" data-action="sub-open" data-s="history">${tr('Tout voir')}${ic('chevR')}</button></div>
  <div class="card hist-card last">${histAll().slice(0, 3).map(histRow).join('')}</div>
  ${cardioCard()}
  ${skillCard()}
  <div class="tr-two"><button class="tinted with-ic" data-action="he-past">${ic('plus')}${tr('Séance passée')}</button>${yearToShare() ? `<button class="tinted" data-action="by-open" data-y="${yearToShare()}">${tr('Bilan de {y}', { y: String(yearToShare()) })}</button>` : ''}</div>`;
}
/** v0.10.341 · Le mois en trois chiffres ; toucher ouvre les bilans (semaine, mois, année). */
export function monthStrip() {
  const today = dk(), a = periodStats(monthStart(today), today), m = fromKey(today).toLocaleDateString(LOC(), { month: 'long' }), v = a.vol ? fmtTons(a.vol) : '';
  const t = (b: string, l: string) => `<span><b>${b}</b><small>${l}</small></span>`;
  return `<button class="strip" data-action="sub-open" data-s="recap"><span class="strip-h"><b>${m[0].toUpperCase() + m.slice(1)}</b><span class="small muted">${tr('Bilans')}${ic('chevR')}</span></span>
    <span class="strip-n">${t(String(a.n), tr(pl(a.n) ? 'séances' : 'séance'))}${t(a.min ? fmtMin(a.min * 60) : '0 min', tr('d\'entraînement'))}${v ? t(v, tr('soulevés')) : t(String(a.sets), tr(pl(a.sets) ? 'séries' : 'série'))}</span></button>`;
}

/** Page « Historique » : la recherche et toutes les séances. */
export function historyCard() {
  return `${S.sessions.length >= 10 || UI.histQ ? `<label class="tr-find">${ic('search')}<input id="hist-q" type="search" enterkeyhint="search" autocomplete="off" aria-label="${tr('Rechercher dans l\'historique')}" placeholder="${tr('Séance, exercice, mois')}" value="${esc(UI.histQ || '')}"></label>` : ''}
  <div class="card hist-card"><div id="hist-list">${historyListHTML()}</div></div>
  <button class="tinted block with-ic hist-add" data-action="he-past">${ic('plus')}${tr('Séance passée')}</button>`;
}
/** Changement d'année dans une liste datée : un intertitre discret (rien tant qu'on reste dans l'année en cours). */
export const yearMark = (d: string, prev?: string) => (d.slice(0, 4) !== (prev || dk()).slice(0, 4) ? `<p class="hist-year">${d.slice(0, 4)}</p>` : '');
/** Une séance ou une activité, sur une ligne (Historique, semaine de « Régularité »). */
function histRow(s) {
  if (s.act) return `<button class="hist-row" data-action="act-see" data-day="${s.date}" data-id="${esc(s.id)}">
    <span class="hist-day"><b>${fromKey(s.date).getDate()}</b><small>${fmtDate(s.date, { month: 'short' }).replace('.', '')}</small></span>
    <span class="grow"><b>${esc(tr(s.name))}</b><br><span class="small muted">${fmtDate(s.date, { weekday: 'long' })} · ${fmtMin(s.min * 60)}${s.km > 0 ? ` · ${distT(s.km)}` : ''} · ${s.kcal} kcal</span></span>${ic('chevR', 'chev')}</button>`;
  const rec = sessionRecords(s), vol = sessionVolume(s);
  return `<button class="hist-row" data-action="session-open" data-id="${esc(s.id)}">
    <span class="hist-day"><b>${fromKey(s.date).getDate()}</b><small>${fmtDate(s.date, { month: 'short' }).replace('.', '')}</small></span>
    <span class="grow"><b>${esc(tr(s.name))}</b><br><span class="small muted">${fmtDate(s.date, { weekday: 'long' })} · ${glue(`${fmtMin(s.duration)}${vol ? ` · ${fmtTons(vol)}` : ''}${s.cardio ? ` · ${s.cardio.km ? `${distT(s.cardio.km)} · ` : ''}${s.cardio.kcal} kcal` : ''}`)}</span></span>
    ${rec ? `<span class="pill gold with-ic">${ic('trophy')}${rec}</span>` : ''}${s.cardio?.up ? `<span class="pill green with-ic">${ic('up')}${tr('palier')}</span>` : ''}${ic('chevR', 'chev')}</button>`;
}
const histActs = () => Object.keys(S.activities || {}).flatMap((d) => actsOf(d).filter(actCounts).map((a) => ({ ...a, date: d, act: true })));
/** Séances et activités qui comptent, de la plus récente à la plus ancienne. */
const histAll = (): any[] => [...[...S.sessions].reverse(), ...histActs()].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
/** v0.10.297 · Une semaine de « Régularité » : ce qui a été fait, et la semaine d'avant ou d'après d'un geste. */
export function weekHTML(ws: string) {
  const we = addDays(ws, 6), now = weekStart(dk()), all: any[] = [...S.sessions, ...histActs()].filter((s) => s.date >= ws && s.date <= we).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  const min = Math.round(all.reduce((t, s) => t + (s.act ? s.min || 0 : (s.duration || 0) / 60), 0)), vol = all.reduce((t, s) => t + (s.act ? 0 : sessionVolume(s)), 0), first = [...S.sessions.map((s) => s.date), ...histActs().map((a) => a.date)].sort()[0] || dk();
  const nav = (d, k, off) => `<button class="tinted with-ic" data-action="ag-week" data-d="${addDays(ws, d)}" ${off ? 'disabled' : ''}>${d < 0 ? ic('chevL') : ''}${tr(k)}${d > 0 ? ic('chevR') : ''}</button>`;
  return `<p class="small muted center" style="margin:2px 0 10px">${all.length ? [tr(pl(all.length) ? '{n} séances' : '{n} séance', { n: all.length }), min ? fmtMin(min * 60) : '', vol ? fmtTons(vol) : ''].filter(Boolean).join(' · ') : tr(ws === now ? 'Rien pour l\'instant.' : 'Pas de séance cette semaine-là.')}</p>
    <div class="ag-list">${all.map(histRow).join('')}</div>
    <div class="grid2 ag-nav">${nav(-7, 'Avant', we < first || ws <= weekStart(first))}${nav(7, 'Après', ws >= now)}</div>`;
}
export function weekSheet(ws: string) {
  $('#sheet-title').textContent = ws === weekStart(dk()) ? tr('Cette semaine') : tr('Semaine du {d}', { d: fmtDate(ws, { day: 'numeric', month: 'long' }) });
  $('#sheet-body').innerHTML = weekHTML(ws);
  showSheet();
}
/** v0.10.208 · la liste seule : la recherche la redessine sans toucher au champ. */
export function historyListHTML() {
  // v0.10.245 : les activités qui comptent comme séance (sortie, foot, natation…) ont leur ligne
  const q = UI.histQ || '', all = histAll().filter((s) => histMatch(s, q)), shown = all.slice(0, UI.histN || 12);
  return `${shown.length ? shown.map((s, i) => { return yearMark(s.date, shown[i - 1]?.date) + histRow(s);
    }).join('') : `<p class="empty">${tr(q ? 'Aucune séance trouvée.' : 'Aucune séance pour l\'instant.')}</p>`}
    ${all.length > shown.length ? `<button class="plain block" data-action="hist-more">${tr('Voir plus ({n})', { n: all.length - shown.length })}</button>` : ''}${shown.length > 12 ? `<button class="plain block" data-action="hist-less">${tr('Voir moins')}</button>` : ''}`;
}

export function strengthTab() {
  const prog = progressList();
  const names = liftNames(), g = names.includes(UI.statEx) ? null : bestGain();
  if (!names.includes(UI.statEx)) UI.statEx = names.find((n) => g && norm(n) === norm(g.n)) || names[0] || '';
  // v0.10.371 : l'exercice en grand et sa courbe, puis UNE liste (progrès, records, à surveiller) ; avant, les mêmes exercices étaient à trois endroits
  return `${names.length ? liftCard(names, prog) : S.sessions.length ? '' : firstCard('Tes charges s\'afficheront ici', 'La courbe de chaque exercice et tes records : tout se remplit dès ta première séance.')}
  ${liftGoalsCard()}
  ${myExCard(prog)}
  <div class="card tr-set">${levelLine()}${rowLine('mx-open', 'scale', 'Calculer mon max', tr('d\'après une série'))}${rowLine('train-go', 'dumbbell', 'Tous les exercices', tr('démonstrations et conseils'), ' data-v="2"')}</div>`;
}
/** v0.10.261 · « Mes exercices » : une liste, deux lectures (ce que j'ai gagné, mes records). Au poids du corps : le plus de répétitions ou de secondes. */
/** Exercices du programme qui n'avancent plus. */
const stuckList = () => [...new Set<any>(S.templates.filter((t) => t.rotation).flatMap((t) => t.exercises.map((x) => x.name)))].filter((n) => !cutOf() && stagnation(n));
export function myExCard(prog = progressList(), stuck = stuckList()) {
  const recs = [...new Set<any>(S.sessions.flatMap((s) => s.results.filter((r) => r.outcome !== 'skip').map((r) => r.name)))].map((n) => { const w = bestWeight(n); return { name: n, w, reps: w > 0 ? 0 : bestReps(n) }; })
    .filter((r) => r.w > 0 || r.reps > 0).sort((a, b) => (b.w || 0) - (a.w || 0) || b.reps - a.reps);
  if (!recs.length) return '';
  const watch = UI.myEx === 'watch' && stuck.length > 0, best = !prog.length || (UI.myEx && UI.myEx !== 'watch' ? UI.myEx === 'best' : !prog.some((p) => p.to > p.from || p.r1 > p.r0)), list = best ? recs : prog, shown = UI.allEx ? list : list.slice(0, 4);
  const once = (n) => S.sessions.filter((s) => s.results.some((r) => norm(r.name) === norm(n) && r.w > 0 && r.outcome && r.outcome !== 'skip')).length === 1;   // « 35 → 35 kg » après une seule séance
  const row = (n, end) => `<button class="list-item as-row" data-action="ex-sheet" data-name="${esc(n)}">${muscleBadge(groupOf(n), 28)}<span class="grow my-ex-n">${esc(tr(n))}</span>${end}${ic('chevR', 'chev')}</button>`;
  const on = watch ? 'watch' : best ? 'best' : 'prog', views = [...(prog.length ? [['prog', 'Progrès']] : []), ['best', 'Records'], ...(stuck.length ? [['watch', 'À surveiller']] : [])];
  const line1 = (n) => { const w = [...S.sessions].reverse().flatMap((s) => s.results).find((r) => norm(r.name) === norm(n) && r.w > 0 && r.outcome && r.outcome !== 'skip'); return w ? tr('{w} depuis 4 séances', { w: loadTxt(topW(w), !!catalogOf(n)?.bw) }) : tr('sans progrès depuis 4 séances'); };
  return `<div class="card">
    <h2>${tr('Mes exercices')}</h2>${views.length > 1 ? `<div class="seg mini portion-mode my-ex" role="group" aria-label="${tr('Mes exercices')}">${views.map(([k, l]) => `<button class="${k === on ? 'on' : ''}" data-action="my-ex" data-k="${k}" aria-pressed="${k === on}">${tr(l)}${k === 'watch' ? `<i>${stuck.length}</i>` : ''}</button>`).join('')}</div>` : ''}
    ${watch ? `${(UI.allStuck || stuck.length < 5 ? stuck : stuck.slice(0, 3)).map((n) => `<button class="list-item as-row" data-action="ex-sheet" data-name="${esc(n)}">${muscleBadge(groupOf(n), 28)}<span class="grow my-ex-n">${esc(tr(n))}<small class="small muted">${line1(n)}</small></span>${ic('chevR', 'chev')}</button>`).join('')}
    ${stuck.length > 4 ? `<button class="plain block" data-action="more" data-k="allStuck" aria-expanded="${!!UI.allStuck}">${UI.allStuck ? tr('Voir moins') : tr('Voir les {n} exercices', { n: stuck.length })}</button>` : ''}
    <p class="small muted watch-p">${tr(plusOn() ? 'À ta prochaine séance, l\'app te proposera d\'alléger ou de changer d\'exercice. Vérifie aussi ton sommeil et tes calories.' : 'Vérifie déjà ton sommeil et tes calories. Tu peux aussi remplacer l\'exercice pendant ta séance.')}${plusLine('unblock', tr('Voir quoi changer'))}</p>`
      : best ? shown.map((r) => row(r.name, `<b class="my-ex-v">${r.w > 0 ? loadTxt(r.w, !!catalogOf(r.name)?.bw) : timed(r.name) ? `${r.reps} s` : tr(pl(r.reps) ? '{n} répétitions' : '{n} répétition', { n: r.reps })}</b>`)).join('')
      : shown.map((p) => row(p.name, p.r1 ? `<span class="my-ex-v"><b>${p.r0} → ${p.r1} ${timed(p.name) ? 's' : tr('reps')}</b><small>${catalogOf(p.name)?.bw ? '+' : ''}${ld(p.to)} ${U()}</small></span>` : `<span class="my-ex-v"><b>${p.to === p.from ? '' : `${catalogOf(p.name)?.bw ? '+' : ''}${ld(p.from)} → `}${catalogOf(p.name)?.bw ? '+' : ''}${ld(p.to)} ${U()}</b>${p.to > p.from && !catalogOf(p.name)?.bw ? `<small>+${Math.round(((p.to - p.from) / p.from) * 100)}${tr(' %')}</small>` : once(p.name) ? `<small>${tr('1re fois')}</small>` : ''}</span>`)).join('')}
    ${!watch && list.length > 4 ? `<button class="plain block" data-action="more" data-k="allEx" aria-expanded="${!!UI.allEx}">${UI.allEx ? tr('Voir moins') : tr('Voir les {n} exercices', { n: list.length })}</button>` : ''}</div>`;
}
const focusRow = () => (S.templates.some((t) => t.rotation && !t.cardio) ? focusLine() : '');
/** v0.10.371 · Corps › Muscles : ce qui est reposé, « Mes priorités » à une touche (demande du propriétaire), et la porte vers les séries. */
const musclesCard = () => recoveryCard(`<div class="tr-set mus-set">${focusRow()}${rowLine('sub-open', 'dumbbell', 'Séries par muscle', lowWeek() || tr('ces 7 jours, et le nombre conseillé'), ' data-s="muscles"')}</div>`);
/** Page « Séries par muscle ». */
export const musclesPage = () => (!S.sessions.length ? firstCard('Tes muscles s\'afficheront ici', 'Ce qui est reposé, et combien de séries chaque muscle a reçues : tout se remplit dès ta première séance.') : `${muscleVolumeCard()}
  <div class="card tr-set">${rowLine('mob-list', 'waves', 'Mobilité et étirements', Object.keys(S.mob || {}).length ? mobWeekTxt() : tr('routines de 4 à 9 min'))}${rowLine('learn', 'bulb', 'Combien de séries par semaine ?', '', ' data-id="volume"')}</div>`);
/** Avant la première séance : une carte d'accueil plutôt que dix lignes à zéro. */
const firstCard = (t: string, d: string) => `<div class="card empty-hero">${glassSlot('empty', 'empty-obj')}<h2>${tr(t)}</h2><p class="small muted">${tr(d)}</p>
    <button class="primary block with-ic" data-action="goto" data-tab="home">${ic('play')}${tr('Voir ma séance du jour')}</button></div>`;

export function bodyTab() {
  // résumé du poids (venu de l'accueil) : où j'en suis, l'objectif, et si je suis dans les temps
  const W = weightStatus();
  const gained = W.now != null && W.start ? W.now - W.start.kg : 0, toGo = W.final && W.start ? W.final.kg - W.start.kg : 0;
  const noKg = W.now == null;
  const free = mamaNoGoal();   // v0.10.246 : enceinte ou tout juste maman, rien à viser
  // v0.10.341 : la même lecture que sur l'accueil (où j'en suis à gauche, l'objectif à droite), la courbe, se peser ; le reste est une ligne chacun, avec sa page
  const delta = `${round1(gained) > 0 ? '+' : ''}${bwN(gained)} ${BU()}`, M = [...(S.measures || [])].map((m) => m.date).sort().at(-1), day = (d) => fmtDate(d, { day: 'numeric', month: 'long' });
  // v0.10.371 : les muscles d'abord (demande du propriétaire) : la récupération sert avant chaque séance, le poids bouge lentement
  return `${S.sessions.length ? musclesCard() : ''}<div class="card w-card">
    <div class="wc-top"><span>${noKg ? `<b class="wc-none">${tr('Pas encore de pesée')}</b>` : `<span class="metric">${bwN(W.now)}<small>${BU()}</small></span>`}<span class="sub">${tr(S.weights.length > 1 && avg7(dk()) != null ? 'Poids · moyenne 7 jours' : 'Poids')}</span></span>
      ${free ? '' : `<span class="wc-aim">${noKg ? '' : `<b style="color:${{ good: 'var(--green-ink)', warn: 'var(--orange-ink)' }[weightTxt(W).tone] || 'inherit'}">${weightTxt(W).text || (toGo ? '' : tr('{a} depuis le départ', { a: delta }))}</b>`}${W.final ? `<span class="sub">${tr('Objectif')} ${bwN(W.final.kg)} ${BU()}</span>` : ''}</span>`}</div>
    ${free ? (pregInfo() ? '' : `<p class="small muted" style="margin-top:8px">${tr('Rien à viser pour l\'instant : la récupération d\'abord.')}</p>`) : noKg || !toGo ? '' : `${bar(gained, toGo)}<p class="small muted wc-d">${tr('{a} sur {b}', { a: delta, b: `${toGo > 0 ? '+' : ''}${bwN(toGo)}` })}</p>`}
    ${noKg ? `<p class="small muted wc-why">${tr('La courbe commence à ta première pesée. Le matin, à jeun, c\'est le plus fiable.')}</p>` : `<canvas class="chart" id="ch-weight" style="margin-top:10px"></canvas>
    <div class="legend"><span><i style="background:var(--blue)"></i>${tr('ton poids (moy. 7 j)')}</span>${free ? '' : `<span><i class="dash"></i>${tr('objectif')}</span>`}</div>`}
    <button class="tinted block with-ic" style="margin-top:12px" data-action="weigh">${ic('scale')}${tr(W.today ? 'Corriger la pesée du jour' : 'Me peser')}</button>
    ${mamaGainNote()}
    ${cycleWater() ? `<p class="note info cy-water">${ic('drop')}<span>${tr('Jours de rétention d\'eau (avant et au début des règles) : le poids peut monter sans que ce soit du gras.')}</span></p>` : ''}
  </div>
  <div class="card tr-set">${S.sessions.length ? '' : focusRow()}${S.weights.length > 1 ? rowLine('sub-open', 'history', 'Mes pesées', tr('{n} pesées', { n: nf(S.weights.length) }), ' data-s="weighs"') : ''}${rowLine('sub-open', 'ruler', 'Mensurations', M ? tr('dernières le {d}', { d: day(M) }) : tr('bras, poitrine, taille, cuisse'), ' data-s="measures"')}${rowLine('sub-open', 'camera', 'Photos', PHOTOS.length ? tr(pl(PHOTOS.length) ? '{n} photos' : '{n} photo', { n: PHOTOS.length }) : tr('avant / après'), ' data-s="photos"')}${spendRow('tr')}
  ${cycleTracks() ? rowLine('cycle-open', 'drop', 'Mon cycle', (() => { const U = cycleUsual(), C = cycleDay(); return C && !C.hormonal ? `${tr(PHASES[C.phase].name)} · ${tr('jour {n}', { n: C.day })} · ${tr('cycle de {n} j', { n: U.len })}${U.n ? '' : ` (${tr('réglage')})`}` : tr('{n} règles notées', { n: U.known }); })()) : ''}</div>`;
}
Object.assign(SUBS, { muscles: ['progress', 'Mes séries', musclesPage], history: ['progress', 'Historique', historyCard], recap: ['progress', 'Bilans', () => `<div class="sub-page">${recapCard()}</div>`], weighs: ['progress', 'Mes pesées', () => weighListHTML() || `<p class="empty">${tr('Pas encore de pesée')}</p>`], measures: ['progress', 'Mensurations', () => `<div class="sub-page">${measuresCard()}</div>`], photos: ['progress', 'Photos', () => `<div class="sub-page">${photosCard()}</div>`] });

/** v0.9.91 · « Mes pesées » : carte à part, même présentation que l'Historique des séances ; toucher une ligne pour corriger ou supprimer. */
export function weighListHTML() {
  const L = [...S.weights].sort((a, b) => b.date.localeCompare(a.date));
  if (!L.length) return '';
  const shown = L.slice(0, UI.weighAll ? L.length : 12);   // v0.10.168 : « Voir tout » montre tout (avant : 60)
  return `<div class="card weigh-card">
    <p class="small muted" style="margin:2px 0 6px">${tr('Touche une pesée pour la corriger.')}</p>
    ${shown.map((w) => { const prev = L[L.indexOf(w) + 1], dd = prev ? round1(bwv(w.kg) - bwv(prev.kg)) : null;   // v0.10.234 : écart des deux poids affichés (−3 lb, pas −3,1)
      return `${yearMark(w.date, L[L.indexOf(w) - 1]?.date)}<button class="hist-row" data-action="weigh-edit" data-d="${w.date}">
        <span class="hist-day"><b>${fromKey(w.date).getDate()}</b><small>${fmtDate(w.date, { month: 'short' }).replace('.', '')}</small></span>
        <span class="grow"><b>${bwN(w.kg)} ${BU()}</b><br><span class="small muted">${fmtDate(w.date, { weekday: 'long' })}${dd ? ` · ${dd > 0 ? '+' : '−'}${kg(Math.abs(dd))} ${BU()}` : dd === 0 ? ` · ${tr('stable')}` : ''}</span></span>${ic('chevR', 'chev')}</button>`; }).join('')}
    ${L.length > 12 ? `<button class="plain block" data-action="more" data-k="weighAll" aria-expanded="${!!UI.weighAll}">${UI.weighAll ? tr('Voir moins') : tr('Voir tout ({n})', { n: L.length })}</button>` : ''}
  </div>`;
}

/* ---------- Mensurations ----------
   Une fois par mois : bras, poitrine, taille, cuisse. En prise de masse, c'est ce qui dit si le poids
   gagné va dans les muscles (bras, poitrine, cuisses qui montent) ou dans le ventre (taille qui monte vite). */
/** v0.10.149 · une vraie photo : identifiant simple et données base64 (rien d'autre ne peut entrer dans src="…" ; le type peut venir du stockage en ligne) */
export const isPhoto = (p) => p && typeof p.id === 'string' && /^[\w-]{1,64}$/.test(p.id) && typeof p.data === 'string' && /^data:[\w/+.-]+;base64,[A-Za-z0-9+/=\s]+$/.test(p.data);
export const MEASURES = [['arm', 'Bras', 'contracté, au plus gros'], ['chest', 'Poitrine', 'sous les aisselles, poumons vides'], ['waist', 'Taille', 'au nombril, ventre relâché'], ['thigh', 'Cuisse', 'au plus gros, debout'],
  // v0.10.39 · hanches et mollet, facultatifs comme les autres
  ['hips', 'Hanches', 'au plus large des fesses, pieds joints'], ['calf', 'Mollet', 'au plus gros, debout']];
/** Mesures dont la hausse n'est pas forcément du muscle : pas de vert quand elles montent. */
const NEUTRAL_UP = new Set(['waist', 'hips']);
export const cm = (v) => dec(round1(v));   // v0.10.39 : 34.5 en anglais, 34,5 en français
export function measuresCard() {
  const M = [...(S.measures || [])].sort((a, b) => a.date.localeCompare(b.date));
  const last = M[M.length - 1], first = M[0];
  const due = !last || daysBetween(last.date, dk()) >= 28;
  const sel = MEASURES.some(([k]) => k === UI.mKey) ? UI.mKey : 'arm';
  const d = (k) => (last && first && last !== first && last[k] != null && first[k] != null ? round1(last[k] - first[k]) : null);
  // lecture simple pour la prise de masse
  let read: any = '';
  if (M.length >= 2 && d('waist') != null && (d('arm') != null || d('chest') != null)) {
    const muscle = Math.max(d('arm') ?? -9, d('chest') ?? -9, d('thigh') ?? -9), waist = d('waist');
    read = waist <= 0.5 && muscle > 0 ? ['good', tr('Les mensurations montent sans que la taille bouge : tu prends surtout du muscle.')]
      : waist > 2 && waist > muscle * 1.5 ? ['warn', tr('La taille monte plus vite que le reste : tu prends un peu de gras. Baisse légèrement les calories.')]
      : muscle > 0 ? ['info', tr(S.settings.goal === 'fat' ? 'Les mensurations montent : si la taille suit, revois les calories.' : 'Ça monte partout, à un rythme normal pour une prise de muscle.')] : waist < -0.5 && muscle >= -0.3 ? ['good', tr('La taille descend et les bras tiennent : tu perds du gras, pas du muscle.')] : '';
  }
  return `<div class="card">
    <div class="row between" style="margin-bottom:${M.length ? 12 : 6}px"><h2>${tr('Mensurations')}</h2><button class="tinted with-ic" data-action="measure-add">${ic('ruler')}${tr(last ? 'Mesurer' : 'Commencer')}</button></div>
    ${!M.length ? `<p class="small muted">${tr('Un mètre ruban, une fois par mois, le matin : bras, poitrine, taille, cuisse. C\'est le meilleur moyen de savoir si tu prends du muscle ou du gras.')}</p>` : `
    ${'' /* v0.10.234 : une mesure oubliée ce mois-ci garde sa dernière valeur */}<div class="stats measures">${MEASURES.map(([k, l]) => { const S1 = M.filter((m) => m[k] != null), v = S1.at(-1)?.[k], dd = S1.length > 1 ? round1(v - S1[0][k]) : null; return `<button class="stat ${k === sel ? 'sel' : ''} ${dd > 0 && !NEUTRAL_UP.has(k) ? 'good' : ''}" data-action="measure-key" data-k="${k}"><b>${v != null ? cm(lenV(v)) : '–'}<small>${LEN()}</small></b><span>${tr(l)}${dd != null && dd !== 0 ? ` <span class="${(NEUTRAL_UP.has(k) ? dd < 0 : dd > 0) ? 'up' : 'muted'}">${dd > 0 ? '+' : ''}${cm(lenV(dd))}</span>` : ''}</span></button>`; }).join('')}</div>
    ${M.length >= 2 ? `<canvas class="chart small-chart" id="ch-measure" style="margin-top:12px"></canvas>` : ''}
    ${read ? `<div class="hint with-ic ${read[0]}" style="margin-top:12px">${ic(read[0] === 'warn' ? 'info' : 'up', read[0] === 'warn' ? 'warn' : 'ok')}<span>${read[1]}</span></div>` : ''}
    <p class="small muted" style="margin-top:10px">${due ? (last ? tr('Dernière mesure le {d} : c\'est le moment de remesurer.', { d: fmtDate(last.date, { day: 'numeric', month: 'long' }) }) : '') : tr('Prochaine mesure vers le {d}.', { d: fmtDate(addDays(last.date, 30), { day: 'numeric', month: 'long' }) })}</p>`}
  </div>`;
}
export function openMeasures() {
  const M = [...(S.measures || [])].sort((a, b) => a.date.localeCompare(b.date));
  UI.mDay = dk();   // v0.10.183 : le jour de la feuille : enregistrer ou supprimer après minuit vise la mesure affichée
  const today = M.find((m) => m.date === UI.mDay), was = (k) => [...M].reverse().find((m) => m[k] != null)?.[k];   // v0.10.283 : champs vides, l'ancienne valeur en gris (une taille non mesurée était enregistrée, et « la taille n'a pas bougé »)
  $('#sheet-title').textContent = tr('Mensurations');
  $('#sheet-body').innerHTML = `<p class="small muted center" style="margin:2px 0 12px">${tr(LEN() === 'in' ? 'En pouces. Laisse vide ce que tu ne mesures pas.' : 'En centimètres. Laisse vide ce que tu ne mesures pas.')}${M.length ? ` ${tr('En gris, tes dernières mesures.')}` : ''}</p>
    ${MEASURES.map(([k, l, how]) => `<label class="field measure-field"><span><b>${tr(l)}</b><small>${tr(how)}</small></span>
      <input type="number" inputmode="decimal" step="${LEN() === 'in' ? 0.25 : 0.5}" min="${LEN() === 'in' ? 4 : 10}" max="${LEN() === 'in' ? 100 : 250}" data-m="${k}" value="${esc((today ? lenV(today[k]) : null) ?? '')}" placeholder="${was(k) != null ? cm(lenV(was(k))) : ''}"></label>`).join('')}
    <button class="primary block" data-action="measure-save" style="margin-top:14px">${tr('Enregistrer')}</button>
    ${today ? `<button class="plain block danger-text" data-action="measure-del">${tr('Supprimer la mesure du jour')}</button>` : ''}`;
  showSheet();
}
export function saveMeasures() {
  const mDay = UI.mDay || dk(), m = { date: mDay }, M = [...(S.measures || [])].sort((a, b) => b.date.localeCompare(a.date)), now = M.find((x) => x.date === mDay);
  const was = (k) => now?.[k] ?? M.find((x) => x[k] != null)?.[k];   // v0.10.283 : la dernière valeur de CETTE mesure (la fois d'avant a pu ne mesurer que le bras)
  let any = false;
  document.querySelectorAll<HTMLInputElement>('#sheet-body [data-m]').forEach((i) => { const k = i.dataset.m, u = num(i.value), w = was(k), v = u != null && w != null && u === lenV(w) ? w : lenK(u);   // v0.10.64 : en pouces ou en cm, valeur inchangée gardée telle quelle
    if (v != null && v >= 10 && v <= 250) { m[k] = LEN() === 'in' ? v : round1(v); any = true; } });
  if (!any) { toast(tr('Entre au moins une mesure')); return; }
  S.measures = (S.measures || []).filter((x) => x.date !== m.date).concat(m);
  save(); closeSheet(); buzz(20); render(); toast(tr('Mensurations enregistrées'));
}

/* ---------- Détail d'une séance (depuis l'historique) ---------- */
/** L'heure de fin, à côté du jour. v0.10.309 : une séance qui passe minuit s'écrit « 23:20 → 00:25 » (« jeudi 31 décembre · 00:25 » se lisait comme la nuit d'avant). */
export const timeTxt = (s) => { if (!s.end) return ''; const h = clockT, a = s.end - (s.duration || 0) * 1000; return ` · ${dk(new Date(s.end)) > s.date && dk(new Date(a)) === s.date ? `${h(a)} → ` : ''}${h(s.end)}`; };
export function openSession(id) {
  const s = S.sessions.find((x) => x.id === id); if (!s) return;
  if (s.cardio) { openCardioSession(s); return; }
  const icon ={ done: ic('check', 'ok'), easy: ic('plus', 'blue'), fail: ic('x', 'warn'), skip: ic('skip', 'dim') };
  const vol = sessionVolume(s), nDone = s.results.filter((r) => r.outcome && r.outcome !== 'skip').length;   // au poids du corps : les exercices, pas « 0 kg soulevés »
  $('#sheet-title').textContent = tr(s.name);
  $('#sheet-body').innerHTML = `<p class="small muted center" style="margin-top:2px">${fmtDate(s.date, { weekday: 'long', day: 'numeric', month: 'long' })}${timeTxt(s)}</p>
    <div class="stats three" style="margin:14px 0 6px">
      <div class="stat"><b>${Math.max(1, Math.round((s.duration || 0) / 60))}<small>min</small></b><span>${tr('durée')}</span></div>
      <div class="stat"><b>${sessionSets(s)}</b><span>${tr('séries')}</span></div>
      ${vol ? `<div class="stat good"><b>${fmtTons(vol).replace(/ (t|kg|lb)$/, '<small>$1</small>')}</b><span>${tr('soulevés')}</span></div>` : `<div class="stat good"><b>${nDone}</b><span>${tr(pl(nDone) ? 'exercices' : 'exercice')}</span></div>`}
    </div>
    ${versusLine(s)}
    ${s.results.map((r) => `<div class="list-item">${muscleBadge(groupOf(r.name), 28)}<span class="grow"><span class="with-ic">${esc(tr(r.name))}${r.record ? ic('trophy', 'gold') : ''}</span><br>
      <span class="small muted">${r.outcome === 'skip' ? tr('passé') : r.log?.length ? setsLine(r) : `${r.sets} × ${r.outcome === 'fail' || r.outcome === 'easy' ? `${r.actual ?? r.reps}` : r.reps}${timed(r.name) ? ' s' : ''}${r.w ? ` · ${loadTxt(r.w, r.w < 0 || !!catalogOf(r.name)?.bw)}` : ''}`}</span></span>${icon[r.outcome] || ''}</div>`).join('')}
    ${noteRow(s)}
    <div class="grid2 he-acts" style="margin-top:16px"><button class="tinted with-ic" data-action="he-edit" data-id="${esc(s.id)}">${ic('sliders')}${tr('Modifier')}</button><button class="tinted with-ic" data-action="session-share" data-id="${esc(s.id)}">${ic('share')}${tr('Partager')}</button></div>
    ${S.active || !s.results.some((r) => r.outcome !== 'skip') ? '' : `<button class="primary block with-ic" data-action="he-again" data-id="${esc(s.id)}" style="margin-top:8px">${ic('play')}${tr('Refaire cette séance')}</button>`}
    <button class="plain block danger-text" data-action="session-del" data-id="${esc(s.id)}">${tr('Supprimer cette séance')}</button>`;
  showSheet();
}
/** v0.10.208 · la note d'une séance, ou de quoi en ajouter une. */
export const noteRow = (s) => `<button class="ex-memo s-note" data-action="note-open" data-id="${esc(s.id)}">${ic('chat')}<span class="grow">${s.note ? esc(s.note) : `<span class="muted">${tr('Ajouter une note')}</span>`}</span>${ic('chevR', 'chev')}</button>`;

/** Détail d'une séance cardio : durée, calories, distance, parcours, palier et ressenti. */
export function openCardioSession(s) {
  const c = s.cardio, T = trackOf(c.track), pace = paceTxt(c.act, s.duration, c.km);
  const feel = tr({ easy: 'Facile', ok: 'Bien', hard: 'Trop dur' }[c.feel] || '–');
  $('#sheet-title').textContent = tr(s.name);
  $('#sheet-body').innerHTML = `<p class="small muted center" style="margin-top:2px">${fmtDate(s.date, { weekday: 'long', day: 'numeric', month: 'long' })}${timeTxt(s)}</p>
    <div class="stats three" style="margin:14px 0 6px">
      <div class="stat"><b>${Math.max(1, Math.round((s.duration || 0) / 60))}<small>min</small></b><span>${tr('d\'effort')}</span></div>
      <div class="stat good"><b>${c.kcal}<small>kcal</small></b><span>${tr('brûlées')}</span></div>
      ${c.km ? `<div class="stat"><b>${kg(distV(c.km))}<small>${DU()}</small></b><span>${pace || tr('distance')}</span></div>` : `<div class="stat"><b>${(c.mod || 0) + (c.vig || 0)}<small>min</small></b><span>${tr('soutenues')}</span></div>`}
    </div>
    <div class="list-item"><span class="cd-ic sm">${ic(CARDIO[c.act]?.icon || 'heart')}</span><span class="grow"><b>${esc(tr(T.name))}</b><br><span class="small muted">${tr('palier')} ${c.stage + 1} / ${c.n || T.stages.length} · ${esc(stageTxt(c.track, c.stage))}</span></span></div>
    <div class="list-item"><span class="grow">${tr('Ressenti')}</span><b>${feel}${c.full === false ? ` · ${tr('arrêtée avant la fin')}` : ''}</b></div>
    ${noteRow(s)}
    ${withKm(c) ? `<div class="grid2 he-acts" style="margin-top:16px"><button class="tinted with-ic" data-action="he-edit" data-id="${esc(s.id)}">${ic('sliders')}${tr('Modifier')}</button><button class="primary with-ic" data-action="session-share" data-id="${esc(s.id)}">${ic('share')}${tr('Partager')}</button></div>`
    : `<button class="primary block with-ic" data-action="session-share" data-id="${esc(s.id)}" style="margin-top:16px">${ic('share')}${tr('Partager')}</button>`}
    <button class="plain block danger-text" data-action="session-del" data-id="${esc(s.id)}">${tr('Supprimer cette séance')}</button>`;
  showSheet();
}

/** Force max estimée d'un exercice : aujourd'hui, et l'écart sur 30 jours. */
export function strengthTiles(name) {
  const now = bestE1rm(name);
  if (!now) return '';
  const old = bestE1rm(name, S.sessions.filter((s) => s.date <= addDays(dk(), -30)));
  const first = bestE1rm(name, S.sessions.slice(0, S.sessions.findIndex((s) => s.results.some((r) => norm(r.name) === norm(name) && e1rm(r))) + 1));   // v0.10.234 : la première fois vraiment faite
  const d = old != null ? round1(now - old) : first != null ? round1(now - first) : null;
  const done = S.sessions.flatMap((s) => s.results.filter((r) => norm(r.name) === norm(name) && e1rm(r))), once = done.length === 1 && !catalogOf(name)?.bw;   // une seule fois : rien à comparer (« +0 kg depuis le début »)
  return `<div class="stats two" style="margin-top:12px">
    <div class="stat good"><b>${kg(now)}<small>${U()}</small></b><span>${tr('force max estimée')}</span></div>
    ${once ? `<div class="stat"><b>${kg(topW(done[0]))}<small>${U()}</small></b><span>${tr('charge utilisée')}</span></div>` : `<div class="stat ${d > 0 ? 'good' : ''}"><b>${d == null ? '–' : `${d >= 0 ? '+' : ''}${kg(d)}`}<small>${U()}</small></b><span>${tr(old != null ? 'en 30 jours' : 'depuis le début')}</span></div>`}
  </div>`;
}
/** v0.9.58 · bilan : la semaine et le mois dans une seule carte, au choix. */
export function recapCard() {
  const k = UI.recap === 'month' ? 'month' : 'week';
  const seg = `<div class="seg mini portion-mode recap-seg" role="group" aria-label="${tr('Période du bilan')}">${[['week', 'Semaine'], ['month', 'Mois']].map(([v, l]) => `<button class="${k === v ? 'on' : ''}" data-action="recap" data-k="${v}" aria-pressed="${k === v}">${tr(l)}</button>`).join('')}</div>`;
  return (k === 'month' ? monthCard(seg) : weekRecap(seg)).replace('<div class="card">', '<div class="card recap-card">');
}
/** v0.9.78 · changer Semaine ↔ Mois sur place : seul le contenu de la carte change (fondu), la pastille glisse et
    s'élargit vers le nouvel onglet, la carte prend sa nouvelle hauteur en douceur. Rien d'autre n'est redessiné.
    Rend false si la carte n'est pas à l'écran (l'appelant redessine alors la page). */
export function switchRecap(btn, k) {
  const card = btn?.closest?.('.recap-card'), seg = btn?.closest?.('.recap-seg');
  if (!card || !seg || typeof document.createElement !== 'function') return false;
  const calm = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  // pastille : partie de l'onglet actuel, puis vers le nouveau
  const from = seg.querySelector('button.on') || btn;
  const at = (b) => { seg.style.setProperty('--x', `${b.offsetLeft}px`); seg.style.setProperty('--w', `${b.offsetWidth}px`); };
  if (!seg.classList.contains('slid')) { seg.classList.add('still'); at(from); seg.classList.add('slid'); void seg.offsetWidth; seg.classList.remove('still'); }
  seg.querySelectorAll('button').forEach((b) => { const on = b === btn; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
  at(btn);
  // contenu : tout ce qui suit l'en-tête est remplacé par celui de l'autre période
  const box = document.createElement('div');
  box.innerHTML = recapCard();
  const fresh = box.firstElementChild;
  if (!fresh) return false;
  const h0 = card.offsetHeight;
  [...card.children].slice(1).forEach((n) => n.remove());
  const body = [...fresh.children].slice(1);
  card.append(...body);
  if (calm || typeof card.animate !== 'function') return true;
  const h1 = card.offsetHeight;
  if (h0 !== h1) card.animate([{ height: `${h0}px`, overflow: 'hidden' }, { height: `${h1}px`, overflow: 'hidden' }], { duration: 320, easing: 'cubic-bezier(.2, .8, .2, 1)' });
  body.forEach((n, i) => n.animate?.([{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: 260, delay: 40 + i * 30, easing: 'ease-out', fill: 'backwards' }));
  return true;
}
const three = (...a: any[]) => { const n = 1 + a.filter(Boolean).length; return n === 3 ? 'three' : n === 1 ? 'one' : ''; };   // la tuile des séances, plus celles qui ont une donnée
/** Enceinte ou tout juste maman : ce qui a été fait, sans comparer (ni progrès, ni record), comme en fin de séance. */
const didTile = (res) => { const n = new Set(res.filter((r) => r.outcome && r.outcome !== 'skip').map((r) => norm(r.name))).size; return [n, tr(pl(n) ? 'exercices' : 'exercice')]; };
/** Récap de la semaine en cours (lundi → aujourd'hui). */
export function weekRecap(seg = '') {
  const today = dk(), ws = weekStart(today), off = Math.min(0, UI.recapW || 0), first = [...S.sessions.map((s) => s.date), ...Object.keys(S.meals || {}), ...S.weights.map((w) => w.date)].sort()[0] || today;
  // v0.10.236 : ‹ › pour relire les semaines passées (le lundi matin, la semaine finie avait disparu)
  const nav = (txt, back) => `<div class="recap-nav"><button class="icon" data-action="recap-week" data-d="-1" ${back ? '' : 'disabled'} aria-label="${tr('Semaine d\'avant')}">${ic('chevL')}</button><p class="small muted">${txt}</p><button class="icon" data-action="recap-week" data-d="1" ${off ? '' : 'disabled'} aria-label="${tr('Semaine d\'après')}">${ic('chevR')}</button></div>`;
  if (off) {
    const w0 = addDays(ws, off * 7), F = weekFacts(w0, today), wDir = weightStatus().dir || 0, t = (val, label, good) => `<div class="stat ${good ? 'good' : ''}"><b>${val}</b><span>${label}</span></div>`;
    return `<div class="card"><div class="row between recap-head"><h2>${tr('Bilan')}</h2>${seg}</div>${nav(tr('Semaine {x}', { x: weekSpan(w0) }), first < w0)}
    <div class="stats ${three(true, F.dW != null && !pregInfo(), F.kcal != null)}">${t(`${F.n}<small>/${F.goal}</small>`, tr(pl(F.goal) ? 'séances' : 'séance'), F.n >= F.goal)}
      ${F.dW == null || pregInfo() ? '' : t(`${F.dW > 0 ? '+' : ''}${bwN(F.dW)}<small>${BU()}</small>`, tr('poids (7 j)'), !mamaNoGoal() && wDir !== 0 && Math.sign(F.dW) === wDir)}
      ${mamaQuiet() ? t(...didTile(S.sessions.filter((s) => s.date >= F.ws && s.date <= F.we).flatMap((s) => s.results || [])) as [any, any], false) : F.fresh ? t(F.fresh, tr(pl(F.fresh) ? 'exercices découverts' : 'exercice découvert'), true) : !F.ups && !plusOn() ? t(...didTile(S.sessions.filter((s) => s.date >= F.ws && s.date <= F.we).flatMap((s) => s.results || [])) as [any, any], false) : t(F.ups, tr(pl(F.ups) ? 'exercices en progrès' : 'exercice en progrès'), F.ups > 0)}
      ${F.kcal == null ? '' : t(nf(F.kcal), tr('kcal par jour'), false)}</div>
    ${F.gain && !mamaQuiet() ? `<div class="hint with-ic" style="margin-top:12px">${ic('up', 'ok')}<span>${esc(tr(F.gain.n))}${tr(' :')} ${F.gain.a} → ${F.gain.b}</span></div>` : ''}
    ${F.recs && !mamaQuiet() ? `<div class="hint with-ic" style="margin-top:12px">${ic('trophy', 'gold')}<span>${tr(pl(F.recs) ? '{n} records' : '{n} record', { n: F.recs })}</span></div>` : ''}${weekCoach(S.sessions.filter((s) => s.date >= F.ws && s.date <= F.we).flatMap((s) => s.results || []))}</div>`;
  }
  const ss = S.sessions.filter((s) => s.date >= ws);
  const res = ss.flatMap((s) => s.results);
  const ups = upsOf(ss), fresh = S.sessions.some((s) => s.date < ws) ? 0 : new Set(res.filter((r) => r.outcome && r.outcome !== 'skip').map((r) => norm(r.name))).size;
  const recs = res.filter((r) => r.record).length;
  const a = avg7(today), b = avg7(addDays(today, -7));
  const dW = a != null && b != null ? a - b : null, wDir = weightStatus().dir || 0;
  const nW = weekLog(today).find((w) => w.ws === ws)?.n || 0;
  const nDays = daysBetween(ws, today) + 1;
  const food = [...Array(nDays)].map((_, i) => foodStatus(addDays(ws, i))), foodOk = food.filter((x) => x === 'ok').length, eats = food.some(Boolean), kgOn = dW != null && !pregInfo();   // v0.10.281 : une tuile seulement s'il y a une donnée (« – », « 0/1 » à chaque visite de qui ne note rien)
  const tile = (val, label, good) => `<div class="stat ${good ? 'good' : ''}"><b>${val}</b><span>${label}</span></div>`;
  return `<div class="card">
    <div class="row between recap-head"><h2>${tr('Bilan')}</h2>${seg}</div>
    ${nav(tr('Cette semaine, depuis lundi'), first < ws)}
    <div class="stats ${three(res.length || ups, kgOn, eats)}">
      ${tile(calm(today) && nW < perWeekOf() ? `${nW}` : `${nW}<small>/${perWeekOf()}</small>`, tr(calm(today) && nW < perWeekOf() && !pl(nW) ? 'séance' : 'séances'), nW >= perWeekOf())}
      ${kgOn ? tile(`${dW >= 0 ? '+' : ''}${bwN(dW)}<small>${BU()}</small>`, tr('poids (7 j)'), !mamaNoGoal() && wDir !== 0 && Math.sign(round1(dW)) === wDir) : ''}
      ${!res.length && !ups ? '' : mamaQuiet() ? tile(...didTile(res) as [any, any], false) : fresh ? tile(fresh, tr(pl(fresh) ? 'exercices découverts' : 'exercice découvert'), true)  : !ups && !plusOn() ? tile(...didTile(res) as [any, any], false) : tile(ups, tr(pl(ups) ? 'exercices en progrès' : 'exercice en progrès'), ups > 0)}
      ${eats ? tile(`${foodOk}<small>/${nDays}</small>`, tr(pl(nDays) ? 'jours à tes calories' : 'jour à tes calories'), foodOk === nDays) : ''}
    </div>
    ${recs && !mamaQuiet() ? `<div class="hint with-ic" style="margin-top:12px">${ic('trophy', 'gold')}<span>${tr(recs > 1 ? '{n} nouveaux records cette semaine' : '{n} nouveau record cette semaine', { n: recs })}</span></div>` : ''}${weekCoach(res)}
  </div>`;
}

/* ---------- Photos (stockées sur le téléphone, dans IndexedDB) ---------- */
export let PHOTOS = [];
export function setPhotos(v) { PHOTOS = v; }
export const PDB = {
  open() {
    if (this.p) return this.p;
    const p = this.p = new Promise<any>((res, rej) => {
      const r = indexedDB.open('forme', 1);
      // v0.10.289 : base neuve (vidée par le téléphone, parfois app ouverte) : les photos encore à l'écran y retournent, et la liste commune avec le compte s'oublie.
      // Sinon, à la première photo ajoutée, toutes les autres passaient pour supprimées ici et partaient du compte
      r.onupgradeneeded = () => {
        const s = r.result.createObjectStore('photos', { keyPath: 'id' }); for (const p of PHOTOS) s.put(p);
        const o = cloudState(); if (o.photoKnown) { delete o.photoKnown; cloudPut(o); }
      };
      r.onsuccess = () => { const db = r.result; db.onclose = () => { if (this.p === p) this.p = null; }; res(db); }; r.onerror = () => rej(r.error);
    });
    p.catch(() => { if (this.p === p) this.p = null; });
    return p;
  },
  /** v0.10.289 · app ouverte depuis des jours : le téléphone ferme parfois cette base (iPhone surtout) et plus aucune photo ne s'enregistrait avant de relancer l'app. On rouvre et on refait, une fois. */
  async run(mode, fn) {
    try { return await this.once(mode, fn); }
    catch (e) { if (/quota/i.test(e?.name || '')) throw e; this.p = null; return this.once(mode, fn); }
  },
  async once(mode, fn) {
    const db = await this.open();
    return new Promise<any>((res, rej) => {
      const tx = db.transaction('photos', mode); const req = fn(tx.objectStore('photos'));
      tx.oncomplete = () => res(req?.result); tx.onerror = () => rej(tx.error);
      tx.onabort = () => rej(tx.error || new Error('abort'));   // v0.10.126 : stockage plein → la transaction est annulée sans onerror
    });
  },
  all() { return this.run('readonly', (s) => s.getAll()); },
  put(p) { return this.run('readwrite', (s) => s.put(p)); },
  del(id) { return this.run('readwrite', (s) => s.delete(id)); },
  clear() { return this.run('readwrite', (s) => s.clear()); },
};
export async function loadPhotos() {
  // v0.10.126 : une photo sans date (sauvegarde abîmée) ne fait plus disparaître toutes les autres
  try { PHOTOS = ((await PDB.all()) || []).filter((p) => p && typeof p.data === 'string').map((p) => (typeof p.date === 'string' ? p : { ...p, date: '0000-00-00' })).sort((a, b) => a.date.localeCompare(b.date)); } catch (e) { PHOTOS = []; }
}

/** Réduit la photo (1280 px max, JPEG) pour qu'elle prenne peu de place. */
export function compressPhoto(file, max = 1280, q = 0.82) {
  return new Promise<any>((res, rej) => {
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement('canvas');
      c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      res(c.toDataURL('image/jpeg', q));
    };
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('image')); };
    img.src = url;
  });
}

export function photosCard() {
  const month = dk().slice(0, 7);
  const thisMonth = PHOTOS.some((p) => p.date.startsWith(month));
  const first = PHOTOS[0], last = PHOTOS[PHOTOS.length - 1];
  const fig = (p, label) => `<button class="photo" data-action="photo-open" data-id="${esc(p.id)}"><img src="${esc(p.data)}" alt="${label}" loading="lazy"><span>${label}${p.date !== '0000-00-00' ? ` · ${fmtDate(p.date, { day: 'numeric', month: 'short' })}` : ''}</span></button>`;
  return `<div class="card">
    <div class="row between" style="margin-bottom:10px"><h2>${tr('Photos')}</h2><button class="tinted with-ic" data-action="photo-add">${ic('camera')}${tr('Ajouter')}</button></div>
    ${!thisMonth ? `<p class="small muted" style="margin-bottom:${PHOTOS.length ? 12 : 0}px">${PHOTOS.length ? tr('Pas encore de photo ce mois-ci.') : tr('Une photo par mois, même pose, même lumière : c\'est la meilleure mesure de ta transformation.') + ' ' + tr(cloudUser() ? 'Elles sont sauvegardées avec ton compte.' : 'Elles restent sur ton téléphone.')}</p>` : ''}
    ${PHOTOS.length >= 2 ? `<div class="compare">${fig(first, tr('Avant'))}${fig(last, tr('Maintenant'))}</div>` : ''}
    ${PHOTOS.length ? `<div class="thumbs">${[...PHOTOS].reverse().map((p) => `<button class="thumb" data-action="photo-open" data-id="${esc(p.id)}"><img src="${esc(p.data)}" alt="" loading="lazy"></button>`).join('')}</div>` : ''}
    ${compareDoor()}
  </div>`;
}

AFTER.progress = () => {
  if ($('#ch-weight')) weightChart('ch-weight');
  if ($('#ch-measure')) {
    const k = MEASURES.some(([x]) => x === UI.mKey) ? UI.mKey : 'arm';
    const M = [...S.measures].sort((a, b) => a.date.localeCompare(b.date)).filter((m) => m[k] != null);
    chart('ch-measure', { title: tr(MEASURES.find(([x]) => x === k)?.[1] || 'Mesure'), unit: LEN(), labels: M.map((m) => fmtDate(m.date, { day: 'numeric', month: 'short', year: undefined })), series: [{ data: M.map((m) => lenV(m[k])), color: k === 'waist' ? '--orange' : '--green', width: 2.6 }] });
  }
  if (UI.statEx && $('#ch-ex')) {
    const pts = freeCut(statPts()).L, held = timed(UI.statEx);   // exercice tenu : pas de force estimée, la courbe est celle de la charge
    chart('ch-ex', { title: held ? `${tr(UI.statEx)}, ${tr('charge utilisée')}` : tr('Force estimée sur {x}', { x: tr(UI.statEx) }), unit: U(), labels: pts.map((p) => fmtDate(p.date, { day: 'numeric', month: 'numeric' })),
      series: [{ data: pts.map((p) => p.r.w), color: '--faint', dash: true, width: 1.8 }, ...(held ? [] : [{ data: pts.map((p) => e1rm(p.r)), color: '--brand', width: 2.8 }])] });
  }
};
/** v0.10.315 · Courbe de force sans Stedy+ : les 3 derniers mois. Moins de 6 séances sur cette période (retour après une coupure, exercice rare) : les 6 dernières, pour ne jamais montrer une courbe vide.
    Rien d'autre n'est coupé : séances, records et pesées restent entiers. cut : il y a une suite avant ; n : on montre les n dernières. */
export const CURVE_DAYS = 91, CURVE_MIN = 6;
export function freeCut<T extends { date: string }>(L: T[], full = plusOn(), today = dk()) {
  const P = [...L].sort((a, b) => a.date.localeCompare(b.date)); if (full) return { L: P, cut: false, n: 0 };
  const from = addDays(today, -CURVE_DAYS), f = P.findIndex((p) => p.date >= from), i = f < 0 ? P.length : f, k = Math.max(0, Math.min(i, P.length - CURVE_MIN));
  return { L: P.slice(k), cut: k > 0, n: k < i ? P.length - k : 0 };
}
/** Sous une courbe coupée : ce qu'on voit. La suite a sa place à gauche de la courbe (plusui.ts › curveBox). Rien si toute la courbe est là. */
function curveLine(L) {
  const c = freeCut(L); if (!c.cut) return '';
  return `<p class="small muted center">${c.n ? tr('Tes {n} dernières séances', { n: c.n }) : tr('Les 3 derniers mois')}</p>`;
}
const statPts = () => curvePts(S.sessions.flatMap((s) => s.results.filter((r) => r.name === UI.statEx && r.w > 0 && r.outcome !== 'skip').map((r) => ({ date: s.date, id: s.id, r }))));
/** v0.10.309 · Une courbe, un point par séance : le même exercice deux fois (léger puis lourd) compte pour sa meilleure série, comme le chiffre affiché au-dessus. Deux séances le même jour restent deux points. */
export const curvePts = (L: { date: string; id?: string; r: any }[]) => { const by = new Map<string, any>(), v = (r) => e1rm(r) || topW(r) || 0; for (const p of L) { const k = p.id ?? p.date, o = by.get(k); if (!o || v(p.r) > v(o.r)) by.set(k, p); } return [...by.values()]; };

/** v0.10.373 · La courbe du poids : la moyenne 7 jours, aux jours de pesée (et aujourd'hui, comme le chiffre au-dessus). Entre deux pesées, un trait droit :
    une vieille pesée qui sort de la moyenne ne fait plus bouger la courbe, et une semaine sans pesée ne la coupe plus. */
export function weightLine(days: string[], today = dk()) {
  const on = new Set(S.weights.map((w) => w.date));
  return days.map((d) => (d <= today && (d === today || on.has(d)) ? avg7(d) : null));
}
export function weightChart(id) {
  const today = dk();
  const W = weightStatus();
  const start = S.weights.length ? S.weights.reduce((m, w) => (w.date < m ? w.date : m), today) : today;
  // v0.9.88 : jusqu'à la fin du plan (au plus dans 30 jours), jamais avant aujourd'hui : un plan fini n'efface pas les dernières pesées
  const fin = [addDays(today, 30), W.final?.date || today].sort()[0], end = fin < today ? today : fin;
  const days = [...Array(daysBetween(start, end) + 1)].map((_, i) => addDays(start, i));
  const from = (S.settings.plan || []).reduce((m, p) => (p.date < m ? p.date : m), end);   // v0.10.254 : l'objectif commence avec le plan (il reculait à plat jusqu'à la première pesée)
  const cv = (v) => (v == null ? v : BU() === 'lb' ? v * LB : v);
  chart(id, {
    title: tr('Poids, moyenne sur 7 jours'), unit: BU(),
    labels: days.map((d) => fmtDate(d, { day: 'numeric', month: 'numeric' })),
    series: [
      // v0.9.99 : en livres, la courbe est convertie sans arrondi (sinon elle fait des marches)
      { data: days.map((d) => (mamaNoGoal() || d < from ? null : cv(targetAt(d)))), color: '--faint', dash: true, dots: false, width: 1.5 },
      { data: weightLine(days, today).map(cv), link: 7, color: '--blue', dots: false, lastDot: true, width: 2.6 },
    ],
  });
}

/* ---------- Fiche d'un exercice (v0.9.40) ----------
   Tout sur un mouvement, au même endroit : mes réglages de machine, force estimée, records par nombre de reps
   (meilleure charge tenue pour au moins 1, 3, 5, 8, 10, 12, 15 reps), courbe et dernières séances.
   Ouverte depuis la séance (« Fiche »), Progrès › Force et l'éditeur de séance. */
export const REP_MARKS = [1, 3, 5, 8, 10, 12, 15];
/** Les séries d'un résultat : notées une à une (mode avancé), sinon toutes au même nombre de reps. */
export function setsOfResult(r) {
  if (!r || !r.outcome || r.outcome === 'skip') return [];
  if (r.log?.length) return r.log.map((l) => ({ reps: l.reps, w: l.w ?? r.w ?? null }));
  return [...Array(r.sets || 0)].map(() => ({ reps: repsOf(r), w: r.w ?? null }));
}
/** Occurrences d'un exercice dans l'historique, de la plus ancienne à la plus récente. */
export const exHistory = (name) => sessOf(name).flatMap((s) => s.results.filter((r) => norm(r.name) === norm(name) && r.outcome && r.outcome !== 'skip').map((r) => ({ date: s.date, id: s.id, r })));
/** Records par nombre de reps : pour chaque repère, la meilleure charge tenue au moins autant de reps. */
export function repRecords(name) {
  if (timed(name)) return [];
  const out = [];
  const all = exHistory(name).flatMap(({ date, r }) => setsOfResult(r).filter((x) => x.w > 0).map((x) => ({ ...x, date })));
  for (const n of REP_MARKS) {
    const best = all.filter((x) => x.reps >= n).sort((a, b) => b.w - a.w || a.date.localeCompare(b.date))[0];
    if (best && !out.some((o) => o.w === best.w && o.reps === best.reps && o.date === best.date)) out.push({ n, w: best.w, reps: best.reps, date: best.date });
  }
  // un repère plus haut tenu à la même charge qu'un plus bas : on garde le plus haut (« 60 kg × 8 » rend « × 5 » inutile)
  return out.filter((o, i) => !out.slice(i + 1).some((p) => p.w >= o.w));
}
/** Meilleure série sans charge (poids du corps) : le plus de reps. */
export const bestReps = (name) => Math.max(0, ...exHistory(name).flatMap(({ r }) => setsOfResult(r).filter((x) => timed(name) || !(x.w > 0)).map((x) => x.reps)));   // v0.10.234 : la marche du fermier est chargée ET en secondes

/** v0.10.216 · Muscles d'un exercice : le principal en couleur, ceux qui aident en plus clair (pour montrer ; le compte des séries
    garde ses propres règles, js/stats.ts › SECONDARY). */
const HELPERS = { hpush: ['Triceps', 'Épaules'], vpush: ['Triceps'], hpull: ['Biceps', 'Arrière d\'épaule'], vpull: ['Biceps', 'Dos (tirage horizontal)'], squat: ['Fessiers'], lunge: ['Fessiers', 'Ischios'], hinge: ['Fessiers', 'Ischios'] };
/** Quand le muscle principal n'est pas celui du schéma (triceps au développé, fessiers au squat…) ; par nom pour l'isolation qui n'en est pas une. */
const HELP_G = { 'Triceps|hpush': ['Pectoraux', 'Épaules'], 'Fessiers|squat': ['Quadriceps'], 'Fessiers|lunge': ['Quadriceps', 'Ischios'], 'Biceps|vpull': ['Dos (tirage vertical)'], 'Arrière d\'épaule|hpull': ['Dos (tirage horizontal)', 'Biceps'] };
const HELP_N = Object.fromEntries(['Pompes diamant', 'Pompes prise serrée', 'Dips sur banc', 'Dips machine'].map((n) => [n, ['Pectoraux', 'Épaules']]));
export function exMuscles(name) {
  const g = groupOf(name), n = catalogOf(name)?.name || ''; if (!g) return null;
  return { main: g, help: (HELP_N[n] || (ALSO[n] ? [ALSO[n]] : /^curl inversé/i.test(n) ? ['Biceps'] : null) || HELP_G[`${g}|${catalogOf(name)?.pattern}`] || HELPERS[catalogOf(name)?.pattern] || []).filter((x) => x !== g) };
}
export function musclesFig(name) {
  const m = exMuscles(name); if (!m) return '';
  const c = { f: {}, b: {} }, put = (g, v) => { for (const s of ['f', 'b']) for (const z of MUSCLES[g]?.[s] || []) c[s][z] ??= v; };
  put(m.main, muscleColor(m.main)); for (const h of m.help) put(h, `color-mix(in srgb, ${muscleColor(m.main)} 38%, var(--fill))`);
  const say = [tr(shortGroup(m.main)), ...m.help.map((h) => tr(shortGroup(h)).toLowerCase())];
  return `<figure class="ex-mus"><div>${bodySvg('f', c.f)}${bodySvg('b', c.b)}</div><figcaption><b>${esc(say[0])}</b>${say.length > 1 ? `<br>${esc(tr('avec {x}', { x: say.slice(1).join(', ') }))}` : ''}</figcaption></figure>`;
}
/** Le mouvement en 3D et ses muscles ; sans 3D, le dessin et les muscles côte à côte. */
const topFig = (name) => { if (has3d(name)) return `${slot3d(name, 'free')}${sides3d(name)}${musclesFig(name)}`; const d = demoSvg(name), m = musclesFig(name); return d && m ? `<div class="ex-top">${d}${m}</div>` : d || m; };
/** v0.10.46 · « Bien faire » depuis la liste des exercices : schéma, consigne, erreurs, puis Ajouter ou revenir à la liste (recherche gardée). */
export function openExPeek(name, q = '') {
  UI.peekQ = q;
  $('#sheet-title').textContent = tr(name);
  $('#sheet-body').innerHTML = `    ${topFig(name)}${cueOf(name) ? `<p class="ex-cue">${esc(tr(cueOf(name)))}</p>` : ''}${howtoHTML(name)}
    <button class="primary block with-ic" data-action="x-pick" data-name="${esc(name)}" style="margin-top:14px">${ic(UI.pickFor === 'xswap' ? 'swap' : 'plus')}${tr(UI.pickFor === 'xswap' ? 'Choisir cet exercice' : 'Ajouter')}</button>
    <button class="plain block" data-action="${UI.pickFor === 'xswap' ? 'sheet-back' : 'ex-peek-back'}">${tr('Retour à la liste')}</button>`;
  showSheet();
}
/** v0.10.343 · Où cet exercice est dans le programme : un geste ouvre la séance sur lui, prêt à régler. Pas en séance, ni depuis cet éditeur. */
export function exInRows(name) {
  if (inSess()) return '';
  return S.templates.filter((t) => t.id !== UI.editTpl && !t.cardio).map((t) => ({ t, x: (t.exercises || []).find((y) => norm(y.name) === norm(name)) })).filter((r) => r.x).slice(0, 3)
    .map(({ t, x }) => `<button class="ex-memo" data-action="x-in" data-id="${esc(t.id)}" data-x="${esc(x.id)}">${ic('dumbbell')}<span class="grow">${tr('Régler dans {x}', { x: esc(tr(t.name)) })}</span>${ic('chevR', 'chev')}</button>`).join('');
}
/** v0.10.264 : dès trois fois faites, les chiffres d'abord (pour un exercice fait 49 fois, la démo repoussait la courbe à un écran et demi). how : ouvrir sur le mouvement (le dessin, en séance). */
export function openExSheet(name, how = false) {
  const H = exHistory(name), g = groupOf(name), memo = memoOf(name), lest = !!catalogOf(name)?.bw, now = lest ? 0 : bestE1rm(name), recs = repRecords(name), br = lest ? Math.max(0, ...H.flatMap(({ r }) => setsOfResult(r).map((x) => x.reps || 0))) : bestReps(name), plus = lest ? '+' : '';
  const today = dk(), last = H.slice(-8).reverse();
  const top = Math.max(0, ...H.filter(({ r }) => r.outcome !== 'fail').flatMap(({ r }) => setsOfResult(r).map((x) => x.w || 0)));   // charge réussie la plus lourde, séries notées comprises
  const setsTxt = (r) => {
    if (r.log?.length && r.log.some((l) => (l.w ?? r.w ?? 0) !== (r.w || 0))) return setsLine({ ...r, name });   // v0.10.309 : charge changée en route, écrite comme partout (« 12 · 12 à 90 · 12 à 100 kg », pas « 12 à 100 reps · 90 kg »)
    const sets = setsOfResult(r), same = sets.every((x) => x.reps === sets[0].reps && x.w === sets[0].w);
    const s = timed(name) ? ' s' : '';
    const l = r.log?.length ? sets.map((x) => x.reps).join(' · ') + (s || ' reps') : `${r.sets} × ${repsOf(r)}${s}`;
    return `${same && r.log?.length ? `${sets.length} × ${sets[0].reps}${s}` : l}${loadTxt(r.w, lest || r.w < 0) ? ` · ${loadTxt(r.w, lest || r.w < 0)}` : ''}`;
  };
  const icon = { done: ic('check', 'ok'), easy: ic('plus', 'blue'), fail: ic('x', 'warn') };
  const move = `${topFig(name)}${cueOf(name) ? `<p class="ex-cue">${esc(tr(cueOf(name)))}</p>` : ''}${howtoHTML(name)}`, after = H.length >= 3 && !how;
  // v0.10.299 : dès trois fois faites, seul ce qui est déjà noté reste en haut (réglage de la machine, objectif) ; ce qui reste à remplir passe après les chiffres
  const memoRow = `<button class="ex-memo" data-action="memo-edit" data-name="${esc(name)}">${ic('sliders')}<span class="grow">${memo ? esc(memo) : `<span class="muted">${tr('Noter mes réglages (siège, prise…)')}</span>`}</span>${ic('chevR', 'chev')}</button>`, crans = `${isStack(name) ? `<button class="ex-memo" data-action="steps-open" data-name="${esc(name)}">${ic('sliders')}<span class="grow">${stepsTxt(name) || `<span class="muted">${tr('Crans de cette machine')}</span>`}</span>${ic('chevR', 'chev')}</button>` : ''}`, goalRow = exGoalRow(name), hasGoal = /lg-open/.test(goalRow);
  const rowsTop = after ? (memo ? memoRow : '') + (hasGoal ? goalRow : '') : memoRow + crans + goalRow, rowsEnd = after ? (memo ? '' : memoRow) + crans + (hasGoal ? '' : goalRow) : '';
  const lastRow = ({ date, r }) => `<div class="list-item"><span class="grow">${fmtDate(date, { weekday: 'short', day: 'numeric', month: 'short' })}<br><span class="small muted">${setsTxt(r)}</span></span>${r.record ? ic('trophy', 'gold') : ''}${icon[r.outcome] || ''}</div>`;
  UI.exSheet = name;
  $('#sheet-title').textContent = tr(name);
  $('#sheet-body').innerHTML = `<p class="small muted center" style="margin:2px 0 12px">${g ? '' : tr('exercice perso')}${H.length ? (g ? '' : ' · ') + tr(pl(H.length) ? 'fait {n} fois' : 'fait {n} fois ', { n: H.length }).trim() : ''}</p>
    ${after ? '' : move}${rowsTop}${offExRow(name)}
    ${!H.length ? `<p class="empty" style="margin-top:14px">${tr('Pas encore fait : records et courbe apparaîtront après ta première séance.')}</p>` : `
    <div class="stats two" style="margin:12px 0 4px">
      ${now ? `<div class="stat good"><b>${kg(now)}<small>${U()}</small></b><span>${tr('force max estimée')}</span></div>` : `<div class="stat good"><b>${br}<small>${timed(name) ? 's' : tr('reps')}</small></b><span>${tr('meilleure série')}</span></div>`}
      <div class="stat"><b>${top > 0 ? `${plus}${ld(top)}<small>${U()}</small>` : `${H.length}<small>${tr('fois')}</small>`}</b><span>${tr(top > 0 ? 'charge la plus lourde' : 'séances')}</span></div>
    </div>
    ${sideGap(name) ? `<div class="hint with-ic side-gap ${sideGap(name).weak ? 'warn' : ''}" style="margin-top:12px">${ic(sideGap(name).weak ? 'info' : 'check')}<span>${sideGap(name).weak ? tr('<b>Côté {s} plus faible</b> : {d} rep de moins par série en moyenne. Commence par lui et arrête l\'autre côté au même nombre.', { s: tr(sideGap(name).weak), d: dec(sideGap(name).d) }) : tr('<b>Gauche et droite équilibrés</b> sur tes dernières séries.')}</span></div>` : ''}
    ${!lest && curvePts(H.filter(({ r }) => e1rm(r))).length >= 2 ? `<div class="section-label" style="margin:16px 0 4px">${tr('Courbe')}</div>${curveBox('<canvas class="chart" id="ch-exs"></canvas>', freeCut(curvePts(H.filter(({ r }) => e1rm(r)))).cut, name)}
      <div class="legend"><span><i style="background:var(--brand)"></i>${tr('force max estimée')}</span><span><i class="dash"></i>${tr('charge utilisée')}</span></div>${curveLine(curvePts(H.filter(({ r }) => e1rm(r))))}` : ''}
    <div class="section-label" style="margin:16px 0 2px">${tr('Dernières fois')}</div>
    ${last.slice(0, 4).map(lastRow).join('')}${last.length > 5 ? `<button class="plain block" data-action="ex-last">${tr('Voir les {n} autres', { n: last.length - 4 })}</button><div hidden>${last.slice(4).map(lastRow).join('')}</div>` : last.slice(4).map(lastRow).join('')}
    ${recs.length > 1 ? `<div class="section-label" style="margin:16px 0 4px">${tr('Records par reps')}</div>
      <div class="rep-recs">${recs.map((o) => `<div class="rep-rec ${o.date === today ? 'new' : ''}"><span class="rr-n">${o.reps >= 15 ? '15+' : o.reps}<small>${tr(o.reps > 1 ? 'reps' : 'rep')}</small></span><b>${plus}${ld(o.w)}<small>${U()}</small></b><span class="rr-d">${o.date === today ? tr('aujourd\'hui') : fmtDate(o.date, { day: 'numeric', month: 'short' })}</span></div>`).join('')}</div>
      <p class="small muted" style="margin-top:6px">${tr('La charge la plus lourde tenue pour ce nombre de reps (ou plus).')}</p>` : ''}
    ${exLoads(name)}`}
    ${rowsEnd || exInRows(name) ? `<div class="ex-rows">${rowsEnd}${exInRows(name)}</div>` : ''}
    ${after && move ? `<div class="section-label" style="margin:18px 0 8px">${tr('Le mouvement')}</div>${move}` : ''}
    ${own(S.customEx, norm(name)) ? `<div class="grid2 he-acts" style="margin-top:14px"><button class="tinted with-ic" data-action="cx-edit" data-name="${esc(name)}">${ic('sliders')}${tr('Modifier la fiche')}</button><button class="tinted danger-text" data-action="cx-del" data-name="${esc(name)}">${tr('Supprimer')}</button></div>` : ''}
    ${UI.pickFor === 'browse' ? `<button class="plain block" data-action="ex-browse-back" style="margin-top:10px">${tr('Retour à la liste')}</button>` : ``}`;
  showSheet();
  const pts = lest ? [] : freeCut(curvePts(H.filter(({ r }) => e1rm(r)))).L;
  if (pts.length >= 2) setTimeout(() => chart('ch-exs', { title: tr('Force estimée sur {x}', { x: tr(name) }), unit: U(), labels: pts.map((p) => fmtDate(p.date, { day: 'numeric', month: 'numeric' })),
    series: [{ data: pts.map((p) => (p.r.w > 0 ? p.r.w : null)), color: '--faint', dash: true, width: 1.8 }, { data: pts.map((p) => e1rm(p.r)), color: '--brand', width: 2.8 }] }), 60);
}
