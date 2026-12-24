/**
 * Checks the production build in dist/ the way a stranger's host would serve it:
 * as plain files under a sub-path. Run `npm run build` first.
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { extname, join } from 'node:path';
import { collectProblems, launchBrowser } from './lib/browser.ts';
import { ROOT } from './lib/paths.ts';

const DIST = join(ROOT, 'dist');
const SUB_PATH = '/some/sub/path/';
const TYPES: Readonly<Record<string, string>> = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.woff2': 'font/woff2',
};
/** Text that only development code contains. */
const DEV_MARKERS = ['testInterface', 'inspectFrame', 'advanceTicks'];

if (!existsSync(join(DIST, 'index.html'))) throw new Error('There is no dist/. Run `npm run build` first.');
const failures: string[] = [];

const files = readdirSync(DIST, { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile())
  .map((entry) => join(entry.parentPath, entry.name));
for (const file of files) {
  if (!/\.(js|html|css)$/.test(file)) continue;
  const text = readFileSync(file, 'utf8');
  for (const marker of DEV_MARKERS) {
    if (text.includes(marker)) failures.push(`${file} contains development code ("${marker}")`);
  }
}

const served = new Set(files);
const server = createServer((request, response) => {
  const path = new URL(request.url ?? '/', 'http://localhost').pathname;
  const file = join(DIST, path.slice(SUB_PATH.length) || 'index.html');
  if (!path.startsWith(SUB_PATH) || !served.has(file)) {
    response.writeHead(404).end();
    return;
  }
  response.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' });
  response.end(readFileSync(file));
});
await new Promise<void>((ready) => server.listen(0, '127.0.0.1', ready));

const browser = await launchBrowser();
try {
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
  const problems = collectProblems(page);
  await page.goto(`http://127.0.0.1:${(server.address() as AddressInfo).port}${SUB_PATH}`);
  await page.waitForTimeout(2_000);

  if (await page.evaluate(() => 'testInterface' in window)) failures.push('window.testInterface exists');

  // Without the test interface, the saved picture is all there is to judge by.
  const picture = (await page.locator('#scene').screenshot()).toString('base64');
  const colors = await page.evaluate(async (data) => {
    const bytes = Uint8Array.from(atob(data), (c) => c.charCodeAt(0));
    const bitmap = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
    const context = new OffscreenCanvas(bitmap.width, bitmap.height).getContext('2d')!;
    context.drawImage(bitmap, 0, 0);
    const pixels = new Uint32Array(context.getImageData(0, 0, bitmap.width, bitmap.height).data.buffer);
    return new Set(pixels).size;
  }, picture);
  if (colors < 50) failures.push(`the page looks blank, it has ${colors} colors`);
  failures.push(...problems.map((problem) => `page: ${problem}`));
  console.log(`Production build: ${files.length} files, runs under ${SUB_PATH}, ${colors} colors on screen.`);
} finally {
  await browser.close();
  server.close();
}

for (const failure of failures) console.error(`ERROR ${failure}`);
process.exitCode = failures.length > 0 ? 1 : 0;
