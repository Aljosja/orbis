// Nagelopen correcties en Nederlandse namen bovenop world-countries en CLDR (december 2026).
// Alles wat hier niet staat, komt ongewijzigd uit de bron.

/** Landnamen waar CLDR een lange of afwijkende vorm geeft. */
export const NAMEN = {
  BS: "Bahama's", HK: 'Hongkong', MO: 'Macau', MM: 'Myanmar', PS: 'Palestina', IO: 'Brits Indische Oceaanterritorium',
  TF: 'Franse Zuidelijke Gebieden', SH: 'Sint-Helena, Ascension en Tristan da Cunha', NF: 'Norfolk', SX: 'Sint Maarten',
  UM: 'Kleine afgelegen eilanden van de VS', GS: 'Zuid-Georgia en de Zuidelijke Sandwicheilanden', HM: 'Heard en McDonaldeilanden',
  CD: 'Congo-Kinshasa', CG: 'Congo-Brazzaville', AX: 'Åland', SJ: 'Spitsbergen en Jan Mayen'
};

/** Extra zoektermen. */
export const ALIAS = {
  NL: 'Holland', GB: 'VK Engeland Schotland Wales Noord-Ierland Groot-Brittannië UK', US: 'VS Amerika USA', BY: 'Wit-Rusland', MM: 'Birma', SZ: 'Swaziland',
  CD: 'DRC Zaïre Democratische Republiek Congo', CG: 'Republiek Congo', PS: 'Palestijnse gebieden Gaza Westelijke Jordaanoever', CZ: 'Tsjechische Republiek', MK: 'Macedonië',
  TL: 'Timor-Leste', KP: 'Democratische Volksrepubliek Korea', KR: 'Republiek Korea', CV: 'Cabo Verde', CI: "Côte d'Ivoire", KY: 'Caymaneilanden Cayman', VA: 'Heilige Stoel',
  AE: 'VAE Dubai Emiraten', EH: 'West-Sahara Sahrawi', TR: 'Türkiye', BQ: 'Bonaire Sint Eustatius Saba BES', SJ: 'Svalbard', MD: 'Moldova', FM: 'Micronesië', MO: 'Macao', HK: 'Hong Kong',
  AX: 'Ålandseilanden', UA: 'Krim', SO: 'Somaliland', TW: 'Formosa', CN: 'Volksrepubliek China', GR: 'Hellas', ES: 'Canarische Eilanden Balearen', PT: 'Azoren Madeira', IN: 'Bharat',
  SH: 'Saint Helena', FK: 'Malvinas', LK: 'Ceylon', GL: 'Kalaallit Nunaat', NZ: 'Aotearoa', KM: 'Comoren', MF: 'Sint-Maarten', DE: 'Bondsrepubliek'
};

