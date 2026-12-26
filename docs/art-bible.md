# Art bible

The Stationary Express is a railway poster that you can walk around in. Owned by art direction. Read all of
it before you make anything visible. The palette is in `src/techart/style/inks.ts`, sizes and limits are in
`src/models/measures.ts`, and those files win over this one.

![The selling view](art/thumbnail.jpg)

## The style in eight rules

1. **Print, don't paint.** Every surface has one ink. The ink is printed in three flat steps: light, body,
   shade. No gradients, textures, gloss, reflections, outlines or fog.
2. **Shade changes hue.** Greens go to teal, warm inks to plum, white to lilac. Nothing goes to grey or black.
3. **Grain only at the edge of shade.** It looks sprayed on. Plain areas stay plain. The material does this.
4. **Smooth curves, crisp folds.** This is not low-poly. A round thing has a round outline, and a fold is one
   sharp line. Every cut edge has a bevel that catches the light.
5. **Day above, night below.** The stage is sunlit. Everything else is deep blue, with a pool of true colour
   under every lamp that is lit. Land that hangs is lit from below by moonlight. The moon also falls through the
   windows, but onto the building alone: never on the sky cloth, the train, the works or the land.
6. **Colour is a code.** Bottle green stands still. Vermilion moves. Brass touches the land. The land has all
   the other colours, and red only on its roofs. The train is the one big red thing that does not move.
7. **One idea per silhouette.** If the black outline does not say what it is, detail will not help.
8. **It is all a stage set, and proud of it.** The sky is a painted cloth with an edge you can see. From the
   carriage, that edge must never show.

| From the carriage | From the shed |
|---|---|
| ![A real journey](art/carriage.jpg) | ![A mad machine](art/shed.jpg) |

## Right and wrong

Right is on the left.

![Land](art/right-wrong-land.jpg)

**Land.** Wrong: facets, grey shade, a colour per part, legs like table legs. Right: fat simple masses with one
bend in them, thin dark legs and trunks, shade in another hue.

![Machines](art/right-wrong-machine.jpg)

**Machines.** Same shape, twice. Wrong: colours that mean nothing, small detail along the frame, where nothing
happens. Right: the eye goes to the tool, then to the drum. Detail sits only where something turns, joins or bites.

![People](art/right-wrong-people.jpg)

**People.** Wrong: a face to read, a small head, arms like planks. Right: hat, egg, coat.

## Palette

![All inks with their values](art/palette.svg)

A model names an ink, never a colour: `ink(shape, 'bottle')`. The material picks the plate by light and by place,
so nobody models a night version. Need another colour? Ask art direction. Do not mix one in.

- **Land:** `lime` and `meadow` for grass, `wheat` for fields, `pine` for conifers, `rust` for autumn trees,
  `lilac` for mountains, `paper` for wool, walls and snow. Bare land is `paper` too: a page not printed yet.
- **Works:** `bottle`, `vermilion` and `brass` by rule 6. `timber` for boards and slats, `navy` for drum faces and holes.
- **`dusk` is for the shed itself** and nothing else. It keeps the background quiet.
- **`cloud` is paper that stays pale by night.** Only for the cloud of the Weather Loft, which would sink into the navy.
- **`kraft` is old wrapping paper**, for the bare land of the second-hand mountain strip and nothing else.
- **`signal` is for marks the player must read**, such as pegs. It looks the same everywhere.
- `tone` pushes a surface towards light or shade, and sprays grain if it varies over a face. Use it to darken
  hollows and to lift a tool off its frame, by 0.5 at most.
- `liveryA` and `liveryB` are filled in for each copy. They only exist where the renderer supports them: the hills and slats so far.

## Sizes

In metres. The land is a model railway and the people are life-size, which nobody notices through a window.

