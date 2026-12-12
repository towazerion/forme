'use strict';
/* Forme · main.js : Présentation, actions (data-action) et démarrage de l'app.
   Les fichiers js/*.js se chargent dans l'ordre d'index.html et partagent leurs variables. */

/* ---------------- Présentation au premier lancement ---------------- */
/* Trois étapes : ce que fait l'app, comment on s'en sert, le profil. */
const OB = [
  { art: () => '<img class="ob-logo" src="icons/icon.svg" alt="" width="112" height="112">', t: 'Bienvenue sur Forme',
    p: 'Ton coach de salle. À chaque séance, l\'app te dit quoi faire : exercices, séries, reps et charge. Toi, tu t\'entraînes et tu valides.' },
  { art: () => `${glassSlot('ob', 'ob-obj', 'data-shape="haltere" data-c1="#ff5d73" data-c2="#ff9a3d" data-spin="2.5"')}
      <div class="ob-outcomes">${[['check', 'Série faite'], ['plus', 'Trop facile'], ['x', 'Raté']].map(([i, l]) => `<span>${ic(i)}${l}</span>`).join('')}</div>`,
    t: 'Tu valides, l\'app s\'adapte', p: 'Le repos se lance tout seul après chaque série. Selon tes réponses, les reps puis la charge montent, ou l\'app allège : rien à calculer. Séances et progrès te font monter en rang.' },
  { art: () => '', t: 'Ton profil', p: 'Pour te saluer et régler ton objectif de poids. Tout se change ensuite dans l\'onglet Profil.', name: true },
];

function profileFields() {
  const st = S.settings, plan = [...st.plan].sort((a, b) => a.date.localeCompare(b.date));
  const now = plan[0]?.kg ?? 70, goal = plan[plan.length - 1]?.kg ?? now + 5;
  const nameField = `<input id="ob-name" maxlength="20" placeholder="Ton prénom ou pseudo" value="${esc(st.name || '')}" autocomplete="nickname">`;
  if (S.weights.length) return nameField; // présentation revue : on ne touche pas au profil existant
  return `${nameField}
    <div class="grid2" style="margin-top:10px">
      <label class="field"><span>Poids actuel (kg)</span><input id="ob-kg" type="number" inputmode="decimal" step="0.1" value="${now}"></label>
      <label class="field"><span>Objectif (kg)</span><input id="ob-goal" type="number" inputmode="decimal" step="0.5" value="${goal}"></label>
    </div>
    <label class="field" style="margin-top:10px"><span>En combien de temps ?</span><select id="ob-months">
      ${[3, 6, 9, 12].map((m) => `<option value="${m}" ${m === 6 ? 'selected' : ''}>${m} mois</option>`).join('')}</select></label>`;
}

/** Profil de départ : pesée du jour, objectif de poids, et calories / protéines selon le poids. */
function applyProfile(now, goal, months) {
  if (!now || now < 30 || now > 250) return;
  const k = dk(), end = addDays(k, Math.round((months || 6) * 30.4));
  S.settings.plan = [{ date: k, kg: now }, { date: end, kg: goal && goal > now ? goal : now + 3 }];
  S.weights = S.weights.filter((w) => w.date !== k).concat({ date: k, kg: now });
  if (!S.sessions.length) {
    // repères simples pour une prise de masse : ~45 kcal et ~2,2 g de protéines par kg
    S.settings.kcal = roundTo(now * 45, 100); S.settings.protein = roundTo(now * 2.2, 5);
    S.settings.kcalSince = k; S.settings.seasonStart = k;
  }
}

function renderOnboard() {
  let el = $('#onboard');
  if (S.onboarded) { if (el) { el.classList.add('closing'); setTimeout(() => el.remove(), 350); } return; }
  if (!el) { el = document.createElement('div'); el.id = 'onboard'; el.className = 'onboard'; document.body.appendChild(el); UI.ob = UI.ob || 0; }
  const k = UI.ob || 0, s = OB[k], last = k === OB.length - 1;
  el.innerHTML = `<div class="ob-card card" role="dialog" aria-modal="true">
    ${last ? '' : '<button class="plain ob-skip" data-action="ob-end">Passer</button>'}
    <div class="ob-slide" key="${k}">
      <div class="ob-art">${s.art()}</div>
      <h2 class="ob-title">${s.t}</h2>
      <p class="ob-text">${s.p}</p>
      ${s.name ? profileFields() : ''}
    </div>
    <div class="ob-dots">${OB.map((_, i) => `<i class="${i === k ? 'on' : ''}"></i>`).join('')}</div>
    <button class="primary block big" data-action="${last ? 'ob-end' : 'ob-next'}">${last ? 'C\'est parti' : 'Suivant'}</button>
  </div>`;
  mountGlass(el, ['#ff5d73', '#ff9a3d'], document.documentElement.classList.contains('dark'), 'haltere');
}

