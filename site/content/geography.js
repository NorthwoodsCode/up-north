// Ported from OLD site/lib/geography.js: real community coordinates and the local map projection.
// USGS GNIS, Domestic Names / Wisconsin, Populated Place (feature ID,
// latitude, longitude). Use Marathon County's Weston, not Dunn County's.
// https://www.usgs.gov/us-board-on-geographic-names/download-gnis-data
function place(name, gnis, lat, lon) {
  return {name, gnis, lat, lon};
}
export const communities = {
  wausau: place('Wausau', 1576325, 44.9591352, -89.6301221),
  weston: place('Weston', 1761601, 44.8908021, -89.5476204),
  hatley: place('Hatley', 1566132, 44.8874704, -89.3387272),
  'marathon-city': place('Marathon City', 1569014, 44.9291341, -89.8404044), // GNIS "Marathon"
  merrill: place('Merrill', 1569368, 45.1805223, -89.683459),
  tomahawk: place('Tomahawk', 1575496, 45.4710792, -89.7298594),
  minocqua: place('Minocqua', 1569580, 45.8713419, -89.7109807),
  rhinelander: place('Rhinelander', 1572231, 45.6366228, -89.4120753),
  'three-lakes': place('Three Lakes', 1575410, 45.79829, -89.1629047),
  'st-germain': place('St. Germain', 1572952, 45.901619, -89.4873626),
  'eagle-river': place('Eagle River', 1579167, 45.9171763, -89.2442988),
  conover: place('Conover', 1579036, 46.0546741, -89.2579139),
  phelps: place('Phelps', 1580131, 46.0643982, -89.0876332),
  'boulder-junction': place('Boulder Junction', 1562091, 46.1132832, -89.6445947),
  'land-o-lakes': place('Land O’ Lakes', 1579623, 46.1613393, -89.2187492)
};

// Local equirectangular projection. North is up on maps and -Z in the valley.
export function project(p, origin, unitsPerDegree) {
  const east = (p.lon - origin.lon) * Math.cos(origin.lat * Math.PI / 180);
  return {x: Math.round(origin.x + east * unitsPerDegree), z: Math.round(origin.z + (origin.lat - p.lat) * unitsPerDegree)};
}

// Keep regional roads fixed when moving the playable 400 Block.
export const wausauOrigin = {x: 144, z: -330};
export const city = {x: 176, z: -336, name: 'Downtown Wausau'};
export function valleyTown(id) {
  const p = communities[id];
  return {name: p.name, ...project(p, {...communities.wausau, ...wausauOrigin}, 1500)};
}