| | | | |
|---|---|---|---|
| Section, bay | 4 long, 6 across | Machine | up to 4.6 tall, its tool rests at 2.1 or higher |
| Hill | 1.1 high | Carriage | 13.4 long, windows 2.0 × 1.2 |
| Sheep | 0.9 high, 1.2 long | Passenger, seated | 1.35 with a hat, head 0.36 |
| Tree | 1.3 to 1.9 | Small, inner and Great Wheel | 2.55, 5.09 and 10.19 in radius |
| House | 1.5 to 1.7 | Thinnest part | 0.04 on land, 0.1 on machines |
| Church | 2.1 with its spire | Bevel | 0.02 on land, 0.05 to 0.1 on machines |

Chunky beats correct. If a part would be thinner than the table says, leave it out or make it fatter.

## Machines

![The Crimper at work](art/crimper.jpg)

`crimper.model.ts` is the benchmark. Open it next to yours.

- **A quiet green frame with one oversized tool in it.** The tool fills at least half the width of the bay and
  the full 6 m of the strip, or travels across all of it. Three to five big shapes, then stop.
- **The tool looks like what it makes.** The Crimper's lobes are its hills.
- **The drum hangs in front of the middle of every machine.** From the front, which is how players see it, a tool the
  size of the drum disappears behind it. Go around it, above it or wider than it.
- **Two parts that cross may not share an ink.** A brass arm on a brass disc is one lump. Put `navy` between them, as on the
  drum: brass rim, navy face, brass on top. The same goes for the lamp: keep it clear of the place where the tool meets the land.
- **The frame stands on the rails** in front of and behind the strip, on the shared `sill`. The front must stay
  open, so that the land can be seen passing through.
- **At rest the tool is held up high,** at least 2.1 m over the bare strip. When it works, it comes down. Players learn from
  this why hills stopped appearing, so make the difference between up and down large. The frame itself leaves everything
  up to 3.45 m open.
- **Built by one maker:** use `src/models/parts/machine-parts.ts` for sills, axle caps, bolts, hand wheels, the lamp beam and
  the drum mount. If two machines need a piece, move it there.
- **Finished from below and behind.** It may hang upside down.

Each has its own outline. These are starting points for the modelers, and the first column is fixed.

| Machine | One idea | Frame |
|---|---|---|
| Crimper | a flower rolled along the ground | round gateway |
| Flocker | three brass bells on one yoke that ring grass onto the hills; from the front they are one bell | tall A-frame |
| Shepherd | a giant crook that curls around the drum and bows, with a sheep in its sling | low table on four legs |
| Planter | one brass star with a tree on each point, of every kind that may come up, always upright like the cars of a Ferris wheel; it slides to where the tree belongs | very low A-frame with a mast, star higher than the frame |
| Village Press | a book press with a village cut into its plate | square, with a huge screw and hand wheel |
| Weather Loft | a flour sieve under a cloud-shaped bellows | four thin legs, wide at the top |
| Shaker | two giant woven carpet beaters that strike the back of the strip in turn, so that one always stands up | hangs, a V with the drum at its foot, on one low sill; one arm in the middle carries both beaters, which lean out like the ears of a hare, all within 2.3 m behind the strip |

**Where the player should look.** One bay at a time can call: a flat white cone stands *behind* whatever is there, so that the
machine is dark against it, and an empty bay looks like an open stage. It is the only large bright shape in the works, so it is
found at once, even in the view of the whole shed. It is white, because yellow is lost on the painted sky. Set `calls` on a
lamp for it. Never use two, and never use it for praise.

The station calls in the same way, after a part has been bought and while the train is about to stop. Its cone belongs to the land:
it rides along, leans round the wheels and hangs upside down in the cellar. A bay that calls goes first.

![A bay that calls, with a machine and without](art/calling.jpg)

**How a machine shows that it works**, readable from the far end of the shed:

1. Its **lamp** is on only while it works, and gives its whole bay true colour: drum, tool, frame and land. A blue machine is
   idle, waiting, or switched off for this section. No shaft of light hangs under the lamp, so the white cone that calls the
   player is the only one in the hall. The pool opens from the tool outwards and never blinks more than once a second.
2. The **tool strikes**: a slow lift, a fast fall, a small jolt at contact, and a slower way back.
3. The **peg drum** is the same on every machine and in the same place. The peg under the brass pointer is the one
   that counts now. A missing peg is a dark hole.
