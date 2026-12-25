# Design tools

A headless model of the belt rules, and scripted players who play the game's own simulation. They answer two
questions: does the belt have one obvious best layout, and does a first run take 30 to 45 minutes?

| Command | What it does | Takes |
|---|---|---|
| `node tools/design/playthrough.ts` | Three kinds of player, three runs each, as one table | 1 min |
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
| B. Undercroft, minute 11 | 13 | 12 | 45% |
| C. Mountains, minute 17 | 12 | 10 | 71% |
| D. Just after the splice, minute 21 | 2 | 2 | 52% |
| E. Late loop, minute 30 | 4 | 4 | 90% |

- **The stage is a lesson and has one answer:** four machines, four bays, sheep and trees taking turns.
- **From the Undercroft to the splice the choice is wide open.** Many pairs of scenes earn about the same, so what a player
  builds is taste, and how well it keeps up is skill.
- **After the splice there are several ways to renew the land:** shake it into the nets, shake it from the
  ceiling onto the floor run, let things fall before they set, press it again, or cover it with snow.
- **Between the splice and the Weather Loft it is narrowest.** Searching on the game's own rules (`real.ts D 100`) found one
  layout there, with two more at 84%. That time is short, and the player spends it on understanding the loop.
- **In the late loop** the same search finds three or four, depending on its seed. It found as many with oil and paste. So fittings
  and shafts did not widen the late loop. What they add is a choice inside every layout, see below.
- **Grass is always essential.** Before the splice, going without any other one machine costs at most 14%, once there is
  more than the stage. After it, going without the Village Press costs 34%, and in the late loop at most 10% for any one.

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
try every fitting on every machine. The best one is then a feeler for five of them, the plough for four, the
mallet for two, and one has nothing to gain. In seven factories the best one adds 13 to 87%, in the others 2% at most. The
plough would cost six of the twelve up to 35%, and felt five of them up to 36%. So a fitting is a question about the layout.
Felt was never the best first choice, but it is part of some of the best late layouts.

All twelve buy a fast shaft, and nine buy the second step. At the end eight have a fast return, seven a fast floor, three a
fast stage and two a fast ceiling.

### Pace of a first run

Nine runs by three kinds of player. The arrival scene adds about three minutes.

| | Earliest | Latest |
|---|---|---|
| Peg drums | 2:57 | 3:35 |
| Planter | 3:50 | 4:35 |
| Undercroft | 5:24 | 6:09 |
| Village Press | 9:37 | 12:50 |
| Mountains | 11:07 | 16:24 |
| Roll empty, splice | 13:40 | 22:30 |
| First part of the station | 17:59 | 31:21 |
| Arrival begins | 23:25 | 39:32 |

After the splice, fares drop to between 53% and 62% of what they were, and all nine players pass their old fares again within five
and a half to eight and a half minutes. For one hasty player they never dropped, because fares were low before. The longest
wait is the two laps after the splice, up to 278 seconds on a slow belt.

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
  29 of the 32 land within 12% of that. The others fall 14%, 15% and 25% short.
- The scripted players often buy a mallet that turns out to be worth nothing, because they move the machine afterwards.
  A real player sees on the label what a fitting adds.
