// Owns the first-act thin ice laid out at M2a (D-60): zones that subtract a dip in centimetres from the open-ice value: the pond
// centre between spawn and the ice hollow, the weak patch, the lake-core field and the dark lead.
// Every zone centre is open water in region.shoreDistance (tests/ice-thickness.test.js asserts it). Cut: OLD's relay-stabilised ice.
import {clamp} from '../sim/util.js';

const core = {x: 9, z: -158};
const ringRadius = 22;
const ringCount = 6;

const smoothstep = t => clamp(t, 0, 1) ** 2 * (3 - 2 * clamp(t, 0, 1));

// Six shallow dips around the relay core: an approach from the east shore meets a dip of about 4 cm, never more than 6.
const ring = Array.from({length: ringCount}, (_, index) => {
  const angle = index / ringCount * 2 * Math.PI;
  return {
    x: Math.round(core.x + ringRadius * Math.cos(angle)),
    z: Math.round(core.z + ringRadius * Math.sin(angle)),
    r: 14,
    dip: 4,
    name: 'lake-core field'
  };
});

export const thinIceZones = [
  // Step 3 of the first act: the straight line across the pond from spawn to the ice hollow is dark; its rim is thick.
  {x: 0, z: 1, r: 9, dip: 15, name: 'pond centre'},
  {x: -63, z: -99, r: 8, dip: 40, name: 'weak patch'},
  ...ring,
  // The dark lead lies on the pond side, across the line from the ice hollow to the core.
  {x: 9, z: -112, r: 10, dip: 7, name: 'dark lead'}
];

export function dipAt(x, z) {
  let dip = 0;
  for (const zone of thinIceZones) {
    const distance = Math.hypot(zone.x - x, zone.z - z);
    if (distance < zone.r) {
      dip += zone.dip * (1 - smoothstep(distance / zone.r));
    }
  }
  return dip;
}
