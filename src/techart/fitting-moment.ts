/**
 * The moment a fitting is put on: it comes down on a hook, two brass nuts spin down, and the machine shakes
 * itself once. Everything that belongs to it follows from the seconds since the player bought the fitting.
 */
import type { Animation, PartPose } from './animation.ts';

/** In seconds. The sounds keep to the same times, see src/audio. */
export const FITTED = {
  /** The fitting hits the sill. */
  seated: 0.5,
  /** Each nut starts to spin down, and has bitten this much later. */
  nuts: [0.7, 0.95],
  bites: 0.2,
  /** The machine shakes itself, for this long. */
  shakes: 1.35,
  shaking: 0.45,
} as const;

/** Taking one off is the same backwards, only quicker: when the nuts come off, when it lifts, and when it is out of sight. */
export const TAKEN_OFF = { nuts: [0, 0.2], lifts: 0.45, gone: 0.95 } as const;

/** How far a nut waits in front of its bolt, and how many times it turns on the way. */
const NUT = { away: 0.55, turns: 3 };

const clamp = (t: number): number => Math.max(0, Math.min(1, t));

const nut = (i: 0 | 1) => (pose: PartPose, { sinceFitted }: { sinceFitted: number }): void => {
  const start = FITTED.nuts[i];
  const down = clamp((sinceFitted - start) / FITTED.bites);
  // It pops up on its way, just before it starts to turn.
  pose.scale.setScalar(clamp((sinceFitted - start + 0.12) / 0.08) + 1e-4);
  pose.position.y = NUT.away * (1 - down) ** 1.5;
  pose.rotation.y = -(1 - down) * NUT.turns * Math.PI * 2;
};

/** The two nuts from nutsAt(). Every fitting's animation includes them. */
export const nuts: Animation = { 'nut-0': nut(0), 'nut-1': nut(1) };

/** The second of FITTED that a fitting looks like, this many seconds after it was taken off. */
export function backwards(sinceTaken: number): number {
  const { nuts: [first, second], bites, seated } = FITTED;
  if (sinceTaken < TAKEN_OFF.nuts[1]) return second + bites * (1 - (sinceTaken - TAKEN_OFF.nuts[0]) / bites);
  if (sinceTaken < TAKEN_OFF.lifts) return Math.max(seated, first + bites * (1 - (sinceTaken - TAKEN_OFF.nuts[1]) / bites));
  return seated * (1 - clamp((sinceTaken - TAKEN_OFF.lifts) / (TAKEN_OFF.gone - TAKEN_OFF.lifts)));
}

/** How high over its place the fitting hangs, in metres. */
export const hangs = (sinceFitted: number): number => 6 * (1 - clamp(sinceFitted / FITTED.seated)) ** 1.6;
/** How high the hook is. It lets go when the fitting is seated, and leaves. */
export const hookHangs = (sinceFitted: number): number => hangs(sinceFitted) + 7 * clamp((sinceFitted - FITTED.seated - 0.1) / 0.45) ** 2;
/** Radians that the fitting swings on its hook. */
export const swings = (sinceFitted: number): number => 0.22 * Math.sin(sinceFitted * 11) * (1 - clamp(sinceFitted / FITTED.seated));

/** How far something soft has been pulled over what it covers: from 0 to 1 while the last of the way comes down. */
export const pulledOver = (sinceFitted: number): number => clamp((sinceFitted - FITTED.seated + 0.15) / 0.13);

/** How the machine takes it: it gives way when the fitting lands, and later shakes itself like a dog. In metres and radians. */
export function takesIt(sinceFitted: number): { up: number; tilt: number } {
  const landed = sinceFitted - FITTED.seated;
  const give = landed > 0 ? -0.09 * Math.exp(-landed * 16) * Math.cos(landed * 30) : 0;
  const t = (sinceFitted - FITTED.shakes) / FITTED.shaking;
  if (t <= 0 || t >= 1) return { up: give, tilt: 0 };
  return { up: give + 0.14 * Math.sin(t * Math.PI), tilt: 0.05 * Math.sin(t * Math.PI * 5) * (1 - t) };
}
