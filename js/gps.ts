import { tr } from './i18n.ts';
import { cdRaw, paceTxt, say } from './cardio.ts';
import { DU, MI, S, distT, save } from './core.ts';
/* Forme · gps.ts (v0.10.213) : la distance d'une marche, d'une course ou d'une sortie à vélo, mesurée par le téléphone.
   La position sert à additionner des mètres et rien d'autre : ni le tracé ni les points ne sont gardés, rien n'est envoyé.
   Une app web ne reçoit la position que l'écran allumé : pendant une veille, la distance reprend en ligne droite jusqu'au point
   suivant, si c'est plausible à la vitesse du sport.
   Module ES : il importe ce qu'il utilise des autres fichiers de js/ (point d'entrée : js/app.ts). */

export const GPS: { id: number | null; last: { la: number; lo: number; t: number; acc: number } | null; state: '' | 'wait' | 'ok' | 'weak' | 'denied'; unit: number; saved: number } = { id: null, last: null, state: '', unit: 0, saved: 0 };
/** Vitesse la plus haute crue pour chaque sport (m/s) : au-delà, c'est un saut du GPS ou un trajet en voiture. */
const VMAX = { walk: 3.5, run: 8, bike: 22 };
export const gpsAble = (act: string) => act in VMAX && typeof navigator !== 'undefined' && !!navigator.geolocation;
const rad = (x: number) => (x * Math.PI) / 180;
/** Distance entre deux points, en mètres (haversine). */
export function meters(a: { la: number; lo: number }, b: { la: number; lo: number }) {
  const h = Math.sin(rad(b.la - a.la) / 2) ** 2 + Math.cos(rad(a.la)) * Math.cos(rad(b.la)) * Math.sin(rad(b.lo - a.lo) / 2) ** 2;
  return 12742000 * Math.asin(Math.min(1, Math.sqrt(h)));
}
/** Un nouveau point : mètres à ajouter, et le point de référence suivant. Rien n'avance tant qu'on n'a pas bougé de plus que l'imprécision. */
export function gpsStep(last, p: { la: number; lo: number; t: number; acc: number }, act: string) {
  if (!(p.acc > 0) || p.acc > 40) return { m: 0, last };
  if (!last) return { m: 0, last: p };
  const d = meters(last, p), dt = (p.t - last.t) / 1000;
  if (dt <= 0) return { m: 0, last };
  if (d < Math.max(6, Math.min(20, (p.acc + last.acc) / 3))) return { m: 0, last };   // sur place : le point de départ reste le même
  if (d / dt > (VMAX[act] || 8)) return dt > 20 ? { m: 0, last: p } : { m: 0, last };   // saut : ignoré ; s'il dure, on repart de là
  return { m: d, last: p };
}
export function gpsStart(act: string) {
  if (GPS.id != null || !gpsAble(act)) return;
  GPS.last = null; GPS.state = 'wait'; GPS.unit = Math.floor((S.active?.km || 0) / (DU() === 'mi' ? MI : 1));
  GPS.id = navigator.geolocation.watchPosition((pos) => {
    const a = S.active;
    if (!a || a.kind !== 'cardio' || a.ended) return gpsStop();
    const c = pos.coords, p = { la: c.latitude, lo: c.longitude, t: pos.timestamp || Date.now(), acc: c.accuracy };
    GPS.state = p.acc > 40 ? 'weak' : 'ok';
    if (!a.run || a.run.pause) { GPS.last = null; return; }   // en pause, on ne compte rien
    const r = gpsStep(GPS.last, p, act); GPS.last = r.last;
    if (!r.m) return;
    a.km = (a.km || 0) + r.m / 1000;   // sans arrondi : arrondir à chaque point ajoutait 3 %
    const n = Math.floor(a.km / (DU() === 'mi' ? MI : 1));
    if (n > GPS.unit) { GPS.unit = n; say(tr(DU() === 'mi' ? 'Mile {n}' : 'Kilomètre {n}', { n })); }
    if (Date.now() - GPS.saved > 10000) { GPS.saved = Date.now(); save(); }
  }, (e) => { if (e.code === 1) { GPS.state = 'denied'; stopWatch(); } else GPS.state = 'weak'; }, { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 });
}
function stopWatch() { if (GPS.id != null) try { navigator.geolocation.clearWatch(GPS.id); } catch (e) { /* ignoré */ } GPS.id = null; GPS.last = null; }
export function gpsStop() { stopWatch(); GPS.state = ''; }
/** La ligne affichée pendant la séance. */
export function gpsTxt(a, act: string) {
  if (GPS.state === 'denied') return tr('Position refusée : tu pourras taper la distance à la fin.');
  if (!a.km) return tr(GPS.state === 'weak' ? 'Signal GPS faible, il se précise dehors…' : 'Recherche du GPS…');
  const p = a.km >= 0.1 ? paceTxt(act, cdRaw(a), a.km) : '';
  return `${distT(Math.round(a.km * 100) / 100)}${p ? ` · ${p}` : ''}`;
}