/** Barre d'onglets construite une fois : l'indicateur glisse d'un onglet à l'autre. */
function renderTabs() {
  const nav = $('#tabs');
  if (!nav.dataset.ready) {
    nav.innerHTML = '<span class="tab-ind" aria-hidden="true"></span>' + TABS.map(([id, label]) => `<button data-action="goto" data-tab="${id}">
      ${ic(id === 'settings' ? 'user' : id)}<span>${label}</span></button>`).join('');
    nav.dataset.ready = '1';
  }
  nav.style.setProperty('--i', TABS.findIndex(([id]) => id === UI.tab));
  nav.style.setProperty('--n', TABS.length);
  nav.querySelectorAll('button').forEach((b) => (b.dataset.tab === UI.tab ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current')));
}

const TAB_ORDER = TABS.map(([id]) => id);
function go(tab) {
  // toucher l'onglet où l'on est déjà : retour en haut de l'écran
  if (tab === UI.tab && !UI.editTpl && !UI.rank) { window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
  const dir = TAB_ORDER.indexOf(tab) >= TAB_ORDER.indexOf(UI.tab) ? 'fwd' : 'back';
  if (tab === 'food' && UI.tab !== 'food') UI.foodDay = null;
  UI.tab = tab; UI.editTpl = null; UI.rank = false;
  render(true, dir);
}

/* ---------------- Actions ---------------- */

const curItem = (el) => S.active.items[+el.dataset.i];

const ACTIONS = {
  goto: (el) => { if (el.dataset.p) UI.pTab = el.dataset.p; go(el.dataset.tab); },
  start: (el) => { closeSheet(); startSession(el.dataset.tpl); },
  'other-session': () => {
    // la séance qui ménage le mieux les muscles encore fatigués est conseillée
    const rec = recovery(), list = S.templates.filter((t) => t.exercises.length).map((t) => ({ t, f: tplFatigue(t, rec) }));
    const best = [...list].sort((a, b) => a.f.score - b.f.score)[0];
    openChoices('Quelle séance ?', list.map(({ t, f }) => ({
      action: 'start', data: { tpl: t.id },
      html: `<b>${t.emergency ? ic('zap', 'zap') : ''}${esc(t.name)}${t === best.t && list.length > 1 ? ' <span class="pill green">conseillée</span>' : ''}</b>
        <span class="small ${f.busy.length ? 'rec-warn' : 'rec-ok'}">${t.exercises.length} exercices · ${f.busy.length ? `${groupsTxt(f.busy)} en récup` : 'muscles reposés'}</span>`,
    })));
  },

  'open-ex': (el) => { UI.open = +el.dataset.i; render(); },

  'ob-next': () => { UI.ob = (UI.ob || 0) + 1; renderOnboard(); },
  'ob-end': () => {
    const n = $('#ob-name')?.value.trim();
    if (n) S.settings.name = n;
    if ($('#ob-kg')) applyProfile(num($('#ob-kg').value), num($('#ob-goal').value), +$('#ob-months').value);
    S.onboarded = true; UI.ob = 0; save(); render(); renderOnboard();
    // l'app a été ouverte par un lien de défi ou de résumé : on le reprend après la présentation
    if (UI.pendingLink) { const l = UI.pendingLink; UI.pendingLink = null; setTimeout(() => handleIncoming(l, true), 450); }
  },
  theme: (b) => { S.settings.theme = b.dataset.t; save(); applyTheme(true); buzz(8); render(); },
  'remind-day': (b) => { const c = remindCfg(), d = +b.dataset.d; c.days = c.days.includes(d) ? c.days.filter((x) => x !== d) : [...c.days, d].sort(); save(); buzz(8); render(); },
  'remind-ics': () => downloadReminders(),
  'ob-replay': () => { S.onboarded = false; UI.ob = 0; save(); renderOnboard(); },

  // Remplacer un exercice : alternatives du même groupe musculaire
  swap: (el) => {
    const i = +el.dataset.i, it = S.active.items[i];
    const name = it.orig || it.name, g = groupOf(name);
    const groups = g ? [g] : Object.keys(CATALOG);
    const inSession = new Set(S.active.items.map((x) => norm(x.name)));
    const items = groups.flatMap((gr) => CATALOG[gr].filter(([n]) => !inSession.has(norm(n)) && norm(n) !== norm(name)).map(([n]) => {
      const st = exerciseSetup(n);
      return { action: 'swap-pick', data: { i, name: n }, html: `<b>${esc(n)}</b><span class="small muted">${g ? '' : `${gr} · `}${st.w ? `${kg(st.w)} kg` : 'charge à choisir'}</span>` };
    }));
    if (it.orig) items.unshift({ action: 'swap-pick', data: { i, name: it.orig }, html: `<b>Revenir à ${esc(it.orig)}</b><span class="small muted">exercice prévu</span>` });
    openChoices(g ? `Remplacer (${g.toLowerCase()})` : 'Remplacer par', items);
  },
  'swap-pick': (el) => {
    const i = +el.dataset.i, it = S.active.items[i], name = el.dataset.name;
    const orig = it.orig || it.name;
    const apply = (forever) => {
      const st = exerciseSetup(name);
      Object.assign(it, { name, w: st.w, reps: st.reps, min: st.min, max: st.max, inc: st.inc, fails: st.fails, note: '', orig: norm(name) === norm(orig) ? null : orig });
      if (forever && it.orig) {
        const t = tplById(S.active.tplId), x = t?.exercises.find((e) => norm(e.name) === norm(orig));
        if (x) Object.assign(x, { name, w: st.w, reps: st.reps, min: st.min, max: st.max, inc: st.inc, fails: st.fails, note: '' });
        it.orig = null;
      }
      closeSheet(); save(); UI.lastOpen = null; render();
      toast(forever ? 'Programme mis à jour' : 'Remplacé pour aujourd\'hui');
    };
    if (norm(name) === norm(orig)) return apply(false);
    UI.swapApply = apply;
    openChoices(`${name}`, [
      { action: 'swap-scope', data: { f: 0 }, html: '<b>Seulement aujourd\'hui</b><span class="small muted">La prochaine fois, l\'exercice prévu revient</span>' },
      { action: 'swap-scope', data: { f: 1 }, html: '<b>Pour les prochaines séances aussi</b><span class="small muted">Remplace l\'exercice dans le programme</span>' },
    ]);
  },
  'swap-scope': (el) => { UI.swapApply?.(el.dataset.f === '1'); UI.swapApply = null; },

  // Stagnation : propositions
  stuck: (el) => {
    const i = +el.dataset.i, it = S.active.items[i];
    const light = it.w ? Math.max(it.inc, roundTo(it.w * 0.9, it.inc)) : null;
    openChoices('Débloquer la progression', [
      ...(light ? [{ action: 'stuck-light', data: { i }, html: `<b>Alléger et repartir</b><span class="small muted">${kg(it.w)} → ${kg(light)} kg, ${it.min} reps, puis on remonte</span>` }] : []),
      { action: 'swap', data: { i }, html: '<b>Changer d\'exercice</b><span class="small muted">Une variante relance souvent la progression</span>' },
      { action: 'sheet-close', html: '<b>Continuer comme prévu</b><span class="small muted">Sommeil et calories jouent beaucoup : vérifie-les</span>' },
    ]);
  },
  'stuck-light': (el) => {
    const it = S.active.items[+el.dataset.i];
    it.w = Math.max(it.inc, roundTo(it.w * 0.9, it.inc)); it.reps = it.min; it.fails = 0;
    closeSheet(); save(); render(); toast('Charge allégée pour repartir');
  },
  'set-done': (el) => {
    const it = curItem(el);
    it.setsDone = Math.min(it.sets, it.setsDone + 1);
    buzz(30);
    if (it.setsDone < it.sets) startRest(it.rest, `Série ${it.setsDone + 1}/${it.sets} ensuite`);
    else stopTimer();
    UI.justSet = +el.dataset.i;
    save(); render();
    UI.justSet = null;
  },
  'set-undo': (el) => {
    const it = curItem(el); if (!it.setsDone) return;
    it.setsDone--; stopTimer(); buzz(15); save(); render(); toast('Série annulée');
  },
  'measure-add': () => openMeasures(),
  'measure-save': () => saveMeasures(),
  'measure-del': () => { S.measures = S.measures.filter((m) => m.date !== dk()); save(); closeSheet(); render(); toast('Mesure supprimée'); },
  'measure-key': (el) => { UI.mKey = el.dataset.k; render(); },
  ptab: (el) => { UI.pTab = el.dataset.t; buzz(6); render(true); },
  'snacks-open': () => openSnacks(),
  'force-update': (el) => forceUpdate(el),
  'ex-details': () => { UI.exDetails = !UI.exDetails; buzz(6); render(); },
  'set-open': (el) => { UI.setOpen = UI.setOpen === el.dataset.k ? null : el.dataset.k; buzz(6); render(); },
  more: (el) => { UI[el.dataset.k] = !UI[el.dataset.k]; render(); },
  'hist-more': () => { UI.histN = (UI.histN || 6) + 20; render(); },
  'session-open': (el) => openSession(el.dataset.id),
  'session-share': (el) => shareSession(el.dataset.id),
  'share-send': () => shareSend(),
  'session-del': (el) => {
    const s = S.sessions.find((x) => x.id === el.dataset.id); if (!s) return;
    if (!confirm(`Supprimer la séance « ${s.name} » du ${fmtDate(s.date, { day: 'numeric', month: 'long' })} ? Elle sort de l'historique, du rang et de la série. Les charges déjà ajustées pour la prochaine fois ne changent pas.`)) return;
    S.sessions = S.sessions.filter((x) => x !== s); save(); closeSheet(); render(); toast('Séance supprimée');
  },
  'set-w': (el) => {
    const it = curItem(el);
    openStepper({
      title: it.name, sub: 'Charge utilisée', value: it.w ?? 10, step: it.inc || 1, min: 0, max: 400, unit: 'kg',
      onOk: (v) => { it.w = round1(v); save(); render(); },
    });
  },
  'warm-set': (el) => {
    const it = curItem(el), k = +el.dataset.k;
    it.warmDone = (it.warmDone || 0) > k ? k : k + 1;   // toucher une série faite la décoche
    buzz(15); save(); render();
  },
  plates: (el) => openPlates(+el.dataset.i),
  'plate-type': (el) => {
    S.settings.bars = S.settings.bars || {};
    S.settings.bars[norm(S.active.items[+el.dataset.i].name)] = el.dataset.t;
    save(); render(); openPlates(+el.dataset.i);
  },
  outcome: (el) => {
    const it = curItem(el), o = el.dataset.o;
    const commit = (actual = null) => {
      it.outcome = o; it.actual = actual; it.setsDone = it.sets;
      UI.open = null; UI.justDone = o === 'skip' ? null : +el.dataset.i; stopTimer(); buzz(40); save(); render(); UI.justDone = null;
      document.querySelector('.ex-open')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      if (o === 'done') toast(`${it.name} : validé`);
    };
    if (it.w == null && o !== 'skip') { toast('Choisis d\'abord la charge'); return; }
    if (o === 'fail') return openStepper({ title: 'Combien de reps à ta série la plus dure ?', sub: `Objectif : ${it.reps} reps`, value: Math.max(0, it.reps - 2), min: 0, max: it.reps - 1, unit: 'reps', onOk: commit });
    if (o === 'easy') return openStepper({ title: 'Combien de reps tu as pu faire ?', sub: `Objectif : ${it.reps} reps`, value: it.reps + 2, min: it.reps + 1, max: 100, unit: 'reps', onOk: commit });
    commit();
  },
  quit: () => openChoices('Quitter la séance ?', [
    { action: 'finish', html: '<b>Valider ce qui est fait</b><span class="small muted">Les exercices non validés sont ignorés</span>' },
    { action: 'abandon', html: '<b style="color:var(--red)">Abandonner</b><span class="small muted">Rien n\'est enregistré</span>' },
  ]),
  abandon: () => { closeSheet(); S.active = null; stopTimer(); keepAwake(false); save(); render(true, 'zoom'); },
  finish: () => {
    closeSheet();
    if (!S.active.items.some((it) => it.outcome)) { toast('Valide au moins un exercice'); return; }
    finishSession();
  },
  'summary-close': () => { UI.summary = null; UI.tab = 'home'; render(true, 'zoom'); },

  weigh: () => {
    const W = weightStatus();
    UI.weighDay = dk();
    const days = [0, 1, 2].map((i) => addDays(dk(), -i));
    openStepper({
      title: 'Pesée', sub: 'Le matin, à jeun', value: W.today?.kg ?? [...S.weights].sort((a, b) => a.date.localeCompare(b.date)).pop()?.kg ?? S.settings.plan[0]?.kg ?? 70,
      step: 0.1, min: 30, max: 200, unit: 'kg', ok: 'Enregistrer',
      extra: `<div class="chips center" style="margin:-4px 0 14px">${days.map((d, i) => `<button class="chip ${i ? '' : 'on'}" data-action="weigh-day" data-d="${d}">${['Aujourd\'hui', 'Hier', 'Avant-hier'][i]}</button>`).join('')}</div>`,
      onOk: (v) => {
        const before = rankState().lp, d = UI.weighDay || dk();
        S.weights = S.weights.filter((w) => w.date !== d); S.weights.push({ date: d, kg: round1(v) }); save(); render();
        if (rankState().lp === before) toast('Pesée enregistrée'); else rankAfter(before);
      },
    });
  },

  'weigh-day': (el) => { UI.weighDay = el.dataset.d; document.querySelectorAll('[data-action="weigh-day"]').forEach((c) => c.classList.toggle('on', c === el)); const w = S.weights.find((x) => x.date === UI.weighDay); if (w) { SH.value = w.kg; renderStep(true); } },
  step: (el) => { SH.value = round1(Math.min(SH.max, Math.max(SH.min, SH.value + +el.dataset.d * SH.step))); renderStep(true); },
  'sheet-ok': () => { const fn = SH.onOk; closeSheet(); fn?.(SH.value); },
  'sheet-close': () => closeSheet(),
  'timer-add': (el) => shiftTimer(+el.dataset.sec),
  'timer-stop': () => stopTimer(),

  'edit-tpl': (el) => { UI.editTpl = el.dataset.id || null; UI.openX = null; render(true, UI.editTpl ? 'fwd' : 'back'); },
  't-add': () => openChoices('Nouvelle séance', [...Object.entries(MODELS).map(([n, list]) => ({ action: 't-model', data: { m: n }, html: `<b>${esc(n)}</b><span class="mrow">${[...new Set(list.map(groupOf))].map((g) => muscleBadge(g, 22)).join('')}</span>` })),
    { action: 't-model', data: { m: '' }, html: '<b>Séance vide</b><span class="small muted">Tu choisis tes exercices un par un</span>' }]),
  't-model': (el) => {
    const m = el.dataset.m, id = uid();
    const exercises = (MODELS[m] || []).map((n) => newExercise(n));
    S.templates.push({ id, name: m || 'Nouvelle séance', rotation: !!m, exercises });
    closeSheet(); save(); UI.editTpl = id; render(true, 'fwd'); toast(m ? `Séance ${m} créée : ajuste-la si besoin` : 'Séance créée');
  },
  't-del': () => {
    const t = tplById(UI.editTpl);
    if (!confirm(`Supprimer la séance « ${t.name} » ? L'historique est conservé.`)) return;
    S.templates = S.templates.filter((x) => x !== t); UI.editTpl = null; save(); render(true, 'back');
  },
  'x-add': () => openExPicker(),
  'x-pick': (el) => {
    const t = tplById(UI.editTpl); if (!t) return;
    const nx = el.dataset.name ? newExercise(el.dataset.name) : E('Nouvel exercice', 3, [8, 10, 12], null, 2.5, 90);
    t.exercises.push(nx); UI.openX = nx.id;   // déplié : on vérifie ses réglages tout de suite
    closeSheet(); save(); render(); toast(el.dataset.name ? `${el.dataset.name} ajouté` : 'Exercice ajouté : renomme-le');
    setTimeout(() => document.querySelector('#view .card:last-of-type')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 50);
  },
  'x-del': (el) => { const a = tplById(UI.editTpl).exercises; if (confirm(`Retirer « ${a[+el.dataset.i].name} » ?`)) { a.splice(+el.dataset.i, 1); save(); render(); } },
  'x-up': (el) => { const a = tplById(UI.editTpl).exercises, i = +el.dataset.i; if (i < 1) return; [a[i - 1], a[i]] = [a[i], a[i - 1]]; save(); buzz(8); render(); },
  'x-down': (el) => { const a = tplById(UI.editTpl).exercises, i = +el.dataset.i; if (i >= a.length - 1) return; [a[i + 1], a[i]] = [a[i], a[i + 1]]; save(); buzz(8); render(); },
  'x-open': (el) => { UI.openX = UI.openX === el.dataset.id ? null : el.dataset.id; buzz(6); render(); },

  food: (el) => {
    const k = fday(), v = el.dataset.v, before = rankState().lp, sBefore = streak().n;
    if (S.food[k] === v) delete S.food[k]; else S.food[k] = v;
    buzz(20); save(); render();
    rankAfter(before);
    streakAfter(sBefore);
  },
  'celeb-close': () => closeCeleb(),
  'meal-add': (el) => { if (UI.tab !== 'food') UI.foodDay = null; UI.mealSlot = el?.dataset?.s || slotNow(); openMealSheet(); },
  'food-day': (el) => { const d = el.dataset.d; if (!d || d > dk()) return; UI.foodDay = d === dk() ? null : d; buzz(10); render(false, d < (UI.lastFoodDay || dk()) ? 'back' : 'fwd'); UI.lastFoodDay = d; },
  'meal-slot': (el) => {
    UI.mealSlot = el.dataset.s; buzz(10);
    document.querySelectorAll('.chips .chip').forEach((c) => c.classList.toggle('on', c.dataset.s === UI.mealSlot));
    const l = $('#meal-list'); if (l) { l.innerHTML = mealListHTML($('#meal-q')?.value || ''); l.scrollTop = 0; l.classList.remove('swap'); void l.offsetWidth; l.classList.add('swap'); }
  },
  'meal-pick': (el) => openPortion({ name: el.dataset.name, kcal: +el.dataset.kcal, p: +el.dataset.p, c: el.dataset.c != null ? +el.dataset.c : undefined, f: el.dataset.f != null ? +el.dataset.f : undefined, g: +el.dataset.g || 0, unit: el.dataset.u }),
  'meal-back': () => openMealSheet(),
  'meal-custom-open': () => openCustomMeal($('#meal-q')?.value.trim() || ''),
  'scan': () => openScanner(),
  'scan-lookup': () => lookupBarcode($('#scan-code')?.value || ''),
  'meal-edit': (el) => {
    const m = mealsOf(fday()).find((x) => x.id === el.dataset.id); if (!m) return;
    openPortion({ id: m.id, name: m.name, kcal: m.bk ?? m.kcal, p: m.bp ?? m.p, c: m.bc, f: m.bf, q: m.q || 1, g: m.g || 0, unit: m.u, mode: m.m });
  },
  'portion-q': (el) => { UI.portion.q = +el.dataset.q; buzz(10); refreshPortion(); },
  'portion-step': (el) => { UI.portion.q = Math.max(0.5, Math.min(10, Math.round((UI.portion.q + +el.dataset.d) * 2) / 2)); buzz(10); refreshPortion(); },
  'portion-mode': (el) => {
    const P = UI.portion; if (P.mode === el.dataset.m) return;
    P.mode = el.dataset.m;
    if (P.mode === 'q') P.q = Math.max(0.5, Math.round(P.q * 2) / 2); // retour aux portions : la demi-portion la plus proche
    buzz(10); refreshPortion();
  },
  'portion-g': (el) => { const P = UI.portion, g = Math.max(5, Math.min(3000, Math.round((portionGrams(P) + +el.dataset.d) / 5) * 5)); P.q = g / P.g; buzz(10); refreshPortion(); },
  'portion-gset': (el) => { UI.portion.q = +el.dataset.g / UI.portion.g; buzz(10); refreshPortion(); },
  'portion-ok': () => {
    const P = UI.portion;
    if (!(P.q > 0) || portionNums().kc <= 0) { toast('Indique une quantité'); return; }
    closeSheet();
    const extra = P.g ? { g: P.g, u: P.unit || 'g', m: P.mode } : {};
    if (!P.id) return addMeal(P.name, P.kcal, P.p, P.q, { ...extra, c: P.c, f: P.f });
    const k = fday(), m = mealsOf(k).find((x) => x.id === P.id); if (!m) return;
    const before = rankState().lp, sBefore = streak().n, wasOk = foodStatus(k) === 'ok';
    Object.assign(m, { bk: P.kcal, bp: P.p, q: P.q, kcal: Math.round(P.kcal * P.q), p: Math.round(P.p * P.q), ...extra,
      ...(P.c != null ? { bc: P.c, bf: P.f, c: Math.round(P.c * P.q), f: Math.round(P.f * P.q) } : {}) });
    save(); render(); toast(`${m.name} : ${m.kcal} kcal`);
    if (foodStatus(k) === 'ok' && !wasOk) { rankAfter(before); streakAfter(sBefore); }
  },
  'portion-del': () => { const id = UI.portion.id; closeSheet(); const k = fday(); S.meals[k] = mealsOf(k).filter((m) => m.id !== id); save(); render(); toast('Repas supprimé'); },
  'meal-copy': (el) => {
    const from = mealsOf(addDays(fday(), -1)).filter((m) => m.slot === el.dataset.s);
    closeSheet(); addMeals(from.map((m) => ({ name: m.name, kcal: m.bk ?? m.kcal, p: m.bp ?? m.p, c: m.bc, f: m.bf, q: m.q || 1, slot: m.slot, g: m.g, u: m.u, m: m.m })));
  },  'meal-custom': () => {
    const n = $('#meal-n').value.trim(), k = num($('#meal-k').value), p = num($('#meal-p').value) || 0;
    if (!n || !k) { toast('Indique au moins un nom et les calories'); return; }
    const g = Math.round(num($('#meal-g')?.value) || 0);
    closeSheet(); addMeal(n, k, p, 1, g ? { g, u: 'g', m: 'q' } : {});
  },
  'meal-del': (el) => {
    const k = fday();
    S.meals[k] = mealsOf(k).filter((m) => m.id !== el.dataset.id);
    save(); render(); toast('Repas supprimé');
  },
  'hero-toggle': () => { S.settings.heroOpen = !S.settings.heroOpen; save(); const h = $('#hero'); h?.classList.toggle('open', S.settings.heroOpen); h?.querySelector('.fold-head')?.setAttribute('aria-expanded', S.settings.heroOpen); buzz(10); },
  'hero-open': () => { if (!S.settings.heroOpen) ACTIONS['hero-toggle'](); $('#hero')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); },
  'rank-open': () => { closeSheet(); UI.summary = null; UI.tab = 'home'; UI.rank = true; render(true, 'fwd'); },
  'rank-close': () => { UI.rank = false; render(true, 'back'); },
  'kcal-up': () => { S.settings.kcal += 200; S.settings.kcalSince = dk(); save(); render(); toast(`Nouvel objectif : ${S.settings.kcal} kcal`); },
  'kcal-down': () => { S.settings.kcal -= 150; S.settings.kcalSince = dk(); save(); render(); toast(`Nouvel objectif : ${S.settings.kcal} kcal`); },

  'photo-add': () => $('#photo-file').click(),
  'photo-open': (el) => {
    const p = PHOTOS.find((x) => x.id === el.dataset.id);
    if (!p) return;
    $('#sheet-title').textContent = fmtDate(p.date, { day: 'numeric', month: 'long', year: 'numeric' });
    $('#sheet-body').innerHTML = `<img class="photo-big" src="${p.data}" alt="">
      <button class="block danger" data-action="photo-del" data-id="${p.id}">Supprimer la photo</button>
      <button class="plain block" data-action="sheet-close" style="margin-top:6px">Fermer</button>`;
    showSheet();
  },
  'photo-del': async (el) => {
    if (!confirm('Supprimer cette photo ?')) return;
    closeSheet(); await PDB.del(el.dataset.id); await loadPhotos(); render(); toast('Photo supprimée');
  },

  export: async () => {
    const name = `forme-sauvegarde-${dk()}.json`;
    const blob = new Blob([JSON.stringify({ ...S, photos: PHOTOS })], { type: 'application/json' });
    const file = new File([blob], name, { type: 'application/json' });
    try {
      if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], title: 'Sauvegarde Forme' });
      else {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob); a.download = name; a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      }
      S.lastBackup = dk(); save(); render(); toast('Sauvegarde créée');
    } catch (e) { /* partage annulé */ }
  },
  import: () => $('#import-file').click(),
  reset: async () => {
    if (!confirm('Effacer TOUTES tes données, photos comprises ? Action irréversible.')) return;
    localStorage.removeItem(BAK); localStorage.removeItem(BAK_DAY);   // la copie de secours part aussi
    S = defaults(); save(); await PDB.clear().catch(() => {}); PHOTOS = []; UI.tab = 'home'; render(true); renderOnboard(); toast('Données effacées');
  },
};

