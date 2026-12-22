// Oefenen: keuzescherm, vragen en uitslag. De kaart doet mee: hij wijst aan, vliegt naar het antwoord en krijgt glazuur.
import { delenVan, isDeel, landen, laadVlaggen, opIso, tegels, vlag, EIGEN_VLAG, type Tegel } from '../data';
import type { Kaart } from '../kaart/kaart';
import * as L from '../leren';
import { KRUIS } from './installeren';

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const VINK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5.5 12.5 4.2 4.2 8.8-9.2"/></svg>';
const VORMEN: [L.Vorm, string, string][] = [['vind', 'Vind het', 'Je krijgt een naam en tikt hem aan op de kaart.'], ['vlaggen', 'Kies de vlag', 'Welke van de vier vlaggen hoort erbij?'], ['herken', 'Herken de vlag', 'Van welk land is deze vlag?'], ['steden', 'Hoofdsteden', 'Kies de goede uit vier steden.']];
const NIVEAUS: [L.Niveau, string][] = [['bekend', 'Bekend'], ['alle', 'Alle landen'], ['alles', 'Ook gebieden']];
interface Keuze { vorm: L.Vorm; regio: string; niveau: L.Niveau }
interface Omgeving { kaart: () => Kaart | null; begin: () => void; einde: () => void; ontdekt: (aan: boolean) => void; bewaar: (k: string, v: string) => void; lees: (k: string) => string | null }

export class Oefenen {
  bezig = false;
  private k: Keuze = { vorm: 'vind', regio: 'europa', niveau: 'bekend' };
  private vragen: Tegel[] = []; private nr = 0; private open = false; private mis: Tegel[] = []; private voor = new Map<string, number>(); private klok = 0;
  private dialoog = document.querySelector<HTMLDialogElement>('#keuze')!; private el = document.querySelector<HTMLElement>('#quiz')!;
  private boven = this.el.querySelector<HTMLElement>('.vraag')!; private onder = this.el.querySelector<HTMLElement>('.antwoord')!;

  constructor(private o: Omgeving) {
    try { const b = JSON.parse(o.lees('oefenen') ?? '{}') as Partial<Keuze>; if (VORMEN.some(([v]) => v === b.vorm)) this.k.vorm = b.vorm!; if (NIVEAUS.some(([n]) => n === b.niveau)) this.k.niveau = b.niveau!; if (b.regio && (L.isRegio(b.regio) || delenVan.has(opIso.get(b.regio)!))) this.k.regio = b.regio; } catch { /* standaardkeuze */ }
    const d = this.dialoog;
    d.addEventListener('click', (e) => {
      const doe = (e.target as Element).closest('[data-doe]')?.getAttribute('data-doe');
      if (e.target === d || doe === 'dicht') d.close(); if (doe === 'start') { d.close(); this.start(); } if (doe === 'ontdekt') { d.close(); o.ontdekt(true); }
      if (doe === 'wis') { const b = (e.target as Element).closest('button')!; if (b.dataset.zeker) { L.wis(); this.glazuur(true); this.teken(); } else { b.dataset.zeker = '1'; b.textContent = 'Zeker weten? Tik nog een keer'; } }
    });
    d.addEventListener('change', (e) => { const i = e.target as HTMLInputElement; (this.k as unknown as Record<string, string>)[i.name] = i.value; o.bewaar('oefenen', JSON.stringify(this.k)); this.klopt(); });
    this.el.addEventListener('click', (e) => {
      const b = (e.target as Element).closest<HTMLElement>('[data-doe]'); if (!b) return;
      if (b.dataset.doe === 'stop') o.einde(); if (b.dataset.doe === 'weet') this.antwoord(null); if (b.dataset.doe === 'verder') this.verder(); if (b.dataset.doe === 'nog') this.start(); if (b.dataset.doe === 'kies') this.antwoord(b.dataset.iso!);
    });
    addEventListener('resize', () => { if (this.bezig) this.ruimte(); });
    laadVlaggen().catch(() => {});
  }

