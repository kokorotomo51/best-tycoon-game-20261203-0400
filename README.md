[![make.fun](https://make.fun/badge/best-tycoon-game-20261203-0400.svg)](https://make.fun/bounty/best-tycoon-game-20261203-0400)
[![rank](https://make.fun/badge/best-tycoon-game-20261203-0400/kokorotomo51/best-tycoon-game-20261203-0400/rank.svg)](https://make.fun/bounty/best-tycoon-game-20261203-0400)
[![reward](https://make.fun/badge/best-tycoon-game-20261203-0400/kokorotomo51/best-tycoon-game-20261203-0400/reward.svg)](https://make.fun/bounty/best-tycoon-game-20261203-0400)

# Ember Lane — a night-market tycoon

Bounty: https://make.fun/bounty/best-tycoon-game-20261203-0400

Build stalls on eight plots along a lantern-lit lane, feed the crowds that
stroll it, and grow a quiet street into the night market everyone talks
about. Customers queue, pay, and leave happy or walk away angry; rain
thins the crowds, festivals double them, and every finished day lands in
the ledger with its income, upkeep, wages and restock costs.

## How to play

Open `game/index.html` in a desktop browser (or serve `game/` with any
static server). No network, no build step, no libraries.

- Click an empty plot and pick a stall: five types, each with its own
  build cost, upkeep, price, serving speed, stock and appeal.
- Click a stall to change its price, upgrade it, restock it, or hire a
  hawker to serve its queue faster.
- Tea houses lift the appeal of the stalls beside them. Higher prices
  earn more per sale but turn browsers away.
- Keys: `L` ledger, `Space` pause, `H` help, `Esc` close, `1/2/3` speed.
- Reach the goal stars and savings to become a Lane Legend. Debt ends
  the run, so mind the rainy days.

## Layout

- `game/index.html` — the page; `game/src/` holds the game's own
  modules, one job each: `random.js` (seeded randomness), `economy.js`
  (stalls, prices, demand), `state.js` (the run and its actions),
  `customers.js` (queues and payments), `staff.js` (hawker assignment),
  `render.js` (the canvas scene), `screens.js` (panels and the ledger),
  `input.js` (mouse and keyboard), `audio.js` (procedural sound),
  `shots.js` (staged scenes and the self-test), `sim.js` (the fixed
  simulation step) and `main.js` (boot and the main loop).
- `main.ts` — the hand-in program: copies `game/` and `screenshots/`
  to the output directory and writes `dossier.json`.
- `screenshots/` — four renders of the game's own code: the title
  screen, the plot with its build menu, the staff view mid-rush, and
  the ledger.

## Verify it

Serve `game/` and open `?selftest=1800` to step the simulation 1800
fixed ticks headlessly and read the result from the page. Every run is
seeded and the simulation advances on a fixed 60 Hz step, so the same
seed plays out the same way every time.

## License

MIT — see `LICENSE`.
