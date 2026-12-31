// Kleuren van de kaart. Zes gedempte glazuren, zodat de kobaltblauwe keuze en de vlaggen eruit springen.
type K = [number, number, number];
const h = (s: string): K => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16) / 255) as K;
const maak = (o: Record<string, string>, tinten: string[]) => ({ ...Object.fromEntries(Object.entries(o).map(([k, v]) => [k, h(v)])), tinten: tinten.map(h) }) as Record<Naam, K> & { tinten: K[] };
export type Naam = 'tafel' | 'zee' | 'ondiep' | 'rand' | 'lijn' | 'accent' | 'meer' | 'inkt' | 'halo' | 'opAccent' | 'klei' | 'oudeDag' | 'nieuweDag';
export const LICHT = maak(
  { tafel: '#d9d5e3', zee: '#8fb9c9', ondiep: '#c4dfe0', rand: '#f3f4f7', lijn: '#7fabbd', accent: '#2a46d4', meer: '#a5cad4', inkt: '#1f1b3a', halo: '#ffffff', opAccent: '#ffffff', klei: '#e6dfd8', oudeDag: '#8478bd', nieuweDag: '#f2b22c' },
  ['#8dbb97', '#e5c069', '#e39c8b', '#ab9fd2', '#cfd68a', '#e8c9ab']);
export const DONKER = maak(
  { tafel: '#15121f', zee: '#1b2b46', ondiep: '#2d4c68', rand: '#3a3a58', lijn: '#27405c', accent: '#7f97ff', meer: '#25405c', inkt: '#f4f2ff', halo: '#191528', opAccent: '#10122b', klei: '#4d4857', oudeDag: '#6a5fa8', nieuweDag: '#d39a26' },
  ['#4c7a63', '#94793f', '#955a56', '#655b95', '#77803f', '#8b6a58']);
