/* v0.10.241 · La même séance, ailleurs : salle fermée, voyage, chez soi.
   Chaque exercice infaisable avec le matériel du jour est remplacé (même muscle, même mouvement de préférence, à la portée du profil).
   Rien d'autre ne change : le programme garde ses exercices et ses charges, la séance compte dans la rotation. S.active.at = matériel du jour. */
import { plusTag } from './plusui.ts';
import { isCardio } from './cardio.ts';
import { $, CATALOG, JOINT, S, SWAP_RESET, UI, autoPick, capacityOf, catalogOf, equipPickHTML, equipSet, esc, exerciseSetup, fits, groupOf, haveToggle, kg, lvOf, nextTemplate, norm, placeDefaults, placeOf, save, timed, tooLight, tplById, U, turnFirst } from './core.ts';
import { pl, tr } from './i18n.ts';
import { cueOf, profileOf } from './plan.ts';
import { plusAsk } from './plus.ts';
import { dayItems, startSession, sugFor } from './session.ts';
import { buzz, closeSheet, ic, showSheet, toast } from './ui.ts';

export type Place = { place?: string; equip?: string; bands?: boolean; bench?: boolean; kb?: boolean; pbar?: boolean };
/** Le profil avec le matériel du jour : pour choisir un remplaçant pendant une séance faite ailleurs. */
let day: Place | null = null;
export const gearNow = () => ({ ...profileOf(), ...(day || S.active?.at || {}) });
/** v0.10.280 · Le temps d'un calcul, avec ce matériel : la feuille « Chez moi, en voyage » choisissait les remplaçants avec celui du profil. */
export function withGear<V>(at: Place | null, fn: () => V): V { const was = day; if (at) day = at; try { return fn(); } finally { day = was; } }

/** Remplaçant d'un exercice avec ce matériel : même mouvement d'abord, puis la difficulté qui va avec le niveau. */
export function awayAlt(name: string, p: any, taken: Set<string>) {
  const g = groupOf(name), P = catalogOf(name)?.pattern, allow = equipSet(p), { cap, gentle } = capacityOf(p), want = Math.min(cap, { new: 1, mid: 2, adv: 3 }[p.level as string] || 1);
  if (!g) return null;
  const L = CATALOG[g].filter((c) => autoPick(c, allow) && fits(allow, c[0], c[5]) && !taken.has(norm(c[0])) && lvOf(c) <= cap && !(gentle && JOINT.has(c[0])));
  // même mouvement ; avec une charge si on en a une ; pas de saut à la place d'un exercice de force ; puis la difficulté du niveau
  const load = (c) => ('dbc'.includes(c[5]) ? 2 : c[5] === 'e' ? 1 : 0), jump = (c) => /saut/i.test(c[0]);
  return L.sort((a, b) => +(b[6] === P) - +(a[6] === P) || +jump(a) - +jump(b) || load(b) - load(a) || Math.abs(lvOf(a) - want) - Math.abs(lvOf(b) - want))[0]?.[0] || null;
}
/** Exercices d'une séance adaptés au matériel ; changes : { from, to } (to null : rien d'équivalent, l'exercice saute aujourd'hui). */
export function awayAdjust(items: any[], at: Place) {
  const p = { ...profileOf(), ...at }, allow = equipSet(p), ok = (x) => { const c = catalogOf(x.name); return !c?.equip || fits(allow, c.name, c.equip); };
  const taken = new Set<string>(items.filter(ok).map((x) => norm(x.name))), out: any[] = [], changes: { from: string; to: string | null }[] = [];
  for (const it of items) {
    if (ok(it)) { out.push(it); continue; }
    const alt = awayAlt(it.name, p, taken);
    changes.push({ from: it.name, to: alt });
    if (!alt) { if (out.length && out[out.length - 1].ss) out[out.length - 1] = { ...out[out.length - 1], ss: false }; continue; }
    taken.add(norm(alt)); const st = exerciseSetup(alt);
    out.push({ ...it, name: alt, w: st.w, reps: st.reps, min: st.min, max: st.max, inc: st.inc, fails: st.fails, bw: !!st.bw, note: cueOf(alt), orig: it.orig || it.name, ...SWAP_RESET });
  }
  return { items: out, changes };
}
/** Note en tête de séance. */
export const awayNote = (a) => (a.at ? `<p class="soft-note care-sn">${ic(a.at.place === 'home' ? 'home' : 'steps')}<span>${tr('Séance adaptée à ton matériel du jour. Ton programme ne change pas.')}</span></p>` : '');

