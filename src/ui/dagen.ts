// De daglaag: kleurt de kaart naar datum, met een kaartje bovenin, tijden op de kaart en een regel in het landpaneel.
import { isDeel, ouder, tegels, type Land } from '../data';
import { datum, eigen, kort, laadZones, lang, nieuwste, plaatsen, stand, uur, verschuiving, weekdag, DAG, type Plaats, type Stand } from '../dagen';
import type { Dagstand, Kaart } from '../kaart/kaart';
import type { Paneel } from './paneel';

interface Spel { kaart: () => Kaart | null; paneel: Paneel; gekozen: () => number }
interface Plek { l: number; zone: number; x: number; y: number; g: number; aan: boolean }
const HOOFD = 11; // halve hoogte van een tijd op de kaart

export class Dagen {
  aan = false;
  private el = document.querySelector<HTMLElement>('#dagkaart')!; private vak = document.querySelector<HTMLElement>('#tijden')!; private knop = document.querySelector<HTMLElement>('#dagen')!;
  private per: Plaats[][] = []; private plekken: Plek[] = []; private open = new Set<number>(); private steden: { zone: number; naam: string; w: number }[] = [];
  private standen = new Map<number, Stand>(); private dag = 0; private sleutel = ''; private vorige: (Dagstand | null)[] = []; private klok = 0; private labels: HTMLElement[] = [];

  constructor(private s: Spel) {
    s.paneel.tijd = (iso) => this.aan ? this.inPaneel(iso) : '';
    document.addEventListener('visibilitychange', () => { if (this.aan && !document.hidden) this.tik(); });
  }
  /** Hoogte die het kaartje boven aan een telefoonscherm vrijhoudt; 0 als het er niet staat of naast het zoekveld past. */
  get hoogte() { return this.aan && innerWidth < 760 && this.el.offsetHeight ? this.el.offsetTop + this.el.offsetHeight : 0; }

  async zet(aan: boolean) {
    if (aan) { await laadZones(); this.maak(); }
    this.aan = aan; this.knop.setAttribute('aria-pressed', String(aan)); this.el.hidden = this.vak.hidden = !aan; document.documentElement.toggleAttribute('data-dagen', aan); clearTimeout(this.klok); this.sleutel = ''; this.vorige = [];
    if (aan) this.tik(); else this.s.kaart()?.zetDagen(null);
  }
  private maak() {
    if (this.per.length) return;
    this.per = tegels.map((t) => plaatsen(t.i, isDeel(t) ? t.l : undefined));
    this.per.forEach((ps, l) => {
      const t = tegels[l], o = ouder[l]; if (o >= 0 && this.per[o].length > 1) this.open.add(o);
      if (o < 0) ps.forEach((p, k) => this.steden.push({ zone: p.zone, naam: p.naam, w: (t as Land).p / (k + 1) }));
      // een land met meer zones en zonder stukken krijgt een tijd bij elke zone; de rest één, op zijn vaste punt
      if (o < 0 && ps.length > 1 && !tegels.some((_, d) => ouder[d] === l)) for (const p of ps) this.plekken.push({ l, zone: p.zone, x: p.x, y: p.y, g: t.g / ps.length, aan: false });
      else if (ps.length) this.plekken.push({ l, zone: ps[0].zone, x: t.q[0][0], y: t.q[0][1], g: t.g, aan: false });
    });
    // in een open land telt het grootste stuk van elke zone voor alle stukken met die tijd
    for (const o of this.open) {
      const per = new Map<number, Plek[]>(); for (const p of this.plekken) if (ouder[p.l] === o) (per.get(p.zone) ?? per.set(p.zone, []).get(p.zone)!).push(p);
      for (const ps of per.values()) { const som = ps.reduce((s, p) => s + p.g, 0); ps.reduce((a, b) => b.g > a.g ? b : a).g = som; }
    }
    this.steden.sort((a, b) => b.w - a.w);
  }

