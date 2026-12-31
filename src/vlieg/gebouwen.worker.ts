// Haalt een vectortegel op en maakt van de gebouwen muren en daken, buiten de hoofdthread.
import earcut from 'earcut';

/** Coördinaten in tegeleenheden (4096 per tegel), hoogtes in meters. */
export interface Blok {
  sleutel: string; /** x, y, hoogte (dm), afstand langs de muur (dm), kleurplek u, v, normaal x, y, soort (127 = dak), leeg */ hoeken: ArrayBuffer; index: Uint32Array;
  /** per vak van 4 bij 4: begin en aantal in de index */ vakken: Uint32Array; /** eerste hoekpunt per gebouw */ begin: Uint32Array; /** middelpunt per gebouw */ ankers: Float32Array; /** hoogste dak per cel, in meters */ raster: Uint16Array;
}
export const CEL = 128;
const BRON = 'https://tiles.openfreemap.org/planet', VOET = -60, MAX_HOOGTE = 830; let adres: Promise<string> | null = null;
const tegel = () => adres ??= fetch(BRON).then((r) => { if (!r.ok) throw new Error('planet ' + r.status); return r.json(); }).then((j) => j.tiles[0] as string).catch((e) => { adres = null; throw e; });

self.onmessage = async (e: MessageEvent<{ sleutel: string; x: number; y: number }>) => {
  const { sleutel, x, y } = e.data, stuur = (b: unknown, t: Transferable[] = []) => (self as unknown as Worker).postMessage(b, t);
  try {
    const r = await fetch((await tegel()).replace('{z}', '14').replace('{x}', String(x)).replace('{y}', String(y))); if (!r.ok && r.status !== 404) throw new Error('tegel ' + r.status);
    const lat = Math.atan(Math.sinh(Math.PI * (1 - 2 * (y + 0.5) / 16384))), b = bouw(sleutel, r.ok ? new Uint8Array(await r.arrayBuffer()) : new Uint8Array(), 40075017 * Math.cos(lat) / 16384 / 4096);
    stuur(b, [b.hoeken, b.index.buffer, b.vakken.buffer, b.begin.buffer, b.ankers.buffer, b.raster.buffer]);
  } catch (f) { stuur({ sleutel, fout: String(f) }); }
};

