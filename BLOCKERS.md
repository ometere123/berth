# Blockers and dependencies

The owner confirmed a dated Free Plan snapshot and authorized 30 attempts / 50,000 tokens. A single direct gateway request succeeded and reported 116 tokens; details and limitations are in `docs/cortensor-observations.md`. The D1 grant ledger is durable, but SDK per-transport enforcement is not integrated. SDK live runs must wait until every potential retry and hidden call reserves against the shared grant. Gemma4 requires team authorization; paid OpenAI use requires separate spending authorization.

The application, hosted control plane and runner, frontend, and most acceptance evidence remain unfinished. The dedicated D1 database exists, but it is not a complete deployed product. See `docs/next-executable-task.md`.