  /* ------------------------------------------------ keuzescherm */
  kiezen() { this.teken(); this.dialoog.showModal(); this.dialoog.scrollTop = 0; }
  private teken() {
    const { k } = this, [vol, tot, iets] = L.ontdekt(), radio = (naam: string, w: string, aan: boolean, t: string) => `<label><input type="radio" name="${naam}" value="${w}"${aan ? ' checked' : ''}>${t}</label>`;
    this.dialoog.innerHTML = `<button type="button" class="dicht" data-doe="dicht" aria-label="Sluiten">${KRUIS}</button><h2 id="keuze-titel">Oefenen</h2>
<div class="stand"><p><b>${vol} van ${tot} landen ontdekt</b>${iets > vol ? `, ${iets - vol} onderweg` : ''}</p><div class="meter"><i style="width:${100 * iets / tot}%"></i><i style="width:${100 * vol / tot}%"></i></div>
<p>Elk goed antwoord geeft een land een laag glazuur. Met drie lagen is het ontdekt, een fout haalt er een laag af.</p><button type="button" class="tekst" data-doe="ontdekt">Bekijk je ontdekte wereld</button></div>
<h3>Waar</h3><select name="regio" aria-label="Waar"><optgroup label="Landen">${Object.entries(L.REGIOS).map(([w, r]) => `<option value="${w}"${w === k.regio ? ' selected' : ''}>${r.naam}</option>`).join('')}</optgroup>
<optgroup label="Binnen een land">${[...delenVan].map(([l]) => landen[l]).sort((a, b) => a.n.localeCompare(b.n, 'nl')).map((l) => `<option value="${l.i}"${l.i === k.regio ? ' selected' : ''}>${esc(l.n)} (${delenVan.get(opIso.get(l.i)!)!.length})</option>`).join('')}</optgroup></select>
<h3>Wat</h3><fieldset class="vormen" aria-label="Wat">${VORMEN.map(([w, n, u]) => radio('vorm', w, w === k.vorm, `<b>${n}</b><small>${u}</small>`)).join('')}</fieldset>
<div class="niveau"><h3>Niveau</h3><fieldset class="keuze" aria-label="Niveau">${NIVEAUS.map(([w, n]) => radio('niveau', w, w === k.niveau, n)).join('')}</fieldset></div>
<button type="button" class="knop start" data-doe="start">Start</button>${L.iets() ? '<button type="button" class="tekst wis" data-doe="wis">Voortgang wissen</button>' : ''}`;
    this.klopt();
  }
  /** Binnen een land zijn er alleen plekken en hoofdsteden; het niveau vervalt daar. */
  private klopt() {
    const { k } = this, land = !L.isRegio(k.regio); if (land && (k.vorm === 'vlaggen' || k.vorm === 'herken')) k.vorm = 'vind';
    this.dialoog.querySelectorAll<HTMLInputElement>('[name=vorm]').forEach((i) => { i.disabled = land && (i.value === 'vlaggen' || i.value === 'herken'); i.checked = i.value === k.vorm; });
    this.dialoog.querySelector<HTMLElement>('.niveau')!.hidden = land;
  }

