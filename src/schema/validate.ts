export type PathSegment = string | number;
export type Path = readonly PathSegment[];

export interface SchemaIssue {
  path: PathSegment[];
  message: string;
}

export interface SchemaError {
  issues: SchemaIssue[];
}

export type SafeParseResult<T> =
  | { success: true; data: T }
  | { success: false; error: SchemaError };

export interface Schema<T> {
  safeParse(value: unknown): SafeParseResult<T>;
}

export const INVALID = Symbol("invalid");
export type Validated<T> = T | typeof INVALID;
export type Parser<T> = (
  value: unknown,
  path: Path,
  context: Context,
) => Validated<T>;

export class Context {
  readonly issues: SchemaIssue[] = [];

  add(path: Path, message: string): void {
    this.issues.push({ path: [...path], message });
  }
}

export function defineSchema<T>(parser: Parser<T>): Schema<T> {
  return {
    safeParse(value: unknown): SafeParseResult<T> {
      const context = new Context();
      const parsed = parser(value, [], context);
      if (parsed === INVALID || context.issues.length > 0) {
        return {
          success: false,
          error: {
            issues:
              context.issues.length > 0
                ? context.issues
                : [{ path: [], message: "invalid value" }],
          },
        };
      }
      return { success: true, data: parsed };
    },
  };
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function expectRecord(
  value: unknown,
  path: Path,
  context: Context,
): Record<string, unknown> | typeof INVALID {
  if (!isRecord(value)) {
    context.add(path, "expected an object");
    return INVALID;
  }
  return value;
}

interface StringOptions {
  min?: number;
  minMessage?: string;
  pattern?: RegExp;
  patternMessage?: string;
}

export function rejectUnknownKeys(
  record: Record<string, unknown>,
  allowed: readonly string[],
  path: Path,
  context: Context,
): void {
  const allowedKeys = new Set(allowed);
  for (const key of Object.keys(record)) {
    if (!allowedKeys.has(key)) {
      context.add([...path, key], "unknown key");
    }
  }
}

export function expectString(
  value: unknown,
  path: Path,
  context: Context,
  options: StringOptions = {},
): string | typeof INVALID {
  if (typeof value !== "string") {
    context.add(path, "expected a string");
    return INVALID;
  }
  if (options.min !== undefined && value.length < options.min) {
    context.add(
      path,
      options.minMessage ?? `expected at least ${options.min} character(s)`,
    );
    return INVALID;
  }
  if (options.pattern && !options.pattern.test(value)) {
    context.add(path, options.patternMessage ?? "invalid format");
    return INVALID;
  }
  return value;
}

interface NumberOptions {
  integer?: boolean;
  min?: number;
  max?: number;
  minMessage?: string;
  maxMessage?: string;
}

export function expectNumber(
  value: unknown,
  path: Path,
  context: Context,
  options: NumberOptions = {},
): number | typeof INVALID {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    context.add(path, "expected a number");
    return INVALID;
  }
  if (options.integer && !Number.isInteger(value)) {
    context.add(path, "expected an integer");
    return INVALID;
  }
  if (options.min !== undefined && value < options.min) {
    context.add(path, options.minMessage ?? `expected at least ${options.min}`);
    return INVALID;
  }
  if (options.max !== undefined && value > options.max) {
    context.add(path, options.maxMessage ?? `expected at most ${options.max}`);
    return INVALID;
  }
  return value;
}

export function expectBoolean(
  value: unknown,
  path: Path,
  context: Context,
): boolean | typeof INVALID {
  if (typeof value !== "boolean") {
    context.add(path, "expected a boolean");
    return INVALID;
  }
  return value;
}

export function expectEnum<T extends string>(
  value: unknown,
  path: Path,
  context: Context,
  values: readonly T[],
): T | typeof INVALID {
  if (typeof value !== "string" || !values.includes(value as T)) {
    context.add(path, `expected one of: ${values.join(", ")}`);
    return INVALID;
  }
  return value as T;
}

export function expectLiteral<T extends string | number | boolean>(
  value: unknown,
  path: Path,
  context: Context,
  expected: T,
): T | typeof INVALID {
  if (value !== expected) {
    context.add(path, `expected ${JSON.stringify(expected)}`);
    return INVALID;
  }
  return expected;
}

interface ArrayOptions {
  min?: number;
  minMessage?: string;
}

export function expectArray<T>(
  value: unknown,
  path: Path,
  context: Context,
  item: Parser<T>,
  options: ArrayOptions = {},
): T[] | typeof INVALID {
  if (!Array.isArray(value)) {
    context.add(path, "expected an array");
    return INVALID;
  }
  if (options.min !== undefined && value.length < options.min) {
    context.add(
      path,
      options.minMessage ?? `expected at least ${options.min} item(s)`,
    );
    return INVALID;
  }

  const parsed: T[] = [];
  let valid = true;
  for (const [index, entry] of value.entries()) {
    const result = item(entry, [...path, index], context);
    if (result === INVALID) {
      valid = false;
    } else {
      parsed.push(result);
    }
  }
  return valid ? parsed : INVALID;
}

export function expectRecordOf<T>(
  value: unknown,
  path: Path,
  context: Context,
  item: Parser<T>,
): Record<string, T> | typeof INVALID {
  const record = expectRecord(value, path, context);
  if (record === INVALID) return INVALID;

  const parsed: Record<string, T> = {};
  let valid = true;
  for (const [key, entry] of Object.entries(record)) {
    const result = item(entry, [...path, key], context);
    if (result === INVALID) {
      valid = false;
    } else {
      parsed[key] = result;
    }
  }
  return valid ? parsed : INVALID;
}

export function optionalValue<T>(
  value: unknown,
  path: Path,
  context: Context,
  parser: Parser<T>,
): T | undefined | typeof INVALID {
  if (value === undefined) return undefined;
  return parser(value, path, context);
}

export function withDefault<T>(
  value: unknown,
  path: Path,
  context: Context,
  parser: Parser<T>,
  fallback: T | (() => T),
): T | typeof INVALID {
  if (value === undefined) {
    return typeof fallback === "function" ? (fallback as () => T)() : fallback;
  }
  return parser(value, path, context);
}

export function anyOf<T>(
  value: unknown,
  path: Path,
  context: Context,
  parsers: readonly Parser<T>[],
): T | typeof INVALID {
  for (const parser of parsers) {
    const child = new Context();
    const result = parser(value, path, child);
    if (result !== INVALID) return result;
  }
  context.add(path, "expected one of the allowed shapes");
  return INVALID;
}

export function optionalField<K extends string, V>(
  key: K,
  value: V | undefined,
): Partial<Record<K, V>> {
  return (value === undefined ? {} : { [key]: value }) as Partial<
    Record<K, V>
  >;
}

export function parseWithSchema<T>(
  schema: Schema<T>,
  value: unknown,
  path: Path,
  context: Context,
): T | typeof INVALID {
  const result = schema.safeParse(value);
  if (result.success) return result.data;
  for (const issue of result.error.issues) {
    context.add([...path, ...issue.path], issue.message);
  }
  return INVALID;
}

export function parserFor<T>(schema: Schema<T>): Parser<T> {
  return (value, path, context) =>
    parseWithSchema(schema, value, path, context);
}
