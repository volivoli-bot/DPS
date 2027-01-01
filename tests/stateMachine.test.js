import { describe, expect, it } from 'vitest';
import { createEventBus } from '../src/core/events.js';
import { States, createStateMachine } from '../src/core/stateMachine.js';
import { createGame } from '../src/game/game.js';
import { GAME_CONFIG } from '../src/config/gameConfig.js';

describe('state machine', () => {
  it('walks the M1 turn loop and keeps shop/wave hooks', () => {
    const events = createEventBus();
    const seen = [];
    events.on('state', ({ next }) => seen.push(next));
    const sm = createStateMachine(events);
    sm.go(States.ROUND_START);
    sm.go(States.TURN_BEGIN);
    sm.go(States.SHOP);
    sm.go(States.MOVE);
    sm.go(States.AIM);
    sm.go(States.FIRING);
    sm.go(States.RESOLVE);
    sm.go(States.WAVE);
    sm.go(States.TURN_BEGIN);
    expect(seen).toContain(States.SHOP);
    expect(seen).toContain(States.WAVE);
  });

  it('rejects illegal jumps', () => {
    const sm = createStateMachine(createEventBus());
    expect(() => sm.go(States.FIRING)).toThrow(/Illegal/);
  });

  it('prepares terrain and tanks while still on the menu', () => {
    const game = createGame({ seed: 'menu-preview' });
    expect(game.machine.state).toBe(States.MENU);
    expect(game.mask).not.toBeNull();
    expect(game.tanks.player.alive).toBe(true);
    expect(game.tanks.ai.alive).toBe(true);
    expect(GAME_CONFIG.waves.everyNTurns).toBe(3);
  });
});
