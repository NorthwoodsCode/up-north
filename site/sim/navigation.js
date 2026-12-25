// Ported from OLD site/lib/navigation.js: collision buckets, obstacles, A* routing, scent trail, sight lines; ramming and altitude cut.
import {distance, ground, inBounds} from './region.js';

export const solid = o => !o.broken;

// Bucket the static collision shapes when a row of tiles changes. Keep
// references so a broken solid changes every query immediately.
const cell = v => Math.floor(v / 8);
const margin = 2;
const empty = [];

export function collisions(solids) {
  const cells = new Map();
  for (const o of solids) indexSolid(cells, o);
  return {cells, solids, count: solids.length, ray: new Set()};
}

function indexSolid(cells, o, remove = false) {
  const radius = o.tree ? Math.max(o.r, o.h * .086) : o.r;
  const w = (o.w ?? radius) + margin;
  const d = (o.d ?? radius) + margin;
  for (let i = cell(o.x - w); i <= cell(o.x + w); i++) {
    for (let j = cell(o.z - d); j <= cell(o.z + d); j++) {
      const id = i + j * 1024;
      if (remove) {
        const bucket = cells.get(id);
        const at = bucket.indexOf(o);
        if (at >= 0) bucket.splice(at, 1);
      } else {
        if (!cells.has(id)) cells.set(id, []);
        cells.get(id).push(o);
      }
    }
  }
}

// A sliding parked sled changes only a few buckets in the valley.
export function moveSolid(s, o, x, z, y) {
  const cells = s.collisionIndex?.cells;
  if (cells) indexSolid(cells, o, true);
  o.x = x;
  o.z = z;
  o.y = y;
  if (cells) indexSolid(cells, o);
}

// Cells already include trunk, canopy and camera clearance. Reuse the
// candidate set for the synchronous camera ray tests.
export function alongRay(s, x, z, endX, endZ) {
  const index = s.collisionIndex;
  if (index?.solids !== s.solids || index.count !== s.solids.length) return s.solids;
  const {ray, cells} = index;
  ray.clear();
  const left = cell(Math.min(x, endX));
  const right = cell(Math.max(x, endX));
  const top = cell(Math.min(z, endZ));
  const bottom = cell(Math.max(z, endZ));
  for (let i = left; i <= right; i++) {
    for (let j = top; j <= bottom; j++) {
      const bucket = cells.get(i + j * 1024);
      if (bucket) for (const o of bucket) ray.add(o);
    }
  }
  return ray;
}

export function nearSolids(s, x, z, r = .63) {
  const index = s.collisionIndex;
  if (r > margin || index?.solids !== s.solids || index.count !== s.solids.length) return s.solids;
  return index.cells.get(cell(x) + cell(z) * 1024) ?? empty;
}

// Local routes cover the visible scent trail. Plan only in the streamed
// tiles. Inflate trunks and walls by paw clearance, including diagonals.
export function clearStep(s, x, z, padding = .63, ignoreSled = null) {
  return !obstacle(s, x, z, padding, ignoreSled);
}

export function obstacle(s, x, z, padding, ignoreSled) {
  if (!inBounds(x, z)) return true;
  for (const o of nearSolids(s, x, z, padding)) {
    if (!solid(o) || ignoreSled && o.sled === ignoreSled) continue;
    if (o.w) {
      if (Math.abs(x - o.x) < o.w + padding && Math.abs(z - o.z) < o.d + padding) return o;
    } else if ((x - o.x) ** 2 + (z - o.z) ** 2 < (o.r + padding) ** 2) {
      return o;
    }
  }
}

// A* search on a metre grid. Reuse buffers between calls. A blocked
// destination resolves to the nearest reachable approach.
const span = 97;
const half = 48;
const center = half * span + half;
const blocked = new Uint8Array(span * span);
const cost = new Float32Array(span * span);
const weights = new Float32Array(span * span);
const parent = new Int16Array(span * span);
const heap = [];

function push(id, value) {
  let i = heap.length;
  while (i > 0) {
    const prev = (i - 1) >> 1;
    if (heap[prev].value <= value) break;
    heap[i] = heap[prev];
    i = prev;
  }
  heap[i] = {id, value};
}

function pop() {
  const top = heap[0];
  const last = heap.pop();
  if (heap.length) {
    let i = 0;
    while (2 * i + 1 < heap.length) {
      let j = 2 * i + 1;
      if (j + 1 < heap.length && heap[j + 1].value < heap[j].value) j++;
      if (heap[j].value >= last.value) break;
      heap[i] = heap[j];
      i = j;
    }
    heap[i] = last;
  }
  return top.id;
}

