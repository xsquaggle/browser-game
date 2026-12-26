/**
 * The player has asked for a stop. The rules let the belt run on until the station comes round, so the first thing that
 * is seen is the station itself, wherever it is by then. After that the white cone that calls the player to a bay
 * goes along with it, through the cellar as well, until it stands at the window.
 */
import type { Object3D } from 'three';
import { TICKS_PER_SECOND } from '../../../sim/index.ts';
import type { CameraDirector } from '../../camera/director.ts';
import type { Staging } from '../../staging.ts';
import { lampsOn, lookAt, stationAt, viewOf } from '../arrivals/station.ts';
import type { View } from '../arrivals/station.ts';
import type { Cue, EndingStatus, Scene, SceneFrame } from '../scenes.ts';
import { Visit } from '../visit.ts';
import { share } from './plan.ts';

/** In the order of `endingLines`. */
const NEXT_STOP = 0;
/**
 * Seconds after Stop: the camera goes there and comes back. What somebody says of it comes after the bell, and can still be
 * read then.
 */
export const CALLED = { goes: 0.35, said: 1.6, silent: 6.8, back: 4.8 } as const;
/** A game that is opened later than this into it does not go there any more. */
const LATE = 1;

export class Stopping implements Scene {
  readonly cues: readonly Cue[] = [{ at: 0, name: 'stop-called' }];
  readonly #visit = new Visit();
  #view: View | null = null;
  /** The camera has been there, or will not go. */
  #went = false;
  #skipped = false;

  time({ state, now }: SceneFrame): number | null {
    return state.arrival === 'stopping' ? Math.max(0, (now - state.arrivalSince) / TICKS_PER_SECOND) : null;
  }

  draw({ state, now, calm }: SceneFrame, t: number, _stage: Object3D, director: CameraDirector): Staging {
    const place = stationAt(state, now);
    if (place === null) return {};
    if (!this.#went && t >= CALLED.goes) {
      this.#went = true;
      this.#view = calm || t > LATE ? null : viewOf(state, now);
      if (this.#view) {
        lookAt(state, place, this.#view, 0, this.#visit.pose);
        this.#visit.begin(director, this.#view === 'front' ? 'glide' : 'cut');
      }
    }
    if (this.#view) lookAt(state, place, this.#view, t - CALLED.goes, this.#visit.pose);
    if (this.#visit.isOn(director) && (this.#skipped || t >= CALLED.back)) this.#visit.end(director);
    // Once the camera is back where the player was, the cone shows where the station has got to.
    const cone = this.#visit.isOn(director) ? 0 : share(t, CALLED.goes, CALLED.goes + 0.4);
    return { lamps: lampsOn(state, place, share(t, 0, 0.5), cone) };
  }

  ending(_frame: SceneFrame, t: number): EndingStatus {
    return { line: t > CALLED.said && t < CALLED.silent ? NEXT_STOP : null, card: false, bare: false };
  }

  skip(): boolean {
    if (!this.#visit.wasOn) return false;
    this.#skipped = true;
    return true;
  }

  leave(_stage: Object3D, director: CameraDirector): void {
    this.#visit.end(director);
    this.#view = null;
    this.#went = this.#skipped = false;
  }
}