/** Hoofdsteden in het Nederlands. Een lijst van [naam, rol] als er meer zijn of als uitleg nodig is. */
export const HOOFDSTEDEN = {
  AF: 'Kabul', AG: "Saint John's", AM: 'Jerevan', AO: 'Luanda', AQ: null, AT: 'Wenen', AZ: 'Bakoe', BE: 'Brussel', BV: null, CC: 'West Island',
  BJ: [['Porto-Novo'], ['Cotonou', 'regeringszetel']],
  BO: [['Sucre', 'grondwettelijk'], ['La Paz', 'regeringszetel']],
  BQ: [['Kralendijk', 'Bonaire'], ['Oranjestad', 'Sint Eustatius'], ['The Bottom', 'Saba']],
  CH: 'Bern', CI: [['Yamoussoukro'], ['Abidjan', 'regeringszetel']], CN: 'Peking', CU: 'Havana', CY: 'Nicosia', CZ: 'Praag', DE: 'Berlijn', DK: 'Kopenhagen',
  DZ: 'Algiers', EG: 'Caïro', EH: 'El Aaiún', ET: 'Addis Abeba', FR: 'Parijs', GB: 'Londen', GE: 'Tbilisi', GG: 'Saint Peter Port', GQ: [['Ciudad de la Paz', 'officieel sinds 2026'], ['Malabo', 'regering verhuist nog']],
  GR: 'Athene', GS: 'King Edward Point', GT: 'Guatemala-Stad', GU: 'Hagåtña', HK: null, HM: null, HT: 'Port-au-Prince', HU: 'Boedapest', IL: [['Jeruzalem', 'status betwist']], IN: 'New Delhi', IO: null, IQ: 'Bagdad', IR: 'Teheran',
  IS: 'Reykjavik', IT: 'Rome', JP: 'Tokio', KI: 'Zuid-Tarawa', KW: 'Koeweit-Stad', KZ: 'Astana', LK: [['Sri Jayewardenepura Kotte', 'parlement'], ['Colombo', 'regering']], LU: 'Luxemburg', MO: null, MC: 'Monaco',
  MM: 'Naypyidaw', MN: 'Ulaanbaatar', MS: [['Plymouth', 'officieel, verlaten'], ['Brades', 'bestuur']], MX: 'Mexico-Stad', MY: [['Kuala Lumpur'], ['Putrajaya', 'regeringszetel']], NL: [['Amsterdam'], ['Den Haag', 'regeringszetel']],
  NR: 'Yaren', OM: 'Masqat', PA: 'Panama-Stad', PF: 'Papeete', PL: 'Warschau', PS: [['Oost-Jeruzalem', 'opgeëist'], ['Ramallah', 'bestuur']], PT: 'Lissabon', RO: 'Boekarest', RS: 'Belgrado', RU: 'Moskou', SA: 'Riyad',
  SD: 'Khartoem', SM: 'San Marino', SO: 'Mogadishu', SY: 'Damascus', SZ: [['Mbabane', 'bestuur'], ['Lobamba', 'koning en parlement']], TD: "N'Djamena", TF: null, TK: null, TM: 'Asjchabad', TN: 'Tunis', TW: 'Taipei', UA: 'Kyiv (Kiev)',
  UM: null, US: 'Washington D.C.', UZ: 'Tasjkent', VA: 'Vaticaanstad', XK: 'Pristina', YE: [['Sanaa'], ['Aden', 'tijdelijke regeringszetel']],
  ZA: [['Pretoria', 'regering'], ['Kaapstad', 'parlement'], ['Bloemfontein', 'rechterlijke macht']], TO: "Nuku'alofa", MV: 'Malé', KP: 'Pyongyang', BN: 'Bandar Seri Begawan', MD: 'Chisinau', LB: 'Beiroet', IM: 'Douglas', PW: 'Ngerulmud'
};

/** Kopje boven de plaatsen, als dat niet gewoon 'Hoofdstad' is. */
export const KOPJE = { ZA: 'Hoofdsteden', SZ: 'Hoofdsteden', LK: 'Hoofdsteden', BQ: 'Hoofdplaatsen', EH: 'Grootste stad', NR: 'Regeringszetel' };

