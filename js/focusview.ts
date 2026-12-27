/* Stedy · focusview.ts (v0.10.318) : l'écran « Mes priorités ». Les règles et les chiffres sont dans focus.ts.
   1. un but tout prêt, ou « À la carte » : 1 à 3 muscles, touchés sur le corps dessiné ou dans la liste ;
   2. ce que ça change, avec SES séries : avant et après, muscle par muscle, puis séance par séance ;
   3. un appui l'applique, et ça s'annule. Tout le monde voit l'aperçu ; appliquer est dans Stedy+ (plusAsk). Revenir à « Équilibré » est gratuit.
   Un programme à soi, ou modifié à la main, n'est jamais refait : l'app propose des exercices à ajouter, un par un.
   Pendant la présentation, la même feuille travaille sur le brouillon (UI.obP). */
import { NECK_NO, NECK_WARN, careLoad, careZones, neckAsk, neckAsked, neckShut, zonesTxt } from './care.ts';
import { $, BODY_VB, BODY_Z, BODY_MIRROR, MUSCLES, S, UI, bodySvg, capacityOf, esc, muscleBadge, muscleColor, save, smoothPath } from './core.ts';
import { formeProg } from './day.ts';
import { type Focus, type FocusAdd, type FocusDiff, FOCUS, PICKS, TARGETS, focusAdds, focusDiff, focusOf, focusTargets, gWeek, oldLeft, oldPrio, prioSet, sameFocus, tCredit, tWeek, targetEx } from './focus.ts';
import { LOC, getLang, pl, tr } from './i18n.ts';
import { obProfile, planUndo, renderOnboard } from './main.ts';
import { mamaMode } from './mama.ts';
import { obTemplates } from './obplan.ts';
import { applyPlan, buildProgram, profileOf, progTouched } from './plan.ts';
import { plusAsk } from './plus.ts';
import { plusTag } from './plusui.ts';
import { render } from './render.ts';
import { shortGroup } from './session.ts';
import { openMuscle } from './stats.ts';
import { progTuned } from './rhythm.ts';
import { buzz, closeSheet, ic, showSheet, srSay, toast } from './ui.ts';

const low1 = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
/** « Biceps, triceps et avant-bras » : une liste lisible, la première avec sa majuscule. */
const listTxt = (L: string[]) => { const X = L.map((x, i) => (i ? low1(x) : x)); return getLang() === 'fr' || getLang() === 'en' ? new Intl.ListFormat(LOC(), { type: 'conjunction' }).format(X) : X.join(', '); };
/** Le nom d'une priorité : « Carrure en V », ou les muscles choisis. */
export const focusName = (f: any) => { const o = focusOf(f); return !o ? tr('Équilibré') : o.id !== 'own' ? tr(FOCUS[o.id].n) : o.t!.length ? listTxt(o.t!.map((k) => tr(TARGETS[k].n))) : tr('{x} en entretien', { x: listTxt(o.keep!.map((g) => tr(nameOf(g)))) }); };

type Fo = { ob: boolean; f: Focus | null; t: string[]; keep: string[]; side: 'a' | 'b' };
const fo = (): Fo => UI.fo;
const prof = () => (fo().ob ? obProfile(UI.obP) : profileOf());
/** Le cou est-il écarté ? Pendant la présentation, « Enceinte » ou « Jeune maman », répondu juste avant, compte déjà. */
const shutNow = () => neckShut(fo().ob ? UI.obP : profileOf());
const cur = (): Focus | null => focusOf(fo().ob ? UI.obP.focus : profileOf().focus);
/** Programme de Stedy, jamais retouché : on peut le refaire. Sinon (à soi, tout prêt, modifié à la main), on ne fait que proposer. */
const canBuild = () => fo().ob || (formeProg() && !progTouched());
/** Seulement enlever : un muscle de moins, sans rien de nouveau. Gratuit, comme revenir à « Équilibré ». */
const onlyLess = (f: any) => { const c = cur(), T = focusTargets(c); return !!f && !!c && focusTargets(f).every((k) => T.includes(k)) && (f.keep || []).every((g) => c.keep?.includes(g)); };
const paid = (f: any) => !!f && !onlyLess(f) && !(fo().ob && !S.onboarded);
/** Minutes de muscu par séance : 30 au plus quand le cardio passe en premier. */
const minOf = (p: any) => (p.cardio === 'main' ? Math.min(30, p.minutes || 45) : p.minutes || 45);
const lifts = (L: any[]) => L.filter((t) => t.rotation && !t.cardio && t.exercises?.length);
const nowTpls = () => lifts(fo().ob ? obTemplates(UI.obP) : S.templates);
const nextTpls = (f: Focus | null) => lifts(fo().ob ? obTemplates({ ...UI.obP, focus: f }) : buildProgram({ ...profileOf(), focus: f }));
const perOf = () => { const n = fo().ob ? 0 : S.templates.filter((t) => t.rotation && (t.cardio || t.exercises?.length)).length; return n ? (S.settings.perWeek || 3) / n : 1; };

