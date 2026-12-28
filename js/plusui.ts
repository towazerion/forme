import { obj3 } from './objets.ts';
import { $, S, UI, addDays, catalogOf, daysBetween, dk, esc, fmtDate, kg, nextTemplate, norm, repsAt, round2, save, timed, topW, weekStart, DATA_V, once, neckEx } from './core.ts';
import { careZones, sickOn } from './care.ts';
import { RECIPES, contentOk } from './content.ts';
import { dayPlan } from './day.ts';
import { foodLow } from './foodlog.ts';
import { SLOT_CODE, slotNow } from './home.ts';
import { getLang, nf, pl, tr } from './i18n.ts';
import { mamaAdjust, mamaHold, mamaQuiet } from './mama.ts';
import { lfIdeas, lfNow, wmLive } from './menu.ts';
import { inSess } from './pace.ts';
import { periodAt } from './period.ts';
import { COMPOUND, isMinor, profileOf } from './plan.ts';
import { FREE_MAX, madeN, roomPass, TRIAL_DAYS, coachDid, freeTry, openPlus, paid, plusOn, plusQuiet, trialLeft, waits } from './plus.ts';
import type { PlusKey } from './plus.ts';
import { recOf } from './recipes.ts';
import { render } from './render.ts';
import { coachNext, cutOf, dayEase, doneLast, lastFor, loadTxt, todayLoad, upLoad } from './session.ts';
import { spendState, spendView } from './spend.ts';
import { buzz, ic, showSheet, toast } from './ui.ts';
/* Stedy · plusui.ts : ce qui montre, écran par écran, la différence entre la version gratuite et Stedy+.
   Trois états, un seul endroit pour les lire (`plusState`) : gratuit, offert (30 jours), abonné. La règle de qui a Stedy+ reste dans plus.ts.
   - Un signe collé sous la photo du haut (abonné : l'anneau de la photo, seul), une teinte réservée (--fp…, styles.css) qui ne sert qu'à Stedy+.
   - La place du coach : sur l'accueil en gratuit seulement, fermée, avec le vrai nombre calculé (v0.10.322) ; en fin de séance, ouverte avec Stedy+, fermée en gratuit. Avec Stedy+, toutes ses décisions sont dans sa feuille (openCoach).
   - En gratuit, le coach offre une décision par semaine (`coachOwn`, `gift-take`) : la même règle qu'avec Stedy+ (coachNext), une seule charge, ou une répétition de plus si aucune charge ne monterait.
   - Quand Stedy+ s'allume, ce qui était annoncé s'applique tout de suite (`coachStart`, un seul appel dans plus.ts).
   - Un cadenas par zone, une invitation par zone. Rien pendant une séance, enceinte, après une naissance, malade, zone ménagée, alerte de repas, ni avant 18 ans (`plusCalm`).
   - Jamais de cadenas sur la santé, une alerte, une baisse de charge, l'historique, les records, le social, le rang, l'export. Les données de la personne ne sont jamais floutées. */

export type PlusState = 'free' | 'trial' | 'paid';
export const plusState = (): PlusState => (paid() ? 'paid' : plusOn() ? 'trial' : 'free');
/** Pas le moment d'inviter : tout ce que dit plusQuiet (dont des règles absentes et un poids trop bas), une alerte de repas, ou moins de 18 ans. */
export const plusCalm = () => once('plusCalm', () => plusQuiet() || isMinor(profileOf()) || !!foodLow());
const leftTxt = (n = trialLeft()) => tr(n <= 1 ? 'dernier jour' : 'encore {n} jours', { n });

/* ---------- Étiquettes ---------- */
/** À côté d'une fonction de Stedy+. Gratuit : un cadenas. Jours offerts : « Offert », rien n'est fermé. Abonné : rien, c'est à lui.
    Dans un moment calme : ni cadenas ni teinte réservée, un simple mot (toucher ne surprend pas) ; pendant les jours offerts, rien. */
export const plusTag = (cls = '') => { const s = plusState(); return s === 'paid' || (s === 'trial' && plusCalm()) ? '' : plusCalm() ? ` <span class="plus-tag calm ${cls}">Stedy+</span>` : ` <span class="plus-tag ${s} ${cls}">${s === 'free' ? `${ic('lock')}Stedy+` : tr('Offert')}</span>`; };
/** La même chose dans une barre à choix étroite : un petit cadenas, ou un point pendant les jours offerts. */
/** v0.10.327 · sur le bouton qui crée : « 2/3 » avant la limite, l'étiquette Stedy+ une fois atteinte. */
export const roomTag = (k: keyof typeof FREE_MAX, small = false) => { const n = madeN(k), m = FREE_MAX[k]; return plusState() !== 'free' || !n || roomPass(k) ? '' : n >= m ? (small ? plusDot() : plusTag()) : ` <small class="room-n" aria-label="${tr('{n} sur {m}', { n, m })}">${n}/${m}</small>`; };
export const plusDot = () => { const s = plusState(); return s === 'paid' || (s === 'trial' && plusCalm()) ? '' : plusCalm() ? '<i class="plus-dot calm">Stedy+</i>' : `<i class="plus-dot ${s}" role="img" aria-label="${s === 'free' ? 'Stedy+' : tr('Offert')}">${s === 'free' ? ic('lock') : ''}</i>`; };
/** Une fonction Stedy+ là où le gratuit s'arrête : une ligne fermée, qui mène à l'offre. Rien quand ce n'est pas le moment. */
export const plusLine = (k: PlusKey, txt: string, cls = '') => (plusOn() || plusCalm() ? '' : `<button class="plus-line ${cls}" data-action="plus-see" data-k="${k}"><span class="grow">${txt}</span>${plusTag()}${ic('chevR', 'chev')}</button>`);

