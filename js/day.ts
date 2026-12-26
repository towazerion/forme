import { versus } from './live.ts';
import { activeDuel, ordSfx } from './social.ts';
import { meetOn, usualMin } from './meet.ts';
import { calm } from './duo.ts';
import { ACTIONS } from './main.ts';
import { weekFriendsRow, teamEnd } from './after.ts';
import { cardioGroups, trackOf, cdName } from './cardio.ts';
import { CIRCUITS, circuitMoves } from './circuits.ts';
import { GOALS, noDeficit, profileOf, buildProgram } from './plan.ts';
import { foodNoted, foodLow } from './foodlog.ts';
import { afterLeft, careZones, sickOn, recovLeft } from './care.ts';
import { periodAt } from './period.ts';
import { LOC, nf, pl, tr, getLang } from './i18n.ts';
import { $, BU, S, U, UI, addDays, avg7, bwN, catalogOf, daysBetween, dk, esc, fmtDate, fromKey, groupOf, kcalOf, kcalGoalOf, nextTemplate, norm, protOf, round1, save, weekStart, perWeekAt, mealsOf, setPerWeek, nutritionAdvice, actsOf, foodWeek, repsAt, timed, topW, dayN, aside, ld, weightStatus, neckEx } from './core.ts';
import { mamaAlert, mamaNoGoal, mamaRestHero, mamaSoft, mamaQuiet, mamaLate, mamaMode } from './mama.ts';
import { weekLog, pauseOn, perWeekOf, actCounts, pauseSet, pauseLeft } from './rank.ts';
import { render } from './render.ts';
import { easedDay, recState, recovery, streak, deloadOn } from './session.ts';
import { remindCfg, remindKey, remindNow } from './settings.ts';
import { openRhythm } from './rhythm.ts';
import { PROGS } from './proglib.ts';
import { plusOn } from './plus.ts';
import { buzz, closeSheet, ic, showSheet, toast, openChoices } from './ui.ts';

/* Forme · day.ts (v0.10.236) : que faire aujourd'hui, séance ou repos ?
   Avant, l'accueil disait « Séance à faire » tous les jours, même le lendemain d'une séance ou la semaine finie.
   - semaine complète : repos jusqu'à lundi ;
   - jours choisis (« Mes jours et rappels ») : séance ces jours-là, repos les autres ; une séance manquée se rattrape ;
   - sinon : repos si la plupart des muscles de la prochaine séance n'ont pas récupéré ce soir, et s'il reste assez de jours pour finir la semaine.
   Rien n'est bloqué : « Démarrer » reste toujours là. La série et le rang ne changent pas. */
export type DayPlan = { k: 'done' | 'rest' | 'late' | 'go'; why?: 'week' | 'days' | 'muscles' | 'sick' | 'pause'; next?: string | null };

