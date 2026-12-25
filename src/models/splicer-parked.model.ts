/** The splicer when it has sewn. It stays behind the strip for good, and carries the loop's last wheel. */
import animation from '../techart/animations/splicer.animation.ts';
import { still } from './parts/still.ts';
import splicer from './splicer.model.ts';

export default still(splicer, animation, 1);
