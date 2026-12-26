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
The game uses two: `near`, the land, and `far`, the mountains, which are added when the player buys them.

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
the wiping. The last cell of an open strip runs into the roll before it is
wiped, so the roll and the tail must hide the seam.

**Path.** A list of runs and wheels, each with an id and a length. Only a loop has to end where it starts:
the open strip runs from the roll into the Pit, so its last point is not its first. All paths are made in
`shed.ts`, and a save on any other path is refused, because the shed is built round them.

| | Runs and wheels in order | Sections |
|---|---|---|
| At the start | `stage`, half of `great-wheel`, `drop` | 18 |
| With the Undercroft | `floor`, `inner-wheel`, `ceiling`, `upper-wheel`, then as above | 44 |
| After the splice | `floor`, `inner-wheel`, `ceiling`, `upper-wheel`, `stage`, `great-wheel`, `return`, `tail-out`, `tail-wheel`, `tail-back` | 58 |
| Mountains | `stage`, `great-wheel`, `return`, `left-wheel` | 36 |

Runs stay where they are when the path grows. The stage lies at y = 26, every run is 10 bays long, and
the wheels are 2, 4 and 8 sections long. The last wheel of the loop is a small one that stands one section further out,
with a straight bit of a section on either side (`tail-out`, `tail-back`). **Bays count from the left end of the shed on every run**, also where
the strip goes from right to left, so bays with the same number lie above one another. `changePath()` makes a
strip longer or shorter at one place without splitting a section. What it takes out is gone, with all that
stands on it.

Use the functions in `src/sim/strip.ts` and `path.ts`, and do not index `land` by hand.

## Rules

[The game bible](game-bible.md) says what the rules are, and the code follows it. All numbers come from
`src/content/entries.ts` and `tuning.ts`. `src/sim/numbers.ts` reads them once and stops with a clear message if
one is missing, so tuning the game never means editing the simulation.

| File in `src/sim` | Holds |
|---|---|
| `rules.ts` | What each command does, and the order of a tick |
| `land.ts` | What happens to the land at each step: turning over, falling, hoists, machines |
| `fares.ts` | Scenes, fares, repeats, what passengers remember, time away |
| `works.ts` | Prices, unlocks, upgrades, fittings, pace, steam, speed limits |
| `night.ts` | Where the night carriage can hang |
| `advice.ts` | Which bays would be no use for a machine. Advice only, nothing is refused for it |
| `ending.ts` | The station, the arrival, finished countries, keepsakes |
| `shed.ts` | The paths, which bays hold machines, where falling things land |
| `strip.ts`, `path.ts` | How land is stored and moved, and geometry. No rules |

**A tick:** machines charge up. The strips move on. At each step of a strip, land at the turning places turns
over (snow slides off, whatever has not set falls), hoists bring what lies in the nets to the nearest machines that have a
use for it, shafts change gear if a section begins, then every machine works on the cell that has arrived under it, in the order the machines were bought. When the last cell of a section reaches the bay beside the passengers (`tuning.shed.windowBay`),
passengers look at that section and pay.

**Machines** save up strokes in `charge`, for at most two sections, and spend one per cell. They keep the stroke
where they have nothing to add, which is the outcome `spared`. `outcomeAt()` says beforehand what a machine will
do with a cell.

**Fittings** change what one machine does. A machine carries one at a time, in `machine.fitting`, or null. What there is
comes from the entries of kind `fitting`: which machines it `fits`, and its effects, which are `setSecondsMultiplier`,
`feels`, `shovesAhead` and `keepsGround`. A new fitting made of these is a new entry and no code. A new effect needs a field in
`Fitting` in `numbers.ts` and one place in `land.ts`.

| To | Use |
|---|---|
| list what a kind of machine can carry, with prices | `fittingsFor()` |
| fit, swap or take off (`id: null`) | the command `fit`, then the event `fitted` |
| know what comes back for it | `fittingRefund()`. `machineRefund()` includes it |
| set a feeler, for free | the command `set-feeler`, then the event `feeler-set` |
| know what an empty peg means | `worksWithoutPeg()`: true for a Crimper, which then presses flat, unless it has a plough |

Prices go up for every one of a kind, like those of machines. A feeler looks at each cell just before the stroke, at what earlier
machines have left there. A cell that `machine.feels` does not allow has the outcome `held`, and the stroke is saved. The setting
stays with the machine while it carries something else.

A plough's blade stands `shovesAhead` cells ahead of its Crimper. Where the peg is in, it shoves off whatever stands there, on every
step and without a stroke, and the Crimper finds the land bare when it arrives. A Crimper that is too busy leaves the cell cleared
but not pressed. What stands behind the blade already, or lands there, is lifted over as ever. The event is `thing-fell`, as under a
Shaker: its cause is `shaken` and its `place` is the blade's.

**Shafts.** Each run of the main strip has a shaft, in `state.shafts`, and the mountains have none. On a fast one every machine
has twice the pace. The upgrade `shafts` says how many runs may be fast.

| To | Use |
|---|---|
| set a run fast or slow, for free | the command `set-shaft`, then the event `shaft-set` |
| see the setting | `state.shafts[run].setFast` |
| see how it turns now, and what pace follows | `state.shafts[run].fast`, and the event `shaft-changed` |
| ask how much a machine does on a run | `machinePace()` |
| show how many may still be fast | `fastRuns()` |

A shaft follows its setting when the next section begins to pass the machines, which happens at every bay at the same moment. It
is refused for `shafts` if no more runs may be fast.

**The night carriage** hangs upside down under the return run, once the belt is a loop. Its passengers look at a section in the same
moment as those at the window, and pay by the same rules, with three differences: they pay `berthMultiplier` fares a head, the
mountains do not count, and neither does the double fare of the first lap. Day and night share one memory of each place,
`strip.seenLast`, so a place that looks different at night is new again by day. A repeat is measured against the section that the same
passengers saw before, which is `state.nightPassed` at night.

| To | Use |
|---|---|
| know where it hangs | `state.night`: the bay at its middle, or null before there is one |
| know which bays it takes | `nightBays(state.night)`. A machine is refused there, for `train` |
| move it, for free | the command `hang-night`, then the event `night-hung` |
| show what its passengers saw and paid | the event `night-seen`, with the same fields as `section-seen` |

It is not on sale yet, because it has no model. Until then only `stateWith({ night: 4 })` hangs one.

**The mountains** arrive with bare old hills on the sections that `wornHills` names in their entry, beginning at a random one. Without
grass they count as bare land.

**Hoists** bring a machine at most as much as its own pace: `machine.lift` fills up like `charge`, and every stroke that comes out of
the nets takes one from it. What nobody can use yet waits in the nets.

**Setting.** `treeSetAt`, `houseSetAt` and `sheepSetAt` hold the tick at which a thing sets. Until `state.tick` has reached it,
the thing is loose, and falls if the strip turns over. `torn` marks the cells where that has happened, with 1 for a tree, 2 for
a house and 3 for a sheep, until a machine works there or something stands there again.

**A new machine** has the pegs of the last one of its kind on the strip. The first of a kind has all of them in, but once the drums are
open, one that stands things on the land arrives with every other peg out. It takes the side where fewer sections would get a third
thing, counting hills, trees, houses and sheep, or else the side that others like it have left free.

**Randomness** is used for the `seed` of new cells and for the keepsakes on offer, and is part of the state.

**The station** is on the land: the field `station` holds the number of parts on the eight cells that carry it, and 0
everywhere else. The first part takes the section that is about to come onto the stage, and machines spare it. `cellsToStation()` says how far it is from the window.

**The arrival** goes through the states in `state.arrival`, and `arrivalSince` is the tick at which the latest began.

