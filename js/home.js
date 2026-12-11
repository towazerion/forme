'use strict';
/* Forme · home.js : Écran d'accueil et liste d'aliments à ajouter.
   Les fichiers js/*.js se chargent dans l'ordre d'index.html et partagent leurs variables. */

/* ---------- Accueil ---------- */
/* Mascotte « Kettle », le coach : un petit kettlebell au bandeau de la couleur d'accent. Humeurs : happy, proud, wink. */
let mascN = 0;
function mascot(mood = 'happy', size = 120, cls = '') {
  const id = `ma${++mascN}`;
  const eyes = mood === 'proud'
    ? '<path d="M200 302 Q214 284 228 302 M284 302 Q298 284 312 302" fill="none" stroke="#1d1d1f" stroke-width="10" stroke-linecap="round"/>'
    : mood === 'wink'
      ? '<ellipse cx="214" cy="300" rx="15" ry="19" fill="#1d1d1f"/><circle cx="219" cy="293" r="5.5" fill="#fff"/><path d="M284 302 Q298 290 312 302" fill="none" stroke="#1d1d1f" stroke-width="10" stroke-linecap="round"/>'
      : '<ellipse cx="214" cy="300" rx="15" ry="19" fill="#1d1d1f"/><ellipse cx="298" cy="300" rx="15" ry="19" fill="#1d1d1f"/><circle cx="219" cy="293" r="5.5" fill="#fff"/><circle cx="303" cy="293" r="5.5" fill="#fff"/>';
  const mouth = mood === 'proud' ? '<path d="M228 332 Q256 372 284 332 Z" fill="#1d1d1f"/><path d="M240 348 Q256 360 272 348" fill="#ff8a9b"/>' : '<path d="M232 336 Q256 362 280 336" fill="none" stroke="#1d1d1f" stroke-width="10" stroke-linecap="round"/>';
  return `<svg class="mascot ${cls}" width="${size}" height="${size}" viewBox="100 110 330 345" aria-hidden="true">
    <defs><linearGradient id="${id}b" x1="0" y1="0" x2=".4" y2="1"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#dddcd7"/></linearGradient>
      <clipPath id="${id}c"><circle cx="256" cy="304" r="124"/></clipPath></defs>
    <ellipse cx="256" cy="438" rx="100" ry="12" fill="#000" opacity=".16"/>
    <path d="M180 236 C172 128 340 128 332 236" fill="none" stroke="#0f0f10" stroke-opacity=".3" stroke-width="50" stroke-linecap="round"/>
    <path d="M180 236 C172 128 340 128 332 236" fill="none" stroke="#ecebe7" stroke-width="40" stroke-linecap="round"/>
    <circle cx="256" cy="304" r="124" fill="url(#${id}b)" stroke="#0f0f10" stroke-opacity=".14" stroke-width="4"/>
    <g clip-path="url(#${id}c)"><rect x="120" y="222" width="272" height="34" fill="var(--accent, #c6f432)"/><rect x="120" y="250" width="272" height="6" fill="#0f0f10" opacity=".16"/></g>
    <path d="M374 240 l40 -18 l-8 28 z M374 246 l34 18 l-28 10 z" fill="var(--accent, #c6f432)"/>
    ${eyes}
    <ellipse cx="184" cy="340" rx="17" ry="10" fill="#ff8a9b" opacity=".55"/><ellipse cx="328" cy="340" rx="17" ry="10" fill="#ff8a9b" opacity=".55"/>
    ${mouth}
  </svg>`;
}

