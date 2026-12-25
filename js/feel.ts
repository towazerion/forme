import { cdSoft, tplDuration } from './cardio.ts';
import { pl, tr } from './i18n.ts';
import { RECOV_N, ZONES, careZones, sickLong, sickOn } from './care.ts';
import { $, UI, dk, esc, fmtDate, save, tplById } from './core.ts';
import { openActivity, refreshActivity } from './nutrition.ts';
import { pauseCap, pauseLeft, pauseOn, pauseSet } from './rank.ts';
import { render } from './render.ts';
import { startSession, tplFatigue, recovery } from './session.ts';
import { buzz, closeSheet, ic, showSheet, toast } from './ui.ts';
/* =========================================================
   « Pas au top aujourd'hui ? » (v0.9.29) : une seule entrée, depuis la carte de la séance.
   Trois touches (énergie, sommeil, courbatures) et l'app propose la séance qui convient :
   normale, douce (une série de moins), courte (les exercices principaux) ou repos et marche douce.
   La séance douce ou courte ne fait ni progresser ni baisser les charges (séance d'entretien).
   Malade ou blessé : repères prudents (règle du « au-dessus du cou », signaux d'alerte) et pause de la série.
   Données de santé : les réponses restent en mémoire le temps de la journée, jamais enregistrées ni partagées.
   La séance faite est marquée « allégée », sans dire pourquoi.
   ========================================================= */

export const FEEL_Q = [
  { k: 'e', label: 'Énergie', opts: ['Bonne', 'Moyenne', 'À plat'] },
  { k: 's', label: 'Sommeil', opts: ['Bien dormi', 'Nuit courte', 'Mauvaise nuit'] },
  { k: 'c', label: 'Courbatures', opts: ['Aucune', 'Un peu', 'Fortes'] },
];
export const feelScore = (f) => (f?.e || 0) + (f?.s || 0) + (f?.c || 0);
/** 0-1 : normale · 2-3 : douce · 4 : courte · 5-6 : repos ou marche douce. */
export const feelAdvice = (f) => { const n = feelScore(f); return n <= 1 ? 'normal' : n <= 3 ? 'soft' : n === 4 ? 'short' : 'rest'; };
/** Séance courte : les 3 premiers exercices (les principaux viennent en tête du programme). */
export const SHORT_N = 3;

/** Durée de la séance courte de CE programme : 15 min pour l'un, 35 pour l'autre (peu d'exercices, longs repos). */
const shortMin = (t) => (t?.exercises?.length ? Math.max(5, Math.round(tplDuration({ exercises: t.exercises.slice(0, SHORT_N).map((x) => ({ ...x, sets: Math.max(1, x.sets - 1) })) }) / 5) * 5) : 20);
const OPT: Record<string, { ic: string; t: string; s: string }> = {
  normal: { ic: 'play', t: 'Séance normale', s: 'La séance prévue, sans changement.' },
  soft: { ic: 'heart', t: 'Version douce', s: 'Une série de moins, charges gardées.' },
  short: { ic: 'clock', t: 'Séance courte', s: 'Environ {m} min : les {n} exercices principaux. Elle compte dans ta semaine.' },   // {n} = SHORT_N, {m} = durée calculée, à l'affichage
  rest: { ic: 'steps', t: 'Repos ou marche douce', s: '20 min de marche tranquille, ou rien du tout : la récupération fait partie du programme.' },
};

const TITLE = { ask: 'Pas au top, ou pas le temps ?', help: 'Comment tu te sens ?', sick: 'Maladie ou blessure' };
export function openFeel(tplId, back = false, view = '') {
  if (UI.feel?.d !== dk()) UI.feel = { d: dk(), e: null, s: null, c: null };   // v0.10.263 : rien de coché d'avance (qui touche « Pas au top ? » voyait « Bonne énergie, bien dormi »)
  UI.feel.tpl = tplId;
  UI.feel.view = view || (back ? UI.feel.view : FEEL_Q.some((q) => UI.feel[q.k] != null) ? 'help' : '') || 'ask';   // back : la flèche rend la vue qu'on avait quittée (saisie.ts la remet avant)
  $('#sheet-title').textContent = tr(TITLE[UI.feel.view]);
  $('#sheet-body').innerHTML = feelHTML();
  showSheet();
}
const refresh = () => { const y = $('#sheet-body')?.scrollTop; $('#sheet-body').innerHTML = feelHTML(); if (y) $('#sheet-body').scrollTop = y; };