| `arrival` | What happens | Left by |
|---|---|---|
| `running` | The usual | the command `stop`, once the station has all of its parts |
| `stopping` | The belt gathers speed for two seconds, up to the fastest that the gears allow, until the station is as far from the window as braking takes. `state.regulator` stays as it was | `let-go` calls it off |
| `braking` | Even braking for 20 seconds, then a crawl of a section and a half. The speed cannot be changed | `let-go`: near the station (`canLetGo()`) it pulls the train in, and before that it calls the stop off |
| `letting-go` | The last bit, at twice the crawl | itself |
| `arrived` | The belt stands with the station in the middle of the window. All other rules have ended | the command `cut` |
| `cut` | The same, for as long as the last scene takes. `offered` holds three keepsakes | the command `next-run` with one of them |

`secondsToLetGo()` says how long it takes from Stop until `canLetGo()`, 90 seconds at most with all gears. While the belt runs faster
than the regulator says, machines work and things set as many times faster (`hurry()`), so the land comes out as it would have. `strip.speed`
is the speed to show.

Whoever never lets go arrives all the same. A game saved at any of these points opens there again, so the last scene can be
played from `arrivalSince`, or from its beginning.

**The next run** starts over with a new strip, but keeps `countries`, `keepsakes`, `postcards` and the count of ticks.
`state.strips` is a new list then, as after loading. `countrySights()` gives the sights of a finished country in the order in
which they passed the window, station first, and `readCountry()` gives its cells. `begin-again` gives a run up and starts it
over, also without losing those. Everything that a keepsake gives is in its manifest entry.

**Standing works for tests and pictures** come from `stateWith({ phase, sectionsPerMinute, machines, … })`. It
issues the same commands as a player, so it cannot build what the rules forbid. A simulation of the largest
factory plays one hour in about 0.4 s with `fastForward()`.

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
  up again behind them. `src/render/headroom.ts` measures the room under each tool from the model's own parts. A
  moving part that is narrower than half the strip, such as the Planter's star, leaves alone what stands beside it.
- The renderer remembers only what is in motion: what has just come up or gone, and where each machine
  is in its stroke. A loaded save starts without that, at rest.
- What happens at one moment comes in with the events: `view.render(state, alpha, seconds, events)`. Hand over every event
  once, or things vanish and do not fall. After a jump of more than `JUMP` ticks nothing plays, and only the outcome shows.

**What flies** is drawn by `src/techart/effects/`, which knows nothing of the game. The renderer tells it when and where:

- `falls.ts` turns `thing-fell` into a fall. The thing leaves its place at once, and if it lands on its feet the same one, with
  its size and variety, stands up there when the fall is over. `arrivals.ts` knows how each thing on a strip stands.
  What a plough shoves off upright land is thrown over the front rail (`Fall.over`) and comes down in front of all works below.
- `net-loads.ts` draws what lies in the nets, at most six of a kind under each bay, the way each came down.
- `hoists.ts` turns `thing-hoisted` into a trip: a cart comes down on its rope, rolls along the rail behind the nets, takes up
  to four things and brings them up to their machine. In the rules that takes no time, so this is for show and comes a few
  seconds late. The nets `keep()` a thing until its cart has come. No two carts claim the same stretch of rail. What falls
  faster than carts can fetch it goes without one.
- `happenings.ts` lets fares hop out of the carriage, one coin for each that a single passenger pays, lets it snow under a
  Weather Loft that is at work, and keeps the stitches of the splice on the seam.

**Materials** come from `materialFor(key, placement?)` in `src/techart/materials.ts`, which returns the
surface and its matching shadow material. A placement brings its own uniforms, attributes and `place()`.
Without one, the mesh is a three.js `InstancedMesh`, and a custom shader must apply `instanceMatrix`.
Shared style code goes in `src/techart/style/`.

**One material draws everything** (`solid`). `hall` is the same material for the building itself: walls, floors,
columns and doors. Only it catches the moonlight from the windows, so give a part that key if it is built into the
hall, and `solid` if it is a thing that stands in it. `ghost` draws the preview of a placement, cream with `highlight` at 1 (it fits)
and vermilion at 0. A vertex has no colour. Its attribute
`ink` holds four bytes: an ink, a tone (128 is none), a second ink, and how far to blend to it. The shader looks the
ink up in a small palette texture and picks one of seven plates by light and by place. The rules are in
[the art bible](art-bible.md).

**`LightRig`** (`src/techart/style/light-rig.ts`) holds all the light in one scene, and `Stage` has one.

- `setDay(min, max)` is the box in which the sun shines. Without arguments it is day everywhere. `setNight()` is the opposite.
- `openDoors(doorway, reach)` is for the last scene: day beyond the great doors, and a beam in the shape of their arch
  that reaches so many metres into the hall. It costs the same whether it is used or not. `closeDoors()` takes it back.
- `aimSun()` points the one shadow map. Only sunlit land needs it, so aim it at the stage.
- `setLamps(lamps, levels, left, length)` lights any number of work lamps for two texture lookups. Call it when a lamp
  changes, not on every frame. `levels` are the heights between the runs, so that a lamp lights only its own run:
  three at most, which is four runs. A lamp with a `pool` fills a ball around that spot as well as its cone, so that
  it lights the machine and not only the land. The ball opens with the lamp's `power`, like an iris, and a spot
  belongs to the lamp whose light reaches furthest over it. No shaft of light is drawn. The one cone in the hall
  is the white one of a lamp that `calls`.
- `setPools(spray, stretch, stop)` says how those balls end: how wide their edge is sprayed, how much further they
  reach along each axis, and how far below their middle the light stops in a clean line. The shed stops it under
  the machines' feet (`src/render/shed-light.ts`), or the rail below would be half lit along its whole length.
- `setMoonlight(moonlight)` lets the moon in through tall windows that nobody sees. It is described by the
  shapes it throws on the far wall, and the shader works out where the same light meets every other surface of the
  building. The rows below may have windows of their own (`lower`), it stops where `reach` ends, and `dark` is a room
  that it never enters. It has no shadow map and no draw call of its own, so nothing casts a shadow in it.
  `clearMoonlight()` takes it back.
- `setCabin(min, max)` is the inside of the carriage.
- `use(canvasHeight)` makes this the light to draw in. Call it before each render, because all scenes share the material.

`src/render/shed-light.ts` sets all of these for the real shed, from `worksOf(state)` and the machines at work.

**What hangs, swings.** A model says so with `hung(piece, pivot, length)` from the kit, after `ink()` and once the
piece is where it belongs: the piece hangs from `pivot`, and swings like a pendulum of that length. Every piece
of one hanging thing gets the same two values. The vertex shader does the swinging, so it costs no part, no draw
call and no animation, and copies of one model swing each at their own moment. Its shadow does not follow, which
is fine for a few degrees. It does not work on anything that a `Placement` puts down. `src/render/hall-life.ts`
says how hard things swing: with the belt's speed, late to start and late to settle, through
`setSway(shake, seconds)` in `src/techart/style/sway.ts`. So far the work lamps and the sandbags of the sky hang.

**Hills** are instances of a few shapes. A `Relief` (`src/models/parts/relief.ts`) lists the shapes, and which cell of a
section raises which of them, and where: five hills to a section, all inside it, so that one flat section between two raised
ones is seen to be flat. It also says how large the things on that strip are and where they stand on raised ground.
The main strip has `hills.ts`, and the far one has `mountains.ts` (`reliefOf` in `src/render/land.ts`): six ranges dealt out in
turn, which join up at the edges of their sections, with small hills in front. Every shape comes bare and with grass, near and
far. What bare land is made of is in `Relief.paper`: white paper on the main strip, old wrapping paper on the other, with marks
from its first life in `parts/parcel.ts`. `landHeight(strip, at, across)` in `land.ts` gives the height of the land under
anything that stands on it, and a hill
reaches at most `HILL_REACH` cells. Fields and hedges on flat land are in `fields.ts`. Hills and slats bend with the wheels
(`bent` in `strip-placement.ts`), and everything else stays rigid. A slat is solid only at its two ends (`src/models/parts/slats.ts`):
seen edge-on, a board that is solid all the way shows through the land in specks. Slats cast no shadow of their own.

