/** The shears in their case, for the half hour in which they hang there and nothing happens. */
import animation from '../techart/animations/shears.animation.ts';
import { still } from './parts/still.ts';
import shears from './shears.model.ts';

export default still(shears, animation, 0);
