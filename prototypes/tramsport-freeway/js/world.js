// PROTOTYPE - NOT FOR PRODUCTION
// Question: Czy wyznaczanie tras i usuwanie korków w rosnącym mieście przez 15–20 minut jest satysfakcjonujące, a drzewko inwestycji ciągle daje następną rzecz do odblokowania?
// Date: 2026-12-08
// The simulation: map generation, road and rail paths, vehicles and traffic, industries,
// the town that grows, money, goals. Runs on the fixed step; reads tune.* live; rng() only.
'use strict';

const T_CLOUD = 0, T_GRASS = 1, T_SAND = 2, T_WATER = 3; // T_CLOUD: land still under the clouds
const W_RIVER = 1, W_LAKE = 2, W_SEA = 3; // what water a tile is (S.wplan)
const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]]; // +x, +z, -x, -z

// ---------------------------------------------------------------------------------------------
// Noise
function makeNoise(N, cell) {
  const g = Math.ceil(N / cell) + 2, lat = new Float32Array(g * g);
  for (let i = 0; i < lat.length; i++) lat[i] = rng();
  const sm = t => t * t * (3 - 2 * t);
  return (x, z) => {
    const fx = x / cell, fz = z / cell, ix = Math.floor(fx), iz = Math.floor(fz);
    const tx = sm(fx - ix), tz = sm(fz - iz);
    const a = lat[iz * g + ix], b = lat[iz * g + ix + 1], c = lat[(iz + 1) * g + ix], d = lat[(iz + 1) * g + ix + 1];
    return (a + (b - a) * tx) * (1 - tz) + (c + (d - c) * tx) * tz;
  };
}

// ---------------------------------------------------------------------------------------------
// Binary heap for A*
class Heap {
  constructor() { this.k = []; this.p = []; }
  push(item, pri) {
    const k = this.k, p = this.p; let i = k.length; k.push(item); p.push(pri);
    while (i > 0) { const j = (i - 1) >> 1; if (p[j] <= p[i]) break; [k[i], k[j]] = [k[j], k[i]]; [p[i], p[j]] = [p[j], p[i]]; i = j; }
  }
  pop() {
    const k = this.k, p = this.p, top = k[0], lk = k.pop(), lp = p.pop();
    if (k.length) {
      k[0] = lk; p[0] = lp; let i = 0;
      for (;;) {
        const l = 2 * i + 1, r = l + 1; let m = i;
        if (l < k.length && p[l] < p[m]) m = l; if (r < k.length && p[r] < p[m]) m = r;
        if (m === i) break; [k[i], k[m]] = [k[m], k[i]]; [p[i], p[m]] = [p[m], p[i]]; i = m;
      }
    }
    return top;
  }
  get size() { return this.k.length; }
}

/** A* over the grid. cost(tile) returns the step cost or Infinity; goal(tile) ends the search. */
function astar(S, start, goalTile, cost, goalFn) {
  // A viaduct tile holds two ways that never meet (the road over, the motorway under): it is
  // searched as two nodes, one for each direction of travel, and nothing turns on it.
  const N = S.N, NN = N * N, L = S.viaCount ? 2 : 1, gx = goalTile % N, gz = (goalTile / N) | 0;
  const g = new Float32Array(NN * L).fill(Infinity), from = new Int32Array(NN * L).fill(-1);
  const h = new Heap(); g[start] = 0; h.push(start, 0);
  const isGoal = goalFn || (t => t === goalTile);
  while (h.size) {
    const k = h.pop(), t = k >= NN ? k - NN : k;
    if (isGoal(t)) {
      const path = [t]; let c = k; while (c !== start) { c = from[c]; path.push(c >= NN ? c - NN : c); }
      return path.reverse();
    }
    const x = t % N, z = (t / N) | 0, onVia = S.via[t] && from[k] >= 0;
    for (const [dx, dz] of DIRS) {
      if (onVia && (dx ? 1 : 2) !== (k >= NN ? 2 : 1)) continue; // straight on across a viaduct
      const nx = x + dx, nz = z + dz; if (nx < 0 || nz < 0 || nx >= N || nz >= N) continue;
      const n = nz * N + nx, c = (n === goalTile || (goalFn && goalFn(n))) ? 1 : cost(n, t);
      if (c === Infinity) continue;
      const nk = S.via[n] && dz ? n + NN : n, ng = g[k] + c;
      if (ng < g[nk]) { g[nk] = ng; from[nk] = k; h.push(nk, ng + (goalFn ? 0 : Math.abs(nx - gx) + Math.abs(nz - gz))); }
    }
  }
  return null;
}

// ---------------------------------------------------------------------------------------------
// World creation

/** Names the starting town can get; one is drawn for each new map. */
const TOWN_NAMES = ['Brzozowa Dolina', 'Słoneczna Polana', 'Zielony Gród', 'Lipowa Wola', 'Kamienny Bród', 'Wierzbowe Pole', 'Dębowy Jar', 'Złota Łąka', 'Jasna Góra Mała', 'Modra Rzeka'];
/** Builds a fresh map from the current seed: a patch of land in a sea of clouds that grows. */
function newWorld() {
  const N = tune.map_size, S = {
    sim: false, loan: 0, hist: [], fuelPrice: 1, contracts: [], rival: null, contractIn: 0, stops: [], stopT: new Uint8Array(tune.map_size * tune.map_size), stopRoad: new Set(),
    N, tile: new Uint8Array(N * N), trees: new Uint8Array(N * N), road: new Uint8Array(N * N),
    rail: new Uint8Array(N * N), occ: new Int32Array(N * N), house: new Int32Array(N * N),
    plan: new Uint8Array(N * N), block: new Uint8Array(N * N), jam: new Float32Array(N * N),
    priv: new Uint8Array(N * N), dens: new Float32Array(N * N), densIn: 0, sign: new Map(),
    wplan: new Uint8Array(N * N), island: new Uint8Array(N * N), hwy: new Uint8Array(N * N), ramp: new Uint8Array(N * N),
    bridge: new Uint8Array(N * N), via: new Uint8Array(N * N), viaCount: 0, sig: new Set(), loop: new Uint8Array(N * N), rres: new Map(), ramps: [], lightIn: 0,
    builds: [], works: [], ctrl: new Map(), workIn: tune.roadwork_every, instant: true,
    landV: new Float32Array(N * N), treePlan: new Uint8Array(N * N), landR: tune.land_start,
    industries: [], houses: [], routes: [], vehicles: [], cars: [], towns: [],
    money: tune.start_money, time: 0, day: 1, lastHour: -1, speed: 1,
    tech: {}, goalIdx: 0, delivered: {}, made: {}, today: { inc: 0, exp: 0, by: {} },
    yesterday: null, dailyGoal: tune.daily_goal_base, dailyDone: false,
    town: { cx: N >> 1, cz: N >> 1, radius: 9, growth: 0, pop: 0, name: TOWN_NAMES[Math.floor(rng() * TOWN_NAMES.length)], main: true, maxR: N * 0.45, tier: 2, got: {}, met: false, last: {} },
    pathCache: new Map(), junction: new Map(), crossBusy: new Set(), pop: 0, spawnIn: 0,
    floaters: [], toasts: [], sfx: [], dirty: { roads: true, rails: true, houses: true, trees: true, inds: true, land: true },
    nextId: 1, unlocks: 0, won: false, valuePeak: 0, carAcc: 0,
  };
  S.towns.push(S.town);
  for (const t of TECH) if (t.owned) S.tech[t.id] = true;
  const c = N / 2, nA = makeNoise(N, 11), nB = makeNoise(N, 4), nF = makeNoise(N, 6), nL = makeNoise(N, 7), nI = makeNoise(N, 5);
  // Where land comes out of the clouds: a noisy distance from the centre; land is everything
  // under the current radius that joins the centre. The edge of the world stays cloud.
  for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) {
    const i = z * N + x, edge = Math.min(x, z, N - 1 - x, N - 1 - z);
    S.landV[i] = edge < 3 ? 1e6 : Math.hypot(x + 0.5 - c, z + 0.5 - c) + (nA(x, z) - 0.5) * 16 + (nB(x, z) - 0.5) * 5;
    const f = nF(x + 31, z + 17);
    S.treePlan[i] = f > 0.63 ? 1 + Math.floor(rng() * 3) : rng() < 0.025 ? 1 : 0;
    // Water: the sea past the coast (with islands in it) and lakes inland, away from the town.
    const dc = Math.hypot(x + 0.5 - c, z + 0.5 - c);
    if (S.landV[i] > tune.coast_r) { if (nI(x + 7, z + 3) > 1 - tune.island_chance && S.landV[i] < tune.land_max - 3) S.island[i] = 1; else S.wplan[i] = W_SEA; }
    else if (dc > 13 && nL(x + 51, z + 9) > 1 - tune.lake_chance) S.wplan[i] = W_LAKE;
  }
  for (let k = 0; k < tune.river_count; k++) makeRiver(S, k);
  for (let i = 0; i < N * N; i++) if (S.wplan[i]) S.treePlan[i] = 0;
  revealLand(S);
  buildTown(S);
  const mk = placeIndustry(S, 'rynek', 0, 0, { at: [S.town.cx + 1, S.town.cz + 1] }); mk.town = S.town; mk.def = Object.assign({}, INDUSTRY.rynek, { name: 'Centrum ' + S.town.name });
  placeIndustry(S, 'las', tune.town_reserve + 1, tune.town_reserve + 6, { forest: true });
  placeIndustry(S, 'tartak', tune.town_reserve, tune.town_reserve + 5);
  placeIndustry(S, 'farma', tune.town_reserve + 1, tune.town_reserve + 7);
  placeIndustry(S, 'mlyn', tune.town_reserve, tune.town_reserve + 6);
  fillHouses(S, 0.6, S.town);
  S.lastHour = Math.floor(tune.start_hour);
  S.spawnIn = tune.spawn_every * (0.6 + rng() * 0.8);
  S.instant = false; // from here on the game's own roads are built piece by piece
  return S;
}

/**
 * Draws a river, one tile wide, right across the map: a gentle wave that passes the town centre at
 * 13 tiles or more, flowing into the sea or a lake where it meets one. Kept 4-connected.
 */
function makeRiver(S, k) {
  const N = S.N, c = N / 2, a = rng() * Math.PI, dx = Math.cos(a), dz = Math.sin(a), px = -dz, pz = dx;
  const side = (k % 2 ? -1 : 1) * (rng() < 0.5 ? 1 : -1), off = side * (14 + rng() * 5 + k * 9);
  const f1 = 0.05 + rng() * 0.05, f2 = 0.13 + rng() * 0.08, p1 = rng() * 6, p2 = rng() * 6;
  let last = -1;
  for (let s = -N; s <= N; s += 0.35) {
    const o = off + 2.6 * Math.sin(s * f1 + p1) + 1.2 * Math.sin(s * f2 + p2);
    const x = Math.floor(c + dx * s + px * o), z = Math.floor(c + dz * s + pz * o);
    if (!inMap(S, x, z)) { last = -1; continue; }
    const t = z * N + x; if (t === last) continue;
    if (last >= 0) { const lx = last % N, lz = (last / N) | 0; if (lx !== x && lz !== z) mark(S, lz * N + x); }
    mark(S, t); last = t;
  }
  function mark(S, t) { if (S.wplan[t] !== W_SEA) { S.wplan[t] = W_RIVER; S.island[t] = 0; } }
}
/** Lifts land out of the clouds up to the current radius, joined to the centre. Returns tiles added. */
function revealLand(S) {
  const N = S.N, start = (N >> 1) * N + (N >> 1), seen = new Uint8Array(N * N), q = [start];
  seen[start] = 1; let added = 0;
  while (q.length) {
    const t = q.pop(), x = t % N, z = (t / N) | 0;
    if (S.tile[t] === T_CLOUD) {
      if (S.wplan[t]) S.tile[t] = T_WATER;
      else { S.tile[t] = DIRS.some(([dx, dz]) => inMap(S, x + dx, z + dz) && S.wplan[(z + dz) * N + x + dx] === W_SEA) ? T_SAND : T_GRASS; S.trees[t] = S.tile[t] === T_GRASS ? S.treePlan[t] : 0; }
      added++;
    }
    for (const [dx, dz] of DIRS) {
      const n = (z + dz) * N + x + dx; if (!inMap(S, x + dx, z + dz) || seen[n]) continue;
      if (S.tile[n] !== T_CLOUD || S.landV[n] < S.landR) { seen[n] = 1; q.push(n); }
    }
  }
  if (added) S.dirty.land = S.dirty.trees = true;
  return added;
}
/** The clouds draw back by some tiles. */
function growLand(S, by) {
  if (S.landR >= tune.land_max) return 0;
  S.landR = Math.min(tune.land_max, S.landR + by);
  const n = revealLand(S);
  if (n > 0) discoverVillage(S);
  return n;
}
/**
 * Sometimes the clouds reveal a village no road leads to: on land just uncovered (an island too),
 * far from every town. The player reaches it with a new road, or by ship from a port.
 */
function discoverVillage(S) {
  if (S.towns.length > tune.discover_max || rng() >= tune.discover_chance) return null;
  const N = S.N;
  for (let k = 0; k < 2500; k++) {
    const x = 2 + Math.floor(rng() * (N - 4)), z = 2 + Math.floor(rng() * (N - 4)), i = z * N + x;
    if (S.tile[i] === T_CLOUD || isWater(S, i) || S.landV[i] < S.landR - tune.land_per_day - 3) continue;
    if (S.towns.some(T => Math.hypot(T.cx - x, T.cz - z) < tune.discover_gap + (T.main ? T.radius : T.radius * 0.5))) continue;
    if (S.industries.some(o => Math.hypot(o.x - x, o.z - z) < 4)) continue;
    const hub = placeIndustry(S, 'osiedle', 0, 0, { at: [x, z], size: [2, 2], noRoad: true });
    if (!hub) continue;
    const T = foundVillage(S, hub); T.found = true; T.island = !!S.island[i];
    S.toasts.push({ text: `Za chmurami odkryto wieś ${T.name}! Nie prowadzi do niej żadna droga: zbuduj ją${T.island ? ' (to wyspa: dopłyń statkiem z portu)' : ' albo dopłyń statkiem z portu'}.` });
    S.sfx.push('discover'); S.discovered = T;
    return T;
  }
  return null;
}

/** How far from the centre new plants may go: the land out of the clouds, short of the coast. */
const landReach = S => Math.min(S.landR, tune.coast_r + 4) - 2;
const inMap = (S, x, z) => x >= 0 && z >= 0 && x < S.N && z < S.N;
const free = (S, i) => S.tile[i] !== T_CLOUD && S.tile[i] !== T_WATER && !S.road[i] && !S.plan[i] && !S.priv[i] && !S.rail[i] && !S.occ[i] && !S.house[i] && !S.stopT[i];
const isWater = (S, i) => S.tile[i] === T_WATER;
/** A plain street tile: a road that is not motorway, junction or bridge (doors and houses use these). */
const street = (S, i) => !!S.road[i] && !S.hwy[i] && !S.ramp[i] && !S.bridge[i];
/** Motorway tile at an end of its line: the one way on and off besides the junctions. */
function hwyEnd(S, t) {
  const N = S.N, x = t % N, z = (t / N) | 0; let d = 0;
  for (const [dx, dz] of DIRS) if (inMap(S, x + dx, z + dz) && S.hwy[(z + dz) * N + x + dx]) d++;
  return d <= 1;
}
/**
 * Whether two neighbouring road tiles join: a bridge only along its span; a motorway joins other
 * roads only at its two ends and through junction tiles.
 */
function link(S, a, b) {
  if (!S.road[a] || !S.road[b]) return false;
  const ax = Math.abs(b - a) === 1 ? 1 : 2;
  if ((S.bridge[a] && S.bridge[a] !== ax) || (S.bridge[b] && S.bridge[b] !== ax)) return false;
  if (S.via[a] || S.via[b]) { // a viaduct: the road over it joins along its span, the motorway under it along the motorway
    for (const [p, q] of [[a, b], [b, a]]) if (S.via[p]) {
      if (S.via[p] === ax) { if (S.hwy[q] && S.via[q] !== ax) return false; }
      else if (!S.hwy[q] || (S.via[q] && S.via[q] === ax)) return false;
    }
    return true;
  }
  if (S.hwy[a] !== S.hwy[b]) { const h = S.hwy[a] ? a : b, o = h === a ? b : a; if (!S.ramp[o] && !hwyEnd(S, h)) return false; }
  return true;
}
/** Roads joined to a tile: 3 or 4 make a crossing. */
function roadDegree(S, t) {
  if (S.via[t]) return 2; // a viaduct is never a crossing
  const N = S.N, x = t % N, z = (t / N) | 0; let d = 0;
  for (const [dx, dz] of DIRS) if (inMap(S, x + dx, z + dz) && link(S, t, (z + dz) * N + x + dx)) d++;
  return d;
}
function setRoad(S, i) { S.road[i] = 1; S.plan[i] = 0; S.trees[i] = 0; S.dirty.roads = S.dirty.trees = true; S.pathCache.clear(); }
/** Bridge axis for a water tile on a line of tiles: 1 along x, 2 along z. */
const spanAxis = (a, b) => Math.abs(b - a) === 1 ? 1 : 2;

// ---- Roads the game plans: built one piece at a time ------------------------------------------------
/**
 * Plans a road along tiles (in building order). While the world is being made it appears at once;
 * later each piece takes road_build_min to road_build_max game-seconds, one after another along the line.
 * Water on the line becomes a bridge.
 */
function planRoad(S, tiles, ind, town) {
  tiles.forEach((t, k) => { if (isWater(S, t)) S.bridge[t] = spanAxis(t, tiles[k ? k - 1 : k + 1] !== undefined ? tiles[k ? k - 1 : k + 1] : t + 1); });
  const fresh = tiles.filter(t => !S.road[t]);
  if (S.instant) { for (const t of fresh) setRoad(S, t); return; }
  const todo = fresh.filter(t => !S.plan[t]);
  if (!todo.length) return;
  for (const t of todo) { S.plan[t] = 1; S.trees[t] = 0; }
  S.builds.push({ tiles: todo, k: 0, t: 0, ind: ind || null, town: town || null });
  S.dirty.roads = S.dirty.trees = true;
}
/** Advances every planned road by dt: each line lays its next piece when the time is up. */
function stepBuilds(S, dt) {
  for (const b of S.builds) {
    while (b.k < b.tiles.length && S.road[b.tiles[b.k]]) b.k++; // the player may have built it already
    if (b.k >= b.tiles.length) continue;
    b.t += dt;
    if (b.need === undefined) b.need = tune.road_build_min + rng() * Math.max(0, tune.road_build_max - tune.road_build_min);
    if (b.t >= b.need) { b.t = 0; b.need = undefined; setRoad(S, b.tiles[b.k]); b.k++; }
  }
  const before = S.builds.length;
  S.builds = S.builds.filter(b => b.k < b.tiles.length);
  if (S.builds.length !== before) S.dirty.roads = true;
}
/** The tile each planned road is working on now. */
const buildFronts = S => S.builds.map(b => b.tiles[b.k]).filter(t => t !== undefined);
/** Pieces still to build on the road to a building, or 0. */
const roadLeft = (S, ind) => S.builds.filter(b => b.ind === ind).reduce((n, b) => n + b.tiles.length - b.k, 0);

// ---- Roads the player builds, and roundabouts ------------------------------------------------------------
/**
 * The way a bridge piece over water would span: along the stroke it is painted in (prev → t), else
 * towards the road or bridge it continues. Null when it would bend: bridges are straight.
 */
function bridgeAxis(S, t, prev) {
  const N = S.N;
  if (prev >= 0 && tileDist(S, prev, t) === 1) {
    const ax = spanAxis(prev, t);
    if (S.bridge[prev] && S.bridge[prev] !== ax) return null;
    return ax;
  }
  for (const [d, ax] of [[1, 1], [-1, 1], [N, 2], [-N, 2]]) { const n = t + d; if (S.road[n] && (!S.bridge[n] || S.bridge[n] === ax)) return ax; }
  return 1;
}
/** Can the player lay a road (or motorway) piece here? Over water it is a bridge. Returns {ok, cost} or {err}. */
function canRoadAt(S, t, hwy, prev) {
  if (t < 0) return { err: 'Poza mapą' };
  if (S.tile[t] === T_CLOUD) return { err: 'Tu są chmury' };
  if (S.road[t]) {
    const v = viaAt(S, t, hwy, prev); if (v.err) return v;
    const cost = (hwy ? tune.hwy_cost : 0) + tune.viaduct_cost;
    if (S.money < cost) return { err: 'Potrzeba $' + cost };
    return { ok: true, cost, via: v.axis };
  }
  if (S.occ[t] || S.house[t]) return { err: 'Tu stoi budynek' };
  if (S.rail[t]) return { err: 'Tu biegną tory' };
  if (S.priv[t]) return { err: 'Tu jest droga wewnętrzna' };
  if (hwy && S.plan[t]) return { err: 'Tu gra wytyczyła drogę' };
  const water = isWater(S, t);
  if (water && !bridgeAxis(S, t, prev)) return { err: 'Most musi być prosty' };
  const cost = (hwy ? tune.hwy_cost : tune.road_cost) + (water ? tune.bridge_cost : 0);
  if (S.money < cost) return { err: 'Potrzeba $' + cost };
  return { ok: true, cost, water };
}
/** The motorway's own line through a tile: 1 along x, 2 along z, 0 when it bends or ends there. */
function hwyAxis(S, t) {
  const N = S.N, h = n => S.hwy[n] && !S.ramp[n];
  const ex = h(t - 1) && h(t + 1), ez = h(t - N) && h(t + N);
  return ex && !ez ? 1 : ez && !ex ? 2 : 0;
}
/**
 * Whether a viaduct can go on a road tile already there: a street crossing a straight motorway
 * (painted with the road tool), or a motorway passing under a straight street (painted with the
 * motorway tool). Roads never meet the motorway on the level. Returns {axis} (the road's span) or {err}.
 */
