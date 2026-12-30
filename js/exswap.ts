/* Stedy · exswap.ts (v0.10.377) : changer les exercices d'une séance du programme (l'écran est dans settings.ts › editTplView).
   Remplacer : un bouton sur chaque ligne, les exercices proches d'abord, un toucher et c'est fait (« Annuler » rend tout).
   Ranger : maintenir une ligne et la glisser. Retirer : tout de suite, avec « Annuler ». */
import { $, CATALOG, S, U, UI, catalogOf, equipSet, equipTxt, esc, exerciseSetup, fits, groupOf, kg, newExercise, norm, openExPicker, save, shortGroup, timed, tplById, uid } from './core.ts';
import { careLoad, neckAsked, neckNo } from './care.ts';
import { demoSlot, fillDemos } from './demo.ts';
import { own, tr } from './i18n.ts';
import { hidPut } from './made.ts';
import { mamaFlag } from './mama.ts';
import { ssTidy, xIndex } from './main.ts';
import { planExercise, profileOf, swapRank } from './plan.ts';
import { render } from './render.ts';
import { buzz, closeSheet, ic, showSheet, toast } from './ui.ts';

const SHOWN = 6;
const cur = () => { const t = tplById(UI.editTpl), x = t?.exercises?.find((e) => e.id === UI.xr?.id); return x ? { t, x } : null; };
/** Les autres séances où cet exercice est prévu pareil : réglé autrement (lourd 3-5, léger 12-15), il garde sa place et sa charge. */
const twins = (t, x) => S.templates.filter((o) => o !== t && !o.cardio).map((o) => ({ t: o, x: (o.exercises || []).find((e) => norm(e.name) === norm(x.name) && e.min === x.min && e.max === x.max) })).filter((o) => o.x);

