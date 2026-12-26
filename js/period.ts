import { plusTag } from './plusui.ts';
import { pl, tr } from './i18n.ts';
import { $, S, U, addDays, catalogOf, daysBetween, dk, esc, fmtDate, kg, norm, round1, save, weekStart } from './core.ts';
import { lost, mamaSoft, pregInfo } from './mama.ts';
import { plusAsk, plusOn } from './plus.ts';
import { render } from './render.ts';
import { offAt, offLast } from './offapp.ts';
import { comeback, cutOf, e1rm, lastReal, offOk, roundTo, sessionEnd, snapLoad } from './session.ts';
import { buzz, closeSheet, ic, showSheet, toast } from './ui.ts';
/* =========================================================
   v0.9.45 · Cycles de 8 ou 12 semaines (mode avancé) : la périodisation par blocs.
   · Volume (3 semaines) : séries longues, en haut de fourchette.
   · Force (3 semaines) : séries courtes, plus lourdes.
   · Pic (3 semaines, cycle de 12) : très peu de reps, au plus lourd.
   · Après chaque bloc, une semaine de décharge (celle de la v0.9.37 : une série de moins, charges à 90 %).
   Dans un bloc, les reps en réserve visées baissent de semaine en semaine (3, 2 puis 1) : la charge monte.
   Seuls les exercices de base (poussées, tirages, squats, charnières, fentes) suivent le cycle ; l'isolation
   garde sa progression habituelle. La charge vient de la force estimée (1 rep) des 4 dernières semaines,
   reps en réserve comprises : si tu en gardes plus que prévu, la suite monte.
   ========================================================= */

export const PZ_PHASES = {
  vol: { n: 'Volume', s: 'séries longues, en haut de fourchette', c: 'p-vol' },
  force: { n: 'Force', s: 'séries courtes, plus lourdes', c: 'p-force' },
  pic: { n: 'Pic', s: 'très peu de reps, au plus lourd', c: 'p-pic' },
  dl: { n: 'Décharge', s: 'une série de moins, charges à 90 %', c: 'p-dl' },
};
export const PLAN = {
  8: ['vol', 'vol', 'vol', 'dl', 'force', 'force', 'force', 'dl'],
  12: ['vol', 'vol', 'vol', 'dl', 'force', 'force', 'force', 'dl', 'pic', 'pic', 'pic', 'dl'],
};
export const RIR_WAVE = [3, 2, 1];
const BASE = ['hpush', 'vpush', 'hpull', 'vpull', 'squat', 'hinge', 'lunge'];
/** Exercice de base : il suit le cycle (l'isolation et le gainage gardent leur progression). */
export const inPeriod = (x) => !x.bw && x.w > 0 && x.prog !== 'manual' && BASE.includes(catalogOf(x.name)?.pattern);

/** Où en est le cycle : semaine (0…), bloc, semaine dans le bloc ; null sans cycle ou une fois fini. */
/** v0.10.156 · cycle lisible : 8 ou 12 semaines et une vraie date (une sauvegarde abîmée faisait planter Accueil et Réglages). */
const periodOk = (p) => !!(p && PLAN[p.len] && typeof p.start === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(p.start) && !isNaN(+new Date(p.start)));
/** v0.10.318 : de retour après une pause, la semaine est celle où l'on s'était arrêté. periodShift recale ensuite tout le cycle dessus. */
export function periodAt(today = dk()) {
  const p = S.settings.period;
  if (!periodOk(p) || !S.settings.advanced) return null;
  if (pregInfo(today) || mamaSoft(today)) return null;   // v0.9.89 : grossesse, post-partum : pas de blocs de force (charges gardées)
  const n = lagOf(today), at = weekAt(addDays(today, -7 * n));
  return at && n ? { ...at, end: addDays(at.end, 7 * n) } : at;
}
/** Jours que le cycle n'a pas vécus : depuis le dernier jour d'entraînement (vrai, ou noté sans l'app) d'avant un trou de 10 jours ou plus. 0 : aucun, ou déjà recalé (off).
    Des séances notées sans trou laissent le cycle avancer, mais jamais jusqu'à « terminé » : il attend sur sa dernière semaine. */
