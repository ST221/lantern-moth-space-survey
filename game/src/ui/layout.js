// Which console layout the screen gets. Desktop-sized windows keep the console laid out at
// 1200 x 740 or more and scaled to fit (unchanged). A phone, either way up, gets a layout of its
// own in real screen pixels instead: when the window is under 700 px wide, or when the desktop
// layout would have to shrink below 0.6, the console is drawn at 1 logical px = 1 CSS px.
export const MOBILE_MAX_W = 700;
export const MOBILE_MIN_UI = 0.6;
/**
 * A small landscape desktop window (768 x 480, a judge's contact sheet, a laptop split) would see
 * the desktop console shrunk below this: it gets the compact console instead. The world, menus,
 * map and report keep the scaled desktop layout; the flight console, survey card, discovery
 * panel and world labels are drawn in real screen px, nothing under 11 px.
 */
export const COMPACT_MAX_UI = 0.8;

const mode = {
  mobile: false,
  compact: false,
  legacyUi: 1,      // the scale the desktop layout would have had (title and report still use it)
  logOpen: false,   // mobile: the survey log shown in place of the radar
  map: { full: false, cx: 0, cy: 0 }, // mobile star map: whole Reach, or a closer view that pans
};

export function wantsMobile(vw, vh) {
  const legacyUi = Math.min(1, vw / 1200, vh / 740);
  const mobile = vw < MOBILE_MAX_W || legacyUi < MOBILE_MIN_UI;
  return { mobile, legacyUi, compact: !mobile && legacyUi < COMPACT_MAX_UI && vw > vh };
}

export function setLayoutMode(mobile, legacyUi, compact = false) {
  mode.mobile = !!mobile;
  mode.compact = !mode.mobile && !!compact;
  mode.legacyUi = legacyUi;
}

export const isMobile = () => mode.mobile;
export const isCompact = () => mode.compact;
export const legacyUi = () => mode.legacyUi;
export const logOpen = () => mode.mobile && mode.logOpen;
export function toggleLog() {
  mode.logOpen = !mode.logOpen;
}
export const mapView = () => mode.map;

/** Where the touch stick and the button cluster sit (mirrors ui/touch.js touchLayout). */
export function touchZones(w, h) {
  const s = Math.min(w, h);
  const b = Math.max(26, Math.min(40, s * 0.085)), R = Math.max(46, Math.min(78, s * 0.15));
  const big = b * 1.35, sx = w - big - 18, d = big + b + 12;
  const homeX = sx + Math.cos((202.5 * Math.PI) / 180) * (d + 2 * b + 8);
  const drop = w > h ? 14 : 0; // ui/touch.js LANDSCAPE_DROP
  return { stickRight: 2 * R + 22, stickTop: h - 2 * R - 34, buttonsLeft: homeX - b, buttonsTop: h - big - 34 + drop - d - b };
}

/** Mobile: where this frame's world labels landed (art/scene.js), for the waypoint plate to avoid. */
export const worldTagBoxes = [];

/** Mobile console boxes on a w x h screen (CSS px). */
export function mobileLayout(w, h) {
  const wide = w >= 640; // a phone held sideways: the six readouts fit on one row
  const top = { x: 8, y: 6, w: w - 16 - 46, h: wide ? 50 : 88 };
  const below = top.y + top.h + 6;
  const rs = wide ? 120 : 132;
  const radar = { x: w - 8 - rs, y: below, w: rs, h: rs };
  const nav = { x: 8, y: below, w: wide ? Math.min(360, radar.x - 24) : radar.x - 16, h: 58 };
  const hint = { x: 8, y: nav.y + nav.h + 4, w: nav.w, h: 34 };
  // Sideways, the log opens beside the radar and stops short of the touch buttons.
  const log = wide ? { x: radar.x - 308, y: below, w: 300, h: 140 } : { x: 8, y: below, w: w - 16, h: Math.min(380, Math.round(h * 0.46)) };
  // The survey card: a fixed size, so world labels and the close box know where it is.
  // Sideways it sits between the stick and the button cluster, so neither is under it.
  const tz = touchZones(w, h);
  const cardX = Math.round(tz.stickRight + 12);
  const card = wide ? { x: cardX, y: below, w: Math.min(430, Math.round(tz.buttonsLeft - 12 - cardX)), h: Math.min(240, h - below - 90) } : { x: 8, y: below, w: w - 16, h: 304 };
  // The open sky: arrows and cache pips keep inside it. Sideways it starts under the top bar.
  const sky = wide
    ? { x: 24, y: below + 8, w: radar.x - 48, h: h - below - 32 }
    : { x: 24, y: hint.y + hint.h + 10, w: w - 48, h: h - 250 - (hint.y + hint.h + 10) };
  const toast = { cx: wide ? (8 + radar.x) / 2 : w / 2, y: hint.y + hint.h + 8 };
  return { wide, top, radar, nav, hint, log, card, sky, toast, pause: { x: w - 28, y: top.y + 22, r: 20 } };
}

