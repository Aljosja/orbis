// Eigen knop "Installeer als app", zelfde aanpak als in Charitas en Woordweb: het bericht van Chrome vroeg opvangen en
// de knop op het startscherm (hier: het wereldoverzicht) en in Over tonen. Chrome stuurt het bericht alleen als de app
// installeerbaar is en nog niet geïnstalleerd. iOS kent dat bericht niet; daar tonen we de stappen voor "Zet op beginscherm".
interface Installatie extends Event { prompt(): Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> }
let bericht: Installatie | null = null;
const luisteraars = new Set<() => void>();
const meld = () => luisteraars.forEach((l) => l());

addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); bericht = e as Installatie; meld(); });
addEventListener('appinstalled', () => { bericht = null; meld(); });

export const isApp = () => matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;
const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
/** 'knop' (Chrome, Edge, Android), 'ios' (uitleg) of null. */
export const manier = () => (isApp() ? null : bericht ? 'knop' : isIOS() ? 'ios' : null);
export const bijVerandering = (l: () => void) => luisteraars.add(l);
export async function installeer() {
  const b = bericht; if (!b) return;
  bericht = null; meld(); // een bericht werkt maar één keer; na een nee stuurt Chrome later vanzelf een nieuw
  await b.prompt(); await b.userChoice;
}
const DEEL = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V3.5M8 7l4-3.5L16 7M7 11H5.5v9h13v-9H17"/></svg>';
export const KRUIS = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m7 7 10 10M17 7 7 17"/></svg>';
export function melding(weg = false) {
  const m = manier(); if (!m) return '';
  return `<div class="melding"><b>Zet Wereldkaart op je beginscherm</b><p>Dan open je de kaart als app, ook zonder internet.</p>${m === 'knop'
    ? '<button type="button" class="knop" data-doe="installeer">Installeer als app</button>'
    : `<ol><li>Tik op Deel ${DEEL} in de balk van je browser.</li><li>Kies <strong>Zet op beginscherm</strong>.</li><li>Tik op <strong>Voeg toe</strong>.</li></ol>`}${weg ? `<button type="button" class="weg" data-doe="weg" aria-label="Melding sluiten">${KRUIS}</button>` : ''}</div>`;
}
