// PROTOTYPE - NOT FOR PRODUCTION
// Question: Czy wyznaczanie tras i usuwanie korków w rosnącym mieście przez 15–20 minut jest satysfakcjonujące, a drzewko inwestycji ciągle daje następną rzecz do odblokowania?
// Date: 2026-12-08
// The HUD in HTML over the 3D view: top bar, goals, routes, building panel, the investment tree,
// labels over buildings, toasts and money pops. Every icon is drawn as SVG here, never emoji.
'use strict';

const U = { mode: 'truck', pending: null, via: [], place: null, signKind: 'yield', rampSize: [3, 3], borders: false, tlabels: new Map(), sel: null, selRoute: null, hover: -1, hoverTile: -1, radial: null, build: null, tree: false, labels: new Map(), floaters: new Map(), lastPanel: 0 };
/** The build menu: [id, name, tools] for each group under the Buduj button. */
const BUILD_GROUPS = [['bud', 'Budowa', ['garaz', 'zajezdnia', 'magazyn', 'silos', 'port', 'wyburz']], ['inf', 'Infrastruktura', ['droga', 'autostrada', 'zjazd', 'wewn', 'rondo', 'znak', 'przystanek', 'sygnal', 'mijanka']]];
const $ = (sel, root = document) => root.querySelector(sel);
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html !== undefined) e.innerHTML = html; return e; };
const money = n => (n < 0 ? '-$' : '$') + Math.abs(Math.round(n)).toLocaleString('pl-PL');

// ---- Drawn icons -------------------------------------------------------------------------------------
/** A small drawn icon for a cargo kind. */
function icon(c, s = 18) {
  const col = c in CARGO ? CARGO[c].color : '#888', d = {
    drewno: `<circle cx="6" cy="11" r="4" fill="${col}"/><circle cx="6" cy="11" r="1.6" fill="#d9b07a"/><circle cx="13" cy="11" r="4" fill="#8c5f33"/><circle cx="13" cy="11" r="1.6" fill="#d9b07a"/><circle cx="9.5" cy="5" r="4" fill="#94643a"/><circle cx="9.5" cy="5" r="1.6" fill="#d9b07a"/>`,
    deski: `<rect x="1" y="3" width="16" height="3.4" rx="1" fill="${col}"/><rect x="2" y="7.6" width="15" height="3.4" rx="1" fill="#f0cf92"/><rect x="1" y="12.2" width="16" height="3.4" rx="1" fill="${col}"/>`,
    meble: `<path d="M4 2h3v7h6v-3h3v11h-2v-4H6v4H4z" fill="${col}"/>`,
    wegiel: `<path d="M2 13l3-6 4 1 3-4 4 4 1 6-5 2-6-1z" fill="${col}"/><path d="M9 8l3-4 1 3z" fill="#6a6a78"/>`,
    ruda: `<path d="M2 12l4-7 6 0 4 5-2 5-8 1z" fill="${col}"/><circle cx="7" cy="10" r="1.3" fill="#e9a08a"/><circle cx="11" cy="8" r="1" fill="#e9a08a"/>`,
    zelazo: `<path d="M2 14l3-7h8l3 7z" fill="${col}"/><path d="M5 7l2-3h4l2 3z" fill="#9a9ca6"/>`,
    stal: `<path d="M1 3h16v3h-6v6h6v3H1v-3h6V6H1z" fill="${col}"/>`,
    narzedzia: `<path d="M3 4h9v4H9v9H6V8H3z" fill="${col}"/><rect x="12" y="4" width="3" height="4" fill="#7d7f8a"/>`,
    papier: `<circle cx="6" cy="9" r="5" fill="#f3f1ea" stroke="#b9b3a6"/><circle cx="6" cy="9" r="1.5" fill="#b9b3a6"/><path d="M6 4h9v10H6" fill="#f8f6f0" stroke="#b9b3a6"/>`,
    ksiazki: `<rect x="2" y="11" width="14" height="4" fill="#c96f63"/><rect x="3" y="7" width="12" height="4" fill="${col}"/><rect x="2" y="3" width="14" height="4" fill="#5f9ea0"/>`,
    zboze: `<path d="M9 17V5" stroke="#b8963a" stroke-width="1.6"/><ellipse cx="9" cy="4" rx="2" ry="3" fill="${col}"/><ellipse cx="6" cy="8" rx="2" ry="3" fill="${col}" transform="rotate(-30 6 8)"/><ellipse cx="12" cy="8" rx="2" ry="3" fill="${col}" transform="rotate(30 12 8)"/>`,
    maka: `<path d="M5 3h8l-1 3 3 9H3l3-9z" fill="${col}" stroke="#c9bfa5"/><path d="M6 6h6" stroke="#c9bfa5"/>`,
    chleb: `<path d="M2 12c0-5 4-7 7-7s7 2 7 7z" fill="${col}"/><path d="M6 8l1 3M9 7l1 3M12 8l1 3" stroke="#f4d9a8" stroke-width="1.2"/>`,
    kamien: `<path d="M1 14l2-5 5-1 2 6z" fill="${col}"/><path d="M8 14l2-8 5 0 2 8z" fill="#8f8e87"/>`,
    cement: `<path d="M4 3h10v12H4z" fill="${col}" stroke="#a9a397"/><path d="M4 7h10" stroke="#a9a397"/><text x="9" y="13" font-size="5" text-anchor="middle" fill="#6b665c">C</text>`,
    piasek: `<path d="M1 15c3-8 13-8 16 0z" fill="${col}"/><path d="M6 12l1-1M10 11l1 1" stroke="#c9b070"/>`,
    szklo: `<path d="M3 2h12v14H3z" fill="${col}" stroke="#6aaec2"/><path d="M5 12l6-8M8 14l5-6" stroke="#ffffff" stroke-width="1.2"/>`,
    okna: `<path d="M2 2h14v14H2z" fill="#f5f0e6"/><path d="M4 4h4.5v4.5H4zM9.5 4H14v4.5H9.5zM4 9.5h4.5V14H4zM9.5 9.5H14V14H9.5z" fill="${col}"/>`,
    wegiel_drz: `<path d="M3 6h12l-1 10H4z" fill="#c9b79a" stroke="#8a7f70"/><path d="M4 6l2-3h6l2 3" fill="#d8c8aa" stroke="#8a7f70"/><path d="M6 10l2-2 2 1 2-2" stroke="${col}" stroke-width="2" fill="none"/>`,
    glina: `<path d="M1 15c1-6 5-9 8-9s7 3 8 9z" fill="${col}"/><path d="M5 12c2-1 4-1 6 0" stroke="#a85a33" stroke-width="1.2" fill="none"/>`,
    cegla: `<rect x="1" y="4" width="7.5" height="4" fill="${col}"/><rect x="9.5" y="4" width="7.5" height="4" fill="#c4654b"/><rect x="4" y="9" width="7.5" height="4" fill="#c4654b"/><rect x="12.5" y="9" width="4.5" height="4" fill="${col}"/><rect x="1" y="9" width="2" height="4" fill="${col}"/>`,
    prefabrykat: `<path d="M2 3h14v13H2z" fill="${col}" stroke="#a9a397"/><rect x="4" y="5" width="4" height="4" fill="#7cc3dd"/><rect x="10" y="5" width="4" height="4" fill="#7cc3dd"/><rect x="7" y="11" width="4" height="5" fill="#a5835f"/>`,
    ryby: `<path d="M2 9c3-5 9-5 12 0-3 5-9 5-12 0z" fill="${col}"/><path d="M14 9l3-3v6z" fill="${col}"/><circle cx="5.5" cy="8" r="1" fill="#2f4f57"/>`,
    zywiec: `<ellipse cx="9" cy="10" rx="6" ry="4" fill="#f4efe6" stroke="#8a6a4f"/><circle cx="7" cy="9" r="1.6" fill="${col}"/><circle cx="11.5" cy="11" r="1.3" fill="${col}"/><rect x="13" y="5" width="4" height="4" rx="1.5" fill="#f4efe6" stroke="#8a6a4f"/><path d="M5 14v3M13 14v3" stroke="#8a6a4f" stroke-width="1.4"/>`,
    mieso: `<path d="M3 11c0-5 6-8 10-5s2 9-3 9-7-1-7-4z" fill="${col}"/><path d="M6 10c2-1 4-1 6 1" stroke="#f3d1c8" stroke-width="1.4" fill="none"/><circle cx="14.5" cy="4" r="2" fill="#f4efe6"/>`,
    konserwy: `<rect x="3" y="4" width="12" height="11" rx="2" fill="${col}" stroke="#7d8794"/><rect x="3" y="7" width="12" height="5" fill="#e07a5f"/><ellipse cx="9" cy="4" rx="6" ry="1.5" fill="#d8dde2" stroke="#7d8794"/>`,
    surowe: `<rect x="2" y="6" width="14" height="8" rx="4" fill="${col}" stroke="#8fa9c1"/><path d="M5 14v2M13 14v2" stroke="#6f7a84" stroke-width="1.4"/><rect x="7" y="4" width="4" height="2" fill="#8fa9c1"/>`,
    mleko: `<path d="M6 2h6v3l2 3v9H4V8l2-3z" fill="${col}" stroke="#8fa9c1"/><rect x="4" y="10" width="10" height="4" fill="#8fb8de"/>`,
    wypieki: `<path d="M2 12c0-4 3-6 7-6s7 2 7 6z" fill="#e9c08a"/><path d="M3 11c2-2 10-2 12 0" stroke="${col}" stroke-width="2.4" fill="none"/><circle cx="9" cy="5" r="1.8" fill="#d9534f"/>`,
    bawelna: `<path d="M9 17V10" stroke="#6f8f4f" stroke-width="1.6"/><circle cx="6" cy="7" r="3.2" fill="${col}" stroke="#c9c1b3"/><circle cx="12" cy="7" r="3.2" fill="${col}" stroke="#c9c1b3"/><circle cx="9" cy="4.5" r="3.2" fill="${col}" stroke="#c9c1b3"/><path d="M5 11l4 1 4-1" stroke="#9a7b5a" stroke-width="1.4" fill="none"/>`,
    material: `<rect x="2" y="5" width="11" height="9" rx="1" fill="${col}"/><circle cx="14" cy="9.5" r="3" fill="#4f7fb8"/><circle cx="14" cy="9.5" r="1" fill="#f7f5ef"/><path d="M4 8h7M4 11h7" stroke="#a9c6ea" stroke-width="1"/>`,
    ubrania: `<path d="M6 2l-5 3 2 4 2-1v9h8V8l2 1 2-4-5-3c0 2-1.5 3-3 3S6 4 6 2z" fill="${col}"/>`,
    workers: `<circle cx="9" cy="5" r="3" fill="${col}"/><path d="M3 17c0-5 3-7 6-7s6 2 6 7z" fill="${col}"/>`,
  }[c] || '';
  return `<svg class="ic" width="${s}" height="${s}" viewBox="0 0 18 18">${d}</svg>`;
}
/** Drawn icons for the vehicle buttons. */
function vicon(k) {
  const d = {
    truck: '<rect x="1" y="5" width="10" height="7" fill="#e6dccd" stroke="#8a7f70"/><path d="M11 7h4l2 3v2h-6z" fill="#f08a5d"/><circle cx="4" cy="14" r="2" fill="#3d3a3a"/><circle cx="14" cy="14" r="2" fill="#3d3a3a"/>',
    bigtruck: '<rect x="0" y="4" width="12" height="8" fill="#e6dccd" stroke="#8a7f70"/><path d="M12 6h3l3 3v3h-6z" fill="#f08a5d"/><circle cx="3" cy="14" r="1.8" fill="#3d3a3a"/><circle cx="8" cy="14" r="1.8" fill="#3d3a3a"/><circle cx="15" cy="14" r="1.8" fill="#3d3a3a"/>',
    van: '<path d="M2 12V7q0-3 3-3h7l4 4v4z" fill="#ffd166"/><rect x="11" y="5" width="3" height="3" fill="#cfe9f2"/><circle cx="5" cy="13" r="2" fill="#3d3a3a"/><circle cx="13" cy="13" r="2" fill="#3d3a3a"/>',
    truckc: '<rect x="1" y="2" width="10" height="10" fill="#f4ede2" stroke="#8a7f70"/><rect x="1" y="2" width="10" height="2" fill="#f08a5d"/><path d="M11 7h4l2 3v2h-6z" fill="#f08a5d"/><circle cx="4" cy="14" r="2" fill="#3d3a3a"/><circle cx="14" cy="14" r="2" fill="#3d3a3a"/>',
    bigtruckc: '<rect x="0" y="1" width="12" height="11" fill="#f4ede2" stroke="#8a7f70"/><rect x="0" y="1" width="12" height="2" fill="#f08a5d"/><path d="M12 6h3l3 3v3h-6z" fill="#f08a5d"/><circle cx="3" cy="14" r="1.8" fill="#3d3a3a"/><circle cx="8" cy="14" r="1.8" fill="#3d3a3a"/><circle cx="15" cy="14" r="1.8" fill="#3d3a3a"/>',
    wyburz: '<path d="M11 1v6" stroke="#6f6a63" stroke-width="1.4"/><path d="M3 2h14" stroke="#6f6a63" stroke-width="1.6"/><circle cx="11" cy="11" r="5" fill="#4a4545"/><circle cx="9.5" cy="9.5" r="1.4" fill="#8a8580"/><path d="M1 17h7l-2-4z" fill="#c96f63"/>',
    sygnal: '<rect x="8" y="6" width="2" height="12" fill="#6f7a84"/><rect x="5.5" y="1" width="7" height="9" rx="2" fill="#3d3a3a"/><circle cx="9" cy="3.6" r="1.6" fill="#e9573f"/><circle cx="9" cy="7.4" r="1.6" fill="#7fd17f"/>',
    mijanka: '<path d="M2 3h14M2 15h14" stroke="#6f7278" stroke-width="1.6"/><path d="M2 3c5 0 5 6 7 6s2-6 7-6M2 15c5 0 5-6 7-6s2 6 7 6" stroke="#9a8f80" stroke-width="1.4" fill="none"/>',
    zajezdnia: '<rect x="1" y="5" width="16" height="11" fill="#eef0f2" stroke="#3f7f74"/><rect x="0" y="3" width="18" height="3" fill="#5fb7a8"/><rect x="3" y="8" width="12" height="5" rx="1" fill="#5fb7a8"/><rect x="4" y="9" width="10" height="2" fill="#2f4f57"/>',
    tir: '<rect x="0" y="6" width="13" height="6" fill="#e6dccd" stroke="#8a7f70"/><path d="M13 5h3l2 3v4h-5z" fill="#f08a5d"/><circle cx="2" cy="14" r="1.6" fill="#3d3a3a"/><circle cx="6" cy="14" r="1.6" fill="#3d3a3a"/><circle cx="15" cy="14" r="1.6" fill="#3d3a3a"/>',
    tirc: '<rect x="0" y="2" width="13" height="10" fill="#f4ede2" stroke="#8a7f70"/><rect x="0" y="2" width="13" height="2" fill="#f08a5d"/><path d="M13 5h3l2 3v4h-5z" fill="#f08a5d"/><circle cx="2" cy="14" r="1.6" fill="#3d3a3a"/><circle cx="6" cy="14" r="1.6" fill="#3d3a3a"/><circle cx="15" cy="14" r="1.6" fill="#3d3a3a"/>',
    ship: '<path d="M1 11h16l-3 5H4z" fill="#3f6e8c"/><rect x="5" y="6" width="7" height="5" fill="#f6efe3" stroke="#6f7f8f"/><rect x="7" y="2" width="2.2" height="4" fill="#e9573f"/><path d="M0 17c2-1.2 4-1.2 6 0s4 1.2 6 0 4-1.2 6 0" stroke="#7fb7d6" stroke-width="1.2" fill="none"/>',
    port: '<rect x="0" y="12" width="18" height="6" fill="#7fb7d6"/><rect x="1" y="5" width="9" height="7" fill="#efe3cf" stroke="#4f8fb3"/><path d="M0 6l5.5-4 5.5 4" fill="#4f8fb3"/><path d="M13 2v10M13 3h4" stroke="#3f3a36" stroke-width="1.4"/><path d="M16 3v4" stroke="#3f3a36"/><rect x="10" y="11" width="8" height="2" fill="#8a6a4a"/>',
    przystanek: '<rect x="2" y="4" width="11" height="2" fill="#2f4f57"/><rect x="3" y="6" width="1.4" height="10" fill="#6f7278"/><rect x="11" y="6" width="1.4" height="10" fill="#6f7278"/><rect x="4.4" y="7" width="6.6" height="6" fill="#cfe9f2" opacity="0.8"/><rect x="4" y="13" width="7" height="1.3" fill="#8a6a4a"/><circle cx="15.5" cy="5" r="2.4" fill="#f2c14e" stroke="#3f3a36" stroke-width="0.8"/><rect x="15" y="7.4" width="1" height="9" fill="#3f3a36"/>',
    canister: '<path d="M4 4.5h7l3.5 3.5v8.2a1 1 0 01-1 1H4a1 1 0 01-1-1V5.5a1 1 0 011-1z" fill="#d9483b" stroke="#3f3a36" stroke-width="1"/><path d="M5 2h4.5v2.5H5z" fill="#3f3a36"/><path d="M11.5 4.5l1.5-2h2.5" stroke="#3f3a36" stroke-width="1.1" fill="none"/><path d="M5.5 8.5l6 6M11.5 8.5l-6 6" stroke="#f6efe3" stroke-width="1.4"/>',
    garaz: '<rect x="1" y="5" width="16" height="11" fill="#eef0f2" stroke="#6f8297"/><rect x="0" y="3" width="18" height="3" fill="#6f8fa8"/><path d="M4 9h10M4 11h10M4 13h10" stroke="#6f8297"/>',
    buy: '<circle cx="9" cy="9" r="8" fill="#7fb069"/><path d="M9 4v10M4 9h10" stroke="#fff" stroke-width="2.4"/>',
    sell: '<circle cx="9" cy="9" r="8" fill="#e5a76a"/><path d="M4 9h10" stroke="#fff" stroke-width="2.4"/>',
    bus: '<rect x="1" y="3" width="16" height="10" rx="2" fill="#5fb7a8"/><rect x="2" y="5" width="14" height="3" fill="#2f4f57"/><circle cx="5" cy="14" r="2" fill="#3d3a3a"/><circle cx="13" cy="14" r="2" fill="#3d3a3a"/>',
    silos: '<rect x="2" y="5" width="6" height="12" rx="1" fill="#eeeae0" stroke="#9a8f80"/><path d="M2 5l3-4 3 4z" fill="#d9c27a"/><rect x="10" y="7" width="6" height="10" rx="1" fill="#eeeae0" stroke="#9a8f80"/><path d="M10 7l3-4 3 4z" fill="#d9c27a"/>',
    droga: '<path d="M5 17L8 1h2l3 16z" fill="#bdb8ae"/><path d="M9 3v2M9 8v2M9 13v2" stroke="#fff" stroke-width="1.4"/><circle cx="15" cy="4" r="3" fill="#7fb069"/><path d="M15 2.4v3.2M13.4 4h3.2" stroke="#fff" stroke-width="1.2"/>',
    znak: '<path d="M8.2 9h1.6v9H8.2z" fill="#8a9099"/><circle cx="9" cy="6" r="5.5" fill="#fff" stroke="#e9573f" stroke-width="2"/><rect x="6" y="5" width="6" height="2.4" rx="1" fill="#3d3a3a"/>',
    autostrada: '<path d="M2 17L6 1h6l4 16z" fill="#8f8b85"/><path d="M9 2v15" stroke="#e9e4da" stroke-width="1.4"/><path d="M6.5 4v2M6 9v2M5.5 14v2M11.5 4v2M12 9v2M12.5 14v2" stroke="#fff" stroke-width="1"/>',
    zjazd: '<path d="M2 17V1h4v16z" fill="#8f8b85"/><path d="M6 13c4 0 6-3 6-7V1h4v5c0 6-4 11-10 11z" fill="#cfcac0"/><path d="M13 3v3" stroke="#fff" stroke-width="1"/>',
    wewn: '<path d="M2 17L6 1h6l4 16z" fill="#c9c0ae"/><path d="M2 17L6 1M16 17L12 1" stroke="#f2c14e" stroke-width="1.6"/><rect x="7" y="7" width="4" height="4" fill="#9a8f80"/>',
    yield: '<path d="M1.5 2.5h15L9 16z" fill="#fff" stroke="#e9573f" stroke-width="2.2" stroke-linejoin="round"/>',
    prio: '<path d="M9 1l8 8-8 8-8-8z" fill="#fff" stroke="#9a9ca6" stroke-width="0.8"/><path d="M9 4l5 5-5 5-5-5z" fill="#f2c14e"/>',
    station: '<rect x="1" y="9" width="16" height="4" fill="#d9cfc0"/><rect x="1" y="3" width="16" height="2" fill="#4f8fb3"/><path d="M2 5v4M16 5v4" stroke="#6f7a84" stroke-width="1.4"/><rect x="4" y="9" width="3" height="1.2" fill="#f2c14e"/><rect x="11" y="9" width="3" height="1.2" fill="#f2c14e"/>',
    yard: '<rect x="2" y="6" width="5" height="11" rx="1" fill="#e6e2d8" stroke="#9a8f80"/><path d="M2 6l2.5-3 2.5 3z" fill="#c98b4e"/><path d="M9 9l4-3 4 3v8H9z" fill="#efe3cf" stroke="#9a8f80"/>',
    rondo: '<circle cx="9" cy="9" r="7.5" fill="#bdb8ae"/><circle cx="9" cy="9" r="3.2" fill="#9fcf7a" stroke="#fff" stroke-width="1"/><path d="M9 0v3M9 15v3M0 9h3M15 9h3" stroke="#bdb8ae" stroke-width="3"/><path d="M13 4.5l1.5-1 .2 1.8" stroke="#fff" stroke-width="1" fill="none"/>',
    magazyn: '<path d="M1 8l8-5 8 5v8H1z" fill="#c98b4e"/><rect x="4" y="9" width="10" height="7" fill="#efe3cf"/><path d="M4 11h10M4 13h10" stroke="#9a8f80"/>',
    route: '<circle cx="3" cy="14" r="2.5" fill="#f08a5d"/><circle cx="15" cy="4" r="2.5" fill="#7fb069"/><path d="M4 12C8 12 6 5 13 5" stroke="#3f3a36" stroke-width="1.6" fill="none" stroke-dasharray="2 1.5"/>',
    up: '<path d="M9 1.5l7 7.8h-4.2v7.2H6.2V9.3H2z" fill="#7fb069" stroke="#161616" stroke-width="1.3" stroke-linejoin="round"/>',
    tools: '<path d="M3.2 15.6l7.6-7.6" stroke="#8a5a3c" stroke-width="2.4" stroke-linecap="round"/><path d="M8.4 3.6l3.2-1.4 4.2 4.2-1.4 3.2-2.2-.6-2.6-2.6z" fill="#5d6670" stroke="#2f3338" stroke-width=".8"/><path d="M14.6 15.4L8 8.8" stroke="#c9cfd6" stroke-width="1.4"/><path d="M15.8 16.6l-2.6-2.6" stroke="#e07a5f" stroke-width="3" stroke-linecap="round"/><path d="M8 8.8l-1.4-1.4" stroke="#2f3338" stroke-width="1"/>',
    target: '<circle cx="9" cy="9" r="8" fill="#e23b3b" stroke="#7a1f1f" stroke-width=".8"/><circle cx="9" cy="9" r="5.6" fill="#fff"/><circle cx="9" cy="9" r="3.3" fill="#e23b3b"/><circle cx="9" cy="9" r="1.2" fill="#fff"/>',
    motorway: '<rect x=".8" y=".8" width="16.4" height="16.4" rx="2.5" fill="#1f5fae" stroke="#fff" stroke-width=".9"/><path d="M5.2 15.5L7.6 6.5h2.8l2.4 9" fill="#fff"/><path d="M9 7.5v1.6M9 10.6v1.6M9 13.6v1.6" stroke="#1f5fae" stroke-width=".9"/><path d="M3 6.2h12v1.7H3z" fill="#fff"/><path d="M4 7.9v1.6M14 7.9v1.6" stroke="#fff" stroke-width="1.2"/>',
    spk: '<path d="M2 6.5h3.2L9.5 3v12L5.2 11.5H2z" fill="#3f3a36"/><path d="M11.8 6.2q1.6 2.8 0 5.6M14 4.4q3 4.6 0 9.2" stroke="#3f3a36" stroke-width="1.5" fill="none" stroke-linecap="round"/>',
    spkoff: '<path d="M2 6.5h3.2L9.5 3v12L5.2 11.5H2z" fill="#8f8780"/><path d="M12 6.5l4.5 5M16.5 6.5l-4.5 5" stroke="#c9603a" stroke-width="1.7" stroke-linecap="round"/>',
    chart: '<rect x="1" y="1" width="16" height="16" rx="2.5" fill="#fff" stroke="#3f3a36" stroke-width="1"/><rect x="3.5" y="10" width="2.6" height="5" fill="#7fb069"/><rect x="7.7" y="7" width="2.6" height="8" fill="#f2c14e"/><rect x="11.9" y="4" width="2.6" height="11" fill="#e07a5f"/><path d="M3 8l4.5-3 4 2 4-4" stroke="#3f3a36" stroke-width="1.2" fill="none"/>',
    fuelst: '<rect x="3" y="3" width="8" height="13" rx="1" fill="#e9573f"/><rect x="4.5" y="4.5" width="5" height="4" fill="#fff"/><path d="M11 7h2.5v6.5a1.2 1.2 0 002.4 0V6l-2-2" stroke="#3f3a36" stroke-width="1.2" fill="none"/>',
    repair: '<path d="M12.5 2a4 4 0 00-3.8 5.2L2.5 13.4a1.5 1.5 0 002.1 2.1l6.2-6.2A4 4 0 0016 5.5l-2.2 2.2-2-.5-.5-2L13.5 3A4 4 0 0012.5 2z" fill="#6f7a84" stroke="#2f3338" stroke-width=".7"/>',
    lock: '<rect x="3.5" y="8" width="11" height="8.5" rx="1.6" fill="#161616"/><path d="M5.8 8V5.8a3.2 3.2 0 016.4 0V8" stroke="#161616" stroke-width="1.8" fill="none"/><circle cx="9" cy="12" r="1.3" fill="#f2ede4"/>',
    borders: '<path d="M2 3h6v5h8v7H2z" fill="#e8e1f8" stroke="#6a5acd" stroke-width="1.4" stroke-dasharray="2.2 1.4"/>',
    park: '<rect x="1" y="1" width="16" height="16" rx="2" fill="#5b5f66"/><path d="M5 2v14M13 2v14" stroke="#fff" stroke-width="1.2"/><path d="M7.4 13V5h2.6a2.3 2.3 0 010 4.6H7.4" fill="none" stroke="#fff" stroke-width="1.6"/>',
    gate: '<rect x="2" y="5" width="3" height="12" fill="#6f7a84"/><rect x="13" y="5" width="3" height="12" fill="#6f7a84"/><path d="M5 8h8" stroke="#f2c14e" stroke-width="2.4" stroke-dasharray="2 2"/><path d="M5 8h8" stroke="#222" stroke-width="2.4" stroke-dasharray="2 2" stroke-dashoffset="2"/><path d="M6 13h6M10 11l2 2-2 2" stroke="#7fd17f" stroke-width="1.4" fill="none"/>',
    del: '<path d="M3 3l12 12M15 3L3 15" stroke="#c9603a" stroke-width="2.6"/>',
    back: '<path d="M11 3L4 9l7 6" stroke="#3f3a36" stroke-width="2.4" fill="none"/>',
    train: '<rect x="3" y="4" width="6" height="8" fill="#3f6e8c"/><rect x="9" y="7" width="7" height="5" rx="2" fill="#3f6e8c"/><rect x="11" y="4" width="2" height="3" fill="#2d2b2b"/><path d="M1 15h16" stroke="#6f7278" stroke-width="1.5"/><circle cx="6" cy="13" r="1.8" fill="#3d3a3a"/><circle cx="13" cy="13" r="1.8" fill="#3d3a3a"/>',
  }[k];
  return `<svg class="ic" width="22" height="22" viewBox="0 0 18 18">${d}</svg>`;
}

