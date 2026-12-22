// Landnamen en markeringen. Alle teksten staan in één atlas; per frame bepalen we wat past zonder overlap.
import type { Land, Tegel } from '../data';
import type { Camera } from './camera';
import { rustig } from '../veer';

interface Item { land: number; x: number; y: number; soort: 0 | 1; b: number; h: number; dy: number; uv: number[]; rang: number; aan: boolean; a: number; s: number; sv: number }
const LETTER = '"Familjen Grotesk", system-ui, sans-serif', HOOG = 4096;

export class Labels {
  items: Item[] = []; dyn = new Float32Array(0); vast = new Float32Array(0); atlas!: HTMLCanvasElement;
  /** Zichtbare markeringen, voor het aanwijzen: [land, x, y] op het scherm. */
  punten: [number, number, number][] = [];
  zichtbaar = 0; aantalNamen = 0;

  constructor(private landen: Tegel[], dpr: number) { this.maak(dpr); }

  private maak(dpr: number) {
    const c = this.atlas = document.createElement('canvas'), S = Math.min(2, Math.max(1.5, dpr)); c.width = 2048; c.height = HOOG;
    const g = c.getContext('2d', { willReadFrequently: false })!; g.fillStyle = '#000'; g.fillRect(0, 0, 2048, HOOG);
    g.textBaseline = 'middle'; g.textAlign = 'center'; g.lineJoin = 'round'; g.globalCompositeOperation = 'lighter';
    let x = 0, y = 0, rij = 0;
    const plek = (b: number, h: number) => { if (x + b > 2048) { x = 0; y += rij; rij = 0; } const p = [x, y]; x += b; rij = Math.max(rij, h); return p; };
    const uv = (p: number[], b: number, h: number) => [p[0] / 2048, p[1] / HOOG, (p[0] + b) / 2048, (p[1] + h) / HOOG];
    const stip = Math.ceil(26 * S), sp = plek(stip, stip), m = stip / 2;
    g.fillStyle = '#0f0'; g.beginPath(); g.arc(sp[0] + m, sp[1] + m, 7.4 * S, 0, 7); g.fill();
    g.fillStyle = '#f00'; g.beginPath(); g.arc(sp[0] + m, sp[1] + m, 4.2 * S, 0, 7); g.fill();
    const sUv = uv(sp, stip, stip);
    this.landen.forEach((l, i) => {
      const deel = 'l' in l, lett = deel ? 12.5 : l.g > 300 ? 15 : l.g > 20 ? 13.5 : 12.5, rang = Math.log10(l.g + 1e-6) + (deel ? -1 : Math.log10((l as Land).p + 10) * 0.35);
      // lange namen over twee regels
      const w = l.n.split(' '); let regels = [l.n];
      if (l.n.length > 15 && w.length > 1) { let best = 1, bl = 99; for (let k = 1; k < w.length; k++) { const n = Math.max(w.slice(0, k).join(' ').length, w.slice(k).join(' ').length); if (n < bl) { bl = n; best = k; } } regels = [w.slice(0, best).join(' '), w.slice(best).join(' ')]; }
      g.font = `600 ${lett * S}px ${LETTER}`;
      const tb = Math.max(...regels.map((r) => g.measureText(r).width)), b = Math.ceil(tb + 9 * S), h = Math.ceil((lett * 1.12 * regels.length + 7) * S), p = plek(b, h);
      regels.forEach((r, k) => {
        const tx = p[0] + b / 2, ty = p[1] + h / 2 + (k - (regels.length - 1) / 2) * lett * 1.12 * S;
        g.strokeStyle = '#0f0'; g.lineWidth = 3.4 * S; g.strokeText(r, tx, ty); g.fillStyle = '#f00'; g.fillText(r, tx, ty);
      });
      const maak = (o: Partial<Item>): Item => ({ land: i, x: 0, y: 0, soort: 0, b: 0, h: 0, dy: 0, uv: [], rang, aan: false, a: 0, s: 1, sv: 0, ...o });
      this.items.push(maak({ x: l.q[0][0], y: l.q[0][1], b: b / S, h: h / S, uv: uv(p, b, h) }));
      if (!deel) l.q.forEach((q, k) => this.items.push(maak({ x: q[0], y: q[1], soort: 1, b: 26, h: 26, uv: sUv, rang: rang + 2 - k * 0.5 })));
    });
    this.vast = new Float32Array(this.items.length * 10); this.dyn = new Float32Array(this.items.length * 2);
    this.items.forEach((t, i) => this.vast.set([t.x, t.y, t.land, 0, ...t.uv, t.b, t.h], i * 10));
  }

