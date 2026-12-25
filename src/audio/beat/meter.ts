/**
 * Turns cells of belt into musical beats.
 *
 * At the design speed of 60 sections a minute a cell is a sixteenth note and the music
 * runs at 120 beats a minute. The belt covers a ninefold range of speeds and music does
 * not, so the meter changes gear: on a slow belt a cell counts as an eighth or as a whole
 * beat. Gears change only on a bar line, and the count of bars carries on across the
 * change, so the tune never skips.
 */

export const CELLS_PER_SECTION = 8;
export const BEATS_PER_BAR = 4;

/** Cells per beat, from the slowest belt to the fastest. */
export const GEARS = [1, 2, 4] as const;
export type Gear = (typeof GEARS)[number];

/** Every gear has a bar line on every multiple of this many cells. */
const COMMON_BAR = BEATS_PER_BAR * GEARS[GEARS.length - 1]!;

/** Beats per minute at which to change. The gap between them keeps a gear from flickering. */
const TOO_FAST = 158;
const TOO_SLOW = 66;

export class Meter {
  #gear: Gear;
  /** A bar line where counting starts: this cell is the first of this bar. */
  #cell = 0;
  #bar = 0;
  /** The gear to change to, and the cell at which to do it. */
  #next: { gear: Gear; cell: number } | null = null;

  constructor(cell = 0, cellsPerSecond = 8) {
    this.#gear = gearFor(cellsPerSecond, 4);
    this.restart(cell, cellsPerSecond);
  }

  /** Starts counting afresh from the bar line at or before `cell`. */
  restart(cell: number, cellsPerSecond: number): void {
    this.#gear = gearFor(cellsPerSecond, this.#gear);
    this.#cell = Math.floor(cell / COMMON_BAR) * COMMON_BAR;
    // Eight sections of pegs start on a phrase of the tune.
    this.#bar = Math.floor(this.#cell / this.#cellsPerBar) % 4096;
    this.#next = null;
  }

  /** Starts the tune from its first bar, on the section that `cell` lies in. For the first movement of a new game. */
  begin(cell: number, cellsPerSecond: number): void {
    this.restart(cell, cellsPerSecond);
    const line = Math.floor(cell / CELLS_PER_SECTION) * CELLS_PER_SECTION;
    // The widest bars are longer than a section, and must stay on the lines that all gears share.
    if (this.#cellsPerBar <= CELLS_PER_SECTION) this.#cell = line;
    this.#bar = 0;
  }

  /**
   * Call before planning ahead of `cell`. Plans a gear change if the speed asks for one
   * and carries out one that is due. With `keepGear` the music slows down as far as the
   * belt does.
   */
  follow(cell: number, cellsPerSecond: number, keepGear = false): void {
    if (this.#next && cell >= this.#next.cell) {
      this.#bar = this.#barAt(this.#next.cell);
      this.#cell = this.#next.cell;
      this.#gear = this.#next.gear;
      this.#next = null;
    }
    const wanted = keepGear ? this.#gear : gearFor(cellsPerSecond, this.#gear);
    if (wanted === this.#gear) this.#next = null;
    else if (!this.#next) {
      // The bar line after next, if the next one is too close to have been left unplanned.
      const line = Math.ceil((cell + 1) / COMMON_BAR) * COMMON_BAR;
      this.#next = { gear: wanted, cell: line };
    } else this.#next.gear = wanted;
  }

  /** Musical position in beats since the start of the tune. */
  beatAt(cell: number): number {
    const change = this.#next;
    if (change && cell > change.cell) {
      return this.#barAt(change.cell) * BEATS_PER_BAR + (cell - change.cell) / change.gear;
    }
    return this.#barAt(cell) * BEATS_PER_BAR;
  }

  cellAt(beat: number): number {
    const change = this.#next;
    if (change) {
      const line = this.#barAt(change.cell) * BEATS_PER_BAR;
      if (beat > line) return change.cell + (beat - line) * change.gear;
    }
    return this.#cell + (beat - this.#bar * BEATS_PER_BAR) * this.#gear;
  }

  get cellsPerBeat(): Gear {
    return this.#gear;
  }

  #barAt(cell: number): number {
    return this.#bar + (cell - this.#cell) / this.#cellsPerBar;
  }

  get #cellsPerBar(): number {
    return BEATS_PER_BAR * this.#gear;
  }
}

/** The gear that keeps the tempo in range, staying in the current one while it can. */
export function gearFor(cellsPerSecond: number, current: Gear): Gear {
  const tempo = (gear: Gear) => (cellsPerSecond * 60) / gear;
  let index = GEARS.indexOf(current);
  while (index < GEARS.length - 1 && tempo(GEARS[index]!) > TOO_FAST) index++;
  while (index > 0 && tempo(GEARS[index]!) < TOO_SLOW) index--;
  return GEARS[index]!;
}
