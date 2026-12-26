import { mamaMode } from './mama.ts';
import { plusOn } from './plus.ts';
import { neighborLift, suggestWeight } from './plan.ts';
import { nf, pl, tr } from './i18n.ts';
import { offWhy } from './offapp.ts';
import { S, U, UI, catalogOf, esc, fmtDate, fmtDur, kg, norm, round1, timed, topW, tplById, ld, neckEx } from './core.ts';
import { exHistory, setsOfResult } from './progress.ts';
import { easedDay, lastResult, loadTxt, max1, sugFor, lastFor } from './session.ts';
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
  s.forEach((x, i) => { const end = s[i + 1]?.w !== x.w; out.push(`${x.reps}${end ? ` ${tr('à')} ${bw ? loadTxt(x.w, true) || tr('poids du corps') : `${ld(x.w || 0)}${i === s.length - 1 ? ` ${U()}` : ''}`}` : ''}`); });
  return out.join(' · ');
}
/** La même chose avec la charge : « 10 · 8 · 6 à 40 kg », « 3 × 12 reps ». */
export function setsLine(r) { const w = loadTxt(r.w, !!catalogOf(r.name)?.bw); return `${setsShort(r)}${mixed(r) ? '' : w ? ` ${tr('à')} ${w}` : ` ${unit(r.name)}`}`; }
/** « Dernière fois : 10 · 8 · 6 à 40 kg · 14 déc. » */
export function lastLine(name, r: any = lastResult(name)) {
  if (!r) return '';
  return `${tr('Dernière fois')}${tr(' :')} ${setsLine({ ...r, name })} · ${fmtDate(r.date, { day: 'numeric', month: 'short' })}`;
}
/** v0.10.285 · L'exercice du programme derrière celui de la séance (it.slot : s'il y est deux fois), et sa dernière fois à lui (lourd et léger : pas celle de l'autre jour). */
const homeOf = (it) => { const L = (it.orig ? [] : tplById(S.active?.tplId)?.exercises || []).filter((e) => norm(e.name) === norm(it.name)); return L.find((e) => e.id === it.slot) || L[0] || null; };
export const lastHere = (it) => { const x = homeOf(it); return (x && lastFor(tplById(S.active.tplId), x)) || lastResult(it.name); };
/** Les raisons dites en séance, lues aussi par l'aperçu de Forme+ (plusoffer.ts) : le même texte aux deux endroits. w : la nouvelle charge ; d : ce qui s'ajoute ; n : les reps ; s : exercice tenu, en secondes. */
export const riseTxt = (w: number, d: number, n: number, s = false) => tr(w <= 0 ? 'Tout est passé : moins d\'aide aujourd\'hui' : s ? 'Tout est passé : +{d}' : 'Tout est passé : +{d}, on repart à {n} reps', { d: `${kg(round1(d * 100) / 100)} ${U()}`, n });
export const moreTxt = (n: number, s = false) => (s ? tr('Réussi : {n} s de plus aujourd\'hui', { n }) : tr(pl(n) ? 'Réussi : {n} reps de plus par série aujourd\'hui' : 'Réussi : une rep de plus par série aujourd\'hui', { n }));
export const ownTxt = (w: number | null, bw = false, s = false) => tr(w > 0 && !bw ? 'Réussi. Pour monter, touche la charge' : s ? 'Réussi. Tiens un peu plus si tu peux' : 'Réussi. Fais une rep de plus si tu peux');
/** Pourquoi cette charge aujourd'hui ? Seulement si elle vient bien de la dernière séance : ni changée à la main, ni allégée, ni d'un cycle. */
export function whyLine(it) {
  const a = S.active, r: any = lastHere(it); if (!a || !r?.next || it.outcome || it.cz?.length || it.orig || it.back || it.gap || it.pz || it.pre || a.soft || a.deload || a.recov || a.back || a.reset) return null;
  const x = homeOf(it); if (!x || x.w !== it.w || x.reps !== it.reps) return null;
  // le programme vaut exactement ce que l'app avait calculé à la dernière séance ; sinon il a été réglé à la main, refait, ou vient d'une autre séance (lourd et léger)
  if (!Array.isArray(r.nx) || (r.nx[0] ?? null) !== (x.w ?? null) || r.nx[1] !== x.reps || (r.outcome === 'fail') !== ['deload', 'retry', 'gentle'].includes(r.next) && r.next !== 'calib') return null;
  const s = timed(it.name), dw = (it.w || 0) - (r.w || 0), dr = it.reps - (r.outcome === 'easy' ? r.actual ?? r.reps : r.reps), bw = !!it.bw;
  if (r.next === 'weight' && dw > 0) return { up: true, t: riseTxt(it.w || 0, dw, it.reps, s) };
  if ((r.next === 'reps' || r.next === 'range') && !dw && dr > 0) return { up: true, t: moreTxt(dr, s) };
  if (r.next === 'deload' && (dw < 0 || (!dw && dr < 0))) return { t: tr(!plusOn() ? 'Moins que prévu deux fois : on allège aujourd\'hui' : dw < 0 && !bw ? 'Moins que prévu deux fois : on allège pour mieux repartir' : 'Moins que prévu deux fois : un peu plus facile aujourd\'hui, pour mieux repartir') };
  // v0.10.315 · sans Forme+, rien ne monte tout seul : ce qui a été réussi, et le geste pour monter soi-même
  // enceinte, après une naissance, malade, en reprise ou en semaine légère : aucune invitation à monter
  if (r.next === 'own' && !dw && r.rise) return plusOn() || easedDay() || mamaMode(a.date) || neckEx(it.name) ? null : { t: ownTxt(it.w, bw, s) };
  if (r.next === 'retry' && !dw && !dr) return { t: tr('Moins que prévu la dernière fois : on retente la même chose') };
  if (r.next === 'limit' && !dw) return { t: tr('C\'était tout juste : on refait pareil avant de monter') };
  if (r.next === 'calib' && dw) return { t: tr('Charge recalée sur ta première séance') };
  return null;
}
/** v0.10.246 · Les cas où la charge ne vient pas de la dernière séance : cycle, rattrapage, réglage. La raison manquait justement quand la charge surprenait. */
export function ctxLine(it): { up?: boolean; t: string } | null {
  const a = S.active; if (!a || it.outcome || it.orig || it.back || it.gap || a.soft || a.deload || a.recov || a.back || a.reset) return null;
  if (it.kp && it.w === it.w0) return { t: tr('Comme la dernière fois : la hausse attend') };   // v0.10.318 : charges gardées après une pause (doneLast)
  if (it.pz) return { t: tr('Ton cycle : {n} reps, {r} gardées en réserve', { n: it.reps, r: it.prir ?? 2 }) };
  if (it.pre > it.w) return { up: true, t: tr('On remonte vers {w}, ta charge d\'avant', { w: `${kg(it.pre)} ${U()}` }) };
  const r: any = lastHere(it); if (r && Array.isArray(r.nx) && it.w > 0 && it.w !== r.w && (r.nx[0] ?? null) !== it.w) return { t: tr('Charge réglée depuis la dernière fois') };
  return null;
}
export function lastHTML(it) {
  const l = lastLine(it.name, lastHere(it)), off = offWhy(it, homeOf(it)), w = off || whyLine(it) || ctxLine(it);
  if (!l && off) return `<div class="ex-last">${ic('history')}<span><b>${esc(off.t)}</b></span></div>`;   // v0.10.318 : jamais fait avec l'app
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
export const setTxt = (x) => (x.w > 0 ? tr(pl(x.n) ? '{n} reps à {w}' : '{n} rep à {w}', { n: x.n, w: `${ld(x.w)} ${U()}` }) : `${x.n} ${tr(pl(x.n) ? 'reps' : 'rep')}`);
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
/** Une clé par exercice d'une séance ; le même exercice deux fois (lourd puis léger) : une clé chacun. Avant, le deuxième effaçait le premier. */
const keyed = (R): [string, any][] => { const n = new Map<string, number>(); return (R || []).map((r) => { const k = norm(r.name), i = n.get(k) || 0; n.set(k, i + 1); return [i ? `${k}#${i}` : k, r]; }); };
const doneOf = (R) => new Map<string, any>(keyed(R).filter(([, r]) => r.outcome && r.outcome !== 'skip'));
const plain = (s) => s && !s.cardio && s.results?.length && !s.soft && !s.short && !s.fast && !s.away && !s.deload && !s.back;   // v0.10.239 : raccourcie ou faite ailleurs : pas comparable
/** v0.10.313 · Séances hors programme (« Séance sur mesure », celle d'un ami) : elles portent le même nom sans être la même séance. Comparables si elles partagent
    au moins deux exercices sur trois, avec à peu près autant de séries ; sinon on ne dit rien (15 min face à 60 : « 45 min de plus »). */
const loose = (x) => String(x?.tplId || '').startsWith('x-');
function alike(a, b) {
  if (!loose(a) && !loose(b)) return true;
  const A = doneOf(a.results), B = doneOf(b.results), n = [...B.keys()].filter((k) => A.has(k)).length, sets = (M) => [...M.values()].reduce((t, r) => t + (r.sets || 0), 0), x = sets(A), y = sets(B);
  return n * 3 >= Math.max(A.size, B.size) * 2 && Math.abs(x - y) <= Math.max(x, y) / 4;
}
/** Compare aux mêmes exercices de la dernière séance du même nom ; null si l'une des deux était allégée. */
export function versus(s) {
  if (!plain(s)) return null;
  const i = S.sessions.indexOf(s), prev = S.sessions.slice(0, i < 0 ? S.sessions.length : i).reverse().find((x) => plain(x) && x.id !== s.id && ((s.tplId && x.tplId === s.tplId) || norm(x.name) === norm(s.name)) && alike(x, s));
  if (!prev) return null;
  const A = doneOf(prev.results), B = doneOf(s.results), both = [...B.keys()].filter((k) => A.has(k));
  if (!both.length) return null;
  const vol = (M) => sessionVolume({ results: both.map((k) => M.get(k)) }), rows = [];
  for (const k of both) {
    const a = A.get(k), b = B.get(k), t = (r) => setsShort(r), sum = (r) => setsOfResult(r).reduce((n, x) => n + x.reps * (x.w > 0 ? x.w : 1), 0), bw = !!catalogOf(b.name)?.bw, top = (r) => Math.max(...setsOfResult(r).map((x) => (bw || !(x.w > 0) ? (U() === 'lb' ? 220 : 100) + (x.w || 0) : x.w) * (1 + x.reps / 30)));   // au poids du corps : lest et assistance sur la même échelle
    const w = (a.w || 0) !== (b.w || 0), sec = timed(b.name), lt = (r) => `${sec && !mixed(r) ? ' s' : ''}${w && !mixed(r) ? ` ${tr('à')} ${loadTxt(r.w, bw) || tr('poids du corps')}` : ''}`, reps = (r) => setsOfResult(r).reduce((n, x) => n + x.reps, 0);
    if (t(a) === t(b) && !w) continue;
    // v0.10.281 : une charge plus lourde réussie est toujours une hausse (60 kg × 12 puis 65 kg × 8 : les reps repartent du bas, c'est prévu)
    // relecture : plus lourd mais raté (65 kg × 8 · 8 · 7), ou arrêté en route : ou raté avec moins de reps en tout (12 · 8 · 8 après 3 × 10) : jamais une hausse, même si une série seule est plus forte ; et finir un exercice coupé la dernière fois n'en est pas une
    const heavy = (topW(b) || 0) > (topW(a) || 0) + 0.01, more = heavy && !b.of && (b.outcome === 'done' || b.outcome === 'easy');
    const d = top(b) - top(a), raw = Math.abs(d) > 0.05 ? Math.sign(d) : a.of ? 0 : Math.sign(sum(b) - sum(a)), dir = more ? 1 : heavy || b.of || (b.outcome === 'fail' && sum(b) < sum(a)) ? Math.min(0, raw) : raw;
    rows.push({ k, name: b.name, from: t(a) + lt(a), to: t(b) + lt(b), dir, more, less: more && a.w < 0, long: sec, reps: reps(b) > reps(a) });   // less : moins d'aide ; long : exercice tenu
  }
  return { date: prev.date, id: prev.id, dv: vol(B) - vol(A), dt: Math.round(((s.duration || 0) - (prev.duration || 0)) / 60), rows: rows.sort((x, y) => y.dir - x.dir), n: both.length };
}
/** « +320 kg · 4 min de moins ». v0.10.281 : le tonnage baisse quand la charge monte ; il ne s'affiche en baisse que si rien n'a progressé. */
export function versusTxt(v) {
  const out = [];
  if (v.dv >= 1 || (v.dv <= -1 && !v.rows.some((r) => r.dir > 0))) out.push(`${v.dv > 0 ? '+' : '−'}${fmtTons(Math.abs(v.dv))}`);
  if (v.dt && Math.abs(v.dt) < 180) out.push(tr(v.dt < 0 ? '{n} min de moins' : '{n} min de plus', { n: nf(Math.abs(v.dt)) }));
  return out.join(' · ') || (v.rows.length ? '' : tr('la même chose, au kilo près'));
}
/** v0.10.281 · Fin de séance : une ligne par exercice fait (ce qui a changé, une coupe si c'est un record, la suite).
    Avant, trois listes des mêmes exercices se contredisaient : fêté (« 60 → 65 kg »), compté en baisse (« −1,3 t »), puis annoncé. quiet : grossesse, ni record ni comparaison. */
export function sumExHTML(s, me, quiet = false) {
  if (!s.changes?.length) return `<div class="card"><p class="empty">${tr('Aucun changement.')}</p></div>`;
  const V = quiet || !me ? null : versus(me), by = new Map<string, any>((V?.rows || []).map((x) => [x.k, x])), res = doneOf(s.results), recs = quiet ? [] : [...(s.records || [])], strs = quiet ? [] : [...(s.strength || [])];
  // chaque ligne prend SON résultat, SON record : le même exercice peut être là deux fois
  const left = [...res.keys()], pick = (L, ok) => { const i = L.findIndex(ok); return i < 0 ? null : L.splice(i, 1)[0]; };
  const rows = s.changes.map((c) => { const n = norm(c.name), k = pick(left, (x) => norm(res.get(x).name) === n) ?? n, v = by.get(k), r = res.get(k), twin = s.changes.filter((x) => norm(x.name) === n).length > 1, top = !!pick(recs, (x) => norm(x.name) === n && (!twin || !r || x.w === topW(r))), st = pick(strs, (x) => norm(x.name) === n); return { c, v, r, top, st: v?.dir > 0 || top ? null : st }; }).sort((x, y) => +y.top - +x.top || (y.v?.dir > 0 ? 1 : 0) - (x.v?.dir > 0 ? 1 : 0));
  const did = (r) => { const t = r ? setsShort(r) : ''; return !t || mixed(r) ? t : `${t}${timed(r.name) ? ' s' : ''}${loadTxt(r.w, !!catalogOf(r.name)?.bw) ? ` ${tr('à')} ${loadTxt(r.w, !!catalogOf(r.name)?.bw)}` : ''}`; };
  const cnt = (ok) => (V ? V.rows.filter((r) => r.dir > 0 && ok(r)).length : 0), up = cnt((r) => r.more && !r.less), less = cnt((r) => r.less), lg = cnt((r) => !r.more && r.long && r.reps), rp = cnt((r) => !r.more && !r.long && r.reps), won = rows.filter((x) => x.top).length;
  const facts = !V ? '' : [up ? tr(pl(up) ? '{n} charges en hausse' : '{n} charge en hausse', { n: up }) : '', rp ? tr(up ? '{n} avec plus de reps' : pl(rp) ? '{n} exercices avec plus de reps' : '{n} exercice avec plus de reps', { n: rp }) : '', less ? tr(pl(less) ? '{n} exercices avec moins d\'aide' : '{n} exercice avec moins d\'aide', { n: less }) : '', lg ? tr(pl(lg) ? '{n} exercices tenus plus longtemps' : '{n} exercice tenu plus longtemps', { n: lg }) : '', V.dv >= 1 ? `+${fmtTons(V.dv)}` : ''].filter(Boolean).join(', ') || (V.rows.length ? '' : tr('mêmes séries, mêmes charges'));
  const n = rows.length, L = n > 8 && !UI.sumAll ? rows.slice(0, 6) : rows;
  return `<div class="card sx-card ${won ? 'record-card shine' : ''}"><div class="row between nowrap"><h2>${tr(pl(n) ? 'Tes {n} exercices' : 'Ton exercice', { n })}</h2>${won ? `<span class="pill gold">${ic('trophy')}${tr(pl(won) ? '{n} records' : '{n} record', { n: won })}</span>` : ''}</div>
    ${facts ? `<p class="small muted sx-facts">${tr('Face au {d}', { d: fmtDate(V.date, { day: 'numeric', month: 'long' }) })}${tr(' :')} ${facts}</p>` : ''}
    ${L.map((x, i) => `<div class="vs-row stagger ${x.v?.dir > 0 ? 'is-up' : ''}" style="--d:${300 + i * 70}ms"><b>${esc(tr(x.c.name))}${x.top ? ic('trophy', 'gold') : ''}</b><span>${x.v ? `${esc(x.v.from)} → <i>${esc(x.v.to)}</i>${x.v.dir > 0 ? ic('up') : ''}` : esc(did(x.r))}</span>${x.st ? `<small class="sx-st">${tr('force max estimée')}${tr(' :')} ${kg(x.st.from)} → ${kg(x.st.to)} ${U()}${ic('up')}</small>` : ''}${x.c.txt ? `<small>${esc(x.c.nx ? tr('La prochaine fois, {x}', { x: x.c.txt }) : cap(x.c.txt))}</small>` : ''}</div>`).join('')}
    ${n > 8 ? `<button class="plain block mini" data-action="more" data-k="sumAll" aria-expanded="${!!UI.sumAll}">${UI.sumAll ? tr('Voir moins') : tr('Voir les {n} exercices', { n })}</button>` : ''}</div>`;
}
const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
/** Une ligne, dans le détail d'une ancienne séance. */
export const versusLine = (s) => { const v = versus(s); return v ? `<p class="small muted center vs-line">${tr('Face au {d}', { d: fmtDate(v.date, { day: 'numeric', month: 'long' }) })}${tr(' :')} ${versusTxt(v) || tr(pl(v.rows.length) ? '{n} exercices ont changé' : '{n} exercice a changé', { n: v.rows.length })}</p>` : ''; };
