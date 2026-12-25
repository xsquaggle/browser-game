import type { ReadonlyState, SimEvent } from '../sim/index.ts';
import { Bank } from './engine/bank.ts';
import type { Rolling } from './journey.ts';
import type { Channel } from './places.ts';
import { Soundscape } from './soundscape.ts';

export type { Rolling };

/** Where the player listens from, on this frame. */
export interface Listener {
  /** How far the frame lies between the last tick (0) and the next (1). */
  alpha: number;
  /** 0 in the shed, 1 inside the carriage. */
  inside: number;
  /** Camera position in metres, and the direction to its right. */
  position: { x: number; y: number; z: number };
  right: { x: number; y: number; z: number };
  /** 0 under a roof, 1 under the sky. Only the last scene leaves the shed. */
  outdoors?: number;
  /** The belt stands in the picture although the rules go on, as in the scene of the splice. Then only cues are heard. */
  still?: boolean;
  /** What rolls by itself in the last scene. Leaving it out while it still moves means that the scene was skipped. */
  rolling?: Rolling | undefined;
}

/** A note of the melody, for whatever moves with the tune. */
export interface TuneNote {
  /** From 0 for the lowest note of the melody to 1 for the highest. */
  height: number;
  secondsAgo: number;
}

export interface GameAudio {
  /** Called once per frame with the current state and what happened since the last frame. */
  update(state: ReadonlyState, events: readonly SimEvent[], listener: Listener): void;
  /** For sounds that the interface makes. The names are the files in `cues/`. */
  playCue(name: string): void;
  setVolume(channel: Channel | 'master', volume: number): void;
  /**
   * The note of the melody that sounded last. Null while there is none: before the player's first
   * click, while the belt stands, and in the part of the tune that belongs to the machines alone.
   */
  tune(): TuneNote | null;
}

/** After this many milliseconds without a frame the game counts as paused. */
const PAUSED_AFTER = 250;

/**
 * Browsers allow sound only after the player's first click or key press. Until then
 * every call is quietly ignored, apart from the volumes, which are remembered. The sounds
 * load before that, because that first press is on the crank and has to be heard.
 */
export function createAudio(): GameAudio {
  const volumes = new Map<Channel | 'master', number>();
  let soundscape: Soundscape | null = null;
  let context: AudioContext | null = null;
  let lastUpdate = 0;
  let paused = false;

  // This context never plays. It is there because decoding needs one, and a real one may not exist yet.
  const bank = new Bank(new OfflineAudioContext(1, 1, 48_000));
  void bank.load().then(() => {
    for (const problem of bank.problems) console.error(`Sound: ${problem}`);
  });

  const begin = () => {
    for (const type of ['pointerdown', 'keydown'] as const) window.removeEventListener(type, begin, true);
    context = new AudioContext({ latencyHint: 'interactive' });
    soundscape = new Soundscape(context, bank);
    for (const [channel, volume] of volumes) soundscape.setVolume(channel, volume);

    document.addEventListener('visibilitychange', () => {
      // A hidden tab gets no frames, so nothing would steer the sound.
      void (document.hidden ? context?.suspend() : context?.resume());
    });
    setInterval(() => {
      if (paused || performance.now() - lastUpdate < PAUSED_AFTER) return;
      paused = true;
      soundscape?.mixer.setWorld(0);
    }, 100);
  };
  for (const type of ['pointerdown', 'keydown'] as const) window.addEventListener(type, begin, true);

  return {
    update(state, events, listener) {
      lastUpdate = performance.now();
      if (paused) {
        paused = false;
        soundscape?.mixer.setWorld(1);
      }
      soundscape?.hear(state, events, listener);
    },
    playCue(name) {
      soundscape?.playCue(name);
    },
    setVolume(channel, volume) {
      volumes.set(channel, volume);
      soundscape?.setVolume(channel, volume);
    },
    tune: () => soundscape?.tune ?? null,
  };
}