/* ---------- Listes : les gratuits d'abord, puis un groupe fermé, un seul cadenas dans son titre ---------- */
export const plusCount = (n: number, all: number) => (n >= all || paid() || plusCalm() ? '' : `<p class="fp-count">${plusOn() ? `${tr('Les {n}, pendant tes jours offerts', { n: all })}${plusTag()}` : tr('{a} sur {b} en version gratuite', { a: n, b: all })}</p>`);
export const plusGroup = () => `<div class="section-label fp-group ${plusCalm() ? 'calm' : ''}">${plusCalm() ? '' : ic('lock')}<span>${tr('Avec Stedy+')}</span></div>`;

/* ---------- Le signe de version, sur la photo du haut ---------- */
export const signSay = (s = plusState(), n = trialLeft()) => (s === 'free' ? tr('Version gratuite') : s === 'paid' ? 'Stedy+' : `${tr('Stedy+ offert')}${n ? `${tr(' :')} ${leftTxt(n)}` : ''}`);
/** Collé sous la photo (v0.10.324, choix du propriétaire) : « Gratuit », ou les jours offerts qui restent. Abonné : rien, l'anneau de la photo suffit.
    Il fait partie du bouton de la photo : toucher ouvre le Profil, où se trouve la carte Stedy+. Quand ce n'est pas le moment, le même mot, sans teinte. */
export function signHTML() {
  const s = plusState(), n = trialLeft(); if (s === 'paid') return '';
  return `<span id="fp-sign" class="fp-sign ${plusCalm() ? '' : s}"><span>${s === 'free' ? tr('Gratuit') : n ? N(n, '{n} jour', '{n} jours') : tr('Offert')}</span></span>`;
}
/** Appelé par render.ts, une fois la photo posée. off : séance, récap, rang, Profil : pas de signe. */
let shownSign = '';
export function syncSign(off: boolean) {
  const B = $('#me-btn'), h = off || !S.onboarded ? '' : signHTML(); if (!B) return;
  B.classList.toggle('fp-ring', plusOn()); if (!off && S.onboarded) B.setAttribute('aria-label', `${tr('Mon profil et mes réglages')}. ${signSay()}`);   // le lecteur d'écran dit la version avec le bouton
  if (shownSign === h && (!h || $('#fp-sign'))) return; shownSign = h;
  $('#fp-sign')?.remove(); if (h) B.insertAdjacentHTML('beforeend', h);
}
/** Profil : pendant les jours offerts, le temps qui reste, à côté du nom. En gratuit, la carte juste dessous le dit déjà ; abonné, l'anneau suffit. */
export const plusName = () => { const n = trialLeft(); return plusState() === 'trial' && !plusCalm() ? `<span class="fp-sign trial still"><span>${n ? tr('Offert · {n} j', { n }) : tr('Offert')}</span></span>` : ''; };

