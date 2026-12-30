import { natGoogle, natif } from './natif.ts';
import { meetCard } from './meet.ts';
import { socialGain } from './after.ts';
import { known, nudgeSent, thanks } from './moves.ts';
import { syncDuos, lateAfter, calm, halted } from './duo.ts';
import { actCounts } from './rank.ts';
import { inSess, dropSession } from './pace.ts';
import { LANGS, getLang, pl, tr } from './i18n.ts';
import { AV_COLORS, amisFeedHTML, avatar, dropSessionPhoto, loadFeedPhotos, weeksOf } from './amis.ts';
import { cleanEmail, CLOUD, cloudAddFriend, cloudAnswerFriend, cloudBlock, noteBlock, cloudBoot, cloudCache, cloudCheer, cloudDeleteAccount, cloudFlush, cloudGoogle, cloudUnqueue, DUEL_NO, saidNo, cloudInvitePreview, cloudJoinChallenge, cloudMsg, cloudNonce, cloudNudge, cloudOn, cloudPostSession, cloudPushScores, cloudPushSummary, cloudPut, cloudQueue, cloudRefresh, cloudRemoveFriend, cloudReport, cloudRpc, cloudSendCode, cloudSignOut, cloudState, cloudUnpost, cloudUser, cloudVerify, foreignData, validEmail, lateOnline, cloudLate } from './cloud.ts';
import { confirmClubJoin } from './clubs.ts';
import { place3d } from './demo3d.ts';
import { landing } from './guest.ts';
import { placeObjets } from './objets.ts';
import { $, S, UI, addDays, daysBetween, defaults, dk, esc, exName, fmtDate, forgetLocal, fromKey, round1, save, setS, weekStart, pct } from './core.ts';
import { cyc } from './cycle.ts';
import { defaultVis, friendActsHTML, friendExtrasHTML, friendLine, friendNums, momentsOn, refreshPost, duoCardHTML, ACTIONS_FEEDLIFE } from './feedlife.ts';
import { mountLumi, ambient } from './fx.ts';
import { backupDue, lumi } from './home.ts';
import { onlineLevel } from './level.ts';
import { renderOnboard } from './main.ts';
import { avOf, heroHTML, monthYear, showcaseHTML, syncProfile } from './profile.ts';
import { PDB, setPhotos, PHOTOS } from './progress.ts';
import { PUB, friendFollowHTML, isAdult, isPubEvent, modLineHTML, myPub, pubCheer, pubForMe, pubOn, pubSettingsHTML, refreshFollowBtn, reportItem, resetPub, syncAdult } from './public.ts';
import { pushHTML, pushSync, pushToggle } from './push.ts';
import { PAGES, canRerender, render } from './render.ts';
import { CH_TYPES, activeDuel, addChallenge, appUrl, chGoal, chName, chPeriodTxt, chVal, challengeState, cleanStr, isDay, myName, openShareLink, parseChallenge, parseTemplate, readLink, social, myShown, duelStart, deadDuel, deadTxt, spanTxt, duelOn, duelGone, settleChallenges } from './social.ts';
import { BACKUP_MAX, backupNow, backupShare, backupSoon, clearBase, forgetVault, hasSecret, healthOk, healthToAsk, moTxt, onlyHere, phoneHasMore, phoneIsEmpty, photoSync, restoreBackup, setOnSynced, slimMeals, syncAfterSignIn, unlockVault, photoKnown } from './sync.ts';
import { buzz, closeSheet, ic, openChoices, showSheet, toast, setModal } from './ui.ts';

/* Stedy · friends.ts : le social en ligne (compte facultatif).
   · Connexion par code e-mail, pseudo, sauvegarde automatique (sync.ts).
   · Amis : invitation par lien ou QR, code à 8 caractères ; accepter, retirer, bloquer.
   · Activité des amis : nom de la séance, durée, séries, records. Jamais les charges, le poids, les repas, le cycle.
   · Encouragements en un geste (pas de texte libre), relance « Faire signe » une fois par jour.
   · Défis en ligne : scores à jour tout seuls, défis d'équipe (on additionne).
   Le compte est obligatoire (écran de connexion plus bas) ; seul un CLOUD non réglé dans cloud.ts garde l'app 100 % locale (tests, développement).
   Module ES : il importe ce qu'il utilise des autres fichiers de js/ (point d'entrée : js/app.ts). */

export const CHEERS = { bravo: { ic: 'heart', label: 'Bravo' }, force: { ic: 'zap', label: 'Costaud' }, feu: { ic: 'flame', label: 'En feu' } };   // clés fixées par le serveur

/* ---------- Petits outils ---------- */
export const isFriendCode = (s) => /^[A-HJ-NP-Z2-9]{8}$/.test(String(s || '').trim().toUpperCase());
export const inviteLink = (code) => `${appUrl()}#f=${code}`;
export const shareOn = () => S.settings.share !== false;
export function agoTxt(iso, now = Date.now()) {
  const t = typeof iso === 'number' ? iso : Date.parse(iso);
  if (!t) return '';
  const m = Math.max(0, Math.round((now - t) / 60000));
  if (m < 2) return tr('à l\'instant');
  if (m < 60) return tr('il y a {n} min', { n: m });
  const h = Math.round(m / 60), d = daysBetween(dk(new Date(t)), dk(new Date(now)));   // v0.10.309 : des jours du calendrier, comme l'intertitre au-dessus (« Hier », et « il y a 2 jours » dessous)
  if (h < 24 || d < 1) return tr('il y a {n} h', { n: h });
  return d === 1 ? tr('hier') : d < 7 ? tr('il y a {n} jours', { n: d }) : tr('le {d}', { d: fmtDate(dk(new Date(t)), { day: 'numeric', month: 'short' }) });
}
/** Jours depuis la dernière séance d'un ami (d'après son résumé), ou null. */
// v0.10.157 : jamais négatif (un ami en avance d'un fuseau peut déjà être « demain »)
/** v0.10.266 · dernier jour connu d'un ami : le plus récent entre son résumé et le fil (un résumé peut rester figé : ancienne version, hors ligne). */
const FEED_DAY = new WeakMap<any, Record<string, string>>();   // dernier jour par personne, tant que c'est la même liste
const feedDays = (feed) => { let D = FEED_DAY.get(feed); if (!D) { D = {}; for (const e of feed) if (['session', 'cardio'].includes(e.kind)) { const k = dk(new Date(e.created_at)); if (!(D[e.user_id] >= k)) D[e.user_id] = k; } FEED_DAY.set(feed, D); } return D; };
export const lastDay = (f, c = cloudCache(), today = dk()) => {
  const a = isDay(f?.sum?.last) ? f.sum.last : '', b = (c?.feed && feedDays(c.feed)[f?.id]) || '', w = weeksOf(f?.sum, today), i = w ? w.wk.findIndex((n) => n > 0) : -1, m = i >= 0 ? addDays(weekStart(today), -7 * i) : '';
  return [a, b, m].sort().pop() || '';   // m : sa semaine compte une séance (un sport noté) sans qu'on sache le jour ; au plus tôt, le lundi. On n'envoie pas le jour de plus.
};
export const idleDays = (f, c = cloudCache()) => { const k = lastDay(f, c); return k ? Math.max(0, daysBetween(k, dk())) : null; };
export const nameOf = (id, c = cloudCache(), raw = false) => (id === cloudUser()?.id ? (raw ? 'Toi' : tr('Toi')) : c?.names?.[id] || (c?.friends?.some((f) => f.id === id) ? (raw ? 'Un ami' : tr('Un ami')) : (raw ? 'Quelqu\'un' : tr('Quelqu\'un'))));   // raw : version enregistrée (en français)   // v0.9.90 : un inconnu n'est pas « un ami »
/** Amis à qui j'ai déjà envoyé quelque chose ces 20 dernières heures : le serveur refuse alors un signe, quelle que soit la sorte (v0.10.263). */
export const nudgedToday = (c = cloudCache(), me = cloudUser()?.id) => new Set<any>((c?.nudges || []).filter((n) => n.from_user === me && Date.now() - Date.parse(n.created_at) < 20 * 3600e3).map((n) => n.to_user));
export const friendsOnly = (c = cloudCache()) => (c?.friends || []).filter((f) => f.status === 'friend');

/* ---------- Rafraîchir : au démarrage, au retour dans l'app (2 min au plus souvent), après une action ---------- */
export let onlineBusy = null, onlineLast = 0;
let onlineNext = null;
/** v0.10.289 · pourquoi la dernière lecture a raté ('' : elle est passée). Avant, un premier passage sans réseau laissait « Chargement… » pour toujours. */
export let onlineErr = '';
export const waitCard = (txt) => (onlineErr ? `<div class="card view-err"><p class="small muted">${cloudMsg({ code: onlineErr })}</p><button class="tinted block" data-action="net-retry">${tr('Réessayer')}</button></div>`
  : `<div class="card social-card"><p class="small muted center">${txt}</p></div>`);
