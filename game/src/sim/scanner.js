// The lantern scanner: charting worlds as they come into sensor range, holding a sweep on a
// world close by, and resolving what it finds into fuel, hull, data and new coordinates.
import { SCAN, CLOCK, SHIP } from '../config.js';
import { DISCOVERY } from './discoveries.js';
import { speedOf } from './ship.js';

/** Chart every world within sensor range of the ship (hidden worlds need half the range). */
export function chartNearby(state) {
  const charted = [];
  for (const planet of state.sector.planets) {
    if (planet.charted) continue;
    const reach = planet.hidden ? SCAN.sensorRange * 0.55 : SCAN.sensorRange;
    if (Math.hypot(planet.x - state.ship.x, planet.y - state.ship.y) < reach) {
      planet.charted = true;
      charted.push(planet);
    }
  }
  return charted;
}

/** The closest unscanned world the ship is near enough to sweep, or null. */
export function scannableWorld(state) {
  let best = null, bestGap = Infinity;
  for (const planet of state.sector.planets) {
    if (planet.scanned) continue;
    const gap = Math.hypot(planet.x - state.ship.x, planet.y - state.ship.y) - planet.r;
    if (gap < SCAN.range && gap < bestGap) {
      best = planet;
      bestGap = gap;
    }
  }
  return best;
}

/** Why a scan cannot start right now, or '' when it can. */
export function scanBlocker(state) {
  if (!scannableWorld(state)) return 'NO WORLD IN SWEEP RANGE';
  if (speedOf(state.ship) > SCAN.maxSpeed) return 'TOO FAST TO SWEEP';
  return '';
}

export function startScan(state) {
  if (state.scan || scanBlocker(state)) return false;
  state.scan = { target: scannableWorld(state).id, progress: 0 };
  return true;
}

/** Advance a running sweep; returns the planet when the sweep completes, else null. */
export function stepScan(state, dt) {
  if (!state.scan) return null;
  const planet = state.sector.byId.get(state.scan.target);
  const gap = Math.hypot(planet.x - state.ship.x, planet.y - state.ship.y) - planet.r;
  if (gap > SCAN.range * 1.35) {
    state.scan = null;
    state.toast = { text: 'SWEEP LOST — DRIFTED OUT OF RANGE', color: '#ff8a6b', timer: 2.5 };
    return null;
  }
  state.scan.progress += dt / SCAN.seconds;
  if (state.scan.progress < 1) return null;
  state.scan = null;
  resolveFind(state, planet);
  return planet;
}

/** Apply a world's find to the voyage and write it into the survey log. */
export function resolveFind(state, planet) {
  const ship = state.ship;
  const fx = planet.effect;
  planet.scanned = true;
  planet.charted = true;
  state.time += CLOCK.scanDays * CLOCK.daySeconds;
  ship.fuel = Math.min(SHIP.fuelMax, ship.fuel + fx.fuel);
  ship.hull = Math.max(0, Math.min(100, ship.hull + fx.hull));
  state.data += fx.data;
  state.stats.scans += 1;
  let note = '';
  if (fx.reveal) {
    const hidden = state.sector.planets
      .filter((p) => p.hidden && !p.revealed)
      .sort((a, b) => Math.hypot(a.x - planet.x, a.y - planet.y) - Math.hypot(b.x - planet.x, b.y - planet.y))[0];
    if (hidden) {
      hidden.revealed = true;
      hidden.charted = true;
      note = `Coordinates: ${hidden.name}`;
      state.lastReveal = hidden.id;
    } else note = 'The echo answers itself. Nothing new.';
  }
  if (fx.lens) {
    let count = 0;
    for (const p of state.sector.planets) {
      if (!p.charted && !p.hidden && Math.hypot(p.x - planet.x, p.y - planet.y) < 4600) {
        p.charted = true;
        count += 1;
      }
    }
    note = count ? `${count} worlds charted through the lens` : 'Every world in view already charted';
  }
  const kind = DISCOVERY[planet.find];
  const title = planet.find === 'wreck' ? `Wreck of the ${planet.wreck}` : kind.title;
  const entry = { day: Math.floor(state.time / CLOCK.daySeconds) + 1, find: planet.find, title, world: planet.name, planet: planet.id, fx, note, color: kind.color };
  state.log.unshift(entry);
  state.card = { entry, timer: SCAN.cardSeconds, feature: ['beacon', 'vault', 'lens'].includes(planet.find) };
  return entry;
}
