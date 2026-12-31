// De echte aarde voor de vliegmodus: een bol van satelliettegels met bergen. Rekent in km vanaf het middelpunt van de aarde, in dubbele
// precisie; de grafische kaart krijgt alleen afstanden tot de camera. Een tegel die nog laadt, toont een stuk van een grovere tegel.
import * as S from './shaders';
import { Gebouwen } from './gebouwen';

export type V3 = [number, number, number];
export const R = 6371; /** Bergen zijn zoveel keer zo hoog als in het echt. */ export const REK = 1.5;
const G = Math.PI / 180, N = 32, BEELD_MAX = 14, FOTO_MAX = 19, LEEG = 1800, HOOGTE_MAX = 11, DIEP = 3, FIJN = 0.5, TEGELIJK = 20, MAX_BEELD = 310, MAX_MAAS = 300, RAND = 85.0511;
// De laag zonder jaartal is die van 2016: de enige die de hele wereld dekt en onder CC BY valt.
const BEELD = (z: number, x: number, y: number) => `https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/${z}/${y}/${x}.jpg`;
/** Luchtfoto's van Nederland, 25 cm per pixel. */ const FOTO = (z: number, x: number, y: number) => `https://service.pdok.nl/hwh/luchtfotorgb/wmts/v1_0/Actueel_ortho25/EPSG:3857/${z}/${x}/${y}.jpeg`;
const HOOGTE = (z: number, x: number, y: number) => `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${z}/${x}/${y}.png`;

export const richting = (lon: number, lat: number): V3 => { const c = Math.cos(lat * G); return [c * Math.cos(lon * G), c * Math.sin(lon * G), Math.sin(lat * G)]; };
export const graden = (p: V3): [number, number] => [Math.atan2(p[1], p[0]) / G, Math.asin(Math.max(-1, Math.min(1, p[2]))) / G];
export const punt = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const kruis = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const som = (a: V3, s: number, b: V3, t: number): V3 => [a[0] * s + b[0] * t, a[1] * s + b[1] * t, a[2] * s + b[2] * t];
export const eenheid = (a: V3): V3 => { const l = Math.hypot(...a); return [a[0] / l, a[1] / l, a[2] / l]; };
const breedte = (v: number) => Math.atan(Math.sinh(Math.PI * (1 - 2 * v))) / G;
const mercator = (lat: number) => (1 - Math.asinh(Math.tan(Math.max(-RAND, Math.min(RAND, lat)) * G)) / Math.PI) / 2;

interface Bron { soort: 'beeld' | 'hoogte'; z: number; x: number; y: number; stand: 'nieuw' | 'bezig' | 'klaar' | 'mis'; tex?: WebGLTexture; h?: Int16Array; /** luchtfoto in plaats van satelliet */ foto?: boolean; t: number; gebruikt: number; poging: number; weer: number; stop?: AbortController }
interface Knoop { z: number; x: number; y: number; m: V3; r: number; s: number; /** Nederland: 0 niet, 1 deels, 2 helemaal */ nl: number }
interface Maas { vao: WebGLVertexArrayObject; vbo: WebGLBuffer; m: V3; hz: number; gebruikt: number }
export type Prog = { p: WebGLProgram; u: Record<string, WebGLUniformLocation> };
export interface Blik { /** plek, km */ oog: V3; r: V3; op: V3; kijk: V3; /** brandpunt in pixels */ F: number; /** km boven de grond */ vrij: number; zon: V3 }

