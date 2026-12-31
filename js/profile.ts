import { LOC, getLang, own, tr } from './i18n.ts';
import { avatar } from './amis.ts';
import { hydrateClubs } from './clublook.ts';
import { CloudError, cloudCache, cloudFetch, cloudMsg, cloudPut, cloudRpc, cloudState, cloudUser, foreignData } from './cloud.ts';
import { $, esc, S, save, smooth, UI } from './core.ts';
import { lumi } from './home.ts';
import { GOALS, profileOf } from './plan.ts';
import { compressPhoto } from './progress.ts';
import { render } from './render.ts';
import { cleanStr } from './social.ts';
import { BADGES, badgeDone } from './stats.ts';
import { dataUrlBlob } from './sync.ts';
import { closeSheet, ic, showSheet, toast, unfold } from './ui.ts';
/* =========================================================
   Profil enrichi (v0.9.53) : photo de profil, bio, objectif montré sur choix, vitrine de 3 badges, un seul nom.
   Le compte est la référence : on enregistre d'abord sur le serveur (set_profile_card), puis ici.
   Sans réseau, on garde ici et on renvoie plus tard (settings.profDirty).
   Photos de profil : espace « avatars » (privé), <id>/a.jpg, carré de 256 px. Lisible par ceux qui voient déjà
   le profil (amis, clubs, défis) et, si le profil est public, par les adultes (supabase/schema.sql, v0.9.53).
   Jamais de charges, de poids, de repas ni de cycle.
   ========================================================= */

export const AV_BUCKET = 'avatars';
export const avPath = (id) => `${id}/a.jpg`;
export const BIO_MAX = 140;
/** Badges qui disent un volume soulevé : jamais en vitrine (on ne partage pas les charges). */
export const SHOWCASE_NO = new Set<string>(['t10', 't100', 't500', 'big']);
export const showcaseOk = (id) => !SHOWCASE_NO.has(id) && BADGES.some((b) => b.id === id);
export const showcaseOf = (ids) => [...new Set<string>((Array.isArray(ids) ? ids : []).filter(showcaseOk))].slice(0, 3);
/** Badges que je peux mettre en vitrine : gagnés, et sans volume. */
export const showcaseChoices = () => BADGES.filter((b) => !SHOWCASE_NO.has(b.id) && badgeDone(b));

/* ---------- Qui a quelle photo ---------- */
// [av, version] des autres : rempli par le cache Amis (cache.avs) et le fil public (noteAvs).
const AVS = new Map<string, [string, number]>();
export function noteAvs(rows) {
  for (const r of rows || []) if (r?.id) AVS.set(String(r.id), [r.av || '', +r.av_v || 0]);
}
export function avOf(id, me = false) {
  if (me || (id && id === cloudUser()?.id)) {
    const st = S.settings;
    return st.av === 'photo' && st.avPhoto ? ['photo', -1] : [st.av === 'lumi' ? 'lumi' : '', 0];
  }
  return AVS.get(String(id)) || cloudCache()?.avs?.[id] || ['', 0];
}