VIEWS.home = () => {
  const today = dk();
  const nx = nextTemplate();
  const done = new Set(S.sessions.map((s) => s.date));
  const ws = weekStart(today);
  const nWeek = S.sessions.filter((s) => s.date >= ws).length;
  const week = [...Array(7)].map((_, i) => {
    const k = addDays(ws, i);
    return `<div><div class="d">${DAYS[fromKey(k).getDay()][0]}</div><div class="dot ${done.has(k) ? 'done' : ''} ${k === today ? 'today' : ''}"></div></div>`;
  }).join('');
  const W = weightStatus();
  const gained = W.now != null && W.start ? W.now - W.start.kg : 0;
  const toGo = W.final && W.start ? W.final.kg - W.start.kg : 0;
  const st = streak();
  const sessionToday = done.has(today), foodToday = foodStatus(today), weighed = !!W.today;

  // 1. Aujourd'hui : série, les 3 choses du jour, la semaine
  const task = (ok, icon, label, sub, action, cls = '', more = '') => `<button class="task ${cls} ${ok ? 'ok' : ''}" ${action ? `data-action="${action}"` : 'disabled'}>
    <span class="task-ic">${ic(ok ? 'check' : icon)}</span><b>${label}</b><small>${sub}</small>${more}</button>`;
  const kPct = Math.min(100, Math.round((kcalToday() / S.settings.kcal) * 100));
  const streakCard = `<div class="card streak-card ${st.todayOn ? 'lit' : ''}">
    <div class="row nowrap" style="gap:14px">
      <div class="flame">${ic('flame')}</div>
      <div class="grow"><div class="streak-n"><span class="hl">${st.n}</span><small> jour${st.n > 1 ? 's' : ''} d'affilée</small></div>
        <div class="small muted">${st.todayOn ? 'Série validée aujourd\'hui' : st.n ? 'Valide une séance ou tes calories pour la garder' : 'Séance ou calories atteintes : ta série démarre'}${st.best > st.n ? ` · record ${st.best}` : ''}</div></div>
    </div>
    <div class="tasks">
      ${task(sessionToday, 'dumbbell', 'Séance', sessionToday ? 'faite' : 'à faire', sessionToday ? '' : 'hero-open', 't-sess')}
      ${task(foodToday === 'ok', 'food', 'Calories', foodToday === 'ok' ? 'atteintes' : `${kcalToday()} / ${S.settings.kcal}`, 'meal-add', 't-food', foodToday === 'ok' ? '' : `<i class="task-bar"><i style="width:${kPct}%"></i></i>`)}
      ${task(weighed, 'scale', 'Pesée', weighed ? `${kg(W.today.kg)} kg` : 'à faire', 'weigh', 't-weigh')}
    </div>
    <div class="week-strip"><span class="small muted">Semaine</span><div class="week mini">${week}</div><span class="pill ${nWeek >= S.settings.perWeek ? 'green' : ''}">${nWeek}/${S.settings.perWeek}</span></div>
    ${challengeLine()}
  </div>`;

  // 2. Prochaine séance : repliée (nom, durée, muscles, Démarrer), dépliable pour voir les exercices
  const mins = nx ? Math.round(nx.exercises.reduce((m, x) => m + x.sets * ((x.rest || 90) + 45), 0) / 60 / 5) * 5 : 0;
  const groups = nx ? [...new Set(nx.exercises.map((x) => groupOf(x.name)).filter(Boolean))] : [];
  const open = !!S.settings.heroOpen;
  const rec = recovery(), busy = groups.filter((g) => recState(rec, g) !== 'ready');
  const hero = nx ? `
    <div class="card hero fold ${open ? 'open' : ''}" id="hero">
      <button class="fold-head" data-action="hero-toggle" aria-expanded="${open}">
        <span class="grow"><span class="sub">${sessionToday ? 'Séance du jour faite · prochaine' : 'Prochaine séance'}</span>
          <span class="hero-title">${esc(nx.name)}</span>
          <span class="hero-meta">${nx.exercises.length} exercices · ~${mins} min</span></span>
        <span class="fold-chev">${ic('chevR')}</span>
      </button>
      <div class="hero-muscles">${groups.map((g) => `<span class="mrec ${recState(rec, g)}">${muscleBadge(g, 30)}</span>`).join('')}</div>
      ${busy.length ? `<div class="rec-note ${busy.some((g) => recState(rec, g) === 'tired') ? 'tired' : ''}">${ic('history')}<span>${groupsTxt(busy)} encore en récupération : vas-y plus doucement, ou choisis une autre séance.</span></div>` : ''}
      <div class="fold-body"><div>
        <div class="plan-list">${nx.exercises.map((x) => `<div class="plan-row">${muscleBadge(groupOf(x.name))}<span>${esc(x.name)}</span><b>${x.sets}×${x.reps}${x.w ? ` · ${kg(x.w)} kg` : ''}</b></div>`).join('')}</div>
      </div></div>
      <button class="primary block big with-ic" data-action="start" data-tpl="${nx.id}">${ic('play')}Démarrer</button>
      <button class="plain block" data-action="other-session" style="margin-top:6px">Faire une autre séance</button>
    </div>` : `<div class="card empty-card">${mascot('wink', 96)}<p class="empty" style="margin-top:6px">Aucune séance dans ton programme.</p><button class="tinted block" style="margin-top:10px" data-action="goto" data-tab="settings">Créer mon programme</button></div>`;

  // 3. Poids : une ligne, la barre, l'écart
  return `${backupUrgent() ? backupCard() : ''}${hero}${streakCard}
  <button class="card weight-card" data-action="goto" data-tab="progress" data-p="body" aria-label="Poids : voir ma courbe">
    <div class="row between nowrap"><div><div class="sub">Poids</div><div class="metric">${W.now != null ? kg(W.now) : '–'}<small>kg</small></div></div>
      <div style="text-align:right"><div class="sub">Objectif</div><div class="metric dim">${W.final ? kg(W.final.kg) : '–'}<small>kg</small></div></div></div>
    <div style="margin:12px 0 6px">${bar(gained, toGo)}</div>
    <div class="row between small muted"><span>${gained >= 0 ? '+' : ''}${kg(gained)} kg sur ${kg(toGo)}</span>
      <span style="color:${W.gap == null ? 'inherit' : W.gap >= -0.2 ? 'var(--green-ink)' : 'var(--orange-ink)'}">${W.gap == null ? '' : W.gap >= -0.2 ? 'dans les temps' : `${kg(-W.gap)} kg de retard`}</span></div>
    ${nutritionAdvice() ? `<div class="note info" style="margin-top:10px">${ic('bulb')}Un conseil nutrition t'attend dans l'onglet Nutrition.</div>` : ''}
  </button>
  ${backupDue() && !backupUrgent() ? backupCard() : ''}`;
};

