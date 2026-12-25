// Headless harness (D-52): world builds a state from the registered subsystems; hike, until and reload drive it.
import {createState, step, save, load} from '../site/sim/state.js';
import {register, subsystems} from '../site/sim/registry.js';
import {clockSubsystem} from '../site/sim/clock.js';
import {walkerSubsystem} from '../site/sim/walker.js';
import {tilesSubsystem, streamTiles} from '../site/sim/tiles.js';
import {sensesSubsystem} from '../site/sim/senses.js';
import {warmthSubsystem} from '../site/sim/warmth.js';
import {sledSubsystem, mountSled} from '../site/sim/sled.js';
import {sledSpec} from '../site/sim/fleet.js';
import {companionSubsystem} from '../site/sim/companion.js';
import {deerSubsystem} from '../site/sim/deer.js';
import {scentTrail, route} from '../site/sim/navigation.js';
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
    register(sensesSubsystem);
    register(warmthSubsystem);
    register(sledSubsystem);
    register(companionSubsystem);
    register(deerSubsystem);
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

// Ride the sled to the target; returns the step count on arrival, or -1 with s left where it stopped. With no sled mounted the den
// sled is placed at the walker and mounted. Each second the route is refreshed (clear of solids by the sled's radius plus a margin);
// the sled steers at a point a few route points past its own, shapes the throttle to `speed` (so a crawl stays a crawl), and when it
// points more than 90 degrees off it brakes only while above 2 m/s, then creeps forward at full steer so it can rotate.
// A break-through respawns the sled at its anchor and the drive carries on from there; the gate counts fractures in s.fracture.
export function drive(s, target, maxSteps = 600, {dt = .1, speed = 10, arrive = 2.5} = {}) {
  if (!s.sled) {
    const den = s.sleds[0];
    den.x = s.x;
    den.z = s.z;
    den.heading = Math.atan2(target.x - s.x, s.z - target.z);
    mountSled(s, den);
    den.mount = 1;
  }
  const ride = s.sled;
  let path = [];
  let refreshed = -Infinity;
  const away = () => Math.hypot(s.x - target.x, s.z - target.z);
  for (let count = 0; count < maxSteps; count++) {
    if (away() <= arrive) {
      return count;
    }
    if (s.time - refreshed >= 1) {
      path = route(s, s, target, {padding: sledSpec.radius + .48});
      refreshed = s.time;
    }
    let nearest = 0;
    for (let i = 1; i < path.length; i++) {
      if (Math.hypot(path[i].x - s.x, path[i].z - s.z) < Math.hypot(path[nearest].x - s.x, path[nearest].z - s.z)) {
        nearest = i;
      }
    }
    const aim = path[Math.min(path.length - 1, nearest + 4)] ?? target;
    const wanted = Math.atan2(aim.x - s.x, s.z - aim.z);
    const error = Math.atan2(Math.sin(wanted - ride.heading), Math.cos(wanted - ride.heading));
    const turning = Math.abs(error) > Math.PI / 2;
    // A stopped sled cannot turn, so far off heading it brakes only while it still has speed, then creeps forward at full steer.
    let forward = Math.max(0, Math.min(1, (speed - ride.speed) * 2));
    if (turning) {
      forward = ride.speed > 2 ? 0 : .3;
    }
    step(s, {
      forward,
      right: turning ? Math.sign(error) : Math.max(-1, Math.min(1, error * 1.5)),
      brake: turning && ride.speed > 2
    }, dt);
  }
  return away() <= arrive ? maxSteps : -1;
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
