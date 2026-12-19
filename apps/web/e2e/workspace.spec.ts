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
  workspaces: Array<Record<string, any>>;
  members: Array<Record<string, any>>;
  invitations: Array<Record<string, any>>;
  budget: Record<string, any> | null;
  cortensorCredential: Record<string, any> | null;
  createdInvitationCount: number;
  authWorkspace: string;
};

const fixtureUsage = {
  mode: 'SYNTHETIC_FIXTURE',
  // Match the currently authorized ceiling while keeping all displayed
  // counts explicitly synthetic and isolated from the production D1 ledger.
  grant: { attempts: 30, tokens: 100_000 },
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
    workspaces: [],
    members: [],
    invitations: [],
    budget: null,
    cortensorCredential: null,
    createdInvitationCount: 0,
    authWorkspace: 'owner',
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
      return json(state.authenticated ? { role: 'owner', workspace_id: state.authWorkspace, csrf: 'fixture-csrf' } : null);
    }
    if (path === '/api/v1/auth/login' && request.method() === 'POST') {
      state.authenticated = true;
      state.authWorkspace = 'owner';
      return json({ role: 'owner', workspace_id: 'owner', csrf: 'fixture-csrf' });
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
    if (path === '/api/v1/workspaces' && request.method() === 'GET') return json(state.workspaces);
    if (path === '/api/v1/workspaces' && request.method() === 'POST') {
      const body = request.postDataJSON() as Record<string, any>;
      const result = { id: 'fixture-team-001', label: body.label, role: 'owner', member_id: 'fixture-member-owner', credential: 'fixture-workspace-token-once' };
      state.workspaces = [
        { id: 'owner', label: 'Account owner workspace', created_at: '2026-01-01T00:00:00.000Z', disabled_at: null },
        { id: result.id, label: result.label, created_at: '2026-12-17T00:00:00.000Z', disabled_at: null },
      ];
      state.members = [
        { id: result.member_id, role: 'owner', created_at: '2026-12-17T00:00:00.000Z', revoked_at: null },
        { id: 'fixture-member-operator', role: 'operator', created_at: '2026-12-16T00:00:00.000Z', revoked_at: null },
      ];
      state.budget = { workspace_id: result.id, scope: 'WORKSPACE_ONLY', enabled: false, request_cap: 0, token_cap: 0, usage: { attempts: 0, accounted_tokens: 0, unknown_holds: 0 }, available: { attempts: 0, tokens: 0 } };
      state.cortensorCredential = { provider: 'cortensor', configured: false, enabled: false, eligible_models: [] };
      return json(result, 201);
    }
    if (path === '/api/v1/workspaces/fixture-team-001/members' && request.method() === 'GET') return json(state.members);
    if (path === '/api/v1/workspaces/fixture-team-001/invitations' && request.method() === 'GET') return json(state.invitations);
    if (path === '/api/v1/workspaces/fixture-team-001/invitations' && request.method() === 'POST') {
      const body = request.postDataJSON() as Record<string, any>;
      state.createdInvitationCount += 1;
      const invite = { id: 'fixture-invite-001', role: body.role, created_at: '2026-12-17T00:00:00.000Z', expires_at: '2026-12-18T00:00:00.000Z', state: 'PENDING' };
      state.invitations = [invite];
      return json({ ...invite, invite_id: invite.id, invite_token: 'fixture-invite-token-once' }, 201);
    }
    if (path === '/api/v1/workspaces/fixture-team-001/budget' && request.method() === 'GET') return json(state.budget);
    if (path === '/api/v1/workspaces/fixture-team-001/budget' && request.method() === 'PUT') {
      const body = request.postDataJSON() as Record<string, any>;
      state.budget = { ...state.budget, ...body, usage: { attempts: 0, accounted_tokens: 0, unknown_holds: 0 }, available: { attempts: body.request_cap, tokens: body.token_cap } };
      return json(state.budget);
    }
    if (path === '/api/v1/workspaces/fixture-team-001/credentials/cortensor' && request.method() === 'GET') return json(state.cortensorCredential);
    if (path === '/api/v1/workspaces/fixture-team-001/credentials/cortensor' && request.method() === 'POST') {
      expect(request.postDataJSON()).toEqual({ api_key: 'fixture-secret-key-value-123456' });
      state.cortensorCredential = { provider: 'cortensor', configured: true, enabled: true, verified_at: '2026-12-17T00:00:00.000Z', eligible_models: ['oss-20b'] };
      return json(state.cortensorCredential);
    }
    if (path === '/api/v1/workspaces/fixture-team-001/credentials/cortensor/revoke' && request.method() === 'POST') {
      state.cortensorCredential = { provider: 'cortensor', configured: false, enabled: false, eligible_models: [] };
      if (state.budget) state.budget = { ...state.budget, enabled: false };
      return json(state.cortensorCredential);
    }
    if (path === '/api/v1/workspace-memberships/fixture-member-owner/role' && request.method() === 'PUT') return json({ member_id: 'fixture-member-owner', role: 'owner' });
    if (path === '/api/v1/workspace-memberships/fixture-member-operator/role' && request.method() === 'PUT') {
      const body = request.postDataJSON() as Record<string, any>;
      state.members = [{ id: 'fixture-member-operator', role: body.role, created_at: '2026-12-16T00:00:00.000Z' }];
      return json({ member_id: 'fixture-member-operator', role: body.role });
    }
    if (path === '/api/v1/workspaces/fixture-team-001/export') return json({ schema_version: '1.0', workspace_id: 'fixture-team-001', workloads: [], jobs: [], plans: [], profiles: [], receipts: [], contracts: [] });
    if (path === '/api/v1/workspace-memberships/fixture-member-operator/revoke' && request.method() === 'POST') {
      state.members = state.members.map((member) => member.id === 'fixture-member-operator' ? { ...member, revoked_at: '2026-12-17T00:00:00.000Z' } : member);
      return json({ member_id: 'fixture-member-operator', revoked: true });
    }
    if (path === '/api/v1/workspaces/fixture-team-001/invitations/fixture-invite-001/revoke' && request.method() === 'POST') {
      state.invitations = state.invitations.map((invite) => ({ ...invite, revoked_at: '2026-12-17T00:00:00.000Z', state: 'REVOKED' }));
      return json({ invite_id: 'fixture-invite-001', revoked: true });
    }
    if (path === '/api/v1/auth/switch-workspace' && request.method() === 'POST') {
      state.authWorkspace = 'fixture-team-001';
      return json({ workspace_id: state.authWorkspace, role: 'owner', csrf: 'fixture-csrf-workspace' });
    }
    return json({ error: 'Unexpected fixture route' }, 404);
  });

  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Know what ran. See what it used.' })).toBeVisible();
  await expect(page.getByRole('link', { name: /Create workspace/i })).toHaveAttribute('href', '/register');
  await expect(page.getByRole('link', { name: 'Workspace sign in' })).toHaveAttribute('href', '/sign-in');
  const publicAccessibility = await new AxeBuilder({ page }).analyze();
  expect(publicAccessibility.violations, JSON.stringify(publicAccessibility.violations.map((violation) => ({ id: violation.id, help: violation.help, nodes: violation.nodes.map((node) => ({ target: node.target, summary: node.failureSummary })) })), null, 2)).toEqual([]);
  await page.goto('/sign-in');
  const password = page.getByLabel('Workspace access or invitation key');
  await expect(password).toBeVisible();
  await expect(page.getByRole('link', { name: 'Create a workspace' })).toHaveAttribute('href', '/register');
  await expect(page.getByRole('link', { name: 'Recover workspace access' })).toHaveAttribute('href', '/recover');
  await expect(page.getByRole('link', { name: 'Accept invitation securely' })).toHaveAttribute('href', '/invitation');
  await expect(page.getByRole('link', { name: 'Explore the credential-free showcase' })).toHaveAttribute('href', '/showcase');
  const signInAccessibility = await new AxeBuilder({ page }).analyze();
  expect(signInAccessibility.violations, JSON.stringify(signInAccessibility.violations.map((violation) => ({ id: violation.id, help: violation.help, nodes: violation.nodes.map((node) => ({ target: node.target, summary: node.failureSummary })) })), null, 2)).toEqual([]);
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'BERTH' })).toBeFocused();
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
  await page.getByLabel('Documentation workload').selectOption('fixture-workload-001');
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
  await expect(page.getByRole('heading', { name: 'Workspace management' })).toBeVisible();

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

    // Save reproducible, sanitized captures of every authenticated surface.
    // These browser sessions use controlled fixtures and never contact the
    // production provider or expose real workspace data.
    const sectionSlug = label.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    const visualDir = join(process.cwd(), '..', '..', 'docs', 'screenshots', 'berth-ui-redesign-20261218');
    await mkdir(visualDir, { recursive: true });
    for (const width of [390, 768, 1024, 1440, 1920]) {
      await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
      if (width === 390) {
        const sidebar = page.locator('.sidebar');
        if (await sidebar.evaluate((element) => element.classList.contains('open'))) {
          await page.getByRole('button', { name: 'Close workspace navigation' }).click();
        }
        await expect.poll(() => sidebar.evaluate((element) => element.getBoundingClientRect().right), `${label} mobile navigation should settle off canvas`).toBeLessThanOrEqual(0);
      }
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth), `${label} viewport overflow at ${width}px`).toBeLessThanOrEqual(width);
      const titleBox = await page.getByRole('heading', { level: 1, name: heading, exact: true }).boundingBox();
      expect(titleBox?.x ?? -1, `${label} heading is clipped at ${width}px`).toBeGreaterThanOrEqual(0);
      const titleRight = titleBox ? titleBox.x + titleBox.width : width + 1;
      expect(titleRight, `${label} heading is clipped at ${width}px`).toBeLessThanOrEqual(width);
      if (width === 390 || width === 1440 || (width === 768 && ['Overview', 'Workloads'].includes(label))) {
        const screenshot = await page.screenshot();
        await testInfo.attach(`workspace-${sectionSlug}-${width}`, { body: screenshot, contentType: 'image/png' });
        await writeFile(join(visualDir, `workspace-${sectionSlug}-${width}.png`), screenshot);
      }
    }
    const mobileAccessibility = await new AxeBuilder({ page }).analyze();
    expect(mobileAccessibility.violations, `${label} mobile axe: ${JSON.stringify(mobileAccessibility.violations.map((violation) => ({ id: violation.id, targets: violation.nodes.map((node) => node.target) })))}`).toEqual([]);
    await page.setViewportSize({ width: 1440, height: 900 });
  }

  // Exercise the account-owner workspace provisioning and onboarding controls.
  await page.getByLabel('Workspace name').fill('Research team');
  await page.getByRole('button', { name: /Create isolated workspace/ }).click();
  await expect(page.getByRole('heading', { name: 'Research team' })).toBeVisible();
  const oneTimeWorkspaceKey = page.locator('#issued-once-token');
  await expect(oneTimeWorkspaceKey).toHaveValue('fixture-workspace-token-once');
  await expect(page.locator('body')).not.toContainText('fixture-workspace-token-once');
  await expect(page).not.toHaveURL(/fixture-workspace-token-once/);
  await page.getByRole('button', { name: 'Clear token' }).click();
  await expect(oneTimeWorkspaceKey).toHaveCount(0);

  await page.getByLabel('Invite developer as').selectOption('viewer');
  await page.getByRole('button', { name: 'Create invitation' }).click();
  await expect(page.locator('#issued-once-token')).toHaveValue('fixture-invite-token-once');
  await expect(page.locator('body')).not.toContainText('fixture-invite-token-once');
  await expect(page).not.toHaveURL(/fixture-invite-token-once/);
  await page.getByRole('button', { name: 'Clear token' }).click();
  await page.locator('#member-role-fixture-member-operator').selectOption('viewer');
  await expect.poll(() => state.members.find((member) => member.id === 'fixture-member-operator')?.role).toBe('viewer');
  page.once('dialog', (dialog) => dialog.accept());
  await page.getByRole('button', { name: 'Revoke invite' }).click();
  await expect.poll(() => state.invitations[0]?.state).toBe('REVOKED');
  page.once('dialog', (dialog) => dialog.accept());
  await page.getByRole('button', { name: 'Revoke', exact: true }).click();
  await expect.poll(() => state.members.find((member) => member.id === 'fixture-member-operator')?.revoked_at).toBeTruthy();

  const cortensorKey = page.getByLabel('Cortensor API key');
  await cortensorKey.fill('fixture-secret-key-value-123456');
  await page.getByRole('button', { name: 'Verify and save key' }).click();
  await expect(cortensorKey).toHaveValue('');
  await expect(page.locator('body')).not.toContainText('fixture-secret-key-value-123456');
  await page.getByLabel('Cumulative request allowance').fill('4');
  await page.getByLabel('Cumulative token allowance').fill('24000');
  await page.getByLabel('Enable workspace inference').check();
  await page.getByLabel(/I checked that this key belongs to my eligible free-plan account/).check();
  await page.getByLabel('I explicitly authorize inference within this workspace’s limits.').check();
  await page.getByLabel('I understand Cortensor controls charges associated with my key; BERTH does not buy provider service.').check();
  await page.getByRole('button', { name: 'Save workspace budget' }).click();
  await expect.poll(() => state.budget?.enabled).toBe(true);
  await expect.poll(() => state.budget?.provider_free_plan_confirmed).toBe(true);
  page.once('dialog', (dialog) => dialog.accept());
  await page.getByRole('button', { name: 'Revoke credential' }).click();
  await expect(page.getByText('NOT CONFIGURED', { exact: true })).toBeVisible();
  await expect.poll(() => state.budget?.enabled).toBe(false);

  const workspaceScreenshotDir = join(process.cwd(), '..', '..', 'docs', 'screenshots', 'berth-ui-redesign-20261218');
  await mkdir(workspaceScreenshotDir, { recursive: true });
  for (const width of [1920, 1440, 1024, 768, 390]) {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth), `workspace management overflow at ${width}px`).toBeLessThanOrEqual(width);
    if ([1440, 768, 390].includes(width)) {
      const audit = await new AxeBuilder({ page }).analyze();
      expect(audit.violations, `workspace management Axe at ${width}px: ${JSON.stringify(audit.violations.map((violation) => ({ id: violation.id, nodes: violation.nodes.map((node) => node.target) })))}`).toEqual([]);
    }
    if ([1920, 1440, 1024, 768, 390].includes(width)) {
      const screenshot = await page.screenshot();
      await testInfo.attach(`workspace-management-${width}`, { body: screenshot, contentType: 'image/png' });
      if (testInfo.project.name === 'chromium') {
        await writeFile(join(workspaceScreenshotDir, `berth-redesign-workspace-management-${width}.png`), screenshot);
      }
    }
  }
  await page.getByRole('heading', { name: 'Workspace budget' }).scrollIntoViewIfNeeded();
  if (testInfo.project.name === 'chromium') {
    await writeFile(join(workspaceScreenshotDir, 'berth-redesign-workspace-budget-390.png'), await page.screenshot());
  }
  await page.setViewportSize({ width: 1440, height: 900 });

  const workspaceDownloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export workspace data' }).click();
  const workspaceDownload = await workspaceDownloadPromise;
  const workspaceBundle = JSON.parse(await readFile((await workspaceDownload.path())!, 'utf8'));
  expect(workspaceBundle.workspace_id).toBe('fixture-team-001');
  expect(JSON.stringify(workspaceBundle)).not.toContain('fixture-secret-key-value-123456');
  expect(JSON.stringify(workspaceBundle)).not.toContain('fixture-invite-token-once');

  await page.getByRole('button', { name: /Account owner workspace/ }).click();
  await expect(page.getByRole('heading', { name: 'Account owner budget' })).toBeVisible();
  await page.getByRole('button', { name: /Research team/ }).click();
  await expect(page.getByRole('heading', { name: 'Research team' })).toBeVisible();

  page.once('dialog', (dialog) => dialog.accept());
  await page.getByRole('button', { name: 'Switch to workspace' }).click();
  await expect.poll(() => state.authWorkspace).toBe('fixture-team-001');
  await expect(page.getByText('Your session is scoped to this tenant.')).toBeVisible();

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.getByRole('button', { name: /Sign out/ }).click();
  await expect(page).toHaveURL(/\/sign-in$/);
  expect(state.authenticated).toBe(false);
  expect(providerRequests).toBe(0);
});

