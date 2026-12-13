// input.js — keyboard and mouse, translated into intentions.
//
// Keys move the keeper directly (WASD or arrows, Shift to hurry).
// The mouse is the planner: click a corridor and the keeper walks
// the shortest way there; click again to change your mind. Buttons
// on the title and pause screens are plain rectangles the main
// module registers, hit-tested here so every screen answers the
// mouse the same way.

export class Input {
  constructor(canvas, view) {
    this.canvas = canvas;
    this.view = view;
    this.keys = new Set();
    this.mouse = { x: 0, y: 0, down: false };
    this.clicks = [];
    this.presses = [];
    this.buttons = [];

    window.addEventListener('keydown', (event) => {
      const code = event.code;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
        event.preventDefault();
      }
      if (!event.repeat) this.presses.push(code);
      this.keys.add(code);
    });
    window.addEventListener('keyup', (event) => this.keys.delete(event.code));
    window.addEventListener('blur', () => this.keys.clear());

    canvas.addEventListener('pointermove', (event) => {
      const pos = this.toView(event);
      this.mouse.x = pos.x;
      this.mouse.y = pos.y;
    });
    canvas.addEventListener('pointerdown', (event) => {
      const pos = this.toView(event);
      this.mouse.x = pos.x;
      this.mouse.y = pos.y;
      this.mouse.down = true;
      this.clicks.push(pos);
    });
    window.addEventListener('pointerup', () => {
      this.mouse.down = false;
    });
  }

  toView(event) {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * this.view.width,
      y: ((event.clientY - rect.top) / rect.height) * this.view.height,
    };
  }

  // The keeper's intended direction this frame.
  direction() {
    const k = this.keys;
    const x =
      (k.has('KeyD') || k.has('ArrowRight') ? 1 : 0) -
      (k.has('KeyA') || k.has('ArrowLeft') ? 1 : 0);
    const y =
      (k.has('KeyS') || k.has('ArrowDown') ? 1 : 0) -
      (k.has('KeyW') || k.has('ArrowUp') ? 1 : 0);
    return {
      x,
      y,
      sprint: k.has('ShiftLeft') || k.has('ShiftRight'),
    };
  }

  takeClicks() {
    const clicks = this.clicks;
    this.clicks = [];
    return clicks;
  }

  takePresses() {
    const presses = this.presses;
    this.presses = [];
    return presses;
  }

  // Buttons are re-registered by whichever screen is showing; the
  // renderer draws exactly these rectangles, so what you see is
  // what you can click.
  setButtons(buttons) {
    this.buttons = buttons;
  }

  buttonAt(pos) {
    return this.buttons.find(
      (b) => pos.x >= b.x && pos.x <= b.x + b.w && pos.y >= b.y && pos.y <= b.y + b.h,
    );
  }

  hoveredButton() {
    return this.buttonAt(this.mouse);
  }
}
