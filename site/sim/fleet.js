// Ported from OLD site/lib/fleet.js: the one vehicle spec the game keeps, the snowmobile; metres in the vehicle frame,
// positive offsets toward the nose. Cut: the other twenty rows, the chassis helper, the float test and the sled row's action and colour
// fields (the shell names them) (D-11).
export const sledSpec = {
  label: 'Snowmobile',
  radius: .73,
  offsets: [-1, -.2, .6, 1.4],
  turn: 2.28,
  height: 1.05,
  track: .67,
  base: 1.5,
  tail: 1.7,
  eye: [0, 2, -.37],
  seat: .926
};

// Lifted drift and suspension code looks the spec up by the vehicle's type.
export const vehicles = {sled: sledSpec};
