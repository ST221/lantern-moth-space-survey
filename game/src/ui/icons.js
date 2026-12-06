// Hand-drawn glyphs for each kind of find, used in the survey log, on cards and on the map.

export function drawFindIcon(ctx, find, x, y, s, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = Math.max(1.2, s * 0.12);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const r = s / 2;
  ctx.beginPath();
  switch (find) {
    case 'ice':
      for (let i = 0; i < 3; i += 1) {
        const a = (i / 3) * Math.PI;
        ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        ctx.lineTo(-Math.cos(a) * r, -Math.sin(a) * r);
      }
      ctx.stroke();
      break;
    case 'siphon':
      ctx.moveTo(0, -r);
      ctx.lineTo(0, r * 0.6);
      ctx.moveTo(-r * 0.6, 0);
      ctx.lineTo(0, r * 0.7);
      ctx.lineTo(r * 0.6, 0);
      ctx.stroke();
      break;
    case 'spores':
      for (let i = 0; i < 5; i += 1) {
        const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
        ctx.moveTo(Math.cos(a) * r * 0.6 + r * 0.25, Math.sin(a) * r * 0.6);
        ctx.arc(Math.cos(a) * r * 0.6, Math.sin(a) * r * 0.6, r * 0.25, 0, Math.PI * 2);
      }
      ctx.fill();
      break;
    case 'lattice':
      ctx.moveTo(0, -r);
      ctx.lineTo(r * 0.8, 0);
      ctx.lineTo(0, r);
      ctx.lineTo(-r * 0.8, 0);
      ctx.closePath();
      ctx.moveTo(0, -r);
      ctx.lineTo(0, r);
      ctx.stroke();
      break;
    case 'ore':
      for (let i = 0; i < 6; i += 1) {
        const a = (i / 6) * Math.PI * 2;
        ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fill();
      break;
    case 'whales':
      for (let k = -1; k <= 1; k += 1) {
        ctx.moveTo(-r, k * r * 0.55);
        ctx.quadraticCurveTo(-r * 0.5, k * r * 0.55 - r * 0.3, 0, k * r * 0.55);
        ctx.quadraticCurveTo(r * 0.5, k * r * 0.55 + r * 0.3, r, k * r * 0.55);
      }
      ctx.stroke();
      break;
    case 'wreck':
      ctx.moveTo(-r, r * 0.6);
      ctx.lineTo(-r * 0.3, -r * 0.2);
      ctx.lineTo(r * 0.1, r * 0.3);
      ctx.lineTo(r, -r * 0.7);
      ctx.moveTo(-r, r * 0.9);
      ctx.lineTo(r, r * 0.9);
      ctx.stroke();
      break;
    case 'beacon':
      ctx.arc(0, 0, r * 0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.6, 0, Math.PI * 2);
      ctx.moveTo(r, 0);
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();
      break;
    case 'lens':
      ctx.ellipse(0, 0, r, r * 0.45, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.3, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'storm':
    case 'flare':
      ctx.moveTo(r * 0.2, -r);
      ctx.lineTo(-r * 0.45, r * 0.1);
      ctx.lineTo(r * 0.1, r * 0.1);
      ctx.lineTo(-r * 0.2, r);
      ctx.lineTo(r * 0.5, -r * 0.15);
      ctx.lineTo(-r * 0.05, -r * 0.15);
      ctx.closePath();
      ctx.fill();
      break;
    case 'vault':
      ctx.moveTo(-r, r);
      ctx.lineTo(-r, -r * 0.1);
      ctx.arc(0, -r * 0.1, r, Math.PI, 0);
      ctx.lineTo(r, r);
      ctx.moveTo(-r * 0.4, r);
      ctx.lineTo(-r * 0.4, 0);
      ctx.arc(0, 0, r * 0.4, Math.PI, 0);
      ctx.lineTo(r * 0.4, r);
      ctx.stroke();
      break;
    case 'bank':
      ctx.arc(0, 0, r * 0.85, 0, Math.PI * 2);
      ctx.stroke();
      ctx.font = `700 ${Math.round(s * 0.8)}px ui-monospace, Menlo, monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('¢', 0, 1);
      break;
    default:
      ctx.arc(0, 0, r * 0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-r, 0);
      ctx.lineTo(r, 0);
      ctx.moveTo(0, -r);
      ctx.lineTo(0, r);
      ctx.stroke();
  }
  ctx.restore();
}