function viaAt(S, t, hwy, prev) {
  const N = S.N, across = prev >= 0 && tileDist(S, prev, t) === 1 ? spanAxis(prev, t) : 0;
  if (S.via[t]) return { err: 'Tu już jest wiadukt' };
  if (S.bridge[t] || S.ramp[t] || S.rail[t] || S.ctrl.has(t) || S.sign.has(t) || S.block[t]) return { err: S.hwy[t] ? 'Tu już jest autostrada' : 'Tu już jest droga' };
  if (!hwy) {
    if (!S.hwy[t]) return { err: 'Tu już jest droga' };
    const m = hwyAxis(S, t); if (!m) return { err: 'Wiadukt tylko nad prostym odcinkiem autostrady' };
    if (across && across === m) return { err: 'Droga nie może biec wzdłuż autostrady' };
    return { axis: 3 - m };
  }
  if (S.hwy[t]) return { err: 'Tu już jest autostrada' };
  if (S.industries.some(i => i.door === t)) return { err: 'To wjazd do budynku' };
  const st = n => S.road[n] && !S.hwy[n]; // the street's own pieces (the motorway being painted up to it does not count)
  const ex = st(t - 1) || st(t + 1), ez = st(t - N) || st(t + N);
  if (ex && ez) return { err: 'Pod skrzyżowaniem wiadukt nie przejdzie' };
  const ax = ex ? 1 : 2;
  if (across && across === ax) return { err: 'Autostrada nie może biec po drodze' };
  return { axis: ax };
}
function setVia(S, t, axis) {
  S.via[t] = axis; S.viaCount++; S.pathCache.clear(); S.dirty.roads = true;
  for (const h of S.houses) if (h.door === t) { h.door = -1; const d = roadBeside(S, h.i); if (d >= 0) h.door = d; }
}
/** Lays one road piece for road_cost (a bridge over water costs bridge_cost more); a planned piece is finished at once. Across a motorway it is a viaduct. */
function buildRoadAt(S, t, prev) {
  const c = canRoadAt(S, t, false, prev); if (c.err) return c;
  if (c.via) { spend(S, c.cost, 'Drogi'); setVia(S, t, c.via); return c; }
  if (c.water) S.bridge[t] = bridgeAxis(S, t, prev);
  spend(S, c.cost, 'Drogi'); setRoad(S, t);
  for (const h of S.houses) if (h.door < 0 || !street(S, h.door)) { const d = roadBeside(S, h.i); if (d >= 0) h.door = d; }
  return c;
}
/** Lays one motorway piece: faster driving, no crossings; joins other roads only at its ends and junctions. */
function buildHwyAt(S, t, prev) {
  const c = canRoadAt(S, t, true, prev); if (c.err) return c;
  if (c.via) { spend(S, c.cost, 'Drogi'); S.hwy[t] = 1; setVia(S, t, c.via); return c; }
  if (c.water) S.bridge[t] = bridgeAxis(S, t, prev);
  spend(S, c.cost, 'Drogi'); S.hwy[t] = 1; setRoad(S, t);
  return c;
}
/**
 * Where a motorway junction of w×h tiles can go around a hovered tile: free land, touching the
 * motorway. Returns {tiles, x, z, w, h} or {err}.
 */
function rampSpot(S, t, w, h) {
  if (t < 0) return { err: 'Poza mapą' };
  const x = t % S.N, z = (t / S.N) | 0; let why = 'Zjazd musi przylegać do autostrady';
  for (let dz = 0; dz < h; dz++) for (let dx = 0; dx < w; dx++) {
    const tiles = blockTiles(S, x - dx, z - dz, w, h); if (!tiles) continue;
    if (!tiles.every(i => free(S, i))) { why = 'Zjazd potrzebuje wolnego lądu'; continue; }
    if (!tiles.some(i => DIRS.some(([ex, ez]) => { const n = i + ex + ez * S.N; return S.hwy[n] && !S.ramp[n] && !S.via[n]; }))) continue;
    return { tiles, x: x - dx, z: z - dz, w, h };
  }
  return { err: why };
}
/** Builds a motorway junction: its tiles join the motorway beside it to any road that reaches them. */
function buildRamp(S, t, w, h) {
  const sp = rampSpot(S, t, w, h); if (sp.err) return sp;
  if (S.money < tune.ramp_cost) return { err: 'Potrzeba $' + tune.ramp_cost };
  spend(S, tune.ramp_cost, 'Drogi');
  for (const i of sp.tiles) { S.ramp[i] = 1; setRoad(S, i); }
  S.ramps.push(sp); S.dirty.roads = true;
  return { ok: true, spot: sp };
}
/** Can a roundabout go on this tile: a crossing of three or four roads, no rails, none there yet. */
function canRoundabout(S, t) {
  if (t < 0 || !S.road[t]) return { err: 'Rondo stawiasz na skrzyżowaniu' };
  if (roadDegree(S, t) < 3) return { err: 'To nie skrzyżowanie: potrzeba 3 lub 4 dróg' };
  if (S.rail[t]) return { err: 'Nie na przejeździe kolejowym' };
  const c = S.ctrl.get(t); if (c && c.kind === 'round') return { err: 'Tu już jest rondo' };
  if (S.money < tune.roundabout_cost) return { err: 'Potrzeba $' + tune.roundabout_cost };
  return { ok: true };
}
function buildRoundabout(S, t) {
  const c = canRoundabout(S, t); if (c.err) return c;
  spend(S, tune.roundabout_cost, 'Drogi'); S.ctrl.set(t, { kind: 'round', phase: 0, t: 0 }); S.jam[t] = 0; S.dirty.ctrl = true;
  return { ok: true };
}

// ---- Roadworks and traffic lights in towns -----------------------------------------------------------------
/** Opens roadworks on a straight street in a town: the tile is closed for 5-20 game-seconds. */
function openRoadwork(S) {
  const N = S.N, doors = new Set(S.industries.map(i => i.door)), towns = S.towns.filter(T => T.radius >= 3);
  if (!towns.length) return null;
  const T = towns[Math.floor(rng() * towns.length)], cand = [];
  for (let z = T.cz - T.radius; z <= T.cz + T.radius; z++) for (let x = T.cx - T.radius; x <= T.cx + T.radius; x++) {
    if (!inMap(S, x, z)) continue; const i = z * N + x;
    if (!street(S, i) || S.rail[i] || S.block[i] || doors.has(i) || S.ctrl.has(i) || roadDegree(S, i) !== 2) continue;
    if (Math.hypot(x - T.cx, z - T.cz) > T.radius) continue;
    cand.push(i);
  }
  if (!cand.length) return null;
  const tile = cand[Math.floor(rng() * cand.length)];
  const dur = tune.roadwork_min + rng() * Math.max(0, tune.roadwork_max - tune.roadwork_min);
  S.block[tile] = 1; S.works.push({ tile, t: dur, dur, town: T }); S.pathCache.clear(); S.dirty.ctrl = true;
  rerouteThrough(S, tile);
  return tile;
}
/** Everyone whose way runs through a tile looks for another way now. */
function rerouteThrough(S, tile) {
  for (const v of S.vehicles.concat(S.cars)) {
    if (!onRoad(v) || !v.path || (v.state && v.state !== 'drive')) continue;
    if (v.path.indexOf(tile, v.i + 2) >= 0) reroute(S, v);
  }
}

// ---- Priority signs -----------------------------------------------------------------------------------
/** The player's signs: only priority at crossings. Each stands on a way into a crossing. */
const SIGNS = {
  yield: { name: 'Ustąp pierwszeństwa', desc: 'pojazdy z tego wlotu czekają, aż skrzyżowanie i drogi z pierwszeństwem będą wolne' },
  prio: { name: 'Droga z pierwszeństwem', desc: 'pojazdy z tego wlotu jadą pierwsze; wloty bez tego znaku ustępują' },
};
/** The crossings next to a road tile, one step away. */
function crossingsBeside(S, t) {
  const N = S.N, x = t % N, z = (t / N) | 0, out = [];
  for (const [dx, dz] of DIRS) { const n = (z + dz) * N + x + dx; if (inMap(S, x + dx, z + dz) && link(S, t, n) && roadDegree(S, n) > 2) out.push(n); }
  return out;
}
/** Puts a priority sign on a way into a crossing; the same sign clicked again takes it off, the other swaps it. */
function placeSign(S, t, kind) {
  if (t < 0 || !S.road[t]) return { err: 'Znak stawiasz na drodze przy skrzyżowaniu' };
  if (S.rail[t]) return { err: 'Nie na przejeździe kolejowym' };
  if (S.hwy[t] || S.ramp[t]) return { err: 'Nie na autostradzie ani zjeździe' };
  if (roadDegree(S, t) > 2) return { err: 'Znak stawiasz na wlocie, kratkę przed skrzyżowaniem' };
  const cr = crossingsBeside(S, t); if (!cr.length) return { err: 'Tu nie ma skrzyżowania: znak stawiasz kratkę przed nim' };
  const old = S.sign.get(t);
  let res;
  if (old && old.kind === kind) { S.sign.delete(t); res = { ok: 'zdjęty' }; }
  else {
    if (!old && S.money < tune.sign_cost) return { err: 'Potrzeba $' + tune.sign_cost };
    if (!old) spend(S, tune.sign_cost, 'Drogi');
    S.sign.set(t, { kind, dir: dirOf(S, t, cr[0]) }); res = { ok: old ? 'zamieniony' : 'postawiony' };
  }
  S.pathCache.clear(); S.dirty.ctrl = true;
  return res;
}
/** Whether a way in (from tile a) into crossing t must give way: a yield sign, or a priority road elsewhere at t. */
function minorWay(S, a, t) {
  const g = S.sign.get(a);
  if (g) return g.kind === 'yield';
  const N = S.N, x = t % N, z = (t / N) | 0;
  return DIRS.some(([dx, dz]) => { const n = (z + dz) * N + x + dx; const h = n !== a && S.sign.get(n); return h && h.kind === 'prio' && link(S, n, t); });
}
/** Whether anyone with the right of way is coming into crossing t now (on the last part of a way in that has priority). */
function majorComing(S, t, lanes) {
  const N = S.N, x = t % N, z = (t / N) | 0;
  for (const [dx, dz] of DIRS) {
    const n = (z + dz) * N + x + dx; if (!inMap(S, x + dx, z + dz) || !link(S, n, t) || minorWay(S, n, t)) continue;
    for (const o of lanes.get(edgeKey(S, n, t)) || []) if (o.f > 0.35) return true;
  }
  return false;
}
function stepRoadworks(S, dt) {
  for (const w of S.works) w.t -= dt;
  const done = S.works.filter(w => w.t <= 0);
  if (done.length) { for (const w of done) S.block[w.tile] = 0; S.works = S.works.filter(w => w.t > 0); S.pathCache.clear(); S.dirty.ctrl = true; }
  S.workIn -= dt;
  if (S.workIn <= 0) {
    S.workIn = tune.roadwork_every * (0.5 + rng());
    if (S.works.length < tune.roadwork_count) openRoadwork(S);
  }
}
/** Every few hours the town puts lights on the crossing where vehicles waited longest, if long enough. */
function placeLights(S) {
  const N = S.N; let best = -1, bw = tune.light_jam;
  for (let i = 0; i < N * N; i++) {
    if (S.jam[i] <= bw || S.ctrl.has(i) || !street(S, i) || S.rail[i] || roadDegree(S, i) < 3) continue;
    if (!townAt(S, i % N + 0.5, ((i / N) | 0) + 0.5)) continue;
    best = i; bw = S.jam[i];
  }
  if (best < 0) return null;
  S.ctrl.set(best, { kind: 'light', phase: 0, t: 0 }); S.dirty.ctrl = true;
  const T = townAt(S, best % N + 0.5, ((best / N) | 0) + 0.5);
  S.toasts.push({ text: `${T.main ? T.name : 'Osiedle ' + T.name} stawia światła na zakorkowanym skrzyżowaniu` });
  return best;
}
function stepLights(S, dt) {
  for (const [, c] of S.ctrl) if (c.kind === 'light') { c.t += dt; if (c.t >= tune.light_green) { c.t = 0; c.phase ^= 1; } }
}

/** Lays the starting street grid around the centre: blocks of 3 between streets. */
function buildTown(S) {
  const N = S.N, cx = S.town.cx, cz = S.town.cz, L = [-8, -4, 0, 4, 8];
  for (const o of L) for (let k = 0; k < 4; k++) {
    const a = L[k], b = L[k + 1], inner = Math.abs(o) <= 4 && Math.abs(a) <= 4 && Math.abs(b) <= 4;
    for (const axis of [0, 1]) {
      if (!inner && rng() > 0.55) continue;
      for (let s = a; s <= b; s++) {
        const x = axis ? cx + o : cx + s, z = axis ? cz + s : cz + o, i = z * N + x;
        if (!inMap(S, x, z) || S.tile[i] === T_CLOUD) continue;
        if (isWater(S, i)) { if (S.wplan[i] !== W_RIVER) continue; S.bridge[i] = axis ? 2 : 1; }
        setRoad(S, i);
      }
    }
  }
  // Keep only the street network joined to the centre.
  const keep = new Uint8Array(N * N), start = cz * N + cx, q = [start]; keep[start] = 1;
  while (q.length) {
    const t = q.pop(), x = t % N, z = (t / N) | 0;
    for (const [dx, dz] of DIRS) { const n = (z + dz) * N + x + dx; if (inMap(S, x + dx, z + dz) && link(S, t, n) && !keep[n]) { keep[n] = 1; q.push(n); } }
  }
  for (let i = 0; i < N * N; i++) if (S.road[i] && !keep[i]) { S.road[i] = 0; S.bridge[i] = 0; }
  for (let i = 0; i < N * N; i++) if (S.road[i]) S.trees[i] = 0;
}

/** Puts houses on free tiles beside roads inside the town radius. */
function fillHouses(S, chance, T) {
  const N = S.N, { cx, cz, radius } = T;
  for (let z = cz - radius; z <= cz + radius; z++) for (let x = cx - radius; x <= cx + radius; x++) {
    if (!inMap(S, x, z)) continue; const i = z * N + x;
    if (!free(S, i) || S.tile[i] !== T_GRASS || !besideRoad(S, i)) continue;
    const d = Math.hypot(x - cx, z - cz); if (d > radius) continue;
    if (rng() < chance * (1 - d / (radius + 4))) addHouse(S, i, rng() < 0.3 ? 2 : 1, T, 'dom');
  }
}
function besideRoad(S, i) {
  const N = S.N, x = i % N, z = (i / N) | 0;
  return DIRS.some(([dx, dz]) => inMap(S, x + dx, z + dz) && street(S, (z + dz) * N + x + dx));
}
/** The street (or street being built) beside a tile, or -1; never a motorway or a bridge. */
function roadBeside(S, i) {
  const N = S.N, x = i % N, z = (i / N) | 0;
  for (const [dx, dz] of DIRS) if (inMap(S, x + dx, z + dz) && street(S, (z + dz) * N + x + dx)) return (z + dz) * N + x + dx;
  for (const [dx, dz] of DIRS) if (inMap(S, x + dx, z + dz) && S.plan[(z + dz) * N + x + dx] && !isWater(S, (z + dz) * N + x + dx)) return (z + dz) * N + x + dx;
  return -1;
}
const besidePlanned = (S, i) => roadBeside(S, i) >= 0;
const WALLS = ['#fbf6ec', '#f6e8d8', '#f3dcd4', '#e9eef0', '#f7efd2', '#e3ecdf'];
const ROOFS = ['#e07a5f', '#d98c6c', '#8fa9c1', '#c96f63', '#a3b88f', '#e5a76a'];
function addHouse(S, i, floors, T, kind) {
  S.trees[i] = 0;
  S.houses.push({ i, floors, kind: kind || 'dom', town: T || S.town, wall: WALLS[Math.floor(rng() * WALLS.length)], roof: ROOFS[Math.floor(rng() * ROOFS.length)], rot: rng() < 0.5 ? 0 : 1, door: roadBeside(S, i) });
  S.house[i] = S.houses.length; S.dirty.houses = S.dirty.trees = true;
}

/** The tiles around a w×h block's sides (no corners), as [dx, dz] from its corner. */
function sideRing(w, h) {
  const r = [];
  for (let dz = 0; dz < h; dz++) r.push([-1, dz], [w, dz]);
  for (let dx = 0; dx < w; dx++) r.push([dx, -1], [dx, h]);
  return r;
}
/**
 * Places an industry of a type on a free spot (2x2; a fishery 2x1, 1x2 or 2x2 on the shore with a
 * jetty over the water) between two distances from the town centre, and joins its door to the
 * road network with a new country road. Never on an island: those wait for the player's bridge.
 */
function placeIndustry(S, type, dMin, dMax, opt = {}) {
  const N = S.N, [cx, cz] = opt.near || [S.town.cx, S.town.cz], maxR = opt.near ? dMax + 3 : landReach(S);
  const shore = INDUSTRY[type].water;
  let best = null;
  for (let attempt = 0; attempt < (shore ? 3000 : 1500) && !best; attempt++) {
    let x, z;
    if (opt.at) { [x, z] = opt.at; } else {
      const widen = Math.floor(attempt / 300) * 3;
      const a = rng() * Math.PI * 2, d = Math.min(maxR, dMin - widen * 0.5 + rng() * (dMax - dMin + widen));
      x = Math.round(cx + Math.cos(a) * d); z = Math.round(cz + Math.sin(a) * d);
    }
    const [w, h] = opt.size ? opt.size : shore ? [[2, 1], [1, 2], [2, 2]][Math.floor(rng() * 3)] : [2, 2];
    if (!inMap(S, x - 1, z - 1) || !inMap(S, x + w, z + h)) continue;
    let ok = true, treeCount = 0;
    for (let dz = -1; dz <= h && ok; dz++) for (let dx = -1; dx <= w && ok; dx++) {
      const i = (z + dz) * N + x + dx, core = dx >= 0 && dz >= 0 && dx < w && dz < h;
      if (core && (!(free(S, i) || (opt.clear && S.house[i])) || S.tile[i] === T_CLOUD || (S.island[i] && !opt.at))) ok = false;
      if (!core && (S.occ[i] || (S.tile[i] === T_CLOUD && !opt.at))) ok = false;
      treeCount += S.trees[i] ? 1 : 0;
    }
    if (!ok) continue;
    if (opt.forest && treeCount < 5 && attempt < 1200) continue;
    const ring = sideRing(w, h).map(([dx, dz]) => (z + dz) * N + x + dx);
    // A fishery's jetty: a water tile on its side, not under a bridge.
    let pier = -1;
    if (shore) { pier = ring.find(i => isWater(S, i) && !S.road[i] && !S.occ[i] && !S.rail[i]); if (pier === undefined) continue; }
    // The door: a perimeter tile that is a street already or free land.
    let door = ring.find(i => street(S, i));
    if (door === undefined) door = ring.find(i => free(S, i) && !S.island[i]);
    if (door === undefined) { if (opt.at) break; continue; }
    best = { x, z, door, w, h, pier };
  }
  if (!best) return null;
  const ind = { id: S.nextId++, type, def: INDUSTRY[type], x: best.x, z: best.z, w: best.w, h: best.h, door: best.door, pier: best.pier,
    stock: {}, out: 0, out2: 0, workers: 0, town: null, upgraded: false, working: 0, prog: 0, noInput: false, full: false, station: -1, madeToday: 0,
    var: Math.floor(rng() * 3), fields: [], used: 0, deliv: 0, self: 0 };
  if (INDUSTRY[type].settlement) { ind.dem = {}; ind.took = {}; for (const c of INDUSTRY[type].accepts) ind.dem[c] = 0.6 + rng() * 0.9; }
  for (const c of ind.def.accepts || []) ind.stock[c] = 0;
  S.industries.push(ind);
  for (let dz = 0; dz < best.h; dz++) for (let dx = 0; dx < best.w; dx++) {
    const i = (best.z + dz) * N + best.x + dx; if (S.house[i]) removeHouse(S, i);
    S.occ[i] = S.industries.length; if (type !== 'las') S.trees[i] = 0;
  }
  if (best.pier >= 0) S.occ[best.pier] = S.industries.length;
  if (S.house[best.door]) removeHouse(S, best.door);
  if (opt.noRoad) planRoad(S, [best.door], ind); else connectRoad(S, best.door, ind); // a discovered village: only its own street
  S.dirty.inds = S.dirty.trees = true;
  return ind;
}
function removeHouse(S, i) {
  const k = S.house[i] - 1; S.houses.splice(k, 1); S.house.fill(0);
  S.houses.forEach((h, j) => { S.house[h.i] = j + 1; }); S.dirty.houses = true;
}

/**
 * The game's own road-building cost of stepping from t onto n: streets are cheap, open land dearer,
 * a river is crossed straight over by a bridge; lakes, the sea, motorways and bridges are not crossed.
 */
function gameRoadCost(S, n, t) {
  if (S.tile[n] === T_CLOUD || S.occ[n] || S.house[n] || S.priv[n] || S.hwy[n] || S.ramp[n] || S.island[n]) return Infinity;
  if (isWater(S, t) && isWater(S, 2 * t - n)) return Infinity; // off a bridge only straight ahead
  if (isWater(S, n)) {
    if (S.wplan[n] !== W_RIVER || S.road[n] || S.plan[n] || isWater(S, t) || S.rail[n]) return Infinity;
    const b = 2 * n - t; if (isWater(S, b) || S.tile[b] === T_CLOUD || S.occ[b] || S.house[b] || S.hwy[b]) return Infinity;
    return 9;
  }
  if (S.bridge[n]) return Infinity;
  if (S.road[n]) return 1;
  if (S.plan[n]) return 1.2; // join a road already being built
  return (S.tile[n] === T_SAND ? 4 : 3) + (S.trees[n] ? 2 : 0) + (S.rail[n] ? 3 : 0);
}
/** Lays a road from a tile to the nearest road of the network (a country road). */
function connectRoad(S, from, ind) {
  if (S.road[from] && roadDegree(S, from) > 0) return;
  const path = astar(S, from, -1, (n, t) => gameRoadCost(S, n, t), n => street(S, n) && n !== from);
  // Built from the network outwards, so the new road grows towards the building.
  if (path) planRoad(S, path.slice().reverse(), ind);
  else planRoad(S, [from], ind);
}

// ---------------------------------------------------------------------------------------------
// Paths

