// Owns the position subsystem (D-05): the walker's fields, spawn, jump, travel, the collision slide against streamed solids and the
// gait (./gait.js) after the slide, as OLD's roam step ordered them; the body always faces the way it moved (OLD faced the aim).
import {ground, inBounds, northEdge, radius as worldRadius} from './region.js';
import {clamp} from './util.js';
import {travel} from './travel.js';
import {track} from './gait.js';
import {solid, nearSolids} from './navigation.js';

const {abs, hypot} = Math;
const radius = .63;

// Push a box's footprint out along the shallower axis.
function outsideBox(s, o) {
  const box = o.footprint ?? o;
  const dx = s.x - box.x;
  const dz = s.z - box.z;
  const overlapX = box.w + radius - abs(dx);
  const overlapZ = box.d + radius - abs(dz);
  if (overlapX <= 0 || overlapZ <= 0) return;
  if (overlapX < overlapZ) {
    s.x += Math.sign(dx || 1) * overlapX;
    s.vx = 0;
  } else {
    s.z += Math.sign(dz || 1) * overlapZ;
    s.vz = 0;
  }
}

// Push the walker out of trunks and walls, losing the speed that went into them.
export function collide(s) {
  for (const o of nearSolids(s, s.x, s.z)) {
    if (!solid(o) || s.lift > o.h + .06) continue;
    if (o.w) {
      outsideBox(s, o);
      continue;
    }
    const dx = s.x - o.x;
    const dz = s.z - o.z;
    const reach = radius + o.r;
    if (abs(dx) >= reach || abs(dz) >= reach) continue;
    const length = hypot(dx, dz);
    if (length >= reach) continue;
    const nx = length ? dx / length : 1;
    const nz = length ? dz / length : 0;
    s.x += nx * (reach - length);
    s.z += nz * (reach - length);
    const into = Math.min(0, s.vx * nx + s.vz * nz);
    s.vx -= into * nx;
    s.vz -= into * nz;
  }
  if (!inBounds(s.x, s.z)) {
    const x = clamp(s.x, -worldRadius, worldRadius);
    const z = clamp(s.z, northEdge, worldRadius);
    if (x !== s.x) s.vx = 0;
    if (z !== s.z) s.vz = 0;
    s.x = x;
    s.z = z;
  }
}

// The relay flags are owned here until the relay subsystem at M4b.
const fresh = s => Object.assign(s, {
  x: 0, z: 22, yaw: 0, vx: 0, vz: 0, heading: 0, stride: 0, phase: 0, pace: 0, lift: 0, turn: 0, vertical: 0,
  stamina: 1, tired: false, wet: 0, coatSnow: .21, stress: 0, skid: 0, impact: 0, landed: -10, warned: false,
  relay: {lake: false, city: false, lit: false}, fracture: null, message: '', until: 0, y: ground(0, 22),
});

export const walkerSubsystem = {
  id: 'position',
  init: fresh,
  save: s => ({x: s.x, z: s.z, yaw: s.yaw, relay: s.relay}),
  load(s, data) {
    const x = Number.isFinite(data?.x) ? data.x : s.x;
    const z = Number.isFinite(data?.z) ? data.z : s.z;
    if (inBounds(x, z)) {
      s.x = x;
      s.z = z;
    }
    if (Number.isFinite(data?.yaw)) s.yaw = data.yaw;
    const relay = data?.relay;
    if (relay !== null && typeof relay === 'object') {
      s.relay = {lake: relay.lake === true, city: relay.city === true, lit: relay.lit === true};
    }
    s.y = ground(s.x, s.z) + s.lift;
  },
  step(s, input, dt) {
    if (Number.isFinite(input.yaw)) s.yaw = input.yaw;
    // A mounted walker is carried by the sled subsystem, which places s.x, s.z and s.y.
    if (s.sled) return;
    if (input.jump && s.lift === 0 && s.vertical === 0) s.vertical = 6.45;
    const x = s.x;
    const z = s.z;
    const alert = travel(s, input, dt);
    if (alert) {
      s.message = alert;
      s.until = s.time + 2.5;
    }
    collide(s);
    track(s, x, z, dt, null);
    s.y = ground(s.x, s.z) + s.lift;
  },
};
