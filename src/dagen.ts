// Welke dag is het waar? De verschuiving per tijdzone komt uit Intl op het toestel, dus zomertijd klopt en alles werkt offline.
export const DAG = 864e5, KWARTIER = 9e5;
interface Bestand { /** [IANA-naam, plaats, x, y] */ zones: [string, string, number, number][]; /** per ISO-code de zones; de eerste is die van de hoofdstad */ tegels: Record<string, (number | [number, string])[]> }
export interface Plaats { zone: number; naam: string; x: number; y: number }
/** 'inst' is het moment waarop de nieuwste datum hier begint of begon, 'wand' de plaatselijke tijd geschreven als UTC. */
export interface Stand { al: boolean; inst: number; wand: number }

let zones: Bestand['zones'] = [], tegels: Bestand['tegels'] = {}, laden: Promise<void> | null = null;
export function laadZones() {
  return laden ??= fetch(import.meta.env.BASE_URL + 'data/zones.json').then((r) => { if (!r.ok) throw new Error('zones ' + r.status); return r.json(); })
    .then((b: Bestand) => { zones = b.zones; tegels = b.tegels; }).catch((e) => { laden = null; throw e; });
}
/** Plaatsen met een eigen tijd in een land of deelgebied; deelgebieden zonder eigen regel volgen hun land. Leeg: geen eigen tijd. */
export function plaatsen(iso: string, land?: string): Plaats[] {
  return (tegels[iso] ?? (land ? tegels[land] : undefined) ?? []).map((q) => { const [n, eigen] = typeof q === 'number' ? [q] : q, z = zones[n]; return { zone: n, naam: eigen ?? z[1], x: z[2], y: z[3] }; });
}

const klokken = new Map<number, Intl.DateTimeFormat | null>(), cache = new Map<number, Map<number, number>>();
function vers(z: number, t: number): number {
  let f = klokken.get(z);
  if (f === undefined) { try { f = new Intl.DateTimeFormat('en-US', { timeZone: zones[z][0], hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' }); } catch { f = null; } klokken.set(z, f); }
  if (!f) return NaN; // een zone die dit toestel niet kent
  const d: Record<string, number> = {}; for (const p of f.formatToParts(t)) d[p.type] = +p.value;
  return Date.UTC(d.year, d.month - 1, d.day, d.hour, d.minute) - t;
}
/** Verschuiving ten opzichte van UTC in ms. Verandert alleen op een heel kwartier, dus per kwartier onthouden. */
export function verschuiving(z: number, t: number): number {
  const k = Math.floor(t / KWARTIER); let m = cache.get(z); if (!m) cache.set(z, m = new Map()); let v = m.get(k);
  if (v === undefined) { if (m.size > 200) m.clear(); m.set(k, v = vers(z, k * KWARTIER)); } return v;
}
export const eigen = (t: number) => -new Date(t).getTimezoneOffset() * 6e4;
/** De nieuwste datum die ergens op aarde al begonnen is, als UTC-middernacht. Springt elke dag om 10.00 uur UTC, als Kiritimati aan een nieuwe dag begint. */
export const nieuwste = (t: number) => Math.max(...zones.map((_, z) => { const v = verschuiving(z, t); return Number.isNaN(v) ? 0 : Math.floor((t + v) / DAG) * DAG; }));
export function stand(v: (t: number) => number, t: number, dag: number): Stand {
  const wand = t + v(t), inst = dag - v(dag - v(t)); return { al: wand >= dag, inst, wand };
}

const deel = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('nl-NL', { timeZone: 'UTC', ...o });
const KORT = deel({ day: 'numeric', month: 'long' }), JAAR = deel({ day: 'numeric', month: 'long', year: 'numeric' }), WEEK = deel({ weekday: 'long', day: 'numeric', month: 'long' }), UUR = deel({ hour: '2-digit', minute: '2-digit' });
/** Datum zonder weekdag; op nieuwjaarsdag met het jaar erbij. */
export const datum = (d: number) => { const n = new Date(d); return (n.getUTCDate() === 1 && !n.getUTCMonth() ? JAAR : KORT).format(d); };
export const weekdag = (d: number) => WEEK.format(d), uur = (d: number) => UUR.format(d);
const p2 = (n: number) => String(n).padStart(2, '0');
/** Resterende tijd rondt naar boven af en verstreken tijd naar beneden, zodat 00:00:00 precies op middernacht valt. */
const seconden = (ms: number) => ms > 0 ? Math.ceil(ms / 1000) : Math.floor(-ms / 1000);
export function lang(ms: number) { const s = seconden(ms); return `${p2(Math.floor(s / 3600))}:${p2(Math.floor(s / 60) % 60)}:${p2(s % 60)}`; }
/** Voor op de kaart: −2u01, of in het laatste en eerste uur −28:52. */
export function kort(ms: number) { const s = seconden(ms), t = ms > 0 ? '−' : '+'; return t + (s < 3600 ? `${Math.floor(s / 60)}:${p2(s % 60)}` : `${Math.floor(s / 3600)}u${p2(Math.floor(s / 60) % 60)}`); }
