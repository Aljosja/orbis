/** Alles wat een eigen tegel heeft: eerst de landen, daarna de deelgebieden. */
export interface Tegel {
  /** ISO 3166-1 alpha-2, of 3166-2 bij een deelgebied */ i: string; /** naam */ n: string; /** zoektermen */ a?: string; /** tint, of toonverschil bij een deelgebied */ k: number;
  /** camerakader */ v: [number, number, number, number]; /** oppervlak op de kaart */ g: number; /** ankerpunten */ q: [number, number][];
}
export interface Deel extends Tegel { /** land */ l: string; /** soort */ y: string; /** hoofdstad */ h?: string; /** km² */ w: number }
export interface Land extends Tegel {
  /** status */ s?: string; /** regio */ r: string;
  /** hoofdsteden [naam, rol?] */ h: [string, string?][]; /** kopje daarboven */ c?: string; /** inwoners */ p: number; /** peiljaar */ j: number; /** 1 = Wereldbank */ b: number; /** geen vaste bevolking */ o?: number;
  /** talen */ t: string[]; /** munten [naam, symbool, code] */ m: [string, string, string][]; /** toelichting */ u?: string;
}
const basis = import.meta.env.BASE_URL;
export const landen: Land[] = [];
export const tegels: Tegel[] = [];
export const opIso = new Map<string, number>();
/** Per tegel het nummer van het land waar hij bij hoort, of -1. */
export const ouder: number[] = [];
export const delenVan = new Map<number, number[]>();
/** Per land met deelgebieden: [omschrijving van het geheel, naam van één stuk]. */
export let soorten: Record<string, [string, string]> = {};
export const isDeel = (t: Tegel): t is Deel => 'l' in t;
/** Deelgebieden met een eigen vlag in het vlaggenbestand. */
export const EIGEN_VLAG = new Set(['GB-ENG', 'GB-SCT', 'GB-WLS', 'GB-NIR', 'ES-CT', 'ES-GA', 'ES-PV']);
export async function laadLanden() {
  const haal = async (n: string) => { const r = await fetch(`${basis}data/${n}.json`); if (!r.ok) throw new Error(`${n}.json ${r.status}`); return r.json(); };
  const [a, b] = await Promise.all([haal('landen') as Promise<Land[]>, haal('delen') as Promise<{ landen: typeof soorten; delen: Deel[] }>]);
  landen.push(...a); soorten = b.landen; tegels.push(...a, ...b.delen);
  tegels.forEach((t, i) => { opIso.set(t.i, i); if (!isDeel(t)) { ouder.push(-1); return; } const o = opIso.get(t.l)!; ouder.push(o); (delenVan.get(o) ?? delenVan.set(o, []).get(o)!).push(i); });
}
let vlaggen: Record<string, string> | null = null, bezig: Promise<void> | null = null;
export function laadVlaggen() {
  return bezig ??= fetch(basis + 'data/vlaggen.json').then((r) => { if (!r.ok) throw new Error('vlaggen ' + r.status); return r.json(); })
    .then((v) => { vlaggen = v; }).catch((e) => { bezig = null; throw e; });
}
/** De vlag als tekst, om gelijke vlaggen te herkennen. */
export const vlagTekst = (iso: string) => vlaggen?.[iso];
const urls = new Map<string, string>();
/** Vlag als lokale URL, of null zolang het vlaggenbestand nog niet binnen is. */
export function vlag(iso: string): string | null {
  if (!vlaggen?.[iso]) return null;
  let u = urls.get(iso);
  if (!u) urls.set(iso, u = URL.createObjectURL(new Blob([vlaggen[iso]], { type: 'image/svg+xml' })));
  return u;
}

export const nf = (n: number, d = 0) => n.toLocaleString('nl-NL', { minimumFractionDigits: 0, maximumFractionDigits: d });
export function inwoners(l: Land): string {
  const p = l.p;
  if (!p) return 'Onbewoond';
  if (l.o) return 'Geen vaste bewoners';
  if (p >= 999.5e6) return `≈ ${nf(p / 1e9, 2)} miljard`;
  if (p >= 999500) return `≈ ${nf(p / 1e6, p >= 99.95e6 ? 0 : 1)} miljoen`;
  return '≈ ' + nf(p >= 1e4 ? Math.round(p / 1e3) * 1e3 : p >= 1e3 ? Math.round(p / 100) * 100 : p >= 100 ? Math.round(p / 10) * 10 : p);
}
/** Oppervlakte uit de kaart zelf, afgerond op twee cijfers; heel kleine gebieden zijn daarvoor te grof getekend. */
export function oppervlakte(d: Deel): string | null { if (d.w < 100) return null; const m = 10 ** (Math.floor(Math.log10(d.w)) - 1); return `≈ ${nf(Math.round(d.w / m) * m)} km²`; }
export const kaal = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
