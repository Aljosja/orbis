// De gebouwen dicht bij het vliegtuigje. Ze groeien uit de grond als je dichterbij komt en hun daken nemen de kleur van de foto eronder over.
import { R, REK, graden, richting, som, eenheid, type Aarde, type Blik, type Prog, type V3 } from './aarde';
import { CEL, type Blok } from './gebouwen.worker';

const Z = 14, N = 2 ** Z, TEGELIJK = 3, MAX = 26;
interface Wijk { x: number; y: number; stand: 'bezig' | 'klaar' | 'mis'; weer: number; poging: number; gebruikt: number; t: number; n: number; blok?: Blok; vao?: WebGLVertexArrayObject; buffers: WebGLBuffer[]; basis?: WebGLBuffer; hz: number; o: V3; e: V3; s: V3; m: V3; maat: number }

export class Gebouwen {
  private wijken = new Map<string, Wijk>(); private worker: Worker; private lopend = 0; private frame = 0; private klaar: Blok[] = []; private nu: Wijk[] = []; private fotos: [number, number, number][] = [];
  /** Zo ver weg, in km, staan nog gebouwen; zakt op een traag toestel. */ bereik = 4;
  meting = { wijken: 0, driehoeken: 0 };
  constructor(private gl: WebGL2RenderingContext, private aarde: Aarde) {
    this.worker = new Worker(new URL('./gebouwen.worker.ts', import.meta.url), { type: 'module' });
    this.worker.onmessage = (e: MessageEvent<Blok & { fout?: string }>) => {
      this.lopend--; const w = this.wijken.get(e.data.sleutel); if (!w) return;
      if (e.data.fout) { w.stand = 'mis'; w.weer = performance.now() + 5000 * 2 ** Math.min(4, w.poging++); return; } this.klaar.push(e.data);
    };
  }
  /** Welke wijken er nu nodig zijn. Eén nieuwe per frame naar de grafische kaart, zodat het beeld niet hapert. */
  kies(c: Blik, inBeeld: (d: V3, r: number) => boolean) {
    const gl = this.gl; this.frame++; this.nu = [];
    const b = this.klaar.shift(), nieuw = b && this.wijken.get(b.sleutel);
    if (b && nieuw) {
      const w = nieuw, vast = gl.createBuffer()!, ix = gl.createBuffer()!, basis = w.basis = gl.createBuffer()!; w.vao = gl.createVertexArray()!; w.buffers = [vast, ix, basis]; gl.bindVertexArray(w.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, vast); gl.bufferData(gl.ARRAY_BUFFER, b.hoeken, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.SHORT, false, 16, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.SHORT, false, 16, 8); gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 3, gl.BYTE, true, 16, 12);
      gl.bindBuffer(gl.ARRAY_BUFFER, basis); gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 1, gl.FLOAT, false, 0, 0); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ix); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, b.index, gl.STATIC_DRAW); gl.bindVertexArray(null);
      w.blok = b; w.n = b.index.length; b.hoeken = new ArrayBuffer(0); b.index = new Uint32Array(); w.stand = 'klaar'; w.t = performance.now(); w.hz = -2;
    }
    if (c.vrij > this.bereik) { if (this.frame % 60 === 0) this.ruimOp(); return; }
    const [lon, lat] = graden(eenheid(c.oog)); if (Math.abs(lat) > 84) return; const maat = 2 * Math.PI * R * Math.cos(lat * Math.PI / 180) / N, u = (lon + 180) / 360 * N, v = (1 - Math.asinh(Math.tan(lat * Math.PI / 180)) / Math.PI) / 2 * N, r = this.bereik / maat, lijst: { w: Wijk; af: number; k: string }[] = [];
    for (let y = Math.max(0, Math.floor(v - r)); y <= Math.min(N - 1, v + r); y++) for (let x0 = Math.floor(u - r); x0 <= u + r; x0++) {
      const af = Math.hypot(Math.max(0, x0 - u, u - x0 - 1), Math.max(0, y - v, v - y - 1)) * maat; if (af > this.bereik) continue; const x = (x0 + N) % N, k = `${x}/${y}`; let w = this.wijken.get(k);
      if (!w) {
        const p = (i: number, j: number) => { const q = richting((x + i) / N * 360 - 180, Math.atan(Math.sinh(Math.PI * (1 - 2 * (y + j) / N))) * 180 / Math.PI); return som(q, R, q, 0); }, o = p(0, 0), a = p(1, 0), z = p(0, 1);
        w = { x, y, stand: 'mis', weer: 0, poging: 0, gebruikt: 0, t: 0, n: 0, buffers: [], hz: -2, o, e: som(a, 1, o, -1), s: som(z, 1, o, -1), m: p(0.5, 0.5), maat }; this.wijken.set(k, w);
      }
      // achter je hoeft niets geladen te worden, vlak om je heen wel
      if (af > 0.7 && !inBeeld(som(w.m, 1, c.oog, -1), maat * 0.75 + 0.3)) continue; w.gebruikt = this.frame; lijst.push({ w, af, k });
    }
    lijst.sort((a, q) => a.af - q.af); const nu = performance.now();
    for (const { w, k } of lijst) { if (w.stand === 'klaar') this.nu.push(w); else if (w.stand === 'mis' && w.weer < nu && this.lopend < TEGELIJK) { w.stand = 'bezig'; this.lopend++; this.worker.postMessage({ sleutel: k, x: w.x, y: w.y }); } }
    if (this.frame % 60 === 0) this.ruimOp();
  }
  private ruimOp() {
    let te = this.wijken.size - MAX; if (te <= 0) return;
    for (const [k, w] of [...this.wijken].sort((a, b) => a[1].gebruikt - b[1].gebruikt)) { if (te-- <= 0 || w.gebruikt === this.frame) break; if (w.stand === 'bezig') continue; for (const b of w.buffers) this.gl.deleteBuffer(b); if (w.vao) this.gl.deleteVertexArray(w.vao); this.wijken.delete(k); }
  }
  /** Zet elk gebouw op de grond, opnieuw als er een fijnere hoogtetegel binnenkomt. */
  private grond(w: Wijk) {
    const h = this.aarde.hoogteBron(11, (w.x + 0.5) / N, (w.y + 0.5) / N), z = h ? h.z : -1, gl = this.gl; if (z <= w.hz) return; const { begin, ankers } = w.blok!, n = begin.length - 1, v = new Float32Array(begin[n]);
    if (h) for (let i = 0; i < n; i++) v.fill(this.aarde.lees(h, (w.x + ankers[2 * i]) / N, (w.y + ankers[2 * i + 1]) / N), begin[i], begin[i + 1]);
    gl.bindBuffer(gl.ARRAY_BUFFER, w.basis!); gl.bufferData(gl.ARRAY_BUFFER, v, gl.DYNAMIC_DRAW); w.hz = z;
  }
  /** Hoogte van het hoogste dak op een plek, in km zoals getekend. */
  dak(lon: number, lat: number) {
    const u = (lon + 180) / 360 * N, v = (1 - Math.asinh(Math.tan(lat * Math.PI / 180)) / Math.PI) / 2 * N, x = Math.floor(u), y = Math.floor(v), b = this.wijken.get(`${x}/${y}`)?.blok; return b ? b.raster[Math.floor((v - y) * CEL) * CEL + Math.floor((u - x) * CEL)] / 1000 * REK : 0;
  }
  /** Tekent wat in beeld is, per vak van 4 bij 4 binnen een wijk. */
  teken(c: Blik, { u }: Prog, inBeeld: (d: V3, r: number) => boolean, foto: (z: number, x: number, y: number) => void) {
    const gl = this.gl, nu = performance.now(); let tot = 0; this.fotos = []; gl.uniform1f(u.uBereik, this.bereik);
    for (const w of this.nu) {
      if (!w.n) continue; this.grond(w); const d = som(w.o, 1, c.oog, -1), boven = eenheid(w.m); let gezet = false;
      const hoogte = this.aarde.lees2(w.x, w.y); let van = -1, na = 0; const teken = () => { if (na) { gl.drawElements(gl.TRIANGLES, na, gl.UNSIGNED_INT, van * 4); tot += na / 3; } na = 0; };
      const nl = this.aarde.scherpeFoto(Z, w.x, w.y);
      for (let k = 0; k < 16; k++) {
        const n = w.blok!.vakken[2 * k + 1]; if (!n) continue; const i = k % 4, j = k >> 2, m = som(som(som(d, 1, w.e, (i + 0.5) / 4), 1, w.s, (j + 0.5) / 4), 1, boven, hoogte + 0.1); if (Math.hypot(...m) - w.maat * 0.25 > this.bereik || !inBeeld(m, w.maat * 0.25 + 0.35)) continue;
        if (!gezet) { gezet = true; gl.bindVertexArray(w.vao!); gl.uniform3fv(u.uO, d); gl.uniform3fv(u.uE, w.e); gl.uniform3fv(u.uS, w.s); gl.uniform3fv(u.uOp, boven); gl.uniform1f(u.uGroei, Math.min(1, (nu - w.t) / 900)); if (!nl) { this.fotos.push([Z, w.x, w.y]); foto(Z, w.x, w.y); } }
        const s = w.blok!.vakken[2 * k]; if (nl) { const ver = Math.hypot(...m) > 1.8 ? 0 : 2, q: [number, number, number] = [Z + ver, ver ? w.x * 4 + i : w.x, ver ? w.y * 4 + j : w.y]; this.fotos.push(q); teken(); foto(...q); van = s; na = n; } else if (na && van + na === s) na += n; else { teken(); van = s; na = n; }
      }
      teken();
    }
    gl.bindVertexArray(null); this.meting = { wijken: this.nu.length, driehoeken: tot };
  }
  /** Vraagt de foto's voor de daken aan. */
  wensen() { return this.fotos; }
  sluit() { this.worker.terminate(); }
}