// ---- Build the HUD ----------------------------------------------------------------------------------------
function initUI() {
  const hud = el('div', '', ''); hud.id = 'hud'; document.body.appendChild(hud);
  hud.innerHTML = `
  <div id="labels"></div>
  <div id="top" class="card">
    <div class="stat"><span class="k">Kasa</span><b id="money"></b></div>
    <div class="stat" id="valueStat"><span class="k">Wartość firmy</span><b id="value"></b></div>
    <div class="stat"><span class="k" id="date"></span><b id="clock"></b></div>
    <div class="stat"><span class="k" id="townName">Mieszkańcy</span><b id="pop"></b></div>
    <div class="btns">
      <button id="bPause" title="Spacja">II</button><button data-speed="1">1×</button><button data-speed="2">2×</button><button data-speed="3">3×</button>
      <button id="bTree" class="accent" title="T">Drzewko inwestycji</button><span id="sndWrap"><button id="bMute" title="Muzyka i dźwięki (M: wycisz)" aria-label="Dźwięk">${vicon('spk')}</button><div id="sndMenu" class="card hidden"><label>Muzyka <input id="vMus" type="range" min="0" max="100"></label><label>Efekty <input id="vFx" type="range" min="0" max="100"></label><label><span>Wycisz wszystko (M)</span><input id="vMute" type="checkbox"></label></div></span>
    </div>
  </div>
  <div id="left">
    <div class="tab" data-tab="g"><div id="goals" class="card tabb"></div><button class="tabh" title="Cele" aria-label="Cele">${vicon('target')}</button></div>
    <div class="tab" data-tab="r"><div id="routes" class="card tabb"><h3>Spedycja <span id="fleetCount" class="fc"></span></h3><div id="routeList"></div></div><button class="tabh" title="Spedycja" aria-label="Spedycja">${vicon('motorway')}</button></div>
    <div class="tab" data-tab="s"><button class="tabh" id="bStats" title="Finanse, statystyki i kredyt" aria-label="Statystyki">${vicon('chart')}</button></div>
  </div>
  <div id="stats" class="hidden"><div class="card statcard"><div class="treehead"><h2>Finanse i statystyki</h2><span class="dim" id="statMode"></span><button id="statsClose" class="xbtn" title="Zamknij (Esc)" aria-label="Zamknij">X</button></div><div id="statsBody"></div></div></div>
  <div id="right"><div id="hintBox" class="card"><button id="bHints" title="Podpowiedzi (H)" aria-label="Podpowiedzi">?</button><div id="hintBody"><div id="hintTabs"><button class="mini" data-ht="hint">Podpowiedzi</button><button class="mini" data-ht="gar">Garaż</button><button class="mini" data-ht="rules">Zasady</button></div><div id="hintPane"><div id="fleet"></div><div id="hint"></div></div><div id="garPane" class="hidden">${GARAGE_HELP}<div id="garSim"></div></div><div id="rulesPane" class="hidden">${RULES_HELP()}</div></div></div><div id="panel" class="card hidden"></div></div>
  <div id="zoomBox" class="card"><button id="bZoomIn" title="Przybliż (+)" aria-label="Przybliż">+</button><button id="bZoomOut" title="Oddal (−)" aria-label="Oddal">−</button></div>
  <div id="radial" class="hidden"></div>
  <div id="bottom"><div id="buildWrap"><button id="bBuild" class="vbtn build accent" title="Budowa i infrastruktura">${vicon('tools')}<span>Buduj</span></button><div id="buildMenu" class="card hidden"></div></div><button id="bBorders" class="vbtn" title="B: granice miast i osiedli">${vicon('borders')}<span>Granice</span></button><div id="opts" class="card hidden"></div></div>
  <div id="toasts"></div>
  <div id="tree" class="hidden"><div class="card treecard"><div class="treehead"><h2>Drzewko inwestycji</h2><span id="treeMoney"></span><button id="treeClose" class="xbtn" title="Zamknij (T)" aria-label="Zamknij">X</button></div><div id="treeBody"></div></div></div>
  <div id="overlay"></div>`;
  // One drop-down Buduj button: it opens two groups, Budowa (buildings) and Infrastruktura (roads), each opening in turn.
  for (const [id, name, types] of BUILD_GROUPS) {
    const grp = el('div', 'grp'), head = el('button', 'grph', `<span>${name}</span><i>▸</i>`), body = el('div', 'grpb');
    head.dataset.grp = id; grp.dataset.grp = id;
    head.onclick = () => { U.grp = U.grp === id ? null : id; sfx('click'); };
    for (const type of types) {
      const b = el('button', 'vbtn build', vicon(type) + '<span></span>'); b.dataset.build = type;
      b.onclick = () => {
        const t = BUILDS[type].tech; if (t && !S.tech[t]) { toast('Odblokuj w drzewku: ' + (TECH.find(x => x.id === t) || {}).name, 'err'); return; }
        U.build = U.build === type ? null : type; U.pending = null; U.radial = null; U.place = null; U.menu = false; sfx('click');
      };
      body.appendChild(b);
    }
    grp.append(head, body); $('#buildMenu').appendChild(grp);
  }
  $('#bBuild').onclick = () => { U.menu = !U.menu; if (U.menu && !U.grp) U.grp = BUILD_GROUPS.find(g => g[2].includes(U.build)) ? BUILD_GROUPS.find(g => g[2].includes(U.build))[0] : null; sfx('click'); };
  $('#bHints').onclick = () => { U.hints = !U.hints; sfx('click'); };
  $('#hintTabs').addEventListener('pointerdown', e => { const b = e.target.closest('[data-ht]'); if (b) { U.htab = b.dataset.ht; sfx('click'); } });
  document.querySelectorAll('#left .tabh').forEach(b => b.onclick = () => { const t = b.parentNode; if (t.dataset.tab === 's') { toggleStats(); return; } t.classList.toggle('open'); sfx('click'); });
  $('#statsClose').onclick = () => toggleStats(false);
  $('#stats').addEventListener('pointerdown', e => {
    if (e.target.id === 'stats') { toggleStats(false); return; }
    const b = e.target.closest('[data-loan]'); if (!b) return;
    const n = b.dataset.loan, r = n === 'all' ? repayLoan(S, S.loan) : +n > 0 ? takeLoan(S, +n) : repayLoan(S, -n);
    if (r.err) { toast(r.err, 'err'); } else { toast(+n > 0 ? `Kredyt: +${money(r.ok)}` : `Spłacono ${money(r.ok)}`, 'good'); sfx('click'); }
    drawStats();
  });
  $('#bZoomIn').onclick = () => zoomBy(1 / tune.zoom_step); $('#bZoomOut').onclick = () => zoomBy(tune.zoom_step);
  $('#goals').addEventListener('pointerdown', e => { const c = e.target.closest('[data-con]'); if (c) { if (acceptContract(S, S.contracts.find(k => k.id === +c.dataset.con))) { toast('Kontrakt przyjęty: zegar ruszył', 'good'); sfx('click'); } drawGoals(); return; } const h = e.target.closest('[data-g]'); if (!h) return; U.gshut = U.gshut || {}; U.gshut[h.dataset.g] = !U.gshut[h.dataset.g]; sfx('click'); drawGoals(); });
  $('#bPause').onclick = () => { scene = scene === 'pause' ? 'play' : 'pause'; };
  hud.querySelectorAll('[data-speed]').forEach(b => b.onclick = () => { S.speed = +b.dataset.speed; if (scene === 'pause') scene = 'play'; });
  $('#bTree').onclick = () => toggleTree();
  $('#treeClose').onclick = () => toggleTree(false);
  $('#bMute').onclick = () => { U.snd = !U.snd; sfx('click'); };
  $('#vMus').value = Math.round(musicVol() * 100); $('#vFx').value = Math.round(fxVol * 100);
  $('#vMus').oninput = e => { startAudio(); setVolumes(e.target.value / 100); };
  $('#vFx').oninput = e => { startAudio(); setVolumes(undefined, e.target.value / 100); };
  $('#vMute').onchange = e => setMuted(e.target.checked);
  $('#bBorders').onclick = () => toggleBorders();
  $('#opts').addEventListener('pointerdown', e => {
    const b = e.target.closest('[data-sign]'); if (b) { U.signKind = b.dataset.sign; sfx('click'); }
    const r = e.target.closest('[data-ramp]'); if (r) { U.rampSize = r.dataset.ramp.split('x').map(Number); sfx('click'); }
    const w = e.target.closest('[data-wagons]'); if (w) { U.wagons = +w.dataset.wagons; sfx('click'); }
    if (e.target.closest('[data-rot]')) { U.rot = U.rot ? 0 : 1; sfx('click'); }
    const dp = e.target.closest('[data-depot]'); if (dp) { U.depotBig = dp.dataset.depot === '1'; sfx('click'); }
    if (e.target.closest('[data-linedone]') && U.line) finishLine();
    if (e.target.closest('[data-lineundo]') && U.line) { U.line.stops.pop(); S.dirty.stops = true; sfx('click'); }
  });
  for (const id of ['top', 'left', 'right', 'bottom', 'tree', 'radial', 'zoomBox', 'stats']) { const e = $('#' + id); e.addEventListener('pointerdown', ev => ev.stopPropagation()); e.addEventListener('wheel', ev => ev.stopPropagation()); }
}