Object.assign(ACTIONS, ACTIONS_SOCIAL);   // défis, amis, liens (social.js)

document.addEventListener('click', (ev) => {
  const el = ev.target.closest('[data-action]');
  if (!el || el.disabled) return;
  const fn = ACTIONS[el.dataset.action];
  if (fn) { ev.preventDefault(); fn(el); }
});

// Recherche en direct (repas, exercices)
document.addEventListener('input', (ev) => {
  if (ev.target.id === 'meal-q') $('#meal-list').innerHTML = mealListHTML(ev.target.value);
  if (ev.target.id === 'ex-q') $('#ex-list').innerHTML = exListHTML(ev.target.value);
  if (ev.target.id === 'portion-g') typePortionGrams(ev.target.value);
});

// Modifications : uniquement dans Réglages
document.addEventListener('change', (ev) => {
  const t = ev.target;
  if (t.dataset.xid) {
    const x = S.templates.flatMap((tp) => tp.exercises).find((e) => e.id === t.dataset.xid);
    const f = t.dataset.xf;
    if (['sets', 'reps', 'rest', 'min', 'max'].includes(f)) {
      x[f] = Math.max(f === 'rest' ? 0 : 1, parseInt(t.value, 10) || 0);
      if (f === 'min' && x.max < x.min) x.max = x.min;
      if (f === 'max' && x.min > x.max) x.min = x.max;
    }
    else if (f === 'w') x.w = num(t.value);
    else if (f === 'inc') x.inc = Math.max(0.5, num(t.value) || 2.5);
    else x[f] = t.value.trim();
    // l'en-tête de la ligne suit, sans redessiner l'écran (le champ suivant garde le focus)
    const head = t.closest?.('.xcard')?.querySelector('.xhead');
    if (head) { head.querySelector('b').textContent = x.name; head.querySelector('.small').textContent = xSummary(x); }
    return save();
  }
  if (t.dataset.tid) {
    const tp = tplById(t.dataset.tid);
    if (t.dataset.tf === 'name') tp.name = t.value.trim() || 'Séance';
    if (t.dataset.tf === 'rotation') tp.rotation = t.checked;
    return save();
  }
  if (t.dataset.plan !== undefined) {
    const p = S.settings.plan[+t.dataset.plan];
    p[t.dataset.pf] = t.dataset.pf === 'kg' ? num(t.value) : t.value;
    return save();
  }
  if (t.dataset.remind) { remindCfg()[t.dataset.remind] = t.value; save(); return; }
  if (t.dataset.setting) {
    const k = t.dataset.setting, val = t.type === 'checkbox' ? (t.checked ? '1' : '0') : t.value;
    const off = () => { if (t.type === 'checkbox') t.checked = false; else t.value = '0'; };
    if (k === 'notif' && val === '1') {
      if (!('Notification' in window)) { toast('Notifications non disponibles ici'); off(); return; }
      Notification.requestPermission().then((p) => {
        S.settings.notif = p === 'granted'; save();
        if (p !== 'granted') { off(); toast('Notifications refusées par le téléphone'); }
      });
      return;
    }
    if (k === 'name') { S.settings.name = t.value.trim(); return save(); }
    if (k === 'fx') { S.settings.fx = val === '1'; save(); return ambient(); }
    S.settings[k] = k === 'sound' || k === 'notif' ? val === '1' : Math.max(1, num(val) || 1);
    if (k === 'kcal') S.settings.kcalSince = dk();
    return save();
  }
  if (t.id === 'photo-file') {
    const f = t.files[0];
    t.value = '';
    if (!f) return;
    compressPhoto(f).then(async (data) => {
      await PDB.put({ id: uid(), date: dk(), data });
      await loadPhotos(); render(); toast('Photo ajoutée');
    }).catch(() => toast('Impossible de lire cette photo'));
    return;
  }
  if (t.id === 'stat-ex') { UI.statEx = t.value; render(); }
  if (t.id === 'import-file') {
    const f = t.files[0];
    if (!f) return;
    f.text().then(async (txt) => {
      const d = JSON.parse(txt);
      if (!d || !Array.isArray(d.templates) || !Array.isArray(d.sessions)) throw new Error('format');
      if (!confirm('Remplacer les données actuelles par celles du fichier ?')) return;
      const photos = Array.isArray(d.photos) ? d.photos : null;
      delete d.photos;
      localStorage.setItem(KEY, JSON.stringify(d));
      S = load(); save();
      if (photos) { await PDB.clear(); for (const p of photos) if (p?.id && p.data) await PDB.put(p); await loadPhotos(); }
      render(true); toast('Données restaurées');
    }).catch(() => toast('Fichier invalide'));
    t.value = '';
  }
});

