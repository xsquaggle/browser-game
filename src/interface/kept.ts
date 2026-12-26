/** What the interface remembers in this browser, apart from the saved game: settings, which notices were read, and lessons. */

export const DETAILS = ['auto', 'low', 'medium', 'high'] as const;
type Detail = (typeof DETAILS)[number];

export interface Kept {
  volumes: { master: number; music: number; effects: number; ambience: number };
  lessMotion: boolean;
  /** How much goes into the picture. `auto` leaves it to the game. */
  detail: Detail;
  /** Notices that this game has already had. */
  read: string[];
  /**
   * `off` once the player has had enough of the lessons, and what they have learned so far. Whoever has been through a
   * whole journey gets none, unless they `asked` for them.
   */
  lessons: { off: boolean; asked: boolean; done: string[] };
}

const KEY = 'stationary-express:interface';

export function defaults(): Kept {
  return {
    volumes: { master: 1, music: 1, effects: 1, ambience: 1 },
    lessMotion: matchMedia('(prefers-reduced-motion: reduce)').matches,
    detail: 'auto',
    read: [],
    lessons: { off: false, asked: false, done: [] },
  };
}

/** Whatever is missing or makes no sense is as it was at the beginning. */
export function recall(): Kept {
  const kept = defaults();
  try {
    const stored = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Kept>;
    for (const channel of Object.keys(kept.volumes) as (keyof Kept['volumes'])[]) {
      const volume = stored.volumes?.[channel];
      if (typeof volume === 'number' && volume >= 0 && volume <= 1) kept.volumes[channel] = volume;
    }
    if (typeof stored.lessMotion === 'boolean') kept.lessMotion = stored.lessMotion;
    if (stored.detail && DETAILS.includes(stored.detail)) kept.detail = stored.detail;
    if (Array.isArray(stored.read)) kept.read = stored.read.filter((id) => typeof id === 'string');
    kept.lessons.off = stored.lessons?.off === true;
    kept.lessons.asked = stored.lessons?.asked === true;
    if (Array.isArray(stored.lessons?.done)) kept.lessons.done = stored.lessons.done.filter((id) => typeof id === 'string');
  } catch {
    // Storage is switched off, or holds something else. The game goes on without it.
  }
  return kept;
}

export function keep(kept: Kept): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(kept));
  } catch {
    // As above.
  }
}
