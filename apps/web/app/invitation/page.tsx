'use client';

import { FormEvent, useState } from 'react';
import { useRouter } from 'next/navigation';

const API = process.env.NEXT_PUBLIC_BERTH_API_URL || '/api/berth';

async function post(path: string, body: Record<string, unknown>) {
  const response = await fetch(API + path, {
    method: 'POST',
    credentials: 'include',
    cache: 'no-store',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  const payload = await response.json().catch(() => ({ error: 'BERTH returned an unreadable response.' }));
  if (!response.ok) throw new Error(payload.error || `Request failed (${response.status}).`);
  return Object.prototype.hasOwnProperty.call(payload, 'data') ? payload.data : payload;
}

export default function InvitationPage() {
  const router = useRouter();
  const [token, setToken] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [accepted, setAccepted] = useState(false);

  async function accept(event: FormEvent) {
    event.preventDefault();
    const oneTimeToken = token.trim();
    if (!oneTimeToken || busy) return;
    setBusy(true);
    setError('');
    try {
      if (!accepted) {
        await post('/api/v1/auth/invitations/accept', { invite_token: oneTimeToken });
        setAccepted(true);
      }
      await post('/api/v1/auth/login', { password: oneTimeToken });
      setToken('');
      router.replace('/app/overview');
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Invitation could not be accepted.');
    } finally {
      setBusy(false);
    }
  }

  return <main className="loginShell invitationShell">
    <div className="loginBrand"><div className="brandMark">B</div><span>BERTH</span></div>
    <section className="loginCard invitationCard" aria-labelledby="invitation-heading">
      <div className="eyebrow">PRIVATE WORKSPACE ACCESS</div>
      <h1 id="invitation-heading">Accept your invitation.</h1>
      <p>Use the one-time access token shared with you by a workspace owner. BERTH accepts it over this secure same-origin connection, then signs you into your new workspace.</p>
      <form onSubmit={accept}>
        <label htmlFor="invitation-token">One-time invitation token</label>
        <input id="invitation-token" type="password" autoComplete="one-time-code" required minLength={16} maxLength={512} value={token} onChange={(event) => setToken(event.target.value)} placeholder="Paste your private invitation token" disabled={busy || accepted}/>
        <button className="primary full" type="submit" disabled={busy || !token.trim()}>{busy ? 'Accepting securely…' : 'Accept and open workspace'} <span aria-hidden="true">→</span></button>
        {error && <div className="inlineError" role="alert">{error}</div>}
      </form>
      <p className="smallNote">The invitation token stays in this page’s memory only. BERTH does not add it to a URL, browser storage, or analytics.</p>
      <nav className="invitationLinks" aria-label="Other BERTH pages"><a href="/sign-in">Already have workspace access?</a><a href="/showcase">Explore the credential-free showcase</a></nav>
    </section>
    <aside className="loginSide invitationSide"><div className="sideCopy"><span className="pill">ISOLATED BY WORKSPACE</span><h2>Private work,<br/>clear boundaries.</h2><p>Your role, workloads, inference credentials, budget, and evidence are scoped to the workspace that invited you.</p><div className="sideStats"><div><b>Role based</b><small>Access set by your inviter</small></div><div><b>Budget isolated</b><small>Never uses the owner grant</small></div></div></div><div className="loginSideFoot">BERTH <span>·</span> Secure workspace onboarding</div></aside>
  </main>;
}