/** Talen: officiële talen eerst, daarna veelgesproken talen waar de bron alleen de bestuurstaal noemt. */
export const TALEN = {
  AF: 'Dari, Pasjtoe, Oezbeeks, Turkmeens', AO: 'Portugees, Umbundu, Kimbundu, Kikongo', AT: 'Duits', AR: 'Spaans', AZ: 'Azerbeidzjaans', AQ: '', AE: 'Arabisch, Engels', AG: 'Engels, Antilliaans Creools', AW: 'Papiaments, Nederlands',
  BA: 'Bosnisch, Kroatisch, Servisch', BB: 'Engels, Bajan', BE: 'Nederlands, Frans, Duits', BF: 'Mooré, Dioula, Fula, Frans', BI: 'Kirundi, Frans, Engels', BJ: 'Frans, Fon, Yoruba', BN: 'Maleis, Engels', BO: 'Spaans, Quechua, Aymara, Guaraní', BQ: 'Nederlands, Papiaments, Engels', BS: 'Engels, Bahamaans Creools', BV: '',
  BW: 'Engels, Tswana', BY: 'Belarussisch, Russisch', BZ: 'Engels, Belizaans Creools, Spaans', CA: 'Engels, Frans', CC: 'Engels, Cocosmaleis', CD: 'Frans, Lingala, Kikongo, Swahili, Tshiluba', CF: 'Sango, Frans', CG: 'Frans, Lingala, Kituba', CH: 'Duits, Frans, Italiaans, Reto-Romaans', CI: 'Frans, Dioula, Baoulé',
  CK: 'Engels, Cookeilands Maori', CM: 'Frans, Engels, Kameroens Pidgin', CN: 'Chinees (Mandarijn)', CV: 'Portugees, Kaapverdisch Creools', CW: 'Papiaments, Nederlands, Engels', CX: 'Engels, Chinees, Maleis', CY: 'Grieks, Turks', CZ: 'Tsjechisch', DJ: 'Frans, Arabisch, Somalisch, Afar', DK: 'Deens', DM: 'Engels, Antilliaans Creools',
  DZ: 'Arabisch, Berbers (Tamazight), Frans', EG: 'Arabisch', EH: 'Arabisch (Hassaniya), Berbers, Spaans', ER: 'Tigrinya, Arabisch, Engels', ES: 'Spaans, Catalaans, Galicisch, Baskisch', ET: 'Amhaars, Oromo, Somalisch, Tigrinya, Afar', FI: 'Fins, Zweeds', FJ: 'Engels, Fijisch, Fijisch Hindi', FM: 'Engels, Chuukees, Pohnpeiaans, Yapees, Kosraeaans', FO: 'Faeröers, Deens',
  GA: 'Frans, Fang', GB: 'Engels, Welsh, Schots, Schots-Gaelisch', GF: 'Frans, Frans-Guyaans Creools', GG: 'Engels, Guernésiais', GH: 'Engels, Akan (Twi), Ewe, Ga', GL: 'Groenlands, Deens', GM: 'Engels, Mandinka, Fula, Wolof', GN: 'Frans, Fula, Malinké, Susu', GP: 'Frans, Antilliaans Creools', GQ: 'Spaans, Frans, Portugees, Fang', GS: 'Engels', GT: 'Spaans, Mayatalen', GU: 'Engels, Chamorro', GW: 'Portugees, Guinee-Bissaus Creools',
  GY: 'Engels, Guyaans Creools', HK: 'Chinees (Kantonees), Engels', HM: '', HN: 'Spaans', HT: 'Haïtiaans Creools, Frans', IE: 'Iers, Engels', IL: 'Hebreeuws, Arabisch', IN: 'Hindi, Engels, Bengaals, Marathi, Telugu, Tamil, en andere', IQ: 'Arabisch, Koerdisch', IR: 'Perzisch, Azerbeidzjaans, Koerdisch', ID: 'Indonesisch, Javaans, Soendanees', IT: 'Italiaans', JE: 'Engels, Jèrriais', JM: 'Engels, Jamaicaans Creools',
  KE: 'Swahili, Engels, Kikuyu', KG: 'Kirgizisch, Russisch', KH: 'Khmer', KI: 'Engels, Gilbertees', KM: 'Comorees, Arabisch, Frans', KZ: 'Kazachs, Russisch', LB: 'Arabisch, Frans', LC: 'Engels, Antilliaans Creools', LI: 'Duits', LR: 'Engels, Kpelle', LS: 'Sotho, Engels', LU: 'Luxemburgs, Frans, Duits', MA: 'Arabisch, Berbers (Tamazight), Frans', MC: 'Frans, Monegaskisch', MD: 'Roemeens, Russisch', ME: 'Montenegrijns, Servisch', MF: 'Frans, Engels', MG: 'Malagassisch, Frans', MK: 'Macedonisch, Albanees',
  ML: 'Bambara, Fula, Songhai, Frans', MO: 'Chinees (Kantonees), Portugees', MP: 'Engels, Chamorro, Carolinisch', MQ: 'Frans, Antilliaans Creools', MR: 'Arabisch, Fula, Soninke, Wolof', MU: 'Engels, Frans, Mauritiaans Creools', MW: 'Engels, Chichewa', MX: 'Spaans, Nahuatl, Mayatalen', MY: 'Maleis, Engels, Chinees, Tamil', MZ: 'Portugees, Makua, Tsonga', NA: 'Engels, Oshiwambo, Afrikaans, Duits, Khoekhoe, Herero', NC: 'Frans, Kanaktalen', NE: 'Hausa, Zarma, Frans, Engels', NF: 'Engels, Norfuk', NG: 'Engels, Hausa, Yoruba, Igbo', NL: 'Nederlands, Fries', NO: 'Noors, Samisch', NZ: 'Engels, Maori, Nieuw-Zeelandse Gebarentaal',
  PE: 'Spaans, Quechua, Aymara', PF: 'Frans, Tahitiaans', PG: 'Engels, Tok Pisin, Hiri Motu', PH: 'Filipijns, Engels', PK: 'Urdu, Engels, Punjabi, Pasjtoe, Sindhi', PN: 'Engels, Pitcairnees', PW: 'Palaus, Engels', PY: 'Spaans, Guaraní', RE: 'Frans, Réunions Creools', RU: 'Russisch', RW: 'Kinyarwanda, Engels, Frans, Swahili', SB: 'Engels, Pijin', SC: 'Seychels Creools, Engels, Frans', SD: 'Arabisch, Engels', SG: 'Engels, Maleis, Chinees (Mandarijn), Tamil', SJ: 'Noors, Russisch', SL: 'Engels, Krio, Mende, Temne', SN: 'Frans, Wolof', SO: 'Somalisch, Arabisch',
  SR: 'Nederlands, Sranantongo, Sarnami, Javaans', SS: 'Engels, Dinka, Nuer, Juba-Arabisch', ST: 'Portugees, Forro', SX: 'Nederlands, Engels', SZ: 'Swazi, Engels', TD: 'Frans, Arabisch', TF: 'Frans', TG: 'Frans, Ewe, Kabiyé', TJ: 'Tadzjieks, Russisch', TK: 'Tokelaus, Engels, Samoaans', TL: 'Tetun, Portugees', TM: 'Turkmeens', TN: 'Arabisch, Frans', TT: 'Engels, Trinidadiaans Creools', TW: 'Chinees (Mandarijn), Taiwanees, Hakka', TZ: 'Swahili, Engels', UG: 'Engels, Swahili, Luganda', UM: '', US: 'Engels, Spaans', UZ: 'Oezbeeks', VA: 'Italiaans, Latijn',
  VU: 'Bislama, Engels, Frans', WF: 'Frans, Wallisiaans, Futunaans', XK: 'Albanees, Servisch', YT: 'Frans, Shimaore, Kibushi', ZA: 'Zoeloe, Xhosa, Afrikaans, Engels, Noord-Sotho, Tswana, Sotho, Tsonga, Swazi, Venda, Zuid-Ndebele, Zuid-Afrikaanse Gebarentaal', ZM: 'Engels, Bemba, Nyanja, Tonga', ZW: 'Shona, Ndebele, Engels, dertien andere officiële talen',
  LK: 'Singalees, Tamil', KY: 'Engels', PS: 'Arabisch', TV: 'Tuvaluaans, Engels', NR: 'Nauruaans, Engels', NU: 'Niueaans, Engels', WS: 'Samoaans, Engels', AS: 'Samoaans, Engels', TO: 'Tongaans, Engels', MH: 'Marshallees, Engels', MT: 'Maltees, Engels', IO: 'Engels', LA: 'Laotiaans', PR: 'Spaans, Engels', IM: 'Engels, Manx-Gaelisch'
};

