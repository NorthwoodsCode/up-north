// Owns the warmth subsystem (M2a): the 0..100 warmth meter, its drain in the open and in lee, wet and night, the lit-den restore and the
// break-through cost, and the stamina cap and sprint slowdown it sets for travel.js. Cut: death and any clothing layer (no death, D-16).
// Lee only slows the drain; daylight restores a little and the lit den is what restores warmth. All rates are per second of sim time.
import {den, distance} from './region.js';
import {warmth} from '../content/tuning.js';

const {sprintBase} = warmth;

export const litShelter = s => distance(s, den) <= warmth.litShelterRadius;

// Warmth lost per second right now: the open rate unsheltered, the lee rate in shelter, then the wet, night and gentle factors.
export function drainRate(s) {
  const open = warmth.max / (warmth.openMinutes * 60);
  const lee = warmth.max / (warmth.leeMinutes * 60);
  let rate = s.sky.sheltered ? lee : open;
  if (s.wet > 0) {
    rate *= warmth.wetFactor;
  }
  if (s.sky.day < .5) {
    rate *= warmth.nightFactor;
  }
  if (s.gentle) {
    rate *= warmth.gentleFactor;
  }
  return rate;
}

// Warmth gained per second: daylight plus the lit den.
export function restoreRate(s) {
  let rate = warmth.daylightPerMinute / 60 * s.sky.day;
  if (litShelter(s)) {
    rate += warmth.litShelterPerMinute / 60;
  }
  return rate;
}

export const warmthSubsystem = {
  id: 'warmth',
  init(s) {
    s.warmth = warmth.max;
    s.gentle = false;
    s.lastBreak = null;
    s.staminaCap = 1;
    s.sprintFactor = 1;
  },
  save: s => ({warmth: s.warmth, gentle: s.gentle}),
  load(s, data) {
    if (Number.isFinite(data?.warmth)) {
      s.warmth = Math.min(warmth.max, Math.max(0, data.warmth));
    }
    s.gentle = data?.gentle === true;
    s.staminaCap = Math.max(warmth.staminaFloor, s.warmth / warmth.max);
    s.sprintFactor = sprintBase + (1 - sprintBase) * s.warmth / warmth.max;
  },
  step(s, input, dt) {
    let value = s.warmth + (restoreRate(s) - drainRate(s)) * dt;
    if (s.fracture && s.fracture.time !== s.lastBreak) {
      s.lastBreak = s.fracture.time;
      value -= warmth.breakThrough;
    }
    s.warmth = Math.min(warmth.max, Math.max(0, value));
    s.staminaCap = Math.max(warmth.staminaFloor, s.warmth / warmth.max);
    s.sprintFactor = sprintBase + (1 - sprintBase) * s.warmth / warmth.max;
    if (s.stamina > s.staminaCap) {
      s.stamina = s.staminaCap;
    }
  }
};
