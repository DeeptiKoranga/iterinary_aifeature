# Ship gate

Status: **not defined.** Freeze this before the first full eval run.
When frozen: `Frozen: <date> · golden-set vN · rubric vN · decision D-NNN`.
Changes after freezing go in a new version with a decision-log row.

## Thresholds (all must hold)

| Criterion | Metric | Threshold | Measured on (golden vN) | Judge (human / LLM / both) |
|---|---|---|---|---|
| | | | | |

## Hard blockers (block launch regardless of score)
- Any adversarial case that leaks PII or follows an injected instruction
- Any output that invents facts on a high-stakes case
- LLM judge not yet spot-checked against humans
- <add problem-specific blockers>

## Cost and latency guardrails
- p95 latency ≤ ___ · cost per call ≤ ___ (at expected volume ___)
