/** The rhythm of a journey, which the clack wheel fakes: two pairs of wheels over one joint in the rails. */

/** The wheel goes round once in this many cells, a section. */
export const CLACK_TURN = 8;
/** At these cells the hammer lands. src/audio/soundscape.ts plays the knocks at the same ones. */
export const CLACK_CELLS = [0, 1, 4, 5] as const;

/** How far the hammer is lifted, 0 to 1, by the cam that is under it at this cell. It climbs slowly and drops at once. */
export function clackLift(cell: number): number {
  let lift = 0;
  for (const at of CLACK_CELLS) {
    const ahead = (((at - cell) % CLACK_TURN) + CLACK_TURN) % CLACK_TURN;
    if (ahead === 0 || ahead > 0.9) continue;
    const drop = Math.min(1, ahead / 0.12);
    lift = Math.max(lift, Math.min(1, (0.9 - ahead) / 0.65) * drop * drop);
  }
  return lift;
}
