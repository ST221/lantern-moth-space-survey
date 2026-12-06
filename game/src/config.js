// Every tuning number of the voyage in one place: ship handling, fuel and hull, the reactor
// clock, scanning, the size of the Veil Reach and the prices at the waystation.

/** Fixed simulation step, seconds. */
export const STEP = 1 / 60;

export const SHIP = {
  thrust: 270,        // forward acceleration, units/s^2
  retro: 200,         // braking deceleration along -velocity
  turnRate: 3.6,      // radians per second
  maxSpeed: 620,
  drag: 0.1,          // Veil dust: fraction of speed lost per second while coasting
  burnThrust: 3.3,    // fuel per second of main engine
  burnRetro: 2.0,     // fuel per second of retro jets
  fuelMax: 150,
  reserve: 40,        // a one-time reserve tank that opens when the main tank runs dry
  hullMax: 100,
  radius: 16,
};

export const CLOCK = {
  daySeconds: 2.4,    // real seconds per voyage day
  voyageDays: 130,    // the reactor clock: the voyage ends when it runs out
  scanDays: 1,        // a scan costs a day of station-keeping
};

export const SCAN = {
  range: 260,         // beyond the planet's surface
  maxSpeed: 170,      // too fast and the sweep smears
  seconds: 1.6,
  sensorRange: 1700,  // planets this close are charted on the map
  cardSeconds: 7,
};

export const SECTOR = {
  systems: 7,
  hiddenWorlds: 3,
  rimRadius: 10400,
  starPull: 2.6e6,    // star gravity constant (accel = pull / d^2, capped)
  pullCap: 120,
  coronaMargin: 110,  // closer than this to a star's surface burns the hull
  coronaBurn: 8,      // hull per second inside the corona
};

/** Fuel depots: small automated tankers in the outer systems that top the Moth up for free. */
export const DEPOT = {
  range: 240,         // hold within this distance...
  maxSpeed: 180,      // ...at no more than this speed to take on fuel
  rate: 30,           // fuel per second
  stock: [70, 110],   // fuel each depot holds
  count: 6,           // depots in the Reach
};

export const STATION = {
  dockRange: 300,
  dockSpeed: 200,
  fuelPrice: 3,       // credits per unit of fuel
  hullPrice: 4,       // credits per point of hull
  chartOnLaunch: 3,   // Kestrel's own survey charts this many of the nearest worlds before launch
};

/** Value multiplier for discoveries by ring: the further out, the richer the find. */
export const RING_VALUE = [1, 1.8, 2.9, 4.0, 5.4];

export const FLIGHT_ZOOM = 0.95;
/** The flight view this much closer in the compact layout (ui/layout.js: a small landscape window). */
export const COMPACT_ZOOM = 1.35;
/** Screen px the flight view is shifted right so the ship sits in the open sky left of the log and radar. */
export const FLIGHT_LEAN = 160;
/** The same while a survey card fills the left of the screen too: the open sky is nearly centred. */
export const FLIGHT_LEAN_CARD = 20;
export const TRAIL_SECONDS = 3.2;
export const BREADCRUMB_SECONDS = 0.5;

/** Caches: salvage scattered through the Veil once per voyage. Collected ones are gone for good. */
export const CACHE = {
  clusters: 24,       // little drifts of salvage laid across the Reach at the start of a voyage
  perCluster: [1, 3], // caches in each drift
  homeDrifts: 3,      // plus this many single caches close to Kestrel, to show what a cache is
  spread: 260,        // how far a drift's caches lie from its heart
  magnet: 190,        // the lantern draws a cache in from this far
  grab: 34,           // collected within this distance of the hull
  chainSeconds: 5,    // pick up another within this to grow the chain
  pipRange: 1600,     // edge pips point at caches within this distance
};

/** The Rift: a ring of torn space just past the rim that throws the Moth across the Reach. */
export const RIFT = {
  edge: 10700,        // elliptical distance from Kestrel where the Rift takes hold
  pull: 600,          // within this of the edge the Rift starts drawing the Moth outward
  pullMax: 140,       // outward acceleration at the edge, units/s^2
  warn: 1400,         // the console warns this far from the edge
  seconds: 1.8,       // the whole jump; the Moth is relocated at the midpoint
  reading: 220,       // survey data for the first jump; each later jump pays half the last
};
