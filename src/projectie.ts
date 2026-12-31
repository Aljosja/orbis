// Equal Earth met middenmeridiaan 11° O, zoals scripts/build-data.mjs hem tekent: van graden naar kaarteenheden en terug.
const M = Math.sqrt(3) / 2, G = Math.PI / 180;
const hoogte = (t: number) => { const a = t * t, b = a ** 3; return t * (1.340264 - 0.081106 * a + b * (0.000893 + 0.003796 * a)); };
const helling = (t: number) => { const a = t * t, b = a ** 3; return 1.340264 - 0.243318 * a + b * (0.006251 + 0.034164 * a); };
const om = (l: number) => ((l + 180) % 360 + 360) % 360 - 180;
export function naarKaart(lon: number, lat: number): [number, number] {
  const t = Math.asin(M * Math.sin(lat * G)); return [100 * om(lon - 11) * G * Math.cos(t) / (M * helling(t)), 100 * hoogte(t)];
}
/** Punten buiten de wereld komen op de rand uit. */
export function vanKaart(x: number, y: number): [number, number] {
  let t = 0; const top = Math.PI / 3; for (let i = 0; i < 12; i++) t = Math.max(-top, Math.min(top, t - (hoogte(t) - y / 100) / helling(t)));
  const lon = Math.max(-180, Math.min(180, x / 100 * M * helling(t) / Math.cos(t) / G));
  return [om(lon + 11), Math.asin(Math.max(-1, Math.min(1, Math.sin(t) / M))) / G];
}