export function feelHTML() {
  const f = UI.feel, asked = FEEL_Q.some((q) => f[q.k] != null);
  if (f.view === 'sick') return sickHTML();
  const t = tplById(f.tpl), cd = t?.cardio, sore = f.c === 2 && t && !cd && tplFatigue(t, recovery()).busy.length > 0, adv = sore ? 'rest' : feelAdvice(f), best = !asked ? '' : cd && adv === 'short' ? 'soft' : adv;
  const order = (asked ? ['normal', 'soft', ...(cd ? [] : ['short']), 'rest'] : ['soft', ...(cd ? [] : ['short']), 'rest', 'normal']).filter((k) => k !== best);
  // v0.10.245 : avant un cardio, la version douce est le palier du dessous, juste pour aujourd'hui (ou une marche, au tout premier palier)
  const OPTS = cd ? { ...OPT, soft: cdSoft(cd) ? { ic: 'heart', t: 'Un palier plus facile', s: 'Juste aujourd\'hui : ta progression ne bouge pas.' } : { ic: 'steps', t: 'Une marche à la place', s: '20 minutes suffisent, ton palier t\'attend.' }, ...(cdSoft(cd) ? {} : { rest: { ic: 'moon', t: 'Repos', s: 'La récupération fait partie du programme.' } }) } : OPT;   // v0.10.303 : une marche est déjà proposée, l'autre choix est le repos tout court
  const row = (k, main = false) => `<button class="block choice feel-opt ${main ? 'best' : ''}" data-action="feel-go" data-v="${k}">
      <b>${ic(OPTS[k].ic, 'cd-ic-in')}${tr(OPTS[k].t)}${main ? ` <span class="pill green">${tr('conseillée')}</span>` : ''}</b><span class="small muted">${tr(OPTS[k].s, { n: SHORT_N, m: shortMin(t) })}</span></button>`;
  const sick = `<button class="plain block with-ic feel-sick" data-action="feel-sick">${ic('info')}${tr('Maladie ou blessure ?')}</button>`;
  // v0.10.282 : les choix d'abord (qui manque de temps lisait neuf pastilles sur l'énergie et le sommeil avant « Séance courte ») ; les questions, si on hésite
  if (f.view !== 'help') return `<div class="feel">${t ? `<div class="section-label" style="margin:0 0 8px">${tr('Pour ta séance {n}', { n: esc(tr(t.name)) })}</div>` : ''}${order.map((k) => row(k)).join('')}
    <button class="tinted block" data-action="feel-help" style="margin-top:12px">${tr('M\'aider à choisir')}</button>${sick}</div>`;
  return `<div class="feel">
    ${FEEL_Q.map((q) => `<div class="feel-q"><span class="section-label">${tr(q.label)}</span>
      <div class="chips feel-chips" role="group" aria-label="${tr(q.label)}">${q.opts.map((o, i) => `<button class="chip ${f[q.k] === i ? 'on' : ''}" data-action="feel-set" data-k="${q.k}" data-v="${i}" aria-pressed="${f[q.k] === i}">${tr(o)}</button>`).join('')}</div></div>`).join('')}
    ${f.c > 0 ? `<p class="soft-note" style="margin:10px 0 0">${ic('info')}<span>${tr('C\'est normal après un effort nouveau, et ça passe en quelques jours.')} <button class="linkish" data-action="learn" data-id="courbatures">${tr('En savoir plus')}</button></span></p>` : ''}
    <div class="section-label" style="margin:16px 0 6px">${t ? tr('Pour ta séance {n}', { n: esc(tr(t.name)) }) : tr('Aujourd\'hui')}</div>
    ${!asked ? order.map((k) => row(k)).join('') : `${row(best, true)}
    <details class="feel-more"><summary>${tr('Autres choix')}</summary>${order.map((k) => row(k)).join('')}</details>`}
    ${sick}
    <p class="small muted feel-priv">${ic('lock')}${tr('Tes réponses ne sont ni enregistrées ni partagées. La séance faite est marquée « allégée », sans dire pourquoi.')}</p>
  </div>`;
}