test('private console renews an active session and returns to sign-in after absolute expiry', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-18T10:00:00.000Z') });
  let renewals = 0;
  const session = { role: 'owner', workspace_id: 'owner', csrf: 'renewal-fixture-csrf',
    expires_at: '2026-12-18T18:00:00.000Z', absolute_expires_at: '2026-12-19T10:00:00.000Z' };
  const usage = { mode: 'SYNTHETIC_FIXTURE', grant: { attempts: 30, tokens: 100000 },
    usage: { attempts: 0, accounted_tokens: 0, unknown_attempts: 0 }, attempts: [], provider_snapshot: null };
  await page.route('**/api/**', async (route) => {
    const request = route.request();
    const pathname = new URL(request.url()).pathname;
    const path = pathname.slice(pathname.indexOf('/api/v1/'));
    const json = (data: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify({ data }) });
    if (path === '/api/v1/session') return json(session);
    if (path === '/api/v1/auth/refresh' && request.method() === 'POST') {
      renewals += 1;
      expect(request.headers()['x-berth-csrf']).toBe(session.csrf);
      const expiries = [null, '2026-12-19T01:00:00.000Z', '2026-12-19T08:00:00.000Z', '2026-12-19T10:00:00.000Z'];
      return renewals <= 3 ? json({ ...session, expires_at: expiries[renewals], absolute_expires_at: '2026-12-19T10:00:00.000Z' }) : json({ error: 'session reached its absolute lifetime' }, 401);
    }
    if (path === '/api/v1/usage') return json(usage);
    return json([]);
  });
  await page.goto('/app/overview');
  await expect(page.getByRole('heading', { name: 'Inference operations' })).toBeVisible();
  await page.clock.runFor(7 * 60 * 60 * 1000);
  await expect.poll(() => renewals).toBe(1);
  await page.clock.runFor(7 * 60 * 60 * 1000);
  await expect.poll(() => renewals).toBe(2);
  await page.clock.runFor(7 * 60 * 60 * 1000);
  await expect.poll(() => renewals).toBe(3);
  await page.clock.runFor(2 * 60 * 60 * 1000);
  await expect.poll(() => renewals).toBe(4);
  await expect(page.getByRole('heading', { name: 'Welcome back.' })).toBeVisible();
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
  await expect(page.getByLabel('Workspace access or invitation key')).toBeVisible();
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