/** ISO 4217-codes waar de bron verouderd of onvolledig is. */
export const MUNTEN = {
  AQ: [], BG: ['EUR'], BN: ['BND'], BS: ['BSD'], BT: ['BTN', 'INR'], BV: [], CK: ['NZD'], CU: ['CUP'], CW: ['XCG'], SX: ['XCG'], EH: ['MAD'], FM: ['USD'], FO: ['DKK'], GG: ['GBP'], GS: ['GBP'], HM: [], IM: ['GBP'], IO: ['USD', 'GBP'],
  JE: ['GBP'], KH: ['KHR', 'USD'], KI: ['AUD'], LI: ['CHF'], PS: ['ILS', 'JOD', 'EGP'], SH: ['SHP', 'GBP'], SL: ['SLE'], TV: ['AUD'], UM: ['USD'], ZW: ['ZWG', 'USD', 'ZAR'], LB: ['LBP'], TF: ['EUR'], HT: ['HTG'], LR: ['LRD', 'USD']
};
/** Namen en symbolen die CLDR mist of onhandig weergeeft. */
export const MUNTNAMEN = {
  EUR: ['euro', '€'], XCG: ['Caribische gulden', 'Cg'], ZWG: ['Zimbabwe Gold', 'ZiG'], SLE: ['Sierra Leoonse leone', 'Le'], XOF: ['West-Afrikaanse CFA-frank', 'CFA'], XAF: ['Centraal-Afrikaanse CFA-frank', 'FCFA'], XPF: ['CFP-frank', '₣'], CHF: ['Zwitserse frank', 'Fr.'],
  AED: ['dirham van de Verenigde Arabische Emiraten', 'د.إ'], ALL: ['Albanese lek', 'L'], AWG: ['Arubaanse florin', 'Afl.'], BHD: ['Bahreinse dinar', 'BD'], BIF: ['Burundese frank', 'FBu'], BTN: ['Bhutaanse ngultrum', 'Nu.'], CDF: ['Congolese frank', 'FC'], CVE: ['Kaapverdische escudo', 'Esc'], DJF: ['Djiboutiaanse frank', 'Fdj'], DZD: ['Algerijnse dinar', 'DA'], ERN: ['Eritrese nakfa', 'Nfk'],
  ETB: ['Ethiopische birr', 'Br'], GMD: ['Gambiaanse dalasi', 'D'], HTG: ['Haïtiaanse gourde', 'G'], IQD: ['Iraakse dinar', 'ID'], IRR: ['Iraanse rial', '﷼'], JOD: ['Jordaanse dinar', 'JD'], KES: ['Keniaanse shilling', 'KSh'], KWD: ['Koeweitse dinar', 'KD'], LSL: ['Lesothaanse loti', 'L'], LYD: ['Libische dinar', 'LD'], MAD: ['Marokkaanse dirham', 'DH'], MDL: ['Moldavische leu', 'L'],
  MKD: ['Macedonische denar', 'den'], MOP: ['Macause pataca', 'MOP$'], MRU: ['Mauritaanse ouguiya', 'UM'], MVR: ['Maldivische rufiyaa', 'Rf'], MWK: ['Malawische kwacha', 'MK'], MZN: ['Mozambikaanse metical', 'MT'], OMR: ['Omaanse rial', 'RO'], PAB: ['Panamese balboa', 'B/.'], PEN: ['Peruaanse sol', 'S/'], PGK: ['kina', 'K'], QAR: ['Qatarese rial', 'QR'], RSD: ['Servische dinar', 'din.'], SAR: ['Saoedi-Arabische riyal', 'SR'],
  SCR: ['Seychelse roepie', 'SR'], SDG: ['Soedanees pond', 'LS'], SOS: ['Somalische shilling', 'Sh'], SZL: ['Swazische lilangeni', 'E'], TJS: ['Tadzjiekse somoni', 'SM'], TMT: ['Turkmeense manat', 'm'], TND: ['Tunesische dinar', 'DT'], TZS: ['Tanzaniaanse shilling', 'TSh'], UGX: ['Oegandese shilling', 'USh'], UZS: ['Oezbeekse sum', "so'm"], VES: ['Venezolaanse bolivar', 'Bs.'], VUV: ['Vanuatuaanse vatu', 'VT'],
  WST: ['Samoaanse tala', 'T'], YER: ['Jemenitische rial', '﷼'], KGS: ['Kirgizische som', 'сом'], BOB: ['boliviano', 'Bs'], CNY: ['yuan (renminbi)', '¥'], HNL: ['Hondurese lempira', 'L'], KMF: ['Comorese frank', 'FC']
};

