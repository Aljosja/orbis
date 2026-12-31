import './stijl.css';
import * as inst from './ui/installeren';
import { laadLanden, laadVlaggen, landen, opIso, tegels, type Tegel } from './data';
import { Kaart } from './kaart/kaart';
import { Paneel } from './ui/paneel';
import { zoeken } from './ui/zoek';
import { overInhoud } from './ui/over';
import { Oefenen } from './ui/oefenen';
import { ontdekt } from './leren';
import { Dagen } from './ui/dagen';

const $ = <T extends HTMLElement = HTMLElement>(s: string) => document.querySelector<T>(s)!;
const lees = (k: string) => { try { return localStorage.getItem('wereldkaart.' + k); } catch { return null; } };
const bewaar = (k: string, v: string | null) => { try { if (v === null) localStorage.removeItem('wereldkaart.' + k); else localStorage.setItem('wereldkaart.' + k, v); } catch { /* privévenster */ } };

let kaart: Kaart | null = null, huidig: string | null = null, oefenen: Oefenen | null = null;
const paneel = new Paneel($('#paneel')), knoppen = $('#knoppen');

/* ---------------------------------------------------------------- thema */
const donkerMq = matchMedia('(prefers-color-scheme: dark)');
const donker = () => { const t = document.documentElement.dataset.thema; return t ? t === 'donker' : donkerMq.matches; };
function thema(direct = false) { $<HTMLMetaElement>('meta[name=theme-color]').content = donker() ? '#15121f' : '#d9d5e3'; kaart?.zetThema(donker(), direct); }
donkerMq.addEventListener('change', () => thema());

/* ---------------------------------------------------------------- welke dag is het waar */
const dagen = new Dagen({ kaart: () => kaart, paneel, gekozen: () => huidig ? opIso.get(huidig)! : -1 });
async function toonDagen(aan: boolean) {
  if (aan === dagen.aan) return; if (aan) toonOntdekt(false);
  try { await dagen.zet(aan); } catch { toast('De tijdzones konden niet laden.'); return; }
  if (huidig) paneel.toon(tegels[opIso.get(huidig)!]); vrij();
}
$('#dagen').addEventListener('click', () => toonDagen(!dagen.aan));

/* ---------------------------------------------------------------- kiezen en route */
function vrij(direct = false) { const [l, b] = paneel.ruimte; kaart?.zetVrij(l, 0, dagen.hoogte || (l ? 0 : 66), b, direct); }
function kies(iso: string | null, vlieg = true) {
  if (iso === huidig) { if (iso && vlieg) kaart?.vliegNaar(opIso.get(iso)!); return; }
  huidig = iso; const nr = iso ? opIso.get(iso)! : -1;
  if (iso) paneel.toon(tegels[nr]); else paneel.sluit();
  document.title = iso ? `${tegels[nr].n} · Wereldkaart` : 'Wereldkaart';
  document.documentElement.toggleAttribute('data-paneel', !!iso); vrij(); kaart?.kies(nr, vlieg); installatie();
}
/**
 * Elk gekozen land krijgt een stap in de geschiedenis. Sluiten vervangt die stap door de kaart; staat daar al een
 * kaartstap voor ('dubbel'), dan gebruikt het volgende land hem opnieuw, zodat de terugknop nooit niets doet.
 */
