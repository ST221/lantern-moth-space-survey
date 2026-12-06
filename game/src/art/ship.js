// The Lantern Moth, drawn by hand in canvas paths: swept moth-wing vanes with eye-spots,
// an ivory hull, feathered antenna masts and the amber scan-lantern at the nose. Twin engine
// plumes flicker when it burns and its wake trails behind as it drifts.

/**
 * Draw the fading wake as a ribbon: a soft glow under a bright core, hot (burning) stretches
 * amber and coasting stretches cool blue, wider where the Moth was moving faster. It never
 * thins below a couple of screen px, so the curve of a drift reads in any flight picture.
 */
export function drawTrail(ctx, trail, toScreen, zoom) {
  if (trail.length < 2) return;
  const last = trail[trail.length - 1].t;
  ctx.save();
  ctx.lineCap = 'round';
  for (const pass of ['glow', 'core']) {
    if (pass === 'glow') ctx.globalCompositeOperation = 'lighter';
    else ctx.globalCompositeOperation = 'source-over';
    for (let i = 1; i < trail.length; i += 1) {
      const a = trail[i - 1], b = trail[i];
      const alpha = Math.max(0, 1 - (last - b.t) / 3.2);
      if (alpha <= 0) continue;
      const dt = Math.max(1e-3, b.t - a.t);
      const pace = Math.min(1, Math.hypot(b.x - a.x, b.y - a.y) / dt / 420);
      const p = toScreen(a.x, a.y), q = toScreen(b.x, b.y);
      const core = Math.max(2, (b.hot ? 6 : 3.5) * (0.7 + 0.6 * pace) * zoom) * (0.35 + alpha * 0.65);
      if (pass === 'glow') {
        ctx.strokeStyle = b.hot ? `rgba(255,150,70,${alpha * 0.22})` : `rgba(110,190,255,${alpha * 0.14})`;
        ctx.lineWidth = core * 3.2;
      } else {
        ctx.strokeStyle = b.hot ? `rgba(255,200,120,${alpha * 0.85})` : `rgba(130,205,255,${alpha * 0.55})`;
        ctx.lineWidth = core;
      }
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(q.x, q.y);
      ctx.stroke();
    }
  }
  ctx.restore();
}

