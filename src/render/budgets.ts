/**
 * Limits for one frame of a large late-game factory. Draw calls and triangles are as
 * the renderer counts them, shadow pass included. The reasoning is in
 * docs/technical.md. The screenshot script fails when a view goes over.
 */
export const BUDGETS = {
  drawCalls: 300,
  triangles: 2_500_000,
  /** For one model, all parts together. */
  trianglesPerModel: 3_000,
} as const;
