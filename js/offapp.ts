/* Forme · offapp.ts (v0.10.318) : « Séances sans l'app ».
   La personne s'est entraînée sans l'app (téléphone oublié, carnet, vacances). Elle dit quand, met à jour ce qu'elle soulève maintenant, et les prochaines charges repartent de là.
   - Ce n'est PAS une séance : ni série de semaines, ni niveau, ni records, ni badges, ni historique, ni calendrier, ni volume, ni amis, ni défis. Rien ne lit S.off en dehors des charges.
   - Sans rien changer, un appui dit seulement « je me suis entraîné » : pas de coupure (cutOf, longGap et lateBack, session.ts, lisent offDays).
   - S.off : [{ id, d: dernier jour, at: quand c'est noté, x: [{ name, inc, bw, rep: noté en reps, at, p: [{ t: séance, i: exercice, lib: hors programme, was: avant, now: noté }] }] }]. was et now servent à annuler et à modifier.
     t: « @… » : la séance hors programme ouverte ce jour-là (S.active.src), i : le rang de l'exercice.
   - Enceinte, au retour d'une naissance ou d'une maladie, sur une zone ménagée : rien ne monte, comme partout.
   Module ES : il importe ce qu'il utilise des autres fichiers de js/ (point d'entrée : js/app.ts). */
import { $, S, U, UI, addDays, barOf, barW, capacityOf, catalogOf, daysBetween, dk, dumbTxt, esc, exerciseSetup, fmtDate, ld, nearLoad, norm, num, openExPicker, round2, save, timed, tplById, uid, bornAt, holdMax } from './core.ts';
import { NECK_NO, careLoad, neckShut, recovLeft, sickOn } from './care.ts';
import { redoDay, touched } from './comeback.ts';
import { own, pl, tr } from './i18n.ts';
import { mamaHold, mamaReset, pregInfo } from './mama.ts';
import { profileOf, suggestWeight } from './plan.ts';
import { render } from './render.ts';
import { asNow, asleep, firstAs, loadTxt, sessionEnd, upLoad } from './session.ts';
import { buzz, closeSheet, ic, showSheet, srSay, toast } from './ui.ts';

const SHOWN = 8, KEEP = 60, LOG_N = 3;
type Val = { w: number | null; reps: number };
type Snap = Partial<Record<'w' | 'reps' | 'min' | 'max' | 'fails' | 'pre', number>> & { limit?: true };
type Place = { t?: string; i?: string; lib?: 1; was?: Snap; now: Snap };
type Row = { key: string; name: string; bw: boolean; inc: number; min: number; max: number; w: number | null; reps: number; at: { t: any; x: any }[] };
const all = (): any[] => (Array.isArray(S.off) ? S.off : []);

/* ---------- Ce que les autres règles en lisent ---------- */
/** Jours où l'on s'est entraîné sans l'app, dans l'ordre (name : ceux où cet exercice a été noté). Jamais un jour à venir. */
export const offDays = (today = dk(), name = ''): string[] => all().filter((e) => e.d <= today && (!name || e.x.some((x) => norm(x.name) === norm(name)))).map((e) => e.d).sort();
/** La dernière fois que cet exercice a été noté sans l'app, ou null. */
export const offLast = (name: string): any => all().filter((e) => e.x.some((x) => norm(x.name) === norm(name))).sort((a, b) => a.at - b.at).pop() || null;
/** Quand cet exercice y a été noté (at sur lui : la note a été modifiée depuis, mais pas lui). */
export const offAt = (e: any, name: string): number => Math.max(0, ...e.x.filter((o) => norm(o.name) === norm(name)).map((o) => o.at ?? e.at)) || e.at;
const itemOf = (e: any, p: Place) => e.x.find((o) => o.p.includes(p)), spot = (a: Place, b: Place) => (a.lib ? !!b.lib : a.t === b.t && a.i === b.i);
/** Notée plus tard à la même place : la plus proche. */
function nextOff(e: any, name: string, p: Place): Place | null {
  const o = itemOf(e, p), at = o?.at ?? e.at;
  return all().flatMap((f) => f.x.filter((q) => q !== o && norm(q.name) === norm(name) && (q.at ?? f.at) > at).flatMap((q) => q.p.filter((b) => spot(b, p)).map((b) => ({ b, at: q.at ?? f.at })))).sort((a, b) => a.at - b.at)[0]?.b || null;
}
const near = (a: any, b: any) => Math.abs((a ?? 0) - (b ?? 0)) < 0.01 && (a == null) === (b == null);
/** Refait pour de vrai depuis ? Alors c'est cette séance qui dit la charge. p : à cette place seulement (lourd et léger, ou une autre séance : l'un n'a rien changé à l'autre) ;
    une séance l'a changée si c'est la sienne, ou si ce qu'elle a prévu ensuite est ce qui s'y trouve. */
