# TOPPLEWORKS — build it, break it

[![make.fun](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/0xgabiru/physics-sandbox/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/0xgabiru/physics-sandbox/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)

A 2D physics sandbox game for the [make.fun bounty](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300): build structures from wooden beams and steel balls, then test them — raise a tower to the sky line, bridge a gap and roll a test ball across, or knock every red target down with a wrecking ball. The physics is a small verlet point-stick engine written for this game (no library): beams snap when stretched too far, so towers really collapse.

## How to play

- **Beam [1]** — drag from one point to another to place a wooden beam (snaps to grid and joints).
- **Ball [2]** — click to drop a steel ball.
- **Wreck [3]** — click to hang a wrecking ball from the crane; drag the ball and release to swing it.
- **Erase [4]** — click a beam or ball to remove it.
- **Space** — pause / resume the simulation. Build while paused, then press play to test.
- **C** — clear the arena. **G** — switch challenge. **T** — roll the test ball (SPAN goal).

## Challenges

- **SKYLINE** — build a tower that reaches the dashed sky line and holds for 3 seconds.
- **SPAN** — bridge the gap between the two platforms, then TEST: the ball must reach the far side.
- **TOPPLE** — knock all four red star targets down with 3 wrecking balls.

## Play locally

```sh
node serve.ts
# open http://localhost:8080 in desktop Chrome
```

Screenshots are deterministic renders of the game itself: `http://localhost:8080/?shot=cover` (and `flight`, `build`, `tower`).

## Hand in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` copies `game/` and `screenshots/` to `/output` and writes `dossier.json` with the kit's vendored library.
