// Owns the streamed 5x5 tile window and the solids list (permanent structures plus the trees of the window), lifted from OLD
// roam.js streamValley and made DOM-free. Cut: s.targets and parked vehicles. It must register after the position subsystem.
import {collisions} from './navigation.js';
import {ground, archZ, cellSize, createTile, posts, blocks, cityFixtures, mast, tower} from './region.js';
import {cabinsAndRails} from './waystations.js';
import {forestProps} from './habitats.js';
import {roadProps} from './roads.js';

// Keep two whole tiles in reserve in every direction. Only an entering row or column needs new placements.
export function streamTiles(s) {
  const cx = Math.round(s.x / cellSize);
  const cz = Math.round(s.z / cellSize);
  if (s.cx === cx && s.cz === cz) return;
  const tiles = new Map();
  const props = [];
  for (let i = cx - 2; i <= cx + 2; i++) {
    for (let j = cz - 2; j <= cz + 2; j++) {
      const key = i + ',' + j;
      const tile = s.tiles?.get(key) ?? createTile(i, j);
      tiles.set(key, tile);
      props.push(...tile.props);
    }
  }
  s.cx = cx;
  s.cz = cz;
  s.tiles = tiles;
  s.props = props;
  // Keep permanent fixtures intersecting the same window, including the whole footprint of a building crossing the boundary.
  const reach = 2.5 * cellSize;
  const nearby = s.structures.filter(o => Math.abs(o.x - cx * cellSize) <= reach + (o.w ?? o.r) &&
    Math.abs(o.z - cz * cellSize) <= reach + (o.d ?? o.r));
  s.solids = [...props, ...nearby];
  s.collisionIndex = collisions(s.solids);
}

export const tilesSubsystem = {
  id: 'tiles',
  init(s) {
    const arch = [-1, 1].map(side => ({x: side * 3.65, y: ground(side * 3.65, archZ), z: archZ, r: 1.92, h: 4}));
    // cabinsAndRails already holds lakesideProps. The ice hollow stays open because the hike arrives on it; the Signal station is a solid.
    const station = {x: tower.x, z: tower.z, r: 1, h: 5.6, y: ground(tower.x, tower.z)};
    const fixtures = [...cabinsAndRails, ...forestProps, ...roadProps]
      .map(o => ({...o, y: o.rail ? 0 : ground(o.x, o.z)}));
    s.structures = [...arch, ...posts, ...blocks, ...cityFixtures, mast, ...fixtures, station];
    s.tiles = new Map();
    streamTiles(s);
  },
  // Tiles are derived: the blob carries tiles: null, and load re-streams the window at the loaded position.
  save: () => null,
  load(s) {
    s.cx = undefined;
    streamTiles(s);
  },
  step: streamTiles,
};
