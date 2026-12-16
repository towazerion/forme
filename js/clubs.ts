import { AV_COLORS, FRIEND_WEEKS, avatar, myWeeks, weeksOf } from './amis.ts';
import { cloudCache, cloudCreateGuild, cloudInvitePreview, cloudGuildCode, cloudGuildColor, cloudJoinGuild, cloudKick, cloudLeaveGuild, cloudMsg, cloudOn, cloudPut, cloudRenameGuild, cloudReport, cloudRpc, cloudState, cloudUser } from './cloud.ts';
import { $, S, UI, addDays, daysBetween, dk, esc, fmtDate, kg, round1, weekStart } from './core.ts';
import { CHEERS, agoTxt, busy, isFriendCode, nameOf, onlineSync, openSignIn } from './friends.ts';
import { go } from './main.ts';
import { countedActDays } from './rank.ts';
import { render } from './render.ts';
import { appUrl, chGoal, feedNums, chVal, challengeTitle, challengeValue, monthSpan, myName, openShareLink, pickChallenge, social } from './social.ts';
import { buzz, closeSheet, ic, openChoices, showSheet, toast } from './ui.ts';
/* Forme · clubs.ts : les clubs privés, sur invitation (onglet Amis › Clubs).
   · Un club = ta bande (la salle, les collègues, la famille) : 30 membres au plus, 5 clubs par personne.
   · Un objectif commun chaque semaine, calculé tout seul : environ 8 séances sur 10 de celles que les membres ont prévues.
     La série du club compte les semaines d'affilée où l'objectif est atteint.
   · On voit la régularité des membres (séances faites sur prévues) et leurs séances, jamais les charges, le poids ni le cycle.
   · Côté serveur ce sont les « guildes » (supabase/schema.sql) : lecture réservée aux membres, écriture par fonctions.
   Module ES : il importe ce qu'il utilise des autres fichiers de js/ (point d'entrée : js/app.ts). */

export const CLUB_RATE = 0.8, CLUB_MAX = 30, CLUBS_PER_USER = 5;
export const CLUB_LINK = 'c';   // lien d'invitation : …#c=CODE

/** Couleurs des membres dans un club : moi en corail, les autres dans l'ordre d'arrivée (6 couleurs distinctes),
    la même sur leur rond et dans la jauge, pour qu'on les reconnaisse. */
export const ME_COLOR = ['#ff8f6b', '#e8456f'];
export const memberAv = (m) => `<span class="am-av" style="--a1:${m.col[0]};--a2:${m.col[1]}" aria-hidden="true">${esc(([...(m.me ? myName() || 'Moi' : m.name)][0] || '?').toUpperCase())}</span>`;
export const clubColor = (g) => AV_COLORS[Math.min(AV_COLORS.length - 1, Math.max(0, +g?.color || 0))];
export const colorVars = (c) => `--c1:${c[0]};--c2:${c[1]}`;
// …#c=CODE~MONCODE : le club, et qui invite (pour l'aperçu sans compte et le parrainage)
export const clubLink = (code) => { const my = cloudState().profile?.code; return `${appUrl()}#${CLUB_LINK}=${code}${my ? `~${my}` : ''}`; };