  /* ------------------------------------------------ ronde */
  start() {
    const { k } = this, kaart = this.o.kaart(); this.vragen = L.ronde(k.vorm, k.regio, k.niveau); if (!this.vragen.length) return;
    this.nr = 0; this.mis = []; this.voor = new Map(this.vragen.map((t) => [t.i, L.lagen(t.i)])); if (!this.bezig) { this.bezig = true; this.o.begin(); }
    this.el.hidden = false; this.el.className = ''; if (kaart) { kaart.zetKlei(false); kaart.zetDeling(L.isRegio(k.regio) ? 'uit' : opIso.get(k.regio)!); }
    this.vraag(true);
  }
  stop() {
    if (!this.bezig) return; this.bezig = this.open = false; clearTimeout(this.klok); this.el.hidden = true; const kaart = this.o.kaart();
    if (kaart) { kaart.zetGeheim(false); kaart.kies(-1); kaart.zetKlei(false); kaart.zetDeling('auto'); } this.glazuur();
  }
  overzicht() {
    const kaart = this.o.kaart(), { k } = this; if (!kaart) return;
    const om = (v: number[][]) => [Math.min(...v.map((b) => b[0])), Math.min(...v.map((b) => b[1])), Math.max(...v.map((b) => b[2])), Math.max(...v.map((b) => b[3]))];
    if (!L.isRegio(k.regio)) kaart.naarKader(tegels[opIso.get(k.regio)!].v); else if (k.regio === 'wereld') kaart.wereld(); else kaart.naarKader(om(L.REGIOS[k.regio].kader!.map((i) => tegels[opIso.get(i)!].v)));
  }
  private img(t: Tegel, alt = '') { const u = vlag(t.i); return `<img src="${u ?? ''}" alt="${alt}"${u ? '' : ' hidden'}>`; }
  private ruimte() { const k = this.o.kaart(), b = this.boven.hidden ? 0 : this.boven.getBoundingClientRect().bottom, h = innerHeight - this.onder.getBoundingClientRect().top; k?.zetVrij(0, 0, b, this.onder.childElementCount ? h : 0); document.documentElement.style.setProperty('--onder', (this.onder.childElementCount ? h : 0) + 'px'); }
  private kop(label: string, groot: string) {
    this.boven.hidden = false; this.boven.innerHTML = `<div class="gang"><ol aria-label="Vraag ${this.nr + 1} van ${this.vragen.length}">${this.vragen.map((t, i) => `<li class="${i < this.nr ? (this.mis.includes(t) ? 'fout' : 'goed') : i === this.nr ? 'nu' : ''}"></li>`).join('')}</ol><button type="button" data-doe="stop" aria-label="Stoppen met oefenen">${KRUIS}</button></div><p>${label}</p>${groot}`;
  }
  private vraag(eerste = false) {
    const t = this.vragen[this.nr], { k } = this, kaart = this.o.kaart(), n = `<h2 tabindex="-1">${esc(t.n)}</h2>`; this.open = true; kaart?.zetGeheim(true); kaart?.kies(-1);
    if (k.vorm === 'vind') { this.kop('Waar ligt', n); this.onder.innerHTML = '<button type="button" class="licht" data-doe="weet">Weet ik niet</button>'; }
    else {
      const o = L.opties(k.vorm, t, k.regio, k.niveau);
      if (k.vorm === 'herken') this.kop('Van welk land is deze vlag?', `<div class="grootvlag">${this.img(t, 'Vlag om te herkennen')}</div>`); else this.kop(k.vorm === 'steden' ? 'Wat is de hoofdstad van' : 'Welke vlag hoort bij', n);
      this.onder.innerHTML = `<div class="opties ${k.vorm}">${o.map((q, i) => `<button type="button" data-doe="kies" data-iso="${q.i}"${k.vorm === 'vlaggen' ? ` aria-label="Vlag ${i + 1}"` : ''}>${k.vorm === 'vlaggen' ? this.img(q) : esc(k.vorm === 'steden' ? L.stad(q)! : q.n)}</button>`).join('')}</div>`;
    }
    this.el.className = k.vorm; this.ruimte();
    if (k.vorm === 'vind' || k.vorm === 'herken') { if (eerste || (kaart && this.ver)) this.overzicht(); } else kaart?.kies(opIso.get(t.i)!);
    this.ver = false; this.boven.querySelector<HTMLElement>('h2')?.focus({ preventScroll: true });
  }
  private ver = false;
  /** Een tik op de kaart telt alleen bij 'Vind het'. */
  tik(iso: string | null) { if (this.open && this.k.vorm === 'vind' && iso && (L.isRegio(this.k.regio) || tegels[opIso.get(iso)!] && isDeel(tegels[opIso.get(iso)!]))) this.antwoord(iso); }
  private antwoord(iso: string | null) {
    if (!this.open) return; this.open = false; const t = this.vragen[this.nr], goed = iso === t.i, { k } = this, kaart = this.o.kaart(), nr = opIso.get(t.i)!;
    L.noteer(k.vorm, t.i, goed); if (!goed) this.mis.push(t); this.boven.querySelector('.nu')?.classList.add(goed ? 'goed' : 'fout');
    this.onder.querySelectorAll<HTMLButtonElement>('[data-iso]').forEach((b) => { b.disabled = true; if (b.dataset.iso === t.i) { b.classList.add('goed'); b.insertAdjacentHTML('beforeend', VINK); } else if (b.dataset.iso === iso) { b.classList.add('fout'); b.insertAdjacentHTML('beforeend', KRUIS); } });
    const ander = iso ? tegels[opIso.get(iso)!] : null, tekst = goed ? 'Goed!' : k.vorm === 'vind' ? (ander ? `Dat is ${ander.n}. ${t.n} ligt hier.` : `${t.n} ligt hier.`) : k.vorm === 'steden' ? `Het is ${L.stad(t)}.` : k.vorm === 'herken' ? `Dit is de vlag van ${t.n}.` : ander ? `Dat is de vlag van ${ander.n}.` : '';
    const balk = `<div class="terug ${goed ? 'goed' : 'fout'}"><p role="status">${goed ? VINK : ''}${esc(tekst)}</p><button type="button" class="knop" data-doe="verder">${this.nr + 1 < this.vragen.length ? 'Volgende' : 'Uitslag'}</button></div>`;
    if (k.vorm === 'vind') this.onder.innerHTML = balk; else this.onder.insertAdjacentHTML('beforeend', balk);
    this.ruimte(); kaart?.zetGeheim(false, true); this.ver = !goed || k.vorm === 'herken'; if (k.vorm === 'vind' || k.vorm === 'herken') kaart?.kies(nr, this.ver, 1.5);
    if (goed) this.klok = window.setTimeout(() => this.verder(), k.vorm === 'herken' ? 2600 : 2000); else this.onder.querySelector<HTMLElement>('.knop')?.focus({ preventScroll: true });
  }
  private verder() { clearTimeout(this.klok); if (this.open || !this.bezig) return; if (++this.nr < this.vragen.length) this.vraag(); else this.uitslag(); }

