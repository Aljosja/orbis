// Maakt public/data/steden.json: plaatsen om tijdens het vliegen naartoe te springen. Gebruik: npm run steden
// GeoNames (via all-the-cities) geeft plaats en inwoners, Natural Earth de Nederlandse naam; ze delen de GeoNames-nummers.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const NE = 'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/v5.1.2/geojson/ne_10m_populated_places.geojson', wortel = path.resolve(import.meta.dirname, '..'), lager = path.join(wortel, '.cache/ne_10m_populated_places-5.1.2.geojson');
if (!fs.existsSync(lager)) { fs.mkdirSync(path.dirname(lager), { recursive: true }); const r = await fetch(NE); if (!r.ok) throw new Error('Natural Earth ' + r.status); fs.writeFileSync(lager, Buffer.from(await r.arrayBuffer())); }
const ne = JSON.parse(fs.readFileSync(lager, 'utf8')).features.map((f) => f.properties), lijst = JSON.parse(fs.readFileSync(path.join(wortel, 'public/data/landen.json'), 'utf8')), landen = new Set(lijst.map((l) => l.i));
/** Hoofdstad zoals de kaart hem noemt, voor landen met één hoofdstad. */
const hoofd = new Map(lijst.filter((l) => l.h.length === 1).map((l) => [l.i, l.h[0][0]]));
/** Vanaf hoeveel inwoners een plaats meedoet: dicht bij huis ook de kleine. */
const DREMPEL = { NL: 1000, BE: 5000, SR: 1000, CW: 1000, AW: 1000, SX: 1000, BQ: 500, DE: 30000, LU: 5000 }, GEWOON = 60000, MINSTENS = 10;
/** Namen die in de bronnen Engels, plaatselijk of verouderd zijn. */
const NAAM = { 'NL:Almere Stad': 'Almere', 'BE:Ostend': 'Oostende', 'BE:Tournai': 'Doornik', 'BE:Aarschot': 'Aarschot', 'IT:Padova': 'Padua' };
const OOK = { "NL:'s-Hertogenbosch": 'Den Bosch', 'NL:Den Haag': "'s-Gravenhage", 'UA:Kyiv': 'Kiev' };
const schoon = (s) => (s ?? '').replace(/\s*\(.*?\)/g, '').replaceAll('|', ' ').replace(/\s+/g, ' ').trim(), kaal = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const opNr = new Map(ne.filter((p) => p.GEONAMESID > 0).map((p) => [p.GEONAMESID, p])), uit = new Map(), gehad = new Set();
const zet = (land, naam, lon, lat, inw, anders) => { if (!landen.has(land) || !naam) return; anders.push(naam, OOK[`${land}:${naam}`]); naam = NAAM[`${land}:${naam}`] ?? naam; const zelf = kaal(naam), bij = [...new Set(anders.map(schoon).filter((a) => a && kaal(a) && kaal(a) !== zelf))]; (uit.get(land) ?? uit.set(land, []).get(land)).push([naam, lon.toFixed(3) * 1, lat.toFixed(3) * 1, Math.max(1, Math.round(inw / 1000)), bij.join(',')]); };
const alle = createRequire(import.meta.url)('all-the-cities').filter((c) => !/^PPL[XHQW]/.test(c.featureCode)), grootste = new Map(); for (const c of [...alle].sort((a, b) => b.population - a.population)) { const g = grootste.get(c.country) ?? grootste.set(c.country, []).get(c.country); if (g.length < MINSTENS) g.push(c.cityId); }
for (const c of alle) {
  const p = opNr.get(+c.cityId), eerste = c.featureCode === 'PPLC'; if (!p && !eerste && c.population < (DREMPEL[c.country] ?? GEWOON) && !grootste.get(c.country).includes(c.cityId)) continue; gehad.add(+c.cityId);
  const [lon, lat] = c.loc.coordinates; zet(c.country, ((eerste && hoofd.get(c.country)?.replace(/ \(.*/, '')) || schoon(p?.NAME_NL) || c.name), lon, lat, c.population, [c.name, p?.NAME_NL, p?.NAME, p?.NAME_EN]);
}
// plaatsen die alleen Natural Earth kent
for (const p of ne) if (!gehad.has(p.GEONAMESID)) { const land = p.ISO_A2 === '-99' ? { Kosovo: 'XK' }[p.ADM0NAME] : p.ISO_A2, dubbel = (uit.get(land) ?? []).some((s) => Math.hypot((s[1] - p.LONGITUDE) * Math.cos(s[2] * Math.PI / 180), s[2] - p.LATITUDE) < 0.12); if (!dubbel) zet(land, schoon(p.NAME_NL) || p.NAME, p.LONGITUDE, p.LATITUDE, p.POP_MAX, [p.NAME, p.NAME_EN]); }
const r = {}; let n = 0; for (const l of [...uit.keys()].sort()) { const s = uit.get(l).sort((a, b) => b[3] - a[3]); n += s.length; r[l] = s.map((q) => q.join('|').replace(/\|$/, '')); }
fs.writeFileSync(path.join(wortel, 'public/data/steden.json'), JSON.stringify(r)); console.log(`${n} plaatsen in ${uit.size} landen, ${(fs.statSync(path.join(wortel, 'public/data/steden.json')).size / 1024).toFixed(0)} kB`);
