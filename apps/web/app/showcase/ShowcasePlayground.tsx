'use client';

import { useState } from 'react';

export default function ShowcasePlayground() {
  const [jobs, setJobs] = useState(4);
  const [requestBudget, setRequestBudget] = useState(10);
  const [tokenBudget, setTokenBudget] = useState(6000);
  const [unknownHold, setUnknownHold] = useState(2000);
  const [evaluated, setEvaluated] = useState(false);
  const requestsPerJob = 2;
  const tokensPerJob = 2000;
  const availableTokens = Math.max(0,tokenBudget-unknownHold);
  const admitted = Math.min(jobs, Math.floor(requestBudget / requestsPerJob), Math.floor(availableTokens / tokensPerJob));
  const naive = Math.min(jobs,requestBudget,Math.floor(tokenBudget/1000));
  const historical = Math.min(jobs,requestBudget,Math.floor(tokenBudget/1500));
  const tokenBound = Math.floor(availableTokens/tokensPerJob),requestBound = Math.floor(requestBudget/requestsPerJob);
  const binding = tokenBound<=requestBound?'token limit after unknown hold':'request limit';
  const deferred = jobs - admitted;

  function downloadScenario() {
    const body = {
      mode: 'SYNTHETIC',
      source: 'public-showcase-fixture',
      jobs,
      request_budget: requestBudget,
      token_budget: tokenBudget,
      unknown_reservation_tokens: unknownHold,
      assumed_requests_per_job: requestsPerJob,
      assumed_tokens_per_job: tokensPerJob,
      modeled_admitted: admitted,
      modeled_deferred: deferred,
      baseline_naive_admitted: naive,
      baseline_historical_average_admitted: historical,
      binding_constraint: deferred ? binding : null,
      provider_reservation: false,
    };
    const url = URL.createObjectURL(new Blob([JSON.stringify(body, null, 2)], { type: 'application/json' }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'berth-synthetic-capacity-scenario.json';
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <section className="showcasePlayground" id="playground" aria-labelledby="playground-title">
      <div className="playgroundIntro">
        <span className="eyebrow">INTERACTIVE FIXTURE · NO PROVIDER TRAFFIC</span>
        <h2 id="playground-title">See how a bounded plan responds.</h2>
        <p>Adjust this synthetic workload, unresolved exposure and capacity limits. Compare a one-request baseline, a historical-average baseline and BERTH&apos;s conservative envelope.</p>
        <div className="playgroundDisclosure"><b>SYNTHETIC ONLY</b><span>Illustrative assumptions · no Cortensor calls · no provider capacity reservation</span></div>
      </div>
      <div className="playgroundControls">
        <label>Planned jobs <output>{jobs}</output><input aria-label="Planned jobs" type="range" min="1" max="40" value={jobs} onChange={event => setJobs(Number(event.target.value))}/></label>
        <label>Assumed request budget <output>{requestBudget}</output><input aria-label="Assumed request budget" type="range" min="0" max="40" step="1" value={requestBudget} onChange={event => setRequestBudget(Number(event.target.value))}/></label>
        <label>Assumed token budget <output>{tokenBudget.toLocaleString()} tokens</output><input aria-label="Assumed token budget" type="range" min="0" max="20000" step="500" value={tokenBudget} onChange={event => setTokenBudget(Number(event.target.value))}/></label>
        <label>Unresolved token reservation <output>{unknownHold.toLocaleString()} tokens</output><input aria-label="Unresolved token reservation" type="range" min="0" max="8000" step="500" value={unknownHold} onChange={event => setUnknownHold(Number(event.target.value))}/></label>
        <small>Fixture envelope: {requestsPerJob} requests and {tokensPerJob.toLocaleString()} tokens per job.</small>
        <div className="playgroundActions"><button className="primary" onClick={() => setEvaluated(true)}>Evaluate fixture <span>→</span></button><button className="secondary" onClick={() => { setJobs(4); setRequestBudget(10); setTokenBudget(2000); setUnknownHold(2000); setEvaluated(true); }}>Make it infeasible</button><button className="secondary" onClick={downloadScenario}>Download JSON</button><button className="textButton" onClick={() => { setJobs(4); setRequestBudget(10); setTokenBudget(6000); setUnknownHold(2000); setEvaluated(false); }}>Reset</button></div>
      </div>
      <div className="playgroundResult" aria-live="polite">
        <div className="playgroundResultHead"><span>SYNTHETIC DECISION</span><span>FINITE ARITHMETIC FIXTURE</span></div>
        {evaluated ? <>
          <div className="playgroundNumbers"><div><small>MODELED ADMITTED</small><b>{admitted}</b></div><div><small>MODELED DEFERRED</small><b>{deferred}</b></div><div><small>DEMAND</small><b>{jobs} jobs</b></div></div>
          <div className="playgroundBar" role="img" aria-label={`${admitted} modeled jobs admitted and ${deferred} deferred`}><span style={{ width: `${jobs ? admitted / jobs * 100 : 0}%` }}/></div>
          <p>Naive admits {naive}; historical average admits {historical}; BERTH admits {admitted}. {deferred ? `The binding ${binding} defers ${deferred} job(s). Lower quantity, resolve the hold with exact evidence, or increase a genuinely available limit.` : 'All fixture jobs fit the entered assumed limits.'}</p>
        </> : <p>Adjust the inputs, then evaluate the fixture. Results come only from the assumptions shown here.</p>}
        <small>For identical jobs in one shared window, this restricted arithmetic matches the number admitted by the CP-SAT planner in the checked fixture cases. It does not model deadlines, priorities or concurrent execution and is not actual workload or provider data. <a href="https://github.com/ometere123/berth/blob/work/docs/BENCHMARKS.md">Inspect the full reproducible CP-SAT comparison</a>.</small>
      </div>
    </section>
  );
}
