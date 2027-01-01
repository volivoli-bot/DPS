import { describe, expect, it } from 'vitest';
import { GAME_CONFIG } from '../src/config/gameConfig.js';
import { aimFromDrag } from '../src/input/controls.js';

const config = GAME_CONFIG;
const tank = { x: 200, y: 400 };

describe('aimFromDrag', () => {
  it('aims up and right when dragging up-right from the tank', () => {
    const aim = aimFromDrag(tank, { x: 280, y: 320 }, config);
    expect(aim.angleDeg).toBeGreaterThan(40);
    expect(aim.angleDeg).toBeLessThan(50);
    expect(aim.power).toBeGreaterThan(config.aim.minPower);
  });

  it('aims left when dragging left from the tank', () => {
    const aim = aimFromDrag(tank, { x: 80, y: 400 }, config);
    expect(aim.angleDeg).toBeGreaterThan(170);
  });
});
