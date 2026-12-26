/**
 * The station as the train sees it, in the six parts in which it is built, like the model in
 * src/models/parts/station.ts. What is missing is one pale shape with a dashed outline.
 */
import { h } from './dom.ts';
import { drawShapes } from './icon.ts';
import type { Icon } from './icon.ts';
import { bar, box, disc, shape } from './icons/shapes.ts';

const BOX = '0 0 152 96';

interface Part {
  /** From back to front, which is not the order in which they are built. */
  depth: number;
  shapes: Icon;
  outline: string;
}

/** An opening with a round head. */
const arch = (x: number, y: number, width: number, height: number): string =>
  `M${x} ${y + height}V${y + width / 2}a${width / 2} ${width / 2} 0 0 1 ${width} 0V${y + height}Z`;

const STRIPES = 9;
const stripe = 98 / STRIPES;
/** One stripe of the awning, wider at the front, with a round end that hangs down. */
const awningStripe = (i: number): string => {
  const [left, right] = [27 + i * stripe, 27 + (i + 1) * stripe];
  const back = (x: number) => 76 + (x - 76) * 0.86;
  return `M${back(left)} 47H${back(right)}L${right} 58V60a${stripe / 2} ${stripe / 2.6} 0 0 1 ${-stripe} 0V58Z`;
};
const stripes = (odd: number) => Array.from({ length: STRIPES }, (_, i) => (i % 2 === odd ? awningStripe(i) : '')).join('');

/** In the order in which they are built, as in `labels.stationParts`. */
const PARTS: readonly Part[] = [
  {
    depth: 4,
    shapes: [['timber', box(3, 84, 146, 9)], ['paper-dark', box(1, 79, 150, 6)], ['wheat', box(1, 79, 150, 2)]],
    outline: 'M1 79H151V85H149V93H3V85H1Z',
  },
  {
    depth: 5,
    shapes: [
      ['bottle', box(5, 52, 3.4, 27) + box(29, 52, 3.4, 27) + disc(6.7, 51, 2.6) + disc(30.7, 51, 2.6) + box(4, 56, 29.4, 13)],
      ['paper', box(7, 58.4, 23.4, 8.2)],
      ['navy', box(10, 61.2, 17.4, 2.6)],
    ],
    outline: 'M5 79V69H4V56H5V49H8.4V56H29V49H32.4V56H33.4V69H32.4V79H29V69H8.4V79Z',
  },
  {
    depth: 0,
    shapes: [
      ['lilac-light', box(38, 46, 76, 33)],
      ['bottle', box(36, 74, 80, 5) + arch(69, 60, 14, 19)],
      ['timber', arch(46, 59, 13, 14) + arch(93, 59, 13, 14)],
      ['navy', arch(48, 61, 9, 11) + arch(95, 61, 9, 11)],
    ],
    outline: 'M38 46H114V74H116V79H36V74H38Z',
  },
  {
    depth: 1,
    shapes: [
      ['timber', box(46, 17, 8, 14) + box(98, 17, 8, 14)],
      ['paper-dark', box(44.5, 14.5, 11, 3.6) + box(96.5, 14.5, 11, 3.6)],
      ['vermilion', shape([28, 47], [43, 26], [109, 26], [124, 47])],
      ['bottle', box(28, 45, 96, 3.6)],
    ],
    outline: 'M28 48.6V47L43 26H46V14.5H54V26H98V14.5H106V26H109L124 47V48.6Z',
  },
  {
    depth: 3,
    shapes: [['bottle', box(31, 58, 3.6, 21) + box(117.4, 58, 3.6, 21)], ['wheat', stripes(0)], ['paper', stripes(1)]],
    outline: 'M33.9 47H118.1L125 58V62H121V79H117.4V63H34.6V79H31V62H27V58Z',
  },
  {
    depth: 2,
    shapes: [
      ['lilac-light', box(64, 13, 24, 25)],
      ['vermilion', shape([58, 15], [76, 2], [94, 15])],
      ['bottle', disc(76, 26, 9.4)],
      ['paper', disc(76, 26, 7.4)],
      // Five to twelve, like every clock at this station.
      ['navy', bar(76, 27, 76, 21.4, 1.8) + bar(76.4, 27, 73, 20.2, 1.5)],
    ],
    outline: 'M58 15L76 2L94 15H88V38H64V15Z',
  },
];

const fromBack = PARTS.map((part, i) => ({ ...part, i })).sort((a, b) => a.depth - b.depth);

/** The station with its first `built` parts in colour. The next one to come is marked. */
export function drawStation(built: number): HTMLElement {
  const layers = fromBack.filter(({ i }) => i <= built).map(({ shapes, outline, i }) => {
    return i < built ? drawShapes(shapes, i === built - 1 ? 'latest-part' : '', BOX) : drawOutlines('next-part', outline);
  });
  // The second time only fills, which leaves the line around all of them and none between them.
  const missing = PARTS.slice(built).map(({ outline }) => outline).join('');
  return h('span', 'station-picture', missing && drawOutlines('missing-parts', missing, missing), ...layers);
}

/** Outlines whose ink and line the style sheet decides. */
function drawOutlines(className: string, ...outlines: string[]): SVGSVGElement {
  const drawn = drawShapes(outlines.map((outline) => ['lilac-light', outline]), className, BOX);
  for (const path of drawn.children) path.removeAttribute('style');
  return drawn;
}
