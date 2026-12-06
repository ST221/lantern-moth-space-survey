// Procedural planet portraits: each world's surface is painted once, pixel by pixel, from
// noise on a sphere (seas and continents, lava cracks, ice plates, cloud bands, crystal
// facets), then lit by its own star with an atmosphere rim and, for some, rings.
import { fbm3, noise3 } from '../random.js';

const cache = new Map();

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function mix(c1, c2, t) {
  t = Math.max(0, Math.min(1, t));
  return [lerp(c1[0], c2[0], t), lerp(c1[1], c2[1], t), lerp(c1[2], c2[2], t)];
}

/** Sample a list of [stop, rgb] pairs at t. */
function ramp(stops, t) {
  if (t <= stops[0][0]) return stops[0][1];
  for (let i = 1; i < stops.length; i += 1) {
    if (t <= stops[i][0]) return mix(stops[i - 1][1], stops[i][1], (t - stops[i - 1][0]) / (stops[i][0] - stops[i - 1][0]));
  }
  return stops[stops.length - 1][1];
}

const GAS_PALETTES = [
  [[0, [120, 70, 40]], [0.35, [214, 160, 104]], [0.55, [240, 214, 170]], [0.75, [178, 96, 58]], [1, [250, 230, 200]]],
  [[0, [40, 60, 120]], [0.35, [90, 140, 200]], [0.55, [190, 220, 240]], [0.75, [70, 90, 170]], [1, [220, 235, 255]]],
  [[0, [70, 40, 100]], [0.35, [150, 96, 170]], [0.55, [235, 190, 220]], [0.75, [110, 60, 140]], [1, [255, 220, 240]]],
  [[0, [30, 90, 80]], [0.35, [80, 170, 150]], [0.55, [210, 240, 220]], [0.75, [50, 120, 110]], [1, [230, 255, 245]]],
];

