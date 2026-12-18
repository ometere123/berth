from fastapi import FastAPI, Header, HTTPException
from pydantic import BaseModel, Field, ConfigDict
from pathlib import Path
from typing import Literal
import re
import secrets
import sys
import threading
import uuid
import httpx

# Render starts the native service from the repository root but Uvicorn's
# --app-dir can narrow import resolution. Keep the sibling `berth` engine
# importable in a monorepo without relying on a developer's PYTHONPATH.
sys.path.insert(0, str(Path(__file__).resolve().parents[3]))

from .agent import WorkloadExecutionFailure, _PROVIDER_REQUEST_TIMEOUT_SECONDS, _safe_exception_diagnostics, run_workload
from berth.planner import Problem, Job, Window, plan
from berth.simulation import simulate
from berth.quota_windows import PriorUsage, QuotaPolicy, compile_windows
import os
import logging

app=FastAPI(title='BERTH bounded runner',version='0.1.0',docs_url=None,redoc_url=None)
logger=logging.getLogger('berth_runner.main')
class WorkloadRequest(BaseModel):
 model_config=ConfigDict(extra='forbid',strict=True)
 job_id:str=Field(min_length=1,max_length=120)
 workload_id:str=Field(min_length=1,max_length=120)
 adapter_id:str=Field(default='docs-assistance',pattern='^(docs-assistance|release-brief|incident-intake)$')
 question:str=Field(min_length=8,max_length=1600)
 model:str=Field(pattern='^(oss-20b|qwen)$')
 workload_intent:str=Field(min_length=10,max_length=3000)
 acceptance_criteria:list[str]=Field(min_length=1,max_length=10)
 fencing_token:int|None=Field(default=None,ge=1,le=2147483647)
class CredentialMatchRequest(BaseModel):
 model_config=ConfigDict(extra='forbid',strict=True)
 api_key:str=Field(min_length=20,max_length=512,pattern=r'^[\x21-\x7e]+$')
class JobInput(BaseModel):
 model_config=ConfigDict(extra='forbid',strict=True)
 id:str
 release:int
 deadline:int
 duration:int
 resources:dict[str,int]
 priority:int=1
 eligible:bool=True
class WindowInput(BaseModel):
 model_config=ConfigDict(extra='forbid',strict=True)
 dimension:str
 start:int
 end:int
 cap:int
 used:int=0
class QuotaPolicyInput(BaseModel):
 model_config=ConfigDict(extra='forbid',strict=True)
 dimension:str=Field(min_length=1,max_length=120)
 cap:int=Field(ge=0,le=10_000_000)
 basis:Literal['ROLLING','CALENDAR_DAY','CALENDAR_WEEK','CALENDAR_MONTH']
 timezone:str|None=Field(default=None,max_length=120)
 rolling_seconds:int|None=Field(default=None,ge=1,le=31_622_400)
class QuotaUsageInput(BaseModel):
 model_config=ConfigDict(extra='forbid',strict=True)
 dimension:str=Field(min_length=1,max_length=120)
 timestamp:str=Field(max_length=40)
 amount:int=Field(ge=0,le=10_000_000)
class QuotaTimelineInput(BaseModel):
 model_config=ConfigDict(extra='forbid',strict=True)
 epoch:str=Field(max_length=40)
 slot_seconds:int=Field(ge=1,le=86_400)
 policies:list[QuotaPolicyInput]=Field(min_length=1,max_length=100)
 prior_usage:list[QuotaUsageInput]=Field(max_length=4000)
class PlanInput(BaseModel):
 model_config=ConfigDict(extra='forbid',strict=True)
 horizon:int
 concurrency:int
 jobs:list[JobInput]=Field(max_length=100)
 windows:list[WindowInput]=Field(max_length=1000)
 quota_timeline:QuotaTimelineInput|None=None
class SimInput(BaseModel):
 model_config=ConfigDict(extra='forbid',strict=True)
 arrivals:list[int]=Field(max_length=10000)
 servers:int=Field(ge=1,le=100)
 duration:int=Field(ge=1,le=100000)
 deadline:int=Field(ge=1,le=100000)
 seed:int=Field(ge=0,le=2147483647)
 failure_probability:float=Field(ge=0,le=1)
 retry_limit:int=Field(ge=0,le=10)
 backoff:int=Field(default=1,ge=0,le=100000)
 outage:list[list[int]]=Field(default_factory=list,max_length=100)
