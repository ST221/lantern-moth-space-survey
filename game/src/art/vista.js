// Surface vistas: when a scan lands, the lantern's probe sends back a picture of the ground,
// a sky tinted by the world's air with its sun hanging in it, ridgelines fading into haze,
// and the find itself standing in the foreground.
import { ridge1, createRandom } from '../random.js';

const SKIES = {
  ocean: ['#0b2a4a', '#5aa7d6', '#1d5f8a', '#0b3550', '#06202f'],
  verdant: ['#0c2d2a', '#7fd3a8', '#2f7a52', '#1b5236', '#0c2a1a'],
  ember: ['#1a0606', '#e0622e', '#5a1c10', '#331009', '#170605'],
  ice: ['#16304a', '#cfeaff', '#8db8d6', '#5c88a8', '#2b4c66'],
  gas: ['#2a1630', '#f3b47a', '#a1603e', '#6a3a2a', '#3a1d18'],
  crystal: ['#160a2a', '#c58bff', '#6a3aa8', '#40206e', '#1c0e33'],
  dust: ['#2a140c', '#f0b07a', '#a86234', '#6e3a1e', '#33180c'],
  storm: ['#090a22', '#6a78e0', '#2c3478', '#1a1f4e', '#0b0d26'],
  hollow: ['#0a0618', '#8a5aa8', '#43295c', '#26173a', '#0e0818'],
};

const cache = new Map();