const redone = (e: any, name: string, p: Place | null = null) => S.sessions.some((s) => {
  if (sessionEnd(s) <= (p && itemOf(e, p)?.at || offAt(e, name))) return false;
  const L = (s.results || []).filter((r) => norm(r.name) === norm(name) && r.outcome && r.outcome !== 'skip' && (!p || !['part', 'rest'].includes(r.next))); if (!L.length || !p || p.lib) return L.length > 0;
  const x = exAt(p, name), T2 = (tplById(p.t)?.exercises || []).filter((y) => norm(y.name) === norm(name));
  return !x || L.some((r) => Array.isArray(r.nx) && near(r.nx[0], x.w) && r.nx[1] === x.reps) || (s.tplId === p.t && L.length >= T2.length);
});
/** Le programme a été refait depuis la note (« Refaire », une priorité posée ou enlevée) : ses places ont changé d'identifiant, la note reste valable par le nom. Une place née après elle, ou une note dont plus aucune place n'existe. */
const renewed = (o: any, x: any, at: number) => { const b = bornAt(x.id); return (b != null && b > at) || !o.p.some((p: Place) => !p.lib && exAt(p, o.name)); };
/** … si ce qu'elle dit couvre bien cette charge : noté en léger, le même mouvement en lourd n'est pas noté. */
const covers = (o: any, x: any) => { const f = (v: any) => (v?.w || 0) * (1 + Math.min(12, v?.reps || 0) / 30); return !(x.w > 0) || !!x.bw || timed(x.name) || o.p.some((p: Place) => f(x) <= f(p.now) + (x.inc || o.inc || 2.5) + 0.01); };
/** Une note prise après at (une séance) a-t-elle réglé cette place (x dans t) ? */
export const offSet = (x: any, t: any, at: number) => all().some((e) => e.x.some((o) => { const d = o.at ?? e.at; return d > at && norm(o.name) === norm(x.name) && (!t || !S.templates.includes(t) || o.p.some((p) => p.t === t.id && p.i === x.id) || (renewed(o, x, d) && covers(o, x))); }));
const same = (x: any, o: Snap) => near(x?.w ?? null, o.w ?? null) && x?.reps === o.reps;
const dayTxt = (d: string) => fmtDate(d, { day: 'numeric', month: 'long' });
/** Pourquoi la charge a changé : « Notée sans l'app le 12 décembre », tant que c'est bien elle. it : exercice de la séance ; x : sa place au programme. */
export function offWhy(it: any, x: any): { up?: boolean; t: string } | null {
  const e = offLast(it.name); if (!e || it.outcome || it.orig || it.back || it.gap || it.pz) return null;
  const P: Place[] = e.x.filter((o) => norm(o.name) === norm(it.name)).flatMap((o) => o.p), p = P.find((o) => (x ? o.i === x.id : o.lib)); if (!p || !same(it, p.now) || (x && !same(x, p.now)) || redone(e, it.name, p)) return null;
  return { t: tr(it.w && !it.bw ? 'Notée sans l\'app le {d}' : 'Noté sans l\'app le {d}', { d: dayTxt(e.d) }) };
}
/** Dans la fiche d'un exercice, tant qu'il n'a pas été refait avec l'app. */
export function offExRow(name: string) {
  const e = offLast(name); if (!e || redone(e, name)) return '';
  const o = e.x.find((x) => norm(x.name) === norm(name)), p = o.p[0]; return `<p class="ob-limit off-ex">${ic('history')}<span>${tr('Sans l\'app, le {d} : {x}. Ça ne compte pas dans tes records.', { d: dayTxt(e.d), x: valTxt(o, p.now) })}</span></p>`;
}
const valTxt = (o: any, v: Snap) => (v.w && !o.rep ? loadTxt(v.w, !!o.bw) : `${v.reps} ${timed(o.name) ? 's' : 'reps'}`);

/* ---------- Ce qui ne monte pas ---------- */
/** Rien ne monte en ce moment, et pourquoi. '' : tout peut monter. */
export function offHold(): string {
  if (pregInfo()) return tr('Grossesse : tes charges ne montent pas pour l\'instant. Tu peux les baisser.');
  if (mamaHold() || mamaReset()) return tr('Reprise en douceur : tes charges ne montent pas pour l\'instant. Tu peux les baisser.');
  if (sickOn() || recovLeft() > 0) return tr('Malade ou tout juste remis : tes charges ne montent pas pour l\'instant. Tu peux les baisser.');
  return '';
}
const held = (name: string) => !!offHold() || careLoad(name).l > 0;
/** Pourquoi cet exercice-là ne monte pas : la zone ménagée, ou, pour le cou, l'âge. */
const zoned = (name: string) => careLoad(name).hit.length > 0;
const heldWhy = (name: string) => (zoned(name) ? tr('Zone ménagée : cette charge ne monte pas pour l\'instant.') : tr(NECK_NO[neckShut()] || 'Pas conseillé en ce moment'));

