// Seeded randomness for Ember Lane: every random choice in the simulation
// comes from one of these generators, so a run with the same seed plays out
// the same way. No Math.random anywhere in the simulation.

/** mulberry32: a small fast seeded PRNG returning floats in [0, 1). */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Pick an integer in [min, max] from the generator. */
export function randInt(rng, min, max) {
  return min + Math.floor(rng() * (max - min + 1));
}

/** Pick a float in [min, max) from the generator. */
export function randFloat(rng, min, max) {
  return min + rng() * (max - min);
}

/** Pick one element of an array from the generator. */
export function randPick(rng, items) {
  return items[Math.floor(rng() * items.length)];
}

/** Pick a boolean that is true with the given probability. */
export function randBool(rng, probability) {
  return rng() < probability;
}

/** A deterministic hash of a short string, used to seed daily weather. */
export function hashSeed(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