/* ---------- Chargement des photos (à la demande, gardées dans le cache du navigateur) ---------- */
const URLS = new Map<string, any>();   // "id:v" -> URL d'objet (ou promesse)
const AV_CACHE = 'forme-av-1';
async function fetchAv(id, v) {
  const key = `https://forme-av.local/${id}/${v}`;
  let blob = null;
  try { const c = await caches.open(AV_CACHE); const r = await c.match(key); if (r) blob = await r.blob(); } catch (e) { /* pas de cache */ }
  if (!blob) {
    blob = await cloudFetch(`/storage/v1/object/authenticated/${AV_BUCKET}/${avPath(id)}`, { blob: true });
    try { const c = await caches.open(AV_CACHE); await c.put(key, new Response(blob, { headers: { 'Content-Type': 'image/jpeg' } })); } catch (e) { /* tant pis */ }
  }
  return URL.createObjectURL(blob);
}
let myUrl = null, myData = '';
function avUrl(id, v) {
  if (v === -1) {   // ma photo : déjà sur le téléphone
    const d = S.settings.avPhoto || '';
    if (d !== myData) { if (myUrl) URL.revokeObjectURL(myUrl); myData = d; myUrl = d ? URL.createObjectURL(dataUrlBlob(d)) : null; }
    return Promise.resolve(myUrl);
  }
  const k = `${id}:${v}`;
  if (!URLS.has(k)) URLS.set(k, fetchAv(id, v).catch(() => { URLS.delete(k); return null; }));   // v0.10.139 : un échec (hors ligne) se retente au rendu suivant
  return URLS.get(k);
}
/** Remplit les avatars à photo présents dans la page (appelé après chaque rendu, et par l'observateur). */
export function hydrateAvatars(root: any = typeof document !== 'undefined' ? document : null) {
  if (!root?.querySelectorAll) return;
  hydrateClubs(root);
  for (const el of root.querySelectorAll('.am-av[data-av]:not(.ready)')) {
    el.classList.add('ready');
    avUrl(el.dataset.av, +el.dataset.v).then((u) => { if (u) { el.style.backgroundImage = `url("${u}")`; el.classList.add('on'); } });
  }
}
let watching = false;
export function watchAvatars() {
  if (watching || typeof MutationObserver === 'undefined' || typeof document === 'undefined') return;
  watching = true;
  let queued = false;
  new MutationObserver(() => { if (queued) return; queued = true; requestAnimationFrame(() => { queued = false; hydrateAvatars(); }); })
    .observe(document.body, { childList: true, subtree: true });
  // compteur de la bio
  document.addEventListener('input', (ev: any) => {
    if (ev.target?.id !== 'pe-bio') return;
    const n = $('#pe-count'); if (n) n.textContent = `${ev.target.value.length}/${BIO_MAX}`;
  });
  hydrateAvatars();
}

/** Le rond d'une personne : sa photo, Lumi, ou son initiale sur un dégradé. cls : 'xl' pour les fiches. */
export function avatarHTML(id, letter, colors, me = false, cls = '') {
  const [av, v] = avOf(id, me);
  const style = me ? '' : `--a1:${colors[0]};--a2:${colors[1]}`;
  if (av === 'lumi') return `<span class="am-av lumi ${cls}" aria-hidden="true">${lumi('happy', 40)}</span>`;
  if (av === 'photo') return `<span class="am-av ph ${me ? 'me' : ''} ${cls}" style="${style}" data-av="${esc(me ? 'me' : id)}" data-v="${v}" aria-hidden="true">${letter}</span>`;
  return `<span class="am-av ${me ? 'me' : ''} ${cls}" ${style ? `style="${style}"` : ''} aria-hidden="true">${letter}</span>`;
}

