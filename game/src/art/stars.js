// Suns of the Veil Reach: a wide halo, a slowly turning corona of rays and a white-hot core,
// tinted by each star's kind so every system has its own light.

import { fbm3 } from '../random.js';

const surfaces = new Map();

/** The star's boiling face: granulation and dark spots, white-hot centre to tinted limb. */
function starSurface(star) {
  const hit = surfaces.get(star.id);
  if (hit) return hit;
  const size = 200;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(size, size);
  const n = Number.parseInt(star.glow.slice(1), 16);
  const g = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  const seed = star.name.length * 97 + Math.round(star.r);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const nx = (x + 0.5) / (size / 2) - 1, ny = (y + 0.5) / (size / 2) - 1;
      const d2 = nx * nx + ny * ny;
      if (d2 > 1) continue;
      const nz = Math.sqrt(1 - d2);
      const gran = fbm3(nx * 7, ny * 7, nz * 7, seed, 4);
      const spot = fbm3(nx * 2.2, ny * 2.2, nz * 2.2, seed + 5, 3);
      const limb = Math.pow(1 - nz, 1.4);
      let t = Math.min(1, limb * 1.1 + (gran - 0.5) * 0.55);
      if (spot > 0.66) t = Math.min(1, t + (spot - 0.66) * 3);
      const white = 1 - t;
      const i = (y * size + x) * 4;
      img.data[i] = g[0] + (255 - g[0]) * white;
      img.data[i + 1] = g[1] + (255 - g[1]) * white;
      img.data[i + 2] = g[2] + (255 - g[2]) * white;
      img.data[i + 3] = d2 > 0.96 ? 255 * (1 - (d2 - 0.96) / 0.04) : 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  surfaces.set(star.id, canvas);
  return canvas;
}

function hexToRgb(hex) {
  const n = Number.parseInt(hex.slice(1), 16);
  return `${(n >> 16) & 255},${(n >> 8) & 255},${n & 255}`;
}

/** A black hole: lensed halo, a tilted accretion disk turning around a black core, a photon ring. */
function drawHole(ctx, star, x, y, r, time) {
  const glow = hexToRgb(star.glow);
  ctx.save();
  ctx.translate(x, y);
  ctx.globalCompositeOperation = 'lighter';
  const halo = ctx.createRadialGradient(0, 0, r, 0, 0, r * 5);
  halo.addColorStop(0, `rgba(${glow},0.35)`);
  halo.addColorStop(0.3, 'rgba(160,110,255,0.12)');
  halo.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, r * 5, 0, Math.PI * 2);
  ctx.fill();
  // The disk: a hot glowing ring on a tilted plane with fine streaks turning in it. It is drawn
  // whole behind the core, then its near half again in front.
  const tilt = 0.17;
  const disk = () => {
    ctx.save();
    ctx.scale(1, tilt);
    const g = ctx.createRadialGradient(0, 0, r * 1.05, 0, 0, r * 3.6);
    g.addColorStop(0, 'rgba(255,248,225,0.95)');
    g.addColorStop(0.18, `rgba(${glow},0.75)`);
    g.addColorStop(0.55, 'rgba(255,110,70,0.28)');
    g.addColorStop(1, 'rgba(120,60,200,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, r * 3.6, 0, Math.PI * 2);
    ctx.arc(0, 0, r * 1.05, 0, Math.PI * 2, true);
    ctx.fill();
    for (let i = 0; i < 46; i += 1) {
      const rr = r * (1.2 + ((i * 37) % 23) / 10);
      const a0 = (i * 2.399) + time * (2.2 / (rr / r));
      ctx.strokeStyle = `rgba(255,236,200,${0.35 * (1.6 - rr / r / 2.8)})`;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(0, 0, rr, a0, a0 + 0.9);
      ctx.stroke();
    }
    ctx.restore();
  };
  disk();
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = '#000';
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = 'rgba(255,230,190,0.9)';
  ctx.lineWidth = 2;
  ctx.shadowColor = `rgba(${glow},1)`;
  ctx.shadowBlur = r * 0.4;
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.06, 0, Math.PI * 2);
  ctx.stroke();
  ctx.shadowBlur = 0;
  // Near half of the disk passes in front of the hole.
  ctx.save();
  ctx.beginPath();
  ctx.rect(-r * 4, 0, r * 8, r * 2);
  ctx.clip();
  disk();
  ctx.restore();
  ctx.restore();
}