const offsets = [1, -1, span, -span, span + 1, span - 1, -span + 1, -span - 1];

export function route(s, from, goal, {padding = .95, avoid = null, arrival = .8, weight = null} = {}) {
  const left = from.x - half;
  const top = from.z - half;
  const X = goal.x - left;
  const Z = goal.z - top;
  blocked.fill(0);
  cost.fill(Infinity);
  heap.length = 0;
  if (weight) weights.fill(0);
  for (const o of s.solids) {
    if (!solid(o)) continue;
    const x = o.x - left;
    const z = o.z - top;
    const w = (o.w ?? o.r) + padding;
    const d = (o.d ?? o.r) + padding;
    if (x + w < 0 || x - w >= span || z + d < 0 || z - d >= span) continue;
    for (let j = Math.max(0, Math.ceil(z - d)); j <= Math.min(span - 1, z + d); j++) {
      for (let i = Math.max(0, Math.ceil(x - w)); i <= Math.min(span - 1, x + w); i++) {
        if (o.w || (i - x) ** 2 + (j - z) ** 2 <= w * w) blocked[j * span + i] = 1;
      }
    }
  }
  if (avoid) {
    for (let j = 0; j < span; j++) {
      for (let i = 0; i < span; i++) {
        if (avoid(left + i, top + j)) blocked[j * span + i] = 1;
      }
    }
  }
  let best = center;
  let remain = distance(from, goal);
  cost[center] = 0;
  push(center, remain);
  while (heap.length) {
    const id = pop();
    if (blocked[id] === 2) continue;
    blocked[id] = 2;
    const x = id % span;
    const z = Math.floor(id / span);
    const d = Math.hypot(x - X, z - Z);
    if (d < remain) {
      remain = d;
      best = id;
    }
    if (d < arrival) break;
    if (x === 0 || x === span - 1 || z === 0 || z === span - 1) {
      if (d <= distance(from, goal) - 42) break;
      continue;
    }
    for (const k of offsets) {
      const next = id + k;
      if (blocked[next]) continue;
      const diagonal = Math.abs(k) === span - 1 || Math.abs(k) === span + 1;
      if (diagonal) {
        const row = k < 0 ? -span : span;
        if (blocked[id + row] === 1 || blocked[next - row] === 1) continue;
      }
      const u = next % span;
      const v = Math.floor(next / span);
      if (!inBounds(u + left, v + top)) continue;
      // Surface weights are at least one. Evaluate only the cells we visit.
      const factor = weight ? (weights[next] ||= weight(u + left, v + top)) : 1;
      const nextCost = cost[id] + (diagonal ? Math.SQRT2 : 1) * factor;
      if (nextCost >= cost[next] - .0001) continue;
      cost[next] = nextCost;
      parent[next] = id;
      push(next, nextCost + Math.hypot(u - X, v - Z));
    }
  }
  const points = [];
  for (let i = best; i !== center; i = parent[i]) points.push({x: left + i % span, z: top + Math.floor(i / span)});
  return points.reverse();
}

export function scentTrail(s, goal) {
  if (!goal) return [];
  const path = s.path;
  if (!path || path.goal !== goal || distance(s, path) > 1.8 || distance(goal, path.end) > 2 || path.until < s.time) {
    s.path = {x: s.x, z: s.z, goal, end: {x: goal.x, z: goal.z}, until: s.time + 1.2, points: route(s, s, goal).slice(0, 42)};
  }
  return s.path.points;
}

// Check the line from an eye to a subject against the streamed terrain
// and solid silhouettes.
export function clearSight(s, eye, p, d, padding = 0) {
  for (let i = .25; i < d - .32; i += .27) {
    const t = i / d;
    const x = eye.x + (p.x - eye.x) * t;
    const z = eye.z + (p.z - eye.z) * t;
    const h = eye.y + (p.y - eye.y) * t;
    if (h < ground(x, z)) return false;
    for (const o of nearSolids(s, x, z)) {
      if (!solid(o) || h > o.y + o.h) continue;
      const hit = o.w ? Math.abs(x - o.x) < o.w + padding && Math.abs(z - o.z) < o.d + padding :
        (x - o.x) ** 2 + (z - o.z) ** 2 < (o.r + padding) ** 2;
      if (hit) return false;
    }
  }
  return true;
}
