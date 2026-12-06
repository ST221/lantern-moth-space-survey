// The quieter screens: the title card over a drifting demo flight, the waystation dock menu,
// and the pause veil.
import { COLORS, TYPE, PAD, panel, label, labelWidth, text, keycap, keyHint, plate, roundRect, vignette, formatNumber, font, wrap } from './theme.js';
import { STATION, CLOCK } from '../config.js';
import { dayOf, fuelQuote, hullQuote } from '../sim/voyage.js';

export function drawTitle(ctx, w, h, time, info = {}) {
  vignette(ctx, w, h, 0.75);
  const cy = h * 0.3;
  // The name, glowing over the demo flight.
  ctx.save();
  ctx.shadowColor = 'rgba(255,190,90,0.8)';
  ctx.shadowBlur = 36;
  text(ctx, 'LANTERN MOTH', w / 2, cy, { size: TYPE.display + 8, weight: 800, color: COLORS.amber, align: 'center' });
  ctx.restore();
  label(ctx, 'A SURVEY OF THE VEIL REACH', w / 2, cy + 40, COLORS.cyan, TYPE.emphasis + 2, 'center');
  // Briefing panel.
  const pw = Math.min(980, w - 80), ph = 256, px = (w - pw) / 2, py = h - ph - 70;
  panel(ctx, px, py, pw, ph, { title: 'MISSION BRIEFING', titleColor: COLORS.amber });
  const lines = [
    'Fly the survey skiff out from Kestrel Waystation. Every burn spends fuel; every day spends the reactor clock.',
    'Sweep worlds with the lantern: ice refuels, wrecks mend the hull, relics and life pay in survey data,',
    'and echo beacons point to hidden worlds past the rim. Bank your data at Kestrel before the clock runs out.',
    'Glowing caches lie scattered in drifts: fuel, hull patches, data. Each is yours once; chain a drift for bonus data.',
  ];
  lines.forEach((l, i) => text(ctx, l, w / 2, py + 64 + i * 22, { size: TYPE.body + 1, color: COLORS.ink, align: 'center', alpha: 0.9 }));
  // Controls as keycaps, centred.
  const keys = [['W', 'THRUST'], ['A D', 'TURN'], ['S', 'RETRO'], ['E', 'SWEEP'], ['M', 'STAR MAP'], ['H', 'HOME'], ['F', 'DOCK'], ['P', 'PAUSE'], ['0', info.muted ? 'SOUND OFF' : 'SOUND']];
  const measure = keys.reduce((sum, [k, a]) => sum + labelWidth(ctx, a, TYPE.caption + 1) + k.length * 8 + 22 + 8 + 18, -18);
  let kx = w / 2 - measure / 2;
  for (const [k, a] of keys) kx = keyHint(ctx, k, a, kx, py + 180, { size: TYPE.caption + 1 });
  // Launch prompt in a pulsing plate.
  const blink = 0.6 + 0.4 * Math.sin(time * 3);
  const msg = 'PRESS ENTER OR CLICK TO LAUNCH';
  const mw = labelWidth(ctx, msg, TYPE.emphasis) + 40;
  ctx.save();
  ctx.shadowColor = `rgba(255,207,107,${0.6 * blink})`;
  ctx.shadowBlur = 18;
  plate(ctx, w / 2 - mw / 2, py + 204, mw, 34, COLORS.amber);
  ctx.restore();
  label(ctx, msg, w / 2, py + 226, `rgba(255,207,107,${0.55 + 0.45 * blink})`, TYPE.emphasis, 'center');
  // Personal best and the last sector flown, kept between visits.
  const record = [info.best ? `PERSONAL BEST ${formatNumber(info.best)}` : '', info.lastSeed ? `LAST SECTOR ${info.lastSeed}` : ''].filter(Boolean).join('   ·   ');
  if (record) label(ctx, record, w / 2, cy + 70, COLORS.dim, TYPE.caption + 1, 'center');
}

/** The dock menu rows, for drawing and for clicks/taps: { key, cmd, x, y, w, h }. */
export function dockRows(w, h) {
  const pw = 400, ph = 252, px = 16, py = h - 90 - ph;
  return { px, py, pw, ph, rows: [['1', 'buyFuel'], ['2', 'buyHull'], ['3', 'retire'], ['F', 'dock']].map(([key, cmd], i) => ({ key, cmd, x: px + 12, y: py + 74 + i * 42, w: pw - 24, h: 34 })) };
}

