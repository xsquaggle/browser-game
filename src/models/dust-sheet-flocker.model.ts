/** The dust sheet that hides the flocker. Its shape follows the machine: see parts/drape.ts. */
import build from './flocker.model.ts';
import { sheeted } from './parts/drape.ts';

export default sheeted(build);