/* ---------- La liste ---------- */
const NUMS = ['w', 'reps', 'min', 'max', 'fails', 'pre'] as const;
const snap = (x: any): Snap => { const o: any = {}; for (const k of NUMS) if (typeof x?.[k] === 'number') o[k] = x[k]; if (x?.limit) o.limit = true; return o; };
/** Remet x comme avant (o : ce qu'il valait). */
function back(x: any, o: Snap) { for (const k of [...NUMS, 'limit'] as const) if (o[k] !== undefined) x[k] = o[k]; else if (k === 'w') x.w = null; else delete x[k]; if (x.fails == null) x.fails = 0; }
const loose = () => (S.active?.src ? `@${S.active.id}` : '');
const exAt = (p: Place, name: string) => (p.lib ? own(S.library, norm(name)) : p.t[0] === '@' ? (p.t === loose() ? [S.active.src[p.i]] : []).find((x) => x && norm(x.name) === norm(name)) : (tplById(p.t)?.exercises || []).find((x) => x.id === p.i && norm(x.name) === norm(name)));
/** Cette note se défait-elle encore ici ? La charge est toujours celle notée, l'exercice n'a pas été refait, et rien n'a été noté après. */
const undoable = (e: any, p: Place, name: string) => { const x = exAt(p, name); return !!x && same(x, p.now) && !redone(e, name, p) && !nextOff(e, name, p); };
const edited = () => (UI.off?.id ? all().find((e) => e.id === UI.off.id) : null);
/** Ce que vaut x pour la feuille : en modification, avant la note qu'on modifie. */
function base(t: any, x: any): Snap {
  const e = edited(); if (e) for (const o of e.x) for (const p of o.p) if (!p.lib && p.t === t.id && p.i === x.id && norm(o.name) === norm(x.name) && undoable(e, p, o.name)) return p.was || {};
  return snap(x);
}
const rot = () => { const L = S.templates.filter((t) => !t.cardio && t.exercises?.length && !t.emergency), R = L.filter((t) => t.rotation !== false); return R.length ? R : L; };
/** Une ligne par exercice et par fourchette (lourd et léger : deux lignes) ; la même charge dans plusieurs séances : une seule. */
export function offRows(): Row[] {
  const R = new Map<string, Row>(), put = (name: string, o: Snap, x: any, t: any) => {
    const min = o.min ?? o.reps ?? 8, max = o.max ?? o.reps ?? 12, key = `${norm(name)}|${min}|${max}|${o.w ?? ''}`, r = R.get(key);
    if (r) { r.reps = Math.max(r.reps, o.reps || 0); if (t) r.at.push({ t, x }); return; }
    R.set(key, { key, name, bw: !!x.bw || !!catalogOf(name)?.bw, inc: x.inc || 2.5, min, max, w: o.w ?? null, reps: o.reps ?? min, at: t ? [{ t, x }] : [] });
  };
  for (const t of rot()) for (const x of t.exercises || []) put(x.name, base(t, x), x, t);
  const on = new Set(rot());
  for (const n of [...(UI.off?.add || []), ...(edited()?.x || []).map((o) => o.name)]) if (![...R.values()].some((r) => norm(r.name) === norm(n))) {   // hors programme : ce qu'on en sait déjà
    const T = S.templates.filter((t) => !on.has(t)).flatMap((t) => (t.exercises || []).filter((x) => norm(x.name) === norm(n)).map((x) => ({ t, x }))), e = edited(), p = e?.x.find((o) => norm(o.name) === norm(n))?.p.find((o) => o.lib);
    if (T.length) for (const { t, x } of T) put(x.name, base(t, x), x, t); else { const st = exerciseSetup(n); put(n, p && undoable(e, p, n) ? { ...snap(st), ...(p.was || { w: undefined }) } : snap(st), st, null); }
  }
  // une séance hors rotation qui porte le même exercice, dans la même fourchette : elle suit la ligne la plus proche
  for (const t of S.templates) if (!on.has(t)) for (const x of t.exercises || []) { const L = [...R.values()].filter((r) => norm(r.name) === norm(x.name) && r.min === (x.min ?? x.reps) && r.max === (x.max ?? x.reps) && !r.at.some((a) => a.x === x)); if (L.length && ![...R.values()].some((r) => r.at.some((a) => a.x === x))) L.sort((a, b) => Math.abs((a.w || 0) - (x.w || 0)) - Math.abs((b.w || 0) - (x.w || 0)))[0].at.push({ t, x }); }
  return [...R.values()];
}
/** Sa seule charge (une paire d'haltères, un cran) : ni plus lourd ni plus léger chez lui, ce sont les reps qui bougent. */
const alone = (name: string, w: number | null, inc: number) => { if (!(w > 0)) return false; const v = round2(w - inc), g = v > 0 ? nearLoad(name, v) : { lo: null }; return !!g && !g.lo && upLoad({ name, w, inc }) == null; };
/** Réglé en charge (ou en lest, en assistance) ; sinon en reps ou en secondes. */
const byLoad = (r: Row) => (r.bw ? !!r.w : !alone(r.name, r.w, r.inc));
/** Ce qui est écrit sur la ligne : ce qu'on vient de régler, sinon ce que dit le programme. */
const nowOf = (r: Row): Val => { const v = UI.off?.v[r.key]; return { w: v?.w !== undefined ? v.w : r.w, reps: v?.reps ?? r.reps }; };
const changed = (r: Row) => { const v = UI.off?.v[r.key]; return !!v && (byLoad(r) ? v.w != null && !near(v.w, r.w) : v.reps != null && v.reps !== r.reps); };
/** Reps ou secondes au plus : la limite du coach (session.ts › coachNext), ou la fourchette choisie par la personne si elle va plus loin. */
const repCap = (r: Row) => (timed(r.name) ? holdMax(r.name) : r.bw ? 30 : 25);
const MAXW = () => (U() === 'lb' ? 880 : 400), lim = (r: Row): [number, number] => (!byLoad(r) ? [1, Math.max(r.max, repCap(r))] : r.bw ? (U() === 'lb' ? [-220, 440] : [-100, 200]) : [0.5, MAXW()]);
const start = (r: Row) => suggestWeight(r.name, undefined, undefined, r.reps) ?? Math.max(r.inc, barW(barOf(r.name)));
/** Un vrai cran de plus ou de moins (disques, haltères, pile de la machine), ou null : il n'y en a pas. */
export function notch(r: Row, d: number): number | null {
  const v = nowOf(r), [lo, hi] = lim(r);
  if (!byLoad(r)) { const n = v.reps + d * (timed(r.name) ? 5 : 1); return n < lo || n > hi || (d > 0 && held(r.name) && n > r.reps) ? null : n; }
  if (v.w == null) return d > 0 || !held(r.name) ? start(r) : null;
  let n: number | null = round2(v.w + d * r.inc);
  if (!r.bw && d > 0) n = upLoad({ name: r.name, w: v.w, inc: r.inc });
  else if (!r.bw) { const g = nearLoad(r.name, n), floor = Math.min(v.w, barW(barOf(r.name))); n = g ? g.lo : n; if (n != null && (n < floor || n >= v.w)) n = null; }
  return n == null || n < lo || n > hi || (d > 0 && held(r.name) && r.w != null && n > r.w + 0.01) ? null : n;
}
function set(r: Row, n: number) { const v = (UI.off.v[r.key] ||= {}); if (byLoad(r)) v.w = n; else v.reps = n; UI.off.sure = false; }
const seen = () => { const R = offRows(), A = (UI.off?.add || []).map(norm), top = R.filter((r) => A.includes(norm(r.name))), rest = R.filter((r) => !top.includes(r)); return [...top, ...rest]; };
const unitOf = (r: Row) => (byLoad(r) ? U() : timed(r.name) ? 's' : 'reps');
export function offRowHTML(r: Row) {
  const v = nowOf(r), on = changed(r), l = byLoad(r), n = l ? v.w : v.reps, nm = esc(tr(r.name)), stop = offHold() || careLoad(r.name).l < 1 ? '' : zoned(r.name) ? tr('zone ménagée : pas plus lourd') : heldWhy(r.name).replace(/\.$/, ''), twin = offRows().filter((o) => norm(o.name) === norm(r.name)).length > 1;
  const was = l ? (r.w == null ? '' : loadTxt(r.w, r.bw)) : `${r.reps} ${unitOf(r)}`, sub = [on && was ? tr('avant : {x}', { x: was }) : '', stop, !on && twin ? `${r.min}-${r.max} ${timed(r.name) ? 's' : 'reps'}` : '', !l && r.w ? [loadTxt(r.w, r.bw), dumbTxt(r.name) ? tr(dumbTxt(r.name)) : ''].filter(Boolean).join(' ') : !on && l && r.bw ? tr(r.w > 0 ? 'lest' : 'assistance') : !on && l && dumbTxt(r.name) ? tr(dumbTxt(r.name)) : ''].filter(Boolean).join(' · ');
  const b = (d: number) => `<button data-action="off-step" data-k="${esc(r.key)}" data-d="${d}" ${notch(r, d) == null ? 'disabled' : ''} aria-label="${nm}, ${tr(d < 0 ? 'moins' : 'plus')}">${ic(d < 0 ? 'minus' : 'plus')}</button>`;
  return `<div class="off-row ${on ? 'on' : ''}" data-k="${esc(r.key)}"><span class="grow"><b>${nm}</b>${sub ? `<small>${sub}</small>` : ''}</span><span class="rep-adj ${on ? 'on' : ''}">${b(-1)}<label class="off-in"><input type="text" inputmode="${l ? (r.bw ? 'text' : 'decimal') : 'numeric'}" autocomplete="off" maxlength="6" data-off="${esc(r.key)}" value="${n == null ? '' : l ? ld(n) : n}" placeholder="–" aria-label="${nm}, ${unitOf(r)}"><small>${unitOf(r)}</small></label>${b(1)}</span></div>`;
}
const listHTML = () => {
  const R = seen(), keep = UI.off.all || R.length <= SHOWN + 2 ? R : R.filter((r, i) => i < SHOWN || changed(r)), left = R.length - keep.length;
  return keep.map(offRowHTML).join('') + (left ? `<button class="tinted block" data-action="off-all" style="margin-top:10px">${tr('Voir les {n} autres', { n: left })}</button>` : '');
};

