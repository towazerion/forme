/* Forme · made.ts (v0.10.311) : « Séance sur mesure » (Forme+). Un temps, les muscles du jour, le matériel : l'app a déjà tout choisi, la personne valide.
   Rien n'est inventé ici : les exercices viennent des créneaux du programme (plan.ts › candidates, planExercise), les charges de ce qui est déjà connu
   (programme, S.library), sinon de la première fois du programme (suggestWeight), et la séance affichée est celle de session.ts › dayItems : reprise, semaine
   légère, maladie, zone ménagée, grossesse, cycle de 8 ou 12 semaines, comme partout.
   La séance part hors programme (tplId « x-… », comme « Faire cette séance » d'un ami) : elle nourrit l'historique, les records et les charges, jamais la rotation.
   On regarde et on règle sans abonnement ; « Démarrer » et « La garder » passent par plusAsk. Une séance gardée est une séance à soi, hors rotation : elle reste. */
import { plusTag } from './plusui.ts';
import { openOther } from './other.ts';
import { withGear } from './away.ts';
import { TARGETS, neckPair, tCredit, targetEx } from './focus.ts';
import { NECK_NO, NECK_WARN, ZONES, care as careOf, careLoad, neckAsk, neckAsked, neckShut, careSwap, careZones, sickOn, zoneLoad, zonesTxt } from './care.ts';
import { $, CATALOG, JOINT, S, UI, addDays, addToRotation, autoPick, capacityOf, catalogOf, dk, equipPickHTML, equipSet, esc, exerciseSetup, fits, groupOf, haveOf, haveToggle, lvOf, newExercise, nextTemplate, norm, placeDefaults, placeOf, save, timed, tplById, uid, tooLight } from './core.ts';
import { demoSlot, fillDemos } from './demo.ts';
import { own, pl, tr } from './i18n.ts';
import { lost, mamaAlert, mamaFlag, mamaMode, mamaQuiet, ONE_LEG, mamaStop, postRest, pregInfo } from './mama.ts';
import { busySess } from './pace.ts';
import { COMPOUND, candidates, planExercise, profileOf, similarTo, tplMinutes } from './plan.ts';
import { plusAsk } from './plus.ts';
import { comebackTxt, dayItems, easedDay, loadTxt, recState, recovery, shortGroup, startSession, sugFor } from './session.ts';
import { muscleRange, muscleSets } from './stats.ts';
import { buzz, closeSheet, ic, showSheet, srSay, toast } from './ui.ts';

export const SM_MIN = [15, 20, 30, 45, 60];
type Slot = [string, string];
/** Les muscles comme on les dit, dans l'ordre d'une séance pour tout le corps. big : au moins un gros mouvement. s : ses créneaux [schéma, groupe], du plus gros au plus petit. */
export const SM_Z: Record<string, { part: 'up' | 'low' | 'mid'; big?: boolean; s: Slot[] }> = {
  'Quadriceps': { part: 'low', big: true, s: [['squat', 'Quadriceps'], ['iso', 'Quadriceps'], ['lunge', 'Quadriceps']] },
  'Pectoraux': { part: 'up', big: true, s: [['hpush', 'Pectoraux'], ['hpush', 'Pectoraux'], ['iso', 'Pectoraux']] },
  'Dos': { part: 'up', big: true, s: [['vpull', 'Dos (tirage vertical)'], ['hpull', 'Dos (tirage horizontal)'], ['hpull', 'Dos (tirage horizontal)']] },
  'Ischios': { part: 'low', big: true, s: [['hinge', 'Ischios'], ['iso', 'Ischios']] },
  'Épaules': { part: 'up', big: true, s: [['vpush', 'Épaules'], ['iso', 'Épaules'], ['iso', 'Arrière d\'épaule']] },
  'Fessiers': { part: 'low', big: true, s: [['hinge', 'Fessiers'], ['iso', 'Fessiers']] },
  'Abdos': { part: 'mid', s: [['core', 'Abdos'], ['core', 'Abdos']] },
  'Biceps': { part: 'up', s: [['iso', 'Biceps'], ['iso', 'Biceps']] },
  'Triceps': { part: 'up', s: [['iso', 'Triceps'], ['iso', 'Triceps']] },
  'Mollets': { part: 'low', s: [['calf', 'Mollets'], ['calf', 'Mollets']] },
};
/** v0.10.318 · En plus, jamais proposés d'office : avant-bras, cou, et les muscles précis de « Mes priorités » (focus.ts). Leur créneau : ['t', cible]. fine : derrière « Plus précis ». */
const xz = (k: string, part: 'up' | 'low' | 'mid') => ({ part, s: [['t', k], ['t', k]] as Slot[] });
export const SM_X: Record<string, { part: 'up' | 'low' | 'mid'; big?: boolean; fine?: boolean; s: Slot[] }> = {
  'Avant-bras': xz('forearm', 'up'), 'Cou': xz('neck', 'mid'),
  ...Object.fromEntries(([['Haut des pectoraux', 'upchest', 'up'], ['Côtés d\'épaules', 'side', 'up'], ['Arrière d\'épaules', 'rear', 'up'], ['Dos en largeur', 'width', 'up'], ['Dos en épaisseur', 'thick', 'up'], ['Trapèzes', 'traps', 'up'], ['Bas du dos', 'lowback', 'mid'], ['Obliques', 'obl', 'mid'], ['Côté des fessiers', 'gside', 'low'], ['Intérieur des cuisses', 'inner', 'low']] as [string, string, 'up' | 'low' | 'mid'][]).map(([n, k, part]) => [n, { ...xz(k, part), fine: true }])),
};
const ZK = Object.keys(SM_Z), zOf = (z: string) => SM_Z[z] || SM_X[z], gOf = ([p, g]: Slot) => (p === 't' ? TARGETS[g].g : g), groups = (z: string) => [...new Set(zOf(z).s.map(gOf))];
/** Le cou : ni avant 18 ans, ni enceinte, ni ménagé (care.ts), et deux séances par semaine au plus. */
const neckWhy = () => { const no = neckShut(), from = addDays(dk(), -6); return no ? tr(NECK_NO[no]) : new Set(S.sessions.filter((s) => s.date >= from && (s.results || []).some((r) => r.outcome && r.outcome !== 'skip' && groupOf(r.name) === 'Cou')).map((s) => s.date)).size >= 2 ? tr('Cou : déjà deux fois cette semaine, laisse-le récupérer.') : ''; };
export const SM_MODES: [string, string][] = [['auto', 'Conseillé'], ['full', 'Tout le corps'], ['up', 'Haut'], ['low', 'Bas']];
/** Combien de muscles pour ce temps : [en tout, dont gros]. */
const HOW: Record<number, [number, number]> = { 15: [3, 3], 20: [3, 3], 30: [4, 3], 45: [5, 4], 60: [6, 4] };

