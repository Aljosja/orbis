# Plan: Wereldkaart

Een PWA met een tastbare 2,5D-wereldkaart: elk land is een tegel op een bord. Nederlands, offline, op GitHub Pages.

## Keuzes

| Onderwerp | Keuze | Waarom |
|---|---|---|
| Tekenen | Eigen, kleine WebGL2-renderer in TypeScript, geen three.js | Alle landen zitten in één vertexbuffer; de stand per land (hoogte, gloed, kleur) zit in een kleine textuur. Dat geeft een handvol draw calls en scheelt ruim 100 kB aan bibliotheek |
| Projectie | Equal Earth, middenmeridiaan 11° O | Oppervlaktegetrouw; de naad loopt door de Beringstraat, dus Rusland en Fiji blijven heel |
| Grenzen | Natural Earth 1:10m, ISO-variant, plus Kosovo | Eén consequente regel: ISO 3166-1 bepaalt wat een eigen tegel krijgt |
| Detailniveaus | Twee, beide vereenvoudigd uit dezelfde 10m-topologie | Overzicht laadt snel; detail komt pas bij inzoomen; geen spleten tussen buren |
| Landgegevens | world-countries + CLDR + Wereldbank + Natural Earth, met nagelopen correcties | De bronnen zijn op punten verouderd; correcties staan apart en zijn controleerbaar |
| Beweging | Eén veermodel voor camera, tegels, paneel en labels | Altijd te onderbreken met behoud van snelheid |
| Schaduw | Silhouetten naar een kleine buffer op kwart resolutie, vervaagd | Zacht, op elk zoomniveau, twee goedkope passes |
| Labels | Tekstatlas, één draw call | Geen DOM-werk tijdens slepen |
| Installeerknop | Aanpak van Charitas en Etymos | Event vroeg opvangen, kaartje op het startscherm en in Over; stappen voor iOS |
| Publiceren | GitHub Actions naar Pages vanaf `main` | Zelfde workflow als de andere repo's |

## Stappen

1. Datascript: grenzen, gegevens, vlaggen, controle en rapport.
2. Renderer, camera en gebaren.
3. Paneel, zoeken, routing, Over-scherm.
4. Logo, iconen, thema's.
5. Service worker, installeren, offline.
6. Playwright-tests, schermafbeeldingen beoordelen, prestaties meten.
7. Publiceren en de live site controleren.

## Uitbreiding: deelgebieden, oefenen, ontdekte wereld

- Deelgebieden zijn extra tegels in dezelfde topologie en buffers. Een land is dicht (één tegel) of open (zijn stukken), nooit allebei.
- Een tik kiest het land; is dat al gekozen of vult het het scherm, dan kiest een tik het stuk.
- Oefenen gebruikt dezelfde kaart met verborgen namen. De voortgang zit in `localStorage` en stuurt het glazuur per tegel.

## Uitbreiding: vliegen

- Los van de kaart: een eigen WebGL-scherm met een echte bol, want satelliettegels passen niet op de vlakke Equal Earth-kaart. De kaart staat ondertussen stil.
- Beelden: EOxCloudless 2016. De laag van 2017 dekt alleen Europa en omgeving; vanaf 2018 geldt een niet-commerciële licentie. Esri vraagt een account en Google rekent per gebruik.
- Ontspannen, geen simulator: snelheid groeit mee met de hoogte, loslaten trekt het toestel recht, neerstorten kan niet.
- Een tegel die nog laadt, toont een stuk van een grovere tegel. Zo is er nooit een gat.
- Niet gebouwd, op verzoek: opdrachten, sturen door te kantelen, geluid.
- Steden: gebouwen van OpenStreetMap, alleen binnen 4 km en in beeld, gemaakt in een web worker. Daken nemen de kleur van de foto over. Boven Nederland luchtfoto's van PDOK vanaf tegelniveau 14; de landgrens op de kaart bepaalt waar.
- Springen: 13.500 plaatsen in één bestand (200 kB gecomprimeerd), in Nederland vanaf 1000 inwoners. Na een sprong liggen er wolken voor het beeld tot de grond geladen is.