/* ---------- La feuille ---------- */
const PICKS: [number, string][] = [[0, 'Aujourd\'hui'], [1, 'Hier'], [3, 'Il y a quelques jours']];
const isBusy = () => { const a: any = S.active; return !!a?.items && a.kind !== 'cardio' && touched(a); };
export function offOpen(id = '') {
  if (isBusy()) { toast(tr('Finis d\'abord ta séance en cours.')); return; }
  const e = id ? all().find((x) => x.id === id) : null;
  UI.off = { id: e?.id || '', d: e?.d || addDays(dk(), -1), any: !!e, v: {}, add: [], all: false, sure: false };
  // modification : ce qui se défait encore se règle de nouveau ; ce qui a bougé depuis reste tel quel
  if (e) for (const r of offRows()) for (const o of e.x) if (norm(o.name) === norm(r.name)) { const p = o.p.find((q) => undoable(e, q, o.name) && (q.lib ? !r.at.length : r.at.some((a) => a.t.id === q.t && a.x.id === q.i))); if (p) UI.off.v[r.key] = byLoad(r) ? { w: p.now.w ?? null } : { reps: p.now.reps }; }
  offSheet(true);
}
export function offSheet(fresh = false) {
  const o = UI.off; if (!o) return; UI.pickFor = null;
  const today = dk(), hit = PICKS.find(([n]) => !o.any && o.d === addDays(today, -n)), hold = offHold(), body = $('#sheet-body'), y = fresh ? 0 : body.scrollTop;
  $('#sheet-title').textContent = tr(o.id ? 'Modifier ce que j\'ai noté' : 'Séances sans l\'app');
  body.innerHTML = `<p class="small muted center off-top">${tr('Mets à jour ce que tu soulèves. Ça règle tes prochaines charges, sans compter comme une séance.')}</p>
    <div class="section-label">${tr('La dernière fois')}</div>
    <div class="chips off-when">${PICKS.map(([n, l]) => `<button class="chip ${hit?.[0] === n ? 'on' : ''}" aria-pressed="${hit?.[0] === n}" data-action="off-when" data-n="${n}">${tr(l)}</button>`).join('')}<button class="chip ${hit ? '' : 'on'}" aria-pressed="${!hit}" data-action="off-when" data-n="x">${tr('Une date')}</button></div>
    ${hit ? '' : `<label class="field off-date"><span>${tr('Date')}</span><input type="date" id="off-date" value="${esc(o.d)}" min="${addDays(today, -365)}" max="${today}"></label>`}
    <div class="section-label">${tr('Ce que tu soulèves maintenant')}</div>
    ${hold ? `<p class="ob-limit warn">${ic('info')}<span>${hold}</span></p>` : ''}
    <div id="off-list">${listHTML()}</div>
    <button class="tinted block with-ic" data-action="off-add" style="margin-top:10px">${ic('plus')}${tr('Ajouter un exercice')}</button>
    <p class="small muted off-info">${tr('Ni série, ni records, ni historique. Pour que ça compte, ajoute plutôt une séance passée.')}</p>
    ${o.id ? '' : `<button class="plain block" data-action="he-past">${tr('Ajouter une séance passée')}</button>`}
    ${o.id ? '' : `<div id="off-log">${offLogHTML()}</div>`}
    <button class="plain block" data-action="sheet-close">${tr('Annuler')}</button>
    <div class="go-stick"><div id="off-ask" role="alert"></div><button class="primary block big" data-action="off-save">${saveTxt()}</button></div>`;
  showSheet(); body.scrollTop = y;
}
const saveTxt = () => tr(offRows().some(changed) ? 'Enregistrer' : UI.off?.id ? 'Enregistrer' : 'Je me suis entraîné');
/** Une ligne seule se redessine : le défilement, le clavier et le lecteur d'écran restent où ils sont. */
function paintRow(key: string) {
  const r = offRows().find((x) => x.key === key), el = [...document.querySelectorAll<HTMLElement>('#off-list .off-row')].find((x) => x.dataset.k === key); if (!r || !el) return;
  const act = (document.activeElement as HTMLElement)?.dataset, t = document.createElement('div'); t.innerHTML = offRowHTML(r); const n = t.firstElementChild as HTMLElement; el.replaceWith(n);
  if (act?.action === 'off-step' && act.k === key) (n.querySelector(`[data-d="${act.d}"]:not(:disabled)`) as HTMLElement || n.querySelector('input'))?.focus({ preventScroll: true });
  $('#off-ask').innerHTML = ''; const b = $('[data-action="off-save"]'); if (b) b.textContent = saveTxt();
}
/** Valeur tapée. Vide : comme avant. Ce qui ne peut pas monter revient à ce qu'il était, et on dit pourquoi. */
export function offTyped(t: { dataset: any; value: string }) {
  if (!UI.off) return; const r = offRows().find((x) => x.key === t.dataset.off); if (!r) return;
  const n = num(t.value), [lo, hi] = lim(r), was = byLoad(r) ? r.w : r.reps;
  if (n == null) delete UI.off.v[r.key];
  else {
    const t0 = byLoad(r) ? round2(n) : Math.round(n); let v = Math.min(hi, Math.max(lo, t0)); if (v !== t0) toast(tr('Valeur ramenée à {v}', { v: `${byLoad(r) ? ld(v) : v} ${unitOf(r)}` }));
    if (was != null && v > was && held(r.name)) { v = was; toast(offHold() || heldWhy(r.name)); }
    set(r, v);
  }
  UI.off.sure = false; paintRow(r.key);
}
export function offPick(name: string) { if (!UI.off) return; UI.off.add = [name, ...UI.off.add.filter((n) => norm(n) !== norm(name))]; offSheet(true); setTimeout(() => ($('#off-list .off-row [data-d="1"]') as HTMLElement)?.focus?.(), 60); }

