/** node studies/palette.ts — writes docs/art/palette.svg from the inks. Run it after changing one. */
import { writeFile } from 'node:fs/promises';
import { inks, parse, platesOf } from '../src/techart/style/inks.ts';
import type { InkName } from '../src/techart/style/inks.ts';

const groups: [string, InkName[]][] = [
  ['Land', ['paper', 'cloud', 'kraft', 'lime', 'meadow', 'pine', 'wheat', 'rust', 'lilac']],
  ['Works', ['vermilion', 'brass', 'bottle', 'navy', 'timber', 'plum', 'dusk', 'midnight']],
  ['People', ['fair', 'tan', 'umber']],
  ['Light and marks', ['glow', 'bulb', 'globe', 'pane', 'litPane', 'signal']],
  ['Painted sky', ['skyHigh', 'skyMid', 'skyLow', 'skyWarm', 'skyEdge']],
];
const left = 130, wide = 104, gap = 26, tall = 34;
const heads = ['Sun', 'Body', 'Shade', 'Lamp', 'Body', 'Shade', 'Moon'];
const at = (i: number) => left + i * wide + (i > 2 ? gap : 0);
const text = (x: number, y: number, content: string, fill = '#fff4da', more = '') => `<text x="${x}" y="${y}" fill="${fill}" ${more}>${content}</text>`;
const body: string[] = [];
let y = 64;
body.push(text(at(0), 26, 'Day: on the stage', undefined, 'font-weight="700"'), text(at(3), 26, 'Night: everywhere else', undefined, 'font-weight="700"'));
heads.forEach((head, i) => body.push(text(at(i), 48, head)));
for (const [title, names] of groups) {
  body.push(text(16, y + 10, title, '#eda52f', 'font-weight="700"'));
  y += 20;
  for (const name of names) {
    body.push(text(16, y + 22, name));
    const plates = platesOf(name);
    const flat = new Set(plates).size === 1;
    (flat ? plates.slice(0, 1) : plates).forEach((hex, i) => {
      const [r, g, b] = parse(hex);
      const mark = r * 0.3 + g * 0.59 + b * 0.11 > 125 ? '#0f1f48' : '#fff4da';
      body.push(`<rect x="${at(i)}" y="${y}" width="${flat ? wide * 7 + gap : wide}" height="${tall}" fill="${hex}"/>`, text(at(i) + 10, y + 22, hex.slice(1), mark, 'font-family="monospace"'));
    });
    y += tall;
  }
  y += 16;
}
const width = at(6) + wide + 16;
await writeFile(new URL('../docs/art/palette.svg', import.meta.url), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${y}" width="${width}" height="${y}" font-family="Jost, Futura, sans-serif" font-size="14"><rect width="100%" height="100%" fill="#0b1a44"/>${body.join('\n')}</svg>\n`);
if (Object.keys(inks).length !== groups.flatMap(([, names]) => names).length) console.log('An ink is missing from the sheet.');
