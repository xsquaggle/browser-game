# Game bible

The Stationary Express. Owned by game design. Numbers live in `src/content/manifest.ts` and
`src/content/tuning.ts`, and this document only repeats the ones needed to understand a rule.

## Concept

**The train has never moved. You run the works behind it that makes the countryside go past.**

A railway sold tickets to a country it had not built yet. Its train is bolted to the floor of a huge
shed, and one endless strip of land rolls past the windows. You press blank ground into hills, raise
grass, plant trees, stamp villages and put out sheep. Then the land folds over a giant wheel and
travels home upside down, sheep and all. It is a factory game in which the conveyor belt is the product.

## Pillars

1. **The belt is the product.** Nothing is made anywhere but on the strip, and it can't be split.
2. **Mistakes show in the land.** A bald patch, a fallen sheep or a repeated church tells the player
   what is wrong before any number does.
3. **Two views of one thing.** From the carriage it is a perfect journey. From the shed it is a mad
   machine. The player can switch at any time, and both must be worth looking at.
4. **You compose.** Pegs make the scenery a rhythm that is seen, heard and paid for.

## Fiction and tone

The player is the new Superintendent of Scenery. The passengers must not find out, and they never quite
do. No villain, no failure, no hurry.

- **The Company** speaks in printed notices: dry, courteous, sure of itself. "The Company regrets that
  the countryside is running late."
- **Passengers** speak aloud, in at most six words, and only about what they see. "Ooh, sheep." "Haven't
  we passed that church?" They are the feedback system, so every line must be true of the land outside.
- Never explain the joke, wink at the player or use the word "factory".

## The shed

Lengths are in **sections** of 4 m. A **bay** is one section of a run and holds one machine.

| Run | Way up | Moves | Bays | Opens |
|---|---|---|---|---|
| Stage | upright | right | 4 before the window, then the window in front of bays 5 to 10 | at the start |
| Floor | upright | right | 10 | with the Undercroft |
| Ceiling | hanging, above the floor | left | 10 | with the Undercroft |
| Return | hanging, over the nets | left | 10 | at the splice |

The strip travels from the roll along the floor, up the inner wheel, back along the ceiling, up to the
stage, past the window and over the Great Wheel. Before the splice it then drops into the Pit. After it,
the strip runs home along the return. Upright land is in daylight or lamplight, hanging land in moonlight.

The **mountain strip** runs behind at a quarter of the speed, over two great wheels, with a stage and a
return of its own. It is a loop of 36 sections from the day it arrives.

## The belt rules

1. **One strip, one speed.** It can't be split, so no two machines ever work side by side, only one after another.
2. **Machines have a pace.** Each covers so many sections a minute. On a faster belt it misses cells and
   leaves bald patches. It passes over cells that already have what it would add, so a second machine
   fills the gaps of the first, and a waiting machine saves up work for two sections. *A Planter covers 8 sections a
   minute. At 16 it plants half of what passes. With every other peg out, it keeps up.*
3. **Order matters.** Trees, houses and sheep take hold only on grass. The Village Press flattens most
   trees it stamps on, so plant after it. The Crimper lifts over anything that stands, and presses away
   grass and snow.
4. **What hasn't set falls when the strip turns over.** Sheep need 5 seconds upright, trees 10, houses
   20. Snow always slides off. Once set, a thing holds until it is shaken. *At 20 sections a minute a
   section takes 3 seconds, so a tree needs four bays before the bend.*
5. **What falls lands on what is beneath.** From the ceiling it lands on the floor run, where it takes hold if
   there is grass and starts setting again. From the return it lands in the nets, and hoists take it to
   machines of its kind within one bay either side, which plant it again for free.
6. **Passengers pay for scenes.** Each section that passes the window is one scene, decided by what
   covers at least 35% of it. The fare is passengers × scene × how fully it is covered. A mixture that is
   no scene is a **muddle** and pays little.
7. **Passengers want change.** A scene that repeats either of the two before it pays half. After the
   splice they also remember places: the same scene in the same place pays a quarter if they saw it last
   lap ("Seen it!") and half if they saw it the lap before.
8. **Pegs choose sections.** Eight pegs on every machine switch it on or off, section by section. For the
   Crimper, a peg means a hill and a gap means flat. The count runs on across the splice. The loop
   is 56 sections, a multiple of 8, so by itself every pattern would land on the same places each lap. The
   tension wheel adds up to three sections, which makes the patterns wander. It starts at one.
