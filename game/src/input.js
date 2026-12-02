// Keyboard and pointer input. Held keys give a steering direction; the pointer steers the
// ship toward its x; one-shot presses (start or restart, pause, fire) are queued as bit
// flags and taken once by the loop, so a press between two frames is never lost and never
// counted twice. Holding Space or the mouse button keeps firing.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_FIRE = 4;

const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const FIRE = new Set(['Space', 'KeyJ', 'KeyZ']);

export function createInput(target) {
  let left = false;
  let right = false;
  let firing = false;
  let pointerX = null;
  let actions = 0;

  window.addEventListener('keydown', (event) => {
    if (LEFT.has(event.code)) left = true;
    else if (RIGHT.has(event.code)) right = true;
    else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
      firing = true;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (FIRE.has(event.code)) firing = true;
    else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (LEFT.has(event.code)) left = false;
    else if (RIGHT.has(event.code)) right = false;
    else if (FIRE.has(event.code) || CONFIRM.has(event.code)) firing = false;
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    left = false;
    right = false;
    firing = false;
    pointerX = null;
  });
  target.addEventListener('pointerdown', (event) => {
    actions |= ACTION_CONFIRM;
    firing = true;
    pointerX = event.clientX;
  });
  target.addEventListener('pointermove', (event) => {
    if (event.buttons > 0 || event.pointerType === 'mouse') pointerX = event.clientX;
  });
  target.addEventListener('pointerup', () => {
    firing = false;
  });

  return {
    /** -1 for left, 1 for right, 0 for neither or both. */
    direction() {
      return (right ? 1 : 0) - (left ? 1 : 0);
    },
    /** The pointer's x in CSS pixels, or null when it has not steered yet. */
    pointerX() {
      return pointerX;
    },
    firing() {
      return firing;
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
