import { describe, expect, it } from 'vitest';
import { cloneConfig } from '../src/config/gameConfig.js';
import { createGame } from '../src/game/game.js';
import { teamHp } from '../src/game/teams.js';
import { assignName, say, stepSpeech } from '../src/game/personality.js';

describe('W4 teams and personality', () => {
  it('names every tank and totals team HP', () => {
    const config = cloneConfig({ match: { tanksPerSide: 3 } });
    const game = createGame({ seed: 'w4-teams', config });
    expect(game.units).toHaveLength(6);
    expect(game.units.every((tank) => tank.name)).toBe(true);
    expect(teamHp(game.units, 'player')).toBe(300);
    expect(teamHp(game.units, 'ai')).toBe(300);
  });

  it('shows a speech bubble that expires', () => {
    const tank = assignName({ side: 'player' }, 0);
    say(tank, 'Oops', 0.4);
    expect(tank.speech.text).toBe('Oops');
    stepSpeech([tank], 0.5);
    expect(tank.speech).toBe(null);
  });
});
