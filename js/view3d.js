'use strict';
/* Automatic schematic 3D ("dollhouse") view, painted on a 2D canvas with an orthographic camera. */
(function () {
const G = PF.geo;
const FLOORS = { oak: ['Oak', '#D9B98C'], carpet: ['Carpet', '#CFCBC2'], tile: ['Tile', '#C9D6D8'], plain: ['Plain', '#F1EFEA'] };
const view = { az: -0.65, el: 0.85, zoom: 1, height: 2.4, finish: 'oak', furniture: true, show: 'all' };
const FH = { bath: 0.55, shower: 0.1, toilet: 0.45, basin: 0.85, doublebed: 0.55, singlebed: 0.55, wardrobe: 1.9, sofa: 0.75, armchair: 0.75, dining: 0.75, tv: 0.5, worktop: 0.9, sink: 0.92, hob: 0.92, fridge: 1.8, washer: 0.85, dryer: 0.85, radiator: 0.6, boiler: 0.8, shed: 1.6, patio: 0.7, car: 1.3 };

function shade(hex, k) {
  const n = parseInt(hex.slice(1), 16);
  return 'rgb(' + [n >> 16, (n >> 8) & 255, n & 255].map(v => Math.round(Math.min(255, v * k))).join(',') + ')';
}
function prism(list, pts, z0, z1, colour, bias = 0) { list.push({ pts, z0, z1, colour, bias }); }
function segment(list, w, a, b, z0, z1, colour) {
  const d = G.dir(w), n = { x: -d.y * w.t / 2, y: d.x * w.t / 2 };
  const L = G.len(w);
  for (let s = a; s < b - 0.001; s += 0.45) {
    const e = Math.min(b, s + 0.45);
    const p = k => ({ x: w.x1 + d.x * k, y: w.y1 + d.y * k });
    const A = p(s <= 0.001 ? -w.t / 2 : s), B = p(e >= L - 0.001 ? L + w.t / 2 : e);
    prism(list, [{ x: A.x + n.x, y: A.y + n.y }, { x: B.x + n.x, y: B.y + n.y }, { x: B.x - n.x, y: B.y - n.y }, { x: A.x - n.x, y: A.y - n.y }], z0, z1, colour);
  }
}
function scene(plan) {
  const floors = plan.floors.filter(f => f.walls.length && (view.show === 'all' || f.id === view.show));
  return floors.map((f, i) => {
    const items = [], rooms = G.rooms(f), H = view.height;
    f.walls.forEach(w => {
      const opens = f.openings.filter(o => o.wall === w.id).sort((a, b) => a.pos - b.pos);
      let at = 0;
      opens.forEach(o => {
        const a = o.pos - o.w / 2, b = o.pos + o.w / 2;
        if (a > at) segment(items, w, at, a, 0, H, '#F4F2ED');
        if (o.type === 'window') { segment(items, w, a, b, 0, 0.9, '#F4F2ED'); segment(items, w, a, b, 0.9, 2.05, '#9CCBE0'); segment(items, w, a, b, 2.05, H, '#F4F2ED'); }
        else segment(items, w, a, b, Math.min(2.05, H - 0.1), H, '#F4F2ED');
        at = b;
      });
      if (at < G.len(w)) segment(items, w, at, G.len(w), 0, H, '#F4F2ED');
    });
    if (view.furniture) {
      f.fixtures.forEach(x => {
        const d = PF.FIXTURES[x.type], r = (x.rot || 0) * Math.PI / 180, c = Math.cos(r), s = Math.sin(r);
        const pts = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => ({ x: x.x + u * d[2] / 2 * c - v * d[3] / 2 * s, y: x.y + u * d[2] / 2 * s + v * d[3] / 2 * c }));
        prism(items, pts, 0.02, FH[x.type] || 0.6, d[1] === 'Bathroom' ? '#E9F1F4' : d[1] === 'Kitchen' ? '#C9B08A' : '#8FA9A5');
      });
      f.stairs.forEach(t => {
        for (let k = 0; k < 10; k++) {
          const y = t.y + t.h - (k + 1) * t.h / 10;
          prism(items, [{ x: t.x, y }, { x: t.x + t.w, y }, { x: t.x + t.w, y: y + t.h / 10 }, { x: t.x, y: y + t.h / 10 }], 0.02, (k + 1) * Math.min(H, 2.4) / 10, '#B99A72');
        }
      });
    }
    return { f, rooms, items, index: i };
  });
}
function paint(canvas, plan, data, transparentBg) {
  const ratio = window.devicePixelRatio || 1, W = canvas.clientWidth || canvas.width, H = canvas.clientHeight || canvas.height;
  if (!W || !H) return;
  if (canvas.width !== Math.round(W * ratio)) { canvas.width = Math.round(W * ratio); canvas.height = Math.round(H * ratio); }
  const g = canvas.getContext('2d');
  g.setTransform(ratio, 0, 0, ratio, 0, 0);
  g.clearRect(0, 0, W, H);
  if (!transparentBg) { g.fillStyle = PF.isDark() ? '#0E1116' : '#FAFAF9'; g.fillRect(0, 0, W, H); }
  if (!data.length) return;
  const boxes = data.map(d => G.floorBox(d.f)), x0 = Math.min(...boxes.map(b => b.x)), y0 = Math.min(...boxes.map(b => b.y));
  const x1 = Math.max(...boxes.map(b => b.x + b.w)), y1 = Math.max(...boxes.map(b => b.y + b.h));
  const mx = (x0 + x1) / 2, my = (y0 + y1) / 2, top = view.height, mz = top / 2;
  const ca = Math.cos(view.az), sa = Math.sin(view.az), ce = Math.cos(view.el), se = Math.sin(view.el);
  const radius = Math.hypot(x1 - x0, y1 - y0) / 2;
  /* several floors sit side by side, ground on the left */
  const gap = radius * 2 + 0.6, n = data.length;
  /* leave room for the controls panel on wide canvases */
  const inset = !transparentBg && W > 800 ? 230 : 0, x00 = (W + inset) / 2;
  const scale = Math.min((W - inset) / (gap * n + 1.5), H / (radius * 2 * se + top * ce + 2)) * view.zoom;
  let shift = 0;
  const P = (x, y, z) => {
    const rx = (x - mx) * ca - (y - my) * sa, ry = (x - mx) * sa + (y - my) * ca;
    return { x: x00 + (rx + shift) * scale, y: H / 2 + (ry * se - (z - mz) * ce) * scale, depth: ry * ce + z * se };
  };
  const poly = (pts, fill, stroke) => {
    g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)); g.closePath();
    g.fillStyle = fill; g.fill();
    g.strokeStyle = stroke || fill; g.lineWidth = stroke ? 1 : 0.7; g.stroke();
  };
  data.forEach(d => {
    shift = (d.index - (n - 1) / 2) * gap;
    d.rooms.forEach(r => {
      const tiled = /kitchen|bath|wc|utility|suite/i.test(r.name), garage = /garage/i.test(r.name);
      const colour = garage ? '#B8B8B4' : tiled && view.finish !== 'plain' ? FLOORS.tile[1] : FLOORS[view.finish][1];
      poly(r.face.map(p => P(p.x, p.y, 0)), colour, shade(colour, 0.85));
    });
    const list = d.items.map(it => {
      const cx = it.pts.reduce((s, p) => s + p.x, 0) / it.pts.length, cy = it.pts.reduce((s, p) => s + p.y, 0) / it.pts.length;
      return { it, depth: P(cx, cy, 0).depth, z: it.z0 };
    }).sort((a, b) => a.depth - b.depth || a.z - b.z);
    list.forEach(({ it }) => {
      const n = it.pts.length;
      const mid = { x: it.pts.reduce((s, p) => s + p.x, 0) / n, y: it.pts.reduce((s, p) => s + p.y, 0) / n };
      it.pts.forEach((a, i) => {
        const b = it.pts[(i + 1) % n];
        let nx = b.y - a.y, ny = a.x - b.x;
        if (nx * ((a.x + b.x) / 2 - mid.x) + ny * ((a.y + b.y) / 2 - mid.y) < 0) { nx = -nx; ny = -ny; }
        const l = Math.hypot(nx, ny) || 1, facing = (nx * sa + ny * ca) / l;
        if (facing <= 0.001) return;
        const side = (nx * ca - ny * sa) / l;
        poly([P(a.x, a.y, it.z0), P(b.x, b.y, it.z0), P(b.x, b.y, it.z1), P(a.x, a.y, it.z1)], shade(it.colour, 0.74 + 0.16 * Math.max(0, side) + 0.08 * facing));
      });
      poly(it.pts.map(p => P(p.x, p.y, it.z1)), shade(it.colour, it.colour === '#F4F2ED' ? 0.55 : 1.04));
    });
    if (data.length > 1) {
      g.fillStyle = PF.isDark() ? '#F3F4F6' : '#111827'; g.font = '600 13px Inter, sans-serif'; g.textAlign = 'center';
      g.fillText(d.f.name + ' floor', x00 + shift * scale, Math.min(H - 12, H / 2 + radius * se * scale + 34));
    }
  });
}

