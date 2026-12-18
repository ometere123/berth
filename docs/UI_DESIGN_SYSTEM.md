# BERTH visual system

BERTH takes its presentation cues from the source and rendered applications for [Tally](https://github.com/Bibidee/tally) ([live product](https://the-tally-app.vercel.app)) and [Clearing](https://github.com/ometere123/clearing) ([live product](https://clearing-web.vercel.app)), including Clearing's `docs/spec/05_UI_DESIGN.md`. The source review was pinned to Tally `85708c64dd88efa0ecb044a337016b7f781dc251` and Clearing `8ff1677d646ed8ea9c50d972dad96e762082a228`; the live pages were rendered at 1440px and 390px. Tally informs its plain-language navigation, mobile-first controls and compact financial examples; Clearing informs the institutional infrastructure tone, editorial hierarchy, explicit trust boundaries, evidence-first diagrams, and readable mobile route structure. BERTH adapts these patterns to its own graphite and violet identity. See the [dated BERTH visual review and screenshots](screenshots/berth-ui-redesign-20261218/README.md).

## Tokens

| Role | Token | Value |
| --- | --- | --- |
| Primary text | `--ink` | `#202029` |
| Secondary text | `--ink-2` | `#383744` |
| Muted text | `--muted` | `#62616D` |
| Dividers | `--line` | `#DCD9E3` |
| Graphite | `--ink` | `#202029` |
| Primary brand | `--brand` | `#51408C` |
| Secondary brand | `--brand-2` | `#7766A5` |
| Soft brand surface | `--brand-soft` | `#EAE6F2` |
| Neutral background | `--bg` | `#F5F4F7` |
| Paper | `--panel` | `#FFFFFF` |
| Warning | `--amber` / `--amber-ink` | `#F6EBD4` / `#805814` |
| Failure | `--bad` / `--bad-ink` | `#F5E8E8` / `#963B42` |

## Rules

- Violet or blue means verified or successful; amber means caution; muted red means failure; graphite and grey mean inactive or unknown. Text labels always state the status.
- Use `LIVE`, `OBSERVED`, `ESTIMATED`, `SYNTHETIC`, `REPLAY`, `STALE` and `UNKNOWN` where provenance matters. A dated Portal snapshot is never rendered as live telemetry.
- Operational values use tabular numerals and show their unit, source and observation time when available.
- Buttons and controls have visible keyboard focus, a minimum touch height near 40px, restrained offset shadows, and explicit disabled states.
- Panels use square-edged geometry, fine dividers and selective grouping instead of repeated rounded card grids.
- Mobile navigation is a labelled, dismissible drawer; data tables reflow into readable rows instead of forcing page-wide horizontal scrolling.
- Motion is limited to short interaction feedback and is disabled under `prefers-reduced-motion`.
- There are no green hues, green status states or green success indicators in the interface.

The implementation lives in `apps/web/app/design-system.css`, layered after the existing component geometry in `globals.css`. The wordmark icon is an original berth-lane mark, not a borrowed project logo.

## Reference review

The Tally review covered its app shell, horizontal primary navigation, compact status/source badges, mobile bottom navigation and expandable “More” sheet, reusable loading/error/empty components, and the landing and demo flows. The inspected sources were `apps/web/components/Shell.tsx`, `MobileNav.tsx`, `ui.tsx`, `apps/web/app/page.tsx`, `apps/web/app/demo/page.tsx`, and the app stylesheet at the pinned commit above. Rendered pages were inspected at 1440px and 390px. BERTH adopts concise route names, a direct primary action, source-aware status labels, compact mobile controls and explanatory examples; finance-specific wallet affordances and Tally’s navy/amber palette were not copied.

The Clearing review covered the pinned design spec, public navigation and mobile menu, original wordmark, workspace shell with organization selector and collapsible navigation, reusable data table/dialog/empty/loading/error components, landing-page composition and its deterministic worked example. The inspected sources included `docs/spec/05_UI_DESIGN.md`, `apps/web/components/SiteNav.tsx`, `Wordmark.tsx`, `WorkedExample.tsx`, `apps/web/components/app/Shell.tsx`, `components/app/ui.tsx`, and `apps/web/app/(site)/page.tsx`. The live pages were also inspected at 1440px and 390px. BERTH adapts Clearing’s editorial hierarchy, declared trust boundary, evidence-first worked example, grouped navigation, table density and explicit empty/error states. BERTH uses its own graphite/violet tokens and a square-cornered geometry; no reference status hue was copied.

The BERTH capture suite renders every private route using explicitly synthetic, zero-provider-call fixture responses. It checks 390px, 768px, 1024px, 1440px and 1920px widths, verifies no page overflow and a fully visible page title at each width, runs accessibility audits on desktop and mobile, and saves view captures for every route at 390px and 1440px under `docs/screenshots/berth-ui-redesign-20261218/`. The Overview and Workloads routes also have 768px tablet captures. Public landing, showcase, sign-in and invitation pages are captured at 1440px and 390px, with 1920px, 1024px and 768px overflow checks. The 44 PNGs in the review folder were scanned at full resolution for green hues with zero matching pixels; the source palette regression test also passes. These screenshots demonstrate the interface only; they do not represent private production state or a successful live model workflow.
