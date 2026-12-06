// Charting the Veil Reach from a seed: the waystation at the heart, star systems in five rings
// that grow richer outward (spread so worlds lie about as thick near the Rift as near home), each system with a style of its own (a plain sun, a binary
// pair, a nebula-wrapped star, a pulsar, a black hole), worlds of nine kinds on their orbits,
// asteroid belts, fuel depots in the outer systems, and the hidden worlds out past the rim that
// only echo beacons point to.
import { SECTOR, RING_VALUE, DEPOT, RIFT } from '../config.js';
import { createRandom } from '../random.js';
import { starName, planetName, hiddenName, wreckName } from './names.js';
import { FINDS_BY_KIND, rollEffect } from './discoveries.js';

const STAR_TYPES = [
  { tint: 'amber', core: '#fff4d6', glow: '#ffb347', r: [110, 150] },
  { tint: 'white', core: '#ffffff', glow: '#9fd0ff', r: [100, 130] },
  { tint: 'ember', core: '#ffe0cc', glow: '#ff5a36', r: [130, 175] },
  { tint: 'teal', core: '#eafffb', glow: '#4fe0c8', r: [90, 120] },
  { tint: 'rose', core: '#fff0f6', glow: '#ff7ab8', r: [100, 135] },
];

/**
 * Ring index (0 inner .. 4 rim) and how many systems each ring holds: counts grow with each
 * ring's area so the Reach is about as full of worlds out by the Rift as it is near home.
 */
const RINGS = [
  { count: 2, min: 1700, max: 2500 },
  { count: 4, min: 3300, max: 4400 },
  { count: 5, min: 5200, max: 6400 },
  { count: 6, min: 7200, max: 8300 },
  { count: 6, min: 9300, max: 9700 },
];
/** Rocks and worlds keep this clear of Kestrel and of the Rift's pull. */
const HOME_CLEAR = 1300;
const RIFT_CLEAR = RIFT.edge - RIFT.pull - 250;

/** Distance from Kestrel in the Reach's squashed (elliptical) measure. */
function rim(x, y) {
  return Math.hypot(x, y / 0.72);
}

/**
 * System styles. Each changes how the system flies as well as how it looks: `pull` scales its
 * gravity, `burn` its corona, `margin` how far the corona reaches; nebulae thicken the dust
 * (drag) but make their worlds richer; black holes pull hardest and pay best.
 */
export const STYLES = {
  classic: { label: 'STAR', pull: 1, burn: 1, margin: 1, value: 1 },
  binary: { label: 'BINARY STAR', pull: 1.15, burn: 1, margin: 1, value: 1.15 },
  nebula: { label: 'NEBULA SYSTEM', pull: 1, burn: 1, margin: 1, value: 1.35 },
  pulsar: { label: 'PULSAR', pull: 1.5, burn: 1.4, margin: 1.4, value: 1.3 },
  hole: { label: 'BLACK HOLE', pull: 2.4, burn: 2, margin: 0.7, value: 1.6 },
};
/** Which styles each ring draws from, shuffled; the inner ring stays gentle. */
const RING_STYLES = [
  ['classic', 'classic'],
  ['binary', 'nebula', 'classic', 'classic'],
  ['pulsar', 'nebula', 'binary', 'classic', 'nebula'],
  ['hole', 'pulsar', 'nebula', 'binary', 'classic', 'binary'],
  ['hole', 'pulsar', 'nebula', 'binary', 'hole', 'classic'],
];
const PULSAR = { core: '#ffffff', glow: '#8fb8ff', tint: 'pulsar', r: [48, 60] };
const HOLE = { core: '#000000', glow: '#ffb070', tint: 'hole', r: [64, 78] };
const NEBULA_TINTS = ['#7a5cff', '#ff6fb1', '#3fd4c4', '#ff9a4a'];

const INNER_KINDS = [['ember', 4], ['crystal', 2], ['dust', 1]];
const MIDDLE_KINDS = [['ocean', 3], ['verdant', 3], ['dust', 1], ['crystal', 1], ['storm', 1]];
const OUTER_KINDS = [['ice', 4], ['gas', 5], ['storm', 1]];

