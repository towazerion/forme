import { pl, tr } from './i18n.ts';
import { AFTER, VIEWS } from './consts.ts';
import { drawCard, loadImg, openCard, sessionContent } from './cardsLazy.ts';
import { CloudError, cloudCache, cloudFetch, cloudFlush, cloudGet, cloudMsg, cloudOn, cloudPut, cloudRpc, cloudState, cloudUser } from './cloud.ts';
import { clubsTabHTML } from './clubs.ts';
import { $, addDays, daysBetween, distT, dk, DU, esc, MI, S, UI, weekStart } from './core.ts';
import { commentsHTML, dayOf, groupsOf, momentCard, reactBar, recOf, visChip, workedFigure } from './feedlife.ts';
import { NUDGE_DAYS, agoTxt, duelHTML, duelProposals, duelPropsHTML, friendChallengeRows, friendsOnly, idleDays, nameOf, onlineCard, openFriendChallenges, recruitHTML } from './friends.ts';
import { friendLv, lvEmblem, lvLabel } from './level.ts';
import { go } from './main.ts';
import { avatarHTML } from './profile.ts';
import { compressPhoto } from './progress.ts';
import { PUB, PUB_PHOTOS, feedChips, feedSrc, followBtn, loadPub, pubCache, pubFeedHTML, pubForMe } from './public.ts';
import { actWeekDays } from './rank.ts';
import { render } from './render.ts';
import { shortGroup } from './session.ts';
import { activeChallenges, activeDuel, chTemplatesHTML, challengeRow, challengeState, cleanStr, feedNums, friendsTab, isDay, medalSvg, medalsHTML, myName, ordSfx, settleChallenges, social } from './social.ts';
import { dataUrlBlob } from './sync.ts';
import { ic, showSheet, toast } from './ui.ts';

/* Forme · amis.ts : l'onglet « Amis » (fil, séries à deux, classement de la semaine, photos de séance).
   Les données viennent du cache de cloudRefresh() (js/cloud.ts) ; les actions (encourager, motiver, inviter…)
   restent dans js/friends.ts. Règle de toujours : jamais une charge, un poids, un repas ni le cycle.
   Tout le social est décrit dans la doc interne du social (hors du dépôt).
   Module ES : il importe ce qu'il utilise des autres fichiers de js/ (point d'entrée : js/app.ts). */

export const FRIEND_WEEKS = 10;          // semaines d'historique envoyées dans le résumé (séries à deux)
export const TOGETHER_MS = 2 * 3600e3;   // deux séances finies à moins de 2 h d'écart : « entraînés ensemble »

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
  if (!sum || !Array.isArray(sum.wk) || !isDay(sum.w0)) return null;
  const shift = Math.round(daysBetween(sum.w0, weekStart(today)) / 7);
  // v0.10.125 : un ami en avance d'un fuseau (déjà lundi chez lui, encore dimanche ici) : sa semaine 0 est « la prochaine »
  // pour nous ; on la saute au lieu de le faire disparaître du classement jusqu'à notre lundi
  if (shift < -1) return null;
  const vals = sum.wk.map((v) => Math.max(0, +v || 0));
  const wk = (shift < 0 ? vals.slice(1) : [...Array(shift).fill(0), ...vals]).slice(0, FRIEND_WEEKS);
  if (!wk.length) return null;
  return { wk, pw: Math.min(14, Math.max(1, +sum.pw || 3)) };
}
export const myWeeks = () => ({ wk: weekCounts(), pw: S.settings.perWeek || 3 });

/** Série à deux : semaines d'affilée où chacun a fait ses séances prévues (la semaine en cours compte dès que c'est fait).
    danger : la série tient, mais la semaine en cours n'est pas encore bouclée et il reste 2 jours ou moins. */
export function duoStreak(a, b, today = dk()) {
  if (!a || !b) return null;
  const ok = (i) => a.wk[i] >= a.pw && b.wk[i] >= b.pw;
  let n = 0;
  for (let i = 1; i < FRIEND_WEEKS && ok(i); i++) n++;
  const now = ok(0);
  if (now) n++;
  const left = 6 - daysBetween(weekStart(today), today);
  return { n, now, danger: n > 0 && !now && left <= 1, left: left + 1, me: [a.wk[0], a.pw], them: [b.wk[0], b.pw] };
}

