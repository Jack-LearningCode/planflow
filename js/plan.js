'use strict';
/* Plan geometry and rendering. All model units are metres; walls are centrelines with a thickness. */
(function () {
const EPS = 0.004;
const r3 = v => Math.round(v * 1000) / 1000;
const G = PF.geo = {};

G.len = w => Math.hypot(w.x2 - w.x1, w.y2 - w.y1);
G.dir = w => { const l = G.len(w) || 1; return { x: (w.x2 - w.x1) / l, y: (w.y2 - w.y1) / l }; };
G.project = (w, p) => {
  const dx = w.x2 - w.x1, dy = w.y2 - w.y1, l2 = dx * dx + dy * dy || 1;
  const t = PF.clamp(((p.x - w.x1) * dx + (p.y - w.y1) * dy) / l2, 0, 1);
  const x = w.x1 + t * dx, y = w.y1 + t * dy;
  return { x, y, t, d: Math.hypot(p.x - x, p.y - y), pos: t * Math.sqrt(l2) };
};
G.nearestWall = (walls, p, max = 0.4) => {
  let best = null;
  walls.forEach(w => { const q = G.project(w, p); if (q.d <= max && (!best || q.d < best.d)) best = Object.assign(q, { wall: w }); });
  return best;
};
function crossing(a, b) {
  const rx = a.x2 - a.x1, ry = a.y2 - a.y1, sx = b.x2 - b.x1, sy = b.y2 - b.y1;
  const den = rx * sy - ry * sx;
  if (Math.abs(den) < 1e-9) return null;
  const t = ((b.x1 - a.x1) * sy - (b.y1 - a.y1) * sx) / den;
  const u = ((b.x1 - a.x1) * ry - (b.y1 - a.y1) * rx) / den;
  if (t < -0.001 || t > 1.001 || u < -0.001 || u > 1.001) return null;
  return { x: a.x1 + t * rx, y: a.y1 + t * ry, t, u };
}
G.area = poly => poly.reduce((s, p, i) => { const q = poly[(i + 1) % poly.length]; return s + p.x * q.y - q.x * p.y; }, 0) / 2;
G.inside = (poly, p) => {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if ((a.y > p.y) !== (b.y > p.y) && p.x < (b.x - a.x) * (p.y - a.y) / (b.y - a.y) + a.x) c = !c;
  }
  return c;
};
G.bbox = pts => {
  const xs = pts.map(p => p.x), ys = pts.map(p => p.y);
  const x = Math.min(...xs), y = Math.min(...ys);
  return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
};
G.floorBox = floor => {
  const pts = [];
  floor.walls.forEach(w => pts.push({ x: w.x1, y: w.y1 }, { x: w.x2, y: w.y2 }));
  return pts.length ? G.bbox(pts) : { x: 0, y: 0, w: 8, h: 6 };
};

/* split walls at junctions and crossings, then trace the faces of the planar graph */
G.faces = walls => {
  const nodes = [], edges = new Map();
  const node = p => {
    let i = nodes.findIndex(n => Math.abs(n.x - p.x) < EPS && Math.abs(n.y - p.y) < EPS);
    if (i < 0) { nodes.push({ x: p.x, y: p.y, out: [] }); i = nodes.length - 1; }
    return i;
  };
  walls.forEach(w => {
    const cuts = [{ t: 0, x: w.x1, y: w.y1 }, { t: 1, x: w.x2, y: w.y2 }];
    walls.forEach(o => {
      if (o === w) return;
      [{ x: o.x1, y: o.y1 }, { x: o.x2, y: o.y2 }].forEach(p => { const q = G.project(w, p); if (q.d < EPS) cuts.push({ t: q.t, x: q.x, y: q.y }); });
      const c = crossing(w, o);
      if (c) cuts.push({ t: PF.clamp(c.t, 0, 1), x: c.x, y: c.y });
    });
    cuts.sort((a, b) => a.t - b.t);
    for (let i = 1; i < cuts.length; i++) {
      const a = node(cuts[i - 1]), b = node(cuts[i]);
      if (a === b) continue;
      const k = Math.min(a, b) + '-' + Math.max(a, b);
      if (!edges.has(k)) edges.set(k, { a, b, t: w.t }); else edges.get(k).t = Math.max(edges.get(k).t, w.t);
    }
  });
  edges.forEach(e => {
    const A = nodes[e.a], B = nodes[e.b];
    A.out.push({ to: e.b, t: e.t, ang: Math.atan2(B.y - A.y, B.x - A.x) });
    B.out.push({ to: e.a, t: e.t, ang: Math.atan2(A.y - B.y, A.x - B.x) });
  });
  nodes.forEach(n => n.out.sort((a, b) => a.ang - b.ang));
  const seen = new Set(), inner = [], outer = [];
  nodes.forEach((n, i) => n.out.forEach(first => {
    if (seen.has(i + '>' + first.to)) return;
    let u = i, e = first, path = [], guard = 0;
    while (!seen.has(u + '>' + e.to) && guard++ < 2000) {
      seen.add(u + '>' + e.to);
      path.push({ i: u, x: nodes[u].x, y: nodes[u].y, t: e.t });
      const v = e.to, out = nodes[v].out, k = out.findIndex(o => o.to === u);
      u = v; e = out[(k - 1 + out.length) % out.length];
    }
    for (let changed = true; changed && path.length > 2;) {   /* strip dangling spurs */
      changed = false;
      for (let k = 0; k < path.length; k++) {
        const p = path[(k - 1 + path.length) % path.length], q = path[(k + 1) % path.length];
        if (p.i === q.i) {
          const j = (k + 1) % path.length;
          p.t = q.t;
          path = path.filter((_, x) => x !== k && x !== j);
          changed = true; break;
        }
      }
    }
    if (path.length < 3) return;
    const a = G.area(path);
    if (a > 0.3) inner.push(path);
    else if (a < -0.3) {
      const rev = path.slice().reverse();
      const ts = path.map(p => p.t);
      rev.forEach((p, k) => { rev[k] = { x: p.x, y: p.y, i: p.i, t: ts[(path.length - 2 - k + path.length) % path.length] }; });
      outer.push(rev);
    }
  }));
  return { inner, outer };
};

/* move every edge inwards by half its wall thickness (polygon must have positive area) */
G.inset = poly => {
  const n = poly.length;
  const keep = poly.filter((p, i) => {
    const a = poly[(i - 1 + n) % n], c = poly[(i + 1) % n];
    const cross = (p.x - a.x) * (c.y - p.y) - (p.y - a.y) * (c.x - p.x);
    return !(Math.abs(cross) < 1e-6 && Math.abs(a.t - p.t) < 1e-6);
  });
  const m = keep.length;
  const lines = keep.map((p, i) => {
    const q = keep[(i + 1) % m], l = Math.hypot(q.x - p.x, q.y - p.y) || 1;
    const dx = (q.x - p.x) / l, dy = (q.y - p.y) / l, o = p.t / 2;
    return { px: p.x - dy * o, py: p.y + dx * o, qx: q.x - dy * o, qy: q.y + dx * o, dx, dy };
  });
  const out = [];
  lines.forEach((b, i) => {
    const a = lines[(i - 1 + m) % m], den = a.dx * b.dy - a.dy * b.dx;
    if (Math.abs(den) < 1e-6) out.push({ x: r3(a.qx), y: r3(a.qy) }, { x: r3(b.px), y: r3(b.py) });
    else {
      const t = ((b.px - a.px) * b.dy - (b.py - a.py) * b.dx) / den;
      out.push({ x: r3(a.px + a.dx * t), y: r3(a.py + a.dy * t) });
    }
  });
  return out;
};

const OUTB = /^(garage|outbuilding|shed)/i;
G.rooms = floor => G.faces(floor.walls).inner.map(face => {
  const poly = G.inset(face), box = G.bbox(poly);
  const label = floor.labels.find(l => G.inside(face, l));
  let c = { x: box.x + box.w / 2, y: box.y + box.h / 2 };
  if (!G.inside(poly, c)) c = label ? { x: label.x, y: label.y } : poly[0];
  return { face, poly, area: Math.abs(G.area(poly)), box, c, label, name: label ? label.name : '' };
});

PF.floorArea = (plan, floor, opt) => {
  const faces = G.faces(floor.walls), rooms = G.rooms(floor);
  let total = 0;
  faces.outer.forEach(o => {
    const inHere = rooms.filter(r => G.inside(o, r.c));
    const outb = inHere.length && inHere.every(r => OUTB.test(r.name));
    if (outb && !opt.garage) return;
    let a = Math.abs(G.area(G.inset(o)));
    if (!outb && !opt.garage) inHere.filter(r => OUTB.test(r.name)).forEach(r => { a -= r.area; });
    if (opt.basis === 'IPMS' && !outb && plan.party != null) {
      o.forEach((p, i) => { const q = o[(i + 1) % o.length]; if (Math.abs(p.x - plan.party) < EPS && Math.abs(q.x - plan.party) < EPS) a += Math.max(0, Math.abs(q.y - p.y) - p.t) * p.t / 2; });
    }
    total += a;
  });
  if (opt.headroom) (floor.eaves || []).forEach(e => { total -= e.w * e.h; });
  return Math.max(0, total);
};
PF.areas = (plan, opt) => {
  const o = opt || PF.state.areaOpts;
  const floors = plan.floors.map(f => ({ id: f.id, name: f.name, area: PF.floorArea(plan, f, o) }));
  return { floors, total: floors.reduce((s, f) => s + f.area, 0) };
};
PF.basisLabel = () => PF.state.areaOpts.basis === 'IPMS' ? 'IPMS 3B' : 'GIA';

/* ---------- resizing: move a wall line, stretching everything joined to it ---------- */
PF.moveLine = (f, axis, value, lo, hi, delta) => {
  const other = axis === 'x' ? 'y' : 'x';
  const onLine = w => Math.abs(w[axis + '1'] - value) < 0.11 && Math.abs(w[axis + '2'] - value) < 0.11;
  for (let grew = true; grew;) {
    grew = false;
    f.walls.filter(onLine).forEach(w => {
      const a = Math.min(w[other + '1'], w[other + '2']), b = Math.max(w[other + '1'], w[other + '2']);
      if (a <= hi + 0.02 && b >= lo - 0.02 && (a < lo - 0.001 || b > hi + 0.001)) { lo = Math.min(lo, a); hi = Math.max(hi, b); grew = true; }
    });
  }
  const hit = (v, o) => Math.abs(v - value) < 0.11 && o >= lo - 0.02 && o <= hi + 0.02;
  const pts = f.openings.map(o => PF.doorGeom(f.walls.find(x => x.id === o.wall), o).c);
  G.rooms(f).forEach(r => { if (r.label && r.face.some(p => hit(p[axis], p[other]))) r.label[axis] = r3(r.label[axis] + delta / 2); });
  f.walls.forEach(w => ['1', '2'].forEach(n => { if (hit(w[axis + n], w[other + n])) w[axis + n] = r3(w[axis + n] + delta); }));
  f.openings.forEach((o, i) => {
    const w = f.walls.find(x => x.id === o.wall), c = pts[i];
    if (hit(c[axis], c[other])) c[axis] += delta;
    o.pos = r3(PF.clamp(G.project(w, c).pos, o.w / 2, Math.max(o.w / 2, G.len(w) - o.w / 2)));
  });
};

/* ---------- naming and checks ---------- */
PF.ROOM_NAMES = ['Kitchen', 'Kitchen/Diner', 'Reception Room', 'Bedroom 1', 'Bedroom 2', 'Bedroom 3', 'Bedroom 4', 'Bathroom', 'En-suite', 'WC', 'Utility', 'Hallway', 'Landing', 'Garage', 'Conservatory', 'Loft Room', 'Store'];
PF.suggestName = (plan, floor, room) => {
  const used = new Set(plan.floors.flatMap(f => f.labels.map(l => l.name)));
  const first = list => list.find(n => !used.has(n)) || list[list.length - 1];
  const a = room.area, narrow = Math.min(room.box.w, room.box.h);
  if (a < 2.6) return used.has('WC') ? 'Store' : 'WC';
  if (narrow < 1.6) return floor.id === 'first' ? 'Landing' : 'Hallway';
  if (a < 5) return floor.id === 'ground' ? first(['Utility', 'Store']) : first(['Bathroom', 'En-suite']);
  if (floor.id === 'ground') return a > 15 && !used.has('Reception Room') ? 'Reception Room' : first(['Kitchen', 'Hallway', 'Reception Room', 'Utility', 'Store']);
  if (floor.id === 'loft') return 'Loft Room';
  return first(['Bedroom 1', 'Bedroom 2', 'Bedroom 3', 'Bedroom 4']);
};
PF.autoName = (plan, floor) => {
  const added = [];
  G.rooms(floor).forEach(r => {
    if (r.label) return;
    const l = { x: r3(r.c.x), y: r3(r.c.y), name: PF.suggestName(plan, floor, r), auto: true };
    floor.labels.push(l); added.push(l);
  });
  return added;
};
PF.check = plan => {
  const issues = [];
  plan.floors.forEach(f => {
    let open = null, crossed = null;
    f.walls.forEach(w => {
      [[w.x1, w.y1], [w.x2, w.y2]].forEach(([x, y]) => {
        if (!f.walls.some(o => o !== w && G.project(o, { x, y }).d < 0.02)) open = open || { x, y };
      });
      f.walls.forEach(o => {
        if (o === w) return;
        const c = crossing(w, o);
        if (c && c.t > 0.03 && c.t < 0.97 && c.u > 0.03 && c.u < 0.97) crossed = crossed || c;
      });
    });
    const rooms = G.rooms(f);
    if (open) issues.push({ floor: f.id, text: f.name + ' floor has an unclosed wall', at: open });
    if (crossed) issues.push({ floor: f.id, text: f.name + ' floor has overlapping rooms', at: crossed });
    rooms.filter(r => !r.name).forEach(r => issues.push({ floor: f.id, text: f.name + ' floor has an unlabelled room', at: r.c }));
  });
  if (plan.floors.some(f => f.walls.length) && plan.compass == null) issues.push({ text: 'No compass on this plan', fix: 'compass' });
  return issues;
};

/* ---------- fixtures (local coordinates, centred, metres) ---------- */
const rc = (x, y, w, h, rx = 0) => `<rect x="${r3(x)}" y="${r3(y)}" width="${r3(w)}" height="${r3(h)}" rx="${rx}"/>`;
const ci = (x, y, r) => `<circle cx="${r3(x)}" cy="${r3(y)}" r="${r3(r)}"/>`;
const el = (x, y, a, b) => `<ellipse cx="${r3(x)}" cy="${r3(y)}" rx="${r3(a)}" ry="${r3(b)}"/>`;
const ln = (a, b, c, d) => `<path d="M${r3(a)} ${r3(b)}L${r3(c)} ${r3(d)}"/>`;
const box = (w, h) => rc(-w / 2, -h / 2, w, h, 0.03);
const FX = PF.FIXTURES = {
  sink: ['Sink', 'Kitchen', 1.0, 0.6, (w, h) => box(w, h) + rc(-w / 2 + 0.08, -h / 2 + 0.1, w * 0.45, h - 0.18, 0.06) + ci(-w / 2 + 0.08 + w * 0.22, 0.02, 0.03) + ln(w * 0.12, -0.1, w * 0.42, -0.1) + ln(w * 0.12, 0.05, w * 0.42, 0.05)],
  hob: ['Hob', 'Kitchen', 0.6, 0.6, (w, h) => box(w, h) + ci(-0.14, -0.14, 0.09) + ci(0.14, -0.14, 0.07) + ci(-0.14, 0.14, 0.07) + ci(0.14, 0.14, 0.09)],
  fridge: ['Fridge freezer', 'Kitchen', 0.6, 0.65, (w, h) => box(w, h) + ln(-w / 2, -h / 2, w / 2, h / 2) + ln(w / 2, -h / 2, -w / 2, h / 2)],
  worktop: ['Worktop run', 'Kitchen', 2.4, 0.6, (w, h) => box(w, h) + ln(-w / 2, h / 2 - 0.05, w / 2, h / 2 - 0.05)],
  bath: ['Bath', 'Bathroom', 1.7, 0.7, (w, h) => box(w, h) + rc(-w / 2 + 0.08, -h / 2 + 0.07, w - 0.16, h - 0.14, 0.22) + ci(-w / 2 + 0.22, 0, 0.035)],
  shower: ['Shower', 'Bathroom', 0.9, 0.9, (w, h) => box(w, h) + ln(-w / 2, -h / 2, w / 2, h / 2) + ci(0, 0, 0.05)],
  toilet: ['WC pan', 'Bathroom', 0.4, 0.7, (w, h) => rc(-w / 2, -h / 2, w, 0.18, 0.03) + el(0, 0.1, w * 0.4, 0.23)],
  basin: ['Basin', 'Bathroom', 0.55, 0.45, (w, h) => box(w, h) + el(0, 0.03, w * 0.34, h * 0.3) + ci(0, -h / 2 + 0.07, 0.025)],
  doublebed: ['Double bed', 'Bedroom', 1.5, 2.0, (w, h) => box(w, h) + rc(-w / 2 + 0.1, -h / 2 + 0.1, w / 2 - 0.15, 0.35, 0.08) + rc(0.05, -h / 2 + 0.1, w / 2 - 0.15, 0.35, 0.08) + ln(-w / 2, -h / 2 + 0.62, w / 2, -h / 2 + 0.62)],
  singlebed: ['Single bed', 'Bedroom', 0.9, 1.9, (w, h) => box(w, h) + rc(-w / 2 + 0.12, -h / 2 + 0.1, w - 0.24, 0.32, 0.08) + ln(-w / 2, -h / 2 + 0.58, w / 2, -h / 2 + 0.58)],
  wardrobe: ['Wardrobe', 'Bedroom', 1.2, 0.6, (w, h) => box(w, h) + ln(0, -h / 2, 0, h / 2) + ln(-w / 2, -h / 2, 0, h / 2) + ln(w / 2, -h / 2, 0, h / 2)],
  sofa: ['Sofa', 'Living', 2.1, 0.9, (w, h) => rc(-w / 2, -h / 2, w, h, 0.12) + rc(-w / 2 + 0.18, -h / 2 + 0.24, w - 0.36, h - 0.26, 0.05) + ln(0, -h / 2 + 0.24, 0, h / 2)],
  armchair: ['Armchair', 'Living', 0.85, 0.85, (w, h) => rc(-w / 2, -h / 2, w, h, 0.14) + rc(-w / 2 + 0.16, -h / 2 + 0.22, w - 0.32, h - 0.25, 0.05)],
  dining: ['Dining table', 'Living', 1.4, 0.9, (w, h) => rc(-w / 2, -h / 2, w, h, 0.05) + [-0.35, 0.35].map(x => rc(x - 0.2, -h / 2 - 0.3, 0.4, 0.25, 0.08) + rc(x - 0.2, h / 2 + 0.05, 0.4, 0.25, 0.08)).join('')],
  tv: ['TV unit', 'Living', 1.4, 0.4, (w, h) => box(w, h) + ln(-w * 0.3, 0, w * 0.3, 0)],
  washer: ['Washing machine', 'Utility', 0.6, 0.6, (w, h) => box(w, h) + ci(0, 0.03, 0.2) + ci(0, 0.03, 0.12)],
  dryer: ['Tumble dryer', 'Utility', 0.6, 0.6, (w, h) => box(w, h) + ci(0, 0.03, 0.2) + ln(-0.1, 0.03, 0.1, 0.03)],
  radiator: ['Radiator', 'Heating', 1.0, 0.12, (w, h) => box(w, h) + [-0.3, -0.1, 0.1, 0.3].map(x => ln(x, -h / 2, x, h / 2)).join('')],
  boiler: ['Boiler', 'Heating', 0.45, 0.35, (w, h) => box(w, h) + ci(0, 0, 0.1)],
  shed: ['Shed', 'Outdoor', 1.8, 1.2, (w, h) => box(w, h) + ln(-w / 2, 0, w / 2, 0)],
  patio: ['Patio table', 'Outdoor', 1.0, 1.0, () => ci(0, 0, 0.45) + ci(0, 0, 0.04)],
  car: ['Car', 'Outdoor', 1.8, 4.2, (w, h) => rc(-w / 2, -h / 2, w, h, 0.6) + rc(-w / 2 + 0.2, -0.7, w - 0.4, 1.8, 0.25)]
};

/* ---------- 2D rendering ---------- */
PF.EDITOR_STYLE = { wall: 'var(--wall)', ink: 'var(--ink)', ink2: 'var(--ink-2)', paper: 'var(--surface)', fill: 'var(--surface)', fx: 'var(--ink-3)', fills: null, hatched: false };
PF.kitStyle = kit => ({ wall: kit.wallColour, ink: '#111827', ink2: '#4B5563', paper: '#FFFFFF', fill: '#FFFFFF', fx: '#6B7280', fills: kit.mono ? null : kit.fills, hatched: kit.wallStyle === 'hatched', labelStyle: kit.labelStyle });
const roomKind = n => /bed/i.test(n) ? 'bed' : /kitchen|utility/i.test(n) ? 'kitchen' : /bath|wc|suite/i.test(n) ? 'bath' : /hall|landing|store/i.test(n) ? 'hall' : /reception|living|dining|conserv|loft/i.test(n) ? 'living' : 'other';
const pathOf = poly => 'M' + poly.map(p => p.x + ' ' + p.y).join('L') + 'Z';

PF.doorGeom = (w, o) => {
  const d = G.dir(w), n = { x: -d.y, y: d.x };
  const c = { x: w.x1 + d.x * o.pos, y: w.y1 + d.y * o.pos };
  const a = { x: c.x - d.x * o.w / 2, y: c.y - d.y * o.w / 2 }, b = { x: c.x + d.x * o.w / 2, y: c.y + d.y * o.w / 2 };
  return { d, n, c, a, b };
};
function openingSVG(w, o, st, px) {
  const { d, n, a, b } = PF.doorGeom(w, o), t = w.t / 2 + 0.006;
  const q = (p, k) => r3(p.x + n.x * k) + ' ' + r3(p.y + n.y * k);
  let s = `<path d="M${q(a, t)}L${q(b, t)}L${q(b, -t)}L${q(a, -t)}Z" fill="${st.paper}"/>`;
  const jambs = `M${q(a, t)}L${q(a, -t)}M${q(b, t)}L${q(b, -t)}`;
  const sw = r3(px * 1.2);
  if (o.type === 'window') s += `<path d="${jambs}M${q(a, t)}L${q(b, t)}M${q(a, -t)}L${q(b, -t)}M${q(a, 0)}L${q(b, 0)}" fill="none" stroke="${st.wall}" stroke-width="${sw}"/>`;
  else {
    s += `<path d="${jambs}" fill="none" stroke="${st.wall}" stroke-width="${sw}"/>`;
    if (o.type === 'door') {
      const side = o.flip ? -1 : 1, h = o.hinge ? b : a, far = o.hinge ? a : b;
      const hx = h.x + n.x * t * side, hy = h.y + n.y * t * side;
      const fx = far.x + n.x * t * side, fy = far.y + n.y * t * side;
      const ex = hx + n.x * o.w * side, ey = hy + n.y * o.w * side;
      const sweep = (o.hinge ? 1 : 0) ^ (o.flip ? 1 : 0) ? 0 : 1;
      s += `<path d="M${r3(hx)} ${r3(hy)}L${r3(ex)} ${r3(ey)}" stroke="${st.wall}" stroke-width="${r3(px * 1.8)}" fill="none"/><path d="M${r3(ex)} ${r3(ey)}A${o.w} ${o.w} 0 0 ${sweep} ${r3(fx)} ${r3(fy)}" stroke="${st.fx}" stroke-width="${r3(px)}" fill="none"/>`;
    } else s += `<path d="M${q(a, 0)}L${q(b, 0)}" stroke="${st.fx}" stroke-width="${r3(px)}" stroke-dasharray="${r3(px * 5)} ${r3(px * 4)}" fill="none"/>`;
  }
  return `<g data-kind="opening" data-id="${o.id}">${s}</g>`;
}
function stairsSVG(s, st, px) {
  const n = Math.max(3, Math.round(s.h / 0.24));
  let d = `M${s.x} ${s.y}h${s.w}v${s.h}h${-s.w}Z`;
  for (let i = 1; i < n; i++) d += `M${s.x} ${r3(s.y + s.h * i / n)}h${s.w}`;
  const mx = s.x + s.w / 2;
  d += `M${mx} ${s.y + s.h - 0.12}V${s.y + 0.15}M${mx - 0.14} ${s.y + 0.32}L${mx} ${s.y + 0.15}L${mx + 0.14} ${s.y + 0.32}`;
  return `<g data-kind="stairs" data-id="${s.id}"><path d="${d}" fill="${st.fill}" fill-opacity="0.01" stroke="${st.fx}" stroke-width="${r3(px)}"/></g>`;
}
PF.fixtureSVG = (f, st, px) => {
  const def = FX[f.type];
  return `<g data-kind="fixture" data-id="${f.id}" transform="translate(${f.x} ${f.y}) rotate(${f.rot || 0})" fill="${st.paper}" stroke="${st.fx}" stroke-width="${r3(px * 1.1)}">${def[4](def[2], def[3])}</g>`;
};

/* opt: px (metres per screen pixel), style, imperial, labels, furniture, areas */
PF.floorSVG = (floor, opt) => {
  const st = opt.style, px = opt.px, rooms = opt.rooms || G.rooms(floor);
  let s = '';
  if (st.hatched) s += `<defs><pattern id="${opt.pid || 'hatch'}" patternUnits="userSpaceOnUse" width="0.09" height="0.09" patternTransform="rotate(45)"><rect width="0.09" height="0.09" fill="${st.paper}"/><rect width="0.03" height="0.09" fill="${st.wall}"/></pattern></defs>`;
  rooms.forEach((r, i) => {
    const fill = st.fills ? (st.fills[roomKind(r.name)] || st.fill) : st.fill;
    s += `<path data-kind="room" data-id="${i}" d="${pathOf(r.poly)}" fill="${fill}"/>`;
  });
  (floor.eaves || []).forEach(e => {
    let d = '';
    for (let k = 0.15; k < e.w + e.h; k += 0.2) {
      const x1 = Math.max(0, k - e.h), x2 = Math.min(k, e.w);
      d += `M${r3(e.x + x1)} ${r3(e.y + k - x1)}L${r3(e.x + x2)} ${r3(e.y + k - x2)}`;
    }
    s += `<path d="${d}" stroke="${st.fx}" stroke-width="${r3(px)}" opacity="0.55" fill="none"/><rect x="${e.x}" y="${e.y}" width="${e.w}" height="${e.h}" fill="none" stroke="${st.fx}" stroke-width="${r3(px)}" stroke-dasharray="${r3(px * 6)} ${r3(px * 4)}"/>`;
  });
  floor.stairs.forEach(x => { s += stairsSVG(x, st, px); });
  if (opt.furniture !== false) floor.fixtures.forEach(f => { s += PF.fixtureSVG(f, st, px); });
  floor.walls.forEach(w => {
    const d = `M${w.x1} ${w.y1}L${w.x2} ${w.y2}`;
    s += `<g data-kind="wall" data-id="${w.id}"><path d="${d}" stroke="${st.wall}" stroke-width="${w.t}" stroke-linecap="square" fill="none"/>`;
    if (st.hatched && w.t > px * 4) s += `<path d="${d}" stroke="url(#${opt.pid || 'hatch'})" stroke-width="${r3(Math.max(0.01, w.t - px * 2.4))}" stroke-linecap="square" fill="none"/>`;
    s += '</g>';
  });
  floor.openings.forEach(o => { const w = floor.walls.find(x => x.id === o.wall); if (w) s += openingSVG(w, o, st, px); });
  if (opt.labels !== false) rooms.forEach((r, i) => {
    /* keep the label clear of a flight of stairs inside the room */
    const t = floor.stairs.find(x => G.inside(r.poly, { x: x.x + x.w / 2, y: x.y + x.h / 2 }));
    if (t) {
      const left = t.x - r.box.x, right = r.box.x + r.box.w - (t.x + t.w);
      r = Object.assign({}, r, { fit: right >= left ? { x: t.x + t.w + right / 2, w: right } : { x: r.box.x + left / 2, w: left } });
    }
    s += PF.labelSVG(r, i, opt);
  });
  floor.texts.forEach(t => { s += `<text data-kind="text" data-id="${t.id}" x="${t.x}" y="${t.y}" font-size="${r3(px * 13)}" text-anchor="middle" fill="${st.ink}" font-family="Inter, Arial, sans-serif">${PF.esc(t.text)}</text>`; });
  return s;
};
/* room label component: name, primary dimensions, secondary dimensions */
PF.labelSVG = (r, i, opt) => {
  const st = opt.style, name = r.name || 'Unlabelled room';
  const [a, b] = PF.dims(r.box.w, r.box.h, opt.imperial);
  const lines = [{ t: name, k: 1, w: 600, c: st.ink, f: 'Inter, Arial, sans-serif' }];
  if (st.labelStyle !== 'name') lines.push({ t: a, k: 0.9, w: 500, c: st.ink2, f: "'JetBrains Mono', Consolas, monospace" });
  if (st.labelStyle !== 'name' && st.labelStyle !== 'metric') lines.push({ t: '(' + b + ')', k: 0.82, w: 400, c: st.ink2, f: "'JetBrains Mono', Consolas, monospace" });
  if (opt.areas) lines.push({ t: PF.area(r.area), k: 0.82, w: 400, c: st.ink2, f: "'JetBrains Mono', Consolas, monospace" });
  const widest = Math.max(...lines.map(l => l.t.length * 0.62 * l.k));
  const height = lines.length * 1.35;
  const fit = r.fit || { x: r.c.x, w: r.box.w };
  const fs = r3(Math.min(opt.px * 13, fit.w * 0.92 / widest, r.box.h * 0.85 / height));
  const top = r.c.y - (lines.length - 1) * fs * 0.67;
  return `<g data-kind="label" data-id="${i}" text-anchor="middle">` + lines.map((l, k) =>
    `<text stroke="${st.paper}" stroke-width="${r3(fs * 0.22)}" paint-order="stroke" stroke-linejoin="round" x="${r3(fit.x)}" y="${r3(top + k * fs * 1.34 + fs * 0.35)}" font-size="${r3(fs * l.k)}" font-weight="${l.w}" fill="${l.c}" font-family="${l.f}">${PF.esc(l.t)}</text>`).join('') + '</g>';
};
PF.samplePlan = () => Object.assign({ address: '14 Willen Road, Milton Keynes MK15' }, PF.semiPlan());
PF.thumbSVG = plan => {
  const f = plan.floors.find(x => x.walls.length);
  if (!f) return '<span class="muted">Not drawn yet</span>';
  const b = G.floorBox(f), pad = 0.5, px = Math.max(b.w / 240, b.h / 160);
  return `<svg viewBox="${b.x - pad} ${b.y - pad} ${b.w + pad * 2} ${b.h + pad * 2}" role="img" aria-label="Plan thumbnail">${PF.floorSVG(f, { px, style: PF.EDITOR_STYLE, labels: false })}</svg>`;
};

/* ---------- branded export sheet ---------- */
PF.PRESETS = {
  listing: { name: 'Rightmove/Zoopla listing image', note: 'PNG, 1600 × 1200', w: 1600, h: 1200, format: 'PNG' },
  brochure: { name: 'Print brochure A4', note: 'PDF, A4 portrait', w: 1240, h: 1754, format: 'PDF', paper: 'A4', orient: 'portrait' },
  card: { name: 'Window card', note: 'PDF, A4 landscape', w: 1754, h: 1240, format: 'PDF', paper: 'A4', orient: 'landscape' }
};
PF.sheetSVG = (plan, kit, opt) => {
  const W = opt.w, H = opt.h, st = PF.kitStyle(kit), k = Math.min(W, H) / 1200;
  const floors = plan.floors.filter(f => f.walls.length && (!opt.floors || opt.floors.includes(f.id)));
  const font = kit.font === 'Serif' ? "Georgia, 'Times New Roman', serif" : kit.font === 'Mono' ? "'JetBrains Mono', Consolas, monospace" : 'Inter, Arial, sans-serif';
  const txt = (x, y, s, size, o = {}) => `<text x="${x}" y="${y}" font-size="${size}" fill="${o.fill || '#111827'}" font-weight="${o.weight || 400}" text-anchor="${o.anchor || 'start'}" font-family="${o.font || font}">${PF.esc(s)}</text>`;
  const pad = 48 * k, head = 150 * k, foot = 190 * k;
  let s = `<rect width="${W}" height="${H}" fill="#FFFFFF"/><rect width="${W}" height="${head}" fill="${kit.primary}"/>`;
  if (kit.logo) s += `<image href="${PF.esc(kit.logo)}" x="${pad}" y="${32 * k}" width="${86 * k}" height="${86 * k}" preserveAspectRatio="xMidYMid meet"/>`;
  else s += `<rect x="${pad}" y="${32 * k}" width="${86 * k}" height="${86 * k}" rx="${16 * k}" fill="${kit.accent}"/>` + txt(pad + 43 * k, 89 * k, kit.initials, 36 * k, { fill: kit.primary, weight: 700, anchor: 'middle' });
  s += txt(pad + 112 * k, 72 * k, kit.name, 34 * k, { fill: '#FFFFFF', weight: 600 }) + txt(pad + 112 * k, 112 * k, plan.address, 24 * k, { fill: '#FFFFFF' });
  s += `<rect y="${head}" width="${W}" height="${6 * k}" fill="${kit.accent}"/>`;
  const areaW = W - pad * 2, areaH = H - head - foot - pad * 2;
  const boxes = floors.map(f => PF.geo.floorBox(f));
  const cols = H > W ? 1 : Math.max(1, floors.length), rows = Math.ceil(floors.length / cols) || 1;
  const cw = areaW / cols, ch = areaH / rows;
  const scale = Math.min(...boxes.map(b => Math.min((cw - 40 * k) / (b.w + 0.4), (ch - 70 * k) / (b.h + 0.4))), 400);
  const areas = PF.areas(plan);
  floors.forEach((f, i) => {
    const b = boxes[i], cx = pad + (i % cols) * cw + cw / 2, cy = head + pad + Math.floor(i / cols) * ch + (ch - 50 * k) / 2;
    s += `<g transform="translate(${cx - (b.x + b.w / 2) * scale} ${cy - (b.y + b.h / 2) * scale}) scale(${scale})">${PF.floorSVG(f, { px: 1.45 * k / scale, style: st, imperial: false, pid: 'h' + i })}</g>`;
    const a = areas.floors.find(x => x.id === f.id);
    const caption = f.name + ' floor' + (opt.area ? '  ·  ' + PF.area(a.area) + (opt.imperialToo ? ' (' + PF.sqft(a.area) + ')' : '') : '');
    s += txt(cx, head + pad + Math.floor(i / cols) * ch + ch - 14 * k, caption, 24 * k, { anchor: 'middle', weight: 600 });
  });
  const y = H - foot;
  s += `<line x1="${pad}" x2="${W - pad}" y1="${y}" y2="${y}" stroke="#D1D5DB"/>`;
  if (opt.area) {
    const total = areas.floors.filter(a => floors.some(f => f.id === a.id)).reduce((t, a) => t + a.area, 0);
    s += txt(pad, y + 46 * k, 'Approximate total area (' + PF.basisLabel() + '): ' + PF.area(total) + (opt.imperialToo ? ' / ' + PF.sqft(total) : ''), 28 * k, { weight: 700 });
  }
  if (opt.disclaimer) s += txt(pad, y + 90 * k, kit.disclaimer, 19 * k, { fill: '#4B5563' });
  s += txt(pad, y + 130 * k, kit.footer, 19 * k, { fill: kit.primary, weight: 600 });
  if (opt.compass && plan.compass != null) {
    const cx = W - pad - 46 * k, cy = y + 66 * k;
    s += `<g transform="translate(${cx} ${cy}) rotate(${plan.compass})"><circle r="${38 * k}" fill="none" stroke="#111827" stroke-width="${2 * k}"/><path d="M0 ${-32 * k}L${11 * k} ${14 * k}L0 ${6 * k}L${-11 * k} ${14 * k}Z" fill="#111827"/></g>` + txt(cx - 62 * k, cy + 7 * k, 'N', 22 * k, { weight: 700, anchor: 'middle' });
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${s}</svg>`;
};
})();
