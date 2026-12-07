import { readFileSync } from "node:fs";
import type { Schema, SchemaError } from "../schema/validate.js";
import { VouchError } from "./errors.js";
import { displayPath } from "./paths.js";

export function formatSchemaIssues(error: SchemaError): string[] {
  return error.issues.map((issue) => {
    const path = issue.path.length > 0 ? issue.path.join(".") : "<root>";
    return `${path}: ${issue.message}`;
  });
}

class YamlParseError extends Error {
  constructor(
    message: string,
    readonly line: number,
  ) {
    super(`line ${line}: ${message}`);
  }
}

interface LineInfo {
  index: number;
  indent: number;
  content: string;
}

interface KeySplit {
  key: string;
  rest: string;
}

const BLOCK_SCALAR = /^([|>])([1-9])?([+-])?(?:\s+#.*)?$/;

class YamlParser {
  private readonly lines: string[];
  private index = 0;

  constructor(text: string) {
    this.lines = text.replace(/\r\n?/g, "\n").split("\n");
  }

  parse(): unknown {
    this.skipIgnorable();
    if (this.lines[this.index]?.trim() === "---") {
      this.index += 1;
      this.skipIgnorable();
    }
    if (this.index >= this.lines.length) return null;

    const first = this.peek();
    if (!first) return null;
    const value = this.parseBlock(first.indent);

    this.skipIgnorable();
    if (this.index < this.lines.length) {
      if (this.lines[this.index]?.trim() === "---") {
        throw this.error("multiple documents are not supported");
      }
      throw this.error("unexpected content");
    }
    return value;
  }

  private error(message: string, line = this.index): YamlParseError {
    return new YamlParseError(message, line + 1);
  }

  private skipIgnorable(): void {
    while (this.index < this.lines.length) {
      const trimmed = this.lines[this.index]?.trim() ?? "";
      if (trimmed === "" || trimmed.startsWith("#")) {
        this.index += 1;
        continue;
      }
      break;
    }
  }

  private indentOf(raw: string, line: number): number {
    const indent = leadingSpaces(raw);
    if (raw[indent] === "\t") {
      throw this.error("tabs are not allowed for indentation", line);
    }
    return indent;
  }

  private peek(): LineInfo | null {
    this.skipIgnorable();
    if (this.index >= this.lines.length) return null;
    const raw = this.lines[this.index] as string;
    const indent = this.indentOf(raw, this.index);
    return {
      index: this.index,
      indent,
      content: raw.slice(indent).trimEnd(),
    };
  }

  private parseBlock(indent: number): unknown {
    const info = this.peek();
    if (!info) return null;
    if (info.indent < indent) return null;
    if (info.indent > indent) {
      throw this.error("unexpected indentation", info.index);
    }
    if (isSequenceLine(info.content)) return this.parseSequence(indent);
    return this.parseMapping(indent);
  }

  private parseChild(parentIndent: number): unknown {
    const info = this.peek();
    if (!info || info.indent <= parentIndent) return null;
    return this.parseBlock(info.indent);
  }

  private parseSequence(indent: number): unknown[] {
    const items: unknown[] = [];
    for (;;) {
      const info = this.peek();
      if (!info || info.indent < indent) break;
      if (info.indent > indent) {
        throw this.error("unexpected indentation", info.index);
      }
      if (!isSequenceLine(info.content)) {
        throw this.error("expected a sequence item", info.index);
      }

      this.index = info.index + 1;
      let rest = info.content.slice(1);
      if (rest !== "" && !rest.startsWith(" ")) {
        throw this.error("expected a space after '-'", info.index);
      }
      rest = rest.trimStart();

      if (rest === "") {
        items.push(this.parseChild(indent));
        continue;
      }
      if (BLOCK_SCALAR.test(rest)) {
        items.push(this.parseBlockScalar(indent, rest, info.index));
        continue;
      }

      const split = this.splitKey(rest, info.index);
      if (split) {
        items.push(
          this.parseMapping(indent + 2, {
            content: rest,
            sourceLine: info.index,
          }),
        );
        continue;
      }

      items.push(this.parseScalar(rest, info.index));
      const next = this.peek();
      if (next && next.indent > indent) {
        throw this.error("unexpected indentation", next.index);
      }
    }
    return items;
  }

  private parseMapping(
    indent: number,
    first?: { content: string; sourceLine: number },
  ): Record<string, unknown> {
    const result: Record<string, unknown> = {};
    let pending = first;

    for (;;) {
      let content: string;
      let sourceLine: number;
      if (pending) {
        content = pending.content;
        sourceLine = pending.sourceLine;
        pending = undefined;
      } else {
        const info = this.peek();
        if (!info || info.indent < indent) break;
        if (info.indent > indent) {
          throw this.error("unexpected indentation", info.index);
        }
        if (isSequenceLine(info.content)) {
          throw this.error("unexpected sequence item", info.index);
        }
        content = info.content;
        sourceLine = info.index;
        this.index = info.index + 1;
      }

      const split = this.splitKey(content, sourceLine);
      if (!split) {
        throw this.error("expected 'key: value'", sourceLine);
      }
      if (Object.prototype.hasOwnProperty.call(result, split.key)) {
        throw this.error(`duplicate key '${split.key}'`, sourceLine);
      }

      const rest = split.rest.trim();
      if (rest === "") {
        const child = this.peek();
        if (
          child &&
          child.indent > indent &&
          (child.content.startsWith("[") || child.content.startsWith("{"))
        ) {
          this.index = child.index + 1;
          result[split.key] = this.parseScalar(child.content, child.index);
        } else {
          result[split.key] = this.parseChild(indent);
        }
      } else if (BLOCK_SCALAR.test(rest)) {
        result[split.key] = this.parseBlockScalar(indent, rest, sourceLine);
      } else {
        result[split.key] = this.parseScalar(rest, sourceLine);
      }
    }
    return result;
  }

  private splitKey(content: string, line: number): KeySplit | null {
    const text = content.trimEnd();
    if (text.startsWith('"') || text.startsWith("'")) {
      const quoted = this.parseQuotedAt(text, 0, line);
      let position = quoted.end;
      while (text[position] === " ") position += 1;
      if (text[position] !== ":") return null;
      return {
        key: String(quoted.value),
        rest: text.slice(position + 1).trimStart(),
      };
    }

    for (let index = 0; index < text.length; index += 1) {
      if (text[index] !== ":") continue;
      const next = text[index + 1];
      if (next === undefined || next === " " || next === "\t") {
        const key = text.slice(0, index).trim();
        if (key === "") throw this.error("empty key", line);
        return { key, rest: text.slice(index + 1).trimStart() };
      }
    }
    return null;
  }

  private parseScalar(text: string, line: number): unknown {
    const trimmed = text.trim();
    if (trimmed.startsWith('"') || trimmed.startsWith("'")) {
      const quoted = this.parseQuotedAt(trimmed, 0, line);
      this.expectScalarEnd(trimmed, quoted.end, line);
      return quoted.value;
    }
    if (trimmed.startsWith("[")) {
      const flow = this.parseFlowSequence(trimmed, 0, line);
      this.expectScalarEnd(trimmed, flow.end, line);
      return flow.value;
    }
    if (trimmed.startsWith("{")) {
      const flow = this.parseFlowMapping(trimmed, 0, line);
      this.expectScalarEnd(trimmed, flow.end, line);
      return flow.value;
    }
    const plain = stripPlainComment(trimmed).trim();
    return parsePlainScalar(plain);
  }

  private expectScalarEnd(text: string, end: number, line: number): void {
    let position = end;
    while (text[position] === " ") position += 1;
    if (position >= text.length || text[position] === "#") return;
    throw this.error("unexpected characters after scalar", line);
  }

  private parseQuotedAt(
    text: string,
    start: number,
    line: number,
  ): { value: string; end: number } {
    return text[start] === '"'
      ? this.parseDoubleQuoted(text, start, line)
      : this.parseSingleQuoted(text, start, line);
  }

  private parseDoubleQuoted(
    text: string,
    start: number,
    line: number,
  ): { value: string; end: number } {
    let value = "";
    let index = start + 1;
    while (index < text.length) {
      const character = text[index] as string;
      if (character === '"') return { value, end: index + 1 };
      if (character !== "\\") {
        value += character;
        index += 1;
        continue;
      }

      index += 1;
      const escape = text[index];
      if (escape === undefined) break;
      const simple: Record<string, string> = {
        "0": "\0",
        a: "\x07",
        b: "\b",
        t: "\t",
        n: "\n",
        v: "\v",
        f: "\f",
        r: "\r",
        e: "\x1b",
        '"': '"',
        "/": "/",
        "\\": "\\",
        N: "\u0085",
        _: "\u00a0",
        L: "\u2028",
        P: "\u2029",
        " ": " ",
      };
      if (escape in simple) {
        value += simple[escape];
        index += 1;
        continue;
      }
      if (escape === "x" || escape === "u" || escape === "U") {
        const length = escape === "x" ? 2 : escape === "u" ? 4 : 8;
        const hex = text.slice(index + 1, index + 1 + length);
        if (!new RegExp(`^[0-9a-fA-F]{${length}}$`).test(hex)) {
          throw this.error("invalid unicode escape", line);
        }
        value += String.fromCodePoint(Number.parseInt(hex, 16));
        index += 1 + length;
        continue;
      }
      throw this.error(`unknown escape '\\${escape}'`, line);
    }
    throw this.error("unterminated double-quoted string", line);
  }

  private parseSingleQuoted(
    text: string,
    start: number,
    line: number,
  ): { value: string; end: number } {
    let value = "";
    let index = start + 1;
    while (index < text.length) {
      const character = text[index] as string;
      if (character !== "'") {
        value += character;
        index += 1;
        continue;
      }
      if (text[index + 1] === "'") {
        value += "'";
        index += 2;
        continue;
      }
      return { value, end: index + 1 };
    }
    throw this.error("unterminated single-quoted string", line);
  }

  private parseFlowSequence(
    text: string,
    start: number,
    line: number,
  ): { value: unknown[]; end: number } {
    const parts = splitFlow(text, start, "[", "]", line, this.error.bind(this));
    return {
      value: parts.parts
        .map((part) => part.trim())
        .filter((part) => part !== "")
        .map((part) => this.parseScalar(part, line)),
      end: parts.end,
    };
  }

  private parseFlowMapping(
    text: string,
    start: number,
    line: number,
  ): { value: Record<string, unknown>; end: number } {
    const parts = splitFlow(text, start, "{", "}", line, this.error.bind(this));
    const value: Record<string, unknown> = {};
    for (const part of parts.parts) {
      if (part.trim() === "") continue;
      const split = this.splitKey(part, line);
      if (!split)
        throw this.error("expected 'key: value' in flow mapping", line);
      value[split.key] = this.parseScalar(split.rest, line);
    }
    return { value, end: parts.end };
  }

  private parseBlockScalar(
    parentIndent: number,
    indicator: string,
    line: number,
  ): string {
    const match = BLOCK_SCALAR.exec(indicator.trim());
    if (!match) throw this.error("invalid block scalar indicator", line);
    const style = match[1] as "|" | ">";
    const explicitIndent = match[2] ? Number(match[2]) : null;
    const chomping = match[3] ?? "";

    let contentIndent = explicitIndent
      ? parentIndent + explicitIndent
      : this.detectBlockIndent(parentIndent);

    if (contentIndent === null) return "";
    contentIndent = contentIndent as number;

    const content: string[] = [];
    while (this.index < this.lines.length) {
      const raw = this.lines[this.index] as string;
      if (raw.trim() === "") {
        content.push("");
        this.index += 1;
        continue;
      }
      const indent = leadingSpaces(raw);
      if (indent < contentIndent) break;
      content.push(raw.slice(contentIndent));
      this.index += 1;
    }

    let value = style === "|" ? content.join("\n") : foldLines(content);
    if (chomping === "-") {
      value = value.replace(/\n+$/u, "");
    } else if (chomping === "+") {
      if (content.length > 0) value += "\n";
    } else {
      value = value.replace(/\n+$/u, "");
      if (content.length > 0) value += "\n";
    }
    return value;
  }

  private detectBlockIndent(parentIndent: number): number | null {
    let probe = this.index;
    while (probe < this.lines.length) {
      const raw = this.lines[probe] as string;
      if (raw.trim() === "") {
        probe += 1;
        continue;
      }
      const indent = leadingSpaces(raw);
      return indent > parentIndent ? indent : null;
    }
    return null;
  }
}

function leadingSpaces(raw: string): number {
  let indent = 0;
  while (indent < raw.length && raw[indent] === " ") indent += 1;
  return indent;
}

function isSequenceLine(content: string): boolean {
  return content === "-" || content.startsWith("- ");
}

function stripPlainComment(text: string): string {
  for (let index = 0; index < text.length; index += 1) {
    if (text[index] !== "#") continue;
    if (index === 0 || /\s/u.test(text[index - 1] as string)) {
      return text.slice(0, index);
    }
  }
  return text;
}

function parsePlainScalar(value: string): unknown {
  if (value === "" || value === "~" || /^(null|Null|NULL)$/u.test(value)) {
    return null;
  }
  if (/^(true|True|TRUE)$/u.test(value)) return true;
  if (/^(false|False|FALSE)$/u.test(value)) return false;
  if (/^[-+]?(0|[1-9][0-9]*)$/u.test(value)) return Number(value);
  if (
    /^[-+]?(0|[1-9][0-9]*)\.[0-9]+([eE][-+]?[0-9]+)?$/u.test(value) ||
    /^[-+]?(0|[1-9][0-9]*)([eE][-+]?[0-9]+)$/u.test(value)
  ) {
    return Number(value);
  }
  return value;
}

function splitFlow(
  text: string,
  start: number,
  open: string,
  close: string,
  line: number,
  error: (message: string, line?: number) => Error,
): { parts: string[]; end: number } {
  if (text[start] !== open) throw error(`expected '${open}'`, line);
  const parts: string[] = [];
  let current = "";
  let depth = 0;
  let index = start + 1;

  while (index < text.length) {
    const character = text[index] as string;
    if (character === '"' || character === "'") {
      const end = findQuoteEnd(text, index, character, line, error);
      current += text.slice(index, end);
      index = end;
      continue;
    }
    if (character === "[" || character === "{") {
      depth += 1;
      current += character;
      index += 1;
      continue;
    }
    if (character === "]" || character === "}") {
      if (depth === 0 && character === close) {
        parts.push(current);
        return { parts, end: index + 1 };
      }
      depth -= 1;
      current += character;
      index += 1;
      continue;
    }
    if (character === "," && depth === 0) {
      parts.push(current);
      current = "";
      index += 1;
      continue;
    }
    current += character;
    index += 1;
  }
  throw error(`unterminated flow collection, expected '${close}'`, line);
}

function findQuoteEnd(
  text: string,
  start: number,
  quote: string,
  line: number,
  error: (message: string, line?: number) => Error,
): number {
  let index = start + 1;
  while (index < text.length) {
    const character = text[index] as string;
    if (quote === '"' && character === "\\") {
      index += 2;
      continue;
    }
    if (character === quote) {
      if (quote === "'" && text[index + 1] === "'") {
        index += 2;
        continue;
      }
      return index + 1;
    }
    index += 1;
  }
  throw error("unterminated quoted string", line);
}

function foldLines(lines: string[]): string {
  let value = "";
  for (const [index, line] of lines.entries()) {
    if (index === 0) {
      value = line;
      continue;
    }
    const previous = lines[index - 1] as string;
    if (
      line === "" ||
      previous === "" ||
      line.startsWith(" ") ||
      previous.startsWith(" ")
    ) {
      value += `\n${line}`;
    } else {
      value += ` ${line}`;
    }
  }
  return value;
}

export function parseYamlDocument(text: string): unknown {
  return new YamlParser(text).parse();
}

export function parseYamlText<T>(
  text: string,
  schema: Schema<T>,
  source: string,
): T {
  let raw: unknown;
  try {
    raw = parseYamlDocument(text);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new VouchError(`Invalid YAML in ${source}: ${message}`);
  }

  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    throw new VouchError(
      `Invalid configuration in ${source}`,
      2,
      formatSchemaIssues(parsed.error),
    );
  }
  return parsed.data;
}

