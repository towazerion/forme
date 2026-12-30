import { natif } from './natif.ts';
import { madeHid } from './made.ts';
import { LOC, getLang, tr } from './i18n.ts';
import { cloudCache, cloudMsg, cloudPut, cloudRpc, cloudState, cloudUser } from './cloud.ts';
import { $, S, UI, addDays, dk, esc, fmtDate, fromKey, nextTemplate, tplById, save, dayN, turnFirst } from './core.ts';
import { isCardio } from './cardio.ts';
import { clubMeetOn } from './clubmeet.ts';
import { dayPlan, upcoming } from './day.ts';
import { calm, trainedOn } from './duo.ts';
import { duoData, duoInvites, startNamed } from './feedlife.ts';
import { busy, friendsOnly, nameOf, onlineSync } from './friends.ts';
import { go } from './main.ts';
import { shareText } from './moves.ts';
import { render } from './render.ts';
import { startSession } from './session.ts';
import { appUrl, cleanStr, social } from './social.ts';
import { buzz, closeSheet, ic, showSheet, toast } from './ui.ts';

/* Stedy · meet.ts (v0.10.265) : se donner rendez-vous pour s'entraîner.
   Le serveur ne garde que le nom de la séance et ses exercices : le jour et l'heure s'écrivent donc dans le nom, sous une forme fixe et
   toujours en français (« Haut du corps · mar. 29 déc. 18 h »). Une ancienne version de l'app l'affiche telle quelle, lisible.
   Accepter, c'est renvoyer la même proposition. Pas de champ pour le lieu, exprès : l'app est ouverte dès 15 ans, ça se dit par message. */
const WD = ['dim', 'lun', 'mar', 'mer', 'jeu', 'ven', 'sam'];
const MO = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
const RE = /^(.*) · (?:lun|mar|mer|jeu|ven|sam|dim)\. (\d{1,2}) (janv\.|févr\.|mars|avr\.|mai|juin|juil\.|août|sept\.|oct\.|nov\.|déc\.) (\d{1,2}) h(?: (\d\d))?$/;
const OVER = 2 * 36e5;   // un rendez-vous reste affiché deux heures après son heure

