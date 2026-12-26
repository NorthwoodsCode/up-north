// Ported from OLD site/lib/conover-layout.js: the Conover town layout, roads, sites and walking paths.
// North-up, +X east and +Z south. Rounded metre offsets traced from the
// 2025 Vilas aerial around US 45 opposite the store. See docs/sources.md (written at M5).
// Reduce the long gaps, then allow room for the full-size fronts and yards.
export const origin = {lat: 46.0457731, lon: -89.2591111};
const point = (x, z) => ({x, z});
const scaled = (east, south) => point(Math.round(east * .22), Math.round(south * .22));
const westJunction = scaled(7, -205);
const eastJunction = scaled(64, -604);
export const roads = {
  highway: [point(0, 85), point(0, 0), westJunction, scaled(22, -368), eastJunction, scaled(99, -820)],
  west: [point(-74, -42), point(-32, -42), point(-13, -44), westJunction],
  east: [eastJunction, scaled(486, -595), scaled(782, -598), point(195, -133), point(236, -145)]
};
function sample(line, a, b, value) {
  const ascending = line[1][a] > line[0][a];
  const i = line.findIndex((p, i) => i > 0 && (ascending ? value <= p[a] : value >= p[a]));
  const hi = i < 0 ? line.length - 1 : i;
  const p = line[hi - 1];
  const q = line[hi];
  return p[b] + (q[b] - p[b]) * (value - p[a]) / (q[a] - p[a]);
}
export const highwayX = z => sample(roads.highway, 'z', 'x', z);
export const countyZ = (x, east = true) => sample(east ? roads.east : roads.west, 'x', 'z', x);
export const roadDistance = (x, z) => Math.min(Math.abs(x - highwayX(z)), Math.abs(z - countyZ(x, x > highwayX(z))));

// A viewpoint is distinct from the facade or object it faces. Keep the
// walking position, orientation and model anchor together for all renderers.
function view(x, z, object, rotation = 0) {
  return {x, z, object, rotation, yaw: Math.atan2(object.x - x, z - object.z)};
}
const south = Math.PI;
const alongUS = z => highwayX(z) + 7;
const alongK = x => countyZ(x) + 7;
// Midpoints of the street-facing roof edges, rounded to metres. Apply the
// last two offsets in game space so a compressed block still fits its yards.
function frontage(east, southward, dx, dz) {
  const p = scaled(east, southward);
  return point(p.x + dx, p.z + dz);
}
const fuel = frontage(-40, 0, -12, 0);
const store = frontage(39, -134, 21, -4);
const civic = frontage(653, -549, -1, 20);
const station = frontage(712, -562, 25, 18);
const entrance = scaled(486, -595);
const crest = scaled(451, -259);
export const rink = point(crest.x, -90);
export const pavilion = point(entrance.x + 5, -91);
export const sites = {
  mart: view(alongUS(fuel.z), fuel.z, fuel, south / 2),
  hardware: view(alongUS(store.z), store.z, store, -south / 2),
  grade: view(alongUS(-79), -79, point(32, -79)),
  pioneer: view(74, alongK(74), point(71, -111), south),
  park: view(entrance.x, alongK(entrance.x), point(entrance.x + 5, -112), south),
  hill: view(crest.x, crest.z, rink),
  center: view(civic.x, alongK(civic.x), civic, south),
  hall: view(station.x, alongK(station.x), station, south)
};
const {mart, hardware, grade, pioneer, park, hill, center, hall} = sites;
const junction = point(90, alongK(90));
export const paths = [
  [junction, pioneer, point(alongUS(-126), -126), grade, point(alongUS(-45), -45), hardware, mart, point(7, 13)],
  [junction, park, center, hall, point(196, alongK(196))],
  [junction, point(87, -109), point(80, -100), point(80, -77), point(89, -71), point(hill.x, -70), hill]
];

function nearest(x, z) {
  let best = {distance: Infinity};
  for (const path of paths) for (let i = 1; i < path.length; i++) {
    const p = path[i - 1];
    const q = path[i];
    const dx = q.x - p.x;
    const dz = q.z - p.z;
    const t = Math.min(1, Math.max(0, ((x - p.x) * dx + (z - p.z) * dz) / (dx * dx + dz * dz)));
    const u = p.x + dx * t;
    const v = p.z + dz * t;
    const distance = Math.hypot(x - u, z - v);
    if (distance < best.distance) best = {distance, path, index: i - 1 + t, x: u, z: v};
  }
  return best;
}
export const onPath = (x, z) => nearest(x, z).distance <= 2.35;
// Three branches meet at the park entrance. A player can interrupt a
// guided walk anywhere and pick a new target without crossing a road.
export function directions(s, p) {
  const from = nearest(s.x, s.z);
  const to = nearest(p.x, p.z);
  const route = [from];
  if (from.path !== to.path) {
    route.push(...from.path.slice(0, Math.ceil(from.index)).reverse(), ...to.path.slice(1, Math.ceil(to.index)));
  } else if (from.index < to.index) {
    route.push(...from.path.slice(Math.floor(from.index) + 1, Math.ceil(to.index)));
  } else {
    route.push(...from.path.slice(Math.floor(to.index) + 1, Math.ceil(from.index)).reverse());
  }
  return [...route, p].map(({x, z}) => [x, z]);
}
const smooth = t => t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t);
export function slope(x, z) {
  // The contours rise south of the park. Round the summit and soften
  // the shoulders beyond the cleared run. The game grade is approximate.
  const u = x - crest.x;
  const v = z - crest.z;
  return 7.1 * smooth((v + 20) / 21) * (1 - smooth((Math.abs(u) - 6) / 17)) * (1 - smooth((v - 5) / 28));
}