interface Stap { viaKaart?: boolean; dubbel?: boolean; oefenen?: boolean }
const kaal = () => location.pathname + location.search;
function ga(iso: string | null) {
  if (iso === huidig) { kies(iso); return; }
  const s = (history.state ?? {}) as Stap;
  if (!iso) history.replaceState({ dubbel: !!s.viaKaart } satisfies Stap, '', kaal());
  else if (!huidig && s.dubbel) history.replaceState({ viaKaart: true } satisfies Stap, '', '#' + iso);
  else history.pushState({ viaKaart: !huidig } satisfies Stap, '', '#' + iso);
  kies(iso);
}
const uitHash = () => { const h = decodeURIComponent(location.hash.slice(1)).toUpperCase(); return opIso.has(h) ? h : null; };
addEventListener('popstate', () => { if (oefenen?.bezig && !(history.state as Stap | null)?.oefenen) klaar(); const i = uitHash(); if (i !== huidig) { kies(i); if (!i) kaart?.wereld(); } });
paneel.opSluit = () => ga(null); paneel.opLand = (iso) => ga(iso);
paneel.vorm = async (iso) => { if (!kaart) return ''; await kaart.laad(1).catch(() => {}); return kaart.omtrek(opIso.get(iso)!); };
paneel.opPlek = (z) => { knoppen.style.transform = `translate3d(0,${-Math.min(z, innerHeight - 260)}px,0)`; };
paneel.opDeel = async (l: Tegel) => {
  const url = location.origin + kaal() + '#' + l.i;
  try { if (navigator.share) await navigator.share({ title: l.n + ' op de Wereldkaart', url }); else { await navigator.clipboard.writeText(url); toast('Link gekopieerd.'); } } catch (e) { if ((e as Error).name !== 'AbortError') toast('Delen lukt niet in deze browser.'); }
};

/* ---------------------------------------------------------------- knoppen */
const kompas = $('#kompas');
$('#wereld').addEventListener('click', () => { if (oefenen?.bezig) { oefenen.overzicht(); return; } if (huidig) ga(null); vrij(); kaart?.wereld(); });
kompas.addEventListener('click', () => { if (!kaart) return; const c = kaart.cam, v = c.wijze === 'vlucht'; c.vlieg(v ? c.x.doel : c.x.x, v ? c.y.doel : c.y.x, v ? c.z.doel : c.z.x, 0, 0.6); kaart.wek(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && oefenen?.bezig) { einde(); return; } if (e.key === 'Escape' && huidig && !$<HTMLDialogElement>('#over').open) ga(null); });

const over = $<HTMLDialogElement>('#over');
const tekenOver = () => { over.innerHTML = overInhoud(document.documentElement.dataset.thema ?? 'auto'); };
$('#info').addEventListener('click', () => { tekenOver(); over.showModal(); over.scrollTop = 0; });
over.addEventListener('click', (e) => { const d = (e.target as Element).closest('[data-doe]')?.getAttribute('data-doe'); if (e.target === over || d === 'dicht') over.close(); if (d === 'installeer') inst.installeer(); });
over.addEventListener('change', (e) => { const w = (e.target as HTMLInputElement).value; if (w === 'auto') { delete document.documentElement.dataset.thema; bewaar('thema', null); } else { document.documentElement.dataset.thema = w; bewaar('thema', w); } thema(); });

/* ---------------------------------------------------------------- oefenen en de ontdekte wereld */
const wortel = document.documentElement, wereldPil = $('#ontdekt');
/** Klei voor alles wat je nog niet kent; blijft aan tot je hem uitzet. */
function toonOntdekt(aan: boolean) { wortel.toggleAttribute('data-ontdekt', aan); kaart?.zetKlei(aan); if (aan) { toonDagen(false); const [n, tot] = ontdekt(); wereldPil.querySelector('span')!.textContent = `Ontdekt: ${n} van ${tot}`; if (huidig) ga(null); vrij(); kaart?.wereld(); } }
/** Oefenen krijgt een eigen stap in de geschiedenis, zodat de terugknop de ronde sluit. */
const einde = () => { if ((history.state as Stap | null)?.oefenen) history.back(); else klaar(); };
function klaar() { oefenen!.stop(); wortel.removeAttribute('data-oefent'); vrij(); kaart?.wereld(); installatie(); }
$('#oefen').addEventListener('click', () => oefenen?.kiezen());
wereldPil.addEventListener('click', () => toonOntdekt(false));

/* ---------------------------------------------------------------- installeren: op het startscherm en in Over */
const kaartje = $('#installatie');
function installatie() { const h = !huidig && !oefenen?.bezig && !lees('installatie-weg') ? inst.melding(true) : ''; kaartje.hidden = !h; if (h) kaartje.innerHTML = h; }
kaartje.addEventListener('click', (e) => { const d = (e.target as Element).closest('[data-doe]')?.getAttribute('data-doe'); if (d === 'installeer') inst.installeer(); if (d === 'weg') { bewaar('installatie-weg', '1'); installatie(); } });
inst.bijVerandering(() => { installatie(); if (over.open) tekenOver(); });

