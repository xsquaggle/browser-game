import { expect, it } from 'vitest';
import { Simulation, createState } from './index.ts';
import { MAIN, MOUNTAINS, pathsOf } from './shed.ts';
import { STATE_VERSION } from './types.ts';

/** Describes a value by its field names and types, leaving out the contents. */
function shapeOf(value: unknown): unknown {
  if (Array.isArray(value)) return [...new Set(value.map((item) => JSON.stringify(shapeOf(item))))].sort();
  if (typeof value !== 'object' || value === null) return typeof value;
  return Object.fromEntries(Object.entries(value).sort().map(([key, item]) => [key, shapeOf(item)]));
}

/**
 * Players' saves hold this shape and these paths. If this test fails, one has changed: raise
 * STATE_VERSION in types.ts and extend the checks in save.ts, then update the snapshot
 * with `npx vitest run -u src/sim/shape.test.ts`.
 */
it(`has the shape recorded for state version ${STATE_VERSION}`, () => {
  const sim = new Simulation(createState());
  sim.dispatch({ type: 'place', kind: 'crimper', strip: 'near', run: 'stage', bay: 1 });
  sim.fastForward(100);
  const paths = [...pathsOf(MAIN, false), ...pathsOf(MAIN, true), ...pathsOf(MOUNTAINS, true)];
  expect({ version: STATE_VERSION, shape: shapeOf(sim.state), paths: paths.map((path) => JSON.stringify(path)) }).toMatchSnapshot();
});
