import { WHO_MIN } from './consts.ts';
import { bestHeartWeek } from './cardio.ts';
import { cloudCache } from './cloud.ts';
import { MUSCLES, S, addDays, daysBetween, dk, esc, fmtDate, fromKey, groupOf, muscleBadge, muscleColor, round1, weekStart, z2 } from './core.ts';
import { repsOf, shortGroup, streak } from './session.ts';
import { social } from './social.ts';
import { ic } from './ui.ts';

/* Forme · stats.ts : chiffres d'activité (volume, séries par muscle, calendrier, mois, badges).
   Uniquement des calculs à partir des séances enregistrées : rien n'est stocké en plus.
   Module ES : il importe ce qu'il utilise des autres fichiers de js/ (point d'entrée : js/app.ts). */

export const counted = (r) => r.outcome && r.outcome !== 'skip';
/** Séries réellement faites dans une séance. */
export const sessionSets = (s) => s.results.filter(counted).reduce((n, r) => n + (r.sets || 0), 0);
/** Tonnage : séries × reps × charge, en kg. */
export const sessionVolume = (s) => Math.round(s.results.filter(counted).reduce((n, r) => n + (r.log?.length ? r.log.reduce((m, l) => m + Math.max(0, l.w || 0) * (l.l != null ? l.l + l.r : l.reps), 0) : r.w > 0 ? r.sets * repsOf(r) * r.w : 0), 0));   // séries notées une à une (mode avancé) : le vrai tonnage
export const sessionRecords = (s) => s.results.filter((r) => r.record).length;
export const fmtTons = (kgs) => (kgs >= 1000 ? `${String(round1(kgs / 1000)).replace('.', ',')} t` : `${kgs} kg`);

/* ---------- Séries par muscle sur 7 jours glissants ----------
   Repères courants en musculation : ~10 à 20 séries par semaine pour un gros muscle,
   ~6 à 12 pour un petit. En dessous, il progresse lentement ; au-dessus, il récupère mal. */
export const MUSCLE_RANGE = {
  'Pectoraux': [10, 20], 'Dos': [10, 20], 'Quadriceps': [8, 18], 'Ischios': [6, 14], 'Fessiers': [6, 16],
  'Épaules': [8, 16], 'Biceps': [6, 14], 'Triceps': [6, 14], 'Arr. d\'épaule': [4, 12], 'Abdos': [4, 12], 'Mollets': [6, 14],
};
export function muscleSets(from, to = dk()) {
  const out = {};
  for (const s of S.sessions) {
    if (s.date < from || s.date > to) continue;
    for (const r of s.results) {
      if (!counted(r)) continue;
      const g = groupOf(r.name);
      if (!g) continue;
      const k = shortGroup(g);
      out[k] = (out[k] || 0) + (r.sets || 0);
    }
  }
  return out;
}
/** Groupes travaillés par le programme (pour montrer aussi ceux à 0). */
export function programGroups() {
  const set = new Set<any>();
  for (const t of S.templates) if (t.rotation) for (const x of t.exercises) { const g = groupOf(x.name); if (g) set.add(shortGroup(g)); }
  return Object.keys(MUSCLE_RANGE).filter((k) => set.has(k));
}
export function muscleVolumeCard() {
  const from = addDays(dk(), -6);
  const sets = muscleSets(from);
  const groups = [...new Set<any>([...programGroups(), ...Object.keys(sets)])].filter((g) => MUSCLE_RANGE[g]);
  if (!groups.length) return '';
  const max = Math.max(22, ...groups.map((g) => sets[g] || 0));
  const row = (g) => {
    const n = sets[g] || 0, [lo, hi] = MUSCLE_RANGE[g];
    const st = n === 0 ? 'none' : n < lo ? 'low' : n > hi ? 'high' : 'ok';
    const full = Object.keys(MUSCLES).find((m) => shortGroup(m) === g);
    return `<div class="mv-row ${st}" style="--mc:${muscleColor(full)}">${muscleBadge(full, 26)}<span class="mv-name">${esc(g)}</span>
      <span class="mv-bar"><i class="mv-zone" style="left:${(lo / max) * 100}%;width:${((hi - lo) / max) * 100}%"></i><i class="mv-fill" style="width:${(n / max) * 100}%"></i></span>
      <b class="mv-n">${n}</b></div>`;
  };
  const low = groups.filter((g) => (sets[g] || 0) < MUSCLE_RANGE[g][0]);
  return `<div class="card">
    <div class="row between" style="margin-bottom:4px"><h2>Séries par muscle</h2><span class="small muted">7 derniers jours</span></div>
    <p class="small muted" style="margin-bottom:10px">La zone claire est la fourchette conseillée pour progresser.</p>
    ${groups.map(row).join('')}
    ${S.sessions.length >= 3 && low.length && low.length < groups.length ? `<div class="hint with-ic" style="margin-top:12px">${ic('info', 'blue')}<span>Un peu juste cette semaine : ${esc(low.slice(0, 3).join(', '))}.</span></div>` : ''}
  </div>`;
}

