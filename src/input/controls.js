import { panCamera, screenToWorld, zoomCamera } from '../render/camera.js';

/**
 * Keyboard, mouse, and touch. Pointer positions are converted into world space
 * through the current camera so aim, pan, and pinch stay aligned after zoom.
 */
export function createInput(canvas) {
  const keys = new Set();
  const pointers = new Map();
  const pointer = {
    down: false,
    dragging: false,
    id: null,
    x: 0,
    y: 0,
    startX: 0,
    startY: 0,
    mode: 'aim',
  };
  const taps = [];
  let pinchDist = 0;

  function viewPoint(ev, view) {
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

  function worldFromEvent(ev, view) {
    const screen = viewPoint(ev, view);
    if (!view.camera) return screen;
    return screenToWorld(screen.x, screen.y, view.camera);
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
    const screen = viewPoint(ev, view);
    const world = view.camera ? screenToWorld(screen.x, screen.y, view.camera) : screen;
    pointers.set(ev.pointerId ?? 1, screen);
    pointer.down = true;
    pointer.dragging = false;
    pointer.id = ev.pointerId ?? 1;
    pointer.x = world.x;
    pointer.y = world.y;
    pointer.startX = world.x;
    pointer.startY = world.y;
    pointer.screenX = screen.x;
    pointer.screenY = screen.y;
    pointer.lastScreenX = screen.x;
    pointer.lastScreenY = screen.y;
    const tank = view.playerTank;
    const nearTank = tank && Math.hypot(world.x - tank.x, world.y - tank.y) < 56;
    pointer.mode = nearTank && view.playerTurn ? 'aim' : 'pan';
    canvas.setPointerCapture?.(ev.pointerId);
    ev.preventDefault();
  }

  function onPointerMove(ev, view) {
    const screen = viewPoint(ev, view);
    if (pointers.has(ev.pointerId ?? 1)) pointers.set(ev.pointerId ?? 1, screen);

    if (pointers.size >= 2 && view.camera) {
      const pts = [...pointers.values()];
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      const mid = { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 };
      if (pinchDist > 0) {
        const next = view.camera.zoom * (dist / pinchDist);
        zoomCamera(view.camera, next, mid, view.config);
      }
      pinchDist = dist;
      pointer.mode = 'pan';
      ev.preventDefault();
      return;
    }

    if (!pointer.down) return;
    const world = view.camera ? screenToWorld(screen.x, screen.y, view.camera) : screen;
    pointer.x = world.x;
    pointer.y = world.y;
    const drag = Math.hypot(screen.x - pointer.screenX, screen.y - pointer.screenY);
    if (drag > (view.config?.camera.panDragPx ?? 8)) pointer.dragging = true;

    if (pointer.mode === 'pan' && pointer.dragging && view.camera) {
      panCamera(
        view.camera,
        screen.x - pointer.lastScreenX,
        screen.y - pointer.lastScreenY,
        view.config,
      );
    }
    pointer.lastScreenX = screen.x;
    pointer.lastScreenY = screen.y;
    ev.preventDefault();
  }

  function onPointerUp(ev, view) {
    pointers.delete(ev.pointerId ?? 1);
    if (pointers.size < 2) pinchDist = 0;
    const world = worldFromEvent(ev, view);
    pointer.x = world.x;
    pointer.y = world.y;
    if (pointer.down && !pointer.dragging) {
      taps.push({ x: world.x, y: world.y });
    }
    pointer.down = false;
    pointer.dragging = false;
    ev.preventDefault();
  }

  function onWheel(ev, view) {
    if (!view.camera) return;
    const screen = viewPoint(ev, view);
    const dir = ev.deltaY > 0 ? -1 : 1;
    zoomCamera(
      view.camera,
      view.camera.zoom + dir * view.config.camera.wheelZoomStep,
      screen,
      view.config,
    );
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
      canvas.addEventListener('wheel', (ev) => onWheel(ev, getView()), { passive: false });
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