// Lecteur d'écran : les choix à bascule (segments, pastilles, options) annoncent s'ils sont sélectionnés.
if (typeof MutationObserver === 'function') {
  let raf = 0;
  const sync = () => { raf = 0; document.querySelectorAll('.seg button, button.chip, button.choice').forEach((b) => b.setAttribute('aria-pressed', b.classList.contains('on'))); };
  new MutationObserver(() => { if (!raf) raf = requestAnimationFrame(sync); }).observe(document.body, { childList: true, subtree: true });
}
// Clavier : les éléments qui ne sont pas de vrais boutons (cases du calendrier) se déclenchent aussi avec Entrée ou Espace.
document.addEventListener('keydown', (e) => {
  const el = e.target.closest?.('[role="button"][data-action]');
  if (el && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); el.click(); }
});

/* ---------- Bouton Retour d'Android (et Échap au clavier) ----------
   Retour ferme d'abord ce qui est ouvert (feuille, fête, rang, édition d'une séance), puis ramène à l'accueil ;
   l'app ne se quitte que depuis l'accueil. Pour cela une entrée « garde » est posée dans l'historique tant qu'il y a
   quelque chose à fermer : Retour la consomme, on ferme, et on la repose s'il reste autre chose. */
function backTarget() {
  if (!$('#sheet').hidden) return () => closeSheet();
  if ($('#celebrate')) return () => closeCeleb();
  if ($('#onboard')) return null;
  if (S.active) return () => ACTIONS.quit();   // en séance : on demande avant de quitter
  if (UI.summary) return () => ACTIONS['summary-close']();
  if (UI.rank) return () => ACTIONS['rank-close']();
  if (UI.editTpl) return () => { UI.editTpl = null; render(true, 'back'); };
  if (UI.tab !== 'home') return () => go('home');
  return null;
}
const NAV = { skip: 0 };
const hasGuard = () => { try { return !!history.state?.formeGuard; } catch (e) { return false; } };
/** Pose ou retire la garde selon qu'il y a quelque chose à fermer. */
function syncBack() {
  try {
    const need = !!backTarget();
    if (need && !hasGuard()) history.pushState({ formeGuard: 1 }, '');
    else if (!need && hasGuard()) { NAV.skip++; history.back(); }
  } catch (e) { /* historique indisponible */ }
}
document.addEventListener('click', () => setTimeout(syncBack, 0));
window.addEventListener('popstate', () => {
  if (NAV.skip) { NAV.skip--; return; }
  const fn = backTarget();
  if (fn) { fn(); setTimeout(syncBack, 0); }
});
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  if (!$('#sheet').hidden) closeSheet(); else if ($('#celebrate')) closeCeleb();
});

