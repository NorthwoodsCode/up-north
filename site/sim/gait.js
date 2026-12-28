// Ported from OLD site/lib/roam.js track: kept whole (the pace smoothing, the stride and its phase, the heading toward the way moved or
// toward the given face, and the turn lean); dropped the load smoothing (OLD's p.load, read by nothing carried). Shared by the walker
// (sim/walker.js, face always null: the body faces the way it moved) and the companion (sim/companion.js).
import {clamp} from './util.js';

const {hypot, exp, atan2, sin, cos, PI} = Math;

const ease = t => {
  const clamped = clamp(t, 0, 1);
  return clamped * clamped * (3 - 2 * clamped);
};

// Advance p's gait from where it was (x, z) to where it is now, over dt seconds.
export function track(p, x, z, dt, face) {
  const dx = p.x - x;
  const dz = p.z - z;
  const moved = hypot(dx, dz);
  if (!(dt > 0)) {
    return;
  }
  const change = moved / dt - p.pace;
  p.pace += change * (1 - exp(-dt * 13));
  p.stride += moved;
  p.phase += moved * 2 * PI / (2.32 + 2.106 * ease((p.pace - 5) / 4));
  let steering = 0;
  if (moved > .00001 || face != null) {
    const angle = (face ?? atan2(dx, -dz)) - p.heading;
    const delta = clamp(atan2(sin(angle), cos(angle)), -dt * 10, dt * 10);
    p.heading += delta;
    steering = delta / (dt * 10);
  }
  p.turn += (steering - p.turn) * (1 - exp(-dt * 16));
}
