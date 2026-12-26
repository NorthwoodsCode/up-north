// Ported from OLD site/lib/head.js: the wolf's head, jaw, lip and eye geometry builders; nothing cut.
import * as T from '../../vendor/three.module.min.js';
import {restingJaw} from './motion.js';

const {cos, abs, exp} = Math;
const smooth = T.MathUtils.smoothstep;
const V = (...v) => new T.Vector3(...v);

// Skull space, +X towards the nose. The lateral markings are registered
// to the orbit and whisker bed in the 1254 px winter coat reference.
export function faceUV(p) {
  return [800 - 900 * p.x, 635 - 900 * p.y + 155 * Math.max(0, p.x - .3)];
}

// Longitudinal stations specify crown, underside and half-width separately.
// The eye sockets face forward where the cheekbone turns into the bridge.
const sections = [
  [-.52, .09, -.02, .055], [-.46, .278, -.253, .293], [-.34, .383, -.399, .447],
  [-.204, .413, -.459, .491], [-.074, .409, -.452, .488], [.035, .393, -.425, .457],
  [.119, .371, -.396, .415], [.181, .344, -.362, .374], [.215, .325, -.337, .343],
  [.246, .301, -.316, .309], [.272, .285, -.308, .274], [.296, .266, -.304, .241],
  [.32, .248, -.303, .209], [.345, .225, -.305, .188], [.371, .197, -.309, .175],
  [.407, .145, -.311, .168], [.445, .105, -.327, .164], [.491, .065, -.338, .161],
  [.55, .027, -.348, .159], [.611, -.005, -.352, .161], [.674, -.032, -.346, .159],
  [.73, -.053, -.336, .15], [.78, -.076, -.317, .135], [.814, -.119, -.296, .105],
  [.838, -.166, -.274, .071], [.852, -.204, -.248, .034], [.855, -.219, -.228, .003]
];
const crossSections = rows => rows.map(([x, top, base, w]) => [x, (top + base) / 2, (top - base) / 2, w]);
const skull = crossSections(sections);
const bell = (x, y) => exp(-x * x - y * y);
const jowl = x => .042 * bell((x - .322) / .136, 0);
export const orbit = {x: .30, y: .072, rx: .041, ry: .043, z: .22};
function sculpt(p, angle) {
  const {x, y, z} = p;
  const side = Math.sign(z) * smooth(abs(z), .015, .105);
  const socket = bell((x - orbit.x) / .052, (y - orbit.y + .42 * (x - orbit.x)) / .048);
  const brow = bell((x - .294) / .083, (y - .144 + .44 * (x - .30)) / .041);
  const cheek = bell((x - .134) / .185, (y + .106) / .161);
  const bed = bell((x - .681) / .138, (y + .235) / .09);
  const stop = bell((x - .33) / .066, (y + .06) / .093);
  const cornea = bell((x - orbit.x) / .031, (y - orbit.y) / .03);
  p.z += side * (.022 * brow - .017 * socket + .017 * cornea + .062 * cheek + .031 * bed + .037 * stop);
  // A broader underside lets the lip wrap over the mandible. Blend from
  // a rounded cheek to a squarer cross section under the whisker beds.
  const pad = smooth(x, .245, .45) * (1 - smooth(x, .76, .85));
  const lower = Math.max(0, -cos(angle));
  p.y -= pad * .082 * lower * (1 - lower) + jowl(x) * (1 - smooth(y, -.24, -.084));
  p.z *= 1 + .19 * pad * lower * lower;
  // Flatten the top of the bony bridge. The soft paired pads curl
  // under it, with a narrow central groove below the nose.
  p.y -= .013 * bell(z / .052, (x - .347) / .131) * smooth(y, .07, .205);
  // Leave space behind the nostril wings. Otherwise light muzzle fur
  // shows through the floor of the recess, particularly in profile.
  const inset = smooth(x, .718, .829) * bell((y + .17) / .044, 0);
  p.z *= 1 - .23 * inset;
  const split = bell(z / .02, (x - .827) / .052) * (1 - smooth(y, -.235, -.179));
  p.x -= .03 * inset + .009 * split;
  p.y += .005 * split - .005 * bell((abs(z) - .071) / .05, (x - .773) / .074) * lower;
  return p;
}

