/** Deterministic runner calls only. No execution endpoint or automatic retry. */
type PlanningPath = '/internal/plan' | '/internal/simulate';
type Failure = {ok:false;status:number;error:string;code:string;retryable:boolean};
const unavailable = (code: string): Failure => ({
  ok:false,status:503,code,retryable:true,
  error:'The planning runner is unavailable. Wait about a minute, then try again. No inference was requested.',
});
const solverStatuses=new Set(['OPTIMAL','FEASIBLE','INFEASIBLE','UNKNOWN','MODEL_INVALID']);
const structured=(value:unknown):value is Record<string,unknown> =>
  value!==null&&typeof value==='object'&&!Array.isArray(value);
const resultLimit=2*1024*1024;

async function readBoundedJson(response: Response): Promise<unknown> {
  const media=response.headers.get('content-type')?.split(';')[0].trim().toLowerCase();
  if (media!=='application/json'||!response.body||Number(response.headers.get('content-length')||0)>resultLimit) {
    await response.body?.cancel();
    return null;
  }
  const reader=response.body.getReader(),decoder=new TextDecoder();
  let total=0;
  const chunks:string[]=[];
  try{
    while(true){
      const {value,done}=await reader.read();
      if(done)break;
      total+=value.byteLength;
      if(total>resultLimit){await reader.cancel();return null}
      chunks.push(decoder.decode(value,{stream:true}));
    }
    chunks.push(decoder.decode());
    try{return JSON.parse(chunks.join(''))}catch{return null}
  }finally{reader.releaseLock()}
}

export async function requestPlanning(
  env:{RUNNER_URL?:string;RUNNER_TOKEN?:string}, path:PlanningPath,input:unknown,
):Promise<Failure|{ok:true;payload:Record<string,unknown>}> {
  if(!env.RUNNER_URL||!env.RUNNER_TOKEN)
    return {ok:false,status:503,code:'RUNNER_NOT_CONFIGURED',retryable:false,error:'The planning runner is not configured.'};
  try{
    const response=await fetch(new URL(path,env.RUNNER_URL),{
      method:'POST',headers:{'content-type':'application/json',authorization:`Bearer ${env.RUNNER_TOKEN}`},
      body:JSON.stringify(input),redirect:'manual',signal:AbortSignal.timeout(15000),
    });
    if(!response.ok&&response.status!==400&&response.status!==422){
      // Never relay infrastructure HTML, headers, credentials, or error bodies.
      await response.body?.cancel();
      return unavailable('RUNNER_HTTP_UNAVAILABLE');
    }
    const body=await readBoundedJson(response);
    if(!response.ok&&structured(body)&&(typeof body.detail==='string'||Array.isArray(body.detail))){
      return {ok:false,status:response.status,code:'PLANNING_INPUT_REJECTED',retryable:false,
        error:'The planning runner rejected these inputs. Check the limits, horizon and workload values.'};
    }
    if(!response.ok||!structured(body))return unavailable('RUNNER_INVALID_RESPONSE');
    if(path==='/internal/plan'){
      const feasible=body.solver_status==='OPTIMAL'||body.solver_status==='FEASIBLE';
      const matches=feasible?body.verified===true&&structured(body.schedule)
        &&Object.values(body.schedule).every(v=>Number.isSafeInteger(v)&&(v as number)>=0)
        :body.verified===false&&body.schedule===null;
      if(typeof body.solver_status!=='string'||!solverStatuses.has(body.solver_status)||!matches)
        return unavailable('RUNNER_INVALID_RESPONSE');
    }else if(body.mode!=='SIMULATION'||!Number.isSafeInteger(body.jobs)||!structured(body.results)){
      return unavailable('RUNNER_INVALID_RESPONSE');
    }
    return {ok:true,payload:body};
  }catch(e){
    return unavailable((e as Error)?.name==='TimeoutError'?'RUNNER_TIMEOUT':'RUNNER_NETWORK_UNCONFIRMED');
  }
}