/* ---------- Ce que le coach a décidé, ou déciderait ---------- */
const RISE = ['weight', 'reps', 'range'], DID = ['done', 'easy'];
export interface Move { name: string; bw: boolean; w: number | null; reps: number; dw: number; dr: number; k: string; why: string; alt: string; gift: boolean }
/** Combien de fois de suite l'exercice de r est passé à cette charge et à ces reps, ou plus, la plus récente comprise. Un raté, une charge plus légère ou moins de reps arrêtent le compte : jamais plus que la vérité. */
export function wonRow(r: any) {
  const ok = (o: any) => DID.includes(o.outcome) && (o.w || 0) >= (r.w || 0) - 0.01 && (o.outcome === 'easy' ? Math.max(o.reps, o.actual ?? 0) : o.reps) >= r.reps; let n = 0;
  for (let i = S.sessions.length - 1; i >= 0; i--) { const L = (S.sessions[i].results || []).filter((o) => norm(o.name) === norm(r.name) && o.outcome && o.outcome !== 'skip'); if (!L.length) continue; if (!L.every(ok)) break; n++; }
  return n;
}
/** La vraie raison d'une hausse, lue dans les séances faites, et une autre aussi vraie : deux lignes de suite ne disent pas la même chose. */
function whyUp(r: any, max: number): string[] {
  const n = wonRow(r), s = timed(r.name);
  return [r.outcome === 'easy' && r.actual > r.reps && tr(s ? '{a} s tenues, {b} demandées.' : '{a} reps faites, {b} demandées.', { a: r.actual, b: r.reps }), n >= 3 && tr('Réussi {n} fois de suite.', { n }),
    r.reps >= max && tr(s ? 'Haut de ta fourchette atteint : {n} s.' : 'Haut de ta fourchette atteint : {n} reps.', { n: r.reps }), tr('Toutes tes séries sont passées.')].filter(Boolean) as string[];
}
const WHY: Record<string, string> = { retry: 'Moins que prévu la dernière fois : on retente.', limit: 'C\'était tout juste : on refait pareil avant de monter.', deload: 'Moins que prévu deux fois : on allège.' };
const mk = (r: any, w: number | null, reps: number, k: string, max: number, bw: boolean, why = ''): Move => { const W = why ? [why] : RISE.includes(k) ? whyUp(r, max) : [tr(WHY[k] || '')]; return { name: r.name, bw, w, reps, k, gift: !!r.gift, dw: round2((w || 0) - (topW(r) || 0)), dr: reps - (r.outcome === 'easy' ? r.actual ?? r.reps : repsAt(r)), why: W[0], alt: W[1] || W[0] }; };
const rises = (m: Move) => m.dw > 0.01 || (Math.abs(m.dw) <= 0.01 && m.dr > 0);
const big = (n: string) => +COMPOUND.includes(catalogOf(n)?.pattern);
/** Les charges d'abord, puis les gros mouvements, puis les plus lourds ; le cou toujours en dernier : jamais l'exemple. */
const order = (a: Move, b: Move) => +neckEx(a.name) - +neckEx(b.name) || +(b.dw > 0.01) - +(a.dw > 0.01) || big(b.name) - big(a.name) || (b.w || 0) - (a.w || 0);
/** Ce que le coach aurait décidé après une séance en gratuit : [type, charge, reps, min, max], gardé avec le résultat (`cx`, coachOwn ; 0 : jugé, rien à annoncer, plus.ts › waits). L'accueil l'annonce, et l'activation l'applique, sans rien recalculer. */
interface Cx { k: string; w: number | null; reps: number; min?: number; max?: number }
interface Would extends Move { x: any; c: Cx; nx: any[] }
const num = (v: any) => typeof v === 'number' && Number.isFinite(v);
const cxOf = (r: any): Cx | null => { const c = r.cx; return Array.isArray(c) && RISE.includes(c[0]) && (c[1] === null || num(c[1])) && num(c[2]) ? { k: c[0], w: c[1], reps: c[2], ...(num(c[3]) && num(c[4]) ? { min: c[3], max: c[4] } : {}) } : null; };
/** Une séance d'avant la 0.10.318, ou corrigée depuis : la même règle, relue. Rien un jour adapté, ni quand la personne a monté elle-même la fourchette (20 pompes sur 12) : dans le doute, on n'annonce rien. */
function cxOld(x: any, r: any, max: number): Cx | null {
  if (S.sessions.some((s) => s.away && s.results?.some((o) => o.nx === r.nx)) || (r.outcome === 'easy' && r.reps < max && (r.actual ?? 0) >= max && x.reps === max && (x.bw || !x.w || timed(x.name) || upLoad({ ...x, w: r.w }) == null))) return null;
  const c = coachNext({ name: x.name, sets: r.sets, reps: r.reps, w: r.w, outcome: r.outcome, actual: r.actual, log: r.log || [], min: x.min ?? x.reps, max, inc: x.inc, bw: !!x.bw, fails: 0, tech: x.tech, limit: x.limit, prog: S.settings.advanced ? x.prog : undefined });
  return RISE.includes(c.kind) ? { k: c.kind, w: c.w ?? null, reps: c.reps, ...(c.max ? { min: c.min, max: c.max } : {}) } : null;
}
const more = (c: any, x: any) => (c.w || 0) > (x.w || 0) + 0.01 || (Math.abs((c.w || 0) - (x.w || 0)) <= 0.01 && c.reps > x.reps);
/** La séance t, exercice par exercice : up = ce qui monte, déjà décidé ; would = ce que le coach ferait monter (gratuit) ; keep = ce qu'il retient (retenter, consolider, alléger) ; same = la même charge que la dernière fois.
    null les jours où rien ne monte (semaine légère, reprise, charges gardées au retour d'une pause, cycle, grossesse, zone ménagée, maladie) : ces jours-là ont déjà leur explication. */
