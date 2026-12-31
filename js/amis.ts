import { skillPromo } from './skills.ts';
import { clubMeetLines } from './clubmeet.ts';
import { meetLines, metOn } from './meet.ts';
import { lastWeekCard } from './after.ts';
import { firstFriendHTML, movesCard, movesWait } from './moves.ts';
import { boardRow, weekLeft, lateAfter, duoAll, duoSay, weekBlock, duoRow, duoBlock, calm, calmTxt, weekSay } from './duo.ts';
import { pl, tr } from './i18n.ts';
import { AFTER, VIEWS } from './consts.ts';
import { drawCard, loadImg, openCard, sessionContent } from './cardsLazy.ts';
import { clubRecapsHTML } from './clubrecap.ts';
import { chIdea, chTemplatesHTML } from './defis.ts';
import { CloudError, cloudCache, cloudFetch, cloudFlush, cloudGet, cloudMsg, cloudOn, cloudPut, cloudRpc, cloudState, cloudUser } from './cloud.ts';
import { clubsTabHTML } from './clubs.ts';
import { $, addDays, daysBetween, distT, dk, DU, esc, MI, S, UI, weekStart, summarySession, perWeekAt, shortGroup } from './core.ts';
import { commentsHTML, groupsOf, momentCard, reactBar, postArt, recOf, visChip, wholeEx } from './feedlife.ts';
import { agoTxt, duelHTML, duelProposals, duelPropsHTML, friendChallengeRows, friendsOnly, idleDays, nameOf, onlineCard, openFriendChallenges, recruitHTML, watched, waitCard } from './friends.ts';
import { friendLv, lvEmblem, lvLabel } from './level.ts';
import { goTo } from './main.ts';
import { avatarHTML } from './profile.ts';
import { compressPhoto } from './progress.ts';
import { PUB, PUB_PHOTOS, feedChips, feedSrc, followBtn, loadPub, pubCache, pubFeedHTML, pubForMe } from './public.ts';
import { actWeekDays } from './rank.ts';
import { render, switchPart } from './render.ts';

import { activeChallenges, chHero, joinTile, challengeState, challengeRow, cleanStr, feedNums, friendsTab, isDay, medalSvg, medalsHTML, myName, settleChallenges, social, liveDuels, duelGone } from './social.ts';
import { dataUrlBlob } from './sync.ts';
import { ic, showSheet, toast, closeSheet } from './ui.ts';

/* Stedy · amis.ts : l'onglet « Amis » (fil, séries à deux, classement de la semaine, photos de séance).
   Les données viennent du cache de cloudRefresh() (js/cloud.ts) ; les actions (encourager, motiver, inviter…)
   restent dans js/friends.ts. Règle de toujours : jamais une charge, un poids, un repas ni le cycle.
   Tout le social est décrit dans la doc interne du social (hors du dépôt).
   Module ES : il importe ce qu'il utilise des autres fichiers de js/ (point d'entrée : js/app.ts). */

export const FRIEND_WEEKS = 10;          // semaines d'historique envoyées dans le résumé (séries à deux)

/* ---------- Semaines : séances faites, de la semaine en cours (0) aux précédentes ---------- */
export function weekCounts(n = FRIEND_WEEKS, sessions = S.sessions, today = dk()) {
  const w0 = weekStart(today);
  // mes semaines : une activité comptée vaut une séance, comme dans l'app (v0.9.28)
  return [...Array(n)].map((_, i) => { const a = addDays(w0, -7 * i), b = addDays(a, 7);
    return new Set<any>(sessions.filter((s) => s.date >= a && s.date < b).map((s) => s.date)).size + (sessions === S.sessions ? actWeekDays(a, today).length : 0); });   // un jour = une séance, comme la série
}
/** Semaines d'un résumé reçu, recalées sur la semaine en cours (un résumé de la semaine dernière est décalé d'un cran).
    null si l'ami a une version de l'app qui n'envoie pas encore ces chiffres. */
export function weeksOf(sum, today = dk()) {
  const w0s = typeof sum?.w0 === 'number' ? String(sum.w0).replace(/^(\d{4})(\d\d)(\d\d)$/, '$1-$2-$3') : sum?.w0;   // date en texte (anciennes versions) ou en nombre (v0.10.263)
  if (!sum || !Array.isArray(sum.wk) || !isDay(w0s)) return null;
  const shift = Math.round(daysBetween(w0s, weekStart(today)) / 7);
  // v0.10.125 : un ami en avance d'un fuseau (déjà lundi chez lui, encore dimanche ici) : sa semaine 0 est « la prochaine »
  // pour nous ; on la saute au lieu de le faire disparaître du classement jusqu'à notre lundi
  if (shift < -1) return null;
  const vals = sum.wk.map((v) => Math.max(0, +v || 0));
  const wk = (shift < 0 ? vals.slice(1) : [...Array(shift).fill(0), ...vals]).slice(0, FRIEND_WEEKS);
  if (!wk.length) return null;
  return { wk, pw: Math.min(14, Math.max(1, +sum.pw || 3)) };
}
/** Semaines passées jugées sur l'objectif de l'époque, ramenées à celui d'aujourd'hui (le seul envoyé aux amis). */
export const fairWeeks = (today = dk()) => { const pw = S.settings.perWeek || 3, w0 = weekStart(today); return weekCounts(FRIEND_WEEKS, S.sessions, today).map((n, i) => { const g = perWeekAt(addDays(w0, -7 * i)); return !i || g === pw ? n : n >= g ? Math.max(n, pw) : Math.min(n, pw - 1); }); };
export const myWeeks = () => ({ wk: weekCounts(), pw: S.settings.perWeek || 3 });

/* Séries à deux : js/duo.ts */

