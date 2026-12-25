// Owns the senses subsystem (M2a): scent points left behind, their fading, the drifting westerly wind and the downwind test.
// New at M2a (D-12). Scent is timed in sim seconds (laid) and aged in real minutes, so its tuning reads as minutes of play;
// the wind drifts on the game clock in game minutes. The Vision overlay itself lives in the shell.
import {scent, wind, deer} from '../content/tuning.js';

const degreesToRadians = Math.PI / 180;

export function layScent(s, x, z, by = 'birch') {
  const point = {x, z, laid: s.time, by};
  s.scents.push(point);
  return point;
}

// Real minutes since the point was laid (sim seconds divided by sixty).
export function scentAge(point, time) {
  return (time - point.laid) / 60;
}

export const scentStrength = age => 2 ** (-age / scent.halfLifeMinutes);

export const visionClass = age => age < scent.freshMinutes ? 'fresh' : 'old';

export function windAt(minutes, sky) {
  const swing = Math.sin(2 * Math.PI * minutes / wind.driftPeriodMinutes);
  return {dir: wind.baseDirection + wind.driftDegrees * degreesToRadians * swing, strength: sky.wind};
}

// The wind blows toward (sin dir, -cos dir): dir PI/2 is westerly, toward +x, using the same yaw frame as the walker.
// True when `to` lies inside the cone downwind of `from`, so scent at `from` reaches `to`. The cone half-angle is deer.windCone.
export function downwind(windVector, from, to) {
  const dx = to.x - from.x;
  const dz = to.z - from.z;
  const length = Math.hypot(dx, dz);
  if (length === 0) {
    return false;
  }
  const alongWind = (dx * Math.sin(windVector.dir) - dz * Math.cos(windVector.dir)) / length;
  return alongWind >= Math.cos(deer.windCone);
}

export function freshestScent(s, by) {
  let best = null;
  for (const point of s.scents) {
    if (by !== undefined && point.by !== by) {
      continue;
    }
    if (best === null || scentAge(point, s.time) < scentAge(best, s.time)) {
      best = point;
    }
  }
  return best;
}

export const sensesSubsystem = {
  id: 'senses',
  init(s) {
    s.scents = [];
    s.wind = {dir: wind.baseDirection, strength: 0};
    s.vision = false;
    s.scentCheck = 0;
  },
  save: s => ({scents: s.scents.map(p => ({x: p.x, z: p.z, laid: p.laid, by: p.by}))}),
  load(s, data) {
    const list = Array.isArray(data?.scents) ? data.scents : [];
    s.scents = list.filter(p => p && Number.isFinite(p.x) && Number.isFinite(p.z) && Number.isFinite(p.laid) && typeof p.by === 'string')
      .map(p => ({x: p.x, z: p.z, laid: p.laid, by: p.by}));
  },
  step(s) {
    const current = windAt(s.minutes, s.sky);
    s.wind.dir = current.dir;
    s.wind.strength = current.strength;
    if (s.time >= s.scentCheck) {
      s.scentCheck = s.time + 1;
      const limit = scent.keepHalfLives * scent.halfLifeMinutes;
      s.scents = s.scents.filter(p => scentAge(p, s.time) <= limit);
    }
  }
};
