# Design tools

A headless model of the belt rules with scripted players. It answers two questions before content is
built: does the belt have one obvious best layout, and does a first run take 30 to 45 minutes?

| Command | What it does | Takes |
|---|---|---|
| `node tools/design/playthrough.ts` | Three kinds of player, three runs each, as one table | 40 s |
| `node tools/design/playthrough.ts casual 2` | One run in detail | 5 s |
| `node tools/design/depth.ts` | Looks for viable layouts at five points in the game | 5 min |
| `node tools/design/depth.ts 100 plain D` | The same for one point | 1 min |

`rules.ts` is the rules, `search.ts` and `explore.ts` find layouts, `economy.ts` holds what the players can
buy. All numbers come from `src/content/`, so a change there shows up here. Don't change them during a run.

## How depth is tested

The search keeps the best layout of every *kind* (belt speed, plus what passengers mostly see, or how the
land is renewed after the splice) and then improves the strongest of each kind by the same amount.
Two layouts count as **clearly different** when they share less than half of their traits: which machines
stand on which run, and which scenes earn the money. A layout counts as **viable** when it earns at least
85% of the best one found. Peg patterns are limited to ones a person would try.

## What it found

From the run that wrote `reference-layouts.json` (100 thousand tries, seed 1):

| Point in the game | Clearly different viable layouts | Old best layout, unchanged, against the new best |
|---|---|---|
| A. Stage only, minute 5 | 2 | |
| B. Undercroft and pegs, minute 12 | 7 | 31% |
| C. Mountains and snow, minute 19 | 5 | 67% |
| D. Just after the splice, minute 23 | 4 | 25% |
| E. Late loop, minute 33 | 2 | 63% |

- **The best layout changes at every step**, and most of all at the splice. That is the reason to rethink.
- **Grass is essential, and no other machine is.** Taking away any one of the others costs at most 20%
  before the splice. After it, doing without the Planter costs 27 to 34%, and the rest at most 25%.
- **After the splice there are several ways to renew the land:** shake it into the nets, shake it from the
  ceiling onto the floor run, let things fall before they set, clear it and press it again, or change the
  weather. They appear in different mixtures in the strongest layouts.
- **Point E is the weak spot.** A second run with another seed found a best that was 21% lower, with more
  variety close to it (6 kinds within 15%). So the late game is not searched well enough to say how many
  layouts are viable there, and the better run suggests few. Retest it on the real simulation.

### What had to change to get there

- Fares by adding up features rewarded putting everything everywhere. Fares by **scene** made it a choice.
- The Crimper used to crush whatever stood on the land, so an old layout cleaned up after itself and the
  splice changed little. Now it **lifts over standing things**, and an unchanged layout falls apart.
- Recovered things used to count for part of a new one. Now they are planted again **for free**, which made
  shaking worthwhile.

### Pace of a first run

Nine runs by three kinds of player. The arrival scene adds about three minutes.

| | Earliest | Latest |
|---|---|---|
| Undercroft | 5:30 | 8:48 |
| Roll empty, splice | 17:10 | 20:34 |
| First part of the station | 19:46 | 24:51 |
| Arrival begins | 27:29 | 41:07 |

At the splice, fares drop to between 6% and 43% of what they were, and rearranging the same machines with
the free Shaker brings them back to between 53% and 95%. The longest wait for one purchase was 219 seconds.

## Limits

- The model works in whole sections, the game in cells of 0.5 m. It jumps to the steady state and ignores
  the minutes in between. It leaves out the double fares on the first lap after the splice, and offers
  the station at once instead of two laps later.
- The search is random. After the splice, repeated runs differ by up to about 20% in the best fare
  found, so read the percentages as approximate. A figure over 100% for "without one kind" means only that.
- The scripted players know the rules. Real ones have to learn them, and only playtests can show how long
  that takes or whether the splice feels fair.
- `reference-layouts.json` holds the viable layouts with the fares this model expects. The game's own
  simulation should land within about 10%. Once it does, the scripted players should move onto it.
