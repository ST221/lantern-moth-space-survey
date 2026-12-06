// Screen-space feedback over the console: the red pulse and hull-crack flash of an impact, the
// orange edge-burn and shimmer of a corona, the white flash of a rare find, the glowing
// discovery banner, "+N DATA" numbers that float up from the ship and fly into their counters,
// and banked data streaming into the credits counter at the dock.
import { COLORS, TYPE, label, labelWidth, text, roundRect, font } from './theme.js';
import { hudAnchors, hudLayout } from './hud.js';
import { isMobile, isCompact, legacyUi, mobileLayout, compactLayout } from './layout.js';
import { FLOAT_RISE, FLOAT_LAND } from '../sim/feedback.js';

const TAU = Math.PI * 2;
const RISE = FLOAT_RISE, FLY = FLOAT_LAND;

function ease(t) {
  return t < 0 ? 0 : t > 1 ? 1 : 1 - Math.pow(1 - t, 3);
}

/** Red pulse at the screen's edges after an impact. */
function drawHurt(ctx, fb, w, h) {
  if (fb.hurt <= 0.01) return;
  const g = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.3, w / 2, h / 2, Math.hypot(w, h) * 0.6);
  g.addColorStop(0, 'rgba(255,30,30,0)');
  g.addColorStop(1, `rgba(220,20,30,${0.55 * fb.hurt})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
}

/** Corona heat: an orange glow creeping in from the edges, rippling like hot air. */
function drawHeat(ctx, fb, w, h, time) {
  const heat = fb.heat;
  if (heat < 0.04) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.32, w / 2, h / 2, Math.hypot(w, h) * 0.58);
  g.addColorStop(0, 'rgba(255,120,30,0)');
  g.addColorStop(0.6, `rgba(255,110,30,${0.12 * heat})`);
  g.addColorStop(1, `rgba(255,100,20,${0.7 * heat})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  // Shimmer: thin wavering bands along the top and bottom edges.
  ctx.lineWidth = 2;
  for (let i = 0; i < 6; i += 1) {
    const yTop = 6 + i * 9, yBot = h - 6 - i * 9;
    ctx.strokeStyle = `rgba(255,${170 - i * 12},70,${0.16 * heat * (1 - i / 7)})`;
    for (const y0 of [yTop, yBot]) {
      ctx.beginPath();
      for (let x = 0; x <= w; x += 16) {
        const y = y0 + Math.sin(x * 0.03 + time * 7 + i) * 3 * heat;
        if (x) ctx.lineTo(x, y);
        else ctx.moveTo(x, y);
      }
      ctx.stroke();
    }
  }
  ctx.restore();
  if (heat > 0.35) {
    const msg = heat > 0.58 ? 'CORONA HEAT · HULL BURNING' : 'CORONA HEAT · STEER CLEAR';
    // Compact: 12 real px, in scaled units (k).
    const k = isCompact() ? 12 / (TYPE.caption + 1) / legacyUi() : 1;
    const size = (TYPE.caption + 1) * k;
    const tw = labelWidth(ctx, msg, size) + 32 * k;
    const nav = hudLayout(w, h).nav;
    // Mobile: above the touch buttons, at the foot of the open sky.
    const sky = isMobile() ? mobileLayout(w, h).sky : null;
    const x = sky ? w / 2 - tw / 2 : nav.x + nav.w / 2 - tw / 2, y = sky ? sky.y + sky.h - 40 : nav.y - 16 * k - 30 * k;
    alertPlate(ctx, x, y, tw, 30 * k, COLORS.orange, 0.6 + 0.4 * Math.sin(time * 10));
    label(ctx, msg, x + tw / 2, y + 20 * k, COLORS.orange, size, 'center');
  }
}

/** A bordered, glowing warning plate. */
function alertPlate(ctx, x, y, w, h, color, pulse = 1) {
  ctx.save();
  ctx.shadowColor = color;
  ctx.shadowBlur = 14 * pulse;
  roundRect(ctx, x, y, w, h, 5);
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, 'rgba(40,16,10,0.92)');
  g.addColorStop(1, 'rgba(16,6,6,0.92)');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();
}

/** The discovery banner: a glowing plate with the headline, the find and, for rare ones, rays. */
/** Set while the compact console's banner is drawn in real px (see drawBanner). */
let bannerInRealPx = false;