**Holes** in torn land are the models `torn-tree`, `torn-house` and `torn-sheep`, one to a cell, for the numbers in `torn`.
Never turn or mirror one: its rim is flat towards the audience and high at the back, so that a passenger sees the boards
of the strip inside. `src/render/holes.ts` draws them. Each lies on the land like a cloth, by the slope and the bend that
`Arrivals.lieAt` measures there, and the `draped` placement pulls it a little towards the eye, or a hill would poke through.
Where the land falls away from the windows a hole is left out, because only its rim would show, as a line on the crest.

**Varieties.** `src/render/varieties.ts` picks the model of each newcomer: rare ones by the shares in `RARE`, no two equal houses
next to each other, no church in sight of another, and none in the mountains. A thing keeps its model until it is gone.

## Models

A model is a file `src/models/<id>.model.ts`. Its default export builds a list of rigid **parts**, and a
part is one draw call for all its copies, plus one for its shadow. Merge everything that moves together.
The gallery, the renderer and the screenshot script find it by its file name. `types.ts` has the exact
shape, `measures.ts` the sizes, and `npm run check` fails a model that breaks the limits.

The land itself is drawn by `src/render/ground.ts` and has no model. For the model room there are pieces cut from the strip:
`blank-ground`, `hill`, `grass`, `snow` and `mountain-strip`, put together in `src/models/parts/sample.ts` from what the game draws.
They are fixtures that the game never places.

**The model room** (`src/interface/menu/exhibits.ts` says what stands in it) shows a machine complete, with its peg drum and its lamp.
It works for six pegs and rests for two, with its drum in front when it rests. Switched off, it finishes its stroke, the lamp goes out
and the pegs sink while the land goes on. A machine starts from the left with its drum in sight, everything else with its front to the
player. A model that looks better otherwise says so itself, with `firstLook` in `types.ts`: from which side, how far into its movement,
which travelling part the table goes along with, which parts may run out of the picture, and which are left out because they hide the rest. The Shaker, for one, starts hanging.
"Hanging" is there only for what hangs in the game. It turns the piece over and keeps the same side in view (`turnedOver()` in
`src/render/turntable.ts`), by moonlight unless the player has switched the night off.

The table frames a model by its own size, however it is turned and wherever it moves. The pictures of `shots:model` and `shots:review`
show the bare model and use none of `firstLook`, so that they stay comparable.

Units are metres. +Y is up and away from the strip, +X is the way the strip travels, +Z is towards the
audience. Every model has one of four classes.

| | Machine | Fitting | Scenery | Fixture |
|---|---|---|---|---|
| What | Fills a bay, placed by the player | Bolted onto a machine | Stands on the land and rides with it | Everything else |
| Draw calls: parts, plus parts that cast a shadow | 12 at most | 6 at most, and 14 for all kinds together | one part, plus a far shape | 16 at most |
| Triangles | 9,000 | 600 | 900, far shape 100 | 20,000, and 400,000 for all together |
| Origin | On the bare strip, middle of the bay | That of its machine | Where it touches the land | See the table below |

**Machines** straddle the strip on legs outside z = ±3 and stay inside `MACHINE_SPACE` at rest. Leave the
space up to `LAND_TOP` open for the land to pass, apart from the tool. The same model hangs upside down on
the hanging runs, so finish it from below too. They stand on the rails, see `RAIL`.
Do not model the peg drum or the work lamp: they are models of their own, and the renderer hangs them on every
machine at the spots in `FITTINGS`. `pegDrumMount()` and `lampBeam()` in `src/models/parts/machine-parts.ts` hold them.

**Fittings** (the mechanical upgrades thread owns them) are what `machine.fitting` names. A machine has one or none, and each kind
has one place on every machine, so one model fits all: it is bolted to the front of the sill, which is the same everywhere.

- **The way in.** Rendering a new kind takes a model and an animation with the id of its entry. `src/render/fittings.ts` puts it
  on every machine that carries it, with the machine's own `AnimationInput`.
- **Room.** Stay inside `FITTING_SPACE`. Between the rails it is larger: the plough reaches over the land of the next bay, and a test
  holds it clear of every machine there. The line shaft runs along every sill at y = -1.295 and z = 4.6, 0.1 thick to every
  side, with bearings at the ends of the bay and gears at x = -1.62. Whatever reaches below the sill stands in front of
  it, on `sleeves()` that pass over it. Nothing may touch it, or cover the peg drum or the tool.
- **What it costs.** All fittings are in one batch, `FittingBatch`, in which parts that share a geometry share a draw call. Hold
  each with the same two nuts, `nutsAt()`, which cost one draw call for the whole works. Leave the shadow to the one part that needs it.
  All four kinds together take 14, and that is all there is.
- **One that changes the tool.** Felt covers the Shaker's beaters. Its animation asks the Shaker's own where they are, so change that
  one freely. The machine learns from `padded` that it wears felt. The numbers that both share are in `BEATER`, and tests hold them together.
- **The moment it is put on** is the same for all and comes for free: include `nuts` from `src/techart/fitting-moment.ts` in the
  animation. It comes down on a hook, the nuts spin down, and the machine shakes itself. The sounds keep to the same times.
- **What it knows of the land.** `Strips.topOf()` says how high a cell reaches, for the feeler's roller. `Headroom.under()` lets
  things duck under a fitting, and `Headroom.start()` lifts what stands on one slot for a moment, as the mallet does.
  `Strips.groundOf()` is the land alone, for the plough's blade, which bites into hills.
- **Checking one.** `node studies/shoot.ts --review fittings+planter` shows a machine bare and with everything that fits it: in
  black, by day, by night, hanging, and as large as in the shed. In a layout for the test interface, `fitting: 'mallet'`.

**Scenery** spends half its life upside down and sometimes falls, so close its underside. Keep its good
side towards +Z. `far` replaces it from 26 m away and in every shadow: the same outline and colours, with
no detail. To add a variety, add a file: `tree-2.model.ts` and `tree-3.model.ts` are mixed in with
`tree.model.ts` at random. If it should be rare, give it a share in `src/render/varieties.ts`. Popping up,
wobbling, going and size (±10%) come from the renderer.

**Fixtures** are placed by `src/render/fixtures.ts`, each from the moment that a model with its name exists. The wheels
follow from the path. A new one needs a line here first.

