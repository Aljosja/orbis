// Landpaneel: van onderen op een telefoon, links op een breed scherm. Eén veer bepaalt de plek; slepen stuurt hem direct.
import { EIGEN_VLAG, inwoners, isDeel, laadVlaggen, landen, opIso, oppervlakte, soorten, vlag, type Deel, type Land, type Tegel } from '../data';
import { LAGEN, lagen } from '../leren';
import { Veer, rustig, wek } from '../veer';
import { KRUIS } from './installeren';

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const DELEN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V3.5M8 7l4-3.5L16 7M7 11H5.5v9h13v-9H17"/></svg>';

export class Paneel {
  open = false; opSluit: () => void = () => {}; opPlek: (zichtbaar: number) => void = () => {}; opDeel: (l: Tegel) => void = () => {}; opLand: (iso: string) => void = () => {}; /** Omtrek van een tegel als SVG. */ vorm: (iso: string) => Promise<string> = async () => ''; /** Datum en tijd ter plaatse, zolang de daglaag aanstaat. */ tijd: (iso: string) => string = () => '';
  private p = new Veer(0, 15, 0.82, 0.1); private zwaai = new Veer(0, 11, 0.42, 0.02);
  private delen: { el: HTMLElement; y: Veer; a: Veer; wacht: number; vlag: boolean }[] = [];
  private laag: HTMLElement | null = null; private maat = 0; private rust = 0; private sleep: { id: number; begin: number; basis: number; vast: boolean; x0: number; y0: number } | null = null; private vorigP = 0; private snel = 0;
  private breed = matchMedia('(min-width: 760px)'); private land: Tegel | null = null;

  constructor(private el: HTMLElement) {
    this.breed.addEventListener('change', () => { if (this.open) { this.meet(); this.p.zet(this.rust); this.plaats(); } });
    addEventListener('resize', () => { if (this.open) { this.meet(); this.p.doel = this.rust; wek(this.stap); } });
    el.addEventListener('click', (e) => { const k = (e.target as Element).closest('[data-doe]')?.getAttribute('data-doe'); if (k === 'dicht') this.opSluit(); if (k === 'deel' && this.land) this.opDeel(this.land); if (k === 'land' && this.land && isDeel(this.land)) this.opLand(this.land.l); });
    el.addEventListener('pointerdown', (e) => { if (this.sleep || (e.target as Element).closest('button')) return; this.sleep = { id: e.pointerId, begin: this.as(e), basis: this.p.x, vast: false, x0: e.clientX, y0: e.clientY }; });
    el.addEventListener('pointermove', (e) => {
      const s = this.sleep; if (!s || s.id !== e.pointerId) return; const d = this.as(e) - s.begin;
      if (!s.vast) {
        const langs = Math.abs(d), dwars = this.breed.matches ? Math.abs(e.clientY - s.y0) : Math.abs(e.clientX - s.x0);
        if (langs < 6) return; if (dwars > langs * 1.2) { this.sleep = null; return; }
        s.vast = true; s.begin = this.as(e); s.basis = this.p.x; this.vorigP = this.p.x; this.snel = 0; el.setPointerCapture(e.pointerId); this.p.v = 0; return;
      }
      const v = s.basis + this.as(e) - s.begin; this.p.x = this.p.doel = v < 0 ? -34 * (1 - 1 / (1 - v / 90)) : v; wek(this.stap);
    });
    const los = (e: PointerEvent) => {
      const s = this.sleep; if (!s || s.id !== e.pointerId) return; this.sleep = null; if (!s.vast) return;
      const v = this.snel, ver = this.p.x + v * 0.16; this.p.v = v;
      if (e.type === 'pointerup' && ver > this.rust + (this.maat - this.rust) * 0.42) { this.opSluit(); return; }
      this.p.doel = ver < this.rust * 0.5 ? 0 : this.rust; wek(this.stap);
    };
    el.addEventListener('pointerup', los); el.addEventListener('pointercancel', los);
  }
  private as(e: PointerEvent) { return this.breed.matches ? -e.clientX : e.clientY; }
  private meet() { this.maat = this.breed.matches ? this.el.offsetWidth + 30 : this.el.offsetHeight + 12; this.rust = this.breed.matches ? 0 : Math.max(0, this.maat - 12 - Math.round(innerHeight * 0.56)); }
  /** Ruimte die het paneel in rust inneemt: [links, onder]. */
  get ruimte(): [number, number] { return !this.open ? [0, 0] : this.breed.matches ? [this.el.offsetWidth + 12, 0] : [0, this.maat - 12 - this.rust]; }