export function coachToday(t: any): { up: Move[]; would: Would[]; keep: Move[]; same: Move[]; n: number } | null {
  const E: any = t?.exercises?.length ? dayEase() : null;
  if (!E || E.f !== 1 || E.minus || periodAt() || mamaHold() || careZones().length || cutOf() || sickOn()) return null;
  const full = S.sessions.filter((s) => !s.deload && !s.back && !s.soft), o = { up: [], would: [], keep: [], same: [], n: 0 } as { up: Move[]; would: Would[]; keep: Move[]; same: Move[]; n: number };
  for (const x of mamaAdjust(t.exercises).items as any[]) {
    const r: any = x.orig ? null : lastFor(t, x, full); if (!r?.outcome) continue; o.n++;
    // la charge du jour est bien celle que la dernière séance a laissée (pas réglée à la main, ni en remontée après une coupure) ; une séance d'avant la 0.10.235, ou importée, n'a pas noté la suite (nx) : les chiffres parlent
    const d: any = todayLoad(x, E, t), nx = Array.isArray(r.nx) ? r.nx : DID.includes(r.outcome) ? [x.w ?? null, x.reps] : [NaN]; if (x.pre || (nx[0] ?? null) !== (x.w ?? null) || nx[1] !== x.reps || (d.w ?? null) !== (x.w ?? null) || (d.reps ?? x.reps) !== x.reps) continue;
    const max = x.max ?? x.reps, m = mk(r, x.w ?? null, x.reps, r.next || 'weight', max, !!x.bw);
    if (RISE.includes(r.next) || !r.next) { if (rises(m)) o.up.push(m); }
    else if (WHY[r.next]) o.keep.push(m);
    else if (waits(r) && !(S.settings.advanced && x.prog === 'manual') && !(x.fails > 0) && !r.gap && !r.pz && !doneLast(x, t)) {   // pas refait depuis le retour d'une pause : la hausse attendrait encore, on ne l'annonce pas
      const c = cxOf(r) || cxOld(x, r, max), m = c && mk(r, c.w, c.reps, c.k, max, !!x.bw);
      if (m && more(c, x) && rises(m)) o.would.push({ ...m, dw: round2((c.w || 0) - (x.w || 0)), dr: c.reps - x.reps, x, c, nx: r.nx });
    }
    if (x.w > 0 && !x.bw && Math.abs(m.dw) <= 0.01) o.same.push({ ...m, dw: 0, dr: 0 });   // « comme la dernière fois » : la charge, sans écart de reps (14 faites sur 12 au plus)
  }
  for (const L of [o.up, o.would, o.keep, o.same]) L.sort(order);
  return o;
}
const val = (m: Move) => (m.w && Math.abs(m.dw) > 0.01 ? loadTxt(m.w, m.bw) : m.w && !m.dr ? loadTxt(m.w, m.bw) : `${m.reps} ${timed(m.name) ? 's' : 'reps'}`);
const gain = (m: Move) => { const v = Math.abs(m.dw) > 0.01 ? m.dw : m.dr; return !v ? '' : `${v > 0 ? '+' : '−'}${kg(Math.abs(v))}`; };
const row = (m: Move, why = m.why) => `<div class="fc-row"><span class="grow"><b>${esc(tr(m.name))}</b><small>${why}</small></span><span class="fc-v"><b>${val(m)}</b>${gain(m) ? `<i>${gain(m)}</i>` : ''}</span></div>`;
const rowsOf = (L: Move[]) => L.map((m, i) => row(m, L[i - 1]?.why === m.why && (i < 2 || L[i - 2].why !== m.why || i % 2) ? m.alt : m.why)).join('');
/** Les calories changées d'après la balance ces sept derniers jours : une décision du coach, elle aussi. */
function kcalMove() {
  const st = S.settings, L = st.kcalLog || [], old = L[L.length - 1]; if (isMinor(profileOf()) || !st.kcalSince || st.kcalBy !== st.kcal || daysBetween(st.kcalSince, dk()) > 6) return '';
  const d = old && old.until === addDays(st.kcalSince, -1) ? st.kcal - old.kcal : 0;
  return `<div class="fc-row"><span class="grow"><b>${tr('Calories par jour')}</b><small>${tr('Ajustées à ta balance.')}</small></span><span class="fc-v"><b>${nf(st.kcal)}</b>${d ? `<i>${d > 0 ? '+' : '−'}${nf(Math.abs(d))}</i>` : ''}</span></div>`;
}
const N = (n: number, one: string, many: string) => tr(pl(n) ? many : one, { n });
const upTxt = (L: Move[], next: boolean) => { const w = L.filter((m) => m.dw > 0.01).length, n = L.length;
  return w ? (next ? N(w, 'La prochaine fois, {n} charge monte.', 'La prochaine fois, {n} charges montent.') : N(w, 'Aujourd\'hui, {n} charge monte.', 'Aujourd\'hui, {n} charges montent.')) : next ? N(n, 'La prochaine fois, plus de reps sur {n} exercice.', 'La prochaine fois, plus de reps sur {n} exercices.') : N(n, 'Aujourd\'hui, plus de reps sur {n} exercice.', 'Aujourd\'hui, plus de reps sur {n} exercices.'); };
/** Gratuit : le vrai nombre, jamais un chiffre inventé. Rien à monter : ce que fait le coach, sans rien promettre pour aujourd'hui. */
const wouldTxt = (w: number, n: number, next: boolean) => (w ? (next ? N(w, 'Le coach ferait monter {n} charge la prochaine fois', 'Le coach ferait monter {n} charges la prochaine fois') : N(w, 'Le coach ferait monter {n} charge aujourd\'hui', 'Le coach ferait monter {n} charges aujourd\'hui'))
  : n ? N(n, 'Le coach viserait plus de reps sur {n} exercice', 'Le coach viserait plus de reps sur {n} exercices') : tr('Quand monter, de combien, et pourquoi'));
const heavier = (L: Move[]) => L.filter((m) => m.dw > 0.01).length;
/** LA carte du coach : la même place, le même dessin partout. say : la phrase ; rows : les décisions ; end : ce qui suit. */
const card = (open: boolean, say: string, rows: string, end = '', gift = false) => `<div class="card fp-coach ${open ? 'on' : 'shut'}"><div class="fc-head"><span class="fc-ic">${ic('up')}</span><h2>${tr('Ton coach')}</h2>${open && !gift ? plusTag() : ''}</div>${say ? `<p class="fc-say">${say}</p>` : ''}${rows ? `<div class="fc-list">${rows}</div>` : ''}${end}</div>`;
/** En gratuit : une seule carte, qui s'ouvre d'un appui. m : un exercice du jour ; more : le coach ferait monter sa charge. */
const shut = (txt: string, m: Move | null = null, why = '', more = false) => `<button class="card fp-coach shut" data-action="plus-see" data-k="coach"><span class="fc-head"><span class="fc-ic">${ic('up')}</span><span class="grow"><b>${tr('Ton coach')}</b><small>${txt}</small></span>${plusTag()}</span>${m ? `<span class="fc-lane"><span class="grow"><b>${esc(tr(m.name))}</b><small>${why}</small></span><span class="fc-v"><b>${val(m)}</b></span>${more ? `${ic('chevR', 'chev')}<i class="fc-q" aria-hidden="true">?</i>` : gain(m) ? `<i class="fc-g">${gain(m)}</i>` : ''}</span>` : ''}</button>`;
const coachSay = (c: any, next: boolean) => (c.up.length ? upTxt(c.up, next) : c.keep.length ? tr(next ? 'La prochaine fois, on consolide.' : 'Aujourd\'hui, on consolide.') : '');
/** Accueil, sous la séance du jour, en gratuit seulement. next : la séance est pour un autre jour.
    v0.10.322 : avec Stedy+, plus de carte : les charges sont déjà dans la séance, et ses décisions s'ouvrent depuis la page Stedy+ (openCoach). */
