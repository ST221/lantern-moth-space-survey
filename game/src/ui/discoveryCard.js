// The answer to a scan: a card with the probe's surface vista, the name of the find, what it
// did to fuel, hull and data, and where an echo beacon now points.
import { RING_VALUE } from '../config.js';
import { COLORS, TYPE, panel, label, labelWidth, text, wrap, plate, keyHint, font, roundRect } from './theme.js';
import { mobileLayout, cardCloseBox, compactLayout, legacyUi } from './layout.js';
import { drawFindIcon } from './icons.js';
import { effectChips } from './hud.js';
import { DISCOVERY } from '../sim/discoveries.js';
import { starOf } from '../sim/sector.js';
import { vistaCanvas } from '../art/vista.js';
import { drawPlanet } from '../art/planets.js';

function starGlowFor(state, planet) {
  const star = starOf(state.sector, planet);
  return star ? star.glow : '#ffd27a';
}

/** The card that rises after a sweep, at the left of the flight view. */
export function drawDiscoveryCard(ctx, state, x, y, time) {
  if (!state.card) return;
  const entry = state.card.entry;
  const planet = state.sector.byId.get(entry.planet);
  const w = 344, vh = 128;
  const blurb = DISCOVERY[planet.find].blurb;
  ctx.save();
  const rise = Math.min(1, (7 - state.card.timer) * 4);
  ctx.globalAlpha = rise;
  ctx.translate(0, (1 - rise) * 20);
  const lines = wrap(ctx, blurb, w - 32, TYPE.caption + 1);
  const h = 44 + vh + 78 + lines.length * 15 + (entry.note ? 22 : 0);
  panel(ctx, x, y, w, h, { title: `SURVEY CARD · ${entry.world.toUpperCase()}`, titleColor: entry.color, edge: entry.color + '99' });
  ctx.drawImage(vistaCanvas(planet, w - 24, vh, starGlowFor(state, planet)), x + 12, y + 32);
  ctx.strokeStyle = entry.color + '66';
  ctx.strokeRect(x + 12.5, y + 32.5, w - 25, vh - 1);
  const probe = `PROBE IMAGE · ${planet.kind.toUpperCase()} WORLD`;
  plate(ctx, x + 18, y + 32 + vh - 24, labelWidth(ctx, probe, TYPE.micro) + 14, 18, entry.color);
  label(ctx, probe, x + 25, y + 32 + vh - 11, 'rgba(255,255,255,0.85)', TYPE.micro);
  let ty = y + 32 + vh + 26;
  drawFindIcon(ctx, planet.find, x + 26, ty - 6, 20, entry.color);
  text(ctx, entry.title, x + 46, ty, { size: TYPE.value, weight: 700, color: entry.color });
  ty += 18;
  text(ctx, `${entry.world} · ${planet.kind} world · day ${entry.day}`, x + 46, ty, { size: TYPE.caption + 1, color: COLORS.dim });
  ty += 22;
  effectChips(ctx, entry.fx, x + 16, ty);
  ty += 20;
  for (const line of lines) {
    text(ctx, line, x + 16, ty, { size: TYPE.caption + 1, color: COLORS.ink, alpha: 0.85 });
    ty += 15;
  }
  if (entry.note) {
    ty += 4;
    text(ctx, `◆ ${entry.note}`, x + 16, ty, { size: TYPE.body, weight: 700, color: COLORS.magenta });
  }
  // Fade timer.
  ctx.fillStyle = entry.color;
  ctx.fillRect(x + 1, y + h - 3, (w - 12) * Math.max(0, state.card.timer / 7), 2);
  ctx.restore();
}

