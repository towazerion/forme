import { $, S, UI, dk, esc, save, tplById } from './core.ts';
import { openActivity } from './nutrition.ts';
import { pauseOn } from './rank.ts';
import { render } from './render.ts';
import { startSession } from './session.ts';
import { buzz, closeSheet, ic, showSheet, toast } from './ui.ts';
/* =========================================================
   « Pas au top aujourd'hui ? » (v0.9.29) : une seule entrée, depuis la carte de la séance.
   Trois touches (énergie, sommeil, courbatures) et l'app propose la séance qui convient :
   normale, douce (une série de moins), courte (les exercices principaux) ou repos et marche douce.
   La séance douce ou courte ne fait ni progresser ni baisser les charges (séance d'entretien).
   Malade ou blessé : repères prudents (règle du « au-dessus du cou », signaux d'alerte) et pause du rang.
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

const OPTS = {
  normal: { ic: 'play', t: 'Séance normale', s: 'La séance prévue, sans changement.' },
  soft: { ic: 'heart', t: 'Version douce', s: 'Une série de moins, charges gardées.' },
  short: { ic: 'clock', t: 'Séance courte', s: `Les ${SHORT_N} exercices principaux, une série de moins.` },
  rest: { ic: 'steps', t: 'Repos ou marche douce', s: '20 min de marche tranquille, ou rien du tout : la récupération fait partie du programme.' },
};

export function openFeel(tplId) {
  if (UI.feel?.d !== dk()) UI.feel = { d: dk(), e: 0, s: 0, c: 0 };
  UI.feel.tpl = tplId;
  UI.feel.view = 'ask';
  $('#sheet-title').textContent = 'Comment tu te sens ?';
  $('#sheet-body').innerHTML = feelHTML();
  showSheet();
}
const refresh = () => { const y = $('#sheet-body')?.scrollTop; $('#sheet-body').innerHTML = feelHTML(); if (y) $('#sheet-body').scrollTop = y; };

export function feelHTML() {
  const f = UI.feel;
  if (f.view === 'sick') return sickHTML();
  const best = feelAdvice(f), t = tplById(f.tpl);
  const order = ['normal', 'soft', 'short', 'rest'].filter((k) => k !== best);
  const row = (k, main = false) => `<button class="block choice feel-opt ${main ? 'best' : ''}" data-action="feel-go" data-v="${k}">
      <b>${ic(OPTS[k].ic, 'cd-ic-in')}${OPTS[k].t}${main ? ' <span class="pill green">conseillée</span>' : ''}</b><span class="small muted">${OPTS[k].s}</span></button>`;
  return `<div class="feel">
    ${FEEL_Q.map((q) => `<div class="feel-q"><span class="section-label">${q.label}</span>
      <div class="chips feel-chips" role="group" aria-label="${q.label}">${q.opts.map((o, i) => `<button class="chip ${f[q.k] === i ? 'on' : ''}" data-action="feel-set" data-k="${q.k}" data-v="${i}" aria-pressed="${f[q.k] === i}">${o}</button>`).join('')}</div></div>`).join('')}
    <div class="section-label" style="margin:16px 0 6px">${t ? `Pour ta séance ${esc(t.name)}` : 'Aujourd\'hui'}</div>
    ${row(best, true)}
    <details class="feel-more"><summary>Autres choix</summary>${order.map((k) => row(k)).join('')}</details>
    <button class="plain block feel-sick" data-action="feel-sick">${ic('info')}Malade ou blessé ?</button>
    <p class="small muted feel-priv">${ic('lock')}Tes réponses ne sont ni enregistrées ni partagées. La séance faite est marquée « allégée », sans dire pourquoi.</p>
  </div>`;
}

function sickHTML() {
  const paused = pauseOn();
  return `<div class="feel">
    <div class="feel-card"><b>${ic('heart')}Malade</b>
      <p><b>Juste au-dessus du cou</b> (nez qui coule, gorge un peu irritée) : une séance douce ou une marche tranquille sont possibles si tu te sens d'attaque.</p>
      <p><b>Fièvre, courbatures partout, toux grasse, ventre</b> : repos. Le corps a besoin de son énergie pour guérir, l'entraînement attendra.</p>
      <p><b>Au retour</b> : Forme repart un peu plus léger tout seul après quelques jours sans séance. Pas d'amélioration après quelques jours : consulte.</p></div>
    <div class="feel-card"><b>${ic('shield')}Douleur ou blessure</b>
      <p>Pendant une séance, « Remplacer » un exercice qui fait mal. Une gêne jusqu'à 3 sur 10, qui ne s'aggrave ni pendant ni le lendemain, est acceptable ; au-delà, on remplace.</p>
      <p><b>Consulte un médecin</b> en cas de douleur vive ou soudaine, de gonflement, de perte de force ou de mobilité, de fourmillements ou de douleur la nuit.</p></div>
    <button class="${paused ? 'tinted' : 'primary'} block" data-action="feel-pause">${paused ? 'Reprendre le rang' : 'Mettre le rang en pause'}</button>
    <p class="small muted center" style="margin-top:6px">${paused ? 'Ton rang est en pause : aucune semaine ne compte contre toi.' : 'Aucune semaine ne comptera contre toi pendant la pause.'}</p>
    <button class="plain block" data-action="feel-back" style="margin-top:4px">Retour</button>
    <p class="small muted feel-src">Repères généraux, pas un avis médical. Sources : recommandations de reprise après une infection (règle du « au-dessus du cou ») ; gestion de la charge selon la douleur (Silbernagel, échelle de 0 à 10).</p>
  </div>`;
}

export const ACTIONS_FEEL = {
  'feel-open': (el) => openFeel(el.dataset.tpl),
  'feel-set': (el) => { UI.feel[el.dataset.k] = +el.dataset.v; buzz(6); refresh(); },
  'feel-sick': () => { UI.feel.view = 'sick'; $('#sheet-title').textContent = 'Malade ou blessé'; refresh(); },
  'feel-back': () => { UI.feel.view = 'ask'; $('#sheet-title').textContent = 'Comment tu te sens ?'; refresh(); },
  'feel-pause': () => {
    const was = pauseOn(), list = S.settings.rankPauses = (S.settings.rankPauses || []).slice(), today = dk(), open = list.find((p) => !p.e);
    if (open) { if (open.s === today) list.splice(list.indexOf(open), 1); else open.e = today; } else list.push({ s: today });
    save(); closeSheet(); render(); toast(was ? 'Pause terminée : bon retour !' : 'Rang en pause. Soigne-toi bien');
  },
  'feel-go': (el) => {
    const v = el.dataset.v, tpl = UI.feel.tpl;
    if (v === 'rest') {
      closeSheet();
      setTimeout(() => { UI.foodDay = null; openActivity(null, true); Object.assign(UI.act, { sport: 'walk', min: 15, int: 'easy' });   // sous les 20 min : un jour de repos ne devient pas une séance, sauf si on marche plus refreshActivity();
        const b = document.querySelector('#sheet-body .act-sheet'); if (b) b.insertAdjacentHTML('afterbegin', '<p class="small muted feel-rest">Ou ferme cette fiche : un jour de repos, c\'est aussi avancer.</p>'); }, 380);
      return;
    }
    closeSheet();
    startSession(tpl, { soft: v === 'soft' || v === 'short', short: v === 'short' });
  },
};
