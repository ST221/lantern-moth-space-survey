// Game feel, kept as plain timers on the voyage so it steps with the rules and replays the same
// for a seed: screen shake and hull-crack flashes on impact, corona heat, the light-burst of a
// discovery streaming from world to ship, floating "+DATA" numbers, the discovery banner, the
// log row sliding in, data streaming into credits at the dock, and HUD counters that count up.

import { CACHE_KINDS } from './caches.js';
import { SHIP } from '../config.js';

const RARE = new Set(['vault', 'beacon', 'lens']);
/** A floating gain hangs above the ship until RISE, then flies into its counter by LAND. */
export const FLOAT_RISE = 1.0;
export const FLOAT_LAND = 1.5;

export function createFeedback() {
  return {
    shake: 0,
    crack: 0,         // hull-crack flash on the HUD
    hurt: 0,          // red vignette pulse
    heat: 0,          // 0..1 corona heat
    flare: null,      // { planet, t } a world lighting up as its sweep completes
    motes: [],        // light particles streaming from a world into the ship
    floaters: [],     // { text, color, t, max }
    banner: null,     // { title, sub, color, t, max, rare }
    logSlide: 0,      // newest log row sliding in
    bank: null,       // { amount, t, max } data streaming into credits
    flash: 0,         // big white flash for rare finds
    pops: [],
    warp: null,       // { t, max } the Rift tunnel         // { x, y, color, t, big } a cache bursting open in the lantern
    shown: { data: 0, credits: 0, fuel: SHIP.fuelMax, hull: 100 },
  };
}

export function feedbackHit(fb, damage) {
  fb.shake = Math.min(1, fb.shake + 0.25 + damage * 0.04);
  fb.crack = 1;
  fb.hurt = Math.min(1, fb.hurt + 0.6);
}

/** A sweep has answered: light the world, stream motes to the ship, float the gains, raise the banner. */
export function feedbackDiscovery(fb, state, planet, entry, random) {
  const rare = RARE.has(planet.find) || planet.hidden;
  fb.flare = { planet: planet.id, t: 0 };
  for (let i = 0; i < (rare ? 64 : 36); i += 1) {
    const a = random() * Math.PI * 2;
    const d = planet.r * random.range(0.2, 1.05);
    fb.motes.push({
      x: planet.x + Math.cos(a) * d, y: planet.y + Math.sin(a) * d,
      vx: Math.cos(a) * random.range(60, 220), vy: Math.sin(a) * random.range(60, 220),
      delay: random.range(0, 0.35), t: 0, life: random.range(1.1, 1.7),
      color: random() < 0.7 ? entry.color : '#fff4d0', size: random.range(1.6, 3.6),
    });
  }
  const gains = [];
  if (entry.fx.data) gains.push([`+${entry.fx.data.toLocaleString('en-US')} DATA`, '#7fe0ff', 'data']);
  if (entry.fx.fuel) gains.push([`${entry.fx.fuel > 0 ? '+' : ''}${entry.fx.fuel} FUEL`, '#ffcf6b', 'fuel']);
  if (entry.fx.hull) gains.push([`${entry.fx.hull > 0 ? '+' : ''}${entry.fx.hull} HULL`, entry.fx.hull > 0 ? '#8ff0a4' : '#ff6b6b', 'hull']);
  gains.forEach(([text, color, field], i) => fb.floaters.push({ text, color, field, slot: i, t: -i * 0.18, max: 2.4 }));
  fb.banner = { title: rare ? (planet.hidden ? 'HIDDEN WORLD UNSEALED' : 'RARE DISCOVERY') : 'NEW DISCOVERY', sub: `${entry.title} · ${entry.world}`, color: entry.color, t: 0, max: 3.2, rare };
  fb.logSlide = 1;
  if (rare) fb.flash = 1;
  if (entry.fx.hull < 0) feedbackHit(fb, -entry.fx.hull * 0.3);
}

/** A cache drawn into the lantern: a burst of its colour, its gains floating up, a chain call-out. */
export function feedbackCache(fb, pick, random) {
  const { cache, fx, chain, bonus } = pick;
  const color = CACHE_KINDS[cache.kind].color;
  const big = cache.kind === 'bloom';
  fb.pops.push({ x: cache.x, y: cache.y, color, t: 0, big });
  for (let i = 0; i < (big ? 40 : 16); i += 1) {
    const a = random() * Math.PI * 2;
    fb.motes.push({
      x: cache.x, y: cache.y,
      vx: Math.cos(a) * random.range(80, 240), vy: Math.sin(a) * random.range(80, 240),
      delay: 0, t: 0, life: random.range(0.5, 0.9),
      color: random() < 0.6 ? color : '#fff4d0', size: random.range(1.4, big ? 3.4 : 2.6),
    });
  }
  const gains = [];
  if (fx.fuel) gains.push([`+${fx.fuel} FUEL`, '#ffcf6b', 'fuel']);
  if (fx.hull) gains.push([`+${fx.hull} HULL`, '#8ff0a4', 'hull']);
  if (fx.data) gains.push([`+${fx.data} DATA${bonus ? `  ·  CHAIN ×${chain}` : ''}`, '#7fe0ff', 'data']);
  // Stack above anything still floating so two pickups never print over each other.
  const base = fb.floaters.length ? Math.max(...fb.floaters.map((f) => (f.slot ?? 0) + 1)) : 0;
  gains.forEach(([text, color, field], i) => fb.floaters.push({ text, color, field, slot: Math.min(4, base + i), t: -i * 0.12, max: 2.2 }));
  if (big && !fb.banner) {
    fb.banner = { title: 'LANTERN BLOOM', sub: 'Fuel, hull and data, all at once', color, t: 0, max: 2.6, rare: false };
  }
  fb.shake = Math.max(fb.shake, big ? 0.25 : 0);
}

