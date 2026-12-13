'use strict';
/* Forme · friends.js : le social en ligne (compte facultatif).
   · Connexion par code e-mail, pseudo, sauvegarde automatique (sync.js).
   · Amis : invitation par lien ou QR, code à 8 caractères ; accepter, retirer, bloquer.
   · Activité des amis : nom de la séance, durée, séries, records. Jamais les charges, le poids, les repas, le cycle.
   · Encouragements en un geste (pas de texte libre), relance « Motiver » une fois par jour.
   · Défis en ligne : scores à jour tout seuls, défis d'équipe (on additionne).
   Le compte est obligatoire (écran de connexion plus bas) ; seul un CLOUD non réglé dans cloud.js garde l'app 100 % locale (tests, développement).
   Les fichiers js/*.js se chargent dans l'ordre d'index.html et partagent leurs variables. */

const CHEERS = { bravo: { ic: 'heart', label: 'Bravo' }, force: { ic: 'zap', label: 'Costaud' }, feu: { ic: 'flame', label: 'En feu' } };   // clés fixées par le serveur
const NUDGE_DAYS = 3;   // « Motiver » apparaît après 3 jours sans séance

/* ---------- Petits outils ---------- */
const isFriendCode = (s) => /^[A-HJ-NP-Z2-9]{8}$/.test(String(s || '').trim().toUpperCase());
const inviteLink = (code) => `${appUrl()}#f=${code}`;
const shareOn = () => S.settings.share !== false;
function agoTxt(iso, now = Date.now()) {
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
const idleDays = (f) => (f?.sum?.last && isDay(f.sum.last) ? daysBetween(f.sum.last, dk()) : null);
const nameOf = (id, c = cloudCache()) => (id === cloudUser()?.id ? 'Toi' : c?.names?.[id] || 'Un ami');
const friendsOnly = (c = cloudCache()) => (c?.friends || []).filter((f) => f.status === 'friend');

/* ---------- Rafraîchir : au démarrage, au retour dans l'app (2 min au plus souvent), après une action ---------- */
let onlineBusy = null, onlineLast = 0;
function onlineSync(force = false) {
  if (!cloudUser()) return Promise.resolve(null);
  if (onlineBusy) return onlineBusy;
  if (!force && Date.now() - onlineLast < 120e3) return Promise.resolve(cloudCache());
  onlineLast = Date.now();
  onlineBusy = cloudRefresh()
    .then((c) => { syncChallenges(c); photoSync().then((n) => { if (n && UI.tab === 'progress' && !S.active) render(); }); healthAskSoon();
      if (!S.active && !UI.summary && ['home', 'settings'].includes(UI.tab) && $('#sheet')?.hidden !== false) render(); return c; })
    .catch(() => null)
    .finally(() => { onlineBusy = null; });
  return onlineBusy;
}
/** Défis en ligne déjà présents chez moi : on garde leur liste de membres à jour (scores des autres). */
function syncChallenges(c) {
  if (!c) return;
  const me = cloudUser()?.id;
  for (const x of social().challenges) {
    if (!x.online) continue;
    const peers = {};
    for (const m of c.members.filter((m) => m.challenge_id === x.id && m.user_id !== me)) peers[m.user_id] = { n: nameOf(m.user_id, c), v: +m.value || 0, at: String(m.updated_at || '').slice(0, 10) };
    x.peers = peers;
  }
}
/** Score total d'un défi d'équipe : le mien + celui des autres membres. */
const teamTotal = (c, mine) => round1(mine + Object.values(c.peers || {}).reduce((t, p) => t + (+p.v || 0), 0));

/* =========================================================
   Après une séance : résumé, scores, et la ligne de fil (si le partage est activé)
   ========================================================= */
function onlineAfterSession(s) {
  if (!cloudUser() || !s) return;
  cloudPushSummary();
  cloudPushScores();
  if (shareOn()) { cloudPostSession(s); if (UI.summary) UI.summary.posted = s.id; }
}
/** Ligne du récap : « Partagée avec tes amis · Ne pas partager ». */
function onlineSumLine() {
  const s = UI.summary;
  if (!cloudUser() || !s) return '';
  if (s.unposted) return `<p class="small muted center sum-shared">${ic('lock')}Séance gardée pour toi.</p>`;
  if (!s.posted) return '';
  const first = !cloudState().sharedOnce;
  if (first) { const o = cloudState(); o.sharedOnce = true; cloudPut(o); }
  return `<div class="sum-shared"><p class="small muted">${ic('users')}<span>Partagée avec tes amis${first ? ' : le nom de la séance, sa durée, tes séries et tes records. Jamais tes charges.' : '.'}</span></p>
    <button class="plain mini" data-action="fr-unpost" data-id="${esc(s.posted)}">Ne pas partager</button></div>${sumPhotoHTML()}`;
}

/* =========================================================
   Accueil : une seule ligne, la plus utile
   ========================================================= */
/** Sans compte : un seul appel discret sur l'accueil, une fois quelques séances faites. */
function onlineHomeInvite() {
  if (!cloudOn() || cloudUser() || CLOUD.required || !(CLOUD.google || CLOUD.email) || S.sessions.length < 2 || S.settings.socialHide) return '';
  return `<button class="ch-line soc-line" data-action="fr-signin">${ic('users')}<span class="grow">Entraîne-toi avec un ami</span>${ic('chevR', 'chev')}</button>`;
}
function onlineHomeLine() {
  const c = cloudUser() && cloudCache();
  if (!c) return '';
  const me = cloudUser().id, seen = Date.parse(cloudState().seenAt || 0) || 0;
  const req = c.friends.filter((f) => f.status === 'received');
  const nud = c.nudges.filter((n) => n.to_user === me && Date.parse(n.created_at) > seen);
  const chs = c.cheers.filter((x) => x.to_user === me && Date.parse(x.created_at) > seen);
  const today = dk(), fr = friendsOnly(c);
  const trained = [...new Set(c.feed.filter((e) => e.user_id !== me && String(e.created_at).slice(0, 10) === today && ['session', 'cardio'].includes(e.kind)).map((e) => e.user_id))].map((id) => nameOf(id, c));
  const names = (arr) => (arr.length === 1 ? arr[0] : arr.length === 2 ? `${arr[0]} et ${arr[1]}` : `${arr[0]}, ${arr[1]} et ${arr.length - 2} autre${arr.length > 3 ? 's' : ''}`);
  let txt = '', icn = 'users';
  if (req.length) { txt = req.length === 1 ? `${esc(req[0].name)} veut être ton ami` : `${req.length} demandes d'amis`; icn = 'user'; }
  else if (nud.length) { txt = `${esc(names([...new Set(nud.map((n) => nameOf(n.from_user, c)))]))} t'attend pour ta prochaine séance`; icn = 'bell'; }
  else if (chs.length) { txt = `${esc(names([...new Set(chs.map((x) => nameOf(x.from_user, c)))]))} t'encourage`; icn = 'heart'; }
  else if (trained.length) txt = `${esc(names(trained))} ${trained.length > 1 ? 'se sont entraînés' : 's\'est entraîné'} aujourd'hui`;
  else if (!fr.length && !req.length) return `<button class="ch-line soc-line" data-action="friends-open">${ic('users')}<span class="grow">Entraîne-toi avec un ami</span>${ic('chevR', 'chev')}</button>`;
  else return '';
  return `<button class="ch-line soc-line" data-action="friends-open">${ic(icn)}<span class="grow">${txt}</span>${ic('chevR', 'chev')}</button>`;
}
/* =========================================================
   Profil › Amis et défis (en ligne)
   ========================================================= */
function onlineCard() {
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
/* Ancienne carte du Profil (avant l'onglet Amis), gardée pour mémoire jusqu'à la prochaine version. */
function onlineCardOld() {
  const c = cloudCache(), me = cloudUser().id;
  { const o = cloudState(); o.seenAt = new Date().toISOString(); cloudPut(o); }
  if (!c) return `<div class="card social-card"><p class="small muted center">Chargement de tes amis…</p></div>`;
  const req = c.friends.filter((f) => f.status === 'received'), sent = c.friends.filter((f) => f.status === 'sent'), fr = friendsOnly(c);
  const nudgedToday = new Set(c.nudges.filter((n) => n.from_user === me && Date.now() - Date.parse(n.created_at) < 20 * 3600e3).map((n) => n.to_user));
  const feed = c.feed.filter((e) => ['session', 'cardio', 'challenge'].includes(e.kind)).slice(0, UI.feedAll ? 40 : 6);
  return `<div class="card social-card">
    <div class="soc-h"><span class="grow"><b>Amis</b><small>${fr.length ? `${fr.length} ami${fr.length > 1 ? 's' : ''}` : 'invite un ami pour commencer'}</small></span>
      <button class="tinted with-ic" data-action="fr-invite">${ic('share')}Inviter</button></div>
    ${req.map((f) => `<div class="fr-row req"><span class="fr-av">${esc((f.name || '?')[0].toUpperCase())}</span><span class="grow"><b>${esc(f.name)}</b><small>veut être ton ami</small></span>
      <button class="primary mini" data-action="fr-accept" data-id="${f.id}">Accepter</button><button class="plain mini" data-action="fr-refuse" data-id="${f.id}" aria-label="Refuser la demande de ${esc(f.name)}">${ic('x')}</button></div>`).join('')}
    ${fr.length ? `<div class="soc-sub">Activité</div>${feed.length ? feed.map((e) => feedRow(e, c, me)).join('') : '<p class="small muted soc-note">Rien pour l\'instant. La prochaine séance de chacun apparaîtra ici.</p>'}
      ${c.feed.length > 6 ? `<button class="plain mini soc-more" data-action="more" data-k="feedAll">${UI.feedAll ? 'Moins' : 'Voir plus'}</button>` : ''}` : ''}
    ${fr.length ? `<div class="soc-sub">Tes amis</div>${fr.map((f) => friendRow(f, nudgedToday.has(f.id))).join('')}` : ''}
    ${sent.length ? `<p class="small muted soc-note">En attente : ${sent.map((f) => esc(f.name)).join(', ')}</p>` : ''}
    <div class="soc-share two"><button class="with-ic" data-action="fr-add">${ic('plus')}J'ai un code</button><button class="with-ic" data-action="fr-mycode">${ic('user')}Mon code</button></div>
    ${friendChallenges(c, me)}
  </div>`;
}
function feedRow(e, c, me) {
  const d = e.data || {}, mine = e.user_id === me, who = nameOf(e.user_id, c);
  const cheers = c.cheers.filter((x) => x.event_id === e.id), my = cheers.find((x) => x.from_user === me)?.kind;
  let what = '';
  if (e.kind === 'challenge') what = `a lancé le défi <b>${esc(d.n || '')}</b>`;
  else what = `<b>${esc(d.n || 'Séance')}</b> · ${d.min || 0} min${d.km ? ` · ${kg(d.km)} km` : ''}${d.sets ? ` · ${d.sets} séries` : ''}${d.rec ? ` · ${d.rec} record${d.rec > 1 ? 's' : ''}` : ''}`;
  const counts = Object.keys(CHEERS).map((k) => [k, cheers.filter((x) => x.kind === k).length]);
  const btns = mine
    ? (cheers.length ? `<span class="fd-got small muted">${counts.filter(([, n]) => n).map(([k, n]) => `${ic(CHEERS[k].ic)}${n}`).join(' ')}</span>` : '')
    : Object.entries(CHEERS).map(([k, x]) => { const n = counts.find((y) => y[0] === k)[1]; return `<button class="fd-cheer ${my === k ? 'on' : ''}" data-action="fr-cheer" data-id="${e.id}" data-k="${k}" aria-pressed="${my === k}" aria-label="${x.label}${n ? ` (${n})` : ''}">${ic(x.ic)}${n ? `<small>${n}</small>` : ''}</button>`; }).join('');
  return `<div class="fd-row"><span class="fr-av ${mine ? 'me' : ''}">${esc(who[0].toUpperCase())}</span>
    <span class="grow"><span class="fd-who"><b>${esc(who)}</b> <span class="small muted">${agoTxt(e.created_at)}</span></span><span class="small">${what}</span></span>
    <span class="fd-acts">${btns}</span></div>`;
}
function friendRow(f, nudged) {
  const s = f.sum || {}, r = rankOf(+s.lp || 0), idle = idleDays(f);
  const last = idle == null ? 'pas encore de séance' : idle === 0 ? 'entraîné aujourd\'hui' : idle === 1 ? 'dernière séance hier' : `dernière séance il y a ${idle} jours`;
  const canNudge = idle == null || idle >= NUDGE_DAYS;
  return `<div class="fr-row">${emblem(r.t, 40)}<button class="grow fr-open" data-action="fr-open" data-id="${f.id}"><b>${esc(f.name)}</b><small>${r.label} · ${last}</small></button>
    ${canNudge ? `<button class="${nudged ? 'plain' : 'tinted'} mini" data-action="fr-nudge" data-id="${f.id}" ${nudged ? 'disabled' : ''}>${nudged ? 'Motivé' : 'Motiver'}</button>` : ''}</div>`;
}
/** Défis lancés par mes amis que je n'ai pas encore rejoints. */
function friendChallenges(c, me) {
  const mine = new Set(social().challenges.map((x) => x.id));
  const open = c.challenges.filter((x) => x.owner !== me && !mine.has(x.id) && x.e >= dk() && c.friends.some((f) => f.id === x.owner && f.status === 'friend'));
  if (!open.length) return '';
  return `<div class="soc-sub">Défis de tes amis</div>${open.map((x) => `<div class="fr-row"><span class="ch-ic">${ic(x.team ? 'users' : CH_TYPES[x.t]?.ic || 'flag')}</span>
    <span class="grow"><b>${esc(x.n)}</b><small>par ${esc(nameOf(x.owner, c))} · ${x.team ? 'en équipe · ' : ''}jusqu'au ${fmtDate(x.e, { day: 'numeric', month: 'short' })}</small></span>
    <button class="primary mini" data-action="fr-join" data-id="${esc(x.id)}">Rejoindre</button></div>`).join('')}`;
}
/** Carte d'un ami : régularité, rang, records, badges. Ni charges, ni poids, ni repas, ni cycle. */
function openFriend(id) {
  const c = cloudCache(), f = c?.friends.find((x) => x.id === id);
  if (!f) return;
  const s = f.sum || {}, r = rankOf(+s.lp || 0), idle = idleDays(f);
  $('#sheet-title').textContent = f.name;
  $('#sheet-body').innerHTML = `<div class="fr-card">${emblem(r.t, 84, '', r.div)}<b>${r.label}</b><span class="small muted">${idle == null ? 'pas encore de séance' : idle === 0 ? 'entraîné aujourd\'hui' : `dernière séance ${idle === 1 ? 'hier' : `il y a ${idle} jours`}`}</span></div>
    <div class="me-stats fr-stats"><div><b>${+s.m28 || 0}</b><small>séances en 28 j</small></div><div><b>${+s.ws || 0}</b><small>semaines d'affilée</small></div><div><b>${+s.rec || 0}</b><small>records</small></div></div>
    <div class="me-stats fr-stats"><div><b>${+s.total || 0}</b><small>séances au total</small></div><div><b>${+s.bd || 0}</b><small>badges</small></div><div><b>${+s.lp || 0}</b><small>points de rang</small></div></div>
    <p class="small muted" style="margin:12px 0">Seuls ces totaux sont partagés entre amis : jamais les charges, le poids, les repas ni le cycle.</p>
    <button class="plain block" data-action="fr-remove" data-id="${f.id}">Retirer de mes amis</button>
    <button class="plain block danger-text" data-action="fr-block" data-id="${f.id}">Bloquer et signaler</button>`;
  showSheet();
}

/* =========================================================
   Connexion
   ========================================================= */
/* Le compte est obligatoire : tant qu'on n'est pas connecté, cet écran couvre l'app (au premier lancement,
   après une déconnexion, ou pour les anciens utilisateurs qui n'en avaient pas). La présentation vient après. */
const signInWays = () => ({ google: !!CLOUD.google, email: !!CLOUD.email });
// sans aucun moyen de connexion réglé (Google ni e-mail), l'app reste utilisable : on ne bloque jamais sans issue
// Compte facultatif (CLOUD.required faux) : l'écran vient d'office une fois ; « Continuer sans compte » le range,
// et on le rouvre depuis Profil (UI.gateOpen).
const gateNeeded = () => cloudOn() && (!!CLOUD.google || !!CLOUD.email) && !cloudUser()
  && (CLOUD.required || UI.gateOpen || !cloudState().skip);
function openSignIn(step = 'email') {
  if (!cloudUser()) UI.gateOpen = true;
  UI.gate = UI.gate || { step: 'new' };
  if (step === 'code') UI.gate.step = 'code';
  else if (UI.gate.step === 'code') UI.gate.step = UI.gate.prev || 'new';
  renderGate();
}
function gateHTML() {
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
  const title = old ? 'Content de te revoir' : legacy ? 'Forme passe aux comptes' : 'Salut, moi c\'est Lumi';
  const text = old ? 'Entre ton e-mail : un code arrive, et tes données reviennent sur ce téléphone.'
    : legacy ? `Crée ton compte pour continuer : ${n ? `tes ${n} séance${n > 1 ? 's' : ''} ${n > 1 ? 'sont sauvegardées' : 'est sauvegardée'}` : 'tes données sont sauvegardées'}, et tu peux t'entraîner avec tes amis.`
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
function gateSkipHTML() {
  if (CLOUD.required) return '';
  return UI.gateOpen && cloudState().skip ? '<button class="plain block gate-alt" data-action="gate-skip">Plus tard</button>'
    : '<button class="plain block gate-alt gate-skip" data-action="gate-skip">Continuer sans compte</button>';
}
function renderGate() {
  let el = $('#gate');
  if (!el) { el = document.createElement('div'); el.id = 'gate'; el.className = 'onboard gate'; document.body.appendChild(el); }
  const step = UI.gate?.step || 'new';
  el.innerHTML = `<div class="ob-card card gate-card gate-${step}" role="dialog" aria-modal="true" aria-labelledby="gate-title">
    ${step === 'code' ? '' : `<div class="gate-lumi" data-lumi>${lumi('happy', 96, 'bob')}</div>`}
    <div class="ob-slide" key="${step}">${gateHTML()}</div></div>`;
  if (typeof mountLumi === 'function') mountLumi(el);
  if (step === 'code') setTimeout(() => $('#si-code')?.focus(), 250);
  else mountGoogle();
}

/* ---------- Bouton « Continuer avec Google » ----------
   Le script de Google n'est chargé que sur l'écran de compte, et seulement si CLOUD.google est réglé. */
const GOOGLE = { loading: null, nonce: '' };
function loadGoogle() {
  if (window.google?.accounts?.id) return Promise.resolve(window.google);
  if (!GOOGLE.loading) {
    GOOGLE.loading = new Promise((ok, ko) => {
      const sc = document.createElement('script');
      sc.src = 'https://accounts.google.com/gsi/client'; sc.async = true;
      sc.onload = () => (window.google?.accounts?.id ? ok(window.google) : ko(new Error('gsi')));
      sc.onerror = () => { GOOGLE.loading = null; sc.remove(); ko(new Error('gsi')); };
      document.head.appendChild(sc);
    });
  }
  return GOOGLE.loading;
}
async function mountGoogle() {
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
async function googleDone(resp) {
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
function syncGate() {
  let el = $('#gate');
  if (gateNeeded() || UI.gateHold) {
    if (el && el.classList.contains('closing')) { el.remove(); el = null; }   // il partait juste : on le remet
    if (!el) renderGate();
  }
  else if (el && !el.classList.contains('closing')) { el.classList.add('closing'); setTimeout(() => el.remove(), 320); }
}
async function signInDone() {
  closeSheet();
  toast('Connecté');
  let r = null;
  try { r = await syncAfterSignIn(); } catch (e) { toast(cloudMsg(e)); }
  // téléphone d'un autre compte : l'écran de connexion reste par-dessus ses données jusqu'au choix
  if (r && r.other) { UI.gateHold = true; return openOtherPhone(r.backup); }
  UI.gate = null; UI.signin = null; UI.gateOpen = false; syncGate();
  claimPhone();
  const o = cloudState();
  if (o.invite) {
    const code = o.invite; delete o.invite; cloudPut(o);
    try { const name = await cloudAddFriend(code); await cloudRpc('set_inviter', { p_code: code }); toast(`Demande envoyée à ${name}`); } catch (e) { /* code périmé : tant pis */ }
  }
  await onlineSync(true);
  render(true);
  if (!S.onboarded) { UI.ob = Math.max(UI.ob || 0, 1); renderOnboard(); if (r === 'saved') toast('Aucune sauvegarde sur ce compte : termine la présentation'); return; }
  renderOnboard();
  if (r && r.ask) return openRestoreChoice(r.ask);
  if (r === 'restored') toast('Tes données sont revenues');
  if (r === 'restored-locked') return openUnlock(true);
  healthAskSoon();
}
/** Ce téléphone appartient désormais au compte connecté (sert à repérer un autre compte à la prochaine connexion). */
function claimPhone() { const id = cloudUser()?.id; if (id && S.owner !== id) { S.owner = id; save(); } }
/** Ce téléphone contient les données d'un autre compte : on ne les mélange jamais au sien. */
function openOtherPhone(b) {
  UI.otherBackup = b;
  $('#sheet-title').textContent = 'Un autre compte';
  $('#sheet-body').innerHTML = `<p class="small muted" style="margin:4px 0 12px">Ce téléphone contient les données d'un autre compte Forme. Pour continuer avec le tien, elles seront retirées de ce téléphone (y compris ses photos). La sauvegarde en ligne de l'autre compte ne bouge pas.</p>
    <button class="primary block" data-action="gate-wipe">${b ? 'Retirer et reprendre ma sauvegarde' : 'Retirer et commencer'}</button>
    <button class="plain block" data-action="gate-cancel" style="margin-top:8px">Annuler</button>`;
  showSheet(); $('#sheet').classList.add('top');
}
/** Ce téléphone a déjà des données, et une sauvegarde en ligne existe aussi : on demande laquelle garder. */
function openRestoreChoice(b) {
  UI.restore = b;
  $('#sheet-title').textContent = 'Une sauvegarde existe déjà';
  $('#sheet-body').innerHTML = `<p class="small muted" style="margin:4px 0 12px">Ton compte a une sauvegarde du ${fmtDate(String(b.updated_at).slice(0, 10), { day: 'numeric', month: 'long' })} (${backupCount(b.data)} séance${backupCount(b.data) > 1 ? 's' : ''}). Ce téléphone a aussi ses données (${S.sessions.length} séance${S.sessions.length > 1 ? 's' : ''}).</p>
    <button class="primary block" data-action="rs-cloud">Reprendre la sauvegarde en ligne</button>
    <button class="tinted block" data-action="rs-phone" style="margin-top:8px">Garder ce téléphone</button>
    <p class="small muted" style="margin-top:12px">« Reprendre » remplace les données de ce téléphone (une copie reste dans Réglages › Données). « Garder » remplace la sauvegarde en ligne.</p>`;
  showSheet();
}

/* ---------- Cycle et grossesse dans la sauvegarde : accord explicite (données de santé, RGPD art. 9) ---------- */
function healthAskSoon() {
  if (!healthToAsk() || S.active || UI.healthAsked) return;
  setTimeout(() => { if (healthToAsk() && !S.active && $('#sheet')?.hidden !== false && !$('#gate') && !$('#onboard')) openHealthAsk(); }, 600);
}
function openHealthAsk() {
  UI.healthAsked = true;   // une fois par ouverture de l'app au plus : « Plus tard » ne harcèle pas
  $('#sheet-title').textContent = 'Sauvegarder ton cycle ?';
  $('#sheet-body').innerHTML = `<p class="small muted" style="margin:4px 0 12px">Ton suivi du cycle${cyc().mode === 'preg' || cyc().mode === 'post' ? ', de grossesse et de post-partum' : ''} peut rejoindre ta sauvegarde en ligne, pour le retrouver si tu changes de téléphone.</p>
    <p class="small muted" style="margin:0 0 12px">Ce sont des données de santé : elles sont gardées sur un serveur en Europe, accessibles à ton seul compte, jamais montrées à tes amis ni utilisées pour autre chose. Tu peux changer d'avis à tout moment dans Profil › Compte.</p>
    <button class="primary block" data-action="health-yes">Oui, les sauvegarder</button>
    <button class="tinted block" data-action="health-no" style="margin-top:8px">Non, les garder sur ce téléphone</button>
    <button class="plain block" data-action="sheet-close" style="margin-top:6px">Plus tard</button>
    <a class="small acc-privacy" href="confidentialite.html" target="_blank" rel="noopener">Règles de confidentialité</a>`;
  showSheet();
}
function setHealth(on) {
  S.settings.healthCloud = on; save();
  backupNow();
  toast(on ? 'Ton cycle sera sauvegardé' : 'Ton cycle reste sur ce téléphone');
}

/* ---------- Ancienne sauvegarde chiffrée (v0.9.0–0.9.1) : entrer son code pour la rouvrir ---------- */
function openUnlock(fromRestore = false) {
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
function accountSummary() {
  if (!cloudUser()) return 'non connecté';
  const o = cloudState();
  return o.backupAt ? `sauvegardé ${agoTxt(o.backupAt)}` : esc(cloudUser().email || 'connecté');
}
function accountHTML() {
  if (!cloudUser()) return `<p class="small muted" style="margin-bottom:10px">Un compte sauvegarde tes données et te permet de t'entraîner avec tes amis. Sans compte, tout reste sur ce téléphone.</p>
    <button class="primary block" data-action="fr-signin">Créer mon compte ou me connecter</button>
    <a class="small acc-privacy" href="confidentialite.html" target="_blank" rel="noopener">Règles de confidentialité</a>`;
  const o = cloudState(), p = o.profile || {};
  return `<div class="acc-line"><span class="small muted">E-mail</span><b>${esc(cloudUser().email || '')}</b></div>
    <label class="field" style="margin-top:8px"><span>Pseudo (visible par tes amis)</span><input data-cloud="name" maxlength="20" value="${esc(p.name || '')}"></label>
    <div class="acc-line"><span class="small muted">Code ami</span><b class="mono">${esc(p.code || '…')}</b></div>
    <label class="switch-row" style="margin-top:8px"><span><b>Partager mes séances</b><small>Nom, durée, séries et records. Jamais les charges.</small></span><input type="checkbox" class="switch" data-cloud="share" ${shareOn() ? 'checked' : ''}></label>
    <label class="switch-row" style="margin-top:8px"><span><b>Proposer une photo après la séance</b><small>Facultative, vue seulement par tes amis.</small></span><input type="checkbox" class="switch" data-cloud="photo" ${S.settings.feedPhoto !== false ? 'checked' : ''}></label>
    <div class="acc-line" style="margin-top:8px"><span class="grow"><b>Sauvegarde en ligne</b><small class="muted">${o.backupAt ? `dernière ${agoTxt(o.backupAt)}` : 'pas encore faite'}${o.backupErr ? ` · ${esc(cloudMsg({ code: o.backupErr }))}` : ''}</small></span><button class="tinted mini" data-action="acc-backup">Sauvegarder</button></div>
    <p class="small muted">Tout est sauvegardé sur un serveur en Europe, photos comprises, et revient si tu changes de téléphone.</p>
    ${hasSecret() || healthOk() !== null ? `<label class="switch-row" style="margin-top:8px"><span><b>Sauvegarder mon cycle</b><small>Données de santé : jamais montrées à tes amis.</small></span><input type="checkbox" class="switch" data-cloud="health" ${healthOk() ? 'checked' : ''}></label>` : ''}
    ${o.vaultLocked ? '<button class="tinted block" data-action="rc-enter" style="margin-top:8px">Entrer mon ancien code de récupération</button>' : ''}
    <a class="small acc-privacy" href="confidentialite.html" target="_blank" rel="noopener">Règles de confidentialité</a>
    <button class="plain block" data-action="acc-out" style="margin-top:8px">Me déconnecter</button>
    <button class="plain block danger-text" data-action="acc-del">Supprimer mon compte</button>`;
}
/** Champ ou interrupteur du groupe Compte (main.js renvoie ici les « change » avec data-cloud). */
async function accountChange(t) {
  if (t.dataset.cloud === 'health') { setHealth(t.checked); return; }
  if (t.dataset.cloud === 'photo') { S.settings.feedPhoto = t.checked; save(); return; }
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
async function onlineInvite(code) {
  code = String(code || '').trim().toUpperCase();
  if (!isFriendCode(code)) { toast('Lien non reconnu'); return false; }
  if (!cloudOn()) { toast('Le mode en ligne n\'est pas encore ouvert'); return false; }
  if (!cloudUser()) { const o = cloudState(); o.invite = code; cloudPut(o); openSignIn(); return true; }
  try { const name = await cloudAddFriend(code); toast(`Demande envoyée à ${name}`); onlineSync(true); return true; }
  catch (e) { toast(cloudMsg(e)); return false; }
}

/* =========================================================
   Actions (main.js les ajoute à la carte ACTIONS)
   ========================================================= */
const busy = (el, on = true) => { if (el) { el.disabled = on; el.classList.toggle('busy', on); } };
const ACTIONS_FRIENDS = {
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
    S = defaults(); await PDB.clear().catch(() => {}); PHOTOS = []; UI.tab = 'home';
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
  'rs-cloud': async () => { const b = UI.restore; if (!b) return; closeSheet(); const r = await restoreBackup(b); UI.restore = null; claimPhone(); await PDB.clear().catch(() => {}); PHOTOS = []; photoSync().then(() => render()); render(true); toast('Sauvegarde reprise'); if (r.locked) openUnlock(true); },
  'rs-phone': () => { UI.restore = null; closeSheet(); backupNow(); photoSync(); toast('Ce téléphone sera la sauvegarde'); healthAskSoon(); },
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
  'fr-remove': async (el) => {
    const f = cloudCache()?.friends.find((x) => x.id === el.dataset.id);
    if (!f || !confirm(`Retirer ${f.name} de tes amis ?`)) return;
    try { await cloudRemoveFriend(f.id); closeSheet(); toast('Ami retiré'); await onlineSync(true); render(); } catch (e) { toast(cloudMsg(e)); }
  },
  'fr-block': async (el) => {
    const f = cloudCache()?.friends.find((x) => x.id === el.dataset.id);
    if (!f || !confirm(`Bloquer ${f.name} ? Vous ne serez plus amis et aucune demande ne sera possible entre vous. Son pseudo sera signalé à l'équipe de Forme.`)) return;
    try { await cloudBlock(f.id); await cloudReport(f.id, null, 'bloqué depuis l\'app'); closeSheet(); toast('Bloqué'); await onlineSync(true); render(); } catch (e) { toast(cloudMsg(e)); }
  },
  'fr-nudge': async (el) => {
    busy(el);
    try { await cloudNudge(el.dataset.id); toast('Message envoyé : « Je t\'attends pour ta prochaine séance »'); buzz(20); await onlineSync(true); render(); }
    catch (e) { toast(e.code === 'too_many' ? 'Déjà motivé aujourd\'hui' : cloudMsg(e)); busy(el, false); }
  },
  'fr-cheer': async (el) => {
    const id = +el.dataset.id, k = el.dataset.k, c = cloudCache(), me = cloudUser()?.id;
    if (!c || !me) return;
    // tout de suite à l'écran, puis confirmé (ou annulé) par le serveur
    const prev = c.cheers.slice();
    const had = c.cheers.find((x) => x.event_id === id && x.from_user === me);
    c.cheers = c.cheers.filter((x) => !(x.event_id === id && x.from_user === me));
    if (!had || had.kind !== k) c.cheers.unshift({ event_id: id, from_user: me, to_user: c.feed.find((e) => e.id === id)?.user_id, kind: k, created_at: new Date().toISOString() });
    const o = cloudState(); o.cache = c; cloudPut(o); buzz(10); render();
    try { await cloudCheer(id, k); } catch (e) { const o2 = cloudState(); o2.cache.cheers = prev; cloudPut(o2); render(); toast(cloudMsg(e)); }
  },
  'fr-unpost': (el) => { cloudUnpost(el.dataset.id); dropSessionPhoto(el.dataset.id); const c = cloudCache(); if (c) { const o = cloudState(); o.cache.feed = c.feed.filter((e) => e.data?.u !== el.dataset.id || e.user_id !== cloudUser().id); cloudPut(o); } if (UI.summary) { UI.summary.posted = null; UI.summary.unposted = true; } render(); toast('Séance retirée de ton activité'); },
  'fr-join': async (el) => {
    const c = cloudCache(), x = c?.challenges.find((y) => y.id === el.dataset.id);
    if (!x) return;
    busy(el);
    try {
      await cloudJoinChallenge(x.id);
      const o = social();
      if (!o.challenges.some((y) => y.id === x.id)) o.challenges.push({ id: x.id, t: x.t, g: +x.g, s: x.s, e: x.e, n: x.n, x: x.x || '', team: !!x.team, by: nameOf(x.owner, c), mine: false, online: true, peers: {}, at: dk() });
      save(); cloudPushScores(); toast('Défi rejoint. À toi de jouer !'); buzz([30, 40, 60]);
      await onlineSync(true); render();
    } catch (e) { toast(cloudMsg(e)); busy(el, false); }
  },
  'acc-backup': async (el) => { busy(el); const ok = await backupNow(); toast(ok ? 'Sauvegardé' : cloudMsg({ code: cloudState().backupErr })); render(); },
  // Le compte est obligatoire : se déconnecter ramène à l'écran de connexion. On sauvegarde d'abord, sinon on reste connecté.
  'acc-out': async (el) => {
    if (!confirm('Te déconnecter ? Tes données sont sauvegardées d\'abord. Il faudra te reconnecter pour utiliser Forme.')) return;
    busy(el);
    if (S.onboarded && !(await backupNow())) { busy(el, false); toast(`Sauvegarde impossible (${cloudMsg({ code: cloudState().backupErr })}) : reste connecté pour ne rien perdre`); return; }
    await cloudSignOut(); UI.gate = { step: 'old' }; closeSheet(); render(true); toast('Déconnecté');
  },
  // Supprimer le compte efface aussi ce téléphone : sans compte, Forme ne s'utilise pas.
  'acc-del': async () => {
    if (!confirm('Supprimer ton compte ? Ta sauvegarde en ligne, tes amis, ton activité et les données de ce téléphone seront effacés définitivement. Exporte-les avant (Données › Sauver) si tu veux les garder.')) return;
    try {
      await cloudDeleteAccount();
      S = defaults(); save(); await PDB.clear().catch(() => {}); PHOTOS = []; UI.tab = 'home'; UI.gate = { step: 'new' }; UI.ob = 0;
      closeSheet(); render(true); toast('Compte supprimé');
    } catch (e) { toast(cloudMsg(e)); }
  },
};

/* Démarrage : session reprise, fil rafraîchi, et de nouveau au retour dans l'app. */
function onlineBoot() {
  if (!cloudBoot()) return false;
  try {
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') backupNow();
      else onlineSync();
    });
  } catch (e) { /* hors navigateur */ }
  if (cloudUser()) { onlineSync(true); backupSoon(5000); }
  return true;
}