function drawBanner(ctx, fb, w, time, cardUp = false) {
  const b = fb.banner;
  if (!b || b.t < 0) return;
  if (isCompact() && !bannerInRealPx) {
    // Compact: the phone's banner in real px, over the open sky (under the card when one is up).
    const ui = legacyUi();
    ctx.save();
    ctx.scale(1 / ui, 1 / ui);
    bannerInRealPx = true;
    drawBanner(ctx, fb, w * ui, time, cardUp);
    bannerInRealPx = false;
    ctx.restore();
    return;
  }
  const inK = ease(b.t / 0.35);
  const outK = b.t > b.max - 0.5 ? (b.max - b.t) / 0.5 : 1;
  const alpha = Math.max(0, Math.min(inK, outK));
  const { log } = hudLayout(w, 800);
  const compact = bannerInRealPx, mobile = isMobile() || compact;
  // (Sideways the card is 240 high, so a banner under it still ends above the screen's foot.)
  // Mobile: no wider than the phone (the text keeps its size), and clear of the survey card:
  // under it when upright, beside it when sideways.
  const ML = compact ? compactLayout(w, 480) : mobile ? mobileLayout(w, 800) : null;
  const under = mobile && cardUp;
  const cx = under ? ML.card.x + ML.card.w / 2 : compact ? ML.sky.x + ML.sky.w / 2 : mobile ? w / 2 : (376 + log.x - 14) / 2;
  const room = under ? ML.card.w : compact ? ML.sky.w : mobile ? w - 16 : Infinity;
  const bw = Math.min(b.rare ? 540 : 470, room), bh = b.rare ? 84 : 72;
  const y = (mobile ? (under ? ML.card.y + ML.card.h + 8 : ML.sky.y + 6) : 98) + (1 - inK) * -16;
  const x = cx - bw / 2;
  ctx.save();
  ctx.globalAlpha = alpha;
  if (b.rare) {
    // Rotating god-rays behind a rare banner, kept below the console's top bar.
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 86, w, 400);
    ctx.clip();
    ctx.globalCompositeOperation = 'lighter';
    ctx.translate(cx, y + bh / 2);
    ctx.rotate(time * 0.4);
    for (let i = 0; i < 16; i += 1) {
      ctx.rotate(TAU / 16);
      const g = ctx.createLinearGradient(0, 0, 320, 0);
      g.addColorStop(0, 'rgba(255,220,140,0.28)');
      g.addColorStop(1, 'rgba(255,220,140,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(320, -18);
      ctx.lineTo(320, 18);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }
  // Glow, body, double border.
  ctx.shadowColor = b.color;
  ctx.shadowBlur = 28 + 8 * Math.sin(time * 6);
  roundRect(ctx, x, y, bw, bh, 8);
  const body = ctx.createLinearGradient(0, y, 0, y + bh);
  body.addColorStop(0, 'rgba(34,30,22,0.95)');
  body.addColorStop(0.5, 'rgba(14,16,24,0.95)');
  body.addColorStop(1, 'rgba(8,10,18,0.95)');
  ctx.fillStyle = body;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = b.color;
  ctx.lineWidth = 2;
  ctx.stroke();
  roundRect(ctx, x + 4.5, y + 4.5, bw - 9, bh - 9, 5);
  ctx.strokeStyle = 'rgba(255,255,255,0.14)';
  ctx.lineWidth = 1;
  ctx.stroke();
  // Sheen sweeping across once as it lands.
  const sweep = (b.t - 0.15) / 0.7;
  if (sweep > 0 && sweep < 1) {
    ctx.save();
    roundRect(ctx, x, y, bw, bh, 8);
    ctx.clip();
    const sx = x - 120 + (bw + 240) * sweep;
    const sg = ctx.createLinearGradient(sx - 60, 0, sx + 60, 0);
    sg.addColorStop(0, 'rgba(255,255,255,0)');
    sg.addColorStop(0.5, 'rgba(255,255,255,0.22)');
    sg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = sg;
    ctx.fillRect(x, y, bw, bh);
    ctx.restore();
  }
  // Diamond pips either side of the headline.
  const head = b.title;
  const size = b.rare ? TYPE.title : TYPE.value + 2;
  ctx.save();
  ctx.shadowColor = b.color;
  ctx.shadowBlur = 16;
  label(ctx, head, cx, y + (b.rare ? 38 : 32), '#fff6dc', size, 'center');
  ctx.restore();
  const hw = labelWidth(ctx, head, size) / 2 + 18;
  ctx.fillStyle = b.color;
  for (const side of [-1, 1]) {
    const px = cx + side * hw, py = y + (b.rare ? 30 : 25);
    ctx.beginPath();
    ctx.moveTo(px, py - 5);
    ctx.lineTo(px + 5, py);
    ctx.lineTo(px, py + 5);
    ctx.lineTo(px - 5, py);
    ctx.closePath();
    ctx.fill();
  }
  text(ctx, b.sub, cx, y + bh - 16, { size: TYPE.emphasis, weight: 700, color: b.color, align: 'center' });
  ctx.restore();
}

/** Floating gains: pop up above the ship, hang, then fly into their HUD counter. */
function drawFloaters(ctx, fb, ship, anchors) {
  for (const f of fb.floaters) {
    if (f.t < 0) continue;
    const anchor = anchors[f.field] ?? anchors.data;
    const sx = Math.max(150, Math.min(anchors.data.x + 300, ship.x)), sy = Math.max(255 + (f.slot ?? 0) * 42, ship.y - 46 - (f.slot ?? 0) * 42);
    let x, y, scale, alpha;
    if (f.t < RISE) {
      const k = ease(f.t / RISE);
      x = sx;
      y = sy - 34 * k;
      scale = 0.6 + 0.65 * k - 0.15 * Math.min(1, Math.max(0, (f.t - 0.35) / 0.4));
      alpha = Math.min(1, f.t * 6);
    } else if (f.t < FLY) {
      const k = (f.t - RISE) / (FLY - RISE);
      const e = k * k;
      const x0 = sx, y0 = sy - 34;
      const mx = (x0 + anchor.x) / 2, my = Math.min(y0, anchor.y) - 60;
      x = (1 - e) * (1 - e) * x0 + 2 * (1 - e) * e * mx + e * e * anchor.x;
      y = (1 - e) * (1 - e) * y0 + 2 * (1 - e) * e * my + e * e * anchor.y;
      scale = 1.1 - 0.55 * e;
      alpha = 1;
    } else {
      // Landed: the counter's value glows and a bright bar sweeps under it.
      const k = (f.t - FLY) / (f.max - FLY);
      const a = Math.max(0, 1 - k);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(anchor.x + 20, anchor.y - 6, 0, anchor.x + 20, anchor.y - 6, 70);
      g.addColorStop(0, f.color);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = 0.35 * a;
      ctx.fillStyle = g;
      ctx.fillRect(anchor.x - 50, anchor.y - 40, 140, 60);
      ctx.globalAlpha = a;
      ctx.fillStyle = f.color;
      ctx.fillRect(anchor.x - 40, anchor.y + 12, 120 * Math.min(1, k * 3), 2);
      ctx.restore();
      continue;
    }
    const size = Math.round(TYPE.title * scale);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = font(size, 800);
    const tw = ctx.measureText(f.text).width;
    // Plate behind the number so it always reads.
    roundRect(ctx, x - tw / 2 - 10, y - size - 4, tw + 20, size + 14, 6);
    ctx.fillStyle = 'rgba(4,8,16,0.72)';
    ctx.fill();
    ctx.strokeStyle = f.color;
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.shadowColor = f.color;
    ctx.shadowBlur = 16;
    text(ctx, f.text, x, y + 2, { size, weight: 800, color: '#ffffff', align: 'center' });
    ctx.shadowBlur = 6;
    text(ctx, f.text, x, y + 2, { size, weight: 800, color: f.color, align: 'center', alpha: alpha * 0.6 });
    ctx.restore();
  }
}

/** Banked data: a stream of light from the ship into the credits counter. */
function drawBankStream(ctx, fb, ship, anchors, time) {
  const bank = fb.bank;
  if (!bank) return;
  const to = anchors.credits;
  const from = { x: ship.x, y: ship.y };
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const n = 36;
  for (let i = 0; i < n; i += 1) {
    const start = (i / n) * 1.3;
    const k = (bank.t - start) / 0.6;
    if (k <= 0 || k >= 1) continue;
    const e = k * k * (3 - 2 * k);
    const wob = Math.sin(i * 2.4) * 90;
    const mx = (from.x + to.x) / 2 + wob, my = Math.max(to.y + 50, (from.y + to.y) / 2) + Math.cos(i * 1.7) * 30;
    const x = (1 - e) * (1 - e) * from.x + 2 * (1 - e) * e * mx + e * e * to.x;
    const y = (1 - e) * (1 - e) * from.y + 2 * (1 - e) * e * my + e * e * to.y;
    const fade = k > 0.8 ? (1 - k) / 0.2 : 1;
    ctx.globalAlpha = fade;
    const g = ctx.createRadialGradient(x, y, 0, x, y, 9);
    g.addColorStop(0, 'rgba(255,250,220,1)');
    g.addColorStop(0.35, i % 3 ? 'rgba(255,207,107,0.9)' : 'rgba(127,224,255,0.9)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, 9, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // The counter's cell lights while it fills.
  const glow = Math.max(0, Math.min(1, bank.t / 0.4, (bank.max - bank.t) / 0.5));
  const cg = ctx.createRadialGradient(to.x + 30, to.y, 0, to.x + 30, to.y, 70);
  cg.addColorStop(0, `rgba(255,207,107,${0.22 * glow})`);
  cg.addColorStop(1, 'rgba(255,207,107,0)');
  ctx.fillStyle = cg;
  ctx.fillRect(to.x - 50, to.y - 60, 160, 120);
  ctx.restore();
  const msg = `+${Math.round(bank.amount).toLocaleString('en-US')} CR BANKED`;
  ctx.save();
  ctx.globalAlpha = glow;
  const tw = labelWidth(ctx, msg, TYPE.caption + 1) + 24;
  const px = to.x - 40, py = 88 + Math.sin(time * 4) * 1.5;
  roundRect(ctx, px, py, tw, 24, 4);
  ctx.fillStyle = 'rgba(30,22,8,0.92)';
  ctx.fill();
  ctx.strokeStyle = COLORS.amber;
  ctx.stroke();
  label(ctx, msg, px + 12, py + 16, COLORS.amber, TYPE.caption + 1);
  ctx.restore();
}

/** A white-gold flash for rare finds and vaults. */
function drawFlash(ctx, fb, w, h) {
  if (fb.flash <= 0.01) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = `rgba(255,236,190,${0.55 * fb.flash * fb.flash})`;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

/** The Rift tunnel: space stretched into streaks rushing past the Moth, a violet wash and a white-out
 * at the instant she is thrown across the Reach. */
export function drawWarp(ctx, fb, w, h, ship, time) {
  if (!fb.warp) return;
  const k = fb.warp.t / fb.warp.max;
  const swell = Math.sin(Math.PI * Math.min(1, k));
  ctx.save();
  const wash = ctx.createRadialGradient(ship.x, ship.y, 40, ship.x, ship.y, Math.max(w, h));
  wash.addColorStop(0, `rgba(30,10,60,${0.1 * swell})`);
  wash.addColorStop(1, `rgba(40,8,80,${0.75 * swell})`);
  ctx.fillStyle = wash;
  ctx.fillRect(0, 0, w, h);
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  for (let i = 0; i < 140; i += 1) {
    const a = i * 2.39996 + (i % 7) * 0.13;
    const phase = ((i * 0.618 + time * (1.2 + (i % 5) * 0.35)) % 1);
    const r0 = 60 + phase * phase * Math.max(w, h) * 0.9;
    const len = (30 + 260 * swell) * (0.3 + phase);
    ctx.strokeStyle = i % 3 ? `rgba(199,155,255,${0.55 * swell * phase})` : `rgba(255,250,240,${0.7 * swell * phase})`;
    ctx.lineWidth = 1 + 2.5 * phase * swell;
    ctx.beginPath();
    ctx.moveTo(ship.x + Math.cos(a) * r0, ship.y + Math.sin(a) * r0);
    ctx.lineTo(ship.x + Math.cos(a) * (r0 + len), ship.y + Math.sin(a) * (r0 + len));
    ctx.stroke();
  }
  // White-out around the jump.
  const flash = Math.max(0, 1 - Math.abs(k - 0.5) / 0.12);
  if (flash > 0) {
    ctx.fillStyle = `rgba(240,228,255,${0.9 * flash})`;
    ctx.fillRect(0, 0, w, h);
  }
  ctx.restore();
}

/** Everything above, for one frame of the flight view; `shipAt` is the ship on screen. The
 * banner stands down while a discovery panel is open over the flight. */
export function drawFeedbackOverlay(ctx, state, w, h, time, shipAt, showBanner = true) {
  const fb = state.fb;
  if (!fb) return;
  const anchors = hudAnchors(w, h);
  drawHeat(ctx, fb, w, h, time);
  drawHurt(ctx, fb, w, h);
  drawFlash(ctx, fb, w, h);
  drawBankStream(ctx, fb, shipAt, anchors, time);
  if (showBanner) drawBanner(ctx, fb, w, time, !!state.card);
  drawFloaters(ctx, fb, shipAt, anchors);
}
