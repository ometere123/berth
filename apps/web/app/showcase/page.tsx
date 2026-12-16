import Link from 'next/link';
import ShowcasePlayground from './ShowcasePlayground';

export const metadata = {
  title: 'BERTH — Evidence-backed inference operations',
  description: 'Plan, govern and measure Cortensor-backed OpenMinion workloads.',
};

const steps = [
  ['01', 'Define the work', 'Version a bounded workload with explicit intent and acceptance checks.'],
  ['02', 'Measure real execution', 'Route OpenMinion calls through per-attempt D1 reservations and retain uncertain outcomes.'],
  ['03', 'Plan against evidence', 'Compare declared envelopes with measured demand and deterministic capacity plans.'],
];

export default function Showcase() {
  return <main className="showcase">
    <header className="showcaseNav"><Link className="showcaseBrand" href="/"><span className="brandMark">B</span> BERTH</Link><nav aria-label="Public navigation"><a href="#approach">Approach</a><a href="#evidence">Evidence</a><Link className="showcaseSignIn" href="/sign-in" prefetch={false}>Workspace sign in <span>→</span></Link></nav></header>
    <section className="showcaseHero"><div className="heroCopy"><span className="eyebrow">INFERENCE INFRASTRUCTURE INTELLIGENCE</span><h1>Make every<br/><em>inference count.</em></h1><p>BERTH helps Cortensor builders turn bounded OpenMinion workloads into dependable capacity decisions, backed by measured executions and portable evidence.</p><div className="heroActions"><Link className="primary" href="/app/overview" prefetch={false}>Open private workspace <span>→</span></Link><a className="secondary" href="#approach">Explore how it works</a></div><div className="heroDisclosure"><span className="dot green"/> Private workspaces only · anonymous visitors cannot trigger inference</div></div><div className="heroVisual" aria-hidden="true"><div className="visualGlow"/><div className="orbit orbitOne"/><div className="orbit orbitTwo"/><div className="visualCore"><span className="coreMark">B</span><b>Evidence</b><small>before capacity claims</small></div><div className="visualNode nodeTop"><i/><span>OpenMinion</span><small>typed agent runtime</small></div><div className="visualNode nodeRight"><i/><span>Cortensor</span><small>model inference</small></div><div className="visualNode nodeBottom"><i/><span>D1 ledger</span><small>atomic reservations</small></div><div className="visualNode nodeLeft"><i/><span>CP-SAT</span><small>verified planning</small></div></div></section>
    <section className="showcasePrinciples" id="evidence"><div><span className="eyebrow">OPERATING PRINCIPLES</span><h2>Decisions from what<br/>the system can prove.</h2></div><div className="principleGrid"><article><span>01 / ACCOUNTING</span><h3>Reserve before every request</h3><p>SDK retries share a durable request and token grant. Unknown provider outcomes retain their reservation.</p></article><article><span>02 / PLANNING</span><h3>Verify each admission</h3><p>Finite-horizon plans are checked independently against their deadlines, concurrency and resource envelopes.</p></article><article><span>03 / EVIDENCE</span><h3>Keep provenance visible</h3><p>Measured, declared, estimated, simulated and unknown values retain distinct labels.</p></article></div></section>
    <section className="showcaseSteps" id="approach"><div className="eyebrow">FROM INTENT TO INFRASTRUCTURE</div><h2>A measured path to better capacity.</h2><div className="stepGrid">{steps.map(([number,title,body])=><article key={number}><span>{number}</span><h3>{title}</h3><p>{body}</p></article>)}</div></section>
    <ShowcasePlayground/>
    <section className="showcaseTrust"><div><span className="eyebrow">DESIGNED FOR CORTENSOR BUILDERS</span><h2>Provider-aware.<br/>Budget-bounded.<br/>Evidence-led.</h2></div><div className="trustPanel"><div><span className="dot green"/><b>Cortensor Portal</b><small>OpenAI-compatible text transport</small></div><div><span className="dot green"/><b>OpenMinion SDK</b><small>Typed tools, sessions and agent runs</small></div><div><span className="dot green"/><b>Cloudflare D1</b><small>Authoritative state and reservation ledger</small></div><p>BERTH distinguishes Portal account observations from current telemetry. It does not treat demand contracts as provider reservations.</p></div></section>
    <footer className="showcaseFooter"><Link className="showcaseBrand" href="/"><span className="brandMark">B</span> BERTH</Link><span>Infrastructure intelligence for responsible inference.</span><Link href="/app/overview">Private workspace <b>→</b></Link></footer>
  </main>;
}
