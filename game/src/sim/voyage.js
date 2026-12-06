// One voyage of the Lantern Moth: the sector, the ship, the reactor clock, survey data and
// credits, the log, the plotted route, docking at Kestrel Waystation and how the voyage ends.
import { CLOCK, SCAN, STATION, SHIP, TRAIL_SECONDS, BREADCRUMB_SECONDS, SECTOR, DEPOT } from '../config.js';
import { createRandom } from '../random.js';
import { createSector } from './sector.js';
import { createShip, stepShip, speedOf } from './ship.js';
import { chartNearby, stepScan } from './scanner.js';
import { spawnExhaust, spawnSparks, stepParticles } from './particles.js';
import { createFeedback, feedbackHit, feedbackDiscovery, feedbackBank, feedbackCache, feedbackRift, stepFeedback } from './feedback.js';
import { createCaches, stepCaches } from './caches.js';
import { createRift, stepRift } from './rift.js';

export const EV_SCAN_DONE = 1;
export const EV_HIT = 2;
export const EV_OVER = 4;
export const EV_CHARTED = 8;
export const EV_WAYPOINT = 16;
export const EV_CACHE = 32;
export const EV_RESERVE = 64;
export const EV_DEPOT = 128;
export const EV_RIFT = 256;   // the Rift took hold
export const EV_JUMP = 512;   // the Moth was moved across the Reach

export function createVoyage(seed) {
  const sector = createSector(seed);
  const state = {
    seed, sector,
    ship: createShip(),
    time: 0,
    credits: 150,
    data: 0,
    banked: 0,
    log: [],
    route: [],
    scan: null,
    card: null,
    toast: null,
    lastReveal: null,
    docked: false,
    over: null,
    particles: [],
    trail: [],
    breadcrumbs: [{ x: 0, y: 90 }],
    crumbClock: 0,
    adriftClock: 0,
    stats: { scans: 0, distance: 0, fuelBurned: 0, hullLost: 0, fuelBought: 0, hullBought: 0 },
    fxRandom: createRandom(seed * 31 + 7),
    fb: createFeedback(),
    caches: createCaches(seed, sector),
    reserveUsed: false,
    rift: createRift(seed),
    fueling: null,      // { depot, amount } while a depot is filling the tank
  };
  state.fb.shown.credits = state.credits;
  chartNearby(state);
  // Kestrel's own survey hands over the nearest few worlds, so the first look at the star map
  // already offers a choice of where to fly (the sensor range itself is unchanged).
  sector.planets.filter((p) => !p.hidden).sort((a, b) => Math.hypot(a.x, a.y) - Math.hypot(b.x, b.y))
    .slice(0, STATION.chartOnLaunch).forEach((p) => { p.charted = true; });
  state.log.push({ day: 1, find: 'depart', title: 'Departed Kestrel Waystation', world: 'Veil Reach survey begins', fx: { fuel: 0, hull: 0, data: 0 }, note: '', color: '#9fb4c8' });
  return state;
}

export function dayOf(state) {
  return Math.min(CLOCK.voyageDays, Math.floor(state.time / CLOCK.daySeconds) + 1);
}

export function daysLeft(state) {
  return Math.max(0, CLOCK.voyageDays - state.time / CLOCK.daySeconds);
}

export function nearStation(state) {
  const st = state.sector.station;
  return Math.hypot(st.x - state.ship.x, st.y - state.ship.y) < STATION.dockRange;
}

export function canDock(state) {
  return !state.docked && nearStation(state) && speedOf(state.ship) < STATION.dockSpeed;
}

/** Dock: survey data is banked into credits at once. */
export function dock(state) {
  if (!canDock(state)) return false;
  state.docked = true;
  state.ship.vx = 0;
  state.ship.vy = 0;
  state.scan = null;
  if (state.data > 0) {
    state.log.unshift({ day: dayOf(state), find: 'bank', title: `Banked ${state.data} cr of survey data`, world: 'Kestrel Waystation', fx: { fuel: 0, hull: 0, data: 0 }, note: '', color: '#ffd36b' });
  }
  feedbackBank(state.fb, state.data);
  state.credits += state.data;
  state.banked += state.data;
  state.data = 0;
  if (state.route[0] === 'station') state.route.shift();
  return true;
}

export function undock(state) {
  state.docked = false;
  state.ship.vy = -60;
}

