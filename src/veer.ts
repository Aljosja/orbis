// Eén veermodel voor alles wat beweegt. De stap is exact uitgerekend, dus stabiel bij elke framerate,
// en een nieuw doel behoudt altijd de huidige plaats en snelheid.
export class Veer {
  x: number; v = 0; doel: number;
  constructor(x = 0, public freq = 12, public demp = 1, public rust = 0.001) { this.x = x; this.doel = x; }
  zet(x: number) { this.x = this.doel = x; this.v = 0; }
  get stil() { return this.x === this.doel && this.v === 0; }
  /** Geeft true zolang de veer beweegt. */
  stap(dt: number, freq = this.freq): boolean {
    if (this.stil) return false;
    const d = this.x - this.doel, w = freq, z = this.demp;
    if (z >= 1) {
      const c = this.v + w * d, e = Math.exp(-w * dt);
      this.x = this.doel + (d + c * dt) * e;
      this.v = (this.v - w * c * dt) * e;
    } else {
      const wd = w * Math.sqrt(1 - z * z), e = Math.exp(-z * w * dt), c = Math.cos(wd * dt), s = Math.sin(wd * dt), b = (this.v + z * w * d) / wd;
      this.x = this.doel + e * (d * c + b * s);
      this.v = e * (this.v * c - (z * w * b + wd * d) * s);
    }
    if (Math.abs(this.x - this.doel) < this.rust && Math.abs(this.v) < this.rust * 10) { this.x = this.doel; this.v = 0; }
    return true;
  }
}

/** Gedeelde klok: alles beweegt in hetzelfde frame en de lus slaapt als niets meer beweegt. */
type Taak = (dt: number, nu: number) => boolean;
const taken = new Set<Taak>();
let loopt = false, vorige = 0;
function tik(nu: number) {
  const dt = Math.min(0.05, Math.max(0.001, (nu - vorige) / 1000)); vorige = nu;
  for (const t of [...taken]) if (!t(dt, nu)) taken.delete(t);
  if (taken.size) requestAnimationFrame(tik); else loopt = false;
}
export function wek(t: Taak) {
  taken.add(t);
  if (!loopt) { loopt = true; vorige = performance.now(); requestAnimationFrame(tik); }
}

const mq = matchMedia('(prefers-reduced-motion: reduce)');
export const rustig = () => mq.matches;