/** Classement de la semaine : séances faites sur prévues (la régularité, jamais les charges). */
export function weekBoard(c = cloudCache(), today = dk()) {
  if (!c || !cloudUser()) return [];
  const me = myWeeks();
  const rows: any[] = [{ id: cloudUser().id, name: tr('Toi'), me: true, done: me.wk[0], goal: me.pw, quiet: me.wk[0] < me.pw && calm(today) }];   // v0.10.280 : en pause, malade, enceinte, naissance récente : ma ligne ne se compare pas (chez moi seulement, rien de plus n'est envoyé) ; semaine déjà bouclée, elle garde sa coche
  for (const f of friendsOnly(c)) { const w = weeksOf(f.sum, today); if (w) rows.push({ id: f.id, name: f.name, done: w.wk[0], goal: w.pw }); }
  // v0.10.263 : au-delà du programme, rien ne compte (6 séances sur 3 passaient devant 3 sur 3) ; à égalité, la même place
  const L = rows.map((r) => ({ ...r, ratio: r.quiet ? 0 : Math.min(1, r.done / r.goal) }));
  return L.map((r) => ({ ...r, pos: 1 + L.filter((x) => x.ratio > r.ratio).length })).sort((x, y) => +!!x.quiet - +!!y.quiet || y.ratio - x.ratio || (x.me ? -1 : y.me ? 1 : x.name.localeCompare(y.name, 'fr')));
}

/* ---------- Petits morceaux ---------- */
export const AV_COLORS = [['#4fc3a1', '#1f8f75'], ['#6aa8ff', '#3561d6'], ['#ffb44d', '#e07a10'], ['#c58bff', '#8a4fe0'], ['#ff7aa8', '#d63f78'], ['#5fd0e6', '#2a92b8']];
/** Rond d'une personne : sa photo de profil, Lumi, ou son initiale (js/profile.ts). cls : 'xl' pour les fiches. */
export function avatar(id, name, me = false, cls = '') {
  const n = [...String(id || name || '')].reduce((t, ch) => t + ch.charCodeAt(0), 0), c = AV_COLORS[n % AV_COLORS.length];
  const letter = esc(String((me ? myName() || name : name) || '?').charAt(0).toUpperCase() || '?');   // v0.10.127 : un nom abîmé ne casse plus l'écran
  return avatarHTML(id, letter, c, me, cls);
}

/* ---------- Classement de la semaine ---------- */
export function boardCard(c, card = true) {
  const rows = weekBoard(c);
  if (rows.length < 2) return '';
  const left = 7 - daysBetween(weekStart(dk()), dk());
  return `<div class="${card ? 'card ' : ''}am-lb">
    <div class="am-lb-h"><span>${card ? `<b>${tr('Classement de la semaine')}</b>` : ''}<small>${tr('séances faites sur prévues')} · ${left > 1 ? tr('fin dans {n} jours', { n: left }) : tr('dernier jour')}</small></span>${ic('trophy')}</div>
    ${rows.map((r) => boardRow(r, rows.length)).join('')}
    ${weekSay(rows) ? `<p class="small muted wk-say">${weekSay(rows)}</p>` : ''}
  </div>`;
}

/* ---------- Fil ---------- */
/** v0.10.269 · [phrase] : « Avec Léa » si nous avions rendez-vous ce jour-là, « En même temps que Mehdi » si les deux séances se chevauchent pour de vrai.
    Avant, deux fins à moins de 2 h d'écart suffisaient : on lisait « Avec Mehdi » pour des gens qui ne s'étaient pas croisés. */
