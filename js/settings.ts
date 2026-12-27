import { plusDot, plusName, plusState, plusTag, plusLine, plusRowHTML } from './plusui.ts';
import { plusOn } from './plus.ts';
import { spendRow, spendVs } from './spend.ts';
import { focusLine } from './focusview.ts';
import { formeProg, daysSum, myDays } from './day.ts';
import { oldProg } from './proglib.ts';
import { render } from './render.ts';
import { newsNew } from './news.ts';
import { FICHES_N } from './content.ts';
import { VIEWS } from './consts.ts';
import { avatar } from './amis.ts';
import { restT, CARDIO, editCardioView, stageLabel, tplDuration, trackOf } from './cardio.ts';
import { cloudOn, cloudState, cloudUser } from './cloud.ts';
import { APP_VERSION, BU, bwv, beforeAt, bwN, bwT, dk, equipPickHTML, esc, fmtDate, groupOf, heightT, kg, muscleBadge, S, tplById, U, UI, z2, PLACES, placeOf, haveOf, haveChips, save, glue } from './core.ts';
import { csvPick } from './importcsv.ts';
import { AVOID, DIETS } from './home.ts';
import { cycleSettingsHTML, cycleSummary, cycleOn } from './cycle.ts';
import { accountHTML, accountSummary, agoTxt, syncLine, othersHTML, shareOn } from './friends.ts';
import { fxOn } from './fx.ts';
import { LANGS, getLang, nf, pl, tr } from './i18n.ts';
import { levelRow } from './level.ts';
import { PZ_PHASES, periodAt, periodDone } from './period.ts';
import { mamaRestHero, mamaAlert, mamaKcal, postInfo, pregInfo, mamaNoGoal } from './mama.ts';
import { DAILY, GOALS, LEVELS, advisedNutrition, kcalWhy, levelUpState, profileOf, recompChoiceHTML, noteOf } from './plan.ts';
import { heroHTML, monthYear, myPublicCard } from './profile.ts';
import { TECHS, TECH_PLUS, streak, uniOf } from './session.ts';
import { appUrl, shareableProgram } from './social.ts';
import { BADGES, badgeDone, badgesCard } from './stats.ts';
import { hasSecret } from './sync.ts';
import { skinName } from './theme.ts';
import { ic, themeTxt, toast } from './ui.ts';

/* Stedy · settings.ts : Réglages.
   Module ES : il importe ce qu'il utilise des autres fichiers de js/ (point d'entrée : js/app.ts). */