/** Status van gebieden die geen algemeen erkende, onafhankelijke staat zijn. */
export const STATUS = {
  AI: 'Brits overzees gebied', BM: 'Brits overzees gebied', FK: 'Brits overzees gebied', GI: 'Brits overzees gebied', IO: 'Brits overzees gebied', KY: 'Brits overzees gebied', MS: 'Brits overzees gebied', PN: 'Brits overzees gebied', SH: 'Brits overzees gebied', TC: 'Brits overzees gebied', VG: 'Brits overzees gebied', GS: 'Brits overzees gebied',
  GG: 'Brits Kroonbezit', IM: 'Brits Kroonbezit', JE: 'Brits Kroonbezit', AW: 'Land in het Koninkrijk der Nederlanden', CW: 'Land in het Koninkrijk der Nederlanden', SX: 'Land in het Koninkrijk der Nederlanden', BQ: 'Bijzondere gemeenten van Nederland',
  GF: 'Overzees departement van Frankrijk', GP: 'Overzees departement van Frankrijk', MQ: 'Overzees departement van Frankrijk', RE: 'Overzees departement van Frankrijk', YT: 'Overzees departement van Frankrijk', BL: 'Overzees gebied van Frankrijk', MF: 'Overzees gebied van Frankrijk', NC: 'Overzees gebied van Frankrijk', PF: 'Overzees gebied van Frankrijk', PM: 'Overzees gebied van Frankrijk', TF: 'Overzees gebied van Frankrijk', WF: 'Overzees gebied van Frankrijk',
  AS: 'Gebied van de Verenigde Staten', GU: 'Gebied van de Verenigde Staten', MP: 'Gebied van de Verenigde Staten', PR: 'Gebied van de Verenigde Staten', UM: 'Gebied van de Verenigde Staten', VI: 'Gebied van de Verenigde Staten', FO: 'Autonoom gebied van Denemarken', GL: 'Autonoom gebied van Denemarken', AX: 'Autonoom gebied van Finland', SJ: 'Gebied van Noorwegen', BV: 'Gebied van Noorwegen',
  CC: 'Gebied van Australië', CX: 'Gebied van Australië', HM: 'Gebied van Australië', NF: 'Gebied van Australië', CK: 'Zelfbestuur, verbonden met Nieuw-Zeeland', NU: 'Zelfbestuur, verbonden met Nieuw-Zeeland', TK: 'Gebied van Nieuw-Zeeland', HK: 'Speciale bestuurlijke regio van China', MO: 'Speciale bestuurlijke regio van China',
  AQ: 'Internationaal verdragsgebied', EH: 'Gebied met betwiste status', XK: 'Gedeeltelijk erkende staat', TW: 'Gebied met betwiste status', PS: 'Waarnemersstaat bij de VN', VA: 'Waarnemersstaat bij de VN'
};