export function onlineSync(force = false) {
  if (!cloudUser()) return Promise.resolve(null);
  // v0.10.157 : synchro demandée juste après une action (rejoindre un club, accepter un ami) pendant une synchro déjà partie : on en relance une après, sinon on rendait les données d'avant l'action
  if (onlineBusy) return !force ? onlineBusy : (onlineNext ||= onlineBusy.then(() => { onlineNext = null; return onlineSync(true); }));
  if (!force && Date.now() - onlineLast < 120e3) return Promise.resolve(cloudCache());
  onlineLast = Date.now(); onlineErr = '';
  const who = cloudUser()?.id;
  onlineBusy = cloudRefresh()
    // v0.10.186 : rien n'est appliqué si le compte a changé entre-temps, ni sur les données d'un autre compte (défis du club, profil copié dans les réglages)
    .then((c) => { if (cloudUser()?.id !== who || foreignData()) return c;
      if (cloudState().backupErr === 'offline') backupSoon(1500);   // v0.10.289 : le réseau répond de nouveau : la sauvegarde ratée repart, même si le téléphone n'a pas annoncé son retour
      if (cloudState().invite) sendInvite().then((ok) => { if (ok) onlineSync(true); });
      syncChallenges(c); settleChallenges(); syncDuos(c); syncAdult(); pushSync();   // v0.10.118 : un âge passé sous 18 ans retire aussi le profil public (Découvrir n'est alors plus ouvert pour le faire)
      syncProfile(c?.me).then(() => { onlineLevel(c?.me, true); if (UI.tab === 'settings' && canRerender()) render(); }).catch(() => {}); photoSync().then((n) => { if (n && UI.tab === 'progress' && !inSess()) render(); }); healthAskSoon();
      delete (PAGES as any).friends;   // v0.9.90 : la page Amis gardée en mémoire sera refaite avec le fil frais
      if (['home', 'settings', 'friends'].includes(UI.tab) && canRerender()) render(); return c; })
    .catch((e) => { onlineErr = e?.code || 'error'; onlineLast = 0; delete (PAGES as any).friends; if (UI.tab === 'friends' && !cloudCache() && canRerender()) render(); return null; })   // onlineLast : le prochain retour dans l'app réessaie tout de suite
    .finally(() => { onlineBusy = null; });
  return onlineBusy;
}
/** Défis en ligne déjà présents chez moi : on garde leur liste de membres à jour (scores des autres). */
export function syncChallenges(c) {
  if (!c) return;
  const me = cloudUser()?.id;
  joinClubChallenges(c, me); let ch = false;
  for (const x of social().challenges) {
    const late = x.e < addDays(dk(), -3); if (!x.online || (late && x.md)) continue;   // v0.10.266 : réglé, son classement ne bouge plus. Pas encore réglé : on relit, sinon une app rouverte le jeudi jugeait le duel sur un vieux score
    const peers = {};
    const L = c.members.filter((m) => m.challenge_id === x.id && m.user_id !== me), no = x.t === 'p' && !!x.mine && L.some(saidNo);
    if (no !== !!x.no) { if (no) x.no = 1; else delete x.no; ch = true; }   // v0.10.385 : refusé (js/cloud.ts › saidNo) : personne en face, et on le dit
    for (const m of L.filter((m) => x.t !== 'p' || !saidNo(m))) peers[m.user_id] = { n: nameOf(m.user_id, c, true), v: +m.value || 0, at: String(m.updated_at || '').slice(0, 10) };
    x.peers = late || (x.t === 'p' && x.e < dk()) ? { ...(x.peers || {}), ...peers } : peers;   // ceux qui s'en vont après la fin y restent ; dans un duel, dès le lendemain : bloquer n'efface pas une victoire
    // v0.10.385 : l'ami est parti pendant le duel : pas de médaille contre quelqu'un qui n'est plus là. Parti après la fin : le résultat reste
    if (x.t === 'p' && x.e >= dk()) { const gone = duelGone(x); if (gone !== !!x.gone) { if (gone) x.gone = 1; else delete x.gone; ch = true; } }
  }
  if (ch) save();
  dropNo(c, me);
}
/** v0.10.385 · Mes refus finis depuis deux semaines, ou d'un ami qui ne l'est plus : je quitte ces duels (50 défis par personne au plus ; et partager un défi laisse voir le profil). */
function dropNo(c, me) {
  for (const m of c.members.filter((y) => y.user_id === me && saidNo(y)).slice(0, 20)) { const x = (c.challenges || []).find((y) => y.id === m.challenge_id); if (x && x.t === 'p' && x.owner !== me && (x.e < addDays(dk(), -14) || !(c.friends || []).some((f) => f.id === x.owner && f.status === 'friend'))) cloudQueue('leave_challenge', { p_id: x.id }, `leave:${x.id}`); }
}
/** Défis de mes clubs : j'y suis inscrit d'office (sauf si je l'ai quitté), sur ce téléphone et en ligne. */
export function joinClubChallenges(c, me = cloudUser()?.id, today = dk()) {
  const o = social(), mine = new Set<any>((c.guilds || []).map((g) => g.id)), left = o.chLeft || {};
  let added = 0;
  for (const x of c.challenges || []) {
    if (!x.guild || !mine.has(x.guild) || x.e < today || left[x.id] || o.challenges.some((y) => y.id === x.id)) continue;
    o.challenges.push({ id: x.id, t: x.t, g: +x.g, s: x.s, e: x.e, n: x.n, x: exName(x.x || ''), team: true, guild: x.guild, by: x.owner === me ? '' : nameOf(x.owner, c, true), mine: x.owner === me, online: true, peers: {}, at: today });
    cloudQueue('join_challenge', { p_id: x.id }, `join:${x.id}`);
    added++;
  }
  if (added) { save(); if (Date.now() - Date.parse(cloudState().syncAt || '') < 864e5) cloudPushScores(); else lateOnline(); }   // sinon après la synchro (onSynced) : un score à zéro écrasait le vrai
  return added;
}
/** Score total d'un défi d'équipe : le mien + celui des autres membres. */
export const teamTotal = (c, mine) => round1(mine + Object.values<any>(c.peers || {}).reduce((t, p) => t + (+p.v || 0), 0));

/* =========================================================
   Après une séance : résumé, scores, et la ligne de fil (si le partage est activé)
   ========================================================= */
export function onlineAfterSession(s) {
  if (!cloudUser() || !s) return;
  cloudPushSummary();
  cloudPushScores();
  if (shareOn()) { cloudPostSession(s, UI.summary?.id === s.id ? UI.summary.hide : []); if (UI.summary) UI.summary.posted = s.id; }
  // v0.10.264 : ce que cette séance change pour les autres ; jamais au prix de l'écran de fin
  if (UI.summary) try { UI.summary.social = socialGain(s.id); } catch (e) { UI.summary.social = []; }
}
/** Ligne du récap : « Partagée avec tes amis · Ne pas partager ». */
export function onlineSumLine() {
  const s = UI.summary;
  if (!cloudUser() || !s) return '';
  if (s.unposted) return `<p class="small muted center sum-shared">${ic('lock')}${tr('Séance gardée pour toi.')}</p>`;
  if (!s.posted) return '';
  const sent = (cloudCache()?.friends || []).find((f) => f.status === 'sent');
  if (!watched() && defaultVis() !== 'p') return `<div class="sum-shared"><p class="small muted">${ic('users')}<span>${sent ? tr('{x} verra ta séance dès que ta demande sera acceptée.', { x: esc(sent.name) }) : tr('Envie de la montrer à quelqu\'un ?')}</span></p><button class="plain mini" data-action="${sent ? 'fr-ping' : 'fr-send'}">${sent ? tr('Prévenir') : tr('Envoyer mon lien')}</button><button class="plain mini" data-action="fr-unpost" data-id="${esc(s.posted)}">${tr('Ne pas partager')}</button></div>`;
  const first = !cloudState().sharedOnce;
  if (first) { const o = cloudState(); o.sharedOnce = true; cloudPut(o); }
  return `<div class="sum-shared"><p class="small muted">${ic('users')}<span>${first ? tr('Partagée avec tes amis : le nom de la séance, sa durée, tes séries et tes records. Jamais tes charges.') : tr('Partagée avec tes amis.')}</span></p>
    <button class="plain mini" data-action="fr-unpost" data-id="${esc(s.posted)}">${tr('Ne pas partager')}</button></div>`;
}

/* =========================================================
   Accueil : une seule ligne, la plus utile
   ========================================================= */
/** « A », « A et B », « A, B et C », « A, B et 3 autres » (noms déjà passés par esc). */
export const andList = (L: string[]) => (L.length > 3 ? tr('{a}, {b} et {n} autres', { a: L[0], b: L[1], n: L.length - 2 }) : L.length === 3 ? tr('{a}, {b} et {c}', { a: L[0], b: L[1], c: L[2] }) : L.length === 2 ? tr('{a} et {b}', { a: L[0], b: L[1] }) : L[0] || '');
/** Sans compte : un seul appel discret sur l'accueil, une fois quelques séances faites. */
export function onlineHomeInvite() {
  if (!cloudOn() || cloudUser() || CLOUD.required || !(CLOUD.google || CLOUD.email) || S.sessions.length < 2 || S.settings.socialHide) return '';
  const safe = !S.owner && backupDue() && fromKey(dk()).getDate() % 2 === 0;   // v0.10.281 : un jour sur deux, la sauvegarde
  return `<button class="ch-line soc-line" data-action="fr-signin">${ic(safe ? 'shield' : 'users')}<span class="grow">${S.owner ? tr('Reconnecte-toi pour retrouver tes amis') : safe ? tr('Mets tes {n} séances à l\'abri', { n: S.sessions.length }) : tr('Entraîne-toi avec un ami')}</span>${ic('chevR', 'chev')}</button>`;
}
/** Signes restés sans suite : ni séance ni sport de ma part depuis, ni signe ou rendez-vous envoyé en retour. */
const movedSince = (t) => S.sessions.some((s) => s.end > t) || Object.entries<any>(S.activities || {}).some(([d, L]) => d >= dk(new Date(t)) && Array.isArray(L) && L.some((a) => actCounts(a) && (a.at ? a.at > t : d > dk(new Date(t)))));   // un sport noté vaut une séance, comme pour la série
export const waitingFor = (c, me) => (c?.nudges || []).filter((n) => (n.kind || 'nudge') === 'nudge' && n.to_user === me && !movedSince(Date.parse(n.created_at)) && !c.nudges.some((y) => y.from_user === me && y.to_user === n.from_user && y.created_at > n.created_at));
/** v0.10.266 · part « moi » : on m'attend ou on m'encourage (pas encore vu) ; « eux » : qui s'est entraîné aujourd'hui. Ce qui attend une réponse passe avant, avec son bouton (replies, moves.ts). */
export function onlineHomeLine(part: 'moi' | 'eux' = 'moi', ask?: () => string) {   // ask : une question qui m'attend, avant un bravo reçu (v0.10.286)
  const c = cloudUser() && cloudCache();
  if (!c) return '';
  const me = cloudUser().id, seen = Date.parse(cloudState().seenAt || 0) || 0, today = dk();
  const people = (ids) => { const L = [...new Set<any>(ids)].map((id) => esc(nameOf(id, c))); return { x: andList(L), many: L.length > 1 }; };
  const line = (icn, txt) => `<button class="ch-line soc-line" data-action="friends-open" data-k="feed">${ic(icn)}<span class="grow">${txt}</span>${ic('chevR', 'chev')}</button>`;
  if (part === 'eux') {
    const T = people(c.feed.filter((e) => e.user_id !== me && dk(new Date(e.created_at)) === today && ['session', 'cardio'].includes(e.kind)).map((e) => e.user_id));
    return T.x ? line('users', tr(T.many ? '{x} ont fait leur séance aujourd\'hui' : '{x} a fait sa séance aujourd\'hui', { x: T.x })) : '';
  }
  const NN = waitingFor(c, me).filter((n) => Date.parse(n.created_at) > seen), N = people(NN.map((n) => n.from_user));
  if (N.x && !N.many && !calm()) return `<div class="ch-line soc-line mv-line"><button class="grow mv-go" data-action="fr-open" data-id="${esc(NN[0].from_user)}">${tr('{x} t\'attend pour ta prochaine séance', { x: `<b>${N.x}</b>` })}</button><button class="tinted mini" data-action="duo-open" data-id="${esc(NN[0].from_user)}">${tr('Proposer un jour')}</button></div>`;
  if (N.x) return line('bell', calm() ? tr(N.many ? '{x} pensent à toi' : '{x} pense à toi', { x: N.x }) : tr(N.many ? '{x} t\'attendent pour ta prochaine séance' : '{x} t\'attend pour ta prochaine séance', { x: N.x }));
  if (ask) return ask();
  // v0.10.276 : un bravo dit pour quoi, et on peut remercier d'ici (avant : « Léa t'encourage », sans suite). Comme dans la cloche : quelqu'un que je connais, depuis moins de sept jours
  const mine = (x) => [...(c.feed || []), ...(c.gfeed || [])].find((e) => e.id === x.event_id && e.user_id === me), said = (x) => (c.comments || []).some((y) => y.event_id === x.event_id && y.user_id === me && y.created_at >= x.created_at);
  const BB = c.cheers.filter((x) => x.to_user === me && x.from_user !== me && Date.parse(x.created_at) > seen && !said(x)).sort((x, y) => String(y.created_at).localeCompare(String(x.created_at))), B = people(BB.map((x) => x.from_user)), e0: any = BB[0] && mine(BB[0]);
  if (B.x && !B.many && known(BB[0].from_user, c) && Date.now() - Date.parse(BB[0].created_at) < 7 * 864e5 && e0 && ['session', 'cardio'].includes(e0.kind) && e0.data?.n) return `<div class="ch-line soc-line mv-line"><button class="grow mv-go" data-action="friends-open" data-k="feed">${tr('{x} a dit bravo pour {s}', { x: `<b>${B.x}</b>`, s: esc(tr(cleanStr(e0.data.n, 40))) })}</button><button class="tinted mini" data-action="cm-quick" data-id="${esc(e0.id)}" data-t="${esc(thanks([nameOf(BB[0].from_user, c)]))}">${tr('Merci')}</button></div>`;
  return B.x ? line('heart', tr(B.many ? '{x} t\'encouragent' : '{x} t\'encourage', { x: B.x })) : '';
}
/* =========================================================
   Profil › Amis et défis (en ligne)
   ========================================================= */
