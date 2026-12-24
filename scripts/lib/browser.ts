import { chromium } from 'playwright-core';
import type { Browser, Page } from 'playwright-core';

/**
 * Starts Chrome with software WebGL, so that it renders without a GPU. Uses
 * CHROME_PATH if it is set and otherwise the installed Chrome. Downloads nothing.
 */
export async function launchChrome(): Promise<Browser> {
  const path = process.env['CHROME_PATH'];
  try {
    return await chromium.launch({
      ...(path ? { executablePath: path } : { channel: 'chrome' }),
      args: ['--use-gl=angle', '--use-angle=swiftshader-webgl', '--enable-unsafe-swiftshader'],
    });
  } catch (error) {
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
    if (message.type() === 'error' || message.type() === 'warning') problems.push(`${message.type()}: ${text}`);
  });
  page.on('requestfailed', (request) => problems.push(`request failed: ${request.url()}`));
  page.on('response', (response) => {
    if (response.status() >= 400) problems.push(`HTTP ${response.status()}: ${response.url()}`);
  });
  return problems;
}
