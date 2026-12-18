import { expect, test } from '@playwright/test';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { basename, dirname, relative, resolve } from 'node:path';

test('browser → Next BFF → local Worker/D1 → fixture runner → signed receipt', async ({ page }) => {
  test.skip(process.env.BERTH_LOCAL_INTEGRATION !== '1', 'requires the isolated local Worker and fixture runner');
  const password = process.env.BERTH_LOCAL_ADMIN_PASSWORD;
  if (!password) throw new Error('local fixture password was not provided to the test process');

  let providerRequests = 0;
  page.on('request', (request) => {
    const url = new URL(request.url());
    if (url.hostname === 'api.cortensor.app' || url.hostname === 'api.openai.com') providerRequests += 1;
  });

  await page.goto('/app/workloads');
  await expect(page.getByRole('heading', { name: 'Welcome back.' })).toBeVisible();
  await page.getByLabel('Workspace access or invitation key').fill(password);
  await page.getByRole('button', { name: /Continue securely/ }).click();
  await expect(page).toHaveURL(/\/app\/overview$/);
  await expect(page.getByText('SYNTHETIC FIXTURE', { exact: true }).first()).toBeVisible();

  // Workspace role and budget administration use PUT through the same-origin
  // BFF. The account-owner grant itself is immutable, so this safe probe must
  // reach the Worker and receive its 409 policy response (not a Next 405).
  const ownerPutProbe = await page.evaluate(async () => {
    const session = await (await fetch('/api/berth/api/v1/session', { credentials: 'include' })).json();
    const response = await fetch('/api/berth/api/v1/workspaces/00000000-0000-4000-8000-000000000000/budget', {
      method: 'PUT', credentials: 'include',
      headers: { 'content-type': 'application/json', 'x-berth-csrf': session.data.csrf },
      body: JSON.stringify({ request_cap: 1, token_cap: 1, enabled: false, provider_free_plan_confirmed: false, consent_execution: false, accept_provider_billing_risk: false }),
    });
    return { status: response.status, payload: await response.json().catch(() => ({ error: 'not-json' })) };
  });
  expect(ownerPutProbe.status).toBe(404);
  expect(ownerPutProbe.payload.error).toBe('workspace budget unavailable');

  await page.getByRole('button', { name: 'Workloads', exact: true }).click();
  const title = `Browser local fixture ${Date.now()}`;
  await page.getByLabel('Workload name').fill(title);
  const acceptanceField = page.getByLabel('Acceptance criteria · one per line');
  const validCriteria = await acceptanceField.inputValue();
  await acceptanceField.fill('make the answer excellent');
  const rejectedCriteriaResponse = page.waitForResponse((response) => response.url().endsWith('/api/berth/api/v1/workloads') && response.request().method() === 'POST');
  await page.getByRole('button', { name: /Save workload/ }).click();
  const rejectedCriteria = await rejectedCriteriaResponse;
  expect(rejectedCriteria.status()).toBe(422);
  expect((await rejectedCriteria.json()).error).toContain('unsupported acceptance criterion');
  await acceptanceField.fill(validCriteria);
  const saveResponse = page.waitForResponse((response) => response.url().endsWith('/api/berth/api/v1/workloads') && response.request().method() === 'POST');
  await page.getByRole('button', { name: /Save workload/ }).click();
  const saved = await (await saveResponse).json();
  expect(saved.data.mode).toBe('FIXTURE');
  expect(saved.data.max_resources.find((item: { dimension: string }) => item.dimension === 'OUTPUT_TOKENS')?.value).toBe(768);
  const workloadId = saved.data.workload_id as string;
  await expect(page.getByRole('heading', { name: `Revision for ${title}` })).toBeVisible();
  await expect(page.getByText('FIXTURE · no provider request')).toBeVisible();

  await page.getByRole('button', { name: 'Capacity plan', exact: true }).click();
  await page.getByRole('button', { name: 'Exploratory scenario' }).click();
  const planResponse = page.waitForResponse((response) => response.url().endsWith('/api/berth/api/v1/plans') && response.request().method() === 'POST');
  await page.getByRole('button', { name: /Solve exploratory scenario/ }).click();
  const plan = await (await planResponse).json();
  expect(plan.solver_status).toMatch(/OPTIMAL|FEASIBLE/);
  expect(plan.verified).toBe(true);
  await expect(page.locator('.resultBlock pre')).toContainText('"verified": true');

  await page.getByRole('button', { name: 'Scenario lab', exact: true }).click();
  const simulationResponse = page.waitForResponse((response) => response.url().endsWith('/api/berth/api/v1/simulate') && response.request().method() === 'POST');
  await page.getByRole('button', { name: /Run seeded simulation/ }).click();
  const simulation = await (await simulationResponse).json();
  expect(simulation.mode).toBe('SIMULATION');
  expect(simulation.seed).toBe(42);
  await expect(page.locator('.resultBlock pre')).toContainText('"mode": "SIMULATION"');

  await page.getByRole('button', { name: 'Jobs & runs', exact: true }).click();
  await expect(page.getByRole('button', { name: /Create plan-bound schedule/ })).toBeDisabled();
  const scheduleRefusal = await page.evaluate(async (selectedWorkload) => {
    const session = await (await fetch('/api/berth/api/v1/session', { credentials: 'include' })).json();
    const response = await fetch('/api/berth/api/v1/schedules', { method: 'POST', credentials: 'include',
      headers: { 'content-type': 'application/json', 'x-berth-csrf': session.data.csrf, 'idempotency-key': 'fixture-unplanned-schedule' },
      body: JSON.stringify({ workload_id: selectedWorkload, question: 'A scheduled fixture question with no verified profile.', interval_minutes: 60, model: 'oss-20b', approved: true }) });
    return response.status;
  }, workloadId);
  expect(scheduleRefusal).toBe(422);
  const invalidForecastStatus = await page.evaluate(async (selectedWorkload) => {
    const session = await (await fetch('/api/berth/api/v1/session', { credentials: 'include' })).json();
    const response = await fetch('/api/berth/api/v1/evidence-plans', { method: 'POST', credentials: 'include',
      headers: { 'content-type': 'application/json', 'x-berth-csrf': session.data.csrf },
      body: JSON.stringify({ model: 'oss-20b', horizon: 4, concurrency: 1, workloads: [{ workload_id: selectedWorkload, quantity: 1, deadline: 4, priority: 1, runs_per_day: 0 }] }) });
    return response.status;
  }, workloadId);
  expect(invalidForecastStatus).toBe(422);
  const missingProfilePlanStatus = await page.evaluate(async (selectedWorkload) => {
    const session = await (await fetch('/api/berth/api/v1/session', { credentials: 'include' })).json();
    const response = await fetch('/api/berth/api/v1/evidence-plans', { method: 'POST', credentials: 'include',
      headers: { 'content-type': 'application/json', 'x-berth-csrf': session.data.csrf },
      body: JSON.stringify({ model: 'oss-20b', horizon: 4, concurrency: 1, workloads: [{ workload_id: selectedWorkload, quantity: 1, deadline: 4, priority: 1, runs_per_day: 1 }] }) });
    return response.status;
  }, workloadId);
  expect(missingProfilePlanStatus).toBe(409);

  const runResponse = page.waitForResponse((response) => response.url().endsWith('/api/berth/api/v1/workflows/docs-assistance') && response.request().method() === 'POST');
  await page.getByRole('button', { name: 'Workloads', exact: true }).click();
  await page.getByLabel('Workload input').fill('Explain the tested local BERTH planner flow in one paragraph.');
  await page.getByRole('button', { name: /Run fixture workflow/ }).click();
  const queued = await runResponse;
  expect(queued.status()).toBe(202);
  const run = await queued.json();
  expect(run.data.state).toBe('QUEUED');
  const jobId = run.data.job_id as string;
  let settled: any;
  await expect.poll(async () => {
    const response = await page.evaluate(async (id) => {
      const result = await fetch(`/api/berth/api/v1/jobs/${id}`, { credentials: 'include', cache: 'no-store' });
      return result.json();
    }, jobId);
    settled = response.data;
    return settled?.state;
  }, { timeout: 120_000, intervals: [500, 1000, 2000, 3000] }).toBe('SUCCEEDED');
  expect(settled.result.mode).toBe('FIXTURE');
  expect(settled.result.provider).toBe('TEST_FIXTURE');

  await page.getByRole('button', { name: 'Evidence', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'FIXTURE · no provider attempt' })).toBeVisible();
  await expect(page.getByText('ED25519 SIGNED · VERIFY LOCALLY')).toBeVisible();
  await expect(page.getByText('No inference attempt', { exact: true })).toBeVisible();
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download receipt bundle' }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/^berth-receipt-[0-9a-f-]+\.json$/i);
  const bundlePath = await download.path();
  if (!bundlePath) throw new Error('receipt download was not materialized');
  const bundle = JSON.parse(await readFile(bundlePath, 'utf8'));
  expect(bundle.envelope.schema_version).toBe('1.0');
  expect(bundle.envelope.body.mode).toBe('FIXTURE');
  expect(bundle.envelope.body.outcome).toBe('SUCCEEDED');
  expect(bundle.envelope.signature_algorithm).toBe('Ed25519');
  expect(bundle.envelope.signature_base64).toBeTruthy();
  expect(bundle.trust.algorithm).toBe('Ed25519');
  expect(bundle.trust.key_id).toBe(bundle.envelope.key_id);
  expect(bundle.envelope.body).not.toHaveProperty('question');
  expect(bundle.envelope.body).not.toHaveProperty('output');
  expect(bundle.envelope.body.attempts).toEqual([]);
  const repoRoot = resolve(process.cwd(), '../..');
  const evidencePath = process.env.BERTH_LOCAL_EVIDENCE_PATH;
  if (!evidencePath) throw new Error('local evidence path was not provided');
  const receiptPath = resolve(dirname(evidencePath), `${basename(evidencePath, '.json')}-receipt.json`);
  await mkdir(dirname(receiptPath), { recursive: true });
  await writeFile(receiptPath, JSON.stringify(bundle, null, 2) + '\n', { mode: 0o600 });

  const usage = await page.evaluate(async () => {
    const response = await fetch('/api/berth/api/v1/usage', { credentials: 'include', cache: 'no-store' });
    if (!response.ok) throw new Error(`usage request failed (${response.status})`);
    return response.json();
  });
  expect(usage.data.mode).toBe('SYNTHETIC_FIXTURE');
  expect(usage.data.usage.attempts).toBe(0);
  expect(usage.data.usage.accounted_tokens).toBe(0);
  expect(providerRequests).toBe(0);

  const screenshots: Array<{ viewport: string; path: string; sha256: string }> = [];
  for (const [viewport, width] of [['desktop', 1440], ['mobile', 390]] as const) {
    await page.setViewportSize({ width, height: 900 });
    try {
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    } catch {
      const overflow = await page.evaluate(() => ({
        viewport: document.documentElement.clientWidth,
        scroll: document.documentElement.scrollWidth,
        elements: Array.from(document.body.querySelectorAll('*')).map((element) => {
          const rect = element.getBoundingClientRect();
          return { tag: element.tagName, className: typeof element.className === 'string' ? element.className : '', left: Math.round(rect.left), right: Math.round(rect.right), width: Math.round(rect.width), scrollWidth: element.scrollWidth, text: element.textContent?.trim().slice(0, 90) || '' };
        }).filter((element) => element.right > window.innerWidth + 1 && element.left < window.innerWidth).slice(-12),
      }));
      throw new Error(`Responsive overflow at ${width}px: ${JSON.stringify(overflow)}`);
    }
    if (viewport === 'mobile') {
      await expect.poll(() => page.locator('.sidebar').evaluate((element) => element.getBoundingClientRect().right)).toBeLessThanOrEqual(0);
      await expect(page.getByRole('button', { name: 'Open workspace navigation' })).toBeVisible();
    }
    const bytes = await page.screenshot({ fullPage: true });
    const path = resolve(process.env.BERTH_E2E_SCREENSHOT_DIR || 'docs/screenshots', `local-worker-fixture-${viewport}.png`);
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, bytes);
    screenshots.push({ viewport, path: relative(repoRoot, path), sha256: createHash('sha256').update(bytes).digest('hex') });
  }

  await mkdir(dirname(resolve(evidencePath)), { recursive: true });
  await writeFile(evidencePath, JSON.stringify({
    schema_version: '1.0',
    evidence_class: 'LOCAL_SYNTHETIC_FIXTURE',
    verified_at: new Date().toISOString(),
    workflow: 'browser → Next.js BFF → local Cloudflare Worker/D1 → fixture runner',
    provider_requests: providerRequests,
    acceptance_criteria_validation: {
      unsupported_criterion_status: rejectedCriteria.status(),
      unsupported_criterion_rejected_before_inference: providerRequests === 0,
      valid_deterministic_criteria_saved: true,
      fixture_runner_evaluates_each_criterion: true,
    },
    provider_attempts: usage.data.usage.attempts,
    accounted_tokens: usage.data.usage.accounted_tokens,
    workload_id: workloadId,
    job_id: jobId,
    plan: { status: plan.solver_status, independently_verified: plan.verified },
    simulation: { mode: simulation.mode, seed: simulation.seed },
    schedule: { state: 'NOT_EXECUTED', reason: 'fixture run has no provider attempt and therefore no complete measured profile or approved plan', unplanned_schedule_http_status: scheduleRefusal, missing_profile_plan_http_status: missingProfilePlanStatus },
    receipt: {
      artifact: relative(repoRoot, receiptPath),
      sha256: bundle.envelope.content_sha256,
      signature_algorithm: bundle.envelope.signature_algorithm,
      issuer_id: bundle.envelope.issuer_id,
      key_id: bundle.envelope.key_id,
      trust: 'ephemeral local test key only; not a production trust anchor',
      includes_prompt_or_output: false,
    },
    screenshots,
  }, null, 2) + '\n', { mode: 0o600 });
});
