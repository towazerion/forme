import { bravoLabel } from './feedlife.ts';
import { clubMeetHTML } from './clubmeet.ts';
import { calm, calmTxt, boardRow } from './duo.ts';
import { dayPlan } from './day.ts';
import { obj3 } from './objets.ts';
import { clubFriends, shareText } from './moves.ts';
import { pl, tr } from './i18n.ts';
import { AV_COLORS, FRIEND_WEEKS, avatar, ringSvg, weeksOf, fairWeeks } from './amis.ts';
import { cloudCache, cloudCreateGuild, cloudGuildCode, cloudGuildColor, cloudInvitePreview, cloudJoinGuild, cloudKick, cloudLeaveGuild, cloudMsg, cloudOn, cloudPut, cloudQueue, cloudRenameGuild, cloudReport, cloudRpc, cloudState, cloudUser } from './cloud.ts';
import { $, addDays, daysBetween, distT, dk, esc, fmtDate, round1, save, UI, weekStart, S, clockT } from './core.ts';
import { agoTxt, busy, isFriendCode, nameOf, onlineSync, openSignIn, andList, waitCard } from './friends.ts';
import { go, goTo } from './main.ts';
import { countedActDays } from './rank.ts';
import { render } from './render.ts';
import { appUrl, chGoal, chName, chTitleTr, chVal, challengeValue, feedNums, mayTrain, monthSpan, myName, openShareLink, pairRow, pickChallenge, social, myShown } from './social.ts';
import { buzz, closeSheet, ic, openChoices, showSheet, toast } from './ui.ts';
/* Stedy · clubs.ts : les clubs privés, sur invitation (onglet Amis › Clubs).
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
// v0.10.150 : couleur du serveur illisible (texte) → première couleur, au lieu de AV_COLORS[NaN] qui plantait
export const clubColor = (g) => AV_COLORS[Math.min(AV_COLORS.length - 1, Math.max(0, Math.floor(+g?.color) || 0))];
export const colorVars = (c) => `--c1:${c[0]};--c2:${c[1]}`;
// …#c=CODE~MONCODE : le club, et qui invite (pour l'aperçu sans compte et le parrainage)
export const clubLink = (code) => { const my = cloudState().profile?.code; return `${appUrl()}#${CLUB_LINK}=${code}${my ? `~${my}` : ''}`; };

/** Séances des 4 dernières semaines : les semaines envoyées, jamais plus que les vraies séances (après un changement d'objectif, les semaines sont ramenées au nouveau). */
const last4 = (w, m28) => (w ? Math.min(m28 ?? Infinity, w.wk.slice(0, 4).reduce((x, y) => x + (y || 0), 0)) : 0);
/** Membres d'un club, avec leurs semaines (moi : mes vraies séances ; les autres : leur résumé en ligne). */
export function clubMembers(g, c = cloudCache(), me = cloudUser()?.id, today = dk()) {
  if (!g || !c) return [];
  let k = 0;
  return (c.gmembers || []).filter((m) => m.guild_id === g.id).map((m) => {
    const isMe = m.user_id === me;
    return { from: m.joined_at ? weekStart(dk(new Date(m.joined_at))) : '', id: m.user_id, me: isMe, owner: m.user_id === g.owner, name: isMe ? tr('Toi') : c.names?.[m.user_id] || tr('Un membre'), col: isMe ? ME_COLOR : AV_COLORS[k++ % AV_COLORS.length],
      w: isMe ? { wk: fairWeeks(today), pw: S.settings.perWeek || 3 } : weeksOf(c.sums?.[m.user_id], today), n4: last4(isMe ? { wk: fairWeeks(today) } : weeksOf(c.sums?.[m.user_id], today), isMe ? S.sessions.filter((s) => s.date > addDays(today, -28)).length + countedActDays(addDays(today, -27), today).length : c.sums?.[m.user_id]?.m28) };   // mes semaines comme les autres les lisent : la série du club est la même partout
  });
}
/** Membres pas encore amis, joignables (leur code ami est lu avec leur profil). Une demande, jamais d'office : la personne accepte ou non. */
export const strangers = (ms, c = cloudCache()) => { const kn = new Set<any>((c?.friends || []).map((f) => f.id)); const no = cloudState().noadd || {}; return ms.filter((m) => !m.me && !kn.has(m.id) && !no[m.id] && c?.codes?.[m.id]); };
/** La semaine du club : séances faites à tous, objectif, série, jours restants.
    v0.10.266 : chacun compte depuis la semaine où il est arrivé (le club créé ce matin affichait « 9 semaines d'affilée », celles de son créateur). */
