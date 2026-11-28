// Every tuning number of Seedfall Vale lives here, so the rules can be read in one page: the island's
// size, the eight block kinds and their colours, the player's body, how fast a seed grows, and what a
// garden is worth when night falls. Blocks are unit cubes; time is in seconds.

/** The fixed simulation step. */
export const STEP = 1 / 60;
/** How long the day lasts before the frost comes, in seconds. */
export const DAY_SECONDS = 180;
/** The game's sky colours: noon, late afternoon, and the frost night. */
export const SKY = { day: '#a9d7e8', dusk: '#f0b98a', night: '#2b3357' };

/** The island is a square of columns this many blocks wide and deep, this tall, cut to a radius. */
export const ISLAND = { size: 44, height: 30, radius: 19.4, top: 18 };
/** The tallest a hill can stand above the island's rim. */
export const HILL_HEIGHT = 3;

// ---------------------------------------------------------------- blocks
// Eight block kinds. A block is solid (it stops the player) and opaque (it hides the face of the block
// beside it, and casts garden shade). Plants sprout, bloom and frost are solid: false, so you can walk
// through them, and they draw as small tufts on the ground instead of whole cubes.
export const AIR = 0;
export const TURF = 1;
export const LOAM = 2;
export const STONE = 3;
export const BARK = 4;
export const CANOPY = 5;
export const BLOOM = 6;
export const SPRIG = 7;
export const FROST = 8;

/**
 * Each block kind: its name, whether it is solid and opaque, and its three face colours (top, side,
 * bottom). The palette is the game's own: a warm meadow on cool slate, with one loud flower.
 */
export const BLOCKS = [
  { name: 'Air', solid: false, opaque: false, top: null, side: null, bottom: null },
  { name: 'Turf', solid: true, opaque: true, top: '#6fb356', side: '#5d8a3c', bottom: '#7a5334' },
  { name: 'Loam', solid: true, opaque: true, top: '#9a6a45', side: '#87583a', bottom: '#6f4a31' },
  { name: 'Stone', solid: true, opaque: true, top: '#8f9aa6', side: '#7d8895', bottom: '#69737f' },
  { name: 'Bark', solid: true, opaque: true, top: '#c3915c', side: '#a87845', bottom: '#8b6138' },
  { name: 'Canopy', solid: true, opaque: true, top: '#5cc489', side: '#46a874', bottom: '#35855c' },
  { name: 'Bloom', solid: false, opaque: false, top: '#ff9dc9', side: '#f478ab', bottom: '#d75f92' },
  { name: 'Sprig', solid: false, opaque: false, top: '#b8e26a', side: '#9ccc56', bottom: '#7fae43' },
  { name: 'Frost', solid: false, opaque: false, top: '#c8dbe4', side: '#a9c1cd', bottom: '#8fa8b6' },
];

/** The blocks a hotbar slot can hold, in slot order; the last slot plants a seed instead. */
export const HOTBAR = [
  { block: TURF, label: 'Turf' },
  { block: LOAM, label: 'Loam' },
  { block: STONE, label: 'Stone' },
  { block: -1, label: 'Seed' },
];

// ---------------------------------------------------------------- the rules
/** Seeds the player starts with, before the first block is broken. */
export const START_SEEDS = 6;
/** How long a planted seed takes to grow into what it will be. */
export const GROW_SECONDS = 3.6;
/** How many blocks of clear air a seed needs above it to become a tree rather than a bloom. */
export const TREE_HEADROOM = 6;
/** A bloom is sheltered when a canopy block stands within this many cells of it... */
export const SHELTER_SPREAD = 2;
/** ...and this many blocks above it. Without one, the frost takes it. */
export const SHELTER_HEIGHT = 6;
/** What one grown plant is worth when the frost comes. A lone bloom is the richest crop, and the frailest. */
export const VALUE = { tree: 40, bloom: 60 };
/** A tree makes a trunk this tall, under a crown of leaves. */
export const TREE_TRUNK = 3;
/** How far a seed can be planted from the player, and what the player can otherwise act on. */
export const REACH = 6;

export const PLAYER = {
  radius: 0.3,
  height: 1.74,
  eye: 1.58,
  speed: 5.2,
  sprint: 8.0,
  jump: 8.4,
  gravity: 24,
  mouse: 0.0022,
  spawnAbove: 2,
};

export const BEST_KEY = 'seedfall-vale-best';