/** Membres d'un club, avec leurs semaines (moi : mes vraies séances ; les autres : leur résumé en ligne). */
export function clubMembers(g, c = cloudCache(), me = cloudUser()?.id, today = dk()) {
  if (!g || !c) return [];
  let k = 0;
  return (c.gmembers || []).filter((m) => m.guild_id === g.id).map((m) => {
    const isMe = m.user_id === me;
    return { id: m.user_id, me: isMe, owner: m.user_id === g.owner, name: isMe ? 'Toi' : c.names?.[m.user_id] || 'Un membre', col: isMe ? ME_COLOR : AV_COLORS[k++ % AV_COLORS.length],
      w: isMe ? myWeeks() : weeksOf(c.sums?.[m.user_id], today), m28: isMe ? S.sessions.filter((s) => s.date > addDays(today, -28)).length + countedActDays(addDays(today, -27), today).length : +c.sums?.[m.user_id]?.m28 || 0 };
  });
}
/** La semaine du club : séances faites à tous, objectif, série, jours restants. */
export function clubWeek(members, today = dk()) {
  const ws = members.filter((m) => m.w);
  const goal = Math.max(1, Math.round(CLUB_RATE * ws.reduce((t, m) => t + m.w.pw, 0)));
  const doneAt = (i) => ws.reduce((t, m) => t + (m.w.wk[i] || 0), 0);
  let n = 0;
  for (let i = 1; i < FRIEND_WEEKS && ws.length && doneAt(i) >= goal; i++) n++;
  const done = doneAt(0), now = done >= goal;
  if (now) n++;
  const left = 7 - daysBetween(weekStart(today), today);   // jours restants, aujourd'hui compris
  const weeks = [...Array(6)].map((_, i) => doneAt(6 - i) >= goal);   // 6 semaines finies, de la plus ancienne à la dernière
  return { done, goal, n, now, left, need: Math.max(0, goal - done), danger: n > 0 && !now && left <= 3, weeks };
}
/** Invitations reçues dans l'app (une par club, la plus récente), 14 jours au plus. */
export function clubInvites(c = cloudCache(), me = cloudUser()?.id) {
  const mine = new Set<any>((c?.guilds || []).map((g) => g.id)), seen = new Set<any>();
  return (c?.nudges || []).filter((n) => n.kind === 'club' && n.to_user === me && n.data?.g && !mine.has(n.data.g) && Date.now() - Date.parse(n.created_at) < 14 * 864e5)
    .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)))
    .filter((n) => !seen.has(n.data.g) && seen.add(n.data.g));
}
/** Amis à qui proposer un club : membre, déjà invité (7 jours), ou à inviter. */
export function clubInviteList(g, c = cloudCache(), me = cloudUser()?.id) {
  const members = new Set<any>((c?.gmembers || []).filter((m) => m.guild_id === g.id).map((m) => m.user_id));
  const sent = new Set<any>((c?.nudges || []).filter((n) => n.kind === 'club' && n.from_user === me && n.data?.g === g.id && Date.now() - Date.parse(n.created_at) < 7 * 864e5).map((n) => n.to_user));
  return (c?.friends || []).filter((f) => f.status === 'friend').map((f) => ({ ...f, st: members.has(f.id) ? 'member' : sent.has(f.id) ? 'sent' : 'free' }))
    .sort((a, b) => ['free', 'sent', 'member'].indexOf(a.st) - ['free', 'sent', 'member'].indexOf(b.st) || a.name.localeCompare(b.name, 'fr'));
}
const invCard = (n, c) => `<div class="card cl-inv"><div class="cl-top"><span class="cl-ico" style="${colorVars(AV_COLORS[1])}" aria-hidden="true">${esc([...(n.data.n || '?')][0].toUpperCase())}</span>
    <span class="grow"><b>${esc(n.data.n || 'Un club')}</b><small>${esc(nameOf(n.from_user, c))} t'invite dans son club</small></span></div>
    <div class="cl-two"><button class="primary" data-action="club-inv-yes" data-id="${n.id}">Rejoindre</button><button class="tinted" data-action="club-inv-no" data-id="${n.id}">Non merci</button></div></div>`;

/** Mes clubs, avec leur semaine. */
export function myClubs(c = cloudCache()) {
  return (c?.guilds || []).map((g) => { const ms = clubMembers(g, c); return { g, ms, wk: clubWeek(ms) }; });
}
/** Séances récentes des membres (pas les défis ni les badges). */
export function clubFeed(g, c = cloudCache(), n = 8) {
  const ids = new Set<any>((c?.gmembers || []).filter((m) => m.guild_id === g.id).map((m) => m.user_id));
  return (c?.gfeed || []).filter((e) => ids.has(e.user_id) && ['session', 'cardio'].includes(e.kind))
    .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at))).slice(0, n);
}

/** Le défi du club en cours (un seul à la fois, voulu par le serveur), avec le total de tous et ma part. */
export function clubChallenge(g, c = cloudCache(), today = dk()) {
  const x = (c?.challenges || []).filter((y) => y.guild === g.id && y.e >= today).sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || '')))[0];
  if (!x) return null;
  const local = social().challenges.find((y) => y.id === x.id), me = cloudUser()?.id;
  const others = (c.members || []).filter((m) => m.challenge_id === x.id && m.user_id !== me).reduce((t, m) => t + (+m.value || 0), 0);
  const mine = local ? challengeValue(local) : 0, v = round1(mine + others), ch = { ...x, g: +x.g };
  return { x: ch, local, mine, v, pct: Math.max(0, Math.min(1, v / ch.g)), won: v >= ch.g, soon: today < x.s, left: Math.max(0, daysBetween(today, x.e)) };
}
/** Objectifs proposés pour un défi du club, sur le mois en cours : séances (≈ l'objectif de la semaine × le nombre de semaines), cardio. */
export function clubChallengeGoals(wk, members, today = dk()) {
  const m = monthSpan(today), days = daysBetween(m.s, m.e) + 1;
  return { ...m, s1: Math.max(2, Math.round((wk.goal * days) / 7)), c1: Math.max(60, Math.round((members * 60 * days) / 7 / 30) * 30) };
}

