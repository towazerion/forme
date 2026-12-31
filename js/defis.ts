import { WHO_MIN } from './consts.ts';
import { avatar, weeksOf } from './amis.ts';
import { careZones } from './care.ts';
import { cloudCache, cloudPut, cloudState, cloudUser } from './cloud.ts';
import { clubChallengeGoals, clubChallengeLock, clubMembers, clubWeek } from './clubs.ts';
import { $, S, UI, addDays, capacityOf, daysBetween, dk, esc, fmtDate, fromKey, weekStart } from './core.ts';
import { calm, trainedOn } from './duo.ts';
import { friendsOnly, idleDays } from './friends.ts';
import { LOC, pl, tr } from './i18n.ts';
import { obj3 } from './objets.ts';
import { profileOf } from './plan.ts';
import { weekLog } from './rank.ts';
import { render } from './render.ts';
import { addChallenge, challengeValue, chGoal, chPeriodTxt, chSpan, duelOn, duelStart, footKm, openChallenge, pickChallenge, social, spanTxt, toCh } from './social.ts';
import { closeSheet, ic, showSheet, toast } from './ui.ts';
/* Stedy · defis.ts (v0.10.401) : les défis proposés. Chacun a un nom, une règle en une phrase, des dates, et trois objectifs calculés pour la personne (ou le club).
   Un défi lancé garde son nom français (c.n) ; NAMES sert à le traduire à l'écran (social.ts › chName).
   Rien de nouveau n'est partagé : des séances, des semaines bouclées, des minutes ou des kilomètres, jamais les charges, le poids ni la santé. */

export interface Defi { k: string; n: string; sub: string; rule: string; ic: string; obj: string; c: string; t: string; s: string; e: string; g: number; L: number[]; team?: boolean; act?: string }
/** Distances à pied : le nom dit l'objectif. */
export const KM: [number, string][] = [[5, 'Cinq kilomètres pour commencer'], [10, 'Dix kilomètres en un mois'], [21.1, 'Le semi-marathon en morceaux'], [42.2, 'Le marathon en morceaux'], [100, 'Cent kilomètres en un mois']];
/** Pour un club : une vraie route, faite à plusieurs. */
export const ROUTES: [number, string][] = [[42.2, 'Un marathon à plusieurs'], [100, 'Cent kilomètres ensemble'], [225, 'De Paris à Lille à pied'], [465, 'De Paris à Lyon à pied'], [775, 'De Paris à Marseille à pied']];
export const NAMES = new Set(['Le mois complet', 'Les semaines pleines', 'La semaine cardio', 'Le week-end dehors', 'Deux semaines en équipe', 'Le mois du club', 'Une semaine, un point', 'Le mois cardio du club', ...KM.map((x) => x[1]), ...ROUTES.map((x) => x[1])]);

const uniq = (L: number[], lo = 1) => [...new Set(L.map((x) => Math.max(lo, x)))].sort((a, b) => a - b);
const near = (L: [number, string][], i: number) => L.slice(Math.max(0, Math.min(i - 1, L.length - 3)), Math.max(0, Math.min(i - 1, L.length - 3)) + 3).map((x) => x[0]);
/** Ce qui compte, dit une fois et partout pareil (fiche avant de lancer, défi ouvert). */
export function countTxt(t: string, team = false) {
  const a = { s: tr('Une séance par jour. Le sport noté compte comme pour ta série.'), w: tr('Une semaine compte quand toutes ses séances prévues sont faites.'), k: tr('Marche, course et randonnée, avec la distance mesurée ou notée.'),
    c: tr('Séances cardio et sports notés. Pas le yoga ni les travaux.'), p: tr('Chacun en % de son programme, 100 % au plus.'), l: tr('La force gagnée sur cet exercice, chacun par rapport à son niveau.'), v: tr('Le total soulevé (séries × reps × charge)') }[t] || '';
  return team && t !== 'p' ? `${a} ${tr('On additionne tout le monde.')}` : a;
}
/** Le nom d'un défi pour un objectif donné : une distance change de nom avec lui. */
export const defiName = (d: Defi, g = d.g) => (d.t === 'k' ? (d.team ? ROUTES : KM).find((x) => x[0] === g)?.[1] || d.n : d.n);

