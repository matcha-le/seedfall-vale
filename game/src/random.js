// A seeded random source: the same seed always grows the same island, so a screenshot scene and a
// shared seed show the same vale. mulberry32, plus small helpers for ranges and for choosing a cell's
// own stable number when a decision has to belong to a place rather than to the order of events.

export function createRandom(seed) {
  let state = seed >>> 0;
  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  next.range = (low, high) => low + next() * (high - low);
  next.int = (low, high) => Math.floor(low + next() * (high - low + 1));
  next.pick = (list) => list[Math.floor(next() * list.length)];
  return next;
}

/**
 * A stable 0..1 number for a grid cell and a salt. Two runs, two frames and two machines all get the
 * same answer, so which seed becomes a bush is a property of the soil, not of when it was planted.
 */
export function hashCell(x, y, z, salt = 0) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(z | 0, 2147483647) ^ Math.imul(salt | 0, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
