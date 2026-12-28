// Ported from OLD site/lib/valley.js roamCamera as followCamera, and OLD roam.js cameraArm: kept the walker's chase camera, the ground
// sweep of the arm, the building check and the camera spring; dropped the sled, room, photo, cinematic, aim and maple branches and the
// shoulder sweep. New: the arm is cut by building slabs in s.structures directly (OLD's alongRay and solid helpers are not carried);
// trees and rocks do not shorten the arm.
// Fields read from s: x, z, yaw, pitch (0), lift (0), zoom (1), time, structures ([]); s.cameraSpring is written back.
import {ground} from '../sim/region.js';

const {sin, cos, tan} = Math;
const wide = 5.9;
const narrow = 6.7;

// How far the arm may run from (x, z) along (dx, dz) before a building footprint (grown by `width`) cuts it, below the building's roof.
function wallStop(s, x, y, z, dx, dy, dz, limit, width) {
  for (const o of s.structures ?? []) {
    if (!o.w || Math.abs(o.x - x) > limit + o.w + width || Math.abs(o.z - z) > limit + o.d + width) {
      continue;
    }
    const rx = o.x - x;
    const rz = o.z - z;
    const w = o.w + width;
    const d = o.d + width;
    if (!dx && Math.abs(rx) > w || !dz && Math.abs(rz) > d) {
      continue;
    }
    const tx = dx ? (rx - Math.sign(dx) * w) / dx : -Infinity;
    const tz = dz ? (rz - Math.sign(dz) * d) / dz : -Infinity;
    const enter = Math.max(0, tx, tz);
    if (enter < limit && (!dx || enter <= tx + 2 * w / Math.abs(dx)) && (!dz || enter <= tz + 2 * d / Math.abs(dz)) &&
        y + dy * enter < (o.y ?? 0) + (o.h ?? 0)) {
      limit = enter;
    }
  }
  return limit;
}

// The chase arm behind the walker: x and z point back from the walker, y is eye height, slope the pitch, length the reach after the
// ground sweep and the wall check (never under 3.8 m unless a building is behind), rise the lift for a short arm.
export function cameraArm(s, reach) {
  const x = -sin(s.yaw);
  const z = cos(s.yaw);
  const y = ground(s.x, s.z) + 1.34 + (s.lift ?? 0) * .68;
  const slope = tan(s.pitch ?? 0);
  let length = wallStop(s, s.x, y, s.z, x, slope, z, reach, .22);
  for (let t = .5; t < length; t += .3) {
    if (ground(s.x + x * t, s.z + z * t) + .43 > y + t * slope) {
      length = t;
      break;
    }
  }
  // A short arm may lift above a rock. A building must stay behind it.
  const behind = b => b.w && Math.abs(s.x + x * 3.8 - b.x) < b.w + .23 && Math.abs(s.z + z * 3.8 - b.z) < b.d + .23;
  const wall = length < 3.8 && (s.structures ?? []).some(behind);
  return {x, z, y, slope, length: wall ? length : Math.max(3.8, length), rise: Math.max(0, 3.8 - length) * .69};
}

// Places `camera` behind and above the walker at s.x, s.z looking along s.yaw. reduce is accepted for the world and changes nothing.
export function followCamera(camera, s, reduce = false) {
  const reach = (camera.aspect < .85 ? narrow : wide) * (s.zoom ?? 1);
  const a = cameraArm(s, reach);
  // Retract immediately for cover. Ease back out instead of snapping from a wall straight to the full chase distance.
  const last = s.cameraSpring;
  if (last && last.reach === reach && s.time > last.at) {
    const blend = 1 - Math.exp(-8 * (s.time - last.at));
    a.length = Math.min(a.length, last.length + blend * (a.length - last.length));
    a.rise = Math.max(a.rise, last.rise + blend * (a.rise - last.rise));
  }
  s.cameraSpring = {at: s.time, length: a.length, rise: a.rise, reach};
  const floor = ground(s.x + a.x * a.length, s.z + a.z * a.length) + .45;
  const height = Math.max(a.y + a.length * a.slope + .28 + a.rise, floor);
  camera.position.set(s.x + a.x * a.length, height, s.z + a.z * a.length);
  camera.lookAt(s.x - a.x * 1.4, a.y + .025, s.z - a.z * 1.4);
  camera.far = 1640;
  camera.fov = camera.aspect < .85 ? 68 : 57;
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
}