// Trace each nostril around the nose from the centerline. Its broad inlet
// curls into a thin lateral slit under the wing. Use the same contour for
// the physical recess and its shadow on both renderers.
function nostril(angle, y) {
  const a = Math.min(angle, 2 * Math.PI - angle);
  const inlet = Math.hypot((a - .674) / .288, (y + .165 + .057 * (a - .674)) / .023);
  const crease = -.191 + .143 * (a - .97) ** 2;
  const slit = Math.hypot(Math.max(0, .725 - a, a - 1.49) / .12, (y - crease) / .009);
  return Math.min(inlet, slit);
}

function nose(p, angle) {
  const d = nostril(angle, p.y);
  const depth = .023 - .016 * smooth(abs(p.z), .083, .121);
  const recess = depth * (1 - smooth(d, .25, 1.2)) - .0035 * bell((d - 1.32) / .43, 0);
  p.x -= cos(angle) * recess;
  p.z -= Math.sin(angle) * recess;
  // The center furrow continues into the split between the whisker pads.
  p.x -= .005 * bell(p.z / .011, (p.y + .203) / .049);
  return p;
}

function whiskerRoot(x, angle) {
  const i = skull.findIndex(row => row[0] >= x);
  const a = skull[i - 1];
  const b = skull[i];
  const t = (x - a[0]) / (b[0] - a[0]);
  const lerp = k => a[k] + t * (b[k] - a[k]);
  return sculpt(V(x, lerp(1) + lerp(2) * cos(angle), lerp(3) * Math.sin(angle)), angle);
}