  private uitslag() {
    const n = this.vragen.length, goed = n - this.mis.length, kaart = this.o.kaart(), nieuw = this.vragen.filter((t) => L.lagen(t.i) === L.LAGEN && this.voor.get(t.i)! < L.LAGEN), meer = this.vragen.filter((t) => L.lagen(t.i) > this.voor.get(t.i)!).length;
    const plaatje = (t: Tegel) => (!isDeel(t) || EIGEN_VLAG.has(t.i) ? this.img(t) : '');
    this.el.className = 'uitslag'; this.boven.hidden = true; this.onder.innerHTML = `<div class="blad"><h2 tabindex="-1">${goed} van de ${n} goed</h2><p>${meer ? `${meer} ${meer === 1 ? 'tegel kreeg' : 'tegels kregen'} een nieuwe laag glazuur.` : goed ? 'Deze tegels waren al helemaal geglazuurd.' : 'De volgende ronde beginnen we met deze.'}${nieuw.length ? ` <b>Ontdekt: ${esc(nieuw.map((t) => t.n).join(', '))}.</b>` : ''}</p>
${this.mis.length ? `<h3>Nog eens bekijken</h3><ul>${this.mis.map((t) => `<li>${plaatje(t)}<span>${esc(t.n)}${this.k.vorm === 'steden' ? `<small>${esc(L.stad(t)!)}</small>` : ''}</span></li>`).join('')}</ul>` : ''}<div class="rij"><button type="button" class="knop" data-doe="nog">Nog een ronde</button><button type="button" class="licht" data-doe="stop">Klaar</button></div></div>`;
    if (kaart) { kaart.zetGeheim(false); kaart.kies(-1); kaart.zetKlei(true); } this.ruimte(); this.overzicht(); setTimeout(() => this.glazuur(), 900); this.onder.querySelector<HTMLElement>('h2')!.focus({ preventScroll: true });
  }
  /** Zet het glazuur op de kaart gelijk met wat er geleerd is. */
  glazuur(direct = false) { const k = this.o.kaart(); if (!k) return; tegels.forEach((t, i) => k.zetGlans(i, L.lagen(t.i) / L.LAGEN, direct)); k.wek(); }
}