/** Korte, neutrale toelichting. */
export const TOELICHTING = {
  XK: 'Kosovo riep in 2008 de onafhankelijkheid uit. Ruim honderd landen, waaronder Nederland en België, erkennen dat; Servië en een deel van de VN-lidstaten niet. De code XK is voorlopig.',
  RS: 'Servië beschouwt Kosovo als deel van zijn grondgebied. Het inwoneraantal is zonder Kosovo.',
  EH: 'De VN beschouwt dit als een gebied zonder zelfbestuur. Marokko bestuurt het grootste deel; de Arabische Democratische Republiek Sahara eist het hele gebied op. De getoonde vlag is die van deze republiek, de munt is die in het Marokkaanse deel.',
  MA: 'Marokko bestuurt ook het grootste deel van de Westelijke Sahara. De status daarvan is betwist; de kaart toont het gebied apart.',
  TW: 'Taiwan heeft een eigen regering, munt en leger. China beschouwt het als een provincie. De meeste landen, waaronder Nederland en België, onderhouden er geen officiële diplomatieke betrekkingen mee.',
  CN: 'China beschouwt Taiwan als deel van zijn grondgebied. De kaart toont Taiwan, Hongkong en Macau apart, omdat ze een eigen ISO-code hebben. Het inwoneraantal is zonder deze gebieden.',
  PS: 'De Westelijke Jordaanoever en de Gazastrook. Ruim 150 landen erkennen Palestina als staat; Nederland niet. De grenzen en de status van Jeruzalem zijn betwist.',
  IL: 'Israël noemt Jeruzalem zijn hoofdstad; de meeste landen erkennen dat niet en hebben hun ambassade in Tel Aviv. De grenzen met de Palestijnse gebieden en Syrië (Golan) zijn betwist.',
  SY: 'De Golanhoogten zijn sinds 1967 door Israël bezet en in 1981 geannexeerd; de VN erkent die annexatie niet.',
  UA: 'De kaart volgt de internationaal erkende grenzen, met de Krim en de oostelijke regio’s. Rusland houdt delen daarvan bezet.',
  RU: 'Rusland heeft de Krim en vier andere Oekraïense regio’s geannexeerd. De Algemene Vergadering van de VN erkent dat niet; de kaart toont ze bij Oekraïne.',
  CY: 'Het noorden wordt sinds 1974 apart bestuurd als Turkse Republiek Noord-Cyprus, die alleen Turkije erkent. De kaart toont het eiland als één land.',
  GE: 'Abchazië en Zuid-Ossetië vallen buiten het gezag van de regering. Slechts enkele landen erkennen ze als staat.',
  MD: 'Transnistrië wordt apart bestuurd, maar geen enkele VN-lidstaat erkent het als staat.',
  SO: 'Somaliland riep in 1991 de onafhankelijkheid uit en bestuurt zichzelf, maar is internationaal nauwelijks erkend. Het heeft geen eigen ISO-code en hoort op de kaart bij Somalië.',
  IN: 'India, Pakistan en China betwisten elkaars grenzen in Kasjmir en de Himalaya. De kaart geeft daar geen oordeel over.',
  PK: 'India en Pakistan eisen allebei heel Kasjmir op. De kaart geeft daar geen oordeel over.',
  FK: 'Het Verenigd Koninkrijk bestuurt de eilanden; Argentinië eist ze op als Islas Malvinas.',
  AR: 'Argentinië eist de Falklandeilanden (Malvinas) op. Het Verenigd Koninkrijk bestuurt ze.',
  GS: 'Het Verenigd Koninkrijk bestuurt de eilanden; Argentinië eist ze op. Er zijn geen vaste bewoners.',
  GI: 'Spanje eist Gibraltar op; het Verenigd Koninkrijk is verantwoordelijk voor het gebied.',
  IO: 'Het Verenigd Koninkrijk en Mauritius hebben afgesproken de soevereiniteit over de Chagosarchipel aan Mauritius over te dragen. Er wonen alleen militairen en personeel.',
  YT: 'Mayotte koos in 1974 en 1976 voor Frankrijk. De Comoren eisen het eiland op.',
  AQ: 'Volgens het Antarctisch Verdrag is Antarctica bestemd voor vrede en wetenschap. Zeven landen claimen een deel; die claims zijn bevroren. Er wonen alleen tijdelijk onderzoekers. De vlag is niet officieel.',
  GQ: 'Een decreet van januari 2026 maakt Ciudad de la Paz de hoofdstad. De regering verhuist nog vanuit Malabo.',
  FR: 'Het inwoneraantal is inclusief de vijf overzeese departementen, die op de kaart een eigen tegel hebben.',
  BG: 'Bulgarije betaalt sinds 1 januari 2026 met de euro.',
  VE: 'Venezuela eist het gebied Essequibo in Guyana op.', GY: 'Venezuela eist het gebied Essequibo op; Guyana bestuurt het.',
  TF: 'Er zijn geen vaste bewoners, alleen onderzoekers en militairen.', BV: 'Onbewoond natuurreservaat.', HM: 'Onbewoond natuurreservaat.', UM: 'Negen eilanden en atollen in de Stille Oceaan en de Caribische Zee, zonder vaste bewoners.'
};

