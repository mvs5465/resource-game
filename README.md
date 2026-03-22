# resource-game

Browser-based prototype that mixes lane-defense pressure with an energy network of solar panels, batteries, wires, and turrets.

## Run

Open `index.html` directly in a browser.

## Files

- `index.html`: canvas UI and browser shell
- `game.js`: game loop, rendering, buildings, enemies, and wave flow
- `energy.js`: shared energy-network logic and data model
- `tests.js`: lightweight Node-based regression tests for energy and wave behavior

## Verify

Run the lightweight tests with:

```bash
cd ~/projects/resource-game
node tests.js
```

## Status

This is a small prototype repo with no build step. Keep the run path simple.