/** Les défis que je peux lancer aujourd'hui, à ma mesure. */
export function defis(today = dk()): Defi[] {
  const on = !!cloudUser(), per = S.settings.perWeek || 3, out: Defi[] = [], quiet = calm(today);
  // v0.10.276 · « à ton rythme » : le mien, pas celui du programme ; une de plus, pour avancer. v0.10.269 : ce qui est déjà fait, plus ce qui tient dans les jours restants, jamais plus que le programme
  const W4 = weekLog(today).filter((w) => w.we < today && w.status !== 'pause').slice(-4), real = W4.length >= 2 ? Math.min(per, Math.max(1, W4.reduce((n, w) => n + Math.min(w.n, per), 0) / W4.length)) : per, plus = real < per ? 1 : 0, d0 = fromKey(today), late = d0.getDate() >= 20;
  const s = dk(new Date(d0.getFullYear(), d0.getMonth() + (late ? 1 : 0), 1, 12)), e = dk(new Date(d0.getFullYear(), d0.getMonth() + (late ? 2 : 1), 0, 12)), did = late ? 0 : challengeValue({ t: 's', s, e: today }), rest = (late ? daysBetween(s, e) + 1 : daysBetween(today, e) + (trainedOn(today) ? 0 : 1)) / 7;
  const top = Math.round(per * rest), more = Math.max(1, Math.min(top, Math.round(real * rest) + plus)), most = Math.max(more, Math.min(top, Math.round(more * 1.5))), low = real < per * 0.6, legs = careZones(today).some((z) => ['hip', 'knee', 'ankle'].includes(z.z)), g = did + more, month = fromKey(s).toLocaleDateString(LOC(), { month: 'long' });
  out.push({ k: 'mois', n: 'Le mois complet', sub: did ? tr(pl(did) ? '{n} séances, {d} déjà faites' : '{n} séances, {d} déjà faite', { n: g, d: did }) : tr('{n} séances en {m}', { n: g, m: month }), rule: tr('Fais tes séances du mois, à ton rythme.'), ic: 'flag', obj: 'kettle', c: '#7a5cff', t: 's', s, e, g, L: uniq([did + Math.round(more * 0.7), g, did + most], did + 1) });
  const ds = duelStart(today), fr = on ? friendsOnly() : [];
  if (!quiet) out.push({ k: 'semaines', n: 'Les semaines pleines', sub: tr('{a} semaines bouclées sur {b}', { a: low ? 2 : 3, b: 4 }), rule: tr('Boucle toutes tes séances prévues, semaine après semaine.'), ic: 'calendar', obj: 'disques', c: '#e8590c', t: 'w', s: ds, e: addDays(ds, 27), g: low ? 2 : 3, L: low ? [1, 2, 3] : [2, 3, 4] });
  if (on) {
    const cc = cloudCache(), L = fr.map((f) => ({ w: weeksOf(f.sum, today), idle: idleDays(f, cc) ?? 99 })).filter((x) => x.w && x.idle <= 21).sort((x, y) => x.idle - y.idle).slice(0, 3), ms = addDays(weekStart(today), 7), me = addDays(ms, 13), all = 2 * (per + L.reduce((n, x) => n + x.w.pw, 0)), gt = Math.max(2, Math.round(0.8 * all));
    out.push({ k: 'equipe', n: 'Deux semaines en équipe', sub: L.length ? tr('{n} séances à vous tous, dès le {d}', { n: gt, d: fmtDate(ms, { day: 'numeric', month: 'short' }) }) : tr('Invite d\'abord quelqu\'un'), rule: tr('Les séances de tous font monter le même compteur.'), ic: 'users', obj: 'halteres', c: '#4c5fe0', t: 's', s: ms, e: me, g: gt, L: uniq([Math.round(0.65 * all), gt, all], 2), team: true, ...(L.length ? {} : { act: 'am-invite' }) });
  }
  if (!quiet) {
    // la distance part de ce que la personne fait déjà : jamais plus du double d'un mois ordinaire, dix kilomètres au plus pour qui commence (cinq en douceur). Hanche, genou ou cheville à ménager : pas de distance
    const km = footKm(addDays(today, -29), today), soft = capacityOf(profileOf()).gentle, i = Math.max(0, KM.reduce((b, x, j) => (x[0] <= Math.max(soft ? 5 : 10, km * (soft ? 1.3 : 1.6)) ? j : b), 0)), hi = KM.length - 1;
    const N = KM.slice(Math.max(0, i - 1), Math.min(hi, i + (soft && i ? 0 : 1)) + 1).map((x) => x[0]).filter((x) => x <= Math.max(soft ? 5 : 10, 2 * km));
    if (!legs) out.push({ k: 'km', n: KM[i]![1], sub: tr('{x} à pied en 30 jours', { x: chGoal({ t: 'k', g: KM[i]![0] }) }), rule: tr('Additionne tes sorties à pied jusqu\'à la distance.'), ic: 'steps', obj: 'course', c: '#2f9e44', t: 'k', s: today, e: addDays(today, 29), g: KM[i]![0], L: N });
    const wd = daysBetween(weekStart(today), today), sat = addDays(weekStart(today), 5);
    if (wd >= 3 && wd <= 5) out.push({ k: 'weekend', n: 'Le week-end dehors', sub: tr('60 min : marche, vélo, ce que tu veux'), rule: tr('Sors bouger samedi ou dimanche.'), ic: 'sun', obj: 'corde', c: '#0c8599', t: 'c', s: sat, e: addDays(sat, 1), g: 60, L: [30, 60, 90] });
    else { const cs = wd === 6 ? addDays(today, 1) : weekStart(today); out.push({ k: 'cardio', n: 'La semaine cardio', sub: tr(wd === 6 ? '{n} min, la semaine prochaine' : '{n} min, cette semaine', { n: WHO_MIN }), rule: tr('Atteins le repère santé de {n} minutes par semaine.', { n: WHO_MIN }), ic: 'heart', obj: 'velo', c: '#0c8599', t: 'c', s: cs, e: addDays(cs, 6), g: WHO_MIN, L: [90, WHO_MIN, 210] }); }
  }
  return out;
}
/** Les défis d'un club : un seul à la fois, tout le monde y est inscrit. */
export function clubDefis(g, today = dk()): Defi[] {
  const ms = clubMembers(g), n = Math.max(1, ms.filter((m) => m.w).length), k = clubChallengeGoals(clubWeek(ms), n, today), ds = duelStart(today), w = 4 * n, i = ROUTES.reduce((b, x, j) => (x[0] <= 20 * n ? j : b), 0), r = (x: number) => Math.max(1, Math.round(x));
  const c1 = Math.max(60, Math.round(k.c1 / 60) * 60), base = { ic: 'users', team: true }, days = chSpan(k.s, k.e);
  const all: Defi[] = [
    { ...base, k: 'c-mois', n: 'Le mois du club', sub: `${tr('{n} séances', { n: k.s1 })} ${days}`, rule: tr('Chaque séance de chacun fait monter le compteur du club.'), obj: 'halteres', c: '#4c5fe0', t: 's', s: k.s, e: k.e, g: k.s1, L: uniq([r(k.s1 * 0.8), k.s1, r(k.s1 * 1.15)]) },
    { ...base, k: 'c-semaines', n: 'Une semaine, un point', sub: tr(pl(r(w * 0.7)) ? '{n} points en 4 semaines' : '{n} point en 4 semaines', { n: r(w * 0.7) }), rule: tr('Qui boucle sa semaine rapporte un point, qu\'il ait deux séances prévues ou cinq.'), obj: 'disques', c: '#e8590c', t: 'w', s: ds, e: addDays(ds, 27), g: r(w * 0.7), L: uniq([r(w * 0.5), r(w * 0.7), r(w * 0.9)]) },
    { ...base, k: 'c-route', n: ROUTES[i]![1], sub: tr('{x} à pied en 30 jours', { x: chGoal({ t: 'k', g: ROUTES[i]![0] }) }), rule: tr('Additionnez vos sorties à pied, faites la route ensemble.'), obj: 'course', c: '#2f9e44', t: 'k', s: today, e: addDays(today, 29), g: ROUTES[i]![0], L: near(ROUTES, i).filter((x) => x <= 45 * n || x === ROUTES[i]![0]) },
    { ...base, k: 'c-cardio', n: 'Le mois cardio du club', sub: `${chGoal({ t: 'c', g: c1 })} ${days}`, rule: tr('Marche, vélo, sport : toutes les minutes de cardio s\'additionnent.'), obj: 'velo', c: '#0c8599', t: 'c', s: k.s, e: k.e, g: c1, L: uniq([r(c1 / 90) * 60, c1, r(c1 / 45) * 60]) },
  ];
  // qui est au calme ne lance pas de course au club ; la route demande d'être deux, et des jambes sans zone à ménager
  if (calm(today)) return all.slice(0, 1).map((d) => ({ ...d, L: d.L.filter((x) => x <= d.g) }));
  return all.filter((d) => d.k !== 'c-route' || (n > 1 && !careZones(today).some((z) => ['hip', 'knee', 'ankle'].includes(z.z))));
}
/** Déjà un défi de la même sorte sur ces dates : on l'ouvre au lieu d'en créer un deuxième. */
const running = (d: Defi, guild = '', today = dk()) => social().challenges.find((c) => c.mine && c.e >= today && c.t === d.t && c.s <= d.e && c.e >= d.s && !!c.team === !!d.team && (c.guild || '') === guild);