let rz;
window.addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => !S.active && AFTER[UI.tab]?.(), 150); });

/* ---------------- Démarrage ---------------- */
applyTheme();
render(false, 'zoom');
renderOnboard();
if (RESTORED) { save(); toast('Données récupérées depuis la copie de secours'); }
// Lien de défi ou de résumé d'un ami : à l'ouverture, ou quand l'app est déjà ouverte
incomingFromUrl();
window.addEventListener('hashchange', incomingFromUrl);
if (S.active) keepAwake(true);
loadPhotos().then(() => { if (PHOTOS.length && UI.tab === 'progress' && !S.active) render(); });
// Demande au navigateur de ne pas effacer les données de l'app pour faire de la place.
navigator.storage?.persist?.().catch(() => {});
/* Mises à jour : l'app s'ouvre depuis le téléphone ; quand une nouvelle version est téléchargée,
   une barre propose « Mettre à jour » (on ne recharge jamais l'app sans le demander). */
function showUpdate(worker) {
  if ($('#update')) return;
  const el = document.createElement('div');
  el.id = 'update'; el.className = 'update-bar';
  el.innerHTML = `<span>${ic('zap')}Nouvelle version prête</span><button class="primary">Mettre à jour</button>`;
  el.querySelector('button').onclick = () => {
    let done = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (!done) { done = true; location.reload(); } });
    worker.postMessage('skip');
    el.querySelector('button').textContent = '…';
  };
  document.body.appendChild(el);
}
/** Bouton « Mettre à jour » du Profil : va chercher la dernière version tout de suite et l'installe ;
    si l'app est déjà à jour, le dit. */
