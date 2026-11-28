// The scenes behind ?shot=start|play|garden|night. Each one starts from a fresh island, plays the real
// rules forward with the clock held still, and leaves the camera where the shot wants it, so the same
// seed always gives the same picture.
import { PLAYER, STONE } from './config.js';
import { MODE_NIGHT, MODE_PLAY, MODE_TITLE } from './game.js';

const CONTROLS = { forward: false, back: false, left: false, right: false, jump: false, sprint: false, lookX: 0, lookY: 0 };

/** Run the real simulation for `seconds` without letting the day clock move. */
function advance(game, seconds) {
  const held = game.run.time;
  const steps = Math.round(seconds / 0.05);
  for (let i = 0; i < steps; i += 1) game.update(0.05, CONTROLS);
  game.run.time = held;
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

/** The garden the vale is worth: a row of trees, blooms in their shade, a slate path between them. */
function plantGarden(game) {
  const trees = [
    [15, 15],
    [20, 15],
    [17, 19],
    [22, 19],
    [14, 21],
  ];
  for (const [x, z] of trees) seedAt(game, x, z);
  advance(game, 4.2);
  for (const [x, z] of trees) {
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1]]) seedAt(game, x + dx, z + dz);
  }
  advance(game, 4.2);
  // A slate path laid in front of the plantings, and a low wall to show off placed blocks.
  for (let x = 14; x <= 23; x += 1) {
    const ground = game.world.groundAt(x, 23);
    if (ground >= 0) buildAt(game, x, ground + 1, 23, STONE);
  }
  for (let z = 21; z <= 24; z += 1) {
    const ground = game.world.groundAt(12, z);
    if (ground >= 0) buildAt(game, 12, ground + 1, z, STONE);
  }
}

/**
 * Three blooms raised under a slate roof instead of leaves: they take the shade as a sign of shelter,
 * grow into blooms, and are exactly what the frost takes when night comes.
 */
function plantColdFrame(game) {
  for (let x = 24; x <= 26; x += 1) {
    const ground = game.world.groundAt(x, 16);
    if (ground < 0) continue;
    buildAt(game, x, ground + 3, 16, STONE);
    game.garden.plant(x, ground + 1, 16);
  }
  advance(game, 4.2);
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
}

/**
 * Stage one named scene on the game and return the mode it leaves the game in. `start` shows the
 * title over a high view of the island; `play` is a half-built garden with a hole dug and a sprout
 * coming up; `garden` is a finished one; `night` is that garden after the frost.
 */
export function stageShot(name, game, hud) {
  game.world.generate();
  game.garden.reset();
  game.run.seeds = 6;
  game.run.placed = 0;
  game.run.time = 180;

  if (name === 'start') {
    game.run.mode = MODE_TITLE;
    eyeOfShot(game, 21.5, 21.5, 62, 0, -0.02);
    hud.showTitle(0);
    return MODE_TITLE;
  }

  game.run.mode = MODE_PLAY;
  if (name === 'play') {
    // A short session: a trench dug two blocks down, a slate stair laid beside it, and four seeds
    // at three different stages of coming up.
    const base = game.world.groundAt(20, 22);
    for (let x = 17; x <= 19; x += 1) {
      for (let d = 0; d < 2; d += 1) game.mine({ x, y: base - d, z: 25 });
    }
    for (let step = 0; step < 3; step += 1) {
      for (let height = 0; height <= step; height += 1) buildAt(game, 21 + step, base + 1 + height, 23, STONE);
    }
    seedAt(game, 16, 23);
    seedAt(game, 18, 23);
    seedAt(game, 24, 24);
    advance(game, 2.2);
    seedAt(game, 22, 20);
    advance(game, 0.5);
    game.run.seeds = 4;
    game.run.time = 148;
    eyeOfShot(game, 20.5, base + 3.0, 28, 0, -0.5);
  } else {
    plantGarden(game);
    if (name === 'night') plantColdFrame(game);
    game.run.seeds = 2;
    game.run.time = name === 'night' ? 0 : 94;
    eyeOfShot(game, 18.5, 27.4, 31.5, 0.02, -0.36);
  }

  game.run.value = game.garden.survey().value;
  hud.startPlaying();

  if (name === 'night') {
    const final = game.garden.frost();
    game.run.score = final.value;
    game.run.value = final.value;
    game.run.trees = final.trees;
    game.run.blooms = final.blooms;
    game.run.sheltered = final.sheltered;
    game.run.withered = final.withered;
    game.run.mode = MODE_NIGHT;
    hud.showNight(game.run, false);
    eyeOfShot(game, 18.5, 26.2, 31.5, 0.02, -0.24);
    return MODE_NIGHT;
  }
  return MODE_PLAY;
}
