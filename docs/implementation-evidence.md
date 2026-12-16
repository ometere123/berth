# Implementation evidence and limitations

The owner authorized an initial verification budget of at most 30 Cortensor inference requests and 50,000 total tokens, conditional on verified free entitlement and available quota. This is a ceiling, not a claim of entitlement. OpenAI fallback is disabled and Gemma4 is not authorized. No inference has been performed.

An authenticated GET of the configured Cortensor gateway's `/models` endpoint returned HTTP 200 with `gemma4`, `oss-120b`, `oss-20b`, and `qwen`. A model listing does not establish model authorization, free entitlement, remaining quota, or successful inference. The public Portal documentation describes usage and billing in the account UI; remaining account quota and free entitlement were not established by this check. No key or response content beyond model identifiers is recorded here.

The Python-only finite-horizon CP-SAT component accepts explicit integer bounds and windows, maximizes weighted admission and independently verifies modeled constraints. It does not implement all specified eligibility, rolling-window generation, minimum-change proof, grant, provider or scheduling requirements. Its result does not authorize execution. Simulation and signed envelope primitives are offline building blocks, not live evidence. See tests in `tests/` for exact exercised behavior.

Cloudflare, Render and Vercel connectors responded to read-only account discovery. No BERTH service was present in the Render service list or Vercel project search. No deployment has been made or verified.
