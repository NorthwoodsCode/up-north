// Ported from OLD site/lib/mechanics.js: the arcade course constants the pose helpers need (lanes, gateAt, duration, crossings,
// obstaclePose); the arcade itself (run scoring, weapons, howl calls) is not carried, and clamp comes from sim/util.js.
export const lanes = [0, -1, 0, 1, -1, 1, 0, 1, 0, -1, 1, -1, 0, 1, -1, 0];
export const gateAt = i => 3 + i * 2.8;
export const duration = gateAt(lanes.length - 1) + 3;
export const crossings = [
  {time: 7.25, action: 'duck', label: 'Fallen cedar'},
  {time: 15.6, action: 'jump', label: 'Creek'},
  {time: 23.95, action: 'duck', label: 'Fallen cedar'},
  {time: 35.2, action: 'jump', label: 'Pressure ridge'}
];

// How long a jump takes to come down, in simulation seconds; kept for obstaclePose, which the wolf's pose solver and the
// cinematic shots still call.
const fall = .45;

// Kept so the pose solver can lift and tuck the wolf over a crossing: a timed jump stretches its ascent to clear the obstacle,
// and an assisted jump keeps the current height through takeoff.
export function obstaclePose(run) {
  const c = crossings.find(c => Math.abs(c.time - run.time) < .68);
  const manual = c && c === run.stunt;
  const amount = c ? Math.max(0, 1 - ((run.time - c.time) / (manual ? .65 : .48)) ** 2) : 0;
  let jump = 0;
  if (run.time >= run.jumpAt && run.time < run.jumpPeak + fall) {
    const length = run.time < run.jumpPeak ? run.jumpPeak - run.jumpAt : fall;
    jump = Math.max(0, 1 - ((run.time - run.jumpPeak) / length) ** 2);
  }
  if (c?.action === 'jump' && (!manual || run.jumpAt >= c.time - .48)) {
    const assist = 1 - ((run.time - c.time) / .48) ** 2;
    jump = Math.max(jump, assist);
  }
  const duck = c?.action === 'duck' ? amount : 0;
  // Tuck under the low trunk even if the wolf was mid-bound on approach.
  return {jump: jump * (1 - duck), duck};
}
