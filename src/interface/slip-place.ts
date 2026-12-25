/** Where a slip of paper with somebody's words hangs, so that it points at them and covers no other paper. */

export interface Size {
  readonly width: number;
  readonly height: number;
}

export interface Rect extends Size {
  readonly left: number;
  readonly top: number;
}

/** A spot on the page. `visible` is false if it lies outside of the picture. */
export interface Spot {
  readonly x: number;
  readonly y: number;
  readonly visible: boolean;
}

export interface Place {
  readonly left: number;
  readonly top: number;
  /** The edge that the tail comes out of, and how far along that edge, in pixels. */
  readonly tail: 'bottom' | 'left' | 'right';
  readonly along: number;
}

/** Between the slip and whoever speaks, and between the slip and everything else. */
const GAP = 18;
const APART = 12;
/** The speaker is this far along a slip that hangs above them, as a share of its width. */
const ALONG = 0.3;
/** Somebody outside of the picture is heard from its edge, between these heights. */
const HEARD = { from: 0.24, to: 0.5 };

/** `papers` is what else lies on the picture. If there is room nowhere, the slip hangs above the speaker all the same. */
export function placeSlip(slip: Size, at: Spot, page: Size, papers: readonly Rect[]): Place {
  const right = page.width - slip.width - APART;
  if (!at.visible) {
    const isLeft = at.x < page.width / 2;
    const top = Math.max(page.height * HEARD.from, Math.min(page.height * HEARD.to, at.y - slip.height / 2));
    return { left: isLeft ? APART : right, top, tail: isLeft ? 'left' : 'right', along: slip.height / 2 };
  }
  const left = Math.max(APART, Math.min(right, at.x - slip.width * ALONG));
  const above: Place = { left, top: Math.max(APART, at.y - slip.height - GAP), tail: 'bottom', along: at.x - left };
  const beside = { top: at.y - slip.height / 2, along: slip.height / 2 };
  const places: Place[] = [
    above,
    { ...beside, left: at.x - slip.width - GAP, tail: 'right' },
    { ...beside, left: at.x + GAP, tail: 'left' },
  ];
  const isFree = ({ left, top }: Place) =>
    left >= APART && left <= right && top >= APART &&
    papers.every((paper) =>
      left + slip.width + APART <= paper.left || paper.left + paper.width + APART <= left ||
      top + slip.height + APART <= paper.top || paper.top + paper.height + APART <= top);
  return places.find(isFree) ?? above;
}
