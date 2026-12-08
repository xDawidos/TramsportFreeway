// PROTOTYPE - NOT FOR PRODUCTION
// Question: Czy wyznaczanie tras i usuwanie korków w rosnącym mieście przez 15–20 minut jest satysfakcjonujące, a drzewko inwestycji ciągle daje następną rzecz do odblokowania?
// Date: 2026-12-08
// The HUD in HTML over the 3D view: top bar, goals, routes, building panel, the investment tree,
// labels over buildings, toasts and money pops. Every icon is drawn as SVG here, never emoji.
'use strict';

const U = { mode: 'truck', pending: null, sel: null, selRoute: null, hover: -1, tree: false, labels: new Map(), floaters: new Map(), lastPanel: 0 };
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
    zboze: `<path d="M9 17V5" stroke="#b8963a" stroke-width="1.6"/><ellipse cx="9" cy="4" rx="2" ry="3" fill="${col}"/><ellipse cx="6" cy="8" rx="2" ry="3" fill="${col}" transform="rotate(-30 6 8)"/><ellipse cx="12" cy="8" rx="2" ry="3" fill="${col}" transform="rotate(30 12 8)"/>`,
    maka: `<path d="M5 3h8l-1 3 3 9H3l3-9z" fill="${col}" stroke="#c9bfa5"/><path d="M6 6h6" stroke="#c9bfa5"/>`,
    chleb: `<path d="M2 12c0-5 4-7 7-7s7 2 7 7z" fill="${col}"/><path d="M6 8l1 3M9 7l1 3M12 8l1 3" stroke="#f4d9a8" stroke-width="1.2"/>`,
    kamien: `<path d="M1 14l2-5 5-1 2 6z" fill="${col}"/><path d="M8 14l2-8 5 0 2 8z" fill="#8f8e87"/>`,
    cement: `<path d="M4 3h10v12H4z" fill="${col}" stroke="#a9a397"/><path d="M4 7h10" stroke="#a9a397"/><text x="9" y="13" font-size="5" text-anchor="middle" fill="#6b665c">C</text>`,
    piasek: `<path d="M1 15c3-8 13-8 16 0z" fill="${col}"/><path d="M6 12l1-1M10 11l1 1" stroke="#c9b070"/>`,
    szklo: `<path d="M3 2h12v14H3z" fill="${col}" stroke="#6aaec2"/><path d="M5 12l6-8M8 14l5-6" stroke="#ffffff" stroke-width="1.2"/>`,
    okna: `<path d="M2 2h14v14H2z" fill="#f5f0e6"/><path d="M4 4h4.5v4.5H4zM9.5 4H14v4.5H9.5zM4 9.5h4.5V14H4zM9.5 9.5H14V14H9.5z" fill="${col}"/>`,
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
    bus: '<rect x="1" y="3" width="16" height="10" rx="2" fill="#5fb7a8"/><rect x="2" y="5" width="14" height="3" fill="#2f4f57"/><circle cx="5" cy="14" r="2" fill="#3d3a3a"/><circle cx="13" cy="14" r="2" fill="#3d3a3a"/>',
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
    <div class="stat"><span class="k">Wartość firmy</span><b id="value"></b></div>
    <div class="stat"><span class="k" id="date"></span><b id="clock"></b></div>
    <div class="stat"><span class="k">Mieszkańcy</span><b id="pop"></b></div>
    <div class="btns">
      <button id="bPause" title="Spacja">II</button><button data-speed="1">1×</button><button data-speed="2">2×</button><button data-speed="3">3×</button>
      <button id="bTree" class="accent" title="T">Drzewko inwestycji</button><button id="bMute" title="M">Dźwięk</button>
    </div>
  </div>
  <div id="left">
    <div id="goals" class="card"></div>
    <div id="routes" class="card"><h3>Trasy</h3><div id="routeList"></div></div>
  </div>
  <div id="panel" class="card hidden"></div>
  <div id="bottom" class="card"><div id="vbar"></div><div id="hint"></div></div>
  <div id="toasts"></div>
  <div id="tree" class="hidden"><div class="card treecard"><div class="treehead"><h2>Drzewko inwestycji</h2><span id="treeMoney"></span><button id="treeClose">Zamknij (T)</button></div><div id="treeBody"></div></div></div>
  <div id="overlay"></div>`;
  for (const k of Object.keys(VEHICLE)) {
    const b = el('button', 'vbtn', vicon(k) + `<span>${VEHICLE[k].name}</span>`); b.dataset.kind = k;
    b.onclick = () => { if (VEHICLE[k].tech && !S.tech[VEHICLE[k].tech]) { toast('Odblokuj w drzewku: ' + VEHICLE[k].name, 'err'); return; } U.mode = k; U.pending = null; sfx('click'); };
    $('#vbar').appendChild(b);
  }
  $('#bPause').onclick = () => { scene = scene === 'pause' ? 'play' : 'pause'; };
  hud.querySelectorAll('[data-speed]').forEach(b => b.onclick = () => { S.speed = +b.dataset.speed; if (scene === 'pause') scene = 'play'; });
  $('#bTree').onclick = () => toggleTree();
  $('#treeClose').onclick = () => toggleTree(false);
  $('#bMute').onclick = () => setMuted(!muted);
  for (const id of ['top', 'left', 'panel', 'bottom', 'tree']) { const e = $('#' + id); e.addEventListener('pointerdown', ev => ev.stopPropagation()); e.addEventListener('wheel', ev => ev.stopPropagation()); }
}

function toggleTree(on) { U.tree = on === undefined ? !U.tree : on; $('#tree').classList.toggle('hidden', !U.tree); if (U.tree) drawTree(); }

// ---- Toasts and money pops ------------------------------------------------------------------------------------
function toast(text, kind = '') {
  const t = el('div', 'toast ' + kind, text); $('#toasts').prepend(t);
  setTimeout(() => t.classList.add('out'), kind === 'summary' ? 7000 : 4200); setTimeout(() => t.remove(), kind === 'summary' ? 7600 : 4800);
  while ($('#toasts').children.length > 5) $('#toasts').lastChild.remove();
}
function drainToasts() {
  while (S.toasts.length) {
    const t = S.toasts.shift(); if (!t) continue;
    toast(t.text, t.summary ? 'summary' : t.win ? 'win' : t.goal ? 'good' : '');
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

function updateUI(force) {
  drainToasts();
  const h = hourOf(S), hh = Math.floor(h), mm = Math.floor((h - hh) * 60);
  $('#money').textContent = money(S.money); $('#money').className = S.money < 0 ? 'neg' : '';
  $('#value').textContent = money(companyValue(S));
  $('#date').textContent = 'Dzień ' + S.day + ', ' + ['poniedziałek', 'wtorek', 'środa', 'czwartek', 'piątek', 'sobota', 'niedziela'][(S.day - 1) % 7]; $('#clock').textContent = `${String(hh).padStart(2, '0')}:${String(mm - mm % 5).padStart(2, '0')}`;
  const nv = S.towns.length - 1, pl = nv === 1 ? 'osiedle' : nv % 10 >= 2 && nv % 10 <= 4 && (nv % 100 < 12 || nv % 100 > 14) ? 'osiedla' : 'osiedli';
  $('#pop').textContent = S.pop + (nv ? ` (+${nv} ${pl})` : '');
  document.querySelectorAll('[data-speed]').forEach(b => b.classList.toggle('on', +b.dataset.speed === S.speed && scene === 'play'));
  $('#bPause').classList.toggle('on', scene === 'pause'); $('#bMute').classList.toggle('on', muted); $('#bMute').textContent = muted ? 'Wycisz: wł.' : 'Dźwięk';
  document.querySelectorAll('.vbtn').forEach(b => {
    const k = b.dataset.kind, locked = VEHICLE[k].tech && !S.tech[VEHICLE[k].tech];
    b.classList.toggle('on', U.mode === k); b.classList.toggle('locked', !!locked);
  });
  const now = performance.now();
  if (force || now - U.lastPanel > 200) { U.lastPanel = now; drawGoals(); drawRoutes(); if (U.tree) drawTree(); }
  drawPanel(); drawHint(); drawLabels(); drawFloaters();
  const frames = [];
  if (U.sel) frames.push({ ind: U.sel, color: '#ffffff' });
  if (U.pending) { frames.push({ ind: U.pending, color: '#f08a5d', pulse: true }); for (const i of validTargets()) frames.push({ ind: i, color: '#7fd17f', pulse: true }); }
  if (U.selRoute && S.routes.includes(U.selRoute)) { frames.push({ ind: U.selRoute.from, color: '#ffd166' }, { ind: U.selRoute.to, color: '#ffd166' }); }
  syncFrames(frames); syncRouteLines(S, U.selRoute);
}

function bar(v, max, col) { return `<div class="bar"><i style="width:${Math.min(100, v / max * 100)}%;background:${col}"></i></div>`; }

function drawGoals() {
  const g = GOALS[S.goalIdx];
  let near = '<div class="gk">Cel teraz</div>';
  if (g) {
    near += `<div class="gt">${g.text}</div>`;
    if (g.goal) { const p = Math.min(g.goal, Math.floor(g.progress(S))); near += bar(p, g.goal, '#f08a5d') + `<div class="gs">${p} / ${g.goal}${g.reward ? ' · nagroda ' + money(g.reward) : ''}</div>`; }
    else if (g.reward) near += `<div class="gs">nagroda ${money(g.reward)}</div>`;
  } else near += '<div class="gt">Wszystkie cele ukończone</div>';
  const day = `<div class="gk">Cel dnia ${S.dailyDone ? '(zrobione)' : ''}</div><div class="gt">Zarób dziś ${money(S.dailyGoal)}</div>${bar(S.today.inc, S.dailyGoal, S.dailyDone ? '#7fb069' : '#6aa6c9')}<div class="gs">${money(S.today.inc)} przychodu · koszty ${money(S.today.exp)}</div>`;
  const owned = TECH.filter(t => S.tech[t.id]).length, val = companyValue(S);
  const main = `<div class="gk">Cel główny ${S.won ? '(osiągnięty)' : ''}</div><div class="gt">Imperium transportowe: wszystkie łańcuchy i ${money(tune.goal_value)}</div>${bar(val, tune.goal_value, '#b48ad6')}<div class="gs">Inwestycje ${owned} / ${TECH.length} · wartość ${money(val)}</div>`;
  $('#goals').innerHTML = near + day + main;
}

function drawRoutes() {
  const list = $('#routeList');
  if (!S.routes.length) { list.innerHTML = '<div class="empty">Brak tras. Kliknij budynek, który produkuje, a potem budynek, który przyjmuje towar.</div>'; return; }
  const sig = S.routes.map(r => `${r.id}:${r.vehicles.length}:${Math.floor(r.today)}:${U.selRoute === r}`).join('|');
  if (list.dataset.sig === sig) return; list.dataset.sig = sig; list.innerHTML = '';
  for (const r of S.routes) {
    const row = el('div', 'route' + (U.selRoute === r ? ' sel' : ''));
    row.innerHTML = `${icon(r.cargo)}<div class="rt"><b>${r.from.def.name.replace(' (miasto)', '')} → ${r.to.def.name.replace(' (miasto)', '')}</b><span>${vicon(r.kind)} ×${r.vehicles.length} · dziś ${Math.floor(r.today)} ${r.cargo === 'workers' ? 'os.' : 'szt.'}</span></div>`;
    const plus = el('button', 'mini', '+'), minus = el('button', 'mini', '−'), del = el('button', 'mini x', 'Usuń');
    plus.title = 'Dodaj pojazd ' + money(vcfg(r.kind, 'cost')); minus.title = 'Sprzedaj pojazd'; del.title = 'Usuń trasę (sprzedaje pojazdy)';
    plus.onpointerdown = e => { e.stopPropagation(); if (!addVehicle(S, r)) toast('Brak pieniędzy: ' + money(vcfg(r.kind, 'cost')), 'err'); else sfx('build'); list.dataset.sig = ''; };
    minus.onpointerdown = e => { e.stopPropagation(); sellVehicle(S, r); list.dataset.sig = ''; };
    del.onpointerdown = e => { e.stopPropagation(); deleteRoute(S, r); if (U.selRoute === r) U.selRoute = null; list.dataset.sig = ''; };
    row.onpointerdown = () => { U.selRoute = U.selRoute === r ? null : r; list.dataset.sig = ''; };
    row.append(plus, minus, del); list.appendChild(row);
  }
}

function upgradeInfo(ind) {
  if (ind.def.sink || ind.def.station || !ind.def.out) return null;
  if (ind.type === 'ruda') return { name: 'Zsyp rudy', tech: 'zelazo', cost: tune.chute_cost };
  return { name: 'Magazyn', tech: 'magazyn', cost: tune.storage_cost };
}

function drawPanel() {
  const p = $('#panel'), ind = U.sel;
  if (!ind || U.pending) { p.classList.add('hidden'); return; } // while picking a target the whole map stays clickable
  p.classList.remove('hidden');
  const d = ind.def, cap = storeCap(ind);
  let h = `<div class="ph"><h3>${d.name}</h3><button class="mini x" id="pClose">Zamknij</button></div>`;
  if (ind.type === 'rynek') {
    h += `<p>Serce miasta. Przyjmuje: ${d.accepts.map(c => icon(c) + CARGO[c].name).join(', ')}.</p><p>Mieszkańców: <b>${S.town.pop}</b> · domów: ${S.houses.length}</p>`;
    h += `<p class="dim">Rozrost: ${Math.round(S.town.growth * 100)}% do nowego domu. Chleb, deski i dostawy do sklepu budowlanego przyspieszają.</p>`;
    if (S.tech.autobus) h += '<p class="dim">Wybierz Autobus na dolnym pasku, kliknij Rynek, potem zakład albo osiedle.</p>';
  } else if (ind.type === 'osiedle') {
    const T = ind.town, n = S.houses.filter(x => x.town === T).length;
    h += `<p>Osiedle przy zakładzie. Mieszkańców: <b>${T.pop}</b> · domów: ${n}</p>`;
    h += `<p>Przyjmuje: ${d.accepts.map(c => icon(c) + CARGO[c].name).join(', ')} (rośnie od nich szybciej).</p>`;
    h += `<p class="dim">Rozrost: ${Math.round(T.growth * 100)}% do nowego domu. Autobus stąd wozi ludzi do pracy w zakładach albo do miasta.</p>`;
  } else if (d.sink) {
    h += `<p>Przyjmuje: ${d.accepts.map(c => icon(c) + CARGO[c].name).join(', ')}. Płaci za każdą dostawę.</p>`;
  } else {
    const ins = d.inputs ? Object.entries(d.inputs).map(([c, n]) => `${n > 1 ? n + '× ' : ''}${icon(c)}${CARGO[c].name}`).join(' + ') + ' → ' : '';
    h += `<p>${ins}${icon(d.out)}<b>${CARGO[d.out].name}</b> · ${(d.rate * tune.prod_scale).toFixed(0)}/h</p>`;
    h += `<div class="stock">${icon(d.out)} ${CARGO[d.out].name} <b>${Math.floor(ind.out)}</b>/${cap}${bar(ind.out, cap, CARGO[d.out].color)}</div>`;
    for (const c of d.accepts) h += `<div class="stock">${icon(c)} ${CARGO[c].name}${c === d.boost ? ' (przyspiesza)' : ''} <b>${Math.floor(ind.stock[c] || 0)}</b>/${cap}${bar(ind.stock[c] || 0, cap, CARGO[c].color)}</div>`;
    const wb = Math.round(tune.workers_bonus * Math.min(1, ind.workers / 30) * 100);
    h += `<div class="stock">${icon('workers')} Pracownicy z autobusu <b>${Math.floor(ind.workers)}</b>/30 · +${wb}%</div>`;
    if (ind.noInput && d.inputs) h += `<div class="warn">Brak wejścia: ${Object.keys(d.inputs).filter(c => (ind.stock[c] || 0) < d.inputs[c]).map(c => CARGO[c].name).join(', ')}</div>`;
    if (ind.full) h += '<div class="warn o">Magazyn pełny: wywieź towar albo dokup pojazd</div>';
    const up = upgradeInfo(ind);
    if (up) {
      if (ind.upgraded) h += `<div class="ok">${up.name}: zbudowany (×${tune.storage_mult} miejsca, 2× szybszy załadunek)</div>`;
      else if (!S.tech[up.tech]) h += `<div class="dim">${up.name}: odblokuj w drzewku</div>`;
      else h += `<button id="pUp" class="accent">Zbuduj: ${up.name} ${money(up.cost)}</button>`;
    }
    h += `<p class="dim">Kliknij cel trasy, aby wozić ${CARGO[d.out].name.toLowerCase()} pojazdem: ${VEHICLE[U.mode].name}.</p>`;
  }
  const rs = S.routes.filter(r => r.from === ind || r.to === ind);
  if (rs.length) h += '<div class="gk">Trasy</div>' + rs.map(r => `<div class="dim">${icon(r.cargo)} ${r.from.def.name} → ${r.to.def.name} · ${VEHICLE[r.kind].name} ×${r.vehicles.length}</div>`).join('');
  if (p.dataset.html !== h) {
    p.innerHTML = h; p.dataset.html = h;
    $('#pClose').onpointerdown = () => { U.sel = null; U.pending = null; };
    const b = $('#pUp'); if (b) b.onpointerdown = () => {
      const up = upgradeInfo(ind); if (S.money < up.cost) { toast('Brak pieniędzy: ' + money(up.cost), 'err'); return; }
      spend(S, up.cost, 'Inwestycje'); ind.upgraded = true; S.dirty.inds = true; sfx('build'); toast(up.name + ' zbudowany: ' + d.name, 'good');
    };
  }
}

function drawHint() {
  let t;
  if (U.pending) t = `Trasa z: <b>${U.pending.def.name}</b>. Kliknij podświetlony cel (zielona ramka). Esc anuluje.`;
  else if (U.mode === 'bus') t = 'Autobus: kliknij Rynek lub osiedle, potem zakład (pracownicy) albo inne osiedle (pasażerowie).';
  else if (U.mode === 'train') t = 'Pociąg: kliknij zakład, potem cel. Stacje i tory postawią się same (koszt w podpowiedzi).';
  else t = 'Kliknij budynek, który produkuje, potem cel. Przeciągnij, aby przesunąć widok · kółko: zoom · Q/E: obrót';
  if (U.pending && U.mode === 'train' && U.hover >= 0) {
    const tgt = U.hoverInd || industryAt(U.hover);
    if (tgt && !routeCargo(S, U.pending, tgt, 'train').err) {
      const key = U.pending.id + ':' + tgt.id + ':' + S.routes.length;
      if (U.railKey !== key) { U.railKey = key; U.railPlan = planRail(S, U.pending, tgt); }
      const pl = U.railPlan; t += pl.err ? ` · ${pl.err}` : ` · koszt linii ${money(pl.cost + vcfg('train', 'cost'))}`;
    }
  }
  if ($('#hint').innerHTML !== t) $('#hint').innerHTML = t;
}

function drawLabels() {
  const box = $('#labels'), seen = new Set(), now = performance.now(), refresh = now - (U.lastLbl || 0) > 250, placed = [];
  if (refresh) { U.lastLbl = now; U.blockers = ['#top', '#left', '#bottom', '#panel'].map(q => $(q)).filter(e => !e.classList.contains('hidden')).map(e => e.getBoundingClientRect()); }
  const blocked = (x, y) => (U.blockers || []).some(r => x > r.left - 90 && x < r.right + 90 && y > r.top - 10 && y < r.bottom + 34);
  for (const ind of S.industries) {
    seen.add(ind.id);
    let l = U.labels.get(ind.id); if (!l) { l = el('div', 'lbl'); box.appendChild(l); U.labels.set(ind.id, l); }
    const pr = project(ind.x + 1, 1.5, ind.z + 1);
    if (!pr.on || blocked(pr.x, pr.y)) { l.style.display = 'none'; continue; }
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
    if (d.inputs) h += Object.keys(d.inputs).map(c => ` <span class="in">${icon(c, 14)}${Math.floor(ind.stock[c] || 0)}</span>`).join('');
    if (d.settlement) h += ` <span class="in">${icon('workers', 14)}${(ind.town || S.town).pop}</span>`;
    let cls = 'lbl';
    if (d.inputs && ind.noInput && ind.out < 1) { h += '<i class="s red">brak wejścia</i>'; cls += ' bad'; }
    else if (ind.full) { h += '<i class="s org">pełny</i>'; cls += ' warnl'; }
    if (U.sel === ind) cls += ' sel';
    if (l.dataset.h !== h) { l.innerHTML = h; l.dataset.h = h; l._w = l.offsetWidth; }
    if (l.className !== cls) l.className = cls;
  }
  for (const [id, l] of U.labels) if (!seen.has(id)) { l.remove(); U.labels.delete(id); }
}

function drawFloaters() {
  const box = $('#labels'), live = new Set(S.floaters);
  for (const f of S.floaters) {
    let e = U.floaters.get(f); if (!e) { e = el('div', 'floater', f.text); box.appendChild(e); U.floaters.set(f, e); }
    const pr = project(f.x, 1.2 + f.t * 0.9, f.z);
    e.style.transform = `translate(${Math.round(pr.x)}px, ${Math.round(pr.y)}px) translate(-50%, -50%)`; e.style.opacity = String(Math.min(1, 2.2 - f.t));
  }
  for (const [f, e] of U.floaters) if (!live.has(f)) { e.remove(); U.floaters.delete(f); }
}

// ---- The investment tree -----------------------------------------------------------------------------------------
function drawTree() {
  $('#treeMoney').textContent = 'Kasa: ' + money(S.money);
  const body = $('#treeBody'), sig = TECH.map(t => (S.tech[t.id] ? 1 : canBuy(S, t) ? 2 : 0)).join('') + Math.floor(S.money / 500);
  if (body.dataset.sig === sig) return; body.dataset.sig = sig;
  const CW = 178, RH = 176, X = t => 14 + t.col * CW, Y = t => 14 + t.row * RH;
  let svg = `<svg class="links" width="${7 * CW + 20}" height="${3 * RH + 10}">`;
  for (const t of TECH) for (const r of t.req) {
    const a = TECH.find(x => x.id === r), on = S.tech[t.id];
    svg += `<path d="M${X(a) + 158} ${Y(a) + 40} C ${X(a) + 176} ${Y(a) + 40}, ${X(t) - 20} ${Y(t) + 40}, ${X(t)} ${Y(t) + 40}" stroke="${on ? '#7fb069' : '#c9c1b3'}" stroke-width="3" fill="none"/>`;
  }
  svg += '</svg>';
  body.innerHTML = svg; body.style.width = (7 * CW + 20) + 'px'; body.style.height = (3 * RH + 10) + 'px';
  for (const t of TECH) {
    const own = S.tech[t.id], ok = canBuy(S, t), reqOk = t.req.every(r => S.tech[r]);
    const n = el('div', 'node' + (own ? ' own' : ok ? ' can' : reqOk ? ' poor' : ' lock'));
    n.style.left = X(t) + 'px'; n.style.top = Y(t) + 'px';
    const chain = (t.spawn || []).map(s => INDUSTRY[s].out ? icon(INDUSTRY[s].out, 16) : '').join('');
    n.title = t.desc; n.innerHTML = `<b>${t.name}</b><div class="nc">${chain}</div><p>${t.desc}</p><div class="cost">${own ? 'Kupione' : money(t.cost)}${!reqOk ? ' · wymaga: ' + t.req.map(r => TECH.find(x => x.id === r).name).join(', ') : ''}</div>`;
    if (!own) n.onpointerdown = () => { if (buyTech(S, t)) { toast('Inwestycja: ' + t.name, 'good'); body.dataset.sig = ''; drawTree(); } else toast(reqOk ? 'Brak pieniędzy: ' + money(t.cost) : 'Najpierw: ' + t.req.map(r => TECH.find(x => x.id === r).name).join(', '), 'err'); };
    body.appendChild(n);
  }
}

// ---- Pointer input ---------------------------------------------------------------------------------------------
function initPointer(canvas) {
  let drag = null;
  canvas.addEventListener('contextmenu', e => e.preventDefault());
  canvas.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY, moved: 0, btn: e.button }; try { canvas.setPointerCapture(e.pointerId); } catch (_) { /* a synthetic pointer */ } });
  canvas.addEventListener('pointermove', e => {
    if (scene === 'play' || scene === 'pause') { const pi = pickIndustry(e.clientX, e.clientY); U.hover = pi ? pi.door : pickTile(S, e.clientX, e.clientY); U.hoverInd = pi; }
    if (!drag) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.moved += Math.abs(dx) + Math.abs(dy);
    if (drag.moved > 6) { panBy(dx, dy); }
    drag.x = e.clientX; drag.y = e.clientY;
    canvas.style.cursor = drag.moved > 6 ? 'grabbing' : '';
  });
  canvas.addEventListener('pointerup', e => {
    canvas.style.cursor = '';
    U.lastMoved = drag ? drag.moved : 0;
    if (drag && drag.moved <= 6 && drag.btn === 2) { U.pending = null; U.sel = null; }
    drag = null;
  });
  // Selecting is on click, so a drag that pans never selects.
  canvas.addEventListener('click', e => {
    const moved = U.lastMoved || 0; U.lastMoved = 0;
    if (moved > 6) return;
    const pi = pickIndustry(e.clientX, e.clientY); clickTile(pi ? -2 : pickTile(S, e.clientX, e.clientY), pi);
  });
  canvas.addEventListener('wheel', e => { e.preventDefault(); R.view.zoom = Math.max(4, Math.min(36, R.view.zoom * Math.exp(e.deltaY * 0.0012))); }, { passive: false });
}

function clickTile(t, picked) {
  if (scene === 'title') { startGame(); return; }
  if (scene !== 'play' && scene !== 'pause') return;
  const ind = picked || industryAt(t);
  if (U.pending) {
    if (ind && ind !== U.pending) {
      const r = createRoute(S, U.pending, ind, U.mode);
      if (r.err) { toast(r.err, 'err'); sfx('err'); return; }
      toast(`Nowa trasa: ${U.pending.def.name} → ${ind.def.name} (${VEHICLE[U.mode].name})`, 'good');
      U.selRoute = r; U.pending = null; U.sel = null; return;
    }
    U.pending = null; if (!ind) { U.sel = null; return; }
    if (ind === U.sel) return;
  }
  if (!ind) { U.sel = null; return; }
  U.sel = ind; sfx('click');
  const canSource = U.mode === 'bus' ? !!ind.def.settlement : !!ind.def.out;
  if (canSource) U.pending = ind;
}
