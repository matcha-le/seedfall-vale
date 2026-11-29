// The player's body: a box that walks on the island's blocks with gravity, jumps, and turns its head
// with the mouse. It reads the keys, not the rules: the game decides what a click does.
import { PLAYER } from './config.js';

export function createPlayer(spawn) {
  return {
    x: spawn.x,
    y: spawn.y,
    z: spawn.z,
    vx: 0,
    vy: 0,
    vz: 0,
    yaw: spawn.yaw,
    pitch: 0,
    onGround: false,
    walk: 0,
  };
}

/** Stand a body on a fresh spawn: no leftover speed, facing the way the spawn asks. */
export function resetBody(player, spawn) {
  player.x = spawn.x;
  player.y = spawn.y;
  player.z = spawn.z;
  player.vx = 0;
  player.vy = 0;
  player.vz = 0;
  player.yaw = spawn.yaw;
  player.pitch = 0;
  player.onGround = false;
  player.walk = 0;
}

/** Whether the player's box would overlap a solid block with its feet at (x, y, z). */
function blocked(world, x, y, z) {
  const r = PLAYER.radius;
  const top = y + PLAYER.height;
  const x0 = Math.floor(x - r);
  const x1 = Math.floor(x + r);
  const z0 = Math.floor(z - r);
  const z1 = Math.floor(z + r);
  const y0 = Math.floor(y + 0.001);
  const y1 = Math.floor(top - 0.001);
  for (let yy = y0; yy <= y1; yy += 1) {
    for (let zz = z0; zz <= z1; zz += 1) {
      for (let xx = x0; xx <= x1; xx += 1) {
        if (world.solid(xx, yy, zz)) return true;
      }
    }
  }
  return false;
}

/** The eye the camera and the block pick both look from, with the way it is turned. */
export function eyeOf(player) {
  return { x: player.x, y: player.y + PLAYER.eye, z: player.z, yaw: player.yaw, pitch: player.pitch };
}

/** The view direction a yaw and pitch point along. */
export function lookDirection(yaw, pitch) {
  const cosPitch = Math.cos(pitch);
  return { x: -Math.sin(yaw) * cosPitch, y: Math.sin(pitch), z: -Math.cos(yaw) * cosPitch };
}

/**
 * Advance the body one step: turn, accelerate along the ground, fall, and slide along whatever it hits.
 * Returns false when the player fell off the island and should be put back on it.
 */
export function stepPlayer(player, world, dt, controls) {
  player.yaw -= controls.lookX;
  player.pitch = Math.max(-1.5, Math.min(1.5, player.pitch - controls.lookY));

  const speed = controls.sprint ? PLAYER.sprint : PLAYER.speed;
  const forward = (controls.forward ? 1 : 0) - (controls.back ? 1 : 0);
  const strafe = (controls.right ? 1 : 0) - (controls.left ? 1 : 0);
  const sin = Math.sin(player.yaw);
  const cos = Math.cos(player.yaw);
  let wx = -sin * forward + cos * strafe;
  let wz = -cos * forward - sin * strafe;
  const length = Math.hypot(wx, wz);
  if (length > 0) {
    wx = (wx / length) * speed;
    wz = (wz / length) * speed;
  }

  const react = player.onGround ? 16 : 6;
  player.vx += (wx - player.vx) * Math.min(1, react * dt);
  player.vz += (wz - player.vz) * Math.min(1, react * dt);
  player.vy -= PLAYER.gravity * dt;
  if (controls.jump && player.onGround) {
    player.vy = PLAYER.jump;
    player.onGround = false;
  }

  // Axis by axis, so a wall stops one direction and the body slides along it.
  const nextX = player.x + player.vx * dt;
  if (blocked(world, nextX, player.y, player.z)) player.vx = 0;
  else player.x = nextX;

  const nextZ = player.z + player.vz * dt;
  if (blocked(world, player.x, player.y, nextZ)) player.vz = 0;
  else player.z = nextZ;

  player.onGround = false;
  const nextY = player.y + player.vy * dt;
  if (blocked(world, player.x, nextY, player.z)) {
    if (player.vy <= 0) player.onGround = true;
    player.vy = 0;
  } else {
    player.y = nextY;
  }

  // The stride counter: distance walked, which the camera turns into a soft step bob.
  player.walk += Math.hypot(player.vx, player.vz) * dt * (player.onGround ? 1 : 0.2);
  return player.y > -24;
}

/** Where a fresh spawn stands: on top of the island's middle column, a little above the turf. */
export function spawnPoint(world) {
  const middle = Math.floor(world.size / 2);
  let x = middle;
  let z = middle;
  // Nudge off any tree that happens to grow at the middle.
  for (let i = 0; i < 12; i += 1) {
    const top = world.topAt(x, z);
    if (top >= 0 && !world.solid(x, top + 1, z)) return { x: x + 0.5, y: top + 1.02, z: z + 0.5, yaw: Math.PI * 0.18 };
    x = middle + (i % 2 === 0 ? 1 : -1) * (1 + Math.floor(i / 2));
  }
  return { x: middle + 0.5, y: 22, z: middle + 0.5, yaw: 0 };
}
