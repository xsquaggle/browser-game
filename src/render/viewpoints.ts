/**
 * Named camera positions for the screenshot script. Add one for anything that needs
 * looking at again and again. `overview` is also where the game starts.
 */
export interface Viewpoint {
  position: readonly [x: number, y: number, z: number];
  target: readonly [x: number, y: number, z: number];
}

export const viewpoints = {
  overview: { position: [11, 10, 14], target: [0, 0, 0] },
  close: { position: [2, 3.2, 8], target: [0, 0.6, 0] },
  above: { position: [0, 32, 0.01], target: [0, 0, 0] },
} satisfies Record<string, Viewpoint>;

export type ViewpointName = keyof typeof viewpoints;
