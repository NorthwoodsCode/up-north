// Ported from OLD site/lib/motion.js: the wolf's pose solver (animateWolf, plant, scanPlane, racePose) and timing helpers;
// the course constants moved to pose.js.
// racePose is carried unchanged and unused until the pace shots; no test asserts race poses (D-51).
import {clamp} from '../../sim/util.js';
import {duration, obstaclePose} from './pose.js';

export const openingLength = 8.6;
export const openingRate = 1.25;
export const restingJaw = .048;
// Vertebrae are numbered from the tail. Ignition travels from the neck back.
export const plateDelay = i => 2.6 - i * .215;
export const mix = (a, b, t) => a + (b - a) * t;
export const ease = (a, b, t) => {
  const u = clamp((t - a) / (b - a), 0, 1);
  return u * u * (3 - 2 * u);
};
const {sin, cos, acos, PI} = Math;
export const gallopRate = 1.42;
export const bodyScale = .74;
const strideLength = 10 * (PI / 5) / (gallopRate * bodyScale);
const tailRun = [.27, .201, .09, -.036, -.158, -.177, -.087];
const tailRest = [.803, .291, .17, -.006, -.178, -.257, -.182];
const radians = x => acos(clamp(x, -1, 1));

// The paw is the origin of the last link. Solve in the plane of the leg so
// the pads bear weight on the ice while the shoulder and pelvis rise.
function plant(leg, hipX, hipY, tilt, x, y, ankle, pad) {
  const a = .64;
  const b = .59;
  const dx = x - hipX - .316 * sin(ankle);
  const dy = hipY - y - .316 * cos(ankle);
  const d = clamp(Math.hypot(dx, dy), .051, a + b - .0001);
  const sign = leg.front ? -1 : 1;
  const thigh = Math.atan2(dx, dy) + sign * radians((a * a + d * d - b * b) / (2 * a * d));
  const bend = -sign * (PI - radians((a * a + b * b - d * d) / (2 * a * b)));
  leg.upper.rotation.z = thigh - tilt;
  leg.knee.rotation.z = bend;
  leg.hock.rotation.z = ankle - thigh - bend;
  leg.foot.rotation.z = pad - ankle;
}

// The diagnostic light crosses the whole rig, even when it is turned
// across the track. Park the plane outside the model at either end.
export function scanPlane(rig, amount) {
  const plane = rig.finish.scan.value;
  if (amount === 0 || amount === 1) {
    return plane.set(0, 0, 1 - 2 * amount);
  }
  const {rotation, position, scale} = rig.root;
  const x = cos(rotation.y);
  const z = -sin(rotation.y);
  plane.set(x, z, position.x * x + position.z * z + scale.x * (3.3 - 6.6 * amount));
}

