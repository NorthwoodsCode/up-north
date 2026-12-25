// Owns the sled subsystem (M2a, D-11): the parked snowmobile at the den, mounting, dismounting, recovery, the surface table and
// the per-substep ride (drive, drift, boost, thin-ice stress and break-through, collision probes, anchors).
// Ported from OLD site/lib/free-ride.js: mountSled, dismountSled, recoverSled, nearbySled, surface, rideStep and the saves.
// Cut: every other vehicle, flight, ramps, plow, ram, stunts, incidents, bump, quips, snow tracks, damage, traffic, boats, rails,
// cameras other than the chase yaw, and every town-errand hook. From the surface table: plowed snow, the dock and apron, trailDistance,
// glide and river water.
// New at M2a: a held brake clears the slide; the anchor is checked every anchorEvery seconds whatever the pace, and is only stored
// on carrying ice (a recovery spot on ice thinner than the crawl limit is refused too); a break-through sets a wet coat and
// s.fracture.sled, and the stress is zeroed on the respawn; the wet coat dries while riding at the walker's rate; a sinking sled is
// saved at its anchor, not riding.
import {drivetrain, suspension} from './suspension.js';
import {streetAt} from './downtown.js';
import {advanceMotor, parkRide, rechargeDuration} from './snowmobile.js';
import {driftDrive, steerRide, measureDrift} from './drift.js';
import {clamp} from './util.js';
import {distance, ground, runDistance, inBounds} from './region.js';
import {clearStep, obstacle} from './navigation.js';
import {sledDistance, trailHalfWidth} from '../content/sled-trails.js';
import {onDeck, northPath, pathDistance} from './waystations.js';
import {roadClearance} from './roads.js';
import {current} from './travel.js';
import {thickness, onIce} from './ice-thickness.js';
import {conditions, firstLight} from './winter.js';
import {sledSpec, vehicles} from './fleet.js';
import {ice as iceLimits, sled as sledTuning} from '../content/tuning.js';

const {sin, cos, atan2, exp, PI} = Math;

// Grip is lateral response in inverse seconds. Shallow snow, powder and
// polished ice have different acceleration and sideways slide.
const trail = {name: 'Packed trail', limit: 1, traction: 1, grip: 10};
const ice = {name: 'Lake ice', limit: 1, traction: .76, grip: 2.65};
const thin = {name: 'Thin ice', fragile: true, limit: .22, traction: .42, grip: 2};
const snow = {name: 'Snow', limit: .95, traction: .9, grip: 7};
const powder = {name: 'Deep powder', powder: true, limit: .7, traction: .64, grip: 5};

// A pose carries a crawling sled: open ground, or ice at least as thick as the crawl limit.
const carriesCrawl = (s, x, z) => !onIce(x, z) ||
  thickness(x, z, s.minutes ?? firstLight, s.sky ?? conditions(s.minutes ?? firstLight)) >= iceLimits.sledCrawl;

const onPackedGround = (x, z) => sledDistance(x, z) < trailHalfWidth || pathDistance(x, z) < 3 || northPath(x, z) < 3 ||
  roadClearance(x, z) < 0 || runDistance(x, z) < 3 || !!streetAt(x, z);

// The surface under a sled (or under the point s names): Wausau trails, lake ice, thin ice by thickness, then powder or snow.
export function surface(s) {
  const {x, z} = s;
  if (onDeck(x, z)) {
    return trail;
  }
  if (onIce(x, z)) {
    const minutes = s.minutes ?? firstLight;
    const fast = !s.sled || s.sled.pace > sledTuning.crawlSpeed;
    const limit = fast ? iceLimits.sledFast : iceLimits.sledCrawl;
    return thickness(x, z, minutes, s.sky ?? conditions(minutes)) < limit ? thin : ice;
  }
  if (onPackedGround(x, z)) {
    return trail;
  }
  return sin(x * .084) + cos(z * .091) > .46 ? powder : snow;
}