/* Sauvegarde : rappel chaque semaine, en haut de l'accueil (et en orange) au-delà de 2 semaines. */
const backupAge = () => (S.lastBackup ? daysBetween(S.lastBackup, dk()) : Infinity);
const backupDue = () => S.sessions.length >= 2 && backupAge() >= 7;
const backupUrgent = () => backupDue() && (backupAge() >= 14 || (!S.lastBackup && S.sessions.length >= 6));
const backupCard = () => `<div class="card soft backup-card ${backupUrgent() ? 'urgent' : ''} row nowrap">${ic('shield', 'big-ic')}<div class="grow"><b>Sauvegarde tes données</b><br>
    <span class="small muted">${S.lastBackup ? `Dernière sauvegarde il y a ${backupAge()} jours` : 'Aucune sauvegarde pour l\'instant'} · tout est sur ce téléphone</span></div>
    <button class="tinted" data-action="export">Sauver</button></div>`;

/* Collations faciles et caloriques (valeurs approximatives). */
const SNACKS = [
  { n: 'Shaker maison', d: '300 ml de lait entier, 40 g de flocons d\'avoine, 1 banane, 1 c. à soupe de beurre de cacahuète (au mixeur)', kcal: 620, p: 24, c: 75, f: 24 },
  { n: 'Fromage blanc gourmand', d: '200 g de fromage blanc, 40 g de granola, 1 c. à soupe de miel', kcal: 420, p: 20, c: 55, f: 10 },
  { n: 'Tartines beurre de cacahuète', d: '2 tranches de pain complet, 2 c. à soupe de beurre de cacahuète, 1 banane', kcal: 520, p: 17, c: 60, f: 22 },
  { n: 'Œufs et pain', d: '3 œufs brouillés, 1 tranche de pain, un peu de fromage râpé', kcal: 430, p: 27, c: 25, f: 25 },
  { n: 'Wrap thon', d: '1 grande tortilla, 1 boîte de thon, 1 c. à soupe de mayonnaise, salade', kcal: 480, p: 32, c: 40, f: 18 },
  { n: 'Poignée d\'oléagineux', d: '40 g d\'amandes ou de noix de cajou, à grignoter', kcal: 240, p: 8, c: 8, f: 20 },
  { n: 'Riz au lait', d: '1 pot de riz au lait (ou semoule au lait)', kcal: 200, p: 6, c: 32, f: 5 },
  { n: 'Huile d\'olive en plus', d: '1 c. à soupe dans tes pâtes, ton riz ou ta salade : le plus facile, ça ne cale pas', kcal: 120, p: 0, c: 0, f: 13 },
  { n: 'Skyr et fruits secs', d: '1 skyr, 30 g de raisins secs ou de dattes', kcal: 240, p: 16, c: 40, f: 0 },
  { n: 'Lait chocolaté', d: '500 ml de lait entier avec du cacao : se boit en 1 minute', kcal: 380, p: 17, c: 45, f: 17 },
];

