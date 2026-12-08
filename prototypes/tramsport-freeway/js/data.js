// PROTOTYPE - NOT FOR PRODUCTION
// Question: Czy wyznaczanie tras i usuwanie korków w rosnącym mieście przez 15–20 minut jest satysfakcjonujące, a drzewko inwestycji ciągle daje następną rzecz do odblokowania?
// Date: 2026-12-08
// Game data: cargo, industries, vehicles, the investment tree and the near goals.
// Prices are $ per unit before the distance bonus (config price_scale multiplies them).
'use strict';

/** Cargo kinds: Polish name, base price, colour for chips and loads. */
const CARGO = {
  drewno:    { name: 'Drewno',    price: 11,  color: '#a0703f' },
  deski:     { name: 'Deski',     price: 26,  color: '#e2b874' },
  meble:     { name: 'Meble',     price: 80,  color: '#b9824f' },
  wegiel:    { name: 'Węgiel',    price: 16,  color: '#3b3b44' },
  ruda:      { name: 'Ruda',      price: 18,  color: '#b5553c' },
  zelazo:    { name: 'Żelazo',    price: 52,  color: '#7d7f8a' },
  stal:      { name: 'Stal',      price: 105, color: '#9fb2c4' },
  narzedzia: { name: 'Narzędzia', price: 210, color: '#d9534f' },
  zboze:     { name: 'Zboże',     price: 9,   color: '#e9cf62' },
  maka:      { name: 'Mąka',      price: 24,  color: '#f4efe2' },
  chleb:     { name: 'Chleb',     price: 46,  color: '#c98b47' },
  kamien:    { name: 'Kamień',    price: 11,  color: '#a7a69e' },
  cement:    { name: 'Cement',    price: 42,  color: '#cfcac0' },
  piasek:    { name: 'Piasek',    price: 8,   color: '#e8d39a' },
  szklo:     { name: 'Szkło',     price: 50,  color: '#9fd8e6' },
  okna:      { name: 'Okna',      price: 165, color: '#7cc3dd' },
  workers:   { name: 'Pracownicy',price: 3,   color: '#f2a65a' },
};

/**
 * Industry types. out: what it makes; inputs: what one unit of output takes (all needed);
 * rate: units of output per game hour; accepts: cargo taken in. boost: an input that only speeds
 * production. sink: takes cargo and pays, makes nothing. roof: the colour that tells it apart.
 */
const INDUSTRY = {
  rynek:      { name: 'Rynek (miasto)', sink: true, settlement: true, accepts: ['deski', 'meble', 'chleb'], roof: '#e98a6b' },
  las:        { name: 'Las',          out: 'drewno', rate: 7, roof: '#7fa25a', primary: true },
  tartak:     { name: 'Tartak',       out: 'deski', inputs: { drewno: 1 }, rate: 8, roof: '#e5b45e' },
  meblarnia:  { name: 'Meblarnia',    out: 'meble', inputs: { deski: 2 }, rate: 3, boost: 'narzedzia', roof: '#c5926a' },
  kopalnia:   { name: 'Kopalnia węgla', out: 'wegiel', rate: 9, roof: '#5a5d6a', primary: true },
  elektrownia:{ name: 'Elektrownia',  sink: true, accepts: ['wegiel'], roof: '#6b6f7c' },
  ruda:       { name: 'Kopalnia rudy', out: 'ruda', rate: 7, roof: '#b86a4e', primary: true },
  huta:       { name: 'Huta żelaza',  out: 'zelazo', inputs: { ruda: 1, wegiel: 1 }, rate: 6, roof: '#c65f4a' },
  stalownia:  { name: 'Stalownia',    out: 'stal', inputs: { zelazo: 1 }, rate: 5, roof: '#7f93a8' },
  narzedziownia:{ name: 'Narzędziownia', out: 'narzedzia', inputs: { stal: 1 }, rate: 3, roof: '#d4675f' },
  sklep:      { name: 'Sklep budowlany', sink: true, accepts: ['narzedzia', 'cement', 'okna'], roof: '#6aa6c9' },
  farma:      { name: 'Farma',        out: 'zboze', rate: 9, roof: '#d98868', primary: true },
  mlyn:       { name: 'Młyn',         out: 'maka', inputs: { zboze: 1 }, rate: 8, roof: '#f1e4c3' },
  piekarnia:  { name: 'Piekarnia',    out: 'chleb', inputs: { maka: 1, drewno: 1 }, rate: 6, roof: '#d7a26c' },
  kamieniolom:{ name: 'Kamieniołom',  out: 'kamien', rate: 8, roof: '#9c9a92', primary: true },
  cementownia:{ name: 'Cementownia',  out: 'cement', inputs: { kamien: 1, wegiel: 1 }, rate: 5, roof: '#d8d2c4' },
  piaskownia: { name: 'Piaskownia',   out: 'piasek', rate: 10, roof: '#e3c98a', primary: true },
  hutaszkla:  { name: 'Huta szkła',   out: 'szklo', inputs: { piasek: 1, wegiel: 1 }, rate: 5, roof: '#8fcfe0' },
  okna:       { name: 'Stolarnia okien', out: 'okna', inputs: { szklo: 1, deski: 1 }, rate: 3, roof: '#5fb3cf' },
  osiedle:    { name: 'Osiedle',      sink: true, settlement: true, accepts: ['chleb', 'meble'], roof: '#e0a35c' },
  stacja:     { name: 'Stacja',       station: true, roof: '#8d6e5a' },
};
// What each industry accepts: its recipe's inputs and its boost.
for (const k in INDUSTRY) {
  const d = INDUSTRY[k];
  if (!d.accepts) d.accepts = Object.keys(d.inputs || {}).concat(d.boost ? [d.boost] : []);
}