/* ---------- Réglages (seul endroit où l'on modifie) ---------- */
VIEWS.settings = () => {
  const st = S.settings;
  if (UI.editTpl) return editTplView(tplById(UI.editTpl));
  const sk = streak();
  const plan = [...st.plan].sort((x, y) => x.date.localeCompare(y.date));
  // réglages rangés par thème, repliés : on n'ouvre que celui dont on a besoin
  const group = (k, icon, title, summary, body) => { const open = UI.setOpen === k; return `<div class="set-g ${open ? 'open' : ''}">
    <button class="set-h" data-action="set-open" data-k="${k}" aria-expanded="${open}">${ic(icon)}<span class="grow"><b>${tr(title)}</b><small>${summary}</small></span>${ic('chevR', 'chev')}</button>
    ${open ? `<div class="set-b">${body}</div>` : ''}</div>`; };
  const pf = profileOf(), G = GOALS[pf.goal] || GOALS.muscle;
  // réglages fins de l'objectif (à la main) : dates et poids du plan, calories et protéines
  const goal = `<p class="small muted" style="margin:0 0 10px">${tr('Pour régler toi-même tes dates et tes chiffres.')}</p>
    ${(mamaNoGoal() ? [] : st.plan).map((p, i) => `<div class="grid2" style="margin-bottom:8px">
      <label class="field"><span>${tr(i === 0 ? 'Départ' : i === st.plan.length - 1 ? 'Objectif' : 'Étape')}</span><input type="date" data-plan="${i}" data-pf="date" value="${p.date}"></label>
      <label class="field"><span>${BU()}</span><input type="number" inputmode="decimal" step="0.1" data-plan="${i}" data-pf="kg" value="${bwv(p.kg)}"></label></div>`).join('')}
    <div class="grid2" style="margin-top:6px">
      ${mamaKcal() != null ? '' : `<label class="field"><span>${tr('Calories / jour')}</span><input type="number" inputmode="numeric" step="50" data-setting="kcal" value="${st.kcal}"></label>`}
      <label class="field"><span>${tr('Protéines (g)')}</span><input type="number" inputmode="numeric" step="5" data-setting="protein" value="${st.protein}"></label>
    </div>`;
  // Mon plan : l'objectif, les chiffres du jour, le calcul conseillé, l'activité de la journée
  // v0.10.231 : grossesse et allaitement ont leurs propres calories (js/mama.ts) : ni « perdre du gras », ni poids visé, ni calcul à appliquer
  const mk = mamaKcal(), preg = mk != null && !!pregInfo(), adv = mk != null ? null : advisedNutrition(pf), end = preg || mamaNoGoal() ? null : plan[plan.length - 1], kcalShown = mk ?? st.kcal;
  const tuned = st.kcalBy != null && st.kcalBy === st.kcal, off = adv && !tuned && Math.abs(adv.kcal - st.kcal) >= 100;
  // objectif saisi à la main au-delà de la butée (plan.ts › kcalBounds) : permis, mais signalé en rouge
  const unsafe = adv && adv.dir !== 0 && (st.kcal < adv.lo || (adv.hi != null && st.kcal > adv.hi));
  // v0.9.31 : « Mon plan » est replié sur une ligne (objectif et chiffres) ; on l'ouvre pour tout régler
  const planHead = `<button class="plan-head" data-action="more" data-k="planOpen" aria-expanded="${!!UI.planOpen}">${ic(preg ? 'heart' : G.icon)}
    <span class="grow"><i class="plan-eye">${tr('Mon objectif')}</i><b>${esc(tr(preg ? 'Grossesse' : G.name))}</b><small>${unsafe ? ic('lock') : ''}${nf(kcalShown)} kcal · ${st.protein} g${end ? ` · ${tr('{w} vers le {d}', { w: bwT(end.kg), d: fmtDate(end.date, { day: 'numeric', month: 'short' }) })}` : ''}</small>${off ? `<small class="plan-off">${tr('Calcul conseillé : {k} kcal', { k: nf(adv.kcal) })}</small>` : ''}</span>${ic('chevR', UI.planOpen ? 'chev open' : 'chev')}</button>`;
  const vs = UI.planOpen && adv ? spendVs() : '';   // v0.10.311 : la dépense mesurée contredit la formule
  const planCard = !UI.planOpen ? `<div class="card plan-card shut">${planHead}</div>` : `<div class="card plan-card">${planHead}
    ${preg ? '' : `<div class="chips goal-chips">${Object.entries<any>(GOALS).map(([k, g]) => `<button class="chip ${pf.goal === k ? 'on' : ''}" data-action="goal-set" data-g="${k}">${ic(g.icon)}${tr(g.name)}</button>`).join('')}</div>`}
    ${mk != null ? `<div style="height:${preg ? 0 : 12}px"></div>` : `<p class="small muted" style="margin:8px 0 12px">${esc(tr(adv?.recomp ? 'Tu montes tes charges petit à petit, avec beaucoup de protéines, et tu manges ce que tu dépenses : le muscle se construit.' : G.desc))}</p>`}
    <div class="plan-tiles">
      <div class="ob-kcal ${unsafe ? 'max' : ''}"><b>${unsafe ? ic('lock') : ''}${nf(kcalShown)}</b><small>${tr('kcal / jour')}</small></div>
      <div><b>${st.protein} g</b><small>${tr('protéines')}</small></div>
      <div><b>${end ? `${bwN(end.kg)}<i>${BU()}</i>` : '–'}</b><small>${end ? tr('vers le {d}', { d: fmtDate(end.date, { day: 'numeric', month: 'short' }) }) : tr(preg ? 'poids visé' : 'objectif')}</small></div>
    </div>
    ${unsafe ? `<p class="ob-limit max">${ic('info')}<span><b>${tr('Au-delà de la limite de Stedy.')}</b> ${adv.minor ? tr('Avant 18 ans, Stedy reste dans la zone conseillée : ton corps grandit encore.') + ' ' : ''}${st.kcal < adv.lo ? tr('Sous {k} kcal par jour, tu perdrais surtout du muscle et de l\'énergie.', { k: nf(adv.lo) }) : tr('Au-delà de {k} kcal par jour, c\'est surtout du gras.', { k: nf(adv.hi) })} ${tr('Pour un objectif aussi poussé, parles-en à un professionnel de santé.')}</span></p>` : ''}
    ${mk != null ? `<div class="note info plan-why">${preg ? tr('Grossesse : ce que tu dépenses, plus le supplément de ton trimestre. Pas de perte de poids ni de poids visé : ton objectif reprendra ensuite.') : postInfo()?.breast ? (postInfo().stage === 'done' || (postInfo().wk >= 8 && postInfo().ok)) ? tr(G.dir < 0 ? 'Allaitement : ce que tu dépenses, plus l\'énergie du lait, moins un peu pour une perte de poids lente.' : 'Allaitement : ce que tu dépenses, plus l\'énergie du lait.') : tr('Allaitement : ce que tu dépenses, plus l\'énergie du lait. Une perte de poids lente sera possible après 8 semaines et le feu vert postnatal.') : tr((postInfo() as any)?.loss ? 'Pour l\'instant, tu manges de quoi garder ton poids : la récupération d\'abord.' : 'Après l\'accouchement : tu manges de quoi garder ton poids. La perte de poids attend 8 semaines et le feu vert postnatal.')}</div>` : ''}
    ${recompChoiceHTML(adv, 'plan-bulk')}
    ${adv ? `<div class="note ${off ? 'warn' : 'info'} plan-why">${off ? `<b>${tr('Calcul conseillé : {k} kcal', { k: nf(adv.kcal) })}</b> ${tr('({d} par rapport à ton objectif actuel).', { d: `${adv.kcal > st.kcal ? '+' : '−'}${nf(Math.abs(adv.kcal - st.kcal))}` })} ` : ''}${tuned ? `<b>${tr('Ajusté d\'après ta balance.')}</b> ${tr('Le calcul de départ donnait {k} kcal.', { k: nf(adv.kcal) })} ` : ''}${esc(kcalWhy(off || tuned ? adv : { ...adv, kcal: st.kcal }, G))}</div>${vs ? `<p class="note info plan-why plan-vs">${vs}</p>` : ''}
      ${off ? `<button class="tinted block" style="margin-top:8px" data-action="kcal-advised">${tr('Appliquer {k} kcal · {p} g', { k: nf(adv.kcal), p: adv.protein })}</button>` : ''}` : ''}
    <div class="plan-lab">${tr('Ta journée, hors sport')}</div>
    <div class="seg mini portion-mode daily-seg" role="group" aria-label="${tr('Activité de la journée')}">${Object.entries<any>(DAILY).map(([k, d]) => `<button class="${(pf.daily || 'sit') === k ? 'on' : ''}" data-action="daily-set" data-v="${k}">${tr(d.short)}</button>`).join('')}</div>
    <p class="small muted" style="margin-top:6px">${tr('Foot, course, vélo… : note-les le jour même dans Nutrition › Sport, ils s\'ajoutent aux calories de ce jour-là.')}</p>
    <button class="prof-line plan-prof" data-action="ob-replay"><span class="grow"><b>${tr('Refaire mon programme')}</b><small>${tr('Adapté à ton objectif, tes charges sont gardées')}</small></span>${ic('chevR', 'chev')}</button>
    <button class="prof-line plan-prof" data-action="pf-edit"><span class="grow"><b>${tr('Mon âge et ma taille')}</b><small>${[pf.age ? tr('{n} ans', { n: pf.age }) : '', pf.height ? heightT(pf.height) : '', esc(tr(LEVELS[pf.level]?.name || 'Débutant'))].filter(Boolean).join(' · ')}</small>
      ${pf.cardio && pf.cardio !== 'none' ? `<small>${tr(pf.cardio === 'main' ? 'Surtout du cardio' : 'Cardio en complément')}${tr(' :')} ${esc(tr((CARDIO[pf.cardioAct] || CARDIO.walk).name).toLowerCase())}</small>` : ''}</span>${ic('chevR', 'chev')}</button>
    ${mk != null ? '' : spendRow('line')}
    <div class="set-g plan-hand ${UI.planHand ? 'open' : ''}"><button class="set-h" data-action="more" data-k="planHand" aria-expanded="${!!UI.planHand}">${ic('sliders')}<span class="grow"><b>${tr('Régler à la main')}</b><small>${[...(mamaNoGoal() ? [] : [tr('dates, poids visé')]), ...(mk != null ? [] : [tr('calories')]), tr('protéines')].join(', ')}</small></span>${ic('chevR', 'chev')}</button>
      ${UI.planHand ? `<div class="set-b">${goal}</div>` : ''}</div>
  </div>`;
  // v0.10.263 : « Mon plan » faisait 1,8 écran ; le matériel et le régime ont leur ligne
  const diet = `<div class="plan-lab">${tr('Ce que tu manges')}</div>
    <div class="chips diet-chips" role="group" aria-label="${tr('Régime alimentaire')}">${Object.entries<any>(DIETS).map(([k, d]) => `<button class="chip ${(st.diet || 'all') === k ? 'on' : ''}" data-action="diet-set" data-v="${k}">${tr(d.name)}</button>`).join('')}</div>
    <div class="plan-lab">${tr('Allergies et intolérances')}</div>
    <div class="chips avoid-chips" role="group" aria-label="${tr('Allergies et intolérances')}">${Object.entries<any>(AVOID).map(([k, l]) => `<button class="chip ${(st.avoid || []).includes(k) ? 'on' : ''}" data-action="avoid-set" data-v="${k}" aria-pressed="${(st.avoid || []).includes(k)}">${tr(l)}</button>`).join('')}</div>
    <p class="small muted" style="margin-top:6px">${(st.avoid || []).length ? `${tr('Vérifie toujours l\'étiquette : un plat peut contenir des traces.')} ` : ''}${tr(st.diet === 'vegan' ? 'Les idées de repas et de collations suivent ce choix. Végan : un complément de vitamine B12 est indispensable, parles-en à ton médecin ou ton pharmacien.' : 'Les idées de repas et de collations suivent ce choix. La recherche trouve toujours tout.')}</p>`;
  const equip = `${equipPickHTML(pf, 'plan-place', 'plan-have', true)}
    <button class="switch-row as-btn" data-action="gear-open"><span><b>${tr('Mes disques, ma barre et mes haltères')}</b><small>${tr('pour ne proposer que des charges qui existent chez toi')}</small></span>${ic('chevR', 'go-ic')}</button>`;
  const general = `<div class="switch-row theme-row lang-row"><span><b>${tr('Langue')}</b><small>${getLang() === 'en' ? tr('Sauf tes propres noms et notes.') : 'English (beta)'}</small></span>
      <div class="seg mini portion-mode" role="group" aria-label="${tr('Langue')}">${LANGS.map(([v, l]) => `<button class="${getLang() === v ? 'on' : ''}" data-action="lang-set" data-l="${v}" lang="${v}">${l}</button>`).join('')}</div></div>
    <div class="switch-row theme-row"><span><b>${tr('Thème')}</b><small>${themeTxt(st.theme)}</small></span>
      <div class="seg mini portion-mode" role="group" aria-label="${tr('Thème')}">${[['auto', 'Auto'], ['light', 'Clair'], ['dark', 'Sombre']].map(([v, l]) => `<button class="${(st.theme || 'auto') === v ? 'on' : ''}" data-action="theme" data-t="${v}">${tr(l)}</button>`).join('')}</div></div>
    <button class="switch-row as-btn" data-action="skin-open"><span><b>${tr('Couleurs')}${plusTag()}</b><small class="skin-now">${skinName()}</small></span>${ic('chevR', 'go-ic')}</button>
    <div class="switch-row unit-row"><span><b>${tr('Unité des charges')}</b><small>${tr('barres, haltères, machines')}</small></span><div class="seg unit-seg" role="group" aria-label="${tr('Unité des charges')}">${['kg', 'lb'].map((u) => `<button class="${(st.unit || 'kg') === u ? 'on' : ''}" data-action="unit-set" data-u="${u}">${u}</button>`).join('')}</div></div>
    <div class="switch-row unit-row"><span><b>${tr('Unité du poids du corps')}</b><small>${tr('pesées, objectif de poids')}</small></span><div class="seg unit-seg" role="group" aria-label="${tr('Unité du poids du corps')}">${['kg', 'lb'].map((u) => `<button class="${(st.bwUnit || 'kg') === u ? 'on' : ''}" data-action="bwunit-set" data-u="${u}">${u}</button>`).join('')}</div></div>
    <div class="switch-row unit-row"><span><b>${tr('Unité des distances')}</b><small>${tr('marche, course, vélo, mensurations')}</small></span><div class="seg unit-seg" role="group" aria-label="${tr('Unité des distances')}">${['km', 'mi'].map((u) => `<button class="${(st.distUnit || 'km') === u ? 'on' : ''}" data-action="dist-set" data-u="${u}">${u}</button>`).join('')}</div></div>
    <label class="switch-row"><span><b>${tr('Suivre l\'eau')}</b><small>${tr('Une ligne dans Nutrition, un appui par verre')}</small></span><input type="checkbox" class="switch" data-setting="waterOff" ${st.waterOff ? '' : 'checked'}></label>
    <label class="switch-row"><span><b>${tr('Fond animé')}</b><small>${tr(!st.fxSet && st.fx !== false && !fxOn() ? 'Coupé d\'office : ce téléphone est un peu juste pour l\'aurore et la 3D. Tu peux le rallumer.' : 'Aurore et objet en 3D ; coupe-le pour économiser la batterie')}</small></span><input type="checkbox" class="switch" data-setting="fx" ${fxOn() ? 'checked' : ''}></label>`;
  // v0.10.262 : « Général » mélangeait 13 réglages ; ce qui sert pendant la séance est à part
  const during = `    <label class="switch-row"><span><b>${tr('Sons')}</b><small>${tr('Bip de fin de repos et de record')}</small></span><input type="checkbox" class="switch" data-setting="sound" ${st.sound ? 'checked' : ''}></label>
    <label class="switch-row"><span><b>${tr('Voix pendant la muscu')}</b><small>${tr(U() === 'lb' ? 'À la fin du repos : « Série 3, 8 répétitions, 130 livres » ; avec les sons' : 'À la fin du repos : « Série 3, 8 répétitions, 60 kilos » ; avec les sons')}</small></span><input type="checkbox" class="switch" data-setting="gymVoice" ${st.gymVoice ? 'checked' : ''}></label>
    <label class="switch-row"><span><b>${tr('Voix pendant le cardio')}</b><small>${tr('Annonce chaque bloc (« Course lente, 2 minutes ») ; avec les sons')}</small></span><input type="checkbox" class="switch" data-setting="voice" ${st.voice !== false ? 'checked' : ''}></label>
    <label class="switch-row"><span><b>${tr('Notification')}</b><small>${tr('Fin de repos et changement de bloc cardio quand l\'app est en arrière-plan')}</small></span><input type="checkbox" class="switch" data-setting="notif" ${st.notif ? 'checked' : ''}></label>
    <label class="switch-row"><span><b>${tr('Alléger après une pause')}</b><small>${tr('Après 10 jours sans séance, tes charges baissent un peu, puis remontent. Coupé : elles ne bougent pas.')}</small></span><input type="checkbox" class="switch" data-setting="easeBack" ${st.easeBack === false ? '' : 'checked'}></label>
    <label class="switch-row"><span><b>${tr('Mode avancé')}</b><small>${tr('Reps en réserve, supersets et séries lourdes, ordre et nombre de séries, cycles de progression')}</small></span><input type="checkbox" class="switch" data-setting="advanced" ${st.advanced ? 'checked' : ''}></label>`;
  const data = dataHTML();
  // v0.10.236 : le point vert de l'avatar mène à quelque chose : la nouveauté est en haut tant qu'on ne l'a pas ouverte
  const newsBtn = `<button class="plain block with-ic news-btn ${newsNew() ? 'fresh' : ''}" data-action="news-open">${ic('bulb')}${tr('Quoi de neuf')}${newsNew() ? `<span class="pill green">${tr('nouveau')}</span>` : ''}</button>`;
  const cyFirst = pf.sex === 'f' || cycleOn(), cyRow = pf.sex === 'm' && !cycleOn() && UI.setOpen !== 'cycle' ? '' : group('cycle', 'drop', 'Cycle menstruel', esc(cycleSummary()), cycleSettingsHTML());   // v0.10.264 : en dernier pour qui ne s'en sert pas
  const me = myPublicCard();
  const nSess = S.sessions.length, bDone = BADGES.filter(badgeDone).length;
  const inRot = S.templates.filter((t) => t.rotation), mainT = inRot.length ? inRot : S.templates.filter((t) => !t.emergency), quick = S.templates.filter((t) => t.emergency && !t.rotation), offT = inRot.length ? S.templates.filter((t) => !t.rotation && !t.emergency) : [];   // v0.10.278 : mon programme d'abord, le reste replié
  const member = plusState() === 'paid';   // v0.10.322 : abonné, la carte Stedy+ sert moins : tout en bas
  const tool = (a: string, i: string, t: string, on = true) => (on ? `<button class="tinted" data-action="${a}">${ic(i)}<span>${tr(t)}</span></button>` : '');
  const tplRow = (t) => `<button class="ex-row" data-action="edit-tpl" data-id="${t.id}"><span class="grow"><b>${t.emergency ? ic('zap', 'zap') : ''}${esc(tr(t.name))}</b><br>
      <span class="small muted">${t.cardio ? `cardio · ${stageLabel(t.cardio)} · ${tplDuration(t)} min` : t.exercises.length ? tr(pl(t.exercises.length) ? '{n} exercices' : '{n} exercice', { n: t.exercises.length }) : tr('à construire')}${t.emergency ? ` · ${tr('pour les jours pressés')}` : ''}</span>
      ${t.cardio ? `<span class="mrow"><span class="cd-ic sm">${ic(CARDIO[trackOf(t.cardio.track).act].icon)}</span></span>` : `<span class="mrow">${[...new Set<any>(t.exercises.map((x) => groupOf(x.name)).filter(Boolean))].map((g) => muscleBadge(g, 22)).join('')}</span>`}</span>${ic('chevR', 'chev')}</button>`;
  return `
  ${newsNew() ? newsBtn : ''}
  <div class="card me-card ${plusOn() ? 'fp-ring' : ''}">
    ${cloudUser() ? `<button class="me-ib l" data-action="prof-preview" aria-label="${tr('Aperçu')}" title="${tr('Aperçu')}">${ic('eye')}</button>` : ''}<button class="me-ib" data-action="profile-card" aria-label="${tr('Partager')}" title="${tr('Partager')}">${ic('share')}</button>
    ${heroHTML({ ...me, tag: plusName(), name: st.name || tr('Toi'), me: true, goal: st.showGoal ? pf.goal : '', per_week: st.showGoal ? st.perWeek : 0,
      line: me.since ? tr('membre depuis {x}', { x: monthYear(me.since) }) : esc(tr(LEVELS[pf.level]?.name || 'Débutant')) }, avatar(me.id, st.name, true, 'xl'))}
    <div class="me-stats">
      <div><b>${nSess}</b><small>${tr(pl(nSess) ? 'séances' : 'séance')}</small></div>
      <div><b>${sk.n}</b><small>${tr(pl(sk.n) ? 'semaines d\'affilée' : 'semaine d\'affilée')}</small></div>
      <button data-action="more" data-k="badgesAll" aria-expanded="${!!UI.badgesAll}"><b>${bDone}<i>/${BADGES.length}</i></b><small>${tr('badges')} ${ic('chevR', UI.badgesAll ? 'chev open' : 'chev')}</small></button>
    </div>
    ${levelRow()}
    <button class="tinted block me-edit" data-action="prof-edit">${tr('Modifier le profil')}</button>
  </div>
  ${UI.badgesAll ? badgesCard() : ''}
  ${member ? '' : plusRowHTML()}
  <div class="section-label">${tr('Programme et objectif')}</div>
  <div class="card list prog-card ${UI.progOpen ? '' : 'shut'}">
    <button class="plan-head prog-head" data-action="more" data-k="progOpen" aria-expanded="${!!UI.progOpen}"><span class="prog-ic">${ic('dumbbell')}</span>
      <span class="grow"><b>${tr('Mon programme')}</b><small>${mainT.length ? `${tr(pl(mainT.length) ? '{n} séances' : '{n} séance', { n: mainT.length })} · ${esc(namesShort(mainT.map((t) => tr(t.name))))}` : tr('Aucune séance pour l\'instant')}</small>
        ${UI.progOpen || !mainT.length ? '' : `<span class="mrow prog-muscles">${[...new Set<any>(mainT.flatMap((t) => (t.exercises || []).map((x) => groupOf(x.name))).filter(Boolean))].slice(0, 8).map((g) => muscleBadge(g, 22)).join('')}</span>`}</span>${ic('chevR', UI.progOpen ? 'chev open' : 'chev')}</button>
    ${UI.progOpen ? `<button class="prof-line plan-prof rh-line" data-action="rhythm-open">${ic('clock')}<span class="grow"><b>${tr('Mon rythme')}</b><small>${tr(pl(st.perWeek) ? '{n} séances par semaine' : '{n} séance par semaine', { n: st.perWeek })}${formeProg() ? ` · ${esc(pf.minutes)} min` : ''}</small></span>${ic('chevR', 'chev')}</button>${mainT.some((t) => !t.cardio) ? focusLine() : ''}` : ''}
    ${!UI.progOpen ? '' : `${[...mainT, ...quick].map(tplRow).join('')}${offT.length ? `<button class="ex-row prog-off" data-action="more" data-k="progOff" aria-expanded="${!!UI.progOff}"><span class="grow"><b>${tr(pl(offT.length) ? 'Autres séances · {n}' : 'Autre séance · {n}', { n: offT.length })}</b><br><span class="small muted">${tr('à faire quand tu veux')}</span></span>${ic('chevR', UI.progOff ? 'chev open' : 'chev')}</button>${UI.progOff ? offT.map(tplRow).join('') : ''}` : ''}<button class="ex-row prog-add" data-action="t-add"><span class="prog-plus">${ic('plus')}</span><span class="grow"><b>${tr('Nouvelle séance')}</b></span></button>${oldProg().length ? `<button class="tinted block with-ic" data-action="prog-back" style="margin-top:10px">${ic('undo')}${tr('Reprendre l\'ancien programme')}</button>` : ''}`}
    ${UI.progOpen ? stageFold() : ''}
    ${UI.progOpen ? `<div class="prog-tools">${tool('days-open', 'calendar', 'Mes jours et rappels', S.templates.some((t) => t.rotation))}${tool('pl-list', 'dumbbell', 'Programmes tout prêts')}${tool('prog-share', 'share', 'Partager mon programme', shareableProgram().length >= 2)}</div><button class="plain block prog-redo" data-action="ob-replay">${tr('Refaire mon programme')}</button>` : ''}
  </div>
  ${S.settings.advanced ? `<div class="card list period-card"><button class="plan-head prog-head" data-action="period-open"><span class="prog-ic pz-ic">${ic('activity')}</span><span class="grow"><b>${tr('Cycle de progression')}</b><small>${periodLine()}</small></span>${ic('chevR', 'chev')}</button></div>` : ''}
  ${planCard}
  <div class="card list set-groups">
    ${group('equip', 'home', 'Mon matériel', equipSum(pf), equip)}
    ${group('diet', 'food', 'Régime et allergies', [(st.diet || 'all') === 'all' ? ((st.avoid || []).length ? '' : tr('je mange de tout')) : tr(DIETS[st.diet]?.name || ''), ...(st.avoid || []).map((k) => tr(AVOID[k] || ''))].filter(Boolean).join(' · '), diet)}
  </div>
  <div class="section-label">${tr('Réglages')}</div>
  <div class="card list set-groups">
    ${group('general', 'settings', 'Affichage et unités', `${getLang() === 'en' ? 'English' : 'Français'} · ${st.unit || 'kg'} · ${st.distUnit || 'km'}`, general)}
    ${group('session', 'dumbbell', 'Pendant la séance', tr('sons, voix, notification, mode avancé'), during)}
    <div class="set-g"><button class="set-h" data-action="days-open" data-rm="1">${ic('calendar')}<span class="grow"><b>${tr('Mes jours et rappels')}</b><small>${daysSum()}</small></span>${ic('chevR', 'chev')}</button></div>
    ${cyFirst ? cyRow : ''}
    ${cloudUser() ? group('others', 'eye', 'Ce que voient les autres', shareOn() ? tr('tes séances, jamais tes charges') : tr('rien : tes séances restent pour toi'), othersHTML()) : ''}
    ${cloudOn() ? group('account', 'users', 'Compte et données', accountSummary(), accountHTML(`<div class="set-sub">${tr('Copie de tes données')}</div>${dataHTML(true)}`) + (cloudUser() ? '' : `<div class="set-sub" style="margin-top:16px">${tr('Tes données')}</div>${dataHTML(true)}`)) : ''}   <!-- v0.9.73 : sans compte aussi, exporter et importer -->
    ${cloudOn() ? '' : group('data', 'database', 'Données', dataSummary(), data)}
    ${cyFirst ? '' : cyRow}
  </div>
  <div class="section-label">${tr('Comprendre et aide')}</div>
  <div class="card list set-groups">
    <div class="set-g"><button class="set-h" data-action="learn-list">${ic('bulb')}<span class="grow"><b>${tr('Comprendre')}</b><small>${tr('Séries, repos, protéines, sommeil : {n} fiches courtes et sourcées', { n: FICHES_N })}</small></span>${ic('chevR', 'chev')}</button></div>
    ${group('help', 'info', 'Aide et contact', tr('Questions fréquentes · nous écrire'), helpHTML())}
    <div class="set-g"><button class="set-h" data-action="news-open">${ic('zap')}<span class="grow"><b>${tr('Quoi de neuf')}</b><small>Stedy v${APP_VERSION}</small></span>${ic('chevR', 'chev')}</button></div>
  </div>
  ${member ? plusRowHTML() : ''}
  <input type="file" id="import-file" accept="application/json,.json" hidden>`;
};

