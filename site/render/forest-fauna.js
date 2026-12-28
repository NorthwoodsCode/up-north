// Ported from OLD site/lib/forest-fauna.js: kept forestAnimal whole (woodpecker, chickadee, turkey, grouse, squirrel, otter, dog-like
// ledge animal), dropped nothing; import re-pointed to ../sim/habitats.js and reformatted.
// Metres in animal space, +X forward. Both renderers share the same poses, including the beak strike, lifted muzzle, wing beats and
// tucked otter paws. forestAnimal(p, t, still, oval, link) draws one animal through the caller's oval and link primitives.
import {birch, cedar, hardwood, feeder, farm, crag, bog} from '../sim/habitats.js';

const {sin, cos} = Math;
const ink = 0x19191d;
const ivory = 0xeee2c6;
const clay = 0x8c5437;
const scarlet = 0xc93522;
const umber = 0x47352d;

export function forestAnimal(p, t, still, oval, link) {
  const beat = still ? 0 : sin(p.phase);
  const name = p.species;
  function eyes(x, y, z, r) {
    for (const side of [-1, 1]) {
      oval(x, y, z * side, r, r, r, 0x08080b);
      oval(x + r * .45, y + r * .44, (z + r * .56) * side, r * .29, r * .29, r * .29, ivory);
    }
  }
  if (name === birch.animal) {
    const strike = still ? 0 : p.peck || 0;
    const x = .018 + .092 * strike;
    oval(-.024, .22, 0, .102, .21, .096, ink, -.32);
    link([-.044, .19, 0], [.12, -.09, 0], .052, ink, true);
    oval(x, .411, 0, .103, .092, .092, ink);
    link([x + .062, .428, 0], [x + .18, .41, 0], .029, 0xc3b089, true);
    oval(x - .019, .482, 0, .092, .048, .092, scarlet, .04);
    link([x + .025, .483, 0], [x - .152, .554, 0], .068, scarlet, true);
    for (const side of [-1, 1]) {
      oval(-.057, .226, .066 * side, .078, .171, .05, 0x2c2d36, -.12);
      link([.07, .164, 0], [.157, .118, .063 * side], .016, umber);
      link([.02, .273, .08 * side], [x - .029, .378, .081 * side], .02, ivory);
      oval(x + .013, .381, .082 * side, .074, .015, .012, ivory, .19);
    }
    eyes(x + .04, .436, .082, .015);
    if (!still && p.peck) {
      for (let i = 0; i < 8; i++) {
        const f = (t * 2.9 + i * .125) % 1;
        oval(.16 - f * .24, .42 - f * f * .81, sin(i * 9) * f * .25, .013, .023, .009, 0xf2c37a, f * 8);
      }
    }
  } else if (name === feeder.animal) {
    const flap = beat * (p.wing || 0);
    oval(0, .099, 0, .119, .081, .079, 0xb68b63);
    oval(.041, .087, 0, .088, .071, .078, ivory);
    oval(.082, .168, 0, .075, .071, .071, ink);
    for (const side of [-1, 1]) {
      oval(.081, .157, .058 * side, .055, .027, .02, ivory, .2);
      link([.01, .127, .06 * side], [-.099, .114 + flap * .16, (.099 + (p.wing || 0) * .089) * side], .052, 0x53616e);
      link([0, .06, .029 * side], [.025, .002, .029 * side], .009, ink);
    }
    link([-.067, .111, 0], [-.225, .137, 0], .035, 0x353742, true);
    link([.14, .183, 0], [.195, .169, 0], .018, ink, true);
    eyes(.11, .189, .059, .012);
  } else if (name === farm.animal || name === hardwood.animal) {
    const turkey = name === farm.animal;
    const fly = !!p.flight;
    const y = turkey ? .51 + .019 * beat : p.buried ? .08 : .218;
    const skin = turkey ? 0x3c3431 : 0x996138;
    const wing = turkey ? 0x5e4435 : 0x71472e;
    const k = turkey ? 1 : .61;
    for (const side of [-1, 1]) {
      if (fly) {
        link([0, y, .05 * side], [-.047, y + .37 * beat, .57 * side], .095, wing, true);
      }
      const step = turkey ? .115 * beat * side : 0;
      link([0, y, .075 * side], [step, .04, .075 * side], .025, clay);
      link([step - .04, .037, .075 * side], [step + .112, .025, .075 * side], .022, umber);
    }
    const fan = turkey && p.index % 3 === 0;
    for (let i = -6; i <= 6; i++) {
      const a = i * .19;
      const reach = fan ? .59 : k * .33;
      const back = -(fan ? .47 : .33 * k + reach * cos(a * .45));
      const tip = [back, y + (fan ? reach * cos(a) : reach * .31), reach * sin(a) * (fan ? 1 : .53)];
      link([-.18 * k, y, 0], tip, k * .084, ink);
      oval(...tip, .062 * k, .061 * k, .06 * k, clay);
    }
    oval(0, y, 0, .43 * k, .275 * k, .253 * k, skin);
    for (const side of [-1, 1]) {
      oval(-.053 * k, y, .19 * k * side, .346 * k, .187 * k, .092 * k, wing, .14);
      for (let i = 0; i < 5; i++) {
        oval((-.27 + i * .071) * k, y - .043 * k, (.256 - .012 * Math.abs(i - 2)) * k * side, .018 * k, .098 * k, .024 * k, 0xb09066, -.5);
      }
    }
    const h = y + k * (turkey ? .5 + .083 * beat : .26);
    const x = k * .415;
    link([.23 * k, y, 0], [x, h, 0], .112 * k, turkey ? 0x763739 : ink);
    oval(x, h, 0, .122 * k, .127 * k, .111 * k, turkey ? 0x66869a : wing);
    if (turkey) {
      oval(x + .07, h - .139, 0, .051, .14, .053, scarlet, .1);
    } else {
      oval(x - .04, h + .101, 0, .09, .054, .065, clay, -.4);
    }
    link([x + .077 * k, h, 0], [x + .23 * k, h - .046 * k, 0], .049 * k, 0xd2a659, true);
    eyes(x + .063 * k, h + .029 * k, .091 * k, .023 * k);
  } else if (name === cedar.animal) {
    oval(-.02, .283, 0, .256, .326, .224, umber);
    link([-.081, .17, 0], [-.27, -.04, 0], .093, umber);
    for (let i = 0; i < 33; i++) {
      const a = i * 2.4;
      const h = .12 + .38 * i / 33;
      const x = -.135 - .064 * cos(a);
      const z = .173 * sin(a);
      link([x + .065, h, z * .6], [x - .12, h - .106, z * 1.32], .019, i % 3 ? 0xc9b18b : 0x837567, true);
    }
    oval(.102, .54, 0, .146, .137, .137, 0x332d2b);
    oval(.221, .528, 0, .049, .042, .073, ink);
    eyes(.19, .571, .089, .017);
    for (const side of [-1, 1]) {
      for (const y of [.076, .35]) {
        link([.05, y, .14 * side], [.258, y + .051 * beat * side, .103 * side], .055, umber);
      }
    }
  } else {
    const dog = name === crag.animal;
    const otter = name === bog.animal;
    const slide = !!p.slide;
    const skin = dog ? 0xa18364 : otter ? 0x593726 : 0x352727;
    const y = dog ? .565 : slide ? .14 : otter ? .235 : .294;
    const call = p.call || 0;
    const h = y + (dog ? .278 + .19 * call : .135);
    const x = dog ? .45 - .113 * call : .403;
    oval(0, y, 0, .442, dog ? .205 : .156, dog ? .157 : .136, skin);
    oval(-.03, y + .071, 0, .354, dog ? .155 : .111, .129, dog ? 0x66554b : umber);
    link([.231, y, 0], [x, h, 0], dog ? .161 : .12, skin);
    link([.291, y - .093, 0], [x + .062, h - .07, 0], .093, dog || otter ? 0xc6a887 : 0x80563a);
    oval(x, h, 0, .157, .14, .142, skin);
    const angle = call * 1.25 - .16;
    const n = dog ? .268 : .187;
    link([x + .036, h, 0], [x + n * cos(angle), h + n * sin(angle), 0], .086, otter ? 0xbc9577 : skin, true);
    oval(x + n * cos(angle), h + n * sin(angle), 0, .046, .037, .054, ink);
    eyes(x + .094, h + .043, .102, .022);
    for (const side of [-1, 1]) {
      if (dog) {
        link([x - .058, h + .067, side * .084], [x - .104, h + .292, side * .12], .065, umber, true);
      } else {
        oval(x - .072, h + .089, side * .091, .047, .052, .041, skin);
      }
      for (const end of [-1, 1]) {
        const foot = end * .259 + (dog ? 0 : slide ? -.107 : side * end * .089 * beat);
        link([end * .25, y, side * .082], [foot, .049, side * .083], dog ? .053 : .046, skin);
        oval(foot + .036, .043, side * .081, .086, .044, .056, umber);
      }
    }
    const sway = sin(t * 3) * .14;
    link([-.3, y, 0], [-.67, y * .64, sway * .5], .102, skin);
    link([-.61, y * .65, sway * .44], [-1, .105, sway], otter ? .082 : .104, dog ? umber : skin, true);
  }
}
