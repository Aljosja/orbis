// Maakt public/data/zones.json: welke tijdzones bij welke tegel horen, met een Nederlandse plaatsnaam en een plek op de kaart.
// Gebruik: npm run zones, na npm run data. De tijden zelf komen op het toestel uit Intl, dus zomertijd staat hier niet in.
import fs from 'node:fs';
import path from 'node:path';
const wortel = path.resolve(import.meta.dirname, '..'), CACHE = path.join(wortel, '.cache'), DATA = path.join(wortel, 'public/data');
fs.mkdirSync(CACHE, { recursive: true });
async function haal(url, naam) {
  const p = path.join(CACHE, naam);
  if (!fs.existsSync(p)) { const r = await fetch(url); if (!r.ok) throw new Error(`${r.status} ${url}`); fs.writeFileSync(p, await r.text()); }
  return fs.readFileSync(p, 'utf8');
}
const tab = await haal('https://raw.githubusercontent.com/eggert/tz/2026e/zone.tab', 'zone-2026e.tab');
const cldr = JSON.parse(await haal('https://raw.githubusercontent.com/unicode-org/cldr-json/49.0.0/cldr-json/cldr-dates-full/main/nl/timeZoneNames.json', 'zonenamen-nl-49.json')).main.nl.dates.timeZoneNames.zone;
const landen = JSON.parse(fs.readFileSync(path.join(DATA, 'landen.json'))), { delen } = JSON.parse(fs.readFileSync(path.join(DATA, 'delen.json')));

/* ---------------------------------------------------------------- keuzes */
/** Deze gaan voorop, in deze volgorde: de hoofdstad, en bekende steden waar meer zones gelijklopen. */
const EERST = ['Europe/Moscow', 'Europe/Samara', 'Asia/Yakutsk', 'Asia/Almaty', 'Asia/Ulaanbaatar', 'Asia/Jakarta', 'Europe/Lisbon', 'America/Santiago', 'America/Guayaquil', 'Africa/Kinshasa', 'America/Nuuk', 'Pacific/Tahiti', 'Pacific/Tarawa', 'Pacific/Pohnpei', 'Pacific/Port_Moresby', 'Pacific/Auckland', 'Pacific/Majuro', 'Asia/Shanghai'];
/** Kosovo staat niet in de tzdb. Ürümqi-tijd is niet officieel. De Krim hoort op deze kaart bij Oekraïne en volgt hier Kyiv. */
const ERBIJ = { XK: ['Europe/Belgrade'] }, WEG = new Set(['Asia/Urumqi', 'Europe/Simferopol']);
/** Geen vaste bewoners en geen eigen tijd. */
const GEEN = new Set(['AQ', 'BV', 'HM']);
const A = 'America/', U = 'Australia/';
/** Deelgebieden die afwijken van STANDAARD; daarna eventueel de andere zones in dat gebied, met een plaats. Uithoeken met een paar duizend bewoners staan er niet in. */
const STANDAARD = { US: A + 'New_York', CA: A + 'Toronto', AU: U + 'Sydney', BR: A + 'Sao_Paulo', MX: A + 'Mexico_City', ES: 'Europe/Madrid' };
const C = A + 'Chicago', D = A + 'Denver', L = A + 'Los_Angeles';
const DEEL = {
  'US-AK': [A + 'Anchorage', [A + 'Adak', 'Adak']], 'US-HI': ['Pacific/Honolulu'], 'US-AZ': [A + 'Phoenix'], 'US-CA': [L], 'US-NV': [L], 'US-WA': [L], 'US-OR': [L],
  'US-CO': [D], 'US-MT': [D], 'US-NM': [D], 'US-UT': [D], 'US-WY': [D], 'US-ID': [A + 'Boise', [L, 'Coeur d’Alene']],
  'US-AL': [C], 'US-AR': [C], 'US-IA': [C], 'US-IL': [C], 'US-KS': [C], 'US-LA': [C], 'US-MN': [C], 'US-MO': [C], 'US-MS': [C], 'US-OK': [C], 'US-WI': [C],
  'US-TX': [C, [D, 'El Paso']], 'US-NE': [C, [D, 'Scottsbluff']], 'US-ND': [C, [D, 'Dickinson']], 'US-SD': [C, [D, 'Rapid City']], 'US-TN': [C, [A + 'New_York', 'Knoxville']],
  'US-KY': [A + 'New_York', [C, 'Bowling Green']], 'US-FL': [A + 'New_York', [C, 'Pensacola']], 'US-IN': [A + 'Indiana/Indianapolis', [C, 'Gary']], 'US-MI': [A + 'Detroit'],
  'CA-AB': [A + 'Edmonton'], 'CA-BC': [A + 'Vancouver', [A + 'Edmonton', 'Cranbrook'], [A + 'Dawson_Creek', 'Dawson Creek']], 'CA-MB': [A + 'Winnipeg'], 'CA-SK': [A + 'Regina'], 'CA-YT': [A + 'Whitehorse'], 'CA-NT': [A + 'Edmonton'],
  'CA-NB': [A + 'Moncton'], 'CA-NS': [A + 'Halifax'], 'CA-PE': [A + 'Halifax'], 'CA-NL': [A + 'St_Johns', [A + 'Goose_Bay', 'Labrador']], 'CA-ON': [A + 'Toronto', [A + 'Winnipeg', 'Kenora']], 'CA-NU': [A + 'Iqaluit', [A + 'Rankin_Inlet', 'Rankin Inlet'], [A + 'Cambridge_Bay', 'Cambridge Bay']],
  'AU-QLD': [U + 'Brisbane'], 'AU-SA': [U + 'Adelaide'], 'AU-NT': [U + 'Darwin'], 'AU-WA': [U + 'Perth'], 'AU-VIC': [U + 'Melbourne'], 'AU-TAS': [U + 'Hobart'],
  'BR-AC': [A + 'Rio_Branco'], 'BR-AM': [A + 'Manaus'], 'BR-RR': [A + 'Boa_Vista'], 'BR-RO': [A + 'Porto_Velho'], 'BR-MT': [A + 'Cuiaba'], 'BR-MS': [A + 'Campo_Grande'],
  'MX-BCN': [A + 'Tijuana'], 'MX-BCS': [A + 'Mazatlan'], 'MX-SIN': [A + 'Mazatlan'], 'MX-NAY': [A + 'Mazatlan'], 'MX-SON': [A + 'Hermosillo'], 'MX-ROO': [A + 'Cancun'], 'MX-CHH': [A + 'Chihuahua'],
  'ES-CN': ['Atlantic/Canary']
};