PF.view3d = (host, plan) => {
  host.innerHTML = `<canvas id="c3" tabindex="0" aria-label="3D view of the plan. Drag or use the arrow keys to orbit, plus and minus to zoom."></canvas>
    <div class="v3d-controls">
      <label class="field"><span>Floors</span><select id="v3show"><option value="all">All floors, side by side</option>${plan.floors.filter(f => f.walls.length).map(f => `<option value="${f.id}">${f.name}</option>`).join('')}</select></label>
      <label class="field"><span>Wall height <b class="num" id="v3hv">${view.height.toFixed(1)}m</b></span><input type="range" id="v3h" min="1" max="3" step="0.1" value="${view.height}"></label>
      <label class="field"><span>Floor finish</span><select id="v3f">${Object.entries(FLOORS).map(([k, v]) => `<option value="${k}" ${k === view.finish ? 'selected' : ''}>${v[0]}</option>`).join('')}</select></label>
      <label class="switch"><input type="checkbox" id="v3x" ${view.furniture ? 'checked' : ''}><span></span>Show furniture</label>
      <button type="button" class="btn primary" id="v3e">${PF.icon('download')}Export 3D image</button>
      <p class="muted">Included in your plan. No credits.</p>
    </div>
    ${plan.floors.some(f => f.walls.length) ? '' : '<div class="empty overlay"><h3>Nothing to show yet</h3><p>Draw a room in 2D and it appears here.</p></div>'}`;
  const canvas = PF.$('#c3', host);
  if (view.show !== 'all' && !plan.floors.some(f => f.id === view.show && f.walls.length)) view.show = 'all';
  PF.$('#v3show', host).value = view.show;
  let data = scene(plan);
  const redraw = () => paint(canvas, plan, data);
  const rebuild = () => { data = scene(plan); redraw(); };
  PF.$('#v3show', host).addEventListener('change', e => { view.show = e.target.value; rebuild(); });
  PF.$('#v3h', host).addEventListener('input', e => { view.height = +e.target.value; PF.$('#v3hv', host).textContent = view.height.toFixed(1) + 'm'; rebuild(); });
  PF.$('#v3f', host).addEventListener('change', e => { view.finish = e.target.value; redraw(); });
  PF.$('#v3x', host).addEventListener('change', e => { view.furniture = e.target.checked; rebuild(); });
  PF.$('#v3e', host).addEventListener('click', () => canvas.toBlob(b => PF.saveFile(PF.slug(plan.address) + '-3d.png', b)));
  let last = null;
  canvas.addEventListener('pointerdown', e => { last = { x: e.clientX, y: e.clientY }; try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* synthetic */ } });
  canvas.addEventListener('pointerup', () => { last = null; });
  canvas.addEventListener('pointermove', e => {
    if (!last) return;
    view.az += (e.clientX - last.x) * 0.008; view.el = PF.clamp(view.el + (e.clientY - last.y) * 0.006, 0.35, 1.45);
    last = { x: e.clientX, y: e.clientY }; redraw();
  });
  canvas.addEventListener('wheel', e => { e.preventDefault(); view.zoom = PF.clamp(view.zoom * Math.exp(-e.deltaY * 0.001), 0.5, 3); redraw(); }, { passive: false });
  canvas.addEventListener('keydown', e => {
    const k = e.key;
    if (k === 'ArrowLeft') view.az -= 0.15; else if (k === 'ArrowRight') view.az += 0.15;
    else if (k === 'ArrowUp') view.el = Math.min(1.45, view.el + 0.1); else if (k === 'ArrowDown') view.el = Math.max(0.35, view.el - 0.1);
    else if (k === '+' || k === '=') view.zoom = Math.min(3, view.zoom * 1.15); else if (k === '-') view.zoom = Math.max(0.5, view.zoom / 1.15);
    else return;
    e.preventDefault(); e.stopPropagation(); redraw();
  });
  if (window.ResizeObserver) { const ro = new ResizeObserver(redraw); ro.observe(canvas); PF.cleanup.push(() => ro.disconnect()); }
  redraw();
};
/* static 3D preview used by the share view */
PF.paint3d = (canvas, plan) => paint(canvas, plan, scene(plan), true);
PF.slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);
})();
