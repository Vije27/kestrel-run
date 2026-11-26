// Kestrel Run — pilot input: keyboard state plus a gentle mouse steer.
// Keyboard is primary (arrows or WASD-style keys); if the mouse has moved
// over the canvas recently it steers instead, the way an arcade stick would.

const KEYMAP = {
  pitchUp: ['ArrowUp', 'KeyW'],
  pitchDown: ['ArrowDown', 'KeyS'],
  rollLeft: ['ArrowLeft', 'KeyA'],
  rollRight: ['ArrowRight', 'KeyD'],
  throttleUp: ['ShiftLeft', 'ShiftRight', 'KeyR'],
  throttleDown: ['KeyF'],
};

export function createInput(canvas) {
  const held = new Set();
  const pressed = new Set(); // edge-triggered, consumed by the game loop
  const mouse = { x: 0, y: 0, lastMove: -Infinity, inside: false };

  window.addEventListener('keydown', (event) => {
    if (event.code.startsWith('Arrow') || event.code === 'Space') event.preventDefault();
    if (!held.has(event.code)) pressed.add(event.code);
    held.add(event.code);
  });
  window.addEventListener('keyup', (event) => held.delete(event.code));
  window.addEventListener('blur', () => held.clear());
  canvas.addEventListener('mousemove', (event) => {
    const rect = canvas.getBoundingClientRect();
    mouse.x = (event.clientX - rect.left) / rect.width; // 0..1 across
    mouse.y = (event.clientY - rect.top) / rect.height; // 0..1 down
    mouse.lastMove = performance.now();
    mouse.inside = true;
  });
  canvas.addEventListener('mouseleave', () => {
    mouse.inside = false;
  });
  canvas.addEventListener('mousedown', () => pressed.add('MouseDown'));

  const anyHeld = (codes) => codes.some((code) => held.has(code));

  return {
    /** Continuous stick + throttle state for one frame. */
    sample(now) {
      let pitch = 0;
      let roll = 0;
      if (anyHeld(KEYMAP.pitchUp)) pitch += 1;
      if (anyHeld(KEYMAP.pitchDown)) pitch -= 1;
      if (anyHeld(KEYMAP.rollLeft)) roll -= 1;
      if (anyHeld(KEYMAP.rollRight)) roll += 1;
      // Mouse steers only when the keys are quiet and the pointer is fresh.
      if (pitch === 0 && roll === 0 && mouse.inside && now - mouse.lastMove < 3000) {
        roll = clamp((mouse.x - 0.5) * 2.4, -1, 1);
        pitch = clamp((0.5 - mouse.y) * 2.0, -1, 1);
        if (Math.abs(roll) < 0.08) roll = 0;
        if (Math.abs(pitch) < 0.08) pitch = 0;
      }
      return {
        pitch,
        roll,
        throttleUp: anyHeld(KEYMAP.throttleUp),
        throttleDown: anyHeld(KEYMAP.throttleDown),
      };
    },
    /** True once per physical press of the given code (Enter, KeyP, ...). */
    wasPressed(code) {
      if (!pressed.has(code)) return false;
      pressed.delete(code);
      return true;
    },
    anyPressed() {
      return pressed.size > 0;
    },
    clearPressed() {
      pressed.clear();
    },
  };
}

function clamp(value, lo, hi) {
  return Math.min(hi, Math.max(lo, value));
}
