import { describe, expect, it } from 'vitest';
import { GAME_CONFIG } from '../src/config/gameConfig.js';
import {
  awardShotCoins,
  buyUpgrade,
  canBuyUpgrade,
  coinsFromDamage,
  coinsFromDirectHit,
  coinsFromPlaneKill,
  createWallet,
  upgradeCost,
  weaponCost,
} from '../src/game/economy.js';
import { shouldOpenShop, shouldSpawnWave } from '../src/core/stateMachine.js';

const config = GAME_CONFIG;

describe('economy', () => {
  it('awards 1 coin per 5 damage', () => {
    expect(coinsFromDamage(0, config)).toBe(0);
    expect(coinsFromDamage(4, config)).toBe(0);
    expect(coinsFromDamage(5, config)).toBe(1);
    expect(coinsFromDamage(19, config)).toBe(3);
  });

  it('adds the direct-hit bonus', () => {
    expect(coinsFromDirectHit(config)).toBe(config.economy.directHitBonusCoins);
    const wallet = awardShotCoins(createWallet(config), { damage: 10, directHit: true }, config);
    expect(wallet.coins).toBe(2 + config.economy.directHitBonusCoins);
  });

  it('prices plane kills and upgrades from config', () => {
    expect(coinsFromPlaneKill('small', config)).toBe(10);
    expect(coinsFromPlaneKill('bomber', config)).toBe(25);
    expect(upgradeCost('armor', 0, config)).toBe(config.economy.upgrades.armor.cost[0]);
    expect(weaponCost('bigShot', config)).toBe(15);
  });

  it('buys an upgrade when the wallet can afford it', () => {
    const wallet = { coins: 20, upgrades: { armor: 0, engine: 0, barrel: 0, stabilizer: 0 } };
    expect(canBuyUpgrade(wallet.coins, 'armor', 0, config)).toBe(true);
    const bought = buyUpgrade(wallet, 'armor', config);
    expect(bought.ok).toBe(true);
    expect(bought.wallet.upgrades.armor).toBe(1);
    expect(bought.wallet.coins).toBe(0);
  });
});

describe('M2 hooks', () => {
  it('opens the shop at the start of the player turn', () => {
    expect(config.shop.openAtPlayerTurnStart).toBe(true);
    expect(config.shop.costsAction).toBe(false);
    expect(shouldOpenShop(config, 'player')).toBe(true);
    expect(shouldOpenShop(config, 'ai')).toBe(false);
  });

  it('schedules plane waves every configured N turns', () => {
    expect(config.waves.everyNTurns).toBe(3);
    expect(shouldSpawnWave(config, 3)).toBe(true);
    expect(shouldSpawnWave(config, 6)).toBe(true);
    expect(shouldSpawnWave(config, 2)).toBe(false);
    expect(shouldSpawnWave(config, 0)).toBe(false);
  });
});
