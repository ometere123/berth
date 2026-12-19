import { chromium } from 'playwright';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const out = join(root, 'public', 'footage', 'showcase-tour.webm');
const captureDir = await mkdtemp(join(tmpdir(), 'berth-showcase-'));
const url = process.env.RECORD_URL ?? 'http://127.0.0.1:3210/showcase';
const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({
  viewport: { width: 1920, height: 1080 },
  deviceScaleFactor: 1,
  reducedMotion: 'reduce',
  recordVideo: { dir: captureDir, size: { width: 1920, height: 1080 } },
});
const page = await context.newPage();
await page.goto(url, { waitUntil: 'networkidle' });
await page.waitForTimeout(2200);
await page.locator('#run').scrollIntoViewIfNeeded();
await page.waitForTimeout(2200);
await page.locator('#playground').scrollIntoViewIfNeeded();
await page.waitForTimeout(1400);
await page.getByRole('button', { name: /Evaluate fixture/ }).click();
await page.waitForTimeout(2600);
await page.getByRole('button', { name: /Make it infeasible/ }).click();
await page.waitForTimeout(2600);
await page.locator('#evidence').scrollIntoViewIfNeeded();
await page.waitForTimeout(3400);
await page.screenshot({ path: join(root, 'public', 'footage', 'showcase-evidence-frame.png') });
const video = page.video();
await context.close();
if (!video) throw new Error('Playwright did not create a browser recording.');
await mkdir(dirname(out), { recursive: true });
await video.saveAs(out);
await browser.close();
await rm(captureDir, { recursive: true, force: true });
const duration = Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=noprint_wrappers=1:nokey=1', out], { encoding: 'utf8' }).trim());
await writeFile(join(root, 'public', 'footage', 'recording.json'), `${JSON.stringify({
  recorded_at_utc: new Date().toISOString(),
  source_url: url,
  viewport: { width: 1920, height: 1080 },
  duration_seconds: duration,
  capture: 'Fresh Playwright browser recording of the current public BERTH interface. The scenario results are synthetic; no provider request was made.',
  scene_order: ['showcase hero', 'recorded-run summary', 'synthetic scenario controls and result', 'public evidence links'],
}, null, 2)}\n`);
console.log(`Recorded current BERTH showcase: ${out}`);
