/**
 * RFC 8785-style canonical JSON for the subset Vouch emits:
 * objects, arrays, strings, finite numbers, booleans, and null.
 *
 * This is deliberately small. It is used to bind a bundle to a hash,
 * not to interoperate with arbitrary JSON from untrusted sources.
 */
export function canonicalJson(value: unknown): string {
  if (value === null) return "null";

  switch (typeof value) {
    case "boolean":
      return value ? "true" : "false";
    case "number":
      if (!Number.isFinite(value)) {
        throw new TypeError(`Cannot canonicalize non-finite number: ${value}`);
      }
      return JSON.stringify(value);
    case "string":
      return JSON.stringify(value);
    case "object": {
      if (Array.isArray(value)) {
        return `[${value.map((item) => canonicalJson(item)).join(",")}]`;
      }
      const record = value as Record<string, unknown>;
      const keys = Object.keys(record)
        .filter((key) => record[key] !== undefined)
        .sort();
      const entries = keys.map(
        (key) => `${JSON.stringify(key)}:${canonicalJson(record[key])}`,
      );
      return `{${entries.join(",")}}`;
    }
    default:
      throw new TypeError(`Cannot canonicalize value of type ${typeof value}`);
  }
}