/** Gebieden zonder vaste bevolking. */
export const ONBEWOOND = ['AQ', 'BV', 'HM', 'UM', 'TF', 'GS', 'IO'];

export const REGIO = {
  'Northern Africa': 'Noord-Afrika', 'Eastern Africa': 'Oost-Afrika', 'Middle Africa': 'Centraal-Afrika', 'Southern Africa': 'Zuidelijk Afrika', 'Western Africa': 'West-Afrika',
  Caribbean: 'Caribisch gebied', 'Central America': 'Midden-Amerika', 'North America': 'Noord-Amerika', 'South America': 'Zuid-Amerika', 'Central Asia': 'Centraal-Azië', 'Eastern Asia': 'Oost-Azië', 'South-Eastern Asia': 'Zuidoost-Azië', 'Southern Asia': 'Zuid-Azië', 'Western Asia': 'West-Azië',
  'Central Europe': 'Centraal-Europa', 'Eastern Europe': 'Oost-Europa', 'Northern Europe': 'Noord-Europa', 'Southern Europe': 'Zuid-Europa', 'Western Europe': 'West-Europa', 'Southeast Europe': 'Zuidoost-Europa', 'Australia and New Zealand': 'Oceanië', Melanesia: 'Melanesië', Micronesia: 'Micronesische eilanden', Polynesia: 'Polynesië', '': 'Zuidpoolgebied'
};

