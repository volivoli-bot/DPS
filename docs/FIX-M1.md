# DPS M1 fix spec (Boss) — owner feedback 2027-01-01: "can't go back, can't find power/angle, design horrendous, Safari UI bars"

## 1. Controls (must be obvious with zero explanation)
- Movement: two big hold-to-move buttons ◀ ▶ bottom-left, BOTH directions work, tank turns to face direction. Keyboard A/D + arrows. Verify reverse works on slopes (bug: can only go forward).
- Aim: always-visible on-screen panel bottom-right:
  - ANGLE: big − / + buttons (hold to repeat) + value in degrees. Keyboard ↑/↓.
  - POWER: big − / + buttons (hold to repeat) + horizontal power bar. Keyboard W/S or PageUp/Down.
  - Big FIRE button. Space/Enter.
- Optional drag aim stays, but fix aimFromDrag: current sign mix (ay = -pullY, dist from mixed sources) gives wrong angles. Simple rule: drag from the tank; direction = angle, length = power; show a live arrow while dragging.
- First-time 3-step tutorial tooltips (move → aim → fire), dismissable, remembered in localStorage.
- Buttons min 56px touch targets, disabled/greyed when it's enemy turn, clear "YOUR TURN / ENEMY TURN" banner.

## 2. Mobile / iPhone Safari
- iOS Safari cannot hide its bars from a web page. Solutions:
  a) Add web manifest (display: fullscreen, orientation: landscape) + keep apple-mobile-web-app-capable → "Add to Home Screen" launches full screen. Show a one-time hint on iOS: "For full screen: Share ▸ Add to Home Screen".
  b) Layout uses 100dvh + env(safe-area-inset-*) so nothing is hidden under bars/notch; canvas letterboxes to fit visible area.
  c) Portrait → "Rotate your phone" overlay.
  d) Fullscreen API button for Android/desktop.
- Test at 844x390 (iPhone landscape with bars ≈ 844x330) and 1280x720.

## 3. Art pass (Boss art direction)
- Style: bold flat cartoon, thick dark outlines (#1d1b2e, 3px), soft cel shading, rounded shapes. Think "Worms/Tank Stars" readability.
- Sky: 3-stop sunset gradient + big soft sun + 2 parallax layers (far mountains #3b2f5c, mid dunes #7a3f4f) + drifting clouds.
- Terrain: top grass/sand lip 6px lighter (#e9a15a), body #c2703d, strata bands, dark rim along crater edges, small rocks.
- Tanks: chunky body with treads (animated when moving), turret dome, thick barrel that rotates; player teal #2ec4b6, enemy red #e63946, white outline, name+HP bar floating above each tank (not only top bar).
- Shell: glowing dot with short trail. Explosion: flash + expanding ring + debris + smoke puffs + screen shake. Damage numbers pop up.
- HUD: top center wind gauge (arrow + strength), turn banner; compact HP under each tank; rounded dark-glass panels, font "Black Ops One" or "Russo One" (Google Fonts) for titles, system sans for numbers. Remove SEED / debug pills from the main HUD (move to menu).
- Start menu: big DPS logo over the live battlefield, PLAY + difficulty selector.

## Acceptance (Boss QA before owner sees it)
- Screenshot at 1280x720 and 844x390 of: menu, your turn, aiming, explosion, enemy turn, win screen.
- Can move both ways, change angle and power with buttons and keyboard, fire, without reading anything.
- No console errors. Tests green.
