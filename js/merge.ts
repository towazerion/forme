/* Stedy · merge.ts : réunir les données de ce téléphone et celles du compte, sans rien perdre ni ressusciter.

   Fusion « à trois » : on compare ce téléphone (local) et le compte (remote) à leur dernier état commun (base,
   celui de la dernière synchronisation réussie). Pour chaque donnée :
   · changée d'un seul côté → on prend ce changement (ajout, modification ou suppression) ;
   · changée des deux côtés → on descend dans le détail (une séance, un repas, un réglage à la fois) ;
   · vraiment la même donnée modifiée des deux côtés → `prefer` décide (ce téléphone d'habitude ; le compte la
     toute première fois, quand il n'y a pas de base).
   Les listes d'éléments (séances, repas, pesées, règles…) sont réunies élément par élément grâce à leur clé
   (id, ou la date pour les pesées et les mesures) : une séance faite sur chaque appareil, et les deux restent.
   Une suppression n'a pas besoin de trace : l'élément était dans la base, il manque d'un côté, il part.
   Module pur (aucun accès au téléphone ni au réseau) : testé dans tests/run.js.
   Module ES : il importe ce qu'il utilise des autres fichiers de js/ (point d'entrée : js/app.ts). */

type Side = 'local' | 'remote';

/** Listes dont la clé n'est pas un id : une pesée ou une mesure par jour, des règles par date de début. */
const PATH_KEYS: Record<string, string> = { weights: 'date', measures: 'date', 'cycle.periods': 's' };
/** Listes à garder dans l'ordre des dates après la fusion (deux appareils ont pu ajouter chacun les leurs). */
const SORT_BY: Record<string, string> = { sessions: 'date', weights: 'date', measures: 'date', off: 'd', 'cycle.periods': 's' };

/** Sans base, ces listes ne se réunissent pas élément par élément (deux programmes différents ne font pas un programme). */
const WHOLE_WITHOUT_BASE = ['templates'];

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

/** Égalité profonde (l'ordre des clés d'un objet ne compte pas). */
export function same(a, b): boolean {
  if (a === b) return true;
  if (Array.isArray(a)) return Array.isArray(b) && a.length === b.length && a.every((x, i) => same(x, b[i]));
  if (isObj(a)) {
    if (!isObj(b)) return false;
    const ka = Object.keys(a).filter((k) => a[k] !== undefined), kb = Object.keys(b).filter((k) => b[k] !== undefined);
    return ka.length === kb.length && ka.every((k) => same(a[k], b[k]));
  }
  return false;
}

/* v0.10.119 · Éléments sans id (vieilles sauvegardes, imports anciens) : une seule séance sans id faisait traiter toute la
   liste d'un bloc (les ajouts de l'autre appareil étaient perdus). Avant la fusion, chaque élément sans id reçoit un id
   tiré de son contenu : le même élément a donc le même id dans la base, sur ce téléphone et sur le compte. Les règles de
   la fusion ne changent pas. Un doublon exact (même id, même contenu : séance envoyée deux fois) n'est gardé qu'une fois. */
