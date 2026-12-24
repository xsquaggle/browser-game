/** Every sound that has been described, found by file name. */
import { manifest } from '../content/manifest.ts';
import type { Cue, MachineSound } from './sound.ts';

const soundFiles = import.meta.glob<MachineSound>('./sounds/*.sound.ts', { import: 'sound', eager: true });
const cueFiles = import.meta.glob<Cue>('./cues/*.cue.ts', { import: 'cue', eager: true });

function byName<T>(files: Record<string, T>, ending: string): ReadonlyMap<string, T> {
  return new Map(Object.entries(files).map(([path, value]) => [path.slice(path.lastIndexOf('/') + 1, -ending.length), value]));
}

export const cues = byName(cueFiles, '.cue.ts');

const sounds = byName(soundFiles, '.sound.ts');

/** Sounds by kind of machine. The manifest says which sound a kind has, and when it strikes. */
export const machineSounds: ReadonlyMap<string, MachineSound> = new Map([
  ...sounds,
  ...manifest.flatMap(({ id, sound: name, design }) => {
    const sound = typeof name === 'string' ? sounds.get(name) : undefined;
    if (!sound) return [];
    const strikeAt = design && 'strikeAt' in design ? design['strikeAt'] : undefined;
    return [[id, typeof strikeAt === 'number' ? { ...sound, strikeAt } : sound]] as const;
  }),
]);