/* ---------- Écrans ---------- */
/** Tuiles de l'onglet Défis (un duel demande un ami). */
export function chTemplates(today = dk()) {
  const on = !!cloudUser(), fr = on ? friendsOnly() : [], ds = duelStart(today), tiles: any[] = [];
  if (on && !duelOn(ds, addDays(ds, 6), today)) tiles.push({ action: fr.length ? 'duel-new' : 'am-invite', ic: 'swords', obj: 'disques', c: '#ff4d6d', b: tr('Duel de la semaine'), sub: fr.length ? spanTxt(ds, addDays(ds, 6)) : tr('Invite d\'abord quelqu\'un') });
  for (const d of defis(today)) if (!running(d, '', today)) tiles.push({ action: d.act || 'df-open', data: d.act ? undefined : { k: d.k, t: d.t, g: d.g, s: d.s, e: d.e, ...(d.team ? { team: 1 } : {}) }, ic: d.ic, obj: d.obj, c: d.c, b: tr(d.n), sub: d.sub });
  return tiles.sort((a, b) => +(a.action === 'am-invite') - +(b.action === 'am-invite'));   // v0.10.297 : ce qui se lance tout de suite d'abord
}
const attrs = (d: any) => Object.entries<any>(d || {}).map(([k, v]) => `data-${k}="${esc(v)}"`).join(' ');
/** v0.10.367 : une image par défi, à faire glisser */
export function chTemplatesHTML(skip: any = null, first = '') {
  const f = cloudUser() ? friendsOnly()[0] : null, pic = (x) => (x.ic === 'swords' && f ? `<span class="ch-duo">${avatar(cloudUser()?.id, S.settings.name || '', true)}${avatar(f.id, f.name)}</span>` : obj3(x.obj));
  return `<div class="ch-car">${first}${chTemplates().filter((x) => !skip || x.data?.k !== skip.k).map((x) => `<button class="ch-tile" style="--c:${x.c}" data-action="${x.action}" ${attrs(x.data)}>${pic(x)}<b>${esc(x.b)}</b><small>${esc(x.sub)}</small></button>`).join('')}</div>`;
}
/** Ce que propose la grande carte quand rien n'est en cours : le mois à son rythme. */
export function chIdea() { const x = chTemplates().find((y) => y.ic === 'flag'); return x ? { ...x.data, id: '', n: 'Le mois complet', x: '', peers: {} } : null; }