function placeSystems(random) {
  const systems = [];
  for (let ring = 0; ring < RINGS.length; ring += 1) {
    const spec = RINGS[ring];
    const base = random() * Math.PI * 2;
    for (let i = 0; i < spec.count; i += 1) {
      for (let attempt = 0; attempt < 60; attempt += 1) {
        const angle = base + (i / spec.count) * Math.PI * 2 + random.range(-0.5, 0.5);
        const dist = random.range(spec.min, spec.max);
        const x = Math.cos(angle) * dist, y = Math.sin(angle) * dist * 0.72;
        if (systems.every((s) => Math.hypot(s.x - x, s.y - y) > 2700)) {
          systems.push({ x, y, ring });
          break;
        }
      }
    }
  }
  return systems;
}

function makePlanet(random, props) {
  const big = props.kind === 'gas';
  return {
    id: `p${props.index}`,
    r: big ? random.range(96, 124) : random.range(44, 70),
    tilt: random.range(-0.5, 0.5),
    rings: big ? random() < 0.75 : props.kind === 'ice' && random() < 0.25,
    seed: random.int(1, 1e9),
    hue: random(),
    charted: false,
    scanned: false,
    revealed: false,
    ...props,
  };
}

function makeBelt(random, star, orbit) {
  // The draws match the original dense belt so the rest of the sector is unchanged for a seed;
  // only every third rock is kept, and kept rocks are larger: a hazard to read and thread, not a
  // wall of specks.
  const rocks = [];
  const count = random.int(70, 100);
  for (let i = 0; i < count; i += 1) {
    const a = random() * Math.PI * 2;
    const d = orbit + random.range(-70, 70);
    const r = random.range(5, 17), spin = random.range(-1, 1), seed = random.int(1, 1e6);
    if (i % 3) continue;
    const x = star.x + Math.cos(a) * d, y = star.y + Math.sin(a) * d;
    // No rocks on the doorstep of Kestrel, and none where the Rift is already pulling.
    if (rim(x, y) < HOME_CLEAR || rim(x, y) > RIFT_CLEAR) continue;
    rocks.push({ x, y, r: 15 + (r - 5) * 1.25, spin, seed });
  }
  return { orbit, rocks };
}

