import React from 'react';
import {
  AbsoluteFill, Audio, Easing, OffthreadVideo, Sequence, interpolate,
  staticFile, useCurrentFrame,
} from 'remotion';
import timing from '../audio/alignment.json';
import './style.css';

const FPS = 30;
const RATE = timing.playback_rate;
const T = (sourceSeconds: number) => Math.round(sourceSeconds / RATE * FPS);
const fmt = (value: number) => new Intl.NumberFormat('en-US').format(value);

const CaptionTrack: React.FC = () => (
  <>
    {timing.sentences.map((cue, index) => {
      const start = T(cue.start);
      const end = T(cue.end);
      return (
        <Sequence key={index} from={start} durationInFrames={end - start}>
          <div className="captionWrap"><div className="captionText">{cue.text}</div></div>
        </Sequence>
      );
    })}
  </>
);

const Header: React.FC<{ kicker: string; index: string }> = ({ kicker, index }) => (
  <div className="topline">
    <div className="brand"><span className="mark">B</span><b>BERTH</b><i>EXECUTION RECORD</i></div>
    <span className="sceneCount">{index} / 07</span>
    <span className="kicker">{kicker}</span>
  </div>
);

const Node: React.FC<{ title: string; sub: string; state?: 'ok' | 'unknown' | 'muted' }> = ({ title, sub, state = 'muted' }) => (
  <div className={`node node-${state}`}><span className="nodeDot"/><b>{title}</b><small>{sub}</small></div>
);

const ColdOpen: React.FC = () => {
  const frame = useCurrentFrame();
  const progress = interpolate(frame, [0, 540], [0, 1], { extrapolateRight: 'clamp', easing: Easing.out(Easing.cubic) });
  return (
    <AbsoluteFill className="paperScene">
      <Header kicker="WHEN A REQUEST FAILS, USAGE MAY NOT" index="01" />
      <div className="coldLayout">
        <div className="bigCopy"><span className="eyebrow">A DEVELOPER'S MOMENT OF UNCERTAINTY</span><h1>The answer is missing.<br/><em>The cost may not be.</em></h1><p>A provider can accept work before a timeout or validation failure hides the outcome.</p></div>
        <div className="flowStage">
          <div className="flowLine" style={{ transform: `scaleX(${progress})` }}/>
          <Node title="OpenMinion" sub="task requested" state="ok" />
          <Node title="Cortensor" sub="request may be accepted" state="unknown" />
          <div className="resultFork"><Node title="Validated result" sub="application can reject" state="muted"/><Node title="Timeout" sub="usage may remain unknown" state="unknown"/></div>
          <div className="forkNote">A retry can become a second provider submission.</div>
        </div>
      </div>
      <div className="sceneFoot"><span>RECORDED WORKFLOW · ONE PROVIDER REQUEST</span><span>NO PRIVATE DATA</span></div>
    </AbsoluteFill>
  );
};

const AppFootage: React.FC = () => {
  const frame = useCurrentFrame();
  const lift = interpolate(frame, [0, 24], [36, 0], { extrapolateRight: 'clamp', easing: Easing.out(Easing.cubic) });
  return (
    <AbsoluteFill className="footageScene">
      <OffthreadVideo src={staticFile('footage/showcase-tour.webm')} muted style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
      <div className="footageTag" style={{ transform: `translateY(${lift}px)` }}><span className="liveDot"/> CURRENT PUBLIC BERTH INTERFACE <b>SCENARIO IS SYNTHETIC</b></div>
    </AbsoluteFill>
  );
};

const ReceiptScene: React.FC = () => {
  const frame = useCurrentFrame();
  const count = Math.round(interpolate(frame, [0, 40], [0, 1070], { extrapolateRight: 'clamp', easing: Easing.out(Easing.cubic) }));
  return (
    <AbsoluteFill className="paperScene">
      <Header kicker="SAVED LIVE EXECUTION · 2026-12-18" index="02" />
      <div className="receiptLayout">
        <div><span className="eyebrow">OPENMINION 0.1.27 · CORTENSOR OSS-20B</span><h2>One bounded run.<br/>Every result checked.</h2><p>OpenMinion ran the registered, read-only lookup tool. Typed output passed four deterministic workload checks.</p><div className="receiptSeal"><span className="sealIcon">✓</span><span><b>Signed receipt verifies offline</b><small>Saved evidence · no new inference in this film</small></span></div></div>
        <div className="receiptCard">
          <div className="cardTitle"><span>PROVIDER REPORTED</span><span className="statePill">SETTLED</span></div>
          <div className="metricLarge">{fmt(count)} <small>tokens</small></div>
          <div className="metricRule"/>
          <div className="receiptMeta"><div><small>PROVIDER LATENCY</small><b>184.781 s</b></div><div><small>TOOL CALLS</small><b>1 · read-only</b></div><div><small>CHECKS PASSED</small><b>4 / 4</b></div></div>
          <div className="receiptHash">RECEIPT&nbsp; 5703879a…5cced <span>VERIFIED</span></div>
        </div>
      </div>
      <div className="sceneFoot"><span>HISTORICAL EXECUTION EVIDENCE</span><span>RECEIPT · OBSERVATION · SOURCE REVISION</span></div>
    </AbsoluteFill>
  );
};

