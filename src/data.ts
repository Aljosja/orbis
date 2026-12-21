export interface Land {
  /** ISO 3166-1 alpha-2 */ i: string; /** naam */ n: string; /** zoektermen */ a?: string; /** status */ s?: string; /** regio */ r: string;
  /** hoofdsteden [naam, rol?] */ h: [string, string?][]; /** kopje daarboven */ c?: string; /** inwoners */ p: number; /** peiljaar */ j: number; /** 1 = Wereldbank */ b: number; /** geen vaste bevolking */ o?: number;
  /** talen */ t: string[]; /** munten [naam, symbool, code] */ m: [string, string, string][]; /** toelichting */ u?: string; /** tint */ k: number;
  /** camerakader */ v: [number, number, number, number]; /** oppervlak op de kaart */ g: number; /** ankerpunten */ q: [number, number][];
}
const basis = import.meta.env.BASE_URL;
export const landen: Land[] = [];
export const opIso = new Map<string, number>();
export async function laadLanden() {
  const r = await fetch(basis + 'data/landen.json');
  if (!r.ok) throw new Error('landen.json ' + r.status);
  landen.push(...(await r.json() as Land[]));
  landen.forEach((l, i) => opIso.set(l.i, i));
}
let vlaggen: Record<string, string> | null = null, bezig: Promise<void> | null = null;
export function laadVlaggen() {
  return bezig ??= fetch(basis + 'data/vlaggen.json').then((r) => { if (!r.ok) throw new Error('vlaggen ' + r.status); return r.json(); })
    .then((v) => { vlaggen = v; }).catch((e) => { bezig = null; throw e; });
}
const urls = new Map<string, string>();
/** Vlag als lokale URL, of null zolang het vlaggenbestand nog niet binnen is. */
export function vlag(iso: string): string | null {
  if (!vlaggen?.[iso]) return null;
  let u = urls.get(iso);
  if (!u) urls.set(iso, u = URL.createObjectURL(new Blob([vlaggen[iso]], { type: 'image/svg+xml' })));
  return u;
}

const nf = (n: number, d = 0) => n.toLocaleString('nl-NL', { minimumFractionDigits: 0, maximumFractionDigits: d });
export function inwoners(l: Land): string {
  const p = l.p;
  if (!p) return 'Onbewoond';
  if (l.o) return 'Geen vaste bewoners';
  if (p >= 999.5e6) return `≈ ${nf(p / 1e9, 2)} miljard`;
  if (p >= 999500) return `≈ ${nf(p / 1e6, p >= 99.95e6 ? 0 : 1)} miljoen`;
  return '≈ ' + nf(p >= 1e4 ? Math.round(p / 1e3) * 1e3 : p >= 1e3 ? Math.round(p / 100) * 100 : p >= 100 ? Math.round(p / 10) * 10 : p);
}
export const kaal = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
