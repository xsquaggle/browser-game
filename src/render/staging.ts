/**
 * What a scene may change about the picture. The scenes in scenes/ work one out for every frame in
 * which they are on, and the rest of the renderer draws it. Whatever a scene leaves out is drawn as
 * the state of the game says.
 */
import type { Color } from 'three';
import type { ReadonlyState } from '../sim/index.ts';
import type { Lamp, LightRig } from '../techart/style/light-rig.ts';
import type { Routes } from './route.ts';
import type { Works } from './works.ts';

/** Where a scene has taken the train, in metres from where it stands in the shed. */
export interface TrainMove {
  /** One for each carriage, from the lowest. The locomotive goes with the first. */
  cars: readonly { x: number; y: number }[];
  /** Metres it has rolled, for its wheels. */
  rolled: number;
  /** 0 bolted down, 1 travelling. */
  loose: number;
  /** How many of the upper carriages have come down onto the rails. Everyone in one hops as it touches. */
  landed: number;
  /** It has arrived, and everybody sits as at the beginning of a run. */
  there: boolean;
  /** The lamps in the carriages, 0 to 1. */
  lit: number;
  /** Its shadow falls on the land. Not while somebody looks out of it: then that is the brightest thing of all. */
  shades: boolean;
  /** Which hat points out of the window now. */
  points: string | null;
  /** 1 while the player has a lever in the carriage, and 0 for a crank. */
  lever: number;
  /** 1 while that stands at its post, and 0 in the middle of the ledge. */
  parked: number;
}

export interface Staging {
  /**
   * Drawn in place of the game's own state. A new object here counts as a loaded game, so keep the
   * same one for as long as it says the same.
   */
  state?: ReadonlyState;
  /** Where the strips lie, if not on their own paths. */
  routes?: Routes;
  /** The `amount` of fixtures that the scene moves itself, by model. */
  amounts?: Readonly<Record<string, number>>;
  /** And their `working`. */
  working?: Readonly<Record<string, number>>;
  /** Cells that the works have turned since the scene began. Below 0 they run backwards. */
  turned?: number;
  /** Fixtures that are not there. */
  hidden?: ReadonlySet<string>;
  /** Out of doors nothing of the works is drawn, only the land, the train and what the scene brings. */
  outside?: boolean;
  /** The stage has been cleared for the train: its line shaft and what its machines are fitted with are not drawn. */
  cleared?: boolean;
  train?: TrainMove;
  /** The topmost carriage has only just been bought, and hangs so many metres over its place until it has `landed`. */
  newest?: { up: number; landed: boolean };
  /** The mountains have only just been bought, and all that carries them hangs so many metres over its place until it has `landed`. */
  mountains?: { up: number; landed: boolean };
  /** Seconds from the purchase until the next part of the station unfolds, so that somebody is there to see it. */
  stationIn?: number;
  /** The works with the train where it is now, for the camera and the light. */
  works?: Works;
  /** What is seen where nothing is. */
  background?: Color;
  /**
   * Where the night carriage is instead of under its rail: metres from its place there, measured at its middle. `turned` is 0
   * while it stands on its wheels and 1 as it hangs, and `hung` is true once the wheels have touched the rail.
   */
  night?: { x: number; y: number; z: number; turned: number; hung: boolean };
  /**
   * While the ends of the strip are being sewn together: the tick at which the needle came down, or null
   * before that, and whether the passengers have seen it. Until then nobody is told of the splice.
   */
  splice?: { met: number | null; applause: boolean };
  /** Lamps beside those of the machines. */
  lamps?: readonly Lamp[];
  /** Changes the light after the shed's own has been set. */
  light?: (rig: LightRig) => void;
}

export const NO_STAGING: Staging = {};
