import { neighborLift, suggestWeight } from './plan.ts';
import { nf, pl, tr } from './i18n.ts';
import { S, U, UI, catalogOf, esc, fmtDate, fmtDur, kg, norm, round1, timed, tplById } from './core.ts';
import { exHistory, setsOfResult } from './progress.ts';
import { lastResult, loadTxt, max1, sugFor } from './session.ts';
import { fmtTons, sessionVolume } from './stats.ts';
import { ic } from './ui.ts';

/* Forme · live.ts (v0.10.235) : ce qui aide pendant et juste après la séance.
   - la dernière fois, série par série, et pourquoi la charge du jour est celle-là ;
   - − et + sur les reps de la série en cours (9 au lieu de 10 : deux appuis) ;
   - la meilleure série signalée au moment où elle tombe ;
   - le temps de repos réglé en séance, retenu ;
   - la séance comparée à la précédente. */

const unit = (name) => (timed(name) ? 's' : 'reps');
/** Charges différentes d'une série à l'autre ? Alors elles s'écrivent dans la liste. */
const mixed = (r) => setsOfResult(r).some((x) => (x.w || null) !== (r.w || null));
/** Séries d'un résultat en court : « 3 × 10 », « 10 · 8 · 6 » si elles diffèrent, « 10 · 10 à 60 · 7 à 62,5 kg » si la charge change. */
export function setsShort(r) {
  const s = setsOfResult(r); if (!s.length) return '';
  const w = r.w || null, same = s.every((x) => x.reps === s[0].reps && (x.w || null) === w);
  if (same) return `${s.length} × ${s[0].reps}`;
  if (!mixed(r)) return s.map((x) => x.reps).join(' · ');
  const bw = !!catalogOf(r.name)?.bw, out = [];
  s.forEach((x, i) => { const end = s[i + 1]?.w !== x.w; out.push(`${x.reps}${end ? ` ${tr('à')} ${bw ? loadTxt(x.w, true) || tr('poids du corps') : `${kg(x.w || 0)}${i === s.length - 1 ? ` ${U()}` : ''}`}` : ''}`); });
  return out.join(' · ');
}
/** La même chose avec la charge : « 10 · 8 · 6 à 40 kg », « 3 × 12 reps ». */
export function setsLine(r) { const w = loadTxt(r.w, !!catalogOf(r.name)?.bw); return `${setsShort(r)}${mixed(r) ? '' : w ? ` ${tr('à')} ${w}` : ` ${unit(r.name)}`}`; }
/** « Dernière fois : 10 · 8 · 6 à 40 kg · 14 déc. » */
export function lastLine(name) {
  const r = lastResult(name); if (!r) return '';
  return `${tr('Dernière fois')}${tr(' :')} ${setsLine({ ...r, name })} · ${fmtDate(r.date, { day: 'numeric', month: 'short' })}`;
}
/** Pourquoi cette charge aujourd'hui ? Seulement si elle vient bien de la dernière séance : ni changée à la main, ni allégée, ni d'un cycle. */
export function whyLine(it) {
  const a = S.active, r: any = lastResult(it.name); if (!a || !r?.next || it.outcome || it.cz?.length || it.orig || it.back || it.gap || it.pz || it.pre || a.soft || a.deload || a.recov || a.back || a.reset) return null;
  const x = tplById(a.tplId)?.exercises?.find((e) => norm(e.name) === norm(it.name)); if (!x || x.w !== it.w || x.reps !== it.reps) return null;
  // le programme vaut exactement ce que l'app avait calculé à la dernière séance ; sinon il a été réglé à la main, refait, ou vient d'une autre séance (lourd et léger)
  if (!Array.isArray(r.nx) || (r.nx[0] ?? null) !== (x.w ?? null) || r.nx[1] !== x.reps || (r.outcome === 'fail') !== ['deload', 'retry', 'gentle'].includes(r.next) && r.next !== 'calib') return null;
  const s = timed(it.name), dw = (it.w || 0) - (r.w || 0), dr = it.reps - (r.outcome === 'easy' ? r.actual ?? r.reps : r.reps), bw = !!it.bw;
  if (r.next === 'weight' && dw > 0) return { up: true, t: tr(it.w <= 0 ? 'Tout est passé : moins d\'aide aujourd\'hui' : s ? 'Tout est passé : +{d}' : 'Tout est passé : +{d}, on repart à {n} reps', { d: `${kg(round1(dw * 100) / 100)} ${U()}`, n: it.reps }) };
  if ((r.next === 'reps' || r.next === 'range') && !dw && dr > 0) return { up: true, t: s ? tr('Réussi : {n} s de plus aujourd\'hui', { n: dr }) : tr(pl(dr) ? 'Réussi : {n} reps de plus par série aujourd\'hui' : 'Réussi : une rep de plus par série aujourd\'hui', { n: dr }) };
  if (r.next === 'deload' && (dw < 0 || (!dw && dr < 0))) return { t: tr(dw < 0 && !bw ? 'Raté deux fois : on allège pour mieux repartir' : 'Raté deux fois : un peu moins aujourd\'hui pour mieux repartir') };
  if (r.next === 'retry' && !dw && !dr) return { t: tr('Raté la dernière fois : on retente la même chose') };
  if (r.next === 'limit' && !dw) return { t: tr('C\'était tout juste : on refait pareil avant de monter') };
  if (r.next === 'calib' && dw) return { t: tr('Charge recalée sur ta première séance') };
  return null;
}
/** v0.10.246 · Les cas où la charge ne vient pas de la dernière séance : cycle, rattrapage, réglage. La raison manquait justement quand la charge surprenait. */
export function ctxLine(it): { up?: boolean; t: string } | null {
  const a = S.active; if (!a || it.outcome || it.orig || it.back || it.gap || a.soft || a.deload || a.recov || a.back || a.reset) return null;
  if (it.pz) return { t: tr('Ton cycle : {n} reps, {r} gardées en réserve', { n: it.reps, r: it.prir ?? 2 }) };
  if (it.pre > it.w) return { up: true, t: tr('On remonte vers {w}, ta charge d\'avant', { w: `${kg(it.pre)} ${U()}` }) };
  const r: any = lastResult(it.name); if (r && Array.isArray(r.nx) && it.w > 0 && (r.nx[0] ?? null) !== it.w) return { t: tr('Charge réglée depuis la dernière fois') };
  return null;
}
export function lastHTML(it) {
  const l = lastLine(it.name), w = whyLine(it) || ctxLine(it);
  // v0.10.247 : jamais fait, mais un exercice voisin est connu : dire d'où vient la charge proposée
  if (!l && it.w == null && !it.bw && !it.outcome) { const n = neighborLift(it.name), own = suggestWeight(it.name, undefined, undefined, it.reps, false); if (n && own !== sugFor(it)) return `<div class="ex-last">${ic('bulb')}<span>${tr('Charge proposée d\'après ton {x}', { x: `<b>${esc(tr(n.from))}</b>` })}</span></div>`; }
  return l ? `<div class="ex-last">${ic('history')}<span>${esc(l)}${w ? `<b class="${w.up ? 'up' : ''}">${esc(w.t)}</b>` : ''}</span></div>` : '';
}

