import { AV_COLORS, avatar } from './amis.ts';
import { cloudCache, cloudInvitePreview, cloudOn, cloudPut, cloudState, cloudUser } from './cloud.ts';
import { CLUB_MAX, clubMembers, confirmClubJoin, clubObj, colorVars, membersTxt } from './clubs.ts';
import { $, S, UI, daysBetween, dk, esc, nextTemplate, norm, tplById } from './core.ts';
import { slot3d } from './demo3d.ts';
import { friendsOnly, gateSkipHTML, isFriendCode, onlineInvite, openSignIn, syncGate } from './friends.ts';
import { pl, tr } from './i18n.ts';
import { againHid, madeHid, madePub } from './made.ts';
import { mamaAlert, mamaQuiet, mamaRestHero } from './mama.ts';
import { renderOnboard } from './main.ts';
import { obj3, objetOf } from './objets.ts';
import { tplMinutes } from './plan.ts';
import { qrSvg } from './qr.ts';
import { render } from './render.ts';
import { startSession } from './session.ts';
import { acceptTemplate, linkLess, templateLink, templateRows, zipLink } from './social.ts';
import { closeSheet, ic, showSheet, toast } from './ui.ts';

/* Stedy · guest.ts (v0.10.380) : faire venir quelqu'un, en un seul chemin.
   · « On la fait à deux ? » : un QR code avec la séance, qui invite et, si on le veut, son club.
   · Ce que voit l'invité avant tout : qui l'attend, la séance ou le club, un bouton. Sans compte.
   · Les questions de santé et d'âge restent AVANT sa première séance, comme pour tous (la présentation) ; ses charges viennent de son niveau.
   · À la fin de sa séance : la garder et rejoindre. Rien n'est demandé à personne avant ce geste.
   Le lien ne porte jamais de charge. Le code du club n'y est que dans « On la fait à deux ? », jamais dans une image ou un lien de séance partagés. */

const myCode = () => (cloudUser() ? cloudState().profile?.code || '' : '');
const min5 = (ex) => Math.max(5, Math.round(tplMinutes(ex) / 5) * 5);
export const GUEST_DAYS = 14;