test('synthetic workspace identities see separate budgets and receive cross-tenant denials', async ({ page }) => {
  let activeWorkspace = '';
  const tenants: Record<string, any> = {
    'workspace-a': { id: 'workspace-a', label: 'Synthetic Alpha', request_cap: 4, token_cap: 24000, attempts: 1, accounted_tokens: 5200, unknown_holds: 1200, credential: { configured: true, enabled: true, eligible_models: ['oss-20b'] } },
    'workspace-b': { id: 'workspace-b', label: 'Synthetic Beta', request_cap: 0, token_cap: 0, attempts: 0, accounted_tokens: 0, unknown_holds: 0, credential: { configured: false, enabled: false, eligible_models: [] } },
  };
  const fixtureUsageFor = (tenant: any) => ({
    mode: 'SYNTHETIC_FIXTURE',
    grant: null,
    workspace_budget: { scope: 'WORKSPACE_ONLY', request_cap: tenant.request_cap, token_cap: tenant.token_cap, enabled: tenant.request_cap > 0, available: { attempts: Math.max(0, tenant.request_cap - tenant.attempts), tokens: Math.max(0, tenant.token_cap - tenant.accounted_tokens) } },
    usage: { attempts: tenant.attempts, accounted_tokens: tenant.accounted_tokens, unknown_attempts: tenant.unknown_holds ? 1 : 0 },
    attempts: [], provider_snapshot: null,
  });
  await page.route('**/api/**', async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname.slice(new URL(request.url()).pathname.indexOf('/api/v1/'));
    const json = (data: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify({ data }) });
    if (path === '/api/v1/session') return json(activeWorkspace ? { role: 'owner', workspace_id: activeWorkspace, csrf: 'tenant-fixture-csrf' } : null);
    if (path === '/api/v1/auth/login' && request.method() === 'POST') {
      const password = (request.postDataJSON() as Record<string, string>).password;
      activeWorkspace = password === 'synthetic-a-membership-key' ? 'workspace-a' : password === 'synthetic-b-membership-key' ? 'workspace-b' : '';
      return activeWorkspace ? json({ role: 'owner', workspace_id: activeWorkspace, csrf: 'tenant-fixture-csrf' }) : route.fulfill({ status: 401, contentType: 'application/json', body: JSON.stringify({ error: 'invalid workspace credential' }) });
    }
    if (path === '/api/v1/auth/logout' && request.method() === 'POST') { activeWorkspace = ''; return json({ logged_out: true }); }
    if (path === '/api/v1/usage' && activeWorkspace) return json(fixtureUsageFor(tenants[activeWorkspace]));
    const workspacePath = path.match(/^\/api\/v1\/workspaces\/([^/]+)\/(members|invitations|budget|credentials\/cortensor|export)/);
    if (workspacePath) {
      const target = workspacePath[1];
      if (!activeWorkspace || target !== activeWorkspace) return route.fulfill({ status: 403, contentType: 'application/json', body: JSON.stringify({ error: 'workspace scope denied' }) });
      const tenant = tenants[target];
      if (workspacePath[2] === 'members') return json([{ id: `${target}-owner`, role: 'owner', created_at: '2026-12-17T00:00:00.000Z' }]);
      if (workspacePath[2] === 'invitations') return json([]);
      if (workspacePath[2] === 'budget') return json({ workspace_id: target, scope: 'WORKSPACE_ONLY', enabled: tenant.request_cap > 0, request_cap: tenant.request_cap, token_cap: tenant.token_cap, usage: { attempts: tenant.attempts, accounted_tokens: tenant.accounted_tokens, unknown_holds: tenant.unknown_holds }, available: { attempts: Math.max(0, tenant.request_cap - tenant.attempts), tokens: Math.max(0, tenant.token_cap - tenant.accounted_tokens) } });
      if (workspacePath[2] === 'credentials/cortensor') return json({ provider: 'cortensor', ...tenant.credential });
      if (workspacePath[2] === 'export') return json({ workspace_id: target, mode: 'SYNTHETIC_FIXTURE', workloads: [], profiles: [], plans: [], receipts: [], contracts: [] });
    }
    if (path === '/api/v1/workloads' || path === '/api/v1/jobs' || path === '/api/v1/evidence' || path === '/api/v1/schedules' || path === '/api/v1/demand-contracts' || path === '/api/v1/profiles' || path === '/api/v1/queue/dead-letters' || path === '/api/v1/evidence-plans') return json([]);
    if (path === '/api/v1/health') return json({ runner: 'READY' });
    return json({ error: 'unexpected fixture route' }, 404);
  });

  await page.goto('/sign-in');
  await page.getByLabel('Workspace access or invitation key').fill('synthetic-a-membership-key');
  await page.getByRole('button', { name: /Continue securely/ }).click();
  await expect(page).toHaveURL(/\/app\/overview$/);
  await page.getByRole('button', { name: 'Settings & permissions' }).click();
  await expect(page.getByRole('heading', { name: 'Current workspace' })).toBeVisible();
  await expect(page.getByText('workspace-a', { exact: true })).toBeVisible();
  await expect(page.getByText('5200', { exact: true })).toBeVisible();
  await expect(page.locator('body')).not.toContainText('Synthetic Beta');
  const denied = await page.evaluate(async () => fetch('/api/berth/api/v1/workspaces/workspace-b/budget', { credentials: 'include' }).then((response) => response.status));
  expect(denied).toBe(403);

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.getByRole('button', { name: /Sign out/ }).click();
  await page.getByLabel('Workspace access or invitation key').fill('synthetic-b-membership-key');
  await page.getByRole('button', { name: /Continue securely/ }).click();
  await page.getByRole('button', { name: 'Settings & permissions' }).click();
  await expect(page.getByText('workspace-b', { exact: true })).toBeVisible();
  await expect(page.getByText('0', { exact: true }).first()).toBeVisible();
  await expect(page.locator('body')).not.toContainText('Synthetic Alpha');
  await expect(page.getByText('NOT CONFIGURED', { exact: true })).toBeVisible();
  const reverseDenied = await page.evaluate(async () => fetch('/api/berth/api/v1/workspaces/workspace-a/export', { credentials: 'include' }).then((response) => response.status));
  expect(reverseDenied).toBe(403);
  const audit = await new AxeBuilder({ page }).analyze();
  expect(audit.violations, JSON.stringify(audit.violations.map((violation) => ({ id: violation.id, help: violation.help })), null, 2)).toEqual([]);
});