/** Au plus tant d'exercices dans ce temps, comme buildProgram. */
const mostOf = (min: number) => (min >= 60 ? 7 : min >= 45 ? 6 : min >= 30 ? 4 : 3);

/** Un muscle est frais : récupéré, et pas travaillé hier ni aujourd'hui (36 h suffisent à un petit muscle, mais on ne le propose pas deux jours de suite). */
export function smFresh(z: string, rec: any = recovery(), today = dk()) {
  const G = groups(z), y = addDays(today, -1), t0 = new Date(`${y}T00:00:00`).getTime();
  return !G.some((g) => recState(rec, g) !== 'ready' || rec[g]?.t >= t0) && !S.sessions.some((s) => s.date >= y && s.date <= today && (s.results || []).some((r) => r.outcome && r.outcome !== 'skip' && G.includes(groupOf(r.name))));
}
/** Les muscles du jour, proposés d'office : les frais, les moins travaillés ces 7 jours d'abord (part du minimum conseillé), et les gros avant les petits. */
export function smAuto(min: number, at: any = null): string[] {
  const rec = recovery(), W: any = muscleSets(addDays(dk(), -6)), Y: any = muscleSets(addDays(dk(), -1)), p = profOf(min, at), [n, nb] = HOW[min] || HOW[30];
  // au moins un exercice faisable, et aucun créneau écarté pour la santé : une épaule qu'on ménage n'est pas proposée d'office
  const can = (z) => withGear(at, () => { const G = SM_Z[z].s.map((s) => (pick(s, p, new Set()) ? 1 : candidates(s[0], s[1], p).length ? -1 : 0)); return G.includes(1) && !G.includes(-1); });
  // celui qui a beaucoup aidé hier non plus : les fessiers après squats et soulevés de terre, les triceps après les développés (demi-séries de stats.ts)
  const F = ZK.filter((z) => smFresh(z, rec) && !(Y[z] >= 3) && can(z)), part = (z) => (W[z] || 0) / muscleRange(z)[0], room = F.filter((z) => (W[z] || 0) < muscleRange(z)[1]);
  const L = [...(room.length ? room : F)].sort((a, b) => part(a) - part(b) || ZK.indexOf(a) - ZK.indexOf(b)), big = L.filter((z) => SM_Z[z].big).slice(0, nb), low = L.filter((z) => !SM_Z[z].big);
  const out = [...big, ...low.slice(0, n - big.length)], more = L.filter((z) => !out.includes(z)); while (out.length < n && more.length) out.push(more.shift());
  return out.sort((a, b) => +!!SM_Z[b].big - +!!SM_Z[a].big);
}
const profOf = (min: number, at: any) => ({ ...profileOf(), ...(at || {}), minutes: min, eased: easedDay() });
/** Grossesse, suites de couches, zone ménagée : ce que l'app remplacerait ne se choisit pas. */
const safe = (n: string) => !mamaFlag(n)?.swap && careLoad(n).l < 2;
const rotX = () => S.templates.filter((t) => t.rotation && !t.cardio).flatMap((t) => t.exercises || []);
const lastDay = (n: string) => { for (let i = S.sessions.length - 1; i >= 0; i--) if ((S.sessions[i].results || []).some((r) => norm(r.name) === norm(n) && r.outcome && r.outcome !== 'skip')) return S.sessions[i].date; return ''; };
/** Le meilleur exercice d'un créneau : celui de son programme (sa charge est connue), sinon ce que le programme choisirait, déjà fait d'abord. */
function pick([pat, g]: Slot, p: any, used: Set<string>, extra = false, any = false): string | null {   // any : sans tenir compte de la santé
  const allow = equipSet(p), nx = new Set((nextTemplate()?.exercises || []).map((x) => norm(x.name))), ok = (n) => !used.has(norm(n)) && (any || safe(n));
  const T = pat === 't' ? (g === 'neck' ? neckPair(p) : targetEx(g, p)) : null;   // un muscle précis ; le cou : une flexion, puis une extension
  const mine = [...new Set<string>(rotX().map((x) => x.name))].filter((n) => { const c = catalogOf(n); return !!c && (T ? (g === 'neck' ? T.some((r) => r[0] === c.name) : tCredit(n, g) === 1) : c.g === g && c.pattern === pat) && fits(allow, c.name, c.equip) && ok(n); });
  if (T) { const F = T.filter((c) => fits(allow, c[0], c[5]) && ok(c[0])), kn = mine.filter((n) => !nx.has(norm(n))); return g === 'neck' ? F[0]?.[0] || null : kn[0] || (F.find((c) => own(S.library, norm(c[0]))) || F[0])?.[0] || mine[0] || null; }
  // la prochaine séance du programme garde ses exercices si un autre fait l'affaire ; puis celui qui attend depuis le plus longtemps
  if (mine.length) { const d = new Map(mine.map((n) => [n, lastDay(n)])); return mine.sort((a, b) => +nx.has(norm(a)) - +nx.has(norm(b)) || +!d.get(a) - +!d.get(b) || (d.get(a) < d.get(b) ? -1 : d.get(a) > d.get(b) ? 1 : 0))[0]; }
  // en deuxième exercice du même muscle, rien au-dessus de son niveau (en premier, « le plus accessible qui existe », comme le programme)
  const C = candidates(pat, g, p), top = capacityOf(p).cap, F = C.filter((c) => ok(c[0]) && !(extra && lvOf(c) > top));
  if (F.length) return (F.find((c) => own(S.library, norm(c[0]))) || F[0])[0];
  const alt = C.length && careZones().length ? careSwap(C[0][0], used) : null;   // zone ménagée : un mouvement voisin qui l'épargne
  return alt && ok(alt) && shortGroup(groupOf(alt) || '') === shortGroup(g) ? alt : null;
}
/** L'exercice prêt : réglages connus (programme, puis remplacements), sinon une première fois comme dans le programme. Séries selon le niveau, repos serrés si le temps est court. */
function ready(name: string, p: any) {
  const c = (CATALOG[groupOf(name)] || []).find((r) => norm(r[0]) === norm(name)), b: any = c ? planExercise(c, p) : newExercise(name), same = (x) => norm(x.name) === norm(name);
  const K = capacityOf(p), cap = p.minutes <= 20 && p.goal !== 'strength' && !K.senior && !(p.age >= 55) && !p.eased ? 75 : p.minutes <= 30 ? 90 : Infinity;
  const y: any = rotX().find(same) || S.templates.flatMap((t) => t.exercises || []).find(same) || own(S.library, norm(name));
  if (!y) return { ...b, rest: Math.min(b.rest, cap) };
  const st = exerciseSetup(name), k = y.id ? { w: y.w, reps: y.reps, min: y.min, max: y.max, inc: y.inc, fails: y.fails || 0, bw: !!y.bw, ...(y.limit ? { limit: y.limit } : {}) } : st;
  const x: any = { ...b, ...k, ...(p.eased && y.sets > 0 ? { sets: Math.min(b.sets, y.sets) } : {}), inc: k.inc || b.inc, rest: Math.min(y.rest || b.rest, cap), ...(y.pre ? { pre: y.pre } : {}), ...(y.prog ? { prog: y.prog } : {}), ...(y.uni != null ? { uni: y.uni } : {}), ...(y.note ? { note: y.note } : {}) };
  if (!x.bw) delete x.bw; return x;
}
export type Made = { tpl: any; items: any[]; from: string[]; hid: string[]; mins: number; zones: string[]; left: string[]; none: string[]; day: any; at: any; soft: boolean };
/** Ce que la personne pourrait mettre à la place, du plus proche au moins proche : même muscle, son matériel, sa portée, rien d'écarté pour la santé. */
export function smAlts(name: string, min: number, at: any = null, skip = new Set<string>()): string[] {
  const p = profOf(min, at), { cap, gentle } = capacityOf(p), allow = equipSet(p);
  return similarTo(name, p, skip).filter((c) => safe(c[0]) && lvOf(c) <= cap && !(gentle && JOINT.has(c[0])) && (autoPick(c, allow) || !!own(S.library, norm(c[0]))) && c[6] !== 'balance').slice(0, 5).map((c) => c[0]);
}
/** La séance. zones : muscles voulus ; at : matériel du jour (null : celui du profil) ; sw : { exercice choisi par l'app : ce que la personne préfère }. */
export function smBuild({ min, zones, at = null, sw = {} }: { min: number; zones: string[]; at?: any; sw?: Record<string, string> }): Made {
  return withGear(at, () => {
    const p = profOf(min, at), K = capacityOf(p), most = mostOf(min), per = Math.min(K.kid || K.senior ? 2 : 3, zones.length === 1 || (zones.length === 2 && min >= 45) ? 3 : 2);
    const used = new Set<string>(), L: { x: any; from: string; hid?: boolean; z: string; pt?: string; r: number }[] = [], none: string[] = [], time = (X = L) => tplMinutes(X.map((l) => l.x)), top = min + 1, allow = equipSet(p), care = careZones().length > 0 || !!mamaMode();
    // le tirage le moins fait ces 7 jours d'abord
    const D7 = addDays(dk(), -6), n7 = (g) => S.sessions.reduce((n, s) => (s.date < D7 ? n : n + (s.results || []).reduce((m, r) => m + (r.outcome && r.outcome !== 'skip' && groupOf(r.name) === g ? r.sets || 0 : 0), 0)), 0);
    const slotsOf = (z): Slot[] => (z === 'Dos' && n7('Dos (tirage horizontal)') < n7('Dos (tirage vertical)') ? [SM_Z.Dos.s[1], SM_Z.Dos.s[0], SM_Z.Dos.s[2]] : zOf(z).s);
    const put = (slot: Slot, z: string, extra = false) => {
      const a = pick(slot, p, used, extra); if (!a) return null;
      const b = sw[norm(a)], c = b ? catalogOf(b) : null, n = c && !used.has(norm(b)) && safe(b) && fits(allow, c.name, c.equip) ? b : a;
      const pt = catalogOf(a)?.pattern; return { x: ready(n, p), from: a, hid: care && pick(slot, p, used, extra, true) !== a, z, pt, twin: extra && slot[0] !== 't' && pt !== slot[0] && L.some((o) => o.z === z && o.pt === pt), r: COMPOUND.includes(pt) ? 0 : pt === 'balance' ? 1 : pt === 'calf' ? 4 : pt === 'core' ? 5 : ['Avant-bras', 'Cou'].includes(groupOf(a) || '') ? 6 : zOf(z)?.big ? 2 : 3 };
    };
    // un tour par muscle, puis un deuxième : ce qui tient dans le temps (deux exercices au moins)
    let full = false; const at0: Record<string, number> = {}, spare: Record<string, Slot> = {};   // où en est chaque muscle dans ses créneaux : un créneau impossible passe au suivant
    for (let k = 0; k < per && !full; k++) for (const z of zones) {
      if (L.length >= most) { full = true; break; }
      const S1 = slotsOf(z); let l: any = null; // sans machine, l'isolation des cuisses retombe sur un deuxième squat : le créneau suivant (une fente) passe devant, le deuxième squat reste en réserve
      for (let i = at0[z] || 0; i < S1.length && !l; i++) { l = put(S1[i], z, k > 0); at0[z] = i + 1; if (l?.twin && !spare[z]) { spare[z] = S1[i]; l = null; } }
      if (!l && k && spare[z]) { l = put(spare[z], z, true); delete spare[z]; }
      if (!l) { if (!k) none.push(z); continue; }
      const lean = (X) => tplMinutes(X.map((o) => ({ ...o.x, sets: Math.min(2, o.x.sets) })));
      if (L.length >= 2 && (lean([...L, l]) > top || (L.length >= 3 && time([...L, l]) > top))) { if (k) { full = true; break; } continue; }
      L.push(l); used.add(norm(l.x.name)); used.add(norm(l.from));
      // 65 ans et plus : un exercice d'équilibre après les mouvements principaux, comme dans le programme
      if (K.senior && min >= 20 && L.length === 3 && !L.some((o) => o.r === 1)) { const e = put(['balance', 'Abdos'], 'Abdos'); if (e && catalogOf(e.from)?.pattern === 'balance' && lean([...L, e]) <= top) { L.push(e); used.add(norm(e.x.name)); } }
    }
    // trop long : une série de moins en partant de la fin (2 au moins) ; de la place : une de plus aux gros mouvements, comme buildProgram, sauf un jour allégé
    for (let g = 0; g < 40 && time() > top; g++) { const l = [...L].reverse().find((o) => o.x.sets > 2); if (!l) break; l.x.sets--; }
    const hi = K.kid || K.senior || p.level === 'new' ? 3 : 4;
    for (let g = 0; g < 40 && time() < min - 3 && !p.eased; g++) { const l = L.filter((o) => !o.r && o.x.sets < hi && time(L.map((q) => (q === o ? { ...q, x: { ...q.x, sets: q.x.sets + 1 } } : q))) <= top).sort((a, b) => a.x.sets - b.x.sets)[0]; if (!l) break; l.x.sets++; }
    L.sort((a, b) => a.r - b.r);   // les gros mouvements d'abord, puis les gros muscles, les bras, les mollets, les abdos
    const tpl: any = { id: `x-${uid()}`, name: freeName('Séance sur mesure'), exercises: L.map((l) => l.x) }, soft = sickOn()?.k === 'light';
    const day = L.length ? dayItems(tpl, { soft, at }) : { items: [] };
    return { tpl, items: day.items, from: L.map((l) => l.from), hid: L.filter((l) => l.hid).map((l) => l.x.name), mins: tplMinutes(day.items), zones, left: zones.filter((z) => !none.includes(z) && !L.some((l) => l.z === z)), none, day, at, soft };
  });
}
/** Jamais le nom d'une séance du programme : la rotation se suit aussi par le nom (core.ts › nextTemplate). */
function freeName(n: string) { let v = n; for (let i = 2; S.templates.some((t) => norm(t.name) === norm(v)); i++) v = `${n} (${i})`; return v; }
/** Repos : la carte de l'accueil ne propose pas de séance, ici non plus. */
export const smRest = () => (mamaAlert() || postRest() ? 'mama' : sickOn()?.k === 'heavy' ? 'sick' : '');

