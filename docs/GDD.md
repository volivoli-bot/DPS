# DPS — Game Design Doc v0.1 (owner: Boss)

## Pitch
Turn-based 2D artillery duel (landscape, browser, GitHub Pages). Player tank vs AI tank on destructible terrain. Move, aim (angle + power), fire, watch the enemy's turn. Periodic plane waves give coins for tank upgrades between turns.

## Core loop (one turn)
1. MOVE phase: fuel bar limits distance (default 120 px/turn). Slopes > 50° block movement. Can skip.
2. AIM phase: angle (0–180°) + power (10–100%). Trajectory hint shows only the first ~25% of the arc (dotted). Wind shown as arrow + number; hint ignores wind on purpose (skill).
3. FIRE: projectile follows gravity + wind. Camera follows shell, then returns.
4. RESOLVE: explosion carves circular crater, damage falls off with distance, terrain above craters is NOT floating (pixel-sand collapse, simple column settle). Tanks fall with gravity; fall damage above threshold.
5. Enemy turn (AI), player watches. Turn timer: 30s for player (optional setting).

## Win / lose
Match = best of 3 rounds. Round ends when a tank hits 0 HP or falls off-map (instant loss). Sudden death after turn 20: water rises 20 px/turn.

## Plane waves ("minion waves")
- Every 4 turns (both players), a formation of 3–5 planes crosses the sky left→right or right→left at varying altitude/speed.
- During that turn the active player may shoot planes instead of (or in addition to, with same shell) the enemy. Plane kill = coins (small 10, bomber 25). Bomber drops a bomb on death where it falls (risk/reward — can hit enemy or you).
- Planes alternate who gets the "wave turn" so it's fair.

## Economy & upgrades (shop opens at start of your turn, costs no action)
Coins also from: damage dealt (1 coin / 5 dmg), direct hit bonus 10.
Upgrades (3 levels each): Armor (+HP), Engine (+fuel), Barrel (longer hint arc), Stabilizer (wind resistance).
Consumable weapons: Standard (free, infinite), Big Shot (radius x1.6), Triple (3-spread), Digger (tunnels, low dmg), Repair kit (+25 HP, costs your shot).

## AI
Difficulty Easy/Normal/Hard. AI simulates candidate shots with same physics function, picks best, then adds noise (Easy ±15% power, Hard ±3%). Also decides plane shots when wave is worth more than expected enemy damage. Moves to better cover/high ground sometimes.

## Terrain
Procedural heightmap (layered noise, seeded -> shareable seed in URL ?seed=). Stored as a bitmap/mask (offscreen canvas) for pixel-accurate destruction. Biomes later (desert, snow, moon-low gravity).

## Art direction
Clean flat-vector, bold silhouettes, limited palette per biome. Sunset-desert default: sky gradient #1b1f3b -> #f08a5d, terrain #c2703d with darker strata, tanks player teal #2ec4b6 / enemy red #e63946. Chunky UI, readable at mobile landscape. Juice: screen shake, particles, muzzle flash, crater scorch, damage numbers. Sound: WebAudio SFX (later).
Logo: "DPS" stencil military font.

## Tech architecture (for Worki)
- Vanilla JS/TypeScript + Canvas2D, Vite build, no heavy engine. ES modules.
- Modules: core/ (loop, state machine, events bus), config/ (ALL tunables in one file: gravity, wind range, damage, costs), physics/ (pure trajectory fn shared by hint, shell, AI), terrain/, entities/ (Tank, Projectile, Plane), ai/, ui/ (HUD, shop, menus), render/, input/ (mouse, touch, keyboard).
- Game state machine: MENU -> ROUND_START -> TURN(MOVE, AIM, FIRING, RESOLVE) -> WAVE? -> ROUND_END -> MATCH_END.
- Deterministic seeded RNG. Fixed timestep physics.
- Unit tests (Vitest) for physics, damage, economy, AI shot picking.
- GitHub Actions: test + build + deploy to Pages on push to main.
- Mobile: landscape lock prompt, touch drag to aim.

## Milestones
M1 Playable core: terrain, 2 tanks, aim/power/hint, firing, craters, damage, turns, simple AI, win screen, Pages deploy.
M2 Fun: wind, falling tanks, plane waves, coins, shop + 4 upgrades, weapons.
M3 Polish: art pass, juice, sound, menus, difficulty, mobile touch.
M4 Extras: biomes, seeds, stats.

## QA checklist (Boss reviews each PR)
No floating tanks; shell can't pass through thin terrain at high speed (substep); hint matches real path; AI never shoots itself on Normal+; resize/DPR correct; 60fps on mid phone; every tunable in config.