/* ---------- 1. Le but ---------- */
/** La silhouette, muscles choisis en bleu : on voit le but avant de lire. */
const mini = (T: string[]) => `<span class="fo-mini" aria-hidden="true">${(['f', 'b'] as const).map((v) => bodySvg(v, Object.fromEntries(T.filter((k) => TARGETS[k].v === v || TARGETS[k].z.some((z) => z === 'fore' || z === 'neck')).flatMap((k) => TARGETS[k].z.map((z) => [z, 'var(--fo-on)']))))).join('')}</span>`;
export function openFocus(ob = false) {
  const f = focusOf(ob ? UI.obP?.focus : profileOf().focus), was = f || (ob ? null : oldPrio()), own = was?.id === 'own';   // un ancien réglage par muscle, jamais appliqué : déjà coché dans « À la carte »
  UI.fo = { ob, f, t: own ? [...was!.t!] : [], keep: [...(was?.keep || [])], side: 'b' } as Fo;
  const c = f?.id || '', row = (id: string, T: string[], n: string, d: string) => `<button class="ob-choice fo-goal ${c === id ? 'on' : ''}" data-action="${id === 'own' ? 'fo-own' : 'fo-see'}" data-k="${id}" aria-pressed="${c === id}">${mini(T)}<span class="grow"><b>${tr(n)}</b><small>${d}</small></span>${c === id ? `<span class="ob-tick">${ic('check')}</span>` : ic('chevR', 'chev')}</button>`;
  $('#sheet-title').textContent = tr('Mes priorités');
  $('#sheet-body').innerHTML = `<p class="small muted fo-intro">${tr('Que veux-tu développer en premier ? Tes séances gardent la même durée.')}</p>
    <div class="ob-list compact fo-list">${row('', [], 'Équilibré', tr('Tout le corps, sans préférence.'))}
    ${Object.entries(FOCUS).map(([k, F]) => row(k, F.t, F.n, tr(F.d))).join('')}
    ${row('own', own && was!.t!.length ? was!.t! : ['forearm', 'calves'], 'À la carte', own ? esc(focusName(was)) : tr(shutNow() ? '1 à 3 muscles précis : avant-bras, mollets, trapèzes…' : '1 à 3 muscles précis : avant-bras, cou, mollets…'))}</div>`;
  $('#sheet').classList.toggle('top', ob); showSheet();
}