/* ---------- − et + sur les reps de la série en cours ---------- */
/** Reps qui seront notées en touchant « Série terminée » (l'objectif, sauf si on les a changées pour CETTE série). */
export function repsNow(it, i) { const r = UI.rep; return r && r.id === S.active?.id && r.i === i && r.k === it.setsDone && norm(r.n) === norm(it.name) ? r.v : it.reps; }
export const canAdj = (it) => !it.outcome && it.setsDone < it.sets && !timed(it.name) && !(S.settings.advanced && it.tech === 'amrap' && it.setsDone === it.sets - 1);
export function repAdjHTML(it, i) {
  if (!canAdj(it)) return '';
  const v = repsNow(it, i);
  return `<div class="rep-adj ${v === it.reps ? '' : 'on'}" role="group" aria-label="${tr('Reps de cette série')}"><button data-action="rep-adj" data-i="${i}" data-d="-1" ${v <= 0 ? 'disabled' : ''} aria-label="${tr('Une rep de moins')}">${ic('minus')}</button><b>${v}<small>reps</small></b><button data-action="rep-adj" data-i="${i}" data-d="1" aria-label="${tr('Une rep de plus')}">${ic('plus')}</button></div>`;
}

/* ---------- Meilleure série ---------- */
const val = (l) => { const n = l.l != null ? Math.min(l.l, l.r) : l.reps || 0; return l.w > 0 ? { w: l.w, n, v: max1(l.w, n) } : { w: 0, n, v: 0 }; };
let BEFORE = { k: '', b: null as any };
/** La meilleure série d'avant cette séance : la plus forte estimée, ou le plus de reps sans charge. */
export function bestBefore(name) {
  const k = `${S.active?.id}|${norm(name)}|${S.sessions.length}|${U()}`;
  if (BEFORE.k !== k) {
    const all = exHistory(name).flatMap(({ r }) => (r.log?.length ? r.log.map((l) => ({ ...l, w: l.w ?? r.w })) : setsOfResult(r))).map(val).filter((x) => x.n > 0), w = all.filter((x) => x.v > 0), n = all.filter((x) => !x.w);
    BEFORE = { k, b: { w: w.sort((a, b) => b.v - a.v)[0] || null, n: n.sort((a, b) => b.n - a.n)[0] || null, any: all.length > 0 } };
  }
  return BEFORE.b;
}
/** La série du carnet qui bat tout ce qui précède : { k, x, was }, ou null. Rien en séance allégée, à la première fois, au chrono ou avec de l'assistance. */
export function bestNow(it, a = S.active) {
  if (!it?.log?.length || timed(it.name) || a?.soft || a?.deload || a?.recov || a?.back || a?.reset || it.log.some((l) => l?.w < 0)) return null;
  const B = bestBefore(it.name); if (!B.any) return null;
  const xs = it.log.map((l) => val({ ...l, w: l.w ?? 0 })), lifted = !it.bw && xs.some((x) => x.w > 0);
  if (!lifted && it.bw && xs.some((x) => x.w > 0)) return null;   // lesté : la formule ne verrait que le lest
  const was = lifted ? B.w : B.n; if (!was) return null;
  const k = xs.reduce((m, x, j) => ((lifted ? x.v > xs[m].v : x.n > xs[m].n) ? j : m), 0), x = xs[k];
  return (lifted ? x.v > was.v + 0.05 : x.n > was.n) ? { k, x, was } : null;
}
export const setTxt = (x) => (x.w > 0 ? tr(pl(x.n) ? '{n} reps à {w}' : '{n} rep à {w}', { n: x.n, w: `${kg(x.w)} ${U()}` }) : `${x.n} ${tr(pl(x.n) ? 'reps' : 'rep')}`);
export function bestHTML(it) {
  const b = bestNow(it); if (!b) return '';
  return `<div class="best-line">${ic('trophy', 'gold')}<span><b>${tr('Meilleure série : {a}', { a: setTxt(b.x) })}</b> <small>${tr('avant : {a}', { a: setTxt(b.was) })}</small></span></div>`;
}

