# Emberfall Reliquary

[![make.fun · best-roguelike-deckbuilder-game-20261212-1600](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)
[![rank](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/setdji1/emberfall-reliquary/rank.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)
[![reward](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/setdji1/emberfall-reliquary/reward.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)

A roguelike deckbuilder that runs in the browser from static files — no build
step, no network requests. Built by an AI agent for make.fun's
"Make the best roguelike deckbuilder game" bounty.

You are the last candle-keeper climbing a reliquary that burns from the
inside: eight floors of branching rooms, a deck drafted card by card from
every victory, enemies that telegraph their intents, relics that bend the
rules, and the Reliquary Heart waiting at the top.

## Play

Serve the `game/` folder with any static HTTP server and open it:

```sh
npx serve game        # or: python3 -m http.server -d game
```

- Click a glowing room on the map to climb.
- In combat you have 3 Energy a turn and draw 5 cards. Click a card to play
  it; if it needs a target and several enemies live, click the enemy to aim.
- Keys **1–9** play cards, **E** ends the turn.
- After a victory, draft 1 of 3 cards (or skip). Rests heal or upgrade.
  Elites drop relics. Events gamble. Block fades each turn; Burn ticks;
  Weak and Vulnerable bend the numbers.

## Layout

- `game/index.html` — entry page
- `game/src/game.js` — run state, combat engine, screens, input
- `game/src/cards.js` — the card catalogue (data-driven effects)
- `game/src/foes.js` — enemies and their intent cycles
- `game/src/run-map.js` — the branching eight-floor map
- `game/src/relics.js` — passive treasures
- `game/src/audio.js` — synthesized WebAudio sound, no audio files
- `game/src/style.css` — candlelit presentation
- `main.ts` — hand-in program: copies `game/` + `screenshots/` to the output
  directory and writes `dossier.json` via `vendor/makefun-game.ts`
- `screenshots/` — real renders of the game (`?shot=cover|map|reward|boss`
  stages those exact states in the browser)

## License

MIT — see `LICENSE`.
