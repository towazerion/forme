import { natif, PUBLIC_URL } from './natif.ts';
import { madeHid, madePub } from './made.ts';
import { calm, trainedOn, fairAsk } from './duo.ts';
import { inSess } from './pace.ts';
import { restT, softAct } from './cardio.ts';
import { LOC, getLang, own, pl, tr } from './i18n.ts';
import { WHO_MIN } from './consts.ts';
import { dayPlan } from './day.ts';
import { obj3 } from './objets.ts';
import { avatar, weeksOf } from './amis.ts';
import { openCard } from './cardsLazy.ts';
import { cloudCache, cloudOn, cloudPushChallenge, cloudPut, cloudQueue, cloudState, cloudUser } from './cloud.ts';
import { onlineClubInvite } from './clubs.ts';
import { $, addDays, barOf, barW, timed, daysBetween, dk, esc, exName, fmtDate, fromKey, fromKg, kg, newExercise, nextTemplate, norm, round1, S, save, toKg, U, UI, uid, alignLoads, weekStart, perWeekAt, dayN, ld, pct } from './core.ts';
import { gotJoin, keepLink, keptLink, noteGuest, openPair } from './guest.ts';
import { mamaAlert, mamaRestHero } from './mama.ts';
import { isFriendCode, nameOf, onlineInvite, teamTotal, friendsOnly, idleDays } from './friends.ts';
import { friendLv, levelForFriends, lvEmblem, lvLabel } from './level.ts';
import { edOpen, goTo } from './main.ts';
import { openTrain } from './train.ts';
import { qrSvg } from './qr.ts';
import { countedActDays, weekLog } from './rank.ts';
import { render } from './render.ts';
import { bestE1rm, celebrate, e1rm, roundTo, snapLoad } from './session.ts';
import { shareMonth, shareProfile, shareYear } from './share.ts';
import { earnedBadges, monthStart, periodStats, sessionRecords, sessionVolume, weekStreak } from './stats.ts';
import { buzz, closeSheet, ic, openChoices, openStepper, showSheet, toast } from './ui.ts';

/* Stedy · social.ts : défis entre amis par lien, comparaison avec un ami, liens et QR codes.
   Aucun serveur, aucun compte. Un défi ou un résumé tient dans un lien (ou un QR code) que l'on envoie soi-même,
   par le moyen de son choix. Le lien ne contient jamais les données brutes (séances, poids, repas, mensurations,
   photos) : seulement le défi et un score, ou un résumé chiffré du profil.
   Module ES : il importe ce qu'il utilise des autres fichiers de js/ (point d'entrée : js/app.ts). */

/* ---------- Liens ----------
   Le contenu voyage après le « # » de l'adresse : cette partie n'est jamais envoyée au serveur qui héberge l'app. */
export const b64uEnc = (str) => btoa(String.fromCharCode(...new TextEncoder().encode(str))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export const b64uDec = (s) => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)));
export const appUrl = () => { if (natif) return PUBLIC_URL; try { return location.href.split('#')[0].split('?')[0]; } catch (e) { return ''; } };
export const packLink = (kind, arr) => `${appUrl()}#${kind}=${b64uEnc(JSON.stringify(arr))}`;
/* v0.10.102 · Lien compressé pour le QR code : un programme de 3 séances donnait un lien de ~930 caractères, trop long
   pour un QR code (~850 au plus). « #z= » porte le même lien (« t=… », « d=… »…) compressé (deflate, natif dans le
   navigateur) : ~390 caractères. Servi seulement au QR code quand le lien normal n'y tient pas ; le lien envoyé ou copié
   reste le lien normal. À l'arrivée, expandLink le remet en clair avant toute lecture ; la taille décompressée est bornée. */