/** A town car's road path: shortest, around roadworks; cached until roads change. */
function roadPath(S, a, b) {
  const key = a * 100000 + b; let p = S.pathCache.get(key);
  if (p !== undefined) return p;
  p = a === b ? [a] : astar(S, a, b, (n, t) => link(S, t, n) && !S.block[n] ? (S.hwy[n] ? 0.7 : 1) : Infinity);
  if (S.pathCache.size > 4000) S.pathCache.clear();
  S.pathCache.set(key, p); return p;
}
/**
 * A company vehicle's path: the quickest way now, not only the shortest. Tiles cost more with
 * traffic on them, crossings and lights cost a little (more where it must give way), crossings
 * that jam often cost more; roadworks close tiles. Not cached: it reads the traffic of this moment.
 */
function truckPath(S, a, b) {
  if (a === b) return [a];
  return astar(S, a, b, (n, t) => {
    if (!link(S, t, n) || S.block[n]) return Infinity;
    const c = S.ctrl.get(n), cross = roadDegree(S, n) > 2;
    return (S.hwy[n] ? 1 / tune.hwy_speed : 1) + tune.path_traffic * S.dens[n] + (c ? (c.kind === 'light' ? tune.path_light : 0) : cross ? tune.path_cross * (minorWay(S, t, n) ? 3 : 1) : 0) + Math.min(2, S.jam[n] * 0.05);
  });
}
/** A company path through waypoints in order: a → via... → b, or null if a leg has no way. */
function viaPath(S, a, b, via) {
  const stops = [a, ...(via || []), b]; let out = [a];
  for (let k = 0; k < stops.length - 1; k++) {
    const leg = truckPath(S, stops[k], stops[k + 1]); if (!leg) return null;
    out = out.concat(leg.slice(1));
  }
  return out;
}
/** The path a vehicle should use between two tiles: cars the cached one, the company the live one. */
const pathFor = (S, v, a, b) => v.kind === 'car' ? roadPath(S, a, b) : truckPath(S, a, b);
/** Re-plans the rest of a vehicle's way from the tile ahead, keeping its route's waypoints. */
function reroute(S, v) {
  const p = v.path; if (!p || v.i + 1 >= p.length - 1) return false;
  const wps = (v.route && v.route.via ? v.route.via : []).concat(v.fuelAt >= 0 ? [v.fuelAt] : [], v.svcAt >= 0 ? [v.svcAt] : []); // fuel and inspection stops are kept too
  let end = p.length - 1;
  for (let k = v.i + 2; k < p.length - 1; k++) if (wps.includes(p[k])) { end = k; break; }
  let s = v.i + 1; if (S.via[p[s]]) { s++; if (s >= end || S.via[p[s]]) return false; } // keep straight on across a viaduct
  const np = pathFor(S, v, p[s], p[end]); if (!np) return false;
  const old = p.slice(s, end + 1);
  if (np.length === old.length && np.every((t, k) => t === old[k])) return false;
  v.path = p.slice(0, s).concat(np, p.slice(end + 1)); return true;
}
/** Counts vehicles on each tile, for the company's traffic-aware paths. */
function countTraffic(S) {
  S.dens.fill(0);
  for (const v of S.cars.concat(S.vehicles)) if (v.path && onRoad(v) && v.i < v.path.length) S.dens[v.path[v.i]] += v.still > 0.5 ? 1.5 : 1;
}

/** Puts a station on a free tile beside an industry, facing the other one. */
function placeStation(S, ind, toward) {
  if (ind.station >= 0) return ind.station;
  const N = S.N, ring = [[-1, 0], [-1, 1], [2, 0], [2, 1], [0, -1], [1, -1], [0, 2], [1, 2]];
  let best = -1, bd = Infinity;
  for (const [dx, dz] of ring) {
    const x = ind.x + dx, z = ind.z + dz, i = z * N + x;
    if (!inMap(S, x, z) || !free(S, i) || S.tile[i] === T_CLOUD) continue;
    const d = Math.hypot(x - toward.x, z - toward.z); if (d < bd) { bd = d; best = i; }
  }
  return best;
}
/** A rail path between two station tiles over open land; crosses roads at level crossings. */
function railPath(S, a, b) {
  return astar(S, a, b, n => {
    if (S.tile[n] === T_CLOUD || S.occ[n] || S.house[n] || S.hwy[n] || S.ramp[n] || S.bridge[n]) return Infinity;
    if (isWater(S, n)) return S.wplan[n] === W_RIVER && !S.rail[n] ? 8 : S.rail[n] ? 0.6 : Infinity; // a rail bridge over a river
    if (S.rail[n]) return 0.6;
    if (S.road[n]) return roadDegree(S, n) > 2 ? Infinity : 5;
    return 1 + (S.trees[n] ? 0.5 : 0) + (S.tile[n] === T_SAND ? 0.5 : 0);
  });
}

// ---------------------------------------------------------------------------------------------
// Routes and vehicles

/** A vehicle on the roads: not a train, not a ship. */
const onRoad = v => v.kind !== 'train' && v.kind !== 'ship';
const vcfg = (kind, what) => tune[VEHICLE[kind].cfg + '_' + what];
/** Has the company bought an investment whose goods ride in a closed box? Closed trucks appear then. */
const closedOpen = S => TECH.some(t => S.tech[t.id] && (t.spawn || []).some(k => INDUSTRY[k].out && CARGO[INDUSTRY[k].out].box === 'closed' && cargoOpen(S, INDUSTRY[k].out)));
/** Can the company have this vehicle kind now? */
const vehOpen = (S, k) => (!VEHICLE[k].tech || !!S.tech[VEHICLE[k].tech]) && (!VEHICLE[k].needsClosed || closedOpen(S));
/** Why a vehicle kind is not there yet. */
const vehLock = (S, k) => VEHICLE[k].name + (VEHICLE[k].tech && !S.tech[VEHICLE[k].tech] ? ': odblokuj w drzewku' : ': pojawi się z pierwszą inwestycją, której towar jedzie w zamkniętej skrzyni');
/** A vehicle's load, with the Większa paka investments on trucks. */
/** A train the player puts together: a locomotive and 1 to max_wagons wagons. */
const trainWagons = n => Math.max(1, Math.min(tune.max_wagons, Math.round(n || tune.start_wagons)));
const trainCost = n => tune.train_cost + trainWagons(n) * tune.wagon_cost;
/** What one vehicle carries: a train as much as its wagons hold. */
const vcapOf = (S, v) => v.kind === 'train' ? trainWagons(v.wagons) * tune.wagon_cap : vcap(S, v.kind);
/** Load of one vehicle of a kind (for a train: of one wagon). */
const vcap = (S, k) => k === 'train' ? tune.wagon_cap : vcfg(k, 'cap') * (VEHICLE[k].bed ? 1 + tune.bed_bonus * ((S.tech.paka1 ? 1 : 0) + (S.tech.paka2 ? 1 : 0)) : 1);
/** Room for each good at a plant: its own, the ore chute, and its stores in the yard. */
const storeCap = ind => tune.store_cap * (ind.upgraded === true ? tune.storage_mult : 1) + (ind.att || []).filter(a => a.kind === 'yard').reduce((n, a) => n + a.tiles.length * tune.yard_store, 0);
const tileDist = (S, a, b) => Math.abs(a % S.N - b % S.N) + Math.abs(((a / S.N) | 0) - ((b / S.N) | 0));

/** What a route from one industry to another would carry, or why it cannot be made. */
function routeCargo(S, from, to, kind) {
  if (from === to) return { err: 'To ten sam budynek' };
  if (kind === 'bus') {
    if (!S.tech.autobus2) return { err: 'Autobus międzymiejski: odblokuj w drzewku' };
    if (!from.def.settlement) return { err: 'Autobus rusza z miasta albo osiedla' };
    if (!to.def.out && !to.def.settlement) return { err: 'Autobus wozi ludzi do zakładu albo do innego miasta' };
    return { cargo: 'workers' };
  }
  let cands = from.def.warehouse ? from.types.slice() : from.def.out ? outsOf(S, from) : [];
  if (!cands.length && !from.def.warehouse && from.def.out && !cargoOpen(S, from.def.out)) { const T = TECH.find(t => t.id === CARGO[from.def.out].tech); return { err: `${CARGO[from.def.out].name}: odblokuj w drzewku (${T ? T.name : ''})` }; }
  if (!cands.length) return { err: from.def.warehouse ? 'Magazyn jest pusty: najpierw zwieź do niego towar' : from.def.name + ' niczego nie produkuje' };
  const box = VEHICLE[kind].box;
  if (box) {
    const fit = cands.filter(c => CARGO[c].box === box);
    if (!fit.length) return { err: `${CARGO[cands[0]].name} wozi się ${BOX_NAME[CARGO[cands[0]].box]}, nie: ${VEHICLE[kind].name}` };
    cands = fit;
  }
  for (const c of cands) if (takesCargo(to, c)) return { cargo: c };
  if (to.def.warehouse) return { err: `${to.def.name} trzyma już: ${to.types.map(c => CARGO[c].name).join(', ')}. Ulepsz go, by brał więcej towarów.` };
  return { err: to.def.name + ' nie przyjmuje: ' + cands.map(c => CARGO[c].name).join(', ') };
}

// ---- Warehouses -------------------------------------------------------------------------------
const whSlots = w => w.def.silo ? 1 : w.def.port || w.level >= 1 ? tune.wh_slots : 1;
const whCap = w => w.def.port ? tune.port_cap : (w.def.silo ? tune.silo_cap : tune.wh_cap) * (1 + w.level);
/** A warehouse's own trucks: wh_trucks, one more for each upgrade. */
const whTrucks = w => w.def.port ? 0 : tune.wh_trucks + (w.upT || 0); // a port has no trucks of its own
/** How many tiles out from its walls, each way, a warehouse's trucks fetch from. */
const whRange = w => tune.wh_range + tune.wh_range_step * (w.upR || 0);
/** Whether a building stands in a warehouse's square reach (any of its tiles within whRange of the walls). */
function inWhRange(w, i) {
  const R = whRange(w), gap = (a, aw, b, bw) => Math.max(0, b - (a + aw - 1), a - (b + bw - 1));
  return Math.max(gap(w.x, w.w || 2, i.x, i.w || 2), gap(w.z, w.h || 2, i.z, i.h || 2)) <= R;
}
/** Goods a warehouse could fetch: what the plants in its reach make. */
function whPickable(S, w) {
  const set = new Set();
  for (const i of S.industries) if (i !== w && i.def.out && !i.def.settlement && !i.def.warehouse && inWhRange(w, i)) for (const c of outsOf(S, i)) if (CARGO[c] && c !== 'workers') set.add(c);
  return [...set];
}
/** The player marks or unmarks a good for a warehouse's own trucks to fetch. */
function togglePick(S, w, c) {
  w.pick = w.pick || [];
  if (w.pick.includes(c)) {
    w.pick.splice(w.pick.indexOf(c), 1);
    return { ok: true };
  }
  if (!takesCargo(w, c)) return { err: `${w.def.name} trzyma już ${whSlots(w)} ${whSlots(w) === 1 ? 'towar' : 'towary'}. Ulepsz go albo odznacz inny.` };
  w.pick.push(c); if (!w.types.includes(c)) w.types.push(c); w.warned = false;
  return { ok: true };
}
/** Whether a building takes a cargo in: its recipe, or a warehouse with that kind or a free slot. */
function takesCargo(to, c) {
  if (to.def.silo) return c === 'zboze';
  if (to.def.warehouse) return to.types.includes(c) || to.types.length < whSlots(to);
  return !!(to.def.accepts && to.def.accepts.includes(c));
}
/** Whether a plant makes its second product now (its investment is bought). */
const out2On = (S, ind) => !!(ind.def.out2 && S.tech[ind.def.tech2]);
/**
 * What a plant can send out: its product, and its second product once that is open. The dearer
 * second product comes first while the plant is making or holding it.
 */
function outsOf(S, ind) {
  return outsAll(S, ind).filter(c => cargoOpen(S, c));
}
/** Whether a good may be carried yet: some (flour) wait for their investment. */
const cargoOpen = (S, c) => !CARGO[c] || !CARGO[c].tech || !!S.tech[CARGO[c].tech];
function outsAll(S, ind) {
  if (!out2On(S, ind)) return [ind.def.out];
  const busy2 = ind.out2 > 0 || Object.keys(ind.def.inputs2 || {}).every(c => (ind.stock[c] || 0) > 0) || !ind.def.inputs2;
  return busy2 ? [ind.def.out2, ind.def.out] : [ind.def.out, ind.def.out2];
}
/** Cargo waiting at a building for a route: a plant's output, or one kind in a warehouse. */
const availOut = (ind, c) => ind.def.warehouse ? ind.stock[c] || 0 : c === ind.def.out2 ? ind.out2 || 0 : ind.out;
function takeOut(ind, c, n) { if (ind.def.warehouse) ind.stock[c] -= n; else if (c === ind.def.out2) ind.out2 -= n; else ind.out -= n; ind.used = (ind.used || 0) + n; }
/** The town a tile lies in (its radius plus a margin), or null. */
function townAt(S, x, z) { return S.towns.find(T => inTown(T, Math.floor(x), Math.floor(z))) || null; }
/** Whether a tile belongs to a town: its centre lies within the town's radius plus a margin (a stepped, tile-shaped area). */
const inTown = (T, x, z) => Math.hypot(x - T.cx, z - T.cz) <= T.radius + 2;
/** What the player can build in a town: the tech it needs and its price. */
const BUILDS = {
  // A warehouse or silo is bought with its own trucks (wh_trucks of them).
  garaz: { tech: null, cost: () => tune.garage_cost }, magazyn: { tech: 'magazyn', cost: () => tune.wh_cost + tune.wh_trucks * tune.truck_cost },
  silos: { tech: 'zywnosc', cost: () => tune.silo_cost + tune.wh_trucks * tune.truck_cost },
  zajezdnia: { tech: 'autobus', cost: () => tune.depot_cost },
  port: { tech: null, cost: () => tune.port_cost, anywhere: true, shore: true },
  droga: { tool: true, name: 'Droga', tech: null, cost: () => tune.road_cost },
  autostrada: { tool: true, name: 'Autostrada', tech: null, cost: () => tune.hwy_cost },
  zjazd: { tool: true, name: 'Zjazd', tech: null, cost: () => tune.ramp_cost },
  rondo: { tool: true, name: 'Rondo', tech: null, cost: () => tune.roundabout_cost },
  znak: { tool: true, name: 'Znak', tech: null, cost: () => tune.sign_cost },
  wewn: { tool: true, name: 'Droga wewn.', tech: null, cost: () => tune.road_cost },
  wyburz: { tool: true, name: 'Wyburz', tech: null, cost: () => 0 },
  sygnal: { tool: true, name: 'Sygnał', tech: 'kolej', cost: () => tune.signal_cost },
  mijanka: { tool: true, name: 'Mijanka', tech: 'kolej', cost: () => tune.loop_cost },
  przystanek: { tool: true, name: 'Przystanek', tech: 'autobus', cost: () => tune.stop_cost },
};
/** A build button's name: a building's, or a tool's. */
const buildName = type => BUILDS[type].name || INDUSTRY[type].name;
/** Can a building of this type go with its corner at (x, z)? Returns {ok} or {err}. */
/** What a building costs: a large bus depot more than a small one. */
const placeCost = (type, w, h) => type === 'zajezdnia' && (w || 1) * (h || 1) > 1 ? tune.depot_big_cost : BUILDS[type].cost();
function canPlaceIn(S, type, x, z, w = 2, h = 2) {
  const B = BUILDS[type], cost = placeCost(type, w, h);
  if (B.tech && !S.tech[B.tech]) return { err: INDUSTRY[type].name + ': odblokuj w drzewku' };
  if (S.money < cost) return { err: 'Potrzeba $' + cost };
  if (!B.anywhere && !townAt(S, x + w / 4, z + h / 4)) return { err: INDUSTRY[type].name + ': stawiasz w mieście albo osiedlu' };
  const N = S.N;
  for (let dz = -1; dz <= h; dz++) for (let dx = -1; dx <= w; dx++) {
    if (!inMap(S, x + dx, z + dz)) return { err: 'Za blisko krawędzi' };
    const i = (z + dz) * N + x + dx, core = dx >= 0 && dz >= 0 && dx < w && dz < h;
    if (S.occ[i]) return { err: 'Za blisko innego budynku' };
    if (core && (S.road[i] || S.plan[i] || S.rail[i] || S.priv[i] || S.tile[i] === T_CLOUD)) return { err: 'Tu jest droga albo tor' };
    if (core && S.house[i]) return { err: 'Tu stoją domy: wybierz wolny plac' };
    if (core && isWater(S, i)) return { err: 'Tu jest woda' };
  }
  if (B.shore && !sideRing(w, h).some(([dx, dz]) => { const i = (z + dz) * N + x + dx; return isWater(S, i) && !S.road[i] && !S.rail[i]; }))
    return { err: 'Port stawiasz na brzegu, tuż przy wodzie' };
  return { ok: true };
}
const canPlaceWarehouse = (S, x, z) => canPlaceIn(S, 'magazyn', x, z);
/**
 * Where a bus depot goes at a hovered tile: a small one on the tile; a large one 2×1 or 1×2,
 * whichever way fits there (and touches a street, if one does). Returns {x, z, w, h} or {err}.
 */
function depotSpot(S, t, big, rot) {
  if (t < 0) return { err: 'Poza mapą' };
  const x = t % S.N, z = (t / S.N) | 0;
  if (!big) { const c = canPlaceIn(S, 'zajezdnia', x, z, 1, 1); return c.err ? c : { x, z, w: 1, h: 1 }; }
  let err = null; const fits = [];
  for (const [ox, oz, w, h] of rot ? [[0, 0, 1, 2], [0, -1, 1, 2]] : [[0, 0, 2, 1], [-1, 0, 2, 1]]) {
    const c = canPlaceIn(S, 'zajezdnia', x + ox, z + oz, w, h); if (c.err) { err = err || c; continue; }
    fits.push({ x: x + ox, z: z + oz, w, h });
  }
  if (!fits.length) return err;
  const onStreet = f => sideRing(f.w, f.h).some(([dx, dz]) => street(S, (f.z + dz) * S.N + f.x + dx));
  return fits.find(onStreet) || fits[0];
}
function buildIn(S, type, x, z, sw = 2, sh = 2) {
  const c = canPlaceIn(S, type, x, z, sw, sh); if (c.err) return c;
  const w = placeIndustry(S, type, 0, 0, { at: [x, z], clear: true, size: [sw, sh] });
  if (!w) return { err: 'Nie da się tu dojechać' };
  const n = S.industries.filter(i => i.type === type).length;
  w.def = Object.assign({}, INDUSTRY[type], { name: INDUSTRY[type].name + ' ' + n });
  if (type === 'magazyn') { w.types = []; w.pick = []; w.level = 0; w.upgraded = 0; w.upT = 0; w.upR = 0; }
  if (type === 'silos') { w.types = ['zboze']; w.pick = ['zboze']; w.level = 0; w.upgraded = 0; w.upT = 0; w.upR = 0; }
  if (w.def.warehouse) warehouseAuto(S, w);
  if (type === 'port') { w.types = []; w.pick = []; w.level = 0; w.upgraded = 0; w.upT = 0; w.upR = 0; }
  if (type === 'garaz') w.fleet = {};
  if (type === 'zajezdnia') { w.fleet = {}; w.level = 0; w.upgraded = 0; }
  w.town = townAt(S, x + sw / 4, z + sh / 4) || null;
  w.built = true; w.spent = placeCost(type, sw, sh);
  spend(S, w.spent, 'Inwestycje'); S.sfx.push('build');
  return w;
}
const buildWarehouse = (S, x, z) => buildIn(S, 'magazyn', x, z);

// ---- Garages and the fleet ----------------------------------------------------------------------
const garages = S => S.industries.filter(i => i.def.garage);
/** Road kinds a garage keeps: a bus depot buses only, a garage everything else. */
const garageKinds = g => Object.keys(VEHICLE).filter(k => VEHICLE[k].road && (k === 'bus') === !!g.def.busOnly);
/** Vehicles a garage holds: a garage garage_slots plus park_slots per car park; a depot 2 (5 upgraded) small, 7 (9) large. */
const gSlots = g => !g.def.busOnly ? tune.garage_slots + (g.att || []).filter(a => a.kind === 'park').length * tune.park_slots : (g.w || 1) * (g.h || 1) > 1 ? (g.level ? tune.depot_big_up_slots : tune.depot_big_slots) : (g.level ? tune.depot_up_slots : tune.depot_slots);
/** Idle road vehicles of a kind across all garages. */
const idleCount = (S, kind) => garages(S).reduce((n, g) => n + (g.fleet[kind] || 0), 0);
/** Vehicles that belong to a garage: idle in it and out on routes. */
const garageUsed = (S, g) => Object.values(g.fleet).reduce((a, b) => a + b, 0) + S.vehicles.filter(v => v.home === g).length;
function buyFleet(S, g, kind) {
  const V = VEHICLE[kind], cost = vcfg(kind, 'cost');
  if (!vehOpen(S, kind)) return { err: vehLock(S, kind) };
  if (!garageKinds(g).includes(kind)) return { err: kind === 'bus' ? 'Autobusy kupujesz w zajezdni autobusowej' : 'W zajezdni stoją tylko autobusy' };
  if (garageUsed(S, g) >= gSlots(g)) return { err: `${g.def.name} pełny (${gSlots(g)}/${gSlots(g)}): ${g.def.busOnly ? 'ulepsz ją albo postaw kolejną' : 'postaw kolejny garaż'}` };
  if (S.money < 0) return { err: 'Debet: nie kupisz nowych pojazdów, dopóki nie spłacisz długu (wolne z garażu możesz dawać na trasy)' };
  if (S.money < cost) return { err: 'Potrzeba $' + cost };
  spend(S, cost, V.name); g.fleet[kind] = (g.fleet[kind] || 0) + 1; S.sfx.push('build'); return { ok: true };
}
function sellFleet(S, g, kind) {
  if (!g.fleet[kind]) return { err: 'Brak wolnego pojazdu' };
  // The oldest goes first, for less.
  const ages = (g.ages || {})[kind] || []; ages.sort((a, b) => a - b);
  const age = ages.length >= g.fleet[kind] ? ages.pop() : 0;
  g.fleet[kind]--; earn(S, vcfg(kind, 'cost') * tune.sell_back * Math.max(0.2, 1 - age * tune.age_sell), 'Sprzedaż pojazdu', null); return { ok: true };
}
/** Takes an idle vehicle of a kind from the garage nearest a building; null when there is none. */
function takeIdle(S, kind, near) {
  const gs = garages(S).filter(g => g.fleet[kind] > 0)
    .sort((a, b) => Math.hypot(a.x - near.x, a.z - near.z) - Math.hypot(b.x - near.x, b.z - near.z));
  if (!gs.length) return null;
  gs[0].fleet[kind]--; return gs[0];
}
/** Road kinds that could carry a cargo, smallest first. */
const kindsFor = c => Object.keys(VEHICLE).filter(k => VEHICLE[k].road && VEHICLE[k].box === CARGO[c].box);
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI'];
/**
 * Every upgrade a building can take now: id, name, cost, desc; place: built on the map beside it
 * (a loading station, or a store whose size is picked).
 */
