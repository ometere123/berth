# Production registration screenshots

These screenshots were captured from the public Vercel production route `/register` after the `b103d9e2e4f0fda213a13f543e89f0e3b44cfaa6` deployment. They show the unauthenticated, empty registration form; no registration secrets or private workspace values are displayed. The form defaults to zero requests, zero tokens, inference disabled and provider quota unknown.

| Viewport | Capture |
| --- | --- |
| 390 × 960 | [register-390.png](register-390.png) |
| 768 × 960 | [register-768.png](register-768.png) |
| 1024 × 960 | [register-1024.png](register-1024.png) |
| 1440 × 960 | [register-1440.png](register-1440.png) |
| 1920 × 960 | [register-1920.png](register-1920.png) |

The public production route was separately loaded at 390 × 844, 768 × 1024, 1024 × 1024, 1440 × 1000 and 1920 × 1000. Every response was HTTP 200, the page heading was present, and document/body scroll width equaled the viewport width. See the machine-readable [`registration-browser-review`](../../../evidence/hosted/self-service-registration-browser-20261218.json).

Evidence class: `HOSTED_PUBLIC_ROUTE_SCREENSHOT`. These images verify rendering and layout only; they do not prove authenticated execution, provider eligibility, or account quota. The hosted no-provider authentication/lifecycle result is recorded separately in [`self-service-onboarding-20261218.json`](../../../evidence/hosted/self-service-onboarding-20261218.json).
