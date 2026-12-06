// Touch controls for phones and tablets, laid out in real screen pixels (not the scaled console)
// so they stay thumb-sized on a small screen: a floating stick on the left half flies the Moth
// (point it where you want to go, push to burn), and round buttons on the right sweep, brake,
// dock, plot home and open the map. Other screens get the few buttons they need.
import { COLORS, font } from './theme.js';
import { dockLines, pauseButtons } from './screens.js';
import { mobileLayout, cardCloseBox } from './layout.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

/**
 * The touch layout for a screen at vw x vh CSS px. Buttons are circles { x, y, r } or pills
 * { x, y, w, h } (centred), each with `cmd` (a one-shot command) or `hold` (held while pressed).
 * `stick` says whether the left half flies the ship; `tap` is a command for a tap anywhere else.
 * `opts.mobile`: the mobile console is up (ui/layout.js), with `opts.state` and `opts.logOpen`.
 */
/** How far the mobile landscape button cluster sits below the usual spot (ui/layout.js mirrors it). */
export const LANDSCAPE_DROP = 14;

export function touchLayout(screen, vw, vh, ui, opts = {}) {
  const mobile = !!opts.mobile;
  if ((screen === 'paused' || screen === 'docked') && (mobile || 42 * ui < MENU_ROW)) return { ...menuSheet(screen, vw, vh), inRender: mobile };
  const s = Math.min(vw, vh);
  const b = clamp(s * 0.085, 26, 40);
  const R = clamp(s * 0.15, 46, 78);
  if (screen === 'flight') {
    const big = b * 1.35;
    // Mobile, held sideways: the cluster sits 14 px lower, so MAP clears the radar panel.
    const sx = vw - big - 18, sy = vh - big - 34 + (mobile && vw > vh ? LANDSCAPE_DROP : 0);
    const d = big + b + 12;
    const at = (deg, far = d) => ({ x: sx + Math.cos((deg * Math.PI) / 180) * far, y: sy + Math.sin((deg * Math.PI) / 180) * far });
    return {
      stick: { x: R + 22, y: vh - R - 34, r: R },
      buttons: [
        { cmd: 'scan', label: 'SWEEP', x: sx, y: sy, r: big, tint: COLORS.amber },
        // Three round the sweep button, one further out between them: none overlap.
        { hold: 'retro', label: 'RETRO', ...at(180), r: b, tint: COLORS.cyan },
        { cmd: 'dock', label: 'DOCK', ...at(225), r: b, tint: COLORS.cyan },
        { cmd: 'map', label: 'MAP', ...at(270), r: b, tint: COLORS.cyan },
        { cmd: 'home', label: 'HOME', ...at(202.5, d + 2 * b + 8), r: b, tint: COLORS.cyan },
        mobile ? { cmd: 'pause', label: 'II', ...mobileLayout(vw, vh).pause, size: 13, tint: COLORS.dim } : { cmd: 'pause', label: 'II', x: vw - 26, y: 94 * ui + 26, r: 20, tint: COLORS.dim },
        ...(mobile ? mobileFlightTargets(vw, vh, opts) : []),
      ],
    };
  }
  if (screen === 'map') {
    return {
      buttons: [
        { cmd: 'map', label: 'BACK', x: b + 18, y: vh - b - 24, r: b, tint: COLORS.amber },
        { cmd: 'clearRoute', label: 'CLEAR', x: 3 * b + 30, y: vh - b - 24, r: b, tint: COLORS.cyan },
      ],
      pan: mobile,
    };
  }
  if (screen === 'over') {
    const pw = clamp(vw * 0.36, 120, 220), ph = 44;
    return {
      buttons: [
        { cmd: 'confirm', label: 'NEW SECTOR', x: vw / 2 - pw / 2 - 8, y: vh - ph / 2 - 40, w: pw, h: ph, tint: COLORS.amber },
        { cmd: 'restart', label: 'FLY AGAIN', x: vw / 2 + pw / 2 + 8, y: vh - ph / 2 - 40, w: pw, h: ph, tint: COLORS.cyan },
      ],
    };
  }
  if (screen === 'feature') return { buttons: [], tap: 'confirm' };
  if (screen === 'title' && !opts.mobile) {
    // Drawn at real size: the console's own text is too small to read on a phone.
    const lines = ['TAP ANYWHERE TO LAUNCH', 'LEFT HALF: DRAG TO STEER & BURN', 'SWEEP WORLDS WITH THE BIG BUTTON'];
    if (vh > vw * 1.2) lines.push('TURN SIDEWAYS FOR A BIGGER VIEW');
    return { buttons: [], hint: { x: vw / 2, y: vh * 0.58, lines } };
  }
  // Title, dock, pause: taps go through as clicks on what is drawn there.
  return { buttons: [] };
}