const wk = (d) => (d % 7 ? tr(pl(d) ? '{n} jours' : '{n} jour', { n: d }) : tr(pl(d / 7) ? '{n} semaines' : '{n} semaine', { n: d / 7 }));
function sickHTML() {
  const paused = pauseOn(), left = pauseLeft(), sk = sickOn(), zs = careZones();
  return `<div class="feel">
    <div class="feel-card"><b>${ic('heart')}${tr('Malade')}</b>
      ${sk ? `<p>${tr('Noté depuis le {d} ({k}).', { d: fmtDate(sk.s, { day: 'numeric', month: 'long' }), k: tr(sk.k === 'heavy' ? 'repos' : 'rhume léger') })} ${sickLong() ? `<b>${tr('Ça dure : pense à consulter.')}</b>` : ''}</p>
        <button class="primary block" data-action="care-better">${tr('Je vais mieux')}</button>
        <p class="small muted" style="margin-top:6px">${tr('Après quelques jours, {n} séances allégées pour reprendre en douceur.', { n: RECOV_N })}</p>`
      : `<p>${tr('Dis où ça en est : Forme adapte la carte du jour, met ta série en pause et te fait reprendre en douceur.')}</p>
        <div class="feel-q"><span class="section-label">${tr('Depuis')}</span><div class="chips feel-chips" role="group" aria-label="${tr('Depuis')}">${['Aujourd\'hui', 'Hier', 'Il y a 2 j'].map((t, i) => `<button class="chip ${(UI.sickAgo || 0) === i ? 'on' : ''}" data-action="sick-ago" data-n="${i}" aria-pressed="${(UI.sickAgo || 0) === i}">${tr(t)}</button>`).join('')}</div></div>
        <button class="block choice" data-action="care-sick" data-k="light"><b>${tr('Juste au-dessus du cou')}</b><span class="small muted">${tr('Nez qui coule, gorge un peu irritée : séance douce ou marche possibles')}</span></button>
        <button class="block choice" data-action="care-sick" data-k="heavy"><b>${tr('Fièvre, courbatures, toux ou mal de ventre')}</b><span class="small muted">${tr('Repos : pas de séance tant que ça dure')}</span></button>`}
    </div>
    <div class="feel-card"><b>${ic('shield')}${tr('Douleur ou blessure')}</b>
      ${zs.length ? `<p>${tr('On ménage {z}.', { z: zs.map((z) => tr(ZONES[z.z].de)).join(', ') })}</p>` : `<p>${tr('Touche la zone sur la silhouette : les exercices qui la sollicitent sont remplacés le temps qu\'il faut.')}</p>`}
      <button class="${zs.length ? 'tinted' : 'primary'} block" data-action="care-open">${tr(zs.length ? 'Gérer les zones ménagées' : 'Ménager une zone')}</button>
    </div>
    ${paused || left ? `<button class="tinted block" data-action="feel-pause">${tr(paused ? 'Reprendre la série' : 'Mettre la série en pause')}</button>` : ''}
    <p class="small muted center" style="margin-top:6px">${paused ? tr('Ta série est en pause jusqu\'à ta prochaine séance, au plus tard le {d}.', { d: fmtDate(pauseCap(), { day: 'numeric', month: 'long' }) })
      : left ? tr('Aucune semaine ne comptera contre toi jusqu\'à ta prochaine séance. Encore {w} de pause sur 12 mois.', { w: wk(left) }) : tr('Plus de pause disponible : 4 semaines sur 12 mois au plus. Une semaine ratée par mois reste couverte.')}</p>
    <p class="small muted feel-src">${tr('Repères généraux, pas un avis médical. Sources : recommandations de reprise après une infection (règle du « au-dessus du cou ») ; gestion de la charge selon la douleur (Silbernagel, échelle de 0 à 10).')}</p>
  </div>`;
}

export const ACTIONS_FEEL = {
  'feel-open': (el) => openFeel(el.dataset.tpl, el.back),
  // v0.10.245 : un jour de cardio, de repos ou après la séance aussi, on peut tomber malade
  'sick-open': (el) => { if (!el.back) UI.sickAgo = 0; openFeel(el.dataset.tpl, el.back, 'sick'); },   // une seule feuille ouverte : depuis la loupe, la flèche y ramène
  'feel-set': (el) => { UI.feel[el.dataset.k] = +el.dataset.v; buzz(6); refresh(); },
  'feel-sick': (el) => { if (!el?.back) UI.sickAgo = 0; openFeel(UI.feel?.tpl, el?.back, 'sick'); },
  'sick-ago': (el) => { UI.sickAgo = +el.dataset.n; buzz(6); refresh(); },
  'feel-help': () => { UI.feel.view = 'help'; $('#sheet-title').textContent = tr('Comment tu te sens ?'); refresh(); showSheet(); },
  'feel-pause': () => {
    const was = pauseOn();
    if (!pauseSet(!was)) { toast(tr('Plus de pause disponible : 4 semaines sur 12 mois au plus')); return; }
    save(); closeSheet(); render(); toast(tr(was ? 'Pause terminée : bon retour !' : 'Série en pause jusqu\'à ta prochaine séance. Soigne-toi bien'));
  },
  'feel-go': (el) => {
    const v = el.dataset.v, tpl = UI.feel.tpl;
    if (v === 'rest') {
      closeSheet(); const c = tplById(tpl)?.cardio; if (c && !cdSoft(c)) return toast(tr('Un jour de repos, c\'est aussi avancer.'));
      setTimeout(() => { UI.foodDay = null; openActivity(null, true); Object.assign(UI.act, { sport: 'walk', min: 15, int: 'easy' }); refreshActivity();   // sous les 20 min : un jour de repos ne devient pas une séance, sauf si on marche plus
        const b = document.querySelector('#sheet-body .act-sheet'); if (b) b.insertAdjacentHTML('afterbegin', `<p class="small muted feel-rest">${tr('Ou ferme cette fiche : un jour de repos, c\'est aussi avancer.')}</p>`); }, 380);
      return;
    }
    closeSheet();
    startSession(tpl, { soft: v === 'soft' || v === 'short', short: v === 'short' });
  },
};
