# Pictures for art direction

The review sheet for models, and what takes the pictures in `docs/art/`. None of it is part of the game, and
`npm run check` covers the types of all of it.

| Command | What it makes |
|---|---|
| `npm run shots:review -- <id>` | `screenshots/review-<id>.png`, one model as art direction judges it (`review.ts`) |
| `node studies/pictures.ts` | The pictures in the art bible, from the running game. Add names for only some, such as `shed ending` |
| `node studies/palette.ts` | `docs/art/palette.svg`, from the inks. Run it after changing one |

`pairs.ts` has the few pictures that the game cannot show: right beside wrong, the states of a machine, and the station
part by part. What is right in them are the game's own models. What is wrong is wrong on purpose.

Not covered: `calling.jpg` and `first-view.jpg` are two moments of the game side by side, taken by hand, and
`interface.jpg` is `npm run shots:interface -- chosen --size 1440x810`, saved as a JPEG.
