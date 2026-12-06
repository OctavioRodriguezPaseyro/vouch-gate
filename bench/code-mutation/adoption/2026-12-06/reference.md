# Reference: three completed pilots

These are context, not rows in `runs.csv`. They were not measured under the recurrent-adoption protocol.

Observation class: `external_pilot`. All three were operated by the adapter author; adoption verdict `not_independent`. They are not independent adoption evidence and should not be averaged with `developer_baseline` or `independent_adoption` rows.

| Pilot              | Organization | Mutants | Killed | Survived | No coverage | Timeout | Adapter |     Check | Gate  |
| ------------------ | ------------ | ------: | -----: | -------: | ----------: | ------: | ------: | --------: | ----- |
| `unjs/ufo#335`     | unjs         |       5 |      4 |        1 |           0 |       0 |      6s | pre-check | fail  |
| `unjs/consola#471` | unjs         |      37 |     15 |       18 |           2 |       2 |   23.6s |     249ms | error |
| `antfu/utils#57`   | antfu        |      18 |     13 |        1 |           0 |       4 |   34.6s |     183ms | error |

Ufo predates the normalized check with anchor and environment binding. Consola and Antfu rejected 5/5 integrity attacks each. All three used Vitest. The owner review is retrospective and not independent; it does not estimate adjudicator reliability.
