// Maakt na de build dist/sw.js: de bestandslijst en een versie op basis van de inhoud.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
const dist = path.resolve(import.meta.dirname, '../dist');
const lijst = fs.readdirSync(dist, { recursive: true, withFileTypes: true }).filter((d) => d.isFile()).map((d) => path.relative(dist, path.join(d.parentPath, d.name)).replaceAll('\\', '/')).filter((f) => f !== 'sw.js' && !f.startsWith('.')).sort();
const h = createHash('sha256'); for (const f of lijst) { h.update(f); h.update(fs.readFileSync(path.join(dist, f))); }
const bron = fs.readFileSync(path.join(import.meta.dirname, 'sw.bron.js'), 'utf8'); h.update(bron);
const versie = h.digest('hex').slice(0, 10), bestanden = ['./', ...lijst.filter((f) => f !== 'index.html')];
fs.writeFileSync(path.join(dist, 'sw.js'), bron.replace("'__VERSIE__'", JSON.stringify(versie)).replace("['__BESTANDEN__']", JSON.stringify(bestanden)));
console.log(`sw.js: versie ${versie}, ${bestanden.length} bestanden, ${(lijst.reduce((s, f) => s + fs.statSync(path.join(dist, f)).size, 0) / 1024).toFixed(0)} kB`);