/** The Rift takes hold: the tunnel, the reading floating up and a banner. */
export function feedbackRift(fb, warp) {
  fb.warp = { t: 0, max: 1.8 };
  fb.floaters.push({ text: `+${warp.reading} DATA · RIFT READING`, color: '#c79bff', field: 'data', slot: 0, t: -0.9, max: 3.2 });
  fb.banner = { title: 'INTO THE RIFT', sub: 'Torn space throws the Moth across the Reach', color: '#c79bff', t: -0.9, max: 3.6, rare: true };
}

export function feedbackBank(fb, amount) {
  if (amount > 0) fb.bank = { amount, t: 0, max: 2.2 };
}

/** Advance every timer; `heat` is how deep in a corona the ship is (0..1). */
export function stepFeedback(fb, state, dt, heat = 0) {
  fb.shake = Math.max(0, fb.shake - dt * 2.2);
  fb.crack = Math.max(0, fb.crack - dt * 1.6);
  fb.hurt = Math.max(0, fb.hurt - dt * 1.4);
  fb.heat += (heat - fb.heat) * Math.min(1, dt * 4);
  fb.flash = Math.max(0, fb.flash - dt * 1.8);
  fb.logSlide = Math.max(0, fb.logSlide - dt * 2.5);
  if (fb.flare) {
    fb.flare.t += dt;
    if (fb.flare.t > 2.5) fb.flare = null;
  }
  const ship = state.ship;
  for (let i = fb.motes.length - 1; i >= 0; i -= 1) {
    const m = fb.motes[i];
    m.t += dt;
    if (m.t < m.delay) continue;
    // Burst outward, then home in on the ship's lantern.
    const k = Math.min(1, (m.t - m.delay) / m.life);
    const dx = ship.x - m.x, dy = ship.y - m.y;
    const d = Math.hypot(dx, dy) || 1;
    const pull = 200 + 1600 * k * k;
    m.vx = m.vx * (1 - dt * 2.5) + (dx / d) * pull * dt;
    m.vy = m.vy * (1 - dt * 2.5) + (dy / d) * pull * dt;
    m.x += m.vx * dt;
    m.y += m.vy * dt;
    if (d < 14 || k >= 1) fb.motes.splice(i, 1);
  }
  for (let i = fb.floaters.length - 1; i >= 0; i -= 1) {
    fb.floaters[i].t += dt;
    if (fb.floaters[i].t > fb.floaters[i].max) fb.floaters.splice(i, 1);
  }
  for (let i = fb.pops.length - 1; i >= 0; i -= 1) {
    fb.pops[i].t += dt;
    if (fb.pops[i].t > 0.9) fb.pops.splice(i, 1);
  }
  if (fb.banner) {
    fb.banner.t += dt;
    if (fb.banner.t > fb.banner.max) fb.banner = null;
  }
  if (fb.warp) {
    fb.warp.t += dt;
    if (fb.warp.t > fb.warp.max) fb.warp = null;
  }
  if (fb.bank) {
    fb.bank.t += dt;
    if (fb.bank.t > fb.bank.max) fb.bank = null;
  }
  // Counters roll toward the true figures; data waits for its floating number to land.
  // Gains (not losses) wait for their floating number to land before they count up.
  const landing = (field) => fb.floaters.some((f) => f.field === field && f.t < FLOAT_LAND && !f.text.startsWith('-'));
  const ease = (from, to, rate) => (Math.abs(to - from) < 0.5 ? to : from + (to - from) * Math.min(1, dt * rate));
  const roll = (field, to, rate) => {
    if (to < fb.shown[field] || !landing(field)) fb.shown[field] = ease(fb.shown[field], to, rate);
  };
  roll('data', state.data, 3.5);
  fb.shown.credits = ease(fb.shown.credits, state.credits, fb.bank ? 2.2 : 6);
  roll('fuel', ship.fuel, 6);
  roll('hull', ship.hull, 6);
}
