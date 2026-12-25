# Working in this repository

The Stationary Express, an original 3D factory incremental game for the browser. The train never moves:
the player runs the works that make the countryside go past. TypeScript, three.js and Vite, no server.

Read the documents that apply to your task before you start:

- [docs/game-bible.md](docs/game-bible.md): concept, pillars, core loop, progression
- [docs/art-bible.md](docs/art-bible.md): style rules, palette, proportions
- [docs/voice.md](docs/voice.md): who speaks, how, and which words we use
- [docs/technical.md](docs/technical.md): architecture, the strip of land, how the parts talk, budgets

## Commands

| Command | What it does |
|---|---|
| `npm install` | Once, after cloning. Needs Node 22.18 or later. |
| `npm start` | Runs the game locally with live reload. |
| `npm run check` | Folder boundaries, types, content manifest, tests. Run it before every push. |
| `npm run build` | Static production build in `dist/`. |
| `npm run check:production` | Runs `dist/` under a sub-path in Chrome and checks that no development code is in it. |
| `npm run check:saving` | Closes and reopens the game in Chrome, and tries damaged saves and two tabs. |
| `npm run check:playing` | Plays in the browser with a real mouse and keyboard: camera, placing, moving and removing machines. |
| `npm run check:budgets` | Holds the fullest factory to the budgets: draw calls, triangles, our own time per frame, memory. |
| `npm run check:audio` | Loads and plays every sound in Chrome, and measures loudness, peaks, timing and silence. Add `-- --save <folder>` for WAV files to listen to. |
| `npm run shots` | Pictures from every named viewpoint, into `screenshots/`. Add `-- --view window --scenario loop`. |
| `npm run shots:model -- <id>` | One model on a turntable from every side, and all of it on one sheet, `model-<id>.png`. `all` does every model. |
| `npm run shots:interface` | The interface over the running game, in the states that a player meets. Add names, such as `-- early title`, and `--size 1280x720`. |
| `npm run shots:review -- <id>` | What art review looks at, `review-<id>.png`: outline in black, beside the benchmark, movement, size in the game. |
| `npm run manifest` | Lists empty content fields by owner. Add `-- --release` to fail on them. |

The listening room plays every sound at any belt speed: `npm start`, then open `/src/audio/bench/index.html`.

The browser scripts use the Chrome at `CHROME_PATH`, or the installed one. With `FIREFOX_PATH` set, all but
`check:saving` and `check:audio` run in that Firefox, which needs a screen: `xvfb-run -a npm run check:playing`. They render without a
GPU, so never quote a frame rate from them. They fail on a blank frame, a page error or a frame over
budget. A pass does not mean that it looks right, so open the pictures.

## Who owns what

| Folder | Discipline | Holds |
|---|---|---|
| `src/sim` | Simulation | Factory rules, commands, saving. No browser, no three.js. |
| `src/storage` | Simulation | Keeping the save in the browser: autosave, backup, one tab at a time. |
| `src/content` | Shared | The list of everything in the game, one file per discipline. See below. |
| `src/words` | World and writing | Every word the player reads, and what passengers say when. Show text from here, write none elsewhere. |
| `src/models` | Modeling | One file per model: `<id>.model.ts` |
| `src/techart` | Technical art | Materials and shaders, effects, `animations/<id>.animation.ts` |
| `src/render` | Rendering | Scene, camera, input, instancing. Light in `stage.ts` follows art direction. |
| `src/interface` | Interface | HUD, menus, gallery, `icons/<id>.icon.ts` |
| `src/audio` | Audio | Sound and music, `sounds/<id>.sound.ts`, `cues/<name>.cue.ts` |
| `src/app` | Rendering | Page, frame loop, and the wiring between the folders above |
| `src/dev` | Rendering | Development only: `window.testInterface` |
| `studies`, `.claude/agents/art-reviewer.md` | Art direction | Scenes behind the art bible's pictures, and the review sheet |
| `scripts` | Rendering | Checks and screenshots. `scripts/audio` belongs to audio. |

Models, animations, icons and sounds are found by file name. Adding one never means editing a shared list.

### The content manifest

Everybody reads `manifest` from `src/content/manifest.ts`, and nobody edits that file. It is put together from:

| File in `src/content` | Discipline | Holds |
|---|---|---|
| `entries.ts`, `tuning.ts` | Game design | What there is, its design numbers and when it appears. A new entry starts here. |
| `names.ts` | World and writing | Names and descriptions |
| `assets.ts` | Whoever makes the files | Exceptions only |

An entry uses the model, animation, icon and sound with its own id: `planter.model.ts` belongs to the entry `planter`,
and nobody writes that down. Add a line to your part of `assets.ts` only if an entry goes without on purpose, with the
reason, or shares a file with another entry. A field can therefore name a file that does not exist yet, so ask
`hasModel()`, `hasAnimation()` or your own registry before you use it.

## Rules that a check enforces

- Which folder may import which is written in `scripts/lib/boundaries.ts`.
- `src/sim` and `src/content` cannot use the browser, three.js, `Math.random` or `Date`, nor powers, sines and
  logarithms, which browsers round differently.
- Imports carry the `.ts` ending, and TypeScript that needs compiling (`enum`, constructor
  parameter properties) is off, because Node runs the scripts and the simulation directly.

## Playing without a mouse

In a development build, `window.testInterface` reads the state, issues commands, moves time forward,
saves, loads and picks viewpoints. `src/dev/test-interface.ts` lists everything it can do.

## What may ship

Models, textures, shaders, animations, icons and music are authored in code or generated by scripts in
this repository. Two exceptions to know about:

- Concept images made with an image generator are reference only. They stay in `docs/reference/` and
  never ship in the game.
- Sound effects made with Mirelo may ship. Say so in the credits.

## Test shapes

Anything named `test-…` or marked `PLACEHOLDER` is neutral filler. Replace it, do not build on it.

## Landing work

Work on your own branch from the latest `main` and open a pull request. **Wait for all four
jobs to pass before you merge:** `check`, `pictures`, `models` and `firefox`. `main` has no branch protection, so nothing on
GitHub stops a broken merge. The pictures are kept for a week, under Artifacts on the page of the run.

Anything visible needs art direction's approval first. Before you ask for it, have the `art-reviewer` agent look at your
work, and act on what it says.

## Testing, review and extra work

Agreed with Lawson on 24 December 2026.

- While you work, run only the browser checks that cover what you changed, once each. Run `npm run check` once when the work is finished, before you push. Repeat a passing check only if the code under it changed. The `check` and `firefox` jobs do the full run, so don't repeat it by hand.
- Skip benchmarks and before-and-after comparisons unless your task asks for them. `check:budgets` still applies when you add to what is drawn.
- Saving, risky changes and bugs that are hard to reproduce are the exception: check those as much as they need.
- In one review round, a fresh reviewer critiques the work and its maker fixes the worst problems. Visual work gets at most three rounds with `art-reviewer`. Everything else, sound included, gets one. Then stop, and tell art direction and Lawson what is still weak.
- Do the task you were given. You may also fix an obvious bug if it is in a file you own and are already editing, takes a few lines, and doesn't change how the game plays, looks or saves. Name each of these in the pull request. List anything bigger there and leave it alone.
- Think for yourself. Another agent's report or handoff is a claim to check against the code or the running game, not a fact. Say so when they disagree.