/* ---------- Envoyer ---------- */
/** Ce qui se tait pour la santé dans une séance faite. */
export const hideOf = (s): string[] => (UI.summary?.id === s.id && Array.isArray(UI.summary?.hide) ? UI.summary.hide : againHid(s));
/** Le lien d'une séance faite : la séance de mon programme, avec mon code ami. null : cardio, séance effacée, rien à montrer. */
export function sessionLink(s) {
  // quelque chose se tait pour la santé : pas de lien vers la séance (l'ami comparerait avec le fil) ; l'invitation simple part à la place, comme pour un cardio ou une séance effacée
  const t = s && !s.cardio && !mamaQuiet() && !hideOf(s).length ? tplById(s.tplId) : null; if (!t || !templateRows(t).length || madeHid(t).length) return null;
  return { url: templateLink(t, myCode()), text: tr('Ma séance « {n} » sur Stedy : tu l\'essaies ?', { n: tr(madePub(t, madeHid(t), t)) }),
    note: tr('Le lien contient le nom de la séance et ses exercices (séries, reps, repos), jamais tes charges ni ton historique.') };
}
const pairClub = () => (myCode() ? (cloudCache()?.guilds || []).find((g) => clubMembers(g).length < CLUB_MAX) : null);
export function openPair(id = '') {
  const t = id ? tplById(id) : nextTemplate(); if (!t?.exercises?.length) return;
  if (!templateRows(t).length) { toast(tr('Cette séance ne se partage pas. Choisis-en une autre.')); return; }
  const g = pairClub(), on = !!g && UI.pairClub === true, url = templateLink(t, myCode(), on ? g.code : ''), qr = qrSvg(url), hid = madeHid(t), name = tr(madePub(t, hid, t)), ex = t.exercises.filter((x) => !hid.includes(x.name));
  UI.shareLink = { url, text: tr('On fait « {n} » ensemble ? Ouvre le lien, sans compte.', { n: name }) };
  // le lien compressé fait un code bien moins serré, donc plus facile à scanner
  zipLink(url).then((z) => { const svg = z && z.length < url.length ? qrSvg(z) : '', box = $('#sheet-body .pr-qr, #sheet-body .qr-slot'); if (svg && box && UI.shareLink?.url === url) box.outerHTML = `<div class="qr-box pr-qr">${svg}</div>`; });
  const go = !S.active && !mamaRestHero() && !mamaAlert(), send = navigator.share ? 'link-share' : 'link-copy';
  $('#sheet-title').textContent = tr('On la fait à deux ?');
  $('#sheet-body').innerHTML = `<p class="muted center pr-sub">${tr('Ton ami scanne le code. Rien à installer.')}</p>
    ${qr ? `<div class="qr-box pr-qr">${qr}</div>` : '<div class="qr-slot"></div>'}
    <div class="card pr-s"><span class="cl-em" style="${colorVars(AV_COLORS[1])}">${obj3(objetOf(t))}</span><span class="grow"><b>${esc(name)}</b><small>${tr(pl(ex.length) ? '{n} exercices' : '{n} exercice', { n: ex.length })} · ${tr('environ {n} min', { n: min5(ex) })}</small></span></div>
    ${g ? `<label class="switch-row pr-c"><span><b>${tr('L\'inviter aussi dans « {x} »', { x: esc(g.name) })}</b></span><input type="checkbox" class="switch" data-pair="club" ${on ? 'checked' : ''}></label>` : ''}
    ${go ? `<button class="primary block big with-ic" data-action="start" data-tpl="${t.id}">${ic('play')}${tr('Commencer')}</button>` : ''}
    <button class="${go ? 'tinted' : 'primary'} block with-ic" data-action="${send}">${ic(navigator.share ? 'share' : 'copy')}${tr(navigator.share ? 'Envoyer le lien' : 'Copier le lien')}</button>
    <p class="small muted center pr-n">${tr('Tes charges et ton historique ne partent jamais.')}${linkLess([t])}</p>`;
  UI.pairT = t.id; showSheet();
}