/* ------------------------------------------------ Mapbox Vector Tile, alleen de laag met gebouwen */
type Teller = { i: number };
const getal = (b: Uint8Array, t: Teller) => { let r = 0, m = 1, c: number; do { c = b[t.i++]; r += (c & 127) * m; m *= 128; } while (c > 127 && t.i < b.length); return r; };
const zig = (n: number) => (n % 2 ? -(n + 1) / 2 : n / 2);
function velden(b: Uint8Array, f: (nr: number, getal: number, stuk: Uint8Array) => void) {
  const t = { i: 0 }, niets = new Uint8Array(); while (t.i < b.length) { const k = getal(b, t), s = k & 7; if (s === 0) f(k >> 3, getal(b, t), niets); else { const l = s === 2 ? getal(b, t) : s === 1 ? 8 : 4; f(k >> 3, 0, b.subarray(t.i, t.i += l)); } }
}
interface Pand { ringen: number[][]; van: number; tot: number }
function lees(b: Uint8Array): Pand[] {
  const uit: Pand[] = [], tekst = new TextDecoder();
  velden(b, (nr, _, laag) => {
    if (nr !== 3) return; let naam = '', maat = 4096; const vormen: Uint8Array[] = [], sleutels: string[] = [], waarden: (number | boolean | null)[] = [];
    velden(laag, (n, g, s) => {
      if (n === 1) naam = tekst.decode(s); else if (n === 2) vormen.push(s); else if (n === 3) sleutels.push(tekst.decode(s)); else if (n === 5) maat = g;
      else if (n === 4) { let w: number | boolean | null = null; velden(s, (q, v, d) => { const k = new DataView(d.buffer, d.byteOffset, d.byteLength); w = q === 2 ? k.getFloat32(0, true) : q === 3 ? k.getFloat64(0, true) : q === 6 ? zig(v) : q === 7 ? !!v : q === 1 ? null : v; }); waarden.push(w); }
    });
    if (naam !== 'building') return;
    for (const v of vormen) {
      let labels: Uint8Array = new Uint8Array(), vorm = labels; velden(v, (n, _g, s) => { if (n === 2) labels = s; if (n === 4) vorm = s; }); const eig: Record<string, number | boolean | null> = {}, t = { i: 0 };
      while (t.i < labels.length) { const k = sleutels[getal(labels, t)]; eig[k] = waarden[getal(labels, t)]; }
      if (eig.hide_3d) continue; const tot = Math.min(MAX_HOOGTE, Number(eig.render_height) || 5), van = Math.min(tot, Number(eig.render_min_height) || 0);
      const p = { i: 0 }; let x = 0, y = 0, ring: number[] = [], pand: Pand | null = null; const f = 4096 / maat;
      while (p.i < vorm.length) {
        const o = getal(vorm, p), wat = o & 7; if (wat === 1) ring = [];
        if (wat === 7) { const r = kaler(ring); if (r.length >= 6) { if (oppervlak(r) > 0) uit.push(pand = { ringen: [r], van, tot }); else pand?.ringen.push(r); } continue; }
        for (let k = o >> 3; k--;) { x += zig(getal(vorm, p)); y += zig(getal(vorm, p)); ring.push(x * f, y * f); }
      }
    }
  });
  return uit;
}
const oppervlak = (r: number[]) => { let a = 0; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) a += r[j] * r[i + 1] - r[i] * r[j + 1]; return a / 2; };
/** Laat punten weg die nauwelijks van de rechte lijn tussen hun buren afwijken. */
function kaler(r: number[]) {
  const uit: number[] = [], n = r.length / 2; for (let i = 0; i < n; i++) {
    const a = uit.length ? uit.at(-2)! : r[2 * n - 2], b = uit.length ? uit.at(-1)! : r[2 * n - 1], c = (i + 1) % n, dx = r[2 * c] - a, dy = r[2 * c + 1] - b, l = Math.hypot(dx, dy) || 1;
    if (Math.abs((r[2 * i] - a) * dy - (r[2 * i + 1] - b) * dx) / l > 1.1 || (r[2 * i] - a) * dx + (r[2 * i + 1] - b) * dy > l * l) uit.push(r[2 * i], r[2 * i + 1]);
  } return uit;
}

