// Ported from OLD site/lib/scene-frame.js: the local frame for articulated actors and tilted beams.
// Local frame for articulated actors and tilted beams. The same parts are
// instanced in WebGL and depth-sorted with the world in the Canvas renderer.
export function frame(part, x, y, z, yaw = 0, scale = 1) {
  const f = Math.sin(yaw);
  const g = Math.cos(yaw);
  return (a, b, c, w, h, d, color, round = false, roll = 0, pitch = 0, turn = 0, lit = false) =>
  part(x + (a * g + c * f) * scale, y + b * scale, z + (c * g - a * f) * scale, w * scale, h * scale, d * scale,
    color, round, yaw + turn, roll, pitch, lit);
}
