// Construction de Forme : `npm run build` produit dist/, prêt à publier (GitHub Pages).
// base './' : l'app marche quel que soit le dossier où elle est servie (/forme/, /forme/next/…).
import { defineConfig, type Plugin } from 'vite';
import fs from 'node:fs';
import path from 'node:path';

/** Écrit dist/sw.js : la liste de tous les fichiers produits (pour l'ouverture hors ligne) et la version de l'app. */
function serviceWorker(): Plugin {
  return {
    name: 'forme-sw',
    apply: 'build',
    closeBundle() {
      const dist = path.resolve('dist');
      const files: string[] = [];
      const walk = (dir: string) => {
        for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
          const p = path.join(dir, e.name);
          if (e.isDirectory()) walk(p);
          else files.push(path.relative(dist, p).split(path.sep).join('/'));
        }
      };
      walk(dist);
      const list = ['./', ...files.filter((f) => f !== 'sw.js' && !f.endsWith('.map') && !f.startsWith('next/')).sort()];
      const version = fs.readFileSync('js/core.ts', 'utf8').match(/APP_VERSION = '([^']+)'/)?.[1];
      if (!version) throw new Error('APP_VERSION introuvable dans js/core.ts');
      const sw = fs.readFileSync('sw.js', 'utf8')
        .replace(/const VERSION = '[^']*';/, `const VERSION = 'forme-${version}';`)
        .replace(/const FILES = \[[^\]]*\];/, `const FILES = ${JSON.stringify(list)};`);
      if (!sw.includes(`forme-${version}`)) throw new Error('sw.js : VERSION non remplacée');
      fs.writeFileSync(path.join(dist, 'sw.js'), sw);
    },
  };
}

export default defineConfig({
  base: './',
  // sourcemap 'hidden' : fichiers .map produits (pour relire les piles d'appels des erreurs reçues), jamais chargés par l'app
  build: { outDir: 'dist', emptyOutDir: true, target: 'es2022', assetsDir: 'assets', sourcemap: 'hidden' },
  plugins: [serviceWorker()],
});
