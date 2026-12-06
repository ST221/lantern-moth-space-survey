// The sky behind everything: a painted nebula that barely moves, and three layers of stars
// that slide at different speeds so the ship's drift reads as depth.
import { createRandom, fbm3 } from '../random.js';

const NEB_W = 480, NEB_H = 300;

export function createBackdrop(seed) {
  const random = createRandom(seed * 101 + 5);
  const layers = [0.06, 0.16, 0.34].map((depth, li) => {
    const stars = [];
    const count = [420, 220, 90][li];
    for (let i = 0; i < count; i += 1) {
      const warm = random();
      stars.push({
        x: random() * 2048, y: random() * 2048,
        size: random.range(0.5, 1.2) + li * 0.55,
        alpha: random.range(0.35, 1),
        color: warm < 0.15 ? '255,214,170' : warm < 0.3 ? '170,200,255' : '235,240,255',
      });
    }
    return { depth, stars };
  });
  const nebula = paintNebula(seed);
  const dust = paintDust(seed);
  return { layers, nebula, dust };
}

function paintNebula(seed) {
  const canvas = document.createElement('canvas');
  canvas.width = NEB_W;
  canvas.height = NEB_H;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(NEB_W, NEB_H);
  const s = seed * 13 + 1;
  for (let y = 0; y < NEB_H; y += 1) {
    for (let x = 0; x < NEB_W; x += 1) {
      const u = x / NEB_W * 3.2, v = y / NEB_H * 2;
      const a = fbm3(u, v, 0.3, s, 5);
      const b = fbm3(u + 4, v + 1, 1.7, s + 9, 5);
      const dust = fbm3(u * 2.5, v * 2.5, 3.1, s + 3, 4);
      const ia = Math.max(0, a - 0.48) * 2.6;
      const ib = Math.max(0, b - 0.5) * 2.4;
      const dark = Math.max(0, dust - 0.55) * 1.8;
      const i = (y * NEB_W + x) * 4;
      img.data[i] = (8 + 120 * ia + 40 * ib) * (1 - dark);
      img.data[i + 1] = (10 + 30 * ia + 90 * ib) * (1 - dark);
      img.data[i + 2] = (24 + 150 * ia + 120 * ib) * (1 - dark);
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

const DUST = 256;

/**
 * A tileable sheet of faint glowing dust and dark lanes, drifting between the far nebula and
 * the near stars so flight reads in depth. Tileable by blending four offset noise samples.
 */
function paintDust(seed) {
  const canvas = document.createElement('canvas');
  canvas.width = DUST;
  canvas.height = DUST;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(DUST, DUST);
  const s = seed * 7 + 11;
  const f = 4 / DUST;
  const n = (x, y) => fbm3(x * f, y * f, 5.5, s, 4);
  for (let y = 0; y < DUST; y += 1) {
    for (let x = 0; x < DUST; x += 1) {
      const wx = x / DUST, wy = y / DUST;
      const v = n(x, y) * (1 - wx) * (1 - wy) + n(x - DUST, y) * wx * (1 - wy) + n(x, y - DUST) * (1 - wx) * wy + n(x - DUST, y - DUST) * wx * wy;
      const glow = Math.max(0, v - 0.5) * 3;
      const i = (y * DUST + x) * 4;
      img.data[i] = 150 + 60 * glow;
      img.data[i + 1] = 120 + 40 * glow;
      img.data[i + 2] = 255;
      img.data[i + 3] = 255 * Math.min(0.22, glow * 0.4);
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

/** Paint the sky for a camera at (cx, cy) world units over a w x h screen. */
export function drawBackdrop(ctx, backdrop, cx, cy, w, h, dim = 1) {
  ctx.fillStyle = '#04060d';
  ctx.fillRect(0, 0, w, h);
  // The nebula drifts at 2% of the camera's motion.
  const scale = Math.max(w / NEB_W, h / NEB_H) * 1.5;
  const nw = NEB_W * scale, nh = NEB_H * scale;
  const ox = -((cx * 0.02) % (nw - w)) - (nw - w) / 2;
  const oy = -((cy * 0.02) % (nh - h)) - (nh - h) / 2;
  ctx.globalAlpha = 0.9 * dim;
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(backdrop.nebula, Math.min(0, Math.max(w - nw, ox)), Math.min(0, Math.max(h - nh, oy)), nw, nh);
  // Mid-depth dust, tiled and drifting at 9% of the camera's motion.
  if (backdrop.dust) {
    const tile = DUST * 3;
    const dx = -(((cx * 0.09) % tile) + tile) % tile, dy = -(((cy * 0.09) % tile) + tile) % tile;
    ctx.globalAlpha = 0.8 * dim;
    for (let x = dx; x < w; x += tile) for (let y = dy; y < h; y += tile) ctx.drawImage(backdrop.dust, x, y, tile, tile);
  }
  ctx.globalAlpha = 1;
  for (const layer of backdrop.layers) {
    const ox2 = -cx * layer.depth, oy2 = -cy * layer.depth;
    for (const star of layer.stars) {
      const x = ((star.x + ox2) % 2048 + 2048) % 2048;
      const y = ((star.y + oy2) % 2048 + 2048) % 2048;
      if (x > w || y > h) continue;
      ctx.fillStyle = `rgba(${star.color},${star.alpha * dim})`;
      ctx.fillRect(x, y, star.size, star.size);
      if (star.size > 1.6) {
        ctx.fillStyle = `rgba(${star.color},${0.18 * dim})`;
        ctx.fillRect(x - 2, y + star.size / 2 - 0.5, star.size + 4, 1);
        ctx.fillRect(x + star.size / 2 - 0.5, y - 2, 1, star.size + 4);
      }
    }
  }
}
