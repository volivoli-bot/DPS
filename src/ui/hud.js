export function createHud(root) {
  root.innerHTML = `
    <div class="hud-top">
      <div class="logo">DPS</div>
      <div class="wind-gauge" id="hud-wind">
        <span>◀</span><b>WIND</b><span>▶</span><i id="hud-wind-pips"></i>
      </div>
      <div class="turn-banner" id="hud-turn">YOUR TURN</div>
      <div class="stat" id="hud-round">ROUND 1</div>
      <div class="stat" id="hud-timer">30</div>
      <button type="button" class="icon-btn" id="hud-full" title="Fullscreen">⛶</button>
    </div>
    <div class="controls">
      <div class="move-pad">
        <button type="button" data-act="left" class="hold round">◀</button>
        <button type="button" data-act="right" class="hold round">▶</button>
        <div class="fuel-wrap">
          <span>FUEL</span>
          <div class="bar"><div class="bar-fill fuel" id="hud-fuel"></div></div>
        </div>
      </div>
      <div class="aim-panel">
        <div class="aim-row">
          <span>ANGLE</span>
          <b id="hud-angle">52°</b>
          <button type="button" data-act="angle-down" class="hold">−</button>
          <button type="button" data-act="angle-up" class="hold">+</button>
        </div>
        <div class="aim-row">
          <span>POWER</span>
          <div class="bar power-bar"><div class="bar-fill power" id="hud-power"></div></div>
          <b id="hud-power-val">78%</b>
          <button type="button" data-act="power-down" class="hold">−</button>
          <button type="button" data-act="power-up" class="hold">+</button>
        </div>
        <button type="button" data-act="fire" class="fire">FIRE</button>
      </div>
    </div>
    <div class="overlay" id="overlay">
      <div class="panel">
        <h1 id="overlay-title">DPS</h1>
        <p id="overlay-body">Artillery duel</p>
        <div class="diff-row" id="diff-row">
          <button type="button" data-diff="easy">EASY</button>
          <button type="button" data-diff="normal" class="sel">NORMAL</button>
          <button type="button" data-diff="hard">HARD</button>
        </div>
        <p class="seed-line" id="overlay-seed"></p>
        <button type="button" id="overlay-btn">PLAY</button>
      </div>
    </div>
    <div class="coach" id="coach">
      <p id="coach-text">Move ◀▶</p>
      <button type="button" id="coach-next">NEXT</button>
    </div>
    <div class="ios-tip" id="ios-tip">
      For full screen: Share ▸ Add to Home Screen
      <button type="button" id="ios-tip-x">OK</button>
    </div>
    <div class="rotate" id="rotate">Rotate your phone</div>
  `;

  const els = {
    round: root.querySelector('#hud-round'),
    turn: root.querySelector('#hud-turn'),
    timer: root.querySelector('#hud-timer'),
    wind: root.querySelector('#hud-wind'),
    windPips: root.querySelector('#hud-wind-pips'),
    fuel: root.querySelector('#hud-fuel'),
    angle: root.querySelector('#hud-angle'),
    power: root.querySelector('#hud-power'),
    powerVal: root.querySelector('#hud-power-val'),
    overlay: root.querySelector('#overlay'),
    overlayTitle: root.querySelector('#overlay-title'),
    overlayBody: root.querySelector('#overlay-body'),
    overlayBtn: root.querySelector('#overlay-btn'),
    overlaySeed: root.querySelector('#overlay-seed'),
    diffRow: root.querySelector('#diff-row'),
    coach: root.querySelector('#coach'),
    coachText: root.querySelector('#coach-text'),
    coachNext: root.querySelector('#coach-next'),
    iosTip: root.querySelector('#ios-tip'),
    rotate: root.querySelector('#rotate'),
    full: root.querySelector('#hud-full'),
    controls: root.querySelector('.controls'),
    buttons: [...root.querySelectorAll('[data-act]')],
  };

  const held = new Set();
  for (const btn of els.buttons) {
    const act = btn.dataset.act;
    const down = (ev) => {
      ev.preventDefault();
      if (btn.disabled) return;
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

  let difficulty = 'normal';
  els.diffRow.addEventListener('click', (ev) => {
    const btn = ev.target.closest('[data-diff]');
    if (!btn) return;
    difficulty = btn.dataset.diff;
    for (const b of els.diffRow.querySelectorAll('[data-diff]')) {
      b.classList.toggle('sel', b.dataset.diff === difficulty);
    }
  });

  return {
    els,
    held,
    getDifficulty() {
      return difficulty;
    },
    onOverlay(handler) {
      els.overlayBtn.addEventListener('click', handler);
    },
    onCoach(handler) {
      els.coachNext.addEventListener('click', handler);
    },
    onFullscreen(handler) {
      els.full.addEventListener('click', handler);
    },
    showOverlay(title, body, btn, seed) {
      els.overlayTitle.textContent = title;
      els.overlayBody.textContent = body;
      els.overlayBtn.textContent = btn;
      els.overlaySeed.textContent = seed ? `Seed ${seed}` : '';
      els.diffRow.style.display = btn === 'PLAY' || btn === 'PLAY AGAIN' ? 'flex' : 'none';
      els.overlay.classList.add('show');
    },
    hideOverlay() {
      els.overlay.classList.remove('show');
    },
    showCoach(text) {
      els.coachText.textContent = text;
      els.coach.classList.add('show');
    },
    hideCoach() {
      els.coach.classList.remove('show');
    },
    showIosTip(show) {
      els.iosTip.classList.toggle('show', show);
    },
    sync(game) {
      els.round.textContent = `R${game.round} ${game.score.player}-${game.score.ai}`;
      els.turn.textContent = turnLabel(game);
      els.timer.textContent = game.timerLeft > 0 ? String(Math.ceil(game.timerLeft)) : '—';
      const wind = game.wind ?? 0;
      els.wind.querySelector('b').textContent = wind === 0 ? 'WIND 0' : `WIND ${Math.abs(wind).toFixed(1)}`;
      els.windPips.style.width = `${Math.min(100, Math.abs(wind) * 14)}%`;
      els.wind.classList.toggle('left', wind < 0);
      const portrait = window.innerHeight > window.innerWidth;
      els.rotate.classList.toggle('show', portrait);
      const overlayUp = els.overlay.classList.contains('show')
        || game.machine.state === 'MENU'
        || game.machine.state === 'ROUND_END'
        || game.machine.state === 'MATCH_END';
      els.controls.classList.toggle('hidden', overlayUp);

      const playerTurn = game.activeId === 'player'
        && ['MOVE', 'AIM'].includes(game.machine.state);
      const moving = playerTurn && game.machine.state === 'MOVE';
      const aiming = playerTurn && (game.machine.state === 'AIM' || game.machine.state === 'MOVE');
      for (const btn of els.buttons) {
        const act = btn.dataset.act;
        if (act === 'left' || act === 'right') btn.disabled = !moving;
        else if (act === 'fire') btn.disabled = !playerTurn;
        else btn.disabled = !aiming;
      }

      if (!game.tanks) return;
      const player = game.tanks.player;
      els.fuel.style.width = `${(player.fuel / game.config.tank.fuelPerTurn) * 100}%`;
      const active = game.activeTank();
      els.angle.textContent = `${Math.round(active.angleDeg)}°`;
      els.powerVal.textContent = `${Math.round(active.power)}%`;
      els.power.style.width = `${active.power}%`;
    },
  };
}

function turnLabel(game) {
  const phase = game.machine.state;
  if (phase === 'MENU') return 'MENU';
  if (phase === 'ROUND_END' || phase === 'MATCH_END') return 'ROUND OVER';
  if (game.activeId === 'ai') return 'ENEMY TURN';
  return 'YOUR TURN';
}
