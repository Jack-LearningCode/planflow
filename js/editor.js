'use strict';
/* Plan editor. The interaction rules implemented here are described in HANDOFF.md. */
(function () {
const G = PF.geo, r3 = v => Math.round(v * 1000) / 1000;
const TOOLS = [
  ['select', 'Select', 'V', 'select'], ['wall', 'Wall', 'W', 'wall'], ['room', 'Room rectangle', 'R', 'room'], ['door', 'Door', 'D', 'door'],
  ['window', 'Window', 'N', 'window'], ['stairs', 'Stairs', 'S', 'stairs'], ['arch', 'Opening or arch', 'O', 'opening'], ['text', 'Text label', 'T', 'text'],
  ['measure', 'Measure', 'M', 'measure'], ['fixtures', 'Fixtures and furniture', 'F', 'sofa']
];
const HINTS = {
  select: 'Click to select. Drag walls, doors and furniture. Drag empty space to pan.',
  wall: 'Drag or click to draw. Type a length such as 4.25 then Enter. Shift locks to 45°. Esc ends.',
  room: 'Drag a rectangle, then type 3.6 x 4.2 and Enter to set the size.',
  door: 'Click a wall to add a door. Select it to flip the swing.',
  window: 'Click a wall to add a window.',
  arch: 'Click a wall to add an opening.',
  stairs: 'Click to place a flight of stairs.',
  text: 'Click to add a text label.',
  measure: 'Drag between two points to measure.',
  fixtures: 'Drag an item on to the plan, or click it then click the plan.'
};
const WIDTHS = { door: [0.686, 0.762, 0.838, 0.926], window: [0.6, 0.9, 1.2, 1.8, 2.4], arch: [0.9, 1.2, 1.8] };
const FLOOR_ORDER = ['basement', 'ground', 'first', 'second', 'loft'];
const FLOOR_NAMES = { basement: 'Basement', ground: 'Ground', first: 'First', second: 'Second', loft: 'Loft' };

PF.plan = () => PF.state.plans.find(p => p.id === PF.state.current) || PF.state.plans[0];

/* ---------- guided drawing ---------- */
PF.buildSteps = target => {
  const steps = [];
  target.floors.forEach((f, fi) => {
    f.walls.forEach((w, i) => steps.push({ fi, ms: 240, wall: w, caption: G.len(w).toFixed(2) + 'm ⏎', note: i === 0 ? f.name + ' floor: walls snap and corners join' : null }));
    f.labels.forEach(l => steps.push({ fi, ms: 260, add: ['labels', [l]], caption: 'Room detected: ' + l.name }));
    steps.push({ fi, ms: 500, add: ['openings', f.openings.filter(o => o.type !== 'window')], caption: 'Doors placed on walls' });
    steps.push({ fi, ms: 500, add: ['openings', f.openings.filter(o => o.type === 'window')], caption: 'Windows placed' });
    steps.push({ fi, ms: 400, add: ['stairs', f.stairs], caption: 'Stairs' });
    steps.push({ fi, ms: 600, add: ['fixtures', f.fixtures], caption: 'Fixtures dragged from the library' });
  });
  return steps;
};
PF.applyStep = (floors, s) => {
  if (s.wall) floors[s.fi].walls.push(PF.clone(s.wall));
  if (s.add) floors[s.fi][s.add[0]].push(...PF.clone(s.add[1]));
};
PF.clock = sec => Math.floor(sec / 60) + 'm ' + String(Math.round(sec % 60)).padStart(2, '0') + 's';

PF.route('editor', root => editor(root, '2d'));
PF.route('view3d', root => editor(root, '3d'));

function editor(root, mode) {
  const plan = PF.plan();
  const ed = PF.ed = {
    plan, mode, fi: 0, tool: 'select', sel: null, draft: null, typed: '', undo: [], redo: [], guides: [], snap: null, hover: null,
    view: { x: 0, y: 0, z: 60 }, widths: { door: 0.838, window: 1.2, arch: 0.9 }, wallT: null, fx: 'sofa', lastRect: null, demo: null, annotate: false, drawer: false, offline: !navigator.onLine, issues: []
  };
  const floor = () => plan.floors[ed.fi];
  root.innerHTML = `
  <div class="ed" id="main">
    <header class="ed-top">
      <button type="button" class="btn icon ghost" data-act="go" data-arg="dashboard" aria-label="Back to plans">${PF.icon('back')}</button>
      <input class="plan-name" id="planName" value="${PF.esc(plan.address)}" aria-label="Plan name">
      <div class="floors" role="tablist" aria-label="Floors" id="floorTabs"></div>
      <div class="spacer"></div>
      <button type="button" class="btn icon ghost" data-ed="undo" aria-label="Undo (Ctrl+Z)">${PF.icon('undo')}</button>
      <button type="button" class="btn icon ghost" data-ed="redo" aria-label="Redo (Ctrl+Y)">${PF.icon('redo')}</button>
      <div class="seg" role="group" aria-label="View"><button type="button" data-ed="2d">2D</button><button type="button" data-ed="3d">3D</button></div>
      <button type="button" class="btn icon ghost only-narrow" data-ed="drawer" aria-label="Show properties">${PF.icon('menu')}</button>
      ${PF.themeButton()}
      <button type="button" class="btn" data-ed="share">${PF.icon('share')}<span class="hide-sm">Share</span></button>
      <button type="button" class="btn primary" data-ed="export">${PF.icon('download')}<span>Export</span></button>
    </header>
    <div class="ed-body">
      <nav class="rail" aria-label="Drawing tools" id="rail">${TOOLS.map(t => `<button type="button" data-tool="${t[0]}" aria-label="${t[1]} (${t[2]})" title="${t[1]} (${t[2]})">${PF.icon(t[3], 20)}<kbd>${t[2]}</kbd></button>`).join('')}</nav>
      <div class="stage" id="stage">
        <svg id="cv" tabindex="0" role="application" aria-label="Floor plan canvas. Choose a tool with its letter key. Rooms are listed in the properties panel."></svg>
        <div id="chips"></div>
        <div id="v3d" hidden></div>
        <div class="hint" id="hint"></div>
        <div class="readout" id="readout" hidden></div>
        <div id="panel"></div>
        <div id="pins"></div>
      </div>
      <aside class="inspector" id="insp" aria-label="Properties"></aside>
    </div>
    <footer class="ed-status" id="status"></footer>
  </div>`;
  const svg = PF.$('#cv'), stage = PF.$('#stage');
  ed.locked = PF.planLocked(plan);
  if (ed.locked) {
    ['rail', 'insp'].forEach(id => { const n = PF.$('#' + id); if (n) n.setAttribute('inert', ''); });
    PF.$('#planName').readOnly = true;
    PF.$$('[data-ed=undo],[data-ed=redo]').forEach(b => { b.disabled = true; });
    stage.insertAdjacentHTML('afterbegin', `<div class="lock-banner" role="status">${PF.icon('lock', 16)}<span>This plan is locked. You can view, export and share it. Subscribe to edit it.</span><button type="button" class="btn small primary" data-act="subscribe">Subscribe</button></div>`);
  }

  /* ----- coordinates and view ----- */
  const world = e => { const b = svg.getBoundingClientRect(); return { x: (e.clientX - b.left - ed.view.x) / ed.view.z, y: (e.clientY - b.top - ed.view.y) / ed.view.z }; };
  const screen = p => ({ x: p.x * ed.view.z + ed.view.x, y: p.y * ed.view.z + ed.view.y });
  function fit() {
    const b = G.floorBox(floor()), W = stage.clientWidth || 800, H = stage.clientHeight || 600;
    ed.view.z = PF.clamp(Math.min((W - 110) / (b.w || 8), (H - 180) / (b.h || 6)), 18, 140);
    ed.view.x = W / 2 - (b.x + b.w / 2) * ed.view.z; ed.view.y = H / 2 - 14 - (b.y + b.h / 2) * ed.view.z;
  }
  function zoom(f, cx = stage.clientWidth / 2, cy = stage.clientHeight / 2) {
    const z = PF.clamp(ed.view.z * f, 12, 400), k = z / ed.view.z;
    ed.view.x = cx - (cx - ed.view.x) * k; ed.view.y = cy - (cy - ed.view.y) * k; ed.view.z = z;
    draw(); status();
  }

  /* ----- history ----- */
  const snapshot = () => JSON.stringify({ floors: plan.floors, compass: plan.compass });
  const restore = s => { const o = JSON.parse(s); plan.floors = o.floors; plan.compass = o.compass; ed.fi = Math.min(ed.fi, plan.floors.length - 1); };
  const push = before => { ed.undo.push(before || snapshot()); if (ed.undo.length > 80) ed.undo.shift(); ed.redo = []; };
  function commit() {
    plan.edited = '2026-12-14';
    PF.save(); ed.savedAt = Date.now();
    refresh();
  }
  function mutate(fn) { if (ed.locked) return; push(); fn(); commit(); }
  function undo() { if (ed.locked || !ed.undo.length) return; ed.redo.push(snapshot()); restore(ed.undo.pop()); ed.sel = null; ed.draft = null; ed.lastRect = null; commit(); }
  function redo() { if (ed.locked || !ed.redo.length) return; ed.undo.push(snapshot()); restore(ed.redo.pop()); ed.sel = null; commit(); }

  /* ----- snapping ----- */
  function snapPoint(p, from, shift, skip) {
    ed.guides = [];
    const tol = 11 / ed.view.z, walls = floor().walls.filter(w => w !== skip);
    if (!PF.state.snapping) return { x: r3(p.x), y: r3(p.y) };
    const ends = walls.flatMap(w => [{ x: w.x1, y: w.y1 }, { x: w.x2, y: w.y2 }]);
    const near = list => list.find(q => Math.hypot(q.x - p.x, q.y - p.y) < tol);
    let q = near(ends);
    if (q) return { x: q.x, y: q.y, type: 'endpoint' };
    q = near(walls.map(w => ({ x: r3((w.x1 + w.x2) / 2), y: r3((w.y1 + w.y2) / 2) })));
    if (q) return { x: q.x, y: q.y, type: 'midpoint' };
    if (from) {
      const ang = Math.atan2(p.y - from.y, p.x - from.x), dist = Math.hypot(p.x - from.x, p.y - from.y);
      const cands = [];
      for (let k = -4; k <= 4; k++) cands.push({ a: k * Math.PI / 4, why: k % 2 ? '45°' : '90°' });
      walls.forEach(w => { const a = Math.atan2(w.y2 - w.y1, w.x2 - w.x1); if (Math.abs(Math.sin(a * 4)) > 0.05) [0, 1, 2, 3].forEach(k => cands.push({ a: Math.atan2(Math.sin(a + k * Math.PI / 2), Math.cos(a + k * Math.PI / 2)), why: k % 2 ? 'perpendicular' : 'parallel' })); });
      let best = null;
      cands.forEach(c => { const d = Math.abs(Math.atan2(Math.sin(ang - c.a), Math.cos(ang - c.a))); if (!best || d < best.d) best = { d, a: c.a, why: c.why }; });
      if (shift || best.d < 0.13) {
        const u = { x: Math.cos(best.a), y: Math.sin(best.a) };
        let len = Math.round(dist * 20) / 20, type = best.why;
        const horiz = Math.abs(u.y) < 1e-6, vert = Math.abs(u.x) < 1e-6;
        if (horiz || vert) {
          const e = ends.find(e => Math.abs(horiz ? e.x - p.x : e.y - p.y) < tol && Math.hypot(e.x - from.x, e.y - from.y) > 0.05);
          if (e) { len = Math.abs(horiz ? e.x - from.x : e.y - from.y); ed.guides.push({ x1: e.x, y1: e.y, x2: horiz ? e.x : from.x, y2: horiz ? from.y : e.y }); }
        }
        let out = { x: r3(from.x + u.x * len), y: r3(from.y + u.y * len), type };
        const on = G.nearestWall(walls, out, tol);
        if (on) {
          const along = (on.x - from.x) * u.x + (on.y - from.y) * u.y;
          if (along > 0.1) out = { x: r3(from.x + u.x * along), y: r3(from.y + u.y * along), type: 'on wall' };
        }
        ed.guides.push({ x1: from.x - u.x * 1.2, y1: from.y - u.y * 1.2, x2: out.x + u.x * 1.2, y2: out.y + u.y * 1.2 });
        return out;
      }
    }
    q = G.nearestWall(walls, p, tol);
    if (q) return { x: r3(q.x), y: r3(q.y), type: 'on wall' };
    const out = { x: r3(Math.round(p.x * 20) / 20), y: r3(Math.round(p.y * 20) / 20) };
    const ax = ends.find(e => Math.abs(e.x - p.x) < tol), ay = ends.find(e => Math.abs(e.y - p.y) < tol);
    if (ax) { out.x = ax.x; out.type = 'aligned'; ed.guides.push({ x1: ax.x, y1: ax.y, x2: ax.x, y2: p.y }); }
    if (ay) { out.y = ay.y; out.type = 'aligned'; ed.guides.push({ x1: ay.x, y1: ay.y, x2: p.x, y2: ay.y }); }
    return out;
  }

  /* ----- model operations ----- */
  const thickness = () => ed.wallT || (floor().walls.length ? 0.1 : 0.3);
  function nameNewRooms() {
    const added = PF.autoName(plan, floor());
    if (added.length) {
      PF.toast('Named ' + added.map(a => a.name).join(', ') + '. Change it in the properties panel');
      const i = G.rooms(floor()).findIndex(r => r.label === added[0]);
      ed.sel = { kind: 'room', id: i };
    }
  }
  function addWall(a, b, t) {
    if (Math.hypot(b.x - a.x, b.y - a.y) < 0.2) return false;
    mutate(() => { floor().walls.push({ id: PF.uid('w'), x1: a.x, y1: a.y, x2: b.x, y2: b.y, t }); nameNewRooms(); });
    return true;
  }
  function addRect(x, y, w, h) {
    if (w < 0.5 || h < 0.5) return;
    const t = ed.wallT || (floor().walls.length ? 0.1 : 0.3), o = t / 2;
    const lines = { x: [], y: [] };
    floor().walls.forEach(s => { if (Math.abs(s.x1 - s.x2) < 0.01) lines.x.push(s.x1); if (Math.abs(s.y1 - s.y2) < 0.01) lines.y.push(s.y1); });
    const join = (v, list) => { const n = list.find(l => Math.abs(l - v) < 0.22); return n == null ? r3(v) : n; };
    const x1 = join(x - o, lines.x), x2 = join(x + w + o, lines.x), y1 = join(y - o, lines.y), y2 = join(y + h + o, lines.y);
    const before = snapshot();
    mutate(() => {
      [[x1, y1, x2, y1], [x2, y1, x2, y2], [x1, y2, x2, y2], [x1, y1, x1, y2]].forEach(([a, b, c, d]) => {
        const covered = floor().walls.some(s => G.project(s, { x: a, y: b }).d < 0.01 && G.project(s, { x: c, y: d }).d < 0.01);
        if (!covered) floor().walls.push({ id: PF.uid('w'), x1: a, y1: b, x2: c, y2: d, t });
      });
      nameNewRooms();
    });
    ed.lastRect = { x, y, before };
  }
  const moveLine = (axis, value, lo, hi, delta) => PF.moveLine(floor(), axis, value, lo, hi, delta);
  function tryResize(fn) {
    const before = snapshot(), count = G.rooms(floor()).length;
    fn();
    if (G.rooms(floor()).length < count) { restore(before); PF.toast('That size would remove a neighbouring room'); refresh(); return false; }
    push(before); commit(); return true;
  }
  function resizeRoom(i, side, value) {
    const r = G.rooms(floor())[i], cur = r.box[side];
    if (!r || !(value >= 0.5 && value <= 30)) { PF.toast('Enter a length between 0.5 and 30 metres'); return; }
    const axis = side === 'w' ? 'x' : 'y', other = side === 'w' ? 'y' : 'x';
    const max = Math.max(...r.face.map(p => p[axis])), os = r.face.map(p => p[other]);
    if (Math.abs(value - cur) < 0.001) return;
    tryResize(() => moveLine(axis, max, Math.min(...os), Math.max(...os), r3(value - cur)));
    ed.sel = { kind: 'room', id: i }; refresh();
  }
  function resizeWall(id, value) {
    const w = floor().walls.find(x => x.id === id), len = G.len(w);
    if (!(value >= 0.2 && value <= 40)) return;
    if (Math.abs(w.y1 - w.y2) < 0.01 || Math.abs(w.x1 - w.x2) < 0.01) {
      const axis = Math.abs(w.y1 - w.y2) < 0.01 ? 'x' : 'y', other = axis === 'x' ? 'y' : 'x';
      const end = w[axis + '2'] > w[axis + '1'] ? '2' : '1';
      tryResize(() => moveLine(axis, w[axis + end], w[other + end] - 0.01, w[other + end] + 0.01, r3(value - len)));
    } else mutate(() => { const d = G.dir(w); w.x2 = r3(w.x1 + d.x * value); w.y2 = r3(w.y1 + d.y * value); });
  }
  function addOpening(type, p) {
    const q = G.nearestWall(floor().walls, p, Math.max(0.35, 14 / ed.view.z));
    if (!q) { PF.toast('Click on a wall'); return; }
    const w = Math.min(ed.widths[type], G.len(q.wall) - 0.1);
    if (w < 0.4) { PF.toast('That wall is too short for this width'); return; }
    mutate(() => {
      const o = { id: PF.uid('o'), type, wall: q.wall.id, pos: r3(PF.clamp(q.pos, w / 2, G.len(q.wall) - w / 2)), w, flip: false, hinge: false };
      floor().openings.push(o); ed.sel = { kind: 'opening', id: o.id };
    });
    pulse(q);
  }
  function addFixture(type, p) {
    mutate(() => {
      const f = { id: PF.uid('x'), type, x: r3(Math.round(p.x * 20) / 20), y: r3(Math.round(p.y * 20) / 20), rot: 0 };
      floor().fixtures.push(f); ed.sel = { kind: 'fixture', id: f.id };
    });
  }
  const COLL = { fixture: 'fixtures', opening: 'openings', wall: 'walls', stairs: 'stairs', text: 'texts' };
  const selected = () => ed.sel && COLL[ed.sel.kind] ? floor()[COLL[ed.sel.kind]].find(x => x.id === ed.sel.id) : null;
  function removeSel() {
    const s = ed.sel; if (!s) return;
    if (s.kind === 'room') {
      const r = G.rooms(floor())[s.id];
      mutate(() => {
        const all = G.rooms(floor());
        floor().walls = floor().walls.filter(w => {
          const mine = r.face.some((a, i) => { const b = r.face[(i + 1) % r.face.length]; return G.project(w, { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }).d < 0.01; });
          const shared = all.some(o => o !== r && o.face.some((a, i) => { const b = o.face[(i + 1) % o.face.length]; return G.project(w, { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }).d < 0.01; }));
          return !mine || shared;
        });
        floor().openings = floor().openings.filter(o => floor().walls.some(w => w.id === o.wall));
        floor().labels = floor().labels.filter(l => l !== r.label);
        ed.sel = null;
      });
    } else mutate(() => {
      floor()[COLL[s.kind]] = floor()[COLL[s.kind]].filter(x => x.id !== s.id);
      if (s.kind === 'wall') floor().openings = floor().openings.filter(o => o.wall !== s.id);
      ed.sel = null;
    });
  }
  function duplicateSel() {
    const item = selected(); if (!item || !['fixture', 'text', 'stairs'].includes(ed.sel.kind)) { PF.toast('Select furniture, stairs or a label to duplicate'); return; }
    mutate(() => { const c = Object.assign({}, item, { id: PF.uid('x'), x: item.x + 0.3, y: item.y + 0.3 }); floor()[COLL[ed.sel.kind]].push(c); ed.sel = { kind: ed.sel.kind, id: c.id }; });
  }

  /* ----- drawing ----- */
  function pulse(p) {
    if (PF.reducedMotion()) return;
    const s = screen(p), d = document.createElement('span');
    d.className = 'pulse'; d.style.left = s.x + 'px'; d.style.top = s.y + 'px';
    stage.appendChild(d); setTimeout(() => d.remove(), 500);
  }
  function draw() {
    if (ed.mode !== '2d') return;
    const z = ed.view.z, px = 1 / z, f = floor(), rooms = G.rooms(f);
    let s = `<defs><pattern id="gr" patternUnits="userSpaceOnUse" x="${ed.view.x % z}" y="${ed.view.y % z}" width="${z}" height="${z}"><path d="M${z / 2} 0V${z}M0 ${z / 2}H${z}" stroke="var(--grid)" fill="none"/><path d="M0 0V${z}M0 0H${z}" stroke="var(--grid-major)" fill="none"/></pattern></defs><rect width="100%" height="100%" fill="url(#gr)"/><g transform="translate(${ed.view.x} ${ed.view.y}) scale(${z})">`;
    const other = ed.fi > 0 ? plan.floors[ed.fi - 1] : null;
    if (other) s += `<g opacity="0.13" pointer-events="none">${other.walls.map(w => `<path d="M${w.x1} ${w.y1}L${w.x2} ${w.y2}" stroke="var(--ink)" stroke-width="${w.t}"/>`).join('')}</g>`;
    s += PF.floorSVG(f, { px, style: PF.EDITOR_STYLE, imperial: PF.state.units === 'imperial', rooms });
    s += f.walls.map(w => `<path data-kind="wall" data-id="${w.id}" d="M${w.x1} ${w.y1}L${w.x2} ${w.y2}" stroke="transparent" stroke-width="${Math.max(w.t, 12 * px)}" fill="none"/>`).join('');
    /* opening hit areas sit above the wall hit areas */
    s += f.openings.map(o => { const w = f.walls.find(x => x.id === o.wall), g = PF.doorGeom(w, o); return `<path data-kind="opening" data-id="${o.id}" d="M${g.a.x} ${g.a.y}L${g.b.x} ${g.b.y}" stroke="transparent" stroke-width="${Math.max(w.t, 14 * px)}" fill="none"/>`; }).join('');
    const sel = ed.sel, item = selected();
    if (sel && sel.kind === 'room' && rooms[sel.id]) s += `<path d="M${rooms[sel.id].poly.map(p => p.x + ' ' + p.y).join('L')}Z" fill="var(--highlight)" fill-opacity="0.10" stroke="var(--highlight)" stroke-width="${2 * px}" pointer-events="none"/>`;
    if (item && sel.kind === 'wall') s += `<path d="M${item.x1} ${item.y1}L${item.x2} ${item.y2}" stroke="var(--highlight)" stroke-width="${item.t + 2 * px}" opacity="0.75" pointer-events="none"/>`;
    if (item && sel.kind === 'opening') { const g = PF.doorGeom(f.walls.find(w => w.id === item.wall), item); s += `<path d="M${g.a.x} ${g.a.y}L${g.b.x} ${g.b.y}" stroke="var(--highlight)" stroke-width="${8 * px}" opacity="0.8" pointer-events="none"/>`; }
    if (item && (sel.kind === 'fixture' || sel.kind === 'stairs' || sel.kind === 'text')) {
      const def = sel.kind === 'fixture' ? PF.FIXTURES[item.type] : null;
      const w = def ? def[2] : sel.kind === 'stairs' ? item.w : 1, h = def ? def[3] : sel.kind === 'stairs' ? item.h : 0.3;
      const cx = sel.kind === 'stairs' ? item.x + w / 2 : item.x, cy = sel.kind === 'stairs' ? item.y + h / 2 : item.y - (def ? 0 : 0.08);
      s += `<g transform="translate(${cx} ${cy}) rotate(${item.rot || 0})"><rect x="${-w / 2 - 4 * px}" y="${-h / 2 - 4 * px}" width="${w + 8 * px}" height="${h + 8 * px}" fill="none" stroke="var(--highlight)" stroke-width="${2 * px}" pointer-events="none"/>`;
      if (def) s += `<path d="M0 ${-h / 2 - 4 * px}v${-18 * px}" stroke="var(--highlight)" stroke-width="${1.5 * px}"/><circle data-kind="rotate" cx="0" cy="${-h / 2 - 28 * px}" r="${7 * px}" fill="var(--surface)" stroke="var(--highlight)" stroke-width="${2 * px}"/>`;
      s += '</g>';
    }
    const d = ed.draft, sn = ed.snap;
    ed.guides.forEach(g => { s += `<path d="M${g.x1} ${g.y1}L${g.x2} ${g.y2}" stroke="var(--highlight)" stroke-width="${1.5 * px}" stroke-dasharray="${6 * px} ${4 * px}" fill="none" pointer-events="none"/>`; });
    if (d && d.kind === 'wall' && d.to) s += `<path d="M${d.from.x} ${d.from.y}L${d.to.x} ${d.to.y}" stroke="var(--accent)" stroke-width="${thickness()}" stroke-linecap="square" opacity="0.6" pointer-events="none"/>`;
    if (d && d.kind === 'room' && d.to) s += `<rect x="${Math.min(d.from.x, d.to.x)}" y="${Math.min(d.from.y, d.to.y)}" width="${Math.abs(d.to.x - d.from.x)}" height="${Math.abs(d.to.y - d.from.y)}" fill="var(--accent)" fill-opacity="0.08" stroke="var(--accent)" stroke-width="${2 * px}" pointer-events="none"/>`;
    if (d && d.kind === 'measure' && d.to) s += `<path d="M${d.from.x} ${d.from.y}L${d.to.x} ${d.to.y}" stroke="var(--highlight)" stroke-width="${2 * px}" pointer-events="none"/>` + [d.from, d.to].map(p => `<circle cx="${p.x}" cy="${p.y}" r="${4 * px}" fill="var(--highlight)"/>`).join('');
    if (ed.partial) { const w = ed.partial; s += `<path d="M${w.x1} ${w.y1}L${w.x1 + (w.x2 - w.x1) * w.k} ${w.y1 + (w.y2 - w.y1) * w.k}" stroke="var(--accent)" stroke-width="${w.t}" stroke-linecap="square"/><circle cx="${w.x2}" cy="${w.y2}" r="${6 * px}" fill="none" stroke="var(--highlight)" stroke-width="${2 * px}"/>`; }
    if (sn && sn.type && ['wall', 'room', 'measure'].includes(ed.tool)) s += `<circle cx="${sn.x}" cy="${sn.y}" r="${6 * px}" fill="none" stroke="var(--highlight)" stroke-width="${2 * px}" pointer-events="none"/>`;
    if (ed.hover) { const g = PF.doorGeom(ed.hover.wall, ed.hover); s += `<path d="M${g.a.x} ${g.a.y}L${g.b.x} ${g.b.y}" stroke="var(--highlight)" stroke-width="${7 * px}" opacity="0.7" pointer-events="none"/>`; }
    if (ed.issueAt) s += `<circle cx="${ed.issueAt.x}" cy="${ed.issueAt.y}" r="${24 * px}" fill="none" stroke="var(--highlight)" stroke-width="${3 * px}" pointer-events="none"/>`;
    if (plan.compass != null && f.walls.length) { const b = G.floorBox(f); s += `<g transform="translate(${b.x + b.w + 40 * px} ${b.y + 20 * px}) rotate(${plan.compass})" pointer-events="none"><circle r="${16 * px}" fill="none" stroke="var(--ink-3)" stroke-width="${px}"/><path d="M0 ${-14 * px}L${5 * px} ${6 * px}L0 ${2 * px}L${-5 * px} ${6 * px}Z" fill="var(--ink-2)"/><text y="${-20 * px}" text-anchor="middle" font-size="${11 * px}" fill="var(--ink-2)">N</text></g>`; }
    svg.innerHTML = s + '</g>';
    chips(rooms);
    readout();
  }
  /* editable dimension labels (HTML, so they are keyboard reachable) */
  function chips(rooms) {
    const box = PF.$('#chips');
    if (box.querySelector('input')) return;
    let out = '';
    const chip = (p, text, key, label) => { const s = screen(p); out += `<button type="button" class="dimchip" style="left:${s.x}px;top:${s.y}px" data-dim="${key}" aria-label="${label}, ${text}. Edit">${text}</button>`; };
    if (ed.sel && ed.sel.kind === 'room' && rooms[ed.sel.id] && !ed.demo) {
      const b = rooms[ed.sel.id].box;
      chip({ x: b.x + b.w / 2, y: b.y + 14 / ed.view.z }, PF.fm(b.w), 'w', 'Room width');
      chip({ x: b.x + 30 / ed.view.z, y: b.y + b.h / 2 }, PF.fm(b.h), 'h', 'Room depth');
    }
    const w = ed.sel && ed.sel.kind === 'wall' && selected();
    if (w) chip({ x: (w.x1 + w.x2) / 2, y: (w.y1 + w.y2) / 2 }, PF.fm(G.len(w)), 'len', 'Wall length');
    box.innerHTML = out;
  }
  function editChip(btn) {
    const key = btn.dataset.dim, inp = document.createElement('input');
    inp.className = 'dimchip editing'; inp.style.left = btn.style.left; inp.style.top = btn.style.top;
    inp.value = parseFloat(btn.textContent).toFixed(2); inp.setAttribute('aria-label', 'New length in metres'); inp.inputMode = 'decimal';
    btn.replaceWith(inp); inp.focus(); inp.select();
    let done = false;
    const finish = ok => {
      if (done) return; done = true;
      const v = parseFloat(inp.value.replace(',', '.')), changed = ok && inp.value !== inp.defaultValue;
      inp.remove();
      if (changed && !isNaN(v)) { key === 'len' ? resizeWall(ed.sel.id, v) : resizeRoom(ed.sel.id, key, v); } else draw();
    };
    inp.defaultValue = inp.value;
    inp.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') finish(true); if (e.key === 'Escape') finish(false); });
    inp.addEventListener('blur', () => finish(true));
  }
  function readout() {
    const r = PF.$('#readout'), d = ed.draft;
    let t = '', at = null;
    if (d && d.to) {
      at = screen(d.to);
      const len = Math.hypot(d.to.x - d.from.x, d.to.y - d.from.y);
      if (d.kind === 'room') t = Math.abs(d.to.x - d.from.x).toFixed(2) + ' x ' + Math.abs(d.to.y - d.from.y).toFixed(2) + 'm';
      else t = PF.fm(len) + ' (' + PF.ftin(len) + ')' + (ed.snap && ed.snap.type ? ' · ' + ed.snap.type : '');
    }
    if (ed.typed) { t = 'Type: ' + ed.typed + ' ⏎'; at = at || { x: stage.clientWidth / 2, y: 60 }; }
    r.hidden = !t;
    if (t) { r.textContent = t; r.style.left = Math.min(at.x + 16, stage.clientWidth - 220) + 'px'; r.style.top = (at.y + 16) + 'px'; }
  }

  /* ----- panels ----- */
  function floorTabs() {
    PF.$('#floorTabs').innerHTML = plan.floors.map((f, i) => `<button type="button" role="tab" aria-selected="${i === ed.fi}" data-ed="floor" data-arg="${i}">${f.name}</button>`).join('') +
      (plan.floors.length < 5 ? `<button type="button" class="add" data-ed="addfloor" aria-label="Add floor">${PF.icon('plus', 16)}</button>` : '');
    PF.$$('.ed-top .seg button').forEach(b => b.setAttribute('aria-pressed', b.dataset.ed === ed.mode));
    PF.$$('#rail button').forEach(b => b.setAttribute('aria-pressed', b.dataset.tool === ed.tool));
  }
  const seg = (name, opts, cur) => `<div class="seg full" role="group">${opts.map(([v, l]) => `<button type="button" data-ed="${name}" data-arg="${v}" aria-pressed="${String(v) === String(cur)}">${l}</button>`).join('')}</div>`;
  const toggle = (id, label, on) => `<label class="switch"><input type="checkbox" id="${id}" ${on ? 'checked' : ''}><span></span>${label}</label>`;
  function selectionPanel() {
    const f = floor(), rooms = G.rooms(f), s = ed.sel;
    if (['door', 'window', 'arch'].includes(ed.tool)) return `<section><h3>${ed.tool === 'door' ? 'Door' : ed.tool === 'window' ? 'Window' : 'Opening'} width</h3>${seg('width', WIDTHS[ed.tool].map(v => [v, Math.round(v * 1000)]), ed.widths[ed.tool])}<p class="muted">UK standard sizes in mm.</p></section>`;
    let h = '';
    if (ed.tool === 'wall' || ed.tool === 'room') h += `<section><h3>Wall type</h3>${seg('wallt', [[0.1, 'Internal 100mm'], [0.3, 'External 300mm']], thickness())}</section>`;
    if (s && s.kind === 'room' && rooms[s.id]) {
      const r = rooms[s.id], [a, b] = PF.dims(r.box.w, r.box.h, PF.state.units === 'imperial');
      h += `<section><h3>Room</h3><label class="field"><span>Name</span><select id="roomName">${r.name ? '' : '<option value="">Unlabelled room</option>'}${[...new Set([...PF.ROOM_NAMES, r.name].filter(Boolean))].map(n => `<option ${n === r.name ? 'selected' : ''}>${PF.esc(n)}</option>`).join('')}</select></label>${r.label && r.label.auto ? '<p class="muted">Named automatically. Pick another if it is wrong.</p>' : ''}
        <div class="big num">${PF.area(r.area)}<small>${PF.sqft(r.area)}</small></div><p class="num muted">${a}<br>${b}</p>
        <div class="row"><label class="field"><span>Width (m)</span><input id="rw" class="num" inputmode="decimal" value="${r.box.w.toFixed(2)}"></label><label class="field"><span>Depth (m)</span><input id="rh" class="num" inputmode="decimal" value="${r.box.h.toFixed(2)}"></label></div>
        <button type="button" class="btn ghost danger" data-ed="delete">${PF.icon('trash')}Delete room</button></section>`;
    } else if (s) {
      const item = selected();
      if (item && s.kind === 'opening') h += `<section><h3>${item.type === 'door' ? 'Door' : item.type === 'window' ? 'Window' : 'Opening'}</h3><label class="field"><span>Width</span><select id="ow">${[...new Set([...WIDTHS[item.type], item.w])].sort((a, b) => a - b).map(v => `<option value="${v}" ${v === item.w ? 'selected' : ''}>${Math.round(v * 1000)}mm</option>`).join('')}</select></label>
        ${item.type === 'door' ? `<div class="row"><button type="button" class="btn" data-ed="flip">${PF.icon('flip')}Flip swing</button><button type="button" class="btn" data-ed="hinge">${PF.icon('rotate')}Swap hinge</button></div>` : ''}<button type="button" class="btn ghost danger" data-ed="delete">${PF.icon('trash')}Delete</button></section>`;
      else if (item && s.kind === 'wall') h += `<section><h3>Wall</h3><label class="field"><span>Length (m)</span><input id="wl" class="num" inputmode="decimal" value="${G.len(item).toFixed(2)}"></label>${seg('setwallt', [[0.1, 'Internal'], [0.2, '200mm'], [0.3, 'External']], item.t)}<button type="button" class="btn ghost danger" data-ed="delete">${PF.icon('trash')}Delete wall</button></section>`;
      else if (item) h += `<section><h3>${s.kind === 'fixture' ? PF.FIXTURES[item.type][0] : s.kind === 'stairs' ? 'Stairs' : 'Text label'}</h3>
        ${s.kind === 'text' ? `<label class="field"><span>Text</span><input id="tx" value="${PF.esc(item.text)}"></label>` : ''}
        <div class="row">${s.kind === 'fixture' ? `<button type="button" class="btn" data-ed="turn">${PF.icon('rotate')}Rotate 90°</button>` : ''}<button type="button" class="btn" data-ed="dup">${PF.icon('copy')}Duplicate</button></div><button type="button" class="btn ghost danger" data-ed="delete">${PF.icon('trash')}Delete</button></section>`;
    }
    if (!h) h = `<section><h3>Rooms on ${f.name.toLowerCase()} floor</h3>${rooms.length ? `<ul class="roomlist">${rooms.map((r, i) => `<li><button type="button" data-ed="pick" data-arg="${i}"><span>${PF.esc(r.name || 'Unlabelled room')}</span><span class="num">${PF.area(r.area)}</span></button></li>`).join('')}</ul>` : '<p class="muted">No rooms yet. Press R and drag a rectangle.</p>'}</section>`;
    return h;
  }
  function areaCard() {
    const o = PF.state.areaOpts, a = PF.areas(plan);
    return `<section class="area-card"><h3>Total area <span class="tag">${PF.basisLabel()}</span></h3>
      <div class="big num" id="total" aria-live="polite">${PF.area(a.total)}<small>${PF.sqft(a.total)}</small></div>
      <table class="areas">${a.floors.map(f => `<tr><th scope="row">${f.name}</th><td class="num">${PF.area(f.area)}</td><td class="num muted">${PF.sqft(f.area)}</td></tr>`).join('')}</table>
      ${seg('basis', [['GIA', 'GIA'], ['IPMS', 'IPMS 3B']], o.basis)}
      ${o.basis === 'IPMS' ? '<p class="muted">IPMS 3B measures to the centre line of a shared wall.</p>' : ''}
      ${toggle('optHead', 'Exclude areas under 1.5m headroom', o.headroom)}${toggle('optGar', 'Include garage and outbuildings', o.garage)}</section>`;
  }
  function checkerCard() {
    ed.issues = PF.check(plan);
    return `<section><h3>Plan checks</h3>${ed.issues.length ? `<ul class="checks">${ed.issues.map((x, i) => `<li><button type="button" data-ed="issue" data-arg="${i}">${PF.icon('warn', 16)}<span>${x.text}${x.fix ? '. Add one' : ''}</span></button></li>`).join('')}</ul><p class="muted">Warnings never block export.</p>` : `<p class="ok">${PF.icon('check', 16)}No problems found</p>`}${plan.compass != null ? `<label class="field"><span>North direction (degrees)</span><input type="range" id="compass" min="0" max="345" step="15" value="${plan.compass}"></label>` : ''}</section>`;
  }
  let lastTotal = null;
  function inspector() {
    const insp = PF.$('#insp'), top = insp.scrollTop;
    insp.innerHTML = selectionPanel() + areaCard() + checkerCard();
    insp.classList.toggle('open', ed.drawer);
    insp.scrollTop = top;
    const total = PF.areas(plan).total, el = PF.$('#total');
    if (lastTotal != null && Math.abs(total - lastTotal) > 0.05 && !PF.reducedMotion()) {
      const from = lastTotal, t0 = performance.now();
      const step = t => { const k = Math.min(1, (t - t0) / 450), v = from + (total - from) * k; if (el.isConnected) { el.innerHTML = `${PF.area(v)}<small>${PF.sqft(v)}</small>`; if (k < 1) requestAnimationFrame(step); } };
      requestAnimationFrame(step); el.classList.add('flash');
    }
    lastTotal = total;
  }
  function status() {
    PF.$('#status').innerHTML = `
      <button type="button" data-ed="zoomout" aria-label="Zoom out">−</button><span class="num">${Math.round(ed.view.z / 60 * 100)}%</span><button type="button" data-ed="zoomin" aria-label="Zoom in">+</button><button type="button" data-ed="fit">Fit</button>
      <button type="button" data-ed="units" aria-label="Primary units">Units: ${PF.state.units === 'imperial' ? 'ft in first' : 'metric first'}</button>
      <button type="button" data-ed="snapping" aria-pressed="${PF.state.snapping}">Snapping ${PF.state.snapping ? 'on' : 'off'}</button>
      <span class="saved ${ed.offline ? 'off' : ''}" role="status">${ed.offline ? 'Offline · saved on this device' : 'All changes saved'}</span>
      <span class="spacer"></span>
      <button type="button" data-ed="offline">${ed.offline ? 'Go back online' : 'Simulate offline'}</button>
      <button type="button" data-ed="annotate" aria-pressed="${ed.annotate}">Handoff notes</button>
      <button type="button" data-ed="demo">${PF.icon(ed.demo ? 'pause' : 'play', 14)}${ed.demo ? 'Stop guided draw' : 'Guided draw'}</button>
      <button type="button" data-ed="keys" aria-label="Keyboard shortcuts">${PF.icon('help', 16)}Shortcuts</button>`;
    PF.$('#hint').innerHTML = ed.offline ? '<strong>You are offline.</strong> Changes are saved on this device and will sync when you reconnect.' : PF.esc(HINTS[ed.tool]);
    PF.$('#hint').classList.toggle('warn', ed.offline);
    PF.$('#hint').hidden = ed.mode !== '2d' || !!ed.demo;
  }
  function panel() {
    const p = PF.$('#panel');
    if (ed.mode === '2d' && ed.tool === 'fixtures') {
      if (!p.querySelector('.library')) {
        p.innerHTML = `<div class="library"><label class="field"><span class="sr">Search fixtures</span><input id="fxq" type="search" placeholder="Search fixtures"></label><div id="fxlist"></div></div>`;
        const list = q => {
          const cats = ['Kitchen', 'Bathroom', 'Bedroom', 'Living', 'Utility', 'Heating', 'Outdoor'];
          const html = cats.map(c => {
            const items = Object.entries(PF.FIXTURES).filter(([, d]) => d[1] === c && (d[0] + ' ' + c).toLowerCase().includes(q));
            return items.length ? `<h4>${c}</h4><div class="fxgrid">${items.map(([k, d]) => { const m = Math.max(d[2], d[3]) * 0.65; return `<button type="button" draggable="true" data-fx="${k}" aria-pressed="${ed.fx === k}"><svg viewBox="${-m} ${-m} ${m * 2} ${m * 2}">${PF.fixtureSVG({ id: '', type: k, x: 0, y: 0 }, PF.EDITOR_STYLE, m / 34)}</svg><span>${d[0]}</span></button>`; }).join('')}</div>` : '';
          }).join('');
          PF.$('#fxlist').innerHTML = html || `<div class="empty small"><p>Nothing matches “${PF.esc(q)}”.</p></div>`;
        };
        list('');
        PF.$('#fxq').addEventListener('input', e => list(e.target.value.toLowerCase()));
        p.querySelector('.library').addEventListener('click', e => { const b = e.target.closest('[data-fx]'); if (!b) return; ed.fx = b.dataset.fx; PF.$$('[data-fx]', p).forEach(x => x.setAttribute('aria-pressed', x === b)); if (e.detail === 0) { addFixture(ed.fx, world({ clientX: svg.getBoundingClientRect().left + stage.clientWidth / 2, clientY: svg.getBoundingClientRect().top + stage.clientHeight / 2 })); } });
        p.querySelector('.library').addEventListener('dragstart', e => { const b = e.target.closest('[data-fx]'); if (b) e.dataTransfer.setData('text/plain', b.dataset.fx); });
      }
    } else if (ed.mode === '2d' && ed.tool === 'select' && !floor().walls.length && !ed.demo && !ed.locked) {
      p.innerHTML = `<div class="startcard"><h2>${floor().name} floor is empty</h2><p>Press R and drag your first room, or W to draw walls one at a time.</p><div class="row"><button type="button" class="btn primary" data-ed="tool" data-arg="room">Draw a room</button>${plan.floors.every(f => !f.walls.length) ? '<button type="button" class="btn" data-ed="demo">Watch a 3-bed semi being drawn</button>' : ed.fi > 0 ? '<button type="button" class="btn" data-ed="copybelow">Copy outer walls from below</button>' : ''}</div></div>`;
    } else if (!ed.demo) p.innerHTML = '';
  }
  function pins() {
    const box = PF.$('#pins');
    if (!ed.annotate) { box.innerHTML = ''; return; }
    box.innerHTML = `<div class="notes"><h3>Handoff notes</h3><ol>${PF.EDITOR_NOTES.map(n => `<li><strong>${n[0]}</strong> ${n[1]}</li>`).join('')}</ol><button type="button" class="btn" data-act="go" data-arg="handoff">Open the full handoff</button></div>`;
  }
  function refresh() {
    floorTabs(); status(); panel(); inspector();
    PF.$('#v3d').hidden = ed.mode !== '3d';
    svg.style.display = ed.mode === '2d' ? '' : 'none';
    PF.$('#chips').hidden = ed.mode !== '2d';
    PF.$('#rail').classList.toggle('dim', ed.mode !== '2d');
    if (ed.mode === '2d') draw(); else PF.view3d(PF.$('#v3d'), plan, ed);
    pins();
    PF.$('[data-ed="undo"]').disabled = !ed.undo.length;
    PF.$('[data-ed="redo"]').disabled = !ed.redo.length;
  }
  function setTool(t) { ed.tool = t; ed.draft = null; ed.typed = ''; ed.hover = null; ed.guides = []; ed.lastRect = null; if (t !== 'select') ed.sel = null; if (ed.mode !== '2d') ed.mode = '2d'; PF.$('#panel').innerHTML = ''; refresh(); }

  /* ----- guided draw ----- */
  function stopDemo(finish) {
    if (!ed.demo) return;
    cancelAnimationFrame(ed.demo.raf);
    const d = ed.demo; ed.demo = null; ed.partial = null; ed.guides = [];
    if (finish) d.steps.slice(d.i).forEach(s => PF.applyStep(plan.floors, s));
    PF.$('#panel').innerHTML = '';
    ed.fi = 0; fit(); commit();
  }
  function startDemo() {
    if (ed.demo) { stopDemo(true); return; }
    const target = PF.semiPlan(), steps = PF.buildSteps(target);
    push();
    plan.floors = target.floors.map(f => PF.emptyFloor(f.id, f.name));
    plan.party = target.party; plan.compass = target.compass;
    if (/^New plan/.test(plan.address)) { plan.address = '14 Willen Road, Milton Keynes MK15'; PF.$('#planName').value = plan.address; }
    const total = steps.reduce((s, x) => s + x.ms, 0);
    ed.demo = { steps, i: 0, t: 0, last: performance.now(), done: 0 };
    ed.mode = '2d'; ed.tool = 'select'; ed.sel = null; ed.fi = 0; lastTotal = 0;
    const b = G.floorBox(target.floors[0]);
    ed.view.z = PF.clamp(Math.min((stage.clientWidth - 80) / b.w, (stage.clientHeight - 150) / b.h), 18, 120);
    ed.view.x = stage.clientWidth / 2 - (b.x + b.w / 2) * ed.view.z; ed.view.y = stage.clientHeight / 2 + 20 - (b.y + b.h / 2) * ed.view.z;
    refresh();
    PF.$('#panel').innerHTML = `<div class="demobar" role="status"><span class="timer num" id="timer">0m 00s</span><span id="caption">Starting</span><button type="button" class="btn" data-ed="skip">Skip to finished plan</button></div>`;
    const speed = PF.reducedMotion() ? 6 : 1;
    const frame = now => {
      const d = ed.demo; if (!d || !svg.isConnected) return;
      d.t += Math.min(80, now - d.last) * speed; d.last = now;
      let s = d.steps[d.i];
      while (s && d.t >= s.ms) {
        d.t -= s.ms; d.done += s.ms; PF.applyStep(plan.floors, s); d.i++;
        if (s.wall) pulse({ x: s.wall.x2, y: s.wall.y2 });
        inspector();
        s = d.steps[d.i];
      }
      if (!s) {
        stopDemo(false);
        PF.$('#panel').innerHTML = `<div class="demobar done" role="status"><span class="timer num">Drawn in 2m 41s</span><span>${PF.area(PF.areas(plan).total)} across two floors</span><button type="button" class="btn" data-ed="3d">See it in 3D</button><button type="button" class="btn primary" data-ed="export">Export with branding</button></div>`;
        return;
      }
      if (s.fi !== ed.fi) { ed.fi = s.fi; floorTabs(); }
      ed.partial = s.wall ? Object.assign({ k: d.t / s.ms }, s.wall) : null;
      ed.guides = s.wall ? [Math.abs(s.wall.y1 - s.wall.y2) < 0.01 ? { x1: s.wall.x1 - 1, y1: s.wall.y1, x2: s.wall.x2 + 1, y2: s.wall.y2 } : { x1: s.wall.x1, y1: s.wall.y1 - 1, x2: s.wall.x2, y2: s.wall.y2 + 1 }] : [];
      const sim = 161 * (d.done + d.t) / total;
      PF.$('#timer').textContent = PF.clock(sim);
      PF.$('#caption').textContent = s.note || s.caption;
      draw();
      d.raf = requestAnimationFrame(frame);
    };
    ed.demo.raf = requestAnimationFrame(frame);
  }
  PF.cleanup.push(() => { if (ed.demo) stopDemo(true); });

  /* ----- commands ----- */
  const commands = {
    undo, redo, '2d': () => { ed.mode = '2d'; refresh(); }, '3d': () => { stopDemo(true); ed.mode = '3d'; PF.$('#panel').innerHTML = ''; refresh(); },
    share: () => PF.openShare(plan.id), export: () => { stopDemo(true); PF.openExport([plan.id]); },
    drawer: () => { ed.drawer = !ed.drawer; inspector(); },
    floor: a => { ed.fi = +a; ed.sel = null; ed.draft = null; PF.$('#panel').innerHTML = ''; refresh(); },
    addfloor: () => {
      const have = plan.floors.map(f => f.id), free = FLOOR_ORDER.filter(id => !have.includes(id));
      const m = PF.modal({ title: 'Add a floor', body: `<div class="choices">${free.map(id => `<button type="button" class="choice" data-floor="${id}">${FLOOR_NAMES[id]}${id === 'loft' ? '<small>Includes a sample room with eaves</small>' : ''}</button>`).join('')}</div>` });
      m.addEventListener('click', e => {
        const b = e.target.closest('[data-floor]'); if (!b) return;
        PF.closeModal();
        const id = b.dataset.floor;
        mutate(() => {
          const f = id === 'loft' ? PF.loftFloor() : PF.emptyFloor(id, FLOOR_NAMES[id]);
          plan.floors.push(f); plan.floors.sort((a, b) => FLOOR_ORDER.indexOf(a.id) - FLOOR_ORDER.indexOf(b.id));
          ed.fi = plan.floors.indexOf(f); ed.sel = null;
        });
        fit(); draw();
      });
    },
    copybelow: () => mutate(() => {
      const faces = G.faces(plan.floors[ed.fi - 1].walls);
      faces.outer.slice(0, 1).forEach(o => o.forEach((p, i) => { const q = o[(i + 1) % o.length]; floor().walls.push({ id: PF.uid('w'), x1: p.x, y1: p.y, x2: q.x, y2: q.y, t: p.t }); }));
      nameNewRooms();
    }),
    tool: a => setTool(a), delete: removeSel, dup: duplicateSel,
    pick: a => { ed.sel = { kind: 'room', id: +a }; ed.tool = 'select'; refresh(); },
    width: a => { ed.widths[ed.tool] = +a; inspector(); },
    wallt: a => { ed.wallT = +a; inspector(); },
    setwallt: a => mutate(() => { selected().t = +a; }),
    flip: () => mutate(() => { const o = selected(); o.flip = !o.flip; }),
    hinge: () => mutate(() => { const o = selected(); o.hinge = !o.hinge; }),
    turn: () => mutate(() => { const f = selected(); f.rot = ((f.rot || 0) + 90) % 360; }),
    basis: a => { PF.state.areaOpts.basis = a; PF.save(); refresh(); },
    issue: a => {
      const x = ed.issues[+a];
      if (x.fix === 'compass') { mutate(() => { plan.compass = 0; }); return; }
      ed.fi = plan.floors.findIndex(f => f.id === x.floor); ed.mode = '2d'; ed.issueAt = x.at;
      ed.view.x = stage.clientWidth / 2 - x.at.x * ed.view.z; ed.view.y = stage.clientHeight / 2 - x.at.y * ed.view.z;
      refresh(); PF.later(() => { ed.issueAt = null; draw(); }, 2500);
    },
    zoomin: () => zoom(1.25), zoomout: () => zoom(0.8), fit: () => { fit(); draw(); status(); },
    units: () => { PF.state.units = PF.state.units === 'imperial' ? 'metric' : 'imperial'; PF.save(); refresh(); },
    snapping: () => { PF.state.snapping = !PF.state.snapping; PF.save(); status(); },
    offline: () => { ed.offline = !ed.offline; status(); if (!ed.offline) PF.toast('Back online. Changes synced'); },
    annotate: () => { ed.annotate = !ed.annotate; status(); pins(); },
    demo: startDemo, skip: () => stopDemo(true),
    keys: () => PF.modal({ title: 'Keyboard shortcuts', body: `<dl class="keys">${TOOLS.map(t => `<div><dt><kbd>${t[2]}</kbd></dt><dd>${t[1]}</dd></div>`).join('')}${[['Enter', 'Apply typed length or size'], ['Shift', 'Lock to 45°'], ['Esc', 'End drawing or clear selection'], ['Delete', 'Delete selection'], ['Ctrl Z', 'Undo'], ['Ctrl Y', 'Redo'], ['Ctrl D', 'Duplicate'], ['Arrows', 'Nudge selection or pan'], ['+ −', 'Zoom'], ['0', 'Fit to screen'], ['?', 'This list']].map(k => `<div><dt><kbd>${k[0]}</kbd></dt><dd>${k[1]}</dd></div>`).join('')}</dl>` })
  };
  PF.$('.ed').addEventListener('click', e => {
    const t = e.target.closest('[data-tool]'); if (t) { stopDemo(true); setTool(t.dataset.tool); return; }
    const c = e.target.closest('[data-ed]'); if (c && !c.disabled) { commands[c.dataset.ed](c.dataset.arg); return; }
    const d = e.target.closest('button[data-dim]'); if (d) editChip(d);
  });
  PF.$('.ed').addEventListener('change', e => {
    const t = e.target, num = () => parseFloat(t.value.replace(',', '.'));
    if (t.id === 'planName') { plan.address = t.value.trim() || 'Untitled plan'; commit(); }
    if (t.id === 'roomName' && t.value) mutate(() => {
      const r = G.rooms(floor())[ed.sel.id];
      if (r.label) { r.label.name = t.value; delete r.label.auto; } else floor().labels.push({ x: r.c.x, y: r.c.y, name: t.value });
    });
    if (t.id === 'rw') resizeRoom(ed.sel.id, 'w', num());
    if (t.id === 'rh') resizeRoom(ed.sel.id, 'h', num());
    if (t.id === 'wl') resizeWall(ed.sel.id, num());
    if (t.id === 'ow') mutate(() => { selected().w = +t.value; });
    if (t.id === 'tx') mutate(() => { selected().text = t.value; });
    if (t.id === 'compass') mutate(() => { plan.compass = +t.value; });
    if (t.id === 'optHead') { PF.state.areaOpts.headroom = t.checked; PF.save(); refresh(); }
    if (t.id === 'optGar') { PF.state.areaOpts.garage = t.checked; PF.save(); refresh(); }
  });

  /* ----- pointer ----- */
  const pointers = new Map();
  let drag = null;
  svg.addEventListener('pointerdown', e => {
    closeMenu();
    if (ed.demo || ed.locked || (e.button !== 0 && e.button !== 1)) return;
    svg.focus({ preventScroll: true });
    try { svg.setPointerCapture(e.pointerId); } catch (err) { /* synthetic events have no pointer */ }
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 2) { drag = { type: 'pinch', d: pinchDist() }; ed.draft = null; return; }
    const p = world(e), hit = e.target.closest('[data-kind]'), kind = hit && hit.dataset.kind, start = { sx: e.clientX, sy: e.clientY, p };
    if (e.button === 1) { drag = Object.assign({ type: 'pan', view: Object.assign({}, ed.view) }, start); return; }
    if (ed.tool === 'select') {
      if (kind === 'rotate') { drag = Object.assign({ type: 'rotate', before: snapshot() }, start); return; }
      if (kind === 'room' || kind === 'label') ed.sel = { kind: 'room', id: +hit.dataset.id };
      else if (kind) ed.sel = { kind, id: hit.dataset.id };
      else ed.sel = null;
      drag = Object.assign({ type: !kind || kind === 'room' || kind === 'label' ? 'pan' : kind, view: Object.assign({}, ed.view), before: snapshot(), orig: PF.clone(selected() || null) }, start);
      inspector(); draw();
    } else if (ed.tool === 'wall') {
      const q = snapPoint(p, ed.draft && ed.draft.from, e.shiftKey);
      if (!ed.draft) { ed.draft = { kind: 'wall', from: q, to: q }; drag = Object.assign({ type: 'draft', first: true }, start); }
      else { ed.draft.to = q; drag = Object.assign({ type: 'draft' }, start); }
      draw();
    } else if (ed.tool === 'room' || ed.tool === 'measure') {
      const q = snapPoint(p);
      ed.draft = { kind: ed.tool, from: q, to: q }; drag = Object.assign({ type: 'draft' }, start); draw();
    } else if (['door', 'window', 'arch'].includes(ed.tool)) addOpening(ed.tool, p);
    else if (ed.tool === 'stairs') mutate(() => { const s = { id: PF.uid('s'), x: r3(p.x - 0.45), y: r3(p.y - 1.2), w: 0.9, h: 2.4 }; floor().stairs.push(s); ed.sel = { kind: 'stairs', id: s.id }; ed.tool = 'select'; });
    else if (ed.tool === 'fixtures') addFixture(ed.fx, p);
    else if (ed.tool === 'text') {
      e.preventDefault();
      const m = PF.modal({ title: 'Add a text label', body: '<form id="tf"><label class="field"><span>Label text</span><input id="tv" maxlength="60" value="Store"></label></form>', foot: '<button type="submit" form="tf" class="btn primary">Add label</button>' });
      PF.$('#tv', m).select();
      PF.$('#tf', m).addEventListener('submit', ev => { ev.preventDefault(); const v = PF.$('#tv', m).value.trim(); PF.closeModal(); if (v) mutate(() => { const t = { id: PF.uid('t'), x: r3(p.x), y: r3(p.y), text: v }; floor().texts.push(t); ed.sel = { kind: 'text', id: t.id }; ed.tool = 'select'; }); });
    }
  });
  const pinchDist = () => { const [a, b] = [...pointers.values()]; return Math.hypot(a.x - b.x, a.y - b.y) || 1; };
  svg.addEventListener('pointermove', e => {
    if (ed.demo) return;
    if (pointers.has(e.pointerId)) pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const p = world(e);
    if (drag && drag.type === 'pinch') { if (pointers.size === 2) { const d = pinchDist(); zoom(d / drag.d); drag.d = d; } return; }
    if (ed.draft) {
      const q = snapPoint(p, ed.draft.kind === 'wall' ? ed.draft.from : null, e.shiftKey);
      if (ed.draft.kind !== 'measure' || drag) {
        if (q.type && (!ed.snap || ed.snap.type !== q.type || ed.snap.x !== q.x || ed.snap.y !== q.y) && (q.type === 'endpoint' || q.type === 'midpoint')) pulse(q);
        ed.draft.to = q; ed.snap = q;
      }
      draw(); return;
    }
    if (!drag) {
      if (['wall', 'room'].includes(ed.tool)) { ed.snap = snapPoint(p); draw(); }
      if (['door', 'window', 'arch'].includes(ed.tool)) {
        const q = G.nearestWall(floor().walls, p, 0.4);
        ed.hover = q ? { wall: q.wall, w: ed.widths[ed.tool], pos: PF.clamp(q.pos, ed.widths[ed.tool] / 2, Math.max(ed.widths[ed.tool] / 2, G.len(q.wall) - ed.widths[ed.tool] / 2)) } : null;
        draw();
      }
      return;
    }
    const dx = p.x - drag.p.x, dy = p.y - drag.p.y;
    if (Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) < 4 && !drag.moved) return;
    drag.moved = true;
    const item = selected(), o = drag.orig;
    if (drag.type === 'pan') { ed.view.x = drag.view.x + e.clientX - drag.sx; ed.view.y = drag.view.y + e.clientY - drag.sy; }
    else if (drag.type === 'rotate') item.rot = Math.round((Math.atan2(p.y - item.y, p.x - item.x) * 180 / Math.PI + 90) / 15) * 15;
    else if (!item) return;
    else if (drag.type === 'fixture' || drag.type === 'text' || drag.type === 'stairs') { item.x = r3(Math.round((o.x + dx) * 20) / 20); item.y = r3(Math.round((o.y + dy) * 20) / 20); }
    else if (drag.type === 'opening') { const w = floor().walls.find(x => x.id === item.wall); item.pos = r3(PF.clamp(G.project(w, p).pos, item.w / 2, G.len(w) - item.w / 2)); }
    else if (drag.type === 'wall') {
      const vert = Math.abs(o.x1 - o.x2) < 0.01, horiz = Math.abs(o.y1 - o.y2) < 0.01;
      if (!vert && !horiz) return;
      const axis = vert ? 'x' : 'y', other = vert ? 'y' : 'x';
      const next = r3(Math.round((o[axis + '1'] + (vert ? dx : dy)) * 20) / 20);
      const cur = item[axis + '1'];
      if (next !== cur) {
        const keep = snapshot(), n = G.rooms(floor()).length;
        moveLine(axis, cur, Math.min(o[other + '1'], o[other + '2']), Math.max(o[other + '1'], o[other + '2']), r3(next - cur));
        if (G.rooms(floor()).length < n) restore(keep);
        inspector();
      }
    }
    draw();
  });
  const release = e => {
    pointers.delete(e.pointerId);
    const d = drag; drag = null;
    if (!d) return;
    const moved = Math.hypot(e.clientX - d.sx, e.clientY - d.sy) > 6;
    if (d.type === 'draft' && ed.draft) {
      const { from, to, kind } = ed.draft;
      if (kind === 'wall') {
        if (moved || !d.first) {
          if (addWall(from, to, thickness())) {
            pulse(to);
            const closed = floor().walls.slice(0, -1).some(w => G.project(w, to).d < 0.02);
            ed.draft = closed ? null : { kind: 'wall', from: to, to };
          }
          ed.guides = [];
        }
      } else if (kind === 'room') {
        ed.draft = null; ed.guides = [];
        if (moved) addRect(Math.min(from.x, to.x), Math.min(from.y, to.y), Math.abs(to.x - from.x), Math.abs(to.y - from.y));
      }
      draw();
    } else if (d.moved && d.type !== 'pan' && d.type !== 'pinch') { push(d.before); commit(); }
  };
  svg.addEventListener('pointerup', release);
  svg.addEventListener('pointercancel', release);
  svg.addEventListener('wheel', e => { e.preventDefault(); const b = svg.getBoundingClientRect(); zoom(Math.exp(-e.deltaY * 0.0012), e.clientX - b.left, e.clientY - b.top); }, { passive: false });
  svg.addEventListener('dblclick', () => { if (ed.tool === 'wall') { ed.draft = null; ed.guides = []; draw(); } });
  stage.addEventListener('dragover', e => e.preventDefault());
  stage.addEventListener('drop', e => { e.preventDefault(); const k = e.dataTransfer.getData('text/plain'); if (PF.FIXTURES[k]) addFixture(k, world(e)); });

  /* ----- context menu ----- */
  function closeMenu() { const m = PF.$('.ctx'); if (m) m.remove(); }
  svg.addEventListener('contextmenu', e => {
    e.preventDefault(); closeMenu();
    const hit = e.target.closest('[data-kind]'), kind = hit && hit.dataset.kind, p = world(e);
    if (kind === 'room' || kind === 'label') ed.sel = { kind: 'room', id: +hit.dataset.id };
    else if (kind && kind !== 'rotate') ed.sel = { kind, id: hit.dataset.id };
    else ed.sel = null;
    inspector(); draw();
    const items = [];
    if (ed.sel) {
      if (ed.sel.kind === 'opening') items.push(['Flip swing', commands.flip]);
      if (['fixture', 'text', 'stairs'].includes(ed.sel.kind)) items.push(['Duplicate', duplicateSel]);
      if (ed.sel.kind === 'room') items.push(['Rename room', () => { ed.drawer = true; inspector(); PF.$('#roomName').focus(); }]);
      items.push(['Delete', removeSel]);
    }
    items.push(['Draw wall from here', () => { setTool('wall'); ed.draft = { kind: 'wall', from: snapPoint(p), to: snapPoint(p) }; draw(); }], ['Draw a room', () => setTool('room')], ['Fit to screen', commands.fit]);
    const b = stage.getBoundingClientRect(), m = document.createElement('div');
    m.className = 'ctx'; m.setAttribute('role', 'menu');
    items.forEach(([label, fn]) => { const x = document.createElement('button'); x.type = 'button'; x.setAttribute('role', 'menuitem'); x.textContent = label; x.addEventListener('click', ev => { ev.stopPropagation(); closeMenu(); fn(); }); m.appendChild(x); });
    m.style.left = Math.min(e.clientX - b.left, b.width - 210) + 'px'; m.style.top = Math.min(e.clientY - b.top, b.height - items.length * 40 - 16) + 'px';
    stage.appendChild(m); m.firstChild.focus();
  });

  /* ----- keyboard ----- */
  PF.on(document, 'keydown', e => {
    if (PF.modalOpen() || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
    const k = e.key, low = k.toLowerCase();
    if (ed.locked) { if (k === '?') commands.keys(); return; }
    if (e.ctrlKey || e.metaKey) {
      if (low === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); }
      if (low === 'y') { e.preventDefault(); redo(); }
      if (low === 'd') { e.preventDefault(); duplicateSel(); }
      return;
    }
    if (ed.demo) { if (k === 'Escape') stopDemo(true); return; }
    if (k === '?') { commands.keys(); return; }
    const sizing = ed.tool === 'room' ? /^[0-9.x ×]$/i.test(k) : ed.tool === 'wall' && ed.draft ? /^[0-9.]$/.test(k) : false;
    if (sizing && !(k === ' ' && !ed.typed) && !(e.target.tagName === 'BUTTON' && k === ' ') && !(!ed.typed && !/[0-9.]/.test(k))) { e.preventDefault(); ed.typed += k; draw(); return; }
    if (ed.typed && k === 'Backspace') { e.preventDefault(); ed.typed = ed.typed.slice(0, -1); draw(); return; }
    if (ed.typed && k === 'Enter') {
      e.preventDefault();
      const typed = ed.typed; ed.typed = '';
      if (ed.tool === 'room') {
        const m = typed.match(/^\s*(\d*\.?\d+)\s*[x×]\s*(\d*\.?\d+)\s*$/i);
        if (!m) { PF.toast('Type a size such as 3.6 x 4.2'); draw(); return; }
        const w = +m[1], h = +m[2];
        if (w < 0.5 || h < 0.5 || w > 30 || h > 30) { PF.toast('Sizes must be between 0.5 and 30 metres'); draw(); return; }
        let at = ed.lastRect;
        if (at) { restore(at.before); ed.undo.pop(); }
        else { const c = world({ clientX: svg.getBoundingClientRect().left + stage.clientWidth / 2, clientY: svg.getBoundingClientRect().top + stage.clientHeight / 2 }); const b = G.floorBox(floor()); at = floor().walls.length ? { x: b.x + b.w, y: b.y + 0.15 } : { x: r3(Math.round((c.x - w / 2) * 10) / 10), y: r3(Math.round((c.y - h / 2) * 10) / 10) }; }
        ed.draft = null;
        addRect(at.x, at.y, w, h);
      } else {
        const len = parseFloat(typed), d = ed.draft;
        if (!(len > 0.2 && len <= 40)) { PF.toast('Enter a length in metres'); draw(); return; }
        let ux = d.to.x - d.from.x, uy = d.to.y - d.from.y; const l = Math.hypot(ux, uy);
        if (l < 0.01) { ux = 1; uy = 0; } else { ux /= l; uy /= l; }
        const to = { x: r3(d.from.x + ux * len), y: r3(d.from.y + uy * len) };
        if (addWall(d.from, to, thickness())) { ed.draft = { kind: 'wall', from: to, to }; pulse(to); }
      }
      ed.guides = []; draw(); return;
    }
    if (k === 'Escape') { closeMenu(); ed.draft = null; ed.typed = ''; ed.sel = null; ed.guides = []; ed.lastRect = null; if (ed.tool !== 'select') setTool('select'); else { inspector(); draw(); } return; }
    if (k === 'Delete' || k === 'Backspace') { e.preventDefault(); removeSel(); return; }
    const tool = TOOLS.find(t => t[2].toLowerCase() === low);
    if (tool) { setTool(tool[0]); return; }
    if (k === '+' || k === '=') zoom(1.2);
    if (k === '-') zoom(0.83);
    if (k === '0') commands.fit();
    if (k.startsWith('Arrow') && ed.mode === '2d') {
      e.preventDefault();
      const dx = k === 'ArrowLeft' ? -1 : k === 'ArrowRight' ? 1 : 0, dy = k === 'ArrowUp' ? -1 : k === 'ArrowDown' ? 1 : 0, item = selected(), step = e.shiftKey ? 0.25 : 0.05;
      if (item && item.x != null) mutate(() => { item.x = r3(item.x + dx * step); item.y = r3(item.y + dy * step); });
      else { ed.view.x -= dx * 40; ed.view.y -= dy * 40; draw(); }
    }
  });
  PF.on(window, 'online', () => { ed.offline = false; status(); PF.toast('Back online. Changes synced'); });
  PF.on(window, 'offline', () => { ed.offline = true; status(); });
  PF.on(window, 'resize', () => { fit(); draw(); });

  fit(); refresh();
  requestAnimationFrame(() => { if (svg.isConnected && !ed.demo) { fit(); draw(); status(); } });
  if (PF.pendingDemo) { PF.pendingDemo = false; PF.later(startDemo, 250); }
}
})();