/* ---------- Rappels ----------
   Sans serveur, une app web ne peut pas programmer une notification quand elle est fermée.
   L'agenda du téléphone, lui, le fait très bien : on lui donne un fichier .ics (événements répétés chaque semaine). */
/* ---------- Réglages › Données : où est quoi, sans ambiguïté ---------- */
/** v0.10.308 · « Full body A, B, C » plutôt que trois fois le même début ; sinon les noms à la suite, jamais coupés en deux (sauf les longs). */
export function namesShort(L: string[]): string {
  const M = L.map((n) => /^(.+) (\S{1,2})$/.exec(n));
  if (L.length > 1 && M.every((m) => m && m[1] === M[0][1])) return `${M[0][1]} ${M.map((m) => m[2]).join(',\u00a0')}`;
  return L.map((n) => (n.length > 18 ? n : n.replace(/ /g, '\u00a0'))).join(' · ');
}
export function dataSummary() {
  if (cloudUser()) { const o = cloudState(), at = o.syncAt || o.backupAt; return at ? `${tr('sur ton compte')} · ${agoTxt(at)}` : tr('sur ton compte'); }
  return S.lastBackup ? tr('sur ce téléphone · exporté le {d}', { d: fmtDate(S.lastBackup, { day: 'numeric', month: 'long' }) }) : tr('sur ce téléphone · jamais exporté');
}
/** inAccount : affiché sous le compte (v0.9.32, groupe « Compte et données ») : sans redire la synchro ni « Créer un compte » */
/** Import qui peut s'annuler : la copie d'avant existe et ces données sont bien celles du compte ouvert (ou d'aucun compte). */
export const undoable = () => ((cloudUser() ? S.owner === cloudUser().id : !S.owner) ? beforeAt() : 0);
/** v0.10.82 · après un import de fichier : revenir aux données d'avant, pendant 14 jours. */
export function undoImportHTML() {
  const at = undoable();
  if (!at) return '';
  return `<button class="plain block with-ic" data-action="undo-import" style="margin-top:8px">${ic('undo')}${tr('Revenir aux données d\'avant l\'import')}</button>
    <p class="small muted center" style="margin:4px 0 0">${tr('Copie du {d}, gardée 14 jours.', { d: fmtDate(dk(new Date(at)), { day: 'numeric', month: 'long' }) })}</p>`;
}
export function dataHTML(inAccount = false) {
  // v0.10.300 : une ligne par geste, avec ce qu'il fait ; « Effacer » n'est plus collé à « Exporter », il est tout en bas
  const row = (a: string, icon: string, l: string, s: string) => `<button class="set-h dt-row" data-action="${a}">${icon}<span class="grow"><b>${tr(l)}</b><small>${tr(s)}</small></span></button>`;
  const file = `<div class="dt-rows">${row('export', ic('share'), 'Exporter', 'copie complète, photos comprises')}
    ${row('import', ic('up', 'flip'), 'Importer', cloudUser() ? 'remplace tes données, ici et en ligne' : 'remplace tes données')}
    ${row('export-csv', ic('database'), 'Tableau (CSV)', 'séances, repas et pesées')}
    ${row('imp-pick', ic('history'), 'Importer depuis Strong ou Hevy', 's\'ajoute, sans rien remplacer')}</div>${csvPick}${undoImportHTML()}`;
  const wipe = `<button class="plain block danger-text" data-action="reset" style="margin-top:8px">${tr('Effacer mes données')}</button>`;
  if (!cloudUser()) {
    return `<p class="small muted" style="margin-bottom:12px">${tr('Sans compte, tout reste sur ce téléphone, photos comprises : rien n\'est envoyé. Si tu le perds ou changes de téléphone, seul un fichier exporté permet de tout retrouver.')}</p>
      ${cloudOn() && !inAccount ? `<button class="tinted block" data-action="fr-signin">${tr(S.owner ? 'Me reconnecter à mon compte' : 'Créer un compte : tout sera sauvegardé')}</button>` : ''}${file}${wipe}`;
  }
  const cy = hasSecret(), ok = S.settings.healthCloud === true, bl = S.settings.bodyLocal === true;
  const online = ['Séances, programme et charges', ...(bl ? [] : ['Nutrition et repas', 'Pesées et mensurations']), 'Sports en plus', 'Photos de progression', 'Réglages'];
  if (cy && ok) online.push('Cycle et grossesse (avec ton accord)');
  const here = ['La séance en cours, jusqu\'à ce que tu la valides', ...(bl ? ['Repas, pesées et mensurations (ton choix, ci-dessous)'] : [])];
  if (S.care?.zones?.length || S.care?.sick) here.push('Blessure ou maladie notée (donnée de santé)');
  if (cy && !ok) here.push(inAccount ? 'Ton cycle : « Sauvegarder mon cycle » est coupé, plus haut' : 'Ton cycle : tu n\'as pas accepté de le sauvegarder (Compte et données)');
  const li = (xs) => `<ul class="data-list">${xs.map((x) => `<li>${esc(tr(x))}</li>`).join('')}</ul>`;
  return `${inAccount ? '' : `<p class="small muted" style="margin-bottom:12px">${tr('Tes données vivent sur ton compte. Ce téléphone en garde une copie pour s\'ouvrir tout de suite et marcher sans réseau ; chaque appareil connecté voit les mêmes données.')}</p>`}
    ${file}
    <div class="set-sub">${tr('Confidentialité')}</div>
    <label class="switch-row"><span><b>${tr('Garder poids, mensurations et repas sur ce téléphone')}</b><small>${tr(bl ? 'Ils ne partent plus en ligne : seul un fichier exporté les garde si tu changes de téléphone.' : 'Ce sont des données de santé : coche pour qu\'elles ne quittent plus ce téléphone.')}</small></span><input type="checkbox" class="switch" data-action="body-local" ${bl ? 'checked' : ''}></label>
    <details class="stage-fold dt-where"><summary>${ic('database')}<span class="grow">${tr('Où sont mes données ?')}</span>${ic('chevR', 'chev')}</summary><div class="data-where"><b>${tr('Sur ton compte')}</b>${li(online)}<b>${tr('Seulement sur ce téléphone')}</b>${li(here)}</div></details>
    ${inAccount ? '' : `${syncLine()}${wipe}`}`;
}

