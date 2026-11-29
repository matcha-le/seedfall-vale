// The scenes behind ?shot=start|play|garden|night. Each one starts from a fresh island, plays the real
// rules forward with the clock held still, and leaves the camera where the shot wants it, so the same
// seed always gives the same picture. The garden is laid out as a plan: two tilled beds either side
// of a paved aisle, two staggered rows of trees, and a glowing nightbloom under every crown.
import { AIR, BARK, CANOPY, GROW_SECONDS, LOAM, PLAYER, STONE } from './config.js';
import { MODE_NIGHT, MODE_PLAY, MODE_TITLE } from './game.js';

const CONTROLS = { forward: false, back: false, left: false, right: false, jump: false, sprint: false, lookX: 0, lookY: 0 };

/** The two tree rows of the parterre, and the shrub gateposts that close its east end. */
const TREE_ROWS = [
  { z: 23, xs: [9, 12, 15, 18, 21] },
  { z: 28, xs: [9, 12, 15, 18] },
];
const BUSHES = [
  [30, 20],
  [29, 21],
];
const BED_A = { x0: 8, x1: 22, z0: 22, z1: 24 };
const BED_B = { x0: 8, x1: 22, z0: 27, z1: 29 };

/** Run the real simulation for `seconds` without letting the day clock move. */
function advance(game, seconds) {
  const held = game.run.time;
  const steps = Math.round(seconds / 0.05);
  for (let i = 0; i < steps; i += 1) game.update(0.05, CONTROLS);
  game.run.time = held;
  // Scenes are stills: growth that happened while staging is not news to sparkle at.
  game.garden.takeEvents();
}

/** Plant a seed on the open soil of a column, even under a tree crown; returns the cell or null. */
function seedAt(game, x, z) {
  const ground = game.world.groundAt(x, z);
  if (ground < 0) return null;
  return game.garden.plant(x, ground + 1, z) ? { x, y: ground + 1, z } : null;
}

/** Put a block down as if the player had, counting it in the HUD. */
function buildAt(game, x, y, z, id) {
  if (!game.world.place(x, y, z, id)) return false;
  game.run.placed += 1;
  return true;
}

/** Till a rectangle of ground to loam, the way a player lays out a bed before planting. */
function bed(game, rect) {
  for (let z = rect.z0; z <= rect.z1; z += 1) {
    for (let x = rect.x0; x <= rect.x1; x += 1) {
      const ground = game.world.groundAt(x, z);
      if (ground >= 0) game.world.set(x, ground, z, LOAM);
    }
  }
}

/** Lay paving flush in the ground along a strip, the way a garden path reads from above. */
function pave(game, x0, x1, z0, z1) {
  for (let z = z0; z <= z1; z += 1) {
    for (let x = x0; x <= x1; x += 1) {
      const ground = game.world.groundAt(x, z);
      if (ground >= 0) {
        game.world.set(x, ground, z, STONE);
        game.run.placed += 1;
      }
    }
  }
}

/**
 * Clear the old trees a player would have felled while laying out the parterre. Only trunks and
 * crowns go: the meadow, the loam and the slated outcrops under them are left exactly as they were.
 */
function clearOldTrees(game, x0, x1, z0, z1) {
  for (let y = 0; y < game.world.height; y += 1) {
    for (let z = z0; z <= z1; z += 1) {
      for (let x = x0; x <= x1; x += 1) {
        const id = game.world.get(x, y, z);
        if (id === BARK || id === CANOPY) game.world.set(x, y, z, AIR);
      }
    }
  }
}

/** One grown tree with its four glowing nightblooms, planted in two quiet batches. */
function treeWithBlooms(game, x, z) {
  seedAt(game, x, z);
  advance(game, GROW_SECONDS + 0.25);
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) seedAt(game, x + dx, z + dz);
  advance(game, GROW_SECONDS + 0.25);
}

/**
 * The planned vale: two tilled beds, two rows of trees, a nightbloom under every crown, two shrub
 * gateposts and a paved aisle. Each kind is planted as one batch and grown together, so the trees
 * decide against open ground and the blooms decide against the finished crowns: the plan holds.
 */
function plantGarden(game) {
  clearOldTrees(game, 7, 27, 18, 34);
  bed(game, BED_A);
  bed(game, BED_B);
  for (const row of TREE_ROWS) {
    for (const x of row.xs) seedAt(game, x, row.z);
  }
  advance(game, GROW_SECONDS + 0.25);
  for (const row of TREE_ROWS) {
    for (const x of row.xs) {
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) seedAt(game, x + dx, row.z + dz);
    }
  }
  advance(game, GROW_SECONDS + 0.25);
  for (const [x, z] of BUSHES) seedAt(game, x, z);
  advance(game, GROW_SECONDS + 0.25);
  pave(game, 8, 22, 25, 26);
}

/**
 * Three blooms raised under a slate roof instead of leaves: they take the roof as a sign of shade,
 * grow into pink blooms, and are exactly what the frost takes when night comes. The stone table over
 * them is the player's own doing: a garden with the wrong kind of roof.
 */