/** A pulsar: a small white-blue core, a throbbing halo and two lighthouse beams sweeping round. */
function drawPulsar(ctx, star, x, y, r, time) {
  const glow = hexToRgb(star.glow);
  const beat = 0.5 + 0.5 * Math.sin(time * 9);
  ctx.save();
  ctx.translate(x, y);
  ctx.globalCompositeOperation = 'lighter';
  const halo = ctx.createRadialGradient(0, 0, r * 0.4, 0, 0, r * (5 + beat));
  halo.addColorStop(0, `rgba(${glow},${0.5 + 0.3 * beat})`);
  halo.addColorStop(1, `rgba(${glow},0)`);
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, r * 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.rotate(time * 1.6);
  for (const side of [0, Math.PI]) {
    const len = r * 16;
    const g = ctx.createLinearGradient(0, 0, Math.cos(side) * len, Math.sin(side) * len);
    g.addColorStop(0, 'rgba(220,235,255,0.55)');
    g.addColorStop(0.4, `rgba(${glow},0.18)`);
    g.addColorStop(1, `rgba(${glow},0)`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(side - 0.07) * len, Math.sin(side - 0.07) * len);
    ctx.lineTo(Math.cos(side + 0.07) * len, Math.sin(side + 0.07) * len);
    ctx.closePath();
    ctx.fill();
  }
  ctx.rotate(-time * 1.6);
  // Magnetic field loops.
  ctx.strokeStyle = `rgba(${glow},0.35)`;
  ctx.lineWidth = 1;
  for (const k of [1.8, 2.6]) {
    ctx.beginPath();
    ctx.ellipse(0, 0, r * k, r * k * 0.45, time * 1.6 + Math.PI / 2, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalCompositeOperation = 'source-over';
  ctx.drawImage(starSurface(star), -r, -r, r * 2, r * 2);
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = `rgba(255,255,255,${0.35 + 0.4 * beat})`;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.7, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawStar(ctx, star, x, y, r, time) {
  if (star.style === 'hole') return drawHole(ctx, star, x, y, r, time);
  if (star.style === 'pulsar') return drawPulsar(ctx, star, x, y, r, time);
  const glow = hexToRgb(star.glow);
  ctx.save();
  ctx.translate(x, y);
  ctx.globalCompositeOperation = 'lighter';
  const halo = ctx.createRadialGradient(0, 0, r * 0.5, 0, 0, r * 6);
  halo.addColorStop(0, `rgba(${glow},0.55)`);
  halo.addColorStop(0.25, `rgba(${glow},0.18)`);
  halo.addColorStop(1, `rgba(${glow},0)`);
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, r * 6, 0, Math.PI * 2);
  ctx.fill();
  // Corona rays.
  ctx.rotate(time * 0.05);
  for (let i = 0; i < 14; i += 1) {
    const a = (i / 14) * Math.PI * 2;
    const len = r * (1.8 + 0.6 * Math.sin(i * 2.3 + time * 0.7));
    const g = ctx.createLinearGradient(0, 0, Math.cos(a) * len, Math.sin(a) * len);
    g.addColorStop(0, `rgba(${glow},0.35)`);
    g.addColorStop(1, `rgba(${glow},0)`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a - 0.08) * r * 0.8, Math.sin(a - 0.08) * r * 0.8);
    ctx.lineTo(Math.cos(a) * len, Math.sin(a) * len);
    ctx.lineTo(Math.cos(a + 0.08) * r * 0.8, Math.sin(a + 0.08) * r * 0.8);
    ctx.fill();
  }
  ctx.rotate(-time * 0.05);
  // Flare cross.
  const fh = ctx.createLinearGradient(-r * 4, 0, r * 4, 0);
  fh.addColorStop(0, `rgba(${glow},0)`);
  fh.addColorStop(0.5, `rgba(${glow},0.35)`);
  fh.addColorStop(1, `rgba(${glow},0)`);
  ctx.fillStyle = fh;
  ctx.fillRect(-r * 4, -1.5, r * 8, 3);
  ctx.globalCompositeOperation = 'source-over';
  ctx.drawImage(starSurface(star), -r, -r, r * 2, r * 2);
  ctx.restore();
}

/** A small star marker for the map: core dot plus a soft halo. */
export function drawStarIcon(ctx, star, x, y, r) {
  const glow = hexToRgb(star.glow);
  if (star.style === 'hole') {
    ctx.save();
    ctx.strokeStyle = `rgba(${glow},0.9)`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(x, y, r * 2.2, r * 0.8, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#000';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,230,190,0.9)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.restore();
    return;
  }
  if (star.style === 'pulsar') {
    ctx.save();
    ctx.strokeStyle = `rgba(${glow},0.8)`;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x - r * 3, y + r * 1.4);
    ctx.lineTo(x + r * 3, y - r * 1.4);
    ctx.stroke();
    ctx.restore();
  }
  const halo = ctx.createRadialGradient(x, y, 0, x, y, r * 4);
  halo.addColorStop(0, `rgba(${glow},0.7)`);
  halo.addColorStop(1, `rgba(${glow},0)`);
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(x, y, r * 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = star.core;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

export { hexToRgb };