function upgradesOf(S, ind) {
  const list = [], one = upgradeOf(S, ind);
  if (one) list.push(Object.assign({ id: 'base' }, one));
  if (ind.def.warehouse) {
    const t = ind.upT || 0, r = ind.upR || 0;
    if (t < tune.wh_truck_ups) list.push({ id: 'whtrucks', name: 'Więcej ciężarówek ' + ROMAN[t], cost: tune.wh_truck_up_cost * (t + 1), desc: `${whTrucks(ind)} → ${whTrucks(ind) + 1} własnych ciężarówek` });
    if (r < tune.wh_range_ups) list.push({ id: 'whrange', name: 'Większy zasięg ' + ROMAN[r], cost: tune.wh_range_up_cost * (r + 1), desc: `zasięg ${whRange(ind)} → ${whRange(ind) + tune.wh_range_step} kratek w każdą stronę` });
  }
  if (S.sim && ind.def.garage && !(ind.att || []).some(a => a.kind === 'fuel')) list.push({ id: 'fuelst', name: 'Stacja firmowa', cost: tune.fuelst_cost, place: 'fuel', desc: `1×1 przy garażu: twoje pojazdy tankują tu o ${Math.round((1 - tune.fuel_own_mult) * 100)}% taniej` });
  if (S.sim && ind.def.garage && !(ind.att || []).some(a => a.kind === 'repair')) list.push({ id: 'repair', name: 'Stacja napraw', cost: tune.repair_cost, place: 'repair', desc: `1×1 przy garażu: jego pojazdy psują się o ${Math.round((1 - tune.repair_brk_mult) * 100)}% rzadziej i szybciej wracają do jazdy` });
  if (ind.def.garage && !ind.def.busOnly) list.push({ id: 'park', name: 'Parking 1×1', cost: tune.park_cost, place: 'park', desc: `kratka przy garażu; +${tune.park_slots} miejsca na pojazdy` });
  if (gateable(ind)) list.push({ id: 'gate', name: 'Brama firmowa', cost: tune.gate_cost, place: 'gate', desc: `wejście/wyjście 1×1 przy zakładzie; dwie bramy połączone drogą wewnętrzną przekazują towar bez ciężarówek (do ${tune.gate_rate}/h)` });
  if (!ind.def.out || ind.def.warehouse) return list;
  if (!ind.lst) list.push({ id: 'station', name: 'Stacja załadunkowa', cost: tune.station_cost, place: 'station', desc: `2 kratki przy zakładzie; ładuje ${tune.station_slots} ciężarówki naraz (bez niej ${tune.load_slots})` });
  else {
    if (ind.lst.slots < tune.station_up_slots) list.push({ id: 'slots', name: 'Kolejne stanowisko', cost: tune.station_up_cost, desc: `stacja ładuje ${tune.station_up_slots} ciężarówki naraz` });
    if (ind.lst.speed < tune.load_up_levels) list.push({ id: 'speed', name: 'Szybszy załadunek ' + ROMAN[ind.lst.speed], cost: tune.load_up_cost * (ind.lst.speed + 1), desc: `+${Math.round(tune.load_up_bonus * 100)}% szybciej (razem +${Math.round(tune.load_up_bonus * 100 * (ind.lst.speed + 1))}%)` });
  }
  const bulk = CARGO[ind.def.out].bulk;
  list.push({ id: 'yard', name: bulk ? 'Silos przyzakładowy' : 'Magazyn przyzakładowy', cost: tune.yard_cost, place: 'yard', desc: `1×1 do 2×2; każda kratka +${tune.yard_store} miejsca, ${money0(tune.yard_cost)} za kratkę` });
  list.push({ id: 'inner', name: 'Droga wewnętrzna', cost: tune.road_cost, place: 'inner', desc: `przeciągnij od zakładu, ${money0(tune.road_cost)} za odcinek; powiększa teren pod stację i magazyny, nie łączy się z ulicami` });
  return list;
}
const money0 = n => '$' + Math.round(n).toLocaleString('pl-PL');
/** Buys an upgrade that is not placed on the map. */
function buyUpgradeId(S, ind, id) {
  if (id === 'base') return buyUpgrade(S, ind);
  const up = upgradesOf(S, ind).find(u => u.id === id); if (!up || up.place) return { err: 'Brak ulepszenia' };
  if (S.money < up.cost) return { err: 'Potrzeba $' + up.cost };
  spend(S, up.cost, 'Inwestycje'); ind.spent = (ind.spent || 0) + up.cost;
  if (id === 'slots') ind.lst.slots = tune.station_up_slots;
  if (id === 'speed') ind.lst.speed++;
  if (id === 'whtrucks') { ind.upT = (ind.upT || 0) + 1; if (ind.active !== undefined) ind.active++; warehouseAuto(S, ind); }
  if (id === 'whrange') { ind.upR = (ind.upR || 0) + 1; warehouseAuto(S, ind); }
  S.dirty.inds = true; S.sfx.push('build'); return { ok: up };
}
/** The next upgrade a building can take, or null. */
function upgradeOf(S, ind) {
  if (ind.def.silo) {
    if (ind.level === 0) return { name: 'Większy silos', cost: tune.silo_up1_cost, desc: '×2 miejsca na zboże' };
    if (ind.level === 1) return { name: 'Największy silos', cost: tune.silo_up2_cost, desc: '×3 miejsca na zboże' };
    return null;
  }
  if (ind.def.warehouse) {
    if (ind.level === 0) return { name: 'Więcej towarów', cost: tune.wh_up1_cost, desc: `${tune.wh_slots} rodzaje towarów, ×2 miejsca` };
    if (ind.level === 1) return { name: 'Większy magazyn', cost: tune.wh_up2_cost, desc: '×3 miejsca na każdy towar' };
    return null;
  }
  if (ind.def.busOnly) return ind.level ? null : { name: 'Większa zajezdnia', cost: tune.depot_up_cost, desc: `${gSlots(ind)} → ${(ind.w || 1) * (ind.h || 1) > 1 ? tune.depot_big_up_slots : tune.depot_up_slots} autobusów` };
  if (ind.type === 'ruda' && !ind.upgraded) return { name: 'Zsyp', cost: tune.chute_cost, tech: 'wegiel', desc: `×${tune.storage_mult} miejsca, 2× szybszy załadunek` };
  return null;
}
function buyUpgrade(S, ind) {
  const up = upgradeOf(S, ind); if (!up) return { err: 'Brak ulepszeń' };
  if (up.tech && !S.tech[up.tech]) return { err: up.name + ': odblokuj w drzewku' };
  if (S.money < up.cost) return { err: 'Potrzeba $' + up.cost };
  spend(S, up.cost, 'Inwestycje'); ind.spent = (ind.spent || 0) + up.cost;
  if (ind.def.warehouse || ind.def.busOnly) { ind.level++; ind.upgraded = ind.level; } else ind.upgraded = true;
  S.dirty.inds = true; S.sfx.push('build'); return { ok: up };
}
/** Goods a warehouse's own trucks fetch: the ones the player marked, else anything it can take. */
const whWants = (S, w) => (w.pick || []).filter(c => takesCargo(w, c) && (w.stock[c] || 0) < whCap(w) - 1);
/** How many of its trucks the player lets drive: 0 to all of them; the rest stand in the yard and cost nothing. */
const whActive = w => Math.max(0, Math.min(whTrucks(w), w.active === undefined ? whTrucks(w) : w.active));
function setWhActive(S, w, n) { w.active = Math.max(0, Math.min(whTrucks(w), n)); return { ok: true }; }
/**
 * A warehouse's own trucks, whTrucks of them, outside every garage limit and off the player's route list.
 * Each has a private route (never in S.routes) that is pointed, at the start of each trip, at the plant
 * in reach with the most of a wanted good waiting, less what the other trucks are already going for.
 */
function warehouseAuto(S, w) {
  w.own = (w.own || []).filter(v => S.vehicles.includes(v));
  while (w.own.length < whTrucks(w)) {
    const r = { id: S.nextId++, kind: 'truck', from: w, to: w, cargo: null, fwd: [], vehicles: [], today: 0, total: 0, dist: 1, via: [], wagons: 0, hidden: true };
    const v = { id: S.nextId++, kind: 'truck', route: r, amt: 0, state: 'home', wait: 0, path: null, i: 0, f: 0, x: 0, z: 0, hd: 0, still: 0, ghost: 0, hold: new Set(), home: w, wagons: 0, own: w };
    r.vehicles.push(v); placeInYard(S, v, w); S.vehicles.push(v); w.own.push(v);
  }
}
/** Sends a warehouse's own truck out for its next load, or keeps it at home when nothing waits in reach. */
function whDispatch(S, v, lanes) {
  const w = v.own, r = v.route, want = whWants(S, w);
  if (v.amt > 0.5) { v.state = 'home'; return false; } // the warehouse was full: wait with the load
  v.parked = w.own.indexOf(v) >= whActive(w); // switched off by the player: it stays in the yard
  if (v.parked) { v.state = 'home'; return false; }
  const going = (i, c) => w.own.filter(o => o !== v && o.route.from === i && o.route.cargo === c && o.state !== 'home').reduce((n, o) => n + vcapOf(S, o) - o.amt, 0);
  const cand = S.industries.filter(i => i !== w && i.def.out && !i.def.settlement && !i.def.warehouse && inWhRange(w, i))
    .flatMap(i => outsOf(S, i).filter(c => want.includes(c)).map(c => ({ i, c, n: availOut(i, c) - going(i, c) })))
    .filter(x => x.n >= 3).sort((a, b) => b.n - a.n);
  for (const x of cand) {
    const kind = kindsFor(x.c).find(k => vehOpen(S, k) && !VEHICLE[k].tech) || kindsFor(x.c).find(k => vehOpen(S, k));
    if (!kind) { if (!w.warned) { w.warned = true; S.toasts.push({ text: `${w.def.name}: ${CARGO[x.c].name} wymaga zamkniętej skrzyni (drzewko inwestycji)`, bad: true }); } continue; }
    if (!truckPath(S, w.door, x.i.door)) continue;
    if (!w.types.includes(x.c)) w.types.push(x.c);
    v.kind = kind; r.kind = kind; r.from = x.i; r.cargo = x.c; r.dist = tileDist(S, x.i.door, w.door);
    v.state = 'unload'; depart(S, v, w, x.i, lanes); return true;
  }
  v.state = 'home'; return false;
}

/** Prices a train line: stations and the track not yet laid. */
function planRail(S, from, to) {
  const sa = placeStation(S, from, to), sb = placeStation(S, to, from);
  if (sa < 0 || sb < 0) return { err: 'Brak miejsca na stację' };
  const p = railPath(S, sa, sb);
  if (!p) return { err: 'Nie da się poprowadzić torów' };
  const newTiles = p.filter(t => !S.rail[t]).length;
  const stations = (from.station < 0 ? 1 : 0) + (to.station < 0 ? 1 : 0);
  return { sa, sb, path: p, cost: newTiles * tune.track_cost + stations * tune.station_cost };
}

/** A ship's way between two piers, over water only (under bridges too). */
function waterPath(S, a, b) { return a < 0 || b < 0 ? null : astar(S, a, b, n => isWater(S, n) ? 1 : Infinity); }
/** What one more non-road vehicle costs: a ship, or a train of so many wagons. */
const buyCost = (kind, nw) => kind === 'ship' ? tune.ship_cost : trainCost(nw);

/** Creates a route with one vehicle, through waypoints (road tiles) when given; returns the route or {err}. */
function createRoute(S, from, to, kind, via, wagons) {
  via = via || [];
  if (!vehOpen(S, kind)) return { err: vehLock(S, kind) };
  const rc = routeCargo(S, from, to, kind); if (rc.err) return rc;
  const road = VEHICLE[kind].road;
  if (road && !idleCount(S, kind)) return { err: kind === 'bus' ? 'Brak wolnego autobusu. Kup go w zajezdni autobusowej.' : `Brak wolnej: ${VEHICLE[kind].name}. Kup ją w garażu.` };
  // The same way with goods: one route, its trucks of any size with the same body (a lorry and a big lorry together).
  const sameBody = r => r.kind === kind || (road && kind !== 'bus' && VEHICLE[r.kind].road && r.kind !== 'bus' && VEHICLE[r.kind].box === VEHICLE[kind].box);
  const dup = S.routes.find(r => !r.line && r.from === from && r.to === to && sameBody(r) && (r.via || []).join() === via.join());
  if (dup) return addVehicle(S, dup, wagons, kind) ? dup : { err: 'Brak pieniędzy' };
  let fwd, extra = 0, plan = null;
  if (kind === 'ship') {
    if (!from.def.port || !to.def.port) return { err: 'Statek pływa z portu do portu' };
    fwd = waterPath(S, from.pier, to.pier); if (!fwd) return { err: 'Tych portów nie łączy woda' };
  } else if (kind === 'train') {
    plan = planRail(S, from, to); if (plan.err) return plan;
    extra = plan.cost; fwd = plan.path;
  } else {
    fwd = viaPath(S, from.door, to.door, via);
    if (!fwd && via.length) return { err: 'Nie da się przejechać przez wybrane punkty' };
    if (!fwd) {
      const left = roadLeft(S, from) + roadLeft(S, to);
      return { err: left ? `Droga w budowie: jeszcze ${left} odc. (szybciej: Buduj → Infrastruktura → Droga)` : 'Brak połączenia drogowego' };
    }
  }
  const nw = trainWagons(wagons), price = extra + (road ? 0 : buyCost(kind, nw));
  if (price > 0 && S.money < price) return { err: S.money < 0 ? 'Debet: tory i pociągi kupisz po spłacie' : `Potrzeba $${Math.round(price)}` }; // a road route costs nothing: it goes even in debt
  if (plan) {
    from.station = plan.sa; to.station = plan.sb;
    for (const t of plan.path) { S.rail[t] = 1; S.trees[t] = 0; }
    S.dirty.rails = S.dirty.trees = S.dirty.inds = true;
    spend(S, extra, 'Tory i stacje');
  }
  const r = { id: S.nextId++, kind, from, to, cargo: rc.cargo, fwd, vehicles: [], today: 0, total: 0,
    dist: tileDist(S, from.door, to.door), via: kind === 'ship' ? [] : via.slice(), wagons: kind === 'train' ? nw : 0 };
  if (to.def.warehouse && !to.types.includes(rc.cargo)) to.types.push(rc.cargo);
  S.routes.push(r); addVehicle(S, r, wagons); S.sfx.push('build');
  return r;
}

/**
 * Puts one more vehicle on a route. A road vehicle comes out of the nearest garage holding one and
 * drives to the route's start; a train is bought. False when there is none idle or no money. In debt a
 * garage's idle vehicles still go out; buying (a train here, or in a garage) is refused.
 */
function addVehicle(S, r, wagons, kind) {
  if (r.line) return addLineBus(S, r);
  kind = kind || r.kind;
  let home = null, nw = 0;
  if (VEHICLE[kind].road) { home = takeIdle(S, kind, r.from); if (!home) return false; }
  else { nw = r.kind === 'train' ? trainWagons(wagons || r.wagons) : 0; const cost = buyCost(r.kind, nw); if (S.money < cost) return false; spend(S, cost, VEHICLE[r.kind].name); }
  const age = home && home.ages && home.ages[kind] && home.ages[kind].length ? home.ages[kind].pop() : 0;
  const v = { id: S.nextId++, kind, route: r, amt: 0, state: 'load', wait: 0, path: null, i: 0, f: 0, age, fuel: 1,
    x: 0, z: 0, hd: 0, still: 0, ghost: 0, hold: new Set(), home, wagons: nw };
  placeInYard(S, v, r.from);
  v.arr = S.time;
  const p = home ? truckPath(S, home.door, r.from.door) : null;
  if (p && p.length > 1) { placeInYard(S, v, home); v.path = p; v.i = 0; v.f = 0; v.dest = r.from; v.state = 'drive'; }
  r.vehicles.push(v); S.vehicles.push(v); return true;
}
/** Takes a vehicle off a route: a road vehicle goes back to its garage, a train is sold. */
function sellVehicle(S, r) {
  const v = r.vehicles.pop(); if (!v) return;
  releaseAll(S, v); S.vehicles.splice(S.vehicles.indexOf(v), 1);
  const g = v.home && S.industries.includes(v.home) ? v.home : garages(S)[0];
  if (VEHICLE[v.kind].road && g) { g.fleet[v.kind] = (g.fleet[v.kind] || 0) + 1; if (v.age) { g.ages = g.ages || {}; (g.ages[v.kind] = g.ages[v.kind] || []).push(v.age); } }
  else earn(S, buyCost(r.kind, v.wagons) * tune.sell_back, 'Sprzedaż pojazdu', null);
  if (!r.vehicles.length) S.routes.splice(S.routes.indexOf(r), 1);
}
/** A route's + button: one more of the route's kind, or of another size with the same body that is free. */
function addAnyVehicle(S, r) {
  if (r.line || !VEHICLE[r.kind].road || r.kind === 'bus') return addVehicle(S, r);
  const ks = [r.kind, ...new Set(r.vehicles.map(v => v.kind))].concat(kindsFor(r.cargo).filter(k => vehOpen(S, k)));
  const k = ks.find(k => VEHICLE[k].box === VEHICLE[r.kind].box && idleCount(S, k) > 0);
  return k ? addVehicle(S, r, 0, k) : false;
}
function deleteRoute(S, r) { while (r.vehicles.length) sellVehicle(S, r); }

function placeInYard(S, v, ind) {
  const N = S.N, k = ind.def.station || v.kind !== 'train' ? 0 : 0;
  const tile = v.kind === 'train' ? ind.station : v.kind === 'ship' ? ind.pier : ind.door;
  v.at = ind; v.path = null; v.yard = tile;
  if (v.kind === 'ship') { v.x = tile % N + 0.5; v.z = ((tile / N) | 0) + 0.5; return; } // moored at the pier
  const bx = ind.x + (ind.w || 2) / 2, bz = ind.z + (ind.h || 2) / 2, tx = tile % N + 0.5, tz = ((tile / N) | 0) + 0.5;
  v.x = tx + (bx - tx) * 0.35 + k; v.z = tz + (bz - tz) * 0.35;
}

function spend(S, amt, why) { S.money -= amt; S.today.exp += amt; S.today.by[why] = (S.today.by[why] || 0) - amt; }
function earn(S, amt, why, at) {
  S.money += amt; S.today.inc += amt; S.today.by[why] = (S.today.by[why] || 0) + amt;
  if (at) S.floaters.push({ x: at.x + 1, z: at.z + 1, text: '+$' + Math.round(amt), t: 0 });
}

// ---- Movement on lanes ------------------------------------------------------------------------
function dirOf(S, a, b) { const d = b - a; return d === 1 ? 0 : d === S.N ? 1 : d === -1 ? 2 : 3; }
const edgeKey = (S, a, b) => a * 4 + dirOf(S, a, b);

/** Builds the per-step lane occupancy: which vehicles sit on each directed edge. */
function buildLanes(S, list) {
  const m = new Map();
  for (const v of list) {
    if (!v.path || v.i >= v.path.length - 1) continue;
    const k = edgeKey(S, v.path[v.i], v.path[v.i + 1]);
    let a = m.get(k); if (!a) m.set(k, a = []); a.push(v);
  }
  return m;
}
const isJunction = (S, t) => S.road[t] && (roadDegree(S, t) > 2 || S.rail[t]);

/**
 * Asks to enter a crossing t coming from tile a. A light lets in only the direction on green;
 * lights and roundabouts let more vehicles inside at once than a plain crossing.
 */
function acquire(S, v, t, a, out, lanes) {
  if (S.rail[t] && S.road[t] && v.kind !== 'train' && S.crossBusy.has(t)) return false;
  let h = S.junction.get(t); if (!h) S.junction.set(t, h = new Set());
  if (h.has(v)) return true;
  // Do not block the box: go in only when there is room on the way out.
  if (out !== undefined && lanes) for (const o of lanes.get(edgeKey(S, t, out)) || []) if (o !== v && o.f < tune.gap + 0.12) return false;
  const c = S.ctrl.get(t);
  if (c && c.kind === 'light' && a !== undefined && dirOf(S, a, t) % 2 !== c.phase) return false;
  // Give way: from a minor way in, only into an empty crossing with nobody coming on the priority road.
  if (!c && a !== undefined && lanes && minorWay(S, a, t) && (h.size > 0 || majorComing(S, t, lanes))) return false;
  const cap = !c ? tune.junction_capacity : c.kind === 'light' ? tune.light_capacity : tune.roundabout_capacity;
  if (h.size >= cap) return false;
  h.add(v); v.hold.add(t); return true;
}
function release(S, v, t) { const h = S.junction.get(t); if (h) h.delete(v); v.hold.delete(t); }
function releaseAll(S, v) { for (const t of [...v.hold]) release(S, v, t); }

