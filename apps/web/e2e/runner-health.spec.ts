import { expect, test } from '@playwright/test';

test('operations displays an HTTP failure before reporting a newly verified runner revision', async ({ page }) => {
  const revision = 'a'.repeat(40);
  let checks = 0;
  let finishFirst!: () => void;
  const gated = new Promise<void>((resolve) => { finishFirst = resolve; });
  await page.route('**/api/**', async (route) => {
    const pathname = new URL(route.request().url()).pathname;
    const path = pathname.slice(pathname.indexOf('/api/v1/'));
    const json = (data: unknown) => route.fulfill({
      contentType: 'application/json', body: JSON.stringify({ data }),
    });
    if (path === '/api/v1/session') return json({ role: 'owner', workspace_id: 'owner', csrf: 'fixture-csrf' });
    if (path === '/api/v1/usage') return json({
      mode: 'SYNTHETIC_FIXTURE', usage: { attempts: 0, accounted_tokens: 0 },
      grant: { attempts: 5, tokens: 1000 }, attempts: [], provider_snapshot: null,
    });
    if (path === '/api/v1/health') {
      checks += 1;
      if (checks === 1) {
        await gated;
        return json({ runner: 'UNAVAILABLE', reason: 'HTTP_ERROR', http_status: 502, checked_at: '2026-12-18T20:00:00Z' });
      }
      return json({ runner: 'READY', sdk: '0.1.27', source_revision: revision, checked_at: '2026-12-18T20:01:00Z' });
    }
    return json([]);
  });
  await page.goto('/app/operations');
  await expect(page.getByRole('heading', { name: 'Python runner' })).toBeVisible();
  const check = page.getByRole('button', { name: 'Check runner' });
  await expect(page.getByText('Not checked', { exact: true })).toBeVisible();
  await check.click();
  try {
    await expect(check).toBeDisabled();
    await expect(page.getByText('Checking runner…')).toBeVisible();
  } finally {
    finishFirst();
  }
  await expect(page.getByText('Unavailable', { exact: true })).toBeVisible();
  await expect(page.getByText('Runner endpoint returned HTTP 502.')).toBeVisible();
  await check.click();
  await expect(page.getByText('Ready', { exact: true })).toBeVisible();
  await expect(page.getByText(revision.slice(0, 12), { exact: true })).toBeVisible();
  await expect(page.getByText('Runner endpoint returned HTTP 502.')).toHaveCount(0);
  expect(checks).toBe(2);
});
