/**
 * The route a strip takes through the shed: runs joined by wheels, in an upright plane.
 * Pure geometry. The rules use it to find what lies beneath, the renderer to draw.
 *
 * +X is to the right as the audience sees it, +Y is up. Lengths are in sections, so a
 * bay is one section of a run and a wheel's size follows from its length.
 */
import { CELLS_PER_SECTION, CELL_LENGTH, MAX_SECTIONS } from './types.ts';
import type { DeepReadonly } from './types.ts';

export type PathPiece =
  | { id: string; kind: 'run'; sections: number }
  /** `turn` in degrees. Negative turns the way a clock does, as at the right-hand end. */
  | { id: string; kind: 'wheel'; sections: number; turn: number };

export interface StripPath {
  /** Where the strip starts, at the roll, in metres. It sets off towards +X. */
  x: number;
  y: number;
  z: number;
  /** The path of a loop must end where it starts. pathGap() measures how far it misses. */
  pieces: PathPiece[];
}

/** A spot on the path: where it is, and which way the strip is heading there. */
export interface PathPoint {
  x: number;
  y: number;
  /** Radians. 0 heads towards +X with the land on top. */
  angle: number;
}

type ReadonlyPath = DeepReadonly<StripPath>;

export function pathSections(path: ReadonlyPath): number {
  return path.pieces.reduce((sum, piece) => sum + piece.sections, 0);
}

export function wheelRadius(piece: { sections: number; turn: number }): number {
  return (piece.sections * CELLS_PER_SECTION * CELL_LENGTH) / Math.abs((piece.turn * Math.PI) / 180);
}

/**
 * The point at every whole cell from the start to the end, both included. Everything
 * that needs path geometry reads this list, so that all of it agrees.
 */
export function pathPoints(path: ReadonlyPath): PathPoint[] {
  let point: PathPoint = { x: path.x, y: path.y, angle: 0 };
  const points = [point];
  for (const piece of path.pieces) {
    const start = point;
    const cells = piece.sections * CELLS_PER_SECTION;
    for (let i = 1; i <= cells; i++) {
      point = along(start, piece, i);
      points.push(point);
    }
  }
  return points;
}

/** Distance in metres between the end of the path and its start. Zero for a sound path. */
export function pathGap(path: ReadonlyPath): number {
  const points = pathPoints(path);
  const end = points[points.length - 1]!;
  return Math.hypot(end.x - path.x, end.y - path.y);
}

/** What is wrong with a path, or null if a strip can run on it. `joined` if it is a loop. */
export function pathFault(path: ReadonlyPath, joined: boolean): string | null {
  const sections = pathSections(path);
  if (!path.pieces.every(({ sections: s }) => Number.isInteger(s * CELLS_PER_SECTION) && s > 0)) {
    return 'every piece of a path needs a whole number of cells';
  }
  if (!Number.isInteger(sections)) return 'a path needs a whole number of sections';
  if (sections === 0 || sections > MAX_SECTIONS) return `a path has 1 to ${MAX_SECTIONS} sections`;
  if (new Set(path.pieces.map((piece) => piece.id)).size !== path.pieces.length) return 'two pieces share an id';
  if (joined && pathGap(path) > 0.01) return `the path ends ${pathGap(path).toFixed(2)} m away from its start`;
  return null;
}

/** The place, in cells from the start, at which a piece begins. Null if there is none. */
export function pieceStart(path: ReadonlyPath, id: string): number | null {
  let start = 0;
  for (const piece of path.pieces) {
    if (piece.id === id) return start;
    start += piece.sections * CELLS_PER_SECTION;
  }
  return null;
}

/** Whether the strip crosses a run from left to right, which is also whether the land is on top. */
export function headsRight(path: ReadonlyPath, run: string): boolean {
  let turned = 0;
  for (const piece of path.pieces) {
    if (piece.id === run) break;
    if (piece.kind === 'wheel') turned += piece.turn;
  }
  return Math.cos((turned * Math.PI) / 180) > 0;
}

/**
 * The place at the middle of a bay, where its machine acts. Null if there is no such bay.
 * Bays count from the left end of the shed on every run, whichever way the strip travels.
 */
export function bayPlace(path: ReadonlyPath, run: string, bay: number): number | null {
  const piece = path.pieces.find((p) => p.id === run);
  const start = pieceStart(path, run);
  if (piece?.kind !== 'run' || start === null) return null;
  if (!Number.isInteger(bay) || bay < 0 || bay >= piece.sections) return null;
  const along = headsRight(path, run) ? bay : piece.sections - 1 - bay;
  return start + along * CELLS_PER_SECTION + CELLS_PER_SECTION / 2;
}

/**
 * The places at which the strip turns over, coming from upright: halfway round a wheel that
 * takes it down or back. Whatever has not set comes loose there.
 */
export function turningPlaces(path: ReadonlyPath): number[] {
  const upright = pathPoints(path).slice(1).map((end, place, ends) => {
    const start = place === 0 ? { angle: 0 } : ends[place - 1]!;
    // Hanging straight down counts as turned.
    return Math.cos((start.angle + end.angle) / 2) > 0.01;
  });
  return upright.flatMap((up, place) => (!up && upright[(place || upright.length) - 1] ? [place] : []));
}

function along(start: PathPoint, piece: DeepReadonly<PathPiece>, cells: number): PathPoint {
  const distance = cells * CELL_LENGTH;
  if (piece.kind === 'run') {
    return {
      x: start.x + Math.cos(start.angle) * distance,
      y: start.y + Math.sin(start.angle) * distance,
      angle: start.angle,
    };
  }
  const radius = wheelRadius(piece);
  const side = Math.sign(piece.turn);
  const angle = start.angle + (side * distance) / radius;
  return {
    x: start.x + side * radius * (Math.sin(angle) - Math.sin(start.angle)),
    y: start.y - side * radius * (Math.cos(angle) - Math.cos(start.angle)),
    angle,
  };
}