function newSled(home, x, z, heading) {
  return {
    home, type: 'sled', name: vehicles.sled.label + ' · ' + home, x, z, heading, speed: 0, pace: 0, turn: 0, slip: 0,
    boost: 0, recharge: 0, mount: 0, compression: 0, braking: false, ridden: false, sinking: 0, blockedFor: 0, checkAt: 0,
    boostHeld: false, anchor: {x, z, heading}
  };
}

// A sled's body is a row of circles along its heading. This returns the first thing a pose touches, or undefined.
function obstruction(s, x, z, heading, ride, margin = 0) {
  const f = sin(heading);
  const g = cos(heading);
  const radius = sledSpec.radius + margin;
  for (const d of sledSpec.offsets) {
    const u = x + f * d;
    const v = z - g * d;
    const wall = obstacle(s, u, v, radius + .14, ride);
    if (wall) {
      return {wall, d};
    }
  }
}

const fits = (s, x, z, heading, ride, margin = 0) => !obstruction(s, x, z, heading, ride, margin);

// Project a glancing hit along the tangent at the touching part of the
// chassis. Escaping a round post can require moving on both axes at once.
function scrape(ride, hit, dx, dz, heading, open, dt) {
  const step = Math.hypot(dx, dz);
  if (!step) {
    return false;
  }
  function slide(x, z) {
    const fraction = Math.hypot(x, z) / step;
    if (fraction < .3) {
      return false; // A nearly head-on hit is still a crash.
    }
    if (open(ride.x + x, ride.z + z, heading)) {
      ride.heading = heading;
    } else if (!open(ride.x + x, ride.z + z, ride.heading)) {
      return false;
    }
    ride.x += x;
    ride.z += z;
    ride.speed *= exp(-dt * (1 + 6 * (1 - fraction)));
    return true;
  }
  const {wall, d} = hit;
  if (!wall || wall === true || wall.w) {
    return slide(dx, 0) || slide(0, dz);
  }
  const x = ride.x + sin(ride.heading) * d;
  const z = ride.z - cos(ride.heading) * d;
  const nx = x - wall.x;
  const nz = z - wall.z;
  const dot = dx * nx + dz * nz;
  if (dot >= 0) {
    return false;
  }
  const inward = dot / (nx * nx + nz * nz);
  return slide(dx - inward * nx, dz - inward * nz);
}

function clearApproach(s, ride, d) {
  for (let t = .3; t < d; t += .3) {
    if (!clearStep(s, s.x + t * (ride.x - s.x) / d, s.z + t * (ride.z - s.z) / d, .34, ride)) {
      return false;
    }
  }
  return true;
}

// A parked sled can be mounted from a few metres away across a clear gap.
export function nearbySled(s) {
  if (s.sled || s.lift || s.vertical) {
    return null;
  }
  let nearest = null;
  let range = Infinity;
  for (const ride of s.sleds) {
    const d = distance(s, ride);
    const reach = Math.max(3.5, sledSpec.tail + 1.1);
    if (d < reach && d < range && clearApproach(s, ride, d)) {
      nearest = ride;
      range = d;
    }
  }
  return nearest;
}

function exitSpot(s, ride) {
  const f = sin(ride.heading);
  const g = cos(ride.heading);
  const sideGap = sledSpec.radius + 1.07;
  const endGap = Math.max(2.92, sledSpec.tail + .9);
  const spots = [[sideGap, 0], [-sideGap, 0], [sideGap, -1], [-sideGap, -1], [0, -endGap], [0, endGap]];
  for (const [side, along] of spots) {
    const x = ride.x + side * g + along * f;
    const z = ride.z + side * f - along * g;
    if (clearStep(s, x, z, .66) && clearStep(s, (x + ride.x) * .5, (z + ride.z) * .5, .55) && !current(x, z) &&
      Math.abs(ground(x, z) - ground(ride.x, ride.z)) < 1.6) {
      return {x, z};
    }
  }
}

