// Vliegmodus: een papieren vliegtuigje boven de echte aarde. Hoe hoger je vliegt, hoe sneller je gaat, dus de grond trekt altijd in een
// prettig tempo voorbij. Neerstorten kan niet: vlak boven de grond trekt het toestel vanzelf op.
import { nf } from '../data';
import { rustig, wek } from '../veer';
import { Aarde, R, REK, eenheid, graden, kruis, punt, richting, som, type V3 } from './aarde';

import { Zoekvenster, laadSteden, type Doel } from './zoek';

export interface Thuis { /** wat er op een plek ligt */ waar(lon: number, lat: number): string; nederland(lon: number, lat: number): boolean; sluit(): void; stuk(): void }
const klem = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v)), /** km boven de grond of het dak, zoals getekend; op de meter staat tweederde daarvan */ LAAGST = 0.12, HOOGST = 300, STRAAL = 58;
const STREEK = ['N', 'NO', 'O', 'ZO', 'Z', 'ZW', 'W', 'NW'], TOETS: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1], KeyA: [-1, 0], KeyD: [1, 0], KeyW: [0, 1], KeyS: [0, -1] };

export class Vlucht {
  aarde: Aarde; /** richting vanuit het middelpunt van de aarde, vliegrichting langs de grond */ private p: V3; private f: V3;
  hoogte = 9; rol = 0; neus = 0; gas = 0.45; snelheid = 0; private vrij = 8; private tijd = 0; private loopt = true; private dpr = Math.min(devicePixelRatio || 1, 2); private traag = 0; private hudKlok = 0; private begonnen = false;
  private zoek: Zoekvenster; /** Onderweg naar een andere plek: wolken voor het beeld tot de grond er is. */ private sprong: { t: number; vrij: number } | null = null;
  private stick: { id: number; x: number; y: number } | null = null; private in: [number, number] = [0, 0]; private toetsen = new Set<string>(); private kijker: ResizeObserver; private los = new AbortController();
  private $ = <T extends HTMLElement = HTMLElement>(s: string) => this.el.querySelector<T>(s)!;

  constructor(private el: HTMLElement, private thuis: Thuis, lon: number, lat: number, koers: number) {
    el.innerHTML = `<canvas aria-hidden="true"></canvas><div class="wolk" aria-hidden="true"></div><div class="stuur"></div><div class="stick" hidden><i></i></div>
<header><div class="meters"><p><span class="waar" role="status"></span><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6"/><path d="m15 15 5 5"/></svg></p><dl><div><dt>Snelheid</dt><dd data-m="v"></dd></div><div><dt>Hoogte</dt><dd data-m="h"></dd></div><div><dt>Koers</dt><dd data-m="k"></dd></div></dl><button type="button" class="ga" aria-label="Vlieg naar een andere stad of een ander land"></button></div>
<button type="button" class="rond" aria-label="Stoppen met vliegen"><svg viewBox="0 0 24 24"><path d="m7 7 10 10M17 7 7 17"/></svg></button></header>
<div class="gas" role="slider" tabindex="0" aria-label="Gas" aria-orientation="vertical" aria-valuemin="0" aria-valuemax="100"><i></i><b>Gas</b></div>
<p class="uitleg">${matchMedia('(pointer:coarse)').matches ? 'Zet je duim op het scherm en stuur. Omhoog is stijgen. Tik linksboven om ergens anders heen te gaan.' : 'Stuur met de pijltjes of door te slepen. Gas: E en Q. Ergens anders heen: /. Stoppen: Esc.'}</p>
<p class="bericht" role="status" hidden></p>
<small class="bron"><a href="https://cloudless.eox.at" target="_blank" rel="noopener">EOxCloudless</a> van EOX IT Services GmbH (bevat bewerkte Copernicus Sentinel-gegevens 2016 en 2017), <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a> · <span class="pdok" hidden>Luchtfoto: <a href="https://www.beeldmateriaal.nl" target="_blank" rel="noopener">Beeldmateriaal Nederland</a>, CC BY 4.0 · </span>Gebouwen: <a href="https://openfreemap.org" target="_blank" rel="noopener">OpenFreeMap</a> © <a href="https://www.openmaptiles.org/" target="_blank" rel="noopener">OpenMapTiles</a> © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> · Hoogte: Mapzen en anderen</small>`;
    this.zoek = new Zoekvenster(el, (l, b) => thuis.waar(l, b), (d) => this.naar(d), () => this.toetsen.clear()); laadSteden().catch(() => {});
    el.hidden = false; const doek = this.$<HTMLCanvasElement>('canvas'); this.aarde = new Aarde(doek, (l, b) => thuis.nederland(l, b));
    this.p = richting(lon, klem(lat, -84, 84)); const oost = eenheid(kruis([0, 0, 1], this.p)), noord = kruis(this.p, oost); this.f = som(noord, Math.cos(koers), oost, Math.sin(koers));
    doek.addEventListener('webglcontextlost', (e) => { e.preventDefault(); if (this.loopt) this.thuis.stuk(); });
    this.kijker = new ResizeObserver(() => { this.aarde.maat(this.dpr); }); this.kijker.observe(doek); this.aarde.maat(this.dpr); this.bediening(); this.zetGas(this.gas); this.meters();
    wek(this.frame);
  }

