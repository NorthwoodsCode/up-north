// Headless harness (D-52): world builds a state from the registered subsystems; hike, until and reload drive it.
import {createState, step, save, load} from '../site/sim/state.js';
import {register, subsystems} from '../site/sim/registry.js';
import {clockSubsystem} from '../site/sim/clock.js';
import {walkerSubsystem} from '../site/sim/walker.js';
import {tilesSubsystem, streamTiles} from '../site/sim/tiles.js';
import {scentTrail} from '../site/sim/navigation.js';
import {ground} from '../site/sim/region.js';

export function teleport(s, at) {
  s.x = at.x;
  s.z = at.z;
  s.y = ground(s.x, s.z);
  streamTiles(s);
  return s;
}

export function world(seed = 1, options = {}) {
  // A test that registered its own probe subsystems keeps them; an empty registry gets the standard three.
  if (subsystems().length === 0) {
    register(clockSubsystem);
    register(walkerSubsystem);
    register(tilesSubsystem);
  }
  const s = createState(seed);
  if (options.at) teleport(s, options.at);
  return s;
}

// Walk the scent trail to the target; returns the step count on arrival, or -1 with s left where it stopped.
export function hike(s, target, maxSteps = 240, {dt = .1, sprint = false, arrive = 1.5} = {}) {
  for (let count = 0; count < maxSteps; count++) {
    if (Math.hypot(s.x - target.x, s.z - target.z) <= arrive) return count;
    const trail = scentTrail(s, target);
    const aim = trail[5] ?? trail.at(-1) ?? target;
    step(s, {forward: 1, yaw: Math.atan2(aim.x - s.x, s.z - aim.z), sprint}, dt);
  }
  return Math.hypot(s.x - target.x, s.z - target.z) <= arrive ? maxSteps : -1;
}

export function drive() {
  throw new Error('drive arrives with sim/sled.js at M2a (D-52)');
}

export function until(s, predicate, maxSteps = 600, dt = .1) {
  for (let count = 0; count <= maxSteps; count++) {
    if (predicate(s)) return count;
    if (count < maxSteps) step(s, {}, dt);
  }
  return -1;
}

// The tiles subsystem re-streams on load, so the loaded state is ready for collision queries at once.
export function reload(s) {
  return load(JSON.parse(JSON.stringify(save(s))));
}