/** Réglage des rappels, à modifier. v0.10.282 : plus de jours d'office (« lundi, mercredi, vendredi » s'allumaient ici, et rien dans « Mes jours »). */
export function remindCfg() {
  const st = S.settings;
  if (!st.remind || !Array.isArray(st.remind.days)) st.remind = { days: [], time: '18:00', weigh: '' };
  if (!/^\d\d:\d\d$/.test(st.remind.time || '')) st.remind.time = '18:00';
  return st.remind;
}
/** Le même, seulement pour lire : ouvrir le Profil ne crée rien (des jours vides partaient au compte et effaçaient ceux choisis sur l'autre téléphone). */
export const remindNow = (): any => { const r: any = S.settings.remind, o = r && Array.isArray(r.days) ? r : { days: [], time: '18:00', weigh: '' }; return /^\d\d:\d\d$/.test(o.time || '') ? o : { ...o, time: '18:00' }; };
/** Ce que l'agenda contient : jours, heure, pesée. */
export const remindKey = () => { const c = remindNow(); return `${(myDays() || []).join()}|${c.time}|${c.weigh || ''}`; };
/** Fichier d'agenda (iCalendar) : séances les jours choisis, et pesée du matin si demandée. */
export function remindIcs(cfg, link = '', now = new Date()) {
  const BY = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
  const stamp = now.toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  const event = (id, title, desc, days, time, mins) => {
    if (!days.length) return [];
    const d = new Date(now);   // première fois : le prochain jour choisi (aujourd'hui compris)
    for (let i = 0; i < 7 && !days.includes(d.getDay()); i++) d.setDate(d.getDate() + 1);
    return ['BEGIN:VEVENT', `UID:${id}@forme`, `SEQUENCE:${Math.floor(+now / 60e3)}`, `DTSTAMP:${stamp}`, `DTSTART:${d.getFullYear()}${z2(d.getMonth() + 1)}${z2(d.getDate())}T${time.replace(':', '')}00`, `DURATION:PT${mins}M`,
      `RRULE:FREQ=WEEKLY;BYDAY=${days.map((x) => BY[x]).join(',')}`, `SUMMARY:${title}`, `DESCRIPTION:${desc}`, ...(link ? [`URL:${link}`] : []),
      'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${title}`, 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT'];
  };
  const weigh = cfg.weigh === 'daily' ? [0, 1, 2, 3, 4, 5, 6] : cfg.weigh === 'weekly' ? [1] : [];
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Stedy//Rappels//FR', 'CALSCALE:GREGORIAN',
    ...event('seance', tr('Séance Stedy'), tr('Ta séance est prête : ouvre Stedy.'), cfg.days, cfg.time, 60),
    ...event('pesee', tr('Pesée du matin'), tr('À jeun. Note ton poids dans Stedy.'), weigh, '07:30', 5),
    // v0.10.162 : lignes longues pliées (norme des agendas : 75 octets au plus, suite précédée d'un espace)
    'END:VCALENDAR'].map((l) => (l.length > 60 ? l.match(/.{1,60}/gu).join('\r\n ') : l)).join('\r\n') + '\r\n';
}
export function downloadReminders() {
  const cfg = remindCfg(), days = myDays() || [];   // seulement les jours choisis
  if (!days.length && !cfg.weigh) { toast(tr('Choisis au moins un jour')); return; }
  const blob = new Blob([remindIcs({ ...cfg, days }, appUrl())], { type: 'text/calendar;charset=utf-8' }), a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = 'stedy-rappels.ics'; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  (cfg as any).sent = true; (cfg as any).sentDays = days.join(); (cfg as any).sentKey = remindKey(); save(); render();
  toast(tr('Ouvre le fichier : ton agenda ajoute les rappels'));
}

