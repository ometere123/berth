# Next executable work

Do not stop here. The implementation remains incomplete.

1. Commit and push the current `work` source, then verify GitHub Actions against its exact SHA.
2. Upload the bundled Worker using the authenticated Cloudflare connection; bind D1 and Queue, set Cron/consumer, and install generated secrets as Worker secrets.
3. Create the dedicated native Python Render service from `apps/runner/render.yaml` values and connect its URL/token to the Worker.
4. Create the dedicated Vercel Next.js project with the `apps/web` root and same-origin BFF configuration.
5. Verify health, session/CSRF, persistence, planning, Queue/Cron, and recovery paths with non-inference hosted tests.
6. Query the live D1 grant. If remaining authorization and current account conditions remain safe, run a short genuine OpenMinion-backed Cortensor workflow within the cumulative 30-request/50,000-token grant. Capture its SDK and D1 evidence; do not confuse it with `cortensor-smoke-001`.
7. Run browser, viewport, accessibility, security, regression, and deployment verification. Fix defects and rerun against the release commit.
8. Update each acceptance criterion with exact evidence; complete docs, evidence manifest, screenshots, demo, submission review, and accurate blockers.