const stable = (v) => (Array.isArray(v) ? `[${v.map(stable).join(',')}]` : isObj(v) ? `{${Object.keys(v).filter((k) => v[k] !== undefined).sort().map((k) => `${JSON.stringify(k)}:${stable(v[k])}`).join(',')}}` : JSON.stringify(v) ?? 'null');
function hashId(txt: string) { let h = 0x811c9dc5; for (let i = 0; i < txt.length; i++) { h ^= txt.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return 'h' + h.toString(36) + txt.length.toString(36); }
function idList(l) {
  if (!Array.isArray(l) || l.every((x) => !isObj(x) || typeof x.id === 'string' || typeof x.id === 'number')) return dedupe(l);
  const used = new Set<any>(l.map((x) => x?.id).filter((v) => v != null)), out = [];
  for (const x of l) {
    if (!isObj(x) || x.id != null) { out.push(x); continue; }
    let id = hashId(stable(x)), n = 1;
    while (used.has(id)) id = `${hashId(stable(x))}-${++n}`;
    used.add(id); out.push({ ...x, id });
  }
  return dedupe(out);
}
function dedupe(l) {
  if (!Array.isArray(l)) return l;
  const seen = new Map<any, any>(), out = [];
  for (const x of l) { const k = isObj(x) ? x.id : undefined; if (k != null && seen.has(k) && same(seen.get(k), x)) continue; if (k != null && !seen.has(k)) seen.set(k, x); out.push(x); }
  return out.length === l.length ? l : out;
}
/** Empreinte d'un contenu : la même quel que soit l'ordre des clés (la base de données les range à sa façon). */
export const contentSig = (v) => hashId(stable(v));
/* v0.10.407 · Écart entre deux versions, sans perte : unpack(base, pack(base, x)) redonne x. Un envoi en attente de réponse se garde ainsi en quelques Ko au lieu
   d'une troisième copie entière. Valeurs JSON seulement. « = » : pareil ; { v } : remplacé ; { o, x } : objet, champs changés et retirés ; { a } : liste, un numéro = l'élément de la base. */
export function pack(b: any, v: any): any {
  if (same(b, v)) return '=';
  if (isObj(b) && isObj(v)) { const o = {}; for (const k of Object.keys(v)) if (v[k] !== undefined && !(Object.hasOwn(b, k) && same(b[k], v[k]))) o[k] = Object.hasOwn(b, k) ? pack(b[k], v[k]) : { v: v[k] }; return { o, x: Object.keys(b).filter((k) => b[k] !== undefined && v[k] === undefined) }; }
  if (Array.isArray(b) && Array.isArray(v)) { const at = new Map(b.map((x, i) => [stable(x), i])); return { a: v.map((x) => at.get(stable(x)) ?? [x]) }; }
  return { v };
}
export function unpack(b: any, d: any): any {
  if (d === '=') return b;
  if ('v' in d) return d.v;
  if (d.a) return d.a.map((x) => (Array.isArray(x) ? x[0] : b[x]));
  const out = { ...b }; for (const k of d.x) delete out[k]; for (const [k, y] of Object.entries(d.o)) out[k] = unpack(b[k], y); return out;
}
/** Copie où séances, repas et exercices du programme ont tous un id (voir plus haut). Rend d tel quel s'il n'y a rien à faire. */
export function withIds(d) {
  if (!isObj(d)) return d;
  const o = { ...d };
  if (Array.isArray(d.sessions)) o.sessions = idList(d.sessions);
  if (isObj(d.meals)) { const m = {}; for (const [k, v] of Object.entries(d.meals)) m[k] = idList(v); o.meals = m; }
  if (Array.isArray(d.templates)) o.templates = d.templates.map((t) => (isObj(t) && Array.isArray(t.exercises) ? { ...t, exercises: idList(t.exercises) } : t));
  return same(o, d) ? d : o;
}

/** Clé qui identifie les éléments d'une liste, ou null : la liste se traite alors d'un bloc (ex. la courbe d'objectif). */
export function listKey(path: string, ...lists: any[][]): string | null {
  const all = lists.filter(Array.isArray).flat();
  if (!all.length) return null;
  const cands = PATH_KEYS[path] ? [PATH_KEYS[path]] : ['id', 'pid'];
  for (const k of cands) {
    if (!all.every((x) => isObj(x) && (typeof x[k] === 'string' || typeof x[k] === 'number'))) continue;
    // une clé en double dans une même liste : on ne sait pas apparier, on garde la liste d'un bloc
    if (lists.every((l) => !Array.isArray(l) || new Set(l.map((x) => x[k])).size === l.length)) return k;
  }
  return null;
}

/** Stedy+ de deux appareils (voir merge3). */
export function plusOf(base: any, l: any, r: any) {
  const m = base !== undefined && same(base, l) ? r : base !== undefined && same(base, r) ? l : (r.at || 0) > (l.at || 0) ? r : l, t = [l.trial, r.trial].filter(Boolean).sort()[0];
  return t && m.trial !== t ? { ...m, trial: t } : m;
}
/** v0.10.320 · Pleins écrans de Stedy+ déjà montrés : ce que l'un des deux appareils a montré l'a été. Rien ne s'enlève. La fin de l'essai garde le jour le plus RÉCENT : l'invitation suivante attend un mois après le dernier écran vu, sur n'importe lequel des deux. */
export function popOf(l: any, r: any) {
  const one = (k: string, i: number) => { const d = [l?.[k], r?.[k]].filter(Boolean).sort().at(i); return d ? { [k]: d } : {}; }, up = [...new Set([...(l?.up || []), ...(r?.up || [])])].sort();
  return l || r ? { ...one('hi', 0), ...one('end', -1), ...(up.length ? { up } : {}), ...one('me', -1) } : undefined;
}
/** Fusion de trois versions d'une même donnée. base peut manquer (première synchronisation). */
export function merge3(base, local, remote, prefer: Side = 'local', path = '') {
  if (same(local, remote)) return local;
  // le programme, sans passé commun (première synchronisation) : on n'en mélange pas deux, on en garde un
  if (base === undefined && WHOLE_WITHOUT_BASE.includes(path)) return prefer === 'local' ? local : remote;
  // v0.10.311 : Stedy+ se prend en entier, le dernier changement des deux appareils (actif d'un côté, arrêté de l'autre)
  // sauf si un seul des deux a changé : c'est lui, même quand l'horloge de l'autre avance (un arrêt était défait à la synchro suivante)
  // v0.10.315 : l'essai offert a commencé le jour le plus ancien des deux (un deuxième téléphone, ou une ancienne version qui l'a oublié, n'en redonne pas un)
  if (path === 'settings.plus' && isObj(local) && isObj(remote)) return plusOf(base, local, remote);
  if (path === 'settings.plusPop') return popOf(local, remote);
  // v0.10.321 : le premier résultat offert de « Ta vraie dépense », ouvert sur deux téléphones : le jour le plus ancien (« seen » passe après une date)
  if ((path === 'settings.spendGift' || path === 'settings.spendFrom') && typeof local === 'string' && typeof remote === 'string') return local < remote ? local : remote;
  // v0.10.318 : la hausse offerte de la semaine, prise sur un téléphone, ne se redonne pas sur l'autre : le jour le plus récent
  if (path === 'settings.plusGift' && typeof local === 'string' && typeof remote === 'string') return local > remote ? local : remote;
  if (base !== undefined && same(base, local)) return remote;
  // v0.10.237 : un produit scanné se prend en entier (les valeurs vont ensemble : 80 kcal pour 40 g, pas pour 30), le plus récent des deux
  // v0.10.238 : les crans d'une machine aussi (un écart de 5 et un départ de 2 pris de deux piles n'existent nulle part)
  if (path.startsWith('steps.') && isObj(local) && isObj(remote) && !same(base, remote)) return prefer === 'local' ? local : remote;
  // v0.10.278 : l'ancien programme et son nombre de séances vont ensemble
  if (path === 'settings.prevProg' && isObj(local) && isObj(remote) && !same(base, remote)) return prefer === 'local' ? local : remote;
  // v0.10.318 : les priorités aussi (un but d'un appareil et les muscles de l'autre n'iraient pas ensemble)
  if (path === 'settings.profile.focus' && isObj(local) && isObj(remote) && !same(base, remote)) return prefer === 'local' ? local : remote;
  // v0.10.311 : le menu de la semaine se prend en entier, le dernier changement (deux menus mélangés ne tombent plus juste) ; ce qui est déjà parti aux courses se garde des deux côtés
  if (path === 'menu' && isObj(local) && isObj(remote) && !same(base, remote)) {
    const [a, b]: any[] = ((remote as any).at || 0) > ((local as any).at || 0) ? [remote, local] : [local, remote]; if (!isObj(b.sh)) return a;
    // un repas parti aux courses sur l'autre appareil compte aussi, sauf s'il en est sorti depuis sur celui-ci
    const old = isObj(base) && isObj((base as any).sh) ? (base as any).sh : {}, sh: any = { ...(a.sh || {}) };
    for (const d of Object.keys(b.sh)) for (const c of Object.keys(b.sh[d] || {})) if (!sh[d]?.[c] && !(a.sh && same(old[d]?.[c], b.sh[d][c]))) sh[d] = { ...(sh[d] || {}), [c]: b.sh[d][c] };
    return Object.keys(sh).length ? { ...a, sh } : a;
  }
  // v0.10.318 : une note « sans l'app » modifiée des deux côtés : la dernière, en entier (avant et après vont ensemble)
  if ((path === 'off' || /^scans\.\d+$/.test(path)) && isObj(local) && isObj(remote) && !same(base, remote)) return (remote.at || 0) > (local.at || 0) ? remote : local;
  if (base !== undefined && same(base, remote)) return local;
  if (path === 'settings.remind' && isObj(local) && isObj(remote)) return mergeRemind(isObj(base) ? base : undefined, local, remote, prefer, path);
  if (isObj(local) && isObj(remote)) return mergeObj(isObj(base) ? base : undefined, local, remote, prefer, path);
  if (Array.isArray(local) && Array.isArray(remote)) {
    const k = listKey(path, Array.isArray(base) ? base : [], local, remote);
    if (k) return mergeList(Array.isArray(base) ? base : undefined, local, remote, k, prefer, path);
  }
  // la même valeur changée des deux côtés : un seul gagnant
  return prefer === 'local' ? local : remote;
}

/** Une entrée présente d'un côté seulement : ajout (on garde), ou suppression (on retire, sauf si l'autre côté l'a modifiée). */
function oneSide(inBase: boolean, b, v) {
  if (!inBase) return { keep: true, v };            // ajoutée de ce côté
  if (same(b, v)) return { keep: false };            // supprimée de l'autre côté, pas touchée ici : elle part
  return { keep: true, v };                          // supprimée là-bas mais modifiée ici : on ne perd pas la modification
}

function mergeObj(base, local, remote, prefer: Side, path: string) {
  const out = {};
  const keys = new Set([...Object.keys(local), ...Object.keys(remote)]);
  for (const k of keys) {
    const p = path ? `${path}.${k}` : k;
    const inL = local[k] !== undefined, inR = remote[k] !== undefined, inB = !!base && base[k] !== undefined;
    if (inL && inR) { out[k] = merge3(inB ? base[k] : undefined, local[k], remote[k], prefer, p); continue; }
    const r = oneSide(inB, inB ? base[k] : undefined, inL ? local[k] : remote[k]);
    if (r.keep) out[k] = r.v;
  }
  // v0.9.70 · la progression d'un exercice (charge, reps, échecs, fourchette) se prend d'un seul côté :
  // champ par champ, on pourrait garder la charge d'un appareil et les reps de l'autre, une prescription jamais donnée
  if (PROG_PATH.test(path)) {
    const moved = (o) => PROG.some((f) => !same(base?.[f], o[f]));
    // v0.10.233 : exercice remplacé d'un côté pendant que l'autre progressait sur l'ancien : la charge suit le nom gardé (leg extension proposée à 220 kg, la charge de la presse)
    const mL = moved(local), mR = moved(remote), src = (local as any).name !== (remote as any).name ? (same((out as any).name, (local as any).name) ? local : remote) : mL && mR ? (prefer === 'local' ? local : remote) : mR ? remote : local;
    for (const f of PROG) { if (src[f] === undefined) delete out[f]; else out[f] = src[f]; }
  }
  return out;
}
/** v0.10.282 · Jours et rappels : les champs qui vont ensemble se prennent d'un seul côté, celui qu'une personne a vraiment réglé. Champ par champ, les jours d'office
    (ou vides) d'un téléphone prenaient la marque « choisi » de l'autre : mardi et samedi devenaient lundi, mercredi, vendredi, ou rien. */
const REMIND: [string[], (o) => boolean][] = [[['days', 'picked'], (o) => !!o.picked], [['time', 'timeSet'], (o) => !!(o.timeSet || o.sent)], [['sent', 'sentDays', 'sentKey'], (o) => !!o.sent]];
function mergeRemind(base, local, remote, prefer: Side, path: string) {
  const out: any = mergeObj(base, local, remote, prefer, path);
  for (const [G, real] of REMIND) {
    const mine = (o) => G.some((f) => !same(base?.[f], o[f])), [a, b] = prefer === 'local' ? [local, remote] : [remote, local], src = mine(a) && mine(b) ? (real(b) && !real(a) ? b : a) : mine(b) ? b : a;
    for (const f of G) if (src[f] === undefined) delete out[f]; else out[f] = src[f];
  }
  return out;
}
const PROG = ['w', 'reps', 'min', 'max', 'fails', 'limit', 'pre'];   // pre (v0.10.228) : la charge d'avant une coupure voyage avec la charge allégée
const PROG_PATH = /^(templates\.exercises|library\.[^.]+)$/;

function mergeList(base, local: any[], remote: any[], key: string, prefer: Side, path: string) {
  const id = (x) => String(x[key]);
  const B = new Map<string, any>((base || []).map((x) => [id(x), x]));
  const L = new Map<string, any>(local.map((x) => [id(x), x]));
  const R = new Map<string, any>(remote.map((x) => [id(x), x]));
  const pick = (k: string) => {
    const inL = L.has(k), inR = R.has(k), inB = B.has(k);
    if (inL && inR) return { keep: true, v: merge3(inB ? B.get(k) : undefined, L.get(k), R.get(k), prefer, path) };
    return oneSide(inB, B.get(k), inL ? L.get(k) : R.get(k));
  };
  // ordre : celui de ce téléphone ; un élément venu du compte se place juste après celui qui le précède là-bas
  const order: string[] = local.map(id);
  let prev: string | null = null;
  for (const x of remote) {
    const k = id(x);
    if (!L.has(k)) {
      const at = prev === null ? -1 : order.indexOf(prev);
      order.splice(at + 1, 0, k);
    }
    prev = k;
  }
  const out = [];
  for (const k of order) { const r = pick(k); if (r.keep) out.push(r.v); }
  const by = SORT_BY[path];
  if (by) out.sort((a, b) => String(a[by] ?? '').localeCompare(String(b[by] ?? '')));   // tri stable : même jour, même ordre
  return out;
}
