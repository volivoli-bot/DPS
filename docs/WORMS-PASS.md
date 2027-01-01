# DPS "Worms pass" design addendum (Boss) — owner 2027-01-01: more entertaining, dynamic map with objects, much closer to Worms
Build AFTER FIX-M1 is signed off; replaces old M2 order.

## Map
- Island maps: land floats over deep water on both sides and below. Water = instant death (knockback into water is the main kill drama).
- Wider world (2x–3x screen): camera pans/zooms (pinch + drag on mobile, wheel on desktop), auto-follows shells.
- Shapes from templates + noise: hills, overhangs, caves/tunnels, floating islets, bridges (breakable girders).
- Themes later: desert (default), snow, junkyard, moon (low gravity).

## Objects on the map
- Oil barrels: explode when hit (chain reactions).
- Mines: scattered, arm after 2 s proximity, tick then blow.
- Crates dropped by parachute every turn-ish: weapon crate, health crate (+25), coin crate. Shootable mid-air.
- Scenery that breaks: trees, rocks, signs, wrecked cars (cosmetic + blocks shots until destroyed).
- Planes wave stays (coins), plus occasional bomber that carpet-bombs a random strip.

## Physics feel
- Knockback: explosions push tanks (can slide/flip, fall into water). Fall damage.
- Bouncing projectiles (grenade) and wind on everything light.

## Weapons (Worms-style, start with 6)
Bazooka (wind-affected, default), Grenade (bounces, 3 s fuse settable 1–5), Cluster bomb, Air strike (pick a spot, 5 bombs from above), Dynamite/drop mine (placed next to tank), Teleport (move anywhere, uses turn). Later: homing missile, holy-bomb-style super weapon, drill.
Weapon menu: grid of icons with ammo counts; crates add ammo.

## Teams
Default proposal: 3 tanks per side (owner decides), cycle through them each turn, team HP bar total.

## Comedy / juice
Tanks have names + short speech bubbles ("Oops", "Revenge!"), taunt at turn start, sad flag when destroyed, grave marker. Slow-mo on killing blows, camera zoom on big explosions, sound effects.

## Turn rules
Turn timer 45 s; after firing, 3 s retreat time to move. Sudden death: water rises each turn after turn 20.

## Order
W1 island map + water death + knockback + camera pan/zoom.
W2 barrels, mines, crates, breakable scenery.
W3 weapon menu + 6 weapons.
W4 teams + personality/juice + sound.
