import AxeBuilder from '@axe-core/playwright';
import { expect, Page, test } from '@playwright/test';

type Calls = {
  registrations: Array<{ body: any; idempotencyKey: string | undefined }>;
  credentials: Array<{ method: string; body: any; csrf: string | undefined }>;
  budgets: Array<{ body: any; csrf: string | undefined }>;
  confirmations: Array<{ body: any; csrf: string | undefined }>;
  recoveries: Array<{ body: any; idempotencyKey: string | undefined }>;
  rotations: Array<{ body: any; csrf: string | undefined }>;
  providerRequests: number;
  authenticated: boolean;
  csrf: string;
};

async function mockRegistrationApi(page: Page, state: Calls) {
  await page.route('https://api.cortensor.app/**', async (route) => {
    state.providerRequests += 1;
    await route.abort();
  });
  await page.route('**/api/**', async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname.split('/api/v1/')[1];
    const json = (data: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify({ data }) });
    if (path === 'auth/register' && request.method() === 'POST') {
      const body = request.postDataJSON();
      state.registrations.push({ body, idempotencyKey: request.headers()['idempotency-key'] });
      state.authenticated = true;
      return json({
        workspace: { id: 'workspace-self-001', label: body.workspace_label },
        membership: { id: 'member-self-owner', role: 'owner' },
        access_key: 'berth_mem_fixture_once_opaque',
        recovery_code: 'berth_recovery_fixture_once_opaque',
        access_key_disclosure: 'ONCE',
        access_key_confirmed: false,
        execution_enabled: false,
        request_cap: 0,
        token_cap: 0,
        provider_entitlement_status: 'UNKNOWN',
        provider_quota_status: 'UNKNOWN',
        next_step: 'configure_provider',
      }, 201);
    }
    if (path === 'auth/credential/confirm' && request.method() === 'POST') {
      state.confirmations.push({ body: request.postDataJSON(), csrf: request.headers()['x-berth-csrf'] });
      return json({ workspace_id: 'workspace-self-001', access_key_confirmed: true, execution_enabled: false });
    }
    if (path === 'auth/credential/rotate' && request.method() === 'POST') {
      state.rotations.push({ body: request.postDataJSON(), csrf: request.headers()['x-berth-csrf'] });
      state.csrf = 'csrf-rotated-fixture-value';
      return json({ workspace_id: 'workspace-self-001', access_key: 'berth_mem_rotated_once_opaque', recovery_code: 'berth_recovery_rotated_once_opaque', access_key_disclosure: 'ONCE', access_key_confirmed: false, execution_enabled: false, csrf: state.csrf });
    }
    if (path === 'auth/recover' && request.method() === 'POST') {
      state.recoveries.push({ body: request.postDataJSON(), idempotencyKey: request.headers()['idempotency-key'] });
      state.authenticated = true;
      return json({
        workspace: { id: 'workspace-self-001', label: 'Research engineering' },
        membership: { id: 'member-self-owner', role: 'owner' },
        access_key: 'berth_mem_recovered_once_opaque',
        recovery_code: 'berth_recovery_replaced_once_opaque',
        access_key_disclosure: 'ONCE',
        access_key_confirmed: false,
        execution_enabled: false,
        request_cap: 0,
        token_cap: 0,
        provider_entitlement_status: 'UNKNOWN',
        provider_quota_status: 'UNKNOWN',
        csrf: 'csrf-fixture-value',
      });
    }
    if (path === 'session' && request.method() === 'GET') {
      return json(state.authenticated ? { role: 'owner', workspace_id: 'workspace-self-001', workspace_label: 'Research engineering', csrf: state.csrf } : null);
    }
    if (path?.endsWith('/credentials/cortensor') && request.method() === 'POST') {
      state.credentials.push({ method: request.method(), body: request.postDataJSON(), csrf: request.headers()['x-berth-csrf'] });
      return json({ provider: 'cortensor', configured: true, enabled: false, eligible_models: ['oss-20b'] });
    }
    if (path?.endsWith('/budget') && request.method() === 'PUT') {
      state.budgets.push({ body: request.postDataJSON(), csrf: request.headers()['x-berth-csrf'] });
      return json({ ...request.postDataJSON(), enabled: true, provider_entitlement_status: 'USER_ATTESTED_NOT_INDEPENDENTLY_VERIFIED', provider_quota_status: 'UNKNOWN' });
    }
    if (path === 'usage') return json({ mode: 'WORKSPACE', grant: { attempts: 0, tokens: 0 }, usage: { attempts: 0, accounted_tokens: 0, unknown_attempts: 0 }, attempts: [], provider_snapshot: null });
    if (path === 'workloads' || path === 'jobs' || path === 'evidence' || path === 'schedules' || path === 'demand-contracts' || path === 'profiles' || path === 'queue/dead-letters' || path === 'evidence-plans') return json([]);
    return json({});
  });
}