| Fixture | Origin | `amount` in its animation |
|---|---|---|
| Wheels, one model per size in `WHEEL_RADIUS` | On the axle, which lies along Z. The strip rides at the given radius | not used |
| Peg drum | Middle of its back, face towards +Z. Part `peg` is the one at the top, and the renderer makes eight | not used |
| Locomotive | Under its wheels, in its middle, nose towards -x. It needs a `carriage-truck` at `LOCOMOTIVE.truck` | 0 while it is bolted down, 1 when it travels. The big wheels follow `travel` either way |
| `roller-bed`, under its big wheels | As the locomotive | lets the train go: at 1 the rollers have sunk and the missing rails have slid out over them |
| `jack`, eight under a carriage | On the sleepers, under a sill | lets the train go: at 1 it is wound down |
| `clack-wheel` | On the sleepers in front of the carriage. Turns once per section | not used |
| Carriage and `carriage-inside` | Under its wheels, at mid-length. While the train is bolted down that is `TRAIN.lift` above the rails | not used |
| `carriage-truck`, the wheels | Under its wheels, in its middle. A carriage has two, `CARRIAGE_SIZE.truck` from its middle | 0 while the train is bolted down, 1 when it travels |
| `carriage-saddle`, four under each upper carriage | That of the upper carriage, at each of `CARRIAGE_SIZE.saddles` along it | not used |
| `coupling` | Halfway between two vehicles, at the height of the buffers | not used |
| `chain`, both that hold the locomotive back | On the deck, in the middle of the track, between their rings | 0 while they hold, 1 when they have fallen to the deck |
| `till`, where fares land | The middle of its mouth, at `TILL` from the middle of the lowest carriage | 1 the moment a coin lands, then fading to 0. `working` from 1 to 0 draws the arm in and leaves the porthole shut |
| Regulator, which is the crank too | On its axle, which points at +z. The ledge is `REGULATOR.ledge` lower | how far it is open. `working` turns the crank, 0, into the lever, 1. Then it slides aside along `slideAt()` |
| Passengers, `passenger` to `passenger-12` | On the seat, under the middle. They face +x | not used |
| `night-carriage`, without its wheels | As the carriage, standing on its wheels. In the works, `hangAt()` turns it over | not used |
| Sleepers, `sleeper` to `sleeper-10` | On the berth, under the middle. They face +x. `PLACES` in `parts/night-measures.ts` says who sits where | not used. They take `hangs` and `trails`: which way a cap hangs, and its tip |
| Station, `station-1` to `station-6` | On the land, in the middle of its section. All six share it. `station-1` is one cell of the platform: lay eight, 0.5 m apart, each square to the strip | not used |
| Shed, stage frame | The house: the stage's left end, on the strip's surface, in the middle of it | not used |
| Sky cloth | The house | where its sun hangs: 0 in the window of the first carriage, 1 over the locomotive |
| Shed doors | The house | how far they are open |
| Undercroft wall, with the yard on top of it | The house | how far it has sunk |
| Undercroft frame | The house. Stands from the Undercroft's opening on, and hangs from the stage frame's posts | not used |
| Return frame, with the rail of the night carriage in front of it, `NIGHT_RAIL` in `shed-measures.ts` | The house | from flat on the cellar floor, 0, up its posts into place, 1 |
| Mountain frame, `wheel-mountain` | The house; on the axle. The strip arrives with its frame, wheels, nets and land in one: move all of it to the right by `beside(amount)` from `src/techart/animations/mountains.ts` | not used |
| `net`, `net-mountain`, one for each bay of a return run | Lowest point of the net, in the middle of the bay: 0.35 m over the cellar floor, `NET` in `shed-measures.ts` | from rolled up at the back, 0, to hanging open, 1 |
| `hoist`, one for each machine near the window that sets things down | Where its rope begins to hang, `HOIST_ARM` in `hoist-measures.ts`, which is different for each run. `src/render/hoists.ts` places its arm, rope and cart one by one | not used |
| Wheel stand | On the Great Wheel's axle | not used |
| Roll | Where the strip begins, on its surface. The roll itself lies 3.7 m before that | what is left on it, 1 to 0. Smooth between ticks, because it turns by it. `sinceStrike` is how many seconds ago the bell on its stand began to ring, with the cue `warning` or `alarm` |
| Splicer | Same as the roll's, on the floor run | 0 out of sight, 0.3 where it waits for its lever, 1 when it has sewn. See below. Once it is at 1, `splicer-parked` shows the same in one draw call |
| Pit | On the cellar floor, under the strip that hangs into it | how much of the roll it has swallowed |
| Crane | On the strip of the stage, in the middle of a bay | how far the hook is let down |
| Sling, and the machine and dust sheet in it | Same as the machine. While it hangs, lift all three by `raised(amount)` from the crane's animation | the sling's: `strapsFor(kind)` from `sling.animation.ts`, which ends its straps on the frame of the machine, or lets them hang for `null` |
| Dust sheet, `dust-sheet-<machine>` | Same as its machine | how far it has come off |
| `main-drive`: shaft, gears, organ case and gauge | The house | share of the steam in use, for the needle |
| `governor`, `governor-gear` | Where the spindle meets its axle, `GOVERNOR.rise(gearing)` over the cross shaft | not used |
| `governor-arm`, two | As the governor. It hangs from there, and `phase` 0 or 0.5 says on which side | how far it has swung out, 0 to 1 |
| `governor-wheel-8`, `-12`, `-18`, `-27`: one for each step of gearing | On the cross shaft | not used |
| `run-drum`, one to a run with a line shaft | `LINE.drum.x` along the run and `LINE.y` under it, in its middle | where the sliding gear is: 0 slow, 1 fast. `charge` is what the line shaft has turned |
| `line-shaft`, one to a bay | Its left end, on its axle. `travel` is what it has turned | not used |
| `shaft-hanger`, one to a bay | On the strip, at the start of the bay | not used |
| `machine-foot`, two at each machine: on the shaft and on its upright | Where the two axles meet | not used |
| `run-flywheel`, at the far end of a line shaft, and its three `flywheel-weight` | Where its axle meets the shaft, and each weight turned to its spoke. `travel` is what the shaft has turned | how far the weight has gone from the hub, 0 slow, to the rim, 1 fast |
| `organ-pipe`, one for each size of the boiler | Middle of its top edge | how far its lid is up |
| Shears in their glass case | The house | from shut, 0, through the cut at `CUTS / CUT_SECONDS`, to risen out of the way, 1. While it is at 0, `shears-shut` shows the same in one draw call |
| `shed-outside`, `next-shed` | The house; its own house, seen in a mirror, so its front faces +x. For the last scene, instead of everything else of the works but the doors | not used |
| `draw-bar`, for the splice | On the strip, 0.75 m before its loose end | how far it has let go, 1 after `LETS_GO` seconds |
| `crane-carriages`, for every new carriage and the last scene | Height and depth of the house, at any x along the track. Its two chains end 3 m to either side, at the rings on the topmost roof. `time` is how many seconds ago it let go: the chains fall together | how far the hook is let down, by 7.2 m |
| `mountain-rope`, four while the mountains come down | Beside the rims of their two wheels | not used |

The building's own measures are in `src/models/parts/shed-measures.ts`, counted from the house. Rendering puts the house at x = -20, y = 26.
The splice is timed by `splicer.animation.ts`. After the lever `amount` goes evenly from `WAITS` to 1 in `SPLICE_SECONDS`, and the
two ends of the strip meet after `ENDS_MEET` seconds, which is when the effect starts and the strip takes its new path. Meanwhile
the roll goes down by `rollSunk(amount)`, and the loop's last wheel stands `behind(amount)` to the left of its place, on the trolley.
A dust sheet is worked out from its machine: `sheeted()` in `src/models/parts/drape.ts`. A new machine needs two files of two lines, as the crimper has.

**The drive** shows where the motion comes from. The locomotive's rollers turn a shaft under the train, that shaft turns three
gears right of the Great Wheel, and the strip hands the motion on: under the start of every run it turns a drum with pegs,
and those turn the line shaft in front of the run, which every machine stands on with a foot of its own.
- `src/techart/gearing.ts` holds the numbers of teeth and what each shaft turns per cell. Speeds follow from the teeth, and
  `gears.test.ts` checks that no two teeth meet. Change a number there, never in an animation.
- `src/models/parts/drive-measures.ts` holds places. The gears' follow from the Great Wheel's teeth, `DOGS`.
- `src/render/drive.ts` places all of it. Everything follows `travel`, so it stands still, runs backwards and is skipped
  along with the strip. Only four things need real time: the needle, a governor that rises, a boiler that lands, and lids.
- A line shaft changes speed when its gap in the pegs comes round, at most a section after `set-shaft`. The sliding gear moves
  from the ring of 9 pegs to that of 18 then, and never between two pegs. The weights of the flywheel at the other end go to
  the rim with it, which shows from across the hall which run is fast.
- Stripes wind so that they run away from the drive, at the speed of the strip on a slow shaft.
- `ORGAN.pipes` needs one place for each size of the boiler, and `TEETH.gearing` one wheel for each step of gearing.

