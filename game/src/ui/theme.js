// The instrument look of the Lantern Moth's console: one type scale, one palette, layered
// glass panels with bevel and drop shadow, raised keycaps, label plates, gauges, the screen
// vignette and text helpers shared by every screen.

export const FONT = 'ui-monospace, "SF Mono", Menlo, Consolas, monospace';

/** The type scale: every size on every screen comes from here. */
export const TYPE = { micro: 9, caption: 10, body: 12, emphasis: 14, value: 18, title: 24, headline: 34, display: 64 };

/** Inner padding of every panel. */
export const PAD = 16;

export const COLORS = {
  ink: '#d7e6f2',
  dim: '#8396a8',
  faint: '#4f6275',
  cyan: '#7fe0ff',
  amber: '#ffcf6b',
  red: '#ff6b6b',
  green: '#8ff0a4',
  magenta: '#ff7ad9',
  orange: '#ff9a4a',
  edge: 'rgba(127,224,255,0.42)',
};

export function font(size, weight = 500) {
  return `${weight} ${size}px ${FONT}`;
}

export function text(ctx, str, x, y, { size = TYPE.body, weight = 500, color = COLORS.ink, align = 'left', base = 'alphabetic', alpha = 1 } = {}) {
  ctx.font = font(size, weight);
  ctx.textAlign = align;
  ctx.textBaseline = base;
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
  ctx.globalAlpha = 1;
}

function spacing(ctx, px) {
  if ('letterSpacing' in ctx) ctx.letterSpacing = `${px}px`;
}

/** Width of a spaced-capitals label. */
export function labelWidth(ctx, str, size = TYPE.caption) {
  ctx.font = font(size, 600);
  spacing(ctx, 1.5);
  const w = ctx.measureText(str).width;
  spacing(ctx, 0);
  return w;
}

/** Spaced capitals, console style. */
export function label(ctx, str, x, y, color = COLORS.dim, size = TYPE.caption, align = 'left') {
  ctx.font = font(size, 600);
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = color;
  spacing(ctx, 1.5);
  ctx.fillText(str, x, y);
  spacing(ctx, 0);
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function notchedPath(ctx, x, y, w, h, n) {
  ctx.beginPath();
  ctx.moveTo(x + n, y);
  ctx.lineTo(x + w, y);
  ctx.lineTo(x + w, y + h - n);
  ctx.lineTo(x + w - n, y + h);
  ctx.lineTo(x, y + h);
  ctx.lineTo(x, y + n);
  ctx.closePath();
}

/**
 * A layered glass panel: drop shadow, gradient body, bevel (light top-left edge, dark
 * bottom-right), inner highlight line, notched top-left and bottom-right corners with a bright
 * corner tick, and an optional title in the header row.
 */
export function panel(ctx, x, y, w, h, { notch = 10, edge = COLORS.edge, title = '', titleColor = COLORS.cyan, opaque = false, alpha = 1 } = {}) {
  ctx.save();
  ctx.globalAlpha = alpha;
  // Outer drop shadow.
  ctx.shadowColor = 'rgba(0,0,0,0.55)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 6;
  notchedPath(ctx, x, y, w, h, notch);
  const body = ctx.createLinearGradient(0, y, 0, y + h);
  body.addColorStop(0, opaque ? '#13233a' : 'rgba(22,38,60,0.86)');
  body.addColorStop(0.18, opaque ? '#0c1828' : 'rgba(11,22,38,0.84)');
  body.addColorStop(1, opaque ? '#070e19' : 'rgba(5,10,20,0.88)');
  ctx.fillStyle = body;
  ctx.fill();
  ctx.shadowColor = 'transparent';
  // Glass sheen across the upper third.
  const sheen = ctx.createLinearGradient(x, y, x + w * 0.6, y + h * 0.5);
  sheen.addColorStop(0, 'rgba(160,220,255,0.07)');
  sheen.addColorStop(1, 'rgba(160,220,255,0)');
  ctx.fillStyle = sheen;
  ctx.fill();
  // Bevel: bright upper-left edge, dark lower-right edge.
  ctx.lineWidth = 1;
  ctx.strokeStyle = edge;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(0,0,0,0.6)';
  ctx.beginPath();
  ctx.moveTo(x + w + 1, y + 2);
  ctx.lineTo(x + w + 1, y + h - notch + 1);
  ctx.lineTo(x + w - notch + 1, y + h + 1);
  ctx.lineTo(x + 2, y + h + 1);
  ctx.stroke();
  // Inner highlight line.
  ctx.strokeStyle = 'rgba(200,240,255,0.16)';
  ctx.beginPath();
  ctx.moveTo(x + notch + 1, y + 1.5);
  ctx.lineTo(x + w - 2, y + 1.5);
  ctx.stroke();
  // Corner ticks, top-left and bottom-right.
  ctx.strokeStyle = titleColor;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x, y + notch + 14);
  ctx.lineTo(x, y + notch);
  ctx.lineTo(x + notch, y);
  ctx.lineTo(x + notch + 14, y);
  ctx.moveTo(x + w, y + h - notch - 14);
  ctx.lineTo(x + w, y + h - notch);
  ctx.lineTo(x + w - notch, y + h);
  ctx.lineTo(x + w - notch - 14, y + h);
  ctx.stroke();
  if (title) {
    label(ctx, title, x + PAD, y + 23, titleColor, TYPE.caption + 1);
    ctx.strokeStyle = 'rgba(127,224,255,0.14)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x + PAD, y + 33.5);
    ctx.lineTo(x + w - PAD, y + 33.5);
    ctx.stroke();
  }
  ctx.restore();
}

/** Height of a panel's header row (title, rule and gap); content starts below it. */
export const HEADER = 34;

