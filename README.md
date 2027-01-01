# DPS

Turn-based 2D artillery duel for the browser. You and a computer tank take turns moving, aiming, and firing across a destructible island surrounded by water.

The game is static files only: open `index.html` from any static host (including GitHub Pages). There is no build step.

## Play

1. Serve the repo root (GitHub Pages, or locally `python3 -m http.server 8080`) and open the page.
2. Landscape works best. On a phone, rotate if asked.
3. Press **PLAY**. A seed is written into the URL as `?seed=` so a map can be shared.

**Move.** Hold the on-screen ◀ ▶ buttons, or use `A`/`D` and the arrow keys. Both directions work. Fuel is limited. Slopes steeper than the configured max cannot be climbed.

**Aim.** Use the ANGLE − / + and POWER − / + buttons, `↑`/`↓` for angle, and `W`/`S` or Page Up/Down for power. Dragging from the tank still aims. The dotted hint shows only the first part of the arc. **FIRE**, `Space`, or `Enter` shoots.

**Camera.** Drag empty ground or sky to pan. Pinch or use the mouse wheel to zoom. The camera follows the shell, then returns to the active tank.

Watch the enemy turn, then repeat. Wind shifts each turn. A round ends when a side has no tanks left, including tanks knocked into the water. The match is best of 3. Team size is `match.tanksPerSide` in config (default 1).

**Objects.** Oil barrels explode when hit and can chain. Mines arm after 2 seconds, tick when a tank comes close, then blow. Crates parachute in with health, coins, or a weapon pickup. Trees, rocks, signs, and wrecked cars block shots until they break. Every 3 turns a plane wave crosses the sky; shooting a plane awards coins, and bombers can carpet-bomb a strip.

**Teams and juice.** `match.tanksPerSide` sets how many tanks each side fields. Turns cycle through living tanks, and the top bar shows team HP. Tanks have names, taunt at turn start, and leave a grave when destroyed.

**Weapons.** Open the weapon button for Bazooka, Grenade, Cluster, Air strike, Dynamite, and Teleport. Bazooka ammo is unlimited. Grenade fuse is 1–5 seconds. Air strike and Teleport need a tap on the map, then FIRE. Weapon crates add ammo.

Keyboard, mouse, and touch are all supported.

## Tunables

Every gameplay number lives in [`src/config/gameConfig.js`](src/config/gameConfig.js): gravity, power curve, fuel, slope limit, crater size, damage falloff, hint length, AI noise, wave interval, shop flags, colors, and the rest.

Design notes: [`docs/GDD.md`](docs/GDD.md), [`docs/FIX-M1.md`](docs/FIX-M1.md), [`docs/WORMS-PASS.md`](docs/WORMS-PASS.md).

## Develop

```bash
npm install
npm test
```

Tests cover physics (including substep collision and hint/live path match), damage, economy, terrain settle, island water, knockback, camera, team size, map objects, plane coins, and AI shot safety.

## Deploy

Pushes to `main` run Vitest and publish the static site to GitHub Pages.
