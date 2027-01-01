import {
  advanceWithSubsteps,
  createProjectileState,
  muzzlePosition,
  windAcceleration,
} from '../physics/trajectory.js';

export function spawnProjectile(tank, config) {
  const origin = muzzlePosition(tank, tank.angleDeg, config);
  const state = createProjectileState(origin, tank.angleDeg, tank.power, config);
  return {
    ...state,
    ownerId: tank.id,
    alive: true,
    path: [{ x: state.x, y: state.y }],
    armed: { ready: false },
  };
}

export function stepLiveProjectile(projectile, dt, wind, collision, config) {
  const env = {
    gravity: config.physics.gravity,
    windAccel: windAcceleration(wind, config),
  };
  const result = advanceWithSubsteps(
    projectile,
    dt,
    env,
    collision.hitTest,
    config.physics.maxSubstepPx,
  );
  projectile.x = result.state.x;
  projectile.y = result.state.y;
  projectile.vx = result.state.vx;
  projectile.vy = result.state.vy;
  projectile.age = result.state.age;
  projectile.path.push({ x: projectile.x, y: projectile.y });
  if (result.hit) {
    projectile.alive = false;
    return result.hit;
  }
  if (projectile.age >= config.physics.maxFlightSeconds) {
    projectile.alive = false;
    return { type: 'timeout', x: projectile.x, y: projectile.y };
  }
  return null;
}
