// PROTOTYPE - NOT FOR PRODUCTION
// Question: Czy wyznaczanie tras i usuwanie korków w rosnącym mieście przez 15–20 minut jest satysfakcjonujące, a drzewko inwestycji ciągle daje następną rzecz do odblokowania?
// Date: 2026-12-08
// The 3D view: a pastel low-poly island under an orthographic (isometric) camera.
// Every building, vehicle and load is modelled here from simple solids; no sprites, no emoji.
'use strict';

const R = {}; // renderer state
const hash = (x, z, k = 0) => { let h = (x * 374761393 + z * 668265263 + k * 1442695041) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

// ---- Small modelling kit -------------------------------------------------------------------------
const matCache = new Map();
function mat(color, opt) {
  const key = color + (opt ? JSON.stringify(opt) : '');
  let m = matCache.get(key);
  if (!m) { m = new THREE.MeshLambertMaterial(Object.assign({ color, flatShading: true }, opt || {})); matCache.set(key, m); }
  return m;
}
function add(parent, geo, color, x, y, z, rx = 0, ry = 0, rz = 0, opt) {
  const m = new THREE.Mesh(geo, mat(color, opt)); m.position.set(x, y, z); m.rotation.set(rx, ry, rz);
  m.castShadow = true; m.receiveShadow = true; parent.add(m); return m;
}
/** The glass of lit windows, shared: blue by day, warm yellow at night (set in applyLight). */
function winMat() { if (!R.winMat) R.winMat = new THREE.MeshLambertMaterial({ color: '#a7c7d9', emissive: '#ffc864', emissiveIntensity: 0 }); return R.winMat; }
/** A window on a building's wall, facing +z unless turned. */
const win = (p, w, h, x, y, z, ry = 0) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.02), winMat()); m.position.set(x, y + h / 2, z); m.rotation.y = ry; p.add(m); return m; };
const box = (p, w, h, d, c, x, y, z, ry = 0) => add(p, new THREE.BoxGeometry(w, h, d), c, x, y + h / 2, z, 0, ry);
const cyl = (p, rt, rb, h, seg, c, x, y, z, rx = 0, rz = 0) => add(p, new THREE.CylinderGeometry(rt, rb, h, seg), c, x, y, z, rx, 0, rz);
const cone = (p, r, h, seg, c, x, y, z) => add(p, new THREE.ConeGeometry(r, h, seg), c, x, y + h / 2, z);
/** A gable roof: a triangular prism with its ridge along x. */
function gableGeo(w, h, d) {
  const g = new THREE.BufferGeometry(), a = w / 2, b = d / 2;
  const v = [-a, 0, -b, -a, 0, b, -a, h, 0, a, 0, -b, a, h, 0, a, 0, b,
    -a, 0, -b, -a, h, 0, a, h, 0, -a, 0, -b, a, h, 0, a, 0, -b,
    -a, 0, b, a, 0, b, a, h, 0, -a, 0, b, a, h, 0, -a, h, 0];
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals(); return g;
}
const gable = (p, w, h, d, c, x, y, z, ry = 0) => add(p, gableGeo(w, h, d), c, x, y, z, 0, ry, 0, { side: THREE.DoubleSide });
/** A sawtooth roof: wedges with one upright face, like a workshop's north-light roof. */
function wedgeGeo(w, h, d) {
  const g = new THREE.BufferGeometry(), a = w / 2, b = d / 2;
  const v = [-a, 0, -b, -a, h, -b, -a, 0, b, a, 0, -b, a, 0, b, a, h, -b,
    -a, 0, -b, a, 0, -b, a, h, -b, -a, 0, -b, a, h, -b, -a, h, -b,
    -a, h, -b, a, h, -b, a, 0, b, -a, h, -b, a, 0, b, -a, 0, b];
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals(); return g;
}

// ---- Loads on vehicles ----------------------------------------------------------------------------
/** The load a vehicle carries, drawn as what it is: logs, planks, coal, panes... length along z. */
function makeLoad(c, len, wid) {
  const g = new THREE.Group(), col = CARGO[c] ? CARGO[c].color : '#ccc';
  const L = len, W = wid;
  switch (c) {
    case 'drewno': for (let k = 0; k < 3; k++) cyl(g, 0.045, 0.045, L, 6, k === 1 ? '#b07a45' : '#94643a', (k - 1) * 0.07, 0.05 + (k === 1 ? 0.06 : 0), 0, Math.PI / 2); break;
    case 'deski': for (let k = 0; k < 3; k++) box(g, W * 0.9, 0.025, L * (0.95 - k * 0.04), k % 2 ? '#f0cf92' : '#e2b874', 0, k * 0.03, 0); break;
    case 'meble': box(g, W * 0.8, 0.1, L * 0.4, '#b9824f', 0, 0, -L * 0.22); box(g, W * 0.6, 0.14, L * 0.35, '#d7a56f', 0, 0, L * 0.22); box(g, W * 0.6, 0.02, L * 0.35, '#f3e3c6', 0, 0.14, L * 0.22); break;
    case 'wegiel': case 'ruda': case 'piasek': case 'zboze': case 'kamien': case 'glina': {
      const m = add(g, new THREE.DodecahedronGeometry(0.1, 0), col, 0, 0.04, 0); m.scale.set(W * 6.5, 0.7, L * 5.5);
      if (c === 'kamien') { box(g, 0.07, 0.06, 0.07, '#bdbcb4', 0.04, 0.06, L * 0.2); box(g, 0.06, 0.05, 0.06, '#8f8e87', -0.05, 0.06, -L * 0.15); }
      if (c === 'zboze') for (let k = -1; k <= 1; k++) cyl(g, 0.01, 0.01, 0.08, 4, '#d9b84a', k * 0.05, 0.1, k * 0.04);
      break;
    }
    case 'maka': for (let k = 0; k < 4; k++) { const m = add(g, new THREE.CapsuleGeometry(0.04, 0.06, 2, 6), '#f7f2e6', (k % 2 - 0.5) * W * 0.5, 0.05, (Math.floor(k / 2) - 0.5) * L * 0.4, Math.PI / 2); m.scale.set(1, 1, 0.8); } break;
    case 'chleb': for (let k = 0; k < 3; k++) { const m = add(g, new THREE.CapsuleGeometry(0.035, 0.07, 2, 6), '#c98b47', 0, 0.04, (k - 1) * L * 0.3, Math.PI / 2); m.scale.set(1.2, 0.8, 1); } box(g, W * 0.9, 0.02, L, '#e9d8b4', 0, 0, 0); break;
    case 'cement': cyl(g, 0.08, 0.08, L * 0.9, 8, '#d8d2c4', 0, 0.09, 0, Math.PI / 2); break;
    case 'szklo': for (let k = 0; k < 3; k++) box(g, W * 0.8, 0.14, 0.015, '#bfe8f2', 0, 0, (k - 1) * L * 0.25); break;
    case 'okna': for (let k = 0; k < 2; k++) { const fz = (k - 0.5) * L * 0.4; box(g, W * 0.8, 0.16, 0.03, '#f5f0e6', 0, 0, fz); box(g, W * 0.65, 0.12, 0.035, '#7cc3dd', 0, 0.02, fz); box(g, 0.015, 0.12, 0.04, '#f5f0e6', 0, 0.02, fz); } break;
    case 'zelazo': for (let k = 0; k < 4; k++) box(g, W * 0.35, 0.04, L * 0.35, '#7d7f8a', (k % 2 - 0.5) * W * 0.45, Math.floor(k / 2) * 0.045, 0); break;
    case 'stal': for (let k = 0; k < 2; k++) { box(g, 0.07, 0.012, L * 0.95, '#9fb2c4', (k - 0.5) * 0.09, 0, 0); box(g, 0.012, 0.05, L * 0.95, '#8aa0b5', (k - 0.5) * 0.09, 0.01, 0); box(g, 0.07, 0.012, L * 0.95, '#9fb2c4', (k - 0.5) * 0.09, 0.06, 0); } break;
    case 'papier': for (let k = 0; k < 2; k++) { cyl(g, 0.07, 0.07, W * 0.8, 10, '#f3f1ea', 0, 0.07, (k - 0.5) * L * 0.45, 0, Math.PI / 2); cyl(g, 0.02, 0.02, W * 0.82, 6, '#b9b3a6', 0, 0.07, (k - 0.5) * L * 0.45, 0, Math.PI / 2); } break;
    case 'ksiazki': for (let k = 0; k < 3; k++) box(g, W * 0.7, 0.05, L * 0.28, ['#8e6fb0', '#c96f63', '#5f9ea0'][k], 0, k * 0.05, (k - 1) * 0.02); break;
    case 'wegiel_drz': for (let k = 0; k < 4; k++) { const m = add(g, new THREE.CapsuleGeometry(0.045, 0.05, 2, 6), '#5b4a40', (k % 2 - 0.5) * W * 0.5, 0.05, (Math.floor(k / 2) - 0.5) * L * 0.4, Math.PI / 2); m.scale.set(1, 1, 0.8); } break;
    case 'cegla': for (let k = 0; k < 2; k++) { box(g, W * 0.4, 0.12, L * 0.38, '#b5523b', (k - 0.5) * W * 0.45, 0, -L * 0.2); box(g, W * 0.4, 0.12, L * 0.38, '#c4654b', (k - 0.5) * W * 0.45, 0, L * 0.2); } box(g, W * 0.9, 0.02, L * 0.9, '#a5835f', 0, -0.01, 0); break;
    case 'prefabrykat': for (let k = 0; k < 2; k++) { box(g, 0.025, 0.2, L * 0.8, '#d9d4c9', (k - 0.5) * W * 0.4, 0, 0); box(g, 0.03, 0.07, 0.1, '#7cc3dd', (k - 0.5) * W * 0.4, 0.08, -L * 0.15); box(g, 0.03, 0.07, 0.1, '#7cc3dd', (k - 0.5) * W * 0.4, 0.08, L * 0.18); } break;
    case 'bawelna': for (let k = 0; k < 3; k++) { box(g, W * 0.75, 0.13, L * 0.28, '#f7f5ef', 0, 0, (k - 1) * L * 0.31); box(g, W * 0.77, 0.015, 0.02, '#9a7b5a', 0, 0.07, (k - 1) * L * 0.31); } break;
    case 'material': for (let k = 0; k < 3; k++) cyl(g, 0.05, 0.05, W * 0.8, 10, ['#6f9fd8', '#d96f8e', '#f2c14e'][k], 0, 0.05 + (k === 1 ? 0.07 : 0), (k - 1) * L * 0.22 * (k === 1 ? 0 : 1), 0, Math.PI / 2); break;
    case 'ubrania': for (let k = 0; k < 2; k++) { box(g, W * 0.75, 0.12, L * 0.38, '#e0c9a6', 0, 0, (k - 0.5) * L * 0.45); box(g, W * 0.4, 0.012, L * 0.2, '#d96f8e', 0, 0.12, (k - 0.5) * L * 0.45); } break;
    case 'ryby': case 'mieso': case 'konserwy': case 'mleko': case 'wypieki': { // crates (fish on ice, meat, cans, bottles, cake boxes)
      const top = { ryby: '#e9f6fb', mieso: '#f3d1c8', konserwy: '#e07a5f', mleko: '#8fb8de', wypieki: '#ffffff' }[c];
      for (let k = 0; k < 2; k++) { box(g, W * 0.75, 0.09, L * 0.38, col, 0, 0, (k - 0.5) * L * 0.45); box(g, W * 0.7, 0.012, L * 0.34, top, 0, 0.09, (k - 0.5) * L * 0.45); }
      break;
    }
    case 'surowe': cyl(g, 0.09, 0.09, L * 0.9, 12, '#e8edf1', 0, 0.1, 0, Math.PI / 2); box(g, 0.06, 0.03, 0.08, '#9aa3ab', 0, 0.19, 0); break;
    case 'zywiec': { for (const s2 of [-1, 1]) box(g, 0.015, 0.14, L * 0.9, '#8a6447', s2 * W * 0.42, 0, 0);
      for (let k = 0; k < 2; k++) { box(g, W * 0.5, 0.09, L * 0.3, '#f4efe6', 0, 0.02, (k - 0.5) * L * 0.42); box(g, W * 0.3, 0.092, L * 0.12, '#3d3a3a', 0, 0.02, (k - 0.5) * L * 0.42); } break; }
    case 'narzedzia': for (let k = 0; k < 2; k++) { box(g, W * 0.7, 0.09, L * 0.35, '#d9534f', 0, 0, (k - 0.5) * L * 0.45); box(g, W * 0.72, 0.015, 0.02, '#f6d7a6', 0, 0.05, (k - 0.5) * L * 0.45); } break;
  }
  return g;
}

// ---- Vehicles ---------------------------------------------------------------------------------------
const COMPANY = '#f08a5d', COMPANY2 = '#ffd7a8', RIVAL = '#5b6fd6'; // the player's orange; the rival company's blue
function wheels(g, xs, zs, r = 0.045) {
  for (const x of xs) for (const z of zs) cyl(g, r, r, 0.03, 8, '#3d3a3a', x, r, z, 0, Math.PI / 2);
}
/** Builds a vehicle model; returns {group, loadSlot} with the load slot's length and width. */
function makeVehicle(kind, co = COMPANY) {
  const g = new THREE.Group(); let slot = null;
  if (kind === 'truckc') { // closed box: the load rides inside
    box(g, 0.2, 0.03, 0.46, '#5b5552', 0, 0.045, 0);
    box(g, 0.2, 0.14, 0.13, co, 0, 0.07, 0.16); box(g, 0.18, 0.05, 0.02, '#cfe9f2', 0, 0.15, 0.226);
    box(g, 0.21, 0.2, 0.31, '#f4ede2', 0, 0.075, -0.07); box(g, 0.212, 0.035, 0.31, co, 0, 0.2, -0.07);
    box(g, 0.15, 0.15, 0.01, '#d8cfc0', 0, 0.09, -0.225); wheels(g, [-0.1, 0.1], [0.15, -0.14]);
  } else if (kind === 'bigtruckc') {
    box(g, 0.21, 0.03, 0.72, '#5b5552', 0, 0.045, -0.06);
    box(g, 0.21, 0.17, 0.15, co, 0, 0.07, 0.24); box(g, 0.19, 0.06, 0.02, '#cfe9f2', 0, 0.17, 0.316);
    box(g, 0.08, 0.04, 0.15, '#c9663f', 0, 0.24, 0.22);
    box(g, 0.22, 0.24, 0.53, '#f4ede2', 0, 0.075, -0.13); box(g, 0.222, 0.04, 0.53, co, 0, 0.24, -0.13);
    wheels(g, [-0.105, 0.105], [0.24, -0.06, -0.3]);
  } else if (kind === 'truck') {
    box(g, 0.2, 0.03, 0.46, '#5b5552', 0, 0.045, 0);
    box(g, 0.2, 0.14, 0.13, co, 0, 0.07, 0.16); box(g, 0.18, 0.05, 0.02, '#cfe9f2', 0, 0.15, 0.226);
    box(g, 0.2, 0.02, 0.3, '#e6dccd', 0, 0.075, -0.07); wheels(g, [-0.1, 0.1], [0.15, -0.14]);
    slot = { y: 0.095, z: -0.07, L: 0.28, W: 0.18 };
  } else if (kind === 'bigtruck') {
    box(g, 0.21, 0.03, 0.72, '#5b5552', 0, 0.045, -0.06);
    box(g, 0.21, 0.17, 0.15, co, 0, 0.07, 0.24); box(g, 0.19, 0.06, 0.02, '#cfe9f2', 0, 0.17, 0.316);
    box(g, 0.08, 0.04, 0.15, '#c9663f', 0, 0.24, 0.22);
    box(g, 0.21, 0.025, 0.52, '#e6dccd', 0, 0.075, -0.13); wheels(g, [-0.105, 0.105], [0.24, -0.06, -0.3]);
    slot = { y: 0.1, z: -0.13, L: 0.5, W: 0.19 };
  } else if (kind === 'tir' || kind === 'tirc') { // a tractor unit and a long semi-trailer: twice a lorry's load
    box(g, 0.22, 0.03, 0.98, '#4a4545', 0, 0.045, -0.12);
    box(g, 0.22, 0.2, 0.17, co, 0, 0.07, 0.38); box(g, 0.2, 0.07, 0.02, '#cfe9f2', 0, 0.19, 0.466); box(g, 0.2, 0.06, 0.12, co, 0, 0.27, 0.34);
    if (kind === 'tirc') { box(g, 0.23, 0.26, 0.78, '#f4ede2', 0, 0.08, -0.2); box(g, 0.232, 0.04, 0.78, co, 0, 0.26, -0.2); }
    else { box(g, 0.22, 0.025, 0.78, '#e6dccd', 0, 0.08, -0.2); for (const x of [-0.105, 0.105]) box(g, 0.012, 0.05, 0.78, '#b8ad9c', x, 0.1, -0.2); slot = { y: 0.105, z: -0.2, L: 0.76, W: 0.2 }; }
    wheels(g, [-0.11, 0.11], [0.38, 0.2, -0.42, -0.53]);
  } else if (kind === 'van') {
    box(g, 0.18, 0.12, 0.3, '#ffd166', 0, 0.06, 0); box(g, 0.17, 0.06, 0.1, '#ffd166', 0, 0.16, -0.04);
    box(g, 0.16, 0.05, 0.02, '#cfe9f2', 0, 0.12, 0.151); box(g, 0.181, 0.02, 0.3, co, 0, 0.12, 0);
    wheels(g, [-0.09, 0.09], [0.1, -0.1], 0.04);
    slot = { y: 0.22, z: -0.04, L: 0.12, W: 0.12 };
  } else if (kind === 'bus') {
    box(g, 0.21, 0.2, 0.62, '#5fb7a8', 0, 0.06, 0); box(g, 0.212, 0.06, 0.56, '#2f4f57', 0, 0.17, -0.01);
    box(g, 0.21, 0.03, 0.62, '#f6f1e7', 0, 0.26, 0); box(g, 0.19, 0.08, 0.01, '#cfe9f2', 0, 0.15, 0.311);
    wheels(g, [-0.105, 0.105], [0.2, -0.2]);
  } else if (kind === 'car') {
    box(g, 0.19, 0.08, 0.34, '#f28c8c', 0, 0.04, 0); box(g, 0.16, 0.07, 0.16, '#eef6f8', 0, 0.12, -0.02);
    wheels(g, [-0.095, 0.095], [0.1, -0.1], 0.035);
  } else if (kind === 'train') {
    box(g, 0.26, 0.05, 0.62, '#3e3a3a', 0, 0.05, 0);
    cyl(g, 0.1, 0.1, 0.36, 10, '#3f6e8c', 0, 0.2, 0.1, Math.PI / 2);
    box(g, 0.26, 0.24, 0.2, '#3f6e8c', 0, 0.1, -0.2); box(g, 0.28, 0.03, 0.24, '#f1e3c6', 0, 0.34, -0.2);
    cyl(g, 0.04, 0.05, 0.12, 8, '#2d2b2b', 0, 0.36, 0.22); box(g, 0.27, 0.03, 0.04, '#e9573f', 0, 0.06, 0.31);
    wheels(g, [-0.13, 0.13], [0.2, 0, -0.2], 0.06);
  } else if (kind === 'ship') { // a small coaster: a blue hull low in the water, a bridge aft, a red funnel
    box(g, 0.34, 0.14, 0.74, '#3f6e8c', 0, -0.13, -0.04); box(g, 0.22, 0.14, 0.14, '#3f6e8c', 0, -0.13, 0.39); box(g, 0.1, 0.14, 0.08, '#3f6e8c', 0, -0.13, 0.49);
    box(g, 0.345, 0.025, 0.74, '#f6efe3', 0, -0.03, -0.04);
    box(g, 0.3, 0.02, 0.7, '#8d6e5a', 0, 0.0, -0.04);
    box(g, 0.24, 0.17, 0.18, '#f6efe3', 0, 0.02, -0.28); box(g, 0.26, 0.03, 0.2, co, 0, 0.19, -0.28); box(g, 0.22, 0.05, 0.01, '#cfe9f2', 0, 0.12, -0.185);
    cyl(g, 0.04, 0.05, 0.14, 8, '#e9573f', 0, 0.29, -0.33); box(g, 0.02, 0.22, 0.02, '#6f6a63', 0, 0.0, 0.3);
    slot = { y: 0.02, z: 0.1, L: 0.36, W: 0.26 };
  } else if (kind === 'wagon') {
    box(g, 0.25, 0.04, 0.56, '#4a4545', 0, 0.06, 0); box(g, 0.25, 0.06, 0.54, '#8d6e5a', 0, 0.1, 0);
    wheels(g, [-0.125, 0.125], [0.18, -0.18], 0.055);
    slot = { y: 0.16, z: 0, L: 0.5, W: 0.22 };
  }
  return { group: g, slot };
}

// ---- Buildings ----------------------------------------------------------------------------------------
/**
 * Builds an industry model centred on its 2x2 footprint. Returns {group, smoke: [Vector3], spin}.
 * Each kind has its own silhouette; its roof colour comes from INDUSTRY[type].roof.
 */