/* ---------- La feuille ---------- */
type Sm = { min: number; mode: string; zones: string[]; at: any; sw: Record<string, string>; open: string; kept: string; keptId?: string; last?: string; fine?: boolean };
const sm = (): Sm => UI.sm;
export const smNear = (m: number) => SM_MIN.reduce((a, b) => (Math.abs(b - m) < Math.abs(a - m) ? b : a));
export const smZones = (o: { mode: string; min: number; zones: string[]; at: any }) => (o.mode === 'auto' ? smAuto(o.min, o.at) : o.mode === 'full' ? [...ZK] : o.mode === 'own' ? [...ZK, ...Object.keys(SM_X)].filter((z) => o.zones.includes(z)) : ZK.filter((z) => SM_Z[z].part === o.mode));
export function openMade() {
  const o: Sm = { min: smNear(+profileOf().minutes || 45), mode: 'auto', zones: [], at: null, sw: {}, open: '', kept: '' }; UI.sm = o;
  if (!smRest() && !smAuto(o.min).length) o.open = 'g';   // tout récupère encore : le choix est sous les yeux
  paint(); showSheet();
}
const zTxt = (z: string) => tr(z), minus = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
const zList = (L: string[]) => L.map((z, i) => (i ? minus(zTxt(z)) : zTxt(z))).join(', ');
function gearTxt(p: any) {
  const place = placeOf(p), h: any = haveOf(p), L = [...(place === 'home' && h.db ? ['Haltères'] : []), ...(place === 'home' && h.bench ? ['Banc'] : []), ...(h.kb && place === 'home' ? ['Kettlebell'] : []), ...(h.pbar && place !== 'gym' ? ['Barre de traction'] : []), ...(h.bands ? ['Élastiques'] : [])].map((x) => tr(x));
  return place === 'gym' ? tr('Salle') : L.length ? L.map((x, i) => (i ? minus(x) : x)).join(', ') : tr('Sans matériel');
}
/** Pourquoi cette séance est allégée ou adaptée, en une phrase (les mêmes que dans la séance). */
function whyTxt(M: Made) {
  const d = M.day, z = careZones(), out: string[] = [];
  if (M.soft) out.push(tr('Version douce : une série de moins, charges gardées.'));
  else if (d.back) out.push(comebackTxt(d.back, !d.items.some((x) => x.back > x.w)));
  else if (d.deload) out.push(tr('Semaine légère : une série de moins, charges à 90 % (ou 2 reps de moins). Tes charges habituelles reviennent la semaine prochaine.'));
  else if (d.recov) out.push(tr('Retour après la maladie : une série de moins, charges à 90 % (ou 2 reps de moins). Ensuite, tu reprends comme avant.'));
  else if (d.reset) out.push(tr(lost() ? 'Première séance de reprise : charges à 70 % de celles d\'avant, une série de moins.' : 'Première séance depuis la naissance : charges à 70 % de celles d\'avant, une série de moins.'));
  else if (d.mama) out.push(tr(pregInfo() ? 'Dernier trimestre : une série de moins, charges gardées. Tu dois pouvoir parler.' : lost() ? 'Reprise en douceur : une série de moins.' : 'Reprise après l\'accouchement : une série de moins.'));
  else if (pregInfo()) out.push(tr('Grossesse : charges gardées, tu dois pouvoir parler.'));
  if (z.length) out.push(`${tr('On ménage {z}', { z: zonesTxt(z) })}.`);
  return out.join(' ');
}
/** L'exercice de la ligne i : séries, reps et charge tels qu'ils s'ouvriront. */
function lineTxt(x: any) {
  const w = x.w ?? (x.bw ? null : sugFor(x)), low = x.w == null && tooLight(x.name, w);
  const load = low ? tr('très léger') : loadTxt(w, !!x.bw), u = timed(x.name) ? '\u00a0s' : '';
  return `<b>${x.sets}\u00a0×\u00a0${x.reps}${u}</b>${load ? ` · ${low ? load : load.replace(' ', '\u00a0')}` : ''}${x.w == null && !x.bw ? ` · ${tr(load ? '1re fois' : 'charge à choisir')}` : ''}`;
}
/** Le calcul des charges d'une première fois suit la reprise ou la semaine légère de la séance ouverte : on le fait comme si elle l'était. */
function asOpen<V>(M: Made, fn: () => V): V { const was = S.active; if (was) return fn(); const { back, deload, recov, reset } = M.day; S.active = { back, deload, recov, reset, items: [], at: M.at } as any; try { return fn(); } finally { S.active = was; } }
export const smNow = () => { const o = sm(); return smBuild({ min: o.min, zones: smZones(o), at: o.at, sw: o.sw }); };
const sigOf = (M: Made) => M.tpl.exercises.map((x) => `${x.name}×${x.sets}`).join('|');
export function smHTML(M: Made) {
  const o = sm(), Z = M.zones, rec = recovery(), tired = Z.filter((z) => !smFresh(z, rec)), rest = smRest(), p = { ...profileOf(), ...(o.at || {}) }, n = M.items.length, why = whyTxt(M), full = Z.length === ZK.length || M.left.length > 0 || n >= mostOf(o.min);
  const fold = (k, i, t, v, sub, body) => `<button class="food-row sm-set" data-action="sm-fold" data-k="${k}" aria-expanded="${o.open === k}"><span class="learn-ic">${ic(i)}</span><span class="grow"><small>${tr(t)}</small><b>${v}</b>${sub ? `<small>${sub}</small>` : ''}</span>${ic('chevR', 'chev')}</button>${o.open === k ? `<div class="sm-panel">${body()}</div>` : ''}`;
  const gHTML = () => `<div class="seg mini portion-mode sm-seg" role="radiogroup" aria-label="${tr('Muscles du jour')}">${SM_MODES.map(([k, l]) => `<button class="${o.mode === k ? 'on' : ''}" role="radio" aria-checked="${o.mode === k}" data-action="sm-mode" data-v="${k}">${tr(l)}</button>`).join('')}</div>
    <div class="sm-zs">${[...ZK, ...Object.keys(SM_X).filter((z) => !SM_X[z].fine || more)].map((z) => `<button class="chip ${Z.includes(z) ? 'on' : ''}" aria-pressed="${Z.includes(z)}" data-action="sm-z" data-z="${esc(z)}" ${z === 'Cou' && neckNot && !Z.includes(z) ? 'disabled' : ''}>${esc(zTxt(z))}</button>`).join('')}</div>
    ${neckNot || Z.includes('Cou') ? `<p class="small muted fo-neck">${Z.includes('Cou') ? tr(NECK_WARN) : neckNot}</p>` : ''}
    ${Z.some((z) => SM_X[z]?.fine) ? '' : `<button class="plain mini sm-fine" data-action="sm-fine" aria-expanded="${more}">${tr(more ? 'Moins de choix' : 'Plus précis')}${ic('chevR', more ? 'chev open' : 'chev')}</button>`}`, neckNot = neckWhy(), more = !!o.fine || Z.some((z) => SM_X[z]?.fine);
  const gV = o.mode === 'full' ? tr('Tout le corps') : o.mode === 'up' ? tr('Haut du corps') : o.mode === 'low' ? tr('Bas du corps') : Z.length ? esc(zList(Z)) : tr('Aucun muscle choisi');
  const gS = o.mode === 'auto' && Z.length && S.sessions.length ? tr('Reposés, peu travaillés ces 7 jours') : '';
  if (rest) return `<div class="sm-none"><span class="learn-ic">${ic('heart')}</span><b>${tr('Repos aujourd\'hui')}</b><p class="small muted">${tr(rest === 'sick' ? 'Avec de la fièvre, c\'est repos. Ta séance t\'attendra.' : 'Pas de séance avant le feu vert de ton médecin ou de ta sage-femme.')}</p></div>`;
  return `<div class="seg mini portion-mode sm-min" role="radiogroup" aria-label="${tr('Combien de temps as-tu ?')}">${SM_MIN.map((m) => `<button class="${o.min === m ? 'on' : ''}" role="radio" aria-checked="${o.min === m}" data-action="sm-min" data-n="${m}">${m} min</button>`).join('')}</div>
    ${fold('g', 'target', 'Muscles', gV, gS, gHTML)}
    ${fold('e', placeOf(p) === 'gym' ? 'dumbbell' : 'home', 'Matériel', esc(gearTxt(p)), '', () => equipPickHTML(p, 'sm-place', 'sm-have', true).replace(/<p class="eq-note">[\s\S]*?<\/p>/, ''))}
    ${tired.length && n ? `<div class="rec-note sm-note">${ic('history')}<span>${tr('Encore en récupération : {x}. Vas-y plus doucement.', { x: esc(tired.map((z) => minus(zTxt(z))).join(', ')) })}</span></div>` : ''}
    ${n ? `<div class="sm-head"><b>${tr('Ta séance')}</b><span>${tr(pl(n) ? '{n} exercices' : '{n} exercice', { n })} · ${tr('environ {n} min', { n: M.mins })}</span></div>
    ${why ? `<p class="small muted sm-why">${why}</p>` : ''}
    <div class="sm-list">${asOpen(M, () => M.items.map((x, i) => `<div class="sm-ex ${o.last === norm(x.name) ? 'new' : ''}"><button class="sm-go" data-action="ex-sheet" data-name="${esc(x.name)}" aria-label="${esc(tr('Voir le mouvement : {x}', { x: tr(x.name) }))}">${demoSlot(x.name)}<span class="grow"><span class="sm-n">${esc(tr(x.name))}</span><small>${lineTxt(x)}</small></span></button>
      ${swapOf(M, i).length > 1 ? `<button class="icon sm-sw" data-action="sm-swap" data-i="${i}" aria-label="${esc(tr('Remplacer {x}', { x: tr(x.name) }))}">${ic('swap')}</button>` : ''}</div>`).join(''))}</div>
    ${M.none.length || (o.mode === 'own' && M.left.length) ? `<p class="small muted sm-out">${[M.none.length ? tr('{x} : rien d\'adapté aujourd\'hui avec ce matériel.', { x: esc(zList(M.none)) }) : '', o.mode === 'own' && M.left.length ? tr('Pas la place en {n} min : {x}.', { n: o.min, x: esc(zList(M.left)) }) : ''].filter(Boolean).join(' ')}</p>` : ''}
    ${M.mins < o.min - 8 && !why ? `<p class="small muted sm-out">${tr(full ? 'C\'est assez pour aujourd\'hui, même si tu as {n} min.' : 'C\'est assez pour ces muscles. Ajoutes-en un pour remplir {n} min.', { n: o.min })}</p>` : ''}`
    : `<div class="sm-none">${o.mode === 'auto' ? `<b>${tr('Tes muscles récupèrent encore')}</b><p class="small muted">${tr('Repos aujourd\'hui, ou un peu de mobilité. Tu peux aussi choisir toi-même un muscle.')}</p><button class="tinted with-ic" data-action="mob-list">${ic('waves')}${tr('Mobilité, étirements')}</button>`
      : `<p class="small muted">${M.none.length ? tr('{x} : rien d\'adapté aujourd\'hui avec ce matériel.', { x: esc(zList(M.none)) }) : tr('Choisis au moins un muscle.')}</p>`}</div>`}
    ${n ? `<button class="primary block big with-ic" data-action="sm-start">${ic('play')}${tr('Démarrer cette séance')}${plusTag('on-btn')}</button>
    ${o.kept === sigOf(M) ? `<button class="plain block with-ic" data-action="sm-see">${ic('check')}${tr('Gardée : la voir')}</button>` : `<button class="plain block with-ic" data-action="sm-keep">${ic('plus')}${tr('La garder dans mes séances')}${plusTag()}</button>`}` : ''}`;
}
/** Le tour des remplaçants d'une ligne : celui de l'app d'abord, puis les plus proches ; un appui passe au suivant. */
function swapOf(M: Made, i: number): string[] {
  const from = M.from[i]; if (!from || M.items.length !== M.from.length || M.items[i].orig) return [];
  return withGear(M.at, () => [from, ...smAlts(from, sm().min, M.at, new Set(M.items.filter((_, j) => j !== i).map((x) => norm(x.name))))]);
}
let made: Made | null = null;
function paint(say = false) {
  const M = made = smNow(), b = $('#sheet-body'), y = b.scrollTop;
  $('#sheet-title').textContent = tr('Séance sur mesure'); b.innerHTML = smHTML(M); b.scrollTop = y; fillDemos(); sm().last = undefined;
  if (say) srSay(`${tr(pl(M.items.length) ? '{n} exercices' : '{n} exercice', { n: M.items.length })}, ${tr('environ {n} min', { n: M.mins })}`);
}
const set = (o: Partial<Sm>) => { if (!sm()) return; Object.assign(sm(), o); buzz(6); paint(true); };
/** Le matériel du jour, ou rien s'il est celui du profil : la séance n'est « ailleurs » que si elle l'est. */
const gearAt = (at: any) => { const p = profileOf(), q = { ...p, ...at }; return placeOf(p) === placeOf(q) && equipSet(p) === equipSet(q) ? null : at; };
/** Un nom qui dit ce qu'elle fait : « Dos, biceps · 30 min ». */
export function smName(zones: string[], mode: string, min: number) {
  let n = Math.min(3, zones.length); while (n > 1 && zList(zones.slice(0, n)).length > 30) n--;   // un muscle de moins plutôt qu'un mot coupé
  return freeName(`${mode === 'full' ? tr('Tout le corps') : mode === 'up' ? tr('Haut du corps') : mode === 'low' ? tr('Bas du corps') : zList(zones.slice(0, n))} · ${min} min`);
}
/** Gardée : une séance à soi, hors rotation. Elle se lance depuis « Autre séance », avec ou sans Forme+. */
export function smKeep(M: Made, mode: string, min: number) {
  const got = M.zones.filter((z) => M.tpl.exercises.some((x) => shortGroup(groupOf(x.name) || '') === z || zOf(z).s.some((s) => gOf(s) === groupOf(x.name))));
  const t = addToRotation({ id: uid(), name: smName(got.length ? got : M.zones, mode, min), rotation: false, own: true, made: true, exercises: M.tpl.exercises.map((x) => ({ ...x, id: uid() })) });
  hidPut(t.id, M.hid); return t;
}
/** Les noms à taire chez les amis, sur ce téléphone seulement (S.care.hid) : par séance gardée, et par séance faite (« Refaire cette séance »), les 150 dernières. */
export function hidPut(id: string, L: string[]) {
  const c = careOf(), E = Object.entries(c.hid || {}).filter(([k]) => k !== id), done = new Set(S.sessions.slice(-400).map((s) => s.id));
  c.hid = Object.fromEntries([...E.filter(([k]) => tplById(k)), ...E.filter(([k]) => done.has(k)).slice(-149), [id, [...L]]]);
}
/** v0.10.313 · Relancée plus tard, une séance gardée ne dit pas non plus aux amis les exercices choisis pour une zone ménagée ou une grossesse.
    Leurs noms sont dans S.care.hid, qui ne quitte jamais ce téléphone ; la séance, qui suit le compte, porte seulement « made », comme toutes les séances gardées.
    Sur un autre appareil, ou gardée avant la 0.10.313 : on ne sait pas, donc seuls partent les exercices que le programme montre déjà, et la liste porte DOUBT :
    la ligne du fil ne dit alors que la durée (v0.10.314 : elle annonçait moins de séries que faites, jusqu'à « Séries 0 »). */