export function clubWeek(members, today = dk()) {
  const ws = members.filter((m) => m.w), at = (i) => { const w = addDays(weekStart(today), -7 * i); return ws.filter((m) => !m.from || m.from <= w); };
  const old = (i) => { const w = addDays(weekStart(today), -7 * i), L = ws.filter((m) => !m.from || m.from < w); return L.length > 1 ? L : at(i); };
  const goalAt = (i) => Math.max(1, Math.round(CLUB_RATE * old(i).reduce((t, m) => t + m.w.pw, 0))), doneAt = (i) => at(i).reduce((t, m) => t + (m.w.wk[i] || 0), 0), goal = goalAt(0);
  const open = (i) => { const w = addDays(weekStart(today), -7 * i); return members.filter((m) => !m.from || m.from <= w).length > 1; };   // deux membres au moins, même si l'un n'envoie pas ses semaines
  const okAt = (i) => open(i) && at(i).length > 0 && doneAt(i) >= goalAt(i);
  let n = 0;
  for (let i = 1; i < FRIEND_WEEKS && okAt(i); i++) n++;
  const last = { done: doneAt(1), goal: goalAt(1), ok: okAt(1), n };   // v0.10.380 : la semaine finie, pour son bilan
  const done = doneAt(0), now = done >= goal;
  if (now) n++;
  const left = 7 - daysBetween(weekStart(today), today);   // jours restants, aujourd'hui compris
  const weeks = [...Array(6)].map((_, i) => okAt(6 - i));   // 6 semaines finies, de la plus ancienne à la dernière
  return { done, goal, n, now, left, need: Math.max(0, goal - done), danger: n > 0 && !now && left <= 3, weeks, last };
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
  const ago = (u) => Math.floor(Math.min(...(c?.nudges || []).filter((n) => n.kind === 'club' && n.from_user === me && n.to_user === u && n.data?.g === g.id).map((n) => Date.now() - Date.parse(n.created_at))) / 864e5);   // jours depuis ma dernière invitation (Infinity : jamais, ou refusée)
  return (c?.friends || []).filter((f) => f.status === 'friend').map((f) => ({ ...f, ago: ago(f.id) })).map((f) => ({ ...f, st: members.has(f.id) ? 'member' : f.ago < 7 ? 'sent' : 'free' }))
    .sort((a, b) => ['free', 'sent', 'member'].indexOf(a.st) - ['free', 'sent', 'member'].indexOf(b.st) || a.name.localeCompare(b.name, 'fr'));
}
/** v0.10.286 · ceux qu'on attend : deux semaines, comme l'invitation chez eux. Un refus l'efface : la personne n'est plus dans la liste, sans explication. */
export const clubWaiting = (g, c = cloudCache(), me = cloudUser()?.id) => clubInviteList(g, c, me).filter((f) => f.st !== 'member' && f.ago < 14).sort((a, b) => a.name.localeCompare(b.name, 'fr'));
const waitTxt = (L) => tr('En attente : {x}', { x: andList(L.map((f) => `<b>${esc(f.name)}</b>`)) });
const invCard = (n, c) => `${cover(AV_COLORS[1], 'kettle', esc(n.data.n || tr('Un club')), tr('{x} t\'invite dans son club', { x: esc(nameOf(n.from_user, c)) }), `<button class="cv-go" data-action="club-inv-yes" data-id="${n.id}">${tr('Rejoindre')}</button><button class="cv-go no" data-action="club-inv-no" data-id="${n.id}">${tr('Non merci')}</button>`)}
    <p class="cl-why">${tr('Les membres verront tes séances. Jamais tes charges, ton poids ni ton cycle.')}</p>`;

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

/** v0.10.159 · le serveur refuse un nouveau défi du club tant que le précédent n'est fini nulle part sur Terre (jour à UTC-12) :
    le 1er au matin, on dit à partir de quelle heure c'est possible au lieu d'un bouton qui échoue. Renvoie l'heure (ms) ou 0. */
