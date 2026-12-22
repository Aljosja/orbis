// Wat je al kent, en welke vragen daarbij passen. Alles blijft op het toestel (localStorage).
import { delenVan, isDeel, kaal, landen, opIso, tegels, vlagTekst, type Land, type Tegel } from './data';

export type Vorm = 'vind' | 'vlaggen' | 'herken' | 'steden';
export type Niveau = 'bekend' | 'alle' | 'alles';
export const RONDE = 10, LAGEN = 3;
const SLEUTEL = 'wereldkaart.geleerd';
/** Per vaardigheid (plek, vlag, stad) een stand van 0 tot 3. Fout doet een stap terug; -1 is nog nooit goed. */
const VAK: Record<Vorm, number> = { vind: 0, vlaggen: 1, herken: 1, steden: 2 };
let stand: Record<string, number[]> = {};
try { const r = JSON.parse(localStorage.getItem(SLEUTEL) ?? '{}'); for (const [k, v] of Object.entries(r)) if (Array.isArray(v)) stand[k] = [0, 1, 2].map((i) => Math.max(-1, Math.min(3, Number(v[i]) || 0))); } catch { /* privévenster of kapotte gegevens: opnieuw beginnen */ }
const bewaar = () => { try { localStorage.setItem(SLEUTEL, JSON.stringify(stand)); } catch { /* dan alleen voor nu */ } };

/** Lagen glazuur: elk goed antwoord één, hooguit drie. */
export const lagen = (iso: string) => Math.min(LAGEN, (stand[iso] ?? []).reduce((s, v) => s + Math.max(0, v), 0));
export function noteer(vorm: Vorm, iso: string, goed: boolean) {
  const s = stand[iso] ??= [0, 0, 0], v = VAK[vorm]; s[v] = goed ? Math.min(3, Math.max(0, s[v]) + 1) : s[v] > 0 ? s[v] - 1 : -1; bewaar();
}
export const iets = () => Object.keys(stand).length > 0;
export function wis() { stand = {}; try { localStorage.removeItem(SLEUTEL); } catch { /* niets te wissen */ } }

/* ---------------------------------------------------------------- gebieden om uit te kiezen */
const OCEANIE = ['Oceanië', 'Melanesië', 'Micronesische eilanden', 'Polynesië'], NOORD = ['Noord-Amerika', 'Midden-Amerika', 'Caribisch gebied'];
export const REGIOS: Record<string, { naam: string; hoort: (l: Land) => boolean; /** landen die samen het kader bepalen */ kader?: string[] }> = {
  wereld: { naam: 'Hele wereld', hoort: () => true },
  europa: { naam: 'Europa', hoort: (l) => l.r.includes('Europa'), kader: ['IS', 'PT', 'FI', 'GR', 'UA'] },
  azie: { naam: 'Azië', hoort: (l) => l.r.includes('Azië'), kader: ['TR', 'JP', 'ID', 'MN', 'IN'] },
  afrika: { naam: 'Afrika', hoort: (l) => l.r.includes('Afrika'), kader: ['TN', 'ZA', 'SN', 'SO'] },
  noord: { naam: 'Noord- en Midden-Amerika', hoort: (l) => NOORD.includes(l.r), kader: ['US', 'CA', 'PA', 'BB'] },
  zuid: { naam: 'Zuid-Amerika', hoort: (l) => l.r === 'Zuid-Amerika', kader: ['CO', 'CL', 'BR', 'AR'] },
  oceanie: { naam: 'Oceanië', hoort: (l) => OCEANIE.includes(l.r), kader: ['AU', 'NZ', 'FJ', 'PG', 'WS'] }
};
const STAAT = ['Gedeeltelijk erkende staat', 'Waarnemersstaat bij de VN'];
/** De 193 VN-leden, plus Vaticaanstad, Palestina, Kosovo en Taiwan. */
export const telt = (l: Land) => !l.s || STAAT.includes(l.s) || l.i === 'TW';
const BEKEND = new Set(('NL BE DE FR GB IE ES PT IT CH AT DK NO SE FI IS PL CZ HU RO GR UA HR LU TR RU CN JP IN ID TH VN KR KP IR IQ IL SA PK AF PH MY MN KZ SY AE EG MA DZ TN LY ZA KE ET NG GH CD SD TZ MG SO NA ZW ML AO '
  + 'US CA MX CU JM HT DO GT PA CR NI BR AR CL PE CO VE BO EC UY PY SR AU NZ PG FJ SB WS TO VU').split(' '));