export function awayDays(today = dk()) {
  const p: any = S.settings.period, last = lastReal(today); if (!periodOk(p) || !last || !weekAt(last)) return 0;
  const c = cutOf(today), N = [...new Set(offOk(last, today).filter((d) => d > last))], D = [last, ...N, ...(N.includes(today) ? [] : [today])];
  const i = D.findIndex((d, k) => k > 0 && daysBetween(D[k - 1], d) >= 10 && (N.includes(d) || !!c)), at = i > 0 && weekAt(D[i - 1]) ? D[i - 1] : '';
  if (at) return p.off === at ? 0 : daysBetween(at, today);
  return N.length && weekAt(last).wi < p.len - 1 ? 7 * Math.max(0, Math.floor(daysBetween(p.start, weekStart(today)) / 7) - p.len + 1) : 0;
}
const lagOf = (today) => { const n = awayDays(today); return n ? Math.round(daysBetween(weekStart(addDays(today, -n)), weekStart(today)) / 7) : 0; };
function weekAt(today) {
  const p: any = S.settings.period, wi = Math.floor(daysBetween(p.start, weekStart(today)) / 7);
  if (wi < 0 || wi >= p.len) return null;
  const plan = PLAN[p.len], ph = plan[wi];
  let k = 0; while (wi - k - 1 >= 0 && plan[wi - k - 1] === ph) k++;
  return { wi, ph, k, len: p.len, plan, end: addDays(p.start, p.len * 7 - 1) };
}
/** v0.10.246 · Retour après une absence : le cycle reprend où il s'était arrêté, au lieu de tomber sur sa semaine légère juste après les vacances. */
export function periodShift(days, today = dk()) {
  const p: any = S.settings.period, last = addDays(today, -days), n = Math.round(daysBetween(weekStart(last), weekStart(today)) / 7);   // semaines civiles franchies
  // off : absence déjà prise en compte (séance de retour supprimée puis refaite) ; from : le vrai début, pour le bilan
  if (days < 7 || n < 1 || p?.off === last || !periodAt(last)) return;
  p.from ??= p.start; p.start = addDays(p.start, 7 * n); p.off = last;
}
/** Le cycle est fini (et pas encore refermé) : on montre le bilan. */
export const periodDone = (today = dk()) => { const p = S.settings.period; if (!periodOk(p) || !S.settings.advanced) return false; return weekStart(today) >= addDays(p.start, 7 * (p.len + lagOf(today))); };

/** Force estimée d'une séance, reps en réserve comprises (notées, ou visées par le cycle). */
export function perfE(r) {
  if (!r || !r.outcome || r.outcome === 'skip') return null;
  const pr = r.outcome === 'fail' ? 0 : r.prir ?? 0;   // v0.10.232 : raté = rien en réserve (le cycle montait la charge séance ratée après séance ratée)
  const add = (l) => l.rir ?? pr;
  if (r.log?.length) { const b = Math.max(...r.log.map((l) => (l.w > 0 ? l.w * (1 + ((l.l != null ? Math.min(l.l, l.r) : l.reps) + add(l)) / 30) : 0))); return b ? round1(b) : null; }
  return r.w > 0 ? round1(r.w * (1 + ((r.outcome === 'easy' || r.outcome === 'fail' ? r.actual ?? r.reps : r.reps) + pr) / 30)) : e1rm(r);
}
/** Force de référence : la meilleure des 4 dernières semaines, sinon celle que donne la charge du programme (2 reps en réserve). */
export function periodE(x, today = dk()) {
  let best = null; const o = offLast(x.name);   // v0.10.318 : charge notée sans l'app : c'est elle qui dit la force, jusqu'à la séance suivante
  for (const s of S.sessions) if (s.date >= addDays(today, -28) && (!o || sessionEnd(s) > offAt(o, x.name))) for (const r of s.results) if (norm(r.name) === norm(x.name)) { const v = perfE(r); if (v) best = Math.max(best ?? 0, v); }
  return best ?? (x.w > 0 ? round1(x.w * (1 + ((x.reps || 8) + 2) / 30)) : null);
}
/** Reps visées selon le bloc, d'après la fourchette de l'exercice. */
export function phaseReps(ph, x) {
  const lo = x.min ?? x.reps, hi = x.max ?? x.reps;
  const force = Math.max(3, Math.min(lo, x.reps - 2));
  return ph === 'vol' ? Math.max(hi, x.reps + 2) : ph === 'force' ? force : Math.max(2, force - 2);
}
/** Ce que le cycle prescrit pour un exercice de la séance (ou null : il garde sa prescription). */
export function periodItem(x, at = periodAt()) {
  if (!at || at.ph === 'dl' || !inPeriod(x) || x.pre > x.w) return null;   // v0.10.246 : tant qu'on remonte après une coupure, la charge allégée fait foi (le cycle demandait plus lourd qu'avant les vacances)
  const E = periodE(x), inc = x.inc || 2.5;
  if (!E) return null;
  const rir = RIR_WAVE[Math.min(at.k, 2)], reps = phaseReps(at.ph, x);
  // bornée autour de la charge habituelle (75 à 115 %) : le cycle change le style de travail, pas d'un coup la charge
  const w = Math.min(roundTo(x.w * 1.15, inc), Math.max(roundTo(x.w * 0.75, inc), roundTo(E / (1 + (reps + rir) / 30), inc)));
  return { pz: at.ph, prir: rir, base: x.w, br: x.reps, reps, w: Math.max(inc, snapLoad(x, w)) };
}
/** Après la séance : la charge du programme suit la force (au plus 2 paliers d'un coup, jamais en dessous). */
export function periodNext(it) {
  if (it.base == null || !it.br) return it.w;   // exercice remplacé en cours de cycle : rien à suivre
  const E = Math.max(periodE(it) || 0, perfE({ ...it, outcome: it.outcome }) || 0), inc = it.inc || 2.5;
  const w = roundTo(E / (1 + (it.br + 2) / 30), inc);
  return Math.max(it.base, snapLoad(it, Math.min(it.base + 2 * inc, w)));
}

