# Style studies

The review sheet for models, and the scenes behind the pictures in `docs/art/`. None of it is part of the game.
`review.ts`, `review.html` and `shoot.ts` stay, and `npm run check` covers their types. The rest may break with a later change to `src/`,
and goes once the real shed can be photographed from the same places.

| Command | What it makes |
|---|---|
| `npm run shots:review -- <id>` | `screenshots/review-<id>.png`, one model as art direction judges it |
| `node studies/shoot.ts <folder> thumb cabin shed works night crimper` | The key views |
| `PAGE=ending.html node studies/shoot.ts <folder> ending departure door window nearly stages` | The last scene and the station |
| `PAGE=effects.html node studies/shoot.ts <folder> land boards net fares snow splice` | Each effect as a strip of twelve frames |
| `PAGE=pairs.html SIZE=900x675 node studies/shoot.ts <folder> land-right land-wrong machine-right machine-wrong people-right people-wrong` | Right and wrong |
| `node studies/palette.ts` | `docs/art/palette.svg`, from the inks. Run it after changing one. |

`interface.html` is the interface sample. `land.ts`, `works.ts` and `machines.ts` hold stand-ins that
modelers may start from. None of them has been checked against the limits for models.
