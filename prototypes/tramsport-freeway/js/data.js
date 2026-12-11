// PROTOTYPE - NOT FOR PRODUCTION
// Question: Czy wyznaczanie tras i usuwanie korków w rosnącym mieście przez 15–20 minut jest satysfakcjonujące, a drzewko inwestycji ciągle daje następną rzecz do odblokowania?
// Date: 2026-12-08
// Game data: cargo, industries, vehicles, the investment tree and the near goals.
// Prices are $ per unit before the distance bonus (config price_scale multiplies them).
'use strict';

/** Cargo kinds: Polish name, base price, colour for chips and loads; box: the truck body it needs (open bed or closed box); bulk: loose goods a plant keeps in a silo. */
const CARGO = {
  drewno:    { name: 'Drewno',    price: 11,  color: '#a0703f', box: 'open' },
  deski:     { name: 'Deski',     price: 26,  color: '#e2b874', box: 'open' },
  meble:     { name: 'Meble',     price: 80,  color: '#b9824f', box: 'closed' },
  wegiel:    { name: 'Węgiel',    price: 16,  color: '#3b3b44', box: 'open', bulk: true },
  ruda:      { name: 'Ruda',      price: 18,  color: '#b5553c', box: 'open', bulk: true },
  zelazo:    { name: 'Żelazo',    price: 52,  color: '#7d7f8a', box: 'open' },
  stal:      { name: 'Stal',      price: 105, color: '#9fb2c4', box: 'open' },
  narzedzia: { name: 'Narzędzia', price: 210, color: '#d9534f', box: 'closed' },
  zboze:     { name: 'Zboże',     price: 9,   color: '#e9cf62', box: 'open', bulk: true },
  maka:      { name: 'Mąka',      price: 24,  color: '#f4efe2', box: 'closed', tech: 'zywnosc' }, // made from the start, carried once Żywność I is bought
  chleb:     { name: 'Chleb',     price: 46,  color: '#c98b47', box: 'closed' },
  kamien:    { name: 'Kamień',    price: 11,  color: '#a7a69e', box: 'open', bulk: true },
  cement:    { name: 'Cement',    price: 42,  color: '#cfcac0', box: 'closed' },
  piasek:    { name: 'Piasek',    price: 8,   color: '#e8d39a', box: 'open', bulk: true },
  szklo:     { name: 'Szkło',     price: 50,  color: '#9fd8e6', box: 'closed' },
  okna:      { name: 'Okna',      price: 165, color: '#7cc3dd', box: 'closed' },
  papier:    { name: 'Papier',    price: 30,  color: '#f3f1ea', box: 'closed' },
  ksiazki:   { name: 'Książki',   price: 120, color: '#8e6fb0', box: 'closed' },
  wegiel_drz:{ name: 'Węgiel drzewny', price: 18, color: '#4a3b33', box: 'closed' },
  glina:     { name: 'Glina',     price: 10,  color: '#c4774f', box: 'open', bulk: true },
  cegla:     { name: 'Cegła',     price: 40,  color: '#b5523b', box: 'open' },
  prefabrykat:{ name: 'Prefabrykaty', price: 380, color: '#d9d4c9', box: 'open' },
  ryby:      { name: 'Ryby',      price: 15,  color: '#7fa7c4', box: 'closed' },
  zywiec:    { name: 'Żywiec',    price: 14,  color: '#8a6a4f', box: 'open' },
  mieso:     { name: 'Mięso',     price: 34,  color: '#c75a5a', box: 'closed' },
  konserwy:  { name: 'Konserwy',  price: 72,  color: '#b8c2c9', box: 'closed' },
  surowe:    { name: 'Mleko surowe', price: 12, color: '#eef3f6', box: 'closed' },
  mleko:     { name: 'Mleko',     price: 30,  color: '#ffffff', box: 'closed' },
  wypieki:   { name: 'Słodkie wypieki', price: 82, color: '#e9a0b4', box: 'closed' },
  bawelna:   { name: 'Bawełna',   price: 13,  color: '#f7f5ef', box: 'open', bulk: true },
  material:  { name: 'Materiał',  price: 38,  color: '#6f9fd8', box: 'closed' },
  ubrania:   { name: 'Ubrania',   price: 95,  color: '#d96f8e', box: 'closed' },
  workers:   { name: 'Pracownicy',price: 3,   color: '#f2a65a' },
};