export function clubChallengeLock(g, c = cloudCache(), now = Date.now()) {
  const srv = new Date(now - 12 * 3600e3).toISOString().slice(0, 10);
  const ends = (c?.challenges || []).filter((y) => y.guild === g.id && typeof y.e === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(y.e) && y.e >= srv).map((y) => y.e).sort();
  return ends.length ? Date.parse(`${addDays(ends[ends.length - 1], 1)}T12:00:00Z`) : 0;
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
export const membersTxt = (n) => tr(pl(n) ? '{n} membres' : '{n} membre', { n });
const CLUB_OBJ = ['halteres', 'kettle', 'ballon', 'disques', 'barre', 'velo'];
export const clubObj = (g) => CLUB_OBJ[Math.max(0, AV_COLORS.indexOf(clubColor(g)))] || 'halteres';
/** v0.10.379 · La couverture : un club est un lieu, pas une barre à remplir. Pleine page quand on y entre, carte arrondie sous les onglets. */
const cover = (c, obj: string, title: string, sub: string, foot = '', back = false) => `<div class="cv${back ? ' full' : ''}" style="${colorVars(c)}">${obj3(obj)}${back ? `<button class="cv-bk" data-action="club-back">${ic('chevL')}${tr('Clubs')}</button>` : ''}
    <h2>${title}</h2><small>${sub}</small>${foot ? `<div class="cv-f">${foot}</div>` : ''}</div>`;
/** Un club ouvert depuis la liste prend tout le haut de l'écran : l'en-tête de l'app se retire (render.ts). */
export const clubFull = (c = cloudCache()) => UI.tab === 'friends' && UI.amisTab === 'clubs' && !!UI.club && (c?.guilds || []).some((x) => x.id === UI.club);
/** Un club dans la liste : son objet, son nom, sa semaine. */
const clubRow = ({ g, ms, wk }) => `<button class="card cl-row" data-action="club-open" data-id="${g.id}"><span class="cl-em" style="${colorVars(clubColor(g))}">${obj3(clubObj(g))}</span><span class="grow"><b>${esc(g.name)}</b><small>${membersTxt(ms.length)}</small></span>${ms.length < 2 ? '' : `<span class="cl-n"><b>${wk.done}/${wk.goal}</b><small>${tr('cette semaine')}</small></span>`}${ic('chevR', 'chev')}</button>`;
/** La semaine : le compte, un morceau de barre par membre, les visages, un seul bouton. */
function weekBox({ g, ms, wk }, faces: string, foot: string) {
  const max = Math.max(wk.goal, wk.done, 1);
  const part = [...ms].filter((m) => m.w?.wk[0] > 0).sort((a, b) => b.w.wk[0] - a.w.wk[0]).map((m) => `<i style="${colorVars(m.col)};width:${Math.round((m.w.wk[0] / max) * 1000) / 10}%"></i>`).join('');
  return `<div class="card cl-wk" style="${colorVars(clubColor(g))}"><div class="cl-wt"><b>${wk.done}<i>/${wk.goal}</i></b><span class="grow"><strong>${tr(pl(wk.goal) ? 'séances' : 'séance')}</strong><small>${wk.now ? tr('objectif atteint') : wk.left > 1 ? tr('encore {n} jours', { n: wk.left }) : tr('dernier jour')}</small></span>${wk.n ? `<span class="cl-streak" role="img" aria-label="${tr(pl(wk.n) ? '{n} semaines d\'affilée' : '{n} semaine d\'affilée', { n: wk.n })}">${ic('flame')}${wk.n}</span>` : ''}</div>
    <span class="cl-race" aria-hidden="true"><span>${part}</span><u>${ic(wk.now ? 'check' : 'flag')}</u></span>${faces}${foot}</div>`;
}
/** Tous les membres en une rangée : la semaine de chacun en anneau. Un ami s'ouvre, les autres mènent à la liste. */
function clubFaces(g, ms, rows, c) {
  const fr = new Set((c.friends || []).filter((f) => f.status === 'friend').map((f) => f.id)), L = [...rows, ...ms.filter((m) => !m.w)].sort((a, b) => +!!b.me - +!!a.me);
  return `<div class="am-fs">${L.map((m) => { const full = !!m.w && m.done >= m.goal, small = m.quiet ? calmTxt(m.done) : full ? tr('bouclée') : m.w ? `${m.done} / ${m.goal}` : '–';
    return `<button class="am-fr${full ? ' full' : ''}${m.quiet ? ' calm' : ''}" ${fr.has(m.id) ? `data-action="fr-open" data-id="${esc(m.id)}"` : `data-action="club-members" data-id="${g.id}"`} aria-label="${tr('{x} : {y}', { x: esc(m.name), y: m.w && !m.quiet ? tr(pl(m.done) ? '{a} séances sur {b} cette semaine' : '{a} séance sur {b} cette semaine', { a: m.done, b: m.goal }) : small })}"><span class="am-fr-av">${ringSvg(m.w ? m.ratio : 0)}${memberAv(m)}</span><b>${esc(m.name)}</b><small>${small}</small></button>`; }).join('')}</div>`;
}
const clubNew = (n: number) => (n >= CLUBS_PER_USER ? '' : `<div class="cl-two"><button class="tinted with-ic" data-action="club-new">${ic('plus')}${tr('Créer un club')}</button><button class="tinted" data-action="club-join">${tr('J\'ai un code')}</button></div>`);
export function clubsListHTML(c = cloudCache()) {
  if (!c) return waitCard(tr('Chargement…'));
  const list = myClubs(c);
  const intro = `${cover(AV_COLORS[0], 'kettle', tr('Crée ton club'), tr('La salle, les collègues, la famille'), `<button class="cv-go" data-action="club-new">${ic('plus')}${tr('Créer un club')}</button>`)}
      <p class="cl-why">${tr('Un objectif commun chaque semaine, et chaque séance compte.')}</p>
      <button class="tinted block" data-action="club-join">${tr('J\'ai un code d\'invitation')}</button>`;
  const invs = clubInvites(c).map((n) => invCard(n, c)).join('');
  const more = clubNew(list.length);
  // un seul club : le voilà en entier, sans liste à traverser
  return invs + (list.length > 1 ? `<div class="ch-h2"><h2>${tr('Tes clubs')}</h2></div>${list.map(clubRow).join('')}${more}` : list.length ? clubPageHTML(list[0].g.id, c) : invs ? more : intro);
}
export function clubPageHTML(id, c = cloudCache()) {
  const g = (c?.guilds || []).find((x) => x.id === id);
  if (!g) { UI.club = null; return clubsListHTML(c); }
  const me = cloudUser()?.id, ms = clubMembers(g, c), wk = clubWeek(ms), col = colorVars(clubColor(g));
  const hush = (m) => !!m.me && m.w.wk[0] < m.w.pw && calm();   // v0.10.280 : comme dans Défis, ma ligne ne se compare pas quand je suis en pause (chez moi seulement)
  const rows = ms.filter((m) => m.w).map((m) => ({ ...m, done: m.w.wk[0], goal: m.w.pw, quiet: hush(m), ratio: hush(m) ? 0 : Math.min(1, m.w.wk[0] / m.w.pw) }))
    .sort((x, y) => +x.quiet - +y.quiet || y.ratio - x.ratio || (x.me ? -1 : y.me ? 1 : x.name.localeCompare(y.name, 'fr')));
  const owner = ms.find((m) => m.owner);
  const feed = clubFeed(g, c), weekStartIso = weekStart(dk());
  const byId = new Map<any, any>(ms.map((m) => [m.id, m]));
  const ev = (e) => {
    const d = e.data || {}, mine = e.user_id === me, who = mine ? tr('Toi') : nameOf(e.user_id, c);
    const cheers = (c.cheers || []).filter((x) => x.event_id === e.id), my = cheers.find((x) => x.from_user === me)?.kind;
    const v = feedNums(d);   // v0.9.69 : jamais de texte brut venu d'un autre compte
    const bits = esc([agoTxt(e.created_at), `${v.min} min`, e.kind === 'cardio' ? (v.km ? distT(v.km) : '') : v.sets && !v.rec ? tr(pl(v.sets) ? '{n} séries' : '{n} série', { n: v.sets }) : '', v.rec ? tr(pl(v.rec) ? '{n} records' : '{n} record', { n: v.rec }) : ''].filter(Boolean).join(' · '));
    const thisWeek = dk(new Date(e.created_at)) >= weekStartIso;
    const side = mine ? (cheers.length ? `<span class="am-chip">${ic('heart')}<small>${cheers.length}</small></span>` : thisWeek ? `<span class="cl-plus">${tr('+1 pour le club')}</span>` : '')
      : `<button class="am-chip ${my ? 'on' : ''}" data-action="fr-cheer" data-id="${e.id}" data-k="${my || 'bravo'}" aria-pressed="${!!my}" aria-label="${bravoLabel(e, my, me, c)}">${ic('thumb')}${cheers.length ? `<small>${cheers.length}</small>` : ''}</button>`;
    return `<div class="cl-ev">${byId.has(e.user_id) ? memberAv(byId.get(e.user_id)) : avatar(e.user_id, who, mine)}<button class="grow cl-see" data-action="post-open" data-id="${e.id}"><b>${esc(who)} · ${esc(tr(d.n || (e.kind === 'cardio' ? 'Cardio' : 'Séance')))}</b><small>${bits}</small></button>${side}</div>`;
  };
  const wait = clubWaiting(g, c), ping = (cls) => `<button class="${cls}" data-action="club-ping" data-id="${g.id}">${tr(wait.length > 1 ? 'Leur écrire' : 'Lui écrire')}</button>`;
  const alone = ms.length < 2, all = feed.length > 4 && !UI.clFeed, stats = ms.reduce((t, m) => t + m.n4, 0);
  const note = wk.danger && !wk.now && !calm() ? `<p class="cl-tip">${tr(pl(wk.need) ? 'Plus que <b>{n} séances</b> {when} pour garder la série du club.' : 'Plus que <b>{n} séance</b> {when} pour garder la série du club.', { n: wk.need, when: wk.left > 1 ? tr('en {n} jours', { n: wk.left }) : tr('d\'ici ce soir') })}</p>` : '';
  const foot = `${note}${!wk.now && mayTrain() && dayPlan() ? `<button class="primary block big with-ic" data-action="go-home">${ic('play')}${tr('Faire ma séance')}</button>` : ''}`;
  const inv = ms.length < CLUB_MAX ? `<button class="cv-go" data-action="club-invite" data-id="${g.id}">${ic('plus')}${tr('Inviter')}</button>` : '', seen = [...ms].sort((a, b) => +!!b.me - +!!a.me), n = seen.length > 5 ? 4 : 5;
  const stack = `<button class="cv-st" data-action="club-members" data-id="${g.id}" aria-label="${tr('Membres')}">${seen.slice(0, n).map(memberAv).join('')}${seen.length > n ? `<em>+${seen.length - n}</em>` : ''}</button>`;
  const ch = clubChallenge(g, c), chHTML = `<div class="ch-h2"><h2>${tr('Défi du club')}</h2></div>${clubChallengeHTML(g, c, col)}`;
  // v0.10.379 : la couverture, la semaine, le défi s'il y en a un, les séances ; le classement, le code et les réglages sont pliés en bas
  return `${cover(clubColor(g), clubObj(g), esc(g.name), `${tr('Club privé')} · ${membersTxt(ms.length)}`, stack + inv, UI.club === g.id)}
    ${alone ? `<p class="cl-why">${tr('Le club démarre dès que quelqu\'un te rejoint.')}</p>` : weekBox({ g, ms, wk }, clubFaces(g, ms, rows, c), foot)}
    ${wait.length ? `<div class="ch-line soc-line mv-line"><span class="grow mv-go">${waitTxt(wait)}</span>${ping('tinted mini')}</div>` : ''}
    ${alone ? '' : clubMeetHTML(g, c)}
    ${ch ? chHTML : ''}
    ${alone ? '' : `<div class="ch-h2"><h2>${tr('Dans le club')}</h2></div>
    <div class="card cl-feed">${feed.length ? (all ? feed.slice(0, 4) : feed).map(ev).join('') : `<p class="small muted center" style="margin:12px 0">${tr('Rien pour l\'instant. La prochaine séance de chacun apparaîtra ici.')}</p>`}</div>${all ? `<button class="plain block mini" data-action="more" data-k="clFeed">${tr('Voir plus')}</button>` : ''}`}
    ${alone || ch ? '' : chHTML}
    <details class="lr-more ch-more"${UI.clMore === g.id ? ' open' : ''}><summary data-action="club-more" data-id="${g.id}">${tr(alone ? 'Code et réglages' : 'Classement, code et réglages')}${ic('chevR', 'chev')}</summary>
    ${rows.length > 1 ? `<div class="card am-lb">
      <div class="am-lb-h"><span><b>${tr('Régularité de la semaine')}</b><small>${tr('séances faites sur prévues · jamais les charges')}</small></span>${ic('trophy')}</div>
      ${rows.map((r) => boardRow({ ...r, pos: 1 + rows.filter((x) => x.ratio > r.ratio).length }, rows.length, memberAv(r))).join('')}
      <p class="small muted cl-sum">${ic('dumbbell')}<span><b>${stats}</b> ${tr('séances à vous tous ces 4 dernières semaines')}</span></p>
    </div>` : ''}
    <div class="card social-card">
      ${strangers(ms, c).slice(0, 5).map((m) => `<div class="fr-row">${memberAv(m)}<span class="grow"><b>${esc(m.name)}</b></span><button class="tinted mini" data-action="fr-add-id" data-id="${esc(m.id)}">${tr('Ajouter')}</button></div>`).join('')}
      <div class="soc-share three"><button class="with-ic" data-action="club-invite" data-id="${g.id}">${ic('share')}${tr('Inviter')}</button><button class="with-ic" data-action="club-code" data-id="${g.id}">${ic('copy')}${tr('Code du club')}</button><button class="with-ic" data-action="club-settings" data-id="${g.id}">${ic('settings')}${tr('Réglages')}</button></div>
      <p class="small muted soc-note" style="margin-top:10px">${owner ? `${tr('Club créé par {x}.', { x: esc(owner.me ? tr('toi') : owner.name) })} ` : ''}${tr('Jusqu\'à {n} membres. Chacun voit les séances et la régularité des autres, jamais leurs charges, leur poids ni leur cycle. Tu peux quitter le club à tout moment.', { n: CLUB_MAX })}</p>
    </div></details>${(c.guilds || []).length === 1 ? clubNew(1) : ''}`;
}
 function clubChallengeHTML(g, c, col) {
  const k = clubChallenge(g, c);
  if (!k) { const at = clubChallengeLock(g, c), txt = (b, sub) => `${obj3('disques')}<span class="grow"><b>${b}</b><small>${sub}</small></span>`;
    return at ? `<div class="card sk-promo">${txt(tr('Pas de défi en cours'), tr('Nouveau défi possible à partir de {h}', { h: clockT(at) }))}</div>` : `<button class="card sk-promo" data-action="club-ch-new" data-id="${g.id}">${txt(tr('Lancer un défi du club'), tr('Un objectif commun sur le mois'))}${ic('chevR', 'chev')}</button>`; }
  const { x, local } = k, n = 10, full = k.v > 0 ? Math.max(1, Math.round(k.pct * n)) : 0;   // une case dès la 1re séance
  const right = k.won ? tr('réussi, bravo à vous tous') : !local ? tr('tu ne participes pas') : k.soon ? tr('commence le {d}', { d: fmtDate(x.s, { day: 'numeric', month: 'long' }) }) : tr('tu en as fait {v}', { v: chVal(x, k.mine) });
  return `<div class="card cl-ch" style="${col}">
      <button class="cl-top plain-row" ${local ? `data-action="ch-open" data-id="${esc(x.id)}"` : 'disabled'}><span class="cl-ico" aria-hidden="true">${ic(k.won ? 'check' : 'flag')}</span><span class="grow"><b>${esc(chName(x))}</b><small>${tr('lancé par {x}', { x: esc(x.owner === cloudUser()?.id ? tr('toi') : nameOf(x.owner, c)) })} · ${k.left === 0 ? tr('dernier jour') : tr('jusqu\'au {d}', { d: fmtDate(x.e, { day: 'numeric', month: 'short' }) })}</small></span>${local ? ic('chevR', 'chev') : ''}</button>
      <div class="cl-gauge" role="img" aria-label="${tr('{a} sur {b}', { a: chVal(x, k.v), b: chGoal(x) })}">${[...Array(n)].map((_, i) => `<i class="${i < full ? 'f' : ''}"></i>`).join('')}</div>
      <div class="cl-line"><span><b>${chVal(x, k.v)}/${chGoal(x)}</b></span><span>${right}</span></div>
      ${local ? '' : `<button class="primary block" data-action="fr-join" data-id="${esc(x.id)}">${tr('Participer')}</button>`}
    </div>`;
}
export const clubsTabHTML = (c = cloudCache()) => (UI.club ? clubPageHTML(UI.club, c) : clubsListHTML(c));

/* ---------- Feuilles ---------- */
const clubOf = (id) => (cloudCache()?.guilds || []).find((g) => g.id === id);
const swatches = (on) => `<div class="cl-sw" role="radiogroup" aria-label="${tr('Couleur')}">${AV_COLORS.map((c, i) => `<button class="${i === on ? 'on' : ''}" style="${colorVars(c)}" data-action="club-swatch" data-k="${i}" role="radio" aria-checked="${i === on}" aria-label="${tr('Couleur {n}', { n: i + 1 })}"></button>`).join('')}</div>`;
function openCreate() {
  UI.clubColor = UI.clubColor ?? Math.floor(Math.random() * AV_COLORS.length);
  $('#sheet-title').textContent = tr('Créer un club');
  $('#sheet-body').innerHTML = `<div class="cl-lbl" id="club-name-lbl">${tr('Nom')}</div>
    <input id="club-name" aria-labelledby="club-name-lbl" class="cl-field" maxlength="30" placeholder="${tr('La team du soir')}" autocomplete="off">
    <div class="cl-lbl">${tr('Couleur')}</div>${swatches(UI.clubColor)}
    <div class="cl-lbl">${tr('Objectif de la semaine')}</div>
    <div class="cl-auto"><b>${tr('Calculé tout seul')}</b><small>${tr('Chaque semaine, Stedy additionne les séances prévues par chaque membre et fixe un objectif atteignable (environ 8 sur 10). Personne n\'a à le régler : il suit le club quand quelqu\'un arrive ou part.')}</small></div>
    <button class="primary block big" data-action="club-create-go">${tr('Créer et inviter')}</button>
    <button class="plain block" data-action="sheet-close" style="margin-top:6px">${tr('Annuler')}</button>`;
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
  if (!isFriendCode(code)) { toast(tr('Lien non reconnu')); return false; }
  if (!cloudOn()) { toast(tr('Le mode en ligne n\'est pas encore ouvert')); return false; }
  if (!cloudUser()) { const o = cloudState(); o.clubInvite = code; if (isFriendCode(by)) o.clubInviter = by; else delete o.clubInviter; cloudPut(o); openSignIn(); return true; }
  return confirmClubJoin(code);
}
/** v0.9.69 · un lien de club ne fait plus entrer sans le dire : on montre le club et ce que ses membres verront, puis on confirme. */
export async function confirmClubJoin(code) {
  let p = null;
  try { p = await cloudInvitePreview('c', code); } catch (e) { /* hors ligne : on confirme quand même, sans le nom */ }
  if (!p && navigator.onLine !== false) { toast(tr('Ce lien de club ne marche plus')); return false; }
  if (UI.tab === 'friends') UI.amisTab = 'clubs';
  $('#sheet-title').textContent = p ? tr('Rejoindre « {x} » ?', { x: p.name }) : tr('Rejoindre ce club ?');
  $('#sheet-body').innerHTML = `${p ? `<p class="small muted center" style="margin:0 0 10px">${membersTxt(+p.members || 0)}</p>` : ''}
    <p class="small soc-note" style="margin:0 2px 12px">${tr('Les membres verront tes séances (nom, durée, séries) et ta régularité. Jamais tes charges, ton poids, tes repas ni ton cycle. Tu peux quitter le club à tout moment.')}</p>
    <button class="primary block" data-action="club-join-ok" data-code="${esc(code)}">${tr('Rejoindre')}</button>
    <button class="plain block" data-action="sheet-close" style="margin-top:6px">${tr('Non merci')}</button>`;
  showSheet();
  return true;
}
/** Feuille « Inviter dans le club » : mes amis d'un geste, ou un lien pour les autres. */
export function openClubInvite(g) {
  const c = cloudCache(), list = clubInviteList(g, c);
  const row = (f) => `<div class="fr-row">${avatar(f.id, f.name)}<span class="grow"><b>${esc(f.name)}</b>${f.st === 'member' ? `<small>${tr('déjà dans le club')}</small>` : f.st === 'free' && f.ago < 31 ? `<small>${tr('Invitation envoyée il y a {n} jours', { n: f.ago })}</small>` : ''}</span>
      ${f.st === 'free' ? `<button class="primary mini" data-action="club-inv-send" data-id="${g.id}" data-u="${f.id}">${tr('Inviter')}</button>`
        : f.st === 'sent' ? `<span class="cl-sent">${ic('check')}${tr('Envoyé')}</span>` : ''}</div>`;
  $('#sheet-title').textContent = tr('Inviter dans le club');
  $('#sheet-body').innerHTML = `${list.length ? `<div class="section-label" style="margin-top:0">${tr('Tes amis')}</div><div class="card social-card cl-inv-list" style="margin:0">${list.map(row).join('')}</div>
      <p class="small muted soc-note" style="margin:8px 2px 0">${tr('Ils reçoivent l\'invitation dans Stedy et rejoignent d\'un geste.')}</p>`
      : `<p class="small muted center" style="margin:4px 0 12px">${tr('Pas encore d\'amis dans Stedy : envoie-leur un lien.')}</p>`}
    <div class="section-label">${tr('Quelqu\'un d\'autre')}</div>
    <button class="tinted block with-ic" data-action="club-link" data-id="${g.id}">${ic('share')}${tr('Envoyer un lien d\'invitation')}</button>${pairRow(true)}`;
  showSheet();
}
function openMembers(g) {
  const c = cloudCache(), ms = clubMembers(g, c), boss = g.owner === cloudUser()?.id;
  $('#sheet-title').textContent = tr('Membres');
  $('#sheet-body').innerHTML = `<div class="card social-card" style="margin:0">${ms.map((m) => `<div class="fr-row">${memberAv(m)}<span class="grow"><b>${esc(m.name)}</b><small>${tr(m.owner ? 'créateur du club' : 'membre')}</small></span>
      ${!m.me && boss ? `<button class="plain mini" data-action="club-kick" data-id="${g.id}" data-u="${m.id}">${tr('Retirer')}</button>` : ''}
      ${!m.me ? `<button class="plain mini" data-action="club-report" data-id="${g.id}" data-u="${m.id}" aria-label="${tr('Signaler {x}', { x: esc(m.name) })}">${ic('flag')}</button>` : ''}</div>`).join('')}</div>`;
  showSheet();
}

export const ACTIONS_CLUBS = {
  'club-join-ok': async (el) => {
    const code = el.dataset.code; busy(el, true);
    try { const g = await cloudJoinGuild(code); closeSheet(); toast(tr('Bienvenue dans « {x} »', { x: g.name })); buzz([30, 40, 60]); await openClubAfterJoin(g); }
    catch (e) { busy(el, false); toast(cloudMsg(e)); }
  },
  'club-ch-new': (el) => {
    const g = clubOf(el.dataset.id); if (!g) return;
    const ms = clubMembers(g), k = clubChallengeGoals(clubWeek(ms), ms.length);
    openChoices(tr('Défi du club'), [
      { action: 'club-ch-pick', data: { id: g.id, t: 's', g: k.s1, s: k.s, e: k.e }, html: `<b>${tr('{x} à vous tous', { x: chTitleTr('s', k.s1, k.s, k.e) })}</b><span class="small muted">${tr('Chaque séance de chacun compte (une par jour et par personne)')}</span>` },
      { action: 'club-ch-pick', data: { id: g.id, t: 'c', g: k.c1, s: k.s, e: k.e }, html: `<b>${tr('{x} à vous tous', { x: chTitleTr('c', k.c1, k.s, k.e) })}</b><span class="small muted">${tr('Séances cardio et sports notés, additionnés')}</span>` },
    ]);
  },
  'club-ch-pick': (el) => { const d = el.dataset; pickChallenge(d.t, +d.g, d.s, d.e, '', true, d.id); },
  'club-open': (el) => { UI.club = el.dataset.id; render(true); },
  'club-more': (el) => { UI.clMore = el.dataset.id; },   // le bloc s'ouvre tout seul ; on retient seulement qu'il l'est, pour qu'une synchro ne le referme pas
  'club-back': () => { UI.club = null; render(true); },
  'club-new': () => openCreate(),
  'club-swatch': (el) => { UI.clubColor = +el.dataset.k; el.parentElement.querySelectorAll('button').forEach((b) => { const on = b === el; b.classList.toggle('on', on); b.setAttribute('aria-checked', String(on)); }); },
  'club-create-go': async (el) => {
    const name = ($('#club-name')?.value || '').trim();
    if ([...name].length < 3) { toast(tr('Un nom de 3 caractères au moins')); return; }
    busy(el);
    try {
      const g = await cloudCreateGuild(name);
      if (UI.clubColor) await cloudGuildColor(g.id, UI.clubColor).catch(() => {});
      UI.clubColor = null; closeSheet(); toast(tr('Club créé')); buzz([30, 40, 60]);
      await openClubAfterJoin(g);
      ACTIONS_CLUBS['club-invite']({ dataset: { id: g.id } });
    } catch (e) { toast(cloudMsg(e)); busy(el, false); }
  },
  /** v0.10.265 · un club en un geste : le nom est prêt, les amis actifs sont cochés. */
  'club-quick': () => {
    const L = clubFriends();
    $('#sheet-title').textContent = tr('Un club avec tes amis');
    $('#sheet-body').innerHTML = `<label class="field" style="margin-top:4px"><span>${tr('Nom du club')}</span><input id="cq-name" maxlength="30" autocomplete="off" value="${esc(tr(/^(?:[aeiouàâäéèêëîïôöùûüœæh]|y(?![aeiouéè]))/i.test(myShown()) ? 'L\'équipe d\'{x}' : 'L\'équipe de {x}', { x: myShown() }).slice(0, 30))}"></label>
      <div class="cq-list">${L.slice(0, 12).map((f) => `<label class="switch-row"><span class="row nowrap" style="gap:10px;align-items:center">${avatar(f.id, f.name)}<b>${esc(f.name)}</b></span><input type="checkbox" class="switch" data-cq="${esc(f.id)}" checked></label>`).join('')}</div>
      <p class="small muted" style="margin:8px 0 14px">${tr('Chaque membre voit les séances des autres. Jamais les charges, le poids ni le cycle.')}</p>
      <button class="primary block big" data-action="club-quick-go">${tr('Créer et inviter')}</button>`;
    showSheet();
  },
  'club-quick-go': async (el) => {
    const name = ($('#cq-name')?.value || '').trim(), ids = [...document.querySelectorAll<HTMLInputElement>('#sheet-body [data-cq]')].filter((x) => x.checked).map((x) => x.dataset.cq);
    if ([...name].length < 3) { toast(tr('Un nom de 3 caractères au moins')); return; }
    busy(el);
    try {
      const g = await cloudCreateGuild(name); let n = 0;
      for (const u of ids) { try { await cloudRpc('club_invite', { p_guild: g.id, p_other: u }); n++; } catch (e) { /* déjà invité cette semaine : les autres partent quand même */ } }
      closeSheet(); buzz([30, 40, 60]); toast(n ? tr(pl(n) ? 'Club créé, {n} invitations envoyées' : 'Club créé, {n} invitation envoyée', { n }) : tr('Club créé'));
      await openClubAfterJoin(g);
    } catch (e) { toast(cloudMsg(e)); busy(el, false); }
  },
  'club-join': () => {
    $('#sheet-title').textContent = tr('Rejoindre un club');
    $('#sheet-body').innerHTML = `<p class="small muted center" style="margin:4px 0 12px">${tr('Entre le code du club (8 caractères) ou colle le lien d\'invitation.')}</p>
      <div class="row nowrap" style="gap:8px"><input id="club-code" enterkeyhint="go" aria-label="${tr('Code du club')}" class="grow mono" maxlength="200" autocapitalize="characters" autocomplete="off" spellcheck="false" placeholder="ABCD2345"><button class="primary" data-action="club-join-go">${tr('Rejoindre')}</button></div>`;
    showSheet(); setTimeout(() => $('#club-code')?.focus(), 250);
  },
  'club-join-go': async (el) => {
    const v = $('#club-code')?.value || '', m = /#c=([A-Za-z0-9]{8})/.exec(v), code = (m ? m[1] : v).trim().toUpperCase();
    if (!isFriendCode(code)) { toast(tr('Code non reconnu : 8 lettres et chiffres')); return; }
    busy(el);
    try { const g = await cloudJoinGuild(code); closeSheet(); toast(tr('Bienvenue dans « {x} »', { x: g.name })); buzz([30, 40, 60]); await openClubAfterJoin(g); }
    catch (e) { toast(cloudMsg(e)); busy(el, false); }
  },
  'club-ping': (el) => { const g = clubOf(el.dataset.id), n = g ? clubWaiting(g).length : 0; if (n) shareText(tr(n > 1 ? 'Une invitation pour « {c} » vous attend dans Stedy, onglet Amis.' : 'Une invitation pour « {c} » t\'attend dans Stedy, onglet Amis.', { c: g.name }), appUrl()); },
  'club-invite': (el) => { const g = clubOf(el.dataset.id); if (g) openClubInvite(g); },
  'club-inv-send': async (el) => {
    const g = clubOf(el.dataset.id), u = el.dataset.u; if (!g) return;
    busy(el);
    try {
      await cloudRpc('club_invite', { p_guild: g.id, p_other: u });
      const o = cloudState(); o.cache.nudges = [{ id: -Date.now(), from_user: cloudUser()?.id, to_user: u, kind: 'club', data: { g: g.id, n: g.name }, created_at: new Date().toISOString() }, ...(o.cache.nudges || [])]; cloudPut(o);
      buzz(10); toast(tr('Invitation envoyée à {x}', { x: nameOf(u) })); openClubInvite(g);
    } catch (e) { busy(el, false); toast(e.code === 'too_many' ? tr('Invitation déjà envoyée cette semaine') : cloudMsg(e)); }
  },
  'club-inv-yes': async (el) => {
    busy(el);
    try { const g = await cloudRpc('club_answer', { p_id: +el.dataset.id, p_yes: true }); closeSheet(); toast(tr('Bienvenue dans « {x} »', { x: g?.name || tr('le club') })); buzz([30, 40, 60]); await openClubAfterJoin(g); }
    catch (e) { busy(el, false); toast(cloudMsg(e)); if (e.code === 'gone') onlineSync(true).then(() => render()); }
  },
  'club-inv-no': async (el) => {
    const id = +el.dataset.id, o = cloudState(), n = (o.cache?.nudges || []).find((x) => x.id === id);
    if (o.cache) { o.cache.nudges = o.cache.nudges.filter((x) => !(x.kind === 'club' && x.to_user === n?.to_user && x.data?.g === n?.data?.g)); cloudPut(o); }
    render(); toast(tr('Invitation refusée'));
    try { await cloudRpc('club_answer', { p_id: id, p_yes: false }); } catch (e) { /* déjà retirée */ }
  },
  'club-inv-see': () => { UI.amisTab = 'clubs'; UI.club = null; goTo('friends'); },
  'club-link': (el) => {
    const g = clubOf(el.dataset.id); if (!g) return;
    openShareLink({ title: tr('Inviter dans le club'), url: clubLink(g.code), text: tr('{x} t\'invite dans le club « {c} » sur Stedy', { x: myShown(), c: g.name }),
      note: tr('La personne ouvre le lien, crée son compte si besoin, et rejoint le club. Tu peux aussi lui donner le code : {code}.', { code: `<b class="mono">${esc(g.code)}</b>` }) });
  },
  'club-code': (el) => {
    const g = clubOf(el.dataset.id); if (!g) return;
    const boss = g.owner === cloudUser()?.id;
    $('#sheet-title').textContent = tr('Code du club');
    $('#sheet-body').innerHTML = `<div class="rc-box big">${esc(g.code)}</div><p class="small muted center" style="margin:10px 0 14px">${tr('À taper dans Amis › Clubs › « J\'ai un code ».')}</p>
      <button class="primary block with-ic" data-action="club-link" data-id="${g.id}">${ic('share')}${tr('Envoyer un lien d\'invitation')}</button>
      ${boss ? `<button class="plain block" data-action="club-newcode" data-id="${g.id}" style="margin-top:6px">${tr('Changer le code (l\'ancien ne marchera plus)')}</button>` : ''}`;
    showSheet();
  },
  'club-newcode': async (el) => {
    const g = clubOf(el.dataset.id); if (!g || !confirm(tr('Changer le code ? L\'ancien code et les liens déjà envoyés ne marcheront plus.'))) return;
    busy(el);
    try { await cloudGuildCode(g.id); await onlineSync(true); toast(tr('Nouveau code prêt')); ACTIONS_CLUBS['club-code']({ dataset: { id: g.id } }); }
    catch (e) { toast(cloudMsg(e)); busy(el, false); }
  },
  'club-settings': (el) => {
    const g = clubOf(el.dataset.id); if (!g) return;
    const boss = g.owner === cloudUser()?.id, d = { id: g.id };
    openChoices(g.name, [
      ...(boss ? [{ action: 'club-rename', html: tr('Renommer le club'), data: d }, { action: 'club-colors', html: tr('Changer la couleur'), data: d }] : []),
      { action: 'club-members', html: tr(boss ? 'Gérer les membres' : 'Voir les membres'), data: d },
      { action: 'club-leave', html: `<span class="danger-text">${tr('Quitter le club')}</span>`, data: d },
    ]);
  },
  'club-rename': (el) => {
    const g = clubOf(el.dataset.id); if (!g) return;
    $('#sheet-title').textContent = tr('Renommer le club');
    $('#sheet-body').innerHTML = `<input id="club-name" aria-label="${tr('Nom')}" enterkeyhint="done" class="cl-field" maxlength="30" value="${esc(g.name)}" autocomplete="off">
      <button class="primary block" data-action="club-rename-go" data-id="${g.id}">${tr('Enregistrer')}</button>`;
    showSheet(); setTimeout(() => $('#club-name')?.focus(), 250);
  },
  'club-rename-go': async (el) => {
    const name = ($('#club-name')?.value || '').trim();
    if ([...name].length < 3) { toast(tr('Un nom de 3 caractères au moins')); return; }
    busy(el);
    try { await cloudRenameGuild(el.dataset.id, name); closeSheet(); await onlineSync(true); render(); toast(tr('Club renommé')); } catch (e) { toast(cloudMsg(e)); busy(el, false); }
  },
  'club-colors': (el) => {
    const g = clubOf(el.dataset.id); if (!g) return;
    UI.clubColor = +g.color || 0;
    $('#sheet-title').textContent = tr('Couleur du club');
    $('#sheet-body').innerHTML = `${swatches(UI.clubColor)}<button class="primary block" data-action="club-color-go" data-id="${g.id}">${tr('Enregistrer')}</button>`;
    showSheet();
  },
  'club-color-go': async (el) => {
    busy(el);
    try { await cloudGuildColor(el.dataset.id, UI.clubColor || 0); UI.clubColor = null; closeSheet(); await onlineSync(true); render(); } catch (e) { toast(cloudMsg(e)); busy(el, false); }
  },
  'club-members': (el) => { const g = clubOf(el.dataset.id); if (g) openMembers(g); },
  'club-kick': async (el) => {
    const g = clubOf(el.dataset.id), name = nameOf(el.dataset.u);
    if (!g || !confirm(tr('Retirer {x} du club ? Pour l\'empêcher de revenir, change aussi le code du club.', { x: name }))) return;
    busy(el);
    try { await cloudKick(g.id, el.dataset.u); await onlineSync(true); toast(tr('{x} ne fait plus partie du club', { x: name })); openMembers(clubOf(g.id) || g); render(); } catch (e) { toast(cloudMsg(e)); busy(el, false); }
  },
  'club-report': async (el) => {
    const name = nameOf(el.dataset.u);
    if (!confirm(tr('Signaler le pseudo de {x} à l\'équipe de Stedy ?', { x: name }))) return;
    try { await cloudReport(el.dataset.u, el.dataset.id, 'signalé depuis un club'); toast(tr('Merci, c\'est signalé')); } catch (e) { toast(cloudMsg(e)); }
  },
  'club-leave': async (el) => {
    const g = clubOf(el.dataset.id), ms = clubMembers(g);
    if (!g || !confirm(ms.length < 2 ? tr('Quitter « {x} » ? Il n\'y a que toi : le club sera supprimé.', { x: g.name }) : g.owner === cloudUser()?.id ? tr('Quitter « {x} » ? Le membre le plus ancien deviendra créateur.', { x: g.name }) : tr('Quitter « {x} » ?', { x: g.name }))) return;
    try {
      await cloudLeaveGuild(g.id);
      // v0.10.118 : je quitte aussi ses défis en cours (sinon mes séances y comptaient encore), et on ne m'y réinscrit pas
      const o = social(), mineCh = o.challenges.filter((c) => c.guild === g.id);
      for (const c of mineCh) { if (c.online) cloudQueue('leave_challenge', { p_id: c.id }, `ch:${c.id}`); o.chLeft = { ...(o.chLeft || {}), [c.id]: dk() }; }
      if (mineCh.length) { o.challenges = o.challenges.filter((c) => c.guild !== g.id); save(); }
      closeSheet(); UI.club = null; await onlineSync(true); render(true); toast(tr('Tu as quitté le club')); } catch (e) { toast(cloudMsg(e)); }
  },
};