/* ---------- Morceaux de fiche ---------- */
const MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
export const monthYear = (d) => { const x = new Date(d); return isNaN(+x) ? '' : getLang() === 'fr' ? `${MONTHS[x.getMonth()]} ${x.getFullYear()}` : x.toLocaleDateString(LOC(), { month: 'long', year: 'numeric' }); };
/** « Prendre du muscle », « 4×/sem. » : seulement si la personne l'a choisi (goal vide sinon). */
export function goalTags(goal, perWeek) {
  const g = own(GOALS, goal);   // v0.10.165 : « constructor » envoyé par un autre compte n'affiche plus « Object »
  if (!g) return '';
  return `<div class="p-tags">${`<span>${ic('target')}${esc(tr(g.name))}</span>`}${+perWeek ? `<span>${ic('calendar')}${tr('{n}×/sem.', { n: +perWeek })}</span>` : ''}</div>`;
}
export function showcaseHTML(ids, title, edit = false) {
  const list = showcaseOf(ids).map((id) => BADGES.find((b) => b.id === id));
  if (!list.length && !edit) return '';
  const tiles = list.map((b) => `<div><span class="bi">${ic(b.ic)}</span>${esc(tr(b.name))}</div>`).join('');
  const empty = edit && list.length < 3 ? `<button class="pick" data-action="prof-edit" data-f="badges"><span class="bi">${ic('plus')}</span>${tr(list.length ? 'Ajouter' : 'Choisir mes badges')}</button>` : '';
  return `<div class="card p-show"><div class="p-show-h"><span>${tr(title)}</span>${edit && list.length ? `<button class="link" data-action="prof-edit" data-f="badges">${tr('Changer')}</button>` : ''}</div>
    <div class="p-badges">${tiles}${empty}</div></div>`;
}
/** Haut de fiche commun : photo, nom, @pseudo et date, bio, objectif. p : { id, name, handle, bio, goal, per_week, line, me } */
export function heroHTML(p, avatar) {
  return `<div class="p-hero">
    ${p.me ? `<button class="p-ph-btn" data-action="prof-edit" data-f="photo" aria-label="${tr('Changer ma photo de profil')}">${avatar}<span class="cam">${ic('camera')}</span></button>` : `<span class="p-ph-btn">${avatar}</span>`}
    ${p.titled ? '' : p.tag ? `<div class="p-id"><h2 class="p-name">${esc(p.name)}</h2>${p.tag}</div>` : `<h2 class="p-name">${esc(p.name)}</h2>`}
    ${p.handle || p.line ? `<div class="p-handle">${[p.handle ? `@${esc(p.handle)}` : '', p.line || ''].filter(Boolean).join(' · ')}</div>` : ''}
    ${p.bio ? `<p class="p-bio">${esc(p.bio)}</p>` : p.me ? `<button class="link p-bio-add" data-action="prof-edit" data-f="bio">${tr('Ajoute quelques mots sur toi')}</button>` : ''}
    ${goalTags(p.goal, p.per_week)}
  </div>`;
}
/** Ce que les autres voient de moi (et l'aperçu). */
export function myPublicCard() {
  const st = S.settings, prof = cloudState().profile || {};
  return {
    id: cloudUser()?.id || 'me', name: st.name || prof.name || tr('Moi'), handle: prof.pub && prof.handle ? prof.handle : '',
    bio: st.bio || '', goal: st.showGoal ? profileOf().goal : '', per_week: st.showGoal ? +st.perWeek || 0 : 0,
    showcase: showcaseOf(st.showcase), since: prof.created_at || null,
  };
}

/* ---------- Modifier le profil ---------- */
export function openProfileEdit(focus = '') {
  const st = S.settings;
  UI.pe = { av: st.av === 'photo' && st.avPhoto ? 'photo' : st.av === 'lumi' ? 'lumi' : '', photo: st.avPhoto || '', newPhoto: false,
    showGoal: !!st.showGoal, showcase: showcaseOf(st.showcase), name: st.name || cloudState().profile?.name || '', bio: st.bio || '' };
  $('#sheet-title').textContent = tr('Modifier le profil');
  $('#sheet-body').innerHTML = profileEditHTML();
  showSheet();
  if (focus === 'photo') $('#av-file')?.click();
  if (focus === 'bio') setTimeout(() => $('#pe-bio')?.focus(), 350);
  if (focus === 'badges') setTimeout(() => $('#pe-badges')?.scrollIntoView({ block: 'center' }), 350);
}
function peAvatar(pe) {
  if (pe.av === 'photo' && pe.photo) return `<span class="am-av xl" style="background-image:url('${pe.photo}')" aria-hidden="true"></span>`;
  if (pe.av === 'lumi') return `<span class="am-av lumi xl" aria-hidden="true">${lumi('happy', 110)}</span>`;
  return `<span class="am-av me xl" aria-hidden="true">${esc(((pe.name || '?').trim()[0] || '?').toUpperCase())}</span>`;
}
/** v0.9.78 · « Ma vitrine » dans Modifier le profil : les 3 emplacements, dans l'ordre (toucher un badge le retire),
    puis les badges gagnés (toucher pour l'ajouter ; ceux déjà en vitrine portent leur numéro). */