/** Classement de la semaine : séances faites sur prévues (la régularité, jamais les charges). */
export function weekBoard(c = cloudCache(), today = dk()) {
  if (!c || !cloudUser()) return [];
  const me = myWeeks();
  const rows: any[] = [{ id: cloudUser().id, name: tr('Toi'), me: true, done: me.wk[0], goal: me.pw }];
  for (const f of friendsOnly(c)) { const w = weeksOf(f.sum, today); if (w) rows.push({ id: f.id, name: f.name, done: w.wk[0], goal: w.pw }); }
  return rows.map((r) => ({ ...r, ratio: Math.min(1, r.done / r.goal) }))
    .sort((x, y) => y.ratio - x.ratio || y.done - x.done || (x.me ? -1 : y.me ? 1 : x.name.localeCompare(y.name, 'fr')));
}

/* ---------- Petits morceaux ---------- */
export const AV_COLORS = [['#4fc3a1', '#1f8f75'], ['#6aa8ff', '#3561d6'], ['#ffb44d', '#e07a10'], ['#c58bff', '#8a4fe0'], ['#ff7aa8', '#d63f78'], ['#5fd0e6', '#2a92b8']];
/** Rond d'une personne : sa photo de profil, Lumi, ou son initiale (js/profile.ts). cls : 'xl' pour les fiches. */
export function avatar(id, name, me = false, cls = '') {
  const n = [...String(id || name || '')].reduce((t, ch) => t + ch.charCodeAt(0), 0), c = AV_COLORS[n % AV_COLORS.length];
  const letter = esc(String((me ? myName() || name : name) || '?').charAt(0).toUpperCase() || '?');   // v0.10.127 : un nom abîmé ne casse plus l'écran
  return avatarHTML(id, letter, c, me, cls);
}
export const weekDots = (wk, pw) => `<span class="am-week" aria-hidden="true">${[...Array(Math.min(6, FRIEND_WEEKS))].map((_, i) => { const w = 5 - i; return `<i class="${w === 0 ? (wk[0] >= pw ? 'y' : 'h') : wk[w] >= pw ? 'y' : ''}"></i>`; }).join('')}</span>`;

/* ---------- Séries à deux ---------- */
/** Mes séries à deux, la plus longue d'abord. */
export function duoList(c) {
  const mine = myWeeks();
  return friendsOnly(c).map((f) => ({ f, d: duoStreak(mine, weeksOf(f.sum)) })).filter((x) => x.d)
    .sort((x, y) => y.d.n - x.d.n || (y.d.danger ? 1 : 0) - (x.d.danger ? 1 : 0) || x.f.name.localeCompare(y.f.name, 'fr'));
}
export function duoStrip(c, me, label = true) {
  const mine = myWeeks(), duos = duoList(c);
  if (!duos.length) return '';
  const card = ({ f, d }) => {
    const theirs = weeksOf(f.sum), both = theirs.wk.map((v, i) => (v >= theirs.pw && mine.wk[i] >= mine.pw ? 1 : 0));
    const note = d.now ? tr('semaine bouclée, bravo à vous deux')
      : d.them[0] >= d.them[1] ? tr('{x} a fini sa semaine · à toi ({a}/{b})', { x: esc(f.name), a: d.me[0], b: d.me[1] })
      : d.me[0] >= d.me[1] ? tr('ta semaine est faite · {x} en est à {a}/{b}', { x: esc(f.name), a: d.them[0], b: d.them[1] })
      : tr('cette semaine : toi {a}/{b}, {x} {c}/{d}', { a: d.me[0], b: d.me[1], x: esc(f.name), c: d.them[0], d: d.them[1] });
    return `<button class="card am-duo ${d.danger ? 'warn' : ''}" data-action="fr-open" data-id="${f.id}">
      <span class="am-avs">${avatar(me, '', true)}${avatar(f.id, f.name)}</span>
      <b>${ic('flame')}${d.n}</b><small>${tr(pl(d.n) ? 'semaines avec {x}' : 'semaine avec {x}', { x: esc(f.name) })}</small>
      ${weekDots(both, 1)}
      <small class="${d.danger ? 'am-warn' : ''}">${d.danger ? `${d.left > 1 ? tr('plus que {n} jours', { n: d.left }) : tr('dernier jour')} · ` : ''}${note}</small></button>`;
  };
  return `${label ? `<div class="section-label">${tr('Séries à deux')}</div>` : ''}<div class="am-strip">${duos.map(card).join('')}</div>`;
}

