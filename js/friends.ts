import { tr } from './i18n.ts';
import { AV_COLORS, amisFeedHTML, avatar, dropSessionPhoto } from './amis.ts';
import { CLOUD, cleanEmail, cloudAddFriend, cloudAnswerFriend, cloudBlock, cloudBoot, cloudCache, cloudCheer, cloudDeleteAccount, cloudGoogle, cloudInvitePreview, cloudJoinChallenge, cloudMsg, cloudNonce, cloudNudge, cloudOn, cloudPostSession, cloudPushScores, cloudPushSummary, cloudPut, cloudQueue, cloudRefresh, cloudRemoveFriend, cloudReport, cloudRpc, cloudSendCode, cloudSignOut, cloudState, cloudUnpost, cloudUser, cloudVerify, validEmail } from './cloud.ts';
import { clubInvites, confirmClubJoin } from './clubs.ts';
import { $, S, UI, addDays, daysBetween, defaults, dk, esc, exName, fmtDate, forgetLocal, fromKey, round1, save, setS, weekStart } from './core.ts';
import { cyc } from './cycle.ts';
import { defaultVis, duoInvites, friendActsHTML, friendExtrasHTML, friendLine, momentsOn, refreshPost } from './feedlife.ts';
import { mountLumi } from './fx.ts';
import { lumi } from './home.ts';
import { onlineLevel } from './level.ts';
import { renderOnboard } from './main.ts';
import { avOf, heroHTML, monthYear, showcaseHTML, syncProfile } from './profile.ts';
import { PDB, setPhotos } from './progress.ts';
import { friendFollowHTML, isPubEvent, modLineHTML, myPub, pubCheer, pubForMe, pubOn, pubSettingsHTML, refreshFollowBtn, reportItem } from './public.ts';
import { PAGES, canRerender, render } from './render.ts';
import { CH_TYPES, activeDuel, addChallenge, appUrl, chGoal, chPeriodTxt, chVal, challengeState, cleanStr, isDay, myName, openShareLink, parseChallenge, readLink, social } from './social.ts';
import { BACKUP_MAX, backupNow, backupShare, backupSoon, clearBase, forgetVault, hasSecret, healthOk, healthToAsk, moTxt, phoneIsEmpty, photoSync, restoreBackup, setOnSynced, slimMeals, syncAfterSignIn, unlockVault } from './sync.ts';
import { buzz, closeSheet, ic, openChoices, showSheet, toast } from './ui.ts';

/* Forme · friends.ts : le social en ligne (compte facultatif).
   · Connexion par code e-mail, pseudo, sauvegarde automatique (sync.ts).
   · Amis : invitation par lien ou QR, code à 8 caractères ; accepter, retirer, bloquer.
   · Activité des amis : nom de la séance, durée, séries, records. Jamais les charges, le poids, les repas, le cycle.
   · Encouragements en un geste (pas de texte libre), relance « Motiver » une fois par jour.
   · Défis en ligne : scores à jour tout seuls, défis d'équipe (on additionne).
   Le compte est obligatoire (écran de connexion plus bas) ; seul un CLOUD non réglé dans cloud.ts garde l'app 100 % locale (tests, développement).
   Module ES : il importe ce qu'il utilise des autres fichiers de js/ (point d'entrée : js/app.ts). */

export const CHEERS = { bravo: { ic: 'heart', label: 'Bravo' }, force: { ic: 'zap', label: 'Costaud' }, feu: { ic: 'flame', label: 'En feu' } };   // clés fixées par le serveur
export const NUDGE_DAYS = 3;   // « Motiver » apparaît après 3 jours sans séance

/* ---------- Petits outils ---------- */
export const isFriendCode = (s) => /^[A-HJ-NP-Z2-9]{8}$/.test(String(s || '').trim().toUpperCase());
export const inviteLink = (code) => `${appUrl()}#f=${code}`;
export const shareOn = () => S.settings.share !== false;
export function agoTxt(iso, now = Date.now()) {
  const t = typeof iso === 'number' ? iso : Date.parse(iso);
  if (!t) return '';
  const m = Math.max(0, Math.round((now - t) / 60000));
  if (m < 2) return 'à l\'instant';
  if (m < 60) return `il y a ${m} min`;
  const h = Math.round(m / 60);
  if (h < 24) return `il y a ${h} h`;
  const d = Math.round(h / 24);
  return d === 1 ? 'hier' : d < 7 ? `il y a ${d} jours` : `le ${new Date(t).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}`;
}
/** Jours depuis la dernière séance d'un ami (d'après son résumé), ou null. */
export const idleDays = (f) => (f?.sum?.last && isDay(f.sum.last) ? daysBetween(f.sum.last, dk()) : null);
export const nameOf = (id, c = cloudCache()) => (id === cloudUser()?.id ? 'Toi' : c?.names?.[id] || (c?.friends?.some((f) => f.id === id) ? 'Un ami' : 'Quelqu\'un'));   // v0.9.90 : un inconnu n'est pas « un ami »
/** Amis déjà relancés (« Motiver ») ces 20 dernières heures. */
export const nudgedToday = (c = cloudCache(), me = cloudUser()?.id) => new Set<any>((c?.nudges || []).filter((n) => (n.kind || 'nudge') === 'nudge' && n.from_user === me && Date.now() - Date.parse(n.created_at) < 20 * 3600e3).map((n) => n.to_user));
export const friendsOnly = (c = cloudCache()) => (c?.friends || []).filter((f) => f.status === 'friend');

/* ---------- Rafraîchir : au démarrage, au retour dans l'app (2 min au plus souvent), après une action ---------- */
export let onlineBusy = null, onlineLast = 0;
export function onlineSync(force = false) {
  if (!cloudUser()) return Promise.resolve(null);
  if (onlineBusy) return onlineBusy;
  if (!force && Date.now() - onlineLast < 120e3) return Promise.resolve(cloudCache());
  onlineLast = Date.now();
  onlineBusy = cloudRefresh()
    .then((c) => { syncChallenges(c); syncProfile(c?.me).then(() => { onlineLevel(c?.me); if (UI.tab === 'settings' && canRerender()) render(); }).catch(() => {}); photoSync().then((n) => { if (n && UI.tab === 'progress' && !S.active) render(); }); healthAskSoon();
      delete (PAGES as any).friends;   // v0.9.90 : la page Amis gardée en mémoire sera refaite avec le fil frais
      if (['home', 'settings', 'friends'].includes(UI.tab) && canRerender()) render(); return c; })
    .catch(() => null)
    .finally(() => { onlineBusy = null; });
  return onlineBusy;
}
/** Défis en ligne déjà présents chez moi : on garde leur liste de membres à jour (scores des autres). */
export function syncChallenges(c) {
  if (!c) return;
  const me = cloudUser()?.id;
  joinClubChallenges(c, me);
  for (const x of social().challenges) {
    if (!x.online) continue;
    const peers = {};
    for (const m of c.members.filter((m) => m.challenge_id === x.id && m.user_id !== me)) peers[m.user_id] = { n: nameOf(m.user_id, c), v: +m.value || 0, at: String(m.updated_at || '').slice(0, 10) };
    x.peers = peers;
  }
}
/** Défis de mes clubs : j'y suis inscrit d'office (sauf si je l'ai quitté), sur ce téléphone et en ligne. */
export function joinClubChallenges(c, me = cloudUser()?.id, today = dk()) {
  const o = social(), mine = new Set<any>((c.guilds || []).map((g) => g.id)), left = o.chLeft || {};
  let added = 0;
  for (const x of c.challenges || []) {
    if (!x.guild || !mine.has(x.guild) || x.e < today || left[x.id] || o.challenges.some((y) => y.id === x.id)) continue;
    o.challenges.push({ id: x.id, t: x.t, g: +x.g, s: x.s, e: x.e, n: x.n, x: exName(x.x || ''), team: true, guild: x.guild, by: x.owner === me ? '' : nameOf(x.owner, c), mine: x.owner === me, online: true, peers: {}, at: today });
    cloudQueue('join_challenge', { p_id: x.id }, `join:${x.id}`);
    added++;
  }
  if (added) { save(); cloudPushScores(); }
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
  if (shareOn()) { cloudPostSession(s); if (UI.summary) UI.summary.posted = s.id; }
}
/** Ligne du récap : « Partagée avec tes amis · Ne pas partager ». */
export function onlineSumLine() {
  const s = UI.summary;
  if (!cloudUser() || !s) return '';
  if (s.unposted) return `<p class="small muted center sum-shared">${ic('lock')}Séance gardée pour toi.</p>`;
  if (!s.posted) return '';
  const first = !cloudState().sharedOnce;
  if (first) { const o = cloudState(); o.sharedOnce = true; cloudPut(o); }
  return `<div class="sum-shared"><p class="small muted">${ic('users')}<span>Partagée avec tes amis${first ? ' : le nom de la séance, sa durée, tes séries et tes records. Jamais tes charges.' : '.'}</span></p>
    <button class="plain mini" data-action="fr-unpost" data-id="${esc(s.posted)}">Ne pas partager</button></div>`;
}

