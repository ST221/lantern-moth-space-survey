// A steady pilot for the attract demo and the screenshot scenes: it turns, burns and brakes
// with the same controls a player has, so its voyages obey every rule of the game.
import { SHIP } from '../config.js';

function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

/**
 * If a sun, world or belt rock sits across the straight line to `target`, a point beside it
 * to aim for instead; otherwise null.
 */
function detour(ship, target, sector) {
  const dx = target.x - ship.x, dy = target.y - ship.y;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len, uy = dy / len;
  let worst = null, worstAlong = Infinity;
  const consider = (o, clearance) => {
    if (o === target) return;
    const ox = o.x - ship.x, oy = o.y - ship.y;
    const along = ox * ux + oy * uy;
    if (along < 0 || along > len) return;
    const side = ox * -uy + oy * ux;
    if (Math.abs(side) < clearance && along < worstAlong) {
      worstAlong = along;
      const dir = side > 0 ? -1 : 1;
      worst = { x: o.x + -uy * dir * (clearance + 60), y: o.y + ux * dir * (clearance + 60) };
    }
  };
  for (const star of sector.stars) consider(star, star.r + 260);
  for (const planet of sector.planets) consider(planet, planet.r + 70);
  for (const belt of sector.belts) for (const rock of belt.rocks) consider(rock, rock.r + 40);
  return worst;
}

/**
 * Controls that fly the ship to `target` ({x, y}) and settle within `stopAt` units of it,
 * cruising at no more than `cruise`.
 */
export function steerTo(ship, target, stopAt = 200, cruise = 440, sector = null) {
  const aim = sector ? detour(ship, target, sector) : null;
  if (aim) return { ...steerTo(ship, aim, 0, cruise), arrived: false };
  const dx = target.x - ship.x, dy = target.y - ship.y;
  const dist = Math.hypot(dx, dy);
  const gap = Math.max(0, dist - stopAt);
  const want = Math.min(cruise, Math.sqrt(2 * SHIP.retro * 0.55 * gap));
  const wx = (dx / (dist || 1)) * want, wy = (dy / (dist || 1)) * want;
  const ex = wx - ship.vx, ey = wy - ship.vy;
  const err = Math.hypot(ex, ey);
  const speed = Math.hypot(ship.vx, ship.vy);
  // Overshooting along the line of travel: brake with the retro jets.
  const closing = (ship.vx * dx + ship.vy * dy) / (dist || 1);
  const retro = closing > want + 40 && speed > 20;
  const heading = Math.atan2(ey, ex);
  const diff = wrapAngle(heading - ship.angle);
  const turn = Math.abs(diff) < 0.04 ? 0 : Math.sign(diff) * Math.min(1, Math.abs(diff) * 3);
  const thrust = err > 18 && Math.abs(diff) < 0.35 && !retro;
  return { thrust, retro, turn, arrived: gap < 10 && speed < 60 };
}