/** Colour of one surface point (x, y, z on the unit sphere) for a world's kind. */
function surface(planet, x, y, z) {
  const s = planet.seed % 100000;
  const f = 2.2;
  switch (planet.kind) {
    case 'ocean': {
      const h = fbm3(x * f, y * f, z * f, s, 5);
      const cloud = fbm3(x * 3 + 9, y * 6, z * 3, s + 3, 4);
      let c = h < 0.52 ? mix([12, 40, 110], [30, 120, 190], h / 0.52) : ramp([[0.52, [214, 200, 150]], [0.58, [70, 150, 90]], [0.7, [40, 100, 70]], [1, [240, 240, 240]]], h);
      if (cloud > 0.58) c = mix(c, [245, 250, 255], (cloud - 0.58) * 3.2);
      return c;
    }
    case 'verdant': {
      const h = fbm3(x * f, y * f, z * f, s, 5);
      const cloud = fbm3(x * 4, y * 4 + 5, z * 4, s + 9, 4);
      let c = h < 0.47 ? mix([10, 50, 60], [20, 110, 110], h / 0.47) : ramp([[0.47, [90, 170, 70]], [0.6, [50, 130, 50]], [0.72, [140, 170, 70]], [1, [230, 240, 200]]], h);
      if (cloud > 0.6) c = mix(c, [235, 255, 240], (cloud - 0.6) * 3);
      return c;
    }
    case 'ember': {
      const h = fbm3(x * f, y * f, z * f, s, 5);
      const crack = Math.abs(fbm3(x * 4, y * 4, z * 4, s + 5, 4) - 0.5);
      let c = ramp([[0, [30, 18, 16]], [0.5, [70, 40, 30]], [1, [120, 80, 60]]], h);
      if (crack < 0.06) {
        c = mix([255, 220, 120], c, crack / 0.06);
        c.glow = 1 - crack / 0.06;
      } else if (crack < 0.11) {
        c = mix([230, 80, 30], c, (crack - 0.06) / 0.05);
        c.glow = 0.5 * (1 - (crack - 0.06) / 0.05);
      }
      return c;
    }
    case 'ice': {
      const h = fbm3(x * f, y * f, z * f, s, 5);
      const crack = Math.abs(fbm3(x * 5, y * 5, z * 5, s + 2, 3) - 0.5);
      let c = ramp([[0, [150, 190, 220]], [0.5, [220, 238, 250]], [1, [255, 255, 255]]], h);
      if (crack < 0.035) c = mix([60, 150, 200], c, crack / 0.035);
      return c;
    }
    case 'gas': {
      const pal = GAS_PALETTES[Math.floor(planet.hue * GAS_PALETTES.length)];
      const turb = fbm3(x * 3, y * 3, z * 3, s, 4);
      const band = 0.5 + 0.5 * Math.sin(y * 13 + turb * 5 + planet.hue * 10);
      const spot = Math.hypot(x - 0.35, y - 0.25) < 0.16 ? 0.25 : 0;
      return ramp(pal, Math.min(1, band * 0.85 + turb * 0.25 + spot));
    }
    case 'crystal': {
      const v = noise3(x * 6, y * 6, z * 6, s);
      const q = Math.floor(v * 6) / 6;
      const edge = Math.abs(v * 6 - Math.round(v * 6));
      let c = ramp([[0, [60, 30, 110]], [0.5, [150, 90, 220]], [1, [240, 200, 255]]], q);
      if (edge < 0.08) c = mix([255, 240, 255], c, edge / 0.08);
      return c;
    }
    case 'dust': {
      const h = fbm3(x * f, y * f, z * f, s, 5);
      const crater = noise3(x * 7, y * 7, z * 7, s + 4);
      let c = ramp([[0, [110, 60, 40]], [0.5, [190, 120, 70]], [1, [230, 190, 140]]], h);
      if (crater > 0.78) c = mix(c, [80, 45, 30], (crater - 0.78) * 4);
      return c;
    }
    case 'storm': {
      const turb = fbm3(x * 2.5, y * 2.5, z * 2.5, s, 5);
      const swirl = 0.5 + 0.5 * Math.sin(y * 9 + turb * 9);
      let c = ramp([[0, [20, 20, 60]], [0.5, [60, 60, 150]], [0.8, [120, 140, 230]], [1, [230, 240, 255]]], swirl * 0.8 + turb * 0.3);
      return c;
    }
    case 'hollow': {
      const h = fbm3(x * 3, y * 3, z * 3, s, 4);
      const crack = Math.abs(fbm3(x * 4, y * 4, z * 4, s + 8, 4) - 0.5);
      let c = mix([10, 8, 20], [40, 30, 60], h);
      if (crack < 0.04) {
        c = mix([255, 230, 140], c, crack / 0.04);
        c.glow = 1 - crack / 0.04;
      }
      return c;
    }
    default:
      return [128, 128, 128];
  }
}

/** The atmosphere rim colour of a world, as an "r,g,b" string. */
export function atmosphereOf(planet) {
  return {
    ocean: '120,190,255', verdant: '150,255,190', ember: '255,120,60', ice: '200,240,255', gas: '255,220,180',
    crystal: '220,160,255', dust: '255,190,140', storm: '140,160,255', hollow: '255,210,120',
  }[planet.kind] ?? '200,200,255';
}

const RING_IN = 1.38, RING_OUT = 2.2;
const WET = { ocean: 0.55, ice: 0.35, verdant: 0.3 };

