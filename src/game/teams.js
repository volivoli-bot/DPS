/**
 * Team roster helpers. `tanksPerSide` comes from config so the owner can
 * switch between 1, 3, or 4 without rewriting turn flow.
 */
export function tanksPerSide(config) {
  return Math.max(1, Math.round(config.match.tanksPerSide ?? 1));
}

export function spawnXs(side, count, config) {
  const origin = side === 'player' ? config.terrain.playerSpawnX : config.terrain.aiSpawnX;
  const dir = side === 'player' ? -1 : 1;
  const xs = [];
  for (let i = 0; i < count; i += 1) {
    xs.push(origin + dir * i * 92);
  }
  return xs;
}

export function livingTanks(units, side) {
  return units.filter((tank) => tank.alive && tank.side === side);
}

export function allLiving(units) {
  return units.filter((tank) => tank.alive);
}

export function nextLivingIndex(units, side, fromIndex) {
  const team = units.filter((tank) => tank.side === side);
  if (!team.length) return -1;
  for (let step = 1; step <= team.length; step += 1) {
    const idx = (fromIndex + step) % team.length;
    if (team[idx].alive) return idx;
  }
  return -1;
}

export function sideWiped(units, side) {
  return livingTanks(units, side).length === 0;
}

export function teamHp(units, side) {
  return livingTanks(units, side).reduce((sum, tank) => sum + tank.hp, 0);
}
