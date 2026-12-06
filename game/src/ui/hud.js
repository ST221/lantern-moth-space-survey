// The flight console: fuel, hull, credits, unbanked data and the reactor clock across the top,
// the survey log down the right, the sensor radar below it, and the nav strip along the bottom
// with what the pilot can do right now (keycap prompts) and the next waypoint's costs.
// hudLayout() is the single source of every panel's box, so world labels can keep clear.
import { CACHE_KINDS } from '../sim/caches.js';
import { drawCachePips } from '../art/caches.js';
import { CLOCK, SCAN, SHIP } from '../config.js';
import { COLORS, TYPE, PAD, HEADER, panel, gauge, label, labelWidth, text, keycap, keyHint, plate, wrap, roundRect, overlaps, formatNumber, font } from './theme.js';
import { drawFindIcon } from './icons.js';
import { drawShipIcon } from '../art/ship.js';
import { speedOf } from '../sim/ship.js';
import { scanBlocker, scannableWorld } from '../sim/scanner.js';
import { dayOf, canDock, nearStation, depotInReach } from '../sim/voyage.js';
import { DEPOT, RIFT } from '../config.js';
import { rimDistance, riftPull } from '../sim/rift.js';
import { estimateLeg } from '../sim/route.js';
import { isMobile, isCompact, legacyUi, logOpen, mobileLayout, compactLayout, toUnits, worldTagBoxes } from './layout.js';

const CARD_W = 344;

/** Every console box for a w x h screen: { top, log, radar, nav, card, cells }. */
export function hudLayout(w, h) {
  if (isMobile()) return mobileHudLayout(w, h);
  if (isCompact()) return compactHudLayout(w, h);
  const right = w - 316;
  const logH = Math.min(392, h - 340);
  const cells = {};
  let x = 262;
  for (const [key, width] of [['fuel', 176], ['hull', 176], ['credits', 140], ['data', 160], ['clock', 176], ['speed', 100]]) {
    cells[key] = { x, y: 14, w: width };
    x += width;
  }
  return {
    top: { x: 16, y: 14, w: w - 32, h: 66 },
    log: { x: right, y: 94, w: 300, h: logH },
    radar: { x: right, y: 94 + logH + 12, w: 300, h: h - (94 + logH + 12) - 16 },
    nav: { x: 16, y: h - 78, w: right - 32, h: 62 },
    card: { x: 16, y: 94, w: CARD_W, h: 0 },
    cells,
  };
}

/** The open sky between the console panels (scaled units), where the Moth is best seen. */
export function openSky(w, h) {
  const L = hudLayout(w, h);
  if (L.sky) return L.sky;
  const top = L.top.y + L.top.h;
  return { x: 16, y: top, w: L.log.x - 32, h: L.nav.y - top };
}

/** Boxes world labels must stay clear of on the flight view. */
export function hudOccluders(state, w, h) {
  if (isMobile()) return mobileOccluders(state, w, h);
  if (isCompact()) return compactOccluders(state, w, h);
  const L = hudLayout(w, h);
  const list = [L.top, L.log, L.radar, L.nav];
  if (state.card) list.push({ ...L.card, h: 340 });
  // A toast (a sweep refused, a course laid in) keeps world labels out from under it.
  if (state.toast) {
    const tw = state.toast.text.length * 8.5 + 2 * PAD + 8;
    list.push({ x: (w - 316) / 2 + 8 - tw / 2, y: 168, w: tw, h: 38 });
  }
  return list.map((b) => ({ x: b.x - 6, y: b.y - 6, w: b.w + 12, h: b.h + 12 }));
}

/** Width of the chips effectChips would draw for these effects. */
export function chipsWidth(ctx, fx, { size = TYPE.caption, pad = 12, gap = 5 } = {}) {
  const strs = [];
  if (fx.fuel) strs.push(`${fx.fuel > 0 ? '+' : ''}${fx.fuel} FUEL`);
  if (fx.hull) strs.push(`${fx.hull > 0 ? '+' : ''}${fx.hull} HULL`);
  if (fx.data) strs.push(`+${formatNumber(fx.data)} DATA`);
  ctx.font = font(size, 600);
  return strs.reduce((sum, str) => sum + ctx.measureText(str).width + pad + gap, strs.length ? -gap : 0);
}

/**
 * Small bordered chips for what a find did: +FUEL, ±HULL, +DATA. Returns the x after them.
 * The compact log asks for 11 px text with tighter padding.
 */
export function effectChips(ctx, fx, x, y, alignRight = false, { size = TYPE.caption, pad = 12, gap = 5 } = {}) {
  const chips = [];
  if (fx.fuel) chips.push([`${fx.fuel > 0 ? '+' : ''}${fx.fuel} FUEL`, COLORS.amber]);
  if (fx.hull) chips.push([`${fx.hull > 0 ? '+' : ''}${fx.hull} HULL`, fx.hull > 0 ? COLORS.green : COLORS.red]);
  if (fx.data) chips.push([`+${formatNumber(fx.data)} DATA`, COLORS.cyan]);
  ctx.font = font(size, 600);
  const widths = chips.map(([str]) => ctx.measureText(str).width + pad);
  let cx = alignRight ? x - widths.reduce((a, b) => a + b + gap, -gap) : x;
  const ch = size + 6;
  chips.forEach(([str, color], i) => {
    const cw = widths[i];
    roundRect(ctx, cx, y - ch + 5, cw, ch, 3);
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.globalAlpha = 0.65;
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.globalAlpha = 1;
    text(ctx, str, cx + pad / 2, y + 1, { size, weight: 600, color });
    cx += cw + gap;
  });
  return cx;
}

/** Where each HUD counter sits, for floating numbers and data streams to fly into. */
export function hudAnchors(w, h) {
  const { cells } = hudLayout(w, h);
  if (isMobile() || isCompact()) {
    // (Compact cells are already in scaled units: hudLayout converts them.)
    const at = (c) => ({ x: c.x + 30 * (isCompact() ? 1 / legacyUi() : 1), y: c.vy - 6 });
    return { data: at(cells.data), credits: at(cells.credits), fuel: at(cells.fuel), hull: at(cells.hull) };
  }
  return {
    data: { x: cells.data.x + 40, y: 58 },
    credits: { x: cells.credits.x + 30, y: 74 },
    fuel: { x: cells.fuel.x + 40, y: 58 },
    hull: { x: cells.hull.x + 30, y: 58 },
  };
}

