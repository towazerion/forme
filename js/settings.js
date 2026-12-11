'use strict';
/* Forme · settings.js : Réglages.
   Les fichiers js/*.js se chargent dans l'ordre d'index.html et partagent leurs variables. */

/* ---------- Réglages (seul endroit où l'on modifie) ---------- */
VIEWS.settings = () => {
  const st = S.settings;
  if (UI.editTpl) return editTplView(tplById(UI.editTpl));
  return `
  <div class="section-label">Programme</div>
  <div class="card list">
    ${S.templates.map((t) => `<button class="ex-row" data-action="edit-tpl" data-id="${t.id}"><span class="grow"><b>${t.emergency ? ic('zap', 'zap') : ''}${esc(t.name)}</b><br>
      <span class="small muted">${t.exercises.length ? `${t.exercises.length} exercices` : 'à construire'}${t.rotation ? ' · rotation' : t.emergency ? ' · secours' : ''}</span>
      <span class="badges">${[...new Set(t.exercises.map((x) => groupOf(x.name)).filter(Boolean))].map((g) => muscleBadge(g, 22)).join('')}</span></span>${ic('chevR', 'chev')}</button>`).join('')}
    <button class="plain block" data-action="t-add" style="margin-top:8px">+ Nouvelle séance</button>
  </div>
  <div class="section-label">Objectif de poids</div>
  <div class="card">
    ${st.plan.map((p, i) => `<div class="grid2" style="margin-bottom:8px">
      <label class="field"><span>${['Départ', 'Étape', 'Objectif'][i] || 'Point'}</span><input type="date" data-plan="${i}" data-pf="date" value="${p.date}"></label>
      <label class="field"><span>kg</span><input type="number" inputmode="decimal" step="0.1" data-plan="${i}" data-pf="kg" value="${p.kg}"></label></div>`).join('')}
  </div>
  <div class="section-label">Nutrition</div>
  <div class="card">
    <div class="grid2">
      <label class="field"><span>Calories / jour</span><input type="number" inputmode="numeric" step="50" data-setting="kcal" value="${st.kcal}"></label>
      <label class="field"><span>Protéines (g)</span><input type="number" inputmode="numeric" step="5" data-setting="protein" value="${st.protein}"></label>
    </div>
  </div>
  <div class="section-label">Général</div>
  <div class="card">
    <label class="field" style="margin-bottom:10px"><span>Prénom ou pseudo</span><input maxlength="20" data-setting="name" value="${esc(st.name || '')}"></label>
    <div class="grid2">
      <label class="field" style="grid-column:1/-1"><span>Séances par semaine</span><input type="number" inputmode="numeric" data-setting="perWeek" value="${st.perWeek}"></label>
    </div>
    <div class="switch-row theme-row"><span><b>Thème</b><small>${st.theme === 'auto' || !st.theme ? 'Suit le réglage du téléphone' : st.theme === 'dark' ? 'Toujours sombre' : 'Toujours clair'}</small></span>
      <div class="seg mini portion-mode" role="group" aria-label="Thème">${[['auto', 'Auto'], ['light', 'Clair'], ['dark', 'Sombre']].map(([v, l]) => `<button class="${(st.theme || 'auto') === v ? 'on' : ''}" data-action="theme" data-t="${v}">${l}</button>`).join('')}</div></div>
    <label class="switch-row"><span><b>Sons</b><small>Bip de fin de repos et de record</small></span><input type="checkbox" class="switch" data-setting="sound" ${st.sound ? 'checked' : ''}></label>
    <label class="switch-row"><span><b>Notification</b><small>Fin de repos quand l'app est en arrière-plan</small></span><input type="checkbox" class="switch" data-setting="notif" ${st.notif ? 'checked' : ''}></label>
    <button class="plain block" style="margin-top:10px" data-action="ob-replay">Revoir la présentation</button>
  </div>
  <div class="section-label">Données</div>
  <div class="card">
    <p class="small muted" style="margin-bottom:12px">Tout reste sur ce téléphone, photos comprises. Sauvegarde de temps en temps : le fichier peut être envoyé sur ton Drive ou par message.${S.lastBackup ? ` Dernière sauvegarde : ${fmtDate(S.lastBackup, { day: 'numeric', month: 'long' })}.` : ''}</p>
    <div class="grid3"><button data-action="export">Sauver</button><button data-action="import">Restaurer</button><button class="danger" data-action="reset">Effacer</button></div>
    <input type="file" id="import-file" accept="application/json,.json" hidden>
  </div>`;
};

function editTplView(t) {
  if (!t) { UI.editTpl = null; return VIEWS.settings(); }
  const f = (x, k, label, attrs = 'type="number" inputmode="decimal"') => `<label class="field"><span>${label}</span><input ${attrs} value="${x[k] ?? ''}" data-xid="${x.id}" data-xf="${k}"></label>`;
  return `
  <button class="plain" data-action="edit-tpl" data-id="" style="margin:0 0 10px 0">${ic('chevL')}Réglages</button>
  <div class="card">
    <label class="field"><span>Nom de la séance</span><input value="${esc(t.name)}" data-tid="${t.id}" data-tf="name"></label>
    <label class="row nowrap small" style="margin-top:12px"><input type="checkbox" data-tid="${t.id}" data-tf="rotation" ${t.rotation ? 'checked' : ''}> Dans la rotation</label>
  </div>
  ${t.exercises.map((x, i) => `<div class="card">
    <div class="row nowrap">${muscleBadge(groupOf(x.name), 34)}<input class="grow" value="${esc(x.name)}" data-xid="${x.id}" data-xf="name" style="font-weight:650" aria-label="Nom">
      <button class="icon" data-action="x-up" data-i="${i}" ${i ? '' : 'disabled'} aria-label="Monter">${ic('up')}</button>
      <button class="icon danger" data-action="x-del" data-i="${i}" aria-label="Supprimer">${ic('x')}</button></div>
    <div class="grid3" style="margin-top:10px">${f(x, 'sets', 'Séries', 'type="number" inputmode="numeric"')}${f(x, 'w', 'Charge (kg)')}${f(x, 'inc', 'Palier (kg)')}
      ${f(x, 'min', 'Reps min', 'type="number" inputmode="numeric"')}${f(x, 'reps', 'Reps visées', 'type="number" inputmode="numeric"')}${f(x, 'max', 'Reps max', 'type="number" inputmode="numeric"')}
      ${f(x, 'rest', 'Repos (s)', 'type="number" inputmode="numeric"')}</div>
    <input style="margin-top:10px" value="${esc(x.note)}" placeholder="Note (optionnelle)" data-xid="${x.id}" data-xf="note">
  </div>`).join('')}
  <button class="primary block big with-ic" data-action="x-add">${ic('plus')}Ajouter un exercice</button>
  <button class="block danger" style="margin-top:10px" data-action="t-del">Supprimer cette séance</button>`;
}