function makeIndustry(type, upgraded, size, opt) {
  const g = new THREE.Group(), roof = INDUSTRY[type].roof, smoke = [], out = { group: g, smoke, spin: null };
  const pad = (c = '#ebe4d6') => box(g, 1.9, 0.04, 1.9, c, 0, 0, 0);
  const wall = '#f6efe3';
  switch (type) {
    case 'rynek': {
      pad('#efe6d6');
      box(g, 1.1, 0.55, 0.8, wall, 0.1, 0.04, -0.25); gable(g, 1.18, 0.3, 0.88, roof, 0.1, 0.59, -0.25);
      box(g, 0.3, 1.1, 0.3, '#f3e7d1', -0.55, 0.04, -0.25); cone(g, 0.26, 0.4, 4, '#c96f63', -0.55, 1.14, -0.25).rotation.y = Math.PI / 4;
      box(g, 0.18, 0.18, 0.02, '#ffffff', -0.55, 0.82, -0.09); box(g, 0.02, 0.08, 0.025, '#3a3a3a', -0.55, 0.9, -0.08);
      for (let k = 0; k < 4; k++) box(g, 0.1, 0.25, 0.02, '#a7c7d9', -0.2 + k * 0.22, 0.2, 0.16);
      cyl(g, 0.16, 0.2, 0.08, 10, '#d8d2c4', 0.35, 0.08, 0.55); cyl(g, 0.04, 0.05, 0.2, 6, '#9fd3de', 0.35, 0.2, 0.55);
      break;
    }
    case 'las': { // 0: a log cabin; 1: a forester's two-storey lodge and a tractor; 2: a timber shed on posts and an office hut
      pad('#d8e3c0');
      const vr = opt && opt.var || 0, logs = (x, z, n = 3) => { for (let r = 0; r < 2; r++) for (let k = 0; k < n - r; k++) cyl(g, 0.07, 0.07, 0.7, 7, k % 2 ? '#a0703f' : '#8c5f33', x + k * 0.15 + r * 0.075, 0.11 + r * 0.13, z, Math.PI / 2); };
      if (vr === 1) {
        box(g, 0.55, 0.62, 0.5, '#e7d3b0', -0.45, 0.04, -0.42); gable(g, 0.62, 0.26, 0.58, roof, -0.45, 0.66, -0.42);
        for (const y of [0.12, 0.42]) for (const x of [-0.6, -0.3]) win(g, 0.12, 0.13, x, y, -0.165);
        box(g, 0.12, 0.2, 0.02, '#7a5230', -0.45, 0.04, -0.165);
        logs(0.2, 0.45, 4);
        box(g, 0.22, 0.14, 0.3, '#7fb069', 0.45, 0.08, -0.35); box(g, 0.16, 0.12, 0.12, '#cfe9f2', 0.45, 0.22, -0.4);
        for (const [x, z, r] of [[0.33, -0.46, 0.09], [0.57, -0.46, 0.09], [0.33, -0.24, 0.06], [0.57, -0.24, 0.06]]) cyl(g, r, r, 0.05, 10, '#3d3a3a', x, r, z, 0, Math.PI / 2);
      } else if (vr === 2) {
        for (const x of [-0.1, 0.75]) for (const z of [-0.65, -0.05]) box(g, 0.05, 0.45, 0.05, '#7a5230', x, 0.04, z);
        box(g, 1.0, 0.04, 0.75, roof, 0.33, 0.49, -0.35);
        for (let r = 0; r < 3; r++) for (let k = 0; k < 5 - r; k++) cyl(g, 0.065, 0.065, 0.7, 7, k % 2 ? '#a0703f' : '#8c5f33', 0.33, 0.1 + r * 0.12, -0.6 + k * 0.13 + r * 0.065, 0, Math.PI / 2);
        box(g, 0.45, 0.3, 0.35, '#f1e6d2', -0.55, 0.04, 0.45); box(g, 0.5, 0.04, 0.4, '#5c7a8c', -0.55, 0.34, 0.45);
        win(g, 0.14, 0.12, -0.62, 0.13, 0.63); win(g, 0.14, 0.12, -0.42, 0.13, 0.63);
      } else {
        box(g, 0.55, 0.3, 0.45, '#c79a6b', -0.45, 0.04, -0.4); gable(g, 0.62, 0.22, 0.52, roof, -0.45, 0.34, -0.4);
        win(g, 0.12, 0.11, -0.58, 0.12, -0.17); win(g, 0.12, 0.11, -0.32, 0.12, -0.17);
        logs(0.25, 0.35);
        for (let k = 0; k < 3; k++) cyl(g, 0.12, 0.14, 0.12, 7, '#b88a5a', 0.45 - k * 0.35, 0.1, -0.55 + k * 0.1);
      }
      box(g, 0.05, 0.25, 0.05, '#7a5230', -0.1, 0.04, 0.4); box(g, 0.3, 0.03, 0.02, '#c0c0c0', -0.1, 0.25, 0.42);
      break;
    }
    case 'tartak': { // 0: one long hall; 1: a hall with an office wing and a saw wheel; 2: a high hall and a sawdust silo
      pad();
      const vr = opt && opt.var || 0;
      if (vr === 1) {
        box(g, 1.0, 0.42, 0.7, '#f3e3c6', -0.2, 0.04, -0.35); gable(g, 1.08, 0.3, 0.8, roof, -0.2, 0.46, -0.35);
        box(g, 0.45, 0.55, 0.45, '#efe0c8', 0.6, 0.04, -0.45); gable(g, 0.52, 0.22, 0.52, roof, 0.6, 0.59, -0.45, Math.PI / 2);
        for (const y of [0.14, 0.36]) for (const x of [0.5, 0.7]) win(g, 0.1, 0.11, x, y, -0.215);
        for (const x of [-0.55, -0.3, -0.05, 0.2]) win(g, 0.14, 0.1, x, 0.24, 0.005);
        const wheel = new THREE.Group(); wheel.position.set(-0.75, 0.3, 0.05); g.add(wheel);
        add(wheel, new THREE.TorusGeometry(0.14, 0.03, 6, 14), '#7d7f8a', 0, 0, 0); for (let k = 0; k < 4; k++) box(wheel, 0.26, 0.02, 0.02, '#7d7f8a', 0, -0.01, 0, 0).rotation.z = k * Math.PI / 4;
        out.spin = wheel; out.spinAxis = 'z';
        cyl(g, 0.05, 0.06, 0.5, 8, '#8a817a', -0.55, 0.7, -0.55); smoke.push(new THREE.Vector3(-0.55, 1.0, -0.55));
      } else if (vr === 2) {
        box(g, 1.2, 0.6, 0.75, '#f0dcc0', -0.15, 0.04, -0.35); gable(g, 1.28, 0.34, 0.83, roof, -0.15, 0.64, -0.35);
        for (const y of [0.16, 0.4]) for (const x of [-0.6, -0.3, 0, 0.3]) win(g, 0.13, 0.12, x, y, 0.03);
        cyl(g, 0.17, 0.17, 0.75, 12, '#dfe5ea', 0.65, 0.42, -0.45); cone(g, 0.18, 0.14, 12, '#c9d2da', 0.65, 0.8, -0.45);
        box(g, 0.06, 0.06, 0.6, '#9aa3ab', 0.42, 0.7, -0.45).rotation.y = Math.PI / 2;
        smoke.push(new THREE.Vector3(0.65, 1.0, -0.45));
      } else {
        box(g, 1.4, 0.42, 0.7, '#f3e3c6', 0, 0.04, -0.35); gable(g, 1.5, 0.3, 0.8, roof, 0, 0.46, -0.35);
        for (const x of [-0.5, -0.2, 0.1, 0.4]) win(g, 0.14, 0.11, x, 0.22, 0.005);
        cyl(g, 0.06, 0.07, 0.6, 8, '#8a817a', 0.55, 0.6, -0.5); smoke.push(new THREE.Vector3(0.55, 0.95, -0.5));
      }
      for (let k = 0; k < 3; k++) cyl(g, 0.065, 0.065, 0.6, 7, '#9a6a3c', -0.55 + k * 0.14, 0.11, 0.45, Math.PI / 2);
      for (let k = 0; k < 4; k++) box(g, 0.5, 0.04, 0.3, k % 2 ? '#f0cf92' : '#e2b874', 0.4, 0.04 + k * 0.045, 0.45);
      break;
    }
    case 'meblarnia': {
      pad();
      box(g, 1.3, 0.45, 1.0, '#f6eadb', 0, 0.04, -0.2);
      for (let k = 0; k < 3; k++) add(g, wedgeGeo(1.3, 0.28, 0.333), roof, 0, 0.49, -0.533 + k * 0.333, 0, 0, 0, { side: THREE.DoubleSide });
      for (let k = 0; k < 3; k++) box(g, 1.25, 0.2, 0.01, '#bfe0ea', 0, 0.52, -0.7 + k * 0.333);
      box(g, 0.25, 0.14, 0.25, '#b9824f', 0.55, 0.04, 0.62); box(g, 0.2, 0.2, 0.2, '#d7a56f', 0.2, 0.04, 0.65);
      box(g, 0.04, 0.22, 0.04, '#8d5f3a', -0.45, 0.04, 0.55); box(g, 0.22, 0.04, 0.22, '#c5926a', -0.4, 0.16, 0.6); box(g, 0.04, 0.2, 0.22, '#8d5f3a', -0.5, 0.18, 0.6);
      break;
    }
    case 'kopalnia': case 'ruda': {
      const heap = type === 'kopalnia' ? '#3b3b44' : '#b5553c';
      pad(type === 'kopalnia' ? '#d9d4cb' : '#e6d4c4');
      for (const sx of [-0.18, 0.18]) box(g, 0.05, 1.0, 0.05, '#5a5d6a', -0.35 + sx, 0.04, -0.35);
      box(g, 0.45, 0.05, 0.1, '#5a5d6a', -0.35, 1.0, -0.35);
      const w = add(g, new THREE.TorusGeometry(0.16, 0.025, 5, 12), '#3d3a3a', -0.35, 1.02, -0.35); w.rotation.y = Math.PI / 2;
      box(g, 0.05, 0.95, 0.05, '#5a5d6a', -0.35, 0.04, -0.1).rotation.x = 0.35;
      box(g, 0.6, 0.35, 0.45, wall, 0.4, 0.04, -0.45); gable(g, 0.66, 0.2, 0.52, roof, 0.4, 0.39, -0.45);
      const h1 = add(g, new THREE.ConeGeometry(0.45, 0.42, 7), heap, 0.3, 0.25, 0.45); h1.rotation.y = 0.3;
      add(g, new THREE.ConeGeometry(0.28, 0.26, 6), heap, -0.45, 0.17, 0.5);
      box(g, 0.12, 0.04, 0.8, '#8a817a', 0.05, 0.45, 0.05, 0.7).rotation.x = -0.4;
      if (type === 'ruda' && upgraded) { // zsyp rudy: a hopper on legs
        for (const [lx, lz] of [[-0.15, -0.15], [0.15, -0.15], [-0.15, 0.15], [0.15, 0.15]]) box(g, 0.04, 0.4, 0.04, '#6b5146', 0.62 + lx, 0.04, 0.2 + lz);
        const hp = add(g, new THREE.ConeGeometry(0.28, 0.35, 4), '#a04a33', 0.62, 0.58, 0.2, Math.PI); hp.rotation.y = Math.PI / 4;
      }
      break;
    }
    case 'elektrownia': {
      pad('#e3e0da');
      box(g, 0.9, 0.55, 0.7, '#e9e6e0', -0.4, 0.04, 0.35); box(g, 0.92, 0.06, 0.72, roof, -0.4, 0.59, 0.35);
      const pts = []; for (let k = 0; k <= 8; k++) { const t = k / 8; pts.push(new THREE.Vector2(0.42 - 0.18 * Math.sin(t * Math.PI * 0.85), t * 1.05)); }
      add(g, new THREE.LatheGeometry(pts, 14), '#e4e1db', 0.45, 0.04, -0.35, 0, 0, 0, { side: THREE.DoubleSide });
      smoke.push(new THREE.Vector3(0.45, 1.15, -0.35));
      cyl(g, 0.07, 0.1, 1.4, 10, '#f2f0ec', -0.7, 0.74, -0.45);
      for (let k = 0; k < 2; k++) cyl(g, 0.072 + k * 0.01, 0.075 + k * 0.01, 0.1, 10, '#e9573f', -0.7, 1.32 - k * 0.3, -0.45);
      smoke.push(new THREE.Vector3(-0.7, 1.5, -0.45));
      break;
    }
    case 'huta': {
      pad('#e2d8cf');
      cyl(g, 0.28, 0.34, 1.1, 10, '#c65f4a', 0.4, 0.59, -0.3); cone(g, 0.28, 0.25, 10, '#7a3c31', 0.4, 1.14, -0.3);
      cyl(g, 0.06, 0.06, 0.5, 8, '#8a817a', 0.4, 1.5, -0.3); smoke.push(new THREE.Vector3(0.4, 1.78, -0.3));
      box(g, 0.9, 0.45, 0.6, '#efe2d6', -0.35, 0.04, 0.3); gable(g, 0.96, 0.25, 0.66, roof, -0.35, 0.49, 0.3);
      box(g, 0.08, 0.08, 0.95, '#8a817a', 0.05, 0.7, -0.1, 0).rotation.x = 0.6;
      add(g, new THREE.ConeGeometry(0.2, 0.16, 6), '#b5553c', 0.55, 0.12, 0.55); add(g, new THREE.ConeGeometry(0.18, 0.15, 6), '#3b3b44', 0.15, 0.12, 0.65);
      break;
    }
    case 'stalownia': {
      pad('#dfe2e4');
      box(g, 1.6, 0.55, 0.9, '#e9ecee', 0, 0.04, -0.2); gable(g, 1.68, 0.28, 0.98, roof, 0, 0.59, -0.2);
      for (let k = 0; k < 3; k++) { cyl(g, 0.06, 0.08, 0.8, 8, '#7d7f8a', -0.5 + k * 0.5, 0.95, -0.5); smoke.push(new THREE.Vector3(-0.5 + k * 0.5, 1.4, -0.5)); }
      for (let k = 0; k < 3; k++) { box(g, 0.6, 0.03, 0.08, '#9fb2c4', 0.2, 0.04 + k * 0.035, 0.55); box(g, 0.6, 0.03, 0.08, '#9fb2c4', 0.2, 0.04 + k * 0.035, 0.7); }
      box(g, 0.3, 0.2, 0.3, '#c65f4a', -0.55, 0.04, 0.6);
      break;
    }
    case 'narzedziownia': {
      pad();
      box(g, 1.2, 0.5, 0.8, '#f4ece2', 0, 0.04, -0.3); gable(g, 1.28, 0.3, 0.88, roof, 0, 0.54, -0.3);
      const gear = new THREE.Group(); gear.position.set(0, 0.32, 0.12); g.add(gear);
      add(gear, new THREE.TorusGeometry(0.15, 0.045, 6, 14), '#7d7f8a', 0, 0, 0);
      for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; box(gear, 0.06, 0.07, 0.04, '#7d7f8a', Math.cos(a) * 0.2, Math.sin(a) * 0.2 - 0.035, 0, 0).rotation.z = a; }
      out.spin = gear; out.spinAxis = 'z';
      for (let k = 0; k < 2; k++) { box(g, 0.3, 0.16, 0.25, '#d9534f', -0.45 + k * 0.35, 0.04, 0.6); box(g, 0.31, 0.02, 0.05, '#f6d7a6', -0.45 + k * 0.35, 0.14, 0.6); }
      break;
    }
    case 'sklep': {
      pad('#eae6dc');
      box(g, 1.4, 0.5, 0.9, '#f8f3ea', 0, 0.04, -0.3); box(g, 1.44, 0.06, 0.94, roof, 0, 0.54, -0.3);
      for (let k = 0; k < 7; k++) box(g, 0.2, 0.03, 0.3, k % 2 ? '#ffffff' : '#6aa6c9', -0.6 + k * 0.2, 0.36, 0.25).rotation.x = 0.35;
      box(g, 0.9, 0.18, 0.03, '#2f6f95', 0, 0.62, 0.16); box(g, 0.8, 0.05, 0.035, '#f8f3ea', 0, 0.69, 0.16);
      box(g, 0.25, 0.12, 0.25, '#cfcac0', 0.5, 0.04, 0.7); for (let k = 0; k < 3; k++) box(g, 0.35, 0.03, 0.12, '#e2b874', -0.4, 0.04 + k * 0.035, 0.7);
      break;
    }
    case 'farma': case 'plantacja': { // 2x2: the farmstead on one tile, the field on the other three
      const cot = type === 'plantacja';
      pad(cot ? '#c9b48e' : '#d9c38a');
      const rows = (x0, z0) => { // one field tile with crop rows
        box(g, 0.92, 0.03, 0.92, cot ? '#b59a74' : '#d9c38a', x0, 0.04, z0);
        for (let k = 0; k < 5; k++) {
          const z = z0 - 0.36 + k * 0.18;
          if (cot) { box(g, 0.86, 0.06, 0.07, '#6f8f4f', x0, 0.06, z); for (let j = 0; j < 5; j++) add(g, new THREE.SphereGeometry(0.03, 6, 4), '#f7f5ef', x0 - 0.34 + j * 0.17, 0.14, z); }
          else box(g, 0.86, 0.06, 0.08, k % 2 ? '#c9a94f' : '#e9cf62', x0, 0.06, z);
        }
      };
      rows(0.5, -0.5); rows(-0.5, -0.5); rows(0.5, 0.5);
      // the farmstead tile
      box(g, 0.92, 0.02, 0.92, '#e8deb5', -0.5, 0.04, 0.5);
      box(g, 0.48, 0.34, 0.4, cot ? '#e6dccd' : '#d98868', -0.58, 0.04, 0.45); gable(g, 0.54, 0.26, 0.46, cot ? '#9a7b5a' : '#8a4f42', -0.58, 0.38, 0.45, Math.PI / 2);
      box(g, 0.16, 0.2, 0.02, '#f6f1e7', -0.58, 0.04, 0.66);
      if (cot) { for (let k = 0; k < 2; k++) { box(g, 0.2, 0.16, 0.2, '#f7f5ef', -0.22, 0.04 + k * 0.16, 0.25 + k * 0.02); } }
      else { cyl(g, 0.12, 0.12, 0.6, 10, '#dfe3e6', -0.22, 0.34, 0.3); add(g, new THREE.SphereGeometry(0.12, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2), '#9fb2c4', -0.22, 0.64, 0.3); }
      break;
    }
    case 'przedzalnia': { // a spinning mill: a long brick hall with a saw-tooth roof and bales of cotton
      pad();
      box(g, 1.4, 0.48, 0.8, '#e9d3c4', 0, 0.04, -0.3);
      for (let k = 0; k < 4; k++) add(g, wedgeGeo(0.35, 0.22, 0.8), roof, -0.525 + k * 0.35, 0.52, -0.3);
      for (let k = 0; k < 5; k++) box(g, 0.14, 0.18, 0.02, '#a7c7d9', -0.56 + k * 0.28, 0.18, 0.11);
      cyl(g, 0.06, 0.08, 0.8, 8, '#9a6a5a', 0.6, 0.7, -0.6); smoke.push(new THREE.Vector3(0.6, 1.15, -0.6));
      for (let k = 0; k < 3; k++) box(g, 0.22, 0.16, 0.18, '#f7f5ef', -0.5 + k * 0.26, 0.04, 0.55);
      for (let k = 0; k < 3; k++) { cyl(g, 0.07, 0.07, 0.24, 10, '#6f9fd8', 0.45, 0.11 + k * 0.0, 0.42 + k * 0.17, 0, Math.PI / 2); }
      break;
    }
    case 'szwalnia': { // a sewing works: a two-storey house of work, a sign and clothes on a rail
      pad();
      box(g, 1.1, 0.62, 0.7, '#f6eef0', -0.1, 0.04, -0.35); box(g, 1.14, 0.06, 0.74, roof, -0.1, 0.66, -0.35);
      for (const y of [0.18, 0.44]) for (let k = 0; k < 4; k++) box(g, 0.13, 0.13, 0.02, '#a7c7d9', -0.5 + k * 0.27, y, 0.01);
      box(g, 0.6, 0.14, 0.03, '#d96f8e', -0.1, 0.74, 0.0);
      for (const x of [0.05, 0.75]) box(g, 0.03, 0.42, 0.03, '#7d7f8a', x, 0.04, 0.55);
      box(g, 0.74, 0.03, 0.03, '#7d7f8a', 0.4, 0.45, 0.55);
      const cl = ['#d96f8e', '#6f9fd8', '#f2c14e', '#7fb069'];
      for (let k = 0; k < 4; k++) { box(g, 0.12, 0.2, 0.03, cl[k], 0.16 + k * 0.16, 0.22, 0.55); box(g, 0.18, 0.05, 0.03, cl[k], 0.16 + k * 0.16, 0.37, 0.55); }
      for (let k = 0; k < 2; k++) box(g, 0.26, 0.16, 0.2, '#e0c9a6', -0.55 + k * 0.3, 0.04, 0.6);
      break;
    }
    case 'mlyn': {
      pad('#efe7cf');
      cyl(g, 0.22, 0.34, 0.95, 8, '#f6efdc', 0, 0.52, 0); cone(g, 0.27, 0.32, 8, '#a5735a', 0, 0.99, 0);
      const hub = new THREE.Group(); hub.position.set(0, 0.95, 0.3); g.add(hub);
      for (let k = 0; k < 4; k++) { const b = box(hub, 0.12, 0.6, 0.02, '#b98e66', 0, 0, 0); b.geometry.translate(0, 0.02, 0); b.position.set(0, 0, 0); b.rotation.z = k * Math.PI / 2 + 0.4; const sl = box(hub, 0.08, 0.44, 0.025, '#f7efdc', 0, 0, 0); sl.geometry.translate(0.06, 0.1, 0); sl.position.set(0, 0, 0); sl.rotation.z = k * Math.PI / 2 + 0.4; }
      cyl(hub, 0.05, 0.05, 0.06, 8, '#7a5230', 0, 0, 0, Math.PI / 2);
      out.spin = hub; out.spinAxis = 'z';
      for (let k = 0; k < 3; k++) box(g, 0.16, 0.12, 0.12, '#f7f2e6', 0.5, 0.04 + (k === 2 ? 0.12 : 0), 0.55 - (k % 2) * 0.15);
      break;
    }
    case 'piekarnia': {
      pad('#efe5d5');
      box(g, 0.9, 0.42, 0.7, '#fbf3e6', 0, 0.04, -0.15); gable(g, 0.98, 0.32, 0.78, roof, 0, 0.46, -0.15);
      box(g, 0.14, 0.4, 0.14, '#b77a5a', 0.3, 0.55, -0.35); smoke.push(new THREE.Vector3(0.3, 1.0, -0.35));
      const loaf = add(g, new THREE.CapsuleGeometry(0.08, 0.16, 3, 8), '#c98b47', 0, 0.62, 0.25, 0, 0, Math.PI / 2); loaf.scale.set(1, 1, 0.6);
      box(g, 0.02, 0.15, 0.02, '#6b4a33', 0, 0.46, 0.25);
      for (let k = 0; k < 3; k++) cyl(g, 0.06, 0.06, 0.25, 6, '#9a6a3c', -0.5, 0.08, 0.5 + k * 0.0, Math.PI / 2, 0).position.y = 0.08 + k * 0.1;
      break;
    }
    case 'kamieniolom': {
      pad('#d6d3cb');
      box(g, 1.2, 0.35, 0.5, '#b9b7ae', 0.1, 0.04, -0.6); box(g, 0.9, 0.22, 0.4, '#a7a69e', 0.25, 0.04, -0.15); box(g, 0.5, 0.1, 0.3, '#9c9a92', 0.45, 0.04, 0.2);
      for (let k = 0; k < 4; k++) box(g, 0.14, 0.12, 0.14, k % 2 ? '#c9c7bf' : '#8f8e87', -0.55 + (k % 2) * 0.18, 0.04 + Math.floor(k / 2) * 0.12, 0.45);
      box(g, 0.4, 0.3, 0.35, wall, -0.6, 0.04, -0.05); gable(g, 0.45, 0.18, 0.4, roof, -0.6, 0.34, -0.05);
      break;
    }
    case 'cementownia': {
      pad('#e5e1d8');
      for (let k = 0; k < 3; k++) { cyl(g, 0.16, 0.16, 1.0, 10, '#e6e1d6', -0.55 + k * 0.36, 0.54, -0.5); cone(g, 0.16, 0.1, 10, '#cfcac0', -0.55 + k * 0.36, 1.04, -0.5); }
      cyl(g, 0.1, 0.1, 1.1, 10, '#c9b9a3', 0.2, 0.35, 0.35, 0, Math.PI / 2 - 0.15);
      box(g, 0.45, 0.4, 0.4, wall, 0.55, 0.04, -0.3); box(g, 0.47, 0.05, 0.42, roof, 0.55, 0.44, -0.3);
      cyl(g, 0.05, 0.06, 0.5, 8, '#8a817a', 0.7, 0.7, -0.4); smoke.push(new THREE.Vector3(0.7, 0.98, -0.4));
      break;
    }
    case 'piaskownia': {
      pad('#efe3c3');
      add(g, new THREE.ConeGeometry(0.42, 0.4, 7), '#e8d39a', -0.35, 0.24, -0.35); add(g, new THREE.ConeGeometry(0.3, 0.3, 7), '#ddc583', 0.45, 0.19, -0.5);
      add(g, new THREE.ConeGeometry(0.25, 0.24, 6), '#f0dfae', -0.5, 0.16, 0.45);
      box(g, 0.3, 0.15, 0.4, '#f2b84b', 0.35, 0.08, 0.35); box(g, 0.2, 0.16, 0.18, '#f2b84b', 0.35, 0.23, 0.4); box(g, 0.16, 0.1, 0.02, '#cfe9f2', 0.35, 0.3, 0.495);
      const arm = box(g, 0.05, 0.05, 0.45, '#d99a2b', 0.35, 0.3, 0.05); arm.rotation.x = 0.5;
      box(g, 0.14, 0.08, 0.1, '#d99a2b', 0.35, 0.08, -0.15);
      wheels(g, [0.2, 0.5], [0.25, 0.45], 0.06);
      break;
    }
    case 'hutaszkla': {
      pad('#e3ecee');
      box(g, 1.2, 0.45, 0.75, '#f3f6f6', -0.1, 0.04, 0.3); gable(g, 1.28, 0.28, 0.83, roof, -0.1, 0.49, 0.3);
      add(g, new THREE.ConeGeometry(0.34, 0.85, 9), '#c9b9a3', 0.45, 0.47, -0.45);
      add(g, new THREE.SphereGeometry(0.09, 8, 6), '#ffb46b', 0.45, 0.2, -0.16, 0, 0, 0, { emissive: '#ff8a3d', emissiveIntensity: 0.8 });
      cyl(g, 0.05, 0.05, 0.3, 8, '#8a817a', 0.45, 1.0, -0.45); smoke.push(new THREE.Vector3(0.45, 1.18, -0.45));
      for (let k = 0; k < 3; k++) box(g, 0.02, 0.22, 0.25, '#bfe8f2', -0.5 + k * 0.08, 0.04, -0.45);
      break;
    }
    case 'okna': {
      pad();
      box(g, 1.3, 0.5, 0.85, '#fbf8f2', 0, 0.04, -0.2); gable(g, 1.38, 0.3, 0.93, roof, 0, 0.54, -0.2);
      for (let k = 0; k < 4; k++) { box(g, 0.24, 0.26, 0.02, '#f5f0e6', -0.45 + k * 0.3, 0.14, 0.23); box(g, 0.18, 0.2, 0.025, '#7cc3dd', -0.45 + k * 0.3, 0.17, 0.235); box(g, 0.02, 0.2, 0.03, '#f5f0e6', -0.45 + k * 0.3, 0.17, 0.24); }
      for (let k = 0; k < 3; k++) box(g, 0.3, 0.3, 0.03, '#7cc3dd', 0.45, 0.04, 0.5 + k * 0.1);
      break;
    }
    case 'garaz': { // a long depot with a bay for every tile, the yard with parked trucks in front; turned when it stands 2×3
      const W = size ? size.w : 2, H = size ? size.h : 2, L = Math.max(W, H), D = Math.min(W, H);
      const s0 = new THREE.Group(); g.add(s0); if (H > W) s0.rotation.y = Math.PI / 2;
      add(s0, new THREE.BoxGeometry(L - 0.1, 0.04, D - 0.1), '#e2ddd3', 0, 0.02, 0);
      const hl = L * 0.82, hd = D * 0.42, hz = -D / 2 + hd / 2 + 0.12, bays = Math.max(3, Math.round(L * 1.4));
      box(s0, hl, 0.5, hd, '#eef0f2', 0, 0.04, hz); box(s0, hl + 0.06, 0.06, hd + 0.06, roof, 0, 0.54, hz);
      for (let k = 0; k < bays; k++) { const x = -hl / 2 + (k + 0.5) * hl / bays;
        box(s0, hl / bays * 0.78, 0.34, 0.02, '#8fa3b5', x, 0.04, hz + hd / 2 + 0.01);
        for (let q = 1; q < 5; q++) box(s0, hl / bays * 0.78, 0.012, 0.025, '#6f8297', x, 0.04 + q * 0.066, hz + hd / 2 + 0.015); }
      box(s0, 0.6, 0.12, 0.03, '#f2c14e', 0, 0.6, hz + hd / 2 + 0.01); box(s0, 0.05, 0.05, 0.035, '#3d3a3a', -0.12, 0.63, hz + hd / 2 + 0.02); box(s0, 0.24, 0.03, 0.035, '#3d3a3a', 0.08, 0.64, hz + hd / 2 + 0.02);
      const yz = hz + hd / 2 + (D / 2 - hd / 2 - hz) / 2 + 0.05, slots = Math.max(2, Math.round(L * 1.2));
      for (let k = 0; k <= slots; k++) box(s0, 0.02, 0.005, 0.5, '#ffffff', -hl / 2 + k * hl / slots, 0.045, yz);
      for (let k = 0; k < slots; k += 2) { const x = -hl / 2 + (k + 0.5) * hl / slots; box(s0, 0.2, 0.06, 0.32, COMPANY, x, 0.06, yz - 0.05); box(s0, 0.2, 0.1, 0.12, COMPANY, x, 0.06, yz + 0.12); }
      break;
    }
    case 'papiernia': { // a long mill hall, a chimney, paper rolls
      pad();
      box(g, 1.3, 0.5, 0.75, '#f2f0ea', -0.1, 0.04, -0.35); gable(g, 1.38, 0.26, 0.83, roof, -0.1, 0.54, -0.35);
      cyl(g, 0.07, 0.09, 1.1, 8, '#b9b3a6', 0.65, 0.59, -0.55); smoke.push(new THREE.Vector3(0.65, 1.2, -0.55));
      for (let k = 0; k < 3; k++) cyl(g, 0.12, 0.12, 0.22, 12, '#f8f6f0', -0.5 + k * 0.3, 0.16, 0.45, 0, Math.PI / 2);
      for (let k = 0; k < 2; k++) cyl(g, 0.12, 0.12, 0.22, 12, '#f8f6f0', -0.35 + k * 0.3, 0.38, 0.45, 0, Math.PI / 2);
      box(g, 0.3, 0.2, 0.25, '#a0703f', 0.5, 0.04, 0.45);
      break;
    }
    case 'ksiazkarnia': { // a printing house with a saw-tooth roof and stacked books
      pad();
      box(g, 1.3, 0.48, 0.8, '#f4eee8', 0, 0.04, -0.3);
      for (let k = 0; k < 3; k++) { const w = add(g, wedgeGeo(0.43, 0.22, 0.8), roof, -0.43 + k * 0.43, 0.52, -0.3); w.rotation.y = 0; }
      for (let k = 0; k < 4; k++) box(g, 0.14, 0.2, 0.02, '#a7c7d9', -0.45 + k * 0.3, 0.18, 0.11);
      for (let k = 0; k < 4; k++) box(g, 0.24, 0.05, 0.16, ['#8e6fb0', '#c96f63', '#5f9ea0', '#e5a76a'][k], -0.35, 0.04 + k * 0.05, 0.55);
      for (let k = 0; k < 3; k++) box(g, 0.24, 0.05, 0.16, ['#5f9ea0', '#8e6fb0', '#c96f63'][k], 0.0, 0.04 + k * 0.05, 0.6);
      break;
    }
    case 'biblioteka': { // columns, a pediment and steps
      pad('#ece6da');
      box(g, 1.3, 0.08, 0.95, '#ddd6c8', 0, 0.04, -0.15); box(g, 1.2, 0.08, 0.85, '#e6e0d3', 0, 0.12, -0.15);
      box(g, 1.1, 0.5, 0.6, '#f6f1e6', 0, 0.2, -0.3);
      for (let k = 0; k < 5; k++) cyl(g, 0.045, 0.05, 0.5, 8, '#ffffff', -0.44 + k * 0.22, 0.45, 0.12);
      box(g, 1.18, 0.06, 0.24, '#f0eadf', 0, 0.7, 0.05);
      gable(g, 1.2, 0.26, 0.86, roof, 0, 0.76, -0.15, Math.PI / 2);
      box(g, 0.2, 0.28, 0.02, '#8c6a52', 0, 0.2, 0.0);
      break;
    }
    case 'magazyn': { // level 1: one long shed; 2: a second hall and a forklift; 3: a dispatch mast
      const lv = +upgraded || 0;
      pad('#e4dccd');
      box(g, 1.5, 0.5, 0.85, '#efe3cf', 0, 0.04, -0.4); gable(g, 1.58, 0.32, 0.93, roof, 0, 0.54, -0.4);
      for (const x of [-0.42, 0.0, 0.42]) { box(g, 0.3, 0.32, 0.02, '#9a8f80', x, 0.04, 0.035); for (let k = 1; k < 4; k++) box(g, 0.3, 0.012, 0.025, '#7d7366', x, 0.04 + k * 0.08, 0.04); }
      const crate = (x, z, c = '#c79a6b') => { box(g, 0.2, 0.04, 0.2, '#a5835f', x, 0.04, z); box(g, 0.17, 0.15, 0.17, c, x, 0.08, z); };
      crate(-0.6, 0.35); crate(-0.38, 0.35, '#b88a5a'); crate(-0.6, 0.6, '#d6b07c');
      if (lv >= 1) {
        box(g, 0.55, 0.42, 0.6, '#e9ddc8', 0.55, 0.04, 0.48); gable(g, 0.6, 0.24, 0.66, roof, 0.55, 0.46, 0.48, Math.PI / 2);
        crate(-0.15, 0.6, '#9cbfd1'); crate(0.1, 0.62, '#c9a0a0');
        box(g, 0.14, 0.1, 0.22, '#f2c14e', -0.12, 0.06, 0.3); box(g, 0.02, 0.28, 0.02, '#3d3a3a', -0.12, 0.06, 0.42); box(g, 0.12, 0.02, 0.1, '#3d3a3a', -0.12, 0.06, 0.48);
      }
      if (lv >= 2) {
        box(g, 0.05, 1.3, 0.05, '#7d8794', -0.75, 0.04, -0.75);
        for (let k = 1; k < 4; k++) box(g, 0.2, 0.02, 0.02, '#7d8794', -0.75, 0.04 + k * 0.3, -0.75);
        cyl(g, 0.07, 0.07, 0.05, 10, '#e9573f', -0.75, 1.38, -0.75);
        cyl(g, 0.16, 0.16, 0.03, 14, '#ffffff', -0.62, 1.05, -0.75, 0, Math.PI / 2);
      }
      break;
    }
    case 'weglarnia': { // charcoal kilns: brick domes with smoke, sacks and a woodpile
      pad('#e2d9c8');
      for (const [x, z] of [[-0.45, -0.35], [0.1, -0.4]]) { const d = add(g, new THREE.SphereGeometry(0.32, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), '#a5583f', x, 0.04, z); d.scale.set(1, 0.85, 1); cyl(g, 0.05, 0.05, 0.12, 6, '#5b4a40', x, 0.33, z); smoke.push(new THREE.Vector3(x, 0.42, z)); }
      box(g, 0.5, 0.32, 0.35, '#efe3cf', 0.55, 0.04, -0.4); gable(g, 0.56, 0.2, 0.42, roof, 0.55, 0.36, -0.4);
      for (let k = 0; k < 4; k++) { const m = add(g, new THREE.CapsuleGeometry(0.07, 0.08, 2, 6), '#4a3b33', 0.2 + (k % 2) * 0.17, 0.12, 0.35 + Math.floor(k / 2) * 0.2, Math.PI / 2); m.scale.set(1, 1, 0.8); }
      for (let r = 0; r < 2; r++) for (let k = 0; k < 3 - r; k++) cyl(g, 0.06, 0.06, 0.5, 7, '#94643a', -0.65 + k * 0.13 + r * 0.065, 0.1 + r * 0.11, 0.45, Math.PI / 2);
      break;
    }
    case 'glinianka': { // a clay pit: an orange hollow, a digger and clay heaps
      pad('#d9c3a6');
      cyl(g, 0.6, 0.48, 0.03, 12, '#b9693f', -0.2, 0.045, -0.15); cyl(g, 0.4, 0.3, 0.03, 10, '#a85a33', -0.2, 0.06, -0.15);
      for (const [x, z, sc] of [[0.55, 0.45, 1], [0.25, 0.6, 0.8]]) { const m = add(g, new THREE.DodecahedronGeometry(0.2, 0), '#c4774f', x, 0.1, z); m.scale.set(sc, 0.6 * sc, sc); }
      box(g, 0.3, 0.16, 0.22, '#f2c14e', 0.45, 0.06, -0.45); box(g, 0.14, 0.14, 0.14, '#f2c14e', 0.38, 0.22, -0.45); box(g, 0.32, 0.05, 0.24, '#3d3a3a', 0.45, 0.04, -0.45);
      add(g, new THREE.BoxGeometry(0.42, 0.04, 0.04), '#e0a83a', 0.2, 0.35, -0.45, 0, 0, 0.5); box(g, 0.1, 0.08, 0.12, '#8a817a', 0.0, 0.2, -0.45);
      break;
    }
    case 'ceglarnia': { // a brick works: a long kiln hall, a tall square stack, pallets of bricks
      pad();
      box(g, 1.3, 0.4, 0.6, '#c4654b', -0.1, 0.04, -0.4); gable(g, 1.38, 0.24, 0.68, '#8c4a3a', -0.1, 0.44, -0.4);
      for (let k = 0; k < 5; k++) box(g, 0.12, 0.14, 0.02, '#3d3a3a', -0.6 + k * 0.25, 0.08, -0.09);
      box(g, 0.18, 1.0, 0.18, '#b5523b', 0.7, 0.04, -0.55); box(g, 0.22, 0.05, 0.22, '#8c4a3a', 0.7, 1.04, -0.55); smoke.push(new THREE.Vector3(0.7, 1.15, -0.55));
      for (const [x, z] of [[-0.5, 0.4], [-0.15, 0.4], [0.2, 0.45]]) { box(g, 0.28, 0.04, 0.28, '#a5835f', x, 0.04, z); box(g, 0.24, 0.16, 0.24, '#b5523b', x, 0.08, z); box(g, 0.24, 0.012, 0.24, '#d98a6c', x, 0.17, z); }
      break;
    }
    case 'prefabrykaty': { // a concrete panel works: a big hall, a gantry crane, panels stood on racks
      pad('#e4e1da');
      box(g, 1.2, 0.55, 0.75, '#e9e6df', -0.25, 0.04, -0.35); box(g, 1.24, 0.06, 0.79, roof, -0.25, 0.59, -0.35);
      for (let k = 0; k < 3; k++) box(g, 0.25, 0.3, 0.02, '#9fb2c4', -0.6 + k * 0.35, 0.12, 0.035);
      for (const x of [0.45, 0.85]) for (const z of [-0.6, 0.6]) box(g, 0.04, 0.75, 0.04, '#e0a83a', x, 0.04, z);
      box(g, 0.48, 0.05, 0.05, '#e0a83a', 0.65, 0.79, -0.6); box(g, 0.48, 0.05, 0.05, '#e0a83a', 0.65, 0.79, 0.6); box(g, 0.06, 0.06, 1.26, '#e0a83a', 0.65, 0.82, 0);
      for (let k = 0; k < 3; k++) { box(g, 0.03, 0.34, 0.42, '#d9d4c9', 0.5 + k * 0.12, 0.04, 0.3); box(g, 0.035, 0.1, 0.12, '#7cc3dd', 0.5 + k * 0.12, 0.2, 0.3); }
      box(g, 0.32, 0.05, 0.32, '#b5523b', -0.6, 0.04, 0.45); box(g, 0.28, 0.14, 0.28, '#c4654b', -0.6, 0.09, 0.45);
      break;
    }
    case 'silos': { // grain silos: 1 bin, then 2, then a leg and a spout that fill trucks on their own
      const lv = +upgraded || 0;
      pad('#e8e0cc');
      const bin = (x, z, h = 1.0) => { cyl(g, 0.3, 0.3, h, 14, '#e6e2d8', x, 0.04 + h / 2, z); cone(g, 0.32, 0.26, 14, roof, x, 0.04 + h, z); for (let k = 1; k < 4; k++) cyl(g, 0.305, 0.305, 0.02, 14, '#c9c3b5', x, 0.04 + k * h / 4, z); };
      bin(-0.4, -0.35);
      if (lv >= 1) bin(0.25, -0.4, 1.15);
      box(g, 0.45, 0.28, 0.35, '#efe3cf', 0.45, 0.04, 0.4); gable(g, 0.5, 0.16, 0.4, roof, 0.45, 0.32, 0.4);
      if (lv >= 2) { box(g, 0.12, 1.5, 0.12, '#c98b4e', -0.05, 0.04, 0.05); add(g, new THREE.BoxGeometry(0.6, 0.04, 0.04), '#7d8794', -0.25, 1.35, -0.15, 0, 0.6, 0.4); cyl(g, 0.04, 0.02, 0.3, 6, '#7d8794', 0.15, 0.45, 0.25); }
      const m = add(g, new THREE.DodecahedronGeometry(0.14, 0), '#e9cf62', -0.55, 0.08, 0.45); m.scale.set(1.2, 0.6, 1);
      break;
    }
    case 'osiedle': {
      pad('#ece3d2');
      box(g, 1.3, 0.03, 0.5, '#9a958c', 0, 0.04, 0.55); // the bus bay
      for (const x of [-0.35, 0.35]) box(g, 0.04, 0.42, 0.04, '#6f7a84', x, 0.04, 0.2);
      box(g, 0.86, 0.04, 0.36, roof, 0, 0.46, 0.12); box(g, 0.8, 0.32, 0.02, '#cfe8f0', 0, 0.1, -0.03);
      box(g, 0.6, 0.06, 0.12, '#b88a5a', 0, 0.16, 0.12);
      box(g, 0.04, 0.6, 0.04, '#6f7a84', 0.6, 0.04, 0.3); cyl(g, 0.12, 0.12, 0.03, 12, '#f2c14e', 0.6, 0.62, 0.3, Math.PI / 2);
      cyl(g, 0.3, 0.34, 0.1, 12, '#d8d2c4', -0.35, 0.09, -0.5); cyl(g, 0.24, 0.24, 0.02, 12, '#9fd3de', -0.35, 0.15, -0.5);
      cone(g, 0.22, 0.5, 6, '#7fb069', 0.45, 0.04, -0.5); cyl(g, 0.04, 0.05, 0.12, 5, '#8a6447', 0.45, 0.06, -0.5);
      for (const [x, c] of [[-0.75, '#e07a5f'], [0.05, '#8fa9c1']]) { box(g, 0.12, 0.12, 0.12, c, x, 0.04, -0.15); }
      break;
    }
    case 'lowisko': { // a fish shed on the shore: blue roof, ice crates, nets drying; bigger: a smokehouse too
      const w = size ? size.w : 2, h = size ? size.h : 1, big = w === 2 && h === 2;
      const s0 = new THREE.Group(); g.add(s0); if (w === 1) s0.rotation.y = Math.PI / 2;
      const z0 = big ? -0.5 : 0;
      add(s0, new THREE.BoxGeometry(1.9, 0.04, 0.9), '#e6ddcb', 0, 0.02, z0);
      box(s0, 0.95, 0.38, 0.6, '#eef2f4', -0.4, 0.04, z0); gable(s0, 1.03, 0.22, 0.68, roof, -0.4, 0.42, z0);
      box(s0, 0.3, 0.24, 0.02, '#8a9bab', -0.4, 0.04, z0 + 0.31);
      for (let k = 0; k < 3; k++) { box(s0, 0.18, 0.12, 0.14, '#7fa7c4', 0.3 + (k % 2) * 0.2, 0.04 + Math.floor(k / 2) * 0.12, z0 + 0.15); box(s0, 0.16, 0.012, 0.12, '#e9f6fb', 0.3 + (k % 2) * 0.2, 0.165 + Math.floor(k / 2) * 0.12, z0 + 0.15); }
      for (const x of [0.45, 0.85]) box(s0, 0.03, 0.4, 0.03, '#8a6447', x, 0.04, z0 - 0.25);
      box(s0, 0.44, 0.22, 0.01, '#6f8a7a', 0.65, 0.2, z0 - 0.25); box(s0, 0.46, 0.02, 0.02, '#8a6447', 0.65, 0.43, z0 - 0.25);
      if (big) {
        add(s0, new THREE.BoxGeometry(1.9, 0.04, 0.9), '#e2d9c8', 0, 0.02, 0.5);
        box(s0, 0.6, 0.45, 0.5, '#c4a27e', -0.5, 0.04, 0.5); gable(s0, 0.66, 0.2, 0.56, '#7d5a43', -0.5, 0.49, 0.5);
        cyl(s0, 0.05, 0.05, 0.25, 6, '#6f6a66', -0.35, 0.75, 0.5); smoke.push(new THREE.Vector3(-0.35, 0.9, 0.5));
        for (let k = 0; k < 4; k++) box(s0, 0.04, 0.3, 0.4, '#8a6447', 0.25 + k * 0.18, 0.04, 0.5);
      }
      break;
    }
    case 'przetwornia': { // a food plant: a white hall, a steaming stack, pallets of cans
      pad();
      box(g, 1.3, 0.48, 0.85, '#f4f6f7', -0.15, 0.04, -0.3); box(g, 1.34, 0.06, 0.89, roof, -0.15, 0.52, -0.3);
      for (let k = 0; k < 4; k++) box(g, 0.2, 0.12, 0.02, '#9fc6d6', -0.65 + k * 0.33, 0.3, 0.13);
      cyl(g, 0.08, 0.1, 0.9, 10, '#dfe3e6', 0.7, 0.45, -0.6); smoke.push(new THREE.Vector3(0.7, 0.95, -0.6));
      for (const [x, z] of [[0.45, 0.45], [0.05, 0.5], [-0.35, 0.5]]) { box(g, 0.28, 0.04, 0.28, '#a5835f', x, 0.04, z); for (let k = 0; k < 4; k++) cyl(g, 0.055, 0.055, 0.12, 10, k % 2 ? '#e07a5f' : '#b8c2c9', x + (k % 2 - 0.5) * 0.12, 0.14, z + (Math.floor(k / 2) - 0.5) * 0.12); }
      break;
    }
    case 'spozywczy': { // a grocer: a shop with a striped awning and crates of fruit and bread out front
      pad('#efe6d6');
      box(g, 1.2, 0.5, 0.75, '#fbf6ec', 0, 0.04, -0.3); gable(g, 1.28, 0.26, 0.83, roof, 0, 0.54, -0.3);
      for (let k = 0; k < 6; k++) box(g, 0.2, 0.03, 0.3, k % 2 ? '#ffffff' : '#7fb069', -0.5 + k * 0.2, 0.36, 0.2).rotation.x = -0.35;
      box(g, 0.7, 0.25, 0.02, '#cfe8f0', -0.15, 0.06, 0.08); box(g, 0.2, 0.3, 0.02, '#8c6a52', 0.4, 0.04, 0.08);
      for (const [x, c] of [[-0.45, '#e07a5f'], [-0.15, '#f2c14e'], [0.15, '#c98b47']]) { box(g, 0.24, 0.1, 0.18, '#b88a5a', x, 0.04, 0.55); box(g, 0.2, 0.04, 0.14, c, x, 0.14, 0.55); }
      box(g, 0.5, 0.12, 0.02, '#ffffff', 0, 0.72, 0.05);
      break;
    }
    case 'ranczo': { // a red barn, a round silo, a fenced paddock with cattle
      pad('#d8e3c0');
      box(g, 0.75, 0.45, 0.6, '#b5523b', -0.5, 0.04, -0.5); gable(g, 0.82, 0.3, 0.67, '#7d3a2e', -0.5, 0.49, -0.5, Math.PI / 2);
      box(g, 0.3, 0.3, 0.02, '#f4efe6', -0.5, 0.04, -0.19); box(g, 0.02, 0.3, 0.03, '#f4efe6', -0.5, 0.04, -0.18);
      cyl(g, 0.16, 0.16, 0.8, 12, '#d9d4c9', 0.05, 0.44, -0.65); add(g, new THREE.SphereGeometry(0.16, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), '#9a9ca6', 0.05, 0.84, -0.65);
      for (const z of [-0.05, 0.85]) box(g, 1.5, 0.03, 0.03, '#f4efe6', 0.15, 0.16, z);
      for (const x of [-0.6, 0.9]) box(g, 0.03, 0.03, 0.9, '#f4efe6', x, 0.16, 0.4);
      for (let k = 0; k < 6; k++) box(g, 0.03, 0.2, 0.03, '#d9cbb5', -0.6 + k * 0.3, 0.04, k % 2 ? 0.85 : -0.05);
      for (const [x, z, r] of [[-0.2, 0.3, 0.3], [0.35, 0.55, -0.6], [0.55, 0.15, 1.2]]) {
        const cow = new THREE.Group(); box(cow, 0.24, 0.12, 0.11, '#f4efe6', 0, 0.08, 0); box(cow, 0.07, 0.07, 0.08, '#f4efe6', 0.15, 0.15, 0);
        box(cow, 0.08, 0.121, 0.112, '#3d3a3a', -0.03, 0.08, 0); for (const lx of [-0.08, 0.08]) for (const lz of [-0.035, 0.035]) box(cow, 0.025, 0.08, 0.025, '#3d3a3a', lx, 0.0, lz);
        cow.position.set(x, 0.04, z); cow.rotation.y = r; g.add(cow);
      }
      break;
    }
    case 'ubojnia': { // a cold store: a white hall, cooling units on the roof, a loading dock with a curtain
      pad('#e4e1da');
      box(g, 1.4, 0.5, 0.9, '#f4f2ee', 0, 0.04, -0.3); box(g, 1.44, 0.06, 0.94, roof, 0, 0.54, -0.3);
      for (const x of [-0.4, 0.1]) { box(g, 0.3, 0.14, 0.25, '#c9ced4', x, 0.6, -0.4); cyl(g, 0.08, 0.08, 0.02, 12, '#6f7a84', x, 0.75, -0.4); }
      box(g, 0.9, 0.12, 0.3, '#d6d2ca', 0.15, 0.04, 0.3); for (let k = 0; k < 2; k++) box(g, 0.3, 0.3, 0.02, '#8fb8de', -0.1 + k * 0.45, 0.04, 0.155);
      box(g, 0.36, 0.2, 0.2, '#c9a0a0', -0.55, 0.04, 0.5);
      break;
    }
    case 'mleczarnia': { // a dairy: a blue-roofed hall and shining steel milk tanks
      pad('#e9edf0');
      box(g, 1.0, 0.45, 0.75, '#f6f8fa', -0.4, 0.04, -0.35); gable(g, 1.08, 0.26, 0.83, roof, -0.4, 0.49, -0.35);
      for (const [x, z, hh] of [[0.45, -0.55, 0.8], [0.75, -0.55, 0.7], [0.45, -0.2, 0.75]]) { cyl(g, 0.14, 0.14, hh, 14, '#dfe5ea', x, 0.04 + hh / 2, z); cone(g, 0.15, 0.1, 14, '#c9d2da', x, 0.04 + hh, z); }
      cyl(g, 0.16, 0.16, 0.7, 14, '#e8edf1', 0.1, 0.3, 0.5, 0, Math.PI / 2); for (const x of [-0.15, 0.35]) box(g, 0.05, 0.14, 0.2, '#9aa3ab', x, 0.04, 0.5);
      for (let k = 0; k < 3; k++) box(g, 0.2, 0.12, 0.02, '#9fc6d6', -0.7 + k * 0.3, 0.25, 0.03);
      break;
    }
    case 'port': { // a harbour shed, stacked crates and a crane on the quay
      pad('#d9d4c8');
      box(g, 1.2, 0.46, 0.7, '#efe3cf', -0.3, 0.04, -0.45); gable(g, 1.28, 0.28, 0.78, roof, -0.3, 0.5, -0.45);
      for (const x of [-0.65, -0.3, 0.05]) box(g, 0.24, 0.3, 0.02, '#8a8f96', x, 0.04, -0.09);
      const crate = (x, z, c) => box(g, 0.26, 0.2, 0.16, c, x, 0.04, z);
      crate(-0.6, 0.25, '#e9573f'); crate(-0.32, 0.25, '#4f8fb3'); crate(-0.6, 0.45, '#7fb069'); crate(-0.46, 0.35, '#f2c14e').position.y += 0.2;
      box(g, 0.16, 0.9, 0.16, '#f2c14e', 0.55, 0.04, 0.35); box(g, 0.08, 0.06, 0.9, '#f2c14e', 0.55, 0.9, 0.55); box(g, 0.01, 0.4, 0.01, '#3d3a3a', 0.55, 0.5, 0.95);
      box(g, 0.2, 0.12, 0.2, '#3f6e8c', 0.55, 0.88, 0.28);
      for (const x of [-0.85, 0.85]) cyl(g, 0.04, 0.04, 0.14, 8, '#3d3a3a', x, 0.11, 0.85);
      break;
    }
    case 'paliwo': { // a fuel station, 2x1 or 1x2: a canopy over two pumps and a small shop
      const W = size ? size.w : 2, H = size ? size.h : 1, long = W >= H, L = Math.max(W, H);
      const grp = new THREE.Group(); g.add(grp); if (!long) grp.rotation.y = Math.PI / 2;
      box(grp, L - 0.06, 0.04, 0.94, '#d6d2ca', 0, 0, 0);
      box(grp, 0.62, 0.36, 0.5, '#f6efe3', -(L / 2) + 0.42, 0.04, -0.18); box(grp, 0.68, 0.05, 0.56, roof, -(L / 2) + 0.42, 0.4, -0.18);
      for (let k = 0; k < 4; k++) box(grp, 0.12, 0.18, 0.02, '#a7c7d9', -(L / 2) + 0.2 + k * 0.15, 0.12, 0.08);
      const cx = L / 2 - 0.55;
      for (const x of [cx - 0.3, cx + 0.3]) for (const z of [-0.25, 0.25]) box(grp, 0.05, 0.42, 0.05, '#e6e2d8', x, 0.04, z);
      const YEL = '#f2c94c'; // the yellow band along the light-green roofs
      box(grp, 0.8, 0.07, 0.7, '#ffffff', cx, 0.46, 0); box(grp, 0.83, 0.035, 0.73, YEL, cx, 0.5, 0); box(grp, 0.82, 0.04, 0.72, roof, cx, 0.535, 0);
      box(grp, 0.69, 0.03, 0.57, YEL, -(L / 2) + 0.42, 0.37, -0.18);
      for (const z of [-0.12, 0.12]) { box(grp, 0.1, 0.2, 0.08, '#6fbf5f', cx, 0.04, z); box(grp, 0.06, 0.05, 0.085, YEL, cx, 0.16, z); }
      box(grp, 0.05, 0.5, 0.05, '#6f7a84', -(L / 2) + 0.1, 0.04, 0.38); box(grp, 0.22, 0.16, 0.04, roof, -(L / 2) + 0.1, 0.5, 0.38);
      break;
    }
    case 'zajezdnia': { // a bus shed with roll-up doors, its bays painted on the apron; the large one is twice as long
      const W = size ? size.w : 1, H = size ? size.h : 1, long = W >= H, L = Math.max(W, H), lv = +upgraded || 0;
      const grp = new THREE.Group(); g.add(grp); if (!long) grp.rotation.y = Math.PI / 2;
      box(grp, L - 0.06, 0.04, 0.94, '#d6d2ca', 0, 0, 0);
      box(grp, L - 0.16, 0.42 + lv * 0.08, 0.5, '#eef0f2', 0, 0.04, -0.2); box(grp, L - 0.1, 0.05, 0.56, roof, 0, 0.46 + lv * 0.08, -0.2);
      const bays = L > 1 ? 4 : 2;
      for (let k = 0; k < bays; k++) { const x = ((k + 0.5) / bays - 0.5) * (L - 0.25); box(grp, (L - 0.3) / bays - 0.05, 0.3, 0.02, '#8fa3b5', x, 0.04, 0.06); box(grp, 0.02, 0.004, 0.32, '#ffffff', x - (L - 0.3) / bays / 2, 0.042, 0.3); }
      box(grp, 0.34, 0.1, 0.03, '#5fb7a8', 0, 0.5 + lv * 0.08, 0.08); box(grp, 0.18, 0.04, 0.035, '#ffffff', 0, 0.53 + lv * 0.08, 0.09);
      box(grp, 0.16, 0.05, 0.36, '#5fb7a8', -(L - 0.4) / 2, 0.06, 0.3);
      if (lv) for (const x of [-(L - 0.3) / 2, (L - 0.3) / 2]) { cyl(grp, 0.015, 0.015, 0.45, 5, '#6f7a84', x, 0.26, 0.42); box(grp, 0.08, 0.03, 0.05, '#ffe6a8', x, 0.48, 0.42); }
      break;
    }
    case 'stacja': {
      box(g, 0.85, 0.08, 0.36, '#d9cfc0', 0, 0, 0);
      for (const x of [-0.3, 0.3]) box(g, 0.04, 0.3, 0.04, '#8d6e5a', x, 0.08, 0.05);
      gable(g, 0.8, 0.12, 0.34, roof, 0, 0.38, 0.05);
      box(g, 0.2, 0.18, 0.12, '#f6efe3', 0.2, 0.08, -0.08);
      break;
    }
  }
  if (opt && INDUSTRY[type] && !INDUSTRY[type].settlement && !INDUSTRY[type].garage && !INDUSTRY[type].warehouse) plantExtras(g, type, opt.var || 0, opt.self || 0);
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return out;
}
/**
 * A plant's variety and growth: var picks one of three yard pieces (a shed, tanks, a pile of its goods),
 * so two plants of a kind look apart; each level of self-made growth adds an annex hall at the back.
 */
