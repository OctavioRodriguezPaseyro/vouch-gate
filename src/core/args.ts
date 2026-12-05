export type OptionValue = string | boolean | string[];
export type OptionValues = Record<string, OptionValue>;

export interface OptionSpec {
  key: string;
  long: string;
  short?: string;
  valueName?: string;
  multiple?: boolean;
  description: string;
}

export interface CommandContext {
  cwd?: string;
  vouchDir?: string;
  path: string[];
}

export interface CommandSpec {
  name: string;
  description: string;
  options: OptionSpec[];
  commands?: CommandSpec[];
  action?: (
    options: OptionValues,
    context: CommandContext,
  ) => void | Promise<void>;
}

export interface ParsedInvocation {
  path: string[];
  command: CommandSpec | null;
  options: OptionValues;
  globals: Pick<CommandContext, "cwd" | "vouchDir">;
  help: boolean;
  version: boolean;
}

export class CliError extends Error {
  constructor(
    message: string,
    readonly helpPath: string[] = [],
  ) {
    super(message);
  }
}

function isOptionToken(token: string): boolean {
  return token.startsWith("-") && token !== "-";
}

export function optionString(
  options: OptionValues,
  key: string,
): string | undefined {
  const value = options[key];
  return typeof value === "string" ? value : undefined;
}

export function optionStrings(
  options: OptionValues,
  key: string,
): string[] | undefined {
  const value = options[key];
  return Array.isArray(value) ? value : undefined;
}

export function optionBool(options: OptionValues, key: string): boolean {
  return options[key] === true;
}

export function commandAt(root: CommandSpec, path: string[]): CommandSpec {
  let current = root;
  for (const name of path) {
    const child = current.commands?.find((command) => command.name === name);
    if (!child) {
      throw new CliError(`unknown command '${name}'`, []);
    }
    current = child;
  }
  return current;
}

function resolveHelpPath(root: CommandSpec, names: string[]): string[] {
  const path: string[] = [];
  let current = root;
  for (const name of names) {
    if (name.startsWith("-")) continue;
    const child = current.commands?.find((command) => command.name === name);
    if (!child) {
      throw new CliError(`unknown command '${name}'`, path);
    }
    path.push(name);
    current = child;
  }
  return path;
}

export function parseInvocation(
  root: CommandSpec,
  argv: string[],
): ParsedInvocation {
  const globals: ParsedInvocation["globals"] = {};
  const rest: string[] = [];
  let help = false;
  let version = false;

  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index];
    if (token === "--") {
      rest.push(...argv.slice(index));
      break;
    }
    if (token === "-h" || token === "--help") {
      help = true;
      continue;
    }
    if (token === "-v" || token === "--version") {
      version = true;
      continue;
    }
    if (token === "--cwd" || token === "--vouch-dir") {
      const value = argv[index + 1];
      if (value === undefined) {
        throw new CliError(`option '${token} <path>' argument missing`);
      }
      globals[token === "--cwd" ? "cwd" : "vouchDir"] = value;
      index += 1;
      continue;
    }
    if (token.startsWith("--cwd=")) {
      globals.cwd = token.slice("--cwd=".length);
      continue;
    }
    if (token.startsWith("--vouch-dir=")) {
      globals.vouchDir = token.slice("--vouch-dir=".length);
      continue;
    }
    rest.push(token);
  }

  if (rest[0] === "help") {
    const path = resolveHelpPath(root, rest.slice(1));
    return {
      path,
      command: commandAt(root, path),
      options: {},
      globals,
      help: true,
      version,
    };
  }

  let current = root;
  const path: string[] = [];
  let index = 0;
  while (index < rest.length && !isOptionToken(rest[index])) {
    const name = rest[index];
    const child = current.commands?.find((command) => command.name === name);
    if (!child) {
      if (current.commands && current.commands.length > 0) {
        throw new CliError(`unknown command '${name}'`, path);
      }
      break;
    }
    current = child;
    path.push(name);
    index += 1;
  }

  const { options, positionals } = parseOptions(
    rest.slice(index),
    current.options,
  );
  if (positionals.length > 0) {
    throw new CliError(
      `too many arguments. Expected 0 arguments but got ${positionals.length}.`,
      path,
    );
  }

  return {
    path,
    command: current,
    options,
    globals,
    help,
    version,
  };
}

