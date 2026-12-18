'use client';

import { FormEvent, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';

const API = process.env.NEXT_PUBLIC_BERTH_API_URL || '/api/berth';
const IDEMPOTENCY_STORAGE_KEY = 'berth.registration.idempotency';
type Stage = 'workspace' | 'access-key' | 'provider' | 'ready';
type Registration = {
  workspace: { id: string; label: string };
  membership: { id: string; role: string };
  access_key: string;
  recovery_code: string;
  access_key_disclosure: 'ONCE';
  execution_enabled: boolean;
  request_cap: 0;
  token_cap: 0;
  provider_entitlement_status: 'UNKNOWN';
  provider_quota_status: 'UNKNOWN';
};

async function request(path: string, init: RequestInit = {}) {
  const response = await fetch(API + path, {
    ...init,
    credentials: 'include',
    cache: 'no-store',
    headers: { 'content-type': 'application/json', ...(init.headers as Record<string, string> || {}) },
  });
  const payload = await response.json().catch(() => ({ error: 'BERTH returned an unreadable response.' }));
  if (!response.ok) {
    const failure = new Error(payload.error || `Request failed (${response.status}).`) as Error & { status?: number };
    failure.status = response.status;
    throw failure;
  }
  return Object.prototype.hasOwnProperty.call(payload, 'data') ? payload.data : payload;
}

export default function RegistrationFlow() {
  const router = useRouter();
  const [stage, setStage] = useState<Stage>('workspace');
  const [workspaceLabel, setWorkspaceLabel] = useState('');
  const [registration, setRegistration] = useState<Registration | null>(null);
  const [savedAccessKey, setSavedAccessKey] = useState(false);
  const [providerKey, setProviderKey] = useState('');
  const [requestCap, setRequestCap] = useState(3);
  const [tokenCap, setTokenCap] = useState(4096);
  const [freePlanConfirmed, setFreePlanConfirmed] = useState(false);
  const [usageConsent, setUsageConsent] = useState(false);
  const [billingRiskAccepted, setBillingRiskAccepted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [copied, setCopied] = useState(false);
  const [recoveryRotation, setRecoveryRotation] = useState(false);
  const [confirmRotation, setConfirmRotation] = useState(false);
  const csrf = useRef<string | undefined>(undefined);
  const idempotencyKey = useRef<string | undefined>(undefined);

  async function submitWorkspace(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true); setError(''); setNotice('');
    // Reuse one key if the browser can retry an ambiguous network response.
    // Idempotency-Key is not an authentication secret. Keep this temporary
    // request identifier in sessionStorage so a lost response can be retried
    // with the exact same key after a page reload. The access and recovery
    // credentials are never written to either browser storage area.
    idempotencyKey.current ||= sessionStorage.getItem(IDEMPOTENCY_STORAGE_KEY) || crypto.randomUUID();
    sessionStorage.setItem(IDEMPOTENCY_STORAGE_KEY, idempotencyKey.current);
    try {
      const result = await request('/api/v1/auth/register', {
        method: 'POST',
        headers: { 'idempotency-key': idempotencyKey.current },
        body: JSON.stringify({ workspace_label: workspaceLabel.trim() }),
      }) as Registration;
      if (!result?.workspace?.id || !result?.access_key || !result?.recovery_code || result.access_key_disclosure !== 'ONCE') {
        throw new Error('Workspace registration returned incomplete one-time recovery credentials. No provider was configured.');
      }
      setRegistration(result);
      setWorkspaceLabel('');
      // Registration creates the signed session. Read the session's CSRF value
      // before any later authenticated setup request.
      try {
        const session = await request('/api/v1/session');
        csrf.current = session?.csrf;
      } catch {
        // Workspace creation and the one-time key remain available; BYOK setup
        // retries session discovery before attempting a mutation.
      }
      setStage('access-key');
    } catch (cause) {
      const status = (cause as Error & { status?: number })?.status;
      if (status !== undefined && status >= 400 && status < 500 && status !== 409) {
        sessionStorage.removeItem(IDEMPOTENCY_STORAGE_KEY);
        idempotencyKey.current = undefined;
      }
      setError(cause instanceof Error ? cause.message : 'Could not create the workspace.');
    } finally { setBusy(false); }
  }

  async function refreshCsrf() {
    if (!csrf.current) {
      const session = await request('/api/v1/session');
      csrf.current = session?.csrf;
    }
    if (!csrf.current) throw new Error('Your secure setup session could not be renewed. Sign in with the workspace key to continue.');
    return csrf.current;
  }

  async function confirmAccessKey() {
    if (busy || !savedAccessKey) return;
    setBusy(true); setError('');
    try {
      const token = await refreshCsrf();
      await request('/api/v1/auth/credential/confirm', {
        method: 'POST',
        headers: { 'x-berth-csrf': token },
        body: JSON.stringify({ confirmed: true }),
      });
      sessionStorage.removeItem(IDEMPOTENCY_STORAGE_KEY);
      setRegistration((value) => value ? { ...value, access_key: '', recovery_code: '' } : value);
      if (recoveryRotation) {
        setNotice('The owner key was rotated. Earlier sessions were revoked and inference was disabled; review the workspace budget before running work.');
        setStage('ready');
      } else {
        setStage('provider');
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'BERTH could not confirm that the key was saved.');
    } finally { setBusy(false); }
  }

  async function rotateOwnerKey() {
    if (busy || !registration) return;
    setBusy(true); setError(''); setNotice('');
    try {
      const token = await refreshCsrf();
      const result = await request('/api/v1/auth/credential/rotate', {
        method: 'POST',
        headers: { 'x-berth-csrf': token },
        body: JSON.stringify({}),
      });
      if (!result?.access_key || result.access_key_disclosure !== 'ONCE') throw new Error('BERTH did not return a replacement one-time owner key.');
      csrf.current = result.csrf || token;
      if (!result.recovery_code) throw new Error('BERTH did not return the replacement recovery code.');
      setRegistration((value) => value ? { ...value, access_key: result.access_key, recovery_code: result.recovery_code, access_key_disclosure: 'ONCE', execution_enabled: false } : value);
      setSavedAccessKey(false);
      setRecoveryRotation(true);
      setConfirmRotation(false);
      setProviderKey('');
      setStage('access-key');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not rotate the workspace owner key.');
    } finally { setBusy(false); }
  }

  async function connectProvider(event: FormEvent) {
    event.preventDefault();
    if (busy || !registration) return;
    setBusy(true); setError(''); setNotice('');
    const submittedKey = providerKey.trim();
    setProviderKey('');
    try {
      const token = await refreshCsrf();
      await request(`/api/v1/workspaces/${encodeURIComponent(registration.workspace.id)}/credentials/cortensor`, {
        method: 'POST',
        headers: { 'x-berth-csrf': token },
        body: JSON.stringify({ api_key: submittedKey }),
      });
      try {
        const budget = await request(`/api/v1/workspaces/${encodeURIComponent(registration.workspace.id)}/budget`, {
          method: 'PUT',
          headers: { 'x-berth-csrf': token },
          body: JSON.stringify({
            request_cap: requestCap,
            token_cap: tokenCap,
            enabled: true,
            provider_free_plan_confirmed: freePlanConfirmed,
            consent_execution: usageConsent,
            accept_provider_billing_risk: billingRiskAccepted,
          }),
        });
        if (budget?.enabled !== true) throw new Error('The provider connection was saved, but BERTH did not enable inference. Review workspace settings before any execution.');
        setNotice('Your workspace credential is configured. BERTH reports provider entitlement and live quota as unknown; the limits below apply only to this workspace.');
        setStage('ready');
      } catch (cause) {
        setNotice('The credential was accepted for this workspace, but its execution budget remains disabled. You can review and configure it in workspace settings.');
        setError(cause instanceof Error ? cause.message : 'The budget could not be enabled.');
        setStage('ready');
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Provider setup failed.');
    } finally { setBusy(false); }
  }

  async function copyKey() {
    if (!registration?.access_key) return;
    try {
      await navigator.clipboard.writeText(registration.access_key);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      setError('Clipboard access was blocked. Select and copy the key directly, then store it in a password manager.');
    }
  }

  async function copyRecoveryCode() {
    if (!registration?.recovery_code) return;
    try {
      await navigator.clipboard.writeText(registration.recovery_code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      setError('Clipboard access was blocked. Select and copy the recovery code directly, then store it securely offline.');
    }
  }

  function enterWorkspace() {
    // Do not put the one-time key or provider credential in browser storage.
    setRegistration((value) => value ? { ...value, access_key: '', recovery_code: '' } : value);
    setProviderKey('');
    sessionStorage.removeItem(IDEMPOTENCY_STORAGE_KEY);
    router.replace('/app/overview');
    router.refresh();
  }

  return <main className="loginShell registrationShell">
    <a className="loginBrand" href="/"><span className="brandMark" aria-hidden="true">B</span><span>BERTH</span></a>
    <section className="loginCard registrationCard" aria-labelledby="registration-heading">
      <div className="eyebrow">PRIVATE WORKSPACE ONBOARDING</div>
      <ol className="registrationSteps" aria-label="Workspace setup progress">
        {['Workspace', 'Access key', 'Provider'].map((label, index) => {
          const current = ['workspace', 'access-key', 'provider'].indexOf(stage);
          const activeIndex = stage === 'ready' ? 2 : current;
          return <li key={label} className={index === activeIndex ? 'current' : index < activeIndex ? 'complete' : ''} aria-current={index === activeIndex ? 'step' : undefined}>
            <span>{index < activeIndex ? '✓' : index + 1}</span><b>{label}</b>
          </li>;
        })}
      </ol>

      {stage === 'workspace' && <>
        <h1 id="registration-heading">Create your workspace.</h1>
        <p>Set up an isolated place for your workloads, team, provider credentials and capacity ledger. Your new workspace starts with inference disabled and a zero request and token budget.</p>
        <form onSubmit={submitWorkspace} className="registrationForm">
          <label htmlFor="workspace-label">Workspace name</label>
          <input id="workspace-label" name="workspace_label" autoComplete="organization" required minLength={3} maxLength={80} pattern=".*\S.*" value={workspaceLabel} onChange={(event) => setWorkspaceLabel(event.target.value)} placeholder="e.g. Research engineering" disabled={busy}/>
          <div className="registrationFacts" aria-label="Initial workspace limits">
            <div><span>Inference</span><b>Disabled</b></div>
            <div><span>Request budget</span><b>0 requests</b></div>
            <div><span>Token budget</span><b>0 tokens</b></div>
            <div><span>Provider quota</span><b>Unknown</b></div>
          </div>
          <button className="primary full" type="submit" disabled={busy || workspaceLabel.trim().length < 3}>{busy ? 'Creating private workspace…' : 'Create workspace'} <span aria-hidden="true">→</span></button>
          {error && <div className="inlineError" role="alert">{error}</div>}
        </form>
        <p className="registrationNote">Registration grants workspace-owner permissions only inside this workspace. It does not include a provider key, BERTH owner grant or execution allowance.</p>
      </>}

      {stage === 'access-key' && registration && <>
        <h1 id="registration-heading">Save your access key.</h1>
        <p><strong>{registration.workspace.label}</strong> is ready. This owner key is disclosed once and is needed to sign in again. It stays in this page’s memory and is not written to browser storage.</p>
        <div className="oneTimeKeyBlock">
          <label htmlFor="one-time-access-key">Workspace owner access key <span>DISCLOSED ONCE</span></label>
          <textarea id="one-time-access-key" value={registration.access_key} readOnly spellCheck={false} rows={3} aria-describedby="access-key-guidance" onFocus={(event) => event.currentTarget.select()}/>
          <button type="button" className="secondary copyAccessKey" onClick={copyKey}>{copied ? 'Copied — store it securely' : 'Copy key'}</button>
          <label className="recoveryCodeLabel" htmlFor="one-time-recovery-code">Workspace recovery code <span>DISCLOSED ONCE</span></label>
          <textarea id="one-time-recovery-code" value={registration.recovery_code} readOnly spellCheck={false} rows={3} aria-describedby="access-key-guidance" onFocus={(event) => event.currentTarget.select()}/>
          <button type="button" className="secondary copyAccessKey" onClick={copyRecoveryCode}>{copied ? 'Copied — store it securely' : 'Copy recovery code'}</button>
          <p id="access-key-guidance">Store both secrets securely offline and keep the recovery code separate from the access key. The exact same pending registration request, idempotency key and client address may replay these values until you confirm storage. After confirmation, BERTH will not disclose them again. The recovery code can rotate the owner key once; using it invalidates the old code and all prior sessions and disables inference until you review consent.</p>
        </div>
        <label className="registrationCheck"><input type="checkbox" checked={savedAccessKey} onChange={(event) => setSavedAccessKey(event.target.checked)}/><span>I saved both the owner access key and recovery code securely and understand each is shown only once.</span></label>
        <button className="primary full" type="button" disabled={!savedAccessKey || busy} onClick={() => void confirmAccessKey()}>{busy ? 'Confirming secure storage…' : recoveryRotation ? 'Confirm and finish key rotation' : 'Continue to provider setup'} <span aria-hidden="true">→</span></button>
        {error && <div className="inlineError" role="alert">{error}</div>}
      </>}

      {stage === 'provider' && registration && <>
        <h1 id="registration-heading">Choose how to continue.</h1>
        <p>Your workspace can be used for non-inference planning without a provider connection. Connect a Cortensor key only if you want this workspace to run your workloads.</p>
        <div className="registrationBudget" aria-label="Independent workspace limits">
          <div><span>Workspace request limit</span><b>0 initially</b></div>
          <div><span>Workspace token limit</span><b>0 initially</b></div>
          <div><span>Provider entitlement</span><b>Unknown</b></div>
          <div><span>Provider quota</span><b>Unknown</b></div>
        </div>
        <form onSubmit={connectProvider} className="registrationForm providerSetupForm">
          <label htmlFor="cortensor-api-key">Your Cortensor Portal API key</label>
          <input id="cortensor-api-key" type="password" autoComplete="off" spellCheck={false} minLength={16} maxLength={512} value={providerKey} onChange={(event) => setProviderKey(event.target.value)} placeholder="Paste your workspace’s own provider key" disabled={busy}/>
          <p className="registrationNote">The key is sent only to BERTH’s server over the authenticated connection, stored encrypted for this workspace and cleared from this page when submitted. BERTH never falls back to another workspace’s key.</p>
          <div className="registrationLimits">
            <label htmlFor="registration-request-cap">Maximum requests for this workspace <span>1–30</span></label>
            <input id="registration-request-cap" type="number" min={1} max={30} step={1} value={requestCap} onChange={(event) => setRequestCap(Number(event.target.value))} required disabled={busy}/>
            <label htmlFor="registration-token-cap">Maximum tokens for this workspace <span>1–100,000</span></label>
            <input id="registration-token-cap" type="number" min={1} max={100000} step={1} value={tokenCap} onChange={(event) => setTokenCap(Number(event.target.value))} required disabled={busy}/>
          </div>
          <label className="registrationCheck"><input type="checkbox" checked={freePlanConfirmed} onChange={(event) => setFreePlanConfirmed(event.target.checked)}/><span>I have checked that this key belongs to my eligible free-plan account. BERTH cannot independently verify plan entitlement or remaining provider quota.</span></label>
          <label className="registrationCheck"><input type="checkbox" checked={usageConsent} onChange={(event) => setUsageConsent(event.target.checked)}/><span>I explicitly authorize inference for this workspace within the request and token limits above. Provider usage may differ from BERTH’s conservative accounting.</span></label>
          <label className="registrationCheck"><input type="checkbox" checked={billingRiskAccepted} onChange={(event) => setBillingRiskAccepted(event.target.checked)}/><span>I understand Cortensor controls any charges associated with my key. BERTH does not purchase provider service or reimburse usage; I will only continue if I accept the provider’s applicable billing terms.</span></label>
          <button className="primary full" type="submit" disabled={busy || !providerKey.trim() || !freePlanConfirmed || !usageConsent || !billingRiskAccepted || !Number.isSafeInteger(requestCap) || requestCap < 1 || requestCap > 30 || !Number.isSafeInteger(tokenCap) || tokenCap < 1 || tokenCap > 100000}>{busy ? 'Verifying and configuring…' : 'Connect and authorize bounded use'} <span aria-hidden="true">→</span></button>
          {error && <div className="inlineError" role="alert">{error}</div>}
        </form>
        <div className="registrationActions"><button type="button" className="secondary" disabled={busy} onClick={enterWorkspace}>Continue without a provider</button></div>
        <p className="registrationNote">Model discovery checks that a model is listed; it does not prove free-plan entitlement, account identity or available quota. OpenAI fallback remains disabled.</p>
      </>}

      {stage === 'ready' && registration && <>
        <h1 id="registration-heading">Workspace setup is ready.</h1>
        <p>{registration.workspace.label} has its own credentials and budget boundary. Review the status before you enter.</p>
        <div className="registrationStatus" role="status"><span className="statusMark" aria-hidden="true">✓</span><div><b>{notice.includes('configured') ? 'Provider configuration saved' : 'Workspace created'}</b><span>{notice || 'Inference remains disabled until the workspace budget is explicitly enabled.'}</span></div></div>
        <div className="registrationBudget"><div><span>Provider entitlement</span><b>Unknown</b></div><div><span>Provider quota</span><b>Unknown</b></div><div><span>Execution policy</span><b>{notice.includes('budget remains disabled') ? 'Disabled' : 'Workspace-scoped'}</b></div></div>
        {error && <div className="inlineError" role="alert">{error}</div>}
        <button className="primary full" type="button" onClick={enterWorkspace}>Open private workspace <span aria-hidden="true">→</span></button>
        {confirmRotation ? <div className="rotationConfirm" role="group" aria-label="Confirm owner key rotation"><p>Rotating invalidates prior sessions and disables this workspace’s inference budget. You must save and confirm the replacement key before leaving.</p><button type="button" className="dangerButton" disabled={busy} onClick={() => void rotateOwnerKey()}>{busy ? 'Rotating…' : 'Confirm and rotate owner key'}</button><button type="button" className="secondary" disabled={busy} onClick={() => setConfirmRotation(false)}>Keep current key</button></div> : <button type="button" className="secondary registrationRotate" disabled={busy} onClick={() => setConfirmRotation(true)}>Rotate one-time owner key</button>}
      </>}

      <nav className="registrationNav" aria-label="Other BERTH access options">
        {stage === 'workspace' && <a href="/sign-in">Sign in to an existing workspace</a>}
        {stage !== 'workspace' && <a href="/sign-in">Already have a workspace key? Sign in</a>}
        <a href="/invitation">Accept an invitation</a>
        <a href="/showcase">Explore the public showcase</a>
      </nav>
    </section>
    <aside className="loginSide registrationSide"><div className="sideCopy"><span className="pill">ISOLATED BY WORKSPACE</span><h2>Your capacity.<br/>Your credentials.</h2><p>Start with zero inference allowance. Add your own provider only when you are ready, then set a separate workspace limit and explicit usage consent.</p><div className="sideStats"><div><b>Private by default</b><small>Independent workspace records</small></div><div><b>BYOK</b><small>No owner key fallback</small></div></div></div><div className="loginSideFoot">BERTH <span>·</span> Evidence-backed inference operations</div></aside>
  </main>;
}