function align(s, ride) {
  s.x = ride.x;
  s.z = ride.z;
  s.heading = s.yaw = ride.heading;
  s.vx = s.vz = s.pace = s.skid = s.turn = s.stress = 0;
  s.path = null;
}

export function mountSled(s, ride) {
  ride.drifting = false;
  ride.ridden = true;
  ride.mount = 0;
  ride.rut = 0;
  ride.checkAt = ride.blockedFor = 0;
  ride.anchor = {x: ride.x, z: ride.z, heading: ride.heading};
  s.sled = ride;
  align(s, ride);
}

// Sample the path out, since a bend in the river can cut across an otherwise clear stretch.
function clearRun(s, {x, z, heading}, direction = 1) {
  const f = sin(heading) * direction;
  const g = cos(heading) * direction;
  // Inflate each sample by half a step to cover contacts in between.
  const step = .25;
  for (let d = 0; d <= 3; d += step) {
    const u = x + f * d;
    const v = z - g * d;
    if (current(u, v) || !fits(s, u, v, heading, null, step / 2)) {
      return false;
    }
  }
  return !!exitSpot(s, {x, z, heading});
}

function recoverySpot(s, ride, direction) {
  const anchor = ride.anchor;
  if (distance(ride, anchor) < 36 && carriesCrawl(s, anchor.x, anchor.z) && clearRun(s, anchor, direction)) {
    return anchor;
  }
  // On a reload the only known position can be the jam itself. Try turning
  // in place first, then search outwards without reaching through walls.
  const angles = [0, PI / 4, -PI / 4, PI / 2, -PI / 2, 3 * PI / 4, -3 * PI / 4, PI];
  function spot(x, z) {
    for (const angle of angles) {
      const pose = {x, z, heading: ride.heading + angle};
      if (carriesCrawl(s, x, z) && clearRun(s, pose, direction)) {
        return pose;
      }
    }
  }
  const here = spot(ride.x, ride.z);
  if (here) {
    return here;
  }
  const overlap = obstacle(s, ride.x, ride.z, .66, ride);
  const rays = angles.map(angle => ({x: -sin(ride.heading + angle), z: cos(ride.heading + angle)}));
  for (let r = 1; r <= 12; r++) {
    for (const ray of rays) {
      if (ray.blocked) {
        continue;
      }
      const x = ride.x + r * ray.x;
      const z = ride.z + r * ray.z;
      const wall = obstacle(s, x, z, .66, ride);
      if (wall && wall !== overlap || current(x, z)) {
        ray.blocked = true;
        continue;
      }
      if (wall) {
        continue;
      }
      const nearby = spot(x, z);
      if (nearby) {
        return nearby;
      }
    }
  }
}

function resetSuspension(ride) {
  ride.bank = ride.pitch = ride.rut = ride.sample = 0;
  ride.hubs = null;
}

// Move the sled to the nearest clear pose and stop it. Repositions only: nothing is repaired or refunded.
export function recoverSled(s, direction = 1) {
  const ride = s.sled;
  const spot = recoverySpot(s, ride, direction);
  if (spot) {
    Object.assign(ride, {x: spot.x, z: spot.z, heading: spot.heading});
    ride.anchor = {x: spot.x, z: spot.z, heading: spot.heading};
  }
  resetSuspension(ride);
  parkRide(ride);
  ride.blockedFor = ride.compression = 0;
  ride.braking = ride.drifting = false;
  align(s, ride);
  return !!spot;
}

export function dismountSled(s) {
  const ride = s.sled;
  if (ride.sinking) {
    return 'Wait for safe ground';
  }
  let spot = exitSpot(s, ride);
  if (!spot) {
    recoverSled(s);
    spot = exitSpot(s, ride);
  }
  if (!spot) {
    return 'No room to hop off · Back up to a clearing';
  }
  resetSuspension(ride);
  parkRide(ride);
  ride.mount = ride.compression = 0;
  ride.braking = false;
  align(s, ride);
  Object.assign(s, spot);
  s.sled = null;
  return vehicles.sled.label + ' parked · Find it on the map';
}

