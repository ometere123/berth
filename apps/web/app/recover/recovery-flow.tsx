'use client';

import { FormEvent, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';

const API = process.env.NEXT_PUBLIC_BERTH_API_URL || '/api/berth';
const IDEMPOTENCY_STORAGE_KEY = 'berth.recovery.idempotency';
type Recovery = {
  workspace: { id: string; label?: string };
  access_key: string;
  recovery_code: string;
  access_key_disclosure: 'ONCE';
  csrf?: string;
  execution_enabled: false;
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

export default function RecoveryFlow() {
  const router = useRouter();
  const [workspaceId, setWorkspaceId] = useState('');
  const [recoveryCode, setRecoveryCode] = useState('');
  const [result, setResult] = useState<Recovery | null>(null);
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState('');
  const csrf = useRef<string | undefined>(undefined);
  const idempotency = useRef<string | undefined>(undefined);

  async function recover(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true); setError('');
    // Only a non-secret request identifier is persisted for the tab. This
    // lets the user replay the exact pending recovery response after a lost
    // connection without storing the recovery code or returned credentials.
    idempotency.current ||= sessionStorage.getItem(IDEMPOTENCY_STORAGE_KEY) || crypto.randomUUID();
    sessionStorage.setItem(IDEMPOTENCY_STORAGE_KEY, idempotency.current);
    const submittedWorkspace = workspaceId.trim();
    const submittedCode = recoveryCode.trim();
    setRecoveryCode('');
    try {
      const response = await request('/api/v1/auth/recover', {
        method: 'POST',
        headers: { 'idempotency-key': idempotency.current },
        body: JSON.stringify({ workspace_id: submittedWorkspace, recovery_code: submittedCode }),
      }) as Recovery;
      if (!response?.workspace?.id || !response?.access_key || !response?.recovery_code || response.access_key_disclosure !== 'ONCE') {
        throw new Error('Recovery returned an incomplete one-time credential response. No provider request was made.');
      }
      setResult(response);
      csrf.current = response.csrf;
    } catch (cause) {
      setRecoveryCode('');
      const status = (cause as Error & { status?: number })?.status;
      if (status !== undefined && status >= 400 && status < 500 && status !== 409) {
        sessionStorage.removeItem(IDEMPOTENCY_STORAGE_KEY);
        idempotency.current = undefined;
      }
      setError(cause instanceof Error ? cause.message : 'Recovery failed. The code may have expired, been used, or belong to another workspace.');
    } finally { setBusy(false); }
  }

  async function confirmSaved() {
    if (busy || !result || !saved) return;
    setBusy(true); setError('');
    try {
      if (!csrf.current) {
        const session = await request('/api/v1/session');
        csrf.current = session?.csrf;
      }
      if (!csrf.current) throw new Error('Your recovery session could not be renewed. Keep both new credentials secure, then sign in again.');
      await request('/api/v1/auth/credential/confirm', {
        method: 'POST',
        headers: { 'x-berth-csrf': csrf.current },
        body: JSON.stringify({ confirmed: true }),
      });
      sessionStorage.removeItem(IDEMPOTENCY_STORAGE_KEY);
      setResult(null);
      router.replace('/app/overview');
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'BERTH could not confirm secure storage.');
    } finally { setBusy(false); }
  }

  async function copySecret(kind: 'access' | 'recovery') {
    const secret = kind === 'access' ? result?.access_key : result?.recovery_code;
    if (!secret) return;
    try {
      await navigator.clipboard.writeText(secret);
      setCopied(kind);
      window.setTimeout(() => setCopied(''), 2200);
    } catch {
      setError('Clipboard access was blocked. Select the secret and store it securely offline.');
    }
  }

  return <main className="loginShell registrationShell">
    <a className="loginBrand" href="/"><span className="brandMark" aria-hidden="true">B</span><span>BERTH</span></a>
    <section className="loginCard registrationCard recoveryCard" aria-labelledby="recovery-heading">
      <div className="eyebrow">SECURE WORKSPACE RECOVERY</div>
      {!result ? <>
        <h1 id="recovery-heading">Recover workspace access.</h1>
        <p>Use the workspace ID and its one-time recovery code to rotate the owner key. The old code and existing sessions are invalidated. Inference is disabled and must be explicitly reconfigured after recovery.</p>
        <form className="registrationForm" onSubmit={recover}>
          <label htmlFor="recovery-workspace-id">Workspace ID</label>
          <input id="recovery-workspace-id" autoComplete="off" required maxLength={128} value={workspaceId} onChange={(event) => setWorkspaceId(event.target.value)} placeholder="The ID shown when the workspace was created" disabled={busy}/>
          <label htmlFor="recovery-code">One-time recovery code</label>
          <textarea id="recovery-code" autoComplete="off" required minLength={16} maxLength={512} value={recoveryCode} onChange={(event) => setRecoveryCode(event.target.value)} placeholder="Paste your saved recovery code" rows={3} disabled={busy}/>
          <div className="formHint warnHint">A recovery code is single use. The exact same pending request, idempotency key and client address may replay the replacement pair until you confirm storage. Reusing a code with a new request cannot create another credential set. Keep a stable connection, save both replacements, then confirm them.</div>
          <button className="primary full" type="submit" disabled={busy || !workspaceId.trim() || recoveryCode.trim().length < 16}>{busy ? 'Rotating workspace credentials…' : 'Recover workspace access'} <span aria-hidden="true">→</span></button>
          {error && <div className="inlineError" role="alert">{error}</div>}
        </form>
      </> : <>
        <h1 id="recovery-heading">Save your new access credentials.</h1>
        <p>Credentials for <strong>{result.workspace.label || result.workspace.id}</strong> are shown once. Recovery rotated the workspace owner key and recovery code; prior sessions were revoked and inference remains disabled.</p>
        <div className="oneTimeKeyBlock">
          <label htmlFor="recovered-access-key">New owner access key <span>DISCLOSED ONCE</span></label>
          <textarea id="recovered-access-key" value={result.access_key} readOnly spellCheck={false} rows={3} onFocus={(event) => event.currentTarget.select()}/>
          <button type="button" className="secondary copyAccessKey" onClick={() => void copySecret('access')}>{copied === 'access' ? 'Copied — store it securely' : 'Copy new access key'}</button>
          <label className="recoveryCodeLabel" htmlFor="recovered-recovery-code">New recovery code <span>DISCLOSED ONCE</span></label>
          <textarea id="recovered-recovery-code" value={result.recovery_code} readOnly spellCheck={false} rows={3} onFocus={(event) => event.currentTarget.select()}/>
          <button type="button" className="secondary copyAccessKey" onClick={() => void copySecret('recovery')}>{copied === 'recovery' ? 'Copied — store it securely' : 'Copy new recovery code'}</button>
          <p>Store both credentials in a password manager or secure offline location. Keep the recovery code separate from the key. This exact pending recovery may be replayed only until you confirm; after that, the old code is invalid and neither replacement can be disclosed again.</p>
        </div>
        <label className="registrationCheck"><input type="checkbox" checked={saved} onChange={(event) => setSaved(event.target.checked)}/><span>I saved both new credentials securely. I understand the old key and recovery code no longer work.</span></label>
        <button className="primary full" type="button" disabled={!saved || busy} onClick={() => void confirmSaved()}>{busy ? 'Confirming secure storage…' : 'Confirm and open workspace'} <span aria-hidden="true">→</span></button>
        {error && <div className="inlineError" role="alert">{error}</div>}
      </>}
      <nav className="registrationNav" aria-label="Other BERTH access options"><a href="/sign-in">Return to sign in</a><a href="/invitation">Accept an invitation</a><a href="/showcase">Explore the credential-free showcase</a></nav>
    </section>
    <aside className="loginSide registrationSide"><div className="sideCopy"><span className="pill">ONE-TIME RECOVERY</span><h2>Restore access<br/>without a reset email.</h2><p>The recovery code rotates both credentials, invalidates prior sessions and pauses inference until you review its workspace budget.</p><div className="sideStats"><div><b>Single use</b><small>Old code is invalidated</small></div><div><b>Private by default</b><small>No provider call in recovery</small></div></div></div><div className="loginSideFoot">BERTH <span>·</span> Secure workspace recovery</div></aside>
  </main>;
}
