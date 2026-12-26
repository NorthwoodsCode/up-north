// Ported from OLD site/lib/wolf.js: createWolf(), the joint hierarchy, mesh parts, pins, limbs and pose; nothing cut.
import * as T from '../../vendor/three.module.min.js';
import {amber, brass, carbon, copper, forge, iron, silver, steel, white} from './forge.js';
import {animateWolf, plateDelay} from './motion.js';

const sides = [-1, 1];
const tau = Math.PI * 2;
const slate = 0x384558;
const chrome = 0xb1c4cb;
export function createWolf(detail = true, lite = false, model = null, sculpt = null) {
  const root = new T.Group();
  root.name = 'Timber';
  const {joint, hull, tube, rim, cable, bulb, blade, assemble, trim} = forge(detail, lite, model, sculpt);
  const pins = [];
  const limbs = [];
  const tail = [];
  const plates = [];
  const ears = [];
  const eyes = [];
  const lights = [];
  function glow(node, x, y, z, r, delay, side = 0) {
    const anchor = joint(node, 'Light', x, y, z);
    lights.push({anchor, r, delay, side});
    return anchor;
  }
  function hub(node, r, side, delay, hero = false) {
    const face = side * r * .57;
    const disc = (radius, start, end, color, d = 0, n = detail ? 28 : 10) =>
    tube(node, color, [0, 0, side * r * start], [0, 0, side * r * end], radius * r, radius * r, d, n);
    disc(1, -.35, .25, iron);
    disc(.91, .25, .35, steel);
    disc(.86, .35, .42, carbon);
    disc(.68, .42, .51, copper);
    disc(.59, .51, .57, carbon);
    disc(.32, .57, .61, brass);
    disc(.22, .61, .65, amber, delay);
    if (hero) {
      glow(node, 0, 0, side * r * .67, r * .76, delay, side);
    }
    if (!detail) {
      return;
    }
    if (hero) {
      disc(.194, .65, .663, carbon, 0, 12);
      disc(.093, .663, .686, amber, delay, 6);
      rim(node, brass, [0, 0, side * r * .67], r * .141, r * .021);
      for (let j = 0; j < 12; j++) {
        const a = tau * j / 12;
        const polar = (k, phi, z) => [k * r * Math.sin(phi), k * r * Math.cos(phi), z * r * side];
        tube(node, j % 2 ? copper : steel, polar(.319, a, .613), polar(.224, a + .15, .622), .006, .004, 0, 5);
      }
    }
    rim(node, silver, [0, 0, side * r * .35], r * .94, r * .026);
    rim(node, amber, [0, 0, face], r * .477, r * .017, delay);
    rim(node, iron, [0, 0, face], r * .35, r * .033);
    if (hero && !lite) {
      for (let j = 0; j < 36; j++) {
        const a = tau * j / 36;
        const tooth = (k, b) => [k * r * Math.cos(b), k * r * Math.sin(b), .515 * r * side];
        tube(node, j % 3 ? slate : brass, tooth(.71, a), tooth(.536, a + .067), .012, .007, 0, 5);
      }
    }
    const count = hero ? 16 : 6;
    for (let j = 0; j < count; j++) {
      const a = tau * j / count;
      const x = r * .785 * Math.cos(a);
      const y = r * .785 * Math.sin(a);
      tube(node, j % 2 ? copper : silver, [x, y, side * r * .41], [x, y, side * r * .46], r * .048, r * .048, 0, 6);
      if (hero) {
        rim(node, j % 3 ? brass : amber, [0, 0, side * r * .51], r * .625, r * .014, j % 3 ? 0 : delay, tau / count * .69, a);
      }
    }
  }
  const body = joint(root, 'Thorax', 0, 1.42, 0);
  // A tucked lumbar section rises to the withers. The rump tapers all
  // the way into the tail socket, including on the procedural fallback.
  hull(body, carbon, [[-1.28, .091, .054, .087], [-1.19, .096, .211, .203],
    [-1.04, .081, .339, .336], [-.83, .049, .386, .368], [-.61, .082, .326, .306],
    [-.39, .116, .273, .238], [-.12, .085, .328, .274], [.19, .014, .418, .34],
    [.43, -.011, .512, .388], [.68, .019, .572, .404], [.85, .087, .512, .376],
    [1.046, .181, .303, .232], [1.14, .203, .164, .111]], detail ? 22 : 12);
  // Separate swept shields retain the eight inspection pivots. Two banks
  // of small vanes break up the outline in a trailing three-quarter view.
  for (let i = 0; i < 8; i++) {
    const x = -.992 + i * .244;
    const bow = [.069, .138, .144, .179, .189, .23, .278, .319][i];
    const rad = [.287, .356, .316, .274, .305, .351, .396, .412][i];
    const delay = plateDelay(i);
    const plate = joint(body, 'Vertebra ' + i, x, bow, 0);
    plates.push({plate, bow});
    hull(plate, iron, [[-.413, .195, .023, rad * .12], [-.266, .179, .085, rad * .59],
      [-.116, .133, .144, rad * .93], [.024, .08, .184, rad], [.156, .056, .133, rad * .69]], detail ? 16 : 10);
    blade(plate, slate, [.134, .268, 0], [-.427, .326, 0], [0, 1, 0], rad * .47, .067);
    tube(plate, copper, [.013, .323, 0], [-.249, .358, 0], .019, .012);
    tube(plate, amber, [-.094, .354, 0], [-.232, .369, 0], .009, .006, delay);
    glow(plate, -.18, .37, 0, .038, delay);
    for (const s of sides) {
      const z = rad * s;
      // Behind the wolf the shoulder hubs disappear. Seat a pair of amber
      // vents along the trailing edge of every other shield for the chase.
      if (i % 2 === 0) {
        tube(plate, iron, [-.295, .273, .018 * s], [-.314, .337, .59 * z], .068, .052, 0, 8);
        tube(plate, brass, [-.341, .281, .035 * s], [-.364, .347, .59 * z], .039, .033, 0, 8);
        tube(plate, amber, [-.369, .291, .054 * s], [-.387, .353, .55 * z], .027, .023, delay, 8);
      }
      for (let j = 0; j < (detail ? 6 : 4); j++) {
        const t = (j + .6) / (detail ? 6 : 4);
        const angle = t * 1.82;
        const y = Math.cos(angle);
        const w = Math.sin(angle);
        const length = .36 + .064 * Math.sin(1.48 * j + i * 1.16) + .064 * (1 - t);
        blade(plate, [slate, steel, iron][(i + j) % 3], [.128, .052 + .249 * y, z * w * .82],
          [-length, .036 + .312 * y, z * w * 1.098], [.19, y, s * w], .088, .034);
      }
      blade(plate, slate, [.142, .058, z * .81], [-.302, -.248, z * .91], [0, -.13, s], .117, .042);
      if (!detail) {
        continue;
      }
      cable(plate, silver, [[.09, .119, z * .94], [-.018, .258, z * .71], [-.163, .323, z * .31]], .008);
      tube(plate, copper, [.065, .028, z * 1.015], [-.189, -.155, z * 1.03], .013);
      if (x > -.65 && x < .51) {
        const r = rad * .91;
        cable(body, slate, [[x, .17, r * s], [x + .02, -.075, s * (r + .051)], [x + .12, -.26, s * r], [x + .145, -.33, s * .076]], .065);
        cable(body, copper, [[x - .09, .18, s * r], [x - .092, -.103, s * r], [x + .05, -.29, s * r * .6]], .025);
      }
    }
  }
  // Curved, interlocking rib shields wrap the waist. The brass loom sits
  // behind them and remains visible through the expansion gaps.
  for (const s of sides) {
    for (let j = 0; j < (detail ? 10 : 6); j++) {
      const x = -.586 + j * (detail ? .115 : .196);
      const r = .288 + .101 * Math.sin((x + .32) * 2.9);
      const rib = [[x - .03, .228, s * r * .87], [x, .052, s * r * 1.16], [x + .046, -.159, s * r * 1.11],
        [x + .096, -.29, s * r * .86], [x + .129, -r, .046 * s]];
      cable(body, j % 2 ? slate : steel, rib, .04);
      if (detail) {
        cable(body, j % 3 ? iron : copper, rib.map(([x, y, z]) => [x + .032, y, z + .029 * s]), .012);
        tube(body, silver, [x, .045, s * r * 1.16], [x, .045, s * (r * 1.16 + .057)], .014, .014, 0, 6);
      }
    }
    for (let k = 0; k < (detail ? 4 : 1); k++) {
      const y = .025 - k * .056;
      cable(body, [brass, amber, iron, copper][k], [[-.94, y, .302 * s], [-.41, y + .067, .302 * s],
        [.03, y + .02, .392 * s], [.48, y - .036, .425 * s], [.76, y, .381 * s]], .013, k === 1 ? 1.82 : 0);
    }
  }
  const neck = joint(body, 'Cervical pivot', .76, .159, 0);
  hull(neck, iron, [[-.28, -.02, .35, .32], [.08, .094, .491, .42], [.52, .28, .443, .381], [.93, .417, .241, .23]]);
  // Stagger three ranks of pointed vanes around the collar.
  for (let row = 0; row < (detail ? 3 : 2); row++) {
    const n = detail ? 16 : 10;
    for (let i = 0; i < n; i++) {
      const a = (i + row * .5) * tau / n;
      const y = Math.cos(a);
      const z = Math.sin(a);
      const x = .36 + row * .234;
      blade(neck, [slate, iron, steel, slate][(i + row) % 4],
        [x, .5 * x + .315 * y, .323 * z],
        [x - .55 - .13 * y, .42 * x - .198 + y * (.70 - .061 * row), z * (.604 - .026 * row)],
        [-.28, y, z], .159 - row * .012, .077);
    }
  }
  // A second, fine coat breaks up the outline between the primary plates.
  let seed = 11;
  const noise = () => ((seed = seed * 16807 % 2147483647) / 2147483647);
  const hairs = [0x4a596e, 0x33435a, 0x536276, 0x283345, 0x63758b];
  const guard = (node, i, base, tip, out, width) => blade(node, hairs[i % 5], base, tip, out, width, .36 * width);
  for (let j = 0; j < (detail && !lite ? 157 : 28); j++) {
    const a = j * 2.4;
    const y = Math.cos(a);
    const z = Math.sin(a);
    const t = noise();
    const x = .23 + .714 * t;
    const d = .655 + .153 * noise() - .094 * t;
    guard(neck, j, [x, .5 * x + .402 * y, .408 * z],
      [x - .398 - .255 * noise() - .12 * y, .44 * x - .21 + d * y, z * (d - .042) + .095 * (noise() - .5)],
      [-.39, y, z], .027 + noise() * .055);
  }
  const head = joint(neck, 'Skull', .81, .408, 0);
  hull(head, iron, [[-.384, -.014, .202, .269], [-.215, .012, .355, .353], [.04, .022, .375, .365],
    [.209, .025, .317, .307], [.43, -.042, .186, .222], [.766, -.109, .084, .133]], detail ? 20 : 10);
  hull(head, slate, [[.221, .065, .136, .232], [.35, .03, .132, .206], [.583, -.034, .10, .148], [.741, -.056, .069, .119]]);
  hull(head, carbon, [[.686, -.086, .085, .14], [.78, -.094, .107, .151], [.838, -.077, .075, .104]]);
  if (detail && !lite) {
    for (let i = 0; i < 67; i++) {
      const theta = (noise() - .5) * 4.55;
      const y = Math.cos(theta);
      const z = Math.sin(theta);
      const d = .405 + .106 * noise();
      guard(head, i, [.155 + noise() * .147, .042 + .195 * y, .255 * z],
        [-.16 - noise() * .36, y * d + .035, z * d], [.31, y, z], .022 + .034 * noise());
    }
  }
  const jaw = joint(head, 'Mandible', .01, -.157, 0);
  hull(jaw, iron, [[-.092, -.003, .115, .22], [.21, -.089, .089, .185], [.51, -.056, .087, .145], [.75, -.047, .053, .111]]);
  blade(head, steel, [.328, .17, 0], [-.44, .398, 0], [0, 1, 0], .12, .052);
  for (const s of sides) {
    for (let j = 0; j < 3; j++) {
      const y = -.097 + j * .012;
      cable(body, j === 1 ? amber : copper, [[-.988, .315 + y, .313 * s], [-.48, .286 + y, .351 * s],
        [-.074, .302 + y, .408 * s], [.462, .39 + y, .469 * s], [.806, .363 + y, .506 * s]], j === 1 ? .013 : .022, j === 1 ? 1.54 : 0);
    }
    const ear = joint(head, 'Pinna ' + s, -.141, .26, s * .202);
    ears.push({ear, s});
    blade(ear, slate, [0, -.052, 0], [-.072, .538, .119 * s], [1, .05, .13 * s], .21, .094);
    blade(ear, carbon, [.084, .009, .006 * s], [-.018, .462, .094 * s], [1, .05, .13 * s], .134, .047);
    if (detail) {
      // A recessed ear, narrow weather seals, and the slotted cheekbone.
      blade(ear, iron, [.049, .013, .148 * s], [-.062, .498, .127 * s], [0, .1, s], .048, .026);
      for (let i = 0; i < 5; i++) {
        const y = .18 - i * .07;
        const z = (.382 + .05 * Math.sin(i * .83)) * s;
        const x = -.085 + i * .021;
        blade(head, [steel, iron, slate][i % 3], [x + .08, y, z], [x - .366, y + .173 - .066 * i, z + .055 * s],
          [0, .25, s], .045, .023);
        tube(head, i % 2 ? brass : steel, [x, y, z], [x, y, z + s * .016], .016, .014, 0, 7);
      }
      blade(head, iron, [.51, .022, .184 * s], [.068, .32, .189 * s], [0, .9, s], .069, .045);
      blade(head, slate, [.276, .184, .131 * s], [-.279, .45, .177 * s], [.2, 1, s * .4], .091, .054);
      tube(ear, copper, [.118, .045, s * .009], [.045, .308, s * .062], .011, .006);
      tube(ear, amber, [.125, .051, s * .014], [.089, .186, s * .041], .006, .004, .82);
      // Nostrils are recessed behind a rounded lip.
      bulb(head, 0x08090b, [.834, -.061, .144 * s], [.043, .028, .018]);
      cable(head, 0x25282d, [[.789, -.055, .161 * s], [.812, -.026, .172 * s],
        [.841, -.029, .156 * s], [.859, -.061, .138 * s], [.846, -.077, .147 * s]], .009);
      cable(head, carbon, [[.711, -.163, .152 * s], [.56, -.171, .195 * s],
        [.398, -.159, .225 * s], [.244, -.147, .268 * s]], .009);
      for (let j = 0; j < 4; j++) {
        const x = .419 + j * .062;
        const z = (.232 - j * .013) * s;
        tube(head, iron, [x, -.075, z - s * .006], [x, -.075, z + s * .004], .012, .01, 0, 8);
        tube(head, brass, [x, -.075, z + s * .004], [x, -.075, z + s * .006], .005, .005, 0, 6);
      }
      // Braided conductors tucked into the recesses between the cheek vanes.
      for (const y of [.122, -.099]) {
        for (let strand = 0; strand < 3; strand++) {
          const wire = Array.from({length: 12}, (_, i) => {
            const t = i / 11;
            const a = strand * tau / 3 + t * tau * 2;
            return [.144 - t * .46, y + .061 * t + .006 * Math.sin(a),
              s * (.384 + .1 * t + .006 * Math.cos(a))];
          });
          cable(head, strand ? copper : brass, wire, .005);
        }
      }
      for (let k = 0; k < 5; k++) {
        const x = .282 + k * .086;
        const z = (.172 - k * .008) * s;
        tube(head, k === 4 ? chrome : steel, [x, -.185, z], [x - .016, -.205 - (k === 4 ? .062 : .022), z], .021, .004);
      }
      cable(jaw, steel, [[.192, -.12, .149 * s], [.45, -.099, .161 * s], [.715, -.073, .104 * s]], .013);
      for (let i = 0; i < 3; i++) {
        const x = .455 + i * .067;
        const z = (.204 - i * .012) * s;
        tube(head, carbon, [x, -.116, z], [x - .03, -.151, z], .012, .009);
      }
    }
    for (let k = 0; k < (detail ? 6 : 3); k++) {
      const u = k / (detail ? 5 : 2);
      blade(head, [iron, slate, steel][k % 3], [.141, .18 - u * .31, s * (.30 + .052 * Math.sin(u * Math.PI))],
        [-.46 + .125 * u, .30 - .665 * u, s * (.395 + .09 * Math.sin(u * Math.PI))], [0, .5 - u, s], .103, .053);
    }
    // A forward cant makes the two optics converge on the same subject.
    const socket = joint(head, 'Optics ' + s, .238, .064, .293 * s);
    socket.rotation.y = s * .71;
    socket.scale.set(.86, .61, .95);
    socket.rotation.z = -.145;
    // Two curved eyelids mask the edges of the aperture. The cornea
    // lives on an ellipsoid in front of the motorized diaphragm.
    for (const top of [-1, 1]) {
      const path = Array.from({length: 11}, (_, j) => {
        const x = j / 5 - 1;
        return [x * .132, .013 - .01 * x + top * (.015 + (1 - x * x) * (top > 0 ? .033 : .056)), s * (.081 - .014 * x * x)];
      });
      cable(socket, carbon, path, .01);
      cable(socket, top > 0 ? slate : steel, path.map(([x, y, z]) => [x, y + top * .029, z - .01 * s]), .024);
    }
    // Only WebGL can refract the iris through the front lens. In Canvas
    // leave the aperture visible and light the recessed brass rings directly.
    if (detail) {
      bulb(socket, 0x493321, [0, 0, .057 * s], [.103, .095, .035], .143);
    }
    const casing = (color, z, r, r2, d = 0) => tube(socket, color, [0, 0, (z - .025) * s], [0, 0, z * s], r, r2, d, detail ? 40 : 12);
    casing(carbon, .018, .138, .128);
    casing(steel, .035, .129, .118);
    casing(carbon, .043, .114, .105);
    casing(copper, .049, .094, .094);
    casing(detail ? 0xa2440c : amber, .055, .084, .084, .14);
    if (!detail) {
      rim(socket, brass, [0, 0, .058 * s], .076, .006, .14);
    }
    const iris = joint(socket, 'Aperture ' + s, 0, 0, .061 * s);
    tube(iris, carbon, [0, 0, -.003], [0, 0, .003], .047, .047, 0, detail ? 24 : 10);
    const optic = glow(socket, 0, 0, s * .093, .105, .14, s);
    eyes.push({iris, s, optic, socket});
    if (s === -1) {
      pins.push(joint(head, 'Optical sensor', .285, .072, .381));
    }
    if (!detail) {
      rim(iris, white, [0, 0, s * .005], .046, .003, .18);
    }
    if (detail) {
      rim(socket, silver, [0, 0, .046 * s], .112, .006);
      rim(socket, brass, [0, 0, .059 * s], .073, .002);
      rim(socket, brass, [0, 0, .054 * s], .093, .003);
      rim(iris, white, [0, 0, s * .005], .046, .002, .18);
      rim(socket, amber, [0, 0, .058 * s], .063, .001, .152);
      for (let j = 0; j < 12; j++) {
        const a = j * tau / 12;
        const xy = (r, theta, depth) => [r * Math.cos(theta), r * Math.sin(theta), depth * s];
        tube(socket, j % 2 ? silver : iron, xy(.103, a, .044), xy(.103, a, .052), .0055, .005, 0, 6);
        tube(socket, copper, xy(.081, a, .056), xy(.033, a + .44 * s, .056), .003, .002);
        for (let k = 1; k < 5; k++) {
          const b = a + k * tau / 60;
          tube(socket, k % 2 ? amber : brass, xy(.066, b, .056), xy(.042, b + .239 * s, .056), .0008, .0003, k % 2 ? .19 : 0, 5);
        }
        blade(iris, iron, xy(.041, a, .003), xy(.015, a + .55 * s, .004), [0, 0, s], .012, .002);
      }
      bulb(socket, white, [.023, .026, .091 * s], [.005, .003, .002], .21);
      bulb(socket, white, [.037, .016, .091 * s], [.002, .002, .001], .21);
      cable(head, copper, [[-.26, -.079, .424 * s], [-.012, -.056, .383 * s], [.151, .008, .336 * s]], .014);
    }
    if (detail && !lite) {
      // Ragged cheek and brow ridges sweep away from the lens.
      for (let j = 0; j < 39; j++) {
        const t = noise();
        const x = .161 - noise() * .131;
        guard(head, j, [x, .116 - t * .27, s * (.302 + .056 * Math.sin(t * Math.PI))],
          [x - .268 - noise() * .323, .24 - .556 * t + .117 * noise(), s * (.423 + .113 * noise())],
          [.25, .4 - t, s], .024 + .039 * noise());
      }
      for (let j = 0; j < 16; j++) {
        const t = noise();
        guard(head, j, [.41, .107 + t * .049, s * (.194 - .055 * t)],
          [-.12 - .27 * noise(), .309 + .141 * t, s * (.441 - .233 * t)], [.27, .75, s], .017 + .034 * noise());
      }
    }
    blade(head, steel, [.405, .126, .214 * s], [-.26, .342, .399 * s], [.15, .79, .72 * s], .107, .064);
    blade(head, slate, [.39, .088, .232 * s], [-.14, .25, .424 * s], [.23, .58, s], .066, .035);
    blade(head, iron, [.352, -.026, .242 * s], [-.186, -.16, .478 * s], [.1, -.21, s], .065, .037);
  }
  let chain = body;
  for (let i = 0; i < 7; i++) {
    const node = joint(chain, 'Tail ' + i, i ? -.214 : -1.06, i ? 0 : .199, 0);
    tail.push(node);
    chain = node;
    const r = [.157, .164, .176, .192, .164, .105, .048][i];
    hull(node, iron, [[-.37, .026, .5 * r, .45 * r], [-.185, 0, r, r * .86], [.046, 0, r * .87, r * .86]], 8);
    if (i === 6) {
      blade(node, steel, [-.12, 0, 0], [-.62, 0, 0], [0, 1, 0], .072, .069);
    }
    const count = detail ? 7 : 4;
    for (let k = 0; k < count; k++) {
      const angle = (k + i * .5) * tau / count;
      const y = Math.cos(angle);
      const z = Math.sin(angle);
      const reach = i === 6 ? .403 : .397 + .041 * y + .075 * Math.cos(k * 1.33 + i);
      blade(node, [slate, iron, steel][(i + k) % 3], [0, r * .69 * y, r * .68 * z],
        [-reach, .01 + r * y * (i > 4 ? .87 : 1.334), r * z * (i > 4 ? .74 : 1.19)], [0, y, z], r * .63, r * .298);
    }
    for (let k = 0; k < (detail && !lite ? 28 : 6); k++) {
      const a = k * 2.4 + i;
      const y = Math.cos(a);
      const z = Math.sin(a);
      const length = .24 + .217 * noise();
      const d = r * (1.24 + .38 * noise()) * (i > 4 ? .55 : 1);
      guard(node, k, [0, r * y, r * z], [-length, d * y, d * z], [0, y, z], r * (.11 + .23 * noise()));
    }
    if (detail) {
      tube(node, amber, [-.04, r * 1.09, 0], [-.234, r * 1.37, 0], .011, .006, 2.71 + i * .083);
    }
  }
  for (const front of [true, false]) {
    for (const s of sides) {
      const prefix = (front ? 'Fore' : 'Hind') + s + ' ';
      const upper = joint(body, prefix + 'motor', front ? .779 : -.835, front ? .015 : .033, s * (front ? .357 : .319));
      const knee = joint(upper, prefix + 'knee', 0, -.64, 0);
      const hock = joint(knee, prefix + 'ankle', 0, -.59, 0);
      const foot = joint(hock, prefix + 'paw', 0, -.316, 0);
      const delay = front ? 1.33 : 2.65;
      hub(upper, front ? .335 : .318, s, delay, true);
      if (detail) {
        for (let j = 0; j < (lite ? 4 : 23); j++) {
          const a = -1.7 + 2.94 * noise();
          const x = Math.sin(a);
          const y = Math.cos(a);
          guard(upper, j, [x * .22, y * .218, .132 * s], [x * .41 - .208 * noise(), y * .38 + .089 * noise(), .174 * s],
            [x, y, s], .027 + noise() * .046);
        }
        for (let i = 0; i < 4; i++) {
          const a = -1.23 + i * .48;
          const x = .258 * Math.sin(a);
          const y = .263 * Math.cos(a);
          blade(upper, i % 2 ? iron : slate, [x + .08, y, s * .116], [x - .213, y + .27, s * .141],
            [Math.sin(a), Math.cos(a), s], .103, .041);
        }
        // Longer overlapping feathers around the shoulder and thigh.
        for (let k = 0; k < 9; k++) {
          const angle = .31 + k * .208;
          const x = -Math.sin(angle);
          const y = Math.cos(angle);
          blade(upper, [steel, slate, iron][k % 3], [-.159 + .061 * y, .155 * y, .135 * s],
            [x * (.41 + noise() * .072) - .052, .389 * y - .039, (.105 + noise() * .062) * s],
            [x, y, .82 * s], .067, .035);
        }
        blade(upper, iron, [-.123, -.157, s * .091], [-.227, -.48, s * .063], [-.67, -.32, s], .088, .062);
      }
      tube(upper, iron, [0, -.09, 0], [0, -.59, 0], front ? .158 : .211, .108);
      tube(upper, silver, [.102, -.109, s * .109], [.082, -.56, s * .074], .073, .041);
      blade(upper, steel, [-.079, -.228, s * .135], [-.09, -.605, s * .086], [0, 0, s], .161, .063);
      blade(upper, slate, [.11, -.22, s * .137], [-.055, -.497, s * .15], [0, 0, s], .108, .048);
      tube(upper, amber, [-.099, -.212, s * .174], [-.079, -.479, s * .157], .013, .008, delay + .15);
      if (detail) {
        for (let j = 0; j < 3; j++) {
          const sign = front ? 1 : -1;
          const offset = sign * (.25 - .08 * j);
          blade(upper, j % 2 ? steel : iron, [offset, .146 + j * .067, s * .124],
            [offset - .354, .328 + j * .041, s * .164], [.031, .5, s], .103, .046);
        }
        cable(upper, copper, [[-.24, -.12, .06 * s], [-.197, -.36, .12 * s], [-.087, -.564, .081 * s]], .021);
      }
      hub(knee, .135, s, delay + .24);
      tube(knee, carbon, [0, 0, 0], [0, -.59, 0], .098, .055);
      tube(knee, silver, [.037, -.079, s * .075], [.022, -.519, s * .048], .037, .028);
      tube(knee, copper, [.037, -.079, s * .075], [.029, -.312, s * .069], .054, .047);
      tube(knee, steel, [-.061, -.076, s * .06], [-.05, -.539, s * .044], .042, .035);
      if (detail) {
        for (let j = 0; j < 5; j++) {
          const y = -.118 - j * .039;
          tube(knee, iron, [.036, y, s * .074], [.036, y - .016, s * .074], .056);
        }
        cable(knee, brass, [[-.107, -.02, 0], [-.152, -.256, s * .007], [-.066, -.563, 0]], .013);
      }
      hub(hock, .096, s, delay + .33);
      tube(hock, steel, [0, -.01, 0], [0, -.32, 0], .065, .086);
      if (!front) {
        tube(hock, copper, [0, -.096, 0], [0, -.218, 0], .093, .099, 0, 10);
        tube(hock, amber, [0, -.128, 0], [0, -.177, 0], .097, .101, delay + .33, 10);
      }
      blade(hock, iron, [.02, -.08, s * .044], [.065, -.319, s * .096], [0, 0, s], .086, .046);
      hull(foot, iron, [[-.103, -.014, .069, .111], [.047, .014, .113, .134], [.213, -.026, .058, .137]], 8);
      for (let j = -1; j <= 1; j++) {
        if (detail) {
          bulb(foot, slate, [.194, -.041, j * .086], [.094, .065, .051]);
        }
        tube(foot, silver, [.169, -.033, j * .086], [.311 - Math.abs(j) * .02, -.094, j * .096], .052, .005, 0, 7);
      }
      limbs.push({upper, knee, hock, foot, front, s});
    }
  }
  pins.push(joint(head, 'Control core', -.14, .38, .22), joint(limbs[1].upper, 'Shoulder', 0, 0, .192),
    joint(body, 'Spinal link', -.2, .52, 0), joint(body, 'Armor', -.92, .31, .33),
    joint(limbs[1].knee, 'Foreleg', 0, 0, .12), joint(limbs[3].knee, 'Hindleg', 0, 0, .12));
  const breath = joint(jaw, 'Exhaust', .752, -.056, 0);
  if (!sculpt && (detail || !lite)) {
    fitArmor(trim, head, eyes, ears, limbs);
  }
  for (const eye of eyes) {
    eye.aperture = eye.socket.scale.y;
    eye.angle = eye.socket.rotation.z;
  }
  const finish = assemble();
  const rig = {root, body, neck, head, jaw, limbs, plates, eyes, ears, tail, lights, pins, breath, finish, power: finish.power};
  rig.pose = (...args) => animateWolf(rig, ...args);
  rig.pose(0);
  return rig;
}