/** Écrit le rendez-vous dans le nom envoyé. min : minutes depuis minuit. */
export const meetName = (name: string, day: string, min: number) => { const d = fromKey(day); return `${cleanStr(name, 38)} · ${WD[d.getDay()]}. ${d.getDate()} ${MO[d.getMonth()]} ${Math.floor(min / 60)} h${min % 60 ? ` ${String(min % 60).padStart(2, '0')}` : ''}`; };
/** Relit le nom : la séance et la date, la première qui tombe dans les huit jours après l'envoi. null : proposition sans date. */
export function meetRead(n: string, sent: string | number): { name: string; at: number; day: string } | null {
  const m = RE.exec(String(n || '')); if (!m) return null;
  const from = new Date(sent), dd = +m[2], mo = MO.indexOf(m[3]), hh = +m[4], mm = +(m[5] || 0); if (Number.isNaN(+from) || hh > 23 || mm > 59) return null;
  for (let i = -1; i <= 8; i++) { const d = new Date(from.getFullYear(), from.getMonth(), from.getDate() + i, hh, mm); if (d.getDate() === dd && d.getMonth() === mo) return { name: m[1], at: +d, day: dk(d) }; }
  return null;
}
/** Oui dit par message (propositions croisées) : rangé avec mes données, donc su par tous mes appareils. */
export const okd = (id) => !!social().meetOk?.[String(id)] || (cloudState().meetOk || []).includes(String(id));
/** v0.10.286 · « Je ne peux plus venir », message parti : ce rendez-vous quitte mes écrans (le serveur n'annule rien, l'autre l'apprend par le message). Reproposé ensuite à la même heure, il revient. */
export const meetCut = (n, u: string) => +(cloudState().cant?.[`${u}|${n.data?.n}`] || 0) >= Date.parse(n.created_at);
export const EARLY = 30 * 6e4;   // une séance finie moins d'une demi-heure avant l'heure dite compte pour le rendez-vous
export interface Meet { u: string; id: string; name: string; raw: string; at: number; day: string; ex: string[]; st: 'ask' | 'wait' | 'ok' }
/** Mes rendez-vous à venir, un par ami (le dernier proposé l'emporte) : ask = à moi de répondre, wait = j'attends, ok = c'est dit. */
export function meets(c = cloudCache(), me = cloudUser()?.id, now = Date.now(), every = false): Meet[] {   // every : aussi les autres jours déjà acceptés (une proposition pour samedi n'annule pas vendredi)
  if (!c || !me) return [];
  const out: Meet[] = [], all = (c.nudges || []).filter((n) => n.kind === 'duo').sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
  for (const f of friendsOnly(c)) {
    const L = all.filter((n) => ((n.from_user === me && n.to_user === f.id) || (n.from_user === f.id && n.to_user === me)) && !meetCut(n, f.id)), live = L.map((n) => ({ n, r: meetRead(n.data?.n, n.created_at) })).filter(({ r }) => r && r.at + OVER >= now);
    const add = ({ n, r }, only = false) => { const both = L.some((y) => y.from_user !== n.from_user && y.data?.n === n.data.n) || okd(n.id); if (both || !only) out.push({ u: f.id, id: String(n.id), ...r, raw: n.data.n, ex: Array.isArray(n.data?.ex) ? n.data.ex : [], st: both ? 'ok' : n.from_user === me ? 'wait' : 'ask' }); };
    if (!live.length) continue;
    add(live[0]);
    if (every) { const days = new Set([live[0].r.day]); for (const x of live) if (!days.has(x.r.day)) { days.add(x.r.day); add(x, true); } continue; }
    const auj = dk(new Date(now)), tod = live[0].r.day === auj ? null : live.find(({ r }) => r.day === auj); if (tod) add(tod, true);   // celui d'aujourd'hui, déjà dit, reste quand un autre jour est proposé
  }
  return out.sort((a, b) => a.at - b.at);
}
/** Propositions sans date, pour aujourd'hui (comme avant). */
export const looseInvites = (c = cloudCache(), me = cloudUser()?.id) => { const fr = new Set(friendsOnly(c).map((f) => f.id)); return trainedOn() ? [] : duoInvites(c, me).filter((n) => fr.has(n.from_user) && !meetRead(n.data?.n, n.created_at)); };   // d'un ami, et tant que je ne me suis pas entraîné aujourd'hui

export const hourTxt = (min: number) => new Date(2026, 0, 1, Math.floor(min / 60), min % 60).toLocaleTimeString(LOC(), { hour: 'numeric', minute: '2-digit' }).replace(/^(\d{1,2}):00$/, getLang() === 'fr' ? '$1 h' : '$1:00').replace(/^(\d{1,2}):(\d\d)$/, getLang() === 'fr' ? '$1 h $2' : '$1:$2').replace(/ /g, '\u00a0');
export const minOf = (at: number) => { const d = new Date(at); return d.getHours() * 60 + d.getMinutes(); };
/** « aujourd'hui à 18 h », « demain à 18 h », « mardi à 18 h 30 ». */
export const whenTxt = (m: { at: number; day: string }, today = dk()) => tr('{d} à {h}', { d: m.day === today ? tr('aujourd\'hui') : m.day === addDays(today, 1) ? tr('demain') : fmtDate(m.day, m.day > addDays(today, 6) ? { weekday: 'long', day: 'numeric', month: 'long' } : { weekday: 'long' }), h: hourTxt(minOf(m.at)) });