/** Les jours choisis (0 = dimanche), seulement si la personne les a choisis elle-même (avant 0.10.282, remindCfg en proposait d'office). */
export const myDays = (): number[] | null => { const r = S.settings.remind, L = r?.picked && Array.isArray(r.days) ? r.days.filter((d) => Number.isInteger(d) && d >= 0 && d <= 6) : []; return L.length ? L : null; };
const dow = (k) => fromKey(k).getDay();
/** Une course ou de la corde ce jour-là ? */
const impactOn = (d) => S.sessions.some((s) => s.date === d && s.cardio && cardioGroups(s.cardio.track).length) || actsOf(d).some((a) => (a.sport === 'run' || a.sport === 'rope') && a.min >= 15);
/** Les muscles de la prochaine séance seront-ils remis le soir du jour k ? (la plupart suffit) */
function musclesReady(k, left = perWeekOf(), gentle = false) {   // gentle : première semaine, un jour entre deux séances des mêmes muscles
  const nx = nextTemplate(); if (!nx) return true;
  // v0.10.245 · course ou corde : un jour entre deux, sauf pour quelqu'un de déjà endurant (les tendons s'adaptent moins vite que le souffle)
  if (nx.cardio) return !cardioGroups(nx.cardio.track).length || (profileOf().cardioLv ?? 0) >= 2 || !impactOn(addDays(k, -1));
  const gs = [...new Set<any>((nx.exercises || []).map((x) => groupOf(x.name)).filter(Boolean))], rec = recovery(+new Date(`${k}T22:00:00`));
  const busy = gs.filter((g) => recState(rec, g) !== 'ready').length;
  // v0.10.251 · le lendemain d'une séance, un tiers des mêmes muscles suffit pour se reposer (une première séance écourtée faisait revenir dès le lendemain, tout le corps)
  const y = addDays(k, -1), eve = S.sessions.some((s) => s.date === y && !s.cardio && s.results?.length);
  // le lendemain, pas les mêmes muscles : la récupération calculée après deux petites séries de débutant est courte, les courbatures non
  if (gentle && eve) { const G = new Set(S.sessions.filter((s) => s.date === y).flatMap((s) => (s.results || []).filter((r) => r.outcome !== 'skip').map((r) => groupOf(r.name)))); if (gs.filter((g) => G.has(g)).length * 3 >= gs.length || S.sessions.some((s) => s.date === addDays(k, -2) && !s.cardio)) return false; }   // ni trois jours de suite
  const room = perWeekOf() <= 3 && left * 2 <= 6 - daysBetween(weekStart(k), k);   // assez de jours pour finir la semaine un jour sur deux, avec un jour de marge ; à 4 séances et plus, un jour manqué faisait rater la semaine
  return busy * (eve && room ? 3 : 2) <= gs.length;
}
export function dayPlan(today = dk()): DayPlan | null {
  if (!nextTemplate()) return null;
  const st = streak(today), days = myDays(), ws = weekStart(today), monday = addDays(ws, 7), doneToday = !!weekLog(today).find((w) => w.ws === ws)?.days.includes(today);
  const left = st.todayOn ? 0 : Math.max(0, st.goal - st.week), sick = sickOn()?.k === 'heavy' || !!mamaAlert(today) || !!mamaRestHero(today),   // v0.10.266 : juste après une naissance, aucune séance n'est annoncée (Mes jours, Mobilité, Autre séance)
     calm = sick || pauseOn(today), picked = (k) => !!days?.includes(dow(k)), first = S.sessions[0]?.date || '';
  const count = (from, to) => { let n = 0; for (let k = from; k <= to; k = addDays(k, 1)) if (picked(k)) n++; return n; };
  // un jour choisi est passé sans séance, et les jours choisis qui restent ne suffisent plus : on décale à ce jour-là, sans reproche. Pas la toute première semaine, ni malade ou en pause
  const late = (k) => !calm && !!first && count(first < ws ? ws : addDays(first, 1), addDays(k, -1)) > st.week - (first >= ws ? 1 : 0) && left > count(addDays(k, 1), addDays(monday, -1));
  // v0.10.270 · première semaine d'une personne : on ne court pas après le compte (« prochaine demain », tout le corps, au lendemain de la toute première séance)
  const debut = !!first && first >= ws && !days && perWeekOf() <= 4;
  /** Faut-il s'entraîner le jour k, s'il ne se passe rien d'ici là ? */
  const go = (k) => {
    const here = k < monday; if (here && !left) return false;
    if (days) return picked(k) || (here && late(k) && musclesReady(k, left) && left <= 7 - daysBetween(ws, k));   // v0.10.245 : pas le lendemain d'une séance complète, ni quand la semaine ne peut plus être finie
    // semaine encore faisable seulement si on s'entraîne tous les jours qui restent : on y va ; sinon, c'est la récupération qui décide
    if (debut && here) return musclesReady(k, left, true);
    return musclesReady(k, here ? left : undefined) || (here && left === 7 - daysBetween(ws, k));
  };
  const after = () => { for (let i = 1; i <= 9; i++) if (go(addDays(today, i))) return addDays(today, i); return null; };
  if (doneToday) return { k: 'done', next: sick || pauseOn(today) ? null : after() };
  if (sick) return { k: 'rest', why: 'sick', next: null };
  if (pauseOn(today) && !sickOn()) return { k: 'rest', why: 'pause', next: null };   // v0.10.246 : en vacances, l'accueil ne réclame rien
  if (!left) return { k: 'rest', why: 'week', next: after() };
  if (go(today)) return { k: days && !picked(today) ? 'late' : 'go' };
  return { k: 'rest', why: days ? 'days' : 'muscles', next: after() };
}
/** v0.10.266 · la version douce a un sens : une séance est prévue aujourd'hui, et on n'est pas malade (la fièvre a sa propre règle). */
export const softDay = (k = dk()) => ['go', 'late'].includes(dayPlan(k)?.k || '') && !sickOn() && !mamaSoft(k) && !mamaLate(k) && !nextTemplate()?.cardio && !deloadOn(k) && !(recovLeft() > 0);
/** « demain », « vendredi » */
export const dayName = (k, today = dk()) => (k === addDays(today, 1) ? tr('demain') : fromKey(k).toLocaleDateString(LOC(), { weekday: 'long' }));
/** Au-dessus du nom de la séance. */
export function planSub(P: DayPlan | null) {
  if (!P) return tr('Prochaine séance');
  const d = P.next ? dayName(P.next) : '';
  if (P.k === 'done') return d ? tr('Séance du jour faite · prochaine {d}', { d }) : tr('Séance du jour faite · prochaine');
  if (P.why === 'pause') return tr('Série en pause');
  if (P.k === 'rest') return d ? tr('Repos · séance {d}', { d }) : tr('Repos aujourd\'hui');
  const n = S.sessions.length + 1;   // v0.10.276 : le seul compteur qui ne redescend jamais
  return P.k === 'late' ? tr('Séance décalée à aujourd\'hui') : n > 1 && !calm() ? tr('Ta {n}{e} séance', { n: nf(n), e: ordSfx(n) }) : tr('Prochaine séance');
}
/** Bas de la carte un jour de repos : pourquoi, et de quoi bouger un peu si on en a envie. */
export function restMoves(P: DayPlan) {
  if (P.why === 'sick') return '';   // la note « Malade » de la carte dit déjà tout (care.ts)
  return `<div class="rest-note">${ic('moon')}<span>${tr(P.why === 'pause' ? 'Ta série est en pause. Profite, et reprends quand tu veux.' : P.why === 'week' ? 'Toutes tes séances de la semaine sont faites. Le muscle se construit au repos.' : P.why === 'days' ? 'Pas de séance prévue aujourd\'hui. Le muscle se construit au repos.' : nextTemplate()?.cardio ? 'Un jour entre deux courses : tes tendons s\'adaptent moins vite que ton souffle.' : 'Tes muscles récupèrent encore. Tu auras plus de force si tu attends un peu.')}</span></div>
    <div class="rest-acts"><button class="chip" data-action="mob-list">${ic('waves')}${tr('Mobilité')}</button>${(profileOf().age || 0) >= 65 && circuitMoves(CIRCUITS.find((x) => x.id === 'balance')!).ok ? `<button class="chip" data-action="ci-open" data-id="balance">${ic('user')}${tr('Équilibre')}</button>` : ''}<button class="chip" data-action="out-open">${ic('steps')}${tr('Marche')}</button><button class="chip" data-action="days-open">${ic('calendar')}${tr('Mes jours')}</button></div>`;
}
/** « Encore 2 séances cette semaine », sauf quand il ne reste plus assez de jours. */
export const weekLeftTxt = (today = dk()) => { const x = weekLeft1(today); return x.t || leftN(x.n); };
export const leftN = (n) => tr(pl(n) ? 'Encore {n} séances cette semaine' : 'Encore {n} séance cette semaine', { n });
/** Ce qu'il reste cette semaine : un nombre de séances, ou une phrase quand le compte n'y est plus. */
export function weekLeft1(today = dk()): { n?: number; t?: string } {
  const st = streak(today), left = Math.max(0, st.goal - st.week), log = weekLog(today), doneToday = !!log.at(-1)?.days.includes(today), room = 6 - daysBetween(weekStart(today), today) + (doneToday ? 0 : 1);
  const nx = left ? dayPlan(today)?.next : null;   // jours choisis : plus aucun d'ici dimanche
  // première semaine : on annonce ce que l'app prévoit vraiment d'ici dimanche
  if (left && log.length <= 1 && S.sessions.length && !['sick', 'pause'].includes(dayPlan(today)?.why || '')) { const n = Math.min(left, upcoming(7, today).filter((x) => x.d <= addDays(weekStart(today), 6)).length); return n === left ? { n } : { t: n ? today === addDays(weekStart(today), 6) ? tr('1 séance prévue aujourd\'hui') : tr(pl(n) ? '{n} séances prévues d\'ici dimanche' : '{n} séance prévue d\'ici dimanche', { n }) : tr('Ta 1re semaine complète commence lundi') }; }   // « 1/4 · Encore 2 séances cette semaine » : le compte ne tombait pas juste
  if (left > room || (nx && nx > addDays(weekStart(today), 6))) return { t: tr(log.length <= 1 ? 'Ta 1re semaine complète commence lundi' : 'Nouvelle semaine lundi') };
  return { n: left };
}
/** v0.10.248 · Les prochaines séances, datées, si on suit l'app : on joue les jours à venir avec les mêmes règles que l'accueil (dayPlan), puis tout est remis comme avant. */
export const upcoming = (n = 4, today = dk()): { d: string; t: any }[] => aside(() => play(n, today));
function play(n: number, today: string): { d: string; t: any }[] {
  const keep = S.sessions, out: { d: string; t: any }[] = [];
  try {
    S.sessions = [...keep];
    for (let i = 0, k = today; i < 16 && out.length < n; i++, k = addDays(k, 1)) {
      const P = dayPlan(k); if (!P || P.why === 'sick' || P.why === 'pause') break; if (P.k !== 'go' && P.k !== 'late') continue;
      const t = nextTemplate(); if (!t) break; out.push({ d: k, t });
      S.sessions.push({ id: `~${i}`, tplId: t.id, name: t.name, date: k, end: +new Date(`${k}T18:00:00`), duration: 3000, results: (t.exercises || []).map((x) => ({ name: x.name, w: x.w, reps: x.reps, sets: x.sets, outcome: 'done' })), ...(t.cardio ? { cardio: { ...t.cardio, act: trackOf(t.cardio.track).act, feel: 'ok' } } : {}) } as any);
    }
  } finally { S.sessions = keep; }
  return out;
}
const upHTML = () => { const L = upcoming(); return L.length < 2 ? '' : `<div class="section-label" style="margin:18px 0 6px">${tr('À venir')}</div><div class="up-list">${L.map((x) => { const w = x.d === dk() ? tr('Aujourd\'hui') : x.d === addDays(dk(), 1) ? tr('Demain') : `${fromKey(x.d).toLocaleDateString(LOC(), { weekday: 'long' })} ${dayN(x.d)}`; return `<div class="up-row"><span>${esc(w[0].toUpperCase() + w.slice(1))}</span><b>${esc(tr(cdName(x.t, x.d)))}${meetOn(x.d) ? `<small>${meetOn(x.d)}</small>` : ''}</b></div>`; }).join('')}</div>
    <p class="small muted" style="margin-top:6px">${tr('Si tu suis l\'app. Une séance manquée décale la suite.')}</p>`; };