/**
 * A raised keycap with the key's name on it; (x, y) is its top-left. A soft shadow, a tinted
 * side wall 3 px deep, a domed face with a top highlight. Returns its width.
 */
export function keycap(ctx, key, x, y, { size = TYPE.caption, color = COLORS.amber } = {}) {
  ctx.font = font(size, 700);
  const w = Math.max(22, ctx.measureText(key).width + 14);
  const h = size + 9;
  const depth = 3;
  ctx.save();
  // Shadow on the panel beneath.
  ctx.shadowColor = 'rgba(0,0,0,0.7)';
  ctx.shadowBlur = 6;
  ctx.shadowOffsetY = 2;
  roundRect(ctx, x, y, w, h + depth, 5);
  ctx.fillStyle = '#0b0f16';
  ctx.fill();
  ctx.shadowColor = 'transparent';
  // Side wall, tinted by the key's colour.
  roundRect(ctx, x, y + 1, w, h + depth - 1, 5);
  const side = ctx.createLinearGradient(0, y + h - 4, 0, y + h + depth);
  side.addColorStop(0, color === COLORS.amber ? '#6b5528' : '#2a5566');
  side.addColorStop(1, color === COLORS.amber ? '#2e2412' : '#12262e');
  ctx.fillStyle = side;
  ctx.fill();
  // Domed top face.
  roundRect(ctx, x + 1, y, w - 2, h, 4);
  const face = ctx.createLinearGradient(0, y, 0, y + h);
  face.addColorStop(0, '#3a4a60');
  face.addColorStop(0.5, '#232f40');
  face.addColorStop(1, '#18212e');
  ctx.fillStyle = face;
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.globalAlpha = 0.7;
  ctx.lineWidth = 1;
  roundRect(ctx, x + 1.5, y + 0.5, w - 3, h - 1, 4);
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.beginPath();
  ctx.moveTo(x + 5, y + 1.5);
  ctx.lineTo(x + w - 5, y + 1.5);
  ctx.stroke();
  ctx.restore();
  ctx.save();
  ctx.shadowColor = color;
  ctx.shadowBlur = 6;
  text(ctx, key, x + w / 2, y + h / 2 + size * 0.36, { size, weight: 700, color, align: 'center' });
  ctx.restore();
  return w;
}

/** A keycap followed by a spaced-capitals action; returns the x after it. */
export function keyHint(ctx, key, action, x, y, { color = COLORS.amber, actionColor = COLORS.ink, size = TYPE.caption } = {}) {
  const kw = keycap(ctx, key, x, y - size - 4, { size, color });
  label(ctx, action, x + kw + 8, y, actionColor, size);
  return x + kw + 8 + labelWidth(ctx, action, size) + 18;
}

/**
 * An indicator plate: every world name, prompt and warning on the flight view sits in one.
 * Glass gradient, a hairline border tinted by `accent`, a top highlight and a soft shadow.
 */
export function plate(ctx, x, y, w, h, accent = 'rgba(127,224,255,1)') {
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.6)';
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 3;
  roundRect(ctx, x, y, w, h, 4);
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, 'rgba(22,36,56,0.88)');
  g.addColorStop(1, 'rgba(6,10,20,0.88)');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.strokeStyle = accent;
  ctx.globalAlpha = 0.45;
  ctx.lineWidth = 1;
  roundRect(ctx, x + 0.5, y + 0.5, w - 1, h - 1, 4);
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.strokeStyle = 'rgba(220,245,255,0.16)';
  ctx.beginPath();
  ctx.moveTo(x + 4, y + 1.5);
  ctx.lineTo(x + w - 4, y + 1.5);
  ctx.stroke();
  ctx.restore();
}

/** A segmented gauge bar with an inset track. */
export function gauge(ctx, x, y, w, h, frac, color, { segments = 20, warn = 0.25 } = {}) {
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
  const gap = 2;
  const sw = (w - gap * (segments - 1)) / segments;
  const lit = Math.round(Math.max(0, Math.min(1, frac)) * segments);
  for (let i = 0; i < segments; i += 1) {
    const on = i < lit;
    ctx.fillStyle = on ? (frac < warn ? COLORS.red : color) : 'rgba(127,147,166,0.16)';
    ctx.fillRect(x + i * (sw + gap), y, sw, h);
    if (on) {
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.fillRect(x + i * (sw + gap), y, sw, 1);
    }
  }
}

/** Darken the screen's edges and corners. */
export function vignette(ctx, w, h, strength = 0.55) {
  const g = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.hypot(w, h) * 0.62);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, `rgba(0,0,0,${strength})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
}

export function formatNumber(n) {
  return Math.round(n).toLocaleString('en-US');
}

/** Wrap `str` to lines no wider than `width`, never leaving a single short word alone on the last line. */
export function wrap(ctx, str, width, size = TYPE.body, weight = 500) {
  ctx.font = font(size, weight);
  const words = str.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width > width && line) {
      lines.push(line);
      line = word;
    } else line = next;
  }
  if (line) lines.push(line);
  // No orphans: pull a word down from the line above when the last line holds one word.
  if (lines.length > 1 && !lines[lines.length - 1].includes(' ')) {
    const prev = lines[lines.length - 2].split(' ');
    if (prev.length > 2) {
      const moved = prev.pop();
      const candidate = `${moved} ${lines[lines.length - 1]}`;
      if (ctx.measureText(candidate).width <= width) {
        lines[lines.length - 2] = prev.join(' ');
        lines[lines.length - 1] = candidate;
      }
    }
  }
  return lines;
}

/** Does rectangle a overlap rectangle b? Rectangles are { x, y, w, h }. */
export function overlaps(a, b) {
  return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
}
