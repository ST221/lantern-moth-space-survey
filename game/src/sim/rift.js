// The Rift: torn space just past the rim. Fly far enough out and it takes hold, draws the Moth
// in and throws her across the Reach to the edge of a random system with worlds still to survey,
// paying a reading of rift data for the trip. Its own seeded generator keeps jumps repeatable.
import { RIFT, SECTOR } from '../config.js';
import { createRandom } from '../random.js';
import { chartNearby } from './scanner.js';

/** Distance from Kestrel in the Reach's squashed (elliptical) measure: the rim is a circle in it. */
export function rimDistance(x, y) {
  return Math.hypot(x, y / 0.72);
}

export function createRift(seed) {
  return { random: createRandom(seed * 6151 + 29), jumps: 0, warp: null };
}

function clear(sector, x, y) {
  if (rimDistance(x, y) > SECTOR.rimRadius - 400) return false;
  for (const st of sector.stars) if (Math.hypot(st.x - x, st.y - y) < st.r + 420) return false;
  for (const p of sector.planets) if (Math.hypot(p.x - x, p.y - y) < p.r + 120) return false;
  for (const b of sector.belts) for (const r of b.rocks) if (Math.hypot(r.x - x, r.y - y) < r.r + 80) return false;
  return true;
}

/** Where the Rift sets the Moth down: beside a random system that still has worlds to survey. */
function pickLanding(rift, state) {
  const { random } = rift;
  const sector = state.sector;
  const open = sector.stars.filter((st) => !st.companion && st.planets.some((id) => !sector.byId.get(id).scanned));
  const pool = open.length ? open : sector.stars.filter((st) => !st.companion);
  for (let tries = 0; tries < 40; tries += 1) {
    const star = pool[Math.floor(random() * pool.length)];
    const a = random() * Math.PI * 2;
    const d = (star.reach ?? 900) + random.range(250, 600);
    const x = star.x + Math.cos(a) * d, y = star.y + Math.sin(a) * d;
    if (clear(sector, x, y)) return { x, y, star };
  }
  const a = random() * Math.PI * 2;
  return { x: Math.cos(a) * 2600, y: Math.sin(a) * 2600 * 0.72, star: null };
}

/** How hard the Rift is drawing the Moth outward (0..1), from her distance to its edge. */
export function riftPull(ship) {
  const gap = RIFT.edge - rimDistance(ship.x, ship.y);
  return Math.max(0, Math.min(1, 1 - gap / RIFT.pull));
}

/**
 * Step the Rift. Returns 'start' when a jump begins, 'jump' at the instant the Moth is moved,
 * 'end' when she is released, or null.
 */
export function stepRift(state, dt) {
  const rift = state.rift;
  const ship = state.ship;
  if (rift.warp) {
    const w = rift.warp;
    const before = w.t;
    w.t += dt;
    // Held in the tunnel: no burns, no drift.
    ship.vx = w.moved ? Math.cos(ship.angle) * 60 : ship.vx * 0.9;
    ship.vy = w.moved ? Math.sin(ship.angle) * 60 : ship.vy * 0.9;
    if (!w.moved && w.t >= RIFT.seconds / 2) {
      w.moved = true;
      ship.x = w.to.x;
      ship.y = w.to.y;
      ship.angle = w.to.star ? Math.atan2(w.to.star.y - w.to.y, w.to.star.x - w.to.x) : ship.angle;
      ship.vx = 0;
      ship.vy = 0;
      state.trail.length = 0;
      state.particles.length = 0;
      state.route = state.route.filter((id) => id === 'station' || !state.sector.byId.get(id)?.scanned);
      chartNearby(state);
      return 'jump';
    }
    if (w.t >= RIFT.seconds) {
      rift.warp = null;
      return 'end';
    }
    return before === 0 ? null : null;
  }
  // Drawn outward near the edge...
  const pull = riftPull(ship);
  if (pull > 0) {
    const d = rimDistance(ship.x, ship.y) || 1;
    const nx = ship.x / d, ny = (ship.y / 0.72) / d;
    const len = Math.hypot(nx, ny) || 1;
    ship.vx += (nx / len) * RIFT.pullMax * pull * dt;
    ship.vy += (ny / len) * RIFT.pullMax * pull * dt;
  }
  // ...and taken once she crosses it.
  if (rimDistance(ship.x, ship.y) >= RIFT.edge) {
    const to = pickLanding(rift, state);
    const reading = Math.max(20, Math.round(RIFT.reading / 2 ** rift.jumps));
    rift.jumps += 1;
    rift.warp = { t: 0, from: { x: ship.x, y: ship.y }, to, moved: false, reading };
    state.scan = null;
    state.data += reading;
    return 'start';
  }
  return null;
}