export function animateWolf(rig, t, speed = 0, spread = 0, jump = 0, opening = null, duck = 0, gait = null) {
  const {body, neck, head, jaw, limbs, tail, eyes, ears, plates, power} = rig;
  const k = opening ?? openingLength;
  const slow = opening !== null;
  const lift = ease(1.29, 2.88, k);
  const fore = ease(2.61, 4.32, k);
  const rear = ease(3.2, 4.79, k);
  const shake = ease(4.71, 5.08, k) * (1 - ease(5.19, 5.78, k));
  const scan = ease(1.54, 3.54, k) * (1 - ease(5.78, 6.94, k));
  const nod = ease(5.58, 6.14, k) * (1 - ease(6.28, 6.99, k));
  const breath = .82 * sin(t * 2.03) + .18 * sin(t * 4.06 - .7);
  const motion = rig.motion ??= {};
  const stride = gait?.phase ?? t * 10;
  const tilt = Math.asin(.864 * (fore - rear) / 1.614) - .069 * cos(stride + .32) * speed - .16 * jump;
  // Rock back before pushing up on the forefeet. The targets below
  // are solved after the weight shift, so a loaded paw stays in place.
  const gather = sin(PI * fore);
  const push = sin(PI * rear);
  // Once the hind paws are under the pelvis, extend out of the crouch.
  // The scapula rides up the rib cage so the wrists sit under the elbows.
  const stand = rear * (1 - speed) * (1 - jump) * (1 - duck);
  const high = .56 + .864 * (fore + rear) * .5 - .026 * gather + .019 * push + .056 * stand;
  body.position.y = high + .011 * breath + (-.054 - .065 * cos(2 * stride + .64)) * speed
    + jump * .69 - duck * .41 - (gait?.compression ?? 0);
  body.rotation.z = tilt;
  body.rotation.x = 0;
  const flex = sin(stride - .44) * speed;
  Object.assign(motion, {flex, speed, breath});
  neck.position.y = .159 + .028 * flex + .009 * breath + .056 * (1 - lift);
  neck.position.x = .76 - .04 * flex - .048 * gather + .029 * push;
  neck.rotation.x = -.037 * speed * cos(stride + .24);
  neck.rotation.z = -.789 * (1 - lift) - tilt * .64 + .055 * sin(t * 2.03) - .29 * speed + .18 * nod - .54 * duck;
  neck.rotation.y = scan * .184;
  head.rotation.order = 'YZX';
  head.rotation.z = -tilt * .75 - neck.rotation.z * .92 - .145 + .028 * sin(t * 2.06)
    + lift * .098 - .33 * speed + .32 * nod + .086 * (1 - lift) - .044 * sin(stride - .23) * speed;
  head.rotation.y = scan * .568 + shake * .31 * sin(k * 20) + .026 * sin(t * 1.19);
  head.rotation.x = scan * .075 + shake * .34 * sin(k * 20 + .6);
  jaw.rotation.z = restingJaw - .005 * breath - .216 * nod - .084 * speed - .006 * lift * (1 - fore);
  power.value = slow ? k : 12;
  for (const {iris, s, socket, aperture, angle} of eyes) {
    // Clear the Explore expression when switching scenes or pausing for inspection.
    socket.scale.y = aperture;
    socket.rotation.z = angle;
    const dilation = ease(.13, .74, k) - .27 * ease(.73, 1.22, k);
    const pupil = 1.66 - 1.42 * dilation + .036 * sin(t * 3);
    iris.scale.set(pupil, pupil, 1);
    iris.rotation.z = s * (1.6 * dilation + .028 * sin(t * 3));
  }
  for (const {ear, s} of ears) {
    const up = ease(.81 + s * .132, 1.58 + s * .132, k);
    const flick = Math.pow(Math.max(0, sin(3.48 * t + s)), 13);
    ear.rotation.z = .91 * (1 - up) + .18 * speed + .135 * flick - .09 * nod;
    ear.rotation.x = s * (.22 + .18 * flick + .23 * shake);
    ear.rotation.y = -s * .35 + scan * .224 + .12 * sin(t * 1.8 + s);
  }
  const relaxed = (1 - speed) * (1 - jump) * (1 - duck);
  for (const [i, p] of tail.entries()) {
    const raised = ease(3.08 + i * .087, 5 + i * .093, k);
    // Let the brush hang toward the hocks at rest. The base lifts first
    // into a run while the last few joints keep a slight upward hook.
    const angle = mix(tailRun[i], tailRest[i], relaxed) - (i === 0 ? .348 * jump : 0);
    if (!i) {
      p.position.y = .199 - .02 * flex;
    }
    const follow = k - i * .068;
    const shakeWave = ease(4.75, 5.11, follow) * (1 - ease(5.16, 5.9, follow));
    const spring = sin(stride - .59 * i - 1.2) * (.032 + .005 * i) * speed;
    p.rotation.z = mix(i === 0 ? .32 : i === 2 ? -.26 : 0, angle, raised) + .034 * sin(t * 3 - i * .74)
      + spring + .063 * sin(follow * 12) * shakeWave + .025 * jump * cos(i * .79);
    p.rotation.y = (1 - raised) * (i === 0 ? .85 : .19) + (.083 - .047 * relaxed) * sin(t * 2.92 - i * .45)
      + .088 * shakeWave * sin(follow * 15) + speed * (.044 * sin(stride - i * .54) + .026);
  }
  for (const [i, {plate, bow}] of plates.entries()) {
    const phase = k - plateDelay(i);
    const latch = ease(-.14, .16, phase) * (1 - ease(.22, .72, phase));
    const openingGap = spread * (.53 + .18 * sin(i * .6));
    plate.position.y = bow + openingGap + .205 * latch + .057 * shake * sin(i + t * 21);
    const arch = sin(i * PI / 7);
    plate.position.y += .068 * arch * flex + .012 * breath * arch;
    plate.position.z = .021 * speed * sin(stride - .34 * i);
    plate.rotation.z = .145 * spread + .23 * latch + .086 * flex * cos(i * PI / 7);
    plate.rotation.x = .054 * speed * sin(stride - i * .46);
  }
  for (const leg of limbs) {
    const {front, s, upper} = leg;
    upper.rotation.x = 0;
    const local = upper.position;
    // Shoulder slides forward while the opposite haunch retracts. Solve
    // the paw after moving the pivot so contact remains in road space.
    // At a trot diagonal pairs land together. As the wolf accelerates,
    // the left/right offset shortens into a gallop.
    const phase = stride + (s === 1 ? 0 : mix(PI, .67, gait?.gallop ?? 1)) + (front ? 0 : PI);
    const drive = sin(phase);
    const load = speed * ease(.78, 1, cos(phase));
    local.x = (front ? .779 : -.835) + speed * drive * (front ? .061 : .038) - .042 * gather + .03 * push;
    local.y = (front ? .015 + .1 * stand : .033) + .017 * speed * drive - .031 * load;
    local.z = s * (front ? .357 : .319) + .019 * speed * cos(phase - .44);
    const hipX = local.x * cos(tilt) - local.y * sin(tilt);
    const hipY = body.position.y + local.x * sin(tilt) + local.y * cos(tilt);
    const step = ease((front ? 2.67 : 3.46) + s * .21, (front ? 3.96 : 4.47) + s * .21, k);
    const rest = front ? 1.198 + s * .035 : -.552 + s * .042;
    const stance = front ? .732 + .075 * s : -1.032 + .076 * s;
    const stanceTime = mix(.42, .2, gait?.gallop ?? 1);
    const cycle = (phase / (2 * PI) + stanceTime / 2) % 1;
    const swing = clamp((cycle - stanceTime) / (1 - stanceTime), 0, 1);
    leg.contact = Math.floor(phase / (2 * PI) + stanceTime / 2);
    leg.planted = speed > .65 && jump === 0 && cycle < stanceTime;
    leg.load = leg.planted ? sin(PI * cycle / stanceTime) : (1 - speed) * (front ? gather : push);
    const curl = sin(PI * swing);
    // Match position and velocity at takeoff and landing in both gaits.
    const reach = cycle < stanceTime ? stanceTime / 2 - cycle :
    -stanceTime / 2 * cos(PI * swing) - (1 - stanceTime) * swing * (1 - swing) * (1 - 2 * swing);
    const strideX = (gait?.length ?? strideLength) * reach;
    const pawX = mix(mix(rest, stance, step), (front ? .779 : -.835) + strideX, speed);
    const pawY = .111 + .086 * sin(PI * step) + speed * curl * (.25 + .38 * curl) * mix(.48, 1, gait?.gallop ?? 1);
    const ankle = mix(mix(front ? 1.49 : 1.19, front ? .031 : .258, step),
      .59 * strideX + (front ? -.67 : .59) * curl, speed);
    leg.ankle = ankle;
    const terrain = gait?.floor?.(pawX, local.z) ?? 0;
    plant(leg, hipX, hipY, tilt, pawX, pawY + terrain, ankle, -.93 * speed * curl * curl);
    if (jump) {
      // Extend the forepaws and trail the hocks in flight.
      leg.upper.rotation.z = mix(leg.upper.rotation.z, front ? 1.04 : -1.06, jump);
      leg.knee.rotation.z = mix(leg.knee.rotation.z, front ? .33 : -.424, jump);
      leg.hock.rotation.z = mix(leg.hock.rotation.z, front ? -.34 : .55, jump);
      leg.foot.rotation.z = mix(leg.foot.rotation.z, front ? -1.41 : .62, jump);
    }
  }
}
// Lock a planted pad to a point on the moving road. Convert its previous
// position back through the new steering angle and torso pose before IK.
export function racePose(rig, run, spread = 0, landing = 0) {
  const {time, velocity, position} = run;
  const {jump, duck} = obstaclePose(run);
  const final = Math.sin(ease(duration - 1.07, duration, time) * PI * .5);
  const drop = ease(0, .62, landing);
  const lift = Math.max(jump, final * (1 - drop));
  const impact = sin(PI * ease(.54, .95, landing));
  const {root, body} = rig;
  root.scale.setScalar(bodyScale);
  root.position.set(position * 3.1, Math.max(jump * .66, final * (1 - drop) * .49), 0);
  root.rotation.y = PI / 2 - Math.atan2(velocity * 3.1, 10) * .55;
  rig.pose(time * gallopRate + landing * .71, ease(0, .32, time) * (1 - .85 * lift) * (1 - drop), spread, lift, null, duck + .62 * impact);
  body.rotation.x = -.057 * velocity;
  rig.head.rotation.y -= .087 * velocity;
  for (const [i, p] of rig.tail.entries()) {
    p.rotation.y += .032 * velocity * cos(i * .37 - .83);
  }
  for (const leg of rig.limbs) {
    if (jump) {
      // Fold at takeoff and reach into the landing, leading with one paw.
      const approach = clamp((time - run.jumpPeak) / .44, -1, 1);
      const side = leg.s * (leg.front ? 1 : -1);
      const bend = jump * (.16 * side + .29 * approach);
      leg.upper.rotation.z += bend;
      leg.knee.rotation.z -= jump * (leg.front ? .51 : -.46) + .72 * bend;
      leg.hock.rotation.z += jump * (leg.front ? .41 : -.28) - .15 * bend;
    }
    if (!leg.planted) {
      leg.lock = null;
      continue;
    }
    if (!leg.lock || leg.lock.cycle !== leg.contact || time < leg.lock.time) {
      const point = leg.foot.getWorldPosition(root.position.clone());
      leg.lock = {point, time, cycle: leg.contact};
    } else {
      const {point, time: at} = leg.lock;
      const target = point.clone();
      target.z += 10 * (time - at);
      body.worldToLocal(target).sub(leg.upper.position);
      // At the limit of reach the ankle straightens. Any remaining
      // distance comes from scapular glide, not stretching the bones.
      const reach = target.length();
      const glide = clamp(reach - 1.514, 0, .103);
      if (glide) {
        leg.upper.position.addScaledVector(target, glide / reach);
        target.multiplyScalar(1 - glide / reach);
      }
      const tilt = body.rotation.z;
      leg.upper.rotation.x = Math.atan2(-target.z, -target.y);
      const height = Math.hypot(target.y, target.z);
      const ankle = mix(leg.ankle - tilt, Math.atan2(target.x, height), ease(1.404, 1.51, reach));
      plant(leg, 0, 0, 0, target.x, -height, ankle, -tilt);
    }
  }
}