/* ---------- Écrans ---------- */
const leftTxt = (d) => (d > 1 ? `${d} jours` : 'dernier jour');
function gaugeCells(ms, wk) {
  const cells: string[] = [];
  for (const m of [...ms].sort((a, b) => (b.w?.wk[0] || 0) - (a.w?.wk[0] || 0))) {
    const col = colorVars(m.col);
    for (let k = 0; k < (m.w?.wk[0] || 0); k++) cells.push(`<i class="f" style="${col}"></i>`);
  }
  while (cells.length < wk.goal) cells.push('<i></i>');
  return cells.slice(0, Math.max(wk.goal, Math.min(cells.length, 60)));
}
function clubCard({ g, ms, wk }) {
  const cells = [...Array(wk.goal)].map((_, i) => `<i class="${i < wk.done ? 'f' : ''}"></i>`).join('');
  return `<button class="card cl-card" style="${colorVars(clubColor(g))}" data-action="club-open" data-id="${g.id}">
    <span class="cl-top"><span class="cl-ico" aria-hidden="true">${esc([...g.name][0].toUpperCase())}</span><span class="grow"><b>${esc(g.name)}</b><small>${ms.length} membre${ms.length > 1 ? 's' : ''}</small></span>
      ${wk.n ? `<span class="cl-streak" aria-label="${wk.n} semaines d'affilée">${ic('flame')}${wk.n}</span>` : ''}</span>
    <span class="cl-gauge" aria-hidden="true">${cells}</span>
    <span class="cl-line"><span><b>${wk.done}/${wk.goal}</b> séances cette semaine</span><span>${wk.now ? 'objectif atteint' : `encore ${wk.need} · ${leftTxt(wk.left)}`}</span></span></button>`;
}
export function clubsListHTML(c = cloudCache()) {
  if (!c) return '<div class="card social-card"><p class="small muted center">Chargement…</p></div>';
  const list = myClubs(c);
  const intro = `<div class="card cl-empty">
      <span class="cl-ico" style="${colorVars(AV_COLORS[2])}" aria-hidden="true">${ic('users')}</span>
      <p>Un club, c'est ta bande : la salle, les collègues, la famille. Un objectif commun chaque semaine, et chacun compte.</p>
      <button class="primary block with-ic" data-action="club-new">${ic('plus')}Créer un club</button>
      <button class="plain block" data-action="club-join">J'ai un code d'invitation</button></div>`;
  const inv = clubInvites(c), invs = inv.length ? `<div class="section-label">Invitations</div>${inv.map((n) => invCard(n, c)).join('')}` : '';
  const more = list.length >= CLUBS_PER_USER ? '' : `<div class="cl-two"><button class="tinted with-ic" data-action="club-new">${ic('plus')}Créer un club</button><button class="tinted" data-action="club-join">J'ai un code</button></div>`;
  return invs + (list.length ? `<div class="section-label">Tes clubs</div>${list.map(clubCard).join('')}${more}` : intro);
}
export function clubPageHTML(id, c = cloudCache()) {
  const g = (c?.guilds || []).find((x) => x.id === id);
  if (!g) { UI.club = null; return clubsListHTML(c); }
  const me = cloudUser()?.id, ms = clubMembers(g, c), wk = clubWeek(ms), col = colorVars(clubColor(g));
  const rows = ms.filter((m) => m.w).map((m) => ({ ...m, done: m.w.wk[0], goal: m.w.pw, ratio: Math.min(1, m.w.wk[0] / m.w.pw) }))
    .sort((x, y) => y.ratio - x.ratio || y.done - x.done || (x.me ? -1 : y.me ? 1 : x.name.localeCompare(y.name, 'fr')));
  const owner = ms.find((m) => m.owner);
  const feed = clubFeed(g, c), weekStartIso = weekStart(dk());
  const byId = new Map<any, any>(ms.map((m) => [m.id, m]));
  const ev = (e) => {
    const d = e.data || {}, mine = e.user_id === me, who = mine ? 'Toi' : nameOf(e.user_id, c);
    const cheers = (c.cheers || []).filter((x) => x.event_id === e.id), my = cheers.find((x) => x.from_user === me)?.kind;
    const v = feedNums(d);   // v0.9.69 : jamais de texte brut venu d'un autre compte
    const bits = esc([agoTxt(e.created_at), `${v.min} min`, e.kind === 'cardio' ? (v.km ? `${kg(v.km)} km` : '') : v.sets ? `${v.sets} séries` : '', v.rec ? `${v.rec} record${v.rec > 1 ? 's' : ''}` : ''].filter(Boolean).join(' · '));
    const thisWeek = dk(new Date(e.created_at)) >= weekStartIso;
    const side = mine ? (cheers.length ? `<span class="am-chip">${ic('heart')}<small>${cheers.length}</small></span>` : thisWeek ? '<span class="cl-plus">+1 pour le club</span>' : '')
      : `<button class="am-chip ${my ? 'on' : ''}" data-action="fr-cheer" data-id="${e.id}" data-k="${my || 'bravo'}" aria-pressed="${!!my}" aria-label="${my ? 'Retirer ta réaction' : 'Bravo'}">${ic(my ? CHEERS[my].ic : 'heart')}${cheers.length ? `<small>${cheers.length}</small>` : ''}</button>`;
    return `<div class="cl-ev">${byId.has(e.user_id) ? memberAv(byId.get(e.user_id)) : avatar(e.user_id, who, mine)}<span class="grow"><b>${esc(who)} · ${esc(d.n || (e.kind === 'cardio' ? 'Cardio' : 'Séance'))}</b><small>${esc(bits)}</small></span>${side}</div>`;
  };
  return `<button class="plain" data-action="club-back" style="margin:0 0 8px 0">${ic('chevL')}Clubs</button>
    <div class="card cl-hero" style="${col}">
      <span class="cl-ico big" aria-hidden="true">${esc([...g.name][0].toUpperCase())}</span>
      <h2>${esc(g.name)}</h2><small>${ms.length} membre${ms.length > 1 ? 's' : ''}${owner ? ` · créé par ${esc(owner.me ? 'toi' : owner.name)}` : ''}</small>
      <div class="cl-avs" aria-hidden="true">${ms.slice(0, 8).map(memberAv).join('')}${ms.length > 8 ? `<span class="am-av more">+${ms.length - 8}</span>` : ''}</div>
    </div>
    <div class="section-label">Objectif de la semaine</div>
    <div class="card cl-goal">
      <div class="cl-goal-h"><span><small>à vous tous</small><b class="n">${wk.done} <span>/ ${wk.goal} séance${wk.goal > 1 ? 's' : ''}</span></b></span><span class="small muted">${wk.left > 1 ? `fin dans ${wk.left} jours` : 'dernier jour'}</span></div>
      <div class="cl-gauge big" role="img" aria-label="${wk.done} séances sur ${wk.goal}">${gaugeCells(ms, wk).join('')}</div>
      <div class="cl-who">${ms.filter((m) => m.w).map((m) => `<span style="${colorVars(m.col)}"><i></i>${esc(m.name)} ${m.w.wk[0]}</span>`).join('')}</div>
      ${wk.now ? `<div class="cl-note ok">${ic('check')}<span><b>Objectif atteint.</b> Bravo à vous tous : la série du club continue.</span></div>`
        : wk.danger ? `<div class="cl-note">${ic('flame')}<span>Plus que <b>${wk.need} séance${wk.need > 1 ? 's' : ''}</b> ${wk.left > 1 ? `en ${wk.left} jours` : 'd\'ici ce soir'} pour garder la série du club.</span></div>` : ''}
    </div>
    <div class="cl-stats">
      <div class="card cl-stat"><b>${ic('flame')}${wk.n}</b><small>semaine${wk.n > 1 ? 's' : ''} d'affilée avec l'objectif atteint</small>
        <span class="cl-weeks" aria-hidden="true">${wk.weeks.map((x) => `<i class="${x ? '' : 'no'}"></i>`).join('')}<i class="${wk.now ? '' : 'now'}"></i></span></div>
      <div class="card cl-stat"><b>${ic('dumbbell')}${ms.reduce((t, m) => t + m.m28, 0)}</b><small>séances à vous tous ces 4 dernières semaines</small></div>
    </div>
    ${rows.length > 1 ? `<div class="card am-lb">
      <div class="am-lb-h"><span><b>Régularité de la semaine</b><small>séances faites sur prévues · jamais les charges</small></span>${ic('trophy')}</div>
      ${rows.map((r, i) => `<div class="am-lb-row ${r.me ? 'me' : ''}"><span class="pos">${i + 1}</span>${memberAv(r)}<span class="grow">${esc(r.name)}</span>
        <span class="am-bar" aria-hidden="true"><i style="width:${Math.round(r.ratio * 100)}%"></i></span><span class="pts" aria-label="${r.done} séances sur ${r.goal}">${r.done}/${r.goal}</span></div>`).join('')}
    </div>` : ''}
    <div class="section-label">Défi du club</div>
    ${clubChallengeHTML(g, c, col)}
    <div class="section-label">Dans le club</div>
    <div class="card cl-feed">${feed.length ? feed.map(ev).join('') : '<p class="small muted center" style="margin:12px 0">Rien pour l\'instant. La prochaine séance de chacun apparaîtra ici.</p>'}</div>
    <div class="section-label">Membres</div>
    <div class="card social-card">
      ${ms.length < 2 ? '<p class="small muted soc-note">Tu es seul pour l\'instant : invite ta bande, le club prend vie à partir de deux.</p>' : ''}
      <div class="soc-share three"><button class="with-ic" data-action="club-invite" data-id="${g.id}">${ic('share')}Inviter</button><button class="with-ic" data-action="club-code" data-id="${g.id}">${ic('copy')}Code du club</button><button class="with-ic" data-action="club-settings" data-id="${g.id}">${ic('settings')}Réglages</button></div>
      <p class="small muted soc-note" style="margin-top:10px">Jusqu'à ${CLUB_MAX} membres. Chacun voit les séances et la régularité des autres, jamais leurs charges, leur poids ni leur cycle. Tu peux quitter le club à tout moment.</p>
    </div>`;
}
 function clubChallengeHTML(g, c, col) {
  const k = clubChallenge(g, c);
  if (!k) return `<div class="card cl-ch" style="${col}">
      <div class="cl-top"><span class="cl-ico" aria-hidden="true">${ic('flag')}</span><span class="grow"><b>Pas de défi en cours</b><small>Un objectif commun sur le mois : chaque séance de chacun compte.</small></span></div>
      <button class="tinted block with-ic" data-action="club-ch-new" data-id="${g.id}">${ic('plus')}Lancer un défi du club</button></div>`;
  const { x, local } = k, n = 10, full = k.v > 0 ? Math.max(1, Math.round(k.pct * n)) : 0;   // une case dès la 1re séance
  const right = k.won ? 'réussi, bravo à vous tous' : !local ? 'tu ne participes pas' : k.soon ? `commence le ${fmtDate(x.s, { day: 'numeric', month: 'long' })}` : `tu en as fait ${chVal(x, k.mine)}`;
  return `<div class="card cl-ch" style="${col}">
      <button class="cl-top plain-row" ${local ? `data-action="ch-open" data-id="${esc(x.id)}"` : 'disabled'}><span class="cl-ico" aria-hidden="true">${ic(k.won ? 'check' : 'flag')}</span><span class="grow"><b>${esc(x.n)}</b><small>lancé par ${esc(x.owner === cloudUser()?.id ? 'toi' : nameOf(x.owner, c))} · ${k.left === 0 ? 'dernier jour' : `jusqu'au ${fmtDate(x.e, { day: 'numeric', month: 'short' })}`}</small></span>${local ? ic('chevR', 'chev') : ''}</button>
      <div class="cl-gauge" role="img" aria-label="${chVal(x, k.v)} sur ${chGoal(x)}">${[...Array(n)].map((_, i) => `<i class="${i < full ? 'f' : ''}"></i>`).join('')}</div>
      <div class="cl-line"><span><b>${chVal(x, k.v)}/${chGoal(x)}</b></span><span>${right}</span></div>
      ${local ? '' : `<button class="primary block" data-action="fr-join" data-id="${esc(x.id)}">Participer</button>`}
    </div>`;
}
export const clubsTabHTML = (c = cloudCache()) => (UI.club ? clubPageHTML(UI.club, c) : clubsListHTML(c));

/* ---------- Feuilles ---------- */
const clubOf = (id) => (cloudCache()?.guilds || []).find((g) => g.id === id);
const swatches = (on) => `<div class="cl-sw" role="radiogroup" aria-label="Couleur">${AV_COLORS.map((c, i) => `<button class="${i === on ? 'on' : ''}" style="${colorVars(c)}" data-action="club-swatch" data-k="${i}" role="radio" aria-checked="${i === on}" aria-label="Couleur ${i + 1}"></button>`).join('')}</div>`;
function openCreate() {
  UI.clubColor = UI.clubColor ?? Math.floor(Math.random() * AV_COLORS.length);
  $('#sheet-title').textContent = 'Créer un club';
  $('#sheet-body').innerHTML = `<div class="cl-lbl">Nom</div>
    <input id="club-name" class="cl-field" maxlength="30" placeholder="La team du soir" autocomplete="off">
    <div class="cl-lbl">Couleur</div>${swatches(UI.clubColor)}
    <div class="cl-lbl">Objectif de la semaine</div>
    <div class="cl-auto"><b>Calculé tout seul</b><small>Chaque semaine, Forme additionne les séances prévues par chaque membre et fixe un objectif atteignable (environ 8 sur 10). Personne n'a à le régler : il suit le club quand quelqu'un arrive ou part.</small></div>
    <button class="primary block big" data-action="club-create-go">Créer et inviter</button>
    <button class="plain block" data-action="sheet-close" style="margin-top:6px">Annuler</button>`;
  showSheet(); setTimeout(() => $('#club-name')?.focus(), 250);
}
export async function openClubAfterJoin(g) {
  await onlineSync(true);
  UI.amisTab = 'clubs'; UI.club = g?.id || null;
  if (UI.tab !== 'friends') go('friends'); else render(true);
}
/** Lien d'invitation reçu (#c=CODE) : rejoindre, ou d'abord se connecter (repris après la connexion). */
export async function onlineClubInvite(code, by = '') {
  code = String(code || '').trim().toUpperCase(); by = String(by || '').trim().toUpperCase();
  if (!isFriendCode(code)) { toast('Lien non reconnu'); return false; }
  if (!cloudOn()) { toast('Le mode en ligne n\'est pas encore ouvert'); return false; }
  if (!cloudUser()) { const o = cloudState(); o.clubInvite = code; if (isFriendCode(by)) o.clubInviter = by; else delete o.clubInviter; cloudPut(o); openSignIn(); return true; }
  return confirmClubJoin(code);
}
/** v0.9.69 · un lien de club ne fait plus entrer sans le dire : on montre le club et ce que ses membres verront, puis on confirme. */
export async function confirmClubJoin(code) {
  let p = null;
  try { p = await cloudInvitePreview('c', code); } catch (e) { /* hors ligne : on confirme quand même, sans le nom */ }
  if (!p && navigator.onLine !== false) { toast('Ce lien de club ne marche plus'); return false; }
  if (UI.tab === 'friends') UI.amisTab = 'clubs';
  $('#sheet-title').textContent = p ? `Rejoindre « ${p.name} » ?` : 'Rejoindre ce club ?';
  $('#sheet-body').innerHTML = `${p ? `<p class="small muted center" style="margin:0 0 10px">${+p.members || 0} membre${+p.members > 1 ? 's' : ''}</p>` : ''}
    <p class="small soc-note" style="margin:0 2px 12px">Les membres verront tes séances (nom, durée, séries) et ta régularité. Jamais tes charges, ton poids, tes repas ni ton cycle. Tu peux quitter le club à tout moment.</p>
    <button class="primary block" data-action="club-join-ok" data-code="${esc(code)}">Rejoindre</button>
    <button class="plain block" data-action="sheet-close" style="margin-top:6px">Non merci</button>`;
  showSheet();
  return true;
}
/** Feuille « Inviter dans le club » : mes amis d'un geste, ou un lien pour les autres. */
export function openClubInvite(g) {
  const c = cloudCache(), list = clubInviteList(g, c);
  const row = (f) => `<div class="fr-row">${avatar(f.id, f.name)}<span class="grow"><b>${esc(f.name)}</b>${f.st === 'member' ? '<small>déjà dans le club</small>' : ''}</span>
      ${f.st === 'free' ? `<button class="primary mini" data-action="club-inv-send" data-id="${g.id}" data-u="${f.id}">Inviter</button>`
        : f.st === 'sent' ? `<span class="cl-sent">${ic('check')}Invité</span>` : ''}</div>`;
  $('#sheet-title').textContent = 'Inviter dans le club';
  $('#sheet-body').innerHTML = `${list.length ? `<div class="section-label" style="margin-top:0">Tes amis</div><div class="card social-card cl-inv-list" style="margin:0">${list.map(row).join('')}</div>
      <p class="small muted soc-note" style="margin:8px 2px 0">Ils reçoivent l'invitation dans Forme et rejoignent d'un geste.</p>`
      : '<p class="small muted center" style="margin:4px 0 12px">Pas encore d\'amis dans Forme : envoie-leur un lien.</p>'}
    <div class="section-label">Quelqu'un d'autre</div>
    <button class="tinted block with-ic" data-action="club-link" data-id="${g.id}">${ic('share')}Envoyer un lien d'invitation</button>`;
  showSheet();
}
function openMembers(g) {
  const c = cloudCache(), ms = clubMembers(g, c), boss = g.owner === cloudUser()?.id;
  $('#sheet-title').textContent = 'Membres';
  $('#sheet-body').innerHTML = `<div class="card social-card" style="margin:0">${ms.map((m) => `<div class="fr-row">${memberAv(m)}<span class="grow"><b>${esc(m.name)}</b><small>${m.owner ? 'créateur du club' : 'membre'}</small></span>
      ${!m.me && boss ? `<button class="plain mini" data-action="club-kick" data-id="${g.id}" data-u="${m.id}">Retirer</button>` : ''}
      ${!m.me ? `<button class="plain mini" data-action="club-report" data-id="${g.id}" data-u="${m.id}" aria-label="Signaler ${esc(m.name)}">${ic('flag')}</button>` : ''}</div>`).join('')}</div>
    <button class="plain block" data-action="sheet-close" style="margin-top:10px">Fermer</button>`;
  showSheet();
}