  private tik = () => {
    clearTimeout(this.klok); if (!this.aan || document.hidden) return; const nu = Date.now();
    this.reken(nu); this.kleur(nu); this.teken(nu); this.s.paneel.tik(); this.plaats();
    this.klok = window.setTimeout(this.tik, 1005 - Date.now() % 1000);
  };
  private reken(nu: number) {
    this.dag = nieuwste(nu); this.standen.clear();
    for (const ps of this.per) for (const { zone: z } of ps) if (!this.standen.has(z) && !Number.isNaN(verschuiving(z, nu))) this.standen.set(z, stand((t) => verschuiving(z, t), nu, this.dag));
  }
  /** Standen van een tegel, zonder zones die dit toestel niet kent. */
  private van(l: number) { return this.per[l].map((p) => this.standen.get(p.zone)).filter((s) => !!s); }
  private kleur(nu: number) {
    const k = this.s.kaart(); if (!k) return;
    const d = tegels.map((_, l): Dagstand | null => { const s = this.van(l); return s.length ? { al: s[0].al, uren: Math.abs(s[0].inst - nu) / 36e5, deels: s.some((q) => q.al !== s[0].al) } : null; });
    // alleen opnieuw kleuren als de minuut verspringt of ergens een dag begint
    const sleutel = Math.floor(nu / 6e4) + d.map((q) => q ? +q.al + 2 * +q.deels : '-').join(''); if (sleutel === this.sleutel) return; this.sleutel = sleutel;
    k.zetDagen(d, this.open); const v = this.vorige; this.vorige = d;
    const net = d.flatMap((q, l) => q?.al && v[l] && !v[l]!.al ? [l] : []); if (net.length) k.spring(net);
  }
  private teken(nu: number) {
    const mij = stand(eigen, nu, this.dag), dag = datum(this.dag), nog = [...this.standen].filter(([, s]) => !s.al).sort((a, b) => a[1].inst - b[1].inst), eerst = nog[0]?.[1].inst, zelfde = new Set(nog.filter(([, s]) => s.inst === eerst).map(([z]) => z));
    const namen = [...new Set(this.steden.filter((s) => zelfde.has(s.zone)).map((s) => s.naam))].slice(0, 3).join(', '), oudst = nog.some(([, s]) => s.wand < this.dag - DAG);
    const h = `<p class="hier">Bij jou is het <b>${weekdag(mij.wand)}</b></p>
<div class="tellers"><p><b class="teller">${cijfers(lang(mij.inst - nu))}</b>${mij.al ? `al ${dag}` : `tot ${dag}`}</p>${eerst ? `<p><b class="teller">${cijfers(lang(eerst - nu))}</b>${namen}</p>` : ''}</div>
<p class="sleutel"><span><i class="nieuw"></i>Al ${dag}</span><span><i></i>Nog ${datum(this.dag - DAG)}${oudst ? ' of eerder' : ''}</span></p>`;
    this.el.innerHTML = h;
  }
  private inPaneel(iso: string) {
    const nu = Date.now(), l = tegels.findIndex((t) => t.i === iso), ps = this.per[l]?.filter((p) => this.standen.has(p.zone)) ?? []; if (!ps.length) return '<p>Geen eigen tijd</p>';
    const t = tegels[l], dag = datum(this.dag);
    // meer tijden in één land: een regel per plaats, van oost naar west
    if (ps.length > 1) return ps.map((p, k) => ({ p, s: this.standen.get(p.zone)!, naam: k || !isDeel(t) ? p.naam : t.h ?? t.n })).sort((a, b) => a.s.inst - b.s.inst).map(({ p, s, naam }) => { const wand = nu + verschuiving(p.zone, nu); return `<div class="plek"><i${s.al ? ' class="nieuw"' : ''}></i><b>${naam}</b><small>${datum(wand).replace(/ \d{4}$/, '')}, ${uur(wand)}</small><em>${kort(s.inst - nu)}</em></div>`; }).join('') + `<p>−: nog tot ${dag}. +: al ${dag}.</p>`;
    return ps.slice(0, 1).map((p) => { const s = this.standen.get(p.zone)!, wand = nu + verschuiving(p.zone, nu);
      return `<div><b>${weekdag(wand)}, ${uur(wand)}</b><span><i${s.al ? ' class="nieuw"' : ''}></i>${s.al ? `al ${cijfers(lang(s.inst - nu))} ${dag}` : `nog ${cijfers(lang(s.inst - nu))} tot ${dag}`}</span></div>`; }).join('');
  }

