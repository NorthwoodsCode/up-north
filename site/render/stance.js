// Ported from OLD site/lib/valley.js roamPose as groundPose: kept the four-paw ground fit, the gait call, breath, ears, sniff, tail
// and turn; dropped the sled branch, the chatter expression, p.mill, dash, hurt, aim, howl and the load lean. reduce stills the idle
// motion (the rig's breath and sway, sniff, ear flicks, head sway, panting) and leaves the transform and the gait alone. New: p.floor
// is not read; the ground is region's.
import {ease, bodyScale} from './wolf/motion.js';
import {clamp} from '../sim/util.js';
import {ground} from '../sim/region.js';
import * as T from '../vendor/three.module.min.js';

const {sin, cos, PI} = Math;
const probe = new T.Vector3();

// Poses `rig` on the snow at p = {x, z, heading, pace, lift, phase, turn, impact, skid, stamina}; a missing field counts as 0
// (stamina as 1). t is seconds. The rig's root is placed and tilted to the fitted plane under the four paws.
export function groundPose(rig, p, t, scale = bodyScale, reduce = false) {
  const {x, z, heading} = p;
  const lift = p.lift ?? 0;
  const pace = p.pace ?? 0;
  const turn = p.turn ?? 0;
  const dir = sin(heading);
  const north = -cos(heading);
  // Support the torso on the snow beneath the four paws. A tangent taken through the belly leaves the feet floating at a drift's crest.
  const sample = (f, r) => ground(x + scale * (dir * f - north * r), z + scale * (north * f + dir * r));
  const fr = sample(.75, .34);
  const fl = sample(.75, -.34);
  const br = sample(-1, .34);
  const bl = sample(-1, -.34);
  const y = ((fr + fl) + (br + bl) * .75) / 3.5;
  const pitch = Math.atan((fr + fl - br - bl) / (3.5 * scale));
  const bank = Math.atan((fr + br - fl - bl) / (1.36 * scale));
  const gallop = ease(5, 9, pace);
  const air = ease(0, .98, lift);
  const {root} = rig;
  root.scale.setScalar(scale);
  root.position.set(x, y + lift - .009, z);
  root.rotation.set(-bank * (1 - air), PI / 2 - heading, pitch * (1 - air), 'YZX');
  const crouch = p.impact ?? 0;
  const skid = p.skid ?? 0;
  // Correct each ankle for the snow left above or below the fitted plane. Apply compression before solving the limbs so landings keep
  // contact.
  const floor = (forward, side) => {
    probe.set(forward, .111, side).multiplyScalar(scale).applyQuaternion(root.quaternion).add(root.position);
    return clamp((ground(probe.x, probe.z) + .111 * scale - .009 - probe.y) / scale, -.13, .13);
  };
  const gait = {
    phase: p.phase ?? 0,
    gallop,
    length: (2.32 + 2.106 * gallop) / scale,
    floor: lift ? null : floor,
    compression: .078 * crouch + .036 * skid
  };
  // Idle motion runs on the clock; reduced motion holds it at zero (the gait runs on the phase, not the clock).
  const idle = reduce ? 0 : t;
  const calm = reduce ? 0 : 1;
  rig.pose(idle, ease(0, 1.64, pace) * (1 - .8 * air), 0, air, null, 0, gait);
  rig.body.rotation.x = -.136 * turn;
  const breath = Math.max(0, 1 - (p.stamina ?? 1));
  rig.jaw.rotation.z -= breath * (.085 + .044 * sin(9 * idle));
  rig.head.rotation.z -= .094 * crouch + .056 * breath - .11 * pitch;
  for (const {ear, s} of rig.ears) {
    ear.rotation.y += s * .045 * sin(idle * 1.7 + s) * calm - .3 * turn;
    const listen = Math.pow(Math.max(0, sin(idle * (s > 0 ? 2.03 : 1.67) + s * 2.3)), 18) * calm;
    ear.rotation.z += .16 * skid + .13 * breath;
    ear.rotation.y += s * listen * .27;
    ear.rotation.x += s * .11 * listen;
  }
  const rest = 1 - ease(.2, 1.6, pace);
  const sniff = rest * Math.pow(Math.max(0, sin(idle * .89 + .8)), 6) * calm;
  rig.neck.rotation.z -= .09 * skid + sniff * .135;
  rig.head.rotation.z -= sniff * (.09 + .017 * sin(16 * idle));
  rig.head.rotation.y += rest * .062 * sin(1.53 * idle) * calm;
  rig.head.rotation.y -= .31 * turn;
  for (const [i, joint] of rig.tail.entries()) {
    joint.rotation.y += .123 * turn * cos(i * .31);
  }
}