const dayAb = (d) => { const n = new Date(2024, 0, 7 + d).toLocaleDateString(LOC(), { weekday: 'short' }).replace('.', ''); return n; };
const dayList = (L) => [...L].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7)).map(dayAb).join(', ');
/** Profil : « lun, mer, ven · 18 h ». */
export function daysSum() { const d = myDays(); return d ? `${dayList(d)}${inAgenda() ? ` · ${tr('dans ton agenda')}` : ''}` : tr('l\'app choisit d\'après ta récupération'); }
/** Heure du rappel : celle qu'on a réglée, sinon l'heure habituelle des séances plutôt que 18 h pour tout le monde. Seulement affichée : gravée à l'ouverture de l'écran, elle ne suivait plus les séances. */
export function remindTime() {
  const r = remindNow(), m = usualMin();
  return !r.timeSet && !r.sent && r.time === '18:00' ? `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}` : r.time;
}
/** L'agenda contient-il ce qui est réglé maintenant (jours, heure, pesée) ? sent sans sentDays : l'heure avait seulement été changée dans l'ancien écran, rien ne dit que l'agenda a été rempli. */
function inAgenda() { const r = remindNow(); return !!r.sent && (r.sentKey ? r.sentKey === remindKey() : r.sentDays === (myDays() || []).join()); }
const rmTxt = () => (inAgenda() && (myDays() || remindNow().weigh) ? tr('dans ton agenda') : tr('par l\'agenda du téléphone, même app fermée'));
/** v0.10.282 · Le rappel dans l'agenda, sous les jours : un seul endroit pour les deux (deux écrans donnaient deux réponses). */
function agendaHTML(days) {
  const r = remindNow(), on = !!UI.daysRm, any = days.length || r.weigh;
  return `<div class="set-g rm-box ${on ? 'open' : ''}"><button class="set-h" data-action="days-rm" aria-expanded="${on}">${ic('bell')}<span class="grow"><b>${tr('Me le rappeler')}</b><small>${rmTxt()}</small></span>${ic('chevR', 'chev')}</button>
    ${on ? `<div class="set-b"><div class="grid2 remind-grid">
      <label class="field"><span>${tr('Heure du rappel')}</span><input type="time" data-remind="time" value="${esc(remindTime())}"></label>
      <label class="field"><span>${tr('Pesée du matin (7 h 30)')}</span><select data-remind="weigh">${[['', 'Pas de rappel'], ['daily', 'Tous les jours'], ['weekly', 'Le lundi']].map(([v, l]) => `<option value="${v}" ${r.weigh === v ? 'selected' : ''}>${tr(l)}</option>`).join('')}</select></label></div>
      ${any ? `<button class="tinted block with-ic" style="margin-top:12px" data-action="days-ics">${ic('calendar')}${tr(r.sent ? 'Mettre à jour mon agenda' : 'Ajouter à mon agenda')}</button>` : `<p class="small muted" style="margin-top:12px">${tr('Choisis tes jours pour les mettre dans l\'agenda.')}</p>`}
      ${r.sent ? `<p class="small muted" style="margin-top:10px">${tr('Pour arrêter un rappel, supprime-le dans ton agenda.')}</p>` : ''}</div>` : ''}</div>`;
}
/** Proposés d'office par « Rappels » avant 0.10.282, selon le nombre de séances. */
const AUTO_DAYS = ['1', '1,4', '1,3,5', '1,2,4,5', '1,2,3,5,6', '1,2,3,4,5,6', '0,1,2,3,4,5,6'];
/** La même feuille redessinée après un geste : elle ne remonte pas en haut, et le bouton touché garde le focus. */
function daysAgain(sel = '') { const y = $('#sheet-body')?.scrollTop; openDays(); if (y) $('#sheet-body').scrollTop = y; if (sel) (document.querySelector(`#sheet-body ${sel}`) as any)?.focus?.({ preventScroll: true }); }
/** Heure ou pesée changée (main.ts). L'heure se tape chiffre par chiffre : redessiner le champ au premier enregistrait 00:00. */
export function remindSet(k: string, v: string) {
  const c: any = remindCfg(); c[k] = v; if (k === 'time') c.timeSet = true; save();
  if (k !== 'time') return daysAgain('[data-remind="weigh"]');
  const s = document.querySelector('#sheet-body .rm-box .set-h small'); if (s) s.textContent = rmTxt();
}
/** Choisir ses jours, depuis l'accueil ou le Profil ; rm : le rappel ouvert. */
export function openDays() {
  // réglés dans « Rappels » avant 0.10.282 et jamais confirmés comme jours de séance : on demande une fois (picked : déjà répondu). Les jours proposés d'office, eux, n'ont jamais été un choix
  const days = myDays() || [], R0: any = S.settings.remind, D0 = R0 && R0.picked === undefined && Array.isArray(R0.days) ? R0.days.filter((d) => Number.isInteger(d) && d >= 0 && d <= 6) : [], old = D0.length && (R0.sent || !AUTO_DAYS.includes(D0.join())) ? D0 : [];
  $('#sheet-title').textContent = tr('Mes jours et rappels');
  $('#sheet-body').innerHTML = `<p class="small muted" style="margin:2px 0 12px">${tr('L\'accueil te dira « repos » les autres jours. Une séance manquée se décale, sans reproche.')}</p>
    <div class="chips days" role="group" aria-label="${tr('Jours de séance')}">${[1, 2, 3, 4, 5, 6, 0].map((d) => { const n0 = new Date(2024, 0, 7 + d).toLocaleDateString(LOC(), { weekday: 'long' }), n = n0[0].toUpperCase() + n0.slice(1); return `<button class="chip ${days.includes(d) ? 'on' : ''}" data-action="day-pick" data-d="${d}" aria-pressed="${days.includes(d)}" aria-label="${n}">${n.slice(0, 3)}</button>`; }).join('')}</div>
    ${days.length && days.length !== perWeekOf() ? `<div class="soft-offer" style="margin-top:14px">${ic('info')}<span class="grow">${tr(pl(days.length) ? 'Tu as choisi {n} jours, et ton objectif est de {g} par semaine.' : 'Tu as choisi {n} jour, et ton objectif est de {g} par semaine.', { n: days.length, g: perWeekOf() })}</span><button class="tinted" data-action="days-goal" data-n="${days.length}">${tr('Passer à {n}', { n: days.length })}</button></div>` : ''}
    ${old.length ? `<div class="soft-offer" style="margin-top:14px">${ic('calendar')}<span class="grow">${tr('Tes rappels étaient réglés sur {d}. En faire tes jours de séance ?', { d: dayList(old) })}</span><button class="tinted" data-action="days-keep">${tr('Oui')}</button></div>` : ''}
    ${agendaHTML(days)}
    ${upHTML()}
    <button class="primary block big" data-action="sheet-close" style="margin-top:16px">${tr('Terminé')}</button>
    ${days.length ? `<button class="plain block" data-action="days-auto">${tr('Laisser l\'app décider')}</button>` : `<p class="small muted center" style="margin-top:12px">${tr('Sans jours choisis, l\'app décide d\'après ta récupération.')}</p>`}
    ${pauseOn() ? `<button class="tinted block" style="margin-top:10px" data-action="days-back">${tr('Je suis de retour')}</button>` : pauseLeft() ? `<button class="plain block with-ic" data-action="days-away">${ic('sun')}${tr('Je pars quelques jours')}</button>` : ''}`;
  showSheet();
}

