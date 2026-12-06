// Caches: fuel cells, hull patches and data shards lying in little drifts across the Veil, plus
// the rare lantern bloom that tops up everything at once. They are laid out once when a voyage
// begins, spread evenly over the Reach (richer the further out from Kestrel), and never come back: a drift
// the Moth has swept is empty for the rest of the voyage. The lantern draws a cache in once she is
// close, and quick pickups chain for bonus data. Their own seeded generator keeps them repeatable.
import { CACHE, SHIP, SECTOR, STATION, RIFT } from '../config.js';
import { rimDistance } from './rift.js';
import { createRandom } from '../random.js';

export const CACHE_KINDS = {
  fuel: { label: 'FUEL CELL', color: '#ffcf6b' },
  hull: { label: 'HULL PATCH', color: '#8ff0a4' },
  data: { label: 'DATA SHARD', color: '#7fe0ff' },
  bloom: { label: 'LANTERN BLOOM', color: '#ff9de2' },
};

function clearOfBodies(sector, x, y) {
  if (rimDistance(x, y) > RIFT.edge - 250) return false;
  if (Math.hypot(sector.station.x - x, sector.station.y - y) < STATION.dockRange + 60) return false;
  for (const star of sector.stars) if (Math.hypot(star.x - x, star.y - y) < star.r + SECTOR.coronaMargin + 140) return false;
  for (const p of sector.planets) if (Math.hypot(p.x - x, p.y - y) < p.r + 70) return false;
  for (const belt of sector.belts) for (const rock of belt.rocks) if (Math.hypot(rock.x - x, rock.y - y) < rock.r + 60) return false;
  return true;
}

/** A point on the ellipse `rim` (elliptical distance from Kestrel) at angle a. */
function onRim(rim, a) {
  return { x: Math.cos(a) * rim, y: Math.sin(a) * rim * 0.72 };
}

function kindFor(random, far) {
  return random.weighted([
    ['fuel', 3],
    ['hull', 2],
    ['data', 4],
    // Blooms grow common out toward the Rift: the far Reach is worth the trip.
    ['bloom', 0.3 + 2.6 * Math.max(0, far - 0.55)],
  ]);
}

/** Lay a drift of caches around a heart, each clear of worlds, suns and rocks. */
function lay(caches, sector, random, heart, count = random.int(CACHE.perCluster[0], CACHE.perCluster[1])) {
  const far = rimDistance(heart.x, heart.y) / RIFT.edge;
  for (let n = 0; n < count; n += 1) {
    for (let tries = 0; tries < 6; tries += 1) {
      const a = random() * Math.PI * 2, d = n === 0 ? 0 : random.range(70, CACHE.spread);
      const x = heart.x + Math.cos(a) * d, y = heart.y + Math.sin(a) * d;
      if (!clearOfBodies(sector, x, y)) continue;
      caches.list.push({ id: caches.nextId++, kind: kindFor(random, far), x, y, vx: 0, vy: 0, t: random() * 10, spin: random.range(-1.5, 1.5), drawn: false });
      break;
    }
  }
}

/** Scatter the voyage's caches evenly across the Reach: richer further from Kestrel. */
export function createCaches(seed, sector) {
  const random = createRandom(seed * 977 + 13);
  const caches = { list: [], chain: 0, chainClock: 0, nextId: 1, collected: 0, total: 0 };
  if (!sector) return caches;
  // A few single caches close to home, so the first minutes show what a cache is.
  for (let i = 0; i < CACHE.homeDrifts; i += 1) lay(caches, sector, random, onRim(random.range(600, 1500), random() * Math.PI * 2), 1);
  let placed = 0;
  for (let tries = 0; placed < CACHE.clusters && tries < CACHE.clusters * 40; tries += 1) {
    // Spread evenly over the Reach's area, like its worlds; further out they only pay more.
    const rim = Math.sqrt(random()) * (RIFT.edge - 400);
    const heart = onRim(rim, random() * Math.PI * 2);
    if (!clearOfBodies(sector, heart.x, heart.y)) continue;
    lay(caches, sector, random, heart);
    placed += 1;
  }
  caches.total = caches.list.length;
  return caches;
}

/** What a cache gives, richer the further out from Kestrel it was found. */
function gainsOf(cache) {
  const reach = 1 + Math.hypot(cache.x, cache.y) / 3000;
  switch (cache.kind) {
    case 'fuel': return { fuel: 16, hull: 0, data: 0 };
    case 'hull': return { fuel: 0, hull: 14, data: 0 };
    case 'data': return { fuel: 0, hull: 0, data: Math.round((28 + (cache.id * 37) % 30) * reach) };
    default: return { fuel: 22, hull: 18, data: Math.round(110 * reach) };
  }
}

/** Advance the caches one step; returns the ones collected this step with what they gave. */
export function stepCaches(state, dt) {
  const caches = state.caches;
  const ship = state.ship;
  const got = [];
  caches.chainClock = Math.max(0, caches.chainClock - dt);
  if (!caches.chainClock) caches.chain = 0;
  for (let i = caches.list.length - 1; i >= 0; i -= 1) {
    const c = caches.list[i];
    c.t += dt;
    const dx = ship.x - c.x, dy = ship.y - c.y;
    if (Math.abs(dx) > CACHE.magnet || Math.abs(dy) > CACHE.magnet) continue;
    const d = Math.hypot(dx, dy) || 1;
    if (d < CACHE.magnet) {
      // The lantern draws it in, harder the closer it gets.
      const pull = 500 + 2600 * (1 - d / CACHE.magnet);
      c.vx += (dx / d) * pull * dt + (ship.vx - c.vx) * dt * 3;
      c.vy += (dy / d) * pull * dt + (ship.vy - c.vy) * dt * 3;
      c.drawn = true;
    }
    c.x += c.vx * dt;
    c.y += c.vy * dt;
    if (d < SHIP.radius + CACHE.grab) {
      // Collected: gone for the rest of the voyage.
      caches.list.splice(i, 1);
      const raw = gainsOf(c);
      const fx = {
        fuel: Math.min(raw.fuel, Math.floor(SHIP.fuelMax - ship.fuel)),
        hull: Math.min(raw.hull, Math.floor(SHIP.hullMax - ship.hull)),
        data: raw.data,
      };
      // A full tank or hull turns the spare into data rather than wasting the pickup.
      const spare = (raw.fuel - fx.fuel) + (raw.hull - fx.hull);
      if (spare > 0) fx.data += spare * 2;
      caches.chain = caches.chainClock > 0 ? caches.chain + 1 : 1;
      caches.chainClock = CACHE.chainSeconds;
      const bonus = caches.chain >= 2 ? 10 * caches.chain : 0;
      fx.data += bonus;
      ship.fuel += fx.fuel;
      ship.hull += fx.hull;
      state.data += fx.data;
      caches.collected += 1;
      got.push({ cache: c, fx, chain: caches.chain, bonus });
    }
  }
  return got;
}
