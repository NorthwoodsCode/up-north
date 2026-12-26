// Ported from OLD site/lib/downtown.js: the downtown street plan, lots, signs, square fixtures and lamps; the car tour route is cut.
import {city} from '../content/geography.js';

const third = city.x - 26;
const fourth = city.x + 26;
const mill = city.z - 26;
const jefferson = city.z + 26;
export const squareHalf = 20;
export const westSpans = [
  {x: 70, z: jefferson, name: 'Washington Street bridge'},
  {x: 40, z: mill, name: 'Mill Street bridge'}
];
function street(name, x, z, endX, endZ) {
  return {name, x: (x + endX) / 2, z: (z + endZ) / 2, w: Math.abs(endX - x) / 2, d: Math.abs(endZ - z) / 2};
}
export const cityStreets = [
  street('Stewart Avenue', -79, -338, 0, -338),
  street('First Avenue', 0, mill, 0, jefferson),
  street('Mill Street', 0, mill, 232, mill),
  street('Washington Street', 0, jefferson, 99, jefferson),
  street('Jefferson Street', 99, jefferson, 232, jefferson),
  street('Washington Street', 99, -278, 232, -278),
  street('First Street', 99, mill, 99, -278),
  street('Second Street', 119, mill, 119, -278),
  street('Third Street', third, -380, third, -278),
  street('Fourth Street', fourth, -380, fourth, -278)
];
export function streetAt(x, z, half = 4) {
  if (x < -85 || x > 238 || z < -386 || z > -272) return;
  return cityStreets.find(p => Math.abs(x - p.x) <= p.w + half && Math.abs(z - p.z) <= p.d + half);
}

// Wall extents, eave height, and optional named frontage. Separate thin
// shop lots share party walls. The west bank is lower density.
export const lots = [
  [68, 88, -379, -368, 43, 'dudley'],
  [94, 110, -378, -368, 9, 'clock'],
  [115, 130, -377, -368, 8, 'bakery'],
  [134, 144, -377, -368, 10],
  [159, 173, -377, -368, 8],
  [185, 196, -377, -368, 5.6, 'surgery'],
  [208, 220, -377, -368, 8],
  [83, 93, -355, -343, 8],
  [105, 113, -356, -336, 10],
  [105, 113, -331, -317, 6],
  [126, 144, -356, -346, 11, 'outfitter'],
  [127, 144, -346, -336, 8, 'bookshop'],
  [129, 144, -336, -326, 10, 'hardware'],
  [126, 144, -326, -316, 7, 'garage'],
  [208, 224, -355, -348, 9],
  [208, 224, -348, -324, 16, 'grand'],
  [208, 224, -324, -317, 9],
  [105, 113, -302, -286, 7],
  [125, 144, -304, -290, 9],
  [157, 173, -304, -286, 8],
  [176, 196, -304, -285, 11],
  [209, 222, -301, -284, 7],
  [-46, -38, -359, -346, 6],
  [-46, -38, -330, -315, 7],
  [9, 22, -346, -332, 6, 'west'],
  [10, 30, -327, -316, 8]
].map(([left, right, top, bottom, h, lot]) => ({
  x: (left + right) / 2, z: (top + bottom) / 2, w: (right - left) / 2, d: (bottom - top) / 2, h, lot, high: lot === 'dudley'
}));
export const stage = {x: city.x, z: city.z + 16, w: 7, d: 2.6, h: 5.5, stage: true};
export const squareTrees = [-17, 17].flatMap(dx => [-16, 16].map(dz => ({
  x: city.x + dx, z: city.z + dz, h: 6, r: .65, squareTree: true
})));
export const streetLamps = [
  ...[78, 93, 112, 132, 160, 186, 217].map(x => [x, mill + 4.7]),
  ...[110, 133, 164, 189, 213].map(x => [x, jefferson + 4.7]),
  ...[third + 4.6, fourth - 4.6].flatMap(x => [-352, -342, -330, -320].map(z => [x, z])),
  [-34, -343], [-12, -343], [5, -351], [5, -316]
].map(([x, z]) => ({x, z, h: 4.6, r: .16}));
export const signs = [
  [-29, -333, 'STEWART AVE'], [-6, -343, '← MILL ST'], [9, -367, 'MILL ST'],
  [36, -315, 'WASHINGTON ST'], [94, -357, 'N 1ST ST'], [114, -357, 'N 2ND ST'],
  [145, -357, 'N 3RD ST'], [197, -357, 'N 4TH ST'], [145, -315, 'JEFFERSON ST'],
  [197, -315, 'JEFFERSON ST']
].map(([x, z, text]) => ({x, z, text, r: .12, h: 3.3, streetSign: true}));

export const stewart = {x: -41, z: -337, name: 'Stewart Avenue'};