/** Buy as much fuel as credits allow, up to a full tank. */
/**
 * What the dock would sell right now: `want` is the gap to a full tank (or hull), `units` what the
 * credits on hand cover, `cost` their price. buyFuel/buyHull take exactly `units`, so the dock
 * panel can quote the same numbers.
 */
export function fuelQuote(state) {
  const want = Math.max(0, Math.floor(SHIP.fuelMax - state.ship.fuel));
  const units = Math.min(want, Math.floor(state.credits / STATION.fuelPrice));
  return { want, units, cost: units * STATION.fuelPrice };
}

export function hullQuote(state) {
  const want = Math.max(0, Math.floor(SHIP.hullMax - state.ship.hull));
  const units = Math.min(want, Math.floor(state.credits / STATION.hullPrice));
  return { want, units, cost: units * STATION.hullPrice };
}

export function buyFuel(state) {
  const want = Math.floor(SHIP.fuelMax - state.ship.fuel);
  const units = Math.min(want, Math.floor(state.credits / STATION.fuelPrice));
  state.ship.fuel += units;
  state.credits -= units * STATION.fuelPrice;
  state.stats.fuelBought += units;
  return units;
}

export function buyHull(state) {
  const want = Math.floor(SHIP.hullMax - state.ship.hull);
  const units = Math.min(want, Math.floor(state.credits / STATION.hullPrice));
  state.ship.hull += units;
  state.credits -= units * STATION.hullPrice;
  state.stats.hullBought += units;
  return units;
}

export function endVoyage(state, reason) {
  if (state.over) return;
  const unbankedKept = reason === 'retired' ? state.data : Math.floor(state.data / 2);
  state.over = {
    reason,
    day: dayOf(state),
    unbanked: state.data,
    unbankedKept,
    score: state.credits + unbankedKept + state.stats.scans * 25,
  };
}

/** The depot the Moth is close and slow enough to fuel from, if any. */
export function depotInReach(state) {
  const ship = state.ship;
  return (state.sector.depots ?? []).find((d) => Math.hypot(d.x - ship.x, d.y - ship.y) < DEPOT.range) ?? null;
}

/** Depots pour fuel into a slow-moving Moth; the total floats up when the fill ends. */
function stepDepots(state, dt) {
  const ship = state.ship;
  const depot = depotInReach(state);
  const taking = depot && depot.stock > 0 && speedOf(ship) < DEPOT.maxSpeed && ship.fuel < SHIP.fuelMax - 0.01;
  let began = false;
  if (taking) {
    if (!state.fueling || state.fueling.depot !== depot.id) {
      state.fueling = { depot: depot.id, amount: 0 };
      began = true;
    }
    const units = Math.min(DEPOT.rate * dt, depot.stock, SHIP.fuelMax - ship.fuel);
    ship.fuel += units;
    depot.stock -= units;
    state.fueling.amount += units;
  } else if (state.fueling) {
    const got = Math.round(state.fueling.amount);
    if (got > 0) {
      state.fb.floaters.push({ text: `+${got} FUEL · DEPOT`, color: '#ffcf6b', field: 'fuel', slot: 0, t: 0, max: 2.2 });
      state.fb.pops.push({ x: ship.x, y: ship.y, color: '#ffcf6b', t: 0, big: false });
    }
    state.fueling = null;
  }
  return began;
}

