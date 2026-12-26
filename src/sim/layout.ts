/** Builds works that are already standing: for tests, screenshots and trying out layouts. */
import { canHangAt } from './night.ts';
import { UPGRADE_NUMBERS } from './numbers.ts';
import { applyCommand, createState } from './rules.ts';
import { MAIN, MOUNTAINS } from './shed.ts';
import { cellCount } from './strip.ts';
import { PEGS, UPGRADES } from './types.ts';
import type { Command, Feel, ShaftRun, SimState, Upgrade } from './types.ts';
import { mainStrip, nextUnlock } from './works.ts';

export interface Placed {
  kind: string;
  run: string;
  /** From 0 at the left end of the shed. */
  bay: number;
  /** Eight characters, 1 for on and 0 for off. All on if left out. */
  pegs?: string;
  fitting?: string | null;
  /** For a feeler. */
  feels?: Feel;
}

export interface Layout {
  phase: 'stage' | 'undercroft' | 'loop';
  sectionsPerMinute: number;
  /** Parts of the station that stand. Only on the loop. */
  stationParts?: number;
  machines: readonly Placed[];
  mountains?: readonly Placed[];
  /** Steps bought of each upgrade, none where it is not named. Everything is bought if this is left out. */
  levels?: Partial<Record<Upgrade, number>>;
  /** The bay at the middle of the night carriage. Only on the loop. */
  night?: number;
  /** Runs whose shaft turns fast. */
  fast?: readonly ShaftRun[];
}

/** A state with these machines in place on bare land. Throws if the rules do not allow it. */
export function stateWith(layout: Layout, seed = 1): SimState {
  const state = createState(seed);
  const issue = (command: Command) => {
    const result = applyCommand(state, command, () => {});
    if (!result.ok) throw new Error(`${JSON.stringify(command)}: ${result.reason}`);
  };

  const unlockAll = () => {
    for (let next = nextUnlock(state); next?.delivered; next = nextUnlock(state)) issue({ type: 'unlock', id: next.id });
  };

  state.money = 1e12;
  state.locomotive = true;
  state.unlocked.push('crimper', 'flocker');
  for (const id of UPGRADES) state.levels[id] = layout.levels ? (layout.levels[id] ?? 0) : UPGRADE_NUMBERS[id].prices.length;
  if (layout.phase === 'stage') {
    // The Undercroft changes the path, so everything else is unlocked around it.
    state.unlocked.push('shepherd', 'peg-drums', 'planter', 'village-press');
  } else {
    unlockAll();
  }
  if (layout.phase === 'loop') {
    const main = mainStrip(state);
    main.roll = 0;
    issue({ type: 'splice' });
    // As if it had gone round a few times, so that the first lap's rules no longer apply and nothing waits for a lap.
    main.steps += 10 * cellCount(main);
    unlockAll();
    // It would be in the way of machines that others put there.
    state.night = null;
    for (let i = 0; i < (layout.stationParts ?? 0); i++) issue({ type: 'build-station-part' });
  }

  issue({ type: 'set-speed', sectionsPerMinute: layout.sectionsPerMinute });
  if (layout.night !== undefined) {
    if (layout.phase !== 'loop' || !canHangAt(layout.night)) throw new Error(`No night carriage can hang in bay ${layout.night}`);
    state.night = layout.night;
  }
  for (const run of layout.fast ?? []) {
    issue({ type: 'set-shaft', run, fast: true });
    state.shafts[run].fast = true;
  }
  for (const [strip, machines] of [[MAIN, layout.machines], [MOUNTAINS, layout.mountains ?? []]] as const) {
    for (const { kind, run, bay, pegs = '1'.repeat(PEGS), fitting, feels } of machines) {
      issue({ type: 'place', kind, strip, run, bay });
      issue({ type: 'set-pegs', machineId: state.nextId - 1, pegs: [...pegs].map((peg) => peg === '1') });
      if (fitting) issue({ type: 'fit', machineId: state.nextId - 1, id: fitting });
      if (feels) issue({ type: 'set-feeler', machineId: state.nextId - 1, feels });
    }
  }
  state.money = 0;
  return state;
}
