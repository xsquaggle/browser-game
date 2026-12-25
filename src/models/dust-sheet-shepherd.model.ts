/** The dust sheet that hides the shepherd. Its shape follows the machine: see parts/drape.ts. */
import build from './shepherd.model.ts';
import { sheeted } from './parts/drape.ts';

export default sheeted(build);