/** Heure proposée d'office : celle de mes rappels si je l'ai réglée, sinon l'heure habituelle de mes dernières séances. 18:00 jamais confirmé est la valeur d'office, pas un choix (choisir ses jours suffisait à l'imposer). */
export function usualMin() {
  const r: any = S.settings.remind, t = /^(\d\d):(\d\d)$/.exec(r?.picked && (r.sent || r.timeSet || r.time !== '18:00') ? r.time || '' : ''); if (t) return +t[1] * 60 + +t[2];
  const L = S.sessions.slice(-8).filter((s) => s.end && s.duration).map((s) => minOf(s.end - s.duration * 1000)).sort((a, b) => a - b);
  return L.length ? Math.min(22 * 60, Math.max(6 * 60, Math.round(L[L.length >> 1] / 30) * 30)) : 18 * 60;
}
export function openMeet(id: string, club = '') {   // club : pour tout un club (js/clubmeet.ts)
  const tpls = S.templates.filter((t) => !isCardio(t) && t.exercises.length); if (!tpls.length) { toast(tr('Crée d\'abord une séance')); return; }
  // « Je ne peux plus venir » mercredi : la feuille ne repropose pas mercredi d'office, à la même heure
  const cant: Record<string, any> = cloudState().cant || {}, off = new Set(Object.keys(cant).filter((k) => k.startsWith(`${id}|`)).map((k) => meetRead(k.slice(id.length + 1), +cant[k])?.day));
  const nx = nextTemplate(), up = calm() ? [] : upcoming(3), now = new Date(), first = up.map((x) => x.d).filter((d) => d <= addDays(dk(), 6) && !off.has(d)).find((d) => d > dk() || usualMin() > now.getHours() * 60 + now.getMinutes() + 30);
  UI.meet = { id, club, tpl: (tpls.find((t) => t.id === nx?.id) || tpls[0]).id, day: first || [1, 2, 3, 4, 5, 6].map((n) => addDays(dk(), n)).find((d) => !off.has(d)) || addDays(dk(), 1), min: usualMin() };
  paintMeet(); showSheet();
}
function paintMeet() {
  const M = UI.meet, x = nameOf(M.id), today = dk(), nx = nextTemplate(), tpls = turnFirst(S.templates).filter((t) => !isCardio(t) && t.exercises.length), show = [...tpls].sort((a, b) => +(b.id === nx?.id) - +(a.id === nx?.id));
  const day = (k) => (k === today ? tr('Aujourd\'hui') : k === addDays(today, 1) ? tr('Demain') : `${fmtDate(k, { weekday: 'short' })} ${dayN(k)}`);
  const chip = (on, act, v, l) => `<button class="chip ${on ? 'on' : ''}" data-action="${act}" data-v="${esc(v)}" aria-pressed="${on}">${l}</button>`;
  $('#sheet-title').textContent = M.club ? tr('S\'entraîner ensemble') : tr('S\'entraîner avec {x}', { x });
  $('#sheet-body').innerHTML = `<div class="plan-lab" style="margin-top:4px">${tr('La séance')}</div><div class="chips mt-chips">${show.slice(0, 5).map((t) => chip(t.id === M.tpl, 'meet-tpl', t.id, esc(tr(t.name)))).join('')}</div>
    <div class="plan-lab">${tr('Le jour')}</div><div class="chips mt-chips">${M.club ? '' : chip(!M.day, 'meet-day', '', tr('Quand tu veux'))}${[...Array(7)].map((_, i) => addDays(today, i)).map((k) => chip(k === M.day, 'meet-day', k, day(k))).join('')}</div>
    ${M.day ? `<div class="stepper-row"><button class="step-btn" data-action="meet-min" data-v="-30" aria-label="${tr('30 minutes plus tôt')}">${ic('minus')}</button><div class="portion-q"><b>${hourTxt(M.min)}</b></div><button class="step-btn" data-action="meet-min" data-v="30" aria-label="${tr('30 minutes plus tard')}">${ic('plus')}</button></div>` : ''}
    <button class="primary block big" data-action="${M.club ? 'rdv-send' : 'meet-send'}" style="margin-top:12px">${M.club ? tr('Proposer au club') : tr('Proposer à {x}', { x: esc(x) })}</button>
    <p class="small muted center" style="margin:10px 0 0">${M.club ? tr('Le club voit le nom de la séance, le jour, l\'heure et qui vient. Pour le lieu, voyez ça entre vous.') : tr('{x} reçoit la séance et ses exercices, jamais tes charges. Pour le lieu, voyez ça entre vous.', { x: esc(x) })}</p>`;
}
export const past = (day, min) => day === dk() && min <= new Date().getHours() * 60 + new Date().getMinutes();
async function send(el, id: string, data: { n: string; ex: string[] }) {
  busy(el);
  try {
    await cloudRpc('duo_invite', { p_other: id, p_data: data });
    // finalement je viens : la même heure renvoyée ne reste pas cachée chez moi
    const o = cloudState(); if (o.cant) delete o.cant[`${id}|${data.n}`];
    if (o.cache) { o.cache.nudges = [{ id: -Date.now(), from_user: cloudUser()?.id, to_user: id, kind: 'duo', data, created_at: new Date().toISOString() }, ...(o.cache.nudges || [])]; cloudPut(o); }
    buzz([30, 40, 60]); onlineSync(true).then(() => render()); return true;
  } catch (e) {
    busy(el, false);
    if (e.code === 'too_many') onlineSync(true).then(() => render());
    if (e.code === 'too_many') toast(tr('Déjà proposé aujourd\'hui'), () => shareText(tr('On s\'entraîne ensemble cette semaine ?')), tr('Lui écrire')); else toast(cloudMsg(e));
    return false;
  }
}
/** Un seul événement pour l'agenda du téléphone, rappel une heure avant : la seule alerte qui marche app fermée. */
export function meetIcs(m: { u: string; name: string; at: number }, now = new Date(), who = nameOf(m.u)) {
  const z = (n) => String(n).padStart(2, '0'), f = (d: Date) => `${d.getFullYear()}${z(d.getMonth() + 1)}${z(d.getDate())}T${z(d.getHours())}${z(d.getMinutes())}00`, c = (s) => String(s).replace(/([,;\\])/g, '\\$1').replace(/[\r\n]/g, ' ');
  const t = c(tr('{s} avec {x}', { s: tr(m.name), x: who }));
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Stedy//Rendez-vous//FR', 'CALSCALE:GREGORIAN', 'BEGIN:VEVENT', `UID:rdv-${m.at}-${m.u.slice(0, 8)}@forme`, `DTSTAMP:${now.toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '')}`,
    `DTSTART:${f(new Date(m.at))}`, 'DURATION:PT75M', `SUMMARY:${t}`, 'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${t}`, 'TRIGGER:-PT1H', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].map((l) => (l.length > 60 ? l.match(/.{1,60}/gu).join('\r\n ') : l)).join('\r\n') + '\r\n';
}
/** Je lui ai déjà envoyé une proposition depuis moins de 20 h : le serveur refuserait ma réponse, elle passe par un message. */
export const meetFull = (u: string, c = cloudCache(), me = cloudUser()?.id) => (c?.nudges || []).some((n) => n.kind === 'duo' && n.from_user === me && n.to_user === u && Date.now() - Date.parse(n.created_at) < 20 * 36e5);
/** Fiche d'un ami : le rendez-vous en cours avec cette personne. */
export function meetCard(id: string) {
  const m = meets().find((x) => x.u === id); if (!m) return '';
  const x = esc(nameOf(id));
  return `<div class="card meet-card"><span class="mv-ic">${ic('calendar')}</span><span class="grow"><b>${esc(tr(m.name))} · ${whenTxt(m)}</b><small>${m.st === 'ok' ? tr('C\'est dit, vous y allez à deux.') : m.st === 'wait' ? tr('Proposé. {x} n\'a pas encore répondu.', { x }) : tr('{x} te le propose.', { x })}</small></span>
    ${m.st === 'ask' ? `<button class="primary mini" data-action="meet-yes" data-id="${esc(m.id)}">${tr(meetFull(m.u) ? 'Lui dire oui' : 'Je viens')}</button>` : `<button class="tinted mini" data-action="${m.st === 'ok' ? 'meet-ics' : 'meet-tell'}" data-id="${esc(m.id)}">${tr(m.st === 'ok' ? 'Mon agenda' : 'Lui écrire')}</button>`}</div>${m.st === 'ok' && !(trainedOn(m.day) && m.at <= Date.now() + EARLY) ? `<button class="plain block meet-no" data-action="meet-cant" data-id="${esc(m.id)}">${tr('Je ne peux plus venir')}</button>` : ''}`;
}
/** Elle m'avait proposé une séance dans les 20 h d'avant : le serveur refuse sa réponse, elle a pu dire oui par message. */
const crossed = (m: Meet, c = cloudCache()) => { const L = (c?.nudges || []).filter((n) => n.kind === 'duo'), at = Date.parse(L.find((n) => String(n.id) === m.id)?.created_at || ''); return L.some((n) => { const d = at - Date.parse(n.created_at); return n.from_user === m.u && d >= 0 && d < 20 * 36e5; }); };
/** À venir (accepté, ou j'attends la réponse), sous les ronds de la semaine : avant, un rendez-vous accepté disparaissait jusqu'au jour même. */
export function meetLines() {
  return meets(undefined, undefined, undefined, true).filter((m) => (m.st === 'ok' || (m.st === 'wait' && !crossed(m))) && m.at > Date.now()).slice(0, 2).map((m) => `<div class="meet-line">${ic('calendar')}<button class="grow" data-action="fr-open" data-id="${esc(m.u)}">${m.st === 'ok' ? tr('<b>{w}</b> · {s} avec {x}', { w: cap(whenTxt(m)), s: esc(tr(m.name)), x: esc(nameOf(m.u)) }) : tr('Proposé à {x}, {w}. Pas encore de réponse.', { x: `<b>${esc(nameOf(m.u))}</b>`, w: whenTxt(m) })}</button><button class="tinted mini" data-action="${m.st === 'ok' ? 'meet-ics' : 'meet-tell'}" data-id="${esc(m.id)}">${tr(m.st === 'ok' ? 'Mon agenda' : 'Lui écrire')}</button></div>`).join('');
}
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
/** « 10 h avec Mehdi » : dans « Mes jours › À venir ». */
export const meetOn = (day) => { const m = meets(undefined, undefined, undefined, true).find((x) => x.st === 'ok' && x.day === day && x.at > Date.now()); return m ? tr('{h} avec {x}', { h: hourTxt(minOf(m.at)), x: esc(nameOf(m.u)) }) : clubMeetOn(day); };
/** Avions-nous dit oui tous les deux pour ce jour-là ? (les propositions restent un mois) */
export function metOn(id: string, day: string, c = cloudCache(), me = cloudUser()?.id) {
  const N = (c?.nudges || []).filter((n) => n.kind === 'duo' && ((n.from_user === me && n.to_user === id) || (n.from_user === id && n.to_user === me)) && !meetCut(n, id) && meetRead(n.data?.n, n.created_at)?.day === day);
  return N.some((n) => okd(n.id) || N.some((y) => y.from_user !== n.from_user && y.data?.n === n.data?.n));
}
/** Accueil, le jour même. */
export function meetToday() {
  const now = Date.now(), done = trainedOn(), T = meets().filter((x) => x.day === dk()), m = T.find((x) => x.st === 'ok' && (!done || x.at > now + EARLY));   // séance faite ce matin : le rendez-vous de ce soir tient toujours
  const bed = dayPlan()?.why === 'sick', w = done || bed ? null : T.find((x) => x.st === 'wait' && x.at > now && !crossed(x));
  if (!m && w) return `<div class="ch-line soc-line mv-line"><button class="grow mv-go" data-action="fr-open" data-id="${esc(w.u)}">${tr('{x} n\'a pas répondu pour {h}.', { h: hourTxt(minOf(w.at)), x: `<b>${esc(nameOf(w.u))}</b>` })}</button><button class="tinted mini" data-action="meet-tell" data-id="${esc(w.id)}">${tr('Lui écrire')}</button></div>`;
  if (!m) return '';
  return `<div class="ch-line soc-line mv-line"><button class="grow mv-go" data-action="fr-open" data-id="${esc(m.u)}">${tr('Aujourd\'hui à {h}, avec {x}', { h: hourTxt(minOf(m.at)), x: `<b>${esc(nameOf(m.u))}</b>` })}</button>${S.active || bed ? '' : `<button class="tinted mini" data-action="meet-go" data-id="${esc(m.id)}">${tr('Démarrer')}</button>`}</div>`;
}
const byId = (id) => meets(undefined, undefined, undefined, true).find((x) => x.id === String(id));
export const ACTIONS_MEET: Record<string, (el: any) => any> = {
  'meet-tpl': (el) => { UI.meet.tpl = el.dataset.v; buzz(6); paintMeet(); },
  'meet-day': (el) => { UI.meet.day = el.dataset.v; buzz(6); paintMeet(); },
  'meet-min': (el) => { const M = UI.meet; M.min = Math.min(23 * 60, Math.max(5 * 60, M.min + +el.dataset.v)); buzz(6); paintMeet(); },
  'meet-send': async (el) => {
    const M = UI.meet, t = tplById(M?.tpl); if (!t) return;
    if (M.day && past(M.day, M.min)) { toast(tr('Cette heure est déjà passée')); return; }
    const d = duoData(t), n = M.day ? meetName(d.n, M.day, M.min) : d.n, x = nameOf(M.id), at = M.day ? { at: +new Date(`${M.day}T${String(Math.floor(M.min / 60)).padStart(2, '0')}:${String(M.min % 60).padStart(2, '0')}:00`), day: M.day } : null;
    if (t.exercises?.length && !d.ex.length) { toast(tr('Cette séance ne se partage pas. Choisis-en une autre.')); return; }   // v0.10.314 : une invitation sans aucun exercice
    if (!(await send(el, M.id, { n, ex: d.ex }))) return;
    closeSheet(); render();
    toast(tr('Proposé à {x}. Ça l\'attend dans Stedy.', { x }), () => shareText(at ? tr('{s} {w}, tu viens ?', { s: tr(d.n), w: whenTxt(at) }) : tr('On fait « {s} » ensemble ?', { s: tr(d.n) }), appUrl()), tr('Prévenir'));
  },
  'meet-yes': async (el) => {
    const m = byId(el.dataset.id); if (!m) return;
    if (meetFull(m.u)) {   // proposition croisée : d'accord sur la sienne, dit par message, retenu ici
      if (!(await shareText(tr('C\'est bon pour « {s} » {w} !', { s: tr(m.name), w: whenTxt(m) })))) return;
      const o = social(); o.meetOk = { ...Object.fromEntries(Object.entries<any>(o.meetOk || {}).filter(([, d]) => d >= addDays(dk(), -15))), [m.id]: dk() }; save(); closeSheet(); render(); return;
    }
    if (!(await send(el, m.u, { n: m.raw, ex: m.ex }))) return;
    closeSheet(); render(); toast(tr('C\'est dit : {w}, avec {x}.', { w: whenTxt(m), x: nameOf(m.u) }), () => ics(m), tr('Mon agenda'));
  },
  'meet-cant': async (el) => {
    const m = byId(el.dataset.id); if (!m) return; const v = { s: tr(m.name), w: whenTxt(m) }, menu = !!(globalThis.navigator as any)?.share;
    if (!(await shareText(S.settings.profile?.sex === 'f' ? tr('Désolée, je ne peux plus pour « {s} » {w}. On trouve un autre jour ?', v) : tr('Désolé, je ne peux plus pour « {s} » {w}. On trouve un autre jour ?', v)))) return;   // pas parti : il reste
    const o = cloudState(), at = Math.max(Date.now(), ...(o.cache?.nudges || []).filter((n) => n.data?.n === m.raw).map((n) => Date.parse(n.created_at) || 0)) + 3e5;   // cinq minutes de marge : l'horloge du serveur n'est pas celle du téléphone
    o.cant = { ...Object.fromEntries(Object.entries<any>(o.cant || {}).filter(([, t]) => +t > Date.now() - 30 * 864e5)), [`${m.u}|${m.raw}`]: at }; cloudPut(o); closeSheet(); render();
    if (!menu) return;   // sans menu de partage, « Message copié » doit rester lisible
    if (meetFull(m.u) || calm()) toast(tr('Retiré de ton accueil')); else toast(tr('Retiré de ton accueil'), () => openMeet(m.u), tr('Proposer un jour'));
  },
  'meet-ics': (el) => { const m = byId(el.dataset.id); if (m) ics(m); },
  'meet-tell': (el) => { const m = byId(el.dataset.id); if (m) shareText(tr('{s} {w}, tu viens ?', { s: tr(m.name), w: whenTxt(m) })); },
  'meet-go': (el) => { const m = byId(el.dataset.id); if (!m) return; if (S.active) { toast(tr('Termine d\'abord ta séance en cours')); return; } const mine = turnFirst(S.templates).find((t) => !isCardio(t) && t.exercises.length && (cleanStr(t.name, 38) === m.name || (madeHid(t).length > 0 && cleanStr(duoData(t).n, 38) === m.name && String(duoData(t).ex) === String(m.ex))));   // la séance est dans mon programme : elle, avec mes séries, pas une copie
    if (mine) { startSession(mine.id); go('home'); } else if (startNamed(m.name, m.ex)) go('home'); },
};
const ics = (m) => meetFile(m);
export function meetFile(m, who?: string) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([meetIcs(m, undefined, who)], { type: 'text/calendar;charset=utf-8' })); a.download = 'stedy-rendez-vous.ics'; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000); if (!natif) toast(tr('Ouvre le fichier : ton agenda ajoute le rendez-vous'));
}
