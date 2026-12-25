// Owns the deer subsystem (M2a): twelve herds of two, their graze, wander, alert and flee modes, and the wind-aware alarm rule (D-12).
// Ported from OLD site/lib/deer.js: herd ranges, createHerds, move, updateDeer, nearestHerd and sighting; the logbook is observe below.
// Cut: the alarm from a loud event, and the s.stage gate on the companion rule (she alarms a herd whenever she stands within 3 m).
// New: a herd is alarmed by a walker only when it is downwind of her, when she is within deer.sightRange, or when she runs near it.
// A sneaking walker (at or below deer.slowPace) alarms a herd only inside sightRange, which is OLD's quiet-approach rule kept on purpose.
// Wind strength is for the HUD and Vision only: the alarm reads the wind's direction alone. Numbers come from tuning's deer block.
// Herds regenerate from the seed on every load, so a save carries only the sightings already logged.
import {deer} from '../content/tuning.js';
import {distance, ground, shoreDistance} from './region.js';
import {clearStep} from './navigation.js';
import {seedStream} from './seed.js';
import {downwind} from './senses.js';
import {clamp} from './util.js';

const {sin, cos, atan2, hypot, exp} = Math;

export const herdRanges = [
  [12, 12], [-67, 88], [-175, -150], [194, -194], [-216, 267], [281, 223],
  [38, 344], [-356, -81], [-231, -279], [160, 35], [58, 47], [-37, -9]
];

const {slowPace, runningPace, snowNarrowing, alertRange, howlRange, fleeSpeed, wanderSpeed} = deer;
const activeRange = 67;
const howlWindow = .4;
const alarmSeconds = 2.45;
const companionRange = 3;
const staminaOnSighting = 1;

export function createHerds() {
  return herdRanges.flatMap(([x, z], id) => [0, 1].map(i => ({
    id, buck: !i, home: {x, z}, x: x + i * 3, z: z + i * 2, heading: 1.28 + i * .6,
    mode: 'graze', pace: 0, phase: i * 2, until: 3 + i, alarm: 0, placed: false,
    random: seedStream(8917 + id * 173 + i * 103)
  })));
}

function vacant(s, animal, x, z) {
  if (!clearStep(s, x, z, .58)) {
    return false;
  }
  return s.deer.every(o => o === animal || Math.abs(o.x - x) > 1.6 || Math.abs(o.z - z) > 1.6 || distance(o, {x, z}) > 1.6);
}

// travel.js writes s.pace; her speed is also read from her velocity as a fallback for states that never stepped the walker.
export const walkerPace = s => Math.max(s.pace ?? 0, hypot(s.vx ?? 0, s.vz ?? 0));

// True when the walker at distance d should alarm this animal: the wind carries her scent to it, she is close, or she is running near.
function alarmed(s, animal, d) {
  const howl = s.time - (s.howl ?? -10) < howlWindow && d < howlRange;
  if (howl) {
    return true;
  }
  if (s.companion && distance(s.companion, animal) < companionRange) {
    return true;
  }
  if (d < deer.sightRange) {
    return true;
  }
  if (walkerPace(s) > runningPace && d < deer.runningRange) {
    return true;
  }
  const slow = walkerPace(s) <= slowPace;
  // Snow muffles footfalls, so it narrows the radius at which scent and sound carry.
  const radius = slow ? deer.sightRange : deer.spookRange - snowNarrowing * s.sky.snow;
  return d < radius && downwind(s.wind, s, animal);
}

