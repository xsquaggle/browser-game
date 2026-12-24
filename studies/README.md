# Style studies

The scenes behind the pictures in `docs/art/`. They are not part of the game and no check runs them, so a
later change to `src/` may break them. Delete this folder once the real shed can be photographed from the same places.

| Command | What it makes |
|---|---|
| `node studies/shoot.ts <folder> thumb cabin shed works night crimper` | The key views |
| `PAGE=pairs.html SIZE=900x675 node studies/shoot.ts <folder> land-right land-wrong machine-right machine-wrong people-right people-wrong` | Right and wrong |
| `node studies/palette.ts` | `docs/art/palette.svg`, from the inks. Run it after changing one. |

`interface.html` is the interface sample. `land.ts`, `works.ts` and `machines.ts` hold stand-ins that
modelers may start from. None of them has been checked against the limits for models.
