'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';

type AnyData = any;
type Workspace = { id: string; label: string; created_at?: string; disabled_at?: string | null };
type Member = { id: string; role: string; created_at?: string; revoked_at?: string | null };
type Invitation = { id: string; role: string; expires_at?: string; accepted_at?: string | null; revoked_at?: string | null; state?: string };
const asArray = <T,>(v: unknown): T[] => Array.isArray(v) ? v as T[] : [];

export default function WorkspaceManagement({ data, auth, callApi, submit, busy, setSection, refresh, updateCsrf }: {
  data: AnyData;
  auth: AnyData; callApi: (path: string, init?: RequestInit) => Promise<any>;
  submit: (path: string, body: AnyData) => Promise<any>; busy: boolean;
  setSection: (section: string) => void; refresh: () => Promise<void>; updateCsrf?: (csrf: string) => void;
}) {
  const accountOwner = auth?.role === 'owner' && auth?.workspace_id === 'owner';
  const canManage = accountOwner || auth?.role === 'owner';
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [selectedId, setSelectedId] = useState('');
  const [members, setMembers] = useState<Member[]>([]);
  const [invitations, setInvitations] = useState<Invitation[]>([]);
  const [budget, setBudget] = useState<AnyData>(null);
  const [credential, setCredential] = useState<AnyData>(null);
  const [label, setLabel] = useState('');
  const [inviteRole, setInviteRole] = useState('operator');
  const [issued, setIssued] = useState<AnyData>(null);
  const [providerKey, setProviderKey] = useState('');
  const [requestCap, setRequestCap] = useState('');
  const [tokenCap, setTokenCap] = useState('');
  const [budgetEnabled, setBudgetEnabled] = useState(false);
  const [freePlanConfirmed, setFreePlanConfirmed] = useState(false);
  const [executionConsent, setExecutionConsent] = useState(false);
  const [billingRiskAccepted, setBillingRiskAccepted] = useState(false);
  const [disableLabel, setDisableLabel] = useState('');
  const [rotation, setRotation] = useState<AnyData>(null);
  const [rotationSaved, setRotationSaved] = useState(false);
  const [rotationConfirmOpen, setRotationConfirmOpen] = useState(false);
  const [rotationBusy, setRotationBusy] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const selected = useMemo(() => workspaces.find((w) => w.id === selectedId) || null, [workspaces, selectedId]);

  const loadWorkspaces = useCallback(async () => {
    if (!accountOwner) return;
    setLoading(true); setError('');
    try {
      const rows = asArray<Workspace>(await callApi('/api/v1/workspaces'));
      // The immutable owner grant is represented by a synthetic UI row because
      // it is not a tenant record in D1 and must never be confused with one.
      const ownerScope: Workspace = { id: 'owner', label: 'Account owner workspace' };
      const available = [ownerScope, ...rows.filter((w) => w.id !== 'owner')];
      setWorkspaces(available);
      setSelectedId((current) => available.some((w) => w.id === current) ? current : (available.find((w) => w.id !== 'owner' && !w.disabled_at)?.id || 'owner'));
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not load workspaces.'); }
    finally { setLoading(false); }
  }, [accountOwner, callApi]);

  useEffect(() => {
    if (accountOwner) { void loadWorkspaces(); return; }
    if (auth?.workspace_id && auth.workspace_id !== 'owner') {
      setWorkspaces([{ id: auth.workspace_id, label: auth.workspace_label || 'Current workspace' }]);
      setSelectedId(auth.workspace_id);
    } else { setWorkspaces([]); setSelectedId(''); }
  }, [accountOwner, auth?.workspace_id, auth?.workspace_label, loadWorkspaces]);

  const loadDetails = useCallback(async (id: string) => {
    setError('');
    if (!id || id === 'owner') { setMembers([]); setInvitations([]); setBudget(null); setCredential(null); return; }
    setLoading(true);
    const endpoints = [
      ['members', '/api/v1/workspaces/' + id + '/members'],
      ['invitations', '/api/v1/workspaces/' + id + '/invitations'],
      ['budget', '/api/v1/workspaces/' + id + '/budget'],
      ['credential', '/api/v1/workspaces/' + id + '/credentials/cortensor'],
    ] as const;
    const results = await Promise.all(endpoints.map(async ([key, path]) => {
      try { return [key, await callApi(path), null] as const; }
      catch (e) { return [key, null, e instanceof Error ? e.message : 'Unavailable'] as const; }
    }));
    const data = Object.fromEntries(results.map(([key, value]) => [key, value]));
    const failures = results.filter(([, , message]) => message).map(([key, , message]) => key + ': ' + message);
    setMembers(asArray<Member>(data.members)); setInvitations(asArray<Invitation>(data.invitations));
    setBudget(data.budget || null); setCredential(data.credential || null);
    if (data.budget) {
      setRequestCap(String(data.budget.request_cap ?? ''));
      setTokenCap(String(data.budget.token_cap ?? ''));
      setBudgetEnabled(data.budget.enabled === true);
      setFreePlanConfirmed(data.budget.provider_free_plan_confirmed === true);
      setExecutionConsent(data.budget.consent_execution === true);
      setBillingRiskAccepted(data.budget.accept_provider_billing_risk === true);
    }
    if (failures.length) setError(failures.join(' · '));
    setLoading(false);
  }, [callApi]);
  useEffect(() => { void loadDetails(selectedId); }, [selectedId, loadDetails]);

  async function createWorkspace(event: React.FormEvent) {
    event.preventDefault();
    const result = await submit('/api/v1/workspaces', { label });
    if (!result?.id) return;
    setLabel(''); setWorkspaces((items) => [result, ...items.filter((w) => w.id !== result.id)]);
    setSelectedId(result.id);
    if (result.credential) setIssued({ kind: 'workspace', token: result.credential, label: result.label });
    setNotice('Workspace created. Its initial access key is shown once below.');
  }
  async function createInvitation(event: React.FormEvent) {
    event.preventDefault(); if (!selectedId || selectedId === 'owner') return;
    const result = await submit('/api/v1/workspaces/' + selectedId + '/invitations', { role: inviteRole });
    if (!result?.invite_token) return;
    setIssued({ kind: 'invitation', token: result.invite_token, role: result.role, expires_at: result.expires_at });
    setNotice('Invitation created. Deliver the token through a trusted private channel; BERTH does not email it.');
    await loadDetails(selectedId);
  }
  async function changeRole(member: Member, role: string) {
    if (!selectedId || member.role === role) return;
    try {
      const result = await callApi('/api/v1/workspace-memberships/' + member.id + '/role', { method: 'PUT', body: JSON.stringify({ role }) });
      if (result) { setNotice('Membership role updated.'); await loadDetails(selectedId); }
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not change membership role.'); }
  }
  async function revokeMember(member: Member) {
    if (!window.confirm('Revoke this member’s access? Their session stops working on its next request.')) return;
    const result = await submit('/api/v1/workspace-memberships/' + member.id + '/revoke', {});
    if (result) { setNotice('Membership revoked.'); await loadDetails(selectedId); }
  }
  async function revokeInvitation(invite: Invitation) {
    if (!window.confirm('Revoke this pending invitation? Its token will no longer be accepted.')) return;
    const result = await submit('/api/v1/workspaces/' + selectedId + '/invitations/' + invite.id + '/revoke', {});
    if (result) { setNotice('Invitation revoked.'); await loadDetails(selectedId); }
  }
  async function saveBudget(event: React.FormEvent) {
    event.preventDefault(); if (!selectedId || selectedId === 'owner') return;
    const requests = Number(requestCap), tokens = Number(tokenCap);
    if (!Number.isSafeInteger(requests) || !Number.isSafeInteger(tokens) || requests < 0 || requests > 30 || tokens < 0 || tokens > 100000) { setError('Budget values must be safe integers within this deployment’s per-workspace grant ceilings (30 requests and 100,000 tokens).'); return; }
    if (budgetEnabled && (!credential?.enabled || !freePlanConfirmed || !executionConsent || !billingRiskAccepted)) { setError('Verify the workspace credential and explicitly confirm free-plan status, bounded usage consent, and provider billing risk before enabling inference. BERTH does not independently verify plan entitlement or remaining quota.'); return; }
    try {
      const result = await callApi('/api/v1/workspaces/' + selectedId + '/budget', { method: 'PUT', body: JSON.stringify({ request_cap: requests, token_cap: tokens, enabled: budgetEnabled, provider_free_plan_confirmed: freePlanConfirmed, consent_execution: executionConsent, accept_provider_billing_risk: billingRiskAccepted }) });
      if (result) { setBudget(result); setNotice('Independent workspace budget saved.'); await loadDetails(selectedId); }
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not save workspace budget.'); }
  }
  async function saveCredential(event: React.FormEvent) {
    event.preventDefault(); if (!selectedId || !providerKey.trim()) return;
    const submittedKey = providerKey.trim();
    setProviderKey('');
    try {
      const result = await callApi('/api/v1/workspaces/' + selectedId + '/credentials/cortensor', { method: 'POST', body: JSON.stringify({ api_key: submittedKey }) });
      if (result) { setCredential(result); setNotice('Credential verified and encrypted server side. Its value is not shown again.'); await loadDetails(selectedId); }
    } catch (e) { setError(e instanceof Error ? e.message : 'Credential verification failed. The submitted value has been cleared.'); }
  }
  async function revokeCredential() {
    if (!window.confirm('Revoke this workspace Cortensor credential? New inference will be disabled.')) return;
    const result = await submit('/api/v1/workspaces/' + selectedId + '/credentials/cortensor/revoke', {});
    if (result) { setCredential(result); setNotice('Workspace provider credential revoked.'); await loadDetails(selectedId); }
  }
  async function switchWorkspace() {
    if (!selected || !window.confirm('Switch the account owner session into “' + selected.label + '”? Return to organization administration by signing in again with the account owner password.')) return;
    const result = await submit('/api/v1/auth/switch-workspace', { workspace_id: selected.id });
    if (result) { setNotice('Workspace session switched.'); await refresh(); }
  }
  async function exportWorkspace() {
    try {
      const bundle = await callApi('/api/v1/workspaces/' + selectedId + '/export');
      const url = URL.createObjectURL(new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' }));
      const link = document.createElement('a'); link.href = url; link.download = 'berth-workspace-' + selectedId.slice(0, 8) + '.json'; link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 0);
      setNotice('Sanitized workspace data downloaded; secrets and raw request payloads are excluded.');
    } catch (e) { setError(e instanceof Error ? e.message : 'Workspace export failed.'); }
  }
  async function disableWorkspace(event: React.FormEvent) {
    event.preventDefault();
    if (!selected || selected.id === 'owner' || disableLabel.trim() !== selected.label) { setError('Type the workspace label exactly before disabling it.'); return; }
    if (!window.confirm('Disable “' + selected.label + '”? Existing sessions and execution will be denied.')) return;
    const result = await submit('/api/v1/workspaces/' + selected.id + '/disable', {});
    if (result) { setDisableLabel(''); setNotice('Workspace disabled. Its data remains available to the account owner for export and retention.'); await loadWorkspaces(); }
  }
  async function rotateOwnerCredentials() {
    if (auth?.role !== 'owner' || !auth?.workspace_id || auth.workspace_id === 'owner') return;
    setRotationBusy(true); setError(''); setNotice('');
    try {
      const result = await callApi('/api/v1/auth/credential/rotate', { method: 'POST', body: JSON.stringify({}) });
      if (!result?.access_key || !result?.recovery_code || result.access_key_disclosure !== 'ONCE') throw new Error('BERTH did not return both replacement one-time credentials.');
      if (result.csrf) updateCsrf?.(result.csrf);
      setRotation({ access_key: result.access_key, recovery_code: result.recovery_code, workspace_id: result.workspace_id || auth.workspace_id });
      setRotationSaved(false); setRotationConfirmOpen(false);
      setCredential({ configured: false, enabled: false, eligible_models: [] });
      setBudget((current: AnyData) => current ? { ...current, enabled: false } : current);
      setNotice('Owner credentials rotated. Earlier sessions and the previous recovery code are invalidated; the workspace inference budget is disabled.');
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not rotate workspace owner credentials.'); }
    finally { setRotationBusy(false); }
  }
  async function confirmRotatedCredentials() {
    if (!rotation || !rotationSaved || rotationBusy) return;
    setRotationBusy(true); setError('');
    try {
      await callApi('/api/v1/auth/credential/confirm', { method: 'POST', body: JSON.stringify({ confirmed: true }) });
      setRotation(null); setRotationSaved(false);
      setNotice('Replacement credentials confirmed. Review provider setup and workspace execution consent before running workloads.');
      await refresh();
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not confirm secure credential storage.'); }
    finally { setRotationBusy(false); }
  }
  async function copyRotatedSecret(value: string, label: string) {
    try { await navigator.clipboard.writeText(value); setNotice(`${label} copied. Store it securely offline and do not share it publicly.`); }
    catch { setError('Clipboard access is unavailable. Select and copy the one-time credential manually.'); }
  }
  async function copyToken() {
    try { await navigator.clipboard.writeText(issued.token); setNotice('One-time token copied. Keep it in a trusted private channel.'); }
    catch { setError('Clipboard access is unavailable. Select and copy the token manually.'); }
  }
  const pending = invitations.filter((i) => !i.accepted_at && !i.revoked_at && i.state !== 'EXPIRED');
  const activeMembers = members.filter((m) => !m.revoked_at);

  return <section className="workspaceManager" aria-labelledby="workspace-admin-title">
    <div className="panel workspaceManagerIntro">
      <div className="panelHead"><div><h2 id="workspace-admin-title">Workspace management</h2><p>Provision isolated tenants, invite developers, and control each workspace’s provider access.</p></div><span className="pill">{accountOwner ? 'ACCOUNT OWNER' : String(auth?.role || 'MEMBER').toUpperCase() + ' ROLE'}</span></div>
      <div className="workspaceScopeSummary"><div><b>{accountOwner ? 'Organization administration' : selected?.label || 'Current workspace'}</b><small>{accountOwner ? 'Managed workspaces have separate members, credentials, and execution budgets.' : 'Your session is scoped to this tenant.'}</small></div><span className="workspaceScopeTag">{accountOwner ? 'OWNER ACCOUNT' : 'PRIVATE WORKSPACE'}</span></div>
      <div className="callout"><b>Private by default</b><p>Workspace workloads, plans, schedules, credentials, budgets, and evidence stay within the active tenant. Demand sharing is a separate explicit opt-in.</p></div>
      {!accountOwner && <p className="smallNote">Use a workspace invitation key to sign in. To access another workspace, sign out and enter that workspace’s key.</p>}
    </div>
    {accountOwner && <div className="workspaceAdminGrid">
      <div className="panel"><div className="panelHead"><div><h2>Provision a workspace</h2><p>Only the account owner can create a new tenant.</p></div><span className="statusTag">OWNER ONLY</span></div>
        <form className="stackForm" onSubmit={createWorkspace}><label htmlFor="new-workspace-label">Workspace name<input id="new-workspace-label" required minLength={3} maxLength={80} value={label} onChange={(e) => setLabel(e.target.value)} placeholder="e.g. Research team"/></label><button className="primary" disabled={busy || loading}>Create isolated workspace <span>→</span></button></form>
        <p className="workspaceNotice">New workspaces start disabled with a zero execution budget. Verify a workspace Cortensor credential and allocate a budget before enabling inference.</p>
      </div>
      <div className="panel"><div className="panelHead"><div><h2>Managed workspaces</h2><p>Owner view · account grant is kept separate.</p></div><button className="textButton" type="button" onClick={() => void loadWorkspaces()}>Refresh</button></div>
        {loading && !workspaces.length ? <p role="status">Loading workspace list…</p> : <div className="workspaceList">{workspaces.map((w) => <button type="button" key={w.id} className={'workspaceListItem ' + (selectedId === w.id ? 'selected' : '')} aria-pressed={selectedId === w.id} onClick={() => { setIssued(null); setSelectedId(w.id); }}><span className="workspaceIcon">{w.label.slice(0, 1).toUpperCase()}</span><span><b>{w.label}</b><small>{w.id === 'owner' ? 'Account grant · owner controlled' : (w.disabled_at ? 'Disabled' : 'Active') + ' · ' + (w.created_at ? new Date(w.created_at).toLocaleDateString() : 'date unknown')}</small></span><span className={'statusTag ' + (w.disabled_at ? 'neutral' : '')}>{w.id === 'owner' ? 'OWNER' : w.disabled_at ? 'DISABLED' : 'ACTIVE'}</span></button>)}{!workspaces.some((w) => w.id !== 'owner') && <div className="workspaceEmpty"><b>No external workspaces yet</b><span>Create one to begin private, per-workspace onboarding.</span></div>}</div>}
      </div>
    </div>}
    {selectedId && selectedId !== 'owner' && <>
      <div className="panel workspaceSelectedHead"><div><span className="eyebrow">{selected?.disabled_at ? 'DISABLED TENANT' : 'ACTIVE TENANT'}</span><h2>{selected?.label || 'Current workspace'}</h2><p>{selected?.id}</p></div><div className="workspaceHeaderActions">{accountOwner && <button className="secondary" type="button" disabled={busy || !!selected?.disabled_at} onClick={() => void switchWorkspace()}>Switch to workspace</button>}<button className="secondary" type="button" onClick={() => void exportWorkspace()}>Export workspace data</button></div></div>
      {!accountOwner && auth?.role === 'owner' && <div className="panel ownerCredentialPanel"><div className="panelHead"><div><h2>Owner access and recovery</h2><p>Rotate both one-time credentials if the access key may be exposed or lost.</p></div><span className="statusTag neutral">WORKSPACE ONLY</span></div><p className="smallNote">The recovery code is single use. Rotation invalidates existing sessions and the prior recovery code, disables provider execution, and requires renewed confirmation and budget consent.</p>
        {!rotation && !rotationConfirmOpen && <button className="secondary" type="button" disabled={busy || rotationBusy || !!selected?.disabled_at} onClick={() => setRotationConfirmOpen(true)}>Rotate owner key and recovery code</button>}
        {rotationConfirmOpen && !rotation && <div className="rotationConfirm" role="group" aria-label="Confirm owner credential rotation"><p>Proceed only if you can save both replacement secrets now. All existing sessions will be invalidated and inference will pause until you review its budget.</p><button className="dangerButton" type="button" disabled={rotationBusy || !!selected?.disabled_at} onClick={() => void rotateOwnerCredentials()}>{rotationBusy ? 'Rotating credentials…' : 'Confirm and rotate credentials'}</button><button className="secondary" type="button" disabled={rotationBusy} onClick={() => setRotationConfirmOpen(false)}>Cancel</button></div>}
        {rotation && <div className="ownerRotatedSecrets"><label htmlFor="rotated-owner-access-key">New owner access key <span>DISCLOSED ONCE</span><textarea id="rotated-owner-access-key" value={rotation.access_key} readOnly rows={3} onFocus={(event) => event.currentTarget.select()}/></label><button className="secondary" type="button" onClick={() => void copyRotatedSecret(rotation.access_key, 'Owner key')}>Copy new access key</button><label htmlFor="rotated-owner-recovery-code">New recovery code <span>DISCLOSED ONCE</span><textarea id="rotated-owner-recovery-code" value={rotation.recovery_code} readOnly rows={3} onFocus={(event) => event.currentTarget.select()}/></label><button className="secondary" type="button" onClick={() => void copyRotatedSecret(rotation.recovery_code, 'Recovery code')}>Copy new recovery code</button><label className="checkLabel"><input type="checkbox" checked={rotationSaved} onChange={(event) => setRotationSaved(event.target.checked)}/> I saved both new credentials securely and separately.</label><button className="primary" type="button" disabled={!rotationSaved || rotationBusy} onClick={() => void confirmRotatedCredentials()}>{rotationBusy ? 'Confirming…' : 'Confirm saved credentials'}</button></div>}
      </div>}
      <div className="workspaceAdminGrid">
        <div className="panel"><div className="panelHead"><div><h2>Developers and roles</h2><p>Invitations are one-time secrets delivered out of band.</p></div><span className="statusTag">{activeMembers.length} active member{activeMembers.length === 1 ? '' : 's'}</span></div>
          {canManage && <form className="stackForm workspaceInviteForm" onSubmit={createInvitation}><label htmlFor="invite-role">Invite developer as<select id="invite-role" value={inviteRole} onChange={(e) => setInviteRole(e.target.value)}><option value="operator">Operator · execute approved work</option><option value="editor">Editor · manage workloads</option><option value="viewer">Viewer · inspect evidence</option></select></label><button className="primary" disabled={busy || !!selected?.disabled_at}>Create invitation</button><p className="smallNote">BERTH does not send email. Copy the token below and deliver it through a trusted private channel. Never put it in a URL or public chat.</p></form>}
          <div className="memberList" aria-label="Workspace membership list">{members.map((m) => <div className="memberRow" key={m.id}><div className="memberIdentity"><span className="avatar">{m.role.slice(0,1).toUpperCase()}</span><span><b>{m.role === 'owner' ? 'Workspace owner' : m.role + ' member'}</b><small>Membership {m.id.slice(0,10)} · {m.created_at ? new Date(m.created_at).toLocaleDateString() : 'joined date unknown'}</small></span></div><div className="memberActions">{m.revoked_at ? <span className="statusTag neutral">REVOKED</span> : canManage ? <><label className="srOnly" htmlFor={'member-role-' + m.id}>Role for membership {m.id.slice(0,8)}</label><select id={'member-role-' + m.id} value={m.role} disabled={busy || m.role === 'owner'} onChange={(e) => void changeRole(m, e.target.value)}><option value="operator">Operator</option><option value="editor">Editor</option><option value="viewer">Viewer</option></select>{m.role !== 'owner' && <button className="dangerButton" type="button" disabled={busy} onClick={() => void revokeMember(m)}>Revoke</button>}</> : <span className="statusTag">{m.role.toUpperCase()}</span>}</div></div>)}{!members.length && <div className="workspaceEmpty"><b>No member details available</b><span>Only an authorized workspace manager can inspect memberships.</span></div>}</div>
          <div className="invitationList"><h3>Pending invitations</h3>{pending.map((i) => <div className="invitationRow" key={i.id}><div><b>{i.role} invitation</b><small>Expires {i.expires_at || 'not reported'} · {i.id.slice(0,10)}</small></div><span className="statusTag">PENDING</span>{canManage && <button className="dangerButton" type="button" disabled={busy} onClick={() => void revokeInvitation(i)}>Revoke invite</button>}</div>)}{!pending.length && <p className="smallNote">No pending invitations.</p>}</div>
        </div>
        <div className="panel"><div className="panelHead"><div><h2>Cortensor connection</h2><p>Workspace-scoped credential · verified by the server</p></div><span className={'statusTag ' + (credential?.enabled ? '' : 'warning')}>{credential?.enabled ? 'ENABLED' : credential?.configured ? 'CONFIGURED · DISABLED' : 'NOT CONFIGURED'}</span></div>
          <div className="callout"><b>Secret-safe, isolated storage</b><p>The credential is encrypted server side and never returned to this page. Model discovery confirms only that models are listed; it does not verify account identity, plan entitlement, remaining quota, or distinct provider organizations. Use a credential you control for this workspace and do not treat separate keys as proof of separate accounts.</p></div>
          {canManage && <form className="stackForm" onSubmit={saveCredential}><label htmlFor="workspace-cortensor-key">Cortensor API key<input id="workspace-cortensor-key" type="password" autoComplete="new-password" value={providerKey} onChange={(e) => setProviderKey(e.target.value)} placeholder={credential?.configured ? 'Enter a replacement key to rotate' : 'Enter workspace API key'} minLength={16} maxLength={512}/></label><button className="secondary" disabled={busy || !providerKey.trim() || !!selected?.disabled_at}>{credential?.configured ? 'Verify and rotate key' : 'Verify and save key'}</button></form>}
          {credential?.configured && canManage && <button className="dangerButton" type="button" disabled={busy} onClick={() => void revokeCredential()}>Revoke credential</button>}
          {credential?.eligible_models?.length > 0 && <p className="smallNote">Verified eligible models: {credential.eligible_models.join(', ')}. Provider capacity is not guaranteed.</p>}
          <div className="workspaceSubsection"><div className="panelHead"><div><h2>Workspace budget</h2><p>Independent from the account owner grant and its unknown holds.</p></div><span className={'statusTag ' + (budget?.enabled ? '' : 'warning')}>{budget?.enabled ? 'ENABLED' : 'DISABLED'}</span></div>
            <div className="budgetUsage"><div><small>Attempts</small><b>{budget?.usage?.attempts ?? 'Unknown'}</b><span>of {budget?.request_cap ?? 'Unknown'}</span></div><div><small>Tokens accounted</small><b>{budget?.usage?.accounted_tokens ?? 'Unknown'}</b><span>of {budget?.token_cap ?? 'Unknown'}</span></div><div><small>Unknown holds</small><b>{budget?.usage?.unknown_holds ?? 'Unknown'}</b><span>remain reserved</span></div></div>
            {canManage && <form className="stackForm budgetForm" onSubmit={saveBudget}><label htmlFor="workspace-request-cap">Cumulative request allowance<input id="workspace-request-cap" type="number" min="0" max="30" step="1" value={requestCap} disabled={!canManage} onChange={(e) => setRequestCap(e.target.value)}/></label><label htmlFor="workspace-token-cap">Cumulative token allowance<input id="workspace-token-cap" type="number" min="0" max="100000" step="1" value={tokenCap} disabled={!canManage} onChange={(e) => setTokenCap(e.target.value)}/></label><p className="smallNote">These limits apply only to this workspace and remain within the deployment’s 30-request and 100,000-token ceilings. They do not draw from the private account-owner grant.</p><label className="checkLabel"><input type="checkbox" checked={budgetEnabled} onChange={(e) => setBudgetEnabled(e.target.checked)} disabled={!credential?.enabled}/> Enable workspace inference</label>{!credential?.enabled && <p className="smallNote">Verify a workspace Cortensor credential before enabling provider requests.</p>}<label className="checkLabel"><input type="checkbox" checked={freePlanConfirmed} onChange={(e) => setFreePlanConfirmed(e.target.checked)} disabled={!credential?.enabled}/> I checked that this key belongs to my eligible free-plan account; BERTH cannot independently verify this.</label><label className="checkLabel"><input type="checkbox" checked={executionConsent} onChange={(e) => setExecutionConsent(e.target.checked)} disabled={!credential?.enabled}/> I explicitly authorize inference within this workspace’s limits.</label><label className="checkLabel"><input type="checkbox" checked={billingRiskAccepted} onChange={(e) => setBillingRiskAccepted(e.target.checked)} disabled={!credential?.enabled}/> I understand Cortensor controls charges associated with my key; BERTH does not buy provider service.</label><p className="smallNote">Provider quota remains UNKNOWN. Model discovery does not verify plan status, remaining capacity, or account identity.</p><button className="primary" disabled={busy || !!selected?.disabled_at || (budgetEnabled && (!credential?.enabled || !freePlanConfirmed || !executionConsent || !billingRiskAccepted))}>Save workspace budget</button></form>}
          </div>
        </div>
      </div>
      {canManage && <div className="panel workspaceDisablePanel"><div className="panelHead"><div><h2>Disable workspace</h2><p>Blocks new sessions and execution. Data remains available for export under workspace retention policy.</p></div><span className="statusTag warning">DESTRUCTIVE</span></div><form className="disableWorkspaceForm" onSubmit={disableWorkspace}><label htmlFor="disable-workspace-label"><span>Type <b>{selected?.label}</b> to confirm</span><input id="disable-workspace-label" value={disableLabel} onChange={(e) => setDisableLabel(e.target.value)} disabled={!!selected?.disabled_at || busy}/></label><button className="dangerButton" type="submit" disabled={busy || !!selected?.disabled_at || disableLabel.trim() !== selected?.label}>Disable workspace</button></form></div>}
    </>}
    {selectedId === 'owner' && accountOwner && <div className="panel ownerBudgetPanel"><div className="panelHead"><div><h2>Account owner budget</h2><p>Private verification grant for the owner workspace.</p></div><span className="statusTag">SHARED GRANT</span></div><div className="budgetUsage"><div><small>Attempts used</small><b>{data?.usage?.usage?.attempts ?? 'Unknown'}</b><span>of {data?.usage?.grant?.attempts ?? 'Unknown'}</span></div><div><small>Tokens accounted</small><b>{data?.usage?.usage?.accounted_tokens ?? 'Unknown'}</b><span>of {data?.usage?.grant?.tokens ?? 'Unknown'}</span></div><div><small>Unsettled attempts</small><b>{data?.usage?.usage?.unknown_attempts ?? 'Unknown'}</b><span>remain reserved</span></div></div><p className="smallNote">New workspaces never draw from this grant. Each needs its own verified Cortensor credential and separately allocated budget. Historical Portal headroom is an owner-observed snapshot, not live telemetry.</p><div className="workspaceHeaderActions"><button className="secondary" type="button" onClick={() => setSection('Demand exchange')}>Review demand-sharing consent</button><a className="secondary workspaceShowcaseLink" href="/showcase">Open credential-free synthetic showcase</a></div></div>}
    {issued?.token && <div className="panel oneTimeTokenPanel" role="region" aria-labelledby="one-time-token-heading"><div className="panelHead"><div><h2 id="one-time-token-heading">{issued.kind === 'invitation' ? 'One-time developer invitation' : 'One-time workspace owner key'}</h2><p>Held only in page memory; it is not recoverable after leaving or reloading.</p></div><span className="pill warning">SHOWN ONCE</span></div><label className="tokenLabel" htmlFor="issued-once-token">Private access token<input id="issued-once-token" type="password" readOnly value={issued.token} onFocus={(e) => e.currentTarget.select()}/></label><p className="smallNote">{issued.kind === 'invitation' ? 'Role: ' + issued.role + ' · expires ' + (issued.expires_at || 'as shown above') + '. Developer accepts it at /invitation.' : 'Workspace: ' + issued.label + '. This key belongs only to that tenant.'}</p><div className="workspaceHeaderActions"><button className="primary" type="button" onClick={() => void copyToken()}>Copy one-time token</button><button className="secondary" type="button" onClick={() => setIssued(null)}>Clear token</button></div></div>}
    {(loading || error || notice) && <div className="workspaceFeedback">{loading && <p role="status">Loading workspace controls…</p>}{error && <div className="alert error" role="alert"><b>Workspace action needs attention.</b><span>{error}</span><button type="button" onClick={() => setError('')}>Dismiss</button></div>}{notice && <div className="alert success"><b>{notice}</b><button type="button" onClick={() => setNotice('')}>Dismiss</button></div>}</div>}
  </section>;
}
