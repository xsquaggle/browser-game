/** The dust sheet that hides the crimper. Its shape follows the machine: see parts/drape.ts. */
import build from './crimper.model.ts';
import { sheeted } from './parts/drape.ts';

export default sheeted(build);
