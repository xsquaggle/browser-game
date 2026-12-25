/** The governor's wheel with 12 teeth. See parts/governor.ts. */
import { governorWheel } from './parts/governor.ts';
import type { BuildModel } from './types.ts';

const build: BuildModel = () => governorWheel(1);

export default build;
