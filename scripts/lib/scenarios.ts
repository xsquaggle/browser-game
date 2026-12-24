import type { Command, Turns } from '../../src/sim/index.ts';

/** A factory to photograph: commands to issue from an empty start, then time to pass. */
export interface Scenario {
  commands: readonly Command[];
  seconds: number;
}

function grid(columns: number, rows: number, spacing: number): Command[] {
  return Array.from({ length: columns * rows }, (_, i) => ({
    type: 'place',
    kind: 'test-machine',
    position: {
      x: ((i % columns) - (columns - 1) / 2) * spacing,
      y: 0,
      z: (Math.floor(i / columns) - (rows - 1) / 2) * spacing,
    },
    turns: (i % 4) as Turns,
  }));
}

/** PLACEHOLDER factories. Replace them with real ones once there are rules. */
export const scenarios: Readonly<Record<string, Scenario>> = {
  small: { commands: grid(3, 2, 4), seconds: 30 },
  /** 500 machines and 5,000 items, the size that the budgets are written for. */
  large: { commands: grid(25, 20, 2), seconds: 30 },
};