A fixture that comes in numbers, or is seen from afar, may have a `far` shape too. Only the lowest carriage is ever
entered, so the storeys above it show the `far` shape of `carriage-inside`. Passengers have none: a carriage full of them
is one draw call (`src/render/crowd.ts`), and from across the shed their hats and arms are all that one sees of a mood.
Storeys are 3.6 m apart, and only the lowest has wheels.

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
  `sinceStrike` (seconds) and `cellsSinceStrike` count away from the last. `strikes` counts them, for tools that
  turn on by one place each time. `charge` is how ready it is to strike again. `working` fades the lamp and
  anything that runs while the machine is on. It never blinks: it rises in 0.2 s, falls in 0.4 s and changes
  direction once a second at most, at any belt speed. When a section passes in less than a second it stays on,
  and machines side by side start a little after one another (`src/render/motion.ts`).
- **Where it does it:** `across` is the z of the spot where the next tree, house or sheep will stand, and `rise` how high the
  land lies where the tool meets it. Both come from `Arrivals.spotOf()` in `src/render/arrivals.ts`, which also places the
  thing. They are those of the last strike until the beat that ends in the next one, and move on in the first half of it.
- **What a fitting shows:** `under` is how high the land under the feeler's roller or the plough's blade reaches. `found` is
  whether the coming blow may land, or how far the blade is down, and `seeks` what a feeler feels for. The blade lands on the
  beat that brings the first cell with a peg under it. The mallet goes by its machine's own `sinceStrike` and `cellsSinceStrike`. `sinceFitted` counts from when it was put on.
- Contact lies `strikeAt` of a cell after the simulation's step, a design number in the manifest. The
  renderer has worked it in already, and what a machine makes appears at its contact.

```ts
hammer(pose, { beat, striking, sinceStrike, cellsSinceStrike }) {
  const fall = striking * Math.max(0, (beat - 0.7) / 0.3) ** 2;             // down just before contact
  const back = Math.min(1, Math.max(sinceStrike / 0.3, cellsSinceStrike / 0.6)); // up again, whatever the speed
  pose.position.y = -1.6 * Math.max(fall, 1 - back);
}
```

**Passengers** have moods. `src/techart/moods.ts` lists them, and `src/techart/postures.ts` holds the posture that each
one is: `mood`, `moodBefore` and `sinceMood` come in, and one fades into the other. `src/render/feelings.ts` decides who
feels what. Moods that last (waiting, looking, bored, asleep) follow from the state, so they are right as soon as a game
has loaded. The others are set off by events, and no two people ever start together. `src/render/passengers.ts` draws
them, and `view.act(voice, mood)` moves the one who speaks. While the player has a hand on the lever, tell
`Passengers.watch()` where its knob is, and the two on either side of it are `watching`. When a scene shows the train
out in the open (`outside` in its `Staging`, unless `train.shades` is off because somebody looks out of the carriage), they
lean out of the windows on the audience's side. About half of them wave (`farewell`), the others look `ahead`, and one
hat at a time goes up in each carriage. Note that `fastForward()` drops events, so passengers sit through it unmoved.

**The sleepers** in the night carriage have the same moods and postures. `src/render/sleepers.ts` seats them wherever
`NightCarriage.matrix` is, in one draw call, and lets them go by `night-seen`: land that is new to them lifts their heads and sets
their caps swinging, and over land that they know they nod off and the caps hang still. Every cap is a small pendulum
(`pendulum.ts`), so it also flies back when the player rolls the carriage along, and stays plumb while the crane turns it over. A
scene has to do nothing for that. `Sleepers.jolt()` makes them all hop. Four of them have a voice: `nightcap`, `curlers`, `eye-mask` and `bear`.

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
who asked their system for less motion, moves become cuts, unless the shot is `firm`.

`leaveCarriage({ reveal: true })` is the slow first pull-back through the window. Without `reveal` it is
the short trip, and `enterCarriage()` is the way back in. `worksOf(state)` in `works.ts` says where
the carriage stands and what the camera keeps out of, all of it worked out from the path and from where the night carriage hangs. Add anything
that stands in front of the strips to its `solids`. `npm run shots -- --guides` draws them.

`view.setMargins({ top, right, bottom, left })` says how many pixels along the edges the interface covers for
good. The works are fitted into the rest, and the picture glides there when it changes. `view.toScreen()`,
`machineOnScreen()`, also of `'night'`, and `speakerOnScreen()` give spots on the page to pin labels to. So do `stationOnScreen()`
and `cellOnScreen(strip, slot)`, which ride along with the belt, `placeOnScreen(strip, place)`, past which the land goes,
`bayOnScreen({ strip, run, bay })` and `crankOnScreen()`. They are null when there is no such thing, and their `visible` is false
outside the picture. It does not say whether something stands in front.

`view.setDetail('low' | 'medium' | 'high')` sets how sharp the picture is, how fine its shadows are and how far away things
are still drawn in full. `'auto'`, the default, starts high and takes away only what the computer cannot keep up with. `view.detail`
says what is drawn now.

`view.listener()` gives `inside`, from 1 in the carriage to 0 three metres outside it. While some scenes are on it also
says how many metres the train or the works have `rolling`, how far `outdoors` the picture is, from 0 to 1, and whether the
works stand `still` in the picture while they run on in the rules.

## Scenes

The big moments, in which the world itself changes, are in `src/render/scenes`. A `Scene` is a pure function of the
state and of the seconds since it began, counted in the game's own ticks (`arrivalSince` and the like). So a reload,
a hidden tab or a fast-forward lands in the right moment, and any moment can be drawn and looked at. Nothing about a
scene is saved, and nothing in it changes the rules.

On every frame a scene that is on hands back one `Staging` (`staging.ts`), and `World` draws accordingly:

| Field | What it changes |
|---|---|
| `state` | Another state is drawn in place of the game's own. Keep one object for as long as it says the same: a new one counts as a loaded game |
| `routes` | Where the strips lie. A `Route` is a list of points, one per cell, the place at which a loop has been cut open, whether its ends are `closed`, and a `shift` along the points. The land keeps its order and whatever stands on it, so the player's own strip can go anywhere without being built again |
| `amounts`, `working`, `hidden`, `turned` | The `amount` and the `working` of a fixture, fixtures that are not there, and how far the wheels have turned by themselves |
| `outside` | Draws only the land, the train and what the scene has brought |
| `cleared` | Takes the line shaft away from the front of the stage, and what its machines are fitted with, for the train that leaves |
| `train`, `works` | Where each carriage has gone, whether its lamps burn, who points out of the window, and the works with the train there, for the camera |
| `night` | Where the night carriage is instead of under its rail, and how far it is turned over |
| `newest` | The topmost carriage has only just been bought: how high it still hangs over its place, and whether it has landed |
| `mountains` | The same for the mountains, with their frame, wheels and nets. Their land comes along on a `Route` |
| `stationIn` | Seconds until a new part of the station unfolds, so that the camera can be there first |
| `splice` | When the needle came down, for the effect on the seam, and whether the passengers applaud yet |
| `background`, `light` | What is seen where nothing is, and a change to the light. The shed's own comes back after the scene |

What a scene leaves out is drawn as always. It may not cost a draw call while it is not on. Its `cues` are sounds at a
moment: `Scenes` hands out each one once, as it passes, and not at all after a jump in time. Camera moves of a scene
play with `firm`, so they need a calm version of their own for players who asked for less motion.

**The last scene** is in `scenes/ending`. `silence.ts` plays while the train brakes and while the works stand still, and
`crossing.ts` from the cut to the next shed. `plan.ts` holds every time and distance (`BEATS`), and says where each
carriage is at any second. `lay.ts` lays the player's own strip out through the doors, `set.ts` is what lies out there, and
`shots.ts` is the camera's list, each shot with a `calm` picture. Two things are worked out from the land: when the
best of it passes the window, and when the first sheep does. `view.ending` tells the interface which line is said, when the
card lies on the picture, and that nothing else does. `view.skipEnding()` goes straight to the card.

