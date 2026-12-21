// Tekent het logo en maakt er alle app-iconen van. Gebruik: npm run icons (heeft Playwright met Chromium nodig).
// Het logo: een geglazuurd bord met landtegels, waarvan er één omhoog komt.
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
const uit = new URL('../public/icons/', import.meta.url).pathname;

const BORD = 'M52 0H248Q300 0 300 52V248Q300 300 248 300H52Q0 300 0 248V52Q0 0 52 0Z';
const WEST = 'M44 60Q42 36 66 38L112 40Q134 42 130 66Q126 90 142 108Q152 124 138 142Q118 164 122 196Q126 232 102 256Q80 268 66 244Q40 196 44 150Z';
const OOST = 'M196 40Q234 34 256 58Q268 74 262 100Q258 124 240 122Q222 118 206 100Q184 86 180 64Q180 44 196 40Z';
const MIDDEN = 'M176 128Q198 112 218 136Q236 156 256 164Q272 178 260 206Q244 246 206 258Q172 266 160 236Q152 212 158 186Q152 148 176 128Z';
const vorm = (d, x, y, hoogte, top, zij, extra = '') => {
  const m = (dy) => `transform="matrix(.75 .433 -.75 .433 ${x} ${y + dy})"`; let s = '';
  for (let h = hoogte; h > 0; h -= 2) s += `<path d="${d}" ${m(h)} fill="${zij}"/>`;
  return s + `<path d="${d}" ${m(0)} fill="${top}"${extra}/>`;
};
const teken = (x = 256, y = 136) => vorm(BORD, x, y, 42, '#8fc0cd', '#f3f4f7') + vorm(BORD.replace(/x/, ''), x, y, 0, '#8fc0cd', '')
  + vorm(WEST, x, y - 12, 12, '#e5c069', '#a98635') + vorm(OOST, x, y - 12, 12, '#e39c8b', '#a8604f')
  + `<path d="${MIDDEN}" transform="matrix(.75 .433 -.75 .433 ${x + 10} ${y + 8})" fill="#1f1b3a" opacity=".32"/>`
  + vorm(MIDDEN, x, y - 62, 50, '#3b58ea', '#1c2f9a');
const svg = (binnen, achter = '') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">${achter}${binnen}</svg>`;
const GROND = '<defs><radialGradient id="g" cx=".32" cy=".2" r="1"><stop offset="0" stop-color="#3a3266"/><stop offset="1" stop-color="#1d1838"/></radialGradient></defs>';
const maat = (s) => `<g transform="translate(256 256) scale(${s}) translate(-256 -278)">${teken()}</g>`;
const bestanden = {
  'icon.svg': svg(maat(1.12), GROND + '<rect width="512" height="512" rx="112" fill="url(#g)"/>'),
  'logo.svg': svg(maat(1.3)),
  vol: svg(maat(0.82), GROND + '<rect width="512" height="512" fill="url(#g)"/>'),
  apple: svg(maat(1.02), GROND + '<rect width="512" height="512" fill="url(#g)"/>')
};
for (const n of ['icon.svg', 'logo.svg']) fs.writeFileSync(uit + n, bestanden[n]);
let pw; const require = createRequire(import.meta.url);
try { pw = require('playwright'); } catch { pw = require(execSync('npm root -g').toString().trim() + '/playwright'); }
const b = await pw.chromium.launch(), p = await b.newPage();
for (const [naam, bron, px] of [['icon-192.png', 'icon.svg', 192], ['icon-512.png', 'icon.svg', 512], ['maskable-192.png', 'vol', 192], ['maskable-512.png', 'vol', 512], ['apple-touch-icon.png', 'apple', 180], ['favicon-32.png', 'icon.svg', 32]]) {
  await p.setViewportSize({ width: px, height: px });
  await p.setContent(`<style>*{margin:0}svg{display:block;width:${px}px;height:${px}px}</style>${bestanden[bron]}`);
  await p.screenshot({ path: uit + naam, omitBackground: true });
}
await b.close();
