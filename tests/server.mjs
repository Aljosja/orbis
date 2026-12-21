// Kleine server die dist/ onder /orbis/ aanbiedt, net als GitHub Pages.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib';
const dist = path.resolve(import.meta.dirname, '../dist'), soort = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
export const dien = (poort) => new Promise((ok) => { const s = http.createServer((q, r) => {
  const p = decodeURIComponent(q.url.split('?')[0]); if (!p.startsWith('/orbis/')) { r.writeHead(404).end(); return; }
  const f = path.join(dist, p.slice(7) || 'index.html'); if (!f.startsWith(dist) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404).end(); return; }
  const h = { 'content-type': soort[path.extname(f)] ?? 'application/octet-stream', 'cache-control': 'max-age=600' }; let b = fs.readFileSync(f);
  if (/html|js|css|json|svg/.test(h['content-type'])) { b = zlib.gzipSync(b); h['content-encoding'] = 'gzip'; } r.writeHead(200, h).end(b);
}).listen(poort, () => ok(s)); });
if (process.argv[1] === import.meta.filename) { await dien(4173); console.log('http://localhost:4173/orbis/'); }