export function coachCard(t: any, next = false) {
  if (S.active || !t || plusOn() || plusCalm()) return '';
  const c = coachToday(t); if (!c) return '';
  const g = c.up.find((m) => m.gift), s = c.would.find((m) => m.dw > 0.01 && !neckEx(m.name)), a = s && c.same.find((m) => norm(m.name) === norm(s.name)) || c.same.find((m) => !neckEx(m.name));
  return shut(wouldTxt(heavier(c.would), c.would.length, next), g || a || null, tr(g ? 'Offert par le coach la dernière fois.' : 'comme la dernière fois'), !g && !!s && !!a && norm(a.name) === norm(s.name));
}

/* ---------- Fin de séance, et la décision offerte ---------- */
/** Fin de séance en gratuit (session.ts › finishSession). L : chaque exercice réussi que rien ne retient, avec ce que le coach aurait fait (c) et ce qui a été gardé (p), et ses places au programme (X).
    Retient le nombre de hausses, et en offre une par semaine : la charge du plus gros mouvement ; si aucune charge ne monterait, sa répétition de plus (qui fait exactement ce qui est demandé n'arrive jamais seul en haut de la fourchette). Jamais le cou. Aucune un jour adapté, ni quand ce n'est pas le moment. */
export function coachOwn(a: any, L: { it: any; p: any; c: any; X: any[]; i: number }[], sum: any) {
  if (plusOn(a.date) || a.at || a.soft || a.deload || a.recov || a.back || a.reset || periodAt(a.date)) return;
  // seulement les places qui tiennent encore ce résultat : le même exercice deux fois dans la séance, raté l'autre fois, a pu y écrire après (x.fails)
  const up = L.map((g) => ({ ...g, X: g.X.filter((x) => !(x.fails > 0) && (x.w ?? null) === (g.p.w ?? null) && x.reps === g.p.reps) })).filter(({ it, p, c, X, i }) => X.length && RISE.includes(c.kind) && more(c, p) && rises(mk(sum.results[i], c.w ?? null, c.reps, c.kind, 99, !!it.bw))), W = up.filter(({ it, p, c }) => c.kind === 'weight' && it.w > 0 && !it.bw && c.w > p.w + 0.01);
  for (const { i } of L) sum.results[i].cx = 0;   // jugé : rien ne se rejuge plus tard, avec une fourchette que la personne a élargie entre-temps
  for (const { i, c } of up) sum.results[i].cx = [c.kind, c.w ?? null, c.reps, ...(c.max ? [c.min, c.max] : [])];
  sum.would = { w: up.filter(({ p, c }) => (c.w || 0) > (p.w || 0) + 0.01).length, n: up.length };
  const calm = (o: any) => !neckEx(o.it.name), W1 = W.filter(calm), O = W1.length ? W1 : up.filter((o) => o.c.kind !== 'weight' && calm(o)), last = S.settings.plusGift;   // la charge passe toujours avant
  if (!O.length || plusCalm() || (last && last >= weekStart(a.date))) return;   // une date dans le futur (horloge changée) compte comme cette semaine
  const g = O.sort((x, y) => big(y.it.name) - big(x.it.name) || (y.c.w || 0) - (x.c.w || 0))[0], { p, c, X } = g, mm = (o: any) => (c.max ? { min: o.min, max: o.max } : {});   // max : la fourchette monte avec la répétition (poids du corps)
  S.settings.plusGift = a.date;
  sum.gift = { s: a.id, i: g.i, name: g.it.name, k: c.kind, ids: X.map((x) => x.id), to: { w: c.w ?? null, reps: c.reps, ...mm(c) }, was: { w: p.w ?? null, reps: p.reps, ...mm(X[0]) }, gift: 1 };
}
/** Une décision du coach à écrire au programme. s, i : la séance et le résultat d'où elle vient ; ids : les places de l'exercice ; k : charge, reps ou fourchette. */
interface Decision { s: string; i: number; name: string; k: string; ids: any[]; to: any; was: any; gift?: number }
/** Écrit une décision (on), ou la retire (« Annuler »), seulement là où rien n'a bougé depuis, et jamais sur un exercice raté. Tout est relu : une synchro a pu recréer le programme. false : rien n'a été écrit.
    Annulée, une décision offerte est de nouveau annoncée ; une décision prise en activant Stedy+ ne revient pas (cx à 0), mais la réussite reste comptée (rise : les points de rang). */