/* ---------- Enregistrer ---------- */
/** Un saut qu'on n'attend pas : plus d'un quart (15 % s'il faut ménager) et plus d'un cran, la moitié en moins, beaucoup plus de reps. Une faute de frappe, le plus souvent : on demande. */
export function odd(r: Row): boolean {
  const v = nowOf(r);
  if (!byLoad(r)) return v.reps > Math.max(r.reps * 1.5, r.reps + (timed(r.name) ? 20 : 5)) || v.reps < r.reps / 2;
  if (r.bw) return Math.abs(v.w - r.w) > Math.max(2 * r.inc, U() === 'lb' ? 22 : 10);
  const ref = r.w ?? suggestWeight(r.name, undefined, undefined, r.reps); if (!(ref > 0)) return v.w > MAXW() / 4;
  const up = r.w == null ? 0.5 : capacityOf(profileOf()).gentle ? 0.15 : 0.25, one = r.w == null ? 0 : upLoad({ name: r.name, w: r.w, inc: r.inc }) || 0;
  return (v.w > ref * (1 + up) + 0.01 && v.w > one + 0.01) || v.w < ref / 2 - 0.01;
}
/** Pose la charge notée partout où cet exercice la suit, avec les règles d'une séance (session.ts, sameSlot et asleep). Rend les places touchées, pour pouvoir annuler. */
function putRow(r: Row, taken: Set<any>): Place[] {
  const v = nowOf(r), up = byLoad(r) && v.w > (r.w ?? 0) + 0.01, reps = byLoad(r) ? (up && r.w != null ? r.min : Math.min(r.max, Math.max(1, r.reps))) : v.reps;
  // au-dessus de la fourchette, au poids du corps : elle suit, dans les limites du coach
  const hi = !byLoad(r) ? Math.max(reps, r.max) : r.max, lo = hi > r.max ? Math.max(r.min, hi - (r.max - r.min)) : r.min, w = byLoad(r) ? v.w : r.w, out: Place[] = [];
  const write = (x: any, n: Snap): [Snap, Snap] => { const was = snap(x); Object.assign(x, { w: n.w ?? null, reps: n.reps, fails: 0 }, n.min != null ? { min: n.min, max: n.max } : {}); delete x.pre; delete x.limit; return [was, snap(x)]; };
  for (const { t, x } of r.at) { const [was, now] = write(x, { w, reps, ...(hi > r.max ? { min: lo, max: hi } : {}) }); taken.add(x); out.push({ t: t.id, i: x.id, was, now }); }
  // le même mouvement réglé autrement garde sa charge, sauf dans une séance qu'on ne fait plus (il suit la force du moment) et là où il n'en avait pas
  if (byLoad(r) && !r.bw && w > 0) for (const t of S.templates) for (const x of t.exercises || []) if (!taken.has(x) && norm(x.name) === norm(r.name) && !x.bw && !timed(x.name)) {
    const was = snap(x);
    if (x.w == null) { const n = firstAs(x, w, reps); if (!n) continue; Object.assign(x, n); } else if (!asleep(t, x, dk())) continue; else asNow(x, { name: r.name, w, reps, min: r.min, max: r.max, outcome: 'done', bw: false }, { w, reps, kind: 'same' }, undefined, held(r.name));
    x.pre = undefined; const now = snap(x); taken.add(x); if (!same(was, now)) out.push({ t: t.id, i: x.id, was, now });
  }
  for (const [i, x] of (S.active?.src || []).entries()) if (norm(x.name) === norm(r.name) && near(x.w ?? null, r.w) && (x.min ?? x.reps) === r.min && (x.max ?? x.reps) === r.max) { const [was, now] = write(x, { w, reps, ...(hi > r.max ? { min: lo, max: hi } : {}) }); out.push({ t: loose(), i: String(i), was, now }); }   // séance hors programme ouverte, pas commencée
  const k = norm(r.name), L = own(S.library, k), was = L ? snap(L) : undefined; S.library = S.library || {};
  S.library[k] = { ...(L || {}), w, reps, min: lo, max: hi, inc: r.inc, fails: 0, bw: r.bw }; delete S.library[k].pre;
  return [...out, { lib: 1, ...(was ? { was } : {}), now: snap(S.library[k]) }];
}
/** Défait une note : les charges d'avant reviennent là où elles n'ont pas bougé depuis. keep : exercices laissés tels quels. Rend le nombre d'exercices qui ont bougé. */
function revert(e: any, keep: any[] = []): number {
  let moved = 0;
  for (const o of [...e.x].reverse().filter((x) => !keep.includes(x)).sort((a, b) => (b.at ?? e.at) - (a.at ?? e.at))) {   // la plus récente d'abord, et elle quitte la note : celle d'avant peut alors se défaire
    const ok = o.p.some((p) => undoable(e, p, o.name)); if (!ok || o.p.some((p) => !p.lib && exAt(p, o.name) && !undoable(e, p, o.name))) moved++;
    for (const p of [...o.p].reverse()) if (undoable(e, p, o.name)) { if (p.lib && !p.was) delete S.library[norm(o.name)]; else back(exAt(p, o.name), p.was || {}); }
    // une note plus récente gardait celle-ci comme « avant » : annulée à son tour, elle ramènerait une charge qui n'existe plus
    for (const p of o.p) { const b = nextOff(e, o.name, p); if (b?.was && same(b.was, p.now)) { if (p.was) b.was = p.was; else delete b.was; } }
    e.x = e.x.filter((x) => x !== o);
  }
  return moved;
}
const NL = () => (S.off = all().slice().sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : a.at - b.at)).slice(-KEEP));
/** Enregistre ce qui est à l'écran. Rend la note, sans rien publier ni compter. */
export function offPut(): any {
  const o = UI.off, old = edited(), R = offRows().filter(changed), V = R.map((r) => ({ r, v: { ...o.v[r.key] } })), today = dk(), top = Math.max(0, ...all().map((e) => e.at)), clock = Date.now();
  const e: any = { id: old?.id || uid(), d: o.d > today ? today : o.d, at: top >= clock && top < clock + 1000 ? top + 1 : clock, x: [] };   // jamais deux notes au même instant : la plus récente décide
  redoDay(() => {
    if (old) { const K = old.x.filter((x) => !x.p.some((p) => undoable(old, p, x.name))); e.x.push(...K.map((x) => ({ at: old.at, ...x }))); revert(old, K); S.off = all().filter((x) => x !== old); }
    const taken = new Set<any>(R.flatMap((r) => r.at.map((a) => a.x)));
    for (const { r } of V) e.x.push({ name: r.name, inc: r.inc, ...(r.bw ? { bw: true } : {}), ...(r.w && !byLoad(r) ? { rep: true } : {}), p: putRow(r, taken) });
    S.off = [...all(), e]; NL();
  });
  save(); return e;
}
function offDel(id: string) {
  const e = all().find((x) => x.id === id); if (!e) return; let moved = 0; const at = loose(), was = JSON.stringify([S.templates, S.library, S.off, S.active?.src || null]);
  redoDay(() => { moved = revert(e); S.off = all().filter((x) => x !== e); }); save();
  return { moved, undo: () => { if (all().some((x) => x.id === id)) return; const [t, l, f, src] = JSON.parse(was); redoDay(() => { S.templates = t; S.library = l; S.off = f; if (at && at === loose()) S.active.src = src; }); save(); render(); } };
}

