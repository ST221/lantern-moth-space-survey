// Keyboard, mouse and touch: held keys steer the ship, pressed keys become one-shot commands, and
// the mouse plots waypoints on the star map. On a touch screen a stick and buttons (ui/touch.js)
// feed the same controls and commands; taps elsewhere arrive as clicks.
import { touchButtonAt } from './ui/touch.js';

const HELD = {
  thrust: ['KeyW', 'ArrowUp'],
  retro: ['KeyS', 'ArrowDown'],
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
};

const COMMANDS = {
  KeyE: 'scan', Space: 'scan',
  KeyM: 'map', Tab: 'map',
  KeyF: 'dock',
  KeyP: 'pause', Escape: 'escape',
  Enter: 'confirm', NumpadEnter: 'confirm',
  Digit1: 'buyFuel', Digit2: 'buyHull', Digit3: 'retire',
  KeyC: 'clearRoute', KeyR: 'restart',
  KeyH: 'home',
  KeyN: 'newSector',
  Digit0: 'mute', Numpad0: 'mute',
};

export function createInput(canvas, touchLayoutNow = () => ({ buttons: [] })) {
  const down = new Set();
  const queue = [];
  const mouse = { x: -1, y: -1, clicks: [] };
  // Touch: whether one has been seen, the stick in use, held buttons by pointer, and a brief
  // light on buttons just tapped.
  const touch = { enabled: false, stick: null, holds: new Map(), flash: new Map() };
  // Mobile star map: one finger drags the view; it is a tap (a click) only if it lifts unmoved.
  const pan = { x: 0, y: 0 };
  let panPtr = null;
  let lastTouch = -1e9;
  canvas.style.touchAction = 'none';
  window.addEventListener('keydown', (e) => {
    if (COMMANDS[e.code] || Object.values(HELD).some((codes) => codes.includes(e.code))) e.preventDefault();
    if (!e.repeat && COMMANDS[e.code]) queue.push(COMMANDS[e.code]);
    down.add(e.code);
  });
  window.addEventListener('keyup', (e) => down.delete(e.code));
  window.addEventListener('blur', () => down.clear());
  const toCanvas = (e) => {
    const rect = canvas.getBoundingClientRect();
    const k = canvas.uiScale || 1;
    return { x: (e.clientX - rect.left) / k, y: (e.clientY - rect.top) / k };
  };
  canvas.addEventListener('mousemove', (e) => Object.assign(mouse, toCanvas(e)));
  canvas.addEventListener('mousedown', (e) => {
    // Browsers follow a tap with a copy as mouse events: the touch handler has already taken it.
    if (performance.now() - lastTouch < 800) return;
    const p = toCanvas(e);
    mouse.clicks.push({ ...p, button: e.button });
  });
  const local = (e) => {
    const rect = canvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };
  canvas.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'touch') return;
    e.preventDefault();
    touch.enabled = true;
    lastTouch = performance.now();
    const p = local(e);
    const layout = touchLayoutNow();
    const btn = touchButtonAt(layout, p.x, p.y);
    if (btn) {
      if (btn.hold) touch.holds.set(e.pointerId, btn.hold);
      else {
        queue.push(btn.cmd);
        touch.flash.set(btn.cmd, performance.now() + 180);
      }
      return;
    }
    // A tap on the menu sheet between its rows must not reach the small console menu under it.
    const sh = layout.sheet;
    if (sh && p.x >= sh.x && p.x <= sh.x + sh.w && p.y >= sh.y && p.y <= sh.y + sh.h) return;
    const rect = canvas.getBoundingClientRect();
    if (layout.stick && p.x < rect.width * 0.5 && p.y > rect.height * 0.22 && !touch.stick) {
      touch.stick = { id: e.pointerId, ox: p.x, oy: p.y, x: p.x, y: p.y, r: layout.stick.r };
      return;
    }
    if (layout.pan && !panPtr) {
      panPtr = { id: e.pointerId, x0: p.x, y0: p.y, x: p.x, y: p.y, moved: false };
      return;
    }
    if (layout.tap) {
      queue.push(layout.tap);
      return;
    }
    if (!layout.stick) {
      const c = toCanvas(e);
      Object.assign(mouse, c);
      mouse.clicks.push({ ...c, button: 0 });
    }
  }, { passive: false });
  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'touch') return;
    lastTouch = performance.now();
    if (touch.stick && touch.stick.id === e.pointerId) Object.assign(touch.stick, local(e));
    if (panPtr && panPtr.id === e.pointerId) {
      const p = local(e);
      if (Math.hypot(p.x - panPtr.x0, p.y - panPtr.y0) > 8) panPtr.moved = true;
      if (panPtr.moved) {
        pan.x += p.x - panPtr.x;
        pan.y += p.y - panPtr.y;
      }
      panPtr.x = p.x;
      panPtr.y = p.y;
    }
  });
  const release = (e) => {
    if (e.pointerType !== 'touch') return;
    lastTouch = performance.now();
    touch.holds.delete(e.pointerId);
    if (touch.stick && touch.stick.id === e.pointerId) touch.stick = null;
    if (panPtr && panPtr.id === e.pointerId) {
      if (!panPtr.moved && e.type === 'pointerup') {
        const k = canvas.uiScale || 1;
        mouse.clicks.push({ x: panPtr.x0 / k, y: panPtr.y0 / k, button: 0 });
      }
      panPtr = null;
    }
  };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  const held = (name) => HELD[name].some((code) => down.has(code)) || [...touch.holds.values()].includes(name);
  return {
    mouse,
    touch,
    /**
     * Held controls. With the touch stick in use, the Moth turns toward where it points and
     * burns once it faces that way and the stick is pushed past a third of its reach.
     */
    controls(ship = null) {
      const c = { thrust: held('thrust'), retro: held('retro'), turn: (held('right') ? 1 : 0) - (held('left') ? 1 : 0) };
      const st = touch.stick;
      if (st && ship) {
        const dx = st.x - st.ox, dy = st.y - st.oy;
        const m = Math.min(1, Math.hypot(dx, dy) / st.r);
        if (m > 0.18) {
          let diff = Math.atan2(dy, dx) - ship.angle;
          diff = Math.atan2(Math.sin(diff), Math.cos(diff));
          if (!c.turn && Math.abs(diff) > 0.07) c.turn = Math.sign(diff);
          if (m > 0.35 && Math.abs(diff) < 0.5) c.thrust = true;
        }
      }
      return c;
    },
    /** Drag distance on the mobile star map since the last call (CSS px). */
    takePan() {
      const d = { x: pan.x, y: pan.y };
      pan.x = 0;
      pan.y = 0;
      return d;
    },
    takeCommands() {
      return queue.splice(0, queue.length);
    },
    takeClicks() {
      return mouse.clicks.splice(0, mouse.clicks.length);
    },
  };
}