function freshCalls(): Calls {
  return { registrations: [], credentials: [], budgets: [], confirmations: [], recoveries: [], rotations: [], providerRequests: 0, authenticated: false, csrf: 'csrf-fixture-value' };
}

async function auditMobile(page: Page) {
  await page.setViewportSize({ width: 390, height: 844 });
  const width = await page.evaluate(() => ({ document: document.documentElement.scrollWidth, body: document.body.scrollWidth }));
  expect(width.document).toBeLessThanOrEqual(390);
  expect(width.body).toBeLessThanOrEqual(390);
  const audit = await new AxeBuilder({ page }).analyze();
  expect(audit.violations.map((violation) => ({ id: violation.id, targets: violation.nodes.map((node) => node.target) }))).toEqual([]);
}

test('self-service registration creates a private zero-budget workspace without a provider', async ({ page }) => {
  const state = freshCalls();
  await mockRegistrationApi(page, state);
  await page.goto('/register');

  const workspaceName = page.getByLabel('Workspace name');
  const createWorkspace = page.getByRole('button', { name: 'Create workspace' });
  await workspaceName.fill('ab');
  await expect(createWorkspace).toBeDisabled();
  await workspaceName.fill('Research engineering');
  await expect(createWorkspace).toBeEnabled();
  await createWorkspace.click();
  await expect(page.getByRole('heading', { name: 'Save your access key.' })).toBeVisible();
  await expect(page.getByLabel('Workspace owner access key')).toHaveValue('berth_mem_fixture_once_opaque');
  await expect(page.getByLabel('Workspace recovery code')).toHaveValue('berth_recovery_fixture_once_opaque');
  await auditMobile(page);
  expect(state.registrations).toHaveLength(1);
  expect(state.registrations[0].body).toEqual({ workspace_label: 'Research engineering' });
  expect(state.registrations[0].idempotencyKey).toMatch(/^[\x21-\x7e]{16,128}$/);
  expect(await page.evaluate(() => sessionStorage.getItem('berth.registration.idempotency'))).toBe(state.registrations[0].idempotencyKey);

  await page.getByRole('checkbox', { name: /I saved both the owner access key and recovery code/ }).check();
  await page.getByRole('button', { name: 'Continue to provider setup' }).click();
  await expect(page.getByRole('heading', { name: 'Choose how to continue.' })).toBeVisible();
  expect(state.confirmations).toEqual([{ body: { confirmed: true }, csrf: 'csrf-fixture-value' }]);
  expect(await page.evaluate(() => sessionStorage.getItem('berth.registration.idempotency'))).toBeNull();
  await expect(page.getByText('0 initially')).toHaveCount(2);
  await expect(page.getByText('Provider entitlement')).toBeVisible();
  await page.getByRole('button', { name: 'Continue without a provider' }).click();
  await expect(page).toHaveURL(/\/app\/overview$/);
  await expect(page.getByRole('heading', { name: 'Inference operations' })).toBeVisible();

  expect(state.credentials).toHaveLength(0);
  expect(state.budgets).toHaveLength(0);
  expect(state.confirmations).toHaveLength(1);
  expect(state.providerRequests).toBe(0);
  const storage = await page.evaluate(() => ({ local: JSON.stringify(localStorage), session: JSON.stringify(sessionStorage) }));
  expect(storage.local + storage.session).not.toContain('berth_mem_fixture_once_opaque');
  expect(storage.local + storage.session).not.toContain('berth_recovery_fixture_once_opaque');
});

test('BYOK requires explicit consent and saves only workspace-scoped caps', async ({ page }) => {
  const state = freshCalls();
  await mockRegistrationApi(page, state);
  await page.goto('/register');

  await page.getByLabel('Workspace name').fill('Personal lab');
  await page.getByRole('button', { name: 'Create workspace' }).click();
  await page.getByRole('checkbox', { name: /I saved both the owner access key and recovery code/ }).check();
  await page.getByRole('button', { name: 'Continue to provider setup' }).click();
  const connect = page.getByRole('button', { name: /Connect and authorize bounded use/ });
  await expect(connect).toBeDisabled();
  await auditMobile(page);

  await page.getByLabel('Your Cortensor Portal API key').fill('cortensor_workspace_fixture_key');
  await page.getByLabel('Maximum requests for this workspace').fill('2');
  await page.getByLabel('Maximum tokens for this workspace').fill('2048');
  await page.getByRole('checkbox', { name: /I have checked that this key belongs to my eligible free-plan account/ }).check();
  await page.getByRole('checkbox', { name: /I explicitly authorize inference for this workspace/ }).check();
  await page.getByRole('checkbox', { name: /I understand Cortensor controls any charges associated with my key/ }).check();
  await expect(connect).toBeEnabled();
  await connect.click();

  await expect(page.getByRole('heading', { name: 'Workspace setup is ready.' })).toBeVisible();
  await expect(page.getByText('Provider entitlement', { exact: true })).toBeVisible();
  await expect(page.getByText('Unknown', { exact: true })).toHaveCount(2);
  expect(state.credentials).toEqual([{ method: 'POST', body: { api_key: 'cortensor_workspace_fixture_key' }, csrf: 'csrf-fixture-value' }]);
  expect(state.budgets).toHaveLength(1);
  expect(state.budgets[0].body).toEqual({
    request_cap: 2,
    token_cap: 2048,
    enabled: true,
    provider_free_plan_confirmed: true,
    consent_execution: true,
    accept_provider_billing_risk: true,
  });
  expect(state.budgets[0].csrf).toBe('csrf-fixture-value');
  expect(state.providerRequests).toBe(0);
  expect(state.confirmations).toHaveLength(1);
  const storage = await page.evaluate(() => ({ local: JSON.stringify(localStorage), session: JSON.stringify(sessionStorage) }));
  expect(storage.local + storage.session).not.toContain('cortensor_workspace_fixture_key');
  expect(storage.local + storage.session).not.toContain('berth_mem_fixture_once_opaque');
  expect(storage.local + storage.session).not.toContain('berth_recovery_fixture_once_opaque');
});