/* ---------- Le petit journal ---------- */
export function offLogHTML() {
  const L = [...all()].sort((a, b) => b.at - a.at); if (!L.length) return '';
  const row = (e) => { const X = e.x.filter((o) => o.p[0]?.now), say = X.slice(0, 3).map((o) => { const p = o.p[0]; return `${esc(tr(o.name))} ${p.was && valTxt(o, p.was) !== valTxt(o, p.now) && (p.was.w || !p.now.w) ? `${valTxt(o, p.was)} → ` : ''}${valTxt(o, p.now)}`; }).join(', ');
    return `<div class="off-log"><b>${fmtDate(e.d, { day: 'numeric', month: 'long', ...(daysBetween(e.d, dk()) > 300 ? { year: 'numeric' } : {}) })}</b><small>${X.length ? say + (X.length > 3 ? ` ${tr('et {n} de plus', { n: X.length - 3 })}` : '') : tr('Charges inchangées')}</small><span class="off-acts"><button class="plain mini" data-action="off-edit" data-id="${esc(e.id)}">${tr('Modifier')}</button><button class="plain mini" data-action="off-undo" data-id="${esc(e.id)}">${tr('Retirer')}</button></span></div>`; };
  const n = UI.off?.logAll ? L.length : LOG_N;
  return `<div class="section-label">${tr('Notées sans l\'app')}</div>${L.slice(0, n).map(row).join('')}${L.length > n ? `<button class="plain block" data-action="off-logs">${tr('Voir les {n} autres', { n: L.length - n })}</button>` : ''}`;
}
/** Quelque chose de réglé, pas encore enregistré (saisie.ts › « Reprendre »). */
const offDraft = () => !!UI.off && Object.keys(UI.off.v).length > 0 && offRows().some(changed);