/* Aliments et plats courants (portion type, valeurs approximatives). */
// [nom, kcal, protéines, glucides, lipides (pour 1 portion), moments (P petit-déj, D déjeuner, C collation, S dîner), grammes (ou ml) d'une portion, unité]
// Avec un poids, l'aliment se règle aussi au gramme près (riz, pâtes, viande…). La recherche fouille aussi BASE puis CIQUAL (foods.js, Anses Ciqual 2025).
const FOODS = [
  ['Bol de céréales + lait', 350, 10, 60, 6, 'P'], ['Flocons d\'avoine + lait', 380, 16, 50, 12, 'PC', 60], ['Tartines beurre-confiture (2)', 320, 6, 45, 13, 'P'],
  ['Croissant', 230, 4, 26, 12, 'P'], ['Jus d\'orange', 110, 2, 24, 0, 'P', 250, 'ml'], ['Café au lait', 70, 4, 6, 3, 'P'],
  ['Lait entier', 160, 8, 12, 9, 'PC', 250, 'ml'], ['Whey (1 dose) + lait', 280, 30, 15, 9, 'PC'],
  ['Yaourt nature', 60, 5, 5, 3, 'PCS'], ['Fromage blanc', 150, 15, 8, 6, 'PCS', 200], ['Banane', 100, 1, 23, 0, 'PC'], ['Pomme', 80, 0, 18, 0, 'C'],
  ['Amandes', 180, 6, 3, 16, 'C', 30], ['Beurre de cacahuète', 190, 8, 5, 16, 'PC', 32],
  ['Pâtes cuites', 390, 14, 77, 2, 'DS', 250], ['Riz cuit', 260, 5, 56, 1, 'DS', 200], ['Pommes de terre', 230, 6, 51, 0, 'DS', 300], ['Lentilles cuites', 230, 18, 34, 1, 'DS', 200],
  ['Blanc de poulet', 165, 35, 0, 4, 'DS', 150], ['Steak haché 5 %', 160, 26, 0, 6, 'DS', 125], ['Saumon', 250, 25, 0, 15, 'DS', 125], ['Thon en boîte', 160, 36, 0, 1, 'DS', 140],
  ['Assiette poulet-riz', 520, 42, 60, 8, 'DS'], ['Salade composée', 450, 20, 30, 25, 'DS'], ['Omelette 3 œufs', 260, 20, 1, 20, 'PDS'], ['2 œufs', 150, 13, 1, 10, 'PS'],
  ['Pain', 250, 8, 50, 2, 'PDS', 100], ['Fromage', 110, 7, 0, 9, 'DS', 30], ['Avocat', 240, 3, 2, 22, 'DS'], ['Huile d\'olive (1 c. à soupe)', 120, 0, 0, 13, 'DS'],
  ['Sandwich jambon-beurre', 420, 18, 50, 16, 'DC'], ['Burger fast-food', 550, 28, 45, 26, 'DS'], ['Menu burger + frites', 1000, 32, 110, 48, 'DS'], ['Pizza (moitié)', 650, 28, 75, 25, 'DS'], ['Kebab', 800, 35, 75, 38, 'DS'], ['Sushis (12 pièces)', 500, 20, 85, 8, 'DS'],
];
const SLOT_CODE = { 'Petit-déj': 'P', 'Déjeuner': 'D', 'Collation': 'C', 'Dîner': 'S' };