/**
 * Natural Earth laat betwiste gebieden in de ISO-kaart open. Wij vullen ze zo in:
 * het land dat het gebied feitelijk bestuurt (ADM0_A3 in de bron), behalve waar de VN dat uitdrukkelijk niet erkent
 * of waar de bron geen land noemt. De sleutel is BRK_A3 in ne_10m_admin_0_disputed_areas.
 */
export const BETWIST = {
  B89: 'UA', // Krim
  B16: 'SY', B58: 'SY', // Golan en Shebaa
  B98: 'PS', B99: 'PS', // Oost-Jeruzalem
  B19: 'EH', // Westelijke Sahara, Marokkaans bestuurd deel
  B45: 'IN', // Siachengletsjer, bestuurd door India
  B50: 'CU', // Guantánamo, gepacht door de VS
  B85: 'BR', // Braziliaans Eiland
  B97: 'CL', // Zuid-Patagonisch IJsveld: grens niet vastgesteld, gezamenlijk met Argentinië
  B30: 'SO', // Somaliland, geen eigen ISO-code
  B14: 'GF', // bovenloop van de Lawa: in de bron bij Frankrijk, hier bij Frans-Guyana
  B94: 'EG' // Bir Tawil: door geen staat opgeëist, bereikbaar vanuit Egypte
};
