import { czKeep, sessionItem, settleItems } from './session.ts';
import { cdHurts, cdPlan } from './cardio.ts';
import { gearNow } from './away.ts';
import { redoDay } from './comeback.ts';
import { tr } from './i18n.ts';
import { $, CATALOG, autoPick, JOINT, S, SWAP_RESET, UI, addDays, bodySvg, capacityOf, catalogOf, daysBetween, dk, equipSet, esc, exerciseSetup, fits, fmtDate, fold, groupOf, lvOf, norm, save } from './core.ts';
import { cueOf, isMinor, profileOf } from './plan.ts';
import { dayPlan } from './day.ts';
import { LIB } from './library.ts';
import { lost, mamaFlag, mamaMode, postEarly, postInfo } from './mama.ts';
import { pauseSet } from './rank.ts';
import { render } from './render.ts';
import { buzz, closeSheet, ic, showSheet, toast, T, stopTimer } from './ui.ts';
/* =========================================================
   v0.9.44 · Ménager une zone et suivre une maladie (piste 2.1 de la feuille de route)
   · Blessure ou douleur localisée : on touche la zone sur la silhouette et on choisit pour combien de temps.
     Pendant ce temps, chaque séance remplace les exercices qui la sollicitent fort (même muscle, sans la zone),
     les retire s'il n'existe rien d'équivalent, et garde ceux qui la sollicitent un peu avec un repère :
     une gêne jusqu'à 3 sur 10, qui ne s'aggrave ni pendant ni le lendemain, est acceptable.
   · Malade : « au-dessus du cou » (séance douce possible) ou « tout le corps » (repos, pas de séance proposée).
     La série se met en pause toute seule. Au bout de quelques jours sans mieux, l'app invite à consulter.
     « Je vais mieux » : deux séances allégées (une série de moins, charges à 90 %) avant de reprendre.
   · Données de santé : elles restent sur ce téléphone (LOCAL_ONLY, js/sync.ts), jamais partagées ;
     la séance faite n'en dit rien.
   ========================================================= */

/** Les zones, avec leur repère sur la silhouette de face (moitié gauche ; la droite est son reflet). */
export const ZONES = {
  neck: { n: 'Cou', de: 'le cou', p: [50, 30], mid: true },   // v0.10.318
  shoulder: { n: 'Épaule', de: "l'épaule", p: [30, 44] },
  elbow: { n: 'Coude', de: 'le coude', p: [21.5, 81] },
  wrist: { n: 'Poignet', de: 'le poignet', p: [16.5, 113] },
  lowback: { n: 'Bas du dos', de: 'le bas du dos', p: [50, 92], mid: true },
  hip: { n: 'Hanche', de: 'la hanche', p: [32, 104] },
  knee: { n: 'Genou', de: 'le genou', p: [39, 155] },
  ankle: { n: 'Cheville', de: 'la cheville', p: [38.5, 198] },
};
// v0.10.173 : un objet incomplet (vieille sauvegarde : { pauseS } seul) est complété, sinon « Ménager » plantait
export const care = () => { const c = (S.care ||= { zones: [], sick: null, after: 0 }); if (!Array.isArray(c.zones)) c.zones = []; if (!(c.after >= 0)) c.after = 0; return c; };
/** Zones ménagées aujourd'hui (la date de fin est comprise). */
export const careZones = (today = dk()) => (Array.isArray(S.care?.zones) ? S.care.zones : []).filter((z) => z && ZONES[z.z] && z.s <= today && (!z.e || z.e >= today));
export const sickOn = () => S.care?.sick || null;

/** Schéma d'un exercice hors catalogue, deviné d'après son nom. */
function guess(n) {
  const p = /squat|presse/.test(n) ? 'squat' : /fente|bulgare|step/.test(n) ? 'lunge' : /souleve|good morning|hip thrust|pont|bridge/.test(n) ? 'hinge'
    : /militaire|epaule|shoulder|arnold/.test(n) && /develop|press/.test(n) ? 'vpush' : /develop|pompe|dips|press/.test(n) ? 'hpush'
      : /traction|tirage|pulldown/.test(n) ? 'vpull' : /rowing|row\b/.test(n) ? 'hpull' : /mollet|calf/.test(n) ? 'calf'
        : /crunch|planche|gainage|releve/.test(n) ? 'core' : 'iso';
  return { pattern: p, equip: /barre/.test(n) ? 'b' : /haltere/.test(n) ? 'd' : 'm' };
}
const Z_CODE = { neck: 'n', shoulder: 's', elbow: 'e', wrist: 'w', lowback: 'b', hip: 'h', knee: 'k', ankle: 'a' };
/** v0.10.280 · Au moins « un peu » pour ces mouvements, que les fiches laissaient à zéro (relevés de jambes et hanche, oiseau et épaule…). Le tableau complet
    des exercices et des zones est gardé dans tests/ref-zones.txt : un test montre tout changement. */
