// The screenshot scenes behind ?shot=cover|voyage|scan|cruise|salvage|impact|corona|bank|map|discovery|report (&moment=s after a sweep). Each one flies a real voyage
// from a fresh sector under the autopilot (same controls, same fuel, same clock, same scans
// as a player), stopping at the moment the scene needs, so the same seed gives the same frame.
import { STEP, CLOCK, RIFT, SCAN, FLIGHT_LEAN, FLIGHT_LEAN_CARD } from './config.js';
import { createFeedback } from './sim/feedback.js';
import { createVoyage, stepVoyage, dock, undock, buyFuel, buyHull, endVoyage, daysLeft, EV_HIT, EV_CACHE, EV_RIFT } from './sim/voyage.js';
import { startScan } from './sim/scanner.js';
import { steerTo } from './sim/autopilot.js';
import { estimateLeg } from './sim/route.js';
import { followShip, focusOf } from './art/scene.js';
import { openSky } from './ui/hud.js';
import { SCREEN } from './render.js';

/** Fly to `target` and settle beside it; `watch(state)` may return true to stop mid-flight. */
function flyTo(state, target, stopAt, watch, maxSeconds = 45) {
  for (let i = 0; i < maxSeconds / STEP; i += 1) {
    const c = steerTo(state.ship, target, stopAt, 440, state.sector);
    stepVoyage(state, c, STEP);
    if (state.over) return 'over';
    if (watch && watch(state)) return 'watched';
    if (c.arrived) return 'arrived';
  }
  return 'timeout';
}

/** Move the ship for a staged moment: a clean wake, no card or banner left from before. */
function placeShip(state, fields) {
  Object.assign(state.ship, fields);
  state.trail.length = 0;
  state.particles.length = 0;
  state.card = null;
  const shown = state.fb.shown;
  state.fb = createFeedback();
  Object.assign(state.fb.shown, shown, { data: state.data });
}

/** Hold still and sweep the nearest world to completion. */
function sweep(state, watch) {
  if (!startScan(state)) return 'failed';
  while (state.scan) {
    stepVoyage(state, { thrust: false, retro: true, turn: 0 }, STEP);
    if (watch && watch(state)) return 'watched';
  }
  return 'done';
}

/** The next world the pilot heads for: the closest unsurveyed one, echo targets included. */
function nextWorld(state) {
  const s = state.ship;
  return state.sector.planets
    .filter((p) => !p.scanned && (!p.hidden || p.revealed) && !p.skip)
    .sort((a, b) => Math.hypot(a.x - s.x, a.y - s.y) * (a.hidden ? 0.6 : 1) - Math.hypot(b.x - s.x, b.y - s.y) * (b.hidden ? 0.6 : 1))[0];
}

function refitAtKestrel(state, watch) {
  const r = flyTo(state, state.sector.station, 120, watch, 60);
  if (r === 'watched' || r === 'over') return r;
  if (dock(state)) {
    buyFuel(state);
    buyHull(state);
    undock(state);
  }
  return 'done';
}

/**
 * Fly a sensible voyage: survey the nearest worlds, chase echo coordinates, run home to
 * refuel and bank when the tanks or the clock say so. Stops when `watch` says so, after
 * `maxScans` sweeps, or when the voyage ends.
 */
function pilotVoyage(state, { watch, maxScans = Infinity, retire = false } = {}) {
  let guard = 0;
  while (!state.over && state.stats.scans < maxScans && guard < 60) {
    guard += 1;
    const home = estimateLeg(state.ship, state.sector.station);
    const target = nextWorld(state);
    if (!target) break;
    const leg = estimateLeg(state.ship, target);
    const back = estimateLeg(target, state.sector.station);
    const needFuel = (leg.fuel + back.fuel) * 1.7 + 10;
    const needDays = (leg.days + back.days) * 1.4 + CLOCK.scanDays + 3;
    if (state.ship.fuel < needFuel || daysLeft(state) < needDays || state.ship.hull < 50) {
      if (daysLeft(state) < home.days + 3 || daysLeft(state) < needDays) {
        const r = flyTo(state, state.sector.station, 120, watch, 60);
        if (r === 'watched') return r;
        if (retire && dock(state)) endVoyage(state, 'retired');
        return 'home';
      }
      const r = refitAtKestrel(state, watch);
      if (r === 'watched' || r === 'over') return r;
      continue;
    }
    state.route = [target.id];
    const r = flyTo(state, target, target.r + 150, watch);
    if (r === 'watched' || r === 'over') return r;
    if (r === 'timeout') {
      target.skip = true;
      continue;
    }
    const s = sweep(state, watch);
    if (s === 'watched') return s;
    if (s === 'failed') target.skip = true;
    state.route = [];
  }
  return 'done';
}