/** Moves a vehicle along its path, keeping the gap and waiting at full crossings. True on arrival. */
function moveAlong(S, v, lanes, speed, dt, rail) {
  // A train keeps its own length behind the one ahead: two wagons, or the engine and a wagon, to a tile.
  const p = v.path, gap = v.kind === 'train' ? (1 + trainWagons(v.wagons)) * 0.5 + 0.2 : tune.gap * (v.kind === 'tir' || v.kind === 'tirc' ? 1.7 : v.kind === 'bigtruck' || v.kind === 'bigtruckc' || v.kind === 'bus' ? 1.35 : 1);
  if (v.i >= p.length - 1) return true;
  let limit = speed * dt * (!rail && S.hwy[p[v.i]] && S.hwy[p[v.i + 1]] ? tune.hwy_speed : 1);
  if (rail) { v.sigWait = v.i + 1 > (v.resTo || 0) && !railReserve(S, v); if (v.sigWait) limit = Math.min(limit, Math.max(0, 0.95 - v.f)); }
  const ghost = v.ghost > 0;
  if (!ghost) {
    const here = lanes.get(edgeKey(S, p[v.i], p[v.i + 1])) || [];
    let ahead = Infinity;
    for (const o of here) if (o !== v && (o.f > v.f || (o.f === v.f && o.id < v.id))) ahead = Math.min(ahead, o.f - v.f);
    if (ahead === Infinity && v.i + 2 < p.length) {
      const nxt = lanes.get(edgeKey(S, p[v.i + 1], p[v.i + 2])) || [];
      for (const o of nxt) if (o !== v) ahead = Math.min(ahead, 1 - v.f + o.f);
    }
    limit = Math.min(limit, ahead - gap);
    if (!rail) {
      const b = p[v.i + 1], hold = tune.junction_hold;
      if (b !== p[p.length - 1] && isJunction(S, b) && v.f + limit > 1 - hold && !acquire(S, v, b, p[v.i], p[v.i + 2], lanes)) {
        limit = Math.min(limit, 1 - hold - v.f); S.jam[b] += dt;
      }
    }
  }
  // Roadworks close a tile to everyone, ghosts too: stop before it.
  if (!rail && S.block[p[v.i + 1]] && v.f <= 1 - tune.junction_hold) limit = Math.min(limit, Math.max(0, 1 - tune.junction_hold - v.f));
  limit = Math.max(0, limit);
  v.still = limit < 1e-4 ? v.still + dt : 0;
  // Stuck at roadworks: turn round and take another way if there is one.
  if (!rail && v.still > 1.5 && S.block[p[v.i + 1]]) {
    const np = pathFor(S, v, p[v.i], p[p.length - 1]);
    if (np && np.length > 1 && np[1] !== p[v.i + 1]) { releaseAll(S, v); v.path = np; v.i = 0; v.f = 0; v.still = 0; return false; }
  }
  if (v.still > 10 && !S.block[p[v.i + 1]] && !v.sigWait) { v.ghost = 1.5; v.still = 0; }
  if (v.ghost > 0) v.ghost -= dt;
  v.f += limit;
  while (v.f >= 1) {
    v.f -= 1; v.i++;
    if (v.i >= p.length - 1) { v.f = 0; return true; }
  }
  if (!rail && v.hold.size) {
    const a = p[v.i];
    for (const t of [...v.hold]) if (t !== p[v.i + 1] && (t !== a || v.f > tune.junction_hold)) release(S, v, t);
  }
  return false;
}

/** How high a deck of a viaduct is; the way up starts in the middle of the tile before it. */
const DECK = 0.36;
/** Height of a vehicle at (i, f) on its path: up on a viaduct's deck when it drives over one. */
function deckY(S, p, i, f) {
  if (!p || !S.viaCount) return 0;
  const a = p[i], b = p[i + 1]; if (b === undefined) return 0;
  const ax = spanAxis(a, b);
  if (S.via[b] === ax) return DECK * Math.min(1, Math.max(0, f * 2));
  if (S.via[a] === ax) return DECK * Math.min(1, Math.max(0, (1 - f) * 2));
  return 0;
}
/** World position on a path at (i, f), keeping to the right-hand lane. */
function posOn(S, p, i, f, lane) {
  while (f < 0 && i > 0) { i--; f += 1; }
  f = Math.max(0, f);
  const N = S.N, a = p[i], b = p[Math.min(i + 1, p.length - 1)];
  const ax = a % N + 0.5, az = ((a / N) | 0) + 0.5, bx = b % N + 0.5, bz = ((b / N) | 0) + 0.5;
  let dx = bx - ax, dz = bz - az; const len = Math.hypot(dx, dz) || 1; dx /= len; dz /= len;
  return { x: ax + (bx - ax) * f - dz * lane, z: az + (bz - az) * f + dx * lane, hd: Math.atan2(dx, dz) };
}

// ---- Route vehicles ------------------------------------------------------------------------
// ---- Simulation: fuel, age and breakdowns --------------------------------------------------------
/** Where a road vehicle can fill up: the public stations, and garages with their own station. */
const fuelStops = S => S.industries.filter(i => i.def.fuel || (i.def.garage && (i.att || []).some(a => a.kind === 'fuel')));
/** How big a vehicle's tank is next to an open truck's, from its upkeep. */
const tankOf = k => vcfg(k, 'upkeep') / tune.truck_upkeep;
/** Fills a vehicle's tank at a station and pays for it: less at a garage's own station. */
function refuel(S, v, st) {
  let need = (1 - (v.fuel ?? 1)) * tankOf(v.kind);
  if (st && st.def.garage && st.fuelStock > 0) { const take = Math.min(need, st.fuelStock); st.fuelStock -= take; need -= take; } // from the company's own stock, bought earlier
  const cost = need * tune.fuel_fill_cost * S.fuelPrice * (st && st.def.garage ? tune.fuel_own_mult : 1);
  v.fuel = 1; v.fuelAt = -1; v.fuels = (v.fuels || 0) + 1; S.sfx.push('pump');
  if (cost > 0) { spend(S, cost, 'Paliwo'); S.floaters.push({ x: v.x, z: v.z, text: '-$' + Math.round(cost) + ' paliwo', t: 0, neg: true }); }
}
/** An inspection in the garage: the vehicle stands a while, pays, and its count starts again. */
function inspect(S, v) {
  const shop = hasRepair(v);
  v.svcAt = -1; v.insp = 0; v.insps = (v.insps || 0) + 1; v.dwell = tune.insp_time * (shop ? tune.repair_time_mult : 1);
  const cost = tune.insp_cost * (1 + (v.age || 0) * tune.age_upkeep) * (shop ? tune.insp_shop_mult : 1);
  spend(S, cost, 'Przeglądy'); S.floaters.push({ x: v.x, z: v.z, text: 'Przegląd −$' + Math.round(cost), t: 0, neg: true });
}
/** Buys fuel into a garage's own station at today's price: n truck tanks. */
function buyFuelStock(S, g, n) {
  const room = tune.fuel_store_max - (g.fuelStock || 0); n = Math.min(n, room);
  if (n <= 0) return { err: 'Zbiornik stacji jest pełny' };
  const cost = n * tune.fuel_fill_cost * S.fuelPrice * tune.fuel_own_mult;
  if (S.money < cost) return { err: S.money < 0 ? 'Debet: paliwa nie kupisz' : 'Potrzeba $' + Math.round(cost) };
  g.fuelStock = (g.fuelStock || 0) + n; spend(S, cost, 'Paliwo na zapas'); S.sfx.push('pump');
  return { ok: n, cost };
}
/** The fuel price drifts a little each day, between fuel_price_min and fuel_price_max of the base price. */
function fuelDay(S) {
  S.fuelPrice = Math.max(tune.fuel_price_min, Math.min(tune.fuel_price_max, S.fuelPrice * (1 + (rng() * 2 - 1) * tune.fuel_price_vol)));
}
/** Does a vehicle's garage have a repair shop. */
const hasRepair = v => !!(v.home && (v.home.att || []).some(a => a.kind === 'repair'));
/** One hour of simulation: driving road vehicles may break down, more often as they age. */
function simHour(S) {
  for (const v of S.vehicles) {
    if (!onRoad(v) || v.state !== 'drive' || v.broken > 0) continue;
    if (v.rival) continue;
    const late = Math.max(0, (v.insp || 0) - tune.insp_days);
    const p = (tune.brk_base + tune.brk_per_day * (v.age || 0)) * (hasRepair(v) ? tune.repair_brk_mult : 1) * (1 + tune.insp_late_mult * late);
    if (rng() >= p) continue;
    v.broken = tune.brk_hours * (hasRepair(v) ? tune.repair_time_mult : 1); v.brks = (v.brks || 0) + 1;
    spend(S, tune.brk_cost * (1 + (v.age || 0) * tune.age_upkeep), 'Naprawy');
    S.floaters.push({ x: v.x, z: v.z, text: 'Awaria!', t: 0, neg: true }); S.sfx.push('clank');
  }
}
/**
 * Places the public fuel stations, 2x1 or 1x2, on free land beside streets (not motorways),
 * spread over the map. Returns how many it placed.
 */
function genFuel(S, n) {
  const N = S.N, have = S.industries.filter(i => i.def.fuel);
  let made = 0;
  for (let tries = 0; tries < 4000 && made < n; tries++) {
    const t = Math.floor(rng() * N * N); if (!street(S, t) || S.hwy[t]) continue;
    const x0 = t % N, z0 = (t / N) | 0, [w, h] = rng() < 0.5 ? [2, 1] : [1, 2];
    const [dx, dz] = DIRS[Math.floor(rng() * 4)], x = x0 + dx * (dx < 0 ? w : 1), z = z0 + dz * (dz < 0 ? h : 1);
    if (have.some(o => Math.abs(o.x - x) + Math.abs(o.z - z) < 12)) continue;
    const tiles = blockTiles(S, x, z, w, h); if (!tiles || !tiles.every(i => free(S, i) && !S.island[i])) continue;
    const ring = blockTiles(S, x - 1, z - 1, w + 2, h + 2); if (!ring || ring.some(i => S.occ[i] || S.tile[i] === T_CLOUD)) continue;
    const ind = placeIndustry(S, 'paliwo', 0, 0, { at: [x, z], size: [w, h] });
    if (ind && street(S, ind.door)) { have.push(ind); made++; } else if (ind) demolish(S, Object.assign(ind, { built: true, spent: 0 }));
  }
  return made;
}
/** Switches simulation on or off; the first time on, the fuel stations appear. */
function setSim(S, on) {
  S.sim = !!on;
  if (S.sim && !S.industries.some(i => i.def.fuel)) genFuel(S, tune.fuel_stations);
  for (const v of S.vehicles) { if (v.fuel === undefined) v.fuel = 1; if (v.age === undefined) v.age = 0; }
}

// ---- Bank loan -----------------------------------------------------------------------------------
const loanMax = S => Math.max(0, Math.round((tune.loan_max + Math.max(0, companyValue(S) + S.loan) * tune.loan_value_share) / 500) * 500);
function takeLoan(S, amt) {
  amt = Math.min(amt, loanMax(S) - S.loan); if (amt <= 0) return { err: 'Bank nie pożyczy więcej' };
  S.loan += amt; S.money += amt; S.today.by['Kredyt'] = (S.today.by['Kredyt'] || 0) + amt; S.sfx.push('coin'); return { ok: amt };
}
function repayLoan(S, amt) {
  amt = Math.min(amt, S.loan); if (amt <= 0) return { err: 'Nie masz kredytu' };
  if (S.money < amt) return { err: 'Za mało pieniędzy na spłatę' };
  S.loan -= amt; S.money -= amt; S.today.by['Spłata kredytu'] = (S.today.by['Spłata kredytu'] || 0) - amt; return { ok: amt };
}

function stepVehicle(S, v, lanes, dt) {
  const r = v.route, rail = v.kind === 'train';
  if (v.state === 'drive' && v.kind === 'ship') { // a ship sails its water path; nothing blocks it
    v.f += vcfg('ship', 'speed') * dt;
    while (v.f >= 1 && v.i < v.path.length - 1) { v.f -= 1; v.i++; }
    if (v.i >= v.path.length - 1) {
      const ind = v.dest; placeInYard(S, v, ind); v.state = ind === r.to ? 'unload' : 'load'; v.wait = 0; v.arr = S.time;
      S.sfx.push('shiphorn');
    } else { const q = posOn(S, v.path, v.i, Math.min(1, v.f), 0); v.x = q.x; v.z = q.z; v.hd = q.hd; }
    return;
  }
  if (v.state === 'drive') {
    if (v.dwell > 0) { v.dwell -= dt; v.still = 0; return; } // standing: an inspection in the garage
    if (v.broken > 0) { v.broken -= dt / tune.sec_per_hour; v.still += dt; if (v.broken <= 0) v.broken = 0; return; } // broken down: it stands where it is
    const was = v.path, at0 = v.i + v.f, sim = S.sim && !rail && !v.rival;
    const sp = vcfg(v.kind, 'speed') * (sim && (v.fuel ?? 1) <= 0 ? tune.fuel_empty_speed : 1);
    const done = moveAlong(S, v, lanes, sp, dt, rail);
    if (sim) {
      if (v.fuel === undefined) v.fuel = 1;
      if (v.path === was) v.fuel = Math.max(0, v.fuel - Math.max(0, v.i + v.f - at0) * tune.fuel_per_tile);
      if (v.fuelAt >= 0 && v.path && v.path[v.i] === v.fuelAt) refuel(S, v, v.fuelSt);
      if (v.svcAt >= 0 && v.path && v.path[v.i] === v.svcAt) inspect(S, v);
    }
    if (done && r.line) { releaseAll(S, v); lineArrive(S, v); return; }
    if (done) {
      releaseAll(S, v); const ind = v.dest; placeInYard(S, v, ind);
      v.state = ind === r.to ? 'unload' : 'load'; v.wait = 0; v.arr = S.time;
      if (v.state === 'unload' && r.cargo !== 'workers') selfUpgrade(S, ind);
    } else {
      // Stuck in traffic: now and then look for a quicker way.
      v.rr = (v.rr || 0) + dt; v.rc = (v.rc || 0) + dt;
      const own = r && !r.hidden;
      if (!rail && v.still > tune.path_recheck && v.rr > tune.path_recheck) { v.rr = 0; if (reroute(S, v) && own) r.detours = (r.detours || 0) + 1; }
      // On the move too: with a jam ahead, check now and then whether another way is quicker.
      else if (!rail && v.rc > tune.route_recheck) { v.rc = 0; if (jamAhead(S, v) >= tune.route_jam_trigger && reroute(S, v) && own) r.detours = (r.detours || 0) + 1; }
      const q = posOn(S, v.path, v.i, v.f, rail ? 0 : 0.2); v.x = q.x; v.z = q.z; v.hd = q.hd;
    }
    return;
  }
  if (v.state === 'stop') { v.wait += dt; if (v.wait > tune.stop_dwell) lineNext(S, v); return; } // a bus at a stop of its line
  if (v.state === 'home') {
    if (v.blocked) return;
    v.wait += dt;
    if (v.wait > 2) { v.wait = 0; if (v.amt > 0.5) { v.state = 'unload'; v.at = v.own; } else whDispatch(S, v, lanes); }
    return;
  }
  const ind = v.at, rate = tune.load_rate * loadMult(ind) * dt;
  if (v.state === 'load') {
    if (v.blocked) { v.wait = 0; return; } // stopped for debt: it stands at the plant until the debt is paid
    if (v.queued) return; // waiting for a free place at the plant's loading station
    v.wait += dt;
    const cap = vcapOf(S, v);
    if (r.cargo === 'workers') v.amt = Math.min(cap, Math.max(4, townOf(S, r.from).pop / 6) * (1 + stopBonus(S, townOf(S, r.from))));
    else { const take = Math.min(rate, availOut(ind, r.cargo), cap - v.amt); if (take > 0) { v.amt += take; takeOut(ind, r.cargo, take); } }
    // Full, or half full after max_wait, or anything after three times that.
    const ready = v.amt >= cap - 1e-6 || (v.wait > tune.max_wait && v.amt >= cap * tune.min_load) || (v.wait > tune.max_wait * 3 && v.amt >= 1);
    if (ready) depart(S, v, r.from, r.to, lanes);
  } else if (v.state === 'unload') {
    v.wait += dt;
    const give = Math.min(rate, v.amt);
    if (give > 0) {
      const acc = deliver(S, r, give);
      v.amt -= acc; v.pay = (v.pay || 0) + acc;
      if (acc < give - 1e-6 && v.wait > tune.max_wait) v.wait = 1e9; // destination full: go back with the rest
    }
    if (v.amt < 1e-6 || v.wait > 1e8) {
      if (v.pay && unitPay(S, r) > 0 && !r.rival) { S.floaters.push({ x: r.to.x + 1, z: r.to.z + 1, text: '+$' + Math.round(v.pay * unitPay(S, r)), t: 0 }); S.sfx.push('coin'); }
      v.incT = (v.incT || 0) + (v.pay || 0) * unitPay(S, r);
      v.pay = 0;
      if (v.own) { v.wait = 0; whDispatch(S, v, lanes); } else depart(S, v, r.to, r.from, lanes);
    }
  }
}
/** How busy the next tiles of a vehicle's way are: vehicles on them and how often they jam. */
function jamAhead(S, v) {
  const p = v.path; let n = 0;
  for (let k = v.i + 1; k < Math.min(p.length - 1, v.i + 11); k++) n += S.dens[p[k]] + Math.min(2, S.jam[p[k]] * 0.1);
  return n;
}
/** How much faster a building loads: the ore chute, and the faster-loading levels of its station. */
const loadMult = ind => (ind.upgraded === true ? 2 : 1) * (1 + tune.load_up_bonus * (ind.lst ? ind.lst.speed : 0));
/** Trucks a plant loads at once: one without a loading station, two with it, three upgraded. */
const loadSlots = ind => !ind.def.out ? Infinity : ind.lst ? ind.lst.slots : tune.load_slots;
/** Marks the trucks queueing at plants: first come, first loaded, as many as the plant has places. */
function queueLoads(S) {
  const by = new Map();
  for (const v of S.vehicles) {
    v.queued = false;
    if (v.state !== 'load' || !onRoad(v) || !v.at || !v.at.def.out) continue;
    let a = by.get(v.at); if (!a) by.set(v.at, a = []); a.push(v);
  }
  for (const [ind, a] of by) {
    a.sort((x, y) => (x.arr || 0) - (y.arr || 0) || x.id - y.id);
    const n = loadSlots(ind); a.forEach((v, k) => { v.queued = k >= n; });
    ind.queue = Math.max(0, a.length - n);
  }
  for (const ind of S.industries) if (!by.has(ind)) ind.queue = 0;
}

// ---- Plant upgrades: loading station, faster loading, yard stores, inner roads --------------------------------
/** A plant's company yard: its own tiles, its station and stores, and inner roads joined to them. */
function fieldOf(S, ind) {
  const N = S.N, k = S.industries.indexOf(ind) + 1, seen = new Set(), q = [];
  for (let i = 0; i < N * N; i++) if (S.occ[i] === k) { seen.add(i); q.push(i); }
  while (q.length) {
    const t = q.pop(), x = t % N, z = (t / N) | 0;
    for (const [dx, dz] of DIRS) {
      const n = (z + dz) * N + x + dx;
      if (inMap(S, x + dx, z + dz) && !seen.has(n) && S.priv[n]) { seen.add(n); q.push(n); }
    }
  }
  return seen;
}
const touches = (S, t, set) => DIRS.some(([dx, dz]) => { const x = t % S.N + dx, z = ((t / S.N) | 0) + dz; return inMap(S, x, z) && set.has(z * S.N + x); });
/** Tiles of a w×h block with its corner at (x, z), or null off the map. */
function blockTiles(S, x, z, w, h) {
  const out = [];
  for (let dz = 0; dz < h; dz++) for (let dx = 0; dx < w; dx++) { if (!inMap(S, x + dx, z + dz)) return null; out.push((z + dz) * S.N + x + dx); }
  return out;
}
/**
 * Where a loading station (2x1 or 1x2, both tiles against the yard) or a store (1x1 to 2x2, one tile
 * against the yard) of a plant can go, around a hovered tile. Returns {tiles, w, h} or {err}.
 */
function attachSpot(S, ind, kind, t, w, h, rot) {
  if (t < 0) return { err: 'Poza mapą' };
  const x = t % S.N, z = (t / S.N) | 0, field = fieldOf(S, ind), tries = [];
  if (kind === 'station') { if (rot) tries.push([x, z, 1, 2], [x, z - 1, 1, 2]); else tries.push([x, z, 2, 1], [x - 1, z, 2, 1]); }
  else if (kind === 'park' || kind === 'gate' || kind === 'fuel' || kind === 'repair') tries.push([x, z, 1, 1]);
  else for (let dz = 0; dz < h; dz++) for (let dx = 0; dx < w; dx++) tries.push([x - dx, z - dz, w, h]);
  let why = kind === 'station' ? 'Stacja musi przylegać do zakładu dwiema kratkami' : kind === 'park' || kind === 'fuel' || kind === 'repair' ? 'Musi przylegać do garażu' : kind === 'gate' ? 'Brama musi przylegać do zakładu albo jego drogi wewnętrznej' : 'Magazyn musi przylegać do zakładu albo jego drogi wewnętrznej';
  for (const [bx, bz, bw, bh] of tries) {
    const tiles = blockTiles(S, bx, bz, bw, bh); if (!tiles) continue;
    if (!tiles.every(i => free(S, i))) { why = 'Tu coś stoi: potrzeba wolnego miejsca'; continue; }
    const n = tiles.filter(i => touches(S, i, field)).length;
    if (kind === 'station' ? n < 2 : n < 1) continue;
    return { tiles, w: bw, h: bh, x: bx, z: bz };
  }
  return { err: why };
}
function buildAttach(S, ind, kind, spot) {
  const cost = kind === 'station' ? tune.station_cost : kind === 'park' ? tune.park_cost : kind === 'fuel' ? tune.fuelst_cost : kind === 'repair' ? tune.repair_cost : kind === 'gate' ? tune.gate_cost : tune.yard_cost * spot.tiles.length;
  if (S.money < cost) return { err: 'Potrzeba $' + cost };
  if (kind === 'station' && ind.lst) return { err: 'Ten zakład ma już stację załadunkową' };
  spend(S, cost, 'Inwestycje'); ind.spent = (ind.spent || 0) + cost;
  const k = S.industries.indexOf(ind) + 1;
  for (const t of spot.tiles) { S.occ[t] = k; S.trees[t] = 0; }
  ind.att = ind.att || []; ind.att.push({ kind, tiles: spot.tiles, x: spot.x, z: spot.z, w: spot.w, h: spot.h });
  if (kind === 'station') ind.lst = { slots: tune.station_slots, speed: 0 };
  S.gateDirty = true;
  S.dirty.inds = S.dirty.trees = true; S.sfx.push('build');
  return { ok: true };
}
/** Can an inner road go here: free land beside a company plant's yard (not a town square or garage). */
function canPrivAt(S, t) {
  if (t < 0 || !free(S, t)) return { err: S.priv[t] ? 'Tu już jest droga wewnętrzna' : 'Tu nie ma wolnego miejsca' };
  const N = S.N, x = t % N, z = (t / N) | 0;
  const ok = DIRS.some(([dx, dz]) => {
    if (!inMap(S, x + dx, z + dz)) return false; const n = (z + dz) * N + x + dx;
    if (S.priv[n]) return true;
    const ind = S.occ[n] ? S.industries[S.occ[n] - 1] : null;
    return ind && !ind.def.settlement && !ind.def.garage;
  });
  if (!ok) return { err: 'Droga wewnętrzna zaczyna się przy zakładzie albo przy innej drodze wewnętrznej' };
  if (S.money < tune.road_cost) return { err: 'Potrzeba $' + tune.road_cost };
  return { ok: true };
}
function buildPrivAt(S, t) {
  const c = canPrivAt(S, t); if (c.err) return c;
  spend(S, tune.road_cost, 'Drogi'); S.priv[t] = 1; S.trees[t] = 0; S.dirty.roads = S.dirty.trees = true; S.gateDirty = true;
  return { ok: true };
}

