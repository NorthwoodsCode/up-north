// Plays act 1 through the fixture; the twelve steps arrive with content/steps.js at M4a, and order is accepted now for later callers.
import {hike} from './fixture.js';
import {prison, den} from '../site/sim/region.js';

export function playAct1(s, order = []) {
  const visited = [];
  let steps = 0;
  for (const place of [prison, den]) {
    const taken = hike(s, place, 240);
    if (taken < 0) throw new Error(`playAct1 could not reach ${place.name} from ${Math.round(s.x)}, ${Math.round(s.z)}`);
    steps += taken;
    visited.push(place.name);
  }
  return {steps, visited};
}
