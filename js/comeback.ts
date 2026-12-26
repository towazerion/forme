/* Forme · comeback.ts (v0.10.318) : au retour d'une pause, alléger est un choix.
   - La règle (coupure, part de la charge, santé) est dans session.ts : cutOf, comeback, longGap. Ici : ce qu'on en dit, et ce que la personne en fait.
   - Une seule carte, trois réponses : « Reprendre plus léger » (d'office), « Garder mes charges », « J'ai continué sans l'app » (js/offapp.ts).
   - « Garder mes charges » : pour cette coupure. Dès trois semaines, une série de moins par exercice reste conseillée, et se rend d'un appui. « Toujours garder » coupe le réglage (Profil › Réglages › Pendant la séance).
   - Réglage coupé, trois semaines ou plus : la note reste, elle conseille d'alléger. Rien n'est imposé.
   - Grossesse, reprise après une naissance, maladie, zone ménagée : l'app allège toujours, le choix n'est pas proposé.
   Module ES : il importe ce qu'il utilise des autres fichiers de js/ (point d'entrée : js/app.ts). */
import { careLoad } from './care.ts';
import { S, UI, addDays, dk, esc, ld, nextTemplate, norm, save, tplById } from './core.ts';
import { pl, tr } from './i18n.ts';
import { mamaHold, mamaLately } from './mama.ts';
import { offDays } from './offapp.ts';
import { profileOf } from './plan.ts';
import { render } from './render.ts';
import { backLess, catchUp, comeback, comebackTxt, cutOf, czKeep, dayEase, dayItems, easeOff, easedW, gapOf, healthCut, healthWhy, keptCut, loadTxt, sessionItem, todayItems } from './session.ts';
import { buzz, ic, srSay, toast } from './ui.ts';

/** « 12 jours », « 6 semaines ». */
const agoN = (d: number) => (d >= 14 ? tr('{n} semaines', { n: Math.round(d / 7) }) : tr('{n} jours', { n: d }));
/** Une série faite, ou un exercice réglé : la séance ne se refait plus. (Une série d'échauffement ne compte pas.) */
export const touched = (a: any) => !!a?.items?.some((x: any) => x.setsDone || (x.outcome && x.outcome !== 'skip'));