export function onlineCard() {
  if (!cloudOn()) return '';
  if (!cloudUser()) {
    return `<div class="card social-card soc-join">
      <div class="soc-join-h">${ic('users')}<b>${tr(S.owner ? 'Retrouve tes amis' : 'Entraîne-toi avec tes amis')}</b></div>
      <p class="small muted">${S.owner ? tr('Tu n\'es plus connecté sur ce téléphone. Ton compte, tes amis et tes défis t\'attendent.') : tr('Avec un compte : tes amis voient quand tu t\'entraînes et t\'encouragent, vous lancez des défis ensemble, et tes données sont sauvegardées si tu changes de téléphone.')}</p>
      <button class="primary block" data-action="fr-signin">${tr(S.owner ? 'Me reconnecter' : 'Créer mon compte')}</button>
      <p class="small muted center soc-fine">${tr('Tes charges, ton poids, tes repas et ton cycle ne sont jamais montrés à tes amis.')}</p>
    </div>`;
  }
  return amisFeedHTML();
}
/** Défis lancés par mes amis que je n'ai pas encore rejoints. */
export function openFriendChallenges(c, me) {
  const mine = new Set<any>(social().challenges.map((x) => x.id));
  return (c.challenges || []).filter((x) => !x.guild && x.t !== 'p' && x.owner !== me && !mine.has(x.id) && x.e >= dk() && c.friends.some((f) => f.id === x.owner && f.status === 'friend'));
}
export function friendChallenges(c, me) {
  const open = openFriendChallenges(c, me);
  return open.length ? `<div class="soc-sub">${tr('Défis de tes amis')}</div>${friendChallengeRows(open, c)}` : '';
}
export function friendChallengeRows(open, c) {
  return `${open.map((x) => `<div class="fr-row"><span class="ch-ic">${ic(x.team ? 'users' : CH_TYPES[x.t]?.ic || 'flag')}</span>
    <span class="grow"><b>${esc(chName(x))}</b><small>${tr('par {x}', { x: esc(nameOf(x.owner, c)) })} · ${x.team ? `${tr('en équipe')} · ` : ''}${tr('jusqu\'au {d}', { d: fmtDate(x.e, { day: 'numeric', month: 'short' }) })}</small></span>
    <button class="primary mini" data-action="fr-join" data-id="${esc(x.id)}">${tr('Rejoindre')}</button></div>`).join('')}`;
}
/* ---------- Duel de la semaine (v0.9.15) : 1 contre 1, chacun en % de son propre programme ---------- */
export const RECRUIT = 3;   // badge « Recruteur » : 3 amis inscrits avec mon lien
export function duelProposals(c, me) {
  const left = social().chLeft || {}, mine = new Set<any>(social().challenges.map((x) => x.id));
  return (c?.challenges || []).filter((x) => x.t === 'p' && x.x === me && x.owner !== me && x.e >= dk() && !mine.has(x.id) && !left[x.id] && !(c.members || []).some((m) => m.challenge_id === x.id && m.user_id === me && saidNo(m))
    && (c.friends || []).some((f) => f.id === x.owner && f.status === 'friend'));
}
export function duelPropsHTML(c, me) {
  return duelProposals(c, me).map((x) => `<div class="fr-row req">${avatar(x.owner, nameOf(x.owner, c))}<span class="grow"><b>${esc(nameOf(x.owner, c))}</b><small>${tr('te propose un duel')}</small><small>${spanTxt(x.s, x.e)}</small></span>
      <button class="primary mini" data-action="fr-join" data-id="${esc(x.id)}">${tr('Accepter')}</button><button class="plain mini" data-action="duel-no" data-id="${esc(x.id)}" aria-label="${tr('Refuser le duel')}">${ic('x')}</button></div>`).join('');
}
/** label = false (onglet Défis, v0.9.48) : la carte seule ; les propositions vont dans « À rejoindre ». */
export function duelHTML(c, me, label = true, d = activeDuel()) {
  const props = label ? duelPropsHTML(c, me) : '';
  if (!d) return props ? `<div class="section-label">${tr('Duel de la semaine')}</div><div class="card social-card">${props}</div>` : '';
  const st: any = challengeState(d), oid = d.mine ? d.x : Object.keys(d.peers || {})[0] || 'x', oname = d.mine ? nameOf(d.x, c) : d.by || tr('Ton ami');
  const waiting = !Object.keys(d.peers || {}).length, total = Math.max(1, st.v + st.other);
  const hush = calm() && !waiting && !st.soon && !st.over && st.v < 100;   // v0.10.280 : malade, en pause, enceinte : « 0 % contre 67 % » ne compare personne (chez moi seulement, mon score part comme avant)
  const line = hush ? tr(halted() ? 'En pause pour l\'instant.' : 'À ton rythme') : deadDuel(d) ? deadTxt(d, oname) : st.soon && waiting && d.mine ? tr('En attente de la réponse de {x} · {p}', { x: esc(oname), p: spanTxt(d.s, d.e) }) : st.soon ? tr('Commence lundi {d}.', { d: fmtDate(d.s, { day: 'numeric', month: 'long' }) }) : waiting && d.mine ? tr('En attente de {x}.', { x: esc(oname) }) : st.over ? (st.perfect ? tr('Match parfait : vous avez tenu votre semaine à deux.') : st.won ? tr('Gagné, bravo !') : st.tie ? tr('Égalité : bravo à vous deux.') : tr('{x} l\'emporte cette fois.', { x: esc(oname) }))
    : `${tr('En % de vos programmes : chacun a ses chances.')} ${st.left ? tr(pl(st.left) ? 'Encore {n} jours.' : 'Encore {n} jour.', { n: st.left }) : tr('Dernier jour.')}`;
  return `${label ? `<div class="section-label">${tr('Duel de la semaine')}</div>` : ''}
    <button class="card duel" data-action="ch-open" data-id="${esc(d.id)}">
      <span class="duel-vs"><span class="side">${avatar(me, myName(), true)}<b>${hush ? '–' : pct(st.v)}</b><small>${tr('Toi')}</small></span><span class="vs">VS</span>
        <span class="side">${avatar(oid, oname)}<b>${waiting ? '…' : pct(st.other)}</b><small>${esc(oname)}</small></span></span>
      <span class="duel-bar" aria-hidden="true"><i style="width:${hush ? 0 : (st.v / total) * 100}%"></i><u style="width:${waiting || hush ? 0 : (st.other / total) * 100}%"></u></span>
      <span class="small muted duel-line">${line}</span></button>
    ${props ? `<div class="card social-card">${props}</div>` : ''}`;
}
/** Parrainage : combien de personnes ont créé leur compte avec mon lien. */
export function recruitHTML(c) {
  const n = +(c?.invited || 0), left = Math.max(0, RECRUIT - n);
  return `<div class="section-label">${tr('Grâce à toi')}</div>
    <div class="card recruit"><span class="recruit-n">${n}</span><span class="grow"><b>${n ? tr(n > 1 ? 'personnes ont rejoint Stedy avec ton lien' : 'personne a rejoint Stedy avec ton lien') : tr('Invite tes amis sur Stedy')}</b>
      <small>${left ? tr('Encore {n} pour le badge Recruteur', { n: left }) : tr('Badge Recruteur gagné, merci !')}</small></span>
      <button class="tinted mini with-ic" data-action="fr-invite">${ic('share')}${tr('Inviter')}</button></div>`;
}
/** Carte d'un ami : régularité, rang, records, badges. Ni charges, ni poids, ni repas, ni cycle. */
export function openFriend(id) {
  const c = cloudCache(), f = c?.friends.find((x) => x.id === id);
  if (!f) return;
  const idle = idleDays(f);
  $('#sheet-title').textContent = f.name;
  // v0.9.83 : la fiche se lit de haut en bas : qui, quoi faire ensemble, votre série, ses séances ; le reste dans « Plus d'options »
  $('#sheet-body').innerHTML = `${heroHTML({ ...f, line: friendLine(f), titled: true }, avatar(f.id, f.name, false, 'xl'))}
    ${duoCardHTML(f)}${meetCard(f.id)}
    ${friendActsHTML(f)}
    ${idle != null && idle >= 21 ? `<button class="tinted block with-ic" data-action="fr-write" data-id="${f.id}" data-k="care">${ic('chat')}${tr('Prendre des nouvelles')}</button>`
      : idle == null || (idle >= lateAfter(weeksOf(f.sum)?.pw) && !(weeksOf(f.sum)?.wk[0] >= weeksOf(f.sum)?.pw)) ? (nudgedToday(c).has(f.id) ? `<button class="plain block" disabled>${tr('Envoyé aujourd\'hui')}</button>`
      : `<button class="tinted block with-ic fr-nudge-big" data-action="fr-nudge" data-id="${f.id}">${ic('bell')}${tr('Faire signe à {x}', { x: esc(f.name) })}</button>`) : ''}
    ${friendExtrasHTML(f, c)}
    ${friendNums(f)}
    ${showcaseHTML(f.showcase, 'Sa vitrine')}
    ${friendFollowHTML(f)}
    <p class="small muted" style="margin:12px 0">${f.since ? `${tr('Amis depuis {d}.', { d: monthYear(f.since) })} ` : ''}${tr('Seuls ces totaux sont partagés entre amis : jamais les charges, le poids, les repas ni le cycle.')}</p>
    <button class="plain block" data-action="fr-more" data-id="${f.id}">${tr('Plus d\'options')}</button>`;
  showSheet(); loadFeedPhotos($('#sheet-body'));
  if (f.handle && pubForMe()) refreshFollowBtn(f.id);
}
export function openFriendMore(id) {
  const f = cloudCache()?.friends.find((x) => x.id === id);
  if (!f) return;
  openChoices(f.name, [
    { action: 'fr-remove', data: { id }, html: `<b class="danger-text">${tr('Retirer de mes amis')}</b>` },
    ...(f.bio || avOf(f.id)[0] === 'photo' ? [{ action: 'fr-report-prof', data: { id }, html: `<b>${tr('Signaler sa photo ou sa bio')}</b>` }] : []),
    { action: 'fr-block', data: { id }, html: `<b class="danger-text">${tr('Bloquer et signaler')}</b>` },
  ]);
}

/* =========================================================
   Connexion
   ========================================================= */
/* Le compte est obligatoire : tant qu'on n'est pas connecté, cet écran couvre l'app (au premier lancement,
   après une déconnexion, ou pour les anciens utilisateurs qui n'en avaient pas). La présentation vient après. */
export const signInWays = () => ({ google: !!CLOUD.google, email: !!CLOUD.email });
// sans aucun moyen de connexion réglé (Google ni e-mail), l'app reste utilisable : on ne bloque jamais sans issue
// Compte facultatif (CLOUD.required faux) : l'écran vient d'office une fois ; « Continuer sans compte » le range,
// et on le rouvre depuis Profil (UI.gateOpen).
export const gateNeeded = () => cloudOn() && (!!CLOUD.google || !!CLOUD.email) && !cloudUser()
  && (CLOUD.required || UI.gateOpen || !cloudState().skip);
