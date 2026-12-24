# Technical document

How the game is put together and how its parts talk to each other. Commands and folder owners are in
[CLAUDE.md](../CLAUDE.md). When threads settle an interface question between them, the result goes here.

## Shape

```
 player input ─▶ interface ─▶ command ─▶ simulation ─▶ state ─▶ render, interface, audio
                                              └──────▶ events ─▶ (the same three)
```

- The **simulation** advances 20 ticks a second. It changes only through commands, and the same
  commands at the same ticks give the same state. It runs in plain Node, without a browser.
- **State** is plain JSON data. A save is the state written out with a version number.
- **Events** say what happened since the last frame. They are never saved, and a fast-forward or a
  loaded save skips them, so nothing may depend on having seen one.
- `src/app/game.ts` runs the frame: tick as often as is due, draw, then hand state and events on.
- Everything on screen is worked out from the state on each frame. Render keeps no facts of its own.

## The strip of land

A strip is a ring of **cells**, 0.5 m long. Eight cells make a **section** (4 m), which is the size of
a bay. A strip has up to 200 sections, and there are up to 4 strips, each with its own path and speed.

**Storage.** Each cell keeps the same slot for good. `land` holds one list of whole numbers per field
(`ground`, `grass`, `tree`, `treeSetAt` and so on), indexed by slot. Zero means bare.

**Movement.** The strip has moved `steps` whole cells plus a `phase` from 0 to 1. The cell lying at
`place` (counted from the start of the path) has the running number `steps - place`, and its slot is
that number modulo the number of cells. Moving the strip therefore changes one number and no cell.

- On a step, every cell arrives exactly one place further on. Each machine then acts on the cell that
  has just arrived at the middle of its bay. So all machines on a strip act together, once per cell.
- The running number carries on across the splice and gains one length per lap. Divided by 8 it is the
  section count that peg patterns use.
- A set tick needs no upkeep: a thing has set once the current tick has passed it.

**Open, spliced, cut.** The ring is the same. While `joined` is false, each cell that arrives at place 0
is wiped bare and takes one cell off the `roll`, and an empty roll stops the strip dead. Splicing stops
the wiping and cutting starts it again. The last cell of an open strip runs into the roll before it is
wiped, so the roll and the tail must hide the seam.

**Path.** A list of runs and wheels, each with an id and a length in whole sections. It must close on
itself, open strip or not. `changePath()` makes it longer or shorter at one place, without splitting a
section, and takes out only bare land. `placesBeneath()` gives, for each place on an inverted run, the
place on the upright run directly below.

Use the functions in `src/sim/strip.ts` and `path.ts`, and do not index `land` by hand.

## Drawing the strip

Moving a strip, with everything on it, changes one number on the graphics card.

- `StripPlacement` keeps the paths in a small texture, one row per strip and one texel per cell.
- Ground vertices and planted objects carry their slot in the attributes `onStrip` and `stripBase`. The
  GLSL function `place()` adds the strip's travel, looks up the path and puts the vertex there. Ground
  has these attributes per vertex, objects have them per instance.
- After a tick, only ground cells that changed are rewritten. The list of objects is rebuilt then, too.
- Between ticks the renderer blends: travel = `steps + phase - moved * (1 - alpha)`. The picture runs up
  to one tick behind the simulation. Audio uses the same formula and stays in time with it.
- What a cell looks like follows from its contents and its `seed`, so it survives saving.

**Materials** come from `materialFor(key, placement?)` in `src/techart/materials.ts`, which returns the
surface and its matching shadow material. A placement brings its own uniforms, attributes and `place()`.
Without one, the mesh is a three.js `InstancedMesh`, and a custom shader must apply `instanceMatrix`.
Shared style code goes in `src/techart/style/`.

## Models and animation

A model is a list of rigid parts, and a part is one draw call for all its copies. Merge everything that
moves together. +Y is up, +X is the way the strip travels, 1 unit is 1 m. A machine's origin is on the
belt surface under the middle of its cell. `src/models/types.ts` has the details.

An animation gives each part's movement from the game time, the strip's travel, the time since the last
strike and the machine's charge. The whole part of `travel` goes up at the moment machines strike, so
its fraction counts up to the next strike, and a wheel turned by it never slips on the strip.

## Events