/** Ligne de la carte « Prochaine séance ». */
export function periodHero(today = dk()) {
  const at = periodAt(today);
  if (at && comeback(today)) return '';   // séance de reprise allégée : le cycle reprend après elle
  if (periodDone(today)) return `<button class="rec-note period-note" data-action="period-open">${ic('trophy')}<span class="grow">${tr('<b>Cycle de {n} semaines terminé</b> : vois ton bilan', { n: S.settings.period.len })}</span>${ic('chevR', 'go-ic')}</button>`;
  if (!at) return '';
  const P = PZ_PHASES[at.ph];
  return `<button class="rec-note period-note ${P.c}" data-action="period-open">${ic('activity')}<span class="grow"><b>${tr('Semaine {w} sur {n}', { w: at.wi + 1, n: at.len })} · ${tr(P.n)}</b>${tr(' :')} ${at.ph === 'dl' ? tr(P.s) : tr(pl(RIR_WAVE[Math.min(at.k, 2)]) ? '{s}, garde {r} reps en réserve' : '{s}, garde {r} rep en réserve', { s: tr(P.s), r: RIR_WAVE[Math.min(at.k, 2)] })}</span>${ic('chevR', 'go-ic')}</button>`;
}
/** Note en tête de séance. */
export function periodNote(a) {
  if (!a.items.some((it) => it.pz)) return '';
  const P = PZ_PHASES[a.items.find((it) => it.pz).pz], r = a.items.find((it) => it.pz).prir;
  return `<p class="soft-note period-sn">${ic('activity')}<span>${tr('Bloc {b} : sur les exercices de base, arrête-toi quand il t\'en reste {r} (tu pourrais en faire {r} de plus). Note-le d\'un appui : la suite s\'ajuste.', { b: tr(P.n), r })}</span></p>`;
}
/** Repère sous un exercice du cycle. */
export const periodHint = (it) => (it.pz && !it.setsDone && !it.outcome ? `<div class="tech-line period-line">${ic('activity')}<span>${tr('Cycle : {n} reps, gardes-en <b>{r}</b> en réserve', { n: it.reps, r: it.prir })}${it.base ? ` · ${tr('charge habituelle {w}', { w: `${kg(it.base)} ${U()}` })}` : ''}</span></div>` : '');

