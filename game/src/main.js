// Boot and the one loop. Input is read every frame, the voyage advances in fixed 1/60 s steps,
// and the renderer paints the current screen: title, flight, star map, dock, discovery,
// pause or the voyage report.
//
// ?seed=N fixes the sector. ?shot=cover|voyage|scan|map|discovery|report (with &seed=N) stages that
// scene with the real rules instead of running the loop, paints it and sets window.__shotReady.
//
// Module map (one job each; sim/ never draws, art/ and ui/ never change the rules):
//   main.js            boot, the fixed-step loop, commands per screen
//   config.js          every tuning number: ship, clock, scan, rings, prices, caches, Rift
//   random.js          seeded randomness and value noise
//   input.js           keyboard, mouse and touch into controls and commands
//   audio.js           Web Audio sound and the score, synthesised (no files)
//   store.js           best score, last sector and mute between visits
//   render.js          one frame of the current screen
//   shots.js           the ?shot= screenshot scenes, flown by the autopilot under the real rules
//   sim/voyage.js      one voyage: steps the rules, the clock, data, docking and banking, the end
//   sim/ship.js        thrust, retro, turning, drift, star pull, collisions
//   sim/sector.js      the Reach from a seed: systems in five value rings, belts, depots
//   sim/scanner.js     charting in sensor range and holding a sweep on a world
//   sim/discoveries.js what a sweep can find and what each find does to fuel, hull and data
//   sim/route.js       each plotted leg's distance, fuel and days
//   sim/caches.js      salvage drifts: fuel cells, hull patches, data shards, chains
//   sim/rift.js        the Rift at the rim that throws the Moth across the Reach
//   sim/feedback.js    game-feel timers: shake, banners, floating gains, banking stream
//   sim/particles.js   exhaust, retro puffs and sparks
//   sim/autopilot.js   the steady pilot for the title demo and the screenshot scenes
//   sim/names.js       names for stars, worlds and wrecks
//   art/scene.js       the flight view through the camera, world labels, the scan sweep
//   art/ship.js        the Lantern Moth, its engine plumes and its wake
//   art/planets.js     procedural planet portraits
//   art/stars.js       suns: halo, corona, core, and the exotic styles
//   art/vista.js       the probe's surface picture for each find
//   art/backdrop.js    parallax sky and painted nebula
//   art/nebula.js      nebula clouds round their systems
//   art/structures.js  Kestrel Waystation, fuel depots, belt rocks
//   art/caches.js      cache beacons, pickup pops, edge pips
//   art/effects.js     world-space effects: lit worlds, flares, data streams
//   ui/layout.js       which console layout a screen gets: desktop, compact or mobile
//   ui/hud.js          the flight console: readouts, survey log, radar, next waypoint and keys
//   ui/discoveryCard.js the survey card and the big-find panel
//   ui/feedbackOverlay.js banners, floating gains, impact and heat over the console
//   ui/starmap.js      the star map: value rings, charted worlds, route plan with costs
//   ui/screens.js      title, dock menu and pause
//   ui/summary.js      the voyage report, score and rank
//   ui/theme.js        type scale, palette, panels, gauges, keycaps
//   ui/icons.js        glyphs for each kind of find
//   ui/touch.js        on-screen touch controls for phones
import { STEP, FLIGHT_ZOOM, COMPACT_ZOOM, FLIGHT_LEAN, FLIGHT_LEAN_CARD, SHIP, CLOCK, STATION } from './config.js';
import { createVoyage, stepVoyage, dock, undock, buyFuel, buyHull, endVoyage, EV_SCAN_DONE, EV_HIT, EV_OVER, EV_CHARTED, EV_CACHE, EV_RESERVE, EV_DEPOT, EV_RIFT, EV_JUMP } from './sim/voyage.js';
import { startScan, scanBlocker } from './sim/scanner.js';
import { toggleWaypoint } from './sim/route.js';
import { steerTo } from './sim/autopilot.js';
import { createBackdrop } from './art/backdrop.js';
import { createCamera, followShip, focusOf } from './art/scene.js';
import { pickOnMap, mapTransform } from './ui/starmap.js';
import { wantsMobile, setLayoutMode, isMobile, toggleLog, logOpen, mapView, mobileLayout, mobileMapLayout, cardCloseBox } from './ui/layout.js';
import { RIFT } from './config.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { drawFrame, SCREEN } from './render.js';
import { stageShot } from './shots.js';
import { touchLayout, drawTouch, menuInfo } from './ui/touch.js';
import { dockRows, pauseButtons } from './ui/screens.js';
import { loadRecord, saveRecord } from './store.js';