/* ---------------------------------------------------------------- samenstellen */
const M = Math.sqrt(3) / 2;
/** Equal Earth met middenmeridiaan 11° O en naad op 169° W, net als build-data.mjs. */
function projecteer(lon, lat) {
  if (lon < -169) lon += 360; const l = (lon - 11) * Math.PI / 180, t = Math.asin(M * Math.sin(lat * Math.PI / 180)), t2 = t * t, t6 = t2 ** 3;
  return [100 * l * Math.cos(t) / (M * (1.340264 - 0.243318 * t2 + t6 * (0.006251 + 0.034164 * t2))), 100 * t * (1.340264 - 0.081106 * t2 + t6 * (0.000893 + 0.003796 * t2))].map((v) => +v.toFixed(2));
}
const graad = (s) => { const m = /^([+-])(\d+?)(\d\d)(\d\d)?$/.exec(s.length > 6 ? s : s + '00'); return (m[1] === '-' ? -1 : 1) * (+m[2] + +m[3] / 60 + +(m[4] ?? 0) / 3600); };
const vanLand = {}, plek = {};
for (const r of tab.split('\n')) {
  if (!r || r[0] === '#') continue; const [iso, co, z] = r.split('\t'), [, a, b] = /^([+-]\d+)([+-]\d+)$/.exec(co); if (WEG.has(z)) continue;
  (vanLand[iso] ??= []).push(z); plek[z] = projecteer(graad(b), graad(a));
}
Object.assign(vanLand, ERBIJ);
/** Zones die de komende twee jaar steeds gelijklopen, tellen als één. */
const klok = (z) => { const f = new Intl.DateTimeFormat('en-US', { timeZone: z, timeZoneName: 'longOffset' }); let s = ''; for (let t = Date.UTC(2026, 11, 1), i = 0; i < 105; i++) s += f.format(t + i * 7 * 864e5).split('GMT')[1] + '|'; return s; };
const uniek = (l) => { const s = new Set(); return l.filter((z) => { const k = klok(z); return !s.has(k) && s.add(k); }); };
const zones = [], nr = new Map(), naam = (z) => cldr[z.split('/')[0]]?.[z.split('/')[1]]?.exemplarCity ?? z.split('/').at(-1).replaceAll('_', ' ');
const geef = (z) => { if (!nr.has(z)) { nr.set(z, zones.length); zones.push([z, naam(z), ...plek[z]]); } return nr.get(z); };
const tegels = {}, rang = (z) => (EERST.indexOf(z) + 1) || 99;
for (const d of delen) { const e = DEEL[d.i]; if (!STANDAARD[d.l]) continue; const [h, ...rest] = e ?? [STANDAARD[d.l]]; tegels[d.i] = [geef(h), ...rest.map(([z, n]) => [geef(z), n])]; }
for (const id of Object.keys(DEEL)) if (!tegels[id]) throw new Error('onbekend deelgebied ' + id);
for (const l of landen) {
  if (GEEN.has(l.i)) continue; let z = vanLand[l.i]; if (!z) throw new Error('geen tijdzone voor ' + l.i);
  if (STANDAARD[l.i]) z = [STANDAARD[l.i], ...delen.filter((d) => d.l === l.i).flatMap((d) => (DEEL[d.i] ?? []).map((q) => typeof q === 'string' ? q : q[0]))];
  tegels[l.i] = uniek([...z].sort((a, b) => rang(a) - rang(b))).map(geef);
}
fs.writeFileSync(path.join(DATA, 'zones.json'), JSON.stringify({ zones, tegels }));
console.log(`zones.json: ${zones.length} zones, ${Object.keys(tegels).length} tegels, ${(fs.statSync(path.join(DATA, 'zones.json')).size / 1024).toFixed(0)} kB`);
for (const [i, z] of Object.entries(tegels)) if (z.length > 1) console.log(i, z.map((q) => typeof q === 'number' ? zones[q][1] : q[1]).join(', '));
