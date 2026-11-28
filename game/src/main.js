// Boot and the one loop: read the input, advance the game in fixed steps, paint the vale and keep the
// page's numbers current. ?seed=N fixes the island; ?play=1 skips the title; ?shot=start|play|garden|night
// stages a screenshot scene and sets window.__shotReady once it has painted twice.
import { DAY_SECONDS, STEP } from './config.js';
import { createAudio } from './audio.js';
import { createGame, MODE_NIGHT, MODE_PLAY, MODE_TITLE } from './game.js';
import { createHud } from './hud.js';
import { createInput } from './input.js';
import { createRandom } from './random.js';
import { createRenderer } from './render.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;
const params = new URLSearchParams(window.location.search);
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);
const shot = params.get('shot');

const canvas = document.getElementById('game');
const game = createGame(createRandom(seed));
const renderer = createRenderer(canvas);
const input = createInput(canvas);
const hud = createHud();
const audio = createAudio();

window.addEventListener('resize', () => renderer.resize());
// A handle for the screenshot stager and for poking at a build in the browser's console.
window.__seedfall = { game, renderer, input, hud, audio, seed };

// ?yaw=1.2 and ?pitch=-0.3 tilt the starting view.
for (const axis of ['yaw', 'pitch']) {
  const value = Number.parseFloat(params.get(axis) ?? '');
  if (Number.isFinite(value)) game.player[axis] = value;
}

let nightShown = false;
let lastGrowing = 0;

// ---------------------------------------------------------------- flow

function begin(withLock = true) {
  audio.resume();
  audio.start();
  game.begin();
  nightShown = false;
  lastGrowing = 0;
  hud.startPlaying();
  if (withLock) input.requestLock();
}

function restart() {
  audio.start();
  game.restart();
  nightShown = false;
  lastGrowing = 0;
  hud.startPlaying();
  input.requestLock();
}

hud.dom.start.addEventListener('click', () => begin());
hud.dom.restart.addEventListener('click', () => restart());
canvas.addEventListener('click', () => {
  audio.resume();
  if (game.run.mode === MODE_PLAY) input.requestLock();
});

input.state.onLockChange = (locked) => hud.setLocked(locked, game.run.mode === MODE_PLAY);

// ---------------------------------------------------------------- loop

let accumulator = 0;
let last = performance.now();

function controls() {
  const keys = input.state.keys;
  return {
    forward: keys.has('KeyW'),
    back: keys.has('KeyS'),
    left: keys.has('KeyA'),
    right: keys.has('KeyD'),
    jump: keys.has('Space'),
    sprint: keys.has('ShiftLeft') || keys.has('ShiftRight'),
    lookX: 0,
    lookY: 0,
  };
}

function act(target) {
  if (input.state.mine && game.run.mineClock === 0) {
    const got = game.mine(target);
    if (got > 0) audio.mine();
    else if (target) audio.pick();
    game.run.mineClock = 0.22;
  }
  if (input.state.place && game.run.placeClock === 0) {
    const placedBefore = game.run.placed;
    if (game.place(target)) {
      if (game.run.placed > placedBefore) audio.place();
      else audio.plant();
    } else if (target) {
      audio.deny();
    }
    game.run.placeClock = 0.24;
  }
}

function frame(now) {
  requestAnimationFrame(frame);
  const delta = Math.min((now - last) / 1000, MAX_FRAME);
  last = now;

  const look = input.takeLook();
  game.player.yaw -= look.x;
  game.player.pitch = Math.max(-1.5, Math.min(1.5, game.player.pitch - look.y));

  if (game.run.mode === MODE_TITLE) {
    // A slow turn behind the title, so the island is alive before the first click.
    game.player.yaw += delta * 0.05;
  } else if (game.run.mode === MODE_PLAY && input.state.locked) {
    // The day only moves while the mouse is captured: a player who alt-tabs does not lose the light.
    game.run.slot = input.takeSlot();
    accumulator += delta;
    while (accumulator >= STEP) {
      game.update(STEP, controls());
      accumulator -= STEP;
    }
    game.run.mineClock = Math.max(0, game.run.mineClock - delta);
    game.run.placeClock = Math.max(0, game.run.placeClock - delta);
    act(game.aim());
  }

  if (game.takeDirty()) renderer.rebuild(game.world);

  if (game.run.mode === MODE_NIGHT && !nightShown) {
    nightShown = true;
    // Give the cursor back so the night screen's button can be clicked.
    input.exitLock();
    audio.frost();
    hud.showNight(game.run, hud.recordBest(game.run.score));
  } else if (game.run.mode === MODE_PLAY && game.run.growing < lastGrowing) {
    audio.grow();
  }
  lastGrowing = game.run.growing;

  renderer.setMood(1 - game.run.time / DAY_SECONDS);
  renderer.draw(game.eye(), game.run.mode === MODE_PLAY ? game.aim() : null);
  if (game.run.mode !== MODE_TITLE) hud.update(game.run);
}

// ---------------------------------------------------------------- shots

function runShot() {
  const mode = stageShot(shot, game, hud);
  if (mode === MODE_TITLE) hud.showTitle(hud.best());
  renderer.setMood(mode === MODE_NIGHT ? 1 : mode === MODE_TITLE ? 0.18 : 0.5);
  renderer.rebuild(game.world);
  let painted = 0;
  const paint = () => {
    hud.update(game.run);
    renderer.draw(game.eye(), game.aim());
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  };
  requestAnimationFrame(paint);
}

function play() {
  if (params.get('play') === '1') begin(false);
  else hud.showTitle(hud.best());
  requestAnimationFrame(frame);
}

if (shot) runShot();
else play();
