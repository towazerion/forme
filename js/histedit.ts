import { againHid } from './made.ts';
import { goTo } from './main.ts';
import { cycleGentle } from './cycle.ts';
import { careLoad } from './care.ts';
import { withKm } from './cardio.ts';
import { mamaHold, pregInfo } from './mama.ts';
import { busySess } from './pace.ts';
import { pl, tr } from './i18n.ts';
import { cloudPushScores, cloudPushSummary, cloudUser } from './cloud.ts';
import { $, S, U, UI, addDays, catalogOf, dk, esc, fmtDate, fold, newExercise, norm, num, openExPicker, round2, save, timed, tplById, uid, kg, topW, turnFirst, ld, DU, distK, distV } from './core.ts';
import { checkGoals, goalsBack } from './lifts.ts';
import { levelKeep } from './level.ts';
import { openSession } from './progress.ts';
import { render } from './render.ts';
import { bestWeight, logOutcome, startSession, nextPrescription, roundTo, sameSlot, asleep, asNow, asStrong, snapUp, backoffW, firstAs } from './session.ts';
import { buzz, closeSheet, ic, openChoices, showSheet, toast } from './ui.ts';
/* Forme · histedit.ts (v0.10.208) : l'historique se corrige.
   - ajouter une séance passée (oubliée, ou faite sans le téléphone), depuis une séance du programme ou de zéro ;
   - modifier une séance : date, durée, séries, reps, charges, exercices ;
   - une note par séance ; refaire une séance déjà faite.
   Une séance ajoutée ou corrigée compte dans l'historique, les records, la série et le niveau comme une autre, mais ne change pas
   les charges prévues la prochaine fois, et n'est pas publiée dans le fil des amis.
   Module ES : il importe ce qu'il utilise des autres fichiers de js/ (point d'entrée : js/app.ts). */

const MIN_DAY = '2000-01-01', MAX_SETS = 12, MAX_X = 20;
/** Un exercice du brouillon : ses séries une à une. base : le résultat d'origine (séance modifiée) ; o : la série d'origine
    (côtés, reps en réserve) ; was : les séries telles qu'ouvertes, pour savoir si quelque chose a changé. */
interface EdItem { name: string; bw: boolean; sets: { reps: number | null; w: number | null; o?: any }[]; base?: any; was?: string }
const ed = () => UI.hE as { id: string | null; date: string; min: number; name: string; tplId?: string; items: EdItem[]; sig?: string; km?: number | null } | null;   // km : une séance de cardio, dont seule la distance se corrige

const sig = (sets) => JSON.stringify(sets.map((s) => [s.reps, s.w]));
const setsOf = (r): { reps: number; w: number | null; o?: any }[] => (r.log?.length ? r.log.map((l) => ({ reps: l.reps, w: l.w ?? r.w ?? null, o: l })) : Array.from({ length: Math.min(MAX_SETS, r.sets || 1) }, () => ({ reps: r.outcome === 'fail' || r.outcome === 'easy' ? r.actual ?? r.reps : r.reps, w: r.w ?? null })));
const fromPlan = (x): EdItem => ({ name: x.name, bw: !!x.bw, sets: Array.from({ length: Math.min(MAX_SETS, x.sets || 3) }, () => ({ reps: x.reps, w: x.w ?? null })) });

