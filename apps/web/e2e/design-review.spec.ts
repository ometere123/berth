import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

test('public landing, sign-in, and invitation layouts stay accessible from mobile to wide desktop', async ({ page }, testInfo) => {
  test.setTimeout(90_000);
  const routes = [
    { path: '/', name: 'landing', heading: 'Make every inference count.' },
    { path: '/showcase', name: 'showcase', heading: 'Make every inference count.' },
    { path: '/sign-in', name: 'sign-in', heading: 'Welcome back.' },
    { path: '/invitation', name: 'invitation', heading: 'Accept your invitation.' },
  ];
  const widths = [1920, 1440, 1024, 768, 390];
  const screenshotDir = join(process.cwd(), '..', '..', 'docs', 'screenshots', 'berth-ui-redesign-20261218');
  await mkdir(screenshotDir, { recursive: true });

  for (const route of routes) {
    await page.goto(route.path);
    await expect(page.getByRole('heading', { level: 1, name: route.heading })).toBeVisible();
    for (const width of widths) {
      await page.setViewportSize({ width, height: width === 390 ? 844 : 960 });
      await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
      const layout = await page.evaluate(() => ({
        document: document.documentElement.scrollWidth,
        body: document.body.scrollWidth,
        heading: document.querySelector('h1')?.getBoundingClientRect().toJSON(),
      }));
      expect(layout.document, `${route.path} document overflow at ${width}px`).toBeLessThanOrEqual(width);
      expect(layout.body, `${route.path} body overflow at ${width}px`).toBeLessThanOrEqual(width);
      expect(layout.heading?.x ?? -1, `${route.path} heading left clipped at ${width}px`).toBeGreaterThanOrEqual(0);
      expect(layout.heading?.right ?? width + 1, `${route.path} heading right clipped at ${width}px`).toBeLessThanOrEqual(width);
      if (width === 1440 || width === 390) {
        const screenshot = await page.screenshot({ fullPage: true });
        await testInfo.attach(`${route.name}-${width}`, { body: screenshot, contentType: 'image/png' });
        if (testInfo.project.name === 'chromium') {
          await writeFile(join(screenshotDir, `berth-redesign-${route.name}-${width}.png`), screenshot);
        }
      }
      if (width === 1440 || width === 390) {
        const audit = await new AxeBuilder({ page }).analyze();
        expect(audit.violations.map((issue) => ({ id: issue.id, targets: issue.nodes.map((node) => node.target) })), `${route.path} Axe violations at ${width}px`).toEqual([]);
      }
    }
  }
});