@app.get('/healthz')
def health():
 revision=os.environ.get('RENDER_GIT_COMMIT','')
 if not re.fullmatch(r'[0-9a-f]{40}',revision):revision=None
 return {
 'ok':True,
 'service':'berth-runner',
 'sdk':'0.1.27',
 'source_revision':revision,
 'execution_policy':{
  'provider_request_timeout_seconds':_PROVIDER_REQUEST_TIMEOUT_SECONDS,
  'sdk_completion_timeout_seconds':_PROVIDER_REQUEST_TIMEOUT_SECONDS,
  'provider_attempts_per_workload':1,
  'max_output_tokens':768,
  'llmctl_max_retries':0,
  'known_failure_retries':0,
  'provider_fallback_enabled':False,
  'eligible_models':['oss-20b','qwen'],
  'workspace_credential_scope':os.environ.get('RUNNER_CREDENTIAL_SCOPE')=='workspace-v1',
 },
}
def require(token):
 if not os.environ.get('BERTH_RUNNER_TOKEN') or token!=f"Bearer {os.environ['BERTH_RUNNER_TOKEN']}":raise HTTPException(401,'unauthorized')

class LeaseHeartbeat:
 """Renew a durable Worker lease while one bounded OpenMinion call is active."""
 def __init__(self,job_id,workspace_id,fencing_token,control_url,runner_token,interval_seconds=180):
  self.job_id=job_id
  self.workspace_id=workspace_id
  self.fencing_token=fencing_token
  self.control_url=control_url.rstrip('/')
  self.runner_token=runner_token
  self.interval_seconds=interval_seconds
  self.stop_event=threading.Event()
  self.lease_lost_event=threading.Event()
  self.thread=threading.Thread(target=self._run,name='berth-lease-heartbeat',daemon=True)
 def start(self):
  # Worker creates the initial eight-minute lease before dispatching to Render.
  # Renew synchronously on runner arrival so a free-service cold start cannot
  # consume most of the lease before the first heartbeat is attempted.
  outcome=self._renew_once()
  if outcome is False:return False
  self.thread.start()
  return True
 def stop(self):
  self.stop_event.set()
  if self.thread.is_alive():self.thread.join(timeout=6)
 def _run(self):
  while not self.stop_event.wait(self.interval_seconds):
   if self._renew_once() is False:return
 def _renew_once(self):
  key=f"runner-lease:{self.job_id}:{self.fencing_token}:{uuid.uuid4()}"
  try:
   with httpx.Client(timeout=5,follow_redirects=False) as client:
    response=client.post(
     f"{self.control_url}/internal/jobs/{self.job_id}/lease/renew",
     headers={'authorization':f'Bearer {self.runner_token}','idempotency-key':key},
     json={'workspace_id':self.workspace_id,'fencing_token':self.fencing_token},
    )
  except Exception:
   # A lost acknowledgement is not evidence that a renewal failed. Keep the
   # job bounded by the dispatch timeout and try again on the next interval.
   logger.warning('lease_heartbeat_transport_unknown')
   return None
  if response.status_code==200:return True
  if response.status_code>=500:return None
  # Expired/fenced/revoked lease or invalid service authority is terminal for
  # application acceptance; the provider transport checks this before send.
  self.lease_lost_event.set()
  logger.warning('lease_heartbeat_denied status=%s',response.status_code)
  return False
@app.post('/internal/provider-credential-match')
def provider_credential_match(body:CredentialMatchRequest,authorization:str|None=Header(default=None)):
 require(authorization)
 owner_key=os.environ.get('CORTENSOR_API_KEY')
 if not owner_key:raise HTTPException(503,'owner provider credential comparison is unavailable')
 # Return only an equality result. Never log or echo either credential.
 return {'matches_owner_credential':secrets.compare_digest(body.api_key,owner_key)}