/** The statistics window: it covers most of the map, greys what is behind it and stops time while open. */
function toggleStats(on) { U.stats = on === undefined ? !U.stats : on; $('#stats').classList.toggle('hidden', !U.stats); sfx('click'); if (U.stats) drawStats(); }
/** A small SVG chart: bars for each series side by side per day, or lines. */
function svgChart(days, series, kind, fmt = money, w = 460, h = 150) {
  const vals = series.flatMap(s => s.v), mx0 = Math.max(1, ...vals), mn0 = Math.min(0, ...vals);
  // Lines show change: their scale starts near their lowest value, not at zero.
  const lo = Math.min(...vals), span = Math.max(1, mx0 - lo), mx = kind === 'line' ? mx0 + span * 0.1 : mx0, mn = kind === 'line' ? Math.max(mn0, lo - span * 0.1 - (mx0 === lo ? 1 : 0)) : mn0, pad = 26, iw = w - pad - 6, ih = h - 24;
  const y = v => 6 + ih * (1 - (v - mn) / (mx - mn || 1)), n = Math.max(1, days.length);
  let g = `<line x1="${pad}" y1="${y(0)}" x2="${w - 4}" y2="${y(0)}" stroke="#d9cfc0"/>`;
  g += `<text x="2" y="12" font-size="10" fill="#7d746b">${fmt(mx0)}</text>`; if (kind === 'line') g += `<text x="2" y="${(6 + ih - 2).toFixed(0)}" font-size="10" fill="#7d746b">${fmt(lo)}</text>`;
  if (kind === 'bar') {
    const bw = iw / n / (series.length + 0.6);
    series.forEach((s, k) => s.v.forEach((v, i) => { const x = pad + i * iw / n + k * bw + bw * 0.3, a = y(Math.max(0, v)), b = y(Math.min(0, v)); g += `<rect x="${x.toFixed(1)}" y="${a.toFixed(1)}" width="${(bw * 0.9).toFixed(1)}" height="${Math.max(0.5, b - a).toFixed(1)}" fill="${s.c}"><title>Dzień ${days[i]}: ${s.n} ${fmt(v)}</title></rect>`; }));
  } else series.forEach(s => { const pts = s.v.map((v, i) => `${(pad + (i + 0.5) * iw / n).toFixed(1)},${y(v).toFixed(1)}`).join(' '); g += `<polyline points="${pts}" fill="none" stroke="${s.c}" stroke-width="2"/>`; });
  days.forEach((d, i) => { if (n <= 14 || i % 2 === 0) g += `<text x="${(pad + (i + 0.5) * iw / n).toFixed(1)}" y="${h - 4}" font-size="10" text-anchor="middle" fill="#7d746b">${d}</text>`; });
  const leg = series.map(s => `<span class="leg"><i style="background:${s.c}"></i>${s.n}</span>`).join('');
  return `<div class="legend">${leg}</div><svg width="100%" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" class="chart">${g}</svg>`;
}
function drawStats() {
  const H = S.hist.slice(-14), days = H.map(x => x.day), body = $('#statsBody');
  $('#statMode').textContent = S.sim ? 'Tryb: symulacja' : 'Tryb: rekreacja';
  let h = '<div class="sgrid">';
  if (!H.length) h += '<div class="sbox wide"><p class="dim">Wykresy pojawią się po pierwszym pełnym dniu.</p></div>';
  else {
    h += `<div class="sbox"><h4>Przychody i koszty (ostatnie ${H.length} dni)</h4>${svgChart(days, [{ n: 'przychód', c: '#7fb069', v: H.map(x => Math.round(x.inc)) }, { n: 'koszty', c: '#e07a5f', v: H.map(x => Math.round(x.exp)) }], 'bar')}</div>`;
    h += `<div class="sbox"><h4>Wartość firmy</h4>${svgChart(days, [{ n: 'wartość', c: '#6a5acd', v: H.map(x => x.value) }], 'line')}</div>`;
    h += `<div class="sbox"><h4>Mieszkańcy</h4>${svgChart(days, [{ n: 'razem', c: '#4f8fb3', v: H.map(x => x.pop) }], 'line', n => Math.round(n).toLocaleString('pl-PL'))}</div>`;
    const last = H[H.length - 1], by = Object.entries(last.by || {}).sort((a, b) => b[1] - a[1]);
    h += `<div class="sbox"><h4>Dzień ${last.day}: skąd pieniądze i na co</h4><table class="stab">${by.map(([k, v]) => `<tr><td>${k}</td><td class="${v < 0 ? 'neg' : 'pos'}">${v < 0 ? '−' : '+'}${money(Math.abs(v))}</td></tr>`).join('')}</table></div>`;
  }
  // Routes, best first, from yesterday's takings and upkeep.
  const last = H[H.length - 1], rs = S.routes.map(r => { const y = last && (last.routes || []).find(x => x.id === r.id); return { r, inc: y ? y.inc : r.incY || 0, up: y ? y.up : r.vehicles.reduce((n, v) => n + vcfg(v.kind, 'upkeep'), 0) }; })
    .sort((a, b) => (b.inc - b.up) - (a.inc - a.up));
  h += `<div class="sbox wide"><h4>Ranking tras (wczoraj)</h4>${rs.length ? `<table class="stab"><tr><th>Trasa</th><th>Pojazdy</th><th>Przychód</th><th>Utrzymanie</th><th>Zysk</th></tr>${rs.map(({ r, inc, up }) => `<tr><td>${icon(r.cargo)} ${r.name || nameOf(S, r.from) + ' → ' + nameOf(S, r.to)}</td><td>${vicon(r.kind)}×${r.vehicles.length}</td><td>${money(inc)}</td><td>${money(up)}</td><td class="${inc - up < 0 ? 'neg' : 'pos'}">${inc - up < 0 ? '−' : '+'}${money(Math.abs(inc - up))}</td></tr>`).join('')}</table>` : '<p class="dim">Brak tras.</p>'}</div>`;
  const cov = S.busCov || 0;
  h += `<div class="sbox"><h4>Autobusy miejskie</h4><p>Przystanki na liniach sięgają <b>${Math.round(cov * 100)}%</b> domów, więc na ulice wyjeżdża o <b>${Math.round(Math.min(0.3, tune.bus_car_cut) * cov * 100)}%</b> mniej aut.</p><p class="dim">Każdy przystanek obejmuje kwadrat 3×3. Auta zawsze zostają co najmniej 70% ruchu.</p></div>`;
  // The bank.
  if (S.sim) {
    const F = S.hist.filter(x => x.fuel).slice(-14);
    h += `<div class="sbox"><h4>Cena paliwa: dziś ${Math.round(S.fuelPrice * 100)}% ceny bazowej</h4>${F.length > 1 ? svgChart(F.map(x => x.day), [{ n: 'cena paliwa %', c: '#e9573f', v: F.map(x => Math.round(x.fuel * 100)) }], 'line', n => Math.round(n) + '%') : '<p class="dim">Wykres po kilku dniach. Tanie paliwo kupisz na zapas w garażu ze stacją firmową.</p>'}</div>`;
    const Rv = S.rival;
    h += `<div class="sbox"><h4>Konkurencja</h4>${Rv ? `<p><b>${Rv.name}</b>: ${Rv.routes.length} tras, ${Rv.routes.reduce((n, r) => n + r.vehicles.length, 0)} ciężarówek · kasa ${money(Rv.money)} · wczoraj zarobiła ${money(Rv.incY)}</p><p class="dim">Wozi z zakładów, z których nie masz tras. Otwórz trasę z zakładu pierwszy, a ten zostanie twój.</p>` : `<p class="dim">Na razie nikt. Konkurencja przyjdzie ${tune.rival_day}. dnia.</p>`}</div>`;
  }
  const mx = loanMax(S), free = Math.max(0, mx - S.loan), st = tune.loan_step;
  h += `<div class="sbox wide loan"><h4>Kredyt w banku</h4><p>Zadłużenie: <b>${money(S.loan)}</b> z ${money(mx)} · odsetki ${(tune.loan_rate * 100).toFixed(1)}% dziennie = <b>${money(S.loan * tune.loan_rate)}</b>/dzień</p>
    <div class="row">${[1, 2, 5].map(k => `<button class="mini" data-loan="${st * k}" ${free < st * k ? 'disabled' : ''}>Weź ${money(st * k)}</button>`).join('')}
    <button class="mini" data-loan="-${st}" ${!S.loan || S.money < Math.min(st, S.loan) ? 'disabled' : ''}>Spłać ${money(Math.min(st, S.loan || st))}</button><button class="mini" data-loan="all" ${!S.loan || S.money < S.loan ? 'disabled' : ''}>Spłać całość</button></div></div>`;
  h += '</div>';
  if (body._h !== h) { body._h = h; body.innerHTML = h; }
}
function toggleBorders() { U.borders = !U.borders; toast(U.borders ? 'Granice miast i osiedli: widoczne' : 'Granice miast: ukryte', ''); }
function toggleTree(on) { U.tree = on === undefined ? !U.tree : on; $('#tree').classList.toggle('hidden', !U.tree); if (U.tree) drawTree(); }

// ---- Toasts and money pops ------------------------------------------------------------------------------------
/** A notice in the middle at the top, with its sound: positive (good, or tone 'pos'), negative (err) or neutral. */
function toast(text, kind = '', tone) {
  if (kind !== 'win') sfx(tone === 'pos' || kind === 'good' ? 'notePos' : kind === 'err' ? 'noteNeg' : 'noteNeu');
  const t = el('div', 'toast ' + kind, text); $('#toasts').prepend(t);
  setTimeout(() => t.classList.add('out'), kind === 'summary' ? 7000 : 4200); setTimeout(() => t.remove(), kind === 'summary' ? 7600 : 4800);
  while ($('#toasts').children.length > 5) $('#toasts').lastChild.remove();
}
function drainToasts() {
  while (S.toasts.length) {
    const t = S.toasts.shift(); if (!t) continue;
    toast(t.text, t.summary ? 'summary' : t.win ? 'win' : t.goal ? 'good' : t.bad ? 'err' : '', t.pos ? 'pos' : undefined);
    if (t.at) { R.view.tx = t.at.x + 1; R.view.tz = t.at.z + 1; }
  }
}

// ---- Per-frame HUD update --------------------------------------------------------------------------------------
function industryAt(t) {
  if (t < 0) return null;
  if (S.occ[t]) return S.industries[S.occ[t] - 1];
  return S.industries.find(i => i.station === t) || null;
}
function validTargets() {
  if (!U.pending) return [];
  return S.industries.filter(i => !routeCargo(S, U.pending, i, U.mode).err);
}

/** A horn now and then when the camera is close over a jam: several stuck vehicles near the view's centre. */
function hornCheck(dt) {
  U.hornIn = (U.hornIn || 0) - dt;
  if (U.hornIn > 0 || R.view.zoom > tune.horn_zoom) return;
  const r = R.view.zoom * 0.7, near = v => Math.abs(v.x - R.view.tx) < r && Math.abs(v.z - R.view.tz) < r;
  let stuck = 0; for (const v of S.cars) if (v.still > 0.8 && near(v)) stuck++;
  for (const v of S.vehicles) if (onRoad(v) && v.state === 'drive' && v.still > 0.8 && near(v)) stuck++;
  if (stuck < 3) { U.hornIn = 0.5; return; }
  const k = (U.hornN = (U.hornN || 0) + 1);
  U.hornIn = tune.horn_gap * (0.6 + ((k * 0.618) % 1) * 0.8); // irregular, without the game's random numbers
  sfx(k % 3 ? 'horn' : 'horn2');
}
function updateUI(force) {
  drainToasts();
  const h = hourOf(S), hh = Math.floor(h), mm = Math.floor((h - hh) * 60);
  $('#money').textContent = money(S.money); $('#money').className = S.money < 0 ? 'neg' : '';
  $('#value').textContent = money(companyValue(S));
  $('#date').textContent = 'Dzień ' + S.day + ', ' + ['poniedziałek', 'wtorek', 'środa', 'czwartek', 'piątek', 'sobota', 'niedziela'][(S.day - 1) % 7]; $('#clock').textContent = `${String(hh).padStart(2, '0')}:${String(mm - mm % 5).padStart(2, '0')}`;
  const nv = S.towns.length - 1, pl = nv === 1 ? 'osiedle' : nv % 10 >= 2 && nv % 10 <= 4 && (nv % 100 < 12 || nv % 100 > 14) ? 'osiedla' : 'osiedli';
  $('#pop').textContent = S.pop + (nv ? ` (+${nv} ${pl})` : ''); $('#townName').textContent = S.town.name;
  $('#bBorders').classList.toggle('on', U.borders);
  document.querySelectorAll('[data-speed]').forEach(b => b.classList.toggle('on', +b.dataset.speed === S.speed && scene === 'play'));
  $('#bPause').classList.toggle('on', scene === 'pause'); $('#bMute').classList.toggle('on', muted || !!U.snd); { const bt = muted ? 'off' : 'on'; if ($('#bMute').dataset.st !== bt) { $('#bMute').dataset.st = bt; $('#bMute').innerHTML = vicon(muted ? 'spkoff' : 'spk'); $('#bMute').title = muted ? 'Dźwięk wyłączony (M: włącz)' : 'Dźwięk włączony (M: wycisz)'; } }
  { const gs = S.sim ? GARAGE_HELP_SIM : ''; if ($('#garSim')._h !== gs) { $('#garSim')._h = gs; $('#garSim').innerHTML = gs; } }
  { const ht = U.htab || 'hint'; $('#hintPane').classList.toggle('hidden', ht !== 'hint'); $('#garPane').classList.toggle('hidden', ht !== 'gar'); $('#rulesPane').classList.toggle('hidden', ht !== 'rules'); document.querySelectorAll('#hintTabs [data-ht]').forEach(b => b.classList.toggle('on', b.dataset.ht === ht)); }
  $('#sndMenu').classList.toggle('hidden', !U.snd); $('#vMute').checked = muted;
  $('#buildMenu').classList.toggle('hidden', !U.menu); $('#bBuild').classList.toggle('on', !!U.menu || !!U.build);
  document.querySelectorAll('#buildMenu .grp').forEach(g => g.classList.toggle('open', U.grp === g.dataset.grp));
  const bl = U.build ? 'Buduj: ' + buildName(U.build) : 'Buduj'; if ($('#bBuild').lastChild.textContent !== bl) $('#bBuild').lastChild.textContent = bl;
  document.querySelectorAll('[data-build]').forEach(b => {
    const type = b.dataset.build, t = BUILDS[type].tech;
    b.classList.toggle('on', U.build === type); b.classList.toggle('locked', !!(t && !S.tech[t]));
    const txt = type === 'wyburz' ? `Wyburz (zwrot ${Math.round(tune.demolish_refund * 100)}%)` : buildName(type) + ' ' + money(BUILDS[type].cost()); if (b.lastChild.textContent !== txt) b.lastChild.textContent = txt;
  });
  const idle = Object.keys(VEHICLE).filter(k => VEHICLE[k].road && idleCount(S, k));
  const gs = garages(S), used = gs.reduce((n, g) => n + garageUsed(S, g), 0);
  const ft = garages(S).length ? (idle.length ? 'Wolne: ' + idle.map(k => `${vicon(k)}${idleCount(S, k)}`).join(' ') : 'Brak wolnych pojazdów') + `<br>Garaże i zajezdnie: ${used}/${gs.reduce((n, g) => n + gSlots(g), 0)}` : 'Najpierw postaw garaż';
  if ($('#fleet').innerHTML !== ft) $('#fleet').innerHTML = ft;
  const now = performance.now();
  if (force || now - U.lastPanel > 200) { U.lastPanel = now; drawGoals(); drawRoutes(); if (U.tree) drawTree(); if (U.stats) drawStats(); }
  if (U.camGoal) { // ease the view onto the building whose ring menu is open
    const v = R.view, dx = U.camGoal[0] - v.tx, dz = U.camGoal[1] - v.tz;
    v.tx += dx * 0.15; v.tz += dz * 0.15; if (Math.abs(dx) + Math.abs(dz) < 0.05) U.camGoal = null;
  }
  drawPanel(); drawHint(); drawLabels(); drawFloaters(); drawRadial();
  const frames = [];
  if (U.sel) frames.push({ ind: U.sel, color: '#ffffff' });
  if (U.pending) { frames.push({ ind: U.pending, color: '#f08a5d', pulse: true }); for (const i of validTargets()) frames.push({ ind: i, color: '#7fd17f', pulse: true }); }
  if (U.selRoute && S.routes.includes(U.selRoute)) { frames.push({ ind: U.selRoute.from, color: '#ffd166' }, { ind: U.selRoute.to, color: '#ffd166' }); }
  if (U.place && U.hoverTile >= 0 && S.industries.includes(U.place.ind)) {
    const sp = attachSpot(S, U.place.ind, U.place.kind, U.hoverTile, ...rotWH(U.place.w, U.place.h), U.rot);
    if (sp.err) frames.push({ ind: { x: U.hoverTile % S.N, z: (U.hoverTile / S.N) | 0 }, size: 0.5, color: '#e9573f', pulse: true });
    else for (const t of sp.tiles) frames.push({ ind: { x: t % S.N, z: (t / S.N) | 0 }, size: 0.5, color: '#7fd17f', pulse: true });
    frames.push({ ind: U.place.ind, color: '#f08a5d' });
  }
  if (U.build === 'zjazd' && U.hoverTile >= 0) {
    const sp = rampSpot(S, U.hoverTile, ...rotWH(U.rampSize[0], U.rampSize[1]));
    if (!sp.err) for (const t of sp.tiles) frames.push({ ind: { x: t % S.N, z: (t / S.N) | 0 }, size: 0.5, color: '#7fd17f', pulse: true });
    else frames.push({ ind: { x: U.hoverTile % S.N, z: (U.hoverTile / S.N) | 0 }, size: 0.5, color: '#e9573f', pulse: true });
  } else if (U.build && U.hoverTile >= 0) {
    const x = U.hoverTile % S.N, z = (U.hoverTile / S.N) | 0;
    if (BUILDS[U.build].tool) frames.push({ ind: { x, z }, size: 0.5, color: toolCheck(U.hoverTile).ok ? '#7fd17f' : '#e9573f', pulse: true });
    else if (U.build === 'zajezdnia') {
      const sp = depotSpot(S, U.hoverTile, U.depotBig, U.rot);
      if (sp.err) frames.push({ ind: { x, z }, size: 0.5, color: '#e9573f', pulse: true });
      else for (let dz = 0; dz < sp.h; dz++) for (let dx = 0; dx < sp.w; dx++) frames.push({ ind: { x: sp.x + dx, z: sp.z + dz }, size: 0.5, color: '#7fd17f', pulse: true });
    } else if (U.build === 'wyburz') {
      const hi = U.hoverInd || industryAt(U.hoverTile); if (hi) frames.push({ ind: hi, color: canDemolish(hi) ? '#e9573f' : '#9a8f80', pulse: true });
    } else if (U.build === 'sygnal' || U.build === 'mijanka') {
      frames.push({ ind: { x, z }, size: 0.5, color: S.rail[U.hoverTile] ? '#7fd17f' : '#e9573f', pulse: true });
    } else { const [bw, bh] = buildWH(U.build), ok = canPlaceIn(S, U.build, x, z, bw, bh).ok;
      for (let dz = 0; dz < bh; dz++) for (let dx = 0; dx < bw; dx++) frames.push({ ind: { x: x + dx, z: z + dz }, size: 0.5, color: ok ? '#7fd17f' : '#e9573f', pulse: true }); }
  }
  syncFrames(frames); syncRouteLines(S, U.selRoute);
  syncFlags(U.pending ? U.via : U.selRoute && S.routes.includes(U.selRoute) ? U.selRoute.via || [] : [], S.N);
  syncBorders(S, U.borders);
  const w = U.sel && U.sel.def.warehouse ? U.sel : null;
  syncRing(w, w ? whRange(w) : 0);
}

