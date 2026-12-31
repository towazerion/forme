import { AV_COLORS } from './amis.ts';
import { cloudCreateGuild, cloudFetch, cloudGuildLook, cloudMsg, cloudRpc, cloudState, cloudUser, cloudCache } from './cloud.ts';
import { CLUB_ICONS, clubColor, clubObj, colorVars, openClubAfterJoin, openClubInvite } from './clubs.ts';
import { $, UI, esc } from './core.ts';
import { busy, onlineSync } from './friends.ts';
import { tr } from './i18n.ts';
import { obj3 } from './objets.ts';
import { dataUrlBlob } from './sync.ts';
import { render } from './render.ts';
import { buzz, closeSheet, ic, showSheet, toast } from './ui.ts';
/* Stedy · clublook.ts (v0.10.401) : l'allure d'un club. Une couleur, une icône (un objet 3D), ou une photo à la place. Le créateur choisit.
   La photo : espace privé « clubs », <club>/<photo>.jpg, carré de 512 px refait par le téléphone (la position et les autres informations cachées du fichier disparaissent).
   Lisible par les membres seulement : jamais sur une invitation, un lien ou une image partagée. Un membre peut la signaler ; elle disparaît alors chez lui.
   Chaque photo a son propre fichier : jamais remplacé, il ne peut pas être échangé après un signalement. */
export const CP_BUCKET = 'clubs', CP_SIZE = 512, CP_KEEP = 864e5;
const cpPath = (g: string, p: string) => `${g}/${p}.jpg`;
const okId = (g: any, p: any) => /^[0-9a-f-]{36}$/.test(String(g || '')) && /^[a-z0-9]{12}$/.test(String(p || ''));

/* ---------- Afficher ---------- */
/** L'emblème : l'objet du club, et sa photo par-dessus dès qu'elle est lue (hors ligne, retirée ou signalée : l'objet reste). */
export const clubArt = (g) => `${obj3(clubObj(g))}${okId(g?.id, g?.photo) && !(cloudState().blocked || []).includes(g.photo_by) ? `<i class="cl-ph" data-cp="${esc(g.id)}/${esc(g.photo)}"></i>` : ''}`;
export const clubEm = (g, cls = '') => `<span class="cl-em ${cls}" style="${colorVars(clubColor(g))}" aria-hidden="true">${clubArt(g)}</span>`;
const URLS = new Map<string, { at: number; p: Promise<string | null> }>(), CP_CACHE = 'forme-av-1';
const cpKey = (k: string) => `https://forme-av.local/club/${k}`;
/** Gardée un jour sur le téléphone, puis relue : une photo retirée ou cachée ne reste pas. */
async function fetchCp(k: string) {
  let c: Cache | null = null;
  try { c = await caches.open(CP_CACHE); const r = await c.match(cpKey(k)); if (r && Date.now() - +(r.headers.get('x-at') || 0) < CP_KEEP) return URL.createObjectURL(await r.blob()); } catch (e) { /* pas de cache */ }
  try {
    const b = await cloudFetch(`/storage/v1/object/authenticated/${CP_BUCKET}/${k}.jpg`, { blob: true });
    try { await c?.put(cpKey(k), new Response(b, { headers: { 'Content-Type': 'image/jpeg', 'x-at': String(Date.now()) } })); } catch (e) { /* tant pis */ }
    return URL.createObjectURL(b);
  } catch (e: any) {
    if (e?.status >= 400 && e.status < 500) { try { await c?.delete(cpKey(k)); } catch (x) { /* rien */ } return null; }   // refusée : plus rien ici non plus
    try { const r = await c?.match(cpKey(k)); if (r) return URL.createObjectURL(await r.blob()); } catch (x) { /* rien */ }   // hors ligne : la dernière connue
    return null;
  }
}
/** Sans réponse, on ne redemande pas à chaque affichage : dix minutes. Lue, elle sert un jour. */
function cpUrl(k: string) {
  const o = URLS.get(k); if (o && Date.now() - o.at < CP_KEEP) return o.p;
  const n = { at: Date.now(), p: fetchCp(k) }; URLS.set(k, n);
  n.p.then((u) => { if (!u) n.at = Date.now() - CP_KEEP + 6e5; });
  return n.p;
}
export function hydrateClubs(root: any) {
  for (const el of root.querySelectorAll('.cl-ph[data-cp]:not(.ready)')) { el.classList.add('ready'); cpUrl(el.dataset.cp).then((u) => { if (u) { el.style.backgroundImage = `url("${u}")`; el.classList.add('on'); } }); }
}
async function cpForget(k: string) { URLS.delete(k); try { await (await caches.open(CP_CACHE)).delete(cpKey(k)); } catch (e) { /* pas de cache */ } }
/** Compte fermé ou changé sur ce téléphone : les photos de clubs ne servent plus au suivant. */
export async function clubPhotosWipe() { URLS.clear(); try { const c = await caches.open(CP_CACHE); for (const r of await c.keys()) if (r.url.startsWith(cpKey(''))) await c.delete(r); } catch (e) { /* pas de cache */ } }

