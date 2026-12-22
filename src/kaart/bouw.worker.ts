// Leest het compacte kaartbestand en bouwt er de driehoeken van, buiten de hoofdthread.
import earcut from 'earcut';

/** Soorten hoekpunten: bovenvlak, rand buiten, rand binnen, zijkant boven, zijkant onder, meer. */
const VLAK = 0, RAND_BUITEN = 1, RAND_BINNEN = 2, ZIJ_BOVEN = 3, ZIJ_ONDER = 4, MEER = 5;
const STAP = 0.0005, MAAT = 12;

export interface Bouwsel {
  hoeken: ArrayBuffer; index: Uint32Array;
  /** per land: start en aantal in de index */ stukken: Uint32Array;
  /** ringen voor het aanwijzen: punten, begin per ring, en per land [eerste vlak, aantal]; vlakken: [eerste ring, aantal, doos] */
  punten: Float32Array; ringen: Uint32Array; vlakken: Uint32Array; dozen: Float32Array; landVlak: Uint32Array;
}

self.onmessage = async (e: MessageEvent<string>) => {
  try {
    const r = await fetch(e.data);
    if (!r.ok) throw new Error(e.data + ' ' + r.status);
    const uit = bouw(new Uint8Array(await r.arrayBuffer()));
    (self as unknown as Worker).postMessage(uit, [uit.hoeken, uit.index.buffer, uit.stukken.buffer, uit.punten.buffer, uit.ringen.buffer, uit.vlakken.buffer, uit.dozen.buffer, uit.landVlak.buffer] as Transferable[]);
  } catch (f) { (self as unknown as Worker).postMessage({ fout: String(f) }); }
};

