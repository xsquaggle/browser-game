/**
 * Where the works are: how far they reach, where the train stands, and what the camera has
 * to keep out of. Everything follows from the strips' paths.
 */
import { Vector3 } from 'three';
import { BAY, LAND_TOP, MACHINE_SPACE } from '../models/measures.ts';
import { pathPoints } from '../sim/index.ts';
import type { DeepReadonly, ReadonlyState, Strip } from '../sim/index.ts';
import { baysOf } from './bays.ts';

export interface Box {
  min: { x: number; y: number; z: number };
  max: { x: number; y: number; z: number };
}

/** Sizes of a carriage, agreed with art direction. Heights are above the strip it stands beside. */
export const CARRIAGE = {
  length: 13.4,
  width: 2.9,
  /** Middle of the carriage, in front of the strip. */
  z: 5.3,
  floor: -0.95,
  eaves: 1.6,
  roof: 2.3,
  /** Middle of the windows above the floor, their size, and from one to the next. */
  window: { height: 1.66, width: 2.02, tall: 1.2, apart: 2.42 },
} as const;

const STAGE = 'stage';
/** Bays at the start of the stage that hold machines. The train stands beside the rest. */
const STAGE_BAYS_BEFORE_TRAIN = 4;
const LOCOMOTIVE_LENGTH = 10.5;

export interface Works {
  /** The room taken by the strips, with whatever stands on them and over them. */
  bounds: Box;
  /** The room taken by the strips alone. */
  strips: Box;
  /** The run past the windows: its ends, its height, and where the train and the daylight begin. */
  stage: { from: number; to: number; y: number; train: number };
  /** Heights halfway between the main strip's runs, from the top. */
  levels: number[];
  /** The first carriage. */
  carriage: Box;
  /** Things in front of the strips that the camera must stay out of. */
  solids: Box[];
}

/** Call it freely: the answer is worked out once per path. */
export function worksOf(state: ReadonlyState): Works {
  const main = state.strips[0];
  if (!main) throw new Error('A factory has at least one strip');
  let works = known.get(main.path);
  if (!works) {
    works = survey(state, main);
    known.set(main.path, works);
  }
  return works;
}

const known = new WeakMap<object, Works>();

function survey(state: ReadonlyState, main: DeepReadonly<Strip>): Works {
  const bounds: Box = {
    min: { x: Infinity, y: Infinity, z: Infinity },
    max: { x: -Infinity, y: -Infinity, z: MACHINE_SPACE.z },
  };
  for (const strip of state.strips) {
    for (const { x, y } of pathPoints(strip.path)) {
      bounds.min.x = Math.min(bounds.min.x, x);
      bounds.max.x = Math.max(bounds.max.x, x);
      bounds.min.y = Math.min(bounds.min.y, y);
      bounds.max.y = Math.max(bounds.max.y, y);
    }
    bounds.min.z = Math.min(bounds.min.z, strip.path.z - MACHINE_SPACE.z);
  }
  const strips = structuredClone(bounds);
  // Machines stand on the highest run, and land hangs from the lowest.
  bounds.max.y += MACHINE_SPACE.top;
  bounds.min.y -= LAND_TOP;

  const stage = stageOf(main);
  const front = stage.train;
  const x = Math.min(front + LOCOMOTIVE_LENGTH + CARRIAGE.length / 2, stage.to - CARRIAGE.length / 2);
  const near = CARRIAGE.z + CARRIAGE.width / 2;
  const far = CARRIAGE.z - CARRIAGE.width / 2;
  const carriage: Box = {
    min: { x: x - CARRIAGE.length / 2, y: stage.y + CARRIAGE.floor, z: far },
    max: { x: x + CARRIAGE.length / 2, y: stage.y + CARRIAGE.eaves, z: near },
  };
  // The train stands on a trestle, from its front to the end of the stage.
  const train: Box = {
    min: { x: front, y: stage.y - 3, z: far },
    max: { x: stage.to + 1, y: stage.y + CARRIAGE.roof + 1, z: near },
  };
  const heights = [...new Set(baysOf(main).map((bay) => bay.matrix.elements[13]!))].sort((a, b) => b - a);
  const levels = heights.slice(1).map((height, i) => (height + heights[i]!) / 2);
  return { bounds, strips, stage, levels, carriage, solids: [train] };
}

/** The run that goes past the windows. Where the path starts differs from one chapter to the next. */
function stageOf(main: DeepReadonly<Strip>): Works['stage'] {
  const stage = main.path.pieces.find((piece) => piece.id === STAGE);
  const bays = baysOf(main).filter((bay) => bay.run === STAGE);
  const [first] = bays;
  if (!stage || !first) throw new Error(`The main strip has no run called "${STAGE}"`);
  const { x, y } = new Vector3().setFromMatrixPosition(first.matrix);
  const from = x - BAY / 2;
  return { from, to: from + bays.length * BAY, y, train: from + STAGE_BAYS_BEFORE_TRAIN * BAY };
}
