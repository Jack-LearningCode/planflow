'use strict';
/* Sample data. Everything here is fictional. */
(function () {
const W = (id, x1, y1, x2, y2, t) => ({ id, x1, y1, x2, y2, t });
function floor(id, name, walls, opens, extra = {}) {
  const openings = opens.map(([type, x, y, w, flip, hinge], i) => {
    const q = PF.geo.nearestWall(walls, { x, y }, 0.3);
    return q && { id: id + 'o' + i, type, wall: q.wall.id, pos: Math.round(q.pos * 1000) / 1000, w, flip: !!flip, hinge: !!hinge };
  }).filter(Boolean);
  return Object.assign({ id, name, walls, openings, stairs: [], fixtures: [], texts: [], labels: [], eaves: [] }, extra);
}
const F = (list, prefix) => list.map(([type, x, y, rot], i) => ({ id: prefix + i, type, x, y, rot: rot || 0 }));
const L = list => list.map(([x, y, name]) => ({ x, y, name }));

PF.semiPlan = () => {
  const ground = floor('ground', 'Ground', [
    W('g1', -0.15, -0.15, 6.05, -0.15, 0.3), W('g2', 6.05, -0.15, 6.05, 7.16, 0.3), W('g3', 3.65, 7.16, 6.05, 7.16, 0.3),
    W('g4', 3.75, 7.16, 3.75, 8.25, 0.3), W('g5', -0.15, 8.25, 3.75, 8.25, 0.3), W('g6', -0.15, -0.15, -0.15, 8.25, 0.3),
    W('g7', -0.15, 3.25, 6.05, 3.25, 0.1), W('g8', 3.65, 3.25, 3.65, 7.16, 0.1), W('g9', 4.85, 3.25, 4.85, 4.85, 0.1), W('g10', 4.85, 4.85, 6.05, 4.85, 0.1),
    W('x1', 7.1, 3.2, 9.9, 3.2, 0.2), W('x2', 9.9, 3.2, 9.9, 8.2, 0.2), W('x3', 7.1, 8.2, 9.9, 8.2, 0.2), W('x4', 7.1, 3.2, 7.1, 8.2, 0.2)
  ], [
    ['door', 4.8, 7.16, 0.9, true, false], ['door', 3.65, 4.4, 0.838, true, false], ['door', 4.25, 3.25, 0.838, true, false], ['door', 4.85, 4.05, 0.686, false, false],
    ['window', 1.8, 8.25, 2.1], ['window', 1.5, -0.15, 1.8], ['window', 4.4, -0.15, 1.5], ['window', 6.05, 5.9, 0.6], ['door', 6.05, 1.6, 0.838, false, false],
    ['arch', 8.5, 8.2, 2.1]
  ], {
    stairs: [{ id: 'gs', x: 3.75, y: 4.0, w: 0.9, h: 2.4 }],
    fixtures: F([['worktop', 1.3, 0.3], ['sink', 1.5, 0.3], ['hob', 3.0, 0.3], ['fridge', 5.55, 0.35], ['dining', 4.3, 2.0], ['sofa', 0.5, 5.7, -90], ['armchair', 1.7, 7.4, 180], ['tv', 3.35, 5.7, 90], ['toilet', 5.45, 3.65], ['basin', 5.6, 4.5, 90], ['car', 8.5, 5.7]], 'gf'),
    labels: L([[2.2, 2.0, 'Kitchen/Diner'], [1.8, 5.6, 'Reception Room'], [5.3, 6.0, 'Hallway'], [5.4, 4.1, 'WC'], [8.5, 4.2, 'Garage']])
  });
  const first = floor('first', 'First', [
    W('f1', -0.15, 0.65, 6.05, 0.65, 0.3), W('f2', 6.05, 0.65, 6.05, 8.25, 0.3), W('f3', -0.15, 8.25, 6.05, 8.25, 0.3), W('f4', -0.15, 0.65, -0.15, 8.25, 0.3),
    W('f5', 3.65, 0.65, 3.65, 3.95, 0.1), W('f6', -0.15, 3.95, 3.65, 3.95, 0.1), W('f7', 3.6, 3.95, 3.6, 8.25, 0.2), W('f8', 3.65, 2.75, 6.05, 2.75, 0.1), W('f9', 3.6, 5.35, 6.05, 5.35, 0.1)
  ], [
    ['door', 3.65, 3.35, 0.762, true, true], ['door', 3.6, 4.6, 0.762, true, false], ['door', 4.3, 2.75, 0.762, true, false], ['door', 4.4, 5.35, 0.762, false, false],
    ['window', 1.8, 8.25, 1.8], ['window', 1.8, 0.65, 1.5], ['window', 4.8, 0.65, 0.9], ['window', 4.8, 8.25, 1.2]
  ], {
    stairs: [{ id: 'fs', x: 3.75, y: 2.85, w: 0.9, h: 2.4 }],
    fixtures: F([['doublebed', 1.1, 6.1, -90], ['wardrobe', 2.4, 4.3], ['doublebed', 1.1, 2.1, -90], ['wardrobe', 3.25, 1.5, 90], ['singlebed', 5.4, 7.1], ['bath', 5.0, 1.15], ['toilet', 5.55, 2.3, 90], ['basin', 3.95, 1.9, -90]], 'ff'),
    labels: L([[1.9, 6.2, 'Bedroom 1'], [1.9, 2.3, 'Bedroom 2'], [4.8, 6.7, 'Bedroom 3'], [4.8, 1.8, 'Bathroom'], [5.3, 4.1, 'Landing']])
  });
  return { floors: [ground, first], party: -0.15, compass: 0 };
};

function flatPlan() {
  return { party: null, compass: 0, floors: [floor('ground', 'Ground', [
    W('a', -0.15, -0.15, 8.15, -0.15, 0.3), W('b', 8.15, -0.15, 8.15, 6.15, 0.3), W('c', -0.15, 6.15, 8.15, 6.15, 0.3), W('d', -0.15, -0.15, -0.15, 6.15, 0.3),
    W('e', 4.45, -0.15, 4.45, 6.15, 0.1), W('f', 4.45, 3.45, 8.15, 3.45, 0.1), W('g', 6.25, 3.45, 6.25, 6.15, 0.1)
  ], [['door', 4.45, 2.2, 0.838], ['door', 5.3, 3.45, 0.762], ['door', 7.2, 3.45, 0.762], ['window', 2, -0.15, 2.1], ['window', 6.4, -0.15, 1.5], ['window', 5.3, 6.15, 0.9]], {
    fixtures: F([['sofa', 0.6, 3.0, -90], ['doublebed', 6.3, 1.4], ['bath', 7.2, 5.6], ['worktop', 2.2, 5.65]], 'f'),
    labels: L([[2.2, 2.5, 'Reception Room'], [6.3, 1.8, 'Bedroom 1'], [5.3, 4.8, 'Kitchen'], [7.2, 4.6, 'Bathroom']])
  })] };
}
function bungalowPlan() {
  return { party: null, compass: 45, floors: [floor('ground', 'Ground', [
    W('a', -0.15, -0.15, 10.15, -0.15, 0.3), W('b', 10.15, -0.15, 10.15, 7.65, 0.3), W('c', -0.15, 7.65, 10.15, 7.65, 0.3), W('d', -0.15, -0.15, -0.15, 7.65, 0.3),
    W('e', -0.15, 3.45, 10.15, 3.45, 0.1), W('f', 3.45, -0.15, 3.45, 3.45, 0.1), W('g', 6.85, -0.15, 6.85, 3.45, 0.1), W('h', -0.15, 4.65, 10.15, 4.65, 0.1), W('i', 5.55, 4.65, 5.55, 7.65, 0.1)
  ], [['door', 1.6, 3.45, 0.762], ['door', 5, 3.45, 0.762], ['door', 8.4, 3.45, 0.762], ['door', 2.6, 4.65, 0.838], ['door', 7.8, 4.65, 0.838], ['door', 10.15, 4.05, 0.9], ['window', 1.6, -0.15, 1.5], ['window', 5, -0.15, 1.5], ['window', 8.4, -0.15, 1.2], ['window', 2.6, 7.65, 2.4], ['window', 7.8, 7.65, 1.8]], {
    labels: L([[1.6, 1.6, 'Bedroom 1'], [5, 1.6, 'Bedroom 2'], [8.4, 1.6, 'Bathroom'], [5, 4.05, 'Hallway'], [2.6, 6, 'Reception Room'], [7.8, 6, 'Kitchen/Diner']])
  })] };
}

PF.kitsDefault = () => [
  { id: 'willen', name: 'Willen & Co Estate Agents', initials: 'W&C', primary: '#14284B', accent: '#C9A24B', wallColour: '#14284B', wallStyle: 'solid', mono: false, fills: { living: '#FBF5E6', bed: '#EEF1F8', kitchen: '#F6F0DF', bath: '#E8EFF6', hall: '#F7F7F5', other: '#FFFFFF' }, labelStyle: 'full', font: 'Inter', disclaimer: 'Plan for illustrative purposes only; measurements are approximate.', footer: 'Willen & Co  ·  01908 496 0123  ·  hello@willenandco.example', logo: '' },
  { id: 'bletchley', name: 'Bletchley Lettings', initials: 'BL', primary: '#1E5E3A', accent: '#A7D7B5', wallColour: '#163F29', wallStyle: 'hatched', mono: true, fills: { living: '#EDF6EF', bed: '#F3F8F4', kitchen: '#E7F1EA', bath: '#EAF3F1', hall: '#FAFBFA', other: '#FFFFFF' }, labelStyle: 'metric', font: 'Inter', disclaimer: 'Plan for illustrative purposes only; measurements are approximate.', footer: 'Bletchley Lettings  ·  01908 496 0456  ·  lettings@bletchley.example', logo: '' },
  { id: 'ouzel', name: 'Ouzel Homes', initials: 'OH', primary: '#5B2A4E', accent: '#F2B8C6', wallColour: '#2B2B2B', wallStyle: 'solid', mono: true, fills: { living: '#FAF0F3', bed: '#F6EEF4', kitchen: '#FBF2F4', bath: '#F1EDF5', hall: '#FAFAFA', other: '#FFFFFF' }, labelStyle: 'full', font: 'Serif', disclaimer: 'Plan for illustrative purposes only; measurements are approximate.', footer: 'Ouzel Homes  ·  01908 496 0789  ·  sales@ouzel.example', logo: '' }
];
PF.clientsDefault = () => [
  { name: 'Willen & Co Estate Agents', kit: 'willen' }, { name: 'Bletchley Lettings', kit: 'bletchley' }, { name: 'Ouzel Homes', kit: 'ouzel' }
];

PF.plansDefault = () => {
  const mk = (id, address, status, kit, edited, gen, extra) => Object.assign({ id, address, status, kit, edited, archived: false }, gen(), extra);
  return [
    mk('p1', '14 Willen Road, Milton Keynes MK15', 'Awaiting approval', 'willen', '2026-12-14', PF.semiPlan),
    mk('p2', 'Flat 3, 22 Station Approach, Bletchley MK2', 'Final', 'bletchley', '2026-12-13', flatPlan),
    mk('p3', '7 Ashlade, Fishermead, Milton Keynes MK6', 'Draft', 'willen', '2026-12-12', bungalowPlan),
    mk('p4', 'Flat 4, 22 Station Approach, Bletchley MK2', 'Draft', 'bletchley', '2026-12-11', flatPlan),
    mk('p5', '31 Buckingham Road, Bletchley MK3', 'Final', 'ouzel', '2026-12-09', PF.semiPlan),
    mk('p6', '2 Church Green Road, Bletchley MK3', 'Final', 'bletchley', '2026-12-08', bungalowPlan),
    mk('p7', '58 Saxon Gate, Milton Keynes MK9', 'Awaiting approval', 'ouzel', '2026-12-04', flatPlan),
    mk('p8', '19 Marsh Drive, Great Linford MK14', 'Final', 'willen', '2026-11-27', PF.semiPlan)
  ];
};

/* loft floor with areas under 1.5m headroom */
PF.loftFloor = () => floor('loft', 'Loft', [
  W('l1', -0.15, 0.65, 6.05, 0.65, 0.3), W('l2', 6.05, 0.65, 6.05, 5.95, 0.3), W('l3', -0.15, 5.95, 6.05, 5.95, 0.3), W('l4', -0.15, 0.65, -0.15, 5.95, 0.3)
], [['window', 2.9, 0.65, 1.2], ['window', 2.9, 5.95, 1.2]], {
  labels: L([[2.9, 3.3, 'Loft Room']]), eaves: [{ x: 0, y: 0.8, w: 0.9, h: 5.0 }, { x: 5.0, y: 0.8, w: 0.9, h: 5.0 }]
});
PF.emptyFloor = (id, name) => ({ id, name, walls: [], openings: [], stairs: [], fixtures: [], texts: [], labels: [], eaves: [] });
})();