function bouw(b: Uint8Array): Bouwsel {
  let o = 0;
  const u = () => { let n = 0, f = 1, c: number; do { c = b[o++]; n += (c & 127) * f; f *= 128; } while (c > 127); return n; };
  const s = () => { const n = u(); return n % 2 ? -(n + 1) / 2 : n / 2; };
  const lijn = () => { const n = u(), a = new Float64Array(n * 2); let x = 0, y = 0; for (let i = 0; i < n; i++) { a[2 * i] = (x += s()) * STAP; a[2 * i + 1] = (y += s()) * STAP; } return a; };
  const bogen = Array.from({ length: u() }, lijn);
  const nLand = u(), landen: Float64Array[][][] = [];
  let tot = 0;
  for (let l = 0; l < nLand; l++) landen.push(Array.from({ length: u() }, () => Array.from({ length: u() }, () => {
    const p: number[] = [];
    for (let k = u(); k--;) { const i = s(), a = bogen[i < 0 ? ~i : i], n = a.length / 2; for (let j = 0; j < n - 1; j++) { const q = i < 0 ? n - 1 - j : j; p.push(a[2 * q], a[2 * q + 1]); } }
    tot += p.length / 2; return Float64Array.from(p);
  })));
  const meren: [number, Float64Array[]][] = Array.from({ length: u() }, () => [u(), Array.from({ length: u() }, () => lijn().slice(0, -2))]);
  const perLand = new Map<number, Float64Array[][]>();
  let mTot = 0;
  for (const [l, r] of meren) { (perLand.get(l) ?? perLand.set(l, []).get(l)!).push(r); r.forEach((q) => { mTot += q.length / 2; }); }

  const hoeken = new ArrayBuffer((tot * 5 + mTot) * MAAT), f = new Float32Array(hoeken), i8 = new Int8Array(hoeken), u8 = new Uint8Array(hoeken);
  const index: number[] = [], stukken = new Uint32Array(nLand * 2);
  const punten = new Float32Array(tot * 2), ringen: number[] = [], vlakken: number[] = [], dozen: number[] = [], landVlak = new Uint32Array(nLand * 2);
  let h = 0, pp = 0;
  const hoek = (x: number, y: number, nx: number, ny: number, soort: number, land: number) => {
    f[h * 3] = x; f[h * 3 + 1] = y; const k = h * MAAT + 8;
    i8[k] = Math.round(nx * 63); i8[k + 1] = Math.round(ny * 63); u8[k + 2] = soort | (land >> 8) << 3; u8[k + 3] = land & 255; // drie bits soort, dertien bits land
    return h++;
  };
  landen.forEach((ps, l) => {
    const begin = index.length; landVlak[2 * l] = vlakken.length / 2; landVlak[2 * l + 1] = ps.length;
    for (const p of ps) {
      const plat: number[] = [], gaten: number[] = [], eerste = h; let n = 0, a = 1e9, c = 1e9, d = -1e9, e = -1e9;
      vlakken.push(ringen.length, p.length);
      p.forEach((r, k) => {
        if (k) gaten.push(n);
        ringen.push(pp / 2);
        for (let i = 0; i < r.length; i += 2) { const x = r[i], y = r[i + 1]; plat.push(x, y); punten[pp++] = x; punten[pp++] = y; hoek(x, y, 0, 0, VLAK, l); if (!k) { a = Math.min(a, x); c = Math.min(c, y); d = Math.max(d, x); e = Math.max(e, y); } }
        n += r.length / 2;
      });
      dozen.push(a, c, d, e);
      for (const t of earcut(plat, gaten)) index.push(eerste + t);
      p.forEach((r, k) => {
        const m = r.length / 2; let opp = 0;
        for (let i = 0, j = m - 1; i < m; j = i++) opp += r[2 * j] * r[2 * i + 1] - r[2 * i] * r[2 * j + 1];
        const zin = (opp > 0) === (k === 0) ? 1 : -1; // normaal wijst altijd van het land af
        const start = h;
        for (let i = 0; i < m; i++) {
          const q = (i + m - 1) % m, w = (i + 1) % m, x = r[2 * i], y = r[2 * i + 1];
          let ax = y - r[2 * q + 1], ay = r[2 * q] - x, bx = r[2 * w + 1] - y, by = x - r[2 * w];
          const la = Math.hypot(ax, ay) || 1, lb = Math.hypot(bx, by) || 1; ax /= la; ay /= la; bx /= lb; by /= lb;
          let nx = ax + bx, ny = ay + by; const len = Math.hypot(nx, ny) || 1; nx /= len; ny /= len;
          const verstek = Math.min(1.9, 1 / Math.max(0.3, nx * ax + ny * ay)) * zin;
          nx *= verstek; ny *= verstek;
          for (const t of [RAND_BUITEN, RAND_BINNEN, ZIJ_BOVEN, ZIJ_ONDER]) hoek(x, y, nx, ny, t, l);
        }
        for (let i = 0; i < m; i++) {
          const v = start + 4 * i, w = start + 4 * ((i + 1) % m);
          if (zin > 0) index.push(v, w, v + 1, w, w + 1, v + 1, v + 2, v + 3, w + 2, w + 2, v + 3, w + 3);
          else index.push(v, v + 1, w, w, v + 1, w + 1, v + 2, w + 2, v + 3, w + 2, w + 3, v + 3);
        }
      });
    }
    for (const m of perLand.get(l) ?? []) {
      const eerste = h, plat: number[] = [], gaten: number[] = [];
      m.forEach((r, k) => { if (k) gaten.push(plat.length / 2); for (let i = 0; i < r.length; i += 2) { plat.push(r[i], r[i + 1]); hoek(r[i], r[i + 1], 0, 0, MEER, l); } });
      for (const t of earcut(plat, gaten)) index.push(eerste + t);
    }
    stukken[2 * l] = begin; stukken[2 * l + 1] = index.length - begin;
  });
  ringen.push(pp / 2);
  return { hoeken, index: Uint32Array.from(index), stukken, punten, ringen: Uint32Array.from(ringen), vlakken: Uint32Array.from(vlakken), dozen: Float32Array.from(dozen), landVlak };
}
