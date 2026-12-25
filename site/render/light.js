// The one render module that imports sim/winter.js: this is where the render layer meets the clock. It turns minutes into a sky
// object, a sun-shadow ray and the light uniforms; everything else in the render layer takes the sky it is handed.
// s.sky exists once the clock has run; before that shadowRayFor computes the sky for s.minutes (or first light) itself.
import {conditions, firstLight} from '../sim/winter.js';
import {shadowRay, illuminate} from './winter-light.js';

export function skyAt(minutes, out = {}) {
  return conditions(minutes, out);
}

export function shadowRayFor(s) {
  return shadowRay(s.sky ?? skyAt(s.minutes ?? firstLight));
}

export function applyLight(uniforms, s, reduce) {
  return illuminate(uniforms, s, reduce);
}