const rowOf = (d: Defi, guild = '') => `<button class="df-row" data-action="${d.act || 'df-open'}" data-k="${d.k}"${guild ? ` data-id="${esc(guild)}"` : ''}><span class="df-o" style="--c:${d.c}">${obj3(d.obj)}</span><span class="grow"><b>${esc(tr(d.n))}</b><small>${esc(d.sub)}</small></span>${ic('chevR', 'chev')}</button>`;
/** Tous les défis, rangés : à plusieurs, régularité, cardio, puis « Sur mesure ». */
function openAll() {
  const L = defis(), pick = (...k: string[]) => L.filter((d) => k.includes(d.k)).map((d) => rowOf(d)).join(''), T = chTemplates().find((x) => x.ic === 'swords');
  const duel = T ? `<button class="df-row" data-action="${T.action}"><span class="df-o" style="--c:${T.c}">${ic('swords')}</span><span class="grow"><b>${esc(T.b)}</b><small>${esc(T.sub)}</small></span>${ic('chevR', 'chev')}</button>` : '', part = (t: string, h: string) => (h ? `<div class="section-label">${t}</div>${h}` : '');
  $('#sheet-title').textContent = tr('Tous les défis');
  $('#sheet-body').innerHTML = `<div class="df-all">${part(tr('Régularité'), pick('mois', 'semaines'))}${part(tr('Avec tes amis'), duel + pick('equipe'))}${part(tr('Bouger'), pick('km', 'cardio', 'weekend'))}</div>
    <button class="plain block with-ic" data-action="ch-new" style="margin-top:8px">${ic('plus')}${tr('Sur mesure')}</button>`;
  showSheet();
}
export function openClubDefis(g) {
  const at = clubChallengeLock(g); if (at) { toast(tr('Un défi du club est déjà en cours')); return; }
  $('#sheet-title').textContent = tr('Défi du club');
  $('#sheet-body').innerHTML = `<p class="small muted center" style="margin:2px 0 10px">${tr('Un seul à la fois. Tout le club y participe, chacun peut le quitter.')}</p><div class="df-all">${clubDefis(g).map((d) => rowOf(d, g.id)).join('')}</div>`;
  showSheet();
}
const guildOf = (id: string) => (cloudCache()?.guilds || []).find((g) => g.id === id);
const cur = () => { const u = UI.df; if (!u) return null; const g = u.id ? guildOf(u.id) : null; return (u.id ? g ? clubDefis(g) : [] : defis()).find((d) => d.k === u.k) || null; };
/** La fiche d'un défi, avant de le lancer : la règle, l'objectif, les dates, ce qui compte, qui le voit. */
function openDefi() {
  const d = cur(), u = UI.df; if (!d) { closeSheet(); return; }
  const g = d.L.includes(u.g) ? u.g : d.g, lab = (x: number) => tr(x < d.g ? 'Tranquille' : x > d.g ? 'Ambitieux' : 'Conseillé'), row = (i: string, a: string, b: string) => `<div class="df-f">${ic(i)}<span><small>${a}</small>${b}</span></div>`;
  u.g = g;
  const who = u.id ? tr('Le club : le total et la part de chacun.') : !cloudUser() ? tr('Toi seul, sauf si tu envoies le lien.') : friendsOnly().length ? tr('Tes amis, qui peuvent te rejoindre.') : tr('Toi seul, tant que tu n\'as pas d\'ami ici.');
  $('#sheet-title').textContent = tr(defiName(d, g));
  $('#sheet-body').innerHTML = `<div class="df-top"><span class="df-o big" style="--c:${d.c}">${obj3(d.obj)}</span><p>${esc(d.rule)}</p></div>
    <div class="df-l" role="radiogroup" aria-label="${tr('Ton objectif')}">${d.L.map((x) => `<button class="${x === g ? 'on' : ''}" role="radio" aria-checked="${x === g}" data-action="df-g" data-g="${x}"><b>${esc(chGoal({ t: d.t, g: x }))}</b><small>${lab(x)}</small></button>`).join('')}</div>
    <div class="card df-fs">${row('calendar', tr('Quand'), esc(cap(chPeriodTxt(d.s, d.e))))}${row('check', tr('Ce qui compte'), countTxt(d.t))}${row('users', tr('Qui le voit'), `${who} ${tr('Jamais tes charges ni ton poids.')}`)}</div>
    <button class="primary block big with-ic" data-action="df-go">${ic('flag')}${tr('Lancer le défi')}</button>
    <button class="plain block" data-action="df-other">${tr('Choisir un autre objectif')}</button>`;
  showSheet();
}
const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
/** Un défi du club se voit tout de suite sur sa page, sans attendre la prochaine synchronisation. */
export function clubChShown(c) {
  const o = cloudState(); if (!o.cache) return;
  o.cache.challenges = [{ id: c.id, owner: cloudUser()?.id, t: c.t, g: c.g, s: c.s, e: c.e, n: c.n, x: '', team: true, guild: c.guild, created_at: new Date().toISOString() }, ...(o.cache.challenges || [])]; cloudPut(o);
}
export const ACTIONS_DEFIS = {
  'df-all': () => openAll(),
  'df-open': (el) => { UI.df = { k: el.dataset.k, id: el.dataset.id || '', g: +el.dataset.g || 0 }; openDefi(); },
  'df-g': (el) => { if (!UI.df) return; UI.df.g = +el.dataset.g; openDefi(); },
  'df-other': () => { const d = cur(); if (d) pickChallenge(d.t, UI.df.g || d.g, d.s, d.e, '', !!d.team, UI.df.id || ''); },
  'df-go': () => {
    const d = cur(), u = UI.df; if (!d) return;
    const old = running(d, u.id); if (old) { toast(tr('Ce défi est déjà en cours')); if (!u.id) openChallenge(old.id); return; }
    if (u.id && clubChallengeLock(guildOf(u.id))) { toast(tr('Un défi du club est déjà en cours')); return; }
    const c = addChallenge(d.t, u.g, d.s, d.e, '', !!d.team, u.id, defiName(d, u.g));
    UI.df = null;
    if (u.id) { clubChShown(c); closeSheet(); render(); toast(tr('Défi lancé : tout le club y est inscrit')); return; }
    toCh(); render(); openChallenge(c.id); toast(tr('Défi créé'));
  },
};
