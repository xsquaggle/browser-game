# Design tools

A headless model of the belt rules with scripted players. It answers two questions before content is
built: does the belt have one obvious best layout, and does a first run take 30 to 45 minutes?

| Command | What it does | Takes |
|---|---|---|
| `node tools/design/playthrough.ts` | Three kinds of player, three runs each, as one table | 30 s |
| `node tools/design/playthrough.ts casual 2` | One run in detail | 5 s |
| `node tools/design/depth.ts` | Looks for viable layouts at five points in the game | 10 min |
| `node tools/design/depth.ts 100 plain D` | The same for one point | 2 min |

`rules.ts` is the rules, `search.ts` and `explore.ts` find layouts, `economy.ts` holds what the players can
buy. All numbers come from `src/content/`, so a change there shows up here. Don't change them during a run.

## How depth is tested

The search keeps the best layout of every *kind* (belt speed, plus what passengers mostly see, or how the
land is renewed after the splice) and then improves the strongest of each kind by the same amount.
Two layouts count as **clearly different** when they share less than half of their traits: which machines
stand on which run, and which scenes earn the money. A layout counts as **viable** when it earns at least
85% of the best one found. Peg patterns are limited to ones a person would try.

## What it found

From the run that wrote `reference-layouts.json` (250 thousand tries, seed 1). Each point has the steam, speed, oil and
paste that the scripted players own by then:

| Point in the game | Clearly different viable layouts | Old best layout, unchanged, against the new best |
|---|---|---|
| A. Stage only, minute 5 | 1 | |
| B. Undercroft, minute 11 | 13 | 51% |
| C. Mountains, minute 17 | 11 | 69% |
| D. Just after the splice, minute 21 | 3 | 45% |
| E. Late loop, minute 30 | 4 | 80% |

- **The stage is a lesson and has one answer:** four machines, four bays, sheep and trees taking turns.
- **From the Undercroft to the splice the choice is wide open.** Many pairs of scenes earn about the same, so what a player
  builds is taste, and how well it keeps up is skill.
- **After the splice there are several ways to renew the land:** shake it into the nets, shake it from the
  ceiling onto the floor run, let things fall before they set, or clear it and press it again. The four late layouts each
  lean on another mixture, and one of them has no Shaker at all.
- **Grass is always essential.** Before the splice, going without any other one machine costs at most 11%, once there is
  more than the stage. After it, the **Village Press** matters most: without houses the late loop loses 36%. Any other one
  costs at most 19%.

### What had to change to get there

- Fares by adding up features rewarded putting everything everywhere. Fares by **scene** made it a choice.
- The Crimper used to crush whatever stood on the land, so an old layout cleaned up after itself and the
  splice changed little. Now it **lifts over standing things**, and an unchanged layout falls apart.
- Recovered things used to count for part of a new one. Now they are planted again **for free**, which made
  shaking worthwhile.

### Why the late loop was narrow, and what widened it

The first version of this test found two layouts at point E. There were three causes:

- **The test was wrong.** It gave the player the fastest gearing without any oil or paste, which no scripted player ever
  has. At that speed houses can't set, so half of the scenes were out of reach.
- **Snow did all the renewing.** The same scene in snow counted as a new one, so a forest that never changed could earn
  full fares by snowing on every other section. Now a wood in snow is the same wood.
- **The loop was one section longer than a multiple of eight.** "Unlike the section before" and "unlike last lap" were then the
  same demand on a pattern, and met by accident. At two sections more they are two demands.

Along the way these rules went, and the late loop did not get narrower for it: memory of the lap before last, repeats
against two sections, a separate share for each, steam for belt speed and different steam for each machine, grass wear, the
tension wheel, the reach of hoists, and the exception for mountains that match the land in front.

### The first ten minutes

Real first moves on the stage, at 16 sections a minute with ten passengers, in fares a minute:

| Land | Old rules and order | Now |
|---|---|---|
| Hills, grass and sheep, all pegs in | 293 | 367 |
| Then every other peg out on the Crimper | 222 | 547 |
| Then every other peg out on the Shepherd | 225 | 600 |
| Or a first Planter, just put down | 125 | 577 |

Under the old rules the first thing any player would try with pegs lowered fares, and so did the first Planter. The old
column was measured at 12 sections a minute, the speed the belt started at then.

### Pace of a first run

Nine runs by three kinds of player. The arrival scene adds about three minutes.

| | Earliest | Latest |
|---|---|---|
| Peg drums | 2:22 | 3:43 |
| Planter | 3:37 | 4:31 |
| Undercroft | 5:08 | 6:35 |
| Roll empty, splice | 13:56 | 23:48 |
| First part of the station | 16:18 | 28:36 |
| Arrival begins | 24:21 | 43:40 |

At the splice, fares drop to between 33% and 50% of what they were, and rearranging the same machines with
the free Shaker brings them back to between 42% and 78%. The longest wait for one purchase was 212 seconds. Before the
splice no purchase lowers fares for a scripted player.

## Limits

- The model works in whole sections, the game in cells of 0.5 m. It jumps to the steady state and ignores
  the minutes in between. It leaves out the double fares on the first lap after the splice, and offers
  the station at once instead of two laps later.
- The search is random. After the splice, repeated runs differ by up to about 12% in the best fare
  found, so read the percentages as approximate. A figure over 100% for "without one kind" means only that.
- The scripted players know the rules. Real ones have to learn them, and only playtests can show how long
  that takes or whether the splice feels fair.
- `reference-layouts.json` holds the viable layouts with the fares this model expects. The game's own
  simulation should land within about 10%. Once it does, the scripted players should move onto it.
