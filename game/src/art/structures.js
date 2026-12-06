// Things built or broken in the Reach: Kestrel Waystation's turning ring and docking lights,
// and the tumbling rocks of the asteroid belts.

export function drawStation(ctx, x, y, r, time, highlight) {
  ctx.save();
  ctx.translate(x, y);
  const glow = ctx.createRadialGradient(0, 0, r * 0.3, 0, 0, r * 2.6);
  glow.addColorStop(0, 'rgba(255,200,110,0.35)');
  glow.addColorStop(1, 'rgba(255,200,110,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, r * 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.rotate(time * 0.15);
  ctx.strokeStyle = '#9aa7b4';
  ctx.lineWidth = r * 0.16;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = r * 0.06;
  ctx.strokeStyle = '#5d6975';
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * r * 0.25, Math.sin(a) * r * 0.25);
    ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    ctx.stroke();
    ctx.fillStyle = i % 2 ? '#ffd36b' : '#7fe0ff';
    ctx.beginPath();
    ctx.arc(Math.cos(a) * r, Math.sin(a) * r, r * 0.07, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#c9d2da';
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.28, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffcf6b';
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.12, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  if (highlight) {
    ctx.save();
    ctx.setLineDash([6, 6]);
    ctx.strokeStyle = 'rgba(255,211,107,0.6)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(x, y, r * 2.2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

export function drawRock(ctx, rock, x, y, r, time, danger = 0) {
  // A warning halo when the Moth is close enough for this rock to matter.
  if (danger > 0) {
    ctx.save();
    ctx.strokeStyle = `rgba(255,110,90,${0.55 * danger})`;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 5]);
    ctx.beginPath();
    ctx.arc(x, y, r * 1.35 + 4, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rock.spin * time * 0.6 + rock.seed);
  ctx.beginPath();
  const n = 8;
  for (let i = 0; i < n; i += 1) {
    const a = (i / n) * Math.PI * 2;
    const k = 0.78 + 0.22 * Math.sin(rock.seed * 0.37 + i * 2.1);
    ctx.lineTo(Math.cos(a) * r * k, Math.sin(a) * r * k);
  }
  ctx.closePath();
  // Lit from one side, so it reads as a solid lump against the nebula.
  const shade = ctx.createRadialGradient(-r * 0.4, -r * 0.4, r * 0.1, 0, 0, r * 1.1);
  shade.addColorStop(0, '#b3a08a');
  shade.addColorStop(0.55, '#6e6054');
  shade.addColorStop(1, '#2e2722');
  ctx.fillStyle = shade;
  ctx.shadowColor = 'rgba(0,0,0,0.6)';
  ctx.shadowBlur = r * 0.5;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(230,205,170,0.75)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  // Two craters.
  ctx.fillStyle = 'rgba(30,24,20,0.45)';
  ctx.beginPath();
  ctx.arc(r * 0.25, r * 0.15, r * 0.2, 0, Math.PI * 2);
  ctx.arc(-r * 0.3, r * 0.35, r * 0.12, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** A fuel depot: a squat tank hub with three spheres, a docking ring and a slow amber beacon. */
export function drawDepot(ctx, depot, x, y, r, time, fueling = false) {
  const full = Math.min(1, depot.stock / 80);
  ctx.save();
  ctx.translate(x, y);
  const glow = ctx.createRadialGradient(0, 0, r * 0.3, 0, 0, r * 3.2);
  glow.addColorStop(0, `rgba(255,190,90,${fueling ? 0.5 : 0.28})`);
  glow.addColorStop(1, 'rgba(255,190,90,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, r * 3.2, 0, Math.PI * 2);
  ctx.fill();
  // Docking ring, turning.
  ctx.strokeStyle = 'rgba(255,207,107,0.55)';
  ctx.lineWidth = Math.max(1, r * 0.08);
  ctx.setLineDash([r * 0.35, r * 0.25]);
  ctx.lineDashOffset = -time * r * 0.6;
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.75, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.rotate(time * 0.15);
  // Struts and three tanks; each tank's fill shows the depot's stock.
  for (let i = 0; i < 3; i += 1) {
    const a = (i / 3) * Math.PI * 2;
    const tx = Math.cos(a) * r * 0.95, ty = Math.sin(a) * r * 0.95;
    ctx.strokeStyle = '#8796a6';
    ctx.lineWidth = Math.max(1, r * 0.12);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(tx, ty);
    ctx.stroke();
    const tr = r * 0.5;
    const shade = ctx.createRadialGradient(tx - tr * 0.4, ty - tr * 0.4, tr * 0.1, tx, ty, tr);
    shade.addColorStop(0, '#f2e6cf');
    shade.addColorStop(1, '#6d5a3c');
    ctx.fillStyle = shade;
    ctx.beginPath();
    ctx.arc(tx, ty, tr, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = `rgba(255,190,80,${0.35 + 0.5 * full})`;
    ctx.beginPath();
    ctx.arc(tx, ty, tr * 0.5 * Math.max(0.15, full), 0, Math.PI * 2);
    ctx.fill();
  }
  // Hub with a blinking beacon.
  ctx.fillStyle = '#2b3542';
  ctx.strokeStyle = '#c9d6e2';
  ctx.lineWidth = Math.max(1, r * 0.07);
  ctx.beginPath();
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * Math.PI * 2;
    ctx.lineTo(Math.cos(a) * r * 0.42, Math.sin(a) * r * 0.42);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  const blink = Math.sin(time * 3) > 0.3 ? 1 : 0.25;
  ctx.fillStyle = `rgba(255,207,107,${blink})`;
  ctx.shadowColor = '#ffcf6b';
  ctx.shadowBlur = r * 0.6 * blink;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.16, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}