/** v0.10.281 · Exercices faits mieux que la fois d'avant (le Bilan comptait tout exercice réussi : « 13 progressions » après deux séances). */
export const upsOf = (ss) => new Set(ss.flatMap((s) => (versus(s)?.rows || []).filter((r) => r.dir > 0).map((r) => norm(r.name)))).size + ss.filter((s) => s.cardio?.up).length;
/* ---------- Bilan d'une semaine ---------- */
export type WeekFacts = { ws: string; we: string; n: number; goal: number; ups: number; fresh: number; recs: number; foodDays: number; kcal: number | null; aim: number | null; prot: number | null; dW: number | null; gain: { n: string; a: string; b: string } | null; min: number; unkP: boolean; ticks: number; okDays: number };
export function weekFacts(ws, today = dk()): WeekFacts {
  const we = addDays(ws, 6), to = we < today ? we : today, ss = S.sessions.filter((s) => s.date >= ws && s.date <= to), res = ss.flatMap((s) => s.results || []);
  // jours vraiment notés : un jour resté sous la moitié de l'objectif est sans doute incomplet
  const days = Array.from({ length: daysBetween(ws, to) + 1 }, (_, i) => addDays(ws, i)).filter((d) => foodNoted(d, today)), av = (f) => (days.length ? Math.round(days.reduce((n, d) => n + f(d), 0) / days.length) : null);
  const a = avg7(to), b = avg7(addDays(ws, -1));
  // le progrès le plus net : la charge réussie la plus lourde, comparée à celle d'avant la semaine
  let gain = null, best = 0;
  for (const r of res) if ((r.outcome === 'done' || r.outcome === 'easy') && r.w > 0 && !catalogOf(r.name)?.bw) {
    const w = topW(r), was = Math.max(0, ...S.sessions.filter((s) => s.date < ws).flatMap((s) => s.results.filter((x) => norm(x.name) === norm(r.name) && (x.outcome === 'done' || x.outcome === 'easy') && x.w > 0).map(topW)));   // v0.10.309 : la série montée en route compte, comme pour les records (« 60 → 62,5 kg » après 65 kg la semaine d'avant)
    if (was && w > was && w / was - 1 > best) { best = w / was - 1; gain = { n: r.name, a: ld(was), b: `${ld(w)} ${U()}` }; }
  }
  // v0.10.276 : à charge égale, une répétition de plus est un progrès (chez un débutant, la charge ne monte que tous les mois)
  if (!gain) for (const r of res) if (r.outcome === 'done' || r.outcome === 'easy') {
    const W = topW(r) || 0, now = repsAt(r), old = S.sessions.filter((s) => s.date < ws).flatMap((s) => s.results.filter((x) => norm(x.name) === norm(r.name) && (x.outcome === 'done' || x.outcome === 'easy') && Math.abs((topW(x) || 0) - W) <= 0.01).map(repsAt)), was = Math.max(0, ...old);
    if (was && now > was && now / was - 1 > best && W >= 0) { best = now / was - 1; const u = timed(r.name) ? 's' : tr('reps'); gain = { n: r.name, a: String(was), b: W > 0 ? tr('{n} {u} à {w}', { n: now, u, w: `${catalogOf(r.name)?.bw ? '+' : ''}${ld(W)} ${U()}` }) : `${now} ${u}` }; }
  }
  return { ws, we, n: weekLog(today).find((w) => w.ws === ws)?.n || 0, goal: perWeekAt(ws), ups: upsOf(ss), fresh: !S.sessions.some((s) => s.date < ws) ? new Set(res.filter((r) => r.outcome && r.outcome !== 'skip').map((r) => norm(r.name))).size : 0, recs: res.filter((r) => r.record).length,
    // v0.10.251 : les jours marqués « Atteint » comptent aussi
    foodDays: days.length, ticks: daysBetween(ws, to) === 6 ? foodWeek(to).logged : 0, okDays: daysBetween(ws, to) === 6 ? foodWeek(to).ok : 0, kcal: av(kcalOf), aim: av(kcalGoalOf), prot: av(protOf), dW: a != null && b != null ? Math.round((a - b) * 1000) / 1000 : null, unkP: days.some((d) => mealsOf(d).some((m) => m.pu)), gain,
    // v0.10.245 : les minutes des activités comptées comme séance aussi (« 5 séances » mais le temps de 4)
    min: Math.round(ss.reduce((n, s) => n + (s.duration || 0), 0) / 60) + (weekLog(today).find((w) => w.ws === ws)?.acts || []).reduce((n, d) => n + actsOf(d).filter(actCounts).reduce((m, a) => m + a.min, 0), 0) };
}
/** v0.10.276 · Deux semaines complètes de suite avec des séances, mais sous l'objectif : on propose celui qu'on tient vraiment (2 au moins).
    Tout le reste de l'app disait « raté » (série jamais allumée, dernier au classement, duel perdu d'avance). Une fois, puis plus avant 8 semaines. Jamais moins que ce qui est déjà fait cette semaine. null : rien à proposer. */