/** Choix de départ d'une séance passée : une séance du programme (ses exercices et ses charges) ou une feuille vide. */
export function openPast() {
  const tpls = turnFirst(S.templates).filter((t) => !t.cardio && t.exercises?.length);
  // v0.10.288 : qui marche ou court ne trouvait ici que sa muscu ; une marche d'hier se note comme un sport, au jour choisi (en tête avec « Surtout du cardio »)
  const sport = { action: 'act-past', data: {}, html: `<b>${ic('steps', 'cd-ic-in')}${tr('Une marche, une course, un sport')}</b><span class="small muted">${tr('la durée suffit')}</span>` }, first = S.settings.profile?.cardio === 'main';
  openChoices(tr('Quelle séance as-tu faite ?'), [...(first ? [sport] : []), ...tpls.map((t) => ({ action: 'he-new', data: { tpl: t.id }, html: `<b>${esc(tr(t.name))}</b><span class="small muted">${tr(pl(t.exercises.length) ? '{n} exercices' : '{n} exercice', { n: t.exercises.length })}</span>` })),
    { action: 'he-new', data: {}, html: `<b>${ic('plus', 'cd-ic-in')}${tr('Une autre séance')}</b><span class="small muted">${tr('tu ajoutes les exercices un par un')}</span>` },
    ...(first ? [] : [sport])]);
}
export function editNew(tplId?: string) {
  const t = S.templates.find((x) => x.id === tplId);
  UI.hE = { id: null, date: addDays(dk(), -1), min: 45, name: t?.name || 'Séance libre', tplId: t?.id, items: (t?.exercises || []).map(fromPlan) };
  edSheet();
}
export function editOld(id: string) {
  const s = S.sessions.find((x) => x.id === id); if (!s || (s.cardio && !withKm(s.cardio))) return;
  if (s.cardio) { UI.hE = { id, date: s.date, min: 0, name: s.name, items: [], km: s.cardio.km ?? null }; return edSheet(); }
  UI.hE = { id, date: s.date, min: Math.max(1, Math.round((s.duration || 0) / 60)), name: s.name, tplId: s.tplId,
    items: s.results.map((r) => { const sets = r.outcome === 'skip' ? [] : setsOf(r); return { name: r.name, bw: !!catalogOf(r.name)?.bw, sets, base: r, was: sig(sets) }; }) };
  edSheet();
}
const val = (v) => (v == null ? '' : ld(v));   // v0.10.309 : « 220,462 » en anglais
export function edSheet() {
  const e = ed(); if (!e) return;
  UI.pickFor = null; if (e.sig == null) e.sig = edSig(e);
  $('#sheet-title').textContent = tr(e.id ? 'Modifier la séance' : 'Séance passée');
  if (e.km !== undefined) {
    $('#sheet-body').innerHTML = `<p class="small muted center" style="margin:2px 0 10px">${esc(tr(e.name))} · ${fmtDate(e.date, { weekday: 'long', day: 'numeric', month: 'long' })}</p>
    <label class="field"><span>${tr('Distance ({u})', { u: DU() })}</span><input type="text" inputmode="decimal" id="he-km" value="${kmTxt(e.km)}" maxlength="6"></label>
    <button class="plain block" data-action="he-cancel">${tr('Annuler')}</button>
    <div class="go-stick"><button class="primary block big" data-action="he-save">${tr('Enregistrer')}</button></div>`;
    return showSheet();
  }
  $('#sheet-body').innerHTML = `<p class="small muted center" style="margin:2px 0 10px">${esc(tr(e.name))}</p>
    <div class="grid2"><label class="field"><span>${tr('Date')}</span><input type="date" id="he-date" value="${esc(e.date)}" min="${MIN_DAY}" max="${dk()}"></label>
      <label class="field"><span>${tr('Durée (min)')}</span><input type="text" inputmode="numeric" id="he-min" value="${e.min}" maxlength="3"></label></div>
    ${e.items.map((x, j) => `<div class="he-x" role="group" aria-label="${esc(tr(x.name))}"><div class="mine-h"><b>${esc(tr(x.name))}</b><button class="icon" data-action="he-xdel" data-j="${j}" aria-label="${esc(tr('Retirer {x}', { x: tr(x.name) }))}">${ic('x')}</button></div>
      ${x.sets.map((s, k) => `<div class="he-set"><span class="he-n">${k + 1}</span>
        <label><input type="text" inputmode="numeric" data-he="reps" data-j="${j}" data-k="${k}" value="${val(s.reps)}" maxlength="4" aria-label="${tr(timed(x.name) ? 'Secondes, série {n}' : 'Reps, série {n}', { n: k + 1 })}"><small>${timed(x.name) ? 's' : 'reps'}</small></label>
        <label><input type="text" inputmode="decimal" data-he="w" data-j="${j}" data-k="${k}" value="${val(s.w)}" maxlength="6" placeholder="${x.bw ? '0' : ''}" aria-label="${tr(x.bw ? 'Lest, série {n}' : 'Charge, série {n}', { n: k + 1 })}"><small>${U()}</small></label>
        <button class="icon" data-action="he-sdel" data-j="${j}" data-k="${k}" aria-label="${tr('Retirer la série {n}', { n: k + 1 })}">${ic('minus')}</button></div>`).join('')}
      ${x.sets.length < MAX_SETS ? `<button class="plain he-add with-ic" data-action="he-sadd" data-j="${j}" aria-label="${tr('Une série de plus')}">${ic('plus')}${tr('Série')}</button>` : ''}</div>`).join('')}
    ${e.items.length < MAX_X ? `<button class="tinted block with-ic" data-action="he-xadd" style="margin-top:12px">${ic('plus')}${tr('Ajouter un exercice')}</button>` : ''}
    <p class="small muted" style="margin:14px 0 10px">${tr('Si ta prochaine charge vient de cette séance, elle suit ta correction. L\'app te le dira.')}</p>
    <button class="plain block" data-action="he-cancel">${tr('Annuler')}</button>
    <div class="go-stick"><button class="primary block big" data-action="he-save">${tr('Enregistrer')}</button></div>`;
  showSheet();
}
/** Ce que contient le brouillon, pour savoir s'il a changé. */
const edSig = (e) => JSON.stringify([e.date, e.min, e.km, e.items.map((x) => [x.name, sig(x.sets)])]);
/** v0.10.270 · feuille fermée d'un appui à côté : une correction tapée se perdait sans un mot. Lu juste avant la fermeture (main.ts). */
export function edLeave() {
  const e = ed(); if (!e || !document.querySelector('#sheet-body :is(#he-date, #he-km)')) return;
  edRead(); if (edSig(e) === e.sig) { UI.hE = null; return; }
  toast(tr('Modifications non enregistrées'), () => { UI.hE = e; edSheet(); }, tr('Reprendre'));
}
const kmTxt = (km) => (km == null ? '' : kg(distV(km)));
/** Ce qui est tapé entre dans le brouillon (avant chaque nouveau dessin et à l'enregistrement). Rend false si la distance tapée ne se peut pas : l'ancienne reste. */
export function edRead() {
  const e = ed(); if (!e) return;
  if (e.km !== undefined) {   // vide ou 0 : pas de distance ; pas touchée : sa valeur exacte (en miles, l'affichage arrondit)
    const v = String($('#he-km')?.value ?? '').trim(), n = distK(num(v)); if (v === kmTxt(e.km)) return;
    if (v && (n == null || n < 0 || n >= 500)) return false;
    e.km = n ? round2(n) : null; return;
  }
  const d = $('#he-date')?.value; if (typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d)) e.date = d;
  const m = num($('#he-min')?.value); if (m != null && Math.round(m) !== e.min) e.min = Math.min(600, Math.max(1, Math.round(m)));
  document.querySelectorAll<HTMLInputElement>('#sheet-body [data-he]').forEach((el) => { const s = e.items[+el.dataset.j]?.sets[+el.dataset.k]; if (s && el.value !== val(s[el.dataset.he])) s[el.dataset.he] = num(el.value); });   // v0.10.309 : un champ pas touché garde sa valeur exacte (132,277 lb affiché 132,5 devenait 132,5 à l'enregistrement, avec un faux record)
}
/** Le brouillon vérifié → les résultats de la séance. Une série sans reps est ignorée, un exercice sans série aussi. */
export function edResults(items: EdItem[], before = S.sessions, tplId?: string) {
  const out = [];
  for (const x of items) {
    if (x.base?.outcome === 'skip' && !x.sets.length) { out.push(x.base); continue; }
    const b = x.base;
    // rien de changé : le résultat d'origine reste tel quel (reps en réserve, côtés, technique)
    if (b && b.outcome !== 'skip' && x.was === sig(x.sets)) { out.push(b); continue; }
    // une série d'origine à 0 rep (ratée) reste ; une série touchée garde ses reps en réserve et ses côtés
    const log = x.sets.filter((s) => s.reps != null && (s.reps > 0 || s.o)).slice(0, MAX_SETS).map((s) => {
      const reps = Math.min(1000, Math.max(0, Math.round(s.reps))), o = s.o || {}, d = reps - (o.reps ?? reps);
      const w = s.w == null ? null : s.o && s.w === s.o.w ? s.w : round2(Math.min(2000, Math.max(x.bw ? -300 : 0, s.w))) || (x.bw ? null : 0);
      return { ...o, reps, w, ...(o.l != null ? { l: Math.max(0, o.l + d), r: Math.max(0, o.r + d) } : {}) };
    });
    if (!log.some((l) => l.reps > 0)) continue;
    const aim = b && b.outcome !== 'skip' ? b.reps : Math.min(...log.map((l) => l.reps));
    // top set : la première série est la référence, les suivantes sont allégées
    const px = S.templates.find((t) => t.id === tplId)?.exercises?.find((y) => norm(y.name) === norm(x.name)), top = log[0].w, tech = px?.tech === 'topset' && log.length > 1 && top > 0 && log.slice(1).every((l) => l.w === backoffW({ ...px, w: top })) ? 'topset' : undefined;
    const r = logOutcome({ tech, sets: log.length, reps: aim, w: log[0].w, w0: b?.w ?? null, bw: x.bw, log });
    const prev = bestWeight(x.name, before), record = r.o !== 'fail' && !!r.w && prev != null && topW({ w: r.w, reps: aim, log }) > prev + 0.01;   // v0.10.309 : une ancienne charge revenue à 79,999 lb après un changement d'unité ne fait pas un record
    out.push({ ...(b && b.outcome !== 'skip' ? b : { next: 'same' }), nx: undefined, name: x.name, sets: log.length, reps: aim, w: r.w || null, outcome: r.o, actual: r.o === 'done' ? null : r.actual, record, log, ...(b?.kp && r.o === 'fail' ? { kp: undefined, wait: b.nx } : {}) });
  }
  return out;
}
function edKm(e) {
  const old = S.sessions.find((x) => x.id === e.id); if (!old?.cardio) return null;
  const s = { ...old, cardio: { ...old.cardio, km: e.km } };
  S.sessions = S.sessions.map((x) => (x === old ? s : x)); UI.hE = null; save();
  if (cloudUser()) { cloudPushSummary(); cloudPushScores(); }
  return s;
}
export function edSave() {
  const e = ed(); if (!e) return null;
  if (edRead() === false) { toast(tr('Vérifie la distance')); return null; }
  if (e.km !== undefined) return edKm(e);
  if (e.date > dk() || e.date < MIN_DAY) { toast(tr('Choisis une date passée')); return null; }
  const old = e.id ? S.sessions.find((x) => x.id === e.id) : null;
  const results = edResults(e.items, S.sessions.filter((x) => x !== old && x.date < e.date), e.tplId);
  if (!results.some((r) => r.outcome !== 'skip')) { toast(tr('Ajoute au moins une série')); return null; }
  const end = (d: string) => new Date(`${d}T18:00:00`).getTime();
  const s: any = old ? { ...old, date: e.date, duration: e.min * 60 === Math.round((old.duration || 0) / 60) * 60 ? old.duration : e.min * 60, results, ...(old.date !== e.date ? { end: Math.min(Date.now(), end(e.date)) } : {}) }
    : { id: uid(), tplId: e.tplId, name: e.name, date: e.date, end: Math.min(Date.now(), end(e.date)), duration: e.min * 60, results };
  // à sa place dans l'historique : par date, après les séances du même jour (tri stable)
  S.sessions = (old ? S.sessions.map((x) => (x === old ? s : x)) : [...S.sessions, s]).map((x, i) => ({ x, i })).sort((a, b) => a.x.date.localeCompare(b.x.date) || a.i - b.i).map(({ x }) => x);
  // un exercice du programme encore sans charge prend celle-ci comme point de départ
  // v0.10.285 : dans une autre séance, ramenée à SA fourchette (100 kg × 3 donnait « 100 × 12 ») ; le même exercice deux fois dans la séance : chacun à sa place
  if (!old) for (const r of results) if (r.w > 0) for (const t of S.templates) {
    const L = (t.exercises || []).filter((y) => norm(y.name) === norm(r.name)), R = results.filter((y) => norm(y.name) === norm(r.name)), got = Math.max(1, r.outcome === 'fail' ? r.actual ?? 1 : r.reps);
    L.forEach((x, k) => {
      if (x.w != null) return; const home = t.id === s.tplId;
      const own = home && (L.length < 2 || k === R.indexOf(r));
      if (home && !own && R[k]) return;   // il a son propre résultat
      if ((own || x.bw || timed(x.name)) && (x.reps <= got || (own && timed(x.name)))) x.w = r.w;
      else if (!x.bw && !timed(x.name)) Object.assign(x, firstAs(x, r.w, got));   // moins de reps que prévu, dans sa propre séance aussi ; lesté : on ne devine pas
    });
  }
  redoRecords(new Set([...results, ...(old?.results || [])].map((r) => norm(r.name))), old && old.date < s.date ? old.date : s.date);
  UI.hE = null; save(); levelKeep(); save();
  checkGoals(false);
  if (cloudUser()) { cloudPushSummary(); cloudPushScores(); }
  if (old) reNext(old, s);
  return s;
}
/** v0.10.246 · 95 kg tapé au lieu de 85, corrigé ensuite : la prochaine charge suit la correction, si elle venait bien de cette séance (dernière fois de l'exercice,
    programme pas touché depuis). L'objectif de force redevient à atteindre s'il ne l'est plus. */