/* ---------- Feuille du cycle ---------- */
export function openPeriod() {
  $('#sheet-title').textContent = tr('Cycle de progression');
  $('#sheet-body').innerHTML = periodHTML();
  showSheet();
}
const strip = (len, cur = -1) => `<div class="pz-strip n${len}">${PLAN[len].map((ph, i) => `<span class="${PZ_PHASES[ph].c} ${i === cur ? 'cur' : ''} ${i < cur ? 'past' : ''}" title="${tr('Semaine {n}', { n: i + 1 })} · ${tr(PZ_PHASES[ph].n)}"></span>`).join('')}</div>
  <div class="pz-legend">${[...new Set<any>(PLAN[len])].map((ph) => `<span><i class="${PZ_PHASES[ph].c}"></i>${tr(PZ_PHASES[ph].n)}</span>`).join('')}</div>`;
/** Bilan : force estimée des exercices de base au début du cycle et maintenant. */
export function periodReport() {
  const p = S.settings.period, end = addDays(p.start, p.len * 7 - 1);
  const names = [...new Set<any>(S.templates.flatMap((t) => (t.exercises || []).filter(inPeriod).map((x) => x.name)))];
  const best = (n, from, to) => { let b = null; for (const s of S.sessions) if (s.date >= from && s.date <= to) for (const r of s.results) if (norm(r.name) === norm(n)) { const v = perfE(r); if (v) b = Math.max(b ?? 0, v); } return b; };
  return names.map((n) => ({ n, a: best(n, addDays((p as any).from || p.start, -28), addDays((p as any).from || p.start, 6)), b: best(n, addDays(end, -13), end) })).filter((r) => r.a && r.b);
}
export function periodHTML() {
  const at = periodAt(), p = S.settings.period;
  if (periodDone()) {
    const rep = periodReport();
    return `<p class="small muted center" style="margin:2px 0 12px">${tr('Cycle de {n} semaines, du {a} au {b}', { n: p.len, a: fmtDate((p as any).from || p.start, { day: 'numeric', month: 'long' }), b: fmtDate(addDays(p.start, p.len * 7 - 1), { day: 'numeric', month: 'long' }) })}</p>
      ${strip(p.len, p.len)}
      <div class="section-label">${tr('Force estimée (1 rep)')}</div>
      ${rep.length ? `<div class="pz-rep">${rep.map((r) => { const d = round1(r.b - r.a); return `<div class="list-item"><span class="grow">${esc(r.n)}</span><span class="muted small">${kg(r.a)} →</span><b>${kg(r.b)} ${U()}</b><span class="pill ${d > 0 ? 'green' : ''}">${d >= 0 ? '+' : ''}${kg(d)}</span></div>`; }).join('')}</div>`
        : `<p class="small muted">${tr('Pas assez de séances notées au début et à la fin du cycle pour comparer.')}</p>`}
      <button class="primary block" data-action="pz-start" data-n="${p.len}" style="margin-top:14px">${tr('Enchaîner un nouveau cycle')}${plusTag('on-btn')}</button>
      <button class="plain block" data-action="period-stop">${tr(plusOn() ? 'Revenir à la progression habituelle' : 'Arrêter le cycle')}</button>`;
  }
  if (at) {
    return `<p class="small muted center" style="margin:2px 0 12px">${tr('Semaine {w} sur {n}', { w: at.wi + 1, n: at.len })} · ${tr('jusqu\'au {d}', { d: fmtDate(at.end, { day: 'numeric', month: 'long' }) })}</p>
      ${strip(at.len, at.wi)}
      <div class="pz-now ${PZ_PHASES[at.ph].c}"><b>${tr(PZ_PHASES[at.ph].n)}</b><span>${tr(PZ_PHASES[at.ph].s)}${at.ph === 'dl' ? '' : ` · ${tr(pl(RIR_WAVE[Math.min(at.k, 2)]) ? 'garde {r} reps en réserve' : 'garde {r} rep en réserve', { r: RIR_WAVE[Math.min(at.k, 2)] })}`}</span></div>
      ${howHTML()}
      <button class="plain block danger-text" data-action="period-stop" style="margin-top:10px">${tr('Arrêter le cycle')}</button>`;
  }
  // v0.10.311 : enceinte ou en reprise, un cycle ne ferait rien : on ne propose ni de le lancer, ni Forme+ pour ça
  if (!periodOk(p) && (pregInfo() || mamaSoft())) return `<p class="note info">${tr(pregInfo() ? 'Pas de cycle pendant la grossesse : tes charges restent stables. Tu pourras en lancer un après ta reprise.' : 'Pas de cycle pendant la reprise : tes charges remontent d\'abord, en douceur. Tu pourras en lancer un après.')}</p>`;
  // v0.10.180 : cycle lancé en fin de semaine (il démarre lundi) ou mis en pause par une grossesse : la feuille le montre et permet de l'arrêter, au lieu de reproposer d'en lancer un (qui écrasait le premier)
  if (periodOk(p)) {
    const paused = pregInfo() || mamaSoft();
    return `<p class="small muted center" style="margin:2px 0 12px">${paused ? tr(lost() ? 'En pause pendant la reprise' : 'En pause pendant la grossesse et le post-partum') : tr('Démarre le {d}', { d: fmtDate(p.start, { weekday: 'long', day: 'numeric', month: 'long' }) })} · ${tr('{n} semaines', { n: p.len })}</p>
      ${strip(p.len)}
      ${howHTML()}
      <button class="plain block danger-text" data-action="period-stop" style="margin-top:10px">${tr('Arrêter le cycle')}</button>`;
  }
  return `<p class="small muted" style="margin:2px 0 12px">${tr('Au lieu de monter un peu à chaque séance, le programme avance par blocs de 3 semaines, chacun suivi d\'une semaine plus légère. Pour les personnes expérimentées qui stagnent avec la progression habituelle.')}${S.settings.advanced ? '' : ` ${tr('Le lancer active aussi le mode avancé, dans Réglages.')}`}</p>
    <button class="block choice" data-action="pz-start" data-n="8"><b>${tr('{n} semaines', { n: 8 })}${plusTag()}</b><span class="small muted">${tr('Volume puis Force')}</span>${strip(8)}</button>
    <button class="block choice" data-action="pz-start" data-n="12"><b>${tr('{n} semaines', { n: 12 })}${plusTag()}</b><span class="small muted">${tr('Volume, Force puis Pic')}</span>${strip(12)}</button>
    ${howHTML()}`;
}
const howHTML = () => `<details class="feel-more pz-how"><summary>${tr('Comment ça marche')}</summary>
  <p class="small">${tr('Dans un bloc, les reps en réserve visées baissent chaque semaine (3, 2 puis 1) : la charge monte un peu. Seuls les exercices de base (développés, tirages, squats, soulevés, fentes) suivent le cycle ; l\'isolation garde sa progression habituelle.')}</p>
  <p class="small">${tr('La charge vient de ta force estimée des 4 dernières semaines. Note les reps qu\'il te restait (un appui après chaque série) : si tu en gardes plus que prévu, la suite monte.')}</p>
  <p class="small">${tr('Le cycle commence lundi prochain s\'il est lancé en fin de semaine, sinon cette semaine. À la fin, un bilan compare ta force au début et à la fin.')}</p></details>`;

