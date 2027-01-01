import { GAME_CONFIG } from './config/gameConfig.js';
import { createLoop } from './core/loop.js';
import { randomSeedString, seedFromSearch } from './core/rng.js';
import { States } from './core/stateMachine.js';
import { createGame } from './game/game.js';
import { createInput } from './input/controls.js';
import { createHud } from './ui/hud.js';
import { createTerrainView } from './render/terrainView.js';
import {
  drawAimArrow,
  drawDamageNumbers,
  drawFx,
  drawHint,
  drawMuzzle,
  drawObjects,
  drawParticles,
  drawPlanes,
  drawShell,
  drawSky,
  drawTank,
  drawWater,
} from './render/draw.js';

const config = GAME_CONFIG;
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const hudRoot = document.getElementById('hud');
const hud = createHud(hudRoot);
const input = createInput(canvas);
const view = {
  width: config.view.width,
  height: config.view.height,
  config,
  camera: null,
  playerTank: null,
  playerTurn: false,
};

let seed = seedFromSearch(window.location.search, randomSeedString());
if (!new URLSearchParams(window.location.search).get('seed')) {
  const url = new URL(window.location.href);
  url.searchParams.set('seed', seed);
  window.history.replaceState({}, '', url);
}

let game = createGame({ seed, config });
const terrainView = createTerrainView(config);
let confirmQueued = false;
const coachSteps = [
  { text: 'Move ◀▶', anchor: 'move' },
  { text: 'Aim with ANGLE − / +', anchor: 'aim' },
  { text: 'Set POWER − / +, then FIRE', anchor: 'fire' },
];
let coachIndex = Number(localStorage.getItem('dps-coach') ?? '0');

input.attach(() => view);
input.consumeConfirm = () => {
  if (!confirmQueued) return false;
  confirmQueued = false;
  input.keys.delete('Space');
  input.keys.delete('Enter');
  return true;
};
input.held = hud.held;

window.addEventListener('keydown', (ev) => {
  if (ev.code === 'Space' || ev.code === 'Enter') confirmQueued = true;
});

hud.onOverlay(() => {
  if (game.machine.state === States.MENU || game.machine.state === States.MATCH_END) {
    seed = seedFromSearch(window.location.search, seed);
    game = createGame({ seed, config });
    game.difficulty = hud.getDifficulty();
    game.startMatch();
    hud.hideOverlay();
    maybeCoach();
  } else if (game.machine.state === States.ROUND_END) {
    game.nextAfterRound();
    if (game.machine.state === States.MATCH_END) showMatchOverlay();
    else hud.hideOverlay();
  }
});

hud.onCoach(() => {
  coachIndex += 1;
  if (coachIndex >= coachSteps.length) {
    localStorage.setItem('dps-coach', 'done');
    hud.hideCoach();
  } else {
    hud.showCoach(coachSteps[coachIndex].text, coachSteps[coachIndex].anchor);
  }
});

hud.onWeaponMenu(() => game.toggleWeaponMenu());
hud.onWeaponPick((id) => game.selectWeapon(id));
hud.onFuse((value) => game.setFuse(value));

hud.onFullscreen(() => {
  const root = document.documentElement;
  if (!document.fullscreenElement) root.requestFullscreen?.();
  else document.exitFullscreen?.();
});

document.getElementById('ios-tip-x')?.addEventListener('click', () => {
  localStorage.setItem('dps-ios-tip', '1');
  hud.showIosTip(false);
});

hud.showOverlay('DPS', 'Move, aim, fire. Best of 3.', 'PLAY', seed);
maybeIosTip();

function maybeCoach() {
  if (localStorage.getItem('dps-coach') === 'done') return;
  coachIndex = 0;
  hud.showCoach(coachSteps[0].text, coachSteps[0].anchor);
}

function maybeIosTip() {
  const iOS = /iPad|iPhone|iPod/.test(navigator.userAgent);
  const standalone = window.navigator.standalone === true || window.matchMedia('(display-mode: fullscreen)').matches;
  if (iOS && !standalone && localStorage.getItem('dps-ios-tip') !== '1') hud.showIosTip(true);
}

function viewportSize() {
  const vv = window.visualViewport;
  return {
    width: Math.round(vv?.width ?? window.innerWidth),
    height: Math.round(vv?.height ?? window.innerHeight),
  };
}

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, config.render.maxDpr);
  const { width: vw, height: vh } = viewportSize();
  const cssW = Math.max(1, vw);
  const cssH = Math.max(1, vh);
  canvas.style.width = `${cssW}px`;
  canvas.style.height = `${cssH}px`;
  canvas.width = Math.max(1, Math.round(cssW * dpr));
  canvas.height = Math.max(1, Math.round(cssH * dpr));
  view.cssW = cssW;
  view.cssH = cssH;
  view.dpr = dpr;
}

window.addEventListener('resize', resize);
window.addEventListener('orientationchange', resize);
window.visualViewport?.addEventListener('resize', resize);
window.visualViewport?.addEventListener('scroll', resize);
resize();

