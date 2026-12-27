# Lowtide

An original last-diver-standing game for the browser. Drop onto a drained seabed, loot giant clams, harvest coral for scrap, build walls and ramps, and outlast eleven bots before the sea closes back in. Works with mouse and keyboard or touch.

The bots are not scripted. Each one is a small neural network that learned by playing full matches (PPO), mostly against copies of itself.

## Run it

Serve the repository root and open `/lowtide/`, for example `python3 -m http.server`, then http://localhost:8000/lowtide/. There is no build step.

## Files

| File | What it does |
|---|---|
| `sim.js` | Match rules, plus what a bot can sense. No graphics, so it also runs in training |
| `net.js`, `ppo.js` | The neural network and the learning algorithm |
| `game.js`, `art.js`, `index.html` | Graphics, controls, screens, live training screen |
| `worker.js` | Background training in the browser |
| `train.mjs`, `brains.mjs` | Train in Node, then write `brains.json` |
| `eval.mjs`, `test.mjs` | Measure the bots, check the rules |

## Train the bots

    node lowtide/train.mjs 30     # minutes; add --resume to continue the last run
    node lowtide/brains.mjs       # save four stages for the game
    node lowtide/eval.mjs         # measure them

A bot senses its own state, the two nearest rivals it can see (or hear within 14 units), where a rival was last seen, the last hit, the nearest clam and coral, the tide, and seven feelers for walls. It never sees through walls. It picks an action 7.5 times a second.

It is rewarded for damage, takedowns, loot, scrap, healing, outlasting others, winning, near misses with a gun, and cover that absorbs shots. It loses points for taking damage, standing in the sea, wild shots and going down.

## How good are they?

The shipped "Fully trained" bots learned from 18,804 matches. The first 8,892 were pure self-play. After that, about a third of matches also included a simple hand-written bot with near-perfect aim, which had been beating them.

Share of 200 matches won, with six divers from each side:

| Fully trained against | Won |
|---|---|
| Untrained | 100% |
| Beginner (300 matches) | 99% |
| Practised (3,900 matches) | 83% |
| Hand-written bot (seen in training) | 76%, up from 10% before it was added to training |