  /** Zet namen tijdelijk op een andere plek; wat niet genoemd wordt, gaat terug naar zijn vaste punt. */
  verplaats(naar: Map<number, [number, number]>) {
    this.items.forEach((t, i) => { if (t.soort) return; [t.x, t.y] = naar.get(t.land) ?? this.landen[t.land].q[0]; this.vast[i * 10] = t.x; this.vast[i * 10 + 1] = t.y; });
  }
  /** Bepaalt welke labels passen en animeert dekking en schaal. Geeft true zolang er iets verandert. */
  stap(dt: number, cam: Camera, H: number, lift: (l: number) => number, gekozen: number, zweef: number, zicht: (l: number) => boolean, geheim: boolean, buurt = false): boolean {
    // 'buurt': na een oefenvraag tellen de buren het zwaarst, en mogen namen buiten hun land uitsteken
    const ruim = buurt ? 2.6 : 1, bij = buurt && gekozen >= 0 ? cam.scherm(...this.landen[gekozen].q[0], H) : null;
    const vakken: number[][] = [], { landen } = this, klaar: { t: Item; i: number; X: number; Y: number; r: number }[] = [];
    // in het overzicht geen namen: ze komen pas als je inzoomt
    const drempel = Math.max(1.3, 2 ** cam.zMin * 1.6); this.punten = []; let bezig = false;
    const wil = new Uint8Array(this.items.length);
    for (let i = 0; i < this.items.length; i++) {
      const t = this.items[i], l = landen[t.land]; if (!t.soort && (geheim ? t.land !== gekozen : !zicht(t.land))) continue;
      const [X, Y, q] = cam.scherm(t.x, t.y, H + lift(t.land));
      if (X < -20 || Y < -20 || X > cam.W + 20 || Y > cam.H + 20 || q > cam.F * 3) continue;
      const bw = (l.v[2] - l.v[0]) * q, bh = (l.v[3] - l.v[1]) * q, px = Math.sqrt(l.g) * q, mini = px < 13, deel = 'l' in l, onder = px < 36 && !deel, sel = t.land === gekozen;
      if (t.soort === 1) { if (!mini || (q < Math.max(3.4, drempel) && !sel)) continue; }
      else if (!sel && t.land !== zweef) {
        if (deel ? t.b > bw * (t.aan ? 1.3 : 1.15) * ruim || t.h > bh * 1.1 * ruim : onder ? q < (buurt && !mini ? 5 : 9) : t.b > Math.max(bw * (t.aan ? 1.1 : 0.98), bh * 0.8) * ruim || q < drempel) continue;
      } else if (sel && q < 0.9) continue;
      t.dy = !t.soort && onder ? 15 + Math.min(px, 30) * 0.6 : 0;
      klaar.push({ t, i, X, Y: Y + t.dy, r: t.rang + (sel ? 100 : 0) + (t.land === zweef ? 50 : 0) + (t.aan ? 0.6 : 0) + (bij ? (t.soort ? -6 : mini && !sel ? -4 : 0) + 9 * Math.exp(-Math.hypot(X - bij[0], Y - bij[1]) / 130) : 0) });
    }
    klaar.sort((a, b) => b.r - a.r);
    for (const { t, i, X, Y } of klaar) {
      const m = t.aan ? 1 : 5, hb = (t.soort ? 7 : t.b / 2) + m, hh = (t.soort ? 7 : t.h / 2) + (t.aan ? 0 : 3);
      const v = [X - hb, Y - hh, X + hb, Y + hh, t.land];
      if (vakken.some((o) => o[4] !== t.land && o[0] < v[2] && o[2] > v[0] && o[1] < v[3] && o[3] > v[1])) continue;
      vakken.push(v); wil[i] = 1; if (t.soort) this.punten.push([t.land, X, Y]);
    }
    this.zichtbaar = 0; this.aantalNamen = 0;
    const direct = rustig();
    for (let i = 0; i < this.items.length; i++) {
      const t = this.items[i], d = wil[i]; t.aan = !!d;
      if (d && !t.soort) this.aantalNamen++;
      if (t.a !== d) { t.a = direct ? d : t.a + (d - t.a) * (1 - Math.exp(-dt / (d ? 0.09 : 0.03))); if (Math.abs(t.a - d) < 0.01) t.a = d; bezig = true; }
      // komt veerkrachtig op
      if (d && t.a < 0.15 && t.s > 0.99 && !direct) { t.s = 0.7; t.sv = 0; }
      if (t.s !== 1 || t.sv) { t.sv += ((1 - t.s) * 420 - t.sv * 26) * dt; t.s += t.sv * dt; if (Math.abs(1 - t.s) < 0.002 && Math.abs(t.sv) < 0.02) { t.s = 1; t.sv = 0; } bezig = true; }
      this.vast[i * 10 + 3] = t.dy;
      this.dyn[2 * i] = t.a; this.dyn[2 * i + 1] = t.s; if (t.a > 0) this.zichtbaar++;
    }
    return bezig;
  }
}
