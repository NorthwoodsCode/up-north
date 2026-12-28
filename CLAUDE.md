# Up North

A quiet Wisconsin-winter game about a brass-jointed wolf who reads the land. No bundler; native ES modules under site/; Three.js vendored; the simulation runs without a DOM.

## Hard rules
- Run `nvm use` first. Node 24 only.
- Node 24 must be first on PATH; ~/.local/bin/node is Node 20 and shadows nvm on this machine.
- No real person, business, residence or private detail in content, code, docs, assets or commits. All characters are fictional and say so in content/characters.js. tests/forbidden.test.js and tools/scan-assets.mjs are backstops, not the rule.
- No weapons, timers, gambling or precision jumps on the default path. Challenges are opt-in and behind a door.
- Every History or Nature note has a source and a review date. Folklore names its teller. Timber's story is labelled fiction.
- Layer rule: content imports util and other content; sim imports sim and content; render imports sim, content and three; shell imports anything; nothing imports shell or main.js. No cycles. tests/graph.test.js enforces it.
- Saves carry {v}. Never reject a save without backing it up first. Never write while a load is rejected.
- Every effect has a reduced-motion variant and every sound a caption, on the day it is built.
- The earlier game repository (OLD, elsewhere on the owner's machine, path in the private plan) is read-only: copy out of it, never write, install, run or commit inside it (D-55).
- Lifted code from the old repository is reformatted on port and never copied with its imports intact. Ported tests name their origin in a header comment.

## Architecture
site/content (data), site/sim (DOM-free rules and state), site/render (Three.js builders, render/wolf for the rig), site/shell (DOM, input, HUD, audio, the ?test=1 hook), tools/ (manifest, stats, forbid, scan-assets, export-wolf, thickness-table, graph and tokens for the rule tests; steps-diagram is planned), tests/ (node:test for sim and content on tests/fixture.js and for the wolf rig on tests/fixture-rig.js, @playwright/test under tests/e2e, golden files under tests/golden).

## Commands
nvm use · npm start · npm test · npm run test:e2e · npm run check · npm run manifest · npm run stats · npm run export:wolf · npm run export:check · npm run scan · npm run stills

## Working agreement
One milestone per session from docs/build-plan.md. Tests first, on the fixture. Gate recorded in §8 before the next milestone. Ask before push, tag or publish. Keep the README under 60 lines.