/** Résumé d'un exercice du programme : « 3 × 6-10 · 50 kg · repos 2 min » (comme la liste de la séance : tient sur une ligne). */
export const xSummary = (x) => glue(`${x.sets} × ${x.min === x.max ? x.reps : `${x.min}-${x.max}`}${/\(secondes/.test(x.name) ? ' s' : /\(pas\)/.test(x.name) ? ` ${tr('pas')}` : ''}${x.w ? ` · ${x.bw ? `${x.w > 0 ? '+' : '−'}${kg(Math.abs(x.w))}` : kg(x.w)} ${U()}` : ''} · ${restT(x.rest)}${x.prog && S.settings.advanced ? ` · ${tr(x.prog === 'linear' ? 'linéaire' : 'manuelle')}` : ''}${x.ss && S.settings.advanced ? ` · ${tr('enchaîné au suivant')}` : ''}`);
/** v0.10.278 · L'ordre des séances à tour de rôle, et l'objectif de la semaine quand on vient d'en ajouter une. */
function turnHTML(t) {
  const R = S.templates.filter((x) => x.rotation), i = R.indexOf(t); if (i < 0 || R.length < 2) return '';
  return `<div class="turn"><p class="small muted">${tr('Ordre :')} ${R.map((x) => (x === t ? `<b>${esc(tr(x.name))}</b>` : esc(tr(x.name)))).join(' → ')}</p>
    <div class="xacts"><button class="plain with-ic" data-action="tpl-turn" data-d="-1" ${i ? '' : 'disabled'}>${ic('up')}${tr('Plus tôt')}</button><button class="plain with-ic" data-action="tpl-turn" data-d="1" ${i < R.length - 1 ? '' : 'disabled'}>${ic('up', 'flip')}${tr('Plus tard')}</button></div></div>`;
}
/** v0.10.299 · Nom, tour de rôle, ordre : sous les exercices (on ouvre une séance pour ses exercices ; son nom est déjà le titre). En haut tant qu'elle est vide. */
export const tplCard = (t) => `<div class="card">
    <label class="field"><span>${tr('Nom de la séance')}</span><input value="${esc(tr(t.name))}" data-tid="${t.id}" data-tf="name"></label>
    <label class="switch-row" style="margin-top:8px"><span><b>${tr('À tour de rôle')}</b><small>${tr('Proposée à son tour sur l\'accueil')}</small></span><input type="checkbox" class="switch" data-tid="${t.id}" data-tf="rotation" ${t.rotation ? 'checked' : ''}></label>
    ${turnHTML(t)}
  </div>`;