export function togetherWith(e, c, me = cloudUser()?.id): string {
  const S0 = ['session', 'cardio']; if (!S0.includes(e.kind)) return '';
  const end = (x) => (x.user_id === me && S.sessions.find((s) => s.id === x.data?.u)?.end) || Date.parse(x.created_at);   // la mienne : sa vraie fin (envoyée plus tard faute de réseau, elle portait l'heure de l'envoi)
  const span = (x) => { const b = end(x), m = Math.min(240, Math.max(0, +x.data?.min || 0)); return [b - m * 6e4, b, m * 6e4]; }, [a0, b0, d0] = span(e), day = dk(new Date(e.created_at));
  const L = (c.feed || []).filter((x) => x.user_id !== e.user_id && S0.includes(x.kind)), who = (x) => (x.user_id === me ? tr('toi') : esc(nameOf(x.user_id, c)));
  // le rendez-vous d'abord (quelqu'un d'autre à la même heure passait devant), et seulement si les deux séances finissent à moins de deux heures d'écart
  const rdv = L.find((x) => { const other = x.user_id === me ? e.user_id : e.user_id === me ? x.user_id : ''; return other && Math.abs(end(x) - b0) < 2 * 36e5 && dk(new Date(x.created_at)) === day && metOn(other, day, c, me); });
  if (rdv) return tr('Avec {x}', { x: who(rdv) });
  const near = L.find((x) => { const [a1, b1, d1] = span(x), both = Math.min(b0, b1) - Math.max(a0, a1); return d0 && d1 && both >= Math.min(d0, d1) / 2; });
  return near ? tr('En même temps que {x}', { x: who(near) }) : '';
}
export function postCard(e, c, me, opts: any = {}) {
  const d = e.data || {}, mine = e.user_id === me, who = nameOf(e.user_id, c);
  if (e.kind === 'challenge' && d.w) {   // v0.9.87 · défi réussi : une médaille, et on peut dire bravo
    return `<article class="card am-post am-won" id="post-${e.id}">
      <div class="am-post-h">${avatar(e.user_id, who, mine)}<span class="grow"><b>${mine ? tr('Toi') : esc(who)}</b><small>${agoTxt(e.created_at)} · ${tr('Défi réussi')}</small></span></div>
      <div class="am-won-b">${medalSvg('or', String(d.t || '').slice(0, 1), 56)}<span class="grow"><small>${mine ? tr('Tu as réussi') : tr('{x} a réussi', { x: esc(who) })}</small><b>${esc(cleanStr(d.n, 60) || tr('un défi'))}</b></span></div>
      ${reactBar(e, c, me)}
      ${commentsHTML(e, c, me)}
    </article>`;
  }
  if (e.kind === 'challenge') {
    return `<div class="card am-mini">${ic('flag')}<span class="grow"><b>${tr(mine ? 'Tu as lancé « {c} »' : '{x} a lancé « {c} »', { x: esc(who), c: esc(d.n || tr('un défi')) })}</b><small>${agoTxt(e.created_at)}</small></span>
      ${mine || !d.id ? '' : `<button class="tinted mini" data-action="fr-join" data-id="${esc(d.id)}">${tr('Rejoindre')}</button>`}</div>`;
  }
  if (e.kind === 'rank' || e.kind === 'badge') return momentCard(e, c, me);
  const cardio = e.kind === 'cardio', groups = groupsOf(d), rn = recOf(d), along = togetherWith(e, c);
  const v = feedNums(d);   // v0.9.69 : jamais de texte brut venu d'un autre compte
  // v0.10.343 : les chiffres sur une ligne ; le détail s'ouvre en touchant la carte
  const stats = cardio
    ? (v.km ? [distT(v.km), `${v.min} min`, `${minPerKm(v.min, v.km)} /${DU()}`] : [`${v.min} min`])
    : [`${v.min} min`, ...(v.sets ? [tr(pl(v.sets) ? '{n} séries' : '{n} série', { n: v.sets })] : []), ...(v.rec && !rn.length ? [tr(pl(v.rec) ? '{n} records' : '{n} record', { n: v.rec })] : [])];
  const art = d.ph ? { html: '', hex: '' } : postArt(e);   // v0.10.365 : sa photo, sinon le mannequin qui fait l'exercice
  const rec = rn.length ? `<span class="am-rec">${ic('trophy')}<span>${tr('Record')} · ${esc(tr(wholeEx(cleanStr(rn[0], 32).trim())))}${rn.length > 1 ? ` ${tr(pl(rn.length - 1) ? 'et {n} autres' : 'et {n} autre', { n: rn.length - 1 })}` : ''}</span></span>` : '';
  const sub = [opts.pub ? `@${esc(opts.pub.handle)}` : '', agoTxt(e.created_at), opts.club ? esc(cleanStr(opts.club, 30)) : ''].filter(Boolean).join(' · ');
  const who2 = `${avatar(e.user_id, who, mine)}<span class="grow"><b>${mine ? tr('Toi') : esc(who)}</b><small>${sub}</small></span>`;
  const ami = !mine && !opts.pub && (c.friends || []).some((f) => f.id === e.user_id && f.status === 'friend');
  return `<article class="card am-post" id="post-${e.id}">
    <div class="am-post-h">${ami ? `<button class="pub-who grow" data-action="fr-open" data-id="${esc(e.user_id)}">${who2}</button>` : opts.pub ? `<button class="pub-who grow" data-action="pub-profile" data-id="${esc(e.user_id)}">${who2}</button>` : who2}${opts.pub ? followBtn(e.user_id, opts.pub.following) : ''}
      ${mine && d.u ? visChip(e) : ''}<button class="am-menu" data-action="post-menu" data-id="${e.id}" aria-label="${mine ? tr('Plus d\'options, ta séance') : tr('Plus d\'options, séance de {x}', { x: esc(who) })}">${ic('dots')}</button></div>
    ${d.ph && opts.pub && !mine && !PUB_PHOTOS.has(feedPhotoPath(e.user_id, d.u)) ? (FEED_NOTHUMB.has(feedThumbPath(e.user_id, d.u))
      ? `<button class="am-photo thumb nothumb ready" data-action="pub-photo" data-full="${esc(feedPhotoPath(e.user_id, d.u))}">${ic('camera')}${tr('Voir la photo')}</button>`
      : `<button class="am-photo thumb" data-action="pub-photo" data-ph="${esc(feedThumbPath(e.user_id, d.u))}" data-full="${esc(feedPhotoPath(e.user_id, d.u))}" aria-label="${tr('Photo de la séance de {x}, toucher pour l\'agrandir', { x: esc(who) })}"></button>`)
      : d.ph ? `<div class="am-photo" data-ph="${esc(feedPhotoPath(e.user_id, d.u))}" role="img" aria-label="${tr('Photo de la séance de {x}', { x: esc(mine ? tr('toi') : who) })}"></div>` : ''}
    <button class="am-open${art.html ? ' vis' : ''}"${art.html ? ` style="--c:${art.hex}"` : ''} data-action="post-open" data-id="${e.id}">
      ${art.html ? `<span class="am-art" aria-hidden="true">${art.html}</span>` : ''}${rec}
      <span class="am-cap"><span class="am-t">${esc(tr(cleanStr(d.n, 40)) || (cardio ? 'Cardio' : tr('Séance')))}</span>
      <small class="am-st">${stats.map((x) => esc(String(x))).join(' · ')}</small>
      ${groups.length ? `<small class="am-mus">${esc([...new Set<any>(groups.map(shortGroup))].map((g) => tr(g)).join(' · '))}</small>` : ''}</span></button>
    ${along ? `<span class="am-together">${ic('users')}${along}</span>` : ''}
    ${reactBar(e, c, me)}
    ${UI.cmOpen === e.id || UI.justCheer === e.id ? commentsHTML(e, c, me) : ''}
  </article>`;
}
/** Les cartes, de la plus récente à la plus ancienne ; « Déjà vu » à l'endroit où l'on s'était arrêté. v0.10.343 : plus de titre par jour, chaque carte dit déjà quand. */
/** mid : « À toi de jouer », glissé après la deuxième séance (v0.10.365). */
export function feedByDay(list, c, me, opts = (e) => ({}), mid = '') {
  let cut = false; const seen = (UI.feedMark as any)?.seen || 0;
  return list.map((e, i) => {
    const old = !cut && seen > 0 && Date.parse(e.created_at) <= seen; if (old) cut = true;
    const head = `${old ? `<div class="am-seen">${ic('check')}${tr('Déjà vu')}</div>` : ''}`; return head + postCard(e, c, me, opts(e)) + (mid && i === Math.min(1, list.length - 1) ? mid : ''); }).join('');
}
export function minPerKm(min, km) {
  if (!km) return '–';
  // v0.10.61 : par mile si choisi
  // v0.10.148 : 5,99 min donnait « 5:00 » au lieu de « 6:00 »
  const t = Math.round((min || 0) * 60 / (DU() === 'mi' ? km / MI : km)), m = Math.floor(t / 60), s = t % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

/* ---------- Photos de séance : espace « feed », lisible par mes amis seulement (supabase/schema.sql) ---------- */
export const FEED_BUCKET = 'feed';
export const feedPhotoPath = (uid, u) => `${uid}/${String(u || '').slice(0, 24)}.jpg`;
/** Miniature (v0.9.52, ~600 px, ~50 Ko) : montrée dans le fil public à la place de la photo ; la photo entière au toucher. */
export const feedThumbPath = (uid, u) => `${uid}/${String(u || '').slice(0, 24)}_t.jpg`;
export const FEED_IMG = new Map<any, any>();
export const FEED_NOTHUMB = new Set<string>();   // miniatures absentes (photos d'avant v0.9.52) : pas redemandées   // chemin → adresse locale de l'image (objectURL), pour ne pas la retélécharger
/* Les photos du fil sont gardées sur le téléphone (cache « forme-feed ») : chaque photo n'est téléchargée qu'une fois,
   au lieu d'une fois par ouverture de l'app. C'est ce qui coûte le plus en bande passante côté serveur. */
export const FEED_CACHE = 'forme-feed', FEED_KEEP = 80;
export const feedCacheKey = (path) => `/feed-photo/${path}`;
export async function feedPhotoBlob(path) {
  const box = typeof caches !== 'undefined' ? await caches.open(FEED_CACHE).catch(() => null) : null;
  const hit = box && (await box.match(feedCacheKey(path)).catch(() => null));
  if (hit) return hit.blob();
  const blob = await cloudFetch(`/storage/v1/object/authenticated/${FEED_BUCKET}/${path}`, { blob: true });
  if (box) box.put(feedCacheKey(path), new Response(blob, { headers: { 'Content-Type': 'image/jpeg' } })).catch(() => {});
  return blob;
}
/** Garde seulement les photos des séances encore dans le fil (80 au plus). */
export async function feedCachePrune(keepPaths) {
  if (typeof caches === 'undefined') return;
  const box = await caches.open(FEED_CACHE).catch(() => null); if (!box) return;
  const keep = new Set<any>([...keepPaths].slice(0, FEED_KEEP).map(feedCacheKey));
  for (const req of await box.keys()) if (!keep.has(new URL(req.url).pathname)) box.delete(req);
}
export async function loadFeedPhotos(root = document) {
  for (const el of root.querySelectorAll<HTMLInputElement>('.am-photo[data-ph]:not(.ready)')) {
    const path = el.dataset.ph;
    try {
      if (!FEED_IMG.has(path)) FEED_IMG.set(path, URL.createObjectURL(await feedPhotoBlob(path)));
      el.style.backgroundImage = `url("${FEED_IMG.get(path)}")`; el.classList.add('ready');
    } catch (e) {
      // ancienne photo sans miniature : on garde un bouton « Voir la photo »
      if (el.classList.contains('thumb')) { FEED_NOTHUMB.add(path); el.classList.add('nothumb', 'ready'); el.innerHTML = `${ic('camera')}${tr('Voir la photo')}`; } else el.classList.add('gone');
    }
  }
  const c = cloudCache();
  // les photos publiques ouvertes restent aussi en cache tant que leur séance est affichée
  const pubRows = [...(PUB.follow?.rows || []), ...(PUB.discover?.rows || [])];
  // v0.10.157 : les photos du fil des clubs aussi (sinon retéléchargées à chaque lancement)
  if (c?.feed) feedCachePrune([...c.feed, ...(c.gfeed || []), ...pubRows].filter((e) => e.data?.ph).flatMap((e) => [feedPhotoPath(e.user_id, e.data.u), feedThumbPath(e.user_id, e.data.u)])).catch(() => {});
}
/** Photo prise sur l'écran de fin de séance : envoyée, puis la ligne du fil est marquée « avec photo ». */
export async function addSessionPhoto(file, u) {
  const data = await compressPhoto(file, 1080, 0.8);
  const me = cloudUser()?.id;
  if (!me || !u) throw new CloudError(401, 'not_signed_in');
  await cloudFlush();   // la ligne du fil doit être en ligne avant qu'on la marque
  await cloudFetch(`/storage/v1/object/${FEED_BUCKET}/${feedPhotoPath(me, u)}`, { method: 'POST', raw: dataUrlBlob(data), headers: { 'Content-Type': 'image/jpeg', 'x-upsert': 'true' } });
  // miniature pour le fil public : si elle échoue, la photo reste et un bouton « Voir la photo » la remplace
  try {
    const thumb = await compressPhoto(file, 600, 0.72);
    await cloudFetch(`/storage/v1/object/${FEED_BUCKET}/${feedThumbPath(me, u)}`, { method: 'POST', raw: dataUrlBlob(thumb), headers: { 'Content-Type': 'image/jpeg', 'x-upsert': 'true' } });
  } catch (e) { /* facultative */ }
  await cloudRpc('set_event_photo', { p_u: String(u).slice(0, 24), p_on: true });
  FEED_IMG.set(feedPhotoPath(me, u), data);
  return data;
}
/** Retirer la photo d'une séance (ou la séance du fil) : le fichier part aussi. */
export function dropSessionPhoto(u) {
  const me = cloudUser()?.id;
  if (!me || !u) return Promise.resolve();
  FEED_IMG.delete(feedPhotoPath(me, u));
  return cloudFetch(`/storage/v1/object/${FEED_BUCKET}`, { method: 'DELETE', body: { prefixes: [feedPhotoPath(me, u), feedThumbPath(me, u)] } }).catch(() => {});
}
/** Suppression du compte : toutes mes photos de séance. */
export async function feedPhotoWipe() {
  const me = cloudUser()?.id;
  if (!me) return;
  // v0.9.74 : une erreur de listage arrête la suppression du compte (on réessaie) au lieu de laisser des photos en ligne
  for (let i = 0; i < 50; i++) {
    const r = await cloudFetch(`/storage/v1/object/list/${FEED_BUCKET}`, { method: 'POST', body: { prefix: me + '/', limit: 1000, offset: 0 } });
    const paths = (r || []).map((f) => `${me}/${f.name}`);
    if (!paths.length) return;
    await cloudFetch(`/storage/v1/object/${FEED_BUCKET}`, { method: 'DELETE', body: { prefixes: paths } });
    if (paths.length < 1000) return;
  }
}
/** v0.9.76 · photos orphelines : la séance est purgée du fil après 90 jours (ou retirée ailleurs) mais sa photo restait
    en ligne. Une fois par jour, l'app retire les photos dont la séance n'existe plus. Une photo de moins de 2 jours
    est gardée : la séance peut encore être en route (envoi hors ligne). Rend le nombre de fichiers retirés. */
export async function feedPhotoTidy(now = Date.now()) {
  const me = cloudUser()?.id, o = cloudState();
  if (!me || (o.photoTidyAt && now - o.photoTidyAt < 20 * 3600e3)) return 0;
  const [files, rows] = await Promise.all([
    cloudFetch(`/storage/v1/object/list/${FEED_BUCKET}`, { method: 'POST', body: { prefix: me + '/', limit: 1000, offset: 0 } }),
    cloudGet('feed', `select=data&user_id=eq.${me}&limit=1000`),
  ]);
  if (!Array.isArray(files) || !Array.isArray(rows)) return 0;
  const live = new Set<string>(rows.map((r) => String(r.data?.u || '').slice(0, 24)).filter(Boolean));
  const old = files.filter((f) => {
    if (!/\.jpg$/.test(String(f.name || ''))) return false;   // seulement nos photos
    const u = String(f.name || '').replace(/(_t)?\.jpg$/, '');
    const at = Date.parse(f.created_at || f.updated_at || '') || now;
    return u && !live.has(u) && now - at > 2 * 86400e3;
  }).map((f) => `${me}/${f.name}`);
  if (old.length) await cloudFetch(`/storage/v1/object/${FEED_BUCKET}`, { method: 'DELETE', body: { prefixes: old } });
  const n = cloudState(); n.photoTidyAt = now; cloudPut(n);
  return old.length;
}
/** Bloc photo de l'écran de fin de séance (v0.9.85) : une photo choisie une fois, pour le partage (tes chiffres dessus)
    et, si tu veux, pour le fil de tes amis. Sans compte aussi : la photo reste sur le téléphone. */
export const sumPhotoChip = () => (!UI.summary || UI.summary.pic || S.settings.feedPhoto === false ? '' : `<label class="chip">${ic('camera')}${tr('Photo')}<input type="file" accept="image/*" id="sum-photo-file" hidden></label>`);
export function sumPhotoHTML() {
  const s = UI.summary;
  if (!s || S.settings.feedPhoto === false) return '';
  const feed = !!(cloudUser() && s.posted && !s.unposted);
  if (!s.pic) return feed && watched() && S.settings.photoToFeed !== false ? `<p class="small muted center sum-pic-who">${tr('Ta photo sera visible par tes amis dans le fil.')}</p>` : '';
  return `<div class="card sum-pic">
    <div class="sum-pic-img${s.picCard ? ' ready' : ''}" style="background-image:url('${s.picCard || s.pic}')"><button class="sum-pic-open" data-action="sum-photo-share" aria-label="${tr('Partager sur ma photo')}"></button></div>
    <button class="primary block with-ic" data-action="sum-photo-share">${ic('share')}${tr('Partager sur ma photo')}</button>
    ${feed ? `<label class="switch-row"><span><b>${tr('Dans le fil de tes amis')}</b><small>${s.photoBusy ? tr('Envoi de la photo…') : s.photo ? tr('Ajoutée à ta séance') : tr('Seulement pour le partage')}</small></span>
      <input type="checkbox" class="switch" id="sum-photo-feed" ${s.photoFeed ? 'checked' : ''} ${s.photoBusy ? 'disabled' : ''}></label>` : ''}
    <div class="sum-pic-acts"><label class="plain mini">${tr('Changer')}<input type="file" accept="image/*" id="sum-photo-file" hidden></label><button class="plain mini" data-action="sum-photo-del">${tr('Retirer')}</button></div>
  </div>`;
}
/** Photo de fin de séance dans le fil, ou retirée du fil (la photo reste pour le partage). */
export async function sumPhotoFeed(on) {
  const s = UI.summary; if (!s?.posted) return;
  s.photoFeed = on;
  if (on && s.picFile && !s.photo) {
    if (s.photoBusy) { render(); return; }   // l'envoi en cours finira par la dernière photo choisie
    s.photoBusy = true; render();
    let f;
    try { do { f = s.picFile; s.photo = await addSessionPhoto(f, s.posted); } while (s.photoFeed && s.picFile && s.picFile !== f); }
    catch (e) { s.photo ||= s.photoOld || null; s.photoFeed = !!(s.photoFeed && s.photo); if (s.pic) toast(e instanceof CloudError ? cloudMsg(e) : tr('Impossible d\'envoyer cette photo')); }
    s.photoBusy = false; s.photoOld = null;
    if (s.photo && (!s.photoFeed || s.unposted)) await unfeed(s); else render();   // retirée pendant l'envoi : elle restait chez les amis
    return;
  }
  if (!on && s.photo) await unfeed(s);
}
async function unfeed(s) {
  s.photo = null; render();
  try { await cloudRpc('set_event_photo', { p_u: String(s.posted).slice(0, 24), p_on: false }); } catch (e) { /* hors ligne : la ligne garde son drapeau, l'image manquera */ }
  return dropSessionPhoto(s.posted);
}
/** Aperçu tout de suite : tes chiffres déjà posés sur la photo (style choisi, format 4:5). */
async function sumPhotoPreview(s) {
  const last = summarySession(), pic = s.pic;
  try {
    const img = await loadImg(pic); if (!img || !last) return;
    const c = await drawCard('photo', await sessionContent(last), img, { style: S.settings.photoStyle || 'chiffres', ratio: 'post' });
    const blob = await new Promise<any>((r) => c.toBlob(r, 'image/jpeg', 0.85));
    if (UI.summary !== s || s.pic !== pic || !blob) return;
    s.picCard = URL.createObjectURL(blob); render();
  } catch (e) { /* l'aperçu simple reste */ }
}
export function sumPhotoPick(f) {
  const s = UI.summary; if (!s || !f) return;
  if (s.pic) URL.revokeObjectURL(s.pic);
  if (s.picCard) URL.revokeObjectURL(s.picCard);
  if (s.photo) { s.photoOld = s.photo; s.photo = null; }   // « Changer » : la nouvelle remplace l'ancienne chez les amis aussi (l'ancienne y restait, et l'écran disait « Ajoutée »)
  Object.assign(s, { pic: URL.createObjectURL(f), picFile: f, picCard: null });
  sumPhotoPreview(s);
  if (cloudUser() && s.posted && !s.unposted && S.settings.photoToFeed !== false) { sumPhotoFeed(true); return; }
  render();
}

/* ---------- L'onglet ---------- */
/** v0.9.83 · « Cette semaine », en haut du fil : chacun son anneau (séances faites sur prévues), vert une fois la semaine bouclée,
    orange quand quelqu'un décroche. Un geste ouvre sa fiche. Dessous, la série à deux qui compte le plus. */
/** L'anneau de la semaine, autour d'un visage : r = fait sur prévu. */
export const ringSvg = (r) => { const R = 25, C = 2 * Math.PI * R, off = Math.round(C * (1 - Math.min(1, r))); return `<svg class="am-ring" viewBox="0 0 56 56" aria-hidden="true"><circle cx="28" cy="28" r="${R}"/><circle class="fg" cx="28" cy="28" r="${R}" stroke-dasharray="${C.toFixed(1)}" stroke-dashoffset="${off}"/></svg>`; };
export function weekRings(c, me) {
  const fr = friendsOnly(c), sent = c.friends.filter((f) => f.status === 'sent'), mine = myWeeks();
  if (!fr.length) return firstFriendHTML(c);
  const when = (n) => (n == null ? tr('pas encore') : n === 0 ? tr('aujourd\'hui') : n === 1 ? tr('hier') : tr('{n} jours', { n }));
  const list = fr.map((f) => ({ f, idle: idleDays(f, c), w: weeksOf(f.sum) }))
    .sort((a, b) => (a.idle ?? 999) - (b.idle ?? 999) || a.f.name.localeCompare(b.f.name, 'fr'));
  const early = weekLeft() > 5;   // lundi et mardi : personne n'est en retard
  const item = (id, name, isMe, w, idle) => {
    const done = w ? w.wk[0] : 0, goal = w ? w.pw : 0, full = w && done >= goal, late = !isMe && !early && !full && (idle == null || idle >= lateAfter(goal));   // v0.10.263 : au rythme de la personne
    const rest = isMe && calm() && !full;
    const small = rest ? calmTxt(done) : full ? tr('bouclée') : late ? when(idle) : w ? `${done} / ${goal}` : when(idle);
    const cls = ['am-fr', !isMe && idle === 0 && 'today', full && 'full', late && 'idle', rest && 'calm'].filter(Boolean).join(' ');
    const aria = tr('{x} : {y}', { x: isMe ? tr('Toi') : esc(name), y: rest ? small : w ? tr(pl(done) ? '{a} séances sur {b} cette semaine' : '{a} séance sur {b} cette semaine', { a: done, b: goal }) : tr('dernière séance {x}', { x: when(idle) }) });
    return `<button class="${cls}" ${isMe ? 'data-action="am-board"' : `data-action="fr-open" data-id="${id}"`} aria-label="${aria}"><span class="am-fr-av">${ringSvg(w && !rest ? done / goal : 0)}${avatar(id, name, isMe)}</span><b>${isMe ? tr('Toi') : esc(name)}</b><small>${small}</small></button>`;
  };
  const add = `<button class="am-fr add" data-action="am-invite"><span class="am-fr-av"><span class="am-av">${ic('plus')}</span></span><b>${tr('Inviter')}</b><small>${sent.length ? tr('{n} en attente', { n: sent.length }) : '&nbsp;'}</small></button>`;   // à partir de trois amis, en dernier : il prenait la place d'un visage
  // la série à deux qui demande quelque chose aujourd'hui (les autres sont dans Défis)
  const top = duoAll(c).map((x) => ({ x, s: duoSay(x.d, x.f) })).find(({ x, s }) => s[2] && x.d.a > 0);   // seulement s'il me reste quelque chose à faire ; quand il ne manque qu'à l'autre, « Faire signe » le dit déjà dans « À toi de jouer »
  UI.duoTop = top?.x.f.id || '';   // « À toi de jouer » ne répète pas cette personne
  const line = top ? `<button class="am-wk-duo warn" data-action="fr-open" data-id="${top.x.f.id}">${ic('flame')}<span><b>${top.s[0]}</b><br>${top.s[1]}</span></button>` : '';
  const more = `${meetLines()}${clubMeetLines()}${line}`;   // v0.10.365 : les visages à même l'écran, sans carte ni titre ; « Toi » ouvre le classement
  return `<div class="am-wkc"><div class="am-fs">${item(me, 'Toi', true, mine, null)}
    ${fr.length < 3 ? add : ''}${list.map(({ f, idle, w }) => item(f.id, f.name, false, w, idle)).join('')}${fr.length < 3 ? '' : add}</div>
    ${more.trim() ? `<div class="card am-wk-more">${more}</div>` : ''}</div>`;
}
export function openInvite() {
  const c = cloudCache(), sent = (c?.friends || []).filter((f) => f.status === 'sent');
  const links = [...social().friends].sort((a, b) => (b.m28 || 0) - (a.m28 || 0));   // résumés reçus par lien (sans compte)
  $('#sheet-title').textContent = tr('Ajouter un ami');
  $('#sheet-body').innerHTML = `<p class="small muted center" style="margin:4px 0 14px">${tr('Envoie ton lien, ou échangez vos codes amis.')}</p>
    <div class="soc-share three"><button class="with-ic" data-action="fr-invite">${ic('share')}${tr('Inviter')}</button><button class="with-ic" data-action="fr-add">${ic('plus')}${tr('J\'ai un code')}</button><button class="with-ic" data-action="fr-mycode">${ic('user')}${tr('Mon code')}</button></div>
    ${sent.length ? `<p class="small muted center" style="margin:14px 0 0">${tr('En attente : {x}', { x: sent.map((f) => esc(f.name)).join(', ') })}</p>` : ''}
    <button class="plain block with-ic" data-action="link-paste" style="margin-top:10px">${ic('copy')}${tr('J\'ai reçu un lien')}</button>
    ${links.length ? `<div class="section-label">${tr('Résumés reçus par lien')}</div><div class="card social-card">${links.map((f) => `<button class="hist-row" data-action="friend-open" data-id="${f.pid}">${lvEmblem(f.lv, 44)}
      <span class="grow"><b>${esc(f.n)}</b><br><span class="small muted">${friendLv(f.lv) != null ? `${lvLabel(f.lv)} · ` : ''}${tr(pl(f.m28) ? '{n} séances en 28 j' : '{n} séance en 28 j', { n: f.m28 })}</span></span>${ic('chevR', 'chev')}</button>`).join('')}</div>` : ''}
    ${recruitHTML(c)}`;
  showSheet();
}
/** Où j'en étais dans ce filtre avant cette visite (10 min sans revenir : une autre visite). Ni la cloche ni un autre filtre ne comptent : ils ne montrent pas ces séances ; « Tout » compte pour Amis et Clubs. */
function markFeed(src, me) {
  const o = cloudState(), at = o.feedAt || {}, k = `${me}:${src}`, by = UI.feedMark?.by || {}, W = by[k], now = Date.now(), p = (x) => (x ? Date.parse(x) || 0 : 0);
  const seen = W && now - W.t < 6e5 ? W.seen : Math.max(p(at[src]), ['friends', 'clubs'].includes(src) ? p(at.all) : 0) || (!o.feedAt && ['all', 'friends'].includes(src) ? p(o.seenAt) : 0);
  UI.feedMark = { seen, t: now, by: { ...by, [k]: { seen, t: now } } };
  o.seenAt = new Date().toISOString(); o.feedAt = { ...at, [src]: o.seenAt }; cloudPut(o);   // seenAt : la ligne de l'accueil se tait
}
export function amisFeedHTML() {
  const c = cloudCache(), me = cloudUser().id;
  markFeed(feedSrc(c), me);
  if (!c) return waitCard(tr('Chargement de tes amis…'));
  const src = feedSrc(c), F = feedList(c, me, src), seen = UI.feedMark.seen, fresh = F.list.filter((e) => dk(new Date(e.created_at)) >= addDays(dk(), -1) || (seen > 0 && e.user_id !== me && Date.parse(e.created_at) > seen)).length, shown = F.list.slice(0, UI.feedAll ? 40 : Math.min(8, Math.max(3, fresh)));   // v0.10.269 : aujourd'hui, hier et ce que je n'ai pas encore vu, trois cartes au moins (le fil faisait quatre écrans)
  const empty = src === 'clubs' ? tr('Pas encore de séance dans tes clubs.') : tr('Rien pour l\'instant. La prochaine séance de chacun apparaîtra ici.');
  // v0.10.264 : les demandes d'amis sont en tête d'« À toi de jouer »
  // v0.10.365 : les séances d'abord. « À toi de jouer » reste en tête si quelqu'un attend une réponse, sinon il vient après deux séances. Les anneaux d'abord : ils disent si le bandeau de la série à deux est déjà là
  const am = friendsOnly(c).length, rings = am ? weekRings(c, me) : '', mv = movesCard(c, me, am && src !== 'discover' ? shown.find((e) => e.user_id !== me)?.id : 0), low = am && src !== 'discover' && shown.length > 0 && !movesWait();
  return `${clubRecapsHTML(c)}${am ? `${rings}${low ? '' : mv}` : `${mv}${weekRings(c, me)}`}
    ${feedChips(c)}
    ${src === 'discover' ? pubFeedHTML(c, me) : F.list.length || friendsOnly(c).length || src === 'clubs' ? `${shown.length ? feedByDay(shown, F.c, me, F.opts, low ? mv : '') : `<div class="card"><p class="small muted center">${empty}</p></div>`}
      ${F.list.length > shown.length || UI.feedAll ? `<button class="plain block soc-more" data-action="more" data-k="feedAll">${UI.feedAll ? tr('Moins') : tr('Voir plus')}</button>` : ''}` : `<p class="small muted center am-none">${tr('Tes séances et celles de tes amis s\'afficheront ici.')}</p>`}`;
}
/** v0.9.86 · Le fil selon le filtre : amis (et moi), membres de mes clubs, personnes suivies. Une carte par séance. */
export function feedList(c, me, src) {
  const kinds = ['session', 'cardio', 'challenge', 'rank', 'badge'];
  // v0.10.264 : « a lancé un défi » se tait une fois le défi rejoint ou fini
  const open = new Set<any>(openFriendChallenges(c, me).map((x) => x.id));
  const friends = c.feed.filter((e) => kinds.includes(e.kind) && !(e.kind === 'challenge' && e.data?.t === 'p') && !(e.kind === 'challenge' && !e.data?.w && e.user_id !== me && e.data?.id && !open.has(e.data.id))), clubs = (c.gfeed || []).filter((e) => ['session', 'cardio'].includes(e.kind));
  let follow = [];
  if (src === 'all' && pubForMe()) { loadPub('follow'); follow = PUB.follow?.rows || []; }
  const pick = src === 'friends' ? [friends] : src === 'clubs' ? [clubs] : [friends, clubs, follow];
  const seen = new Map<any, any>();
  for (const l of pick) for (const e of l) if (!seen.has(e.id)) seen.set(e.id, e);
  const list = [...seen.values()].sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
  const fr = new Set<any>(friendsOnly(c).map((f) => f.id)), pubIds = new Set<any>(follow.map((r) => r.id)), fids = new Set<any>(friends.map((e) => e.id));
  const clubOf = (uid) => {
    const gs = new Set<any>((c.gmembers || []).filter((m) => m.user_id === uid).map((m) => m.guild_id));
    return (c.guilds || []).find((g) => gs.has(g.id))?.name || '';
  };
  const opts = (e) => {
    if (pubIds.has(e.id) && !fids.has(e.id)) return { pub: e };
    return e.user_id !== me && !fr.has(e.user_id) ? { club: clubOf(e.user_id) } : {};
  };
  // les personnes suivies : leurs noms, bravos et commentaires viennent du fil public
  const cx = follow.length ? { ...pubCache(c, follow), feed: c.feed } : c;
  return { list, c: cx, opts };
}
VIEWS.friends = () => {
  if (!cloudOn() || !cloudUser()) return `${onlineCard()}${launchHTML()}${soloCard()}<details class="lr-more by-link"${activeChallenges().length || social().friends.length ? ' open' : ''}><summary>${tr('Partager par un lien, sans compte')}${ic('chevR', 'chev')}</summary>${friendsTab()}</details>`;
  const t = ['challenges', 'clubs'].includes(UI.amisTab) ? UI.amisTab : 'feed', c = cloudCache();
  const wait = c ? duelProposals(c, cloudUser().id).length + openFriendChallenges(c, cloudUser().id).length : 0;   // défis qui m'attendent
  const seg = `<div class="am-seg" role="tablist">${[['feed', 'Fil'], ['challenges', 'Défis'], ['clubs', 'Clubs']].map(([k, l]) => `<button role="tab" class="${t === k ? 'on' : ''}" aria-selected="${t === k}" data-action="am-tab" data-k="${k}">${tr(l)}${k === 'challenges' && wait ? `<i class="am-seg-n" aria-label="${tr('{n} à rejoindre', { n: wait })}">${wait}</i>` : ''}</button>`).join('')}</div>`;
  if (t === 'feed') return seg + amisFeedHTML();
  if (t === 'clubs') return (UI.club ? '' : seg) + clubsTabHTML(c);
  return seg + defisHTML(c, cloudUser().id);
};
const soloCard = () => `<h2 class="ch-h2">${tr('Ton défi à toi')}</h2>${skillPromo()}`;
const launchHTML = (skip: any = null, first = '') => `<div class="ch-h2"><h2>${tr('Lance un défi')}</h2><button class="plain" data-action="df-all">${tr('Tout voir')}</button></div>${chTemplatesHTML(skip, first)}`;
/** Défis (v0.9.87) : à rejoindre, en cours, lancer, médailles, terminés. Le reste (cartes, liens, parrainage) est rangé ailleurs. */
export function defisHTML(c, me) {
  settleChallenges();
  const o = social(), today = dk(), duels = liveDuels(today);
  const active = activeChallenges().filter((x) => x.t !== 'p');
  const past = o.challenges.filter((x) => x.e < today || duelGone(x)).sort((a, b) => b.e.localeCompare(a.e)).slice(0, 8);
  const props = c ? duelProposals(c, me) : [], open = c ? openFriendChallenges(c, me) : [];
  // v0.10.369 · Comme la maquette, trois blocs : la grande carte (en cours, sinon à rejoindre, sinon une idée), « Lance un défi », « Ton défi à toi ». Le reste est plié en bas
  const hush = calm(), big = active.find((x) => x.s <= today && !challengeState(x).won) || active.find((x) => !challengeState(x).won) || null, rest = active.filter((x) => x !== big);
  const join = !big && !hush ? open[0] : null, wait = open.filter((x) => x !== join), idea = !big && !join && !hush && !duels.length ? chIdea() : null;
  const cur = `${duels.map((d) => duelHTML(c, me, false, d)).join('')}${rest.length ? `<div class="card social-card am-chs">${rest.map(challengeRow).join('')}</div>` : ''}`;
  const L = c ? duoAll(c) : [], hot = L.some(({ f, d }) => duoSay(d, f)[2]), duo = c ? duoBlock(c, me) : '';   // une série à deux en jeu reste visible
  const more = `${c ? `${lastWeekCard(c, me)}${weekBlock(c, me)}` : ''}${hot ? '' : duo}${medalsHTML()}
    ${past.length ? `<button class="plain mini soc-more" data-action="more" data-k="pastCh">${tr(UI.pastCh ? 'Masquer les défis terminés ({n})' : 'Voir les défis terminés ({n})', { n: past.length })}</button>${UI.pastCh ? `<div class="card social-card am-chs">${past.map(challengeRow).join('')}</div>` : ''}` : ''}`;
  return `${big ? chHero(big) : join ? chHero(join, 'join', nameOf(join.owner, c)) : idea ? chHero(idea, 'new') : ''}
    ${props.length || (hush && open.length) ? `<div class="card social-card">${duelPropsHTML(c, me)}${hush ? friendChallengeRows(open, c) : ''}</div>` : ''}${cur}${hot ? duo : ''}
    ${hush ? `<details class="lr-more"><summary>${tr('Lancer un défi')}${ic('chevR', 'chev')}</summary>${chTemplatesHTML()}<button class="plain block with-ic" data-action="ch-new">${ic('plus')}${tr('Sur mesure')}</button></details>` : launchHTML(idea, wait.map((x) => joinTile(x, nameOf(x.owner, c))).join(''))}
    ${soloCard()}
    ${more.trim() ? `<details class="lr-more ch-more"${UI.pastCh || UI.chMore ? ' open' : ''}><summary data-action="ch-more">${tr('Semaine, séries à deux et médailles')}${ic('chevR', 'chev')}</summary>${more}</details>` : ''}`;
}
AFTER.friends = () => { if (cloudUser()) loadFeedPhotos(); };

export const ACTIONS_AMIS = {
  'ch-more': () => { UI.chMore = true; },
  'am-invite': () => openInvite(),
  'am-board': () => { const c = cloudCache(); if (!c) return; $('#sheet-title').textContent = tr('Classement'); $('#sheet-body').innerHTML = boardCard(c, false) || `<p class="empty">${tr(friendsOnly(c).length ? 'Rien pour l\'instant. La prochaine séance de chacun apparaîtra ici.' : 'Ajoute d\'abord un ami')}</p>`; showSheet(); },
  'am-duos': () => {
    const c = cloudCache(); if (!c) return;
    $('#sheet-title').textContent = tr('Semaines à deux');
    $('#sheet-body').innerHTML = `<p class="small muted center" style="margin:2px 0 12px">${tr('Les semaines d\'affilée où vous avez fait tous les deux vos séances prévues. Une semaine manquée par mois ne remet pas le compte à zéro. Rien à lancer : ça compte tout seul avec chaque ami.')}</p>
      <div class="card duo-card">${duoAll(c).map((x) => duoRow(x, cloudUser()?.id)).join('') || `<p class="empty">${tr('Ajoute d\'abord un ami')}</p>`}</div>`;
    showSheet();
  },
  'am-tab': (el) => {
    if (el.closest?.('.am-seg') && UI.tab === 'friends' && !UI.club) { switchPart(['challenges', 'clubs'].includes(UI.amisTab) ? UI.amisTab : 'feed', el.dataset.k, () => { UI.amisTab = el.dataset.k; }); return; }
    if (el.closest?.('#sheet')) closeSheet(); UI.amisTab = el.dataset.k; UI.club = null; if (UI.tab !== 'friends') { goTo('friends'); return; } render(); window.scrollTo({ top: 0 }); },
  'sum-photo-del': () => {
    const s = UI.summary; if (!s) return;
    if (s.photo) sumPhotoFeed(false);
    for (const u of [s.pic, s.picCard]) if (u) URL.revokeObjectURL(u);
    Object.assign(s, { pic: null, picCard: null, picFile: null, photoFeed: false }); render();
  },
  'sum-photo-share': async () => {
    const s = UI.summary, last = summarySession(); if (!s?.pic || !last) return;
    const img = await loadImg(s.pic);
    openCard('session', last, tr('Partager ta séance'), { photo: img });
  },
};
