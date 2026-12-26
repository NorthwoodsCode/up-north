// Ported from OLD site/lib/waystations.js: bridges, river path, cabins, lift line and wildlife pins.
// Cut at M1: the frontier and lakeland slices; the lift names are the mountain's own, not a business name.
import {city} from '../content/geography.js';
import {westSpans} from './downtown.js';
import {roadBridge, junction, inventedNumbers} from './roads.js';
// Geometry shared by path planning, art, the journal and photo mode.
// The bridges line up with open streets between downtown blocks.
export const crossings = westSpans;
export const bridges = [...crossings, roadBridge];
export const deckWidth = 3.1;
export const deckHalf = 26;
export const deckY = 3.8;
const rails = p => [-1, 1].map(side => ({x: p.x, z: p.z + side * deckWidth, w: deckHalf, d: .13, h: 4.8, rail: true}));
export const highwayRails = rails(roadBridge);
export const riverX = z => 49 + 21 * Math.sin(z * .036);
export const pathX = (z, bank) => riverX(z) + bank * 24;
export const onDeck = (x, z) => z < -305 && z > -400 && bridges.some(p =>
  Math.abs(x - p.x) <= deckHalf && z >= p.z - deckWidth && z <= p.z + deckWidth);
export function pathDistance(x, z) {
  if (z < -405 || z > -299) return Infinity;
  return Math.min(Math.abs(x - pathX(z, -1)), Math.abs(x - pathX(z, 1)));
}
export const cabins = [
  {x: -52, z: 73, name: 'Spruce cabin'},
  {x: -282, z: -34, name: 'West cabin'}
];
// West of the ice hollow, clear of the direct routes to all three relays.
const shanty = (x, z, paint) => ({x, z, w: 2, d: 1.7, h: 3.3, fixture: 'shanty', paint});
export const lakeHuts = [shanty(-19, -83, 0xb33a22), shanty(-31, -99, 0x14736b), shanty(-16, -114, 0x315b94)];
export const woodStand = {x: cabins[0].x + 3.88, z: cabins[0].z + 5.6, w: 1.22, d: .56, h: 2.12,
  fixture: 'firewood', number: inventedNumbers.firewood, price: '$5'};
export const lakesideProps = [...lakeHuts, woodStand];
// The snowmobile turns between the south and west huts and heads north.
export const sledMarks = Array.from({length: 161}, (_, i) => {
  const z = -58 - i * .5;
  return {x: -15 - 9 * Math.cos((z + 102) * .077), z};
});
export const bottom = {x: -164, z: -160, name: 'Rib Mountain base'};
export const summit = {x: -206, z: -300, name: 'Rib Mountain crest'};
export const liftLine = Array.from({length: 6}, (_, i) => ({
  x: bottom.x + (summit.x - bottom.x) * i / 5, z: bottom.z + (summit.z - bottom.z) * i / 5
}));
export const wreck = {x: -230, z: -159, name: 'Old snowcat'};
export const foxStart = {x: -18, z: 30, name: 'Fox trail'};
export const cache = {x: -47, z: 52, name: 'Hidden cache'};
export const foxTrail = [foxStart, {x: -25, z: 39}, {x: -36, z: 44}, cache];
// A compressed interpretive trail. These are posts for the communities
// along the route, not a street map of each town.
export const northRoute = [
  junction,
  {x: 104, z: -420, name: 'Merrill'},
  {x: 83, z: -445, name: 'Tomahawk'},
  {x: 9, z: -468, name: 'Minocqua'}
];
export function northPath(x, z) {
  if (z > -390 || z < -473) return Infinity;
  let d = Infinity;
  for (let i = 1; i < northRoute.length; i++) {
    const a = northRoute[i - 1];
    const b = northRoute[i];
    const u = b.x - a.x;
    const v = b.z - a.z;
    const t = Math.max(0, Math.min(1, ((x - a.x) * u + (z - a.z) * v) / (u * u + v * v)));
    d = Math.min(d, Math.hypot(x - a.x - t * u, z - a.z - t * v));
  }
  return d;
}
export const wildlife = [
  {species: 'Fox', ...foxStart},
  {species: 'Hare', x: 24, z: 47},
  {species: 'Owl', x: -65, z: 79},
  {species: 'Bear', x: -268, z: -18},
  {species: 'Hare', x: -159, z: -182},
  {species: 'Owl', x: 20, z: -354},
  {species: 'Bear', x: 261, z: 236},
  {species: 'Fox', x: 105, z: -400},
  {species: 'Hare', x: 117, z: 180}
];
export const camps = cabins.map(c => ({x: c.x + 1, z: c.z + 8, name: c.name}));
export const bridgeLamps = crossings.map(c => ({...c, z: c.z + 1.9}));
export const newClearings = [...cabins, ...camps, ...liftLine, wreck, ...wildlife, ...foxTrail, ...northRoute];

// Solid footprints use half extents. Keep the middle lane of each bridge
// wide enough for the companion and all the approach streets open.
export const cabinsAndRails = [
  ...lakesideProps,
  ...northRoute.map(p => ({x: p.x, z: p.z - 1.6, w: 2.95, d: .34, h: 3.5, post: true, name: p.name})),
  ...northRoute.slice(1).map((p, i) => ({x: p.x + 4.98, z: p.z - 1.6, w: 1.92, d: .86, h: [3.7, 2.7, 7.5][i], display: i + 1})),
  ...cabins.map(p => ({...p, w: 4.4, d: 3.4, h: 5.4, cabin: true})),
  ...cabins.map(p => ({x: p.x - 2.77, z: p.z + 5.29, w: 1.16, d: .32, h: 1.13, bench: true})),
  ...[-1, 1].flatMap(side => [
    {x: city.x + side * 6.8, z: city.z + (side < 0 ? 8.9 : -7.5), w: 1.16, d: .32, h: 1.13, bench: true},
    ...[-6, 6].map(dz => ({x: city.x + side * 9, z: city.z + dz, r: .62, h: 2.97, planter: true}))
  ]),
  ...crossings.flatMap(rails), ...highwayRails,
  ...liftLine.map(p => ({...p, r: .53, h: 9, tower: true}))
];
