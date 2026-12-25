/** The dust sheet that hides the village press. Its shape follows the machine: see parts/drape.ts. */
import build from './village-press.model.ts';
import { sheeted } from './parts/drape.ts';

export default sheeted(build);