export const DOUBT = '?';
const AUTO = / · \d+ min(?: \(\d+\))?$/;
/** v0.10.314 · Gardée en 0.10.311 ou 0.10.312, sans marque : reconnue aux seuls noms que fabrique smName, en français et en anglais. « Bras · 20 min », écrit à la main, ou une séance reçue par lien n'en sont pas. */
const AUTO_N = [...ZK, 'Tout le corps', 'Haut du corps', 'Bas du corps', 'Quads', 'Chest', 'Back', 'Hamstrings', 'Shoulders', 'Glutes', 'Abs', 'Calves', 'Full body', 'Upper body', 'Lower body'];
const autoName = (n: string) => AUTO.test(n) && n.replace(AUTO, '').split(', ').every((x) => AUTO_N.some((y) => norm(y) === norm(x)));
const isMade = (t: any) => !!t && (t.made === true || (t.own === true && !t.rotation && !t.cardio && autoName(t.name || '')));
/** On ne sait pas lesquels sont choisis pour la santé : tous ceux que le programme ne montre pas. */
function unsure(names: string[], but = ''): string[] {
  const R = new Set(S.templates.filter((x) => x.rotation && !x.cardio && x.id !== but && !isMade(x)).flatMap((x) => (x.exercises || []).filter((e) => !(S.care?.hid?.[x.id] || []).includes(e.name)).map((e) => norm(e.name))));
  const L = names.filter((n) => !R.has(norm(n))); return L.length ? [DOUBT, ...L] : [];
}
export function madeHid(t: any): string[] {
  if (Array.isArray(t?.hid)) return [...t.hid];   // une séance refaite : againHid
  const L = t && S.care?.hid?.[t.id]; if (L) return [...L];   // gardée ici : sur mesure, ou (v0.10.314) une séance libre faite avec une zone ménagée
  return isMade(t) ? unsure((t.exercises || []).map((x) => x.name), t.id) : [];
}
/** « to » a pu être choisi à la place de « from » pour une zone ménagée ou une grossesse : même muscle, et moins demandé quelque part. « Hack squat » pour « Presse à cuisses » n'en est pas : c'est une machine prise. */
const careLike = (from: string, to: string) => { const no = (n: string, sa: number) => !!mamaFlag(n, dk(), { sa } as any, null)?.swap, one = (n: string) => catalogOf(n)?.pattern === 'lunge' || ONE_LEG.test(n);
  return groupOf(from) === groupOf(to) && (Object.keys(ZONES).some((z) => zoneLoad(from, z) > zoneLoad(to, z)) || [13, 40].some((w) => no(from, w) && !no(to, w)) || (one(from) && !one(to))); };
