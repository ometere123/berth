# Workload acceptance criteria

Workload intent and acceptance checks serve different purposes. Intent is natural language for the OpenMinion agent. Each acceptance check is a bounded deterministic predicate evaluated against the typed output after the agent returns. The model cannot mark its own criteria as passed.

## Supported predicates

- `citation:valid` — at least one citation is present and every citation is a source ID in BERTH's reviewed corpus.
- `citation:berth:<topic>:v1` — the output cites that exact reviewed source ID, for example `citation:berth:release:v1`.
- `text:contains:<phrase>` / `text:excludes:<phrase>` — case-insensitive phrase check against the pack's human-readable output fields.
- `field:<name>:present` — a supported scalar output field is a non-empty string.
- `field:<name>:equals:<value>` — a supported scalar output field equals a value, ignoring case.
- `field:<name>:one_of:<value>|<value>` — a supported scalar output field matches one listed value, ignoring case.
- `array:<name>:present` — a supported typed array exists.
- `array:<name>:nonempty` — a supported typed array contains at least one item.
- `array:<name>:contains:<phrase>` — one array item contains the phrase, ignoring case.
- `uncertainty:explicit` — documentation/release outputs list an unknown or caveat; incident outputs list a missing fact.
- `schema:typed` — all required top-level fields for the selected typed pack are present.
- `no-side-effects` — incident intake only; it requires the runner's sole registered tool to remain the local read-only reference lookup and rejects action-like output fields.

Scalar and array names are checked against the selected adapter's output schema when a workload is saved. Unsupported or malformed criteria are rejected before inference. The runner also validates them before constructing an OpenMinion runtime and returns an explicit `UNSUPPORTED` check if called outside the normal control-plane path.

## Evaluation and limits

Each submitted criterion produces its own `PASS`, `FAIL`, or `UNSUPPORTED` record. A job is successful only when its typed output and generic source checks pass and every submitted criterion has a matching `PASS`. Failed or unsupported output is retained for review, is not profiled as a successful workload, and is not represented as a successful run receipt.

These predicates provide repeatable checks for explicit fields, citations, text, lists, uncertainty and the incident tool boundary. They do not establish semantic truth or prove that every generated sentence is entailed by a cited source. Owners should use narrow, testable checks and inspect evidence for high-impact decisions.

The workload studio includes templates and examples. Existing human-readable template phrases are mapped to their equivalent deterministic check for compatibility; arbitrary prose is not silently treated as a passing criterion.
