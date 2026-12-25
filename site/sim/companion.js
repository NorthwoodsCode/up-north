// Owns the companion subsystem (D-14), the white wolf: still, follow, refuse, notice and scout modes over OLD's breadcrumb follow.
// Ported from OLD site/lib/roam.js track, approach, accompany and follow: the crumb trail, the stride rule, the snap and the detour route.
// Cut: the pack commands (Stay, Track, Assist), the generator plate, the deer watching, the stage numbers and the backwater slowdown.
// Changed from OLD: she stops at two crumbs (OLD: three), does not move while the walker is within 1.4 m, drops crumbs without lift,
// does not smooth the load, and snaps to one of the last five crumbs (OLD: the first).
// The notice and scout triggers and the laying of scent arrive with section 3.1 steps 8 to 10 at M4a; here they are called directly.
import {pace, ice, companion as tuning} from '../content/tuning.js';
import {inBounds, prison, distance} from './region.js';
import {clamp} from './util.js';
import {clearStep, route, scentTrail} from './navigation.js';
import {collide} from './walker.js';
import {thickness, onIce} from './ice-thickness.js';

const {atan2, cos, exp, hypot, max, min, sin, PI} = Math;

export const companionModes = ['still', 'follow', 'refuse', 'notice', 'scout'];

const crumbSpacing = .62;
const crumbReach = .65;
const huggingDistance = 1.4;
const maxCrumbs = 160;
const keptOnSnap = 5;
const crumbsToStop = 2; // OLD stopped at three crumbs, which left her 3.2 m behind a standing walker; two keeps her inside 3 m
const resumeEvery = .4;
const sampleEvery = 1;

const ease = t => {
  const clamped = clamp(t, 0, 1);
  return clamped * clamped * (3 - 2 * clamped);
};

// OLD's track: smooth the pace, the stride phase and the heading toward the way she moved, or toward the given face.
function track(p, x, z, dt, face) {
  const dx = p.x - x;
  const dz = p.z - z;
  const moved = hypot(dx, dz);
  if (!(dt > 0)) {
    return;
  }
  const change = moved / dt - p.pace;
  p.pace += change * (1 - exp(-dt * 13));
  p.stride += moved;
  p.phase += moved * 2 * PI / (2.32 + 2.106 * ease((p.pace - 5) / 4));
  let steering = 0;
  if (moved > .00001 || face != null) {
    const angle = (face ?? atan2(dx, -dz)) - p.heading;
    const delta = clamp(atan2(sin(angle), cos(angle)), -dt * 10, dt * 10);
    p.heading += delta;
    steering = delta / (dt * 10);
  }
  p.turn += (steering - p.turn) * (1 - exp(-dt * 16));
}

const facing = (from, to) => atan2(to.x - from.x, from.z - to.z);

const thicknessAt = (s, x, z) => thickness(x, z, s.minutes, s.sky);

// A spot she will not stand on: ice thinner than she trusts.
export const iceRefused = (s, x, z) => onIce(x, z) && thicknessAt(s, x, z) < ice.companionRefuse;

// She refuses a step onto ice thinner than she trusts, unless it is no thinner than where she already stands.
function stepRefused(s, from, to) {
  return iceRefused(s, to.x, to.z) && thicknessAt(s, to.x, to.z) <= thicknessAt(s, from.x, from.z);
}

// True when the straight line between two points never meets refused ice.
export function lineIsSafe(s, from, to) {
  const length = distance(from, to);
  const count = Math.ceil(length / sampleEvery);
  for (let i = 1; i <= count; i++) {
    const t = i / count;
    if (iceRefused(s, from.x + (to.x - from.x) * t, from.z + (to.z - from.z) * t)) {
      return false;
    }
  }
  return true;
}

// collide() reads the streamed solids from the body it is given, so she borrows the world's through a throwaway view
// and only her position is copied back; nothing is written onto s.companion.
function collideWithWorld(s, p) {
  const view = {x: p.x, z: p.z, vx: 0, vz: 0, lift: 0, solids: s.solids, collisionIndex: s.collisionIndex};
  collide(view);
  p.x = view.x;
  p.z = view.z;
}

// Move toward a point at a speed, sliding along solids. Returns false when thin ice stopped the step.
function walkToward(s, p, point, speed, dt) {
  const gap = distance(p, point);
  if (gap <= .01) {
    return true;
  }
  const length = min(gap, speed * dt);
  const next = {x: p.x + (point.x - p.x) * length / gap, z: p.z + (point.z - p.z) * length / gap};
  if (stepRefused(s, p, next)) {
    return false;
  }
  p.x = next.x;
  p.z = next.z;
  collideWithWorld(s, p);
  return true;
}