const zOk = () => typeof CompressionStream === 'function' && typeof DecompressionStream === 'function';
const bytesToB64u = (b) => { let s = ''; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
export async function zipLink(url) {
  const m = /#([dpt])=([A-Za-z0-9_-]+)$/.exec(String(url || ''));
  if (!m || !zOk()) return null;
  try {
    const cs = new CompressionStream('deflate-raw'), w = cs.writable.getWriter();
    w.write(new TextEncoder().encode(m[1] + b64uDec(m[2]))); w.close();   // la lettre du lien puis son JSON en clair (le base64 se compresse mal)
    const out = new Uint8Array(await new Response(cs.readable).arrayBuffer());
    return `${appUrl()}#z=${bytesToB64u(out)}`;
  } catch (e) { return null; }
}
export const Z_MAX = 16000;   // octets décompressés au plus (le plus long lien lisible fait ~12 000 caractères en base64, ~9 000 en clair)
export async function expandLink(text) {
  const m = /(?:^|[#?&\s])z=([A-Za-z0-9_-]{8,4000})/.exec(String(text || '').trim());
  if (!m) return text;
  if (!zOk()) return '';   // v0.10.104 : navigateur trop ancien pour décompresser → « Lien non reconnu » plutôt que rien
  try {
    const bin = Uint8Array.from(atob(m[1].replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
    const ds = new DecompressionStream('deflate-raw'), w = ds.writable.getWriter();
    w.write(bin).catch(() => {}); w.close().catch(() => {});
    const r = ds.readable.getReader(), parts = []; let n = 0;
    for (;;) {
      const { done, value } = await r.read();
      if (done) break;
      n += value.length;
      if (n > Z_MAX) { r.cancel().catch(() => {}); return ''; }   // bombe de décompression : on n'en veut pas
      parts.push(value);
    }
    const all = new Uint8Array(n); let o = 0; for (const p of parts) { all.set(p, o); o += p.length; }
    const inner = new TextDecoder().decode(all), kind = inner[0];
    if (!'dpt'.includes(kind) || !inner[1]) return '';
    const back = `${kind}=${b64uEnc(JSON.stringify(JSON.parse(inner.slice(1))))}`;   // JSON relu puis réécrit : rien d'autre ne passe
    return /^[dpt]=[A-Za-z0-9_-]{8,12000}$/.test(back) ? `#${back}` : '';
  } catch (e) { return ''; }
}
/** Lit un lien ou un code reçu : { kind: 'd' (défi) | 'p' (profil), data } ou null. */
export function readLink(text) {
  const m = /(?:^|[#?&\s])([dpt])=([A-Za-z0-9_-]{8,12000})/.exec(String(text || '').trim());
  if (!m) return null;
  try { const data = JSON.parse(b64uDec(m[2])); return Array.isArray(data) && (data[0] === 1 || ((m[1] === 'p' || m[1] === 't') && data[0] === 2)) ? { kind: m[1], data } : null; } catch (e) { return null; }   // p, version 2 : résumé avec le niveau de force (v0.9.55)
}
/* Tout ce qui vient d'un lien est vérifié et borné avant d'entrer dans les données. */
/** v0.9.69 · chiffres d'une ligne de fil venue d'un autre compte : toujours des nombres, jamais du texte (protection contre l'injection de code). */
const nn = (v, max = 100000) => Math.max(0, Math.min(max, Math.round(+v || 0)));
export const feedNums = (d) => ({ min: nn(d?.min, 1440), sets: nn(d?.sets, 500), rec: nn(d?.rec, 100), km: Math.max(0, Math.min(1000, Math.round((+d?.km || 0) * 100) / 100)) });
export const cleanStr = (s, max) => String(s ?? '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, max).replace(/[\ud800-\udbff]$/, '');   // pas d'emoji coupé en deux (refusé par le serveur)
export const cleanNum = (v, min, max) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : null);
// v0.10.171 : une date impossible (31 février, venue d'un lien) est refusée au lieu de glisser au 3 mars
export const isDay = (k) => typeof k === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(k) && !Number.isNaN(fromKey(k).getTime()) && dk(fromKey(k)) === k;
export const isId = (s) => typeof s === 'string' && /^[a-z0-9]{4,20}$/.test(s);

/** Données sociales : identifiant anonyme de ce téléphone, défis, amis (leurs résumés). */
export function social() {
  if (!S.social || typeof S.social !== 'object') S.social = {} as typeof S.social;   // complété juste après
  const o = S.social;
  if (!isId(o.pid)) o.pid = uid();
  if (!Array.isArray(o.challenges)) o.challenges = [];
  if (!Array.isArray(o.friends)) o.friends = [];
  return o;
}
export const myName = () => S.settings.name || 'Un ami';
// v0.10.192 : pour l'affichage et les textes partagés (le repli suit la langue ; myName() reste pour ce qui est enregistré)
export const myShown = () => S.settings.name || tr('Un ami');

/* =========================================================
   Défis
   Quatre sortes : s = nombre de séances, v = tonnes soulevées, l = % de force gagnée sur un exercice,
   c = minutes de cardio (séances cardio et sports notés dans Nutrition, hors yoga et travaux).
   Chacun calcule son score chez lui, à partir de ses propres séances ; le classement se met à jour
   quand un ami renvoie son lien (qui contient le défi et son score du moment).
   ========================================================= */
export const CH_TYPES = { s: { ic: 'dumbbell', unit: 'séances' }, v: { ic: 'up', unit: 't' }, l: { ic: 'trophy', unit: '%' }, c: { ic: 'heart', unit: 'min' }, p: { ic: 'swords', unit: '%' } };

/** Point de départ d'un défi de force : meilleure force max estimée avant le défi (sinon la 1re séance du défi). */
export function challengeBase(c) {
  const before = bestE1rm(c.x, S.sessions.filter((s) => s.date < c.s));
  if (before) return before;
  for (const s of S.sessions) if (s.date >= c.s && s.date <= c.e) { const v = e1rm(s.results.find((r) => norm(r.name) === norm(c.x))); if (v) return v; }
  return null;
}
/** Mon score sur un défi. */
export function challengeValue(c) {
  const ss = S.sessions.filter((s) => s.date >= c.s && s.date <= c.e);
  const days = [...ss.map((s) => s.date), ...countedActDays(c.s, c.e)];   // une activité comptée vaut une séance (v0.9.28)
  if (c.t === 'p') return duelPct(days, perWeekAt(c.s));   // duel : la part de MON programme de la semaine faite (100 % au plus)
  if (c.t === 's') return new Set<any>(days).size;   // une séance par jour, comme pour le rang
  if (c.t === 'v') return round1(ss.reduce((t, s) => t + sessionVolume(s), 0) / 1000);
  if (c.t === 'c') {
    let m = ss.reduce((t, s) => t + (s.cardio ? (s.duration || 0) / 60 : 0), 0);
    for (const [d, list] of Object.entries<any>(S.activities || {})) if (d >= c.s && d <= c.e && Array.isArray(list)) for (const x of list) if (!softAct(x)) m += x.min || 0;
    return Math.round(m);
  }
  const base = challengeBase(c), now = bestE1rm(c.x, ss);
  return base && now ? Math.max(0, round1(((now - base) / base) * 100)) : 0;
}
export function challengeState(c, today = dk()) {
  const mine = challengeValue(c), v = c.team ? teamTotal(c, mine) : mine;   // défi d'équipe : on additionne (js/friends.ts)
  if (c.t === 'p') {   // duel : gagné à la fin de la semaine si je fais mieux que l'autre (en % de nos programmes)
    // v0.10.263 : sans réponse, pas de vainqueur (avant : médaille d'or et victoire publiée). Les deux à 100 % : match parfait, gagné à deux
    const P = Object.values<any>(c.peers || {}), other = Math.max(0, ...P.map((p) => +p.v || 0)), over = today > c.e, end = over && P.length > 0 && !c.gone, perfect = end && v >= 100 && other >= 100;
    return { v, other, pct: Math.min(1, v / 100), won: end && (v > other || perfect), tie: end && v === other && !perfect, perfect, alone: !P.length, soon: today < c.s, over, left: Math.max(0, daysBetween(today, c.e)) };
  }
  return { v, pct: Math.max(0, Math.min(1, v / c.g)), won: v >= c.g, soon: today < c.s, over: today > c.e, left: Math.max(0, daysBetween(today, c.e)) };
}
export const chVal = (c, v) => (c.t === 'p' ? pct(v) : c.t === 's' ? `${v}` : c.t === 'v' ? `${kg(v)} t` : c.t === 'c' ? `${v} min` : `+${pct(kg(v))}`);
export const chGoal = (c) => (c.t === 'p' ? tr('ton programme') : c.t === 's' ? tr(pl(c.g) ? '{n} séances' : '{n} séance', { n: c.g }) : c.t === 'v' ? `${kg(c.g)} t` : c.t === 'c' ? `${c.g} min` : `+${pct(kg(c.g))}`);
export const chPeriod = (c) => `${fmtDate(c.s, { day: 'numeric', month: 'short' })} → ${fmtDate(c.e, { day: 'numeric', month: 'short' })}`;
export function chWhen(c, st = challengeState(c)) {
  if (!st.over && duelGone(c)) return tr('terminé');
  if (st.soon) return tr('commence le {d}', { d: fmtDate(c.s, { day: 'numeric', month: 'long' }) });
  if (st.over) return c.t === 'p' && st.alone ? tr('sans réponse') : st.won ? tr('réussi') : tr('terminé');
  return st.left === 0 ? tr('dernier jour') : tr(pl(st.left) ? 'encore {n} jours' : 'encore {n} jour', { n: st.left });
}
/** Duel : séances (une par jour) de la semaine ÷ séances prévues par semaine, en %, 100 au plus. */
export function duelPct(days, goal = S.settings.perWeek) {   // v0.10.263 : l'objectif de la semaine du duel (changer de programme le lundi faisait perdre un duel gagné)
  const per = Math.max(1, goal || 3);
  return Math.min(100, Math.round((new Set<any>(days).size / per) * 100));
}
/** Mon duel de la semaine en cours (ou à venir), s'il y en a un. */
/** Mes duels à montrer, par date : un duel sans réponse s'efface derrière un duel vivant aux mêmes dates. */
export const liveDuels = (today = dk()) => social().challenges.filter((c) => c.t === 'p' && c.e >= today && !duelGone(c) && (!deadDuel(c, today) || !duelOn(c.s, c.e, today))).sort((a, b) => a.s.localeCompare(b.s));
export const activeDuel = (today = dk()) => liveDuels(today)[0] || null;
/** Un duel qui chevauche cette période (le jeudi, celui de la semaine prochaine se propose pendant celui-ci). */
export const duelOn = (s, e, today = dk()) => social().challenges.find((c) => c.t === 'p' && c.e >= today && c.s <= e && c.e >= s && !deadDuel(c, today) && !duelGone(c)) || null;
/** L'autre n'est plus dans mes amis (il m'a retiré, ou moi lui) : le duel restait « En cours ». Il passe dans les défis terminés et laisse la place à un autre ; sa médaille se juge
    comme avant. La liste d'amis doit avoir été lue après le début du duel (il est dedans) : sinon un téléphone en retard enterrerait un duel vivant. */
export const duelGone = (d) => { if (d?.t !== 'p' || !d.online || !cloudUser()) return false; const c = cloudCache(); if (!c?.members?.some((m) => m.challenge_id === d.id)) return false; const foe = duelFoe(d); return !!foe && !(c.friends || []).some((f) => f.id === foe && f.status === 'friend'); };
const duelFoe = (d) => (d.mine ? d.x : Object.keys(d.peers || {})[0] || (cloudCache()?.challenges || []).find((c) => c.id === d.id)?.owner) || '';   // v0.10.388 : bloqués, son score ne se lit plus ; le duel dit encore qui l'a proposé
/** Son nom du jour du duel : le compte ne donne plus celui de quelqu'un qui m'a retiré ou bloqué (« Quelqu'un n'est plus dans tes amis »). */
export const duelFoeName = (d) => { const n = (d.mine ? / contre (.+)$/.exec(d.n || '')?.[1] : d.by) || nameOf(duelFoe(d)); return ['Un ami', 'Quelqu\'un'].includes(n) ? tr(n) : n; };
/** v0.10.266 · proposé, jamais accepté, et la semaine est entamée : ne bloque plus un autre duel. */
export const deadDuel = (d, today = dk()) => !!d && !Object.keys(d.peers || {}).length && (d.no ? true : d.mine ? today >= addDays(String(d.at || '') > d.s ? d.at : d.s, 2) : !!d.online && !!cloudCache()?.members?.some((m) => m.challenge_id === d.id));   // accepté, puis annulé en face : le compte ne connaît plus que moi dans ce duel
export const deadTxt = (d, x) => tr(d.no ? '{x} ne peut pas faire ce duel cette fois. Tu peux en proposer un à quelqu\'un d\'autre.' : d.mine ? 'Sans réponse de {x}. Tu peux proposer un duel à quelqu\'un d\'autre.' : '{x} a annulé ce duel. Tu peux en proposer un autre.', { x: esc(x) });
export const activeChallenges = () => social().challenges.filter((c) => dk() <= c.e && !duelGone(c)).sort((a, b) => a.e.localeCompare(b.e));

/** Défi → contenu du lien : [1, id, type, objectif, début, fin, titre, exercice, qui envoie (id, prénom), son score]. */
export const challengeLink = (c) => packLink('d', [1, c.id, c.t, c.g, c.s, c.e, c.n, c.x || '', social().pid, myName(), c.t === 'v' ? 0 : challengeValue(c)]);   // v0.10.112 : défi de tonnage : mon tonnage (des charges) ne part pas
export function parseChallenge(d) {
  const [, id, t, g, s, e, n, x, pid, name, v] = d;
  const c = { id, t, g: cleanNum(g, 0.5, 100000), s, e, n: cleanStr(n, 60), x: exName(cleanStr(x, 60)) };
  // v0.10.171 : type hérité (« constructor ») et début dans plus d'un an refusés
  if (!isId(id) || !own(CH_TYPES, t) || t === 'p' || s > addDays(dk(), 400) || c.g == null || !isDay(s) || !isDay(e) || e < s || daysBetween(s, e) > 400 || !c.n || (t === 'l' && !c.x)) return null;
  const peer = isId(pid) ? { pid, n: cleanStr(name, 20) || 'Un ami', v: cleanNum(v, 0, 100000) ?? 0 } : null;
  return { c, peer };
}
/** Titre automatique d'un défi. */
export function challengeTitle(t, g, s, e, x?) {
  const d = daysBetween(s, e) + 1, month = s.slice(8) === '01' && addDays(e, 1).slice(8) === '01';
  const span = month ? `en ${fromKey(s).toLocaleDateString('fr-FR', { month: 'long' })}` : d % 7 === 0 && d <= 84 ? `en ${d / 7} semaines` : `en ${d} jours`;
  if (t === 's') return `${g} séances ${span}`;
  if (t === 'v') return `${kg(g)} tonnes ${span}`;
  if (t === 'c') return `${g} min de cardio ${span}`;
  if (t === 'p') return 'Duel de la semaine';
  return `+${kg(g)} % sur ${x}`;
}
/** « en 2 semaines », « en décembre », « en 10 jours », dans la langue de l'écran. */
export function chSpan(s, e) {
  const d = daysBetween(s, e) + 1, month = s.slice(8) === '01' && addDays(e, 1).slice(8) === '01';
  return month ? tr('en {m}', { m: fromKey(s).toLocaleDateString(LOC(), { month: 'long' }) }) : d % 7 === 0 && d <= 84 ? tr(pl(d / 7) ? 'en {n} semaines' : 'en {n} semaine', { n: d / 7 }) : tr(pl(d) ? 'en {n} jours' : 'en {n} jour', { n: d });
}
/** Le même titre, traduit pour l'affichage seulement : le titre enregistré (et envoyé aux amis) reste en français. */
export function chTitleTr(t, g, s, e, x?) {
  const span = chSpan(s, e);
  if (t === 's') return tr('{g} séances {span}', { g, span });
  if (t === 'v') return tr('{g} tonnes {span}', { g: kg(g), span });
  if (t === 'c') return tr('{g} min de cardio {span}', { g, span });
  if (t === 'p') return tr('Duel de la semaine');
  return tr('+{g} % sur {x}', { g: kg(g), x: tr(x) });
}
/** Nom d'un défi à l'écran : un titre automatique est retraduit, un autre nom reste tel quel. */
export function chName(c) {
  const n = String(c?.n || '');
  if (!c || !isDay(c.s) || !isDay(c.e) || !CH_TYPES[c.t]) return n;
  const m = /^Duel · (.+) contre (.+)$/.exec(n);
  if (c.t === 'p') return m ? tr('Duel · {a} contre {b}', { a: m[1], b: m[2] }) : n;
  const base = challengeTitle(c.t, c.g, c.s, c.e, c.x), shown = chTitleTr(c.t, c.g, c.s, c.e, c.x);
  if (n === base) return shown;
  if (n === `${base} en équipe`) return tr('{x} en équipe', { x: shown });
  if (n === `${base} à vous tous`) return tr('{x} à vous tous', { x: shown });
  return n;
}
/** Suffixe d'ordinal : 1er, 2e… / 1st, 2nd… */
export const ordSfx = (n) => (getLang() === 'en' ? (n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th') : n === 1 ? 'er' : 'e');
export function addChallenge(t, g, s, e, x = '', team = false, guild = '') {
  const title = challengeTitle(t, g, s, e, x);
  const c: any = { id: uid(), t, g, s, e, x, n: t === 'p' ? `Duel · ${cleanStr(myName(), 20)} contre ${cleanStr(nameOf(x, undefined, true), 20)}` : guild ? `${title} à vous tous` : team ? `${title} en équipe` : title, by: '', mine: true, peers: {}, at: dk() };
  if (team || guild) c.team = true;
  if (guild) c.guild = guild;   // défi du club (js/clubs.ts) : les membres y sont inscrits d'office
  // avec un compte : le défi part en ligne, mes amis le voient et peuvent le rejoindre (défi du club : seulement le club)
  // v0.9.89 : un défi de tonnage montrerait les charges de chacun : il reste sur ce téléphone, jamais en ligne
  if (cloudUser() && t !== 'v') { c.online = true; cloudPushChallenge(c); if (!guild && t !== 'p' && S.settings.share !== false) cloudQueue('post_event', { p_kind: 'challenge', p_data: { n: cleanStr(c.n, 60), id: c.id } }); }
  social().challenges.push(c);
  save();
  return c;
}

/** Un duel gagné parce que l'autre n'a pas pu s'entraîner ne se raconte pas comme une victoire. */
const duelWonTxt = (st) => (st.perfect ? tr('Vous avez tenu votre semaine, tous les deux.') : st.other ? tr('{v} % de ton programme, contre {o} %. Bien joué !', { v: st.v, o: st.other }) : st.v >= 100 ? tr('Ta semaine est bouclée.') : tr('Tu as tenu {v} % de ton programme.', { v: st.v }));
/** Marque (et fête) les défis réussis ; à appeler après une séance. */
export function checkChallenges() {
  let won = null;
  for (const c of social().challenges) {
    if (c.done || c.md || c.t === 'p' || dk() < c.s) continue;
    const st = challengeState(c);
    if (st.won) { c.done = dk(); won = c; }
  }
  // v0.10.263 : un duel se fête quand il est réglé (le lundi, le score de l'autre n'était parfois pas encore arrivé)
  settleChallenges();
  won ||= social().challenges.find((c) => c.fete && !c.feteAt && c.e >= addDays(dk(), -14)) || null;
  if (won) {
    delete won.fete; won.feteAt = dk(); save();
    celebrate({ color: '#2f6bff', confetti: ['#5b9bff', '#2f5bea', '#ffd60a', '#ffffff'], art: `<div class="cel-flame ch-won">${ic('flag')}</div>`,
      eyebrow: won.t === 'p' ? challengeState(won).perfect ? tr('Match parfait') : tr('Duel gagné') : tr('Défi réussi'), title: esc(chName(won)), sub: won.t === 'p' ? duelWonTxt(challengeState(won)) : won.team ? tr('Objectif atteint, à vous tous.') : won.online && S.settings.share !== false && friendsOnly().length ? tr('Objectif atteint. Tes amis le voient dans leur fil.') : Object.keys(won.peers || {}).length ? tr('Envoie ton score à tes amis depuis Amis › Défis.') : tr('Objectif atteint. Tu peux en lancer un autre.') });
  }
  return won;
}

/* ---------- Défis : affichage (v0.9.87 : rang, rythme, photos des participants) ---------- */
/** v0.10.263 : dans un défi à plusieurs, on se classe jusqu'à l'objectif, pas au-delà (une séance de trop ne fait pas gagner). */
const chRankVal = (c, v) => (c.team || c.t === 'p' ? v : Math.min(v, c.g));
/** Participants, du meilleur au moins bon, moi compris ; pos : la place, partagée en cas d'égalité. */
export function chBoard(c, mine = challengeValue(c)) {
  const pn = (n) => (['Un ami', 'Quelqu\'un'].includes(n) ? tr(n) : n || tr('Un ami'));   // nom de repli enregistré en français
  return [{ id: 'me', n: tr('Toi'), v: mine, me: true, at: '' }, ...Object.entries<any>(c.peers || {}).map(([id, p]) => ({ id, n: pn(p.n), v: +p.v || 0, me: false, at: p.at || '' }))]
    .map((x) => ({ ...x, s: chRankVal(c, x.v) })).sort((a, b) => b.s - a.s || (a.me ? -1 : b.me ? 1 : 0))
    .map((x, _, L) => ({ ...x, pos: 1 + L.filter((y) => y.s > x.s).length }));
}
const chAmount = (c, x) => (c.t === 's' ? tr(pl(Math.ceil(x)) ? '{n} séances' : '{n} séance', { n: Math.ceil(x) }) : c.t === 'v' ? `${kg(Math.ceil(x * 10) / 10)} t` : `${Math.ceil(x / 10) * 10} min`);
/** Rythme (lancé en cours de mois « à ton rythme », il n'est pas « en retard » tant que le reste tient dans mon programme) : où il faudrait en être aujourd'hui pour finir à temps, et ce qu'il faut par semaine (séances, tonnes, minutes). */
export function chPace(c, st = challengeState(c), today = dk(), now = new Date()) {
  const n = Object.keys(c.peers || {}).length;
  if (!['s', 'v', 'c'].includes(c.t) || st.soon || st.over || st.won || calm(today) || (c.team && !n)) return null;   // enceinte, malade, en pause : aucun rythme à tenir, même en équipe (« encore 4 séances en 5 jours ») ; seul dans l'équipe : on attend quelqu'un (v0.10.286)
  const total = daysBetween(c.s, c.e) + 1, done = Math.min(total, daysBetween(c.s, today) + 1), daysLeft = total - done + 1;
  const expect = (c.g * done) / total, rest = Math.max(0, c.g - st.v), slack = c.t === 's' ? 1 : c.g / total;
  const need = daysLeft <= 7 ? tr(pl(daysLeft) ? 'encore {a} en {n} jours' : 'encore {a} en {n} jour', { a: chAmount(c, rest), n: daysLeft }) : tr('{a} par semaine', { a: chAmount(c, (rest / daysLeft) * 7) });
  const wk = daysLeft <= 7 ? tr('{a} en {n} j', { a: chAmount(c, rest), n: daysLeft }) : tr('{a} / semaine', { a: chAmount(c, (rest / daysLeft) * 7) });
  let k = 'ok', txt = tr('Dans les temps · {x}', { x: need }), short = tr('Dans les temps · {x}', { x: wk });
  if (c.t === 's' && !c.team && rest > daysLeft) { k = 'out'; txt = tr(pl(daysLeft) ? 'Hors de portée : {a} pour {n} jours' : 'Hors de portée : {a} pour {n} jour', { a: chAmount(c, rest), n: daysLeft }); short = tr('Hors de portée'); }
  else if (st.v - expect >= slack) { k = 'ahead'; txt = tr(rest > 1 || c.t !== 's' ? 'En avance · {x} suffisent' : 'En avance · {x} suffit', { x: need }); short = tr('En avance'); }
  else if (expect - st.v >= slack && !(c.t === 's' && !c.team && rest <= Math.round(((S.settings.perWeek || 3) * daysLeft) / 7))) {
    // v0.10.286 : le dernier soir, ou s'il faudrait à chacun plus qu'il n'est raisonnable de demander, on se tait
    if ((daysLeft === 1 && now.getHours() >= 19) || (c.t === 's' && daysLeft <= 7 && !fairAsk(Math.ceil(rest / (c.team ? n + 1 : 1)), trainedOn(today), S.settings.perWeek || 3, today, daysLeft))) return null;
    k = 'behind'; txt = c.team ? tr('En retard · il faut à l\'équipe {x}', { x: need }) : tr('En retard · il faut {x}', { x: need }); short = tr('En retard · {x}', { x: wk }); }
  return { mark: Math.min(1, done / total), k, txt, short };
}
const sup = (n) => `${n}<sup>${ordSfx(n)}</sup>`;
/** Photos des participants (3 au plus) : moi d'abord. */
function chFaces(c) {
  const me = cloudUser()?.id || 'me', ids = Object.entries<any>(c.peers || {}).slice(0, 2);
  return ids.length ? `<span class="am-pod ch-faces">${avatar(me, myName(), true)}${ids.map(([id, p]) => avatar(id, p.n || '?', false)).join('')}</span>` : '';
}
export function challengeRow(c) {
  const st = challengeState(c), mine = c.team ? challengeValue(c) : st.v, peers = Object.keys(c.peers || {}).length, pace = chPace(c, st);
  const hush = calm() && !st.over && !st.won;   // v0.10.280 : ni place ni meneur pendant une pause, une grossesse, une reprise
  let line;
  if (c.t === 'p') line = `${tr('Toi')} ${pct(st.v)} · ${peers ? pct(st.other) : tr(c.no ? 'refusé' : 'en attente')} · ${chWhen(c, st)}`;
  else if (c.team) line = `${tr('Équipe')} ${chVal(c, st.v)} / ${chGoal(c)} · ${tr('toi')} ${chVal(c, mine)}${pace ? '' : ` · ${chWhen(c, st)}`}`;
  else if (peers && !hush) { const b = chBoard(c, mine); line = `${chVal(c, mine)} / ${chGoal(c)} · ${b.find((x) => x.me).pos === 1 ? tr('tu mènes') : tr('{x} mène', { x: esc(b[0].n) })}${pace ? '' : ` · ${chWhen(c, st)}`}`; }
  else line = `${chVal(c, st.v)} / ${chGoal(c)} · ${chWhen(c, st)}`;
  const rank = peers && !hush && !c.team && c.t !== 'p' ? chBoard(c, mine).find((x) => x.me).pos : 0;
  return `<button class="ch-row ${st.won ? 'won' : ''} ${st.over && !st.won ? 'lost' : ''}" data-action="ch-open" data-id="${c.id}">
    <span class="ch-ic">${ic(st.won ? 'check' : c.team ? 'users' : CH_TYPES[c.t]?.ic || 'flag')}</span>
    <span class="grow"><b class="ch-t">${esc(chName(c))}</b>
      <span class="small muted">${line}</span>
      <span class="bar ch-bar"><i style="width:${Math.round(st.pct * 100)}%"></i>${pace ? `<em style="left:${Math.round(pace.mark * 100)}%" aria-hidden="true"></em>` : ''}</span>
      ${pace ? `<span class="ch-pace ${pace.k}">${pace.short}</span>` : ''}</span>
    <span class="ch-side">${rank ? `<span class="ch-rank${rank === 1 ? ' top' : ''}">${sup(rank)}<small>${tr('sur {n}', { n: peers + 1 })}</small></span>` : chFaces(c)}</span>${ic('chevR', 'chev')}</button>`;
}
/** Un bouton peut-il pousser vers la séance ? Jamais malade, en pause ou enceinte, jamais un jour de repos, ni deux fois le même jour. */
export const mayTrain = () => !calm() && !S.active && !trainedOn(dk()) && !['rest', 'done'].includes(dayPlan()?.k || '');
/** L'objet d'un défi. */
const chObj = (t: string) => (t === 'c' ? 'course' : t === 'l' ? 'barre' : t === 'v' ? 'disques' : 'kettle');
/** v0.10.367 · Le défi en cours, en grand : chacun avance sur la même ligne. Malade, en pause ou enceinte : ni les autres, ni bouton. */
export function chHero(c, k: '' | 'join' | 'new' = '', by = '') {
  const st = challengeState(c), hush = calm() && !st.won, mine = c.team ? challengeValue(c) : st.v, pace = chPace(c, st), G = +c.g > 0 ? +c.g : 1;
  const at = (v) => Math.round(Math.max(0, Math.min(1, (+v || 0) / G)) * 1000) / 10, me = at(st.v);
  const b = c.team || hush || !Object.keys(c.peers || {}).length ? [] : chBoard(c, mine), my = b.find((x) => x.me);
  // chacun à sa vraie place : les proches se groupent et s'étalent à l'opposé de moi, pour que personne ne paraisse devant à tort
  const P = b.filter((x) => !x.me).map((x) => ({ ...x, p: at(x.v) })), groups: { p: number, back: boolean, L: typeof P }[] = [];
  for (const [L, back] of [[P.filter((x) => x.p < me).sort((x, y) => y.p - x.p), true], [P.filter((x) => x.p >= me).sort((x, y) => x.p - y.p), false]] as [typeof P, boolean][])
    for (const x of L) { const g = groups[groups.length - 1]; if (g && g.back === back && Math.abs(g.p - x.p) < 20) g.L.push(x); else groups.push({ p: x.p, back, L: [x] }); }
  const pile = (g) => `<span class="h ${g.p < 12 || (!g.back && g.p <= 80) ? 'fw' : 'bk'}" style="left:${Math.max(4, Math.min(96, g.p))}%">${g.L.slice(0, g.L.length > 3 ? 2 : 3).map((x) => avatar(x.id, x.n)).join('')}${g.L.length > 3 ? `<em>+${g.L.length - 2}</em>` : ''}</span>`;
  const p = dayPlan()?.k, go = mayTrain() && !st.won && !st.soon && pace?.k !== 'out';   // jour de repos, ou défi hors de portée : rien ne pousse à s'entraîner
  const btn = !go ? '' : c.t === 'c' ? `<button class="primary block big with-ic" data-action="out-open">${ic('steps')}${tr('Sortir bouger')}</button>` : p ? `<button class="primary block big with-ic" data-action="go-home">${ic('play')}${tr('Faire ma séance')}</button>` : '';
  const cap = (t: string) => t[0]!.toUpperCase() + t.slice(1), n = c.team ? `${tr('Équipe')}, ${chVal(c, st.v)}` : `${tr('Toi')}, ${chVal(c, st.v)}`, goal = chName(c).includes(String(c.t === 'v' || c.t === 'l' ? kg(c.g) : c.g)) ? '' : ` / ${chGoal(c)}`;   // le but est déjà dans le titre, sauf nom choisi à la main
  const place = !my ? '' : my.pos === 1 ? tr('tu mènes') : `${sup(my.pos)} ${tr('sur {n}', { n: b.length })} · ${tr('{x} mène', { x: esc(b[0]!.n) })}`;
  // v0.10.369 : comme la maquette. À rejoindre et à lancer ont la même grande carte, avec leur propre bouton
  const who = k === 'join' ? tr('par {x}', { x: esc(by) }) : k === 'new' ? '' : c.team ? tr('en équipe') : P.length ? tr('avec tes amis') : '', tag = k ? 'div' : 'button', d = c as Record<string, unknown>;
  const go2 = k === 'join' ? `<button class="primary block big" data-action="fr-join" data-id="${esc(c.id)}">${tr('Rejoindre')}</button>` : k === 'new' ? `<button class="primary block big with-ic" data-action="ch-pick" data-n="${esc(chName(c))}" ${['t', 'g', 's', 'e'].map((x) => `data-${x}="${esc(d[x])}"`).join(' ')}>${ic('flag')}${tr('Lancer')}</button>` : btn;
  return `<div class="card chx${st.won ? ' won' : ''}"><${tag} class="chx-b"${k ? '' : ` data-action="ch-open" data-id="${esc(c.id)}"`}>
      <span class="chx-h"><small>${cap([st.won && !k ? tr('réussi') : chWhen(c, st), who].filter(Boolean).join(' · '))}</small><b>${esc(chName(c))}</b></span>${obj3(chObj(c.t))}
      <span class="chx-r${P.length ? '' : ' solo'}" aria-hidden="true"><i style="width:${me}%"></i><u>${ic('flag')}</u>${groups.map(pile).join('')}<span class="me" style="left:${Math.max(5, Math.min(95, me))}%">${c.team ? ic('users') : avatar(cloudUser()?.id || 'me', myName(), true)}</span><small class="n" style="${goal ? `left:${me}%;transform:translateX(-${me}%)` : `left:${Math.max(8, Math.min(92, me))}%`}">${n}${goal}</small></span>
      <span class="sr-only">${n} / ${chGoal(c)}. ${place}${P.length ? `. ${P.map((x) => `${esc(x.n)} ${chVal(c, x.v)}`).join(', ')}` : ''}</span></${tag}>${go2}</div>`;
}
/** Ligne de l'accueil : un ami qui vient de me dépasser d'abord, sinon le défi en cours. */
export function challengeLine() {
  const over = calm() ? null : chOvertaken()[0];
  if (over) return `<button class="ch-line warn" data-action="ch-open" data-id="${over.c.id}">${ic('flag')}<span class="grow">${tr('<b>{x}</b> t\'a dépassé', { x: esc(over.n) })} · ${esc(chName(over.c))}</span>${ic('chevR', 'chev')}</button>`;
  const live = activeChallenges().filter((x) => dk() >= x.s && !(x.t === 'p' && calm())), pend = (x) => x.t === 'p' && x.mine && !Object.keys(x.peers || {}).length, c = live.find((x) => !pend(x)) || live[0];
  if (!c) return '';
  if (c.no) return '';   // refusé : dit dans Défis et dans la cloche, pas à l'accueil
  if (pend(c)) return `<button class="ch-line" data-action="ch-open" data-id="${esc(c.id)}">${ic('swords')}<span class="grow">${tr('Duel avec {x} : en attente', { x: esc(nameOf(c.x)) })}</span>${ic('chevR', 'chev')}</button>`;   // « 33 % · 0 % » accusait quelqu'un qui n'avait rien vu
  const st = challengeState(c);
  return `<button class="ch-line" data-action="friends-open" data-k="challenges">${ic(st.won ? 'check' : 'flag')}<span class="grow">${esc(chName(c))}</span><b>${c.t === 'p' ? `${pct(st.v)} · ${pct(st.other)}` : c.t === 's' ? `${st.v} / ${c.g}` : c.t === 'v' ? `${kg(st.v)} / ${kg(c.g)} t` : c.t === 'c' ? `${st.v} / ${c.g} min` : `+${kg(st.v)} / ${pct(kg(c.g))}`}</b></button>`;
}
/** Qui m'est passé devant depuis que j'ai regardé le défi (défis à plusieurs, pas en équipe). */
export function chOvertaken() {
  const out = [];
  let dirty = false;
  for (const c of activeChallenges()) {
    if (c.team || c.t === 'p' || !Object.keys(c.peers || {}).length || dk() < c.s) continue;
    const mine = challengeValue(c), ahead = chBoard(c, mine).filter((x) => !x.me && x.s > chRankVal(c, mine)).map((x) => x.id);
    if (!Array.isArray(c.ahead)) { c.ahead = ahead; dirty = true; continue; }   // premier passage : la référence
    for (const id of ahead) if (!c.ahead.includes(id)) out.push({ c, n: c.peers[id]?.n || tr('Un ami') });
  }
  if (dirty) save();
  return out;
}
/** Le défi a été regardé : ceux qui sont devant ne déclenchent plus l'alerte. */
function chSeen(c) {
  const mine = challengeValue(c);
  c.ahead = chBoard(c, mine).filter((x) => !x.me && x.s > chRankVal(c, mine)).map((x) => x.id);
  save();
}
export function openChallenge(id) {
  const c = social().challenges.find((x) => x.id === id); if (!c) return;
  const st = challengeState(c), mine = challengeValue(c), pace = chPace(c, st), board = chBoard(c, mine), cc = cloudCache();
  chSeen(c);
  const gone = (!st.over && duelGone(c)) || (c.t === 'p' && !!c.gone), note = gone ? tr('{x} n\'est plus dans tes amis : ce duel est terminé. Tu peux en proposer un autre.', { x: esc(duelFoeName(c)) }) : c.online ? (board.length > 1 ? `${tr('Les scores se mettent à jour tout seuls après chaque séance.')}${c.team ? ` ${tr('En équipe, on additionne : chaque séance compte pour tous.')}` : ''}` : c.t === 'p' ? deadDuel(c) ? deadTxt(c, c.mine ? nameOf(c.x) : c.by || tr('Ton ami')) : c.mine ? tr('{x} doit accepter. Chacun en % de son programme, sur la même semaine.', { x: esc(nameOf(c.x)) }) : tr('Les scores se mettent à jour tout seuls après chaque séance.') : tr('Tes amis le voient dans l\'onglet Défis et peuvent le rejoindre. Les scores se mettent à jour tout seuls.'))
    : board.length > 1 ? tr('Chacun calcule son score sur son téléphone. Pour mettre le classement à jour, renvoyez-vous le lien.') : tr('Envoie le lien à un ami : le défi s\'ajoute chez lui, avec ton score. Quand il te renvoie le sien, le classement se met à jour.');
  const top = Math.max(c.t === 'p' ? 100 : c.team ? mine : c.g, ...board.map((p) => p.v), 0.0001);
  const isFriend = (id) => !!cc?.friends.some((f) => f.id === id && f.status === 'friend');
  // bravo au premier : sur sa dernière séance du défi, s'il en a une dans le fil
  const lastOf = (id) => (cc?.feed || []).find((e) => e.user_id === id && ['session', 'cardio'].includes(e.kind) && dk(new Date(e.created_at)) >= c.s);
  const act = (p, i) => {
    if (p.me || !c.online || !isFriend(p.id)) return '';
    if (p.pos === 1 && !c.team) { const e = lastOf(p.id); if (e) { const my = cc.cheers.find((x) => x.event_id === e.id && x.from_user === cloudUser()?.id); return `<button class="am-bravo sm${my ? ' on' : ''}" data-action="fr-cheer" data-id="${e.id}" data-k="${my?.kind || 'bravo'}" aria-pressed="${!!my}">${ic('thumb')}${tr('Bravo')}</button>`; } return ''; }
    return c.team || p.s < board.find((x) => x.me).s ? `<button class="plain mini" data-action="fr-nudge" data-id="${esc(p.id)}">${tr('Faire signe')}</button>` : '';
  };
  const rows = board.map((p, i) => `<div class="ch-p ${p.me ? 'me' : ''}">${c.team ? '' : `<span class="lead-n">${p.pos}</span>`}${avatar(p.me ? cloudUser()?.id || 'me' : p.id, p.me ? myName() : p.n, p.me)}
      <span class="grow"><b>${esc(p.n)}</b><span class="bar"><i style="width:${Math.round((p.v / top) * 100)}%"></i></span></span>
      <span class="ch-p-v"><b>${c.team && st.v ? pct(Math.round((p.v / st.v) * 100)) : chVal(c, p.v)}</b>${c.team ? `<small>${chVal(c, p.v)}</small>` : ''}</span>${act(p, i)}</div>`).join('');
  $('#sheet-title').textContent = chName(c);
  $('#sheet-body').innerHTML = `<p class="small muted center" style="margin-top:2px">${chPeriod(c)} · ${chWhen(c, st)}${c.by ? ` · ${tr('lancé par {x}', { x: esc(c.by) })}` : ''}</p>
    <div class="ch-hero ${st.won ? 'won' : ''}">${c.team ? `<div class="small muted">${tr('Total de l\'équipe')}</div>` : ''}<div class="ch-num">${chVal(c, st.v)}<small> / ${chGoal(c)}</small></div>
      <span class="bar ch-bar"><i style="width:${Math.round(st.pct * 100)}%"></i>${pace ? `<em style="left:${Math.round(pace.mark * 100)}%" aria-hidden="true"></em>` : ''}</span>
      ${pace ? `<p class="ch-pace ${pace.k}">${pace.txt}</p>` : st.won ? `<p class="ch-pace ahead">${c.t === 'p' ? st.perfect ? tr('Match parfait : vous avez tenu votre semaine à deux.') : tr('Duel gagné') : tr('Objectif atteint')}</p>` : ''}
      ${c.t === 'l' ? `<p class="small muted" style="margin-top:8px">${challengeBase(c) ? tr('Départ : {w} {u} de force max estimée sur {x}.', { w: kg(challengeBase(c)), u: U(), x: esc(tr(c.x)) }) : tr('Fais une séance avec {x} pour fixer ton point de départ.', { x: esc(tr(c.x)) })}</p>` : ''}</div>
    ${c.t === 'p' && board.length < 2 ? '' : `<div class="section-label">${c.team ? tr('Qui a fait quoi') : tr('Classement')}</div>
    <div class="card ch-board">${rows}</div>`}
    <p class="small muted" style="margin:10px 2px 14px">${note}</p>
    ${gone || c.no || (st.over && !st.won) ? '' : `<button class="primary block with-ic" data-action="ch-share" data-id="${c.id}">${ic('share')}${st.won ? tr('Partager la victoire') : tr('Partager le défi')}</button>`}
    <button class="plain block danger-text" data-action="ch-del" data-id="${c.id}">${c.online && !c.mine ? tr('Quitter ce défi') : tr('Supprimer ce défi')}</button>`;
  showSheet();
}

/* ---------- Médailles (v0.9.87) : une par défi terminé, or si l'objectif est atteint ou le duel gagné ---------- */
export function medals() { const o: any = social(); if (!Array.isArray(o.medals)) o.medals = []; return o.medals; }
/** Donne les médailles dues (défi réussi, ou terminé avec au moins un point) ; une victoire part dans le fil. */
export function settleChallenges(today = dk()) {
  let n = 0;
  // v0.10.266 : pas tant que ce téléphone n'a pas relu mes séances (une tablette en retard gravait « terminé » par-dessus la médaille d'or). Sans synchro qui passe : deux semaines après la fin
  const late = !!cloudUser() && !(Date.now() - Date.parse(cloudState().syncAt || '') < 3600e3);
  const alone = [];   // v0.10.263 : duels restés sans réponse, retirés sans médaille ni message
  for (const c of social().challenges) {
    if (c.md || today < c.s || (late && today <= addDays(c.e, 14))) continue;
    // v0.9.89 : un défi en ligne à plusieurs ne se règle qu'une fois les scores de tous arrivés : le serveur en accepte
    // jusqu'au lendemain de la fin, donc à partir du surlendemain, avec des scores relus après ce lendemain
    if (c.online && (c.t === 'p' || Object.keys(c.peers || {}).length) && today <= c.e) { const st0 = challengeState(c, today); if (c.t === 'p' || !st0.won) continue; }
    if (c.online && (c.t === 'p' || Object.keys(c.peers || {}).length) && today > c.e) {
      const at = cloudState().cache?.at || 0;
      // v0.10.171 : déconnecté (cache vidé) : on n'attend plus le serveur, le défi se règle avec ce qu'on a
      if (today < addDays(c.e, 2) || (cloudUser() && at < new Date(addDays(c.e, 2) + 'T00:00').getTime())) continue;
    }
    const st = challengeState(c, today), mine = challengeValue(c);
    if (c.t === 'p' && st.over && (st as any).alone) { alone.push(c.id); continue; }
    if (c.t === 'p' && c.gone) { if (st.over) { c.md = 'rien'; n++; } continue; }   // v0.10.385 : l'ami est parti pendant le duel : terminé, sans médaille
    const k = st.won && (c.t !== 'p' || st.over) ? 'or' : st.over && mine > 0 ? 'fini' : '';
    if (!k) { if (c.online && today > addDays(c.e, 7)) { c.md = 'rien'; n++; } continue; }   // réglé sans médaille : il pourra être quitté (limite de 50 défis)
    const b = Object.keys(c.peers || {}).length && !c.team && c.t !== 'p' ? chBoard(c, mine) : null;
    c.md = k; c.mdAt = new Date().toISOString();
    // v0.10.140 : un défi gagné vu tard (onglet Défis ouvert des semaines après) est daté de sa fin, pas d'aujourd'hui, et ne part pas dans le fil
    const won = c.done || (st.over ? c.e : today); if (k === 'or' && !c.done) { c.done = won; if (won >= addDays(today, -10)) c.fete = 1; }   // réglé en ouvrant Défis : la fête attend la fin de la prochaine séance
    medals().push({ id: c.id, n: cleanStr(c.n, 60), t: c.team ? 'e' : c.t, ...(c.t === 'v' ? { v: 1 } : {}), k, d: k === 'or' ? won : c.e, ...(b ? { r: b.find((x) => x.me).pos, of: b.length } : {}) });
    n++;
    // dans le fil : seulement une victoire récente (pas les anciens défis rattrapés à la mise à jour)
    if (k === 'or' && cloudUser() && S.settings.share !== false && c.t !== 'v' && c.t !== 'p' && won >= addDays(today, -3)) cloudQueue('post_event', { p_kind: 'challenge', p_data: { n: cleanStr(c.n, 60), id: c.id, w: 1, t: c.team ? 'e' : c.t } });
  }
  // v0.10.265 · le serveur refuse un 51e défi, finis compris : on quitte ceux qui sont réglés depuis deux mois (cinq au plus par ouverture)
  if (cloudUser()) for (const c of social().challenges.filter((x) => x.online && x.md && x.e < addDays(today, -60)).slice(0, 5)) { c.online = false; n++; cloudQueue('leave_challenge', { p_id: c.id }, `leave:${c.id}`); }
  if (alone.length) { const o = social(); o.challenges = o.challenges.filter((c) => !alone.includes(c.id)); if (cloudUser()) for (const id of alone) cloudQueue('leave_challenge', { p_id: id }, `leave:${id}`); }
  if (n || alone.length) save();
  return n;
}
export const medalSvg = (k, t, size = 48) => `<span class="medal ${k === 'or' ? 'gold' : 'done'}" style="--s:${size}px">${ic(t === 'e' ? 'users' : CH_TYPES[t]?.ic || 'flag')}</span>`;
/** Pour la fiche vue par les amis : les 12 dernières, en court. */
export const medalsSummary = () => medals().filter((m) => m.t !== 'v' && !m.v).slice(-12).map((m) => ({ k: m.k === 'or' ? 'o' : 'f', t: m.t, n: cleanStr(m.n, 40), d: m.d }));
export function medalsHTML() {
  const list = medals().slice().reverse();
  if (!list.length) return '';
  const gold = list.filter((m) => m.k === 'or').length;
  return `<div class="section-label am-lbl"><span>${tr('Mes médailles')}</span><small class="muted">${tr('{g} en or · {n} en tout', { g: gold, n: list.length })}</small></div>
    <div class="medals">${list.slice(0, 12).map((m) => `<span class="medal-i">${medalSvg(m.k, m.t)}<small>${esc(m.n)}</small><i>${m.r ? tr('{r} sur {n}', { r: sup(m.r), n: m.of }) : m.k === 'or' ? tr('Réussi') : tr('Terminé')}</i></span>`).join('')}</div>`;
}

/* ---------- Défis : création en deux gestes (un modèle, puis l'objectif) ---------- */
export function monthSpan(today = dk()) {
  const d = fromKey(today), end = dk(new Date(d.getFullYear(), d.getMonth() + 1, 0, 12));
  return daysBetween(today, end) >= 9 ? { s: `${today.slice(0, 8)}01`, e: end } : { s: today, e: addDays(today, 29) };
}
const chLiftList = () => [...new Set<any>(S.templates.filter((t) => t.rotation).flatMap((t) => t.exercises.map((x) => x.name)))].filter((n) => bestE1rm(n)).slice(0, 12);
export function openNewChallenge() {
  const m = monthSpan(), per = S.settings.perWeek || 3, days = daysBetween(m.s, m.e) + 1;
  const gS = Math.max(1, Math.round((per * days) / 7));
  const vol30 = periodStats(addDays(dk(), -29), dk()).vol / 1000, gV = Math.max(5, Math.round(vol30 * 1.1) || 20);
  const gC = Math.max(60, Math.round((WHO_MIN * days) / 7 / 30) * 30);
  const lifts = chLiftList();
  openChoices(tr('Nouveau défi'), [
    { action: 'ch-pick', data: { t: 's', g: gS, s: m.s, e: m.e }, html: `<b>${chTitleTr('s', gS, m.s, m.e)}</b><span class="small muted">${tr('La régularité d\'abord : une séance par jour compte')}</span>` },
    ...(cloudUser() ? [] : [{ action: 'ch-pick', data: { t: 'v', g: gV, s: dk(), e: addDays(dk(), 29) }, html: `<b>${chTitleTr('v', gV, dk(), addDays(dk(), 29))}</b><span class="small muted">${tr('Le total soulevé (séries × reps × charge)')}</span>` }]),
    { action: 'ch-pick', data: { t: 'c', g: gC, s: m.s, e: m.e }, html: `<b>${chTitleTr('c', gC, m.s, m.e)}</b><span class="small muted">${tr('Séances cardio et sports notés : le repère santé est de 150 min par semaine')}</span>` },
    ...(cloudUser() ? [{ action: 'ch-pick', data: { t: 's', g: gS * 3, s: m.s, e: m.e, team: 1 }, html: `<b>${tr('{x} en équipe', { x: chTitleTr('s', gS * 3, m.s, m.e) })}</b><span class="small muted">${tr('Avec tes amis, on additionne : chaque séance de chacun compte pour tous')}</span>` }] : []),
    ...(lifts.length ? [{ action: 'ch-lift', html: `<b>${tr('+10 % de force sur un exercice')}</b><span class="small muted">${tr('En 6 semaines, chacun par rapport à son propre niveau')}</span>` }] : []),
  ]);
  UI.chLifts = lifts;
}
/** v0.10.265 · du lundi au mercredi, un duel se joue cette semaine ; à partir du jeudi, la semaine suivante (avant : un duel lancé le vendredi portait sur une semaine presque finie). */
export const duelStart = (today = dk()) => { const s = weekStart(today); return daysBetween(s, today) >= 3 ? addDays(s, 7) : s; };
/** « du 28 déc. au 3 janv. », « du 4 au 10 janv. » ; en anglais « from Jan 4 to 10 ». */
export const spanTxt = (s, e) => { const same = s.slice(0, 7) === e.slice(0, 7), en = getLang() === 'en', f = { day: 'numeric', month: 'short' } as any; return tr('du {a} au {b}', { a: same && !en ? dayN(s) : fmtDate(s, f), b: same && en ? String(+e.slice(8)) : fmtDate(e, f) }); };
/** Modèles de défis, en tuiles : un geste puis l'objectif (le duel : un ami). v0.10.265 : datés, et à la mesure de mes vrais amis. */
export function chTemplates(today = dk()) {
  // v0.10.276 · « à ton rythme » : le mien, pas celui du programme (13 séances proposées à qui en fait 1 ou 2 par semaine) ; une de plus, pour avancer
  const on = !!cloudUser(), per = S.settings.perWeek || 3, W4 = weekLog(today).filter((w) => w.we < today && w.status !== 'pause').slice(-4), real = W4.length >= 2 ? Math.min(per, Math.max(1, W4.reduce((n, w) => n + Math.min(w.n, per), 0) / W4.length)) : per, plus = real < per ? 1 : 0, d0 = fromKey(today), late = d0.getDate() >= 20, tiles: any[] = [];
  const s = dk(new Date(d0.getFullYear(), d0.getMonth() + (late ? 1 : 0), 1, 12)), e = dk(new Date(d0.getFullYear(), d0.getMonth() + (late ? 2 : 1), 0, 12)), did = late ? 0 : challengeValue({ t: 's', s, e: today }), rest = (late ? daysBetween(s, e) + 1 : daysBetween(today, e) + (trainedOn(today) ? 0 : 1)) / 7, g = did + Math.max(1, Math.min(Math.round(per * rest), Math.round(real * rest) + plus));   // v0.10.269 : ce qui est déjà fait (compté comme le défi le compte, sport noté compris), plus ce qui tient dans les jours restants, jamais plus que le programme
  const month = fromKey(s).toLocaleDateString(LOC(), { month: 'long' }), fr = on ? friendsOnly() : [];
  if (on && !duelOn(duelStart(today), addDays(duelStart(today), 6), today)) { const ds = duelStart(today); tiles.push({ action: fr.length ? 'duel-new' : 'am-invite', ic: 'swords', b: tr('Duel'), sub: fr.length ? spanTxt(ds, addDays(ds, 6)) : tr('Invite d\'abord quelqu\'un') }); }
  tiles.push({ action: 'ch-pick', data: { t: 's', g, s, e }, ic: 'flag', b: tr('{m} à ton rythme', { m: month[0].toUpperCase() + month.slice(1) }), sub: did ? tr(pl(did) ? '{n} séances, {d} déjà faites' : '{n} séances, {d} déjà faite', { n: g, d: did }) : tr('{n} séances', { n: g }) });
  if (on) {
    const cc = cloudCache(), L = fr.map((f) => ({ w: weeksOf(f.sum, today), idle: idleDays(f, cc) ?? 99 })).filter((x) => x.w && x.idle <= 21).sort((x, y) => x.idle - y.idle).slice(0, 3), ms = addDays(weekStart(today), 7), me = addDays(ms, 13);
    const gt = Math.max(2, Math.round(0.8 * 2 * (per + L.reduce((n, x) => n + x.w.pw, 0))));
    tiles.push(L.length ? { action: 'ch-pick', data: { t: 's', g: gt, s: ms, e: me, team: 1 }, ic: 'users', b: tr('Deux semaines en équipe'), sub: tr('{n} séances à vous tous, dès le {d}', { n: gt, d: fmtDate(ms, { day: 'numeric', month: 'short' }) }) } : { action: 'am-invite', ic: 'users', b: tr('Deux semaines en équipe'), sub: tr('Invite d\'abord quelqu\'un') });
  }
  if (!calm(today)) {
    const wd = daysBetween(weekStart(today), today), sat = addDays(weekStart(today), 5);
    if (wd >= 3 && wd <= 5) tiles.push({ action: 'ch-pick', data: { t: 'c', g: 60, s: sat, e: addDays(sat, 1) }, ic: 'sun', b: tr('Le week-end dehors'), sub: tr('60 min : marche, vélo, ce que tu veux') });
    else { const cs = wd === 6 ? addDays(today, 1) : weekStart(today); tiles.push({ action: 'ch-pick', data: { t: 'c', g: WHO_MIN, s: cs, e: addDays(cs, 6) }, ic: 'heart', b: tr('{n} minutes de cardio', { n: WHO_MIN }), sub: tr(wd === 6 ? 'la semaine prochaine' : 'cette semaine') }); }
  }
  if (!on) tiles.push({ action: 'ch-force', ic: 'trophy', b: tr('+10 % de force'), sub: tr('En 6 semaines') });
  return tiles.sort((a, b) => +(a.action === 'am-invite') - +(b.action === 'am-invite'));   // v0.10.297 : ce qui se lance tout de suite d'abord
}
export function chTemplatesHTML(skip: any = null, first = '') {
  // v0.10.367 : une image par défi, à faire glisser
  const f = cloudUser() ? friendsOnly()[0] : null, pic = (x) => (x.ic === 'swords' && f ? `<span class="ch-duo">${avatar(cloudUser()?.id, myName(), true)}${avatar(f.id, f.name)}</span>` : obj3(({ flag: 'kettle', users: 'halteres', sun: 'course', heart: 'velo', trophy: 'barre', swords: 'disques' } as any)[x.ic] || 'kettle'));
  return `<div class="ch-car">${first}${chTemplates().filter((x) => !skip || x.data?.g !== skip.g || x.data?.s !== skip.s || x.data?.t !== skip.t).map((x) => `<button class="ch-tile" style="--c:${({ flag: '#7a5cff', users: '#4c5fe0', sun: '#2f9e44', heart: '#0c8599', trophy: '#e8590c', swords: '#ff4d6d' } as any)[x.ic] || '#7a5cff'}" data-action="${x.action}" ${Object.entries<any>(x.data || {}).map(([k, v]) => `data-${k}="${esc(v)}"`).join(' ')}>${pic(x)}<b>${esc(x.b)}</b><small>${esc(x.sub)}</small></button>`).join('')}</div>`;
}
/** v0.10.369 · Un défi d'ami à rejoindre, en image, au début de la rangée. */
export const joinTile = (x, by: string) => `<button class="ch-tile" style="--c:#e8590c" data-action="fr-join" data-id="${esc(x.id)}">${obj3(chObj(x.t))}<b>${esc(chName(x))}</b><small>${tr('par {x}', { x: esc(by) })} · ${tr('Rejoindre')}</small></button>`;
/** Ce que propose la grande carte quand rien n'est en cours : le mois à son rythme. */
export function chIdea() { const x = chTemplates().find((y) => y.ic === 'flag'); return x ? { ...x.data, id: '', n: x.b, x: '', peers: {} } : null; }
/** v0.10.262 : les défis vivent dans Amis › Défis (avant, créer un défi menait encore au Profil). */
const toCh = () => { UI.tab = 'friends'; UI.amisTab = 'challenges'; UI.club = null; UI.editTpl = null; };
export function pickChallenge(t, g, s, e, x = '', team = false, guild = '', name = '') {
  const cfg = { s: { step: 1, min: 1, max: team || guild ? 2000 : 60, unit: tr(team || guild ? 'séances à vous tous' : 'séances'), sub: chPeriodTxt(s, e) }, v: { step: 1, min: 1, max: 500, unit: tr('tonnes'), sub: chPeriodTxt(s, e) }, l: { step: 1, min: 2, max: 50, unit: tr('% de force'), sub: `${tr(x)} · ${chPeriodTxt(s, e)}` }, c: { step: 30, min: 30, max: 6000, unit: tr('min de cardio'), sub: chPeriodTxt(s, e) } }[t];
  openStepper({ title: name ? name : guild ? tr('Objectif du club') : team ? tr('Objectif de l\'équipe') : tr('Ton objectif'), value: g, ok: guild ? tr('Lancer le défi') : tr('Créer le défi'), ...cfg,
    onOk: (v) => {
      const c = addChallenge(t, v, s, e, x, team, guild);
      if (guild) {   // visible tout de suite sur la page du club, sans attendre la prochaine synchronisation
        const o = cloudState();
        if (o.cache) { o.cache.challenges = [{ id: c.id, owner: cloudUser()?.id, t, g: v, s, e, n: c.n, x: '', team: true, guild, created_at: new Date().toISOString() }, ...(o.cache.challenges || [])]; cloudPut(o); }
        render(); toast(tr('Défi lancé : tout le club y est inscrit')); return;
      }
      toCh(); render(); openChallenge(c.id); toast(tr('Défi créé')); } });
}
export const chPeriodTxt = (s, e) => tr('du {a} au {b}', { a: fmtDate(s, { day: 'numeric', month: 'long' }), b: fmtDate(e, { day: 'numeric', month: 'long' }) });

/* =========================================================
   Résumé de profil et comparaison avec un ami
   Le résumé ne contient que des totaux : rang, nombre de séances, régularité, tonnage, records,
   et la force max estimée de quelques exercices. Jamais le détail des séances, le poids du corps,
   les repas, les mensurations ni les photos.
   ========================================================= */
export function profileSummary() {
  const today = dk(), all = S.sessions;
  const names = [...new Set<any>(all.flatMap((s) => s.results.filter((r) => r.w && r.outcome !== 'skip').map((r) => r.name)))];
  const top = names.map((n) => [n, round1(toKg(bestE1rm(n)))]).filter((x) => x[1])   // en kg pour les amis, quelle que soit mon unité
   .sort((a, b) => b[1] - a[1]).slice(0, 6);
  return { pid: social().pid, n: myName(), lv: levelForFriends(), total: all.length, m28: all.filter((s) => s.date > addDays(today, -28)).length + countedActDays(addDays(today, -27), today).length,
    ws: weekStreak(), vol: round1(all.reduce((t, s) => t + sessionVolume(s), 0) / 1000), rec: all.reduce((t, s) => t + sessionRecords(s), 0), bd: earnedBadges().length, d: today, top,
    last: all.reduce((m, s) => (s.date > m ? s.date : m), '') || undefined };
}
/* ---------- v0.10.86 · Partager une séance par lien ----------
   Le lien porte le nom de la séance et, pour chaque exercice, le nom, les séries, la fourchette de reps et le repos.
   Jamais les charges, l'historique ni les notes. À l'arrivée, chaque valeur est vérifiée et bornée ; les charges
   de départ viennent du niveau de la personne qui reçoit (newExercise), comme pour un exercice ajouté à la main. */
// v0.10.314 : ni les exercices choisis pour la santé, ni le nom qui dirait leur muscle, comme dans une proposition à un ami (duoData)
const exRows = (t) => { const hid = madeHid(t); return t.exercises.filter((x) => !hid.includes(x.name)).slice(0, 15).map((x) => [cleanStr(x.name, 60), x.sets, x.min, x.max, x.rest]); };
const tplRow = (t) => [cleanStr(madePub(t, madeHid(t), t), 40), exRows(t)];
/** Combien d'exercices ne partent pas dans le lien, dit sans la raison : l'ami qui scanne le code voit l'écran. */
export const linkLess = (tpls) => { const n = tpls.reduce((k, t) => { const hid = madeHid(t); return k + t.exercises.filter((x) => hid.includes(x.name)).length; }, 0); return n ? ` ${tr(pl(n) ? '{n} exercices ne sont pas dans ce lien.' : '{n} exercice n\'est pas dans ce lien.', { n })}` : ''; };
export const templateRows = exRows;
/** v0.10.380 : code (ami) et club suivent la séance ; une app pas à jour ne les lit pas. */
export const templateLink = (t, code = '', club = '') => packLink('t', [1, ...tplRow(t), ...(code ? [code, ...(club ? [club] : [])] : [])]);
/** v0.10.91 · séances qu'on peut partager comme programme : celles de la rotation, avec des exercices (ni cardio ni séance express). */
export const shareableProgram = () => S.templates.filter((t) => t.rotation && !t.cardio && !t.emergency && t.exercises?.length).slice(0, 7);
export const programLink = (tpls = shareableProgram()) => packLink('t', [2, tpls.map(tplRow).filter((r) => (r[1] as any[]).length)]);
export function parseTemplate(d) {
  if (Array.isArray(d) && d[0] === 2 && Array.isArray(d[1])) {   // programme : plusieurs séances
    const tpls = d[1].slice(0, 7).map((t) => (Array.isArray(t) ? parseTemplate([1, t[0], t[1]]) : null)).filter(Boolean);
    return tpls.length ? { program: true, tpls } : null;
  }
  if (!Array.isArray(d) || d[0] !== 1 || !Array.isArray(d[2])) return null;
  const int = (v, a, b) => { const n = cleanNum(v, a, b); return n == null ? null : Math.round(n); };
  const ex = d[2].slice(0, 15).map((r) => {
    if (!Array.isArray(r)) return null;
    const name = cleanStr(r[0], 60);
    if (!name) return null;
    const min = int(r[2], 1, 50) ?? 8, max = Math.max(min, int(r[3], 1, 50) ?? min);
    return { name, sets: int(r[1], 1, 10) ?? 3, min, max, rest: int(r[4], 0, 600) ?? 90 };
  }).filter(Boolean);
  const code = (x) => (isFriendCode(x) ? String(x).trim().toUpperCase() : ''), by = code(d[3]), club = by ? code(d[4]) : '';
  return ex.length ? { name: cleanStr(d[1], 40) || tr('Séance reçue'), ex, ...(by ? { by } : {}), ...(club ? { club } : {}) } : null;
}
/** Feuille « Séance reçue » : aperçu, puis « Ajouter à mes séances » (hors rotation : le programme ne change pas). */
export function openTemplateInvite(P) {
  UI.incomingTpl = P; keepLink('');   // vu : il ne revient pas au prochain démarrage
  if (P.program) {   // v0.10.91 · programme reçu : une ligne par séance
    const k = P.tpls.length;
    $('#sheet-title').textContent = tr('Programme reçu');
    $('#sheet-body').innerHTML = `<p class="small muted tpl-in-count">${tr(pl(k) ? '{n} séances' : '{n} séance', { n: k })}</p>
      <ul class="tpl-in-list">${P.tpls.map((t) => `<li><b>${esc(tr(t.name))}</b><span class="small muted">${esc(t.ex.map((x) => tr(x.name)).join(' · '))}</span></li>`).join('')}</ul>
      <p class="small muted" style="margin:12px 0 14px">${tr('Tes charges de départ viennent de ton niveau : seuls les exercices, séries, reps et repos sont repris. Tes séances actuelles ne sont jamais supprimées : elles restent dans la liste.')}</p>
      <button class="primary block big" data-action="tpl-accept" data-mine="1">${tr('En faire mon programme')}</button>
      <button class="tinted block" data-action="tpl-accept" style="margin-top:8px">${tr('Juste ajouter les séances')}</button>
      <button class="plain block" data-action="sheet-close" style="margin-top:6px">${tr('Non merci')}</button>`;
    showSheet();
    return;
  }
  noteGuest(P);
  const n = P.ex.length, go = !inSess() && !S.active && !mamaRestHero() && !mamaAlert();   // v0.10.380 : la faire tout de suite, par le même chemin que les autres séances
  $('#sheet-title').textContent = tr('Séance reçue');
  $('#sheet-body').innerHTML = `<h3 class="tpl-in-name">${esc(P.name)}</h3>
    <p class="small muted tpl-in-count">${tr(pl(n) ? '{n} exercices' : '{n} exercice', { n })}</p>
    <ul class="tpl-in-list">${P.ex.map((x) => `<li><b>${esc(tr(x.name))}</b><span class="small muted">${x.sets} × ${x.min === x.max ? x.min : `${x.min}–${x.max}`} · ${restT(x.rest)}</span></li>`).join('')}</ul>
    <p class="small muted" style="margin:12px 0 14px">${tr('Tes charges de départ viennent de ton niveau : seuls les exercices, séries, reps et repos sont repris. La séance va dans « Autres séances », ton programme ne change pas.')}</p>
    ${go ? `<button class="primary block big with-ic" data-action="tpl-now">${ic('play')}${tr('Commencer')}</button>` : ''}
    <button class="${go ? 'tinted' : 'primary'} block${go ? '' : ' big'}" data-action="tpl-accept">${tr('Ajouter à mes séances')}</button>${gotJoin(P)}
    <button class="plain block" data-action="sheet-close" style="margin-top:6px">${tr('Non merci')}</button>`;
  showSheet();
}
/** v0.10.98 · « Annuler » juste après l'ajout : retire les séances ajoutées et remet la rotation d'avant. */
export function undoAccept(t) {
  if (!t) return;
  const ids = new Set((t.all || [t]).map((x) => x.id));
  S.templates = S.templates.filter((x) => !ids.has(x.id));
  // v0.10.104 : seulement ce que l'ajout a changé ; une rotation retouchée entre-temps dans Réglages est gardée
  if (t.prevRot) for (const x of S.templates) if (x.id in t.prevRot && (!t.postRot || x.rotation === t.postRot[x.id])) x.rotation = t.prevRot[x.id];
  if (t.asMine) { if (t.wasProg) S.settings.prevProg = t.wasProg; else delete S.settings.prevProg; }   // v0.10.278 : l'ancien programme d'avant aussi
  if (ids.has(UI.editTpl)) UI.editTpl = null;
  save();
}
export function acceptTemplate(P = UI.incomingTpl, asMine = false) {
  if (!P) return null;
  if (P.program) {
    const prevRot = Object.fromEntries(S.templates.map((t) => [t.id, t.rotation]));   // pour « Annuler »
    const all = P.tpls.map((t) => acceptTemplate(t)), wasProg = S.settings.prevProg;
    UI.incomingTpl = null;
    if (!all[0]) return null;
    // v0.10.92 · « En faire mon programme » : les séances reçues entrent dans la rotation, les anciennes (muscu) en sortent ; rien n'est supprimé
    if (asMine) {
      const got = new Set(all.map((t) => t.id)), was = S.templates.filter((t) => t.rotation && !t.cardio && !t.emergency && !got.has(t.id)).map((t) => t.id);
      if (was.length) S.settings.prevProg = { ids: was, n: S.settings.perWeek || 3 };
      for (const t of S.templates) if (!t.cardio && !t.emergency) t.rotation = got.has(t.id);
      save();
    }
    return { ...all[0], all, asMine, wasProg, prevRot, postRot: Object.fromEntries(S.templates.map((t) => [t.id, t.rotation])) };
  }
  const exercises = P.ex.map((r) => {
    const x = newExercise(r.name), reps = Math.min(r.max, Math.max(r.min, x.reps || r.min));
    // v0.10.211 : charge connue pour 4 reps, nouvelle fourchette de 10 à 15 : même force estimée, pas la même charge (comme plan.ts › applyPlan)
    const inc = x.inc || 2.5, w = x.w > 0 && !x.bw && !timed(r.name) && x.reps > 0 && reps !== x.reps ? Math.max(inc, Math.min(x.w, barW(barOf(r.name))), roundTo((x.w * (1 + Math.min(12, x.reps) / 30)) / (1 + Math.min(15, reps) / 30), inc)) : x.w;
    return { ...x, sets: r.sets, min: r.min, max: r.max, reps, w: w > 0 && !x.bw ? snapLoad({ name: r.name }, w) : w, rest: r.rest };
  });
  // même nom qu'une séance déjà là : « Full body A (2) », pour les distinguer dans la liste
  let name = P.name;
  for (let i = 2; S.templates.some((x) => x.name === name); i++) name = `${P.name.slice(0, 34)} (${i})`;
  const t = { id: uid(), name, rotation: false, own: 'got', exercises };   // reçue ou choisie : refaire son programme ne l'efface pas
  S.templates.push(t); alignLoads();
  UI.incomingTpl = null;
  save();
  return t;
}
// v0.10.112 · ni tonnage ni force max (des charges) dans le lien envoyé aux amis, comme dans le résumé en ligne ;
// même format (version 2, champs à 0 et liste vide) pour que les applis pas encore à jour le lisent
export const profileLink = (p = profileSummary()) => packLink('p', [2, p.pid, p.n, p.lv ?? -1, p.total, p.m28, p.ws, 0, p.rec, p.bd, p.d, []]);
export function parseProfile(d) {
  const [ver, pid, n, lv, total, m28, ws, vol, rec, bd, day, top] = d;
  if (!isId(pid) || !isDay(day)) return null;
  const num0 = (v, max) => cleanNum(v, 0, max) ?? 0;
  return { pid, n: cleanStr(n, 20) || 'Un ami', lv: ver >= 2 ? friendLv(lv) : undefined, total: Math.round(num0(total, 100000)), m28: Math.round(num0(m28, 200)), ws: Math.round(num0(ws, 5000)),
    vol: num0(vol, 1e7), rec: Math.round(num0(rec, 100000)), bd: Math.round(num0(bd, 100)), d: day,
    top: (Array.isArray(top) ? top : []).slice(0, 8).map((x) => (Array.isArray(x) ? [exName(cleanStr(x[0], 60)), cleanNum(x[1], 0, 2000)] : [])).filter((x) => x[0] && x[1]) };
}
/** Lignes de la comparaison : [libellé, ma valeur, la sienne, texte de la mienne, texte de la sienne]. */
export function compareRows(me, fr) {
  const t = (v) => `${kg(v)} t`;
  return [
    [tr('Séances (28 jours)'), me.m28, fr.m28, `${me.m28}`, `${fr.m28}`],
    [tr('Semaines d\'affilée'), me.ws, fr.ws, `${me.ws}`, `${fr.ws}`],
    [tr('Séances au total'), me.total, fr.total, `${me.total}`, `${fr.total}`],
    [tr('Records battus'), me.rec, fr.rec, `${me.rec}`, `${fr.rec}`],
    [tr('Badges'), me.bd, fr.bd, `${me.bd}`, `${fr.bd}`],
    // ancien lien (avant v0.10.112) : son tonnage reste comparé ; les nouveaux n'en contiennent plus
    ...(fr.vol > 0 ? [[tr('Tonnes soulevées'), me.vol, fr.vol, t(me.vol), t(fr.vol)]] : []),
  ];
}
export function openCompare(fr, isNew = false) {
  const me = profileSummary(), rows = compareRows(me, fr);
  const mine = new Map<any, any>(me.top.map(([n, v]) => [norm(n), v]));
  // exercices en commun d'abord (même nom), puis ses autres exercices
  const lifts = [...fr.top].sort((a, b) => (mine.has(norm(b[0])) ? 1 : 0) - (mine.has(norm(a[0])) ? 1 : 0)).slice(0, 6);
  const cell = (txt, win) => `<b class="${win ? 'win' : ''}">${txt}</b>`;
  const known = social().friends.some((f) => f.pid === fr.pid);
  const wins = rows.filter((r) => r[1] > r[2]).length, losses = rows.filter((r) => r[1] < r[2]).length;
  $('#sheet-title').textContent = tr('Toi et {x}', { x: fr.n });
  $('#sheet-body').innerHTML = `<p class="small muted center" style="margin-top:2px">${tr('Résumé du {d}', { d: fmtDate(fr.d, { day: 'numeric', month: 'long' }) })}</p>
    <div class="cmp-head"><div>${lvEmblem(me.lv, 76)}<b>${tr('Toi')}</b><span class="small muted">${lvLabel(me.lv)}</span></div>
      <div class="cmp-vs">${wins > losses ? tr('Tu mènes') : wins < losses ? tr('{x} mène', { x: esc(fr.n) }) : tr('Égalité')}<small>${wins} – ${losses}</small></div>
      <div>${lvEmblem(fr.lv, 76)}<b>${esc(fr.n)}</b><span class="small muted">${lvLabel(fr.lv)}</span></div></div>
    <div class="cmp" role="list">${rows.map(([l, a, b, ta, tb]) => `<div class="cmp-row" role="listitem" aria-label="${tr('{l} : toi {a}, {x} {b}', { l, a: ta, x: esc(fr.n), b: tb })}">${cell(ta, a > b)}<span>${l}</span>${cell(tb, b > a)}</div>`).join('')}</div>
    ${lifts.length ? `<div class="section-label">${tr('Force max estimée (1 rep)')}</div><div class="cmp">${lifts.map(([n, v]) => { const m = mine.get(norm(n)); return `<div class="cmp-row">${cell(m ? `${ld(fromKg(m))} ${U()}` : '–', m > v)}<span>${esc(tr(n))}</span>${cell(`${ld(fromKg(v))} ${U()}`, m && v > m)}</div>`; }).join('')}</div>` : ''}
    <p class="small muted" style="margin:12px 0">${tr('Seul ce résumé a été partagé : ni le détail des séances, ni le poids, ni les photos.')}</p>
    ${isNew && !known ? `<button class="primary block" data-action="friend-keep">${tr('Garder {x} dans mes amis', { x: esc(fr.n) })}</button>` : ''}
    <button class="${isNew && !known ? 'tinted' : 'primary'} block with-ic" data-action="profile-link" style="margin-top:8px">${ic('share')}${tr('Lui envoyer mon résumé')}</button>
    ${known ? `<button class="plain block danger-text" data-action="friend-del" data-id="${fr.pid}">${tr('Retirer de mes amis')}</button>` : ''}`;
  UI.friendView = fr;
  showSheet();
}
export function keepFriend(fr) {
  const o = social();
  o.friends = o.friends.filter((f) => f.pid !== fr.pid).concat(fr).slice(-30);
  save();
}

/* =========================================================
   Lien reçu (à l'ouverture de l'app, ou collé dans Progrès › Amis)
   ========================================================= */
export function handleIncoming(text, quiet = false) {
  if (/(?:^|[#?&\s])z=/.test(String(text || ''))) {   // v0.10.102 : lien compressé (QR code), remis en clair puis lu comme les autres
    expandLink(text).then((t) => { if (t && !/(?:^|[#?&\s])z=/.test(t)) handleIncoming(t, quiet); else if (!quiet) toast(tr('Lien non reconnu')); });
    return true;
  }
  const inv = /(?:^|[#?&\s])f=([A-Za-z0-9]{8})(?![A-Za-z0-9])/.exec(String(text || ''));
  if (inv) { onlineInvite(inv[1]); return true; }   // invitation d'un ami (js/friends.ts)
  const club = /(?:^|[#?&\s])c=([A-Za-z0-9]{8})(?:~([A-Za-z0-9]{8}))?(?![A-Za-z0-9])/.exec(String(text || ''));
  if (club) { onlineClubInvite(club[1], club[2]); return true; }   // invitation dans un club (js/clubs.ts)
  const L = readLink(text);
  if (!L) { if (!quiet) toast(tr('Lien non reconnu')); return false; }
  if (L.kind === 't') {
    const P = parseTemplate(L.data);
    if (!P) { toast(tr('Séance illisible')); return false; }
    openTemplateInvite(P);
    return true;
  }
  const o = social();
  if (L.kind === 'd') {
    const P = parseChallenge(L.data);
    if (!P) { toast(tr('Défi illisible')); return false; }
    const { c, peer } = P, have = o.challenges.find((x) => x.id === c.id);
    if (have) {
      if (peer && peer.pid !== o.pid) { have.peers = have.peers || {}; have.peers[peer.pid] = { n: peer.n, v: peer.v, at: dk() }; save(); toast(tr('Score de {x} mis à jour', { x: peer.n })); }
      toCh(); if (!inSess()) render(); openChallenge(have.id);
      return true;
    }
    if (c.e < dk()) { toast(tr('Ce défi est déjà terminé')); return false; }
    UI.incoming = P;
    $('#sheet-title').textContent = tr('Défi reçu');
    $('#sheet-body').innerHTML = `<div class="ch-invite"><img class="logo-mark" src="icons/icon.svg" alt="" width="84" height="84">
      <p class="muted">${peer ? tr('<b>{x}</b> te lance un défi', { x: esc(peer.n) }) : tr('Un défi pour toi')}</p>
      <h3>${esc(chName(c))}</h3>
      <p class="small muted">${chPeriodTxt(c.s, c.e)}${peer && peer.v ? `<br>${tr('{x} en est à {v}', { x: esc(peer.n), v: chVal(c, peer.v) })}` : ''}</p></div>
      <p class="small muted" style="margin:0 0 14px">${tr('Ton score sera calculé sur ce téléphone, à partir de tes propres séances. Rien n\'est envoyé tant que tu ne partages pas toi-même ton lien.')}</p>
      <button class="primary block big" data-action="ch-accept">${tr('Relever le défi')}</button>
      <button class="plain block" data-action="sheet-close" style="margin-top:6px">${tr('Non merci')}</button>`;
    showSheet();
    return true;
  }
  const fr = parseProfile(L.data);
  if (!fr) { toast(tr('Résumé illisible')); return false; }
  if (fr.pid === o.pid) { toast(tr('C\'est ton propre lien')); return false; }
  const known = o.friends.some((f) => f.pid === fr.pid);
  if (known) { keepFriend(fr); toast(tr('Résumé de {x} mis à jour', { x: fr.n })); if (!inSess() && UI.tab === 'progress') render(); }
  openCompare(fr, !known);
  return true;
}
/** Au démarrage : un lien de défi ou de résumé a ouvert l'app. L'adresse est nettoyée aussitôt. */
export async function incomingFromUrl() {
  let h = '';
  try { h = location.hash || ''; } catch (e) { return; }
  if (!/^#[dpfctz]=/.test(h)) { const p = keptLink(); if (p && !UI.pendingLink) { if (!S.onboarded) UI.pendingLink = p; else { keepLink(''); handleIncoming(p, true); } } return; }   // t = séance partagée (v0.10.86), z = lien compressé d'un QR code (v0.10.102)
  try { history.replaceState(history.state, '', location.pathname); } catch (e) { /* ignoré */ }   // v0.10.170 : la garde du bouton Retour reste
  if (h.startsWith('#z=')) { h = await expandLink(h); if (!h) { toast(tr('Lien non reconnu')); return; } }
  // v0.10.380 : ami ou club, sans compte : l'écran d'accueil dit tout de suite qui invite (guest.ts › landing) ; le code reste gardé jusqu'au compte
  if (!S.onboarded && !cloudUser() && cloudOn() && /^#[fc]=/.test(h)) { keepLink(''); handleIncoming(h, true); return; }
  if (!S.onboarded) { UI.pendingLink = h; if (h.startsWith('#t=')) keepLink(h); return; }   // d'abord la présentation ; le lien est repris juste après
  handleIncoming(h, true);
}

/* ---------- Envoyer un lien : feuille de partage du téléphone, copie, ou QR code à scanner ---------- */
const qrBlock = (svg) => `<div class="qr-box">${svg}</div><p class="small muted center" style="margin:8px 0 14px">${tr('À côté de toi ? Ton ami scanne ce code avec l\'appareil photo.')}</p>`;
/** v0.10.380 · À la salle avec quelqu'un : la séance dans le code, sans compte (guest.ts). */
export const pairRow = (club = false) => (nextTemplate()?.exercises?.length ? `<button class="tinted block with-ic" data-action="pair-open"${club ? ' data-club="1"' : ''} style="margin-top:8px">${ic('dumbbell')}${tr('Faire une séance à deux')}</button>` : '');
export function openShareLink({ title, url, text, note, pair = false }: any) {
  UI.shareLink = { url, text };
  const qr = qrSvg(url);
  if (!qr) zipLink(url).then((z) => {   // v0.10.102 : trop long pour un QR code ? on essaie la version compressée
    const svg = z && qrSvg(z), box = $('#sheet-body .qr-slot');
    if (svg && box && UI.shareLink?.url === url) box.outerHTML = qrBlock(svg);
  });
  $('#sheet-title').textContent = title;
  $('#sheet-body').innerHTML = `${qr ? qrBlock(qr) : '<div class="qr-slot"></div>'}
    ${navigator.share ? `<button class="primary block with-ic" data-action="link-share">${ic('share')}${tr('Envoyer le lien')}</button>` : ''}
    <button class="${navigator.share ? 'tinted' : 'primary'} block with-ic" data-action="link-copy" style="margin-top:8px">${ic('copy')}${tr('Copier le lien')}</button>
    ${pair ? pairRow() : ''}
    <p class="small muted" style="margin-top:12px">${note}</p>`;
  showSheet();
}
export async function copyLink() {
  const L = UI.shareLink; if (!L) return;
  try { await navigator.clipboard.writeText(L.url); toast(tr('Lien copié')); }
  catch (e) {
    // presse-papiers refusé : on montre le lien pour le copier à la main
    $('#sheet-body').insertAdjacentHTML('beforeend', `<textarea class="link-raw" readonly rows="4" aria-label="${tr('Lien à copier')}">${esc(L.url)}</textarea>`);
    $('#sheet-body .link-raw')?.select?.();
  }
}

/* =========================================================
   Progrès › Amis
   ========================================================= */
export function friendsTab() {
  const o = social(), today = dk();
  const active = activeChallenges(), past = o.challenges.filter((c) => c.e < today || duelGone(c)).sort((a, b) => b.e.localeCompare(a.e)).slice(0, 5);
  const fr = [...o.friends].sort((a, b) => (b.m28 || 0) - (a.m28 || 0));
  // une seule carte : défis, amis, puis les partages ; les explications longues ne s'affichent que tant qu'il n'y a rien
  const empty = !active.length && !fr.length && !past.length;
  return `<div class="card social-card">
    <div class="soc-h"><span class="grow"><b>${tr('Défis')}</b><small>${active.length ? tr('{n} en cours', { n: active.length }) : tr('aucun en cours')}</small></span><button class="tinted with-ic" data-action="ch-new">${ic('plus')}${tr('Nouveau')}</button></div>
    ${active.map(challengeRow).join('')}
    ${past.length ? `<button class="plain mini soc-more" data-action="more" data-k="pastCh">${tr(UI.pastCh ? 'Masquer les défis terminés ({n})' : 'Voir les défis terminés ({n})', { n: past.length })}</button>${UI.pastCh ? past.map(challengeRow).join('') : ''}` : ''}
    ${cloudUser() && !fr.length ? '' : `<div class="soc-h"><span class="grow"><b>${cloudUser() ? tr('Résumés reçus par lien') : tr('Amis')}</b><small>${fr.length ? tr(pl(fr.length) ? '{n} amis' : '{n} ami', { n: fr.length }) : tr('compare-toi avec un ami')}</small></span><button class="tinted with-ic" data-action="profile-link">${ic('share')}${tr('Mon résumé')}</button></div>`}
    ${fr.map((f) => { return `<button class="hist-row" data-action="friend-open" data-id="${f.pid}">${lvEmblem(f.lv, 44)}
      <span class="grow"><b>${esc(f.n)}</b><br><span class="small muted">${friendLv(f.lv) != null ? `${lvLabel(f.lv)} · ` : ''}${tr(pl(f.m28) ? '{n} séances en 28 j' : '{n} séance en 28 j', { n: f.m28 })} · ${tr('vu le {d}', { d: fmtDate(f.d, { day: 'numeric', month: 'short' }) })}</span></span>${ic('chevR', 'chev')}</button>`; }).join('')}
    ${empty && !cloudUser() ? `<p class="small muted soc-note">${tr('Lance un défi (« 12 séances en décembre ») ou envoie ton résumé : tout passe par un simple lien, sans compte ni serveur. Le résumé ne contient que des totaux, jamais tes séances en détail, ton poids ni tes photos.')}</p>` : ''}
    <div class="soc-share">
      <button class="with-ic" data-action="profile-card">${ic('trophy')}${tr('Carte profil')}</button>
      <button class="with-ic" data-action="month-card">${ic('calendar')}${tr('Bilan du mois')}</button>
      <button class="with-ic" data-action="link-paste">${ic('copy')}${tr('J\'ai un lien')}</button>
    </div>
  </div>`;
}
/** Coller un lien reçu (défi, résumé d'un ami) : dans une feuille du bas plutôt qu'un champ permanent. */
export function openLinkPaste() {
  $('#sheet-title').textContent = tr('Tu as reçu un lien ?');
  $('#sheet-body').innerHTML = `<p class="small muted center" style="margin:4px 0 12px">${tr('Un défi, une séance ou le résumé d\'un ami : colle le lien ou le code ici.')}</p>
    <div class="row nowrap" style="gap:8px"><input id="link-in" enterkeyhint="go" aria-label="${tr('Lien ou code reçu')}" class="grow" placeholder="${tr('Colle-le ici')}" autocomplete="off" autocapitalize="off" spellcheck="false"><button class="tinted" data-action="link-open">${tr('Ouvrir')}</button></div>`;
  showSheet();
}

/* Actions de cet écran ; main.ts les ajoute à la carte ACTIONS. */
export const ACTIONS_SOCIAL = {
  'friends-open': (el) => { if (el?.dataset?.k) { UI.amisTab = el.dataset.k; UI.club = null; } UI.editTpl = null; UI.rank = false; goTo('friends'); },
  'ch-new': () => openNewChallenge(),
  'link-paste': () => openLinkPaste(),
  'ch-pick': (el) => pickChallenge(el.dataset.t, +el.dataset.g, el.dataset.s, el.dataset.e, '', el.dataset.team === '1', '', el.dataset.n ? el.dataset.n : el.classList?.contains('ch-tile') ? el.querySelector('b')?.textContent || '' : ''),
  'ch-force': () => { UI.chLifts = chLiftList(); if (!UI.chLifts.length) { toast(tr('Fais d\'abord une séance avec des charges')); return; } ACTIONS_SOCIAL['ch-lift'](); },
  'ch-lift': () => openChoices(tr('Sur quel exercice ?'), (UI.chLifts || []).map((n) => ({ action: 'ch-lift-pick', data: { x: n }, html: `<b>${esc(tr(n))}</b><span class="small muted">${tr('force max estimée : {w} {u}', { w: kg(bestE1rm(n)), u: U() })}</span>` }))),
  'ch-lift-pick': (el) => pickChallenge('l', 10, dk(), addDays(dk(), 41), el.dataset.x),
  'ch-open': (el) => openChallenge(el.dataset.id),
  'ch-share': (el) => {
    const c = social().challenges.find((x) => x.id === el.dataset.id); if (!c) return;
    const g = c.guild ? (cloudCache()?.guilds || []).find((x) => x.id === c.guild) : null;
    openCard('challenge', g ? { ...c, clubCode: g.code, clubName: g.name } : c, chName(c));
  },
  'ch-del': (el) => {
    const o = social(), c = o.challenges.find((x) => x.id === el.dataset.id); if (!c) return;
    if (!confirm(tr(c.online && !c.mine ? 'Quitter le défi « {x} » ? Tes séances ne changent pas.' : 'Supprimer le défi « {x} » ? Tes séances ne changent pas.', { x: chName(c) }))) return;
    if (c.online) cloudQueue('leave_challenge', { p_id: c.id }, `ch:${c.id}`);   // je quitte le défi en ligne (il disparaît s'il est vide)
    if (c.guild) o.chLeft = { ...(o.chLeft || {}), [c.id]: dk() };   // défi du club quitté : on ne m'y réinscrit pas
    o.challenges = o.challenges.filter((x) => x !== c); save(); closeSheet(); render(); toast(tr('Défi supprimé'));
  },
  'ch-accept': () => {
    const P = UI.incoming; if (!P) return;
    const o = social();
    if (!o.challenges.some((x) => x.id === P.c.id)) {
      o.challenges.push({ ...P.c, by: P.peer?.n || '', mine: false, peers: P.peer && P.peer.pid !== o.pid ? { [P.peer.pid]: { n: P.peer.n, v: P.peer.v, at: dk() } } : {}, at: dk() });
      save();
    }
    UI.incoming = null; closeSheet(); toCh();
    if (!inSess()) render(true); toast(tr('Défi relevé. À toi de jouer !')); buzz([30, 40, 60]);
  },
  'profile-link': () => openShareLink({ title: tr('Envoyer mon résumé'), url: profileLink(), text: tr('Mon résumé Stedy : on compare ?'),
    note: tr('Le lien contient un résumé : nombre de séances, régularité, nombre de records et, si tu le montres, ton niveau de force. Jamais tes charges, ton poids, tes repas ni tes photos.') }),
  'friend-open': (el) => { const f = social().friends.find((x) => x.pid === el.dataset.id); if (f) openCompare(f); },
  'friend-keep': () => { const f = UI.friendView; if (!f) return; keepFriend(f); closeSheet(); render(); toast(tr('{x} fait partie de tes amis', { x: f.n })); },
  'friend-del': (el) => { const o = social(); o.friends = o.friends.filter((f) => f.pid !== el.dataset.id); save(); closeSheet(); render(); toast(tr('Ami retiré')); },
  'link-share': async () => { const L = UI.shareLink; if (!L) return; try { await navigator.share({ text: L.text, url: L.url }); } catch (e) { /* partage annulé */ } },
  'link-copy': () => copyLink(),
  'tpl-share': (el) => { UI.pairClub = false; openPair(el.dataset.id); },   // v0.10.380 : « On la fait à deux ? » (guest.ts)
  'tpl-accept': (b) => {
    const t = acceptTemplate(UI.incomingTpl, b?.dataset?.mine === '1');
    if (!t) return;
    closeSheet();
    if (t.all) {   // programme : la liste des séances, ouverte, pour les mettre dans la rotation
      openTrain(0);
      toast(t.asMine ? tr('Nouveau programme : tes anciennes séances restent dans la liste') : tr('{n} séances ajoutées dans « Autres séances »', { n: t.all.length }), () => { undoAccept(t); if (!inSess()) render(); });
      return;
    }
    if (!inSess()) { UI.editTpl = null; UI.tab = 'train'; edOpen(t.id); }
    toast(tr('Séance ajoutée dans « Autres séances »'), () => { undoAccept(t); if (!inSess()) render(); });
  },
  'prog-share': () => {
    const tpls = shareableProgram();
    if (!tpls.length) return; if (!tpls.some((t) => exRows(t).length)) { toast(tr('Cette séance ne se partage pas. Choisis-en une autre.')); return; }
    openShareLink({ title: tr('Partager mon programme'), url: programLink(tpls), text: tr('Mon programme sur Stedy'),
      note: tr('Le lien contient les séances de ton programme et leurs exercices (séries, reps, repos), jamais tes charges ni ton historique.') + linkLess(tpls) });
  },
  'link-open': () => { const v = $('#link-in')?.value || ''; if (!v.trim()) { toast(tr('Colle d\'abord le lien reçu')); return; } handleIncoming(v); },
  'profile-card': () => shareProfile(),
  'month-card': () => {
    const today = dk(), prev = addDays(monthStart(today), -1);
    if (+today.slice(8) > 7 || !periodStats(monthStart(prev), prev).n) return shareMonth(today);
    const name = (k) => fromKey(k).toLocaleDateString(LOC(), { month: 'long' });
    openChoices(tr('Quel mois ?'), [{ action: 'month-pick', data: { d: prev }, html: `<b>${name(prev)}</b><span class="small muted">${tr('le mois complet')}</span>` }, { action: 'month-pick', data: { d: today }, html: `<b>${name(today)}</b><span class="small muted">${tr('en cours')}</span>` }]);
  },
  'month-pick': (el) => shareMonth(el.dataset.d),
  'year-card': (el) => shareYear(el.dataset.y),
};