/**
 * Industry types. out: what it makes; inputs: what one unit of output takes (all needed);
 * alt: an input that can stand in for another (charcoal for coal);
 * rate: units of output per game hour; accepts: cargo taken in. boost: an input that only speeds
 * production. sink: takes cargo and pays, makes nothing. roof: the colour that tells it apart.
 * out2/inputs2/rate2: a second product, made once the investment tech2 is bought.
 * water: stands on the shore with a jetty over the water (sizes 2x1, 1x2 or 2x2).
 */
const INDUSTRY = {
  rynek:      { name: 'Centrum', sink: true, settlement: true, accepts: ['deski', 'maka', 'chleb', 'meble', 'mleko', 'cegla', 'okna', 'konserwy', 'ksiazki', 'wypieki', 'prefabrykat', 'papier', 'wegiel_drz', 'material', 'ubrania'], roof: '#e98a6b' },
  las:        { name: 'Las',          out: 'drewno', rate: 7, roof: '#7fa25a', primary: true },
  tartak:     { name: 'Tartak',       out: 'deski', inputs: { drewno: 1 }, rate: 8, roof: '#e5b45e' },
  meblarnia:  { name: 'Meblarnia',    out: 'meble', inputs: { deski: 2 }, rate: 3, boost: 'narzedzia', roof: '#c5926a' },
  kopalnia:   { name: 'Kopalnia węgla', out: 'wegiel', rate: 9, roof: '#5a5d6a', primary: true },
  elektrownia:{ name: 'Elektrownia',  sink: true, accepts: ['wegiel', 'wegiel_drz'], roof: '#6b6f7c' },
  ruda:       { name: 'Kopalnia rudy', out: 'ruda', rate: 7, roof: '#b86a4e', primary: true },
  huta:       { name: 'Huta żelaza',  out: 'zelazo', inputs: { ruda: 1, wegiel: 1 }, alt: { wegiel: 'wegiel_drz' }, rate: 6, roof: '#c65f4a' },
  stalownia:  { name: 'Stalownia',    out: 'stal', inputs: { zelazo: 1 }, rate: 5, roof: '#7f93a8' },
  narzedziownia:{ name: 'Narzędziownia', out: 'narzedzia', inputs: { stal: 1 }, rate: 3, roof: '#d4675f' },
  sklep:      { name: 'Sklep budowlany', sink: true, civic: true, accepts: ['narzedzia', 'cement', 'okna', 'kamien', 'piasek', 'zelazo', 'stal', 'szklo', 'cegla', 'prefabrykat'], roof: '#6aa6c9' },
  farma:      { name: 'Farma',        out: 'zboze', rate: 9, roof: '#d98868', primary: true },
  mlyn:       { name: 'Młyn',         out: 'maka', inputs: { zboze: 1 }, rate: 8, roof: '#f1e4c3', localSale: true },
  piekarnia:  { name: 'Piekarnia',    out: 'chleb', inputs: { maka: 1, drewno: 1 }, alt: { drewno: 'wegiel_drz' }, rate: 6, roof: '#d7a26c',
    out2: 'wypieki', inputs2: { mleko: 1, maka: 1 }, rate2: 4, tech2: 'mleczarnia' },
  kamieniolom:{ name: 'Kamieniołom',  out: 'kamien', rate: 8, roof: '#9c9a92', primary: true },
  cementownia:{ name: 'Cementownia',  out: 'cement', inputs: { kamien: 1, wegiel: 1 }, alt: { wegiel: 'wegiel_drz' }, rate: 5, roof: '#d8d2c4' },
  piaskownia: { name: 'Piaskownia',   out: 'piasek', rate: 10, roof: '#e3c98a', primary: true },
  hutaszkla:  { name: 'Huta szkła',   out: 'szklo', inputs: { piasek: 1, wegiel: 1 }, alt: { wegiel: 'wegiel_drz' }, rate: 5, roof: '#8fcfe0' },
  okna:       { name: 'Stolarnia okien', out: 'okna', inputs: { szklo: 1, deski: 1 }, rate: 3, roof: '#5fb3cf' },
  papiernia:  { name: 'Papiernia',    out: 'papier', inputs: { drewno: 1 }, rate: 6, roof: '#9cb7c9' },
  ksiazkarnia:{ name: 'Książkarnia',  out: 'ksiazki', inputs: { papier: 2 }, rate: 3, roof: '#8e6fb0' },
  biblioteka: { name: 'Biblioteka',   sink: true, civic: true, accepts: ['ksiazki'], payMult: 1.5, roof: '#b46a8c' },
  weglarnia:  { name: 'Węglarnia',    out: 'wegiel_drz', inputs: { drewno: 1 }, rate: 6, roof: '#5b4a40' },
  glinianka:  { name: 'Glinianka',    out: 'glina', rate: 9, roof: '#c4774f', primary: true },
  ceglarnia:  { name: 'Ceglarnia',    out: 'cegla', inputs: { glina: 1, wegiel: 1 }, alt: { wegiel: 'wegiel_drz' }, rate: 6, roof: '#b5523b' },
  prefabrykaty:{ name: 'Fabryka prefabrykatów', out: 'prefabrykat', inputs: { cegla: 2, okna: 1 }, rate: 2, roof: '#8c9aa3' },
  lowisko:    { name: 'Łowisko',      out: 'ryby', rate: 7, roof: '#4f8fb3', primary: true, water: true },
  przetwornia:{ name: 'Przetwórnia żywności', out: 'konserwy', inputs: { ryby: 1 }, alt: { ryby: 'mieso' }, rate: 5, roof: '#9fb5c0' },
  spozywczy:  { name: 'Sklep spożywczy', sink: true, civic: true, accepts: ['konserwy', 'chleb', 'wypieki', 'mleko'], roof: '#7fb069' },
  ranczo:     { name: 'Ranczo',       out: 'zywiec', rate: 6, roof: '#b5523b', primary: true,
    out2: 'surowe', rate2: 7, tech2: 'mleczarnia' },
  ubojnia:    { name: 'Ubojnia',      out: 'mieso', inputs: { zywiec: 1 }, rate: 6, roof: '#c9a0a0' },
  mleczarnia: { name: 'Mleczarnia',   out: 'mleko', inputs: { surowe: 1 }, rate: 7, roof: '#8fb8de' },
  plantacja:  { name: 'Plantacja bawełny', out: 'bawelna', rate: 8, roof: '#9a7b5a', primary: true },
  przedzalnia:{ name: 'Przędzalnia',  out: 'material', inputs: { bawelna: 1 }, rate: 6, roof: '#6f9fd8' },
  szwalnia:   { name: 'Szwalnia',     out: 'ubrania', inputs: { material: 2 }, rate: 3, roof: '#d96f8e' },
  garaz:      { name: 'Garaż',        garage: true, accepts: [], roof: '#6f8fa8' }, // trucks and vans; buses live in a zajezdnia
  magazyn:    { name: 'Magazyn',      warehouse: true, accepts: [], roof: '#c98b4e' },
  silos:      { name: 'Silos',        warehouse: true, silo: true, accepts: [], roof: '#d9c27a' },
  osiedle:    { name: 'Osiedle',      sink: true, settlement: true, accepts: ['deski', 'maka', 'chleb', 'meble', 'mleko', 'cegla', 'okna', 'konserwy', 'ksiazki', 'wypieki', 'prefabrykat', 'papier', 'wegiel_drz', 'material', 'ubrania'], roof: '#e0a35c' },
  zajezdnia:  { name: 'Zajezdnia autobusowa', garage: true, busOnly: true, accepts: [], roof: '#5fb7a8' },
  port:       { name: 'Port',         warehouse: true, port: true, water: true, accepts: [], roof: '#4f8fb3' }, // built by the player on a shore; ships sail port to port
  stacja:     { name: 'Stacja',       station: true, roof: '#8d6e5a' },
  paliwo:     { name: 'Stacja paliw', fuel: true, accepts: [], roof: '#e9573f' }, // simulation mode: road vehicles fill up here
};
// What each industry accepts: its recipe's inputs, their stand-ins and its boost.
for (const k in INDUSTRY) {
  const d = INDUSTRY[k];
  if (!d.accepts) d.accepts = Object.keys(d.inputs || {}).concat(Object.values(d.alt || {}), d.boost ? [d.boost] : [], Object.keys(d.inputs2 || {}).filter(c => !(d.inputs || {})[c]));
}

