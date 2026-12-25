// Ported from OLD site/lib/travel.js: walker speed, grip, stamina, jump, wet coat and thin-ice stress; river wading kept.
// Cut at M1: the dock, the backwater, skating, the dash and the outfit. Cut at M2a: OLD's weak-ice list and relay-stabilised ice;
// thin ice is now thickness below the walker's break load. The warmth subsystem sets s.staminaCap and s.sprintFactor.
import {ground, shoreDistance} from './region.js';
import {clamp} from './util.js';
import {onDeck, riverX} from './waystations.js';
import {habitatAt} from './habitats.js';
import {thickness, onIce} from './ice-thickness.js';
import {conditions, firstLight} from './winter.js';
import {ice as iceLimits} from '../content/tuning.js';

const {sin, cos, hypot, exp} = Math;

// Wading through the Wisconsin River follows this one channel.
export function current(x, z) {
  return z < -297 && z > -495 && !onDeck(x, z) && Math.abs(x - riverX(z) - 2.8 * sin(z * .33)) < 3.8;
}

// Ice under the walker too thin to bear the walker's weight, from the clock and sky the state carries.
export function onThinIce(s) {
  if (!onIce(s.x, s.z)) return false;
  const minutes = s.minutes ?? firstLight;
  return thickness(s.x, s.z, minutes, s.sky ?? conditions(minutes)) < iceLimits.walkerBreak;
}

// Sample across a few strides. Small drifts tilt the rig without constantly
// changing its speed. A jump keeps a world-space arc over uneven ground.
export function travel(s, input, dt, yaw = s.yaw) {
  const {x, z} = s;
  const snow = s.sky?.snow ?? 0;
  const storm = s.sky?.storm ?? 0;
  const wading = current(x, z);
  const ice = !wading && shoreDistance(x, z) < 0 && !onDeck(x, z);
  const thin = ice && onThinIce(s);
  if (wading && !s.lift) s.wet = 1;
  else s.wet = Math.max(0, (s.wet ?? 0) - dt * .025);
  s.coatSnow = clamp((s.coatSnow ?? .21) + dt * (.017 * snow - .0035 - .08 * s.wet), .05, .84);
  const right = input.right || 0;
  const forward = input.forward || 0;
  const mag = hypot(right, forward);
  const scale = 1 / Math.max(1, mag);
  const dx = (right * cos(yaw) + forward * sin(yaw)) * scale;
  const dz = (right * sin(yaw) - forward * cos(yaw)) * scale;
  const sprint = input.sprint && !input.walk && !s.tired && mag > .2 && !s.lift;
  const slope = ice || mag < .01 ? 0 : (ground(x + dx * 2, z + dz * 2) - ground(x - dx * 2, z - dz * 2)) * .25;
  const grade = clamp(slope, -.62, 1);
  const site = ice || wading ? null : habitatAt(x, z);
  const pace = sprint ? 10 * (s.sprintFactor ?? 1) : input.walk ? 2.35 : 5.5;
  const speed = (wading ? .58 : site?.speed ?? 1) * pace * (1 - (grade > 0 ? .44 : .22) * grade);
  // Wind blows east. Change effort without steering the player or
  // interfering with a precision approach.
  const wind = s.sky?.sheltered ? 0 : storm;
  const drain = .128 * (1 + Math.max(0, grade) * .8) * (s.relay?.lit ? .65 : 1) * (1 - wind * dx * (dx < 0 ? .45 : .18));
  s.stamina = clamp(s.stamina + dt * (sprint ? -drain : .098), 0, s.staminaCap ?? 1);
  if (s.stamina === 0) s.tired = true;
  if (s.stamina > .28) s.tired = false;

  const old = hypot(s.vx, s.vz);
  const air = s.lift > 0 || s.vertical > 0;
  const turn = old > 1 ? clamp(1 - (dx * s.vx + dz * s.vz) / old, 0, 1) : 0;
  const grip = air ? 1.35 : ice ? (input.walk ? 7 : 3.9 - turn * .8) : (mag ? 11 - 3 * turn : 15) * (site?.grip ?? 1);
  const response = 1 - exp(-dt * grip);
  s.vx += (dx * speed - s.vx) * response;
  s.vz += (dz * speed - s.vz) * response;
  s.x += dt * s.vx;
  s.z += dt * s.vz;
  s.skid = ice && !air ? turn * Math.min(1, old / 6) : 0;
  s.impact *= exp(-dt * 8);
  if (air) {
    const previous = ground(x, z);
    if (!s.lift && s.vertical > 0) s.vertical += clamp(slope * old, -2, 3);
    s.lift = Math.max(0, s.lift + previous - ground(s.x, s.z) + dt * (s.vertical - 9.5 * dt));
    s.vertical -= dt * 19;
    if (!s.lift) {
      s.impact = clamp(-s.vertical / 7, 0, 1);
      s.vertical = 0;
      s.landed = s.time;
    }
  }
  s.pace = hypot(s.vx, s.vz);
  const stress = thin && !s.lift && (old > 6.45 || s.impact > .6);
  s.stress = clamp(s.stress + dt * (stress ? 1.05 : -.85), 0, 1);
  if (s.stress >= 1) {
    s.stress = 0;
    s.fracture = {x: s.x, z: s.z, time: s.time};
    s.wet = 1;
    s.vx *= .32;
    s.vz *= .32;
    s.pace = hypot(s.vx, s.vz);
    s.stamina = Math.max(0, s.stamina - .26);
    s.tired = true;
    return 'Ice buckled · Trot or jump over cracks';
  }
  if (thin && !s.warned) {
    s.warned = true;
    return 'Thin ice · Slow down or jump';
  }
  if (!thin) s.warned = false;
  return '';
}