// The corridor ahead is checked before paying for a local path (OLD): a blocked corridor gets a cached detour route.
function waypoint(s, p, target) {
  if (p.detour?.ice) {
    while (p.detour.points.length && distance(p, p.detour.points[0]) < .3) {
      p.detour.points.shift();
    }
    if (p.detour.points.length) {
      return p.detour.points[0];
    }
    p.detour = null;
  }
  const reach = distance(p, target);
  for (let t = .3; t < min(4, reach); t += .48) {
    if (clearStep(s, p.x + (target.x - p.x) * t / reach, p.z + (target.z - p.z) * t / reach, .55)) {
      continue;
    }
    if (!p.detour || p.detour.until < s.time || distance(target, p.detour) > 3) {
      p.detour = {x: target.x, z: target.z, until: s.time + .55, points: route(s, p, target)};
    }
    const points = p.detour.points;
    while (points.length && distance(p, points[0]) < .3) {
      points.shift();
    }
    return points[0] ?? target;
  }
  return target;
}

export function setMode(s, mode) {
  if (!companionModes.includes(mode)) {
    throw new Error(`unknown companion mode: ${mode}`);
  }
  const p = s.companion;
  p.mode = mode;
  p.detour = null;
  p.notice = null;
  if ((mode === 'follow' || mode === 'refuse') && s.trail.length === 0) {
    s.trail.push({x: s.x, z: s.z});
  }
  p.safe = mode === 'refuse' ? {x: p.x, z: p.z} : null;
  if (mode !== 'scout') {
    p.goal = null;
  }
}

// Enter refuse at her current spot: she keeps it as her safe place and drops every crumb, the refused ones included.
export function enterRefuse(s) {
  const p = s.companion;
  p.mode = 'refuse';
  p.safe = {x: p.x, z: p.z};
  p.detour = null;
  p.resumeAt = 0;
  s.trail.length = 0;
}

// Look for a fresh crumb she can reach without crossing refused ice: the straight line first, then a route around it.
// Returns true and leaves the trail starting at that crumb when one is found.
export function resumeFrom(s) {
  const p = s.companion;
  for (let i = s.trail.length - 1; i >= 0; i--) {
    if (!iceRefused(s, s.trail[i].x, s.trail[i].z) && lineIsSafe(s, p, s.trail[i])) {
      s.trail.splice(0, i);
      return true;
    }
  }
  const newest = s.trail.at(-1);
  if (!newest || iceRefused(s, newest.x, newest.z) || distance(p, newest) > 40) {
    return false;
  }
  const limit = ice.companionRefuse + tuning.iceDetourMargin;
  const points = route(s, p, newest, {avoid: (x, z) => onIce(x, z) && thicknessAt(s, x, z) < limit});
  const end = points.at(-1);
  if (!end || distance(end, newest) > 1.5) {
    return false;
  }
  p.detour = {x: newest.x, z: newest.z, until: s.time + 30, points, ice: true};
  s.trail.splice(0, s.trail.length - 1);
  return true;
}

function dropCrumbs(s, mode) {
  if (mode === 'still' || mode === 'scout') {
    return;
  }
  const last = s.trail.at(-1);
  if (!last || distance(s, last) > crumbSpacing) {
    s.trail.push({x: s.x, z: s.z});
  }
  if (s.trail.length > maxCrumbs) {
    s.trail.splice(0, s.trail.length - maxCrumbs);
  }
}

// OLD's follow: trail the crumbs, faster the more of them have piled up, and never crowd a walker who is close.
export function followTrail(s, dt) {
  const p = s.companion;
  const x = p.x;
  const z = p.z;
  if (distance(s, p) > pace.snap && s.trail.length > 0) {
    let index = max(0, s.trail.length - keptOnSnap);
    while (index < s.trail.length - 1 && distance(s.trail[index], s) > pace.snap) {
      index++;
    }
    const crumb = s.trail[index];
    if (iceRefused(s, crumb.x, crumb.z)) {
      enterRefuse(s);
      return;
    }
    s.trail.splice(0, index);
    p.x = crumb.x;
    p.z = crumb.z;
    p.detour = null;
    collideWithWorld(s, p);
    track(p, p.x, p.z, dt, null);
    return;
  }
  while (s.trail.length > 1 && distance(p, s.trail[0]) < crumbReach) {
    s.trail.shift();
  }
  const point = s.trail[0];
  if (!point) {
    track(p, x, z, dt, null);
    return;
  }
  const speed = min(tuning.topSpeed, max(0, (s.trail.length - crumbsToStop) * 1.73));
  if (distance(s, p) >= huggingDistance && speed > 0) {
    const goal = waypoint(s, p, point);
    if (!walkToward(s, p, goal, speed, dt)) {
      enterRefuse(s);
      track(p, x, z, dt, facing(p, point));
      return;
    }
  }
  p.lift = 0;
  track(p, x, z, dt, null);
}

