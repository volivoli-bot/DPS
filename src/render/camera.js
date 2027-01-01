export function createCamera(config) {
  return {
    x: 0,
    y: 0,
    shakeX: 0,
    shakeY: 0,
    shakeTime: 0,
    mode: 'arena',
  };
}

export function updateCamera(camera, dt, focus, config) {
  const targetX = focus ? focus.x - config.world.width / 2 : 0;
  const targetY = focus ? focus.y - config.world.height / 2 : 0;
  const lerp = camera.mode === 'shell' ? config.camera.followLerp : config.camera.returnLerp;
  const t = 1 - Math.exp(-lerp * dt);
  camera.x += (clamp(targetX, 0, 0) - camera.x) * t;
  camera.y += (clamp(targetY, 0, 0) - camera.y) * t;

  if (camera.shakeTime > 0) {
    camera.shakeTime -= dt;
    const mag = config.explosion.shakePx * (camera.shakeTime / config.explosion.shakeSeconds);
    camera.shakeX = (Math.random() * 2 - 1) * mag;
    camera.shakeY = (Math.random() * 2 - 1) * mag;
  } else {
    camera.shakeX = 0;
    camera.shakeY = 0;
  }
}

export function addShake(camera, config) {
  camera.shakeTime = config.explosion.shakeSeconds;
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}
