// Voegt alle bronnen samen tot compacte, statische bestanden in public/data/.
// Gebruik: npm run data   (downloads komen in .cache/, versies staan vast)
const NE = 'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/v5.1.2/geojson/';
const POP = 'https://raw.githubusercontent.com/datasets/population/e4add90c036201a59e6d31b684386e43568c6600/data/population.csv';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { topology } from 'topojson-server';
import { mergeArcs, neighbors } from 'topojson-client';
import { presimplify, planarTriangleArea } from 'topojson-simplify';
import polylabel from 'polylabel';
import clip from 'polygon-clipping';
import { optimize } from 'svgo';
import * as C from './correcties.mjs';
import * as D from './delen.mjs';

const require = createRequire(import.meta.url);
const wortel = path.resolve(import.meta.dirname, '..');
const CACHE = path.join(wortel, '.cache'), UIT = path.join(wortel, 'public/data');
fs.mkdirSync(CACHE, { recursive: true }); fs.mkdirSync(UIT, { recursive: true });

async function haal(url, naam) {
  const p = path.join(CACHE, naam);
  if (!fs.existsSync(p)) {
    console.log('ophalen', url);
    const r = await fetch(url);
    if (!r.ok) throw new Error(`${r.status} ${url}`);
    fs.writeFileSync(p, Buffer.from(await r.arrayBuffer()));
  }
  return fs.readFileSync(p, 'utf8');
}
const ne = async (n) => JSON.parse(await haal(NE + n + '.geojson', n + '-5.1.2.geojson')).features;
const fout = [], let_op = [];

