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
- The ground and its hills are placed vertex by vertex, so they curl over wheels. Around a loop they run on
  over the seam, and on an open strip they stop at either end.
- After a tick, only ground cells that changed are rewritten. The list of objects is rebuilt then, too,
  and whenever a section of land passes between near and far.
- Between ticks the renderer blends: travel = `steps + phase - moved * (1 - alpha)`. The picture runs up
  to one tick behind the simulation. Audio uses the same formula and stays in time with it.
- What a cell looks like follows from its contents and its `seed`, so it survives saving. Things stand in
  five lanes, picked by the cell's number within its section, so that neighbours never touch.
- What stands on the land ducks under the tools of the machines, as they are posed in that frame, and springs
  up again behind them. `src/render/headroom.ts` measures the room under each tool from the model's own parts.
- The renderer remembers only what is in motion: what has just come up or gone, and where each machine
  is in its stroke. A loaded save starts without that, at rest.

**Materials** come from `materialFor(key, placement?)` in `src/techart/materials.ts`, which returns the
surface and its matching shadow material. A placement brings its own uniforms, attributes and `place()`.
Without one, the mesh is a three.js `InstancedMesh`, and a custom shader must apply `instanceMatrix`.
Shared style code goes in `src/techart/style/`.

**One material draws everything** (`solid`). `ghost` draws the preview of a placement, cream with `highlight` at 1 (it fits)
and vermilion at 0. A vertex has no colour. Its attribute
`ink` holds four bytes: an ink, a tone (128 is none), a second ink, and how far to blend to it. The shader looks the
ink up in a small palette texture and picks one of seven plates by light and by place. The rules are in
[the art bible](art-bible.md).

**`LightRig`** (`src/techart/style/light-rig.ts`) holds all the light in one scene, and `Stage` has one.

- `setDay(min, max)` is the box in which the sun shines. Without arguments it is day everywhere. `setNight()` is the opposite.
- `aimSun()` points the one shadow map. Only sunlit land needs it, so aim it at the stage.
- `setLamps(lamps, levels, left, length)` lights any number of work lamps for one texture lookup. Call it when a lamp
  changes, not on every frame. `levels` are the heights between the runs, so that a lamp lights only its own run.
- `setCabin(min, max)` is the inside of the carriage.
- `use(canvasHeight)` makes this the light to draw in. Call it before each render, because all scenes share the material.

`src/render/shed-light.ts` sets all of these for the real shed, from `worksOf(state)` and the machines at work.

**Hills** are instances of a few shapes in three staggered rows (`src/models/parts/hills.ts`). `landHeight(strip, at, across)`
in `src/render/land.ts` gives the height of the land under anything that stands on it. Hills and slats bend with the
wheels (`bent` in `strip-placement.ts`), and everything else stays rigid.

## Models

A model is a file `src/models/<id>.model.ts`. Its default export builds a list of rigid **parts**, and a
part is one draw call for all its copies, plus one for its shadow. Merge everything that moves together.
The gallery, the renderer and the screenshot script find it by its file name. `types.ts` has the exact
shape, `measures.ts` the sizes, and `npm run check` fails a model that breaks the limits.

Units are metres. +Y is up and away from the strip, +X is the way the strip travels, +Z is towards the
audience. Every model has one of three classes.

| | Machine | Scenery | Fixture |
|---|---|---|---|
| What | Fills a bay, placed by the player | Stands on the land and rides with it | Everything else |
| Draw calls: parts, plus parts that cast a shadow | 12 at most | one part, plus a far shape | 16 at most |
| Triangles | 9,000 | 900, far shape 100 | 20,000, and 400,000 for all together |
| Origin | On the bare strip, middle of the bay | Where it touches the land | See the table below |

**Machines** straddle the strip on legs outside z = ±3 and stay inside `MACHINE_SPACE` at rest. Leave the
space up to `LAND_TOP` open for the land to pass, apart from the tool. The same model hangs upside down on
the hanging runs, so finish it from below too. They stand on the rails, see `RAIL`.
Do not model the peg drum or the work lamp: they are models of their own, and the renderer hangs them on every
machine at the spots in `FITTINGS`. `pegDrumMount()` and `lampBeam()` in `src/models/parts/machine-parts.ts` hold them.

**Scenery** spends half its life upside down and sometimes falls, so close its underside. Keep its good
side towards +Z. `far` replaces it from 26 m away and in every shadow: the same outline and colours, with
no detail. To add a variety, add a file: `tree-2.model.ts` and `tree-3.model.ts` are mixed in with
`tree.model.ts` at random. Popping up, wobbling, going and size (±10%) come from the renderer.

**Fixtures** are placed by the renderer, once it knows them. A new one needs a line here first.