/**
 * Vehicle kinds. cfg: the config.js prefix holding cost, cap, speed and upkeep (both bodies of a
 * size share it). box: open bed or closed box, which cargo it can carry. Road vehicles are bought
 * in a garage and wait there until a route takes them; trains come with their line. needsClosed:
 * hidden until the first investment whose goods ride in a closed box. bed: a truck the Większa
 * paka investments enlarge.
 */
const VEHICLE = {
  truck:     { name: 'Ciężarówka otwarta',   cfg: 'truck',    tech: null,        box: 'open',   road: true, bed: true },
  truckc:    { name: 'Ciężarówka zamknięta', cfg: 'truck',    tech: null,        box: 'closed', road: true, bed: true, needsClosed: true },
  bigtruck:  { name: 'Duża otwarta',         cfg: 'bigtruck', tech: 'duze',      box: 'open',   road: true, bed: true },
  bigtruckc: { name: 'Duża zamknięta',       cfg: 'bigtruck', tech: 'duze',      box: 'closed', road: true, bed: true, needsClosed: true },
  van:       { name: 'Furgonetka',           cfg: 'van',      tech: 'narzedzia', box: 'closed', road: true, bed: true },
  tir:       { name: 'TIR otwarty',          cfg: 'tir',      tech: 'tir',       box: 'open',   road: true, bed: true },
  tirc:      { name: 'TIR zamknięty',        cfg: 'tir',      tech: 'tir',       box: 'closed', road: true, bed: true, needsClosed: true },
  bus:       { name: 'Autobus',              cfg: 'bus',      tech: 'autobus',   road: true },
  train:     { name: 'Pociąg',               cfg: 'train',    tech: 'kolej' },
  ship:      { name: 'Statek',               cfg: 'ship',     tech: null, water: true }, // port to port, any goods
};
const BOX_NAME = { open: 'otwartą skrzynią', closed: 'zamkniętą skrzynią' };