function plantExtras(g, type, v, self) {
  const d = INDUSTRY[type], col = CARGO[d.out] ? CARGO[d.out].color : '#c9b9a3';
  if (type === 'farma' || type === 'plantacja') return; // the farmstead and its field fill all four tiles
  if (d.primary) {
    if (v === 1) { box(g, 0.3, 0.22, 0.24, '#e6dccd', 0.72, 0.04, 0.72); box(g, 0.34, 0.03, 0.28, d.roof, 0.72, 0.26, 0.72); }
    else if (v === 2) { for (let k = 0; k < 3; k++) cone(g, 0.12, 0.14, 7, col, -0.75 + k * 0.17, 0.04, 0.78); }
    else { for (const z of [0.6, 0.85]) box(g, 0.3, 0.008, 0.03, '#8a7f70', -0.72, 0.042, z); cyl(g, 0.02, 0.02, 0.3, 5, '#8d6e5a', -0.86, 0.19, 0.72); }
  } else {
    if (v === 1) { for (const x of [-0.55, -0.32]) { cyl(g, 0.1, 0.1, 0.36, 10, '#e2e6e8', x, 0.22, 0.75); cone(g, 0.1, 0.06, 10, d.roof, x, 0.43, 0.75); } }
    else if (v === 2) { box(g, 0.32, 0.18, 0.24, '#f0e6d4', 0.72, 0.04, 0.74); gable(g, 0.36, 0.1, 0.28, d.roof, 0.72, 0.22, 0.74); }
    else { cyl(g, 0.035, 0.045, 0.6, 7, '#b9b3a6', 0.82, 0.34, -0.82); }
  }
  for (let k = 0; k < self; k++) {
    const x = k ? -0.62 : 0.62;
    box(g, 0.5, 0.36 + k * 0.06, 0.34, '#efe7d9', x, 0.04, -0.78); box(g, 0.54, 0.04, 0.38, d.roof, x, 0.42 + k * 0.06, -0.78);
    for (let j = 0; j < 2; j++) box(g, 0.1, 0.1, 0.02, '#a7c7d9', x - 0.12 + j * 0.24, 0.2, -0.6);
  }
}
/** A deposit's extra tile: young trees for a forest, crop rows on a farm, a fenced paddock, a dug pit for a mine or quarry. */
function makeField(ind) {
  const g = new THREE.Group(), t = ind.type, col = CARGO[ind.def.out] ? CARGO[ind.def.out].color : '#c9b9a3';
  if (t === 'las') box(g, 0.94, 0.02, 0.94, '#c9dcae', 0, 0, 0);
  else if (t === 'plantacja') { box(g, 0.94, 0.03, 0.94, '#b59a74', 0, 0, 0); for (let k = 0; k < 5; k++) { box(g, 0.86, 0.05, 0.07, '#6f8f4f', 0, 0.03, -0.36 + k * 0.18); for (let j = 0; j < 5; j++) add(g, new THREE.SphereGeometry(0.03, 6, 4), '#f7f5ef', -0.34 + j * 0.17, 0.1, -0.36 + k * 0.18); } }
  else if (t === 'farma') { box(g, 0.94, 0.03, 0.94, '#d9c38a', 0, 0, 0); for (let k = 0; k < 5; k++) box(g, 0.9, 0.05, 0.08, '#c9a94f', 0, 0.03, -0.36 + k * 0.18); }
  else if (t === 'ranczo') { box(g, 0.94, 0.02, 0.94, '#b9d39a', 0, 0, 0); for (const s of [-0.45, 0.45]) { box(g, 0.92, 0.03, 0.02, '#8d6e5a', 0, 0.12, s); box(g, 0.02, 0.03, 0.92, '#8d6e5a', s, 0.12, 0); } }
  else { box(g, 0.9, 0.02, 0.9, '#bdb4a4', 0, 0, 0); box(g, 0.6, 0.012, 0.6, '#8f877a', 0, 0.02, 0); cone(g, 0.18, 0.16, 7, col, 0.28, 0.02, 0.28); cone(g, 0.12, 0.1, 7, col, -0.3, 0.02, 0.25); }
  g.traverse(o => { if (o.isMesh) o.receiveShadow = true; });
  return g;
}

