/**
 * Limits for one frame of a large late-game factory. Draw calls and triangles are as
 * the renderer counts them, shadow pass included. The reasoning is in
 * docs/technical.md. The screenshot script fails when a view goes over, and
 * `npm run check:budgets` tries the fullest factories.
 */
export const BUDGETS = {
  drawCalls: 250,
  triangles: 2_500_000,
  /** Milliseconds, for our own code. */
  tick: 4,
  prepare: 4,
} as const;