function decide(d: Decision, on: boolean) {
  const [from, to] = on ? [d.was, d.to] : [d.to, d.was], sum = UI.summary?.id === d.s ? UI.summary : null, r = S.sessions.find((x) => x.id === d.s)?.results?.[d.i], is = (n: any) => norm(n) === norm(d.name), hit = (x: any) => !!x && !x.pre && !(x.fails > 0) && (x.w ?? null) === from.w && x.reps === from.reps;
  const X = S.templates.flatMap((t) => t.exercises || []).filter((x) => x.id != null && d.ids.includes(x.id) && is(x.name) && hit(x)), lib = S.library?.[norm(d.name)];
  if (!r || !is(r.name) || !X.length) return false;
  for (const x of [...X, ...(hit(lib) ? [lib] : [])]) Object.assign(x, to, { fails: 0 });
  for (const o of new Set<any>([r, sum?.results?.[d.i] || r])) { Object.assign(o, { next: on ? d.k : 'own', nx: [to.w, to.reps] }); if (on) { delete o.rise; if (d.gift) o.gift = 1; } else { delete o.gift; o.rise = 1; if (!d.gift) o.cx = 0; } }
  for (const x of (sum?.changes || []).filter((y) => is(y.name))) { if (on) { x.old = x.txt; x.txt = d.k === 'weight' ? `${loadTxt(from.w)} → ${loadTxt(to.w)} · ${repTxt(d.name, to.reps)}` : `${from.reps} → ${repTxt(d.name, to.reps)}`; } else x.txt = x.old ?? x.txt; }
  return true;
}
const giftSet = (g: any, on: boolean) => { if (!decide(g, on)) return false; g.done = on; save(); return true; };
const repTxt = (name: string, n: number) => `${n} ${timed(name) ? 's' : 'reps'}`;
const giftTxt = (g: any, o: any) => (g.k === 'weight' ? loadTxt(o.w) : repTxt(g.name, o.reps));
/** La place au programme d'un résultat de la séance s : le même exercice peut y être deux fois (lourd, puis en volume), ou réglé autrement ailleurs. Hors programme : ce que l'app en a retenu. */
function placeOf(s: any, r: any) {
  const is = (x: any) => norm(x.name) === norm(r.name), L = (S.templates.find((t) => t.id === s.tpl)?.exercises || []).filter(is), R = s.results.filter(is), at = (x: any) => (x.w ?? null) === (r.nx?.[0] ?? null) && x.reps === r.nx?.[1];
  return L.length < 2 ? L[0] || S.library?.[norm(r.name)] : (R.length === L.length ? L[R.indexOf(r)] : null) || L.find(at) || null;
}
export function coachEnd(s: any) {
  const res = (s?.results || []).filter((r) => r.outcome && r.outcome !== 'skip'); if (!res.length || mamaQuiet()) return '';
  const mv = (r: any, w: any, reps: number, k: string) => { const x = placeOf(s, r); return mk({ ...r, date: s.date }, w, reps, k, x?.max ?? 99, !!catalogOf(r.name)?.bw, x?.pre || r.re ? tr('Tu remontes vers ta charge d\'avant.') : ''); };
  if (plusOn()) {
    const L = res.filter((r) => RISE.includes(r.next) && Array.isArray(r.nx)).map((r) => mv(r, r.nx[0], r.nx[1], r.next)).filter(rises).sort(order); if (!L.length) return '';
    return card(true, upTxt(L, true), rowsOf(L.slice(0, 2)));
  }
  if (plusCalm()) return '';
  const g = s.gift, r = g && s.results[g.i];
  if (r) {
    return card(true, g.done ? tr('C\'est noté pour la prochaine fois.') : tr(g.k === 'weight' ? 'Offert cette semaine : passe à {x}.' : 'Offert cette semaine : vise {x}.', { x: giftTxt(g, g.to) }), row(mv(r, g.to.w, g.to.reps, g.k)), g.done ? '' : `<div class="pe-b"><button class="tinted fp-go" data-action="gift-take">${tr('La prendre')}</button><button class="plain" data-action="gift-no">${tr(g.k === 'weight' ? 'Garder {x}' : 'Rester à {x}', { x: giftTxt(g, g.was) })}</button></div>`, true);
  }
  const w = s.would; if (!w?.n) return '';
  return shut(w.w ? N(w.w, 'Le coach aurait monté {n} charge pour la prochaine fois', 'Le coach aurait monté {n} charges pour la prochaine fois') : N(w.n, 'Le coach aurait demandé plus de reps sur {n} exercice', 'Le coach aurait demandé plus de reps sur {n} exercices'));
}

/* ---------- Stedy+ s'allume ---------- */
/** Appelé par plus.ts juste AVANT que Stedy+ s'allume (activé, ou jours offerts repris) : ce que le coach annonçait s'applique tout de suite, une séance du programme après l'autre, exactement comme `coachToday` l'annonce.
    Rien dans un moment calme ni pendant une séance (plusCalm), rien si le coach décidait déjà. Une décision appliquée n'est plus annoncée : jamais deux fois.
    Rend le message à dire : celui de plus.ts, puis ce qui a bougé, avec « Annuler ». */
export function coachStart(): (msg: string) => void {
  const nx = nextTemplate(), D = new Map<any, Decision & { now: boolean }>(), say = (m: string) => { if (m) toast(m); }; if (plusOn() || plusCalm()) return say;
  for (const t of [nx, ...S.templates.filter((o) => o !== nx && (o.rotation !== false || o.id === UI.summary?.tpl))]) for (const { x, c, nx: key, name } of (t && !t.cardio && coachToday(t)?.would) || []) {
    const d = D.get(key), s = d ? null : S.sessions.find((o) => o.results?.some((r) => r.nx === key)), mm = (o: any) => (c.max ? { min: o.min, max: o.max } : {}); if (d) d.ids.push(x.id);   // la même décision, dans une autre séance
    else if (s) D.set(key, { s: s.id, i: s.results.findIndex((r) => r.nx === key), name, k: c.k, ids: [x.id], to: { w: c.w, reps: c.reps, ...mm(c) }, was: { w: x.w ?? null, reps: x.reps, ...mm(x) }, now: t === nx });
  }
  const L = [...D.values()].filter((d) => decide(d, true)), W = L.filter((d) => (d.to.w || 0) > (d.was.w || 0) + 0.01), n = W.length, a = W.filter((d) => d.now).length, r = L.length - n, V = { n, a, x: nx ? tr(nx.name) : '' }; if (!L.length) return say;
  save();
  const txt = [n && (a === n ? tr(pl(n) ? '{n} charges montent pour {x}.' : '{n} charge monte pour {x}.', V) : a ? tr('{n} charges montent, dont {a} pour {x}.', V) : N(n, '{n} charge monte à une prochaine séance.', '{n} charges montent aux prochaines séances.')), r && N(r, 'Plus de reps sur {n} exercice.', 'Plus de reps sur {n} exercices.')].filter(Boolean).join(' ');
  return (m) => toast(m ? `${m} ${txt}` : txt, () => { for (const d of L) decide(d, false); save(); if (!inSess()) render(); }, '', true);
}