| Fixture | Origin | `amount` in its animation |
|---|---|---|
| Wheels, one model per size in `WHEEL_RADIUS` | On the axle, which lies along Z. The strip rides at the given radius | not used |
| Peg drum | Middle of its back, face towards +Z. Part `peg` is the one at the top, and the renderer makes eight | not used |
| Roll | On its axle | what is left on it, 1 to 0 |
| Locomotive, carriage | On the rails, under the middle | not used |
| Regulator | Where its lever turns | how far it is open |
| Splicer, shears, station, nets | On the strip or floor below them | how far the work has got |

**Look per copy.** Shaders of machines, fixtures and scenery get `attribute vec4 instanceLook`: x glow
(lamps and windows lit), y snow, z highlight (pointed at or chosen), w a constant for small differences in
tone. All go from 0 to 1.

**Checking a model.** `npm run shots:model -- <id>` writes every angle, and `model-<id>.png` with all of
them on one sheet: from the side, from above, hanging, and the far shape.

## Animation

An animation is a file `src/techart/animations/<id>.animation.ts` that names parts of the model and writes
their movement away from rest, from an `AnimationInput` and nothing else.

- **What the strip drives:** `travel` in cells, and `rolled(travel, radius)` for the angle of anything that
  rolls on it. `speed` is in cells per second.
- **What a machine does:** the strip brings a new cell once per beat, and tools touch it at **contact**.
  `beat` counts 0 to 1 up to the next one. `striking` says beforehand whether it will be a strike.
  `sinceStrike` (seconds) and `cellsSinceStrike` count away from the last. `charge` is how ready it is to
  strike again. `working` fades the lamp and anything that runs while the machine is on.
- Contact lies `strikeAt` of a cell after the simulation's step, a design number in the manifest. The
  renderer has worked it in already, and what a machine makes appears at its contact.

```ts
hammer(pose, { beat, striking, sinceStrike, cellsSinceStrike }) {
  const fall = striking * Math.max(0, (beat - 0.7) / 0.3) ** 2;             // down just before contact
  const back = Math.min(1, Math.max(sinceStrike / 0.3, cellsSinceStrike / 0.6)); // up again, whatever the speed
  pose.position.y = -1.6 * Math.max(fall, 1 - back);
}
```

## The camera

`view.director` owns the camera, and everything that moves it goes through there. It has three modes.

- **`carriage`**: seated at the middle window, leaning a little after the pointer. A and D walk to the
  next window.
- **`shed`**: the player's own camera. It looks at a point on the works, which stand like a wall in the
  plane z = 0, open towards the audience. That point cannot leave the strips, and the camera cannot
  leave the front. So the player cannot get lost, or into anything.
- **`shot`**: a scripted move. A **shot** is a length in seconds and a function from time to a pose, so
  that any moment of it can be drawn and looked at.

```ts
const shot = throughKeys([
  { at: 0, eye: [-30, 12, 40], target: [-20, 9, 0] },
  { at: 2.5, eye: [0, 14, 25], target: [4, 9, 0], fov: 32 },
  { at: 6, eye: [18, 10, 16], target: [22, 9, 0] },
]);
director.play(shot, { then: 'hold', onEnd: () => {} });
```

`throughKeys()` rests at the first and last stop and passes through the others. Write a `Shot` by hand for
one that follows something. The camera glides into the first frame, unless `cut` is set. Afterwards the
player has it back, `then: 'hold'` waits for them to take it, and `skip()` jumps to the end. For players
who asked their system for less motion, moves become cuts.

`leaveCarriage({ reveal: true })` is the slow first pull-back through the window. Without `reveal` it is
the short trip, and `enterCarriage()` is the way back in. `worksOf(state)` in `works.ts` says where
the carriage stands and what the camera keeps out of, all of it worked out from the path. Add anything
that stands in front of the strips to its `solids`. `npm run shots -- --guides` draws them.

`view.setMargins({ top, right, bottom, left })` says how many pixels along the edges the interface covers for
good. The works are fitted into the rest, and the picture glides there when it changes. `view.toScreen()`,
`machineOnScreen()` and `windowOnScreen()` give spots on the page to pin labels to.

`view.listener()` gives `inside`, from 1 in the carriage to 0 three metres outside it.

## Building

`view.builder` holds the player's tools. The mouse and the interface use the same calls: `choose(kind)`,
`pickUp()`, `select()`, `cancel()`, `remove()`. `status` says which tool is in hand, what the pointer is
over, and the bay it aims at with the rules' own reason if the machine does not fit. Everything that
changes the factory is a command, and the preview asks `check()`, so it never disagrees with the rules.

| Input | In the shed |
|---|---|
| Left drag | Moves along the works. On a machine: carries it to another bay |
| Left click | Selects, places what is in hand, turns a peg, or sits down in the carriage |
| Right or middle drag | Swings around |
| Right click, Escape | Puts the tool away |
| Wheel, pinch, + and − | Nearer and further, at the pointer |
| Double click | Goes to look at that place |
| W A S D, Q and E | Slide and swing |
| Arrows | With a machine in hand: carry it from bay to bay, skipping those that refuse it. Otherwise they slide |
| Enter | Puts down the machine in hand |
| 1 to 9 | Takes a machine in hand, in the order of the manifest. Shift keeps it for the next |
| M, V, Delete or X | Moves, copies the kind of, or removes the machine pointed at |
| H or Home | Shows the whole works |
| C | Into the carriage and out. Escape and scrolling back leave it too |

