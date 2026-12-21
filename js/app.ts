// Point d'entrée : charge les modules dans le même ordre que les anciens <script> d'index.html.
// L'ordre compte : chaque module exécute son code de premier niveau à l'import.
import { boot } from './main.ts';
import './consts.ts';
import './foods.ts';
import './rank.ts';
import { loadEN } from './i18n.ts';
import { S } from './core.ts';
import './ui.ts';
import './home.ts';
import './nutrition.ts';
import './session.ts';
import './cardio.ts';
import './cycle.ts';
import './feel.ts';
import './care.ts';
import './period.ts';
import './mama.ts';
import './stats.ts';
import './level.ts';
import './plan.ts';
import './demo.ts';
import './howto.ts';
import './progress.ts';
import './share.ts';
import './qr.ts';
import './cardsLazy.ts';   // v0.10.1 : cards.ts ne se charge qu'au premier partage
import './feedlife.ts';
import './social.ts';
import './cloud.ts';
import './merge.ts';
import './sync.ts';
import './errors.ts';
import './clubs.ts';
import './friends.ts';
import './amis.ts';
import './public.ts';
import './profile.ts';
import './importcsv.ts';   // v0.10.32 : historique Strong ou Hevy
import './settings.ts';
import './fx.ts';
import './render.ts';

// v0.10.75 · dictionnaire anglais chargé à la demande : attendu avant le premier affichage si l'app est en anglais (pas de flash en français)
if (S.settings?.lang === 'en') loadEN().catch(() => {}).finally(boot); else boot();