/** Ce téléphone a déjà un compte (S.owner) : l'écran propose de le retrouver, pas d'en créer un. */
const firstGate = () => ({ step: S.owner ? 'old' : 'new', auto: true });
/** v0.10.380 · Invité (ami, club, séance) : d'abord qui invite et à quoi, le compte ensuite (guest.ts › landing). */
const landKey = () => { const k: any = inviteKey(); return k && k.kind !== 'd' && (UI.gate as any)?.auto && UI.gate.step === 'new' && !S.owner ? k : null; };
export function openSignIn(step = 'email') {
  if (!cloudUser()) UI.gateOpen = true;
  UI.gate = UI.gate || firstGate();
  if (step === 'code') UI.gate.step = 'code';
  else if (UI.gate.step === 'code') UI.gate.step = UI.gate.prev || 'new';
  renderGate();
}
export function gateHTML() {
  const g = UI.gate || (UI.gate = firstGate()), si = UI.signin || {}, inv = cloudState().invite;
  const n = S.sessions.length, legacy = S.onboarded && !phoneIsEmpty();
  if (g.step === 'code') {
    return `<h2 class="ob-title" id="gate-title">${tr('Ton code')}</h2>
      <p class="ob-text">${tr('Envoyé à {e}. Regarde aussi dans les indésirables.', { e: `<b>${esc(si.email || '')}</b>` })}</p>
      <input id="si-code" class="si-code" inputmode="numeric" autocomplete="one-time-code" maxlength="7" placeholder="123456" aria-label="${tr('Code reçu par e-mail')}">
      <button class="primary block big" data-action="si-verify">${tr('Valider')}</button>
      <button class="plain block gate-alt" data-action="si-back">${tr('Changer d\'adresse')}</button>`;
  }
  const ways = signInWays();
  const old = ways.email && g.step === 'old', back = !!S.owner && (old || !ways.email), lost = back && !!cloudState().lost;
  const pv = invitePreviewName();
  const title = lost ? tr('Tu as été déconnecté') : old || back ? tr('Content de te revoir') : legacy ? tr(CLOUD.required ? 'Stedy passe aux comptes' : 'Ton compte') : pv != null ? (pv ? tr('Rejoins {x}', { x: pv }) : tr('Crée ton compte')) : tr('Salut, moi c\'est Lumi');
  const text = back && legacy ? tr('Tes données sont toujours sur ce téléphone. Reconnecte-toi avec la même adresse : la sauvegarde reprend.')
    : old ? tr('Entre ton e-mail : un code arrive, et tes données reviennent sur ce téléphone.')
    : legacy ? tr(CLOUD.required ? 'Crée ton compte pour continuer : {x}, et tu peux t\'entraîner avec tes amis.' : 'Avec un compte, {x}, et tu peux t\'entraîner avec tes amis.', { x: n ? tr(pl(n) ? 'tes {n} séances sont sauvegardées' : 'ta séance est sauvegardée', { n }) : tr('tes données sont sauvegardées') })
    : pv != null ? tr('Crée ton compte en 30 secondes, puis je te prépare un programme et une nutrition à ta mesure.')
    : inv ? tr('Un ami t\'invite ! Crée ton compte, puis je te prépare un programme et une nutrition à ta mesure.')
    : tr('Crée ton compte, puis je te prépare un programme et une nutrition à ta mesure.');
  if (!ways.email) {   // Google seul (en attendant l'envoi d'e-mails)
    return `<h2 class="ob-title" id="gate-title">${title}</h2>
      <p class="ob-text">${esc(text)}</p>
      <div class="gate-google" id="g-btn"></div>
      ${gateSkipHTML()}${gateLangHTML()}
      <p class="small muted gate-fine">${tr('Stedy ne reçoit de Google que ton prénom et ton adresse e-mail.')} ${tr('Tes charges, ton poids, tes repas et ton cycle ne sont jamais montrés à tes amis.')} <a href="confidentialite.html" target="_blank" rel="noopener">${tr('Confidentialité')}</a></p>`;
  }
  return `<h2 class="ob-title" id="gate-title">${title}</h2>
    <p class="ob-text">${esc(text)}</p>
    ${ways.google ? `<div class="gate-google" id="g-btn"></div><div class="gate-or"><span>${tr('ou avec ton e-mail')}</span></div>` : ''}
    ${old ? '' : `<label class="field"><span>${tr('Ton pseudo (visible par tes amis)')}</span><input id="si-name" maxlength="20" autocomplete="nickname" value="${esc(si.name ?? S.settings.name ?? '')}"></label>`}
    <label class="field"><span>${tr('Ton e-mail')}</span><input id="si-email" type="email" inputmode="email" autocomplete="email" autocapitalize="off" spellcheck="false" value="${esc(si.email || '')}"></label>
    <button class="primary block big" data-action="si-send">${tr('Recevoir mon code')}</button>
    <button class="plain block gate-alt" data-action="${old ? 'gate-new' : 'gate-old'}">${old ? tr('Créer un compte') : tr('J\'ai déjà un compte')}</button>
    ${gateSkipHTML()}${gateLangHTML()}
    <p class="small muted gate-fine">${tr('Pas de mot de passe : un code à 6 chiffres arrive par e-mail.')} ${tr('Tes charges, ton poids, tes repas et ton cycle ne sont jamais montrés à tes amis.')} <a href="confidentialite.html" target="_blank" rel="noopener">${tr('Confidentialité')}</a></p>`;
}
/** Compte facultatif : on peut passer (ou refermer l'écran si on l'a rouvert soi-même). */
/** v0.10.88 · Français / English dès le premier écran (avant, seulement à l'étape suivante). */
const gateLangHTML = () => `<div class="seg mini portion-mode ob-lang gate-lang" role="group" aria-label="${tr('Langue')}">${LANGS.map(([v, l]) => `<button class="${getLang() === v ? 'on' : ''}" data-action="lang-set" data-l="${v}" lang="${v}">${l}</button>`).join('')}</div>`;
export function gateSkipHTML() {
  if (CLOUD.required) return '';
  return UI.gateOpen && cloudState().skip ? `<button class="plain block gate-alt" data-action="gate-skip">${tr('Plus tard')}</button>`
    : `<button class="plain block gate-alt gate-skip" data-action="gate-skip">${tr('Continuer sans compte')}</button>`;
}
export function renderGate() {
  let el = $('#gate');
  if (!el) { el = document.createElement('div'); el.id = 'gate'; el.className = 'onboard gate'; document.body.appendChild(el); }
  const step = (UI.gate ||= firstGate()).step, land = landKey();
  if ($('#sheet')?.hidden !== false) setModal(true, '#gate');
  el.innerHTML = `<div class="ob-card card gate-card gate-${step}" role="dialog" aria-modal="true" aria-labelledby="gate-title">
    ${land ? (invitePreviewHTML(), '') : step === 'code' ? '' : invitePreviewHTML() || `<div class="gate-lumi" data-lumi>${lumi('happy', 96, 'bob')}</div>`}
    <div class="ob-slide${land ? ' gl' : ''}" key="${land ? 'land' : step}">${land ? landing(land) : gateHTML()}</div></div>`;
  if (typeof mountLumi === 'function') mountLumi(el);
  setTimeout(() => { place3d(); placeObjets(); }, 0);
  if (land) return;
  if (step === 'code') setTimeout(() => $('#si-code')?.focus(), 250);
  else mountGoogle();
}

/* ---------- Invitation reçue avant d'avoir un compte : qui invite, et à quoi (v0.9.15) ----------
   Ami (#f=) et club (#c=) : aperçu lu sur le serveur sans compte (prénom, club, défi en cours, rien d'autre).
   Défi par lien (#d=) : tout est dans le lien. */
export function inviteKey() {
  const o = cloudState(), T0 = UI.pendingLink ? readLink(UI.pendingLink) : null, T1 = T0?.kind === 't' ? parseTemplate(T0.data) : null;
  if (T1) return { kind: 't', P: T1, code: T1.by || '', by: '' };   // v0.10.99 · séance ou programme reçus ; v0.10.380 : avant une invitation plus ancienne
  if (o.clubInvite) return { kind: 'c', code: o.clubInvite, by: o.clubInviter || '' };
  if (o.invite) return { kind: 'f', code: o.invite, by: '' };
  const L = UI.pendingLink ? readLink(UI.pendingLink) : null;
  const P = L?.kind === 'd' ? parseChallenge(L.data) : null;
  return P ? { kind: 'd', P } : null;
}
/** Prénom de l'invitant pour le titre (« Rejoins Léa »), '' s'il n'est pas (encore) connu, null sans invitation. */
export function invitePreviewName() {
  const k: any = inviteKey();
  if (!k) return null;
  if (k.kind === 'd') return k.P.peer?.n || '';
  if (k.kind === 't') return '';
  const P = UI.invPrev;
  return P?.key === `${k.kind}:${k.code}:${k.by}` ? (k.kind === 'f' ? P.r?.name : P.by?.name) || '' : '';
}
export function invitePreviewHTML() {
  const k: any = inviteKey();
  if (!k) return '';
  const box = (avs, lead, title, sub, extra = '') => `<div class="inv-prev"><div class="inv-avs">${avs}</div><small>${lead}</small><b class="inv-title">${title}</b>${sub ? `<small>${sub}</small>` : ''}${extra}</div>`;
  const gauge = (v, g) => { const n = 10, f = Math.round(Math.max(0, Math.min(1, v / g)) * n); return `<div class="cl-gauge" aria-hidden="true">${[...Array(n)].map((_, i) => `<i class="${i < f ? 'f' : ''}"></i>`).join('')}</div>`; };
  if (k.kind === 'd') {
    const { c, peer } = k.P;
    return box(peer ? avatar(`p-${peer.pid}`, peer.n) : `<span class="inv-ic">${ic('flag')}</span>`, peer ? tr('{x} te lance un défi', { x: esc(peer.n) }) : tr('Un défi pour toi'), esc(chName(c)),
      `${chPeriodTxt(c.s, c.e)}${peer?.v ? ` · ${tr('{x} en est à {v}', { x: esc(peer.n), v: chVal(c, peer.v) })}` : ''}`);
  }
  if (k.kind === 't' && !k.code) {
    const P = k.P, tpls = P.program ? P.tpls : [P];
    return box(`<span class="inv-ic">${ic('dumbbell')}</span>`, tr(P.program ? 'Un programme pour toi' : 'Une séance pour toi'), esc(tpls.map((t) => t.name).join(' · ')), tr('Il t\'attend juste après la présentation.'));
  }
  const key = `${k.kind}:${k.code}:${k.by}`;
  if (UI.invPrev?.key !== key) {
    UI.invPrev = { key, r: null, by: null, done: false };
    Promise.all([cloudInvitePreview(k.kind === 't' ? 'f' : k.kind, k.code).catch(() => null), k.by ? cloudInvitePreview('f', k.by).catch(() => null) : null])
      .then(([r, by]) => { if (UI.invPrev?.key !== key) return; UI.invPrev = { key, r, by, done: true }; if ($('#gate') && !$('#si-email')?.value && !$('#si-name')?.value) renderGate(); });
  }
  const P = UI.invPrev;
  if (!P.done) return `<div class="inv-prev wait"><div class="inv-avs"><span class="am-av"></span></div><small>${tr('Invitation…')}</small></div>`;
  if (k.kind === 'f' || k.kind === 't') {
    if (!P.r?.name) return '';
    return box(avatar(`f-${k.code}`, P.r.name), tr('{x} t\'invite sur Stedy', { x: esc(P.r.name) }), tr('Entraînez-vous ensemble'), tr('Vous verrez vos séances, vous vous encouragerez, et vos semaines à deux commenceront.'));
  }
  const g = P.r;
  if (!g?.name) return '';
  const col = AV_COLORS[Math.min(AV_COLORS.length - 1, Math.max(0, +g.color || 0))], ch = g.ch;
  const avs = `<span class="am-av" style="--a1:${col[0]};--a2:${col[1]}" aria-hidden="true">${esc([...g.name][0].toUpperCase())}</span>${P.by?.name ? avatar(`f-${k.by}`, P.by.name) : ''}`;
  const left = ch ? Math.max(0, daysBetween(dk(), ch.e)) : 0;
  return box(avs, P.by?.name ? tr('{x} t\'invite dans le club', { x: esc(P.by.name) }) : tr('Invitation dans le club'), esc(g.name), tr(pl(g.members) ? '{n} membres' : '{n} membre', { n: g.members }),
    ch ? `<div class="inv-ch"><b>${esc(ch.n)}</b>${gauge(+ch.v, +ch.g)}<small>${chVal({ t: ch.t }, round1(+ch.v))} / ${chGoal({ t: ch.t, g: +ch.g })} · ${tr(pl(left) ? 'encore {n} jours' : 'encore {n} jour', { n: left })}</small></div>` : '');
}