function move(s, animal, dt) {
  const d = distance(s, animal);
  if (d > activeRange) {
    return;
  }
  if (!animal.placed) {
    for (let i = 0; i < 30 && !vacant(s, animal, animal.x, animal.z); i++) {
      animal.x = animal.home.x + animal.random() * 10 - 5;
      animal.z = animal.home.z + animal.random() * 10 - 5;
    }
    animal.placed = true;
  }
  if (alarmed(s, animal, d)) {
    animal.alarm = s.time + alarmSeconds;
    for (const o of s.deer) {
      if (o.id === animal.id) {
        o.alarm = animal.alarm;
      }
    }
  }
  const home = distance(animal, animal.home);
  if (animal.alarm > s.time) {
    animal.mode = 'flee';
    animal.goal = atan2(animal.x - s.x, s.z - animal.z);
    animal.until = s.time + .8;
  } else if (d < alertRange) {
    animal.mode = 'alert';
    animal.goal = atan2(s.x - animal.x, animal.z - s.z);
    animal.until = s.time + .35;
  } else if (home > 14 || animal.until <= s.time) {
    animal.mode = home > 14 || animal.mode !== 'wander' ? 'wander' : 'graze';
    animal.until = s.time + 2.2 + animal.random() * 3.7;
    animal.goal = home > 8 ? atan2(animal.home.x - animal.x, animal.z - animal.home.z) : animal.random() * 6.28;
  }
  let speed = 0;
  if (animal.mode === 'flee') {
    speed = fleeSpeed;
  } else if (animal.mode === 'wander') {
    speed = wanderSpeed;
  }
  animal.pace += (speed - animal.pace) * (1 - exp(-dt * 7));
  const angle = (animal.goal ?? animal.heading) - animal.heading;
  animal.heading += clamp(atan2(sin(angle), cos(angle)), -dt * 6, dt * 6);
  const travelled = dt * animal.pace;
  if (travelled < .003) {
    return;
  }
  const y = ground(animal.x, animal.z);
  for (const turn of [0, .64, -.64, 1.32, -1.32, 2.3, -2.3]) {
    const dir = animal.heading + turn;
    const x = animal.x + sin(dir) * travelled;
    const z = animal.z - cos(dir) * travelled;
    if (!vacant(s, animal, x, z) || Math.abs(ground(x, z) - y) > travelled * 1.1) {
      continue;
    }
    if (animal.mode === 'wander' && shoreDistance(x, z) < -4) {
      continue;
    }
    animal.phase += travelled * 6.283 / (1.9 + .24 * animal.pace);
    animal.x = x;
    animal.z = z;
    animal.heading = dir;
    if (turn) {
      animal.goal = dir;
    }
    return;
  }
  animal.pace = 0;
  animal.goal = animal.heading + Math.PI;
}

// Keeps simulation inexpensive in distant woods: herds reconsider their route at 30 Hz, however fast the sim steps.
export function updateDeer(s, input, dt) {
  s.deerClock += dt;
  if (s.deerClock < 1 / 30) {
    return;
  }
  for (const animal of s.deer) {
    move(s, animal, s.deerClock);
  }
  s.deerClock = 0;
}

export function nearestHerd(s) {
  let nearest = null;
  for (const animal of s.deer) {
    if (!animal.buck || s.sightings.has(animal.id)) {
      continue;
    }
    if (!nearest || distance(animal, s) < distance(nearest, s)) {
      nearest = animal;
    }
  }
  return nearest;
}

export function sighting(s) {
  if (s.lift || walkerPace(s) > slowPace) {
    return null;
  }
  const calling = s.time - (s.howl ?? -10) < howlWindow;
  for (const animal of s.deer) {
    if (s.sightings.has(animal.id) || animal.mode === 'flee' || distance(s, animal) > 8.5 || calling) {
      continue;
    }
    const dx = animal.x - s.x;
    const dz = animal.z - s.z;
    if (sin(s.yaw) * dx - cos(s.yaw) * dz < .62 * hypot(dx, dz)) {
      continue;
    }
    let clear = true;
    for (let t = .12; t < .98; t += .1) {
      if (!clearStep(s, s.x + t * dx, s.z + t * dz, .05)) {
        clear = false;
        break;
      }
    }
    if (clear) {
      return animal;
    }
  }
  return null;
}

// Logs the herd once and restores stamina, as OLD's interact did; the M4a step table calls it.
export function observe(s, herd) {
  s.sightings.add(herd.id);
  s.stamina = Math.min(staminaOnSighting, s.staminaCap ?? 1);
  s.tired = false;
  return herd;
}

export const deerSubsystem = {
  id: 'deer',
  init(s) {
    s.deer = createHerds();
    s.sightings = new Set();
    s.deerClock = 0;
  },
  save: s => ({sightings: [...s.sightings]}),
  load(s, data) {
    const list = Array.isArray(data?.sightings) ? data.sightings : [];
    s.sightings = new Set(list.filter(id => Number.isInteger(id) && id >= 0 && id < herdRanges.length));
  },
  step: updateDeer
};