function drawFind(ctx, find, x, y, h, random, accent) {
  ctx.save();
  ctx.translate(x, y);
  ctx.lineJoin = 'round';
  switch (find) {
    case 'lattice':
    case 'ore':
    case 'ice': {
      const color = find === 'ice' ? ['#e8fbff', '#7fd0f0'] : find === 'ore' ? ['#ffd29a', '#c2602a'] : ['#fff0c0', '#d6a040'];
      for (let i = 0; i < 7; i += 1) {
        const bx = (i - 3) * h * 0.11 + random.range(-4, 4);
        const ht = h * random.range(0.25, 0.62) * (1 - Math.abs(i - 3) * 0.12);
        const wd = h * random.range(0.05, 0.08);
        const lean = random.range(-0.25, 0.25);
        const g = ctx.createLinearGradient(bx, 0, bx, -ht);
        g.addColorStop(0, color[1]);
        g.addColorStop(1, color[0]);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(bx - wd, 0);
        ctx.lineTo(bx + lean * ht - wd * 0.3, -ht * 0.85);
        ctx.lineTo(bx + lean * ht, -ht);
        ctx.lineTo(bx + lean * ht + wd * 0.3, -ht * 0.85);
        ctx.lineTo(bx + wd, 0);
        ctx.fill();
      }
      break;
    }
    case 'spores': {
      for (let i = 0; i < 9; i += 1) {
        const bx = (i - 4) * h * 0.09, ht = h * random.range(0.15, 0.45);
        ctx.strokeStyle = '#2f5a2a';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(bx, 0);
        ctx.quadraticCurveTo(bx + 6, -ht * 0.5, bx + random.range(-5, 5), -ht);
        ctx.stroke();
        const g = ctx.createRadialGradient(bx, -ht, 0, bx, -ht, h * 0.07);
        g.addColorStop(0, '#f4ffb0');
        g.addColorStop(1, 'rgba(156,240,107,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(bx, -ht, h * 0.07, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'wreck': {
      ctx.strokeStyle = '#2a2520';
      ctx.fillStyle = '#4a4238';
      ctx.lineWidth = 3;
      for (let i = 0; i < 6; i += 1) {
        const bx = -h * 0.3 + i * h * 0.11;
        ctx.beginPath();
        ctx.moveTo(bx, 0);
        ctx.quadraticCurveTo(bx + h * 0.08, -h * 0.4, bx + h * 0.2, -h * (0.3 - i * 0.03));
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(-h * 0.4, 0);
      ctx.lineTo(-h * 0.25, -h * 0.12);
      ctx.lineTo(h * 0.35, -h * 0.08);
      ctx.lineTo(h * 0.45, 0);
      ctx.fill();
      ctx.fillStyle = accent;
      ctx.fillRect(h * 0.1, -h * 0.1, 4, 3);
      break;
    }
    case 'beacon':
    case 'vault': {
      const tall = find === 'vault' ? 0.7 : 0.6;
      ctx.fillStyle = '#120c18';
      if (find === 'vault') {
        ctx.beginPath();
        ctx.moveTo(-h * 0.32, 0);
        ctx.lineTo(-h * 0.32, -h * 0.4);
        ctx.arc(0, -h * 0.4, h * 0.32, Math.PI, 0);
        ctx.lineTo(h * 0.32, 0);
        ctx.lineTo(h * 0.2, 0);
        ctx.lineTo(h * 0.2, -h * 0.4);
        ctx.arc(0, -h * 0.4, h * 0.2, 0, Math.PI, true);
        ctx.lineTo(-h * 0.2, 0);
        ctx.fill();
        const g = ctx.createRadialGradient(0, -h * 0.25, 0, 0, -h * 0.25, h * 0.3);
        g.addColorStop(0, 'rgba(255,230,140,0.9)');
        g.addColorStop(1, 'rgba(255,200,100,0)');
        ctx.fillStyle = g;
        ctx.fillRect(-h * 0.2, -h * 0.6, h * 0.4, h * 0.6);
      } else {
        ctx.beginPath();
        ctx.moveTo(-h * 0.05, 0);
        ctx.lineTo(-h * 0.015, -h * tall);
        ctx.lineTo(h * 0.015, -h * tall);
        ctx.lineTo(h * 0.05, 0);
        ctx.fill();
        ctx.strokeStyle = accent;
        for (let k = 1; k <= 3; k += 1) {
          ctx.globalAlpha = 1 - k * 0.25;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(0, -h * tall, k * h * 0.09, -Math.PI * 0.85, -Math.PI * 0.15);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
        ctx.fillStyle = accent;
        ctx.beginPath();
        ctx.arc(0, -h * tall, 4, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'storm':
    case 'flare': {
      ctx.strokeStyle = find === 'storm' ? '#e8ecff' : '#ffd0a0';
      ctx.lineWidth = 2.5;
      ctx.shadowColor = accent;
      ctx.shadowBlur = 12;
      for (let b = 0; b < 2; b += 1) {
        let bx = (b - 0.5) * h * 0.5, by = -h * 0.95;
        ctx.beginPath();
        ctx.moveTo(bx, by);
        while (by < 0) {
          bx += random.range(-14, 14);
          by += random.range(10, 22);
          ctx.lineTo(bx, Math.min(0, by));
        }
        ctx.stroke();
      }
      break;
    }
    case 'whales': {
      ctx.fillStyle = 'rgba(10,30,50,0.85)';
      ctx.beginPath();
      ctx.ellipse(0, -h * 0.05, h * 0.42, h * 0.09, 0, Math.PI, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(h * 0.38, -h * 0.05);
      ctx.lineTo(h * 0.52, -h * 0.2);
      ctx.lineTo(h * 0.47, -h * 0.04);
      ctx.fill();
      ctx.strokeStyle = 'rgba(150,220,255,0.7)';
      ctx.lineWidth = 2;
      for (let k = 0; k < 3; k += 1) {
        ctx.beginPath();
        ctx.arc(-h * 0.2, -h * 0.14, h * (0.08 + k * 0.06), -2.6, -0.6);
        ctx.stroke();
      }
      break;
    }
    case 'siphon':
    case 'lens':
    default: {
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2;
      for (let k = 0; k < 4; k += 1) {
        ctx.globalAlpha = 0.8 - k * 0.15;
        ctx.beginPath();
        ctx.ellipse(0, -h * 0.55, h * (0.1 + k * 0.08), h * (0.05 + k * 0.03), 0.2, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
  }
  ctx.restore();
}

/** Paint (once, then cached) a w x h vista of `planet`'s surface showing its find. */
export function vistaCanvas(planet, w, h, starGlow) {
  const key = `${planet.id}:${w}x${h}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  const sky = SKIES[planet.kind] ?? SKIES.dust;
  const random = createRandom(planet.seed);
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, sky[0]);
  g.addColorStop(0.75, sky[1]);
  g.addColorStop(1, sky[1]);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  // A few stars in the upper sky.
  for (let i = 0; i < 40; i += 1) {
    ctx.fillStyle = `rgba(255,255,255,${random.range(0.2, 0.8)})`;
    ctx.fillRect(random() * w, random() * h * 0.4, 1.2, 1.2);
  }
  // The sun.
  const sx = w * random.range(0.62, 0.85), sy = h * random.range(0.22, 0.4);
  const sun = ctx.createRadialGradient(sx, sy, 0, sx, sy, h * 0.5);
  sun.addColorStop(0, '#fffbe8');
  sun.addColorStop(0.08, starGlow);
  sun.addColorStop(0.3, starGlow + '55');
  sun.addColorStop(1, starGlow + '00');
  ctx.fillStyle = sun;
  ctx.fillRect(0, 0, w, h);
  // A big moon or sister world for some.
  if (random() < 0.6) {
    const mx = w * random.range(0.1, 0.35), my = h * random.range(0.15, 0.3), mr = h * random.range(0.08, 0.16);
    ctx.fillStyle = 'rgba(230,230,240,0.55)';
    ctx.beginPath();
    ctx.arc(mx, my, mr, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = sky[0] + 'cc';
    ctx.beginPath();
    ctx.arc(mx + mr * 0.35, my - mr * 0.15, mr, 0, Math.PI * 2);
    ctx.fill();
  }
  // Ridgelines, far to near.
  const layers = [[0.5, sky[2], 0.16], [0.62, sky[3], 0.2], [0.78, sky[4], 0.16]];
  layers.forEach(([base, color, amp], li) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let x = 0; x <= w; x += 4) {
      const n = ridge1(x / (w * (0.18 + li * 0.08)) + li * 7, planet.seed % 9999 + li, 5);
      ctx.lineTo(x, h * base - (n - 0.3) * h * amp * 2);
    }
    ctx.lineTo(w, h);
    ctx.fill();
  });
  // The find, in the foreground.
  const accentByFind = { beacon: '#ff7ad9', vault: '#ffe27a', storm: '#9fb0ff', flare: '#ff8f5a', lens: '#c79bff', siphon: '#7fd6c2', wreck: '#ffd36b' };
  drawFind(ctx, planet.find, w * 0.32, h * 0.88, h, random, accentByFind[planet.find] ?? '#ffffff');
  // Ground haze.
  const haze = ctx.createLinearGradient(0, h * 0.8, 0, h);
  haze.addColorStop(0, 'rgba(0,0,0,0)');
  haze.addColorStop(1, 'rgba(0,0,0,0.55)');
  ctx.fillStyle = haze;
  ctx.fillRect(0, h * 0.8, w, h * 0.2);
  cache.set(key, canvas);
  return canvas;
}