/** A quote line: everything the credits cover, the price, or why nothing can be bought. */
function quoteRow(q, full, verb, unit, price) {
  if (!q.want) return [full, '—', COLORS.dim];
  if (!q.units) return [`${verb} ${q.want} ${unit}`, `need ${price} cr`, COLORS.red];
  if (q.units < q.want) return [`${verb} ${q.units}/${q.want} ${unit}`, `${q.cost} cr · all you have`, COLORS.amber];
  return [`${verb} ${q.units} ${unit}`, `${q.cost} cr`, COLORS.dim];
}

/** The dock panel's four lines [what, cost, tint] and the credits shown, shared with the touch sheet. */
export function dockLines(state) {
  // The same numbers buyFuel/buyHull will use: what the credits on hand actually cover.
  const fuel = fuelQuote(state), hull = hullQuote(state);
  return {
    credits: `${formatNumber(state.fb ? state.fb.shown.credits : state.credits)} cr`,
    rows: [
      quoteRow(fuel, 'Tanks full', 'Refuel', 'units', fuel.want * STATION.fuelPrice),
      quoteRow(hull, 'Hull intact', 'Patch hull', 'pts', hull.want * STATION.hullPrice),
      ['End the voyage here', 'keep all data', COLORS.dim],
      ['Undock and fly on', `${Math.floor(CLOCK.voyageDays - dayOf(state))} days left`, COLORS.dim],
    ],
  };
}

export function drawDockPanel(ctx, state, w, h) {
  const { px, py, pw, ph, rows: boxes } = dockRows(w, h);
  const { credits, rows } = dockLines(state);
  panel(ctx, px, py, pw, ph, { title: 'DOCKED · KESTREL WAYSTATION', titleColor: COLORS.amber, opaque: true });
  label(ctx, 'CREDITS ON HAND', px + PAD, py + 56, COLORS.dim, TYPE.caption);
  text(ctx, credits, px + pw - PAD, py + 57, { size: TYPE.value, weight: 700, color: COLORS.amber, align: 'right' });
  rows.forEach(([what, cost, tint], i) => {
    const b = boxes[i];
    roundRect(ctx, b.x, b.y, b.w, b.h, 4);
    ctx.fillStyle = 'rgba(127,224,255,0.05)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(127,224,255,0.12)';
    ctx.stroke();
    keycap(ctx, b.key, px + 22, b.y + 7);
    text(ctx, what, px + 58, b.y + 22, { size: TYPE.body + 1, color: COLORS.ink });
    text(ctx, cost, px + pw - 24, b.y + 22, { size: TYPE.caption + 1, color: tint, align: 'right' });
  });
}

/** The pause menu's buttons, for drawing and for clicks/taps: { key, cmd, text, x, y, w, h }. */
export function pauseButtons(w, h, muted) {
  const bw = 360, bh = 42, x = w / 2 - bw / 2, y0 = h / 2 - 34;
  return [
    ['P', 'pause', 'Resume voyage'],
    ['R', 'restart', 'Restart voyage · same sector'],
    ['N', 'newSector', 'Abandon · new sector'],
    ['0', 'mute', muted ? 'Sound: off' : 'Sound: on'],
  ].map(([key, cmd, label], i) => ({ key, cmd, text: label, x, y: y0 + i * (bh + 10), w: bw, h: bh }));
}

export function drawPause(ctx, w, h, muted = false) {
  ctx.fillStyle = 'rgba(2,4,10,0.66)';
  ctx.fillRect(0, 0, w, h);
  text(ctx, 'PAUSED', w / 2, h / 2 - 70, { size: 40, weight: 800, color: COLORS.amber, align: 'center' });
  for (const b of pauseButtons(w, h, muted)) {
    roundRect(ctx, b.x, b.y, b.w, b.h, 5);
    ctx.fillStyle = 'rgba(12,24,40,0.92)';
    ctx.fill();
    ctx.strokeStyle = b.cmd === 'pause' ? 'rgba(255,207,107,0.6)' : 'rgba(127,224,255,0.3)';
    ctx.stroke();
    keycap(ctx, b.key, b.x + 12, b.y + 11);
    text(ctx, b.text, b.x + 50, b.y + 27, { size: TYPE.body + 2, color: b.cmd === 'newSector' ? COLORS.red : COLORS.ink });
  }
  label(ctx, 'P OR ESC TO RESUME · CLICK OR TAP A LINE', w / 2, h / 2 + 196, COLORS.dim, 11, 'center');
}

// ---------------------------------------------------------------------------------------------
// Mobile title (ui/layout.js): laid out in real pixels, every line 12px or more.

