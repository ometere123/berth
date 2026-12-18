import { canonical, persistRunReceipt, receipt, type RunReceiptInput } from './receipts';
import { summarizeProfile, conservativeAdmissionTokens, MAX_PROVIDER_ATTEMPT_RESERVATION_TOKENS } from './profile_math';
import { classifyRunnerOutcome } from './execution_outcome';
import { verifyAgentResult } from './runner_result';
import { decryptWorkspaceCredential, encryptWorkspaceCredential, fingerprintWorkspaceCredential } from './workspace_crypto';
type QueueBody = { job_id?: string; schedule_id?: string; scheduled_for?: string; wake_at?: string };
type Env = { DB: D1Database; SESSION_SECRET: string; ADMIN_PASSWORD: string; RUNNER_TOKEN?: string; RUNNER_URL?: string; RUNNER_CREDENTIAL_SCOPE?:string; WEB_ORIGIN?: string; BERTH_DATA_MODE?: string; RECEIPT_PRIVATE_KEY?: string; RECEIPT_PUBLIC_KEY?: string; EXECUTIONS?:Queue<QueueBody> };
function dataMode(env:Env):'LIVE'|'FIXTURE'{return env.BERTH_DATA_MODE==='FIXTURE'?'FIXTURE':'LIVE'}
const json=(body:unknown,status=200,headers:HeadersInit={})=>new Response(JSON.stringify(body),{status,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store',...headers}});
const encoder=new TextEncoder();
const grantCapsSql=`SELECT g.request_cap+COALESCE(SUM(e.request_delta),0) AS request_cap,g.token_cap+COALESCE(SUM(e.token_delta),0) AS token_cap FROM verification_grant g LEFT JOIN verification_grant_extensions e ON e.grant_id=g.id WHERE g.id='initial-2026-12-16' GROUP BY g.id`;
async function grantCaps(env:Env){return await env.DB.prepare(grantCapsSql).first<{request_cap:number;token_cap:number}>()??{request_cap:0,token_cap:0}}
function canManageWorkspace(actor:Actor,workspaceId:string){return actor.legacyOwner||(actor.role==='owner'&&actor.workspaceId===workspaceId)}
async function workspaceBudget(env:Env,workspaceId:string){return await env.DB.prepare('SELECT workspace_id,request_cap,token_cap,enabled,provider_free_plan_confirmed,updated_at,updated_by FROM workspace_execution_budgets WHERE workspace_id=?').bind(workspaceId).first<any>()}
async function workspaceUsage(env:Env,workspaceId:string){return await env.DB.prepare("SELECT COUNT(*) AS attempts,COALESCE(SUM(COALESCE(r.actual_tokens,a.actual_tokens,a.reserved_tokens)),0) AS accounted_tokens,COALESCE(SUM(CASE WHEN a.state='UNKNOWN' THEN a.reserved_tokens ELSE 0 END),0) AS unknown_holds FROM verification_attempts a LEFT JOIN verification_attempt_reconciliations r ON r.attempt_id=a.id WHERE a.workspace_id=?").bind(workspaceId).first<{attempts:number;accounted_tokens:number;unknown_holds:number}>()??{attempts:0,accounted_tokens:0,unknown_holds:0}}
async function enabledWorkspaceCredential(env:Env,workspaceId:string){return await env.DB.prepare("SELECT ciphertext_b64,nonce_b64,salt_b64,eligible_models_json,verified_at FROM workspace_cortensor_credentials WHERE workspace_id=? AND provider='cortensor' AND enabled=1 AND revoked_at IS NULL AND ciphertext_b64 IS NOT NULL AND nonce_b64 IS NOT NULL AND salt_b64 IS NOT NULL AND verified_at IS NOT NULL").bind(workspaceId).first<{ciphertext_b64:string;nonce_b64:string;salt_b64:string;eligible_models_json:string;verified_at:string}>()}
async function executionReady(env:Env,workspaceId:string){
 if(workspaceId==='owner')return true;
 if(env.RUNNER_CREDENTIAL_SCOPE!=='workspace-v1')return false;
 const [workspace,budget,credential]=await Promise.all([
  env.DB.prepare('SELECT disabled_at FROM workspaces WHERE id=?').bind(workspaceId).first<{disabled_at:string|null}>(),
  workspaceBudget(env,workspaceId),
  enabledWorkspaceCredential(env,workspaceId),
 ]);
 return !!workspace&&!workspace.disabled_at&&!!budget&&budget.enabled===1&&budget.provider_free_plan_confirmed===1&&budget.request_cap>0&&budget.token_cap>0&&!!credential;
}
async function workspaceRunnerCredential(env:Env,workspaceId:string,model:string){
 if(workspaceId==='owner')return null;
 const row=await enabledWorkspaceCredential(env,workspaceId);if(!row||!JSON.parse(row.eligible_models_json).includes(model))return null;
 return await decryptWorkspaceCredential(env.SESSION_SECRET,workspaceId,{ciphertext_b64:row.ciphertext_b64,nonce_b64:row.nonce_b64,salt_b64:row.salt_b64});
}
async function verifyCortensorCredential(apiKey:string):Promise<string[]>{
 const response=await fetch('https://api.cortensor.app/v1/models',{headers:{authorization:`Bearer ${apiKey}`},signal:AbortSignal.timeout(10000),redirect:'error'});
 if(!response.ok)throw new Error('provider credential or model discovery could not be verified');
 let body:any;try{body=await response.json()}catch{throw new Error('provider model discovery response is invalid')}
 const models:string[]=Array.isArray(body?.data)?body.data.map((m:any)=>typeof m?.id==='string'?m.id:null).filter((m:string|null):m is string=>m==='oss-20b'||m==='qwen'):[];
 const eligible=[...new Set(models)].sort();if(!eligible.length)throw new Error('provider credential has no eligible BERTH model');return eligible;
}
async function hmac(secret:string,value:string){const key=await crypto.subtle.importKey('raw',encoder.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign','verify']);return new Uint8Array(await crypto.subtle.sign('HMAC',key,encoder.encode(value)));}
function b64(bytes:Uint8Array){return btoa(String.fromCharCode(...bytes)).replace(/=/g,'').replace(/\+/g,'-').replace(/\//g,'_')}
async function token(secret:string,payload:string){return `${b64(encoder.encode(payload))}.${b64(await hmac(secret,payload))}`}
type Actor={workspaceId:string;principalId:string;role:'owner'|'operator'|'editor'|'viewer';legacyOwner:boolean};
async function validSession(req:Request,env:Env):Promise<Actor|null>{
 const raw=cookie(req,'berth_session');if(!raw)return null;const [p,s]=raw.split('.');if(!p||!s)return null;
 try{
  let encoded=p.replace(/-/g,'+').replace(/_/g,'/');encoded+='='.repeat((4-encoded.length%4)%4);
  const payload=atob(encoded),expected=b64(await hmac(env.SESSION_SECRET,payload));let diff=s.length^expected.length;
  for(let i=0;i<Math.min(s.length,expected.length);i++)diff|=s.charCodeAt(i)^expected.charCodeAt(i);
  if(diff!==0)return null;
  if(payload.startsWith('owner:')&&Number(payload.split(':')[1])>Date.now())return{workspaceId:'owner',principalId:'legacy-owner',role:'owner',legacyOwner:true};
  const parts=payload.split(':');if(parts.length!==4||parts[0]!=='member'||!Number.isFinite(Number(parts[3]))||Number(parts[3])<=Date.now())return null;
  const member=await env.DB.prepare("SELECT m.workspace_id,m.principal_id,m.role FROM workspace_memberships m JOIN workspaces w ON w.id=m.workspace_id WHERE m.id=? AND m.workspace_id=? AND m.revoked_at IS NULL AND w.disabled_at IS NULL").bind(parts[1],parts[2]).first<{workspace_id:string;principal_id:string;role:Actor['role']}>();
  // The legacy owner workspace is protected by the account-owner login. A
  // membership credential must never opt a new developer into that grant.
  return member&&member.workspace_id!=='owner'?{workspaceId:member.workspace_id,principalId:member.principal_id,role:member.role,legacyOwner:false}:null;
 }catch{return null}
}
function internal(req:Request,env:Env){const got=req.headers.get('authorization')||'';return !!env.RUNNER_TOKEN&&got===`Bearer ${env.RUNNER_TOKEN}`}
function originAllowed(req:Request,env:Env){return !!env.WEB_ORIGIN&&req.headers.get('origin')===env.WEB_ORIGIN}
function cookie(req:Request,name:string){return req.headers.get('cookie')?.split(';').map(v=>v.trim()).find(v=>v.startsWith(`${name}=`))?.slice(name.length+1)}
const acceptanceFields:Record<string,{scalar:Set<string>;array:Set<string>}>= {
 'docs-assistance':{scalar:new Set(['answer']),array:new Set(['citations','caveats','unknowns'])},
 'release-brief':{scalar:new Set(['compatibility_verdict','summary']),array:new Set(['compatibility_impacts','blockers','unknowns','citations'])},
 'incident-intake':{scalar:new Set(['title','summary','reported_impact','severity']),array:new Set(['affected_services','timeline','missing_facts','recommended_investigation','citations'])}
};
const legacyAcceptance:Record<string,Record<string,string>>={
 'docs-assistance':{'use only reviewed berth references':'citation:valid','cite a valid source id':'citation:valid','cite a valid reference source id':'citation:valid','cite a source id returned by the reference tool':'citation:valid','return the typed workload schema':'schema:typed','state unsupported information as unknown':'uncertainty:explicit','state unknown information explicitly':'uncertainty:explicit'},
 'release-brief':{'return a structured compatibility verdict':'field:compatibility_verdict:one_of:SUPPORTED|CONDITIONAL|INCOMPATIBLE|UNKNOWN','cite the reviewed release reference':'citation:berth:release:v1','list unsupported claims as unknown':'array:unknowns:present'},
 'incident-intake':{'return structured incident fields':'schema:typed','keep missing facts explicit':'array:missing_facts:present','recommend investigation without executing remediation':'incident:safe-investigation'}
};
function supportedAcceptanceCriteria(adapter:string,criteria:any){
 if(!Array.isArray(criteria)||criteria.length<1||criteria.length>10||!acceptanceFields[adapter])return false;
 return criteria.every((raw:any)=>{
  if(typeof raw!=='string'||raw.trim().length<4||raw.length>240)return false;
  const rule=legacyAcceptance[adapter][raw.trim().toLowerCase()]||raw.trim();
  if(['citation:valid','uncertainty:explicit','schema:typed'].includes(rule))return true;
  if(rule==='no-side-effects')return adapter==='incident-intake';
  if(rule==='incident:safe-investigation')return adapter==='incident-intake';
  if(/^citation:berth:(planning|evidence|execution|privacy|release|incident|scope):v1$/.test(rule))return true;
  const parts=rule.split(':',3);
  if(parts[0]==='field'&&acceptanceFields[adapter].scalar.has(parts[1])){
   return parts[2]==='present'||/^equals:.{1,200}$/.test(rule.slice(`field:${parts[1]}:`.length))||/^one_of:[A-Za-z0-9_|-]{3,180}$/.test(rule.slice(`field:${parts[1]}:`.length));
  }
  if(parts[0]==='array'&&acceptanceFields[adapter].array.has(parts[1])){
   const tail=rule.slice(`array:${parts[1]}:`.length);
   return tail==='present'||tail==='nonempty'||/^contains:.{1,200}$/.test(tail);
  }
  if(parts[0]==='text')return /^text:(contains|excludes):.{1,200}$/.test(rule);
  return false;
 });
}
async function digest(s:string){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',encoder.encode(s)))).map(x=>x.toString(16).padStart(2,'0')).join('')}
function contractView(row:any,_env?:Env){const body=JSON.parse(row.body_json),issuerId='berth-owner-workspace',keyId=row.key_id||(row.signature_algorithm==='Ed25519'?'berth-receipt-2026':null),envelope={schema_version:'1.0',body,canonicalization:'RFC8785',content_sha256:row.body_sha256,signature_algorithm:row.signature_algorithm||'NONE',signature_base64:row.signature||null,issuer_id:issuerId,key_id:keyId};const bucket=body.buckets?.[0],runs=Number(bucket?.requested_runs||1),resources=bucket?.resource_envelope||[];return{...row,body:{...body,declared_runs_per_day:runs,resource_envelope:{requests:runs?Number(resources.find((x:any)=>x.dimension==='REQUESTS')?.value||0)/runs:0,total_tokens:runs?Number(resources.find((x:any)=>x.dimension==='TOTAL_TOKENS')?.value||0)/runs:0},consent:{operator_opt_in:body.consent_scope==='AGGREGATE_ONLY'}},envelope,trust:row.public_key_base64?{issuer_id:issuerId,key_id:keyId,algorithm:'Ed25519',public_key_base64:row.public_key_base64}:null}}
function validDemandRequest(b:any){const e=b?.resource_envelope,c=b?.consent;return !!e&&Number.isInteger(e.requests)&&e.requests>=1&&e.requests<=100000&&Number.isInteger(e.total_tokens)&&e.total_tokens>=1&&e.total_tokens<=10000000&&(b.declared_runs_per_day===undefined||Number.isInteger(b.declared_runs_per_day)&&b.declared_runs_per_day>=1&&b.declared_runs_per_day<=100000)&&c?.owner_confirmed===true&&typeof c?.operator_opt_in==='boolean'&&b.capacity_reservation===false}
async function demandBody(env:Env,workspaceId:string,b:any,id:string,revision:number,issued:string,expires:string,supersedes:string|null){const runs=b.declared_runs_per_day??1,requests=runs*b.resource_envelope.requests,tokens=runs*b.resource_envelope.total_tokens;if(!Number.isSafeInteger(requests)||!Number.isSafeInteger(tokens))throw new Error('declared demand overflow');const pseudonym=b64(await hmac(env.SESSION_SECRET,`workspace:${workspaceId}:v1`));return{schema_version:'1.0',mode:dataMode(env),contract_id:id,revision,issuer_id:'berth-owner-workspace',workspace_pseudonym:pseudonym,created_at:issued,expires_at:expires,supersedes_digest:supersedes,state:b.consent.operator_opt_in?'SHARED':'DRAFT',consent_scope:b.consent.operator_opt_in?'AGGREGATE_ONLY':'PRIVATE',model_aliases:['oss-20b','qwen'],required_capabilities:['text'],provider_constraints:['cortensor'],observation:{from:issued,to:issued,sample_n:0,success_n:0,accounting_coverage:'UNKNOWN',receipt_refs:[]},demand_basis:'DECLARED',buckets:[{start_at:issued,end_at:new Date(Date.parse(issued)+86400000).toISOString(),requested_runs:runs,resource_envelope:[{dimension:'REQUESTS',value:requests,source:'DECLARED',missing_reason:null,evidence_refs:[]},{dimension:'TOTAL_TOKENS',value:tokens,source:'DECLARED',missing_reason:null,evidence_refs:[]}],deadline_ms:86400000,priority:'NORMAL'}],assumption_refs:['workspace-declared demand; no provider reservation'],privacy_class:'RESTRICTED_SANITIZED',capacity_reservation:false}}
async function saveEvidence(env:Env,input:RunReceiptInput,prompt:string){return persistRunReceipt(env,input,prompt)}
async function saveProfile(env:Env,workspaceId:string,workloadId:string,revision:number,revisionHash:string){
 const terminal="('SUCCEEDED','FAILED','UNKNOWN_OUTCOME','CANCELED')";
 const modelRows=await env.DB.prepare(`SELECT DISTINCT json_extract(payload_json,'$.model') AS model FROM jobs WHERE workspace_id=? AND revision_hash=? AND json_extract(payload_json,'$.workload_id')=? AND state IN ${terminal}`).bind(workspaceId,revisionHash,workloadId).all();
 for(const modelRow of modelRows.results as Array<{model:string|null}>){
  if(!modelRow.model)continue;
  const rows=await env.DB.prepare(`SELECT id,state,created_at,CAST(json_extract(output_json,'$.elapsed_ms') AS INTEGER) AS elapsed_ms FROM jobs WHERE workspace_id=? AND revision_hash=? AND json_extract(payload_json,'$.workload_id')=? AND json_extract(payload_json,'$.model')=? AND state IN ${terminal} ORDER BY created_at`).bind(workspaceId,revisionHash,workloadId,modelRow.model).all();
  const jobs=rows.results as Array<{id:string;state:string;created_at:string;elapsed_ms:number|null}>;if(!jobs.length)continue;
  const attemptRows=await env.DB.prepare(`SELECT a.job_id,a.actual_tokens,a.reserved_tokens,a.state FROM verification_attempts a JOIN jobs j ON j.id=a.job_id WHERE j.workspace_id=? AND j.revision_hash=? AND json_extract(j.payload_json,'$.workload_id')=? AND json_extract(j.payload_json,'$.model')=? AND j.state IN ${terminal}`).bind(workspaceId,revisionHash,workloadId,modelRow.model).all();
  const attempts=attemptRows.results as Array<{job_id:string;actual_tokens:number|null;reserved_tokens:number;state:string}>;
  const stats=summarizeProfile(jobs,attempts),totals=stats.completeTotals;
  const successfulTotals=jobs.filter(j=>j.state==='SUCCEEDED').flatMap(j=>{const own=attempts.filter(a=>a.job_id===j.id);return own.length&&own.every(a=>a.actual_tokens!==null)?[own.reduce((n,a)=>n+(a.actual_tokens as number),0)]:[]}).sort((a,b)=>a-b);
  const quantile=(values:number[],p:number)=>values.length?values[Math.max(0,Math.ceil(p*values.length)-1)]:null;
  const latencies=jobs.map(j=>j.elapsed_ms).filter((n):n is number=>typeof n==='number'&&Number.isInteger(n)&&n>=0).sort((a,b)=>a-b);
  const missingRuns=stats.missingRuns,unknownAttempts=stats.unknownAttempts;
  const version=await env.DB.prepare('SELECT COALESCE(MAX(version),0)+1 AS v FROM workload_profiles WHERE workspace_id=? AND workload_id=? AND revision=? AND revision_hash=? AND model=?').bind(workspaceId,workloadId,revision,revisionHash,modelRow.model).first<{v:number}>();
  await env.DB.prepare('INSERT INTO workload_profiles(id,workspace_id,workload_id,revision,version,status,sample_count,request_count,measured_tokens,reserved_tokens,latency_ms_p50,latency_ms_p95,success_count,unknown_count,updated_at,token_p95,revision_hash,model,failure_count,run_count,complete_run_count,observed_from,observed_to,successful_token_p95,successful_sample_count) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)').bind(crypto.randomUUID(),workspaceId,workloadId,revision,version?.v||1,missingRuns?'PARTIAL_TELEMETRY':stats.successCount?'MEASURED':'FAILED_ONLY',totals.length,attempts.length,quantile(totals,.5),stats.reservedTokens,quantile(latencies,.5),quantile(latencies,.95),stats.successCount,unknownAttempts+stats.uninstrumentedRuns,new Date().toISOString(),quantile(totals,.95),revisionHash,modelRow.model,stats.failureCount,jobs.length,totals.length,jobs[0].created_at,jobs[jobs.length-1].created_at,quantile(successfulTotals,.95),successfulTotals.length).run();
 }
}
async function enqueuePending(env:Env){
 if(!env.EXECUTIONS)return;
 const pending=await env.DB.prepare("SELECT id FROM jobs WHERE state='QUEUED' AND (queue_enqueued_at IS NULL OR julianday(queue_enqueued_at)<=julianday('now','-90 seconds')) ORDER BY created_at LIMIT 20").all();
 for(const job of pending.results as Array<{id:string}>){
  const claimed=await env.DB.prepare("UPDATE jobs SET queue_enqueued_at=datetime('now') WHERE id=? AND state='QUEUED' AND (queue_enqueued_at IS NULL OR julianday(queue_enqueued_at)<=julianday('now','-90 seconds'))").bind(job.id).run();
  if(!claimed.meta.changes)continue;
  try{await env.EXECUTIONS.send({job_id:job.id})}
  catch(error){await env.DB.prepare("UPDATE jobs SET queue_enqueued_at=NULL,error_code='QUEUE_DISPATCH_PENDING' WHERE id=? AND state='QUEUED'").bind(job.id).run();throw error}
 }
}
async function ensureScheduleQueueEvent(env:Env,scheduleId:string,occurrenceAt:string){
 if(!env.EXECUTIONS)throw new Error('execution_queue_unavailable');
 const schedule=await env.DB.prepare('SELECT enabled,withdrawn_at,next_run_at FROM schedules WHERE id=?').bind(scheduleId).first<{enabled:number;withdrawn_at:string|null;next_run_at:string}>();
 if(!schedule||schedule.enabled!==1||schedule.withdrawn_at||schedule.next_run_at!==occurrenceAt)return false;
 const due=Date.parse(occurrenceAt);if(!Number.isFinite(due))throw new Error('invalid_schedule_time');
 const now=Date.now(),delay=Math.max(0,Math.min(86400,Math.ceil((due-now)/1000))),wakeAt=new Date(now+delay*1000).toISOString();
 await env.DB.prepare("INSERT OR IGNORE INTO schedule_queue_events(schedule_id,occurrence_at,wake_at,state,created_at) VALUES(?,?,?,'PENDING',?)").bind(scheduleId,occurrenceAt,wakeAt,new Date(now).toISOString()).run();
 const event=await env.DB.prepare('SELECT state FROM schedule_queue_events WHERE schedule_id=? AND occurrence_at=?').bind(scheduleId,occurrenceAt).first<{state:string}>();
 if(event?.state==='SENT')return true;
 if(event?.state==='CANCELED')await env.DB.prepare("UPDATE schedule_queue_events SET state='PENDING',wake_at=?,created_at=? WHERE schedule_id=? AND occurrence_at=? AND state='CANCELED'").bind(wakeAt,new Date(now).toISOString(),scheduleId,occurrenceAt).run();
 const claimAt=new Date(now).toISOString();
 const claimed=await env.DB.prepare("UPDATE schedule_queue_events SET state='SENDING',wake_at=?,created_at=? WHERE schedule_id=? AND occurrence_at=? AND (state='PENDING' OR (state='SENDING' AND julianday(created_at)<=julianday('now','-60 seconds')))").bind(wakeAt,claimAt,scheduleId,occurrenceAt).run();
 if(!claimed.meta.changes)return true;
 try{await env.EXECUTIONS.send({schedule_id:scheduleId,scheduled_for:occurrenceAt,wake_at:wakeAt},{delaySeconds:delay})}
 catch(error){await env.DB.prepare("UPDATE schedule_queue_events SET state='PENDING' WHERE schedule_id=? AND occurrence_at=? AND state='SENDING' AND created_at=?").bind(scheduleId,occurrenceAt,claimAt).run();throw error}
 await env.DB.prepare("UPDATE schedule_queue_events SET state='SENT' WHERE schedule_id=? AND occurrence_at=? AND state='SENDING' AND created_at=?").bind(scheduleId,occurrenceAt,claimAt).run();
 return true;
}
async function runScheduleOccurrence(env:Env,scheduleId:string,occurrenceAt:string){
 const schedule=await env.DB.prepare('SELECT id,workspace_id,workload_id,enabled,interval_minutes,payload_json,next_run_at,withdrawn_at,verified_plan_id,verified_plan_hash,remaining_runs FROM schedules WHERE id=?').bind(scheduleId).first<{id:string;workspace_id:string;workload_id:string;enabled:number;interval_minutes:number;payload_json:string;next_run_at:string;withdrawn_at:string|null;verified_plan_id:string|null;verified_plan_hash:string|null;remaining_runs:number}>();
 if(!schedule||schedule.enabled!==1||schedule.withdrawn_at)return;
 const workspaceId=schedule.workspace_id;
 if(schedule.next_run_at!==occurrenceAt){
  await enqueuePending(env);
  await ensureScheduleQueueEvent(env,schedule.id,schedule.next_run_at);
  return;
 }
 const due=Date.parse(occurrenceAt);if(!Number.isFinite(due)||due>Date.now())return;
 const approval=schedule.verified_plan_id&&schedule.verified_plan_hash?await env.DB.prepare("SELECT expires_at,scope_json FROM verified_plans WHERE workspace_id=? AND id=? AND plan_hash=? AND state='APPROVED'").bind(workspaceId,schedule.verified_plan_id,schedule.verified_plan_hash).first<{expires_at:string;scope_json:string}>():null;
 const planned=approval?JSON.parse(approval.scope_json):null,latest=planned?.scope?.find((x:any)=>x.workload_id===schedule.workload_id),currentWorkload=await env.DB.prepare('SELECT manifest_json FROM workloads WHERE workspace_id=? AND id=?').bind(workspaceId,schedule.workload_id).first<{manifest_json:string}>(),scheduledPayload=JSON.parse(schedule.payload_json),questionMatches=latest?.execution_question_sha256?typeof scheduledPayload.question==='string'&&await digest(scheduledPayload.question)===latest.execution_question_sha256:true;
 const ledgerWorkspace=planned?.ledger?.workspace_id||'owner';
 const ledger=ledgerWorkspace===workspaceId?await env.DB.prepare('SELECT COUNT(*) attempts,COALESCE(SUM(COALESCE(r.actual_tokens,a.actual_tokens,a.reserved_tokens)),0) tokens FROM verification_attempts a LEFT JOIN verification_attempt_reconciliations r ON r.attempt_id=a.id WHERE a.workspace_id=?').bind(workspaceId).first<{attempts:number;tokens:number}>():null;
 const profile=latest?await env.DB.prepare('SELECT id FROM workload_profiles WHERE workspace_id=? AND workload_id=? AND revision_hash=? AND model=? ORDER BY version DESC LIMIT 1').bind(workspaceId,schedule.workload_id,latest.revision_hash,latest.model).first<{id:string}>():null;
 const workspaceCanDispatch=workspaceId==='owner'||await executionReady(env,workspaceId);
 if(schedule.remaining_runs<1||!approval||Date.parse(approval.expires_at)<=Date.now()||!latest||!currentWorkload||await digest(currentWorkload.manifest_json)!==latest.revision_hash||profile?.id!==latest.profile_id||!questionMatches||!workspaceCanDispatch||ledgerWorkspace!==workspaceId||ledger?.attempts!==planned.ledger.attempts||ledger?.tokens!==planned.ledger.accounted_tokens){
  await env.DB.prepare("UPDATE schedules SET enabled=0 WHERE workspace_id=? AND id=? AND next_run_at=?").bind(workspaceId,schedule.id,occurrenceAt).run();return;
 }
 const payload=JSON.stringify({...scheduledPayload,workload_id:schedule.workload_id}),parsed=JSON.parse(payload),now=new Date().toISOString(),nextAt=new Date(due+schedule.interval_minutes*60000).toISOString(),jobId=crypto.randomUUID(),key=`schedule:${schedule.id}:${occurrenceAt}`;
 const result=await env.DB.batch([
  env.DB.prepare("INSERT OR IGNORE INTO jobs(id,workspace_id,kind,state,idempotency_key,revision_hash,created_at,schedule_id,payload_json) SELECT ?,?,?, 'QUEUED',?,?,?,?,? WHERE EXISTS(SELECT 1 FROM schedules s JOIN verified_plans p ON p.id=s.verified_plan_id AND p.plan_hash=s.verified_plan_hash WHERE s.workspace_id=? AND s.id=? AND s.enabled=1 AND s.remaining_runs>0 AND s.withdrawn_at IS NULL AND s.next_run_at=? AND p.state='APPROVED' AND julianday(p.expires_at)>julianday('now'))").bind(jobId,workspaceId,parsed.adapter_id||'docs-assistance',key,parsed.revision_hash,now,schedule.id,payload,workspaceId,schedule.id,occurrenceAt),
  env.DB.prepare('UPDATE schedules SET next_run_at=?,last_run_at=?,remaining_runs=remaining_runs-1,enabled=CASE WHEN remaining_runs<=1 THEN 0 ELSE enabled END WHERE workspace_id=? AND id=? AND next_run_at=? AND enabled=1 AND withdrawn_at IS NULL AND remaining_runs>0').bind(nextAt,now,workspaceId,schedule.id,occurrenceAt)
 ]);
 if(result[1].meta.changes===1){
  await enqueuePending(env);
  if(schedule.remaining_runs>1)await ensureScheduleQueueEvent(env,schedule.id,nextAt);
 }
}
async function scheduleQueueMessage(message:Message<QueueBody>,env:Env){
 const id=message.body?.schedule_id,dueAt=message.body?.scheduled_for;
 if(typeof id!=='string'||typeof dueAt!=='string'){message.ack();return}
 const schedule=await env.DB.prepare('SELECT enabled,withdrawn_at,next_run_at FROM schedules WHERE id=?').bind(id).first<{enabled:number;withdrawn_at:string|null;next_run_at:string}>();
 if(!schedule||schedule.enabled!==1||schedule.withdrawn_at){message.ack();return}
 if(schedule.next_run_at!==dueAt){await runScheduleOccurrence(env,id,dueAt);message.ack();return}
 const remaining=Math.ceil((Date.parse(dueAt)-Date.now())/1000);
 if(remaining>0){message.retry({delaySeconds:Math.min(86400,Math.max(1,remaining))});return}
 await runScheduleOccurrence(env,id,dueAt);
 message.ack();
}
async function deadLetterBatch(batch:MessageBatch<QueueBody>,env:Env){
 for(const message of batch.messages){
  const input=message.body&&typeof message.body==='object'?message.body:{};
  const jobId=typeof input.job_id==='string'&&/^[0-9a-f-]{36}$/i.test(input.job_id)?input.job_id:null;
  const scheduleId=typeof input.schedule_id==='string'&&/^[0-9a-f-]{36}$/i.test(input.schedule_id)?input.schedule_id:null;
  const scheduledFor=typeof input.scheduled_for==='string'&&Number.isFinite(Date.parse(input.scheduled_for))?input.scheduled_for:null;
  const related=jobId?await env.DB.prepare('SELECT workspace_id FROM jobs WHERE id=?').bind(jobId).first<{workspace_id:string}>():scheduleId?await env.DB.prepare('SELECT workspace_id FROM schedules WHERE id=?').bind(scheduleId).first<{workspace_id:string}>():null;
  const workspaceId=related?.workspace_id||'owner';
  const safeBody:QueueBody={...(jobId?{job_id:jobId}:{}),...(scheduleId?{schedule_id:scheduleId}:{}),...(scheduledFor?{scheduled_for:scheduledFor}:{})};
  await env.DB.prepare("INSERT OR IGNORE INTO queue_dead_letters(message_id,workspace_id,source_queue,attempts,job_id,schedule_id,scheduled_for,payload_json,state,created_at) VALUES(?,?,?,?,?,?,?,?,'OPEN',?)").bind(message.id,workspaceId,batch.queue,Math.max(0,Number(message.attempts)||0),jobId,scheduleId,scheduledFor,JSON.stringify(safeBody),message.timestamp.toISOString()).run();
  if(scheduleId&&scheduledFor)await env.DB.prepare("UPDATE schedule_queue_events SET state='DEAD_LETTERED' WHERE schedule_id=? AND occurrence_at=? AND state IN ('PENDING','SENDING','SENT')").bind(scheduleId,scheduledFor).run();
  if(jobId&&related)await env.DB.prepare("UPDATE jobs SET state=CASE WHEN state='RUNNING' THEN 'UNKNOWN_OUTCOME' WHEN state='LEASED' THEN 'QUEUED' ELSE state END,error_code=CASE WHEN state='RUNNING' THEN 'QUEUE_RETRIES_EXHAUSTED_AFTER_RUN' WHEN state='LEASED' THEN 'QUEUE_RETRIES_EXHAUSTED_BEFORE_RUN' WHEN state='QUEUED' THEN 'QUEUE_RETRIES_EXHAUSTED' ELSE error_code END,fencing_token=CASE WHEN state IN ('RUNNING','LEASED') THEN fencing_token+1 ELSE fencing_token END,lease_expires_at=CASE WHEN state IN ('RUNNING','LEASED') THEN NULL ELSE lease_expires_at END,queue_enqueued_at=CASE WHEN state='LEASED' THEN NULL ELSE queue_enqueued_at END WHERE id=? AND workspace_id=?").bind(jobId,workspaceId).run();
  message.ack();
 }
}
async function scheduledTick(env:Env){
 await env.DB.prepare("INSERT INTO control_events(id,event_type,created_at) VALUES(?,?,datetime('now'))").bind(crypto.randomUUID(),'cron_tick').run();
 const expired=await env.DB.prepare("SELECT id FROM jobs WHERE state IN ('LEASED','RUNNING') AND lease_expires_at IS NOT NULL AND julianday(lease_expires_at)<=julianday('now') LIMIT 100").all();
 for(const row of expired.results as Array<{id:string}>){await env.DB.prepare("UPDATE jobs SET state=CASE WHEN state='LEASED' THEN 'QUEUED' ELSE 'UNKNOWN_OUTCOME' END,error_code=CASE WHEN state='LEASED' THEN NULL ELSE 'LEASE_EXPIRED_OUTCOME_UNKNOWN' END,fencing_token=fencing_token+1,lease_expires_at=NULL,queue_enqueued_at=CASE WHEN state='LEASED' THEN NULL ELSE queue_enqueued_at END WHERE id=? AND state IN ('LEASED','RUNNING') AND lease_expires_at IS NOT NULL AND julianday(lease_expires_at)<=julianday('now')").bind(row.id).run()}
 const due=await env.DB.prepare("SELECT id,workload_id,interval_minutes,payload_json,next_run_at FROM schedules WHERE enabled=1 AND withdrawn_at IS NULL AND julianday(next_run_at)<=julianday('now') ORDER BY next_run_at LIMIT 10").all();
 for(const schedule of due.results as Array<{id:string;next_run_at:string}>){await runScheduleOccurrence(env,schedule.id,schedule.next_run_at)}
 await enqueuePending(env)
}
async function queueBatch(batch:MessageBatch<QueueBody>,env:Env){
 for(const message of batch.messages){if(typeof message.body?.schedule_id==='string'){await scheduleQueueMessage(message,env);continue}const id=message.body?.job_id;if(typeof id!=='string'){message.ack();continue}
  const current=await env.DB.prepare('SELECT state,lease_expires_at FROM jobs WHERE id=?').bind(id).first<{state:string;lease_expires_at:string|null}>();
  if(!current){message.ack();continue}
  if((current.state==='LEASED'||current.state==='RUNNING')&&current.lease_expires_at){
   const expired=await env.DB.prepare("SELECT julianday(?)<=julianday('now') AS expired").bind(current.lease_expires_at).first<{expired:number}>();
   if(!expired?.expired){message.retry({delaySeconds:60});continue}
   if(current.state==='LEASED'){
    await env.DB.prepare("UPDATE jobs SET state='QUEUED',fencing_token=fencing_token+1,lease_expires_at=NULL,queue_enqueued_at=NULL WHERE id=? AND state='LEASED' AND julianday(lease_expires_at)<=julianday('now')").bind(id).run();
   }else{
    await env.DB.prepare("UPDATE jobs SET state='UNKNOWN_OUTCOME',error_code='LEASE_EXPIRED_OUTCOME_UNKNOWN',fencing_token=fencing_token+1,lease_expires_at=NULL WHERE id=? AND state='RUNNING' AND julianday(lease_expires_at)<=julianday('now')").bind(id).run();
    message.ack();continue;
   }
  }else if(current.state!=='QUEUED'){message.ack();continue}
  const claimed=await env.DB.prepare("UPDATE jobs SET state='LEASED',fencing_token=fencing_token+1,lease_expires_at=datetime('now','+8 minutes') WHERE id=? AND state='QUEUED'").bind(id).run();
  if(!claimed.meta.changes){message.retry({delaySeconds:30});continue}
  const job=await env.DB.prepare('SELECT id,workspace_id,kind,fencing_token,payload_json,revision_hash,created_at FROM jobs WHERE id=? AND state=\'LEASED\'').bind(id).first<{id:string;workspace_id:string;kind:string;fencing_token:number;payload_json:string;revision_hash:string;created_at:string}>();if(!job){message.ack();continue}
  const payload=JSON.parse(job.payload_json);if(!supportedAcceptanceCriteria(payload.adapter_id||job.kind,payload.acceptance_criteria)){await env.DB.prepare("UPDATE jobs SET state='FAILED',error_code='UNSUPPORTED_ACCEPTANCE_CRITERIA',lease_expires_at=NULL WHERE id=? AND state='LEASED' AND fencing_token=?").bind(id,job.fencing_token).run();message.ack();continue}
  // A non-owner execution can run only with a verified, workspace-scoped
  // credential. The secret is resolved immediately before dispatch and is
  // never persisted in the job payload or returned to a browser.
  let workspaceCredential:string|null=null;
  if(job.workspace_id!=='owner'){
   try{if(!await executionReady(env,job.workspace_id))throw new Error('workspace execution disabled');workspaceCredential=await workspaceRunnerCredential(env,job.workspace_id,payload.model)}catch{workspaceCredential=null}
   if(!workspaceCredential){await env.DB.prepare("UPDATE jobs SET state='FAILED',error_code='WORKSPACE_EXECUTION_CONFIGURATION_INVALID',lease_expires_at=NULL WHERE id=? AND state='LEASED' AND fencing_token=?").bind(id,job.fencing_token).run();message.ack();continue}
  }
  const started=await env.DB.prepare("UPDATE jobs SET state='RUNNING',error_code=NULL WHERE id=? AND state='LEASED' AND fencing_token=?").bind(id,job.fencing_token).run();if(!started.meta.changes){message.ack();continue}
  const runStartedAt=new Date().toISOString();try{
   if(!env.RUNNER_URL||!env.RUNNER_TOKEN)throw new Error('runner_unavailable');
   const headers=new Headers({'content-type':'application/json','authorization':`Bearer ${env.RUNNER_TOKEN}`});if(workspaceCredential){headers.set('x-berth-workspace-id',job.workspace_id);headers.set('x-berth-cortensor-key',workspaceCredential)}
   const response=await fetch(new URL('/internal/execute',env.RUNNER_URL),{method:'POST',headers,body:JSON.stringify({job_id:id,workload_id:payload.workload_id,adapter_id:payload.adapter_id||job.kind,question:payload.question,model:payload.model,workload_intent:payload.workload_intent,acceptance_criteria:payload.acceptance_criteria}),signal:AbortSignal.timeout(420000)});const data:any=await response.json();const rejectedDetail=data?.detail&&typeof data.detail==='object'?data.detail:null;const evidenceData=response.ok?data:rejectedDetail||data;const outputVerified=response.ok&&verifyAgentResult(data,payload.acceptance_criteria,dataMode(env)==='LIVE');const classified=classifyRunnerOutcome(response.status,outputVerified,rejectedDetail?.code);const state=classified.state;
   const endedAt=new Date().toISOString();const committed=await env.DB.prepare('UPDATE jobs SET state=?,output_json=?,error_code=?,lease_expires_at=NULL WHERE id=? AND state=\'RUNNING\' AND fencing_token=?').bind(state,response.ok?JSON.stringify(data):null,classified.errorCode,id,job.fencing_token).run();
   if(!committed.meta.changes){message.ack();continue}
   try{await saveEvidence(env,{workspaceId:job.workspace_id,jobId:id,workloadId:payload.workload_id,revision:payload.revision||1,revisionHash:job.revision_hash||payload.revision_hash,model:payload.model,adapterId:payload.adapter_id||job.kind,inputFingerprint:'pending',mode:data?.mode||dataMode(env),outcome:state,startedAt:runStartedAt,endedAt,data:evidenceData},payload.question)}catch{}
   try{await saveProfile(env,job.workspace_id,payload.workload_id,payload.revision||1,job.revision_hash||payload.revision_hash)}catch{try{await env.DB.prepare("INSERT INTO control_events(id,event_type,created_at) VALUES(?,'profile_refresh_failed',datetime('now'))").bind(crypto.randomUUID()).run()}catch{}}
  }catch{await env.DB.prepare("UPDATE jobs SET state='UNKNOWN_OUTCOME',error_code='RUNNER_OUTCOME_UNKNOWN',lease_expires_at=NULL WHERE id=? AND state='RUNNING' AND fencing_token=?").bind(id,job.fencing_token).run();try{await saveEvidence(env,{workspaceId:job.workspace_id,jobId:id,workloadId:payload.workload_id,revision:payload.revision||1,revisionHash:job.revision_hash||payload.revision_hash,model:payload.model,adapterId:payload.adapter_id||job.kind,inputFingerprint:'pending',mode:dataMode(env),outcome:'UNKNOWN_OUTCOME',startedAt:runStartedAt,endedAt:null},payload.question)}catch{}try{await saveProfile(env,job.workspace_id,payload.workload_id,payload.revision||1,job.revision_hash||payload.revision_hash)}catch{}}
  message.ack()
 }
}
async function readJson(req:Request){if(Number(req.headers.get('content-length')||0)>32768)throw new Error('body too large');const text=await req.text();if(text.length>32768)throw new Error('body too large');return JSON.parse(text)}
const app = {
 async fetch(req:Request,env:Env):Promise<Response>{
  const url=new URL(req.url), path=url.pathname;
  if(path==='/healthz')return json({ok:true,service:'berth-control-plane',as_of:new Date().toISOString()});
  if(req.method==='OPTIONS'){const origin=req.headers.get('origin');if(!origin||origin!==env.WEB_ORIGIN)return new Response(null,{status:403});return new Response(null,{status:204,headers:{'access-control-allow-origin':origin,'access-control-allow-credentials':'true','access-control-allow-methods':'GET,POST,PUT,OPTIONS','access-control-allow-headers':'content-type,idempotency-key,x-berth-csrf','vary':'Origin'}})}
  if(path==='/api/v1/auth/login'&&req.method==='POST'){
   if(!originAllowed(req,env))return json({error:'origin denied'},403);
   try{
    const body=await readJson(req);if(typeof body.password!=='string'||body.password.length>256)return json({error:'invalid credentials'},401);
    const ip=req.headers.get('cf-connecting-ip')||'unknown',ipHash=await digest(`${env.SESSION_SECRET}:${ip}`);
    const recent=await env.DB.prepare("SELECT COUNT(*) AS failures FROM auth_attempts WHERE ip_hash=? AND succeeded=0 AND created_at>datetime('now','-15 minutes')").bind(ipHash).first<{failures:number}>();
    if(Number(recent?.failures||0)>=10)return json({error:'too many sign-in attempts'},429);
    const a=encoder.encode(body.password),b=encoder.encode(env.ADMIN_PASSWORD);let diff=a.length^b.length;for(let i=0;i<Math.min(a.length,b.length);i++)diff|=a[i]^b[i];const legacyOk=diff===0;
    const credentialHash=!legacyOk&&/^berth_mem_[A-Za-z0-9_-]{43}$/.test(body.password)?await digest('membership:v1:'+body.password):null;
    const member=credentialHash?await env.DB.prepare("SELECT m.id,m.workspace_id,m.principal_id,m.role FROM workspace_memberships m JOIN workspaces w ON w.id=m.workspace_id WHERE m.credential_sha256=? AND m.revoked_at IS NULL AND w.disabled_at IS NULL").bind(credentialHash).first<{id:string;workspace_id:string;principal_id:string;role:Actor['role']}>():null;
    const ok=legacyOk||!!member;
    await env.DB.prepare("INSERT INTO auth_attempts(id,ip_hash,succeeded,created_at) VALUES(?,?,?,datetime('now'))").bind(crypto.randomUUID(),ipHash,ok?1:0).run();
    if(!ok)return json({error:'invalid credentials'},401);
    const exp=Date.now()+8*60*60*1000,signed=await token(env.SESSION_SECRET,legacyOk?`owner:${exp}`:`member:${member!.id}:${member!.workspace_id}:${exp}`),csrf=crypto.randomUUID()+crypto.randomUUID();
    const headers=new Headers({'content-type':'application/json; charset=utf-8','cache-control':'no-store'});headers.append('set-cookie',`berth_session=${signed}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=28800`);headers.append('set-cookie',`berth_csrf=${csrf}; Secure; SameSite=Lax; Path=/; Max-Age=28800`);return new Response(JSON.stringify({data:{role:legacyOk?'owner':member!.role,workspace_id:legacyOk?'owner':member!.workspace_id,csrf},meta:{schema_version:'1.0'}}),{status:200,headers})
   }catch{return json({error:'invalid request'},400)}
  }
  if(path==='/api/v1/auth/invitations/accept'&&req.method==='POST'){
   if(!originAllowed(req,env))return json({error:'origin denied'},403);
   try{
    const b=await readJson(req),inviteToken=b.invite_token;
    if(typeof inviteToken!=='string'||!/^berth_mem_[A-Za-z0-9_-]{43}$/.test(inviteToken))return json({error:'invitation is invalid or expired'},401);
    const credentialHash=await digest('membership:v1:'+inviteToken),now=new Date().toISOString();
    const invite=await env.DB.prepare("SELECT i.id,i.workspace_id,i.membership_id,i.principal_id,i.role,i.accepted_at,w.disabled_at FROM workspace_invitations i JOIN workspaces w ON w.id=i.workspace_id WHERE i.credential_sha256=? AND i.revoked_at IS NULL AND julianday(i.expires_at)>julianday('now')").bind(credentialHash).first<{id:string;workspace_id:string;membership_id:string;principal_id:string;role:Actor['role'];accepted_at:string|null;disabled_at:string|null}>();
    if(!invite||invite.disabled_at||invite.workspace_id==='owner')return json({error:'invitation is invalid or expired'},401);
    if(invite.accepted_at){const member=await env.DB.prepare('SELECT id,role FROM workspace_memberships WHERE id=? AND revoked_at IS NULL').bind(invite.membership_id).first<{id:string;role:Actor['role']}>();if(member)return json({data:{accepted:true,workspace_id:invite.workspace_id,member_id:member.id,role:member.role,replayed:true}});return json({error:'invitation has already been used'},409)}
    const accepted=await env.DB.batch([
     env.DB.prepare("UPDATE workspace_invitations SET accepted_at=? WHERE id=? AND accepted_at IS NULL AND revoked_at IS NULL AND julianday(expires_at)>julianday('now')").bind(now,invite.id),
     env.DB.prepare("INSERT OR IGNORE INTO workspace_memberships(id,workspace_id,principal_id,role,credential_sha256,created_at) SELECT ?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM workspace_invitations i JOIN workspaces w ON w.id=i.workspace_id WHERE i.id=? AND i.accepted_at=? AND i.revoked_at IS NULL AND julianday(i.expires_at)>julianday('now') AND w.disabled_at IS NULL)").bind(invite.membership_id,invite.workspace_id,invite.principal_id,invite.role,credentialHash,now,invite.id,now)
    ]);
    if(accepted[0].meta.changes!==1||accepted[1].meta.changes!==1){const member=await env.DB.prepare('SELECT id,role FROM workspace_memberships WHERE id=? AND credential_sha256=? AND revoked_at IS NULL').bind(invite.membership_id,credentialHash).first<{id:string;role:Actor['role']}>();if(member)return json({data:{accepted:true,workspace_id:invite.workspace_id,member_id:member.id,role:member.role,replayed:true}});return json({error:'invitation has already been used or expired'},409)}
    return json({data:{accepted:true,workspace_id:invite.workspace_id,member_id:invite.membership_id,role:invite.role}},201)
   }catch{return json({error:'invitation could not be accepted'},400)}
  }
   if(path==='/api/v1/auth/logout'&&req.method==='POST'){if(!originAllowed(req,env)||!cookie(req,'berth_csrf')||req.headers.get('x-berth-csrf')!==cookie(req,'berth_csrf'))return json({error:'origin or CSRF validation failed'},403);const h=new Headers({'content-type':'application/json'});h.append('set-cookie','berth_session=; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=0');h.append('set-cookie','berth_csrf=; Secure; SameSite=Lax; Path=/; Max-Age=0');return new Response(JSON.stringify({data:{logged_out:true}}),{headers:h})};
  if(path.startsWith('/internal/')){
   if(!internal(req,env))return json({error:'unauthorized'},401);
   try{
    if(path==='/internal/reserve'&&req.method==='POST'){
     const b=await readJson(req);if(!['oss-20b','qwen'].includes(b.model)||typeof b.id!=='string'||b.id.length>100||!Number.isInteger(b.reserve_tokens)||b.reserve_tokens<1||b.reserve_tokens>16000||typeof b.job_id!=='string'||b.job_id.length>120||typeof b.workload_id!=='string'||b.workload_id.length>120||typeof b.session_id!=='string'||b.session_id.length>100)return json({error:'invalid reservation'},422);
     const job=await env.DB.prepare("SELECT j.workspace_id,j.state,w.disabled_at FROM jobs j JOIN workspaces w ON w.id=j.workspace_id WHERE j.id=?").bind(b.job_id).first<{workspace_id:string;state:string;disabled_at:string|null}>();if(!job||job.state!=='RUNNING'||job.disabled_at)return json({error:'active workspace job required'},409);
     const workspaceId=job.workspace_id;
     // The persisted job is authoritative. A runner-supplied scope must match
     // it exactly; it can never opt into or spend the legacy owner grant.
     if(workspaceId==='owner'?(b.workspace_id!==undefined&&b.workspace_id!==null):(b.workspace_id!==workspaceId))return json({error:'reservation workspace does not match the persisted job'},403);
     if(workspaceId==='owner'){
      const sql=`INSERT INTO verification_attempts(id,workspace_id,model,state,reserved_tokens,actual_tokens,http_status,started_at,finished_at,job_id,workload_id,session_id) SELECT ?,'owner',?, 'RESERVED',?,NULL,NULL,datetime('now'),NULL,?,?,? WHERE (SELECT COUNT(*) FROM verification_attempts WHERE workspace_id='owner')<((SELECT request_cap FROM verification_grant WHERE id='initial-2026-12-16')+COALESCE((SELECT SUM(request_delta) FROM verification_grant_extensions WHERE grant_id='initial-2026-12-16'),0)) AND COALESCE((SELECT SUM(COALESCE(r.actual_tokens,a.actual_tokens,a.reserved_tokens)) FROM verification_attempts a LEFT JOIN verification_attempt_reconciliations r ON r.attempt_id=a.id WHERE a.workspace_id='owner'),0)+?<=((SELECT token_cap FROM verification_grant WHERE id='initial-2026-12-16')+COALESCE((SELECT SUM(token_delta) FROM verification_grant_extensions WHERE grant_id='initial-2026-12-16'),0)) AND EXISTS(SELECT 1 FROM jobs j JOIN workspaces w ON w.id=j.workspace_id WHERE j.id=? AND j.workspace_id='owner' AND j.state='RUNNING' AND w.disabled_at IS NULL) AND (SELECT COUNT(*) FROM verification_attempts WHERE job_id=?)<8 AND COALESCE((SELECT SUM(COALESCE(r.actual_tokens,a.actual_tokens,a.reserved_tokens)) FROM verification_attempts a LEFT JOIN verification_attempt_reconciliations r ON r.attempt_id=a.id WHERE a.job_id=?),0)+?<=32000 AND NOT EXISTS(SELECT 1 FROM verification_attempts WHERE id=?) AND NOT EXISTS(SELECT 1 FROM verification_attempts WHERE job_id=? AND state IN ('RESERVED','UNKNOWN'));`;
      const res=await env.DB.prepare(sql).bind(b.id,b.model,b.reserve_tokens,b.job_id,b.workload_id,b.session_id,b.reserve_tokens,b.job_id,b.job_id,b.job_id,b.reserve_tokens,b.id,b.job_id).run();if(!res.success||res.meta.changes!==1)return json({error:'account grant, active attempt, unknown outcome, or per-run limit prevents reservation'},429);
      const cap=await grantCaps(env);return json({data:{reserved:true,attempt_id:b.id,workspace_id:'owner',accounting_scope:'ACCOUNT_VERIFICATION_GRANT',request_cap:cap.request_cap,token_cap:cap.token_cap,per_run_requests:8,per_run_tokens:32000}});
     }
     const sql=`INSERT INTO verification_attempts(id,workspace_id,model,state,reserved_tokens,actual_tokens,http_status,started_at,finished_at,job_id,workload_id,session_id) SELECT ?,?,?, 'RESERVED',?,NULL,NULL,datetime('now'),NULL,?,?,? WHERE EXISTS(SELECT 1 FROM jobs j JOIN workspaces w ON w.id=j.workspace_id JOIN workspace_execution_budgets b ON b.workspace_id=j.workspace_id JOIN workspace_cortensor_credentials c ON c.workspace_id=j.workspace_id WHERE j.id=? AND j.workspace_id=? AND j.state='RUNNING' AND w.disabled_at IS NULL AND b.enabled=1 AND b.provider_free_plan_confirmed=1 AND c.enabled=1 AND c.verified_at IS NOT NULL AND c.revoked_at IS NULL AND c.ciphertext_b64 IS NOT NULL) AND (SELECT COUNT(*) FROM verification_attempts WHERE workspace_id=?)<(SELECT request_cap FROM workspace_execution_budgets WHERE workspace_id=? AND enabled=1 AND provider_free_plan_confirmed=1) AND COALESCE((SELECT SUM(COALESCE(r.actual_tokens,a.actual_tokens,a.reserved_tokens)) FROM verification_attempts a LEFT JOIN verification_attempt_reconciliations r ON r.attempt_id=a.id WHERE a.workspace_id=?),0)+?<=(SELECT token_cap FROM workspace_execution_budgets WHERE workspace_id=? AND enabled=1 AND provider_free_plan_confirmed=1) AND (SELECT COUNT(*) FROM verification_attempts WHERE job_id=?)<8 AND COALESCE((SELECT SUM(COALESCE(r.actual_tokens,a.actual_tokens,a.reserved_tokens)) FROM verification_attempts a LEFT JOIN verification_attempt_reconciliations r ON r.attempt_id=a.id WHERE a.job_id=?),0)+?<=32000 AND NOT EXISTS(SELECT 1 FROM verification_attempts WHERE id=?) AND NOT EXISTS(SELECT 1 FROM verification_attempts WHERE job_id=? AND state IN ('RESERVED','UNKNOWN'));`;
     const res=await env.DB.prepare(sql).bind(b.id,workspaceId,b.model,b.reserve_tokens,b.job_id,b.workload_id,b.session_id,b.job_id,workspaceId,workspaceId,workspaceId,workspaceId,b.reserve_tokens,workspaceId,b.job_id,b.job_id,b.reserve_tokens,b.id,b.job_id).run();if(!res.success||res.meta.changes!==1)return json({error:'workspace budget, credential, active attempt, unknown outcome, or per-run limit prevents reservation'},429);
     const budget=await workspaceBudget(env,workspaceId);return json({data:{reserved:true,attempt_id:b.id,workspace_id:workspaceId,accounting_scope:'WORKSPACE_ONLY',request_cap:budget?.request_cap||0,token_cap:budget?.token_cap||0,per_run_requests:8,per_run_tokens:32000}});
    }
    if(path==='/internal/settle'&&req.method==='POST'){
     const b=await readJson(req);const attempt=typeof b.id==='string'?await env.DB.prepare('SELECT workspace_id FROM verification_attempts WHERE id=? AND state=\'RESERVED\'').bind(b.id).first<{workspace_id:string}>():null;if(!attempt)return json({error:'attempt not pending'},409);if(attempt.workspace_id==='owner'?(b.workspace_id!==undefined&&b.workspace_id!==null):(b.workspace_id!==attempt.workspace_id))return json({error:'settlement workspace does not match the reserved attempt'},403);const state=['SUCCEEDED','FAILED','UNKNOWN'].includes(b.state)?b.state:'UNKNOWN';const actual=Number.isInteger(b.actual_tokens)&&b.actual_tokens>=0?b.actual_tokens:null;const http=Number.isInteger(b.http_status)&&b.http_status>=100&&b.http_status<=599?b.http_status:null;const providerRequestId=typeof b.provider_request_id==='string'&&b.provider_request_id.length<=160&&/^[A-Za-z0-9._:-]+$/.test(b.provider_request_id)?b.provider_request_id:null;const actualModel=typeof b.actual_model==='string'&&b.actual_model.length<=120&&/^[A-Za-z0-9._:/-]+$/.test(b.actual_model)?b.actual_model:null;const providerLatency=Number.isInteger(b.provider_latency_ms)&&b.provider_latency_ms>=0&&b.provider_latency_ms<=420000?b.provider_latency_ms:null;const settlementSource=['openminion_transport_error','openminion_provider_response','openminion_response_missing_usage','settlement_acknowledgement_unknown'].includes(b.settlement_source)?b.settlement_source:null;const result=await env.DB.prepare("UPDATE verification_attempts SET state=?,actual_tokens=?,http_status=?,finished_at=datetime('now'),provider_request_id=?,actual_model=?,provider_latency_ms=?,settlement_source=? WHERE id=? AND workspace_id=? AND state='RESERVED'").bind(state,actual,http,providerRequestId,actualModel,providerLatency,settlementSource,b.id,attempt.workspace_id).run();if(!result.success||result.meta.changes!==1)return json({error:'attempt not pending'},409);return json({data:{settled:true,state,provider_request_id:providerRequestId,provider_latency_ms:providerLatency,workspace_id:attempt.workspace_id}})
    }
    if(path==='/internal/usage'&&req.method==='GET'){const rows=await env.DB.prepare('SELECT id,model,state,reserved_tokens,actual_tokens,http_status,started_at,finished_at,job_id,workload_id,session_id FROM verification_attempts ORDER BY started_at').all();return json({data:rows.results})}
    if(path==='/internal/execute'&&req.method==='POST')return json({error:'direct execution proxy is disabled; durable queue dispatch is required'},410)
    return json({error:'not found'},404)
   }catch(e){return json({error:e instanceof Error?e.message:'internal error'},400)}
  }
  const actor=await validSession(req,env);if(!actor)return json({error:'authentication required'},401);
  const workspace=actor.workspaceId;
  if(req.method!=='GET'&&req.method!=='HEAD'){if(!originAllowed(req,env))return json({error:'origin denied'},403);const csrfCookie=cookie(req,'berth_csrf');if(!csrfCookie||req.headers.get('x-berth-csrf')!==csrfCookie)return json({error:'CSRF validation failed'},403)}
  if(path==='/api/v1/session'&&req.method==='GET')return json({data:{role:actor.role,workspace_id:workspace,fallback_enabled:false,csrf:cookie(req,'berth_csrf')||null},meta:{schema_version:'1.0'}});
  if(path==='/api/v1/auth/switch-workspace'&&req.method==='POST'){
   if(!actor.legacyOwner)return json({error:'account owner permission required'},403);
   const b=await readJson(req);if(typeof b.workspace_id!=='string'||b.workspace_id==='owner')return json({error:'active owner-managed workspace is required'},422);
   const member=await env.DB.prepare("SELECT m.id,m.workspace_id,m.role FROM workspace_memberships m JOIN workspaces w ON w.id=m.workspace_id WHERE m.workspace_id=? AND m.role='owner' AND m.revoked_at IS NULL AND w.disabled_at IS NULL ORDER BY m.created_at LIMIT 1").bind(b.workspace_id).first<{id:string;workspace_id:string;role:Actor['role']}>();if(!member)return json({error:'workspace unavailable'},404);
   const exp=Date.now()+8*60*60*1000,signed=await token(env.SESSION_SECRET,`member:${member.id}:${member.workspace_id}:${exp}`),csrf=crypto.randomUUID()+crypto.randomUUID(),headers=new Headers({'content-type':'application/json; charset=utf-8','cache-control':'no-store'});headers.append('set-cookie',`berth_session=${signed}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=28800`);headers.append('set-cookie',`berth_csrf=${csrf}; Secure; SameSite=Lax; Path=/; Max-Age=28800`);return new Response(JSON.stringify({data:{workspace_id:member.workspace_id,role:member.role,csrf}}),{status:200,headers});
  }
  if(path==='/api/v1/workspaces'&&req.method==='GET'){
   if(actor.legacyOwner){const rows=await env.DB.prepare('SELECT id,label,source,created_at,disabled_at FROM workspaces ORDER BY created_at DESC LIMIT 100').all();return json({data:rows.results});}
   const own=await env.DB.prepare('SELECT id,label,source,created_at,disabled_at FROM workspaces WHERE id=? AND disabled_at IS NULL').bind(workspace).all();return json({data:own.results});
  }
  if(path==='/api/v1/workspaces'&&req.method==='POST'){
   if(!actor.legacyOwner)return json({error:'account owner permission required'},403);
   const b=await readJson(req),key=req.headers.get('idempotency-key');if(typeof b.label!=='string'||b.label.trim().length<3||b.label.length>80||!key||key.length<8||key.length>128)return json({error:'workspace label and idempotency key are required'},422);
   const prior=await env.DB.prepare('SELECT id,label FROM workspaces WHERE idempotency_key=?').bind(key).first<{id:string;label:string}>();if(prior)return json({data:{...prior,replayed:true,credential_available:false}});
   const id=crypto.randomUUID(),principalId=crypto.randomUUID(),memberId=crypto.randomUUID(),credential=`berth_mem_${b64(crypto.getRandomValues(new Uint8Array(32)))}`,credentialHash=await digest('membership:v1:'+credential),now=new Date().toISOString();
   try{await env.DB.batch([
    env.DB.prepare("INSERT INTO workspaces(id,label,founder_principal_id,source,idempotency_key,created_at) VALUES(?,?,?,'OWNER_MANAGED',?,?)").bind(id,b.label.trim(),principalId,key,now),
    env.DB.prepare("INSERT INTO workspace_memberships(id,workspace_id,principal_id,role,credential_sha256,created_at) VALUES(?,?,?,'owner',?,?)").bind(memberId,id,principalId,credentialHash,now),
    env.DB.prepare("INSERT INTO workspace_execution_budgets(workspace_id,request_cap,token_cap,enabled,provider_free_plan_confirmed,updated_at,updated_by) VALUES(?,0,0,0,0,?,'legacy-owner')").bind(id,now)
   ])}catch{return json({error:'workspace creation conflicted; retry with a new idempotency key'},409)}
   return json({data:{id,label:b.label.trim(),role:'owner',member_id:memberId,credential,credential_display:'ONCE',source:'OWNER_MANAGED'}},201);
  }
  const workspaceMembers=path.match(/^\/api\/v1\/workspaces\/([0-9a-f-]{36})\/members$/i);
  if(workspaceMembers&&req.method==='GET'){
   if(workspaceMembers[1]==='owner'||!canManageWorkspace(actor,workspaceMembers[1]))return json({error:'workspace owner permission required'},403);
   const rows=await env.DB.prepare('SELECT id,principal_id,role,created_at,revoked_at FROM workspace_memberships WHERE workspace_id=? ORDER BY created_at DESC').bind(workspaceMembers[1]).all();return json({data:rows.results});
  }
  if(workspaceMembers&&req.method==='POST'){
   if(workspaceMembers[1]==='owner'||!canManageWorkspace(actor,workspaceMembers[1]))return json({error:'workspace owner permission required'},403);
   const b=await readJson(req);if(!['operator','editor','viewer'].includes(b.role))return json({error:'valid non-owner role required'},422);
   const target=await env.DB.prepare('SELECT id FROM workspaces WHERE id=? AND disabled_at IS NULL').bind(workspaceMembers[1]).first();if(!target)return json({error:'workspace unavailable'},404);
   const principalId=crypto.randomUUID(),memberId=crypto.randomUUID(),credential=`berth_mem_${b64(crypto.getRandomValues(new Uint8Array(32)))}`,credentialHash=await digest('membership:v1:'+credential);
   await env.DB.prepare('INSERT INTO workspace_memberships(id,workspace_id,principal_id,role,credential_sha256,created_at) VALUES(?,?,?,?,?,?)').bind(memberId,workspaceMembers[1],principalId,b.role,credentialHash,new Date().toISOString()).run();
   return json({data:{member_id:memberId,workspace_id:workspaceMembers[1],role:b.role,credential,credential_display:'ONCE'}},201);
  }
  const workspaceInvitations=path.match(/^\/api\/v1\/workspaces\/([0-9a-f-]{36})\/invitations$/i);
  if(workspaceInvitations&&req.method==='GET'){
   if(workspaceInvitations[1]==='owner'||!canManageWorkspace(actor,workspaceInvitations[1]))return json({error:'workspace owner permission required'},403);
   const rows=await env.DB.prepare('SELECT id,workspace_id,role,created_at,expires_at,accepted_at,revoked_at,CASE WHEN revoked_at IS NOT NULL THEN \'REVOKED\' WHEN accepted_at IS NOT NULL THEN \'ACCEPTED\' WHEN julianday(expires_at)<=julianday(\'now\') THEN \'EXPIRED\' ELSE \'PENDING\' END AS state FROM workspace_invitations WHERE workspace_id=? ORDER BY created_at DESC LIMIT 100').bind(workspaceInvitations[1]).all();return json({data:rows.results});
  }
  if(workspaceInvitations&&req.method==='POST'){
   if(workspaceInvitations[1]==='owner'||!canManageWorkspace(actor,workspaceInvitations[1]))return json({error:'workspace owner permission required'},403);
   const b=await readJson(req),key=req.headers.get('idempotency-key');if(!['operator','editor','viewer'].includes(b.role)||!key||key.length<8||key.length>128)return json({error:'invitation role and idempotency key are required'},422);
   const prior=await env.DB.prepare('SELECT id,workspace_id,role,created_at,expires_at,accepted_at,revoked_at FROM workspace_invitations WHERE workspace_id=? AND idempotency_key=?').bind(workspaceInvitations[1],key).first<any>();if(prior)return json({data:{invite_id:prior.id,workspace_id:prior.workspace_id,role:prior.role,created_at:prior.created_at,expires_at:prior.expires_at,state:prior.accepted_at?'ACCEPTED':prior.revoked_at?'REVOKED':'PENDING',invite_token_available:false,replayed:true}});
   const target=await env.DB.prepare('SELECT id FROM workspaces WHERE id=? AND disabled_at IS NULL').bind(workspaceInvitations[1]).first();if(!target)return json({error:'workspace unavailable'},404);
   const id=crypto.randomUUID(),membershipId=crypto.randomUUID(),principalId=crypto.randomUUID(),inviteToken=`berth_mem_${b64(crypto.getRandomValues(new Uint8Array(32)))}`,credentialHash=await digest('membership:v1:'+inviteToken),now=new Date(),createdAt=now.toISOString(),expiresAt=new Date(now.getTime()+7*86400000).toISOString();
   try{await env.DB.prepare('INSERT INTO workspace_invitations(id,workspace_id,membership_id,principal_id,role,credential_sha256,idempotency_key,invited_by,created_at,expires_at) VALUES(?,?,?,?,?,?,?,?,?,?)').bind(id,workspaceInvitations[1],membershipId,principalId,b.role,credentialHash,key,actor.principalId,createdAt,expiresAt).run()}catch{return json({error:'invitation could not be created'},409)}
   return json({data:{invite_id:id,workspace_id:workspaceInvitations[1],role:b.role,invite_token:inviteToken,credential_display:'ONCE',created_at:createdAt,expires_at:expiresAt}},201);
  }
  const invitationRevoke=path.match(/^\/api\/v1\/workspaces\/([0-9a-f-]{36})\/invitations\/([0-9a-f-]{36})\/revoke$/i);
  if(invitationRevoke&&req.method==='POST'){
   if(invitationRevoke[1]==='owner'||!canManageWorkspace(actor,invitationRevoke[1]))return json({error:'workspace owner permission required'},403);
   const result=await env.DB.prepare("UPDATE workspace_invitations SET revoked_at=datetime('now') WHERE workspace_id=? AND id=? AND accepted_at IS NULL AND revoked_at IS NULL").bind(invitationRevoke[1],invitationRevoke[2]).run();if(!result.meta.changes)return json({error:'pending invitation not found'},404);return json({data:{invite_id:invitationRevoke[2],revoked:true}});
  }
  const revokeMembership=path.match(/^\/api\/v1\/workspace-memberships\/([0-9a-f-]{36})\/revoke$/i);
  if(revokeMembership&&req.method==='POST'){
   const member=await env.DB.prepare('SELECT workspace_id,role FROM workspace_memberships WHERE id=? AND revoked_at IS NULL').bind(revokeMembership[1]).first<{workspace_id:string;role:string}>();if(!member||member.role==='owner'||!canManageWorkspace(actor,member.workspace_id))return json({error:'revocable workspace membership not found'},404);
   const result=await env.DB.prepare("UPDATE workspace_memberships SET revoked_at=datetime('now') WHERE id=? AND workspace_id=? AND role<>'owner' AND revoked_at IS NULL").bind(revokeMembership[1],member.workspace_id).run();if(!result.meta.changes)return json({error:'membership unavailable or already revoked'},404);return json({data:{member_id:revokeMembership[1],revoked:true}});
  }
  const membershipRole=path.match(/^\/api\/v1\/workspace-memberships\/([0-9a-f-]{36})\/role$/i);
  if(membershipRole&&req.method==='PUT'){
   const member=await env.DB.prepare('SELECT workspace_id,role FROM workspace_memberships WHERE id=? AND revoked_at IS NULL').bind(membershipRole[1]).first<{workspace_id:string;role:string}>();if(!member||member.role==='owner'||!canManageWorkspace(actor,member.workspace_id))return json({error:'editable workspace membership not found'},404);
   const b=await readJson(req);if(!['operator','editor','viewer'].includes(b.role))return json({error:'valid non-owner role required'},422);
   const result=await env.DB.prepare("UPDATE workspace_memberships SET role=? WHERE id=? AND workspace_id=? AND role<>'owner' AND revoked_at IS NULL").bind(b.role,membershipRole[1],member.workspace_id).run();if(!result.meta.changes)return json({error:'membership role could not be changed'},409);return json({data:{member_id:membershipRole[1],role:b.role}});
  }
  const workspaceBudgetPath=path.match(/^\/api\/v1\/workspaces\/([0-9a-f-]{36})\/budget$/i);
  if(workspaceBudgetPath&&(req.method==='GET'||req.method==='PUT')){
   const workspaceId=workspaceBudgetPath[1];if(workspaceId==='owner'&&!actor.legacyOwner)return json({error:'workspace owner permission required'},403);if(workspaceId!=='owner'&&workspaceId!==workspace&&!actor.legacyOwner)return json({error:'workspace access denied'},404);
   if(req.method==='GET'){
    if(workspaceId==='owner'){const [grant,usage]=await Promise.all([grantCaps(env),workspaceUsage(env,'owner')]);return json({data:{workspace_id:'owner',scope:'ACCOUNT_VERIFICATION_GRANT',enabled:true,request_cap:grant.request_cap,token_cap:grant.token_cap,provider_free_plan_confirmed:true,usage,available:{attempts:Math.max(0,grant.request_cap-usage.attempts),tokens:Math.max(0,grant.token_cap-usage.accounted_tokens)}}})}
    const [budget,usage]=await Promise.all([workspaceBudget(env,workspaceId),workspaceUsage(env,workspaceId)]);if(!budget)return json({error:'workspace budget unavailable'},404);return json({data:{...budget,scope:'WORKSPACE_ONLY',usage,available:{attempts:Math.max(0,budget.request_cap-usage.attempts),tokens:Math.max(0,budget.token_cap-usage.accounted_tokens)},provider_credential_required:true,provider_quota:'NOT_GUARANTEED_BY_BERTH'}});
   }
   if(workspaceId==='owner')return json({error:'the legacy verification grant is managed by its immutable grant ledger'},409);if(!canManageWorkspace(actor,workspaceId))return json({error:'workspace owner permission required'},403);
   const b=await readJson(req);if(!Number.isSafeInteger(b.request_cap)||b.request_cap<0||b.request_cap>30||!Number.isSafeInteger(b.token_cap)||b.token_cap<0||b.token_cap>100000||typeof b.enabled!=='boolean'||typeof b.provider_free_plan_confirmed!=='boolean')return json({error:'workspace caps must be within the conservative free-plan policy'},422);
   const old=await workspaceBudget(env,workspaceId);if(!old)return json({error:'workspace budget unavailable'},404);if(!actor.legacyOwner&&(b.request_cap>old.request_cap||b.token_cap>old.token_cap||b.provider_free_plan_confirmed&&!old.provider_free_plan_confirmed))return json({error:'only the account owner may allocate additional workspace budget or attest provider entitlement'},403);
   const usage=await workspaceUsage(env,workspaceId);if(b.request_cap<usage.attempts||b.token_cap<usage.accounted_tokens)return json({error:'workspace caps cannot be lower than used or unsettled commitments'},409);
   const workspaceState=await env.DB.prepare('SELECT disabled_at FROM workspaces WHERE id=?').bind(workspaceId).first<{disabled_at:string|null}>();if(!workspaceState||workspaceState.disabled_at)return json({error:'disabled workspace cannot be reconfigured'},409);
   if(b.enabled&&(!b.provider_free_plan_confirmed||b.request_cap<1||b.token_cap<1||env.RUNNER_CREDENTIAL_SCOPE!=='workspace-v1'||!(await enabledWorkspaceCredential(env,workspaceId))))return json({error:'a verified workspace Cortensor credential, free-plan attestation, positive caps, and workspace-scoped runner transport are required before enabling execution'},409);
   const now=new Date().toISOString(),result=await env.DB.prepare(`UPDATE workspace_execution_budgets
    SET request_cap=?,token_cap=?,enabled=?,provider_free_plan_confirmed=?,updated_at=?,updated_by=?
    WHERE workspace_id=?
      AND EXISTS(SELECT 1 FROM workspaces w WHERE w.id=workspace_execution_budgets.workspace_id AND w.disabled_at IS NULL)
      AND ? >= (SELECT COUNT(*) FROM verification_attempts a WHERE a.workspace_id=workspace_execution_budgets.workspace_id)
      AND ? >= COALESCE((SELECT SUM(COALESCE(r.actual_tokens,a.actual_tokens,a.reserved_tokens))
        FROM verification_attempts a LEFT JOIN verification_attempt_reconciliations r ON r.attempt_id=a.id
        WHERE a.workspace_id=workspace_execution_budgets.workspace_id),0)`).bind(b.request_cap,b.token_cap,b.enabled?1:0,b.provider_free_plan_confirmed?1:0,now,actor.principalId,workspaceId,b.request_cap,b.token_cap).run();
   if(!result.meta.changes)return json({error:'workspace usage changed or budget update was unavailable; refresh and retry'},409);
   return json({data:{workspace_id:workspaceId,scope:'WORKSPACE_ONLY',request_cap:b.request_cap,token_cap:b.token_cap,enabled:b.enabled,provider_free_plan_confirmed:b.provider_free_plan_confirmed,updated_at:now,usage,available:{attempts:Math.max(0,b.request_cap-usage.attempts),tokens:Math.max(0,b.token_cap-usage.accounted_tokens)},provider_quota:'NOT_GUARANTEED_BY_BERTH'}});
  }
  const workspaceCredentialPath=path.match(/^\/api\/v1\/workspaces\/([0-9a-f-]{36})\/credentials\/cortensor(?:\/(revoke))?$/i);
  if(workspaceCredentialPath&&(req.method==='GET'||req.method==='PUT'||req.method==='POST')){
   const workspaceId=workspaceCredentialPath[1],revoke=workspaceCredentialPath[2]==='revoke';if(workspaceId==='owner')return json({error:'legacy owner credential remains in the protected runner secret store'},409);if(workspaceId!==workspace&&!actor.legacyOwner)return json({error:'workspace access denied'},404);if(req.method!=='GET'&&!canManageWorkspace(actor,workspaceId))return json({error:'workspace owner permission required'},403);
   if(req.method==='GET'){
    const row=await env.DB.prepare("SELECT provider,eligible_models_json,verified_at,enabled,created_at,updated_at,revoked_at FROM workspace_cortensor_credentials WHERE workspace_id=? AND provider='cortensor'").bind(workspaceId).first<any>();return json({data:{provider:'cortensor',configured:!!row?.verified_at&&!row.revoked_at,enabled:row?.enabled===1&&!row.revoked_at,eligible_models:row?.revoked_at?[]:JSON.parse(row?.eligible_models_json||'[]'),verified_at:row?.verified_at||null,updated_at:row?.updated_at||null,revoked_at:row?.revoked_at||null,secret_returned:false}});
   }
   if(revoke){const now=new Date().toISOString(),results=await env.DB.batch([env.DB.prepare("UPDATE workspace_cortensor_credentials SET credential_fingerprint=NULL,ciphertext_b64=NULL,nonce_b64=NULL,salt_b64=NULL,eligible_models_json='[]',verified_at=NULL,enabled=0,revoked_at=?,updated_at=? WHERE workspace_id=? AND provider='cortensor' AND revoked_at IS NULL").bind(now,now,workspaceId),env.DB.prepare('UPDATE workspace_execution_budgets SET enabled=0,updated_at=?,updated_by=? WHERE workspace_id=?').bind(now,actor.principalId,workspaceId)]);return json({data:{workspace_id:workspaceId,provider:'cortensor',revoked:results[0].meta.changes===1,secret_erased:results[0].meta.changes===1,workspace_budget_disabled:true}})}
   let b:any;try{b=await readJson(req)}catch{return json({error:'provider credential request is invalid'},400)}if(typeof b.api_key!=='string'||b.api_key.length<20||b.api_key.length>512||! /^[\x21-\x7e]+$/.test(b.api_key))return json({error:'provider credential format is invalid'},422);
   if(!env.RUNNER_URL||!env.RUNNER_TOKEN)return json({error:'credential isolation check is unavailable; no provider key was stored'},503);
   let ownerCredentialMatch:boolean;try{const check=await fetch(new URL('/internal/provider-credential-match',env.RUNNER_URL),{method:'POST',headers:{'content-type':'application/json',authorization:`Bearer ${env.RUNNER_TOKEN}`},body:JSON.stringify({api_key:b.api_key}),signal:AbortSignal.timeout(10000),redirect:'error'});if(!check.ok)return json({error:'credential isolation check failed; no provider key was stored'},503);const data:any=await check.json();if(typeof data.matches_owner_credential!=='boolean')return json({error:'credential isolation response was invalid'},503);ownerCredentialMatch=data.matches_owner_credential}catch{return json({error:'credential isolation check failed; no provider key was stored'},503)}
   if(ownerCredentialMatch)return json({error:'the account owner provider key cannot be reused by a developer workspace; use a separate eligible provider credential'},409);
   let eligibleModels:string[];try{eligibleModels=await verifyCortensorCredential(b.api_key)}catch{return json({error:'Cortensor credential verification failed; no credential was stored'},422)}
   let credentialFingerprint:string;try{credentialFingerprint=await fingerprintWorkspaceCredential(env.SESSION_SECRET,b.api_key)}catch{return json({error:'workspace credential fingerprinting is unavailable'},503)}
   const duplicate=await env.DB.prepare('SELECT workspace_id FROM workspace_cortensor_credentials WHERE credential_fingerprint=? AND workspace_id<>?').bind(credentialFingerprint,workspaceId).first();if(duplicate)return json({error:'this Cortensor credential is already assigned to another workspace'},409);
   let encrypted:{ciphertext_b64:string;nonce_b64:string;salt_b64:string};try{encrypted=await encryptWorkspaceCredential(env.SESSION_SECRET,workspaceId,b.api_key)}catch{return json({error:'workspace credential encryption is unavailable'},503)}
   const now=new Date().toISOString();try{const results=await env.DB.batch([env.DB.prepare("INSERT INTO workspace_cortensor_credentials(workspace_id,provider,credential_fingerprint,ciphertext_b64,nonce_b64,salt_b64,key_version,eligible_models_json,verified_at,enabled,created_at,updated_at,revoked_at) VALUES(?,'cortensor',?,?,?,?,1,?,?,0,?,?,NULL) ON CONFLICT(workspace_id) DO UPDATE SET provider='cortensor',credential_fingerprint=excluded.credential_fingerprint,ciphertext_b64=excluded.ciphertext_b64,nonce_b64=excluded.nonce_b64,salt_b64=excluded.salt_b64,key_version=1,eligible_models_json=excluded.eligible_models_json,verified_at=excluded.verified_at,enabled=0,updated_at=excluded.updated_at,revoked_at=NULL").bind(workspaceId,credentialFingerprint,encrypted.ciphertext_b64,encrypted.nonce_b64,encrypted.salt_b64,JSON.stringify(eligibleModels),now,now,now),env.DB.prepare('UPDATE workspace_execution_budgets SET enabled=0,updated_at=?,updated_by=? WHERE workspace_id=?').bind(now,actor.principalId,workspaceId)]);if(!results[0].success)return json({error:'verified credential could not be stored'},503)}catch{return json({error:'this provider credential is already assigned to another workspace or could not be stored'},409)}return json({data:{workspace_id:workspaceId,provider:'cortensor',configured:true,enabled:false,eligible_models:eligibleModels,verified_at:now,secret_returned:false,requires_budget_enable:true,budget_disabled_until_reapproval:true}},201);
  }
  const disableWorkspace=path.match(/^\/api\/v1\/workspaces\/([0-9a-f-]{36})\/disable$/i);
  if(disableWorkspace&&req.method==='POST'){
   const workspaceId=disableWorkspace[1];if(workspaceId==='owner'||!canManageWorkspace(actor,workspaceId))return json({error:'workspace owner permission required'},403);
   const now=new Date().toISOString(),results=await env.DB.batch([
    env.DB.prepare("UPDATE workspaces SET disabled_at=? WHERE id=? AND id<>'owner' AND disabled_at IS NULL").bind(now,workspaceId),
    env.DB.prepare('UPDATE workspace_execution_budgets SET enabled=0,updated_at=?,updated_by=? WHERE workspace_id=?').bind(now,actor.principalId,workspaceId),
    env.DB.prepare("UPDATE workspace_cortensor_credentials SET credential_fingerprint=NULL,ciphertext_b64=NULL,nonce_b64=NULL,salt_b64=NULL,eligible_models_json='[]',verified_at=NULL,enabled=0,revoked_at=?,updated_at=? WHERE workspace_id=? AND revoked_at IS NULL").bind(now,now,workspaceId),
    env.DB.prepare('UPDATE workspace_invitations SET revoked_at=? WHERE workspace_id=? AND accepted_at IS NULL AND revoked_at IS NULL').bind(now,workspaceId),
    env.DB.prepare("UPDATE jobs SET state=CASE WHEN state='RUNNING' THEN 'UNKNOWN_OUTCOME' ELSE 'CANCELED' END,error_code=CASE WHEN state='RUNNING' THEN 'WORKSPACE_DISABLED_DURING_EXECUTION' ELSE 'WORKSPACE_DISABLED' END,fencing_token=fencing_token+1,lease_expires_at=NULL,queue_enqueued_at=NULL WHERE workspace_id=? AND state IN ('QUEUED','LEASED','RUNNING')").bind(workspaceId),
    env.DB.prepare("UPDATE schedules SET enabled=0,withdrawn_at=COALESCE(withdrawn_at,?) WHERE workspace_id=? AND enabled=1").bind(now,workspaceId),
    env.DB.prepare("UPDATE schedule_queue_events SET state='CANCELED' WHERE schedule_id IN (SELECT id FROM schedules WHERE workspace_id=?) AND state IN ('PENDING','SENDING','SENT')").bind(workspaceId),
    env.DB.prepare("UPDATE verified_plans SET state='REVOKED' WHERE workspace_id=? AND state IN ('VERIFIED','APPROVED')").bind(workspaceId)
   ]);if(!results[0].meta.changes)return json({error:'workspace unavailable or already disabled'},404);return json({data:{workspace_id:workspaceId,disabled:true,credentials_revoked:true,pending_jobs_canceled:true,active_jobs:'UNKNOWN_OUTCOME',schedules_stopped:true,records_retained:true}});
  }
  const workspaceExport=path.match(/^\/api\/v1\/workspaces\/([0-9a-f-]{36})\/export$/i);
  if(workspaceExport&&req.method==='GET'){
   const workspaceId=workspaceExport[1];if(workspaceId!==workspace&&!actor.legacyOwner)return json({error:'workspace access denied'},404);const record=await env.DB.prepare('SELECT id,label,source,created_at,disabled_at FROM workspaces WHERE id=?').bind(workspaceId).first<any>();if(!record)return json({error:'workspace unavailable'},404);
   const [workloads,jobs,profiles,plans,schedules,receipts,contracts,attempts]=await Promise.all([
    env.DB.prepare('SELECT id,title,adapter_id,revision,manifest_json,intent,acceptance_criteria_json,created_at FROM workloads WHERE workspace_id=? ORDER BY created_at').bind(workspaceId).all(),
    env.DB.prepare('SELECT id,kind,state,created_at,error_code,schedule_id FROM jobs WHERE workspace_id=? ORDER BY created_at').bind(workspaceId).all(),
    env.DB.prepare('SELECT id,workload_id,revision,version,model,status,sample_count,request_count,measured_tokens,latency_ms_p50,latency_ms_p95,success_count,failure_count,unknown_count,run_count,complete_run_count,observed_from,observed_to,updated_at,token_p95,successful_token_p95,successful_sample_count FROM workload_profiles WHERE workspace_id=? ORDER BY updated_at').bind(workspaceId).all(),
    env.DB.prepare('SELECT id,plan_hash,input_json,result_json,scope_json,state,created_at,expires_at,approved_at FROM verified_plans WHERE workspace_id=? ORDER BY created_at').bind(workspaceId).all(),
    env.DB.prepare('SELECT id,workload_id,enabled,interval_minutes,next_run_at,last_run_at,created_at,withdrawn_at,verified_plan_id,verified_plan_hash,remaining_runs FROM schedules WHERE workspace_id=? ORDER BY created_at').bind(workspaceId).all(),
    env.DB.prepare('SELECT id,job_id,schema_version,body_json,body_sha256,signature_algorithm,signature,issuer_id,key_id,created_at FROM run_receipts WHERE workspace_id=? ORDER BY created_at').bind(workspaceId).all(),
    env.DB.prepare('SELECT id,revision,body_json,body_sha256,signature_algorithm,signature,key_id,created_at,expires_at,withdrawn_at FROM demand_contracts WHERE workspace_id=? ORDER BY created_at').bind(workspaceId).all(),
    env.DB.prepare('SELECT id,model,state,reserved_tokens,actual_tokens,http_status,started_at,finished_at,job_id,workload_id,actual_model,provider_latency_ms,settlement_source FROM verification_attempts WHERE workspace_id=? ORDER BY started_at').bind(workspaceId).all()
   ]);
   return json({data:{schema_version:'1.0',evidence_class:dataMode(env),exported_at:new Date().toISOString(),workspace:record,workloads:workloads.results,jobs:jobs.results,profiles:profiles.results,plans:plans.results,schedules:schedules.results,receipts:receipts.results,demand_contracts:contracts.results,attempts:attempts.results,omitted:['session cookies','provider credentials','invitation tokens','raw job payloads and prompts','credential hashes','other workspaces']}});
  }
  if(actor.role==='viewer'&&req.method!=='GET'&&req.method!=='HEAD')return json({error:'viewer role cannot mutate workspace state'},403);
  if(actor.role==='editor'&&req.method!=='GET'&&(/\/workflows\//.test(path)||/\/schedules/.test(path)||/\/evidence-plans/.test(path)||/\/queue\//.test(path)||/\/attempts\//.test(path)))return json({error:'execution and approval require operator role'},403);
  if(!actor.legacyOwner&&(/\/workflows\//.test(path)||/\/schedules/.test(path))&&!await executionReady(env,workspace))return json({error:'workspace execution is disabled until its scoped credential, free-plan budget, and runner transport are verified'},409);
  if(!actor.legacyOwner&&(/\/attempts\/.*\/reconcil/.test(path)||path==='/api/v1/usage'&&req.method==='POST'))return json({error:'owner account permission required'},403);
  if(path==='/api/v1/health'&&req.method==='GET'){
   if(!env.RUNNER_URL||!env.RUNNER_TOKEN)return json({data:{runner:'UNCONFIGURED',checked_at:new Date().toISOString()}});try{const r=await fetch(new URL('/healthz',env.RUNNER_URL),{headers:{authorization:`Bearer ${env.RUNNER_TOKEN}`},signal:AbortSignal.timeout(8000)});let runtime:any=null;try{runtime=await r.json()}catch{}return json({data:{runner:r.ok?'READY':'UNAVAILABLE',http_status:r.status,checked_at:new Date().toISOString(),sdk:runtime?.sdk??null,execution_policy:runtime?.execution_policy??null}})}catch{return json({data:{runner:'UNKNOWN_COLD_START_OR_NETWORK',checked_at:new Date().toISOString(),sdk:null,execution_policy:null}})}
  }
  const reconciliationPath=path.match(/^\/api\/v1\/attempts\/([0-9a-f-]{36})\/reconcile$/i);
  if(reconciliationPath&&req.method==='POST'){
   if(dataMode(env)!=='LIVE')return json({error:'Portal reconciliation is unavailable in synthetic fixture mode'},409);
   try{
    const attemptId=reconciliationPath[1].toLowerCase(),b=await readJson(req);
    if(b.owner_attestation!==true||!['COMPLETED','FAILED'].includes(b.provider_outcome)||typeof b.provider_request_id!=='string'||b.provider_request_id.length<1||b.provider_request_id.length>160||!/^[A-Za-z0-9._:-]+$/.test(b.provider_request_id)||!['oss-20b','qwen'].includes(b.actual_model)||!Number.isSafeInteger(b.provider_latency_ms)||b.provider_latency_ms<0||b.provider_latency_ms>420000||typeof b.observed_at!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2})$/.test(b.observed_at)||!Number.isFinite(Date.parse(b.observed_at)))return json({error:'invalid Portal detail attestation'},422);
    const actualTokens=b.actual_tokens===null||b.actual_tokens===undefined?null:Number.isSafeInteger(b.actual_tokens)&&b.actual_tokens>=0?b.actual_tokens:null;
    if((b.actual_tokens!==null&&b.actual_tokens!==undefined&&actualTokens===null)||(b.provider_outcome==='COMPLETED'&&actualTokens===null))return json({error:'completed Portal detail must include a nonnegative total-token value'},422);
    const attempt=await env.DB.prepare('SELECT id,workspace_id,model,state,reserved_tokens,actual_tokens,provider_request_id,job_id FROM verification_attempts WHERE id=? AND workspace_id=?').bind(attemptId,workspace).first<{id:string;workspace_id:string;model:string;state:string;reserved_tokens:number;actual_tokens:number|null;provider_request_id:string|null;job_id:string|null}>();
    if(!attempt)return json({error:'attempt not found'},404);
    if(attempt.state!=='UNKNOWN'||attempt.actual_tokens!==null||!attempt.provider_request_id)return json({error:'attempt is not eligible for exact-ID reconciliation'},409);
    if(b.provider_request_id!==attempt.provider_request_id||b.actual_model!==attempt.model)return json({error:'Portal detail does not match the reserved provider request and model'},409);
    const observedAt=new Date(b.observed_at).toISOString(),reconciliationId=crypto.randomUUID();
    const prior=await env.DB.prepare('SELECT provider_outcome,actual_tokens,actual_model,provider_latency_ms,observed_at,envelope_json FROM verification_attempt_reconciliations WHERE attempt_id=?').bind(attempt.id).first<{provider_outcome:string;actual_tokens:number|null;actual_model:string;provider_latency_ms:number;observed_at:string;envelope_json:string}>();
    if(prior){if(prior.provider_outcome!==b.provider_outcome||prior.actual_tokens!==actualTokens||prior.actual_model!==b.actual_model||prior.provider_latency_ms!==b.provider_latency_ms||prior.observed_at!==observedAt)return json({error:'a different immutable reconciliation already exists for this attempt'},409);return json({data:{reconciled:true,replayed:true,attempt_id:attempt.id,provider_outcome:prior.provider_outcome,actual_tokens:prior.actual_tokens,accounting_source:prior.actual_tokens===null?'UNKNOWN_HOLD_RETAINED':'OWNER_PORTAL_DETAIL_ATTESTATION',workflow_outcome:'UNKNOWN_OUTCOME',envelope:JSON.parse(prior.envelope_json)}})}
    const detail={schema_version:'1.0',evidence_type:'cortensor_portal_attempt_reconciliation',mode:'LIVE',reconciliation_id:reconciliationId,attempt_id:attempt.id,job_id:attempt.job_id,provider_request_id:attempt.provider_request_id,configured_model:attempt.model,actual_model:b.actual_model,provider_outcome:b.provider_outcome,actual_tokens:actualTokens,provider_latency_ms:b.provider_latency_ms,portal_observed_at:observedAt,evidence_source:'OWNER_PORTAL_DETAIL_ATTESTATION',owner_attestation:true,workflow_outcome_remains:'UNKNOWN_OUTCOME'};
    const evidenceHash=await digest(canonical(detail)),body={...detail,evidence_sha256:evidenceHash,accounting_note:actualTokens===null?'No numeric token usage was provided; the conservative reservation remains held.':'A numeric usage value matched to the exact request ID replaces only the BERTH grant hold; workflow outcome remains unknown.'};
    const envelope=await receipt(env,body),recordedAt=new Date().toISOString();
    let inserted;
    try{inserted=await env.DB.batch([
     env.DB.prepare("INSERT INTO verification_attempt_reconciliations(id,attempt_id,provider_request_id,configured_model,provider_outcome,actual_tokens,actual_model,provider_latency_ms,evidence_sha256,source,observed_at,recorded_at,actor_workspace_id,envelope_json) VALUES(?,?,?,?,?,?,?,?,?,'OWNER_PORTAL_DETAIL_ATTESTATION',?,?,?,?)").bind(reconciliationId,attempt.id,attempt.provider_request_id,attempt.model,b.provider_outcome,actualTokens,b.actual_model,b.provider_latency_ms,evidenceHash,observedAt,recordedAt,workspace,JSON.stringify(envelope)),
     env.DB.prepare("INSERT INTO control_events(id,event_type,created_at) VALUES(?,'provider_attempt_reconciled',?)").bind(reconciliationId,recordedAt)
    ])}catch{const raced=await env.DB.prepare('SELECT provider_outcome,actual_tokens,actual_model,provider_latency_ms,observed_at,envelope_json FROM verification_attempt_reconciliations WHERE attempt_id=?').bind(attempt.id).first<{provider_outcome:string;actual_tokens:number|null;actual_model:string;provider_latency_ms:number;observed_at:string;envelope_json:string}>();if(!raced||raced.provider_outcome!==b.provider_outcome||raced.actual_tokens!==actualTokens||raced.actual_model!==b.actual_model||raced.provider_latency_ms!==b.provider_latency_ms||raced.observed_at!==observedAt)return json({error:'a conflicting immutable reconciliation already exists'},409);return json({data:{reconciled:true,replayed:true,attempt_id:attempt.id,provider_outcome:raced.provider_outcome,actual_tokens:raced.actual_tokens,accounting_source:raced.actual_tokens===null?'UNKNOWN_HOLD_RETAINED':'OWNER_PORTAL_DETAIL_ATTESTATION',workflow_outcome:'UNKNOWN_OUTCOME',envelope:JSON.parse(raced.envelope_json)}})}
    if(!inserted[0].success||inserted[0].meta.changes!==1)return json({error:'reconciliation was not recorded'},409);
    return json({data:{reconciled:true,attempt_id:attempt.id,provider_outcome:b.provider_outcome,actual_tokens:actualTokens,accounting_source:actualTokens===null?'UNKNOWN_HOLD_RETAINED':'OWNER_PORTAL_DETAIL_ATTESTATION',workflow_outcome:'UNKNOWN_OUTCOME',envelope}},201);
   }catch{return json({error:'Portal detail reconciliation failed safely'},409)}
  }
  const reconciliationReadPath=path.match(/^\/api\/v1\/attempts\/([0-9a-f-]{36})\/reconciliation$/i);
  if(reconciliationReadPath&&req.method==='GET'){
   const row=await env.DB.prepare("SELECT r.envelope_json,k.public_key_base64 FROM verification_attempt_reconciliations r JOIN verification_attempts a ON a.id=r.attempt_id LEFT JOIN receipt_signing_keys k ON k.key_id=json_extract(r.envelope_json,'$.key_id') WHERE r.attempt_id=? AND a.workspace_id=?").bind(reconciliationReadPath[1].toLowerCase(),workspace).first<{envelope_json:string;public_key_base64:string|null}>();
   if(!row)return json({error:'reconciliation not found'},404);const envelope=JSON.parse(row.envelope_json);return json({data:{envelope,trust:row.public_key_base64?{issuer_id:envelope.issuer_id,key_id:envelope.key_id,algorithm:'Ed25519',public_key_base64:row.public_key_base64}:null}});
  }
  if(path==='/api/v1/usage'&&req.method==='GET'){
   const rows=await env.DB.prepare('SELECT a.id,a.model,a.state,a.reserved_tokens,a.actual_tokens,a.http_status,a.started_at,a.finished_at,a.job_id,a.workload_id,a.session_id,a.provider_request_id,a.actual_model,a.provider_latency_ms,a.settlement_source,r.provider_outcome AS portal_provider_outcome,r.actual_tokens AS portal_actual_tokens,r.actual_model AS portal_actual_model,r.provider_latency_ms AS portal_provider_latency_ms,r.evidence_sha256 AS portal_evidence_sha256,r.source AS reconciliation_source,r.observed_at AS portal_observed_at,r.envelope_json AS reconciliation_envelope_json FROM verification_attempts a LEFT JOIN verification_attempt_reconciliations r ON r.attempt_id=a.id WHERE a.workspace_id=? ORDER BY a.started_at DESC LIMIT 100').bind(workspace).all();const agg=await env.DB.prepare("SELECT COUNT(*) AS attempts,COALESCE(SUM(COALESCE(r.actual_tokens,a.actual_tokens,a.reserved_tokens)),0) AS accounted_tokens,SUM(CASE WHEN a.state='UNKNOWN' THEN 1 ELSE 0 END) AS unknown_attempts,SUM(CASE WHEN r.id IS NOT NULL THEN 1 ELSE 0 END) AS portal_reconciled_attempts FROM verification_attempts a LEFT JOIN verification_attempt_reconciliations r ON r.attempt_id=a.id WHERE a.workspace_id=?").bind(workspace).first();const snapshot=actor.legacyOwner?await env.DB.prepare('SELECT observed_at,plan,session_tokens_used,session_tokens_cap,weekly_tokens_used,weekly_tokens_cap,recorded_requests_2h,recorded_requests_7d,request_limits_provider_enforced,source,session_tokens_headroom,weekly_tokens_headroom,last_counted_request_at FROM portal_snapshots ORDER BY observed_at DESC LIMIT 1').first():null;const grant=actor.legacyOwner?await grantCaps(env):null;const extensions=actor.legacyOwner?await env.DB.prepare('SELECT id,grant_id,request_delta,token_delta,authorization_ref,created_at FROM verification_grant_extensions ORDER BY created_at').all():null;const budget=actor.legacyOwner?null:await workspaceBudget(env,workspace);return json({data:{mode:env.BERTH_DATA_MODE==='FIXTURE'?'SYNTHETIC_FIXTURE':'LIVE',grant:grant?{attempts:grant.request_cap,tokens:grant.token_cap,extensions:extensions?.results||[]}:null,workspace_budget:budget?{scope:'WORKSPACE_ONLY',request_cap:budget.request_cap,token_cap:budget.token_cap,enabled:!!budget.enabled,provider_free_plan_confirmed:!!budget.provider_free_plan_confirmed,available:{attempts:Math.max(0,budget.request_cap-Number(agg?.attempts||0)),tokens:Math.max(0,budget.token_cap-Number(agg?.accounted_tokens||0))}}:null,usage:agg,usage_scope:actor.legacyOwner?'ACCOUNT_VERIFICATION_GRANT':'WORKSPACE_ONLY',attempts:rows.results,attempts_scope:'WORKSPACE',provider_snapshot:actor.legacyOwner&&snapshot?{...snapshot,request_thresholds_are_provider_enforced:false,source_type:'owner_observed_snapshot'}:null}})
  }
  const workloadHistory=path.match(/^\/api\/v1\/workloads\/([0-9a-f-]+)\/revisions$/i);if(workloadHistory&&req.method==='GET'){const rows=await env.DB.prepare('SELECT revision,manifest_json,intent,acceptance_criteria_json,content_sha256,created_at FROM workload_revisions WHERE workspace_id=? AND workload_id=? ORDER BY revision DESC').bind(workspace,workloadHistory[1]).all();return json({data:rows.results.map((r:any)=>({...r,manifest:JSON.parse(r.manifest_json),acceptance_criteria:JSON.parse(r.acceptance_criteria_json)}))})}
  if(path==='/api/v1/workloads'&&req.method==='GET'){
   const rows=await env.DB.prepare('SELECT w.id,w.title,w.adapter_id,w.revision,w.manifest_json,w.intent,w.acceptance_criteria_json,w.created_at,(SELECT COUNT(*) FROM workload_revisions r WHERE r.workspace_id=w.workspace_id AND r.workload_id=w.id) AS revision_count FROM workloads w WHERE w.workspace_id=? ORDER BY w.created_at DESC').bind(workspace).all();return json({data:rows.results})
  }
  if(path==='/api/v1/workloads'&&req.method==='POST'){
   try{
    const b=await readJson(req),key=req.headers.get('idempotency-key');
    if(typeof key!=='string'||key.length<8||key.length>128||typeof b.title!=='string'||b.title.length<3||b.title.length>120||typeof b.intent!=='string'||b.intent.length<10||b.intent.length>3000||!Array.isArray(b.acceptance_criteria)||b.acceptance_criteria.length<1||b.acceptance_criteria.length>10||b.acceptance_criteria.some((x:any)=>typeof x!=='string'||x.trim().length<4||x.length>240)||!['docs-assistance','release-brief','incident-intake'].includes(b.adapter_id))return json({error:'invalid workload fields or idempotency key'},422);
    if(!supportedAcceptanceCriteria(b.adapter_id,b.acceptance_criteria))return json({error:'unsupported acceptance criterion; use a deterministic predicate such as citation:valid, text:contains:<phrase>, field:<name>:present, array:<name>:nonempty, uncertainty:explicit, or no-side-effects'},422);
    const replay=await env.DB.prepare('SELECT workload_id,manifest_json FROM workload_revisions WHERE workspace_id=? AND idempotency_key=?').bind(workspace,key).first<{workload_id:string;manifest_json:string}>();
    if(replay)return json({data:{...JSON.parse(replay.manifest_json),replayed:true}});
    const existing=b.workload_id?await env.DB.prepare('SELECT id,title,adapter_id,revision FROM workloads WHERE workspace_id=? AND id=?').bind(workspace,b.workload_id).first<{id:string;title:string;adapter_id:string;revision:number}>():null;
    if(b.workload_id&&!existing)return json({error:'workload not found'},404);
    if(existing&&existing.adapter_id!==b.adapter_id)return json({error:'adapter type cannot change across workload revisions'},422);
    const id=existing?.id||crypto.randomUUID(),revision=(existing?.revision||0)+1,now=new Date().toISOString(),criteria=b.acceptance_criteria.map((x:string)=>x.trim());
    const fingerprint=await digest(JSON.stringify({title:b.title,intent:b.intent,adapter_id:b.adapter_id,acceptance_criteria:criteria}));
    const checks=[{check_id:b.adapter_id+'-typed-schema',check_type:'SCHEMA_VALID',configuration_ref:'berth:'+b.adapter_id+':v1'},{check_id:b.adapter_id+'-source-citations',check_type:'SOURCE_CITATIONS_VALID',configuration_ref:'berth:'+b.adapter_id+':v1'},{check_id:b.adapter_id+'-required-fields',check_type:'REQUIRED_FIELDS',configuration_ref:'berth:'+b.adapter_id+':v1'},...criteria.map((criterion:string,index:number)=>({check_id:'user-criterion-'+(index+1),check_type:'DETERMINISTIC_USER_PREDICATE',configuration_ref:criterion}))];
    const manifest={schema_version:'1.0',mode:dataMode(env),workload_id:id,revision,title:b.title,adapter_id:b.adapter_id,adapter_version:'1.0.0',input_fingerprint:fingerprint,required_capabilities:['text'],allowed_providers:['cortensor'],allowed_model_aliases:['oss-20b','qwen'],priority:'NORMAL',deadline_ms:420000,hard_deadline:false,recurrence:{kind:'ONCE',interval_ms:null,cron:null,timezone:'UTC',dst_policy:'SKIP',start_at:now,end_at:null},acceptance_checks:checks,max_resources:[{dimension:'REQUESTS',value:8,source:'DECLARED',missing_reason:null,evidence_refs:['berth:runtime-policy:v1']},{dimension:'OUTPUT_TOKENS',value:576,source:'DECLARED',missing_reason:null,evidence_refs:['berth:runtime-policy:v1']},{dimension:'TOTAL_TOKENS',value:32000,source:'DECLARED',missing_reason:null,evidence_refs:['berth:runtime-policy:v1']},{dimension:'DURATION_MS',value:420000,source:'DECLARED',missing_reason:null,evidence_refs:['berth:runtime-policy:v1']}],privacy_class:'WORKSPACE_PRIVATE'};
    const manifestJson=JSON.stringify(manifest),hash=await digest(manifestJson);
    try{
     if(existing){
      const results=await env.DB.batch([env.DB.prepare('UPDATE workloads SET title=?,revision=?,manifest_json=?,intent=?,acceptance_criteria_json=? WHERE workspace_id=? AND id=? AND revision=?').bind(b.title,revision,manifestJson,b.intent,JSON.stringify(criteria),workspace,id,existing.revision),env.DB.prepare('INSERT INTO workload_revisions(workspace_id,workload_id,revision,manifest_json,intent,acceptance_criteria_json,content_sha256,idempotency_key,created_at) SELECT ?,?,?,?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM workloads WHERE workspace_id=? AND id=? AND revision=?)').bind(workspace,id,revision,manifestJson,b.intent,JSON.stringify(criteria),hash,key,now,workspace,id,revision)]);
      if(results.some(x=>x.meta.changes!==1))return json({error:'workload revision changed concurrently'},409);
     }else{
      const results=await env.DB.batch([env.DB.prepare('INSERT INTO workloads(id,workspace_id,title,adapter_id,revision,manifest_json,created_at,intent,acceptance_criteria_json) VALUES(?,?,?,?,?,?,?,?,?)').bind(id,workspace,b.title,b.adapter_id,revision,manifestJson,now,b.intent,JSON.stringify(criteria)),env.DB.prepare('INSERT INTO workload_revisions(workspace_id,workload_id,revision,manifest_json,intent,acceptance_criteria_json,content_sha256,idempotency_key,created_at) VALUES(?,?,?,?,?,?,?,?,?)').bind(workspace,id,revision,manifestJson,b.intent,JSON.stringify(criteria),hash,key,now)]);
      if(results.some(x=>x.meta.changes!==1))return json({error:'workload was not saved'},409);
     }
    }catch{
     const raced=await env.DB.prepare('SELECT manifest_json FROM workload_revisions WHERE workspace_id=? AND idempotency_key=?').bind(workspace,key).first<{manifest_json:string}>();
     if(raced)return json({data:{...JSON.parse(raced.manifest_json),replayed:true}});
     return json({error:'workload revision conflicted; refresh and retry'},409);
    }
    return json({data:{...manifest,intent:b.intent,acceptance_criteria:criteria,content_sha256:hash}},201)
   }catch{return json({error:'invalid workload'},400)}
  }
  const workflowPath=path.match(/^\/api\/v1\/workflows\/(docs-assistance|release-brief|incident-intake)$/);if(workflowPath&&req.method==='POST'){const adapterId=workflowPath[1];
   const key=req.headers.get('idempotency-key');if(!key||key.length<8||key.length>128)return json({error:'Idempotency-Key required'},400);
   const b=await readJson(req);if(typeof b.question!=='string'||b.question.length<8||b.question.length>1600||!['oss-20b','qwen'].includes(b.model||'oss-20b')||b.workload_id!==undefined&&(typeof b.workload_id!=='string'||b.workload_id.length>120))return json({error:'invalid workload request'},422);if(!env.RUNNER_URL||!env.RUNNER_TOKEN)return json({error:'runner unavailable'},503);if(!env.EXECUTIONS)return json({error:'durable execution queue unavailable'},503);
   let workloadId='builtin-docs:v1',revision=1,revisionHash=await digest('builtin-docs:v1'),workloadIntent='Answer with evidence from the reviewed BERTH documentation corpus.',acceptanceCriteria=['citation:valid','field:answer:present','uncertainty:explicit'];
   if(adapterId!=='docs-assistance'&&!b.workload_id)return json({error:'this workload pack must be saved before execution'},422);if(b.workload_id){const workload=await env.DB.prepare('SELECT id,adapter_id,revision,manifest_json,intent,acceptance_criteria_json FROM workloads WHERE workspace_id=? AND id=?').bind(workspace,b.workload_id).first<{id:string;adapter_id:string;revision:number;manifest_json:string;intent:string;acceptance_criteria_json:string}>();if(!workload||workload.adapter_id!==adapterId)return json({error:'workload not found or adapter does not match the selected pack'},404);workloadId=workload.id;revision=workload.revision;revisionHash=await digest(workload.manifest_json);workloadIntent=workload.intent;acceptanceCriteria=JSON.parse(workload.acceptance_criteria_json)}if(!supportedAcceptanceCriteria(adapterId,acceptanceCriteria))return json({error:'saved workload has unsupported acceptance criteria; revise checks before execution'},422);
   const job=crypto.randomUUID(),now=new Date().toISOString(),model=b.model||'oss-20b';
   const payload={workload_id:workloadId,adapter_id:adapterId,question:b.question,model,workload_intent:workloadIntent,acceptance_criteria:acceptanceCriteria,revision,revision_hash:revisionHash};
   try{await env.DB.prepare("INSERT INTO jobs(id,workspace_id,kind,state,idempotency_key,revision_hash,created_at,payload_json) VALUES(?,?,?,'QUEUED',?,?,?,?)").bind(job,workspace,adapterId,key,revisionHash,now,JSON.stringify(payload)).run()}catch{const prior=await env.DB.prepare('SELECT id,state,output_json,error_code FROM jobs WHERE workspace_id=? AND idempotency_key=?').bind(workspace,key).first<{id:string;state:string;output_json:string|null;error_code:string|null}>();if(!prior)return json({error:'idempotency conflict'},409);return json({data:{job_id:prior.id,state:prior.state,result:prior.output_json?JSON.parse(prior.output_json):null,error_code:prior.error_code,replayed:true},dispatch:'DURABLE_QUEUE'},['QUEUED','LEASED','RUNNING'].includes(prior.state)?202:200)}
   let dispatch='PENDING_CRON_RECOVERY';
   try{await enqueuePending(env);dispatch='CLOUDFLARE_QUEUE'}catch{dispatch='PENDING_CRON_RECOVERY'}
   return json({data:{job_id:job,state:'QUEUED',workload_id:workloadId,revision,model,dispatch,capacity_reservation:false},meta:{poll_url:`/api/v1/jobs/${job}`}},202)
  }
  if(path==='/api/v1/plans'&&req.method==='POST'){
   if(!env.RUNNER_URL||!env.RUNNER_TOKEN)return json({error:'runner unavailable'},503);const b=await readJson(req);const response=await fetch(new URL('/internal/plan',env.RUNNER_URL),{method:'POST',headers:{'content-type':'application/json','authorization':`Bearer ${env.RUNNER_TOKEN}`},body:JSON.stringify(b),signal:AbortSignal.timeout(15000)});return new Response(response.body,{status:response.status,headers:{'content-type':'application/json','cache-control':'no-store'}})
  }
  if(path==='/api/v1/evidence-plans'&&req.method==='GET'){
   const rows=await env.DB.prepare('SELECT id,plan_hash,scope_json,state,created_at,expires_at,approved_at,result_json FROM verified_plans WHERE workspace_id=? ORDER BY created_at DESC LIMIT 50').bind(workspace).all();return json({data:(rows.results as any[]).map(r=>({...r,scope:JSON.parse(r.scope_json),result:JSON.parse(r.result_json),scope_json:undefined,result_json:undefined}))})
  }
  if(path==='/api/v1/evidence-plans'&&req.method==='POST'){
   if(!env.RUNNER_URL||!env.RUNNER_TOKEN)return json({error:'runner unavailable'},503);
   const b=await readJson(req);if(!Array.isArray(b.workloads)||!b.workloads.length||b.workloads.length>10||!Number.isInteger(b.horizon)||b.horizon<1||b.horizon>24||!Number.isInteger(b.concurrency)||b.concurrency<1||b.concurrency>10||!['oss-20b','qwen'].includes(b.model))return json({error:'invalid evidence planning request'},422);
   const cap=workspace==='owner'?await grantCaps(env):await workspaceBudget(env,workspace);if(!cap)return json({error:'workspace capacity budget is unavailable'},409);
   const ledger=await env.DB.prepare('SELECT COUNT(*) attempts,COALESCE(SUM(COALESCE(r.actual_tokens,a.actual_tokens,a.reserved_tokens)),0) accounted_tokens,COALESCE(SUM(CASE WHEN a.actual_tokens IS NULL AND r.actual_tokens IS NULL THEN a.reserved_tokens ELSE 0 END),0) unknown_holds FROM verification_attempts a LEFT JOIN verification_attempt_reconciliations r ON r.attempt_id=a.id WHERE a.workspace_id=?').bind(workspace).first<{attempts:number;accounted_tokens:number;unknown_holds:number}>();
   const jobs:any[]=[],scope:any[]=[];
   for(const item of b.workloads){
    if(typeof item.workload_id!=='string'||!Number.isInteger(item.quantity)||item.quantity<1||item.quantity>10||!Number.isInteger(item.deadline)||item.deadline<1||item.deadline>b.horizon||!Number.isInteger(item.priority)||item.priority<1||item.priority>100||!Number.isInteger(item.runs_per_day)||item.runs_per_day<1||item.runs_per_day>1000||(item.execution_question!==undefined&&(typeof item.execution_question!=='string'||item.execution_question.trim().length<8||item.execution_question.length>1600)))return json({error:'invalid workload quantity, recurrence, deadline or priority'},422);
    const workload=await env.DB.prepare('SELECT id,revision,manifest_json FROM workloads WHERE workspace_id=? AND id=?').bind(workspace,item.workload_id).first<{id:string;revision:number;manifest_json:string}>();if(!workload)return json({error:'selected workload is unavailable'},404);
    const revisionHash=await digest(workload.manifest_json),profile=await env.DB.prepare("SELECT id,version,status,sample_count,token_p95,request_count,run_count,updated_at,latency_ms_p95 FROM workload_profiles WHERE workspace_id=? AND workload_id=? AND revision=? AND revision_hash=? AND model=? AND status='MEASURED' AND successful_sample_count>0 ORDER BY version DESC LIMIT 1").bind(workspace,workload.id,workload.revision,revisionHash,b.model).first<{id:string;version:number;status:string;sample_count:number;token_p95:number|null;request_count:number;run_count:number;updated_at:string;latency_ms_p95:number|null}>();if(!profile||profile.token_p95===null)return json({error:'a complete measured profile with a successful run for this workload revision and model is required'},409);
    const manifest=JSON.parse(workload.manifest_json),resources=manifest.max_resources as Array<{dimension:string;value:number}>,tokens=resources.find(x=>x.dimension==='TOTAL_TOKENS')?.value,requests=resources.find(x=>x.dimension==='REQUESTS')?.value;
    if(typeof tokens!=='number'||typeof requests!=='number'||!Number.isInteger(tokens)||!Number.isInteger(requests)||tokens<1||requests<1)return json({error:'workload resource envelope is incomplete'},409);
    const measured=await env.DB.prepare(`SELECT MAX(a.reserved_tokens) AS max_reserved_tokens,MAX(a.provider_latency_ms) AS max_latency_ms,MAX(per_run.attempts) AS max_requests_per_run FROM jobs j JOIN verification_attempts a ON a.job_id=j.id JOIN (SELECT job_id,COUNT(*) AS attempts FROM verification_attempts GROUP BY job_id) per_run ON per_run.job_id=j.id WHERE j.workspace_id=? AND j.revision_hash=? AND json_extract(j.payload_json,'$.workload_id')=? AND json_extract(j.payload_json,'$.model')=? AND j.state='SUCCEEDED' AND a.state='SUCCEEDED' AND a.actual_tokens IS NOT NULL`).bind(workspace,revisionHash,workload.id,b.model).first<{max_reserved_tokens:number|null;max_latency_ms:number|null;max_requests_per_run:number|null}>();
    const profileRequests=Math.ceil(profile.request_count/Math.max(profile.run_count,1)),admissionTokens=item.execution_question?conservativeAdmissionTokens(profile.token_p95,measured?.max_reserved_tokens??null):tokens,admissionRequests=item.execution_question?Math.max(profileRequests,Number(measured?.max_requests_per_run||0)):requests;
    if(admissionTokens<1||admissionTokens>tokens||admissionRequests<1||admissionRequests>requests)return json({error:'measured admission envelope exceeds the workload policy maximum'},409);
    const executionQuestion=typeof item.execution_question==='string'?item.execution_question.trim():null;
    scope.push({workload_id:workload.id,revision:workload.revision,revision_hash:revisionHash,profile_id:profile.id,profile_version:profile.version,model:b.model,observed_token_p95:profile.token_p95,profile_sample_count:profile.sample_count,profile_updated_at:profile.updated_at,forecast:{horizon:'ONE_DAY',declared_runs:item.runs_per_day,estimated_tokens_p95:profile.token_p95*item.runs_per_day,estimated_requests:profileRequests*item.runs_per_day,source:'MEASURED_PROFILE_PLUS_DECLARED_RECURRENCE',confidence:profile.sample_count<5?'PROVISIONAL_SMALL_SAMPLE':'EMPIRICAL_NOT_GUARANTEED'},envelope_tokens:tokens,envelope_requests:requests,envelope_source:'WORKLOAD_POLICY_MAX',admission_tokens:admissionTokens,admission_requests:admissionRequests,admission_source:executionQuestion?'MAX_PROFILE_P95_PRIOR_RESERVATION_AND_GUARDED_PROVIDER_ATTEMPT_CEILING':'DECLARED_POLICY_MAX_NO_EXACT_EXECUTION_QUESTION',max_provider_attempt_reservation_tokens:executionQuestion?MAX_PROVIDER_ATTEMPT_RESERVATION_TOKENS:null,admission_assumption:executionQuestion?'Conservative BERTH transport ceiling; exact serialized SDK request size is not yet profiled.':null,observed_latency_p95_ms:profile.latency_ms_p95,observed_max_latency_ms:measured?.max_latency_ms??null,execution_question:executionQuestion,execution_question_sha256:executionQuestion?await digest(executionQuestion):null});
    for(let n=0;n<item.quantity;n++)jobs.push({id:`${workload.id}:${n+1}`,release:0,deadline:item.deadline,duration:1,resources:{total_tokens:admissionTokens,requests:admissionRequests},priority:item.priority});
   }
   if(jobs.length>100)return json({error:'too many selected executions'},422);
   const input={horizon:b.horizon,concurrency:b.concurrency,jobs,windows:[{dimension:'total_tokens',start:0,end:b.horizon,cap:cap.token_cap,used:ledger?.accounted_tokens||0},{dimension:'requests',start:0,end:b.horizon,cap:cap.request_cap,used:ledger?.attempts||0}]};
   const response=await fetch(new URL('/internal/plan',env.RUNNER_URL),{method:'POST',headers:{'content-type':'application/json','authorization':`Bearer ${env.RUNNER_TOKEN}`},body:JSON.stringify(input),signal:AbortSignal.timeout(15000)});if(!response.ok)return json({error:'deterministic planner rejected the selected inputs'},response.status>=500?503:422);
   const result:any=await response.json();if(result.verified!==true||!result.schedule)return json({error:'plan could not be independently verified'},409);
   const id=crypto.randomUUID(),now=new Date(),expires=new Date(now.getTime()+2*60*60000).toISOString(),ownerScope=workspace==='owner',context={scope,ledger:{workspace_id:workspace,attempts:ledger?.attempts||0,accounted_tokens:ledger?.accounted_tokens||0,unknown_holds:ledger?.unknown_holds||0},grant:ownerScope?cap:null,workspace_budget:ownerScope?null:cap,capacity_limit:{requests:cap.request_cap,tokens:cap.token_cap,source:ownerScope?'CUMULATIVE_OWNER_AUTHORIZATION':'WORKSPACE_SPECIFIC_BUDGET'},provider_snapshot:ownerScope?'HISTORICAL_OWNER_OBSERVED_NOT_CURRENT':'WORKSPACE_PROVIDER_SNAPSHOT_UNKNOWN',capacity_scope:ownerScope?'BERTH_CUMULATIVE_VERIFICATION_GRANT_ONLY':'BERTH_WORKSPACE_BUDGET_ONLY',provider_capacity:'UNKNOWN_NOT_RESERVED',provider_quota_freshness:ownerScope?'NO_CURRENT_READ_ONLY_TELEMETRY':'WORKSPACE_PROVIDER_QUOTA_UNKNOWN',admission_envelope:scope.some(x=>x.execution_question)?'MEASURED_P95_AND_GUARDED_PROVIDER_ATTEMPT_CEILING_WITH_RUNTIME_GRANT_GUARD':'DECLARED_POLICY_MAX'};
   const planHash=await digest(canonical({input,result,context}));try{await env.DB.prepare("INSERT INTO verified_plans(id,workspace_id,plan_hash,input_json,result_json,scope_json,state,created_at,expires_at) VALUES(?,?,?, ?,?,?,'VERIFIED',?,?)").bind(id,workspace,planHash,JSON.stringify(input),JSON.stringify(result),JSON.stringify(context),now.toISOString(),expires).run()}catch{const existing=await env.DB.prepare('SELECT id,state,expires_at FROM verified_plans WHERE workspace_id=? AND plan_hash=?').bind(workspace,planHash).first<{id:string;state:string;expires_at:string}>();if(existing)return json({data:{...existing,plan_hash:planHash,input,result,context,replayed:true}});return json({error:'plan persistence failed'},503)}return json({data:{id,plan_hash:planHash,input,result,context,state:'VERIFIED',expires_at:expires}},201)
  }
  const planApproval=path.match(/^\/api\/v1\/evidence-plans\/([0-9a-f-]{36})\/approve$/i);
  if(planApproval&&req.method==='POST'){
   const b=await readJson(req);if(b.approved!==true||typeof b.plan_hash!=='string')return json({error:'exact plan approval is required'},422);
   const candidate=await env.DB.prepare("SELECT result_json FROM verified_plans WHERE workspace_id=? AND id=? AND plan_hash=? AND state='VERIFIED' AND julianday(expires_at)>julianday('now')").bind(workspace,planApproval[1],b.plan_hash).first<{result_json:string}>();
   if(!candidate)return json({error:'plan changed or approval expired'},409);
   try{if(Object.keys(JSON.parse(candidate.result_json).schedule||{}).length===0)return json({error:'a plan with no admitted workload cannot be approved for execution'},409)}catch{return json({error:'stored plan decision is invalid'},409)}
   const updated=await env.DB.prepare("UPDATE verified_plans SET state='APPROVED',approved_at=datetime('now') WHERE workspace_id=? AND id=? AND plan_hash=? AND state='VERIFIED' AND julianday(expires_at)>julianday('now')").bind(workspace,planApproval[1],b.plan_hash).run();if(!updated.meta.changes)return json({error:'plan changed or approval expired'},409);return json({data:{id:planApproval[1],plan_hash:b.plan_hash,state:'APPROVED'}})
  }
  if(path==='/api/v1/simulate'&&req.method==='POST'){
   if(!env.RUNNER_URL||!env.RUNNER_TOKEN)return json({error:'runner unavailable'},503);const b=await readJson(req);const response=await fetch(new URL('/internal/simulate',env.RUNNER_URL),{method:'POST',headers:{'content-type':'application/json','authorization':`Bearer ${env.RUNNER_TOKEN}`},body:JSON.stringify(b),signal:AbortSignal.timeout(15000)});return new Response(response.body,{status:response.status,headers:{'content-type':'application/json','cache-control':'no-store'}})
  }
  if(path==='/api/v1/schedules'&&req.method==='GET'){
   const rows=await env.DB.prepare('SELECT id,workload_id,enabled,interval_minutes,next_run_at,last_run_at,created_at,withdrawn_at,verified_plan_id,verified_plan_hash,remaining_runs FROM schedules WHERE workspace_id=? ORDER BY created_at DESC').bind(workspace).all();return json({data:rows.results})
  }
  if(path==='/api/v1/queue/dead-letters'&&req.method==='GET'){
   const rows=await env.DB.prepare('SELECT message_id,source_queue,attempts,job_id,schedule_id,scheduled_for,state,created_at,replay_started_at,resolved_at FROM queue_dead_letters WHERE workspace_id=? ORDER BY created_at DESC LIMIT 100').bind(workspace).all();return json({data:rows.results})
  }
  const deadLetterReplay=path.match(/^\/api\/v1\/queue\/dead-letters\/([^/]+)\/replay$/);
  if(deadLetterReplay&&req.method==='POST'){
   const b=await readJson(req);if(b.confirmed!==true||!env.EXECUTIONS)return json({error:'explicit replay confirmation and execution queue are required'},422);
   const messageId=deadLetterReplay[1];
   const row=await env.DB.prepare("SELECT message_id,job_id,schedule_id,scheduled_for FROM queue_dead_letters WHERE workspace_id=? AND message_id=? AND state IN ('OPEN','REPLAYING') AND (state='OPEN' OR replay_started_at IS NULL OR julianday(replay_started_at)<=julianday('now','-60 seconds'))").bind(workspace,messageId).first<{message_id:string;job_id:string|null;schedule_id:string|null;scheduled_for:string|null}>();if(!row)return json({error:'dead letter not found, already replayed, or another replay is active'},409);
   const replayAt=new Date().toISOString(),claim=await env.DB.prepare("UPDATE queue_dead_letters SET state='REPLAYING',replay_started_at=? WHERE workspace_id=? AND message_id=? AND (state='OPEN' OR (state='REPLAYING' AND (replay_started_at IS NULL OR julianday(replay_started_at)<=julianday('now','-60 seconds'))))").bind(replayAt,workspace,row.message_id).run();if(!claim.meta.changes)return json({error:'another replay is active'},409);
   try{
    if(row.schedule_id&&row.scheduled_for){
     const schedule=await env.DB.prepare('SELECT enabled,next_run_at,withdrawn_at FROM schedules WHERE workspace_id=? AND id=?').bind(workspace,row.schedule_id).first<{enabled:number;next_run_at:string;withdrawn_at:string|null}>();
     if(!schedule||schedule.enabled!==1||schedule.withdrawn_at||schedule.next_run_at!==row.scheduled_for){await env.DB.prepare("UPDATE queue_dead_letters SET state='RESOLVED',resolved_at=? WHERE workspace_id=? AND message_id=? AND state='REPLAYING'").bind(new Date().toISOString(),workspace,row.message_id).run();return json({error:'schedule occurrence is no longer active; no inference was replayed'},409)}
     await env.DB.prepare("UPDATE schedule_queue_events SET state='CANCELED' WHERE schedule_id=? AND occurrence_at=? AND state='DEAD_LETTERED'").bind(row.schedule_id,row.scheduled_for).run();
     if(!await ensureScheduleQueueEvent(env,row.schedule_id,row.scheduled_for))throw new Error('schedule_event_not_current');
    }else if(row.job_id){
     const job=await env.DB.prepare('SELECT state FROM jobs WHERE workspace_id=? AND id=?').bind(workspace,row.job_id).first<{state:string}>();
     const prior=await env.DB.prepare('SELECT COUNT(*) AS n FROM verification_attempts WHERE job_id=?').bind(row.job_id).first<{n:number}>();
     if(!job||job.state!=='QUEUED'||Number(prior?.n||0)>0)throw new Error('job is not safe to replay');
     await env.EXECUTIONS.send({job_id:row.job_id});
    }else throw new Error('dead letter payload is not replayable');
    await env.DB.prepare("UPDATE queue_dead_letters SET state='REPLAYED',resolved_at=? WHERE workspace_id=? AND message_id=? AND state='REPLAYING' AND replay_started_at=?").bind(new Date().toISOString(),workspace,row.message_id,replayAt).run();return json({data:{message_id:row.message_id,replayed:true}})
   }catch{await env.DB.prepare("UPDATE queue_dead_letters SET state='OPEN',replay_started_at=NULL WHERE workspace_id=? AND message_id=? AND state='REPLAYING' AND replay_started_at=?").bind(workspace,row.message_id,replayAt).run();return json({error:'safe replay could not be confirmed'},503)}
  }
  if(path==='/api/v1/schedules'&&req.method==='POST'){
   const b=await readJson(req),key=req.headers.get('idempotency-key');if(!key||key.length<8||key.length>128)return json({error:'Idempotency-Key required'},400);if(!env.EXECUTIONS)return json({error:'durable execution queue is not configured'},503);const prior=await env.DB.prepare('SELECT id,workload_id,enabled,interval_minutes,next_run_at FROM schedules WHERE workspace_id=? AND idempotency_key=?').bind(workspace,key).first();if(prior)return json({data:{...prior,replayed:true}});if(typeof b.workload_id!=='string'||typeof b.question!=='string'||b.question.length<8||b.question.length>1600||!Number.isInteger(b.interval_minutes)||b.interval_minutes<60||b.interval_minutes>120||b.approved!==true||!['oss-20b','qwen'].includes(b.model||'oss-20b')||typeof b.verified_plan_id!=='string'||typeof b.verified_plan_hash!=='string')return json({error:'schedule requires an exact approved verified plan and eligible workload'},422);
   const workload=await env.DB.prepare('SELECT id,adapter_id,revision,manifest_json,intent,acceptance_criteria_json FROM workloads WHERE workspace_id=? AND id=?').bind(workspace,b.workload_id).first<{id:string;adapter_id:string;revision:number;manifest_json:string;intent:string;acceptance_criteria_json:string}>();if(!workload||!['docs-assistance','release-brief','incident-intake'].includes(workload.adapter_id))return json({error:'schedule workload is unavailable'},404);const acceptanceCriteria=JSON.parse(workload.acceptance_criteria_json);if(!supportedAcceptanceCriteria(workload.adapter_id,acceptanceCriteria))return json({error:'scheduled workload has unsupported acceptance criteria; revise checks before scheduling'},422);
   const revisionHash=await digest(workload.manifest_json),approvedPlan=await env.DB.prepare("SELECT input_json,result_json,scope_json,expires_at FROM verified_plans WHERE id=? AND workspace_id=? AND plan_hash=? AND state='APPROVED' AND julianday(expires_at)>julianday('now')").bind(b.verified_plan_id,workspace,b.verified_plan_hash).first<{input_json:string;result_json:string;scope_json:string;expires_at:string}>();if(!approvedPlan)return json({error:'verified plan approval is missing or expired'},409);
   const scope=JSON.parse(approvedPlan.scope_json),decision=JSON.parse(approvedPlan.result_json),plannedWorkload=scope.scope.find((x:any)=>x.workload_id===workload.id&&x.revision_hash===revisionHash&&x.model===(b.model||'oss-20b'));if(!plannedWorkload||!Object.keys(decision.schedule||{}).some(k=>k.startsWith(workload.id+':')))return json({error:'workload revision or model is not admitted by the exact plan'},409);if(plannedWorkload.execution_question_sha256&&plannedWorkload.execution_question_sha256!==await digest(b.question))return json({error:'scheduled execution question does not match the exact verified plan'},409);
   const planLedgerWorkspace=scope.ledger?.workspace_id||(scope.capacity_scope==='BERTH_CUMULATIVE_VERIFICATION_GRANT_ONLY'?'owner':null),current=await env.DB.prepare('SELECT COUNT(*) attempts,COALESCE(SUM(COALESCE(r.actual_tokens,a.actual_tokens,a.reserved_tokens)),0) tokens FROM verification_attempts a LEFT JOIN verification_attempt_reconciliations r ON r.attempt_id=a.id WHERE a.workspace_id=?').bind(workspace).first<{attempts:number;tokens:number}>();if(planLedgerWorkspace!==workspace||current?.attempts!==scope.ledger.attempts||current?.tokens!==scope.ledger.accounted_tokens)return json({error:'workspace commitments changed; generate a fresh plan'},409);
   const id=crypto.randomUUID(),now=new Date(),next=new Date(now.getTime()+b.interval_minutes*60000).toISOString(),payload=JSON.stringify({adapter_id:workload.adapter_id,question:b.question,model:b.model||'oss-20b',revision:workload.revision,revision_hash:revisionHash,workload_intent:workload.intent,acceptance_criteria:JSON.parse(workload.acceptance_criteria_json)});if(Date.parse(next)>=Date.parse(approvedPlan.expires_at))return json({error:'schedule time exceeds the verified plan approval lifetime'},409);
   try{const inserted=await env.DB.prepare("INSERT INTO schedules(id,workspace_id,workload_id,enabled,interval_minutes,payload_json,next_run_at,created_at,consented_at,idempotency_key,verified_plan_id,verified_plan_hash) SELECT ?,?,?,1,?,?,?,?,?,?,?,? WHERE NOT EXISTS(SELECT 1 FROM schedules WHERE workspace_id=? AND enabled=1 AND remaining_runs>0)").bind(id,workspace,workload.id,b.interval_minutes,payload,next,now.toISOString(),now.toISOString(),key,b.verified_plan_id,b.verified_plan_hash,workspace).run();if(!inserted.meta.changes)return json({error:'another plan-bound schedule already holds the workspace execution slot'},409)}catch{const raced=await env.DB.prepare('SELECT id,workload_id,enabled,interval_minutes,next_run_at FROM schedules WHERE workspace_id=? AND idempotency_key=?').bind(workspace,key).first();if(raced)return json({data:{...raced,replayed:true}});return json({error:'schedule conflicted; retry'},409)}
   try{await ensureScheduleQueueEvent(env,id,next)}catch{await env.DB.prepare('UPDATE schedules SET enabled=0 WHERE workspace_id=? AND id=?').bind(workspace,id).run();await env.DB.prepare("UPDATE schedule_queue_events SET state='CANCELED' WHERE schedule_id=? AND state IN ('PENDING','SENDING','SENT')").bind(id).run();return json({error:'schedule saved paused because the queue event could not be confirmed'},503)}
   return json({data:{id,workload_id:workload.id,enabled:true,interval_minutes:b.interval_minutes,next_run_at:next,capacity_reservation:false,dispatch:'CLOUDFLARE_QUEUE_DELAY'}},201)
  }
  const scheduleAction=path.match(/^\/api\/v1\/schedules\/([0-9a-f-]+)\/(pause|resume)$/i);
  if(scheduleAction&&req.method==='POST'){
   const id=scheduleAction[1],resume=scheduleAction[2]==='resume',enabled=resume?1:0,result=await env.DB.prepare("UPDATE schedules SET enabled=? WHERE workspace_id=? AND id=? AND withdrawn_at IS NULL AND (?=0 OR (remaining_runs>0 AND EXISTS(SELECT 1 FROM verified_plans p WHERE p.id=schedules.verified_plan_id AND p.plan_hash=schedules.verified_plan_hash AND p.state='APPROVED' AND julianday(p.expires_at)>julianday('now'))))").bind(enabled,workspace,id,resume?1:0).run();if(!result.meta.changes)return json({error:'schedule unavailable or approval exhausted'},409);
   if(!resume){await env.DB.prepare("UPDATE schedule_queue_events SET state='CANCELED' WHERE schedule_id=? AND state IN ('PENDING','SENDING','SENT','DEAD_LETTERED')").bind(id).run();return json({data:{id,enabled:false}})}
   const schedule=await env.DB.prepare('SELECT next_run_at FROM schedules WHERE workspace_id=? AND id=?').bind(workspace,id).first<{next_run_at:string}>();
   try{if(!schedule)throw new Error('schedule_missing');await ensureScheduleQueueEvent(env,id,schedule.next_run_at)}catch{await env.DB.prepare('UPDATE schedules SET enabled=0 WHERE workspace_id=? AND id=?').bind(workspace,id).run();return json({error:'schedule remains paused because the queue event could not be confirmed'},503)}
   return json({data:{id,enabled:true,dispatch:'CLOUDFLARE_QUEUE_DELAY'}})
  }
  if(path==='/api/v1/demand-contracts'&&req.method==='GET'){
   const rows=await env.DB.prepare('SELECT id,revision,body_json,body_sha256,signature_algorithm,signature,key_id,created_at,expires_at,withdrawn_at,(SELECT public_key_base64 FROM receipt_signing_keys k WHERE k.key_id=demand_contracts.key_id) AS public_key_base64 FROM demand_contracts WHERE workspace_id=? ORDER BY created_at DESC LIMIT 100').bind(workspace).all();return json({data:rows.results.map((r:any)=>contractView(r,env))})
  }
  if(path==='/api/v1/demand-contracts'&&req.method==='POST'){
   const b=await readJson(req),key=req.headers.get('idempotency-key');if(!key||key.length<8||key.length>128)return json({error:'Idempotency-Key required'},400);if(!validDemandRequest(b))return json({error:'validated demand bounds and explicit consent are required'},422);
   const prior=await env.DB.prepare('SELECT id,revision,body_json,body_sha256,signature_algorithm,signature,key_id,created_at,expires_at,withdrawn_at,(SELECT public_key_base64 FROM receipt_signing_keys k WHERE k.key_id=demand_contracts.key_id) AS public_key_base64 FROM demand_contracts WHERE workspace_id=? AND idempotency_key=?').bind(workspace,key).first();if(prior)return json({data:{...contractView(prior,env),replayed:true}});
   const expires=Date.parse(b.expires_at),now=Date.now();if(!Number.isFinite(expires)||expires<now+86400000||expires>now+90*86400000)return json({error:'expiry must be between one and 90 days'},422);
   const id=crypto.randomUUID(),issued=new Date(now).toISOString(),body=await demandBody(env,workspace,b,id,1,issued,new Date(expires).toISOString(),null),bodyJson=canonical(body),signed=await receipt(env,body);
   try{await env.DB.batch([env.DB.prepare('INSERT INTO demand_contracts(id,workspace_id,revision,body_json,body_sha256,consented_at,created_at,expires_at,idempotency_key,signature_algorithm,signature,key_id) VALUES(?,?,1,?,?,?,?,?,?,?,?,?)').bind(id,workspace,bodyJson,signed.content_sha256,issued,issued,body.expires_at,key,signed.signature_algorithm,signed.signature_base64,signed.key_id),env.DB.prepare('INSERT INTO demand_contract_revisions(workspace_id,contract_id,revision,body_json,body_sha256,signature_algorithm,signature,consented_at,idempotency_key,created_at,key_id) VALUES(?,?,1,?,?,?,?,?,?,?,?)').bind(workspace,id,bodyJson,signed.content_sha256,signed.signature_algorithm,signed.signature_base64,issued,key,issued,signed.key_id)])}catch{const raced=await env.DB.prepare('SELECT id,revision,body_json,body_sha256,signature_algorithm,signature,key_id,created_at,expires_at,withdrawn_at,(SELECT public_key_base64 FROM receipt_signing_keys k WHERE k.key_id=demand_contracts.key_id) AS public_key_base64 FROM demand_contracts WHERE workspace_id=? AND idempotency_key=?').bind(workspace,key).first();if(raced)return json({data:{...contractView(raced,env),replayed:true}});return json({error:'contract conflicted; retry'},409)}
   return json({data:contractView({id,revision:1,body_json:bodyJson,body_sha256:signed.content_sha256,signature_algorithm:signed.signature_algorithm,signature:signed.signature_base64,key_id:signed.key_id,created_at:issued,expires_at:body.expires_at,withdrawn_at:null},env)},201)
  }
  const contractRevise=path.match(/^\/api\/v1\/demand-contracts\/([0-9a-f-]+)\/revise$/i);
  if(contractRevise&&req.method==='POST'){
   const b=await readJson(req),key=req.headers.get('idempotency-key');if(!key||key.length<8||key.length>128)return json({error:'Idempotency-Key required'},400);if(!validDemandRequest(b))return json({error:'validated demand bounds and explicit consent are required'},422);
   const byKey=await env.DB.prepare('SELECT contract_id,revision,body_json,body_sha256,signature_algorithm,signature,key_id,created_at,(SELECT public_key_base64 FROM receipt_signing_keys k WHERE k.key_id=demand_contract_revisions.key_id) AS public_key_base64 FROM demand_contract_revisions WHERE workspace_id=? AND idempotency_key=?').bind(workspace,key).first();if(byKey)return json({data:{...contractView({...byKey,id:byKey.contract_id},env),replayed:true}});
   const current=await env.DB.prepare('SELECT id,revision,body_json,body_sha256,signature_algorithm,signature,key_id,created_at,expires_at,withdrawn_at,(SELECT public_key_base64 FROM receipt_signing_keys k WHERE k.key_id=demand_contracts.key_id) AS public_key_base64 FROM demand_contracts WHERE workspace_id=? AND id=?').bind(workspace,contractRevise[1]).first<any>();if(!current||current.withdrawn_at)return json({error:'active contract not found'},404);
   const expires=Date.parse(b.expires_at),now=Date.now();if(!Number.isFinite(expires)||expires<now+86400000||expires>now+90*86400000)return json({error:'expiry must be between one and 90 days'},422);
   const revision=Number(current.revision)+1,issued=new Date(now).toISOString(),body=await demandBody(env,workspace,b,current.id,revision,issued,new Date(expires).toISOString(),current.body_sha256),bodyJson=canonical(body),signed=await receipt(env,body);
   try{const results=await env.DB.batch([env.DB.prepare('UPDATE demand_contracts SET revision=?,body_json=?,body_sha256=?,consented_at=?,created_at=?,expires_at=?,idempotency_key=?,signature_algorithm=?,signature=?,key_id=? WHERE workspace_id=? AND id=? AND revision=? AND withdrawn_at IS NULL').bind(revision,bodyJson,signed.content_sha256,issued,issued,body.expires_at,key,signed.signature_algorithm,signed.signature_base64,signed.key_id,workspace,current.id,current.revision),env.DB.prepare('INSERT INTO demand_contract_revisions(workspace_id,contract_id,revision,body_json,body_sha256,signature_algorithm,signature,consented_at,idempotency_key,created_at,key_id) SELECT ?,?,?,?,?,?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM demand_contracts WHERE workspace_id=? AND id=? AND revision=? AND idempotency_key=?)').bind(workspace,current.id,revision,bodyJson,signed.content_sha256,signed.signature_algorithm,signed.signature_base64,issued,key,issued,signed.key_id,workspace,current.id,revision,key)]);if(results.some(x=>x.meta.changes!==1))return json({error:'contract revision changed concurrently'},409)}catch{return json({error:'contract revision conflicted; refresh and retry'},409)}
   return json({data:contractView({id:current.id,revision,body_json:bodyJson,body_sha256:signed.content_sha256,signature_algorithm:signed.signature_algorithm,signature:signed.signature_base64,key_id:signed.key_id,created_at:issued,expires_at:body.expires_at,withdrawn_at:null},env)},201)
  }
  const contractHistory=path.match(/^\/api\/v1\/demand-contracts\/([0-9a-f-]+)\/revisions$/i);if(contractHistory&&req.method==='GET'){const rows=await env.DB.prepare('SELECT contract_id AS id,revision,body_json,body_sha256,signature_algorithm,signature,key_id,created_at,(SELECT public_key_base64 FROM receipt_signing_keys k WHERE k.key_id=demand_contract_revisions.key_id) AS public_key_base64 FROM demand_contract_revisions WHERE workspace_id=? AND contract_id=? ORDER BY revision DESC').bind(workspace,contractHistory[1]).all();return json({data:rows.results.map((r:any)=>contractView({...r,expires_at:JSON.parse(r.body_json).expires_at,withdrawn_at:null},env))})}
  const contractWithdraw=path.match(/^\/api\/v1\/demand-contracts\/([0-9a-f-]+)\/withdraw$/i);
  if(contractWithdraw&&req.method==='POST'){
   const result=await env.DB.prepare("UPDATE demand_contracts SET withdrawn_at=datetime('now') WHERE workspace_id=? AND id=? AND withdrawn_at IS NULL").bind(workspace,contractWithdraw[1]).run();if(!result.meta.changes)return json({error:'active demand contract not found'},404);return json({data:{id:contractWithdraw[1],withdrawn:true}})
  }
  if(path==='/api/v1/operator/demand'&&req.method==='GET'){
   if(actor.role!=='owner'&&actor.role!=='operator')return json({error:'operator role required'},403);
   const sql=`WITH eligible AS (
    SELECT d.workspace_id,w.founder_principal_id,w.source,
      json_extract(d.body_json,'$.provider_constraints[0]') AS provider,
      json_extract(d.body_json,'$.required_capabilities[0]') AS model_capability,
      CAST(json_extract(d.body_json,'$.buckets[0].requested_runs') AS INTEGER) AS declared_runs_per_day,
      CAST(json_extract(d.body_json,'$.buckets[0].resource_envelope[1].value') AS INTEGER) AS declared_tokens,
      ROW_NUMBER() OVER(PARTITION BY d.workspace_id,
        json_extract(d.body_json,'$.provider_constraints[0]'),
        json_extract(d.body_json,'$.required_capabilities[0]'),
        json_extract(d.body_json,'$.buckets[0].requested_runs'),
        json_extract(d.body_json,'$.buckets[0].resource_envelope[1].value')
        ORDER BY d.created_at DESC,d.id DESC) AS duplicate_rank
    FROM demand_contracts d JOIN workspaces w ON w.id=d.workspace_id
    WHERE d.withdrawn_at IS NULL AND julianday(d.expires_at)>julianday('now')
      AND w.disabled_at IS NULL AND json_extract(d.body_json,'$.consent_scope')='AGGREGATE_ONLY'
   ) SELECT source AS source_scope,provider,model_capability,
      COUNT(DISTINCT workspace_id) AS workspaces,
      COUNT(DISTINCT founder_principal_id) AS independent_principals,
      SUM(declared_runs_per_day) AS declared_runs_per_day,
      SUM(declared_tokens) AS declared_tokens
     FROM eligible WHERE duplicate_rank=1
     GROUP BY source,provider,model_capability
     HAVING COUNT(DISTINCT workspace_id)>=5 AND COUNT(DISTINCT founder_principal_id)>=5`;
   const rows=await env.DB.prepare(sql).all();return json({data:{minimum_workspaces:5,minimum_distinct_principals:5,deduplication:'IDENTICAL_DECLARATIONS_PER_WORKSPACE',cohorts:rows.results,observed_usage_separate:true,capacity_reservation:false}})
  }
  if(path==='/api/v1/profiles'&&req.method==='GET'){
   const rows=await env.DB.prepare('SELECT * FROM workload_profiles WHERE workspace_id=? ORDER BY updated_at DESC').bind(workspace).all();return json({data:rows.results})
  }
  if(path==='/api/v1/evidence'&&req.method==='GET'){
   const rows=await env.DB.prepare('SELECT id,job_id,schema_version,body_json,body_sha256,signature_algorithm,signature,issuer_id,key_id,created_at,(SELECT public_key_base64 FROM receipt_signing_keys k WHERE k.key_id=run_receipts.key_id) AS public_key_base64 FROM run_receipts WHERE workspace_id=? ORDER BY created_at DESC LIMIT 100').bind(workspace).all();return json({data:rows.results.map((r:any)=>({id:r.id,job_id:r.job_id,created_at:r.created_at,envelope:{schema_version:r.schema_version,body:JSON.parse(r.body_json),canonicalization:'RFC8785',content_sha256:r.body_sha256,signature_algorithm:r.signature_algorithm,signature_base64:r.signature,issuer_id:r.issuer_id,key_id:r.key_id||(r.signature_algorithm==='Ed25519'?'berth-receipt-2026':null)},trust:r.public_key_base64?{issuer_id:r.issuer_id,key_id:r.key_id,algorithm:'Ed25519',public_key_base64:r.public_key_base64}:null}))})
  }
  const jobPath=path.match(/^\/api\/v1\/jobs\/([0-9a-f-]{36})$/i);if(jobPath&&req.method==='GET'){const row=await env.DB.prepare('SELECT id,kind,state,created_at,output_json,error_code FROM jobs WHERE workspace_id=? AND id=?').bind(workspace,jobPath[1]).first<any>();if(!row)return json({error:'job not found'},404);return json({data:{job_id:row.id,kind:row.kind,state:row.state,created_at:row.created_at,result:row.output_json?JSON.parse(row.output_json):null,error_code:row.error_code,poll_after_ms:2000}})}
  if(path==='/api/v1/jobs'&&req.method==='GET'){const rows=await env.DB.prepare('SELECT id,workspace_id,kind,state,created_at,output_json,error_code FROM jobs WHERE workspace_id=? ORDER BY created_at DESC LIMIT 100').bind(workspace).all();return json({data:rows.results.map((r:any)=>({...r,result:r.output_json?JSON.parse(r.output_json):null}))})}
  return json({error:'not found'},404)
 },
 async scheduled(_event:ScheduledController,env:Env,ctx:ExecutionContext){ctx.waitUntil(env.DB.prepare("INSERT INTO control_events(id,event_type,created_at) VALUES(?,?,datetime('now'))").bind(crypto.randomUUID(),'cron_tick').run())}
};
export default {
 async fetch(req:Request,env:Env,ctx:ExecutionContext){const response=await app.fetch(req,env);const origin=req.headers.get('origin');if(origin&&origin===env.WEB_ORIGIN){const headers=new Headers(response.headers);headers.set('access-control-allow-origin',origin);headers.set('access-control-allow-credentials','true');headers.set('vary','Origin');return new Response(response.body,{status:response.status,headers})}return response},
 scheduled(_event:ScheduledController,env:Env,ctx:ExecutionContext){ctx.waitUntil(scheduledTick(env))},
 queue(batch:MessageBatch<QueueBody>,env:Env){return batch.queue==='berth-executions-dead-letter'?deadLetterBatch(batch,env):queueBatch(batch,env)}
};