test('signed-out recovery rotates both one-time credentials and confirms secure storage', async ({ page }) => {
  const state = freshCalls();
  await mockRegistrationApi(page, state);
  await page.goto('/recover');
  await page.getByLabel('Workspace ID').fill('workspace-self-001');
  await page.getByLabel('One-time recovery code').fill('berth_recovery_old_once_opaque');
  await page.getByRole('button', { name: /Recover workspace access/ }).click();
  await expect(page.getByRole('heading', { name: 'Save your new access credentials.' })).toBeVisible();
  await auditMobile(page);
  expect(state.recoveries).toHaveLength(1);
  expect(state.recoveries[0].body).toEqual({ workspace_id: 'workspace-self-001', recovery_code: 'berth_recovery_old_once_opaque' });
  expect(state.recoveries[0].idempotencyKey).toMatch(/^[\x21-\x7e]{16,128}$/);
  expect(await page.evaluate(() => sessionStorage.getItem('berth.recovery.idempotency'))).toBe(state.recoveries[0].idempotencyKey);
  await expect(page.getByLabel('New owner access key')).toHaveValue('berth_mem_recovered_once_opaque');
  await expect(page.getByLabel('New recovery code')).toHaveValue('berth_recovery_replaced_once_opaque');
  await page.getByRole('checkbox', { name: /I saved both new credentials securely/ }).check();
  await page.getByRole('button', { name: /Confirm and open workspace/ }).click();
  await expect(page).toHaveURL(/\/app\/overview$/);
  expect(state.confirmations).toEqual([{ body: { confirmed: true }, csrf: 'csrf-fixture-value' }]);
  expect(await page.evaluate(() => sessionStorage.getItem('berth.recovery.idempotency'))).toBeNull();
  const storage = await page.evaluate(() => ({ local: JSON.stringify(localStorage), session: JSON.stringify(sessionStorage) }));
  expect(storage.local + storage.session).not.toContain('berth_mem_recovered_once_opaque');
  expect(storage.local + storage.session).not.toContain('berth_recovery_replaced_once_opaque');
});

test('workspace owner can rotate recovery credentials from private settings', async ({ page }) => {
  const state = freshCalls();
  await mockRegistrationApi(page, state);
  await page.goto('/register');
  await page.getByLabel('Workspace name').fill('Owner key rotation lab');
  await page.getByRole('button', { name: 'Create workspace' }).click();
  await page.getByRole('checkbox', { name: /I saved both the owner access key and recovery code/ }).check();
  await page.getByRole('button', { name: 'Continue to provider setup' }).click();
  await page.getByRole('button', { name: 'Continue without a provider' }).click();
  await page.getByRole('button', { name: 'Settings & permissions' }).click();
  await auditMobile(page);
  await page.getByRole('button', { name: 'Rotate owner key and recovery code' }).click();
  await page.getByRole('button', { name: 'Confirm and rotate credentials' }).click();
  await expect(page.getByLabel('New owner access key')).toHaveValue('berth_mem_rotated_once_opaque');
  await expect(page.getByLabel('New recovery code')).toHaveValue('berth_recovery_rotated_once_opaque');
  expect(state.rotations).toEqual([{ body: {}, csrf: 'csrf-fixture-value' }]);
  await page.getByRole('checkbox', { name: /I saved both new credentials securely/ }).check();
  await page.getByRole('button', { name: 'Confirm saved credentials' }).click();
  await expect(page.getByText(/Replacement credentials confirmed/)).toBeVisible();
  expect(state.confirmations.at(-1)).toEqual({ body: { confirmed: true }, csrf: 'csrf-rotated-fixture-value' });
  const storage = await page.evaluate(() => ({ local: JSON.stringify(localStorage), session: JSON.stringify(sessionStorage) }));
  expect(storage.local + storage.session).not.toContain('berth_mem_rotated_once_opaque');
  expect(storage.local + storage.session).not.toContain('berth_recovery_rotated_once_opaque');
});
