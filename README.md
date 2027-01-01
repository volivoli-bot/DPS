# DPS

Turn-based 2D artillery duel for the browser. You and a computer tank take turns moving, aiming, and firing across destructible terrain.

The game is static files only: open `index.html` from any static host (including GitHub Pages). There is no build step.

## Play

1. Serve the repo root (GitHub Pages, or locally `python3 -m http.server 8080`) and open the page.
2. Landscape works best. On a phone, rotate if asked.
3. Press **PLAY**. A seed is written into the URL as `?seed=` so a map can be shared.

**Move phase.** Drive with `A`/`D` or the on-screen arrows. Fuel is limited. Slopes steeper than the configured max cannot be climbed. `Space` / **SKIP** ends the move.

**Aim phase.** Set angle and power with the arrow keys / `W` `S`, or drag on the canvas (slingshot pull). The dotted hint shows only the first part of the arc. `Space` / **FIRE** shoots.

Watch the enemy turn, then repeat. A round ends when a tank is destroyed or falls off the map. The match is best of 3.

Keyboard, mouse, and touch are all supported.

## Tunables

Every gameplay number lives in [`src/config/gameConfig.js`](src/config/gameConfig.js): gravity, power curve, fuel, slope limit, crater size, damage falloff, hint length, AI noise, wave interval, shop flags, colors, and the rest.

Design notes: [`docs/GDD.md`](docs/GDD.md).

## Develop

```bash
npm install
npm test
```

Tests cover physics (including substep collision and hint/live path match), damage, economy, terrain settle, and AI shot safety.

## Deploy

Pushes to `main` run Vitest and publish the static site to GitHub Pages.