/* ---------- À la carte ---------- */
const PARTS: [string, string[]][] = [['Poitrine et épaules', ['upchest', 'chest', 'side', 'rear']], ['Dos et cou', ['width', 'thick', 'traps', 'lowback', 'neck']], ['Bras et avant-bras', ['biceps', 'triceps', 'forearm']], ['Ventre', ['abs', 'obl']], ['Fessiers et jambes', ['glutes', 'gside', 'quads', 'hams', 'inner', 'calves']]];
/** Zone du dessin → muscle. Une zone qui en montre deux (pectoraux, fessiers) donne le plus courant ; l'autre est dans la liste. */
const ZT: Record<'f' | 'b', Record<string, string>> = { f: { quads: 'quads', lats: 'width', abs: 'abs', obl: 'obl', add: 'inner', chest: 'chest', traps: 'traps', calves: 'calves', fore: 'forearm', delt: 'side', bi: 'biceps', neck: 'neck' }, b: { hams: 'hams', obl: 'obl', lats: 'width', low: 'lowback', scap: 'thick', glutes: 'glutes', sol: 'calves', calves: 'calves', traps: 'traps', fore: 'forearm', delt: 'rear', tri: 'triceps', neck: 'neck' } };
/** Le corps à toucher. Les listes en dessous disent la même chose : le dessin est caché au lecteur d'écran. */
const tapBody = (v: 'f' | 'b', T: string[]) => {
  bodySvg(v);   // pose la silhouette dans la page si besoin
  const Z: any = BODY_Z[v], P = { ...Z.body, ...Z.arm }, on = Object.entries(ZT[v]).filter(([, k]) => T.some((t) => t === k || (t === 'upchest' && k === 'chest') || (t === 'gside' && k === 'glutes'))).map(([z]) => `--z-${z}:var(--fo-on)`).join(';');
  const hit = Object.entries(ZT[v]).map(([z, k]) => `<path d="${smoothPath(P[z])}" data-action="fo-t" data-k="${k}"/>`).join('');
  return `<figure class="body-map"><svg class="bodyfig" viewBox="${BODY_VB}" style="${on}" aria-hidden="true"><use href="#bd-${v}"/><g class="fo-hit">${hit}<g transform="${BODY_MIRROR}">${hit}</g></g></svg><figcaption>${tr(v === 'f' ? 'Face' : 'Dos')}</figcaption></figure>`;
};
function ownHTML() {
  const T = fo().t, shut = shutNow(), left = !fo().ob && !cur() ? oldLeft(T) : [];
  return `<p class="small muted fo-intro">${tr('Touche le corps ou la liste. Moins tu en choisis, plus chacun reçoit de séries.')}</p>${left.length ? noteHTML([tr('Trois muscles au plus. De ton ancien choix, laissé de côté : {x}.', { x: esc(namesTxt(left)) })]) : ''}
    <div class="body-maps fo-tap">${tapBody('f', T)}${tapBody('b', T)}</div>
    ${PARTS.map(([n, L]) => `<div class="section-label">${tr(n)}</div><div class="sm-zs">${L.map((k) => `<button class="chip ${T.includes(k) ? 'on' : ''}" data-action="fo-t" data-k="${k}" aria-pressed="${T.includes(k)}" ${k === 'neck' && shut && !T.includes(k) ? 'disabled' : ''}>${tr(TARGETS[k].n)}</button>`).join('')}</div>${L.includes('neck') && (shut || T.includes('neck')) ? `<p class="small muted fo-neck">${tr(shut ? NECK_NO[shut] : NECK_WARN)}</p>` : ''}`).join('')}
    ${fo().keep.length ? `<div class="section-label">${tr('En entretien')}</div><div class="sm-zs">${fo().keep.map((g) => `<button class="chip on" data-action="fo-keep" data-k="${esc(g)}" aria-pressed="true">${tr(nameOf(g))}</button>`).join('')}</div>` : ''}
    <div class="go-stick"><button class="primary block big" data-action="fo-see" data-k="own" ${T.length ? '' : 'disabled'}>${T.length ? tr('Voir ce que ça change') : tr('Choisis 1 à 3 muscles')}</button></div>`;
}
function paintOwn(first = false) {
  const b = $('#sheet-body'), y = first ? 0 : b.scrollTop;
  const t = $('#sheet-title'), same = !first && t.textContent === tr('À la carte'); t.textContent = tr('À la carte'); b.innerHTML = ownHTML();
  if (!same) showSheet(); b.scrollTop = y;   // le même écran redessiné : showSheet ferait ignorer le muscle touché juste après (main.ts, 400 ms)
}