/* ---------- Ce que le coach a fait ---------- */
/** Depuis le premier jour avec Stedy+ : charges montées (pas la remontée après une pause, notée `re`), exercices où il a demandé plus de reps, calories ajustées. Compté dans l'historique, sur les jours où il décidait. */
export function coachDone(today = dk()) {
  const p: any = S.settings.plus || {}, on = (d: string) => (paid() && !!p.since && d >= p.since) || (!!p.trial && d >= p.trial && d < addDays(p.trial, TRIAL_DAYS) && d <= today), from = [p.trial, paid() ? p.since : ''].filter(Boolean).sort()[0] || '';
  const st = S.settings, d = coachDid(from, today, on);   // un seul compte, le même que sur la page de l'offre
  const L = (st.kcalLog || []).filter((e) => e.by && on(addDays(e.until, 1))), cur = st.kcalBy != null && st.kcalBy === st.kcal && on(st.kcalSince || '') && !L.some((e) => addDays(e.until, 1) === st.kcalSince);
  return { from, up: d.load, reps: d.reps, kcal: isMinor(profileOf()) ? 0 : L.length + (cur ? 1 : 0) };
}
const doneTiles = (d = coachDone()) => [[d.up, N(d.up, 'charge montée', 'charges montées')], [d.reps, N(d.reps, 'objectif de reps relevé', 'objectifs de reps relevés')], [d.kcal, N(d.kcal, 'réglage de calories', 'réglages de calories')]].filter(([n]) => n) as [number, string][];
const tiles = (L: [number, string][]) => `<div class="fp-tiles">${L.map(([n, t]) => `<span><b>${nf(n)}</b><small>${t}</small></span>`).join('')}</div>`;
/** La page Stedy+ mène ici (« Le coach monte tes charges »), et le bilan de la semaine : ce qu'il a décidé pour la prochaine séance, et tout ce qu'il a fait depuis le début. */
export function openCoach() {
  if (!plusOn()) return openPlus('coach');
  const t = nextTemplate(), c = t && !t.cardio ? coachToday(t) : null, L = c ? [...c.up, ...c.keep] : [], k = kcalMove(), d = coachDone(), D = doneTiles(d);
  $('#sheet-title').textContent = tr('Ton coach');
  $('#sheet-body').innerHTML = `<div class="fp-coach in-sheet">${L.length || k ? `${c && L.length ? `<p class="fc-say">${coachSay(c, S.sessions.some((s) => s.date === dk()) || dayPlan(dk())?.k === 'rest')}</p>` : ''}<div class="section-label">${t ? tr('Pour {x}', { x: esc(tr(t.name)) }) : tr('En ce moment')}</div><div class="fc-list">${rowsOf(L)}${k}</div>` : `<p class="fc-say">${tr(d.up || d.reps ? 'Refais tes charges : il décide de la suite après ta séance.' : 'Fais ta séance : il règle la suite sur ce que tu auras fait.')}</p>`}
    ${D.length ? `<div class="section-label">${d.from ? tr('Depuis le {d}', { d: fmtDate(d.from, { day: 'numeric', month: 'long' }) }) : tr('Depuis le début')}</div>${tiles(D)}` : ''}
    ${paid() || !plusCalm() ? `<button class="tinted${paid() ? '' : ' fp-go'} block" data-action="plus-open">${tr(paid() ? 'Gérer Stedy+' : 'Voir Stedy+')}</button>` : ''}</div>`;
  showSheet();
}

/* ---------- Progrès ---------- */
/** Bilan de la semaine : les exercices que le coach a fait avancer, ou qu'il aurait fait avancer (rise, noté en fin de séance). res : les résultats de la semaine. */
export function weekCoach(res: any[]) {
  const on = plusOn(), n = new Set(res.filter((r) => DID.includes(r.outcome) && (on ? RISE.includes(r.next) && !r.re : waits(r))).map((r) => norm(r.name))).size; if (!n || mamaQuiet()) return '';
  return on ? `<button class="plus-line on" data-action="coach-open"><span class="fc-ic">${ic('up')}</span><span class="grow">${N(n, 'Le coach a fait avancer {n} exercice', 'Le coach a fait avancer {n} exercices')}</span>${plusTag()}${ic('chevR', 'chev')}</button>`
    : plusLine('coach', N(n, 'Le coach aurait fait avancer {n} exercice', 'Le coach aurait fait avancer {n} exercices'));
}
/** La courbe s'arrête à trois mois : à gauche, la place du reste, vide et nommée. Jamais de flou sur les données de la personne. */
export const curveBox = (canvas: string, cut: boolean, name = '') => (!cut || plusCalm() ? canvas : `<div class="crv-box"><button class="crv-past" data-action="crv-all" data-name="${esc(name)}">${ic('lock')}<b>${tr('Depuis le début, avec Stedy+')}</b><small>${tr('Tes données sont gardées.')}</small></button>${canvas}</div>`);

