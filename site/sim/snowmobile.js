// Ported from OLD site/lib/snowmobile.js: the snowmobile motor, meaning top speeds, the boost burst and its recharge, and the park reset.
// Cut: the groomed loop and snowPoint, the dial and cockpit canvas drawing, and startRide and driveRide (the arcade ride).
import {clamp} from './util.js';

export const boostDuration = 3;
export const rechargeDuration = 6;
export const maxSpeed = 15;
export const boostSpeed = 27;

export const canBoost = ride => ride.mount === 1 && !ride.leaving && ride.speed >= 0 && !ride.boost && !ride.recharge;

function endBoost(ride) {
  if (!ride.boost) {
    return;
  }
  ride.boost = 0;
  ride.recharge = rechargeDuration;
}

export function parkRide(ride) {
  endBoost(ride);
  ride.speed = ride.pace = ride.slip = ride.turn = 0;
  ride.cruise = false;
  ride.drifting = ride.driftHeld = false;
  ride.slide = null;
}

// One substep of throttle, brake and boost. A single press spends one charge, timed by ride time.
export function advanceMotor(ride, dt, drive, brake, boostPressed, limit = 1, traction = 1, power = 1) {
  if (brake || drive < 0) {
    ride.cruise = false;
    endBoost(ride);
  } else if (boostPressed && canBoost(ride)) {
    ride.boost = boostDuration;
  }
  let goal = 0;
  if (!brake) {
    if (ride.boost) {
      goal = boostSpeed * limit;
    } else if (drive < 0) {
      goal = drive * 4;
    } else if (drive > 0) {
      goal = drive * maxSpeed * limit;
    } else if (ride.cruise) {
      goal = Math.min(9, maxSpeed * limit);
    }
  }
  let rate = 7 * traction;
  if (brake) {
    rate = 24;
  } else if (ride.boost) {
    rate = 30 * traction;
  } else if (ride.speed * goal < 0) {
    rate = 14;
  } else if (ride.speed > maxSpeed) {
    rate = 12;
  } else if (!goal) {
    rate = 4.8 * traction;
  }
  const rise = goal > 0 && ride.speed >= 0 ? power : 1;
  ride.speed += clamp(goal - ride.speed, -dt * rate, dt * rate * rise);
  if (ride.boost) {
    if (ride.boost <= dt + 1e-8) {
      endBoost(ride);
    } else {
      ride.boost -= dt;
    }
  } else if (ride.recharge) {
    ride.recharge = ride.recharge <= dt + 1e-8 ? 0 : ride.recharge - dt;
  }
  ride.pace = Math.abs(ride.speed);
}
