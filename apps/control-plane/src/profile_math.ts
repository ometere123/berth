export type ProfileJob = {id:string;state:string};
export type ProfileAttempt = {job_id:string;actual_tokens:number|null;reserved_tokens:number};

// Until exact serialized SDK request sizes are profiled, exact-input planning
// uses the guarded transport's per-attempt maximum as its conservative bound.
// This is BERTH's internal ceiling, not a provider reservation.
export const MAX_PROVIDER_ATTEMPT_RESERVATION_TOKENS=16000;
export function conservativeAdmissionTokens(profileP95:number,observedReservation:number|null){
 if(!Number.isSafeInteger(profileP95)||profileP95<0||observedReservation!==null&&(!Number.isSafeInteger(observedReservation)||observedReservation<0))throw new Error('invalid profile reservation inputs');
 return Math.max(profileP95,observedReservation??0,MAX_PROVIDER_ATTEMPT_RESERVATION_TOKENS);
}

/** Keep observed consumption separate from unresolved conservative exposure. */
export function summarizeProfile(jobs:ProfileJob[], attempts:ProfileAttempt[]){
 const completeTotals:number[]=[];
 let missingRuns=0,unknownAttempts=0,reservedTokens=0;
 for(const job of jobs){
  const own=attempts.filter(a=>a.job_id===job.id);
  if(!own.length||own.some(a=>a.actual_tokens===null))missingRuns++;
  else completeTotals.push(own.reduce((sum,a)=>sum+(a.actual_tokens as number),0));
 }
 for(const attempt of attempts){
  if(attempt.actual_tokens===null){unknownAttempts++;reservedTokens+=attempt.reserved_tokens}
 }
 completeTotals.sort((a,b)=>a-b);
 return {completeTotals,missingRuns,unknownAttempts,reservedTokens,
  successCount:jobs.filter(j=>j.state==='SUCCEEDED').length,
  failureCount:jobs.filter(j=>j.state!=='SUCCEEDED').length,
  uninstrumentedRuns:jobs.filter(j=>!attempts.some(a=>a.job_id===j.id)).length};
}
