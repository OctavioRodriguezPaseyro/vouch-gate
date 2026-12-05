import { describe, expect, it } from "vitest";
import {
  CliError,
  commandAt,
  formatHelp,
  optionBool,
  optionString,
  optionStrings,
  parseInvocation,
  parseOptions,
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
    {
      name: "cache",
      description: "cache",
      options: [
        {
          key: "output",
          long: "output",
          short: "o",
          valueName: "path",
          description: "output path",
        },
        {
          key: "quiet",
          long: "quiet",
          short: "q",
          description: "quiet mode",
        },
      ],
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

  it("parses version flags and end-of-options markers", () => {
    expect(parseInvocation(root, ["-v"]).version).toBe(true);
    expect(parseInvocation(root, ["--version"]).version).toBe(true);
    expect(parseInvocation(root, ["-h"]).help).toBe(true);
    expect(() => parseInvocation(root, ["run", "--", "extra"])).toThrow(
      /too many arguments/,
    );
  });

  it("parses short options, booleans, and inline values", () => {
    const parsed = parseInvocation(root, ["cache", "-o", "out.txt", "-q"]);
    expect(parsed.options.output).toBe("out.txt");
    expect(parsed.options.quiet).toBe(true);

    const inline = parseInvocation(root, ["cache", "--output=out.txt"]);
    expect(inline.options.output).toBe("out.txt");
    expect(() => parseInvocation(root, ["cache", "--quiet=yes"])).toThrow(
      /does not take a value/,
    );
    expect(() => parseInvocation(root, ["cache", "-x"])).toThrow(
      /unknown option/,
    );
  });

  it("exposes option accessors", () => {
    expect(optionString({ value: "x" }, "value")).toBe("x");
    expect(optionString({}, "value")).toBeUndefined();
    expect(optionStrings({ values: ["a"] }, "values")).toEqual(["a"]);
    expect(optionStrings({ values: "a" }, "values")).toBeUndefined();
    expect(optionBool({ flag: true }, "flag")).toBe(true);
    expect(optionBool({ flag: false }, "flag")).toBe(false);
    expect(optionBool({}, "flag")).toBe(false);
  });

  it("parses options directly", () => {
    const specs = [
      { key: "flag", long: "flag", description: "flag" },
      { key: "value", long: "value", valueName: "v", description: "value" },
      {
        key: "many",
        long: "many",
        valueName: "v",
        multiple: true,
        description: "many",
      },
    ];
    expect(parseOptions(["--flag"], specs).options.flag).toBe(true);
    expect(parseOptions(["--value", "-"], specs).options.value).toBe("-");
    expect(
      parseOptions(["--many", "a", "b", "--flag"], specs).options.many,
    ).toEqual(["a", "b"]);
    expect(parseOptions(["--", "--flag"], specs).positionals).toEqual([
      "--flag",
    ]);
    expect(() => parseOptions(["--value"], specs)).toThrow(/argument missing/);
    expect(() => parseOptions(["--flag=1"], specs)).toThrow(
      /does not take a value/,
    );
  });

  it("formats help for a leaf command", () => {
    const help = formatHelp(root, commandAt(root, ["claims", "import"]), [
      "claims",
      "import",
    ]);
    expect(help).toContain("Usage: vouch claims import [options]");
    expect(help).toContain("--catalog <path...>");
    expect(help).toContain("import claims");
  });

  it("exposes commands by path", () => {
    expect(commandAt(root, ["claims", "import"]).name).toBe("import");
    expect(() => commandAt(root, ["missing"])).toThrow(/unknown command/);
  });
});