/* ---------- Classement de la semaine ---------- */
export function boardCard(c, card = true) {
  const rows = weekBoard(c);
  if (rows.length < 2) return '';
  const left = 7 - daysBetween(weekStart(dk()), dk());
  return `<div class="${card ? 'card ' : ''}am-lb">
    <div class="am-lb-h"><span><b>${tr('Classement de la semaine')}</b><small>${tr('séances faites sur prévues')} · ${left > 1 ? tr('fin dans {n} jours', { n: left }) : tr('dernier jour')}</small></span>${ic('trophy')}</div>
    ${rows.map((r, i) => `<div class="am-lb-row ${r.me ? 'me' : ''}"><span class="pos">${i + 1}</span>${avatar(r.id, r.name, r.me)}<span class="grow">${esc(r.name)}</span>
      <span class="am-bar" aria-hidden="true"><i style="width:${Math.round(r.ratio * 100)}%"></i></span><span class="pts" aria-label="${tr('{a} séances sur {b}', { a: r.done, b: r.goal })}">${r.done}/${r.goal}</span></div>`).join('')}
  </div>`;
}

/* ---------- Fil ---------- */
/** Ami qui a fini une séance à moins de 2 h de celle-ci (et pas la même personne). */
export function togetherWith(e, c) {
  if (!['session', 'cardio'].includes(e.kind)) return null;
  const t = Date.parse(e.created_at);
  const o = c.feed.find((x) => x.user_id !== e.user_id && ['session', 'cardio'].includes(x.kind) && Math.abs(Date.parse(x.created_at) - t) < TOGETHER_MS);
  return o ? nameOf(o.user_id, c) : null;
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
      ${mine ? '' : `<button class="tinted mini" data-action="am-tab" data-k="challenges">${tr('Voir')}</button>`}</div>`;
  }
  if (e.kind === 'rank' || e.kind === 'badge') return momentCard(e, c, me);
  const cardio = e.kind === 'cardio', groups = groupsOf(d), rn = recOf(d), along = togetherWith(e, c);
  const v = feedNums(d);   // v0.9.69 : jamais de texte brut venu d'un autre compte
  // v0.9.83 : chiffres en colonnes, comme une fiche de séance
  const stats = cardio
    ? (v.km ? [['Distance', distT(v.km)], ['Durée', `${v.min} min`], ['Allure', `${minPerKm(v.min, v.km)} /${DU()}`]] : [['Durée', `${v.min} min`]])
    : [['Durée', `${v.min} min`], ['Séries', v.sets], ['Records', v.rec]];
  const fig = groups.length ? workedFigure(groups) : '';
  const sub = [opts.pub ? `@${esc(opts.pub.handle)}` : '', agoTxt(e.created_at), opts.club ? esc(cleanStr(opts.club, 30)) : cardio ? 'Cardio' : tr('Musculation')].filter(Boolean).join(' · ');
  const who2 = `${avatar(e.user_id, who, mine)}<span class="grow"><b>${mine ? tr('Toi') : esc(who)}</b><small>${sub}</small></span>`;
  return `<article class="card am-post" id="post-${e.id}">
    <div class="am-post-h">${opts.pub ? `<button class="pub-who grow" data-action="pub-profile" data-id="${esc(e.user_id)}">${who2}</button>` : who2}${opts.pub ? followBtn(e.user_id, opts.pub.following) : ''}
      ${mine && d.u ? visChip(e) : ''}<button class="am-menu" data-action="post-menu" data-id="${e.id}" aria-label="${tr('Plus d\'options')}">${ic('dots')}</button></div>
    ${d.ph && opts.pub && !mine && !PUB_PHOTOS.has(feedPhotoPath(e.user_id, d.u)) ? (FEED_NOTHUMB.has(feedThumbPath(e.user_id, d.u))
      ? `<button class="am-photo thumb nothumb ready" data-action="pub-photo" data-full="${esc(feedPhotoPath(e.user_id, d.u))}">${ic('camera')}${tr('Voir la photo')}</button>`
      : `<button class="am-photo thumb" data-action="pub-photo" data-ph="${esc(feedThumbPath(e.user_id, d.u))}" data-full="${esc(feedPhotoPath(e.user_id, d.u))}" aria-label="${tr('Photo de la séance de {x}, toucher pour l\'agrandir', { x: esc(who) })}"></button>`)
      : d.ph ? `<div class="am-photo" data-ph="${esc(feedPhotoPath(e.user_id, d.u))}" role="img" aria-label="${tr('Photo de la séance de {x}', { x: esc(mine ? tr('toi') : who) })}"></div>` : ''}
    <button class="am-open" data-action="post-open" data-id="${e.id}" aria-label="${tr('Voir le détail de « {x} »', { x: esc(tr(cleanStr(d.n, 40)) || tr('la séance')) })}">
      <span class="am-head${fig ? ' with-fig' : ''}"><span class="grow"><span class="am-t">${esc(tr(cleanStr(d.n, 40)) || (cardio ? 'Cardio' : tr('Séance')))}</span>
      ${groups.length ? `<small class="am-mus">${esc([...new Set<any>(groups.map(shortGroup))].map((g) => tr(g)).join(' · '))}</small>` : ''}</span>${fig}</span>
      <span class="am-st">${stats.map(([l, x]) => `<span class="${l === 'Records' && +x ? 'rec' : ''}"><small>${tr(String(l))}</small><b>${esc(String(x))}</b></span>`).join('')}</span></button>
    ${along ? `<span class="am-together">${ic('users')}${tr('Avec {x}', { x: esc(along === tr('Toi') ? tr('toi') : along) })}</span>` : ''}
    ${rn.length ? `<div class="am-rec">${ic('trophy')}<span><b>${tr('Nouveau record')}</b> · ${esc(tr(rn[0]))}${rn.length > 1 ? ` ${tr(pl(rn.length - 1) ? 'et {n} autres' : 'et {n} autre', { n: rn.length - 1 })}` : ''}</span></div>` : ''}
    ${reactBar(e, c, me)}
    ${commentsHTML(e, c, me)}
  </article>`;
}
/** Les cartes, rangées par jour : « Aujourd'hui », « Hier », « Mardi »… */
export function feedByDay(list, c, me, opts = (e) => ({})) {
  let last = '';
  return list.map((e) => { const day = dayOf(e.created_at), head = day !== last ? `<div class="section-label am-day">${day}</div>` : ''; last = day; return head + postCard(e, c, me, opts(e)); }).join('');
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
export function sumPhotoHTML() {
  const s = UI.summary;
  if (!s || S.settings.feedPhoto === false) return '';
  const feed = !!(cloudUser() && s.posted && !s.unposted);
  if (!s.pic) return `<label class="card sum-pic-add">${ic('camera')}<span class="grow"><b>${tr('Ajoute une photo')}</b><small>${tr(feed ? 'Tes chiffres viennent dessus, et tes amis la voient dans le fil' : 'Tes chiffres viennent dessus')}</small></span>${ic('chevR', 'chev')}
    <input type="file" accept="image/*" id="sum-photo-file" hidden></label>`;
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
    s.photoBusy = true; render();
    try { s.photo = await addSessionPhoto(s.picFile, s.posted); }
    catch (e) { s.photoFeed = false; toast(e instanceof CloudError ? cloudMsg(e) : tr('Impossible d\'envoyer cette photo')); }
    s.photoBusy = false; render();
    return;
  }
  if (!on && s.photo) {
    s.photo = null; render();
    try { await cloudRpc('set_event_photo', { p_u: String(s.posted).slice(0, 24), p_on: false }); } catch (e) { /* hors ligne : la ligne garde son drapeau, l'image manquera */ }
    dropSessionPhoto(s.posted);
  }
}
/** Aperçu tout de suite : tes chiffres déjà posés sur la photo (style choisi, format 4:5). */
async function sumPhotoPreview(s) {
  const last = S.sessions[S.sessions.length - 1], pic = s.pic;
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
  Object.assign(s, { pic: URL.createObjectURL(f), picFile: f, picCard: null });
  sumPhotoPreview(s);
  if (cloudUser() && s.posted && !s.unposted && S.settings.photoToFeed !== false) { sumPhotoFeed(true); return; }
  render();
}

/* ---------- L'onglet ---------- */
/** « Ta semaine » (v0.9.48) : place au classement, séries à deux, duel. Le détail s'ouvre d'un geste.
    Depuis v0.9.64 en haut de l'onglet Défis ; le Fil ne garde qu'une alerte (weekAlert). */
export function weekCard(c, me, duel = true) {   // duel : false dans Défis, qui montre déjà le duel en grand
  const rows = [], board = weekBoard(c);
  if (board.length >= 2) {
    const i = Math.max(0, board.findIndex((r) => r.me)), r = board[i];
    const sub = `${tr(pl(r.done) ? '{a} séances sur {b}' : '{a} séance sur {b}', { a: r.done, b: r.goal })} · ${i === 0 ? tr('tu mènes') : tr('{x} mène', { x: esc(board[0].name) })}`;
    rows.push(`<button class="am-wk-row" data-action="am-board" aria-label="${tr('Classement de la semaine : {r} sur {n}', { r: `${i + 1}${ordSfx(i + 1)}`, n: board.length })}">
      <span class="am-wk-pos">${i + 1}<sup>${ordSfx(i + 1)}</sup></span><span class="grow"><b>${tr('sur {n}', { n: board.length })}</b><small>${sub}</small></span>
      <span class="am-pod">${board.slice(0, 3).map((x) => avatar(x.id, x.name, x.me)).join('')}</span>${ic('chevR', 'chev')}</button>`);
  }
  const duos = duoList(c);
  if (duos.length) {
    const on = duos.filter((x) => x.d.n > 0), danger = duos.find((x) => x.d.danger);
    const sub = danger ? `<span class="am-warn">${tr('Série avec {x} en danger', { x: esc(danger.f.name) })} · ${danger.d.left > 1 ? tr('plus que {n} jours', { n: danger.d.left }) : tr('dernier jour')}</span>`
      : on.length ? `${on.slice(0, 2).map((x) => `${esc(x.f.name)} ${tr(pl(x.d.n) ? '{n} semaines' : '{n} semaine', { n: x.d.n })}`).join(' · ')}${on.length > 2 ? ` · +${on.length - 2}` : ''}`
      : tr('Bouclez votre semaine à deux pour lancer une série');
    rows.push(`<button class="am-wk-row" data-action="am-duos">${ic('flame')}<span class="grow"><b>${tr('Séries à deux')}</b><small>${sub}</small></span>${ic('chevR', 'chev')}</button>`);
  }
  const d = duel ? activeDuel() : null;
  if (d) {
    const st: any = challengeState(d), waiting = !Object.keys(d.peers || {}).length, oname = d.mine ? nameOf(d.x, c) : d.by || tr('ton ami');
    const when = st.soon ? tr('commence lundi') : st.over ? (st.won ? tr('gagné') : st.tie ? tr('égalité') : tr('terminé')) : st.left ? tr(pl(st.left) ? '{n} jours' : '{n} jour', { n: st.left }) : tr('dernier jour');
    rows.push(`<button class="am-wk-row" data-action="ch-open" data-id="${esc(d.id)}">${ic('swords')}<span class="grow"><b>${tr('Duel contre {x}', { x: esc(oname) })} · ${when}</b>
      <span class="am-wk-bars" aria-label="${tr('Toi')} ${st.v} %, ${esc(oname)} ${waiting ? tr('en attente') : `${st.other} %`}"><span class="am-bar"><i style="width:${Math.min(100, st.v)}%"></i></span><span class="am-bar o"><i style="width:${waiting ? 0 : Math.min(100, st.other)}%"></i></span></span></span>${ic('chevR', 'chev')}</button>`);
  }
  return rows.length ? `<div class="card am-wk"><div class="am-wk-h">${tr('Ta semaine')}</div>${rows.join('')}</div>` : '';
}
/** v0.9.83 · « Cette semaine », en haut du fil : chacun son anneau (séances faites sur prévues), vert une fois la semaine bouclée,
    orange quand quelqu'un décroche. Un geste ouvre sa fiche. Dessous, la série à deux qui compte le plus. */
export function weekRings(c, me) {
  const fr = friendsOnly(c), sent = c.friends.filter((f) => f.status === 'sent'), mine = myWeeks();
  if (!fr.length) return `<div class="card social-card"><p class="small muted soc-note">${tr('Invite un ami : vous verrez vos séances, vous vous encouragerez, et vos séries à deux pourront commencer.')}</p>
      ${sent.length ? `<p class="small muted soc-note">${tr('En attente : {x}', { x: sent.map((f) => esc(f.name)).join(', ') })}</p>` : ''}
      <div class="soc-share three"><button class="with-ic" data-action="fr-invite">${ic('share')}${tr('Inviter')}</button><button class="with-ic" data-action="fr-add">${ic('plus')}${tr('J\'ai un code')}</button><button class="with-ic" data-action="fr-mycode">${ic('user')}${tr('Mon code')}</button></div></div>`;
  const when = (n) => (n == null ? tr('pas encore') : n === 0 ? tr('aujourd\'hui') : n === 1 ? tr('hier') : tr('{n} jours', { n }));
  const list = fr.map((f) => ({ f, idle: idleDays(f), w: weeksOf(f.sum) }))
    .sort((a, b) => (a.idle ?? 999) - (b.idle ?? 999) || a.f.name.localeCompare(b.f.name, 'fr'));
  const ring = (r) => { const R = 25, C = 2 * Math.PI * R, off = Math.round(C * (1 - Math.min(1, r))); return `<svg class="am-ring" viewBox="0 0 56 56" aria-hidden="true"><circle cx="28" cy="28" r="${R}"/><circle class="fg" cx="28" cy="28" r="${R}" stroke-dasharray="${C.toFixed(1)}" stroke-dashoffset="${off}"/></svg>`; };
  const item = (id, name, isMe, w, idle) => {
    const done = w ? w.wk[0] : 0, goal = w ? w.pw : 0, full = w && done >= goal, late = !isMe && (idle == null || idle >= NUDGE_DAYS);
    const small = full ? tr('bouclée') : late ? when(idle) : w ? `${done} / ${goal}` : when(idle);
    const cls = ['am-fr', !isMe && idle === 0 && 'today', full && 'full', late && 'idle'].filter(Boolean).join(' ');
    const aria = tr('{x} : {y}', { x: isMe ? tr('Toi') : esc(name), y: w ? tr(pl(done) ? '{a} séances sur {b} cette semaine' : '{a} séance sur {b} cette semaine', { a: done, b: goal }) : tr('dernière séance {x}', { x: when(idle) }) });
    return `<button class="${cls}" ${isMe ? 'data-action="am-board"' : `data-action="fr-open" data-id="${id}"`} aria-label="${aria}"><span class="am-fr-av">${ring(w ? done / goal : 0)}${avatar(id, name, isMe)}</span><b>${isMe ? tr('Toi') : esc(name)}</b><small>${small}</small></button>`;
  };
  const left = 7 - daysBetween(weekStart(dk()), dk());
  // la série à deux à surveiller : en danger d'abord, sinon la plus longue
  const duos = duoList(c), top = duos.find((x) => x.d.danger) || duos.find((x) => x.d.n > 0);
  let line = '';
  if (top) {
    const { f, d } = top, need = Math.max(0, d.me[1] - d.me[0]), them = Math.max(0, d.them[1] - d.them[0]);
    const rest = d.now ? tr('semaine bouclée à deux.') : need ? `${tr(pl(need) ? 'Encore {n} séances pour la garder' : 'Encore {n} séance pour la garder', { n: need })}${d.danger ? `, ${d.left > 1 ? tr('plus que {n} jours', { n: d.left }) : tr('dernier jour')}` : ''}.` : tr(pl(them) ? 'À {x} : encore {n} séances.' : 'À {x} : encore {n} séance.', { x: esc(f.name), n: them });
    line = `<button class="am-wk-duo${d.danger ? ' warn' : ''}" data-action="am-duos">${ic('flame')}<span><b>${tr(pl(d.n) ? 'Série à deux avec {x} : {n} semaines.' : 'Série à deux avec {x} : {n} semaine.', { x: esc(f.name), n: d.n })}</b> ${rest}</span></button>`;
  }
  return `<div class="card am-wkc"><div class="am-wkc-h"><b>${tr('Cette semaine')}</b><small>${left > 1 ? tr('{n} jours restants', { n: left }) : tr('dernier jour')}</small></div>
    <div class="am-fs">${item(me, 'Toi', true, mine, null)}${list.map(({ f, idle, w }) => item(f.id, f.name, false, w, idle)).join('')}
    <button class="am-fr add" data-action="am-invite"><span class="am-fr-av"><span class="am-av">${ic('plus')}</span></span><b>${tr('Inviter')}</b><small>${sent.length ? tr('{n} en attente', { n: sent.length }) : '&nbsp;'}</small></button></div>
    ${line}</div>`;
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
export function amisFeedHTML() {
  const c = cloudCache(), me = cloudUser().id;
  { const o = cloudState(); o.seenAt = new Date().toISOString(); cloudPut(o); }   // vu : la ligne de l'accueil se tait
  if (!c) return `<div class="card social-card"><p class="small muted center">${tr('Chargement de tes amis…')}</p></div>`;
  const req = c.friends.filter((f) => f.status === 'received');
  const src = feedSrc(c), F = feedList(c, me, src), shown = F.list.slice(0, UI.feedAll ? 40 : 8);
  const empty = src === 'clubs' ? tr('Pas encore de séance dans tes clubs.') : tr('Rien pour l\'instant. La prochaine séance de chacun apparaîtra ici.');
  return `${weekRings(c, me)}
    ${req.length ? `<div class="card social-card">${req.map((f) => `<div class="fr-row req">${avatar(f.id, f.name)}<span class="grow"><b>${esc(f.name)}</b><small>${tr('veut être ton ami')}</small></span>
      <button class="primary mini" data-action="fr-accept" data-id="${f.id}">${tr('Accepter')}</button><button class="plain mini" data-action="fr-refuse" data-id="${f.id}" aria-label="${tr('Refuser la demande de {x}', { x: esc(f.name) })}">${ic('x')}</button></div>`).join('')}</div>` : ''}
    ${feedChips(c)}
    ${src === 'discover' ? pubFeedHTML(c, me) : F.list.length || friendsOnly(c).length || src === 'clubs' ? `${shown.length ? feedByDay(shown, F.c, me, F.opts) : `<div class="card"><p class="small muted center">${empty}</p></div>`}
      ${F.list.length > shown.length || UI.feedAll ? `<button class="plain block soc-more" data-action="more" data-k="feedAll">${UI.feedAll ? tr('Moins') : tr('Voir plus')}</button>` : ''}` : ''}`;
}
/** v0.9.86 · Le fil selon le filtre : amis (et moi), membres de mes clubs, personnes suivies. Une carte par séance. */
export function feedList(c, me, src) {
  const kinds = ['session', 'cardio', 'challenge', 'rank', 'badge'];
  const friends = c.feed.filter((e) => kinds.includes(e.kind)), clubs = (c.gfeed || []).filter((e) => ['session', 'cardio'].includes(e.kind));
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
  if (!cloudOn() || !cloudUser()) return `${onlineCard()}<div class="section-label">${tr('Lancer un défi')}</div>${chTemplatesHTML()}<div class="section-label">${tr('Défis et résumés par lien')}</div>${friendsTab()}`;
  const t = ['challenges', 'clubs'].includes(UI.amisTab) ? UI.amisTab : 'feed', c = cloudCache();
  const wait = c ? duelProposals(c, cloudUser().id).length + openFriendChallenges(c, cloudUser().id).length : 0;   // défis qui m'attendent
  const seg = `<div class="am-seg" role="tablist">${[['feed', 'Fil'], ['challenges', 'Défis'], ['clubs', 'Clubs']].map(([k, l]) => `<button role="tab" class="${t === k ? 'on' : ''}" aria-selected="${t === k}" data-action="am-tab" data-k="${k}">${tr(l)}${k === 'challenges' && wait ? `<i class="am-seg-n" aria-label="${tr('{n} à rejoindre', { n: wait })}">${wait}</i>` : ''}</button>`).join('')}</div>`;
  if (t === 'feed') return seg + amisFeedHTML();
  if (t === 'clubs') return (UI.club ? '' : seg) + clubsTabHTML(c);
  return seg + defisHTML(c, cloudUser().id);
};
/** Défis (v0.9.87) : à rejoindre, en cours, lancer, médailles, terminés. Le reste (cartes, liens, parrainage) est rangé ailleurs. */
export function defisHTML(c, me) {
  settleChallenges();
  const o = social(), today = dk(), duel = activeDuel();
  const active = activeChallenges().filter((x) => x.t !== 'p');
  const past = o.challenges.filter((x) => x.e < today).sort((a, b) => b.e.localeCompare(a.e)).slice(0, 8);
  const props = c ? duelProposals(c, me) : [], open = c ? openFriendChallenges(c, me) : [];
  const cur = `${duel ? duelHTML(c, me, false) : ''}${active.length ? `<div class="card social-card am-chs">${active.map(challengeRow).join('')}</div>` : ''}`;
  return `${props.length || open.length ? `<div class="section-label">${tr('À rejoindre')}</div><div class="card social-card">${duelPropsHTML(c, me)}${friendChallengeRows(open, c)}</div>` : ''}
    <div class="section-label">${tr('En cours')}</div>
    ${cur || `<div class="card social-card"><p class="small muted soc-note center">${tr('Aucun défi en cours. Lance-en un ci-dessous, seul ou avec tes amis.')}</p></div>`}
    <div class="section-label am-lbl"><span>${tr('Lancer un défi')}</span><button class="plain mini with-ic" data-action="ch-new">${ic('plus')}${tr('Sur mesure')}</button></div>
    ${chTemplatesHTML(true)}
    ${medalsHTML()}
    ${past.length ? `<button class="plain mini soc-more" data-action="more" data-k="pastCh">${tr(UI.pastCh ? 'Masquer les défis terminés ({n})' : 'Voir les défis terminés ({n})', { n: past.length })}</button>${UI.pastCh ? `<div class="card social-card am-chs">${past.map(challengeRow).join('')}</div>` : ''}` : ''}`;
}
AFTER.friends = () => { if (cloudUser()) loadFeedPhotos(); };

export const ACTIONS_AMIS = {
  'am-invite': () => openInvite(),
  'am-board': () => { const c = cloudCache(); if (!c) return; $('#sheet-title').textContent = tr('Classement de la semaine'); $('#sheet-body').innerHTML = boardCard(c, false); showSheet(); },
  'am-duos': () => {
    const c = cloudCache(); if (!c) return;
    $('#sheet-title').textContent = tr('Séries à deux');
    $('#sheet-body').innerHTML = `<p class="small muted center" style="margin:2px 0 12px">${tr('Les semaines d\'affilée où vous avez fait tous les deux vos séances prévues. Rien à lancer : ça compte tout seul avec chaque ami.')}</p>
      <div class="am-duos">${duoStrip(c, cloudUser()?.id, false)}</div>`;
    showSheet();
  },
  'am-tab': (el) => { UI.amisTab = el.dataset.k; UI.club = null; if (UI.tab !== 'friends') { go('friends'); return; } render(); window.scrollTo({ top: 0 }); },
  'sum-photo-del': () => {
    const s = UI.summary; if (!s) return;
    if (s.photo) sumPhotoFeed(false);
    for (const u of [s.pic, s.picCard]) if (u) URL.revokeObjectURL(u);
    Object.assign(s, { pic: null, picCard: null, picFile: null, photoFeed: false }); render();
  },
  'sum-photo-share': async () => {
    const s = UI.summary, last = S.sessions[S.sessions.length - 1]; if (!s?.pic || !last) return;
    const img = await loadImg(s.pic);
    openCard('session', last, tr('Partager ta séance'), { photo: img });
  },
};
