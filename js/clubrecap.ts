import { openCard } from './cardsLazy.ts';
import { cloudCache, cloudState, cloudUser } from './cloud.ts';
import { clubColor, clubMembers, clubObj, clubWeek, colorVars, memberAv } from './clubs.ts';
import { UI, addDays, dk, esc, exName, fmtDate, weekStart } from './core.ts';
import { weekLeft } from './duo.ts';
import { getLang, pl, tr } from './i18n.ts';
import { goTo } from './main.ts';
import { cleanStr, feedNums, ordSfx } from './social.ts';
import { ic } from './ui.ts';

/* Stedy · clubrecap.ts (v0.10.380) : le bilan de la semaine d'un club, en tête du fil du lundi au mercredi.
   On ne dit que ce qui a été fait : qui a bouclé sa semaine, les records (le nom de l'exercice, jamais la charge), la séance qui a fait gagner. Personne n'est nommé pour ce qui manque.
   L'image à partager ne porte que le nom du club et ses totaux : aucun autre membre. */

const SESS = ['session', 'cardio'];
/** Ce qu'il y a à dire de la semaine finie d'un club, ou null. */
export function clubRecap(g, c = cloudCache(), me = cloudUser()?.id, today = dk()) {
  if (!g || !c || !me) return null;
  const ws = addDays(weekStart(today), -7), all = clubMembers(g, c, me, today), ms = all.filter((m) => m.w && (!m.from || m.from <= ws)), last = clubWeek(all, today).last;
  if (ms.length < 2 || last.done < 2 || ms.filter((m) => m.w.wk[1] > 0).length < 2) return null;
  const day = (e) => dk(new Date(e.created_at)), ids = new Map(ms.map((m) => [m.id, m]));
  const ev = (c.gfeed || []).filter((e) => SESS.includes(e.kind) && ids.has(e.user_id) && day(e) >= ws && day(e) < addDays(ws, 7)).sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)));
  const out = new Set<any>(Array.isArray(cloudState().blocked) ? cloudState().blocked : []);   // une personne bloquée compte dans le total, sans être nommée ni saluée
  const full = ms.filter((m) => !out.has(m.id) &&  m.w.wk[1] >= m.w.pw).sort((a, b) => b.w.wk[1] - a.w.wk[1] || a.name.localeCompare(b.name, 'fr')); if (full.length > 1 && full[0].me) [full[0], full[1]] = [full[1], full[0]];
  const recs = ms.filter((m) => !out.has(m.id)).map((m) => { const L = ev.filter((e) => e.user_id === m.id); return { m, n: L.reduce((t, e) => t + feedNums(e.data || {}).rec, 0), rn: [...new Set<string>(L.flatMap((e) => (Array.isArray(e.data?.rn) ? e.data.rn : [])).map((x) => cleanStr(x, 60)).filter(Boolean))] }; }).filter((x) => x.n > 0).sort((a, b) => b.n - a.n)[0] || null;
  // la séance qui a fait gagner : seulement si le fil les a toutes (sinon on désignerait la mauvaise)
  const k0 = last.ok && ev.length === last.done ? ev[last.goal - 1] : null, key = k0 && !out.has(k0.user_id) ? k0 : null;
  const cheer: any[] = [...new Map<any, any>(ev.filter((e) => e.user_id !== me && !out.has(e.user_id)).map((e) => [e.user_id, e])).values()], mine = new Set((c.cheers || []).filter((x) => x.from_user === me).map((x) => x.event_id));
  return { g, ws, ...last, full, recs, key: key ? { m: ids.get(key.user_id)!, day: day(key) } : null, can: cheer.length > 0, ids: cheer.filter((e) => !mine.has(e.id)).map((e) => e.id) };
}
/** Les bilans à montrer : du lundi au mercredi, deux clubs au plus. */
export const clubRecaps = (c = cloudCache(), today = dk()) => (weekLeft(today) < 5 ? [] : (c?.guilds || []).map((g) => clubRecap(g, c, undefined, today)).filter(Boolean).slice(0, 2));
export const recapTitle = (R) => (R.ok ? tr('Semaine gagnée') : tr('{n} séances ensemble', { n: R.done }));
function card(R) {
  const row = (m, t: string, s: string) => `<div class="cr-l">${memberAv(m)}<span class="grow"><b>${t}</b><small>${s}</small></span></div>`, x = (m) => esc(m.name);
  const f = R.full[0], n = R.full.length, wd = (k) => fmtDate(k, { weekday: 'long' });
  const rows = [
    f ? row(f, n > 1 ? tr(n > 2 ? '{x} et {n} autres ont bouclé leur semaine' : R.full[1].me ? '{x} et toi avez bouclé votre semaine' : '{x} et {y} ont bouclé leur semaine', { x: x(f), n: n - 1, y: x(R.full[1]) }) : f.me ? tr('Tu as bouclé ta semaine') : tr('{x} a bouclé sa semaine', { x: x(f) }), tr(pl(f.w.wk[1]) ? '{a} séances sur {b}' : '{a} séance sur {b}', { a: f.w.wk[1], b: f.w.pw })) : '',
    R.recs ? row(R.recs.m, `${x(R.recs.m)} · ${tr(pl(R.recs.n) ? '{n} records' : '{n} record', { n: R.recs.n })}`, esc(R.recs.rn.slice(0, 2).map((e) => tr(exName(e))).join(', '))) : '',
    R.key ? row(R.key.m, tr('{x} · la séance décisive', { x: x(R.key.m) }), tr('la {n}, {d}', { n: getLang() === 'en' ? `${R.goal}${ordSfx(R.goal)}` : `${R.goal}e`, d: wd(R.key.day) })) : '',
  ].join('');
  return `<div class="card cr" style="${colorVars(clubColor(R.g))}"><button class="cr-h" data-action="recap-club" data-id="${R.g.id}"><small>${esc(R.g.name)} · ${R.ok ? tr(pl(R.done) ? '{a} séances sur {b}' : '{a} séance sur {b}', { a: R.done, b: R.goal }) : tr('la semaine dernière')}</small><b>${recapTitle(R)}</b></button>
    <div class="cr-b">${rows}<div class="cr-f"><button class="primary with-ic grow" data-action="recap-share" data-id="${R.g.id}">${ic('share')}${tr('Partager')}</button>${R.can ? `<button class="cr-bravo${R.ids.length ? '' : ' on'}" ${R.ids.length ? `data-action="mv-all" data-ids="${R.ids.join(',')}"` : 'disabled'} aria-label="${tr(R.ids.length ? 'Bravo à tous' : 'C\'est envoyé')}">${ic('thumb')}</button>` : ''}</div></div></div>`;
}
export const clubRecapsHTML = (c = cloudCache(), today = dk()) => clubRecaps(c, today).map(card).join('');
export const ACTIONS_RECAP = {
  'recap-club': (el) => { UI.amisTab = 'clubs'; UI.club = el.dataset.id; UI.clFeed = false; goTo('friends', 'fwd'); },
  'recap-share': (el) => {
    const c = cloudCache(), R = clubRecap((c?.guilds || []).find((g) => g.id === el.dataset.id), c); if (!R) return;
    openCard('club', { name: R.g.name, color: clubColor(R.g), obj: clubObj(R.g), title: recapTitle(R), done: R.done, goal: R.goal, ok: R.ok, n: R.n, members: clubMembers(R.g, c).length, ws: R.ws }, tr('Partager la semaine'));
  },
};