/* ---------------------------------------------------------------- projectie: Equal Earth, middenmeridiaan 11° O */
const NAAD = -169, MIDDEN = 11, R = 100;
const M = Math.sqrt(3) / 2;
function projecteer(lon, lat) {
  const l = (lon - MIDDEN) * Math.PI / 180, t = Math.asin(M * Math.sin(lat * Math.PI / 180)), t2 = t * t, t6 = t2 ** 3;
  return [R * l * Math.cos(t) / (M * (1.340264 + 3 * -0.081106 * t2 + t6 * (7 * 0.000893 + 9 * 0.003796 * t2))),
    R * t * (1.340264 + -0.081106 * t2 + t6 * (0.000893 + 0.003796 * t2))];
}
/** Lange randen opdelen; altijd vanaf hetzelfde uiteinde gerekend, zodat buren exact dezelfde punten krijgen. */
function verdicht(ring) {
  const uit = [];
  for (let i = 0; i < ring.length - 1; i++) {
    const a = ring[i], b = ring[i + 1];
    uit.push(a);
    const n = Math.ceil(Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1])) / 1);
    const om = a[0] > b[0] || (a[0] === b[0] && a[1] > b[1]), [p, q] = om ? [b, a] : [a, b];
    for (let k = 1; k < n; k++) { const f = (om ? n - k : k) / n; uit.push([p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f]); }
  }
  uit.push(ring.at(-1));
  return uit;
}
/** Vasteland van Antarctica: Natural Earth sluit de ring langs 180° en de pool; wij knippen op onze eigen naad. */
function antarctica(ring) {
  let kust = ring.slice(0, -1).filter(([x, y]) => Math.abs(x) < 179.9999 && y > -89.9);
  const sprong = kust.findIndex((p, i) => Math.abs(p[0] - kust.at(i - 1)[0]) > 180);
  if (sprong > 0) kust = [...kust.slice(sprong), ...kust.slice(0, sprong)];
  if (kust[0][0] > kust.at(-1)[0]) kust.reverse();
  const k = kust.findIndex((p) => p[0] >= NAAD), lat = kust[k][1];
  const r = [[NAAD, lat], ...kust.slice(k), ...kust.slice(0, k).map(([x, y]) => [x + 360, y]), [NAAD + 360, lat]];
  return [...r, [NAAD + 360, -90], [NAAD, -90], r[0]];
}
function kaartvlak(poly, iso) {
  if (iso === 'AQ' && poly[0].some((p) => p[1] < -89.9)) poly = [antarctica(poly[0])];
  else {
    const xs = poly[0].map((p) => p[0]), midden = (Math.min(...xs) + Math.max(...xs)) / 2;
    if (midden < NAAD) poly = poly.map((r) => r.map(([x, y]) => [x + 360, y]));
  }
  return poly.map((r) => verdicht(r).map(([x, y]) => projecteer(x, y)));
}
const vlakken = (g) => (g.type === 'Polygon' ? [g.coordinates] : g.coordinates);
const opp = (r) => { let s = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) s += r[j][0] * r[i][1] - r[i][0] * r[j][1]; return s / 2; };
const doos = (r) => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const [x, y] of r) { if (x < a) a = x; if (y < b) b = y; if (x > c) c = x; if (y > d) d = y; } return [a, b, c, d]; };
const binnen = ([x, y], r) => { let in_ = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if (r[i][1] > y !== r[j][1] > y && x < (r[j][0] - r[i][0]) * (y - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) in_ = !in_; return in_; };

/* ---------------------------------------------------------------- grenzen */
const isoKaart = await ne('ne_10m_admin_0_countries_iso'), feitelijk = await ne('ne_10m_admin_0_countries');
const kos = feitelijk.find((f) => f.properties.ADM0_A3 === 'KOS'), srb = feitelijk.find((f) => f.properties.ADM0_A3 === 'SRB');
kos.properties.ISO_A2_EH = 'XK'; kos.properties.ISO_A3_EH = 'XKX';
const bron = isoKaart.map((f) => (f.properties.ISO_A2_EH === 'RS' ? { ...f, geometry: srb.geometry } : f)).concat(kos)
  .sort((a, b) => (a.properties.ISO_A2_EH < b.properties.ISO_A2_EH ? -1 : 1));
// Betwiste gebieden: gaten vullen volgens de regel in correcties.mjs.
const a3 = Object.fromEntries(feitelijk.map((f) => [f.properties.ADM0_A3, f.properties.ISO_A2_EH]));
const inLand = (p, f) => vlakken(f.geometry).some((v) => binnen(p, v[0]) && !v.slice(1).some((r) => binnen(p, r)));
const opNr = (iso) => bron.find((f) => f.properties.ISO_A2_EH === iso);
const erbij = (iso, delen) => { const f = opNr(iso); f.geometry = { type: 'MultiPolygon', coordinates: [...vlakken(f.geometry), ...delen] }; };
const ingevuld = [];
for (const f of await ne('ne_10m_admin_0_disputed_areas')) {
  const { BRK_A3: id, ADM0_A3, BRK_NAME } = f.properties, delen = vlakken(f.geometry), iso = C.BETWIST[id] ?? a3[ADM0_A3];
  if (id === 'B19') { const m = opNr('MA'); m.geometry = { type: 'MultiPolygon', coordinates: clip.difference(vlakken(m.geometry), delen) }; }
  const nieuw = delen.filter((v) => { const q = polylabel(v, 0.001); return !bron.some((b) => inLand([q[0], q[1]], b)); });
  if (!nieuw.length) continue;
  if (!/^[A-Z]{2}$/.test(iso ?? '')) { if (delen.some((v) => Math.abs(opp(v[0])) > 0.001)) fout.push(`betwist gebied ${id} ${BRK_NAME} niet toegewezen`); continue; }
  erbij(iso, nieuw); ingevuld.push(`${BRK_NAME.replace(/^\uFEFF/, '')} → ${iso}`);
}
// Controle: elk stuk land op de gewone Natural Earth-kaart moet ook op die van ons liggen.
{
  // Scanlijnen: per breedtegraad alle snijpunten per vlak, dan per punt tellen welke landen het bedekken.
  const lijst = (fs) => fs.flatMap((f) => vlakken(f.geometry).map((v) => ({ f, v, d: doos(v[0]) })));
  const std = lijst(feitelijk), ons = lijst(bron), gaten = {};
  const rij = (l, y) => l.filter(({ d }) => y >= d[1] && y <= d[3]).map(({ f, v }) => {
    const xs = [];
    for (const r of v) for (let i = 0, j = r.length - 1; i < r.length; j = i++) if (r[i][1] > y !== r[j][1] > y) xs.push((r[j][0] - r[i][0]) * (y - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]);
    return { f, xs: xs.sort((p, q) => p - q) };
  });
  const op = (l, x) => l.filter(({ xs }) => xs.filter((q) => q <= x).length % 2);
  for (let y = -59.87; y < 84; y += 0.21) {
    const a = rij(std, y), b = rij(ons, y);
    for (let x = -179.9; x < 180; x += 0.21) {
      const s = op(a, x)[0]; if (!s) continue;
      const o = op(b, x); if (o.length === 1) continue;
      (gaten[`${s.f.properties.NAME} ${o.length ? 'dubbel: ' + o.map((z) => z.f.properties.ISO_A2_EH) : 'gat'}`] ??= []).push([x.toFixed(1), y.toFixed(1)]);
    }
  }
  for (const [k, v] of Object.entries(gaten)) fout.push(`${k}: ${v.length} punt(en), bijv. ${v[0]}`);
}
const codes = bron.map((f) => f.properties.ISO_A2_EH);
if (new Set(codes).size !== codes.length || codes.some((c) => !/^[A-Z]{2}$/.test(c))) fout.push('dubbele of ongeldige ISO-codes op de kaart');

/* ---------------------------------------------------------------- deelgebieden: zelfde punten als de landsgrens, zodat alles in één topologie past */
const delen = [];
{
  const bronD = await ne('ne_10m_admin_1_states_provinces'), gb = (await ne('ne_10m_admin_0_map_subunits')).filter((f) => f.properties.ADM0_A3 === 'GBR');
  const sl = (p) => p[0].toFixed(6) + ',' + p[1].toFixed(6), rand = (a, b) => { const p = sl(a), q = sl(b); return p < q ? p + '|' + q : q + '|' + p; };
  const tussen = new Map(); // landsgrensstuk → punten die een binnengrens daar toevoegt
  for (const [land, L] of Object.entries(D.LANDEN)) {
    const groep = new Map(), thuis = opNr(land), stukken = vlakken(thuis.geometry);
    for (const f of land === 'GB' ? gb : bronD.filter((f) => f.properties.iso_a2 === land)) {
      const p = f.properties; let id = land === 'GB' ? 'GB-' + p.SU_A3 : L.regio ? land + '-' + (p.region === 'Melilla' ? 'ML' : p.region_cod.slice(3).trim()) : p.iso_3166_2;
      if (id in D.OVER) id = D.OVER[id]; if (!id) continue;
      const g = groep.get(id) ?? groep.set(id, { id, naam: D.NAMEN[id] ?? p.name_nl, delen: [] }).get(id); g.delen.push(...vlakken(f.geometry));
    }
    // Volgt onze landsgrens een andere betwiste rand dan de bron, dan knippen we de stukken erop bij.
    if (land === 'IN' || land === 'CN') for (const g of groep.values()) {
      const buiten = g.delen.some((v) => v[0].filter((q) => !stukken.some((w) => binnen(q, w[0]) || w[0].some((z) => sl(z) === sl(q)))).length > 2);
      if (buiten) { g.delen = clip.intersection(g.delen, stukken); let_op.push(`${g.id}: bijgeknipt op de landsgrens`); }
    }
    const inDeel = (q, v) => binnen(q, v[0]) && !v.slice(1).some((r) => binnen(q, r));
    for (const g of groep.values()) g.delen = g.delen.filter((v) => { if (Math.abs(opp(v[0])) < 1e-7) return false; const q = polylabel(v, 0.0005); return stukken.some((w) => inDeel(q, w)); });
    // Wat overblijft van het land gaat naar het dichtstbijzijnde stuk.
    const rest = land === 'IN' || land === 'CN' ? clip.difference(stukken, ...[...groep.values()].map((g) => g.delen)) : stukken.filter((w) => { const q = polylabel(w, 0.0005); return ![...groep.values()].some((g) => g.delen.some((v) => inDeel(q, v))); });
    for (const v of rest) {
      const o = Math.abs(opp(v[0])); if (o < 1e-6) continue;
      let best = null, bd = 1e9; for (const g of groep.values()) for (const w of g.delen) for (const z of w[0]) for (const q of [v[0][0], v[0][v[0].length >> 1]]) { const d = Math.hypot(z[0] - q[0], z[1] - q[1]); if (d < bd) { bd = d; best = g; } }
      best.delen = land === 'IN' || land === 'CN' ? clip.union(best.delen, [v]) : [...best.delen, v]; if (o > 0.001) let_op.push(`${land}: los stuk van ${o.toFixed(3)} graad² bij ${best.id}`);
    }
    if (groep.size !== D.AANTAL[land]) fout.push(`${land}: ${groep.size} deelgebieden in plaats van ${D.AANTAL[land]}`);
    // Punten waar een binnengrens op de landsgrens uitkomt, moeten ook in de landsgrens zelf zitten.
    const vanLand = new Set(stukken.flatMap((v) => v.flatMap((r) => r.slice(1).map((q, i) => rand(r[i], q))))), tel = new Map();
    for (const g of groep.values()) for (const v of g.delen) for (const r of v) for (let i = 1; i < r.length; i++) { const k = rand(r[i - 1], r[i]); tel.set(k, [(tel.get(k)?.[0] ?? 0) + 1, r[i - 1], r[i]]); }
    const buur = new Map(); for (const [k, [n, a, b]] of tel) if (n % 2 && !vanLand.has(k)) for (const [x, y] of [[a, b], [b, a]]) (buur.get(sl(x)) ?? buur.set(sl(x), []).get(sl(x))).push(y);
    let mis = 0;
    for (const v of stukken) for (const r of v) for (let i = 1; i < r.length; i++) {
      const a = r[i - 1], b = r[i]; if (sl(a) === sl(b) || tel.has(rand(a, b))) continue;
      let pad = null; const zoek = (q, tot, gezien) => { if (pad || tot.length > 9) return; for (const z of buur.get(sl(q)) ?? []) { if (sl(z) === sl(b)) { if (tot.length) pad = tot; return; } if (!gezien.has(sl(z))) zoek(z, [...tot, z], new Set([...gezien, sl(z)])); if (pad) return; } };
      zoek(a, [], new Set([sl(a)])); if (pad) { tussen.set(sl(a) + '|' + sl(b), pad); tussen.set(sl(b) + '|' + sl(a), [...pad].reverse()); } else mis += Math.hypot(a[0] - b[0], a[1] - b[1]);
    }
    const som = (vs) => vs.reduce((s, v) => s + v.reduce((q, r, i) => q + (i ? -1 : 1) * Math.abs(opp(r)), 0), 0), A = som(stukken), B = [...groep.values()].reduce((s, g) => s + som(g.delen), 0);
    if (Math.abs(A - B) / A > 0.002) fout.push(`${land}: deelgebieden bedekken ${(100 * B / A).toFixed(2)}% van het land`);
    if (mis > 0.05) let_op.push(`${land}: ${mis.toFixed(2)} graad landsgrens sluit niet punt voor punt aan`);
    delen.push(...[...groep.values()].sort((a, b) => (a.id < b.id ? -1 : 1)).map((g) => ({ ...g, land })));
  }
  for (const f of bron) f.geometry = { type: 'MultiPolygon', coordinates: vlakken(f.geometry).map((v) => v.map((r) => r.flatMap((q, i) => (i ? [...(tussen.get(sl(r[i - 1]) + '|' + sl(q)) ?? []), q] : [q])))) };
}
const tegels = [...codes, ...delen.map((d) => d.id)], nLand = codes.length;
if (new Set(tegels).size !== tegels.length) fout.push('dubbele codes bij de deelgebieden');

const objecten = {};
for (const f of bron) { const iso = f.properties.ISO_A2_EH; objecten[iso] = { type: 'GeometryCollection', geometries: vlakken(f.geometry).map((p) => ({ type: 'Polygon', coordinates: kaartvlak(p, iso) })) }; }
for (const d of delen) objecten[d.id] = { type: 'GeometryCollection', geometries: d.delen.map((p) => ({ type: 'Polygon', coordinates: kaartvlak(p, '') })) };
const topo = topology(objecten, 2e6);
const buren = neighbors(codes.map((c) => ({ type: 'GeometryCollection', geometries: topo.objects[c].geometries })));
const eenheid = topo.transform.scale;
const glad = presimplify(topo, planarTriangleArea); // arcs worden absolute [x, y, gewicht]
const punten = (i, tol) => { const a = glad.arcs[i < 0 ? ~i : i].filter((p) => p[2] >= tol(i < 0 ? ~i : i)); return i < 0 ? a.reverse() : a; };
const ringVan = (arcs, tol) => arcs.flatMap((i, n) => { const p = punten(i, tol); return n ? p.slice(1) : p; });

// Per land één samengevoegde vorm: hiermee verdwijnt ook de kunstmatige naad op 180° in Rusland en Fiji.
const vormen = tegels.map((c) => mergeArcs(topo, topo.objects[c].geometries).arcs);
const vol = () => 0;
const maten = vormen.map((ps) => ps.map((p) => Math.abs(opp(ringVan(p[0], vol)))));
const klein = new Set(); // bogen van kleine landen houden al hun punten
vormen.forEach((ps, l) => { if (Math.max(...maten[l]) < (l < nLand ? 0.6 : 0.12)) ps.forEach((p) => p.flat().forEach((i) => klein.add(i < 0 ? ~i : i))); });

const NIVEAUS = [{ naam: 'kaart-0', tol: 0.018, eiland: 0.05, kleinTol: 0.0008 }, { naam: 'kaart-1', tol: 0.0004, eiland: 0.0004, kleinTol: 0.00001 }];
const STAP = 0.0005;
class Schrijver {
  b = [];
  u(n) { while (n > 127) { this.b.push((n & 127) | 128); n = Math.floor(n / 128); } this.b.push(n); }
  s(n) { this.u(n < 0 ? -2 * n - 1 : 2 * n); }
  lijn(ps) { this.u(ps.length); let x = 0, y = 0; for (const p of ps) { const a = Math.round(p[0] / STAP), b = Math.round(p[1] / STAP); this.s(a - x); this.s(b - y); x = a; y = b; } }
}
const niveauVormen = NIVEAUS.map((nv) => {
  const tol = (i) => (klein.has(i) ? nv.kleinTol : nv.tol);
  return { nv, tol, landen: vormen.map((ps, l) => {
    const max = Math.max(...maten[l]);
    const sorteer = ps.map((p, k) => ({ p, m: maten[l][k] })).sort((a, b) => b.m - a.m);
    return sorteer.filter(({ p, m }, k) => k === 0 || ((m >= nv.eiland || (l < nLand && max < 0.6 && m > max * 0.02)) && ringVan(p[0], tol).length > 4))
      .map(({ p }) => p.filter((r, k) => k === 0 || ringVan(r, tol).length > 4));
  }) };
});

/* ---------------------------------------------------------------- meren, per land geknipt zodat ze met de tegel meebewegen */
const meren = (await ne('ne_10m_lakes')).filter((f) => f.geometry && f.properties.scalerank <= 1 && !/Caspian|Aral/i.test(f.properties.name ?? ''))
  .flatMap((f) => vlakken(f.geometry).map((p) => ({ naam: f.properties.name, p: kaartvlak(p, '') }))).filter((m) => Math.abs(opp(m.p[0])) > 0.08);
function dun(r, tol) { // eenvoudige Visvalingam voor losse ringen
  const p = r.slice(0, -1);
  for (;;) { let m = tol, k = -1; if (p.length < 5) break; for (let i = 0; i < p.length; i++) { const o = Math.abs(opp([p.at(i - 1), p[i], p[(i + 1) % p.length]])); if (o < m) { m = o; k = i; } } if (k < 0) break; p.splice(k, 1); }
  return [...p, p[0]];
}
const merenPerLand = [];
for (const m of meren) {
  const poly = m.p.map((r) => dun(r, 0.0015)).filter((r) => r.length > 4), [a, b, c, d] = doos(poly[0]);
  niveauVormen[1].landen.forEach((ps, l) => {
    for (const p of ps) {
      const ringen = p.map((r) => ringVan(r, niveauVormen[1].tol)), [e, f, g, h] = doos(ringen[0]);
      if (e > c || g < a || f > d || h < b) continue;
      const alle = poly[0].every((q) => binnen(q, ringen[0]) && !ringen.slice(1).some((r) => binnen(q, r)));
      const stukken = alle ? [poly] : clip.intersection([poly], [ringen]);
      for (const s of stukken) if (Math.abs(opp(s[0])) > 0.02) merenPerLand.push({ l, s });
    }
  });
}

for (const { nv, tol, landen } of niveauVormen) {
  const w = new Schrijver(), index = new Map(), lijst = [];
  const nr = (i) => { const k = i < 0 ? ~i : i; if (!index.has(k)) { index.set(k, lijst.length); lijst.push(k); } return i < 0 ? ~index.get(k) : index.get(k); };
  const verwijzing = landen.map((ps) => ps.map((p) => p.map((r) => r.map(nr))));
  w.u(lijst.length); let n = 0;
  for (const i of lijst) { const p = punten(i, tol); n += p.length; w.lijn(p); }
  w.u(landen.length);
  for (const ps of verwijzing) { w.u(ps.length); for (const p of ps) { w.u(p.length); for (const r of p) { w.u(r.length); r.forEach((i) => w.s(i)); } } }
  w.u(merenPerLand.length);
  for (const { l, s } of merenPerLand) { w.u(l); w.u(s.length); s.forEach((r) => w.lijn(r)); }
  fs.writeFileSync(path.join(UIT, nv.naam + '.bin'), Buffer.from(w.b));
  console.log(nv.naam, `${(w.b.length / 1024).toFixed(0)} kB, ${n} punten, ${landen.flat().length} vlakken, ${merenPerLand.length} meerdelen`);
}

/* ---------------------------------------------------------------- landgegevens */
const wc = new Map(require('world-countries').map((c) => [c.cca2, c]));
const cldr = (p, s) => require(p).main.nl[s];
const gebied = cldr('cldr-localenames-full/main/nl/territories.json', 'localeDisplayNames').territories;
const munt = cldr('cldr-numbers-full/main/nl/currencies.json', 'numbers').currencies;
const taal = new Intl.DisplayNames('nl', { type: 'language' });
const bevolking = {};
for (const r of (await haal(POP, 'bevolking.csv')).split(/\r?\n/)) { const m = r.match(/,([A-Z]{3}),(\d{4}),([\d.]+)$/); if (m && (!bevolking[m[1]] || +m[2] > bevolking[m[1]][1])) bevolking[m[1]] = [Math.round(+m[3]), +m[2]]; }

const klein1 = (s) => s.charAt(0).toLowerCase() + s.slice(1);
const vol0 = vormen.map((ps, l) => ps.map((p, k) => ({ m: maten[l][k], r: p.map((r) => ringVan(r, vol)) })).sort((a, b) => b.m - a.m));
const landen = codes.map((iso, l) => {
  const c = wc.get(iso), p = bron[l].properties;
  if (!c) { fout.push(`${iso}: niet in world-countries`); return { i: iso }; }
  const naam = C.NAMEN[iso] ?? gebied[iso] ?? c.translations.nld?.common;
  if (!naam) fout.push(`${iso}: geen Nederlandse naam`);
  let h = iso in C.HOOFDSTEDEN ? C.HOOFDSTEDEN[iso] : c.capital?.[0] ?? null;
  h = h === null ? [] : typeof h === 'string' ? [[h]] : h;
  if (!h.length && c.unMember) fout.push(`${iso}: geen hoofdstad`);
  const t = iso in C.TALEN ? C.TALEN[iso].split(', ').filter(Boolean) : Object.keys(c.languages).map((k) => { const n = taal.of(k); if (n === k) fout.push(`${iso}: taal ${k} zonder Nederlandse naam`); return n; });
  const codesM = C.MUNTEN[iso] ?? Object.keys(c.currencies);
  const m = codesM.map((k) => { const [n, s] = C.MUNTNAMEN[k] ?? [munt[k]?.displayName, munt[k]?.['symbol-alt-narrow'] ?? munt[k]?.symbol]; if (!n || !s || s === k) fout.push(`${iso}: munt ${k} zonder naam of symbool`); return [n, s, k]; });
  const wb = bevolking[p.ISO_A3_EH], pop = wb ?? [p.POP_EST, p.POP_YEAR];
  if (!wb) let_op.push(`${iso} ${naam}: inwoneraantal uit Natural Earth (${pop[1]})`);
  if (pop[0] == null || pop[1] == null) fout.push(`${iso}: geen inwoneraantal`);
  // ankerpunt, camerakader en markeringen
  const ps = vol0[l], groot = ps[0].m;
  const [ax, ay] = polylabel(ps[0].r, Math.sqrt(groot) / 80);
  const hoofd = ps.filter((q) => q.m > groot * 0.05).map((q) => doos(q.r[0]));
  const kader = [Math.min(...hoofd.map((b) => b[0])), Math.min(...hoofd.map((b) => b[1])), Math.max(...hoofd.map((b) => b[2])), Math.max(...hoofd.map((b) => b[3]))];
  const merk = [[ax, ay]];
  if (groot < 1.2) for (const q of ps.slice(1)) { const b = doos(q.r[0]), z = [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2]; if (merk.length < 4 && q.m > groot * 0.04 && merk.every((o) => Math.hypot(o[0] - z[0], o[1] - z[1]) > 5)) merk.push(z); }
  const f3 = (n) => Math.round(n * 1000) / 1000;
  return {
    i: iso, n: naam, a: C.ALIAS[iso], s: C.STATUS[iso], r: C.REGIO[c.subregion] ?? (fout.push(`${iso}: regio ${c.subregion}`), ''), h, c: C.KOPJE[iso], p: pop[0], j: pop[1], b: wb ? 1 : 0, o: C.ONBEWOOND.includes(iso) ? 1 : undefined,
    t, m, u: C.TOELICHTING[iso], k: 0, v: [f3(kader[0]), f3(kader[1]), f3(kader[2]), f3(kader[3])], g: +groot.toPrecision(3), q: merk.map((z) => z.map(f3))
  };
});
for (const c of wc.keys()) if (!codes.includes(c)) fout.push(`${c}: wel gegevens, niet op de kaart`);

// Tinten: buren krijgen nooit dezelfde, eilanden letten op wat dichtbij ligt.
const TINTEN = 6, volgorde = landen.map((_, i) => i).sort((a, b) => landen[b].g - landen[a].g), tint = Array(landen.length).fill(-1);
for (const i of volgorde) {
  const straf = Array(TINTEN).fill(0);
  tint.forEach((t, j) => { if (t < 0) return; straf[t] += 0.02; if (buren[i].includes(j)) straf[t] += 100; else { const d = Math.hypot(landen[i].q[0][0] - landen[j].q[0][0], landen[i].q[0][1] - landen[j].q[0][1]); straf[t] += 6 / (3 + d); } });
  tint[i] = straf.indexOf(Math.min(...straf));
}
tint.forEach((t, i) => { landen[i].k = t; if (buren[i].some((j) => j !== i && tint[j] === t)) let_op.push(`${codes[i]}: buur met dezelfde tint`); });
fs.writeFileSync(path.join(UIT, 'landen.json'), JSON.stringify(landen));

/* ---------------------------------------------------------------- gegevens van de deelgebieden */
const plaatsen = (await ne('ne_10m_populated_places')).filter((f) => /capital/i.test(f.properties.FEATURECLA)), f3 = (n) => Math.round(n * 1000) / 1000;
const burenD = neighbors(tegels.slice(nLand).map((c) => ({ type: 'GeometryCollection', geometries: topo.objects[c].geometries })));
const lijstD = delen.map((d, i) => {
  const l = nLand + i, L = D.LANDEN[d.land], ps = vol0[l], groot = ps[0].m, kort = d.id.slice(3);
  if (!d.naam) fout.push(`${d.id}: geen naam`);
  const erin = plaatsen.filter((f) => f.properties.FEATURECLA !== 'Admin-1 region capital' && d.delen.some((v) => binnen(f.geometry.coordinates, v[0]) && !v.slice(1).some((r) => binnen(f.geometry.coordinates, r))));
  const h = d.id in D.HOOFD ? D.HOOFD[d.id] : erin.length === 1 ? erin[0].properties.NAME_NL ?? erin[0].properties.NAME : (let_op.push(`${d.id} ${d.naam}: ${erin.length} hoofdplaatsen in de bron${erin.length ? ' (' + erin.map((f) => f.properties.NAME).join(', ') + ')' : ''}`), null);
  const hoofd = ps.filter((q) => q.m > groot * 0.05).map((q) => doos(q.r[0])), [ax, ay] = polylabel(ps[0].r, Math.sqrt(groot) / 80);
  const m = ps.reduce((s, p) => s + p.r.reduce((q, r, k) => q + (k ? -1 : 1) * Math.abs(opp(r)), 0), 0);
  if (!(m > 0)) fout.push(`${d.id}: oppervlak ${m}`);
  return { i: d.id, n: d.naam, a: D.ALIAS[d.id], l: d.land, y: L.ander?.[kort] ?? L.soort, h: h ?? undefined, w: Math.round(m * 63.71007 ** 2), k: 0, v: [0, 1, 2, 3].map((z) => f3((z < 2 ? Math.min : Math.max)(...hoofd.map((b) => b[z])))), g: +groot.toPrecision(3), q: [[f3(ax), f3(ay)]] };
});
{ // vijf toonverschillen binnen de kleur van het land
  const toon = Array(delen.length).fill(-1);
  for (const i of delen.map((_, i) => i).sort((a, b) => lijstD[b].g - lijstD[a].g)) { const straf = [0, 0.01, 0.02, 0.03, 0.04]; toon.forEach((t, j) => { if (t < 0 || delen[j].land !== delen[i].land) return; straf[t] += burenD[i].includes(j) ? 100 : 3 / (3 + Math.hypot(lijstD[i].q[0][0] - lijstD[j].q[0][0], lijstD[i].q[0][1] - lijstD[j].q[0][1])); }); toon[i] = straf.indexOf(Math.min(...straf)); lijstD[i].k = toon[i]; }
}
fs.writeFileSync(path.join(UIT, 'delen.json'), JSON.stringify({ landen: Object.fromEntries(Object.entries(D.LANDEN).map(([k, v]) => [k, [v.veel, v.een]])), delen: lijstD }));

/* ---------------------------------------------------------------- vlaggen */
const vlagmap = path.join(path.dirname(require.resolve('flag-icons/package.json')), 'flags/4x3'), vlaggen = {};
for (const iso of [...codes, 'GB-ENG', 'GB-SCT', 'GB-WLS', 'GB-NIR', 'ES-CT', 'ES-GA', 'ES-PV']) {
  const p = path.join(vlagmap, iso.toLowerCase() + '.svg');
  if (!fs.existsSync(p)) { fout.push(`${iso}: geen vlag`); continue; }
  vlaggen[iso] = optimize(fs.readFileSync(p, 'utf8'), { multipass: true, floatPrecision: 1, plugins: [{ name: 'preset-default' }] }).data;
}
fs.writeFileSync(path.join(UIT, 'vlaggen.json'), JSON.stringify(vlaggen));

/* ---------------------------------------------------------------- controle en rapport */
const oost = (iso) => vormen[codes.indexOf(iso)].length;
const plek = (lon, lat, deel = false) => { const q = projecteer(lon, lat); return tegels[(deel ? nLand : 0) + vol0.slice(deel ? nLand : 0, deel ? undefined : nLand).findIndex((ps) => ps.some((p) => binnen(q, p.r[0]) && !p.r.slice(1).some((r) => binnen(q, r))))]; };
for (const [n, lon, lat, w] of [['Simferopol', 34.1, 44.95, 'UA'], ['Pristina', 21.16, 42.66, 'XK'], ['Laâyoune', -13.1, 27.1, 'EH'], ['Dakhla', -15.7, 23.9, 'EH'], ['Hargeisa', 44.06, 9.56, 'SO'], ['Kyrenia', 33.3, 35.25, 'CY'], ['Tsjoekotka', 185, 67, 'RU'], ['Taveuni', 180.05, -16.85, 'FJ'], ['Maseru', 27.6, -29.5, 'LS'], ['Vaticaan', 12.4533, 41.9035, 'VA'], ['Bir Tawil', 33.75, 21.87, 'EG'], ['Donetsk', 37.8, 48, 'UA'], ['Golan', 35.75, 32.98, 'SY'], ['Srinagar', 74.8, 34.1, 'IN'], ['Gilgit', 74.3, 35.9, 'PK'], ['Oost-Jeruzalem', 35.24, 31.82, 'PS'], ['Baikonoer', 63.3, 45.8, 'KZ']]) {
  const g = plek(lon, lat); if (w === '?') let_op.push(`${n} ligt op de kaart in ${g ?? 'geen land'}`); else if (g !== w) fout.push(`${n}: verwacht ${w}, gevonden ${g}`);
}
for (const [n, lon, lat, w] of [['Edinburgh', -3.3, 55.9, 'GB-SCT'], ['Austin', -97.7, 30.3, 'US-TX'], ['Honolulu', -157.8, 21.4, 'US-HI'], ['Washington', -77.02, 38.9, 'US-DC'], ['Lelystad', 5.5, 52.5, 'NL-FL'], ['Groningen', 6.57, 53.2, 'NL-GR'], ['Brussel', 4.36, 50.84, 'BE-BRU'], ['Marseille', 5.5, 43.4, 'FR-PAC'], ['Palermo', 13.4, 37.9, 'IT-82'], ['Srinagar', 74.8, 34.1, 'IN-JK'], ['Itanagar', 93.6, 27.1, 'IN-AR'], ['Lhasa', 91.1, 29.6, 'CN-XZ'], ['Canberra', 149.1, -35.4, 'AU-ACT']]) { const g = plek(lon, lat, true); if (g !== w) fout.push(`${n}: verwacht ${w}, gevonden ${g}`); }
const jaren = {}; landen.forEach((l) => { jaren[l.j] = (jaren[l.j] ?? 0) + 1; });
const rapport = `# Datarapport\n\nGemaakt door \`npm run data\`.\n\n- Gebieden op de kaart: ${codes.length} (249 met ISO 3166-1-code, plus Kosovo met XK)\n- Zonder volledige gegevens: ${fout.length}\n- Peiljaren inwoneraantal: ${Object.entries(jaren).map(([j, n]) => `${j} (${n})`).join(', ')}\n- Vlakken: Rusland ${oost('RU')}, Fiji ${oost('FJ')}\n- Deelgebieden: ${delen.length} in ${Object.keys(D.LANDEN).length} landen, ${lijstD.filter((d) => d.h).length} met hoofdplaats\n\n## Problemen\n\n${fout.map((f) => '- ' + f).join('\n') || 'Geen.'}\n\n## Betwiste gebieden ingevuld\n\n${ingevuld.map((f) => '- ' + f).join('\n')}\n\n## Let op\n\n${let_op.map((f) => '- ' + f).join('\n')}\n`;
fs.writeFileSync(path.join(wortel, 'scripts/datarapport.md'), rapport);
console.log(rapport);
for (const f of fs.readdirSync(UIT)) console.log(f, (fs.statSync(path.join(UIT, f)).size / 1024).toFixed(0) + ' kB');
if (fout.length) process.exitCode = 1;
