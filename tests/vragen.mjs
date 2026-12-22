// Controleert de oefenvragen zonder browser: in elke combinatie vier verschillende antwoorden, waarvan één goed.
import assert from 'node:assert/strict'; import fs from 'node:fs'; import { createServer } from 'vite';
globalThis.fetch = async (u) => ({ ok: true, json: async () => JSON.parse(fs.readFileSync(new URL('../public/' + String(u).replace(/^.*data\//, 'data/'), import.meta.url), 'utf8')) });
const winkel = {}; globalThis.localStorage = { getItem: (k) => winkel[k] ?? null, setItem: (k, v) => { winkel[k] = v; }, removeItem: (k) => { delete winkel[k]; } };
const v = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true } });
const D = await v.ssrLoadModule('/src/data.ts'), L = await v.ssrLoadModule('/src/leren.ts'); await D.laadLanden(); await D.laadVlaggen();
let n = 0; const landen = Object.keys((await import('../scripts/delen.mjs')).LANDEN);
for (const r of [...Object.keys(L.REGIOS), ...landen]) for (const niv of ['bekend', 'alle', 'alles']) for (const vorm of landen.includes(r) ? ['vind', 'steden'] : ['vind', 'vlaggen', 'herken', 'steden']) {
  const vragen = L.ronde(vorm, r, niv); assert.ok(vragen.length >= 4 && vragen.length <= 10, `${r} ${niv} ${vorm}: ${vragen.length} vragen`); assert.equal(new Set(vragen).size, vragen.length);
  if (vorm !== 'vind') for (let k = 0; k < 4; k++) for (const t of vragen) { const o = L.opties(vorm, t, r, niv), wat = o.map((q) => (vorm === 'steden' ? L.stad(q) : D.vlagTekst(q.i))); assert.equal(o.length, 4, `${t.i} ${vorm}`); assert.equal(o.filter((q) => q.i === t.i).length, 1); assert.ok(wat.every(Boolean)); assert.equal(new Set(wat).size, 4, `${t.i}: dubbel antwoord`); n++; }
}
// lagen: drie keer goed is ontdekt, fout haalt er een laag af en laat de vraag terugkomen
for (let i = 0; i < 3; i++) L.noteer('vind', 'NL', true); assert.equal(L.lagen('NL'), 3); L.noteer('vind', 'NL', false); assert.equal(L.lagen('NL'), 2); assert.equal(L.ontdekt()[1], 197);
for (let i = 0; i < 2; i++) { L.noteer('vind', 'BE', false); } let raak = 0; for (let i = 0; i < 300; i++) raak += L.ronde('vind', 'europa', 'alles').some((t) => t.i === 'BE'); let gewoon = 0; for (let i = 0; i < 300; i++) gewoon += L.ronde('vind', 'europa', 'alles').some((t) => t.i === 'DE'); assert.ok(raak > gewoon * 1.3, `fout komt vaker terug (${raak} tegen ${gewoon})`);
await v.close(); console.log(`ok   vragen (${n} keuzevragen gecontroleerd)`); process.exit(0);