/**
 * The investment tree. spawn: industries placed on the map when bought (far: how far out).
 * Columns and rows place it on the tree panel.
 */
const TECH = [
  // Wood and company basics
  { id: 'drewno',   name: 'Drewno',            cost: 0,     req: [],                 col: 0, row: 0, owned: true,
    desc: 'Las → Tartak → Miasto. Twój pierwszy łańcuch. Od początku wozisz też zboże z farmy do młyna.', spawn: ['farma', 'mlyn'] },
  { id: 'magazyn',  name: 'Magazyn',           cost: 3000,  req: ['drewno'],         col: 1, row: 0,
    desc: 'Stawiasz magazyny w mieście. Ma 2 własne ciężarówki, które same zwożą zaznaczony towar z zakładów do 7 kratek w każdą stronę. Ulepszenia: więcej towarów i miejsca, więcej ciężarówek, większy zasięg.' },
  { id: 'duze',     name: 'Duże ciężarówki',   cost: 7000,  req: ['paka1'],          col: 3, row: 0,
    desc: 'Duża otwarta i duża zamknięta: 22 jednostki naraz. Kupujesz je w garażu.' },
  { id: 'paka1',    name: 'Większa paka I',    cost: 5000,  req: ['magazyn'],        col: 2, row: 0,
    desc: 'Każda ciężarówka i furgonetka bierze o 25% więcej towaru.' },
  { id: 'paka2',    name: 'Większa paka II',   cost: 18000, req: ['meble'],          col: 5, row: 0,
    desc: 'Jeszcze o 25% więcej towaru na każdej ciężarówce.' },
  { id: 'meble',    name: 'Meble',             cost: 11000, req: ['duze'],           col: 4, row: 0,
    desc: 'Tartak → Meblarnia (2 deski = 1 mebel) → Miasto.', spawn: ['meblarnia'] },
  { id: 'autobus',  name: 'Autobus',           cost: 4000,  req: ['drewno'],         col: 1, row: 1,
    desc: 'Zajezdnia autobusowa (Buduj → Budowa): mała 1×1 na 2 autobusy (po ulepszeniu 5), duża 2×1 lub 1×2 na 7 (po ulepszeniu 9). Autobus wozi ludzi z miasta lub osiedla do zakładu (do +60% produkcji) albo między osiedlami.' },
  { id: 'tir',      name: 'TIR',               cost: 15000, req: ['duze'],           col: 5, row: 2,
    desc: 'TIR otwarty i zamknięty: ciągnik z naczepą, wiezie dwa razy tyle co zwykła ciężarówka. Kupujesz go w garażu.' },
  // Coal and steel, stage by stage
  { id: 'wegiel',   name: 'Węgiel',            cost: 8000,  req: ['drewno'],         col: 2, row: 1,
    desc: 'Kopalnia węgla → Elektrownia. Węgiel przyda się też w hutach i cementowni.', spawn: ['kopalnia', 'elektrownia'] },
  { id: 'kolej',    name: 'Kolej',             cost: 16000, req: ['wegiel'],         col: 3, row: 1,
    desc: 'Dwie stacje i tory układane same. Pociąg składasz sam: lokomotywa i 1–8 wagonów po 20 jednostek dowolnego towaru.' },
  { id: 'zelazo',   name: 'Stal I: ruda i huta', cost: 14000, req: ['kolej'],        col: 4, row: 1,
    desc: 'Kopalnia rudy → Huta (ruda + węgiel → żelazo) → Sklep budowlany. Zsyp rudy: ulepszenie kopalni.', spawn: ['ruda', 'huta', 'sklep'] },
  { id: 'stal',     name: 'Stal II: stalownia', cost: 22000, req: ['zelazo'],        col: 5, row: 1,
    desc: 'Huta → Stalownia (żelazo → stal) → Sklep budowlany.', spawn: ['stalownia'] },
  { id: 'narzedzia',name: 'Stal III: narzędzia', cost: 30000, req: ['stal', 'meble'], col: 6, row: 1,
    desc: 'Stalownia → Narzędziownia → Meblarnia (+50%) lub Sklep. Odblokowuje furgonetkę.', spawn: ['narzedziownia'] },
  // Food
  { id: 'zywnosc',  name: 'Żywność I: mąka', cost: 3500, req: ['drewno'],    col: 1, row: 2,
    desc: 'Mąka z młyna jedzie do miast i magazynów (zboże z farmy do młyna wozisz od początku). Odblokowuje silos na zboże (budowa w mieście).' },
  { id: 'piekarnia',name: 'Żywność II: piekarnia', cost: 7000, req: ['zywnosc'],    col: 2, row: 2,
    desc: 'Młyn → Piekarnia (mąka + drewno na opał) → Miasto. Chleb przyspiesza rozrost.', spawn: ['piekarnia'] },
  // Building materials
  { id: 'cement',   name: 'Cement I: kamieniołom', cost: 6000, req: ['wegiel'],     col: 3, row: 2,
    desc: 'Kamieniołom → Sklep budowlany (kamień). Dostawy do sklepu dobudowują miasto.', spawn: ['kamieniolom', 'sklep'] },
  { id: 'cementownia', name: 'Cement II: cementownia', cost: 12000, req: ['cement'], col: 4, row: 2,
    desc: 'Kamieniołom → Cementownia (kamień + węgiel → cement) → Sklep budowlany.', spawn: ['cementownia'] },
  { id: 'szklo',    name: 'Szkło I: piaskownia', cost: 9000, req: ['wegiel'],       col: 3, row: 3,
    desc: 'Piaskownia → Sklep budowlany (piasek).', spawn: ['piaskownia', 'sklep'] },
  { id: 'hutaszkla',name: 'Szkło II: huta szkła', cost: 16000, req: ['szklo'],      col: 4, row: 3,
    desc: 'Piaskownia → Huta szkła (piasek + węgiel → szkło) → Sklep budowlany.', spawn: ['hutaszkla'] },
  { id: 'okna',     name: 'Szkło III: okna',   cost: 26000, req: ['hutaszkla'],      col: 5, row: 3,
    desc: 'Huta szkła → Stolarnia okien (szkło + deski → okna) → Sklep budowlany.', spawn: ['okna'] },
  // Charcoal and bricks
  { id: 'weglarnia', name: 'Węgiel drzewny', cost: 4500, req: ['drewno'],         col: 1, row: 3,
    desc: 'Las → Węglarnia (drewno → węgiel drzewny) → Centrum. Zastępuje węgiel w elektrowni, hutach i ceglarni, drewno w piekarni.', spawn: ['weglarnia'] },
  { id: 'cegla',    name: 'Cegła I: ceglarnia', cost: 9000, req: ['weglarnia'],    col: 2, row: 3,
    desc: 'Glinianka → Ceglarnia (glina + węgiel lub węgiel drzewny → cegła) → Sklep budowlany.', spawn: ['glinianka', 'ceglarnia', 'sklep'] },
  { id: 'prefab',   name: 'Cegła II: prefabrykaty', cost: 36000, req: ['cegla', 'okna'], col: 6, row: 4,
    desc: 'Ceglarnia + Stolarnia okien → Fabryka prefabrykatów (2 cegły + okno) → Sklep budowlany.', spawn: ['prefabrykaty'] },
  // Paper
  { id: 'papier',   name: 'Papier I: papiernia', cost: 5000, req: ['drewno'],       col: 1, row: 4,
    desc: 'Las → Papiernia (drewno → papier) → Miasto.', spawn: ['papiernia'] },
  { id: 'ksiazki',  name: 'Papier II: książkarnia', cost: 10000, req: ['papier'],   col: 2, row: 4,
    desc: 'Papiernia → Książkarnia (2 papiery → książki) → Miasto.', spawn: ['ksiazkarnia'] },
  // Fish, the ranch and the dairy (late)
  { id: 'ryby',     name: 'Ryby i konserwy',   cost: 9000,  req: ['piekarnia'],      col: 3, row: 5,
    desc: 'Łowiska nad wodą (z pomostem) → Przetwórnia żywności (ryby → konserwy) → Sklep spożywczy, który kupuje też chleb.', spawn: ['lowisko', 'przetwornia', 'spozywczy'] },
  { id: 'ranczo',   name: 'Ranczo i ubojnia',  cost: 24000, req: ['ryby', 'kolej'],  col: 4, row: 5,
    desc: 'Ranczo → Ubojnia (żywiec → mięso) → Przetwórnia żywności (mięso zamiast ryb → konserwy).', spawn: ['ranczo', 'ubojnia', 'przetwornia', 'spozywczy'] },
  { id: 'mleczarnia', name: 'Mleczarnia i wypieki', cost: 20000, req: ['ranczo'],   col: 5, row: 5,
    desc: 'Ranczo daje też mleko surowe → Mleczarnia (mleko). Mleko + mąka → Piekarnia → słodkie wypieki, droższe niż chleb, do Sklepu spożywczego.', spawn: ['mleczarnia'] },
  // Cotton and clothes
  { id: 'bawelna',  name: 'Tekstylia I: bawełna', cost: 8000, req: ['zywnosc'],      col: 1, row: 5,
    desc: 'Plantacja bawełny → Przędzalnia (bawełna → materiał) → Miasto.', spawn: ['plantacja', 'przedzalnia'] },
  { id: 'szwalnia', name: 'Tekstylia II: szwalnia', cost: 15000, req: ['bawelna'],  col: 2, row: 5,
    desc: 'Przędzalnia → Szwalnia (2 materiały → ubrania) → Miasto. Ubrania to jeden z najdroższych towarów dla miast.', spawn: ['szwalnia'] },
  { id: 'biblioteka', name: 'Papier III: biblioteka', cost: 18000, req: ['ksiazki'], col: 3, row: 4,
    desc: 'Biblioteka w mieście płaci za książki o połowę więcej i przyspiesza rozrost.', spawn: ['biblioteka'] },
];

