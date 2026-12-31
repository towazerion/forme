import { cloudCache, cloudMsg, cloudPut, cloudRpc, cloudState, cloudUser } from './cloud.ts';
import { clubMembers, memberAv } from './clubs.ts';
import { dk, esc, fmtDate, tplById, UI } from './core.ts';
import { duoData } from './feedlife.ts';
import { andList, busy, nameOf, onlineSync } from './friends.ts';
import { pl, tr } from './i18n.ts';
import { hourTxt, meetFile, minOf, openMeet, past, whenTxt } from './meet.ts';
import { render } from './render.ts';
import { cleanStr } from './social.ts';
import { buzz, closeSheet, ic, toast } from './ui.ts';
/* Stedy · clubmeet.ts (v0.10.388) : le rendez-vous d'un club, « Je viens » ou non.
   Le serveur garde le nom de la séance, le jour et l'heure, et qui vient. Ni exercices, ni charges, ni lieu (l'app est ouverte dès 15 ans).
   Tant que ses tables n'existent pas (docs/rendez-vous-kit), cache.cmeets n'est pas une liste : rien ne s'affiche. */
const OVER = 2 * 36e5;
export interface ClubMeet { id: string; g: string; by: string; name: string; at: number; day: string; off: boolean; who: string[]; said?: boolean }
/** À venir, du plus proche au plus loin. Annulé : seulement pour qui venait. said : ma réponse, ou rien. */
export function clubMeets(gid = '', c = cloudCache(), me = cloudUser()?.id, now = Date.now()): ClubMeet[] {
  if (!me || !Array.isArray(c?.cmeets)) return [];
  const G = new Set<any>((c.guilds || []).map((g) => g.id)), inn = (g, u) => (c.gmembers || []).some((m) => m.guild_id === g && m.user_id === u);
  return c.cmeets.filter((m) => m && G.has(m.guild_id) && (!gid || m.guild_id === gid) && Date.parse(m.at) + OVER > now).map((m) => {
    const L = Array.isArray(m.club_goers) ? m.club_goers : [], at = Date.parse(m.at);
    return { id: String(m.id), g: m.guild_id, by: m.by_user, name: cleanStr(m.n, 40) || 'Séance', at, day: dk(new Date(at)), off: !!m.off, who: L.filter((x) => x.yes && (x.user_id === me || inn(m.guild_id, x.user_id))).map((x) => x.user_id), said: L.find((x) => x.user_id === me)?.yes };
  }).filter((m) => (m.off ? m.said === true && m.by !== me : m.who.length > 0)).sort((a, b) => a.at - b.at);
}
const names = (L: string[], c) => andList(L.map((u) => esc(nameOf(u, c))));
function whoTxt(m: ClubMeet, me, c) {
  const L = m.who.filter((u) => u !== me);
  if (m.said) return L.length ? tr('Tu y vas avec {x}', { x: names(L, c) }) : tr('Tu y vas. Personne d\'autre pour l\'instant.');
  return tr(pl(L.length) ? '{x} y vont' : '{x} y va', { x: names(L, c) });
}
function card(m: ClubMeet, g, ms, me, c) {
  const L = [...m.who].sort((a, b) => +(b === me) - +(a === me)).map((u) => ms.find((x) => x.id === u)).filter(Boolean), can = m.by === me || g.owner === me, d = ` data-id="${esc(m.id)}"`;
  return `<div class="card rdv-c"><div class="rdv-h"><span class="rdv-d" aria-hidden="true"><i>${fmtDate(m.day, { weekday: 'short' })}</i><b>${+m.day.slice(8)}</b></span><span class="grow"><b>${esc(tr(m.name))}</b><small>${m.off ? tr('Rendez-vous annulé') : whenTxt(m)}</small></span></div>
    ${m.off ? '' : `<div class="rdv-w">${L.slice(0, 4).map(memberAv).join('')}<span class="grow">${whoTxt(m, me, c)}</span></div>
    ${m.said ? `<div class="rdv-b"><button class="tinted with-ic" data-action="rdv-ics"${d}>${ic('calendar')}${tr('Mon agenda')}</button>${can && m.who.length < 2 ? '' : `<button class="tinted" data-action="rdv-no"${d}>${tr('Je ne viens plus')}</button>`}</div>` : `<button class="primary block big with-ic" data-action="rdv-yes"${d}>${ic('check')}${tr('Je viens')}</button>`}
    ${can ? `<button class="plain block mini" data-action="rdv-off"${d}>${tr('Annuler ce rendez-vous')}</button>` : ''}`}</div>`;
}
/** Page d'un club : les rendez-vous à venir, ou de quoi en proposer un. */
export function clubMeetHTML(g, c = cloudCache()) {
  if (!Array.isArray(c?.cmeets)) return '';
  const me = cloudUser()?.id, L = clubMeets(g.id), ms = clubMembers(g, c), live = L.filter((m) => !m.off).length;
  if (!L.length) return `<button class="card rdv-new" data-action="rdv-new" data-id="${esc(g.id)}">${ic('calendar')}<span class="grow"><b>${tr('S\'entraîner ensemble')}</b><small>${tr('Propose un jour et une heure au club')}</small></span>${ic('chevR', 'chev')}</button>`;
  return `<div class="ch-h2"><h2>${tr('Rendez-vous')}</h2>${live < 3 ? `<button class="plain" data-action="rdv-new" data-id="${esc(g.id)}">${tr('Proposer')}</button>` : ''}</div>${L.map((m) => card(m, g, ms, me, c)).join('')}`;
}
/** Ceux où je vais, sous les visages du fil. */
export const clubMeetLines = () => clubMeets().filter((m) => m.said && !m.off && m.at > Date.now()).slice(0, 2).map((m) => `<div class="meet-line">${ic('calendar')}<button class="grow" data-action="rdv-see" data-id="${esc(m.g)}">${tr('<b>{w}</b> · {s} avec « {c} »', { w: cap(whenTxt(m)), s: esc(tr(m.name)), c: esc(clubName(m.g)) })}</button><button class="tinted mini" data-action="rdv-ics" data-id="${esc(m.id)}">${tr('Mon agenda')}</button></div>`).join('');
export const clubMeetOn = (day: string) => { const m = clubMeets().find((x) => x.said && !x.off && x.day === day && x.at > Date.now()); return m ? tr('{h} avec {x}', { h: hourTxt(minOf(m.at)), x: esc(clubName(m.g)) }) : ''; };
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1), clubName = (id) => (cloudCache()?.guilds || []).find((g) => g.id === id)?.name || tr('Un club');
const one = (id) => clubMeets().find((m) => m.id === String(id));
async function say(el, yes: boolean) {
  const m = one(el.dataset.id), me = cloudUser()?.id; if (!m) { render(); return; }
  busy(el);
  try {
    await cloudRpc('club_meet_go', { p_id: +m.id, p_yes: yes });
    const o = cloudState(), r = (o.cache?.cmeets || []).find((x) => String(x.id) === m.id);
    if (r) { r.club_goers = [...(r.club_goers || []).filter((x) => x.user_id !== me), { user_id: me, yes }]; cloudPut(o); }
    if (yes) { buzz([30, 40, 60]); toast(tr('C\'est dit : {w}, avec {x}.', { w: whenTxt(m), x: clubName(m.g) }), () => meetFile({ ...m, u: m.g }, clubName(m.g)), tr('Mon agenda')); } else toast(tr('C\'est noté, tu ne viens pas'));
    render(); onlineSync(true).then(() => render());
  } catch (e) { busy(el, false); toast(cloudMsg(e)); if (['gone', 'not_allowed'].includes(e?.code)) onlineSync(true).then(() => render()); }
}
export const ACTIONS_CLUBMEET: Record<string, (el: any) => any> = {
  'rdv-new': (el) => openMeet('', el.dataset.id),
  'rdv-send': async (el) => {
    const M = UI.meet, t = tplById(M?.tpl); if (!t || !M.club || !M.day) return;
    if (past(M.day, M.min)) { toast(tr('Cette heure est déjà passée')); return; }
    const d = duoData(t); if (t.exercises?.length && !d.ex.length) { toast(tr('Cette séance ne se partage pas. Choisis-en une autre.')); return; }
    const [y, mo, j] = M.day.split('-').map(Number), at = new Date(y, mo - 1, j, Math.floor(M.min / 60), M.min % 60);
    busy(el);
    try { await cloudRpc('club_meet', { p_guild: M.club, p_n: d.n, p_at: at.toISOString() }); closeSheet(); buzz([30, 40, 60]); toast(tr('Proposé au club')); await onlineSync(true); render(); }
    catch (e) { busy(el, false); toast(e?.code === 'full' ? tr('Déjà trois rendez-vous à venir dans ce club') : cloudMsg(e)); }
  },
  'rdv-yes': (el) => say(el, true),
  'rdv-no': (el) => say(el, false),
  'rdv-off': async (el) => {
    const m = one(el.dataset.id); if (!m || !confirm(tr('Annuler ce rendez-vous pour tout le club ?'))) return;
    busy(el);
    try { await cloudRpc('club_meet_off', { p_id: +m.id }); toast(tr('Rendez-vous annulé')); await onlineSync(true); render(); } catch (e) { busy(el, false); toast(cloudMsg(e)); }
  },
  'rdv-ics': (el) => { const m = one(el.dataset.id); if (m) meetFile({ ...m, u: m.g }, clubName(m.g)); },
  'rdv-see': (el) => { UI.amisTab = 'clubs'; UI.club = el.dataset.id; render(true, 'fwd'); },
};