/** Vehicle kinds. cfg: the config.js prefix holding cost, cap, speed and upkeep. */
const VEHICLE = {
  truck:    { name: 'Ciężarówka',        cfg: 'truck',    tech: null },
  bigtruck: { name: 'Duża ciężarówka',   cfg: 'bigtruck', tech: 'duze' },
  van:      { name: 'Furgonetka',        cfg: 'van',      tech: 'narzedzia' },
  bus:      { name: 'Autobus pracowniczy', cfg: 'bus',    tech: 'autobus' },
  train:    { name: 'Pociąg',            cfg: 'train',    tech: 'kolej' },
};

/**
 * The investment tree. spawn: industries placed on the map when bought (far: how far out).
 * Columns and rows place it on the tree panel.
 */
const TECH = [
  { id: 'drewno',   name: 'Drewno',            cost: 0,     req: [],                col: 0, row: 1, owned: true,
    desc: 'Las → Tartak → Miasto. Twój pierwszy łańcuch.' },
  { id: 'magazyn',  name: 'Magazyn na drewno', cost: 3000,  req: ['drewno'],        col: 1, row: 0,
    desc: 'Ulepszenie budynku: ×3 miejsca na towar i szybszy załadunek. Kup je w panelu budynku.' },
  { id: 'autobus',  name: 'Autobus pracowniczy', cost: 4000, req: ['drewno'],       col: 1, row: 1,
    desc: 'Autobus wozi ludzi z miasta lub osiedla do zakładu (do +60% produkcji) albo między osiedlami.' },
  { id: 'zywnosc',  name: 'Żywność',           cost: 5500,  req: ['drewno'],        col: 1, row: 2,
    desc: 'Farma → Młyn → Piekarnia (mąka + drewno na opał) → Miasto. Chleb przyspiesza rozrost miasta.',
    spawn: ['farma', 'mlyn', 'piekarnia'] },
  { id: 'wegiel',   name: 'Węgiel',            cost: 8000,  req: ['drewno'],        col: 2, row: 1,
    desc: 'Kopalnia węgla → Elektrownia. Węgiel przyda się też w hutach i cementowni.',
    spawn: ['kopalnia', 'elektrownia'] },
  { id: 'duze',     name: 'Duże ciężarówki',   cost: 7000,  req: ['magazyn'],       col: 2, row: 0,
    desc: 'Ciężarówka z naczepą: 22 jednostki naraz.' },
  { id: 'meble',    name: 'Meble',             cost: 11000, req: ['wegiel'],        col: 3, row: 0,
    desc: 'Tartak → Meblarnia (2 deski = 1 mebel) → Miasto.', spawn: ['meblarnia'] },
  { id: 'kolej',    name: 'Kolej',             cost: 16000, req: ['wegiel'],        col: 3, row: 1,
    desc: 'Dwie stacje i tory układane same. Pociąg wiezie 60 jednostek i omija korki.' },
  { id: 'cement',   name: 'Cement',            cost: 15000, req: ['wegiel'],        col: 3, row: 2,
    desc: 'Kamieniołom → Cementownia (kamień + węgiel) → Sklep budowlany. Dostawy dobudowują miasto.',
    spawn: ['kamieniolom', 'cementownia', 'sklep'] },
  { id: 'zelazo',   name: 'Żelazo i zsyp rudy',cost: 20000, req: ['kolej'],         col: 4, row: 1,
    desc: 'Kopalnia rudy → Huta (ruda + węgiel → żelazo). Zsyp rudy: ulepszenie kopalni rudy.',
    spawn: ['ruda', 'huta'] },
  { id: 'stal',     name: 'Stal',              cost: 26000, req: ['zelazo'],        col: 5, row: 1,
    desc: 'Huta → Stalownia (żelazo → stal).', spawn: ['stalownia'] },
  { id: 'narzedzia',name: 'Narzędzia',         cost: 32000, req: ['stal', 'meble'], col: 6, row: 0,
    desc: 'Stalownia → Narzędziownia → Meblarnia (+50%) lub Sklep budowlany. Odblokowuje furgonetkę.',
    spawn: ['narzedziownia', 'sklep'] },
  { id: 'szklo',    name: 'Szkło i okna',      cost: 36000, req: ['cement', 'meble'], col: 5, row: 2,
    desc: 'Piaskownia → Huta szkła (piasek + węgiel) → Stolarnia okien (szkło + deski) → Sklep budowlany.',
    spawn: ['piaskownia', 'hutaszkla', 'okna', 'sklep'] },
];

/**
 * Near goals, one after another. test(S) reads the game state; reward in $.
 * Shown with progress when progress(S) is given.
 */
const GOALS = [
  { text: 'Kliknij Las, potem Tartak: pierwsza trasa', reward: 0,
    test: S => S.routes.some(r => r.from.type === 'las' && r.to.type === 'tartak') },
  { text: 'Kliknij Tartak, potem Rynek: deski do miasta', reward: 500,
    test: S => S.routes.some(r => r.from.type === 'tartak' && r.to.type === 'rynek') },
  { text: 'Dostarcz 20 desek do miasta', reward: 1500, goal: 20,
    progress: S => S.delivered.rynek_deski || 0 },
  { text: 'Otwórz drzewko inwestycji (T) i kup pierwszą inwestycję', reward: 1000,
    test: S => TECH.filter(t => S.tech[t.id]).length > 1 },
  { text: 'Dodaj drugi pojazd do trasy (+ na liście tras)', reward: 800,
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
];
