# Agent-native interface and positioning

**Status:** product direction recorded after reviewing the Ataraxy Labs stack
(`sem`, `weave`, `land`, `inspect`) on 2026-12-08. This is not a pivot; it
sharpens what Vouch is for.

## Demand signal

`sem` reached roughly 3.5k stars, 115 forks, 22k npm downloads in 30 days, 682
Homebrew installs in 30 days, and 31 contributors in about ten months. Its
neighboring tools also have traction (`weave` ~1.4k stars, `opensessions` ~1.2k).
`land` is commercial: it merges agent branches, reruns affected tests, and signs
the verdict, with per-minute pricing and a free tier.

The signal is not “users want a claim catalog.” It is:

- zero-setup value in an existing Git repository;
- one verb per question, with `--json` or MCP for agents;
- affected-code and affected-test answers;
- a signed verdict, delivered automatically;
- broad installation channels and fast first-run.

Stars alone are marketing. The independent signals are npm downloads, Homebrew
installs, release-asset downloads, contributors, and a paid adjacent product.

## Vouch's place

Vouch is the **policy and evidence layer for high-risk changes**, not a generic
merge driver, test selector, or CI runner. `sem` and `land` answer “what does
this touch and what should run.” Vouch answers “which invariants must hold, who
owns them, what evidence exists, and can this change be accepted.”

That means:

- Claims remain human-owned. Vouch must not auto-approve a claim from a model or
  a passing test.
- The first run must get cheaper. `vouch check --json` is the agent-friendly
  one-shot: run the selected claims, gate them, return `{ bundle, gate }` and the
  gate exit code.
- JSON is the default interoperability surface. `vouch mcp` is a thin MCP
  adapter over the same commands, not a second product.
- A “signed verdict” needs provenance. Opt-in Ed25519 detached signatures
  (`vouch sign`, `vouch verify --signature`, `vouch gate --require-signature`)
  bind the bundle id, commit, and signer key; hash-only integrity remains the
  default. Sigstore keyless is still future.
- Integrations should consume existing structure, not duplicate it:
  `sem impact`/`sem certify` can suggest affected tests or evidence; `land` can
  provide the merge/test verdict. Vouch adds policy, scope, waivers, approvals,
  and durable evidence for changes that need them.

## MCP adapter

`vouch mcp` speaks newline-delimited JSON-RPC 2.0 on stdin/stdout (MCP stdio transport). It answers `initialize`, `ping`, `tools/list` and `tools/call`; notifications get no response. The tools are `check`, `gate`, `review` and `verify`. Each calls the same command function as the CLI, reports its exit code, and sets `isError` when it is non-zero. Command output is captured so it cannot corrupt the JSON-RPC stream.

```json
{
  "mcpServers": { "vouch": { "command": "npx", "args": ["vouch-gate", "mcp"] } }
}
```

Pin the version in production. There are no signing, approval, or trust-base-mutation tools; `cwd` and `vouchDir` select the repository. `check` and `gate` write the same generated evidence and gate files as the CLI. No runtime dependency was added.

## Non-goals

- Entity-level parsing, semantic merge, or generic test-impact selection.
- Replacing `land`/CI or competing on per-minute runner pricing.
- A dashboard-first product.
- Auto-generating claims that nobody reviewed.
- Presenting a hash-only local bundle as audit-grade provenance.

## Next experiments

1. Map `sem impact --json` output to Vouch claim sources/checks on the Presencia
   pilot and measure whether setup time drops.
2. Add a reviewed “suggest claims” import from existing tests/ADRs; keep the
   human approval step.
3. MCP adapter: shipped as `vouch mcp`; see the section below.
4. H1 follow-through: make a trusted signer the default in the pilot CI,
   document key rotation, and evaluate Sigstore keyless.

The success test is not “more stars.” It is whether a second operator can run
`vouch check --json` on a real PR without the Vouch author translating the
result.