test('invitation onboarding accepts a one-time token without putting it in browser storage or URLs', async ({ page }, testInfo) => {
  const accepted: string[] = [];
  let loggedIn = false;
  await page.route('**/api/**', async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    const body = request.postDataJSON() as Record<string, unknown> | null;
    if (path.endsWith('/api/v1/auth/invitations/accept')) {
      accepted.push(String(body?.invite_token || ''));
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ data: { accepted: true, workspace_id: 'isolated-fixture', role: 'viewer' } }) });
    }
    if (path.endsWith('/api/v1/auth/login')) {
      expect(body?.password).toBe('fixture-private-invite-token');
      loggedIn = true;
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ data: { workspace_id: 'isolated-fixture', role: 'viewer', csrf: 'fixture-csrf' } }) });
    }
    return route.fulfill({ status: 404, contentType: 'application/json', body: JSON.stringify({ error: 'unexpected route' }) });
  });
  await page.goto('/invitation');
  await expect(page.getByRole('heading', { name: 'Accept your invitation.' })).toBeVisible();
  const invitationAccessibility = await new AxeBuilder({ page }).analyze();
  expect(invitationAccessibility.violations, JSON.stringify(invitationAccessibility.violations.map((violation) => ({ id: violation.id, help: violation.help, nodes: violation.nodes.map((node) => ({ target: node.target, summary: node.failureSummary })) })), null, 2)).toEqual([]);
  const invitationScreenshotDir = join(process.cwd(), '..', '..', 'docs', 'screenshots', 'berth-ui-redesign-20261218');
  await mkdir(invitationScreenshotDir, { recursive: true });
  await page.setViewportSize({ width: 1440, height: 900 });
  if (testInfo.project.name === 'chromium') {
    await writeFile(join(invitationScreenshotDir, 'berth-redesign-invitation-1440.png'), await page.screenshot());
  }
  await page.setViewportSize({ width: 390, height: 844 });
  const invitationMobileScreenshot = await page.screenshot();
  await testInfo.attach('invitation-onboarding-mobile', { body: invitationMobileScreenshot, contentType: 'image/png' });
  if (testInfo.project.name === 'chromium') {
    await writeFile(join(invitationScreenshotDir, 'berth-redesign-invitation-390.png'), invitationMobileScreenshot);
  }
  const token = page.getByLabel('One-time invitation token');
  await token.fill('fixture-private-invite-token');
  await page.getByRole('button', { name: /Accept and open workspace/ }).click();
  await expect.poll(() => accepted.length).toBe(1);
  await expect.poll(() => loggedIn).toBe(true);
  await expect(page).toHaveURL(/\/app\/overview$/);
  expect(accepted[0]).toBe('fixture-private-invite-token');
  expect(page.url()).not.toContain('fixture-private-invite-token');
  expect(await page.evaluate(() => Object.keys(localStorage).length + Object.keys(sessionStorage).length)).toBe(0);
});