/* ---------- Bouton « Continuer avec Google » ----------
   Le script de Google n'est chargé que sur l'écran de compte, et seulement si CLOUD.google est réglé. */
export const GOOGLE = { loading: null, nonce: '' };
export function loadGoogle() {
  if (window.google?.accounts?.id) return Promise.resolve(window.google);
  if (!GOOGLE.loading) {
    GOOGLE.loading = new Promise<any>((ok, ko) => {
      const sc = document.createElement('script');
      sc.src = 'https://accounts.google.com/gsi/client'; sc.async = true;
      sc.onload = () => (window.google?.accounts?.id ? ok(window.google) : ko(new Error('gsi')));
      sc.onerror = () => { GOOGLE.loading = null; sc.remove(); ko(new Error('gsi')); };
      document.head.appendChild(sc);
    });
  }
  return GOOGLE.loading;
}
export async function mountGoogle() {
  const box = $('#g-btn');
  if (!box || !CLOUD.google) return;
  if (natif) {   // v0.10.382 : la fenêtre de Google ne s'ouvre pas dans une app, le téléphone s'en charge
    box.innerHTML = `<button class="tinted block" data-action="g-natif">${tr('Continuer avec Google')}</button>`;
    return;
  }
  try {
    const g = await loadGoogle(), n = await cloudNonce();
    if (!document.body.contains(box)) return;   // l'écran a changé pendant le chargement
    GOOGLE.nonce = n.raw;
    g.accounts.id.initialize({ client_id: CLOUD.google, nonce: n.hashed, callback: googleDone, ux_mode: 'popup', use_fedcm_for_button: true, itp_support: true, auto_select: false });
    g.accounts.id.renderButton(box, { type: 'standard', theme: 'outline', size: 'large',   // bouton blanc : bien visible sur la carte claire comme sombre
      shape: 'pill', text: 'continue_with', logo_alignment: 'center', locale: getLang(), width: Math.max(200, Math.min(400, Math.round(box.clientWidth || 300))) });
  } catch (e) {   // hors ligne ou script bloqué
    if (CLOUD.email) { box.hidden = true; box.nextElementSibling?.setAttribute('hidden', ''); return; }   // il reste l'e-mail
    box.innerHTML = `<div class="gate-off"><p class="small muted">${tr('Google ne répond pas. Vérifie ta connexion à Internet.')}</p>
      <button class="tinted block" data-action="gate-retry">${tr('Réessayer')}</button></div>`;
  }
}
export async function googleNatif() {
  try { const n = await cloudNonce(); GOOGLE.nonce = n.raw; await googleDone(await natGoogle(CLOUD.google, n.hashed)); }
  catch (e: any) { toast(tr(/annul/.test(String(e?.message)) ? 'Connexion Google non terminée' : 'Google ne répond pas. Vérifie ta connexion à Internet.')); }   // Google répond « annulé » aussi quand il refuse l'app : toujours le dire
}
export async function googleDone(resp) {
  if (!resp?.credential) return;
  const typed = UI.gate?.step === 'new' ? cleanStr($('#si-name')?.value, 20) : '';
  $('#gate .gate-card')?.classList.add('busy');
  try {
    const p = await cloudGoogle(resp.credential, GOOGLE.nonce, typed);
    if (!S.settings.name && p?.name) { S.settings.name = p.name; save(); }
    await signInDone();
  } catch (e) { toast(cloudMsg(e)); $('#gate .gate-card')?.classList.remove('busy'); mountGoogle(); }
}
/** Appelé à chaque rendu : l'écran apparaît dès qu'on n'est plus connecté, et part une fois connecté. */
export function syncGate() {
  let el = $('#gate');
  if (gateNeeded() || UI.gateHold) {
    if (el && el.classList.contains('closing')) { el.remove(); el = null; }   // il partait juste : on le remet
    if (!el) renderGate();
  }
  else if (el && !el.classList.contains('closing')) { el.classList.add('closing'); setModal(false); ambient(); setTimeout(() => el.remove(), 320); }
}
/** La demande à la personne qui m'a envoyé son lien. v0.10.309 : le réseau tombe pendant la connexion : elle repart à la prochaine lecture (avant, l'invitation était oubliée sans un mot, et le premier ami avec). */
export async function sendInvite() {
  const o = cloudState(), code = o.invite; if (!code) return false;
  delete o.invite; cloudPut(o);
  try { const name = await cloudAddFriend(code); cloudRpc('set_inviter', { p_code: code }).catch(() => {}); toast(tr('Demande envoyée à {x}', { x: name })); return true; }
  catch (e) { if (!e?.status || e.status >= 500) { const n = cloudState(); n.invite = code; cloudPut(n); } return false; }   // code périmé : tant pis
}
export async function signInDone() {
  const o0 = cloudState(); if (o0.guest) { delete o0.guest; cloudPut(o0); }   // v0.10.380 : un compte est là, l'invitation d'un jour s'efface
  closeSheet();
  toast(tr('Connexion réussie'));
  let r = null;
  try { r = await syncAfterSignIn(); } catch (e) {
    // v0.9.89 : ce téléphone appartient à un autre compte et la vérification n'a pas pu se faire : on ne garde pas la session
    if (S.owner && S.owner !== cloudUser()?.id && (!phoneIsEmpty() || phoneHasMore() || PHOTOS.length)) { await cloudSignOut(); toast(tr('Connexion interrompue (réseau) : réessaie.')); UI.gateHold = false; syncGate(); return render(); }
    toast(cloudMsg(e));
  }
  // téléphone d'un autre compte : l'écran de connexion reste par-dessus ses données jusqu'au choix
  if (r && r.other) { UI.gateHold = true; return openOtherPhone(r.backup); }
  UI.gate = null; UI.signin = null; UI.gateOpen = false; syncGate();
  claimPhone();
  await sendInvite();
  const o2 = cloudState();
  if (o2.clubInvite) {   // lien de club ouvert avant d'avoir un compte
    const code = o2.clubInvite, by = o2.clubInviter; delete o2.clubInvite; delete o2.clubInviter; cloudPut(o2);
    if (by) cloudRpc('set_inviter', { p_code: by }).catch(() => {});   // parrainage
    setTimeout(() => confirmClubJoin(code), 900);   // v0.9.69 : on montre le club et on demande avant d'entrer
  }
  await onlineSync(true);
  render(true);
  if (!S.onboarded) { UI.ob = Math.max(UI.ob || 0, 1); renderOnboard(); if (r === 'saved') toast(tr('Aucune sauvegarde sur ce compte : termine la présentation')); return; }
  renderOnboard();
  if (r === 'merged') toast(tr('Ce téléphone et ton compte sont réunis'));
  if (r === 'restored') toast(tr('Tes données sont revenues'));
  if (r === 'restored-locked') return openUnlock(true);
  healthAskSoon();
}
/** Ce téléphone appartient désormais au compte connecté (sert à repérer un autre compte à la prochaine connexion). */
export function claimPhone() { const id = cloudUser()?.id; if (id && S.owner !== id) { S.owner = id; save(); } }
/** Ce téléphone contient les données d'un autre compte : on ne les mélange jamais au sien. */
export function openOtherPhone(b) {
  UI.otherBackup = b;
  $('#sheet-title').textContent = tr('Un autre compte');
  $('#sheet-body').innerHTML = `<p class="small muted" style="margin:4px 0 12px">${tr('Ce téléphone contient les données d\'un autre compte Stedy. Pour continuer avec le tien, elles seront retirées de ce téléphone (y compris ses photos). La sauvegarde en ligne de l\'autre compte ne bouge pas.')}</p>
    <button class="primary block" data-action="gate-wipe">${b ? tr('Retirer et reprendre ma sauvegarde') : tr('Retirer et commencer')}</button>
    <button class="plain block" data-action="gate-cancel" style="margin-top:8px">${tr('Annuler')}</button>`;
  showSheet(); $('#sheet').classList.add('top');
}
/* ---------- Cycle et grossesse dans la sauvegarde : accord explicite (données de santé, RGPD art. 9) ---------- */
export function healthAskSoon() {
  if (!healthToAsk() || S.active || UI.healthAsked) return;
  setTimeout(() => { if (healthToAsk() && !S.active && $('#sheet')?.hidden !== false && !$('#gate') && !$('#onboard')) openHealthAsk(); }, 600);
}
export function openHealthAsk() {
  UI.healthAsked = true;   // une fois par ouverture de l'app au plus : « Plus tard » ne harcèle pas
  $('#sheet-title').textContent = tr('Sauvegarder ton cycle ?');
  $('#sheet-body').innerHTML = `<p class="small muted" style="margin:4px 0 12px">${cyc().mode === 'preg' || cyc().mode === 'post' ? tr('Ton suivi du cycle, de grossesse et de post-partum peut rejoindre ta sauvegarde en ligne, pour le retrouver si tu changes de téléphone.') : tr('Ton suivi du cycle peut rejoindre ta sauvegarde en ligne, pour le retrouver si tu changes de téléphone.')}</p>
    <p class="small muted" style="margin:0 0 12px">${tr('Ce sont des données de santé : elles sont gardées sur un serveur en Europe, accessibles à ton seul compte, jamais montrées à tes amis ni utilisées pour autre chose. Tu peux changer d\'avis à tout moment dans Profil › Réglages › Compte et données.')}</p>
    <button class="primary block" data-action="health-yes">${tr('Oui, les sauvegarder')}</button>
    <button class="tinted block" data-action="health-no" style="margin-top:8px">${tr('Non, les garder sur ce téléphone')}</button>
    <button class="plain block" data-action="sheet-close" style="margin-top:6px">${tr('Plus tard')}</button>
    <span class="small acc-privacy"><a href="confidentialite.html" target="_blank" rel="noopener">${tr('Confidentialité')}</a> · <a href="conditions.html" target="_blank" rel="noopener">${tr('Conditions d\'utilisation')}</a></span>`;
  showSheet();
}
export function setHealth(on) {
  if (!on && S.settings.healthCloud === true) S.settings.healthN = (S.settings.healthN || 0) + 1;   // le compte va être vidé du cycle, l'autre appareil doit le savoir (sync.ts)
  S.settings.healthCloud = on; save();
  backupNow();
  toast(on ? tr('Ton cycle sera sauvegardé') : tr('Ton cycle reste sur ce téléphone'));
}

/* ---------- Ancienne sauvegarde chiffrée (v0.9.0–0.9.1) : entrer son code pour la rouvrir ---------- */
export function openUnlock(fromRestore = false) {
  $('#sheet-title').textContent = tr('Ton suivi du cycle');
  $('#sheet-body').innerHTML = `<p class="small muted" style="margin:4px 0 12px">${fromRestore ? `${tr('Tes données sont revenues')}. ` : ''}${tr('Ton suivi du cycle et de grossesse est chiffré : entre ton code de récupération pour le retrouver.')}</p>
    <input id="rc-in" class="rc-in" autocapitalize="characters" autocomplete="off" spellcheck="false" placeholder="XXXX-XXXX-XXXX-XXXX-XXXX-XXXX-XXXX-XXXX" aria-label="${tr('Code de récupération')}">
    <button class="primary block" data-action="rc-unlock" style="margin-top:12px">${tr('Déverrouiller')}</button>
    <button class="plain block" data-action="sheet-close" style="margin-top:6px">${tr('Plus tard')}</button>
    <button class="plain block danger-text" data-action="rc-lost" style="margin-top:2px">${tr('J\'ai perdu mon code')}</button>`;
  showSheet();
}

