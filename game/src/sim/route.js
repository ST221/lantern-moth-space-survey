// Route planning on the star map: what each plotted leg should cost in fuel and days, so the
// pilot can see before burning whether the tanks and the reactor clock will carry them.
import { SHIP, CLOCK } from '../config.js';

/** Cruise speed the estimate assumes: a sensible burn, not a reckless one. */
const CRUISE = 430;

/** Estimated { dist, fuel, days } for one leg between two points. */
export function estimateLeg(from, to) {
  const dist = Math.hypot(to.x - from.x, to.y - from.y);
  const cruise = Math.min(CRUISE, Math.sqrt(dist * SHIP.thrust * 0.5));
  const burnUp = cruise / SHIP.thrust;
  const burnDown = cruise / SHIP.retro;
  const coast = Math.max(0, dist - cruise * (burnUp + burnDown) * 0.5) / cruise;
  // Holding cruise against Veil dust needs trim burns in proportion to the coast.
  const trim = coast * cruise * SHIP.drag / SHIP.thrust;
  const fuel = burnUp * SHIP.burnThrust + burnDown * SHIP.burnRetro + trim * SHIP.burnThrust;
  const days = (burnUp + burnDown + coast) / CLOCK.daySeconds;
  return { dist, fuel, days };
}

/** Legs, totals and what is left after the whole plotted route, starting at the ship. */
export function planRoute(state) {
  const legs = [];
  let from = state.ship;
  let fuel = 0, days = 0;
  for (const id of state.route) {
    const to = state.sector.byId.get(id);
    if (!to) continue;
    const leg = estimateLeg(from, to);
    fuel += leg.fuel;
    days += leg.days + (to.scanned || to.id === 'station' || to.stock !== undefined ? 0 : CLOCK.scanDays);
    legs.push({ to, ...leg, fuelAfter: state.ship.fuel - fuel, dayAfter: state.time / CLOCK.daySeconds + days });
    from = to;
  }
  return { legs, fuel, days, fuelLeft: state.ship.fuel - fuel, daysLeft: CLOCK.voyageDays - state.time / CLOCK.daySeconds - days };
}

/** Add a waypoint, or remove it if it is already the last one. */
export function toggleWaypoint(state, id) {
  if (state.route[state.route.length - 1] === id) state.route.pop();
  else if (!state.route.includes(id)) state.route.push(id);
}
