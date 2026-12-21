// Camera boven het kaartvlak. Stand: doelpunt (x, y), zoom (log2 van pixels per kaarteenheid), draaiing, kanteling en
// een verschuiving van het midden voor het paneel. Vier manieren van bewegen, die elkaar altijd zonder sprong opvolgen:
//   greep   vingers of muis sturen direct, snelheid wordt gemeten
//   vrij    uitrollen met wrijving, met veren aan de grenzen
//   vlucht  veren naar een doel; ver weg zoomt hij onderweg vanzelf uit
//   anker   zoomen rond een vast punt op het scherm (wiel, dubbeltik)
import { Veer, rustig } from '../veer';

export const RAND_X = 270.7, RAND_Y = 131.8;
const TAN = Math.tan((32 / 2) * Math.PI / 180), GRAAD = Math.PI / 180;
export const KANTEL = 34 * GRAAD, KANTEL_MAX = 62 * GRAAD;
type Punt = [number, number];
type Wijze = 'greep' | 'vrij' | 'vlucht' | 'anker' | 'stil';
const klem = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const rubber = (v: number, a: number, b: number, s: number) => (v < a ? a - s * (1 - 1 / (1 + (a - v) / s)) : v > b ? b + s * (1 - 1 / (1 + (v - b) / s)) : v);

export class Camera {
  x = new Veer(12, 5, 1, 1e-5); y = new Veer(8, 5, 1, 1e-5); z = new Veer(0, 5, 1, 1e-4); b = new Veer(0, 6, 1, 1e-4); p = new Veer(0.1, 6, 1, 1e-4);
  ox = new Veer(0, 9, 1, 0.05); oy = new Veer(0, 9, 1, 0.05);
  W = 1; H = 1; F = 1; zMin = 0; zMax = 9;
  wijze: Wijze = 'stil';
  private anker: { s: Punt; w: Punt } | null = null;
  private spoor: { t: number; s: number[] }[] = []; // recente standen, voor de snelheid bij het loslaten

  // afgeleiden, bijgewerkt door reken()
  d = 1; r: number[] = []; op: number[] = []; kijk: number[] = []; m = new Float32Array(16);

  maat(W: number, H: number) {
    const eerste = this.W === 1, hier = eerste ? null : this.grond(W / 2, H / 2);
    this.W = W; this.H = H; this.F = H / 2 / TAN;
    this.zMin = Math.log2(Math.min(W / (2 * RAND_X * 1.16), H / (2 * RAND_Y * 1.3)));
    this.zMax = Math.log2(Math.min(W, H) / 1.6);
    if (!eerste && hier && this.wijze === 'stil') this.z.zet(klem(this.z.x, this.zMin, this.zMax));
    this.reken();
  }
  /** Pixels per kaarteenheid in het midden. */
  get schaal() { return 2 ** this.z.x; }