/* ---------- La feuille ---------- */
const lifts = () => turnFirst(S.templates).filter((t) => !isCardio(t) && !t.emergency && t.exercises?.length);
export function openAway() {
  const n = nextTemplate(), L = lifts(); if (!L.length) { toast(S.templates.length ? tr('Ta séance se fait partout : ceci adapte la musculation.') : tr('Aucune séance dans ton programme.')); return; }
  const last = S.settings.away, home = placeOf(profileOf());
  UI.away = { tpl: n && !isCardio(n) ? n.id : L[0].id, at: last && typeof last === 'object' && last.equip ? { ...last } : placeDefaults(home === 'bw' ? 'home' : home === 'home' ? 'bw' : 'home') };
  paint(); showSheet();
}
function paint() {
  const { tpl, at } = UI.away!, t = tplById(tpl), L = lifts(), A = awayAdjust(t.exercises, at), items = dayItems(t, { at }).items, gone = A.changes.filter((c) => !c.to);   // v0.10.280 : la séance telle qu'elle s'ouvrira (le remplaçant d'une zone ménagée était choisi avec le matériel de la salle)
  const line = (x) => { const w = x.bw ? null : x.w ?? sugFor(x); return `<div><span>${esc(tr(x.name))}${x.orig ? `<small>${tr('à la place de {x}', { x: esc(tr(x.orig)) })}</small>` : ''}</span><b>${x.sets} × ${x.reps}${timed(x.name) ? ' s' : ''}${w ? ` · ${x.w == null && tooLight(x.name, w) ? tr('très léger') : `${kg(w)} ${U()}`}` : ''}</b></div>`; };
  const y = $('#sheet-body').scrollTop;
  $('#sheet-title').textContent = tr('Chez moi, en voyage');
  $('#sheet-body').innerHTML = `${L.length > 1 ? `<div class="chips away-t">${L.map((x) => `<button class="chip ${x.id === tpl ? 'on' : ''}" aria-pressed="${x.id === tpl}" data-action="away-tpl" data-id="${esc(x.id)}">${esc(tr(x.name))}</button>`).join('')}</div>` : ''}
    ${equipPickHTML({ ...profileOf(), ...at }, 'away-place', 'away-have', true).replace(/<p class="eq-note">[\s\S]*?<\/p>/, '')}
    <div class="pace-list away-list" aria-live="polite">${items.map(line).join('')}${gone.map((c) => `<div class="out"><span>${esc(tr(c.from))}</span><b>${tr('pas aujourd\'hui')}</b></div>`).join('')}</div>
    <p class="small muted center">${A.changes.length ? tr(pl(A.changes.length) ? '{n} exercices changent, pour aujourd\'hui seulement.' : '{n} exercice change, pour aujourd\'hui seulement.', { n: A.changes.length }) : tr('Tout est faisable avec ce matériel.')}</p>
    <button class="primary block big with-ic" data-action="away-go" ${items.length ? '' : 'disabled'}>${ic('play')}${tr('Démarrer')}${plusTag('on-btn')}</button>
    <button class="plain block" data-action="sheet-close">${tr('Annuler')}</button>`;
  $('#sheet-body').scrollTop = y;
}
export const ACTIONS_AWAY: Record<string, (el: any) => any> = {
  'away-open': () => openAway(),
  'away-tpl': (el) => { UI.away!.tpl = el.dataset.id; buzz(6); paint(); },
  'away-place': (el) => { UI.away!.at = placeDefaults(el.dataset.v); buzz(6); paint(); },
  'away-have': (el) => { UI.away!.at = haveToggle({ ...profileOf(), ...UI.away!.at }, el.dataset.k); buzz(6); paint(); },
  // v0.10.315 : regarder et régler est libre, démarrer est dans Forme+ (une séance déjà commencée ailleurs se reprend et se refait sans)
  'away-go': () => { const A = UI.away; if (!A) return; plusAsk('away', () => { UI.away = null; S.settings.away = A.at; save(); closeSheet(); startSession(A.tpl, { at: A.at }); }); },
};