4. What it makes **pops up at contact**, past its full size and back. No smoke, sparks or numbers in the air.

![At rest, pointed at, a preview that fits, one that does not, and snow](art/states.jpg)

The material does these for every model: **pointed at** is lit all over, a **preview** is cream spray where
it fits and vermilion where it does not, and **snow** lies on whatever faces up. Do not model any of them.

### Fittings

A machine carries one fitting at a time, and the player sees which before reading it.

- **A fitting changes the outline.** If the machine looks the same in black at its size in the shed, about 90 pixels high, it
  is a decoration and not a fitting.
- **Each kind is one thing with one place, on every machine:** the feeler is a signal post ahead of the machine, and the mallet
  swings under the left half of the sill. So a player who knows one knows them all. What fits only one machine belongs to its
  tool: the Crimper gets a snow plough of brass ahead of its rollers, and the Shaker's beaters get woollen mittens.
  Two lobes of the same size make a heart, so a mitten has one high palm and a small thumb far below its top.
- **Its movement says what it does, and the land answers.** The feeler's roller strokes the land and its arm drops for go. The
  mallet knocks half a cell after the machine, and what has just been set gives a small start and sits. What the plough shoves
  off falls towards the player, never out of sight.
- **It stands before the line shaft, never in it,** and it leaves its neighbour's lamp free.
- **Its icon is a drawing of the part,** not of the idea: whoever has seen one finds the other.
- **It is a little overdressed,** like the locomotive with its hats, but in no new colour, and nothing stands in front of the
  drum, the tool or the lamp. It has to work hanging, too.
- **Fitting one is a moment:** down on a hook, two brass nuts spin, the machine shakes itself once and goes on. Under two
  seconds, and the player can keep working.

## In the air

![The splice, a third of a second apart](art/effects.jpg)

Everything that flies is a solid thing made of paper, brass or land, in the same ink as the rest. No smoke, sparks, glow or
see-through, and nothing fades: it pops up, shrinks, or drops into something. `src/techart/effects/` has all of it.

- **Falling land** slips first and holds on for a third of a second, so that the player sees which one it is. It turns over
  once. On grass it lands on its feet, squashed. On bare boards it lies on its side long enough to be missed, and then goes.
- **Fares** are fat coins that hop out one after the other. Eight is a full fare, because more would be a blur.
- **Snow** is six-pointed paper, slower than anything else that falls.
- **The splice** is one flash of blank paper, scraps in the air, and red stitches that run across the strip one by one. The
  stitches stay for the rest of the game.

## Land and scenery

![Hanging land](art/hanging.jpg)

