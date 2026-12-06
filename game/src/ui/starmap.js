// The star map: the whole Veil Reach at once, with the value rings that pay more the further
// out you go, what is charted and surveyed, echo-beacon coordinates, the wake of the voyage so
// far, how far the tanks still reach, and the route being plotted with each leg's cost.
import { SECTOR, RING_VALUE, SCAN, SHIP, RIFT } from '../config.js';
import { COLORS, panel, label, labelWidth, text, gauge, formatNumber, font, plate, wrap } from './theme.js';
import { drawFindIcon } from './icons.js';
import { drawStarIcon } from '../art/stars.js';
import { drawPlanet } from '../art/planets.js';
import { drawShipIcon } from '../art/ship.js';
import { drawStation, drawDepot } from '../art/structures.js';
import { drawNebulaIcon } from '../art/nebula.js';
import { STYLES } from '../sim/sector.js';
import { drawBackdrop } from '../art/backdrop.js';
import { planRoute, estimateLeg } from '../sim/route.js';
import { dayOf } from '../sim/voyage.js';
import { CLOCK } from '../config.js';
import { isMobile, isCompact, legacyUi, mapView, mobileMapLayout } from './layout.js';

const PANEL_W = 330;
/** Compact (a small landscape window): the route panel's width in real screen px. */
const COMPACT_PANEL = 252;
/** The route panel's width in the units the map is drawn in. */
const panelWidth = () => (isCompact() ? (COMPACT_PANEL + 14) / legacyUi() : PANEL_W);
const RING_EDGES = [1300, 2900, 4800, 6900, 9100];

export function mapTransform(w, h) {
  if (isMobile()) return mobileMapTransform(w, h);
  const areaW = w - panelWidth() - 40, areaH = h - 40;
  const scale = Math.min(areaW / (RIFT.edge * 2), areaH / (RIFT.edge * 2 * 0.72)) * 0.99;
  const ox = 20 + areaW / 2, oy = 20 + areaH / 2;
  return {
    scale,
    toMap: (x, y) => ({ x: ox + x * scale, y: oy + y * scale }),
    toWorld: (mx, my) => ({ x: (mx - ox) / scale, y: (my - oy) / scale }),
  };
}

/** The charted object (world, star or station) under map point (mx, my), or null. */
export function pickOnMap(state, mx, my, w, h) {
  const t = mapTransform(w, h);
  // Mobile: 26 screen px, a fingertip (the desktop map's 22 is in scaled console px).
  let best = null, bestD = isMobile() ? 26 : 22;
  const consider = (o) => {
    const p = t.toMap(o.x, o.y);
    const d = Math.hypot(p.x - mx, p.y - my);
    if (d < bestD) {
      best = o;
      bestD = d;
    }
  };
  for (const planet of state.sector.planets) if (planet.charted) consider(planet);
  for (const depot of state.sector.depots ?? []) consider(depot);
  consider(state.sector.station);
  return best;
}