// Where the sled is stored: the last anchor if it is sinking, else where it stands.
export function parkingPose(ride) {
  const {x, z, heading} = ride.sinking ? ride.anchor : ride;
  return {x, z, heading};
}

// The respawn after a break-through: back at the last anchor, a wet coat, no stress.
function breakThrough(s, ride, dt) {
  if (!ride.sinking) {
    s.fracture = {x: ride.x, z: ride.z, time: s.time, sled: true};
    s.wet = 1;
    s.message = 'Ice gave way · Pulling you out';
    s.until = s.time + 3;
  }
  ride.sinking += dt;
  parkRide(ride);
  s.pace = 0;
  if (ride.sinking > sledTuning.sinkSeconds) {
    Object.assign(ride, {x: ride.anchor.x, z: ride.anchor.z, heading: ride.anchor.heading});
    align(s, ride);
    ride.sinking = 0;
  }
}

export function rideStep(s, input, dt) {
  const ride = s.sled;
  ride.surface = surface(s);
  if (ride.mount < 1) {
    ride.mount = input.reduce ? 1 : Math.min(1, ride.mount + dt / .38);
    return;
  }
  const onThin = ride.surface === thin;
  if (onThin || ride.sinking) {
    s.stress = Math.min(1, s.stress + dt * sledTuning.stressRise);
    if (s.stress === 1) {
      breakThrough(s, ride, dt);
      return;
    }
  } else {
    s.stress = Math.max(0, s.stress - dt * sledTuning.stressFall);
  }
  s.wet = Math.max(0, (s.wet ?? 0) - dt * sledTuning.coatDryPerSecond);
  const drive = clamp(input.forward || 0, -1, 1);
  const turn = clamp(input.right || 0, -1, 1);
  const f = sin(ride.heading);
  const g = cos(ride.heading);
  const height = ground(ride.x, ride.z);
  const grade = clamp((ground(ride.x + f, ride.z - g) - ground(ride.x - f, ride.z + g)) * .5, -.65, .65);
  const speed = ride.speed;
  const angle = ride.heading;
  const {limit, traction, grip, power} = drivetrain(ride, drive, turn, dt, ride.surface);
  const held = input.drift && !input.brake && !onThin;
  const throttle = driftDrive(ride, held, drive, turn);
  if (input.brake) {
    ride.slide = null;
  }
  ride.braking = ride.drifting || !!input.brake || drive < 0 && ride.speed > 0;
  // Boost is a press, not a hold: it fires on the rising edge only.
  const pressed = !!input.boost && !ride.boostHeld;
  ride.boostHeld = !!input.boost;
  if (ride.drifting && ride.boost) {
    ride.boost = 0;
    ride.recharge = rechargeDuration;
  }
  advanceMotor(ride, dt, throttle, !!input.brake, pressed && !ride.drifting && !onThin, limit * (1 - Math.max(0, grade) * .57),
    traction * (1 - grade * .58) * (ride.drifting && throttle > 0 ? .6 : 1), power);
  if (onThin) {
    if (ride.boost) {
      ride.boost = 0;
      ride.recharge = rechargeDuration;
    }
    ride.speed = clamp(ride.speed, -4, 5);
    ride.pace = Math.abs(ride.speed);
  }
  const heading = steerRide(ride, turn, grip, dt);
  const dx = sin(heading + ride.slip) * ride.speed * dt;
  const dz = -cos(heading + ride.slip) * ride.speed * dt;
  let hit;
  const open = (x, z, h) => {
    hit = true;
    if (current(x, z)) {
      return false;
    }
    hit = obstruction(s, x, z, h, ride);
    return !hit;
  };
  if (open(ride.x + dx, ride.z + dz, heading)) {
    ride.x += dx;
    ride.z += dz;
    ride.heading = heading;
  } else if (open(ride.x + dx, ride.z + dz, ride.heading)) {
    ride.x += dx;
    ride.z += dz;
  } else if (ride.pace && !scrape(ride, hit, dx, dz, heading, open, dt)) {
    parkRide(ride);
    ride.compression = .12;
    if (s.time > s.until) {
      s.message = 'Blocked · ' + (drive < 0 ? 'Drive forward' : 'Reverse') + ' or Recover';
      s.until = s.time + 1.6;
    }
  }
  // Don't move a parked driver, or rescue someone simply nosing up to a
  // wall. Only intervene after sustained throttle with no room either way.
  ride.blockedFor = !ride.pace && !input.brake && Math.abs(drive) >= .2 ? ride.blockedFor + dt : 0;
  if (ride.blockedFor >= 1.25) {
    ride.blockedFor = 0;
    // The requested direction already failed. Check the opposite path
    // from the bumper out, including small contacts between chassis samples.
    const direction = Math.sign(drive);
    const trapped = [.05, .15, .3, .5, .8].some(d => !open(ride.x - f * d * direction, ride.z + g * d * direction, ride.heading));
    if (trapped && recoverSled(s, direction)) {
      s.message = vehicles.sled.label + ' freed';
      s.until = s.time + 1.6;
      return;
    }
  }
  const rise = ground(ride.x, ride.z) - height;
  ride.compression = clamp(ride.compression * exp(-dt * 8) + rise - grade * ride.speed * dt, -.09, .18);
  suspension(ride, speed, ride.heading - angle, dt, input.reduce);
  ride.pace = Math.abs(ride.speed);
  if (ride.slide) {
    measureDrift(ride, distance(ride, s), dt);
  }
  s.vx = (ride.x - s.x) / dt;
  s.vz = (ride.z - s.z) / dt;
  s.x = ride.x;
  s.z = ride.z;
  s.y = ground(s.x, s.z);
  s.pace = ride.pace;
  s.heading = ride.heading;
  s.turn = ride.turn;
  s.skid = Math.abs(ride.slip);
  // The chase camera settles behind the heading, leaning a little into a slide.
  if (ride.pace > .1) {
    const lean = ride.slide && ride.slide.idle < .32 ? ride.slip * .4 : 0;
    const delta = ride.heading + lean - s.yaw;
    s.yaw += atan2(sin(delta), cos(delta)) * (1 - exp(-dt * 5));
  }
  if (s.time >= ride.checkAt) {
    ride.checkAt = s.time + sledTuning.anchorEvery;
    if (ride.surface !== thin && clearRun(s, ride)) {
      ride.anchor = {x: ride.x, z: ride.z, heading: ride.heading};
    }
  }
}

