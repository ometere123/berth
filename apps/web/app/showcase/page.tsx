import Link from 'next/link';
import ShowcasePlayground from './ShowcasePlayground';

export const metadata = {
  title: 'BERTH — OpenMinion execution evidence',
  description: 'See what an OpenMinion run used, how uncertainty is accounted for, and what can safely run next.',
};

const steps = [
  ['01', 'Run a bounded workload', 'OpenMinion handles the task; BERTH reserves each Cortensor request before it is sent.'],
  ['02', 'Keep the outcome visible', 'Known usage settles against the ledger. A timeout or lost response stays uncertain and held.'],
  ['03', 'Check what can proceed', 'Capacity decisions use explicit limits and measured observations, with small samples labeled provisional.'],
];

export default function Showcase() {
  return (
    <main className="showcase">
      <header className="showcaseNav">
        <Link className="showcaseBrand" href="/"><span className="brandMark">B</span><span>BERTH</span></Link>
        <nav aria-label="Public navigation" className="showcaseCapsule">
          <a href="#run">Recorded run</a>
          <a href="#playground">Try a scenario</a>
          <a href="#evidence">Evidence</a>
        </nav>
        <div className="showcaseNavActions">
          <Link className="showcaseSignIn" href="/sign-in" prefetch={false}>Workspace sign in</Link>
          <Link className="primary navCreate" href="/register" prefetch={false}>Create workspace <span>→</span></Link>
        </div>
      </header>

      <section className="showcaseHero" aria-labelledby="hero-title">
        <div className="heroCopy">
          <span className="eyebrow">FOR CORTENSOR BUILDERS USING OPENMINION</span>
          <h1 id="hero-title">Know what ran.<br /><span className="heroHighlight">See what it used.</span></h1>
          <p>BERTH records OpenMinion execution outcomes and provider usage, keeps uncertain consumption visible, and helps you decide which work can safely proceed.</p>
          <div className="heroActions">
            <a className="primary" href="#run">See a recorded run <span>→</span></a>
            <a className="secondary" href="#playground">Try a synthetic scenario</a>
            <Link className="primary mobileWorkspaceCreate" href="/register" prefetch={false}>Create workspace <span>→</span></Link>
          </div>
          <p className="heroDisclosure"><span className="dot verified"/> The public scenario is synthetic. It cannot call Cortensor or access private workspaces.</p>
        </div>
        <div className="heroProof" aria-label="Summary of the latest recorded scheduled run">
          <div className="heroProofTop"><span className="chip ok"><i className="dot"/> RECORDED SUCCESS</span><span className="heroProofSource">OpenMinion 0.1.27 · Cortensor</span></div>
          <div className="heroProofTitle"><b>One scheduled workload</b><span>signed receipt available</span></div>
          <div className="heroProofMetrics">
            <div><span>Provider reported</span><b>1,070 <small>tokens</small></b></div>
            <div><span>Provider response</span><b>184.781 <small>seconds</small></b></div>
          </div>
          <div className="heroProofNote"><span className="proofRail"/><p>3 complete observations. The 16,000-token plan envelope is conservative; it is not actual usage or a provider reservation.</p></div>
        </div>
      </section>

      <section className="showcaseOutcome" id="run" aria-labelledby="run-title">
        <div>
          <span className="eyebrow">A REAL RUN, WITH ITS LIMIT</span>
          <h2 id="run-title">1,070 tokens used. 16,000 allowed by the plan.</h2>
          <p>That gap is the problem BERTH is testing: enough caution to protect a shared budget without refusing useful work unnecessarily. The current profile has only three complete runs, so it cannot yet tell us where that balance should sit.</p>
        </div>
        <div className="outcomeLinks">
          <a className="secondary" href="https://github.com/ometere123/berth/blob/work/evidence/live/openminion-scheduled-occurrence-5740470a-receipt.json">Open signed receipt</a>
          <a className="textButton" href="https://github.com/ometere123/berth/blob/work/evidence/live/real-trace-replay-revision3-20261218.json">Compare the saved trace</a>
        </div>
      </section>

      <section className="showcasePrinciples" aria-labelledby="principles-title">
        <div className="sectionLead"><span className="eyebrow">WHAT BERTH CHECKS</span><h2 id="principles-title">A task is more than an HTTP response.</h2></div>
        <div className="principleGrid">
          <article><span>01 / EXECUTION</span><h3>Did the work finish?</h3><p>Typed output and task acceptance checks determine success. A provider response alone does not.</p></article>
          <article><span>02 / CONSUMPTION</span><h3>What usage is known?</h3><p>Returned usage is recorded against its request. Unknown outcomes keep their reservation until evidence resolves them.</p></article>
          <article><span>03 / ADMISSION</span><h3>What can safely proceed?</h3><p>Requests are checked against explicit workload limits. A plan is independently verified before approval.</p></article>
        </div>
      </section>

      <ShowcasePlayground />

      <section className="showcaseEvidenceDesk" id="evidence" aria-labelledby="evidence-title">
        <div className="evidenceDeskHeading"><span className="eyebrow">REPRODUCIBLE EVIDENCE</span><h2 id="evidence-title">Check the run and its accounting.</h2><p>The public case below is a saved real execution. The interactive scenario above is synthetic. The profile is provisional and the plan's conservative allowance overestimated the recorded use.</p></div>
        <div className="evidenceDeskGrid">
          <article><span className="evidenceKind live">RECORDED · LIVE EXECUTION</span><h3>Scheduled OpenMinion run</h3><p>One read-only tool invocation, typed output and four user checks passed. Cortensor reported 1,070 tokens and 184.781 seconds. The one-run schedule disabled after completion.</p><a href="https://github.com/ometere123/berth/blob/work/evidence/live/openminion-scheduled-occurrence-5740470a-receipt.json">View signed receipt →</a><a href="https://github.com/ometere123/berth/blob/work/evidence/live/openminion-scheduled-occurrence-5740470a-observation.json">Read sanitized observation →</a></article>
          <article><span className="evidenceKind live">RECORDED · PROVISIONAL</span><h3>Profile and capacity plan</h3><p>Three complete runs: two application successes and one failure. The verified plan admitted one workload against a 16,000-token envelope based on an earlier profile.</p><a href="https://github.com/ometere123/berth/blob/work/evidence/live/production-capacity-plan-rev3-20261218.json">Inspect the verified plan →</a><a href="https://github.com/ometere123/berth/blob/work/evidence/live/production-plan-and-schedule-rev3-20261218.json">Inspect plan and schedule binding →</a></article>
          <article><span className="evidenceKind fixture">OFFLINE · SAVED TRACE</span><h3>Where the estimate was high</h3><p>On a separate 815-token run, the 16,000-token BERTH envelope exceeded observed use by 15,185 tokens. A synthetic queue replay also ties BERTH on safety and admission; planner gain is unproven.</p><a href="https://github.com/ometere123/berth/blob/work/evidence/local/hackathon-failure-matrix-20261219.json">Inspect the queue comparison →</a><a href="https://github.com/ometere123/berth/blob/work/evidence/live/real-trace-replay-revision3-20261218.json">Inspect the saved trace →</a></article>
          <article><span className="evidenceKind fixture">SYNTHETIC · NO PROVIDER CALL</span><h3>Change a capacity scenario</h3><p>Adjust workload and budget limits to see a deterministic admission decision. No credentials are needed and no inference is sent.</p><a href="#playground">Open the scenario →</a></article>
        </div>
        <div className="evidenceDeskLinks"><a href="/evidence/berth-live-evidence-rev4-20261218.json" download>Download sanitized evidence bundle</a><a href="https://github.com/ometere123/berth/blob/work/docs/QUICKSTART.md">Reproduce the saved checks</a><a href="https://github.com/ometere123/berth/blob/work/docs/LIMITATIONS.md">Read current limitations</a><a href="https://github.com/ometere123/berth/blob/work/docs/benchmark-protocol-2026-12-19.md">Read the frozen evaluation protocol</a></div>
      </section>

      <section className="showcaseTrust" aria-labelledby="trust-title">
        <div><span className="eyebrow">THE EXECUTION PATH</span><h2 id="trust-title">Provider-aware. Evidence-led.</h2></div>
        <div className="trustPanel"><div><span className="dot verified"/><b>OpenMinion</b><small>Runs the bounded workload and registered read-only tool.</small></div><div><span className="dot verified"/><b>Cortensor Portal</b><small>Provides the OpenAI-compatible text inference route.</small></div><div><span className="dot verified"/><b>BERTH ledger</b><small>Records requests, reported usage and unresolved reservations.</small></div><p>Only one real scheduled workload is demonstrated. Current provider quota is unknown; the recorded owner snapshot is historical.</p></div>
      </section>

      <footer className="showcaseFooter"><Link className="showcaseBrand" href="/"><span className="brandMark">B</span> BERTH</Link><span>Execution outcomes and capacity decisions for OpenMinion workloads.</span><Link href="/app/overview">Private workspace <b>→</b></Link></footer>
    </main>
  );
}
