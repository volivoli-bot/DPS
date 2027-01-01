/**
 * Shared ballistic integrator. The aim hint, the live shell, and the AI
 * MUST all call these functions so predicted and real paths stay identical.
 *
 * Canvas space: +x right, +y down. Angle 0° points right, 90° points up.
 */

export function powerToSpeed(power, config) {
  const t = (clamp(power, config.aim.minPower, config.aim.maxPower) - config.aim.minPower)
    / (config.aim.maxPower - config.aim.minPower);
  return config.power.minSpeed + t * (config.power.maxSpeed - config.power.minSpeed);
}

export function launchVelocity(angleDeg, power, config) {
  const speed = powerToSpeed(power, config);
  const rad = (angleDeg * Math.PI) / 180;
  return {
    vx: Math.cos(rad) * speed,
    vy: -Math.sin(rad) * speed,
  };
}

export function muzzlePosition(tank, angleDeg, config) {
  const rad = (angleDeg * Math.PI) / 180;
  const len = config.tank.barrelLength;
  return {
    x: tank.x + Math.cos(rad) * len,
    y: tank.y - config.tank.height * 0.35 - Math.sin(rad) * len,
  };
}

export function windAcceleration(wind, config) {
  if (!config.wind.enabled) return 0;
  return wind * config.wind.accelPerUnit;
}

export function createProjectileState(origin, angleDeg, power, config) {
  const v = launchVelocity(angleDeg, power, config);
  return {
    x: origin.x,
    y: origin.y,
    vx: v.vx,
    vy: v.vy,
    age: 0,
  };
}

/**
 * Semi-implicit Euler step. Pure: returns a new state object.
 */
export function stepProjectile(state, dt, env) {
  const ax = env.windAccel ?? 0;
  const ay = env.gravity;
  const vx = state.vx + ax * dt;
  const vy = state.vy + ay * dt;
  return {
    x: state.x + vx * dt,
    y: state.y + vy * dt,
    vx,
    vy,
    age: state.age + dt,
  };
}

/**
 * Advance by `dt`, splitting into substeps no longer than maxSubstepPx so a
 * fast shell cannot skip a thin ridge between samples.
 *
 * `hitTest(prev, next)` returns a hit object or null.
 */
export function advanceWithSubsteps(state, dt, env, hitTest, maxSubstepPx) {
  const speed = Math.hypot(state.vx, state.vy + env.gravity * dt);
  const travel = Math.max(speed * dt, 0.0001);
  const steps = Math.max(1, Math.ceil(travel / maxSubstepPx));
  const subDt = dt / steps;
  let current = state;
  for (let i = 0; i < steps; i += 1) {
    const prev = current;
    current = stepProjectile(current, subDt, env);
    if (hitTest) {
      const hit = hitTest(prev, current);
      if (hit) return { state: current, hit, prev };
    }
  }
  return { state: current, hit: null, prev: state };
}

/**
 * Integrate a full shot. Used by hint, AI, and tests.
 * `collision.hitTest` is optional; without it the path is free flight.
 */
export function simulateTrajectory({
  origin,
  angleDeg,
  power,
  wind = 0,
  config,
  collision = null,
  maxSeconds = config.physics.maxFlightSeconds,
  ignoreWind = false,
}) {
  const env = {
    gravity: config.physics.gravity,
    windAccel: ignoreWind ? 0 : windAcceleration(wind, config),
  };
  const dt = config.loop.fixedDt;
  const maxSteps = Math.ceil(maxSeconds / dt);
  let state = createProjectileState(origin, angleDeg, power, config);
  const points = [{ x: state.x, y: state.y }];
  let hit = null;

  for (let i = 0; i < maxSteps; i += 1) {
    const result = advanceWithSubsteps(
      state,
      dt,
      env,
      collision?.hitTest ?? null,
      config.physics.maxSubstepPx,
    );
    state = result.state;
    points.push({ x: state.x, y: state.y });
    if (result.hit) {
      hit = result.hit;
      break;
    }
    if (state.age >= maxSeconds) break;
  }

  return { points, hit, finalState: state };
}

export function hintPath(simResult, config) {
  const points = simResult.points;
  if (points.length <= 2) return points.slice();
  const count = Math.max(2, Math.ceil(points.length * config.hint.arcFraction));
  return points.slice(0, count);
}

export function pathsEqual(a, b, epsilon = 1e-9) {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    if (Math.abs(a[i].x - b[i].x) > epsilon) return false;
    if (Math.abs(a[i].y - b[i].y) > epsilon) return false;
  }
  return true;
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}
