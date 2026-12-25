import type { Object3D } from 'three';
import { HOUSE } from '../render/index.ts';
import type { View } from '../render/index.ts';

/** What one rendered frame contains, measured from its pixels. */
export interface FrameReport {
  /** Distinct colors in the frame. A blank canvas has one. */
  colors: number;
  /** Share of the frame, 0 to 1, that the content covers. Neither the floor, its shadows nor the empty shed count. */
  coverage: number;
  /** True if the content runs into the edge of the frame. */
  touchesEdge: boolean;
  /** The frame shrunk to a grid of [r, g, b] cells, to compare with a saved image. */
  thumbnail: { width: number; height: number; cells: [r: number, g: number, b: number][] };
  drawCalls: number;
  triangles: number;
}

const THUMBNAIL = { width: 32, height: 18 };

/** Reads the frame the view shows, then leaves the same frame on screen. */
export function inspectFrame(view: View): FrameReport {
  const { content, backdrop } = view.stage;
  const hasBackdrop = backdrop.visible;
  // The outline of the content is measured without the backdrop, so that shadows
  // falling on the ground do not count as content.
  backdrop.visible = false;
  view.redraw();
  const outline = readPixels(view).data;
  const subject = subjectOf(content);
  for (const thing of subject) thing.visible = false;
  view.redraw();
  const empty = readPixels(view).data;
  backdrop.visible = hasBackdrop;
  for (const thing of subject) thing.visible = true;
  view.redraw();
  const frame = readPixels(view);
  // Three.js resets these counts on each render, so this is the full frame alone.
  const { calls, triangles } = view.renderer.info.render;

  const { width, height, data } = frame;
  const colors = new Set<number>();
  let changed = 0;
  let touchesEdge = false;
  for (let i = 0; i < data.length; i += 4) {
    colors.add((data[i]! << 16) | (data[i + 1]! << 8) | data[i + 2]!);
    if (difference(outline, empty, i) <= 6) continue;
    changed += 1;
    // Whatever the floor hides looks different once the floor is there, and is not cut off.
    if (difference(outline, data, i) > 6) continue;
    const x = (i / 4) % width;
    const y = Math.floor(i / 4 / width);
    if (x === 0 || y === 0 || x === width - 1 || y === height - 1) touchesEdge = true;
  }

  return {
    colors: colors.size,
    coverage: changed / (width * height),
    touchesEdge,
    thumbnail: shrink(frame),
    drawCalls: calls,
    triangles,
  };
}

/** All that is drawn, without the building around it. On the turntable the building itself may be the subject. */
function subjectOf(content: Object3D): Object3D[] {
  const shown = content.children.filter(({ visible }) => visible);
  const works = shown.filter(({ name }) => !HOUSE.includes(name));
  return works.length > 0 ? works : shown;
}

/** Shrinks a saved image of the canvas in the same way, so that the two can be compared. */
export async function thumbnailOfPng(base64: string): Promise<FrameReport['thumbnail']> {
  const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
  const bitmap = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
  const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
  const context = canvas.getContext('2d');
  if (!context) throw new Error('No 2D canvas');
  context.drawImage(bitmap, 0, 0);
  return shrink(context.getImageData(0, 0, bitmap.width, bitmap.height));
}

interface Pixels {
  width: number;
  height: number;
  data: Uint8Array | Uint8ClampedArray;
}

/** Must run in the same task as the render. The browser clears the buffer after that. */
function readPixels(view: View): Pixels {
  const gl = view.renderer.getContext();
  const { drawingBufferWidth: width, drawingBufferHeight: height } = gl;
  const flipped = new Uint8Array(width * height * 4);
  gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, flipped);
  // WebGL's first row is the bottom one.
  const data = new Uint8Array(flipped.length);
  for (let y = 0; y < height; y++) {
    data.set(flipped.subarray(y * width * 4, (y + 1) * width * 4), (height - 1 - y) * width * 4);
  }
  return { width, height, data };
}

function difference(a: Pixels['data'], b: Pixels['data'], i: number): number {
  return Math.max(
    Math.abs(a[i]! - b[i]!),
    Math.abs(a[i + 1]! - b[i + 1]!),
    Math.abs(a[i + 2]! - b[i + 2]!),
  );
}

function shrink({ width, height, data }: Pixels): FrameReport['thumbnail'] {
  const cells: [number, number, number][] = [];
  for (let row = 0; row < THUMBNAIL.height; row++) {
    for (let column = 0; column < THUMBNAIL.width; column++) {
      const x0 = Math.floor((column * width) / THUMBNAIL.width);
      const x1 = Math.floor(((column + 1) * width) / THUMBNAIL.width);
      const y0 = Math.floor((row * height) / THUMBNAIL.height);
      const y1 = Math.floor(((row + 1) * height) / THUMBNAIL.height);
      const sum: [number, number, number] = [0, 0, 0];
      for (let y = y0; y < y1; y++) {
        for (let x = x0; x < x1; x++) {
          const i = (y * width + x) * 4;
          sum[0] += data[i]!;
          sum[1] += data[i + 1]!;
          sum[2] += data[i + 2]!;
        }
      }
      const count = (x1 - x0) * (y1 - y0);
      cells.push([sum[0] / count, sum[1] / count, sum[2] / count]);
    }
  }
  return { ...THUMBNAIL, cells };
}
