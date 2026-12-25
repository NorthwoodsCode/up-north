// Ported from OLD site/lib/minimap.js: the live map's zoom limits and automatic range; the DOM controls are cut.
// The live map has its own camera. Manual zoom stays fixed at speed and
// transfers between the small and large displays without moving the pin.
export const minRange = 18;
export const maxRange = 340;

export function autoRange(s, target) {
  const range = s.sled ? Math.min(158, 66 + s.pace * 2.8) : 76;
  if (!(s.sleds ?? []).includes(target)) return range;
  return Math.min(range, Math.max(22, Math.hypot(target.x - s.x, target.z - s.z) * 1.25));
}

export function zoomRange(range, direction) {
  return Math.min(maxRange, Math.max(minRange, Math.round(range * (direction > 0 ? 2 / 3 : 1.5))));
}
