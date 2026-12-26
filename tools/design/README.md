# Design tools

A headless model of the belt rules, and scripted players who play the game's own simulation. They answer two
questions: does the belt have one obvious best layout, and does a first run take 30 to 45 minutes?

| Command | What it does | Takes |
|---|---|---|
| `node tools/design/playthrough.ts` | Four kinds of player, three runs each, as one table | 2 min |
| `node tools/design/playthrough.ts casual 2` | One run in detail | 15 s |
| `node tools/design/real.ts` | Reference layouts on the game's own rules, against what the model expects | 5 s |
| `node tools/design/real.ts DE 150` | Looks for viable layouts on the game's own rules | 5 min |
| `node tools/design/depth.ts` | Looks for viable layouts at five points in the game, with the model | 10 min |
| `node tools/design/depth.ts 100 plain D` | The same for one point | 2 min |

The model in `rules.ts` is about two hundred times faster than the game, so it does the searching. `rules.ts` is the rules, `search.ts` and `explore.ts` find layouts, `economy.ts` holds what the players can
buy. All numbers come from `src/content/`, so a change there shows up here. Don't change them during a run.

## How depth is tested

The search keeps the best layout of every *kind* (belt speed, plus what passengers mostly see, or how the
land is renewed after the splice) and then improves the strongest of each kind by the same amount.
Two layouts count as **clearly different** when they share less than half of their traits: which machines
stand on which run, and which scenes earn the money. A layout counts as **viable** when it earns at least
85% of the best one found. Peg patterns are limited to ones a person would try.

## What it found

From the run that wrote `reference-layouts.json` (100 thousand tries, seed 1). Each point has the steam, speed, fittings and
fast shafts that the scripted players own by then. The second column is the same layouts on the game's own rules:

| Point in the game | Viable in the model | Of those, viable in the game | Old best layout, unchanged, against the new best |
|---|---|---|---|
| A. Stage only, minute 5 | 1 | 1 | |
| B. Undercroft, minute 11 | 6 | 6 | 48% |
| C. Mountains, minute 17 | 7 | 6 | 68% |
| D. Just after the splice, minute 21 | 3 | 2 | 55% |
| E. Late loop, minute 30 | 4 | 3 | 86% |

- **The stage is a lesson and has one answer:** four machines, four bays, sheep and trees taking turns.
- **From the Undercroft to the splice there is a real choice.** Many pairs of scenes earn about the same, so what a player
  builds is taste, and how well it keeps up is skill. Other searches find 5 to 10 layouts at B and 5 to 7 at C. When trees held after 10
  seconds it was 8 to 13 and 9 to 12: some of those left their trees standing loose at the window.
- **After the splice there are several ways to renew the land:** shake it into the nets, shake it from the
  ceiling onto the floor run, let things fall before they set, press it again, or cover it with snow.
- **Between the splice and the Weather Loft it was narrowest.** Searching on the game's own rules (`real.ts D 100`) found one
  layout there without the night carriage, and four with it.
- **In the late loop** the same search found three or four, depending on its seed, and as many with oil and paste. So fittings
  and shafts did not widen the late loop. What they add is a choice inside every layout, see below. The night carriage did widen it.
- **Grass is always essential.** Before the splice, going without any other one machine costs at most 16%, once there is
  more than the stage. After it, going without the Village Press costs 24%, and 15 to 28% in the late loop, more than before the night
  carriage: houses set so slowly that they drop into the nets behind the window, which changes the land for the night by itself. With
  house scenes at 6.5 it was 5 to 10%, but no more layouts were viable than chance explains, so their fare stayed.

### What had to change to get there

- Fares by adding up features rewarded putting everything everywhere. Fares by **scene** made it a choice.
- The Crimper used to crush whatever stood on the land, so an old layout cleaned up after itself and the
  splice changed little. Now it **lifts over standing things**, and an unchanged layout falls apart.
- Recovered things used to count for part of a new one. Now they are planted again **for free**, which made
  shaking worthwhile.

### Why the late loop was narrow, and what widened it

The first version of this test found two layouts at point E. These were the causes:

- **The test was wrong.** It gave the player the fastest gearing without any oil or paste, which no scripted player ever
  has. At that speed houses can't set, so half of the scenes were out of reach.
- **Snow did all the renewing.** The same scene in snow counted as a new one, so a forest that never changed could earn
  full fares by snowing on every other section. Now a wood in snow is the same wood.
- **Snow still paid too much.** At 1.3 every good layout needed it. It is 1.2 now.
- **Some pairs of things were simply better.** They paid 5.5, 6.5 or 7, so the best mixture was given. Now any two things pay
  6, or 7 with houses. At 6 for all, the Village Press was not worth buying.
- **The loop was one section longer than a multiple of eight.** "Unlike the section before" and "unlike last lap" were then the
  same demand on a pattern, and met by accident. At two sections more they are two demands.

