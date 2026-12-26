// The one render module that imports sim/winter.js: this is where the render layer meets the clock. It turns minutes into a sky
// object, a sun-shadow ray and the light uniforms; everything else in the render layer takes the sky it is handed.
// s.sky exists once the clock has run; before that shadowRayFor and applyLight compute the sky for s.minutes (or first light) itself.
import {conditions, firstLight} from '../sim/winter.js';
import {shadowRay, illuminate} from './winter-light.js';

export function skyAt(minutes, out = {}) {
  return conditions(minutes, out);
}

// The sky of a state: the clock's own when it has run, else the one for its minutes (or first light).
function skyOf(s) {
  return s.sky ?? skyAt(s.minutes ?? firstLight);
}

export function shadowRayFor(s) {
  return shadowRay(skyOf(s));
}

export function applyLight(uniforms, s, reduce) {
  return illuminate(uniforms, s.sky ? s : {sky: skyOf(s), time: s.time}, reduce);
}