/** « Refaire cette séance » : ce qui était tu ce jour-là le reste, même guéri. Une séance dont on ne sait rien (autre appareil, faite avant la 0.10.314) : comme au-dessus,
    et v0.10.314 : celle du programme aussi, sauf les exercices de cette séance ou du programme. Une séance libre ou reprise d'un ami n'a rien pour comparer. */
export function againHid(s: any): string[] {
  const L = S.care?.hid?.[s.id], t = tplById(s.tplId), id = String(s.tplId || ''), x = id.startsWith('x-'); if (L) return [...L];
  if (isMade(t) || (x && /^Séance sur mesure/.test(s.name || ''))) return madeHid({ ...t, id: t?.id, hid: undefined, made: true, exercises: s.results });
  if (!id || x) return [];
  // le programme d'alors : la séance, et les autres fois où elle a été faite. Séance effacée depuis : une zone ménagée tout du long ne se verrait pas, donc seulement le nom et la durée
  const R = (s.results || []).filter((r) => r.outcome !== 'skip'), did = new Set((s.results || []).map((r) => norm(r.name))), same = S.sessions.filter((y) => y.tplId === s.tplId && y.id !== s.id);
  const own = new Set((t?.exercises || []).map((e) => norm(e.name))), gone = [...new Set([...(t?.exercises || []), ...same.flatMap((y) => y.results || [])].map((e) => e.name))].filter((n) => !did.has(norm(n)));
  return unsure(R.filter((r) => !own.has(norm(r.name)) && (!t || gone.some((g) => careLike(g, r.name)))).map((r) => r.name));
}
/** v0.10.314 · En séance, le remplaçant choisi pour la santé est changé à la main : le nouveau se tait aussi. Revenir à l'exercice prévu (home), lui, n'a rien à cacher.
    Guéri, changer un exercice qui se taisait est un choix comme un autre. Rend true si le nouveau se tait. */
