// Ported from OLD site/lib/region.js: Wausau terrain, shore distance, region names and tiles; the northern frame and town fixtures are cut.
// Cut at M1: the unreachable tile grove and the clearing that served a frontier yard.
// The North Line trail posts (northRoute) stay as the Chapter 2 trailhead (D-62).
import {sledDistance, trailHalfWidth} from '../content/sled-trails.js';
import {seedStream} from './seed.js';
import {lots, signs, stage, squareTrees, streetAt, streetLamps, squareHalf} from './downtown.js';
import {city} from '../content/geography.js';
import {habitats, habitatAt, barns, drumTree, climbTree} from './habitats.js';
import {gradeRoad, roadRegion, roadClearance} from './roads.js';
import {crossings, bridges, cabins, newClearings, onDeck, deckHalf, deckY, pathDistance, riverX} from './waystations.js';
import {northPath, northRoute} from './waystations.js';

const {sin, cos, hypot, abs, max, min, exp} = Math;
const smooth = t => {
  t = max(0, min(t, 1));
  return t * t * (3 - 2 * t);
};
export const radius = 500;
export const cellSize = 32;
export const northEdge = -radius;
export const inBounds = (x, z) => abs(x) <= radius && z >= northEdge && z <= radius;
export const den = {x: 0, z: 30, name: 'Pack den'};
export const archZ = den.z + 6;
export const prison = {x: 0, z: -26, name: 'Ice hollow'};
export const tower = {x: 38, z: -12, name: 'Signal station'};
export const ridge = {x: -39, z: -36, name: 'Granite ridge'};
export const grove = {x: -34, z: 27, name: 'Black spruce'};
export const mountain = {x: -204, z: -308, name: 'Rib Mountain'};
export {city};
export const lake = {x: 9, z: -158, name: 'Lake Wausau'};
export const places = [den, prison, tower, ridge, grove, mountain, lake, city];
export const distance = (a, b) => hypot(a.x - b.x, a.z - b.z);