const LedgerScene: React.FC = () => (
  <AbsoluteFill className="paperScene">
    <Header kicker="ACCOUNTING FOLLOWS THE OUTCOME" index="03" />
    <div className="ledgerLayout">
      <div><span className="eyebrow">BEFORE THE REQUEST</span><h2>Reserve the bound.<br/><em>Then send.</em></h2><p>Known usage settles to the ledger. If the provider outcome is uncertain, its hold stays visible.</p></div>
      <div className="ledgerTable">
        <div className="ledgerRow"><span className="rowIcon">01</span><b>Reservation</b><span>16,000 token internal bound</span><i>HELD</i></div>
        <div className="ledgerArrow">↓</div>
        <div className="ledgerRow"><span className="rowIcon">02</span><b>Provider response</b><span>Usage reported, outcome known</span><i className="known">SETTLE</i></div>
        <div className="ledgerArrow">↘</div>
        <div className="ledgerRow unknown"><span className="rowIcon">03</span><b>Timeout / lost response</b><span>No authoritative usage</span><i>KEEP HOLD</i></div>
        <div className="ledgerNote">A second request is not sent just to clear uncertainty.</div>
      </div>
    </div>
    <div className="sceneFoot"><span>PROVIDER CAPACITY IS NOT RESERVED</span><span>INTERNAL ADMISSION BOUND</span></div>
  </AbsoluteFill>
);

const ProfileScene: React.FC = () => {
  const frame = useCurrentFrame();
  const amount = interpolate(frame, [0, 30], [0, 1070 / 16000 * 100], { extrapolateRight: 'clamp', easing: Easing.out(Easing.cubic) });
  return (
    <AbsoluteFill className="paperScene">
      <Header kicker="SMALL SAMPLE · VISIBLE LIMIT" index="04" />
      <div className="profileLayout">
        <div><span className="eyebrow">THREE COMPLETE OBSERVATIONS</span><h2>Safety has a cost<br/>when the estimate is wide.</h2><p>The profile has two application successes and one failure. It is provisional and cannot estimate steady use.</p><div className="profilePill">CURRENT QUOTA · UNKNOWN</div></div>
        <div className="comparisonBars">
          <div className="barHeader"><span>ONE SAVED RUN · ACTUAL PROVIDER USAGE</span><b>1,070 tokens</b></div>
          <div className="barTrack"><div className="barFill actual" style={{ width: `${amount}%` }}/></div>
          <div className="barHeader planHead"><span>PLAN ENVELOPE · INTERNAL, NOT CALIBRATED</span><b>16,000 tokens</b></div>
          <div className="barTrack planTrack"><div className="barFill plan" style={{ width: '100%' }}/></div>
          <div className="barDelta">14,930 tokens above this recorded use <span>· one trace only</span></div>
          <div className="caveatBox">The bound is conservative. It does not represent provider capacity or true expected consumption.</div>
        </div>
      </div>
      <div className="sceneFoot"><span>RECORDED VALUES AND PROVISIONAL PROFILE</span><span>NO QUOTA INFERENCE</span></div>
    </AbsoluteFill>
  );
};

const ExperimentScene: React.FC = () => (
  <AbsoluteFill className="darkScene">
    <Header kicker="THE RESULT IS NOT A VICTORY LAP" index="05" />
    <div className="experimentIntro"><span className="eyebrow">CONTROLLED SYNTHETIC OFFLINE REPLAY</span><h2>A simpler queue<br/>matched BERTH.</h2><p>On tested safety and admission outcomes, planner gain remains unproven.</p></div>
    <div className="experimentTable">
      <div className="experimentHeader"><span>POLICY</span><span>SAFETY</span><span>ADMISSION</span><span>WHAT IT SHOWS</span></div>
      <div className="experimentRow"><b>Direct OpenMinion call</b><span>2 duplicate submissions</span><span>Budget overrun</span><span>Not durable across interruption</span></div>
      <div className="experimentRow"><b>Static persistent queue</b><span>0 modeled duplicates</span><span>0 modeled violations</span><span>Ties BERTH on tested cases</span></div>
      <div className="experimentRow berthRow"><b>BERTH</b><span>0 modeled duplicates</span><span>0 modeled violations</span><span>Incremental planner value not proven</span></div>
    </div>
    <div className="experimentLimit"><b>LIMITATION</b><span>The competing policies are replayed, not independently executed implementations. These counts are not provider reliability measurements.</span></div>
    <div className="sceneFoot"><span>REPRODUCIBLE SYNTHETIC MATRIX</span><span>ADVERSE AND UNFAVORABLE RESULTS KEPT</span></div>
  </AbsoluteFill>
);