  reken() {
    const { F, W, H } = this, b = this.b.x, p = this.p.x, cb = Math.cos(b), sb = Math.sin(b), cp = Math.cos(p), sp = Math.sin(p), d = this.d = F / this.schaal;
    const r = this.r = [cb, sb, 0], op = this.op = [-sb * cp, cb * cp, sp], k = this.kijk = [-sb * sp, cb * sp, -cp];
    const n = d * 0.15, f = d * 7, A = (f + n) / (f - n), B = -2 * f * n / (f - n), ox = 2 * this.ox.x / W, oy = -2 * this.oy.x / H, m = this.m;
    for (let i = 0; i < 3; i++) { m[4 * i] = 2 * F / W * r[i] + ox * k[i]; m[4 * i + 1] = 2 * F / H * op[i] + oy * k[i]; m[4 * i + 2] = A * k[i]; m[4 * i + 3] = k[i]; }
    m[12] = ox * d; m[13] = oy * d; m[14] = A * d + B; m[15] = d;
  }
  /** Kaartpunt naar scherm: [x, y, pixels per eenheid daar]. */
  scherm(x: number, y: number, h = 0): [number, number, number] {
    const a = x - this.x.x, c = y - this.y.x, { r, op, kijk: k } = this, q = this.F / Math.max(1e-6, this.d + a * k[0] + c * k[1] + h * k[2]);
    return [this.W / 2 + this.ox.x + (a * r[0] + c * r[1]) * q, this.H / 2 + this.oy.x - (a * op[0] + c * op[1] + h * op[2]) * q, q];
  }
  /** Schermpunt naar kaartvlak op hoogte h. */
  grond(X: number, Y: number, h = 0): Punt {
    const { r, op, kijk: k, F, d } = this, u = X - this.W / 2 - this.ox.x, v = this.H / 2 + this.oy.x - Y;
    const dx = k[0] * F + r[0] * u + op[0] * v, dy = k[1] * F + r[1] * u + op[1] * v, dz = Math.min(-0.05 * F, k[2] * F + op[2] * v);
    const t = (h + k[2] * d) / dz;
    return [this.x.x - k[0] * d + dx * t, this.y.x - k[1] * d + dy * t];
  }
  /** Schuif zo dat kaartpunt w onder schermpunt s ligt. */
  private plak(s: Punt, w: Punt) { const [x, y] = this.grond(s[0], s[1]); this.x.x += w[0] - x; this.y.x += w[1] - y; }

  /* ------------------------------------------------ directe besturing */
  private get stand() { return [this.x.x, this.y.x, this.z.x, this.b.x, this.p.x]; }
  grijp() { this.wijze = 'greep'; this.anker = null; this.spoor = [{ t: performance.now(), s: this.stand }]; for (const v of [this.x, this.y, this.z, this.b, this.p]) { v.v = 0; v.doel = v.x; } }
  /** Zet zoom, draaiing en kanteling en houd daarbij kaartpunt w onder schermpunt s. */
  stuur(s: Punt, w: Punt, z?: number, b?: number, p?: number) {
    if (z !== undefined) this.z.x = rubber(z, this.zMin, this.zMax, 0.5);
    if (b !== undefined) this.b.x = b;
    if (p !== undefined) this.p.x = rubber(p, 0, KANTEL_MAX, 0.12);
    this.reken(); this.plak(s, w);
    // aan de rand van het bord geeft de kaart steeds minder mee
    this.x.x = rubber(this.x.x, -RAND_X, RAND_X, 40 / this.schaal + 8); this.y.x = rubber(this.y.x, -RAND_Y, RAND_Y, 40 / this.schaal + 8);
    this.reken(); this.spoor.push({ t: performance.now(), s: this.stand }); if (this.spoor.length > 24) this.spoor.shift();
  }
  laatLos(rol = true) {
    if (this.wijze !== 'greep') return;
    const nu = this.spoor.at(-1)!, oud = this.spoor.find((q) => nu.t - q.t < 90 && nu.t - q.t > 4) ?? this.spoor.at(-2) ?? nu, dt = Math.max(0.012, (nu.t - oud.t) / 1000), s = nu.s.map((v, i) => (v - oud.s[i]) / dt); this.wijze = 'vrij';
    [this.x, this.y, this.z, this.b, this.p].forEach((v, i) => { v.v = rol && !rustig() ? s[i] : 0; });
  }
  /** Zoom met een veer rond een schermpunt. */
  zoomRond(s: Punt, delta: number) {
    const basis = this.wijze === 'anker' ? this.z.doel : this.z.x;
    this.wijze = 'anker'; this.anker = { s, w: this.grond(s[0], s[1]) };
    this.z.doel = klem(basis + delta, this.zMin, this.zMax);
    if (rustig()) { this.z.zet(this.z.doel); this.reken(); this.plak(s, this.anker.w); }
  }
  vlieg(x: number, y: number, z: number, b?: number, p?: number) {
    this.wijze = 'vlucht'; this.anker = null;
    this.x.doel = klem(x, -RAND_X, RAND_X); this.y.doel = klem(y, -RAND_Y, RAND_Y); this.z.doel = klem(z, this.zMin, this.zMax);
    this.b.doel = b === undefined ? this.b.x : this.b.x + Math.atan2(Math.sin(b - this.b.x), Math.cos(b - this.b.x));
    this.p.doel = p ?? klem(this.p.x, 0, KANTEL_MAX);
    if (rustig()) for (const v of [this.x, this.y, this.z, this.b, this.p]) v.zet(v.doel);
  }
  /** Zoom waarbij een kader van w bij h eenheden past in een vlak van W bij H pixels. */
  passend(w: number, h: number, W: number, H: number) {
    const c = Math.abs(Math.cos(this.b.doel)), s = Math.abs(Math.sin(this.b.doel));
    return Math.log2(Math.min(W / (w * c + h * s), H / ((w * s + h * c) * Math.cos(this.p.doel))));
  }