| Event | Carries | State |
|---|---|---|
| `machine-placed`, `machine-moved`, `machine-removed` | machine, kind | exists |
| `pegs-set` | machine, kind | exists |
| `machine-beat` | machine, kind, strip, run, bay, place, step, outcome (`struck`, `busy`, `off`) | exists |
| `roll-empty`, `spliced`, `cut` | strip | exists |
| what the machine did (kind of land, amount) | on `machine-beat` | simulation owner |
| things fell | from where, to where, kind, amount | simulation owner |
| section passed the window | value, reason | simulation owner |
| roll nearly empty | strip | simulation owner |

The simulation owner also adds the last two scenes that passengers saw of each section, as a second,
shorter list beside `land`. Sections keep their identity when the path changes, so it stays valid.

## Commands

`simulation.dispatch(command)` changes the state or refuses with a reason. `simulation.check(command)` gives
the same answer without doing it. Previews ask it, so they never disagree with the rules. `move` keeps a
machine's id and everything about it.

## Pegs

Every machine has `pegs`, eight times true or false, set all at once by the command `set-pegs`. A new
machine has them all on. `pegAt(strip, place)` says which peg counts for the section at a place: sections
are numbered in the order they left the roll, and the number carries on lap after lap across the splice.
The peg to show under a machine's pointer is therefore `pegAt(strip, bayPlace(path, run, bay))`. All
machines read the same number off the same section, so equal pegs meet on the same land. While that peg
is off, the machine's beats have the outcome `off`.

## Saving

`src/storage` keeps one game in localStorage, which, unlike IndexedDB, can still be written while a tab
is closing. The game is stored every 5 seconds, and when the tab is hidden or closes.

- A save is read back before it is stored. One that cannot be read is never written.
- The save before the latest is kept too, and is used if the latest is damaged.
- A save that is `damaged`, `too-old` or `too-new` stays untouched until the player chooses to start
  again. It is then put aside, not erased.
- The tab opened last owns the save. An older tab stops and says so.
- Where the browser blocks storage, the game runs without saving. `saving.status` tells the interface.

**When the state changes shape**, `src/sim/shape.test.ts` fails. Raise `STATE_VERSION`, extend the checks in
`save.ts`, and update the snapshot. Until release, old saves may be refused. After it, write a migration.

**Time away.** When a stored game is opened, or a hidden tab is shown again, the simulation receives the
command `{ type: 'time-away', seconds }`. The rules decide what it does. For now it does nothing.

## Budgets

A first proposal for one frame at the largest factory we allow, on an ordinary laptop. Draw calls and
triangles include the shadow pass. No one has measured a frame rate on real hardware yet.

| | Budget | Measured with test shapes: 3 full strips, 6,000 trees, 40 machines |
|---|---|---|
| Draw calls | 250 | 9 |
| Triangles | 2,500,000 | 392,368 |
| Simulation, per tick | 4 ms | 0.001 ms |
| Preparing a frame, on the CPU | 4 ms | 0.3 ms after a tick, 0.02 ms between ticks |
| Size of a save | 500 kB | 127 kB |

Triangles per model, as proposed by art direction, with the numbers they allow for:

| | Each | Count | With shadow |
|---|---|---|---|
| Machine | 9,000 | 40 | 720,000 |
| Scenery object, near | 300 | 1,200 | 360,000 |
| Scenery object, far | 80 | 4,800 | 384,000 |
| Shadows of near objects, drawn from the far version | 80 | 1,200 | 96,000 |
| Ground, shed, carriage, passengers | | | 700,000 |

That comes to about 2.3 million. Near and far versions of a model are not built yet. The place to choose
between them is where the object list is rebuilt, in `src/render/strips.ts`.

## Decisions

- **WebGLRenderer, not WebGPURenderer.** WebGPURenderer has two backends, and falls back to WebGL2 where
  WebGPU is missing. Our test browser has no GPU and can only run WebGL2, so we could never check what
  most players would see. WebGLRenderer is WebGL2 everywhere. Shaders are GLSL, effects use
  `EffectComposer`.
- **One ring for the open strip and the loop.** The splice is then one flag and loses no land.
- **A list per field, not an object per cell.** Saves are smaller, and reading one field is fast.
- **Import rules are a script** (`scripts/lib/boundaries.ts`), with TypeScript compiling the simulation
  without browser types as a second guard. There is no linter.
- **Node runs our TypeScript directly**, so scripts and headless simulation need no build step.

three.js is pinned to 0.188.0. Its guide for language models is <https://threejs.org/docs/llms.txt>. If
that host is blocked, read
<https://raw.githubusercontent.com/mrdoob/three.js/r188/docs/llms.txt>.
