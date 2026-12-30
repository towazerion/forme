// Construction de Stedy : `npm run build` produit dist/, prêt à publier (GitHub Pages).
// base './' : l'app marche quel que soit le dossier où elle est servie (/forme/, /forme/next/…).
import { defineConfig, type Plugin } from 'vite';
import fs from 'node:fs';
import crypto from 'node:crypto';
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
      const list = ['./', ...files.filter((f) => f !== 'sw.js' && !f.endsWith('.map') && !f.startsWith('next/') && !f.startsWith('vig/')).sort()];   // vig/ : les images fixes des exercices, gardées une par une quand on les voit (sw.js)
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

/**
 * v0.9.69 · Politique de sécurité du contenu (CSP), en balise meta (GitHub Pages ne permet pas d'en-têtes) :
 * le navigateur refuse tout script qui ne vient pas de l'app (ou de Google pour la connexion), ce qui désamorce
 * une injection de code. Le script de thème en ligne est autorisé par son empreinte, calculée ici à chaque construction.
 * Seulement au build : en développement, Vite a besoin de son propre script et d'une connexion websocket.
 */
function csp(): Plugin {
  return {
    name: 'forme-csp',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler(html) {
        const hashes = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => `'sha256-${crypto.createHash('sha256').update(m[1]).digest('base64')}'`);
        const cloud = fs.readFileSync('js/cloud.ts', 'utf8').match(/url: '(https:\/\/[^']+)'/)?.[1];
        if (!cloud) throw new Error('CSP : adresse Supabase introuvable dans js/cloud.ts');
        const policy = [
          "default-src 'self'",
          `script-src 'self' https://accounts.google.com ${hashes.join(' ')}`,
          "style-src 'self' 'unsafe-inline' https://accounts.google.com",
          `img-src 'self' data: blob: ${cloud} https://*.openfoodfacts.org https://*.googleusercontent.com`,
          "font-src 'self'",
          `connect-src 'self' ${cloud} https://world.openfoodfacts.org https://accounts.google.com`,
          'frame-src https://accounts.google.com',
          "worker-src 'self'", "manifest-src 'self'", "object-src 'none'", "base-uri 'self'", "form-action 'self'",
        ].join('; ');
        return html.replace('<meta charset="utf-8">', `<meta charset="utf-8">\n  <meta http-equiv="Content-Security-Policy" content="${policy}">`);
      },
    },
  };
}

/** v0.10.290 · L'écran d'attente (index.html) ne patiente pas après la feuille de style : elle passe du <head> à juste après lui. Le navigateur affiche ce qui la précède, et retient tout le reste. */
function attente(): Plugin {
  return {
    name: 'forme-attente',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler(html) {
        const link = html.match(/[ \t]*<link rel="stylesheet"[^>]*assets\/index-[^>]*>\r?\n?/)?.[0];
        if (!link || !html.includes('<!-- feuille de style -->')) throw new Error('écran d\'attente : feuille de style ou repère introuvable');
        return html.replace(link, '').replace('<!-- feuille de style -->', link.trim());
      },
    },
  };
}

export default defineConfig({
  base: './',
  // les documents de travail (doc interne) ne font ni recharger l'aperçu, ni partie de ce que Vite analyse au démarrage
  server: { watch: { ignored: ['**/docs/**', '**/dist/**'] } },
  optimizeDeps: { entries: ['index.html'] },
  // sourcemap 'hidden' : fichiers .map produits (pour relire les piles d'appels des erreurs reçues), jamais chargés par l'app
  build: { outDir: 'dist', emptyOutDir: true, target: 'es2022', assetsDir: 'assets', sourcemap: 'hidden' },
  plugins: [attente(), csp(), serviceWorker()],
});