  toon(l: Tegel) {
    const was = this.open, oud = this.maat, el = this.el; this.land = l;
    if (this.laag && was) { const o = this.laag; o.classList.add('oud'); o.setAttribute('aria-hidden', 'true'); const a = new Veer(1, 22, 1, 0.01); a.doel = 0; if (rustig()) o.remove(); else wek((dt) => { a.stap(dt); o.style.opacity = String(a.x); if (a.x <= 0.01) { o.remove(); return false; } return true; }); } else this.laag?.remove();
    const d = this.laag = document.createElement('div'); d.className = 'laag'; d.innerHTML = isDeel(l) ? this.stuk(l) : this.inhoud(l as Land); el.hidden = false;
    if (!el.querySelector('.greep')) el.insertAdjacentHTML('afterbegin', `<div class="greep"></div><button class="dicht" type="button" data-doe="dicht" aria-label="Sluiten">${KRUIS}</button>`);
    el.append(d); el.scrollTop = 0; this.meet();
    if (!was) { if (this.p.x < 1 || !oud) this.p.x = this.maat; } else if (!this.breed.matches) this.p.x += this.maat - oud; // bovenrand blijft op zijn plek en veert dan mee
    this.open = true; this.p.doel = this.rust;
    this.delen = [...d.querySelectorAll<HTMLElement>('[data-i]')].map((e, i) => { const y = new Veer(was ? 18 : 34, 14, 0.72, 0.05), a = new Veer(0, 15, 1, 0.005); y.doel = 0; a.doel = 1; e.style.opacity = '0'; return { el: e, y, a, wacht: (was ? 0.03 : 0.08) + i * 0.042, vlag: i === 0 }; });
    this.zwaai.x = was ? -26 : -42; this.zwaai.doel = 0;
    const zet = () => d.querySelectorAll<HTMLImageElement>('img[data-vlag]').forEach((img) => { const u = vlag(img.dataset.vlag!); if (u) { img.src = u; img.hidden = false; } }); zet(); if (d.querySelector('img[data-vlag][hidden]')) laadVlaggen().then(zet, () => {});
    const vorm = d.querySelector('.vorm'); if (vorm) this.vorm(l.i).then((s) => { vorm.innerHTML = s; }, () => {});
    if (rustig()) { this.p.zet(this.rust); this.zwaai.zet(0); for (const t of this.delen) { t.y.zet(0); t.a.zet(1); t.wacht = 0; } }
    this.plaats(); wek(this.stap);
  }
  /** De klok tikt: alleen de tijd in het paneel verversen. */
  tik() { const t = this.laag?.querySelector('.tijd'); if (t && this.land) t.innerHTML = this.tijd(this.land.i); }
  private tijdvak(l: Tegel) { const t = this.tijd(l.i); return t ? `<div class="tijd" aria-live="off" data-i>${t}</div>` : ''; }
  sluit() { if (!this.open) return; this.open = false; this.p.doel = this.maat; if (rustig()) this.p.zet(this.maat); wek(this.stap); }

