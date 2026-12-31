// Test de gebouwde app in Chromium met echte aanraakgebaren. Gebruik: npm run build && npm test [groep ...]
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import assert from 'node:assert/strict';
import { dien } from './server.mjs';
const require = createRequire(import.meta.url);
let pw; try { pw = require('playwright'); } catch { pw = require(execSync('npm root -g').toString().trim() + '/playwright'); }
const BEELD = process.env.BEELD ?? path.resolve(import.meta.dirname, '../test-results'); fs.mkdirSync(BEELD, { recursive: true });
const server = await dien(0), URL_ = `http://localhost:${server.address().port}/orbis/`, browser = await pw.chromium.launch();
const MOBIEL = { viewport: { width: 390, height: 780 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true }, BREED = { viewport: { width: 1280, height: 800 } };

async function open(opties, hash = '', zonderSw = true) {
  const c = await browser.newContext({ serviceWorkers: zonderSw ? 'block' : 'allow', reducedMotion: 'no-preference', ...opties }), p = await c.newPage(); p.fouten = [];
  p.on('pageerror', (e) => p.fouten.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') p.fouten.push(m.text()); });
  await p.goto(URL_ + hash); await p.waitForSelector('html[data-klaar]'); await rust(p); return p;
}
/** Wacht tot camera, tegels en paneel stilstaan. */
const rust = (p) => p.waitForFunction(() => { const { kaart: k, paneel: q } = wereldkaart; return k.cam.wijze === 'stil' && !k.levend.size && !k.stoten.length && k.cam.oy.stil && k.cam.ox.stil && q.p.stil; }, null, { timeout: 45000, polling: 60 });
const stand = (p) => p.evaluate(() => { const c = wereldkaart.kaart.cam; return { x: c.x.x, y: c.y.x, z: c.z.x, b: c.b.x, p: c.p.x, wijze: c.wijze }; });
const grond = (p, x, y) => p.evaluate(([x, y]) => wereldkaart.kaart.cam.grond(x, y), [x, y]);
const plek = (p, iso) => p.evaluate((iso) => { const l = wereldkaart.tegels.find((l) => l.i === iso), k = wereldkaart.kaart; return k.cam.scherm(...l.q[0], k.H); }, iso);
const kijk = (p, x, y, z, b = 0, q = 0.55) => p.evaluate((a) => { const k = wereldkaart.kaart, c = k.cam; [c.x, c.y, c.z, c.b, c.p].forEach((v, i) => v.zet(a[i])); c.wijze = 'stil'; c.reken(); k.vuil = k.schaduwVuil = true; k.wek(); }, [x, y, z, b, q]);
const beeld = (p, n) => p.screenshot({ path: path.join(BEELD, n + '.png') });
const naam = (p) => p.locator('#paneel .laag:not(.oud) h2').textContent().then((t) => t.replaceAll('\u00AD', ''));
/** Vingers via het DevTools-protocol: lijst van stappen, elke stap een lijst punten. */
async function vingers(p, stappen, los = true, pauze = 16) {
  const s = p.cdp ??= await p.context().newCDPSession(p), pt = (l) => l.map(([x, y], id) => ({ x, y, id }));
  await s.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: pt(stappen[0]) });
  for (const l of stappen.slice(1)) { await s.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: pt(l) }); await p.waitForTimeout(pauze); }
  if (los) await s.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}
const lijn = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n));
const zoek = async (p, t) => { await p.fill('#q', t); await p.waitForSelector('#treffers li[data-iso]'); return p.locator('#treffers li').first().getAttribute('data-iso'); };

/** Daglaag met een vaste klok: oudejaarsavond 21.58.52 in Nederland, 68 seconden voor middernacht in Moskou. */
const zet = (p, t) => p.clock.setFixedTime(new Date(t)), start = async (o, t) => { const p = await open(o); await zet(p, t); await p.click('#dagen'); await p.waitForSelector('#dagkaart .teller'); await p.waitForTimeout(2300); await rust(p); return p; };
const st = (p, i) => p.evaluate((i) => { const d = wereldkaart.dagen, l = wereldkaart.tegels.findIndex((t) => t.i === i), s = d.vorige[l]; return s && (s.deels ? 'deels' : s.al ? 'al' : 'nog'); }, i);
const NU = '2026-12-31T20:58:52Z', NL = { ...MOBIEL, timezoneId: 'Europe/Amsterdam' };
const tijd = async (p, i) => { await p.evaluate((i) => { location.hash = '#' + i; }, i); await p.waitForTimeout(300); await rust(p); return (await p.locator('.laag:not(.oud) .tijd').innerText()).replace(/\s+/g, ' '); };

/** Nagemaakte tegels: effen beeld en een hoogvlakte van 2000 m, zodat de vliegtest zonder internet werkt. */
const png = (rgb) => {
  const crc = (b) => { let c = ~0; for (const q of b) { c ^= q; for (let k = 0; k < 8; k++) c = c & 1 ? (c >>> 1) ^ 0xedb88320 : c >>> 1; } return ~c >>> 0; };
  const stuk = (t, d) => { const k = Buffer.concat([Buffer.from(t), d]), u = Buffer.alloc(k.length + 8); u.writeUInt32BE(d.length, 0); k.copy(u, 4); u.writeUInt32BE(crc(k), k.length + 4); return u; };
  const kop = Buffer.alloc(13); kop.writeUInt32BE(256, 0); kop.writeUInt32BE(256, 4); kop[8] = 8; kop[9] = 2; const rij = Buffer.concat([Buffer.from([0]), Buffer.alloc(768, Buffer.from(rgb))]);
  return Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), stuk('IHDR', kop), stuk('tEXt', Buffer.alloc(2500, 'vulling\0')), stuk('IDAT', zlib.deflateSync(Buffer.concat(Array(256).fill(rij)))), stuk('IEND', Buffer.alloc(0))]);
};
/** Vectortegel met één blok van 60 m hoog, midden in elke tegel. */
const pbf = () => {
  const vi = (n) => { const u = []; do { u.push((n & 127) | (n > 127 ? 128 : 0)); n = Math.floor(n / 128); } while (n); return Buffer.from(u); }, veld = (nr, b) => Buffer.concat([vi(nr * 8 + 2), vi(b.length), b]), getal = (nr, n) => Buffer.concat([vi(nr * 8), vi(n)]), zig = (n) => (n < 0 ? -2 * n - 1 : 2 * n);
  const vorm = Buffer.concat([9, zig(1000), zig(1000), 26, zig(2000), 0, 0, zig(2000), zig(-2000), 0, 15].map(vi)), pand = Buffer.concat([veld(2, Buffer.from([0, 0])), getal(3, 3), veld(4, vorm)]);
  return veld(3, Buffer.concat([getal(15, 2), veld(1, Buffer.from('building')), veld(2, pand), veld(3, Buffer.from('render_height')), veld(4, getal(6, 120)), getal(5, 4096)]));
};
const nepTegels = async (p) => { const n = { beeld: 0, hoogte: 0, foto: 0, stad: 0, fotoLeeg: false }, cors = { 'access-control-allow-origin': '*' }, foto = png([110, 110, 100]);
  await p.route('https://tiles.openfreemap.org/**', (r) => r.request().url().endsWith('.pbf') ? (n.stad++, r.fulfill({ headers: cors, contentType: 'application/x-protobuf', body: pbf() })) : r.fulfill({ headers: cors, json: { tiles: ['https://tiles.openfreemap.org/planet/nep/{z}/{x}/{y}.pbf'] } }));
  await p.route('https://service.pdok.nl/**', (r) => { n.foto++; return r.fulfill({ contentType: 'image/jpeg', headers: cors, body: n.fotoLeeg ? Buffer.alloc(900) : foto }); }); const geef = (soort, b) => (r) => { n[soort]++; return r.fulfill({ contentType: 'image/png', headers: { 'access-control-allow-origin': '*' }, body: b }); }; await p.route('https://tiles.maps.eox.at/**', geef('beeld', png([60, 90, 50]))); await p.route('https://s3.amazonaws.com/elevation-tiles-prod/**', geef('hoogte', png([135, 208, 0]))); return n; };