function update(dt) {
  view.camera = game.camera;
  view.playerTank = game.tanks?.player ?? null;
  view.playerTurn = game.activeId === 'player'
    && (game.machine.state === States.MOVE || game.machine.state === States.AIM);
  input.held = hud.held;
  if (hud.held.has('fire')) {
    if (game.machine.state === States.MOVE) game.confirm();
    else game.fire();
    hud.held.delete('fire');
  }
  game.handleTaps(input.consumeTaps());
  updateCameraPads();
  const beforeX = game.tanks?.player?.x;
  const beforeFuel = game.tanks?.player?.fuel;
  game.update(dt, input);
  maybeDismissCoach(beforeX, beforeFuel);
  syncCoach();

  if (game.machine.state === States.ROUND_END) {
    const win = game.roundWinner === 'player';
    const draw = game.roundWinner === 'draw';
    hud.showOverlay(
      draw ? 'DRAW' : win ? 'ROUND WON' : 'ROUND LOST',
      `Score ${game.score.player} – ${game.score.ai}`,
      'CONTINUE',
    );
  }
  if (game.machine.state === States.MATCH_END) showMatchOverlay();
}

function updateCameraPads() {
  if (!game.camera) return;
  const canvasRect = canvas.getBoundingClientRect();
  const scale = Math.max(canvasRect.width / config.view.width, canvasRect.height / config.view.height);
  const oy = (canvasRect.height - config.view.height * scale) / 2;
  const hud = document.querySelector('.hud-top')?.getBoundingClientRect();
  const controls = document.querySelector('.controls');
  const controlsRect = controls && !controls.classList.contains('hidden')
    ? controls.getBoundingClientRect()
    : null;
  const hudBottom = hud ? hud.bottom - canvasRect.top : 0;
  const controlsTop = controlsRect ? controlsRect.top - canvasRect.top : canvasRect.height;
  const padTop = (hudBottom - oy) / scale;
  const padBottom = config.view.height - (controlsTop - oy) / scale;
  game.camera.padTop = Math.max(0, padTop + 8);
  game.camera.padBottom = Math.max(0, padBottom + 18);
}

function maybeDismissCoach(beforeX, beforeFuel) {
  if (localStorage.getItem('dps-coach') === 'done') return;
  const tank = game.tanks?.player;
  const moved = tank && beforeX != null && (tank.x !== beforeX || tank.fuel < beforeFuel);
  const shot = game.machine.state === States.FIRING || game.machine.state === States.RESOLVE;
  if (moved || shot) {
    localStorage.setItem('dps-coach', 'done');
    hud.hideCoach();
  }
}

function syncCoach() {
  if (localStorage.getItem('dps-coach') === 'done') {
    hud.hideCoach();
    return;
  }
  const playerTurn = game.activeId === 'player'
    && (game.machine.state === States.MOVE || game.machine.state === States.AIM);
  const overlayUp = game.machine.state === States.MENU
    || game.machine.state === States.ROUND_END
    || game.machine.state === States.MATCH_END;
  if (!playerTurn || overlayUp) {
    hud.hideCoach();
    return;
  }
  const step = coachSteps[coachIndex] ?? coachSteps[0];
  hud.showCoach(step.text, step.anchor);
}

function showMatchOverlay() {
  const win = game.matchWinner === 'player';
  hud.showOverlay(
    win ? 'VICTORY' : 'DEFEAT',
    `Match ${game.score.player} – ${game.score.ai}`,
    'PLAY AGAIN',
    game.seed,
  );
}

function render() {
  const scale = Math.max(canvas.width / config.view.width, canvas.height / config.view.height);
  const ox = (canvas.width - config.view.width * scale) / 2;
  const oy = (canvas.height - config.view.height * scale) / 2;
  ctx.setTransform(scale, 0, 0, scale, ox, oy);
  ctx.imageSmoothingEnabled = true;

  drawSky(ctx, config, game.clock ?? 0);
  if (game.mask) {
    terrainView.rebuild(game.mask);
    ctx.save();
    ctx.translate(game.camera.shakeX, game.camera.shakeY);
    ctx.scale(game.camera.zoom, game.camera.zoom);
    ctx.translate(-game.camera.x, -game.camera.y);
    drawWater(ctx, config, game.waterY ?? config.water.levelY, game.clock ?? 0);
    ctx.drawImage(terrainView.canvas, 0, 0);
    drawObjects(ctx, game.objects, config);
    drawPlanes(ctx, game.wave, config);
    if (game.units) {
      const showActive = !game.machine.is(States.MENU, States.ROUND_END, States.MATCH_END);
      const active = game.activeTank();
      for (const tank of game.units) {
        drawTank(ctx, tank, config, showActive && tank === active, game.camera);
      }
    }
    if (game.machine.state === States.AIM || game.machine.state === States.MOVE) {
      drawHint(ctx, game.hint, config);
    }
    if (game.aimArrow && game.tanks) drawAimArrow(ctx, game.tanks.player, game.aimArrow, config);
    for (const shell of game.shells ?? []) drawShell(ctx, shell, config);
    if (game.target) {
      ctx.strokeStyle = '#fff4d6';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(game.target.x, game.target.y, 16, 0, Math.PI * 2);
      ctx.stroke();
    }
    drawMuzzle(ctx, game.muzzle, config);
    drawFx(ctx, game.fx, config);
    drawParticles(ctx, game.particles, config);
    drawDamageNumbers(ctx, game.damageNumbers);
    ctx.restore();
  }

  hud.sync(game);
}

const loop = createLoop({ update, render, config });
loop.start();