export const sledSubsystem = {
  id: 'sled',
  init(s) {
    s.sleds = [newSled('den', 6, 27.5, PI)];
    s.sled = null;
    s.stress = 0;
  },
  // Only a sled the player has moved is stored, and never with throttle, momentum or an active burst.
  save: s => ({
    sleds: s.sleds.filter(ride => ride.ridden).map(ride => ({
      home: ride.home, ...parkingPose(ride), riding: s.sled === ride && !ride.sinking,
      recharge: ride.boost ? rechargeDuration : ride.recharge
    }))
  }),
  load(s, data) {
    const records = data?.sleds;
    if (!Array.isArray(records)) {
      return;
    }
    for (const ride of s.sleds) {
      const record = records.find(r => r?.home === ride.home);
      if (!record || ![record.x, record.z, record.heading].every(Number.isFinite) || !inBounds(record.x, record.z)) {
        continue;
      }
      ride.x = record.x;
      ride.z = record.z;
      ride.heading = record.heading;
      ride.ridden = true;
      ride.anchor = {x: record.x, z: record.z, heading: record.heading};
      ride.recharge = Number.isFinite(record.recharge) ? clamp(record.recharge, 0, rechargeDuration) : 0;
      if (record.riding === true && !s.sled && distance(s, ride) < .01) {
        mountSled(s, ride);
        ride.mount = 1;
      }
    }
  },
  step(s, input, dt) {
    if (s.sled) {
      rideStep(s, input, dt);
    }
  }
};
