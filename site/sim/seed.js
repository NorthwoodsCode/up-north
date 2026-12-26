// Ported from OLD site/lib/seed.js: the seeded pseudo-random stream used for repeatable scatter.
export function seedStream(seed) {
  return () => ((seed = seed * 16807 % 2147483647) / 2147483647);
}