export function parseOptions(
  tokens: string[],
  specs: OptionSpec[],
): { options: OptionValues; positionals: string[] } {
  const byLong = new Map(specs.map((spec) => [`--${spec.long}`, spec]));
  const byShort = new Map(
    specs
      .filter((spec) => spec.short)
      .map((spec) => [`-${spec.short as string}`, spec]),
  );
  const options: OptionValues = {};
  const positionals: string[] = [];

  for (let index = 0; index < tokens.length; index += 1) {
    const token = tokens[index];
    if (token === "--") {
      positionals.push(...tokens.slice(index + 1));
      break;
    }
    if (!isOptionToken(token)) {
      positionals.push(token);
      continue;
    }

    let spec: OptionSpec | undefined;
    let inline: string | undefined;
    if (token.startsWith("--")) {
      const equals = token.indexOf("=");
      const name = equals === -1 ? token : token.slice(0, equals);
      spec = byLong.get(name);
      inline = equals === -1 ? undefined : token.slice(equals + 1);
    } else {
      const name = token.slice(0, 2);
      spec = byShort.get(name);
      if (token.length > 2) {
        throw new CliError(`unknown option '${token}'`);
      }
    }

    if (!spec) {
      throw new CliError(`unknown option '${token}'`);
    }

    if (!spec.valueName) {
      if (inline !== undefined) {
        throw new CliError(`option '${token}' does not take a value`);
      }
      options[spec.key] = true;
      continue;
    }

    if (spec.multiple) {
      const values: string[] = Array.isArray(options[spec.key])
        ? (options[spec.key] as string[])
        : [];
      if (inline !== undefined) {
        values.push(inline);
      } else {
        let consumed = 0;
        while (index + 1 < tokens.length && !isOptionToken(tokens[index + 1])) {
          values.push(tokens[index + 1]);
          index += 1;
          consumed += 1;
        }
        if (consumed === 0) {
          throw new CliError(
            `option '--${spec.long} <${spec.valueName}...>' argument missing`,
          );
        }
      }
      options[spec.key] = values;
      continue;
    }

    const value = inline ?? tokens[index + 1];
    if (
      value === undefined ||
      (inline === undefined && isOptionToken(value) && value !== "-")
    ) {
      throw new CliError(
        `option '--${spec.long} <${spec.valueName}>' argument missing`,
      );
    }
    if (inline === undefined) index += 1;
    options[spec.key] = value;
  }

  return { options, positionals };
}

function flagText(spec: OptionSpec): string {
  const suffix = spec.valueName
    ? spec.multiple
      ? ` <${spec.valueName}...>`
      : ` <${spec.valueName}>`
    : "";
  return `--${spec.long}${suffix}`;
}

function wrap(text: string, width: number, indent: string): string {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    if (line.length === 0) {
      line = word;
    } else if (line.length + 1 + word.length <= width) {
      line += ` ${word}`;
    } else {
      lines.push(line);
      line = word;
    }
  }
  if (line.length > 0) lines.push(line);
  return lines.join(`\n${indent}`);
}

export function formatHelp(
  root: CommandSpec,
  command: CommandSpec,
  path: string[],
): string {
  const isRoot = path.length === 0;
  const usage = isRoot
    ? "vouch [options] [command]"
    : `vouch ${path.join(" ")} [options]${
        command.commands && command.commands.length > 0 ? " [command]" : ""
      }`;

  const options: Array<{ flag: string; description: string }> = [];
  if (isRoot) {
    options.push({
      flag: "-v, --version",
      description: "output the version number",
    });
  }
  for (const option of command.options) {
    options.push({ flag: flagText(option), description: option.description });
  }
  options.push({ flag: "-h, --help", description: "display help for command" });

  const optionWidth = Math.max(...options.map((option) => option.flag.length));
  const optionLines = options.map((option) => {
    const prefix = `  ${option.flag.padEnd(optionWidth)}  `;
    return `${prefix}${wrap(option.description, 80, " ".repeat(prefix.length))}`;
  });

  const sections = [`Usage: ${usage}`, command.description];
  sections.push(`Options:\n${optionLines.join("\n")}`);

  if (command.commands && command.commands.length > 0) {
    const nameWidth = Math.max(
      ...command.commands.map((child) => child.name.length),
    );
    const commandLines = command.commands.map((child) => {
      const prefix = `  ${child.name.padEnd(nameWidth)}  `;
      return `${prefix}${wrap(child.description, 80, " ".repeat(prefix.length))}`;
    });
    commandLines.push(
      `${`  ${"help".padEnd(nameWidth)}  `}display help for command`,
    );
    sections.push(`Commands:\n${commandLines.join("\n")}`);
  }

  return sections.join("\n\n");
}
