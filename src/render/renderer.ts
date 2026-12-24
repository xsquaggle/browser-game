import { PCFShadowMap, WebGLRenderer } from 'three';

/** Above this, extra pixels cost more than they show. */
const MAX_PIXEL_RATIO = 2;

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

/** Matches the drawing buffer to the canvas's size on the page. True if it changed. */
export function fitToCanvas(renderer: WebGLRenderer): boolean {
  const canvas = renderer.domElement;
  const ratio = Math.min(window.devicePixelRatio, MAX_PIXEL_RATIO);
  const width = Math.max(1, Math.floor(canvas.clientWidth * ratio));
  const height = Math.max(1, Math.floor(canvas.clientHeight * ratio));
  if (canvas.width === width && canvas.height === height) return false;
  renderer.setSize(width, height, false);
  return true;
}