Along the way these rules went, and the late loop did not get narrower for it: memory of the lap before last, repeats
against two sections, a separate share for each, steam for belt speed and different steam for each machine, grass wear, the
tension wheel, the reach of hoists, and the exception for mountains that match the land in front.

### Why better machines were worth nothing, and what changed

Oil and paste raised numbers, so they were to be replaced by fittings and shafts. In the first test neither was worth more
than a few percent to a good layout. These were the causes:

- **Nets fed machines without limit.** Whatever lay there came on top of a machine's own work at once, so pace hardly
  counted after the splice. Now a hoist brings a machine no more than its own pace.
- **There was steam for too many machines.** With 16, a slow machine was answered with one more of the same. The boiler now ends at 12.
- **The model let things set half a section too early.** A Shepherd in the last bay looked safe, and its sheep fell. Players
  who trusted the model stayed poor for an hour.

What was tried, on the game's own rules with twelve scripted players:

| Idea | What happened | Now |
|---|---|---|
| Fast shaft at double steam | 4 of 12 bought one, and it was worth little to them | costs no steam. All buy one, and they pick all four runs |
| Flywheel, saves up work for six sections | worth 0% every time it was bought | dropped |
| Flywheel, needs no steam at half the pace | eight or nine bought by every player, on everything | dropped |
| Second star or crook, twice the pace | in seven of nine good layouts | dropped, it is a fast shaft for one machine |
| Plough that works on every section | too thin on a fast belt, and the land turned patchy. One player was stuck for an hour | works only where a peg is |

### Why some players got stuck after the splice

The model starts from bare land, a player from land full of old hills. The Shaker used to take off only what stood on them, and
the Crimper lifts over things, so old hills stayed under everything and made muddles for good. One player waited
15 minutes for a single purchase. Now the Shaker leaves blank ground, and whatever was there before, a layout with enough
Shakers earns the same within eight laps. The free Shaker could also be refused when all steam was in use, so
Shakers need none.

### The first ten minutes

Real first moves on the stage, at 16 sections a minute with ten passengers, in fares a minute:

| Land | Old rules and order | Now |
|---|---|---|
| Hills, grass and sheep, all pegs in | 293 | 400 |
| Then every other peg out on the Crimper | 222 | 580 |
| Then every other peg out on the Shepherd | 225 | 640 |
| Or a first Planter, just put down | 125 | 610 |
| Sheep and trees taking turns | | 960 |

Under the old rules the first thing any player would try with pegs lowered fares, and so did the first Planter. The old
column was measured at 12 sections a minute, the speed the belt started at then.

### What each fitting is worth

Twelve scripted players, on the game's own rules. Take the factory each of them has at the end, without fittings, and
try every fitting on every machine. The best one is then the mallet for eight of them, a feeler for three and the plough for one. It
adds 27% or more in eight factories and 6 to 13% in the other four. When trees held after 10 seconds, five had next to nothing to gain. The
plough, even on its best machine, would cost six of the twelve up to 32%. So a fitting is a question about the layout.
Felt was never the best first choice, but it is part of some of the best late layouts.

All twelve buy a fast shaft, and seven buy the second step. At the end eleven have a fast floor, five a fast stage and three a
fast return.

### Why parts were worth nothing before the splice

The first playtest found no part that would have earned it a pound before the splice, and only one of the two shafts it could choose from. On its
own save, on the game's own rules, a mallet was worth 0% on all four machines it fits, at any belt speed. The reasons:

- **On a slow belt nothing is short.** At 16 to 24 sections a minute, a tidy factory earns close to the most that its scenes can pay. Parts can
  only matter once the belt is faster. The scripted newcomers often stay slow until the splice, and the playtest went back to slow.
- **Trees always held.** At 10 seconds they had set before any turn, and on the stage nothing turns before the window. So the first fall came
  after the splice, and the mallet with it.

Now trees take 15 seconds, and what still sways at the window counts half. The same save, taken from 24 to 36 sections a minute:

| | Trees 10 s | Trees 15 s, swaying counts half |
|---|---|---|
| Only the faster belt | +12% | -9% |
| Then the best single step | fast floor +24% | mallet on the Planter +23%, or the Planter to the first bay of the stage +17% |
| Then the next | fast stage +13% | fast floor +24% |

Before the splice, a mallet is worth 5% or more in 15 of 27 factories of scripted players whose belt runs at 22 or faster. With trees at 15 seconds
alone it was 7 of 27. At 20 seconds two of sixteen runs took far too long. The pace of 24 runs stayed the same within chance, the newcomers'
first ten minutes did not change at all, and searches of the late loop find as many viable layouts as before.

### Why the night carriage

After the splice two stretches were flat. For one lap everything on the strip is already made, so nothing a player changes on it can
show at the window. And the late loop, with three to four good layouts, had not got wider with fittings and shafts.

A second window on the return run answers both. It sees a change within seconds, and what happens between the two windows
becomes a question of its own. Searches on the game's own rules, viable layouts per search:

