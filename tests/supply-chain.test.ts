import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

function read(path: string): string {
  return readFileSync(join(process.cwd(), path), "utf8");
}

describe("supply chain", () => {
  it("pins every action in workflows and the composite action by SHA", () => {
    const paths = [
      ...readdirSync(join(process.cwd(), ".github", "workflows")).map(
        (file) => `.github/workflows/${file}`,
      ),
      "action.yml",
    ];
    const refs = paths.flatMap((path) =>
      [...read(path).matchAll(/uses:\s*([^\s#]+)/g)].map(
        (match) => `${path}: ${match[1]}`,
      ),
    );

    expect(refs.length).toBeGreaterThan(0);
    for (const ref of refs) {
      expect(ref.split(": ")[1], ref).toMatch(
        /^[\w.-]+\/[\w.-]+@[0-9a-f]{40}$/,
      );
    }
  });

  it("requires a verified release tag before publishing", () => {
    const release = read(".github/workflows/release.yml");
    expect(release).toContain("tag:");
    expect(release).toContain("Verify release tag");
    expect(release).toContain("npm run release:check");
    expect(release).toContain("ref: ${{ inputs.tag }}");
    expect(release).toContain("npm publish --provenance");
  });

  it("verifies the tag on tag pushes and keeps Dependabot and CODEOWNERS", () => {
    expect(read(".github/workflows/release-identity.yml")).toContain(
      "Verify tag matches package version",
    );
    expect(read(".github/dependabot.yml")).toContain("github-actions");
    const owners = read(".github/CODEOWNERS");
    expect(owners).toContain("/scripts/");
    expect(owners).toContain("/release.json");
  });
});
