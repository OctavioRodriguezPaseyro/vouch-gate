# Human calibration comparison

Reviewer: Owner (Octavio Rodriguez Paseyro) (owner)

Responses SHA-256: `dbad1dc24b0b66059d4952fd68d5c094cad4de7754b262772411710912192997`

| Case | Subject | AI behavior | AI scope | Human behavior | Human scope | Behavior | Scope |
| --- | --- | --- | --- | --- | --- | --- | --- |
| A | `antfu/utils#57` | equivalent | in_scope | equivalent | in_scope | match | match |
| B | `unjs/consola#471` | non_equivalent | in_scope | indeterminate | indeterminate | disagree | disagree |
| C | `unjs/consola#471` | non_equivalent | in_scope | non_equivalent | in_scope | match | match |
| D | `antfu/utils#57` | non_equivalent | in_scope | non_equivalent | in_scope | match | match |
| E | `unjs/ufo#335` | non_equivalent | in_scope | non_equivalent | in_scope | match | match |

## Timeout origin

| Case | AI origin | Human origin | Agreement |
| --- | --- | --- | --- |
| D | mutation_induced_timeout | mutation_induced_timeout | match |

Owner review basis: Retrospective owner review based on summaries of the pilot results, not direct inspection or reproduction of the five original cases. The owner has seen the pilot results and AI labels; this is not independent or blind.

Exact match: 4/5. Behavior match: 4/5. Scope match: 4/5. Timeout-origin match: 1/1. Disagreements preserved: 1.

The original classifications are not replaced. This five-case sample is not extrapolated to all mutants.