/** À chaque lecture des clubs : une photo changée, retirée, ou d'un club que j'ai quitté ne reste pas sur ce téléphone. */
export async function clubPhotosTidy(guilds) {
  const ok = new Set((guilds || []).filter((g) => g.photo && !(cloudState().blocked || []).includes(g.photo_by)).map((g) => `${g.id}/${g.photo}`));
  for (const k of [...URLS.keys()]) if (!ok.has(k)) URLS.delete(k);
  const c = await caches.open(CP_CACHE), base = cpKey(''); for (const r of await c.keys()) if (r.url.startsWith(base) && !ok.has(r.url.slice(base.length))) await c.delete(r);
}

/* ---------- Envoyer, retirer ---------- */
const newId = () => [...crypto.getRandomValues(new Uint8Array(12))].map((x) => 'abcdefghijklmnopqrstuvwxyz012345'[x & 31]).join('');
export const dropFile = (g: string, p: string) => cloudFetch(`/storage/v1/object/${CP_BUCKET}`, { method: 'DELETE', body: { prefixes: [cpPath(g, p)] } }).catch(() => {});
/** La photo part d'abord dans son fichier ; le club ne la montre qu'une fois envoyée. Un échec ne laisse rien derrière. */
export async function saveLook(gid: string, look: { color: number; icon: string; photo: string; src?: string }, was = '') {
  let ph = look.photo;
  if (look.src) {
    ph = newId();
    await cloudFetch(`/storage/v1/object/${CP_BUCKET}/${cpPath(gid, ph)}`, { method: 'POST', raw: dataUrlBlob(look.src), headers: { 'Content-Type': 'image/jpeg' } });
  }
  try { await cloudGuildLook(gid, look.color, look.icon, ph); } catch (e) { if (look.src) await dropFile(gid, ph); throw e; }
  if (was && was !== ph) { await dropFile(gid, was); await cpForget(`${gid}/${was}`); }
  return ph;
}
/** Le créateur s'en va : sa photo part avec lui. D'abord retirée du club, sinon le serveur refuse d'effacer un fichier affiché. */
export async function dropClubPhoto(g) { if (g && g.owner === cloudUser()?.id && okId(g.id, g.photo)) { await cloudGuildLook(g.id, Math.max(0, AV_COLORS.indexOf(clubColor(g))), g.icon || '', '').catch(() => {}); await dropFile(g.id, g.photo); await cpForget(`${g.id}/${g.photo}`); } }