  /* ------------------------------------------------ bediening */
  private bediening() {
    const s = { signal: this.los.signal }, vlak = this.$('.stuur'), knop = this.$('.stick'), pit = knop.firstElementChild as HTMLElement, gas = this.$('.gas');
    this.$('.ga').addEventListener('click', () => { this.uitlegWeg(); this.zoek.toon(); }, s);
    this.$('header .rond').addEventListener('click', () => this.thuis.sluit(), s);
    const greep = (e: PointerEvent) => {
      const q = this.stick!; let dx = e.clientX - q.x, dy = e.clientY - q.y; const l = Math.hypot(dx, dy), m = l > STRAAL ? STRAAL / l : 1;
      // voorbij de rand schuift de stick mee, zodat terugsturen meteen werkt
      if (m < 1) { q.x += dx * (1 - m); q.y += dy * (1 - m); knop.style.translate = `${q.x}px ${q.y}px`; } dx *= m; dy *= m;
      pit.style.translate = `${dx}px ${dy}px`; const w = (v: number) => { const a = Math.max(0, Math.abs(v / STRAAL) - 0.06) / 0.94; return Math.sign(v) * a ** 1.35; }; this.in = [w(dx), -w(dy)]; if (l > 20) this.uitlegWeg();
    };
    const laat = (e: PointerEvent) => { if (e.pointerId !== this.stick?.id) return; this.stick = null; this.in = [0, 0]; knop.hidden = true; };
    vlak.addEventListener('pointerdown', (e) => { if (this.stick || e.button) return; try { vlak.setPointerCapture(e.pointerId); } catch { /* synthetisch event */ } this.stick = { id: e.pointerId, x: e.clientX, y: e.clientY }; knop.hidden = false; knop.style.translate = `${e.clientX}px ${e.clientY}px`; pit.style.translate = '0 0'; }, s);
    vlak.addEventListener('pointermove', (e) => { if (e.pointerId === this.stick?.id) greep(e); }, s);
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) vlak.addEventListener(t, laat, s);
    let vinger = -1; const schuif = (e: PointerEvent) => { const r = gas.getBoundingClientRect(); this.zetGas(1 - (e.clientY - r.top - 24) / (r.height - 48)); };
    gas.addEventListener('pointerdown', (e) => { if (vinger >= 0) return; e.preventDefault(); vinger = e.pointerId; try { gas.setPointerCapture(vinger); } catch { /* synthetisch event */ } schuif(e); }, s);
    gas.addEventListener('pointermove', (e) => { if (e.pointerId === vinger) schuif(e); }, s); for (const t of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) gas.addEventListener(t, (e) => { if (e.pointerId === vinger) vinger = -1; }, s);
    gas.addEventListener('keydown', (e) => { const d = e.key === 'ArrowUp' ? 0.05 : e.key === 'ArrowDown' ? -0.05 : 0; if (d) { e.preventDefault(); e.stopPropagation(); this.zetGas(this.gas + d); } }, s);
    for (const t of ['touchstart', 'touchmove'] as const) for (const q of [vlak, gas]) q.addEventListener(t, (e) => e.preventDefault(), { passive: false, signal: this.los.signal });
    this.el.addEventListener('contextmenu', (e) => e.preventDefault(), s);
    addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || this.zoek.open) return; if (e.key === '/') { e.preventDefault(); this.zoek.toon(); return; } if (e.key === 'Escape') { this.thuis.sluit(); return; }
      if (TOETS[e.code]) { e.preventDefault(); this.uitlegWeg(); } if (TOETS[e.code] || 'KeyE KeyQ'.includes(e.code)) this.toetsen.add(e.code);
    }, s);
    addEventListener('keyup', (e) => this.toetsen.delete(e.code), s); addEventListener('blur', () => this.toetsen.clear(), s);
    document.addEventListener('visibilitychange', () => { this.toetsen.clear(); if (!document.hidden && this.loopt) wek(this.frame); }, s);
  }
  private uitlegWeg() { if (this.begonnen) return; this.begonnen = true; this.$('.uitleg').classList.add('weg'); }
  zetGas(g: number) { this.gas = klem(g, 0, 1); const e = this.$('.gas'); e.style.setProperty('--gas', String(this.gas)); e.setAttribute('aria-valuenow', String(Math.round(this.gas * 100))); }

  /* ------------------------------------------------ naar een andere plek */
  /** Springt naar een stad of land en komt er iets ten zuiden van aan, met de plek voor je. */
  naar(d: Doel) {
    const vrij = d.maat ? klem(d.maat * 0.22, 5, 180) : 1, terug = vrij * (d.maat ? 1.1 : 2.6), q = richting(d.lon, klem(d.lat, -84, 84)), oost = eenheid(kruis([0, 0, 1], q)), noord = kruis(q, oost), a = terug / R;
    this.p = eenheid(som(q, Math.cos(a), noord, -Math.sin(a))); this.f = eenheid(som(noord, 1, this.p, -punt(noord, this.p))); this.rol = this.neus = this.snelheid = 0; this.in = [0, 0]; this.vrij = vrij; this.hoogte = vrij + this.aarde.grond(...graden(this.p)); this.zetGas(Math.min(this.gas, 0.15)); (document.activeElement as HTMLElement | null)?.blur();
    this.sprong = { t: 0, vrij }; const w = this.$('.wolk'); w.textContent = `Naar ${d.naam}`; w.classList.add('dicht'); this.meters();
  }
  private springt(dt: number) {
    const s = this.sprong!, m = this.aarde.meting; s.t += dt;
    const [l, b] = graden(this.p); this.hoogte = s.vrij + this.aarde.grond(l, b); this.vrij = s.vrij; if (s.t > 0.7 && (s.t > 6 || (this.aarde.kentGrond(l, b) && m.scherp > m.bladen * 0.45))) { this.$('.wolk').classList.remove('dicht'); this.sprong = null; }
  }

  /* ------------------------------------------------ vliegen */
  get plek(): [number, number] { return graden(this.p); }
  /** Koers in radialen vanaf het noorden, met de klok mee. */
  get koers() { const o = eenheid(kruis([0, 0, 1], this.p)), n = kruis(this.p, o); return Math.atan2(punt(this.f, o), punt(this.f, n)); }
  private stuur(): [number, number] {
    let [x, y] = this.in; for (const t of this.toetsen) { const d = TOETS[t]; if (d) { x += d[0]; y += d[1]; } } return [klem(x, -1, 1), klem(y, -1, 1)];
  }
  private vlieg(dt: number) {
    const [x, y] = this.stuur(), w = (s: number) => 1 - Math.exp(-dt * s); if (this.toetsen.has('KeyE')) this.zetGas(this.gas + dt * 0.6); if (this.toetsen.has('KeyQ')) this.zetGas(this.gas - dt * 0.6);
    // grond onder en vlak voor het toestel
    let g = 0, dak = 0; for (const t of [0, 0.6, 1.2, 1.9]) { const q = graden(eenheid(som(this.p, 1, this.f, t * Math.max(0.05, this.snelheid) / R))), h = this.aarde.grond(...q); g = Math.max(g, h); dak = Math.max(dak, h + this.aarde.gebouwen.dak(...q)); }
    const hier = this.hoogte - g, boven = this.hoogte - Math.max(g, dak);
    this.vrij += (klem(hier, LAAGST, HOOGST) - this.vrij) * w(2.5);
    const laag = klem((LAAGST * 2.2 - boven) / LAAGST, 0, 1), hoog = klem((this.hoogte - HOOGST * 0.8) / (HOOGST * 0.2), 0, 1);
    let doel = y * (y > 0 ? 0.62 : 0.66); if (doel > 0) doel *= 1 - hoog; doel = doel < 0 ? doel * (1 - laag) : doel; if (boven < LAAGST) doel = Math.max(doel, klem((LAAGST - boven) / LAAGST, 0, 1) * 0.3);
    this.rol += (x * 0.95 - this.rol) * w(3.4); this.neus += (doel - this.neus) * w(2.8);
    this.snelheid += (this.vrij * 0.24 * 0.4 * 2 ** (this.gas * 3) - this.snelheid) * w(3);
    const h = this.rol * 0.8 * dt, zij = kruis(this.f, this.p); this.f = som(this.f, Math.cos(h), zij, Math.sin(h));
    const a = this.snelheid * Math.cos(this.neus) * dt / R, p = this.p; this.p = eenheid(som(p, Math.cos(a), this.f, Math.sin(a))); this.f = som(this.f, Math.cos(a), p, -Math.sin(a)); this.f = eenheid(som(this.f, 1, this.p, -punt(this.f, this.p)));
    this.hoogte = Math.min(HOOGST, this.hoogte + this.snelheid * 1.7 * Math.sin(this.neus) * dt);
    if (boven < LAAGST) this.hoogte += (LAAGST - boven) * w(3.2); this.hoogte = Math.max(this.hoogte, this.aarde.grond(...graden(this.p)) + 0.05);
  }
  private frame = (dt: number): boolean => {
    if (!this.loopt || document.hidden) return false; this.tijd += dt; if (this.sprong) this.springt(dt); else if (!this.zoek.open) this.vlieg(dt);
    const { W, H } = this.aarde, F = H / 2 / Math.tan((W < H ? 33 : 25) * Math.PI / 180), dip = Math.acos(R / (R + Math.max(0, this.hoogte)));
    const k = this.neus * 0.75 - 0.17 - dip * 0.8, rol = this.rol * (rustig() ? 0.15 : 0.5), kijk = som(this.f, Math.cos(k), this.p, Math.sin(k)), top = som(this.p, Math.cos(k), this.f, -Math.sin(k)), zij = kruis(this.f, this.p);
    const r = som(zij, Math.cos(rol), top, -Math.sin(rol)), op = som(top, Math.cos(rol), zij, Math.sin(rol)), a = R + this.hoogte;
    const oost = eenheid(kruis([0, 0, 1], this.p)), noord = kruis(this.p, oost), zon = eenheid(som(som(oost, 0.75, noord, -0.45), 1, this.p, 0.55));
    // het vliegtuigje hangt voor de camera, helt iets verder dan de horizon en wiegt een beetje
    const wieg = rustig() ? 0 : Math.sin(this.tijd * 1.7) * 0.035 + Math.sin(this.tijd * 2.9) * 0.015, z = -(this.rol * 0.75 + wieg), x = this.neus * 0.55 + 0.42 + wieg * 0.6, y = -this.rol * 0.28, [cz, sz, cx, sx, cy, sy] = [Math.cos(z), Math.sin(z), Math.cos(x), Math.sin(x), Math.cos(y), Math.sin(y)];
    // eerst neus (x), dan opzij (y), dan hellen (z); per kolom
    const kol = (v: V3): number[] => { const a1 = [v[0], v[1] * cx - v[2] * sx, v[1] * sx + v[2] * cx], b1 = [a1[0] * cy + a1[2] * sy, a1[1], -a1[0] * sy + a1[2] * cy]; return [b1[0] * cz - b1[1] * sz, b1[0] * sz + b1[1] * cz, b1[2]]; };
    const ver = 6.6 * F / Math.min(W * 1.5, H * 0.95), beeld = W < H ? 0.16 : 0.2, licht = eenheid([punt(zon, r), punt(zon, op) + 0.35, -punt(zon, kijk) + 0.3]);
    this.aarde.teken({ oog: [this.p[0] * a, this.p[1] * a, this.p[2] * a], r, op, kijk, F, vrij: Math.max(0.08, this.vrij), zon }, { draai: new Float32Array([...kol([1, 0, 0]), ...kol([0, 1, 0]), ...kol([0, 0, 1])]), plek: [this.rol * 0.35, -beeld * H / F * ver + this.neus * 0.45 + wieg, -ver], licht });
    if ((this.hudKlok -= dt) < 0) { this.hudKlok = 0.2; this.meters(); }
    if (this.tijd > 9) this.uitlegWeg();
    this.traag = Math.max(0, this.traag + (dt > 0.024 ? 1 : -0.6)); if (this.traag > 40 && this.dpr > 1) { this.traag = 0; this.dpr = Math.max(1, this.dpr * 0.8); this.aarde.maat(this.dpr); this.aarde.gebouwen.bereik = Math.max(2.2, this.aarde.gebouwen.bereik * 0.85); }
    return true;
  };
  private meters() {
    const zet = (e: HTMLElement, t: string) => { if (e.textContent !== t) e.textContent = t; }, rond = (v: number) => { const m = 10 ** Math.max(1, Math.floor(Math.log10(Math.max(1, v))) - 1); return Math.round(v / m) * m; }, m = this.hoogte / REK * 1000, k = (Math.round(this.koers * 180 / Math.PI) + 360) % 360;
    zet(this.$('[data-m=v]'), `${nf(rond(this.snelheid * 3600))} km/u`); zet(this.$('[data-m=h]'), m < 995 ? `${nf(Math.round(m / 10) * 10)} m` : m < 9950 ? `${nf(Math.round(m / 50) * 50)} m` : `${nf(m / 1000)} km`); zet(this.$('[data-m=k]'), `${STREEK[Math.round(k / 45) % 8]} ${k}°`); zet(this.$('.waar'), this.thuis.waar(...this.plek));
    this.$('.pdok').hidden = !this.aarde.fotoInBeeld; const b = this.$('.bericht'), mis = this.aarde.missers > 8 || !navigator.onLine; if (b.hidden === mis) { b.hidden = !mis; b.textContent = mis ? 'De satellietbeelden komen niet binnen. Controleer je internet.' : ''; }
  }
  stop() { this.loopt = false; this.los.abort(); this.kijker.disconnect(); this.zoek.sluit(); this.aarde.sluit(); this.el.hidden = true; this.el.innerHTML = ''; }
}