export function wolfHead(rig, {shape, oval, whisker, batch, random, light, companion}) {
  const {head, jaw} = rig;
  batch(head).mask = 3;
  batch(jaw).mask = 4;
  function muzzle(p, n) {
    const cheek = smooth(abs(p.z), .09, .26) * (1 - smooth(p.y, -.092, .06));
    const blaze = smooth(p.x, .33, .52) * (1 - smooth(p.y, -.19, -.041));
    return .259 + .56 * Math.max(cheek, blaze) + .11 * n.y;
  }
  const cheekFur = p => {
    const beard = bell((p.x - .02) / .2, (p.y + .14) / .21);
    const pad = .013 * bell((p.x - .724) / .12, (p.y + .287) / .072);
    return .008 + pad + (.057 + .121 * beard) * (1 - smooth(p.x, -.03, .279));
  };
  shape(head, skull, muzzle, {sculpt, fur: cheekFur, density: 3.4, tilt: -.66, detail: true});

  // Fit the chin and lower lip in the closed pose, then express them in
  // hinge space. The upper lip stays on the maxilla through the howl.
  const hinge = rows => crossSections(rows).map(([x, y, h, w]) => [x - .01, y + .157 - restingJaw * (x - .01) - jowl(x), h, w]);
  shape(jaw, hinge([[-.248, -.186, -.215, .041], [-.081, -.163, -.405, .264],
    [.125, -.188, -.439, .267], [.227, -.195, -.402, .228], [.311, -.211, -.386, .19],
    [.393, -.229, -.389, .163], [.501, -.27, -.399, .143], [.605, -.309, -.401, .13],
    [.675, -.297, -.391, .122], [.734, -.274, -.369, .102], [.773, -.266, -.342, .068],
    [.802, -.289, -.296, .011]]), .77,
    {fur: p => .029 + .072 * (1 - smooth(p.x, .02, .29)), tilt: -.78, density: 2.2});
  const lip = [[.251, -.278, .005, .155], [.304, -.293, .013, .173], [.369, -.301, .016, .165],
    [.443, -.322, .014, .156], [.507, -.339, .014, .145], [.606, -.351, .016, .142],
    [.675, -.342, .015, .136], [.728, -.322, .012, .116], [.773, -.298, .011, .077], [.80, -.282, .005, .032]];
  shape(head, lip.map(([x, y, h, w]) => [x, y - .001 - jowl(x), h * .51, w * .78]), .046, {kind: 1});
  shape(jaw, lip.map(([x, y, h, w]) => [x - .02, y + .188 - restingJaw * x - jowl(x), h * .66, w * .76]), .042, {kind: 1});
  if (!companion) {
    shape(jaw, hinge([[.19, -.201, -.255, .081], [.422, -.227, -.284, .093],
      [.579, -.271, -.312, .076], [.686, -.272, -.312, .062], [.72, -.28, -.29, .024]]), .12, {kind: 9});
    for (const s of [-1, 1]) {
      shape(head, [[-.371, .62, .002, .004, .081 * s], [-.354, .625, .008, .008, .084 * s],
        [-.33, .63, .013, .012, .085 * s], [-.31, .632, .019, .015, .083 * s]], .45, {axis: true, kind: 1});
    }
  }

  // Horizontal sections let the nostrils wrap onto the sides. The top
  // plane slopes back into the bridge and the base tucks under the pads.
  shape(head, [[-.248, .821, .005, .009], [-.234, .816, .031, .053], [-.218, .811, .049, .082],
    [-.2, .806, .067, .111], [-.189, .804, .076, .12], [-.178, .802, .084, .124],
    [-.166, .8, .091, .125], [-.151, .798, .097, .126], [-.135, .794, .101, .125],
    [-.116, .791, .099, .118], [-.099, .784, .093, .108], [-.085, .775, .081, .093],
    [-.075, .768, .065, .072], [-.069, .75, .034, .04], [-.067, .73, .005, .003]],
    (p, n, t, a) => .008 + (.099 + .04 * Math.max(0, n.y)) * smooth(nostril(a, p.y), .69, 1.27),
    {kind: 6, axis: true, detail: true, sculpt: nose});

  for (const {ear, s} of rig.ears) {
    Object.assign(batch(ear), {mask: 5, side: s});
    shape(ear, [[-.096, -.014, .087, .148, 0], [.03, -.011, .139, .184, .022 * s],
      [.136, -.027, .118, .178, .046 * s], [.224, -.043, .095, .154, .055 * s],
      [.338, -.063, .082, .122, .059 * s], [.41, -.077, .064, .081, .054 * s],
      [.469, -.089, .026, .039, .048 * s], [.487, -.093, .003, .006, .046 * s]],
      (p, n) => .28 + .26 * smooth(n.x, .34, 1), {
        axis: true, detail: true,
        fur: p => .017 + .042 * (1 - smooth(p.y, .15, .4)), density: 3, sculpt: p => {
          const bowl = ((p.z - .046 * s) / .144) ** 2 + ((p.y - .208) / .219) ** 2;
          p.x -= .145 * Math.max(0, 1 - bowl) ** 1.35 * smooth(p.x, -.036, .026);
          return p;
        }
      });
    if (companion) {
      continue;
    }
    // Three staggered rows follow the rounded pad, with shorter whiskers
    // nearest the nose. The roots sit just below the fur.
    for (let j = 0; j < (light ? 6 : 12); j++) {
      const row = j % 3;
      const along = (Math.floor(j / 3) + .29 * row + .34 * random()) / (light ? 2.7 : 4.7);
      const angle = s * (1.69 + .19 * row + .086 * random());
      const {x, y, z} = whiskerRoot(.554 + .194 * along, angle);
      const reach = .236 - .086 * along + .04 * random();
      const drop = .042 - .052 * row + .03 * (random() - .5);
      oval(head, x, y, z, .0034, .0028, .0026, .214);
      const points = Array.from({length: 7}, (_, k) => {
        const t = k / 6;
        return V(x - reach * t * (.75 + .38 * t), y + drop * t + .093 * t * (1 - t), z + s * reach * t * (1.35 - .35 * t));
      });
      whisker(head, points, .00108, j % 4 === 0 ? .53 : .24 + .112 * random());
    }
    for (let j = 0; j < 5; j++) {
      const x = .214 + .049 * random();
      const y = .168 + random() * .041;
      whisker(head, [V(x, y, .259 * s), V(x - .014, y + .04, .317 * s), V(x - .064, y + .083, .36 * s)], .00094, .247);
    }
  }
  // Aim the first close-up at the natural eye when the coat is present.
  for (const eye of rig.eyes) {
    eye.focus = new T.Object3D();
    eye.focus.position.set(orbit.x, orbit.y, orbit.z * eye.s);
    head.add(eye.focus);
  }
}
