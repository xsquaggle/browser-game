/**
 * Where the works are: how far they reach, where the train stands, and what the camera has
 * to keep out of. Everything follows from the strips' paths.
 */
import { Vector3 } from 'three';
import { tuning } from '../content/tuning.ts';
import { BAY, LAND_TOP, MACHINE_SPACE } from '../models/measures.ts';
import { AXLES, LAY } from '../models/parts/drive-measures.ts';
import { OPENING } from '../models/parts/shed-measures.ts';
import { SHEARS } from '../models/parts/shears-measures.ts';
import type { DeepReadonly, ReadonlyState, Strip } from '../sim/index.ts';
import { baysOf } from './bays.ts';
import { storeysOf } from './feelings.ts';
import { nightAt } from './night.ts';
import { pointsOf } from './route.ts';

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
  /** What it stands on, while the train is bolted down a little above the rails. */
  foot: -2.03,
  /** From one carriage to the next one on its roof. */
  storey: 3.6,
  /** From the middle of the carriage to the middle of each truck under it. */
  truck: 4.35,
  /** Axle of the crank on the ledge under the middle window. */
  crank: { y: 0.39, z: 4.1 },
  /** Middle of the windows above the floor, their size, and from one to the next. */
  window: { height: 1.66, width: 2.02, tall: 1.2, apart: 2.42 },
} as const;

/** The building. Heights are above the stage, and everything else from its left end. */
export const SHED = {
  /** The floor that the Pit is let into. */
  cellar: -26,
  /** Its side walls, and how far they come towards the audience. */
  sides: { left: -40, right: 80, front: 30 },
  /** The wall in front of the Undercroft, with the yard on top of it, until that opens. */
  wall: { left: -17, right: 28.6, top: -3.4, face: 8 },
} as const;

/** How far the full roll of blank ground reaches back from the strip's start, and up. */
const ROLL = { reach: 7.4, height: 7.4 };

/** How far below the stage the picture has to reach while there is only a wall. The Great Wheel runs out of it. */
const YARD_DEPTH = 5;

const STAGE = 'stage';
/** Bays at the start of the stage that hold machines. The train stands beside the rest. */
const STAGE_BAYS_BEFORE_TRAIN = 4;

export interface Works {
  /** The room taken by the strips, with whatever stands on them and over them, the roll and the train. */
  bounds: Box;
  /** What the camera shows from its furthest. While the Undercroft is shut, that is the works on the yard and not the wall. */
  view: Box;
  /** True until the Undercroft opens. */
  shut: boolean;
  /** The room taken by the strips alone. */
  strips: Box;
  /** The run past the windows: its ends, its height, and where the train and the daylight begin. */
  stage: { from: number; to: number; y: number; train: number };
  /** Heights halfway between the main strip's runs, from the top. */
  levels: number[];
  /** The first carriage. */
  carriage: Box;
  /** Top of the roof of the highest one. */
  roof: number;
  /** The side walls of the shed, which end at `front`. */
  hall: { left: number; right: number; front: number };
  /** Things in front of the strips that the camera must stay out of. */
  solids: Box[];
}

/** Call it freely: the answer is worked out once per path, length of the train and place of the night carriage. */
export function worksOf(state: ReadonlyState): Works {
  const main = state.strips[0];
  if (!main) throw new Error('A factory has at least one strip');
  const carriages = storeysOf(state);
  let versions = known.get(main.path);
  if (!versions) known.set(main.path, (versions = new Map()));
  const version = `${carriages}/${state.night}`;
  let works = versions.get(version);
  if (!works) versions.set(version, (works = survey(state, main, carriages)));
  return works;
}

const known = new WeakMap<object, Map<string, Works>>();

function survey(state: ReadonlyState, main: DeepReadonly<Strip>, carriages: number): Works {
  const bounds: Box = {
    min: { x: Infinity, y: Infinity, z: Infinity },
    max: { x: -Infinity, y: -Infinity, z: MACHINE_SPACE.z },
  };
  for (const strip of state.strips) {
    for (const { x, y } of pointsOf(strip.path)) {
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
  // Passengers in the middle of the first carriage see just what the rules judge.
  const x = stage.from + (tuning.shed.windowBay - 0.5) * BAY;
  const near = CARRIAGE.z + CARRIAGE.width / 2;
  const far = CARRIAGE.z - CARRIAGE.width / 2;
  const carriage: Box = {
    min: { x: x - CARRIAGE.length / 2, y: stage.y + CARRIAGE.floor, z: far },
    max: { x: x + CARRIAGE.length / 2, y: stage.y + CARRIAGE.eaves, z: near },
  };
  const roof = stage.y + CARRIAGE.roof + (carriages - 1) * CARRIAGE.storey;
  bounds.max.y = Math.max(bounds.max.y, roof);
  if (!main.joined) {
    bounds.min.x = Math.min(bounds.min.x, main.path.x - ROLL.reach);
    bounds.max.y = Math.max(bounds.max.y, main.path.y + ROLL.height);
  }
  // The train stands on a trestle, from its front to the end of the stage, with the shaft that it drives in front.
  const train: Box = {
    min: { x: front, y: stage.y - 3, z: far },
    max: { x: stage.to + 1, y: roof + 1, z: LAY.z + 0.4 },
  };
  // Right of the Great Wheel the shaft goes on, over the gears that turn that wheel.
  const gears: Box = {
    min: { x: stage.to + 1, y: stage.y + AXLES.pinion.y - 1.5, z: 0 },
    max: { x: stage.from + OPENING.right, y: stage.y + 3, z: LAY.z + 0.4 },
  };
  // To the millimetre: the bays of one run differ in the last digits, and each of those would count as a run.
  const heights = [...new Set(baysOf(main).map((bay) => Math.round(bay.matrix.elements[13]! * 1000) / 1000))].sort((a, b) => b - a);
  const levels = heights.slice(1).map((height, i) => (height + heights[i]!) / 2);
  const { left, right, top, face } = SHED.wall;
  const wall: Box = {
    min: { x: stage.from + left, y: stage.y + SHED.cellar, z: -face },
    max: { x: stage.from + right, y: stage.y + top, z: face },
  };
  const { sides } = SHED;
  const hall = { left: stage.from + sides.left, right: stage.from + sides.right, front: sides.front };
  const shut = !main.path.pieces.some(({ id }) => id === 'floor');
  const night = nightAt(state);
  const view = structuredClone(bounds);
  // The corner where the shaft from the train turns to the wheels has to be in it, or nobody can follow the power.
  view.max.x = Math.max(view.max.x, stage.from + AXLES.cross.x);
  // And so has the case with the shears, or its sign is cut off in the middle of a word. Nothing else may push
  // the picture out: machines are 90 pixels tall in it at 1280 x 720, and art direction wants them no smaller.
  view.min.x = Math.min(view.min.x, stage.from + SHEARS.case.x - SHEARS.case.half);
  if (shut) {
    view.min.y = stage.y - YARD_DEPTH;
    // The yard lies close under the stage, and in its shade.
    levels[0] = stage.y - 1;
  }
  return { bounds, view, shut, strips, stage, levels, carriage, roof, hall, solids: [train, gears, ...(shut ? [wall] : []), ...(night ? [night] : [])] };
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
