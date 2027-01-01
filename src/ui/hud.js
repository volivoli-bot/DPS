export function createHud(root) {
  root.innerHTML = `
    <div class="hud-top">
      <div class="brand">DPS</div>
      <div class="stat" id="hud-round">ROUND 1</div>
      <div class="stat" id="hud-turn">YOUR TURN</div>
      <div class="stat" id="hud-timer">30</div>
      <div class="stat" id="hud-wind">WIND 0</div>
      <div class="stat" id="hud-seed">SEED</div>
    </div>
    <div class="hud-bars">
      <div class="bar-block">
        <div class="bar-label">YOU</div>
        <div class="bar"><div class="bar-fill player" id="hud-player-hp"></div></div>
      </div>
      <div class="bar-block">
        <div class="bar-label">FUEL</div>
        <div class="bar"><div class="bar-fill fuel" id="hud-fuel"></div></div>
      </div>
      <div class="bar-block">
        <div class="bar-label">FOE</div>
        <div class="bar"><div class="bar-fill enemy" id="hud-ai-hp"></div></div>
      </div>
    </div>
    <div class="hud-bottom">
      <div class="readout" id="hud-aim">ANG 52°   PWR 62%</div>
      <div class="btn-row">
        <button type="button" data-act="left" class="hold">◀</button>
        <button type="button" data-act="right" class="hold">▶</button>
        <button type="button" data-act="skip">SKIP</button>
        <button type="button" data-act="fire" class="fire">FIRE</button>
      </div>
    </div>
    <div class="overlay" id="overlay">
      <div class="panel">
        <h1 id="overlay-title">DPS</h1>
        <p id="overlay-body">Artillery duel</p>
        <button type="button" id="overlay-btn">PLAY</button>
      </div>
    </div>
    <div class="rotate" id="rotate">Rotate to landscape</div>
  `;

  const els = {
    round: root.querySelector('#hud-round'),
    turn: root.querySelector('#hud-turn'),
    timer: root.querySelector('#hud-timer'),
    seed: root.querySelector('#hud-seed'),
    wind: root.querySelector('#hud-wind'),
    playerHp: root.querySelector('#hud-player-hp'),
    aiHp: root.querySelector('#hud-ai-hp'),
    fuel: root.querySelector('#hud-fuel'),
    aim: root.querySelector('#hud-aim'),
    overlay: root.querySelector('#overlay'),
    overlayTitle: root.querySelector('#overlay-title'),
    overlayBody: root.querySelector('#overlay-body'),
    overlayBtn: root.querySelector('#overlay-btn'),
    rotate: root.querySelector('#rotate'),
    buttons: [...root.querySelectorAll('[data-act]')],
  };

  const held = new Set();
  for (const btn of els.buttons) {
    const act = btn.dataset.act;
    const down = (ev) => {
      ev.preventDefault();
      held.add(act);
      btn.classList.add('down');
    };
    const up = () => {
      held.delete(act);
      btn.classList.remove('down');
    };
    btn.addEventListener('pointerdown', down);
    btn.addEventListener('pointerup', up);
    btn.addEventListener('pointerleave', up);
    btn.addEventListener('pointercancel', up);
  }

  return {
    els,
    held,
    onOverlay(handler) {
      els.overlayBtn.addEventListener('click', handler);
    },
    showOverlay(title, body, btn) {
      els.overlayTitle.textContent = title;
      els.overlayBody.textContent = body;
      els.overlayBtn.textContent = btn;
      els.overlay.classList.add('show');
    },
    hideOverlay() {
      els.overlay.classList.remove('show');
    },
    sync(game) {
      els.round.textContent = `ROUND ${game.round}  ${game.score.player}-${game.score.ai}`;
      els.turn.textContent = turnLabel(game);
      els.timer.textContent = game.timerLeft > 0 ? String(Math.ceil(game.timerLeft)) : '—';
      els.seed.textContent = `SEED ${game.seed}`;
      els.wind.textContent = `WIND ${game.wind === 0 ? '0' : `${game.wind > 0 ? '→' : '←'} ${Math.abs(game.wind).toFixed(1)}`}`;
      const portrait = window.innerHeight > window.innerWidth;
      els.rotate.classList.toggle('show', portrait);
      if (!game.tanks) {
        els.playerHp.style.width = '100%';
        els.aiHp.style.width = '100%';
        els.fuel.style.width = '100%';
        els.aim.textContent = 'ANG —   PWR —';
        return;
      }
      const { player, ai } = game.tanks;
      els.playerHp.style.width = `${(player.hp / player.maxHp) * 100}%`;
      els.aiHp.style.width = `${(ai.hp / ai.maxHp) * 100}%`;
      els.fuel.style.width = `${(player.fuel / game.config.tank.fuelPerTurn) * 100}%`;
      const active = game.activeTank();
      els.aim.textContent = `ANG ${Math.round(active.angleDeg)}°   PWR ${Math.round(active.power)}%`;
    },
  };
}

function turnLabel(game) {
  const phase = game.machine.state;
  if (phase === 'MENU') return 'MENU';
  if (phase === 'ROUND_END' || phase === 'MATCH_END') return 'ROUND OVER';
  if (game.activeId === 'ai') return `ENEMY ${phase}`;
  return `YOUR ${phase}`;
}
