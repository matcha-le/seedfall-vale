// Everything the player touches: WASD and shift, the number keys and the wheel for the hotbar, the
// mouse for looking and for the two buttons, all of it live only while the pointer is locked to the
// canvas. Nothing here knows what a click means; the game asks and decides.
import { PLAYER } from './config.js';

export function createInput(canvas) {
  const keys = new Set();
  const state = {
    keys,
    look: { x: 0, y: 0 },
    slot: 0,
    slotPending: -1,
    mine: false,
    place: false,
    wheel: 0,
    locked: false,
    onLockChange: null,
  };

  const held = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'ShiftLeft', 'ShiftRight']);

  window.addEventListener('keydown', (event) => {
    if (held.has(event.code)) event.preventDefault();
    if (event.repeat) return;
    keys.add(event.code);
    if (/^Digit[1-4]$/.test(event.code)) state.slotPending = Number(event.code.slice(5)) - 1;
  });
  window.addEventListener('keyup', (event) => keys.delete(event.code));
  window.addEventListener('blur', () => {
    keys.clear();
    state.mine = false;
    state.place = false;
    // Drop any half-turned look and any queued hotbar press: a lost window should not kick the view.
    state.look.x = 0;
    state.look.y = 0;
    state.wheel = 0;
    state.slotPending = -1;
  });

  canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  canvas.addEventListener('mousedown', (event) => {
    if (!state.locked) return;
    if (event.button === 0) state.mine = true;
    if (event.button === 2) state.place = true;
  });
  window.addEventListener('mouseup', (event) => {
    if (event.button === 0) state.mine = false;
    if (event.button === 2) state.place = false;
  });
  window.addEventListener('mousemove', (event) => {
    if (!state.locked) return;
    state.look.x += event.movementX * PLAYER.mouse;
    state.look.y += event.movementY * PLAYER.mouse;
  });
  canvas.addEventListener(
    'wheel',
    (event) => {
      if (!state.locked) return;
      event.preventDefault();
      state.wheel += Math.sign(event.deltaY);
    },
    { passive: false },
  );

  document.addEventListener('pointerlockchange', () => {
    state.locked = document.pointerLockElement === canvas;
    if (!state.locked) {
      state.mine = false;
      state.place = false;
      state.look.x = 0;
      state.look.y = 0;
    }
    state.onLockChange?.(state.locked);
  });

  return {
    state,
    requestLock() {
      canvas.requestPointerLock?.();
    },
    exitLock() {
      document.exitPointerLock?.();
    },
    /** The look movement since the last frame, then forget it. */
    takeLook() {
      const look = { x: state.look.x, y: state.look.y };
      state.look.x = 0;
      state.look.y = 0;
      return look;
    },
    /** The hotbar slot the player asked for since the last frame, or -1. */
    takeSlot() {
      const wheel = state.wheel;
      state.wheel = 0;
      if (state.slotPending >= 0) {
        state.slot = state.slotPending;
        state.slotPending = -1;
      } else if (wheel !== 0) {
        state.slot = (state.slot + (wheel > 0 ? 1 : -1) + 4) % 4;
      }
      return state.slot;
    },
  };
}