/** Les exercices proches, du plus au moins proche : faisables avec le matériel du profil, jamais un exercice écarté (grossesse, zone ménagée, cou). */
export function nearEx(t, x): any[] {
  const g = groupOf(x.name); if (!g || (g === 'Cou' && !neckAsked())) return [];
  const p = profileOf(), taken = new Set<string>(t.exercises.map((e) => norm(e.name))), allow = equipSet(p);
  const mine = Object.values<any>(S.customEx || {}).filter((c) => c?.g === g && c.name && !(CATALOG as any)[g].some((r) => norm(r[0]) === norm(c.name))).map((c) => [c.name, 0, 0, 0, 0, c.equip, c.pattern]);
  return [...mine, ...(CATALOG as any)[g]].filter((c) => fits(allow, c[0], c[5]) && !taken.has(norm(c[0])) && !neckNo(c[0], p) && !mamaFlag(c[0])?.swap && careLoad(c[0]).l < 2)
    .map((c, i) => [swapRank(c, x.name, p), i, c]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map((r) => r[2]);
}
const row = (c) => { const w = exerciseSetup(c[0]).w; return `<div class="ex-pick-row"><button class="food-row" data-action="x-pick" data-name="${esc(c[0])}">${demoSlot(c[0])}<span class="grow"><b>${esc(tr(c[0]))}</b><br><span class="small muted">${equipTxt(c[5])}${w ? ` · ${kg(w)}\u00a0${U()}` : ''}</span></span></button><button class="ex-peek" data-action="ex-peek" data-name="${esc(c[0])}" aria-label="${esc(tr('Bien faire : {x}', { x: tr(c[0]) }))}">${ic('info')}</button></div>`; };
export function nearHTML(t, x) {
  const all = nearEx(t, x), L = UI.xr?.more || all.length <= SHOWN + 2 ? all : all.slice(0, SHOWN), P = catalogOf(x.name)?.pattern, same = L.filter((c) => c[6] === P), rest = L.filter((c) => c[6] !== P), g = groupOf(x.name), tw = twins(t, x);
  const head = (l) => `<div class="ex-group-head"><b>${l}</b></div>`, sec = (l, R) => (R.length ? `<div class="ex-group">${head(l)}${R.map(row).join('')}</div>` : '');
  return `${tw.length ? `<button class="x-ss xr-all ${UI.xr?.all ? 'on' : ''}" data-action="xr-all" aria-pressed="${!!UI.xr?.all}"><span class="grow"><b>${tr('Changer aussi dans')}</b><small>${esc(tw.map((o) => tr(o.t.name)).join(', '))}</small></span><i class="x-ss-sw"></i></button>` : ''}
    <div class="ex-flat xr-list">${sec(tr('Même mouvement'), same)}${sec(same.length ? tr('Autre mouvement, même muscle') : esc(tr(shortGroup(g || ''))), rest)}</div>
    ${L.length < all.length ? `<button class="plain block" data-action="xr-more">${tr('Voir les {n} autres', { n: all.length - L.length })}</button>` : ''}
    <button class="tinted block with-ic xr-find" data-action="xr-find">${ic('search')}${tr('Chercher un autre exercice')}</button>`;
}
function draw() {
  const c = cur(); if (!c) return closeSheet();
  $('#sheet-title').textContent = tr('Remplacer {x}', { x: tr(c.x.name) });
  $('#sheet-body').innerHTML = nearHTML(c.t, c.x); showSheet(); fillDemos();
}

/** Un exercice qui quitte le programme garde sa charge du moment, comme quand on refait son programme (plan.ts) : remis plus tard, il ne repart pas de rien. Rend de quoi revenir en arrière. */
export function keepLoad(x, gone: any[] = [x]): () => void {
  const k = norm(x.name); if (S.templates.some((t) => (t.exercises || []).some((y) => !gone.includes(y) && norm(y.name) === k)) || !(x.w != null || x.bw)) return () => {};
  const lib: any = S.library || (S.library = {}), was = own(lib, k), put = { w: x.w, reps: x.reps, min: x.min, max: x.max, inc: x.inc, fails: x.fails || 0, bw: !!x.bw, ...(x.pre ? { pre: x.pre } : {}) };
  lib[k] = put;
  const sig = JSON.stringify(put);   // une synchro recrée S : comparé par contenu
  return () => { if (JSON.stringify(S.library?.[k]) !== sig) return; if (was) S.library[k] = was; else delete S.library[k]; };
}
/** Remontée en cours d'un exercice qui n'est plus dans le programme : elle revient avec lui. */
export const preOf = (name, w) => { const k = norm(name), p = S.templates.some((t) => t.exercises?.some((y) => norm(y.name) === k)) ? null : own(S.library, k)?.pre; return p > w ? { pre: p } : {}; };
/** Le nouvel exercice : sa charge et ses reps s'il est connu, sinon celles que le programme donnerait à ce profil (jeunes, 55 ans et plus). */
function setupOf(name) {
  const nx: any = newExercise(name), had = S.templates.some((t) => t.exercises?.some((y) => norm(y.name) === norm(name))) || own(S.library, norm(name));
  const c = had ? null : (CATALOG as any)[groupOf(name) || '']?.find((r) => norm(r[0]) === norm(name)); if (!c) return { ...nx, ...preOf(name, nx.w) };
  const p: any = planExercise(c, profileOf()); return { ...nx, min: p.min, reps: p.reps, max: p.max, w: p.w, rest: p.rest, sets: p.sets, ...(p.bw ? { bw: true } : {}) };
}
/** Pose « name » à la place de l'exercice choisi, à la même place, avec autant de séries. Appelé par main.ts › x-pick, après les questions du cou. */
export function swapIn(name) {
  const c = cur(); if (!c) { UI.xr = null; UI.pickFor = null; closeSheet(); return; }
  const has = (t) => t.exercises.some((e) => norm(e.name) === norm(name));
  if (has(c.t)) { toast(tr('Déjà dans la séance')); if (!$('#ex-list') && !document.querySelector?.('.xr-list')) openExPicker(true); return; }   // depuis « Exercice perso » : retour à la liste
  const from = c.x.name, L = [c, ...(UI.xr.all ? twins(c.t, c.x).filter((o) => !has(o.t)) : [])], was = L.map((o) => ({ t: o.t.id, id: o.x.id, x: JSON.stringify(o.x) })), nx = setupOf(name), neck = (groupOf(from) === 'Cou') !== (groupOf(name) === 'Cou');
  const load = keepLoad(c.x, L.map((o) => o.x));
  const other = groupOf(from) !== groupOf(name) || groupOf(name) === 'Cou' || timed(name) !== timed(from);   // autre muscle, cou, exercice tenu : la technique et la progression choisies ne suivent pas
  L.forEach(({ t, x }, i) => {
    if (t.rotation === false) was[i].id = x.id = uid();   // hors programme : sa charge vient d'être posée (session.ts › asleep, qui date l'exercice par son identifiant)
    const { id: _id, sets, ...set } = nx; for (const k of ['bw', 'pre', 'uni', 'limit', ...(other ? ['tech', 'prog'] : [])]) delete x[k];
    Object.assign(x, set, neck ? { sets } : {});
    if ((S.care?.hid?.[t.id] || []).some((n) => norm(n) === norm(from))) hidPut(t.id, [...S.care.hid[t.id], name]);   // choisi pour une raison de santé : son remplaçant se tait aussi chez les amis (made.ts)
  });
  UI.xr = null; UI.pickFor = null; UI.xW = null; buzz(8); closeSheet(); save(); render(); flash(c.x.id);
  toast(tr('{a} remplacé par {b}', { a: tr(from), b: tr(name) }) + (L.length > 1 ? ` · ${L.map((o) => tr(o.t.name)).join(', ')}` : ''), () => {
    for (const w of was) { const x: any = tplById(w.t)?.exercises?.find((e) => e.id === w.id); if (!x || norm(x.name) !== norm(name)) continue; for (const k of Object.keys(x)) delete x[k]; Object.assign(x, JSON.parse(w.x)); }
    load(); save(); render();
  });
}
/** La ligne qui vient de changer s'éclaire un instant. */
const flash = (id) => document.querySelector?.(`.xcard[data-x="${CSS.escape(String(id))}"]`)?.classList.add('x-new');

/** Déplace une ligne ; les enchaînements qu'elle touchait sont défaits (comme Monter et Descendre). */
export function moveEx(a: any[], from: number, to: number) {
  if (from === to || !a[from] || to < 0 || to >= a.length) return false;
  const cut = (k) => { if (a[k]?.ss) a[k].ss = false; };
  cut(from - 1); cut(from); const [x] = a.splice(from, 1); a.splice(to, 0, x); cut(to - 1); ssTidy(a); return true;
}
/* v0.10.378 · Maintenir une ligne, n'importe où, la soulève ; on la glisse à sa place. Un toucher court ouvre toujours la ligne, un glissement rapide fait défiler. */
const HOLD = 280;
let G: any = null, W: any = null, ate = 0;
const wait0 = () => { if (W) clearTimeout(W.t); W = null; };
function press(e: PointerEvent) {
  wait0(); const top = (e.target as HTMLElement)?.closest?.<HTMLElement>('.x-list .x-top'); if (!top || e.button || G || e.isPrimary === false) return;
  const el = top.closest<HTMLElement>('.xcard')!; if (el.parentElement!.querySelectorAll('.xcard').length < 2) return;
  W = { el, x: e.clientX, y: e.clientY, id: e.pointerId, t: setTimeout(lift, HOLD) };
}
function lift() {
  const w = W; W = null; if (!w?.el.isConnected) return; const el: HTMLElement = w.el;
  el.classList.add('x-drag');   // d'abord : une ligne ouverte se replie, les places se mesurent ensuite
  const R = [...el.parentElement!.querySelectorAll<HTMLElement>('.xcard')], from = R.indexOf(el), at = R.map((r) => { const b = r.getBoundingClientRect(); return { y: b.top + scrollY, h: b.height }; });
  G = { el, R, at, from, to: from, y0: w.y + scrollY, y: w.y, id: w.id, tpl: UI.editTpl, x: el.dataset.x }; try { el.setPointerCapture(w.id); } catch (err) { /* ignoré */ }
  el.parentElement!.classList.add('sorting'); buzz(14); G.raf = requestAnimationFrame(edge);
}
function place() {
  const { el, R, at, from } = G, dy = Math.max(at[0].y - at[from].y, Math.min(at.at(-1).y + at.at(-1).h - at[from].y - at[from].h, G.y + scrollY - G.y0)), top = at[from].y + dy, end = top + at[from].h;
  // la ligne prend la place d'une autre quand son bord en passe la moitié
  let to = from; for (let i = 0; i < at.length; i++) { const mid = at[i].y + at[i].h / 2; if (i < from && top < mid) { to = i; break; } if (i > from && end > mid) to = i; }
  if (to !== G.to) { G.to = to; buzz(4); }
  el.style.transform = `translateY(${dy}px)`;
  R.forEach((r, i) => { if (r !== el) r.style.transform = i > from && i <= to ? `translateY(${-at[from].h}px)` : i < from && i >= to ? `translateY(${at[from].h}px)` : ''; });
}
/** Près du bord, la page défile. */
function edge() { if (!G) return; const v = G.y < 110 ? -7 : G.y > innerHeight - 130 ? 7 : 0; if (v && G.on) { scrollBy(0, v); place(); } G.raf = requestAnimationFrame(edge); }
function drop(ok: boolean) {
  if (!G) return; const { R, el, to, x, tpl } = G; cancelAnimationFrame(G.raf); ate = G.on ? performance.now() : 0; G = null;
  R.forEach((r) => { r.style.transform = ''; }); el.classList.remove('x-drag'); el.parentElement?.classList.remove('sorting');
  const a = UI.editTpl === tpl ? tplById(tpl)?.exercises : null, i = a ? a.findIndex((e) => e.id === x) : -1;   // une synchro a pu changer la liste pendant le geste
  if (ok && i >= 0 && moveEx(a, i, Math.min(to, a.length - 1))) { save(); render(); }
}
if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
  document.addEventListener('pointerdown', press as any);
  document.addEventListener('pointermove', (e: PointerEvent) => {
    if (W && e.pointerId === W.id && Math.hypot(e.clientX - W.x, e.clientY - W.y) > 8) wait0();
    if (!G || e.pointerId !== G.id) return; G.y = e.clientY; G.on ||= Math.abs(G.y + scrollY - G.y0) > 6; if (G.on) place();
  });
  document.addEventListener('pointerup', (e: PointerEvent) => { wait0(); if (G && e.pointerId === G.id) drop(true); });
  document.addEventListener('pointercancel', () => { wait0(); drop(false); });
  // la ligne qu'on vient de poser ne s'ouvre pas, et l'appui long n'ouvre pas le menu du téléphone
  addEventListener('click', (e) => { if (ate && performance.now() - ate < 350) { e.preventDefault(); e.stopImmediatePropagation(); } ate = 0; }, true);
  document.addEventListener('contextmenu', (e) => { if (G || (e.target as HTMLElement)?.closest?.('.x-list .x-top')) e.preventDefault(); });
}
/** Ligne soulevée : ni défilement, ni passage à l'onglet voisin (gestes.ts). Posé sur la liste après chaque affichage (render.ts) : ajouté pendant le geste, Chrome n'en tient pas compte. */
const still = (e: Event) => { if (!G) return; if (e.cancelable) e.preventDefault(); e.stopPropagation(); };
export function holdList() { document.querySelector?.('#view .x-list')?.addEventListener?.('touchmove', still, { passive: false }); }