/** Build the whole sector for a seed. */
export function createSector(seed) {
  const random = createRandom(seed * 7919 + 13);
  const stars = [];
  const planets = [];
  const belts = [];
  const nebulae = [];
  const depots = [];
  const spots = placeSystems(random);
  // Deal each ring its styles in a shuffled order.
  const styleRandom = createRandom(seed * 104729 + 3);
  const decks = RING_STYLES.map((deck) => deck.slice().sort(() => styleRandom() - 0.5));
  let planetIndex = 0;
  spots.forEach((spot, si) => {
    const style = decks[spot.ring].shift() ?? 'classic';
    const base = STAR_TYPES[(si + Math.floor(random() * 5)) % STAR_TYPES.length];
    const type = style === 'pulsar' ? PULSAR : style === 'hole' ? HOLE : base;
    const spec = STYLES[style];
    let name = starName(random);
    for (let tries = 0; tries < 12 && stars.some((st) => st.name === name); tries += 1) name = starName(random);
    const star = { id: `s${si}`, name, x: spot.x, y: spot.y, ring: spot.ring, r: random.range(type.r[0], type.r[1]), core: type.core, glow: type.glow, tint: type.tint, style, pull: spec.pull, burn: spec.burn, margin: spec.margin, planets: [] };
    stars.push(star);
    const count = spot.ring === 4 ? random.int(3, 4) : random.int(2, spot.ring >= 2 ? 4 : 3);
    // Binary companions and black-hole disks need room before the first orbit.
    let orbit = star.r + random.range(260, 330) + (style === 'binary' ? 260 : style === 'hole' ? 220 : 0);
    if (style === 'binary') {
      const a = styleRandom() * Math.PI * 2;
      const other = STAR_TYPES[(STAR_TYPES.indexOf(base) + 2) % STAR_TYPES.length];
      const cr = star.r * 0.55;
      const companion = { id: `s${si}b`, name: `${star.name} B`, x: star.x + Math.cos(a) * (star.r + cr + 150), y: star.y + Math.sin(a) * (star.r + cr + 150), ring: spot.ring, r: cr, core: other.core, glow: other.glow, tint: other.tint, style: 'binary', pull: 0.8, burn: 1, margin: 0.9, planets: [], companion: star.id };
      star.partner = companion.id;
      stars.push(companion);
    }
    for (let i = 0; i < count; i += 1) {
      const last = i === count - 1 && (count > 2 || random() < 0.6);
      const table = i === 0 ? INNER_KINDS : last || spot.ring >= 2 ? OUTER_KINDS : MIDDLE_KINDS;
      const kind = random.weighted(table);
      // Worlds of the rim systems sit on the near side of their orbits, clear of the Rift's pull.
      let angle = random() * Math.PI * 2;
      for (let tries = 0; tries < 12 && rim(star.x + Math.cos(angle) * orbit, star.y + Math.sin(angle) * orbit) > RIFT_CLEAR; tries += 1) angle = random() * Math.PI * 2;
      const planet = makePlanet(random, { index: planetIndex, name: planetName(star.name, i), kind, star: star.id, ring: spot.ring, orbit, x: star.x + Math.cos(angle) * orbit, y: star.y + Math.sin(angle) * orbit, hidden: false });
      planetIndex += 1;
      planets.push(planet);
      star.planets.push(planet.id);
      orbit += planet.r * 2 + random.range(170, 250);
    }
    if (random() < 0.45) belts.push(makeBelt(random, star, orbit + 60));
    if (style === 'nebula') {
      nebulae.push({ x: star.x, y: star.y, r: orbit + 380, color: NEBULA_TINTS[Math.floor(styleRandom() * NEBULA_TINTS.length)], star: star.id, seed: si * 131 + seed });
    }
    star.reach = orbit;
  });
  // Fuel depots park just outside a few of the outer systems.
  const outer = stars.filter((st) => st.ring >= 1 && !st.companion).sort(() => styleRandom() - 0.5).slice(0, DEPOT.count);
  outer.forEach((st, i) => {
    const toward = Math.atan2(-st.y, -st.x) + styleRandom.range(-0.9, 0.9);
    const d = st.reach + 260;
    depots.push({ id: `d${i}`, name: `${st.name} Depot`, x: st.x + Math.cos(toward) * d, y: st.y + Math.sin(toward) * d, r: 30, stock: Math.round(styleRandom.range(DEPOT.stock[0], DEPOT.stock[1])), star: st.id });
  });

  // Hidden worlds sit past the rim, far from every system; only beacons (or flying close) find them.
  for (let h = 0; h < SECTOR.hiddenWorlds; h += 1) {
    for (let attempt = 0; attempt < 80; attempt += 1) {
      const angle = random() * Math.PI * 2;
      const dist = random.range(SECTOR.rimRadius - 1500, SECTOR.rimRadius - 300);
      const x = Math.cos(angle) * dist, y = Math.sin(angle) * dist * 0.72;
      if (stars.every((s) => Math.hypot(s.x - x, s.y - y) > 1700) && planets.every((p) => !p.hidden || Math.hypot(p.x - x, p.y - y) > 3000)) {
        const planet = makePlanet(random, { index: planetIndex, name: hiddenName(h + seed), kind: 'hollow', star: null, ring: 4, orbit: 0, x, y, hidden: true });
        planet.r = 66;
        planetIndex += 1;
        planets.push(planet);
        break;
      }
    }
  }

  // Each world hides one find; make sure there are enough echo beacons to point at every hidden world.
  for (const planet of planets) planet.find = random.weighted(FINDS_BY_KIND[planet.kind]);
  const hiddenCount = planets.filter((p) => p.hidden).length;
  let beacons = planets.filter((p) => p.find === 'beacon').length;
  const candidates = planets.filter((p) => !p.hidden && p.ring >= 1 && p.find !== 'beacon' && p.kind !== 'gas');
  while (beacons < hiddenCount && candidates.length) {
    candidates.splice(Math.floor(random() * candidates.length), 1)[0].find = 'beacon';
    beacons += 1;
  }
  for (const planet of planets) {
    planet.effect = rollEffect(planet.find, planet.ring, random, RING_VALUE);
    // Nebula, pulsar and black-hole systems pay better for the trouble of flying them.
    const host = planet.star ? stars.find((st) => st.id === planet.star) : null;
    if (host && planet.effect.data) planet.effect.data = Math.round(planet.effect.data * STYLES[host.style].value);
    if (planet.find === 'wreck') planet.wreck = wreckName(random);
  }

  const station = { id: 'station', name: 'Kestrel Waystation', x: 0, y: 0, r: 46 };
  return { seed, stars, planets, belts, nebulae, depots, station, byId: new Map([...stars, ...planets, ...depots, station].map((o) => [o.id, o])) };
}

/** The star a planet circles, or null for a hidden world. */
export function starOf(sector, planet) {
  return planet.star ? sector.byId.get(planet.star) : null;
}