**The splice** is in `scenes/splice`. For the rules it takes no time, so the scene draws a copy of the game in which the belt
stands and the strip is still open, and gives the game back at the cut to the whole loop (`BEATS.loop`). `loose-end.ts` works
out the way of the end out of the Pit, along the return run and round the last wheel. The strip is as long as the loop from
the first moment, and what there is no room for lies in the Pit. It is sewn 1 m to the left of its place, where the needle
comes down. For a player who never opened the Undercroft, that opens first, and everything is `OPENS_FIRST` seconds later. A
game that is opened in the middle of it shows the finished loop. `view.bare` asks the interface to take all paper off the
picture, and Escape ends the scene from the first second on.

**Arrivals** are in `scenes/arrivals`: something large that was bought comes into the shed. `Arrival` does what they share. It
begins when a count in the state grows between two frames that follow each other, so neither a loaded game nor a hidden tab
sets it off. The camera goes there and comes back to where the player was, and whoever takes hold of it before that keeps it.
Escape or a click ends it at once. Players who asked for less motion keep their view, and what arrives still arrives. The
game runs on all the while. A new one says what it counts, for how long it lasts, what the camera sees, and its `Staging`.
`carriage.ts` lets the second and the third carriage down on the crane, and `undercroft.ts` goes down with the wall and
lights the new bays one after another. Lamps for that come from `lampOver(bay, power)` in `shed-light.ts`: a lamp at any
other height may shine on the machines and not on the land below them. `mountains.ts` lets the mountains down on ropes behind
the train, with their wheels and their land, and whoever sits in the carriage sees that from there (`fromTheSeat`).
`station.ts` rides along with the station while its next part unfolds. `viewOf()` picks a view in which neither the train nor
a machine stands in the way. The lamp that goes along `follows`, so it belongs to every run and shines round the wheels too.
Once the camera is back, the white cone that calls the player to a bay stands behind the station until it is clear of the train,
and for a moment more. Round the wheels the cone `leans` with the land. Behind the spokes of the Great Wheel nothing can be
seen, so there the camera stays with the player, and the light waits until the station has come out.

**From Stop on** (`ending/stopping.ts`) the belt runs until the station comes round, which takes up to a lap. So the camera
goes to the station at once, a passenger says where the train will stop, and the cone follows the station until the belt slows
down. `Visit` in `scenes/visit.ts` is such a trip of the camera there and back, for any scene.

`npm run shots:scene -- ending` photographs a scene as a strip of pictures through time. Where each one begins is in
`scripts/lib/scene-starts.ts`.

## Building

`view.builder` holds the player's tools. The mouse and the interface use the same calls: `choose(kind)`,
`pickUp()`, `select()`, `cancel()`, `remove()`. `status` says which tool is in hand, what the pointer is
over, and the bay it aims at with the rules' own reason if the machine does not fit. Everything that
changes the factory is a command, and the preview asks `check()`, so it never disagrees with the rules.

**The night carriage** goes through the same calls under the name `'night'`: `select('night')`, `pickUp(state, 'night')`, and
`hovered` and `selected` say it in place of a machine's number. `status.spot` is then the bay at its middle. It hangs on a rail, so in
the hand it is no ghost: the carriage itself rolls along under the pointer, right up to what is in its way, and stays there when it is
let go. `remove()` refuses it. `src/render/night.ts` holds its place and size (`NIGHT`): 10.8 m long, in front of the shaft and clear of the
stands of both wheels. `NightCarriage.matrix` is where the model stands, for whoever sits in it. The model is `night-carriage`, on its wheels as
the day carriage is, and until there is one nothing is drawn.

| Input | In the shed |
|---|---|
| Left drag | Moves along the works. On a machine: carries it to another bay. On the night carriage: rolls it along its rail |
| Left click | Selects, places what is in hand, turns a peg of the machine that is selected, or sits down in the carriage |
| Right or middle drag | Swings around |
| Right click, Escape | Puts the tool away |
| Wheel, pinch, + and − | Nearer and further, at the pointer |
| Double click | Goes to look at that place |
| W A S D, Q and E | Slide and swing |
| Arrows | With a machine in hand: carry it from bay to bay, skipping those that refuse it. Otherwise they slide |
| Enter | Puts down the machine in hand |
| 1 to 9 | Takes a machine in hand, in the order of the manifest. Shift keeps it for the next |
| M, V, Delete or X | Moves, copies the kind of, or removes the machine pointed at. The night carriage can only be moved |
| H or Home | Shows the whole works |
| C | Into the carriage and out. Escape and scrolling back leave it too |

A button that has the focus keeps Tab, Enter and Space for itself. `controls.enabled` belongs to the
interface, which turns it off while a menu is open. `view.markBay()` hangs the calling light over a bay.

`npm run check:playing` goes through all of this with a real mouse and keyboard, then handles the camera
roughly at random and fails if the works are ever out of view.

## Events

| Event | Carries |
|---|---|
| `machine-placed`, `machine-moved`, `machine-removed`, `pegs-set` | machine, kind. A swap sends `machine-moved` twice |
| `machine-beat` | machine, kind, strip, run, bay, place, step, outcome, and `took`: false for a strike on land without grass |
| `thing-fell` | tree, house or sheep; cause `unset` or `shaken`; the place it left; `onto` land, boards, net or pit; the place or net bay |
| `thing-hoisted` | one for each tree, house or sheep that leaves a net: which, strip, the net's bay, and the machine it went to |
| `section-seen` | strip, its peg, sight, `last`: what this place looked like when passengers last saw it, what covers it now, `because`, the `share` of the fare that is left, and what was paid |
| `night-seen` | the same, for passengers of the night carriage |
| `night-hung` | the bay at the middle of the night carriage, after a move |
| `first-movement`, `locomotive-started` | the tip for the first |
| `unlocked`, `upgraded` | manifest id, and the new level |
| `roll-low` | `warning` 1 at a quarter of the roll, 2 when it will not stop ringing |
| `spliced`, `station-part-built` | parts that stand |
| `arrival` | `now`: the state it has got to. `running` if the player has called it off |
| `run-began` | which run it is, counted from 1 |
| `time-away-paid` | seconds, coins |

A **sight** is `bare`, `muddle`, `station` or the id of a scene, with `+snow` at the end if it is snowy. `because` says why the
fare was what it was: `first` (never seen before in this game, a new postcard), `fresh`, `repeat` (like the section before
it) or `seen-last-lap`, which may be a repeat as well. At night `seen-last-lap` means that the place has not changed since `last`, and nothing is `first`. Snow makes no scene new: `sceneOf(sight)` is the sight without it. The mountains send sights too, and pay nothing themselves. The station is always
`fresh`, and has no postcard.

## Commands

`simulation.dispatch(command)` changes the state or refuses with a reason. `simulation.check(command)` gives
the same answer without doing it. Previews ask it, so they never disagree with the rules. `isIdleSpot()` says whether a
machine that fits in a bay would achieve nothing there.