  /** Zet de tijden op de kaart; wat niet past zonder overlap blijft weg. Draait elk frame dat de camera beweegt. */
  plaats() {
    const k = this.s.kaart(); if (!this.aan || !k?.labels) return; const { cam } = k, nu = Date.now(), gekozen = this.s.gekozen(), zicht = new Set(k.tegelsNu), vakken: number[][] = [], onder = new Map<number, number>();
    for (const t of k.labels.items) { if (!t.aan) continue; const [X, Y] = k.opScherm(t.land, t.x, t.y); if (t.soort) { if (!onder.has(t.land)) onder.set(t.land, 10); continue; } vakken.push([X - t.b / 2, Y + t.dy - t.h / 2 + 3, X + t.b / 2, Y + t.dy + t.h / 2 - 3]); onder.set(t.land, t.dy + t.h / 2 - 3); }
    const kan: { p: Plek; X: number; Y: number; r: number }[] = [];
    for (const p of this.plekken) {
      // van een land dat bij inzoomen uiteenvalt maar overal dezelfde tijd heeft, telt het land zelf en niet elk stuk
      const o = ouder[p.l], telt = o >= 0 ? zicht.has(p.l) && this.open.has(o) : zicht.has(p.l) || !this.open.has(p.l); if (!telt || !this.standen.has(p.zone)) { p.aan = false; continue; }
      const [X, Y, q] = k.opScherm(p.l, p.x, p.y), px = Math.sqrt(p.g) * q, sel = p.l === gekozen; if (X < 0 || Y < 0 || X > cam.W || Y > cam.H || (!sel && px < 11 && q < 6)) { p.aan = false; continue; }
      kan.push({ p, X, Y, r: px * (p.aan ? 1.25 : 1) + (sel ? 1e6 : 0) });
    }
    kan.sort((a, b) => b.r - a.r); let n = 0;
    for (const { p, X, Y } of kan) {
      const vast = p.x === tegels[p.l].q[0][0], s = this.standen.get(p.zone)!, tekst = kort(s.inst - nu), b = tekst.length * 3.9 + 8, y = Y + (vast && onder.has(p.l) ? onder.get(p.l)! + HOOFD + 3.5 : 0), v = [X - b, y - HOOFD, X + b, y + HOOFD], m = p.aan ? 0 : 3;
      if (vakken.some((o) => o[0] < v[2] + m && o[2] > v[0] - m && o[1] < v[3] + m && o[3] > v[1] - m)) { p.aan = false; continue; }
      p.aan = true; vakken.push(v); const e = this.labels[n] ??= this.vak.appendChild(document.createElement('span')); n++;
      if (e.textContent !== tekst) e.textContent = tekst; e.className = s.al ? 'nieuw' : ''; e.hidden = false; e.style.transform = `translate3d(${X.toFixed(1)}px,${y.toFixed(1)}px,0) translate(-50%,-50%)`;
    }
    for (; n < this.labels.length; n++) this.labels[n].hidden = true;
  }
}
/** Cijfers op vaste breedte, zodat de klok niet trilt. */
const cijfers = (s: string) => `<span class="cijfers">${[...s].map((c) => c === ':' ? '<s>:</s>' : `<u>${c}</u>`).join('')}</span>`;