9. **Steam is shared.** Every machine draws some, and so does belt speed.
10. **Mountains multiply.** Each point of mountain scenery adds 10% to the scene in front, but nothing if
    both show the same scene.

Machines can be moved, swapped and re-pegged for free at any time, with the belt running. Selling one pays
back the price of the last one bought of its kind. Rethinking must never cost anything but thought.

### Scenes

On grass, per passenger: meadow (nothing else) 1, downs (hill) 2, wood (trees) 3, pasture (sheep) 3,
cottages (houses) 3.5, hanger (hill, trees) 5.5, fell (hill, sheep) 5.5, parkland (trees, sheep) 5.5,
farm (houses, sheep) 6.5, hill village (hill, houses) 6.5, village (trees, houses) 7. A muddle pays 2.5,
bare ground 0.2. Snow multiplies by 1.3 and makes a scene count as a different one, but hides sheep. The
first sight of each scene stamps its postcard, and the set of eleven is a collection.

## Machines

| Machine | What it adds to the game | Stands on | Pace | Steam |
|---|---|---|---|---|
| Crimper | shape, and the first reason to use pegs | any run, on clear land | 16 | 1 |
| Flocker | the grass everything needs, and a use for hanging bays | any run | 14 | 1 |
| Shepherd | quick value that sets fast, so it can stand late | upright | 8 | 1 |
| Planter | setting time: it wants a long upright run | upright | 8 | 1 |
| Village Press | the best scenes, slow to make and slow to set | upright | 5 | 1.5 |
| Weather Loft | a cheap change that clears itself | upright | 10 | 1.5 |
| Shaker | unmaking, which makes hanging runs the heart of the works | hanging | 12 | 1 |

A machine and its load stay under 4.6 m tall. All share a peg drum, and a lamp that is lit only while they work.

## Core loop

Watch the land, spot what is thin, fallen or dull, and fix it. Fares buy machines, steam, speed and
carriages. More speed breaks what was working. The next dust sheet always shows its price.

## Unlock order

Times are from the scripted players in `tools/design/`.

| Minute | What arrives | How it is introduced |
|---|---|---|
| 0 | Crank, Crimper, Flocker | see the first minute |
| 1 to 2 | Regulator, Shepherd | the first dust sheet with a price |
| 3 | Second carriage | people are waiting on the platform |
| 5 | Planter | trees that don't set in time tumble off the Great Wheel, in full view |
| 6 | Undercroft | the floor slides open and the roll sinks two storeys |
| 9 | Peg drums | passengers yawn at the same view, and fares nearly double when it varies |
| 11 | Village Press | the first houses, and the first trees flattened |
| 13 to 17 | Mountain strip | bought second-hand, already a loop. Passengers soon notice the same peak again |
| 15 to 21 | Weather Loft | about when the bell first rings. Slower players get it after the splice |
| 17 to 21 | **Splice**, Shaker, nets, tension wheel | see below |
| 20 to 25 | Station, in six parts | a child asks when they will arrive |
| 27 to 41 | **Arrival** | the regulator gets a Stop notch |

Upgrades (carriages, boiler, gearing, oil, paste) are offered where the need appears: paste when something
falls, oil when a machine keeps missing.

## The first minute

No text box, no arrow, no menu. At any moment only one thing moves or glows.

| Time | Player sees | Player does |
|---|---|---|
| 0:00 | Inside the carriage, behind two passengers. The window shows bare boards, dead still. A brass crank on the sill rocks slightly and catches the light. | |
| 0:03 | | Holds or drags the crank |
| 0:05 | The boards jerk and slide past, the carriage sways. A child: "We're off!" Passengers clap and the first fares drop. | Keeps cranking |
| 0:08 | The camera draws back through the window: the train is on jacks, in a shed the size of a cathedral, with a roll of blank ground taller than the train. | |
| 0:15 | A dust sheet slides off the Crimper. It hangs from the crane over bay 3, and the bay glows. | Drops it in |
| 0:28 | The first hill climbs up to the windows. "Ooh." It is still bare. | |
| 0:45 | The Flocker's sheet slides off. Bay 4 glows. | Drops it in |
| 0:52 | Grass leaps up, the first green hill passes, the Downs postcard is stamped, and fares jump fivefold. | |
| 1:00 | The locomotive coughs into life. The crank turns by itself and folds into the regulator. | Lets go |