/* ---------- Ce qu'on en dit ---------- */
/** « Presse à cuisses : 100 → 80 kg » : ce que l'allègement change, sur l'exercice le plus lourd du jour. '' : aucune charge ne baisse. f : charges gardées, ce qu'elles deviendraient. */
function sample(items: any[], f = 0) {
  const at = (it: any) => S.templates.flatMap((t) => t.exercises || []).find((x) => x.id != null && x.id === it.slot && norm(x.name) === norm(it.name)) || it;
  const [it, a, b] = (items || []).filter((x) => x.w > 0 && !x.bw && !x.orig).map((x): [any, number, number] => (f ? [x, x.w, easedW(at(x), f)] : [x, x.back || 0, x.w])).filter((x) => x[1] > x[2] + 0.01).sort((x, y) => y[1] - x[1])[0] || [];
  return it ? tr('{x} : {a} → {b}', { x: esc(tr(it.name)), a: ld(a!), b: loadTxt(b) }).replace(' → ', '\u00a0→\u00a0').replace(/ (?=\S+$)/, '\u00a0') : '';
}
/** Des séances notées sans l'app, et pourtant on allège : la santé en est la raison (cutOf). */
const WHY = { preg: 'Grossesse : on allège, même avec tes séances sans l\'app.', post: 'Reprise en douceur : on allège, même avec tes séances sans l\'app.', sick: 'Malade ou tout juste remis : on allège, même avec tes séances sans l\'app.', zone: 'Zone ménagée : on allège, même avec tes séances sans l\'app.' };
/** La carte du retour : { t : le texte, on : ce qui vaut aujourd'hui (allégé ou gardé), ask : on peut choisir, long : une série de moins reste conseillée, less : elle est faite }. null : rien à dire. */
export function backSay(bw = false, items: any[] = [], at = dk()): { t: string; on: 'light' | 'keep'; ask: boolean; long: boolean; less: boolean } | null {
  const c = cutOf(at); if (!c) return null;
  if (comeback(at)) {
    const last = addDays(at, -c.days), health = healthWhy(last, at), x = bw ? '' : sample(items), noted = !!health && offDays(at).some((d) => d > last);
    const t = !x ? comebackTxt(c, bw) : `${tr(c.minus ? 'Reprise après {t} : on allège, une série de moins.' : 'Reprise après {t} : on allège.', { t: agoN(c.days) })} ${x}. ${tr(mamaHold() ? 'On reste à ce niveau, sans remonter.' : 'Si ça passe, ça remonte vite.')}`;
    return { t: t + (noted ? ` ${tr(WHY[health])}` : health && easeOff() ? ` ${tr('Ici, l\'app allège toujours, par prudence.')}` : ''), on: 'light', ask: !health, long: false, less: false };
  }
  if (dayEase().now) return null;   // semaine légère posée à la main : c'est elle qui dit les charges du jour, une seule phrase
  // réglage coupé, pause de moins de trois semaines (deux dès 65 ans, la force part plus vite) : rien à dire
  const far = c.days >= 21 || (c.days >= 14 && profileOf()?.age >= 65); if (easeOff() && !far) return null;
  const less = backLess(at), p = Math.round(c.f * 100), t = tr(bw ? 'Reprise après {t} : tes répétitions sont gardées.' : 'Reprise après {t} : tes charges sont gardées.', { t: agoN(c.days) }), x = bw ? '' : sample(items, c.f);
  const why = !far ? '' : less ? tr('Une série de moins aujourd\'hui, c\'est conseillé.') : bw ? tr(c.minus ? 'Mieux vaut en faire moins aujourd\'hui, ou au moins une série de moins.' : 'Mieux vaut en faire un peu moins aujourd\'hui.')
    : tr(c.minus ? 'Mieux vaut alléger ({x}), ou au moins une série de moins.' : 'Mieux vaut alléger ({x}).', { x: x || tr('{p} % aujourd\'hui', { p }) });
  return { t: why ? `${t} ${why}` : t, on: 'keep', ask: true, long: c.minus, less };
}
/** Une seule carte, trois réponses : reprendre plus léger, garder ses charges, « j'ai continué sans l'app ». Celle qui vaut aujourd'hui est marquée. Séance commencée : la phrase seule. */
function box(n: NonNullable<ReturnType<typeof backSay>>, bw: boolean) {
  if (touched(S.active)) return `<div class="rec-note">${ic('history')}<span>${n.t}</span></div>`;
  const b = (k: string, t: string, on: boolean) => `<button class="chip ${on ? 'on' : ''}" aria-pressed="${on}" data-action="back-${k}">${t}</button>`;
  const sets = n.ask && n.on === 'keep' && n.long;   // les deux petites réponses sur la même ligne : la carte reste basse à 320 px
  return `<div class="soft-offer back-offer">${ic('history')}<span class="grow">${n.t}</span><span class="back-btns">${n.ask ? b('ease', tr('Reprendre plus léger'), n.on === 'light') + b('keep', tr(bw ? 'Garder mes répétitions' : 'Garder mes charges'), n.on === 'keep') + (sets ? b('sets', (n.less ? ic('check') : '') + tr('Une série de moins'), n.less) : '') : ''}<button class="chip ${sets ? '' : 'wide'}" data-action="off-open">${tr('J\'ai continué sans l\'app')}</button></span></div>`;
}
const noLoad = (items: any[]) => !!items?.length && !items.some((x) => (x.back ?? x.w) > 0 && !x.bw);
/** La séance de la carte n'a aucune charge (pompes, gainage) : les messages parlent de répétitions, comme les boutons. */
const bwNow = () => { const a: any = S.active, t = a?.items ? null : nextTemplate(); return noLoad(a?.items || (t?.exercises?.length ? todayItems(t) : [])); };
/** Sur l'accueil, items : la séance du jour. */
export function backNote(items: any[]) { const bw = noLoad(items), n = backSay(bw, items); return n ? box(n, bw) : ''; }
/** En tête de séance : avec le choix tant qu'aucune série n'est faite, la phrase seule ensuite. */
export function backNoteSess(a: any) {
  const bw = noLoad(a.items), n = !touched(a) && a.date === dk() && !a.reset ? backSay(bw, a.items) : null; if (n) return box(n, bw);
  return a.back ? `<p class="soft-note">${ic('history')}<span>${comebackTxt(a.back, bw)}</span></p>` : '';
}
/** Réglage coupé : un exercice laissé de côté quatre semaines ou plus garde sa charge ; on le dit, c'est tout. */
export function gapSay(it: any, a: any) {
  if (!easeOff() || it.outcome || it.setsDone || it.back || it.orig || it.pz || a.back || a.reset || a.deload || a.recov) return '';
  const g = gapOf(it.name, a.date); if (!g) return '';
  return `<div class="hint">${tr(it.w > 0 && !it.bw ? 'Pas fait depuis {n} semaines : ta charge est gardée. Commence plus léger si tu en as besoin.' : 'Pas fait depuis {n} semaines : ton objectif est gardé. Fais-en moins si tu en as besoin.', { n: Math.round(g.days / 7) })}</div>`;
}

