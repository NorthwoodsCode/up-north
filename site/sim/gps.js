// Ported from OLD site/lib/gps.js: map pins and the GPS route with thin-ice and sled-trail weights; bridges, roads, boats, north atlas cut.
import {route} from './navigation.js';
import {distance, radius, northEdge} from './region.js';
import {thinZones, thinIceAt} from './travel.js';
import {trailHalfWidth, sledDistance, trailApproach} from '../content/sled-trails.js';

// Invert the atlas projection onto the Wausau extent.
export function mapPin(u, v) {
  const extent = 2 * radius;
  return {x: (u - .5) * extent, z: Math.max(northEdge, (v - .5) * extent), pin: true, name: 'GPS pin'};
}

const onTrail = (x, z) => sledDistance(x, z) < trailHalfWidth;

// Prefer the trail the player joined, and keep clear of thin ice. It remains
// possible to leave the trail for an off-trail pin.
function localWeight(s) {
  const follow = s.sled && onTrail(s.x, s.z) ? onTrail : null;
  const ice = thinZones.some(p => distance(s, p) < 80);
  if (!follow && !ice) return null;
  return (x, z) => ice && thinIceAt(x, z, s.relay?.lake) ? 8 : follow && !follow(x, z) ? 2.4 : 1;
}

// Route only through loaded collision tiles. Keep this cache separate from
// the companion's scent trail and discard it when switching sleds.
export function gpsPath(s, goal) {
  if (!goal) return [];
  const path = s.gps;
  if (path && path.vehicle === s.sled && distance(path.end, goal) < 1 && distance(path, s) < 1.6 && path.until > s.time) {
    return path.points;
  }
  const padding = s.sled ? (s.sled.radius ?? .95) + .48 : .95;
  let target = goal;
  if (s.sled && sledDistance(s.x, s.z) < trailHalfWidth && sledDistance(goal.x, goal.z) < trailHalfWidth) {
    target = trailApproach(s, goal);
  }
  // Approach a parked sled from the near side, inside interaction range.
  const arrival = goal.tail ? goal.tail + .8 : .8;
  const points = route(s, s, target, {padding, arrival, weight: localWeight(s)});
  s.gps = {vehicle: s.sled, x: s.x, z: s.z, end: {x: goal.x, z: goal.z}, points, until: s.time + .9};
  return points;
}