/** Mobile flight: the survey card's close box, and the radar (or log) as a switch between them. */
function mobileFlightTargets(vw, vh, { state, logOpen }) {
  if (state && state.card) {
    if (state.card.feature) return [];
    const c = cardCloseBox(vw, vh);
    return [{ cmd: 'closeCard', label: '', invisible: true, x: c.x + c.w / 2, y: c.y + c.h / 2, w: c.w, h: c.h }];
  }
  const L = mobileLayout(vw, vh), r = logOpen ? L.log : L.radar;
  return [{ cmd: 'toggleLog', label: '', invisible: true, x: r.x + r.w / 2, y: r.y + r.h / 2, w: r.w - 12, h: r.h - 12 }];
}

// The pause menu and dock panel rows are 42 px tall in the console; once the console is scaled
// below this (a phone, a small tablet) they come up again as a sheet of real-size rows on top.
const MENU_ROW = 36;
const MENU_CMDS = {
  paused: ['pause', 'restart', 'newSector', 'mute'],
  docked: ['buyFuel', 'buyHull', 'retire', 'dock'],
};

function menuSheet(screen, vw, vh) {
  const w = Math.min(vw - 24, 380), rh = 48, gap = 8, head = 46;
  const h = head + MENU_CMDS[screen].length * (rh + gap) + 6;
  const x = (vw - w) / 2, y = Math.max(12, (vh - h) / 2);
  return {
    sheet: { x, y, w, h },
    buttons: MENU_CMDS[screen].map((cmd, i) => ({ cmd, row: i, label: '', x: vw / 2, y: y + head + i * (rh + gap) + rh / 2, w: w - 20, h: rh, tint: COLORS.cyan })),
  };
}

/** What the sheet says: its title, a note on the right (credits) and each row's [what, detail, tint]. */
export function menuInfo(screen, state, muted) {
  if (screen === 'docked') {
    const { credits, rows } = dockLines(state);
    return { title: 'DOCKED · KESTREL', note: credits, rows };
  }
  if (screen === 'paused') {
    return { title: 'PAUSED', note: '', rows: pauseButtons(0, 0, muted).map((b) => [b.text, '', b.cmd === 'newSector' ? COLORS.red : COLORS.ink]) };
  }
  return null;
}

/** The button under a touch point, or null. */
export function touchButtonAt(layout, x, y) {
  for (const btn of layout.buttons) {
    if (btn.w ? Math.abs(x - btn.x) < btn.w / 2 + 6 && Math.abs(y - btn.y) < btn.h / 2 + 6 : Math.hypot(x - btn.x, y - btn.y) < btn.r * 1.15) return btn;
  }
  return null;
}