  /** Hoeveel lagen glazuur een land al heeft, zodra je ermee geoefend hebt. */
  private lagen(l: Tegel) { const n = lagen(l.i); return n ? `<p class="lagen" data-i><span aria-hidden="true">${Array.from({ length: LAGEN }, (_, i) => `<i${i < n ? ' class="aan"' : ''}></i>`).join('')}</span>${n === LAGEN ? 'Ontdekt' : `${n} van ${LAGEN} lagen glazuur`}</p>` : ''; }
  private stuk(d: Deel) {
    const land = landen[opIso.get(d.l)!], opp = oppervlakte(d);
    return `<div class="kop">${EIGEN_VLAG.has(d.i) ? `<div class="vlag" data-i><img data-vlag="${d.i}" alt="Vlag van ${esc(d.n)}" hidden></div>` : '<div class="vorm" data-i></div>'}<div data-i><h2${/\S{13}/.test(d.n) ? ' class="lang"' : ''}>${esc(d.n)}</h2><p>${esc(d.y)}</p></div></div>
<button class="hoort" type="button" data-doe="land" data-i><img data-vlag="${land.i}" alt="" hidden><span><small>Hoort bij</small>${esc(land.n)}</span></button>${this.tijdvak(d)}
<dl class="feiten">${d.h ? `<div data-i><dt>Hoofdstad</dt><dd>${esc(d.h)}</dd></div>` : ''}${opp ? `<div data-i><dt>Oppervlakte</dt><dd>${opp}</dd></div>` : ''}</dl>
${this.lagen(d)}<button class="deel" type="button" data-doe="deel" data-i>${DELEN}Deel dit gebied</button>`;
  }
  private inhoud(l: Land) {
    const status = l.s ? `${l.s} · ${l.r}` : l.r, jaar = l.p && !l.o ? `<small>peiljaar ${l.j}</small>` : l.o && l.p ? `<small>≈ ${l.p.toLocaleString('nl-NL')} tijdelijk (${l.j})</small>` : '';
    const h = l.h.map(([n, r]) => `<li>${esc(n)}${r ? ` <span>${esc(r)}</span>` : ''}</li>`).join('');
    const munt = l.m.map(([n, s, c]) => `<div class="munt"><i aria-hidden="true">${esc(s)}</i><div>${esc(n)}<small>${esc(s)} · ${c}</small></div></div>`).join('');
    return `<div class="kop"><div class="vlag" data-i><img data-vlag="${l.i}" alt="Vlag van ${esc(l.n)}" hidden></div><div data-i><h2${/\S{13}/.test(l.n) ? ' class="lang"' : ''}>${esc(l.n).replace(/([a-z]{4})(eilanden|eiland|gebieden|territorium)/g, '$1\u00AD$2')}</h2><p>${esc(status)}</p></div></div>${this.tijdvak(l)}
<dl class="feiten"><div data-i><dt>${l.c ?? 'Hoofdstad'}</dt><dd>${h ? `<ul>${h}</ul>` : 'Geen'}</dd></div>
<div data-i><dt>Inwoners</dt><dd>${inwoners(l)}${jaar}</dd></div>
<div class="breed" data-i><dt>${l.t.length === 1 ? 'Taal' : 'Talen'}</dt><dd>${l.t.length ? esc(l.t.join(', ')) : 'Geen vaste taal'}</dd></div>
<div class="breed" data-i><dt>Munteenheid</dt><dd>${munt || 'Geen eigen munt'}</dd></div></dl>
${l.i in soorten ? `<p class="noot" data-i>Valt uiteen in ${soorten[l.i][0].replace(/\.$/, '')}. Tik op een ${soorten[l.i][1]} op de kaart.</p>` : ''}${l.u ? `<p class="noot" data-i>${esc(l.u)}</p>` : ''}${this.lagen(l)}<button class="deel" type="button" data-doe="deel" data-i>${DELEN}Deel dit land</button>`;
  }

  private stap = (dt: number): boolean => {
    let bezig = false; if (this.sleep?.vast) { this.snel += ((this.p.x - this.vorigP) / dt - this.snel) * (1 - Math.exp(-dt / 0.04)); this.vorigP = this.p.x; bezig = true; } else if (this.p.stap(dt)) bezig = true;
    if (this.zwaai.stap(dt)) bezig = true;
    for (const t of this.delen) { if (t.wacht > 0) { t.wacht -= dt; bezig = true; continue; } const a = t.y.stap(dt), b = t.a.stap(dt); if (a || b) bezig = true; }
    this.plaats();
    if (!this.open && this.p.x >= this.maat - 1) { this.p.zet(this.maat); this.el.hidden = true; this.laag?.remove(); this.laag = null; this.delen = []; this.el.querySelectorAll('.oud').forEach((o) => o.remove()); return false; }
    return bezig;
  };
  private plaats() {
    const x = this.p.x; this.el.style.transform = this.breed.matches ? `translate3d(${-x}px,0,0)` : `translate3d(0,${x}px,0)`;
    for (const t of this.delen) { t.el.style.opacity = t.a.x > 0.995 ? '' : String(t.a.x); t.el.style.transform = t.vlag ? `perspective(500px) translate3d(0,${t.y.x}px,0) rotateY(${this.zwaai.x}deg)` : t.y.stil ? '' : `translate3d(0,${t.y.x}px,0)`; }
    this.opPlek(this.breed.matches ? 0 : Math.max(0, this.maat - 12 - x));
  }
}