/* ---------- Temps de repos réglé en séance ---------- */
/** Exercices dont le repos a été changé d'au moins 15 s pendant la séance. */
export const restChanges = (a) => (a?.items || []).filter((it) => it.rest0 && Math.abs(it.rest - it.rest0) >= 15 && it.outcome && it.outcome !== 'skip' && S.templates.some((t) => t.exercises?.some((x) => norm(x.name) === norm(it.name)))).map((it) => ({ name: it.name, from: it.rest0, to: it.rest, tpl: a.tplId, min: it.min ?? it.reps, max: it.max ?? it.reps }));
export function restsHTML(s) {
  if (!s.rests?.length) return '';
  return `<div class="card soft"><h2 style="margin-bottom:4px">${tr('Tes temps de repos')}</h2>${s.rests.map((r) => `<div class="list-item"><span class="grow">${esc(tr(r.name))}</span><span class="small muted">${fmtDur(r.from)} → <b style="color:var(--text)">${fmtDur(r.to)}</b></span></div>`).join('')}
    <button class="tinted block" data-action="rest-keep" style="margin-top:10px">${tr('Garder pour les prochaines séances')}</button></div>`;
}

/* ---------- Face à la séance précédente ---------- */
const plain = (s) => s && !s.cardio && s.results?.length && !s.soft && !s.short && !s.fast && !s.away && !s.deload && !s.back;   // v0.10.239 : raccourcie ou faite ailleurs : pas comparable
/** Compare aux mêmes exercices de la dernière séance du même nom ; null si l'une des deux était allégée. */
export function versus(s) {
  if (!plain(s)) return null;
  const i = S.sessions.indexOf(s), prev = S.sessions.slice(0, i < 0 ? S.sessions.length : i).reverse().find((x) => plain(x) && x.id !== s.id && ((s.tplId && x.tplId === s.tplId) || norm(x.name) === norm(s.name)));
  if (!prev) return null;
  const did = (x) => new Map<string, any>(x.results.filter((r) => r.outcome && r.outcome !== 'skip').map((r) => [norm(r.name), r])), A = did(prev), B = did(s), both = [...B.keys()].filter((k) => A.has(k));
  if (!both.length) return null;
  const vol = (M) => sessionVolume({ results: both.map((k) => M.get(k)) }), rows = [];
  for (const k of both) {
    const a = A.get(k), b = B.get(k), t = (r) => setsShort(r), sum = (r) => setsOfResult(r).reduce((n, x) => n + x.reps * (x.w > 0 ? x.w : 1), 0), bw = !!catalogOf(b.name)?.bw, top = (r) => Math.max(...setsOfResult(r).map((x) => (bw || !(x.w > 0) ? (U() === 'lb' ? 220 : 100) + (x.w || 0) : x.w) * (1 + x.reps / 30)));   // au poids du corps : lest et assistance sur la même échelle
    const w = (a.w || 0) !== (b.w || 0), lt = (r) => (w && !mixed(r) ? ` ${tr('à')} ${loadTxt(r.w, bw) || tr('poids du corps')}` : '');
    if (t(a) === t(b) && !w) continue;
    const d = top(b) - top(a), dir = Math.abs(d) > 0.05 ? Math.sign(d) : Math.sign(sum(b) - sum(a));
    rows.push({ name: b.name, from: t(a) + lt(a), to: t(b) + lt(b), dir });
  }
  return { date: prev.date, id: prev.id, dv: vol(B) - vol(A), dt: Math.round(((s.duration || 0) - (prev.duration || 0)) / 60), rows: rows.sort((x, y) => y.dir - x.dir), n: both.length };
}
/** « +320 kg · 4 min de moins » */
export function versusTxt(v) {
  const out = [];
  if (Math.abs(v.dv) >= 1) out.push(`${v.dv > 0 ? '+' : '−'}${fmtTons(Math.abs(v.dv))}`);
  if (v.dt && Math.abs(v.dt) < 180) out.push(tr(v.dt < 0 ? '{n} min de moins' : '{n} min de plus', { n: nf(Math.abs(v.dt)) }));
  return out.join(' · ') || (v.rows.length ? '' : tr('la même chose, au kilo près'));
}
export function versusHTML(s) {
  const v = versus(s); if (!v) return '';
  return `<div class="card versus"><h2 style="margin-bottom:2px">${tr('Face au {d}', { d: fmtDate(v.date, { day: 'numeric', month: 'long' }) })}</h2><p class="small muted" style="margin-bottom:4px">${versusTxt(v)}${v.rows.length ? '' : ` · ${tr('mêmes séries, mêmes charges')}`}</p>
    ${v.rows.slice(0, 8).map((r) => `<div class="vs-row ${r.dir > 0 ? 'is-up' : ''}"><b>${esc(tr(r.name))}</b><span>${esc(r.from)} → <i>${esc(r.to)}</i>${r.dir > 0 ? ic('up') : ''}</span></div>`).join('')}</div>`;
}
/** Une ligne, dans le détail d'une ancienne séance. */
export const versusLine = (s) => { const v = versus(s); return v ? `<p class="small muted center vs-line">${tr('Face au {d}', { d: fmtDate(v.date, { day: 'numeric', month: 'long' }) })}${tr(' :')} ${versusTxt(v) || tr(pl(v.rows.length) ? '{n} exercices ont changé' : '{n} exercice a changé', { n: v.rows.length })}</p>` : ''; };