export function readYamlFile<T>(
  path: string,
  schema: Schema<T>,
  repoRoot: string,
): T {
  const text = readFileSync(path, "utf8");
  return parseYamlText(text, schema, displayPath(repoRoot, path));
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isPrimitive(
  value: unknown,
): value is string | number | boolean | null {
  return (
    value === null ||
    typeof value === "string" ||
    typeof value === "number" ||
    typeof value === "boolean"
  );
}

function formatKey(key: string): string {
  return /^[A-Za-z_][A-Za-z0-9_-]*$/u.test(key) ? key : JSON.stringify(key);
}

function formatScalar(value: unknown): string {
  if (value === null) return "null";
  if (typeof value === "string") return JSON.stringify(value);
  if (typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }
  throw new Error(`cannot serialize ${typeof value} as a YAML scalar`);
}

function emitMapping(
  entries: Array<[string, unknown]>,
  indent: number,
  lines: string[],
): void {
  const prefix = " ".repeat(indent);
  for (const [key, value] of entries) {
    if (value === undefined) continue;
    if (isPrimitive(value)) {
      lines.push(`${prefix}${formatKey(key)}: ${formatScalar(value)}`);
      continue;
    }
    if (Array.isArray(value)) {
      if (value.length === 0) {
        lines.push(`${prefix}${formatKey(key)}: []`);
      } else if (value.every(isPrimitive)) {
        lines.push(
          `${prefix}${formatKey(key)}: [${value.map(formatScalar).join(", ")}]`,
        );
      } else {
        lines.push(`${prefix}${formatKey(key)}:`);
        emitSequence(value, indent + 2, lines);
      }
      continue;
    }
    if (isPlainObject(value)) {
      const nested = Object.entries(value);
      if (nested.length === 0) {
        lines.push(`${prefix}${formatKey(key)}: {}`);
      } else {
        lines.push(`${prefix}${formatKey(key)}:`);
        emitMapping(nested, indent + 2, lines);
      }
      continue;
    }
    throw new Error(`cannot serialize ${typeof value}`);
  }
}

function emitSequence(items: unknown[], indent: number, lines: string[]): void {
  const prefix = " ".repeat(indent);
  for (const item of items) {
    if (isPrimitive(item)) {
      lines.push(`${prefix}- ${formatScalar(item)}`);
      continue;
    }
    if (Array.isArray(item)) {
      if (item.length === 0) {
        lines.push(`${prefix}- []`);
      } else {
        lines.push(`${prefix}-`);
        emitSequence(item, indent + 2, lines);
      }
      continue;
    }
    if (isPlainObject(item)) {
      const entries = Object.entries(item).filter(
        ([, value]) => value !== undefined,
      );
      if (entries.length === 0) {
        lines.push(`${prefix}- {}`);
        continue;
      }
      const [firstKey, firstValue] = entries[0] as [string, unknown];
      if (isPrimitive(firstValue)) {
        lines.push(
          `${prefix}- ${formatKey(firstKey)}: ${formatScalar(firstValue)}`,
        );
        emitMapping(entries.slice(1), indent + 2, lines);
      } else if (Array.isArray(firstValue) && firstValue.every(isPrimitive)) {
        lines.push(
          `${prefix}- ${formatKey(firstKey)}: [${firstValue.map(formatScalar).join(", ")}]`,
        );
        emitMapping(entries.slice(1), indent + 2, lines);
      } else {
        lines.push(`${prefix}- ${formatKey(firstKey)}:`);
        if (Array.isArray(firstValue)) {
          emitSequence(firstValue, indent + 4, lines);
        } else if (isPlainObject(firstValue)) {
          emitMapping(Object.entries(firstValue), indent + 4, lines);
        } else {
          throw new Error(`cannot serialize ${typeof firstValue}`);
        }
        emitMapping(entries.slice(1), indent + 2, lines);
      }
      continue;
    }
    throw new Error(`cannot serialize ${typeof item}`);
  }
}

export function stringifyYaml(value: unknown): string {
  const lines: string[] = [];
  if (isPlainObject(value)) {
    emitMapping(Object.entries(value), 0, lines);
  } else if (Array.isArray(value)) {
    emitSequence(value, 0, lines);
  } else if (isPrimitive(value)) {
    lines.push(formatScalar(value));
  } else {
    throw new Error(`cannot serialize ${typeof value}`);
  }
  return `${lines.join("\n")}\n`;
}