  /** Eén tijdstap; true zolang er iets beweegt. */
  stap(dt: number): boolean {
    const { x, y, z, b, p } = this;
    let beweegt = false;
    const o = this.ox.stap(dt), q = this.oy.stap(dt); if (o || q) beweegt = true;
    if (this.wijze === 'greep') {
      beweegt = true;
    } else if (this.wijze === 'vrij') {
      const w = Math.exp(-dt * 4.2);
      const rol = (v: Veer, a: number, c: number, rust: number) => {
        if (v.x < a || v.x > c) { v.doel = klem(v.x, a, c); v.stap(dt, 11); } else { v.x += v.v * dt; v.v *= w; if (Math.abs(v.v) < rust) v.v = 0; v.doel = v.x; }
        return v.v !== 0 || v.x !== v.doel;
      };
      const e = 3 / this.schaal;
      const a = [rol(x, -RAND_X, RAND_X, e), rol(y, -RAND_Y, RAND_Y, e), rol(z, this.zMin, this.zMax, 0.01), rol(b, -1e9, 1e9, 0.004), rol(p, 0, KANTEL_MAX, 0.004)].some(Boolean);
      if (a) beweegt = true; else this.wijze = 'stil';
    } else if (this.wijze === 'anker') {
      z.stap(dt, 13); this.reken(); const vx = x.x, vy = y.x;
      if (this.anker) this.plak(this.anker.s, this.anker.w);
      x.x = klem(x.x, -RAND_X, RAND_X); y.x = klem(y.x, -RAND_Y, RAND_Y);
      x.v = (x.x - vx) / dt; y.v = (y.x - vy) / dt; b.v = p.v = 0; p.x = klem(p.x, 0, KANTEL_MAX);
      beweegt = true;
      if (z.stil) { this.wijze = 'stil'; x.v = y.v = 0; }
    } else if (this.wijze === 'vlucht') {
      const afstand = Math.hypot(x.doel - x.x, y.doel - y.x), zicht = Math.min(this.W, this.H * 1.2) / this.schaal;
      const boog = Math.log2(Math.min(this.W, this.H * 1.2) / Math.max(1e-6, afstand * 1.15)), eind = z.doel;
      z.doel = Math.max(this.zMin, Math.min(eind, boog)); z.stap(dt, z.doel < z.x ? 6.5 : 4.6); z.doel = eind;
      // zolang het doel nog ver buiten beeld ligt, schuift de kaart rustiger
      const w = 5.4 * klem(zicht / Math.max(1e-6, afstand), 0.22, 1);
      x.stap(dt, w); y.stap(dt, w); b.stap(dt); p.stap(dt);
      beweegt = true;
      if ([x, y, z, b, p].every((v) => v.stil)) this.wijze = 'stil';
    }
    if (beweegt) this.reken();
    return beweegt;
  }
}
