/**
 * Every colour in the world. A model never holds a colour: it names an ink, and the
 * material decides which of the ink's plates to print, by light and by place.
 *
 * Shade is always a change of hue as well as value: greens go to teal, warm inks go to
 * plum, and white goes to lilac.
 */
export interface Ink {
  /** On the sunlit stage: facing the sun, body colour, shade. */
  readonly day: readonly [light: string, body: string, shade: string];
  /** Everywhere else: under a lamp, body, shade, and the moonlight on the return run. */
  readonly night: readonly [lamp: string, body: string, shade: string, moon: string];
}

/** An ink that light does not change. */
const flat = (hex: string): Ink => ({ day: [hex, hex, hex], night: [hex, hex, hex, hex] });

export const inks = {
  // Paper: bare land, wool, walls, snow.
  paper: { day: ['#fff4da', '#f1dcb4', '#a79cc9'], night: ['#ffeabf', '#6f82c6', '#37478d', '#c3d4fa'] },
  /** Paper that must not sink into the night: the cloud of the Weather Loft. */
  cloud: { day: ['#fff4da', '#f1dcb4', '#a79cc9'], night: ['#fff0cf', '#b9c8f2', '#7285cb', '#dce6ff'] },
  /** Old wrapping paper: the bare hills on the second-hand mountain strip. */
  kraft: { day: ['#d9ab74', '#b98352', '#7a4a55'], night: ['#dcae78', '#83708c', '#4d3f78', '#c4aaa2'] },
  // Land.
  lime: { day: ['#cfe06a', '#a3c94c', '#3f8f5c'], night: ['#d9e272', '#35827a', '#174668', '#62aca0'] },
  meadow: { day: ['#97cb52', '#5fae4e', '#23745a'], night: ['#a3cf58', '#256b70', '#113a5e', '#3f9490'] },
  pine: { day: ['#3f9d62', '#1f7a56', '#14474f'], night: ['#4da364', '#165a68', '#0c2f54', '#267e82'] },
  wheat: { day: ['#ffd968', '#f5b83d', '#b8684a'], night: ['#ffd969', '#8b7590', '#453c77', '#cdb596'] },
  rust: { day: ['#f59a45', '#dc6a2c', '#87304a'], night: ['#f79f4c', '#934860', '#46265c', '#cc7c68'] },
  lilac: { day: ['#cdbdec', '#a194d8', '#6a66b4'], night: ['#d8c6e4', '#5a60b6', '#2c3787', '#a4abee'] },
  // Works.
  vermilion: { day: ['#ff6f42', '#e2402b', '#8c1f42'], night: ['#ff7a48', '#b03150', '#5a1c4d', '#dc5650'] },
  brass: { day: ['#ffdc7a', '#eda52f', '#9c5230'], night: ['#ffdf84', '#b57f50', '#5e4169', '#dcb270'] },
  bottle: { day: ['#4b9a8f', '#22646a', '#123a55'], night: ['#5ea595', '#1f5a73', '#0f3159', '#4392a0'] },
  /** No lamp finds it: under one it keeps its night body. It is the inside of things, and the plate behind the pegs. */
  navy: { day: ['#3a5b8c', '#1d3768', '#0f1f48'], night: ['#13285c', '#13285c', '#0a1840', '#274684'] },
  /** The night carriage and nothing else. Two steps lighter than the hall, or it would sink into it. */
  midnight: { day: ['#5b86d6', '#2f5ab0', '#1d3a80'], night: ['#5f8ade', '#2d4fa6', '#1b2f78', '#4f78cc'] },
  timber: { day: ['#e08a55', '#b9583f', '#6b2a45'], night: ['#e2915c', '#663c5f', '#33224f', '#ab6c68'] },
  plum: { day: ['#95506a', '#64304f', '#361b41'], night: ['#a35c6e', '#432c5e', '#241745', '#77538d'] },
  // Skin.
  fair: { day: ['#ffd9b4', '#eeb08a', '#a5647c'], night: ['#ffdcb6', '#8f7296', '#4d3f78', '#d9c0cc'] },
  tan: { day: ['#dba06c', '#b87448', '#6d3a54'], night: ['#dfa672', '#70557a', '#3a2c60', '#b79099'] },
  umber: { day: ['#a06a4a', '#744231', '#3d2140'], night: ['#a77252', '#4a3560', '#271c4a', '#81637c'] },
  // Light that is on by day and by night.
  glow: { day: ['#fff0b0', '#ffe08a', '#ffd062'], night: ['#fff0b0', '#ffe08a', '#ffd062', '#ffe08a'] },
  /** A work lamp that is off. It turns into glow while its machine works. */
  bulb: { day: ['#c9d4d2', '#8fa6ad', '#3a4a74'], night: ['#c9d4d2', '#4a6392', '#243a70', '#7f9ac6'] },
  /** The glass of a lamp in the carriage while it is out. It turns into glow, too. */
  globe: { day: ['#fff4da', '#d8cfd6', '#a99ccd'], night: ['#ffeabf', '#6f82c6', '#37478d', '#c3d4fa'] },
  /** Window glass, dark and lit. By day both show the sky. */
  pane: { day: ['#7fc0cf', '#3f86a8', '#2a4f86'], night: ['#6fa9bd', '#274a86', '#162c62', '#5f8dc0'] },
  litPane: { day: ['#7fc0cf', '#3f86a8', '#2a4f86'], night: ['#ffd062', '#ffc24a', '#f2a63a', '#ffd062'] },
  /** Marks the player must read at any distance, such as pegs. Nearly the same everywhere. */
  signal: { day: ['#fff8e6', '#ffeecb', '#c9b8d0'], night: ['#fff8e6', '#ffeac4', '#a79ac8', '#fff1d6'] },
  /** The shed itself. Quiet and dark, so that everything in it stands out. */
  dusk: { day: ['#4a72b0', '#34589a', '#1f3a78'], night: ['#4a6cae', '#1f3c7e', '#152b64', '#33559c'] },
  // The painted sky.
  skyHigh: flat('#4fa9c9'),
  skyMid: flat('#8ccbcb'),
  skyLow: flat('#dbe5ba'),
  skyWarm: flat('#ffdf9e'),
  skyEdge: flat('#fcb878'),
  // The noon cloth, and what is painted on it.
  noonHigh: flat('#2f97cf'),
  noonMid: flat('#5bbddb'),
  noonLow: flat('#8fd6da'),
  noonWarm: flat('#bfe7d2'),
  noonEdge: flat('#e9f3c8'),
  skyCloud: flat('#fff4da'),
  skyCloudShade: flat('#b9c8f2'),
  // The evening cloth. Its stars are skyCloud.
  eveHigh: flat('#2b3f86'),
  eveMid: flat('#7450a0'),
  // The pink is lighter than the red of the carriages. The palest is rose: yellow is brass and the sun, and apricot
  // is the morning.
  eveLow: flat('#f08ca8'),
  eveWarm: flat('#ff9a5a'),
  eveEdge: flat('#ffc3bb'),
  eveCloud: flat('#7a3f7c'),
  eveCloudLit: flat('#ffe08a'),
} as const satisfies Record<string, Ink>;

export type InkName = keyof typeof inks;

export const INK_NAMES = Object.keys(inks) as InkName[];

/** Two stand-in inks that each copy of a model fills with its own choice. */
export const LIVERY = { liveryA: 254, liveryB: 255 } as const;
export type LiveryName = keyof typeof LIVERY;

const numbers = new Map(INK_NAMES.map((name, i) => [name, i]));

/** The number a vertex stores for an ink. */
export function inkNumber(name: InkName | LiveryName): number {
  return name in LIVERY ? LIVERY[name as LiveryName] : numbers.get(name as InkName)!;
}

/** Rows of the palette texture. The shader uses the same order. */
export const PLATES = ['light', 'body', 'shade', 'lamp', 'nightBody', 'nightShade', 'moon'] as const;

/** All plates of one ink as hex, in the order of PLATES. */
export function platesOf(name: InkName): string[] {
  return [...inks[name].day, ...inks[name].night];
}

export function parse(hex: string): [r: number, g: number, b: number] {
  const n = Number.parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
