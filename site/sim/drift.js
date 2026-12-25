// Ported from OLD site/lib/drift.js: the held drift (arming, throttle shaping), the steering model with its slip angle,
// the drift distance counter and its label. Lifted with the ternaries unrolled; the vehicle lookup now reads the one-row fleet.
import {clamp} from './util.js';
import {vehicles} from './fleet.js';

const {abs, exp, min, sign} = Math;
const entrySpeed = 5.3;
const exitSpeed = 3.2;

// Holding the button arms the drift. Wait for a corner and some forward
// speed before breaking traction, even if the player holds it from rest.
export function driftDrive(ride, held, drive, turn) {
  ride.driftHeld = !!held;
  const fastEnough = ride.speed >= (ride.drifting ? exitSpeed : entrySpeed);
  const cornering = abs(turn) > .14 || !!ride.drifting && abs(ride.slip) > .08;
  ride.drifting = ride.driftHeld && drive >= 0 && fastEnough && cornering;
  if (!ride.drifting) {
    return drive;
  }
  if (!ride.slide || ride.slide.idle > .3) {
    ride.slide = {metres: 0, idle: 0};
  }
  // A diagonal thumbstick has less forward travel than W + D. Keep the
  // throttle usable at full lock while leaving room to feather it or coast.
  return min(1, drive * (1 + .45 * abs(turn))) * (.94 - .18 * abs(ride.slip));
}

// The body points along heading, the velocity along heading + slip. On
// entry the tail swings out while momentum keeps the sled on the trail.
// On exit share the correction between the nose and the direction of travel.
export function steerRide(ride, turn, grip, dt) {
  const spec = vehicles[ride.type];
  const sliding = ride.drifting;
  const recovering = !sliding && ride.slide && ride.slide.idle < .32 && ride.speed > 0;
  const counter = sliding && turn * ride.slip > 0;
  let response = 8;
  if (counter) {
    response = 16;
  } else if (sliding || recovering) {
    response = 11;
  }
  ride.turn += (turn - ride.turn) * (1 - exp(-dt * response));
  const yaw = ride.turn * sign(ride.speed) * min(1, ride.pace / 3) * spec.turn / (1 + .043 * ride.pace);
  if (!sliding && !recovering) {
    ride.slip = clamp((ride.slip - yaw * dt) * exp(-dt * grip), -.83, .83);
    return ride.heading + yaw * dt;
  }
  const loose = clamp((10 - grip) / 8, 0, 1);
  const speed = clamp((ride.speed - exitSpeed) / 6, 0, 1);
  const angle = (.65 + .16 * loose) * min(1, 1.7 / spec.base) * speed;
  const target = sliding ? -ride.turn * angle : clamp(-yaw / grip, -.83, .83);
  let rate = 4.6 - 2 * loose;
  if (counter) {
    rate = 6;
  } else if (sliding) {
    rate = 3.6;
  }
  const change = clamp((target - ride.slip) * (1 - exp(-dt * rate)), -2.45 * dt, 2.45 * dt);
  const entering = sliding && abs(target) > abs(ride.slip) && !counter;
  ride.slip += change;
  return ride.heading + yaw * dt * (sliding ? 1.08 : 1) - change * (entering ? .76 : .53);
}

// Count only the path actually travelled sideways. A short transition
// through straight wheels can link the two halves of an S-bend.
export function measureDrift(ride, metres, dt) {
  const slide = ride.slide;
  if (!slide) {
    return;
  }
  if (ride.drifting && abs(ride.slip) > .16 && metres > 0) {
    slide.metres += metres;
    slide.idle = 0;
  } else {
    slide.idle += dt;
    if (slide.idle > 1.8 || slide.idle > .32 && slide.metres < 3) {
      ride.slide = null;
    }
  }
}

export function driftLabel(ride) {
  const slide = ride.slide;
  if (slide?.metres) {
    const length = Math.floor(slide.metres) + ' m';
    if (slide.idle < .3) {
      return Math.round(abs(ride.slip) * 180 / Math.PI) + '° · ' + length;
    }
    if (slide.metres >= 3) {
      return 'Drift ' + length;
    }
  }
  if (ride.driftHeld) {
    if (ride.drifting) {
      return 'Drifting';
    }
    if (ride.speed < 0) {
      return 'Drive forward';
    }
    if (ride.speed < entrySpeed) {
      return 'Reach 12 mph';
    }
    return 'Steer to drift';
  }
}