/* =========================================================
   Accueil : une seule ligne, la plus utile
   ========================================================= */
/** Sans compte : un seul appel discret sur l'accueil, une fois quelques séances faites. */
export function onlineHomeInvite() {
  if (!cloudOn() || cloudUser() || CLOUD.required || !(CLOUD.google || CLOUD.email) || S.sessions.length < 2 || S.settings.socialHide) return '';
  return `<button class="ch-line soc-line" data-action="fr-signin">${ic('users')}<span class="grow">${tr('Entraîne-toi avec un ami')}</span>${ic('chevR', 'chev')}</button>`;
}
export function onlineHomeLine() {
  const c = cloudUser() && cloudCache();
  if (!c) return '';
  const me = cloudUser().id, seen = Date.parse(cloudState().seenAt || 0) || 0;
  const req = c.friends.filter((f) => f.status === 'received');
  const nud = c.nudges.filter((n) => (n.kind || 'nudge') === 'nudge' && n.to_user === me && Date.parse(n.created_at) > seen);
  const chs = c.cheers.filter((x) => x.to_user === me && Date.parse(x.created_at) > seen);
  const today = dk(), fr = friendsOnly(c);
  const trained = [...new Set<any>(c.feed.filter((e) => e.user_id !== me && dk(new Date(e.created_at)) === today && ['session', 'cardio'].includes(e.kind)).map((e) => e.user_id))].map((id) => nameOf(id, c));
  const names = (arr) => (arr.length === 1 ? arr[0] : arr.length === 2 ? `${arr[0]} et ${arr[1]}` : `${arr[0]}, ${arr[1]} et ${arr.length - 2} autre${arr.length > 3 ? 's' : ''}`);
  let txt = '', icn = 'users';
  const duo = duoInvites(c, me)[0];
  const inv = clubInvites(c, me)[0];
  if (inv && Date.parse(inv.created_at) > seen) return `<button class="ch-line soc-line" data-action="club-inv-see">${ic('users')}<span class="grow">${esc(nameOf(inv.from_user, c))} t'invite dans le club « ${esc(inv.data?.n || '')} »</span>${ic('chevR', 'chev')}</button>`;
  if (duo && Date.parse(duo.created_at) > seen) return `<button class="ch-line soc-line" data-action="duo-go" data-id="${duo.id}">${ic('users')}<span class="grow">${esc(nameOf(duo.from_user, c))} te propose « ${esc(duo.data?.n || 'sa séance')} » ensemble</span>${ic('chevR', 'chev')}</button>`;
  if (req.length) { txt = req.length === 1 ? `${esc(req[0].name)} veut être ton ami` : `${req.length} demandes d'amis`; icn = 'user'; }
  else if (nud.length) { txt = `${esc(names([...new Set<any>(nud.map((n) => nameOf(n.from_user, c)))]))} t'attend pour ta prochaine séance`; icn = 'bell'; }
  else if (chs.length) { txt = `${esc(names([...new Set<any>(chs.map((x) => nameOf(x.from_user, c)))]))} t'encourage`; icn = 'heart'; }
  else if (trained.length) txt = `${esc(names(trained))} ${trained.length > 1 ? 'se sont entraînés' : 's\'est entraîné'} aujourd'hui`;
  else if (!fr.length && !req.length) return `<button class="ch-line soc-line" data-action="friends-open">${ic('users')}<span class="grow">${tr('Entraîne-toi avec un ami')}</span>${ic('chevR', 'chev')}</button>`;
  else return '';
  return `<button class="ch-line soc-line" data-action="friends-open">${ic(icn)}<span class="grow">${txt}</span>${ic('chevR', 'chev')}</button>`;
}
/* =========================================================
   Profil › Amis et défis (en ligne)
   ========================================================= */