/** Advance the voyage one fixed step under the pilot's `controls`; returns event flags. */
export function stepVoyage(state, controls, dt) {
  if (state.over) return 0;
  let events = 0;
  const ship = state.ship;
  if (state.docked) {
    // Docked, the reactor clock is held (state.time does not move); only the banking stream,
    // counters and dock-menu toasts play on.
    stepParticles(state, dt);
    stepFeedback(state.fb, state, dt, 0);
    if (state.toast) {
      state.toast.timer -= dt;
      if (state.toast.timer <= 0) state.toast = null;
    }
    return 0;
  }
  const scanning = !!state.scan;
  const warping = !!(state.rift && state.rift.warp);
  const held = warping ? { thrust: false, retro: false, turn: 0 } : scanning ? { thrust: false, retro: controls.retro, turn: controls.turn } : controls;
  const { burned, damage } = stepShip(ship, held, state.sector, dt);
  const rift = state.rift ? stepRift(state, dt) : null;
  if (rift === 'start') {
    const w = state.rift.warp;
    feedbackRift(state.fb, w);
    events |= EV_RIFT;
  } else if (rift === 'jump') {
    const w = state.rift.warp;
    const where = w.to.star ? `${w.to.star.name} system` : 'the inner Reach';
    state.log.unshift({ day: dayOf(state), find: 'rift', title: 'Thrown through the Rift', world: `Surfaced near ${where}`, fx: { fuel: 0, hull: 0, data: w.reading }, note: '', color: '#c79bff' });
    state.fb.logSlide = 1;
    if (state.fb.banner) state.fb.banner.sub = `Surfaced near ${where} · +${w.reading} rift data`;
    events |= EV_JUMP;
  }
  state.time += dt;
  state.stats.fuelBurned += burned;
  state.stats.hullLost += damage;
  state.stats.distance += speedOf(ship) * dt;
  if (damage > 1.5) {
    spawnSparks(state, state.fxRandom);
    feedbackHit(state.fb, damage);
    events |= EV_HIT;
  }
  // Run dry once and the reserve tank opens, with a course already laid in for home.
  if (ship.fuel <= 0 && !state.reserveUsed) {
    state.reserveUsed = true;
    ship.fuel = SHIP.reserve;
    if (state.route[0] !== 'station') state.route.unshift('station');
    state.toast = { text: 'RESERVE TANK OPEN · COURSE LAID IN FOR KESTREL', color: '#ffcf6b', timer: 4 };
    state.fb.floaters.push({ text: `+${SHIP.reserve} FUEL · RESERVE`, color: '#ffcf6b', field: 'fuel', slot: 0, t: 0, max: 2.4 });
    events |= EV_RESERVE;
  }
  if (ship.thrusting) spawnExhaust(state, state.fxRandom, false);
  if (ship.retro) spawnExhaust(state, state.fxRandom, true);
  stepParticles(state, dt);

  state.trail.push({ x: ship.x, y: ship.y, t: state.time, hot: ship.thrusting });
  while (state.trail.length && state.time - state.trail[0].t > TRAIL_SECONDS) state.trail.shift();
  state.crumbClock += dt;
  if (state.crumbClock >= BREADCRUMB_SECONDS) {
    state.crumbClock = 0;
    state.breadcrumbs.push({ x: ship.x, y: ship.y });
  }

  if (chartNearby(state).length) events |= EV_CHARTED;
  const swept = stepScan(state, dt);
  if (swept) {
    feedbackDiscovery(state.fb, state, swept, state.log[0], state.fxRandom);
    events |= EV_SCAN_DONE;
  }
  if (stepDepots(state, dt)) events |= EV_DEPOT;
  for (const pick of stepCaches(state, dt)) {
    feedbackCache(state.fb, pick, state.fxRandom);
    state.lastCache = pick;
    events |= EV_CACHE;
  }
  let heat = 0;
  for (const star of state.sector.stars) {
    const reach = star.r + SECTOR.coronaMargin + 160;
    const d = Math.hypot(star.x - ship.x, star.y - ship.y);
    heat = Math.max(heat, Math.min(1, (reach - d) / (reach - star.r)));
  }
  stepFeedback(state.fb, state, dt, heat);

  // Reaching the next waypoint drops it from the plotted route.
  if (state.route.length) {
    const next = state.sector.byId.get(state.route[0]);
    const reach = (next.r ?? 40) + SCAN.range;
    if (Math.hypot(next.x - ship.x, next.y - ship.y) < reach && (next.scanned || next.id === 'station' || next.planets || next.stock !== undefined)) {
      state.route.shift();
      events |= EV_WAYPOINT;
    }
  }

  if (state.card) {
    state.card.timer -= dt;
    if (state.card.timer <= 0) state.card = null;
  }
  if (state.toast) {
    state.toast.timer -= dt;
    if (state.toast.timer <= 0) state.toast = null;
  }

  if (ship.fuel <= 0 && speedOf(ship) < 6 && !nearStation(state)) state.adriftClock += dt;
  else state.adriftClock = 0;

  if (ship.hull <= 0) endVoyage(state, 'hull');
  else if (state.time >= CLOCK.voyageDays * CLOCK.daySeconds) endVoyage(state, 'clock');
  else if (state.adriftClock > 3) endVoyage(state, 'adrift');
  if (state.over) events |= EV_OVER;
  return events;
}