/* ---------- Calendrier d'activité (style « contributions ») ---------- */
export function activityGrid(weeks = 18) {
  const today = dk(), start = addDays(weekStart(today), -7 * (weeks - 1));
  const byDay = {}, idOf = {};
  for (const s of S.sessions) { byDay[s.date] = (byDay[s.date] || 0) + 1; idOf[s.date] = s.id; }
  const cols = [];
  for (let w = 0; w < weeks; w++) {
    const days = [];
    for (let d = 0; d < 7; d++) {
      const k = addDays(start, w * 7 + d);
      const n = byDay[k] || 0;
      const cls = `${k > today ? 'fut' : n ? (n > 1 ? 'l2' : 'l1') : ''}${k === today ? ' today' : ''}`;
      const tip = `${fmtDate(k, { weekday: 'long', day: 'numeric', month: 'long' })}${n ? ` · ${n} séance${n > 1 ? 's' : ''}` : ''}`;
      // un jour avec séance s'ouvre d'un geste sur son détail
      days.push(n ? `<i role="button" tabindex="0" class="${cls}" data-action="session-open" data-id="${idOf[k]}" aria-label="${tip}"></i>` : `<i class="${cls}" title="${tip}"></i>`);
    }
    const first = addDays(start, w * 7);
    const label = (w === 0 || first.slice(8) <= '07') && w < weeks - 2 ? fmtDate(first, { month: 'short' }).replace('.', '') : '';
    cols.push(`<div class="ag-col"><span class="ag-m">${label}</span>${days.join('')}</div>`);
  }
  return `<div class="ag" role="img" aria-label="Séances des ${weeks} dernières semaines">${cols.join('')}</div>`;
}
/** Semaines d'affilée à ton objectif : la série de js/session.ts (joker et pauses compris). */
export const weekStreak = () => streak().n;

/* ---------- Chiffres d'une période ---------- */
export function periodStats(from, to) {
  const ss = S.sessions.filter((s) => s.date >= from && s.date <= to);
  return {
    n: ss.length,
    min: Math.round(ss.reduce((t, s) => t + (s.duration || 0), 0) / 60),
    vol: ss.reduce((t, s) => t + sessionVolume(s), 0),
    sets: ss.reduce((t, s) => t + sessionSets(s), 0),
    rec: ss.reduce((t, s) => t + sessionRecords(s), 0),
  };
}
export const monthStart = (k = dk()) => `${k.slice(0, 7)}-01`;
export function monthCard() {
  const today = dk(), ms = monthStart(today);
  const prevStart = monthStart(addDays(ms, -1)), prevSame = addDays(prevStart, daysBetween(ms, today));
  const a = periodStats(ms, today), b = periodStats(prevStart, [prevSame, addDays(ms, -1)].sort()[0]);
  const delta = (x, y) => { if (!y) return ''; const p = Math.round(((x - y) / y) * 100); return p === 0 ? '<span class="muted">=</span>' : `<span class="${p > 0 ? 'up' : 'muted'}">${p > 0 ? '▲' : '▼'} ${Math.abs(p)} %</span>`; };
  const name = fromKey(today).toLocaleDateString('fr-FR', { month: 'long' });
  const total = S.sessions.length, allVol = S.sessions.reduce((t, s) => t + sessionVolume(s), 0);
  return `<div class="card">
    <div class="row between" style="margin-bottom:12px"><h2>${name[0].toUpperCase() + name.slice(1)}</h2><span class="small muted">vs ${fromKey(prevStart).toLocaleDateString('fr-FR', { month: 'long' })} à date</span></div>
    <div class="stats">
      <div class="stat"><b>${a.n}</b><span>séances ${delta(a.n, b.n)}</span></div>
      <div class="stat"><b>${a.min >= 60 ? `${Math.floor(a.min / 60)}<small>h</small>${z2(a.min % 60)}` : `${a.min}<small>min</small>`}</b><span>d'entraînement ${delta(a.min, b.min)}</span></div>
      <div class="stat good"><b>${fmtTons(a.vol).replace(/ (t|kg)$/, '<small>$1</small>')}</b><span>soulevés ${delta(a.vol, b.vol)}</span></div>
      <div class="stat ${a.rec ? 'good' : ''}"><b>${a.rec}</b><span>records</span></div>
    </div>
    ${total ? `<p class="small muted center" style="margin-top:12px">Depuis le début : ${total} séance${total > 1 ? 's' : ''} · ${fmtTons(allVol)} soulevés</p>` : ''}
    ${a.n ? `<button class="plain block with-ic" data-action="month-card" style="margin-top:6px">${ic('share')}Partager le bilan du mois</button>` : ''}
  </div>`;
}

/* ---------- Badges ----------
   Calculés à partir de l'historique (rien à stocker) ; ceux gagnés pendant une séance sont fêtés à la fin. */