let klok = 0;
function toast(tekst: string, knop?: string, actie?: () => void) {
  const t = $('#toast'); clearTimeout(klok); t.innerHTML = '<span></span>' + (knop ? '<button type="button"></button>' : ''); t.firstElementChild!.textContent = tekst; t.hidden = false;
  if (knop) { const b = t.querySelector('button')!; b.textContent = knop; b.onclick = () => { t.hidden = true; actie?.(); }; } else klok = window.setTimeout(() => { t.hidden = true; }, 3500);
}

/* ---------------------------------------------------------------- service worker: zelfde aanpak als Woordweb */
function serviceWorker() {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  const had = !!navigator.serviceWorker.controller, bied = (w: ServiceWorker) => toast('Er is een nieuwe versie.', 'Vernieuwen', () => w.postMessage('nu'));
  navigator.serviceWorker.register('sw.js').then((reg) => {
    if (reg.waiting && had) bied(reg.waiting);
    reg.addEventListener('updatefound', () => { const w = reg.installing; w?.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) bied(w); }); });
    setInterval(() => reg.update().catch(() => {}), 3600e3);
    navigator.serviceWorker.ready.then((r) => r.active?.postMessage('controleer'));
  }).catch(() => {});
  let bezig = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (had && !bezig) { bezig = true; location.reload(); } });
}

/* ---------------------------------------------------------------- start */
async function start() {
  serviceWorker(); installatie();
  await laadLanden(); zoeken((iso) => ga(iso));
  try {
    kaart = new Kaart($<HTMLCanvasElement>('#kaart'));
  } catch (e) { console.error(e); toast('Deze browser kan de kaart niet tekenen. Zoeken werkt wel.'); }
  if ((history.state as Stap | null)?.oefenen) history.replaceState(null, '', kaal());
  const iso = uitHash();
  if (location.hash && !iso) history.replaceState(null, '', kaal());
  oefenen = new Oefenen({
    kaart: () => kaart, lees, bewaar, ontdekt: toonOntdekt, einde,
    begin: () => { if (huidig) ga(null); toonOntdekt(false); toonDagen(false); wortel.setAttribute('data-oefent', ''); history.pushState({ oefenen: true } satisfies Stap, '', kaal()); installatie(); }
  });
  if (kaart) {
    oefenen.glazuur(true); const k = kaart; k.opKies = (i) => { if (oefenen!.bezig) { oefenen!.tik(i); return; } if (i || huidig) ga(i); };
    k.opFrame = () => { dagen.plaats(); const b = Math.atan2(Math.sin(k.cam.b.x), Math.cos(k.cam.b.x)), scheef = Math.abs(b) > 0.03 || k.cam.p.x < 0.25 || k.cam.p.x > 0.85; if (kompas.hidden === scheef) kompas.hidden = !scheef; if (scheef) (kompas.firstElementChild as SVGElement).style.transform = `rotate(${b}rad)`; };
    k.maat(); thema(true); vrij(true); k.wereld(true); k.wek();
    await Promise.all([k.laad(0), Promise.race([document.fonts.load('600 14px "Familjen Grotesk"', 'aāé'), new Promise((r) => setTimeout(r, 2500))]).catch(() => {})]);
    k.opening(); k.maakLabels();
  }
  if (iso) kies(iso); else kaart?.begin();
  (window as unknown as { wereldkaart: unknown }).wereldkaart = { kaart, dagen, paneel, landen, tegels, oefenen };
  document.documentElement.dataset.klaar = '1';
  // de rest pas als de kaart staat
  const later = window.requestIdleCallback ?? ((f: () => void) => setTimeout(f, 400));
  later(() => { laadVlaggen().catch(() => {}); });
}
start().catch((e) => { console.error(e); toast('De kaart kon niet laden. Open de app één keer met internet, daarna werkt hij offline.', 'Opnieuw', () => location.reload()); });