// ---- Scene setup ----------------------------------------------------------------------------------------
function initRender(canvas) {
  const r = new THREE.WebGLRenderer({ canvas, antialias: !CHEAP, alpha: true, preserveDrawingBuffer: true });
  r.setPixelRatio(CHEAP ? 0.5 : Math.min(2, devicePixelRatio || 1));
  r.shadowMap.enabled = !CHEAP; r.shadowMap.type = THREE.PCFShadowMap;
  R.renderer = r; R.scene = new THREE.Scene();
  R.camera = new THREE.OrthographicCamera(-10, 10, 10, -10, 0.1, 400);
  R.view = { tx: 32, tz: 32, zoom: 13, az: Math.PI / 4, azTarget: Math.PI / 4, el: 0.62 };
  R.hemi = new THREE.HemisphereLight('#fff6ea', '#a9c3a0', 1.25); R.scene.add(R.hemi);
  R.sun = new THREE.DirectionalLight('#fff1dc', 1.8); R.sun.castShadow = !CHEAP;
  R.sun.shadow.mapSize.set(2048, 2048); R.sun.shadow.bias = -0.0008; R.sun.shadow.normalBias = 0.02;
  R.scene.add(R.sun); R.scene.add(R.sun.target);
  R.groups = { world: new THREE.Group(), inds: new THREE.Group(), veh: new THREE.Group(), fx: new THREE.Group(), ui: new THREE.Group() };
  for (const k in R.groups) R.scene.add(R.groups[k]);
  R.indMeshes = new Map(); R.vehMeshes = new Map(); R.smoke = []; R.routeLines = null; R.routeSig = '';
  // Smoke puffs: one instanced mesh of small low-poly blobs.
  R.smokeMesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.1, 0), new THREE.MeshLambertMaterial({ color: '#ffffff', transparent: true, opacity: 0.8, flatShading: true }), 400);
  R.smokeMesh.count = 0; R.smokeMesh.frustumCulled = false; R.groups.fx.add(R.smokeMesh);
  // Cars: instanced bodies and cabins.
  const carMax = 900;
  R.carBody = new THREE.InstancedMesh(new THREE.BoxGeometry(0.19, 0.08, 0.34).translate(0, 0.075, 0), new THREE.MeshLambertMaterial({ flatShading: true }), carMax);
  R.carCab = new THREE.InstancedMesh(new THREE.BoxGeometry(0.15, 0.07, 0.17).translate(0, 0.15, -0.03), new THREE.MeshLambertMaterial({ color: '#eef6f8', flatShading: true }), carMax);
  R.carWheel = new THREE.InstancedMesh(new THREE.BoxGeometry(0.21, 0.05, 0.26).translate(0, 0.03, 0), new THREE.MeshLambertMaterial({ color: '#3d3a3a', flatShading: true }), carMax);
  for (const m of [R.carBody, R.carCab, R.carWheel]) { m.count = 0; m.castShadow = true; m.frustumCulled = false; R.groups.veh.add(m); }
  // Lights at night: lamps on every vehicle and a soft cone of light on the road ahead.
  R.headMat = new THREE.MeshBasicMaterial({ color: '#fff8d8' });
  R.beamMat = new THREE.MeshBasicMaterial({ color: '#ffd98a', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
  R.beamGeo = twoBeams(0.06, 0.6);
  R.carBeam = new THREE.InstancedMesh(twoBeams(0.06, 0.42).translate(0, 0, 0.16), R.beamMat, carMax); R.carBeam.renderOrder = 2;
  R.carBeam.count = 0; R.carBeam.frustumCulled = false; R.groups.veh.add(R.carBeam);
  R.ray = new THREE.Raycaster(); R.plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  R.frames = [];
  addEventListener('resize', resize3D); resize3D();
}
function resize3D() {
  const c = R.renderer.domElement, w = c.clientWidth || innerWidth, h = c.clientHeight || innerHeight;
  R.renderer.setSize(w, h, false); R.canvasW = w; R.canvasH = h;
}
/** Keeps the drawing size equal to the canvas's real size, whatever resized the window. */
function fitCanvas() { const c = R.renderer.domElement; if (c.clientWidth && (c.clientWidth !== R.canvasW || c.clientHeight !== R.canvasH)) resize3D(); }

/** Clears everything built for a map, before a new one. */
function resetRender(S) {
  fitCanvas();
  for (const k of ['world', 'inds', 'ui']) { const g = R.groups[k]; while (g.children.length) g.remove(g.children[0]); }
  for (const [, m] of R.vehMeshes) R.groups.veh.remove(m.group), (m.wagons || []).forEach(w => R.groups.veh.remove(w.group));
  for (const f of R.forks || []) R.groups.veh.remove(f.m.group); R.forks = []; R.forkN = undefined;
  R.indMeshes.clear(); R.vehMeshes.clear(); R.smoke.length = 0; R.routeSig = ''; R.routeLines = null; R.ring = null; R.frames = [];
  // Frame the town, the forest and the sawmill: the first route is on screen.
  const pts = S.industries.map(i => [i.x + 1, i.z + 1]);
  R.view.tx = pts.reduce((a, p) => a + p[0], 0) / pts.length; R.view.tz = pts.reduce((a, p) => a + p[1], 0) / pts.length;
  const spread = Math.max(...pts.map(p => Math.hypot(p[0] - R.view.tx, p[1] - R.view.tz)));
  R.view.zoom = Math.max(10, Math.min(22, spread * 1.0 + 4));
  updateCamera(); panBy(Math.min(180, R.canvasW * 0.14), -20); // centre it in the space the left cards leave free
  R.ground = R.roads = R.rails = R.treeMeshes = R.houseMeshes = null; R.stopGroup = null; S.dirty.stops = true;
  R.cloudMeshes = null; buildClouds(S); S.dirty.land = true; R.ctrlG = null; R.borders = null; R.flags = null;
  for (const k in S.dirty) S.dirty[k] = true;
}

// ---- Merged static geometry -----------------------------------------------------------------------------
class Merge {
  constructor() { this.p = []; this.n = []; this.c = []; }
  add(geo, matrix, color) {
    const g = geo.index ? geo.toNonIndexed() : geo, pos = g.attributes.position, nor = g.attributes.normal;
    const v = new THREE.Vector3(), nm = new THREE.Matrix3().getNormalMatrix(matrix), col = new THREE.Color(color);
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(matrix); this.p.push(v.x, v.y, v.z);
      v.fromBufferAttribute(nor, i).applyMatrix3(nm).normalize(); this.n.push(v.x, v.y, v.z);
      this.c.push(col.r, col.g, col.b);
    }
  }
  quad(a, b, c, d, color, color2) { // four corners, counter-clockwise seen from the front
    const c1 = new THREE.Color(color), c2 = new THREE.Color(color2 || color);
    const e1 = new THREE.Vector3().subVectors(b, a), e2 = new THREE.Vector3().subVectors(d, a), n = new THREE.Vector3().crossVectors(e2, e1).normalize();
    for (const [p, cc] of [[a, c1], [d, c2], [c, c2], [a, c1], [c, c2], [b, c1]]) { this.p.push(p.x, p.y, p.z); this.n.push(n.x, n.y, n.z); this.c.push(cc.r, cc.g, cc.b); }
  }
  mesh(opt) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial(Object.assign({ vertexColors: true }, opt || {})));
    m.receiveShadow = true; return m;
  }
}
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