/* =========================================================
   Réglages › Compte
   ========================================================= */
export function accountSummary() {
  if (!cloudUser()) return backupDue() && !S.lastBackup ? `<span class="set-warn">${tr('aucune copie de tes données')}</span>` : tr('non connecté');
  const o = cloudState();
  const at = o.syncAt || o.backupAt;
  return at ? tr('synchronisé {x}', { x: agoTxt(at) }) : esc(cloudUser().email || tr('connecté'));
}
/** État de la synchronisation, avec un bouton pour la lancer tout de suite. */
export function syncLine() {
  const o = cloudState(), at = o.syncAt || o.backupAt;
  // v0.10.2 · la place en ligne (3 Mo au plus) : la place restante s'affiche dès 80 % ; de quoi alléger dès 90 % ou si c'est refusé
  const sh = backupShare(), big = o.backupErr === 'too_big' || sh >= 0.9, left = Math.max(0, BACKUP_MAX - (o.backupSize || 0));
  return `<div class="acc-line" style="margin-top:8px"><span class="grow"><b>${tr('Synchronisation')}</b><small class="muted">${at ? agoTxt(at) : tr('pas encore faite')}${o.backupErr ? ` · ${esc(cloudMsg({ code: o.backupErr }))}` : ''}</small></span><button class="tinted mini" data-action="acc-backup">${tr('Synchroniser')}</button></div>
    ${sh >= 0.8 || big ? `<div class="bk-size ${big ? 'warn' : ''}"><div class="row between small"><span>${tr('Place restante en ligne')}</span><b>${left < 50_000 ? tr('presque plus') : tr('{a} sur {b}', { a: moTxt(left), b: moTxt(BACKUP_MAX) })}</b></div>
      <div class="bar thin"><i style="width:${Math.max(2, Math.round((1 - Math.min(1, sh)) * 100))}%"></i></div>
      ${big ? `<button class="tinted block mini" data-action="acc-slim" style="margin-top:8px">${tr('Alléger les repas de plus d\'un an')}</button>` : ''}</div>` : ''}`;
}
/** extra : le bloc « Tes données » (v0.9.32), placé avant la déconnexion et la suppression du compte */
/** v0.10.263 · « Ce que voient les autres » : à part du compte et des données (la même rubrique faisait deux écrans et quatre sujets). */
export function othersHTML() {
  const o = cloudState(), p = o.profile || {};
  return `<button class="switch-row as-btn" data-action="prof-edit" style="margin-top:8px"><span><b>${esc(S.settings.name || p.name || tr('Mon profil'))}</b><small>${tr('Nom, photo et bio : visibles par tes amis')}</small></span>${ic('chevR', 'go-ic')}</button>
    <label class="switch-row" style="margin-top:8px"><span><b>${tr('Partager mes séances')}</b><small>${tr('Nom, durée, séries et records. Jamais les charges.')}</small></span><input type="checkbox" class="switch" data-cloud="share" ${shareOn() ? 'checked' : ''}></label>
    <div class="acc-vis"><span><b>${tr('Qui voit tes nouvelles séances')}</b><small>${tr('Chacune peut aussi passer en « Moi » depuis le fil.')}</small></span>
      <div class="seg mini portion-mode" role="group" aria-label="${tr('Qui voit tes nouvelles séances')}">${[['a', 'Amis et clubs'], ['f', 'Amis'], ...(pubOn() && myPub().pub && isAdult() ? [['p', 'Public']] : [])].map(([k, l]) => `<button class="${defaultVis() === k ? 'on' : ''}" aria-pressed="${defaultVis() === k}" data-action="acc-vis" data-k="${k}">${tr(l)}</button>`).join('')}</div></div>
    ${pubSettingsHTML()}
    ${modLineHTML()}
    <label class="switch-row" style="margin-top:8px"><span><b>${tr('Publier mes moments')}</b><small>${tr('Nouveau rang, séries de semaines : une ligne dans le fil de tes amis.')}</small></span><input type="checkbox" class="switch" data-cloud="moments" ${momentsOn() ? 'checked' : ''}></label>
    <label class="switch-row" style="margin-top:8px"><span><b>${tr('Proposer une photo après la séance')}</b><small>${tr('Facultative, vue seulement par ceux qui voient la séance.')}</small></span><input type="checkbox" class="switch" data-cloud="photo" ${S.settings.feedPhoto !== false ? 'checked' : ''}></label>
    ${pushHTML()}
    <p class="small muted" style="margin-top:12px">${tr('Jamais montrés à personne : tes charges, ton poids, tes repas et ton cycle.')}</p>`;
}
export function accountHTML(extra = '') {
  if (!cloudUser()) return `<p class="small muted" style="margin-bottom:10px">${tr('Un compte sauvegarde tes données et te permet de t\'entraîner avec tes amis.')}</p>
    <button class="primary block" data-action="fr-signin">${tr(S.owner ? 'Me reconnecter' : 'Créer mon compte ou me connecter')}</button>
    <span class="small acc-privacy"><a href="confidentialite.html" target="_blank" rel="noopener">${tr('Confidentialité')}</a> · <a href="conditions.html" target="_blank" rel="noopener">${tr('Conditions d\'utilisation')}</a></span>`;
  const o = cloudState(), p = o.profile || {};
  return `<div class="acc-line"><span class="small muted">${tr('E-mail')}</span><b>${esc(cloudUser().email || '')}</b></div>
    <div class="acc-line"><span class="small muted">${tr('Code ami')}</span><b class="mono">${esc(p.code || '…')}</b></div>
    ${syncLine()}
    <p class="small muted">${tr('Tes données vivent sur ton compte (serveur en Europe), photos comprises : chaque appareil connecté voit les mêmes.')}</p>
    ${hasSecret() || healthOk() !== null ? `<label class="switch-row" style="margin-top:8px"><span><b>${tr('Sauvegarder mon cycle')}</b><small>${tr('Données de santé : jamais montrées à tes amis.')}</small></span><input type="checkbox" class="switch" data-cloud="health" ${healthOk() ? 'checked' : ''}></label>` : ''}
    ${o.vaultLocked ? `<button class="tinted block" data-action="rc-enter" style="margin-top:8px">${tr('Entrer mon ancien code de récupération')}</button>` : ''}
    ${extra}
    <span class="small acc-privacy"><a href="confidentialite.html" target="_blank" rel="noopener">${tr('Confidentialité')}</a> · <a href="conditions.html" target="_blank" rel="noopener">${tr('Conditions d\'utilisation')}</a></span>
    <div class="dt-end"><button class="plain block" data-action="acc-out">${tr('Me déconnecter')}</button>
    <button class="plain block danger-text" data-action="reset">${tr('Effacer mes données')}</button>
    <button class="plain block danger-text" data-action="acc-del">${tr('Supprimer mon compte')}</button></div>`;
}
/** Champ ou interrupteur du groupe Compte (main.ts renvoie ici les « change » avec data-cloud). */
export async function accountChange(t) {
  if (t.dataset.cloud === 'health') { setHealth(t.checked); return; }
  if (t.dataset.cloud === 'push') return pushToggle(t);
  if (t.dataset.cloud === 'photo') { S.settings.feedPhoto = t.checked; save(); return; }
  if (t.dataset.cloud === 'moments') { S.settings.postMoments = t.checked; save(); toast(t.checked ? tr('Tes moments seront publiés') : tr('Tes moments restent pour toi')); return; }
  if (t.dataset.cloud === 'share') { S.settings.share = t.checked; save(); toast(t.checked ? tr('Tes séances seront partagées') : tr('Tes séances restent pour toi')); return; }
  if (t.dataset.cloud === 'name') {
    const n = cleanStr(t.value, 20);
    if (!n) { toast(tr('Choisis un pseudo')); return; }
    try { const p = await cloudRpc('set_profile', { p_name: n }); const o = cloudState(); o.profile = p; cloudPut(o); toast(tr('Pseudo enregistré')); } catch (e) { toast(cloudMsg(e)); }
  }
}

/* =========================================================
   Lien d'invitation reçu (#f=CODE)
   ========================================================= */
export async function onlineInvite(code) {
  code = String(code || '').trim().toUpperCase();
  if (!isFriendCode(code)) { toast(tr('Lien non reconnu')); return false; }
  if (!cloudOn()) { toast(tr('Le mode en ligne n\'est pas encore ouvert')); return false; }
  if (!cloudUser()) { const o = cloudState(); o.invite = code; cloudPut(o); openSignIn(); return true; }
  try { const name = await cloudAddFriend(code); toast(tr('Demande envoyée à {x}', { x: name })); onlineSync(true); return true; }
  catch (e) { toast(cloudMsg(e)); return false; }
}

/* =========================================================
   Actions (main.ts les ajoute à la carte ACTIONS)
   ========================================================= */
