import { describe, expect, it } from "vitest";
import {
  CliError,
  commandAt,
  formatHelp,
  optionStrings,
  parseInvocation,
  type CommandSpec,
} from "../src/core/args.js";

const root: CommandSpec = {
  name: "vouch",
  description: "test cli",
  options: [],
  commands: [
    {
      name: "claims",
      description: "claims",
      options: [],
      commands: [
        {
          name: "import",
          description: "import claims",
          options: [
            {
              key: "catalog",
              long: "catalog",
              valueName: "path",
              multiple: true,
              description: "catalogs",
            },
            {
              key: "out",
              long: "out",
              valueName: "path",
              description: "output",
            },
            { key: "force", long: "force", description: "force" },
          ],
        },
      ],
    },
    {
      name: "run",
      description: "run",
      options: [],
    },
  ],
};

describe("cli argument parser", () => {
  it("routes nested commands and parses variadic options", () => {
    const parsed = parseInvocation(root, [
      "claims",
      "import",
      "--catalog",
      "a.md",
      "b.md",
      "--out",
      "lock.yaml",
    ]);

    expect(parsed.path).toEqual(["claims", "import"]);
    expect(parsed.command?.name).toBe("import");
    expect(optionStrings(parsed.options, "catalog")).toEqual(["a.md", "b.md"]);
    expect(parsed.options.out).toBe("lock.yaml");
  });

  it("accepts global options before or after the command", () => {
    const before = parseInvocation(root, [
      "--cwd",
      "/tmp/repo",
      "run",
      "--vouch-dir",
      ".config",
    ]);
    expect(before.globals).toEqual({ cwd: "/tmp/repo", vouchDir: ".config" });
    expect(before.path).toEqual(["run"]);

    const after = parseInvocation(root, [
      "run",
      "--cwd=/tmp/repo",
      "--vouch-dir=.config",
    ]);
    expect(after.globals).toEqual({ cwd: "/tmp/repo", vouchDir: ".config" });
  });

  it("appends repeated and inline variadic values", () => {
    const parsed = parseInvocation(root, [
      "claims",
      "import",
      "--catalog=a.md",
      "--catalog",
      "b.md",
      "--force",
    ]);
    expect(optionStrings(parsed.options, "catalog")).toEqual(["a.md", "b.md"]);
    expect(parsed.options.force).toBe(true);
  });

  it("reports unknown options and commands", () => {
    expect(() => parseInvocation(root, ["run", "--nope"])).toThrow(CliError);
    expect(() => parseInvocation(root, ["nope"])).toThrow(/unknown command/);
    expect(() => parseInvocation(root, ["claims", "nope"])).toThrow(
      /unknown command/,
    );
  });

  it("reports missing option values and extra arguments", () => {
    expect(() =>
      parseInvocation(root, ["claims", "import", "--catalog"]),
    ).toThrow(/argument missing/);
    expect(() => parseInvocation(root, ["run", "extra"])).toThrow(
      /too many arguments/,
    );
  });

  it("resolves help for commands and the help pseudo-command", () => {
    const flag = parseInvocation(root, ["claims", "import", "--help"]);
    expect(flag.help).toBe(true);
    expect(flag.path).toEqual(["claims", "import"]);

    const help = parseInvocation(root, ["help", "claims"]);
    expect(help.help).toBe(true);
    expect(help.path).toEqual(["claims"]);
  });

  it("formats help with usage, options, and subcommands", () => {
    const help = formatHelp(root, root, []);
    expect(help).toContain("Usage: vouch [options] [command]");
    expect(help).toContain("Commands:");
    expect(help).toContain("claims");
    expect(help).toContain("-h, --help");
  });

  it("exposes commands by path", () => {
    expect(commandAt(root, ["claims", "import"]).name).toBe("import");
    expect(() => commandAt(root, ["missing"])).toThrow(/unknown command/);
  });
});
