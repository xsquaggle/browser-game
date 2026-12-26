/** What can be done about the one part that a machine carries, as options to compare. */
import type { Command, DeepReadonly, Feel, Machine, fittingsFor } from '../sim/index.ts';
import type { Option } from './forecast.ts';

/** The option of carrying nothing any more. */
export const TAKEN_OFF = 'off';

/** One id for a fitting, or for a fitting with a setting. */
export const optionId = (id: string, feel?: Feel): string => (feel ? `${id} ${feel}` : id);

/** The fitting that an option is about. */
export const partOf = (option: string): string => option.split(' ')[0]!;

/** Everything that can be done about it: each part with every setting it has, or none. */
export function optionsOf({ id: machineId, fitting }: DeepReadonly<Machine>, fittings: ReturnType<typeof fittingsFor>): Option[] {
  const off: Option[] = fitting === null ? [] : [{ id: TAKEN_OFF, commands: [{ type: 'fit', machineId, id: null }] }];
  return [...off, ...fittings.flatMap(({ id, feels }): Option[] => {
    const fit: Command = { type: 'fit', machineId, id };
    if (feels.length === 0) return [{ id: optionId(id), commands: [fit] }];
    return feels.map((feel) => ({ id: optionId(id, feel), commands: [fit, { type: 'set-feeler', machineId, feels: feel }] }));
  })];
}