function buildGround(S) {
  if (R.ground) R.groups.world.remove(R.ground);
  const N = S.N, m = new Merge(), grass = ['#b4dc8e', '#bde39a', '#acd689', '#c4e6a2'], sand = ['#eedfb1', '#f1e5bc'];
  const isLand = (x, z) => inMap(S, x, z) && S.tile[z * N + x] !== T_CLOUD;
  const wet = (x, z) => inMap(S, x, z) && S.tile[z * N + x] === T_WATER, WY = -0.12;
  const waterCol = { [W_RIVER]: ['#86c9de', '#8fcfe2'], [W_LAKE]: ['#7cc2dc', '#84c7df'], [W_SEA]: ['#6cb2d4', '#75b9d8'] };
  for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) {
    const t = S.tile[z * N + x]; if (t === T_CLOUD) continue;
    const h = hash(x, z);
    if (t === T_WATER) { // water lies a little below the land; a light ripple here and there
      const wc = waterCol[S.wplan[z * N + x]] || waterCol[W_LAKE];
      m.quad(V3(x, WY, z), V3(x + 1, WY, z), V3(x + 1, WY, z + 1), V3(x, WY, z + 1), wc[h < 0.5 ? 0 : 1]);
      if (h > 0.8) m.quad(V3(x + 0.3, WY + 0.004, z + 0.45), V3(x + 0.7, WY + 0.004, z + 0.45), V3(x + 0.7, WY + 0.004, z + 0.5), V3(x + 0.3, WY + 0.004, z + 0.5), '#c9ecf5');
      const sides = [[0, -1, V3(x + 1, WY, z), V3(x, WY, z)], [0, 1, V3(x, WY, z + 1), V3(x + 1, WY, z + 1)], [-1, 0, V3(x, WY, z), V3(x, WY, z + 1)], [1, 0, V3(x + 1, WY, z + 1), V3(x + 1, WY, z)]];
      for (const [dx, dz, a, b] of sides) if (!isLand(x + dx, z + dz)) m.quad(a, b, V3(b.x, -1.2, b.z), V3(a.x, -1.2, a.z), '#5d9fbf', '#9c7a5c');
      continue;
    }
    const col = t === T_SAND ? sand[h < 0.5 ? 0 : 1] : grass[Math.floor(h * 4)];
    m.quad(V3(x, 0, z), V3(x + 1, 0, z), V3(x + 1, 0, z + 1), V3(x, 0, z + 1), col);
    // A bank down to the water.
    for (const [dx, dz, a, b] of [[0, -1, V3(x + 1, 0, z), V3(x, 0, z)], [0, 1, V3(x, 0, z + 1), V3(x + 1, 0, z + 1)], [-1, 0, V3(x, 0, z), V3(x, 0, z + 1)], [1, 0, V3(x + 1, 0, z + 1), V3(x + 1, 0, z)]])
      if (wet(x + dx, z + dz)) m.quad(a, b, V3(b.x, WY, b.z), V3(a.x, WY, a.z), '#d9c49a', '#c9b085');
    // Where the land meets the clouds: a grass lip and earth falling away under them.
    const sides = [[0, -1, V3(x + 1, 0, z), V3(x, 0, z)], [0, 1, V3(x, 0, z + 1), V3(x + 1, 0, z + 1)], [-1, 0, V3(x, 0, z), V3(x, 0, z + 1)], [1, 0, V3(x + 1, 0, z + 1), V3(x + 1, 0, z)]];
    for (const [dx, dz, a, b] of sides) {
      if (isLand(x + dx, z + dz)) continue;
      const y1 = -0.14, y2 = -1.2;
      m.quad(a, b, V3(b.x, y1, b.z), V3(a.x, y1, a.z), t === T_SAND ? '#e6d29d' : '#93bd73', '#c9a27e');
      m.quad(V3(a.x, y1, a.z), V3(b.x, y1, b.z), V3(b.x, y2, b.z), V3(a.x, y2, a.z), '#c9a27e', '#9c7a5c');
    }
  }
  R.ground = m.mesh({ side: THREE.DoubleSide }); R.groups.world.add(R.ground);
}
/**
 * The sea of clouds: a soft floor far below, a thick bank of puffs hugging the land's edge and
 * scattered big puffs further out. Rebuilt when the clouds draw back.
 */
function buildClouds(S) {
  if (!R.cloudFloor) {
    const N = S.N, size = N * 6, g = new THREE.PlaneGeometry(size, size, 40, 40); g.rotateX(-Math.PI / 2);
    const pos = g.attributes.position, cols = [], a = new THREE.Color('#fbfbff'), b = new THREE.Color('#dfe6f5'), c = new THREE.Color();
    for (let i = 0; i < pos.count; i++) { const n = hash(i, 3); c.copy(a).lerp(b, n * 0.8); cols.push(c.r, c.g, c.b); pos.setY(i, (hash(i, 9) - 0.5) * 0.6); }
    g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3)); g.computeVertexNormals();
    R.cloudFloor = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
    R.cloudFloor.position.set(N / 2, -1.35, N / 2); R.cloudFloor.receiveShadow = true;
    R.cloudGeo = new THREE.IcosahedronGeometry(1, CHEAP ? 1 : 3);
    R.cloudMat = new THREE.MeshLambertMaterial({ color: '#ffffff', emissive: '#e8eefc', emissiveIntensity: 0.3 });
  }
  if (R.cloudFloor.parent !== R.groups.world) R.groups.world.add(R.cloudFloor);
  if (R.cloudMeshes) R.cloudMeshes.forEach(m => { R.groups.world.remove(m); m.dispose(); });
  const N = S.N, dist = new Uint8Array(N * N).fill(255), q = [];
  // Distance of every cloud tile to the land, out to 6 tiles.
  for (let i = 0; i < N * N; i++) if (S.tile[i] !== T_CLOUD) { dist[i] = 0; q.push(i); }
  for (let h = 0; h < q.length; h++) {
    const t = q[h], d = dist[t]; if (d >= 6) continue; const x = t % N, z = (t / N) | 0;
    for (const [dx, dz] of DIRS) { const n = (z + dz) * N + x + dx; if (inMap(S, x + dx, z + dz) && dist[n] > d + 1) { dist[n] = d + 1; q.push(n); } }
  }
  const list = [];
  for (let z = -8; z < N + 8; z++) for (let x = -8; x < N + 8; x++) {
    const inside = inMap(S, x, z), d = inside ? dist[z * N + x] : 255; if (d === 0) continue;
    const r1 = hash(x, z, 21), r2 = hash(x, z, 22), r3 = hash(x, z, 23);
    if (d <= 2) { // the bank along the shore: dense, low, swallowing the earth sides
      for (let k = 0; k < 2; k++) list.push({ x: x + 0.2 + hash(x, z, 30 + k) * 0.6, z: z + 0.2 + hash(x, z, 40 + k) * 0.6, y: -0.55 + r1 * 0.3 - d * 0.12, s: 0.55 + r2 * 0.4 + d * 0.1 });
    } else if (d <= 6) {
      if (r3 < 0.55) list.push({ x: x + r1, z: z + r2, y: -0.7 + r3 * 0.4, s: 0.8 + r2 * 0.7 });
    } else if (r3 < 0.1) {
      list.push({ x: x + r1, z: z + r2, y: -0.8 + r1 * 0.5, s: 1.2 + r2 * 1.3 });
    }
  }
  const m = new THREE.InstancedMesh(R.cloudGeo, R.cloudMat, Math.max(1, list.length)), o = new THREE.Object3D();
  list.forEach((p, k) => { o.position.set(p.x, p.y, p.z); o.scale.set(p.s, p.s * 0.62, p.s); o.rotation.set(0, p.x * 1.7 + p.z, 0); o.updateMatrix(); m.setMatrixAt(k, o.matrix); });
  m.count = list.length; m.receiveShadow = true; m.frustumCulled = false;
  R.groups.world.add(m); R.cloudMeshes = [m];
}

/**
 * A viaduct: the street's deck over the motorway on a tile, on two piers at the motorway's edges,
 * with railings, and a ramp down to the ground over half of the tile on each side.
 */
function viaduct(m, bx, x, z, axis) {
  const mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), D = DECK, hw = 0.32, col = '#d6d2ca';
  const along = (a0, a1, w0, w1, yy, h, c) => { // a box spanning a0..a1 along the span and w0..w1 across it, from the tile's middle
    const cx = x + 0.5, cz = z + 0.5;
    if (axis === 1) mtx.makeScale(a1 - a0, h, w1 - w0).setPosition(cx + (a0 + a1) / 2, yy, cz + (w0 + w1) / 2);
    else mtx.makeScale(w1 - w0, h, a1 - a0).setPosition(cx + (w0 + w1) / 2, yy, cz + (a0 + a1) / 2);
    m.add(bx, mtx, c);
  };
  along(-0.5, 0.5, -hw, hw, D, 0.06, col); // deck
  along(-0.5, 0.5, -hw, hw, D - 0.05, 0.04, '#b9b3a8');
  for (const sd of [-1, 1]) along(-0.5, 0.5, sd * hw - 0.025, sd * hw + 0.025, D + 0.07, 0.1, '#f6f1e7'); // railings
  for (const a of [-0.47, 0.47]) along(a - 0.04, a + 0.04, -hw + 0.04, hw - 0.04, D / 2, D, '#b9b1a3'); // piers beside the motorway
  along(-0.12, 0.12, -0.02, 0.02, D + 0.034, 0.01, '#fbf8f1');
  // ramps: from the middle of the tile beside (ground) up to the edge of this one (deck height)
  const len = Math.hypot(0.5, D), ang = Math.atan2(D, 0.5);
  for (const sd of [-1, 1]) {
    const ca = sd * 0.75, cx = x + 0.5 + (axis === 1 ? ca : 0), cz = z + 0.5 + (axis === 2 ? ca : 0);
    if (axis === 1) q.setFromAxisAngle(new THREE.Vector3(0, 0, 1), sd * -ang); else q.setFromAxisAngle(new THREE.Vector3(1, 0, 0), sd * ang);
    const sc = axis === 1 ? new THREE.Vector3(len, 0.05, hw * 2) : new THREE.Vector3(hw * 2, 0.05, len);
    mtx.compose(new THREE.Vector3(cx, D / 2 + 0.01, cz), q, sc); m.add(bx, mtx, col);
  }
}
function buildRoads(S) {
  if (R.roads) R.groups.world.remove(R.roads);
  const N = S.N, m = new Merge(), y = 0.025, col = '#d6d2ca', edge = '#c4bfb5', bx = new THREE.BoxGeometry(1, 1, 1);
  const mtx = new THREE.Matrix4(), piece = (x0, z0, x1, z1, c, yy = y) => {
    mtx.makeScale(x1 - x0, 0.03, z1 - z0).setPosition((x0 + x1) / 2, yy - 0.015, (z0 + z1) / 2); m.add(bx, mtx, c);
  };
  const H = '#8f8b85', post = (cx, cz, c = '#e9e4da') => piece(cx - 0.03, cz - 0.03, cx + 0.03, cz + 0.03, c, 0.1);
  for (let i = 0; i < N * N; i++) {
    if (!S.road[i] || S.ramp[i]) continue; const x = i % N, z = (i / N) | 0;
    if (S.bridge[i]) { // a bridge: a deck on piers over the water, railings along both sides
      const ax = S.bridge[i] === 1, hw = S.hwy[i] ? 0.46 : 0.34, dc = S.hwy[i] ? H : col;
      if (ax) { piece(x, z + 0.5 - hw, x + 1, z + 0.5 + hw, dc, 0.06); for (const sd of [-1, 1]) piece(x, z + 0.5 + sd * hw - 0.02, x + 1, z + 0.5 + sd * hw + 0.02, '#f6f1e7', 0.13); }
      else { piece(x + 0.5 - hw, z, x + 0.5 + hw, z + 1, dc, 0.06); for (const sd of [-1, 1]) piece(x + 0.5 + sd * hw - 0.02, z, x + 0.5 + sd * hw + 0.02, z + 1, '#f6f1e7', 0.13); }
      mtx.makeScale(0.16, 0.2, 0.16).setPosition(x + 0.5, -0.06, z + 0.5); m.add(bx, mtx, '#b9b1a3');
      if (ax) piece(x + 0.46, z + 0.49, x + 0.54, z + 0.51, '#fbf8f1', 0.065); else piece(x + 0.49, z + 0.46, x + 0.51, z + 0.54, '#fbf8f1', 0.065);
      continue;
    }
    if (S.hwy[i]) { // motorway: dark, wide, two lanes each way with a barrier between; rails where nothing joins
      piece(x + 0.04, z + 0.04, x + 0.96, z + 0.96, H);
      for (const [dx, dz] of DIRS) {
        const n = (z + dz) * N + x + dx, j = inMap(S, x + dx, z + dz) && link(S, i, n) && (!S.via[i] || S.hwy[n]);
        if (j) { if (dx === 1) piece(x + 0.96, z + 0.04, x + 1, z + 0.96, H); if (dz === 1) piece(x + 0.04, z + 0.96, x + 0.96, z + 1, H); if (dx === -1) piece(x, z + 0.04, x + 0.04, z + 0.96, H); if (dz === -1) piece(x + 0.04, z, x + 0.96, z + 0.04, H); }
        if (j && S.hwy[n]) { // centre barrier and lane dashes along the line
          const cx = x + 0.5 + dx * 0.25, cz = z + 0.5 + dz * 0.25;
          piece(cx - (dx ? 0.27 : 0.025), cz - (dz ? 0.27 : 0.025), cx + (dx ? 0.27 : 0.025), cz + (dz ? 0.27 : 0.025), '#e9e4da', 0.06);
          for (const o of [-0.24, 0.24]) piece(cx + (dz ? o : 0) - (dx ? 0.1 : 0.012), cz + (dx ? o : 0) - (dz ? 0.1 : 0.012), cx + (dz ? o : 0) + (dx ? 0.1 : 0.012), cz + (dx ? o : 0) + (dz ? 0.1 : 0.012), '#fbf8f1', y + 0.004);
        }
        if (!j) { if (dx) piece(x + (dx > 0 ? 0.93 : 0.04), z + 0.04, x + (dx > 0 ? 0.96 : 0.07), z + 0.96, '#c9ced4', 0.07); else piece(x + 0.04, z + (dz > 0 ? 0.93 : 0.04), x + 0.96, z + (dz > 0 ? 0.96 : 0.07), '#c9ced4', 0.07); }
      }
      if (S.via[i]) viaduct(m, bx, x, z, S.via[i]);
      continue;
    }
    piece(x + 0.18, z + 0.18, x + 0.82, z + 0.82, col);
    for (const [dx, dz] of DIRS) {
      if (!inMap(S, x + dx, z + dz) || !link(S, i, (z + dz) * N + x + dx)) continue;
      if (dx === 1) piece(x + 0.82, z + 0.18, x + 1, z + 0.82, col); if (dx === -1) piece(x, z + 0.18, x + 0.18, z + 0.82, col);
      if (dz === 1) piece(x + 0.18, z + 0.82, x + 0.82, z + 1, col); if (dz === -1) piece(x + 0.18, z, x + 0.82, z + 0.18, col);
      // a dashed centre line on straight pieces
      if ((dx === 1 || dz === 1)) { const cx = x + 0.5 + dx * 0.5, cz = z + 0.5 + dz * 0.5; piece(cx - (dx ? 0.12 : 0.02), cz - (dz ? 0.12 : 0.02), cx + (dx ? 0.12 : 0.02), cz + (dz ? 0.12 : 0.02), '#fbf8f1', y + 0.004); }
    }
    if (roadDegree(S, i) <= 1) piece(x + 0.12, z + 0.12, x + 0.88, z + 0.88, edge, y - 0.004);
  }
  // Motorway junctions: a paved block with a green island the slip roads loop round.
  for (const r of S.ramps) {
    piece(r.x + 0.04, r.z + 0.04, r.x + r.w - 0.04, r.z + r.h - 0.04, '#cfcac0');
    const cx = r.x + r.w / 2, cz = r.z + r.h / 2, ix = (r.w - 1.3) / 2, iz = (r.h - 1.3) / 2;
    piece(cx - ix, cz - iz, cx + ix, cz + iz, '#9fcf7a', 0.05);
    piece(cx - ix - 0.04, cz - iz - 0.04, cx + ix + 0.04, cz + iz + 0.04, '#f3efe6', 0.04);
    for (const [px, pz] of [[cx - ix - 0.35, cz], [cx + ix + 0.35, cz], [cx, cz - iz - 0.35], [cx, cz + iz + 0.35]]) piece(px - 0.05, pz - 0.05, px + 0.05, pz + 0.05, '#fbf8f1', y + 0.004);
    for (const t of r.tiles) for (const [dx, dz] of DIRS) { // join to the roads beside it
      const n = t + dx + dz * N, x = t % N, z = (t / N) | 0; if (!link(S, t, n) || S.ramp[n]) continue;
      if (dx === 1) piece(x + 0.96, z + 0.18, x + 1, z + 0.82, S.hwy[n] ? H : col); if (dx === -1) piece(x, z + 0.18, x + 0.04, z + 0.82, S.hwy[n] ? H : col);
      if (dz === 1) piece(x + 0.18, z + 0.96, x + 0.82, z + 1, S.hwy[n] ? H : col); if (dz === -1) piece(x + 0.18, z, x + 0.82, z + 0.04, S.hwy[n] ? H : col);
    }
  }
  // Inner roads: the company's own yard paving with yellow edges; joined only to its yards, never to streets.
  for (let i = 0; i < N * N; i++) {
    if (!S.priv[i]) continue; const x = i % N, z = (i / N) | 0;
    piece(x + 0.1, z + 0.1, x + 0.9, z + 0.9, '#c9c0ae', 0.02);
    for (const [dx, dz] of DIRS) {
      const n = (z + dz) * N + x + dx; if (!inMap(S, x + dx, z + dz) || !(S.priv[n] || S.occ[n])) continue;
      if (dx === 1) piece(x + 0.9, z + 0.1, x + 1, z + 0.9, '#c9c0ae', 0.02); if (dx === -1) piece(x, z + 0.1, x + 0.1, z + 0.9, '#c9c0ae', 0.02);
      if (dz === 1) piece(x + 0.1, z + 0.9, x + 0.9, z + 1, '#c9c0ae', 0.02); if (dz === -1) piece(x + 0.1, z, x + 0.9, z + 0.1, '#c9c0ae', 0.02);
    }
    for (const [dx, dz] of DIRS) {
      const n = (z + dz) * N + x + dx; if (inMap(S, x + dx, z + dz) && (S.priv[n] || S.occ[n])) continue;
      if (dx) piece(x + (dx > 0 ? 0.86 : 0.1), z + 0.1, x + (dx > 0 ? 0.9 : 0.14), z + 0.9, '#f2c14e', 0.024);
      else piece(x + 0.1, z + (dz > 0 ? 0.86 : 0.1), x + 0.9, z + (dz > 0 ? 0.9 : 0.14), '#f2c14e', 0.024);
    }
  }
  // Roads the game is still building: a pegged-out strip of earth.
  for (let i = 0; i < N * N; i++) {
    if (!S.plan[i]) continue; const x = i % N, z = (i / N) | 0;
    piece(x + 0.2, z + 0.2, x + 0.8, z + 0.8, '#d8c3a0', 0.012);
    for (const [dx, dz] of DIRS) {
      const n = (z + dz) * N + x + dx; if (!inMap(S, x + dx, z + dz) || !(S.plan[n] || S.road[n])) continue;
      if (dx === 1) piece(x + 0.8, z + 0.2, x + 1, z + 0.8, '#d8c3a0', 0.012); if (dx === -1) piece(x, z + 0.2, x + 0.2, z + 0.8, '#d8c3a0', 0.012);
      if (dz === 1) piece(x + 0.2, z + 0.8, x + 0.8, z + 1, '#d8c3a0', 0.012); if (dz === -1) piece(x + 0.2, z, x + 0.8, z + 0.2, '#d8c3a0', 0.012);
    }
    for (const [px, pz] of [[0.18, 0.18], [0.82, 0.82]]) piece(x + px - 0.02, z + pz - 0.02, x + px + 0.02, z + pz + 0.02, '#e9573f', 0.09);
  }
  R.roads = m.mesh(); R.groups.world.add(R.roads);
}
function buildRails(S) {
  if (R.rails) R.groups.world.remove(R.rails);
  const N = S.N, m = new Merge(), bx = new THREE.BoxGeometry(1, 1, 1), mtx = new THREE.Matrix4();
  const piece = (cx, cy, cz, sx, sy, sz, c) => { mtx.makeScale(sx, sy, sz).setPosition(cx, cy, cz); m.add(bx, mtx, c); };
  for (let i = 0; i < N * N; i++) {
    if (!S.rail[i]) continue; const x = i % N, z = (i / N) | 0;
    let any = false;
    for (const [dx, dz] of DIRS) {
      const n = (z + dz) * N + x + dx; if (!inMap(S, x + dx, z + dz) || !(S.rail[n] || isStationTile(S, n))) continue;
      any = true;
      const cx = x + 0.5 + dx * 0.25, cz = z + 0.5 + dz * 0.25;
      piece(cx, 0.03, cz, dx ? 0.54 : 0.5, 0.03, dz ? 0.54 : 0.5, '#bfb3a1');
      for (let k = 0; k < 2; k++) { const tx = x + 0.5 + dx * (0.12 + k * 0.25), tz = z + 0.5 + dz * (0.12 + k * 0.25); piece(tx, 0.06, tz, dx ? 0.07 : 0.42, 0.03, dz ? 0.07 : 0.42, '#7a5a45'); }
      for (const s of [-0.12, 0.12]) piece(cx + (dz ? s : 0), 0.085, cz + (dx ? s : 0), dx ? 0.52 : 0.035, 0.03, dz ? 0.52 : 0.035, '#6f7278');
    }
    if (!any) piece(x + 0.5, 0.03, z + 0.5, 0.5, 0.03, 0.5, '#bfb3a1');
    if (isWater(S, i)) piece(x + 0.5, 0.0, z + 0.5, 0.9, 0.06, 0.9, '#a5835f');
    if (S.road[i]) for (const s of [-0.42, 0.42]) { piece(x + 0.5 + s, 0.2, z + 0.5, 0.05, 0.4, 0.05, '#f6f1e7'); piece(x + 0.5 + s, 0.38, z + 0.5, 0.06, 0.05, 0.06, '#e9573f'); }
    const ax = (S.loop[i] || S.sig.has(i)) && railAxis(S, i);
    if (S.loop[i] && !ax) piece(x + 0.5, 0.025, z + 0.5, 0.96, 0.03, 0.96, '#cfc3b0'); // a loop round a bend: a wide bed for both tracks
    if (S.loop[i] && ax) { // a passing loop: a second track beside the first, joined at both ends
      const along = ax === 'x', side = 0.34;
      piece(x + 0.5 + (along ? 0 : side), 0.03, z + 0.5 + (along ? side : 0), along ? 1 : 0.34, 0.03, along ? 0.34 : 1, '#bfb3a1');
      for (const s2 of [-0.12, 0.12]) piece(x + 0.5 + (along ? 0 : side + s2), 0.085, z + 0.5 + (along ? side + s2 : 0), along ? 1 : 0.035, 0.03, along ? 0.035 : 1, '#6f7278');
      for (let k = 0; k < 3; k++) { const o = -0.33 + k * 0.33; piece(x + 0.5 + (along ? o : side), 0.06, z + 0.5 + (along ? side : o), along ? 0.07 : 0.4, 0.03, along ? 0.4 : 0.07, '#7a5a45'); }
    }
    if (S.sig.has(i)) { // a signal post on the side of the track, red over green
      const along = ax !== 'z', px = x + 0.5 + (along ? 0 : -0.32), pz = z + 0.5 + (along ? -0.32 : 0);
      piece(px, 0.25, pz, 0.05, 0.5, 0.05, '#6f7a84'); piece(px, 0.55, pz, 0.12, 0.2, 0.08, '#3d3a3a');
      piece(px + (along ? 0 : 0.045), 0.6, pz + (along ? 0.045 : 0), 0.06, 0.05, 0.02, '#e9573f'); piece(px + (along ? 0 : 0.045), 0.52, pz + (along ? 0.045 : 0), 0.06, 0.05, 0.02, '#7fd17f');
    }
  }
  R.rails = m.mesh(); R.groups.world.add(R.rails);
}
const isStationTile = (S, t) => S.industries.some(ind => ind.station === t);