| | Without | With the night carriage |
|---|---|---|
| Just after the splice (one search) | 1 | 4 |
| Late loop (two searches) | 3 and 4 | 5 and 6 |

Four long searches of the late loop with the model, put together, give 3 and 6. All of these can be off by one or two.

- **One memory for day and night.** With a memory for each, the layouts that were best by day stayed best, and the choice was narrower.
- **Ten passengers at double fare.** At the pay of a full train, everything was built for the night, and it was narrower too.
- **No mountains at night.** They would only have copied the best days.
- **It takes three bays,** so it competes with the Shakers for the return run.
- **The exact place matters little,** 0 to 15% between the free ones. What stands before it matters.

What it is worth to twelve factories that were built without it: 9 to 32% more if nothing else is changed. If the same machines are
rearranged for it, 24 to 69% in eleven of the twelve. The same amount of thought without the carriage brought 0 to 8% in most of them, and
60% in one. In factories built with it the night pays 9 to 40% of all fares.

**Part of the wait was made by this script.** It used to make players leave everything alone for two laps after the splice, until fares
had settled, and up to 278 seconds of waiting came from that. Now they act as soon as they can pay for something and rethink the whole
works after one lap. With that alone the longest wait after the splice is 142 seconds, and with the night carriage 121.

### Pace of a first run

Twenty-four runs by players who know the rules: planner, casual and hasty with seeds 1 to 8. The arrival scene adds about three minutes.

| | Earliest | Latest |
|---|---|---|
| Peg drums | 2:31 | 3:50 |
| Planter | 3:57 | 5:05 |
| Undercroft | 5:09 | 7:50 |
| Village Press | 8:31 | 14:43 |
| Mountains | 11:39 | 16:49 |
| Roll empty, splice | 13:40 | 22:29 |
| Night carriage | 14:28 | 23:08 |
| Weather Loft | 15:57 | 25:01 |
| First part of the station | 16:44 | 25:56 |
| Arrival begins | 20:34 | 30:52 |

From the splice it takes 22 to 144 seconds to the night carriage, and 88 to 146 to the first layout that was made for the loop.

**The newcomer** is slow, tries next to nothing in the head, mostly misjudges and looks at the splice for five minutes before settling. It is set to
the pace of the first playtest by somebody who did not know the game, a Claude in a real browser, on the rules without the night carriage:

| | Playtest | Newcomer on the same rules, four runs | Today's rules, twenty runs: median, and the middle half |
|---|---|---|---|
| Splice | 15:17 | 17:10 to 21:20 | 20:13 |
| First part of the station | 29:18 | 26:52 to 36:01 | 31:59 |
| Arrival begins | 42:45 | 37:33 to 43:48 | 39:28, 36:41 to 43:01 |

So a first run should take a person about 42 minutes, and half of all people 40 to 46. The slowest of the twenty took 57. What cost the playtest most
is not in any script: it had the money for the station seven and a half minutes before it bought the first part, because nothing had told
it that the station is the goal.

**The station costs 54,000, not 72,000.** Four runs had looked fast enough. Twenty did not: at the old price half of the newcomers took 43 to 51
minutes with the arrival, and one 64. The playtest had also found this stretch the dullest, with nothing left to do but wait for the next part. A quarter
off takes two and a half minutes from it. At 45,000 the fastest players who know the rules would have been through in 23 minutes, with too little of the loop.

**The Weather Loft costs 12,000, not 20,000.** The higher price only kept it from following the night carriage at once, which the lap that it waits
does as well. For the slowest newcomer it was a wall: arrival after 46:05, and after 42:10 without it.

**By hand it still goes better.** The playtest moved all pegs on by one place once a lap, and that beat every part it could buy. The loop is two
places longer than a multiple of eight, so every other peg meets itself again on each lap, and one place by hand makes everything new. For a
simple factory that is worth 46% without the night carriage and 16% with it. A drum that steps on by itself would do the same. In the model it
leaves the late loop as wide as it is, with six viable layouts in each of two searches against six and four. It is not built.

## Limits

- The model works in whole sections, the game in cells of 0.5 m. It starts from bare land, jumps to the steady state and
  ignores the minutes in between. A real belt remembers: without a Shaker, old hills can stay under what stands on
  them for good.
- The scripted players think with the model, so they never react to what they see. They stop at the arrival.
- The search is random. After the splice, repeated runs differ by up to about 12% in the best fare
  found, so read the percentages as approximate. A figure over 100% for "without one kind" means only that.
- The scripted players know the rules. Real ones have to learn them, and only playtests can show how long
  that takes or whether the splice feels fair.
- `reference-layouts.json` holds the viable layouts with the fares this model expects. On the game's own rules
  18 of the 21 land within 12% of that. The other three fall 16 to 22% short.
- The scripted players often buy a mallet that turns out to be worth nothing, because they move the machine afterwards.
  A real player sees on the label what a fitting adds.
