// Nebula systems: a cloud of glowing gas wrapped around a star, painted once per nebula into a
// cached sprite from layered noise and drawn tinted and slowly breathing in the flight view.
import { fbm3 } from '../random.js';

const sprites = new Map();

function sprite(neb) {
  const hit = sprites.get(neb.seed);
  if (hit) return hit;
  const size = 192;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(size, size);
  const n = Number.parseInt(neb.color.slice(1), 16);
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const nx = (x + 0.5) / (size / 2) - 1, ny = (y + 0.5) / (size / 2) - 1;
      const d = Math.hypot(nx, ny);
      if (d > 1) continue;
      const fall = Math.pow(1 - d, 0.8);
      const cloud = fbm3(nx * 2.6, ny * 2.6, 0.5, neb.seed, 5);
      const wisp = fbm3(nx * 6, ny * 6, 1.7, neb.seed + 9, 3);
      const a = Math.max(0, cloud * 1.4 - 0.35 + (wisp - 0.5) * 0.4) * fall;
      const bright = Math.min(1, a * 1.2);
      const i = (y * size + x) * 4;
      img.data[i] = c[0] + (255 - c[0]) * bright * 0.35;
      img.data[i + 1] = c[1] + (255 - c[1]) * bright * 0.35;
      img.data[i + 2] = c[2] + (255 - c[2]) * bright * 0.35;
      img.data[i + 3] = Math.min(255, a * 210);
    }
  }
  ctx.putImageData(img, 0, 0);
  sprites.set(neb.seed, canvas);
  return canvas;
}

export function drawNebula(ctx, neb, x, y, r, time) {
  const s = sprite(neb);
  const breathe = 1 + 0.015 * Math.sin(time * 0.4 + neb.seed);
  ctx.save();
  ctx.globalAlpha = 0.6;
  ctx.globalCompositeOperation = 'lighter';
  ctx.translate(x, y);
  ctx.rotate(time * 0.01);
  ctx.drawImage(s, -r * breathe, -r * breathe, r * 2 * breathe, r * 2 * breathe);
  ctx.restore();
}

/** A flat wash for the star map. */
export function drawNebulaIcon(ctx, neb, x, y, r) {
  const n = Number.parseInt(neb.color.slice(1), 16);
  const rgb = `${(n >> 16) & 255},${(n >> 8) & 255},${n & 255}`;
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, `rgba(${rgb},0.3)`);
  g.addColorStop(0.7, `rgba(${rgb},0.12)`);
  g.addColorStop(1, `rgba(${rgb},0)`);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}
