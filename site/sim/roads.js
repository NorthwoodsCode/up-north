// Ported from OLD site/lib/roads.js: WIS 29, the 45x90 route, road clearance and grading and the roadside props.
// Cut at M1: the Hatley deer camp, its driveway and its sign (D-51); the invented sign numbers live here.
import {wausauOrigin, valleyTown} from '../content/geography.js';

// Invented numbers: a leading zero never occurs on a real Wisconsin fire-number sign, so none can match a real address.
export const inventedNumbers = {fire: ['000142', '000217'], firewood: '000151'};
export const junction = {x: wausauOrigin.x, z: -395, name: 'Wausau · WIS 29'};
const roadZ = junction.z;
export const roadBridge = {x: 28, z: roadZ, name: 'WIS 29 bridge'};
export const marker = {x: -267, z: -484, name: '45×90 marker'};
export const marathon = valleyTown('marathon-city');
export const weston = valleyTown('weston');
export const hatley = valleyTown('hatley');
const bank = {x: -53, z: roadZ, name: 'West bank'};
const bend = {x: bank.x, z: marathon.z, name: 'WIS 29 bend'};
const turn = {x: marathon.x, z: -454, name: 'Farm road'};
const countyM = {x: -337, z: turn.z, name: 'County M'};
const countyU = {x: countyM.x, z: -470, name: 'County U'};
// The order and turn directions follow Visit Wausau's 45×90 route.
const meridian = {x: marker.x, z: countyU.z, name: 'Meridian Road'};
const west = [junction, {x: 61, z: roadZ, name: 'River bridge'}, bank, bend, marathon, turn, {x: -167, z: turn.z, name: 'Ginseng fields'},
  countyM, countyU, meridian, marker];
// Keep the US 51 stamp and bridge. Skirt downtown before turning south
// to Weston, then follow the trail just south of the eastbound road.
const south = {x: weston.x, z: roadZ, name: 'Southbound turn'};
const corner = {x: weston.x, z: hatley.z};
export const warning = {x: weston.x + 52, z: hatley.z, name: 'Watch for Deer'};
export const mountainBay = {start: weston.x, end: hatley.x, z: hatley.z + 6};
const trail = {x: warning.x + 45, z: mountainBay.z, name: 'Mountain-Bay Trail'};
const east = [junction, south, weston, warning, trail, {x: hatley.x - 15, z: mountainBay.z, name: 'Hatley trailhead'}, hatley];
export const highways = {west, east};
const roadStops = [...west, ...east.slice(1)];

function lane(a, b) {
  return {x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, w: Math.abs(a.x - b.x) / 2, d: Math.abs(a.z - b.z) / 2};
}
// The painted road is continuous even where a walking waypoint leaves it.
export const roadLine = [marker, meridian, countyU, countyM, turn, marathon, bend, bank, south, corner, hatley];
export const lanes = roadLine.slice(1).map((p, i) => lane(roadLine[i], p));
export const roadBounds = {north: marker.z - 16, south: mountainBay.z + 24};
const gap = (x, z, p) => Math.max(Math.abs(x - p.x) - p.w, Math.abs(z - p.z) - p.d);
function roadDistance(x, z) {
  let d = Infinity;
  for (const p of lanes) {
    d = Math.min(d, gap(x, z, p));
  }
  return d;
}
const fields = [{x: -117, z: turn.z + 16}, {x: -209, z: turn.z - 16}];
const yards = [{x: -115, z: turn.z - 16}, {x: -213, z: turn.z + 16}];
const meadow = {x: warning.x + 22, z: warning.z, w: 11, d: 13};
const trailBed = {...lane(corner, hatley), z: mountainBay.z, d: 3};
const clearings = [meadow, trailBed, ...fields.map(p => ({...p, w: 24, d: 11})), ...yards.map(p => ({...p, w: 24, d: 12}))];
export function roadClearance(x, z) {
  if (z > roadBounds.south || z < roadBounds.north) return Infinity;
  let d = roadDistance(x, z) - 6;
  for (const p of clearings) {
    d = Math.min(d, gap(x, z, p) - 2);
  }
  return d;
}
const smooth = t => t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t);
// Blend a gently graded lane into Rib Mountain. The middle of the bridge
// retains the river bed beneath the deck. Keep the two town blocks clear.
export function gradeRoad(x, z, y, deckY, deckHalf) {
  if (z > roadBounds.south || z < roadBounds.north || x < countyM.x - 18 || x > hatley.x + 16) return y;
  const f = roadClearance(x, z);
  if (f >= 10) return y;
  const span = Math.abs(x - roadBridge.x) - deckHalf;
  if (span < -5) return y;
  const westGrade = deckY + 16 * smooth((roadBridge.x - deckHalf - x) / 55) - 4 * smooth((roadZ - z) / (roadZ - turn.z));
  const eastGrade = deckY + 9.8 * smooth((x - roadBridge.x - deckHalf) / 90) - 3 * smooth((x - junction.x) / 64);
  const weight = (1 - smooth(f / 10)) * smooth((span + 5) / 5);
  return y + ((x < roadBridge.x ? westGrade : eastGrade) - y) * weight;
}
export function roadRegion(p) {
  if (p.z > roadBounds.south || p.z < roadBounds.north) return;
  for (const q of roadStops) {
    if (Math.hypot(q.x - p.x, q.z - p.z) < 7) return q.name;
  }
  if (roadClearance(p.x, p.z) > 0) return;
  if (p.x < marathon.x) return 'Marathon County';
  return p.x > weston.x && Math.abs(p.z - mountainBay.z) < 3 ? 'Mountain-Bay Trail' : 'WIS 29';
}