export function peShowcaseHTML(pe, choices = showcaseChoices()) {
  const chosen = showcaseOf(pe.showcase).map((id) => BADGES.find((b) => b.id === id)).filter(Boolean);
  const slots = [0, 1, 2].map((i) => {
    const b = chosen[i];
    return b ? `<button class="slot" data-action="pe-badge" data-id="${b.id}" aria-label="${tr('Retirer {x} de ma vitrine', { x: esc(tr(b.name)) })}"><span class="bi">${ic(b.ic)}</span>${esc(tr(b.name))}<i class="slot-x" aria-hidden="true">${ic('x')}</i></button>`
      : `<div class="pick slot-empty" aria-hidden="true"><span class="bi">${ic('plus')}</span>${tr('Libre')}</div>`;
  }).join('');
  // v0.9.79 · beaucoup de badges : repliés à 6 (une rangée de 3 × 2), « Voir les N autres » déplie, « Replier » range
  // v0.9.80 · les badges de la vitrine d'abord (dans son ordre), puis les autres : toujours visibles même liste repliée
  const inShow = (b) => pe.showcase.indexOf(b.id);
  choices = [...choices.filter((b) => inShow(b) >= 0).sort((a, b) => inShow(a) - inShow(b)), ...choices.filter((b) => inShow(b) < 0)];
  const FOLD = 6, folded = choices.length > FOLD + 1 && !pe.allBadges;
  const shown = folded ? choices.slice(0, FOLD) : choices;
  const more = choices.length > FOLD + 1
    ? `<button class="plain block pe-more" data-action="pe-more" aria-expanded="${!folded}">${folded ? tr('Voir les {n} autres badges', { n: choices.length - FOLD }) : tr('Replier')}${ic('chevR', folded ? 'chev' : 'chev open')}</button>` : '';
  const grid = shown.map((b) => {
    const n = pe.showcase.indexOf(b.id);
    return `<button class="${n >= 0 ? 'sel' : ''}" data-action="pe-badge" data-id="${b.id}" aria-pressed="${n >= 0}"><span class="bi">${ic(b.ic)}</span>${esc(tr(b.name))}${n >= 0 ? `<i class="pe-n" aria-hidden="true">${n + 1}</i>` : ''}</button>`;
  }).join('');
  return `<div class="section-label" id="pe-badges">${tr('Ma vitrine')} · ${chosen.length}/3</div>
    <div class="card p-show pe-show"><div class="p-badges">${slots}</div>
      <p class="small muted pe-show-tip">${tr(chosen.length ? 'Touche un badge de ta vitrine pour le retirer.' : 'Choisis jusqu\'à 3 badges dans la liste : ils s\'affichent sur ton profil, dans cet ordre.')}</p></div>
    ${choices.length ? `<div class="section-label">${tr('Tes badges gagnés')} · ${choices.length}</div><div class="p-badges pe-grid">${grid}</div>${more}`
      : `<p class="small muted">${tr('Tes badges gagnés apparaîtront ici. Les badges de poids total soulevé restent privés.')}</p>`}`;
}
export function profileEditHTML(pe = UI.pe) {
  const G = GOALS[profileOf().goal] || GOALS.muscle, choices = showcaseChoices();
  const opt = (v, l) => `<button class="${pe.av === v ? 'tinted' : 'plain'} mini" data-action="pe-av" data-v="${v}" aria-pressed="${pe.av === v}">${l}</button>`;
  return `<div class="p-form">
    <div class="p-hero edit"><label class="p-ph-btn" aria-label="${tr('Choisir une photo')}">${peAvatar(pe)}<span class="cam">${ic('camera')}</span><input type="file" id="av-file" accept="image/*" hidden></label></div>
    <div class="p-choice">${opt('photo', tr(pe.photo ? 'Ma photo' : 'Photo'))}${opt('lumi', 'Lumi')}${opt('', tr('Initiale'))}</div>
    <label class="field"><span>${tr('Prénom ou pseudo')}</span><input id="pe-name" maxlength="20" autocomplete="nickname" value="${esc(pe.name)}"></label>
    <label class="field"><span>Bio <i class="p-count" id="pe-count">${pe.bio.length}/${BIO_MAX}</i></span><textarea id="pe-bio" maxlength="${BIO_MAX}" rows="3" placeholder="${tr('Ce que tu vises, ton sport, ta salle…')}">${esc(pe.bio)}</textarea></label>
    <label class="switch-row"><span><b>${tr('Montrer mon objectif')}</b><small>${tr('« {g} » et {n} séances par semaine', { g: esc(tr(G.name)), n: +S.settings.perWeek || 0 })}</small></span><input type="checkbox" class="switch" id="pe-goal" ${pe.showGoal ? 'checked' : ''}></label>
    ${peShowcaseHTML(pe, choices)}
    <p class="p-fine">${tr('Ta photo, ta bio et ta vitrine sont visibles par tes amis et tes clubs, et par les adultes inscrits si ton profil est public. Jamais ton poids, tes charges, tes repas ni ton cycle.')}</p>
    <button class="primary block" data-action="pe-save">${tr('Enregistrer')}</button>
  </div>`;
}
/** Garde ce qui est tapé avant de redessiner la fiche. */
function peKeep() {
  const pe = UI.pe; if (!pe) return;
  const n = $('#pe-name'), b = $('#pe-bio'), g = $('#pe-goal');
  if (n) pe.name = n.value; if (b) pe.bio = b.value; if (g) pe.showGoal = g.checked;
}
function peRedraw() { if (UI.pe?.crop) return; peKeep(); const y = $('#sheet-body')?.scrollTop; $('#sheet-body').innerHTML = profileEditHTML(); if (y) $('#sheet-body').scrollTop = y; }

