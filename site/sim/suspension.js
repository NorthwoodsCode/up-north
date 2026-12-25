// Ported from OLD site/lib/suspension.js: the drivetrain limits (powder digging, braking grip), the four contact-patch bumps and
// the pitch and bank response. Lifted for the sled alone; cut: upgrade kits (studs, gears, shocks, tune), aircraft, trains, floats.
import {clamp} from './util.js';
import {vehicles} from './fleet.js';
import {ground} from './region.js';

const {abs, exp, sin, cos} = Math;

// Surface limits in, the limits the motor and the steering use out.
export function drivetrain(ride, drive, turn, dt, base) {
  let {limit, traction, grip} = base;
  // Sawing at full lock in loose powder digs the driven wheels in.
  // Unwind the steering and ease off, or reverse over the packed track.
  const digs = ride.surface.powder && drive > .8 && abs(turn) > .76 && ride.pace < 7 && !ride.boost;
  let change = -.32;
  if (digs) {
    change = .94;
  } else if (drive < 0 || !ride.surface.powder) {
    change = -3;
  } else if (drive < .7 || abs(turn) < .4) {
    change = -1.5;
  }
  ride.rut = clamp((ride.rut || 0) + dt * change, 0, 1);
  if (drive > 0 && ride.rut) {
    traction *= 1 - .86 * ride.rut;
    limit *= 1 - .96 * ride.rut;
  }
  // Transfer some of the cornering grip to braking.
  if (drive * ride.speed < 0) {
    grip *= .8;
  }
  return {limit, traction, grip, power: 1};
}

// Sample the four contact patches relative to the plane the chassis sits
// on. Only the residual bumps move individual hubs, never a steady slope.
function contacts(ride) {
  const {track, base} = vehicles[ride.type];
  const f = sin(ride.heading);
  const g = cos(ride.heading);
  const y = ground(ride.x, ride.z);
  const ends = ground(ride.x + base * f, ride.z - base * g) - ground(ride.x - base * f, ride.z + base * g);
  const bank = ground(ride.x - g, ride.z - f) - ground(ride.x + g, ride.z + f);
  ride.bumps ??= [0, 0, 0, 0];
  for (let i = 0; i < 4; i++) {
    const side = i & 1 ? track : -track;
    const end = i & 2 ? 1 : -1;
    const h = ground(ride.x + end * base * f - side * g, ride.z - end * base * g - side * f);
    ride.bumps[i] = clamp(h - y - .5 * (bank * side + ends * end), -.115, .115);
  }
}

export function suspension(ride, speed, yaw, dt, reduce) {
  if (reduce) {
    ride.pitch = ride.bank = 0;
    ride.hubs = null;
    return;
  }
  const response = 1 - exp(-dt * 7);
  const accel = clamp((ride.speed - speed) / dt, -19, 15);
  const corner = clamp(ride.speed * yaw / dt, -18, 18);
  ride.pitch = (ride.pitch || 0) * (1 - response) + accel * .005 * response;
  ride.bank = (ride.bank || 0) * (1 - response) + corner * .014 * response;
  ride.sample = (ride.sample ?? 0) - dt;
  if (ride.sample <= 0 && (ride.pace || !ride.hubs)) {
    contacts(ride);
    ride.sample = 1 / 24;
  }
  ride.hubs ??= [0, 0, 0, 0];
  for (let i = 0; i < 4; i++) {
    ride.hubs[i] += (ride.bumps[i] - ride.hubs[i]) * (1 - exp(-dt * 29));
  }
}

export function hubLift(ride, x, z) {
  return ride.hubs?.[(x > 0 ? 1 : 0) + (z > 0 ? 2 : 0)] ?? 0;
}