export const busy = (el, on = true) => { if (el) { el.disabled = on; el.classList.toggle('busy', on); } };
/** Un duel resté sans réponse laisse la place ; on relit d'abord le compte : l'autre vient peut-être de l'accepter. */
async function dropDead() {
  const L = () => social().challenges.filter((x) => x.t === 'p' && x.e >= dk() && deadDuel(x)); if (!L().length) return;
  if (cloudUser()) await onlineSync(true);
  const D = L(), o = social(); if (!D.length) return;
  o.challenges = o.challenges.filter((x) => !D.includes(x)); save();
  for (const d of D) if (d.online) cloudQueue('leave_challenge', { p_id: d.id }, `leave:${d.id}`);
}
/** Quelqu'un d'autre que moi voit-il mes séances ? */
export const watched = (c = cloudCache()) => friendsOnly(c).length > 0 || (c?.gmembers || []).some((m) => m.user_id !== cloudUser()?.id);
const noAdd = (id) => { const o = cloudState(); o.noadd = { ...(o.noadd || {}), [id]: dk() }; cloudPut(o); };
/** Retire une de mes séances du fil, photo comprise. */
export function unpostSession(id: string) { cloudUnpost(id); dropSessionPhoto(id); const c = cloudCache(); if (c) { const o = cloudState(); const mineOut = (e) => e.data?.u !== id || e.user_id !== cloudUser().id; o.cache.feed = c.feed.filter(mineOut); if (Array.isArray(o.cache.gfeed)) o.cache.gfeed = o.cache.gfeed.filter(mineOut); cloudPut(o); } if (UI.summary && String(UI.summary.posted) === id) { UI.summary.posted = null; UI.summary.unposted = true; } render(); toast(tr('Séance retirée de ton activité')); }
export const ACTIONS_FRIENDS = {
  'duel-new': () => {
    const c = cloudCache(), fr = friendsOnly(c);
    if (duelOn(duelStart(), addDays(duelStart(), 6))) { toast(tr('Tu as déjà un duel pour ces dates')); return; }
    if (!fr.length) { toast(tr('Ajoute d\'abord un ami')); return; }
    const s = duelStart();
    openChoices(tr('Proposer un duel'), fr.map((f) => ({ action: 'duel-pick', data: { id: f.id }, html: `<span class="row nowrap" style="gap:10px;align-items:center">${avatar(f.id, f.name)}<span><b>${esc(f.name)}</b><br><span class="small muted">${tr('chacun en % de son programme')} · ${spanTxt(s, addDays(s, 6))}</span></span></span>` })));
  },
  'duel-pick': async (el) => {
    busy(el); await dropDead(); busy(el, false);
    if (duelOn(duelStart(), addDays(duelStart(), 6))) { toast(tr('Tu as déjà un duel pour ces dates')); render(); return; }
    const s = duelStart();
    const d = addChallenge('p', 100, s, addDays(s, 6), el.dataset.id);
    closeSheet(); render(); buzz([30, 40, 60]);
    // « Annuler » relit d'abord le compte : l'autre vient peut-être d'accepter, le duel tient alors et on le dit
    toast(tr('Duel proposé à {x}', { x: nameOf(el.dataset.id) }), async () => { await onlineSync(true); const o = social(); if (Object.keys(o.challenges.find((x) => x.id === d.id)?.peers || {}).length) { render(); toast(tr('{x} a accepté ton duel', { x: nameOf(d.x) })); return; } o.challenges = o.challenges.filter((x) => x.id !== d.id); if (d.online) cloudQueue('leave_challenge', { p_id: d.id }, `leave:${d.id}`); save(); render(); });
  },
  // v0.10.385 : l'autre l'apprend (avant, il attendait deux jours pour rien). « Annuler » reprend tout
  'duel-no': (el) => {
    const id = el.dataset.id, x = cloudCache()?.challenges?.find((y) => y.id === id), o = social(); o.chLeft = { ...(o.chLeft || {}), [id]: dk() }; save(); render();
    if (!x) return;
    cloudQueue('join_challenge', { p_id: id }, `join:${id}`); cloudQueue('set_score', { p_id: id, p_value: DUEL_NO }, `score:${id}`);
    toast(tr('Duel refusé. {x} le saura, sans la raison.', { x: nameOf(x.owner) }), () => {
      const s = social(); if (s.chLeft) delete s.chLeft[id]; save(); cloudUnqueue(`join:${id}`, `score:${id}`); cloudQueue('leave_challenge', { p_id: id }, `leave:${id}`);
      const k = cloudState(); if (k.cache?.members) { k.cache.members = k.cache.members.filter((m) => m.challenge_id !== id || m.user_id !== cloudUser()?.id); cloudPut(k); } render();
    });
  },
  'acc-vis': (el) => { S.settings.feedVis = ['f', 'p'].includes(el.dataset.k) ? el.dataset.k : 'a'; save(); render(); },
  'fr-signin': () => openSignIn(),
  'si-back': () => openSignIn('email'),
  'gate-retry': () => renderGate(),
  'g-natif': () => googleNatif(),
  'net-retry': async (el) => { busy(el); await onlineSync(true); busy(el, false); if (canRerender()) render(); },   // 25 s sur un réseau muet : parti ailleurs entre-temps, rien ne se redessine sous les doigts
  'gate-skip': () => {
    const o = cloudState(); o.skip = true; cloudPut(o);
    UI.gateOpen = false; UI.gate = null; syncGate();
    if (!S.onboarded) { UI.ob = Math.max(UI.ob || 0, 1); renderOnboard(); }
  },
  'gate-old': () => { UI.gate = { step: 'old' }; renderGate(); },
  'gate-new': () => { UI.gate = { step: 'new' }; renderGate(); },
  'si-send': async (el) => {
    const old = UI.gate?.step === 'old';
    const email = $('#si-email')?.value || '', name = old ? null : cleanStr($('#si-name')?.value, 20);
    if (!old && !name) { toast(tr('Choisis un pseudo')); $('#si-name')?.focus(); return; }
    if (!validEmail(email)) { toast(tr('Adresse e-mail invalide')); $('#si-email')?.focus(); return; }
    UI.signin = { email: cleanEmail(email), name };
    busy(el);
    try { await cloudSendCode(email); if (UI.gate) UI.gate.prev = old ? 'old' : 'new'; openSignIn('code'); } catch (e) { toast(cloudMsg(e)); busy(el, false); }
  },
  'gate-wipe': async () => {
    const b = UI.otherBackup; UI.otherBackup = null; UI.gateHold = false; UI.gate = null; UI.signin = null; closeSheet();
    dropSession(); forgetLocal(); setS(defaults()); await PDB.clear().catch(() => {}); setPhotos([]); UI.tab = 'home';
    if (b) { const r = await restoreBackup(b); claimPhone(); render(true); renderOnboard(); toast(tr('Tes données sont revenues')); if (r.locked) openUnlock(true); return; }
    claimPhone(); save(); UI.ob = 1; render(true); renderOnboard();
  },
  'gate-cancel': async () => { UI.otherBackup = null; UI.gateHold = false; closeSheet(); await cloudSignOut(); UI.gate = { step: 'old' }; renderGate(); render(true); },
  'si-verify': async (el) => {
    const code = ($('#si-code')?.value || '').replace(/\D/g, '');
    if (code.length < 6) { toast(tr('Le code a 6 chiffres')); return; }
    busy(el);
    try { const p = await cloudVerify(UI.signin.email, code, UI.signin.name); if (!S.settings.name && (UI.signin.name || p?.name)) { S.settings.name = UI.signin.name || p.name; save(); } await signInDone(); }
    catch (e) { toast(cloudMsg(e)); busy(el, false); }
  },
  'rc-enter': () => openUnlock(),
  'health-yes': () => { closeSheet(); setHealth(true); render(); },
  'health-no': () => { closeSheet(); setHealth(false); render(); },
  'rc-unlock': async (el) => {
    busy(el);
    try { await unlockVault($('#rc-in')?.value || ''); closeSheet(); render(true); toast(tr('Suivi du cycle retrouvé')); }
    catch (e) { toast(cloudMsg(e)); busy(el, false); }
  },
  'rc-lost': async () => {
    if (!confirm(tr('Sans le code, ton ancien suivi du cycle sauvegardé en ligne ne peut pas revenir. Il sera remplacé par celui de ce téléphone. Continuer ?'))) return;
    await forgetVault(); closeSheet(); render(); healthAskSoon();
  },
  'fr-invite': () => {
    const code = cloudState().profile?.code;
    if (!code) { toast(tr('Code ami pas encore prêt')); return; }
    openShareLink({ title: tr('Inviter un ami'), pair: true, url: inviteLink(code), text: tr('{x} t\'invite à s\'entraîner ensemble sur Stedy', { x: myShown() }),
      note: tr('Ton ami ouvre le lien, crée son compte, et tu reçois sa demande. Tu peux aussi lui donner ton code : {c}.', { c: `<b class="mono">${esc(code)}</b>` }) });
  },
  'fr-mycode': () => {
    const code = cloudState().profile?.code || '…';
    $('#sheet-title').textContent = tr('Mon code ami');
    $('#sheet-body').innerHTML = `<div class="rc-box big">${esc(code)}</div><p class="small muted center" style="margin:10px 0 14px">${tr('Ton ami le tape dans « J\'ai un code ». Tu recevras sa demande.')}</p>
      <button class="primary block with-ic" data-action="fr-invite">${ic('share')}${tr('Envoyer un lien d\'invitation')}</button>`;
    showSheet();
  },
  'fr-add': () => {
    $('#sheet-title').textContent = tr('Ajouter un ami');
    $('#sheet-body').innerHTML = `<p class="small muted center" style="margin:4px 0 12px">${tr('Entre le code ami (8 caractères) ou colle son lien d\'invitation.')}</p>
      <div class="row nowrap" style="gap:8px"><input id="fr-code" enterkeyhint="go" aria-label="${tr('Code ami')}" class="grow mono" maxlength="200" autocapitalize="characters" autocomplete="off" spellcheck="false" placeholder="ABCD2345"><button class="primary" data-action="fr-add-go">${tr('Ajouter')}</button></div>`;
    showSheet(); setTimeout(() => $('#fr-code')?.focus(), 250);
  },
  'fr-add-go': async (el) => {
    const v = $('#fr-code')?.value || '', m = /#f=([A-Za-z0-9]{8})/.exec(v), code = (m ? m[1] : v).trim().toUpperCase();
    if (!isFriendCode(code)) { toast(tr('Code non reconnu : 8 lettres et chiffres')); return; }
    busy(el);
    try { const name = await cloudAddFriend(code); closeSheet(); toast(tr('Demande envoyée à {x}', { x: name })); onlineSync(true); } catch (e) { toast(cloudMsg(e)); busy(el, false); }
  },
  'fr-add-id': async (el) => {
    const code = cloudCache()?.codes?.[el.dataset.id]; if (!code) return; busy(el);
    try { const name = await cloudAddFriend(code); noAdd(el.dataset.id); toast(tr('Demande envoyée à {x}', { x: name })); await onlineSync(true); render(); } catch (e) { toast(cloudMsg(e)); busy(el, false); }
  },
  'fr-accept': async (el) => { busy(el); try { await cloudAnswerFriend(el.dataset.id, true); toast(tr('Vous êtes amis')); buzz([30, 40, 60]); await onlineSync(true); render(); } catch (e) { toast(cloudMsg(e)); busy(el, false); } },
  'fr-refuse': async (el) => { busy(el); try { await cloudAnswerFriend(el.dataset.id, false); noAdd(el.dataset.id); await onlineSync(true); render(); } catch (e) { toast(cloudMsg(e)); busy(el, false); } },
  'fr-open': (el) => openFriend(el.dataset.id),
  'fr-more': (el) => openFriendMore(el.dataset.id),
  'fr-remove': async (el) => {
    const f = cloudCache()?.friends.find((x) => x.id === el.dataset.id);
    if (!f || !confirm(tr('Retirer {x} de tes amis ?', { x: f.name }))) return;
    try { await cloudRemoveFriend(f.id); noAdd(f.id); closeSheet(); toast(tr('Ami retiré')); await onlineSync(true); render(); } catch (e) { toast(cloudMsg(e)); }
  },
  'fr-report-prof': async (el) => {
    if (!confirm(tr('Signaler sa photo ou sa bio à l\'équipe de Stedy ? Vous restez amis ; elle ou il ne saura pas que c\'est toi.'))) return;
    try { await reportItem('profile', null, el.dataset.id, 'photo ou bio (ami)'); toast(tr('Signalé, merci')); } catch (e) { toast(cloudMsg(e)); }
  },
  'fr-block': async (el) => {
    const f = cloudCache()?.friends.find((x) => x.id === el.dataset.id);
    if (!f || !confirm(tr('Bloquer {x} ? Vous ne serez plus amis et aucune demande ne sera possible entre vous. Son pseudo sera signalé à l\'équipe de Stedy.', { x: f.name }))) return;
    try { await cloudBlock(f.id); noteBlock(f.id); await cloudReport(f.id, null, 'bloqué depuis l\'app'); closeSheet(); toast(tr('Bloqué')); await onlineSync(true); render(); } catch (e) { toast(cloudMsg(e)); }
  },
  'fr-nudge': async (el) => {
    busy(el);
    try { await cloudNudge(el.dataset.id); nudgeSent(el.dataset.id); buzz(20); await onlineSync(true); render();
      // v0.10.179 : depuis la fiche d'un défi (« Relancer »), la fiche reste ouverte et le bouton dit que c'est fait ; seule la fiche de l'ami se refait
      if (el.closest('#sheet')) { if (el.classList.contains('fr-nudge-big')) openFriend(el.dataset.id); else { busy(el, false); el.disabled = true; el.textContent = tr('C\'est envoyé'); } } }
    catch (e) { toast(e.code === 'too_many' ? tr('Déjà un message de toi aujourd\'hui') : cloudMsg(e)); busy(el, false); }
  },
  'fr-cheer': async (el) => {
    const id = +el.dataset.id, k = el.dataset.k, c = cloudCache(), me = cloudUser()?.id;
    if (!c || !me) return;
    const known = [...c.feed, ...(c.gfeed || [])].some((e) => e.id === id);   // v0.10.309 : un ami au profil public est aussi dans Découvrir : son bravo reste celui d'un ami (depuis l'accueil, rien ne changeait, et le 2e appui le retirait)
    if (isPubEvent(id) && !known) { pubCheer(id, k); buzz(10); refreshPost(); return; }   // séance publique (js/public.ts)
    const isMine = (x) => x.event_id === id && x.from_user === me, pubWas = PUB.extras.cheers; PUB.extras.cheers = pubWas.filter((x) => !isMine(x));
    // tout de suite à l'écran, puis confirmé (ou annulé) par le serveur
    const prev = c.cheers.slice(), away = !!el.closest?.('.mv-line, .gest-row, .nt-row, .cl-ev, .ch-board');   // donné ailleurs que sous une carte du fil
    const had = c.cheers.find(isMine) || pubWas.find(isMine);   // le bouton allumé par le fil public (bravo donné sur un autre téléphone) se retire aussi
    c.cheers = c.cheers.filter((x) => !isMine(x));
    if (!had || had.kind !== k) c.cheers.unshift({ event_id: id, from_user: me, to_user: [...c.feed, ...(c.gfeed || [])].find((e) => e.id === id)?.user_id, kind: k, created_at: new Date().toISOString() });
    // v0.10.157 : le bouton touché change tout de suite, même dans une fiche que render() ne refait pas (fiche d'un défi) : sinon on retouchait et le bravo partait
    const on = !had || had.kind !== k, mark = (v) => { el.classList?.toggle('on', v); el.setAttribute?.('aria-pressed', String(v)); if (el.closest?.('.nt-row')) { el.disabled = v; el.textContent = tr(v ? 'C\'est envoyé' : 'Bravo'); } };
    const o = cloudState(); o.cache = c; cloudPut(o); buzz(10); mark(on);
    UI.justCheer = on && c.feed.find((e) => e.id === id)?.user_id !== me ? id : null;   // « Un mot avec ? » (feedlife.ts)
    render(); refreshPost();
    if (away && UI.justCheer === id) toast(tr('Bravo envoyé à {x}', { x: nameOf([...c.feed, ...(c.gfeed || [])].find((e) => e.id === id)?.user_id, c) }), () => ACTIONS_FEEDLIFE['post-reply']({ dataset: { id: String(id) } }), tr('Un mot ?'));   // v0.10.286 : depuis l'accueil, rien ne se passait
    // v0.10.264 : le serveur retire un bravo déjà là ; s'il répond « retiré » alors qu'on voulait le donner, on le redonne une fois
    try { const got = await cloudCheer(id, k); if (on && got == null) await cloudCheer(id, k); } catch (e) { const o2 = cloudState(); o2.cache.cheers = prev; cloudPut(o2); PUB.extras.cheers = pubWas; mark(!!had); render(); refreshPost(); toast(cloudMsg(e)); }
  },
  'fr-unpost': (el) => { closeSheet(); unpostSession(el.dataset.id); },
  'fr-join': async (el) => {
    const c = cloudCache(), x = c?.challenges.find((y) => y.id === el.dataset.id);
    if (!x) return;
    busy(el); if (x.t === 'p') await dropDead();
    if (x.t === 'p' && duelOn(x.s, x.e)) { busy(el, false); toast(tr('Tu as déjà un duel pour ces dates')); return; }   // deux duels croisés le même jour
    busy(el); let undo = false;
    try {
      if (x.t === 'p') { await cloudFlush(); undo = cloudState().queue.some((q) => q.key === `leave:${x.id}`); cloudUnqueue(`leave:${x.id}`, `join:${x.id}`, `score:${x.id}`); }   // un refus tout juste annulé part d'abord ; resté en file (panne), il ne doit pas partir après l'accord
      await cloudJoinChallenge(x.id); undo = false;

      const o = social();
      if (!o.challenges.some((y) => y.id === x.id)) o.challenges.push({ id: x.id, t: x.t, g: +x.g, s: x.s, e: x.e, n: x.n, x: exName(x.x || ''), team: !!x.team, ...(x.guild ? { guild: x.guild } : {}), by: nameOf(x.owner, c, true), mine: false, online: true, peers: {}, at: dk() });
      if (o.chLeft?.[x.id]) delete o.chLeft[x.id];
      save(); cloudPushScores(); toast(x.t === 'p' ? tr('Duel accepté, {p}', { p: chPeriodTxt(x.s, x.e) }) : tr('Défi rejoint. À toi de jouer !')); buzz([30, 40, 60]);
      if (el.closest?.('.nt-row')) { busy(el, false); el.disabled = true; el.textContent = tr('C\'est fait'); }
      await onlineSync(true); render();
    } catch (e) { if (undo) cloudQueue('leave_challenge', { p_id: x.id }, `leave:${x.id}`); toast(cloudMsg(e)); busy(el, false); }   // l'accord n'est pas passé : l'annulation du refus reste à envoyer
  },
  // v0.10.0 · alléger : chaque jour de repas de plus d'un an devient une seule ligne (mêmes calories, même série)
  'acc-slim': () => {
    $('#sheet-title').textContent = tr('Alléger les vieux repas ?');
    $('#sheet-body').innerHTML = `<p class="small muted" style="margin:4px 0 12px">${tr('Les repas de plus d\'un an sont regroupés : une ligne par jour, avec le total des calories et des protéines. Ta série et tes bilans ne changent pas ; le détail des aliments de ces jours-là disparaît.')}</p>
      <button class="primary block big" data-action="acc-slim-ok">${tr('Alléger')}</button><button class="plain block" data-action="sheet-close" style="margin-top:6px">${tr('Annuler')}</button>`;
    showSheet();
  },
  'acc-slim-ok': async () => {
    closeSheet();
    const n = slimMeals(S); save(); render();
    if (!n) { toast(tr('Rien à alléger : aucun repas de plus d\'un an')); return; }
    toast(tr(pl(n) ? '{n} jours regroupés' : '{n} jour regroupé', { n }));
    const ok = await backupNow(); render(); if (ok) toast(tr('Synchronisé · {x} en ligne', { x: moTxt(cloudState().backupSize || 0) }));
  },
  'acc-backup': async (el) => { busy(el); const ok = await backupNow(); photoSync(); toast(ok ? tr('Synchronisé') : cloudMsg({ code: cloudState().backupErr })); render(); },
  // Se déconnecter : on synchronise d'abord (sinon on reste connecté), puis on choisit de garder ou non une copie ici.
  'acc-out': () => openSignOut(),
  'out-keep': (el) => signOutNow(el, false),
  'out-wipe': (el) => signOutNow(el, true),
  // Supprimer le compte efface aussi ce téléphone : sans compte, Stedy ne s'utilise pas.
  'acc-del': async () => {
    if (!confirm(tr('Supprimer ton compte ? Ta sauvegarde en ligne, tes amis, ton activité et les données de ce téléphone seront effacés définitivement. Exporte-les avant (Compte et données › Exporter) si tu veux les garder.'))) return;
    try {
      await cloudDeleteAccount();
      dropSession(); forgetLocal(); clearBase(); setS(defaults()); save(); await PDB.clear().catch(() => {}); setPhotos([]); UI.tab = 'home'; UI.gate = { step: 'new' }; UI.ob = 0;
      closeSheet(); render(true); toast(tr('Compte supprimé'));
    } catch (e) { toast(cloudMsg(e)); }
  },
};