| Command | Notes |
|---|---|
| `place`, `move`, `remove` | Moving is free and keeps everything about a machine. Onto a taken bay it swaps the two. Removing pays back the price of the last one of its kind. The first one of a kind that was under a sheet is in the sheet's price, so `machinePrice()` is 0 for it, and nothing comes back |
| `set-pegs` | All eight at once |
| `hang-night` | The bay at its middle, 1 to 8. `taken` if a machine stands in one of its three bays, `locked` before there is one |
| `crank` | One pull. Send one for each, or keep sending while a button is held |
| `set-speed` | Sections per minute, once the locomotive runs |
| `unlock`, `upgrade` | By manifest id. `nextUnlock()` and `nextUpgrade()` say what is next, its price, and what it `needs` first. An unlock may also wait for `laps` after the splice, if its entry has `afterLaps`. It is `delivered` once only the money is missing |
| `splice`, `build-station-part` | From the first bell on, and once `isStationOffered()`. What the station waits for is in its entry |
| `stop`, `let-go`, `cut`, `next-run`, `begin-again` | See [the arrival](#rules). `next-run` takes a keepsake from `state.offered`, or null once there are none left |
| `time-away` | Sent by saving, not by the interface |

A reason is one of a few codes, listed at `Refusal` in `types.ts`, which the interface puts into words:
`locked`, `money`, `steam`, `taken`, `no-such-bay`, `train`, `wrong-way-up`, `done`, `out-of-range`, `invalid`. For
showing prices, steam and limits, `src/sim/index.ts` exports the functions that the rules use themselves.

## Pegs

Every machine has `pegs`, eight times true or false, set all at once by the command `set-pegs`. A new
machine has them all on, see [the rules](#rules) for the exception. `pegAt(strip, place)` says which peg counts for the section at a place: sections
are numbered in the order they left the roll, and the number carries on lap after lap across the splice.
The peg to show under a machine's pointer is therefore `pegAt(strip, bayPlace(path, run, bay))`. All
machines read the same number off the same section, so equal pegs meet on the same land. Pointing at a peg
lights up all the land that it stands for, and `view.markPeg(strip, peg)` does the same from outside. While that
peg is off, the machine's beats have the outcome `off`. The Crimper is the exception: it works on every section,
and a peg that is off makes flat ground.

On the loop, the peg of a section changes once a lap, where the strip starts: at the left end of the floor run.
With 58 sections it is two higher each time, so patterns shift by two sections per lap.

## Words

`src/words` holds every text as data. The interface, audio and app folders show it and write none of their own.
Names and descriptions of things in the game are in `src/content/names.ts`, and read from the manifest. `fill(text, { n })` puts values into the gaps.

**Passengers.** Call `passengers.update(state, events, seconds)` once per frame. It returns a `Remark` when someone
speaks: `words`, `voice` (which hat), `mood` (which posture), and `seconds` to show it. Otherwise null. From `stopping`
on they fall silent by themselves, because the ending has its own lines in `ending.ts`, and after `run-began` they
start afresh. `hushed` silences them at any other time. Nothing about passengers is saved.

- `hearing.ts` turns events into what can be seen from the window. Nothing below the stage gets through.
- `conditions.ts` says when a line is true. `lines.ts` holds the lines, by condition and by hat.
- `chatter.ts` picks who speaks. At most one line at a time, news before troubles before small talk, and longer
  silences the longer nothing changes. The numbers are in `PACE`.
- `journey.test.ts` plays a whole game on the real rules and fails if a condition never comes true.

To add a line, put it under a condition in `lines.ts`. To add a condition, make the journey reach it.

## Lessons

`src/interface/lessons` shows the conductor's notes. `course.ts` (the first shift) and `later.ts` (what comes up afterwards)
decide what to say, and touch nothing on the page, so tests can play them. A step ends when the state of the works shows that it was
done, and everything before it with it. `lessons.ts` finds the thing that a note means on the page, and ties the string to it.

- To add a note, write its words in `src/words/lessons.ts` and an entry in `NOTES` in `later.ts`. They are in order of urgency,
  come up once each, and never two within 15 seconds.
- While a note asks for something, the page has the class `calm`, in which no ticket is red, and the Company's notices wait.
  Only trouble with saving goes first. A new red thing in the interface needs a rule for `.calm`.
- What the player has learned is kept in the browser beside the settings, and not in the save: `kept.lessons`.
- `scripts/interface/lessons.ts` plays a newcomer who does what the notes say, with a real mouse. `check:playing` uses it, and so do
  the pictures `npm run shots:interface -- lesson-peg` and the like.

## Saving

`src/storage` keeps one game in localStorage, which, unlike IndexedDB, can still be written while a tab
is closing. The game is stored every 5 seconds, a second after a command, and when the tab is hidden or closes.
A closing tab may get no time to save, so up to that much can be lost.

- A save is read back before it is stored. One that cannot be read is never written.
- The save before the latest is kept too, and is used if the latest is damaged.
- A save that is `damaged`, `too-old` or `too-new` stays untouched until the player chooses to start
  again. It is then put aside, not erased.
- The tab opened last owns the save. An older tab stops and says so.
- Where the browser blocks storage, the game runs without saving. `saving.status` tells the interface.

**When the state or a path changes shape**, `src/sim/shape.test.ts` fails. Raise `STATE_VERSION`, extend the checks in
`save.ts`, and update the snapshot. Until release, old saves may be refused. After it, write a migration.

**Time away.** When a stored game is opened, or a hidden tab is shown again, the simulation receives the
command `{ type: 'time-away', seconds }`. From one minute on it pays a fifth of what the last minute earned per
minute, up to ten minutes' worth of full fares. Nothing else changes: the belt does not run on.

## Sound

`src/audio` hears what everyone else sees: state, events and the camera. `audio.update()` runs once per frame.

- **The belt is the conductor.** A clock follows the drawn position of the first strip, 35 ms behind the
  picture, so that a blow is known about before it is due. Four, two or one cells make a beat, depending
  on speed, and that changes only on a bar line. On a fast belt, eight pegs are four bars of the tune.
  No belt, no beat.
- **Machines** sound on every `machine-beat`: a blow for `struck`, without its note if nothing took, a dry
  click for `busy`, nothing for `spared`, `held` and `off`. The blow falls `strikeAt` of a cell after the cell
  arrives. Animations must make contact at the same moment. While a kind of machine is striking, its
  instrument plays in the band.
  A second blow, or the end of a breath, comes when the machine has charged so far again: `second` and `breathesUntil`
  in its `.sound.ts` hold the same numbers as `TURN` in the Shaker's animation and `SNOWS_UNTIL` in the Weather Loft's.
- **Fittings** add to their machine's sound, from the same `machine-beat`. The feeler's arm clacks only when it moves:
  down before `struck`, `busy` and `spared`, up, and softer, for `held` and `off`. It starts half a cell before the contact
  and is there 0.12 s later. The mallet knocks half a cell after a `struck`, so blow and knock take turns.
  Felt replaces both blows of a Shaker by padded ones. A plough shoves with every `thing-fell` that it causes, `shovesAhead`
  cells ahead of its Crimper, and knocks once where pegs begin and its blade comes down.
- **The locomotive** strokes with every cell of the main strip that divides by 4, once it turns the belt. The near side
  comes with those that divide by 8, and is louder. That is on the beat at every speed.
- **A change of gear** is `gear-out` with the cell in which `shaft-changed` comes, and `gear-in` two cells later, higher
  if the run is now fast. After that the run is heard to be fast, because its machines strike twice as often.
- **Cues** are all other sounds. Their names are the files in `src/audio/cues`, each with a line on when it
  belongs. The table below says who plays which. `playCue(name)` with an unknown name logs an error.
- **Volumes.** `setVolume('master' | 'music' | 'effects' | 'ambience', 0..1)`. Audio does not store them.
- **Errors.** Nothing that goes wrong in sound reaches the frame. Each error is logged once, and the game plays on.
- **The carriage wall.** `listener.inside` runs from 0 in the shed to 1 in the carriage, and may be anything
  between while the camera passes the window. Everything in the shed is then heard through wood.
- **Moving with the tune.** `audio.tune()` gives the note of the melody that sounded last: `height`, 0 to 1 from its
  lowest note to its highest, and `secondsAgo`. It is null before the player's first click, while the belt stands and
  in the eight bars that belong to the machines alone, once there are three kinds with a Planter among them. So whatever
  follows it needs something to do without it.
- **Waiting.** When the belt stands because nobody turns the crank, the tune and the clack stop with it, and the band holds
  its chord until the tune goes on. Before the first pull there is only the air in the shed.
- **Silence** belongs to the arrival. From `braking` on the music runs down with the belt like a music box, and one
  player after the other packs up. At `arrived` nothing at all is left, not even the air, and nothing comes back but what the last scene plays.
- **While the picture's belt stands** although the rules go on, as in the scene of the splice, that scene sets `still` in
  `listener`. Then only cues are heard, and no chime for what is new, since all paper is put away. When it is over, the tune comes in where the belt now is. Times inside the cues
  before the needle: `points` in its notch at 0.4 s, `roll-down` lands at 1.85 s, `rails-up` catches at 1.2 s,
  `loose-end` lies still at 3.9 s, `trolley` stops at 1.2 s, `ends-meet` touches at 0.25 s. `splice` makes nine stitches, the
  first at 0.3 s and one every 0.085 s, and calls `nets` at 2.4 s.
- **What arrives on the crane** has one cue for the way down and another for the landing, so that a scene can be left in
  between: `carriage-down` lasts 2.6 s and `mountains-down` 4.1 s. In `unhooked` the two chains meet at 0.32 and 0.8 s.
  `bay-light` goes one note up the scale each time it is called again within 0.4 s, so call it once for every bay.
  `punch` does the same within five minutes, and starts over after ten.
- **The last journey** is led by whatever rolls in it. The scene passes two more fields in `listener`:
  `rolling: { on: 'works' | 'rails', metres }`, how far it has come since it began to move, and `outdoors`, 0 under
  a roof and 1 under the sky. `metres` only grows, also while the works run backwards, and stays the same while a train
  stands. Leaving `rolling` out while it moves means that the scene was skipped, and everything fades. On `works`
  there are the belt, the clack and paper running out. On `rails` there are the engine, the wheels and the tune, played
  once by the whole band with a beat every 4 m: the engine alone, then from 64 m on, at the doors, the tune, until the
  train stands at 320 m. It ends on a question. Play `arrival` a few seconds later, and it is answered.
- **The first lap** after the splice is played a whole tone higher, with brass.
- Browsers start no sound before the first click or key. The sounds load with the page, about
  1.4 MB, and the instruments are worked out in a worker. Until a sound is there, it is not heard.
- Every recording has its prompt, seed and cut in `scripts/audio/recipes.ts`. `npm run audio:master` makes
  the files again from the raw takes, which are too large for the repository.

| Played by | Cues |
|---|---|
| audio, from events (`reactions.ts`) | `jolt` and `applause`, `engine`, `remove`, `unlock` (also for a part of the station), `undercroft`, `buy` (an upgrade), `fit` (hook at 0, seated at 0.5 s, nuts at 0.7 and 0.95 s, a shake at 1.35 s), `unfit` (nuts at 0 and 0.2 s, off at 0.45 s), `plate` (a feeler is set), `gear-out` and `gear-in`, `pipe` (0.9 s after a boiler is bought, with a higher note each time), `cut`, `fare`, `delight` (first sight of a scene, or of a new part of the station), `yawn` (repeat), `bored` ("Seen it!"), `fall`, `drop`, `bleat` |
| rendering, on the frame in which one sees it (`View.takeCues()`) | `place` (a machine lands: 0.16 s after the click, 0.34 s from the crane, 0.7 s if it is the first of its kind; also for a move), `warning` and `alarm` (the first stroke on the bell, see `src/render/bell.ts`), `crane`, `crank` (each click of the ratchet), `lever` (the regulator reaches its post), `rails-up` (1.1 s after the splice, unless a scene moves `return-frame`) |
| whoever shows it | `press`, `hover`, `open`, `close`, `refuse` (dispatch() said no), `stamp`, `punch` (with the hole in the ticket of lessons), `stop-called` (at once, when the player calls for the station), `station-part` (as it begins to unfold; it stands after 0.42 s), `peg-in`, `peg-out`, `lever` (the regulator, and setting a shaft), `glass`, `points`, `roll-down`, `rails-up`, `loose-end`, `trolley`, `ends-meet` and `splice` with `nets` and `ovation` (in this order, by the scene), `shears`, `doors`, `settle`, `chains` (on the deck after 0.57 s), `lowered` (lands after 0.65 s), `coupled` (each upper carriage, and a new one that lands on the roof), `carriage-down`, `unhooked`, `bay-light`, `mountains-down`, `mountains-stand`, `whistle`, `train` (the first movement), `brakes` (24 m before the stand), `arrival` |

Not every event is heard. Passengers sigh at most every 20 seconds, and things that keep falling are loud
only the first time. The interface should not play a cue from the first row, or it is heard twice.

## Budgets

For one frame of the fullest factory, on an ordinary laptop. Draw calls and triangles include the shadow
pass.

`npm run measure` opens a window and prints how fast the game draws on the graphics card of that computer, first in step with
the screen and then as fast as it goes. All other scripts draw without one, so their times say nothing about a player's. Measured
so far: an RTX 3050 under Windows 10, in Chrome at 1920 by 1080, holds the 60 of its screen in `large`, with 16.9 ms for the slowest
frame. Nobody has measured a laptop yet.

`npm run check:budgets` fails when the largest factory goes over: the finished loop with a machine in every
bay, the night carriage in the place of three of them, and a hill, a tree, a house and a sheep on every cell. It looks from every viewpoint and from places in
between. Then it builds, removes and changes views over and over, and fails if anything is left behind on the
graphics card.

| | Budget | `large`: 45 machines, 752 cells |
|---|---|---|
| Draw calls | 250 | 239 |
| Triangles | 2,500,000 | 2,334,270 |
| Simulation, per tick | 4 ms | 0.005 ms on average, 0.1 ms in the slowest of 1,000 |
| Preparing a frame, on the CPU | 4 ms | 2.9 to 3.8 ms, in a slow container. The checks on GitHub are two to three times as fast |
| Size of a save | 500 kB | 33 kB |

Preparing a frame is the slowest one in twenty, in a container without a graphics card. Half of all frames take
1 ms or less there.

`npm run check:budgets -- --bill window` lists what each model costs from a viewpoint, the dearest first.

**Shadows** are drawn only for what stands in the sun, which is the run past the windows. Whatever lies more than about
3.5 m below it casts none (`isSunny()` in `near-sections.ts`, `casts` in `InstancePool.add()`). Things on the land cast the
shadow of their far shape. All trees do so in one draw call, all houses in another and all sheep in a third: `ThingShadows` in
`things.ts` holds every variety, and each copy keeps its own. All looks of a hill share one shadow. The upper carriages cast none either, or each new one would put
the land at the player's window in the shade. A machine casts one only if it reaches the
daylight, which begins at the train, and what lies under the train casts none.

**Who may still take how much**, on top of the 239 draw calls that are taken. A part that moves on its own costs one, and
one more if it casts a shadow. Copies of the same geometry are free.

| Still to come | Draw calls | Triangles | Who |
|---|---|---|---|
| Left and right halves of one shape, turned instead of mirrored: `shepherd`, `shaker` | -2 | | Who models them |

That makes 237 and 2.3 million, which leaves thirteen. If it gets tight: the six shadows of the hills could be one, as those of
the trees are, and the Shepherd casts six where two would do. Houses and sheep in the nets could be of one kind each, which
would save five more, but then one changes its looks as it lands. The station needs nothing extra, since it takes the place
of land and machines. Nor does the bell on the roll, because the roll is gone in the fullest factory. If something needs more, casting fewer
shadows is the first place to look: the bill says how many each model draws, and `NO_SHADOW` in `fixtures.ts` names those that do without.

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

The largest factory the rules allow holds fewer: 48 machines, and up to 2,280 things on its 760 cells.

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
