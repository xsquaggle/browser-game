import { PCFShadowMap, WebGLRenderer } from 'three';

/** Throws when the browser cannot provide WebGL2. The caller tells the player. */
export function createRenderer(canvas: HTMLCanvasElement): WebGLRenderer {
  const renderer = new WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'high-performance',
  });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  return renderer;
}

/**
 * Matches the drawing buffer to the canvas's size on the page, with at most `pixelRatio` pixels
 * drawn for each one there. True if it changed.
 */
export function fitToCanvas(renderer: WebGLRenderer, pixelRatio: number): boolean {
  const canvas = renderer.domElement;
  const ratio = Math.min(window.devicePixelRatio, pixelRatio);
  const width = Math.max(1, Math.floor(canvas.clientWidth * ratio));
  const height = Math.max(1, Math.floor(canvas.clientHeight * ratio));
  if (canvas.width === width && canvas.height === height) return false;
  renderer.setSize(width, height, false);
  return true;
}
