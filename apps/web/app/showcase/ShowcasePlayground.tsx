'use client';

import { useState } from 'react';

export default function ShowcasePlayground() {
  const [jobs, setJobs] = useState(12);
  const [requestBudget, setRequestBudget] = useState(32);
  const [tokenBudget, setTokenBudget] = useState(24000);
  const [evaluated, setEvaluated] = useState(false);
  const requestsPerJob = 4;
  const tokensPerJob = 2600;
  const admitted = Math.min(jobs, Math.floor(requestBudget / requestsPerJob), Math.floor(tokenBudget / tokensPerJob));
  const deferred = jobs - admitted;

  function downloadScenario() {
    const body = {
      mode: 'SYNTHETIC',
      source: 'public-showcase-fixture',
      jobs,
      request_budget: requestBudget,
      token_budget: tokenBudget,
      assumed_requests_per_job: requestsPerJob,
      assumed_tokens_per_job: tokensPerJob,
      modeled_admitted: admitted,
      modeled_deferred: deferred,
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
    <section className="showcasePlayground" aria-labelledby="playground-title">
      <div className="playgroundIntro">
        <span className="eyebrow">INTERACTIVE FIXTURE · NO PROVIDER TRAFFIC</span>
        <h2 id="playground-title">See how a bounded plan responds.</h2>
        <p>Adjust this synthetic workload and compare its declared demand with assumed request and token limits.</p>
        <div className="playgroundDisclosure"><b>SYNTHETIC ONLY</b><span>Illustrative assumptions · no Cortensor calls · no provider capacity reservation</span></div>
      </div>
      <div className="playgroundControls">
        <label>Planned jobs <output>{jobs}</output><input type="range" min="1" max="40" value={jobs} onChange={event => setJobs(Number(event.target.value))}/></label>
        <label>Assumed request budget <output>{requestBudget}</output><input type="range" min="0" max="160" step="4" value={requestBudget} onChange={event => setRequestBudget(Number(event.target.value))}/></label>
        <label>Assumed token budget <output>{tokenBudget.toLocaleString()} tokens</output><input type="range" min="0" max="104000" step="2600" value={tokenBudget} onChange={event => setTokenBudget(Number(event.target.value))}/></label>
        <small>Fixture envelope: {requestsPerJob} requests and {tokensPerJob.toLocaleString()} tokens per job.</small>
        <div className="playgroundActions"><button className="primary" onClick={() => setEvaluated(true)}>Evaluate fixture <span>→</span></button><button className="secondary" onClick={downloadScenario}>Download JSON</button><button className="textButton" onClick={() => { setJobs(12); setRequestBudget(32); setTokenBudget(24000); setEvaluated(false); }}>Reset</button></div>
      </div>
      <div className="playgroundResult" aria-live="polite">
        <div className="playgroundResultHead"><span>SIMULATED OUTCOME</span><span>SEEDLESS ARITHMETIC FIXTURE</span></div>
        {evaluated ? <>
          <div className="playgroundNumbers"><div><small>MODELED ADMITTED</small><b>{admitted}</b></div><div><small>MODELED DEFERRED</small><b>{deferred}</b></div><div><small>DEMAND</small><b>{jobs} jobs</b></div></div>
          <div className="playgroundBar" role="img" aria-label={`${admitted} modeled jobs admitted and ${deferred} deferred`}><span style={{ width: `${jobs ? admitted / jobs * 100 : 0}%` }}/></div>
          <p>{deferred ? `${deferred} job(s) exceed the entered fixture limits and would be deferred in this simplified scenario.` : 'All fixture jobs fit the entered assumed limits.'}</p>
        </> : <p>Adjust the inputs, then evaluate the fixture. Results come only from the assumptions shown here.</p>}
        <small>This arithmetic fixture is not BERTH's production CP-SAT solver and is not actual workload or provider data.</small>
      </div>
    </section>
  );
}