- **What is not made yet is blank paper.** That holds for the roll, for bare land, and for the last scene: beyond the shed
  doors lies cream paper to the horizon. See [The last scene](#the-last-scene).
- **It hangs for half its life, so the outline has to work upside down.** Give everything a heavy end and a light
  end: roof and walls, crown and trunk, wool and legs. No scenery that is the same both ways up.
- **What hangs is pale.** Moonlight lifts wool, walls and tree crowns off the dark. Never put important things
  in `navy` or `plum` on land.
- **Contrast sits at the feet.** Dark legs on pale grass, pale walls on green. That is how a fallen thing reads as missing.
- Hills are broad overlapping domes in three rows, never spikes. Only mountains and spires are pointed.
- **Bare hills are folded paper:** a broad light face, one to three narrow creases, and a flat dark valley at the foot, without
  which white hills melt into one. Creases as wide as the faces turn into stripes by moonlight, and only the station's awning
  is striped. No grain: on blank paper it looks like dirt, and shows square patches when it hangs.
- Three varieties of each thing are enough if their outlines differ. A house differs by its roof line, not its windows.
- Three houses make a section of village, and neighbours never look the same. A church is a rare sight, and never two at a time.
  Its nave has the red roof of the houses, because it hangs in front of grass. Only the spire is `bottle`.
- **Nothing cuts off or covers a roof line.** Houses on hills are 0.8 of their size, so that the window shows them whole, and trees
  stand beside or behind houses, never in front.
- **The mountain strip is second-hand**, so it arrives as folded brown `kraft`, rubbed white along the spurs. No white peaks, or it
  passes for a desert with snow. One mountain has the string of a parcel on it and one a stamp, and both go once they are
  green. Only then does it get its lilac and its snow. A hedge along its front hides where the green ends.
- **A hole is torn, not dug.** What falls off leaves a pale ragged rim with its flaps turned up, and the boards of the strip lie
  dark inside. Boards in full light would pass for a crate on the grass. It has the footprint of what is missing: round for a
  tree, four corners for a house, four feet for a sheep. Without the rim and the boards it is taken for a valley.
- Windows are `litPane`: they show sky by day and lamplight below.

## The shed

The shed is a theatre seen from behind the scenery. It stays quiet and dark, so that the strip and the train are the bright things.

![The first view: a new game, and four machines later](art/first-view.jpg)

- **The stage** is by day, with a sky cloth 15.5 m high behind the train. The works below are by night.
- **The sky cloth changes with the run,** let down on its ropes like any backdrop: morning at the start, noon when the
  Undercroft opens, evening after the splice. A new run starts in the morning. It is only changed while the player is in the
  shed. The new colours stay on the cloth, the light on stage and land does not follow. Its lowest band is pale up to the
  locomotive's bowler hat, because an orange boiler is lost before an orange sky. From the seat no painted cloud is cut off.
  Each sky has a colour of its own **from the seat** too, where players spend the run: peach in the morning, pale green at noon,
  rose in the evening.
- **The sun hangs on a wire.** It is whole in the middle window while the camera is in the carriage, and slides along to
  above the locomotive when the camera leaves. Do not hide the trick: the wire and its pulleys are there to be seen.
- **The first view goes close.** While only the stage exists, the whole roll, the machines, the face of the locomotive and the
  Great Wheel stand in one line, and the scalloped top edge of the sky cloth stays in the picture. The papers lie on the dark
  wall below. When the Undercroft opens, the camera glides back, so that the works are seen to grow.
- **The works go down into the ground:** boards at the height of the stage, then an arcaded wall, then a stone cellar.
- **Great wheels** are still at first sight, so one red crescent on each shows that it turns. Their spokes are `plum`. Red ones
  were the loudest thing in the hall, and every red crank and strap of a machine drowned in front of them.
- **The upper carriages cast no shadow,** or each new one would darken the view that it is sold for. The lowest one does,
  because the cabin has to be dark.
- **The train that never moves drives the land that does.** Power starts at the rollers under the locomotive's big wheels, and
  a finger can follow it to every machine. Few parts, and big ones: three fat gears say more than thirty small ones. Teeth
  mesh, and speeds follow from the sizes. Far wheels are `plum` with one red mark that turns, and belts are dark with one
  pale seam that travels. A wheel or a red arm that hangs before the
  train or a red crescent gets a `plum` rim, or it reads as a piece of theirs.
  Pressure shows as a needle, a hopping lid or a climbing weight, never as steam.
- **The hall may move and may be lit, but only quietly.** Moonlight from the windows is one step lighter than the wall it falls
  on, flat inside, with grain only along its edge. A wall that it only grazes stays dark, or it turns into a cloud of dots.
  What hangs swings with the belt, starts late and settles late, and goes still when the belt stops. That holds for the green
  lamps as well: nobody drives them, they only tremble because the works run, so 5 degrees to each side is the limit. The
  light that a lamp throws keeps still.
- **The great door** stands in the left end wall, about 12 m high, with leaves that swing outwards and a thin line of daylight
  between them from the first minute. One day a train has to fit through it. Its shape returns in the last scene.
- **Nothing in the window gives the trick away.** What holds up the sun has the sun's own ink, so it only shows from the shed.

## People

Everyone is a **hat, an egg and a coat**: a wedge of a nose, two ears, no eyes, no mouth. Mood is posture. They lean
towards the window, point, turn to a neighbour, hide behind a newspaper, nod off, or throw up a hat. Faces turned to the view are seen from behind
in the carriage, so **the hat and the hair are the character**: no two neighbours share one.

- They sit on one long bench facing the window, so the player looks at the view past their shoulders.
- **A mood happens clear of the hat:** above the shoulders and beside the head, with paper between hand and hat in the black
  picture. What the hands do behind a brim, nobody sees.
- Inks for skin are `fair`, `tan` and `umber`, spread evenly over every kind of hat and coat.
- The inside of the carriage is dark, so the view is the brightest thing in the picture. Rims of light come from the window.
- **Nothing stands in front of the land for long.** The crank is in the middle for the first minute, when there is no land yet.
  Once it has become the regulator, it slides to the post on the right. The eye sits 1.64 m above the floor: higher, and
  the trees lose their sky; lower, and a pulley of the sun's wire shows.
- Aim for 3,000 triangles each near the camera and 400 seen from outside.

### Upside down

The night carriage hangs under the return run, and its sleepers hang in it.

- **It is the night print of the day train above it:** a blue body, a pale roof as its lowest edge, and four windows.
- **Across the shed, a lit window is a flat yellow shape, not an opening.** What could be seen through it only turns it brown.
- **A head that hangs needs ears and shoulders,** or it is an ice-cream cone under its cap. A cap tapers to a quarter and ends in a
  ball, or a row of them is a row of legs in stockings. It is striped, because plain red with a white bobble is Father Christmas's.
- **Caps hang plumb, whatever the carriage does.** They swing for land that nobody has seen yet, and hang still for the rest, so
  a swinging row means money.

## The station

![Its six parts, in the order they are bought](art/station-stages.jpg)

It is called Nearly, and it takes one section of the strip. Passengers see it once every lap, so each part has to change its
outline: a bare platform, then a sign on it with nothing behind, a house, a roof, an awning, and at last the time.

- The sign comes second. For a few laps there is a place called Nearly with nothing there.
- The awning is the big shape. It is the only striped thing on the land, and it reaches towards the train.
- It is the largest red roof on the strip, but its woodwork is the Company's bottle green, because the works built it.
- At most 3.45 m high, since it passes under the machines.
- The platform bends with the wheels like the ground. Every other part is rigid, at most 3 m long, and has feet that reach
  0.26 m into the land, so that no gap opens under it on a small wheel.
- The sign stands in front of the awning, or the awning hides it.

## The last scene

![The strip laid flat, and the next shed](art/ending.jpg)

| ![The doors open](art/doors.jpg) | ![The train leaves](art/departure.jpg) |
|---|---|
| Dark hall, bright page. The first look outside. | It really moves. |

- **The page lies at the height of the stage.** Above it is day, below it is night. That is the rule inside the shed too, and
  now the player sees why. The hall stands on the page, and the works were under it all along.
- **The day comes in like a carpet.** Blank paper unrolls through the open doors to the edge of the stage, no wider than the
  opening, and the daylight comes in with it (`LightRig.openDoors`). The walls beside it stay night, and the hall casts no
  shadow into the beam, or the paper turns lilac.
- **The finished strip is the only land there is.** No backdrop, no mountains, no sun. Sky and ground are two creams that
  nearly match. Everything with a colour out there was made by the player or by the Company.
- **The land passes the windows exactly as before.** The strip lies on an upper sheet, the rails on one 1.8 m lower.
  Through the glass it is the first picture of the game again, with blank paper where the painted sky was.
- **The rails end a few metres ahead of the locomotive.** They are laid as it goes.
- **Steam, for the first and only time.** Solid paper shapes in a row that shrink as they fall behind. Until now nothing in the
  works has smoked, because nothing was going anywhere.
- **Three carriages in one line.** In the shed they are stacked, because there is no room. Out here there is.
- **Whoever leans out waves the wind too.** Handkerchiefs fly back flat across the red posts between the windows, never down over
  the cream line, where white vanishes. Every second passenger waves, each from a moment of their own.
- **The way out is clear.** Nothing of the works may stand where the train drives through when it leaves, not even off camera.
- **The next shed is the same shed,** small at the far end, its doors open and a lamp lit over them. It is the only warm
  point on the page, and it is where the train arrives.
- Shadows are the usual lilac. They are what makes the page a surface, so keep the sun low enough to have some.

## Interface

![A machine chosen, and what it does to the view](art/interface.jpg)

Everything on screen is **railway paper laid on the picture**: the board for standing facts, a luggage label for the
thing you chose, a ticket for anything you can press, a red notice when the Company speaks, a paper slip for a passenger.

- **Flat paper, one hard shadow** down and to the right. No blur, glass, glow, gradient or rounded box. Corners are square or cut.
- **Type is Jost**, weights 500 to 700, for everything. Capitals with a little space for titles only. Passengers speak in italics.
  Nothing smaller than 15 px at 900 px height. Numbers use `font-variant-numeric: tabular-nums`, so that they do not jump.
- **Text colours on paper `#fff4da`:** `#0f1f48` for text (14.7:1), `#5b5a9c` for labels (5.7:1). On red, use `#c9341f` with
  paper text (4.8:1). The vermilion ink itself is too light for small text.
- **Red is the one thing to do next.** One red ticket on screen at a time, and nothing else in red: a loss is `plum` with a minus
  sign, a slider is navy. If something holds the machines up, such as steam, its cure is the red ticket. What can't be afforded
  is lilac paper, not faded.
- **A step that is done is punched, too, but with a clover.** Round holes mean a peg that is off or a view that is used up.
- **Red on the picture itself** has a thin paper rim and one hard shadow. Without them it is lost on drums, machines and the train.
- **A used ticket is punched.** A view that was seen last lap is printed in lilac, with one round hole through it.
- **A peg on paper is the peg on the drum.** What it misses is as dark as an empty hole, inside a thin lilac rim.
- **Icons are the machine's silhouette** in two or three inks from the palette, drawn in code, readable at 32 px. No outlines.
- **Dashed means only thought of:** a part that a machine could carry, a piece of the station still to be built. One line around
  the whole shape, none inside.
- State never depends on colour alone: a peg that is off is a hole, a chosen ticket stands higher and has a red edge.

Jost is by the Jost Project Authors, under the SIL Open Font License 1.1. It is installed as `@fontsource-variable/jost`.
Credit it, and ship its `LICENSE` with the game.

## Budgets

Triangles. Spend them on round outlines, never on detail inside. `npm run check` fails a model above its limit, but nothing
adds up the fixtures yet.

| Machine | Scenery, near | Scenery, far | One fixture | All fixtures together |
|---|---|---|---|---|
| 9,000 | 900 | 100 | 20,000 | 400,000 |

## Before you hand in a model

1. `npm run shots:model -- <id>` and open the sheet. Look from every side, by day, by night and hanging.
2. `npm run shots:review -- <id>` and open that one too. In black, is it still that thing, and no other thing in the game?
3. In the last row, at its size in the shed: does the eye land on the tool, or on the head of the sheep?
4. Beside its neighbour: same thickness, same bevels, same amount of plain surface?
5. Take one thing away. If it is not missed, leave it out.
6. Ask the `art-reviewer` agent for a first opinion, act on it, then send both sheets to art direction. A model merges once
   art direction has approved it.

Concept pictures in `docs/reference/` are for mood and for silhouettes. Where they differ from this document, this document
is right: they show soft airbrushed shade, worn paper and a peg drum in the wrong place.
No lettering, emblem, artwork or layout may be copied from a real poster, railway company or game.

## Not settled yet

- Frame rate and grain on real graphics hardware. All pictures here come from a software renderer.
- How calm the grain is when the camera zooms. It sticks to the surface and rides along with the land, but its dots change
  size in steps to stay the same size on screen. Look at it in motion on a real screen.
- Where a picture here and the running game differ, look at the game. `node studies/pictures.ts` takes the pictures again.