const FeedbackScene: React.FC = () => (
  <AbsoluteFill className="paperScene">
    <Header kicker="SDK WORKFLOW · COMPATIBILITY FINDING" index="06" />
    <div className="sdkLayout">
      <div className="sdkMap">
        <Node title="OpenMinion APIRuntime" sub="registered read-only tool" state="ok" />
        <div className="mapArrow">→</div>
        <Node title="SDK completion" sub="guarded text request" state="ok" />
        <div className="mapArrow">→</div>
        <Node title="Typed validation" sub="four workload checks" state="ok" />
      </div>
      <div className="compatCard"><span className="eyebrow">PINNED SDK + CONFIGURATION</span><h2>High-level Agent route<br/><em>returned a function-contract error twice.</em></h2><p>This is a compatibility observation, not a confirmed SDK or provider defect. BERTH uses the public APIRuntime completion interface for the verified path.</p><div className="feedbackStrip"><b>Useful feedback</b><span>Preserve provider request usage and safe run identifiers when completion fails. Related upstream work is already open.</span></div></div>
    </div>
    <div className="sceneFoot"><span>NO NATIVE CORTENSOR FUNCTION CALL CLAIM</span><span>NO DUPLICATE UPSTREAM REPORT</span></div>
  </AbsoluteFill>
);

const CloseScene: React.FC = () => (
  <AbsoluteFill className="paperScene closeScene">
    <Header kicker="REPRODUCE IT YOURSELF" index="07" />
    <div className="closeLayout"><span className="eyebrow">BERTH · OPEN SOURCE · KEYLESS EVIDENCE PATH</span><h2>See what is known.<br/><em>Keep uncertainty visible.</em></h2>
      <div className="reproSteps"><div><span>01</span><b>Verify the receipt</b><code>python -m berth verify-receipt …</code></div><div><span>02</span><b>Replay the saved cases</b><code>python scripts/replay_hackathon_failure_matrix.py</code></div><div><span>03</span><b>Inspect the assumptions</b><code>docs/benchmark-protocol-2026-12-19.md</code></div></div>
      <p>One live workflow. A synthetic comparison that ties. No claim that the planner is worth its complexity.</p>
    </div>
    <div className="sceneFoot"><span>BERTH · OPENMINION EXECUTION EVIDENCE</span><span>VERIFY THE RECEIPT · READ THE LIMITS</span></div>
  </AbsoluteFill>
);

const CaptionOverlay: React.FC = () => <div className="filmCaption"><CaptionTrack /></div>;

export const BerthFilm: React.FC = () => {
  const clips = [
    [0, T(22.8), <ColdOpen key="cold"/>],
    [T(22.8), T(39.0) - T(22.8), <AppFootage key="footage"/>],
    [T(39.0), T(64.1) - T(39.0), <ReceiptScene key="receipt"/>],
    [T(64.1), T(83.7) - T(64.1), <ProfileScene key="profile"/>],
    [T(83.7), T(106.3) - T(83.7), <ExperimentScene key="experiment"/>],
    [T(106.3), T(135.2) - T(106.3), <FeedbackScene key="feedback"/>],
    [T(135.2), 4452 - T(135.2), <CloseScene key="close"/>],
  ] as const;
  return (
    <AbsoluteFill className="filmRoot">
      {clips.map(([from, duration, node], index) => <Sequence key={index} from={from} durationInFrames={duration}>{node}</Sequence>)}
      <Audio src={staticFile('audio/vo-main.mp3')} />
      {[T(19.6), T(39), T(46.9), T(64.1), T(83.7), T(106.3), T(135.2)].map((at, index) => (
        <Sequence key={`sfx-${index}`} from={at} durationInFrames={30}>
          <Audio src={staticFile(index === 1 ? 'audio/warm-pulse.wav' : 'audio/soft-tick.wav')} volume={0.7}/>
        </Sequence>
      ))}
      <CaptionOverlay />
    </AbsoluteFill>
  );
};

export const Thumbnail: React.FC = () => (
  <AbsoluteFill className="thumbScene">
    <div className="thumbGrid"/><div className="thumbBrand"><span className="mark">B</span> BERTH <small>OPENMINION EXECUTION EVIDENCE</small></div>
    <div className="thumbTitle"><span className="eyebrow">AFTER THE REQUEST</span><h1>What is known?<br/><em>What can proceed?</em></h1><p>A recorded run · uncertain usage · an honest comparison</p></div>
    <div className="thumbReceipt"><b>1,070</b><small>PROVIDER TOKENS</small><i>vs</i><b>16,000</b><small>INTERNAL PLAN BOUND</small><span>SIMPLE QUEUE TIED ON TESTED CASES</span></div>
    <div className="thumbFoot">RECORDED EVIDENCE · SYNTHETIC REPLAY · LIMITATIONS DISCLOSED</div>
  </AbsoluteFill>
);