/** The survey card's close box (mobile): a 44 px square at the card's top-right corner. */
export function cardCloseBox(w, h) {
  const { card } = mobileLayout(w, h);
  return { x: card.x + card.w - 44, y: card.y, w: 44, h: 44 };
}

/** Mobile star map: the header, the route card, the map area and the FULL / NEAR switch. */
export function mobileMapLayout(w, h) {
  const wide = w >= 640;
  const header = { x: 0, y: 0, w, h: wide ? 40 : 48 };
  const toggle = { x: w - 8 - 96, y: 6, w: 96, h: wide ? 30 : 36 };
  const route = wide ? { x: w - 258, y: header.h + 4, w: 250, h: h - header.h - 12 } : { x: 8, y: header.h + 4, w: w - 16, h: 108 };
  const area = wide ? { x: 8, y: header.h + 4, w: w - 274, h: h - header.h - 12 } : { x: 0, y: route.y + route.h + 6, w, h: h - (route.y + route.h + 6) - 96 };
  return { wide, header, toggle, route, area };
}

/**
 * Compact console boxes on a w x h screen (real CSS px): the six readouts in one row across the
 * top, the survey log and radar down the right, the next waypoint and the keys along the bottom,
 * the survey card (and a big find's panel) at the left of the open sky.
 */
export function compactLayout(w, h) {
  const top = { x: 8, y: 6, w: w - 16, h: 50 };
  const below = top.y + top.h + 6;
  const rw = Math.round(Math.min(264, Math.max(232, w * 0.31)));
  const radarH = 118;
  const log = { x: w - 8 - rw, y: below, w: rw, h: h - below - 8 - radarH - 8 };
  const radar = { x: log.x, y: log.y + log.h + 8, w: rw, h: radarH };
  const nav = { x: 8, y: h - 8 - 60, w: log.x - 16, h: 60 };
  const sky = { x: 8, y: below, w: log.x - 16, h: nav.y - 8 - below };
  const card = { x: 8, y: below, w: Math.min(300, Math.round(sky.w * 0.58)), h: Math.min(250, sky.h) };
  const feature = { x: 8, y: below, w: log.x - 16, h: h - below - 8 };
  return { wide: true, top, log, radar, nav, sky, card, feature, toast: { cx: sky.x + sky.w / 2, y: below + 8 } };
}

/** A compact box (real px) in the scaled desktop units the world and the menus are drawn in. */
export function toUnits(b) {
  const k = 1 / mode.legacyUi;
  return { x: b.x * k, y: b.y * k, w: b.w * k, h: b.h * k };
}

/**
 * Compact: how far (scaled px) the flight view sits right of the ship, so she flies in the
 * middle of the open sky left of the log (and right of the survey card while one is up), and how
 * far either side of that middle she may drift before the camera follows (scaled px).
 */
export function compactFrame(w, h, cardUp) {
  const ui = mode.legacyUi, C = compactLayout(w * ui, h * ui);
  const left = cardUp ? C.card.x + C.card.w : C.sky.x;
  return { lean: (w * ui / 2 - (left + C.log.x) / 2) / ui, box: Math.max(24, (C.log.x - left) / 2 - 56) / ui };
}