async function forceUpdate(btn) {
  if (!('serviceWorker' in navigator) || !location.protocol.startsWith('http')) { location.reload(); return; }
  btn.disabled = true; btn.textContent = 'Recherche…';
  try {
    const reg = await navigator.serviceWorker.getRegistration();
    if (reg) await reg.update();
    const w = reg && (reg.waiting || reg.installing);
    if (w) {
      btn.textContent = 'Installation…';
      const apply = () => { navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true }); w.postMessage('skip'); };
      if (w.state === 'installed') apply(); else w.addEventListener('statechange', () => { if (w.state === 'installed') apply(); });
      setTimeout(() => location.reload(), 10000);   // filet : on recharge quoi qu'il arrive
      return;
    }
    toast(`Forme est à jour (v${APP_VERSION})`);
  } catch (e) { toast('Pas de connexion : réessaie plus tard'); }
  btn.disabled = false; btn.textContent = 'Mettre à jour';
}
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  navigator.serviceWorker.register('sw.js').then((reg) => {
    const watch = (w) => w && w.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) showUpdate(w); });
    if (reg.waiting && navigator.serviceWorker.controller) showUpdate(reg.waiting);
    watch(reg.installing);
    reg.addEventListener('updatefound', () => watch(reg.installing));
    // revérifier quand on revient sur l'app (elle reste souvent ouverte des jours)
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') reg.update().catch(() => {}); });
  }).catch(() => {});
}
