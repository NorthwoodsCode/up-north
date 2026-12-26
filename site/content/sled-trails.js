// Ported from OLD site/lib/sled-trails.js: groomed sled-trail routes, lookup buckets and trail stakes.
// Changes on port: the trail once named after a real bar is 'Walleye Run' (D-29).
// Groomed forest routes in Explore. Shared knots are junctions, even when
// the two trails bend in different directions. The open ends meet existing
// trails, the club turnout or Pine Junction.
const cabin = [-66, 61];
const maples = [10, 151];
const birches = [90, 56];
const rows = [139, 215];
const east = [291, -65];
const {hypot, min, max, floor, ceil} = Math;
function trail(name, knots, loop = false) {
  const points = [];
  const n = knots.length;
  const at = i => knots[loop ? (i + n) % n : min(n - 1, max(0, i))];
  // Catmull-Rom keeps the groomer on the marked junctions. Sample once
  // so the map, clearance and both renderers follow the same bends.
  for (let i = 0; i < (loop ? n : n - 1); i++) {
    const a = at(i - 1);
    const b = at(i);
    const c = at(i + 1);
    const d = at(i + 2);
    const steps = ceil(hypot(c[0] - b[0], c[1] - b[1]) / 4);
    for (let j = 0; j < steps; j++) {
      const t = j / steps;
      const axis = k => b[k] + .5 * t * (c[k] - a[k] + t * (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k] + t * (3 * (b[k] - c[k]) + d[k] - a[k])));
      points.push({x: axis(0), z: axis(1)});
    }
  }
  const [x, z] = at(loop ? 0 : n - 1);
  points.push({x, z});
  return {name, points, loop};
}
export const sledTrails = [
  trail('Spruce Loop', [
    [0, 27], [-17, 31], [-30, 48], [-46, 50], cabin, [-74, 91], [-49, 126], [-21, 130], maples,
    [45, 145], [59, 113], [86, 88], birches, [58, 36], [30, 24]
  ], true),
  trail('Tamarack Loop', [
    cabin, [-104, 45], [-135, 46], [-171, 72], [-202, 58], [-236, 69], [-254, 120], [-292, 154],
    [-304, 203], [-274, 242], [-217, 254], [-180, 219], [-162, 161], [-116, 133], [-109, 90]
  ], true),
  trail('Red Pine Loop', [
    maples, [-24, 196], [-17, 255], [31, 283], [86, 271], rows, [125, 162], [136, 115], [117, 78],
    birches, [53, 67], [23, 106]
  ], true),
  trail('Junction Spur', [rows, [165, 200], [194, 201]]),
  trail('East Ridge', [
    birches, [111, 61], [142, 40], [181, 58], [221, 57], [256, 17], [264, -26], east,
    [335, -87], [387, -132], [418, -167], [421, -217]
  ]),
  trail('Walleye Run', [[188, -95], [214, -69], [251, -77], east]),
  trail('Jack Pine Run', [
    [210, -612], [250, -586], [308, -584], [342, -624], [329, -671], [343, -713],
    [335, -763], [302, -785], [287, -823], [251, -818], [219, -794]
  ]),
  trail('Lost Lake', [
    [-74, -635], [-120, -664], [-171, -647], [-235, -633], [-287, -657], [-309, -718],
    [-302, -781], [-262, -830], [-203, -849], [-175, -814], [-124, -789], [-60, -764]
  ])
];

// A terrain tile has thousands of samples. Only test nearby segments,
// including the shoulders on both sides of a bucket boundary.
const buckets = new Map();
const cell = x => floor(x / 16);
const stakes = [];
export const trailHalfWidth = 3.2;
for (const trail of sledTrails) {
  const {points} = trail;
  let next = 12;
  let side = 1;
  for (let i = 1; i < points.length; i++) {
    const {x, z} = points[i - 1];
    const p = points[i];
    const u = p.x - x;
    const v = p.z - z;
    const length = hypot(u, v);
    const segment = {x, z, u, v, sq: length * length, trail};
    for (let a = cell(min(x, p.x) - 8); a <= cell(max(x, p.x) + 8); a++) {
      for (let b = cell(min(z, p.z) - 8); b <= cell(max(z, p.z) + 8); b++) {
        const key = a + 1024 * b;
        if (!buckets.has(key)) buckets.set(key, []);
        buckets.get(key).push(segment);
      }
    }
    if (next <= length) {
      stakes.push({x: x + (u * next - side * v * 3.6) / length, z: z + (v * next + side * u * 3.6) / length, yaw: Math.atan2(u, v)});
      side = -side;
      next += 18;
    }
    next -= length;
  }
}
function nearest(x, z, byName) {
  const bucket = buckets.get(cell(x) + 1024 * cell(z));
  let best = 64;
  let trail;
  if (bucket) for (const p of bucket) {
    const dx = x - p.x;
    const dz = z - p.z;
    const t = min(1, max(0, (dx * p.u + dz * p.v) / p.sq));
    const sq = (dx - t * p.u) ** 2 + (dz - t * p.v) ** 2;
    if (sq < best) {
      best = sq;
      trail = p.trail;
    }
  }
  return byName ? best < trailHalfWidth ** 2 && trail.name : Math.sqrt(best);
}
export const sledDistance = (x, z) => nearest(x, z, false);
export const ridingTrail = s => nearest(s.x, s.z, true);

// Two pins on a loop can be separated by a long bend outside the local GPS
// grid. Aim down the shorter side of that loop before checking obstacles.
export function trailApproach(s, goal) {
  const closest = (points, p) => {
    let best = 25;
    let index = -1;
    for (let i = 0; i < points.length; i++) {
      const d = (points[i].x - p.x) ** 2 + (points[i].z - p.z) ** 2;
      if (d < best) {
        best = d;
        index = i;
      }
    }
    return index;
  };
  for (const {points, loop} of sledTrails) {
    const from = closest(points, s);
    if (from < 0) continue;
    const to = closest(points, goal);
    if (to < 0) continue;
    const count = points.length - Number(loop);
    let steps = to - from;
    if (loop && Math.abs(steps) > count / 2) steps -= Math.sign(steps) * count;
    for (let i = 1; i < Math.abs(steps); i++) {
      const p = points[(from + i * Math.sign(steps) + count) % count];
      if (hypot(p.x - s.x, p.z - s.z) > 35) return p;
    }
    return goal;
  }
  return goal;
}
// Omit posts where another groomed lane crosses the shoulder.
export const trailStakes = stakes.filter(p => sledDistance(p.x, p.z) > trailHalfWidth);
