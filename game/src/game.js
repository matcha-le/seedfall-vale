// The rules of the vale in one place: the island, the player, what a click does, what a seed grows
// into, and how the day ends. Rendering, sound and the DOM are somebody else's job.
import {
  AIR,
  BLOOM,
  BLOCKS,
  BUSH,
  DAY_SECONDS,
  FROST,
  HOTBAR,
  LEAFY,
  NIGHTBLOOM,
  REACH,
  SHOOT,
  SPRIG,
  START_SEEDS,
  STONE,
} from './config.js';
import { createGarden } from './garden.js';
import { createPlayer, eyeOf, lookDirection, resetBody, spawnPoint, stepPlayer } from './player.js';
import { pickVoxel } from './raycast.js';
import { createWorld } from './world.js';

export const MODE_TITLE = 'title';
export const MODE_PLAY = 'play';
export const MODE_NIGHT = 'night';

/** Every block a plant can rest on: broken, it comes away with the block under it. */
const PLANTS = new Set([SPRIG, SHOOT, LEAFY, BLOOM, NIGHTBLOOM, BUSH, FROST]);

export function createGame(random) {
  const world = createWorld(random);
  const garden = createGarden(world);
  const spawn = spawnPoint(world);
  const player = createPlayer(spawn);
  const run = {
    mode: MODE_TITLE,
    seeds: START_SEEDS,
    placed: 0,
    time: DAY_SECONDS,
    slot: HOTBAR.length - 1,
    message: '',
    score: 0,
    value: 0,
    trees: 0,
    bushes: 0,
    blooms: 0,
    sheltered: 0,
    atRisk: 0,
    growing: 0,
    withered: 0,
    mineClock: 0,
    placeClock: 0,
  };
  let dirty = true;

  const eye = () => eyeOf(player);
  const aim = () => pickVoxel(world, eye(), lookDirection(player.yaw, player.pitch), REACH);

  /** Break the aimed block and pocket the seeds it drops. Returns how many seeds it gave. */
  function mine(target) {
    if (!target) return 0;
    const { x, y, z } = target;
    const id = world.get(x, y, z);
    if (id === AIR) return 0;
    if (!BLOCKS[id].solid) {
      world.set(x, y, z, AIR);
      dirty = true;
      return 0;
    }
    const got = world.dig(x, y, z);
    const seeds = got === STONE ? 2 : 1;
    run.seeds += seeds;
    // A plant resting on the broken block comes away with it.
    if (PLANTS.has(world.get(x, y + 1, z))) world.set(x, y + 1, z, AIR);
    dirty = true;
    return seeds;
  }

  /** Put the chosen hotbar item down: a block, or a seed that needs open soil. */
  function place(target) {
    if (!target) return false;
    const slot = HOTBAR[run.slot];
    if (slot.block < 0) {
      if (run.seeds <= 0) {
        run.message = 'No seeds: break a block first';
        return false;
      }
      if (!garden.plant(target.place.x, target.place.y, target.place.z)) {
        run.message = 'Seeds need bare soil under open air';
        return false;
      }
      run.seeds -= 1;
      run.message = 'Planted: watch it climb';
    } else if (!world.place(target.place.x, target.place.y, target.place.z, slot.block)) {
      run.message = 'That cell is taken';
      return false;
    } else {
      run.placed += 1;
    }
    dirty = true;
    return true;
  }

  /** Bring the summary numbers up to date, and let the frost fall when the day runs out. */
  function settle() {
    const survey = garden.survey();
    run.trees = survey.trees;
    run.bushes = survey.bushes;
    run.blooms = survey.blooms;
    run.sheltered = survey.sheltered;
    run.atRisk = survey.atRisk;
    run.growing = survey.growing;
    run.value = survey.value;
  }

  function begin() {
    run.mode = MODE_PLAY;
  }

  /** One fixed step of play: the body moves, the garden grows, the day burns down. */
  function update(dt, controls) {
    if (run.mode !== MODE_PLAY) return;
    const onIsland = stepPlayer(player, world, dt, controls);
    if (!onIsland) {
      player.x = spawn.x;
      player.y = spawn.y;
      player.z = spawn.z;
      player.vx = 0;
      player.vy = 0;
      player.vz = 0;
    }
    if (garden.update(dt)) dirty = true;
    settle();
    run.time = Math.max(0, run.time - dt);
    if (run.time === 0) {
      const final = garden.frost();
      run.score = final.value;
      run.value = final.value;
      run.trees = final.trees;
      run.bushes = final.bushes;
      run.blooms = final.blooms;
      run.sheltered = final.sheltered;
      run.withered = final.withered;
      run.mode = MODE_NIGHT;
      dirty = true;
    }
  }

  /** Start over on a fresh island. */
  function restart() {
    world.generate();
    garden.reset();
    const next = spawnPoint(world);
    spawn.x = next.x;
    spawn.y = next.y;
    spawn.z = next.z;
    resetBody(player, next);
    run.seeds = START_SEEDS;
    run.placed = 0;
    run.time = DAY_SECONDS;
    run.slot = HOTBAR.length - 1;
    run.message = '';
    run.score = 0;
    run.withered = 0;
    run.bushes = 0;
    run.mode = MODE_PLAY;
    settle();
    dirty = true;
  }

  return {
    world,
    player,
    run,
    spawn,
    garden,
    eye,
    aim,
    mine,
    place,
    begin,
    update,
    restart,
    takeDirty() {
      const was = dirty;
      dirty = false;
      return was;
    },
    markDirty() {
      dirty = true;
    },
  };
}
