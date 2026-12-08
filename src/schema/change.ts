import {
  defineSchema,
  expectArray,
  expectLiteral,
  expectRecord,
  expectString,
  INVALID,
  optionalField,
  optionalValue,
  parseWithSchema,
  rejectUnknownKeys,
  withDefault,
  type Parser,
} from "./validate.js";

export interface Scope {
  allow: string[];
  deny: string[];
}

const parseNonEmptyString: Parser<string> = (value, path, context) =>
  expectString(value, path, context, { min: 1 });

const parseStringArray: Parser<string[]> = (value, path, context) =>
  expectArray(value, path, context, parseNonEmptyString);

export const ScopeSchema = defineSchema<Scope>((value, path, context) => {
  const record = expectRecord(value, path, context);
  if (record === INVALID) return INVALID;
  rejectUnknownKeys(record, ["allow", "deny"], path, context);

  const allow = expectArray(
    record.allow,
    [...path, "allow"],
    context,
    parseNonEmptyString,
    {
      min: 1,
      minMessage: "scope.allow must contain at least one glob",
    },
  );
  const deny = withDefault(
    record.deny,
    [...path, "deny"],
    context,
    parseStringArray,
    () => [],
  );

  if (allow === INVALID || deny === INVALID) return INVALID;
  return { allow, deny };
});

export interface ChangeFile {
  version: 1;
  task: string;
  title?: string;
  scope: Scope;
  claims: string[];
  assumptions: string[];
  not_covered: string[];
  trusted_base: string[];
  rollback?: string;
}

export const ChangeFileSchema = defineSchema<ChangeFile>(
  (value, path, context) => {
    const record = expectRecord(value, path, context);
    if (record === INVALID) return INVALID;
    rejectUnknownKeys(
      record,
      [
        "version",
        "task",
        "title",
        "scope",
        "claims",
        "assumptions",
        "not_covered",
        "trusted_base",
        "rollback",
      ],
      path,
      context,
    );

    const version = expectLiteral(
      record.version,
      [...path, "version"],
      context,
      1,
    );
    const task = expectString(record.task, [...path, "task"], context, {
      min: 1,
      minMessage: "task is required",
    });
    const title = optionalValue(
      record.title,
      [...path, "title"],
      context,
      (entry, entryPath, entryContext) =>
        expectString(entry, entryPath, entryContext),
    );
    const scope = parseWithSchema(
      ScopeSchema,
      record.scope,
      [...path, "scope"],
      context,
    );
    const claims = withDefault(
      record.claims,
      [...path, "claims"],
      context,
      parseStringArray,
      () => [],
    );
    const assumptions = withDefault(
      record.assumptions,
      [...path, "assumptions"],
      context,
      parseStringArray,
      () => [],
    );
    const notCovered = withDefault(
      record.not_covered,
      [...path, "not_covered"],
      context,
      parseStringArray,
      () => [],
    );
    const trustedBase = withDefault(
      record.trusted_base,
      [...path, "trusted_base"],
      context,
      parseStringArray,
      () => [],
    );
    const rollback = optionalValue(
      record.rollback,
      [...path, "rollback"],
      context,
      (entry, entryPath, entryContext) =>
        expectString(entry, entryPath, entryContext),
    );

    if (
      version === INVALID ||
      task === INVALID ||
      title === INVALID ||
      scope === INVALID ||
      claims === INVALID ||
      assumptions === INVALID ||
      notCovered === INVALID ||
      trustedBase === INVALID ||
      rollback === INVALID
    ) {
      return INVALID;
    }

    return {
      version,
      task,
      ...optionalField("title", title),
      scope,
      claims,
      assumptions,
      not_covered: notCovered,
      trusted_base: trustedBase,
      ...optionalField("rollback", rollback),
    };
  },
);