/** Repas déjà notés, du plus fréquent au moins fréquent (pour les ajouter en un geste). */
function recentMeals() {
  const n = new Map();
  for (const day of Object.values(S.meals || {})) for (const m of day) {
    const k = norm(m.name), e = n.get(k) || { name: m.name, kcal: m.bk ?? m.kcal, p: m.bp ?? m.p, c: m.bc, f: m.bf, g: m.g, u: m.u, count: 0, slots: new Set() };
    e.count++; if (m.slot) e.slots.add(m.slot); n.set(k, e);
  }
  return [...n.values()].sort((a, b) => b.count - a.count).slice(0, 8);
}
const SLOTS = ['Petit-déj', 'Déjeuner', 'Collation', 'Dîner'];
const slotNow = () => { const h = new Date().getHours(); return h < 11 ? 'Petit-déj' : h < 15 ? 'Déjeuner' : h < 18.5 ? 'Collation' : 'Dîner'; };

function mealListHTML(q = '') {
  const f = fold(q), slot = UI.mealSlot || slotNow(), code = SLOT_CODE[slot] || '';
  const row = (x) => `<button class="food-row" data-action="meal-pick" data-name="${esc(x.n)}" data-kcal="${x.k}" data-p="${x.p}"${x.c != null ? ` data-c="${x.c}" data-f="${x.f}"` : ''}${x.g ? ` data-g="${x.g}" data-u="${x.u || 'g'}"` : ''}>
    <span class="grow"><b>${esc(x.n)}</b><br><span class="small muted">${x.g ? `${x.g} ${x.u || 'g'} · ` : ''}${x.k} kcal · ${Math.round(x.p)} g prot.</span></span>${ic('plus')}</button>`;
  const fromMeal = (m) => ({ n: m.name, k: m.kcal, p: m.p, c: m.c, f: m.f, g: m.g, u: m.u });
  const match = (n) => !f || fold(n).includes(f);
  // tes repas déjà notés : ceux de ce moment de la journée d'abord
  const recAll = recentMeals().filter((m) => match(m.name));
  const rec = recAll.filter((m) => m.slots.has(slot)), recOther = recAll.filter((m) => !m.slots.has(slot));
  const items = [...FOODS.map(([n, k, p, c, f, s, g, u]) => ({ n, k, p, c, f, s, g, u })), ...SNACKS.map((x) => ({ n: x.n, k: x.kcal, p: x.p, c: x.c, f: x.f, s: 'C' }))].filter((x) => match(x.n));
  const known = new Set(recAll.map((m) => norm(m.name)));
  // au déjeuner et au dîner, les plats passent avant les petits extras (yaourt, œufs…)
  const extra = (x) => (code === 'D' || code === 'S') && /[PC]/.test(x.s) ? 1 : 0;
  const fit = items.filter((x) => x.s.includes(code) && !known.has(norm(x.n))).sort((a, b) => extra(a) - extra(b));
  const other = [...recOther.map(fromMeal), ...items.filter((x) => !x.s.includes(code) && !known.has(norm(x.n)))];
  // en recherche : la base d'aliments (foods.js), une portion habituelle, réglable au gramme
  const seen = new Set([...recAll.map((m) => norm(m.name)), ...items.map((x) => norm(x.n))]);
  const base = !f ? [] : BASE.filter(([n]) => fold(n).includes(f) && !seen.has(norm(n)))
    .sort((a, b) => (fold(a[0]).startsWith(f) ? 0 : 1) - (fold(b[0]).startsWith(f) ? 0 : 1)).slice(0, 25)
    .map(([n, k, p, c, fat, g, u]) => ({ n, k: Math.round((k * g) / 100), p: round1((p * g) / 100), c: round1((c * g) / 100), f: round1((fat * g) / 100), g, u }));
  // puis le reste de la table Ciqual (noms officiels, 100 g proposés) : tous les mots tapés doivent y être
  const words = f.split(/\s+/).filter(Boolean);
  if (f && typeof CIQUAL === 'undefined') loadCiqual();
  const ciq = !f || base.length >= 25 ? [] : (typeof CIQUAL === 'undefined' ? [] : CIQUAL)
    .filter(([n]) => { const x = fold(n); return words.every((w) => x.includes(w)); })
    .sort((a, b) => (fold(a[0]).startsWith(f) ? 0 : 1) - (fold(b[0]).startsWith(f) ? 0 : 1) || a[0].length - b[0].length)
    .slice(0, 25 - base.length)
    .map(([n, k, p, c, fat]) => ({ n, k, p, c, f: fat, g: 100 }));
  const lower = slot === 'Petit-déj' ? 'le petit-déj' : slot === 'Collation' ? 'la collation' : `le ${slot.toLowerCase()}`;
  // « Comme hier » : refaire le même repas qu'hier à ce moment, en un geste
  const y = f ? [] : mealsOf(addDays(fday(), -1)).filter((m) => m.slot === slot);
  const copy = y.length ? `<button class="copy-meal" data-action="meal-copy" data-s="${slot}">${ic('history')}<span class="grow"><b>${fday() === dk() ? 'Comme hier' : 'Comme la veille'}</b><br><span class="small muted">${esc(y.map((m) => m.name).join(' + '))} · ${y.reduce((s, m) => s + m.kcal, 0)} kcal</span></span>${ic('plus')}</button>` : '';
  const out = copy + [
    rec.length ? `<div class="section-label">Tes repas</div>${rec.map((m) => row(fromMeal(m))).join('')}` : '',
    fit.length ? `<div class="section-label">Pour ${lower}</div>${fit.map(row).join('')}` : '',
    other.length ? `<div class="section-label">Autres idées</div>${other.map(row).join('')}` : '',
    base.length ? `<div class="section-label">Aliments</div>${base.map(row).join('')}` : '',
    ciq.length ? `<div class="section-label">Table Ciqual · pour 100 g</div>${ciq.map(row).join('')}` : '',
  ].join('');
  return out || '<p class="empty">Rien trouvé. Crée-le avec « Créer un repas perso ».</p>';
}
/** Les ~3 100 aliments Ciqual (ciqual.js, 200 Ko) ne servent qu'en recherche : on les charge à la
    première recherche, pas à l'ouverture. Une fois chargés, la recherche en cours se relance. */
let ciqualLoading = false;
function loadCiqual() {
  if (ciqualLoading || typeof document.createElement !== 'function') return;
  ciqualLoading = true;
  const sc = document.createElement('script');
  sc.src = 'js/ciqual.js';
  sc.onload = () => { const q = $('#meal-q'); if (q && q.value.trim()) q.dispatchEvent(new Event('input', { bubbles: true })); };
  sc.onerror = () => { ciqualLoading = false; };
  document.head.appendChild(sc);
}