function drawRings(ctx, t, time = 0) {
  const c = t.toMap(0, 0);
  ctx.save();
  // The Rift beyond the rim.
  const rx = RIFT.edge * t.scale, ry = rx * 0.72;
  ctx.strokeStyle = 'rgba(199,155,255,0.55)';
  ctx.lineWidth = 3;
  ctx.setLineDash([10, 6]);
  ctx.lineDashOffset = time * 12;
  ctx.beginPath();
  ctx.ellipse(c.x, c.y, rx, ry, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = 'rgba(160,90,255,0.15)';
  ctx.lineWidth = 12;
  ctx.stroke();
  for (let i = RING_EDGES.length - 1; i >= 0; i -= 1) {
    const rx = RING_EDGES[i] * t.scale, ry = rx * 0.72;
    ctx.fillStyle = `rgba(${i === 4 ? '255,122,217' : '127,224,255'},${0.025 + i * 0.01})`;
    ctx.beginPath();
    ctx.ellipse(c.x, c.y, rx + 0.5, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(127,224,255,0.18)';
    ctx.setLineDash([2, 6]);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.restore();
}

/** Keeps map labels from piling on top of each other: a label that would overlap is skipped. */
export function createLabeler(ctx, bounds = null) {
  const boxes = [];
  const queue = [];
  const hits = (box) => boxes.some((b) => b.x < box.x + box.w && box.x < b.x + b.w && b.y < box.y + box.h && box.y < b.y + b.h);
  return {
    reserve(x, y, w, h) {
      boxes.push({ x, y, w, h });
    },
    /** Reserve the box only if it is free; returns whether it was. */
    claim(x, y, w, h) {
      if (hits({ x, y, w, h })) return false;
      boxes.push({ x, y, w, h });
      return true;
    },
    /**
     * Draw a label where it is free and inside `bounds`; world and star names sit on a plate.
     * Returns false (and draws nothing) when the spot is taken.
     */
    place(str, x, y, color, size, align = 'center', plated = true) {
      const tw = labelWidth(ctx, str, size);
      const pad = plated ? 5 : 0;
      const left = align === 'center' ? x - tw / 2 : align === 'right' ? x - tw : x;
      const box = { x: left - pad, y: y - size - pad + 1, w: tw + pad * 2, h: size + pad * 2 };
      if (bounds && (box.x < bounds.x || box.y < bounds.y || box.x + box.w > bounds.x + bounds.w || box.y + box.h > bounds.y + bounds.h)) return false;
      if (hits(box)) return false;
      boxes.push(box);
      queue.push(() => {
        if (plated) plate(ctx, box.x, box.y, box.w, box.h, color);
        label(ctx, str, x, y, color, size, align);
      });
      return true;
    },
    /** Draw every placed label, last, so routes and icons never run over a name. */
    flush() {
      queue.splice(0).forEach((draw) => draw());
    },
  };
}

function drawRingLabels(labels, t, fs = 1, short = false) {
  const c = t.toMap(0, 0);
  // Compact: the multiplier alone, so each ring keeps its value on the map at a readable size.
  const names = RING_VALUE.map((v, i) => (short ? `×${v}` : `${['INNER RING', 'MIDDLE RING', 'OUTER RING', 'DEEP RING', 'THE RIM'][i]} ×${v}`));
  RING_EDGES.forEach((edge, i) => {
    const ry = edge * t.scale * 0.72;
    const rx = edge * t.scale;
    const color = 'rgba(127,224,255,0.55)';
    if (!labels.place(names[i], c.x, c.y - ry + 13 * fs, color, 9 * fs, 'center', false)) {
      if (!labels.place(names[i], c.x - rx + 10, c.y + 3, color, 9 * fs, 'left', false)) labels.place(names[i], c.x, c.y + ry - 6, color, 9 * fs, 'center', false);
    }
  });
  const ry = RIFT.edge * t.scale * 0.72;
  // Just inside the Rift, wherever its rim is clear of system names.
  const rift = 'THE RIFT · THROWS YOU ACROSS THE REACH', violet = 'rgba(199,155,255,0.95)';
  const spots = [[0, 1], [0, -1], [-0.55, 0.87], [0.55, 0.87], [-0.55, -0.87], [0.55, -0.87]];
  for (const [kx, ky] of spots) {
    if (labels.place(rift, c.x + kx * RIFT.edge * t.scale, c.y + ky * (ry - 20 * fs), violet, 9 * fs, 'center', false)) break;
  }
}

export function drawStarMap(ctx, state, w, h, time, hover, backdrop) {
  const t = mapTransform(w, h);
  // Mobile: names and marks 1.4x (planet names 11 px), the map clipped to its own area.
  // Compact: the smallest name (8 units) is 11 real px; marks grow with it.
  const compact = isCompact(), ui = legacyUi();
  const mobile = isMobile(), fs = mobile ? 1.4 : compact ? 11 / (8 * ui) : 1, M = mobile ? mobileMapLayout(w, h) : null;
  const mk = compact ? 1.6 : 1;
  drawBackdrop(ctx, backdrop, state.ship.x * 0.1, state.ship.y * 0.1, w, h, 0.55);
  ctx.fillStyle = 'rgba(3,8,16,0.45)';
  ctx.fillRect(0, 0, w, h);
  if (mobile) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(M.area.x, M.area.y, M.area.w, M.area.h);
    ctx.clip();
  }
  // Grid.
  ctx.strokeStyle = 'rgba(127,224,255,0.05)';
  ctx.lineWidth = 1;
  for (let g = -8000; g <= 8000; g += 1000) {
    const a = t.toMap(g, -8000), b = t.toMap(g, 8000);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    const c = t.toMap(-8000, g), d = t.toMap(8000, g);
    ctx.beginPath();
    ctx.moveTo(c.x, c.y);
    ctx.lineTo(d.x, d.y);
    ctx.stroke();
  }
  drawRings(ctx, t, time);
  if (!mobile && !compact) {
    label(ctx, 'STAR MAP · THE VEIL REACH', 36, 46, COLORS.cyan, 14);
    label(ctx, 'FURTHER RINGS PAY MORE PER FIND', 36, 64, COLORS.dim, 10);
  }

  // Wake of the voyage so far.
  ctx.save();
  ctx.strokeStyle = 'rgba(255,207,107,0.55)';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([2, 3]);
  ctx.beginPath();
  state.breadcrumbs.forEach((b, i) => {
    const p = t.toMap(b.x, b.y);
    if (i === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  });
  const sp = t.toMap(state.ship.x, state.ship.y);
  ctx.lineTo(sp.x, sp.y);
  ctx.stroke();
  ctx.restore();

  // Sensor range: worlds inside it are charted as the ship passes.
  const reach = SCAN.sensorRange * t.scale;
  ctx.save();
  ctx.strokeStyle = 'rgba(255,207,107,0.5)';
  ctx.fillStyle = 'rgba(255,207,107,0.035)';
  ctx.setLineDash([6, 6]);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(sp.x, sp.y, reach, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  if (!mobile && !compact) label(ctx, 'SENSOR RANGE', sp.x - reach * 0.7 - 4, sp.y + reach * 0.7 + 12, 'rgba(255,207,107,0.7)', 8, 'right');

  // Plotted route: worked out first so labels keep clear of it, drawn last so it sits on top.
  const plan = planRoute(state);
  const labels = createLabeler(ctx, mobile ? { x: M.area.x + 4, y: M.area.y + 4, w: M.area.w - 8, h: M.area.h - 8 } : { x: 8, y: 8, w: w - panelWidth() - 36, h: h - 16 });
  if (compact) labels.reserve(0, 0, 330 / ui, 52 / ui);
  else if (!mobile) labels.reserve(20, 24, 300, 50);
  else {
    // The BACK / CLEAR touch buttons at the bottom-left (ui/touch.js).
    const b = Math.max(26, Math.min(40, Math.min(w, h) * 0.085));
    labels.reserve(0, h - 2 * b - 30, 4 * b + 40, 2 * b + 30);
  }
  const legsOnMap = [];
  let from = sp;
  plan.legs.forEach((leg) => {
    const to = t.toMap(leg.to.x, leg.to.y);
    const tag = `${Math.ceil(leg.fuel)}f · ${leg.days.toFixed(1)}d`;
    ctx.font = font(10 * fs, 600);
    const tw = ctx.measureText(tag).width + 10;
    const mx = (from.x + to.x) / 2, my = (from.y + to.y) / 2;
    const roomy = Math.hypot(to.x - from.x, to.y - from.y) > tw + 30 && labels.claim(mx - tw / 2, my - 9 * fs, tw, 15 * fs);
    labels.reserve(to.x - 10, to.y - 10, 20, 20);
    legsOnMap.push({ leg, from, to, tag, tw, mx, my, roomy });
    from = to;
  });
  const st = t.toMap(0, 0);
  labels.reserve(sp.x - 10, sp.y - 10, 20, 20);
  labels.reserve(st.x - 9, st.y - 9, 18, 18);

  // Systems and worlds: icons first (and their room reserved), then the names that fit.
  const worlds = state.sector.planets.filter((p) => p.charted)
    .sort((a, b) => (b.hidden - a.hidden) || (b.scanned - a.scanned));
  for (const neb of state.sector.nebulae ?? []) {
    const c = t.toMap(neb.x, neb.y);
    drawNebulaIcon(ctx, neb, c.x, c.y, neb.r * t.scale * 1.15);
  }
  for (const depot of state.sector.depots ?? []) {
    const c = t.toMap(depot.x, depot.y);
    drawDepot(ctx, depot, c.x, c.y, 5, time);
    labels.reserve(c.x - 8, c.y - 8, 16, 16);
  }
  for (const star of state.sector.stars) {
    const c = t.toMap(star.x, star.y);
    ctx.strokeStyle = 'rgba(127,224,255,0.1)';
    for (const id of star.planets) {
      const p = state.sector.byId.get(id);
      ctx.beginPath();
      ctx.arc(c.x, c.y, p.orbit * t.scale, 0, Math.PI * 2);
      ctx.stroke();
    }
    drawStarIcon(ctx, star, c.x, c.y, star.companion ? 3.5 : 6);
    labels.reserve(c.x - 8, c.y - 8, 16, 16);
  }
  const sizes = new Map();
  for (const planet of worlds) {
    const p = t.toMap(planet.x, planet.y);
    if (planet.hidden) {
      const pulse = 0.6 + 0.4 * Math.sin(time * 4);
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(Math.PI / 4);
      ctx.strokeStyle = `rgba(255,122,217,${pulse})`;
      ctx.lineWidth = 2;
      ctx.strokeRect(-7, -7, 14, 14);
      ctx.strokeRect(-12, -12, 24, 24);
      ctx.restore();
      drawPlanet(ctx, planet, p.x, p.y, 5, null);
      labels.reserve(p.x - 14, p.y - 14, 28, 28);
      continue;
    }
    const star = state.sector.byId.get(planet.star);
    const grow = mobile ? 1.25 : compact ? 1.5 : 1;
    const size = Math.min(9 * grow, Math.max(5.5 * grow, planet.r * t.scale * 2.6));
    sizes.set(planet.id, size);
    drawPlanet(ctx, planet, p.x, p.y, size, Math.atan2(star.y - planet.y, star.x - planet.x));
    labels.reserve(p.x - size, p.y - size, size * 2, size * 2);
    if (planet.scanned) {
      drawFindIcon(ctx, planet.find, p.x + size + 5, p.y - size, 9, COLORS.green);
      labels.reserve(p.x + size, p.y - size - 5, 10, 10);
    }
  }
  drawStation(ctx, st.x, st.y, 7 * mk, time, false);
  labels.place('LANTERN MOTH', sp.x, sp.y + 24 * fs, COLORS.amber, 9 * fs);
  labels.place('KESTREL', st.x, st.y + 22 * fs, COLORS.amber, 9 * fs);
  for (const planet of worlds.filter((p) => p.hidden)) {
    const p = t.toMap(planet.x, planet.y);
    labels.place(planet.name.toUpperCase(), p.x, p.y + 30 * fs, COLORS.magenta, 10 * fs);
    labels.place(planet.scanned ? 'VAULT OPENED' : 'ECHO COORDINATES', p.x, p.y + 48 * fs, 'rgba(255,122,217,0.75)', 8 * fs);
  }
  for (const star of state.sector.stars) {
    if (star.companion) continue;
    const c = t.toMap(star.x, star.y);
    const name = star.style && star.style !== 'classic' ? `${star.name.toUpperCase()} · ${STYLES[star.style].label}` : star.name.toUpperCase();
    if (!labels.place(name, c.x, c.y - 16 * fs, 'rgba(255,230,190,0.9)', 10 * fs)) labels.place(name, c.x, c.y + 24 * fs, 'rgba(255,230,190,0.9)', 10 * fs);
    const unknown = star.planets.filter((id) => !state.sector.byId.get(id).charted).length;
    if (unknown) labels.place(`${unknown} UNCHARTED`, c.x, c.y + 42 * fs, COLORS.dim, 8 * fs);
  }
  for (const planet of worlds.filter((p) => !p.hidden)) {
    const p = t.toMap(planet.x, planet.y);
    const size = sizes.get(planet.id);
    const color = planet.scanned ? 'rgba(143,240,164,0.9)' : 'rgba(215,230,242,0.75)';
    // Below, else above; on the mobile map also to the right or the left.
    if (!labels.place(planet.name.toUpperCase(), p.x, p.y + size + 14 * fs, color, 8 * fs) && !labels.place(planet.name.toUpperCase(), p.x, p.y - size - 7, color, 8 * fs) && mobile) {
      if (!labels.place(planet.name.toUpperCase(), p.x + size + 6, p.y + 4 * fs, color, 8 * fs, 'left')) labels.place(planet.name.toUpperCase(), p.x - size - 6, p.y + 4 * fs, color, 8 * fs, 'right');
    }
  }
  drawRingLabels(labels, t, fs, compact);
  // Mobile: the sensor ring's name only where it is clear of world names.
  if (mobile || compact) labels.place('SENSOR RANGE', sp.x - reach * 0.7 - 4, sp.y + reach * 0.7 + 12 * fs, 'rgba(255,207,107,0.7)', 8 * fs, 'right', false);

  ctx.save();
  legsOnMap.forEach(({ leg, from: a, to, tag, tw, mx, my, roomy }, i) => {
    const bad = leg.fuelAfter < 0 || leg.dayAfter > CLOCK.voyageDays;
    ctx.strokeStyle = bad ? COLORS.red : COLORS.cyan;
    ctx.lineWidth = 2.5;
    ctx.setLineDash([10, 5]);
    ctx.lineDashOffset = -time * 20;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(to.x, to.y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = bad ? COLORS.red : COLORS.cyan;
    ctx.beginPath();
    ctx.arc(to.x, to.y, 9 * mk, 0, Math.PI * 2);
    ctx.fill();
    text(ctx, String(i + 1), to.x, to.y + 4 * mk, { size: 11 * mk, weight: 700, color: '#06101a', align: 'center' });
  });
  // Leg costs go on top of every line.
  legsOnMap.forEach(({ leg, tag, tw, mx, my, roomy }) => {
    if (!roomy) return;
    const bad = leg.fuelAfter < 0 || leg.dayAfter > CLOCK.voyageDays;
    plate(ctx, mx - tw / 2 - 2, my - 10 * fs, tw + 4, 17 * fs, bad ? COLORS.red : COLORS.cyan);
    text(ctx, tag, mx, my + 3 * fs, { size: 10 * fs, weight: 600, color: bad ? COLORS.red : COLORS.cyan, align: 'center' });
  });
  ctx.restore();
  drawShipIcon(ctx, sp.x, sp.y, state.ship.angle, 10 * mk);
  labels.flush();

  if (hover) {
    const p = t.toMap(hover.x, hover.y);
    ctx.strokeStyle = COLORS.amber;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 16 * mk, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (compact) {
    ctx.save();
    ctx.scale(1 / ui, 1 / ui);
    drawCompactMapChrome(ctx, state, plan, w * ui, h * ui, hover);
    ctx.restore();
    return;
  }
  if (mobile) {
    ctx.restore();
    drawMobileMapChrome(ctx, state, plan, w, h, M);
    return;
  }
  drawRoutePanel(ctx, state, plan, w, h, hover);
}

function drawRoutePanel(ctx, state, plan, w, h, hover) {
  const x = w - PANEL_W - 4, y = 16, pw = PANEL_W - 12;
  panel(ctx, x, y, pw, h - 32, { title: 'ROUTE PLAN' });
  let ty = y + 50;
  text(ctx, `DAY ${dayOf(state)} · FUEL ${Math.round(state.ship.fuel)} · HULL ${Math.round(state.ship.hull)}%`, x + 16, ty, { size: 11, color: COLORS.dim });
  ty += 24;
  if (!plan.legs.length) {
    text(ctx, 'Click charted worlds to plot a course.', x + 16, ty, { size: 12, color: COLORS.ink });
    ty += 22;
  }
  plan.legs.forEach((leg, i) => {
    const bad = leg.fuelAfter < 0;
    ctx.fillStyle = 'rgba(127,224,255,0.06)';
    ctx.fillRect(x + 10, ty - 14, pw - 20, 42);
    text(ctx, `${i + 1}`, x + 22, ty + 2, { size: 14, weight: 700, color: bad ? COLORS.red : COLORS.cyan, align: 'center' });
    text(ctx, leg.to.name, x + 38, ty, { size: 12, weight: 700, color: leg.to.hidden ? COLORS.magenta : COLORS.ink });
    const what = leg.to.id === 'station' ? 'bank data · refuel' : leg.to.stock !== undefined ? `free fuel · ${Math.floor(leg.to.stock)} left` : leg.to.scanned ? 'surveyed' : `${leg.to.kind} · ring ×${RING_VALUE[leg.to.ring]}`;
    text(ctx, what, x + pw - 16, ty, { size: 10, color: COLORS.dim, align: 'right' });
    text(ctx, `${formatNumber(leg.dist)}u  ${Math.ceil(leg.fuel)} fuel  ${leg.days.toFixed(1)} d`, x + 38, ty + 17, { size: 11, color: bad ? COLORS.red : COLORS.cyan });
    ty += 48;
  });
  ty += 6;
  ctx.strokeStyle = 'rgba(127,224,255,0.25)';
  ctx.beginPath();
  ctx.moveTo(x + 14, ty - 10);
  ctx.lineTo(x + pw - 14, ty - 10);
  ctx.stroke();
  label(ctx, 'FUEL AFTER ROUTE', x + 16, ty + 6);
  const fuelLeft = plan.fuelLeft;
  text(ctx, `${Math.round(fuelLeft)} / ${SHIP.fuelMax}`, x + pw - 16, ty + 6, { size: 13, weight: 700, color: fuelLeft < 0 ? COLORS.red : COLORS.amber, align: 'right' });
  gauge(ctx, x + 16, ty + 14, pw - 32, 7, fuelLeft / SHIP.fuelMax, COLORS.amber, { segments: 30 });
  ty += 40;
  label(ctx, 'DAYS LEFT AFTER ROUTE', x + 16, ty + 6);
  text(ctx, `${Math.max(0, Math.floor(plan.daysLeft))} d`, x + pw - 16, ty + 6, { size: 13, weight: 700, color: plan.daysLeft < 0 ? COLORS.red : COLORS.ink, align: 'right' });
  gauge(ctx, x + 16, ty + 14, pw - 32, 7, plan.daysLeft / CLOCK.voyageDays, COLORS.cyan, { segments: 30 });
  ty += 40;
  if (fuelLeft < 0) text(ctx, '⚠ Tanks run dry on this course', x + 16, ty, { size: 12, weight: 700, color: COLORS.red });
  else if (plan.legs.length && plan.legs[plan.legs.length - 1].to.id !== 'station') {
    text(ctx, 'Unbanked data is halved if the clock', x + 16, ty, { size: 10, color: COLORS.dim });
    text(ctx, 'runs out away from Kestrel.', x + 16, ty + 14, { size: 10, color: COLORS.dim });
  }
  ty += 30;
  if (hover) {
    panel(ctx, x + 10, ty, pw - 20, 74, { title: hover.hidden ? 'ECHO TARGET' : hover.id === 'station' ? 'WAYSTATION' : hover.stock !== undefined ? `FUEL DEPOT · ${Math.floor(hover.stock)} FREE` : 'CHARTED WORLD', titleColor: COLORS.amber, notch: 6 });
    text(ctx, hover.name, x + 24, ty + 44, { size: 13, weight: 700, color: COLORS.ink });
    const leg = estimateLeg(state.ship, hover);
    text(ctx, `${formatNumber(leg.dist)}u from ship · ~${Math.ceil(leg.fuel)} fuel`, x + 24, ty + 62, { size: 10, color: COLORS.dim });
    ty += 86;
  }
  const by = h - 120;
  label(ctx, 'CLICK  add / remove waypoint', x + 16, by, COLORS.dim, 9);
  label(ctx, 'RIGHT-CLICK  undo last · C  clear', x + 16, by + 18, COLORS.dim, 9);
  label(ctx, 'M / ESC  back to the helm', x + 16, by + 36, COLORS.dim, 9);
  label(ctx, `SURVEYED ${state.stats.scans} · CHARTED ${state.sector.planets.filter((p) => p.charted).length}/${state.sector.planets.length}`, x + 16, by + 62, COLORS.cyan, 10);
}

// ---------------------------------------------------------------- mobile (ui/layout.js)

/**
 * The mobile map's transform: the whole Reach fitted to the map area, or (the default) a close
 * view about 3600u across its narrow side, centred where the pilot has dragged it (on the ship
 * when the map opens).
 */
function mobileMapTransform(w, h) {
  const { area: a } = mobileMapLayout(w, h);
  const mv = mapView();
  const fit = Math.min(a.w / (RIFT.edge * 2), a.h / (RIFT.edge * 2 * 0.72)) * 0.99;
  const scale = mv.full ? fit : Math.max(fit, Math.min(a.w, a.h) / 3600);
  const cx = mv.full ? 0 : mv.cx, cy = mv.full ? 0 : mv.cy;
  const ox = a.x + a.w / 2 - cx * scale, oy = a.y + a.h / 2 - cy * scale;
  return {
    scale,
    toMap: (x, y) => ({ x: ox + x * scale, y: oy + y * scale }),
    toWorld: (mx, my) => ({ x: (mx - ox) / scale, y: (my - oy) / scale }),
  };
}

/** Shrink to fit a width, never under 11 px; returns the size. */
function fitSize(ctx, str, width, size, weight = 700) {
  let s = size;
  ctx.font = font(s, weight);
  while (s > 11 && ctx.measureText(str).width > width) {
    s -= 0.5;
    ctx.font = font(s, weight);
  }
  return s;
}

/** Header with the FULL / NEAR switch, the route card, and how to use the map. */
function drawMobileMapChrome(ctx, state, plan, w, h, M) {
  const mv = mapView();
  const hd = M.header;
  ctx.fillStyle = 'rgba(4,10,20,0.94)';
  ctx.fillRect(0, 0, w, hd.h);
  ctx.strokeStyle = 'rgba(127,224,255,0.25)';
  ctx.beginPath();
  ctx.moveTo(0, hd.h + 0.5);
  ctx.lineTo(w, hd.h + 0.5);
  ctx.stroke();
  const status = `DAY ${dayOf(state)} · FUEL ${Math.round(state.ship.fuel)} · HULL ${Math.round(state.ship.hull)}%`;
  if (M.wide) {
    text(ctx, 'STAR MAP', 12, 26, { size: 15, weight: 800, color: COLORS.cyan });
    text(ctx, status, 104, 26, { size: 12, weight: 600, color: COLORS.dim });
  } else {
    text(ctx, 'STAR MAP', 12, 21, { size: 15, weight: 800, color: COLORS.cyan });
    text(ctx, status, 12, 39, { size: fitSize(ctx, status, M.toggle.x - 24, 12, 600), weight: 600, color: COLORS.dim });
  }
  const tg = M.toggle;
  ctx.beginPath();
  ctx.roundRect(tg.x, tg.y, tg.w, tg.h, 6);
  ctx.fillStyle = 'rgba(255,207,107,0.12)';
  ctx.fill();
  ctx.strokeStyle = COLORS.amber;
  ctx.stroke();
  text(ctx, mv.full ? 'NEAR SHIP' : 'FULL MAP', tg.x + tg.w / 2, tg.y + tg.h / 2 + 5, { size: 13, weight: 700, color: COLORS.amber, align: 'center' });

  // The route, one line a leg.
  const r = M.route;
  panel(ctx, r.x, r.y, r.w, r.h, { notch: 8, opaque: true });
  label(ctx, 'ROUTE', r.x + 12, r.y + 20, COLORS.cyan, 12);
  const after = `FUEL AFTER ${Math.round(plan.fuelLeft)} · ${Math.max(0, Math.floor(plan.daysLeft))} DAYS LEFT`;
  const afterColor = plan.fuelLeft < 0 ? COLORS.red : COLORS.amber;
  // Sideways the card is narrow: the totals take a line of their own.
  if (M.wide) text(ctx, after, r.x + 12, r.y + 40, { size: fitSize(ctx, after, r.w - 24, 12, 600), weight: 600, color: afterColor });
  else text(ctx, after, r.x + r.w - 12, r.y + 20, { size: fitSize(ctx, after, r.w - 90, 12, 600), weight: 600, color: afterColor, align: 'right' });
  const lineH = 20, top = r.y + (M.wide ? 64 : 44);
  const cap = Math.max(1, Math.floor((r.h - (top - r.y) - 6 - (M.wide ? 84 : 0)) / lineH));
  if (!plan.legs.length) wrap(ctx, 'Tap a charted world to plot a course.', r.w - 24, 13).slice(0, 2).forEach((l, i) => text(ctx, l, r.x + 12, top + i * 17, { size: 13, color: COLORS.ink }));
  const shown = plan.legs.length > cap ? cap - 1 : cap;
  plan.legs.slice(0, shown).forEach((leg, i) => {
    const y = top + i * lineH;
    const bad = leg.fuelAfter < 0 || leg.dayAfter > CLOCK.voyageDays;
    const cost = `${formatNumber(leg.dist)}u · ${Math.ceil(leg.fuel)}f · ${leg.days.toFixed(1)}d`;
    ctx.font = font(12, 600);
    const cw = ctx.measureText(cost).width;
    text(ctx, `${i + 1}`, r.x + 18, y, { size: 13, weight: 700, color: bad ? COLORS.red : COLORS.cyan, align: 'center' });
    const name = leg.to.name;
    text(ctx, name, r.x + 32, y, { size: fitSize(ctx, name, r.w - 56 - cw, 13), weight: 700, color: leg.to.hidden ? COLORS.magenta : COLORS.ink });
    text(ctx, cost, r.x + r.w - 12, y, { size: 12, weight: 600, color: bad ? COLORS.red : COLORS.cyan, align: 'right' });
  });
  if (plan.legs.length > shown) text(ctx, `+${plan.legs.length - shown} more`, r.x + 32, top + shown * lineH, { size: 12, color: COLORS.dim });

  const lines = ['TAP A WORLD: ADD / DROP', mv.full ? 'NEAR SHIP: DRAG TO MOVE' : 'DRAG TO MOVE THE MAP'];
  const charted = `CHARTED ${state.sector.planets.filter((p) => p.charted).length}/${state.sector.planets.length} · SURVEYED ${state.stats.scans}`;
  const hx = M.wide ? r.x + 12 : 176, hy = M.wide ? r.y + r.h - 62 : h - 66;
  lines.forEach((l, i) => label(ctx, l, hx, hy + i * 18, COLORS.dim, 11));
  label(ctx, charted, hx, hy + 40, COLORS.cyan, 11);
}

// ---------------------------------------------------------------- compact (ui/layout.js)

/**
 * The compact map's words, in real px: the title and what each ring pays over the map, and the
 * route panel at the right with every leg's distance, fuel and days, what is left after it, the
 * world under the pointer and the controls.
 */
function drawCompactMapChrome(ctx, state, plan, W, H, hover) {
  // Title and the ring values (the rings themselves are on the map).
  text(ctx, 'STAR MAP · THE VEIL REACH', 14, 22, { size: 13, weight: 800, color: COLORS.cyan });
  label(ctx, 'FURTHER OUT PAYS MORE', 14, 41, COLORS.dim, 11);
  let lx = 14 + labelWidth(ctx, 'FURTHER OUT PAYS MORE', 11) + 12;
  RING_VALUE.forEach((v, i) => {
    const str = `×${v}`;
    text(ctx, str, lx, 41, { size: 12, weight: 800, color: i === 4 ? COLORS.magenta : i >= 2 ? COLORS.amber : COLORS.cyan });
    ctx.font = font(12, 800);
    lx += ctx.measureText(str).width + 9;
  });

  const pw = COMPACT_PANEL, x = W - pw - 8, y = 8, ph = H - 16;
  panel(ctx, x, y, pw, ph, { notch: 8, opaque: true });
  label(ctx, 'ROUTE PLAN', x + 12, y + 21, COLORS.cyan, 12);
  text(ctx, `DAY ${dayOf(state)} · FUEL ${Math.round(state.ship.fuel)} · HULL ${Math.round(state.ship.hull)}%`, x + 12, y + 40, { size: 11.5, weight: 600, color: COLORS.dim });
  let ty = y + 64;
  if (!plan.legs.length) {
    text(ctx, 'Click charted worlds to plot a course.', x + 12, ty, { size: 12, color: COLORS.ink });
    ty += 26;
  }
  const room = Math.max(1, Math.floor((H - 8 - 70 - 140 - ty) / 42) + 1);
  plan.legs.slice(0, room).forEach((leg, i) => {
    const bad = leg.fuelAfter < 0 || leg.dayAfter > CLOCK.voyageDays;
    ctx.fillStyle = 'rgba(127,224,255,0.06)';
    ctx.fillRect(x + 8, ty - 15, pw - 16, 38);
    text(ctx, `${i + 1}`, x + 20, ty + 3, { size: 15, weight: 800, color: bad ? COLORS.red : COLORS.cyan, align: 'center' });
    const what = leg.to.id === 'station' ? 'bank · refuel' : leg.to.stock !== undefined ? 'free fuel' : leg.to.scanned ? 'surveyed' : `ring ×${RING_VALUE[leg.to.ring]}`;
    ctx.font = font(11, 700);
    const ww = ctx.measureText(what).width;
    const far = leg.to.ring !== undefined && leg.to.ring >= 2 && !leg.to.scanned;
    text(ctx, what, x + pw - 12, ty, { size: 11, weight: 700, color: far ? (leg.to.ring >= 4 ? COLORS.magenta : COLORS.amber) : COLORS.dim, align: 'right' });
    const name = leg.to.id === 'station' ? 'Kestrel' : leg.to.name;
    text(ctx, name, x + 34, ty, { size: fitSize(ctx, name, pw - 54 - ww, 13), weight: 700, color: leg.to.hidden ? COLORS.magenta : COLORS.ink });
    text(ctx, `${formatNumber(leg.dist)}u · ${Math.ceil(leg.fuel)} fuel · ${leg.days.toFixed(1)} d`, x + 34, ty + 16, { size: 12, weight: 600, color: bad ? COLORS.red : COLORS.cyan });
    ty += 42;
  });
  if (plan.legs.length > room) {
    text(ctx, `+${plan.legs.length - room} more`, x + 34, ty - 6, { size: 11, color: COLORS.dim });
    ty += 10;
  }
  ty += 4;
  ctx.strokeStyle = 'rgba(127,224,255,0.25)';
  ctx.beginPath();
  ctx.moveTo(x + 12, ty - 10);
  ctx.lineTo(x + pw - 12, ty - 10);
  ctx.stroke();
  const fuelLeft = plan.fuelLeft;
  label(ctx, 'FUEL AFTER ROUTE', x + 12, ty + 6, COLORS.dim, 11);
  text(ctx, `${Math.round(fuelLeft)} / ${SHIP.fuelMax}`, x + pw - 12, ty + 6, { size: 13, weight: 700, color: fuelLeft < 0 ? COLORS.red : COLORS.amber, align: 'right' });
  gauge(ctx, x + 12, ty + 13, pw - 24, 6, fuelLeft / SHIP.fuelMax, COLORS.amber, { segments: 24 });
  ty += 34;
  label(ctx, 'DAYS LEFT AFTER ROUTE', x + 12, ty + 6, COLORS.dim, 11);
  text(ctx, `${Math.max(0, Math.floor(plan.daysLeft))} d`, x + pw - 12, ty + 6, { size: 13, weight: 700, color: plan.daysLeft < 0 ? COLORS.red : COLORS.ink, align: 'right' });
  gauge(ctx, x + 12, ty + 13, pw - 24, 6, plan.daysLeft / CLOCK.voyageDays, COLORS.cyan, { segments: 24 });
  ty += 30;
  const hintsY = y + ph - 50;
  if (hover && ty + 58 < hintsY) {
    const title = hover.hidden ? 'ECHO TARGET' : hover.id === 'station' ? 'WAYSTATION' : hover.stock !== undefined ? `FUEL DEPOT · ${Math.floor(hover.stock)} FREE` : 'CHARTED WORLD';
    panel(ctx, x + 8, ty, pw - 16, 56, { notch: 6, edge: COLORS.amber + '99', opaque: true });
    label(ctx, title, x + 18, ty + 17, COLORS.amber, 11);
    text(ctx, hover.name, x + 18, ty + 34, { size: 13, weight: 700, color: hover.hidden ? COLORS.magenta : COLORS.ink });
    const leg = estimateLeg(state.ship, hover);
    const ring = hover.ring !== undefined && hover.id !== 'station' ? ` · ring ×${RING_VALUE[hover.ring]}` : '';
    text(ctx, `${formatNumber(leg.dist)}u · ~${Math.ceil(leg.fuel)} fuel${ring}`, x + 18, ty + 49, { size: 11, color: COLORS.dim });
  }
  label(ctx, 'CLICK  ADD / DROP · M  BACK', x + 12, hintsY, COLORS.dim, 11);
  label(ctx, 'RIGHT-CLICK  UNDO · C  CLEAR', x + 12, hintsY + 16, COLORS.dim, 11);
  label(ctx, `SURVEYED ${state.stats.scans} · CHARTED ${state.sector.planets.filter((p) => p.charted).length}/${state.sector.planets.length}`, x + 12, hintsY + 34, COLORS.cyan, 11);
}
