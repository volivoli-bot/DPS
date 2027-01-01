import { restY, settleTank } from '../terrain/settle.js';

export function createTank({ id, side, x, mask, config, angleDeg }) {
  const y = restY(mask, x, config);
  const team = side ?? (String(id).startsWith('ai') ? 'ai' : 'player');
  return {
    id,
    side: team,
    x,
    y,
    hp: config.tank.maxHp,
    maxHp: config.tank.maxHp,
    alive: true,
    angleDeg,
    power: config.aim.defaultPower,
    fuel: config.tank.fuelPerTurn,
    facing: team === 'player' ? 1 : -1,
    vx: 0,
    vy: 0,
    airborne: false,
  };
}

export function resetTankTurn(tank, config) {
  tank.fuel = config.tank.fuelPerTurn;
}

export function tryMoveTank(tank, dir, dt, mask, config, canMoveTo) {
  if (!tank.alive || tank.fuel <= 0 || dir === 0) return 0;
  const step = Math.sign(dir) * Math.min(config.tank.moveSpeed * dt, tank.fuel);
  const nextX = tank.x + step;
  if (nextX < 16 || nextX > config.world.width - 16) return 0;
  if (!canMoveTo(mask, tank.x, nextX, config)) return 0;
  const used = Math.abs(nextX - tank.x);
  tank.x = nextX;
  tank.facing = Math.sign(dir) || tank.facing;
  tank.treadPhase = (tank.treadPhase ?? 0) + used;
  settleTank(tank, mask, config, config.water.levelY);
  tank.fuel = Math.max(0, tank.fuel - used);
  return used;
}

export function clampAim(tank, config) {
  tank.angleDeg = clamp(tank.angleDeg, config.aim.minAngleDeg, config.aim.maxAngleDeg);
  tank.power = clamp(tank.power, config.aim.minPower, config.aim.maxPower);
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}