/** Déconnexion : les données sont sur le compte ; une copie peut rester sur ce téléphone, ou en être retirée. */
export function openSignOut() {
  $('#sheet-title').textContent = tr('Me déconnecter');
  const only = onlyHere();   // v0.10.233 : l'écran promettait « ton compte garde tout », même quand ce n'était pas vrai
  $('#sheet-body').innerHTML = `<p class="small muted" style="margin:4px 0 12px">${tr('Tes données sont sur ton compte : tu les retrouveras en te reconnectant, ici ou sur un autre appareil.')}</p>
    ${only.length ? `<p class="ob-limit warn" style="margin:0 0 12px">${ic('info')}<span><b>${tr('Sauf ce qui n\'est que sur ce téléphone : {x}.', { x: only.join(', ') })}</b> ${tr('Si tu retires tes données, ce sera perdu : exporte-les d\'abord.')}</span></p>
    <button class="tinted block with-ic" data-action="export" style="margin-bottom:8px">${ic('share')}${tr('Exporter mes données')}</button>` : ''}
    <button class="primary block" data-action="out-keep">${tr('Garder une copie sur ce téléphone')}</button>
    <button class="tinted block danger-text" data-action="out-wipe" style="margin-top:8px">${tr('Retirer mes données de ce téléphone')}</button>
    <p class="small muted" style="margin-top:12px">${tr(only.length ? 'Retire-les si ce téléphone est prêté, partagé ou vendu.' : 'Retire-les si ce téléphone est prêté, partagé ou vendu. Ton compte, lui, garde tout.')}</p>
    <button class="plain block" data-action="sheet-close" style="margin-top:4px">${tr('Annuler')}</button>`;
  showSheet();
}
export async function signOutNow(el, wipe) {
  if (wipe && onlyHere().length && !confirm(tr('Perdre {x} ? Rien de cela n\'est sur ton compte.', { x: onlyHere().join(', ') }))) return;
  busy(el);
  if (S.onboarded && !(await backupNow())) { busy(el, false); toast(tr('Synchronisation impossible ({x}) : ne te déconnecte pas, pour ne rien perdre', { x: cloudMsg({ code: cloudState().backupErr }) })); return; }
  if (wipe) {
    await photoSync();   // les photos d'ici sont en ligne avant de les retirer
    // v0.10.233 : une photo refusée ou un envoi coupé : on n'efface rien
    const up = photoKnown(cloudUser()?.id); if (PHOTOS.some((p) => !up.has(p.id))) { busy(el, false); toast(tr('Tes photos ne sont pas toutes en ligne : réessaie avec du réseau, ou exporte tes données d\'abord')); return; }
  }
  await cloudSignOut(); resetPub();
  if (wipe) {
    dropSession(); forgetLocal(); setS(defaults()); await PDB.clear().catch(() => {}); setPhotos([]); clearBase(); UI.tab = 'home'; UI.ob = 0;
    save();
  }
  UI.gate = { step: 'old' }; closeSheet(); render(true); toast(wipe ? tr('Déconnexion réussie, données retirées de ce téléphone') : tr('Déconnexion réussie'));
}

/* Démarrage : session reprise, fil rafraîchi, et de nouveau au retour dans l'app. */
export function onlineBoot() {
  if (!cloudBoot()) return false;
  try {
    // au retour dans l'app : on relit le compte (un autre appareil a pu changer quelque chose) ; en partant : on envoie
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') backupNow();
      else { const go = () => { backupNow(); onlineSync(); }; if (cloudLate()) setTimeout(go, 0); else go(); }   // v0.10.289 : une attente morte pendant la veille laisse la place
    });
    addEventListener('online', () => { backupNow(); if (onlineErr) onlineSync(true); });
  } catch (e) { /* hors navigateur */ }
  // une fusion a changé ce téléphone : on redessine, sauf au milieu d'une séance ou d'une feuille ouverte
  // v0.9.89 : une séance faite sur l'autre appareil change les scores et le résumé : on les renvoie
  setOnSynced(() => { if (cloudUser()) { cloudPushSummary(); cloudPushScores(); } if (canRerender()) render(); });
  if (cloudUser()) { onlineSync(true); backupSoon(1500); }
  return true;
}
