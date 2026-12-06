// Engine exhaust, retro puffs and hull sparks: short-lived particles spawned by the simulation
// so a burn leaves a visible plume and the same seed leaves the same plume.

export function spawnExhaust(state, random, retro) {
  const s = state.ship;
  const back = s.angle + Math.PI;
  const count = retro ? 1 : 3;
  for (let i = 0; i < count; i += 1) {
    const spread = random.range(-0.28, 0.28);
    const dir = retro ? s.angle + random.range(-0.5, 0.5) : back + spread;
    const speed = retro ? random.range(60, 120) : random.range(160, 280);
    const off = retro ? 14 : 18;
    state.particles.push({
      x: s.x + Math.cos(retro ? s.angle : back) * off + random.range(-3, 3),
      y: s.y + Math.sin(retro ? s.angle : back) * off + random.range(-3, 3),
      vx: s.vx * 0.6 + Math.cos(dir) * speed,
      vy: s.vy * 0.6 + Math.sin(dir) * speed,
      life: random.range(0.35, 0.75), max: 0.75,
      kind: retro ? 'retro' : 'flame',
    });
  }
}

/** An impact: a white-hot flash and a burst of sparks thrown off the hull. */
export function spawnSparks(state, random) {
  const s = state.ship;
  state.particles.push({ x: s.x, y: s.y, vx: s.vx * 0.3, vy: s.vy * 0.3, life: 0.35, max: 0.35, kind: 'flash' });
  for (let i = 0; i < 30; i += 1) {
    const a = random() * Math.PI * 2, v = random.range(140, 460);
    state.particles.push({ x: s.x, y: s.y, vx: s.vx * 0.4 + Math.cos(a) * v, vy: s.vy * 0.4 + Math.sin(a) * v, life: random.range(0.35, 0.9), max: 0.9, kind: 'spark' });
  }
}

export function stepParticles(state, dt) {
  const list = state.particles;
  for (let i = list.length - 1; i >= 0; i -= 1) {
    const p = list[i];
    p.life -= dt;
    if (p.life <= 0) {
      list.splice(i, 1);
      continue;
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.96;
    p.vy *= 0.96;
  }
  if (list.length > 600) list.splice(0, list.length - 600);
}
