// Vingers, muis, wiel en toetsen, vertaald naar de camera. Alles via Pointer Events.
import { Camera } from './camera';
type Punt = [number, number];
export interface Luister { /** licht op wat onder de vinger ligt en geeft dat land terug */ druk(p: Punt | null): number; tik(land: number): void; midden(): number; zweef(p: Punt | null, muis: boolean): void; wek(): void }

export function gebaren(el: HTMLElement, cam: Camera, op: Luister) {
  const vingers = new Map<number, Punt>();
  let w: Punt = [0, 0], begin: Punt = [0, 0], verplaatst = 0, meer = false, laatst = 0, ritme = 16, muisDraai = false, vuil = false;
  let twee = { afst: 1, hoek: 0, z: 0, b: 0, p: 0, y: 0, soort: '' as '' | 'kantel' | 'zoom', draait: false, dhoek: 0, a: [0, 0] as Punt, c: [0, 0] as Punt };
  let tikKlok = 0, wacht: { p: Punt; land: number } | null = null, gedrukt = -1;
  const plek = (e: PointerEvent | MouseEvent): Punt => { const r = el.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const midden = (): Punt => { let x = 0, y = 0; for (const p of vingers.values()) { x += p[0]; y += p[1]; } return [x / vingers.size, y / vingers.size]; };

  /** Nieuw nulpunt: bij elke vinger die erbij komt of weggaat, zodat er nooit iets verspringt. */
  function herijk() {
    const m = midden(); w = cam.grond(m[0], m[1]); begin = m;
    if (vingers.size >= 2) {
      const [a, c] = [...vingers.values()];
      twee = { afst: Math.max(20, Math.hypot(a[0] - c[0], a[1] - c[1])), hoek: Math.atan2(c[1] - a[1], c[0] - a[0]), z: cam.z.x, b: cam.b.x, p: cam.p.x, y: m[1], soort: '', draait: false, dhoek: 0, a: [...a], c: [...c] };
    } else { twee.b = cam.b.x; twee.p = cam.p.x; }
  }

  function verwerk() {
    if (!vuil || !vingers.size) return; vuil = false;
    const m = midden();
    if (vingers.size === 1) {
      if (muisDraai) { const [x, y] = [cam.x.x, cam.y.x]; cam.stuur(cam.scherm(x, y).slice(0, 2) as Punt, [x, y], undefined, twee.b + (m[0] - begin[0]) * 0.006, twee.p - (m[1] - begin[1]) * 0.005); }
      else if (verplaatst > 5) cam.stuur(m, w);
      return;
    }
    const [a, c] = [...vingers.values()], afst = Math.max(20, Math.hypot(a[0] - c[0], a[1] - c[1])), hoek = Math.atan2(c[1] - a[1], c[0] - a[0]);
    if (!twee.soort) {
      const da: Punt = [a[0] - twee.a[0], a[1] - twee.a[1]], dc: Punt = [c[0] - twee.c[0], c[1] - twee.c[1]];
      const verticaal = Math.min(Math.abs(da[1]), Math.abs(dc[1])) > 6 && da[1] * dc[1] > 0 && Math.abs(da[1]) > 1.6 * Math.abs(da[0]) && Math.abs(dc[1]) > 1.6 * Math.abs(dc[0]);
      if (verticaal && Math.abs(Math.sin(twee.hoek)) < 0.75) { twee.soort = 'kantel'; twee.y = m[1]; }
      else if (Math.abs(afst - twee.afst) > 9 || Math.abs(Math.sin(hoek - twee.hoek)) * afst > 14 || Math.hypot(m[0] - begin[0], m[1] - begin[1]) > 22) { twee.soort = 'zoom'; twee.afst = afst; twee.hoek = hoek; w = cam.grond(m[0], m[1]); }
      else return;
    }
    if (twee.soort === 'kantel') { cam.stuur([cam.W / 2, cam.H / 2], cam.grond(cam.W / 2, cam.H / 2), undefined, undefined, twee.p - (m[1] - twee.y) * 0.006); return; }
    let dh = Math.atan2(Math.sin(hoek - twee.hoek), Math.cos(hoek - twee.hoek));
    if (!twee.draait) { if (Math.abs(dh) > 0.12) { twee.draait = true; twee.dhoek = Math.sign(dh) * 0.12; } else dh = 0; }
    if (twee.draait) dh -= twee.dhoek;
    cam.stuur(m, w, twee.z + Math.log2(afst / twee.afst), twee.b + dh);
  }

  el.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button === 1) return;
    try { el.setPointerCapture(e.pointerId); } catch { /* synthetisch event */ }
    if (vingers.size >= 2) return;
    vingers.set(e.pointerId, plek(e)); laatst = e.timeStamp;
    muisDraai = e.pointerType === 'mouse' && (e.button === 2 || e.ctrlKey);
    if (vingers.size === 1) { verplaatst = 0; meer = muisDraai; } else meer = true;
    cam.grijp(); herijk(); op.wek();
    gedrukt = op.druk(meer ? null : plek(e)); if (e.pointerType === 'mouse') op.zweef(null, true);
  });
  el.addEventListener('pointermove', (e) => {
    const p = plek(e), v = vingers.get(e.pointerId);
    if (!v) { if (e.pointerType === 'mouse' && !vingers.size) op.zweef(p, true); return; }
    vingers.set(e.pointerId, p); ritme += (Math.min(120, e.timeStamp - laatst) - ritme) * 0.3; laatst = e.timeStamp; vuil = true;
    if (vingers.size === 1) { const d = Math.hypot(p[0] - begin[0], p[1] - begin[1]); if (d > verplaatst) { if (verplaatst <= 5 && d > 5) { w = cam.grond(p[0], p[1]); if (!muisDraai) op.druk(null); } verplaatst = d; } }
    op.wek();
  });
  const einde = (e: PointerEvent) => {
    if (!vingers.has(e.pointerId)) return;
    verwerk(); const p = plek(e); vingers.delete(e.pointerId);
    if (vingers.size) { herijk(); return; }
    cam.laatLos(e.timeStamp - laatst < Math.max(70, ritme * 2.5)); op.druk(null); op.wek();
    if (e.type === 'pointerup' && !meer && verplaatst <= (e.pointerType === 'mouse' ? 5 : 10)) tik(p);
  };
  el.addEventListener('pointerup', einde); el.addEventListener('pointercancel', einde);
  el.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse' && !vingers.size) op.zweef(null, true); });

  /** Een tik kiest het land dat bij het neerzetten oplichtte. Hij wacht heel even op een tweede tik; een tik ergens anders voert de eerste meteen uit. */
  function tik(p: Punt) {
    if (wacht) {
      clearTimeout(tikKlok); const q = wacht; wacht = null;
      if (Math.hypot(p[0] - q.p[0], p[1] - q.p[1]) < 36) { cam.zoomRond(p, 1.2); op.wek(); return; }
      op.tik(q.land);
    }
    const land = gedrukt; wacht = { p, land }; tikKlok = window.setTimeout(() => { wacht = null; op.tik(land); }, 210);
  }

  el.addEventListener('wheel', (e) => {
    e.preventDefault();
    const d = e.deltaY * (e.deltaMode === 1 ? 18 : e.deltaMode === 2 ? 300 : 1);
    cam.zoomRond(plek(e), -Math.max(-1.2, Math.min(1.2, d * (e.ctrlKey ? 0.012 : 0.0032)))); op.wek();
  }, { passive: false });
  el.addEventListener('contextmenu', (e) => e.preventDefault());
  // iOS Safari stuurt naast pointer events eigen gebaren; die mogen de pagina niet zoomen.
  for (const t of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(t, (e) => e.preventDefault(), { passive: false });
  el.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });

  el.addEventListener('keydown', (e) => {
    const s = 90 / cam.schaal, doel = (v: { x: number; doel: number }) => (cam.wijze === 'vlucht' ? v.doel : v.x), b = cam.b.x;
    const schuif = (x: number, y: number) => cam.vlieg(doel(cam.x) + (x * Math.cos(b) - y * Math.sin(b)) * s, doel(cam.y) + (x * Math.sin(b) + y * Math.cos(b)) * s, doel(cam.z));
    const m: Record<string, () => void> = {
      ArrowLeft: () => schuif(-1, 0), ArrowRight: () => schuif(1, 0), ArrowUp: () => schuif(0, 1), ArrowDown: () => schuif(0, -1),
      '+': () => cam.zoomRond([cam.W / 2, cam.H / 2], 0.7), '=': () => cam.zoomRond([cam.W / 2, cam.H / 2], 0.7), '-': () => cam.zoomRond([cam.W / 2, cam.H / 2], -0.7),
      Enter: () => op.tik(op.midden())
    };
    if (m[e.key] && !e.metaKey && !e.ctrlKey) { e.preventDefault(); m[e.key](); op.wek(); }
  });
  return { verwerk, get actief() { return vingers.size > 0; } };
}
