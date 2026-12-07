# Tiny Pitch 5v5

[![make.fun bounty](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/luckyyesno/soccer-game/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/luckyyesno/soccer-game/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)

A tiny arcade soccer game — 5v5, top-down, one 3-minute match — built for
make.fun's ["Make the best soccer game"](https://make.fun/bounty/best-soccer-game-20261207-1600)
bounty. No build step, no network requests: serve `game/` from any static
server and play in desktop Chrome.

## How to play

You are **TINY FC** (teal) against **CORAL UTD** (coral). Win the 3-minute match.

| Input | Action |
| --- | --- |
| WASD / arrow keys | Move (the ring marks the player you control) |
| J or Space | Pass to a teammate in your running direction |
| Hold K, release | Shoot — longer hold, harder shot |
| L or Shift | Sprint (drains stamina, shown under the player) |
| Mouse click | Pass toward the click · right-click / double-click shoots |
| Touch | Left-half joystick to move, PASS / SHOOT buttons |
| M | Mute · R restarts after full time |

The computer presses, covers the shooting lane and dives with its keeper;
your keeper does the same. Goals bring a crowd surge and confetti, then a
fresh kickoff. Out-of-bounds restarts with a throw-in.

## Structure

- `game/src/config.js` — pitch size, rules and tuning constants
- `game/src/input.js` — keyboard, mouse and touch input
- `game/src/audio.js` — all sound synthesized with WebAudio, no audio files
- `game/src/pitch.js` — pitch, markings, goals, crowd and confetti
- `game/src/ball.js` — ball physics, post bounces, pass targets, trail
- `game/src/players.js` — formations, control switching, stamina and AI
- `game/src/match.js` — kickoff, goals, throw-ins, clock and full time
- `game/src/render.js` — one frame: pitch, players, ball, HUD and banners
- `game/src/main.js` — boot and the fixed-step main loop

`main.ts` hands the game in: it copies `game/` and `screenshots/` into the
output directory and writes `dossier.json` with `buildDossier` from the kit's
`vendor/makefun-game.ts` (Node 22+, standard library only).

## License

MIT — see [LICENSE](LICENSE).