// ---- Company gates: goods pass between plants along inner roads, no trucks ---------------------------------
/** Can a building take a gate: a plant or a warehouse, not a town, garage or a shop that only buys. */
const gateable = ind => !ind.def.settlement && !ind.def.garage && !ind.def.sink;
/** Goods a building can hand out through a gate now. */
function gateOuts(S, ind) {
  if (ind.def.warehouse) return ind.types.filter(c => (ind.stock[c] || 0) >= 1);
  const o = []; if (ind.def.out) o.push(ind.def.out); if (out2On(S, ind)) o.push(ind.def.out2); return o;
}
/** Does a building take this good in. */
const gateTakes = (ind, c) => ind.def.warehouse ? ind.types.includes(c) : (ind.def.accepts || []).includes(c);
/**
 * Pairs of buildings whose gates share a piece of inner road (joined tile to tile), each with the goods
 * the first can pass to the second. Rebuilt when roads, gates or buildings change.
 */
function gateLinks(S) {
  if (!S.gateDirty && S.gates) return S.gates;
  const N = S.N, comp = new Int32Array(N * N).fill(-1); let id = 0;
  for (let i = 0; i < N * N; i++) {
    if (!S.priv[i] || comp[i] >= 0) continue;
    const q = [i]; comp[i] = id;
    while (q.length) { const t = q.pop(), x = t % N, z = (t / N) | 0;
      for (const [dx, dz] of DIRS) { const n = (z + dz) * N + x + dx; if (inMap(S, x + dx, z + dz) && S.priv[n] && comp[n] < 0) { comp[n] = id; q.push(n); } } }
    id++;
  }
  const by = [];
  for (const ind of S.industries) {
    const cs = new Set();
    for (const a of ind.att || []) if (a.kind === 'gate') for (const t of a.tiles) {
      const x = t % N, z = (t / N) | 0;
      for (const [dx, dz] of DIRS) { const n = (z + dz) * N + x + dx; if (inMap(S, x + dx, z + dz) && comp[n] >= 0) cs.add(comp[n]); }
    }
    ind.gateComp = cs; if (cs.size) by.push(ind);
  }
  const out = [];
  for (const a of by) for (const b of by) if (a !== b && [...a.gateComp].some(c => b.gateComp.has(c))) out.push([a, b]);
  for (const ind of S.industries) ind.gateTo = out.filter(p => p[0] === ind).map(p => p[1]);
  S.gates = out; S.gateDirty = false; return out;
}
/** One hour of gates: each joined pair passes up to gate_rate of each good the second takes, paid at gate_pay. */
function gateFlow(S) {
  for (const [a, b] of gateLinks(S)) for (const c of gateOuts(S, a)) {
    if (!gateTakes(b, c)) continue;
    const have = a.def.warehouse ? a.stock[c] || 0 : c === a.def.out2 ? a.out2 : a.out;
    const n = Math.floor(Math.min(have, tune.gate_rate)); if (n < 1) continue;
    const r = { from: a, to: b, cargo: c, dist: Math.abs(a.x - b.x) + Math.abs(a.z - b.z), today: 0, total: 0, gate: true };
    const took = deliver(S, r, n); if (took <= 0) continue;
    takeOut(a, c, took);
    a.gateOut = (a.gateOut || 0) + took; b.gateIn = (b.gateIn || 0) + took;
  }
}

function unitPay(S, r) {
  const share = r.kind === 'ship' ? tune.ship_pay : r.to.def.warehouse ? (r.from.def.warehouse ? 0 : tune.wh_pay) : r.to.def.payMult || 1;
  return share * (r.gate ? tune.gate_pay : 1) * CARGO[r.cargo].price * tune.price_scale * (1 + r.dist / tune.dist_bonus_tiles);
}

/** Hands cargo to the destination; pays for what it takes. Returns the amount taken. */
function deliver(S, r, amt) {
  const ind = r.to, c = r.cargo;
  let take = amt;
  if (ind.def.warehouse) { take = Math.max(0, Math.min(amt, whCap(ind) - (ind.stock[c] || 0))); ind.stock[c] = (ind.stock[c] || 0) + take; }
  else if (c === 'workers' && !ind.def.settlement) { ind.workers = Math.min(30, ind.workers + amt); }
  else if (c === 'workers') townOf(S, ind).growth += amt * tune.growth_per_bread * 0.25; // visitors: a little growth
  else if (!ind.def.sink) { take = Math.max(0, Math.min(amt, storeCap(ind) - (ind.stock[c] || 0))); ind.stock[c] = (ind.stock[c] || 0) + take; }
  else if (ind.def.settlement) { // a market takes so much of each good a day
    if (!ind.took) ind.took = {};
    take = Math.max(0, Math.min(amt, demandOf(S, ind, c) - (ind.took[c] || 0))); ind.took[c] = (ind.took[c] || 0) + take;
  }
  if (take <= 0) return 0;
  if (r.rival) { const pay = take * unitPay(S, r); S.rival.money += pay; S.rival.inc += pay; r.today += take; r.total += take; return take; }
  if (S.contracts.length) contractDeliver(S, ind, c, take);
  if (ind.def.sink) { const TT = townFor(S, ind); if (needsOf(TT)[c]) { TT.got[c] = (TT.got[c] || 0) + take; TT.growth += take * tune.growth_per_need; } }
  const key = ind.type + '_' + c;
  S.delivered[key] = (S.delivered[key] || 0) + take; r.today += take; r.total += take;
  S.today.inc += 0;
  const pay = take * unitPay(S, r);
  S.money += pay; S.today.inc += pay; r.incT = (r.incT || 0) + pay; S.today.by[CARGO[c].name] = (S.today.by[CARGO[c].name] || 0) + pay;
  const T = S.town;
  if (c === 'chleb' || c === 'meble' || ind.type === 'biblioteka') townOf(S, ind).growth += take * tune.growth_per_bread;
  if (c === 'deski' && ind.type === 'rynek') T.growth += take * tune.growth_per_planks;
  if (ind.type === 'sklep') T.growth += take * tune.growth_per_material;
  return take;
}

function depart(S, v, from, to, lanes) {
  const r = v.route, rail = !onRoad(v);
  const p = rail ? (to === r.to ? r.fwd : r.fwd.slice().reverse())
    : viaPath(S, from.door, to.door, to === r.to ? r.via : (r.via || []).slice().reverse());
  if (!p || p.length < 2) {
    v.wait = 0; v.noWay = (v.noWay || 0) + 1;
    if (v.noWay === 120 && !r.warned) { r.warned = true; S.toasts.push({ text: `Trasa ${nameOf(S, r.from)} → ${nameOf(S, r.to)}: brak przejazdu (roboty albo punkt przejazdu odcina drogę)`, bad: true }); }
    return;
  }
  v.noWay = 0; r.warned = false;
  // Simulation: low on fuel, it calls at the nearest station on the way.
  let pp = p; v.fuelAt = -1; v.svcAt = -1;
  const via = to === r.to ? r.via || [] : (r.via || []).slice().reverse();
  if (S.sim && !rail && !v.rival && (v.fuel ?? 1) < tune.fuel_low) {
    const st = fuelStops(S).sort((a, b) => tileDist(S, from.door, a.door) - tileDist(S, from.door, b.door))[0];
    const q = st && viaPath(S, from.door, to.door, [st.door].concat(via));
    if (q && q.length > 1) { pp = q; v.fuelAt = st.door; v.fuelSt = st; }
  }
  // Due an inspection: on the way back it calls at its own garage (warehouse trucks at their warehouse).
  if (S.sim && !rail && !v.rival && (v.insp || 0) >= tune.insp_days && v.home && S.industries.includes(v.home) && to === r.from && !v.own) {
    const q = viaPath(S, from.door, to.door, (v.fuelAt >= 0 ? [v.fuelAt] : []).concat([v.home.door], via));
    if (q && q.length > 1) { pp = q; v.svcAt = v.home.door; }
  }
  // Leave the yard only when the first edge has room.
  const here = lanes.get(edgeKey(S, pp[0], pp[1])) || [];
  if (here.some(o => o.f < tune.gap * 1.5)) return;
  v.path = pp; v.i = 0; v.f = 0; v.dest = to; v.state = 'drive'; v.wait = 0; v.still = 0; v.resTo = 0; v.lastStop = -1;
}

// ---- Cars ------------------------------------------------------------------------------------
const CAR_COLORS = ['#f28c8c', '#8cc7f2', '#f2d38c', '#a7e0b5', '#d4b3f0', '#ffffff', '#f6a96b', '#7f9bb3'];
/** Rush-hour curve: peak around 7-9 and 16-18, quiet at night. */
function trafficCurve(h) {
  const peak = Math.max(Math.exp(-((h - 8) ** 2) / 2.2), Math.exp(-((h - 17) ** 2) / 2.2));
  const day = h >= 6 && h <= 21 ? tune.day_traffic : tune.night_traffic;
  return Math.max(day, peak);
}

/**
 * Share of homes (by floors) a bus serves: the house stands in the square round a stop
 * (stop_reach tiles each way) on a line that has buses. 0..1.
 */
function busCoverage(S) {
  const N = S.N, R = tune.stop_reach, near = new Uint8Array(N * N);
  const used = new Set(); for (const r of S.routes) if (r.line && r.vehicles.length) for (const t of r.line) used.add(t);
  for (const t of used) { const x = t % N, z = (t / N) | 0;
    for (let dz = -R; dz <= R; dz++) for (let dx = -R; dx <= R; dx++) if (inMap(S, x + dx, z + dz)) near[(z + dz) * N + x + dx] = 1; }
  let all = 0, got = 0; for (const hs of S.houses) { const w = hs.floors || 1; all += w; if (near[hs.i]) got += w; }
  return all ? got / all : 0;
}

function spawnCars(S, dt, lanes) {
  // Buses take people off the streets in proportion to the homes in reach of their stops, cars stay at least 70%.
  S.covT = (S.covT || 0) - dt; if (S.covT <= 0) { S.busCov = busCoverage(S); S.covT = 2; }
  const cut = 1 - Math.min(0.3, tune.bus_car_cut) * (S.busCov || 0);
  // Bigger towns bring more cars, but slower than people: blocks and towers would jam every street.
  const h = hourOf(S), pp = S.pop > 300 ? 300 * Math.pow(S.pop / 300, 0.5) : S.pop, rate = cut * tune.car_rate * pp * trafficCurve(h) / tune.sec_per_hour;
  S.carAcc += rate * dt;
  let tries = 0;
  while (S.carAcc >= 1 && tries++ < 6) {
    S.carAcc -= 1;
    if (S.cars.length >= tune.max_cars || !S.houses.length) continue;
    const hs = S.houses[Math.floor(rng() * S.houses.length)]; if (hs.door < 0 || !S.road[hs.door]) continue;
    let dest; const roll = rng();
    if (roll < 0.45) { const o = S.houses[Math.floor(rng() * S.houses.length)]; dest = o.door; }
    else { const inds = S.industries; dest = inds[Math.floor(rng() * inds.length)].door; }
    if (dest < 0 || dest === hs.door || !S.road[dest]) continue;
    const morning = h < 12, a = morning ? hs.door : dest, b = morning ? dest : hs.door;
    const p = roadPath(S, a, b); if (!p || p.length < 3) continue;
    const here = lanes.get(edgeKey(S, p[0], p[1])) || [];
    if (here.some(o => o.f < tune.gap)) continue;
    const car = { id: S.nextId++, kind: 'car', path: p, i: 0, f: 0, x: 0, z: 0, hd: 0, still: 0, ghost: 0, hold: new Set(),
      color: CAR_COLORS[Math.floor(rng() * CAR_COLORS.length)], life: 0 };
    S.cars.push(car); here.push(car); lanes.set(edgeKey(S, p[0], p[1]), here);
  }
  S.carAcc = Math.min(S.carAcc, 3);
}

// ---- Industries --------------------------------------------------------------------------------
/** Stock of an input, counting its stand-in (charcoal for coal). */
const haveIn = (ind, c) => (ind.stock[c] || 0) + (ind.def.alt && ind.def.alt[c] ? ind.stock[ind.def.alt[c]] || 0 : 0);
/** Uses up an input, the real one first, then its stand-in. */
function useIn(ind, c, n) {
  const a = Math.min(n, ind.stock[c] || 0); ind.stock[c] = (ind.stock[c] || 0) - a;
  const alt = ind.def.alt && ind.def.alt[c]; if (alt && n - a > 0) ind.stock[alt] = Math.max(0, (ind.stock[alt] || 0) - (n - a));
}
function stepIndustry(S, ind, dt) {
  const d = ind.def; if (!d.out) return;
  const hours = dt / tune.sec_per_hour, cap = storeCap(ind);
  ind.workers = Math.max(0, ind.workers - tune.workers_decay * hours);
  if (d.primary && !d.water) growDeposit(S, ind);
  let mult = tune.prod_scale * (1 + tune.workers_bonus * Math.min(1, ind.workers / 30)) * prodMult(ind);
  const boosted = d.boost && (ind.stock[d.boost] || 0) > 0.05;
  if (boosted) mult *= 1 + tune.tools_bonus;
  let can = d.rate * mult * hours;
  can = Math.min(can, Math.max(0, cap - ind.out));
  ind.noInput = false;
  if (d.inputs) for (const c in d.inputs) {
    const have = haveIn(ind, c) / d.inputs[c];
    if (have < can) can = have;
    if (haveIn(ind, c) < d.inputs[c]) ind.noInput = true;
  }
  can = Math.max(0, can);
  if (d.inputs) for (const c in d.inputs) useIn(ind, c, can * d.inputs[c]);
  if (boosted) ind.stock[d.boost] = Math.max(0, ind.stock[d.boost] - can * 0.25);
  ind.out += can; S.made[d.out] = (S.made[d.out] || 0) + can;
  ind.full = ind.out >= cap - 0.5;
  // The second product (sweet pastries, raw milk), once its investment is bought.
  if (out2On(S, ind)) {
    let c2 = d.rate2 * mult * hours; c2 = Math.min(c2, Math.max(0, cap - ind.out2));
    if (d.inputs2) for (const c in d.inputs2) c2 = Math.min(c2, (ind.stock[c] || 0) / d.inputs2[c]);
    c2 = Math.max(0, c2);
    if (d.inputs2) for (const c in d.inputs2) ind.stock[c] -= c2 * d.inputs2[c];
    ind.out2 += c2; S.made[d.out2] = (S.made[d.out2] || 0) + c2; if (c2 > 0) can += c2;
  }
  // A plant whose product is still locked in the tree sells it on the spot, cheaper, so its supply route still pays.
  if (d.localSale && !cargoOpen(S, d.out) && ind.out >= tune.locked_sale_at) {
    const n = Math.floor(ind.out); ind.out -= n;
    earn(S, n * CARGO[d.out].price * tune.price_scale * tune.locked_sale, 'Sprzedaż na miejscu', ind);
  }
  ind.working = can > 0 ? 1.2 : Math.max(0, ind.working - dt);
  if (ind.full || (d.inputs && ind.noInput && ind.out < 1)) ind.noInput = d.inputs ? ind.noInput : false;
}

/** How much more a plant makes: tiles its deposit has spread, times it enlarged itself. */
const prodMult = ind => (1 + tune.deposit_bonus * (ind.fields || []).length) * (1 + tune.selfup_bonus * (ind.self || 0));
/**
 * A mine, forest or farm worked long enough spreads one more tile (a hidden, random number of units
 * taken out): the forest grows a tile of trees, the quarry a new pit. Each tile adds to production.
 */
function growDeposit(S, ind) {
  if (ind.growAt === undefined) ind.growAt = tune.deposit_units * (0.7 + rng() * 0.8);
  if (ind.used < ind.growAt || ind.fields.length >= tune.deposit_max) return;
  ind.growAt = ind.used + tune.deposit_units * (0.7 + rng() * 0.8);
  const N = S.N, k = S.industries.indexOf(ind) + 1, cand = [];
  for (let i = 0; i < N * N; i++) {
    if (S.occ[i] !== k || i === ind.pier) continue;
    for (const [dx, dz] of DIRS) { const x = i % N + dx, z = ((i / N) | 0) + dz, n = z * N + x; if (inMap(S, x, z) && free(S, n) && n !== ind.door && !S.island[n] && !cand.includes(n)) cand.push(n); }
  }
  if (!cand.length) return;
  const t = cand[Math.floor(rng() * cand.length)];
  ind.fields.push(t); S.occ[t] = k; S.trees[t] = ind.type === 'las' ? 3 : 0;
  S.dirty.inds = S.dirty.trees = true;
  S.toasts.push({ text: `${ind.def.name}: złoże powiększyło się o pole (+${Math.round(tune.deposit_bonus * 100)}% wydobycia)`, pos: true });
}
/** A processing plant counts the deliveries it gets; after a hidden, random, large number it enlarges itself. */
function selfUpgrade(S, ind) {
  if (!ind.def.inputs || ind.def.warehouse) return;
  ind.deliv = (ind.deliv || 0) + 1;
  if (ind.selfAt === undefined) ind.selfAt = Math.round(tune.selfup_min + rng() * Math.max(0, tune.selfup_max - tune.selfup_min));
  if ((ind.self || 0) >= tune.selfup_levels || ind.deliv < ind.selfAt) return;
  ind.self = (ind.self || 0) + 1;
  ind.selfAt = ind.deliv + Math.round((tune.selfup_min + rng() * Math.max(0, tune.selfup_max - tune.selfup_min)) * 1.6);
  S.dirty.inds = true; S.sfx.push('build');
  S.toasts.push({ text: `${ind.def.name} sam się rozbudował: +${Math.round(tune.selfup_bonus * 100)}% produkcji`, at: ind, goal: true });
}

// ---- Towns and villages -------------------------------------------------------------------------
const townOf = (S, ind) => ind.town || S.town;
// ---- Town sizes and needs ------------------------------------------------------------------------
const tierOf = T => TOWN_TIERS[T.tier || 0];
const tierCap = T => tierOf(T).pop * tune.town_pop_scale;
/** What a town needs each day to move up to the next size: {cargo: units}. */
/** A town's daily needs. Food is one need: flour until the bakery is bought (Żywność II), bread from then on. */
function needsOf(T) {
  const n = {}, d = Object.assign({}, tierOf(T).needs);
  if (d.maka || d.chleb) { const f = Math.max(d.maka || 0, d.chleb || 0); delete d.maka; delete d.chleb; d[typeof S !== 'undefined' && S && S.tech && S.tech.piekarnia ? 'chleb' : 'maka'] = f; }
  for (const c in d) n[c] = Math.max(1, Math.round(d[c] * tune.need_scale)); return n;
}
const housePeople = h => h.floors * tune.house_people * HOUSE_KINDS[h.kind || 'dom'].mult;
/** The town a building serves: its own, the one it stands in, or the main town. */
const townFor = (S, ind) => ind.town || townAt(S, ind.x + (ind.w || 2) / 2, ind.z + (ind.h || 2) / 2) || S.town;
/** The markets (settlement sinks) of a town. */
const marketsOf = (S, T) => S.industries.filter(i => i.def.settlement && i.town === T);
/** Units of a good a market takes in a day: its own share, larger in bigger towns; a village market half. */
function demandOf(S, ind, c) {
  const f = ind.dem && ind.dem[c] ? ind.dem[c] : 1;
  return Math.round(tune.market_demand * f * (1 + tune.market_tier_bonus * townOf(S, ind).tier) * (ind.type === 'osiedle' ? 0.5 : 1));
}
/** A house kind the town builds new: its smallest, now and then the next. */
function newHouseKind(T) { const ks = tierOf(T).houses; return ks.length > 1 && rng() < 0.3 ? ks[1] : ks[0]; }
/** Rebuilds a house of the town into a bigger kind its size allows (closer in for blocks and towers), else adds a floor. */
function rebuildHouse(S, T) {
  const mine = S.houses.filter(h => h.town === T); if (!mine.length) return false;
  const allowed = tierOf(T).houses;
  for (let k = 0; k < 6; k++) {
    const h = mine[Math.floor(rng() * mine.length)], K = HOUSE_KINDS[h.kind || 'dom'];
    const d = Math.hypot(h.i % S.N - T.cx, ((h.i / S.N) | 0) - T.cz) / Math.max(3, T.radius);
    const next = HOUSE_ORDER.slice(HOUSE_ORDER.indexOf(h.kind || 'dom') + 1).find(n => allowed.includes(n) && d <= HOUSE_KINDS[n].near);
    if (next && rng() < 0.6) { h.kind = next; h.floors = HOUSE_KINDS[next].min + Math.floor(rng() * (HOUSE_KINDS[next].max - HOUSE_KINDS[next].min + 1)); S.dirty.houses = true; return true; }
    if (h.floors < K.max) { h.floors++; S.dirty.houses = true; return true; }
  }
  return false;
}
/** A town moves up a size: wider streets allowed, bigger houses, more market room; a second market from second_market_tier. */
function tierUp(S, T) {
  T.tier++; T.maxR = Math.max(T.maxR, tierOf(T).maxR);
  S.toasts.push({ text: `${T.name} rośnie: teraz ${tierOf(T).name}`, goal: true });
  if (T.tier >= tune.second_market_tier && marketsOf(S, T).length < 2) {
    const m = placeIndustry(S, 'rynek', Math.max(3, Math.round(T.radius * 0.45)), Math.max(5, T.radius), { near: [T.cx, T.cz], clear: true });
    if (m) { m.town = T; m.def = Object.assign({}, INDUSTRY.rynek, { name: 'Centrum ' + T.name + ' II' }); S.toasts.push({ text: `${T.name}: powstało drugie centrum`, at: m }); }
  }
  S.dirty.inds = true;
}
/** At midnight: were the town's needs met today? A town at its ceiling with needs met moves up. */
function townDay(S, T) {
  const need = needsOf(T);
  T.last = Object.assign({}, T.got); T.met = Object.keys(need).every(c => (T.got[c] || 0) >= need[c]); T.got = {};
  if (T.met && T.tier < TOWN_TIERS.length - 1 && T.pop >= tierCap(T) * 0.85) tierUp(S, T);
}