export function goalFit(today = dk()): { n: number; a: number; b: number } | null {
  const g = perWeekOf(), A = addDays(weekStart(today), -14), B = addDays(A, 7), ask = S.settings.goalAsk || '', first = S.sessions[0]?.date || '';
  if (g < 3 || calm(today) || !first || first > A || (ask && daysBetween(ask, today) < 56) || perWeekAt(A) !== g || perWeekAt(B) !== g) return null;
  const D = activeDuel(today); if (D && D.s <= today) return null;   // un duel est jugé sur mon objectif de la semaine : le baisser en route me ferait gagner (2 séances sur 3 devenaient 100 %)
  const log = weekLog(today), [a, b] = [A, B].map((ws) => log.find((w) => w.ws === ws)); if (!a || !b || a.status === 'pause' || b.status === 'pause') return null;
  const cur = log.find((w) => w.ws === weekStart(today))?.n || 0;
  if (a.n < 1 || b.n < 1 || a.n >= g || b.n >= g || cur >= g) return null;
  const n = Math.max(2, a.n, b.n, cur); return n < g ? { n, a: a.n, b: b.n } : null;
}
export const goalFitHTML = (F = goalFit()) => (!F ? '' : `<div class="soft-offer">${ic('target')}<span class="grow">${F.a === F.b ? tr(pl(F.a) ? 'Tu tiens {a} séances par semaine. En viser {n} ? Ton programme ne change pas.' : 'Tu tiens {a} séance par semaine. En viser {n} ? Ton programme ne change pas.', { a: F.a, n: F.n }) : tr('Tu tiens {a} à {b} séances par semaine. En viser {n} ? Ton programme ne change pas.', { a: Math.min(F.a, F.b), b: Math.max(F.a, F.b), n: F.n })}</span><span class="so-btns"><button class="tinted" data-action="goal-fit" data-n="${F.n}">${tr('Viser {n}', { n: F.n })}</button><button class="plain mini" data-action="goal-keep">${tr('Garder {n}', { n: perWeekOf() })}</button></span></div>`);
/** Un seul conseil, le plus utile, pour la semaine qui commence. */
export function weekTip(F: WeekFacts) {
  const goalP = +S.settings.protein || 0;
  // v0.10.255 · trop peu mangé, ou objectif atteint : le même avis que Nutrition, avant tout le reste (« Rien à changer » s'affichait à 1 100 kcal par jour)
  const first: any = mamaQuiet() || sickOn() ? null : nutritionAdvice(); if (first?.low || first?.goal || first?.action === 'goal-set') return first.text;
  // v0.10.309 : prise de muscle à 1 440 kcal pour 2 100 prévues : ce sont les calories qui manquent (Nutrition le disait, le bilan ne parlait que des protéines)
  const dir = (GOALS[S.settings.goal] || GOALS.muscle).dir, short = dir > 0 && F.kcal < F.aim * 0.9, quiet = mamaQuiet() || sickOn() || pauseOn() || afterLeft() > 0;
  if (F.foodDays >= 4 && (!short || quiet) && goalP && !F.unkP && F.prot < goalP * 0.85) return tr('Vise tes protéines : {a} g par jour en moyenne, pour {b} g prévus.', { a: nf(F.prot), b: nf(goalP) });
  // malade, en pause, après une naissance ou enceinte : aucun conseil d'entraînement
  if (quiet) return '';
  // v0.10.245 : les calories d'abord (« Rien à changer » s'affichait après une semaine 500 kcal trop bas) ; un seul avis avec Nutrition
  const adv: any = nutritionAdvice();
  if (adv?.lock || /^(?:kcal-|cycle-open)/.test(adv?.action || '')) return adv.text;
  if (F.foodDays >= 4 && short) return tr('Tu as mangé {a} kcal par jour pour {b} prévues : une collation de plus chaque jour, et le muscle suivra.', { a: nf(F.kcal), b: nf(F.aim) });
  if (F.foodDays >= 4 && F.kcal > F.aim * 1.12 && (profileOf().age || 30) >= 18 && (profileOf().age || 30) < 70 && !mamaMode() && !noDeficit(profileOf(), weightStatus().now)) return tr('Tu as mangé {a} kcal par jour pour {b} prévues : allège un repas par jour, sans toucher aux protéines.', { a: nf(F.kcal), b: nf(F.aim) });
  if (goalFit()) return '';   // la carte de séance pose la question
  if (F.n && F.n < F.goal) return tr('Bloque dès maintenant tes {n} créneaux de la semaine : c\'est ce qui marche le mieux.', { n: S.settings.perWeek || 3 });
  if (F.n >= F.goal && F.foodDays < 3 && F.ticks >= 4 && F.okDays < 4) return tr('Tes séances sont là. Côté calories, vise un jour réussi de plus que cette semaine.');
  if (F.n >= F.goal && F.foodDays < 3 && F.ticks < 4) return dir < 0 ? tr('Tes séances sont là. Note tes repas quelques jours pour voir où tu en es de tes {k} kcal.', { k: nf(S.settings.kcal) }) : tr('Tes séances sont là. Note tes repas quelques jours pour voir si tu manges assez.');
  if (F.foodDays >= 4 && F.ticks <= F.foodDays && F.kcal < Math.min(F.aim, +S.settings.kcal || F.aim) * 0.85) return tr('Tes repas notés font {a} kcal par jour pour {b} prévues : il manque peut-être des repas ou des portions.', { a: nf(F.kcal), b: nf(F.aim) });
  // v0.10.315 : sans Forme+, rien ne monte tout seul : « refais la même semaine » chaque lundi invitait à ne jamais monter
  // seulement si une séance réussie le permet, et jamais en semaine légère, zone ménagée, cycle ou reprise
  const own = F.n >= F.goal && !plusOn() && !F.ups && !easedDay() && !mamaMode() && !periodAt() && !careZones().length ? S.sessions.filter((s) => s.date >= F.ws && s.date <= F.we).flatMap((s) => s.results || []).filter((r: any) => r.rise && r.outcome !== 'fail' && !neckEx(r.name)) : [];
  if (own.length) return tr(own.some((r) => r.w > 0 && !catalogOf(r.name)?.bw) ? 'Semaine complète. Si c\'était facile, monte un peu tes charges cette semaine.' : 'Semaine complète. Si c\'était facile, fais une rep de plus cette semaine.');
  return F.n >= F.goal ? tr('Rien à changer : refais la même semaine.') : tr('Une seule séance cette semaine relance tout.');
}
export const weekSpan = (ws) => { const we = addDays(ws, 6), same = getLang() !== 'en' && ws.slice(0, 7) === we.slice(0, 7);   // en anglais « from December 14 to December 20 »
  return tr('du {a} au {b}', { a: same ? dayN(ws) : fmtDate(ws, { day: 'numeric', month: 'long' }), b: fmtDate(we, { day: 'numeric', month: 'long' }) }); };
