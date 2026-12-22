// Deelgebieden: welke landen uiteenvallen, hoe de stukken heten en wat hun soort is (december 2026).
// Wie niet genoemd wordt, houdt de Nederlandse naam uit Natural Earth.

/** Per land: gewoon soort, meervoud voor het landpaneel, en uitzonderingen per code. 'regio' = departementen of provincies samenvoegen. */
export const LANDEN = {
  US: { soort: 'Staat', veel: '50 staten en Washington D.C.', een: 'staat', ander: { DC: 'Federaal district' } },
  GB: { soort: 'Land', veel: '4 landen', een: 'land' },
  NL: { soort: 'Provincie', veel: '12 provincies', een: 'provincie' },
  BE: { soort: 'Provincie', veel: '10 provincies en Brussel', een: 'provincie', ander: { BRU: 'Gewest' } },
  DE: { soort: 'Deelstaat', veel: '16 deelstaten', een: 'deelstaat' },
  FR: { soort: 'Regio', veel: '13 regio’s in Europa', een: 'regio', regio: true },
  ES: { soort: 'Autonome regio', veel: '17 regio’s en 2 autonome steden', een: 'regio', regio: true, ander: { CE: 'Autonome stad', ML: 'Autonome stad' } },
  IT: { soort: 'Regio', veel: '20 regio’s', een: 'regio', regio: true },
  CH: { soort: 'Kanton', veel: '26 kantons', een: 'kanton' },
  AT: { soort: 'Deelstaat', veel: '9 deelstaten', een: 'deelstaat' },
  CA: { soort: 'Provincie', veel: '10 provincies en 3 territoria', een: 'provincie', ander: { YT: 'Territorium', NT: 'Territorium', NU: 'Territorium' } },
  AU: { soort: 'Staat', veel: '6 staten en 2 territoria', een: 'staat', ander: { NT: 'Territorium', ACT: 'Territorium' } },
  BR: { soort: 'Staat', veel: '26 staten en het Federaal District', een: 'staat', ander: { DF: 'Federaal district' } },
  MX: { soort: 'Staat', veel: '31 staten en Mexico-Stad', een: 'staat', ander: { CMX: 'Hoofdstad' } },
  IN: { soort: 'Deelstaat', veel: '28 deelstaten en 8 unieterritoria', een: 'deelstaat', ander: Object.fromEntries(['LA', 'JK', 'DH', 'PY', 'LD', 'AN', 'DL', 'CH'].map((c) => [c, 'Unieterritorium'])) },
  CN: { soort: 'Provincie', veel: '31 provincies, regio’s en steden', een: 'provincie', ander: { XJ: 'Autonome regio', XZ: 'Autonome regio', NM: 'Autonome regio', GX: 'Autonome regio', NX: 'Autonome regio', BJ: 'Stadsprovincie', SH: 'Stadsprovincie', TJ: 'Stadsprovincie', CQ: 'Stadsprovincie' } },
  ZA: { soort: 'Provincie', veel: '9 provincies', een: 'provincie' },
  AR: { soort: 'Provincie', veel: '23 provincies en Buenos Aires', een: 'provincie', ander: { C: 'Autonome stad' } }
};
/** Aantal stukken dat er moet uitkomen. */
export const AANTAL = { US: 51, GB: 4, NL: 12, BE: 11, DE: 16, FR: 13, ES: 19, IT: 20, CH: 26, AT: 9, CA: 13, AU: 8, BR: 27, MX: 32, IN: 36, CN: 31, ZA: 9, AR: 24 };

/** Codes uit de bron die onder een andere tegel vallen, of (null) geen deel zijn van deze tegel. */
export const OVER = {
  'NL-BQ1': null, 'NL-BQ2': null, 'NL-BQ3': null, 'FR-GUF': null, 'FR-MTQ': null, 'FR-GUA': null, 'FR-LRE': null, 'FR-MAY': null,
  'AU-X02~': 'AU-NSW', 'AU-X03~': 'AU-TAS', 'AU-X04~': 'AU-NT', 'MX-DIF': 'MX-CMX', 'MX-X01~': null, 'CN-X01~': null,
  'ES-NA': 'ES-NC', 'ES-MU': 'ES-MC', 'ES-PM': 'ES-IB', 'ES-LO': 'ES-RI', 'IN-OR': 'IN-OD', 'IN-CT': 'IN-CG', 'IN-UT': 'IN-UK', 'IN-TG': 'IN-TS'
};