function drawTopBar(ctx, state, w, h) {
  const L = hudLayout(w, h);
  const t = L.top;
  const fb = state.fb;
  const shown = fb ? fb.shown : { data: state.data, credits: state.credits, fuel: state.ship.fuel, hull: state.ship.hull };
  panel(ctx, t.x, t.y, t.w, t.h);
  text(ctx, 'LANTERN MOTH', t.x + PAD + 4, t.y + 30, { size: TYPE.emphasis + 2, weight: 700, color: COLORS.amber });
  label(ctx, 'SURVEY SKIFF · VEIL REACH', t.x + PAD + 4, t.y + 50, COLORS.dim, TYPE.micro);
  ctx.strokeStyle = 'rgba(127,224,255,0.16)';
  const cell = (c, title, value, color, frac, gaugeColor, divider = true) => {
    if (divider) {
      ctx.beginPath();
      ctx.moveTo(c.x - 16.5, t.y + 12);
      ctx.lineTo(c.x - 16.5, t.y + t.h - 12);
      ctx.stroke();
    }
    label(ctx, title, c.x, t.y + 22, COLORS.dim, TYPE.caption);
    text(ctx, value, c.x, t.y + 44, { size: TYPE.value, weight: 700, color });
    if (frac !== undefined) gauge(ctx, c.x, t.y + 52, c.w - 34, 5, frac, gaugeColor, { segments: 25 });
  };
  const ship = state.ship;
  cell(L.cells.fuel, 'FUEL', `${Math.round(shown.fuel)} / ${SHIP.fuelMax}`, ship.fuel < SHIP.fuelMax * 0.2 ? COLORS.red : COLORS.amber, shown.fuel / SHIP.fuelMax, COLORS.amber);
  // Hull: flashes red with a crack when struck.
  const crack = fb ? fb.crack : 0;
  if (crack > 0) {
    const c = L.cells.hull;
    ctx.save();
    ctx.fillStyle = `rgba(255,60,50,${0.3 * crack})`;
    ctx.fillRect(c.x - 12, t.y + 6, c.w - 14, t.h - 12);
    ctx.strokeStyle = `rgba(255,220,210,${crack})`;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(c.x + 70, t.y + 8);
    ctx.lineTo(c.x + 62, t.y + 24);
    ctx.lineTo(c.x + 74, t.y + 34);
    ctx.lineTo(c.x + 66, t.y + 56);
    ctx.moveTo(c.x + 62, t.y + 24);
    ctx.lineTo(c.x + 50, t.y + 30);
    ctx.stroke();
    ctx.restore();
  }
  cell(L.cells.hull, 'HULL', `${Math.round(shown.hull)}%`, ship.hull < 30 || crack > 0.3 ? COLORS.red : COLORS.green, shown.hull / 100, COLORS.green);
  const banking = fb && fb.bank;
  cell(L.cells.credits, 'CREDITS', `${formatNumber(shown.credits)} cr`, banking ? COLORS.amber : COLORS.ink);
  const counting = fb && Math.abs(shown.data - state.data) > 0.5;
  cell(L.cells.data, 'UNBANKED DATA', `+${formatNumber(shown.data)}`, counting ? '#e8fbff' : COLORS.cyan);
  const day = dayOf(state);
  cell(L.cells.clock, 'REACTOR CLOCK', `DAY ${day} / ${CLOCK.voyageDays}`, day > 85 ? COLORS.red : COLORS.ink, 1 - state.time / (CLOCK.voyageDays * CLOCK.daySeconds), COLORS.cyan);
  const sp = L.cells.speed;
  if (sp.x + 90 < t.x + t.w - PAD) cell(sp, 'VELOCITY', `${Math.round(speedOf(ship))} u/s`, COLORS.ink);
}

