# BERTH visual system

BERTH uses a calm operational interface that keeps execution state, usage provenance, and next actions readable. The public showcase and private workspace share the same typography, palette, focus treatment, spacing, and explicit state labels.

## Tokens

| Role | Token | Value |
| --- | --- | --- |
| Primary text | `--ink` | `#142039` |
| Secondary text | `--ink-2` | `#334155` |
| Muted text | `--muted` | `#536176` |
| Dividers | `--line` | `#D9DFE8` |
| Strong divider | `--line-strong` | `#C6CFDC` |
| Canvas | `--bg` | `#F7F5F0` |
| Panel | `--panel` | `#FFFFFF` |
| Primary action | `--brand` | `#283C78` |
| Strong action | `--brand-strong` | `#1F3066` |
| Accent | `--brand-2` | `#B88A50` |
| Soft action surface | `--brand-soft` | `#E6EBF7` |
| Caution | `--amber` / `--amber-ink` | `#FBEED0` / `#8A5A00` |
| Failure | `--bad` / `--bad-ink` | `#FBE3E0` / `#A3231B` |

## Typography and layout

- Geist Sans is used for interface copy and headings; Geist Mono is used for provenance labels, timestamps, and compact technical values.
- Headings use tight line spacing and responsive size bounds. Body copy stays short and uses generous line height.
- Public pages use a centered content width, capsule navigation, restrained hero gradients, and a clear first action. The private workspace uses a persistent desktop sidebar and a mobile drawer.
- Cards are grouped by task and use fine borders with limited shadows. Forms, empty states, loading feedback, errors, and synthetic evidence retain the same spacing and control treatment.
- At narrow widths, controls wrap or stack; public workspace creation remains visible in the hero. Tables and evidence lists must not force page-wide horizontal scrolling.
- Keyboard focus uses a high-contrast bronze outline. Color supplements explicit text such as `RECORDED`, `SYNTHETIC`, `UNKNOWN`, and `FAILED`.

## Implementation and review

The system is implemented in `apps/web/app/design-system.css`, layered after shared component styles in `apps/web/app/globals.css`. The wordmark and product copy are BERTH-specific. Responsive screenshots and the verification record are in [`docs/screenshots/berth-ui-redesign-20261218/`](screenshots/berth-ui-redesign-20261218/README.md).

The browser review covers the public landing, showcase, sign-in, registration, recovery, invitation, and private workspace routes at 390, 768, 1024, 1440, and 1920 pixels. Workspace screenshots use deterministic fixtures; they contain no production member, usage, credential, or provider data. Axe checks cover the public and authentication routes at desktop and mobile widths. These checks do not claim full application accessibility.
