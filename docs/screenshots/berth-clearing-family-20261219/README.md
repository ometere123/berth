# BERTH × Clearing visual review

These screenshots record BERTH's public landing page and signed-in workspace layouts at desktop (1440×960) and mobile (390×844), captured from the local development build on 2026-12-19. The workspace uses deterministic browser fixtures; it is a UI review, not a live customer or production session.

The reference was inspected from `ometere123/clearing` at commit `8ff1677d`. BERTH carries over its documented ink and indigo palette, warm ivory canvas, Geist typography, bronze accent, outlined capsule navigation, button treatment, restrained borders and responsive spacing. BERTH keeps its own name, copy, workflow, routes, and OpenMinion/Cortensor integration.

Capture checks: Chromium desktop and mobile screenshots. Landing, showcase, sign-in, registration, recovery and invitation routes had no horizontal overflow at 1920, 1440, 1024, 768 and 390 pixels; axe returned no violations for all six routes at 1440 and 390 pixels. These checks do not claim full application accessibility.

| View | Desktop | Mobile |
|---|---|---|
| Public landing | ![BERTH landing at 1440px](landing-1440.png) | ![BERTH landing at 390px](landing-390.png) |
| Workspace overview | ![BERTH workspace at 1440px](workspace-1440.png) | ![BERTH workspace at 390px](workspace-390.png) |