function bar(v, max, col) { return `<div class="bar"><i style="width:${Math.min(100, v / max * 100)}%;background:${col}"></i></div>`; }

/** A mission section whose header folds it: the header shows ▾ open, ▸ folded. */
const goalHead = (id, title) => `<div class="gk fold${U.gshut && U.gshut[id] ? ' shut' : ''}" data-g="${id}"><i>${U.gshut && U.gshut[id] ? '▸' : '▾'}</i> ${title}</div>`;
const goalBody = (id, html) => U.gshut && U.gshut[id] ? '' : html;
function drawGoals() {
  const g = GOALS[S.goalIdx];
  let near = goalHead('near', 'Cel teraz'), nb = '';
  if (g) {
    nb += `<div class="gt">${g.text}</div>`;
    if (g.goal) { const p = Math.min(g.goal, Math.floor(g.progress(S))); nb += bar(p, g.goal, '#f08a5d') + `<div class="gs">${p} / ${g.goal}${g.reward ? ' · nagroda ' + money(g.reward) : ''}</div>`; }
    else if (g.reward) nb += `<div class="gs">nagroda ${money(g.reward)}</div>`;
  } else nb += '<div class="gt">Wszystkie cele ukończone</div>';
  near += goalBody('near', nb);
  const day = goalHead('day', `Cel dnia ${S.dailyDone ? '(zrobione)' : ''}`) + goalBody('day', `<div class="gt">Zarób dziś ${money(S.dailyGoal)}</div>${bar(S.today.inc, S.dailyGoal, S.dailyDone ? '#7fb069' : '#6aa6c9')}<div class="gs">${money(S.today.inc)} przychodu · koszty ${money(S.today.exp)}</div>`);
  const owned = TECH.filter(t => S.tech[t.id]).length, val = companyValue(S);
  const main = goalHead('main', `Cel główny ${S.won ? '(osiągnięty)' : ''}`) + goalBody('main', `<div class="gt">Imperium transportowe: wszystkie łańcuchy i ${money(tune.goal_value)}</div>${bar(val, tune.goal_value, '#b48ad6')}<div class="gs">Inwestycje ${owned} / ${TECH.length} · wartość ${money(val)}</div>`);
  let con = '';
  if (S.sim) {
    const ks = S.contracts.map(k => {
      const head = `<div class="gt">${icon(k.cargo)} ${k.amt} szt. ${CARGO[k.cargo].name.toLowerCase()} → ${nameOf(S, k.to)}</div>`;
      if (!k.ok) return head + `<div class="gs">Oferta: ${k.hours} h na dostawę od przyjęcia · premia ${money(k.bonus)} · kara ${money(k.fine)} · wygasa za ${Math.ceil(Math.max(0, (k.offerUntil - S.time) / tune.sec_per_hour))} h <button class="mini on" data-con="${k.id}">Przyjmij</button></div>`;
      const left = Math.max(0, (k.until - S.time) / tune.sec_per_hour);
      return head + `${bar(k.got, k.amt, left < 6 ? '#e07a5f' : '#7fb069')}<div class="gs">${Math.floor(k.got)} / ${k.amt} · zostało ${Math.ceil(left)} h · premia ${money(k.bonus)} · kara ${money(k.fine)}</div>`; }).join('');
    con = goalHead('con', `Kontrakty (${S.contracts.length})`) + goalBody('con', ks || `<div class="gs">${S.day < tune.contract_day ? `Pierwsze zamówienia od ${tune.contract_day}. dnia.` : 'Czekasz na zamówienia.'} Przyjęty i dowieziony na czas: premia; spóźnienie: kara. Nieprzyjęta oferta wygasa bez kary.</div>`);
  }
  const html = near + day + con + main; if ($('#goals')._h !== html) { $('#goals')._h = html; $('#goals').innerHTML = html; }
}

function drawRoutes() {
  const list = $('#routeList');
  { // vehicles the company has / room for them in its garages and depots, and how many stand free
    const gs = garages(S), has = gs.reduce((n, g) => n + garageUsed(S, g), 0), max = gs.reduce((n, g) => n + gSlots(g), 0), idle = gs.reduce((n, g) => n + Object.values(g.fleet).reduce((a, b) => a + b, 0), 0);
    const t = `Pojazdy ${has}/${max} · wolne ${idle}`, fc = $('#fleetCount'); if (fc.textContent !== t) { fc.textContent = t; fc.title = 'Pojazdy w garażach i zajezdniach / miejsca · wolne: czekają na trasę'; }
  }
  if (!S.routes.length) { list.innerHTML = '<div class="empty">Brak tras. Kliknij budynek, wybierz „Stwórz trasę”, potem kliknij cel.</div>'; return; }
  const sig = S.routes.map(r => `${r.id}:${r.vehicles.length}:${Math.floor(r.today)}:${U.selRoute === r}:${U.routeOpen === r.id ? Math.floor(r.incT || 0) + r.vehicles.map(v => +!!v.blocked + +!!v.sigWait).join('') : ''}`).join('|') + S.day;
  if (list.dataset.sig === sig) return; list.dataset.sig = sig; list.innerHTML = '';
  for (const r of S.routes) {
    const row = el('div', 'route' + (U.selRoute === r ? ' sel' : ''));
    const byKind = {}; for (const v of r.vehicles) byKind[v.kind] = (byKind[v.kind] || 0) + 1;
    row.innerHTML = `${icon(r.cargo)}<div class="rt"><b>${r.name || nameOf(S, r.from) + ' → ' + nameOf(S, r.to)}</b><span>${Object.keys(byKind).map(k => `${vicon(k)} ×${byKind[k]}`).join(' ') || vicon(r.kind) + ' ×0'}${r.line ? ` · ${r.line.length} przyst.` : ''}${r.wagons ? ` (${r.wagons} wag.)` : ''}${r.auto ? ' · auto' : ''}${r.via && r.via.length ? ' · przez ' + r.via.length + ' pkt' : ''} · dziś ${Math.floor(r.today)} ${r.cargo === 'workers' ? 'os.' : 'szt.'}</span></div>`;
    const plus = el('button', 'mini', '+'), minus = el('button', 'mini', '−'), del = el('button', 'mini x', 'Usuń');
    const road = VEHICLE[r.kind].road;
    const ship = r.kind === 'ship';
    plus.title = r.line ? 'Dodaj autobus z zajezdni' : road ? 'Dodaj wolny pojazd z garażu (dowolnej wielkości z tą samą skrzynią)' : ship ? 'Dodaj statek ' + money(tune.ship_cost) : `Dodaj taki sam pociąg (${r.wagons} wag.) ` + money(trainCost(r.wagons)); minus.title = road ? 'Odstaw pojazd do garażu' : ship ? 'Sprzedaj statek' : 'Sprzedaj pociąg'; del.title = road ? 'Usuń trasę (pojazdy wracają do garażu)' : ship ? 'Usuń trasę (sprzedaje statki)' : 'Usuń trasę (sprzedaje pociągi)';
    plus.onpointerdown = e => { e.stopPropagation(); if (!addAnyVehicle(S, r)) toast(VEHICLE[r.kind].road ? `Brak wolnej: ${VEHICLE[r.kind].name}. Kup ją w garażu.` : 'Brak pieniędzy: ' + money(buyCost(r.kind, r.wagons)), 'err'); else sfx('build'); list.dataset.sig = ''; };
    minus.onpointerdown = e => { e.stopPropagation(); sellVehicle(S, r); list.dataset.sig = ''; };
    del.onpointerdown = e => { e.stopPropagation(); deleteRoute(S, r); if (U.selRoute === r) U.selRoute = null; list.dataset.sig = ''; };
    const open = U.routeOpen === r.id, tog = el('button', 'mini fold', open ? '▾' : '▸'); tog.title = open ? 'Zwiń' : 'Rozwiń: zarobki i koszty';
    tog.onpointerdown = e => { e.stopPropagation(); U.routeOpen = open ? null : r.id; list.dataset.sig = ''; sfx('click'); };
    row.onpointerdown = () => { U.selRoute = U.selRoute === r ? null : r; U.routeOpen = U.selRoute ? r.id : U.routeOpen; list.dataset.sig = ''; };
    row.prepend(tog); row.append(plus, minus, del); list.appendChild(row);
    if (open) list.appendChild(el('div', 'rdet', routeDetails(r)));
  }
}