export class Aarde {
  private gl: WebGL2RenderingContext; private P: Record<'tegel' | 'lucht' | 'papier' | 'gebouw', Prog>;
  private bronnen = new Map<string, Bron>(); private mazen = new Map<string, Maas>(); private knopen = new Map<string, Knoop>();
  private uv: WebGLBuffer; private index: WebGLBuffer; private aantal = 0; private zee: WebGLTexture; private ijs: WebGLTexture; private polen: { vao: WebGLVertexArrayObject; n: number; m: V3 }[] = [];
  private papier: { vao: WebGLVertexArrayObject; n: number };
  gebouwen: Gebouwen; /** er is een luchtfoto in beeld */ fotoInBeeld = false;
  private frame = 0; private lopend = 0; private binnen: { b: Bron; beeld: ImageBitmap }[] = []; private weg = false; private aniso: EXT_texture_filter_anisotropic | null;
  private doek = Object.assign(document.createElement('canvas'), { width: 256, height: 256 }).getContext('2d', { willReadFrequently: true })!;
  W = 1; H = 1; /** Laatste keer dat er iets binnenkwam en het aantal missers sindsdien. */ missers = 0;
  meting = { bladen: 0, scherp: 0, driehoeken: 0, opgehaald: 0 };

  constructor(private el: HTMLCanvasElement, private inNederland: (lon: number, lat: number) => boolean) {
    const gl = el.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' }); if (!gl) throw new Error('webgl2'); this.gl = gl;
    this.aniso = gl.getExtension('EXT_texture_filter_anisotropic');
    const prog = (v: string, f: string): Prog => {
      const p = gl.createProgram()!; for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]] as const) { const h = gl.createShader(t)!; gl.shaderSource(h, s); gl.compileShader(h); gl.attachShader(p, h); }
      gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('shader: ' + gl.getAttachedShaders(p)!.map((h) => gl.getShaderInfoLog(h)).join('\n'));
      const u: Prog['u'] = {}; for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i--;) { const n = gl.getActiveUniform(p, i)!.name; u[n] = gl.getUniformLocation(p, n)!; } return { p, u };
    };
    this.P = { tegel: prog(S.tegelV, S.tegelF), lucht: prog(S.luchtV, S.luchtF), papier: prog(S.papierV, S.papierF), gebouw: prog(S.gebouwV, S.gebouwF) }; this.gebouwen = new Gebouwen(gl, this);
    const effen = (k: number[]) => { const t = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([...k, 255])); return t; };
    this.zee = effen([12, 32, 66]); this.ijs = effen([226, 232, 238]);
    // rooster plus een rok rondom, die kieren tussen buren met een ander detailniveau dichtzet
    const uv: number[] = [], ix: number[] = [], W = N + 1; for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) uv.push(i / N, j / N);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = j * W + i; ix.push(a, a + 1, a + W, a + W, a + 1, a + W + 1); }
    for (let k = 0; k < 4; k++) for (let i = 0; i < W; i++) { const a = this.randpunt(k, i); uv.push(uv[2 * a], uv[2 * a + 1]); if (i < N) { const b = this.randpunt(k, i + 1), c = W * W + k * W + i; ix.push(a, b, c, c, b, c + 1); } }
    this.uv = gl.createBuffer()!; gl.bindBuffer(gl.ARRAY_BUFFER, this.uv); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(uv), gl.STATIC_DRAW);
    this.index = gl.createBuffer()!; gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.index); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(ix), gl.STATIC_DRAW); this.aantal = ix.length;
    this.polen = [1, -1].map((k) => this.maakPool(k)); this.papier = this.maakPapier();
  }
  private randpunt(k: number, i: number) { const W = N + 1; return k === 0 ? i : k === 1 ? N * W + i : k === 2 ? i * W : i * W + N; }
  /** De satelliettegels stoppen bij 85 graden; daarboven ligt een kap van ijs. */
  private maakPool(k: number) {
    const gl = this.gl, m: V3 = [0, 0, k * R], v: number[] = [], h = k < 0 ? 2.7 * REK : 0, p = (l: number, lat: number, z: number) => { const q = richting(l, k * lat), a = R + z; v.push(q[0] * a, q[1] * a, q[2] * a - m[2], 1); };
    for (let l = 0; l < 360; l += 4) for (const [a, b, x, y] of [[84.9, 85.2, -4, h], [85.2, 87, h, h], [87, 90, h, h]]) { p(l, a, x); p(l + 4, a, x); p(l, b, y); p(l, b, y); p(l + 4, a, x); p(l + 4, b, y); }
    const vao = gl.createVertexArray()!; gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0); gl.bindVertexArray(null);
    return { vao, n: v.length / 4, m };
  }
  /** x rechts, y omhoog, z naar achteren: twee vleugels met een omgevouwen laag en de kiel ertussen. */
  private maakPapier() {
    const gl = this.gl, v: number[] = [], vlak = (a: V3, b: V3, c: V3, toon: number) => { const n = eenheid(kruis(som(b, 1, a, -1), som(c, 1, a, -1))); for (const q of [a, b, c]) v.push(...q, ...n, toon); };
    for (const s of [-1, 1]) {
      const neus: V3 = [0, 0, -1.15], vouw: V3 = [s * 0.07, 0.03, 0.85], tip: V3 = [s * 0.78, 0.17, 0.85], kiel: V3 = [0, -0.27, 0.85];
      vlak(neus, vouw, tip, 1); vlak(neus, kiel, vouw, 0.93);
      const op = (q: V3): V3 => [q[0], q[1] + 0.012, q[2]]; vlak(op(neus), op([s * 0.045, 0.02, 0.18]), op([s * 0.36, 0.085, 0.04]), 0.955);
    }
    const vao = gl.createVertexArray()!; gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW);
    [[0, 3, 0], [1, 3, 12], [2, 1, 24]].forEach(([i, n, o]) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 28, o); }); gl.bindVertexArray(null); return { vao, n: v.length / 7 };
  }
  maat(dpr: number) { const w = this.el.clientWidth, h = this.el.clientHeight; if (!w || !h) return; this.W = w; this.H = h; this.el.width = Math.round(w * dpr); this.el.height = Math.round(h * dpr); }

  /* ------------------------------------------------ ophalen */
  private bron(soort: Bron['soort'], z: number, x: number, y: number): Bron {
    const k = `${soort}/${z}/${x}/${y}`; let b = this.bronnen.get(k); if (!b) this.bronnen.set(k, b = { soort, z, x, y, foto: soort === 'beeld' && z >= BEELD_MAX && this.knoop(z, x, y).nl === 2, stand: 'nieuw', t: 0, gebruikt: 0, poging: 0, weer: 0 }); return b;
  }
  private async haal(b: Bron) {
    b.stand = 'bezig'; this.lopend++; const stop = b.stop = new AbortController(), klok = setTimeout(() => stop.abort(new Error('traag')), 15000);
    try {
      let r = await fetch((b.soort === 'hoogte' ? HOOGTE : b.foto ? FOTO : BEELD)(b.z, b.x, b.y), { signal: stop.signal });
      if (!r.ok) { b.stand = 'mis'; b.weer = r.status === 403 || r.status === 404 ? Infinity : performance.now() + 4000 * 2 ** b.poging++; if (b.weer < Infinity) this.missers++; return; }
      let blob = await r.blob();
      // net over de grens is een luchtfoto wit: dan het satellietbeeld, of een stuk van een grovere tegel
      if (b.foto && blob.size < LEEG) { if (b.z > BEELD_MAX) { b.stand = 'mis'; b.weer = Infinity; return; } b.foto = false; r = await fetch(BEELD(b.z, b.x, b.y), { signal: stop.signal }); if (!r.ok) throw new Error('beeld'); blob = await r.blob(); }
      const beeld = await createImageBitmap(blob, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }); if (this.weg) { beeld.close(); return; }
      this.missers = 0; this.meting.opgehaald++; this.binnen.push({ b, beeld });
    } catch {
      // niet meer nodig: later gewoon opnieuw; anders steeds langer wachten
      if (stop.signal.aborted && (stop.signal.reason as Error)?.message !== 'traag') b.stand = 'nieuw'; else { b.stand = 'mis'; b.weer = performance.now() + Math.min(20000, 1000 * 2 ** b.poging++); this.missers++; }
    } finally { clearTimeout(klok); b.stop = undefined; this.lopend--; }
  }
  private verwerk() {
    const gl = this.gl;
    for (const { b, beeld } of this.binnen.splice(0, 5)) {
      if (b.soort === 'beeld') {
        b.tex = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, b.tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, beeld); gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        if (this.aniso) gl.texParameterf(gl.TEXTURE_2D, this.aniso.TEXTURE_MAX_ANISOTROPY_EXT, 4);
      } else {
        // terrarium: meters = rood * 256 + groen + blauw / 256 - 32768; de zeebodem telt als zeespiegel
        this.doek.drawImage(beeld, 0, 0); const d = this.doek.getImageData(0, 0, 256, 256).data, h = b.h = new Int16Array(65536);
        for (let i = 0; i < 65536; i++) h[i] = Math.max(0, Math.min(8900, d[4 * i] * 256 + d[4 * i + 1] - 32768));
      }
      beeld.close(); b.stand = 'klaar'; b.t = performance.now();
    }
  }
  private ruimOp() {
    const gl = this.gl, oud = [...this.bronnen].filter(([, b]) => b.stand !== 'bezig' && b.gebruikt < this.frame - 30).sort((a, b) => a[1].gebruikt - b[1].gebruikt);
    let n = this.bronnen.size - MAX_BEELD; for (const [k, b] of oud) { if (n-- <= 0) break; if (this.binnen.some((q) => q.b === b)) continue; if (b.tex) gl.deleteTexture(b.tex); this.bronnen.delete(k); }
    let m = this.mazen.size - MAX_MAAS; if (m > 0) for (const [k, q] of [...this.mazen].sort((a, b) => a[1].gebruikt - b[1].gebruikt)) { if (m-- <= 0 || q.gebruikt === this.frame) break; gl.deleteVertexArray(q.vao); gl.deleteBuffer(q.vbo); this.mazen.delete(k); }
    if (this.knopen.size > 6000) this.knopen.clear();
  }

  /* ------------------------------------------------ hoogte */
  /** Beste hoogtetegel die er al is voor een plek (u, v tussen 0 en 1), tot en met niveau z. */
  hoogteBron(z: number, u: number, v: number): Bron | null {
    for (; z >= 0; z--) { const n = 2 ** z, b = this.bronnen.get(`hoogte/${z}/${Math.min(n - 1, Math.floor(u * n))}/${Math.min(n - 1, Math.floor(v * n))}`); if (b?.h) return b; } return null;
  }
  lees(b: Bron, u: number, v: number) {
    const n = 2 ** b.z, x = Math.max(0, Math.min(255, (u * n - b.x) * 256 - 0.5)), y = Math.max(0, Math.min(255, (v * n - b.y) * 256 - 0.5)), i = Math.min(254, Math.floor(x)), j = Math.min(254, Math.floor(y)), a = x - i, c = y - j, h = b.h!, k = j * 256 + i;
    return ((h[k] * (1 - a) + h[k + 1] * a) * (1 - c) + (h[k + 256] * (1 - a) + h[k + 257] * a) * c) / 1000 * REK;
  }
  /** Hoogte van de grond in km zoals getekend. */
  grond(lon: number, lat: number) { const u = (lon + 180) / 360, v = mercator(lat), b = this.hoogteBron(HOOGTE_MAX, u, v); return b ? this.lees(b, u, v) : 0; }

  /** Is de hoogte hier al bekend, minstens grof? */
  kentGrond(lon: number, lat: number) { const b = this.hoogteBron(HOOGTE_MAX, (lon + 180) / 360, mercator(lat)); return !!b && b.z >= 6; }
  /** Hoogte van de grond midden in een tegel op niveau 14. */
  lees2(x: number, y: number) { const u = (x + 0.5) / 16384, v = (y + 0.5) / 16384, b = this.hoogteBron(HOOGTE_MAX, u, v); return b ? this.lees(b, u, v) : 0; }
  scherpeFoto(z: number, x: number, y: number) { return this.knoop(z, x, y).nl === 2; }
  /** De landgrenzen zijn preciezer geworden: bepaal opnieuw wat in Nederland ligt. */
  vergeet() { this.knopen.clear(); }

  /* ------------------------------------------------ tegels */
  private knoop(z: number, x: number, y: number): Knoop {
    const k = `${z}/${x}/${y}`; let q = this.knopen.get(k); if (q) return q;
    const n = 2 ** z, l0 = x / n * 360 - 180, l1 = (x + 1) / n * 360 - 180, b0 = breedte(y / n), b1 = breedte((y + 1) / n), lm = (l0 + l1) / 2, bm = (b0 + b1) / 2, c = richting(lm, bm), m = som(c, R, c, 0); let r = 0;
    for (const l of [l0, lm, l1]) for (const b of [b0, bm, b1]) { const p = richting(l, b); r = Math.max(r, R * Math.hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2])); }
    let nl = 0; if (z >= BEELD_MAX && l0 > 3.2 && l1 < 7.4 && b0 < 53.7 && b1 > 50.7) { let t = 0; for (const l of [l0, lm, l1]) for (const b of [b0, bm, b1]) if (this.inNederland(l, b)) t++; nl = t === 9 ? 2 : t ? 1 : 0; }
    this.knopen.set(k, q = { z, x, y, nl, m, r, s: 2 * Math.PI * R * Math.cos(bm * G) / n }); return q;
  }
  private maas(q: Knoop, mag: boolean): Maas {
    const gl = this.gl, k = `${q.z}/${q.x}/${q.y}`, n = 2 ** q.z, b = this.hoogteBron(Math.max(0, Math.min(HOOGTE_MAX, q.z - DIEP)), (q.x + 0.5) / n, (q.y + 0.5) / n), hz = b ? b.z : -1; let m = this.mazen.get(k);
    if (m && (m.hz >= hz || !mag)) return m;
    const W = N + 1, v = new Float32Array(4 * (W * W + 4 * W)), h = new Float64Array(W * W), stap = q.s / N;
    if (b) for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) h[j * W + i] = this.lees(b, (q.x + i / N) / n, (q.y + j / N) / n);
    const zet = (o: number, i: number, j: number, z: number, licht: number) => { const p = richting((q.x + i / N) / n * 360 - 180, breedte((q.y + j / N) / n)), a = R + z; v[o] = p[0] * a - q.m[0]; v[o + 1] = p[1] * a - q.m[1]; v[o + 2] = p[2] * a - q.m[2]; v[o + 3] = licht; };
    for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) {
      const a = j * W + i, i0 = Math.max(0, i - 1), i1 = Math.min(N, i + 1), j0 = Math.max(0, j - 1), j1 = Math.min(N, j + 1);
      const dx = (h[j * W + i1] - h[j * W + i0]) / ((i1 - i0) * stap), dy = (h[j1 * W + i] - h[j0 * W + i]) / ((j1 - j0) * stap);
      zet(4 * a, i, j, h[a], 1 + Math.max(-0.3, Math.min(0.06, -0.55 * (dx + dy)))); // licht uit het zuidoosten, net als op de opnamen
    }
    const rok = q.s * 0.03 + 0.1; for (let e = 0; e < 4; e++) for (let i = 0; i < W; i++) { const a = this.randpunt(e, i); zet(4 * (W * W + e * W + i), a % W, Math.floor(a / W), h[a] - rok, v[4 * a + 3]); }
    if (!m) {
      const vao = gl.createVertexArray()!, vbo = gl.createBuffer()!; gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.uv); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 0, 0); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.index); gl.bindVertexArray(null);
      this.mazen.set(k, m = { vao, vbo, m: q.m, hz, gebruikt: this.frame });
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, m.vbo); gl.bufferData(gl.ARRAY_BUFFER, v, gl.DYNAMIC_DRAW); m.hz = hz; return m;
  }
  /** De tegels die nu in beeld horen, elk zo fijn als de afstand vraagt; onderweg wordt genoteerd wat er opgehaald moet worden. */
  private kies(c: Blik, horizon: number, inBeeld: (d: V3, r: number) => boolean) {
    const bladen: Knoop[] = [], vraag: { b: Bron; w: number }[] = [], hoogtes = new Map<Bron, number>(), op = eenheid(c.oog), laag: V3 = som(op, R + c.vrij, op, 0);
    const ga = (z: number, x: number, y: number) => {
      const q = this.knoop(z, x, y), d: V3 = som(q.m, 1, c.oog, -1), af = Math.hypot(...d), ruim = q.r + (q.nl ? 0.6 : 9 * REK);
      if (z > 1 && (af - ruim > horizon || !inBeeld(d, ruim))) return;
      // hoe schuiner je op een tegel kijkt, hoe grover hij mag zijn
      const ver = Math.max(c.vrij, Math.hypot(...som(q.m, 1, laag, -1)) - 0.7 * q.r), w = q.s / ver * Math.max(0.42, (c.vrij / ver) ** 0.35), splits = z < 2 || (z < (q.nl ? FOTO_MAX : BEELD_MAX) && w > (z < BEELD_MAX ? FIJN : 0.7));
      // van de tussenniveaus is de helft genoeg als voorlopig beeld
      if (z >= 2 && (!splits || z % 2 === 0) && (z <= BEELD_MAX || q.nl === 2)) { const b = this.bron('beeld', z, x, y); b.gebruikt = this.frame; if (b.stand !== 'klaar') vraag.push({ b, w }); }
      if (splits) { for (let k = 0; k < 4; k++) ga(z + 1, 2 * x + (k & 1), 2 * y + (k >> 1)); return; }
      bladen.push(q); const e = Math.min(DIEP, z), hz = Math.min(HOOGTE_MAX, z - e), f = 2 ** (z - hz), b = this.bron('hoogte', hz, Math.floor(x / f), Math.floor(y / f)); b.gebruikt = this.frame; if (b.stand !== 'klaar') hoogtes.set(b, Math.max(hoogtes.get(b) ?? 0, w * 4));
    };
    ga(0, 0, 0);
    // een grove hoogtetegel eerst, zodat het vliegtuig nooit door een berg vliegt die nog moet laden
    { const [l, a] = graden(op), z = 6, n = 2 ** z, b = this.bron('hoogte', z, Math.min(n - 1, Math.floor((l + 180) / 360 * n)), Math.min(n - 1, Math.floor(mercator(a) * n))); b.gebruikt = this.frame; if (b.stand !== 'klaar') hoogtes.set(b, 1e3); }
    for (const [z, x, y] of this.gebouwen.wensen()) { const b = this.bron('beeld', z, x, y); b.gebruikt = this.frame; if (b.stand !== 'klaar') vraag.push({ b, w: 0.6 }); }
    for (const [b, w] of hoogtes) vraag.push({ b, w });
    const nu = performance.now(); vraag.sort((a, b) => b.w - a.w);
    for (const { b } of vraag) { if (this.lopend >= TEGELIJK) break; if (b.stand === 'nieuw' || (b.stand === 'mis' && b.weer < nu)) this.haal(b); }
    for (const b of this.bronnen.values()) if (b.stand === 'bezig' && b.gebruikt < this.frame - 40) b.stop?.abort();
    return bladen;
  }

  teken(c: Blik, papier: { draai: Float32Array; plek: V3; licht: V3 } | null) {
    const { gl, P } = this, op = eenheid(c.oog), h = Math.max(0.05, Math.hypot(...c.oog) - R); this.frame++; this.verwerk();
    const tx = this.W / 2 / c.F, ty = this.H / 2 / c.F, nx = Math.hypot(1, tx), ny = Math.hypot(1, ty), inBeeld = (d: V3, r: number) => { const z = punt(d, c.kijk); return z > -r && (Math.abs(punt(d, c.r)) - z * tx) / nx < r && (Math.abs(punt(d, c.op)) - z * ty) / ny < r; };
    this.gebouwen.kies(c, inBeeld);
    const kim = Math.sqrt(h * (2 * R + h)), dip = Math.acos(R / (R + h)), ruimte = Math.min(1, Math.max(0, (Math.log(h) - Math.log(18)) / (Math.log(260) - Math.log(18)))), bladen = this.kies(c, kim + 200, inBeeld);
    const n = Math.max(0.008, c.vrij * 0.07), v = kim + 900, sx = 2 * c.F / this.W, sy = 2 * c.F / this.H, A = (v + n) / (v - n), B = -2 * v * n / (v - n), M = new Float32Array(16);
    for (let i = 0; i < 3; i++) { M[4 * i] = sx * c.r[i]; M[4 * i + 1] = sy * c.op[i]; M[4 * i + 2] = A * c.kijk[i]; M[4 * i + 3] = c.kijk[i]; } M[14] = B;
    const hemel = (u: Prog['u']) => { gl.uniform3fv(u.uBoven, op); gl.uniform3fv(u.uZon, c.zon); gl.uniform1f(u.uDip, dip); gl.uniform1f(u.uRuimte, ruimte); };
    gl.viewport(0, 0, this.el.width, this.el.height); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.clear(gl.DEPTH_BUFFER_BIT);
    { const u = P.tegel.u; gl.useProgram(P.tegel.p); hemel(u); gl.uniformMatrix4fv(u.uM, false, M); gl.uniform1i(u.uNieuw, 0); gl.uniform1i(u.uOud, 1); gl.uniform1f(u.uZicht, kim * 0.62 + 12); gl.uniform1f(u.uNevel, 0.97 - 0.42 * ruimte);
      const nu = performance.now(); let bouw = 10, scherp = 0; this.fotoInBeeld = false; const fel = (b?: Bron) => b?.foto ? 0.12 : 0.95; const bind = (e: number, t: WebGLTexture) => { gl.activeTexture(gl.TEXTURE0 + e); gl.bindTexture(gl.TEXTURE_2D, t); };
      for (const q of bladen) {
        const k = this.mazen.get(`${q.z}/${q.x}/${q.y}`), hz = k?.hz, m = this.maas(q, bouw > 0); if (hz !== m.hz) bouw--; m.gebruikt = this.frame;
        const b = this.bron('beeld', q.z, q.x, q.y); let mix = b.tex ? Math.min(1, (nu - b.t) / 350) : 0; if (b.tex) scherp++; let felOud = 0.95;
        let oud: WebGLTexture = this.zee, deel = [0, 0, 1];
        if (mix < 1) for (let z = q.z - 1; z >= 2; z--) { const f = 2 ** (q.z - z), o = this.bronnen.get(`beeld/${z}/${Math.floor(q.x / f)}/${Math.floor(q.y / f)}`); if (o?.tex) { oud = o.tex; felOud = fel(o); deel = [(q.x % f) / f, (q.y % f) / f, 1 / f]; break; } }
        bind(0, b.tex ?? this.zee); bind(1, oud); gl.uniform1f(u.uMix, mix); gl.uniform2f(u.uFel, fel(b), felOud); if (b.foto) this.fotoInBeeld = true; gl.uniform3f(u.uDeel, deel[0], deel[1], deel[2]);
        gl.uniform3f(u.uO, m.m[0] - c.oog[0], m.m[1] - c.oog[1], m.m[2] - c.oog[2]); gl.bindVertexArray(m.vao); gl.drawElements(gl.TRIANGLES, this.aantal, gl.UNSIGNED_SHORT, 0);
      }
      bind(0, this.ijs); bind(1, this.ijs); gl.uniform2f(u.uFel, 0, 0); gl.uniform1f(u.uMix, 1);
      for (const p of this.polen) if (Math.hypot(...som(p.m, 1, c.oog, -1)) < kim + 1000) { gl.uniform3f(u.uO, p.m[0] - c.oog[0], p.m[1] - c.oog[1], p.m[2] - c.oog[2]); gl.bindVertexArray(p.vao); gl.vertexAttrib2f(1, 0.5, 0.5); gl.drawArrays(gl.TRIANGLES, 0, p.n); }
      Object.assign(this.meting, { bladen: bladen.length, scherp, driehoeken: bladen.length * this.aantal / 3 }); }
    { const u = P.gebouw.u; gl.useProgram(P.gebouw.p); hemel(u); gl.uniformMatrix4fv(u.uM, false, M); gl.uniform1i(u.uOud, 1); gl.uniform1f(u.uRek, REK); gl.uniform3fv(u.uLicht, c.zon); gl.uniform1f(u.uZicht, kim * 0.62 + 12); gl.uniform1f(u.uNevel, 0.97 - 0.42 * ruimte); gl.activeTexture(gl.TEXTURE1);
      this.gebouwen.teken(c, P.gebouw, inBeeld, (z, x, y) => {
        // de beste foto die er is; de kleurplek staat in delen van een tegel op niveau 14
        for (let q = z; q >= 2; q--) { const f = 2 ** (q - z), X = Math.floor(x * f), Y = Math.floor(y * f), b = this.bronnen.get(`beeld/${q}/${X}/${Y}`); if (!b?.tex) continue; const s = 2 ** (q - BEELD_MAX), t = 2 ** (BEELD_MAX - z); gl.bindTexture(gl.TEXTURE_2D, b.tex); gl.uniform3f(u.uDeel, Math.floor(x * t) * s - X, Math.floor(y * t) * s - Y, s); gl.uniform2f(u.uFel, 0, b.foto ? 0.12 : 0.95); return; }
        gl.bindTexture(gl.TEXTURE_2D, this.zee); gl.uniform3f(u.uDeel, 0, 0, 1);
      }); gl.activeTexture(gl.TEXTURE0); }
    { const u = P.lucht.u, x = this.W / 2 / c.F, y = this.H / 2 / c.F; gl.useProgram(P.lucht.p); hemel(u); gl.uniform3f(u.uR, c.r[0] * x, c.r[1] * x, c.r[2] * x); gl.uniform3f(u.uOp, c.op[0] * y, c.op[1] * y, c.op[2] * y); gl.uniform3fv(u.uKijk, c.kijk); gl.bindVertexArray(null); gl.drawArrays(gl.TRIANGLES, 0, 3); }
    if (papier) {
      const u = P.papier.u, Q = new Float32Array([sx, 0, 0, 0, 0, sy, 0, 0, 0, 0, -1.02, -1, 0, 0, -0.4, 0]); gl.clear(gl.DEPTH_BUFFER_BIT); gl.useProgram(P.papier.p); gl.uniformMatrix4fv(u.uM, false, Q); gl.uniformMatrix3fv(u.uDraai, false, papier.draai); gl.uniform3fv(u.uPlek, papier.plek); gl.uniform3fv(u.uLicht, papier.licht);
      gl.bindVertexArray(this.papier.vao); gl.drawArrays(gl.TRIANGLES, 0, this.papier.n); gl.bindVertexArray(null);
    }
    if (this.frame % 20 === 0) this.ruimOp();
  }
  sluit() { this.weg = true; this.gebouwen.sluit(); for (const b of this.bronnen.values()) b.stop?.abort(); this.gl.getExtension('WEBGL_lose_context')?.loseContext(); }
}