const Z_MIN = { hip: /adduct|releves de (jambes|genoux)|squat haltere|goblet|kickback fessier/, shoulder: /oiseau|y-t-w|gainage lateral|roulette abdominale/, ankle: /equilibre sur une jambe|talon-pointe/ };
/** Sollicitation d'une zone par un exercice : 2 fort (remplacé), 1 un peu (gardé avec un repère), 0 rien. */
export const zoneLoad = (name, z) => (z === 'neck' ? neckZone(name) : z === 'shoulder' && groupOf(name) === 'Cou' ? 2 : Math.max(zoneBase(name, z), Z_MIN[z]?.test(fold(name)) ? 1 : 0));
/** v0.10.318 · Le cou, pour tout le catalogue : 2 ce qui le charge (ses exercices, les trapèzes, la tête en bas), 1 ce qui le contracte (barre sur le dos, bras au-dessus de la tête, tête décollée du sol). */
function neckZone(name) {
  const n = fold(name), c: any = catalogOf(name) || guess(n), P = c.pattern;
  if (groupOf(name) === 'Cou' || /shrug|tirage menton|push press|rack pull|pompes piquees pieds/.test(n)) return 2;
  return P === 'vpush' || P === 'vpull' || (P === 'core' && /crunch|sit-up|v-ups|gainage creux|battements|marche (?:du fermier|valise)/.test(n)) || /elevations (?:laterales|frontales|en y)/.test(n) || ((c.equip === 'b' || /smith/.test(n)) && /^(?:squat|box squat|front squat|good morning|fentes|mollets debout|souleve de terre)/.test(n)) ? 1 : 0;
}
/* v0.10.318 · Le cou se renforce doucement, et pas chez tout le monde : jamais avant 18 ans, ni enceinte, ni dans les premiers mois après une naissance, ni avec le cou ou l'épaule
   à ménager. À partir de 65 ans, seulement les maintiens contre la main. careLoad le dit partout : séance du jour, remplaçants, séance sur mesure, priorités.
   p : le profil, ou le brouillon de la présentation (UI.obP) : « Enceinte » ou « Jeune maman », répondu deux écrans plus tôt, compte déjà. */