/** A route opened in the list: what each vehicle earned today and yesterday, what it costs a day, and the route's sum. */
function routeDetails(r) {
  const cap = r.kind === 'train' ? trainWagons(r.wagons) * tune.wagon_cap : vcap(S, r.kind), trip = cap * unitPay(S, r);
  let h = r.line ? `<div>Przystanki: ${r.line.map((t, k) => { const T = stopTown(S, t), ps = coveredPlants(S, t); return `<b>${k + 1}</b> ${T ? T.name : ps.length ? ps.map(p => nameOf(S, p)).join(', ') : 'trasa'}`; }).join(' · ')}</div>`
    : `<div>Za pełny kurs: ok. <b>${money(trip)}</b> (${Math.round(cap)} ${r.cargo === 'workers' ? 'os.' : 'szt.'} × ${money(unitPay(S, r))})</div>`;
  let incY = 0, up = 0;
  r.vehicles.forEach((v, k) => {
    const u = vehStopped(v) ? 0 : vcfg(v.kind, 'upkeep') * (S.sim ? 1 + (v.age || 0) * tune.age_upkeep : 1), y = v.incY || 0; incY += y; up += u;
    let st = v.blocked ? ' · <b class="neg">zatrzymana: debet</b>' : v.broken > 0 ? ' · <b class="neg">awaria</b>' : v.sigWait ? ' · czeka na wolny tor' : '';
    if (S.sim && onRoad(r)) st += `${v.svcAt >= 0 ? ' · jedzie na przegląd' : v.dwell > 0 ? ' · przegląd w garażu' : (v.insp || 0) >= tune.insp_days ? ' · <b class="neg">przegląd zaległy</b>' : ` · przegląd za ${tune.insp_days - (v.insp || 0)} dni`} · wiek ${v.age || 0} dni · paliwo ${Math.round((v.fuel ?? 1) * 100)}%${v.fuelAt >= 0 ? ' (jedzie tankować)' : (v.fuel ?? 1) <= 0 ? ' <b class="neg">pusty bak</b>' : ''}`;
    h += `<div class="rv">${vicon(v.kind)} ${VEHICLE[v.kind].name} ${k + 1}: dziś ${money(v.incT || 0)} · wczoraj ${money(y)} · utrzymanie ${money(u)}/dzień → <b class="${y - u < 0 ? 'neg' : 'pos'}">${y - u < 0 ? '−' : '+'}${money(Math.abs(y - u))}</b>${st}</div>`;
  });
  h += `<div class="rsum">Wczoraj: przychód ${money(incY)} − utrzymanie ${money(up)} = <b class="${incY - up < 0 ? 'neg' : 'pos'}">${incY - up < 0 ? '−' : ''}${money(Math.abs(incY - up))}</b>${S.day === 1 ? ' <span class="dim">(pierwszy dzień: wynik jutro)</span>' : ''}</div>`;
  if (onRoad(r) && r.detours) h += `<div class="dim">Objazdów: <b>${r.detours}</b></div>`;
  return h;
}
function drawPanel() {
  const p = $('#panel'), ind = U.sel;
  if (!ind || U.pending) { p.classList.add('hidden'); return; } // while picking a target the whole map stays clickable
  p.classList.remove('hidden');
  const d = ind.def, cap = d.warehouse ? whCap(ind) : storeCap(ind);
  let h = `<div class="ph"><h3>${nameOf(S, ind)}</h3><button class="mini x xbtn" id="pClose" title="Zamknij" aria-label="Zamknij">X</button></div>`;
  // What the yellow mark over the building means (the red one is the missing input, listed below).
  if (roadLeft(S, ind)) h += `<div class="warn o">Droga dojazdowa w budowie: jeszcze ${roadLeft(S, ind)} odc. Szybciej: dobuduj ją sam (Buduj → Infrastruktura → Droga, ${money(tune.road_cost)}/odc.).</div>`;
  if (ind.full) h += '<div class="warn o">Magazyn pełny: wywieź towar albo dokup pojazd</div>';
  if (d.fuel) h += `<p>Pełny bak ciężarówki: ok. ${money(tune.fuel_fill_cost)}</p>`;
  else if (d.settlement) h += townBlock(ind);
  else if (d.garage) {
    const sl = gSlots(ind), used = garageUsed(S, ind);
    if (d.busOnly) h += `<p>Zajezdnia ${(ind.w || 1) * (ind.h || 1) > 1 ? 'duża' : 'mała'}${ind.level ? ', ulepszona' : ''}</p>`;
    const pk = (ind.att || []).filter(a => a.kind === 'park').length;
    if (S.sim) { const fu = (ind.att || []).some(a => a.kind === 'fuel'), rp = (ind.att || []).some(a => a.kind === 'repair');
      if (fu || rp) h += `<div class="ok">${[fu ? 'stacja firmowa: paliwo o ' + Math.round((1 - tune.fuel_own_mult) * 100) + '% taniej' : '', rp ? 'stacja napraw: mniej awarii, szybsze naprawy i tańsze przeglądy' : ''].filter(Boolean).join(' · ')}</div>`;
      h += `<div class="dim">Przegląd: ${money(tune.insp_cost * (rp ? tune.insp_shop_mult : 1))}</div>`;
      if (fu) { const pr = tune.fuel_fill_cost * S.fuelPrice * tune.fuel_own_mult;
        h += `<div class="stock">Zapas paliwa: <b>${Math.floor(ind.fuelStock || 0)}</b>/${tune.fuel_store_max} baków · cena dziś ${Math.round(S.fuelPrice * 100)}% (${money(pr)}/bak) <button class="mini" data-fuelbuy="10">Kup 10 baków ${money(pr * 10)}</button></div>`; } }
    h += `<p>Miejsca: <b>${used}/${sl}</b>${pk ? ` · parkingi: ${pk}` : ''}${used >= sl ? ` · <b>pełny: ${d.busOnly ? 'ulepsz albo postaw kolejną' : 'dobuduj parking albo postaw kolejny garaż'}</b>` : ''}</p>`;
    const ks = garageKinds(ind);
    h += ks.map(k => vehOpen(S, k) ? `<div class="stock">${vicon(k)} ${VEHICLE[k].name}: <b>${ind.fleet[k] || 0}</b> wolne · ${money(vcfg(k, 'cost'))}</div>`
      : `<div class="stock locked" title="${vehLock(S, k)}">${vicon(k)} ${VEHICLE[k].name} ${vicon('lock')}</div>`).join('');
  } else if (d.port) {
    h += `<p>Port nad wodą. Zwozisz tu towar ciężarówkami, a statek (${money(tune.ship_cost)}, ${tune.ship_cap} szt.) wiezie go do innego portu nad tą samą wodą. Stamtąd rozwozisz go dalej, także do wsi bez drogi.</p>`;

  } else if (d.warehouse) {
    const lv = d.silo ? ['1', '2: większy', '3: największy'][ind.level] : ['1: jeden towar', `2: ${tune.wh_slots} towary`, `3: ${tune.wh_slots} towary, ×3 miejsca`][ind.level];
    h += d.silo ? `<p>Silos na zboże, poziom ${lv}. Zwozisz tu zboże z farm, a stąd do młyna.</p>` : `<p>Poziom ${lv}. Zwozisz tu towar z zakładów, a stąd wozisz dalej.</p>`;

    const own = S.vehicles.filter(v => v.own && v.home === ind), pk = d.silo ? ['zboze'] : whPickable(S, ind);
    const act = whActive(ind);
    h += `<div class="gk">Własne ciężarówki · zasięg ${whRange(ind)} kratek</div>`;
    h += `<div class="stock">Jeździ automatycznie: <button class="mini" data-act="-1"${act ? '' : ' disabled'}>−</button> <b>${act}</b>/${whTrucks(ind)} <button class="mini" data-act="1"${act < whTrucks(ind) ? '' : ' disabled'}>+</button> <span class="dim">· utrzymanie ${money(act * vcfg('truck', 'upkeep'))}/dzień</span></div>`;

    h += own.map(v => `<div class="dim">${vicon(v.kind)} ${v.state === 'home' ? (v.amt > 0.5 ? 'czeka z ładunkiem: magazyn pełny' : v.parked ? 'wyłączona: stoi na placu' : !(ind.pick || []).length ? 'czeka: zaznacz towar' : !whWants(S, ind).length ? 'czeka: magazyn pełny' : 'w magazynie: nic nie czeka w zasięgu') : v.dest === ind || v.state === 'unload' ? `wiezie ${CARGO[v.route.cargo] ? CARGO[v.route.cargo].name.toLowerCase() : 'towar'} z: ${v.route.from.def.name}` : `jedzie po ${CARGO[v.route.cargo].name.toLowerCase()} do: ${v.route.from.def.name}`}</div>`).join('');
    if (!d.silo) h += pk.length ? '<div class="picks">' + pk.map(c => `<button class="mini${(ind.pick || []).includes(c) ? ' on' : ''}" data-pick="${c}">${icon(c)} ${CARGO[c].name}</button>`).join('') + '</div>'
      : '<p class="dim">W zasięgu nie ma zakładów. Ulepsz zasięg albo postaw magazyn bliżej.</p>';
    if (!d.silo && pk.length && !(ind.pick || []).length) h += '<div class="warn o">Zaznacz towar, który ciężarówki mają zwozić automatycznie.</div>';
    else if (!d.silo && pk.length) h += `<div class="dim">Rodzaje: do ${whSlots(ind)}</div>`;
    if (!ind.types.length) h += '<p class="dim">Pusty.</p>';
    for (const c of ind.types) h += `<div class="stock">${icon(c)} ${CARGO[c].name} <b>${Math.floor(ind.stock[c] || 0)}</b>/${cap}${bar(ind.stock[c] || 0, cap, CARGO[c].color)}</div>`;
    if (ind.types.length < whSlots(ind)) h += `<div class="dim">Wolne miejsca na rodzaje towaru: ${whSlots(ind) - ind.types.length}</div>`;
  } else if (d.sink) {
    h += `<p>Przyjmuje: ${d.accepts.map(c => icon(c) + CARGO[c].name).join(', ')}. Płaci za każdą dostawę.</p>`;
  } else {
    const alt = c => d.alt && d.alt[c] ? ` lub ${icon(d.alt[c])}${CARGO[d.alt[c]].name}` : '';
    const ins = d.inputs ? Object.entries(d.inputs).map(([c, n]) => `${n > 1 ? n + '× ' : ''}${icon(c)}${CARGO[c].name}${alt(c)}`).join(' + ') + ' → ' : '';
    h += `<p>${ins}${icon(d.out)}<b>${CARGO[d.out].name}</b> · ${(d.rate * tune.prod_scale).toFixed(0)}/h</p>`;
    if (d.out2) h += out2On(S, ind) ? `<p>${d.inputs2 ? Object.entries(d.inputs2).map(([c, n]) => `${n > 1 ? n + '× ' : ''}${icon(c)}${CARGO[c].name}`).join(' + ') + ' → ' : ''}${icon(d.out2)}<b>${CARGO[d.out2].name}</b> · ${(d.rate2 * tune.prod_scale).toFixed(0)}/h</p>`
      : `<p class="dim">Później także: ${icon(d.out2)}${CARGO[d.out2].name} (inwestycja: ${TECH.find(t => t.id === d.tech2).name})</p>`;
    h += `<div class="stock">${icon(d.out)} ${CARGO[d.out].name} <b>${Math.floor(ind.out)}</b>/${cap}${bar(ind.out, cap, CARGO[d.out].color)}</div>`;
    if (out2On(S, ind)) h += `<div class="stock">${icon(d.out2)} ${CARGO[d.out2].name} <b>${Math.floor(ind.out2)}</b>/${cap}${bar(ind.out2, cap, CARGO[d.out2].color)}</div>`;
    for (const c of d.accepts) h += `<div class="stock">${icon(c)} ${CARGO[c].name}${c === d.boost ? ' (przyspiesza)' : ''} <b>${Math.floor(ind.stock[c] || 0)}</b>/${cap}${bar(ind.stock[c] || 0, cap, CARGO[c].color)}</div>`;
    const wb = Math.round(tune.workers_bonus * Math.min(1, ind.workers / 30) * 100);
    h += ind.lst ? `<div class="ok">Stacja załadunkowa: ${ind.lst.slots} ciężarówki naraz${ind.lst.speed ? ` · załadunek +${Math.round(ind.lst.speed * tune.load_up_bonus * 100)}%` : ''}</div>`
      : '';
    if (ind.queue) h += `<div class="warn o">W kolejce do załadunku: ${ind.queue}</div>`;
    const yt = (ind.att || []).filter(a => a.kind === 'yard').reduce((n, a) => n + a.tiles.length, 0);
    if (yt) h += `<div class="ok">${CARGO[d.out].bulk ? 'Silosy' : 'Magazyny'} przy zakładzie: ${yt} kratki (+${yt * tune.yard_store} miejsca)</div>`;
    h += `<div class="stock">${icon('workers')} Pracownicy z autobusu <b>${Math.floor(ind.workers)}</b>/30 · +${wb}%</div>`;
    if (d.localSale && !cargoOpen(S, d.out)) h += `<div class="warn o">Sprzedaż na miejscu: ${Math.round(tune.locked_sale * 100)}% ceny</div>`;
    if (ind.noInput && d.inputs) h += `<div class="warn">Brak wejścia: ${Object.keys(d.inputs).filter(c => haveIn(ind, c) < d.inputs[c]).map(c => CARGO[c].name + (d.alt && d.alt[c] ? ' lub ' + CARGO[d.alt[c]].name.toLowerCase() : '')).join(', ')}</div>`;
    if ((ind.fields || []).length) h += `<div class="ok">Złoże powiększone o ${ind.fields.length} ${ind.fields.length === 1 ? 'pole' : 'pola'} (+${Math.round(tune.deposit_bonus * 100 * ind.fields.length)}% wydobycia)</div>`;
    if (ind.self) h += `<div class="ok">Sam się rozbudował: ${ind.self}× (+${Math.round(tune.selfup_bonus * 100 * ind.self)}% produkcji)</div>`;
    if (ind.type === 'ruda' && ind.upgraded) h += `<div class="ok">Zsyp: zbudowany (×${tune.storage_mult} miejsca, 2× szybszy załadunek)</div>`;
  }
  h += gateBlock(ind);
  const rs = S.routes.filter(r => r.from === ind || r.to === ind);
  if (rs.length) h += '<div class="gk">Trasy</div>' + rs.map(r => `<div class="dim">${icon(r.cargo)} ${nameOf(S, r.from)} → ${nameOf(S, r.to)} · ${VEHICLE[r.kind].name} ×${r.vehicles.length}</div>`).join('');
  if (p.dataset.html !== h) {
    p.innerHTML = h; p.dataset.html = h;
    $('#pClose').onpointerdown = () => { U.sel = null; U.pending = null; };
    p.querySelectorAll('[data-up]').forEach(b => b.onpointerdown = () => {
      const id = b.dataset.up;
      if (id === 'station') startPlace(ind, 'station');
      else if (id === 'yard') { U.sel = ind; U.radial = { ind, sub: 'yard' }; U.camGoal = [ind.x + 1, ind.z + 1]; }
      else if (id === 'inner') startInner(ind);
      else doUpgrade(ind, id);
    });
    p.querySelectorAll('[data-con]').forEach(b => b.onpointerdown = () => { if (acceptContract(S, S.contracts.find(k => k.id === +b.dataset.con))) toast('Prośba przyjęta: zegar ruszył', 'good'); U.lastPanel = 0; p.dataset.html = ''; });
    p.querySelectorAll('[data-fuelbuy]').forEach(b => b.onpointerdown = () => { const r = buyFuelStock(S, ind, +b.dataset.fuelbuy); if (r.err) { toast(r.err, 'err'); } else toast(`Zapas: +${r.ok} baków za ${money(r.cost)}`, 'good'); U.lastPanel = 0; });
    p.querySelectorAll('[data-act]').forEach(b => b.onpointerdown = () => { setWhActive(S, ind, whActive(ind) + +b.dataset.act); sfx('click'); U.lastPanel = 0; });
    p.querySelectorAll('[data-pick]').forEach(b => b.onpointerdown = () => {
      const r = togglePick(S, ind, b.dataset.pick); if (r.err) { toast(r.err, 'err'); } else sfx('click'); U.lastPanel = 0;
    });
  }
}

/** The Garaż tab of the ? box: what garages and depots are for. */
const GARAGE_HELP_SIM = `<p><b>Tryb symulacji</b>: pojazdy palą paliwo i tankują na stacjach paliw (same zjeżdżają, gdy bak spada poniżej 30%); z pustym bakiem jadą powoli. Starzeją się: co dzień droższe w utrzymaniu, częściej się psują, taniej się sprzedają. Stacja firmowa przy garażu daje tańsze paliwo i trzyma zapas kupiony, gdy paliwo tanieje (cena zmienia się codziennie). Stacja napraw: mniej awarii i tańsze przeglądy. Co ${tune.insp_days} dni pojazdy same zjeżdżają do garażu na przegląd. Przychodzą kontrakty z terminem (zakładka Cele), a od ${tune.rival_day}. dnia konkurencja otwiera własne trasy.</p>`;
/** How the game works: the one place mechanics are explained (panels and the tree only name things). */
const RULES_HELP = () => `<div class="rules">
<p><b>Zakłady</b>: bez stacji załadunkowej ładują ${tune.load_slots} ciężarówkę naraz. Złoże (las, farma, kopalnia) rośnie z wydobyciem: im więcej wywieziesz, tym szybciej przybędzie pole. Zakład przetwórczy po wielu dostawach sam się rozbudowuje. Młyn przed odblokowaniem mąki sprzedaje ją na miejscu za ${Math.round(tune.locked_sale * 100)}% ceny.</p>
<p><b>Miasta</b>: rosną, gdy dostają potrzeby. Przy 85% sufitu mieszkańców i potrzebach spełnionych przez cały dzień przechodzą na wyższy poziom. Jedzenie to mąka, a po badaniu Chleb chleb. Centrum przyjmuje dziennie ograniczoną ilość towaru: przekreślona ikona = na dziś pełno.</p>
<p><b>Magazyn i silos</b>: dostawa płaci ${Math.round(tune.wh_pay * 100)}% ceny, resztę odbiorca, gdy zawieziesz towar dalej. Własne ciężarówki magazynu zwożą zaznaczony towar z zakładów w pomarańczowym kwadracie; są poza limitem garażu, utrzymanie płacisz tylko za jeżdżące.</p>
<p><b>Spedycja</b>: pojazdy same omijają korki. Kilka pociągów na torze: sygnały i mijanki (Buduj → Infrastruktura). Port: dowóz ${Math.round(tune.wh_pay * 100)}% ceny, kurs statku ${Math.round(tune.ship_pay * 100)}%. Autobus miejski: zajezdnia → Linia autobusowa przez 3+ przystanki. Autobus międzymiejski: centrum → Stwórz trasę → Autobus, do zakładu lub innego miasta.</p>
<p><b>Kredyt</b>: nie blokuje zakupów; odsetki co dzień; bank pożycza do ${money(tune.loan_max)} plus połowę wartości firmy.</p>
<p><b>Symulacja</b>: paliwo tankujesz na stacjach paliw; przegląd co ${tune.insp_days} dni, pojazdy zjeżdżają same; zaległy przegląd to więcej awarii.</p>
</div>`;
const GARAGE_HELP = `<p><b>Garaż</b>: tu kupujesz ciężarówki, furgonetki i TIR-y. Wolne czekają w garażu, aż trasa je weźmie; z trasy wracają tutaj. Miejsca liczą wolne i te w trasie; parking 1×1 przy garażu (Ulepsz) dodaje 4.</p>
<p>Kliknij garaż na mapie: Kup pojazd / Sprzedaj pojazd. Pojazd z kłódką odblokujesz w drzewku inwestycji.</p>
<p><b>Skrzynie</b>: otwarta wozi drewno, deski, węgiel, rudę, kamień, piasek, zboże, żelazo i stal; zamknięta resztę. TIR wozi dwa razy tyle co ciężarówka.</p>
<p><b>Zajezdnia autobusowa</b>: tylko autobusy, mała 2 (ulepszona 5), duża 7 (9). Kliknij zajezdnię → Linia autobusowa i wskaż po kolei co najmniej 3 przystanki (stawiasz je na ulicach). Autobus zabiera ludzi w miastach i wysadza ich przy zakładach w zasięgu 3×3 przystanku.</p>
<p><b>Debet</b>: możesz tworzyć nowe trasy i dawać na nie pojazdy, które już stoją w garażu; nowych pojazdów nie kupisz, dopóki nie spłacisz długu.</p>`;
/** A town's mood as a face, no numbers: sad below 30, :/ below 50, :) below 75, :D from 75. */
function moodFace(m, s = 18) {
  const [fill, mouth, title] = m < 30 ? ['#e9573f', '<path d="M5.5 13.2q3.5-3 7 0" stroke="#3a2a20" stroke-width="1.4" fill="none" stroke-linecap="round"/>', 'smutne']
    : m < 50 ? ['#f2a541', '<path d="M5.8 12.6l6.4-1.4" stroke="#3a2a20" stroke-width="1.4" stroke-linecap="round"/>', 'takie sobie']
    : m < 75 ? ['#f2c14e', '<path d="M5.5 11q3.5 3.2 7 0" stroke="#3a2a20" stroke-width="1.4" fill="none" stroke-linecap="round"/>', 'zadowolone']
    : ['#7fb069', '<path d="M5 10.2h8q-0.4 4.3-4 4.3t-4-4.3z" fill="#3a2a20"/><path d="M6.3 12.6q2.7 1.6 5.4 0" stroke="#e9573f" stroke-width="1.2" fill="none"/>', 'bardzo zadowolone'];
  return `<svg class="face" width="${s}" height="${s}" viewBox="0 0 18 18"><title>${title}</title><circle cx="9" cy="9" r="8" fill="${fill}" stroke="#3a2a20" stroke-width="1"/><circle cx="6.3" cy="7" r="1.1" fill="#3a2a20"/><circle cx="11.7" cy="7" r="1.1" fill="#3a2a20"/>${mouth}</svg>`;
}
/** Why a town feels as it does, in words: what pleases it and what bothers it, for the tooltip over its face. */
function moodWhy(T) {
  const mp = T.moodParts || {}, need = needsOf(T), last = T.last || {}, good = [], bad = [];
  const short = Object.keys(need).filter(c => (last[c] || 0) < need[c]);
  if (!Object.keys(need).length || !short.length && S.day > 1) good.push('wczoraj dostało wszystko, czego potrzebuje');
  else if (S.day <= 1) bad.push('czeka na pierwsze dostawy: ' + Object.keys(need).map(c => CARGO[c].name.toLowerCase()).join(', '));
  else bad.push('wczoraj zabrakło: ' + short.map(c => CARGO[c].name.toLowerCase()).join(', '));
  if (mp.bus) good.push('jeżdżą tu autobusy'); else bad.push('nie ma tu linii autobusowej');
  if (mp.stops) good.push('są wygodne przystanki'); else if (mp.bus) bad.push('brakuje przystanków przy ulicach');
  const jam = -(mp.jam || 0), noise = -(mp.noise || 0);
  if (jam >= tune.mood_jam_max * 0.5) bad.push('na ulicach są duże korki'); else if (jam >= 3) bad.push('na ulicach robią się korki'); else good.push('ulice są przejezdne');
  if (noise >= tune.mood_noise_max * 0.5) bad.push('jest głośno od wieżowców i autostrad'); else if (noise >= 3) bad.push('trochę hałasu od wieżowców i autostrad');
  const li = a => a.map(x => `<li>${x}</li>`).join('');
  return `<b>${T.name}: ${T.mood >= 75 ? 'bardzo zadowolone' : T.mood >= 50 ? 'zadowolone' : T.mood >= 30 ? 'takie sobie' : 'smutne'}</b>`
    + (good.length ? `<span class="tg">Cieszy się, bo:</span><ul>${li(good)}</ul>` : '') + (bad.length ? `<span class="tb">Narzeka, bo:</span><ul>${li(bad)}</ul>` : '')
    + `<span class="tn">${T.mood >= 50 ? 'Zadowolone miasto rośnie szybciej.' : 'Niezadowolone miasto rośnie wolniej.'}</span>`;
}
/** A town's face with its reasons shown on hover. */
const moodTip = (T, s) => `<span class="facetip">${moodFace(T.mood, s)}<span class="tip">${moodWhy(T)}</span></span>`;
/** A market's panel: its town's size, ceiling and needs, and how much of each good it still takes today. */
/** A town's special requests: contract offers and contracts open for its centre. */
const townRequests = ind => S.contracts.filter(k => k.to === ind && !k.done && !k.late);
/** The requests block in a town centre's panel, with Przyjmij on an offer. */
function requestBlock(ind) {
  const ks = townRequests(ind); if (!ks.length) return '';
  return `<div class="req-box"><div class="gk">Prośba miasta</div>` + ks.map(k => {
    const head = `<div class="stock">${icon(k.cargo)} <b>${k.amt} szt. ${CARGO[k.cargo].name.toLowerCase()}</b></div>`;
    if (!k.ok) return head + `<p class="dim">Na dostawę masz ${k.hours} h od przyjęcia · premia ${money(k.bonus)} · kara za spóźnienie ${money(k.fine)} · oferta wygasa za ${Math.ceil(Math.max(0, (k.offerUntil - S.time) / tune.sec_per_hour))} h</p><button class="mini on" data-con="${k.id}">Przyjmij</button>`;
    const left = Math.max(0, (k.until - S.time) / tune.sec_per_hour);
    return head + `${bar(k.got, k.amt, left < 6 ? '#e07a5f' : '#7fb069')}<p class="dim">Przyjęta: ${Math.floor(k.got)} / ${k.amt} · zostało ${Math.ceil(left)} h · premia ${money(k.bonus)} · kara ${money(k.fine)}</p>`;
  }).join('') + '</div>';
}
function townBlock(ind) {
  const T = ind.town || S.town, need = needsOf(T), nx = TOWN_TIERS[T.tier + 1], n = S.houses.filter(x => x.town === T).length;
  let h = requestBlock(ind) + `<p><b>${T.name}</b> · ${tierOf(T).name}</p><p>Mieszkańców: <b>${T.pop}</b>${isFinite(tierCap(T)) ? ' / ' + Math.round(tierCap(T)) : ''} · domów: ${n}</p>`;
  if (T.mood !== undefined) {
    h += `<div class="stock">Zadowolenie: ${moodTip(T, 30)}</div>`;
  }
  if (nx) {
    h += `<div class="gk">Potrzeby dziś (do: ${nx.name})</div>`;
    h += Object.keys(need).map(c => { const g = Math.floor(T.got[c] || 0); return `<div class="stock">${icon(c)} ${CARGO[c].name} <b>${Math.min(g, need[c])}</b>/${need[c]}${bar(g, need[c], g >= need[c] ? '#7fb069' : CARGO[c].color)}</div>`; }).join('');
    h += `<p class="dim">Wczoraj: ${T.met ? 'spełnione' : 'niespełnione'}.${T.pop >= tierCap(T) ? ' <b>Sufit: czeka na potrzeby.</b>' : ''}</p>`;
  } else h += `<div class="gk">Potrzeby dziś</div>` + Object.keys(need).map(c => `<div class="stock">${icon(c)} ${CARGO[c].name} <b>${Math.floor(T.got[c] || 0)}</b>/${need[c]}</div>`).join('') + '<p class="dim">Metropolia: z potrzebami rośnie szybciej.</p>';
  const took = ind.took || {}, shown = ind.def.accepts.filter(c => CARGO[c] && (took[c] > 0 || need[c] || ['deski', 'meble', 'chleb'].includes(c)));
  h += `<div class="gk">Centrum dziś przyjmie</div>` + shown.map(c => { const cap = demandOf(S, ind, c), t = Math.floor(took[c] || 0); return `<div class="stock">${icon(c)} ${CARGO[c].name} <b>${t}</b>/${cap}${bar(t, cap, t >= cap ? '#e9573f' : '#c9c1b3')}</div>`; }).join('');
  h += `<p class="dim">Przyjmuje też: ${ind.def.accepts.filter(c => !shown.includes(c)).map(c => icon(c) + CARGO[c].name).join(', ')}.</p>`;
  return h;
}
/** A building's gates: what they are joined to and how much passed today. */
function gateBlock(ind) {
  const n = (ind.att || []).filter(a => a.kind === 'gate').length; if (!n) return '';
  gateLinks(S);
  const to = (ind.gateTo || []).map(b => b.def.name.replace(' (miasto)', ''));
  let h = `<div class="gk">Brama firmowa${n > 1 ? ' ×' + n : ''}</div>`;
  h += to.length ? `<div class="ok">Połączona drogą wewnętrzną z: ${to.join(', ')}</div>`
    : '<div class="warn o">Brama bez połączenia: poprowadź drogę wewnętrzną od niej do bramy innego zakładu</div>';
  if (ind.gateOut || ind.gateIn || ind.gateOutY || ind.gateInY) h += `<div class="dim">Przez bramę dziś: wyszło ${Math.floor(ind.gateOut || 0)}, weszło ${Math.floor(ind.gateIn || 0)} · wczoraj ${Math.floor(ind.gateOutY || 0)} / ${Math.floor(ind.gateInY || 0)}</div>`;
  return h;
}
function upgradeRow(ind) {
  const ups = upgradesOf(S, ind); if (!ups.length) return '';
  return ups.map(up => {
    if (up.tech && !S.tech[up.tech]) return `<div class="dim">${up.name}: odblokuj w drzewku</div>`;
    if (up.place) return `<button class="accent" data-up="${up.id}">${up.name} ${money(up.cost)}${up.id === 'yard' ? '/kratka' : up.id === 'inner' ? '/odc.' : ''}</button><div class="dim">${up.desc}</div>`;
    return `<button class="accent" data-up="${up.id}">Ulepsz: ${up.name} ${money(up.cost)}</button><div class="dim">${up.desc}</div>`;
  }).join('');
}
/** Starts placing a station or a store beside a plant: the next click on the map puts it there. */
/** Starts painting an inner road from a plant (the same tool as Buduj → Infrastruktura → Droga wewnętrzna). */
function startInner(ind) { U.build = 'wewn'; U.sel = ind; U.radial = null; U.pending = null; U.place = null; U.camGoal = [ind.x + 1, ind.z + 1]; sfx('click'); }
function startPlace(ind, kind, w = 2, h = 1) { U.place = { ind, kind, w, h }; U.radial = null; U.build = null; U.pending = null; sfx('click'); }
function doUpgrade(ind, id = 'base') {
  const r = buyUpgradeId(S, ind, id);
  if (r.err) { toast(r.err, 'err'); return false; }
  toast(`${ind.def.name}: ${r.ok.name}`, 'good'); return true;
}