const MAX_FRAME = 0.25;
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
let seed = Number.isInteger(seedParam) ? seedParam : 1 + Math.floor(Math.random() * 99999);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const ctx = canvas.getContext('2d');

const game = {
  state: createVoyage(seed),
  screen: SCREEN.TITLE,
  camera: createCamera(window.innerWidth, window.innerHeight, FLIGHT_ZOOM),
  backdrop: createBackdrop(seed),
  hover: null,
  time: 0,
};

const MIN_W = 1200, MIN_H = 740;

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const vw = window.innerWidth, vh = window.innerHeight;
  // Small windows (an embedded pane, a laptop split) see the whole layout shrunk to fit rather
  // than panels and text spilling off: the UI is laid out for at least MIN_W x MIN_H. A phone
  // (under 700 px wide, or a layout that would shrink below 0.6) gets the mobile layout instead,
  // drawn in real screen pixels (ui/layout.js).
  const { mobile, legacyUi, compact } = wantsMobile(vw, vh);
  setLayoutMode(mobile, legacyUi, compact);
  const ui = mobile ? 1 : Math.min(1, vw / MIN_W, vh / MIN_H);
  const w = vw / ui, h = vh / ui;
  canvas.width = Math.round(vw * dpr);
  canvas.height = Math.round(vh * dpr);
  canvas.uiScale = ui;
  canvas.dpr = dpr;
  ctx.setTransform(dpr * ui, 0, 0, dpr * ui, 0, 0);
  game.camera.w = w;
  game.camera.h = h;
  game.camera.baseZoom = FLIGHT_ZOOM * Math.min(1.15, Math.max(0.7, Math.min(w / 1280, h / 800)));
  // A tall, narrow screen (a phone held upright) shrinks the console a lot: fly closer in so the
  // Moth and the worlds around her stay a readable size.
  if (vh > vw * 1.2) game.camera.baseZoom *= 1.5;
  // Mobile: about as much of the Reach in view as the scaled console showed, at real size.
  if (mobile) game.camera.baseZoom = Math.min(vw, vh) / 820;
  // Compact (a small landscape window): fly closer, so the Moth and the worlds read at that size.
  if (compact) game.camera.baseZoom *= COMPACT_ZOOM;
  game.camera.zoom = game.camera.baseZoom;
}

function announce(message) {
  status.textContent = message;
}