/**
 * Towns grow through needs. Each size has a population ceiling (pop × town_pop_scale) and goods it
 * needs each day (× need_scale); a town at its ceiling moves up once a whole day's needs were met.
 * houses: the kinds of houses it builds and rebuilds into. maxR: how far its streets may reach.
 */
const TOWN_TIERS = [
  { name: 'Osada',       pop: 60,       needs: { deski: 6 },                                            houses: ['dom'], maxR: 5 },
  { name: 'Wieś',        pop: 160,      needs: { deski: 10, maka: 6 },                                  houses: ['dom'], maxR: 7 },
  { name: 'Wieś gminna', pop: 420,      needs: { deski: 16, maka: 8, chleb: 10 },                       houses: ['dom', 'blizniak'], maxR: 10 },
  { name: 'Miasteczko',  pop: 1000,     needs: { chleb: 16, meble: 8, cegla: 10, mleko: 8 },            houses: ['dom', 'blizniak', 'szereg', 'blok'], maxR: 14 },
  { name: 'Miasto',      pop: 2400,     needs: { chleb: 24, meble: 12, okna: 8, konserwy: 12, ksiazki: 6 }, houses: ['blizniak', 'szereg', 'blok', 'wiezowiec'], maxR: 20 },
  { name: 'Metropolia',  pop: Infinity, needs: { wypieki: 16, konserwy: 20, okna: 12, ksiazki: 10, prefabrykat: 4 }, houses: ['szereg', 'blok', 'wiezowiec'], maxR: 28 },
];
/** Houses, smallest first: mult households per floor, floors from min to max; near: how close to the centre (share of the radius) it may stand. */
const HOUSE_KINDS = {
  dom:       { name: 'Dom jednorodzinny', mult: 1, min: 1, max: 2, near: 1 },
  blizniak:  { name: 'Bliźniak',          mult: 2, min: 2, max: 2, near: 0.9 },
  szereg:    { name: 'Szeregowiec',       mult: 3, min: 2, max: 2, near: 0.8 },
  blok:      { name: 'Blok',              mult: 4, min: 4, max: 5, near: 0.65 },
  wiezowiec: { name: 'Wieżowiec',         mult: 6, min: 7, max: 9, near: 0.4 },
};
const HOUSE_ORDER = Object.keys(HOUSE_KINDS);