// ---- The ring menu on a building -------------------------------------------------------------------------
/** Could a vehicle kind start a route here: people from towns, goods in the right body from plants and warehouses. */
function canStart(ind, k) {
  if (k === 'bus') return !!ind.def.settlement && !!S.tech.autobus2; // city buses run lines from a depot; intercity buses leave a town for a plant or another town
  if (k === 'ship') return !!ind.def.port && ind.types.length > 0;
  const goods = ind.def.warehouse ? ind.types : ind.def.out ? [ind.def.out] : [];
  const box = VEHICLE[k].box;
  return goods.some(c => !box || CARGO[c].box === box);
}
const unlocked = k => vehOpen(S, k);
/** Starts drawing a bus line from a depot: the player clicks stops in order. */
function startLine(depot) { U.line = { depot, stops: [] }; U.radial = null; U.build = null; U.pending = null; U.place = null; S.dirty.stops = true; sfx('click'); }
function lineClick(t) {
  const L = U.line;
  if (t < 0 || !S.stopT[t]) { toast('Kliknij przystanek na ulicy (Buduj → Infrastruktura → Przystanek)', 'err'); return; }
  if (t === L.stops[0] && L.stops.length >= tune.line_min_stops) { finishLine(); return; }
  if (L.stops.includes(t)) { toast('Ten przystanek już jest na linii', 'err'); return; }
  L.stops.push(t); S.dirty.stops = true; sfx('click');
}
function finishLine() {
  const L = U.line, r = createLine(S, L.depot, L.stops);
  if (r.err) { toast(r.err, 'err'); return; }
  toast(`${r.name}: ${L.stops.length} przystanków. Autobus jeździ tam i z powrotem.`, 'good');
  U.line = null; U.selRoute = r; S.dirty.stops = true;
}
function startRoute(ind, k) { U.mode = k; U.pending = ind; U.via = []; U.radial = null; U.build = null; U.place = null; sfx('click'); }
function delRoute(r) { deleteRoute(S, r); if (U.selRoute === r) U.selRoute = null; U.radial = null; toast('Trasa usunięta (pojazdy sprzedane)', ''); sfx('click'); }
/** Goods a truck can carry now: open goods made by plants the company can meet, in its kind of body. */
function goodsFor(k) {
  const V = VEHICLE[k]; if (!V.box || k === 'bus') return [];
  const made = new Set(); for (const t of openKinds(S)) { const d = INDUSTRY[t]; if (d.out) made.add(d.out); if (d.out2 && S.tech[d.tech2]) made.add(d.out2); }
  return [...made].filter(c => CARGO[c] && CARGO[c].box === V.box && cargoOpen(S, c));
}
/** A size turned when the player has turned it (R): w×h or h×w. */
const rotWH = (w, h) => U.rot ? [h, w] : [w, h];
/** A building's size as it will stand: a garage garage_long × garage_short, turned with R; others 2×2. */
const buildWH = type => type === 'garaz' ? rotWH(tune.garage_long, tune.garage_short) : [2, 2];
/** The Obróć button beside Buduj. */
const rotBtn = () => `<button class="mini" data-rot>⟳ Obróć (R)</button>`;
/** What the ring offers for a building: make a route, upgrade, delete a route; or a sub-ring. */
function radialItems(ind, sub) {
  const back = { ic: 'back', label: 'Wstecz', act: () => { U.radial.sub = null; } };
  const short = i => i.def.name.replace(' (miasto)', '');
  if (sub === 'route') {
    return Object.keys(VEHICLE).filter(k => unlocked(k) && canStart(ind, k)).map(k => {
      if (!VEHICLE[k].road) return { ic: k, label: VEHICLE[k].name, note: k === 'ship' ? money(tune.ship_cost) : 'od ' + money(trainCost(1)) + ' + tory', act: () => startRoute(ind, k) };
      const n = idleCount(S, k);
      return { ic: k, label: VEHICLE[k].name, goods: goodsFor(k), note: n ? 'wolne: ' + n : k === 'bus' ? 'kup w zajezdni' : 'kup w garażu', dis: !n,
        act: () => { if (n) startRoute(ind, k); else toast(k === 'bus' ? 'Brak wolnego autobusu. Kup go w zajezdni autobusowej.' : `Brak wolnej: ${VEHICLE[k].name}. Kup ją w garażu.`, 'err'); } };
    }).concat([back]);
  }
  if (sub === 'buy') {
    const sl = gSlots(ind), full = garageUsed(S, ind) >= sl;
    return garageKinds(ind).filter(k => unlocked(k)).map(k => ({ ic: k, label: VEHICLE[k].name, goods: goodsFor(k),
      note: full ? `pełny ${sl}/${sl}` : money(vcfg(k, 'cost')) + (ind.fleet[k] ? ` · masz ${ind.fleet[k]}` : ''), dis: full || S.money < vcfg(k, 'cost'),
      act: () => { const r = buyFleet(S, ind, k); if (r.err) toast(r.err, 'err'); else toast(`${ind.def.name}: kupiono — ${VEHICLE[k].name}`, 'good'); } })).concat([back]);
  }
  if (sub === 'sell') {
    return Object.keys(VEHICLE).filter(k => ind.fleet[k] > 0).map(k => ({ ic: k, label: VEHICLE[k].name,
      note: `+${money(vcfg(k, 'cost') * tune.sell_back)} · masz ${ind.fleet[k]}`,
      act: () => { sellFleet(S, ind, k); toast(`Sprzedano: ${VEHICLE[k].name}`, ''); } })).concat([back]);
  }
  if (sub === 'up') {
    return upgradesOf(S, ind).map(up => {
      const lock = up.tech && !S.tech[up.tech];
      const ic = up.id === 'station' ? 'station' : up.id === 'yard' ? 'yard' : up.id === 'inner' ? 'wewn' : up.id === 'park' ? 'park' : up.id === 'gate' ? 'gate' : up.id === 'fuelst' ? 'fuelst' : up.id === 'repair' ? 'repair' : 'up';
      return { ic, label: up.name, note: lock ? 'odblokuj w drzewku' : money(up.cost) + (up.id === 'yard' || up.id === 'inner' ? (up.id === 'yard' ? '/kratka' : '/odc.') : ''), dis: lock || S.money < up.cost,
        act: () => { if (up.id === 'station') startPlace(ind, 'station'); else if (up.id === 'park' || up.id === 'gate') startPlace(ind, up.id, 1, 1); else if (up.id === 'fuelst') startPlace(ind, 'fuel', 1, 1); else if (up.id === 'repair') startPlace(ind, 'repair', 1, 1); else if (up.id === 'yard') U.radial.sub = 'yard'; else if (up.id === 'inner') startInner(ind); else if (doUpgrade(ind, up.id)) U.radial = null; } };
    }).concat([back]);
  }
  if (sub === 'yard') {
    const nm = CARGO[ind.def.out].bulk ? 'Silos' : 'Magazyn';
    return [[1, 1], [2, 1], [2, 2]].map(([w, h]) => ({ ic: 'yard', label: `${nm} ${w}×${h}${w !== h ? ' (R obraca)' : ''}`, note: `${money(tune.yard_cost * w * h)} · +${tune.yard_store * w * h} miejsca`,
      dis: S.money < tune.yard_cost * w * h, act: () => startPlace(ind, 'yard', w, h) })).concat([{ ic: 'back', label: 'Wstecz', act: () => { U.radial.sub = 'up'; } }]);
  }
  if (sub === 'del') {
    return S.routes.filter(r => r.from === ind || r.to === ind).slice(0, 7)
      .map(r => ({ ic: r.kind, label: (r.from === ind ? '→ ' + nameOf(S, r.to) : '← ' + nameOf(S, r.from)), note: CARGO[r.cargo].name, act: () => delRoute(r) })).concat([back]);
  }
  const items = [], kinds = Object.keys(VEHICLE).filter(k => unlocked(k) && canStart(ind, k));
  if (ind.def.busOnly) items.push({ ic: 'przystanek', label: 'Linia autobusowa', note: idleCount(S, 'bus') ? `${tune.line_min_stops}+ przystanków` : 'kup autobus', dis: !idleCount(S, 'bus'),
    act: () => { if (!idleCount(S, 'bus')) { toast('Brak wolnego autobusu: kup go w zajezdni', 'err'); return; } startLine(ind); } });
  if (ind.def.garage) {
    items.push({ ic: 'buy', label: 'Kup pojazd', act: () => { U.radial.sub = 'buy'; } });
    if (Object.values(ind.fleet).some(n => n > 0)) items.push({ ic: 'sell', label: 'Sprzedaj pojazd', act: () => { U.radial.sub = 'sell'; } });
  }
  const ready = kinds.filter(k => !VEHICLE[k].road || idleCount(S, k) > 0);
  if (kinds.length) items.push({ ic: 'route', label: 'Stwórz trasę', note: ready.length ? '' : 'brak wolnych pojazdów',
    act: () => { if (kinds.length === 1 && ready.length === 1) startRoute(ind, ready[0]); else U.radial.sub = 'route'; } });
  else if (ind.def.warehouse) items.push({ ic: 'route', label: 'Stwórz trasę', note: 'pusty magazyn', dis: true, act: () => toast('Magazyn jest pusty: najpierw zwieź do niego towar', 'err') });
  const ups = upgradesOf(S, ind);
  if (ups.length === 1 && !ups[0].place) {
    const up = ups[0], lock = up.tech && !S.tech[up.tech];
    items.push({ ic: 'up', label: 'Ulepsz: ' + up.name, note: lock ? 'odblokuj w drzewku' : money(up.cost), dis: lock || S.money < up.cost, act: () => { if (doUpgrade(ind, up.id)) U.radial = null; } });
  } else if (ups.length) items.push({ ic: 'up', label: 'Ulepsz', note: '', act: () => { U.radial.sub = 'up'; } });
  const rs = S.routes.filter(r => r.from === ind || r.to === ind);
  if (rs.length) items.push({ ic: 'del', label: 'Usuń trasę', note: rs.length > 1 ? rs.length + ' trasy' : '', act: () => { if (rs.length === 1) delRoute(rs[0]); else U.radial.sub = 'del'; } });
  return items;
}
function drawRadial() {
  const box = $('#radial'), R0 = U.radial;
  if (!R0 || !S.industries.includes(R0.ind) || U.pending || scene !== 'play' && scene !== 'pause') { box.classList.add('hidden'); if (R0 && !S.industries.includes(R0.ind)) U.radial = null; return; }
  const items = radialItems(R0.ind, R0.sub);
  const sig = (R0.sub || '') + R0.ind.id + items.map(i => i.label + i.note + !!i.dis).join('|');
  if (box.dataset.sig !== sig) {
    box.dataset.sig = sig; box.innerHTML = '';
    const n = items.length, rad = 62 + 11 * n;
    items.forEach((it, k) => {
      const a = -Math.PI / 2 + k * Math.PI * 2 / n;
      const b = el('button', 'rb' + (it.dis ? ' dis' : ''), (it.goods && it.goods.length ? `<b class="rgoods" title="Wozi: ${it.goods.map(c => CARGO[c].name).join(', ')}">${it.goods.slice(0, 6).map(c => icon(c, 16)).join('')}${it.goods.length > 6 ? `<em>+${it.goods.length - 6}</em>` : ''}</b>` : '') + vicon(it.ic) + `<span>${it.label}</span>${it.note ? `<i>${it.note}</i>` : ''}`);
      b.style.left = Math.round(Math.cos(a) * rad) + 'px'; b.style.top = Math.round(Math.sin(a) * rad * 0.82) + 'px';
      b.onpointerdown = e => { e.stopPropagation(); it.act(); box.dataset.sig = ''; };
      box.appendChild(b);
    });
    const c = el('button', 'rb mid', vicon('del')); c.title = 'Zamknij';
    c.onpointerdown = e => { e.stopPropagation(); U.radial = null; };
    box.appendChild(c);
  }
  const pr = project(R0.ind.x + 1, 0.5, R0.ind.z + 1);
  box.classList.remove('hidden'); box.style.transform = `translate(${Math.round(pr.x)}px, ${Math.round(pr.y)}px)`;
}