/* ---------- 2. Avant et après ---------- */
const sets = (n: number) => tr(pl(n) ? '{n} séries' : '{n} série', { n });
/** Le corps coloré selon les séries par semaine : bleu pour ses priorités, gris pour le reste ; plus foncé, plus de séries. */
function effort(v: 'f' | 'b', L: any[], T: string[], per: number) {
  const mine = (k) => T.includes(k) || (k === 'chest' && T.includes('upchest')) || (k === 'glutes' && T.includes('gside')) || (T.includes('oneleg') && (k === 'quads' || k === 'glutes')) || (T.includes('carry') && k === 'forearm') || (T.includes('brace') && (k === 'abs' || k === 'obl'));
  const C = Object.fromEntries(Object.entries(ZT[v]).map(([z, k]) => { const f = Math.min(1, (tWeek(L, k) * per) / TARGETS[k].hi[1]), s = f <= 0 ? 0 : Math.round(20 + Math.ceil(f * 4) * 20); return [z, s ? `color-mix(in srgb, ${mine(k) ? 'var(--fo-on)' : 'var(--fo-off)'} ${s}%, var(--body))` : 'var(--body)']; }));
  return `<figure class="body-map">${bodySvg(v, C)}<figcaption>${tr(v === 'f' ? 'Face' : 'Dos')}</figcaption></figure>`;
}
const arrow = (a: number, b: number) => (a === b ? `<b class="mv-n">${b}</b>` : `<b class="mv-n"><span class="fo-was">${a}</span><span aria-hidden="true"> → </span><span class="sr-only"> ${tr('puis')} </span>${b}</b>`);
const line = (g: string, n: string, a: number, b: number, max: number, sub = '') => `<div class="mv-row fo-row" style="--mc:${muscleColor(g)}">${muscleBadge(g, 26)}<span class="mv-name">${tr(n)}${sub ? `<small>${sub}</small>` : ''}</span><span class="mv-bar" aria-hidden="true"><i class="mv-fill" style="width:${(b / max) * 100}%"></i>${a !== b ? `<i class="mv-plan" style="left:${Math.min(99, (a / max) * 100)}%"></i>` : ''}</span>${arrow(a, b)}</div>`;
/** Le groupe complet d'un nom court (« Dos » → « Dos (tirage vertical) ») : son dessin et sa couleur. */
const fullOf = (g: string) => Object.keys(MUSCLES).find((m) => shortGroup(m) === g) || g;
/** « Dos », et « Arrière d'épaule » en toutes lettres. */
const nameOf = (g: string) => fullOf(g).replace(/ \(.*\)/, '');
const namesTxt = (T: string[]) => listTxt(T.map((k) => tr(TARGETS[k].n))).toLowerCase(), groupsTxt = (G: string[]) => listTxt(G.map((g) => tr(nameOf(g)))).toLowerCase();
/** Les muscles qui perdent un tiers de leurs séries ou plus : on ne parle plus d'un accent « léger ». */
const hard = (D?: FocusDiff) => (D ? D.down.filter((x) => x.b <= (x.a * 2) / 3 && !fo().f?.keep?.includes(x.g)).map((x) => x.g) : []);
/** Ce qu'il faut savoir avant de valider : âge, niveau, santé, matériel. Rien si tout va de soi. D et L : ce qui change, et les séances qui en sortent. */
function notes(T: string[], p: any, D?: FocusDiff, L: any[] = []): string[] {
  const K = capacityOf(p), Z = fo().ob ? [] : careZones(), shut = shutNow(), no = T.filter((k) => !targetEx(k, p).length), H = hard(D), out: string[] = [];
  if (no.length) out.push(tr('Avec ton matériel, rien à ajouter pour : {x}.', { x: esc(namesTxt(no)) }));
  const G = D ? gWeek(L) : {}, tight = D ? [...D.prio.filter((x) => !x.b && !no.includes(x.k) && !(x.k === 'neck' && shut)).map((x) => tr(TARGETS[x.k].n)), ...(fo().f?.keep || []).filter((g) => !G[g] && !(g === 'Cou' && shut)).map((g) => tr(nameOf(g)))] : [];
  if (tight.length) out.push(tr('Pas assez de place en {m} min pour : {x}.', { m: minOf(p), x: esc(listTxt(tight).toLowerCase()) }));
  if (T.length) {
    if (H.length && (K.kid || p.level === 'new') && p.age < 60) out.push(tr(K.kid ? 'Au moins un tiers de séries en moins pour : {x}. Avant 16 ans, la technique et tout le corps passent d\'abord.' : 'Au moins un tiers de séries en moins pour : {x}. Quand on débute, « Équilibré » fait progresser tout le corps.', { x: esc(groupsTxt(H)) }));
    else if (K.kid) out.push(tr('Avant 16 ans, l\'accent reste léger : ton corps grandit, la technique passe d\'abord.'));
    else if (p.age >= 60) out.push(tr('Dès 60 ans, les autres muscles gardent presque tout leur travail : c\'est ce qui entretient ta force.'));
    else if (p.level === 'new') out.push(tr('Tu débutes : l\'accent est léger. Il grandira avec ton niveau.'));
  }
  if (!fo().ob && mamaMode()) out.push(tr(mamaMode() === 'preg' ? 'Chaque séance reste adaptée à ta grossesse, comme avant.' : 'Chaque séance reste adaptée à ta reprise, comme avant.'));
  if (Z.length) out.push(tr('On ménage {z} : les exercices qui gênent sont adaptés le jour même.', { z: zonesTxt(Z) }));
  const wrist = L.flatMap((t) => t.exercises).filter((x) => tCredit(x.name, 'forearm') === 1);
  if (T.includes('forearm') && Z.some((z) => z.z === 'wrist') && (!D || wrist.length) && wrist.every((x) => careLoad(x.name).l >= 2)) out.push(tr('Avant-bras : laissés de côté tant que tu ménages ton poignet.'));
  if (T.includes('neck') || (fo().f?.keep?.includes('Cou') && D)) out.push(tr(shut ? NECK_NO[shut] : NECK_WARN));
  return out;
}
const noteHTML = (L: string[]) => L.map((x) => `<p class="small muted fo-note">${ic('info')}<span>${x}</span></p>`).join('');
function seeHTML() {
  const o = fo(), T = focusTargets(o.f), p = prof(), A = nowTpls(), B = nextTpls(o.f), per = perOf(), D = focusDiff(A, B, o.f, per), same = sameFocus(cur(), o.f) && (o.ob || !oldPrio());
  const go = (t: string) => `<div class="go-stick"><button class="primary block big" data-action="fo-go">${tr(t)}${paid(o.f) ? plusTag('on-btn') : ''}</button></div>`, N = notes(T, p, D, B), m = minOf(p), full = D.prio.some((x) => !x.b && targetEx(x.k, p).length);
  if (D.still) return `<p class="fo-say">${tr(same ? 'C\'est déjà ton programme.' : !T.length ? 'Rien à changer : ton programme est déjà équilibré.' : full ? 'Rien ne bouge pour l\'instant : en {m} min de muscu par séance, la place manque.' : 'Rien ne bouge pour l\'instant : en {m} min, ton programme travaille déjà ces muscles autant que possible.', { m })}</p>
    ${T.length ? `<div class="mv-rows">${D.prio.map((x) => line(TARGETS[x.k].g, TARGETS[x.k].n, x.a, x.b, 20)).join('')}</div>` : ''}${noteHTML(N)}
    ${T.length && !o.ob && p.cardio !== 'main' ? `<button class="tinted block" data-action="rhythm-open" style="margin-top:14px">${tr('Allonger mes séances')}</button>` : ''}${same ? '' : go(T.length ? 'Garder cette priorité' : 'Revenir à l\'équilibre')}`;
  const max = Math.max(12, ...[...D.prio, ...D.up, ...D.down].flatMap((x) => [x.a, x.b])) + 1, [m0, m1] = D.min;
  const time = m0 === m1 ? tr('Même durée : environ {m} min.', { m: m1 }) : tr('Environ {m} min par séance, contre {n}.', { m: m1, n: m0 });
  const lk = D.down.filter((x) => o.f?.keep?.includes(x.g)).reduce((n, x) => n + x.a - x.b, 0);
  const say = !T.length && o.f ? (lk ? tr('{b} séries de moins par semaine : juste de quoi garder ce que tu as.', { b: lk }) : tr('Juste de quoi garder ce que tu as.')) : !T.length ? tr('Toutes les séries se répartissent à nouveau sur tout le corps.') : D.gain ? tr(hard(D).length ? 'Plus de séries pour tes priorités, moins ailleurs.' : D.loss ? 'Plus de séries pour tes priorités, un peu moins ailleurs.' : 'Plus de séries pour tes priorités, rien de moins ailleurs.') : tr('Autant de séries qu\'avant, mais ces muscles passent en premier, quand tu es frais.');
  const rows = (t: string, L: { g: string; a: number; b: number }[]) => (L.length ? `<div class="section-label">${tr(t)}</div><div class="mv-rows">${L.map((x) => line(fullOf(x.g), nameOf(x.g), x.a, x.b, max, o.f?.keep?.includes(x.g) ? tr('en entretien') : '')).join('')}</div>` : '');
  const cp = (cls: string, i: string, t: string) => `<div class="cp-row ${cls}">${ic(i)}<span>${t}</span></div>`;
  const ses = D.ses.map((s, i) => { const n = s.add.length + s.rm.length + s.ch.length, sum = [s.add.length ? tr('{n} en plus', { n: s.add.length }) : '', s.rm.length ? tr('{n} en moins', { n: s.rm.length }) : '', !s.add.length && !s.rm.length ? tr(s.ch.length ? 'séries ajustées' : s.first ? 'ordre changé' : 'inchangée') : '', `~${s.min} min`].filter(Boolean).join(' · ');
    return `<details class="faq pl-s fo-s" ${i ? '' : 'open'}><summary><span class="grow"><b>${esc(tr(s.name))}</b><small>${sum}</small></span>${ic('chevR', 'chev')}</summary><div class="care-prev">
      ${s.add.map((x) => cp('', 'plus', `<b>${esc(tr(x.name))}</b> · ${sets(x.sets)}`)).join('')}${s.rm.map((x) => cp('rm', 'minus', `${esc(tr(x.name))}`)).join('')}${s.ch.map((c) => cp(c.b > c.a ? 'rm' : 'rm fo-dn', 'up', `${esc(tr(c.x.name))} · ${tr('{a} → {b} séries', { a: c.a, b: c.b })}`)).join('')}${s.first ? cp('rm', 'flag', tr('En premier : {x}', { x: esc(tr(s.first)) })) : ''}${n || s.first ? '' : `<p class="small muted">${tr('Rien ne change dans cette séance.')}</p>`}</div></details>`; }).join('');
  return `<p class="fo-say">${say} ${time}</p>
    <div class="seg mini portion-mode fo-side" role="radiogroup" aria-label="${tr('Avant ou après')}">${[['a', 'Aujourd\'hui'], ['b', 'Avec ce choix']].map(([k, l]) => `<button class="${o.side === k ? 'on' : ''}" role="radio" aria-checked="${o.side === k}" data-action="fo-side" data-v="${k}">${tr(l)}</button>`).join('')}</div>
    <div class="body-maps fo-maps" role="img" aria-label="${tr('Le corps, coloré selon les séries par semaine')}">${effort('f', o.side === 'a' ? A : B, T, per)}${effort('b', o.side === 'a' ? A : B, T, per)}</div>
    <div class="legend center">${T.length ? `<span><i class="lg-ready fo-k1"></i>${tr('tes priorités')}</span>` : ''}<span><i class="lg-ready fo-k2"></i>${tr(T.length ? 'le reste' : 'tes muscles')}</span><span>${tr('plus marqué : plus de séries')}</span></div>
    ${T.length ? `<div class="section-label">${tr('En priorité, séries par semaine')}</div><div class="mv-rows">${D.prio.map((x) => line(TARGETS[x.k].g, TARGETS[x.k].n, x.a, x.b, max, x.days ? tr(x.days === 1 ? 'une fois par semaine' : '{n} fois par semaine', { n: x.days }) : '')).join('')}</div>` : ''}
    ${rows('Ce qui monte aussi', D.up)}${rows(T.length ? 'En échange' : 'Ce qui baisse', D.down)}
    ${D.same.length ? `<p class="small muted fo-same">${tr('Rien ne change pour : {x}.', { x: esc(listTxt(D.same.map((g) => tr(nameOf(g)))).toLowerCase()) })}</p>` : ''}
    <div class="section-label">${tr('Séance par séance')}</div><div class="faq fo-ses">${ses}</div>
    ${noteHTML([...(!o.ob && progTuned() ? [tr('Séries, repos et notes reviennent à ceux que l\'app conseille.')] : []), ...N])}
    ${same ? '' : go(o.ob ? 'Garder cette priorité' : 'Appliquer à mon programme')}`;
}