/* ---------- Ce qu'on en fait ---------- */
/** Champs d'un exercice de la séance que l'allègement change. */
const EASED = ['w', 'w0', 'reps', 'min', 'max', 'fails', 'limit', 'back', 'pre', 'bk', 'br', 'hs', 'base', 'gap', 'gapF', 'pz', 'prir', 'pw', 'up0', 'firstW', 'kp'];
/** Refait les charges de la séance ouverte, si aucune série n'est faite, avec les règles du jour. change : ce qui les fait changer (un choix, une séance notée sans l'app).
    Ce que la personne a remplacé, ajouté, retiré, déplacé, et ses séries en plus ou en moins, reste. Rend vrai si une séance a été refaite.
    care : une zone ou une maladie notée (on) ou finie (off, js/care.ts). Seul bouge ce que l'allègement change : une charge réglée à la main reste, et noter quelque chose ne rend jamais rien plus lourd. */
export function redoDay(change: () => void, care: '' | 'on' | 'off' = '') {
  const a: any = S.active; if (!a?.items || a.kind === 'cardio' || touched(a)) { change(); return false; }
  const make = (): any => { const t: any = a.free ? null : Array.isArray(a.src) ? { id: a.tplId, name: a.name, exercises: a.src } : tplById(a.tplId); return t?.exercises?.length ? dayItems(t, { soft: !!a.soft, short: !!a.short, at: a.at || null }) : null; };
  const was = make(), less0 = !!a.back?.minus || (!a.reset && backLess()), twin = (it: any) => (y: any) => y.slot === it.slot && norm(y.name) === norm(it.name);
  const state = () => JSON.stringify([comeback(), !!keptCut(), backLess()]), st0 = state(), alone0 = new Map<any, any>(care ? a.items.map((it) => [it, sessionItem(it.name)]) : []);
  change();
  const now = make(), moved = state() !== st0; if (!care || moved) { a.back = a.reset ? null : comeback(); if (now) { a.deload = now.deload; a.recov = now.recov; } }
  const less = (less0 ? 1 : 0) - (a.back?.minus || (!a.reset && backLess()) ? 1 : 0), used = new Set<any>();
  for (const it of a.items) {
    const y = now?.items.find((z: any) => !used.has(z) && twin(it)(z)), y0 = y && was?.items.find(twin(it)); used.add(y);
    let n: any = y, d = y && y0 ? y.sets - y0.sets : less, own: number | null = null; const r0 = it.reps, f0 = it.firstW;
    if (care) {
      const o = (y && y0) || alone0.get(it), z: any = y || sessionItem(it.name), up = (z.w || 0) - (o.w || 0) || z.reps - o.reps; d = care === 'on' ? Math.min(0, d) : Math.max(0, d);
      if (EASED.every((f) => JSON.stringify(z[f]) === JSON.stringify(o[f])) || (care === 'on' ? up > 0.01 : !moved && (z.gap || 0) === (o.gap || 0))) n = null;
      else own = it.w != null && (o.w == null || Math.abs(it.w - o.w) > 0.01) ? it.w : care === 'off' ? it.hw ?? null : null;
    }
    if (n === undefined) {   // remplacé ou ajouté à la main : comme quand on l'a choisi
      n = sessionItem(it.name); if (it.cz?.length && !n.back && !n.pre && !n.bk && !a.back && !a.deload && !a.recov && !a.reset) { const k = czKeep({ ...n, cz: it.cz }); if (k) Object.assign(n, k, { w0: k.w ?? null }); }
      if ((a.soft || a.deload || a.recov) && n.base == null) n.base = n.w;
    } else if (y && it.tech === y0?.tech && (care !== 'on' || it.tech)) it.tech = y.tech;   // une technique posée pendant la séance reste
    if (n) { for (const f of EASED) if (n[f] === undefined) delete it[f]; else it[f] = n[f]; if (own != null) { if (it.w == null || own <= it.w) { it.w = own; if (care === 'on') it.reps = Math.min(r0, it.reps); } if (f0) it.firstW = f0; } if (care === 'off' && it.cz && !careLoad(it.name).l) delete it.cz; if (care !== 'on') delete it.hw; else if (own != null) it.hw = own; }   // hw : sa charge à elle, retrouvée si la zone est retirée ; ses reps ne montent pas non plus
    if (d) for (const f of ['sets', 'fit', 'cut', 'want']) if (it[f] != null) it[f] = Math.max(1, it[f] + d);
  }
  UI.rep = null; return true;
}
/** Choix pour CETTE coupure ; le même que le réglage : rien à retenir. */
function pickBack(k: 'full' | 'less' | 'light') {
  const c = cutOf(); if (!c) return;
  if (k === (easeOff() ? 'full' : 'light')) delete S.settings.backPick; else S.settings.backPick = `${k}:${addDays(dk(), -c.days)}`;
}
/** Le réglage, d'où qu'on le change : la séance ouverte et pas commencée suit. */
export function setEase(on: boolean) { redoDay(() => { if (on) delete S.settings.easeBack; else S.settings.easeBack = false; }); save(); }
/** Réglage coupé en pleine remontée : ce qui reste à rattraper se remet d'un appui, jamais tout seul. Rien si la santé y est pour quelque chose. */
export function offerFull() {
  if (!catchUp() || mamaLately() || healthCut(addDays(dk(), -90)) || touched(S.active)) return false;
  toast(tr('Tes charges remontent encore vers celles d\'avant.'), () => {
    const L: any[] = [...S.templates.flatMap((t) => t.exercises || []), ...Object.values<any>(S.library || {})].filter((x: any) => x && x.pre > x.w && !x.bw), old = L.map((x) => [x, x.w, x.pre, x.fails]), n = catchUp()?.n || 0;
    redoDay(() => { for (const x of L) { x.w = x.pre; x.fails = 0; delete x.pre; } }); buzz(10); save(); render();
    toast(tr(pl(n) ? '{n} exercices remis à leur charge d\'avant' : '{n} exercice remis à sa charge d\'avant', { n }), () => { redoDay(() => { for (const [x, w, pre, fails] of old) Object.assign(x, { w, pre, fails }); }); save(); render(); });
  }, tr('Les remettre'));
  return true;
}
export const ACTIONS_COMEBACK: Record<string, (el: any) => any> = {
  'back-keep': () => {
    const c = cutOf(); if (!c || touched(S.active) || keptCut()) return;
    // longue pause : les charges restent, une série de moins aussi ; un appui la rend. Réglage coupé : rien d'office
    redoDay(() => pickBack(c.minus && !easeOff() ? 'less' : 'full')); buzz(10); save(); render();
    if (!keptCut()) return;
    const bw = bwNow(); if (bw && dayEase().now) { toast(tr('Semaine légère en cours : une série de moins.')); return; }
    if (dayEase().now) { toast(tr('Semaine légère en cours : charges à 90 %.')); return; }
    const say = tr(bw ? 'Tes répétitions d\'avant sont remises.' : 'Tes charges d\'avant sont remises.');
    if (easeOff()) toast(say); else toast(say, () => { setEase(false); render(); toast(tr('Entendu. Ça se règle dans Réglages, « Pendant la séance ».')); }, tr('Toujours garder'));
  },
  'back-sets': () => { if (!keptCut()?.minus || touched(S.active)) return; redoDay(() => pickBack(backLess() ? 'full' : 'less')); buzz(8); save(); render(); srSay(tr(backLess() ? 'Une série de moins' : 'Toutes tes séries')); },
  'back-ease': () => {
    if (!cutOf() || touched(S.active) || comeback()) return;
    redoDay(() => pickBack('light')); buzz(10); save(); render();
    toast(tr('Séance allégée. Tes autres exercices aussi, puis tout remonte vite.'));
  },
};