/** The large, centred discovery panel shown when the pilot opens a log entry or a big find lands. */
export function drawDiscoveryFeature(ctx, state, w, h, time) {
  if (!state.card) return;
  const entry = state.card.entry;
  const planet = state.sector.byId.get(entry.planet);
  const pw = 760, ph = 470, px = (w - pw) / 2 - 140, py = (h - ph) / 2 + 20;
  ctx.fillStyle = 'rgba(2,4,10,0.3)';
  ctx.fillRect(0, 0, w, h);
  // A halo in the find's colour behind the panel, so the big moment glows.
  ctx.save();
  ctx.shadowColor = entry.color;
  ctx.shadowBlur = 40;
  ctx.fillStyle = 'rgba(0,0,0,0.01)';
  ctx.fillRect(px + 10, py + 10, pw - 20, ph - 20);
  ctx.strokeStyle = entry.color + '55';
  ctx.lineWidth = 6;
  ctx.strokeRect(px + 4, py + 4, pw - 8, ph - 8);
  ctx.restore();
  panel(ctx, px, py, pw, ph, { title: `DISCOVERY · ${entry.world.toUpperCase()}`, titleColor: entry.color, edge: entry.color + 'aa', opaque: true });
  const vw = pw - 24, vh = 250;
  ctx.drawImage(vistaCanvas(planet, vw, vh, starGlowFor(state, planet)), px + 12, py + 32);
  ctx.strokeStyle = entry.color + '77';
  ctx.strokeRect(px + 12.5, py + 32.5, vw - 1, vh - 1);
  const probe = `SURFACE PROBE · ${planet.name.toUpperCase()} · ${planet.kind.toUpperCase()} WORLD`;
  plate(ctx, px + 22, py + 32 + vh - 32, labelWidth(ctx, probe, TYPE.caption) + 20, 22, entry.color);
  label(ctx, probe, px + 32, py + 32 + vh - 17, 'rgba(255,255,255,0.88)', TYPE.caption);
  // Orbital portrait of the world, inset at the top-left of the vista.
  ctx.save();
  ctx.fillStyle = 'rgba(4,8,16,0.7)';
  ctx.fillRect(px + 22, py + 42, 116, 116);
  ctx.strokeStyle = entry.color + '88';
  ctx.strokeRect(px + 22.5, py + 42.5, 115, 115);
  drawPlanet(ctx, planet, px + 80, py + 100, 40, -2.4);
  label(ctx, 'ORBIT', px + 28, py + 154, COLORS.dim, TYPE.micro);
  ctx.restore();
  let ty = py + 32 + vh + 40;
  drawFindIcon(ctx, planet.find, px + 36, ty - 9, 30, entry.color);
  text(ctx, entry.title, px + 64, ty, { size: TYPE.title + 2, weight: 700, color: entry.color });
  ty += 24;
  text(ctx, `${entry.world} · logged day ${entry.day} · ring ${planet.ring + 1} value ×${RING_VALUE[planet.ring]}`, px + 64, ty, { size: TYPE.body, color: COLORS.dim });
  ty += 32;
  effectChips(ctx, entry.fx, px + 24, ty);
  ty += 26;
  for (const line of wrap(ctx, DISCOVERY[planet.find].blurb, pw - 48, 13)) {
    text(ctx, line, px + 24, ty, { size: 13, color: COLORS.ink });
    ty += 18;
  }
  ty += 8;
  if (entry.note) {
    text(ctx, `◆ ${entry.note}${entry.fx.reveal ? ' — marked on the star map' : ''}`, px + 24, ty, { size: 14, weight: 700, color: COLORS.magenta });
    ty += 22;
  }
  const next = entry.fx.data ? `▸ Unbanked data now ${state.data.toLocaleString('en-US')} — dock at Kestrel to turn it into credits` : '';
  if (next) text(ctx, next, px + 24, ty, { size: 12, color: COLORS.cyan });
  const cw = labelWidth(ctx, 'CONTINUE', TYPE.caption + 1);
  keyHint(ctx, 'E', 'CONTINUE', px + pw - 20 - cw - 40, py + ph - 18, { size: TYPE.caption + 1 });
}

// ---------------------------------------------------------------- mobile (ui/layout.js)

/** Effect chips at 1.15x, so their text reads at 11.5 px on a phone. */
function chipsAt(ctx, fx, x, y, k = 1.15) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(k, k);
  effectChips(ctx, fx, 0, 0);
  ctx.restore();
}

/** Shrink to fit a width, never under 11 px. */
function fitText(ctx, str, width, size, weight = 700) {
  let s = size;
  ctx.font = font(s, weight);
  while (s > 11 && ctx.measureText(str).width > width) {
    s -= 0.5;
    ctx.font = font(s, weight);
  }
  return s;
}

/**
 * The survey card across the phone, with a close box big enough for a thumb. The compact console
 * passes its own box and no close box (the keyboard closes it).
 */