export const ACTIONS_CLUBS = {
  'club-join-ok': async (el) => {
    const code = el.dataset.code; busy(el, true);
    try { const g = await cloudJoinGuild(code); closeSheet(); toast(`Bienvenue dans « ${g.name} »`); buzz([30, 40, 60]); await openClubAfterJoin(g); }
    catch (e) { busy(el, false); toast(cloudMsg(e)); }
  },
  'club-ch-new': (el) => {
    const g = clubOf(el.dataset.id); if (!g) return;
    const ms = clubMembers(g), k = clubChallengeGoals(clubWeek(ms), ms.length);
    openChoices('Défi du club', [
      { action: 'club-ch-pick', data: { id: g.id, t: 's', g: k.s1, s: k.s, e: k.e }, html: `<b>${challengeTitle('s', k.s1, k.s, k.e)} à vous tous</b><span class="small muted">Chaque séance de chacun compte (une par jour et par personne)</span>` },
      { action: 'club-ch-pick', data: { id: g.id, t: 'c', g: k.c1, s: k.s, e: k.e }, html: `<b>${challengeTitle('c', k.c1, k.s, k.e)} à vous tous</b><span class="small muted">Séances cardio et sports notés, additionnés</span>` },
    ]);
  },
  'club-ch-pick': (el) => { const d = el.dataset; pickChallenge(d.t, +d.g, d.s, d.e, '', true, d.id); },
  'club-open': (el) => { UI.club = el.dataset.id; render(true); },
  'club-back': () => { UI.club = null; render(true); },
  'club-new': () => openCreate(),
  'club-swatch': (el) => { UI.clubColor = +el.dataset.k; el.parentElement.querySelectorAll('button').forEach((b) => { const on = b === el; b.classList.toggle('on', on); b.setAttribute('aria-checked', String(on)); }); },
  'club-create-go': async (el) => {
    const name = ($('#club-name')?.value || '').trim();
    if ([...name].length < 3) { toast('Un nom de 3 caractères au moins'); return; }
    busy(el);
    try {
      const g = await cloudCreateGuild(name);
      if (UI.clubColor) await cloudGuildColor(g.id, UI.clubColor).catch(() => {});
      UI.clubColor = null; closeSheet(); toast('Club créé'); buzz([30, 40, 60]);
      await openClubAfterJoin(g);
      ACTIONS_CLUBS['club-invite']({ dataset: { id: g.id } });
    } catch (e) { toast(cloudMsg(e)); busy(el, false); }
  },
  'club-join': () => {
    $('#sheet-title').textContent = 'Rejoindre un club';
    $('#sheet-body').innerHTML = `<p class="small muted center" style="margin:4px 0 12px">Entre le code du club (8 caractères) ou colle le lien d'invitation.</p>
      <div class="row nowrap" style="gap:8px"><input id="club-code" class="grow mono" maxlength="200" autocapitalize="characters" autocomplete="off" spellcheck="false" placeholder="ABCD2345"><button class="primary" data-action="club-join-go">Rejoindre</button></div>`;
    showSheet(); setTimeout(() => $('#club-code')?.focus(), 250);
  },
  'club-join-go': async (el) => {
    const v = $('#club-code')?.value || '', m = /#c=([A-Za-z0-9]{8})/.exec(v), code = (m ? m[1] : v).trim().toUpperCase();
    if (!isFriendCode(code)) { toast('Code non reconnu : 8 lettres et chiffres'); return; }
    busy(el);
    try { const g = await cloudJoinGuild(code); closeSheet(); toast(`Bienvenue dans « ${g.name} »`); buzz([30, 40, 60]); await openClubAfterJoin(g); }
    catch (e) { toast(cloudMsg(e)); busy(el, false); }
  },
  'club-invite': (el) => { const g = clubOf(el.dataset.id); if (g) openClubInvite(g); },
  'club-inv-send': async (el) => {
    const g = clubOf(el.dataset.id), u = el.dataset.u; if (!g) return;
    busy(el);
    try {
      await cloudRpc('club_invite', { p_guild: g.id, p_other: u });
      const o = cloudState(); o.cache.nudges = [{ id: -Date.now(), from_user: cloudUser()?.id, to_user: u, kind: 'club', data: { g: g.id, n: g.name }, created_at: new Date().toISOString() }, ...(o.cache.nudges || [])]; cloudPut(o);
      buzz(10); toast(`Invitation envoyée à ${nameOf(u)}`); openClubInvite(g);
    } catch (e) { busy(el, false); toast(e.code === 'too_many' ? 'Déjà invité cette semaine' : cloudMsg(e)); }
  },
  'club-inv-yes': async (el) => {
    busy(el);
    try { const g = await cloudRpc('club_answer', { p_id: +el.dataset.id, p_yes: true }); closeSheet(); toast(`Bienvenue dans « ${g?.name || 'le club'} »`); buzz([30, 40, 60]); await openClubAfterJoin(g); }
    catch (e) { busy(el, false); toast(cloudMsg(e)); if (e.code === 'gone') onlineSync(true).then(() => render()); }
  },
  'club-inv-no': async (el) => {
    const id = +el.dataset.id, o = cloudState(), n = (o.cache?.nudges || []).find((x) => x.id === id);
    if (o.cache) { o.cache.nudges = o.cache.nudges.filter((x) => !(x.kind === 'club' && x.to_user === n?.to_user && x.data?.g === n?.data?.g)); cloudPut(o); }
    render(); toast('Invitation refusée');
    try { await cloudRpc('club_answer', { p_id: id, p_yes: false }); } catch (e) { /* déjà retirée */ }
  },
  'club-inv-see': () => { UI.amisTab = 'clubs'; UI.club = null; if (UI.tab !== 'friends') go('friends'); else render(true); },
  'club-link': (el) => {
    const g = clubOf(el.dataset.id); if (!g) return;
    openShareLink({ title: 'Inviter dans le club', url: clubLink(g.code), text: `${myName()} t'invite dans le club « ${g.name} » sur Forme`,
      note: `La personne ouvre le lien, crée son compte si besoin, et rejoint le club. Tu peux aussi lui donner le code : <b class="mono">${esc(g.code)}</b>.` });
  },
  'club-code': (el) => {
    const g = clubOf(el.dataset.id); if (!g) return;
    const boss = g.owner === cloudUser()?.id;
    $('#sheet-title').textContent = 'Code du club';
    $('#sheet-body').innerHTML = `<div class="rc-box big">${esc(g.code)}</div><p class="small muted center" style="margin:10px 0 14px">À taper dans Amis › Clubs › « J'ai un code ».</p>
      <button class="primary block with-ic" data-action="club-link" data-id="${g.id}">${ic('share')}Envoyer un lien d'invitation</button>
      ${boss ? `<button class="plain block" data-action="club-newcode" data-id="${g.id}" style="margin-top:6px">Changer le code (l'ancien ne marchera plus)</button>` : ''}`;
    showSheet();
  },
  'club-newcode': async (el) => {
    const g = clubOf(el.dataset.id); if (!g || !confirm('Changer le code ? L\'ancien code et les liens déjà envoyés ne marcheront plus.')) return;
    busy(el);
    try { await cloudGuildCode(g.id); await onlineSync(true); toast('Nouveau code prêt'); ACTIONS_CLUBS['club-code']({ dataset: { id: g.id } }); }
    catch (e) { toast(cloudMsg(e)); busy(el, false); }
  },
  'club-settings': (el) => {
    const g = clubOf(el.dataset.id); if (!g) return;
    const boss = g.owner === cloudUser()?.id, d = { id: g.id };
    openChoices(g.name, [
      ...(boss ? [{ action: 'club-rename', html: 'Renommer le club', data: d }, { action: 'club-colors', html: 'Changer la couleur', data: d }] : []),
      { action: 'club-members', html: boss ? 'Gérer les membres' : 'Voir les membres', data: d },
      { action: 'club-leave', html: 'Quitter le club', data: d },
    ]);
  },
  'club-rename': (el) => {
    const g = clubOf(el.dataset.id); if (!g) return;
    $('#sheet-title').textContent = 'Renommer le club';
    $('#sheet-body').innerHTML = `<input id="club-name" class="cl-field" maxlength="30" value="${esc(g.name)}" autocomplete="off">
      <button class="primary block" data-action="club-rename-go" data-id="${g.id}">Enregistrer</button>`;
    showSheet(); setTimeout(() => $('#club-name')?.focus(), 250);
  },
  'club-rename-go': async (el) => {
    const name = ($('#club-name')?.value || '').trim();
    if ([...name].length < 3) { toast('Un nom de 3 caractères au moins'); return; }
    busy(el);
    try { await cloudRenameGuild(el.dataset.id, name); closeSheet(); await onlineSync(true); render(); toast('Club renommé'); } catch (e) { toast(cloudMsg(e)); busy(el, false); }
  },
  'club-colors': (el) => {
    const g = clubOf(el.dataset.id); if (!g) return;
    UI.clubColor = +g.color || 0;
    $('#sheet-title').textContent = 'Couleur du club';
    $('#sheet-body').innerHTML = `${swatches(UI.clubColor)}<button class="primary block" data-action="club-color-go" data-id="${g.id}">Enregistrer</button>`;
    showSheet();
  },
  'club-color-go': async (el) => {
    busy(el);
    try { await cloudGuildColor(el.dataset.id, UI.clubColor || 0); UI.clubColor = null; closeSheet(); await onlineSync(true); render(); } catch (e) { toast(cloudMsg(e)); busy(el, false); }
  },
  'club-members': (el) => { const g = clubOf(el.dataset.id); if (g) openMembers(g); },
  'club-kick': async (el) => {
    const g = clubOf(el.dataset.id), name = nameOf(el.dataset.u);
    if (!g || !confirm(`Retirer ${name} du club ? Pour l'empêcher de revenir, change aussi le code du club.`)) return;
    busy(el);
    try { await cloudKick(g.id, el.dataset.u); await onlineSync(true); toast(`${name} ne fait plus partie du club`); openMembers(clubOf(g.id) || g); render(); } catch (e) { toast(cloudMsg(e)); busy(el, false); }
  },
  'club-report': async (el) => {
    const name = nameOf(el.dataset.u);
    if (!confirm(`Signaler le pseudo de ${name} à l'équipe de Forme ?`)) return;
    try { await cloudReport(el.dataset.u, el.dataset.id, 'signalé depuis un club'); toast('Merci, c\'est signalé'); } catch (e) { toast(cloudMsg(e)); }
  },
  'club-leave': async (el) => {
    const g = clubOf(el.dataset.id), ms = clubMembers(g);
    if (!g || !confirm(ms.length < 2 ? `Quitter « ${g.name} » ? Tu es seul : le club sera supprimé.` : `Quitter « ${g.name} » ?${g.owner === cloudUser()?.id ? ' Le membre le plus ancien deviendra créateur.' : ''}`)) return;
    try { await cloudLeaveGuild(g.id); closeSheet(); UI.club = null; await onlineSync(true); render(true); toast('Tu as quitté le club'); } catch (e) { toast(cloudMsg(e)); }
  },
};