function buildTrees(S) {
  if (R.treeMeshes) R.treeMeshes.forEach(m => R.groups.world.remove(m));
  const N = S.N, list = [];
  for (let i = 0; i < N * N; i++) for (let k = 0; k < S.trees[i]; k++) {
    const x = i % N, z = (i / N) | 0;
    list.push({ x: x + 0.22 + hash(x, z, k) * 0.56, z: z + 0.22 + hash(x, z, k + 7) * 0.56, s: 0.75 + hash(x, z, k + 3) * 0.5, round: hash(x, z, k + 11) < 0.35, c: hash(x, z, k + 5) });
  }
  const pine = new THREE.ConeGeometry(0.2, 0.55, 6).translate(0, 0.42, 0), pine2 = new THREE.ConeGeometry(0.15, 0.36, 6).translate(0, 0.66, 0);
  const round = new THREE.DodecahedronGeometry(0.2, 0).translate(0, 0.4, 0), trunk = new THREE.CylinderGeometry(0.035, 0.05, 0.22, 5).translate(0, 0.11, 0);
  const pines = list.filter(t => !t.round), rounds = list.filter(t => t.round);
  const mk = (geo, arr, colors) => {
    const m = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ flatShading: true }), Math.max(1, arr.length));
    const o = new THREE.Object3D(), c = new THREE.Color();
    arr.forEach((t, k) => { o.position.set(t.x, 0, t.z); o.scale.setScalar(t.s); o.rotation.y = t.c * 6; o.updateMatrix(); m.setMatrixAt(k, o.matrix); m.setColorAt(k, c.set(colors[Math.floor(t.c * colors.length)])); });
    m.count = arr.length; m.castShadow = true; m.receiveShadow = true; R.groups.world.add(m); return m;
  };
  const greens = ['#6fa364', '#7fb069', '#5f9658', '#88b873'], light = ['#9ccc7a', '#a8d38a', '#b5d98c'];
  R.treeMeshes = [mk(pine, pines, greens), mk(pine2, pines, light), mk(round, rounds, ['#9cc979', '#8fbe6c', '#b0d48d']), mk(trunk, list, ['#8a6447', '#7a5a40'])];
}

/** How each kind of house is drawn: width and depth (×0.56 / ×0.5), roof (gable or flat), glass front. */
const HOUSE_LOOK = { dom: { w: 1, d: 1, gable: true }, blizniak: { w: 1.5, d: 1, gable: true, split: true }, szereg: { w: 1.62, d: 1.15, gable: true, split: true },
  blok: { w: 1.55, d: 1.6, flat: '#cfc6b8' }, wiezowiec: { w: 1.25, d: 1.25, flat: '#8c9aa6', glass: '#9fc3d6' } };
function buildHouses(S) {
  if (R.houseMeshes) R.houseMeshes.forEach(m => R.groups.world.remove(m));
  const N = S.N, hs = S.houses, n = Math.max(1, hs.length);
  const look = h => HOUSE_LOOK[h.kind] || HOUSE_LOOK.dom;
  const nStripes = Math.max(1, hs.reduce((t, h) => t + (look(h).flat ? h.floors : 0), 0));
  const lam = (o = {}) => new THREE.MeshLambertMaterial(Object.assign({ flatShading: true }, o));
  const body = new THREE.InstancedMesh(new THREE.BoxGeometry(0.56, 1, 0.5).translate(0, 0.5, 0), lam({ emissive: '#ffb45e', emissiveIntensity: 0 }), n);
  const roof = new THREE.InstancedMesh(gableGeo(0.66, 0.3, 0.6), lam({ side: THREE.DoubleSide }), n);
  const cap = new THREE.InstancedMesh(new THREE.BoxGeometry(0.6, 0.06, 0.54).translate(0, 0.03, 0), lam(), n);
  const chim = new THREE.InstancedMesh(new THREE.BoxGeometry(0.08, 0.2, 0.08).translate(0, 0.1, 0), lam({ color: '#b98a73' }), n);
  const door = new THREE.InstancedMesh(new THREE.BoxGeometry(0.12, 0.2, 0.02).translate(0, 0.1, 0), lam({ color: '#8c6a52' }), n);
  const wall = new THREE.InstancedMesh(new THREE.BoxGeometry(0.02, 1, 0.52).translate(0, 0.5, 0), lam(), n);
  const strip = new THREE.InstancedMesh(new THREE.BoxGeometry(0.5, 0.11, 0.51), lam({ color: '#6f95ad', emissive: '#ffcf7a', emissiveIntensity: 0 }), nStripes);
  // Windows on the small houses: about two in three lit at night, the rest dark.
  const nWin = Math.max(1, hs.reduce((t, h) => t + (look(h).flat ? 0 : h.floors * 6), 0));
  const winG = new THREE.BoxGeometry(0.1, 0.11, 0.02);
  const winLit = new THREE.InstancedMesh(winG, winMat(), nWin), winDark = new THREE.InstancedMesh(winG, lam({ color: '#8fb3c7' }), nWin);
  let wl = 0, wd = 0;
  const o = new THREE.Object3D(), c = new THREE.Color(), hide = new THREE.Matrix4().makeScale(0, 0, 0);
  let si = 0;
  hs.forEach((h, k) => {
    const L = look(h), x = h.i % N + 0.5, z = ((h.i / N) | 0) + 0.5, fh = L.flat ? 0.3 : 0.32, H = fh * h.floors + 0.06;
    let ry = h.rot * Math.PI / 2;
    if (h.door >= 0) { const dx = h.door % N + 0.5 - x, dz = ((h.door / N) | 0) + 0.5 - z; ry = Math.atan2(dx, dz); }
    o.position.set(x, 0, z); o.rotation.set(0, ry, 0); o.scale.set(L.w, H, L.d); o.updateMatrix(); body.setMatrixAt(k, o.matrix); body.setColorAt(k, c.set(L.glass || h.wall));
    if (L.gable) {
      o.scale.set(L.d, 1, L.w); o.position.set(x, H, z); o.rotation.set(0, ry + Math.PI / 2, 0); o.updateMatrix(); roof.setMatrixAt(k, o.matrix); roof.setColorAt(k, c.set(h.roof));
      cap.setMatrixAt(k, hide);
    } else {
      roof.setMatrixAt(k, hide); roof.setColorAt(k, c.set(h.roof));
      o.scale.set(L.w, 1, L.d); o.position.set(x, H, z); o.rotation.set(0, ry, 0); o.updateMatrix(); cap.setMatrixAt(k, o.matrix); cap.setColorAt(k, c.set(L.flat));
      for (let f = 0; f < h.floors; f++) { o.scale.set(L.w * 1.02, 1, L.d * 1.02); o.position.set(x, 0.06 + fh * f + fh * 0.55, z); o.updateMatrix(); strip.setMatrixAt(si, o.matrix); strip.setColorAt(si++, c.set(L.glass ? '#5f87a3' : '#7d9fb5')); }
    }
    // A twin or a terrace shows its party walls as darker stripes across the body.
    if (L.split) { o.scale.set(1, H, L.d); o.position.set(x, 0, z); o.rotation.set(0, ry + Math.PI / 2, 0); o.updateMatrix(); wall.setMatrixAt(k, o.matrix); wall.setColorAt(k, c.set(h.roof)); }
    else { wall.setMatrixAt(k, hide); wall.setColorAt(k, c.set('#fff')); }
    o.scale.set(1, 1, 1); o.rotation.set(0, ry, 0);
    if (L.gable && !L.split) { o.position.set(x + Math.cos(ry) * 0.15, H + 0.05, z - Math.sin(ry) * 0.15); o.updateMatrix(); chim.setMatrixAt(k, o.matrix); } else chim.setMatrixAt(k, hide);
    o.scale.set(L.flat ? 1.6 : 1, 1, 1); o.position.set(x + Math.sin(ry) * (0.252 * L.d), 0, z + Math.cos(ry) * (0.252 * L.d)); o.updateMatrix(); door.setMatrixAt(k, o.matrix);
    if (!L.flat) { // two windows a floor on each side; the door's floor keeps its door clear
      const cs = Math.cos(ry), sn = Math.sin(ry), hw = 0.28 * L.w, hd = 0.25 * L.d;
      for (let f = 0; f < h.floors; f++) {
        const y = fh * f + fh * 0.42;
        for (const [lx, lz, rot] of [[-0.17 * L.w, hd + 0.006, 0], [0.17 * L.w, hd + 0.006, 0], [-0.17 * L.w, -hd - 0.006, 0], [0.17 * L.w, -hd - 0.006, 0], [hw + 0.006, -0.1 * L.d, 1], [-hw - 0.006, 0.1 * L.d, 1]]) {
          o.position.set(x + lx * cs + lz * sn, y, z - lx * sn + lz * cs); o.rotation.set(0, ry + rot * Math.PI / 2, 0); o.scale.set(1, 1, 1); o.updateMatrix();
          if (hash(k * 7 + f, lx * 13 + lz * 29 + rot) < 0.66) winLit.setMatrixAt(wl++, o.matrix); else winDark.setMatrixAt(wd++, o.matrix);
        }
      }
    }
  });
  for (const m of [body, roof, cap, chim, door, wall]) { m.count = hs.length; m.castShadow = true; m.receiveShadow = true; R.groups.world.add(m); }
  strip.count = si; strip.receiveShadow = true; R.groups.world.add(strip);
  winLit.count = wl; winDark.count = wd; R.groups.world.add(winLit); R.groups.world.add(winDark);
  R.houseMeshes = [body, roof, cap, chim, door, wall, strip, winLit, winDark]; R.houseBody = body; R.houseStrip = strip;
}

/**
 * A plant's add-ons, each w×h tiles: a loading station (a platform under a canopy with a conveyor;
 * more bays and lamps as it is upgraded) or a store (silos for loose goods, a shed for the rest).
 */
function makeAttach(a, ind) {
  const g = new THREE.Group(), W = a.w, H = a.h, long = W > H;
  if (a.kind === 'station') {
    box(g, W - 0.1, 0.12, H - 0.1, '#d9cfc0', 0, 0, 0);
    const slots = ind.lst ? ind.lst.slots : 2, sp = ind.lst ? ind.lst.speed : 0;
    for (const s of [-0.45, 0.45]) for (const e of [-0.35, 0.35]) box(g, 0.05, 0.5, 0.05, '#6f7a84', long ? s * (W - 0.2) : e, 0.12, long ? e : s * (H - 0.2));
    box(g, W - 0.05, 0.05, H - 0.05, '#4f8fb3', 0, 0.62, 0);
    for (let k = 0; k < slots; k++) { const f = (k + 0.5) / slots - 0.5; box(g, long ? 0.26 : 0.5, 0.02, long ? 0.5 : 0.26, '#f2c14e', long ? f * (W - 0.3) : 0, 0.125, long ? 0 : f * (H - 0.3)); }
    add(g, new THREE.BoxGeometry(long ? W - 0.5 : 0.12, 0.05, long ? 0.12 : H - 0.5), '#3d3a3a', 0, 0.3, 0, long ? 0 : 0.25, 0, long ? 0.25 : 0);
    for (let k = 0; k < sp; k++) cyl(g, 0.05, 0.05, 0.04, 8, '#7fd17f', (long ? (k - 1) * 0.25 : 0), 0.68, (long ? 0 : (k - 1) * 0.25));
  } else if (a.kind === 'park') { // a car park: asphalt, white bays, two parked trucks
    box(g, 0.98, 0.04, 0.98, '#5b5f66', 0, 0, 0);
    for (const x of [-0.25, 0, 0.25]) box(g, 0.025, 0.01, 0.7, '#ffffff', x, 0.04, 0);
    for (const [x, col] of [[-0.125, '#e07a5f'], [0.125, '#4f8fb3']]) { box(g, 0.16, 0.14, 0.32, col, x, 0.05, 0.05); box(g, 0.16, 0.12, 0.12, '#e8e3d8', x, 0.05, -0.2); }
  } else if (a.kind === 'fuel') { // a garage's own fuel pump under a small canopy
    box(g, 0.98, 0.03, 0.98, '#d6d2ca', 0, 0, 0);
    for (const x of [-0.3, 0.3]) box(g, 0.05, 0.42, 0.05, '#e6e2d8', x, 0.03, 0);
    box(g, 0.75, 0.06, 0.5, '#ffffff', 0, 0.45, 0); box(g, 0.77, 0.03, 0.52, '#6f8fa8', 0, 0.51, 0);
    box(g, 0.12, 0.22, 0.1, '#e9573f', 0, 0.03, 0); box(g, 0.07, 0.05, 0.105, '#ffffff', 0, 0.16, 0);
  } else if (a.kind === 'repair') { // a repair shop: a shed with a lifted door and a car on a ramp
    box(g, 0.98, 0.03, 0.98, '#cfcac0', 0, 0, 0);
    box(g, 0.8, 0.45, 0.55, '#e3e7ea', 0, 0.03, -0.18); box(g, 0.86, 0.05, 0.6, '#6f8fa8', 0, 0.48, -0.18);
    box(g, 0.5, 0.3, 0.02, '#3d3a3a', 0, 0.03, 0.1); box(g, 0.5, 0.06, 0.03, '#f2c14e', 0, 0.36, 0.1);
    box(g, 0.2, 0.05, 0.36, '#9a8f80', 0.0, 0.03, 0.3); box(g, 0.16, 0.1, 0.26, '#4f8fb3', 0, 0.08, 0.3);
  } else if (a.kind === 'gate') { // a company gate: a booth and a striped barrier
    box(g, 0.98, 0.03, 0.98, '#c9c0ae', 0, 0, 0);
    box(g, 0.26, 0.34, 0.26, '#efe3cf', -0.3, 0.03, -0.3); box(g, 0.3, 0.05, 0.3, ind.def.roof || '#8a5a44', -0.3, 0.37, -0.3);
    box(g, 0.06, 0.28, 0.06, '#6f7a84', -0.3, 0.03, 0.1);
    for (let k = 0; k < 5; k++) box(g, 0.14, 0.05, 0.05, k % 2 ? '#222222' : '#f2c14e', -0.2 + k * 0.14, 0.27, 0.1);
    box(g, 0.06, 0.2, 0.06, '#6f7a84', 0.42, 0.03, 0.1);
  } else if (CARGO[ind.def.out] && CARGO[ind.def.out].bulk) {
    const col = CARGO[ind.def.out].color;
    for (let dz = 0; dz < H; dz++) for (let dx = 0; dx < W; dx++) {
      const x = dx - (W - 1) / 2, z = dz - (H - 1) / 2;
      cyl(g, 0.34, 0.34, 0.9, 14, '#e6e2d8', x, 0.49, z); cone(g, 0.36, 0.22, 14, ind.def.roof, x, 0.94, z);
      cyl(g, 0.345, 0.345, 0.06, 14, col, x, 0.3, z);
    }
  } else {
    box(g, W - 0.15, 0.42, H - 0.15, '#efe3cf', 0, 0.02, 0);
    // The ridge runs along the long side: a 1x2 store turns its roof, so its width and depth swap too.
    if (long || W === H) gable(g, W - 0.08, 0.22, H - 0.08, ind.def.roof, 0, 0.44, 0); else gable(g, H - 0.08, 0.22, W - 0.08, ind.def.roof, 0, 0.44, 0, Math.PI / 2);
    box(g, 0.3, 0.3, 0.02, '#9a8f80', 0, 0.02, (H - 0.15) / 2 + 0.01);
  }
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return g;
}
/** A wooden jetty over one water tile, pointing out along +z, with a little fishing boat tied up. */
function makePier() {
  const g = new THREE.Group();
  for (let k = 0; k < 5; k++) box(g, 0.34, 0.025, 0.17, k % 2 ? '#b88a5a' : '#a5784c', 0, 0.0, -0.4 + k * 0.19);
  for (const x of [-0.15, 0.15]) for (const z of [-0.1, 0.4]) box(g, 0.05, 0.2, 0.05, '#7a5a40', x, -0.17, z);
  const boat = new THREE.Group(); add(boat, wedgeGeo(0.18, 0.09, 0.42), '#f4efe6', 0, -0.1, 0, 0, 0, Math.PI);
  box(boat, 0.17, 0.02, 0.4, '#e07a5f', 0, -0.1, 0); box(boat, 0.1, 0.08, 0.1, '#4f8fb3', 0, -0.09, -0.05);
  boat.position.set(0.32, 0, 0.15); g.add(boat);
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return g;
}
function syncIndustries(S) {
  // Buildings pulled down: their models go.
  for (const [id, m] of R.indMeshes) if (!S.industries.includes(m.ind)) { R.groups.inds.remove(m.group); if (m.st) R.groups.inds.remove(m.st); R.indMeshes.delete(id); }
  for (const ind of S.industries) {
    const att = (ind.att || []).map(a => a.kind + a.tiles.join('.')).join('|') + (ind.lst ? 'L' + ind.lst.slots + ind.lst.speed : '');
    const key = ind.id + (ind.upgraded ? 'u' + ind.upgraded : '') + (ind.level ? 'l' + ind.level : '') + (ind.station >= 0 ? 's' + ind.station : '') + att + 'v' + (ind.var || 0) + 'x' + (ind.self || 0) + 'f' + (ind.fields || []).join('.');
    const old = R.indMeshes.get(ind.id);
    if (old && old.key === key) continue;
    if (old) { R.groups.inds.remove(old.group); if (old.st) R.groups.inds.remove(old.st); }
    const w = ind.w || 2, h = ind.h || 2, m = makeIndustry(ind.type, ind.def.busOnly ? ind.level : ind.upgraded, { w, h }, ind); m.key = key;
    m.group.position.set(ind.x + w / 2, 0, ind.z + h / 2); R.groups.inds.add(m.group);
    for (const a of ind.att || []) { const o = makeAttach(a, ind); o.position.set(a.x + a.w / 2 - ind.x - w / 2, 0, a.z + a.h / 2 - ind.z - h / 2); m.group.add(o); }
    for (const f of ind.fields || []) { const o = makeField(ind); o.position.set(f % S.N + 0.5 - ind.x - w / 2, 0, ((f / S.N) | 0) + 0.5 - ind.z - h / 2); m.group.add(o); }
    if (ind.pier >= 0) { const N = S.N, o = makePier(), px = ind.pier % N + 0.5, pz = ((ind.pier / N) | 0) + 0.5; o.position.set(px - ind.x - w / 2, 0, pz - ind.z - h / 2);
      const dx = px - (ind.x + w / 2), dz = pz - (ind.z + h / 2); o.rotation.y = Math.abs(dx) > Math.abs(dz) ? (dx > 0 ? Math.PI / 2 : -Math.PI / 2) : (dz > 0 ? 0 : Math.PI); m.group.add(o); }
    if (ind.station >= 0) {
      const st = makeIndustry('stacja').group, N = S.N, sx = ind.station % N, sz = (ind.station / N) | 0;
      st.position.set(sx + 0.5, 0, sz + 0.5);
      const horiz = S.rail[ind.station + 1] || S.rail[ind.station - 1]; st.rotation.y = horiz ? 0 : Math.PI / 2;
      R.groups.inds.add(st); m.st = st;
    }
    m.ind = ind; R.indMeshes.set(ind.id, m);
  }
}

