# Wereldkaart

Een PWA met een tastbare 2,5D-wereldkaart. Sleep, knijp, draai en kantel; tik op een land voor vlag, hoofdstad, inwoners, talen en munt. Werkt na het eerste bezoek zonder internet, op het vliegen na.

- **Deelgebieden:** 18 landen vallen bij inzoomen of kiezen uiteen in 361 staten, provincies en regio's, met hoofdstad en oppervlakte.
- **Oefenen:** landen vinden, vlaggen en hoofdsteden, per werelddeel of binnen een land. Wat je fout had, komt vaker terug.
- **Ontdekte wereld:** elk goed antwoord geeft een land een laag glazuur; drie lagen is ontdekt. De voortgang staat alleen op het toestel.
- **Welke dag is het waar:** een laag die elke tegel kleurt naar de datum ter plaatse, met live aftellen tot middernacht.
- **Vliegen:** met een papieren vliegtuigje over satellietbeelden van de echte aarde, met bergen. Laag boven steden verschijnen 3D-gebouwen, en boven Nederland luchtfoto's van 25 cm per pixel. Sturen met je duim, de muis of het toetsenbord; linksboven spring je naar een andere stad of een ander land. Dit onderdeel heeft internet nodig.

**Live:** https://aljosja.github.io/orbis/

Installeren: kies **Installeer als app** op het startscherm van de app (Chrome, Edge, Android). Op een iPhone of iPad toont de app de stappen voor **Zet op beginscherm**.

## Ontwikkelen

```sh
npm ci
npm run dev        # ontwikkelserver
npm run build      # typecontrole, build en service worker, naar dist/
npm run preview    # dist/ op http://localhost:4173/orbis/
npm test           # Playwright-tests met aanraakgebaren (na de build); of één groep: npm test kiezen
node tests/vragen.mjs         # controle van de oefenvragen, zonder browser
node tests/prestaties.mjs 4   # framerate en JavaScript-tijd, CPU 4x vertraagd
npm run data       # gegevens opnieuw samenstellen
npm run zones      # tijdzones per tegel opnieuw samenstellen
npm run steden     # stedenlijst voor het vliegen opnieuw samenstellen
npm run icons      # app-iconen opnieuw tekenen
```

De tests en iconen gebruiken een Playwright die al op de machine staat. Elke push naar `main` publiceert via GitHub Actions.

## Hoe het werkt

- `scripts/build-data.mjs` haalt de bronnen met vaste versies op en maakt `public/data/`. Het controleert of elk gebied op de kaart gegevens en een vlag heeft en of er geen gaten of overlappen in de kaart zitten. Het resultaat staat in [`scripts/datarapport.md`](scripts/datarapport.md). Correcties staan apart in `scripts/correcties.mjs`, de deelgebieden in `scripts/delen.mjs`. Landen en deelgebieden delen één topologie, dus hun randen sluiten precies aan.
- `src/kaart/` is een kleine eigen WebGL2-renderer. Alle landen zitten in één buffer, de stand per land in een textuur. Een web worker bouwt de driehoeken. Het gedetailleerde niveau laadt pas bij inzoomen.
- `scripts/zones.mjs` koppelt tegels aan tijdzones (`public/data/zones.json`); `src/dagen.ts` rekent met `Intl` en `src/ui/dagen.ts` toont de daglaag.
- `src/vlieg/` is de vliegmodus, die pas laadt als je opstijgt. `aarde.ts` tekent een bol van satelliet- en hoogtetegels, elk zo fijn als de afstand vraagt; `gebouwen.ts` en `gebouwen.worker.ts` maken de gebouwen; `vlucht.ts` doet het vliegen, de bediening en de meters. `src/projectie.ts` rekent tussen graden en kaarteenheden.
- `src/leren.ts` kiest de vragen en houdt de voortgang bij; `src/ui/oefenen.ts` is het scherm daarvoor.
- `src/veer.ts` is het ene veermodel achter camera, tegels en paneel. Elk doel kan op elk moment veranderen, met behoud van plaats en snelheid.

## Betwiste gebieden

Een gebied met een eigen ISO 3166-1-code krijgt een eigen tegel (249), plus Kosovo met de voorlopige code XK. Gebieden zonder eigen code horen bij het land waar de ISO ze onder laat vallen. Betwiste grensgebieden staan bij het land dat ze bestuurt, behalve waar de VN dat uitdrukkelijk niet erkennen: de Krim staat bij Oekraïne, de Golan bij Syrië en Oost-Jeruzalem bij Palestina. De volledige lijst staat in het datarapport.

## Bronnen en licenties

| Onderdeel | Bron | Licentie |
|---|---|---|
| Grenzen, deelgebieden met hoofdsteden (aangevuld), meren | [Natural Earth](https://www.naturalearthdata.com/) 5.1.2, 1:10m | Publiek domein |
| Inwoners (216 gebieden, 2025) | [Wereldbank, WDI, SP.POP.TOTL](https://data.worldbank.org/indicator/SP.POP.TOTL) via [datasets/population](https://github.com/datasets/population) | CC BY 4.0 |
| Inwoners (34 gebieden, 2011-2021) | Natural Earth, POP_EST | Publiek domein |
| Hoofdsteden, talen, munten | [mledoze/countries](https://github.com/mledoze/countries) 5.1, met correcties | ODbL 1.0 |
| Nederlandse namen | [Unicode CLDR](https://cldr.unicode.org/) 49 | Unicode License v3 |
| Vlaggen | [flag-icons](https://github.com/lipis/flag-icons) 7.9 | MIT |
| Tijdzones per land | [IANA tzdb](https://www.iana.org/time-zones) 2026e, zone.tab | Publiek domein |
| Satellietbeelden bij het vliegen | [EOxCloudless](https://cloudless.eox.at) van EOX IT Services GmbH (bevat bewerkte Copernicus Sentinel-gegevens 2016 en 2017) | CC BY 4.0 |
| Luchtfoto's van Nederland bij het vliegen | [Beeldmateriaal Nederland](https://www.beeldmateriaal.nl) via [PDOK](https://www.pdok.nl) | CC BY 4.0 |
| Gebouwen bij het vliegen | [OpenFreeMap](https://openfreemap.org) © [OpenMapTiles](https://www.openmaptiles.org/), gegevens van [OpenStreetMap](https://www.openstreetmap.org/copyright) | ODbL 1.0 |
| Steden bij het vliegen | [GeoNames](https://www.geonames.org/) via [all-the-cities](https://github.com/zeke/all-the-cities) 3.1, Nederlandse namen van Natural Earth | CC BY 4.0 |
| Hoogte bij het vliegen | [Terrain Tiles](https://registry.opendata.aws/terrain-tiles) van Mapzen | Per bron, zie `public/licenties.txt` |
| Letter | [Familjen Grotesk](https://github.com/Familjen/Familjen-Grotesk) | SIL OFL 1.1 |
| Driehoeken | [earcut](https://github.com/mapbox/earcut) | ISC |

De eigen code valt onder de [MIT-licentie](LICENSE). Het samengestelde bestand `public/data/landen.json` is afgeleid van mledoze/countries en valt daarom onder de [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). De licentieteksten van meegeleverde onderdelen staan in `public/licenties.txt`.
