export function playZoom(config, viewport) {
  const width = viewport?.width ?? (typeof window !== 'undefined' ? window.innerWidth : 0);
  const height = viewport?.height ?? (typeof window !== 'undefined' ? window.innerHeight : 0);
  const phone = height > 0 && height <= config.camera.phoneMaxHeight && width > height;
  return phone ? config.camera.phoneDefaultZoom : config.camera.defaultZoom;
}

export function createCamera(config) {
  return {
    x: 0,
    y: 0,
    zoom: playZoom(config),
    shakeX: 0,
    shakeY: 0,
    shakeTime: 0,
    mode: 'arena',
    userLock: 0,
  };
}

export function setCameraPads(camera, padTop, padBottom) {
  camera.padTop = Math.max(0, padTop);
  camera.padBottom = Math.max(0, padBottom);
}

export function visibleCenterY(camera, config) {
  const top = camera.padTop ?? 0;
  const bottom = camera.padBottom ?? 0;
  const span = Math.max(80, config.view.height - top - bottom);
  return top + span / 2;
}

export function updateCamera(camera, dt, focus, config) {
  const view = config.view;
  if (camera.userLock > 0) {
    camera.userLock -= dt;
  } else {
    const zoom = camera.zoom || config.camera.defaultZoom;
    const targetX = focus ? focus.x - view.width / (2 * zoom) : camera.x;
    const targetY = focus ? focus.y - visibleCenterY(camera, config) / zoom : camera.y;
    const lerp = camera.mode === 'shell' ? config.camera.followLerp : config.camera.returnLerp;
    const t = 1 - Math.exp(-lerp * dt);
    camera.x += (targetX - camera.x) * t;
    camera.y += (targetY - camera.y) * t;
  }

  clampCamera(camera, config);
  if (focus && camera.userLock <= 0) keepFocusVisible(camera, focus, config);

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

export function panCamera(camera, dx, dy, config) {
  camera.x -= dx / camera.zoom;
  camera.y -= dy / camera.zoom;
  camera.userLock = 2.4;
  clampCamera(camera, config);
}

export function zoomCamera(camera, nextZoom, anchor, config) {
  const prev = camera.zoom;
  const zoom = clamp(nextZoom, config.camera.minZoom, config.camera.maxZoom);
  if (anchor) {
    const worldX = camera.x + anchor.x / prev;
    const worldY = camera.y + anchor.y / prev;
    camera.zoom = zoom;
    camera.x = worldX - anchor.x / zoom;
    camera.y = worldY - anchor.y / zoom;
  } else {
    camera.zoom = zoom;
  }
  camera.userLock = 2.4;
  clampCamera(camera, config);
}

function keepFocusVisible(camera, focus, config) {
  const zoom = camera.zoom || config.camera.defaultZoom;
  const margin = 36;
  const labelLift = 118 * zoom;
  const top = (camera.padTop ?? 0) + margin + labelLift;
  const bottom = config.view.height - (camera.padBottom ?? 0) - margin;
  const screenY = (focus.y - camera.y) * zoom;
  if (screenY > bottom) camera.y = focus.y - bottom / zoom;
  else if (screenY < top) camera.y = focus.y - top / zoom;
  const screenX = (focus.x - camera.x) * zoom;
  const left = margin;
  const right = config.view.width - margin;
  if (screenX < left) camera.x = focus.x - left / zoom;
  else if (screenX > right) camera.x = focus.x - right / zoom;
}

export function clampCamera(camera, config) {
  const zoom = camera.zoom || config.camera.defaultZoom;
  const viewW = config.view.width / zoom;
  const viewH = config.view.height / zoom;
  const maxX = Math.max(0, config.world.width - viewW);
  const maxY = Math.max(0, config.world.height - viewH);
  camera.x = clamp(camera.x, 0, maxX);
  camera.y = clamp(camera.y, 0, maxY);
}

export function screenToWorld(screenX, screenY, camera) {
  return {
    x: camera.x + screenX / camera.zoom,
    y: camera.y + screenY / camera.zoom,
  };
}

export function addShake(camera, config) {
  camera.shakeTime = config.explosion.shakeSeconds;
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}
