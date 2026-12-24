# Working in this repository

An original 3D factory incremental game for the browser. TypeScript, three.js and Vite, no server.

Read the documents that apply to your task before you start:

- [docs/game-bible.md](docs/game-bible.md): concept, pillars, core loop, progression
- [docs/art-bible.md](docs/art-bible.md): style rules, palette, proportions
- [docs/technical.md](docs/technical.md): architecture, how simulation and rendering meet, budgets

## Commands

| Command | What it does |
|---|---|
| `npm install` | Once, after cloning. Needs Node 22.18 or later. |
| `npm start` | Runs the game locally with live reload. |
| `npm run check` | Folder boundaries, types, content manifest, tests. Run it before every push. |
| `npm run build` | Static production build in `dist/`. |
| `npm run check:production` | Runs `dist/` under a sub-path in Chrome and checks that no development code is in it. |
| `npm run shots` | Pictures from every named viewpoint, into `screenshots/`. Add `-- --view close --scenario large`. |
| `npm run shots:model -- <id>` | One model from eight angles on a turntable. `all` does every model. |
| `npm run manifest` | Lists empty content fields by owner. Add `-- --release` to fail on them. |

The screenshot scripts use the Chrome at `CHROME_PATH`, or the installed one. They render without a
GPU, so never quote a frame rate from them. They fail on a blank frame, a page error or a frame over
budget. A pass does not mean that it looks right, so open the pictures.

## Who owns what

| Folder | Discipline | Holds |
|---|---|---|
| `src/sim` | Simulation | Factory rules, commands, saving. No browser, no three.js. |
| `src/content` | Shared | `manifest.ts`, the list of everything in the game. Edit only the fields you own. |
| `src/models` | Modeling | One file per model: `<id>.model.ts` |
| `src/techart` | Technical art | Materials and shaders, effects, `animations/<id>.animation.ts` |
| `src/render` | Rendering | Scene, camera, input, instancing. Light in `stage.ts` follows art direction. |
| `src/interface` | Interface | HUD, menus, gallery, `icons/<id>.icon.ts` |
| `src/audio` | Audio | Sound and music, `sounds/<id>.sound.ts` |
| `src/app` | Rendering | Page, frame loop, and the wiring between the folders above |
| `src/dev` | Rendering | Development only: `window.testInterface` |
| `scripts` | Rendering | Checks and screenshots |

Models, animations, icons and sounds are found by file name. Adding one never means editing a shared list.

## Rules that a check enforces

- Which folder may import which is written in `scripts/lib/boundaries.ts`.
- `src/sim` and `src/content` cannot use the browser, three.js, `Math.random` or `Date`.
- Imports carry the `.ts` ending, and TypeScript that needs compiling (`enum`, constructor
  parameter properties) is off, because Node runs the scripts and the simulation directly.

## Playing without a mouse

In a development build, `window.testInterface` reads the state, issues commands, moves time forward,
saves, loads and picks viewpoints. `src/dev/test-interface.ts` lists everything it can do.

## Test shapes

Anything named `test-…` or marked `PLACEHOLDER` is neutral filler. Replace it, do not build on it.

## Landing work

Work on your own branch from the latest `main` and open a pull request. `main` has no branch
protection, so wait for the `check` job to pass before you merge.
