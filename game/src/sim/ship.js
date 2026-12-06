// The Lantern Moth's flight: turn, burn, retro-brake and drift through Veil dust, pulled by
// stars, scorched by coronas and knocked about by belt rocks. Every burn spends fuel.
import { SHIP, SECTOR } from '../config.js';

export function createShip() {
  return { x: 0, y: 90, vx: 0, vy: 0, angle: -Math.PI / 2, fuel: SHIP.fuelMax, hull: SHIP.hullMax, thrusting: false, retro: false, turning: 0, hitFlash: 0 };
}

export function speedOf(ship) {
  return Math.hypot(ship.vx, ship.vy);
}

/**
 * Advance the ship one step under `controls` ({ thrust, retro, turn }); returns the fuel burned
 * and any hull damage taken, so the voyage can log and total them.
 */
export function stepShip(ship, controls, sector, dt) {
  let burned = 0;
  let damage = 0;
  ship.turning = controls.turn;
  ship.angle += controls.turn * SHIP.turnRate * dt;
  const hasFuel = ship.fuel > 0;
  ship.thrusting = !!controls.thrust && hasFuel;
  ship.retro = !!controls.retro && hasFuel && speedOf(ship) > 1;
  if (ship.thrusting) {
    ship.vx += Math.cos(ship.angle) * SHIP.thrust * dt;
    ship.vy += Math.sin(ship.angle) * SHIP.thrust * dt;
    burned += SHIP.burnThrust * dt;
  }
  if (ship.retro) {
    const s = speedOf(ship);
    const cut = Math.min(s, SHIP.retro * dt);
    ship.vx -= (ship.vx / s) * cut;
    ship.vy -= (ship.vy / s) * cut;
    burned += SHIP.burnRetro * dt;
  }
  // Star gravity and corona heat.
  for (const star of sector.stars) {
    const dx = star.x - ship.x, dy = star.y - ship.y;
    const d2 = dx * dx + dy * dy;
    const d = Math.sqrt(d2);
    if (d < 2200) {
      const k = star.pull ?? 1;
      const a = Math.min(SECTOR.pullCap * k, SECTOR.starPull * k / d2);
      ship.vx += (dx / d) * a * dt;
      ship.vy += (dy / d) * a * dt;
    }
    if (d < star.r + SECTOR.coronaMargin * (star.margin ?? 1)) damage += SECTOR.coronaBurn * (star.burn ?? 1) * dt;
    if (d < star.r * 0.9) {
      // Pushed back out of the photosphere.
      ship.vx -= (dx / d) * 300 * dt;
      ship.vy -= (dy / d) * 300 * dt;
    }
  }
  // Veil dust drag, then the hard speed limit.
  // Nebulae thicken the Veil dust: deeper in, more drag.
  let thick = 0;
  for (const neb of sector.nebulae ?? []) {
    const d = Math.hypot(neb.x - ship.x, neb.y - ship.y);
    if (d < neb.r) thick = Math.max(thick, 1 - d / neb.r);
  }
  ship.inNebula = thick;
  const drag = 1 - (SHIP.drag + 0.35 * Math.min(1, thick * 1.6)) * dt;
  ship.vx *= drag;
  ship.vy *= drag;
  const s = speedOf(ship);
  if (s > SHIP.maxSpeed) {
    ship.vx *= SHIP.maxSpeed / s;
    ship.vy *= SHIP.maxSpeed / s;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  // Belt rocks: bounce and dent.
  for (const belt of sector.belts) {
    for (const rock of belt.rocks) {
      const dx = ship.x - rock.x, dy = ship.y - rock.y;
      // A forgiving hitbox: grazing the craggy edge of a rock is free.
      const reach = rock.r * 0.75 + SHIP.radius * 0.55;
      if (dx * dx + dy * dy < reach * reach) {
        const d = Math.hypot(dx, dy) || 1;
        const nx = dx / d, ny = dy / d;
        const vn = ship.vx * nx + ship.vy * ny;
        if (vn < 0) {
          // One knock at a time: a short guard after each hit stops a tumble chaining dents.
          if (!(ship.guard > 0)) damage += Math.min(10, 2 + Math.abs(vn) * 0.022);
          ship.guard = 0.6;
          ship.vx -= 1.7 * vn * nx;
          ship.vy -= 1.7 * vn * ny;
          ship.hitFlash = 0.4;
        }
        ship.x = rock.x + nx * reach;
        ship.y = rock.y + ny * reach;
      }
    }
  }
  // Planets are solid too: a soft push off the surface.
  for (const planet of sector.planets) {
    const dx = ship.x - planet.x, dy = ship.y - planet.y;
    const reach = planet.r + SHIP.radius;
    if (dx * dx + dy * dy < reach * reach) {
      const d = Math.hypot(dx, dy) || 1;
      const vn = (ship.vx * dx + ship.vy * dy) / d;
      if (vn < 0) {
        ship.vx -= 1.4 * vn * dx / d;
        ship.vy -= 1.4 * vn * dy / d;
        if (!(ship.guard > 0)) damage += Math.min(6, Math.abs(vn) * 0.012);
        ship.guard = 0.6;
        ship.hitFlash = 0.4;
      }
      ship.x = planet.x + (dx / d) * reach;
      ship.y = planet.y + (dy / d) * reach;
    }
  }
  burned = Math.min(burned, ship.fuel);
  ship.fuel -= burned;
  ship.hull = Math.max(0, ship.hull - damage);
  ship.hitFlash = Math.max(0, ship.hitFlash - dt);
  ship.guard = Math.max(0, (ship.guard ?? 0) - dt);
  return { burned, damage };
}