function sign(x, z, text, facing, kind = 'guide') {
  const width = kind === 'fire' ? 1 : kind === 'warning' ? 1.18 : 2.36;
  const side = Math.abs(facing) === 1;
  return {x, z, text, facing, kind, w: side ? .16 : width, d: side ? width : .16, h: kind === 'fire' ? 1.6 : 3.25, road: 'sign'};
}
export const roadProps = [
  sign(bank.x - 5, bank.z, '←  WIS 29', 1),
  sign(bend.x, bend.z + 5, 'Marathon City  →', 2),
  sign(marathon.x - 5, marathon.z, marathon.name, 1),
  sign(turn.x, turn.z - 5, '←  WIS 29', 0),
  sign(countyM.x - 5, turn.z, 'County M  →', 1),
  sign(countyU.x, countyU.z - 5, 'County U  →', 0),
  sign(meridian.x + 5, meridian.z, '←  Meridian Rd', -1),
  sign(south.x + 5, south.z, 'WIS 29  →', -1),
  sign(weston.x - 5, weston.z, weston.name, 2),
  sign(warning.x, warning.z - 5, warning.name, -1, 'warning'),
  sign(trail.x, mountainBay.z + 3.65, trail.name, -1, 'trail'),
  sign(hatley.x + 4, hatley.z, hatley.name, -1),
  ...[weston.x + 10, weston.x + 31, warning.x, trail.x + 19, trail.x + 41, hatley.x - 25, hatley.x - 3].map(x => ({
    x, z: mountainBay.z + 2.6, w: .16, d: .16, h: 1.65, road: 'blaze'
  })),
  {...marker, x: marker.x - 1.78, z: marker.z - 2.35, w: 1.44, d: 1.08, h: 2.55, road: 'marker'},
  ...yards.flatMap(({x, z}, i) => [
    {x, z, w: 5.8, d: 4.7, h: 8, road: 'dairy'},
    {x: x + 9, z, w: 2, d: 2, h: 11, road: 'silo'},
    {x: x - 18, z, w: 1.25, d: 1.25, h: 5.6, road: 'stand'},
    sign(x + 5, turn.z + (i ? 5 : -5), inventedNumbers.fire[i], 1, 'fire')
  ]),
  ...fields.flatMap(({x, z}) => Array.from({length: 36}, (_, i) => ({
    x: x + (i % 9 - 4) * 5, z: z + (Math.floor(i / 9) - 1.5) * 4, w: .09, d: .09, h: 2.46, link: i % 9 < 8, road: 'ginseng'
  })))
];