export function hidSwap(a: any, from: string, to: string, home = '') {
  const now = [...(a.mamaSw || []), ...(a.care || [])].map((x) => x?.to), L = [...now, ...(now.length || careZones().length || mamaQuiet() ? a.hid || [] : [])].filter(Boolean).map((n) => norm(n));
  if (!L.includes(norm(from)) || norm(to) === norm(home)) return false;
  a.hid = [...new Set([...(a.hid || []), to])]; return true;
}
/** Le nom qui part chez les amis : « Quadriceps, dos · 30 min » dirait le muscle dont l'exercice est caché. */
export const madePub = (s: any, hide: string[], t: any = tplById(s.tplId)) => (hide.length && AUTO.test(s.name || '') && (!t || isMade(t) || (!!t.own && !t.rotation)) ? 'Séance sur mesure' : s.name);
export function smStart(M: Made) {
  closeSheet(); UI.sm = null; startSession(null, { tpl: M.tpl, at: M.at, soft: M.soft });
  if (M.hid.length && S.active?.tplId === M.tpl.id) { (S.active as any).hid = M.hid; save(); }   // choisis à cause d'une zone ménagée ou d'une grossesse : ils ne partent pas chez les amis, comme un exercice remplacé dans une séance du programme
}

export const ACTIONS_MADE: Record<string, (el: any) => any> = {
  'sm-open': () => openMade(),
  'sm-min': (el) => set({ min: +el.dataset.n }),
  'sm-fold': (el) => { const o = sm(); if (!o) return; o.open = o.open === el.dataset.k ? '' : el.dataset.k; buzz(6); paint(); },
  'sm-mode': (el) => set({ mode: el.dataset.v }),
  'sm-fine': () => { const o = sm(); if (!o) return; o.fine = !o.fine; buzz(6); paint(); },
  'sm-z': (el) => { const o = sm(); if (!o) return; const z = el.dataset.z, L = smZones(o);
    if (z === 'Cou' && !L.includes(z)) { const no = neckWhy(); if (no) { toast(no); return; } if (!neckAsked()) { const back = () => { UI.sm = o; paint(); showSheet(); }; neckAsk(() => { UI.sm = o; ACTIONS_MADE['sm-z']({ dataset: { z } }); showSheet(); }, back); return; } }
    set({ mode: 'own', zones: L.includes(z) ? L.filter((x) => x !== z) : [...L, z] }); },
  'sm-place': (el) => set({ at: gearAt(placeOf(profileOf()) === el.dataset.v ? {} : placeDefaults(el.dataset.v)) }),
  'sm-have': (el) => { const o = sm(); if (o) set({ at: gearAt(haveToggle({ ...profileOf(), ...(o.at || {}) }, el.dataset.k)) }); },
  'sm-swap': (el) => {
    const o = sm(), M = made, i = +el.dataset.i; if (!o || !M?.items[i]) return;
    const L = swapOf(M, i), nx = L[(L.findIndex((n) => norm(n) === norm(M.items[i].name)) + 1) % L.length]; if (!nx) return;
    const k = norm(L[0]); if (norm(nx) === k) delete o.sw[k]; else o.sw[k] = nx;
    o.last = norm(nx); buzz(8); paint(); srSay(tr(nx));
  },
  'sm-start': () => {
    const M = made; if (!M?.items.length || smRest()) { if (!mamaStop() && sm()) paint(); return; }
    if (S.active) { if (!busySess()) closeSheet(); return; }   // une séance en cours n'est jamais remplacée
    if (mamaStop()) return;   // avant l'offre : on ne la montre pas pour une séance qui ne peut pas partir
    plusAsk('session', () => smStart(M));
  },
  'sm-see': () => { buzz(6); openOther(sm()?.keptId || ''); },
  'sm-keep': () => {
    const M = made, o = sm(); if (!M?.items.length || !o) return; const { mode, min } = o;
    plusAsk('session', () => {
      const t = smKeep(M, mode, min); save(); buzz(12); if (sm()) { sm().kept = sigOf(M); sm().keptId = t.id; if (!$('#sheet').hidden && $('#sheet-body').querySelector('.sm-list')) paint(); }
      toast(tr('« {x} » est gardée', { x: t.name }), () => { const seen = !$('#sheet').hidden && !!$('#sheet-body').querySelector(`[data-tpl="${t.id}"]`); if (tplById(t.id)) { S.templates = S.templates.filter((x) => x.id !== t.id); save(); } if (seen) openOther(); if (sm()) { sm().kept = ''; if (!$('#sheet').hidden && $('#sheet-body').querySelector('.sm-list')) paint(); } });
    });
  },
};