/* Édition d'une séance : chaque exercice tient sur une ligne (nom + résumé) ; on le touche pour le déplier et le régler. */
export function editTplView(t) {
  if (!t) { UI.editTpl = null; return VIEWS.settings(); }
  if (t.cardio) return editCardioView(t);
  const f = (x, k, label, attrs = 'type="number" inputmode="decimal"') => `<label class="field"><span>${label}</span><input ${attrs} value="${esc(x[k] ?? '')}" data-xid="${esc(x.id)}" data-xf="${k}"></label>`;
  const n = t.exercises.length;
  return `
  ${n ? '' : tplCard(t)}
  ${n ? `<div class="section-label">${tr(pl(n) ? '{n} exercices' : '{n} exercice', { n })} · ${tr('touche pour régler')}</div>` : ''}
  ${t.exercises.map((x, i) => { const open = UI.openX === x.id; return `<div class="card xcard ${open ? 'open' : ''}">
    <button class="xhead" data-action="x-open" data-id="${x.id}" aria-expanded="${open}">${muscleBadge(groupOf(x.name), 36)}<span class="grow"><b>${esc(tr(x.name))}</b><br><span class="small muted">${xSummary(x)}</span></span>${ic('chevR', 'chev')}</button>
    ${open ? `<div class="xbody">
      <label class="field"><span>${tr('Nom')}</span><input value="${esc(tr(x.name))}" data-xid="${x.id}" data-xf="name" style="font-weight:650"></label>
      <div class="grid3" style="margin-top:10px">${f(x, 'sets', tr('Séries'), 'type="number" inputmode="numeric"')}${f(x, 'w', `${tr(x.bw ? 'Lest / aide' : 'Charge')} (${U()})`, x.bw ? 'type="text" inputmode="text" placeholder="0"' : undefined)}${f(x, 'inc', `${tr('Palier')} (${U()})`)}
        ${f(x, 'min', tr('Reps min'), 'type="number" inputmode="numeric"')}${f(x, 'reps', tr('Reps visées'), 'type="number" inputmode="numeric"')}${f(x, 'max', tr('Reps max'), 'type="number" inputmode="numeric"')}
        ${f(x, 'rest', tr('Repos (s)'), 'type="number" inputmode="numeric"')}</div>
      <input style="margin-top:10px" value="${esc(x.note ? tr(noteOf(x)) : '')}" placeholder="${tr('Note (optionnelle)')}" data-xid="${x.id}" data-xf="note" aria-label="${tr('Note')}">
      ${S.settings.advanced ? `<div class="x-prog"><span class="small muted">${tr('Progression')}${plusTag()}</span><div class="seg">${[['auto', 'Auto'], ['linear', 'Linéaire'], ['manual', 'Manuelle']].map(([v, l]) => `<button class="${(x.prog || 'auto') === v ? 'on' : ''}" data-action="x-prog" data-id="${x.id}" data-v="${v}">${tr(l)}</button>`).join('')}</div>
        <p class="small muted">${tr({ auto: 'D\'abord des reps en plus, puis un cran de charge en haut de fourchette.', linear: 'Un cran de charge à chaque réussite, toujours les mêmes reps.', manual: 'L\'app ne change rien : tu règles charge et reps toi-même.' }[x.prog || 'auto'])}</p>
        <span class="small muted" style="display:block;margin-top:12px">${tr('Technique')}</span><div class="seg n5">${[['none', 'Aucune'], ...Object.entries(TECHS).map(([k, v]) => [k, v[0]])].map(([v, l]) => `<button class="${(x.tech || 'none') === v ? 'on' : ''}" data-action="x-tech" data-id="${x.id}" data-v="${v}">${tr(l)}${TECH_PLUS.includes(v) && x.tech !== v ? plusDot() : ''}</button>`).join('')}</div>
        ${x.tech ? `<p class="small muted">${tr(TECHS[x.tech][2])}</p>` : ''}
        <button class="x-ss ${uniOf(x) ? 'on' : ''}" data-action="x-uni" data-id="${x.id}" aria-pressed="${uniOf(x)}"><span class="grow"><b>${tr('Un côté à la fois')}</b><small>${tr('reps notées à gauche et à droite, écart suivi')}</small></span><i class="x-ss-sw"></i></button>
        ${i < n - 1 ? `<button class="x-ss ${x.ss ? 'on' : ''}" data-action="x-ss" data-id="${x.id}" aria-pressed="${!!x.ss}"><span class="grow"><b>${tr('Enchaîner avec le suivant')}</b><small>${tr('{x} sans repos · superset à 2, circuit à 3 ou plus', { x: esc(tr(t.exercises[i + 1].name)) })}</small></span><i class="x-ss-sw"></i></button>` : ''}</div>` : ''}
      <div class="xacts"><button class="plain with-ic" data-action="x-up" data-i="${i}" data-id="${esc(x.id)}" ${i ? '' : 'disabled'}>${ic('up')}${tr('Monter')}</button>
        <button class="plain with-ic" data-action="x-down" data-i="${i}" data-id="${esc(x.id)}" ${i < n - 1 ? '' : 'disabled'}>${ic('up', 'flip')}${tr('Descendre')}</button>
        <button class="plain danger-text" data-action="x-del" data-i="${i}" data-id="${esc(x.id)}">${tr('Retirer')}</button></div>
      <button class="plain block with-ic x-fiche" data-action="ex-sheet" data-name="${esc(x.name)}">${ic('progress')}${tr('Fiche : records, courbe, réglages')}</button>
    </div>` : ''}
  </div>`; }).join('')}
  <button class="primary block big with-ic" data-action="x-add">${ic('plus')}${tr('Ajouter un exercice')}</button>
  ${n ? `<div class="tpl-two">${!S.active && !mamaRestHero() && !mamaAlert() ? `<button class="tinted with-ic" data-action="start" data-tpl="${t.id}" aria-label="${tr('Faire cette séance')}">${ic('play')}${tr('Faire')}</button>` : ''}<button class="tinted with-ic" data-action="tpl-share" data-id="${t.id}" aria-label="${tr('Partager cette séance')}">${ic('share')}${tr('Partager')}</button></div>
  <div class="section-label">${tr('Nom et place dans le programme')}</div>${tplCard(t)}` : ''}
  <button class="block danger" style="margin-top:10px" data-action="t-del">${tr('Supprimer cette séance')}</button>`;
}