export const BADGES = [
  { id: 's1', ic: 'zap', name: 'Premier pas', desc: 'Termine ta première séance', v: () => S.sessions.length, goal: 1 },
  { id: 's10', ic: 'dumbbell', name: 'Habitué', desc: '10 séances', v: () => S.sessions.length, goal: 10 },
  { id: 's25', ic: 'dumbbell', name: 'Pilier de la salle', desc: '25 séances', v: () => S.sessions.length, goal: 25 },
  { id: 's50', ic: 'dumbbell', name: 'Machine', desc: '50 séances', v: () => S.sessions.length, goal: 50 },
  { id: 's100', ic: 'trophy', name: 'Centurion', desc: '100 séances', v: () => S.sessions.length, goal: 100 },
  { id: 't10', ic: 'up', name: '10 tonnes', desc: '10 t soulevées au total', v: () => S.sessions.reduce((t, s) => t + sessionVolume(s), 0) / 1000, goal: 10 },
  { id: 't100', ic: 'up', name: '100 tonnes', desc: '100 t soulevées au total', v: () => S.sessions.reduce((t, s) => t + sessionVolume(s), 0) / 1000, goal: 100 },
  { id: 't500', ic: 'up', name: 'Demi-millier', desc: '500 t soulevées au total', v: () => S.sessions.reduce((t, s) => t + sessionVolume(s), 0) / 1000, goal: 500 },
  { id: 'r1', ic: 'trophy', name: 'Premier record', desc: 'Bats un record', v: () => S.sessions.reduce((t, s) => t + sessionRecords(s), 0), goal: 1 },
  { id: 'r25', ic: 'trophy', name: 'Chasseur', desc: '25 records battus', v: () => S.sessions.reduce((t, s) => t + sessionRecords(s), 0), goal: 25 },
  { id: 'w4', ic: 'flame', name: 'Un mois carré', desc: '4 semaines d\'affilée à ton objectif', v: () => weekStreak(), goal: 4 },
  { id: 'w12', ic: 'flame', name: 'Trimestre de fer', desc: '12 semaines d\'affilée à ton objectif', v: () => weekStreak(), goal: 12 },
  { id: 'big', ic: 'zap', name: 'Grosse séance', desc: '5 t soulevées en une séance', v: () => Math.max(0, ...S.sessions.map(sessionVolume)) / 1000, goal: 5 },
  { id: 'c1', ic: 'heart', name: 'Premier souffle', desc: 'Termine ta première séance de cardio', v: () => S.sessions.filter((s) => s.cardio).length, goal: 1 },
  { id: 'c10h', ic: 'heart', name: 'Dix heures de cardio', desc: '10 h de séances cardio au total', v: () => S.sessions.reduce((t, s) => t + (s.cardio ? s.duration || 0 : 0), 0) / 3600, goal: 10 },
  { id: 'who', ic: 'activity', name: 'Cœur en forme', desc: '150 min d\'effort soutenu en 7 jours (repère de l\'OMS)', v: () => bestHeartWeek(), goal: WHO_MIN },
  { id: 'ctop', ic: 'flag', name: 'Au sommet', desc: 'Valide le dernier palier d\'un parcours cardio', v: () => (S.sessions.some((s) => s.cardio?.next === 'top' || (s.cardio?.up && s.cardio.stage + 2 >= (s.cardio.n || 99))) ? 1 : 0), goal: 1 },
  { id: 'early', ic: 'sun', name: 'Lève-tôt', desc: 'Une séance finie avant 9 h', v: () => (S.sessions.some((s) => s.end && new Date(s.end).getHours() < 9) ? 1 : 0), goal: 1 },
  { id: 'inv3', ic: 'users', name: 'Recruteur', desc: '3 personnes inscrites avec ton lien d\'invitation', v: () => +(cloudCache()?.invited || 0), goal: 3 },
  { id: 'duel1', ic: 'swords', name: 'Duelliste', desc: 'Gagne un duel de la semaine', v: () => social().challenges.filter((c) => c.t === 'p' && c.done).length, goal: 1 },
  { id: 'night', ic: 'moon', name: 'Oiseau de nuit', desc: 'Une séance finie après 21 h', v: () => (S.sessions.some((s) => s.end && new Date(s.end).getHours() >= 21) ? 1 : 0), goal: 1 },
];
export const badgeDone = (b) => b.v() >= b.goal;
export const earnedBadges = () => BADGES.filter(badgeDone).map((b) => b.id);
export function badgesCard() {
  const done = BADGES.filter(badgeDone);
  // le prochain à débloquer : celui dont on est le plus proche
  const next = BADGES.filter((b) => !badgeDone(b)).map((b) => ({ b, p: Math.min(1, b.v() / b.goal) })).sort((x, y) => y.p - x.p)[0];
  return `<div class="card">
    <div class="row between" style="margin-bottom:12px"><h2>Badges</h2><span class="pill">${done.length} / ${BADGES.length}</span></div>
    <div class="badges">${BADGES.map((b) => `<div class="badge ${badgeDone(b) ? 'on' : ''}" title="${esc(b.desc)}"><span class="badge-ic">${ic(b.ic)}</span><span class="badge-name">${esc(b.name)}</span></div>`).join('')}</div>
    ${next ? `<div class="badge-next"><span class="small"><b>Prochain : ${esc(next.b.name)}</b> · ${esc(next.b.desc)}</span><span class="bar"><i style="width:${Math.round(next.p * 100)}%"></i></span></div>` : ''}
  </div>`;
}
