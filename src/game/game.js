import { GAME_CONFIG } from '../config/gameConfig.js';
import { createEventBus } from '../core/events.js';
import { createRng } from '../core/rng.js';
import {
  States,
  createStateMachine,
  shouldOpenShop,
  shouldSpawnWave,
} from '../core/stateMachine.js';
import { createTank, resetTankTurn, tryMoveTank, clampAim } from '../entities/tank.js';
import { spawnProjectile, stepLiveProjectile } from '../entities/projectile.js';
import { generateTerrain, canMoveTo } from '../terrain/generate.js';
import { settleTank, fallDamage } from '../terrain/settle.js';
import { applyExplosionDamage, applyFallDamage } from './damage.js';
import { createWallet, awardShotCoins } from './economy.js';
import { createWorldCollision } from '../physics/collision.js';
import {
  hintPath,
  muzzlePosition,
  simulateTrajectory,
} from '../physics/trajectory.js';
import { chooseMove, chooseShot } from '../ai/shooter.js';
import { aimFromDrag } from '../input/controls.js';
import { addShake, createCamera, updateCamera } from '../render/camera.js';

export function createGame({ seed, config = GAME_CONFIG, events = createEventBus() }) {
  const machine = createStateMachine(events, States.MENU);

  const game = {
    config,
    events,
    machine,
    seed,
    rng: createRng(seed),
    round: 1,
    score: { player: 0, ai: 0 },
    completedTurns: 0,
    activeId: 'player',
    tanks: null,
    mask: null,
    wind: 0,
    projectile: null,
    hint: [],
    particles: [],
    damageNumbers: [],
    camera: createCamera(config),
    wallets: { player: createWallet(config), ai: createWallet(config) },
    difficulty: config.ai.difficulty,
    fx: [],
    muzzle: null,
    aimArrow: null,
    clock: 0,
    timerLeft: 0,
    phaseTime: 0,
    banner: '',
    lastImpact: null,
    roundWinner: null,
    matchWinner: null,
    shopOpen: false,
    pendingWave: false,

    activeTank() {
      return game.tanks[game.activeId];
    },

    startMatch() {
      game.round = 1;
      game.score = { player: 0, ai: 0 };
      game.matchWinner = null;
      game.wallets = { player: createWallet(config), ai: createWallet(config) };
      beginRound();
    },

    /** Build the round-1 world so the menu can draw terrain and tanks. */
    previewWorld() {
      prepareWorld();
    },

    nextAfterRound() {
      if (game.score.player >= config.match.roundsToWin || game.score.ai >= config.match.roundsToWin) {
        game.matchWinner = game.score.player > game.score.ai ? 'player' : 'ai';
        machine.go(States.MATCH_END);
        return;
      }
      game.round += 1;
      beginRound();
    },

    confirm() {
      if (machine.is(States.MOVE) && game.activeId === 'player') {
        machine.go(States.AIM);
        game.phaseTime = 0;
        fireActive();
      } else if (machine.is(States.AIM) && game.activeId === 'player') {
        fireActive();
      }
    },

    fire() {
      if (machine.is(States.AIM) && game.activeId === 'player') fireActive();
    },

    skipMove() {
      if (machine.is(States.MOVE) && game.activeId === 'player') {
        machine.go(States.AIM);
        game.phaseTime = 0;
      }
    },

    handleTaps(taps) {
      for (const tap of taps) {
        if (machine.is(States.MOVE) && tap.y > config.world.height * 0.7) {
          // bottom taps are handled by HUD buttons
        }
      }
    },

    update(dt, input) {
      game.phaseTime += dt;
      game.clock += dt;
      updateCamera(game.camera, dt, game.projectile, config);
      stepParticles(dt);
      stepNumbers(dt);
      stepFx(dt);

      if (machine.is(States.MENU, States.ROUND_END, States.MATCH_END)) return;

      if (machine.is(States.ROUND_START)) {
        if (game.phaseTime > 0.8) enterTurnBegin();
        return;
      }

      if (machine.is(States.SHOP)) {
        // M2: shop UI. Opening costs no action; M1 continues immediately.
        game.shopOpen = false;
        machine.go(States.MOVE);
        game.phaseTime = 0;
        return;
      }

      if (machine.is(States.MOVE, States.AIM) && game.activeId === 'player') {
        tickPlayerTimer(dt);
        if (machine.is(States.MOVE)) updatePlayerMove(dt, input);
        if (machine.is(States.MOVE, States.AIM)) updatePlayerAim(dt, input);
        refreshHint();
        return;
      }

      if (machine.is(States.MOVE, States.AIM) && game.activeId === 'ai') {
        updateAiTurn(dt);
        refreshHint();
        return;
      }

      if (machine.is(States.FIRING)) {
        updateFiring(dt);
        return;
      }

      if (machine.is(States.RESOLVE)) {
        if (game.phaseTime > 0.7) finishResolve();
        return;
      }

      if (machine.is(States.WAVE)) {
        // M2: spawn planes. Hook kept so turn order stays stable.
        game.pendingWave = false;
        afterWave();
      }
    },
  };

  function beginRound() {
    if (machine.state !== States.ROUND_START) {
      if (machine.state === States.MENU) machine.go(States.ROUND_START);
      else if (machine.state === States.ROUND_END) machine.go(States.ROUND_START);
      else if (machine.state === States.MATCH_END) machine.go(States.ROUND_START);
    }
    prepareWorld();
    events.emit('roundStart', { round: game.round });
  }

  function prepareWorld() {
    game.rng = createRng(`${game.seed}:r${game.round}`);
    const generated = generateTerrain(game.rng, config);
    game.mask = generated.mask;
    game.tanks = {
      player: createTank({
        id: 'player',
        x: config.terrain.playerSpawnX,
        mask: game.mask,
        config,
        angleDeg: config.aim.defaultPlayerAngleDeg,
      }),
      ai: createTank({
        id: 'ai',
        x: config.terrain.aiSpawnX,
        mask: game.mask,
        config,
        angleDeg: config.aim.defaultAiAngleDeg,
      }),
    };
    settleTank(game.tanks.player, game.mask, config);
    settleTank(game.tanks.ai, game.mask, config);
    game.completedTurns = 0;
    game.activeId = game.round % 2 === 1 ? 'player' : 'ai';
    game.projectile = null;
    game.hint = [];
    game.particles = [];
    game.damageNumbers = [];
    game.roundWinner = null;
    game.banner = `ROUND ${game.round}`;
    game.phaseTime = 0;
    game.camera.mode = 'arena';
  }

  function enterTurnBegin() {
    if (machine.state === States.ROUND_START) machine.go(States.TURN_BEGIN);
    else if (machine.state === States.WAVE) machine.go(States.TURN_BEGIN);
    else if (machine.state === States.RESOLVE) machine.go(States.TURN_BEGIN);

    const tank = game.activeTank();
    resetTankTurn(tank, config);
    tank.power = config.aim.defaultPower;
    rollWind();
    game.timerLeft = game.activeId === 'player' ? config.turn.timerSeconds : 0;
    game.phaseTime = 0;
    game.banner = game.activeId === 'player' ? 'YOUR TURN' : 'ENEMY TURN';
    game.shopOpen = false;

    if (shouldOpenShop(config, game.activeId)) {
      machine.go(States.SHOP);
      game.shopOpen = true;
      events.emit('shop', { wallet: game.wallets.player });
    } else {
      machine.go(States.MOVE);
    }
    events.emit('turnBegin', { activeId: game.activeId });
  }

  function rollWind() {
    if (!config.wind.enabled || config.wind.max <= 0) {
      game.wind = 0;
      return;
    }
    const mag = game.rng.range(config.wind.min, config.wind.max);
    game.wind = game.rng.next() < 0.5 ? -mag : mag;
  }

  function updatePlayerMove(dt, input) {
    let dir = input.axis();
    if (input.held?.has('left')) dir -= 1;
    if (input.held?.has('right')) dir += 1;
    dir = Math.max(-1, Math.min(1, dir));
    tryMoveTank(game.tanks.player, dir, dt, game.mask, config, canMoveTo);
    if (input.consumeConfirm?.()) game.confirm();
  }

  function updatePlayerAim(dt, input) {
    const tank = game.tanks.player;
    const aimKeys = input.aimAxis?.() ?? { angle: 0, power: 0 };
    tank.angleDeg += aimKeys.angle * config.input.keyAngleSpeed * dt;
    tank.power += aimKeys.power * config.input.keyPowerSpeed * dt;
    if (input.held?.has('angle-up')) tank.angleDeg += config.input.keyAngleSpeed * dt;
    if (input.held?.has('angle-down')) tank.angleDeg -= config.input.keyAngleSpeed * dt;
    if (input.held?.has('power-up')) tank.power += config.input.keyPowerSpeed * dt;
    if (input.held?.has('power-down')) tank.power -= config.input.keyPowerSpeed * dt;
    if (input.pointer.dragging) {
      const aim = aimFromDrag(tank, input.pointer, config);
      tank.angleDeg = aim.angleDeg;
      tank.power = aim.power;
      game.aimArrow = { x: input.pointer.x, y: input.pointer.y };
    } else {
      game.aimArrow = null;
    }
    clampAim(tank, config);
    if (input.consumeConfirm?.()) game.fire();
  }

  function tickPlayerTimer(dt) {
    if (config.turn.timerSeconds <= 0) return;
    game.timerLeft -= dt;
    if (game.timerLeft <= 0) {
      game.timerLeft = 0;
      if (machine.is(States.MOVE)) machine.go(States.AIM);
      fireActive();
    }
  }

  function updateAiTurn(dt) {
    const tank = game.tanks.ai;
    if (machine.is(States.MOVE)) {
      if (game.phaseTime < config.ai.thinkDelaySeconds) return;
      if (!tank._moved) {
        const dx = chooseMove(tank, game.mask, config, game.rng, canMoveTo);
        const dir = Math.sign(dx);
        let left = Math.abs(dx);
        while (left > 0) {
          const used = tryMoveTank(tank, dir, 2 / config.tank.moveSpeed, game.mask, config, canMoveTo);
          if (!used) break;
          left -= used;
        }
        tank._moved = true;
      }
      const shot = chooseShot({
        shooter: tank,
        tanks: [game.tanks.player, game.tanks.ai],
        mask: game.mask,
        wind: game.wind,
        config,
        rng: game.rng,
        difficulty: game.difficulty,
      });
      tank._shot = shot;
      tank.angleDeg = shot.angleDeg;
      tank.power = shot.power;
      machine.go(States.AIM);
      game.phaseTime = 0;
      return;
    }

    if (machine.is(States.AIM) && game.phaseTime >= config.ai.aimPreviewSeconds) {
      fireActive();
    }
  }

  function fireActive() {
    if (!machine.is(States.AIM)) return;
    const tank = game.activeTank();
    clampAim(tank, config);
    game.projectile = spawnProjectile(tank, config);
    game.muzzle = {
      x: game.projectile.x,
      y: game.projectile.y,
      life: config.explosion.muzzleSeconds,
    };
    game.hint = [];
    game.aimArrow = null;
    game.camera.mode = 'shell';
    machine.go(States.FIRING);
    game.phaseTime = 0;
    events.emit('fire', { ownerId: tank.id });
  }

  function updateFiring(dt) {
    const shell = game.projectile;
    if (!shell) return;
    const collision = createWorldCollision({
      mask: game.mask,
      tanks: [game.tanks.player, game.tanks.ai],
      ownerId: shell.ownerId,
      config,
      armed: shell.armed,
    });
    const hit = stepLiveProjectile(shell, dt, game.wind, collision, config);
    if (hit) resolveImpact(hit);
  }

  function resolveImpact(hit) {
    machine.go(States.RESOLVE);
    game.phaseTime = 0;
    game.camera.mode = 'arena';
    game.lastImpact = hit;
    const weapon = config.weapon.standard;

    if (hit.type === 'terrain' || hit.type === 'tank') {
      game.mask.carveCircle(hit.x, hit.y, weapon.craterRadius);
      if (config.terrain.collapseColumns) game.mask.collapseColumns();
      spawnExplosion(hit.x, hit.y);
      addShake(game.camera, config);
      game.fx.push(
        { kind: 'flash', x: hit.x, y: hit.y, life: config.explosion.flashSeconds, maxLife: config.explosion.flashSeconds },
        { kind: 'ring', x: hit.x, y: hit.y, life: config.explosion.ringSeconds, maxLife: config.explosion.ringSeconds },
      );
      const results = applyExplosionDamage(
        [game.tanks.player, game.tanks.ai],
        hit,
        weapon,
        config,
      );
      for (const r of results) {
        if (r.damage > 0) {
          const tank = game.tanks[r.id];
          game.damageNumbers.push({
            x: tank.x,
            y: tank.y - 24,
            text: `-${Math.round(r.damage)}`,
            life: 0.9,
            maxLife: 0.9,
          });
        }
      }
      const dealt = results.find((r) => r.id !== game.activeId)?.damage ?? 0;
      const directHit = hit.type === 'tank' && hit.tankId !== game.activeId;
      game.wallets[game.activeId] = awardShotCoins(
        game.wallets[game.activeId],
        { damage: dealt, directHit },
        config,
      );
    }

    for (const tank of [game.tanks.player, game.tanks.ai]) {
      const settled = settleTank(tank, game.mask, config);
      if (settled.offMap) {
        tank.alive = false;
        tank.hp = 0;
      } else if (settled.fell > 0) {
        const dmg = applyFallDamage(tank, settled.fell, config, fallDamage);
        if (dmg > 0) {
          game.damageNumbers.push({
            x: tank.x,
            y: tank.y - 24,
            text: `-${Math.round(dmg)}`,
            life: 0.9,
            maxLife: 0.9,
          });
        }
      }
    }

    events.emit('resolve', { hit });
  }

  function finishResolve() {
    game.projectile = null;
    game.completedTurns += 1;
    const deadPlayer = !game.tanks.player.alive;
    const deadAi = !game.tanks.ai.alive;
    if (deadPlayer || deadAi) {
      endRound(deadAi && !deadPlayer ? 'player' : deadPlayer && !deadAi ? 'ai' : 'draw');
      return;
    }

    game.pendingWave = shouldSpawnWave(config, game.completedTurns);
    if (game.pendingWave) {
      machine.go(States.WAVE);
      events.emit('wave', { turn: game.completedTurns });
      return;
    }
    switchTurn();
  }

  function afterWave() {
    const deadPlayer = !game.tanks.player.alive;
    const deadAi = !game.tanks.ai.alive;
    if (deadPlayer || deadAi) {
      endRound(deadAi && !deadPlayer ? 'player' : 'ai');
      return;
    }
    switchTurn();
  }

  function switchTurn() {
    game.activeId = game.activeId === 'player' ? 'ai' : 'player';
    if (game.tanks.ai) game.tanks.ai._moved = false;
    enterTurnBeginFromResolve();
  }

  function enterTurnBeginFromResolve() {
    // RESOLVE/WAVE already validated; enterTurnBegin expects those states.
    enterTurnBegin();
  }

  function endRound(winner) {
    game.roundWinner = winner;
    if (winner === 'player') game.score.player += 1;
    if (winner === 'ai') game.score.ai += 1;
    machine.go(States.ROUND_END);
    events.emit('roundEnd', { winner, score: game.score });
  }

  function refreshHint() {
    if (!machine.is(States.AIM, States.MOVE) || game.activeId !== 'player') {
      game.hint = [];
      return;
    }
    const tank = game.activeTank();
    const origin = muzzlePosition(tank, tank.angleDeg, config);
    const collision = createWorldCollision({
      mask: game.mask,
      tanks: [game.tanks.player, game.tanks.ai],
      ownerId: tank.id,
      config,
      armed: { ready: false },
    });
    const sim = simulateTrajectory({
      origin,
      angleDeg: tank.angleDeg,
      power: tank.power,
      wind: game.wind,
      config,
      collision,
      ignoreWind: config.hint.ignoreWind,
    });
    game.hint = hintPath(sim, config);
  }

  function spawnExplosion(x, y) {
    const n = config.explosion.particleCount;
    for (let i = 0; i < n; i += 1) {
      const a = (Math.PI * 2 * i) / n + game.rng.range(-0.2, 0.2);
      const sp = config.explosion.particleSpeed * game.rng.range(0.35, 1);
      game.particles.push({
        kind: 'spark',
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 40,
        r: game.rng.range(2, 5),
        life: config.explosion.particleLife,
        maxLife: config.explosion.particleLife,
        color: game.rng.next() < 0.5 ? '#ffb703' : '#fb8500',
      });
    }
    for (let i = 0; i < config.explosion.debrisCount; i += 1) {
      const a = game.rng.range(0, Math.PI * 2);
      const sp = config.explosion.particleSpeed * game.rng.range(0.4, 1.1);
      game.particles.push({
        kind: 'debris',
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 80,
        r: game.rng.range(2, 4),
        life: config.explosion.particleLife,
        maxLife: config.explosion.particleLife,
        color: '#5c3018',
      });
    }
    for (let i = 0; i < config.explosion.smokeCount; i += 1) {
      game.particles.push({
        kind: 'smoke',
        x: x + game.rng.range(-8, 8),
        y: y + game.rng.range(-8, 8),
        vx: game.rng.range(-20, 20),
        vy: game.rng.range(-50, -10),
        r: game.rng.range(8, 16),
        life: config.explosion.smokeLife,
        maxLife: config.explosion.smokeLife,
        color: '#463e4e',
      });
    }
  }

  function stepFx(dt) {
    for (const item of game.fx) item.life -= dt;
    game.fx = game.fx.filter((item) => item.life > 0);
    if (game.muzzle) {
      game.muzzle.life -= dt;
      if (game.muzzle.life <= 0) game.muzzle = null;
    }
  }

  function stepParticles(dt) {
    for (const p of game.particles) {
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += (p.kind === 'smoke' ? 20 : config.physics.gravity * 0.35) * dt;
      if (p.kind === 'smoke') p.r += 8 * dt;
    }
    game.particles = game.particles.filter((p) => p.life > 0);
  }

  function stepNumbers(dt) {
    for (const n of game.damageNumbers) {
      n.life -= dt;
      n.y -= 22 * dt;
    }
    game.damageNumbers = game.damageNumbers.filter((n) => n.life > 0);
  }

  game.previewWorld();
  return game;
}
