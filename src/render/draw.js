export function drawSky(ctx, config, time = 0) {
  const { width, height } = config.view;
  const g = ctx.createLinearGradient(0, 0, 0, height);
  g.addColorStop(0, config.render.skyTop);
  g.addColorStop(0.55, config.render.skyMid);
  g.addColorStop(1, config.render.skyBottom);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, width, height);

  const sunX = width * 0.81;
  const sunY = 168;
  ctx.fillStyle = config.render.sunGlow;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 78, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = config.render.sun;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 46, 0, Math.PI * 2);
  ctx.fill();

  drawClouds(ctx, config, time);
  drawRidge(ctx, config.render.mountainFar, height * 0.52, 70, 0.012, 0);
  drawRidge(ctx, config.render.duneMid, height * 0.60, 42, 0.018, 1.7);
}

export function drawTank(ctx, tank, config, active, camera = null) {
  if (!tank.alive) {
    drawGrave(ctx, tank, config);
    return;
  }
  const body = tank.side === 'player' ? config.render.player : config.render.enemy;
  const dark = tank.side === 'player' ? config.render.playerDark : config.render.enemyDark;
  const light = tank.side === 'player' ? config.render.playerLight : config.render.enemyLight;
  const w = config.tank.width + 10;
  const h = config.tank.height + 6;
  const face = tank.facing ?? (tank.id === 'player' ? 1 : -1);
  const scale = config.render.tankScale ?? 2;

  ctx.save();
  ctx.translate(tank.x, tank.y);
  ctx.scale(face * scale, scale);

  ctx.fillStyle = config.render.tread;
  roundRect(ctx, -w / 2, h / 2 - 8, w, 12, 5);
  ctx.fill();
  strokeOutline(ctx, config);
  const spin = tank.treadPhase ?? 0;
  ctx.fillStyle = '#3a3548';
  for (let i = 0; i < 4; i += 1) {
    const wx = -w / 2 + 10 + i * 12 + (spin % 6);
    ctx.beginPath();
    ctx.arc(Math.min(wx, w / 2 - 8), h / 2 - 2, 4.2, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = body;
  roundRect(ctx, -w / 2 + 2, -h / 2 + 2, w - 4, h - 6, 6);
  ctx.fill();
  ctx.strokeStyle = config.render.outline;
  ctx.lineWidth = 3.5;
  ctx.stroke();
  ctx.fillStyle = light;
  roundRect(ctx, -w / 2 + 6, -h / 2 + 4, w - 16, 5, 3);
  ctx.fill();

  ctx.fillStyle = dark;
  ctx.beginPath();
  ctx.ellipse(0, -h / 2 + 2, 13, 9, 0, Math.PI, 0);
  ctx.fill();
  strokeOutline(ctx, config);

  ctx.restore();

  const rad = (tank.angleDeg * Math.PI) / 180;
  ctx.save();
  ctx.translate(tank.x, tank.y - 4 * scale);
  ctx.rotate(-rad);
  ctx.scale(scale, scale);
  ctx.fillStyle = config.render.barrel;
  roundRect(ctx, 0, -4, config.tank.barrelLength + 6, 8, 3);
  ctx.fill();
  strokeOutline(ctx, config);
  ctx.restore();

  if (active) {
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(tank.x, tank.y + h * 0.55 * scale, w * 0.55 * scale, 5 * scale, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  drawTankHud(ctx, tank, config, camera);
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

export function drawAimArrow(ctx, tank, pointer, config) {
  if (!tank || !pointer) return;
  ctx.save();
  ctx.strokeStyle = 'rgba(255,244,214,0.9)';
  ctx.fillStyle = 'rgba(255,244,214,0.9)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(tank.x, tank.y);
  ctx.lineTo(pointer.x, pointer.y);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(pointer.x, pointer.y, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawShell(ctx, shell, config) {
  if (!shell) return;
  const path = shell.path ?? [];
  ctx.save();
  for (let i = Math.max(0, path.length - 8); i < path.length; i += 1) {
    const p = path[i];
    ctx.globalAlpha = (i / path.length) * 0.7;
    ctx.fillStyle = config.render.shellGlow;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = config.render.shellGlow;
  ctx.beginPath();
  ctx.arc(shell.x, shell.y, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = config.render.shell;
  ctx.beginPath();
  ctx.arc(shell.x, shell.y, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawMuzzle(ctx, flash, config) {
  if (!flash || flash.life <= 0) return;
  ctx.save();
  ctx.globalAlpha = Math.max(0, flash.life / config.explosion.muzzleSeconds);
  ctx.fillStyle = config.render.flash;
  ctx.beginPath();
  ctx.arc(flash.x, flash.y, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawFx(ctx, fx, config) {
  for (const item of fx ?? []) {
    const t = 1 - item.life / item.maxLife;
    ctx.save();
    ctx.globalAlpha = Math.max(0, item.life / item.maxLife);
    if (item.kind === 'flash') {
      ctx.fillStyle = config.render.flash;
      ctx.beginPath();
      ctx.arc(item.x, item.y, 18 + t * 16, 0, Math.PI * 2);
      ctx.fill();
    } else if (item.kind === 'ring') {
      ctx.strokeStyle = '#ffe08a';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(item.x, item.y, 10 + t * 42, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }
}

export function drawParticles(ctx, particles, config) {
  for (const p of particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.kind === 'smoke' ? config.render.smoke : p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

export function drawDamageNumbers(ctx, numbers) {
  ctx.font = '700 20px "Russo One", Trebuchet MS, sans-serif';
  ctx.textAlign = 'center';
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#1d1b2e';
  for (const n of numbers) {
    ctx.globalAlpha = Math.max(0, n.life / n.maxLife);
    ctx.strokeText(n.text, n.x, n.y);
    ctx.fillStyle = '#fff4d6';
    ctx.fillText(n.text, n.x, n.y);
  }
  ctx.globalAlpha = 1;
}

function drawTankHud(ctx, tank, config, camera) {
  const w = 54;
  const x = tank.x - w / 2;
  let y = tank.y - 42 * (config.render.tankScale ?? 2);
  if (camera) {
    const zoom = camera.zoom || 1;
    const minY = camera.y + ((camera.padTop ?? 0) + 58) / zoom;
    if (y < minY) y = minY;
  }
  ctx.fillStyle = 'rgba(16,18,32,0.75)';
  roundRect(ctx, x, y, w, 8, 4);
  ctx.fill();
  ctx.fillStyle = tank.side === 'player' ? config.render.hpPlayer : config.render.hpEnemy;
  roundRect(ctx, x, y, w * Math.max(0, tank.hp / tank.maxHp), 8, 4);
  ctx.fill();
  ctx.font = '700 11px Trebuchet MS, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f4efe6';
  ctx.fillText(`${tank.name ?? (tank.side === 'player' ? 'YOU' : 'FOE')} ${Math.round(tank.hp)}`, tank.x, y - 4);
  if (tank.speech) {
    const alpha = Math.max(0, tank.speech.life / tank.speech.maxLife);
    ctx.globalAlpha = alpha;
    ctx.font = '700 13px Trebuchet MS, sans-serif';
    const label = tank.speech.text;
    const width = Math.max(54, label.length * 8);
    ctx.fillStyle = 'rgba(255,244,214,0.95)';
    roundRect(ctx, tank.x - width / 2, y - 50, width, 20, 8);
    ctx.fill();
    ctx.fillStyle = '#1d1b2e';
    ctx.fillText(label, tank.x, y - 36);
    ctx.globalAlpha = 1;
  }
}

function drawGrave(ctx, tank, config) {
  const x = tank.x;
  const y = tank.y + 10;
  ctx.fillStyle = '#8d93a3';
  ctx.beginPath();
  ctx.moveTo(x - 12, y);
  ctx.lineTo(x - 12, y - 22);
  ctx.quadraticCurveTo(x, y - 34, x + 12, y - 22);
  ctx.lineTo(x + 12, y);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = config.render.outline;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#1d1b2e';
  ctx.fillRect(x - 2, y - 24, 4, 12);
  ctx.fillRect(x - 6, y - 20, 12, 4);
  ctx.font = '700 11px Trebuchet MS, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f4efe6';
  ctx.fillText(tank.name ?? 'RIP', x, y - 38);
}

function drawClouds(ctx, config, time) {
  ctx.fillStyle = config.render.cloud;
  const drift = (time * 12) % (config.view.width + 160);
  for (const cloud of [[180, 78, 1], [520, 54, 0.8], [860, 96, 1.1]]) {
    const x = ((cloud[0] + drift) % (config.world.width + 180)) - 80;
    ctx.beginPath();
    ctx.ellipse(x, cloud[1], 46 * cloud[2], 16 * cloud[2], 0, 0, Math.PI * 2);
    ctx.ellipse(x + 28, cloud[1] + 4, 30 * cloud[2], 12 * cloud[2], 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawRidge(ctx, color, base, amp, freq, phase) {
  ctx.fillStyle = color;
  ctx.beginPath();
  const width = 1280;
  const height = 720;
  ctx.moveTo(0, height);
  for (let x = 0; x <= width; x += 16) {
    const y = base + Math.sin(x * freq + phase) * amp + Math.sin(x * freq * 2.2 + phase) * amp * 0.35;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(width, height);
  ctx.closePath();
  ctx.fill();
}

export function drawObjects(ctx, objects, config) {
  for (const obj of objects ?? []) {
    if (!obj.alive) continue;
    ctx.save();
    ctx.translate(obj.x, obj.y);
    if (obj.kind === 'barrel') drawBarrel(ctx, obj, config);
    else if (obj.kind === 'mine') drawMine(ctx, obj, config);
    else if (obj.kind === 'crate') drawCrate(ctx, obj, config);
    else if (obj.kind === 'tree') drawTree(ctx, obj, config);
    else if (obj.kind === 'rock') drawRock(ctx, obj, config);
    else if (obj.kind === 'sign') drawSign(ctx, obj, config);
    else if (obj.kind === 'car') drawCar(ctx, obj, config);
    ctx.restore();
  }
}

export function drawPlanes(ctx, wave, config) {
  if (!wave) return;
  for (const plane of wave.planes) {
    if (!plane.alive) continue;
    ctx.save();
    ctx.translate(plane.x, plane.y);
    ctx.scale(Math.sign(plane.vx) || 1, 1);
    ctx.fillStyle = plane.kind === 'bomber' ? '#6b4a2a' : '#d9dde8';
    ctx.beginPath();
    ctx.ellipse(0, 0, plane.kind === 'bomber' ? 26 : 18, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = config.render.outline;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = plane.kind === 'bomber' ? '#c4513a' : '#2ec4b6';
    ctx.fillRect(-6, -3, 10, 5);
    ctx.beginPath();
    ctx.moveTo(-4, 0);
    ctx.lineTo(-16, -10);
    ctx.lineTo(8, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  for (const bomb of wave.bombs) {
    if (!bomb.alive) continue;
    ctx.fillStyle = '#2a2438';
    ctx.beginPath();
    ctx.ellipse(bomb.x, bomb.y, 5, 8, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawBarrel(ctx, obj, config) {
  ctx.fillStyle = '#c0392b';
  roundRect(ctx, -10, -14, 20, 26, 4);
  ctx.fill();
  strokeOutline(ctx, config);
  ctx.fillStyle = '#f4d35e';
  ctx.fillRect(-10, -4, 20, 4);
  ctx.fillStyle = '#7a1f18';
  ctx.fillRect(-10, 6, 20, 3);
}

function drawMine(ctx, obj, config) {
  ctx.fillStyle = obj.armed ? '#3a3548' : '#5c5670';
  ctx.beginPath();
  ctx.arc(0, 2, obj.radius, 0, Math.PI * 2);
  ctx.fill();
  strokeOutline(ctx, config);
  ctx.fillStyle = obj.ticking ? '#e63946' : '#f4d35e';
  ctx.beginPath();
  ctx.arc(0, 2, 3, 0, Math.PI * 2);
  ctx.fill();
}

function drawCrate(ctx, obj, config) {
  if (obj.chute) {
    ctx.strokeStyle = '#f4efe6';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-8, -obj.radius);
    ctx.lineTo(-16, -28);
    ctx.moveTo(8, -obj.radius);
    ctx.lineTo(16, -28);
    ctx.stroke();
    ctx.fillStyle = '#f0a15a';
    ctx.beginPath();
    ctx.ellipse(0, -30, 18, 8, 0, Math.PI, 0);
    ctx.fill();
    strokeOutline(ctx, config);
  }
  const color = obj.crateKind === 'health' ? '#3ddc84' : obj.crateKind === 'coin' ? '#f4d35e' : '#7eefe4';
  ctx.fillStyle = color;
  roundRect(ctx, -12, -12, 24, 22, 3);
  ctx.fill();
  strokeOutline(ctx, config);
  ctx.fillStyle = '#1d1b2e';
  ctx.font = '700 10px Trebuchet MS, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(obj.crateKind === 'health' ? '+' : obj.crateKind === 'coin' ? '$' : 'W', 0, 4);
}

function drawTree(ctx, obj, config) {
  ctx.fillStyle = '#5c3018';
  ctx.fillRect(-3, -2, 6, 16);
  ctx.fillStyle = '#2f7d4a';
  ctx.beginPath();
  ctx.arc(0, -10, 14, 0, Math.PI * 2);
  ctx.fill();
  strokeOutline(ctx, config);
}

function drawRock(ctx, obj, config) {
  ctx.fillStyle = config.render.rock;
  ctx.beginPath();
  ctx.moveTo(-14, 8);
  ctx.lineTo(-8, -8);
  ctx.lineTo(6, -12);
  ctx.lineTo(15, 4);
  ctx.lineTo(4, 10);
  ctx.closePath();
  ctx.fill();
  strokeOutline(ctx, config);
}

function drawSign(ctx, obj, config) {
  ctx.fillStyle = '#5c3018';
  ctx.fillRect(-2, -2, 4, 16);
  ctx.fillStyle = '#f4d35e';
  roundRect(ctx, -12, -16, 24, 14, 2);
  ctx.fill();
  strokeOutline(ctx, config);
}

function drawCar(ctx, obj, config) {
  ctx.fillStyle = '#8d93a3';
  roundRect(ctx, -18, -6, 36, 12, 3);
  ctx.fill();
  strokeOutline(ctx, config);
  ctx.fillStyle = '#4d5362';
  ctx.fillRect(-8, -14, 16, 8);
  ctx.fillStyle = '#1a1724';
  ctx.beginPath();
  ctx.arc(-10, 7, 4, 0, Math.PI * 2);
  ctx.arc(10, 7, 4, 0, Math.PI * 2);
  ctx.fill();
}

export function drawWater(ctx, config, waterY, time = 0) {
  const { width, height } = config.world;
  const bottom = height + 480;
  const g = ctx.createLinearGradient(0, waterY, 0, bottom);
  g.addColorStop(0, config.render.water);
  g.addColorStop(1, config.render.waterDeep);
  ctx.fillStyle = g;
  ctx.fillRect(-80, waterY, width + 160, bottom - waterY);

  ctx.strokeStyle = config.render.waterFoam;
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let x = 0; x <= width; x += 12) {
    const y = waterY + Math.sin(x * 0.04 + time * 2.2) * 3;
    if (x === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
}

function strokeOutline(ctx, config) {
  ctx.strokeStyle = config.render.outline;
  ctx.lineWidth = config.render.outlineWidth;
  ctx.stroke();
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