export const ACTIONS_PERIOD = {
  'period-open': () => openPeriod(),
  // v0.10.156 : nom à part (« period-start » est le bouton « J'ai mes règles » du cycle, qui le remplaçait)
  'pz-start': (el) => plusAsk('cycle', () => {   // v0.10.311 : un nouveau cycle est dans Forme+ ; celui qui est lancé va à son terme
    const n = +el.dataset.n, today = dk(), ws = weekStart(today);
    const start = daysBetween(ws, today) >= 4 ? addDays(ws, 7) : ws;   // vendredi ou plus tard : on démarre lundi prochain
    S.settings.period = { start, len: n };
    S.settings.advanced = true;   // le cycle vit dans le mode avancé (periodAt) : ouvert depuis Forme+ sans ce mode, il se lançait sans rien changer
    delete S.settings.deload?.snooze;
    save(); buzz(10); closeSheet(); render();
    toast(start > today ? tr('Cycle de {n} semaines : il démarre lundi', { n }) : tr('Cycle de {n} semaines lancé : bloc Volume', { n }));
  }),
  'period-stop': () => { delete S.settings.period; save(); buzz(8); closeSheet(); render(); toast(tr(plusOn() ? 'Progression habituelle' : 'Cycle arrêté : tes charges restent')); },
};