@app.post('/internal/execute')
def execute(
 body:WorkloadRequest,
 authorization:str|None=Header(default=None),
 workspace_id:str|None=Header(default=None,alias='X-BERTH-WORKSPACE-ID'),
 workspace_credential:str|None=Header(default=None,alias='X-BERTH-CORTENSOR-KEY'),
):
 require(authorization)
 if (workspace_id is None)!=(workspace_credential is None):
  raise HTTPException(400,'workspace credential scope is incomplete')
 if workspace_id is not None:
  if os.environ.get('RUNNER_CREDENTIAL_SCOPE')!='workspace-v1':
   raise HTTPException(503,'workspace-scoped credentials are not enabled')
  if not re.fullmatch(r'[0-9a-fA-F-]{36}',workspace_id) or len(workspace_credential or '')<20 or len(workspace_credential or '')>512 or not re.fullmatch(r'[\x21-\x7e]+',workspace_credential or ''):
   raise HTTPException(422,'workspace credential scope is invalid')
 heartbeat=None
 if body.fencing_token is not None:
  control_url=os.environ.get('BERTH_CONTROL_URL','').rstrip('/')
  runner_token=os.environ.get('BERTH_RUNNER_TOKEN','')
  if not control_url or not runner_token:
   raise HTTPException(503,'durable lease renewal is unavailable; execution was not started')
  heartbeat=LeaseHeartbeat(body.job_id,workspace_id or 'owner',body.fencing_token,control_url,runner_token)
  if not heartbeat.start():
   raise HTTPException(409,'durable job lease was denied; execution was not started')
 try:
  if heartbeat is None:
   return run_workload(
    body.adapter_id,body.question,body.model,body.job_id,body.workload_id,
    body.workload_intent,body.acceptance_criteria,
    workspace_id=workspace_id,workspace_credential=workspace_credential,
   )
  result=run_workload(
   body.adapter_id,body.question,body.model,body.job_id,body.workload_id,
   body.workload_intent,body.acceptance_criteria,
   workspace_id=workspace_id,workspace_credential=workspace_credential,
   lease_lost_event=heartbeat.lease_lost_event,
  )
  if heartbeat.lease_lost_event.is_set():
   raise WorkloadExecutionFailure(
    'JOB_LEASE_LOST','lease_verification',
    provider_attempts=result.get('provider_attempts',[]),
    tool_invocations=result.get('tool_invocations',{}).get('source_ids',[]),
    diagnostics={'validation_stage':'lease_verification','provider_usage_settled':True},
    quality_checks=result.get('quality_checks',[]),
   )
  return result
 except WorkloadExecutionFailure as e:
  status=422 if not e.provider_attempts or e.provider_outcome_settled else 502
  logger.warning(
   'OpenMinion workload rejected code=%s stage=%s provider_attempts=%s provider_outcome_settled=%s provider_usage_settled=%s',
   e.code,e.stage,len(e.provider_attempts),e.provider_outcome_settled,e.provider_usage_settled,
  )
  raise HTTPException(status,{
   'code':e.code,
   'stage':e.stage,
   'provider_attempts':e.provider_attempts,
   'provider_outcome_settled':e.provider_outcome_settled,
   'provider_usage_settled':e.provider_usage_settled,
   'tool_invocations':e.tool_invocations,
   'diagnostics':e.diagnostics,
   'quality_checks':e.quality_checks,
  })
 except Exception as e:
  safe_diagnostics=_safe_exception_diagnostics(e)
  logger.error(
   'OpenMinion execution failed code=UNEXPECTED_INTERNAL_EXCEPTION stage=runner_entry exception_type=%s exception_message_bytes=%s',
   safe_diagnostics.get('exception_type'),safe_diagnostics.get('exception_message_bytes'),
  )
  raise HTTPException(502,{
   'code':'UNEXPECTED_INTERNAL_EXCEPTION',
   'stage':'runner_entry',
   'diagnostics':safe_diagnostics,
  })
 finally:
  if heartbeat is not None:heartbeat.stop()
@app.post('/internal/plan')
def make_plan(body:PlanInput,authorization:str|None=Header(default=None)):
 require(authorization)
 try:
  windows=tuple(Window(**w.model_dump()) for w in body.windows)
  timeline=body.quota_timeline
  if timeline is not None:
   windows+=compile_windows(epoch=timeline.epoch,slot_seconds=timeline.slot_seconds,horizon=body.horizon,
       policies=tuple(QuotaPolicy(**p.model_dump()) for p in timeline.policies),
       prior_usage=tuple(PriorUsage(**u.model_dump()) for u in timeline.prior_usage))
  problem=Problem(body.horizon,body.concurrency,tuple(Job(**j.model_dump()) for j in body.jobs),windows)
  result=plan(problem)
  if timeline is not None:
   result['quota_windows']=[{'dimension':w.dimension,'start':w.start,'end':w.end,'cap':w.cap,'used':w.used} for w in windows]
   result['quota_window_basis']='CALLER_DECLARED_NOT_PROVIDER_TELEMETRY'
  return result
 except ValueError as e:
  raise HTTPException(422,str(e)) from e
@app.post('/internal/simulate')
def run_simulation(body:SimInput,authorization:str|None=Header(default=None)):
 require(authorization)
 try:
  values=body.model_dump()
  if any(len(x)!=2 for x in values['outage']):raise ValueError('outage intervals must be start/end pairs')
  values['outage']=[tuple(x) for x in values['outage']]
  return simulate(**values)
 except ValueError as e:raise HTTPException(422,str(e))
