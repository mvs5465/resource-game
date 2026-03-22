# AGENTS.md

Instructions for human + AI contributors in this repository.

## Product

- `resource-game` is a browser prototype that combines tower-defense pressure with explicit energy-network mechanics.
- The app is plain HTML and JavaScript with no bundler.
- `energy.js` also exports CommonJS modules so the lightweight Node tests can exercise core logic.

## Working Rules

- Keep the browser-first workflow intact.
- Prefer small direct edits to the existing JS files over introducing tooling.
- Maintain the separation between gameplay/rendering in `game.js` and the reusable energy logic in `energy.js`.
- If you change core energy or wave behavior, update `tests.js` in the same change when needed.

## Verification

- Open `index.html` in a browser for gameplay checks.
- Run `node tests.js` after changing energy, wave, or state-management logic.