// Refuse: she holds her safe spot, facing the refused ice, until a fresh crumb is reachable without crossing it.
function refuseStep(s, dt) {
  const p = s.companion;
  const x = p.x;
  const z = p.z;
  p.resumeAt = (p.resumeAt ?? 0) - dt;
  if (p.resumeAt <= 0) {
    p.resumeAt = resumeEvery;
    if (resumeFrom(s)) {
      p.mode = 'follow';
      p.safe = null;
      followTrail(s, dt);
      return;
    }
  }
  const newest = s.trail.at(-1) ?? s;
  track(p, x, z, dt, facing(p, newest));
}

// Notice: she stops and faces the target for the given seconds, then goes back to what she was doing.
export function noticeTarget(s, target, seconds) {
  const p = s.companion;
  const back = p.mode === 'notice' ? p.notice.back : p.mode;
  p.notice = {target: {x: target.x, z: target.z}, until: s.time + seconds, back};
  p.mode = 'notice';
}

// Scout: she walks the scent trail toward the goal, aiming at the point pace.distance metres along it from the walker.
export function scoutToward(s, goal) {
  setMode(s, 'scout');
  s.companion.goal = goal;
}

// The point the given metres along the polyline that starts at the walker, or its last point when the route is shorter.
function alongRoute(s, points, metres) {
  let from = {x: s.x, z: s.z};
  let left = metres;
  for (const point of points) {
    const leg = distance(from, point);
    if (leg >= left) {
      const t = leg > 0 ? left / leg : 0;
      return {x: from.x + (point.x - from.x) * t, z: from.z + (point.z - from.z) * t};
    }
    left -= leg;
    from = point;
  }
  return from;
}

function scoutStep(s, dt) {
  const p = s.companion;
  const x = p.x;
  const z = p.z;
  const goal = p.goal;
  if (!goal) {
    track(p, x, z, dt, null);
    return;
  }
  const ahead = distance(p, goal) < distance(s, goal);
  const waiting = ahead && distance(p, s) >= pace.distance;
  if (distance(s, goal) > 6 && !waiting) {
    const target = alongRoute(s, scentTrail(s, goal), pace.distance);
    walkToward(s, p, waypoint(s, p, target), tuning.scoutSpeed, dt);
  }
  track(p, x, z, dt, p.pace < .24 ? facing(p, waiting || distance(s, goal) <= 6 ? s : goal) : null);
}

function stillStep(s, dt) {
  const p = s.companion;
  track(p, p.x, p.z, dt, distance(p, s) <= tuning.stillFacingRange ? facing(p, s) : null);
}

export const companionSubsystem = {
  id: 'companion',
  init(s) {
    s.companion = {
      x: prison.x + 2.1, z: prison.z + .55, heading: PI, vx: 0, vz: 0, stride: 0, phase: 0, pace: 0, lift: 0, turn: 0,
      mode: 'still', side: 1, safe: null, notice: null, goal: null, detour: null, resumeAt: 0
    };
    s.trail = [];
  },
  save: s => ({x: s.companion.x, z: s.companion.z, heading: s.companion.heading, mode: s.companion.mode}),
  load(s, data) {
    const p = s.companion;
    if (Number.isFinite(data?.x) && Number.isFinite(data?.z) && inBounds(data.x, data.z)) {
      p.x = data.x;
      p.z = data.z;
    }
    if (Number.isFinite(data?.heading)) {
      p.heading = data.heading;
    }
    // A mode that needs a goal or a timer cannot be restored from the blob; it comes back as following, the safe default.
    if (companionModes.includes(data?.mode)) {
      setMode(s, data.mode === 'notice' || data.mode === 'scout' ? 'follow' : data.mode);
    }
    if (p.mode === 'refuse') {
      s.trail.length = 0;
    }
  },
  step(s, input, dt) {
    const p = s.companion;
    const mode = p.mode === 'notice' ? p.notice.back : p.mode;
    dropCrumbs(s, mode);
    if (p.mode === 'notice') {
      track(p, p.x, p.z, dt, facing(p, p.notice.target));
      if (s.time >= p.notice.until) {
        p.mode = p.notice.back;
        p.notice = null;
      }
    } else if (p.mode === 'follow') {
      followTrail(s, dt);
    } else if (p.mode === 'refuse') {
      refuseStep(s, dt);
    } else if (p.mode === 'scout') {
      scoutStep(s, dt);
    } else {
      stillStep(s, dt);
    }
  }
};
