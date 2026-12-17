import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

type FixtureState = {
  authenticated: boolean;
  workloads: Array<Record<string, unknown>>;
  schedules: Array<Record<string, unknown>>;
  evidence: Array<Record<string, unknown>>;
  workflowCalls: number;
  createdWorkloads: number;
  plans: number;
  simulations: number;
  createdSchedules: number;
};

const fixtureUsage = {
  mode: 'SYNTHETIC_FIXTURE',
  grant: { attempts: 30, tokens: 50_000 },
  usage: { attempts: 0, accounted_tokens: 0, unknown_attempts: 0 },
  attempts: [],
  provider_snapshot: null,
};

test('public entry, authenticated vertical workflow, evidence export and responsive routes', async ({ page }, testInfo) => {
  // The route-by-route axe audit and full-page captures can exceed 90 seconds
  // on GitHub's shared Chromium runners even when the workflow is responsive.
  test.setTimeout(180_000);
  let providerRequests = 0;
  page.on('request', (request) => {
    if (new URL(request.url()).hostname === 'api.cortensor.app') providerRequests += 1;
  });
  const state: FixtureState = {
    authenticated: false,
    workloads: [],
    schedules: [],
    evidence: [],
    workflowCalls: 0,
    createdWorkloads: 0,
    plans: 0,
    simulations: 0,
    createdSchedules: 0,
  };

  await page.route('**/api/**', async (route) => {
    const request = route.request();
    const pathname = new URL(request.url()).pathname;
    const path = pathname.slice(pathname.indexOf('/api/v1/'));
    const json = (data: unknown, status = 200) => route.fulfill({
      status,
      contentType: 'application/json',
      body: JSON.stringify({ data }),
    });

    if (path === '/api/v1/session') {
      return json(state.authenticated ? { role: 'owner', workspace_id: 'fixture-workspace', csrf: 'fixture-csrf' } : null);
    }
    if (path === '/api/v1/auth/login' && request.method() === 'POST') {
      state.authenticated = true;
      return json({ role: 'owner', workspace_id: 'fixture-workspace', csrf: 'fixture-csrf' });
    }
    if (path === '/api/v1/auth/logout' && request.method() === 'POST') {
      state.authenticated = false;
      return json({ logged_out: true });
    }
    if (path === '/api/v1/usage') return json(fixtureUsage);
    if (path === '/api/v1/evidence-plans') return json([{id:'fixture-plan',plan_hash:'fixture-plan-hash',state:'APPROVED',expires_at:'2099-01-01T00:00:00Z',scope:{scope:[{workload_id:'fixture-workload-001',model:'oss-20b'}]}}]);
    if (path === '/api/v1/workloads' && request.method() === 'GET') return json(state.workloads);
    if (path === '/api/v1/workloads' && request.method() === 'POST') {
      const body = request.postDataJSON() as Record<string, any>;
      const id = 'fixture-workload-001';
      const criteria = body.acceptance_criteria as string[];
      state.createdWorkloads += 1;
      state.workloads = [{
        id,
        workload_id: id,
        title: body.title,
        adapter_id: body.adapter_id,
        revision: 1,
        revision_count: 1,
        manifest_json: JSON.stringify({ schema_version: '1.0', workload_id: id }),
        intent: body.intent,
        acceptance_criteria_json: JSON.stringify(criteria),
        created_at: '2026-12-16T00:00:00.000Z',
      }];
      return json({
        schema_version: '1.0',
        workload_id: id,
        title: body.title,
        adapter_id: body.adapter_id,
        revision: 1,
        intent: body.intent,
        acceptance_criteria: criteria,
        content_sha256: 'fixture-hash-not-a-signature',
      }, 201);
    }
    if (path.startsWith('/api/v1/workflows/') && request.method() === 'POST') {
      state.workflowCalls += 1;
      const result = {
        mode: 'SYNTHETIC_FIXTURE',
        provider: 'TEST_FIXTURE',
        output: { summary: 'Fixture response; no Cortensor request was sent.', citations: ['BERTH-REF-001'] },
      };
      state.evidence = [{
        id: 'fixture-job-001',
        job_id: 'fixture-job-001',
        envelope: {
          signature_algorithm: 'NONE',
          content_sha256: 'fixture-hash-not-a-signature',
          body: {
            mode: 'FIXTURE',
            outcome: 'SUCCEEDED',
            accounting_coverage: 'FIXTURE',
            attempts: [{
              configured_model: 'FIXTURE',
              metrics: [{ dimension: 'TOTAL_TOKENS', value: null }],
            }],
          },
        },
        trust: null,
      }];
      return json({ job_id: 'fixture-job-001', state: 'SUCCEEDED', result });
    }
    if (path === '/api/v1/plans' && request.method() === 'POST') {
      state.plans += 1;
      return json({ mode: 'FIXTURE', verified: true, admitted: ['fixture-job'], deferred: [], provider_capacity_reserved: false });
    }
    if (path === '/api/v1/simulate' && request.method() === 'POST') {
      state.simulations += 1;
      return json({ mode: 'SIMULATION', seed: 42, completed: 10, failed: 2, provider_requests: 0 });
    }
    if (path === '/api/v1/schedules' && request.method() === 'GET') return json(state.schedules);
    if (path === '/api/v1/schedules' && request.method() === 'POST') {
      const body = request.postDataJSON() as Record<string, unknown>;
      state.createdSchedules += 1;
      const schedule = { id: 'fixture-schedule-001', enabled: true, next_run_at: '2026-12-17T00:00:00.000Z', last_run_at: null, ...body };
      state.schedules = [schedule];
      return json(schedule, 201);
    }
    if (path === '/api/v1/jobs') return json([]);
    if (path === '/api/v1/evidence') return json(state.evidence);
    if (path === '/api/v1/demand-contracts') return json({ contracts: [], distinct_workspaces: 0, minimum_workspaces: 5, qualifies: false });
    if (path === '/api/v1/profiles') return json([]);
    if (path === '/api/v1/queue/dead-letters') return json([]);
    if (path === '/api/v1/health') return json({ runner: 'READY', checked_at: '2026-12-16T00:00:00.000Z' });
    return json({ error: 'Unexpected fixture route' }, 404);
  });

  await page.goto('/');
  await expect(page.getByRole('heading', { name: /Make every inference count/i })).toBeVisible();
  await expect(page.getByRole('link', { name: /Open private workspace/i })).toHaveAttribute('href', '/app/overview');
  const publicAccessibility = await new AxeBuilder({ page }).analyze();
  expect(publicAccessibility.violations, JSON.stringify(publicAccessibility.violations.map((violation) => ({ id: violation.id, help: violation.help, nodes: violation.nodes.map((node) => ({ target: node.target, summary: node.failureSummary })) })), null, 2)).toEqual([]);
  await page.goto('/sign-in');
  const password = page.getByLabel('Workspace access key');
  await expect(password).toBeVisible();
  const signInAccessibility = await new AxeBuilder({ page }).analyze();
  expect(signInAccessibility.violations, JSON.stringify(signInAccessibility.violations.map((violation) => ({ id: violation.id, help: violation.help, nodes: violation.nodes.map((node) => ({ target: node.target, summary: node.failureSummary })) })), null, 2)).toEqual([]);
  await page.keyboard.press('Tab');
  await expect(password).toBeFocused();
  await page.getByRole('button', { name: /Continue securely/i }).click();
  expect(state.authenticated).toBe(false);
  await password.fill('fixture-only');
  await page.getByRole('button', { name: /Continue securely/i }).click();
  await expect(page).toHaveURL(/\/app\/overview$/);
  await expect(page.getByRole('heading', { name: 'Inference operations' })).toBeVisible();
  await expect(page.getByText('Unsettled exposure', { exact: true })).toBeVisible();
  await expect(page.getByText('No successful measured workload profile exists yet.')).toBeVisible();

  await page.getByRole('button', { name: 'Workloads' }).click();
  await expect(page).toHaveURL(/\/app\/workloads$/);
  await page.getByLabel('Workload name').fill('Fixture documentation workload');
  await page.getByRole('button', { name: /Save workload/ }).click();
  await expect(page.getByRole('heading', { name: 'Revision for Fixture documentation workload' })).toBeVisible();
  expect(state.createdWorkloads).toBe(1);

  await page.getByRole('button', { name: /Run fixture workflow/ }).click();
  await expect(page.getByText('FIXTURE · no provider request', { exact: true })).toBeVisible();
  expect(state.workflowCalls).toBe(1);

  await page.getByRole('button', { name: 'Capacity plan' }).click();
  await page.getByRole('button', { name: 'Exploratory scenario' }).click();
  await page.getByRole('button', { name: /Solve exploratory scenario/ }).click();
  await expect(page.getByText('provider_capacity_reserved')).toBeVisible();
  expect(state.plans).toBe(1);

  await page.getByRole('button', { name: 'Scenario lab' }).click();
  await page.getByRole('button', { name: /Run seeded simulation/ }).click();
  await expect(page.getByText('SIMULATION', { exact: true }).last()).toBeVisible();
  expect(state.simulations).toBe(1);
  expect(state.workflowCalls).toBe(1);

  await page.getByRole('button', { name: 'Jobs & runs' }).click();
  await page.getByLabel('Approved verified plan').selectOption('fixture-plan');
  await page.getByLabel(/I approve recurring execution/).check();
  await page.getByRole('button', { name: /Create plan-bound schedule/ }).click();
  await expect(page.getByText('ENABLED')).toBeVisible();
  expect(state.createdSchedules).toBe(1);

  await page.getByRole('button', { name: 'Evidence' }).click();
  await expect(page.getByRole('heading', { name: 'FIXTURE · FIXTURE' })).toBeVisible();
  const privateAccessibility = await new AxeBuilder({ page }).analyze();
  expect(privateAccessibility.violations, JSON.stringify(privateAccessibility.violations.map((violation) => ({ id: violation.id, help: violation.help, nodes: violation.nodes.map((node) => ({ target: node.target, summary: node.failureSummary })) })), null, 2)).toEqual([]);
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download receipt bundle' }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/^berth-receipt-fixture-job-001\.json$/);
  const bundle = JSON.parse(await readFile((await download.path())!, 'utf8'));
  expect(bundle.envelope.body.mode).toBe('FIXTURE');
  expect(bundle.trust).toBeNull();
  expect(bundle.envelope.body).not.toHaveProperty('output');

  for (const width of [1440, 768, 390]) {
    await page.setViewportSize({ width, height: 900 });
    if (width === 390) {
      const menuButton = page.getByRole('button', { name: 'Open workspace navigation' });
      await expect(menuButton).toBeVisible();
      await menuButton.click();
      await expect(page.getByRole('button', { name: 'Settings & permissions' })).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(menuButton).toHaveAttribute('aria-expanded', 'false');
      await expect(menuButton).toBeFocused();
      await expect.poll(() => page.locator('.sidebar').evaluate((el) => el.getBoundingClientRect().right)).toBeLessThanOrEqual(0);
      await menuButton.evaluate((el) => el.blur());
    }
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    if (width === 768) {
      await expect.poll(() => page.locator('.evidenceLayout').evaluate((el) => getComputedStyle(el).gridTemplateColumns.trim().split(/\s+/).length)).toBe(1);
    }
    const screenshot = await page.screenshot({ fullPage: true });
    await testInfo.attach(`private-evidence-fixture-${width}`, { body: screenshot, contentType: 'image/png' });
    if (process.env.BERTH_E2E_SCREENSHOT_DIR) {
      await mkdir(process.env.BERTH_E2E_SCREENSHOT_DIR, { recursive: true });
      await writeFile(join(process.env.BERTH_E2E_SCREENSHOT_DIR, `private-evidence-fixture-${testInfo.project.name}-${width}.png`), screenshot);
    }
  }
  await expect(page.getByRole('button', { name: 'Evidence' })).toHaveAttribute('aria-current', 'page');
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.getByRole('button', { name: 'Settings & permissions' }).click();
  await expect(page).toHaveURL(/\/app\/settings-permissions$/);
  await expect(page.getByText('Additional members, invitations and role assignment are not enabled')).toBeVisible();

  // Every workspace route is reachable by the persistent navigation and has
  // a real page heading. These fixture responses are explicitly synthetic.
  const routes = [
    ['Overview', '/app/overview', 'Inference operations'],
    ['Workloads', '/app/workloads', 'Workloads'],
    ['Profiling lab', '/app/profiling-lab', 'Profiling lab'],
    ['Capacity plan', '/app/capacity-plan', 'Capacity plan'],
    ['Scenario lab', '/app/scenario-lab', 'Scenario lab'],
    ['Jobs & runs', '/app/jobs-runs', 'Jobs & runs'],
    ['Providers', '/app/providers', 'Providers'],
    ['Demand exchange', '/app/demand-exchange', 'Demand exchange'],
    ['Evidence', '/app/evidence', 'Evidence'],
    ['Operations', '/app/operations', 'Operations'],
    ['Settings & permissions', '/app/settings-permissions', 'Settings & permissions'],
  ] as const;
  for (const [label, path, heading] of routes) {
    await page.getByRole('button', { name: label, exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`${path.replaceAll('/', '\\/')}$`));
    await expect(page.getByRole('heading', { name: heading, exact: true })).toBeVisible();
    if (label === 'Overview') {
      await expect(page.getByText('SYNTHETIC FIXTURE', { exact: true }).first()).toBeVisible();
      await expect(page.getByText('No provider attempt data', { exact: true })).toBeVisible();
    }
    if (label === 'Providers') {
      await expect(page.getByText('SYNTHETIC FIXTURE', { exact: true }).first()).toBeVisible();
      await expect(page.getByText('Listed · eligible', { exact: true })).toHaveCount(2);
      await expect(page.getByText('Smoke observed · 16 Dec', { exact: true })).toHaveCount(0);
      await expect(page.locator('body')).not.toContainText(/CORTENSOR_API_KEY|Authorization:\s*Bearer|sk-[A-Za-z0-9]{12,}/i);
    }
    const accessibility = await new AxeBuilder({ page }).analyze();
    const details = accessibility.violations.map((violation) => ({ id: violation.id, help: violation.help, nodes: violation.nodes.map((node) => ({ target: node.target, summary: node.failureSummary })) }));
    expect(accessibility.violations, `${label}: ${JSON.stringify(details, null, 2)}`).toEqual([]);
  }

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.getByRole('button', { name: /Owner access/ }).click();
  await expect(page).toHaveURL(/\/sign-in$/);
  expect(state.authenticated).toBe(false);
  expect(providerRequests).toBe(0);
});

test('private workspace fails closed on anonymous access and controlled API outage', async ({ page }) => {
  let workflowCalls = 0;
  await page.route('**/api/**', async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    if (path.endsWith('/api/v1/session')) {
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ data: null }) });
    }
    if (path.endsWith('/api/v1/workflows/docs-assistance') || path.endsWith('/api/v1/jobs')) workflowCalls += 1;
    return route.fulfill({ status: 401, contentType: 'application/json', body: JSON.stringify({ error: 'authentication required' }) });
  });
  await page.goto('/app/workloads');
  await expect(page.getByRole('heading', { name: 'Welcome back.' })).toBeVisible();
  await expect(page.getByLabel('Workspace access key')).toBeVisible();
  expect(workflowCalls).toBe(0);

  await page.unrouteAll({ behavior: 'wait' });
  await page.route('**/api/**', async (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith('/api/v1/session')) {
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ data: { role: 'owner', workspace_id: 'fixture', csrf: 'fixture' } }) });
    }
    if (path.endsWith('/api/v1/usage')) {
      return route.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ error: 'controlled fixture outage' }) });
    }
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ data: [] }) });
  });
  await page.goto('/app/overview');
  await expect(page.getByText('controlled fixture outage', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Retry' })).toBeVisible();
});
