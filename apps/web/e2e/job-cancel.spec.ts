import { expect, test } from '@playwright/test';

async function signInAndOpenRuns(page: import('@playwright/test').Page, activeJob: Record<string, unknown>, role = 'owner') {
  let authenticated = false;
  const jobs: Array<Record<string, unknown>> = [
    { id: 'job-terminal-0001', kind: 'DOCS_ASSISTANCE', state: 'SUCCEEDED', created_at: '2026-12-17T10:00:00.000Z' },
    { id: 'job-leased-0001', kind: 'DOCS_ASSISTANCE', state: 'LEASED', created_at: '2026-12-17T10:00:00.000Z' },
    activeJob,
  ];
  const calls: Array<{ path: string; csrf: string | undefined; body: unknown }> = [];
  page.route('**/api/**', async (route) => {
    const request = route.request();
    const pathname = new URL(request.url()).pathname;
    const path = pathname.slice(pathname.indexOf('/api/v1/'));
    const json = (data: unknown, status = 200) => route.fulfill({
      status,
      contentType: 'application/json',
      body: JSON.stringify({ data }),
    });
    if (path === '/api/v1/session') return json(authenticated ? { role, workspace_id: 'fixture-owner', csrf: 'csrf-fixture' } : null);
    if (path === '/api/v1/auth/login' && request.method() === 'POST') {
      authenticated = true;
      return json({ role: 'owner', workspace_id: 'fixture-owner', csrf: 'csrf-fixture' });
    }
    if (path === '/api/v1/usage') return json({ mode: 'SYNTHETIC_FIXTURE', usage: { attempts: 0, accounted_tokens: 0 }, grant: { attempts: 3, tokens: 1000 }, attempts: [], provider_snapshot: null });
    if (path === '/api/v1/workloads') return json([]);
    if (path === '/api/v1/jobs') return json(jobs);
    if (path === '/api/v1/evidence' || path === '/api/v1/schedules' || path === '/api/v1/demand-contracts' || path === '/api/v1/profiles' || path === '/api/v1/queue/dead-letters' || path === '/api/v1/evidence-plans') return json([]);
    if (path.startsWith('/api/v1/jobs/') && path.endsWith('/cancel') && request.method() === 'POST') {
      const id = path.split('/')[4];
      const body = request.postDataJSON();
      calls.push({ path, csrf: request.headers()['x-berth-csrf'], body });
      const unknown = id === 'job-running-0001';
      const settledWithoutUsage = id === 'job-settled-missing-usage-0001';
      const state = unknown || settledWithoutUsage ? 'UNKNOWN_OUTCOME' : 'CANCELED';
      const index = jobs.findIndex((candidate) => candidate.id === id);
      if (index >= 0) jobs[index] = { ...jobs[index], state };
      return json({
        job_id: id,
        state,
        cancel_requested: true,
        dispatch_stopped_confirmed: true,
        remote_outcome: unknown ? 'UNKNOWN' : settledWithoutUsage ? 'SETTLED' : 'NOT_SENT',
        remote_cancel_confirmed: false,
        attempts_recorded: unknown || settledWithoutUsage ? 1 : 0,
        unsettled_reservations: unknown || settledWithoutUsage ? 1 : 0,
        reservation_retained: unknown || settledWithoutUsage,
      }, unknown || settledWithoutUsage ? 202 : 200);
    }
    return json({ error: `Unexpected fixture route: ${path}` }, 404);
  });

  await page.goto('/sign-in');
  await page.getByLabel('Workspace access or invitation key').fill('fixture-access-key');
  await page.getByRole('button', { name: /Continue securely/i }).click();
  await expect(page).toHaveURL(/\/app\/overview$/);
  await page.getByRole('button', { name: 'Jobs & runs' }).click();
  await expect(page.getByRole('heading', { name: 'Execution history' })).toBeVisible();
  return calls;
}

test('job cancellation requires inline confirmation, uses CSRF and reports pre-dispatch cancellation', async ({ page }) => {
  const calls = await signInAndOpenRuns(page, { id: 'job-queued-0001', kind: 'DOCS_ASSISTANCE', state: 'QUEUED', created_at: '2026-12-17T10:00:00.000Z' });
  await expect(page.getByRole('button', { name: /Cancel run job-queued-0001/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /Cancel run job-leased-0001/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /Cancel run job-terminal-0001/ })).toHaveCount(0);
  await page.getByRole('button', { name: /Cancel run job-queued-0001/ }).click();
  const confirmation = page.getByRole('group', { name: 'Confirm cancellation of job job-queued-0001' });
  await expect(confirmation).toBeVisible();
  await expect(confirmation.getByText(/provider may already be processing/i)).toBeVisible();
  await confirmation.getByRole('button', { name: 'Keep job' }).click();
  await expect(confirmation).toHaveCount(0);
  expect(calls).toHaveLength(0);

  await page.getByRole('button', { name: /Cancel run job-queued-0001/ }).click();
  await page.getByRole('group', { name: 'Confirm cancellation of job job-queued-0001' }).getByRole('button', { name: 'Confirm cancellation' }).click();
  await expect(page.getByRole('status')).toContainText('Canceled before provider dispatch. BERTH confirms no provider request was sent.');
  expect(calls).toEqual([{ path: '/api/v1/jobs/job-queued-0001/cancel', csrf: 'csrf-fixture', body: { confirmed: true } }]);
  await expect(page.getByRole('button', { name: /Cancel run job-queued-0001/ })).toHaveCount(0);
});

test('running cancellation reports unknown provider outcome and retained reservation', async ({ page }) => {
  const calls = await signInAndOpenRuns(page, { id: 'job-running-0001', kind: 'DOCS_ASSISTANCE', state: 'RUNNING', created_at: '2026-12-17T10:00:00.000Z' });
  await page.getByRole('button', { name: /Cancel run job-running-0001/ }).click();
  const confirmation = page.getByRole('group', { name: 'Confirm cancellation of job job-running-0001' });
  await expect(confirmation).toBeVisible();
  await confirmation.getByRole('button', { name: 'Confirm cancellation' }).click();
  await expect(page.getByRole('status')).toContainText('BERTH stopped further dispatch, but provider cancellation is unconfirmed. 1 reservation is retained pending reconciliation.');
  expect(calls).toEqual([{ path: '/api/v1/jobs/job-running-0001/cancel', csrf: 'csrf-fixture', body: { confirmed: true } }]);
  await expect(page.getByRole('button', { name: /Cancel run job-running-0001/ })).toHaveCount(0);
});

test('known provider outcome with missing usage still warns that tokens are held', async ({ page }) => {
  await signInAndOpenRuns(page, { id: 'job-settled-missing-usage-0001', kind: 'DOCS_ASSISTANCE', state: 'RUNNING', created_at: '2026-12-17T10:00:00.000Z' });
  await page.getByRole('button', { name: /Cancel run job-settled-missing-usage-0001/ }).click();
  await page.getByRole('group', { name: 'Confirm cancellation of job job-settled-missing-usage-0001' }).getByRole('button', { name: 'Confirm cancellation' }).click();
  await expect(page.getByRole('status')).toContainText('Provider outcome is recorded, but token usage remains unknown for 1 attempt; the conservative reservation is retained.');
});

test('non-owner workspace members do not see job cancellation controls', async ({ page }) => {
  await signInAndOpenRuns(page, { id: 'job-queued-0001', kind: 'DOCS_ASSISTANCE', state: 'QUEUED', created_at: '2026-12-17T10:00:00.000Z' }, 'member');
  await expect(page.getByRole('button', { name: /Cancel run/ })).toHaveCount(0);
});
