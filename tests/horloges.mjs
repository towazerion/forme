// Forme · tests/horloges.mjs (v0.10.78) : la suite de tests rejouée à des instants piégeux.
// Fuseaux extrêmes (UTC−11 à UTC+14, demi-heures), changements d'heure, minuit, lundi, 31 décembre.
// Lancer :  npm run test:horloges   (environ 1 min ; pas dans verify, trop long à chaque publication)
// Sous-processus : node tests/horloges.mjs <fuseau> <instant ISO>  → horloge figée qui avance normalement à partir de cet instant.
import { spawnSync } from 'child_process';
import { fileURLToPath, pathToFileURL } from 'url';
import path from 'path';

const here = path.dirname(fileURLToPath(import.meta.url));
const [, , tz, when] = process.argv;
if (tz) {
  process.env.TZ = tz;
  const Real = Date, start = Real.now(), base = new Real(when).getTime();
  globalThis.Date = class extends Real {
    constructor(...a) { if (a.length) super(...a); else super(base + (Real.now() - start)); }
    static now() { return base + (Real.now() - start); }
  };
  await import(pathToFileURL(path.join(here, 'run.js')).href);
} else {
  const CASES = [
    ['Europe/Paris', '2027-03-28T01:59:30+01:00'],   // passage à l'heure d'été
    ['Europe/Paris', '2026-10-25T02:30:00+01:00'],   // retour à l'heure d'hiver (2 h 30 vécue deux fois)
    ['Europe/Paris', '2027-01-03T23:59:58+01:00'],   // dimanche soir, la semaine change
    ['America/Los_Angeles', '2027-03-14T01:59:50-08:00'],
    ['Indian/Reunion', '2026-12-27T23:59:50+04:00'],
    ['Pacific/Kiritimati', '2026-12-31T23:59:55+14:00'],   // UTC+14, nouvel an
    ['Pacific/Pago_Pago', '2027-01-04T00:00:05-11:00'],    // UTC−11, lundi minuit
    ['America/St_Johns', '2027-06-15T12:00:00-02:30'],     // demi-heure
  ];
  let bad = 0;
  for (const [z, w] of CASES) {
    const r = spawnSync(process.execPath, [fileURLToPath(import.meta.url), z, w], { encoding: 'utf8' });
    const out = (r.stdout || '') + (r.stderr || '');
    const sum = out.match(/\d+ réussis, \d+ échoué/)?.[0] || 'pas de résultat';
    const ko = r.status !== 0 || !/ 0 échoué/.test(sum);
    if (ko) bad++;
    console.log(`${ko ? '✗' : '✓'} ${z.padEnd(20)} ${w}  ${sum}`);
    if (ko) console.log(out.split('\n').filter((l) => /✗|attendu/.test(l)).join('\n'));
  }
  process.exit(bad ? 1 : 0);
}
