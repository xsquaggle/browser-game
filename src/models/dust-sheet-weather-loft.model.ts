/** The dust sheet that hides the weather loft. Its shape follows the machine: see parts/drape.ts. */
import build from './weather-loft.model.ts';
import { sheeted } from './parts/drape.ts';

export default sheeted(build);