export function onAvFile(t) {
  const f = t.files?.[0]; t.value = '';
  if (!f || !UI.pe) return;
  peKeep();
  // réduite d'abord (1600 px), puis recadrée par la personne
  compressPhoto(f, 1600, 0.9).then((src) => {
    const img = new Image();
    img.onload = () => { UI.pe.crop = { src, w: img.naturalWidth, h: img.naturalHeight, zoom: 1, x: null, y: null }; openCrop(); };
    img.onerror = () => toast(tr('Impossible de lire cette photo'));
    img.src = src;
  }).catch(() => toast(tr('Impossible de lire cette photo')));
}

/* ---------- Recadrage (v0.9.54) : glisser pour placer, pincer ou curseur pour zoomer ----------
   c : { w, h, zoom (1 à 4), x, y } ; x et y : coin haut gauche de l'image dans le cadre carré de côté B (px). */
export const CROP_MAX = 4;
export const cropScale = (c, B) => (B / Math.min(c.w, c.h)) * c.zoom;
/** Garde l'image sur tout le cadre (jamais de bord vide), centrée au départ. */
export function cropClamp(c, B) {
  c.zoom = Math.min(CROP_MAX, Math.max(1, +c.zoom || 1));
  const s = cropScale(c, B), W = c.w * s, H = c.h * s;
  if (c.x == null) c.x = (B - W) / 2;
  if (c.y == null) c.y = (B - H) / 2;
  c.x = Math.min(0, Math.max(B - W, c.x));
  c.y = Math.min(0, Math.max(B - H, c.y));
  return c;
}
/** Zoom autour d'un point du cadre (px, py) : ce point reste sous le doigt. */
export function cropZoomAt(c, B, zoom, px = B / 2, py = B / 2) {
  const s0 = cropScale(c, B);
  c.zoom = Math.min(CROP_MAX, Math.max(1, zoom));
  const k = cropScale(c, B) / s0;
  c.x = px - (px - c.x) * k; c.y = py - (py - c.y) * k;
  return cropClamp(c, B);
}
/** La partie de l'image d'origine qui est dans le cadre. */
export function cropRect(c, B) {
  const s = cropScale(c, B);
  return { sx: -c.x / s, sy: -c.y / s, size: B / s };
}
function cropHTML() {
  const c = UI.pe.crop;
  return `<div class="crop">
    <p class="small muted center">${tr('Fais glisser pour placer ta photo, pince ou utilise le curseur pour zoomer.')}</p>
    <div class="crop-box" id="crop-box"><img id="crop-img" src="${c.src}" alt="" draggable="false"><span class="crop-ring${UI.pe.square ? ' sq' : ''}" aria-hidden="true"></span></div>
    <label class="crop-zoom">${ic('minus')}<input type="range" id="crop-zoom" min="1" max="${CROP_MAX}" step="0.01" value="${c.zoom}" aria-label="Zoom">${ic('plus')}</label>
    <div class="p-edit"><button class="plain" data-action="crop-cancel">${tr('Annuler')}</button><button class="primary" data-action="crop-ok">${tr('Valider')}</button></div>
  </div>`;
}
const cropSize = () => $('#crop-box')?.clientWidth || 280;
function cropPaint() {
  const c = UI.pe?.crop, img = $('#crop-img');
  if (!c || !img) return;
  cropClamp(c, cropSize());
  const s = cropScale(c, cropSize());
  img.style.width = `${c.w}px`; img.style.height = `${c.h}px`;
  img.style.transform = `translate(${c.x}px, ${c.y}px) scale(${s})`;
  const z = $('#crop-zoom'); if (z && +z.value !== c.zoom) z.value = String(c.zoom);
}
function openCrop() {
  $('#sheet-title').textContent = tr('Recadrer');
  $('#sheet-body').innerHTML = cropHTML();
  const box = $('#crop-box');
  cropPaint();
  const pts = new Map<number, any>();
  let pinch = null;
  const local = (e) => { const r = box.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  box.addEventListener('pointerdown', (e) => {
    box.setPointerCapture?.(e.pointerId); pts.set(e.pointerId, local(e));
    if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), z: UI.pe.crop.zoom }; }
  });
  box.addEventListener('pointermove', (e) => {
    if (!pts.has(e.pointerId)) return;
    const c = UI.pe.crop, B = cropSize(), p = local(e), old = pts.get(e.pointerId);
    pts.set(e.pointerId, p);
    if (pts.size === 1) { c.x += p[0] - old[0]; c.y += p[1] - old[1]; cropClamp(c, B); }
    else if (pinch && pts.size === 2) {
      const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]);
      cropZoomAt(c, B, pinch.z * (d / Math.max(1, pinch.d)), (a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
    }
    cropPaint();
  });
  const up = (e) => { pts.delete(e.pointerId); if (pts.size < 2) pinch = null; };
  box.addEventListener('pointerup', up); box.addEventListener('pointercancel', up);
  box.addEventListener('wheel', (e) => { e.preventDefault(); const [px, py] = local(e); cropZoomAt(UI.pe.crop, cropSize(), UI.pe.crop.zoom * (e.deltaY < 0 ? 1.1 : 1 / 1.1), px, py); cropPaint(); }, { passive: false });
  $('#crop-zoom').addEventListener('input', (e) => { cropZoomAt(UI.pe.crop, cropSize(), +e.target.value); cropPaint(); });
}
/** Dessine la partie choisie en carré de 256 px. */
export function cropToJpeg(c, B, size = 256, q = 0.82) {
  return new Promise<string>((res, rej) => {
    const img = new Image();
    img.onload = () => {
      const r = cropRect(c, B), cv = document.createElement('canvas');
      cv.width = cv.height = size;
      cv.getContext('2d').drawImage(img, r.sx, r.sy, r.size, r.size, 0, 0, size, size);
      res(cv.toDataURL('image/jpeg', q));
    };
    img.onerror = () => rej(new Error('image'));
    img.src = c.src;
  });
}
function backToEdit() {
  UI.pe.crop = null;
  $('#sheet-title').textContent = tr('Modifier le profil');
  $('#sheet-body').innerHTML = profileEditHTML();
}