export const NAMEN = {
  'US-ND': 'North Dakota', 'GB-ENG': 'Engeland', 'GB-SCT': 'Schotland', 'GB-WLS': 'Wales', 'GB-NIR': 'Noord-Ierland',
  'BE-VAN': 'Antwerpen', 'BE-BRU': 'Brussel', 'BE-VLI': 'Limburg', 'BE-WLX': 'Luxemburg',
  'FR-HDF': 'Hauts-de-France', 'FR-GES': 'Grand Est', 'FR-PAC': 'Provence-Alpes-Côte d’Azur', 'FR-ARA': 'Auvergne-Rhône-Alpes', 'FR-NAQ': 'Nouvelle-Aquitaine', 'FR-OCC': 'Occitanië', 'FR-BFC': 'Bourgogne-Franche-Comté',
  'FR-PDL': 'Pays de la Loire', 'FR-BRE': 'Bretagne', 'FR-NOR': 'Normandië', 'FR-COR': 'Corsica', 'FR-CVL': 'Centre-Val de Loire', 'FR-IDF': 'Île-de-France',
  'ES-CE': 'Ceuta', 'ES-ML': 'Melilla', 'ES-NC': 'Navarra', 'ES-PV': 'Baskenland', 'ES-AR': 'Aragón', 'ES-CT': 'Catalonië', 'ES-EX': 'Extremadura', 'ES-AN': 'Andalusië', 'ES-GA': 'Galicië', 'ES-CL': 'Castilië en León', 'ES-VC': 'Valencia', 'ES-MC': 'Murcia',
  'ES-AS': 'Asturië', 'ES-CB': 'Cantabrië', 'ES-CN': 'Canarische Eilanden', 'ES-IB': 'Balearen', 'ES-RI': 'La Rioja', 'ES-CM': 'Castilië-La Mancha', 'ES-MD': 'Madrid',
  'IT-23': 'Valle d’Aosta', 'IT-21': 'Piëmont', 'IT-25': 'Lombardije', 'IT-32': 'Trentino-Zuid-Tirol', 'IT-42': 'Ligurië', 'IT-45': 'Emilia-Romagna', 'IT-57': 'Marche', 'IT-34': 'Veneto', 'IT-36': 'Friuli-Venezia Giulia', 'IT-65': 'Abruzzen',
  'IT-67': 'Molise', 'IT-75': 'Apulië', 'IT-77': 'Basilicata', 'IT-78': 'Calabrië', 'IT-72': 'Campanië', 'IT-62': 'Lazio', 'IT-52': 'Toscane', 'IT-82': 'Sicilië', 'IT-88': 'Sardinië', 'IT-55': 'Umbrië',
  'CH-JU': 'Jura', 'BR-DF': 'Federaal District', 'MX-COA': 'Coahuila', 'MX-VER': 'Veracruz', 'MX-MIC': 'Michoacán', 'MX-MEX': 'México (staat)', 'MX-CMX': 'Mexico-Stad',
  'CN-XJ': 'Xinjiang', 'CN-XZ': 'Tibet', 'AR-B': 'Buenos Aires (provincie)', 'AR-C': 'Buenos Aires (stad)', 'IN-LD': 'Lakshadweep'
};
/** Extra zoektermen. */
export const ALIAS = { 'NL-FR': 'Fryslân', 'NL-NB': 'Brabant', 'NL-ZH': 'Holland', 'NL-NH': 'Holland', 'CN-XJ': 'Sinkiang', 'US-DC': 'District of Columbia', 'IN-OD': 'Orissa', 'IT-32': 'Alto Adige', 'ES-CT': 'Catalunya', 'ES-PV': 'Euskadi', 'IN-LD': 'Laccadiven', 'GB-SCT': 'Scotland', 'GB-ENG': 'England' };

/** Hoofdplaats waar Natural Earth er geen, een verkeerde of een anderstalige geeft; null = niet tonen. */
export const HOOFD = {
  'NL-FL': 'Lelystad', 'NL-NH': 'Haarlem', 'BE-VBR': 'Leuven', 'BE-WBR': 'Waver',
  'FR-GES': 'Straatsburg', 'FR-ARA': 'Lyon', 'FR-BFC': 'Dijon', 'FR-BRE': 'Rennes', 'FR-COR': 'Ajaccio', 'FR-CVL': 'Orléans', 'FR-HDF': 'Rijsel', 'FR-NAQ': 'Bordeaux', 'FR-NOR': 'Rouen', 'FR-OCC': 'Toulouse', 'FR-PAC': 'Marseille', 'FR-PDL': 'Nantes',
  'ES-CN': 'Las Palmas en Santa Cruz de Tenerife', 'ES-IB': 'Palma', 'AT-3': 'Sankt Pölten', 'CA-ON': 'Toronto', 'CA-QC': 'Quebec (stad)',
  'IT-21': 'Turijn', 'IT-23': 'Aosta', 'IT-25': 'Milaan', 'IT-32': 'Trente', 'IT-34': 'Venetië', 'IT-36': 'Triëst', 'IT-42': 'Genua', 'IT-45': 'Bologna', 'IT-52': 'Florence', 'IT-55': 'Perugia', 'IT-57': 'Ancona', 'IT-65': 'L’Aquila', 'IT-67': 'Campobasso',
  'IT-72': 'Napels', 'IT-75': 'Bari', 'IT-77': 'Potenza', 'IT-78': 'Catanzaro', 'IT-82': 'Palermo', 'IT-88': 'Cagliari',
  'BR-MA': 'São Luís', 'BR-PR': 'Curitiba', 'BR-RJ': 'Rio de Janeiro', 'BR-DF': 'Brasília', 'CN-LN': 'Shenyang', 'CN-YN': 'Kunming',
  'IN-DH': 'Daman', 'IN-HR': 'Chandigarh', 'IN-PB': 'Chandigarh', 'IN-JK': 'Srinagar (zomer) en Jammu (winter)', 'IN-MH': 'Mumbai', 'IN-KA': 'Bengaluru', 'IN-KL': 'Thiruvananthapuram', 'IN-WB': 'Kolkata', 'IN-TS': 'Hyderabad',
  'ZA-EC': 'Bhisho', 'ZA-GT': 'Johannesburg', 'ZA-NW': 'Mahikeng', 'ZA-MP': 'Mbombela', 'AR-B': 'La Plata', 'AR-R': 'Viedma',
  // steden die zelf het deelgebied zijn
  'US-DC': null, 'BE-BRU': null, 'DE-BE': null, 'DE-HH': null, 'AT-9': null, 'ES-CE': null, 'ES-ML': null, 'CN-BJ': null, 'CN-SH': null, 'CN-TJ': null, 'CN-CQ': null, 'AR-C': null, 'MX-CMX': null, 'IN-CH': null
};
