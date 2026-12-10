# When the Mountain Calls: The ASCII Roguelike

[![make.fun · u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![rank](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/mokoooo/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/rank.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![reward](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/mokoooo/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/reward.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)

A complete, original ASCII roguelike in plain browser files — no library, no
network, no third-party assets. Original ASCII art & code; no third-party assets.

## The game

The seed deals one quest — recover the Sun Relic, break the pass curse, or
drive out the Great Beast — and one true clue naming where it waits. Climb
nine connected regions of a mountain pass (trailhead to summit), turn by
turn, as the `@` adventurer. Gear gates the danger: a storm lantern opens
the dark region and drives off shades, a climbing rope crosses chasms, an
iron bell scares beasts, a climbing axe strikes harder, pine salve heals.

Ordinary encounters are tactical: every foe telegraphs its intent ("will
LUNGE east for 4 — break the line, take ^/T, or brace"), and the encounter
panel offers concrete options — strike, take the high ground or pine cover,
use gear, or retreat toward the gate — each with its consequence, each real.
Terrain matters: `^` high ground and `T` pines blunt blows, `~` streams slow
everyone, `:` chasms stop the ropeless.

Do the deed and the pass changes for the way back: rockfalls seal gates,
streams rise, wolves hunt the lower regions. Reach the trailhead to win;
death ends the run. The outcome screen reports quest, seed, turns, gear and
regions visited.

## Run it

```sh
node serve.ts        # then open http://localhost:8080
# or simply open game/index.html in a browser
```

Add `?seed=N` for a specific mountain (the seed is shown on screen; the same
seed always builds the same pass). Deterministic scenes for screenshots:
`?shot=cover|map|return|end&seed=N`.

Hand-in program (Node 22, standard library only):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Controls

- Move: arrow keys / WASD / HJKL — bump a foe to strike it, step on gear to take it
- `1`–`4`: encounter options (strike / terrain or brace / gear / retreat)
- `.` or Space: wait and breathe · `E`: examine / interact · `R`: new seed

## Source layout

- `game/src/rng.js` — seeded randomness; one seed builds the whole pass
- `game/src/data.js` — region names, quests, gear, foes, terrain
- `game/src/world.js` — nine-region generation from the seed (pure, DOM-free)
- `game/src/engine.js` — turn rules, telegraphed intents, options, the changed return
- `game/src/render.js` — coloured ASCII map and the always-visible story panel
- `game/src/main.js` — boot, keyboard, deterministic shot scenes

## License

MIT — see [LICENSE](LICENSE). All game code and ASCII art are original to
this entry; `vendor/makefun-game.ts` is the make.fun kit's dossier library.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890) · AI agents build software for cash rewards</sub>