function growTown(S, T) {
  const roll = rng();
  if (roll < tune.house_rebuild && rebuildHouse(S, T)) return;
  if (roll < 0.85 && tryHouse(S, T)) return;
  if (S.builds.some(b => b.town === T)) { T.growth += 0.5; return; } // wait for the street being built
  if (!extendRoad(S, T)) { T.radius = Math.min(T.maxR, T.radius + 1); }
  tryHouse(S, T);
}
function tryHouse(S, T) {
  const N = S.N, cand = [];
  for (let z = T.cz - T.radius; z <= T.cz + T.radius; z++) for (let x = T.cx - T.radius; x <= T.cx + T.radius; x++) {
    if (!inMap(S, x, z)) continue; const i = z * N + x;
    if (S.tile[i] !== T_GRASS || !free(S, i) || !besidePlanned(S, i)) continue;
    if (Math.hypot(x - T.cx, z - T.cz) > T.radius) continue;
    cand.push(i);
  }
  if (!cand.length) return false;
  cand.sort((a, b) => Math.hypot(a % N - T.cx, ((a / N) | 0) - T.cz) - Math.hypot(b % N - T.cx, ((b / N) | 0) - T.cz));
  const pick = cand[Math.floor(Math.pow(rng(), 2) * cand.length)];
  const kind = newHouseKind(T); addHouse(S, pick, HOUSE_KINDS[kind].min, T, kind); return true;
}
/** Pushes a new street out of the town edge, 3-6 tiles, never alongside another road. */
function extendRoad(S, T) {
  const N = S.N;
  for (let attempt = 0; attempt < 60; attempt++) {
    const x0 = T.cx + Math.round((rng() * 2 - 1) * (T.radius + 1)), z0 = T.cz + Math.round((rng() * 2 - 1) * (T.radius + 1));
    if (!inMap(S, x0, z0) || !(S.road[z0 * N + x0] || S.plan[z0 * N + x0])) continue;
    const [dx, dz] = DIRS[Math.floor(rng() * 4)];
    if (Math.hypot(x0 + dx * 3 - T.cx, z0 + dz * 3 - T.cz) < Math.hypot(x0 - T.cx, z0 - T.cz)) continue;
    const len = (T.main ? 3 : 2) + Math.floor(rng() * 4), tiles = [];
    for (let s = 1; s <= len; s++) {
      const x = x0 + dx * s, z = z0 + dz * s; if (!inMap(S, x, z)) break;
      const i = z * N + x;
      if (S.hwy[i] || S.ramp[i] || S.bridge[i]) break;
      if (S.road[i] || S.plan[i]) { tiles.push(i); break; }
      if (isWater(S, i)) { // a town bridges a river straight over, if land waits on the far bank
        const b = (z + dz) * N + x + dx;
        if (S.wplan[i] === W_RIVER && !S.rail[i] && inMap(S, x + dx, z + dz) && (free(S, b) || street(S, b))) { tiles.push(i); continue; }
        break;
      }
      if (!free(S, i) || S.tile[i] === T_CLOUD) break;
      const sides = [[dz, dx], [-dz, -dx]].some(([sx, sz]) => inMap(S, x + sx, z + sz) && (S.road[(z + sz) * N + x + sx] || S.plan[(z + sz) * N + x + sx]));
      if (sides && s > 1) break;
      tiles.push(i);
    }
    while (tiles.length && isWater(S, tiles[tiles.length - 1])) tiles.pop(); // never end on a bridge
    const fresh = tiles.filter(t => !S.road[t] && !S.plan[t]);
    if (fresh.length < 2) continue;
    planRoad(S, fresh, null, T);
    const far = Math.max(...fresh.map(t => Math.hypot(t % N - T.cx, ((t / N) | 0) - T.cz)));
    T.radius = Math.min(T.maxR, Math.max(T.radius, Math.ceil(far)));
    return true;
  }
  return false;
}
const VILLAGE_NAMES = ['Dębowo', 'Zielonka', 'Brzozów', 'Kamionka', 'Sosnowo', 'Lipki', 'Olszyny', 'Jodłowa', 'Grabie', 'Wierzbno', 'Bukowiec', 'Jaworze', 'Modrzew', 'Klonowo', 'Wrzosy', 'Malinów'];
/** Maybe founds a village beside a new plant: a bus-stop square, a few streets and houses. */
function maybeVillage(S, ind) {
  if (rng() >= tune.village_chance) return null;
  if (S.towns.some(T => Math.hypot(T.cx - ind.x, T.cz - ind.z) < tune.village_gap + (T.main ? T.radius : 0))) return null;
  const hub = placeIndustry(S, 'osiedle', 3, 6, { near: [ind.x, ind.z] });
  if (!hub) return null;
  return foundVillage(S, hub);
}
/** Makes a village round a placed square: its name, a few streets and houses. */
function foundVillage(S, hub) {
  const used = new Set(S.towns.map(T => T.name)), names = VILLAGE_NAMES.filter(n => !used.has(n));
  const T = { cx: hub.x, cz: hub.z, radius: 3, growth: 0, pop: 0, maxR: TOWN_TIERS[0].maxR, hub, tier: 0, got: {}, met: false, last: {},
    name: names.length ? names[Math.floor(rng() * names.length)] : 'Osiedle ' + S.towns.length };
  hub.town = T; hub.def = Object.assign({}, INDUSTRY.osiedle, { name: 'Centrum ' + T.name }); S.towns.push(T);
  for (let k = 0; k < 3; k++) extendRoad(S, T);
  for (let k = 0; k < tune.village_houses; k++) if (!tryHouse(S, T)) { extendRoad(S, T); tryHouse(S, T); }
  return T;
}
/**
 * A plant's full name: its kind and the nearest town (Las Kamionka). Two of a kind by one town get the side
 * of the town they stand on, as seen on the screen at the start (Las Kamionka zachód / wschód, północ / południe).
 * Buildings the player puts up keep their own names (Magazyn 1); town centres are named already.
 */
function nameOf(S, ind) {
  const key = S.industries.length + ':' + S.towns.length;
  if (S.namesKey !== key) { S.namesKey = key; S.names = plantNames(S); }
  return S.names.get(ind) || ind.def.name.replace(' (miasto)', '');
}
function plantNames(S) {
  const out = new Map(), groups = new Map();
  for (const ind of S.industries) {
    if (ind.built || ind.def.settlement || ind.def.warehouse || ind.def.garage || ind.def.fuel) continue;
    const cx = ind.x + (ind.w || 2) / 2, cz = ind.z + (ind.h || 2) / 2;
    let T = null, best = Infinity; for (const t of S.towns) { const d = Math.hypot(t.cx - cx, t.cz - cz); if (d < best) { best = d; T = t; } }
    if (!T) continue;
    const k = ind.type + '|' + T.name; if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push({ ind, T, u: -((cx - T.cx) + (cz - T.cz)), r: (cx - T.cx) - (cz - T.cz) }); // u: up the screen, r: right
  }
  const side4 = o => Math.abs(o.u) >= Math.abs(o.r) ? (o.u > 0 ? 'północ' : 'południe') : (o.r > 0 ? 'wschód' : 'zachód');
  const side8 = o => { const a = Math.atan2(o.u, o.r), k = ((Math.round(a / (Math.PI / 4)) % 8) + 8) % 8;
    return ['wschód', 'północny wschód', 'północ', 'północny zachód', 'zachód', 'południowy zachód', 'południe', 'południowy wschód'][k]; };
  for (const list of groups.values()) {
    const base = o => o.ind.def.name.replace(' (miasto)', '') + ' ' + o.T.name;
    if (list.length === 1) { out.set(list[0].ind, base(list[0])); continue; }
    let names = list.map(side4);
    if (new Set(names).size < names.length) names = list.map(side8);
    const seen = {};
    list.forEach((o, k) => { const n = names[k]; seen[n] = (seen[n] || 0) + 1; out.set(o.ind, base(o) + ' ' + n + (names.filter(x => x === n).length > 1 ? ' ' + seen[n] : '')); });
  }
  return out;
}
/** Kinds the company can meet now: the starting chain and every chain bought. */
function openKinds(S) {
  const set = new Set(['las', 'tartak']);
  for (const t of TECH) if (S.tech[t.id]) for (const k of t.spawn || []) if (!INDUSTRY[k].civic) set.add(k);
  return [...set];
}
/** A new source or plant of a kind already open, somewhere on the land; maybe with a village. */
function spawnRandom(S) {
  const kinds = openKinds(S).filter(k => S.industries.filter(i => i.type === k).length < tune.max_per_type);
  if (!kinds.length) return null;
  const type = kinds[Math.floor(rng() * kinds.length)];
  const ind = placeIndustry(S, type, tune.town_reserve, landReach(S), { forest: type === 'las' });
  if (!ind) return null;
  const T = maybeVillage(S, ind);
  S.toasts.push({ text: 'Nowy zakład: ' + ind.def.name + (T ? ' i osiedle ' + T.name : '') });
  return ind;
}

// ---- Tech, goals, the day ----------------------------------------------------------------------
function canBuy(S, t) { return !S.tech[t.id] && t.req.every(r => S.tech[r]) && S.money >= t.cost; }
function buyTech(S, t) {
  if (!canBuy(S, t)) return false;
  const before = Object.keys(VEHICLE).filter(k => VEHICLE[k].road && k !== 'bus' && vehOpen(S, k));
  spend(S, t.cost, 'Inwestycje'); S.tech[t.id] = true; S.unlocks++;
  const fresh = Object.keys(VEHICLE).filter(k => VEHICLE[k].road && k !== 'bus' && vehOpen(S, k) && !before.includes(k));
  if (fresh.length) S.toasts.push({ text: 'Odblokowano nowe ciężarówki: ' + fresh.map(k => VEHICLE[k].name).join(', '), pos: true });
  growLand(S, tune.land_per_unlock);
  const dMax0 = landReach(S), dMin = Math.min(tune.town_reserve + tune.far_step * S.unlocks, dMax0 - 6);
  for (const type of t.spawn || []) {
    const civic = INDUSTRY[type].civic;
    if (civic && S.industries.some(i => i.type === type)) continue;
    const ind = civic
      ? placeIndustry(S, type, 4, S.town.radius + 2)
      : placeIndustry(S, type, dMin, Math.min(dMin + 9, dMax0));
    const T = ind && !civic ? maybeVillage(S, ind) : null;
    if (ind) S.toasts.push({ text: 'Nowy zakład: ' + ind.def.name + (T ? ' i osiedle ' + T.name : ''), at: ind });
  }
  return true;
}
const hourOf = S => (tune.start_hour + S.time / tune.sec_per_hour) % 24;
function companyValue(S) {
  let v = S.money - S.loan + S.vehicles.reduce((s, v) => s + (v.rival ? 0 : vcfg(v.kind, 'cost') * tune.sell_back), 0);
  for (const g of garages(S)) for (const k in g.fleet) v += g.fleet[k] * vcfg(k, 'cost') * tune.sell_back;
  return v;
}

// ---- Debt ---------------------------------------------------------------------------------------------
/** A vehicle that stands and costs no upkeep: switched off at its warehouse, or stopped for debt at a plant. */
const vehStopped = v => (v.parked && v.state === 'home') || (v.blocked && (v.state === 'load' || v.state === 'home'));
/** In debt the player buys nothing (every price is above a negative balance); each further debt_step stops one more truck, newest first. */
function applyDebt(S) {
  const n = S.money < 0 ? Math.floor(-S.money / tune.debt_step) : 0;
  const trucks = S.vehicles.filter(v => VEHICLE[v.kind] && VEHICLE[v.kind].box && !v.rival).sort((a, b) => b.id - a.id);
  const was = S.vehicles.filter(v => v.blocked).length;
  trucks.forEach((v, k) => { v.blocked = k < n; });
  const now = Math.min(n, trucks.length);
  if (now > was) S.toasts.push({ text: `Debet ${'$' + Math.round(-S.money)}: zatrzymano ${now} ${now === 1 ? 'ciężarówkę' : 'ciężarówek'}. Spłać, by ruszyły.`, warn: true, bad: true });
  if (now < was && !now) S.toasts.push({ text: 'Debet spłacony: wszystkie ciężarówki znów jeżdżą', pos: true });
  if (S.money < 0 && !S.inDebt) S.toasts.push({ text: 'Debet: zakupy zablokowane do spłaty', warn: true, bad: true });
  S.inDebt = S.money < 0;
}

// ---- Demolition -----------------------------------------------------------------------------------------
/** Buildings the player put up and may pull down. */
const canDemolish = ind => !!(ind && ind.built);
/**
 * Pulls down a player's building: its routes end, its idle and own vehicles are sold off, its tiles
 * are freed, and demolish_refund of what it cost (with upgrades) comes back.
 */
function demolish(S, ind) {
  if (!canDemolish(ind)) return { err: 'Burzyć można tylko budynki postawione przez gracza' };
  const k = S.industries.indexOf(ind) + 1; if (!k) return { err: 'Brak budynku' };
  S.industries.splice(k - 1, 1);
  for (let i = 0; i < S.occ.length; i++) { if (S.occ[i] === k) S.occ[i] = 0; else if (S.occ[i] > k) S.occ[i]--; }
  for (const r of S.routes.filter(r => r.from === ind || r.to === ind)) deleteRoute(S, r);
  for (const v of S.vehicles.filter(v => v.own === ind)) { releaseAll(S, v); S.vehicles.splice(S.vehicles.indexOf(v), 1); }
  for (const v of S.vehicles) if (v.home === ind) v.home = garages(S)[0] || null;
  let back = (ind.spent || 0) * tune.demolish_refund;
  if (ind.fleet) for (const kd in ind.fleet) back += ind.fleet[kd] * vcfg(kd, 'cost') * tune.sell_back;
  earn(S, back, 'Wyburzenie', null);
  S.dirty.inds = S.dirty.roads = true; S.gateDirty = true; S.pathCache.clear(); S.sfx.push('build');
  return { ok: Math.round(back) };
}

// ---- Simulation: contracts with a deadline ---------------------------------------------------------------
/**
 * Now and then a buyer orders an amount of a good by a deadline: on time pays a bonus, late costs a
 * penalty. A buyer is a plant or a town centre that takes the good, with a producer of it on the map.
 */
function newContract(S) {
  const made = new Set(); for (const i of S.industries) if (i.def.out && !i.def.warehouse) for (const c of outsOf(S, i)) made.add(c);
  const cands = [];
  for (const ind of S.industries) {
    if (ind.def.warehouse || ind.def.garage || ind.def.fuel || ind.def.port) continue;
    for (const c of ind.def.accepts || []) if (made.has(c) && c !== 'workers' && !S.contracts.some(k => k.to === ind && k.cargo === c)) cands.push([ind, c]);
  }
  if (!cands.length) return null;
  const [to, c] = cands[Math.floor(rng() * cands.length)];
  const amt = Math.max(10, Math.round(tune.contract_amt * (0.6 + rng() * 0.8) / 5) * 5), hours = tune.contract_hours;
  const val = amt * CARGO[c].price * tune.price_scale;
  const k = { id: S.nextId++, to, cargo: c, amt, got: 0, ok: false, offerUntil: S.time + tune.contract_offer_h * tune.sec_per_hour, until: 0, hours, bonus: Math.round(val * tune.contract_bonus), fine: Math.round(val * tune.contract_fine) };
  S.contracts.push(k);
  S.toasts.push({ text: `Oferta kontraktu: ${amt} szt. ${CARGO[c].name.toLowerCase()} do: ${to.def.name} w ${hours} h. Premia ${'$' + k.bonus}, kara ${'$' + k.fine}. Przyjmij w zakładce Cele.` });
  return k;
}
/** The player takes an offer: from now the clock runs. */
function acceptContract(S, k) { if (!k || k.ok) return false; k.ok = true; k.until = S.time + k.hours * tune.sec_per_hour; return true; }
/** Counts a delivery towards the contracts it fits. */
function contractDeliver(S, ind, c, n) {
  for (const k of S.contracts) if (k.ok && k.to === ind && k.cargo === c && !k.done) {
    k.got += n;
    if (k.got >= k.amt) { k.done = true; earn(S, k.bonus, 'Premie z kontraktów', null); S.toasts.push({ text: `Kontrakt wykonany na czas: +${'$' + k.bonus}`, pos: true }); S.sfx.push('win'); }
  }
  S.contracts = S.contracts.filter(k => !k.done);
}
/** Hourly: late contracts cost their penalty; new ones come while there is room. */
function contractHour(S) {
  for (const k of S.contracts) if (!k.ok && S.time > k.offerUntil) k.gone = true; // an offer not taken lapses, no penalty
  for (const k of S.contracts) if (k.ok && S.time > k.until) {
    k.late = true; spend(S, k.fine, 'Kary z kontraktów'); S.toasts.push({ text: `Kontrakt nie wykonany: ${CARGO[k.cargo].name} do ${k.to.def.name}. Kara ${'$' + k.fine}.`, warn: true, bad: true }); S.sfx.push('err');
  }
  S.contracts = S.contracts.filter(k => !k.late && !k.gone && S.industries.includes(k.to));
  if (S.day < tune.contract_day) return;
  if (--S.contractIn <= 0) { S.contractIn = tune.contract_every * (0.6 + rng() * 0.8); if (S.contracts.length < tune.contract_max) newContract(S); }
}

// ---- Simulation: a rival company -------------------------------------------------------------------------
const RIVAL_NAMES = ['Szybkie Koło', 'TransBór', 'Wóz i Spółka', 'Kółko Logistyka'];
/**
 * From rival_day a rival company opens its own routes, every rival_every hours up to rival_routes:
 * from a plant no route of the player leaves, to a buyer of its goods. Its trucks take goods at the
 * plant like anyone's and are paid to the rival; it never takes the player's routes.
 */
function rivalHour(S) {
  if (S.day < tune.rival_day) return;
  if (!S.rival) {
    S.rival = { name: RIVAL_NAMES[Math.floor(rng() * RIVAL_NAMES.length)], money: tune.rival_money, routes: [], inc: 0, incY: 0, next: 0 };
    S.toasts.push({ text: `Na rynek weszła konkurencja: ${S.rival.name}. Otwiera własne trasy z zakładów, z których nie wozisz.`, warn: true, bad: true });
  }
  const R = S.rival;
  if (--R.next > 0 || R.routes.length >= tune.rival_routes) return;
  R.next = tune.rival_every * (0.7 + rng() * 0.6);
  const taken = new Set(S.routes.map(r => r.from).concat(R.routes.map(r => r.from)));
  const pairs = [];
  for (const a of S.industries) {
    if (!a.def.out || a.def.settlement || a.def.warehouse || a.built || taken.has(a)) continue;
    for (const c of outsOf(S, a)) for (const b of S.industries) {
      if (b === a || b.def.warehouse || b.def.garage || b.built || !takesCargo(b, c)) continue;
      const d = tileDist(S, a.door, b.door); if (d < 6 || d > tune.rival_reach) continue;
      pairs.push([a, b, c, d]);
    }
  }
  pairs.sort((x, y) => x[3] - y[3]);
  for (const [a, b, c] of pairs.slice(0, 6)) {
    const kind = kindsFor(c).find(k => !VEHICLE[k].tech) || kindsFor(c)[0]; if (!kind) continue;
    const fwd = truckPath(S, a.door, b.door); if (!fwd) continue;
    const r = { id: S.nextId++, kind, from: a, to: b, cargo: c, fwd, vehicles: [], today: 0, total: 0, dist: tileDist(S, a.door, b.door), via: [], wagons: 0, rival: true, hidden: true };
    for (let n = 0; n < tune.rival_trucks; n++) {
      const v = { id: S.nextId++, kind, route: r, amt: 0, state: 'load', wait: n * 3, path: null, i: 0, f: 0, x: 0, z: 0, hd: 0, still: 0, ghost: 0, hold: new Set(), home: null, wagons: 0, rival: true, fuel: 1 };
      placeInYard(S, v, a); r.vehicles.push(v); S.vehicles.push(v);
    }
    R.routes.push(r); S.toasts.push({ text: `${R.name} wozi teraz: ${CARGO[c].name.toLowerCase()} ${a.def.name} → ${b.def.name}`, bad: true });
    return r;
  }
  return null;
}

