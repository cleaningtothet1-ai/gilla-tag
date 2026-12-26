# Vegetable Playground

A 2D ragdoll sandbox that runs in the browser, on phones and desktops. It is an unofficial fan game inspired by Melon Sandbox and People Playground, and is not affiliated with their makers. The art and sound are original and generated in code.

Open `index.html` to play. There is no build step.

- `game.js`: the item catalogue (`DEF`), physics, damage, tools, saves and controls
- `art.js`: vegetables (`VEG`), item artwork (`DRAW`) and maps (`MAPS`)
- `matter.min.js`: [matter-js](https://github.com/liabru/matter-js) 0.20.0, MIT licence

To add an item, give it an entry in `DEF` and a drawing with the same name in `DRAW`.
