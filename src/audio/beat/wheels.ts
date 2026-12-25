/** Which wheels knock where: under the carriage while the belt goes by, and on real rails at the end. */
import type { Place } from '../places.ts';

export interface Track {
  recording: string;
  level: number;
  place: Place;
  /** The pattern comes round after this many cells. */
  every: number;
  /** Wheels come in pairs: the cell of each knock, and how hard it is. The second of a pair is lighter. */
  knocks: readonly { cell: number; strength: number; second?: boolean }[];
}

/** A section of land is made to pass for a length of rail, so everything comes twice as often as it should. */
export const BELT: Track = {
  recording: 'clack',
  level: 0.34,
  place: 'carriage',
  every: 8,
  knocks: [{ cell: 0, strength: 1 }, { cell: 1, strength: 0.62, second: true }, { cell: 4, strength: 0.85 }, { cell: 5, strength: 0.5, second: true }],
};

/** The locomotive that turns the works. Its wheels go round once in 16 cells, with two pistons a quarter turn apart. */
export const ENGINE = { recording: 'stroke', level: 0.3, every: 4 } as const;

/** Rails eight metres long. At full steam this sounds as fast as the belt ever did. */
export const RAILS: Track = {
  recording: 'rail',
  level: 0.3,
  place: 'shed',
  every: 16,
  knocks: [{ cell: 0, strength: 1 }, { cell: 2, strength: 0.62, second: true }, { cell: 8, strength: 0.85 }, { cell: 10, strength: 0.5, second: true }],
};

/** Closer together than this many seconds, knocks become a rattle, and the lighter ones are left out. */
const RATTLE = 0.085;

export function knockAt({ every, knocks }: Track, cell: number, cellsPerSecond: number): Track['knocks'][number] | undefined {
  const knock = knocks.find((candidate) => candidate.cell === cell % every);
  if (!knock || knock.cell === 0) return knock;
  const before = knock.second ? knocks[knocks.indexOf(knock) - 1]!.cell : 0;
  return (knock.cell - before) / cellsPerSecond < RATTLE ? undefined : knock;
}
