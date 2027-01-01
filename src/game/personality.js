const PLAYER_NAMES = ['Pip', 'Nori', 'Dash', 'Mika'];
const AI_NAMES = ['Rex', 'Vex', 'Bolt', 'Knox'];
const TAUNTS = ['Your turn to miss.', 'Nice hill.', 'Watch this.', 'Incoming!'];
const OOPS = ['Oops', 'Whoa!', 'Too close'];
const REVENGE = ['Revenge!', 'Got you', 'Payback'];

export function assignName(tank, index) {
  const pool = tank.side === 'player' ? PLAYER_NAMES : AI_NAMES;
  tank.name = pool[index % pool.length];
  tank.speech = null;
  return tank;
}

export function say(tank, text, seconds = 1.6) {
  if (!tank) return;
  tank.speech = { text, life: seconds, maxLife: seconds };
}

export function taunt(tank, rng) {
  say(tank, rng.pick(TAUNTS), 1.8);
}

export function reactToHit(tank, rng, killed) {
  if (!tank) return;
  say(tank, killed ? rng.pick(REVENGE) : rng.pick(OOPS), 1.5);
}

export function stepSpeech(units, dt) {
  for (const tank of units) {
    if (!tank.speech) continue;
    tank.speech.life -= dt;
    if (tank.speech.life <= 0) tank.speech = null;
  }
}