/** v0.9.58 · vers le niveau d'entraînement suivant : les critères, cochés au fur et à mesure. */
/** « Salle », « Maison · haltères, banc » : le lieu et ce qu'on a, en une ligne. */
/** Où en est le cycle de progression, en une ligne. */
export const periodLine = () => periodAt() ? `${tr('Semaine {w} sur {n}', { w: periodAt().wi + 1, n: periodAt().len })} · ${tr('bloc {b}', { b: tr(PZ_PHASES[periodAt().ph].n) })}` : periodDone() ? tr('Terminé : vois ton bilan') : S.settings.period ? tr('Démarre le {d}', { d: fmtDate(S.settings.period.start, { weekday: 'long', day: 'numeric', month: 'long' }) }) : tr('8 ou 12 semaines par blocs, pour les confirmés');
export const equipSum = (pf) => { const pl = placeOf(pf), h = haveOf(pf); return [tr(PLACES[pl].name), ...haveChips(pl).filter(([k]) => h[k]).map(([, n]) => tr(n).toLowerCase())].join(' · '); };
/** Une ligne, dépliée d'un geste : la liste de ce qui n'est pas encore fait n'accueille personne. */
export function stageFold() { const u = levelUpState(); if (!u) return ''; return `<details class="stage-fold"><summary>${ic('up')}<span class="grow">${tr('Vers {x}', { x: esc(tr(LEVELS[u.to].name)) })}</span><small>${tr('{a} sur {b}', { a: u.crit.filter((c) => c.ok).length, b: u.crit.length })}</small>${ic('chevR', 'chev')}</summary>${stageHTML()}</details>`; }
function stageHTML() {
  const u = levelUpState();
  if (!u) return '';
  const done = u.crit.filter((c) => c.ok).length;
  return `<div class="stage-next"><div class="row between"><b>${tr('Vers {x}', { x: esc(tr(LEVELS[u.to].name)) })}</b><small>${tr('{a} sur {b}', { a: done, b: u.crit.length })}</small></div>
    <div class="bar"><i style="width:${Math.round(u.pct * 100)}%"></i></div>
    <ul>${u.crit.map((c) => `<li class="${c.ok ? 'ok' : ''}">${ic(c.ok ? 'check' : 'minus')}<span class="grow">${esc(c.txt)}</span>${!c.ok && c.now ? `<small>${esc(c.now)}</small>` : ''}</li>`).join('')}</ul>
    <small class="muted">${tr(plusOn() ? 'Le passage se fait tout seul à la fin d\'une séance : ton programme suit, tes charges sont gardées.' : 'Tout est coché ? Choisis ce niveau avec « Refaire mon programme » : tes charges sont gardées.')}</small>${plusLine('level', tr('Laisser le coach faire le passage'))}</div>`;
}

