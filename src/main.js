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
  drawParticles,
  drawShell,
  drawSky,
  drawTank,
} from './render/draw.js';

const config = GAME_CONFIG;
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const hudRoot = document.getElementById('hud');
const hud = createHud(hudRoot);
const input = createInput(canvas);
const view = { width: config.world.width, height: config.world.height };

let seed = seedFromSearch(window.location.search, randomSeedString());
if (!new URLSearchParams(window.location.search).get('seed')) {
  const url = new URL(window.location.href);
  url.searchParams.set('seed', seed);
  window.history.replaceState({}, '', url);
}

let game = createGame({ seed, config });
const terrainView = createTerrainView(config);
let confirmQueued = false;
const coachSteps = ['Move ◀▶', 'Aim with ANGLE − / +', 'Set POWER − / +, then FIRE'];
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
    hud.showCoach(coachSteps[coachIndex]);
  }
});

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
  hud.showCoach(coachSteps[0]);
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
  const safeX = 0;
  const scale = Math.min(vw / config.world.width, vh / config.world.height);
  const cssW = Math.max(1, Math.floor(config.world.width * scale));
  const cssH = Math.max(1, Math.floor(config.world.height * scale));
  canvas.style.width = `${cssW}px`;
  canvas.style.height = `${cssH}px`;
  canvas.width = Math.max(1, Math.round(cssW * dpr));
  canvas.height = Math.max(1, Math.round(cssH * dpr));
  view.cssW = cssW;
  view.cssH = cssH;
  view.dpr = dpr;
  void safeX;
}

window.addEventListener('resize', resize);
window.addEventListener('orientationchange', resize);
window.visualViewport?.addEventListener('resize', resize);
window.visualViewport?.addEventListener('scroll', resize);
resize();

function update(dt) {
  input.held = hud.held;
  if (hud.held.has('fire')) {
    if (game.machine.state === States.MOVE) game.confirm();
    else game.fire();
    hud.held.delete('fire');
  }
  game.handleTaps(input.consumeTaps());
  game.update(dt, input);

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
  const sx = canvas.width / config.world.width;
  const sy = canvas.height / config.world.height;
  ctx.setTransform(sx, 0, 0, sy, 0, 0);
  ctx.imageSmoothingEnabled = true;

  drawSky(ctx, config, game.clock ?? 0);
  if (game.mask) {
    terrainView.rebuild(game.mask);
    ctx.save();
    ctx.translate(game.camera.shakeX, game.camera.shakeY);
    ctx.drawImage(terrainView.canvas, 0, 0);
    if (game.tanks) {
      const showActive = !game.machine.is(States.MENU, States.ROUND_END, States.MATCH_END);
      drawTank(ctx, game.tanks.player, config, showActive && game.activeId === 'player');
      drawTank(ctx, game.tanks.ai, config, showActive && game.activeId === 'ai');
    }
    if (game.machine.state === States.AIM || game.machine.state === States.MOVE) {
      drawHint(ctx, game.hint, config);
    }
    if (game.aimArrow && game.tanks) drawAimArrow(ctx, game.tanks.player, game.aimArrow, config);
    drawShell(ctx, game.projectile, config);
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
