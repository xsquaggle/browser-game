const SVG = 'http://www.w3.org/2000/svg';
/** A ring at the edge of the paper, and three waves that run into the picture. On 38 by 24. */
const LINES = ['M17 12a9 9 0 1 0 18 0a9 9 0 1 0 -18 0', ...[5, 12, 19].map((y) => `M1 ${y}q2 -3.4 4 0t4 0t4 0${y === 12 ? '' : 't4 0'}`), 'M22.5 12h7'];

/** What a view gets the first time it is ever seen, on its ticket and on its postcard. */
export function drawPostmark(): SVGSVGElement {
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('viewBox', '0 0 38 24');
  svg.setAttribute('class', 'postmark');
  svg.setAttribute('aria-hidden', 'true');
  for (const d of LINES) {
    const line = document.createElementNS(SVG, 'path');
    line.setAttribute('d', d);
    svg.append(line);
  }
  return svg;
}