export function onlineCard() {
  if (!cloudOn()) return '';
  if (!cloudUser()) {
    return `<div class="card social-card soc-join">
      <div class="soc-join-h">${ic('users')}<b>Entraîne-toi avec tes amis</b></div>
      <p class="small muted">Avec un compte : tes amis voient quand tu t'entraînes et t'encouragent, vous lancez des défis ensemble, et tes données sont sauvegardées si tu changes de téléphone.</p>
      <button class="primary block" data-action="fr-signin">Créer mon compte</button>
      <p class="small muted center soc-fine">Tes charges, ton poids, tes repas et ton cycle ne sont jamais montrés à tes amis.</p>
    </div>`;
  }
  return amisFeedHTML();
}
/** Défis lancés par mes amis que je n'ai pas encore rejoints. */
export function openFriendChallenges(c, me) {
  const mine = new Set<any>(social().challenges.map((x) => x.id));
  return c.challenges.filter((x) => !x.guild && x.t !== 'p' && x.owner !== me && !mine.has(x.id) && x.e >= dk() && c.friends.some((f) => f.id === x.owner && f.status === 'friend'));
}
export function friendChallenges(c, me) {
  const open = openFriendChallenges(c, me);
  return open.length ? `<div class="soc-sub">Défis de tes amis</div>${friendChallengeRows(open, c)}` : '';
}
export function friendChallengeRows(open, c) {
  return `${open.map((x) => `<div class="fr-row"><span class="ch-ic">${ic(x.team ? 'users' : CH_TYPES[x.t]?.ic || 'flag')}</span>
    <span class="grow"><b>${esc(x.n)}</b><small>par ${esc(nameOf(x.owner, c))} · ${x.team ? 'en équipe · ' : ''}jusqu'au ${fmtDate(x.e, { day: 'numeric', month: 'short' })}</small></span>
    <button class="primary mini" data-action="fr-join" data-id="${esc(x.id)}">Rejoindre</button></div>`).join('')}`;
}
/* ---------- Duel de la semaine (v0.9.15) : 1 contre 1, chacun en % de son propre programme ---------- */
export const RECRUIT = 3;   // badge « Recruteur » : 3 amis inscrits avec mon lien
export function duelProposals(c, me) {
  const left = social().chLeft || {}, mine = new Set<any>(social().challenges.map((x) => x.id));
  return (c?.challenges || []).filter((x) => x.t === 'p' && x.x === me && x.owner !== me && x.e >= dk() && !mine.has(x.id) && !left[x.id]
    && (c.friends || []).some((f) => f.id === x.owner && f.status === 'friend'));
}
export function duelPropsHTML(c, me) {
  return duelProposals(c, me).map((x) => `<div class="fr-row req">${avatar(x.owner, nameOf(x.owner, c))}<span class="grow"><b>${esc(nameOf(x.owner, c))}</b><small>te propose un duel · du ${fmtDate(x.s, { day: 'numeric' })} au ${fmtDate(x.e, { day: 'numeric', month: 'short' })}</small></span>
      <button class="primary mini" data-action="fr-join" data-id="${esc(x.id)}">Accepter</button><button class="plain mini" data-action="duel-no" data-id="${esc(x.id)}" aria-label="Refuser le duel">${ic('x')}</button></div>`).join('');
}
/** label = false (onglet Défis, v0.9.48) : la carte seule ; les propositions vont dans « À rejoindre ». */
export function duelHTML(c, me, label = true) {
  const d = activeDuel(), props = label ? duelPropsHTML(c, me) : '';
  if (!d) return props ? `<div class="section-label">Duel de la semaine</div><div class="card social-card">${props}</div>` : '';
  const st: any = challengeState(d), oid = d.mine ? d.x : Object.keys(d.peers || {})[0] || 'x', oname = d.mine ? nameOf(d.x, c) : d.by || 'Ton ami';
  const waiting = !Object.keys(d.peers || {}).length, total = Math.max(1, st.v + st.other);
  const line = st.soon ? `Commence lundi ${fmtDate(d.s, { day: 'numeric', month: 'long' })}.` : waiting ? `En attente de ${esc(oname)}.` : st.over ? (st.won ? 'Gagné, bravo !' : st.tie ? 'Égalité : bravo à vous deux.' : `${esc(oname)} l'emporte cette fois.`)
    : `En % de vos programmes : chacun a ses chances. ${st.left ? `Encore ${st.left} jour${st.left > 1 ? 's' : ''}.` : 'Dernier jour.'}`;
  return `${label ? '<div class="section-label">Duel de la semaine</div>' : ''}
    <button class="card duel" data-action="ch-open" data-id="${esc(d.id)}">
      <span class="duel-vs"><span class="side">${avatar(me, myName(), true)}<b>${st.v} %</b><small>Toi</small></span><span class="vs">VS</span>
        <span class="side">${avatar(oid, oname)}<b>${waiting ? '…' : `${st.other} %`}</b><small>${esc(oname)}</small></span></span>
      <span class="duel-bar" aria-hidden="true"><i style="width:${(st.v / total) * 100}%"></i><u style="width:${waiting ? 0 : (st.other / total) * 100}%"></u></span>
      <span class="small muted duel-line">${line}</span></button>
    ${props ? `<div class="card social-card">${props}</div>` : ''}`;
}
/** Parrainage : combien de personnes ont créé leur compte avec mon lien. */
export function recruitHTML(c) {
  const n = +(c?.invited || 0), left = Math.max(0, RECRUIT - n);
  return `<div class="section-label">Grâce à toi</div>
    <div class="card recruit"><span class="recruit-n">${n}</span><span class="grow"><b>${n ? `${n > 1 ? 'personnes ont' : 'personne a'} rejoint Forme avec ton lien` : 'Invite tes amis sur Forme'}</b>
      <small>${left ? `Encore ${left} pour le badge Recruteur` : 'Badge Recruteur gagné, merci !'}</small></span>
      <button class="tinted mini with-ic" data-action="fr-invite">${ic('share')}Inviter</button></div>`;
}
/** Carte d'un ami : régularité, rang, records, badges. Ni charges, ni poids, ni repas, ni cycle. */
export function openFriend(id) {
  const c = cloudCache(), f = c?.friends.find((x) => x.id === id);
  if (!f) return;
  const idle = idleDays(f);
  $('#sheet-title').textContent = f.name;
  // v0.9.83 : la fiche se lit de haut en bas : qui, quoi faire ensemble, votre série, ses séances ; le reste dans « Plus d'options »
  $('#sheet-body').innerHTML = `${heroHTML({ ...f, line: friendLine(f) }, avatar(f.id, f.name, false, 'xl'))}
    ${friendActsHTML(f)}
    ${idle == null || idle >= NUDGE_DAYS ? (nudgedToday(c).has(f.id) ? '<button class="plain block" disabled>Motivé aujourd\'hui</button>'
      : `<button class="tinted block with-ic fr-nudge-big" data-action="fr-nudge" data-id="${f.id}">${ic('bell')}Motiver ${esc(f.name)}</button>`) : ''}
    ${friendExtrasHTML(f, c)}
    ${showcaseHTML(f.showcase, 'Sa vitrine')}
    ${friendFollowHTML(f)}
    <p class="small muted" style="margin:12px 0">${f.since ? `Amis depuis ${monthYear(f.since)}. ` : ''}Seuls ces totaux sont partagés entre amis : jamais les charges, le poids, les repas ni le cycle.</p>
    <button class="plain block" data-action="fr-more" data-id="${f.id}">Plus d'options</button>`;
  showSheet();
  if (f.handle && pubForMe()) refreshFollowBtn(f.id);
}
export function openFriendMore(id) {
  const f = cloudCache()?.friends.find((x) => x.id === id);
  if (!f) return;
  openChoices(f.name, [
    { action: 'fr-remove', data: { id }, html: '<b>Retirer de mes amis</b>' },
    ...(f.bio || avOf(f.id)[0] === 'photo' ? [{ action: 'fr-report-prof', data: { id }, html: '<b>Signaler sa photo ou sa bio</b>' }] : []),
    { action: 'fr-block', data: { id }, html: '<b class="danger-text">Bloquer et signaler</b>' },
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
export function openSignIn(step = 'email') {
  if (!cloudUser()) UI.gateOpen = true;
  UI.gate = UI.gate || { step: 'new' };
  if (step === 'code') UI.gate.step = 'code';
  else if (UI.gate.step === 'code') UI.gate.step = UI.gate.prev || 'new';
  renderGate();
}
export function gateHTML() {
  const g = UI.gate || (UI.gate = { step: 'new' }), si = UI.signin || {}, inv = cloudState().invite;
  const n = S.sessions.length, legacy = S.onboarded && !phoneIsEmpty();
  if (g.step === 'code') {
    return `<h2 class="ob-title" id="gate-title">Ton code</h2>
      <p class="ob-text">Envoyé à <b>${esc(si.email || '')}</b>. Regarde aussi dans les indésirables.</p>
      <input id="si-code" class="si-code" inputmode="numeric" autocomplete="one-time-code" maxlength="7" placeholder="123456" aria-label="Code reçu par e-mail">
      <button class="primary block big" data-action="si-verify">Valider</button>
      <button class="plain block gate-alt" data-action="si-back">Changer d'adresse</button>`;
  }
  const ways = signInWays();
  const old = ways.email && g.step === 'old';
  const pv = invitePreviewName();
  const title = old ? 'Content de te revoir' : legacy ? 'Forme passe aux comptes' : pv != null ? (pv ? `Rejoins ${pv}` : 'Crée ton compte') : 'Salut, moi c\'est Lumi';
  const text = old ? 'Entre ton e-mail : un code arrive, et tes données reviennent sur ce téléphone.'
    : legacy ? `Crée ton compte pour continuer : ${n ? `tes ${n} séance${n > 1 ? 's' : ''} ${n > 1 ? 'sont sauvegardées' : 'est sauvegardée'}` : 'tes données sont sauvegardées'}, et tu peux t'entraîner avec tes amis.`
    : pv != null ? 'Crée ton compte en 30 secondes, puis je te prépare un programme et une nutrition à ta mesure.'
    : inv ? 'Un ami t\'invite ! Crée ton compte, puis je te prépare un programme et une nutrition à ta mesure.'
    : 'Crée ton compte, puis je te prépare un programme et une nutrition à ta mesure.';
  if (!ways.email) {   // Google seul (en attendant l'envoi d'e-mails)
    return `<h2 class="ob-title" id="gate-title">${title}</h2>
      <p class="ob-text">${esc(text)}</p>
      <div class="gate-google" id="g-btn"></div>
      ${gateSkipHTML()}
      <p class="small muted gate-fine">Forme ne reçoit de Google que ton prénom et ton adresse e-mail. Tes charges, ton poids, tes repas et ton cycle ne sont jamais montrés à tes amis. <a href="confidentialite.html" target="_blank" rel="noopener">Confidentialité</a></p>`;
  }
  return `<h2 class="ob-title" id="gate-title">${title}</h2>
    <p class="ob-text">${esc(text)}</p>
    ${ways.google ? '<div class="gate-google" id="g-btn"></div><div class="gate-or"><span>ou avec ton e-mail</span></div>' : ''}
    ${old ? '' : `<label class="field"><span>Ton pseudo (visible par tes amis)</span><input id="si-name" maxlength="20" autocomplete="nickname" value="${esc(si.name ?? S.settings.name ?? '')}"></label>`}
    <label class="field"><span>Ton e-mail</span><input id="si-email" type="email" inputmode="email" autocomplete="email" autocapitalize="off" spellcheck="false" value="${esc(si.email || '')}"></label>
    <button class="primary block big" data-action="si-send">Recevoir mon code</button>
    <button class="plain block gate-alt" data-action="${old ? 'gate-new' : 'gate-old'}">${old ? 'Créer un compte' : 'J\'ai déjà un compte'}</button>
    ${gateSkipHTML()}
    <p class="small muted gate-fine">Pas de mot de passe : un code à 6 chiffres arrive par e-mail. Tes charges, ton poids, tes repas et ton cycle ne sont jamais montrés à tes amis. <a href="confidentialite.html" target="_blank" rel="noopener">Confidentialité</a></p>`;
}
/** Compte facultatif : on peut passer (ou refermer l'écran si on l'a rouvert soi-même). */
export function gateSkipHTML() {
  if (CLOUD.required) return '';
  return UI.gateOpen && cloudState().skip ? '<button class="plain block gate-alt" data-action="gate-skip">Plus tard</button>'
    : '<button class="plain block gate-alt gate-skip" data-action="gate-skip">Continuer sans compte</button>';
}
export function renderGate() {
  let el = $('#gate');
  if (!el) { el = document.createElement('div'); el.id = 'gate'; el.className = 'onboard gate'; document.body.appendChild(el); }
  const step = UI.gate?.step || 'new';
  el.innerHTML = `<div class="ob-card card gate-card gate-${step}" role="dialog" aria-modal="true" aria-labelledby="gate-title">
    ${step === 'code' ? '' : invitePreviewHTML() || `<div class="gate-lumi" data-lumi>${lumi('happy', 96, 'bob')}</div>`}
    <div class="ob-slide" key="${step}">${gateHTML()}</div></div>`;
  if (typeof mountLumi === 'function') mountLumi(el);
  if (step === 'code') setTimeout(() => $('#si-code')?.focus(), 250);
  else mountGoogle();
}

/* ---------- Invitation reçue avant d'avoir un compte : qui invite, et à quoi (v0.9.15) ----------
   Ami (#f=) et club (#c=) : aperçu lu sur le serveur sans compte (prénom, club, défi en cours, rien d'autre).
   Défi par lien (#d=) : tout est dans le lien. */
export function inviteKey() {
  const o = cloudState();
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
    return box(peer ? avatar(`p-${peer.pid}`, peer.n) : `<span class="inv-ic">${ic('flag')}</span>`, peer ? `${esc(peer.n)} te lance un défi` : 'Un défi pour toi', esc(c.n),
      `${chPeriodTxt(c.s, c.e)}${peer?.v ? ` · ${esc(peer.n)} en est à ${chVal(c, peer.v)}` : ''}`);
  }
  const key = `${k.kind}:${k.code}:${k.by}`;
  if (UI.invPrev?.key !== key) {
    UI.invPrev = { key, r: null, by: null, done: false };
    Promise.all([cloudInvitePreview(k.kind, k.code).catch(() => null), k.by ? cloudInvitePreview('f', k.by).catch(() => null) : null])
      .then(([r, by]) => { if (UI.invPrev?.key !== key) return; UI.invPrev = { key, r, by, done: true }; if ($('#gate') && !$('#si-email')?.value && !$('#si-name')?.value) renderGate(); });
  }
  const P = UI.invPrev;
  if (!P.done) return '<div class="inv-prev wait"><div class="inv-avs"><span class="am-av"></span></div><small>Invitation…</small></div>';
  if (k.kind === 'f') {
    if (!P.r?.name) return '';
    return box(avatar(`f-${k.code}`, P.r.name), `${esc(P.r.name)} t'invite sur Forme`, 'Entraînez-vous ensemble', 'Vous verrez vos séances, vous vous encouragerez, et vos séries à deux commenceront.');
  }
  const g = P.r;
  if (!g?.name) return '';
  const col = AV_COLORS[Math.min(AV_COLORS.length - 1, Math.max(0, +g.color || 0))], ch = g.ch;
  const avs = `<span class="am-av" style="--a1:${col[0]};--a2:${col[1]}" aria-hidden="true">${esc([...g.name][0].toUpperCase())}</span>${P.by?.name ? avatar(`f-${k.by}`, P.by.name) : ''}`;
  const left = ch ? Math.max(0, daysBetween(dk(), ch.e)) : 0;
  return box(avs, P.by?.name ? `${esc(P.by.name)} t'invite dans le club` : 'Invitation dans le club', esc(g.name), `${g.members} membre${g.members > 1 ? 's' : ''}`,
    ch ? `<div class="inv-ch"><b>${esc(ch.n)}</b>${gauge(+ch.v, +ch.g)}<small>${chVal({ t: ch.t }, round1(+ch.v))} / ${chGoal({ t: ch.t, g: +ch.g })} · encore ${left} jour${left > 1 ? 's' : ''}</small></div>` : '');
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
  try {
    const g = await loadGoogle(), n = await cloudNonce();
    if (!document.body.contains(box)) return;   // l'écran a changé pendant le chargement
    GOOGLE.nonce = n.raw;
    g.accounts.id.initialize({ client_id: CLOUD.google, nonce: n.hashed, callback: googleDone, ux_mode: 'popup', use_fedcm_for_button: true, itp_support: true, auto_select: false });
    g.accounts.id.renderButton(box, { type: 'standard', theme: 'outline', size: 'large',   // bouton blanc : bien visible sur la carte claire comme sombre
      shape: 'pill', text: 'continue_with', logo_alignment: 'center', locale: 'fr', width: Math.max(200, Math.min(400, Math.round(box.clientWidth || 300))) });
  } catch (e) {   // hors ligne ou script bloqué
    if (CLOUD.email) { box.hidden = true; box.nextElementSibling?.setAttribute('hidden', ''); return; }   // il reste l'e-mail
    box.innerHTML = `<div class="gate-off"><p class="small muted">Google ne répond pas. Vérifie ta connexion à Internet.</p>
      <button class="tinted block" data-action="gate-retry">Réessayer</button></div>`;
  }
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
  else if (el && !el.classList.contains('closing')) { el.classList.add('closing'); setTimeout(() => el.remove(), 320); }
}
export async function signInDone() {
  closeSheet();
  toast('Connecté');
  let r = null;
  try { r = await syncAfterSignIn(); } catch (e) {
    // v0.9.89 : ce téléphone appartient à un autre compte et la vérification n'a pas pu se faire : on ne garde pas la session
    if (S.owner && S.owner !== cloudUser()?.id && !phoneIsEmpty()) { await cloudSignOut(); toast('Connexion interrompue (réseau) : réessaie.'); UI.gateHold = false; syncGate(); return render(); }
    toast(cloudMsg(e));
  }
  // téléphone d'un autre compte : l'écran de connexion reste par-dessus ses données jusqu'au choix
  if (r && r.other) { UI.gateHold = true; return openOtherPhone(r.backup); }
  UI.gate = null; UI.signin = null; UI.gateOpen = false; syncGate();
  claimPhone();
  const o = cloudState();
  if (o.invite) {
    const code = o.invite; delete o.invite; cloudPut(o);
    try { const name = await cloudAddFriend(code); await cloudRpc('set_inviter', { p_code: code }); toast(`Demande envoyée à ${name}`); } catch (e) { /* code périmé : tant pis */ }
  }
  const o2 = cloudState();
  if (o2.clubInvite) {   // lien de club ouvert avant d'avoir un compte
    const code = o2.clubInvite, by = o2.clubInviter; delete o2.clubInvite; delete o2.clubInviter; cloudPut(o2);
    if (by) cloudRpc('set_inviter', { p_code: by }).catch(() => {});   // parrainage
    setTimeout(() => confirmClubJoin(code), 900);   // v0.9.69 : on montre le club et on demande avant d'entrer
  }
  await onlineSync(true);
  render(true);
  if (!S.onboarded) { UI.ob = Math.max(UI.ob || 0, 1); renderOnboard(); if (r === 'saved') toast('Aucune sauvegarde sur ce compte : termine la présentation'); return; }
  renderOnboard();
  if (r === 'merged') toast('Ce téléphone et ton compte sont réunis');
  if (r === 'restored') toast('Tes données sont revenues');
  if (r === 'restored-locked') return openUnlock(true);
  healthAskSoon();
}
/** Ce téléphone appartient désormais au compte connecté (sert à repérer un autre compte à la prochaine connexion). */
export function claimPhone() { const id = cloudUser()?.id; if (id && S.owner !== id) { S.owner = id; save(); } }
/** Ce téléphone contient les données d'un autre compte : on ne les mélange jamais au sien. */
export function openOtherPhone(b) {
  UI.otherBackup = b;
  $('#sheet-title').textContent = 'Un autre compte';
  $('#sheet-body').innerHTML = `<p class="small muted" style="margin:4px 0 12px">Ce téléphone contient les données d'un autre compte Forme. Pour continuer avec le tien, elles seront retirées de ce téléphone (y compris ses photos). La sauvegarde en ligne de l'autre compte ne bouge pas.</p>
    <button class="primary block" data-action="gate-wipe">${b ? 'Retirer et reprendre ma sauvegarde' : 'Retirer et commencer'}</button>
    <button class="plain block" data-action="gate-cancel" style="margin-top:8px">Annuler</button>`;
  showSheet(); $('#sheet').classList.add('top');
}
/* ---------- Cycle et grossesse dans la sauvegarde : accord explicite (données de santé, RGPD art. 9) ---------- */
export function healthAskSoon() {
  if (!healthToAsk() || S.active || UI.healthAsked) return;
  setTimeout(() => { if (healthToAsk() && !S.active && $('#sheet')?.hidden !== false && !$('#gate') && !$('#onboard')) openHealthAsk(); }, 600);
}
export function openHealthAsk() {
  UI.healthAsked = true;   // une fois par ouverture de l'app au plus : « Plus tard » ne harcèle pas
  $('#sheet-title').textContent = 'Sauvegarder ton cycle ?';
  $('#sheet-body').innerHTML = `<p class="small muted" style="margin:4px 0 12px">Ton suivi du cycle${cyc().mode === 'preg' || cyc().mode === 'post' ? ', de grossesse et de post-partum' : ''} peut rejoindre ta sauvegarde en ligne, pour le retrouver si tu changes de téléphone.</p>
    <p class="small muted" style="margin:0 0 12px">Ce sont des données de santé : elles sont gardées sur un serveur en Europe, accessibles à ton seul compte, jamais montrées à tes amis ni utilisées pour autre chose. Tu peux changer d'avis à tout moment dans Profil › Compte.</p>
    <button class="primary block" data-action="health-yes">Oui, les sauvegarder</button>
    <button class="tinted block" data-action="health-no" style="margin-top:8px">Non, les garder sur ce téléphone</button>
    <button class="plain block" data-action="sheet-close" style="margin-top:6px">Plus tard</button>
    <span class="small acc-privacy"><a href="confidentialite.html" target="_blank" rel="noopener">Confidentialité</a> · <a href="conditions.html" target="_blank" rel="noopener">Conditions d'utilisation</a></span>`;
  showSheet();
}
export function setHealth(on) {
  S.settings.healthCloud = on; save();
  backupNow();
  toast(on ? 'Ton cycle sera sauvegardé' : 'Ton cycle reste sur ce téléphone');
}

/* ---------- Ancienne sauvegarde chiffrée (v0.9.0–0.9.1) : entrer son code pour la rouvrir ---------- */
export function openUnlock(fromRestore = false) {
  $('#sheet-title').textContent = 'Ton suivi du cycle';
  $('#sheet-body').innerHTML = `<p class="small muted" style="margin:4px 0 12px">${fromRestore ? 'Tes données sont revenues. ' : ''}Ton suivi du cycle et de grossesse est chiffré : entre ton code de récupération pour le retrouver.</p>
    <input id="rc-in" class="rc-in" autocapitalize="characters" autocomplete="off" spellcheck="false" placeholder="XXXX-XXXX-XXXX-XXXX-XXXX-XXXX-XXXX-XXXX" aria-label="Code de récupération">
    <button class="primary block" data-action="rc-unlock" style="margin-top:12px">Déverrouiller</button>
    <button class="plain block" data-action="sheet-close" style="margin-top:6px">Plus tard</button>
    <button class="plain block danger-text" data-action="rc-lost" style="margin-top:2px">J'ai perdu mon code</button>`;
  showSheet();
}

/* =========================================================
   Réglages › Compte
   ========================================================= */
export function accountSummary() {
  if (!cloudUser()) return 'non connecté';
  const o = cloudState();
  const at = o.syncAt || o.backupAt;
  return at ? `synchronisé ${agoTxt(at)}` : esc(cloudUser().email || 'connecté');
}
/** État de la synchronisation, avec un bouton pour la lancer tout de suite. */
export function syncLine() {
  const o = cloudState(), at = o.syncAt || o.backupAt;
  // v0.10.2 · la place en ligne (3 Mo au plus) : la place restante s'affiche dès 80 % ; de quoi alléger dès 90 % ou si c'est refusé
  const sh = backupShare(), big = o.backupErr === 'too_big' || sh >= 0.9, left = Math.max(0, BACKUP_MAX - (o.backupSize || 0));
  return `<div class="acc-line" style="margin-top:8px"><span class="grow"><b>Synchronisation</b><small class="muted">${at ? agoTxt(at) : 'pas encore faite'}${o.backupErr ? ` · ${esc(cloudMsg({ code: o.backupErr }))}` : ''}</small></span><button class="tinted mini" data-action="acc-backup">Synchroniser</button></div>
    ${sh >= 0.8 || big ? `<div class="bk-size ${big ? 'warn' : ''}"><div class="row between small"><span>Place restante en ligne</span><b>${left < 50_000 ? 'presque plus' : `${moTxt(left)} sur ${moTxt(BACKUP_MAX)}`}</b></div>
      <div class="bar thin"><i style="width:${Math.max(2, Math.round((1 - Math.min(1, sh)) * 100))}%"></i></div>
      ${big ? `<button class="tinted block mini" data-action="acc-slim" style="margin-top:8px">Alléger les repas de plus d'un an</button>` : ''}</div>` : ''}`;
}
/** extra : le bloc « Tes données » (v0.9.32), placé avant la déconnexion et la suppression du compte */
export function accountHTML(extra = '') {
  if (!cloudUser()) return `<p class="small muted" style="margin-bottom:10px">Un compte sauvegarde tes données et te permet de t'entraîner avec tes amis. Sans compte, tout reste sur ce téléphone.</p>
    <button class="primary block" data-action="fr-signin">Créer mon compte ou me connecter</button>
    <span class="small acc-privacy"><a href="confidentialite.html" target="_blank" rel="noopener">Confidentialité</a> · <a href="conditions.html" target="_blank" rel="noopener">Conditions d'utilisation</a></span>`;
  const o = cloudState(), p = o.profile || {};
  return `<div class="acc-line"><span class="small muted">E-mail</span><b>${esc(cloudUser().email || '')}</b></div>
    <button class="switch-row as-btn" data-action="prof-edit" style="margin-top:8px"><span><b>${esc(S.settings.name || p.name || 'Mon profil')}</b><small>Nom, photo et bio : visibles par tes amis</small></span>${ic('chevR', 'go-ic')}</button>
    <div class="acc-line"><span class="small muted">Code ami</span><b class="mono">${esc(p.code || '…')}</b></div>
    <label class="switch-row" style="margin-top:8px"><span><b>Partager mes séances</b><small>Nom, durée, séries et records. Jamais les charges.</small></span><input type="checkbox" class="switch" data-cloud="share" ${shareOn() ? 'checked' : ''}></label>
    <div class="acc-vis"><span><b>Qui voit tes nouvelles séances</b><small>Chacune peut aussi passer en « Moi » depuis le fil.</small></span>
      <div class="seg mini portion-mode" role="group" aria-label="Qui voit tes nouvelles séances">${[['a', 'Amis et clubs'], ['f', 'Amis'], ...(pubOn() && myPub().pub ? [['p', 'Public']] : [])].map(([k, l]) => `<button class="${defaultVis() === k ? 'on' : ''}" aria-pressed="${defaultVis() === k}" data-action="acc-vis" data-k="${k}">${l}</button>`).join('')}</div></div>
    ${pubSettingsHTML()}
    ${modLineHTML()}
    <label class="switch-row" style="margin-top:8px"><span><b>Publier mes moments</b><small>Nouveau rang, séries de semaines : une ligne dans le fil de tes amis.</small></span><input type="checkbox" class="switch" data-cloud="moments" ${momentsOn() ? 'checked' : ''}></label>
    <label class="switch-row" style="margin-top:8px"><span><b>Proposer une photo après la séance</b><small>Facultative, vue seulement par ceux qui voient la séance.</small></span><input type="checkbox" class="switch" data-cloud="photo" ${S.settings.feedPhoto !== false ? 'checked' : ''}></label>
    ${syncLine()}
    <p class="small muted">Tes données vivent sur ton compte (serveur en Europe), photos comprises : chaque appareil connecté voit les mêmes.</p>
    ${hasSecret() || healthOk() !== null ? `<label class="switch-row" style="margin-top:8px"><span><b>Sauvegarder mon cycle</b><small>Données de santé : jamais montrées à tes amis.</small></span><input type="checkbox" class="switch" data-cloud="health" ${healthOk() ? 'checked' : ''}></label>` : ''}
    ${o.vaultLocked ? '<button class="tinted block" data-action="rc-enter" style="margin-top:8px">Entrer mon ancien code de récupération</button>' : ''}
    ${extra}
    <span class="small acc-privacy"><a href="confidentialite.html" target="_blank" rel="noopener">Confidentialité</a> · <a href="conditions.html" target="_blank" rel="noopener">Conditions d'utilisation</a></span>
    <button class="plain block" data-action="acc-out" style="margin-top:8px">Me déconnecter</button>
    <button class="plain block danger-text" data-action="acc-del">Supprimer mon compte</button>`;
}
/** Champ ou interrupteur du groupe Compte (main.ts renvoie ici les « change » avec data-cloud). */
export async function accountChange(t) {
  if (t.dataset.cloud === 'health') { setHealth(t.checked); return; }
  if (t.dataset.cloud === 'photo') { S.settings.feedPhoto = t.checked; save(); return; }
  if (t.dataset.cloud === 'moments') { S.settings.postMoments = t.checked; save(); toast(t.checked ? 'Tes moments seront publiés' : 'Tes moments restent pour toi'); return; }
  if (t.dataset.cloud === 'share') { S.settings.share = t.checked; save(); toast(t.checked ? 'Tes séances seront partagées' : 'Tes séances restent pour toi'); return; }
  if (t.dataset.cloud === 'name') {
    const n = cleanStr(t.value, 20);
    if (!n) { toast('Choisis un pseudo'); return; }
    try { const p = await cloudRpc('set_profile', { p_name: n }); const o = cloudState(); o.profile = p; cloudPut(o); toast('Pseudo enregistré'); } catch (e) { toast(cloudMsg(e)); }
  }
}

/* =========================================================
   Lien d'invitation reçu (#f=CODE)
   ========================================================= */
export async function onlineInvite(code) {
  code = String(code || '').trim().toUpperCase();
  if (!isFriendCode(code)) { toast('Lien non reconnu'); return false; }
  if (!cloudOn()) { toast('Le mode en ligne n\'est pas encore ouvert'); return false; }
  if (!cloudUser()) { const o = cloudState(); o.invite = code; cloudPut(o); openSignIn(); return true; }
  try { const name = await cloudAddFriend(code); toast(`Demande envoyée à ${name}`); onlineSync(true); return true; }
  catch (e) { toast(cloudMsg(e)); return false; }
}

/* =========================================================
   Actions (main.ts les ajoute à la carte ACTIONS)
   ========================================================= */
export const busy = (el, on = true) => { if (el) { el.disabled = on; el.classList.toggle('busy', on); } };
export const ACTIONS_FRIENDS = {
  'duel-new': () => {
    const c = cloudCache(), fr = friendsOnly(c);
    if (activeDuel()) { toast('Un duel est déjà en cours cette semaine'); return; }
    if (!fr.length) { toast('Ajoute d\'abord un ami'); return; }
    openChoices('Proposer un duel', fr.map((f) => ({ action: 'duel-pick', data: { id: f.id }, html: `<span class="row nowrap" style="gap:10px;align-items:center">${avatar(f.id, f.name)}<span><b>${esc(f.name)}</b><br><span class="small muted">chacun en % de son programme, jusqu'à dimanche</span></span></span>` })));
  },
  'duel-pick': (el) => {
    const t = dk(), wd = (fromKey(t).getDay() + 6) % 7, s = wd >= 5 ? addDays(weekStart(t), 7) : weekStart(t);   // le week-end : la semaine suivante
    addChallenge('p', 100, s, addDays(s, 6), el.dataset.id);
    closeSheet(); render(); toast(`Duel proposé à ${nameOf(el.dataset.id)}`); buzz([30, 40, 60]);
  },
  'duel-no': (el) => { const o = social(); o.chLeft = o.chLeft || {}; o.chLeft[el.dataset.id] = dk(); save(); render(); },
  'acc-vis': (el) => { S.settings.feedVis = ['f', 'p'].includes(el.dataset.k) ? el.dataset.k : 'a'; save(); render(); },
  'fr-signin': () => openSignIn(),
  'si-back': () => openSignIn('email'),
  'gate-retry': () => renderGate(),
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
    if (!old && !name) { toast('Choisis un pseudo'); $('#si-name')?.focus(); return; }
    if (!validEmail(email)) { toast('Adresse e-mail invalide'); $('#si-email')?.focus(); return; }
    UI.signin = { email: cleanEmail(email), name };
    busy(el);
    try { await cloudSendCode(email); if (UI.gate) UI.gate.prev = old ? 'old' : 'new'; openSignIn('code'); } catch (e) { toast(cloudMsg(e)); busy(el, false); }
  },
  'gate-wipe': async () => {
    const b = UI.otherBackup; UI.otherBackup = null; UI.gateHold = false; UI.gate = null; UI.signin = null; closeSheet();
    forgetLocal(); setS(defaults()); await PDB.clear().catch(() => {}); setPhotos([]); UI.tab = 'home';
    if (b) { const r = await restoreBackup(b); claimPhone(); render(true); renderOnboard(); toast('Tes données sont revenues'); if (r.locked) openUnlock(true); return; }
    claimPhone(); save(); UI.ob = 1; render(true); renderOnboard();
  },
  'gate-cancel': async () => { UI.otherBackup = null; UI.gateHold = false; closeSheet(); await cloudSignOut(); UI.gate = { step: 'old' }; renderGate(); render(true); },
  'si-verify': async (el) => {
    const code = ($('#si-code')?.value || '').replace(/\D/g, '');
    if (code.length < 6) { toast('Le code a 6 chiffres'); return; }
    busy(el);
    try { const p = await cloudVerify(UI.signin.email, code, UI.signin.name); if (!S.settings.name && (UI.signin.name || p?.name)) { S.settings.name = UI.signin.name || p.name; save(); } await signInDone(); }
    catch (e) { toast(cloudMsg(e)); busy(el, false); }
  },
  'rc-enter': () => openUnlock(),
  'health-yes': () => { closeSheet(); setHealth(true); render(); },
  'health-no': () => { closeSheet(); setHealth(false); render(); },
  'rc-unlock': async (el) => {
    busy(el);
    try { await unlockVault($('#rc-in')?.value || ''); closeSheet(); render(true); toast('Suivi du cycle retrouvé'); }
    catch (e) { toast(cloudMsg(e)); busy(el, false); }
  },
  'rc-lost': async () => {
    if (!confirm('Sans le code, ton ancien suivi du cycle sauvegardé en ligne ne peut pas revenir. Il sera remplacé par celui de ce téléphone. Continuer ?')) return;
    await forgetVault(); closeSheet(); render(); healthAskSoon();
  },
  'fr-invite': () => {
    const code = cloudState().profile?.code;
    if (!code) { toast('Code ami pas encore prêt'); return; }
    openShareLink({ title: 'Inviter un ami', url: inviteLink(code), text: `${myName()} t'invite à s'entraîner ensemble sur Forme`,
      note: `Ton ami ouvre le lien, crée son compte, et tu reçois sa demande. Tu peux aussi lui donner ton code : <b class="mono">${esc(code)}</b>.` });
  },
  'fr-mycode': () => {
    const code = cloudState().profile?.code || '…';
    $('#sheet-title').textContent = 'Mon code ami';
    $('#sheet-body').innerHTML = `<div class="rc-box big">${esc(code)}</div><p class="small muted center" style="margin:10px 0 14px">Ton ami le tape dans « J'ai un code ». Tu recevras sa demande.</p>
      <button class="primary block with-ic" data-action="fr-invite">${ic('share')}Envoyer un lien d'invitation</button>`;
    showSheet();
  },
  'fr-add': () => {
    $('#sheet-title').textContent = 'Ajouter un ami';
    $('#sheet-body').innerHTML = `<p class="small muted center" style="margin:4px 0 12px">Entre le code ami (8 caractères) ou colle son lien d'invitation.</p>
      <div class="row nowrap" style="gap:8px"><input id="fr-code" class="grow mono" maxlength="200" autocapitalize="characters" autocomplete="off" spellcheck="false" placeholder="ABCD2345"><button class="primary" data-action="fr-add-go">Ajouter</button></div>`;
    showSheet(); setTimeout(() => $('#fr-code')?.focus(), 250);
  },
  'fr-add-go': async (el) => {
    const v = $('#fr-code')?.value || '', m = /#f=([A-Za-z0-9]{8})/.exec(v), code = (m ? m[1] : v).trim().toUpperCase();
    if (!isFriendCode(code)) { toast('Code non reconnu : 8 lettres et chiffres'); return; }
    busy(el);
    try { const name = await cloudAddFriend(code); closeSheet(); toast(`Demande envoyée à ${name}`); onlineSync(true); } catch (e) { toast(cloudMsg(e)); busy(el, false); }
  },
  'fr-accept': async (el) => { busy(el); try { await cloudAnswerFriend(el.dataset.id, true); toast('Vous êtes amis'); buzz([30, 40, 60]); await onlineSync(true); render(); } catch (e) { toast(cloudMsg(e)); busy(el, false); } },
  'fr-refuse': async (el) => { busy(el); try { await cloudAnswerFriend(el.dataset.id, false); await onlineSync(true); render(); } catch (e) { toast(cloudMsg(e)); busy(el, false); } },
  'fr-open': (el) => openFriend(el.dataset.id),
  'fr-more': (el) => openFriendMore(el.dataset.id),
  'fr-remove': async (el) => {
    const f = cloudCache()?.friends.find((x) => x.id === el.dataset.id);
    if (!f || !confirm(`Retirer ${f.name} de tes amis ?`)) return;
    try { await cloudRemoveFriend(f.id); closeSheet(); toast('Ami retiré'); await onlineSync(true); render(); } catch (e) { toast(cloudMsg(e)); }
  },
  'fr-report-prof': async (el) => {
    if (!confirm('Signaler sa photo ou sa bio à l\'équipe de Forme ? Vous restez amis ; elle ou il ne saura pas que c\'est toi.')) return;
    try { await reportItem('profile', null, el.dataset.id, 'photo ou bio (ami)'); toast('Signalé, merci'); } catch (e) { toast(cloudMsg(e)); }
  },
  'fr-block': async (el) => {
    const f = cloudCache()?.friends.find((x) => x.id === el.dataset.id);
    if (!f || !confirm(`Bloquer ${f.name} ? Vous ne serez plus amis et aucune demande ne sera possible entre vous. Son pseudo sera signalé à l'équipe de Forme.`)) return;
    try { await cloudBlock(f.id); await cloudReport(f.id, null, 'bloqué depuis l\'app'); closeSheet(); toast('Bloqué'); await onlineSync(true); render(); } catch (e) { toast(cloudMsg(e)); }
  },
  'fr-nudge': async (el) => {
    busy(el);
    try { await cloudNudge(el.dataset.id); toast('Message envoyé : « Je t\'attends pour ta prochaine séance »'); buzz(20); await onlineSync(true); render(); if (el.closest('#sheet')) openFriend(el.dataset.id); }
    catch (e) { toast(e.code === 'too_many' ? 'Déjà motivé aujourd\'hui' : cloudMsg(e)); busy(el, false); }
  },
  'fr-cheer': async (el) => {
    const id = +el.dataset.id, k = el.dataset.k, c = cloudCache(), me = cloudUser()?.id;
    if (!c || !me) return;
    if (isPubEvent(id)) { pubCheer(id, k); buzz(10); refreshPost(); return; }   // séance publique (js/public.ts)
    // tout de suite à l'écran, puis confirmé (ou annulé) par le serveur
    const prev = c.cheers.slice();
    const had = c.cheers.find((x) => x.event_id === id && x.from_user === me);
    c.cheers = c.cheers.filter((x) => !(x.event_id === id && x.from_user === me));
    if (!had || had.kind !== k) c.cheers.unshift({ event_id: id, from_user: me, to_user: [...c.feed, ...(c.gfeed || [])].find((e) => e.id === id)?.user_id, kind: k, created_at: new Date().toISOString() });
    const o = cloudState(); o.cache = c; cloudPut(o); buzz(10); render(); refreshPost();
    try { await cloudCheer(id, k); } catch (e) { const o2 = cloudState(); o2.cache.cheers = prev; cloudPut(o2); render(); refreshPost(); toast(cloudMsg(e)); }
  },
  'fr-unpost': (el) => { closeSheet(); cloudUnpost(el.dataset.id); dropSessionPhoto(el.dataset.id); const c = cloudCache(); if (c) { const o = cloudState(); o.cache.feed = c.feed.filter((e) => e.data?.u !== el.dataset.id || e.user_id !== cloudUser().id); cloudPut(o); } if (UI.summary) { UI.summary.posted = null; UI.summary.unposted = true; } render(); toast('Séance retirée de ton activité'); },
  'fr-join': async (el) => {
    const c = cloudCache(), x = c?.challenges.find((y) => y.id === el.dataset.id);
    if (!x) return;
    busy(el);
    try {
      await cloudJoinChallenge(x.id);
      const o = social();
      if (!o.challenges.some((y) => y.id === x.id)) o.challenges.push({ id: x.id, t: x.t, g: +x.g, s: x.s, e: x.e, n: x.n, x: exName(x.x || ''), team: !!x.team, ...(x.guild ? { guild: x.guild } : {}), by: nameOf(x.owner, c), mine: false, online: true, peers: {}, at: dk() });
      if (o.chLeft?.[x.id]) delete o.chLeft[x.id];
      save(); cloudPushScores(); toast('Défi rejoint. À toi de jouer !'); buzz([30, 40, 60]);
      await onlineSync(true); render();
    } catch (e) { toast(cloudMsg(e)); busy(el, false); }
  },
  // v0.10.0 · alléger : chaque jour de repas de plus d'un an devient une seule ligne (mêmes calories, même série)
  'acc-slim': () => {
    $('#sheet-title').textContent = 'Alléger les vieux repas ?';
    $('#sheet-body').innerHTML = `<p class="small muted" style="margin:4px 0 12px">Les repas de plus d'un an sont regroupés : une ligne par jour, avec le total des calories et des protéines. Ta série et tes bilans ne changent pas ; le détail des aliments de ces jours-là disparaît.</p>
      <button class="primary block big" data-action="acc-slim-ok">Alléger</button><button class="plain block" data-action="sheet-close" style="margin-top:6px">Annuler</button>`;
    showSheet();
  },
  'acc-slim-ok': async () => {
    closeSheet();
    const n = slimMeals(S); save(); render();
    if (!n) { toast('Rien à alléger : aucun repas de plus d\'un an'); return; }
    toast(`${n} jour${n > 1 ? 's' : ''} regroupé${n > 1 ? 's' : ''}`);
    const ok = await backupNow(); render(); if (ok) toast(`Synchronisé · ${moTxt(cloudState().backupSize || 0)} en ligne`);
  },
  'acc-backup': async (el) => { busy(el); const ok = await backupNow(); photoSync(); toast(ok ? 'Synchronisé' : cloudMsg({ code: cloudState().backupErr })); render(); },
  // Se déconnecter : on synchronise d'abord (sinon on reste connecté), puis on choisit de garder ou non une copie ici.
  'acc-out': () => openSignOut(),
  'out-keep': (el) => signOutNow(el, false),
  'out-wipe': (el) => signOutNow(el, true),
  // Supprimer le compte efface aussi ce téléphone : sans compte, Forme ne s'utilise pas.
  'acc-del': async () => {
    if (!confirm('Supprimer ton compte ? Ta sauvegarde en ligne, tes amis, ton activité et les données de ce téléphone seront effacés définitivement. Exporte-les avant (Données › Sauver) si tu veux les garder.')) return;
    try {
      await cloudDeleteAccount();
      forgetLocal(); clearBase(); setS(defaults()); save(); await PDB.clear().catch(() => {}); setPhotos([]); UI.tab = 'home'; UI.gate = { step: 'new' }; UI.ob = 0;
      closeSheet(); render(true); toast('Compte supprimé');
    } catch (e) { toast(cloudMsg(e)); }
  },
};

/** Déconnexion : les données sont sur le compte ; une copie peut rester sur ce téléphone, ou en être retirée. */
export function openSignOut() {
  $('#sheet-title').textContent = 'Me déconnecter';
  $('#sheet-body').innerHTML = `<p class="small muted" style="margin:4px 0 12px">Tes données sont sur ton compte : tu les retrouveras en te reconnectant, ici ou sur un autre appareil.</p>
    <button class="primary block" data-action="out-keep">Garder une copie sur ce téléphone</button>
    <button class="tinted block danger-text" data-action="out-wipe" style="margin-top:8px">Retirer mes données de ce téléphone</button>
    <p class="small muted" style="margin-top:12px">Retire-les si ce téléphone est prêté, partagé ou vendu. Ton compte, lui, garde tout.</p>
    <button class="plain block" data-action="sheet-close" style="margin-top:4px">Annuler</button>`;
  showSheet();
}
export async function signOutNow(el, wipe) {
  busy(el);
  if (S.onboarded && !(await backupNow())) { busy(el, false); toast(`Synchronisation impossible (${cloudMsg({ code: cloudState().backupErr })}) : reste connecté pour ne rien perdre`); return; }
  if (wipe) await photoSync();   // les photos d'ici sont en ligne avant de les retirer
  await cloudSignOut();
  if (wipe) {
    forgetLocal(); setS(defaults()); await PDB.clear().catch(() => {}); setPhotos([]); clearBase(); UI.tab = 'home'; UI.ob = 0;
    save();
  }
  UI.gate = { step: 'old' }; closeSheet(); render(true); toast(wipe ? 'Déconnecté, données retirées de ce téléphone' : 'Déconnecté');
}

/* Démarrage : session reprise, fil rafraîchi, et de nouveau au retour dans l'app. */
export function onlineBoot() {
  if (!cloudBoot()) return false;
  try {
    // au retour dans l'app : on relit le compte (un autre appareil a pu changer quelque chose) ; en partant : on envoie
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') backupNow();
      else { backupNow(); onlineSync(); }
    });
    addEventListener('online', () => backupNow());
  } catch (e) { /* hors navigateur */ }
  // une fusion a changé ce téléphone : on redessine, sauf au milieu d'une séance ou d'une feuille ouverte
  // v0.9.89 : une séance faite sur l'autre appareil change les scores et le résumé : on les renvoie
  setOnSynced(() => { if (cloudUser()) { cloudPushSummary(); cloudPushScores(); } if (canRerender()) render(); });
  if (cloudUser()) { onlineSync(true); backupSoon(1500); }
  return true;
}