export function reNext(old, s) {
  const undo: (() => void)[] = [], said: string[] = []; let kept = false, held = false;
  const gentle = cycleGentle(s.date), hold0 = mamaHold() || mamaHold(s.date);
  for (const o of old.results || []) {
    if (!o.outcome || o.outcome === 'skip') continue;
    // v0.10.285 : le même exercice deux fois dans la séance : chaque résultat se compare au sien, pas toujours au premier ; l'un des deux retiré, on ne devine pas
    const nm = (x) => norm(x.name) === norm(o.name), was0 = old.results.filter(nm), now0 = s.results.filter(nm), r = was0.length < 2 ? now0[0] : now0.length === was0.length ? now0[was0.indexOf(o)] : undefined; if (r === o) continue; if (r) delete r.cx;   // ce que le coach aurait décidé est à relire (plusui.ts)
    const moved = !r || r.outcome === 'skip' || r.w !== o.w || r.outcome !== o.outcome;   // la correction compte-t-elle pour la suite ?
    const later = S.sessions.some((x) => x !== s && x.date >= s.date && (x.date > s.date || x.end > s.end) && x.results?.some((y) => norm(y.name) === norm(o.name) && y.outcome !== 'skip'));
    if (later) continue;
    // v0.10.251 · « Raté » saisi par erreur le jour d'une reprise : l'échec avait arrêté la remontée ; corrigé, elle repart (+15 points, comme une reprise réussie)
    if (s.back && o.outcome === 'fail' && o.was > o.w && r && (r.outcome === 'done' || r.outcome === 'easy') && r.w > 0 && Array.isArray(o.nx) && !hold0 && !careLoad(r.name).l) {
      const top = o.was; let hit = false;
      const go1 = (x) => { const was = { w: x.w, reps: x.reps, fails: x.fails, pre: x.pre }; const w = Math.min(top, snapUp({ name: r.name, w: r.w }, roundTo(r.w + top * 0.15, x.inc || 1))); Object.assign(x, { w, reps: r.reps, fails: 0 }); if (w < top - 0.01) x.pre = top; undo.push(() => Object.assign(x, was)); if (!hit) said.push(`${tr(r.name)} ${kg(w)} ${U()}`); hit = true; r.nx = [w, r.reps]; r.next = 'weight'; };
      const ok = (x) => !x.pre && x.prog !== 'manual' && (x.w ?? null) === (o.nx[0] ?? null) && x.reps === o.nx[1];
      for (const t of S.templates) for (const x of t.exercises || []) if (norm(x.name) === norm(r.name) && ok(x)) go1(x);
      const lib = S.library?.[norm(r.name)]; if (lib && ok(lib)) go1(lib);
      if (hit) { undo.push(() => { r.nx = o.nx; r.next = o.next; }); continue; }
    }
    // exercice retiré, cycle, séance allégée, fourchette relevée, exercice tenu enceinte : on ne devine pas, on prévient
    if (!r || r.outcome === 'skip' || !Array.isArray(o.nx) || o.pz || s.soft || s.deload || s.recov || s.back || o.next === 'range' || (pregInfo(s.date) && timed(o.name))) { kept ||= moved; continue; }
    // « Raté » saisi par erreur au retour d'une pause, charges gardées : corrigé, la hausse qui attendait (session.ts, it.kp) revient. Pas si la charge corrigée est plus légère, ni si elle dépasse cette hausse : c'est elle qui compte
    const wait = o.outcome === 'fail' && Array.isArray(o.wait) && o.wait[1] > 0 && (r.outcome === 'done' || r.outcome === 'easy') && (r.w || 0) >= (o.w || 0) - 0.01 && ((o.wait[0] || 0) > (r.w || 0) + 0.01 || (Math.abs((o.wait[0] || 0) - (r.w || 0)) < 0.01 && o.wait[1] > (r.actual ?? r.reps))) && !hold0 && !careLoad(r.name).l ? o.wait : null; if (wait) r.kp = 1;
    const next = (x) => { if (wait) return { w: wait[0], reps: wait[1], fails: 0, kind: (wait[0] || 0) > (r.w || 0) + 0.01 ? 'weight' : 'reps' } as any; const p = nextPrescription({ ...x, day: s.date, coach: o.next, name: r.name, first: o.next === 'calib', hold: hold0 || careLoad(r.name).l > 0, gentle, w: r.w, reps: r.reps, fails: o.next === 'deload' ? 1 : Math.max(0, (x.fails || 0) - (o.outcome === 'fail' ? 1 : 0)), outcome: r.outcome, actual: r.actual, log: r.log, cz: careLoad(r.name).hit, prog: S.settings.advanced ? x.prog : undefined });
      if (p.w === x.w && p.reps === x.reps && (p.fails || 0) === (x.fails || 0) && p.kind === r.next) { r.nx = o.nx; held = true; return null; }   // rien ne change : la suite prévue reste écrite, une autre correction pourra encore compter
      return o.next === 'weight' && r.outcome !== 'fail' && r.w >= o.w && p.w < x.w ? null : p; };
    const same = (x) => (x.w ?? null) === (o.nx[0] ?? null) && x.reps === o.nx[1], mine = (S.templates.find((t) => t.id === s.tplId)?.exercises || []).filter((y) => norm(y.name) === norm(r.name)), ref = mine.find(same) || mine[0];
    let done = false, last: any = null;
    const put = (x) => {
      const p: any = next(x); if (!p) return; const was = { w: x.w, reps: x.reps, fails: x.fails, min: x.min, max: x.max };
      Object.assign(x, { w: p.w, reps: p.reps, fails: p.fails }); if (p.max) { x.min = p.min; x.max = p.max; }
      undo.push(() => Object.assign(x, was)); done = true; last = p;
      if ((p.w !== was.w || p.reps !== was.reps) && !said.some((z) => z.startsWith(`${tr(r.name)} `))) said.push(`${tr(r.name)} ${p.w > 0 ? `${kg(p.w)} ${U()}` : `${p.reps} ${timed(r.name) ? 's' : 'reps'}`}`);
      r.nx = [p.w ?? null, p.reps]; r.next = p.kind; if (p.kind === 'own' && p.rise) r.rise = 1; else delete r.rise;
    };
    for (const t of S.templates) for (const x of t.exercises || []) if (norm(x.name) === norm(r.name) && !x.pre && x.prog !== 'manual' && same(x) && (!ref || sameSlot({ tplId: s.tplId }, ref, t, x))) put(x);
    // exercice hors programme (remplacement) : sa charge est retenue à part
    const lib = S.library?.[norm(r.name)]; if (lib && !lib.pre && same(lib)) put(lib);
    // séance hors rotation endormie (session.ts › asleep) : sa charge venait de la même faute, traduite dans sa fourchette
    if (last && o.nx[0] > 0 && !r.bw) for (const t of S.templates) if (t.rotation === false) for (const x of t.exercises || []) if (norm(x.name) === norm(r.name) && !x.bw && !x.pre && t.id !== s.tplId && asleep(t, x, s.date)) {
      const from = [asStrong(x, ...(o.nx as [number, number])), asStrong(x, o.w, o.actual ?? o.reps)]; if (!from.some((f) => f.w === x.w && f.reps === x.reps)) continue;
      const was = { w: x.w, reps: x.reps, fails: x.fails, limit: x.limit, pre: x.pre }; asNow(x, { ...r, min: ref?.min, max: ref?.max }, last); undo.push(() => Object.assign(x, was));
    }
    if (done) undo.push(() => { r.nx = o.nx; r.next = o.next; if (o.rise) r.rise = 1; else delete r.rise; if (wait) delete r.kp; }); else if (moved && (ref?.pre || (ref && !same(ref)) || (!ref && lib && !same(lib)))) kept = true;
  }
  const back = goalsBack();
  if (undo.length || back || held) save();
  if (said.length) setTimeout(() => toast(tr('Prochaine fois : {x}', { x: said.join(', ') }), () => { undo.forEach((f) => f()); save(); render(); }), 400);
  else if (kept) setTimeout(() => toast(tr('La charge prévue ne change pas : vérifie-la dans ton programme')), 400);
  return said;
}

