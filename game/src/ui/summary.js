// The voyage report: why the voyage ended, the score and the surveyor's rank it earns, the
// route flown across the Reach, the ledger of fuel, hull and credits, and every find.
import { CLOCK } from '../config.js';
import { COLORS, panel, label, text, formatNumber, font } from './theme.js';
import { drawFindIcon } from './icons.js';
import { effectChips, chipsWidth } from './hud.js';
import { drawBackdrop } from '../art/backdrop.js';
import { createLabeler } from './starmap.js';
import { drawStarIcon } from '../art/stars.js';
import { drawPlanet } from '../art/planets.js';
import { drawShipIcon } from '../art/ship.js';

const REASONS = {
  clock: ['REACTOR CLOCK SPENT', 'The lantern dims. The Moth coasts home on her last day of power.'],
  hull: ['HULL BREACH', 'The plating gave out. The survey beacon carries what it can.'],
  adrift: ['ADRIFT, TANKS DRY', 'No fuel, no way home. The data goes out on the emergency band.'],
  retired: ['RETURNED TO KESTREL', 'Safe in dock with every byte of survey data banked.'],
};

const RANKS = [
  [12000, 'Lantern-Bearer of the Reach'],
  [8000, 'Master Cartographer'],
  [5000, 'Deep Surveyor'],
  [2500, 'Survey Pilot'],
  [0, 'Cadet Charter'],
];

export function rankFor(score) {
  return RANKS.find(([min]) => score >= min)[1];
}

