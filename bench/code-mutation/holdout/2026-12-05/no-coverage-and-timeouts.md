# No-coverage and timeout analysis

These cases are outside the 24-case adjudication sample. They are not equivalent mutants and not passes.

| Target        | No coverage | Timeouts |
| ------------- | ----------: | -------: |
| claim-graph   |          37 |        0 |
| claim-sources |           0 |        0 |
| sources       |           2 |        0 |
| claim-doctor  |          13 |        1 |

## Cases

| Target       | Status     | Line | Mutator               | Source line                                                                            |
| ------------ | ---------- | ---: | --------------------- | -------------------------------------------------------------------------------------- |
| claim-graph  | NoCoverage |   46 | BooleanLiteral        | `if (existing.missing && !node.missing) {`                                             |
| claim-graph  | NoCoverage |   46 | BlockStatement        | `if (existing.missing && !node.missing) {`                                             |
| claim-graph  | NoCoverage |   47 | CallExpression        | `nodes.set(node.id, node);`                                                            |
| claim-graph  | NoCoverage |   57 | ConditionalExpression | `if (!existing \|\| (!existing.declared && edge.declared)) {`                          |
| claim-graph  | NoCoverage |   57 | LogicalOperator       | `if (!existing \|\| (!existing.declared && edge.declared)) {`                          |
| claim-graph  | NoCoverage |   57 | BooleanLiteral        | `if (!existing \|\| (!existing.declared && edge.declared)) {`                          |
| claim-graph  | NoCoverage |  176 | BlockStatement        | `export function renderClaimGraphDot(graph: ClaimGraph): string {`                     |
| claim-graph  | NoCoverage |  177 | ArrayDeclaration      | `const lines = ["digraph claims {", "  rankdir=LR;"];`                                 |
| claim-graph  | NoCoverage |  177 | StringLiteral         | `const lines = ["digraph claims {", "  rankdir=LR;"];`                                 |
| claim-graph  | NoCoverage |  177 | StringLiteral         | `const lines = ["digraph claims {", "  rankdir=LR;"];`                                 |
| claim-graph  | NoCoverage |  178 | BlockStatement        | `for (const node of graph.nodes) {`                                                    |
| claim-graph  | NoCoverage |  180 | ConditionalExpression | `node.type === "claim"`                                                                |
| claim-graph  | NoCoverage |  180 | ConditionalExpression | `node.type === "claim"`                                                                |
| claim-graph  | NoCoverage |  180 | EqualityOperator      | `node.type === "claim"`                                                                |
| claim-graph  | NoCoverage |  180 | StringLiteral         | `node.type === "claim"`                                                                |
| claim-graph  | NoCoverage |  181 | StringLiteral         | `? "box"`                                                                              |
| claim-graph  | NoCoverage |  182 | ConditionalExpression | `: node.type === "check"`                                                              |
| claim-graph  | NoCoverage |  182 | ConditionalExpression | `: node.type === "check"`                                                              |
| claim-graph  | NoCoverage |  182 | EqualityOperator      | `: node.type === "check"`                                                              |
| claim-graph  | NoCoverage |  182 | StringLiteral         | `: node.type === "check"`                                                              |
| claim-graph  | NoCoverage |  183 | StringLiteral         | `? "ellipse"`                                                                          |
| claim-graph  | NoCoverage |  184 | ConditionalExpression | `: node.type === "fixture"`                                                            |
| claim-graph  | NoCoverage |  184 | ConditionalExpression | `: node.type === "fixture"`                                                            |
| claim-graph  | NoCoverage |  184 | EqualityOperator      | `: node.type === "fixture"`                                                            |
| claim-graph  | NoCoverage |  184 | StringLiteral         | `: node.type === "fixture"`                                                            |
| claim-graph  | NoCoverage |  185 | StringLiteral         | `? "note"`                                                                             |
| claim-graph  | NoCoverage |  186 | StringLiteral         | `: "folder";`                                                                          |
| claim-graph  | NoCoverage |  188 | StringLiteral         | `` "${dotEscape(node.id)}" [label="${dotEscape(node.label)}", shape=${shape}];`,`      |
| claim-graph  | NoCoverage |  191 | BlockStatement        | `for (const edge of graph.edges) {`                                                    |
| claim-graph  | NoCoverage |  193 | StringLiteral         | `` "${dotEscape(edge.from)}" -> "${dotEscape(edge.to)}" [label="${edge.relation}"];`,` |
| claim-graph  | NoCoverage |  196 | StringLiteral         | `lines.push("}");`                                                                     |
| claim-graph  | NoCoverage |  197 | StringLiteral         | `return `${lines.join("\n")}\n`;`                                                      |
| claim-graph  | NoCoverage |  197 | StringLiteral         | `return `${lines.join("\n")}\n`;`                                                      |
| claim-graph  | NoCoverage |  200 | BlockStatement        | `function dotEscape(value: string): string {`                                          |
| claim-graph  | NoCoverage |  202 | StringLiteral         | `.replace(/\\/g, "\\\\")`                                                              |
| claim-graph  | NoCoverage |  203 | StringLiteral         | `.replace(/"/g, '\\"')`                                                                |
| claim-graph  | NoCoverage |  204 | StringLiteral         | `.replace(/\n/g, "\\n");`                                                              |
| sources      | NoCoverage |   24 | StringLiteral         | `const key = `${conflict.code}:${claim.id}:${conflict.path ?? ""}`;`                   |
| sources      | NoCoverage |   30 | StringLiteral         | `path: conflict.path ?? "",`                                                           |
| claim-doctor | NoCoverage |  214 | BlockStatement        | `for (const conflict of normalized.conflicts) {`                                       |
| claim-doctor | NoCoverage |  215 | ObjectLiteral         | `claimDiagnostics.push({`                                                              |
| claim-doctor | NoCoverage |  217 | StringLiteral         | `severity: "warning",`                                                                 |
| claim-doctor | NoCoverage |  267 | StringLiteral         | `claim.owner === "human" ? "approved" : "pending";`                                    |
| claim-doctor | NoCoverage |  268 | BlockStatement        | `if (approval === "pending") {`                                                        |
| claim-doctor | NoCoverage |  269 | ObjectLiteral         | `claimDiagnostics.push({`                                                              |
| claim-doctor | NoCoverage |  270 | StringLiteral         | `code: "APPROVAL_PENDING",`                                                            |
| claim-doctor | NoCoverage |  271 | StringLiteral         | `severity: "warning",`                                                                 |
| claim-doctor | NoCoverage |  272 | StringLiteral         | `message: `${claim.id}: claim owner is ${claim.owner}, not human`,`                    |
| claim-doctor | NoCoverage |  280 | BlockStatement        | `} else if (approval === "pending") {`                                                 |
| claim-doctor | NoCoverage |  281 | StringLiteral         | `summary = "pending";`                                                                 |
| claim-doctor | NoCoverage |  315 | StringLiteral         | ``${a.claim_id ?? ""}\u0000${a.code}\u0000${a.message}`.localeCompare(`                |
| claim-doctor | NoCoverage |  316 | StringLiteral         | ``${b.claim_id ?? ""}\u0000${b.code}\u0000${b.message}`,`                              |
| claim-doctor | Timeout    |  146 | CallExpression        | `state.set(id, 1);`                                                                    |

## Interpretation

No-coverage mutants are code paths without a related test. They need either a new test or an explicit decision that the behavior is not covered by the claim. Timeouts need investigation of the mutation or harness, not classification as equivalent.