/**
 * Stage the named scene for `seed` and return the game fields to draw it:
 * { state, screen, hover, time } with the camera moved onto the ship.
 */
export function stageShot(name, seed, camera, coverScans = 3, moment = NaN) {
  const state = createVoyage(seed);
  let screen = SCREEN.FLIGHT;
  let hover = null;
  let frame = null; // a world the camera should take in along with the ship
  if (name === 'map') {
    pilotVoyage(state, { maxScans: 5 });
    const open = state.sector.planets.filter((p) => !p.scanned && p.charted && !p.hidden);
    const near = (o) => (a, b) => Math.hypot(a.x - o.x, a.y - o.y) - Math.hypot(b.x - o.x, b.y - o.y);
    const hidden = state.sector.planets.find((p) => p.hidden && p.revealed && !p.scanned);
    const first = open.slice().sort(near(state.ship))[0];
    // Never the first world again: with no echo target the second stop is the next charted world.
    const second = hidden ? open.filter((p) => p !== first && p.star !== first.star).sort(near(hidden))[0] : open.filter((p) => p !== first).sort(near(first))[0];
    state.route = [first, second, hidden, state.sector.station].filter(Boolean).map((p) => p.id).filter((id, i, all) => all.indexOf(id) === i);
    hover = hidden ?? second ?? null;
    state.card = null;
    screen = SCREEN.MAP;
  } else if (name === 'discovery') {
    pilotVoyage(state, { watch: (s) => s.card && s.card.feature && s.card.entry.find === 'vault' });
    // As in play, the panel opens once the vault's light has reached the ship.
    for (let t = 0; t < 1.8; t += STEP) stepVoyage(state, { thrust: false, retro: true, turn: 0 }, STEP);
    if (!(state.card && state.card.feature)) state.card = state.log[0].planet ? { entry: state.log[0], timer: 7, feature: true } : null;
    screen = SCREEN.FEATURE;
  } else if (name === 'report') {
    pilotVoyage(state, { retire: true });
    if (!state.over) endVoyage(state, 'retired');
    screen = SCREEN.OVER;
  } else if (name === 'impact') {
    // Mid-voyage, a belt rock clips the hull: sparks, shake, crack and the red pulse.
    pilotVoyage(state, { maxScans: 2 });
    const rock = state.sector.belts[0].rocks.slice().sort((a, b) => b.r - a.r)[0];
    placeShip(state, { x: rock.x - 150, y: rock.y, vx: 360, vy: 0, angle: 0 });
    let hit = false;
    for (let i = 0; i < 300 && !hit; i += 1) hit = !!(stepVoyage(state, { thrust: true, retro: false, turn: 0 }, STEP) & EV_HIT);
    for (let t = 0; t < (Number.isFinite(moment) ? moment : 0.08); t += STEP) stepVoyage(state, { thrust: false, retro: false, turn: 0 }, STEP);
  } else if (name === 'corona') {
    // Skimming a sun: the haze around the hull and the burning edges of the screen.
    pilotVoyage(state, { maxScans: 2 });
    const star = state.sector.stars[0];
    placeShip(state, { x: star.x + star.r + 70, y: star.y + 60, vx: 0, vy: -200, angle: -1.6 });
    for (let t = 0; t < 0.6; t += STEP) stepVoyage(state, { thrust: true, retro: false, turn: 0 }, STEP);
  } else if (name === 'bank') {
    // Docked at Kestrel with a hold full of data streaming into the credits counter.
    pilotVoyage(state, { maxScans: 4 });
    flyTo(state, state.sector.station, 120, null, 60);
    dock(state);
    for (let t = 0; t < (Number.isFinite(moment) ? moment : 0.7); t += STEP) stepVoyage(state, { thrust: false, retro: false, turn: 0 }, STEP);
    screen = SCREEN.DOCKED;
  } else if (name.startsWith('tour-')) {
    // A look at one system style up close: ?shot=tour-hole|tour-pulsar|tour-binary|tour-nebula|tour-depot.
    const style = name.slice(5);
    if (style === 'depot') {
      const depot = state.sector.depots[0];
      placeShip(state, { x: depot.x + 180, y: depot.y + 60, vx: 0, vy: 0, angle: Math.PI, fuel: 60 });
      for (let t = 0; t < 1.2; t += STEP) stepVoyage(state, { thrust: false, retro: true, turn: 0 }, STEP);
    } else {
      const star = state.sector.stars.find((st) => st.style === style && !st.companion) ?? state.sector.stars[0];
      const planet = state.sector.byId.get(star.planets[0]);
      const out = Math.atan2(planet.y - star.y, planet.x - star.x);
      const d = star.r + (style === 'binary' ? 620 : 430);
      placeShip(state, { x: star.x + Math.cos(out) * d, y: star.y + Math.sin(out) * d, vx: 0, vy: 0, angle: out + Math.PI });
      for (let t = 0; t < 0.4; t += STEP) stepVoyage(state, { thrust: false, retro: true, turn: 0 }, STEP);
      // Frame the star and the first world together.
      camera.baseZoom = style === 'binary' ? 0.42 : 0.62;
    }
  } else if (name === 'rift' || name === 'rift-jump') {
    // Flying out to the Rift at the edge of the Reach, or caught in its tunnel.
    pilotVoyage(state, { maxScans: 3 });
    const a = -0.6;
    const d = RIFT.edge - 760;
    placeShip(state, { x: Math.cos(a) * d, y: Math.sin(a) * d * 0.72, vx: Math.cos(a) * 160, vy: Math.sin(a) * 160 * 0.72, angle: Math.atan2(Math.sin(a) * 0.72, Math.cos(a)) });
    if (name === 'rift') {
      for (let t = 0; t < 0.8; t += STEP) stepVoyage(state, { thrust: true, retro: false, turn: 0 }, STEP);
    } else {
      let took = false;
      for (let i = 0; i < 1200 && !took; i += 1) took = !!(stepVoyage(state, { thrust: true, retro: false, turn: 0 }, STEP) & EV_RIFT);
      for (let t = 0; t < (Number.isFinite(moment) ? moment : 0.55); t += STEP) stepVoyage(state, { thrust: true, retro: false, turn: 0 }, STEP);
    }
  } else if (name === 'salvage') {
    // A drift of caches around the Moth: one just burst in the lantern, more glowing ahead.
    pilotVoyage(state, { maxScans: 2 });
    placeShip(state, { vx: 150, vy: -40, angle: -0.26, fuel: 52, hull: 70 });
    const s = state.ship;
    const put = (kind, dx, dy, t = 8) => state.caches.list.push({ id: state.caches.nextId++, kind, x: s.x + dx, y: s.y + dy, vx: 0, vy: 0, t, spin: 0.6, drawn: false });
    state.caches.list.length = 0;
    put('fuel', 70, -20);
    put('data', 330, -170);
    put('hull', 480, 40);
    put('bloom', -260, 230);
    put('data', 1300, -300);
    let got = false;
    for (let i = 0; i < 240 && !got; i += 1) got = !!(stepVoyage(state, { thrust: true, retro: false, turn: 0 }, STEP) & EV_CACHE);
    for (let t = 0; t < (Number.isFinite(moment) ? moment : 0.45); t += STEP) stepVoyage(state, { thrust: false, retro: false, turn: 0 }, STEP);
  } else if (name === 'scan') {
    // A sweep in progress: the lantern's beam on the world, sweep fronts running out to it, the
    // world lit, the progress ring part-way round and SWEEPING on the console.
    pilotVoyage(state, { maxScans: coverScans - 1 });
    const target = nextWorld(state);
    flyTo(state, target, target.r + 150);
    // As in play, starting a sweep puts the last survey card away.
    if (startScan(state)) state.card = null;
    const stopAt = Number.isFinite(moment) ? moment : 0.55;
    while (state.scan && state.scan.progress < stopAt) stepVoyage(state, { thrust: false, retro: true, turn: 0 }, STEP);
  } else if (name === 'cover') {
    // The cover: the Moth at full burn for the next world. She coasted in on a slant (a cool blue
    // wake), then lit both engines for it, so the amber stretch of wake bends round toward the
    // world and the nose leads the drift. A real run of the rules, slid onto its final spot.
    pilotVoyage(state, { maxScans: coverScans });
    const target = nextWorld(state);
    const after = state.sector.planets.filter((p) => !p.scanned && p.id !== target.id && !p.hidden)
      .sort((a, b) => Math.hypot(a.x - target.x, a.y - target.y) - Math.hypot(b.x - target.x, b.y - target.y))[0];
    state.route = [target.id, after ? after.id : 'station', 'station'].filter((id, i, all) => all.indexOf(id) === i);
    const dir = -0.55; // flying right and up the screen, toward the world
    const coast = 1.0, burn = 0.75;
    // The run starts back along the approach, with the caches set aside so none is collected on
    // the way (they are put back after): the frame shows the burn, not a pickup.
    const caches = state.caches.list.splice(0);
    placeShip(state, { x: target.x - Math.cos(dir) * 1100, y: target.y - Math.sin(dir) * 1100 + 260, vx: Math.cos(dir + 1.05) * 235, vy: Math.sin(dir + 1.05) * 235, angle: dir, fuel: Math.max(state.ship.fuel, 96) });
    for (let t = 0; t < coast + burn; t += STEP) {
      const burning = t >= coast;
      // Coasting, the nose swings round to the world; burning, it holds there.
      const turn = burning ? 0 : Math.max(-1, Math.min(1, (dir - state.ship.angle) * 4));
      stepVoyage(state, { thrust: burning, retro: false, turn }, STEP);
    }
    // Slide the whole run (wake and exhaust with it) so the Moth ends just outside the world's
    // sweep range, on the line she is flying.
    const head = Math.atan2(state.ship.vy, state.ship.vx);
    const gap = target.r + SCAN.range + 20;
    const dx = target.x - Math.cos(head) * gap - state.ship.x, dy = target.y - Math.sin(head) * gap - state.ship.y;
    for (const o of [state.ship, ...state.trail, ...state.particles]) {
      o.x += dx;
      o.y += dy;
    }
    state.caches.list.push(...caches);
    frame = target;
  } else if (name === 'cruise') {
    // The Moth burning hard for the next world with its wake curling away behind.
    pilotVoyage(state, { maxScans: coverScans });
    const target = nextWorld(state);
    const after = state.sector.planets.filter((p) => !p.scanned && p.id !== target.id && !p.hidden)
      .sort((a, b) => Math.hypot(a.x - target.x, a.y - target.y) - Math.hypot(b.x - target.x, b.y - target.y))[0];
    state.route = [target.id, after.id, 'station'];
    let burning = 0;
    flyTo(state, target, target.r + 150, (s) => {
      burning = s.ship.thrusting ? burning + 1 : 0;
      const gap = Math.hypot(target.x - s.ship.x, target.y - s.ship.y) - target.r;
      return burning > 6 && gap < 520;
    });
    state.card = { entry: state.log.find((e) => e.planet), timer: 5.5, feature: false };
  } else {
    // The cover: the instant a sweep answers. Light streams from the world into the lantern,
    // the gain pops above the ship on its way to the counter, and the banner lands.
    pilotVoyage(state, { maxScans: coverScans - 1 });
    const target = nextWorld(state);
    const after = state.sector.planets.filter((p) => !p.scanned && p.id !== target.id && !p.hidden)
      .sort((a, b) => Math.hypot(a.x - target.x, a.y - target.y) - Math.hypot(b.x - target.x, b.y - target.y))[0];
    flyTo(state, target, target.r + 150);
    state.route = [after.id, 'station'];
    sweep(state);
    const settle = Number.isFinite(moment) ? moment : 0.95;
    for (let t = 0; t < settle; t += STEP) stepVoyage(state, { thrust: false, retro: true, turn: 0 }, STEP);
  }
  camera.lean = state.card ? FLIGHT_LEAN_CARD : FLIGHT_LEAN;
  followShip(camera, state.ship, 0, true, state.sector, focusOf(state));
  if (frame) {
    // The Moth low and left in the open sky, the bend of her wake behind her, the world ahead.
    const sky = openSky(camera.w, camera.h);
    camera.zoom = camera.baseZoom;
    camera.x = state.ship.x - (sky.x + sky.w * 0.34 - camera.w / 2) / camera.zoom;
    camera.y = state.ship.y - (sky.y + sky.h * 0.7 - camera.h / 2) / camera.zoom;
  }
  return { state, screen, hover, time: state.time };
}