function smoothstep(a, b, x) {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

/** Ring opacity at radius rho (planet radii): banded, with a dark gap. */
function ringDensity(planet, rho) {
  if (rho < RING_IN || rho > RING_OUT) return 0;
  const t = (rho - RING_IN) / (RING_OUT - RING_IN);
  const bands = 0.55 + 0.45 * Math.sin(t * 38 + planet.hue * 20) * Math.sin(t * 11 + 1.3);
  const gap = Math.abs(t - 0.62) < 0.04 ? 0.1 : 1;
  const edge = smoothstep(0, 0.06, t) * smoothstep(1, 0.9, t);
  return Math.max(0, bands) * gap * edge * 0.9;
}

/**
 * Ray-cast one world as a lit 3D sprite: a sphere with diffuse light and a soft terminator,
 * specular glint on wet worlds, a Fresnel atmosphere rim, glowing lava or vault cracks on the
 * night side, and, for ringed worlds, a tilted ring plane that passes behind and in front of
 * the sphere, throws its shadow on the surface and falls into the planet's shadow itself.
 */
function renderSprite(planet, pr, lightAngle) {
  const ext = planet.rings ? RING_OUT + 0.04 : 1.02;
  const size = Math.ceil(2 * ext * pr);
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(size, size);
  const half = size / 2;
  const ct = Math.cos(planet.tilt), st = Math.sin(planet.tilt);
  let lx = Math.cos(lightAngle), ly = Math.sin(lightAngle), lz = 0.55;
  const ll = Math.hypot(lx, ly, lz);
  lx /= ll; ly /= ll; lz /= ll;
  const hx = lx, hy = ly, hz = lz + 1, hl = Math.hypot(hx, hy, hz);
  // Ring plane normal: tipped so the rings read as an ellipse a third as tall as wide.
  const roll = planet.tilt * 0.6 - 0.35;
  const nzr = 0.3, ns = Math.sqrt(1 - nzr * nzr);
  const nx = Math.sin(roll) * ns, ny = -Math.cos(roll) * ns, nz = nzr;
  const nDotL = nx * lx + ny * ly + nz * lz;
  const atmo = atmosphereOf(planet).split(',').map(Number);
  const wet = WET[planet.kind] ?? 0;
  const ringTint = planet.kind === 'ice' ? [205, 235, 255] : [236, 214, 178];
  const s = planet.seed % 100000;
  for (let py = 0; py < size; py += 1) {
    for (let px = 0; px < size; px += 1) {
      const X = (px + 0.5 - half) / pr, Y = (py + 0.5 - half) / pr;
      const d2 = X * X + Y * Y;
      let r = 0, g = 0, b = 0, a = 0;
      const onSphere = d2 < 1;
      const Z = onSphere ? Math.sqrt(1 - d2) : -Infinity;
      let ringA = 0, ringZ = -Infinity, ringRGB = null;
      if (planet.rings) {
        const zr = -(nx * X + ny * Y) / nz;
        const rho = Math.sqrt(d2 + zr * zr);
        const dens = ringDensity(planet, rho);
        if (dens > 0) {
          ringZ = zr;
          // In the planet's shadow? Cast a ray from the ring point toward the light.
          const bq = X * lx + Y * ly + zr * lz;
          const cq = rho * rho - 1;
          const shadowed = bq < 0 && bq * bq - cq > 0;
          const lit = (0.35 + 0.65 * Math.abs(nDotL)) * (shadowed ? 0.12 : 1);
          ringRGB = [ringTint[0] * lit, ringTint[1] * lit, ringTint[2] * lit];
          ringA = dens;
        }
      }
      if (ringA > 0 && (!onSphere || ringZ < Z)) {
        r = ringRGB[0]; g = ringRGB[1]; b = ringRGB[2]; a = ringA;
      }
      if (onSphere) {
        const rx = X * ct - Y * st, ry = X * st + Y * ct;
        const c = surface(planet, rx, ry, Z);
        const grain = 0.9 + 0.2 * noise3(rx * 26, ry * 26, Z * 26, s + 77);
        const ndl = X * lx + Y * ly + Z * lz;
        let light = 0.035 + smoothstep(-0.15, 0.6, ndl) * 1.05;
        if (planet.rings) {
          const denom = nx * lx + ny * ly + nz * lz;
          const t = -(nx * X + ny * Y + nz * Z) / denom;
          if (t > 0) {
            const qx = X + t * lx, qy = Y + t * ly, qz = Z + t * lz;
            light *= 1 - 0.75 * ringDensity(planet, Math.hypot(qx, qy, qz));
          }
        }
        let sr = c[0] * grain * light, sg = c[1] * grain * light, sb = c[2] * grain * light;
        if (c.glow) {
          const night = 1 - smoothstep(-0.1, 0.4, ndl);
          sr += 255 * c.glow * night * 0.8; sg += 150 * c.glow * night * 0.8; sb += 60 * c.glow * night * 0.6;
        }
        if (wet) {
          const spec = Math.pow(Math.max(0, (X * hx + Y * hy + Z * hz) / hl), 60) * wet * 255;
          sr += spec; sg += spec; sb += spec;
        }
        const fres = Math.pow(1 - Z, 2.6) * smoothstep(-0.35, 0.4, ndl);
        sr += atmo[0] * fres * 0.9; sg += atmo[1] * fres * 0.9; sb += atmo[2] * fres * 0.9;
        const edge = d2 > 0.985 ? (1 - d2) / 0.015 : 1;
        r = r * (1 - edge) + sr * edge; g = g * (1 - edge) + sg * edge; b = b * (1 - edge) + sb * edge;
        a = Math.max(a, edge);
      }
      if (ringA > 0 && onSphere && ringZ > Z) {
        r = r * (1 - ringA) + ringRGB[0] * ringA;
        g = g * (1 - ringA) + ringRGB[1] * ringA;
        b = b * (1 - ringA) + ringRGB[2] * ringA;
      }
      if (a <= 0) continue;
      const i = (py * size + px) * 4;
      img.data[i] = Math.min(255, r);
      img.data[i + 1] = Math.min(255, g);
      img.data[i + 2] = Math.min(255, b);
      img.data[i + 3] = 255 * Math.min(1, a);
    }
  }
  ctx.putImageData(img, 0, 0);
  return { canvas, ext };
}

/** The lit sprite of a world at a resolution suited to `r` on screen, cached. */
function spriteFor(planet, r, lightAngle) {
  // A few fixed resolutions, so a zooming camera reuses sprites instead of repainting.
  const steps = planet.rings ? [16, 44, 72, 100, 136] : [16, 44, 72, 110, 156];
  const pr = steps.find((v) => v >= r * 1.05) ?? steps[steps.length - 1];
  const q = Math.round(lightAngle / (Math.PI / 12));
  const key = `${planet.id}:${pr}:${q}`;
  let hit = cache.get(key);
  if (!hit) {
    hit = renderSprite(planet, pr, q * (Math.PI / 12));
    cache.set(key, hit);
  }
  return hit;
}

/**
 * Draw a world centred at (x, y) with radius r on screen, lit from `lightAngle` (radians, the
 * direction its sun lies in; null for a soft default from the upper left).
 */
export function drawPlanet(ctx, planet, x, y, r, lightAngle) {
  const la = lightAngle ?? -2.3;
  const atmo = atmosphereOf(planet);
  ctx.save();
  // Atmosphere glow, brighter on the day side.
  const ox = Math.cos(la) * r * 0.25, oy = Math.sin(la) * r * 0.25;
  const haze = ctx.createRadialGradient(x + ox, y + oy, r * 0.85, x + ox * 0.5, y + oy * 0.5, r * 1.45);
  haze.addColorStop(0, `rgba(${atmo},0.42)`);
  haze.addColorStop(0.4, `rgba(${atmo},0.12)`);
  haze.addColorStop(1, `rgba(${atmo},0)`);
  ctx.fillStyle = haze;
  ctx.beginPath();
  ctx.arc(x, y, r * 1.5, 0, Math.PI * 2);
  ctx.fill();
  const { canvas, ext } = spriteFor(planet, r, la);
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(canvas, x - r * ext, y - r * ext, r * ext * 2, r * ext * 2);
  ctx.restore();
}
