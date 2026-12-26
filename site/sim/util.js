// Ported from OLD site/lib/mechanics.js: the clamp helper shared by simulation and content code.
export const clamp = (v, min, max) => Math.max(min, Math.min(v, max));
