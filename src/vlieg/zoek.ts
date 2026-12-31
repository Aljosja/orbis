// Tijdens het vliegen naar een andere plek springen: een zoekvenster met steden, landen en deelgebieden.
import { EIGEN_VLAG, isDeel, kaal, laadVlaggen, landen, nf, opIso, vlag, type Land } from '../data';
import { vanKaart } from '../projectie';
import { vind } from '../ui/zoek';

export interface Doel { naam: string; lon: number; lat: number; /** doorsnede in km, of 0 voor een stad */ maat: number }
interface Stad { land: string; naam: string; lon: number; lat: number; /** duizend inwoners */ inw: number; k: string; ook: string[] }
interface Treffer { doel: Doel; naam: string; bij: string; land: string; s: number }
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const IDEE = ['NL:Amsterdam', 'US:New York', 'FR:Parijs', 'JP:Tokio', 'BR:Rio de Janeiro', 'ZA:Kaapstad', 'NP:Kathmandu', 'AE:Dubai'];
let steden: Stad[] = [], bezig: Promise<void> | null = null;
export const laadSteden = () => bezig ??= fetch(import.meta.env.BASE_URL + 'data/steden.json').then((r) => { if (!r.ok) throw new Error('steden ' + r.status); return r.json() as Promise<Record<string, string[]>>; })
  .then((j) => { steden = Object.entries(j).flatMap(([land, l]) => l.map((t) => { const [naam, lon, lat, inw, ook] = t.split('|'); return { land, naam, lon: +lon, lat: +lat, inw: +inw, k: kaal(naam), ook: ook ? ook.split(',').map(kaal) : [] }; })); }).catch((e) => { bezig = null; throw e; });

const landnaam = (iso: string) => landen[opIso.get(iso)!].n;
const stad = (s: Stad, score = 0): Treffer => ({ doel: { naam: s.naam, lon: s.lon, lat: s.lat, maat: 0 }, naam: s.naam, bij: `${landnaam(s.land)}${s.inw >= 1000 ? ` · ${nf(s.inw / 1000, 1)} miljoen inwoners` : ''}`, land: s.land, s: score });
/** Beste treffers eerst: hoe goed de naam past, en bij gelijke stand de grootste. */
export function zoekPlek(vraag: string, max = 8): Treffer[] {
  const q = kaal(vraag); if (!q) return IDEE.flatMap((i) => { const [l, n] = i.split(':'), s = steden.find((t) => t.land === l && t.naam === n); return s ? [stad(s)] : []; });
  const groot = (duizend: number) => Math.log10(1 + duizend) / 3, uit: Treffer[] = [];
  for (const { l, bij, s } of vind(vraag, 12)) {
    if (bij.startsWith('Hoofdstad:')) continue; const d = isDeel(l), [lon, lat] = vanKaart(...l.q[0]);
    uit.push({ doel: { naam: l.n, lon, lat, maat: Math.sqrt(l.g) * 63.7 }, naam: l.n, bij: d ? bij : `Land · ${(l as Land).r}`, land: d && !EIGEN_VLAG.has(l.i) ? l.l : l.i, s: s - groot(d ? 300 : (l as Land).p / 1000) });
  }
  for (const c of steden) {
    const s = c.k === q ? 0 : c.ook.includes(q) ? 0.5 : c.k.startsWith(q) ? 1 : c.k.includes(' ' + q) ? 2 : c.ook.some((o) => o.startsWith(q)) ? 2.2 : -1; if (s >= 0) uit.push(stad(c, s - groot(c.inw)));
  }
  return uit.sort((a, b) => a.s - b.s).slice(0, max);
}

export class Zoekvenster {
  private el: HTMLDialogElement; private q: HTMLInputElement; private lijst: HTMLUListElement; private nu: Treffer[] = []; private actief = 0;
  constructor(ouder: HTMLElement, private waar: (lon: number, lat: number) => string, private kies: (d: Doel) => void, dicht: () => void) {
    ouder.insertAdjacentHTML('beforeend', `<dialog class="ganaar" aria-label="Vlieg naar een stad of land"><form><input type="text" inputmode="search" enterkeyhint="go" placeholder="Stad of land" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" role="combobox" aria-expanded="true" aria-controls="plekken" aria-autocomplete="list" aria-label="Stad of land"><button type="button" aria-label="Sluiten"><svg viewBox="0 0 24 24"><path d="m7 7 10 10M17 7 7 17"/></svg></button></form><ul id="plekken" role="listbox" aria-label="Plekken"></ul></dialog>`);
    const el = this.el = ouder.lastElementChild as HTMLDialogElement, q = this.q = el.querySelector('input')!; this.lijst = el.querySelector('ul')!;
    el.addEventListener('close', dicht); el.addEventListener('click', (e) => { if (e.target === el || (e.target as Element).closest('button')) el.close(); });
    q.addEventListener('input', () => { this.actief = 0; this.teken(); }); el.querySelector('form')!.addEventListener('submit', (e) => { e.preventDefault(); this.neem(this.actief); });
    // toetsen horen hier bij het typen, niet bij het sturen
    el.addEventListener('keydown', (e) => { e.stopPropagation(); if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && this.nu.length) { e.preventDefault(); this.actief = (this.actief + (e.key === 'ArrowDown' ? 1 : this.nu.length - 1)) % this.nu.length; this.markeer(); } });
    this.lijst.addEventListener('click', (e) => { const li = (e.target as Element).closest<HTMLElement>('li[data-nr]'); if (li) this.neem(+li.dataset.nr!); });
    for (const t of ['resize', 'scroll'] as const) visualViewport?.addEventListener(t, this.pas);
  }
  get open() { return this.el.open; }
  /** Boven het schermtoetsenbord blijven. */
  private pas = () => { this.el.style.setProperty('--hoog', `${visualViewport?.height ?? innerHeight}px`); };
  toon() { if (this.el.open) return; this.q.value = ''; this.actief = 0; this.pas(); this.el.showModal(); this.q.focus(); this.teken(); laadSteden().then(() => this.teken(), () => {}); laadVlaggen().then(() => this.teken(), () => {}); }
  private neem(i: number) { const t = this.nu[i]; if (!t) return; this.el.close(); this.kies(t.doel); }
  private markeer() { this.lijst.querySelectorAll('li[data-nr]').forEach((li, i) => { li.setAttribute('aria-selected', String(i === this.actief)); if (i === this.actief) li.scrollIntoView({ block: 'nearest' }); }); this.q.setAttribute('aria-activedescendant', 'plek-' + this.actief); }
  private teken() {
    if (!this.el.open) return; this.nu = zoekPlek(this.q.value);
    // met de provincie of staat erbij, want er zijn veel plaatsen met dezelfde naam
    for (const t of this.nu) if (!t.doel.maat) { const w = this.waar(t.doel.lon, t.doel.lat); if (w.startsWith(landnaam(t.land) + ', ')) t.bij = w; }
    this.lijst.innerHTML = this.nu.length ? this.nu.map((t, i) => { const v = vlag(t.land); return `<li role="option" id="plek-${i}" data-nr="${i}">${v ? `<img src="${v}" alt="">` : '<i></i>'}<span><b>${esc(t.naam)}</b><small>${esc(t.bij)}</small></span></li>`; }).join('') : `<li class="leeg">${this.q.value.trim() ? 'Niet gevonden. Kleine plaatsen buiten Nederland en België staan er vaak niet bij.' : 'De lijst laadt…'}</li>`;
    this.markeer();
  }
  sluit() { for (const t of ['resize', 'scroll'] as const) visualViewport?.removeEventListener(t, this.pas); }
}
