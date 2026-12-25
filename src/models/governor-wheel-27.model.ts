/** The wheel with 27 teeth that turns the governor. See parts/governor.ts. */
import { governorWheel } from './parts/governor.ts';
import type { BuildModel } from './types.ts';

const build: BuildModel = () => governorWheel(3);

export default build;