function runShot(name) {
  resize();
  const staged = stageShot(name, seed, game.camera, Number.parseInt(params.get('scans') ?? '3', 10), Number.parseFloat(params.get('moment') ?? ''));
  Object.assign(game, staged);
  game.backdrop = createBackdrop(seed);
  let painted = 0;
  function paint() {
    drawFrame(ctx, game);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  resize();
  window.addEventListener('resize', resize);
  const touchOpts = () => ({ mobile: isMobile(), state: game.state, logOpen: logOpen() });
  const input = createInput(canvas, () => touchLayout(game.screen, window.innerWidth, window.innerHeight, canvas.uiScale || 1, touchOpts()));
  // Best score, last sector and the mute switch persist between visits (never a voyage in progress).
  const record = loadRecord();
  const audio = createAudio(record.muted);
  if (params.has('debug')) window.__audio = audio;
  const coarse = !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
  game.muted = record.muted;
  const refreshTitleInfo = () => {
    game.titleInfo = { best: record.best, lastSeed: record.lastSeed, muted: game.muted, touch: coarse || input.touch.enabled, portrait: window.innerHeight > window.innerWidth * 1.2 };
  };
  refreshTitleInfo();
  let accumulator = 0;
  let last = performance.now();

  function newVoyage(nextSeed) {
    seed = nextSeed;
    game.state = createVoyage(seed);
    game.backdrop = createBackdrop(seed);
    game.screen = SCREEN.FLIGHT;
    game.pendingFeature = 0;
    // The score starts with the first launch (it needs the interaction that unlocked audio).
    audio.music(true);
    game.record = null;
    record.lastSeed = seed;
    saveRecord(record);
    game.camera.lean = FLIGHT_LEAN;
    followShip(game.camera, game.state.ship, 0, true, game.state.sector);
    announce(`Voyage begins in sector ${seed}. ${CLOCK.voyageDays} days on the reactor clock.`);
  }

  /** The title screen flies a demo voyage under autopilot. */
  function demoStep() {
    const state = game.state;
    const target = state.sector.planets.filter((p) => !p.hidden).sort((a, b) => Math.hypot(a.x - state.ship.x, a.y - state.ship.y) - Math.hypot(b.x - state.ship.x, b.y - state.ship.y))[state.demoIndex ?? 1];
    const c = steerTo(state.ship, target, target.r + 160, 380, state.sector);
    if (c.arrived) state.demoIndex = ((state.demoIndex ?? 1) % 3) + 1;
    state.ship.fuel = SHIP.fuelMax;
    stepVoyage(state, c, STEP);
    state.time = 0;
  }

  const randomSeed = () => 1 + Math.floor(Math.random() * 99999);

  /** Compare a finished voyage with the personal best, and keep it if it beats it. */
  function noteScore(state) {
    const isNew = state.over.score > record.best;
    game.record = { best: Math.max(record.best, state.over.score), isNew };
    if (isNew) {
      record.best = state.over.score;
      saveRecord(record);
    }
  }

  function toggleMute() {
    game.muted = !game.muted;
    record.muted = game.muted;
    saveRecord(record);
    audio.setMuted(game.muted);
    if (game.state && !game.state.over) game.state.toast = { text: game.muted ? 'SOUND OFF · 0 TO TURN IT BACK ON' : 'SOUND ON', color: '#9fb4c8', timer: 1.6 };
    announce(game.muted ? 'Sound off.' : 'Sound on.');
  }

  /** Dock purchases, with a toast that says exactly what the credits bought. */
  function buy(kind) {
    const state = game.state;
    const units = kind === 'fuel' ? buyFuel(state) : buyHull(state);
    const price = kind === 'fuel' ? STATION.fuelPrice : STATION.hullPrice;
    const full = kind === 'fuel' ? state.ship.fuel >= SHIP.fuelMax - 1 : state.ship.hull >= SHIP.hullMax - 1;
    let msg;
    if (units > 0) msg = `+${units} ${kind === 'fuel' ? 'FUEL' : 'HULL'} · -${units * price} CR`;
    else msg = full ? (kind === 'fuel' ? 'TANKS ALREADY FULL' : 'HULL ALREADY INTACT') : 'NOT ENOUGH CREDITS';
    state.toast = { text: msg, color: units > 0 ? '#ffcf6b' : '#ff8a6b', timer: 1.8 };
    if (state.fb) state.fb.shown.credits = state.credits;
    if (units > 0) audio.blip();
    announce(msg.toLowerCase());
  }

  function runCommand(cmd) {
    const state = game.state;
    audio.unlock();
    if (cmd === 'mute') {
      toggleMute();
      return;
    }
    switch (game.screen) {
      case SCREEN.TITLE:
        if (cmd === 'confirm' || cmd === 'scan') newVoyage(seed);
        break;
      case SCREEN.FLIGHT:
        if (cmd === 'restart') {
          // R restarts only from the pause menu, so a stray key never throws a voyage away.
          state.toast = { text: 'PAUSE (P) TO RESTART OR START A NEW SECTOR', color: '#9fb4c8', timer: 1.8 };
        } else if (cmd === 'scan') {
          if (startScan(state)) {
            state.card = null;
            audio.sweep();
          } else if (state.card) state.card = null;
          else {
            state.toast = { text: scanBlocker(state), color: '#ff8a6b', timer: 1.6 };
            audio.blip();
          }
        } else if (cmd === 'map') {
          game.screen = SCREEN.MAP;
          // The mobile map opens on the ship, close enough to read.
          Object.assign(mapView(), { full: false, cx: state.ship.x, cy: state.ship.y });
        } else if (cmd === 'toggleLog') toggleLog();
        else if (cmd === 'closeCard') {
          if (state.card && !state.card.feature) state.card = null;
        }
        else if (cmd === 'home') {
          // One key lays in a course for Kestrel, ahead of anything else plotted.
          state.route = ['station', ...state.route.filter((id) => id !== 'station')];
          state.toast = { text: 'COURSE LAID IN FOR KESTREL', color: '#ffcf6b', timer: 1.8 };
          audio.blip();
        }
        else if (cmd === 'dock' && dock(state)) {
          game.screen = SCREEN.DOCKED;
          if (state.fb.bank) audio.bank();
          announce('Docked at Kestrel Waystation. Data banked.');
        } else if (cmd === 'pause' || cmd === 'escape') game.screen = SCREEN.PAUSED;
        break;
      case SCREEN.FEATURE:
        if (cmd === 'scan' || cmd === 'confirm' || cmd === 'escape') {
          state.card.feature = false;
          state.card.timer = 5;
          game.screen = SCREEN.FLIGHT;
        }
        break;
      case SCREEN.MAP:
        if (cmd === 'map' || cmd === 'escape') game.screen = SCREEN.FLIGHT;
        else if (cmd === 'clearRoute') state.route.length = 0;
        else if (cmd === 'mapZoom') {
          const mv = mapView();
          mv.full = !mv.full;
          if (!mv.full) Object.assign(mv, { cx: state.ship.x, cy: state.ship.y });
        }
        break;
      case SCREEN.DOCKED:
        if (cmd === 'buyFuel') buy('fuel');
        else if (cmd === 'buyHull') buy('hull');
        else if (cmd === 'retire') {
          endVoyage(state, 'retired');
          noteScore(state);
          game.screen = SCREEN.OVER;
        } else if (cmd === 'dock' || cmd === 'confirm' || cmd === 'escape') {
          undock(state);
          game.screen = SCREEN.FLIGHT;
        }
        break;
      case SCREEN.PAUSED:
        if (cmd === 'pause' || cmd === 'escape' || cmd === 'confirm') game.screen = SCREEN.FLIGHT;
        else if (cmd === 'restart') {
          newVoyage(seed);
          announce(`Voyage restarted in sector ${seed}.`);
        } else if (cmd === 'newSector') newVoyage(randomSeed());
        break;
      case SCREEN.OVER:
        if (cmd === 'confirm') newVoyage(randomSeed());
        else if (cmd === 'restart') newVoyage(seed);
        break;
      default:
    }
  }

  const inBox = (p, b) => p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h;

  function handleCommands() {
    const state = game.state;
    for (const cmd of input.takeCommands()) runCommand(cmd);
    const clicks = input.takeClicks();
    if (clicks.length) audio.unlock();
    const vw = window.innerWidth, vh = window.innerHeight;
    for (const click of clicks) {
      if (game.screen === SCREEN.TITLE) newVoyage(seed);
      else if (isMobile() && (game.screen === SCREEN.PAUSED || game.screen === SCREEN.DOCKED)) {
        // Mobile: the menu is the real-size sheet, for mouse and touch alike.
        const hit = touchLayout(game.screen, vw, vh, 1, touchOpts()).buttons.find((b) => Math.abs(click.x - b.x) <= b.w / 2 && Math.abs(click.y - b.y) <= b.h / 2);
        if (hit) runCommand(hit.cmd);
      } else if (isMobile() && game.screen === SCREEN.FEATURE) runCommand('confirm');
      else if (isMobile() && game.screen === SCREEN.FLIGHT) {
        const L = mobileLayout(vw, vh);
        if (state.card && !state.card.feature && inBox(click, cardCloseBox(vw, vh))) runCommand('closeCard');
        else if (!state.card && inBox(click, logOpen() ? L.log : L.radar)) runCommand('toggleLog');
      } else if (isMobile() && game.screen === SCREEN.MAP && inBox(click, mobileMapLayout(vw, vh).toggle)) runCommand('mapZoom');
      else if (game.screen === SCREEN.PAUSED) {
        const hit = pauseButtons(game.camera.w, game.camera.h, game.muted).find((b) => inBox(click, b));
        if (hit) runCommand(hit.cmd);
      } else if (game.screen === SCREEN.DOCKED) {
        const hit = dockRows(game.camera.w, game.camera.h).rows.find((b) => inBox(click, b));
        if (hit) runCommand(hit.cmd);
      } else if (game.screen === SCREEN.MAP) {
        if (click.button === 2) state.route.pop();
        else {
          const picked = pickOnMap(state, click.x, click.y, game.camera.w, game.camera.h);
          if (picked) {
            toggleWaypoint(state, picked.id);
            audio.blip();
          }
        }
      }
    }
    if (game.screen === SCREEN.MAP) game.hover = pickOnMap(state, input.mouse.x, input.mouse.y, game.camera.w, game.camera.h);
    // Mobile map: a drag pans the close view (the whole-Reach view stays put).
    const pan = input.takePan();
    if (game.screen === SCREEN.MAP && isMobile() && !mapView().full && (pan.x || pan.y)) {
      const mv = mapView(), k = mapTransform(game.camera.w, game.camera.h).scale;
      mv.cx = Math.max(-RIFT.edge, Math.min(RIFT.edge, mv.cx - pan.x / k));
      mv.cy = Math.max(-RIFT.edge * 0.72, Math.min(RIFT.edge * 0.72, mv.cy - pan.y / k));
    }
  }

  function step() {
    const state = game.state;
    if (game.screen === SCREEN.TITLE) {
      demoStep();
      followShip(game.camera, state.ship, STEP, false, state.sector);
      return;
    }
    if (game.screen === SCREEN.DOCKED) {
      // Docked: the rules wait, but the banking stream and counters keep moving.
      stepVoyage(state, { thrust: false, retro: false, turn: 0 }, STEP);
      return;
    }
    if (game.screen !== SCREEN.FLIGHT) return;
    // A big find opens its panel once the light has reached the ship.
    if (game.pendingFeature > 0) {
      game.pendingFeature -= STEP;
      if (game.pendingFeature <= 0 && state.card && state.card.feature) game.screen = SCREEN.FEATURE;
    }
    const controls = input.controls(state.ship);
    const events = stepVoyage(state, controls, STEP);
    game.camera.lean = state.card ? FLIGHT_LEAN_CARD : FLIGHT_LEAN;
    followShip(game.camera, state.ship, STEP, false, state.sector, focusOf(state));
    audio.engine(state.ship.thrusting ? 0.5 : state.ship.retro ? 0.2 : 0);
    if (events & EV_HIT) audio.hit();
    if (events & EV_RIFT) {
      audio.rift();
      announce('The Rift has the Moth.');
    }
    if (events & EV_JUMP) {
      followShip(game.camera, state.ship, 0, true, state.sector);
      announce(`${state.log[0].title}. ${state.log[0].world}.`);
    }
    if (events & EV_DEPOT) {
      audio.pickup(1);
      announce('Taking on fuel at the depot.');
    }
    if (events & EV_RESERVE) {
      audio.chime(true);
      announce('Reserve tank open. Course laid in for Kestrel.');
    }
    if (events & EV_CACHE) {
      const pick = state.lastCache;
      audio.pickup(pick.chain, pick.cache.kind === 'bloom');
      announce(`Cache collected: ${pick.cache.kind}.`);
    }
    if (events & EV_CHARTED) announce('New worlds charted on the star map.');
    if (events & EV_SCAN_DONE) {
      const entry = state.log[0];
      if (state.fb.banner && state.fb.banner.rare) audio.fanfare();
      else audio.chime(!(entry.fx.hull < 0));
      announce(`${entry.title} on ${entry.world}.`);
      if (state.card && state.card.feature) game.pendingFeature = 1.8;
    }
    if (events & EV_OVER) {
      noteScore(state);
      game.screen = SCREEN.OVER;
      audio.engine(0);
      announce(`Voyage over. Score ${state.over.score}.`);
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    accumulator += dt;
    game.time += dt;
    handleCommands();
    while (accumulator >= STEP) {
      step();
      accumulator -= STEP;
    }
    if (game.screen !== SCREEN.FLIGHT) audio.engine(0);
    audio.musicDuck(game.screen === SCREEN.PAUSED);
    if (game.screen === SCREEN.TITLE) refreshTitleInfo();
    drawFrame(ctx, game);
    // Touch controls sit on top in real screen pixels, once the screen is known to be touched.
    if (coarse || input.touch.enabled) {
      const dpr = canvas.dpr || 1, ui = canvas.uiScale || 1;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawTouch(ctx, touchLayout(game.screen, window.innerWidth, window.innerHeight, ui, touchOpts()), input.touch, menuInfo(game.screen, game.state, !!game.muted));
      ctx.setTransform(dpr * ui, 0, 0, dpr * ui, 0, 0);
    }
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && game.screen === SCREEN.FLIGHT) game.screen = SCREEN.PAUSED;
  });
  announce('Lantern Moth. Press Enter to launch.');
  requestAnimationFrame(frame);
}

// ?debug exposes the live game for testing from the console; nothing else reads it.
if (params.has('debug')) window.__game = game;
if (shot) runShot(shot);
else runGame();