const BRIEFING = 'Fly the survey skiff out from Kestrel Waystation. Every burn spends fuel; every day spends the reactor clock. Sweep worlds with the lantern: ice refuels, wrecks mend the hull, relics and life pay in survey data, and echo beacons point to hidden worlds past the rim. Glowing caches lie in drifts: fuel, hull patches, data. Bank your data at Kestrel before the clock runs out.';
const TOUCH_HELP = 'LEFT HALF: DRAG TO STEER & BURN · BIG BUTTON: SWEEP · MAP, HOME, DOCK ON THE RIGHT';

function fitTitle(ctx, str, maxW, size, weight) {
  ctx.font = font(size, weight);
  const wd = ctx.measureText(str).width;
  return wd > maxW ? Math.max(24, Math.floor(size * maxW / wd)) : size;
}

/** Where the mobile title puts its name block and its briefing (also the demo flight's occluders). */
export function titleMobileLayout(ctx, w, h, info = {}) {
  const wide = w > h;
  const nameSize = fitTitle(ctx, 'LANTERN MOTH', w - 40, wide ? 40 : 44, 800);
  const nameY = wide ? 18 + nameSize : Math.round(h * 0.1) + nameSize;
  const subY = nameY + 26;
  const record = [info.best ? `PERSONAL BEST ${formatNumber(info.best)}` : '', info.lastSeed ? `LAST SECTOR ${info.lastSeed}` : ''].filter(Boolean).join('  ·  ');
  const extra = [record, !wide ? 'TURN SIDEWAYS FOR A BIGGER VIEW' : ''].filter(Boolean);
  const headBottom = subY + 8 + extra.length * 18;
  const pw = Math.min(760, w - 24), px = (w - pw) / 2;
  const body = wrap(ctx, BRIEFING, pw - 28, 13);
  const help = wrap(ctx, TOUCH_HELP, pw - 28, 12, 600).concat(wrap(ctx, KEYS_HELP(info), pw - 28, 12, 600));
  const ph = 36 + body.length * 18 + 10 + help.length * 17 + 8;
  const plateH = 46, plateY = h - plateH - (wide ? 10 : 28);
  const py = Math.max(headBottom + 8, plateY - 12 - ph);
  return { wide, nameSize, nameY, subY, extra, headBottom, px, py, pw, ph, body, help, plateY, plateH };
}

const KEYS_HELP = (info) => `KEYS: W A D S FLY · E SWEEP · M MAP · H HOME · F DOCK · P PAUSE · 0 ${info.muted ? 'SOUND OFF' : 'SOUND'}`;

export function drawTitleMobile(ctx, w, h, time, info = {}) {
  vignette(ctx, w, h, 0.75);
  const T = titleMobileLayout(ctx, w, h, info);
  ctx.save();
  ctx.shadowColor = 'rgba(255,190,90,0.8)';
  ctx.shadowBlur = 28;
  text(ctx, 'LANTERN MOTH', w / 2, T.nameY, { size: T.nameSize, weight: 800, color: COLORS.amber, align: 'center' });
  ctx.restore();
  label(ctx, 'A SURVEY OF THE VEIL REACH', w / 2, T.subY, COLORS.cyan, 13, 'center');
  T.extra.forEach((l, i) => label(ctx, l, w / 2, T.subY + 22 + i * 18, COLORS.dim, 12, 'center'));
  // Briefing, then the controls for touch and for keys.
  panel(ctx, T.px, T.py, T.pw, T.ph, {});
  label(ctx, 'MISSION BRIEFING', T.px + 14, T.py + 24, COLORS.amber, 12);
  T.body.forEach((l, i) => text(ctx, l, T.px + 14, T.py + 48 + i * 18, { size: 13, color: COLORS.ink, alpha: 0.92 }));
  const hy = T.py + 48 + T.body.length * 18 + 8;
  T.help.forEach((l, i) => text(ctx, l, T.px + 14, hy + i * 17, { size: 12, weight: 600, color: COLORS.cyan }));
  // Launch prompt in a pulsing plate.
  const blink = 0.6 + 0.4 * Math.sin(time * 3);
  const msg = 'TAP OR PRESS ENTER TO LAUNCH';
  const mw = Math.min(w - 32, labelWidth(ctx, msg, 15) + 48);
  ctx.save();
  ctx.shadowColor = `rgba(255,207,107,${0.6 * blink})`;
  ctx.shadowBlur = 18;
  plate(ctx, w / 2 - mw / 2, T.plateY, mw, T.plateH, COLORS.amber);
  ctx.restore();
  label(ctx, msg, w / 2, T.plateY + T.plateH / 2 + 6, `rgba(255,207,107,${0.6 + 0.4 * blink})`, 15, 'center');
}
