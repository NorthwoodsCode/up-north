// Owns ice thickness in centimetres (D-13): a pure function of place, clock minutes and sky, plus the load thresholds.
// The night history comes from conditions(minutes) while the sky argument supplies only snow and storm, so a caller's sky
// should be conditions(minutes) or its per-frame copy.
import {ice} from '../content/tuning.js';
import {shoreDistance} from './region.js';
import {thinRadius, thinZones} from './travel.js';
import {conditions, cycle, firstLight} from './winter.js';
import {clamp} from './util.js';

const nightWindow = 14;
const warmingMinutes = 120;
const noonSag = 2;
const noon = 720;
const scratch = {};

const smoothstep = t => clamp(t, 0, 1) ** 2 * (3 - 2 * clamp(t, 0, 1));
const wrap = minutes => (minutes % cycle + cycle) % cycle;

// Night cooling: the mean darkness over the previous hours of clear sky, switched off as the morning sun warms the ice.
function nightCooling(minutes) {
  let dark = 0;
  for (let hour = 1; hour <= nightWindow; hour++) {
    const sample = conditions(wrap(minutes - hour * 60), scratch);
    dark += (1 - sample.day) * (1 - sample.snow);
  }
  const sinceFirstLight = minutes % 1440 - firstLight;
  const warming = sinceFirstLight > 0 ? smoothstep(sinceFirstLight / warmingMinutes) : 0;
  return dark / nightWindow * (1 - warming);
}

// Open ice gains thickness away from noon: 0 at noon, rising to noonSag at the edges of the day.
function offNoonGain(minutes) {
  const fromNoon = Math.abs(minutes % 1440 - noon) / 600;
  return noonSag * smoothstep(fromNoon);
}

// The open-ice value depends on the clock and the sky, not on the place, so one entry per clock reading serves a whole frame.
const memo = {minutes: NaN, snow: NaN, storm: NaN, open: 0};

function openThickness(minutes, sky) {
  if (memo.minutes === minutes && memo.snow === sky.snow && memo.storm === sky.storm) return memo.open;
  // Falling snow is cloud cover: the night's cooling is lost while it lasts.
  const cooling = nightCooling(minutes) * (1 - sky.snow);
  const cooled = ice.openMidday + ice.dawnBonus * cooling + offNoonGain(minutes);
  Object.assign(memo, {minutes, snow: sky.snow, storm: sky.storm, open: cooled - ice.squallPenalty * sky.storm});
  return memo.open;
}

export function thickness(x, z, minutes, sky = conditions(minutes)) {
  const open = openThickness(minutes, sky);
  let nearest = Infinity;
  for (const p of thinZones) nearest = Math.min(nearest, Math.hypot(p.x - x, p.z - z));
  if (nearest >= thinRadius) return open;
  return ice.thinCentre + (open - ice.thinCentre) * smoothstep(nearest / thinRadius);
}

export const onIce = (x, z) => shoreDistance(x, z) < 0;

const limits = {
  walker: ice.walkerBreak,
  sledFast: ice.sledFast,
  sledCrawl: ice.sledCrawl,
  companion: ice.companionRefuse
};

export function carries(x, z, minutes, load) {
  return thickness(x, z, minutes) >= limits[load];
}
