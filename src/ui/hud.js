export function createHud(root) {
  root.innerHTML = `
    <div class="hud-top">
      <div class="logo">DPS</div>
      <div class="wind-gauge" id="hud-wind">
        <span>◀</span><b>WIND</b><span>▶</span><i id="hud-wind-pips"></i>
      </div>
      <div class="turn-banner" id="hud-turn">YOUR TURN</div>
      <div class="team-hp" id="team-hp"><i id="team-player"></i><i id="team-ai"></i></div>
      <div class="stat" id="hud-round"><canvas class="hud-icon" id="icon-trophy" width="18" height="18"></canvas><span id="hud-round-text">R1 0-0</span></div>
      <div class="stat" id="hud-coins"><canvas class="hud-icon" id="icon-coin" width="18" height="18"></canvas><span id="hud-coins-text">0c</span></div>
      <div class="stat" id="hud-timer"><canvas class="hud-icon" id="icon-clock" width="18" height="18"></canvas><span id="hud-timer-text">45</span></div>
      <button type="button" class="icon-btn" id="hud-full" title="Fullscreen">⛶</button>
    </div>
    <div class="controls">
      <div class="move-pad">
        <div class="move-btns">
          <button type="button" data-act="left" class="hold round">◀</button>
          <button type="button" data-act="right" class="hold round">▶</button>
        </div>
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
        <div class="weapon-slot">
          <button type="button" id="hud-weapon" class="weapon-btn">BAZOOKA ∞</button>
          <div class="fuse-row" id="hud-fuse">
            <button type="button" data-fuse="1">1</button>
            <button type="button" data-fuse="2">2</button>
            <button type="button" data-fuse="3" class="sel">3</button>
            <button type="button" data-fuse="4">4</button>
            <button type="button" data-fuse="5">5</button>
          </div>
        </div>
        <button type="button" data-act="fire" class="fire">FIRE</button>
      </div>
    </div>
    <div class="weapon-menu" id="weapon-menu"></div>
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

  drawHudIcon(root.querySelector('#icon-trophy'), 'trophy');
  drawHudIcon(root.querySelector('#icon-coin'), 'coin');
  drawHudIcon(root.querySelector('#icon-clock'), 'clock');

  const els = {
    round: root.querySelector('#hud-round-text'),
    turn: root.querySelector('#hud-turn'),
    timer: root.querySelector('#hud-timer-text'),
    coins: root.querySelector('#hud-coins-text'),
    weaponBtn: root.querySelector('#hud-weapon'),
    weaponMenu: root.querySelector('#weapon-menu'),
    fuseRow: root.querySelector('#hud-fuse'),
    weaponBar: root.querySelector('.weapon-slot'),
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
    onWeaponMenu(handler) {
      els.weaponBtn.addEventListener('click', handler);
    },
    onWeaponPick(handler) {
      els.weaponMenu.addEventListener('click', (ev) => {
        const btn = ev.target.closest('[data-weapon]');
        if (btn) handler(btn.dataset.weapon);
      });
    },
    onFuse(handler) {
      els.fuseRow.addEventListener('click', (ev) => {
        const btn = ev.target.closest('[data-fuse]');
        if (btn) handler(Number(btn.dataset.fuse));
      });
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
    showCoach(text, anchor = 'move') {
      els.coachText.textContent = text;
      els.coach.classList.remove('anchor-move', 'anchor-aim', 'anchor-fire');
      els.coach.classList.add('show', `anchor-${anchor}`);
    },
    hideCoach() {
      els.coach.classList.remove('show');
    },
    showIosTip(show) {
      els.iosTip.classList.toggle('show', show);
    },
    sync(game) {
      els.round.textContent = `R${game.round} ${game.score.player}-${game.score.ai}`;
      const playerHp = game.units ? game.units.filter((t) => t.side === 'player').reduce((s, t) => s + Math.max(0, t.hp), 0) : 0;
      const aiHp = game.units ? game.units.filter((t) => t.side === 'ai').reduce((s, t) => s + Math.max(0, t.hp), 0) : 0;
      const maxTeam = Math.max(1, (game.config.match.tanksPerSide ?? 1) * game.config.tank.maxHp);
      const playerBar = document.getElementById('team-player');
      const aiBar = document.getElementById('team-ai');
      if (playerBar && aiBar) {
        playerBar.style.width = `${(playerHp / maxTeam) * 50}%`;
        aiBar.style.width = `${(aiHp / maxTeam) * 50}%`;
      }
      els.coins.textContent = `${game.wallets?.player?.coins ?? 0}c`;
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
      if (els.weaponBar) els.weaponBar.classList.toggle('hidden', overlayUp);
      syncWeapons(game, overlayUp);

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
      const player = game.activeId === 'player' ? game.activeTank() : game.tanks.player;
      els.fuel.style.width = `${(player.fuel / game.config.tank.fuelPerTurn) * 100}%`;
      const active = game.activeTank();
      els.angle.textContent = `${Math.round(active.angleDeg)}°`;
      els.powerVal.textContent = `${Math.round(active.power)}%`;
      els.power.style.width = `${active.power}%`;
    },
  };
}

function drawHudIcon(canvas, kind) {
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, 18, 18);
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = '#1d1b2e';
  ctx.fillStyle = '#f4d35e';
  if (kind === 'trophy') {
    ctx.beginPath();
    ctx.moveTo(5, 3);
    ctx.lineTo(13, 3);
    ctx.lineTo(12, 9);
    ctx.quadraticCurveTo(9, 12, 6, 9);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillRect(8, 11, 2, 3);
    ctx.fillRect(6, 14, 6, 2);
    ctx.beginPath();
    ctx.arc(4.5, 6, 2.2, Math.PI * 0.5, Math.PI * 1.5);
    ctx.arc(13.5, 6, 2.2, Math.PI * 1.5, Math.PI * 0.5);
    ctx.stroke();
  } else if (kind === 'clock') {
    ctx.beginPath();
    ctx.arc(9, 9, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(9, 9);
    ctx.lineTo(9, 5);
    ctx.moveTo(9, 9);
    ctx.lineTo(12, 10);
    ctx.stroke();
  } else if (kind === 'coin') {
    ctx.beginPath();
    ctx.arc(9, 9, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#1d1b2e';
    ctx.font = '700 9px Trebuchet MS, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('$', 9, 12);
  }
}

function syncWeapons(game, overlayUp) {
  const menu = document.getElementById('weapon-menu');
  const btn = document.getElementById('hud-weapon');
  const fuse = document.getElementById('hud-fuse');
  if (!menu || !game.ammo) return;
  const id = game.weaponId?.player ?? 'bazooka';
  const spec = game.config.weapons.list[id];
  const count = game.ammo.player[id];
  btn.textContent = `${spec.name.toUpperCase()} ${Number.isFinite(count) ? count : '∞'}`;
  fuse.classList.toggle('show', id === 'grenade' && !overlayUp);
  for (const b of fuse.querySelectorAll('[data-fuse]')) {
    b.classList.toggle('sel', Number(b.dataset.fuse) === game.fuse);
  }
  const open = Boolean(game.weaponMenu) && !overlayUp;
  menu.classList.toggle('show', open);
  if (!open) {
    menu.dataset.sig = '';
    return;
  }
  const sig = `${id}:${JSON.stringify(game.ammo.player)}`;
  if (menu.dataset.sig === sig) return;
  menu.dataset.sig = sig;
  menu.innerHTML = Object.values(game.config.weapons.list).map((weapon) => {
    const ammo = game.ammo.player[weapon.id];
    const label = Number.isFinite(ammo) ? ammo : '∞';
    const disabled = ammo !== Infinity && ammo <= 0 ? 'disabled' : '';
    const sel = weapon.id === id ? 'sel' : '';
    return `<button type="button" data-weapon="${weapon.id}" class="${sel}" ${disabled}><b>${weapon.name}</b><span>${label}</span></button>`;
  }).join('');
}

function turnLabel(game) {
  const phase = game.machine.state;
  if (phase === 'MENU') return 'MENU';
  if (phase === 'ROUND_END' || phase === 'MATCH_END') return 'ROUND OVER';
  if (phase === 'WAVE' || game.banner === 'PLANES') return 'PLANES';
  if (game.activeId === 'ai') return 'ENEMY TURN';
  return 'YOUR TURN';
}
