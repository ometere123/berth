'use client';

import {useRef,useState} from 'react';

const utf8Size = (data: string) => new TextEncoder().encode(data).length;
const bodyLimit = 32768;
type Bundle = {
  envelope: {signature_algorithm: 'Ed25519'; issuer_id: string; key_id: string; content_sha256: string; body: {state: string; consent_scope: string}};
  trust: {algorithm: 'Ed25519'; issuer_id: string; key_id: string; public_key_base64: string};
};
type ImportRequest = Bundle & {consent: {owner_confirmed: true; import_opt_in: true}; capacity_reservation: false};
const importRequest = (bundle: Bundle): ImportRequest => ({
  envelope: bundle.envelope, trust: bundle.trust, consent: {owner_confirmed: true, import_opt_in: true}, capacity_reservation: false,
});

export function downloadDemandContract(record: {id: string; revision: number} & Bundle) {
  // Never export raw response rows or workspace-local metadata.
  const url = URL.createObjectURL(new Blob([JSON.stringify({envelope: record.envelope, trust: record.trust}, null, 2)], {type: 'application/json'}));
  const link = document.createElement('a');
  link.href=url;
  link.download=`berth-demand-${record.id}-r${record.revision}.json`;
  link.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}

export default function ContractTransfer({canImport,busy,submit}: {
  canImport: boolean; busy: boolean;
  submit: (path: string, body: ImportRequest) => Promise<{imported?: boolean; replayed?: boolean; capacity_reservation?: boolean} | null>;
}) {
  const input = useRef<HTMLInputElement>(null);
  const readVersion = useRef(0);
  const [bundle,setBundle]=useState<Bundle|null>(null);
  const [consent,setConsent]=useState(false);
  const [error,setError]=useState('');
  const [status,setStatus]=useState('');
  async function choose(file?: File) {
    const version = ++readVersion.current;
    setBundle(null); setConsent(false); setError(''); setStatus('');
    if (!file) return;
    try {
      if(file.size>bodyLimit)throw new Error('Choose a signed contract file under 32 KiB.');
      const parsed: Bundle = JSON.parse(await file.text());
      const e=parsed?.envelope, t=parsed?.trust;
      if(e?.signature_algorithm!=='Ed25519'||t?.algorithm!=='Ed25519'||typeof e.issuer_id!=='string'||typeof e.key_id!=='string'||typeof t.public_key_base64!=='string'||e.issuer_id!==t.issuer_id||e.key_id!==t.key_id||
        !/^[0-9a-f]{64}$/.test(e.content_sha256)||e.body?.state!=='SHARED'||e.body?.consent_scope!=='AGGREGATE_ONLY') {
        throw new Error('Choose a shareable signed BERTH contract with its issuer key. Private drafts cannot be imported.');
      }
      if(utf8Size(JSON.stringify(importRequest(parsed)))>bodyLimit)throw new Error('This bundle exceeds the import request limit.');
      if(version===readVersion.current)setBundle(parsed);
    } catch(e) {
      if(version===readVersion.current)setError(e instanceof SyntaxError?'The file is not valid JSON.':e instanceof Error?e.message:'Could not read this file.');
    }
  }

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if(!canImport||!consent||!bundle||busy)return;
    const result=await submit('/api/v1/demand-contracts/import',importRequest(bundle));
    if(result?.imported===true&&result.capacity_reservation===false) {
      setStatus(result.replayed?'This verified revision was already in this workspace.':'Signed contract imported. No provider capacity was reserved.');
      setBundle(null);setConsent(false);
      if(input.current)input.current.value='';
    }
  }

  if(!canImport)return null;
  return <section className="panel" aria-labelledby="contract-import-heading">
    <h2 id="contract-import-heading">Import a signed demand contract</h2>
    <p>Use a shareable BERTH JSON bundle from a known issuer. The destination verifies its signature against a trusted signing key. Import does not reserve capacity or opt this workspace into aggregation.</p>
    <form className="stackForm" onSubmit={save}>
      <label>Signed contract JSON<input ref={input} type="file" accept="application/json,.json" disabled={busy} onChange={event=>void choose(event.target.files?.[0])}/></label>
      {error&&<p className="inlineError" role="alert">{error}</p>}
      {bundle&&<p>Selected issuer: {bundle.envelope.issuer_id}. Signature not yet verified.</p>}
      <label className="checkLabel"><input type="checkbox" checked={consent} disabled={!bundle||busy} onChange={event=>setConsent(event.target.checked)}/> I consent to importing this contract into the current workspace.</label>
      <button className="secondary" type="submit" disabled={!bundle||!consent||busy}>Verify and import contract</button>
    </form>
    {status&&<p role="status">{status}</p>}
  </section>;
}