A dust sheet slides off as soon as its machine can be afforded. The crank keeps the belt going for a few
seconds after each pull. The locomotive starts when the first grass passes the window. A player who does nothing sees the crank rock harder, then hears a passenger clear their throat.

## The splice

**Foreseen.** The roll towers over the first shot and thins all game. At a quarter left a bell rings once,
and the splicer is wheeled out, and its lever works from then on. At 8% the bell keeps ringing, the time left is shown, and the
last eight sections come off the roll striped red. The mountain strip has already shown what a loop is.

**Done.** The player pulls the lever, early if they like. If they never do, the splicer closes by itself
when the roll is empty. There is no way to fail it.

**Paid off at once.** The return run swings into place, the nets drop open and a free Shaker is lowered in.
The whole carriage applauds, and fares double for the first lap, during which everything counts as new.

**Then it bites.** On the second lap land comes back with things standing on it. The Crimper lifts its
rollers, new trees go in between old houses, and passengers call it a muddle. Hanging land was a hazard
until now. Now it is where the player clears the land, catches it and sends it round again.

## The ending

Two laps after the splice, a child asks when they will arrive. The station takes one section of the strip
for itself. Machines lift over it, and it grows by one part
with each purchase, so passengers see it come nearer to finished on every lap.

1. With six parts built, the regulator gains a Stop notch. The belt winds down over about 20 seconds and
   the player lets go when the station stands at the window. A near miss is pulled into place.
2. The belt stops. The clatter, which the works were faking, stops too. First silence of the game.
3. The glass over the shears swings open. The player cuts the strip.
4. The shed doors open on grey nothing. The strip runs out and lies down flat, with everything on it.
5. The locomotive comes down off its rollers, and the train moves. The view is the one from the first
   second of the game, only now it is true. It crosses everything the player made and reaches the next shed.

From Stop to the next shed takes about three minutes, and none of it can be lost. A first run is then
30 to 44 minutes long.

## The next run

The finished country is laid on the map on the title screen and stays there. Each one adds 10% to all
later fares. The player picks one keepsake out of three to take along: peg drums from the start, a
longer roll, a second-hand Shepherd, seasoned passengers (a second carriage), quick paste or a spare boiler.

The second shed is on the **Coast Line**. There, flat ground is water. Nothing takes hold on it, but open
sea is a scene worth 3. Pegs matter from the first hill. After that, runs alternate. *The coast numbers are
not tested yet.*

## Time away

The shed is shut. The strip is exactly as it was left, nothing sets or falls, and the roll is not used.
After 60 seconds or more, regular passengers have paid 20% of the last minute's rate for the whole time,
up to 10 minutes of full fares. A hidden tab counts as time away. The game says so with one notice on return.

## Not in this version

Mobile, co-op, a fast hedgerow strip, autumn and night as weathers, a third destination, people walking
about the shed, and achievements beyond the postcards. If time runs short, cut in this order: the Coast
Line (alternate runs then differ only by keepsake), the Weather Loft, the mountain strip. Never cut the
window view, the splice or the ending.

## The vertical slice

One chain on the stage run: **roll → Crimper → Flocker → Planter → window → Great Wheel → Pit**, with
peg drums on all three machines, fares, a speed lever, saving, and both views.

It must prove that:

1. Land that rolls, bends and hangs looks good in the final style, and the window view passes for a journey.
2. The first minute works on someone who has been told nothing.
3. A missed cell, an unset tree falling off the Great Wheel and a repeated scene can each be understood
   without reading. Ask the playtester why fares are low. They should be able to say.
4. Changing pegs is a pleasure: view, sound and fares all answer within one lap of the drum.
5. Leaving and coming back finds the same land.

Scenes in the slice: bare, meadow, downs, wood and hanger. Everything else waits.

## Is one belt deep enough?

This was the largest risk, so it was tested before any content was made, with a model of these rules and
scripted players. From minute 5 to the splice and just after it, 2 to 7 clearly different layouts earn
within 15% of the best one found, and the best one changes at every step. The late loop is less certain.
Method, results and limits are in `tools/design/README.md`.