// Brushed cheek plates pick out the pale markings of a wolf's mask.
// All parts live in their moving joint's local space, including the
// amber inlays on the backs of the ears seen from the chase camera.
function fitArmor({tube, blade, hull}, head, eyes, ears, limbs) {
  const frost = 0xb7ccda;
  const pewter = 0x8198af;
  for (const {socket, s} of eyes) {
    socket.position.set(.251, .064, .304 * s);
    socket.scale.set(1.03, .79, 1);
    socket.rotation.z = -.17;
    const out = [.19, .08, s];
    hull(head, frost, [[-.195, .286, .009, .045, .463 * s], [.079, .22, .032, .075, .431 * s],
      [.226, .165, .028, .073, .38 * s], [.36, .115, .013, .045, .26 * s]], 6);
    blade(head, pewter, [.302, -.021, .331 * s], [-.30, -.146, .54 * s], out, .086, .047);
    blade(head, frost, [.264, -.057, .337 * s], [-.26, -.232, .505 * s], out, .081, .05);
    blade(head, steel, [.149, -.106, .319 * s], [-.137, -.341, .409 * s], out, .064, .028);
    // A recessed orange slit under the lens, framed by a dark gasket.
    tube(head, carbon, [.192, -.022, .398 * s], [-.079, -.061, .495 * s], .022, .014, 0, 7);
    tube(head, amber, [.189, -.023, .415 * s], [-.078, -.061, .506 * s], .012, .004, .79, 7);
    hull(head, frost, [[.30, -.08, .027, .079, .251 * s], [.42, -.102, .057, .078, .214 * s],
      [.56, -.115, .05, .068, .18 * s], [.73, -.132, .016, .045, .141 * s]], 8);
    tube(head, carbon, [.415, -.154, .253 * s], [.717, -.17, .172 * s], .013, .007, 0, 6);
  }
  for (const {ear, s} of ears) {
    ear.scale.y = 1.12;
    blade(ear, pewter, [-.065, .029, .12 * s], [-.08, .509, .125 * s], [-.6, .04, s], .054, .026);
    tube(ear, carbon, [-.097, .088, .04 * s], [-.107, .393, .085 * s], .04, .02, 0, 7);
    tube(ear, amber, [-.127, .114, .046 * s], [-.124, .379, .084 * s], .018, .007, .86, 7);
  }
  for (const {upper, front, s} of limbs) {
    // Tapered caps frame the exposed axle.
    const delay = front ? 1.33 : 2.65;
    for (let k = 0; k < 3; k++) {
      const a = .23 + k * .49;
      const u = Math.sin(a);
      const v = Math.cos(a);
      const point = (r, z) => [-r * u, r * v, z * s];
      blade(upper, k === 0 ? pewter : steel, point(.296, .177),
        [-.525 * u - .102, .49 * v, .234 * s], [-u, v, s], .097, .047);
      tube(upper, brass, point(.318, .198), point(.417, .245), .021, .009, 0, 6);
      tube(upper, amber, point(.327, .218), point(.405, .252), .012, .007, delay, 6);
    }
    // Twin cutouts remain visible from behind the haunch.
    if (!front) {
      for (const y of [.043, -.048]) {
        tube(upper, carbon, [-.36, y, .046 * s], [-.304, y + .043, .201 * s], .041, .036, 0, 7);
        tube(upper, amber, [-.397, y, .046 * s], [-.336, y + .043, .201 * s], .02, .016, delay, 7);
      }
    }
  }
}
