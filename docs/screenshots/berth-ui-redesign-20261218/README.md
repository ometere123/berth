# BERTH visual review — 2026-12-18

These screenshots were captured from the local production build with Playwright.
Workspace and evidence screens use explicit synthetic fixtures; no private
provider data or credential is present. The tests ran in Chromium and Firefox.

- Public landing: [1440px](berth-redesign-landing-1440.png) · [390px](berth-redesign-landing-390.png)
- Interactive showcase: [1440px](berth-redesign-showcase-1440.png) · [390px](berth-redesign-showcase-390.png)
- Sign in: [1440px](berth-redesign-sign-in-1440.png) · [390px](berth-redesign-sign-in-390.png)
- Invitation onboarding: [1440px](berth-redesign-invitation-1440.png) · [390px](berth-redesign-invitation-390.png)
- Workspace management: [1920px](berth-redesign-workspace-management-1920.png) · [1440px](berth-redesign-workspace-management-1440.png) · [1024px](berth-redesign-workspace-management-1024.png) · [768px](berth-redesign-workspace-management-768.png) · [390px](berth-redesign-workspace-management-390.png)
- Workspace budget: [390px](berth-redesign-workspace-budget-390.png)
- Evidence ledger: [Chromium 1440px](private-evidence-fixture-chromium-1440.png) · [Chromium 768px](private-evidence-fixture-chromium-768.png) · [Chromium 390px](private-evidence-fixture-chromium-390.png) · [Firefox 1440px](private-evidence-fixture-firefox-1440.png) · [Firefox 768px](private-evidence-fixture-firefox-768.png) · [Firefox 390px](private-evidence-fixture-firefox-390.png)

Every workspace route was also captured from the authenticated synthetic browser fixture at desktop and mobile widths. Tablet captures are included for Overview and Workloads.

| Workspace surface | Desktop, 1440px | Tablet, 768px | Mobile, 390px |
| --- | --- | --- | --- |
| Overview | [View](workspace-overview-1440.png) | [View](workspace-overview-768.png) | [View](workspace-overview-390.png) |
| Workloads | [View](workspace-workloads-1440.png) | [View](workspace-workloads-768.png) | [View](workspace-workloads-390.png) |
| Profiling lab | [View](workspace-profiling-lab-1440.png) | — | [View](workspace-profiling-lab-390.png) |
| Capacity plan | [View](workspace-capacity-plan-1440.png) | — | [View](workspace-capacity-plan-390.png) |
| Scenario lab | [View](workspace-scenario-lab-1440.png) | — | [View](workspace-scenario-lab-390.png) |
| Jobs & runs | [View](workspace-jobs-runs-1440.png) | — | [View](workspace-jobs-runs-390.png) |
| Providers | [View](workspace-providers-1440.png) | — | [View](workspace-providers-390.png) |
| Demand exchange | [View](workspace-demand-exchange-1440.png) | — | [View](workspace-demand-exchange-390.png) |
| Evidence | [View](workspace-evidence-1440.png) | — | [View](workspace-evidence-390.png) |
| Operations | [View](workspace-operations-1440.png) | — | [View](workspace-operations-390.png) |
| Settings & permissions | [View](workspace-settings-permissions-1440.png) | — | [View](workspace-settings-permissions-390.png) |

The [machine-readable verification record](verification.json) describes the
exact route coverage, tests, provenance, and remaining limitations. The
[design tokens and interaction rules](../../UI_DESIGN_SYSTEM.md) document the
independent graphite/violet identity. The matrix labels workspace captures as
synthetic: they contain no production member, usage, credential, or provider
data. The responsive suite additionally checks all listed workspace routes at
390px, 768px, 1024px, 1440px and 1920px, even where separate tablet PNGs are
not retained.

The deployed public showcase was independently inspected on 2026-12-18. See
the production desktop and mobile screenshots linked from the main README and
the hosted review record at
[`../../../evidence/hosted/showcase-browser-review-20261218.json`](../../../evidence/hosted/showcase-browser-review-20261218.json).
It records HTTP 200, no horizontal overflow at 390/768/1024/1440/1920px,
zero Axe violations, a working deterministic infeasible scenario, and a
successful synthetic JSON export. This anonymous public path made no provider
request.
