/** The governor's wheel with 18 teeth. See parts/governor.ts. */
import { governorWheel } from './parts/governor.ts';
import type { BuildModel } from './types.ts';

const build: BuildModel = () => governorWheel(2);

export default build;
