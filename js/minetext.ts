import { CATALOG, catalogOf, newExercise, SEARCH, U, fold, num, round2 } from './core.ts';
import { DICT_EN } from './i18n.ts';
import { matchEx } from './importcsv.ts';

/* Stedy · minetext.ts (v0.10.389) : un programme collé en texte (Notes, message d'un coach) → des séances.
   Une ligne avec des séries est un exercice ; une ligne sans chiffre est le nom d'une séance. Rien n'est inventé : ce qui n'est pas reconnu reste à choisir. */

const words = (s: string) => fold(s).replace(/\([^)]*\)/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim().split(' ').filter((w) => w.length > 1 && !['de', 'du', 'la', 'le', 'les', 'des', 'au', 'aux', 'a', 'avec', 'the', 'with', 'on', 'en', 'et', 'and'].includes(w));
const stem = (w: string) => (w.length > 3 ? w.replace(/s$/, '') : w);
/** Un seul mot, mais un sens évident en salle. Les autres (« Développé », « Rowing », « Press ») désignent plusieurs exercices : à choisir. */
const ONE: Record<string, string> = { squat: 'Squat barre', presse: 'Presse à cuisses', bench: 'Développé couché barre', deadlift: 'Soulevé de terre' };
function find(name: string): { best: string | null, vague: boolean } {
  const exact = matchEx(name); if (exact) return { best: exact, vague: false };
  const own = (o: Record<string, string>, k: string) => (Object.prototype.hasOwnProperty.call(o, k) ? o[k]! : null), k = fold(name).trim(), W = words(own(SEARCH, k) || name).map(stem); if (!W.length) return { best: null, vague: false };
  const one = W.length === 1 ? own(ONE, W[0]!) : null; if (one) return { best: one, vague: false };
  if (W.length === 1 && HEAD.test(W[0]!)) return { best: null, vague: true };   // « Abdos », « Biceps » : un muscle, pas un exercice
  let best: string | null = null, score = Infinity; const hits = new Set<string>();
  for (const c of Object.values<any>(CATALOG).flat()) for (const n of [c[0], DICT_EN[c[0]]]) {
    if (!n) continue; const N = words(n).map(stem); if (!W.every((w) => N.some((x) => x === w || (w.length > 2 && x.startsWith(w))))) continue;
    hits.add(c[0]); const s = N.length - W.length + (c[5] === 'b' ? 0 : c[5] === 'm' ? 0.2 : c[5] === 'd' ? 0.3 : 0.6); if (s < score) { score = s; best = c[0]; }
  }
  if (W.length === 1 && hits.size > 1 && score >= 1) return { best: null, vague: true };
  return { best: score <= 2.7 ? best : null, vague: false };
}
/** Le nom de l'app le plus proche : exact, sinon celui qui contient tous les mots écrits (« Développé couché » → à la barre). null : pas trouvé, ou plusieurs sens. */
export const readEx = (name: string): string | null => find(name).best;
const SETS = /(?<![\d.,])(\d{1,2})\s*(?:[x×*]|fois|times|s[ée]ries?\s*(?:de|x|×)?|sets?\s*(?:of|x|×)?)\s*(\d{1,3})(?!\d)(?:\s*(?:-|–|—|à|to|\/)\s*(\d{1,3})(?!\d))?(?:\s*(?:reps?|r[ée]p[ée]titions?|sec(?:ondes?|onds?)?|s)(?![a-zà-ÿ]))?/i;
/** Écrit dans l'autre sens : « 8 reps x 4 séries ». */
const BACK = /(?<![\d.,])(\d{1,3})\s*(?:reps?|r[ée]p[ée]titions?)\s*(?:[x×*,-]|pour|for)?\s*(\d{1,2})\s*(?:s[ée]ries?|sets?)(?![a-zà-ÿ])/i;
/** « 3 x max » : les séries sont dites, pas les répétitions. */
const TOMAX = /(?<![\d.,])(\d{1,2})\s*(?:[x×*]|s[ée]ries?|sets?)\s*(?:max(?:imum)?|amrap|[ée]chec|failure)(?![a-zà-ÿ])/i;
/** « 12-10-8-6 » : une série par nombre. */
const PYR = /(?<![\d.,/-])\d{1,2}(?:\s*[-–/,]\s*\d{1,2}){2,}(?![\d/-])/;
const KG = '(kg|kgs|kilos?|lbs?|livres?)(?![a-zà-ÿ])';
const LOAD = new RegExp(`(?:@|(?<![a-zà-ÿ])(?:à|at|x)|[×*])?\\s*(?<![\\d.,])(\\d{1,3}(?:[.,]\\d{1,2})?)\\s*${KG}`, 'i');
/** « 2x20 kg » à côté des séries : deux haltères de 20. */
const PAIR = new RegExp(`(?<!\\d)2\\s*[x×*]\\s*(\\d{1,3}(?:[.,]\\d{1,2})?)\\s*${KG}`, 'i');
/** Une ligne sans séries qui commence ainsi nomme une séance, pas un exercice. */
const HEAD = /^(push|pull|legs?|haut|bas|full|upper|lower|jour|day|seance|workout|semaine|week|lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche|monday|tuesday|wednesday|thursday|friday|saturday|sunday|jambes?|dos|back|pecs?|pectoraux|chest|bras|arms?|epaules?|shoulders?|biceps|triceps|abdos?|abs|core|fessiers?|glutes?|cardio|[a-g]|[jd]\d)\b/;
/** Une consigne seule sur sa ligne : ni un exercice, ni une séance. */
const NOTE = /^(repos|rest|recup\w*|tempo|rpe|rir|pause|echauffement|warm)\b/;
export type TextEx = { name: string, sets: number, min: number | null, max: number | null, w: number | null, known: boolean, chk: boolean };
/** Les chiffres d'une ligne. Au moindre doute (deux « NxN », des minutes, une fourchette trop large) : aucun chiffre, et `chk`. */
function readNums(line: string) {
  let l = line.replace(/\b(?:rpe|rir)\s*@?\s*\d+(?:[.,]\d)?(?:\s*-\s*\d+)?/gi, ' ').replace(/(?<![\dx×*])(?<![x×*]\s)\d\s*(?:rir|rpe)\b/gi, ' ').replace(/\b(?:drop ?sets?|super ?sets?|d[ée]gressives?)\b/gi, ' ').replace(/(?:par|chaque|each|per)\s+(?:bras|jambe|arm|leg)(?![a-zà-ÿ])/gi, ' ').replace(/\btempo\s*:?\s*[\dx-]+/gi, ' ').replace(/\b(?:repos|rest|r[ée]cup)\s*:?\s*\d+\s*(?:secondes?|sec|s|min|mn|'|")?\s*\d*/gi, ' ')
    .replace(/\([^()]{0,80}?(?:[ée]chauff|warm)[^()]{0,80}\)/gi, ' ');
  const out = l.replace(/\([^()]{0,160}\)/g, ' '); if (SETS.test(out)) l = l.replace(/\([^()]{0,160}\)/g, (p) => (SETS.test(p) ? ' ' : p));   // « 3 x 8 (2x10 à vide) »
  const thousand = /(?:^|[^\dx×*\s]\s*)\d\s\d{3}\s*(?:kg|kilo|lb|livre)/i.test(l) || /\d{4,}\s*(?:kg|kilo|lb|livre)/i.test(l);
  let load: RegExpExecArray | null = thousand ? null : PAIR.exec(l); if (load && !SETS.test(l.replace(load[0], ' | '))) load = null; const pair = !!load;
  load ||= thousand ? null : LOAD.exec(l); // « -20 kg » : une aide, pas un lest ; « +2,5 kg/semaine » : une progression ; « 20 kg par côté » : pas la charge entière
  const at = load ? l.slice(0, load.index + load[0].search(/\d/)) : '', less = /(?:^|[\s(|])[-–−]$/.test(at) || /(?:^|[^a-zà-ÿ])(?:aide|aid[ée]e?s?|assistance)(?![a-zà-ÿ])/i.test(line), more = /\+\s?$/.test(at), after = load ? l.slice(load.index + load[0].length) : '', odd = (!!load && (/\d[-–/]$/.test(at) || /(?:^|[^a-zà-ÿ\d])(?:1 ?rm|pr|max|record)(?![a-zà-ÿ])/i.test(line))) || /^\s*(?:\/|par|per|each|chaque|every|de chaque)\s*(?:sem|week|s[ée]ance|workout|session|c[ôo]t[ée]|side)/i.test(after);
  if (load) l = `${l.slice(0, load.index)} | ${odd ? after.replace(/^\s*\/?\s*[a-zà-ÿ]+(?:\s+(?:chaque\s+)?(?:c[ôo]t[ée]s?|side|sem[a-z]*|week|s[ée]ance))?/i, ' ') : after}`;
  let sets = 0, a: number | null = null, b: number | null = null, chk = thousand || odd || /\|\s*[x×*]/.test(l) || (!!load && LOAD.test(l));
  const back = BACK.exec(l), s = back ? null : SETS.exec(l), most = back || s ? null : TOMAX.exec(l), pyr = back || s || most ? null : PYR.exec(l), m = back || s || most || pyr;
  if (back) { a = b = +back[1]!; sets = +back[2]!; } else if (s) { sets = +s[1]!; a = +s[2]!; b = s[3] ? +s[3] : a; } else if (most) { sets = +most[1]!; chk = true; }
  else if (pyr) { const L = pyr[0].split(/\s*[-–/,]\s*/).map(Number); sets = L.length; a = Math.min(...L); b = Math.max(...L); }
  if (m && (sets < 1 || sets > 10)) chk = true;   // « 60x8 » : une charge, pas soixante séries
  if (m) {
    const rest = l.slice(m.index + m[0].length); l = `${l.slice(0, m.index)} ${rest.replace(/^(?:\s*[x×*:/,–—-]\s*\d+)+/, ' ').replace(/^\s*(?:min|mn|['’]|k?m)(?![a-zà-ÿ])/i, ' ')}`;
    if (SETS.test(l) || /^\s*(?::\s*\d|min|mn|['’]|k?m(?![a-zà-ÿ])|,\s*\d|[x×*/]|[-–—]\s*\d)/i.test(rest) && !/^\s*[-–—/,]\s*\d+\s*(?:s|sec|min|mn|'|")(?![a-zà-ÿ])/i.test(rest)) chk = true;
    if (!pyr && a && b && Math.max(a, b) > 2 * Math.min(a, b)) chk = true;
  } else if (load) chk = true;
  if (thousand) l = l.replace(/\d[\d\s.,]*(?:kg|kgs|kilos?|lbs?|livres?)/i, ' | ');
  if (m) l = l.replace(/\(?(?<![\d.,])\d{1,3}\s*(?:s|sec|secondes?|min|mn|%|'|")(?![a-zà-ÿ])\)?/gi, ' ');
  const v = load ? num(load[1]!) : null, lb = !!load && /^l/i.test(load[2]!), clean = !chk || !!most;
  return { l, m: !!m, chk, less, pair, more, secs: !!s && /\d\s*s(?:ec\w*)?$/i.test(s[0]), sets: clean && sets ? Math.max(1, Math.min(12, sets)) : 0, min: !chk && a && b ? Math.max(1, Math.min(300, a, b)) : null, max: !chk && a && b ? Math.min(300, Math.max(1, a, b)) : null,
    w: v == null || odd || (chk && !!m) ? null : Math.min(900, round2(lb === (U() === 'lb') ? v : lb ? v / 2.20462 : v * 2.20462)) };
}
/** Le texte lu : au plus 7 séances de 14 exercices, comme à la main. */
export function readProgram(text: string): { name: string, ex: TextEx[] }[] {
  const out: { name: string, ex: TextEx[] }[] = [], lines: string[] = [], open = (name = '') => { out.push({ name, ex: [] }); return out[out.length - 1]!; };
  for (const raw of String(text || '').slice(0, 12000).split(/\r?\n/)) {
    // « Lundi : Squat 3x8, Dips 3x10 » : un exercice par morceau, et le jour en titre
    const P = raw.length < 400 ? raw.split(/[,;+]\s+(?=[a-zà-ÿ])/i) : [raw], day = P.length > 1 ? /^([^:]{2,40}):\s*(?=\S)/.exec(P[0]!) : null;
    if (P.length > 1 && P.every((x) => SETS.test(x))) { if (day && !SETS.test(day[1]!)) { lines.push(`${day[1]!.trim()} :`); P[0] = P[0]!.slice(day[0].length); } lines.push(...P); } else lines.push(raw);
  }
  let prev: TextEx | null = null, last: TextEx | null = null;   // le nom sur une ligne, ses chiffres sur la suivante
  for (const raw of lines) {
    if (!raw.trim()) continue; const fresh: TextEx | null = last; last = null;
    const line = raw.replace(/^[\s\-–—•*·>#✓☐]+/, '').replace(/^\d{1,2}[.)]\s+/, '').replace(/^[a-h]\d?\s?[.)]\s*(?=\S)|^[a-h]\d\s+(?=[a-zà-ÿ])/i, '').replace(/\*\*/g, '').trim(); if (!line || NOTE.test(fold(line))) continue;
    const r = readNums(line), parts = r.l.split(/\s[-–—|]\s|[,;:|]|\s@|\brepos\b|\brest\b/i).map((x) => x.replace(/[()[\]]/g, ' ').replace(/\s+/g, ' ').replace(/\s[x×*+@-]$/i, '').trim()).filter((x) => /[a-zà-ÿ]{2}/i.test(x)), bare = (r.m && parts.find((x) => find(x).best)) || parts[0] || '';
    if (!bare) { if (fresh && (r.m || r.w != null)) Object.assign(fresh, { sets: r.sets, min: r.min, max: r.max, w: r.less ? null : r.w, chk: r.chk || r.less }); else if (prev && r.m) prev.chk = true; continue; }
    const short = r.m ? bare : bare.replace(/\s*\d.*$/, '') || bare, found = find(short), named = HEAD.test(fold(line)), colon = /:\s*$/.test(line);
    const head = !r.m && (found.best ? named && words(short).every((w) => HEAD.test(w)) : named || colon), hit = head ? { best: null, vague: false } : found, title = line.replace(/\s*:$/, '');
    if (!r.m && !hit.best && !hit.vague && (head || !/\d/.test(line))) { if (title.length <= 40 && !/[.!?]$/.test(title)) open(title); continue; }
    if (!r.m && !hit.best && (line.length > 60 || /[.!?]$/.test(line))) continue;   // une phrase, pas un exercice
    const t = out[out.length - 1] || open(), nm = hit.best || bare.slice(0, 60), chk = r.chk || (!r.m && /\d/.test(line)), twin = t.ex.find((x) => fold(x.name) === fold(nm));
    if (twin) { twin.chk = true; continue; }
    if (t.ex.length >= 14) continue;
    const E = hit.best ? newExercise(nm) : null, timed = /\((?:secondes|pas)/.test(nm), far = !timed && (r.secs || (r.max || 0) > 30);
    const wrong = r.w != null && ((r.more && !!E && !E.bw) || (r.less && !/assist/i.test(nm)) || (r.pair && !!hit.best && catalogOf(nm)?.equip !== 'd'));
    const x: TextEx = { name: nm, known: !!hit.best, sets: r.sets, min: r.min, max: r.max, w: wrong ? null : r.w, chk: chk || wrong || far || (!E && (r.w != null || /\d/.test(nm))) }; t.ex.push(x); prev = x; if (!r.m && !/\d/.test(line)) last = x;
  }
  return out.filter((t) => t.ex.length).slice(0, 7);
}