/** Lay out one log row; returns its height. Draws it when `draw` is set. */
function logRow(ctx, entry, x, y, w, draw, slide = 0) {
  const inner = w - 48 - 10;
  const noteLines = entry.note ? wrap(ctx, `◆ ${entry.note}`, inner, TYPE.caption) : [];
  const hasChips = entry.fx.fuel || entry.fx.hull || entry.fx.data;
  const rowH = 10 + 16 + 15 + (hasChips ? 22 : 0) + noteLines.length * 14 + 6;
  if (!draw) return rowH;
  const ox = x + slide * 40;
  ctx.save();
  ctx.globalAlpha = 1 - slide * 0.6;
  roundRect(ctx, ox, y, w, rowH, 4);
  ctx.fillStyle = slide > 0 ? `rgba(127,224,255,${0.06 + 0.25 * slide})` : 'rgba(127,224,255,0.05)';
  ctx.fill();
  if (slide > 0) {
    ctx.strokeStyle = entry.color;
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  ctx.fillStyle = entry.color;
  ctx.fillRect(ox, y + 4, 2.5, rowH - 8);
  drawFindIcon(ctx, entry.find, ox + 21, y + 19, 16, entry.color);
  let ty = y + 10 + 12;
  text(ctx, entry.title, ox + 40, ty, { size: TYPE.body, weight: 700, color: entry.color });
  text(ctx, `D${String(entry.day).padStart(2, '0')}`, ox + w - 10, ty, { size: TYPE.caption, color: COLORS.dim, align: 'right' });
  ty += 15;
  text(ctx, entry.world, ox + 40, ty, { size: TYPE.caption, color: COLORS.dim });
  if (hasChips) {
    ty += 21;
    effectChips(ctx, entry.fx, ox + 40, ty);
  }
  for (const line of noteLines) {
    ty += 14;
    text(ctx, line, ox + 40, ty, { size: TYPE.caption, weight: 600, color: COLORS.magenta });
  }
  ctx.restore();
  return rowH;
}

export function drawSurveyLog(ctx, state, x, y, w, h) {
  panel(ctx, x, y, w, h, { title: `SURVEY LOG · ${state.stats.scans} WORLDS` });
  ctx.save();
  ctx.beginPath();
  ctx.rect(x + 1, y + HEADER + 2, w - 2, h - HEADER - 12);
  ctx.clip();
  let ey = y + HEADER + 8;
  const slide = state.fb ? state.fb.logSlide : 0;
  state.log.forEach((entry, i) => {
    const rowH = logRow(ctx, entry, x + 12, ey, w - 24, false);
    if (ey + rowH > y + h - 12) return;
    logRow(ctx, entry, x + 12, ey, w - 24, true, i === 0 ? slide : 0);
    ey += rowH + 6;
  });
  ctx.restore();
}

/** Sensor radar centred on the ship. */
export function drawRadar(ctx, state, x, y, w, h, time) {
  panel(ctx, x, y, w, h, { title: 'SENSOR SWEEP' });
  label(ctx, '6000u', x + w - PAD, y + 23, COLORS.dim, TYPE.caption, 'right');
  const rad = Math.min(w - 2 * PAD, h - HEADER - 2 * PAD) / 2;
  const cx = x + w / 2, cy = y + HEADER + PAD / 2 + (h - HEADER - PAD / 2) / 2;
  drawRadarBowl(ctx, state, cx, cy, rad, time);
}

/** The radar disc itself: rings, the sweep, the Rift, the route and what the sensors know. */
function drawRadarBowl(ctx, state, cx, cy, rad, time, shipSize = 7) {
  const scale = rad / 6000;
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, rad, 0, Math.PI * 2);
  const bowl = ctx.createRadialGradient(cx, cy - rad * 0.3, rad * 0.1, cx, cy, rad);
  bowl.addColorStop(0, 'rgba(20,52,66,0.85)');
  bowl.addColorStop(1, 'rgba(4,14,22,0.9)');
  ctx.fillStyle = bowl;
  ctx.fill();
  ctx.strokeStyle = 'rgba(127,224,255,0.35)';
  ctx.stroke();
  ctx.clip();
  ctx.strokeStyle = 'rgba(127,224,255,0.14)';
  for (const k of [1 / 3, 2 / 3]) {
    ctx.beginPath();
    ctx.arc(cx, cy, rad * k, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(cx - rad, cy);
  ctx.lineTo(cx + rad, cy);
  ctx.moveTo(cx, cy - rad);
  ctx.lineTo(cx, cy + rad);
  ctx.stroke();
  if (ctx.createConicGradient) {
    const grad = ctx.createConicGradient(time * 1.4, cx, cy);
    grad.addColorStop(0, 'rgba(127,224,255,0.28)');
    grad.addColorStop(0.12, 'rgba(127,224,255,0)');
    grad.addColorStop(1, 'rgba(127,224,255,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);
  }
  const sx = state.ship.x, sy = state.ship.y;
  const at = (px, py) => ({ x: cx + (px - sx) * scale, y: cy + (py - sy) * scale });
  // The Rift: the edge of the Reach in violet, with the torn space beyond it shaded.
  const hub = at(0, 0);
  ctx.beginPath();
  ctx.rect(cx - rad, cy - rad, rad * 2, rad * 2);
  ctx.ellipse(hub.x, hub.y, RIFT.edge * scale, RIFT.edge * 0.72 * scale, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(120,60,220,0.22)';
  ctx.fill('evenodd');
  ctx.beginPath();
  ctx.ellipse(hub.x, hub.y, RIFT.edge * scale, RIFT.edge * 0.72 * scale, 0, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(199,155,255,0.8)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.lineWidth = 1;
  if (state.route.length) {
    ctx.strokeStyle = 'rgba(127,224,255,0.75)';
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    for (const id of state.route) {
      const p = at(state.sector.byId.get(id).x, state.sector.byId.get(id).y);
      ctx.lineTo(p.x, p.y);
    }
    ctx.stroke();
    ctx.setLineDash([]);
  }
  for (const star of state.sector.stars) {
    const p = at(star.x, star.y);
    const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, 7);
    g.addColorStop(0, star.glow);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(p.x - 7, p.y - 7, 14, 14);
  }
  for (const planet of state.sector.planets) {
    if (!planet.charted) continue;
    const p = at(planet.x, planet.y);
    if (planet.hidden) {
      ctx.strokeStyle = COLORS.magenta;
      ctx.strokeRect(p.x - 3, p.y - 3, 6, 6);
    } else {
      ctx.fillStyle = planet.scanned ? COLORS.green : COLORS.ink;
      ctx.fillRect(p.x - 1.5, p.y - 1.5, 3, 3);
    }
  }
  const st = at(0, 0);
  ctx.strokeStyle = COLORS.amber;
  ctx.strokeRect(st.x - 3, st.y - 3, 6, 6);
  for (const depot of state.sector.depots ?? []) {
    const p = at(depot.x, depot.y);
    ctx.fillStyle = depot.stock > 0 ? COLORS.amber : COLORS.dim;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - 4);
    ctx.lineTo(p.x + 4, p.y);
    ctx.lineTo(p.x, p.y + 4);
    ctx.lineTo(p.x - 4, p.y);
    ctx.closePath();
    ctx.fill();
  }
  // Drifting caches twinkle in their colours.
  for (const c of state.caches?.list ?? []) {
    const p = at(c.x, c.y);
    ctx.globalAlpha = 0.55 + 0.45 * Math.sin(time * 6 + c.id);
    ctx.fillStyle = CACHE_KINDS[c.kind].color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 2.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.restore();
  drawShipIcon(ctx, cx, cy, state.ship.angle, shipSize);
}

/** What the pilot can do right now, as keycap prompts. */
export function currentAction(state) {
  if (state.docked) return { keys: [['1', 'REFUEL'], ['2', 'REPAIR'], ['3', 'END VOYAGE'], ['F', 'UNDOCK']], status: 'DOCKED AT KESTREL', color: COLORS.amber };
  if (state.scan) return { keys: [], status: `SWEEPING ${state.sector.byId.get(state.scan.target).name.toUpperCase()} · HOLD STEADY`, color: COLORS.amber };
  if (state.rift && state.rift.warp) return { keys: [], status: 'IN THE RIFT · HOLD ON', color: '#c79bff' };
  const toEdge = RIFT.edge - rimDistance(state.ship.x, state.ship.y);
  if (riftPull(state.ship) > 0) return { keys: [], status: 'THE RIFT HAS YOU · IT WILL THROW YOU ACROSS THE REACH', color: '#c79bff' };
  if (toEdge < RIFT.warn && !state.scan) return { keys: [['W', 'INTO THE RIFT']], status: `RIFT ${formatNumber(toEdge)}u AHEAD ·`, color: '#c79bff' };
  const depot = depotInReach(state);
  if (depot) {
    const name = depot.name.toUpperCase();
    if (state.fueling) return { keys: [], status: `REFUELING AT ${name} · ${Math.floor(depot.stock)} LEFT`, color: COLORS.amber };
    if (depot.stock < 1) return { keys: [], status: `${name} IS DRY`, color: COLORS.dim };
    if (state.ship.fuel >= SHIP.fuelMax - 0.5) return { keys: [], status: `TANK FULL · ${name} HOLDS ${Math.floor(depot.stock)}`, color: COLORS.dim };
    if (speedOf(state.ship) >= DEPOT.maxSpeed) return { keys: [['S', 'RETRO']], status: 'SLOW DOWN TO REFUEL', color: COLORS.amber };
  }
  if (canDock(state)) return { keys: [['F', 'DOCK · BANK DATA · REFUEL']], status: '', color: COLORS.amber };
  const world = scannableWorld(state);
  const block = scanBlocker(state);
  if (world && !block) return { keys: [['E', `SWEEP ${world.name.toUpperCase()}`]], status: '', color: COLORS.amber };
  if (world) return { keys: [['S', 'RETRO']], status: `TOO FAST TO SWEEP · MAX ${SCAN.maxSpeed} u/s`, color: COLORS.red };
  if (nearStation(state)) return { keys: [['S', 'RETRO']], status: 'SLOW DOWN TO DOCK', color: COLORS.dim };
  return { keys: [['W', 'THRUST'], ['A D', 'TURN'], ['S', 'RETRO'], ['E', 'SWEEP'], ['H', 'HOME'], ['M', 'MAP']], status: '', color: COLORS.dim };
}

function drawNavStrip(ctx, state, w, h) {
  const n = hudLayout(w, h).nav;
  panel(ctx, n.x, n.y, n.w, n.h);
  const midY = n.y + n.h / 2 + 4;
  // Left: the action prompt.
  const act = currentAction(state);
  let x = n.x + PAD + 4;
  if (act.status) {
    label(ctx, act.status, x, midY, act.color, TYPE.caption + 1);
    x += labelWidth(ctx, act.status, TYPE.caption + 1) + 18;
  }
  // Right: the next waypoint, in its own inset box with aligned columns.
  const bw = 430, bx = n.x + n.w - bw - 10, by = n.y + 10, bh = n.h - 20;
  for (const [key, what] of act.keys) {
    if (x + labelWidth(ctx, what, TYPE.caption) + 40 > bx - 12) break;
    x = keyHint(ctx, key, what, x, midY, { size: TYPE.caption });
  }
  roundRect(ctx, bx, by, bw, bh, 4);
  ctx.fillStyle = 'rgba(0,0,0,0.32)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(127,224,255,0.25)';
  ctx.stroke();
  {
    // With no course plotted, the box shows the way home and whether the tank will make it.
    const home = !state.route.length;
    const next = home ? state.sector.station : state.sector.byId.get(state.route[0]);
    const leg = estimateLeg(state.ship, next);
    const short = home && state.ship.fuel < leg.fuel * 1.25 + 4;
    const tone = short ? COLORS.red : home ? COLORS.amber : next.hidden ? COLORS.magenta : COLORS.cyan;
    label(ctx, home ? 'HOME' : 'NEXT', bx + 12, midY, home ? tone : COLORS.cyan, TYPE.caption);
    ctx.save();
    ctx.beginPath();
    ctx.rect(bx + 56, by, 150, bh);
    ctx.clip();
    text(ctx, home ? (short ? 'Turn back now' : 'Kestrel') : next.name, bx + 58, midY, { size: TYPE.body, weight: 700, color: short ? COLORS.red : next.hidden ? COLORS.magenta : COLORS.ink });
    ctx.restore();
    // Costs laid out from the right edge in, each value with its unit, never touching the box.
    const cols = [[`${formatNumber(leg.dist)}u`, 'DIST'], [`${Math.ceil(leg.fuel)}`, 'FUEL'], [leg.days.toFixed(1), 'DAYS']];
    let rx = bx + bw - 14;
    for (const [value, unit] of cols.reverse()) {
      const uw = labelWidth(ctx, unit, TYPE.micro);
      label(ctx, unit, rx - uw, midY - 1, COLORS.dim, TYPE.micro);
      text(ctx, value, rx - uw - 5, midY - 1, { size: TYPE.body, weight: 700, color: tone, align: 'right' });
      ctx.font = font(TYPE.body, 700);
      rx -= uw + 5 + ctx.measureText(value).width + 18;
    }
  }
}

/** An arrow toward the next waypoint when it is off screen, pinned to the edge of the open sky. */
function drawWaypointArrow(ctx, state, camera, occluders, time) {
  if (state.scan || (state.fb && (state.fb.flare || state.fb.warp))) return;
  const w = camera.w, h = camera.h;
  const L = hudLayout(w, h);
  // With no course plotted the arrow points home, in amber.
  const home = !state.route.length;
  const next = home ? state.sector.station : state.sector.byId.get(state.route[0]);
  const tint = home ? COLORS.amber : COLORS.cyan;
  const sx = (next.x - camera.x) * camera.zoom + w / 2;
  const sy = (next.y - camera.y) * camera.zoom + h / 2;
  const sky = isMobile() ? L.sky : isCompact() ? compactSky(L) : { x: 40, y: L.top.y + L.top.h + 40, w: L.log.x - 80, h: L.nav.y - (L.top.y + L.top.h) - 80 };
  if (sx > sky.x && sx < sky.x + sky.w && sy > sky.y && sy < sky.y + sky.h) return;
  const cx = sky.x + sky.w / 2, cy = sky.y + sky.h / 2;
  const a = Math.atan2(sy - cy, sx - cx);
  const k = Math.min(Math.abs((sky.w / 2) / (Math.cos(a) || 1e-6)), Math.abs((sky.h / 2) / (Math.sin(a) || 1e-6)));
  const bob = Math.sin(time * 4) * 3;
  const ex = cx + Math.cos(a) * (k + bob), ey = cy + Math.sin(a) * (k + bob);
  ctx.save();
  ctx.translate(ex, ey);
  ctx.rotate(a);
  ctx.fillStyle = tint;
  ctx.shadowColor = tint;
  ctx.shadowBlur = 10;
  ctx.beginPath();
  ctx.moveTo(14, 0);
  ctx.lineTo(-6, 9);
  ctx.lineTo(-2, 0);
  ctx.lineTo(-6, -9);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  // The name and distance on a plate on the inward side of the arrow.
  const dist = Math.hypot(next.x - state.ship.x, next.y - state.ship.y);
  const name = `${home ? 'HOME · KESTREL' : next.name.toUpperCase()} · ${formatNumber(dist)}u`;
  if (isMobile()) return waypointPlateMobile(ctx, [name, home ? 'HOME · KESTREL' : next.name.toUpperCase()], tint, ex, ey, a, w, h, occluders.concat(worldTagBoxes));
  if (isCompact()) return waypointPlateMobile(ctx, [name, home ? 'HOME · KESTREL' : next.name.toUpperCase()], tint, ex, ey, a, w, h, occluders, 1 / legacyUi());
  const lw = labelWidth(ctx, name, TYPE.caption) + 20;
  const px = Math.max(sky.x - 20, Math.min(sky.x + sky.w + 20 - lw, ex - Math.cos(a) * 30 - lw / 2));
  const py = Math.max(sky.y - 20, Math.min(sky.y + sky.h, ey - Math.sin(a) * 30 - 11));
  const box = { x: px, y: py, w: lw, h: 22 };
  if (occluders.some((o) => overlaps(box, o))) return;
  plate(ctx, box.x, box.y, box.w, box.h, tint);
  label(ctx, name, px + lw / 2, py + 15, tint, TYPE.caption, 'center');
}

export function drawToast(ctx, state, w) {
  if (!state.toast) return;
  if (isMobile()) return drawToastMobile(ctx, state, w);
  if (isCompact()) return drawToastCompact(ctx, state, w);
  const alpha = Math.min(1, state.toast.timer * 2);
  const tw = labelWidth(ctx, state.toast.text, TYPE.caption + 1) + 2 * PAD + 8;
  panel(ctx, (w - 316) / 2 + 8 - tw / 2, 168, tw, 38, { edge: state.toast.color, titleColor: state.toast.color, alpha, opaque: true });
  ctx.globalAlpha = alpha;
  label(ctx, state.toast.text, (w - 316) / 2 + 8, 192, state.toast.color, TYPE.caption + 1, 'center');
  ctx.globalAlpha = 1;
}

/** The full flight console. */
export function drawHud(ctx, state, camera, time) {
  const w = camera.w, h = camera.h;
  if (isMobile()) return drawHudMobile(ctx, state, camera, time);
  if (isCompact()) return drawHudCompact(ctx, state, camera, time);
  const L = hudLayout(w, h);
  drawCachePips(ctx, state, camera, { x: 22, y: L.top.y + L.top.h + 22, w: L.log.x - 44, h: L.nav.y - (L.top.y + L.top.h) - 44 }, time);
  drawWaypointArrow(ctx, state, camera, hudOccluders(state, w, h), time);
  drawTopBar(ctx, state, w, h);
  drawSurveyLog(ctx, state, L.log.x, L.log.y, L.log.w, L.log.h);
  drawRadar(ctx, state, L.radar.x, L.radar.y, L.radar.w, L.radar.h, time);
  drawNavStrip(ctx, state, w, h);
  drawToast(ctx, state, w);
}

// ---------------------------------------------------------------- the mobile console
// Real screen pixels (ui/layout.js): six readouts across the top (two rows upright, one row
// sideways), the next waypoint and what to do now on the left, the radar on the right (a tap
// swaps it for the survey log). Nothing is smaller than 11 px.

/** Shrink `str` from `size` down to `min` px until it fits `width`; returns the size. */
function fitSize(ctx, str, width, size, weight = 700, min = 11) {
  let s = size;
  ctx.font = font(s, weight);
  while (s > min && ctx.measureText(str).width > width) {
    s -= 0.5;
    ctx.font = font(s, weight);
  }
  return s;
}

/** The six readout cells: where each title, value and gauge sits. */
function mobileCells(L) {
  const t = L.top;
  const keys = ['fuel', 'hull', 'credits', 'data', 'clock', 'speed'];
  const cols = L.wide ? 6 : 3;
  const cw = (t.w - 12) / cols;
  const cells = {};
  keys.forEach((key, i) => {
    const col = i % cols, row = Math.floor(i / cols);
    const y0 = t.y + row * 40;
    cells[key] = { x: t.x + 10 + col * cw, y: y0, w: cw - 8, ty: y0 + 16, vy: y0 + 34, gy: y0 + 38 };
  });
  return cells;
}

function mobileHudLayout(w, h) {
  const L = mobileLayout(w, h);
  return { ...L, cells: mobileCells(L) };
}

function mobileOccluders(state, w, h) {
  const L = mobileLayout(w, h);
  const list = [L.top, { x: L.pause.x - 22, y: L.pause.y - 22, w: 44, h: 44 }];
  if (state.card) {
    list.push(L.card);
    if (L.wide) list.push(L.radar);
  } else if (logOpen()) {
    list.push(L.log);
    if (L.wide) list.push(L.nav, L.hint, L.radar);
  } else list.push(L.nav, L.hint, L.radar);
  if (state.toast) list.push({ x: 8, y: L.toast.y - 4, w: w - 16, h: 42 });
  return list.map((b) => ({ x: b.x - 6, y: b.y - 6, w: b.w + 12, h: b.h + 12 }));
}

function drawTopBarMobile(ctx, state, L, cells) {
  const t = L.top, fb = state.fb, ship = state.ship;
  const shown = fb ? fb.shown : { data: state.data, credits: state.credits, fuel: ship.fuel, hull: ship.hull };
  panel(ctx, t.x, t.y, t.w, t.h, { notch: 8, opaque: true });
  const cell = (c, title, value, color, frac, gaugeColor) => {
    label(ctx, title, c.x, c.ty, COLORS.dim, 11);
    const size = fitSize(ctx, value, c.w, 15);
    text(ctx, value, c.x, c.vy, { size, weight: 700, color });
    if (frac !== undefined) gauge(ctx, c.x, c.gy, c.w - 4, 3, frac, gaugeColor, { segments: 14 });
  };
  const crack = fb ? fb.crack : 0;
  if (crack > 0) {
    const c = cells.hull;
    ctx.fillStyle = `rgba(255,60,50,${0.3 * crack})`;
    ctx.fillRect(c.x - 4, c.y + 3, c.w + 4, 38);
  }
  cell(cells.fuel, 'FUEL', `${Math.round(shown.fuel)} / ${SHIP.fuelMax}`, ship.fuel < SHIP.fuelMax * 0.2 ? COLORS.red : COLORS.amber, shown.fuel / SHIP.fuelMax, COLORS.amber);
  cell(cells.hull, 'HULL', `${Math.round(shown.hull)}%`, ship.hull < 30 || crack > 0.3 ? COLORS.red : COLORS.green, shown.hull / 100, COLORS.green);
  cell(cells.credits, 'CREDITS', `${formatNumber(shown.credits)} cr`, fb && fb.bank ? COLORS.amber : COLORS.ink);
  const counting = fb && Math.abs(shown.data - state.data) > 0.5;
  cell(cells.data, 'UNBANKED', `+${formatNumber(shown.data)}`, counting ? '#e8fbff' : COLORS.cyan);
  const day = dayOf(state);
  cell(cells.clock, 'DAY', `${day} / ${CLOCK.voyageDays}`, day > 85 ? COLORS.red : COLORS.ink, 1 - state.time / (CLOCK.voyageDays * CLOCK.daySeconds), COLORS.cyan);
  cell(cells.speed, 'SPEED', `${Math.round(speedOf(ship))} u/s`, COLORS.ink);
}

/** The next waypoint (or the way home) with its distance, fuel and days. */
function drawNavMobile(ctx, state, L) {
  const n = L.nav;
  panel(ctx, n.x, n.y, n.w, n.h, { notch: 8, opaque: true });
  const home = !state.route.length;
  const next = home ? state.sector.station : state.sector.byId.get(state.route[0]);
  const leg = estimateLeg(state.ship, next);
  const short = home && state.ship.fuel < leg.fuel * 1.25 + 4;
  const tone = short ? COLORS.red : home ? COLORS.amber : next.hidden ? COLORS.magenta : COLORS.cyan;
  label(ctx, home ? 'HOME' : 'NEXT', n.x + 10, n.y + 22, home ? tone : COLORS.cyan, 11);
  const name = home ? (short ? 'Turn back now' : 'Kestrel') : next.name;
  const nx = n.x + 54;
  const size = fitSize(ctx, name, n.w - 64, 14);
  text(ctx, name, nx, n.y + 23, { size, weight: 700, color: short ? COLORS.red : next.hidden ? COLORS.magenta : COLORS.ink });
  const costs = `${formatNumber(leg.dist)}u · ${Math.ceil(leg.fuel)} fuel · ${leg.days.toFixed(1)} d`;
  const cs = fitSize(ctx, costs, n.w - 20, 13, 600);
  text(ctx, costs, n.x + 10, n.y + 45, { size: cs, weight: 600, color: tone });
}

/** What to do right now, in words (the touch buttons carry the same names). */
function drawHintMobile(ctx, state, L) {
  const act = currentAction(state);
  const words = act.keys.length > 3 ? ['STEER WITH THE STICK · SWEEP NEAR WORLDS'] : act.keys.map(([, what]) => what);
  const str = [act.status.replace(/ ·$/, ''), ...words].filter(Boolean).join(' · ');
  if (!str) return;
  const b = L.hint;
  const lines = wrap(ctx, str, b.w - 20, 12, 700).slice(0, 2);
  const hh = lines.length * 15 + 10;
  plate(ctx, b.x, b.y, b.w, hh, act.color === COLORS.dim ? COLORS.cyan : act.color);
  lines.forEach((line, i) => text(ctx, line, b.x + 10, b.y + 17 + i * 15, { size: 12, weight: 700, color: act.color === COLORS.dim ? COLORS.ink : act.color }));
}

function drawRadarMobile(ctx, state, L, time) {
  const r = L.radar;
  panel(ctx, r.x, r.y, r.w, r.h, { notch: 8, opaque: true });
  label(ctx, 'RADAR', r.x + 10, r.y + 17, COLORS.cyan, 11);
  label(ctx, 'LOG ▸', r.x + r.w - 10, r.y + 17, COLORS.dim, 11, 'right');
  const rad = (Math.min(r.w, r.h - 24) - 14) / 2;
  drawRadarBowl(ctx, state, r.x + r.w / 2, r.y + 24 + (r.h - 24) / 2, rad, time, 6);
}

function drawLogMobile(ctx, state, L) {
  const b = L.log;
  panel(ctx, b.x, b.y, b.w, b.h, { notch: 8, opaque: true });
  label(ctx, `SURVEY LOG · ${state.stats.scans} WORLDS`, b.x + 10, b.y + 18, COLORS.cyan, 11);
  label(ctx, '◂ RADAR', b.x + b.w - 10, b.y + 18, COLORS.dim, 11, 'right');
  // The desktop rows, drawn 1.15x so their smallest text is 11.5 px.
  const k = 1.15;
  ctx.save();
  ctx.beginPath();
  ctx.rect(b.x + 1, b.y + 26, b.w - 2, b.h - 30);
  ctx.clip();
  ctx.translate(b.x + 8, b.y + 28);
  ctx.scale(k, k);
  const rw = (b.w - 16) / k, room = (b.h - 34) / k;
  let ey = 0;
  for (const entry of state.log) {
    const rowH = logRow(ctx, entry, 0, ey, rw, false);
    if (ey + rowH > room) break;
    logRow(ctx, entry, 0, ey, rw, true);
    ey += rowH + 5;
  }
  ctx.restore();
}

function drawToastMobile(ctx, state, w) {
  const L = mobileLayout(w, 800); // the toast sits under the hint line, which does not depend on height
  const alpha = Math.min(1, state.toast.timer * 2);
  const size = fitSize(ctx, state.toast.text, w - 48, 13);
  ctx.font = font(size, 700);
  const tw = Math.min(w - 16, ctx.measureText(state.toast.text).width + 28);
  const x = Math.max(8, Math.min(w - 8 - tw, L.toast.cx - tw / 2));
  panel(ctx, x, L.toast.y, tw, 34, { notch: 6, edge: state.toast.color, alpha, opaque: true });
  ctx.globalAlpha = alpha;
  text(ctx, state.toast.text, x + tw / 2, L.toast.y + 22, { size, weight: 700, color: state.toast.color, align: 'center' });
  ctx.globalAlpha = 1;
}

function drawHudMobile(ctx, state, camera, time) {
  const w = camera.w, h = camera.h;
  const L = mobileHudLayout(w, h);
  drawCachePips(ctx, state, camera, L.sky, time);
  drawWaypointArrow(ctx, state, camera, hudOccluders(state, w, h), time);
  drawTopBarMobile(ctx, state, L, L.cells);
  if (state.card) {
    // The survey card (render.js) takes the left; sideways the radar stays beside it.
    if (L.wide) drawRadarMobile(ctx, state, L, time);
  } else if (logOpen()) {
    if (L.wide) {
      drawNavMobile(ctx, state, L);
      drawHintMobile(ctx, state, L);
    }
    drawLogMobile(ctx, state, L);
  } else {
    drawNavMobile(ctx, state, L);
    drawHintMobile(ctx, state, L);
    drawRadarMobile(ctx, state, L, time);
  }
  if (state.toast) drawToastMobile(ctx, state, w);
}

export { keycap };

/**
 * Mobile waypoint plate (12 px): inward of the arrow as on desktop, else above, below, left or
 * right of it, clear of the console and of the world labels drawn this frame (the station's
 * plate among them). Failing every spot, the same again with the name alone; else no plate.
 */
function waypointPlateMobile(ctx, texts, tint, ex, ey, a, w, h, avoid, k = 1) {
  const size = 12 * k, ph = 24 * k;
  for (const str of texts) {
    const pw = labelWidth(ctx, str, size) + 20 * k;
    const spots = [
      [ex - Math.cos(a) * 34 * k - pw / 2, ey - Math.sin(a) * 34 * k - ph / 2],
      [ex - pw / 2, ey - 22 * k - ph],
      [ex - pw / 2, ey + 22 * k],
      [ex - 24 * k - pw, ey - ph / 2],
      [ex + 24 * k, ey - ph / 2],
    ];
    for (const [x0, y0] of spots) {
      const box = { x: Math.max(8 * k, Math.min(w - 8 * k - pw, x0)), y: Math.max(8 * k, Math.min(h - 8 * k - ph, y0)), w: pw, h: ph };
      // The plate must not sit on the arrow it belongs to.
      if (Math.abs(box.x + pw / 2 - ex) < pw / 2 + 4 && Math.abs(box.y + ph / 2 - ey) < ph / 2 + 4) continue;
      if (avoid.some((o) => overlaps(box, o))) continue;
      plate(ctx, box.x, box.y, pw, ph, tint);
      label(ctx, str, box.x + pw / 2, box.y + 17 * k, tint, size, 'center');
      return box;
    }
  }
  return null;
}

// ---------------------------------------------------------------- the compact console
// A small landscape window (ui/layout.js compactLayout): the desktop console's parts in real
// screen px, so the readouts, log rows, next-waypoint costs and radar captions are 11 px or more.
// hudLayout() gives these boxes in the scaled units the world is drawn in; the panels themselves
// are drawn after undoing the scale.

function compactReal(w, h) {
  const ui = legacyUi();
  return compactLayout(w * ui, h * ui);
}

function compactHudLayout(w, h) {
  const C = compactReal(w, h);
  const cells = {};
  for (const [key, c] of Object.entries(mobileCells(C))) {
    const u = toUnits({ x: c.x, y: c.y, w: c.w, h: 40 });
    cells[key] = { x: u.x, y: u.y, w: u.w, vy: toUnits({ x: 0, y: c.vy, w: 0, h: 0 }).y };
  }
  return { top: toUnits(C.top), log: toUnits(C.log), radar: toUnits(C.radar), nav: toUnits(C.nav), card: toUnits(C.card), sky: toUnits(C.sky), cells };
}

/** The open sky for arrows and cache pips: inside the sky box, clear of its edges. */
function compactSky(L) {
  const m = 24 / legacyUi();
  return { x: L.sky.x + m, y: L.sky.y + m, w: L.sky.w - 2 * m, h: L.sky.h - 2 * m };
}

function compactOccluders(state, w, h) {
  const L = compactHudLayout(w, h);
  const list = [L.top, L.log, L.radar, L.nav];
  if (state.card) list.push(L.card);
  if (state.toast) list.push(toUnits({ x: 8, y: compactReal(w, h).toast.y - 4, w: w * legacyUi() - 16, h: 42 }));
  const m = 6 / legacyUi();
  return list.map((b) => ({ x: b.x - m, y: b.y - m, w: b.w + 2 * m, h: b.h + 2 * m }));
}

/** One survey-log row, 58 px: icon, find and day; the world; what it did, as chips. */
function logRowCompact(ctx, entry, x, y, w) {
  const rowH = 58;
  roundRect(ctx, x, y, w, rowH, 4);
  ctx.fillStyle = 'rgba(127,224,255,0.05)';
  ctx.fill();
  ctx.fillStyle = entry.color;
  ctx.fillRect(x, y + 4, 2.5, rowH - 8);
  drawFindIcon(ctx, entry.find, x + 16, y + 14, 15, entry.color);
  ctx.save();
  ctx.beginPath();
  ctx.rect(x + 30, y, w - 30 - 40, rowH);
  ctx.clip();
  text(ctx, entry.title, x + 32, y + 19, { size: fitSize(ctx, entry.title, w - 74, 13.5), weight: 700, color: entry.color });
  ctx.restore();
  text(ctx, `D${String(entry.day).padStart(2, '0')}`, x + w - 8, y + 19, { size: 11, color: COLORS.dim, align: 'right' });
  text(ctx, entry.world, x + 32, y + 34, { size: 11.5, color: COLORS.dim });
  if (entry.fx.fuel || entry.fx.hull || entry.fx.data) {
    // 11 px chips beside the icon; three may not fit there, and then they start under it.
    const opts = { size: 11, pad: 9, gap: 4 };
    const cx = chipsWidth(ctx, entry.fx, opts) <= w - 40 ? x + 32 : x + 8;
    effectChips(ctx, entry.fx, cx, y + 50, false, opts);
  }
  return rowH;
}

function drawLogCompact(ctx, state, C) {
  const b = C.log;
  panel(ctx, b.x, b.y, b.w, b.h, { notch: 8, opaque: true });
  label(ctx, `SURVEY LOG · ${state.stats.scans} WORLDS`, b.x + 10, b.y + 19, COLORS.cyan, 11.5);
  ctx.save();
  ctx.beginPath();
  ctx.rect(b.x + 1, b.y + 26, b.w - 2, b.h - 30);
  ctx.clip();
  let ey = b.y + 28;
  const slide = state.fb ? state.fb.logSlide : 0;
  state.log.forEach((entry, i) => {
    if (ey + 58 > b.y + b.h - 6) return;
    ctx.save();
    if (i === 0 && slide > 0) {
      ctx.globalAlpha = 1 - slide * 0.6;
      ctx.translate(slide * 30, 0);
    }
    logRowCompact(ctx, entry, b.x + 8, ey, b.w - 16);
    ctx.restore();
    ey += 58 + 5;
  });
  ctx.restore();
}

function drawRadarCompact(ctx, state, C, time) {
  const r = C.radar;
  panel(ctx, r.x, r.y, r.w, r.h, { notch: 8, opaque: true });
  label(ctx, 'SENSOR SWEEP', r.x + 10, r.y + 18, COLORS.cyan, 11);
  label(ctx, '6000u', r.x + r.w - 10, r.y + 18, COLORS.dim, 11, 'right');
  const rad = (Math.min(r.w, r.h - 24) - 12) / 2;
  drawRadarBowl(ctx, state, r.x + r.w / 2, r.y + 24 + (r.h - 24) / 2, rad, time, 6);
}

/** Next waypoint (or the way home) with its costs on top; what to do now, as keycaps, below. */
function drawNavCompact(ctx, state, C) {
  const n = C.nav;
  panel(ctx, n.x, n.y, n.w, n.h, { notch: 8, opaque: true });
  const home = !state.route.length;
  const next = home ? state.sector.station : state.sector.byId.get(state.route[0]);
  const leg = estimateLeg(state.ship, next);
  const short = home && state.ship.fuel < leg.fuel * 1.25 + 4;
  const tone = short ? COLORS.red : home ? COLORS.amber : next.hidden ? COLORS.magenta : COLORS.cyan;
  const y1 = n.y + 23;
  label(ctx, home ? 'HOME' : 'NEXT', n.x + 12, y1, home ? tone : COLORS.cyan, 11.5);
  // Costs from the right edge in: each value with its unit.
  let rx = n.x + n.w - 12;
  for (const [value, unit] of [[leg.days.toFixed(1), 'DAYS'], [`${Math.ceil(leg.fuel)}`, 'FUEL'], [`${formatNumber(leg.dist)}u`, 'DIST']]) {
    const uw = labelWidth(ctx, unit, 11);
    label(ctx, unit, rx - uw, y1, COLORS.dim, 11);
    text(ctx, value, rx - uw - 5, y1, { size: 14, weight: 700, color: tone, align: 'right' });
    ctx.font = font(14, 700);
    rx -= uw + 5 + ctx.measureText(value).width + 14;
  }
  const name = home ? (short ? 'Turn back now' : 'Kestrel') : next.name;
  const nx = n.x + 58;
  text(ctx, name, nx, y1, { size: fitSize(ctx, name, rx - nx - 4, 14), weight: 700, color: short ? COLORS.red : next.hidden ? COLORS.magenta : COLORS.ink });
  const act = currentAction(state);
  const y2 = n.y + 47;
  let x = n.x + 12;
  if (act.status) {
    const size = fitSize(ctx, act.status, n.w - 24, 11.5, 700);
    label(ctx, act.status, x, y2, act.color, size);
    x += labelWidth(ctx, act.status, size) + 14;
  }
  for (const [key, what] of act.keys) {
    if (x + labelWidth(ctx, what, 11) + 34 > n.x + n.w - 8) break;
    x = keyHint(ctx, key, what, x, y2, { size: 11 });
  }
}

function drawToastCompact(ctx, state, w) {
  const ui = legacyUi(), C = compactLayout(w * ui, 800);
  ctx.save();
  ctx.scale(1 / ui, 1 / ui);
  const alpha = Math.min(1, state.toast.timer * 2);
  const size = fitSize(ctx, state.toast.text, C.sky.w - 32, 13);
  ctx.font = font(size, 700);
  const tw = Math.min(C.sky.w, ctx.measureText(state.toast.text).width + 28);
  const x = C.toast.cx - tw / 2;
  panel(ctx, x, C.toast.y, tw, 34, { notch: 6, edge: state.toast.color, alpha, opaque: true });
  ctx.globalAlpha = alpha;
  text(ctx, state.toast.text, x + tw / 2, C.toast.y + 22, { size, weight: 700, color: state.toast.color, align: 'center' });
  ctx.restore();
}

function drawHudCompact(ctx, state, camera, time) {
  const w = camera.w, h = camera.h, ui = legacyUi();
  const L = compactHudLayout(w, h);
  drawCachePips(ctx, state, camera, compactSky(L), time);
  drawWaypointArrow(ctx, state, camera, hudOccluders(state, w, h), time);
  const C = compactReal(w, h);
  ctx.save();
  ctx.scale(1 / ui, 1 / ui);
  drawTopBarMobile(ctx, state, C, mobileCells(C));
  drawLogCompact(ctx, state, C);
  drawRadarCompact(ctx, state, C, time);
  drawNavCompact(ctx, state, C);
  ctx.restore();
  if (state.toast) drawToastCompact(ctx, state, w);
}