/** The hint text goes into the drop-down Podpowiedzi box; a tool's choices (sign, junction size, wagons) sit beside Buduj. */
function drawHint() {
  let t, o = '';
  $('#hintBox').classList.toggle('open', !!U.hints);
  if (U.place) {
    const P = U.place, nm = P.kind === 'station' ? 'Stacja załadunkowa (2 kratki)' : P.kind === 'park' ? `Parking 1×1 (+${tune.park_slots} miejsca)` : P.kind === 'fuel' ? 'Stacja firmowa 1×1' : P.kind === 'repair' ? 'Stacja napraw 1×1' : P.kind === 'gate' ? 'Brama firmowa 1×1' : `${CARGO[P.ind.def.out].bulk ? 'Silos' : 'Magazyn'} ${P.w}×${P.h}`;
    t = `${nm} przy: <b>${P.ind.def.name}</b>. Kliknij wolne miejsce ${P.kind === 'station' ? 'tak, by obie kratki dotykały zakładu' : P.kind === 'park' || P.kind === 'fuel' || P.kind === 'repair' ? 'przy garażu' : 'przy zakładzie lub jego drodze wewnętrznej'}.${P.kind === 'gate' ? ' Potem połącz ją drogą wewnętrzną z bramą innego zakładu: towar przejdzie sam.' : ''} Esc anuluje.`;
    if (U.hoverTile >= 0) { const sp = attachSpot(S, P.ind, P.kind, U.hoverTile, ...rotWH(P.w, P.h), U.rot); if (sp.err) t += ` · <b>${sp.err}</b>`; }
    if (P.kind === 'station' || P.w !== P.h) { o = `${P.kind === 'station' ? 'Stacja' : 'Plac'} ${(P.kind === 'station' ? rotWH(2, 1) : rotWH(P.w, P.h)).join('×')} ` + rotBtn(); t += ' R obraca.'; }
  } else if (U.build === 'znak') {
    o = 'Znak: ' + Object.keys(SIGNS).map(k => `<button class="mini${U.signKind === k ? ' on' : ''}" data-sign="${k}">${vicon(k)} ${SIGNS[k].name}</button>`).join(' ');
    t = 'Znak (' + money(tune.sign_cost) + '): wybierz rodzaj obok przycisku Buduj'
      + ` i kliknij kratkę drogi tuż przed skrzyżowaniem: ${SIGNS[U.signKind].desc}. Ten sam znak kliknięty znowu: zdejmuje. Esc kończy.`;
    if (U.hoverTile >= 0) { const c = toolCheck(U.hoverTile); if (c.err) t += ` · <b>${c.err}</b>`; }
  } else if (U.build === 'wewn') {
    t = `Droga wewnętrzna (${money(tune.road_cost)} za odcinek): przeciągnij od zakładu. Powiększa jego teren pod stację i magazyny; nie łączy się z ulicami i jeżdżą nią tylko twoje wózki.`;
    if (U.hoverTile >= 0) { const c = toolCheck(U.hoverTile); if (c.err && !S.priv[U.hoverTile]) t += ` · <b>${c.err}</b>`; }
  } else if (U.build === 'droga') {
    t = `Droga (${money(tune.road_cost)} za odcinek): przeciągnij po mapie, by ją wytyczyć. Przez wodę: most, +${money(tune.bridge_cost)} za odcinek, tylko prosto. Nad autostradą: wiadukt (${money(tune.viaduct_cost)}), w poprzek prostego odcinka. Wytyczona przez grę droga (ziemia z palikami) powstaje od razu. Esc kończy.`;
    if (U.hoverTile >= 0) { const c = toolCheck(U.hoverTile); if (c.err && (!S.road[U.hoverTile] || (S.hwy[U.hoverTile] && !S.via[U.hoverTile]))) t += ` · <b>${c.err}</b>`; }
  } else if (U.build === 'autostrada') {
    t = `Autostrada (${money(tune.hwy_cost)} za odcinek, most +${money(tune.bridge_cost)}): przeciągnij. Jedzie się ${tune.hwy_speed}× szybciej, bez skrzyżowań; łączy się z drogami tylko na obu końcach (wjazd i wyjazd) i przez zjazdy. Drogi nie przecina: przeciągnięta pod prostą ulicą robi wiadukt (+${money(tune.viaduct_cost)}). Esc kończy.`;
    if (U.hoverTile >= 0) { const c = toolCheck(U.hoverTile); if (c.err && (!S.road[U.hoverTile] || (!S.hwy[U.hoverTile] && !S.ramp[U.hoverTile]))) t += ` · <b>${c.err}</b>`; }
  } else if (U.build === 'zjazd') {
    o = 'Zjazd: ' + [[2, 3], [3, 3]].map(([w, h]) => `<button class="mini${U.rampSize[0] === w && U.rampSize[1] === h ? ' on' : ''}" data-ramp="${w}x${h}">${vicon('zjazd')} ${rotWH(w, h).join('×')}</button>`).join(' ') + rotBtn();
    t = `Zjazd z autostrady (${money(tune.ramp_cost)}): wybierz rozmiar obok przycisku Buduj`
      + ' i kliknij wolne miejsce przy autostradzie. Doprowadź do niego zwykłą drogę. Esc kończy.';
    if (U.hoverTile >= 0) { const c = toolCheck(U.hoverTile); if (c.err) t += ` · <b>${c.err}</b>`; }
  } else if (U.build === 'rondo') {
    t = `Rondo (${money(tune.roundabout_cost)}): kliknij skrzyżowanie. Wpuszcza ${tune.roundabout_capacity} pojazdy naraz i nikt nie czeka na zielone. Esc anuluje.`;
    if (U.hoverTile >= 0) { const c = toolCheck(U.hoverTile); if (c.err) t += ` · <b>${c.err}</b>`; }
  } else if (U.build === 'wyburz') {
    t = `Wyburz: kliknij garaż, zajezdnię, magazyn, silos, port albo przystanek, który postawiłeś. Zwrot ${Math.round(tune.demolish_refund * 100)}% kosztów (z ulepszeniami); jego trasy znikają, wolne pojazdy są sprzedane. Esc anuluje.`;
    const hi = U.hoverInd || industryAt(U.hoverTile); if (hi) t += canDemolish(hi) ? ` · <b>${hi.def.name}: zwrot ${money((hi.spent || 0) * tune.demolish_refund)}</b>` : ` · <b>${hi.def.name}: tego nie zburzysz</b>`;
  } else if (U.build === 'sygnal') {
    t = `Sygnał (${money(tune.signal_cost)}): kliknij tor. Dzieli linię na odcinki: pociągi w jedną stronę jadą jeden za drugim. Kliknij sygnał jeszcze raz, by go usunąć. Esc anuluje.`;
  } else if (U.build === 'mijanka') {
    t = `Mijanka (${money(tune.loop_cost)}): kliknij środek 3 kratek toru z rzędu (bez stacji, przejazdów i rozgałęzień). Tu pociągi jadące z naprzeciwka się mijają; bez niej na torze jest jeden pociąg naraz. Esc anuluje.`;
  } else if (U.build === 'przystanek') {
    t = `Przystanek (${money(tune.stop_cost)}): kliknij ulicę (nie skrzyżowanie). W mieście wsiadają tu ludzie; przy zakładzie (zasięg 3×3: wystarczy jedna kratka zakładu) wysiadają pracownicy. Linię z ${tune.line_min_stops}+ przystanków tworzysz w zajezdni. Wyburz usuwa przystanek. Esc kończy.`;
    if (U.hoverTile >= 0) { const c = toolCheck(U.hoverTile); if (c.err) t += ` · <b>${c.err}</b>`; }
  } else if (U.build === 'port') {
    t = `Port (${money(tune.port_cost)}): kliknij miejsce 2×2 na brzegu, tuż przy wodzie (morze, jezioro lub rzeka), także poza miastem. Statki pływają z portu do portu. Esc anuluje.`;
    if (U.hoverTile >= 0) { const c = canPlaceIn(S, 'port', U.hoverTile % S.N, (U.hoverTile / S.N) | 0); if (c.err) t += ` · <b>${c.err}</b>`; }
  } else if (U.build === 'zajezdnia') {
    o = 'Zajezdnia: ' + [[false, `Mała 1×1 · ${tune.depot_slots}→${tune.depot_up_slots} aut. · ${money(tune.depot_cost)}`], [true, `Duża ${rotWH(2, 1).join('×')} · ${tune.depot_big_slots}→${tune.depot_big_up_slots} aut. · ${money(tune.depot_big_cost)}`]]
      .map(([b, txt]) => `<button class="mini${!!U.depotBig === b ? ' on' : ''}" data-depot="${b ? 1 : 0}">${vicon('zajezdnia')} ${txt}</button>`).join(' ') + (U.depotBig ? rotBtn() : '');
    t = 'Zajezdnia autobusowa: wybierz wielkość obok przycisku Buduj i kliknij miejsce w mieście lub osiedlu. Dużą obracasz klawiszem R albo przyciskiem Obróć. Ulepszenie mieści więcej autobusów. Esc anuluje.';
    if (U.hoverTile >= 0) { const c = depotSpot(S, U.hoverTile, U.depotBig, U.rot); if (c.err) t += ` · <b>${c.err}</b>`; }
  } else if (U.build) {
    const [bw, bh] = buildWH(U.build);
    if (U.build === 'garaz') o = `Garaż ${bw}×${bh} ` + rotBtn();
    t = `${INDUSTRY[U.build].name} ${bw}×${bh} (${money(BUILDS[U.build].cost())}): kliknij miejsce w mieście lub osiedlu; domy na działce ustąpią.${U.build === 'garaz' ? ' R obraca budynek.' : ''} Esc anuluje.`;
    if (U.hoverTile >= 0) { const c = canPlaceIn(S, U.build, U.hoverTile % S.N, (U.hoverTile / S.N) | 0, bw, bh); if (c.err) t += ` · <b>${c.err}</b>`; }
  } else if (U.pending && U.mode === 'train') {
    const n = U.wagons = trainWagons(U.wagons);
    o = `Skład: lokomotywa + ` + Array.from({ length: tune.max_wagons }, (_, k) => `<button class="mini${n === k + 1 ? ' on' : ''}" data-wagons="${k + 1}">${k + 1}</button>`).join('')
      + ` wag. · ${money(trainCost(n))} · ${n * tune.wagon_cap} szt.`;
    t = `Pociąg z: <b>${U.pending.def.name}</b>. Złóż skład obok przycisku Buduj (${((1 + n) / 2).toLocaleString('pl-PL')} kratki długości), potem kliknij podświetlony cel. Esc anuluje.`;
  } else if (U.line) {
    const n = U.line.stops.length;
    o = `<button class="mini" data-lineundo${n ? '' : ' disabled'}>Cofnij</button> <button class="mini on" data-linedone${n >= tune.line_min_stops ? '' : ' disabled'}>Gotowe: ${n} przyst.</button>`;
    t = `Linia z: <b>${U.line.depot.def.name}</b>. Klikaj przystanki po kolei (co najmniej ${tune.line_min_stops}); Gotowe albo klik w pierwszy kończy. Autobus zabiera ludzi z przystanków w miastach i wysadza przy zakładach w zasięgu 3×3 przystanku. Esc anuluje.`;
  } else if (U.pending && U.mode === 'ship') t = `Statek z: <b>${U.pending.def.name}</b> (${money(tune.ship_cost)}). Kliknij inny port nad tą samą wodą. Esc anuluje.`;
  else if (U.pending) t = `Trasa z: <b>${U.pending.def.name}</b> (${VEHICLE[U.mode].name}). Kliknij podświetlony cel (zielona ramka)${VEHICLE[U.mode].road ? `; klik na drogę dodaje punkt przejazdu (${U.via.length}/4)` : ''}. Esc anuluje.`;
  else if (U.radial) t = 'Wybierz z menu przy budynku: stwórz trasę, ulepsz albo usuń trasę.';
  else if (!garages(S).length) t = 'Zacznij od garażu: Buduj → Budowa → Garaż, potem kliknij miejsce w mieście. W garażu kupujesz ciężarówki.';
  else t = 'Kliknij budynek: menu z trasą, ulepszeniem i usuwaniem trasy. Przeciągnij, aby przesunąć widok · kółko, +/− lub dwa palce: zoom · Q/E: obrót';
  if (U.pending && U.mode === 'train' && U.hover >= 0) {
    const tgt = U.hoverInd || industryAt(U.hover);
    if (tgt && !routeCargo(S, U.pending, tgt, 'train').err) {
      const key = U.pending.id + ':' + tgt.id + ':' + S.routes.length;
      if (U.railKey !== key) { U.railKey = key; U.railPlan = planRail(S, U.pending, tgt); }
      const pl = U.railPlan; t += pl.err ? ` · ${pl.err}` : ` · koszt linii ${money(pl.cost + trainCost(U.wagons))}`;
    }
  }
  if ($('#hint').innerHTML !== t) $('#hint').innerHTML = t;
  const ob = $('#opts'); if (ob._o !== o) { ob._o = o; ob.innerHTML = o; ob.classList.toggle('hidden', !o); }
}

function drawLabels() {
  const box = $('#labels'), seen = new Set(), now = performance.now(), refresh = now - (U.lastLbl || 0) > 250, placed = [];
  if (refresh) { U.lastLbl = now; U.blockers = ['#top', '#left', '#bottom', '#hintBox', '#panel'].map(q => $(q)).filter(e => !e.classList.contains('hidden')).map(e => e.getBoundingClientRect()); }
  const blocked = (x, y) => (U.blockers || []).some(r => x > r.left - 90 && x < r.right + 90 && y > r.top - 10 && y < r.bottom + 34);
  for (const ind of S.industries) {
    if (ind.def.fuel) continue; // fuel stations go without a label
    seen.add(ind.id);
    let l = U.labels.get(ind.id); if (!l) { l = el('div', 'lbl'); box.appendChild(l); U.labels.set(ind.id, l); }
    const pr = project(ind.x + 1, 1.5, ind.z + 1);
    if (!pr.on || blocked(pr.x, pr.y) || (U.radial && U.radial.ind === ind && !U.pending)) { l.style.display = 'none'; continue; }
    l.style.display = '';
    // Keep labels apart: a label that would sit on one already placed moves up a row.
    const w = l._w || 120, hgt = 24; let y = pr.y;
    for (let k = 0; k < 4; k++) {
      const hit = placed.find(q => Math.abs(q.x - pr.x) < (q.w + w) / 2 + 4 && Math.abs(q.y - y) < hgt);
      if (!hit) break; y = hit.y - hgt;
    }
    placed.push({ x: pr.x, y, w });
    l.style.transform = `translate(${Math.round(pr.x)}px, ${Math.round(y)}px) translate(-50%, -100%)`;
    if (!refresh) continue;
    const d = ind.def; let h = `<b>${d.name.replace(' (miasto)', '')}</b>`;
    if (d.out) h += ` ${icon(d.out, 16)}${Math.floor(ind.out)}`;
    if (d.warehouse) h += ind.types.length ? ind.types.map(c => ` ${icon(c, 16)}${Math.floor(ind.stock[c] || 0)}`).join('') : ' <span class="in">pusty</span>';
    if (d.inputs) h += Object.keys(d.inputs).map(c => ` <span class="in">${icon(c, 14)}${Math.floor(haveIn(ind, c))}</span>`).join('');
    if (d.settlement && townRequests(ind).length) h += `<i class="req" title="Prośba miasta: kliknij centrum">!</i>`;
    if (d.settlement) { const full = d.accepts.filter(c => CARGO[c] && (ind.took || {})[c] >= demandOf(S, ind, c)); if (full.length) h += ' ' + full.map(c => `<span class="sat" title="${CARGO[c].name}: na dziś pełno">${icon(c, 14)}</span>`).join(''); }
    if (d.settlement) { const T = ind.town || S.town; h += ` <span class="in">${tierOf(T).name} · ${icon('workers', 14)}${T.pop}${T.mood !== undefined ? ' ' + moodTip(T, 16) : ''}</span>`; }
    let cls = 'lbl';
    // A problem shows only as a mark: red when the plant stands still, yellow when it is held up. Its panel says what.
    if (d.inputs && ind.noInput && ind.out < 1) { h += '<i class="ex red" title="Kliknij zakład: brak wejścia">!</i>'; cls += ' bad'; }
    else if (ind.full || roadLeft(S, ind)) { h += `<i class="ex org" title="Kliknij zakład: ${ind.full ? 'magazyn pełny' : 'droga w budowie'}">!</i>`; cls += ' warnl'; }
    if (U.sel === ind) cls += ' sel';
    if (l.dataset.h !== h) { l.innerHTML = h; l.dataset.h = h; l._w = l.offsetWidth; }
    if (l.className !== cls) l.className = cls;
  }
  for (const [id, l] of U.labels) if (!seen.has(id)) { l.remove(); U.labels.delete(id); }
  // Town names on their borders, when shown.
  for (const T of S.towns) {
    let l = U.tlabels.get(T); if (!l) { l = el('div', 'lbl town'); box.appendChild(l); U.tlabels.set(T, l); }
    const pr = project(T.cx + 0.5, 0.3, T.cz + 0.5 + T.radius + 0.8);
    if (!U.borders || !pr.on || blocked(pr.x, pr.y)) { l.style.display = 'none'; continue; }
    l.style.display = ''; const h = `<b>${T.name}</b> <span class="in">${tierOf(T).name} · ${icon('workers', 14)}${T.pop}</span>`;
    if (l.dataset.h !== h) { l.innerHTML = h; l.dataset.h = h; }
    l.style.transform = `translate(${Math.round(pr.x)}px, ${Math.round(pr.y)}px) translate(-50%, -50%)`;
  }
}

function drawFloaters() {
  const box = $('#labels'), live = new Set(S.floaters);
  for (const f of S.floaters) {
    let e = U.floaters.get(f); if (!e) { e = el('div', 'floater' + (f.neg ? ' neg' : ''), f.text); box.appendChild(e); U.floaters.set(f, e); }
    const pr = project(f.x, 1.2 + f.t * 0.9, f.z);
    e.style.transform = `translate(${Math.round(pr.x)}px, ${Math.round(pr.y)}px) translate(-50%, -50%)`; e.style.opacity = String(Math.min(1, 2.2 - f.t));
  }
  for (const [f, e] of U.floaters) if (!live.has(f)) { e.remove(); U.floaters.delete(f); }
}