function rgba(hex, a) {
  const n = Number.parseInt(hex.slice(1), 16);
  return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`;
}

/** The real-size pause / dock sheet: in the touch layer, or (mobile layout) drawn by render.js. */
export function drawMenuSheet(ctx, layout, info, flash = null) {
  ctx.save();
  const { x, y, w, h } = layout.sheet;
  ctx.fillStyle = '#060c18'; // opaque: the small console menu under it must not show through
  ctx.strokeStyle = rgba(COLORS.amber, 0.7);
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.stroke();
  ctx.textBaseline = 'middle';
  ctx.font = font(16, 800);
  ctx.textAlign = 'left';
  ctx.fillStyle = COLORS.amber;
  ctx.fillText(info.title, x + 16, y + 24);
  if (info.note) {
    ctx.textAlign = 'right';
    ctx.fillText(info.note, x + w - 16, y + 24);
  }
  for (const btn of layout.buttons) {
    const [what, detail, tint] = info.rows[btn.row] ?? ['', '', COLORS.ink];
    const lit = !!flash && flash.get(btn.cmd) > performance.now();
    const bx = btn.x - btn.w / 2, by = btn.y - btn.h / 2;
    ctx.fillStyle = lit ? rgba(COLORS.cyan, 0.3) : 'rgba(127,224,255,0.07)';
    ctx.strokeStyle = rgba(COLORS.cyan, lit ? 0.9 : 0.3);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(bx, by, btn.w, btn.h, 6);
    ctx.fill();
    ctx.stroke();
    ctx.font = font(15, 700);
    ctx.textAlign = 'left';
    ctx.fillStyle = tint === COLORS.red && !detail ? COLORS.red : COLORS.ink;
    ctx.fillText(what, bx + 14, btn.y + 1);
    if (detail) {
      ctx.font = font(13, 600);
      ctx.textAlign = 'right';
      ctx.fillStyle = tint;
      ctx.fillText(detail, bx + btn.w - 14, btn.y + 1);
    }
  }
  ctx.restore();
}

/** Draw the layout in CSS px, lighting held buttons and the stick while it is in use. */
export function drawTouch(ctx, layout, touch, info = null) {
  ctx.save();
  if (layout.sheet && info && !layout.inRender) {
    drawMenuSheet(ctx, layout, info, touch.flash);
    ctx.restore();
    return;
  }
  if (layout.hint) {
    const { x, y, lines } = layout.hint;
    ctx.font = font(14, 700);
    const lw = Math.max(...lines.map((l) => ctx.measureText(l).width)) + 32, lh = lines.length * 24 + 18;
    ctx.fillStyle = 'rgba(6,12,24,0.82)';
    ctx.strokeStyle = rgba(COLORS.amber, 0.7);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(x - lw / 2, y - lh / 2, lw, lh, 8);
    ctx.fill();
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    lines.forEach((l, i) => {
      ctx.fillStyle = i === 0 ? COLORS.amber : COLORS.ink;
      ctx.fillText(l, x, y - lh / 2 + 21 + i * 24);
    });
  }
  if (layout.stick) {
    const st = touch.stick;
    const base = st ? { x: st.ox, y: st.oy } : layout.stick;
    const R = layout.stick.r;
    ctx.globalAlpha = st ? 0.9 : 0.55;
    ctx.fillStyle = 'rgba(8,18,32,0.45)';
    ctx.strokeStyle = rgba(COLORS.cyan, 0.55);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(base.x, base.y, R, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    let kx = base.x, ky = base.y;
    if (st) {
      const dx = st.x - st.ox, dy = st.y - st.oy, m = Math.hypot(dx, dy) || 1;
      const k = Math.min(1, R / m);
      kx += dx * k;
      ky += dy * k;
    }
    ctx.fillStyle = rgba(COLORS.cyan, st ? 0.55 : 0.3);
    ctx.beginPath();
    ctx.arc(kx, ky, R * 0.42, 0, Math.PI * 2);
    ctx.fill();
    if (!st) {
      ctx.fillStyle = rgba(COLORS.ink, 0.8);
      ctx.font = font(11, 700);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('FLY', base.x, base.y);
    }
  }
  for (const btn of layout.buttons) {
    if (btn.invisible || layout.inRender) continue;
    const lit = (btn.hold && [...touch.holds.values()].includes(btn.hold)) || touch.flash.get(btn.cmd) > performance.now();
    ctx.globalAlpha = lit ? 1 : 0.8;
    ctx.fillStyle = lit ? rgba(btn.tint, 0.45) : 'rgba(8,18,32,0.6)';
    ctx.strokeStyle = rgba(btn.tint, lit ? 1 : 0.7);
    ctx.lineWidth = 2;
    ctx.beginPath();
    if (btn.w) ctx.roundRect(btn.x - btn.w / 2, btn.y - btn.h / 2, btn.w, btn.h, 8);
    else ctx.arc(btn.x, btn.y, btn.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = lit ? '#fffbe8' : btn.tint;
    ctx.font = font(btn.size ?? (btn.w ? 14 : Math.max(10, Math.round((btn.r || 30) * 0.32))), 700);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(btn.label, btn.x, btn.y + 1);
  }
  ctx.restore();
}
