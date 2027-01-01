/**
 * Pure economy helpers. Shop UI is M2; these functions are the contract
 * the shop, plane rewards, and tests will share.
 */

export function coinsFromDamage(damage, config) {
  if (damage <= 0) return 0;
  const chunks = Math.floor(damage / config.economy.coinsPerDamageChunk);
  return chunks * config.economy.coinsPerChunk;
}

export function coinsFromDirectHit(config) {
  return config.economy.directHitBonusCoins;
}

export function coinsFromPlaneKill(kind, config) {
  if (kind === 'bomber') return config.economy.planeKillBomber;
  return config.economy.planeKillSmall;
}

export function upgradeCost(upgradeId, currentLevel, config) {
  const spec = config.economy.upgrades[upgradeId];
  if (!spec) return Infinity;
  if (currentLevel >= config.economy.upgradeMaxLevel) return Infinity;
  return spec.cost[currentLevel];
}

export function canBuyUpgrade(coins, upgradeId, currentLevel, config) {
  return coins >= upgradeCost(upgradeId, currentLevel, config);
}

export function weaponCost(weaponId, config) {
  return config.economy.weapons[weaponId]?.cost ?? Infinity;
}

export function createWallet(config) {
  return {
    coins: config.economy.startingCoins,
    upgrades: { armor: 0, engine: 0, barrel: 0, stabilizer: 0 },
  };
}

export function buyUpgrade(wallet, upgradeId, config) {
  const level = wallet.upgrades[upgradeId] ?? 0;
  const cost = upgradeCost(upgradeId, level, config);
  if (wallet.coins < cost) return { ok: false, wallet };
  return {
    ok: true,
    wallet: {
      coins: wallet.coins - cost,
      upgrades: { ...wallet.upgrades, [upgradeId]: level + 1 },
    },
  };
}

export function awardShotCoins(wallet, { damage, directHit }, config) {
  let coins = wallet.coins + coinsFromDamage(damage, config);
  if (directHit) coins += coinsFromDirectHit(config);
  return { ...wallet, coins };
}