// ---- Per-frame ---------------------------------------------------------------------------------------------
function updateCamera() {
  const v = R.view, cam = R.camera, aspect = R.canvasW / R.canvasH;
  v.az += (v.azTarget - v.az) * 0.18;
  cam.left = -v.zoom * aspect; cam.right = v.zoom * aspect; cam.top = v.zoom; cam.bottom = -v.zoom; cam.updateProjectionMatrix();
  const d = 80;
  cam.position.set(v.tx + Math.sin(v.az) * Math.cos(v.el) * d, Math.sin(v.el) * d, v.tz + Math.cos(v.az) * Math.cos(v.el) * d);
  cam.lookAt(v.tx, 0, v.tz);
}

/** Sky, sun and window light by the hour: soft pastel day, warm dusk, blue night. */
function lightFor(h) {
  const sun = Math.max(0, Math.sin((h - 5) / 15 * Math.PI)), dusk = Math.exp(-((h - 19.5) ** 2) / 1.5) + 0.6 * Math.exp(-((h - 5.8) ** 2) / 1.2);
  const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const night = h < 12 ? 1 - ss(4, 6, h) : ss(20, 22.5, h);
  return { sun, dusk: Math.min(1, dusk), night: night * tune.night_depth };
}
const SKY = { day: ['#bfe4f2', '#f8f1e4'], dusk: ['#e98f86', '#fbcf98'], night: ['#1c2747', '#3b4a6e'] };
function mixHex(a, b, t) { return '#' + new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString(); }

function applyLight(S) {
  const h = hourOf(S), L = lightFor(h), N = S.N;
  let top = mixHex(SKY.day[0], SKY.dusk[0], L.dusk), bot = mixHex(SKY.day[1], SKY.dusk[1], L.dusk);
  top = mixHex(top, SKY.night[0], L.night); bot = mixHex(bot, SKY.night[1], L.night);
  document.body.style.background = `linear-gradient(${top}, ${bot})`;
  R.hemi.intensity = 0.45 + 1.05 * (1 - L.night); R.hemi.color.set(mixHex(mixHex('#fff6ea', '#ffc9a8', L.dusk * 0.6), '#8ea6dc', L.night));
  R.sun.intensity = 0.15 + 1.95 * Math.max(L.sun, 0.55 * (1 - L.night)); R.sun.color.set(mixHex('#fff1dc', '#ff9a5c', L.dusk * 0.95));
  const a = (h - 6) / 12 * Math.PI;
  R.sun.position.set(N / 2 + Math.cos(a) * 40, 30 + Math.sin(Math.max(0.15, Math.sin(a))) * 30, N / 2 - 25);
  R.sun.target.position.set(N / 2, 0, N / 2);
  const sc = R.sun.shadow.camera; sc.left = -N * 0.6; sc.right = N * 0.6; sc.top = N * 0.6; sc.bottom = -N * 0.6; sc.far = 200; sc.updateProjectionMatrix();
  if (R.houseBody) R.houseBody.material.emissiveIntensity = 0; // walls stay dark: only windows light up
  if (R.houseStrip) R.houseStrip.material.emissiveIntensity = 0.9 * L.night;
  winMat().emissiveIntensity = 1.4 * Math.min(1, L.night / 0.5); winMat().color.set(L.night > 0.3 ? '#ffe2a0' : '#a7c7d9');
  const lit = Math.max(0, (L.night - 0.15) / 0.6); // lamps on from dusk
  R.beamMat.opacity = 0.42 * Math.min(1, lit);
  const tint = mixHex(mixHex('#ffffff', '#ffa56e', L.dusk * 0.5 * (1 - L.night)), '#5c70b8', L.night * 0.62);
  if (R.tintEl === undefined) R.tintEl = document.getElementById('tint'); if (R.tintEl && R.tintEl._c !== tint) { R.tintEl._c = tint; R.tintEl.style.background = tint; } R.headMat.color.set(lit > 0.1 ? '#fff3b0' : '#e6e2d8');
}

function setVehicleLoad(m, v) {
  const want = v.amt > 0.5 && m.slot && v.route.cargo !== 'workers' ? v.route.cargo : null;
  if (m.loadKind !== want) {
    if (m.load) m.group.remove(m.load);
    m.load = want ? makeLoad(want, m.slot.L, m.slot.W) : null; m.loadKind = want;
    if (m.load) { m.load.position.set(0, m.slot.y, m.slot.z); m.group.add(m.load); }
  }
  if (m.load) m.load.scale.setScalar(0.55 + 0.45 * Math.min(1, v.amt / (v.id ? vcapOf(S, v) : vcap(S, v.kind))));
}

/** Two narrow cones of light on the ground, from lamps half a gap apart, reaching len ahead. */
function twoBeams(half, len) {
  const one = x => { const g = new THREE.CircleGeometry(len, 6, -Math.PI / 2 - 0.16, 0.32).rotateX(-Math.PI / 2).translate(x, 0.045, 0); return g.toNonIndexed(); };
  const a = one(-half), b = one(half), pa = a.attributes.position.array, pb = b.attributes.position.array, all = new Float32Array(pa.length + pb.length);
  all.set(pa); all.set(pb, pa.length);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(all, 3)); return g;
}
/** Two lamps at a vehicle's front and the light they throw on the ground ahead (seen at night). */
function addLamps(g, kind) {
  g.updateMatrixWorld(true);
  const bb = new THREE.Box3().setFromObject(g), front = bb.max.z, hw = (bb.max.x - bb.min.x) * 0.3, y = kind === 'ship' ? 0.05 : 0.07;
  for (const x of kind === 'ship' ? [0] : [-hw, hw]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.035, 0.02), R.headMat); l.position.set(x, y, front); g.add(l); }
  const beam = new THREE.Mesh(kind === 'ship' ? R.beamGeo : twoBeams(Math.max(0.06, hw), 0.5), R.beamMat); beam.position.set(0, kind === 'ship' ? -0.15 : 0, front - 0.02); beam.renderOrder = 2; g.add(beam);
}
function syncVehicles(S) {
  const seen = new Set();
  for (const v of S.vehicles) {
    seen.add(v.id);
    let m = R.vehMeshes.get(v.id);
    if (m && m.kind !== v.kind) { R.groups.veh.remove(m.group); m = null; } // a warehouse truck changed box for another good
    if (!m) {
      m = makeVehicle(v.kind, v.rival ? RIVAL : COMPANY); m.kind = v.kind; R.groups.veh.add(m.group); m.rhd = v.hd;
      if (v.kind === 'train') { m.wagons = []; m.slot = null; m.group.scale.z = 0.78; }
      addLamps(m.group, v.kind);
      R.vehMeshes.set(v.id, m);
    }
    let d = v.hd - m.rhd; d = Math.atan2(Math.sin(d), Math.cos(d)); m.rhd += d * 0.35;
    m.group.position.set(v.x, v.state === 'drive' ? deckY(S, v.path, v.i, v.f) : 0, v.z); m.group.rotation.y = m.rhd;
    if (v.broken > 0 && !m.brk) { m.brk = cone(m.group, 0.09, 0.16, 3, '#e9573f', 0, 0.42, 0); }
    if (m.brk) m.brk.visible = v.broken > 0;
    if (v.kind === 'train') {
      // Two wagons to a tile, or the engine and one wagon: each car is half a tile long.
      const nw = trainWagons(v.wagons);
      while (m.wagons.length < nw) { const w = makeVehicle('wagon'); w.group.scale.z = 0.84; R.groups.veh.add(w.group); m.wagons.push(w); }
      m.wagons.forEach((w, k) => {
        if (k >= nw) { w.group.visible = false; return; }
        if (v.state === 'drive') { const q = posOn(S, v.path, v.i, v.f - 0.5 * (k + 1), 0); w.group.position.set(q.x, 0, q.z); w.group.rotation.y = q.hd; w.group.visible = true; }
        else { w.group.position.set(v.x - Math.sin(m.rhd) * 0.5 * (k + 1), 0, v.z - Math.cos(m.rhd) * 0.5 * (k + 1)); w.group.visible = k < 2; }
        const share = Math.min(1, v.amt / tune.wagon_cap - k);
        const fake = { amt: share > 0 ? tune.wagon_cap * share : 0, route: v.route, kind: 'train' };
        setVehicleLoad(w, fake);
      });
    } else setVehicleLoad(m, v);
  }
  for (const [id, m] of R.vehMeshes) if (!seen.has(id)) { R.groups.veh.remove(m.group); (m.wagons || []).forEach(w => R.groups.veh.remove(w.group)); R.vehMeshes.delete(id); }
  // Cars
  const o = new THREE.Object3D(), c = new THREE.Color(), n = Math.min(S.cars.length, 900);
  for (let k = 0; k < n; k++) {
    const car = S.cars[k]; if (car.rhd === undefined) car.rhd = car.hd;
    let d = car.hd - car.rhd; d = Math.atan2(Math.sin(d), Math.cos(d)); car.rhd += d * 0.35;
    o.position.set(car.x, deckY(S, car.path, car.i, car.f), car.z); o.rotation.set(0, car.rhd, 0); o.updateMatrix();
    R.carBody.setMatrixAt(k, o.matrix); R.carCab.setMatrixAt(k, o.matrix); R.carWheel.setMatrixAt(k, o.matrix); R.carBeam.setMatrixAt(k, o.matrix);
    R.carBody.setColorAt(k, c.set(car.color));
  }
  for (const m of [R.carBody, R.carCab, R.carWheel, R.carBeam]) { m.count = n; m.instanceMatrix.needsUpdate = true; }
  R.carBeam.visible = R.beamMat.opacity > 0.01;
  if (R.carBody.instanceColor) R.carBody.instanceColor.needsUpdate = true;
}

// ---- Forklifts on inner roads (only for the look) -----------------------------------------------------------
// Their own small random source: the look never touches the game's seeded rng().
let fSeed = 777; const frand = () => (fSeed = (fSeed * 1103515245 + 12345) % 2147483648) / 2147483648;
/** A small forklift: orange body, dark mast and forks, and a light-brown box it carries now and then. */
function makeForklift() {
  const g = new THREE.Group();
  box(g, 0.16, 0.08, 0.22, '#f2a23a', 0, 0.03, 0.02); box(g, 0.14, 0.07, 0.08, '#3d3a3a', 0, 0.11, 0.06);
  box(g, 0.02, 0.16, 0.02, '#c7c1b6', -0.06, 0.11, 0.1); box(g, 0.02, 0.16, 0.02, '#c7c1b6', 0.06, 0.11, 0.1); box(g, 0.15, 0.015, 0.015, '#c7c1b6', 0, 0.26, 0.1);
  box(g, 0.03, 0.22, 0.03, '#4a4440', -0.07, 0.03, -0.11); box(g, 0.03, 0.22, 0.03, '#4a4440', 0.07, 0.03, -0.11);
  box(g, 0.03, 0.01, 0.12, '#4a4440', -0.04, 0.04, -0.17); box(g, 0.03, 0.01, 0.12, '#4a4440', 0.04, 0.04, -0.17);
  const crate = new THREE.Group(); box(crate, 0.15, 0.12, 0.13, '#c9a06a', 0, 0, 0); box(crate, 0.155, 0.015, 0.135, '#a97f4c', 0, 0.06, 0);
  crate.position.set(0, 0.05, -0.18); g.add(crate);
  return { group: g, crate };
}
/** Forklifts drive along each inner road: one for fork_per_tiles tiles, up to 3, picking up and setting down boxes. */
function syncForklifts(S, dt) {
  R.forks = R.forks || [];
  if (R.forkDirty || R.forkN === undefined) {
    R.forkDirty = false; const N = S.N, seen = new Uint8Array(N * N), want = [];
    for (let i = 0; i < N * N; i++) {
      if (!S.priv[i] || seen[i]) continue;
      const comp = [i]; seen[i] = 1;
      for (let k = 0; k < comp.length; k++) { const c = comp[k], x = c % N, z = (c / N) | 0;
        for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const n = (z + dz) * N + x + dx; if (inMap(S, x + dx, z + dz) && S.priv[n] && !seen[n]) { seen[n] = 1; comp.push(n); } } }
      if (comp.length >= 2) for (let k = 0; k < Math.min(3, Math.ceil(comp.length / tune.fork_per_tiles)); k++) want.push(comp[Math.floor(frand() * comp.length)]);
    }
    while (R.forks.length > want.length) R.groups.veh.remove(R.forks.pop().m.group);
    want.forEach((t, k) => { let f = R.forks[k]; if (!f) { f = { m: makeForklift() }; R.groups.veh.add(f.m.group); R.forks[k] = f; }
      if (!S.priv[f.a]) { f.a = t; f.b = t; f.f = 1; f.load = frand() < 0.5; } });
    R.forkN = want.length;
  }
  const N = S.N;
  for (const f of R.forks) {
    if (!S.priv[f.a] || !S.priv[f.b]) { f.b = f.a; f.f = 1; }
    f.f += dt * tune.fork_speed;
    if (f.f >= 1) { // at a tile: maybe set down or pick up a box, then on to a neighbour (not straight back if it can help it)
      const x = f.b % N, z = (f.b / N) | 0, nb = [];
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const n = (z + dz) * N + x + dx; if (inMap(S, x + dx, z + dz) && S.priv[n]) nb.push(n); }
      const besideBuilding = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dz]) => inMap(S, x + dx, z + dz) && S.occ[(z + dz) * N + x + dx]);
      if (besideBuilding && frand() < 0.5 || nb.length <= 1) f.load = !f.load;
      const fwd = nb.filter(n => n !== f.a), pick = fwd.length ? fwd : nb;
      f.a = f.b; f.b = pick.length ? pick[Math.floor(frand() * pick.length)] : f.b; f.f = 0;
    }
    const ax = f.a % N + 0.5, az = ((f.a / N) | 0) + 0.5, bx = f.b % N + 0.5, bz = ((f.b / N) | 0) + 0.5, t = Math.min(1, f.f);
    const g = f.m.group; g.position.set(ax + (bx - ax) * t, 0.02, az + (bz - az) * t);
    if (f.a !== f.b) g.rotation.y = Math.atan2(ax - bx, az - bz); // forks to the front, where it is going
    f.m.crate.visible = !!f.load;
  }
}
function stepSmoke(S, dt) {
  for (const [, m] of R.indMeshes) {
    if (m.spin && m.ind.working > 0) m.spin.rotation[m.spinAxis] += dt * 2.2;
    if (!m.ind.working || !m.smoke.length) continue;
    m.acc = (m.acc || 0) + dt;
    if (m.acc > 0.35 && R.smoke.length < 380) {
      m.acc = 0;
      for (const p of m.smoke) R.smoke.push({ x: m.group.position.x + p.x + (hash(R.smoke.length, 1) - 0.5) * 0.05, y: p.y, z: m.group.position.z + p.z, age: 0, life: 2.6 });
    }
  }
  const o = new THREE.Object3D(); let k = 0;
  R.smoke = R.smoke.filter(p => (p.age += dt) < p.life);
  for (const p of R.smoke) {
    const t = p.age / p.life;
    o.position.set(p.x + t * 0.35, p.y + t * 0.9, p.z - t * 0.2); o.scale.setScalar(0.6 + t * 1.6 - (t > 0.75 ? (t - 0.75) * 6 : 0)); o.rotation.set(t * 2, t * 3, 0);
    o.updateMatrix(); R.smokeMesh.setMatrixAt(k++, o.matrix);
  }
  R.smokeMesh.count = k; R.smokeMesh.instanceMatrix.needsUpdate = true;
}

/** Route lines: each route's path as a dashed line in its cargo's colour. */
function syncRouteLines(S, selRoute) {
  const sig = S.routes.map(r => r.id + ':' + r.fwd.length).join(',') + '|' + (selRoute ? selRoute.id : '');
  if (sig === R.routeSig) return; R.routeSig = sig;
  if (R.routeLines) R.groups.ui.remove(R.routeLines);
  const g = new THREE.Group(), N = S.N;
  for (const r of S.routes) {
    const pts = r.fwd.map(t => new THREE.Vector3(t % N + 0.5, r.kind === 'train' ? 0.14 : 0.07, ((t / N) | 0) + 0.5));
    const geo = new THREE.BufferGeometry().setFromPoints(pts);
    const sel = r === selRoute, col = r.cargo === 'workers' ? '#f2a65a' : CARGO[r.cargo].color;
    const line = new THREE.Line(geo, new THREE.LineDashedMaterial({ color: col, dashSize: 0.3, gapSize: 0.2, transparent: true, opacity: sel ? 1 : 0.45 }));
    line.computeLineDistances(); g.add(line);
  }
  R.routeLines = g; R.groups.ui.add(g);
}

/** A square frame on the ground marking an industry: selected, pending source, or a valid target. */
function frameMesh(color) {
  const g = new THREE.Group(), m = { color, transparent: true, opacity: 0.9 };
  for (const [w, d, x, z] of [[2.2, 0.08, 0, -1.1], [2.2, 0.08, 0, 1.1], [0.08, 2.2, -1.1, 0], [0.08, 2.2, 1.1, 0]]) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, 0.05, d), new THREE.MeshBasicMaterial(m)); b.position.set(x, 0.06, z); g.add(b);
  }
  return g;
}
/**
 * The outline of a set of tiles, along tile edges only: a dashed line and a soft band, one segment for
 * each edge between a tile in the set and one outside it. inSet(x, z) says which tiles are in.
 */
