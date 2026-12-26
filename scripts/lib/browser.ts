import { chromium, firefox } from 'playwright-core';
import type { Browser, BrowserContext, Page } from 'playwright-core';

const ARGS = ['--use-gl=angle', '--use-angle=swiftshader-webgl', '--enable-unsafe-swiftshader'];

/**
 * Starts Chrome with software WebGL, so that it renders without a GPU. Uses
 * CHROME_PATH if it is set and otherwise the installed Chrome. Downloads nothing.
 *
 * With FIREFOX_PATH set, starts that Firefox instead. An ordinary one will do, but it has WebGL
 * only on a screen, so without one run the script inside `xvfb-run`.
 */
export function launchBrowser(): Promise<Browser> {
  const path = process.env['FIREFOX_PATH'];
  if (!path) return explain(chromium.launch({ ...whichChrome(), args: ARGS }));
  return firefox.launch({
    channel: 'moz-firefox',
    executablePath: path,
    headless: false,
    // Firefox distrusts software rendering, which is all there is on a machine without a GPU.
    firefoxUserPrefs: { 'webgl.force-enabled': true },
  });
}

/**
 * Opens a window that draws with the computer's own graphics card, to measure how fast that is. `free` does not wait for the
 * screen, so that a frame takes as long as it needs and no longer.
 */
export function launchOnGraphicsCard(free: boolean): Promise<Browser> {
  const path = process.env['FIREFOX_PATH'];
  if (path) return firefox.launch({ channel: 'moz-firefox', executablePath: path, headless: false, firefoxUserPrefs: free ? { 'layout.frame_rate': 0 } : {} });
  const args = ['--mute-audio', '--force_high_performance_gpu', ...(free ? ['--disable-gpu-vsync', '--disable-frame-rate-limit'] : [])];
  return explain(chromium.launch({ ...whichChrome(), headless: false, args }));
}

/** Chrome with software WebGL and a profile folder, so that what sites store survives closing the browser. */
export function launchChromeProfile(folder: string): Promise<BrowserContext> {
  return explain(chromium.launchPersistentContext(folder, { ...whichChrome(), args: ARGS }));
}

function whichChrome(): { executablePath: string } | { channel: string } {
  const path = process.env['CHROME_PATH'];
  return path ? { executablePath: path } : { channel: 'chrome' };
}

async function explain<T>(launching: Promise<T>): Promise<T> {
  try {
    return await launching;
  } catch (error) {
    const path = process.env['CHROME_PATH'];
    const hint = path ? `CHROME_PATH is ${path}.` : 'Install Chrome or set CHROME_PATH.';
    throw new Error(`Could not start Chrome. ${hint}`, { cause: error });
  }
}

/** Collects everything the page complains about. An empty list means a clean run. */
export function collectProblems(page: Page): string[] {
  const problems: string[] = [];
  page.on('pageerror', (error) => problems.push(`uncaught: ${error.message}`));
  page.on('console', (message) => {
    const text = message.text();
    // Our own readback of the canvas makes Chrome print this. It is not a fault.
    if (text.includes('GPU stall due to ReadPixels')) return;
    // Now and then the driver that renders without a GPU splits a pass with many uploads in two, and says so. The picture is the same.
    if (text.includes('Running out of reserved outsideRenderPass queueSerial')) return;
    if (message.type() === 'error' || message.type() === 'warning') problems.push(`${message.type()}: ${text}`);
  });
  page.on('requestfailed', (request) => problems.push(`request failed: ${request.url()}`));
  page.on('response', (response) => {
    if (response.status() >= 400) problems.push(`HTTP ${response.status()}: ${response.url()}`);
  });
  return problems;
}
