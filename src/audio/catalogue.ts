/** Every sound that has been described, found by file name. */
import { manifest } from '../content/manifest.ts';
import type { Cue, FittingSound, MachineSound } from './sound.ts';

const soundFiles = import.meta.glob<MachineSound | FittingSound>('./sounds/*.sound.ts', { import: 'sound', eager: true });
const cueFiles = import.meta.glob<Cue>('./cues/*.cue.ts', { import: 'cue', eager: true });

function byName<T>(files: Record<string, T>, ending: string): ReadonlyMap<string, T> {
  return new Map(Object.entries(files).map(([path, value]) => [path.slice(path.lastIndexOf('/') + 1, -ending.length), value]));
}

export const cues = byName(cueFiles, '.cue.ts');

const sounds = byName(soundFiles, '.sound.ts');

/** The sound that the manifest names for each entry of a kind, if the file exists. */
function soundsOf<T>(wanted: string): (readonly [id: string, sound: T, design: object | null])[] {
  return manifest.flatMap(({ id, kind, sound: name, design }) => {
    const sound = kind === wanted && typeof name === 'string' ? sounds.get(name) : undefined;
    return sound ? [[id, sound as T, design] as const] : [];
  });
}

/** Sounds by kind of machine. The manifest says when each strikes. */
export const machineSounds: ReadonlyMap<string, MachineSound> = new Map(
  soundsOf<MachineSound>('machine').map(([id, sound, design]) => {
    const strikeAt = design && 'strikeAt' in design ? design['strikeAt'] : undefined;
    return [id, typeof strikeAt === 'number' ? { ...sound, strikeAt } : sound];
  }),
);

/** Sounds of what a machine can carry, by id. The manifest says how far ahead each works. */
export const fittingSounds: ReadonlyMap<string, FittingSound> = new Map(
  soundsOf<FittingSound>('fitting').map(([id, sound, design]) => {
    const ahead = design && 'shovesAhead' in design ? design['shovesAhead'] : undefined;
    return [id, typeof ahead === 'number' ? { ...sound, cellsAhead: ahead } : sound];
  }),
);