/* ---------- Nutrition : une rangée, sous le bloc du jour ---------- */
let idea = { k: '', v: '' };
/** La première idée de « Que manger maintenant », la même qu'à l'ouverture. Refaite seulement quand la journée change. */
function ideaNow() {
  if (!contentOk) return '';
  const s = new Date().getHours() < 4 ? 'Collation' : slotNow(dk()), st = S.settings, k = [dk(), s, DATA_V, st.kcal, st.diet, st.avoid, getLang(), RECIPES.length, plusOn()].join('|');   // DATA_V : un repas, un sport, une recette, les protéines : toute donnée enregistrée
  if (idea.k !== k) idea = { k, v: lfNow(s).mode === 'light' ? tr('Ta journée est bien remplie') : lfIdeas(s)[0]?.name || '' };
  return idea.v;
}
/** Le repas du menu qui vient. */
const menuNow = () => { const e = contentOk && wmLive() ? S.menu?.d?.[dk()]?.[SLOT_CODE[slotNow(dk())]] : null, r = e && recOf(e[0]); return r ? (r.mine ? r.name : tr(r.name)) : ''; };
function spendNow(on: boolean) {
  const { st: s, open, gift } = spendView(); if (s.k === 'block') return null;
  return s.k === 'ready' ? (open && gift !== 'new' ? `${nf(Math.round(s.r!.e / 50) * 50)} kcal` : tr('Ton résultat est prêt')) : on && s.need?.at && s.need.at > dk() ? N(daysBetween(dk(), s.need.at), 'Prête dans {n} jour', 'Prête dans {n} jours') : tr('Avec tes repas et ta balance');
}
export function foodRow(day: string) {
  if (day !== dk()) return '';   // un autre jour : les mêmes portes, en tête des recettes (foodDoors)
  const on = plusOn(), calm = !on && plusCalm(), sp = calm && spendState().k !== 'block' ? tr('Avec tes repas et ta balance') : spendNow(on), meal = on ? ideaNow() : '', menu = menuNow();   // un menu déjà fait se lit et se rouvre toujours
  // d : le contenu du jour (Stedy+), ou ce que la fonction fait ; v0.10.349 : trois objets, une rangée
  const L: [string, string, string, string, boolean][] = [['lf-open', 'cloche', 'Que manger ?', meal || tr('Avec ce qu\'il te reste'), !!meal], ['wm-open', 'menu', 'Menu', menu || tr('Et les courses'), on && !!menu], ...(sp ? [['sp-open', 'flamme', 'Ta dépense', sp, on && /\d/.test(sp)] as [string, string, string, string, boolean]] : [])];
  return `<div class="card fp-food ${on ? 'on' : 'shut'}${calm ? ' calm' : ''}"><div class="fc-head"><h2>${tr('Pour manger juste')}</h2>${plusTag()}</div>
    <div class="fp-three n${L.length}">${L.map(([a, o, t, d, live]) => `<button class="${live ? 'live' : ''}" data-action="${a}">${obj3(o)}<b>${tr(t)}</b><small>${esc(d)}</small></button>`).join('')}</div></div>`;
}

/** Un autre jour qu'aujourd'hui, la rangée n'est pas sous le journal : ses deux portes sont en tête des recettes. */
export const foodDoors = () => `<div class="grid2 fp-doors"><button class="tinted" data-action="lf-open">${ic('bulb')}<span>${tr('Que manger maintenant')}</span></button><button class="tinted" data-action="wm-open">${ic('calendar')}<span>${tr('Menu de la semaine')}</span></button></div>`;

/* ---------- Profil : la carte Stedy+ ---------- */
/** Gratuit : ce qui t'attend, en trois lignes. Offert : les jours qui restent. Abonné : la carte de membre, avec ce que le coach a fait. Avant 18 ans, rien après l'essai (l'écran reste accessible depuis une fonction ou la loupe). */
export function plusRowHTML() {
  const s = plusState(), calm = plusCalm(); if (s === 'free' && !freeTry() && isMinor(profileOf())) return '';
  const D = s === 'free' ? [] : doneTiles(), n = trialLeft() || TRIAL_DAYS, head = (small: string) => `<span class="fp-m-head"><span class="plus-badge">+</span><span class="grow"><b>Stedy+</b><small>${small}</small></span>${ic('chevR', 'chev')}</span>`;
  const btn = (cls: string, h: string) => `<button class="card plus-card ${cls}" data-action="plus-open">${h}</button>`;
  if (s === 'paid') { const d = coachDone().from; return btn('fp-member', `${head(d ? tr('Avec toi depuis le {d}', { d: fmtDate(d, { day: 'numeric', month: 'long', year: 'numeric' }) }) : tr('Actif : ton coach complet'))}${D.length ? tiles(D) : ''}`); }
  if (s === 'trial') return btn('fp-lent', `${head(`${tr('Offert')}${tr(' :')} ${leftTxt(n)}`)}<span class="fp-days" aria-hidden="true"><i style="width:${Math.round((n / TRIAL_DAYS) * 100)}%"></i></span>${D.length ? tiles(D) : ''}`);
  if (calm) return btn('calm', head(tr(freeTry() ? 'Tu essaies la version gratuite' : 'Version gratuite')));
  return btn('fp-wait', `${head(tr(freeTry() ? 'Tu essaies la version gratuite' : 'Tu utilises la version gratuite'))}<span class="fp-pitch">${[['up', 'Le coach monte tes charges'], ['food', 'Quoi manger, et ton menu'], ['progress', 'Tes courbes depuis le début']].map(([i, t]) => `<span>${ic(i)}<span>${tr(t)}</span></span>`).join('')}</span><span class="fp-go">${tr('Voir Stedy+')}</span>`);
}

export const ACTIONS_PLUSUI: Record<string, (el: any) => any> = {
  'coach-open': () => openCoach(),
  // la décision offerte : la règle du coach, écrite comme s'il l'avait prise ; la séance suivante en donne la raison, et une correction de la séance la recalcule
  'gift-take': () => {
    const s = UI.summary, g = s?.gift; if (!g || g.done || inSess()) return;
    if (plusCalm() || !giftSet(g, true)) { delete s.gift; return render(); }   // le programme a changé, ou ce n'est plus le moment
    buzz(14); render(); toast(tr('{x} : {w} la prochaine fois', { x: tr(g.name), w: giftTxt(g, g.to) }), () => { giftSet(g, false); render(); });
  },
  'gift-no': () => { if (UI.summary?.gift) delete UI.summary.gift; buzz(6); render(); },
};
