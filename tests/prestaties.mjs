// Meet framerate en JavaScript-tijd per frame tijdens slepen en zoomen. Gebruik: node tests/prestaties.mjs [cpu-vertraging] [url]
// Let op: zonder grafische kaart tekent Chromium in software; de framerate zegt dan weinig, de JavaScript-tijd wel.
import { createRequire } from 'node:module'; import { execSync } from 'node:child_process'; import { dien } from './server.mjs';
const require = createRequire(import.meta.url); let pw; try { pw = require('playwright'); } catch { pw = require(execSync('npm root -g').toString().trim() + '/playwright'); }
const rem = +(process.argv[2] ?? 4), s = process.argv[3] ? null : await dien(0), b = await pw.chromium.launch();
const c = await b.newContext({ viewport: { width: 390, height: 780 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' }), p = await c.newPage(), cdp = await c.newCDPSession(p);
await p.goto(process.argv[3] ?? `http://localhost:${s.address().port}/orbis/`); await p.waitForSelector('html[data-klaar]'); await p.waitForTimeout(5000);
console.log('grafisch:', await p.evaluate(() => { const g = document.createElement('canvas').getContext('webgl2'), e = g.getExtension('WEBGL_debug_renderer_info'); return g.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : g.RENDERER); }));
await cdp.send('Emulation.setCPUThrottlingRate', { rate: rem });
const meet = async (naam, f) => {
  await p.evaluate(() => { const k = wereldkaart.kaart; window.m = { t: [], js: [], dc: [] }; if (!k.oudFrame) { k.oudFrame = k.teken.bind(k); } let v = 0; const F = (nu) => { if (v) m.t.push(nu - v); v = nu; if (window.m.stop) return; requestAnimationFrame(F); }; requestAnimationFrame(F); k.meting.frames = k.meting.cpu = 0; k.teken = () => { k.oudFrame(); m.dc.push(k.meting.tekenopdrachten); }; });
  const e = Date.now() + 5000; let i = 0; while (Date.now() < e) { await f(i++); }
  console.log(naam, await p.evaluate(() => { m.stop = 1; const k = wereldkaart.kaart, t = m.t.sort((a, b) => a - b); return { fps: +(1000 / (t.reduce((a, b) => a + b, 0) / t.length)).toFixed(1), jsPerFrame: +(k.meting.cpu / k.meting.frames).toFixed(2) + ' ms', tekenopdrachten: Math.max(...m.dc), driehoeken: k.meting.driehoeken | 0 }; }));
};
const raak = (type, pt) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pt.map(([x, y], id) => ({ x, y, id })) });
await raak('touchStart', [[200, 400]]); await meet('slepen ', async (i) => raak('touchMove', [[200 + 120 * Math.sin(i / 9), 400 + 90 * Math.cos(i / 7)]])); await raak('touchEnd', []);
await raak('touchStart', [[150, 400], [250, 400]]); await meet('zoomen ', async (i) => { const d = 60 + 55 * Math.sin(i / 14 - 1); return raak('touchMove', [[200 - d, 400 - d / 5], [200 + d, 400 + d / 5]]); }); await raak('touchEnd', []);
await p.evaluate(() => { const k = wereldkaart.kaart; k.cam.vlieg(0, 92, 5); k.wek(); }); await p.waitForTimeout(4000);
await raak('touchStart', [[200, 400]]); await meet('detail ', async (i) => raak('touchMove', [[200 + 120 * Math.sin(i / 9), 400 + 90 * Math.cos(i / 7)]])); await raak('touchEnd', []);
await b.close(); s?.close();