/** Trophées des séances suivantes, pour les exercices touchés : une charge corrigée ou ajoutée avant change qui a battu le record. */
export function redoRecords(names: Set<string>, from: string) {
  const best = new Map<string, number>();
  for (const s of S.sessions) {
    const seen: [string, number][] = [];
    for (const r of s.results || []) {
      const k = norm(r.name); if (!names.has(k) || !r.w || !(r.outcome === 'done' || r.outcome === 'easy')) continue;
      const b = best.get(k);
      if (s.date >= from) r.record = b != null && topW(r) > b + 0.01;
      seen.push([k, topW(r)]);
    }
    for (const [k, w] of seen) best.set(k, Math.max(best.get(k) ?? 0, w));   // même règle que session.ts › bestWeight
  }
}

/* ---------- Note de séance ---------- */
export const NOTE_MAX = 500;
export function openNote(id: string) {
  const s = S.sessions.find((x) => x.id === id); if (!s) return;
  UI.noteFor = id;
  $('#sheet-title').textContent = tr('Note de la séance');
  $('#sheet-body').innerHTML = `<p class="small muted center" style="margin:2px 0 10px">${esc(tr(s.name))} · ${fmtDate(s.date, { weekday: 'long', day: 'numeric', month: 'long' })}</p>
    <textarea id="s-note" data-focus rows="5" maxlength="${NOTE_MAX}" aria-label="${tr('Note de la séance')}" placeholder="${tr('Sensations, sommeil, un détail technique à retrouver la prochaine fois…')}">${esc(s.note || '')}</textarea>
    <p class="small muted" style="margin:8px 0 12px">${tr('Pour toi seul : jamais montrée à tes amis. Elle revient au début de la prochaine séance du même nom.')}</p>
    <button class="primary block big" data-action="note-save">${tr('Enregistrer')}</button>
    <button class="plain block" data-action="sheet-close">${tr('Annuler')}</button>`;
  showSheet();
}
/** La note de la dernière fois, pour la même séance (affichée au début), ou null. */
export function lastNote(a) {
  const L = [...S.sessions].reverse().filter((x) => x.results?.length), s = (a.tplId && L.find((x) => x.tplId === a.tplId)) || L.find((x) => x.name === a.name);
  return s?.note && typeof s.note === 'string' ? { note: s.note, date: s.date } : null;
}
/** Refaire une séance déjà faite : mêmes exercices, mêmes séries, charges d'aujourd'hui. */
export function repeatSession(id: string) {
  const s = S.sessions.find((x) => x.id === id), res = (s?.results || []).filter((r) => r.outcome !== 'skip');
  if (busySess() || !res.length || S.active) return;
  startSession(null, { tpl: { id: s.tplId || uid(), name: s.name, hid: againHid(s), exercises: res.map((r) => { const L = (tplById(s.tplId)?.exercises || []).filter((y) => norm(y.name) === norm(r.name)), x = L[s.results.filter((y) => norm(y.name) === norm(r.name)).indexOf(r)] || L[0]; return { ...(x ? { ...x, ss: undefined } : newExercise(r.name)), sets: r.of || r.sets || 3 }; }) } });   // v0.10.278 : les réglages de CETTE séance (mon 5 × 5 refait partait en 60 kg × 12, et le devenait)
}
/** v0.10.274 · « décembre 2025 », « 2 mars », « 2025 » : des mots qui sont tous un jour, un mois ou une année (au moins un mois ou une année). */
export function dateMatch(d: string, f: string) {
  const w = f.split(/[\s,.]+/).filter(Boolean); if (!w.length || w.length > 3) return false;
  const month = (l) => fold(fmtDate(d, { month: l })).replace('.', ''), L = [month('long'), month('short')]; let big = false;
  return w.every((x) => { if (/^\d{1,2}$/.test(x)) return +x === +d.slice(8); const ok = /^\d{4}$/.test(x) ? x === d.slice(0, 4) : x.length >= 3 && L.some((m) => m.startsWith(x)); if (ok) big = true; return ok; }) && big;
}
/** Recherche dans l'historique : nom de la séance, exercice, note ou date (en français ou dans la langue affichée). */
export function histMatch(s, q: string) {
  const f = fold(q).trim(); if (!f) return true;
  return [s.name, tr(s.name), s.note || '', ...(s.results || []).flatMap((r) => [r.name, tr(r.name)])].some((x) => fold(x).includes(f)) || dateMatch(s.date, f);
}