// ---- The investment tree -----------------------------------------------------------------------------------------
function drawTree() {
  $('#treeMoney').textContent = 'Kasa: ' + money(S.money);
  const body = $('#treeBody'), sig = TECH.map(t => (S.tech[t.id] ? 1 : canBuy(S, t) ? 2 : 0)).join('') + Math.floor(S.money / 500) + (U.treeOpen || '');
  if (body.dataset.sig === sig) return; body.dataset.sig = sig;
  const CW = 172, RH = 128, NW = 152, TOP = 40, X = t => 14 + t.col * CW, Y = t => TOP + t.row * RH;
  const cols = Math.max(...TECH.map(t => t.col)) + 1, rows = Math.max(...TECH.map(t => t.row)) + 1;
  let svg = `<svg class="links" width="${cols * CW + 20}" height="${rows * RH + TOP}">`;
  // Zones I, II, ...: bands behind the columns, each a shade darker.
  for (const z of TECH_ZONES) {
    const x0 = 6 + z.c0 * CW, w = (z.c1 - z.c0 + 1) * CW;
    svg += `<rect x="${x0}" y="0" width="${w - 4}" height="${rows * RH + TOP}" rx="10" fill="${z.bg}"/><text x="${x0 + w / 2 - 2}" y="27" text-anchor="middle" font-size="20" font-weight="800" fill="#5b3a22" font-family="Georgia, serif">${z.name}</text>`;
  }
  // Links run only through the gaps: right out of the source, down or up the column gap after it,
  // along the gap above the target's row, down the gap before the target, and into it with an arrowhead.
  svg += `<defs><marker id="ah" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0L10 5L0 10z" fill="#a99f8f"/></marker><marker id="ahOn" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0L10 5L0 10z" fill="#6a9e55"/></marker></defs>`;
  const links = []; for (const t of TECH) t.req.forEach((r, k) => links.push({ a: TECH.find(x => x.id === r), t, k }));
  links.sort((p, q) => (S.tech[p.t.id] ? 1 : 0) - (S.tech[q.t.id] ? 1 : 0)); // bought links drawn on top
  for (const { a, t, k } of links) {
    const on = S.tech[t.id], ya = Y(a) + 34, yt = Y(t) + 34 + k * 8, x1 = X(a) + NW + 8, x2 = X(t) - 8;
    let d;
    if (t.col === a.col + 1 || x2 <= x1) d = `M${X(a) + NW} ${ya} H${x1} V${yt} H${X(t)}`;
    else { const yg = Y(t) - 6 - (k % 3) * 3; d = `M${X(a) + NW} ${ya} H${x1} V${yg} H${x2} V${yt} H${X(t)}`; }
    svg += `<path d="${d}" stroke="${on ? '#6a9e55' : '#a99f8f'}" stroke-width="2.5" fill="none" stroke-linejoin="round" marker-end="url(#${on ? 'ahOn' : 'ah'})"/>`;
  }
  svg += '</svg>';
  body.innerHTML = svg; body.style.width = (cols * CW + 20) + 'px'; body.style.height = (rows * RH + TOP) + 'px';
  for (const t of TECH) {
    const own = S.tech[t.id], ok = canBuy(S, t), reqOk = t.req.every(r => S.tech[r]);
    const open = U.treeOpen === t.id;
    const n = el('div', 'node' + (own ? ' own' : ok ? ' can' : reqOk ? ' poor' : ' lock') + (open ? ' open' : ''));
    n.style.left = X(t) + 'px'; n.style.top = Y(t) + 'px';
    const chain = (t.spawn || []).map(s => INDUSTRY[s].out ? icon(INDUSTRY[s].out, 16) : '').join('');
    n.title = t.desc + (reqOk ? '' : '\nWymaga: ' + t.req.map(r => TECH.find(x => x.id === r).name).join(', '));
    const reqTxt = t.req.length ? `<p class="req">Wymaga: ${t.req.map(r => TECH.find(x => x.id === r).name).join(', ')}</p>` : '';
    n.innerHTML = `<b>${t.name}</b><p>${t.desc}</p>${open ? reqTxt : ''}<button class="more" title="Rozwiń opis">${open ? '▴ mniej' : '▾ więcej'}</button><div class="cost">${own ? 'Kupione' : money(t.cost)}<span class="nc">${chain}</span></div>`;
    n.querySelector('.more').onpointerdown = e => { e.stopPropagation(); U.treeOpen = open ? null : t.id; sfx('click'); drawTree(); };
    if (!own) n.onpointerdown = () => { if (buyTech(S, t)) { toast('Inwestycja: ' + t.name, 'good'); body.dataset.sig = ''; drawTree(); } else toast(reqOk ? 'Brak pieniędzy: ' + money(t.cost) : 'Najpierw: ' + t.req.map(r => TECH.find(x => x.id === r).name).join(', '), 'err'); };
    body.appendChild(n);
  }
}

// ---- Pointer input ---------------------------------------------------------------------------------------------
function initPointer(canvas) {
  let drag = null;
  canvas.addEventListener('contextmenu', e => e.preventDefault());
  canvas.addEventListener('pointerdown', e => {
    U.camGoal = null; U.menu = false;
    try { canvas.setPointerCapture(e.pointerId); } catch (_) { /* a synthetic pointer */ }
    if (PAINT.includes(U.build) && e.button === 0 && (scene === 'play' || scene === 'pause')) { // paint road, no panning
      U.paint = { last: -1, n: 0, cost: 0, bridges: 0, vias: 0, err: null }; paintTo(pickTile(S, e.clientX, e.clientY)); drag = null; return;
    }
    drag = { x: e.clientX, y: e.clientY, moved: 0, btn: e.button };
  });
  canvas.addEventListener('pointermove', e => {
    if (scene === 'play' || scene === 'pause') { const pi = pickIndustry(e.clientX, e.clientY); U.hoverTile = pickTile(S, e.clientX, e.clientY); U.hover = pi ? pi.door : U.hoverTile; U.hoverInd = pi; }
    if (U.paint) { paintTo(U.hoverTile); return; }
    if (!drag) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.moved += Math.abs(dx) + Math.abs(dy);
    if (drag.moved > 6) { panBy(dx, dy); }
    drag.x = e.clientX; drag.y = e.clientY;
    canvas.style.cursor = drag.moved > 6 ? 'grabbing' : '';
  });
  canvas.addEventListener('pointerup', e => {
    canvas.style.cursor = '';
    if (U.paint) {
      const P = U.paint; U.paint = null; U.lastMoved = 999;
      if (P.n) toast(`Zbudowano ${P.n} odc. ${U.build === 'wewn' ? 'drogi wewnętrznej' : U.build === 'autostrada' ? 'autostrady' : 'drogi'}${P.bridges ? `, w tym ${P.bridges} mostu` : ''}${P.vias ? `, wiadukty: ${P.vias}` : ''} (−${money(P.cost)})`, 'good'); else if (P.err) { toast(P.err, 'err'); }
      return;
    }
    U.lastMoved = drag ? drag.moved : 0;
    if (drag && drag.moved <= 6 && drag.btn === 2) { U.pending = null; U.sel = null; U.radial = null; U.build = null; U.place = null; U.via = []; }
    drag = null;
  });
  // Selecting is on click, so a drag that pans never selects.
  canvas.addEventListener('click', e => {
    const moved = U.lastMoved || 0; U.lastMoved = 0;
    if (moved > 6) return;
    const t = pickTile(S, e.clientX, e.clientY);
    if (U.place) { placeAt(t); return; }
    if (U.build) { buildAt(t); return; }
    const pi = pickIndustry(e.clientX, e.clientY); clickTile(pi ? -2 : t, pi);
  });
  canvas.addEventListener('wheel', e => { e.preventDefault(); zoomBy(Math.exp(e.deltaY * 0.0012)); }, { passive: false });
  // Two fingers: pinch to zoom.
  const touch = new Map(); let pinch = 0;
  canvas.addEventListener('pointerdown', e => { if (e.pointerType === 'touch') touch.set(e.pointerId, [e.clientX, e.clientY]); });
  canvas.addEventListener('pointermove', e => {
    if (!touch.has(e.pointerId)) return; touch.set(e.pointerId, [e.clientX, e.clientY]);
    if (touch.size !== 2) { pinch = 0; return; }
    const [a, b] = [...touch.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]);
    if (pinch) zoomBy(pinch / d); pinch = d; drag = null;
  });
  const lift = e => { touch.delete(e.pointerId); pinch = 0; };
  canvas.addEventListener('pointerup', lift); canvas.addEventListener('pointercancel', lift);
}

/** Zooms the camera by a factor (above 1: out), kept between zoom_min and zoom_max. */
function zoomBy(f) { R.view.zoom = Math.max(tune.zoom_min, Math.min(tune.zoom_max, R.view.zoom * f)); }
/** Tools painted by dragging over the map. */
const PAINT = ['droga', 'wewn', 'autostrada'];
/** Whether the road or roundabout tool can work on a tile. */
function toolCheck(t) {
  if (U.build === 'rondo') return canRoundabout(S, t);
  if (U.build === 'przystanek') return canStopAt(S, t);
  if (U.build === 'wewn') return canPrivAt(S, t);
  if (U.build === 'autostrada') return canRoadAt(S, t, true, U.paint ? U.paint.last : -1);
  if (U.build === 'zjazd') { const sp = rampSpot(S, t, ...rotWH(U.rampSize[0], U.rampSize[1])); return sp.err ? sp : S.money < tune.ramp_cost ? { err: 'Potrzeba $' + tune.ramp_cost } : { ok: true }; }
  if (U.build === 'droga') return canRoadAt(S, t, false, U.paint ? U.paint.last : -1);
  if (U.build === 'znak') {
    if (t < 0 || !S.road[t] || S.rail[t] || S.hwy[t] || S.ramp[t]) return { err: 'Znak stawiasz na drodze przy skrzyżowaniu' };
    return roadDegree(S, t) <= 2 && crossingsBeside(S, t).length ? { ok: true } : { err: 'Znak stawiasz na wlocie, kratkę przed skrzyżowaniem' };
  }
  return canRoadAt(S, t);
}
/** A click while placing a station or a store beside a plant. */
function placeAt(t) {
  const P = U.place; if (!P || !S.industries.includes(P.ind)) { U.place = null; return; }
  const sp = attachSpot(S, P.ind, P.kind, t, ...rotWH(P.w, P.h), U.rot);
  if (sp.err) { toast(sp.err, 'err'); return; }
  const r = buildAttach(S, P.ind, P.kind, sp);
  if (r.err) { toast(r.err, 'err'); return; }
  toast(P.kind === 'station' ? `${P.ind.def.name}: stacja załadunkowa (${tune.station_slots} ciężarówki naraz)` : P.kind === 'park' ? `${P.ind.def.name}: parking (+${tune.park_slots} miejsca, razem ${gSlots(P.ind)})` : P.kind === 'fuel' ? `${P.ind.def.name}: stacja firmowa — tańsze paliwo` : P.kind === 'repair' ? `${P.ind.def.name}: stacja napraw — mniej awarii` : P.kind === 'gate' ? `${P.ind.def.name}: brama firmowa. Połącz ją drogą wewnętrzną z bramą innego zakładu.` : `${P.ind.def.name}: ${CARGO[P.ind.def.out].bulk ? 'silos' : 'magazyn'} ${P.w}×${P.h} (+${sp.tiles.length * tune.yard_store} miejsca)`, 'good');
  U.place = null; U.sel = P.ind;
}
/** Lays road from the last painted tile to this one, along x then z, so a fast stroke stays joined. */
function paintTo(t) {
  const P = U.paint; if (!P || t < 0 || t === P.last) return;
  const N = S.N, tiles = [];
  if (P.last < 0) tiles.push(t);
  else {
    let x = P.last % N, z = (P.last / N) | 0; const tx = t % N, tz = (t / N) | 0;
    while (x !== tx) { x += Math.sign(tx - x); tiles.push(z * N + x); }
    while (z !== tz) { z += Math.sign(tz - z); tiles.push(z * N + x); }
  }
  let prev = P.last;
  for (const k of tiles) {
    // An existing road is passed over, but a road painted across a motorway (or a motorway under a street) is a viaduct.
    const pass = U.build === 'wewn' ? S.priv[k] : U.build === 'autostrada' ? S.road[k] && (S.hwy[k] || S.ramp[k]) : S.road[k] && (!S.hwy[k] || S.via[k]);
    if (pass) { prev = k; continue; }
    const r = U.build === 'wewn' ? buildPrivAt(S, k) : U.build === 'autostrada' ? buildHwyAt(S, k, prev) : buildRoadAt(S, k, prev);
    prev = k;
    if (r.err) { P.err = r.err; continue; }
    P.n++; P.cost += r.cost || tune.road_cost; if (r.water) P.bridges++; if (r.via) P.vias++; sfx('click');
  }
  P.last = t;
}
function buildAt(t) {
  if (scene !== 'play' && scene !== 'pause' || t < 0) return;
  if (PAINT.includes(U.build)) return; // painted with the pointer
  if (U.build === 'zjazd') {
    const r = buildRamp(S, t, ...rotWH(U.rampSize[0], U.rampSize[1]));
    if (r.err) { toast(r.err, 'err'); return; }
    toast(`Zjazd ${rotWH(U.rampSize[0], U.rampSize[1]).join('×')} zbudowany: doprowadź do niego drogę`, 'good'); sfx('build'); return;
  }
  if (U.build === 'znak') {
    const r = placeSign(S, t, U.signKind);
    if (r.err) { toast(r.err, 'err'); return; }
    toast(`${SIGNS[U.signKind].name}: ${r.ok}`, 'good'); sfx('build'); return;
  }
  if (U.build === 'przystanek') {
    const r = buildStopAt(S, t);
    if (r.err) { toast(r.err, 'err'); return; }
    toast(`Przystanek w: ${r.ok.name}`, 'good'); return;
  }
  if (U.build === 'wyburz' && S.stopT[t]) { const r = removeStop(S, t); if (r.err) { toast(r.err, 'err'); } else { toast('Przystanek usunięty', ''); sfx('build'); } return; }
  if (U.build === 'wyburz') {
    const ind = industryAt(t);
    if (!ind) { toast('Kliknij budynek postawiony przez ciebie: garaż, zajezdnię, magazyn lub silos', 'err'); return; }
    const r = demolish(S, ind);
    if (r.err) { toast(r.err, 'err'); return; }
    if (U.sel === ind) U.sel = null; if (U.radial && U.radial.ind === ind) U.radial = null;
    toast(`${ind.def.name} wyburzony: zwrot ${money(r.ok)}`, 'good'); return;
  }
  if (U.build === 'sygnal' || U.build === 'mijanka') {
    const r = U.build === 'sygnal' ? placeSignal(S, t) : placeLoop(S, t);
    if (r.err) { toast(r.err, 'err'); return; }
    toast(U.build === 'sygnal' ? `Sygnał ${r.ok}` : 'Mijanka zbudowana: tu pociągi się miną', 'good'); sfx('build'); return;
  }
  if (U.build === 'rondo') {
    const r = buildRoundabout(S, t);
    if (r.err) { toast(r.err, 'err'); return; }
    toast('Rondo zbudowane: skrzyżowanie przepuszcza więcej pojazdów', 'good'); sfx('build'); return;
  }
  let w;
  if (U.build === 'zajezdnia') { const sp = depotSpot(S, t, U.depotBig, U.rot); w = sp.err ? sp : buildIn(S, 'zajezdnia', sp.x, sp.z, sp.w, sp.h); }
  else w = buildIn(S, U.build, t % S.N, (t / S.N) | 0, ...buildWH(U.build));
  if (w.err) { toast(w.err, 'err'); return; }
  toast(w.def.port ? `${w.def.name} zbudowany. Zwieź do niego towar, potem kliknij go → Stwórz trasę → Statek do drugiego portu.` : w.def.busOnly ? `${w.def.name} zbudowana (${gSlots(w)} autobusy). Kliknij ją, aby kupić autobusy.` : w.def.garage ? `${w.def.name} zbudowany. Kliknij go, aby kupić ciężarówki.` : w.def.silo ? `${w.def.name} zbudowany. Zwieź do niego zboże z farm.` : `${w.def.name} zbudowany. Pierwsza trasa do niego ustali, co przechowuje.`, 'good');
  U.build = null; U.sel = w; U.radial = { ind: w, sub: null }; U.camGoal = [w.x + 1, w.z + 1];
}

/** A click on the map: a target while a route is being made, else a building's ring menu. */
function clickTile(t, picked) {
  if (scene === 'title') { startGame(); return; }
  if (scene !== 'play' && scene !== 'pause') return;
  if (U.line) { lineClick(t); return; }
  const ind = picked || industryAt(t);
  if (U.pending) {
    if (!ind && t >= 0 && S.road[t] && VEHICLE[U.mode].road) { // a waypoint the route must pass
      if (U.via.length >= 4) { toast('Najwyżej 4 punkty przejazdu', 'err'); return; }
      U.via.push(t); toast(`Punkt przejazdu ${U.via.length}: trasa pojedzie tędy`, ''); sfx('click'); return;
    }
    if (ind && ind !== U.pending) {
      const r = createRoute(S, U.pending, ind, U.mode, U.via, U.wagons);
      if (r.err) { toast(r.err, 'err'); return; }
      toast(`Nowa trasa: ${nameOf(S, U.pending)} → ${nameOf(S, ind)} (${VEHICLE[U.mode].name})`, 'good');
      U.selRoute = r; U.pending = null; U.sel = null; U.via = []; return;
    }
    U.pending = null; U.via = []; if (!ind) { U.sel = null; return; }
  }
  if (!ind) { U.sel = null; U.radial = null; return; }
  if (U.radial && U.radial.ind === ind) { U.radial = null; return; }
  U.sel = ind; U.radial = { ind, sub: null }; U.camGoal = [ind.x + 1, ind.z + 1]; sfx('click');
}