/* ---------- Un programme à soi ---------- */
let adds: FocusAdd[] = [];
function mineHTML() {
  const o = fo(), forme = formeProg(), redo = !forme ? '' : `<button class="plain block" data-action="fo-redo" style="margin-top:8px">${tr(o.f ? 'Refaire tout mon programme avec cette priorité' : 'Refaire tout mon programme, équilibré')}${paid(o.f) ? plusTag() : ''}</button>
    <p class="small muted center">${tr('Les exercices que tu as changés ou ajoutés seront remplacés.')}</p>`;
  if (!o.f) return `<p class="fo-say">${tr('Ton programme a changé depuis que Stedy l\'a fait. Tu peux enlever ta priorité sans toucher à tes séances, ou les refaire, équilibrées.')}</p>
    <button class="primary block big" data-action="fo-go">${tr('Enlever ma priorité')}</button>${redo}`;
  const T = focusTargets(o.f), p = profileOf(), has = lifts(S.templates).length; adds = has ? focusAdds(o.f, p) : [];
  const card = (a: FocusAdd, i: number) => { const t = TARGETS[a.k], shut = a.k === 'neck' && neckShut(p);
    return `<div class="fo-add">${muscleBadge(t.g, 30)}<span class="grow"><b>${tr(t.n)}</b><small>${a.now ? tr('{x} par semaine aujourd\'hui', { x: sets(a.now) }) : tr('pas encore dans ton programme')}</small>${a.xs ? '</span>' : ''}
      ${a.xs ? `<span class="grow fo-exs"><span class="fo-ex">${esc(listTxt(a.xs.map((x) => tr(x.name))))}</span><small>${tr(a.xs.length > 1 ? '{x} de chaque dans « {t} », ~{m} min' : '{x} dans « {t} », ~{m} min', { x: sets(a.xs[0].sets), t: esc(tr(a.tpl.name)), m: Math.round(a.min! / 5) * 5 })}</small></span>` : `<small>${shut ? tr(NECK_NO[shut]) : tr(a.ok ? 'Il a déjà ce qu\'il lui faut : rien à ajouter.' : !targetEx(a.k, p).length ? 'Rien d\'adapté avec ton matériel.' : 'Rien à ajouter : tes séances sont déjà bien remplies.')}</small></span>`}
      ${a.xs ? `<button class="tinted" data-action="fo-add" data-k="${a.k}" data-i="${i}" aria-label="${esc(tr('Ajouter {x}', { x: listTxt(a.xs.map((x) => tr(x.name))) }))}">${tr('Ajouter')}${plusTag()}</button>` : a.ok ? `<span class="fo-ok">${ic('check')}</span>` : ''}</div>`; };
  return `<p class="fo-say">${tr(has && forme ? 'Ton programme a changé depuis que Stedy l\'a fait : il ne se refait pas tout seul. Voici ce que tu peux y ajouter, un exercice à la fois.' : has ? 'Ton programme est à toi : Stedy ne le refait pas. Voici ce que tu peux y ajouter, un exercice à la fois.' : 'Ton programme n\'a pas encore d\'exercice.')}</p>
    <div class="fo-adds">${adds.map(card).join('')}</div>
    ${noteHTML(notes(T, p).slice(0, 3))}
    ${sameFocus(cur(), o.f) && !oldPrio() ? '' : `<div class="go-stick"><button class="primary block big" data-action="fo-go">${tr('Garder cette priorité')}${paid(o.f) ? plusTag('on-btn') : ''}</button></div>`}
    ${redo}`;
}
function paintSee(first = false) {
  const b = $('#sheet-body'), y = first ? 0 : b.scrollTop, f = fo().f;
  $('#sheet-title').textContent = f?.id === 'own' ? tr('Ce que ça change') : focusName(f);   // un titre à lui : Retour rend la liste des muscles
  b.innerHTML = canBuild() ? seeHTML() : mineHTML(); showSheet(); b.scrollTop = y;
}