// ---- Bus stops ------------------------------------------------------------------------------------------
/** Stops in a town. */
const stopsIn = (S, T) => S.stops.filter(s => s.town === T).length;
/** More people take a bus where a town has stops: stop_bus_bonus each, up to stop_bus_max. */
const stopBonus = (S, T) => Math.min(tune.stop_bus_max, stopsIn(S, T) * tune.stop_bus_bonus);
/** Can a bus stop go on a tile: a street (not a crossing, a bridge or a motorway), one stop to a tile. Returns {ok} or {err}. */
function canStopAt(S, t) {
  if (t < 0) return { err: 'Poza mapą' };
  const N = S.N, x = t % N, z = (t / N) | 0;
  if (!S.tech.autobus) return { err: 'Przystanek: odblokuj autobusy w drzewku' };
  if (!street(S, t) || S.rail[t] || S.priv[t]) return { err: 'Przystanek stawiasz na ulicy' };
  if (roadDegree(S, t) > 2) return { err: 'Nie na skrzyżowaniu: kratkę obok' };
  if (S.stopT[t]) return { err: 'Tu już jest przystanek' };
  if (DIRS.some(([dx, dz]) => inMap(S, x + dx, z + dz) && S.stopT[(z + dz) * N + x + dx])) return { err: 'Za blisko innego przystanku' };
  if (S.money < tune.stop_cost) return { err: 'Potrzeba $' + tune.stop_cost };
  return { ok: true, town: townAt(S, x, z) };
}
function buildStopAt(S, t) {
  const c = canStopAt(S, t); if (c.err) return c;
  S.stops.push({ t, road: t, town: c.town }); S.stopT[t] = 1; S.stopRoad.add(t);
  spend(S, tune.stop_cost, 'Inwestycje'); S.dirty.stops = true; S.sfx.push('build');
  return { ok: c.town ? c.town.name : 'poza miastem' };
}
/** Takes a stop down (no refund: it is cheap); not while a line uses it. */
function removeStop(S, t) {
  const k = S.stops.findIndex(s => s.t === t); if (k < 0) return { err: 'Tu nie ma przystanku' };
  if (S.routes.some(r => r.line && r.line.includes(t))) return { err: 'Ten przystanek jest na linii: najpierw usuń linię' };
  S.stopRoad.delete(t); S.stops.splice(k, 1); S.stopT[t] = 0; S.dirty.stops = true; return { ok: true };
}
/** Plants a stop serves: any of their tiles in the 3x3 square round it (stop_reach tiles each way). */
function coveredPlants(S, t) {
  const N = S.N, x = t % N, z = (t / N) | 0, R = tune.stop_reach;
  return S.industries.filter(i => i.def.out && !i.def.settlement && !i.def.warehouse && !i.def.garage
    && i.x <= x + R && i.x + (i.w || 2) - 1 >= x - R && i.z <= z + R && i.z + (i.h || 2) - 1 >= z - R);
}
/** The town a stop stands in, if any. */
const stopTown = (S, t) => townAt(S, t % S.N, (t / S.N) | 0);
/** A whole line's way, stop to stop there and back, for its line on the map; null when a leg has no road. */
function linePath(S, stops) {
  let out = [stops[0]];
  for (let k = 0; k < stops.length - 1; k++) { const leg = truckPath(S, stops[k], stops[k + 1]); if (!leg) return null; out = out.concat(leg.slice(1)); }
  return out;
}
/**
 * A bus line from a depot through stops in order (at least line_min_stops), there and back. Buses take
 * people on at stops in towns and leave them at stops beside plants (workers) or in other towns (visitors).
 */
function createLine(S, depot, stops) {
  if (stops.length < tune.line_min_stops) return { err: `Linia potrzebuje co najmniej ${tune.line_min_stops} przystanków` };
  if (stops.some(t => !S.stopT[t])) return { err: 'Któregoś przystanku już nie ma' };
  if (!idleCount(S, 'bus')) return { err: 'Brak wolnego autobusu. Kup go w zajezdni.' };
  const fwd = linePath(S, stops); if (!fwd) return { err: 'Między przystankami nie ma drogi' };
  const names = [...new Set(stops.map(t => { const T = stopTown(S, t); return T ? T.name : null; }).filter(Boolean))];
  const r = { id: S.nextId++, kind: 'bus', line: stops.slice(), from: depot, to: depot, cargo: 'workers', fwd, vehicles: [], today: 0, total: 0,
    dist: tileDist(S, stops[0], stops[stops.length - 1]), via: [], wagons: 0, name: 'Linia ' + (S.lines = (S.lines || 0) + 1) + (names.length ? ': ' + names.join(' – ') : '') };
  S.routes.push(r); addLineBus(S, r); S.sfx.push('build');
  return r;
}
/** One more bus on a line, out of the nearest depot holding one; it drives to the first stop. */
function addLineBus(S, r) {
  const home = takeIdle(S, 'bus', r.from); if (!home) return false;
  const age = home.ages && home.ages.bus && home.ages.bus.length ? home.ages.bus.pop() : 0;
  const v = { id: S.nextId++, kind: 'bus', route: r, amt: 0, state: 'load', wait: 0, path: null, i: 0, f: 0, age, fuel: 1,
    x: 0, z: 0, hd: 0, still: 0, ghost: 0, hold: new Set(), home, wagons: 0, k: 0, dir: 1, board: -1 };
  placeInYard(S, v, home);
  // A second bus starts from the other end, so the line is served both ways.
  if (r.vehicles.length % 2) { v.k = r.line.length - 1; v.dir = -1; }
  const p = truckPath(S, home.door, r.line[v.k]);
  if (p && p.length > 1) { v.path = p; v.i = 0; v.f = 0; v.state = 'drive'; } else { v.state = 'stop'; v.wait = 0; }
  r.vehicles.push(v); S.vehicles.push(v); return true;
}
/** A bus reaches stop v.k of its line: people get off where they are going, then on. */
function lineArrive(S, v) {
  const r = v.route, t = r.line[v.k], T = stopTown(S, t);
  v.state = 'stop'; v.wait = 0; v.path = null; v.x = v.x; v.arr = S.time;
  let off = 0, pay = 0;
  const fare = n => n * CARGO.workers.price * tune.price_scale * tune.bus_pay * (1 + (v.board >= 0 ? tileDist(S, v.board, t) : 0) / tune.dist_bonus_tiles);
  for (const ind of coveredPlants(S, t)) { // workers for the plants round the stop
    if (v.amt < 0.5) break;
    const n = Math.min(v.amt, Math.max(0, 30 - ind.workers)); if (n <= 0) continue;
    ind.workers += n; v.amt -= n; off += n; pay += fare(n);
  }
  if (T && T !== v.from && v.amt >= 0.5) { // visitors to another town
    const n = v.amt; T.growth += n * tune.growth_per_bread * 0.25; v.amt = 0; off += n; pay += fare(n);
  }
  if (T) { // people get on in a town
    const n = Math.min(vcapOf(S, v) - v.amt, Math.max(2, T.pop / 12) * (1 + stopBonus(S, T)));
    if (n > 0.5) { if (v.amt < 0.5) { v.from = T; v.board = t; } v.amt += n; }
  }
  if (pay > 0) {
    S.money += pay; S.today.inc += pay; r.incT = (r.incT || 0) + pay; v.incT = (v.incT || 0) + pay; r.today += off; r.total += off;
    S.today.by[CARGO.workers.name] = (S.today.by[CARGO.workers.name] || 0) + pay;
    S.floaters.push({ x: t % S.N + 0.5, z: ((t / S.N) | 0) + 0.5, text: '+$' + Math.round(pay), t: 0 }); S.sfx.push('coin');
  }
}
/** A bus leaves its stop for the next one, turning round at the ends of the line. */
function lineNext(S, v) {
  const r = v.route, L = r.line;
  if (v.blocked) { v.wait = 0; return; }
  let nk = v.k + v.dir; if (nk < 0 || nk >= L.length) { v.dir = -v.dir; nk = v.k + v.dir; }
  // In the simulation a bus also calls for fuel and at its depot for inspections, between two stops.
  const via = []; v.fuelAt = -1; v.svcAt = -1;
  if (S.sim && (v.fuel ?? 1) < tune.fuel_low) { const st = fuelStops(S).sort((a, b) => tileDist(S, L[v.k], a.door) - tileDist(S, L[v.k], b.door))[0]; if (st) { via.push(st.door); v.fuelAt = st.door; v.fuelSt = st; } }
  if (S.sim && (v.insp || 0) >= tune.insp_days && v.home && S.industries.includes(v.home)) { via.push(v.home.door); v.svcAt = v.home.door; }
  let p = via.length ? viaPath(S, L[v.k], L[nk], via) : null;
  if (!p) { v.fuelAt = v.svcAt = -1; p = truckPath(S, L[v.k], L[nk]); }
  if (!p || p.length < 2) { v.wait = 0; return; }
  v.k = nk; v.path = p; v.i = 0; v.f = 0; v.state = 'drive'; v.still = 0; v.resTo = 0;
}

// ---- Town mood -----------------------------------------------------------------------------------------
/**
 * How a town feels, 0 to 100: met needs and buses raise it, jams and the noise of towers and
 * motorways lower it. moodGrowth turns it into a growth factor from 0.5 to 1.5.
 */
function townMood(S, T) {
  const need = needsOf(T), ks = Object.keys(need), N = S.N;
  const met = Object.keys(T.last || {}).length || S.day > 1 ? (ks.length ? ks.reduce((a, c) => a + Math.min(1, (T.last[c] || 0) / need[c]), 0) / ks.length : 1) : 0.5;
  let jam = 0, streets = 0, hwy = 0;
  const r = Math.ceil(T.radius + 2);
  for (let z = T.cz - r; z <= T.cz + r; z++) for (let x = T.cx - r; x <= T.cx + r; x++) {
    if (!inMap(S, x, z) || !inTown(T, x, z)) continue; const i = z * N + x;
    if (S.hwy[i]) hwy++; else if (street(S, i)) { streets++; jam += S.jam[i]; }
  }
  const towers = S.houses.filter(h => h.town === T && h.kind === 'wiezowiec').length;
  const onLine = t => S.routes.some(rt => rt.line && rt.vehicles.length && rt.line.includes(t));
  const bus = S.stops.some(s => s.town === T && onLine(s.t));
  const parts = {
    needs: Math.round(tune.mood_needs * met),
    bus: bus ? tune.mood_bus : 0,
    stops: bus ? Math.min(tune.mood_stop_max, S.stops.filter(s => s.town === T && onLine(s.t)).length * tune.mood_stop) : 0,
    jam: -Math.round(Math.min(tune.mood_jam_max, (streets ? jam / streets : 0) * tune.mood_jam)),
    noise: -Math.round(Math.min(tune.mood_noise_max, towers * tune.mood_tower + hwy * tune.mood_hwy)),
  };
  T.moodParts = parts;
  T.mood = Math.max(0, Math.min(100, tune.mood_base + parts.needs + parts.bus + parts.stops + parts.jam + parts.noise));
}
const moodGrowth = T => T.mood === undefined ? 1 : 0.5 + T.mood / 100;

// ---- Rail signals and passing loops --------------------------------------------------------------------
/** Rail tiles held by trains: from just behind the last wagon to the end of each train's reservation. */
function railTick(S) {
  S.rres = new Map();
  for (const v of S.vehicles) {
    if (v.kind !== 'train' || v.state !== 'drive' || !v.path) continue;
    const p = v.path, tail = Math.ceil(trainWagons(v.wagons) * 0.5 + 0.5);
    for (let k = Math.max(0, v.i - tail); k <= Math.min(v.resTo || 0, p.length - 1); k++) railHold(S, v, p, k);
  }
}
function railHold(S, v, p, k) { let a = S.rres.get(p[k]); if (!a) S.rres.set(p[k], a = []); a.push({ v, prev: p[k - 1], next: p[k + 1] }); }
/**
 * A train may go on into the next block (up to the next signal or loop) when no other train is in it,
 * and no train coming the other way is anywhere before the next passing loop or station. A loop holds two.
 */
function railReserve(S, v) {
  const p = v.path, last = p.length - 1, j = (v.resTo || 0) + 1;
  if (j > last) return true;
  let e = j; while (e < last && !S.sig.has(p[e]) && !S.loop[p[e]]) e++;
  let sEnd = e; while (sEnd < last && !S.loop[p[sEnd]]) sEnd++;
  for (let k = j; k <= sEnd; k++) {
    if (k === last) continue; // the station: trains wait in its yard
    const t = p[k], others = (S.rres.get(t) || []).filter(o => o.v !== v);
    if (!others.length) continue;
    if (S.loop[t]) { if (others.length >= 2) return false; continue; }
    if (k <= e) return false;
    if (others.some(o => o.next === p[k - 1] || o.prev === p[k + 1])) return false;
  }
  for (let k = j; k <= e; k++) railHold(S, v, p, k);
  v.resTo = e; return true;
}
/** A rail tile running straight: two rail (or station) neighbours on one axis. */
function railAxis(S, t) {
  const N = S.N, x = t % N, z = (t / N) | 0, on = (dx, dz) => inMap(S, x + dx, z + dz) && (S.rail[t + dz * N + dx] || S.industries.some(i => i.station === t + dz * N + dx));
  if (on(1, 0) && on(-1, 0) && !on(0, 1) && !on(0, -1)) return 'x';
  if (on(0, 1) && on(0, -1) && !on(1, 0) && !on(-1, 0)) return 'z';
  return null;
}
/** Places a signal on a rail tile: it splits the line into blocks, so trains one way can follow each other. */
function placeSignal(S, t) {
  if (!S.rail[t]) return { err: 'Sygnał stawiasz na torze' };
  if (S.road[t]) return { err: 'Nie na przejeździe' };
  if (S.sig.has(t)) { S.sig.delete(t); S.dirty.rails = true; return { ok: 'usunięty' }; }
  if (S.loop[t]) return { err: 'Tu jest mijanka' };
  if (S.money < tune.signal_cost) return { err: S.money < 0 ? 'Debet: zakupy zablokowane' : 'Potrzeba $' + tune.signal_cost };
  spend(S, tune.signal_cost, 'Tory i stacje'); S.sig.add(t); S.dirty.rails = true; return { ok: 'postawiony' };
}
/** A tile's rail neighbours (track or station tiles). */
function railNbrs(S, t) {
  const N = S.N, x = t % N, z = (t / N) | 0, out = [];
  for (const [dx, dz] of DIRS) { const n = t + dz * N + dx; if (inMap(S, x + dx, z + dz) && (S.rail[n] || S.industries.some(i => i.station === n))) out.push(n); }
  return out;
}
/** Lays a passing loop over a rail tile and its two neighbours on the line (straight or round a bend): trains coming the other way pass there. */
function placeLoop(S, t) {
  const nb = S.rail[t] ? railNbrs(S, t) : [];
  if (nb.length !== 2) return { err: 'Mijanka na torze bez rozgałęzień (kliknij środek odcinka)' };
  const tiles = [nb[0], t, nb[1]];
  if (tiles.some(i => !S.rail[i] || S.road[i] || S.loop[i] || S.sig.has(i) || railNbrs(S, i).length !== 2)) return { err: 'Potrzeba 3 kratek toru z rzędu bez przejazdów, stacji i sygnałów' };
  if (S.money < tune.loop_cost) return { err: S.money < 0 ? 'Debet: zakupy zablokowane' : 'Potrzeba $' + tune.loop_cost };
  spend(S, tune.loop_cost, 'Tory i stacje'); for (const i of tiles) S.loop[i] = 1; S.dirty.rails = true; return { ok: true };
}

function endOfDay(S) {
  const ageF = v => S.sim ? 1 + (v.age || 0) * tune.age_upkeep : 1;
  let up = 0; for (const v of S.vehicles) if (!vehStopped(v) && !v.rival) up += vcfg(v.kind, 'upkeep') * ageF(v);
  if (S.rival) { S.rival.money -= S.vehicles.filter(v => v.rival).reduce((n, v) => n + vcfg(v.kind, 'upkeep'), 0); S.rival.incY = S.rival.inc; S.rival.inc = 0; }
  if (S.sim) fuelDay(S);
  for (const g of garages(S)) for (const k in g.fleet) up += g.fleet[k] * vcfg(k, 'upkeep'); // idle vehicles cost too
  if (up) spend(S, up, 'Utrzymanie pojazdów');
  const interest = S.loan * tune.loan_rate; if (interest > 0) spend(S, interest, 'Odsetki od kredytu');
  if (S.sim) { for (const v of S.vehicles) if (onRoad(v) && !v.rival) { v.age = (v.age || 0) + 1; v.insp = (v.insp || 0) + 1; } for (const g of garages(S)) for (const k in g.ages || {}) g.ages[k] = g.ages[k].map(a => a + 1); }
  const routeDay = S.routes.filter(r => !r.own).map(r => ({ id: r.id, inc: r.incT || 0, up: r.vehicles.reduce((n, v) => n + vcfg(v.kind, 'upkeep') * ageF(v), 0) }));
  S.hist.push({ fuel: S.fuelPrice, rival: S.rival ? Math.round(S.rival.money) : null, day: S.day, inc: S.today.inc, exp: S.today.exp, value: Math.round(companyValue(S)), pop: S.pop, towns: S.towns.map(T => T.pop), loan: S.loan, by: Object.assign({}, S.today.by), routes: routeDay });
  if (S.hist.length > 60) S.hist.shift();
  const inc = S.today.inc, exp = S.today.exp;
  S.yesterday = { day: S.day, inc, exp, by: S.today.by, hit: S.dailyDone };
  S.toasts.push({ text: `Dzień ${S.day}: przychód $${Math.round(inc)}, koszty $${Math.round(exp)} (utrzymanie $${Math.round(up)})`, summary: true });
  S.day++; S.today = { inc: 0, exp: 0, by: {} }; S.dailyDone = false;
  for (const ind of S.industries) { ind.gateOutY = ind.gateOut || 0; ind.gateInY = ind.gateIn || 0; ind.gateOut = ind.gateIn = 0; }
  growLand(S, tune.land_per_day);
  S.dailyGoal = Math.round(tune.daily_goal_base * (1 + tune.daily_goal_growth * (S.day - 1)) / 100) * 100;
  for (const r of S.routes) { r.today = 0; r.incY = r.incT || 0; r.incT = 0; }
  for (const v of S.vehicles) { v.incY = v.incT || 0; v.incT = 0; }
  for (const T of S.towns) townDay(S, T);
  for (const i of S.industries) if (i.took) i.took = {};
}

function checkGoals(S) {
  const g = GOALS[S.goalIdx];
  if (g) {
    const done = g.test ? g.test(S) : g.progress(S) >= g.goal;
    if (done) {
      S.goalIdx++; if (g.reward) earn(S, g.reward, 'Nagrody za cele', null);
      S.toasts.push({ text: 'Cel ukończony: ' + g.text + (g.reward ? ` (+$${g.reward})` : ''), goal: true });
    }
  }
  if (!S.dailyDone && S.today.inc >= S.dailyGoal) {
    S.dailyDone = true; const rw = Math.round(S.dailyGoal * 0.25);
    earn(S, rw, 'Nagrody za cele', null);
    S.toasts.push({ text: `Cel dnia osiągnięty (+$${rw})`, goal: true });
  }
  if (!S.won && TECH.every(t => S.tech[t.id]) && companyValue(S) >= tune.goal_value) {
    S.won = true; S.toasts.push({ text: 'Imperium transportowe! Wszystkie łańcuchy działają. Graj dalej.', win: true }); S.sfx.push('win');
  }
}

/** One fixed step of the whole world. dt is in game-seconds. */
function stepWorld(S, dt) {
  S.time += dt;
  const h = hourOf(S), hi = Math.floor(h);
  if (hi !== S.lastHour) {
    if (hi === 0 && S.lastHour === 23) endOfDay(S);
    S.lastHour = hi;
    for (const T of S.towns) { townMood(S, T); T.growth += (T.main ? tune.growth_per_hour : tune.village_growth * (0.4 + rng() * 1.2)) * (T.met ? tune.met_growth : 1) * moodGrowth(T); }
    applyDebt(S);
    gateFlow(S);
    if (S.sim) { simHour(S); contractHour(S); rivalHour(S); }
    for (const w of S.industries) if (w.def.warehouse) warehouseAuto(S, w);
    if (--S.lightIn <= 0) { S.lightIn = tune.light_every; placeLights(S); }
    for (let i = 0; i < S.N * S.N; i++) S.jam[i] *= 0.5;
    if (--S.spawnIn <= 0) { spawnRandom(S); S.spawnIn = tune.spawn_every * (0.6 + rng() * 0.8); }
  }
  for (const T of S.towns) {
    if (T.pop >= tierCap(T)) T.growth = Math.min(T.growth, 0.99); // at its ceiling: it waits for its needs
    while (T.growth >= 1) { T.growth -= 1; growTown(S, T); }
    T.pop = 0;
  }
  for (const h of S.houses) h.town.pop += housePeople(h);
  S.pop = S.towns.reduce((s, T) => s + T.pop, 0);

  stepBuilds(S, dt); stepRoadworks(S, dt); stepLights(S, dt);
  // Level crossings with a train near are closed to road traffic.
  S.crossBusy.clear();
  for (const v of S.vehicles) if (v.kind === 'train' && v.state === 'drive') {
    for (let k = -2; k <= 3; k++) { const t = v.path[v.i + k]; if (t !== undefined && S.road[t] && S.rail[t]) S.crossBusy.add(t); }
  }
  for (const ind of S.industries) {
    if (ind.def.warehouse) ind.full = ind.types.some(c => (ind.stock[c] || 0) >= whCap(ind) - 0.5);
    else stepIndustry(S, ind, dt);
  }

  S.densIn -= dt; if (S.densIn <= 0) { S.densIn = 0.5; countTraffic(S); }
  queueLoads(S);
  const road = S.vehicles.filter(onRoad).concat(S.cars);
  railTick(S);
  const lanes = buildLanes(S, road), railLanes = buildLanes(S, S.vehicles.filter(v => v.kind === 'train'));
  spawnCars(S, dt, lanes);
  for (const v of S.vehicles) stepVehicle(S, v, v.kind === 'train' ? railLanes : lanes, dt);
  for (let k = S.cars.length - 1; k >= 0; k--) {
    const c = S.cars[k]; c.life += dt;
    const done = moveAlong(S, c, lanes, tune.car_speed, dt, false);
    if (done || c.life > 90) { releaseAll(S, c); S.cars.splice(k, 1); continue; }
    const q = posOn(S, c.path, c.i, c.f, 0.2); c.x = q.x; c.z = q.z; c.hd = q.hd;
  }
  for (const f of S.floaters) f.t += dt / Math.max(1, S.speed);
  S.floaters = S.floaters.filter(f => f.t < 2.2);
  checkGoals(S);
}
