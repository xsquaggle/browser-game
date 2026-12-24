/**
 * Named camera positions for the screenshot script. Add one for anything that needs
 * looking at again and again. `shed` is also where the game starts.
 *
 * PLACEHOLDER positions, until the shed and the carriage exist.
 */
export interface Viewpoint {
  position: readonly [x: number, y: number, z: number];
  target: readonly [x: number, y: number, z: number];
}

export const viewpoints = {
  /** The whole works. */
  shed: { position: [22, 24, 78], target: [0, 7, -4] },
  /** What a passenger sees: level with the land, looking across it. */
  window: { position: [6, 16.6, 13], target: [6, 15, -8] },
  /** The way home, upside down. */
  underside: { position: [12, 1.6, 15], target: [22, 3.6, 0] },
  /** One machine at work. */
  machine: { position: [-26, 19, 11], target: [-33, 15.5, 0] },
} satisfies Record<string, Viewpoint>;

export type ViewpointName = keyof typeof viewpoints;