/* ---------- 3. Appliquer ---------- */
const doneTxt = (f: Focus | null) => (f ? tr('Programme adapté : {x}', { x: focusName(f) }) : tr('Programme équilibré, comme au départ'));
/** Un programme refait pour une priorité ne change pas l'objectif de la semaine, ni son passé (perWeekLog) : la série le lit. */
const weekKeep = () => { const G: any = S.settings, n = G.perWeek, log = G.perWeekLog && [...G.perWeekLog]; return () => { if (n == null) return; G.perWeek = n; if (log) G.perWeekLog = log; else delete G.perWeekLog; }; };
export function applyFocus(f: Focus | null) {
  const back = planUndo(), week = weekKeep();
  if (formeProg() && !progTouched()) applyPlan({ ...profileOf(), focus: f }, null, null, null, { auto: true });   // sans poids : ni pesée, ni calories ne bougent
  else { const pr: any = { ...(S.settings.profile || {}) }; if (f) pr.focus = f; else delete pr.focus; S.settings.profile = pr; }   // à soi : seulement le but, l'exercice s'ajoute à part
  delete S.settings.musclePrio;   // l'ancien réglage par muscle est repris dans celui-ci
  week();
  return back();
}
export const ACTIONS_FOCUS: Record<string, (el: any) => any> = {
  'fo-open': (el) => { buzz(6); openFocus(!!el?.dataset?.ob); },
  'fo-own': () => { buzz(6); if (fo()) paintOwn(true); },
  'fo-t': (el) => {
    const o = fo(), k = el.dataset.k; if (!o || !PICKS.includes(k)) return;
    if (k === 'neck' && !o.t.includes(k) && !shutNow() && o.t.length < 3 && !neckAsked()) { neckAsk(() => { UI.fo = o; o.t = [...o.t, k]; paintOwn(); }, () => { UI.fo = o; paintOwn(); }); return; }
    if (k === 'neck' && !o.t.includes(k) && shutNow()) { toast(tr(NECK_NO[shutNow() as string])); return; }
    // le dessin montre une zone, la liste deux muscles : toucher le corps enlève celui des deux qui est choisi
    const alt = el.tagName?.toLowerCase() === 'path' ? ({ chest: 'upchest', glutes: 'gside' } as any)[k] : '', at = o.t.includes(k) ? k : alt && o.t.includes(alt) ? alt : '';
    if (!at && o.t.length >= 3) { toast(tr('Trois muscles au plus : enlève-en un d\'abord')); return; }
    o.t = at ? o.t.filter((x) => x !== at) : [...o.t, k]; buzz(6); paintOwn(); srSay(tr(TARGETS[k].n));
  },
  'fo-keep': (el) => { const o = fo(); if (!o) return; o.keep = o.keep.filter((g) => g !== el.dataset.k); buzz(6); paintOwn(); },
  'fo-see': (el) => {
    const o = fo(); if (!o) return; buzz(6); const k = el.dataset.k;
    o.f = k === 'own' ? focusOf({ id: 'own', t: PICKS.filter((x) => o.t.includes(x)), keep: o.keep }) : k ? focusOf({ id: k, keep: o.keep }) : null; o.side = 'b';
    if (!o.f && !canBuild() && !(formeProg() && cur())) { if (cur() || oldPrio()) { const undo = applyFocus(null); save(); closeSheet(); render(); toast(tr('Plus de priorité : ton programme ne change pas'), undo); } else { closeSheet(); toast(tr('Aucune priorité : ton programme reste comme il est')); } return; }
    paintSee(true);
  },
  'fo-side': (el) => { const o = fo(); if (!o || o.side === el.dataset.v) return; o.side = el.dataset.v; buzz(6); paintSee(); },
  'fo-go': () => {
    const o = fo(); if (!o) return;
    if (o.ob) {   // présentation : rien n'est encore construit, le brouillon retient le choix
      const keep = () => { UI.obP.focus = o.f; UI.obP.openTpl = null; closeSheet(); UI.fo = null; renderOnboard(true); };
      if (paid(o.f)) plusAsk('focus', keep); else keep(); return;
    }
    if (S.active) { toast(tr('Termine d\'abord ta séance en cours')); return; }
    const go = () => { const built = canBuild(), undo = applyFocus(o.f); save(); buzz(12); closeSheet(); UI.fo = null; render(); toast(built ? doneTxt(o.f) : !o.f ? tr('Plus de priorité : ton programme ne change pas') : tr('Priorité gardée : {x}', { x: focusName(o.f) }), undo); };
    if (paid(o.f)) plusAsk('focus', go); else go();
  },
  'fo-add': (el) => {
    const o = fo(), a = adds[+el.dataset.i]; if (!o || !a?.xs || a.k !== el.dataset.k) return;
    plusAsk('focus', () => {
      const t = S.templates.find((x) => x.id === a.tpl.id); if (!t) return;
      const back = planUndo(); t.exercises.push(...a.xs!); S.settings.profile = { ...(S.settings.profile || {}), focus: o.f }; delete S.settings.musclePrio;
      const undo = back(); save(); buzz(12); UI.fo = o; paintSee(); render();
      toast(tr('Ajouté à « {t} » : {x}', { x: listTxt(a.xs!.map((x) => tr(x.name))), t: tr(t.name) }), () => { undo(); if (!$('#sheet').hidden && $('#sheet-body').querySelector('.fo-adds')) paintSee(); });
    });
  },
  // refait le programme et lui seul : le poids visé, les calories et les protéines ne bougent pas
  'fo-redo': () => {
    const o = fo(), f = o?.f || null; if (!o) return; if (S.active) { toast(tr('Termine d\'abord ta séance en cours')); return; }
    const go = () => { const back = planUndo(), week = weekKeep(); applyPlan({ ...profileOf(), focus: f }, null, null, null); delete S.settings.musclePrio; week(); const undo = back(); save(); buzz(12); closeSheet(); UI.fo = null; render(); toast(doneTxt(f), undo); };
    if (paid(f)) plusAsk('focus', go); else go();
  },
};
/** Fiche d'un muscle (mode avancé) : Priorité, Normal ou Entretien. Même réglage que « Mes priorités » : si l'app a fait le programme, on montre d'abord ce que ça change. */
export const ACTIONS_MVPRIO: Record<string, (el: any) => any> = {
  'mv-prio': (el) => {
    const g = el.dataset.g, v = el.dataset.v, was = focusOf(profileOf().focus), M = S.settings.musclePrio;
    if (!was && v === 'norm') { if (M) { S.settings.musclePrio = { ...M }; delete S.settings.musclePrio[g]; } buzz(8); save(); render(); openMuscle(g); return; }   // l'ancien choix n'avait rien changé au programme
    const f = prioSet(was || oldPrio(), g, v); if (f === 'full') { toast(tr('Trois muscles au plus : enlève-en un d\'abord')); return; }
    if (g === 'Cou' && v !== 'norm' && neckShut()) { toast(tr(NECK_NO[neckShut() as string])); return; }
    const see = () => { UI.fo = { ob: false, f, t: f?.id === 'own' ? [...f.t!] : [], keep: [...(f?.keep || [])], side: 'b' } as Fo; if (canBuild()) { buzz(6); paintSee(true); return; }
      const keep = () => { applyFocus(f); buzz(8); save(); render(); openMuscle(g); }; if (v === 'norm') keep(); else plusAsk('muscles', keep); };
    if (g === 'Cou' && v !== 'norm') neckAsk(see, () => openMuscle(g)); else see();
  },
};
/** La ligne « Priorités » : Entraînement › Programme et Progrès › Muscles. */
export const focusLine = (cls = '') => `<button class="prof-line plan-prof rh-line ${cls}" data-action="fo-open">${ic('target')}<span class="grow"><b>${tr('Mes priorités')}</b><small>${esc(focusName(profileOf().focus))}</small></span>${ic('chevR', 'chev')}</button>`;
/** Présentation, sous les séances : une ligne discrète. Rien pour un programme recopié ou tout en cardio. */
export const focusOb = (d: any) => (d.own || !obTemplates(d).some((t) => !t.cardio) ? '' : `<button class="plain mini ob-why" data-action="fo-open" data-ob="1">${obProfile(d).focus ? tr('Priorités : {x}', { x: esc(focusName(obProfile(d).focus)) }) : tr('Un muscle à mettre en avant ?')}${ic('chevR', 'chev')}</button>`);
