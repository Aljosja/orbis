import { EIGEN_VLAG, isDeel, kaal, laadVlaggen, landen, opIso, tegels, vlag, type Land, type Tegel } from '../data';
import { Veer, rustig, wek } from '../veer';
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

/** Zoeken op naam, andere namen en hoofdstad, zonder op accenten te letten. */
export function vind(vraag: string, max = 8): { l: Tegel; bij: string; s: number }[] {
  const q = kaal(vraag); if (!q) return [];
  const uit: { l: Tegel; bij: string; s: number }[] = [];
  for (const l of tegels) {
    const n = kaal(l.n), a = kaal(l.a ?? ''), woord = (t: string) => t.startsWith(q) || t.includes(' ' + q), deel = isDeel(l), hoofd: [string, string?][] = isDeel(l) ? (l.h ? [[l.h]] : []) : (l as Land).h, stad = hoofd.find(([h]) => woord(kaal(h)));
    let s = n === q || l.i.toLowerCase() === q ? 0 : n.startsWith(q) ? 1 : woord(n) ? 2 : woord(a) ? 3 : stad ? 4 : q.length > 2 && n.includes(q) ? 5 : q.length > 2 && a.includes(q) ? 6 : -1;
    if (s === 3 && a.split(' ').includes(q)) s = 0.5;
    if (stad && kaal(stad[0]) === q && s > 1) s = 0.6;
    if (s >= 0) uit.push({ l, s: deel ? s + 0.25 : s, bij: isDeel(l) ? `${l.y} · ${landen[opIso.get(l.l)!].n}` : s === 4 || s === 0.6 ? `Hoofdstad: ${stad![0]}` : hoofd[0]?.[0] ?? (l as Land).r });
  }
  return uit.sort((a, b) => a.s - b.s || ((b.l as Land).p ?? 0) - ((a.l as Land).p ?? 0) || b.l.g - a.l.g).slice(0, max);
}

export function zoeken(kies: (iso: string) => void) {
  const q = document.querySelector<HTMLInputElement>('#q')!, lijst = document.querySelector<HTMLUListElement>('#treffers')!, wis = document.querySelector<HTMLButtonElement>('#wis')!;
  let nu: { l: Tegel; bij: string }[] = [], actief = 0; const v = new Veer(0, 17, 0.8, 0.002);
  const beeld = (dt: number) => { const b = v.stap(dt); lijst.style.transform = `translateY(${(1 - v.x) * -10}px) scale(${0.96 + 0.04 * v.x})`; lijst.style.opacity = String(Math.min(1, Math.max(0, v.x))); if (!b && v.x === 0) lijst.hidden = true; return b; };
  const open = (aan: boolean) => { q.setAttribute('aria-expanded', String(aan)); if (aan) lijst.hidden = false; else q.removeAttribute('aria-activedescendant'); v.doel = aan ? 1 : 0; if (rustig()) v.zet(v.doel); wek(beeld); };
  const markeer = () => { lijst.querySelectorAll('li[role=option]').forEach((li, i) => { li.setAttribute('aria-selected', String(i === actief)); if (i === actief) li.scrollIntoView({ block: 'nearest' }); }); if (nu.length) q.setAttribute('aria-activedescendant', 'optie-' + actief); };
  const teken = () => {
    wis.hidden = !q.value; if (!q.value.trim()) { open(false); nu = []; return; }
    nu = vind(q.value); actief = 0;
    lijst.innerHTML = nu.length ? nu.map(({ l, bij }, i) => { const u = vlag(isDeel(l) && !EIGEN_VLAG.has(l.i) ? l.l : l.i); return `<li role="option" id="optie-${i}" data-iso="${l.i}">${u ? `<img src="${u}" alt="">` : '<i></i>'}<span><b>${esc(l.n)}</b><small>${esc(bij)}</small></span></li>`; }).join('') : '<li class="leeg">Geen land gevonden. Controleer de spelling.</li>';
    markeer(); open(true);
  };
  const neem = (iso: string) => { q.value = ''; wis.hidden = true; open(false); q.blur(); kies(iso); };
  q.addEventListener('focus', () => { laadVlaggen().then(() => { if (q.value) teken(); }, () => {}); if (q.value) teken(); });
  q.addEventListener('input', teken);
  q.addEventListener('blur', () => setTimeout(() => { if (document.activeElement !== q) open(false); }, 120));
  q.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (nu.length) { actief = (actief + (e.key === 'ArrowDown' ? 1 : nu.length - 1)) % nu.length; markeer(); } }
    else if (e.key === 'Enter') { e.preventDefault(); if (nu[actief]) neem(nu[actief].l.i); }
    else if (e.key === 'Escape') { if (q.value) { e.stopPropagation(); q.value = ''; teken(); } else q.blur(); }
  });
  lijst.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse') e.preventDefault(); });
  lijst.addEventListener('click', (e) => { const li = (e.target as Element).closest<HTMLElement>('[data-iso]'); if (li) neem(li.dataset.iso!); });
  wis.addEventListener('click', () => { q.value = ''; teken(); q.focus(); });
  document.addEventListener('keydown', (e) => { if (e.key === '/' && document.activeElement !== q && !document.querySelector('dialog[open]')) { e.preventDefault(); q.focus(); } });
}