export function drawParticles(ctx, particles, toScreen, zoom) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const p of particles) {
    const s = toScreen(p.x, p.y);
    const t = p.life / p.max;
    if (p.kind === 'flame') {
      const size = (2 + 6 * t) * zoom;
      ctx.fillStyle = t > 0.6 ? `rgba(255,240,200,${t})` : `rgba(255,${Math.floor(120 + 100 * t)},60,${t * 0.8})`;
      ctx.beginPath();
      ctx.arc(s.x, s.y, size, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === 'retro') {
      ctx.fillStyle = `rgba(170,220,255,${t * 0.6})`;
      ctx.beginPath();
      ctx.arc(s.x, s.y, (2 + 4 * (1 - t)) * zoom, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === 'flash') {
      const r = (10 + 50 * (1 - t)) * zoom;
      const g = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, r);
      g.addColorStop(0, `rgba(255,250,230,${t})`);
      g.addColorStop(0.4, `rgba(255,150,80,${0.6 * t})`);
      g.addColorStop(1, 'rgba(255,80,40,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(s.x, s.y, r, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Spark: a hot streak along its flight.
      const len = 0.045;
      ctx.strokeStyle = t > 0.5 ? `rgba(255,245,210,${t})` : `rgba(255,${Math.floor(140 + 160 * t)},70,${t})`;
      ctx.lineWidth = 2 * zoom;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(s.x, s.y);
      ctx.lineTo(s.x - p.vx * len * zoom, s.y - p.vy * len * zoom);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function wing(ctx, side) {
  ctx.beginPath();
  ctx.moveTo(6, 3 * side);
  ctx.bezierCurveTo(2, 18 * side, -4, 30 * side, -10, 31 * side);
  ctx.bezierCurveTo(-16, 31 * side, -22, 24 * side, -20, 16 * side);
  ctx.bezierCurveTo(-24, 14 * side, -26, 8 * side, -16, 5 * side);
  ctx.closePath();
}

/** Draw the ship at screen (x, y), rotated to `angle`, at `scale` (1 = 44 px nose to tail). */
function hullPath(ctx) {
  ctx.beginPath();
  ctx.moveTo(24, 0);
  ctx.bezierCurveTo(18, -6, 0, -7, -18, -4);
  ctx.lineTo(-18, 4);
  ctx.bezierCurveTo(0, 7, 18, 6, 24, 0);
}

export function drawShip(ctx, ship, x, y, scale, time) {
  // Soft drop shadow, cast down-right as if lit by the console's key light.
  ctx.save();
  ctx.translate(x + 6 * scale, y + 9 * scale);
  ctx.rotate(ship.angle);
  ctx.scale(scale, scale);
  ctx.fillStyle = 'rgba(0,0,0,0.42)';
  ctx.shadowColor = 'rgba(0,0,0,0.6)';
  ctx.shadowBlur = 12 * scale;
  for (const side of [-1, 1]) {
    wing(ctx, side);
    ctx.fill();
  }
  hullPath(ctx);
  ctx.fill();
  ctx.restore();

  // Key light from the upper left of the screen, expressed in the ship's own frame.
  const la = Math.atan2(-0.8, -0.6) - ship.angle;
  const lx = Math.cos(la), ly = Math.sin(la);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ship.angle);
  ctx.scale(scale, scale);
  // Engine plumes: longer and wider the faster the Moth is going, with a soft outer flame.
  if (ship.thrusting) {
    const pace = Math.min(1, Math.hypot(ship.vx, ship.vy) / 450);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const side of [-1, 1]) {
      const flick = 1 + 0.25 * Math.sin(time * 60 + side * 2) + 0.15 * Math.sin(time * 37);
      const len = (52 + 88 * pace) * flick, half = 7 + 4 * pace;
      const outer = ctx.createLinearGradient(-20, 0, -20 - len * 1.5, 0);
      outer.addColorStop(0, 'rgba(255,170,90,0.45)');
      outer.addColorStop(1, 'rgba(255,80,40,0)');
      ctx.fillStyle = outer;
      ctx.beginPath();
      ctx.moveTo(-18, 6 * side - half * 0.9);
      ctx.quadraticCurveTo(-20 - len * 0.5, 6 * side - half * 1.6, -20 - len * 1.5, 6 * side);
      ctx.quadraticCurveTo(-20 - len * 0.5, 6 * side + half * 1.6, -18, 6 * side + half * 0.9);
      ctx.fill();
      const g = ctx.createLinearGradient(-20, 0, -20 - len, 0);
      g.addColorStop(0, 'rgba(255,255,240,0.95)');
      g.addColorStop(0.25, 'rgba(255,200,110,0.85)');
      g.addColorStop(1, 'rgba(255,90,40,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(-18, 6 * side - 4.5);
      ctx.quadraticCurveTo(-20 - len * 0.4, 6 * side - half, -20 - len, 6 * side);
      ctx.quadraticCurveTo(-20 - len * 0.4, 6 * side + half, -18, 6 * side + 4.5);
      ctx.fill();
    }
    const br = 42 + 22 * pace;
    const bloom = ctx.createRadialGradient(-26, 0, 0, -26, 0, br);
    bloom.addColorStop(0, 'rgba(255,210,130,0.75)');
    bloom.addColorStop(1, 'rgba(255,150,80,0)');
    ctx.fillStyle = bloom;
    ctx.fillRect(-26 - br, -br, br * 2, br * 2);
    ctx.restore();
  }
  // Silhouette halo so the ship reads against any sky.
  ctx.shadowColor = 'rgba(140,220,255,0.55)';
  ctx.shadowBlur = 14;
  // Wings.
  for (const side of [-1, 1]) {
    wing(ctx, side);
    const facing = 0.5 + 0.5 * (ly * side);
    const g = ctx.createRadialGradient(-6 + lx * 10, 16 * side + ly * 10, 2, -8, 18 * side, 26);
    g.addColorStop(0, facing > 0.5 ? '#5ea9c2' : '#3d7d93');
    g.addColorStop(0.55, facing > 0.5 ? '#2d6176' : '#21495a');
    g.addColorStop(1, '#10222e');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.shadowBlur = 0;
    // Sheen along the wing's leading edge.
    ctx.save();
    ctx.clip();
    ctx.strokeStyle = `rgba(220,248,255,${0.12 + 0.3 * facing})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(5, 4 * side);
    ctx.bezierCurveTo(2, 17 * side, -4, 28 * side, -10, 29 * side);
    ctx.stroke();
    ctx.restore();
    wing(ctx, side);
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = '#8fe3ff';
    ctx.stroke();
    // Eye-spot.
    ctx.fillStyle = '#f0b44a';
    ctx.beginPath();
    ctx.arc(-11, 20 * side, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1a1020';
    ctx.beginPath();
    ctx.arc(-11, 20 * side, 2, 0, Math.PI * 2);
    ctx.fill();
    // Vein lines.
    ctx.strokeStyle = 'rgba(143,227,255,0.45)';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(2, 5 * side);
    ctx.lineTo(-9, 28 * side);
    ctx.moveTo(-4, 5 * side);
    ctx.lineTo(-18, 18 * side);
    ctx.stroke();
  }
  // Engine nacelles.
  for (const side of [-1, 1]) {
    const metal = ctx.createLinearGradient(0, 6 * side - 3, 0, 6 * side + 3);
    metal.addColorStop(0, '#9aa8b6');
    metal.addColorStop(0.5, '#5a6a78');
    metal.addColorStop(1, '#2c3540');
    ctx.fillStyle = metal;
    ctx.fillRect(-21, 6 * side - 3, 9, 6);
    ctx.fillStyle = ship.thrusting ? '#fff1c0' : '#6fb8ff';
    ctx.fillRect(-22, 6 * side - 2, 2, 4);
    ctx.fillStyle = '#5a6a78';
  }
  // Hull.
  hullPath(ctx);
  const hull = ctx.createLinearGradient(lx * 7, ly * 7, -lx * 7, -ly * 7);
  hull.addColorStop(0, '#fffaf0');
  hull.addColorStop(0.45, '#d9d3c4');
  hull.addColorStop(1, '#6f6a5e');
  ctx.fillStyle = hull;
  ctx.fill();
  ctx.strokeStyle = '#3d3a33';
  ctx.lineWidth = 1;
  ctx.stroke();
  // Cockpit stripe.
  ctx.fillStyle = '#1c3b4f';
  ctx.fillRect(4, -2, 10, 4);
  // Antenna masts.
  ctx.strokeStyle = '#d9cfb8';
  ctx.lineWidth = 1.2;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(20, 2 * side);
    ctx.quadraticCurveTo(32, 4 * side, 36, 12 * side);
    ctx.stroke();
    for (let k = 0; k < 3; k += 1) {
      const t = 0.45 + k * 0.2;
      const ax = 20 + (36 - 20) * t, ay = (2 + (12 - 2) * t * t) * side;
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(ax - 3, ay + 3 * side);
      ctx.stroke();
    }
  }
  // The lantern.
  const pulse = 0.75 + 0.25 * Math.sin(time * 4);
  ctx.globalCompositeOperation = 'lighter';
  const lamp = ctx.createRadialGradient(24, 0, 0, 24, 0, 16);
  lamp.addColorStop(0, `rgba(255,230,150,${pulse})`);
  lamp.addColorStop(1, 'rgba(255,170,60,0)');
  ctx.fillStyle = lamp;
  ctx.beginPath();
  ctx.arc(24, 0, 16, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = '#fff3c4';
  ctx.beginPath();
  ctx.arc(24, 0, 3, 0, Math.PI * 2);
  ctx.fill();
  if (ship.hitFlash > 0) {
    // Struck: the hull's outline flares hot red.
    const k = Math.min(1, ship.hitFlash / 0.4);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.shadowColor = 'rgba(255,60,40,1)';
    ctx.shadowBlur = 16;
    ctx.strokeStyle = `rgba(255,110,80,${0.9 * k})`;
    ctx.lineWidth = 2.5;
    for (const side of [-1, 1]) {
      wing(ctx, side);
      ctx.stroke();
    }
    hullPath(ctx);
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

/** A tiny arrowhead of the ship for maps. */
export function drawShipIcon(ctx, x, y, angle, size, color = '#ffe9a8') {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(size, 0);
  ctx.lineTo(-size * 0.4, size * 0.85);
  ctx.lineTo(-size * 0.1, 0);
  ctx.lineTo(-size * 0.4, -size * 0.85);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}