/** Les valeurs envoyées au serveur. */
export function profileArgs(st = S.settings, newPhoto = false) {
  return { p_name: cleanStr(st.name, 20), p_bio: st.bio || '', p_av: st.av || '', p_new_photo: !!newPhoto, p_show_goal: !!st.showGoal,
    p_goal: st.showGoal ? profileOf().goal || '' : '', p_per_week: st.showGoal ? Math.min(14, +st.perWeek || 0) : 0, p_showcase: showcaseOf(st.showcase) };
}
/** Envoie mon profil (et ma photo si elle est neuve). Renvoie la ligne du serveur. */
export async function pushProfile(st = S.settings) {
  const me = cloudUser()?.id;
  // v0.10.186 : jamais le profil des données d'un autre compte vers celui-ci
  if (!me || foreignData()) return null;
  const fresh = st.av === 'photo' && st.avPhoto && st.avPending;
  if (fresh) await cloudFetch(`/storage/v1/object/${AV_BUCKET}/${avPath(me)}`, { method: 'POST', raw: dataUrlBlob(st.avPhoto), headers: { 'Content-Type': 'image/jpeg', 'x-upsert': 'true' } });
  const p = await cloudRpc('set_profile_card', profileArgs(st, fresh));
  if (st.av !== 'photo') cloudFetch(`/storage/v1/object/${AV_BUCKET}`, { method: 'DELETE', body: { prefixes: [avPath(me)] } }).catch(() => {});
  st.avPending = false; st.profDirty = false; if (p) st.avV = +p.av_v || 0;
  const o = cloudState(); if (p) { o.profile = { ...(o.profile || {}), ...p }; cloudPut(o); }
  save();
  return p;
}
/** Compte neuf : sa fiche vide effaçait la bio, la photo et la vitrine remplies avant, sans compte. Celles d'ici partent, comme après « Enregistrer » (syncProfile). */
export function keepProfile(p) {
  const st = S.settings;
  if (foreignData() || p.bio || p.av || p.show_goal || p.showcase?.length || !(st.bio || st.av || st.showGoal || showcaseOf(st.showcase).length)) return;
  if (p.name) st.name = p.name;   // le pseudo, lui, vient d'être choisi pour ce compte
  st.profDirty = true; st.avPending = st.av === 'photo' && !!st.avPhoto; save();
}
/** Après un rafraîchissement : le compte fait foi, sauf si une modification d'ici attend d'être envoyée. */
export async function syncProfile(p) {
  const st = S.settings;
  if (!p || !cloudUser() || !('bio' in p) || foreignData()) return;
  if (st.profDirty) { await pushProfile().catch(() => {}); return; }
  let ch = false;
  const set = (k, v) => { if (JSON.stringify(st[k] ?? null) !== JSON.stringify(v ?? null)) { st[k] = v; ch = true; } };
  if (p.name) set('name', p.name);
  set('bio', p.bio || ''); set('av', p.av || ''); set('showGoal', !!p.show_goal); set('showcase', showcaseOf(p.showcase));
  if (p.av === 'photo' && (st.avV !== +p.av_v || !st.avPhoto)) {
    try {
      const b = await cloudFetch(`/storage/v1/object/authenticated/${AV_BUCKET}/${avPath(cloudUser().id)}`, { blob: true });
      st.avPhoto = await new Promise<string>((res) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.readAsDataURL(b); });
      st.avV = +p.av_v; ch = true;
    } catch (e) { /* plus tard */ }
  }
  if (p.av !== 'photo' && st.avPhoto) { st.avPhoto = ''; ch = true; }
  if (ch) save();
  // objectif montré : il suit le programme
  if (p.show_goal && (p.goal !== (profileOf().goal || '') || +p.per_week !== Math.min(14, +st.perWeek || 0))) pushProfile().catch(() => {});
}