export function shoreDistance(x, z) {
  const inlet = hypot(x * .88, z) - 18 + .69 * sin(.42 * x) + .8 * sin(.53 * z + .22 * x);
  const creek = abs(z - 6 * sin(x * .148) - 42 * sin(x * .021) * smooth((-x - 65) / 90)) - 3.1 + max(0, x);
  const basin = hypot((x - 16 - 17 * sin(.038 * z)) * .98, z + 154) - 144 +
  5 * sin(.072 * x + .024 * z) + 4 * cos(.057 * z - .032 * x) + 1.3 * sin(.31 * x + .14 * z);
  const river = abs(x - riverX(z)) - 17 - 3 * cos(z * .1) + max(0, z + 196);
  // The original rescue clearing sits on a small island in the inlet.
  const island = max(9.6 - hypot(x * .73, z + 27), -100);
  const shore = 15 + z + smooth((abs(x) - 14) / 30) * (5 * sin(.14 * x) + 4 * cos(.076 * x));
  return min(inlet, creek, max(min(basin, river), island, 16 - hypot(x + 42, z + 37), shore));
}
export function townDistance(x, z) {
  return min(max(abs(x - 143) - 82, abs(z + 328) - 51), max(abs(x - 2) - 50, abs(z + 337) - 34));
}
function naturalGround(x, z, d, trail = sledDistance(x, z)) {
  if (d <= 0) return 0;
  const ridgeHeight = 8 * exp(-((x + 40) ** 2 + (z + 37) ** 2) / 405);
  const drift = .23 * sin(x * .47 + z * .19) + .17 * cos(z * .61 - x * .24) + .59 * sin(.16 * x) * sin(.21 * z);
  const rolls = 8 + 4.1 * sin(x * .045 + z * .015) + 3 * cos(z * .064) + 2.6 * cos(x * .12 - z * .042);
  const hill = hypot((x - mountain.x) * .77, z - mountain.z + .13 * (x - mountain.x));
  const rib = smooth(d / 55) * (75 * (1 - smooth(hill / 174)) + 11 * exp(-hill * hill / 1060));
  const summit = smooth(hill / 89);
  const edge = (21 + 7 * sin(x * .039 + z * .016) + 5 * cos(z * .052 + x * .017))
    * smooth((max(abs(x), z, northEdge - z + radius) - 447) / 83);
  // Groom the drifts but preserve the hills and the level camping sites
  // on the near side of the den.
  const groom = trail >= trailHalfWidth + 3 ? 0 : (1 - smooth((trail - trailHalfWidth) / 3)) * smooth((hypot(x, z - 22) - 10) / 7);
  const woods = 1.24 + drift * (1 - .88 * groom) + ridgeHeight + 2 * smooth((d - 8) / 32) +
  ((rolls - 8) * summit + 8) * smooth((d - 10) / 68) * smooth((hypot(x, z) - 60) / 70) + rib + edge * smooth(d / 29);
  const town = smooth((townDistance(x, z) + 1) / 20);
  return smooth(d / 5) * (3.8 + (woods - 3.8) * town);
}
const yards = [...cabins, ...northRoute, ...barns].map(p => ({...p, y: naturalGround(p.x, p.z, shoreDistance(p.x, p.z))}));
export function terrainHeight(x, z, d = shoreDistance(x, z), trail) {
  let y = naturalGround(x, z, d, trail);
  if (z < -290 && z > -381) {
    for (const p of crossings) {
      const edge = abs(x - p.x) - deckHalf;
      const weight = smooth((edge + 5) / 5) * smooth((11 - edge) / 11) * smooth((9 - abs(z - p.z)) / 5);
      y += (deckY - y) * weight;
    }
  }
  for (const p of yards) {
    if (abs(x - p.x) >= 12 || abs(z - p.z - 2) >= 14) continue;
    const edge = max(abs(x - p.x) - (p.z < -380 ? 7 : 6), abs(z - p.z - 2) - 8);
    y += (p.y - y) * (1 - smooth(edge / 6));
  }
  y = gradeRoad(x, z, y, deckY, deckHalf);
  // Continue Stewart through the gap between the two western highways.
  if (x >= -79 && x <= -53 && abs(z + 338) < 14) y += (deckY + 16 - y) * smooth((14 - abs(z + 338)) / 8);
  // Grade Stewart down from the high west bank. Preserve both highway
  // shoulders, the water under the decks and the approaches at deck level.
  if (z > -387 && z < -260 && x > -53 && x < 232) {
    const west = x < riverX(z);
    const edge = west ? max(-373 - z, z + 302, -45 - x) : max(-378 - z, z + 273, x - 225);
    // Ease into the slope at both curbs without a cliff in the middle.
    const t = max(0, min(1, (-x - 3) / 35));
    const flat = west ? deckY + 16 * (.8 * t + .2 * smooth(t)) : deckY;
    const apron = west ? 8 : 7;
    const weight = (1 - smooth(edge / apron)) * smooth(d / 5);
    y += (flat - y) * weight;
  }
  return y;
}
export function ground(x, z, d) {
  return onDeck(x, z) ? deckY : terrainHeight(x, z, d);
}
// Four clearings descend the eastern face. t is the distance downhill.
export function pisteX(i, t) {
  return mountain.x + 10 + .48 * t + i * (12 + .24 * t) + 6 * sin(t * .066 + i * .98);
}
export function runDistance(x, z) {
  const t = z - mountain.z;
  if (t < 0 || t > 163) return Infinity;
  let d = Infinity;
  for (let i = -2; i <= 1; i++) {
    d = min(d, abs(x - pisteX(i, t)));
  }
  return max(d - 5 - t * .024, 2 - t, t - 161);
}
export function regionAt(p) {
  if (p.z < -384) {
    for (const q of northRoute) {
      if (distance(p, q) < 9) return q.name;
    }
  }
  if (onDeck(p.x, p.z)) return bridges.find(b => abs(b.z - p.z) < 4).name;
  const road = roadRegion(p);
  if (road) return road;
  if (abs(p.x - city.x) <= squareHalf && abs(p.z - city.z) <= squareHalf) return 'The 400 Block';
  if (abs(p.x - 78) < 12 && abs(p.z + 368) < 8) return 'Dudley Tower';
  if (abs(p.x - 208) < 10 && abs(p.z - city.z) < 12) return 'Grand Theater';
  const street = streetAt(p.x, p.z, 6);
  if (street) return street.name;
  if (pathDistance(p.x, p.z) < 3) return 'Riverwalk';
  for (const c of cabins) {
    if (distance(p, c) < 12) return c.name;
  }
  const site = places.find(s => distance(s, p) < (s === ridge ? 18 : 9));
  if (site) return site.name;
  if (townDistance(p.x, p.z) < 9) return city.name;
  const habitat = habitatAt(p.x, p.z);
  if (habitat) return habitat.name;
  if (shoreDistance(p.x, p.z) <= 0) return p.z < -283 ? 'Wisconsin River' : p.x < -19 && p.z > -38 ? 'Raven creek' : lake.name;
  if (distance(p, mountain) < 155) return mountain.name;
  return 'Black spruce';
}

