/** The dust sheet that hides the planter. Its shape follows the machine: see parts/drape.ts. */
import build from './planter.model.ts';
import { sheeted } from './parts/drape.ts';

export default sheeted(build);