function drawVoyageMap(ctx, state, x, y, w, h, time) {
  panel(ctx, x, y, w, h, { title: 'ROUTE FLOWN' });
  const pts = [...state.breadcrumbs, ...state.sector.stars, ...state.sector.planets.filter((p) => p.charted)];
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const p of pts) {
    minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
    minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y);
  }
  const scale = Math.min((w - 60) / (maxX - minX + 400), (h - 70) / (maxY - minY + 400));
  const mx = (minX + maxX) / 2, my = (minY + maxY) / 2;
  const cx = x + w / 2, cy = y + 30 + (h - 30) / 2;
  const at = (px, py) => ({ x: cx + (px - mx) * scale, y: cy + (py - my) * scale });
  const labels = createLabeler(ctx, { x: x + 8, y: y + 40, w: w - 16, h: h - 70 });
  for (const star of state.sector.stars) {
    const p = at(star.x, star.y);
    drawStarIcon(ctx, star, p.x, p.y, 5);
    labels.reserve(p.x - 7, p.y - 7, 14, 14);
  }
  for (const planet of state.sector.planets) {
    if (!planet.charted) continue;
    const p = at(planet.x, planet.y);
    drawPlanet(ctx, planet, p.x, p.y, planet.hidden ? 8 : 5.5, null);
    labels.reserve(p.x - 9, p.y - 9, 18, 18);
    if (planet.scanned) {
      ctx.strokeStyle = COLORS.green;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 10, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  // The wake, cooling from cyan at launch to amber at the end of the voyage.
  ctx.save();
  ctx.lineWidth = 1.8;
  ctx.lineCap = 'round';
  const crumbs = state.breadcrumbs;
  for (let i = 1; i < crumbs.length; i += 1) {
    const f = i / crumbs.length;
    const a = at(crumbs[i - 1].x, crumbs[i - 1].y), b = at(crumbs[i].x, crumbs[i].y);
    ctx.strokeStyle = `rgb(${Math.round(127 + 128 * f)},${Math.round(224 - 17 * f)},${Math.round(255 - 148 * f)})`;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
  ctx.restore();
  // Star names on plates, wherever around the star there is room.
  for (const star of state.sector.stars) {
    if (star.companion) continue;
    const p = at(star.x, star.y);
    const name = star.name.toUpperCase();
    const color = 'rgba(255,230,190,0.9)';
    if (!labels.place(name, p.x, p.y - 16, color, 8)) if (!labels.place(name, p.x, p.y + 24, color, 8)) if (!labels.place(name, p.x + 14, p.y + 4, color, 8, 'left')) labels.place(name, p.x - 14, p.y + 4, color, 8, 'right');
  }
  labels.flush();
  label(ctx, 'LAUNCH', x + 20, y + h - 14, COLORS.cyan, 9);
  label(ctx, '→ END OF VOYAGE', x + 72, y + h - 14, COLORS.amber, 9);
  const s = at(state.ship.x, state.ship.y);
  drawShipIcon(ctx, s.x, s.y, state.ship.angle, 8);
  const k = at(0, 0);
  ctx.strokeStyle = COLORS.amber;
  ctx.strokeRect(k.x - 4, k.y - 4, 8, 8);
}

/** Cut a line to fit maxW at this type size, ending in an ellipsis when it had to be cut. */
function fit(ctx, str, maxW, size, weight = 500) {
  ctx.font = font(size, weight);
  if (ctx.measureText(str).width <= maxW) return str;
  let s = str;
  while (s.length > 1 && ctx.measureText(`${s}…`).width > maxW) s = s.slice(0, -1);
  return `${s.trimEnd()}…`;
}

export function drawSummary(ctx, state, w, h, time, backdrop, record = null) {
  drawBackdrop(ctx, backdrop, 0, 0, w, h, 0.7);
  ctx.fillStyle = 'rgba(3,6,14,0.55)';
  ctx.fillRect(0, 0, w, h);
  const over = state.over;
  const [headline, line] = REASONS[over.reason];
  label(ctx, 'VOYAGE REPORT · LANTERN MOTH · VEIL REACH', 40, 52, COLORS.dim, 11);
  if (record) {
    const best = record.isNew ? `NEW PERSONAL BEST · ${formatNumber(over.score)}` : `PERSONAL BEST ${formatNumber(record.best)}`;
    label(ctx, best, w - 40, 52, record.isNew ? COLORS.amber : COLORS.dim, 11, 'right');
  }
  text(ctx, headline, 40, 92, { size: 34, weight: 700, color: over.reason === 'retired' || over.reason === 'clock' ? COLORS.amber : COLORS.red });
  text(ctx, line, 40, 118, { size: 13, color: COLORS.ink, alpha: 0.85 });

  // Score block.
  panel(ctx, 40, 140, 470, 150, { title: 'SURVEY SCORE', titleColor: COLORS.amber });
  text(ctx, formatNumber(over.score), 60, 222, { size: 58, weight: 700, color: COLORS.amber });
  text(ctx, rankFor(over.score), 60, 256, { size: 17, weight: 700, color: COLORS.ink });
  label(ctx, `ENDED DAY ${over.day} OF ${CLOCK.voyageDays}`, 60, 276, COLORS.dim, 10);
  const hidden = state.sector.planets.filter((p) => p.hidden);
  const found = hidden.filter((p) => p.scanned).length;
  label(ctx, 'HIDDEN WORLDS', 360, 190, COLORS.dim, 10);
  text(ctx, `${found} / ${hidden.length}`, 360, 214, { size: 22, weight: 700, color: COLORS.magenta });
  label(ctx, 'WORLDS SURVEYED', 360, 244, COLORS.dim, 10);
  text(ctx, `${state.stats.scans}`, 360, 268, { size: 22, weight: 700, color: COLORS.green });

  // Ledger.
  panel(ctx, 40, 304, 470, 196, { title: 'LEDGER' });
  const rows = [
    ['Distance flown', `${formatNumber(state.stats.distance)} u`],
    ['Fuel burned', `${formatNumber(state.stats.fuelBurned)} units`],
    ['Hull lost to rocks, suns & storms', `${formatNumber(state.stats.hullLost)}`],
    ['Credits (banked & on hand)', `${formatNumber(state.credits)} cr`],
    ['Unbanked data kept', `${formatNumber(over.unbankedKept)} of ${formatNumber(over.unbanked)}`],
    ['Survey bonus (25 per world)', `+${formatNumber(state.stats.scans * 25)}`],
  ];
  rows.forEach(([k, v], i) => {
    const ry = 362 + i * 24;
    text(ctx, k, 60, ry, { size: 12, color: COLORS.dim });
    text(ctx, v, 490, ry, { size: 13, weight: 700, color: COLORS.ink, align: 'right' });
  });

  drawVoyageMap(ctx, state, 530, 140, w - 570, 360, time);

  // Finds.
  panel(ctx, 40, 514, w - 80, h - 554, { title: `DISCOVERIES · ${state.log.filter((e) => e.planet).length} · FINEST FINDS` });
  const finds = state.log.filter((e) => e.planet).slice().sort((a, b) => b.fx.data - a.fx.data);
  const colW = (w - 120) / 3;
  finds.slice(0, 12).forEach((entry, i) => {
    const col = i % 3, row = Math.floor(i / 3);
    const fx = 60 + col * colW, fy = 560 + row * 44;
    if (fy > h - 60) return;
    drawFindIcon(ctx, entry.find, fx + 8, fy - 4, 15, entry.color);
    // Long names (a wreck's full title) are cut short of the effect chips beside them.
    const room = colW - 16 - 24 - chipsWidth(ctx, entry.fx) - 10;
    text(ctx, fit(ctx, entry.title, room, 12, 700), fx + 24, fy, { size: 12, weight: 700, color: entry.color });
    text(ctx, fit(ctx, `${entry.world} · D${entry.day}`, colW - 16 - 24, 10), fx + 24, fy + 15, { size: 10, color: COLORS.dim });
    effectChips(ctx, entry.fx, fx + colW - 16, fy, true);
  });
  label(ctx, '[ENTER] NEW SECTOR   ·   [R] FLY THIS SECTOR AGAIN', w / 2, h - 18, COLORS.amber, 11, 'center');
}
