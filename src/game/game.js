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
import {
  livingTanks,
  nextLivingIndex,
  sideWiped,
  spawnXs,
  tanksPerSide,
} from './teams.js';
import { createWorldCollision } from '../physics/collision.js';
import { applyKnockback, stepTankBody } from '../physics/knockback.js';
import {
  applyCratePickup,
  destroyObject,
  dropCrate,
  objectsInBlast,
  spawnMapObjects,
  stepObjects,
} from './objects.js';
import {
  bombHits,
  carpetStrip,
  killPlane,
  spawnWave,
  stepPlanes,
  waveClear,
} from './planes.js';
import {
  hintPath,
  muzzlePosition,
  simulateTrajectory,
} from '../physics/trajectory.js';
import { chooseMove, chooseShot } from '../ai/shooter.js';
import { aimFromDrag } from '../input/controls.js';
import { addShake, createCamera, playZoom, updateCamera } from '../render/camera.js';
import { assignName, reactToHit, stepSpeech, taunt } from './personality.js';
import { playSfx } from '../audio/sfx.js';
import { teamHp } from './teams.js';
import {
  addAmmo,
  airstrikeBombs,
  bounceVelocity,
  canFire,
  clampFuse,
  createAmmo,
  needsTarget,
  spendAmmo,
  splitCluster,
  terrainNormal,
  weaponSpec,
} from './weapons.js';
import { stepProjectile, windAcceleration } from '../physics/trajectory.js';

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
    units: [],
    turnIndex: { player: 0, ai: 0 },
    mask: null,
    waterY: config.water.levelY,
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
    knockTime: 0,
    objects: [],
    wave: null,
    pickups: { player: [], ai: [] },
    blastQueue: [],
    ammo: { player: createAmmo(config), ai: createAmmo(config) },
    weaponId: { player: config.weapons.defaultId, ai: config.weapons.defaultId },
    fuse: config.weapons.fuseDefault,
    target: null,
    shells: [],
    weaponMenu: false,
    slowMo: 0,
    teamHp: { player: 0, ai: 0 },

    activeTank() {
      return game.tanks[game.activeId];
    },

    livingUnits() {
      return game.units.filter((tank) => tank.alive);
    },

    startMatch() {
      game.round = 1;
      game.score = { player: 0, ai: 0 };
      game.matchWinner = null;
      game.wallets = { player: createWallet(config), ai: createWallet(config) };
      beginRound();
    },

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
        if (!needsTarget(currentWeaponId())) fireActive();
      } else if (machine.is(States.AIM) && game.activeId === 'player') {
        fireActive();
      }
    },

    selectWeapon(id) {
      if (!config.weapons.list[id]) return;
      if (!canFire(game.ammo[game.activeId], id)) return;
      game.weaponId[game.activeId] = id;
      game.weaponMenu = false;
      game.target = null;
    },

    setFuse(value) {
      game.fuse = clampFuse(value, config);
    },

    toggleWeaponMenu() {
      if (game.activeId !== 'player') return;
      if (!machine.is(States.MOVE, States.AIM)) return;
      game.weaponMenu = !game.weaponMenu;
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
      if (!taps?.length) return;
      if (game.activeId !== 'player' || !machine.is(States.MOVE, States.AIM)) return;
      if (!needsTarget(currentWeaponId())) return;
      const tap = taps[taps.length - 1];
      game.target = { x: tap.x, y: tap.y };
      if (machine.is(States.MOVE)) {
        machine.go(States.AIM);
        game.phaseTime = 0;
      }
    },

    update(dt, input) {
      if (game.slowMo > 0) {
        game.slowMo -= dt;
        dt *= 0.35;
      }
      game.phaseTime += dt;
      game.clock += dt;
      stepSpeech(game.units ?? [], dt);
      updateCamera(game.camera, dt, cameraFocus(), config);
      stepParticles(dt);
      stepNumbers(dt);
      stepFx(dt);

      if (machine.is(States.MENU, States.ROUND_END, States.MATCH_END)) return;

      if (machine.is(States.ROUND_START)) {
        if (game.phaseTime > 0.8) enterTurnBegin();
        return;
      }

      if (machine.is(States.SHOP)) {
        game.shopOpen = false;
        machine.go(States.MOVE);
        game.phaseTime = 0;
        return;
      }

      if (machine.is(States.MOVE, States.AIM) && game.activeId === 'player') {
        tickWorld(dt);
        tickPlayerTimer(dt);
        if (machine.is(States.MOVE)) updatePlayerMove(dt, input);
        if (machine.is(States.MOVE, States.AIM)) updatePlayerAim(dt, input);
        refreshHint();
        flushBlasts();
        if (checkRoundOver()) return;
        return;
      }

      if (machine.is(States.MOVE, States.AIM) && game.activeId === 'ai') {
        tickWorld(dt);
        updateAiTurn(dt);
        refreshHint();
        flushBlasts();
        if (checkRoundOver()) return;
        return;
      }

      if (machine.is(States.FIRING)) {
        tickWorld(dt);
        updateFiring(dt);
        flushBlasts();
        return;
      }

      if (machine.is(States.RESOLVE)) {
        tickWorld(dt);
        stepKnockback(dt);
        flushBlasts();
        if (game.phaseTime > 0.85 && tanksAtRest() && bombsAtRest()) finishResolve();
        else if (game.phaseTime > config.knockback.maxSeconds + 1.2) finishResolve();
        return;
      }

      if (machine.is(States.WAVE)) {
        tickWorld(dt);
        flushBlasts();
        if (checkRoundOver()) return;
        if (game.phaseTime > 0.4 && waveClear(game.wave)) afterWave();
        else if (game.phaseTime > 8) afterWave();
      }
    },
  };

  function cameraFocus() {
    if (game.projectile) return game.projectile;
    if (game.camera.mode === 'arena' && game.tanks) return game.activeTank();
    return null;
  }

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
    game.waterY = generated.waterY ?? config.water.levelY;
    const count = tanksPerSide(config);
    game.units = [];
    for (const side of ['player', 'ai']) {
      const xs = spawnXs(side, count, config);
      xs.forEach((x, i) => {
        const tank = createTank({
          id: count === 1 ? side : `${side}-${i}`,
          side,
          x,
          mask: game.mask,
          config,
          angleDeg: side === 'player' ? config.aim.defaultPlayerAngleDeg : config.aim.defaultAiAngleDeg,
        });
        settleTank(tank, game.mask, config, game.waterY);
        assignName(tank, i);
        game.units.push(tank);
      });
    }
    game.turnIndex = { player: 0, ai: 0 };
    syncSideTanks();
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
    game.camera.zoom = playZoom(config);
    game.camera.x = Math.max(0, config.terrain.playerSpawnX - config.view.width / (2 * game.camera.zoom));
    game.camera.y = 80;
    game.knockTime = 0;
    game.objects = spawnMapObjects(game.rng, game.mask, config, game.waterY, game.units);
    game.wave = null;
    game.pickups = { player: [], ai: [] };
    game.blastQueue = [];
    game.waveTurn = -1;
    game.ammo = { player: createAmmo(config), ai: createAmmo(config) };
    game.weaponId = { player: config.weapons.defaultId, ai: config.weapons.defaultId };
    game.fuse = config.weapons.fuseDefault;
    game.target = null;
    game.shells = [];
    game.weaponMenu = false;
  }

  function syncSideTanks() {
    const playerTeam = game.units.filter((tank) => tank.side === 'player');
    const aiTeam = game.units.filter((tank) => tank.side === 'ai');
    game.tanks = {
      player: playerTeam[game.turnIndex.player] ?? playerTeam[0],
      ai: aiTeam[game.turnIndex.ai] ?? aiTeam[0],
    };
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
    game.camera.mode = 'arena';
    game.camera.userLock = 0;
    taunt(game.activeTank(), game.rng);
    game.teamHp = { player: teamHp(game.units, 'player'), ai: teamHp(game.units, 'ai') };

    if (config.objects.crateEveryTurns > 0
      && game.completedTurns % config.objects.crateEveryTurns === 0) {
      dropCrate(game.rng, game.mask, config, game.waterY, game.objects);
    }
    if (shouldSpawnWave(config, game.completedTurns) && game.waveTurn !== game.completedTurns) {
      game.wave = spawnWave(game.rng, config);
      game.waveTurn = game.completedTurns;
      game.banner = 'PLANES';
      events.emit('wave', { turn: game.completedTurns });
    }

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
    if (!game.tanks.player.alive) checkRoundOver();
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
    if (input.pointer.dragging && input.pointer.mode === 'aim') {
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
        tanks: game.units,
        mask: game.mask,
        wind: game.wind,
        config,
        rng: game.rng,
        difficulty: game.difficulty,
        objects: game.objects,
        planes: game.wave?.planes ?? [],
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

  function currentWeaponId() {
    return game.weaponId[game.activeId] ?? config.weapons.defaultId;
  }

  function fireActive() {
    if (!machine.is(States.AIM)) return;
    const tank = game.activeTank();
    const id = currentWeaponId();
    if (!canFire(game.ammo[game.activeId], id)) return;
    if (needsTarget(id) && !game.target) return;
    clampAim(tank, config);
    game.ammo[game.activeId] = spendAmmo(game.ammo[game.activeId], id);
    game.hint = [];
    game.aimArrow = null;
    game.weaponMenu = false;
    game.camera.mode = 'shell';
    game.camera.userLock = 0;
    machine.go(States.FIRING);
    game.phaseTime = 0;

    if (id === 'teleport') {
      tank.x = game.target.x;
      settleTank(tank, game.mask, config, game.waterY);
      game.projectile = null;
      game.shells = [];
      machine.go(States.RESOLVE);
      game.phaseTime = 0;
      playSfx('fire');
      events.emit('fire', { ownerId: tank.id, weapon: id });
      return;
    }

    if (id === 'dynamite') {
      const x = tank.x + (tank.facing ?? 1) * config.weapons.dynamiteOffset;
      const y = game.mask.surfaceY(x) - 8;
      game.projectile = {
        x, y, vx: 0, vy: 0, age: 0, alive: true, ownerId: tank.id,
        weaponId: 'dynamite', fuseLeft: config.weapons.dynamiteFuse,
        path: [{ x, y }], armed: { ready: true },
      };
      game.shells = [game.projectile];
      playSfx('fire');
      events.emit('fire', { ownerId: tank.id, weapon: id });
      return;
    }

    if (id === 'airstrike') {
      game.shells = airstrikeBombs(game.target.x, config).map((bomb) => ({
        ...bomb,
        ownerId: tank.id,
      }));
      game.projectile = game.shells[0];
      playSfx('fire');
      events.emit('fire', { ownerId: tank.id, weapon: id });
      return;
    }

    game.projectile = spawnProjectile(tank, config);
    game.projectile.weaponId = id;
    game.projectile.fuseLeft = id === 'grenade' ? game.fuse : null;
    game.shells = [game.projectile];
    game.muzzle = {
      x: game.projectile.x,
      y: game.projectile.y,
      life: config.explosion.muzzleSeconds,
    };
    playSfx('fire');
    events.emit('fire', { ownerId: tank.id, weapon: id });
  }

  function updateFiring(dt) {
    if (!game.shells.length && game.projectile) game.shells = [game.projectile];
    const live = [];
    for (const shell of game.shells) {
      if (!shell.alive) continue;
      const hit = stepWeaponShell(shell, dt);
      if (hit) {
        if (shell.weaponId === 'cluster' && !shell.split) {
          shell.split = true;
          shell.alive = false;
          live.push(...splitCluster(hit.x, hit.y, config, game.rng).map((kid) => ({
            ...kid,
            ownerId: shell.ownerId,
          })));
          detonate(hit, weaponSpec('cluster', config), game.activeTank());
          flushBlasts();
          continue;
        }
        resolveShellHit(shell, hit);
      } else if (shell.alive) {
        live.push(shell);
      }
    }
    game.shells = live;
    game.projectile = live[0] ?? null;
    if (!live.length && machine.is(States.FIRING)) {
      machine.go(States.RESOLVE);
      game.phaseTime = 0;
      game.camera.mode = 'arena';
    }
  }

  function stepWeaponShell(shell, dt) {
    if (shell.weaponId === 'dynamite') {
      shell.fuseLeft -= dt;
      shell.age += dt;
      if (shell.fuseLeft <= 0) {
        shell.alive = false;
        return { type: 'terrain', x: shell.x, y: shell.y };
      }
      return null;
    }
    if (shell.weaponId === 'grenade') return stepGrenade(shell, dt);

    const collision = createWorldCollision({
      mask: game.mask,
      tanks: game.units,
      ownerId: shell.ownerId,
      config: collisionConfig(),
      armed: shell.armed,
      objects: game.objects,
      planes: game.wave?.planes ?? [],
    });
    const wind = weaponSpec(shell.weaponId === 'clusterling' ? 'cluster' : shell.weaponId, config).wind
      ? game.wind
      : 0;
    return stepLiveProjectile(shell, dt, wind, collision, config);
  }

  function stepGrenade(shell, dt) {
    shell.fuseLeft -= dt;
    const env = {
      gravity: config.physics.gravity,
      windAccel: windAcceleration(game.wind, config),
    };
    const steps = Math.max(1, Math.ceil((Math.hypot(shell.vx, shell.vy) * dt) / config.physics.maxSubstepPx));
    const sub = dt / steps;
    for (let i = 0; i < steps; i += 1) {
      const prev = { x: shell.x, y: shell.y };
      const next = stepProjectile(shell, sub, env);
      shell.x = next.x;
      shell.y = next.y;
      shell.vx = next.vx;
      shell.vy = next.vy;
      shell.age = next.age;
      shell.path.push({ x: shell.x, y: shell.y });
      if (shell.y >= game.waterY) {
        shell.alive = false;
        return { type: 'water', x: shell.x, y: shell.y };
      }
      if (game.mask.isSolidAt(shell.x, shell.y)) {
        const n = terrainNormal(game.mask, shell.x, shell.y);
        const bounced = bounceVelocity(shell.vx, shell.vy, n.nx, n.ny, config.weapons.grenadeRestitution, config.weapons.grenadeFriction);
        shell.vx = bounced.vx;
        shell.vy = bounced.vy;
        shell.x = prev.x;
        shell.y = prev.y;
      }
      for (const tank of game.units) {
        if (!tank.alive) continue;
        if (Math.hypot(tank.x - shell.x, tank.y - shell.y) <= config.tank.hitRadius + 4) {
          shell.alive = false;
          return { type: 'tank', tankId: tank.id, x: shell.x, y: shell.y };
        }
      }
    }
    if (shell.fuseLeft <= 0) {
      shell.alive = false;
      return { type: 'terrain', x: shell.x, y: shell.y };
    }
    if (shell.age >= config.physics.maxFlightSeconds + game.fuse) {
      shell.alive = false;
      return { type: 'timeout', x: shell.x, y: shell.y };
    }
    return null;
  }

  function resolveShellHit(shell, hit) {
    const spec = shell.weaponId === 'clusterling'
      ? config.weapons.list.cluster.child
      : weaponSpec(shell.weaponId ?? 'bazooka', config);
    const shooter = game.activeTank();
    if (hit.type === 'plane') {
      awardPlaneHit(hit);
      return;
    }
    if (hit.type === 'object') {
      const obj = game.objects.find((item) => item.id === hit.objectId);
      if (obj?.kind === 'barrel' || obj?.kind === 'mine') {
        queueBlast(hit.x, hit.y, obj.kind === 'barrel' ? config.objects.barrelWeapon : config.objects.mineWeapon, obj);
      } else if (obj) {
        destroyObject(obj);
        detonate(hit, spec, shooter);
      }
    } else if (hit.type === 'terrain' || hit.type === 'tank' || hit.type === 'water') {
      detonate(hit, spec, shooter);
    }
    flushBlasts();
  }

  function collisionConfig() {
    return {
      ...config,
      water: { ...config.water, levelY: game.waterY },
    };
  }

  function resolveImpact(hit) {
    machine.go(States.RESOLVE);
    game.phaseTime = 0;
    game.camera.mode = 'arena';
    game.lastImpact = hit;
    const weapon = config.weapon.standard;
    const shooter = game.activeTank();

    if (hit.type === 'plane') {
      awardPlaneHit(hit);
      syncSideTanks();
      events.emit('resolve', { hit });
      return;
    }

    if (hit.type === 'object') {
      const obj = game.objects.find((item) => item.id === hit.objectId);
      if (obj?.kind === 'barrel' || obj?.kind === 'mine') {
        queueBlast(hit.x, hit.y, obj.kind === 'barrel' ? config.objects.barrelWeapon : config.objects.mineWeapon, obj);
      } else if (obj) {
        destroyObject(obj);
        detonate(hit, weapon, shooter);
      }
    } else if (hit.type === 'terrain' || hit.type === 'tank' || hit.type === 'water' || hit.type === 'plane') {
      detonate(hit, weapon, shooter);
    }
    flushBlasts();

    syncSideTanks();
    events.emit('resolve', { hit });
  }

  function tanksAtRest() {
    return game.units.every((tank) => {
      if (!tank.alive) return true;
      return !tank.airborne && Math.hypot(tank.vx ?? 0, tank.vy ?? 0) < config.knockback.restSpeed;
    });
  }

  function stepKnockback(dt) {
    game.knockTime += dt;
    const steps = Math.max(1, Math.round(dt / config.knockback.stepDt));
    const sub = dt / steps;
    for (let i = 0; i < steps; i += 1) {
      for (const tank of game.units) {
        if (!tank.alive) continue;
        const speed = Math.hypot(tank.vx ?? 0, tank.vy ?? 0);
        if (!tank.airborne && speed < config.knockback.restSpeed) continue;
        const result = stepTankBody(tank, sub, game.mask, config, game.waterY);
        if (result.drowned) {
          game.damageNumbers.push({
            x: tank.x,
            y: game.waterY - 18,
            text: 'SPLASH',
            life: 1.1,
            maxLife: 1.1,
          });
        } else if (result.landed && result.fell > 0) {
          const dmg = applyFallDamage(tank, result.fell, config, fallDamage);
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
    }
  }

  function finishResolve() {
    for (const tank of game.units) {
      if (!tank.alive) continue;
      const settled = settleTank(tank, game.mask, config, game.waterY);
      if (settled.drowned || settled.offMap) {
        tank.alive = false;
        tank.hp = 0;
      } else if (settled.fell > 0) {
        applyFallDamage(tank, settled.fell, config, fallDamage);
      }
      tank.vx = 0;
      tank.vy = 0;
      tank.airborne = false;
    }
    syncSideTanks();
    game.projectile = null;
    game.completedTurns += 1;
    if (game.completedTurns > config.turn.suddenDeathAfterTurns) {
      game.waterY -= config.turn.waterRisePx;
      for (const tank of game.units) {
        if (tank.alive) settleTank(tank, game.mask, config, game.waterY);
      }
    }
    if (checkRoundOver()) return;

    if (game.wave && !waveClear(game.wave)) {
      game.pendingWave = true;
      machine.go(States.WAVE);
      game.phaseTime = 0;
      return;
    }
    game.wave = null;
    switchTurn();
  }

  function afterWave() {
    game.pendingWave = false;
    game.wave = null;
    if (checkRoundOver()) return;
    switchTurn();
  }

  function checkRoundOver() {
    const deadPlayer = sideWiped(game.units, 'player');
    const deadAi = sideWiped(game.units, 'ai');
    if (deadPlayer || deadAi) {
      endRound(deadAi && !deadPlayer ? 'player' : deadPlayer && !deadAi ? 'ai' : 'draw');
      return true;
    }
    return false;
  }

  function switchTurn() {
    const nextSide = game.activeId === 'player' ? 'ai' : 'player';
    const nextIdx = nextLivingIndex(game.units, nextSide, game.turnIndex[nextSide]);
    if (nextIdx >= 0) game.turnIndex[nextSide] = nextIdx;
    game.activeId = nextSide;
    syncSideTanks();
    const tank = game.activeTank();
    if (tank) tank._moved = false;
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
    if (needsTarget(currentWeaponId()) || currentWeaponId() === 'dynamite') {
      game.hint = [];
      return;
    }
    const tank = game.activeTank();
    const origin = muzzlePosition(tank, tank.angleDeg, config);
    const collision = createWorldCollision({
      mask: game.mask,
      tanks: game.units,
      ownerId: tank.id,
      config: collisionConfig(),
      armed: { ready: false },
      objects: game.objects,
      planes: game.wave?.planes ?? [],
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
      if (config.wind.enabled) p.vx += game.wind * config.wind.accelPerUnit * 0.15 * dt;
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

  function tickWorld(dt) {
    const eventsOut = stepObjects(game.objects, dt, {
      mask: game.mask,
      tanks: game.units,
      wind: game.wind,
      config,
      waterY: game.waterY,
    });
    for (const event of eventsOut) {
      if (event.type === 'mineBlow') {
        const mine = game.objects.find((obj) => obj.id === event.id);
        queueBlast(event.x, event.y, config.objects.mineWeapon, mine);
      } else if (event.type === 'cratePickup') {
        const tank = game.units.find((unit) => unit.id === event.tankId);
        if (!tank) continue;
        const result = applyCratePickup(event.crate, tank, game.wallets[tank.side], config);
        game.wallets[tank.side] = result.wallet;
        if (result.kind === 'weapon') {
          game.pickups[tank.side].push(result.weapon);
          game.ammo[tank.side] = addAmmo(game.ammo[tank.side], result.weapon, 1);
        }
        playSfx('pickup');
        const label = result.kind === 'health' ? `+${result.amount}` : result.kind === 'coin' ? `+${result.amount}c` : 'WEAPON';
        game.damageNumbers.push({
          x: tank.x,
          y: tank.y - 28,
          text: label,
          life: 1,
          maxLife: 1,
        });
      } else if (event.type === 'mineTick') {
        game.damageNumbers.push({
          x: event.x,
          y: event.y - 16,
          text: 'TICK',
          life: 0.5,
          maxLife: 0.5,
        });
      }
    }

    if (game.wave) {
      const planeEvents = stepPlanes(game.wave, dt, config);
      for (const event of planeEvents) {
        if (event.type === 'carpet') carpetStrip(game.wave, event, config);
      }
      for (const bomb of game.wave.bombs) {
        if (!bomb.alive) continue;
        const hit = bombHits(bomb, game.mask, game.units, game.waterY);
        if (!hit) continue;
        bomb.alive = false;
        queueBlast(hit.x, hit.y, config.waves.bombWeapon, null);
      }
    }
  }

  function detonate(hit, weapon, shooter) {
    if (hit.type !== 'water' && hit.type !== 'plane') {
      game.mask.carveCircle(hit.x, hit.y, weapon.craterRadius);
      if (config.terrain.collapseColumns) game.mask.collapseColumns();
    }
    spawnExplosion(hit.x, hit.y);
    addShake(game.camera, config);
    playSfx(hit.type === 'water' ? 'splash' : 'explode');
    if (weapon.craterRadius >= 34) game.camera.zoom = Math.min(config.camera.maxZoom, game.camera.zoom + 0.08);
    game.fx.push(
      { kind: 'flash', x: hit.x, y: hit.y, life: config.explosion.flashSeconds, maxLife: config.explosion.flashSeconds },
      { kind: 'ring', x: hit.x, y: hit.y, life: config.explosion.ringSeconds, maxLife: config.explosion.ringSeconds },
    );
    const results = applyExplosionDamage(game.units, hit, weapon, config);
    applyKnockback(game.units, hit, weapon, config);
    game.knockTime = 0;
    for (const r of results) {
      if (r.damage > 0) {
        const tank = game.units.find((unit) => unit.id === r.id);
        if (!tank) continue;
        reactToHit(tank, game.rng, !tank.alive);
        if (!tank.alive) game.slowMo = 0.9;
        game.damageNumbers.push({
          x: tank.x,
          y: tank.y - 24,
          text: `-${Math.round(r.damage)}`,
          life: 0.9,
          maxLife: 0.9,
        });
      }
    }
    if (shooter) {
      const dealt = results
        .filter((r) => {
          const tank = game.units.find((unit) => unit.id === r.id);
          return tank && tank.side !== shooter.side;
        })
        .reduce((sum, r) => sum + r.damage, 0);
      const directHit = hit.type === 'tank' && hit.tankId !== shooter.id;
      game.wallets[game.activeId] = awardShotCoins(
        game.wallets[game.activeId],
        { damage: dealt, directHit },
        config,
      );
    }
    queueNearbyObjects(hit, weapon.craterRadius * 1.15);
  }

  function queueNearbyObjects(hit, radius) {
    for (const obj of objectsInBlast(game.objects, hit, radius)) {
      if (obj.kind === 'barrel' || obj.kind === 'mine') {
        queueBlast(
          obj.x,
          obj.y,
          obj.kind === 'barrel' ? config.objects.barrelWeapon : config.objects.mineWeapon,
          obj,
        );
      } else {
        destroyObject(obj);
      }
    }
  }

  function queueBlast(x, y, weapon, source) {
    if (source) {
      if (!source.alive && source._queued) return;
      source._queued = true;
      destroyObject(source);
    }
    game.blastQueue.push({ x, y, weapon });
  }

  function flushBlasts() {
    let guard = 0;
    while (game.blastQueue.length && guard < 24) {
      guard += 1;
      const blast = game.blastQueue.shift();
      detonate({ type: 'terrain', x: blast.x, y: blast.y }, blast.weapon, null);
    }
  }

  function awardPlaneHit(hit) {
    const plane = game.wave?.planes.find((item) => item.id === hit.planeId);
    const result = killPlane(plane, game.wave, config);
    if (!result) return;
    game.wallets[game.activeId] = {
      ...game.wallets[game.activeId],
      coins: game.wallets[game.activeId].coins + result.coins,
    };
    game.damageNumbers.push({
      x: hit.x,
      y: hit.y - 12,
      text: `+${result.coins}c`,
      life: 1,
      maxLife: 1,
    });
    spawnExplosion(hit.x, hit.y);
  }

  function bombsAtRest() {
    if (!game.wave) return true;
    return game.wave.bombs.every((bomb) => !bomb.alive);
  }

  game.previewWorld();
  return game;
}
