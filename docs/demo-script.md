# BERTH demonstration

## Recorded artifact

The [2:18.640 MP4](../evidence/hosted/berth-hackathon5-demo-20261218.mp4) is an actual browser recording of the public BERTH app and saved repository evidence. It has [synchronized captions](../evidence/hosted/berth-hackathon5-demo-20261218.vtt), a [thumbnail](../evidence/hosted/berth-hackathon5-demo-thumbnail-20261218.png), and [capture metadata](../evidence/hosted/berth-hackathon5-demo-20261218.json). The voiceover was locally synthesized with FFmpeg `flite`; it is not a human narrator. The recording made zero provider requests.

The public playground is labeled `SYNTHETIC`; its feasible and infeasible scenarios use deterministic fixture inputs. The evidence desk links saved `LIVE` production records. The receipt and profile sections open saved repository material. No old result is presented as a fresh execution. The demo does not show a private authenticated workspace session.

## Timeline

| Time | Screen and point |
|---|---|
| 0:02 | BERTH landing page: capacity decisions for Cortensor-backed OpenMinion workloads; anonymous visitors cannot request inference. |
| 0:17 | `/register`: isolated workspace onboarding; zero limits, inference disabled, no provider key, quota unknown. |
| 0:35 | Public synthetic playground: expose assumptions and evaluate a deterministic scenario. |
| 0:51 | Make the fixture infeasible and inspect the planning refusal; no real reservation is created. |
| 1:05 | Public evidence desk: inspect the saved OpenMinion 0.1.27 workflow and four accepted workload predicates. |
| 1:25 | Open the saved scheduled receipt: one `oss-20b` request, 1,070 tokens, 184.781 seconds; the one-use schedule is disabled. |
| 1:42 | Open the saved profile/findings: three complete observations, two application successes, one application failure, a provisional estimate and its conservative tradeoff. |
| 2:04 | Return to the evidence desk and point to the keyless reproduction path. |

The displayed scheduled run completed previously through Vercel BFF → Cloudflare Worker/D1/Queue → Render → OpenMinion → Cortensor. The walkthrough is not an authenticated app session and does not trigger new model work. Never show credentials, private prompts, full model responses, cookies, or provider authorization headers.

The earlier [88-second public walkthrough](../evidence/hosted/berth-public-judge-walkthrough-20261218-captioned.mp4) remains supplemental footage.