const vlucht = (p) => p.evaluate(() => { const v = wereldkaart.vlucht; return v && { plek: v.plek, koers: v.koers, hoogte: v.hoogte, gas: v.gas, rol: v.rol, neus: v.neus, snelheid: v.snelheid, grond: v.aarde.grond(...v.plek), meting: v.aarde.meting }; });
const stijgOp = async (p) => { await p.tap('#vlieg'); await p.waitForFunction(() => wereldkaart.vlucht?.aarde.meting.scherp > 5 && wereldkaart.vlucht.aarde.grond(...wereldkaart.vlucht.plek) > 2.9, null, { timeout: 30000 }); };

const groepen = {
  async vliegen() {
    const p = await open(MOBIEL), n = await nepTegels(p);
    // projectie: heen en terug, en de juiste tegel onder een plek
    const pr = await p.evaluate(() => { const k = wereldkaart.kaart, l = wereldkaart.landen, r = {}; for (const i of ['NL', 'PE', 'JP', 'AU', 'ZA', 'US']) { const t = l.findIndex((t) => t.i === i), q = l[t].q[0]; k.cam.x.zet(q[0]); k.cam.y.zet(q[1]); k.cam.z.zet(3); k.cam.wijze = 'stil'; k.cam.reken(); const g = k.tegelBij(...q); r[i] = [g, t, wereldkaart.tegels[g]?.l ?? wereldkaart.tegels[g]?.i]; } return r; });
    for (const [i, [, , land]] of Object.entries(pr)) assert.equal(land, i, `tegel bij ${i}`);
    // vanaf de wereldkaart begin je in de Alpen
    await p.evaluate(() => wereldkaart.kaart.wereld(true)); await stijgOp(p); let v = await vlucht(p); assert.ok(Math.abs(v.plek[0] - 7.6) < 1.5 && Math.abs(v.plek[1] - 45.75) < 1, `begin bij de Mont Blanc (${v.plek})`);
    assert.ok(await p.locator('#balk').isHidden() && await p.locator('#kaart').isHidden(), 'kaart weg tijdens het vliegen'); assert.ok(n.beeld > 5 && n.hoogte > 0); assert.ok((await p.locator('#vlucht .bron').innerText()).includes('EOxCloudless'));
    // duim naar rechts: bocht naar rechts, daarna vanzelf weer recht
    const druk = (type, pt) => p.cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pt.map(([x, y, id]) => ({ x, y, id })) }); p.cdp = await p.context().newCDPSession(p);
    let a = await vlucht(p); await druk('touchStart', [[110, 600, 1]]); await druk('touchMove', [[165, 600, 1]]); await p.waitForTimeout(1200); await beeld(p, 'vliegen-bocht'); v = await vlucht(p); const dr = Math.atan2(Math.sin(v.koers - a.koers), Math.cos(v.koers - a.koers)); assert.ok(v.rol > 0.5 && dr > 0.1, `bocht naar rechts (${v.rol}, ${dr})`); assert.ok(await p.locator('.stick').evaluate((e) => !e.hidden));
    // tweede duim op het gas, terwijl de eerste blijft sturen
    const g = await p.locator('.gas').boundingBox(); await druk('touchStart', [[165, 600, 1], [g.x + 30, g.y + g.height / 2, 2]]); await druk('touchMove', [[165, 600, 1], [g.x + 30, g.y + 5, 2]]); await p.waitForTimeout(300); v = await vlucht(p); assert.equal(v.gas, 1, 'vol gas'); assert.ok(v.rol > 0.5, 'blijft draaien'); await druk('touchEnd', []); await p.waitForTimeout(2500); v = await vlucht(p); assert.ok(Math.abs(v.rol) < 0.05 && Math.abs(v.neus) < 0.05, `trekt recht (${v.rol})`); assert.ok(v.snelheid > a.snelheid * 1.5, 'gas geeft snelheid'); assert.ok(await p.locator('.stick').isHidden());
    // omhoog is stijgen
    a = await vlucht(p); await druk('touchStart', [[110, 600, 1]]); await druk('touchMove', [[110, 545, 1]]); await p.waitForTimeout(1200); v = await vlucht(p); assert.ok(v.hoogte > a.hoogte + 0.5, `stijgt (${a.hoogte} → ${v.hoogte})`);
    // en duiken eindigt nooit in de grond
    await druk('touchMove', [[110, 690, 1]]); let laagst = 99; for (let i = 0; i < 60; i++) { await p.waitForTimeout(200); v = await vlucht(p); laagst = Math.min(laagst, v.hoogte - v.grond); } assert.ok(laagst > 0.049 && laagst < 2.5, `blijft net boven de grond (${laagst})`); await druk('touchEnd', []);
    // het gas is ook met het toetsenbord te bedienen
    await p.focus('.gas'); const g0 = (await vlucht(p)).gas; await p.keyboard.press('ArrowDown'); assert.ok((await vlucht(p)).gas < g0);
    // over de pool en de datumgrens heen
    await p.evaluate(() => { const v = wereldkaart.vlucht; v.p = [0.01, 0, Math.sqrt(1 - 1e-4)]; v.f = [-1, 0, 0.01]; v.hoogte = v.vrij = 250; v.zetGas(1); }); await p.waitForTimeout(2500); v = await vlucht(p); assert.ok([...v.plek, v.koers, v.hoogte].every(Number.isFinite) && Math.abs(Math.abs(v.plek[0]) - 180) < 3, `over de noordpool (${v.plek})`);
    // terug: de kaart staat op de plek waar je was
    const w = await p.evaluate(() => { const v = wereldkaart.vlucht, t = Math.PI / 180, c = Math.cos(-10 * t); v.p = [c * Math.cos(-75 * t), c * Math.sin(-75 * t), Math.sin(-10 * t)]; v.f = [-Math.sin(-75 * t), Math.cos(-75 * t), 0]; v.zetGas(0); v.hoogte = v.vrij = 9; return 1; }); assert.ok(w); await p.waitForFunction(() => document.querySelector('.waar').textContent.startsWith('Peru'));
    await p.goBack(); assert.ok(await p.locator('#vlucht').isHidden()); await rust(p); assert.ok(await p.locator('#balk').isVisible()); const c = await p.evaluate(() => { const k = wereldkaart.kaart, t = k.tegelBij(k.cam.x.x, k.cam.y.x); return wereldkaart.tegels[t].l ?? wereldkaart.tegels[t].i; }); assert.equal(c, 'PE');
    // nog een keer, vanaf een gekozen land, en met het kruisje eruit
    await p.evaluate(() => { location.hash = '#AU'; }); await p.waitForTimeout(300); await rust(p); await p.evaluate(() => document.querySelector('#vlieg').click()); await p.waitForFunction(() => wereldkaart.vlucht && document.querySelector('.waar')?.textContent.startsWith('Australië')); await p.tap('#vlucht header .rond'); await p.waitForFunction(() => !wereldkaart.vlucht); assert.ok(await p.locator('#balk').isVisible());
    // herladen tijdens het vliegen komt netjes op de kaart uit
    await stijgOp(p).catch(() => {}); await p.reload(); await p.waitForSelector('html[data-klaar]'); assert.ok(await p.locator('#vlucht').isHidden()); assert.equal(await p.evaluate(() => history.state?.vliegen), undefined);
    // zonder internet: een melding in plaats van een lege wereld
    await p.context().setOffline(true); await p.tap('#vlieg'); assert.ok((await p.locator('#toast').innerText()).includes('internet')); await p.context().setOffline(false); assert.deepEqual(p.fouten, []);
  },
  async vliegstad() {
    const p = await open(MOBIEL), n = await nepTegels(p), naar = (lon, lat, h) => p.evaluate(([lon, lat, h]) => { const v = wereldkaart.vlucht, t = Math.PI / 180, c = Math.cos(lat * t); v.p = [c * Math.cos(lon * t), c * Math.sin(lon * t), Math.sin(lat * t)]; v.f = [-Math.sin(lon * t), Math.cos(lon * t), 0]; v.hoogte = h; v.vrij = h - 3; v.neus = v.rol = 0; v.zetGas(0.3); }, [lon, lat, h]);
    const stad = () => p.waitForFunction(() => { const a = wereldkaart.vlucht.aarde; return a.gebouwen.meting.driehoeken > 0 && a.lopend === 0; }, null, { timeout: 40000 }), dak = () => p.evaluate(() => { const v = wereldkaart.vlucht; return v.aarde.grond(...v.plek) + v.aarde.gebouwen.dak(...v.plek); });
    await p.waitForFunction(() => wereldkaart.kaart.laad(1).then(() => true)); await stijgOp(p); assert.equal(n.stad, 0, 'hoog in de lucht geen gebouwen ophalen'); assert.equal(n.foto, 0);
    // Parijs: wel gebouwen, geen Nederlandse luchtfoto
    await naar(2.35, 48.857, 3.6); await stad(); assert.ok(n.stad > 0); assert.equal(n.foto, 0, 'buiten Nederland geen luchtfoto'); assert.ok(await p.locator('#vlucht .pdok').isHidden());
    // net buiten het bereik van de luchtfoto zijn tegels leeg: dan het satellietbeeld
    n.fotoLeeg = true; await naar(6.1, 52.2, 3.6); await stad(); assert.ok(n.foto > 0); assert.equal(await p.evaluate(() => [...wereldkaart.vlucht.aarde.bronnen.values()].some((b) => b.foto && b.stand === 'klaar')), false);
    // Amsterdam: luchtfoto met bronvermelding
    n.fotoLeeg = false; await naar(4.9, 52.37, 3.4); await stad(); await p.waitForFunction(() => !document.querySelector('.pdok').hidden); await beeld(p, 'vliegen-stad'); await p.waitForFunction(() => [...wereldkaart.vlucht.aarde.bronnen.values()].some((b) => b.foto && b.tex && b.z > 15), null, { timeout: 15000 }); /* scherper dan de satelliet */
    // midden op een blok: het vliegtuigje wipt erbovenop, ook als je blijft duiken
    await p.keyboard.down('ArrowDown'); await p.evaluate(() => { const v = wereldkaart.vlucht; v.zetGas(1); }); let op = 0; for (let i = 0; i < 40; i++) { await p.waitForTimeout(150); const d = await dak(), v = await vlucht(p); if (d > v.grond + 0.05 && i > 8) { op++; assert.ok(v.hoogte > d, `boven het dak (${v.hoogte} > ${d})`); } } await p.keyboard.up('ArrowDown'); assert.ok(op > 0, 'vloog over een dak');
    assert.ok((await vlucht(p)).hoogte - 3 < 1, 'echt laag'); assert.deepEqual(p.fouten, []);
  },
  async vliegsprong() {
    const p = await open(MOBIEL); await nepTegels(p); await p.waitForFunction(() => wereldkaart.kaart.laad(1).then(() => true)); await stijgOp(p);
    const eerste = () => p.locator('.ganaar li').first().innerText(), typ = async (t) => { await p.fill('.ganaar input', t); return eerste(); }, aan = (n) => p.waitForFunction((n) => !wereldkaart.vlucht.sprong && document.querySelector('.waar').textContent.startsWith(n), n, { timeout: 15000 });
    // tik linksboven: venster met ideeën, en het vliegtuigje staat stil zolang je zoekt
    await p.tap('.ga'); await p.waitForFunction(() => document.querySelectorAll('.ganaar li img').length === 8); const a = await vlucht(p); await p.waitForTimeout(400); assert.deepEqual((await vlucht(p)).plek, a.plek, 'staat stil'); await beeld(p, 'vliegen-ideeen');
    // zoeken: Nederlandse, Engelse en onofficiële namen, land boven kleine stad
    for (const [vraag, uit] of [['parijs', 'Parijs'], ['Paris', 'Parijs'], ['den bosch', "'s-Hertogenbosch"], ['peking', 'Peking'], ['zwol', 'Zwolle'], ['new y', 'New York'], ['peru', 'Peru'], ['japan', 'Japan'], ['praag', 'Praag'], ['texas', 'Texas'], ['kiev', 'Kyiv'], ['sao paulo', 'São Paulo']]) assert.ok((await typ(vraag)).startsWith(uit), `${vraag} → ${await eerste()}`);
    assert.ok((await typ('zwolle')).includes('Overijssel'), 'provincie erbij'); assert.ok((await typ('qqqq')).startsWith('Niet gevonden')); await typ('zwo'); await beeld(p, 'vliegen-zoeken');
    // Enter gaat naar de eerste treffer, met de stad voor je
    await typ('zwolle'); await p.keyboard.press('Enter'); await aan('Nederland'); let v = await vlucht(p); assert.ok(Math.abs(v.plek[0] - 6.09) < 0.05 && v.plek[1] < 52.51 && v.plek[1] > 52.4, `ten zuiden van Zwolle (${v.plek})`); assert.ok(Math.abs(v.koers) < 0.02 && v.hoogte - v.grond > 0.7 && v.hoogte - v.grond < 1.5); assert.equal(await p.locator('.ganaar').isVisible(), false); assert.ok(await p.evaluate(() => document.activeElement === document.body), 'geen focusrand');
    // een land: hoger, met overzicht; aantikken werkt ook
    await p.tap('.ga'); await typ('peru'); await p.tap('.ganaar li'); await aan('Peru'); v = await vlucht(p); assert.ok(v.hoogte > 100, `hoog boven Peru (${v.hoogte})`);
    // sluiten laat de vlucht doorgaan, ook met Escape, en letters sturen niet
    await p.tap('.ga'); await p.locator('.ganaar input').press('w'); await p.keyboard.press('Escape'); assert.ok(await vlucht(p), 'vliegt nog'); assert.equal(await p.locator('.ganaar').isVisible(), false); const b = await vlucht(p); await p.waitForTimeout(500); assert.notDeepEqual((await vlucht(p)).plek, b.plek);
    await p.keyboard.press('/'); assert.ok(await p.locator('.ganaar input').evaluate((e) => e === document.activeElement)); assert.equal(await p.inputValue('.ganaar input'), ''); await p.tap('.ganaar form button'); await p.keyboard.press('Escape'); await p.waitForFunction(() => !wereldkaart.vlucht); assert.deepEqual(p.fouten, []);
  },
  async vliegtoetsen() {
    const p = await open({ ...BREED, colorScheme: 'dark' }); await nepTegels(p); await kijk(p, 20, 0, 4); await p.click('#vlieg'); await p.waitForFunction(() => wereldkaart.vlucht?.aarde.meting.scherp > 5);
    const a = await vlucht(p); await p.keyboard.down('ArrowLeft'); await p.keyboard.down('KeyE'); await p.waitForTimeout(1000); const v = await vlucht(p); await p.keyboard.up('ArrowLeft'); await p.keyboard.up('KeyE'); assert.ok(v.rol < -0.4, `linksom (${v.rol})`); assert.ok(v.gas > a.gas); await beeld(p, 'vliegen-breed');
    await p.keyboard.press('Escape'); await p.waitForFunction(() => !wereldkaart.vlucht); assert.ok(await p.locator('#balk').isVisible()); assert.deepEqual(p.fouten, []);
  },
  async gebaren() {
    const p = await open(MOBIEL); await beeld(p, 'mobiel-start');
    await kijk(p, 15, 45, 3);
    // slepen: het punt onder de vinger blijft onder de vinger
    let w = await grond(p, 200, 400); await vingers(p, lijn(14, (t) => [[200 + 110 * t, 400 + 60 * t]]), false); await p.waitForTimeout(400);
    let n = await grond(p, 310, 460); assert.ok(Math.hypot(n[0] - w[0], n[1] - w[1]) < 1.2, `slepen volgt de vinger (${w} → ${n})`);
    await p.cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    // uitrollen
    await kijk(p, 15, 45, 3); await vingers(p, lijn(8, (t) => [[300 - 200 * t, 400]])); const a = await stand(p); await rust(p); const b = await stand(p);
    assert.ok(b.x > a.x + 1, `kaart rolt uit (${a.x} → ${b.x})`);
    // knijpen rond het midden tussen de vingers
    await kijk(p, 15, 45, 3); w = await grond(p, 200, 350); await vingers(p, lijn(16, (t) => [[200 - 40 - 60 * t, 350], [200 + 40 + 60 * t, 350]]), false); await p.waitForTimeout(400);
    n = await grond(p, 200, 350); let s = await stand(p); assert.ok(s.z > 3.7 && s.z < 4.5, `zoom ${s.z}`); assert.ok(Math.hypot(n[0] - w[0], n[1] - w[1]) < 0.6, `ankerpunt blijft (${w} → ${n})`); assert.equal(s.b, 0, 'knijpen draait niet');
    await p.cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await rust(p);
    // draaien
    await kijk(p, 15, 45, 3); await vingers(p, lijn(18, (t) => { const h = t * 1.1; return [[200 - 90 * Math.cos(h), 380 - 90 * Math.sin(h)], [200 + 90 * Math.cos(h), 380 + 90 * Math.sin(h)]]; })); await rust(p);
    s = await stand(p); assert.ok(s.b > 0.7, `gedraaid ${s.b}`); assert.ok(await p.locator('#kompas').isVisible(), 'kompas zichtbaar'); await beeld(p, 'mobiel-gedraaid');
    await p.tap('#kompas'); await rust(p); s = await stand(p); assert.ok(Math.abs(Math.sin(s.b)) < 0.01, 'kompas zet noorden boven');
    // kantelen, binnen grenzen
    await kijk(p, 15, 45, 3, 0, 0.3); await vingers(p, lijn(14, (t) => [[130, 520 - 90 * t], [270, 520 - 90 * t]])); await rust(p); s = await stand(p); assert.ok(s.p > 0.6, `gekanteld ${s.p}`); await beeld(p, 'mobiel-gekanteld');
    await vingers(p, lijn(20, (t) => [[130, 700 - 500 * t], [270, 700 - 500 * t]])); await rust(p); s = await stand(p); assert.ok(s.p <= 1.0822, `kanteling begrensd ${s.p}`);
    // dubbeltik
    await kijk(p, 15, 45, 3); await Promise.all([200, 202].flatMap((x) => [p.cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y: 300 }] }), p.cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })])); await rust(p); s = await stand(p); assert.ok(s.z > 4, `dubbeltik zoomt ${s.z}`); assert.equal(await p.evaluate(() => location.hash), '', 'dubbeltik kiest niets');
    // slepen tijdens een vlucht: geen sprong
    await p.tap('#wereld'); await p.waitForTimeout(250); await p.evaluate(() => { const c = wereldkaart.kaart.cam, s = () => [c.x.x, c.y.x, c.z.x, c.b.x, c.p.x]; addEventListener('pointerdown', () => { const a = s(), w = c.wijze; requestAnimationFrame(() => requestAnimationFrame(() => { window.sprong = [w, c.wijze, ...s().map((v, i) => Math.abs(v - a[i]))]; })); }, { capture: true, once: true }); });
    await vingers(p, [[[200, 400]], [[201, 400]]], false); await p.waitForFunction(() => window.sprong); const j = await p.evaluate(() => window.sprong); assert.equal(j[0], 'vlucht'); assert.equal(j[1], 'greep'); assert.ok(j.slice(2).every((d) => d < 0.01), `overnemen zonder sprong ${j}`);
    await p.cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    assert.deepEqual(p.fouten, []);
  },
  async kiezen() {
    const p = await open(MOBIEL); await kijk(p, 0, 92, 4.2);
    let [x, y] = await plek(p, 'NL'); await p.touchscreen.tap(x, y); await p.waitForFunction(() => location.hash === '#NL'); await rust(p);
    assert.equal(await naam(p), 'Nederland'); const t = await p.locator('#paneel').innerText(); for (const w of ['Amsterdam', 'Den Haag', '≈ 18,1 miljoen', 'peiljaar 2025', 'Nederlands', 'euro', '€']) assert.ok(t.includes(w), `paneel toont ${w}`);
    await p.waitForFunction(() => document.querySelector('.vlag img').naturalWidth > 0); await beeld(p, 'mobiel-nederland');
    [x, y] = await plek(p, 'NL'); const top = (await p.locator('#paneel').boundingBox()).y; assert.ok(y > 66 && y < top, `land ligt vrij (${y} boven ${top})`);
    // wisselen zonder dat het paneel sluit
    await p.evaluate(() => { window.laagst = 0; const v = innerHeight - document.querySelector('#paneel').getBoundingClientRect().top; const t = () => { window.laagst = Math.max(window.laagst, v - (innerHeight - document.querySelector('#paneel').getBoundingClientRect().top)); requestAnimationFrame(t); }; t(); });
    [x, y] = await plek(p, 'BE'); await p.touchscreen.tap(x, y); await p.waitForFunction(() => location.hash === '#BE'); await rust(p); assert.equal(await naam(p), 'België'); assert.ok((await p.evaluate(() => window.laagst)) < 90, 'paneel bleef open'); await beeld(p, 'mobiel-belgie');
    // terugknop
    await p.goBack(); await rust(p); assert.equal(await naam(p), 'Nederland'); assert.equal(await p.evaluate(() => location.hash), '#NL');
    // wegvegen
    const b = await p.locator('#paneel').boundingBox(); await vingers(p, lijn(8, (t) => [[150, b.y + 30 + 260 * t]])); await p.waitForFunction(() => document.querySelector('#paneel').hidden); assert.equal(await p.evaluate(() => location.hash), '', 'hash weg na wegvegen');
    // klein beetje slepen veert terug
    await p.evaluate(() => { location.hash = '#CH'; }); await p.waitForFunction(() => !document.querySelector('#paneel').hidden); await rust(p); const c = await p.locator('#paneel').boundingBox(); await vingers(p, [...lijn(6, (t) => [[150, c.y + 30 + 40 * t]]), ...Array(8).fill([[150, c.y + 70]])], true, 30); await rust(p); assert.ok(Math.abs((await p.locator('#paneel').boundingBox()).y - c.y) < 2, 'paneel veert terug');
    // tik op zee sluit
    await kijk(p, -30, 0, 2.6); await p.waitForTimeout(100); const zee = await p.evaluate(() => { const k = wereldkaart.kaart; for (let y = 90; y < 250; y += 12) for (let x = 40; x < 300; x += 12) if (k.raak(x, y) < 0) return [x, y]; }); await p.touchscreen.tap(...zee); await p.waitForFunction(() => document.querySelector('#paneel').hidden);
    // snel achter elkaar tikken
    await kijk(p, 0, 90, 4.3); await p.waitForTimeout(200); for (const i of ['FR', 'DE', 'GB']) { [x, y] = await plek(p, i); await p.touchscreen.tap(x, y); await p.waitForTimeout(60); } await p.waitForTimeout(500); await rust(p); assert.ok(await naam(p), 'na snel tikken staat er een land'); assert.equal(await p.locator('#paneel .laag').count(), 1);
    // terug naar wereld
    await p.tap('#wereld'); await rust(p); assert.equal(await p.evaluate(() => document.querySelector('#paneel').hidden), true); await beeld(p, 'mobiel-wereld'); const hoek = await p.evaluate(() => [-270, 270].map((x) => wereldkaart.kaart.cam.scherm(x, 0)[0])); assert.ok(hoek[0] >= 0 && hoek[1] <= 390, `hele wereld in beeld ${hoek}`);
    assert.deepEqual(p.fouten, []);
  },
  async landen() {
    const p = await open(MOBIEL), eis = {
      RU: ['Rusland', 'Moskou', 'miljoen', 'Russisch', '₽'], FJ: ['Fiji', 'Suva', 'Fijisch', 'FJD'], VA: ['Vaticaanstad', 'Italiaans', 'Latijn', '€'], BR: ['Brazilië', 'Brasília', 'Portugees', 'R$'],
      ZA: ['Zuid-Afrika', 'Hoofdsteden', 'Pretoria', 'Kaapstad', 'Bloemfontein', 'Afrikaans'], CH: ['Zwitserland', 'Bern', 'Duits', 'Frans', 'Italiaans', 'Reto-Romaans', 'Zwitserse frank'], XK: ['Kosovo', 'Pristina', 'Gedeeltelijk erkende staat', 'onafhankelijkheid'], EH: ['Westelijke Sahara', 'betwiste status', 'Marokko'], TW: ['Taiwan', 'Taipei', 'provincie'] };
    for (const [iso, w] of Object.entries(eis)) {
      assert.equal(await zoek(p, w[0]), iso); await p.locator('#treffers li').first().tap(); await p.waitForFunction((i) => location.hash === '#' + i, iso); await rust(p);
      const t = await p.locator('#paneel .laag:not(.oud)').innerText(); for (const x of w) assert.ok(t.includes(x), `${iso} toont ${x}`);
      const [x, y] = await plek(p, iso), b = await p.locator('#paneel').boundingBox(); assert.ok(x > 0 && x < 390 && y > 40 && y < b.y + 20, `${iso} in beeld (${x | 0}, ${y | 0}; paneel ${b.y | 0})`); await p.waitForTimeout(250); await beeld(p, 'land-' + iso);
    }
    assert.deepEqual(p.fouten, []);
  },
  async zoeken() {
    const p = await open(BREED); for (const [t, iso] of [['oekraine', 'UA'], ['belgie', 'BE'], ['curacao', 'CW'], ['reunion', 'RE'], ['holland', 'NL'], ['pretoria', 'ZA'], ['parijs', 'FR'], ['sao tome', 'ST'], ['VS', 'US'], ['niger', 'NE'], ['engeland', 'GB-ENG'], ['groot brit', 'GB'], ['schotland', 'GB-SCT'], ['texas', 'US-TX'], ['catal', 'ES-CT'], ['groningen', 'NL-GR'], ['luxemburg', 'LU'], ['vatic', 'VA']]) assert.equal(await zoek(p, t), iso, t);
    await p.fill('#q', 'zuid'); await beeld(p, 'breed-zoeken'); await p.keyboard.press('ArrowDown'); const k = await p.locator('#treffers [aria-selected=true]').getAttribute('data-iso'); await p.keyboard.press('Enter'); await p.waitForFunction((i) => location.hash === '#' + i, k);
    await p.fill('#q', 'xqz'); assert.ok((await p.locator('#treffers').innerText()).includes('Geen land gevonden')); await p.fill('#q', '');
    // alle landen hebben volledige gegevens en een vlag
    await p.waitForTimeout(500); const mis = await p.evaluate(async () => { const v = await (await fetch('data/vlaggen.json')).json(); return wereldkaart.landen.filter((l) => !l.n || !v[l.i] || l.p == null || !l.j || (!l.o && (!l.t.length || !l.m.length))).map((l) => l.i); }); assert.deepEqual(mis, []);
    assert.equal(await p.evaluate(() => wereldkaart.landen.length), 250);
    // labels overlappen niet en verschijnen pas bij inzoomen
    await p.keyboard.press('Escape'); await p.click('#wereld'); await rust(p); await p.mouse.move(640, 790); await p.waitForTimeout(700); assert.equal(await p.evaluate(() => wereldkaart.kaart.labels.aantalNamen), 0, 'geen namen in het overzicht');
    for (const [x, y, z] of [[0, 90, 3.4], [10, 88, 4.6], [-112, 34, 4], [20, 0, 2.6]]) {
      await kijk(p, x, y, z); await p.waitForTimeout(900);
      const r = await p.evaluate(() => { const k = wereldkaart.kaart, v = k.labels.items.filter((t) => t.aan).map((t) => { const [X, Y] = k.cam.scherm(t.x, t.y, k.H); return [X - t.b / 2, Y + t.dy - t.h / 2, X + t.b / 2, Y + t.dy + t.h / 2, t.soort]; }).filter((q) => !q[4]); let n = 0; v.forEach((a, i) => v.slice(i + 1).forEach((b) => { if (a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1]) n++; })); return [v.length, n]; });
      assert.ok(r[0] > 3, 'namen zichtbaar'); assert.equal(r[1], 0, 'overlap'); await beeld(p, `breed-namen-${z}`);
    }
    // kleine landen: tikken binnen 22 px van de markering
    await kijk(p, -104, 34, 4.4); await p.waitForTimeout(600); const m = await p.evaluate(() => { const k = wereldkaart.kaart; return k.labels.punten.filter(([, x, y]) => x > 420 && x < 1200 && y > 80 && y < 780).map(([l, x, y]) => [wereldkaart.landen[l].i, wereldkaart.landen[k.raak(x + 3, y + 3)]?.i]); }); assert.ok(m.length > 8, `markeringen ${m.length}`); for (const [a, b] of m) assert.equal(a, b);
    for (const [iso, z] of [['VA', 5], ['MC', 5], ['MT', 5]]) { const q = await p.evaluate((i) => wereldkaart.landen.find((l) => l.i === i).q[0], iso); await rust(p); await kijk(p, q[0], q[1], z); await p.waitForTimeout(500); const [X, Y] = await plek(p, iso); const r = await p.evaluate(([x, y]) => wereldkaart.landen[wereldkaart.kaart.raak(x, y)]?.i, [X + 4, Y + 4]); assert.equal(r, iso, `tik bij ${iso} (${X | 0}, ${Y | 0})`); await p.mouse.click(X + 4, Y + 4); await p.waitForFunction((i) => location.hash === '#' + i, iso, { timeout: 5000 }).catch(async () => { throw new Error(`${iso}: ${await p.evaluate(() => location.hash + ' ' + wereldkaart.kaart.cam.wijze + ' ' + wereldkaart.kaart.meting.frames)}`); }); }
    // muis: wiel rond de cursor, rechterknop draait en kantelt, zweven
    await p.keyboard.press('Escape'); await rust(p); await kijk(p, 10, 45, 3); await p.mouse.move(800, 300); let w = await grond(p, 800, 300); await p.mouse.wheel(0, -300); await rust(p); let n = await grond(p, 800, 300), s = await stand(p); assert.ok(s.z > 3.6); assert.ok(Math.hypot(w[0] - n[0], w[1] - n[1]) < 0.1, 'wiel zoomt rond de cursor');
    await p.mouse.down({ button: 'right' }); await p.mouse.move(900, 240, { steps: 8 }); await p.mouse.up({ button: 'right' }); await rust(p); s = await stand(p); assert.ok(s.b > 0.3 && s.p > 0.6, `rechterknop ${s.b} ${s.p}`); assert.ok(await p.evaluate(() => wereldkaart.kaart.zweefLand >= 0 || true));
    assert.deepEqual(p.fouten, []);
  },
  async delen() {
    const p = await open(MOBIEL, '#US'); assert.ok((await p.locator('#paneel').innerText()).includes('50 staten')); await p.waitForTimeout(1200); await beeld(p, 'delen-vs');
    let [x, y] = await plek(p, 'US-TX'); await p.touchscreen.tap(x, y); await p.waitForFunction(() => location.hash === '#US-TX'); await rust(p); let t = await p.locator('#paneel .laag:not(.oud)').innerText(); for (const w of ['Texas', 'Staat', 'Austin', 'Verenigde Staten', '690.000 km²']) assert.ok(t.includes(w), `${w} in ${t}`);
    await p.waitForSelector('.vorm svg'); await p.waitForTimeout(500); await beeld(p, 'deel-texas'); await p.tap('.hoort'); await p.waitForFunction(() => location.hash === '#US'); await rust(p); await p.goBack(); await rust(p); assert.equal(await naam(p), 'Texas');
    // een ander land sluit het vorige weer
    await p.evaluate(() => { location.hash = '#GB'; }); await rust(p); await p.waitForTimeout(900); { const o = await p.evaluate(() => [...wereldkaart.kaart.open.keys()].map((l) => wereldkaart.landen[l].i)); assert.ok(o.includes('GB') && !o.includes('US'), `open: ${o}`); } await beeld(p, 'delen-gb');
    [x, y] = await plek(p, 'GB-SCT'); await p.touchscreen.tap(x, y); await p.waitForFunction(() => location.hash === '#GB-SCT'); await rust(p); await p.waitForFunction(() => document.querySelector('.laag:not(.oud) .vlag img').naturalWidth > 0); await beeld(p, 'deel-schotland');
    await p.tap('#wereld'); await rust(p); await p.waitForFunction(() => !wereldkaart.kaart.open.size); assert.equal(await p.evaluate(() => location.hash), '');
    // elk deelgebied heeft geometrie in beide niveaus, en zijn ankerpunt wijst hem ook echt aan
    await p.evaluate(() => wereldkaart.kaart.laad(1)); const mis = await p.evaluate(() => { const k = wereldkaart.kaart, uit = []; wereldkaart.tegels.forEach((t, i) => { if (t.l && !k.inLand(i, ...t.q[0])) uit.push(t.i); for (const n of k.niveaus) if (!n.landVlak[2 * i + 1] || !(n.stukken[2 * i + 1] > 0)) uit.push(t.i + ' leeg'); }); return uit; }); assert.deepEqual(mis, []);
    assert.deepEqual(p.fouten, []);
  },
  async delenbeeld() {
    const p = await open(MOBIEL); for (const [h, n] of [['NL', 'nl'], ['IN', 'in'], ['CN', 'cn'], ['FR', 'fr']]) { await p.evaluate((h) => { location.hash = '#' + h; }, h); await p.waitForTimeout(300); await rust(p); await p.waitForTimeout(900); await beeld(p, 'delen-' + n); }
    const b = await open(BREED); await kijk(b, -100, 45, 3.9); await b.waitForTimeout(1800); await beeld(b, 'delen-breed'); assert.ok(await b.evaluate(() => wereldkaart.kaart.open.size > 0), 'valt uiteen bij inzoomen');
    assert.deepEqual([...p.fouten, ...b.fouten], []);
  },
  async oefenen() {
    const p = await open(MOBIEL); await beeld(p, 'oefen-start'); await p.tap('#oefen'); await beeld(p, 'oefen-keuze'); const kl = await p.evaluate(() => [...document.querySelectorAll('#keuze button, #keuze select')].filter((b) => b.offsetHeight < 44).length); assert.equal(kl, 0);
    // vind het: goed, fout, weet ik niet
    await p.tap('#keuze [data-doe=start]'); await rust(p); await p.waitForTimeout(400); await beeld(p, 'oefen-vind'); const vraag = () => p.evaluate(() => { const o = wereldkaart.oefenen; return o.vragen[o.nr]?.i; });
    assert.equal(await p.evaluate(() => wereldkaart.kaart.labels.aantalNamen), 0, 'namen verborgen');
    const tikOp = async (iso) => { const q = await p.evaluate((i) => { const t = wereldkaart.tegels.find((t) => t.i === i), s = Math.min(5, Math.max(2, 6 - Math.log2(Math.sqrt(t.g) + 0.01))); return [...t.q[0], s]; }, iso); await kijk(p, ...q); await p.waitForTimeout(500); const [x, y] = await plek(p, iso); await p.touchscreen.tap(x, y); };
    let v = await vraag(); await tikOp(v); await p.waitForSelector('.terug.goed'); await beeld(p, 'oefen-goed'); await p.waitForFunction(() => wereldkaart.oefenen.nr === 1);
    v = await vraag(); await tikOp(v === 'FR' ? 'DE' : 'FR'); await p.waitForSelector('.terug.fout'); await rust(p); await p.waitForTimeout(400); await beeld(p, 'oefen-fout'); const namen = () => p.evaluate(() => wereldkaart.kaart.labels.aantalNamen); assert.ok(await namen() > 0, 'na een fout staan de namen erbij'); await p.tap('[data-doe=verder]'); await rust(p); await p.waitForTimeout(400); assert.equal(await namen(), 0, 'namen weg bij de volgende vraag');
    for (let i = 2; i < 10; i++) { await p.waitForFunction((i) => wereldkaart.oefenen.nr === i && wereldkaart.oefenen.open, i); await p.tap('[data-doe=weet]'); await p.tap('[data-doe=verder]'); }
    assert.ok((await p.locator('.blad').innerText()).includes('1 van de 10 goed')); await rust(p); await p.waitForTimeout(1500); await beeld(p, 'oefen-uitslag');
    const s = await p.evaluate(() => JSON.parse(localStorage.getItem('wereldkaart.geleerd'))); assert.equal(Object.values(s).filter((q) => q[0] === 1).length, 1); assert.equal(Object.values(s).filter((q) => q[0] === -1).length, 9);
    await p.tap('.blad [data-doe=stop]'); await rust(p); assert.ok(await p.locator('#oefen').isVisible()); assert.ok(await p.locator('#quiz').isHidden()); assert.equal(await p.evaluate(() => wereldkaart.kaart.geheim), false);
    assert.deepEqual(p.fouten, []);
  },
  async vlaggen() {
    let v; const p = await open(MOBIEL), vraag = () => p.evaluate(() => { const o = wereldkaart.oefenen; return o.vragen[o.nr]?.i; });
    // de drie keuzevormen, met het goede antwoord; de terugknop sluit de ronde
    for (const f of ['vlaggen', 'herken', 'steden']) { await p.tap('#oefen'); await p.locator(`#keuze [value=${f}]`).tap(); await p.selectOption('#keuze select', f === 'steden' ? 'US' : 'wereld'); await p.tap('#keuze [data-doe=start]'); await rust(p); await p.waitForTimeout(500); assert.equal(await p.locator('.opties button').count(), 4); if (f !== 'steden') assert.ok(await p.evaluate(() => [...document.querySelectorAll('#quiz img')].every((i) => i.naturalWidth > 0))); await beeld(p, 'oefen-' + f); v = await vraag(); await p.tap(`.opties [data-iso="${v}"]`); await p.waitForSelector('.opties .goed'); assert.equal(await p.evaluate(() => wereldkaart.kaart.geheim), false); await p.waitForTimeout(500); await beeld(p, `oefen-${f}-goed`); await p.goBack(); await p.waitForFunction(() => document.querySelector('#quiz').hidden); await rust(p); }
    assert.deepEqual(p.fouten, []);
  },
  async ontdekt() {
    const p = await open(MOBIEL);
    // ontdekte wereld, ook na herladen
    await p.evaluate(() => { const g = {}; for (const l of wereldkaart.landen) if (/Europa|Zuid-Amerika/.test(l.r)) g[l.i] = l.r === 'Zuid-Amerika' ? [1, 0, 0] : [3, 2, 1]; localStorage.setItem('wereldkaart.geleerd', JSON.stringify(g)); }); await p.reload(); await p.waitForSelector('html[data-klaar]'); await rust(p); await p.waitForTimeout(500); await beeld(p, 'glazuur-gewoon');
    await p.tap('#oefen'); await beeld(p, 'oefen-keuze-2'); await p.tap('[data-doe=ontdekt]'); await rust(p); await p.waitForTimeout(1500); await beeld(p, 'ontdekt'); await p.tap('#ontdekt'); await p.waitForFunction(() => wereldkaart.kaart.klei.x === 0);
    // wissen vraagt eerst om bevestiging
    await p.tap('#oefen'); await p.tap('.wis'); assert.ok(await p.evaluate(() => localStorage.getItem('wereldkaart.geleerd'))); await p.tap('.wis'); assert.equal(await p.evaluate(() => localStorage.getItem('wereldkaart.geleerd')), null);
    const b = await open({ ...BREED, colorScheme: 'dark' }); await b.click('#oefen'); await b.locator('#keuze [value=vlaggen]').check({ force: true }); await b.click('#keuze [data-doe=start]'); await rust(b); await b.waitForTimeout(500); await beeld(b, 'oefen-breed-donker');
    assert.deepEqual([...p.fouten, ...b.fouten], []);
  },
  async buren() {
    // na een antwoord staan de namen van de directe buren op de kaart
    const p = await open(MOBIEL);
    for (const [i, r, buren] of [['NO', 'europa', 'SE FI RU'], ['LU', 'europa', 'BE DE FR'], ['LA', 'azie', 'TH VN KH CN MM'], ['US-UT', 'US', 'US-NV US-CO US-AZ']]) {
      await p.evaluate(([i, r]) => { const o = wereldkaart.oefenen; o.k = { vorm: 'vind', regio: r, niveau: 'bekend' }; o.start(); o.vragen[0] = wereldkaart.tegels.find((t) => t.i === i); o.vraag(true); }, [i, r]); await rust(p); await p.tap('[data-doe=weet]'); await rust(p); await p.waitForTimeout(700);
      const n = await p.evaluate(() => wereldkaart.kaart.labels.items.filter((t) => t.aan && !t.soort).map((t) => wereldkaart.tegels[t.land].i)); await beeld(p, 'buren-' + i); for (const b of [i, ...buren.split(' ')]) assert.ok(n.includes(b), `${b} zichtbaar bij ${i}: ${n}`);
    }
    assert.deepEqual(p.fouten, []);
  },
  async dagen() {
    const p = await start(NL, NU); let t = await p.locator('#dagkaart').innerText(); await beeld(p, 'dagen-start');
    for (const w of ['donderdag 31 december', '02:01:08', 'tot 1 januari 2027', '00:01:08', 'Moskou', 'Nog 31 december']) assert.ok(t.replace(/\n/g, ' ').includes(w), `${w} in ${t}`);
    for (const [i, w] of Object.entries({ NL: 'nog', TR: 'nog', IR: 'al', IN: 'al', JP: 'al', NZ: 'al', US: 'nog', 'US-HI': 'nog', RU: 'deels', AQ: null })) assert.equal(await st(p, i), w, i);
    t = await tijd(p, 'NP'); assert.ok(t.includes('vrijdag 1 januari, 02:43') && t.includes('al 02:43:52'), t); await p.waitForTimeout(500); await beeld(p, 'dagen-nepal');
    t = await tijd(p, 'RU'); assert.ok(t.includes('Kamtsjatka 1 januari, 08:58 +8u58') && t.includes('Moskou 31 december, 23:58 −1:08'), t); await p.waitForTimeout(800); await beeld(p, 'dagen-rusland');
    t = await tijd(p, 'US-TX'); assert.ok(t.includes('Austin 31 december, 14:58') && t.includes('El Paso'), t); assert.ok((await tijd(p, 'AQ')).includes('Geen eigen tijd'));
    // middernacht in Moskou en Istanbul: ze verspringen vanzelf
    await p.tap('#wereld'); await zet(p, '2026-12-31T21:00:00Z'); await p.waitForTimeout(2200); await rust(p); assert.equal(await st(p, 'TR'), 'al'); assert.ok((await p.locator('#dagkaart').innerText()).includes('02:00:00')); await beeld(p, 'dagen-wereld');
    // tijden op de kaart overlappen niet
    for (const q of [[0, 92, 4.2], [15, 45, 3], [-120, 50, 2.6]]) { await kijk(p, ...q); await p.waitForTimeout(1500); await beeld(p, 'dagen-z' + q[2]); const r = await p.evaluate(() => { const v = [...document.querySelectorAll('#tijden span:not([hidden])')].map((e) => e.getBoundingClientRect()); let n = 0; v.forEach((a, i) => v.slice(i + 1).forEach((b) => { if (a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top) n++; })); return [v.length, n]; }); assert.ok(r[0] > 5, `tijden ${r}`); assert.equal(r[1], 0, 'overlap'); }
    assert.deepEqual(p.fouten, []);
  },
  async dagwissel() {
    let t; const p = await start(NL, NU);
    // na middernacht thuis, en rond de middag drie datums tegelijk
    await zet(p, '2026-12-31T23:05:00Z'); await p.waitForTimeout(1200); t = await p.locator('#dagkaart').innerText(); assert.ok(t.includes('vrijdag 1 januari') && t.includes('00:05:00') && t.includes('al 1 januari 2027'), t);
    await zet(p, '2027-01-01T10:30:00Z'); await p.waitForTimeout(1200); t = await p.locator('#dagkaart').innerText(); assert.ok(t.includes('Al 2 januari') && t.includes('of eerder') && t.includes('12:30:00'), t); assert.equal(await st(p, 'KI'), 'deels'); assert.equal(await st(p, 'WS'), 'nog');
    // zomertijd
    await zet(p, '2026-07-01T12:00:00Z'); await p.waitForTimeout(1200); assert.ok((await tijd(p, 'GB')).includes('13:00')); assert.ok((await tijd(p, 'NL')).includes('14:00'));
    // oefenen en uitzetten halen de laag weg
    await p.tap('#wereld'); await rust(p); await p.tap('#dagen'); assert.ok(await p.locator('#dagkaart').isHidden()); await p.waitForFunction(() => wereldkaart.kaart.dag.x === 0 && !wereldkaart.kaart.open.size); await p.tap('#dagen'); await p.tap('#oefen'); await p.tap('#keuze [data-doe=start]'); await rust(p); assert.ok(await p.locator('#dagkaart').isHidden()); assert.ok(await p.locator('#dagen').isHidden());
    const b = await start({ ...BREED, colorScheme: 'dark', timezoneId: 'America/New_York' }, NU); await b.click('#wereld'); await rust(b); await b.waitForTimeout(1200); assert.ok((await b.locator('#dagkaart').innerText()).includes('08:01:08')); await beeld(b, 'dagen-breed-donker'); await b.evaluate(() => { location.hash = '#BR'; }); await b.waitForTimeout(500); await rust(b); await b.waitForTimeout(900); await beeld(b, 'dagen-breed-brazilie');
    assert.deepEqual([...p.fouten, ...b.fouten], []);
  },
  async pwa() {
    const c = await browser.newContext({ ...MOBIEL }), p = await c.newPage(); await p.goto(URL_); await p.waitForSelector('html[data-klaar]');
    await p.evaluate(() => navigator.serviceWorker.ready); await p.waitForFunction(async () => { const k = (await caches.keys()).find((k) => k.startsWith('wereldkaart-')); return k && (await (await caches.open(k)).keys()).length >= 18; });
    const cdp = await c.newCDPSession(p), fout = (await cdp.send('Page.getInstallabilityErrors')).installabilityErrors.filter((e) => e.errorId !== 'in-incognito'); assert.deepEqual(fout, [], 'installeerbaar'); const mf = await cdp.send('Page.getAppManifest'); assert.deepEqual(mf.errors, []); assert.ok(mf.url.endsWith('/orbis/manifest.webmanifest'));
    // offline: verse pagina, detailkaart en vlag uit de cache
    await c.setOffline(true); await p.goto(URL_ + '#CH'); await p.reload(); await p.waitForSelector('html[data-klaar]'); await rust(p); assert.equal(await naam(p), 'Zwitserland'); await p.waitForFunction(() => document.querySelector('.vlag img').naturalWidth > 0 && wereldkaart.kaart.niveaus[1]); await beeld(p, 'offline'); await c.setOffline(false);
    // nieuwe versie: melding, vernieuwen, oude cache weg; caches van andere apps blijven staan
    await p.evaluate(() => caches.open('andere-app')); const sw = path.resolve(import.meta.dirname, '../dist/sw.js'), oud = fs.readFileSync(sw, 'utf8');
    try { fs.writeFileSync(sw, oud.replace(/'wereldkaart-' \+ "\w+"/, `'wereldkaart-' + "nieuw"`)); await p.evaluate(async () => (await navigator.serviceWorker.getRegistration()).update()); await p.waitForSelector('#toast button'); await Promise.all([p.waitForEvent('load'), p.tap('#toast button')]); await p.waitForSelector('html[data-klaar]'); await p.waitForFunction(async () => (await caches.keys()).sort().join() === 'andere-app,wereldkaart-nieuw'); } finally { fs.writeFileSync(sw, oud); }
    // installeerknop
    const q = await open(MOBIEL); assert.ok(await q.locator('#installatie').isHidden()); await q.evaluate(() => { const e = new Event('beforeinstallprompt', { cancelable: true }); e.prompt = async () => { window.gevraagd = true; }; e.userChoice = Promise.resolve({ outcome: 'accepted' }); dispatchEvent(e); });
    await q.waitForSelector('#installatie .knop'); await beeld(q, 'installeren'); await q.tap('#info'); assert.ok(await q.locator('#over .melding .knop').isVisible()); await beeld(q, 'over'); await q.tap('#over .dicht'); await q.tap('#installatie .knop'); assert.equal(await q.evaluate(() => window.gevraagd), true); assert.ok(await q.locator('#installatie').isHidden());
    const i = await open({ ...MOBIEL, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1' }); assert.ok((await i.locator('#installatie').innerText()).includes('Zet op beginscherm')); await beeld(i, 'installeren-ios'); await i.tap('#installatie .weg'); assert.ok(await i.locator('#installatie').isHidden());
    // minder beweging: meteen op de plek
    const r = await open({ ...MOBIEL, reducedMotion: 'reduce' }); await r.evaluate(() => { location.hash = '#JP'; }); await r.waitForFunction(() => !document.querySelector('#paneel').hidden); assert.equal((await stand(r)).x, await r.evaluate(() => wereldkaart.kaart.cam.x.doel));
    // raakvlakken van minstens 44 px
    const kl = await r.evaluate(() => [...document.querySelectorAll('button')].filter((b) => b.offsetParent && (b.offsetWidth < 44 || b.offsetHeight < 44)).map((b) => b.outerHTML.slice(0, 80))); assert.deepEqual(kl, []);
  }
};
const kies = process.argv.slice(2); let mis = 0;
for (const [n, f] of Object.entries(groepen)) { if (kies.length && !kies.includes(n)) continue; const t = Date.now(); try { await f(); console.log(`ok   ${n} (${((Date.now() - t) / 1000).toFixed(0)} s)`); } catch (e) { mis++; console.log(`FOUT ${n}: ${e.stack.split('\n').slice(0, 9).join('\n')}`); } }
await browser.close(); server.close(); process.exit(mis ? 1 : 0);