A button that has the focus keeps Tab, Enter and Space for itself. `controls.enabled` belongs to the
interface, which turns it off while a menu is open. `view.markBay()` puts a bay in the spotlight.

`npm run check:playing` goes through all of this with a real mouse and keyboard, then handles the camera
roughly at random and fails if the works are ever out of view.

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
machines read the same number off the same section, so equal pegs meet on the same land. Pointing at a peg
lights up all the land that it stands for, and `view.markPeg(strip, peg)` does the same from outside. While that peg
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

## Sound

`src/audio` hears what everyone else sees: state, events and the camera. `audio.update()` runs once per frame.

- **The belt is the conductor.** A clock follows the drawn position of the first strip, 35 ms behind the
  picture, so that a blow is known about before it is due. Four, two or one cells make a beat, depending
  on speed, and that changes only on a bar line. On a fast belt, eight pegs are four bars of the tune.
  No belt, no beat.
- **Machines** sound on every `machine-beat`: a blow for `struck`, a dry click for `busy`, nothing for
  `off` or any outcome that audio does not know. The blow falls `strikeAt` of a cell after the cell
  arrives. Animations must make contact at the same moment. While a kind of machine is striking, its
  instrument plays in the band.
- **Cues** are all other sounds. Their names are the files in `src/audio/cues`, each with a line on when it
  belongs. The table below says who plays which. `playCue(name)` with an unknown name logs an error. `setVolume('master' | 'music' | 'effects' | 'ambience', 0..1)`
  sets the volumes. Audio does not store them.
- **The carriage wall.** `listener.inside` runs from 0 in the shed to 1 in the carriage, and may be anything
  between while the camera passes the window. Everything in the shed is then heard through wood.
- **Silence.** A stopped belt stops the music and the clack at once. The air in the shed stays, unless the
  strip is spliced. Then nothing at all is left, because the belt stops only once more, at the ending.
- **The first lap** after the `spliced` event is played a whole tone higher, with brass.
- Browsers start no sound before the first click or key. The sounds load with the page, a little over
  1 MB, and the instruments are worked out in a worker. Until a sound is there, it is not heard.
- Every recording has its prompt, seed and cut in `scripts/audio/recipes.ts`. `npm run audio:master` makes
  the files again from the raw takes, which are too large for the repository.

| Played by | Cues |
|---|---|
| audio, from state and events | `jolt` and `applause` at the first movement, `place` (also for a move), `remove`, `cut`, and `splice` with `nets` and `ovation` |
| audio, once the simulation has the events | `fare`, `delight` (new scene), `yawn` (repeat), `bored` ("Seen it!"), `fall`, `warning` (one stroke of the roll bell) |
| whoever shows it | `press`, `hover`, `open`, `close`, `refuse`, `buy`, `unlock`, `stamp`, `peg-in`, `peg-out`, `lever`, `crank` (each click of the ratchet), `crane`, `engine`, `undercroft`, `glass`, `shears`, `doors`, `settle`, `train`, `whistle`, `arrival` |

## Budgets

For one frame of the fullest factory, on an ordinary laptop. Draw calls and triangles include the shadow
pass. No one has measured a frame rate on real hardware yet.

`npm run check:budgets` fails when a factory goes over. It tries two: `full`, the finished shed with a
machine in every bay and a tree, a house and a sheep on every cell, and `large`, far more land than the
game will ever have. It looks from every viewpoint and from places in between. Then it builds, removes and
changes views over and over, and fails if anything is left behind on the graphics card.

| | Budget | `full`: 60 machines, 736 cells | `large`: 40 machines, 4,800 cells |
|---|---|---|---|
| Draw calls | 250 | 44 | 35 |
| Triangles | 2,500,000 | 1,106,120 | 2,435,704 |
| Simulation, per tick | 4 ms | 0.1 ms | 0.1 ms |
| Preparing a frame, on the CPU | 4 ms | 2.3 ms | 3.2 ms |
| Size of a save | 500 kB | | 127 kB |

Most models are still test shapes. The times are the slowest one in twenty, in a container without a graphics
card. Half of all frames take 0.5 ms or less.

Triangles per model, as proposed by art direction, with the numbers they allow for:

| | Each | Count | With shadow |
|---|---|---|---|
| Machine | 9,000 | 40 | 720,000 |
| Scenery object, near | 900 | 500 | 450,000 |
| Scenery object, far | 100 | 5,500 | 550,000 |
| Shadows of near objects, drawn from the far version | 100 | 500 | 50,000 |
| Ground, shed, carriage, passengers | | | 700,000 |

That comes to about 2.5 million. `src/render/near-sections.ts` picks the near ones, section by section: at
most 500 things, none further than 26 m away.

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
