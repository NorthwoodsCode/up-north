// Ported from OLD site/lib/quality.js: graphics quality tiers, pixel budgets and the adaptive frame-rate sampler. New: the compact
// getter (a phone-sized viewport), read by render/world.js for the lite model (D-31).
export const levels = ['Potato', 'Low', 'Medium', 'High', 'Ultra', 'Cinematic'];
const limits = [145000, 335000, 840000, 1540000, 2540000, 4300000];
const reflection = [.22, .28, .38, .5, .63, .8];
// Explore fills the screen even at rest. Shed expensive effects before
// sacrificing the pixels that resolve armor and trees against the snow.
const travelPixels = [518400, 737280, 1036800, 1540000, 2540000];
const restingPixels = [1036800, 1280000, 1540000, 2073600, 2540000];
export function graphics(mode, software, offline = false) {
  const manual = levels.indexOf(mode);
  // A phone held sideways can have a viewport wider than 750 CSS pixels.
  const compact = globalThis.innerWidth < 750 || (globalThis.innerHeight < 750 && globalThis.matchMedia?.('(pointer:coarse)').matches);
  let tier = offline ? 5 : manual >= 0 ? manual : software ? 1 : compact ? 2 : 3;
  let elapsed = 0;
  let samples = 0;
  let fast = 0;
  let last = 0;
  let fps = 0;
  const adaptive = !offline && manual < 0;
  return {
    get tier() {
      return tier;
    },
    get light() {
      return tier <= 1;
    },
    get compact() {
      return compact;
    },
    get fps() {
      return fps;
    },
    get label() {
      return levels[tier];
    },
    get reflection() {
      return reflection[tier];
    },
    budget(moving, explore = false) {
      if (offline) return Infinity;
      if (explore && adaptive) {
        if (software) return moving ? (tier ? 460800 : 307200) : (tier ? 921600 : 720000);
        return (moving ? travelPixels : restingPixels)[tier];
      }
      if (software && adaptive) return moving ? (tier ? 192000 : 119000) : (tier ? 422000 : 345000);
      return limits[tier];
    },
    sample(now, active) {
      const delta = last ? now - last : 0;
      last = active ? now : 0;
      if (!active) {
        elapsed = samples = fast = 0;
        return;
      }
      if (delta <= 0 || delta > 1200) return;
      elapsed += delta;
      samples++;
      // Don't drop a tier on a couple of shader compilation frames.
      if (elapsed < 800 || samples < 8) return;
      fps = Math.round(samples * 1000 / elapsed);
      elapsed = samples = 0;
      if (!adaptive) return;
      fast = fps >= 54 ? fast + 1 : 0;
      if (fps < 28 && tier > 0) tier--;
      if (fast >= 3 && tier < (software ? 1 : 4)) {
        tier++;
        fast = 0;
      }
    }
  };
}