/* ---------- Ce que voit l'invité ---------- */
/** Qui invite et dans quel club, lus une fois (friends.ts › invitePreviewHTML lit au même endroit). */
export function landing(k: any) {
  const P = k.kind === 't' ? k.P : null, tpl = P?.program ? P.tpls[0] : P, prev = UI.invPrev?.key === `${k.kind}:${k.code}:${k.by}` ? UI.invPrev : null;
  const who = k.kind === 'f' || k.kind === 't' ? prev?.r?.name : prev?.by?.name, by = who ? `<p class="gl-by">${avatar(`f-${k.kind === 'c' ? k.by : k.code}`, who)}<span>` : '', end = who ? '</span></p>' : '';
  const alt = `<button class="plain block gate-alt" data-action="gate-old">${tr('J\'ai déjà un compte')}</button>`;
  if (P) {
    const ex = tpl.ex, n = ex.reduce((t, x) => t + x.sets, 0), k = P.program ? P.tpls.length : 0, fact = (a, b) => `<span><b>${a}</b><small>${b}</small></span>`;
    return `${who ? `${by}${tr('{x} t\'attend', { x: esc(who) })}${end}` : ''}<h2 class="gl-t" id="gate-title">${esc(P.program ? tr('Un programme pour toi') : tr(P.name))}</h2>
      <div class="gl-3d">${slot3d(ex[0].name)}</div>
      <div class="card gl-f">${k ? fact(k, tr(pl(k) ? 'séances' : 'séance')) : fact(ex.length, tr(pl(ex.length) ? 'exercices' : 'exercice'))}${fact(`${min5(ex)} min`, tr(k ? 'par séance' : 'environ'))}${k ? '' : fact(n, tr(pl(n) ? 'séries' : 'série'))}</div>
      <button class="primary block big with-ic" data-action="guest-go">${ic('play')}${tr('Commencer')}</button>
      <p class="small muted center gl-n">${tr('Quelques questions d\'abord, pour adapter la séance à toi. Sans compte.')}</p>${alt}`;
  }
  if (k.kind === 'c') {
    const g = prev?.r, col = AV_COLORS[Math.min(AV_COLORS.length - 1, Math.max(0, +g?.color || 0))];
    return `<span class="cl-em gl-em" style="${colorVars(col)}">${obj3(clubObj({ color: g?.color || 0, icon: g?.icon }))}</span>${who ? `${by}${tr('{x} t\'invite dans', { x: esc(who) })}${end}` : `<p class="gl-by"><span>${tr('Invitation dans le club')}</span></p>`}
      <h2 class="gl-t" id="gate-title">${esc(g?.name || tr('Un club'))}</h2>${g ? `<p class="muted gl-s">${membersTxt(+g.members || 0)}</p>` : ''}
      <button class="primary block big" data-action="gate-new">${tr('Rejoindre le club')}</button>
      <p class="small muted center gl-n">${tr('Les membres verront tes séances. Jamais tes charges, ton poids ni ton cycle.')}</p>${gateSkipHTML()}${alt}`;
  }
  return `<div class="gl-big">${avatar(`f-${k.code}`, who || '?')}</div><h2 class="gl-t" id="gate-title">${who ? tr('{x} t\'invite sur Stedy', { x: esc(who) }) : tr('Un ami t\'invite')}</h2>
    <p class="muted gl-s">${tr('Vous verrez vos séances, vous vous encouragerez, et vos semaines à deux commenceront.')}</p>
    <button class="primary block big" data-action="gate-new">${who ? tr('Rejoindre {x}', { x: esc(who) }) : tr('Rejoindre')}</button>
    <p class="small muted center gl-n">${tr('Gratuit. L\'app te prépare un programme à ton niveau.')}</p>${gateSkipHTML()}${alt}`;
}
/** La séance reçue porte qui l'envoie : on le retient sur ce téléphone, sans rien envoyer. */
export function noteGuest(P) {
  if (!P?.by || cloudUser() || !cloudOn()) return;
  const o = cloudState(), prev = UI.invPrev?.key === `t:${P.by}:` ? UI.invPrev.r?.name : '';
  o.guest = { c: P.by, g: P.club || '', n: prev || '', at: dk() }; cloudPut(o); fillGuest();
}
/** Déjà connecté : rejoindre l'ami ou son club reste un geste, sur la séance reçue. */
export function gotJoin(P) {
  const c = cloudCache(), me = cloudUser(); if (!me || !P.by || P.by === myCode()) return '';
  const club = P.club && !(c?.guilds || []).some((g) => g.code === P.club), known = friendsOnly(c).some((f) => f.code === P.by);
  return `${club ? `<button class="tinted block" data-action="tpl-club" style="margin-top:8px">${tr('L\'ajouter et rejoindre son club')}</button>` : ''}${!club && !known ? `<button class="tinted block" data-action="tpl-friend" style="margin-top:8px">${tr('Ajouter en ami')}</button>` : ''}`;
}
/** Le prénom et le club, pour la fin de séance ; hors ligne, on s'en passe. */
async function fillGuest() {
  const G = cloudState().guest; if (!G) return;
  const [f, g] = await Promise.all([G.n ? null : cloudInvitePreview('f', G.c).catch(() => null), G.g ? cloudInvitePreview('c', G.g).catch(() => null) : null]);
  const o = cloudState(); if (o.guest?.c !== G.c) return;
  Object.assign(o.guest, { n: G.n || String(f?.name || '').slice(0, 20), ...(g?.name ? { gn: String(g.name).slice(0, 40), gc: +g.color || 0, gi: String(g.icon || '').slice(0, 14), gm: +g.members || 0 } : {}) }); cloudPut(o);
}
export const guestOn = (today = dk()) => { const G = !cloudUser() && cloudOn() ? cloudState().guest : null; return G && daysBetween(G.at, today) <= GUEST_DAYS ? G : null; };
/** Fin de séance d'un invité sans compte. */
export function guestEnd() {
  const G = guestOn(), s = UI.summary; if (!G || !s) return '';
  const first = S.sessions.length === 1, club = !!G.g && !!G.gn;
  return `<div class="card gu-end"><div class="gu-av">${avatar('me', S.settings.name || tr('Toi'), true)}${avatar(`f-${G.c}`, G.n || '?')}</div><h2>${tr(first ? 'Première séance faite' : 'Séance faite')}</h2>
    <p class="muted">${G.n ? tr('Garde-la avec un compte, et suis tes séances avec {x}.', { x: esc(G.n) }) : tr('Garde-la avec un compte, et suis tes séances avec ton ami.')}</p>
    ${club ? `<div class="gu-c"><span class="cl-em" style="${colorVars(AV_COLORS[Math.min(AV_COLORS.length - 1, Math.max(0, G.gc | 0))])}">${obj3(clubObj({ color: G.gc | 0, icon: G.gi }))}</span><span class="grow"><b>${esc(G.gn)}</b><small>${G.n ? `${tr('{x} t\'y invite', { x: esc(G.n) })} · ` : ''}${membersTxt(G.gm | 0)}</small></span></div>` : ''}
    <button class="primary block" data-action="guest-join">${tr('Garder ma séance et rejoindre')}</button>
    <button class="plain block" data-action="guest-no">${tr('Plus tard')}</button><p class="small muted">${tr('Ton compte est gratuit. Sans lui, ta séance reste sur ce téléphone.')}</p></div>`;
}
/** « Commencer » sur une séance reçue : ajoutée à mes séances (une seule fois), puis lancée par le chemin de toutes les autres. */
function startGot() {
  const P = UI.incomingTpl; if (!P || P.program || S.active) return;
  const t = gotTpl(P);
  UI.incomingTpl = null; closeSheet(); if (t) startSession(t.id);
}
/** La séance reçue dans « Autres séances », une seule fois. */
function gotTpl(P) {
  const key = (L) => L.map((x) => norm(x.name)).join('|'); return S.templates.find((x) => (x as any).own === 'got' && key(x.exercises) === key(P.ex)) || acceptTemplate(P);
}
/** v0.10.380 : le lien reçu pendant la présentation survit à un rechargement. */
export const keepLink = (h: string) => { const o = cloudState(); if (h) o.pend = { h: String(h).slice(0, 12100), at: dk() }; else delete o.pend; cloudPut(o); };
export const keptLink = () => { const p = cloudState().pend; return p && daysBetween(p.at, dk()) <= GUEST_DAYS ? p.h : null; };
export const ACTIONS_GUEST = {
  'pair-open': (el) => { UI.pairClub = el?.dataset?.club === '1'; openPair(el?.dataset?.id || ''); },   // le club n'est coché d'avance que depuis « Inviter dans le club »
  'tpl-club': () => { const P = UI.incomingTpl; if (!P?.club) return; if (!P.program) gotTpl(P); UI.incomingTpl = null; confirmClubJoin(P.club); },
  'tpl-friend': (el) => { const P = UI.incomingTpl; if (!P?.by) return; el.disabled = true; onlineInvite(P.by); },
  'guest-go': () => { const o = cloudState(); o.skip = true; cloudPut(o); UI.gateOpen = false; UI.gate = null; syncGate(); if (!S.onboarded) UI.ob = UI.ob || 0; renderOnboard(); },
  'guest-join': () => { const o = cloudState(), G = o.guest; if (!G) return; if (isFriendCode(G.c)) o.invite = G.c; if (isFriendCode(G.g)) { o.clubInvite = G.g; o.clubInviter = G.c; } delete o.guest; cloudPut(o); UI.gate = { step: 'new' }; openSignIn(); render(); },
  'guest-no': () => { const o = cloudState(); delete o.guest; cloudPut(o); render(); },
  'tpl-now': () => startGot(),
};
export function pairChange(t) { if (t.dataset.pair === 'club') { UI.pairClub = t.checked; openPair(UI.pairT); } }
