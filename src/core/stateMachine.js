/**
 * Game flow:
 * MENU -> ROUND_START -> TURN_BEGIN -> [SHOP] -> MOVE -> AIM -> FIRING -> RESOLVE
 *   -> [WAVE] -> next TURN_BEGIN or ROUND_END -> MATCH_END
 *
 * SHOP and WAVE are first-class states so M2 can fill them in without rewiring turns.
 */
export const States = Object.freeze({
  MENU: 'MENU',
  ROUND_START: 'ROUND_START',
  TURN_BEGIN: 'TURN_BEGIN',
  SHOP: 'SHOP',
  MOVE: 'MOVE',
  AIM: 'AIM',
  FIRING: 'FIRING',
  RESOLVE: 'RESOLVE',
  WAVE: 'WAVE',
  ROUND_END: 'ROUND_END',
  MATCH_END: 'MATCH_END',
});

const TRANSITIONS = {
  MENU: ['ROUND_START'],
  ROUND_START: ['TURN_BEGIN'],
  TURN_BEGIN: ['SHOP', 'MOVE'],
  SHOP: ['MOVE'],
  MOVE: ['AIM'],
  AIM: ['FIRING'],
  FIRING: ['RESOLVE'],
  RESOLVE: ['WAVE', 'TURN_BEGIN', 'ROUND_END'],
  WAVE: ['TURN_BEGIN', 'ROUND_END'],
  ROUND_END: ['ROUND_START', 'MATCH_END', 'MENU'],
  MATCH_END: ['MENU', 'ROUND_START'],
};

export function createStateMachine(events, initial = States.MENU) {
  let current = initial;

  return {
    get state() {
      return current;
    },
    can(next) {
      return (TRANSITIONS[current] || []).includes(next);
    },
    go(next, payload) {
      if (next === current) return current;
      if (!this.can(next)) {
        throw new Error(`Illegal transition ${current} -> ${next}`);
      }
      const prev = current;
      current = next;
      events?.emit('state', { prev, next, payload });
      return current;
    },
    is(...names) {
      return names.includes(current);
    },
  };
}

export function shouldOpenShop(config, activeId) {
  return Boolean(config.shop.openAtPlayerTurnStart) && activeId === 'player';
}

export function shouldSpawnWave(config, completedTurns) {
  const n = config.waves.everyNTurns;
  return n > 0 && completedTurns > 0 && completedTurns % n === 0;
}