export function neckShut(p: any = profileOf(), today = dk()): '' | 'age' | 'preg' | 'post' | 'loss' | 'care' {
  const said = p?.sex === 'f' ? p.cycle : null, now = mamaMode();
  return isMinor(p) ? 'age' : (said || now) === 'preg' ? 'preg'
    : (said === 'post' && now !== 'post' && !(p.birth && daysBetween(p.birth, today) >= 365)) || (postEarly(today) && ((postInfo(today) as any)?.stage ?? 'rest') !== 'run') ? (lost(today) ? 'loss' : 'post')
    : careZones(today).some((z) => z.z === 'neck' || z.z === 'shoulder') ? 'care' : '';
}
/** Pourquoi le cou n'est pas proposé, en une phrase. */
export const NECK_NO: Record<string, string> = {
  age: 'Cou : pas avant 18 ans.', preg: 'Cou : pas pendant la grossesse.', post: 'Cou : pas dans les premiers mois après la naissance.', loss: 'Cou : on laisse de côté pour l\'instant.', care: 'Cou : on le laisse tranquille tant que tu ménages ton cou ou ton épaule.',
};
/** À lire avant : dans la fiche de chaque exercice du cou, sous la ligne en séance, et quand on le choisit dans ses priorités. */
export const NECK_WARN = 'Léger, lent, loin de l\'échec. Arrête en cas de douleur, de vertige ou de fourmillements. Cou déjà blessé ou opéré, hernie, rhumatisme : demande d\'abord un avis médical.';
/** Avant le premier exercice du cou, une question de santé, une fois par téléphone. Seul « aucun » est retenu, dans S.care, qui ne quitte jamais ce téléphone ; un « oui » n'est noté nulle part. */
let neckGo: (() => any) | null = null, neckBack: (() => any) | null = null;
export const neckAsked = () => !!S.care?.neckOk;
export function neckAsk(go: () => any, back: (() => any) | null = null) {
  if (neckAsked()) { go(); return; }
  neckGo = go; neckBack = back;
  $('#sheet-title').textContent = tr('Avant de travailler ton cou');
  $('#sheet-body').innerHTML = `<p>${tr('Est-ce que l\'un de ces points te concerne ?')}</p>
    <ul class="neck-ask">${[...((!S.onboarded && UI.obP ? UI.obP : profileOf()).age == null ? ['Moins de 18 ans'] : []), 'Cou ou dos blessé ou opéré, hernie', 'Rhumatisme inflammatoire, os ou articulations fragiles', 'Vertiges, ou maux de tête inhabituels', 'Fourmillements ou perte de force dans un bras'].map((x) => `<li>${ic('info')}<span>${tr(x)}</span></li>`).join('')}</ul>
    <button class="primary block" data-action="neck-ok">${tr('Non, aucun')}</button>
    <button class="plain block" data-action="neck-no" style="margin-top:6px">${tr('Oui, ou je ne sais pas')}</button>
    <p class="small muted feel-priv">${ic('lock')}${tr('Ta réponse reste sur ce téléphone.')}</p>`;
  showSheet();
}
export const neckSoft = (name) => /\(secondes/.test(name);
export const neckNo = (name, p: any = profileOf()) => groupOf(name) === 'Cou' && (!!neckShut(p) || (p.age >= 65 && !neckSoft(name)));
function zoneBase(name, z) {
  const n = fold(name), c: any = catalogOf(name) || guess(n), g = catalogOf(name)?.g || groupOf(name) || '', P = c.pattern, b = c.equip === 'b';
  const lib = LIB[c.name];   // v0.10.205 : fiche écrite exercice par exercice
  if (lib) return +(new RegExp(Z_CODE[z] + '(\\d)').exec(lib.z || '')?.[1] || 0);
  const push = P === 'hpush' || P === 'vpush', pull = P === 'hpull' || P === 'vpull';
  switch (z) {
    case 'shoulder':
      if (P === 'vpush' || /dips|elevation|ecarte|pec deck|pullover|nuque|overhead|arnold/.test(n)) return 2;
      if (P === 'hpush') return b ? 2 : 1;
      return P === 'vpull' || /barre au front/.test(n) ? 1 : 0;
    case 'elbow':
      if (g === 'Triceps' || g === 'Biceps' || (/dips|curl/.test(n) && !/leg curl|nordic/.test(n))) return 2;   // « Leg curl » était écarté pour un coude
      return push || pull ? 1 : 0;
    case 'wrist':
      if (/pompe|dips|front squat|barre au front/.test(n) || (push && (b || c.equip === 'w'))) return 2;
      return push || g === 'Biceps' || /kickback|extension triceps/.test(n) || (pull && c.equip !== 'm') ? 1 : 0;
    case 'lowback':
      if (/hip thrust|glute bridge|pont/.test(n)) return /barre/.test(n) ? 1 : 0;
      if (/souleve de terre|good morning/.test(n)) return /une jambe|poids du corps/.test(n) ? 1 : 2;
      if ((P === 'squat' && b) || /buste penche|t-bar/.test(n)) return 2;
      return (P === 'vpush' && b) || (P === 'lunge' && c.equip === 'd') || (P === 'squat' && c.equip === 'm') || P === 'hinge' || /releves|crunch/.test(n) ? 1 : 0;
    case 'hip':
      if (P === 'lunge') return 2;
      return P === 'squat' || P === 'hinge' || /abduct|kickback poulie/.test(n) ? 1 : 0;
    case 'knee':
      if (/chaise/.test(n)) return 1;
      if (P === 'squat' || P === 'lunge' || /leg extension|nordic|saute|step/.test(n)) return 2;
      return /leg curl/.test(n) || (P === 'hinge' && /une jambe/.test(n)) ? 1 : 0;
    case 'ankle':
      if (P === 'lunge' || P === 'calf' || /saute|pistol|step/.test(n)) return 2;
      return P === 'squat' && c.equip !== 'm' ? 1 : 0;
  }
  return 0;
}
/** Sollicitation la plus forte parmi les zones ménagées, et les zones concernées. */
export function careLoad(name, zones = careZones()) {
  let l = neckNo(name) ? 2 : 0; const hit = [];
  for (const { z } of zones) { const v = zoneLoad(name, z); if (v) hit.push(z); l = Math.max(l, v); }
  return { l, hit };
}
/** Le meilleur remplaçant d'un exercice qui sollicite la zone : même muscle, matériel disponible, zone épargnée. */
export function careSwap(name, taken, zones = careZones()) {
  const g = groupOf(name), P = catalogOf(name)?.pattern, ok = equipSet(gearNow());
  if (!g) return null;
  const known = (n) => !!exerciseSetup(n).w;
  // v0.9.70 : un remplaçant à la portée (niveau, âge) : jamais plus dur que ce que le profil permet
  const { cap, gentle } = capacityOf(profileOf());
  const list = CATALOG[g].filter((c) => autoPick(c, ok) && fits(ok, c[0], c[5]) && !taken.has(norm(c[0])) && norm(c[0]) !== norm(name) && lvOf(c) <= cap && !(gentle && JOINT.has(c[0])) && !mamaFlag(c[0]))   // v0.10.113 : jamais un exercice que la grossesse ou le post-partum écarte (sur le dos, abdos, sauts)
    .map((c) => ({ n: c[0], l: careLoad(c[0], zones).l, same: c[6] === P }))
    .filter((c) => c.l < 2)
    .sort((a, b) => a.l - b.l || +b.same - +a.same || +known(b.n) - +known(a.n));
  return list[0]?.n || null;
}
/**
 * Adapte les exercices d'une séance aux zones ménagées.
 * Rend les exercices gardés (remplaçants compris) et la liste des changements pour la note de la séance.
 */
export function careAdjust(items, zones = careZones()) {
  if (!zones.length && !items.some((x) => neckNo(x.name))) return { items, changes: [] };
  const taken = new Set<any>(items.map((x) => norm(x.name))), out = [], changes = [];
  for (const it of items) {
    const { l, hit } = careLoad(it.name, zones);
    if (l < 2) { out.push(l ? { ...it, cz: hit } : it); continue; }
    const alt = careSwap(it.name, taken, zones);
    // v0.10.173 : exercice retiré : celui d'avant ne s'enchaîne plus avec le suivant (ils n'étaient pas prévus ensemble)
    if (!alt) { changes.push({ from: it.name, to: null }); if (out.length && out[out.length - 1].ss) out[out.length - 1] = { ...out[out.length - 1], ss: false }; continue; }
    taken.add(norm(alt));
    const st = exerciseSetup(alt), cz = careLoad(alt, zones).hit;
    out.push({ ...it, name: alt, w: st.w, reps: st.reps, min: st.min, max: st.max, inc: st.inc, fails: st.fails, bw: !!st.bw, note: cueOf(alt), orig: it.orig || it.name,   // v0.10.113 : déjà remplacé pour la grossesse : l'exercice du programme reste la référence
      ...SWAP_RESET, ...(cz.length ? { cz } : {}) });
    changes.push({ from: it.name, to: alt });
  }
  return { items: out, changes };
}
/** v0.10.253 · « Ça fait mal » pendant la séance : ce qui n'est pas commencé s'adapte tout de suite, comme au démarrage. Un exercice commencé qui sollicite
    fort la zone s'arrête là, ses séries sont gardées ; ce qui est validé ne bouge pas. Rend les changements, ou null sans séance de muscu. */
export function careLive() {
  const a: any = S.active; if (!a?.items || a.kind === 'cardio') return null;
  const cur = a.items[a.open]?.name, zones = careZones(), taken = new Set<any>(a.items.map((x) => norm(x.name))), out: any[] = [], changes: any[] = [], eased = a.back || a.deload || a.recov || a.reset;
  for (const it of a.items) {
    const { l, hit } = careLoad(it.name, zones);
    if (!l || it.outcome) { out.push(it); continue; }
    if (it.setsDone) {
      const x: any = { ...it, cz: hit, czNew: true };
      if (l > 1) { settleItems({ items: [x] }); if (!x.outcome) { x.outcome = 'skip'; changes.push({ from: it.name, to: null }); } }   // toutes ses séries sont faites : validé, sinon elles seraient perdues
      out.push(x); continue;
    }
    if (l < 2) { const x: any = { ...it, cz: hit }, k = eased || x.back || x.pre || x.pz || x.bk ? null : czKeep(x); if (k) Object.assign(x, k, x.base != null ? { base: k.w } : {}, { w0: k.w ?? null }); out.push(x); continue; }
    const alt = careSwap(it.name, taken, zones);
    if (!alt) { changes.push({ from: it.name, to: null }); if (out.length && out[out.length - 1].ss) out[out.length - 1] = { ...out[out.length - 1], ss: false }; continue; }
    taken.add(norm(alt));
    // le remplaçant suit l'allègement du jour (reprise, décharge, retour de maladie), comme un exercice remplacé à la main
    const { sets, rest, added, ...li }: any = sessionItem(alt), cz = careLoad(alt, zones).hit, from = it.orig || it.name, k = eased || li.back || li.bk ? null : czKeep(li); if (k) Object.assign(li, k, { w0: k.w ?? null });   // une hausse en attente attend aussi pour le remplaçant
    out.push({ ...it, ...SWAP_RESET, ...li, orig: norm(from) === norm(alt) ? null : from, note: cueOf(alt), log: undefined, warmDone: 0, cz: cz.length ? cz : undefined, ...(a.soft && li.base == null ? { base: li.w } : {}) });
    changes.push({ from: it.name, to: alt });
  }
  a.items = out; a.care = [...(a.care || []), ...changes]; a.careZ = zones.map((z) => z.z); UI.open = null; UI.lastOpen = null;
  // l'exercice ouvert reste ouvert (sa place a pu changer), et le chrono annonce le bon
  const o = out.findIndex((x) => x.name === cur && !x.outcome), nx = out.find((x) => !x.outcome); if (o >= 0) a.open = o; else delete a.open;
  if (T.on && !(o >= 0 && out[o].setsDone)) { if (nx) T.label = tr('{x} ensuite', { x: tr(nx.name) }); else stopTimer(); }
  return changes;
}
export const zonesTxt = (zs) => { const n = [...new Set<any>(zs.map((z) => tr(ZONES[z.z || z].de)))]; return n.length > 1 ? tr('{a} et {b}', { a: n.slice(0, -1).join(', '), b: n.at(-1) }) : n[0]; };
/** Note en tête de séance : ce qui a été remplacé ou retiré, sans jugement. */
export function careNote(a) {
  if (!a.care?.length) return '';
  const sw = a.care.filter((c) => c.to), rm = a.care.filter((c) => !c.to);
  return `<p class="soft-note care-sn">${ic('shield')}<span>${(() => { const zs = a.careZ?.length ? a.careZ : careZones(); return zs.length ? tr('On ménage {z}', { z: zonesTxt(zs) }) : tr('Séance adaptée'); })()}${sw.length ? `${tr(' :')} ${sw.map((c) => `${esc(tr(c.from))} → <b>${esc(tr(c.to))}</b>`).join(', ')}` : ''}${rm.length ? `${sw.length ? ' ;' : tr(' :')} ${tr(rm.length > 1 ? '{x} retirés pour l\'instant' : '{x} retiré pour l\'instant', { x: rm.map((c) => esc(tr(c.from))).join(', ') })}` : ''}.</span></p>`;
}
/** Repère sous un exercice gardé qui sollicite un peu la zone. */
export const careHint = (it) => (groupOf(it.name) === 'Cou' && !it.setsDone && !it.outcome ? `<div class="tech-line care-line">${ic('shield')}<span>${tr('Léger et lent. Arrête en cas de douleur, de vertige ou de fourmillements.')}</span></div>` : '') + (it.cz?.length && (!it.setsDone || it.czNew) && !it.outcome ? `<div class="tech-line care-line">${ic('shield')}<span>${tr('Sollicite un peu {z} : une gêne jusqu\'à 3 sur 10 qui ne s\'aggrave pas, ça va. Au-delà, touche <b>Ça fait mal ?</b>, plus bas.', { z: zonesTxt(it.cz) })}</span></div>` : '');

/** Effet sur une séance du programme : remplacés, retirés, à surveiller. */
export function carePreview(tpl, zones) {
  const r = careAdjust(tpl.exercises.map((x) => ({ ...x })), zones);
  return { sw: r.changes.filter((c) => c.to), rm: r.changes.filter((c) => !c.to), watch: r.items.filter((x) => x.cz && !x.orig) };
}

/* ---------- Maladie : le temps qu'elle dure, puis un retour en douceur ---------- */
export const SICK_DAYS = { light: 10, heavy: 5 };   // au-delà sans mieux : on invite à consulter
export const sickDays = (today = dk()) => (sickOn() ? daysBetween(sickOn().s, today) + 1 : 0);
export const sickLong = (today = dk()) => !!sickOn() && sickDays(today) > SICK_DAYS[sickOn().k];
export const RECOV_N = 2;
/** Retour de maladie : séances allégées qu'il reste (une série de moins, charges à 90 %, progression en pause). */
/** Séances allégées qui restent après une maladie : sans limite de date. Une coupure (comeback, cdBack) ne prend pas toujours le relais : un rythme d'une séance
    tous les 12 à 14 jours n'est pas une coupure, et la première séance après la maladie serait repartie à pleine charge. */
export const recovLeft = () => (!sickOn() && S.care?.after > 0 ? S.care.after : 0);
/** v0.10.303 · Ses effets autour (relances coupées, conseil de la semaine, alerte repas), eux, s'arrêtent deux semaines après « Je vais mieux » : qui ne faisait que des marches restait au calme pour toujours. */
export const afterLeft = (today = dk()) => { const c = S.care; return c?.after > 0 && !(c.at && daysBetween(c.at, today) > 14) ? c.after : 0; };

/** Ligne de la carte « Prochaine séance » : maladie en cours, retour, zones ménagées. */
/** v0.10.301 · Fièvre, courbatures : la carte du haut dit repos, sans séance dessous (« Pas de séance proposée » était écrit au-dessus d'un « Démarrer »). Les séances restent dans « Autre séance ». */
export function bedHero(sub: string, notes = '', today = dk()) {
  return `<div class="card hero bed-hero" id="hero"><span class="sub">${sub}</span><span class="hero-title">${tr('Repos')}</span>
    <p class="rest-intro">${bedTxt(today)}</p>${notes}
    <div class="hero-go"><button class="tinted big with-ic" data-action="care-better">${ic('heart')}${tr('Je vais mieux')}</button><button class="hero-other" data-action="other-session">${ic('swap')}<span>${tr('Autre<br>séance').replace('<br>', ' <br>')}</span></button></div></div>`;
}
const bedTxt = (today: string) => { const d = sickDays(today); return `<b>${d > 1 ? tr('Malade depuis {d} jours', { d }) : tr('Malade')}</b>${tr(' : ton corps a besoin de son énergie pour guérir. Le sport attendra.')}${sickLong(today) ? ` <span class="care-doc">${tr('Ça dure : pense à consulter un médecin.')}</span>` : ''}`; };
let bedGo: (() => void) | null = null;
/** v0.10.312 · Fièvre notée : l'accueil dit « Repos », mais « Autre séance » lançait tout sans un mot. Tout ce qui démarre un effort (séance, séance libre, sortie, circuit, minuteur) passe par ici :
    la même phrase et deux choix, jamais un refus. `go` lance la version douce, `how` dit ce qu'elle est. Rend vrai si la question est posée. */
export function bedAsk(go: () => void, how = tr('À petite allure. Arrête-toi si tu te sens mal.')): boolean {
  if (sickOn()?.k !== 'heavy') return false;
  bedGo = go;
  $('#sheet-title').textContent = tr('Repos conseillé');
  $('#sheet-body').innerHTML = `<p class="muted center" style="margin:2px 0 14px">${bedTxt(dk())}</p>
    <button class="block choice menu-item" data-action="bed-rest"><b>${tr('Me reposer')}</b><span class="small muted">${tr('Ta séance t\'attend.')}</span></button>
    <button class="block choice menu-item" data-action="bed-go"><b>${tr('Y aller doucement')}</b><span class="small muted">${how}</span></button>`;
  showSheet(); return true;
}
export function careHeroNote(tpl, today = dk()) {
  const s = sickOn(), zs = careZones(today), cd: any = tpl?.cardio ? cdPlan(tpl.cardio, today) : null;   // coupure longue ou grossesse : leur propre phrase suffit
  let h = '';
  if (s?.k === 'light') {   // la fièvre a sa propre carte (bedHero) ; « Version douce » est le grand bouton vert (home.ts)
    const d = sickDays(today), rest = !['go', 'late'].includes(dayPlan(today)?.k || 'go');   // v0.10.309 : un jour de repos ou séance déjà faite, la carte disait « une séance douce » puis « tes muscles récupèrent, attends »
    h += `<div class="soft-offer care-offer">${ic('heart')}<span class="grow"><b>${d > 1 ? tr('Rhume léger, {d}ᵉ jour', { d }) : tr('Rhume léger')}</b>${tr(rest ? ' : du repos aujourd\'hui, ou une marche tranquille si tu te sens d\'attaque.' : ' : une séance douce ou une marche tranquille, si tu te sens d\'attaque.')}
      ${sickLong(today) ? `<br><span class="care-doc">${tr('Ça dure : pense à consulter un médecin.')}</span>` : ''}</span>
      <span class="so-btns"><button class="tinted" data-action="care-better">${tr('Je vais mieux')}</button></span></div>`;
  } else if (!s && recovLeft() && (!cd || cd.ill)) {
    h += `<div class="rec-note">${ic('history')}<span class="grow">${!tpl && !S.templates.some((t) => t.exercises?.length && !t.emergency) ? tr('Retour en douceur : va tranquillement aujourd\'hui.') : tpl?.cardio ? tr(cd.c.stage < tpl.cardio.stage ? 'Retour en douceur : un palier plus facile aujourd\'hui.' : 'Retour en douceur : va tranquillement aujourd\'hui.') : tr(recovLeft() > 1 ? 'Retour en douceur : encore {n} séances allégées (une série de moins, charges à 90 %).' : 'Retour en douceur : encore {n} séance allégée (une série de moins, charges à 90 %).', { n: recovLeft() })}</span></div>`;
  }
  if (zs.length) {
    const p = tpl && !tpl.cardio ? carePreview(tpl, zs) : null, n = p ? p.sw.length + p.rm.length : 0;
    const end = zs.every((z) => z.e) ? zs.map((z) => z.e).sort().at(-1) : null;
    h += `<button class="rec-note care-note" data-action="care-open">${ic('shield')}<span class="grow">${tr('On ménage {z}', { z: zonesTxt(zs) })}${end ? ' ' + tr('jusqu\'au {d}', { d: fmtDate(end, { day: 'numeric', month: 'short' }) }) : ''}${cd?.why === 'care' ? ' · ' + tr('une marche à la place, ton palier t\'attend') : n ? ' · ' + tr(n > 1 ? '{n} exercices adaptés aujourd\'hui' : '{n} exercice adapté aujourd\'hui', { n }) : ''}</span>${ic('chevR', 'go-ic')}</button>`;
  }
  // v0.10.251 · la date de fin est passée : on demande une fois, avant de reprendre comme si de rien n'était
  const q = zs.length || s ? null : careAsk(today);
  if (q) h += `<div class="soft-offer">${ic('shield')}<span class="grow">${tr('{z} : ça va mieux ?', { z: tr(ZONES[q.z].n) })}</span><span class="so-btns"><button class="tinted" data-action="care-fine" data-z="${q.z}">${tr('Oui, ça va')}</button><button class="plain mini" data-action="care-more" data-z="${q.z}">${tr('Encore 2 semaines')}</button></span></div>`;
  return h;
}
/** La dernière zone ménagée dont la date est passée depuis deux semaines au plus, sans réponse. */
export const careAsk = (today = dk()) => (Array.isArray(S.care?.zones) ? S.care.zones : []).filter((z) => z && ZONES[z.z] && z.e && z.e < today && !z.q && daysBetween(z.e, today) <= 14).at(-1) || null;

/* ---------- Feuille « Ménager une zone » ---------- */
export const CARE_LEN = [[7, '1 sem.'], [14, '2 sem.'], [28, '4 sem.'], [0, 'Sans date']];
export function openCare(z = null) {
  UI.care = { z: z || UI.care?.z || null, len: UI.care?.len ?? 14 };
  $('#sheet-title').textContent = tr('Ménager une zone');
  $('#sheet-body').innerHTML = careHTML();
  showSheet();
}
const careRefresh = () => { const b = $('#sheet-body'), y = b?.scrollTop; b.innerHTML = careHTML(); if (y) b.scrollTop = y; };
export function careHTML() {
  const sel = UI.care.z, on = new Map<any, any>(careZones().map((z) => [z.z, z]));
  bodySvg('f');   // pose la silhouette dans la page si besoin
  const dot = (k, [x, y], side = 1) => `<g class="cz-dot ${k === sel ? 'sel' : ''} ${on.has(k) ? 'on' : ''}" data-action="care-z" data-z="${k}" role="button" aria-label="${tr(ZONES[k].n)}">
    <circle cx="${side > 0 ? x : 100 - x}" cy="${y}" r="7" class="cz-hit"/><circle cx="${side > 0 ? x : 100 - x}" cy="${y}" r="3.6"/></g>`;
  const dots = Object.entries<any>(ZONES).map(([k, Z]) => dot(k, Z.p) + (Z.mid ? '' : dot(k, Z.p, -1))).join('');
  const tpls = S.templates.filter((t) => t.rotation !== false && !t.cardio && t.exercises?.length);
  const zs = sel ? [{ z: sel }] : [];
  const prev = sel ? tpls.map((t) => ({ t, ...carePreview(t, zs) })) : [];
  const sw = prev.flatMap((p) => p.sw), rm = prev.flatMap((p) => p.rm), watch = prev.flatMap((p) => p.watch);
  const uniq = (xs, f) => [...new Map<any, any>(xs.map((x) => [norm(f(x)), x])).values()];
  const cds = sel ? uniq(S.templates.filter((t) => t.rotation !== false && t.cardio && cdHurts(t.cardio, sel)), (t) => t.name) : [];   // v0.10.275 : la course aussi est remplacée
  const cur = on.get(sel);
  return `<div class="care">
    <p class="small muted center" style="margin:0 0 6px">${tr('Touche l\'endroit qui fait mal : Forme adapte tes séances autour, le temps qu\'il faut.')}</p>
    <div class="care-fig"><svg class="bodyfig" viewBox="11 1 78 215" aria-hidden="true"><use href="#bd-f"/>${dots}</svg>
      <div class="care-list">${Object.entries<any>(ZONES).map(([k, Z]) => `<button class="chip ${k === sel ? 'on' : ''}" data-action="care-z" data-z="${k}" aria-pressed="${k === sel}">${tr(Z.n)}${on.has(k) ? ` ${ic('check')}` : ''}</button>`).join('')}</div></div>
    ${sel ? `${cur ? `<div class="care-cur">${ic('shield')}<span class="grow">${tr(sel === 'hip' || sel === 'ankle' ? '{z} ménagée' : '{z} ménagé', { z: tr(ZONES[sel].n) })} ${cur.e ? tr('jusqu\'au {d}', { d: fmtDate(cur.e, { day: 'numeric', month: 'long' }) }) : tr('sans date de fin')}</span><button class="tinted" data-action="care-end" data-z="${sel}">${tr('C\'est fini')}</button></div>` : `
      <div class="section-label">${tr('Pendant')}</div>
      <div class="seg care-len">${CARE_LEN.map(([d, l]) => `<button class="${UI.care.len === d ? 'on' : ''}" data-action="care-len" data-d="${d}">${tr(String(l))}</button>`).join('')}</div>`}
      <div class="section-label">${tr('Dans ton programme')}</div>
      <div class="care-prev">${sw.length + rm.length + watch.length + cds.length ? `
        ${cds.map((t) => `<div class="cp-row">${ic('swap')}<span>${esc(tr(t.name))} → <b>${tr('Marche')}</b></span></div>`).join('')}
        ${uniq(sw, (c) => c.from).map((c) => `<div class="cp-row">${ic('swap')}<span>${esc(tr(c.from))} → <b>${esc(tr(c.to))}</b></span></div>`).join('')}
        ${uniq(rm, (c) => c.from).map((c) => `<div class="cp-row rm">${ic('x')}<span>${esc(tr(c.from))} <small>${tr('retiré pour l\'instant, rien d\'équivalent sans {z}', { z: tr(ZONES[sel].de) })}</small></span></div>`).join('')}
        ${uniq(watch, (x) => x.name).map((x) => `<div class="cp-row watch">${ic('info')}<span>${esc(tr(x.name))} <small>${tr('gardé : gêne jusqu\'à 3 sur 10, sinon on remplace')}</small></span></div>`).join('')}`
        : `<p class="small muted">${tr('Aucun exercice de ton programme ne sollicite vraiment {z} : rien ne change.', { z: tr(ZONES[sel].de) })}</p>`}</div>
      ${cur ? '' : `<button class="primary block" data-action="care-save" style="margin-top:14px">${tr('Ménager {z}', { z: tr(ZONES[sel].de) })}</button>`}` : ''}
    <div class="care-alert">${ic('info')}<span>${tr('<b>Consulte un médecin</b> en cas de douleur vive ou soudaine, de gonflement, de perte de force ou de mobilité, de fourmillements ou de douleur la nuit.')}${sel === 'neck' ? ` ${tr('Pour le cou, aussi en cas de vertige, de fièvre ou de mal de tête inhabituel.')}` : ''}</span></div>
    <p class="small muted feel-priv">${ic('lock')}${tr('Reste sur ce téléphone, jamais partagé. Pas un diagnostic : Forme ajuste l\'entraînement autour de la zone.')}</p>
  </div>`;
}

/** Ouvre ou ferme la pause de la série au nom de la maladie (sans toucher à une pause posée à la main). */
function carePause(on) {
  pauseSet(on, true);   // compte dans les 4 semaines par an ; sans pause disponible, la maladie est notée quand même
}

/** Ce qu'une zone notée aujourd'hui garde des autres : celles en cours, et celles déjà finies. Finies, elles ne posent plus leur question, mais elles expliquent encore la pause (session.ts › healthWhy) : « C'est fini » ne doit pas rendre les charges d'avant. */
const pastZones = (L: any[], z: string, today = dk()) => L.filter((x) => (x.e && x.e < today ? x.e > addDays(today, -120) : x.z !== z)).map((x) => (x.e && x.e < today ? { ...x, q: 1 } : x));

export const ACTIONS_NECK: Record<string, (el: any) => any> = {
  'neck-ok': () => { const go = neckGo; neckGo = neckBack = null; care().neckOk = true; save(); buzz(8); if (go) go(); else closeSheet(); },
  'neck-no': () => { const back = neckBack; neckGo = neckBack = null; buzz(6); if (back) back(); else closeSheet(); toast(tr('Demande d\'abord l\'avis d\'un médecin ou d\'un kiné. Tu pourras l\'ajouter ensuite.')); },
};
export const ACTIONS_CARE = {
  'bed-rest': () => { bedGo = null; closeSheet(); toast(tr('Un jour de repos, c\'est aussi avancer.')); },
  'bed-go': () => { const go = bedGo; bedGo = null; closeSheet(); go?.(); },
  'care-open': (el) => openCare(el?.dataset?.z || null),
  'care-z': (el) => { UI.care.z = el.dataset.z; buzz(6); careRefresh(); },
  'care-fine': (el) => { for (const x of care().zones) if (x.z === el.dataset.z) x.q = 1; save(); buzz(10); render(); toast(tr('{z} : retour à la normale', { z: tr(ZONES[el.dataset.z].n) })); },
  'care-more': (el) => { const c = care(), z = el.dataset.z, today = dk(); if (z === 'neck') delete c.neckOk; c.zones = pastZones(c.zones, z).concat({ z, s: today, e: addDays(today, 13) }); save(); buzz(10); render(); toast(tr('On ménage {z}', { z: tr(ZONES[z].de) })); },
  'care-len': (el) => { UI.care.len = +el.dataset.d; buzz(6); careRefresh(); },
  'care-save': () => {
    const c = care(), z = UI.care.z, today = dk(), zones0 = JSON.stringify(c.zones), was = JSON.stringify(S.active || null), ok0 = c.neckOk;
    if (z === 'neck') delete c.neckOk;   // le cou fait mal : son « Non, aucun » ne vaut plus, la question revient après la zone
    redoDay(() => { c.zones = pastZones(c.zones, z).concat({ z, s: today, e: UI.care.len ? addDays(today, UI.care.len - 1) : null }); }, 'on');   // au retour d'une pause : la santé allège, la séance ouverte aussi
    const id = S.active?.id, ch = careLive(), n = ch?.length || 0, done = () => JSON.stringify((S.active?.items || []).map((x) => [x.name, x.setsDone, x.outcome, x.w, x.reps, x.log])), now = done();
    save(); buzz(10); closeSheet(); render();
    toast(`${tr('On ménage {z}', { z: tr(ZONES[z].de) })}${n ? ` · ${tr(n > 1 ? '{n} exercices adaptés aujourd\'hui' : '{n} exercice adapté aujourd\'hui', { n })}` : ''}`,
      ch ? () => {
        // une série notée entre-temps ne s'efface pas : la zone se retire alors depuis « Ménager une zone »
        if (S.active?.id !== id || done() !== now) { toast(tr('La séance a déjà continué : rien n\'est annulé')); return; }
        S.active = JSON.parse(was); care().zones = JSON.parse(zones0); if (ok0) care().neckOk = true; save(); render(); } : undefined);
  },
  'care-end': (el) => {
    const c = care(), z = el.dataset.z, today = dk();
    redoDay(() => { c.zones = c.zones.filter((x) => !(x.z === z && x.s === today)).map((x) => (x.z === z && (!x.e || x.e >= today) ? { ...x, e: addDays(today, -1), q: 1 } : x)).filter((x) => !x.e || x.e >= x.s); }, 'off');
    save(); buzz(8); render(); careRefresh(); toast(tr('{z} : retour à la normale', { z: tr(ZONES[z].n) }));
  },
  'care-sick': (el) => {
    const c = care(); redoDay(() => { c.sick = { s: addDays(dk(), -(UI.sickAgo || 0)), k: el.dataset.k }; c.after = 0; }, 'on'); UI.sickAgo = 0;
    carePause(true); save(); buzz(10); closeSheet(); render();
    toast(tr(el.dataset.k === 'heavy' ? 'Repos. Série en pause, soigne-toi bien' : 'Noté : on y va doucement'));
  },
  'care-better': () => {
    const c = care(), long = sickDays() >= 2;
    c.sick = null; c.after = long ? RECOV_N : 0; c.at = dk();
    carePause(false); save(); buzz(10); closeSheet(); render();
    toast(long ? tr('Bon retour ! {n} séances allégées pour reprendre', { n: RECOV_N }) : tr('Bon retour !'));
  },
};
