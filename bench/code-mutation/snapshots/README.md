# Code-mutation snapshots

| Snapshot                          | Tests                       | Runner                      | Purpose                                                 |
| --------------------------------- | --------------------------- | --------------------------- | ------------------------------------------------------- |
| `2026-12-05-initial.md`           | Before behavioral additions | `command`, coverage off     | Initial aggregate; individual mutants were not retained |
| `2026-12-05-command.json` / `.md` | After behavioral additions  | `command`, coverage off     | Exact result set for the command runner                 |
| `2026-12-05-vitest.json` / `.md`  | After behavioral additions  | `vitest`, per-test coverage | Exact result set for the selected-test runner           |

`results.json` / `results.md` in the parent directory are the latest run and use the Vitest runner by default.