/* ---------- Choisir ---------- */
const lookOf = () => UI.cl as { id: string; color: number; icon: string; photo: string; src: string; name: string };
const NOMS: Record<string, string> = { halteres: 'Haltères', kettle: 'Kettlebell', barre: 'Barre', disques: 'Disques', banc: 'Banc', poulie: 'Poulie', barrefixe: 'Barre fixe', corde: 'Corde à sauter', ballon: 'Ballon', velo: 'Vélo', course: 'Course', mobilite: 'Souplesse', chrono: 'Chrono', flamme: 'Flamme', maison: 'Maison' };
function preview() {
  const l = lookOf(), g = { id: l.id, color: l.color, icon: l.icon, photo: l.src ? '' : l.photo };
  return `<span class="cl-em gl-em" style="${colorVars(clubColor(g))}" aria-hidden="true">${clubArt(g)}${l.src ? `<i class="cl-ph ready on" style="background-image:url('${l.src}')"></i>` : ''}</span>`;
}
function choices() {
  const l = lookOf(), pic = !!(l.src || l.photo), now = clubObj(l);
  return `<div class="cl-lbl">${tr('Icône')}</div><div class="cl-ics" role="radiogroup" aria-label="${tr('Icône')}">${CLUB_ICONS.map((k) => `<button class="${!pic && k === now ? 'on' : ''}" role="radio" aria-checked="${!pic && k === now}" data-action="cl-icon" data-k="${k}" aria-label="${tr(NOMS[k]!)}">${obj3(k)}</button>`).join('')}</div>
    <div class="cl-lbl">${tr('Couleur')}</div><div class="cl-sw" role="radiogroup" aria-label="${tr('Couleur')}">${AV_COLORS.map((c, i) => `<button class="${i === l.color ? 'on' : ''}" style="${colorVars(c)}" data-action="cl-color" data-k="${i}" role="radio" aria-checked="${i === l.color}" aria-label="${tr('Couleur {n}', { n: i + 1 })}"></button>`).join('')}</div>
    ${pic ? `<div class="cl-pb"><button class="tinted with-ic" data-action="cl-photo">${ic('camera')}${tr('Changer la photo')}</button><button class="tinted" data-action="cl-nophoto">${tr('Retirer')}</button></div>` : `<button class="tinted block with-ic" data-action="cl-photo">${ic('camera')}${tr('Mettre une photo à la place')}</button>`}
    <p class="small muted center cl-pn">${tr('Seuls les membres du club voient la photo. Demande leur accord aux personnes qu\'on y voit.')}</p><input type="file" id="av-file" accept="image/*" hidden>`;
}
function draw() {
  const l = lookOf(); UI.pe = null;
  $('#sheet-title').textContent = l.id ? tr('Icône du club') : tr('Créer un club');
  $('#sheet-body').innerHTML = l.id ? `<div class="cl-pv">${preview()}</div>${choices()}<button class="primary block big" data-action="cl-save">${tr('Enregistrer')}</button>`
    : `<div class="cl-new"><div class="cl-pv">${preview()}</div><label class="grow"><span class="cl-lbl">${tr('Nom')}</span><input id="club-name" class="cl-field" maxlength="30" aria-label="${tr('Nom du club')}" placeholder="${tr('La team du soir')}" autocomplete="off" value="${esc(l.name)}"></label></div>${choices()}<button class="primary block big" data-action="club-create-go">${tr('Créer et inviter')}</button>`;
  showSheet();
}
const keep = () => { const n = $('#club-name'); if (n) lookOf().name = n.value; };
export function openCreate() { UI.cl = { id: '', color: Math.floor(Math.random() * AV_COLORS.length), icon: '', photo: '', src: '', name: '' }; draw(); setTimeout(() => $('#club-name')?.focus(), 250); }
const clubBy = (id) => (cloudCache()?.guilds || []).find((g) => g.id === id);

export const ACTIONS_CLUBLOOK = {
  'club-new': () => openCreate(),
  'club-look': (el) => { const g = clubBy(el.dataset.id); if (!g || g.owner !== cloudUser()?.id) return; UI.cl = { id: g.id, color: Math.max(0, AV_COLORS.indexOf(clubColor(g))), icon: g.icon || '', photo: g.photo || '', src: '', name: '' }; draw(); },
  'cl-icon': (el) => { keep(); Object.assign(lookOf(), { icon: el.dataset.k, photo: '', src: '' }); draw(); },
  // l'icône affichée reste la même quand on change de couleur (sans choix, elle suivait la couleur)
  'cl-color': (el) => { keep(); const l = lookOf(); if (!l.icon) l.icon = clubObj(l); l.color = +el.dataset.k; draw(); },
  'cl-nophoto': () => { keep(); Object.assign(lookOf(), { photo: '', src: '' }); draw(); },
  'cl-photo': () => { keep(); UI.pe = { square: 1, size: CP_SIZE, done: (src: string) => { lookOf().src = src; draw(); }, back: () => draw() }; $('#av-file')?.click(); },
  'cl-save': async (el) => {
    const l = lookOf(), g = clubBy(l.id); if (!g) return; busy(el);
    try { await saveLook(l.id, l, g.photo || ''); closeSheet(); await onlineSync(true); render(); toast(tr('Club mis à jour')); } catch (e) { toast(cloudMsg(e)); busy(el, false); }
  },
  'club-create-go': async (el) => {
    keep(); const l = lookOf(), name = l.name.trim();
    if ([...name].length < 3) { toast(tr('Un nom de 3 caractères au moins')); $('#club-name')?.focus(); return; }
    busy(el);
    try {
      const g = await cloudCreateGuild(name); let miss = false;
      if (l.icon || l.color || l.src) await saveLook(g.id, l).catch(() => { miss = true; });
      closeSheet(); buzz([30, 40, 60]); toast(miss ? tr('Club créé, sans son icône : réessaie dans ses réglages') : tr('Club créé'));
      await openClubAfterJoin(g); openClubInvite(clubBy(g.id) || g);
    } catch (e) { toast(cloudMsg(e)); busy(el, false); }
  },
  'club-photo-report': async (el) => {
    const g = clubBy(el.dataset.id); if (!g?.photo || !confirm(tr('Signaler la photo du club à l\'équipe de Stedy ? Tu ne la verras plus.'))) return;
    try { await cloudRpc('report_club_photo', { p_guild: g.id }); await cpForget(`${g.id}/${g.photo}`); closeSheet(); render(); toast(tr('Merci, c\'est signalé')); } catch (e) { toast(cloudMsg(e)); }
  },
};
