// The flight view: everything in the Reach seen from the camera that follows the ship. Sky,
// orbits, suns, worlds with their names, belts, the waystation, the plotted course, the scan
// sweep, the wake and exhaust, and the Lantern Moth itself. Names sit on label plates that
// never run under a console panel or off the screen.
import { SCAN, RIFT, FLIGHT_LEAN_CARD } from '../config.js';
import { rimDistance } from '../sim/rift.js';
import { drawBackdrop } from './backdrop.js';
import { drawStar } from './stars.js';
import { drawPlanet } from './planets.js';
import { drawShip, drawTrail, drawParticles } from './ship.js';
import { drawStation, drawRock, drawDepot } from './structures.js';
import { drawNebula } from './nebula.js';
import { starOf, STYLES } from '../sim/sector.js';
import { COLORS, TYPE, labelWidth, label, plate, overlaps } from '../ui/theme.js';
import { drawWorldEffects } from './effects.js';
import { drawCaches, drawCachePops } from './caches.js';
import { isMobile, isCompact, compactFrame, legacyUi, worldTagBoxes } from '../ui/layout.js';

export function createCamera(w, h, zoom) {
  return { x: 0, y: 0, zoom, w, h };
}

/** The world a sweep is holding (or has just answered), which the camera leans in on. */
export function focusOf(state) {
  if (state.scan) return state.sector.byId.get(state.scan.target);
  if (state.fb && state.fb.flare && state.fb.flare.t < 1.8) return state.sector.byId.get(state.fb.flare.planet);
  return null;
}

/**
 * Ease the camera toward the ship, leading a little along its velocity. With a `focus` world
 * (a sweep in progress) it frames ship and world together and pushes in.
 */
export function followShip(camera, ship, dt, snap = false, sector = null, focus = null) {
  let tx = ship.x + ship.vx * 0.45, ty = ship.y + ship.vy * 0.45;
  // Lean toward a nearby sun so the system you are in stays in frame.
  if (sector && !focus) {
    for (const star of sector.stars) {
      const d = Math.hypot(star.x - ship.x, star.y - ship.y);
      if (d < 2000) {
        const k = 0.42 * (1 - d / 2000);
        tx += (star.x - ship.x) * k;
        ty += (star.y - ship.y) * k;
      }
    }
  }
  if (focus) {
    tx = (ship.x + focus.x) / 2;
    ty = (ship.y + focus.y) / 2;
  }
  camera.baseZoom = camera.baseZoom ?? camera.zoom;
  const wantZoom = camera.baseZoom * (focus ? 1.32 : 1);
  // In flight the log and radar fill the right of the screen, so the view is centred on the open
  // sky left of them (camera.lean px): space ahead is in sight whichever way the Moth flies.
  // The mobile console sits above and below the sky rather than beside it: no lean.
  // Compact: the open sky is narrower and the card narrower still, so the lean is worked out from
  // the compact console's boxes (the card is up when the game asks for the card lean).
  const frame = isCompact() && camera.lean ? compactFrame(camera.w, camera.h, camera.lean === FLIGHT_LEAN_CARD) : null;
  const lean = isMobile() ? 0 : (frame ? frame.lean : camera.lean ?? 0) / camera.zoom;
  tx += lean;
  // Keep the ship inside a calm central box of the open sky.
  const boxX = (frame ? frame.box : camera.w * 0.2) / camera.zoom, boxY = camera.h * 0.17 / camera.zoom;
  tx = Math.max(ship.x + lean - boxX, Math.min(ship.x + lean + boxX, tx));
  ty = Math.max(ship.y - boxY, Math.min(ship.y + boxY, ty));
  const k = snap ? 1 : 1 - Math.exp(-dt * 3);
  camera.x += (tx - camera.x) * k;
  camera.y += (ty - camera.y) * k;
  camera.zoom += (wantZoom - camera.zoom) * (snap ? 1 : 1 - Math.exp(-dt * 2));
}

export function screenMapper(camera) {
  return (x, y) => ({ x: (x - camera.x) * camera.zoom + camera.w / 2, y: (y - camera.y) * camera.zoom + camera.h / 2 });
}

