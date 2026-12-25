import { tr } from './i18n.ts';
import { blocksSec, cdPos, cdRaw, paceTxt, say } from './cardio.ts';
import { DU, MI, S, distT, save } from './core.ts';
/* Forme · gps.ts (v0.10.213) : la distance d'une marche, d'une course ou d'une sortie à vélo, mesurée par le téléphone.
   La position sert à additionner des mètres et rien d'autre : ni le tracé ni les points ne sont gardés, rien n'est envoyé.
   Une app web ne reçoit la position que l'écran allumé : pendant une veille, la distance reprend en ligne droite jusqu'au point
   suivant, si c'est plausible à la vitesse du sport.
   Module ES : il importe ce qu'il utilise des autres fichiers de js/ (point d'entrée : js/app.ts). */

export const GPS: { id: number | null; last: GpsAt | null; state: '' | 'wait' | 'ok' | 'weak' | 'denied'; unit: number; saved: number; at: number; on: any } = { id: null, last: null, state: '', unit: 0, saved: 0, at: 0, on: null };   // at : dernier point précis (v0.10.288)
/** Vitesse la plus haute crue pour chaque sport (m/s) : au-delà, c'est un saut du GPS ou un trajet en voiture. */
const VMAX = { walk: 3.5, run: 8, bike: 22 };
export const gpsAble = (act: string) => act in VMAX && typeof navigator !== 'undefined' && !!navigator.geolocation;
const rad = (x: number) => (x * Math.PI) / 180;
/** Distance entre deux points, en mètres (haversine). */
export function meters(a: { la: number; lo: number }, b: { la: number; lo: number }) {
  const h = Math.sin(rad(b.la - a.la) / 2) ** 2 + Math.cos(rad(a.la)) * Math.cos(rad(b.la)) * Math.sin(rad(b.lo - a.lo) / 2) ** 2;
  return 12742000 * Math.asin(Math.min(1, Math.sqrt(h)));
}
/* Le GPS tremble : additionner les points bruts comptait jusqu'à 2 km par demi-heure immobile, et 24 % de trop en marchant (v0.10.213).
   Chaque point est donc lissé (filtre de Kalman, selon sa précision et l'allure du sport), et la distance ne monte que par tronçons
   plus longs que l'imprécision, à une vitesse de déplacement réelle. Simulé : moins de 1 % d'écart en courant, 2 à 4 % en moins
   en marchant avec un signal moyen, moins de 50 m par demi-heure immobile en moyenne.
   v0.10.218 : un feu rouge ou une pause courte sort du temps du tronçon (sinon, trop lent, il était jeté : 5 à 17 % de moins en ville). */