/**
 * Near goals, one after another. test(S) reads the game state; reward in $.
 * Shown with progress when progress(S) is given.
 */
const GOALS = [
  { text: 'Postaw garaż w mieście (Buduj w lewym dolnym rogu → Budowa → Garaż)', reward: 0,
    test: S => S.industries.some(i => i.def.garage) },
  { text: 'Kliknij garaż i kup ciężarówkę otwartą', reward: 0,
    test: S => S.vehicles.some(v => v.kind === 'truck') || S.industries.some(i => i.def.garage && i.fleet.truck > 0) },
  { text: 'Las → Tartak: pierwsza trasa', reward: 0,
    test: S => S.routes.some(r => r.from.type === 'las' && r.to.type === 'tartak') },
  { text: 'Tartak → Centrum: deski do miasta', reward: 500,
    test: S => S.routes.some(r => r.from.type === 'tartak' && r.to.type === 'rynek') },
  { text: 'Dostarcz 20 desek do miasta', reward: 1500, goal: 20,
    progress: S => S.delivered.rynek_deski || 0 },
  { text: 'Otwórz drzewko inwestycji (T) i kup pierwszą inwestycję', reward: 1000,
    test: S => TECH.filter(t => S.tech[t.id]).length > 1 },
  { text: 'Kup drugą ciężarówkę i dodaj ją do trasy (+ na liście tras)', reward: 800,
    test: S => S.routes.some(r => r.vehicles.length >= 2) },
  { text: 'Odblokuj Węgiel', reward: 2000, test: S => !!S.tech.wegiel },
  { text: 'Dostarcz 40 węgla do elektrowni', reward: 3000, goal: 40,
    progress: S => S.delivered.elektrownia_wegiel || 0 },
  { text: 'Odblokuj Kolej i zbuduj pierwszą linię', reward: 5000,
    test: S => S.routes.some(r => r.kind === 'train') },
  { text: 'Wyprodukuj 30 sztuk żelaza', reward: 6000, goal: 30,
    progress: S => S.made.zelazo || 0 },
  { text: 'Wyprodukuj 30 sztuk stali', reward: 8000, goal: 30,
    progress: S => S.made.stal || 0 },
  { text: 'Dostarcz 20 narzędzi', reward: 10000, goal: 20,
    progress: S => (S.delivered.sklep_narzedzia || 0) + (S.delivered.meblarnia_narzedzia || 0) },
  { text: 'Dostarcz 20 okien do sklepu budowlanego', reward: 12000, goal: 20,
    progress: S => S.delivered.sklep_okna || 0 },
  { text: 'Dostarcz 10 prefabrykatów do sklepu budowlanego', reward: 15000, goal: 10,
    progress: S => S.delivered.sklep_prefabrykat || 0 },
];
