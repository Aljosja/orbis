import { KRUIS, melding } from './installeren';
const link = (u: string, t: string) => `<a href="${u}" target="_blank" rel="noopener">${t}</a>`;
export function overInhoud(thema: string) {
  const k = (w: string, t: string) => `<label><input type="radio" name="thema" value="${w}"${thema === w ? ' checked' : ''}>${t}</label>`;
  return `<button type="button" class="dicht" data-doe="dicht" aria-label="Sluiten">${KRUIS}</button>
<h2 id="over-titel"><img src="${import.meta.env.BASE_URL}icons/logo.svg" alt="" width="42" height="42">Wereldkaart</h2>
<p style="margin-top:8px">250 landen en gebieden als tegels op een bord. In 18 landen vallen ze bij het inzoomen uiteen in 361 staten, provincies en regio’s. De hele kaart werkt ook zonder internet; alleen vliegen niet.</p>
${melding()}
<h3>Weergave</h3><fieldset class="keuze" aria-label="Weergave">${k('auto', 'Automatisch')}${k('licht', 'Licht')}${k('donker', 'Donker')}</fieldset>
<h3>Bediening</h3><ul><li>Sleep met één vinger, knijp om te zoomen, dubbeltik om in te zoomen.</li><li>Draai met twee vingers, of schuif ze samen omhoog of omlaag om te kantelen.</li><li>Met de muis: het wiel zoomt, slepen met de rechterknop of met Ctrl draait en kantelt.</li><li>Met het toetsenbord: pijltjes, plus, min en Enter. Met / ga je naar het zoekveld.</li></ul>
<h3>Welke dag is het waar?</h3><p>De klokknop kleurt de kaart naar datum: goud is al in de nieuwste dag, paars nog niet. Hoe voller de kleur, hoe dichter bij middernacht. Strepen: de datumgrens loopt nu door dat land. Bij elk land staat hoelang het nog duurt (−) of hoelang het al zover is (+). De app rekent met de klok en de tijdzones van je apparaat.</p>
<h3>Vliegen</h3><p>Met de vliegknop vlieg je met een papieren vliegtuigje over satellietbeelden van de echte aarde. Je begint op de plek die je op de kaart bekijkt. Zet je duim ergens op het scherm om te sturen en schuif rechts het gas open. Hoe hoger je vliegt, hoe sneller je gaat. Vlieg je laag, dan komen de gebouwen omhoog; boven Nederland wordt de grond dan ook veel scherper. Neerstorten kan niet. Tik linksboven om meteen naar een andere stad of een ander land te gaan. De bergen en gebouwen zijn anderhalf keer zo hoog als in het echt, en alles gaat veel sneller. Vliegen heeft internet nodig en gebruikt veel data. EOX, Amazon, PDOK en OpenFreeMap, die de beelden en gebouwen leveren, zien daarbij je IP-adres en waar je vliegt.</p>
<h3>Oefenen</h3><p>Elk goed antwoord geeft een land een laag glazuur. Wat je fout had, komt vaker terug. Je voortgang staat alleen op dit apparaat.</p>
<h3>Betwiste gebieden</h3><p>De kaart volgt één regel: een gebied met een eigen ISO 3166-1-code krijgt een eigen tegel. Kosovo staat er ook apart op, met de voorlopige code XK. Gebieden zonder eigen code, zoals Somaliland, Noord-Cyprus en Transnistrië, horen bij het land waar de ISO ze onder laat vallen.</p>
<p>Betwiste grensgebieden staan bij het land dat ze bestuurt, behalve waar de Verenigde Naties dat uitdrukkelijk niet erkennen: de Krim staat bij Oekraïne, de Golan bij Syrië en Oost-Jeruzalem bij Palestina. Bij betwiste landen staat een korte toelichting. De kaart neemt geen standpunt in.</p>
<h3>Bronnen en licenties</h3><ul>
<li>Grenzen, deelgebieden, hun hoofdsteden en meren: ${link('https://www.naturalearthdata.com/', 'Natural Earth')} 5.1.2, publiek domein. De hoofdsteden zijn nagelopen en aangevuld. De oppervlakte van deelgebieden is op de kaart gemeten, met binnenwater, en dus een benadering.</li>
<li>Inwoners: ${link('https://data.worldbank.org/indicator/SP.POP.TOTL', 'Wereldbank, World Development Indicators')}, peiljaar 2025, CC BY 4.0, via ${link('https://datahub.io/core/population', 'DataHub')}. Voor 34 gebieden zonder cijfer van de Wereldbank: schattingen van Natural Earth uit 2011 tot en met 2021. Alle aantallen zijn afgerond.</li>
<li>Hoofdsteden, talen en munten: ${link('https://github.com/mledoze/countries', 'mledoze/countries')} 5.1, ${link('https://opendatacommons.org/licenses/odbl/1-0/', 'ODbL 1.0')}, nagelopen en aangepast in december 2026. Het samengestelde gegevensbestand valt daarom ook onder de ODbL.</li>
<li>Nederlandse namen: ${link('https://cldr.unicode.org/', 'Unicode CLDR')} 49, Unicode License v3.</li>
<li>Vlaggen: ${link('https://flagicons.lipis.dev/', 'flag-icons')} 7.9, MIT. Alle vlaggen staan in de verhouding 4:3; in het echt verschilt die per land.</li>
<li>Tijdzones: ${link('https://www.iana.org/time-zones', 'IANA tzdb')} 2026e, publiek domein. Uithoeken met een paar duizend inwoners en een eigen tijd zijn weggelaten.</li>
<li>Satellietbeelden bij het vliegen: ${link('https://cloudless.eox.at', 'EOxCloudless')} van EOX IT Services GmbH (bevat bewerkte Copernicus Sentinel-gegevens 2016 en 2017), ${link('https://creativecommons.org/licenses/by/4.0/', 'CC BY 4.0')}. De kleuren zijn lichter gemaakt.</li>
<li>Luchtfoto’s van Nederland bij het vliegen: ${link('https://www.beeldmateriaal.nl', 'Beeldmateriaal Nederland')} via ${link('https://www.pdok.nl', 'PDOK')}, ${link('https://creativecommons.org/licenses/by/4.0/', 'CC BY 4.0')}. De kleuren zijn licht aangepast.</li>
<li>Gebouwen bij het vliegen: ${link('https://openfreemap.org', 'OpenFreeMap')} © ${link('https://www.openmaptiles.org/', 'OpenMapTiles')}, gegevens van ${link('https://www.openstreetmap.org/copyright', 'OpenStreetMap')}, ODbL 1.0. De hoogte is vaak een schatting en de ramen zijn verzonnen.</li>
<li>Steden bij het vliegen: ${link('https://www.geonames.org/', 'GeoNames')}, ${link('https://creativecommons.org/licenses/by/4.0/', 'CC BY 4.0')}, met Nederlandse namen van Natural Earth. Selectie en namen zijn aangepast.</li>
<li>Hoogte bij het vliegen: ${link('https://registry.opendata.aws/terrain-tiles', 'Terrain Tiles')} van Mapzen. De verplichte vermeldingen per bron staan in licenties.txt.</li>
<li>Letter: ${link('https://github.com/Familjen/Familjen-Grotesk', 'Familjen Grotesk')}, SIL Open Font License 1.1.</li>
<li>Driehoeken: ${link('https://github.com/mapbox/earcut', 'earcut')}, ISC.</li></ul>
<p>De volledige licentieteksten van vlaggen, letter en overige onderdelen staan in <a href="${import.meta.env.BASE_URL}licenties.txt" target="_blank">licenties.txt</a>.</p>
<p>Projectie: Equal Earth. Landen staan in de juiste verhouding qua oppervlak. Broncode: ${link('https://github.com/Aljosja/orbis', 'github.com/Aljosja/orbis')}.</p>`;
}