/** Enregistre la fiche : d'abord le compte (s'il y en a un), puis ce téléphone.
    Renvoie 'ok', 'later' (gardé ici, envoyé plus tard) ou le message d'un refus (rien n'est gardé). */
export async function saveProfile(pe) {
  const name = cleanStr(pe.name, 20), bio = cleanStr(String(pe.bio || '').replace(/\s+/g, ' '), BIO_MAX);
  if (!name) return tr('Choisis un prénom ou un pseudo');
  const st = S.settings, photo = pe.av === 'photo' && pe.photo;
  const next = { ...st, name, bio, av: pe.av === 'photo' && !pe.photo ? '' : pe.av || '', avPhoto: photo ? pe.photo : '',
    avPending: !!photo && (!!pe.newPhoto || !!st.avPending), showGoal: !!pe.showGoal, showcase: showcaseOf(pe.showcase) };
  let later = false;
  if (cloudUser()) {
    try { await pushProfile(next); }
    catch (e) {
      if (e instanceof CloudError && e.status && e.status < 500) return e.code === 'bad_words' ? tr('Ton nom ou ta bio contient un mot refusé.') : cloudMsg(e);
      later = true;
    }
  }
  Object.assign(st, next, cloudUser() ? { profDirty: later, avPending: later ? next.avPending : false } : {});
  save();
  return later ? 'later' : 'ok';
}
export const ACTIONS_PROFILE = {
  'prof-edit': (el) => openProfileEdit(el?.dataset?.f || ''),
  'crop-cancel': () => (UI.pe?.back ? UI.pe.back() : backToEdit()),
  'crop-ok': async (el) => {
    el.disabled = true;
    try {
      if (UI.pe.done) { const pe = UI.pe; let src = await cropToJpeg(pe.crop, cropSize(), pe.size); if (src.length > 33e4) src = await cropToJpeg(pe.crop, cropSize(), pe.size, 0.6); pe.done(src); return; }   // photo d'un club (clublook.ts), 256 Ko au plus
      UI.pe.photo = await cropToJpeg(UI.pe.crop, cropSize()); UI.pe.av = 'photo'; UI.pe.newPhoto = true; backToEdit(); }
    catch (e) { el.disabled = false; toast(tr('Impossible de lire cette photo')); }
  },
  'prof-preview': () => openPreview(),
  'pe-av': (el) => {
    const v = el.dataset.v;
    if (v === 'photo' && !UI.pe.photo) { $('#av-file')?.click(); return; }
    peKeep(); UI.pe.av = v; peRedraw();
  },
  'pe-more': () => {
    if (!UI.pe) return;
    peKeep(); UI.pe.allBadges = !UI.pe.allBadges; unfold('[data-action="pe-more"]', peRedraw);
    if (!UI.pe.allBadges) $('#pe-badges')?.scrollIntoView?.({ block: 'start', behavior: smooth() });   // replié : on remonte à la vitrine
  },
  'pe-badge': (el) => {
    peKeep();
    const id = el.dataset.id, s = UI.pe.showcase;
    if (s.includes(id)) UI.pe.showcase = s.filter((x) => x !== id);
    else if (s.length >= 3) { toast(tr('3 badges au plus : retire-en un d\'abord')); return; }
    else UI.pe.showcase = [...s, id];
    peRedraw();
  },
  'pe-save': async (el) => {
    peKeep();
    el.disabled = true;
    const r = await saveProfile(UI.pe);
    if (r !== 'ok' && r !== 'later') { toast(r); el.disabled = false; return; }
    UI.pe = null; closeSheet(); render();
    toast(tr(r === 'later' ? 'Enregistré ici, envoyé dès que tu auras du réseau' : 'Profil enregistré'));
  },
};
/** Aperçu : ma fiche telle que mes amis la voient. */
export function previewHTML() {
  const p = myPublicCard();
  return `${heroHTML({ ...p, line: p.since ? tr('membre depuis {x}', { x: monthYear(p.since) }) : '' }, avatar(p.id, p.name, true, 'xl'))}
    ${showcaseHTML(p.showcase, 'Sa vitrine')}
    <p class="small muted center" style="margin:14px 8px">${ic('eye')} ${tr(p.handle ? 'C\'est ce que voient tes amis et tes clubs, et les adultes qui ouvrent ton profil public. Tes chiffres (séances, semaines, niveau) s\'affichent en dessous, comme aujourd\'hui.' : 'C\'est ce que voient tes amis et tes clubs. Tes chiffres (séances, semaines, niveau) s\'affichent en dessous, comme aujourd\'hui.')}</p>`;
}
export function openPreview() {
  $('#sheet-title').textContent = tr('Aperçu');
  $('#sheet-body').innerHTML = previewHTML();
  showSheet();
}