function bouw(sleutel: string, b: Uint8Array, meter: number): Blok {
  const vakken: { p: Pand; x: number; y: number }[][] = Array.from({ length: 16 }, () => []), raster = new Uint16Array(CEL * CEL); let hoek = 0, ix = 0, aantal = 0;
  for (const p of lees(b)) {
    const r = p.ringen[0]; let a = 1e9, c = 1e9, d = -1e9, e = -1e9; for (let i = 0; i < r.length; i += 2) { a = Math.min(a, r[i]); d = Math.max(d, r[i]); c = Math.min(c, r[i + 1]); e = Math.max(e, r[i + 1]); }
    // rond de rand staan gebouwen dubbel; elk hoort bij de tegel met zijn midden
    const x = (a + d) / 2, y = (c + e) / 2; if (x < 0 || y < 0 || x >= 4096 || y >= 4096) { if (d < 0 || e < 0 || a > 4096 || c > 4096) continue; }
    const kx = Math.max(0, Math.min(4095, x)), ky = Math.max(0, Math.min(4095, y)); vakken[(ky >> 10) * 4 + (kx >> 10)].push({ p, x: kx, y: ky }); aantal++;
    let n = 0; for (const q of p.ringen) n += q.length / 2; hoek += n * 5; ix += n * 6 + (n + 2 * p.ringen.length) * 3; vul(raster, p);
  }
  const hoeken = new ArrayBuffer(hoek * 16), I = new Int16Array(hoeken), B = new Int8Array(hoeken), index = new Uint32Array(ix), grens = new Uint32Array(32), begin = new Uint32Array(aantal + 1), ankers = new Float32Array(2 * aantal); let v = 0, n = 0, g = 0;
  const punt = (x: number, y: number, h: number, l: number, u: number, w: number, nx: number, ny: number, s: number) => { const o = v * 8; I[o] = x; I[o + 1] = y; I[o + 2] = h; I[o + 3] = l; I[o + 4] = u; I[o + 5] = w; const q = v * 16; B[q + 12] = nx * 127; B[q + 13] = ny * 127; B[q + 14] = s; return v++; };
  vakken.forEach((vak, k) => {
    grens[2 * k] = n;
    for (const { p, x, y } of vak) {
      begin[g] = v; ankers[2 * g] = x / 4096; ankers[2 * g + 1] = y / 4096; g++; const top = Math.round(p.tot * 10), voet = p.van > 0 ? Math.round(p.van * 10) : VOET;
      for (const r of p.ringen) { let langs = 0; for (let i = 0; i < r.length; i += 2) {
        const j = (i + 2) % r.length, dx = r[j] - r[i], dy = r[j + 1] - r[i + 1], l = Math.hypot(dx, dy); if (!l) continue; const nx = dy / l, ny = -dx / l, e = langs + l * meter * 10;
        const a = punt(r[i], r[i + 1], voet, langs, x, y, nx, ny, 0); punt(r[j], r[j + 1], voet, e, x, y, nx, ny, 0); punt(r[i], r[i + 1], top, langs, x, y, nx, ny, 0); punt(r[j], r[j + 1], top, e, x, y, nx, ny, 0); index.set([a, a + 1, a + 2, a + 2, a + 1, a + 3], n); n += 6; langs = e % 30000;
      } }
      const plat = p.ringen.flat(), gaten: number[] = []; let t = 0; for (const r of p.ringen) { if (t) gaten.push(t); t += r.length / 2; } const eerste = v;
      for (let i = 0; i < plat.length; i += 2) punt(plat[i], plat[i + 1], top, 0, plat[i], plat[i + 1], 0, 0, 127); for (const q of earcut(plat, gaten)) index[n++] = eerste + q;
    }
    grens[2 * k + 1] = n - grens[2 * k];
  });
  begin[g] = v; return { sleutel, hoeken: hoeken.slice(0, v * 16), index: index.slice(0, n), vakken: grens, begin, ankers, raster };
}
/** Tekent een gebouw in het hoogteraster, waarmee het vliegtuigje eroverheen wipt. */
function vul(raster: Uint16Array, p: Pand) {
  const s = CEL / 4096, h = Math.ceil(p.tot), zet = (x: number, y: number) => { if (x >= 0 && y >= 0 && x < CEL && y < CEL) raster[y * CEL + x] = Math.max(raster[y * CEL + x], h); }; let a = 1e9, b = -1e9;
  for (const r of p.ringen) for (let i = 1; i < r.length; i += 2) { a = Math.min(a, r[i]); b = Math.max(b, r[i]); zet(Math.floor(r[i - 1] * s), Math.floor(r[i] * s)); }
  for (let j = Math.max(0, Math.floor(a * s)); j <= Math.min(CEL - 1, b * s); j++) {
    const y = (j + 0.5) / s, xs: number[] = []; for (const r of p.ringen) for (let i = 0, k = r.length - 2; i < r.length; k = i, i += 2) if (r[i + 1] > y !== r[k + 1] > y) xs.push(r[i] + (y - r[i + 1]) * (r[k] - r[i]) / (r[k + 1] - r[i + 1]));
    xs.sort((c, d) => c - d); for (let i = 0; i + 1 < xs.length; i += 2) for (let x = Math.max(0, Math.round(xs[i] * s)); x < Math.min(CEL, xs[i + 1] * s); x++) zet(x, j);
  }
}
