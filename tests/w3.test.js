import { describe, expect, it } from 'vitest';
import { GAME_CONFIG } from '../src/config/gameConfig.js';
import { createRng } from '../src/core/rng.js';
import {
  addAmmo,
  airstrikeBombs,
  bounceVelocity,
  canFire,
  createAmmo,
  spendAmmo,
  splitCluster,
} from '../src/game/weapons.js';
import { applyCratePickup } from '../src/game/objects.js';
import { createWallet } from '../src/game/economy.js';
import { createGame } from '../src/game/game.js';
import { States } from '../src/core/stateMachine.js';

const config = GAME_CONFIG;

describe('W3 weapons', () => {
  it('starts with infinite bazooka ammo and limited specials', () => {
    const ammo = createAmmo(config);
    expect(ammo.bazooka).toBe(Infinity);
    expect(ammo.grenade).toBe(config.weapons.startAmmo.grenade);
    expect(canFire(ammo, 'teleport')).toBe(true);
    const spent = spendAmmo(ammo, 'teleport');
    expect(spent.teleport).toBe(0);
    expect(canFire(spent, 'teleport')).toBe(false);
    expect(addAmmo(spent, 'grenade', 1).grenade).toBe(ammo.grenade + 1);
  });

  it('bounces a grenade velocity off a surface normal', () => {
    const bounced = bounceVelocity(40, 80, 0, -1, 0.62, 0.86);
    expect(bounced.vy).toBeLessThan(0);
    expect(Math.abs(bounced.vx)).toBeLessThan(40);
  });

  it('splits a cluster into the configured child count', () => {
    const kids = splitCluster(400, 300, config, createRng('cluster'));
    expect(kids).toHaveLength(config.weapons.clusterCount);
    expect(kids.every((kid) => kid.weaponId === 'clusterling')).toBe(true);
  });

  it('drops five air-strike bombs around the chosen x', () => {
    const bombs = airstrikeBombs(900, config);
    expect(bombs).toHaveLength(config.weapons.airstrikeCount);
    expect(bombs[2].x).toBeCloseTo(900, 5);
  });

  it('adds crate ammo for the picked weapon', () => {
    const result = applyCratePickup(
      { crateKind: 'weapon', weaponId: 'cluster' },
      { hp: 100, maxHp: 100 },
      createWallet(config),
      config,
    );
    expect(result.weapon).toBe('cluster');
  });

  it('teleports the active tank and spends the turn weapon', () => {
    const game = createGame({ seed: 'w3-tele', config });
    game.startMatch();
    game.machine.go(States.TURN_BEGIN);
    game.machine.go(States.MOVE);
    const startX = game.tanks.player.x;
    game.selectWeapon('teleport');
    game.skipMove();
    game.handleTaps([{ x: startX + 80, y: game.tanks.player.y }]);
    game.fire();
    expect(game.tanks.player.x).toBeCloseTo(startX + 80, 0);
    expect(game.ammo.player.teleport).toBe(config.weapons.startAmmo.teleport - 1);
    expect(game.machine.state).toBe(States.RESOLVE);
  });
});