export const ACTIONS_XSWAP: Record<string, (el?: any) => any> = {
  'x-swap': (el) => { UI.xr = { id: el.dataset.id }; UI.pickFor = 'xswap'; buzz(6); const c = cur(); if (!c) return; if (nearEx(c.t, c.x).length) draw(); else openExPicker(); },
  'xr-all': (el) => { if (!UI.xr) return; UI.xr.all = !UI.xr.all; buzz(6); el.classList.toggle('on', UI.xr.all); el.setAttribute('aria-pressed', String(UI.xr.all)); },
  'xr-more': () => { if (!UI.xr) return; UI.xr.more = true; const y = $('#sheet-body').scrollTop; draw(); $('#sheet-body').scrollTop = y; },
  'xr-find': () => openExPicker(),
  'x-del': (el) => {
    const t = tplById(UI.editTpl), a = t?.exercises; if (!a) return; const i = xIndex(a, el); if (i < 0) return;
    const gone = a[i], prev = a[i - 1], link = !!prev?.ss, ss = !!gone.ss, load = keepLoad(gone), id = t.id;
    a.splice(i, 1); if (prev?.ss && !ss) prev.ss = false; ssTidy(a); UI.openX = null; buzz(8); save(); render();
    toast(tr('{x} retiré', { x: tr(gone.name) }), () => {
      const b = tplById(id)?.exercises; if (!b || b.some((e) => e.id === gone.id)) return;
      const pv = prev && b.find((e) => e.id === prev.id), at = pv ? b.indexOf(pv) + 1 : 0, near = !prev || !!pv; b.splice(near ? at : Math.min(i, b.length), 0, gone);
      gone.ss = ss; if (!ss) delete gone.ss; if (link && pv) pv.ss = true; ssTidy(b); load(); save(); render();
    });
  },
};
