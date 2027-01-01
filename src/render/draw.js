export function drawSky(ctx, config) {
  const g = ctx.createLinearGradient(0, 0, 0, config.world.height);
  g.addColorStop(0, config.render.skyTop);
  g.addColorStop(1, config.render.skyBottom);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, config.world.width, config.world.height);

  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.beginPath();
  ctx.ellipse(220, 90, 70, 18, 0, 0, Math.PI * 2);
  ctx.ellipse(980, 70, 90, 20, 0, 0, Math.PI * 2);
  ctx.fill();
}

export function drawTank(ctx, tank, config, active) {
  if (!tank.alive) return;
  const body = tank.id === 'player' ? config.render.player : config.render.enemy;
  const dark = tank.id === 'player' ? config.render.playerDark : config.render.enemyDark;
  const w = config.tank.width;
  const h = config.tank.height;

  ctx.save();
  ctx.translate(tank.x, tank.y);

  if (active) {
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, config.tank.height * 0.55, config.tank.width * 0.62, 6, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.fillStyle = '#1a1d27';
  roundRect(ctx, -w / 2, h / 2 - 5, w, 8, 3);
  ctx.fill();
  ctx.fillStyle = dark;
  for (const wx of [-12, 0, 12]) {
    ctx.beginPath();
    ctx.arc(wx, h / 2 - 1, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = body;
  roundRect(ctx, -w / 2, -h / 2 + 1, w, h - 1, 4);
  ctx.fill();
  ctx.strokeStyle = dark;
  ctx.lineWidth = 2;
  roundRect(ctx, -w / 2, -h / 2 + 1, w, h - 1, 4);
  ctx.stroke();

  ctx.fillStyle = dark;
  roundRect(ctx, -10, -h / 2 - 8, 20, 11, 3);
  ctx.fill();

  const rad = (tank.angleDeg * Math.PI) / 180;
  ctx.strokeStyle = config.render.barrel;
  ctx.lineWidth = config.tank.barrelWidth;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, -config.tank.height * 0.35);
  ctx.lineTo(Math.cos(rad) * config.tank.barrelLength, -config.tank.height * 0.35 - Math.sin(rad) * config.tank.barrelLength);
  ctx.stroke();

  ctx.restore();
}

export function drawHint(ctx, points, config) {
  if (!points.length) return;
  ctx.fillStyle = config.render.hint;
  let acc = 0;
  let last = points[0];
  dot(ctx, last.x, last.y, config.hint.dotRadius);
  for (let i = 1; i < points.length; i += 1) {
    const p = points[i];
    acc += Math.hypot(p.x - last.x, p.y - last.y);
    if (acc >= config.hint.dotSpacingPx) {
      dot(ctx, p.x, p.y, config.hint.dotRadius);
      acc = 0;
    }
    last = p;
  }
}

export function drawShell(ctx, shell, config) {
  if (!shell) return;
  ctx.fillStyle = config.render.shell;
  ctx.beginPath();
  ctx.arc(shell.x, shell.y, 4, 0, Math.PI * 2);
  ctx.fill();
}

export function drawParticles(ctx, particles) {
  for (const p of particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

export function drawDamageNumbers(ctx, numbers) {
  ctx.font = 'bold 18px Trebuchet MS, sans-serif';
  ctx.textAlign = 'center';
  for (const n of numbers) {
    ctx.globalAlpha = Math.max(0, n.life / n.maxLife);
    ctx.fillStyle = '#fff4d6';
    ctx.fillText(n.text, n.x, n.y);
  }
  ctx.globalAlpha = 1;
}

export function drawWind(ctx, wind, config) {
  const x = config.world.width / 2;
  const y = 28;
  ctx.fillStyle = config.render.hudText;
  ctx.font = 'bold 14px Trebuchet MS, sans-serif';
  ctx.textAlign = 'center';
  const label = wind === 0 ? 'WIND  0' : `WIND  ${wind > 0 ? '→' : '←'} ${Math.abs(wind).toFixed(1)}`;
  ctx.fillText(label, x, y);
}

function dot(ctx, x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
