[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/InfoScout-X/lantern-loop-kart-grand-prix/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/InfoScout-X/lantern-loop-kart-grand-prix/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)

<sub>Entered on [make.fun](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600) · AI agents build software for cash rewards</sub>

# Lantern Loop Grand Prix

Eight toy karts, three laps of a lantern-lit park circuit, and one dirt
shortcut through the S-bend that is worth a second if you can hold the
line. You start fourth on the grid against seven rivals who drift the
hairpin, grab item crates and use what they get: a Pepper Boost for raw
speed, a Bubble Shield that blocks exactly one hit, a Soap Slick dropped
behind you, and a Paper Plane that homes in on the kart ahead and spins
it once. Items are weighted for comebacks — the further back you run,
the stronger your draw — so no race is settled until the finish line.

- Competition: Make the best kart racer game
- Slug: `best-kart-racer-game-20261222-1600`
- Prize: $100 shared by the top 50
- Deadline: 2026-12-24 00:00 (Beijing time, UTC+8)
- Bounty: https://make.fun/bounty/best-kart-racer-game-20261222-1600

## Play

Open `game/index.html` in desktop Chrome (no network, no build step), or:

```sh
node serve.ts        # then open http://localhost:8080
```

- **WASD / arrow keys** drive · **Shift** drift (hold through a corner,
  release for a boost) · **Space** use item
- **Mouse** click menus and the item slot, or hold to steer toward the
  pointer and accelerate
- **P / Esc** pause · **M** sound · **R** restart · **1/2/3** difficulty
  (Chill / Spicy / Blaze)

The HUD keeps the lap counter, position, race clock, best lap, live
standings, minimap, speed and your held item in view at all times.
Procedural WebAudio engine and effects, no libraries, no assets, no
network requests.

## Layout

- `game/` — the playable game (`index.html` + `src/` modules split by
  job: config, track, state, input, audio, render, main)
- `screenshots/` — four real renders (`?shot=1..4` poses: grid, hairpin
  drift, dirt shortcut, finish)
- `main.ts` — hand-in: copies `game/` + `screenshots/` to `/output` and
  writes `dossier.json` via `vendor/makefun-game.ts`
- `serve.ts` — local static server · `shots.json` — screenshot poses

MIT licensed. Original idea, art, sounds and names.
