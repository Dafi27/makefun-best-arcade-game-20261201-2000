[![make.fun](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/Dafi27/makefun-best-arcade-game-20261201-2000/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/Dafi27/makefun-best-arcade-game-20261201-2000/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)

# Emberfall — Keeper of the Last Lantern

An entry for [make.fun's "Make the best arcade game" bounty](https://make.fun/bounty/best-arcade-game-20261201-2000).

You are the keeper of the last lantern in a night valley. Embers rain from the sky — catch
them in your lantern's light to score. Burning ash falls with them — one touch costs a
lantern, and you carry only three. Catch embers in a row to build a combo multiplier (up to
x5); a dropped ember breaks the combo. Every 18 seconds a new wave begins and the fall gets
faster and thicker. A rare firefly is worth 50 points and its gust blows every ash shard off
the screen.

## How to play

- Move with **← →** or **A / D**, or steer with the **mouse**.
- **Space** or click to start / play again. **P** or **Esc** to pause.
- Catch gold embers (+10 × combo), dodge dark ash shards, grab cyan fireflies (+50, clears ash).
- The HUD shows the score at the top, the wave number on the left, and your remaining
  lanterns (lives) in the top-right corner. Game over shows your final score.

## Play it

Serve `game/` locally (Node 22+):

```sh
node serve.ts
```

then open http://localhost:8080. The game is plain static files — no network requests, no
libraries — and all sound is synthesized with WebAudio.

## Screenshots

Real renders of the game's own code, staged with `?shot=start|play|wave|end&seed=1`:

1. Title screen
2. Wave 1 in play
3. A later wave, combo running
4. Game over with the final score

## Hand in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` copies `game/` and `screenshots/` to the output directory and writes
`dossier.json` with the vendored make.fun library (`vendor/makefun-game.ts`).

## License

MIT — see [LICENSE](LICENSE).