export const ACTIONS_HIST: Record<string, (el: any) => any> = {
  'he-past': () => openPast(),
  'he-new': (el) => editNew(el.dataset.tpl),
  'he-edit': (el) => editOld(el.dataset.id),
  'he-sadd': (el) => { edRead(); const x = ed()?.items[+el.dataset.j]; if (!x) return; x.sets.push({ ...(x.sets.at(-1) || { reps: 10, w: null }) }); buzz(6); keepY(); },
  'he-sdel': (el) => { edRead(); const x = ed()?.items[+el.dataset.j]; if (!x) return; x.sets.splice(+el.dataset.k, 1); buzz(6); keepY(); },
  'he-xdel': (el) => { edRead(); ed()?.items.splice(+el.dataset.j, 1); buzz(6); keepY(); },
  'he-xadd': () => { edRead(); UI.pickFor = 'hist'; openExPicker(); },
  'he-save': () => { const was = !!ed()?.id, s = edSave(); if (!s) return; UI.hE = null; closeSheet(); buzz(20); render(); toast(tr(was ? 'Séance corrigée' : 'Séance ajoutée à ton historique')); },
  'he-cancel': () => { const id = ed()?.id; UI.hE = null; if (id) openSession(id); else closeSheet(); },
  'hist-go': () => { closeSheet(); UI.pTab = 'activity'; goTo('progress'); setTimeout(() => document.querySelector('.hist-card')?.scrollIntoView({ block: 'start' }), 160); },
  'note-open': (el) => openNote(el.dataset.id),
  'note-save': () => {
    const s = S.sessions.find((x) => x.id === UI.noteFor), t = String($('#s-note')?.value || '').trim().slice(0, NOTE_MAX); if (!s) return;
    if (t) s.note = t; else delete s.note;
    UI.noteFor = null; save(); closeSheet(); buzz(12); render(); toast(tr(t ? 'Note enregistrée' : 'Note effacée'));
  },
  'he-again': (el) => { closeSheet(); repeatSession(el.dataset.id); },
};
function keepY() { const b = $('#sheet-body'), y = b?.scrollTop; edSheet(); if (b && y) b.scrollTop = y; }
/** Exercice choisi dans la liste (main.ts › x-pick). */
export function histPick(name: string) {
  const e = ed(); if (!e) return;
  if (e.items.some((x) => norm(x.name) === norm(name))) toast(tr('Déjà dans la séance : ajoute-lui des séries')); else e.items.push(fromPlan(newExercise(name)));
  edSheet(); $('#sheet-body').scrollTop = 1e6;
}