function tileOutline(inSet, x0, z0, x1, z1, line, band, y = 0.09) {
  const seg = [], quad = [], w = 0.07, g = new THREE.Group();
  const edge = (ax, az, bx, bz) => {
    seg.push(ax, y, az, bx, y, bz);
    const dx = bx - ax, dz = bz - az, nx = -dz * w, nz = dx * w; // a thin strip either side of the edge
    quad.push(ax - nx, y - 0.02, az - nz, bx - nx, y - 0.02, bz - nz, bx + nx, y - 0.02, bz + nz, ax - nx, y - 0.02, az - nz, bx + nx, y - 0.02, bz + nz, ax + nx, y - 0.02, az + nz);
  };
  for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) {
    if (!inSet(x, z)) continue;
    if (!inSet(x, z - 1)) edge(x, z, x + 1, z);
    if (!inSet(x, z + 1)) edge(x, z + 1, x + 1, z + 1);
    if (!inSet(x - 1, z)) edge(x, z, x, z + 1);
    if (!inSet(x + 1, z)) edge(x + 1, z, x + 1, z + 1);
  }
  const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(seg, 3));
  const l = new THREE.LineSegments(lg, new THREE.LineDashedMaterial({ color: line, dashSize: 0.3, gapSize: 0.18 })); l.computeLineDistances(); g.add(l);
  const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(quad, 3));
  g.add(new THREE.Mesh(bg, new THREE.MeshBasicMaterial({ color: band, transparent: true, opacity: 0.45, depthWrite: false, side: THREE.DoubleSide })));
  return g;
}
/** Town borders: each town's tiles outlined along the tile edges, shown when the player turns them on. */
function syncBorders(S, on) {
  if (!R.borders) { R.borders = new THREE.Group(); R.bordersSig = ''; }
  if (R.borders.parent !== R.groups.ui) R.groups.ui.add(R.borders);
  R.borders.visible = !!on; if (!on) return;
  const sig = S.towns.map(T => T.cx + ',' + T.cz + ',' + T.radius).join('|'); if (sig === R.bordersSig) return; R.bordersSig = sig;
  while (R.borders.children.length) R.borders.remove(R.borders.children[0]);
  for (const T of S.towns) {
    const r = Math.ceil(T.radius + 3);
    R.borders.add(tileOutline((x, z) => inTown(T, x, z), T.cx - r, T.cz - r, T.cx + r, T.cz + r, T.main ? '#b4513f' : '#6a5acd', T.main ? '#e07a5f' : '#9d8fe0'));
  }
}
/** Small flags on the road tiles a route must pass through. */
function syncFlags(tiles, N) {
  if (!R.flags) { R.flags = new THREE.Group(); R.flagSig = ''; }
  if (R.flags.parent !== R.groups.ui) R.groups.ui.add(R.flags);
  const sig = tiles.join(','); if (sig === R.flagSig) return; R.flagSig = sig;
  while (R.flags.children.length) R.flags.remove(R.flags.children[0]);
  tiles.forEach((t, k) => {
    const g = new THREE.Group(); box(g, 0.03, 0.6, 0.03, '#3d3a3a', 0, 0, 0);
    box(g, 0.24, 0.16, 0.02, '#6a5acd', 0.13, 0.42, 0); cyl(g, 0.12, 0.12, 0.02, 14, '#6a5acd', 0, 0.02, 0);
    g.position.set(t % N + 0.5, 0, ((t / N) | 0) + 0.5); g.userData.k = k; R.flags.add(g);
  });
}
/** The square a warehouse's own trucks fetch from, outlined along tile edges. */
function syncRing(ind, R0) {
  if (!ind) { if (R.ring) R.ring.visible = false; return; }
  const w = ind.w || 2, h = ind.h || 2, key = [ind.x, ind.z, w, h, R0].join();
  if (!R.ring || R.ring.userData.key !== key) {
    if (R.ring) R.groups.ui.remove(R.ring);
    R.ring = tileOutline((x, z) => x >= ind.x - R0 && x < ind.x + w + R0 && z >= ind.z - R0 && z < ind.z + h + R0, ind.x - R0 - 1, ind.z - R0 - 1, ind.x + w + R0, ind.z + h + R0, '#c9663f', '#f08a5d', 0.08);
    R.ring.userData.key = key; R.groups.ui.add(R.ring);
  }
  R.ring.visible = true;
}
function syncFrames(list) {
  while (R.frames.length > list.length) R.groups.ui.remove(R.frames.pop());
  list.forEach((f, k) => {
    let m = R.frames[k];
    if (!m || m.userData.color !== f.color) { if (m) R.groups.ui.remove(m); m = frameMesh(f.color); m.userData.color = f.color; R.groups.ui.add(m); R.frames[k] = m; }
    const hx = f.size || (f.ind.w || 2) / 2, hz = f.size || (f.ind.h || 2) / 2, p = 1 + Math.sin(performance.now() / 250) * 0.03 * (f.pulse ? 1 : 0);
    m.position.set(f.ind.x + hx, 0, f.ind.z + hz); m.scale.set(hx * p, 1, hz * p);
  });
}

// ---- Roadworks, road building, traffic lights and roundabouts ----------------------------------------------
/** A barrier with cones and a little digger: roadworks, or the piece of road being laid now. */
function makeWorks(building) {
  const g = new THREE.Group();
  for (const [x, z, ry] of [[0, -0.36, 0], [0, 0.36, 0]]) { box(g, 0.6, 0.05, 0.05, '#ffffff', x, 0.14, z, ry); for (let k = 0; k < 3; k++) box(g, 0.1, 0.05, 0.055, '#e9573f', -0.2 + k * 0.2, 0.14, z, ry); for (const s of [-0.28, 0.28]) box(g, 0.03, 0.16, 0.03, '#6f7278', s, 0, z); }
  for (const [x, z] of [[-0.3, 0], [0.3, 0.05]]) { cone(g, 0.05, 0.14, 8, '#f08a5d', x, 0, z); cyl(g, 0.051, 0.051, 0.025, 8, '#ffffff', x, 0.07, z); }
  if (building) { box(g, 0.22, 0.1, 0.16, '#f2c14e', 0, 0.03, 0); cyl(g, 0.06, 0.06, 0.2, 10, '#6f7278', 0.13, 0.06, 0, Math.PI / 2); box(g, 0.1, 0.1, 0.12, '#f2c14e', -0.05, 0.13, 0); }
  else { box(g, 0.24, 0.1, 0.16, '#f2c14e', 0, 0.03, 0); add(g, new THREE.BoxGeometry(0.3, 0.035, 0.035), '#e0a83a', 0.14, 0.22, 0, 0, 0, 0.6); box(g, 0.08, 0.06, 0.1, '#6f7278', 0.27, 0.1, 0); }
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return g;
}
const LAMP = { red: new THREE.MeshBasicMaterial({ color: '#e9573f' }), green: new THREE.MeshBasicMaterial({ color: '#5fd16a' }) };
/** Traffic light: four poles, one at each way in, the lamp lit for the way that may go. */
function makeLight() {
  const g = new THREE.Group(), lamps = [];
  for (const [x, z, axis] of [[-0.42, 0.42, 0], [0.42, -0.42, 0], [-0.42, -0.42, 1], [0.42, 0.42, 1]]) {
    box(g, 0.035, 0.34, 0.035, '#4a4f57', x, 0, z); box(g, 0.12, 0.16, 0.12, '#3d3a3a', x, 0.32, z);
    const l = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 8), LAMP.red); l.position.set(x, 0.4, z); g.add(l); lamps.push({ m: l, axis });
  }
  return { group: g, lamps };
}
/**
 * A priority sign on a post at the right of a way into a crossing, facing the oncoming traffic:
 * give way (a white triangle point down, red rim) or priority road (a yellow diamond, white rim).
 * dir is the direction from the sign's tile to the crossing.
 */
function makeSign(kind, dir) {
  const g = new THREE.Group(), post = new THREE.Group();
  box(post, 0.025, 0.4, 0.025, '#8a9099', 0, 0, 0);
  if (kind === 'yield') {
    const tri = new THREE.Shape(); tri.moveTo(-0.13, 0.11); tri.lineTo(0.13, 0.11); tri.lineTo(0, -0.12); tri.closePath();
    const inner = new THREE.Shape(); inner.moveTo(-0.08, 0.08); inner.lineTo(0.08, 0.08); inner.lineTo(0, -0.06); inner.closePath();
    const m1 = new THREE.Mesh(new THREE.ShapeGeometry(tri), mat('#e9573f', { side: THREE.DoubleSide })); m1.position.set(0, 0.48, 0.016); post.add(m1);
    const m2 = new THREE.Mesh(new THREE.ShapeGeometry(inner), mat('#ffffff', { side: THREE.DoubleSide })); m2.position.set(0, 0.48, 0.02); post.add(m2);
  } else {
    const d1 = add(post, new THREE.BoxGeometry(0.17, 0.17, 0.02), '#ffffff', 0, 0.48, 0.015); d1.rotation.z = Math.PI / 4;
    const d2 = add(post, new THREE.BoxGeometry(0.11, 0.11, 0.025), '#f2c14e', 0, 0.48, 0.02); d2.rotation.z = Math.PI / 4;
  }
  // dir 0 +x, 1 +z, 2 -x, 3 -z: the crossing lies that way; the sign stands on the right near it, its face back down the road.
  const ang = [Math.PI / 2, 0, -Math.PI / 2, Math.PI][dir || 0];
  post.position.set(0.36, 0, 0.3); g.add(post); g.rotation.y = ang + Math.PI;
  return g;
}
/** Roundabout: a green island with a kerb in the middle of the crossing. */
function makeRoundabout() {
  const g = new THREE.Group();
  cyl(g, 0.2, 0.2, 0.05, 20, '#f3efe6', 0, 0.05, 0); cyl(g, 0.17, 0.17, 0.06, 20, '#9fcf7a', 0, 0.06, 0);
  cone(g, 0.08, 0.2, 6, '#6fa364', 0, 0.09, 0);
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.3, 0.33, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#fbf8f1' })); ring.position.y = 0.03; g.add(ring);
  return g;
}
function syncCtrl(S) {
  if (!R.ctrlG) { R.ctrlG = new THREE.Group(); R.groups.world.add(R.ctrlG); R.lights = []; R.ctrlSig = ''; }
  if (R.ctrlG.parent !== R.groups.world) R.groups.world.add(R.ctrlG);
  const N = S.N, fronts = buildFronts(S);
  const sig = S.works.map(w => w.tile).join(',') + '|' + fronts.join(',') + '|' + [...S.ctrl].map(([t, c]) => t + c.kind).join(',') + '|' + [...S.sign].map(([t, g]) => t + g.kind + g.dir).join(',');
  if (sig !== R.ctrlSig) {
    R.ctrlSig = sig; while (R.ctrlG.children.length) R.ctrlG.remove(R.ctrlG.children[0]); R.lights = [];
    const at = (o, t) => { o.position.set(t % N + 0.5, 0, ((t / N) | 0) + 0.5); R.ctrlG.add(o); return o; };
    for (const w of S.works) { const o = at(makeWorks(false), w.tile); if (S.road[w.tile + 1] || S.road[w.tile - 1]) o.rotation.y = Math.PI / 2; }
    for (const t of fronts) at(makeWorks(true), t);
    for (const [t, g] of S.sign) at(makeSign(g.kind, g.dir), t);
    for (const [t, c] of S.ctrl) {
      if (c.kind === 'round') at(makeRoundabout(), t);
      else { const L = makeLight(); at(L.group, t); R.lights.push({ L, c }); }
    }
  }
  for (const { L, c } of R.lights) for (const l of L.lamps) l.m.material = l.axis === c.phase ? LAMP.green : LAMP.red;
}

/** Draws the world. */
/** Bus stops on a street tile: a yellow sign and a glass shelter at the kerb, a bus bay marked on the road. */
function buildStops(S) {
  if (R.stopGroup) R.groups.world.remove(R.stopGroup);
  const G = R.stopGroup = new THREE.Group(), N = S.N; R.groups.world.add(G);
  const pick = typeof U !== 'undefined' && U.line ? U.line.stops : [];
  for (const s of S.stops) {
    const t = s.t, x = t % N, z = (t / N) | 0, alongX = (inMap(S, x + 1, z) && S.road[t + 1]) || (inMap(S, x - 1, z) && S.road[t - 1]);
    const g = new THREE.Group(); g.position.set(x + 0.5, 0, z + 0.5); g.rotation.y = alongX ? 0 : Math.PI / 2; G.add(g);
    // here the road runs along local x; the kerb is at local z +0.41
    box(g, 0.5, 0.012, 0.12, '#f2c14e', 0, 0.03, 0.24);
    box(g, 0.34, 0.02, 0.14, '#d6d2ca', 0, 0.0, 0.42);
    box(g, 0.3, 0.2, 0.015, '#cfe9f2', 0, 0.02, 0.48); for (const sx of [-0.15, 0.15]) box(g, 0.02, 0.22, 0.12, '#6f7278', sx, 0.02, 0.43);
    box(g, 0.36, 0.025, 0.16, '#2f4f57', 0, 0.24, 0.43); box(g, 0.24, 0.03, 0.05, '#8a6a4a', 0, 0.07, 0.46);
    const k = pick.indexOf(t);
    box(g, 0.02, 0.38, 0.02, '#3f3a36', 0.25, 0.02, 0.4); cyl(g, 0.07, 0.07, 0.02, 12, k >= 0 ? '#7fb069' : '#f2c14e', 0.25, 0.4, 0.4, Math.PI / 2);
    if (k >= 0) cone(g, 0.1, 0.25, 4, '#7fb069', 0, 0.55, 0.2);
  }
}
function render3D(S, dtReal) {
  fitCanvas();
  if (S.dirty.land) { buildGround(S); buildClouds(S); S.dirty.land = false; }
  if (S.dirty.roads) { buildRoads(S); S.dirty.roads = false; R.forkDirty = true; }
  if (S.dirty.rails) { buildRails(S); S.dirty.rails = false; }
  if (S.dirty.trees) { buildTrees(S); S.dirty.trees = false; }
  if (S.dirty.houses) { buildHouses(S); S.dirty.houses = false; }
  if (S.dirty.inds) { syncIndustries(S); S.dirty.inds = false; }
  if (S.dirty.stops) { buildStops(S); S.dirty.stops = false; }
  syncCtrl(S); syncVehicles(S); syncForklifts(S, typeof scene !== 'undefined' && scene !== 'play' ? 0 : dtReal * (S.speed || 1)); stepSmoke(S, dtReal); applyLight(S); updateCamera();
  const bob = Math.sin(performance.now() / 2200) * 0.04;
  if (R.cloudMeshes) R.cloudMeshes[0].position.y = bob; R.cloudFloor.position.y = -1.35 - bob;
  R.renderer.render(R.scene, R.camera);
}

/** Screen pixel of a world point, or null when behind or off screen. */
function project(x, y, z) {
  const v = new THREE.Vector3(x, y, z).project(R.camera);
  return { x: (v.x + 1) / 2 * R.canvasW, y: (1 - v.y) / 2 * R.canvasH, on: v.x > -1.1 && v.x < 1.1 && v.y > -1.1 && v.y < 1.1 };
}
/** Brings the camera and models' matrices up to date, so picking works between draws. */
function syncCam() {
  fitCanvas();
  if (S && S.dirty.inds) { syncIndustries(S); S.dirty.inds = false; }
  updateCamera(); R.camera.updateMatrixWorld(); R.scene.updateMatrixWorld();
}
/** The tile under a screen pixel. */
function pickTile(S, px, py) {
  syncCam();
  const ndc = new THREE.Vector2(px / R.canvasW * 2 - 1, -(py / R.canvasH) * 2 + 1);
  R.ray.setFromCamera(ndc, R.camera); const hit = new THREE.Vector3();
  if (!R.ray.ray.intersectPlane(R.plane, hit)) return -1;
  const x = Math.floor(hit.x), z = Math.floor(hit.z);
  return inMap(S, x, z) ? z * S.N + x : -1;
}
/** The industry whose model is under a screen pixel, or null. */
function pickIndustry(px, py) {
  syncCam();
  const ndc = new THREE.Vector2(px / R.canvasW * 2 - 1, -(py / R.canvasH) * 2 + 1);
  R.ray.setFromCamera(ndc, R.camera);
  const hits = R.ray.intersectObjects(R.groups.inds.children, true);
  for (const h of hits) {
    let o = h.object; while (o && o.parent !== R.groups.inds) o = o.parent;
    for (const [, m] of R.indMeshes) if (m.group === o || m.st === o) return m.ind;
  }
  return null;
}
/** Pans the camera by screen pixels, along the ground. */
function panBy(dx, dy) {
  const v = R.view, k = v.zoom * 2 / R.canvasH;
  const ca = Math.cos(v.az), sa = Math.sin(v.az);
  // screen right = (cos az, -sin az) in xz; screen up (into the screen) = (-sin az, -cos az) scaled by 1/sin(el)
  v.tx -= (dx * ca) * k; v.tz -= (-dx * sa) * k;
  v.tx -= (dy * sa) * k / Math.sin(v.el); v.tz -= (dy * ca) * k / Math.sin(v.el);
}

// ---- The figures lineup ---------------------------------------------------------------------------------------
/** Builds a showroom of every building, vehicle and load, each with its name, for the outline check. */
function buildFigures() {
  const scene = new THREE.Scene(), labels = [];
  scene.add(new THREE.HemisphereLight('#fff6ea', '#a9c3a0', 1.3));
  const sun = new THREE.DirectionalLight('#fff1dc', 1.6); sun.position.set(20, 30, 10); scene.add(sun);
  const types = Object.keys(INDUSTRY), cols = 8;
  types.forEach((t, k) => {
    const m = makeIndustry(t, t === 'ruda'); const x = (k % cols) * 2.95, z = Math.floor(k / cols) * 3.2;
    m.group.position.set(x, 0, z); scene.add(m.group); labels.push({ text: t === 'ruda' ? 'Kopalnia żelaza + zsyp' : INDUSTRY[t].name.replace(' (miasto)', ''), x, y: 0, z: z + 1.15 });
  });
  const vk = ['truck', 'truckc', 'bigtruck', 'bigtruckc', 'tir', 'tirc', 'van', 'bus', 'train', 'wagon', 'ship', 'car'], vn = { ship: 'Statek', truck: 'Otwarta', truckc: 'Zamknięta', bigtruckc: 'Duża zamknięta', bigtruck: 'Duża otwarta', tir: 'TIR otwarty', tirc: 'TIR zamknięty', van: 'Furgonetka', bus: 'Autobus', train: 'Lokomotywa', wagon: 'Wagon', car: 'Auto osobowe' };
  const VZ = Math.ceil((types.length + 7) / cols) * 3.2;
  const fake = { def: INDUSTRY.kopalnia, lst: { slots: 3, speed: 2 } }, fake2 = { def: INDUSTRY.meblarnia };
  const sg = new THREE.Group(); [['yield', -0.3], ['prio', 0.3]].forEach(([k, x]) => { const o = makeSign(k, 3); o.position.x = x; sg.add(o); });
  const extras = [['Roboty drogowe', makeWorks(false)], ['Światła', makeLight().group], ['Rondo', makeRoundabout()], ['Znaki', sg],
    ['Pomost', makePier()], ['Stacja załadunkowa', makeAttach({ kind: 'station', w: 2, h: 1 }, fake)], ['Silos przyzakładowy', makeAttach({ kind: 'yard', w: 2, h: 1 }, fake)], ['Magazyn przyzakładowy', makeAttach({ kind: 'yard', w: 2, h: 2 }, fake2)]];
  extras.forEach(([text, g2], j) => {
    const k = types.length + j, x = (k % cols) * 2.95, z = Math.floor(k / cols) * 3.2;
    const pad = new THREE.Mesh(new THREE.BoxGeometry(1, 0.03, 1), mat('#d6d2ca')); pad.position.set(x, 0.015, z); scene.add(pad);
    g2.scale.setScalar(j >= 5 ? 1 : 1.8); g2.position.set(x, 0, z); scene.add(g2); labels.push({ text, x, y: 0, z: z + 1.15 });
  });
  vk.forEach((k, j) => {
    const m = makeVehicle(k); m.group.scale.setScalar(2.2); m.group.rotation.y = Math.PI / 2;
    const x = j * 2.6, z = VZ; m.group.position.set(x, 0, z); scene.add(m.group);
    if (m.slot && k !== 'van') { const l = makeLoad(k === 'wagon' ? 'drewno' : k === 'bigtruck' ? 'stal' : 'deski', m.slot.L, m.slot.W); l.position.set(0, m.slot.y, m.slot.z); m.group.add(l); }
    labels.push({ text: vn[k], x, y: 0, z: z + 0.55 });
  });
  const loads = Object.keys(CARGO).filter(c => c !== 'workers');
  loads.forEach((c, j) => {
    const l = makeLoad(c, 0.4, 0.22); l.scale.setScalar(2.6); l.rotation.y = Math.PI / 2; const x = (j % 8) * 2.9 + 0.3, z = VZ + 2.2 + Math.floor(j / 8) * 2.0;
    l.position.set(x, 0, z); scene.add(l); labels.push({ text: CARGO[c].name, x, y: 0, z: z + 0.6 });
  });
  const cam = new THREE.OrthographicCamera(-20, 20, 12, -12, 0.1, 400);
  const zMax = Math.max(...labels.map(l => l.z));
  return { scene, cam, labels, center: new THREE.Vector3(10.3, 0, zMax / 2 - 0.6), span: zMax + 2 };
}
function renderFigures(F) {
  fitCanvas();
  const aspect = R.canvasW / R.canvasH, zoom = Math.max(F.span * 0.31, 15.4 / aspect), c = F.center;
  F.cam.left = -zoom * aspect; F.cam.right = zoom * aspect; F.cam.top = zoom; F.cam.bottom = -zoom; F.cam.updateProjectionMatrix();
  F.cam.position.set(c.x, 34, c.z + 48); F.cam.lookAt(c.x, 0, c.z);
  document.body.style.background = 'linear-gradient(#bfe4f2, #f8f1e4)';
  R.renderer.render(F.scene, F.cam);
  return F.labels.map(l => { const v = new THREE.Vector3(l.x, l.y, l.z).project(F.cam); return { text: l.text, x: (v.x + 1) / 2 * R.canvasW, y: (1 - v.y) / 2 * R.canvasH }; });
}
