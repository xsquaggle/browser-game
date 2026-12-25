/** The dust sheet that hides the shaker. Its shape follows the machine: see parts/drape.ts. */
import build from './shaker.model.ts';
import { sheeted } from './parts/drape.ts';

export default sheeted(build);