function visible(camera, x, y, r) {
  const s = (x - camera.x) * camera.zoom + camera.w / 2, t = (y - camera.y) * camera.zoom + camera.h / 2;
  const rr = r * camera.zoom;
  return s > -rr && s < camera.w + rr && t > -rr && t < camera.h + rr;
}

function lightAngle(sector, planet) {
  const star = starOf(sector, planet);
  return star ? Math.atan2(star.y - planet.y, star.x - planet.x) : null;
}

function drawScanSweep(ctx, state, toScreen, zoom, time, tags) {
  if (!state.scan) return;
  const planet = state.sector.byId.get(state.scan.target);
  const p = toScreen(planet.x, planet.y), s = toScreen(state.ship.x, state.ship.y);
  const r = planet.r * zoom;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  // The lantern beam: a cone from the nose that swings across the world as the sweep runs.
  const ang = Math.atan2(p.y - s.y, p.x - s.x);
  const swing = Math.sin(state.scan.progress * Math.PI * 4) * 0.6;
  const nx = -Math.sin(ang), ny = Math.cos(ang);
  const cx = p.x + nx * r * swing, cy = p.y + ny * r * swing;
  // The world answers: a warm halo round it while the lantern holds it.
  const halo = ctx.createRadialGradient(p.x, p.y, r * 0.9, p.x, p.y, r * 1.55);
  halo.addColorStop(0, 'rgba(255,214,140,0.42)');
  halo.addColorStop(1, 'rgba(255,214,140,0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r * 1.55, 0, Math.PI * 2);
  ctx.fill();
  // Sweep fronts: arcs that leave the lantern and travel out to the world.
  const reach = Math.hypot(p.x - s.x, p.y - s.y);
  const spread = Math.min(0.9, Math.atan2(r * 1.2, reach));
  ctx.lineWidth = 2.5;
  for (let k = 0; k < 4; k += 1) {
    const t = (time * 0.9 + k / 4) % 1;
    ctx.strokeStyle = `rgba(255,214,140,${0.75 * (1 - t) * Math.min(1, t * 6)})`;
    ctx.beginPath();
    ctx.arc(s.x, s.y, Math.max(4, reach * t), ang - spread, ang + spread);
    ctx.stroke();
  }
  const beam = ctx.createLinearGradient(s.x, s.y, cx, cy);
  beam.addColorStop(0, 'rgba(255,224,150,0.65)');
  beam.addColorStop(1, 'rgba(255,224,150,0.06)');
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(s.x, s.y);
  ctx.lineTo(cx + nx * r * 0.55, cy + ny * r * 0.55);
  ctx.lineTo(cx - nx * r * 0.55, cy - ny * r * 0.55);
  ctx.closePath();
  ctx.fill();
  // Where the beam lands, the surface lights.
  const spot = ctx.createRadialGradient(cx, cy, 0, cx, cy, r * 0.7);
  spot.addColorStop(0, 'rgba(255,236,180,0.45)');
  spot.addColorStop(1, 'rgba(255,236,180,0)');
  ctx.fillStyle = spot;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.7, 0, Math.PI * 2);
  ctx.fill();
  // Expanding rings.
  for (let k = 0; k < 3; k += 1) {
    const t = (time * 0.8 + k / 3) % 1;
    ctx.strokeStyle = `rgba(255,207,107,${0.55 * (1 - t)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r * (1.1 + t * 1.1), 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalCompositeOperation = 'source-over';
  ctx.strokeStyle = 'rgba(0,0,0,0.5)';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r + 16, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = COLORS.amber;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r + 16, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * state.scan.progress);
  ctx.stroke();
  ctx.restore();
  tags.push({ x: p.x, y: p.y - r - 52, lines: [[`SWEEP ${Math.floor(state.scan.progress * 100)}%`, COLORS.amber, TYPE.caption + 1]], priority: 0 });
}

function planetTag(state, planet, p, r) {
  const tagColor = planet.scanned ? COLORS.green : planet.hidden ? COLORS.magenta : COLORS.ink;
  const sub = planet.scanned ? `SURVEYED · ${planet.find.toUpperCase()}` : `${planet.kind.toUpperCase()} · UNSCANNED`;
  return { x: p.x, y: p.y + r + 14, above: p.y - r - 14, lines: [[planet.name.toUpperCase(), tagColor, TYPE.caption + 1], [sub, planet.scanned ? 'rgba(143,240,164,0.8)' : COLORS.dim, TYPE.micro]], priority: 2 };
}

/**
 * Draw world labels on indicator plates, most important first. Each label tries below its
 * object, then above it, slid sideways to stay on screen; one that would still run under a
 * console panel, off the screen or over another label is left out rather than clipped.
 */
function placeTags(ctx, tags, w, h, occluders) {
  const placed = [];
  tags.sort((a, b) => a.priority - b.priority);
  const mobile = isMobile();
  // Compact: the same sizes as on a phone, in real screen px (the world is drawn scaled).
  const compactK = isCompact() ? 1 / legacyUi() : 0;
  if (mobile) worldTagBoxes.length = 0;
  for (const tag of tags) {
    if (tag.x < 0 || tag.x > w) continue;
    // Mobile: world labels two sizes up, so the smallest line is 11 px on a phone.
    if (mobile) tag.lines = tag.lines.map(([str, color, size]) => [str, color, Math.max(11, size + 2)]);
    else if (compactK) tag.lines = tag.lines.map(([str, color, size]) => [str, color, Math.max(11, size + 2) * compactK]);
    const widths = tag.lines.map(([str, , size]) => labelWidth(ctx, str, size));
    const bw = Math.max(...widths) + 20;
    const bh = tag.lines.reduce((sum, [, , size]) => sum + size + 5, 0) + 9;
    let box = null;
    for (const y of [tag.y, tag.above === undefined ? null : tag.above - bh]) {
      if (y === null) continue;
      const x = Math.max(10, Math.min(w - 10 - bw, tag.x - bw / 2));
      const b = { x, y, w: bw, h: bh };
      if (b.y < 10 || b.y + bh > h - 10) continue;
      if (occluders.some((o) => overlaps(b, o)) || placed.some((o) => overlaps(b, o))) continue;
      box = b;
      break;
    }
    if (!box) continue;
    placed.push(box);
    if (mobile) worldTagBoxes.push(box);
    plate(ctx, box.x, box.y, bw, bh, tag.lines[0][1]);
    let ly = box.y + 5;
    const cx = box.x + bw / 2;
    for (const [str, color, size] of tag.lines) {
      ly += size + 4;
      label(ctx, str, cx, ly - 1, color, size, 'center');
    }
  }
}

/** Draw the whole flight view for `state` through `camera` at animation `time` seconds. */
/** The Rift at the edge of the Reach: torn violet space past a swirling, glowing boundary. */
function drawRiftEdge(ctx, state, view, toScreen, zoom, time) {
  const reach = Math.hypot(view.w, view.h) / zoom;
  if (rimDistance(view.x, view.y) < RIFT.edge - reach) return;
  const c = toScreen(0, 0);
  const rx = RIFT.edge * zoom, ry = RIFT.edge * 0.72 * zoom;
  ctx.save();
  // Beyond the edge: deep violet with a sickly glow.
  ctx.beginPath();
  ctx.rect(0, 0, view.w, view.h);
  ctx.ellipse(c.x, c.y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(28,6,48,0.55)';
  ctx.fill('evenodd');
  ctx.globalCompositeOperation = 'lighter';
  // Layered, counter-turning bands make the edge churn.
  const bands = [[0, 26, 'rgba(160,90,255,0.10)', [], 0], [0, 10, 'rgba(199,155,255,0.35)', [60, 40], 40], [30, 3, 'rgba(240,220,255,0.6)', [14, 30], -90], [-40, 2, 'rgba(255,122,217,0.45)', [30, 50], 70], [90, 18, 'rgba(120,60,220,0.10)', [], 0]];
  for (const [off, width, color, dash, speed] of bands) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.setLineDash(dash);
    ctx.lineDashOffset = time * speed;
    ctx.beginPath();
    ctx.ellipse(c.x, c.y, rx + off * zoom + Math.sin(time * 1.3 + off) * 3, ry + off * 0.72 * zoom, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  // Sparks of torn space just outside.
  for (let i = 0; i < 90; i += 1) {
    const a = i * 0.0698 + Math.sin(i * 7.1) * 0.03 + time * 0.004 * ((i % 3) - 1);
    const out = 40 + ((i * 53) % 260) + Math.sin(time * 2 + i) * 12;
    const x = c.x + Math.cos(a) * (rx + out * zoom), y = c.y + Math.sin(a) * (ry + out * 0.72 * zoom);
    if (x < -20 || y < -20 || x > view.w + 20 || y > view.h + 20) continue;
    const tw = 0.5 + 0.5 * Math.sin(time * 5 + i * 1.7);
    ctx.fillStyle = `rgba(220,190,255,${0.7 * tw})`;
    ctx.beginPath();
    ctx.arc(x, y, 1.5 + tw * 1.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawFlightScene(ctx, state, camera, backdrop, time, occluders = []) {
  const fb = state.fb;
  // Impact shake nudges the view, never the ship's real position.
  const quake = fb ? fb.shake * fb.shake * 12 : 0;
  const view = { ...camera, x: camera.x + Math.sin(time * 83) * quake / camera.zoom, y: camera.y + Math.cos(time * 71) * quake / camera.zoom };
  const { zoom } = view;
  const toScreen = screenMapper(view);
  const sector = state.sector;
  const tags = [];
  drawBackdrop(ctx, backdrop, view.x, view.y, view.w, view.h);
  drawRiftEdge(ctx, state, view, toScreen, zoom, time);
  for (const neb of sector.nebulae ?? []) {
    if (!visible(view, neb.x, neb.y, neb.r)) continue;
    const c = toScreen(neb.x, neb.y);
    drawNebula(ctx, neb, c.x, c.y, neb.r * zoom, time);
  }

  // Orbit paths.
  ctx.save();
  ctx.strokeStyle = 'rgba(127,224,255,0.09)';
  ctx.lineWidth = 1;
  ctx.setLineDash([4, 10]);
  for (const planet of sector.planets) {
    if (planet.hidden) continue;
    const star = starOf(sector, planet);
    if (!visible(view, star.x, star.y, planet.orbit + 50)) continue;
    const c = toScreen(star.x, star.y);
    ctx.beginPath();
    ctx.arc(c.x, c.y, planet.orbit * zoom, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();

  for (const star of sector.stars) {
    if (!visible(view, star.x, star.y, star.r * 6)) continue;
    const c = toScreen(star.x, star.y);
    drawStar(ctx, star, c.x, c.y, star.r * zoom, time);
    if (star.companion) continue;
    const kind = STYLES[star.style ?? 'classic'].label;
    const pad = star.style === 'hole' ? star.r * zoom * 0.4 : 0;
    tags.push({ x: c.x, y: c.y + star.r * zoom + pad + 22, above: c.y - star.r * zoom - pad - 22, lines: [[star.name.toUpperCase(), 'rgba(255,230,190,0.95)', TYPE.caption + 1], [kind, star.style === 'classic' ? COLORS.dim : 'rgba(255,207,107,0.85)', TYPE.micro]], priority: 3 });
  }
  for (const belt of sector.belts) {
    for (const rock of belt.rocks) {
      if (!visible(view, rock.x, rock.y, rock.r)) continue;
      const p = toScreen(rock.x, rock.y);
      const gap = Math.hypot(rock.x - state.ship.x, rock.y - state.ship.y) - rock.r;
      drawRock(ctx, rock, p.x, p.y, rock.r * zoom, time, Math.max(0, Math.min(1, (260 - gap) / 180)));
    }
  }
  for (const depot of sector.depots ?? []) {
    if (!visible(view, depot.x, depot.y, depot.r * 4)) continue;
    const p = toScreen(depot.x, depot.y);
    const fueling = state.fueling && state.fueling.depot === depot.id;
    drawDepot(ctx, depot, p.x, p.y, Math.max(12, depot.r * zoom), time, fueling);
    const left = Math.floor(depot.stock);
    tags.push({ x: p.x, y: p.y + depot.r * zoom * 2 + 10, above: p.y - depot.r * zoom * 2 - 10, lines: [['FUEL DEPOT', COLORS.amber, TYPE.caption + 1], [left > 0 ? `FREE FUEL · ${left} LEFT` : 'DRY', COLORS.dim, TYPE.micro]], priority: 1 });
  }
  const st = sector.station;
  if (visible(view, st.x, st.y, st.r * 3)) {
    const p = toScreen(st.x, st.y);
    drawStation(ctx, p.x, p.y, st.r * zoom, time, true);
    tags.push({ x: p.x, y: p.y + st.r * zoom * 2.3 + 8, above: p.y - st.r * zoom * 2.3 - 8, lines: [['KESTREL WAYSTATION', COLORS.amber, TYPE.caption + 1], ['DOCK · BANK · REFUEL', COLORS.dim, TYPE.micro]], priority: 1 });
  }
  for (const planet of sector.planets) {
    if (!visible(view, planet.x, planet.y, planet.r * 2.4)) continue;
    const p = toScreen(planet.x, planet.y);
    const r = planet.r * zoom;
    drawPlanet(ctx, planet, p.x, p.y, r, lightAngle(sector, planet));
    tags.push(planetTag(state, planet, p, planet.rings ? r * 1.05 : r));
    if (planet.id === state.route[0]) {
      ctx.save();
      ctx.strokeStyle = COLORS.cyan;
      ctx.setLineDash([8, 6]);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r + 10, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    // Sweep-range ring for the world in reach.
    if (!planet.scanned && !state.scan) {
      const gap = Math.hypot(planet.x - state.ship.x, planet.y - state.ship.y) - planet.r;
      if (gap < SCAN.range * 1.6) {
        ctx.save();
        ctx.strokeStyle = gap < SCAN.range ? 'rgba(255,207,107,0.6)' : 'rgba(255,207,107,0.2)';
        ctx.setLineDash([2, 8]);
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(p.x, p.y, (planet.r + SCAN.range) * zoom, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }
  }
  drawCaches(ctx, state, toScreen, zoom, time, tags, view.w, view.h);
  drawScanSweep(ctx, state, toScreen, zoom, time, tags);
  drawTrail(ctx, state.trail, toScreen, zoom);
  drawParticles(ctx, state.particles, toScreen, zoom);
  if (fb) drawWorldEffects(ctx, state, toScreen, zoom, time, 'under');
  const s = toScreen(state.ship.x, state.ship.y);
  drawShip(ctx, state.ship, s.x, s.y, zoom * 1.6, time);
  if (fb) drawWorldEffects(ctx, state, toScreen, zoom, time, 'over');
  if (fb) drawCachePops(ctx, state, toScreen);
  // Velocity vector: where the drift is carrying you.
  const vx = state.ship.vx, vy = state.ship.vy;
  if (Math.hypot(vx, vy) > 20) {
    const ex = s.x + vx * zoom * 0.8, ey = s.y + vy * zoom * 0.8;
    ctx.save();
    ctx.strokeStyle = 'rgba(127,224,255,0.55)';
    ctx.setLineDash([3, 5]);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(s.x, s.y);
    ctx.lineTo(ex, ey);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.translate(ex, ey);
    ctx.rotate(Math.atan2(vy, vx));
    ctx.fillStyle = 'rgba(127,224,255,0.8)';
    ctx.beginPath();
    ctx.moveTo(6, 0);
    ctx.lineTo(-4, 4);
    ctx.lineTo(-4, -4);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  // Labels keep clear of the console and of the Moth itself.
  const shipBox = { x: s.x - 46, y: s.y - 46, w: 92, h: 92 };
  placeTags(ctx, tags, view.w, view.h, [...occluders, shipBox]);
}
