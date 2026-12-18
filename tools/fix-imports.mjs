// Recalcule les imports entre modules de js/ : retire les « import { … } from './x.ts' », demande à tsc
// quels noms manquent, puis importe chacun depuis le module qui le déclare. À relancer après un déplacement de code.
import fs from 'fs';
import { execSync } from 'child_process';
import { parseAst } from 'rolldown/parseAst';
const files = fs.readdirSync('js').filter((f) => f.endsWith('.ts')).map((f) => f.slice(0, -3));
const IMP = /^import \{[^}]*\} from '\.\/\w+\.ts';\r?\n/gm;
// v0.10.1 · modules chargés à la demande (import() dynamique) : jamais importés directement par les autres ;
// leurs noms se prennent dans le relais (ex. cards.ts → cardsLazy.ts), sinon le découpage serait annulé.
const LAZY = new Set(['cards']);
function names(p, out) {
  if (!p) return;
  if (p.type === 'Identifier') out.push(p.name);
  else if (p.type === 'ObjectPattern') p.properties.forEach((q) => names(q.type === 'RestElement' ? q.argument : q.value, out));
  else if (p.type === 'ArrayPattern') p.elements.forEach((q) => names(q, out));
  else if (p.type === 'AssignmentPattern') names(p.left, out);
  else if (p.type === 'RestElement') names(p.argument, out);
}
const where = new Map();
for (const f of files) {
  const ast = parseAst(fs.readFileSync(`js/${f}.ts`, 'utf8'), { lang: 'ts' });
  for (const n of ast.body) {
    if (n.type !== 'ExportNamedDeclaration' || !n.declaration) continue;
    const d = n.declaration, ns = [];
    if (d.type === 'VariableDeclaration') d.declarations.forEach((x) => names(x.id, ns)); else if (d.id) ns.push(d.id.name);
    if (LAZY.has(f)) continue;
    for (const x of ns) { if (where.has(x)) throw new Error(`${x} déclaré dans ${where.get(x)} et ${f}`); where.set(x, f); }
  }
}
// v0.10.1 : on ne retire les imports qu'une fois la carte des noms vérifiée (avant, une erreur laissait tous les fichiers sans imports)
for (const f of files) { const p = `js/${f}.ts`; fs.writeFileSync(p, fs.readFileSync(p, 'utf8').replace(IMP, '')); }
let out = '';
try { out = execSync('npx tsc --noEmit -p .', { encoding: 'utf8', maxBuffer: 1 << 26 }); } catch (e) { out = e.stdout; }
const need = new Map(), unknown = new Set();
for (const line of out.split('\n')) {
  const m = line.match(/^js\/(\w+)\.ts\(\d+,\d+\): error TS(2304|2552|2592|2582): Cannot find name '([^']+)'/);
  if (!m) continue;
  const [, f, , n] = m;
  if (!where.has(n) || where.get(n) === f) { unknown.add(`${n} (${f})`); continue; }
  const g = where.get(n);
  if (!need.has(f)) need.set(f, new Map());
  if (!need.get(f).has(g)) need.get(f).set(g, new Set());
  need.get(f).get(g).add(n);
}
const rank = (g) => (g === 'consts' ? -1 : files.indexOf(g));
for (const [f, m] of need) {
  const lines = [...m].sort((a, b) => rank(a[0]) - rank(b[0]) || a[0].localeCompare(b[0])).map(([g, ns]) => `import { ${[...ns].sort().join(', ')} } from './${g}.ts';`);
  const L = fs.readFileSync(`js/${f}.ts`, 'utf8').split('\n'); let i = 0; while (i < L.length && L[i].startsWith('//')) i++;
  L.splice(i, 0, ...lines);
  fs.writeFileSync(`js/${f}.ts`, L.join('\n'));
}
console.log('imports recalculés ;', unknown.size ? 'introuvables : ' + [...unknown].join(', ') : 'aucun nom introuvable');