function plantColdFrame(game) {
  for (let x = 24; x <= 26; x += 1) {
    const ground = game.world.groundAt(x, 19);
    if (ground < 0) continue;
    buildAt(game, x, ground + 3, 19, STONE);
    game.garden.plant(x, ground + 1, 19);
  }
  advance(game, GROW_SECONDS + 0.25);
}

/** Put the player's eye at eye height `y`, looking the given way. */
function eyeOfShot(game, x, y, z, yaw, pitch) {
  game.player.x = x;
  game.player.y = y - PLAYER.eye;
  game.player.z = z;
  game.player.yaw = yaw;
  game.player.pitch = pitch;
  game.player.vx = 0;
  game.player.vy = 0;
  game.player.vz = 0;
  game.player.onGround = true;
}

/**
 * Stand the shot's camera at (x, y, z) and aim it at (tx, ty, tz). Working from a target instead of a
 * raw yaw and pitch keeps the garden centred when a viewpoint is nudged, and mirrors the game's own
 * look direction, so what the shot sees is what a player would.
 */
function frameShot(game, x, y, z, tx, ty, tz) {
  const dx = tx - x;
  const dy = ty - y;
  const dz = tz - z;
  const flat = Math.hypot(dx, dz) || 1;
  eyeOfShot(game, x, y, z, Math.atan2(-dx / flat, -dz / flat), Math.atan2(dy, flat));
}

/** The close bed the play shot looks along: one seed at each stage of coming up, under a grown tree. */
function plantMidGrowth(game) {
  bed(game, BED_A);
  treeWithBlooms(game, 15, 23);
  // Three seeds at once, each a little younger than the last, so the bed reads left to right as
  // leafy, then shoot, then a seed that has only just gone in. The ages are reached together.
  seedAt(game, 18, 24);
  advance(game, GROW_SECONDS * 0.38);
  game.garden.takeEvents();
  seedAt(game, 17, 24);
  advance(game, GROW_SECONDS * 0.3);
  game.garden.takeEvents();
  seedAt(game, 16, 24);
  advance(game, 0.12);
}

/**
 * Stage one named scene on the game and return the mode it leaves the game in. `start` shows the
 * title over the finished garden; `play` is a bed with one seed at each stage; `garden` is the whole
 * planned parterre; `night` is that garden after the frost, with a cold frame of pink blooms lost.
 */
export function stageShot(name, game, hud) {
  // The island was grown once when the game was made; the scene only clears the garden and starts
  // from the same vale the seed always makes. Staging advances the real rules, so the scene must be
  // in play mode before the first seed goes in, or the growth steps would be skipped in the title.
  game.garden.reset();
  game.run.mode = MODE_PLAY;
  game.run.seeds = 6;
  game.run.placed = 0;
  game.run.time = 180;

  if (name === 'start') {
    plantGarden(game);
    game.run.mode = MODE_TITLE;
    // A golden-hour look down over the parterre: both rows of crowns, the aisle of blooms beneath
    // them, and the island's rim against the sky, with the title resting in the clear air above.
    frameShot(game, 0, 27, 45, 17, 19.5, 25);
    hud.showTitle(0);
    return MODE_TITLE;
  }

  game.run.mode = MODE_PLAY;
  if (name === 'play') {
    plantMidGrowth(game);
    game.run.seeds = 4;
    game.run.time = 148;
    // Looking across the bed from the north-east, a little above the plants: the three growing stages
    // sit in a row with the tree and its glowing nightblooms behind them, clear of the banks.
    frameShot(game, 21.8, 22.6, 21.6, 17.3, 19.7, 24);
    game.run.value = game.garden.survey().value;
    hud.startPlaying();
    return MODE_PLAY;
  }

  plantGarden(game);
  if (name === 'night') plantColdFrame(game);
  game.run.seeds = name === 'night' ? 1 : 2;
  game.run.time = name === 'night' ? 0 : 94;
  // A raised view over the south rim, square to the parterre: the two tree rows, the aisle between
  // them and the whole plan of blooms read as one garden, with the island falling away behind.
  frameShot(game, 27, 29, 35, 15.8, 20, 24.8);
  game.run.value = game.garden.survey().value;
  hud.startPlaying();

  if (name === 'night') {
    // The cold frame's three pink blooms are the only losses: the frost takes them as the panel says.
    const final = game.garden.frost();
    game.run.score = final.value;
    game.run.value = final.value;
    game.run.trees = final.trees;
    game.run.bushes = final.bushes;
    game.run.blooms = final.blooms;
    game.run.sheltered = final.sheltered;
    game.run.withered = final.withered;
    game.run.mode = MODE_NIGHT;
    hud.showNight(game.run, false);
    frameShot(game, 30.2, 28.4, 38.8, 16.6, 19.6, 25.2);
    return MODE_NIGHT;
  }
  return MODE_PLAY;
}