const Q = { walk: 0.5, run: 1, bike: 2 }, ACC_MAX = 30, VMIN = 0.45, GAP = 3 * 3600, STEP = 4, STAY = 8, OFF_MAX = { walk: 40, run: 40, bike: 20 };
export interface GpsAt { la: number; lo: number; v: number; t: number; ala: number; alo: number; at: number; bad: number; rla: number; rlo: number; sla: number; slo: number; sat: number; off: number }
/** Un nouveau point : mètres à ajouter, et l'état suivant (position lissée, début du tronçon). */
export function gpsStep(st: GpsAt | null, p: { la: number; lo: number; t: number; acc: number }, act: string): { m: number; st: GpsAt | null } {
  if (!(p.acc > 0) || p.acc > ACC_MAX || !Number.isFinite(p.la + p.lo + p.t)) return { m: 0, st };
  const acc = Math.max(3, p.acc), fresh = { la: p.la, lo: p.lo, v: acc * acc, t: p.t, ala: p.la, alo: p.lo, at: p.t, bad: 0, rla: p.la, rlo: p.lo, sla: p.la, slo: p.lo, sat: p.t, off: 0 };
  if (!st) return { m: 0, st: fresh };
  const dt = (p.t - st.t) / 1000;
  if (dt <= 0) return { m: 0, st };
  if (dt > GAP) return { m: 0, st: fresh };   // téléphone endormi des heures : pas de ligne droite jusqu'ici
  // saut impossible à la vitesse du sport : ignoré ; s'il dure (10 points), on repart de là sans rien compter
  if (meters({ la: st.rla, lo: st.rlo }, p) > (VMAX[act] || 8) * dt + 3 * acc) return st.bad >= 9 ? { m: 0, st: fresh } : { m: 0, st: { ...st, bad: st.bad + 1 } };
  const v0 = st.v + dt * (Q[act] || 1) ** 2, k = v0 / (v0 + 2 * acc * acc);
  const n = { ...st, la: st.la + k * (p.la - st.la), lo: st.lo + k * (p.lo - st.lo), v: (1 - k) * v0, t: p.t, bad: 0, rla: p.la, rlo: p.lo };
  // à l'arrêt : le temps passé sur place au-delà de 8 s, dans la limite de 40 s par tronçon (20 s à vélo) (au-delà, c'est la position qui dérive)
  if (meters({ la: st.sla, lo: st.slo }, n) >= STEP) { n.off = Math.min(OFF_MAX[act] ?? 40, st.off + Math.max(0, (p.t - st.sat) / 1000 - STAY)); n.sla = n.la; n.slo = n.lo; n.sat = p.t; }
  const d = meters({ la: st.ala, lo: st.alo }, n);
  if (d < Math.max(10, 1.5 * acc)) return { m: 0, st: n };
  const ok = d / Math.max(1, (p.t - st.at) / 1000 - n.off) >= VMIN;   // plus lent que ça : c'est la position qui dérive
  return { m: ok ? d : 0, st: { ...n, ala: n.la, alo: n.lo, at: p.t, off: 0 } };
}
/** Le lissage a un peu de retard : à la pause ou à la fin, le bout de chemin jusqu'au dernier point s'ajoute. */
export function gpsRest(st: GpsAt | null) {
  if (!st) return 0;
  const d = meters({ la: st.ala, lo: st.alo }, { la: st.rla, lo: st.rlo }), s = (st.t - st.at) / 1000 - st.off;
  return d >= 10 && (s <= 0 || d / s >= VMIN) ? d : 0;
}
/** src : ce qui avance (séance cardio ou sortie libre), ou null quand c'est fini · onUnit : un kilomètre ou un mile de plus. */
export function gpsStart(act: string, src = () => (S.active?.kind === 'cardio' && !S.active.ended && (!S.active.run || cdPos(S.active) < blocksSec(S.active.blocks)) ? S.active : null), onUnit = (n: number) => say(tr(DU() === 'mi' ? 'Mile {n}' : 'Kilomètre {n}', { n }))) {
  if (GPS.id != null || !gpsAble(act)) return;
  GPS.last = null; GPS.state = 'wait'; GPS.at = Date.now(); GPS.unit = Math.floor((src()?.km || 0) / (DU() === 'mi' ? MI : 1));
  GPS.id = navigator.geolocation.watchPosition((pos) => {
    const a = src();
    if (!a) return gpsStop();
    GPS.on = a;
    const c = pos.coords, p = { la: c.latitude, lo: c.longitude, t: pos.timestamp || Date.now(), acc: c.accuracy };
    GPS.state = p.acc > ACC_MAX ? 'weak' : 'ok'; if (GPS.state === 'ok') GPS.at = Date.now();
    if (!a.run || a.run.pause) { a.km = (a.km || 0) + gpsRest(GPS.last) / 1000; GPS.last = null; return; }   // en pause, on ne compte rien
    const r = gpsStep(GPS.last, p, act); GPS.last = r.st;
    if (!r.m) return;
    a.km = (a.km || 0) + r.m / 1000;   // sans arrondi : arrondir à chaque point ajoutait 3 %
    const n = Math.floor(a.km / (DU() === 'mi' ? MI : 1));
    if (n > GPS.unit) { GPS.unit = n; onUnit(n); }
    if (Date.now() - GPS.saved > 10000) { GPS.saved = Date.now(); save(); }
  }, (e) => { if (e.code === 1) { GPS.state = 'denied'; stopWatch(); } else GPS.state = 'weak'; }, { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 });
}
function stopWatch() { if (GPS.id != null) try { navigator.geolocation.clearWatch(GPS.id); } catch (e) { /* ignoré */ } GPS.id = null; GPS.last = null; }
export function gpsStop() { if (GPS.on && GPS.last && !GPS.on.ended) GPS.on.km = (GPS.on.km || 0) + gpsRest(GPS.last) / 1000; GPS.on = null; stopWatch(); GPS.state = ''; }
/** La ligne affichée pendant la séance. */
export function gpsTxt(a, act: string) {
  if (GPS.state === 'denied') return tr('Position refusée : tu pourras taper la distance à la fin.');
  if (!a.km) return tr(GPS.state === 'weak' ? 'Signal GPS faible, il se précise dehors…' : 'Recherche du GPS…');
  // v0.10.288 : signal perdu depuis 45 s : l'allure s'effondrait à l'écran (16 min au kilomètre) au lieu de le dire. App rouverte ou pause : sans point de départ, rien ne se rattrape
  if (GPS.id != null && a.run && !a.run.pause && Date.now() - GPS.at > 45000) return `${distT(Math.round(a.km * 100) / 100)} · ${tr(GPS.last ? 'GPS perdu, ça se rattrape' : 'Recherche du GPS…')}`;
  const p = a.km >= 0.1 ? paceTxt(act, cdRaw(a), a.km) : '';
  return `${distT(Math.round(a.km * 100) / 100)}${p ? ` · ${p}` : ''}`;
}