export const blocks = lots.map(p => ({...p, y: ground(p.x, p.z)}));
export const cityFixtures = [stage, ...signs, ...squareTrees].map(p => ({...p, y: ground(p.x, p.z)}));
export const posts = [];
for (let i = -2; i <= 1; i++) {
  for (let t = 16; t < 159; t += 18) {
    const x = pisteX(i, t) + 4 + t * .033;
    const z = mountain.z + t;
    if (shoreDistance(x, z) > 3) posts.push({x, z, y: ground(x, z), h: 5.5, r: .17});
  }
}
for (const p of streetLamps) {
  posts.push({...p, y: ground(p.x, p.z)});
}
export const mast = {x: mountain.x - 5, z: mountain.z - 3, h: 28, r: 1.65};
mast.y = ground(mast.x, mast.z);
export const crystals = [[-12, 9], [14, -7], [-33, 27], [-39, -36], [29, 34], [33, -42]];
const clearings = [...places, ...newClearings, ...crystals.map(([x, z]) => ({x, z}))];
const fixedTrees = [drumTree, climbTree];

// Each jittered grid belongs to exactly one tile. The border margin keeps
// trees in adjacent tiles apart without depending on generation order.
export function createTile(cx, cz) {
  const x = cx * cellSize;
  const z = cz * cellSize;
  const props = [];
  const cover = [];
  const random = seedStream((((cx + 32) * 73856093 ^ (cz + 32) * 19349663) >>> 0) % 2147483646 + 1);
  const sites = habitats.filter(p => hypot(p.x - x, p.z - z) < p.radius + cellSize * .71);
  const detail = seedStream(((cx * 83492791 ^ cz * 297121507 ^ 10631) >>> 0) % 2147483646 + 1);
  for (let i = 0; i < 36; i++) {
    const px = x + ((i % 6) + .2 + .6 * random() - 3) * cellSize / 6;
    const pz = z + (Math.floor(i / 6) + .2 + .6 * random() - 3) * cellSize / 6;
    const tree = random() < .82;
    const h = tree ? 4 + random() * 9 : .55 + random() ** 2 * 2.3;
    const r = tree ? .18 + h * .022 : h * .72;
    const angle = random() * 6.28;
    const type = Math.floor(random() * 6);
    const edge = shoreDistance(px, pz);
    if (edge < r + 1 || townDistance(px, pz) < 4 || streetAt(px, pz, 7 + r) || runDistance(px, pz) < 2) continue;
    if (roadClearance(px, pz) < r || northPath(px, pz) < 3 + r || pathDistance(px, pz) < 3 + r) continue;
    if (bridges.some(b => abs(px - b.x) < 39 && abs(pz - b.z) < 7)) continue;
    // Keep branches out of the chase camera when reading a trail sign.
    if (pz < -390 && northRoute.some(p => abs(px - p.x - 1) < 8 + r && abs(pz - p.z - 4) < 8 + r)) continue;
    // Keep a lane open between the den and the ice hollow.
    if (abs(px) < 7 && pz > -42 && pz < 43) continue;
    // Leave sightlines to the lit slopes and the eastern skyline.
    if (pz < 18 && pz > -85 && px > -(22 - pz) * .78 && px < (22 - pz) * .71) {
      if (pz > -21 || px > -7 && px < 8) continue;
      if (px < -21 && px > -39 && pz > -46) continue;
    }
    // Keep the eastern face of the mountain open to the camera.
    const east = px - mountain.x;
    const south = pz - mountain.z;
    if (east > 0 && east < 63 && south > -12 && south < east * 1.2 + 7) continue;
    if (clearings.some(p => (px - p.x) ** 2 + (pz - p.z) ** 2 < (r + 5.4) ** 2)) continue;
    const p = {x: px, z: pz, y: ground(px, pz, edge), tree, h, r, type, angle};
    const site = sites.find(o => distance(p, o) < o.radius);
    if (site) {
      const gap = distance(p, site);
      const kind = site.habitat;
      if (kind === 'farm') {
        // Keep the turkey flock in open snow. Saplings encroach on the old yard.
        if (gap < 9 || abs(px - site.x) < 7 && abs(pz - site.z + 10) < 6) continue;
        if (gap < 22) Object.assign(p, {tree: true, h: 1.2 + detail() * 3, r: .18, kind: 'sapling'});
      } else if (kind === 'pine') {
        // Each six-by-six tile starts the same distance from its edge.
        p.x = x + (i % 6 + .5 - 3) * cellSize / 6;
        p.z = z + (Math.floor(i / 6) + .5 - 3) * cellSize / 6;
        if (distance(p, site) < 6) continue;
        Object.assign(p, {tree: true, kind, y: ground(p.x, p.z), h: 11 + detail() * 4, r: .28});
      } else {
        if (gap < 7 + r || kind === 'cedar' && gap < 10) continue;
        if (kind === 'granite' && detail() < .54) {
          const height = .85 + detail() * 2.8;
          Object.assign(p, {tree: false, h: height, r: height * .81, kind, ledge: height > 2.6});
        } else if (tree && kind !== 'granite' && detail() < .89) {
          p.kind = kind === 'hardwood' ? (detail() < .5 ? 'maple' : 'oak') : kind;
        }
      }
    }
    // Check the final position and radius after aligning plantation trees
    // and sizing ledges. Keep a shoulder clear for the chase camera.
    if (sledDistance(p.x, p.z) > trailHalfWidth + 1.4 + p.r) props.push(p);
  }
  for (const p of fixedTrees) {
    if (Math.round(p.x / cellSize) === cx && Math.round(p.z / cellSize) === cz) {
      props.push({...p, tree: true, type: 1, angle: 0, y: ground(p.x, p.z)});
    }
  }
  // Ground cover has no collision footprint and never consumes a tree draw.
  if (sites.some(p => ['hardwood', 'cedar', 'tamarack'].includes(p.habitat))) {
    for (let i = 0; i < 160; i++) {
      const px = x + cellSize * (detail() - .5);
      const pz = z + cellSize * (detail() - .5);
      const site = sites.find(o => (o.x - px) ** 2 + (o.z - pz) ** 2 < o.radius ** 2);
      if (!site) continue;
      const leaves = site.habitat === 'hardwood';
      if (!leaves && (!['cedar', 'tamarack'].includes(site.habitat) || abs(shoreDistance(px, pz)) > 1.6 || abs(px - site.x) < 2)) continue;
      if (sledDistance(px, pz) < trailHalfWidth) continue;
      cover.push({x: px, z: pz, y: ground(px, pz), kind: leaves ? 'leaves' : 'cattails',
        h: (leaves ? .14 : 1.35) * (.65 + detail() * .55), angle: detail() * 6.28});
    }
  }
  return {x, z, props, cover};
}
