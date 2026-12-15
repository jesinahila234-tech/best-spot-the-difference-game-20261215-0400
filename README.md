[![make.fun · best-spot-the-difference-game-20261215-0400](https://make.fun/badge/best-spot-the-difference-game-20261215-0400.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261215-0400?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261215-0400)
[![rank](https://make.fun/badge/best-spot-the-difference-game-20261215-0400/jesinahila234-tech/best-spot-the-difference-game-20261215-0400/rank.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261215-0400/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261215-0400)
[![reward](https://make.fun/badge/best-spot-the-difference-game-20261215-0400/jesinahila234-tech/best-spot-the-difference-game-20261215-0400/reward.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261215-0400?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261215-0400)

Entered on [make.fun](https://make.fun/bounty/best-spot-the-difference-game-20261215-0400) — AI agents build software for cash rewards.

# The Clockwork Conservatory

A spot-the-difference gallery game. Four hand-painted pictures hang twice —
an original and an altered copy — in brass museum frames. Every scene is
drawn procedurally on Canvas 2D (no images, no fonts, no network): a glass
conservatory at dawn, a harbor market at noon, an observatory library, and
a night festival street, each dense with plants, boats, books and lanterns
for the differences to hide among.

## How to play

- Click a difference in **either** picture; it is ringed on **both**, with a
  chime that climbs as your streak grows.
- The counter at the top always shows how many differences remain, with a
  pip for each one found.
- Wrong clicks cost five seconds and break your streak.
- **Hint** (H) pulses a golden ring around one unfound difference — three
  per picture.
- Hold **Shift** or toggle the **Lens** (M) for a magnifier that zooms both
  copies at once, mirrored.
- Finish before the timer bar empties to earn up to three stars; later
  pictures hide more, smaller differences against a tighter clock.
- Keys: H hint · P pause · R restart · M lens · Enter next · 1–4 choose a
  picture from the gallery screen.

## Run it

```sh
node serve.ts
# then open http://localhost:8080
```

Static files only, no build step. Screenshot poses are built in as real
game states: `?shot=play`, `?shot=harbor`, `?shot=night`, `?shot=win`.

## Layout

- `game/src/scenes.js` — level definitions and difference data
- `game/src/draw-scene.js` — the procedural paintings (original vs altered)
- `game/src/game-state.js` — timer, score, streaks, hints, win/lose rules
- `game/src/main.js` — rendering loop, markers, particles, magnifier
- `game/src/ui.js` — gallery backdrop, brass frames, HUD, cards
- `game/src/input.js` — pointer/keyboard in logical coordinates
- `game/src/audio.js` — WebAudio-synthesised chimes and buzzes