/* ---------- v0.10.9 · Aide et contact ----------
   Quelques réponses, puis « Nous écrire » et « Signaler un problème » : ils ouvrent la page des conditions
   d'utilisation, où se trouve le contact. Pour un problème, la version et l'appareil sont copiés d'abord
   (jamais de données de santé, de poids ni de charges). */
export const FAQ: [string, string][] = [
  ['Comment sont calculées mes calories ?', 'Stedy estime ce que tu dépenses : ton corps au repos, ta journée et tes séances. Puis elle ajoute un peu pour prendre du muscle, ou retire un peu pour perdre du gras. Le détail est dans Profil › Mon objectif.'],
  ['Mes calories changent-elles toutes seules ?', 'Non, rien ne change sans ton appui. Si tu manges trop peu ou si tu perds trop vite, Stedy te prévient. Avec Stedy+, le coach te propose aussi un nouvel objectif d\'après ta balance.'],
  ['Pourquoi la charge proposée a-t-elle changé ?', 'Si c\'est trop dur, elle reste ou baisse. Après une coupure de 10 jours ou plus, tu reprends un peu plus léger, puis tu remontes (ça se coupe dans Réglages, « Pendant la séance »). Quand tu réussis tout, le coach de Stedy+ la monte pour toi. Sans Stedy+, c\'est toi qui la montes : touche-la pendant la séance.'],
  ['Je ne suis pas à la salle aujourd\'hui', 'Avec Stedy+ : Accueil › « Autre séance » › « Chez moi, en voyage ». Dis ce que tu as sous la main, l\'app remplace ce qui n\'est pas faisable. Sans Stedy+ : les circuits guidés gratuits se font partout, sans matériel.'],
  ['Je manque de temps pendant une séance', 'Touche « encore … min » en haut de la séance, puis choisis le temps que tu as. L\'app garde les exercices importants avec moins de séries. La séance compte, et tes charges ne baissent pas.'],
  ['Ma machine n\'a pas la charge proposée', 'Pendant la séance, touche « crans » sous la charge et dis de combien en combien va ta machine. L\'app ne proposera plus que des charges qui existent.'],
  ['Pourquoi l\'accueil dit « repos » ?', 'Tes muscles n\'ont pas fini de récupérer, ou ta semaine est complète. Tu peux t\'entraîner quand même. Pour choisir tes jours : « Mes jours », sous la carte de repos.'],
  ['J\'ai mal pendant un exercice', 'Arrête cet exercice. Touche « Ça fait mal ? », sous les boutons : choisis l\'endroit, et la suite de la séance s\'adapte. Douleur vive ou soudaine, gonflement, perte de force ou fourmillements : consulte un médecin.'],
  ['La machine est prise', 'Touche « Machine prise ? » sous l\'exercice, avant ta première série : l\'app propose les mêmes muscles avec autre chose. Tu peux aussi faire l\'exercice suivant et revenir.'],
  ['Je n\'ai pas le matériel pour un exercice', 'Pendant la séance, « Machine prise ? » ou « Remplacer », sous l\'exercice, propose un exercice qui travaille les mêmes muscles. Pour tout le programme, change ton matériel dans Profil › Mon matériel.'],
  ['Où sont mes données ?', 'Sur ton téléphone. Avec un compte, une copie est aussi sauvegardée en ligne. Le cycle n\'y va qu\'avec ton accord ; blessures et maladie restent sur le téléphone. Tes amis ne voient jamais tes charges, ton poids, tes repas ni ton cycle.'],
  ['Mon niveau de force a baissé', 'Il se calcule sur tes 3 derniers mois, il peut donc baisser après une coupure. Blessure, maladie ou vacances : mets ta série en pause depuis « Pas au top, ou pas le temps ? ».'],
  ['Je viens de Strong ou Hevy', 'Exporte ton historique en CSV depuis l\'autre appli, puis dans Profil › Réglages › Données (ou Compte et données) : « Importer depuis Strong ou Hevy ». Tout se passe sur ton téléphone, rien n\'est envoyé.'],
  ['Partager mon programme avec un ami', 'Dans Profil › Mon programme : « Partager mon programme », ou « Partager » en ouvrant une de tes séances. Le lien contient les exercices, séries, reps et repos, jamais tes charges ni ton historique. Ton ami choisit d\'en faire son programme ou de juste ajouter les séances.'],
  ['Passer Stedy en anglais', 'Profil › Réglages › Affichage et unités › Langue. Tes propres noms de séances et tes notes restent comme tu les as écrits.'],
  ['Installer Stedy sur mon téléphone', 'Dans le menu du navigateur : « Ajouter à l\'écran d\'accueil » (Safari : bouton Partager). Stedy s\'ouvre alors comme une app, même hors ligne. Sur iPhone, l\'app installée repart de zéro : crée ton compte ou exporte un fichier avant, pour y retrouver tes données.'],
];
/** Infos utiles pour un signalement : version et appareil, rien de personnel. */
export const bugInfo = () => `Stedy v${APP_VERSION} · ${typeof navigator !== 'undefined' ? navigator.userAgent : ''}`;
export function helpHTML() {
  return `<div class="faq">${FAQ.map(([q, a]) => `<details><summary><span class="grow">${esc(tr(q))}</span>${ic('chevR', 'chev')}</summary><p>${esc(tr(a))}</p></details>`).join('')}</div>
    <div class="help-acts"><button class="tinted block" data-action="help-contact" data-k="write">${ic('chat')}${tr('Nous écrire')}</button><button class="tinted block" data-action="help-contact" data-k="bug">${ic('flag')}${tr('Signaler un problème')}</button></div>
    <p class="small muted help-legal"><a href="conditions.html" target="_blank" rel="noopener">${tr('Conditions d\'utilisation')}</a> · <a href="confidentialite.html" target="_blank" rel="noopener">${tr('Confidentialité')}</a></p>`;
}