/** Accueil, le lundi et le mardi : la semaine finie en trois lignes, et un conseil. « Vu » la range. */
export function weekCard(today = dk()) {
  const g = dow(today), ws = addDays(weekStart(today), -7);
  if ((g !== 1 && g !== 2) || (S.settings.weekSeen || '') >= ws || S.active) return '';
  const debut = (S.sessions[0]?.date || '') >= ws;   // sa toute première semaine : commencée en route, elle ne se compare pas à un objectif
  const ses = (F) => (debut && F.n < F.goal && !calm(today) ? tr(pl(F.n) ? 'Ta première semaine : {n} séances' : 'Ta première semaine : {n} séance', { n: F.n }) : calm(today) ? tr(pl(F.n) ? '{n} séances' : '{n} séance', { n: F.n }) : tr(pl(F.n) ? '{a} séances sur {b}' : '{a} séance sur {b}', { a: F.n, b: F.goal }));   // enceinte, malade, en pause : pas de compte à tenir
  const F = weekFacts(ws, today), first = [S.sessions[0]?.date, Object.keys(S.meals || {}).sort()[0], Object.keys(S.activities || {}).sort()[0]].filter(Boolean).sort()[0] || '';   // v0.10.255 : une semaine de repas et de marche a aussi son bilan
  if (!first || first > F.we || (!F.n && !F.foodDays)) return '';   // rien cette semaine-là : on n'en parle pas
  const line = (icon, txt, sub = '') => `<div class="wk-row">${ic(icon)}<span><b>${txt}</b>${sub ? `<small>${sub}</small>` : ''}</span></div>`;
  // v0.10.264 : une ligne d'abord (la carte entière repoussait calories et pesée d'un demi-écran) ; ouverte d'un geste
  const sum = [F.n ? ses(F) : '', F.foodDays >= 3 ? `${nf(F.kcal)} kcal` : '', F.dW != null && !mamaNoGoal() ? `${round1(F.dW) > 0 ? '+' : ''}${bwN(F.dW)} ${BU()}` : ''].filter(Boolean).join(' · ') || tr(pl(F.foodDays) ? '{n} jours de repas notés' : '{n} jour de repas noté', { n: F.foodDays });
  const E = teamEnd(undefined, undefined, today), eq = E ? ` · ${tr('en équipe, {a} sur {b}', { a: E.v, b: E.g })}` : '';   // v0.10.286 : replié, le bilan restait muet sur le défi d'équipe
  if (!UI.weekOpen && !foodLow(today)) return `<button class="card week-line" data-action="more" data-k="weekOpen" aria-expanded="false">${ic('calendar')}<span class="grow"><b>${tr('La semaine dernière')}</b><small>${sum}${eq}</small></span>${ic('chevR', 'chev')}</button>`;
  return `<div class="card week-card"><div class="row between nowrap"><h2>${tr('Ta semaine {x}', { x: weekSpan(ws) })}</h2></div>
    ${F.n ? line('dumbbell', ses(F), `${nf(F.min)} min${F.recs && !mamaQuiet() ? ` · ${tr(pl(F.recs) ? '{n} records' : '{n} record', { n: F.recs })}` : ''}`) : ''}
    ${weekLog(today).find((w) => w.ws === ws)?.status === 'joker' && !calm(today) && streak(today).n > 0 ? line('flame', tr('Ta série continue'), tr('Une semaine incomplète par mois ne la coupe pas.')) : ''}
    ${F.gain && !mamaQuiet() ? line('up', esc(tr(F.gain.n)), `${F.gain.a} → ${F.gain.b}`) : ''}
    ${F.foodDays >= 3 ? line('food', tr('{a} kcal par jour en moyenne', { a: nf(F.kcal) }), tr('pour {a} prévues · {p} g de protéines · {n} jours notés', { a: nf(F.aim), p: `${nf(F.prot)}${F.unkP ? '+' : ''}`, n: F.foodDays })) : F.ticks >= 3 ? line('food', tr(pl(F.okDays) ? 'Calories atteintes {a} jours sur 7' : 'Calories atteintes {a} jour sur 7', { a: F.okDays })) : ''}
    ${F.dW != null && !mamaNoGoal() ? line('scale', `${round1(F.dW) > 0 ? '+' : ''}${bwN(F.dW)} ${BU()}`, tr('poids moyen, par rapport à la semaine d\'avant')) : ''}
    ${weekFriendsRow(today)}
    ${weekTip(F) ? `<p class="wk-tip">${ic('bulb')}<span>${weekTip(F)}</span></p>` : ''}
    <div class="${F.n < F.goal && !calm(today) ? 'grid2' : ''}">${F.n < F.goal && !calm(today) ? `<button class="tinted with-ic" data-action="days-open">${ic('calendar')}${tr('Mes jours')}</button>` : ''}<button class="tinted block" data-action="week-seen" data-ws="${ws}">${tr('Vu')}</button></div></div>`;
}
/** Le programme en place vient-il de Forme (profil, « Refaire mon programme ») ? Recopié, choisi tout prêt ou fait à la main : non. */
export function formeProg() {
  const R = S.templates.filter((t) => t.rotation); if (!R.length) return false;
  // seulement un programme construit par Forme : « L'adapter » remplaçait un programme recopié ou choisi (Force de base : 2 séances qui alternent, c'est voulu)
  const G = new Set(buildProgram(profileOf()).map((t) => t.name)); if ((S.settings.profile as any)?.own || !R.every((t) => G.has(t.name))) return false;
  if (PROGS.some((P) => R.every((t) => P.s.some(([n, l]) => n === t.name && l.filter((x) => t.exercises.some((e) => norm(e.name) === norm(x.split('|')[0]))).length * 2 > l.length)))) return false;
  return true;
}
/** v0.10.263 · changer le nombre de séances change l'objectif, pas le programme : le dire, et proposer de l'adapter. true : proposé. */
export function askAdapt() {
  const n = S.settings.perWeek || 3, m = S.templates.filter((t) => t.rotation).length; if (!m || m === n || !formeProg()) return false;
  toast(tr(pl(m) ? 'Objectif : {n} par semaine. Ton programme garde {m} séances.' : 'Objectif : {n} par semaine. Ton programme garde {m} séance.', { n, m }), () => openRhythm(), tr('L\'adapter')); return true;
}
export const ACTIONS_DAY: Record<string, (el: any) => any> = {
  'goal-fit': (el) => {
    const n = +el.dataset.n, was = JSON.stringify([S.settings.perWeek, S.settings.perWeekLog || null]); if (!(n >= 2 && n <= 7)) return;
    setPerWeek(n); S.settings.goalAsk = dk(); save(); buzz(10); render();
    toast(tr('Objectif : {n} par semaine', { n }), () => { const [p, l] = JSON.parse(was); S.settings.perWeek = p; if (l) S.settings.perWeekLog = l; else delete S.settings.perWeekLog; delete S.settings.goalAsk; save(); render(); });
  },
  'goal-keep': () => { S.settings.goalAsk = dk(); save(); buzz(8); render(); toast(tr('On garde {n}. Une séance à la fois', { n: perWeekOf() })); },
  'days-open': (el) => { UI.daysRm = !!el?.dataset?.rm; openDays(); },
  'days-rm': () => { UI.daysRm = !UI.daysRm; buzz(6); daysAgain('[data-action="days-rm"]'); },
  'days-keep': () => { const c: any = remindCfg(); c.picked = true; save(); buzz(10); render(); daysAgain(); },
  // v0.10.276 : l'heure habituelle des séances plutôt que 18 h pour tout le monde
  'days-ics': () => { const h = remindTime(); (remindCfg() as any).time = h; ACTIONS['remind-ics'](); daysAgain('[data-action="days-ics"]'); },
  'day-pick': (el) => { const c = remindCfg(), d = +el.dataset.d, cur = myDays() || []; c.days = cur.includes(d) ? cur.filter((x) => x !== d) : [...cur, d].sort(); c.picked = c.days.length > 0; save(); buzz(8); render(); daysAgain(`[data-action="day-pick"][data-d="${d}"]`); },
  'days-goal': (el) => { setPerWeek(+el.dataset.n); save(); buzz(10); render(); openDays(); if (!askAdapt()) toast(tr('Objectif : {n} par semaine', { n: S.settings.perWeek })); },
  'days-away': () => openChoices(tr('Je pars quelques jours'), [{ action: 'days-pause', html: `<b>${tr('Mettre ma série en pause')}</b><span class="small muted">${tr('Aucune semaine ne compte contre toi jusqu\'à ta prochaine séance. Après dix jours sans séance, l\'app allège tes charges au retour, puis te fait remonter vite.')}</span>` }]),
  'days-pause': () => { if (!pauseSet(true)) { toast(tr('Plus de pause disponible : 4 semaines sur 12 mois au plus')); return; } save(); buzz(10); closeSheet(); render(); toast(tr('Série en pause. Bonnes vacances !')); },
  'days-back': () => { pauseSet(false); save(); buzz(10); closeSheet(); render(); toast(tr('Pause terminée : bon retour !')); },
  'days-auto': () => { const c = remindCfg(); c.picked = false; save(); closeSheet(); render(); toast(tr('L\'app décide d\'après ta récupération')); },
  'week-seen': (el) => { S.settings.weekSeen = el.dataset.ws; UI.weekOpen = false; save(); buzz(8); render(); },
  'recap-week': (el) => { UI.recapW = Math.min(0, (UI.recapW || 0) + +el.dataset.d); buzz(6); render(); },
};
