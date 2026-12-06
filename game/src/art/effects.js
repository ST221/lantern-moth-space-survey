// Effects that live in the world, drawn around the ship and the worlds: a swept world lighting
// up with a shock ring, the light-motes streaming from it into the Moth's lantern, the ship's
// own lantern glow catching them, and the heat shimmer when it skims a corona.

const TAU = Math.PI * 2;

/** A world blazing up as its sweep completes: rim flare, day-side wash and a shock ring. */
function drawFlare(ctx, state, toScreen, zoom) {
  const flare = state.fb.flare;
  if (!flare) return;
  const planet = state.sector.byId.get(flare.planet);
  if (!planet) return;
  const p = toScreen(planet.x, planet.y);
  const r = planet.r * zoom;
  const t = flare.t;
  const glow = Math.max(0, 1 - t / 2.2);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const wash = ctx.createRadialGradient(p.x, p.y, r * 0.2, p.x, p.y, r * 1.9);
  wash.addColorStop(0, `rgba(255,236,180,${0.16 * glow})`);
  wash.addColorStop(0.55, `rgba(255,214,130,${0.2 * glow})`);
  wash.addColorStop(1, 'rgba(255,190,90,0)');
  ctx.fillStyle = wash;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r * 1.9, 0, TAU);
  ctx.fill();
  // Bright rim.
  ctx.strokeStyle = `rgba(255,240,200,${0.8 * glow})`;
  ctx.lineWidth = 3;
  ctx.shadowColor = 'rgba(255,210,120,0.9)';
  ctx.shadowBlur = 18;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r + 2, 0, TAU);
  ctx.stroke();
  ctx.shadowBlur = 0;
  // Two shock rings racing outward.
  for (const lag of [0, 0.22]) {
    const k = (t - lag) / 1.1;
    if (k <= 0 || k >= 1) continue;
    ctx.strokeStyle = `rgba(255,224,150,${0.75 * (1 - k)})`;
    ctx.lineWidth = 3 * (1 - k) + 1;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r * (1.05 + k * 1.6), 0, TAU);
    ctx.stroke();
  }
  ctx.restore();
}

/** Light-motes: bright cores with a short streak along their flight. */
function drawMotes(ctx, state, toScreen, zoom) {
  const motes = state.fb.motes;
  if (!motes.length) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  for (const m of motes) {
    if (m.t < m.delay) continue;
    const s = toScreen(m.x, m.y);
    const k = Math.min(1, (m.t - m.delay) / m.life);
    const a = Math.min(1, (m.t - m.delay) * 6) * (1 - k * 0.3);
    const tail = 0.05;
    const q = toScreen(m.x - m.vx * tail, m.y - m.vy * tail);
    ctx.strokeStyle = m.color;
    ctx.globalAlpha = a * 0.55;
    ctx.lineWidth = m.size * 1.3;
    ctx.beginPath();
    ctx.moveTo(q.x, q.y);
    ctx.lineTo(s.x, s.y);
    ctx.stroke();
    const g = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, m.size * 2.6);
    g.addColorStop(0, 'rgba(255,255,240,1)');
    g.addColorStop(0.3, m.color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = a;
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(s.x, s.y, m.size * 2.6, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

/** The lantern drinks the light: a halo around the ship while motes are arriving. */
function drawShipCatch(ctx, state, toScreen) {
  const fb = state.fb;
  const arriving = fb.motes.filter((m) => m.t > m.delay).length;
  if (!arriving && !fb.flare) return;
  const s = toScreen(state.ship.x, state.ship.y);
  const k = Math.min(1, arriving / 30) * 0.8 + (fb.flare ? 0.2 * Math.max(0, 1 - fb.flare.t / 2.5) : 0);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, 70);
  g.addColorStop(0, `rgba(255,240,190,${0.55 * k})`);
  g.addColorStop(1, 'rgba(255,200,120,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(s.x, s.y, 70, 0, TAU);
  ctx.fill();
  ctx.restore();
}

/** Heat haze around the hull when a corona is close: wavering orange arcs. */
function drawHeatHaze(ctx, state, toScreen, time) {
  const heat = state.fb.heat;
  if (heat < 0.05) return;
  const s = toScreen(state.ship.x, state.ship.y);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createRadialGradient(s.x, s.y, 10, s.x, s.y, 64);
  g.addColorStop(0, `rgba(255,140,50,${0.35 * heat})`);
  g.addColorStop(1, 'rgba(255,90,30,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(s.x, s.y, 64, 0, TAU);
  ctx.fill();
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 5; i += 1) {
    const rr = 26 + i * 8 + Math.sin(time * 5 + i) * 3;
    ctx.strokeStyle = `rgba(255,${150 + i * 15},80,${0.32 * heat * (1 - i / 6)})`;
    ctx.beginPath();
    for (let a = 0; a <= 48; a += 1) {
      const ang = (a / 48) * TAU;
      const wob = Math.sin(ang * 6 + time * 9 + i * 1.7) * 2.5 * heat;
      const x = s.x + Math.cos(ang) * (rr + wob), y = s.y + Math.sin(ang) * (rr + wob);
      if (a) ctx.lineTo(x, y);
      else ctx.moveTo(x, y);
    }
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * World-space feedback for one frame. `layer` is 'under' (beneath the ship: world flares)
 * or 'over' (above it: motes, the lantern's catch and corona haze).
 */
export function drawWorldEffects(ctx, state, toScreen, zoom, time, layer) {
  if (layer === 'under') {
    drawFlare(ctx, state, toScreen, zoom);
    return;
  }
  drawHeatHaze(ctx, state, toScreen, time);
  drawShipCatch(ctx, state, toScreen);
  drawMotes(ctx, state, toScreen, zoom);
}