export function drawDiscoveryCardMobile(ctx, state, w, h, time, { box = null, closable = true } = {}) {
  if (!state.card) return;
  const entry = state.card.entry;
  const planet = state.sector.byId.get(entry.planet);
  const { card: c, wide } = box ? { card: box, wide: true } : mobileLayout(w, h);
  ctx.save();
  const rise = Math.min(1, (7 - state.card.timer) * 4);
  ctx.globalAlpha = rise;
  ctx.translate(0, (1 - rise) * 20);
  panel(ctx, c.x, c.y, c.w, c.h, { notch: 8, edge: entry.color + '99', opaque: true });
  const head = `SURVEY CARD · ${entry.world.toUpperCase()}`;
  label(ctx, head, c.x + 12, c.y + 22, entry.color, fitText(ctx, head, c.w - (closable ? 70 : 24), 12, 600));
  if (closable && !state.card.feature) {
    const b = cardCloseBox(w, h), bx = b.x + b.w / 2, by = b.y + b.h / 2;
    ctx.strokeStyle = COLORS.ink;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(bx, by, 15, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(bx - 6, by - 6);
    ctx.lineTo(bx + 6, by + 6);
    ctx.moveTo(bx + 6, by - 6);
    ctx.lineTo(bx - 6, by + 6);
    ctx.stroke();
    ctx.lineWidth = 1;
  }
  const vh = wide ? 84 : 112;
  ctx.drawImage(vistaCanvas(planet, c.w - 24, vh, starGlowFor(state, planet)), c.x + 12, c.y + 38);
  ctx.strokeStyle = entry.color + '66';
  ctx.strokeRect(c.x + 12.5, c.y + 38.5, c.w - 25, vh - 1);
  let ty = c.y + 38 + vh + 26;
  drawFindIcon(ctx, planet.find, c.x + 24, ty - 6, 20, entry.color);
  text(ctx, entry.title, c.x + 44, ty, { size: fitText(ctx, entry.title, c.w - 56, 17), weight: 700, color: entry.color });
  ty += 19;
  const sub = `${entry.world} · ${planet.kind} world · day ${entry.day}`;
  text(ctx, sub, c.x + 44, ty, { size: fitText(ctx, sub, c.w - 56, 12, 500), color: COLORS.dim });
  ty += 24;
  chipsAt(ctx, entry.fx, c.x + 14, ty);
  ty += 24;
  const noteLines = entry.note ? wrap(ctx, `◆ ${entry.note}`, c.w - 28, 12, 700).slice(0, 2) : [];
  const room = Math.floor((c.y + c.h - 10 - noteLines.length * 15 - ty + 15) / 16);
  const lines = wrap(ctx, DISCOVERY[planet.find].blurb, c.w - 28, 12.5);
  lines.slice(0, Math.max(0, room)).forEach((line, i, shown) => {
    const cut = i === shown.length - 1 && shown.length < lines.length;
    text(ctx, cut ? `${line.replace(/\W*\s*\S*$/, '')}…` : line, c.x + 14, ty, { size: 12.5, color: COLORS.ink, alpha: 0.9 });
    ty += 16;
  });
  for (const line of noteLines) {
    text(ctx, line, c.x + 14, ty, { size: 12, weight: 700, color: COLORS.magenta });
    ty += 15;
  }
  ctx.fillStyle = entry.color;
  ctx.fillRect(c.x + 1, c.y + c.h - 3, (c.w - 12) * Math.max(0, state.card.timer / 7), 2);
  ctx.restore();
}

/** The continue button of the full-screen discovery panel. */
export function featureContinueBox(w, h) {
  const bw = Math.min(w - 48, 280);
  return { x: (w - bw) / 2, y: h - 8 - 14 - 48, w: bw, h: 48 };
}

/**
 * The big find, filling the phone; a tap anywhere (or the button) carries on. The compact console
 * passes its own box (left of the survey log) and asks for the E key in place of the button.
 */
export function drawDiscoveryFeatureMobile(ctx, state, w, h, time, { box = null, keys = false } = {}) {
  if (!state.card) return;
  const entry = state.card.entry;
  const planet = state.sector.byId.get(entry.planet);
  const { x: px, y: py, w: pw, h: ph } = box ?? { x: 8, y: 8, w: w - 16, h: h - 16 };
  const wide = pw >= 624;
  ctx.fillStyle = keys ? 'rgba(2,4,10,0.3)' : 'rgba(2,4,10,0.6)';
  ctx.fillRect(0, 0, w, h);
  if (keys) {
    // A halo in the find's colour, as on the desktop panel.
    ctx.save();
    ctx.shadowColor = entry.color;
    ctx.shadowBlur = 28;
    ctx.strokeStyle = entry.color + '55';
    ctx.lineWidth = 5;
    ctx.strokeRect(px + 3, py + 3, pw - 6, ph - 6);
    ctx.restore();
  }
  panel(ctx, px, py, pw, ph, { notch: 10, edge: entry.color + 'aa', opaque: true });
  const head = `DISCOVERY · ${entry.world.toUpperCase()}`;
  label(ctx, head, px + 14, py + 24, entry.color, fitText(ctx, head, pw - 28, 13, 600));
  const btn = keys ? { x: px, y: py + ph - 30, w: pw, h: 0 } : featureContinueBox(w, h);
  // Upright: the vista on top and the words below. Sideways: the vista on the left.
  const vw = wide ? Math.round((pw - 36) * 0.42) : pw - 24;
  const vh = wide ? btn.y - py - 46 : Math.min(keys ? 172 : 220, Math.round(pw * 0.56));
  const vx = px + 12, vy = py + 36;
  ctx.drawImage(vistaCanvas(planet, vw, vh, starGlowFor(state, planet)), vx, vy);
  ctx.strokeStyle = entry.color + '77';
  ctx.strokeRect(vx + 0.5, vy + 0.5, vw - 1, vh - 1);
  drawPlanet(ctx, planet, vx + 40, vy + 40, 26, -2.4);
  const tx = wide ? vx + vw + 16 : px + 14;
  const tw = wide ? px + pw - 14 - tx : pw - 28;
  let ty = wide ? vy + 20 : vy + vh + 30;
  drawFindIcon(ctx, planet.find, tx + 12, ty - 7, 24, entry.color);
  text(ctx, entry.title, tx + 32, ty, { size: fitText(ctx, entry.title, tw - 32, 21), weight: 700, color: entry.color });
  ty += 22;
  const sub = `${entry.world} · day ${entry.day} · ring ${planet.ring + 1} ×${RING_VALUE[planet.ring]}`;
  text(ctx, sub, tx, ty, { size: fitText(ctx, sub, tw, 12.5, 500), color: COLORS.dim });
  ty += 26;
  chipsAt(ctx, entry.fx, tx, ty, 1.25);
  ty += 28;
  const lines = [];
  for (const line of wrap(ctx, DISCOVERY[planet.find].blurb, tw, 13.5)) lines.push([line, 13.5, 500, COLORS.ink]);
  if (entry.note) for (const line of wrap(ctx, `◆ ${entry.note}${entry.fx.reveal ? ' — marked on the star map' : ''}`, tw, 13, 700)) lines.push([line, 13, 700, COLORS.magenta]);
  if (entry.fx.data) for (const line of wrap(ctx, `▸ Unbanked data now ${state.data.toLocaleString('en-US')} — dock at Kestrel to bank it`, tw, 12.5)) lines.push([line, 12.5, 500, COLORS.cyan]);
  for (const [line, size, weight, color] of lines) {
    if (ty > btn.y - 12) break;
    text(ctx, line, tx, ty, { size, weight, color });
    ty += size + 5;
  }
  if (keys) {
    const cw = labelWidth(ctx, 'CONTINUE', 12);
    keyHint(ctx, 'E', 'CONTINUE', px + pw - 14 - cw - 40, py + ph - 12, { size: 12 });
    return;
  }
  roundRect(ctx, btn.x, btn.y, btn.w, btn.h, 8);
  ctx.fillStyle = 'rgba(255,207,107,0.14)';
  ctx.fill();
  ctx.strokeStyle = COLORS.amber;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.lineWidth = 1;
  text(ctx, 'CONTINUE', btn.x + btn.w / 2, btn.y + 30, { size: 16, weight: 800, color: COLORS.amber, align: 'center' });
}

// ---------------------------------------------------------------- compact (ui/layout.js)

/** The survey card in the compact console: the phone card, in real px, at the left of the sky. */
export function drawDiscoveryCardCompact(ctx, state, w, h, time) {
  if (!state.card) return;
  const ui = legacyUi(), C = compactLayout(w * ui, h * ui);
  ctx.save();
  ctx.scale(1 / ui, 1 / ui);
  drawDiscoveryCardMobile(ctx, state, w * ui, h * ui, time, { box: C.card, closable: false });
  ctx.restore();
}

/** A big find in the compact console: the vista and the words left of the survey log. */
export function drawDiscoveryFeatureCompact(ctx, state, w, h, time) {
  if (!state.card) return;
  const ui = legacyUi(), C = compactLayout(w * ui, h * ui);
  ctx.save();
  ctx.scale(1 / ui, 1 / ui);
  drawDiscoveryFeatureMobile(ctx, state, w * ui, h * ui, time, { box: C.feature, keys: true });
  ctx.restore();
}
