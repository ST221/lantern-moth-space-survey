// Caches in the flight view: a glowing beacon for each (amber fuel cell, green hull patch, cyan
// data shard, pink lantern bloom), the burst as one is drawn into the lantern, and edge pips
// pointing at the nearest caches just off-screen so the next drift is worth chasing.
import { CACHE_KINDS } from '../sim/caches.js';
import { CACHE } from '../config.js';
import { TYPE } from '../ui/theme.js';

const TAU = Math.PI * 2;

function rgba(hex, a) {
  const n = Number.parseInt(hex.slice(1), 16);
  return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`;
}

/** The cache body, centred on 0,0 at radius r. */
function drawBody(ctx, kind, r, color) {
  ctx.lineWidth = Math.max(1, r * 0.12);
  ctx.strokeStyle = 'rgba(255,250,235,0.9)';
  const shade = ctx.createLinearGradient(-r, -r, r, r);
  shade.addColorStop(0, '#fffbe8');
  shade.addColorStop(0.35, color);
  shade.addColorStop(1, rgba(color, 0.35));
  ctx.fillStyle = shade;
  ctx.beginPath();
  if (kind === 'fuel') {
    // A capsule with two bands.
    const w = r * 0.62, h = r * 1.05;
    ctx.roundRect(-w, -h, w * 2, h * 2, w);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(40,24,6,0.55)';
    ctx.fillRect(-w, -h * 0.35, w * 2, h * 0.16);
    ctx.fillRect(-w, h * 0.2, w * 2, h * 0.16);
  } else if (kind === 'hull') {
    // A hex plate with a rivet cross.
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * TAU + Math.PI / 6;
      if (i) ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      else ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(8,36,18,0.6)';
    ctx.fillRect(-r * 0.14, -r * 0.55, r * 0.28, r * 1.1);
    ctx.fillRect(-r * 0.55, -r * 0.14, r * 1.1, r * 0.28);
  } else if (kind === 'data') {
    // A faceted crystal.
    ctx.moveTo(0, -r * 1.15);
    ctx.lineTo(r * 0.7, -r * 0.2);
    ctx.lineTo(0, r * 1.15);
    ctx.lineTo(-r * 0.7, -r * 0.2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = Math.max(0.8, r * 0.07);
    ctx.beginPath();
    ctx.moveTo(-r * 0.7, -r * 0.2);
    ctx.lineTo(r * 0.7, -r * 0.2);
    ctx.moveTo(0, -r * 1.15);
    ctx.lineTo(0, r * 1.15);
    ctx.stroke();
  } else {
    // A five-petalled bloom around a white heart.
    for (let i = 0; i < 5; i += 1) {
      const a = (i / 5) * TAU;
      ctx.moveTo(0, 0);
      ctx.ellipse(Math.cos(a) * r * 0.55, Math.sin(a) * r * 0.55, r * 0.55, r * 0.3, a, 0, TAU);
    }
    ctx.fill();
    ctx.fillStyle = '#fffbe8';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.3, 0, TAU);
    ctx.fill();
  }
}

function drawCache(ctx, c, x, y, zoom, time) {
  const kind = CACHE_KINDS[c.kind];
  const r = Math.max(7, (c.kind === 'bloom' ? 16 : 12) * zoom);
  const a = 1;
  const pulse = 0.75 + 0.25 * Math.sin(time * 4 + c.id);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const halo = ctx.createRadialGradient(x, y, 0, x, y, r * 4.2);
  halo.addColorStop(0, rgba(kind.color, 0.55 * a * pulse));
  halo.addColorStop(0.4, rgba(kind.color, 0.16 * a));
  halo.addColorStop(1, rgba(kind.color, 0));
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(x, y, r * 4.2, 0, TAU);
  ctx.fill();
  // A slow dashed ring, wider and brighter once the lantern has hold of it.
  ctx.strokeStyle = rgba(kind.color, (c.drawn ? 0.9 : 0.5) * a);
  ctx.lineWidth = 1.4;
  ctx.setLineDash([r * 0.5, r * 0.45]);
  ctx.lineDashOffset = -time * 14;
  ctx.beginPath();
  ctx.arc(x, y, r * (1.9 + 0.15 * Math.sin(time * 3 + c.id)), 0, TAU);
  ctx.stroke();
  ctx.restore();
  ctx.save();
  ctx.globalAlpha = a;
  ctx.translate(x, y);
  ctx.rotate(Math.sin(time * 0.8 + c.id) * 0.5 + c.t * c.spin * 0.3);
  ctx.shadowColor = kind.color;
  ctx.shadowBlur = r;
  drawBody(ctx, c.kind, r, kind.color);
  ctx.restore();
}

/** A cache bursting open in the lantern: a bright core and a ring racing out. */
function drawPop(ctx, pop, toScreen) {
  const p = toScreen(pop.x, pop.y);
  const k = pop.t / 0.9;
  const R = (pop.big ? 160 : 96) * Math.sqrt(k) + 14;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, R);
  g.addColorStop(0, `rgba(255,250,230,${0.7 * (1 - k)})`);
  g.addColorStop(0.4, rgba(pop.color, 0.35 * (1 - k)));
  g.addColorStop(1, rgba(pop.color, 0));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(p.x, p.y, R, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = rgba(pop.color, 0.9 * (1 - k));
  ctx.lineWidth = 3 * (1 - k) + 1;
  ctx.beginPath();
  ctx.arc(p.x, p.y, R * 0.9, 0, TAU);
  ctx.stroke();
  ctx.restore();
}

/** Caches in view (with a name tag when close), and the bursts of ones just collected. */
export function drawCaches(ctx, state, toScreen, zoom, time, tags, w, h) {
  if (!state.caches) return;
  for (const c of state.caches.list) {
    const p = toScreen(c.x, c.y);
    if (p.x < -60 || p.y < -60 || p.x > w + 60 || p.y > h + 60) continue;
    drawCache(ctx, c, p.x, p.y, zoom, time);
    const d = Math.hypot(c.x - state.ship.x, c.y - state.ship.y);
    if (!c.drawn && d < 700) {
      const kind = CACHE_KINDS[c.kind];
      const r = Math.max(7, 12 * zoom) * 2.2;
      tags.push({ x: p.x, y: p.y + r + 6, above: p.y - r - 6, lines: [[kind.label, kind.color, TYPE.micro + 1]], priority: 4 });
    }
  }
}

/** Bursts of caches just collected, drawn over the ship. */
export function drawCachePops(ctx, state, toScreen) {
  for (const pop of state.fb.pops) drawPop(ctx, pop, toScreen);
}

/**
 * Small chevrons pinned to the edge of the open sky (inside the console frame) for caches that
 * are off-screen or hidden under a console panel, so the next pickup is always in sight.
 */
export function drawCachePips(ctx, state, camera, sky, time) {
  if (!state.caches) return;
  const cx = sky.x + sky.w / 2, cy = sky.y + sky.h / 2;
  const ship = state.ship;
  const near = [];
  for (const c of state.caches.list) {
    const d = Math.hypot(c.x - ship.x, c.y - ship.y);
    if (d > CACHE.pipRange) continue;
    const px = (c.x - camera.x) * camera.zoom + camera.w / 2;
    const py = (c.y - camera.y) * camera.zoom + camera.h / 2;
    if (px > sky.x && px < sky.x + sky.w && py > sky.y && py < sky.y + sky.h) continue;
    near.push({ c, d, px, py });
  }
  // Only the nearest few, so a rich patch of sky does not ring the screen with chevrons.
  near.sort((p, q) => p.d - q.d);
  for (const { c, px, py } of near.slice(0, 4)) {
    const a = Math.atan2(py - cy, px - cx);
    const k = Math.min(Math.abs((sky.w / 2) / (Math.cos(a) || 1e-6)), Math.abs((sky.h / 2) / (Math.sin(a) || 1e-6)));
    const x = cx + Math.cos(a) * k, y = cy + Math.sin(a) * k;
    const color = CACHE_KINDS[c.kind].color;
    ctx.save();
    ctx.translate(x, y);
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 18);
    g.addColorStop(0, rgba(color, 0.45));
    g.addColorStop(1, rgba(color, 0));
    ctx.fillStyle = g;
    ctx.fillRect(-18, -18, 36, 36);
    ctx.globalCompositeOperation = 'source-over';
    ctx.rotate(a);
    ctx.translate(Math.sin(time * 5 + c.id) * 2, 0);
    ctx.globalAlpha = 0.75 + 0.25 * Math.sin(time * 5 + c.id);
    ctx.shadowColor = color;
    ctx.shadowBlur = 10;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(9, 0);
    ctx.lineTo(-5, 7);
    ctx.lineTo(-2, 0);
    ctx.lineTo(-5, -7);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}