/** Feuille quittée. stop : « Annuler » ; sinon ce qui était réglé se reprend d'un appui. */
export function offLeave(stop = false) {
  const o = UI.off; if (!o || !document.querySelector('#off-list')) return;
  const keep = !stop && offDraft(); UI.off = null; if (keep) toast(tr('Modifications non enregistrées'), () => { UI.off = o; offSheet(true); }, tr('Reprendre'));
}
/** Date choisie : jamais à venir, un an au plus. */
export function offDate(t: { value: string }) { const v = t.value, k = dk(); if (/^\d{4}-\d\d-\d\d$/.test(v) && !isNaN(+new Date(v))) UI.off.d = v > k ? k : v < addDays(k, -365) ? addDays(k, -365) : v; t.value = UI.off.d; }

export const ACTIONS_OFF: Record<string, (el: any) => any> = {
  'off-open': () => { buzz(6); offOpen(); },
  'off-edit': (el) => { buzz(6); offOpen(el.dataset.id); },
  'off-when': (el) => { const o = UI.off; if (!o) return; const n = el.dataset.n; o.any = n === 'x'; if (n !== 'x') o.d = addDays(dk(), -n); buzz(6); offSheet(); (document.querySelector(n === 'x' ? '#off-date' : `.off-when [data-n="${n}"]`) as HTMLElement)?.focus?.({ preventScroll: true }); },
  'off-step': (el) => { const r = UI.off && offRows().find((x) => x.key === el.dataset.k), n = r ? notch(r, +el.dataset.d) : null; if (n == null) return; set(r, n); buzz(6); paintRow(r.key); srSay(`${byLoad(r) ? ld(n) : n} ${unitOf(r)}`); },
  'off-all': () => { UI.off.all = true; buzz(6); offSheet(); },
  'off-logs': () => { UI.off.logAll = true; $('#off-log').innerHTML = offLogHTML(); },
  'off-add': () => { UI.pickFor = 'off'; openExPicker(); },
  'off-save': () => {
    const o = UI.off; if (!o) return; if (isBusy()) { toast(tr('Finis d\'abord ta séance en cours.')); return; }
    const R = offRows().filter(changed), W = R.filter(odd);
    if (W.length && !o.sure) {   // une valeur changée ensuite repose la question (set)
      o.sure = true; buzz([25, 50, 25]); const t = (r: Row) => `${tr(r.name)} ${byLoad(r) ? `${r.w == null ? '' : `${loadTxt(r.w, r.bw) || tr('poids du corps')} → `}${loadTxt(nowOf(r).w, r.bw) || tr('poids du corps')}` : `${r.reps} → ${nowOf(r).reps} ${unitOf(r)}`}`;
      $('#off-ask').innerHTML = `<p class="ob-limit warn step-ask">${ic('info')}<span>${tr('Gros écart : {x}. C\'est bien ça ?', { x: esc(W.slice(0, 2).map(t).join(', ') + (W.length > 2 ? ` ${tr('et {n} de plus', { n: W.length - 2 })}` : '')) })}</span></p>`;
      $('[data-action="off-save"]').textContent = tr('Oui, enregistrer'); return;
    }
    const e = offPut(), n = R.length, edit = !!o.id; UI.off = null; closeSheet(); buzz(20); render();
    toast(n ? tr(pl(n) ? 'Noté : {n} exercices mis à jour. Ta série et tes records ne bougent pas.' : 'Noté : {n} exercice mis à jour. Ta série et tes records ne bougent pas.', { n }) : tr('Noté. Ta série et tes records ne bougent pas.'), edit ? undefined : () => { offDel(e.id); render(); });
  },
  'off-undo': (el) => {
    const e0 = all().find((x) => x.id === el.dataset.id), reps = !!e0?.x.length && e0.x.every((o: any) => o.rep || !o.p.some((p: any) => p.now?.w)), r = offDel(el.dataset.id); if (!r) return; buzz(10); render(); if (UI.off) { UI.off.v = {}; offSheet(); }
    toast(r.moved ? tr(pl(r.moved) ? 'Retirée. {n} exercices ont bougé depuis : ils gardent leur réglage.' : 'Retirée. {n} exercice a bougé depuis : il garde son réglage.', { n: r.moved }) : tr(reps ? 'Retirée. Tes répétitions d\'avant sont revenues.' : 'Retirée. Tes charges d\'avant sont revenues.'), () => { r.undo(); if (UI.off && !$('#sheet').hidden) offSheet(); });
  },
};
