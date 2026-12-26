/**
 * node studies/shoot.ts --review <model> [model...]                 a review sheet per model, in screenshots/
 * PAGE=pairs.html node studies/shoot.ts <out folder> <view> [view...]    scenes from pairs.ts, to try them out
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { createServer } from 'vite';
import { collectProblems, launchBrowser } from '../scripts/lib/browser.ts';
import { ROOT } from '../scripts/lib/paths.ts';

const review = process.argv[2] === '--review';
const [out = 'screenshots', ...views] = review ? ['screenshots', ...process.argv.slice(3)] : process.argv.slice(2);
const size = process.env['SIZE'] ?? '1920x1080';
const page_ = process.env['PAGE'] ?? 'review.html';
await mkdir(out, { recursive: true });
const server = await createServer({ root: ROOT, logLevel: 'error', server: { port: 0, host: '127.0.0.1', hmr: false } });
await server.listen();
const browser = await launchBrowser();
try {
  const [width, height] = size.split('x').map(Number) as [number, number];
  const page = await browser.newPage({ viewport: { width, height } });
  const problems = collectProblems(page);
  await page.goto(`${server.resolvedUrls!.local[0]}studies/${page_}?size=${size}${process.env['QUERY'] ?? ''}&view=${views[0]!.split(/[:=]/)[0]}`);
  await page.waitForFunction(() => (window as never as { ready: boolean }).ready, null, { timeout: 90_000 }).catch(() => console.log('not ready'));
  for (const view of views) {
    const [full, json] = view.split('=');
    const [name, tag] = full!.split(':');
    const got = await page.evaluate(([n, change]) => {
      const info = (window as never as { shoot(n: string, c: object): object }).shoot(n!, JSON.parse(change ?? '{}'));
      return { info, url: document.querySelector('canvas')!.toDataURL('image/png') };
    }, [name, json]).catch((e: Error) => { console.log(e.message.slice(0, 600)); return null; });
    if (!got) continue;
    await writeFile(join(out, `${review ? 'review-' : ''}${tag ?? name}.png`), Buffer.from(got.url.split(',')[1]!, 'base64'));
    console.log(tag ?? name, JSON.stringify(got.info));
  }
  for (const p of new Set(problems)) console.log('PROBLEM', p.slice(0, 1500));
} finally { await browser.close(); await server.close(); }
