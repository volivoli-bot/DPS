/**
 * Keyboard, mouse, and touch. Pointer positions are converted into world space
 * by the caller using the current canvas transform.
 */
export function createInput(canvas) {
  const keys = new Set();
  const pointer = {
    down: false,
    dragging: false,
    id: null,
    x: 0,
    y: 0,
    startX: 0,
    startY: 0,
  };
  const taps = [];

  function worldFromEvent(ev, view) {
    const rect = canvas.getBoundingClientRect();
    const src = ev.touches ? ev.touches[0] || ev.changedTouches[0] : ev;
    const cssX = src.clientX - rect.left;
    const cssY = src.clientY - rect.top;
    const scale = Math.max(rect.width / view.width, rect.height / view.height);
    const ox = (rect.width - view.width * scale) / 2;
    const oy = (rect.height - view.height * scale) / 2;
    return {
      x: (cssX - ox) / scale,
      y: (cssY - oy) / scale,
    };
  }

  function onKeyDown(ev) {
    keys.add(ev.code);
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(ev.code)) {
      ev.preventDefault();
    }
  }
  function onKeyUp(ev) {
    keys.delete(ev.code);
  }

  function onPointerDown(ev, view) {
    const p = worldFromEvent(ev, view);
    pointer.down = true;
    pointer.dragging = false;
    pointer.id = ev.pointerId ?? 1;
    pointer.x = p.x;
    pointer.y = p.y;
    pointer.startX = p.x;
    pointer.startY = p.y;
    canvas.setPointerCapture?.(ev.pointerId);
    ev.preventDefault();
  }

  function onPointerMove(ev, view) {
    if (!pointer.down) return;
    const p = worldFromEvent(ev, view);
    pointer.x = p.x;
    pointer.y = p.y;
    if (Math.hypot(pointer.x - pointer.startX, pointer.y - pointer.startY) > 6) {
      pointer.dragging = true;
    }
    ev.preventDefault();
  }

  function onPointerUp(ev, view) {
    const p = worldFromEvent(ev, view);
    pointer.x = p.x;
    pointer.y = p.y;
    if (pointer.down && !pointer.dragging) {
      taps.push({ x: p.x, y: p.y });
    }
    pointer.down = false;
    pointer.dragging = false;
    ev.preventDefault();
  }

  return {
    keys,
    pointer,
    attach(getView) {
      window.addEventListener('keydown', onKeyDown);
      window.addEventListener('keyup', onKeyUp);
      canvas.addEventListener('pointerdown', (ev) => onPointerDown(ev, getView()));
      canvas.addEventListener('pointermove', (ev) => onPointerMove(ev, getView()));
      canvas.addEventListener('pointerup', (ev) => onPointerUp(ev, getView()));
      canvas.addEventListener('pointercancel', (ev) => onPointerUp(ev, getView()));
      canvas.addEventListener('contextmenu', (ev) => ev.preventDefault());
    },
    consumeTaps() {
      return taps.splice(0, taps.length);
    },
    axis() {
      let x = 0;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) x -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) x += 1;
      return x;
    },
    aimAxis() {
      let angle = 0;
      let power = 0;
      if (keys.has('ArrowUp')) angle += 1;
      if (keys.has('ArrowDown')) angle -= 1;
      if (keys.has('KeyW') || keys.has('PageUp')) power += 1;
      if (keys.has('KeyS') || keys.has('PageDown')) power -= 1;
      return { angle, power };
    },
    pressed(code) {
      return keys.has(code);
    },
  };
}

export function aimFromDrag(tank, pointer, config) {
  // Drag from the tank: direction is the aim angle, length is power.
  const dx = pointer.x - tank.x;
  const dy = tank.y - pointer.y;
  let angle = (Math.atan2(dy, dx) * 180) / Math.PI;
  if (angle < 0) angle += 360;
  if (angle > 180) angle = angle >= 270 ? 0 : 180;
  const dist = Math.hypot(dx, pointer.y - tank.y);
  const power = (dist / config.aim.dragFullPowerPx) * config.aim.maxPower;
  return {
    angleDeg: clamp(angle, config.aim.minAngleDeg, config.aim.maxAngleDeg),
    power: clamp(power, config.aim.minPower, config.aim.maxPower),
    dx,
    dy: pointer.y - tank.y,
  };
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}