export const isRegio = (r: string) => r in REGIOS;

/** Alle tegels die bij deze keuze horen. */
export function groep(regio: string, niveau: Niveau): Tegel[] {
  if (!isRegio(regio)) return (delenVan.get(opIso.get(regio)!) ?? []).map((i) => tegels[i]);
  return landen.filter((l) => REGIOS[regio].hoort(l) && (niveau === 'bekend' ? BEKEND.has(l.i) : niveau === 'alle' ? telt(l) : !l.o && l.p > 0));
}
export const stad = (t: Tegel): string | null => { const s = isDeel(t) ? t.h ?? null : (t as Land).c && (t as Land).c !== 'Hoofdsteden' ? null : (t as Land).h[0]?.[0] ?? null; return s && kaal(s) !== kaal(t.n) ? s : null; };
const steden = (t: Tegel) => (isDeel(t) ? [t.h ?? ''] : (t as Land).h.map(([s]) => s));
const past = (vorm: Vorm, t: Tegel) => (vorm === 'steden' ? !!stad(t) : vorm === 'vind' || !isDeel(t));

const schud = <T>(a: T[]) => { for (let i = a.length; i-- > 1;) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
/** Een ronde: wat je fout had komt het vaakst terug, wat je goed kent het minst. */
export function ronde(vorm: Vorm, regio: string, niveau: Niveau): Tegel[] {
  const gewicht = (t: Tegel) => { const s = stand[t.i]?.[VAK[vorm]] ?? 0; return s < 0 ? 7 : [3, 2, 1, 0.4][s]; };
  return groep(regio, niveau).filter((t) => past(vorm, t)).map((t) => ({ t, r: Math.random() ** (1 / gewicht(t)) })).sort((a, b) => b.r - a.r).slice(0, RONDE).map((q) => q.t);
}
/** Vlaggen die op elkaar lijken, zodat de keuze soms echt lastig is. */
const LIJKT = ['TD RO MD AD', 'ID PL SG', 'MC PL', 'IE CI IT', 'NL LU HR PY', 'AU NZ FJ TV', 'NO IS DK FO', 'SN ML GN CM', 'SI SK RU RS HR', 'EC CO VE', 'IN NE', 'YE IQ SY EG SD', 'JO PS KW AE', 'HN SV NI GT AR', 'LV AT PE LB', 'CU PR', 'QA BH', 'SE FI NO', 'BE DE', 'TR TN', 'LR US MY', 'GH BO ET', 'BG HU IR TJ', 'EE BW', 'SL GA UZ'].map((r) => r.split(' '));
/** Vier antwoorden, waarvan één goed; bij voorkeur uit dezelfde buurt. */
export function opties(vorm: Vorm, t: Tegel, regio: string, niveau: Niveau): Tegel[] {
  const kan = (o: Tegel, gekozen: Tegel[]) => [t, ...gekozen].every((g) => g.i !== o.i && (vorm === 'steden' ? !steden(o).some((s) => steden(g).some((q) => kaal(s) === kaal(q))) : vlagTekst(o.i) !== vlagTekst(g.i))) && !(vorm !== 'steden' && 'ID MC'.includes(t.i) && 'ID MC'.includes(o.i));
  const buur = (o: Tegel) => (isDeel(o) ? 1 : (o as Land).r === (t as Land).r ? 1 : 0), basis = groep(regio, niveau).filter((o) => past(vorm, o));
  const rij = basis.map((o) => ({ o, r: Math.random() + buur(o) * 0.7 })).sort((a, b) => b.r - a.r).map((q) => q.o), uit: Tegel[] = [];
  if (vorm !== 'steden') for (const i of schud([...new Set(LIJKT.filter((r) => r.includes(t.i)).flat())])) { const o = tegels[opIso.get(i)!]; if (uit.length < 2 && kan(o, uit)) uit.push(o); }
  for (const o of [...rij, ...schud(landen.filter((l) => telt(l) && past(vorm, l)))]) { if (uit.length === 3) break; if (kan(o, uit)) uit.push(o); }
  return schud([t, ...uit]);
}
export const ontdekt = () => { const a = landen.filter(telt); return [a.filter((l) => lagen(l.i) === LAGEN).length, a.length, a.filter((l) => lagen(l.i) > 0).length] as const; };
