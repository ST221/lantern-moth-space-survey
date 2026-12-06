// One frame of whatever screen the game is on: flight (with console, cards and overlays),
// the star map, the voyage report or the title over a drifting demo flight.
import { drawFlightScene } from './art/scene.js';
import { drawHud, hudOccluders } from './ui/hud.js';
import { drawFeedbackOverlay, drawWarp } from './ui/feedbackOverlay.js';
import { vignette } from './ui/theme.js';
import { drawDiscoveryCard, drawDiscoveryFeature, drawDiscoveryCardMobile, drawDiscoveryFeatureMobile, drawDiscoveryCardCompact, drawDiscoveryFeatureCompact } from './ui/discoveryCard.js';
import { isMobile, isCompact, legacyUi } from './ui/layout.js';
import { touchLayout, drawMenuSheet, menuInfo } from './ui/touch.js';
import { drawStarMap } from './ui/starmap.js';
import { drawSummary } from './ui/summary.js';
import { drawTitle, drawTitleMobile, titleMobileLayout, drawDockPanel, drawPause, dockRows } from './ui/screens.js';

export const SCREEN = {
  TITLE: 'title',
  FLIGHT: 'flight',
  MAP: 'map',
  DOCKED: 'docked',
  FEATURE: 'feature',
  PAUSED: 'paused',
  OVER: 'over',
};

export function drawFrame(ctx, game) {
  if (isMobile()) {
    drawFrameMobile(ctx, game);
    return;
  }
  const { state, camera, backdrop, time } = game;
  const w = camera.w, h = camera.h;
  switch (game.screen) {
    case SCREEN.MAP:
      drawStarMap(ctx, state, w, h, time, game.hover, backdrop);
      return;
    case SCREEN.OVER:
      drawSummary(ctx, state, w, h, time, backdrop, game.record ?? null);
      return;
    case SCREEN.TITLE:
      // World labels stay clear of the title and the briefing.
      drawFlightScene(ctx, state, camera, backdrop, time, [{ x: 0, y: 0, w, h: h * 0.3 + 60 }, { x: 0, y: h - 340, w, h: 340 }]);
      drawTitle(ctx, w, h, time, game.titleInfo ?? {});
      return;
    default: {
      const occluders = hudOccluders(state, w, h);
      // Docked, the dock panel is console too: world labels move clear of it (or wait) instead of
      // being half-covered by it.
      if (game.screen === SCREEN.DOCKED) {
        const d = dockRows(w, h);
        occluders.push({ x: d.px - 6, y: d.py - 6, w: d.pw + 12, h: d.ph + 12 });
      }
      drawFlightScene(ctx, state, camera, backdrop, time, occluders);
      vignette(ctx, w, h, 0.6);
      const shipAt = { x: (state.ship.x - camera.x) * camera.zoom + w / 2, y: (state.ship.y - camera.y) * camera.zoom + h / 2 };
      // The Rift tunnel rushes past behind the console.
      if (state.fb) drawWarp(ctx, state.fb, w, h, shipAt, time);
      drawHud(ctx, state, camera, time);
      // Compact (a small landscape window): the card and a big find's panel in real px.
      const compact = isCompact();
      if (game.screen !== SCREEN.FEATURE) {
        if (compact) drawDiscoveryCardCompact(ctx, state, w, h, time);
        else drawDiscoveryCard(ctx, state, 16, 92, time);
      }
      if (game.screen === SCREEN.DOCKED) drawDockPanel(ctx, state, w, h);
      drawFeedbackOverlay(ctx, state, w, h, time, shipAt, game.screen !== SCREEN.FEATURE);
      if (game.screen === SCREEN.FEATURE) {
        if (compact) drawDiscoveryFeatureCompact(ctx, state, w, h, time);
        else drawDiscoveryFeature(ctx, state, w, h, time);
      }
      if (game.screen === SCREEN.PAUSED) drawPause(ctx, w, h, !!game.muted);
    }
  }
}

/**
 * The mobile layout (ui/layout.js), in real screen pixels: the flight console, card, panel and
 * menus and title of their own. The voyage report keeps the desktop layout, scaled to fit.
 */
function drawFrameMobile(ctx, game) {
  const { state, camera, backdrop, time } = game;
  const w = camera.w, h = camera.h, s = legacyUi();
  switch (game.screen) {
    case SCREEN.MAP:
      drawStarMap(ctx, state, w, h, time, game.hover, backdrop);
      return;
    case SCREEN.OVER:
      ctx.save();
      ctx.scale(s, s);
      drawSummary(ctx, state, w / s, h / s, time, backdrop, game.record ?? null);
      ctx.restore();
      return;
    case SCREEN.TITLE:
    {
      // World labels stay clear of the name block and the briefing.
      const T = titleMobileLayout(ctx, w, h, game.titleInfo ?? {});
      drawFlightScene(ctx, state, camera, backdrop, time, [{ x: 0, y: 0, w, h: T.headBottom + 8 }, { x: 0, y: T.py - 8, w, h: h - T.py + 8 }]);
      drawTitleMobile(ctx, w, h, time, game.titleInfo ?? {});
      return;
    }
    default: {
      // World labels keep clear of the console, the touch buttons and any menu sheet.
      const occluders = hudOccluders(state, w, h);
      const menu = game.screen === SCREEN.DOCKED || game.screen === SCREEN.PAUSED ? touchLayout(game.screen, w, h, 1, { mobile: true, state }) : null;
      if (menu) occluders.push(menu.sheet);
      for (const b of touchLayout(SCREEN.FLIGHT, w, h, 1, { mobile: true, state }).buttons) {
        if (b.invisible) continue;
        const rw = b.w ? b.w / 2 : b.r, rh = b.h ? b.h / 2 : b.r;
        occluders.push({ x: b.x - rw - 4, y: b.y - rh - 4, w: 2 * rw + 8, h: 2 * rh + 8 });
      }
      drawFlightScene(ctx, state, camera, backdrop, time, occluders);
      vignette(ctx, w, h, 0.6);
      const shipAt = { x: (state.ship.x - camera.x) * camera.zoom + w / 2, y: (state.ship.y - camera.y) * camera.zoom + h / 2 };
      if (state.fb) drawWarp(ctx, state.fb, w, h, shipAt, time);
      drawHud(ctx, state, camera, time);
      if (!menu && game.screen !== SCREEN.FEATURE) drawDiscoveryCardMobile(ctx, state, w, h, time);
      drawFeedbackOverlay(ctx, state, w, h, time, shipAt, game.screen !== SCREEN.FEATURE);
      if (game.screen === SCREEN.FEATURE) drawDiscoveryFeatureMobile(ctx, state, w, h, time);
      if (menu) {
        ctx.fillStyle = game.screen === SCREEN.PAUSED ? 'rgba(2,4,10,0.66)' : 'rgba(2,4,10,0.35)';
        ctx.fillRect(0, 0, w, h);
        drawMenuSheet(ctx, menu, menuInfo(game.screen, state, !!game.muted));
      }
    }
  }
}
