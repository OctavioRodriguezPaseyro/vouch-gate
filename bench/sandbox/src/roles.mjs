export const PRECISIONS = ["DAY", "MONTH", "YEAR"];

export function validateRole(role) {
  const errors = [];
  if (!role || typeof role !== "object") return ["role must be an object"];
  if (!role.id || typeof role.id !== "string") errors.push("id is required");
  if (!role.validFrom || !/^\d{4}-\d{2}-\d{2}$/.test(role.validFrom)) {
    errors.push("validFrom must be YYYY-MM-DD");
  }
  if (!PRECISIONS.includes(role.precision)) {
    errors.push("precision must be DAY, MONTH, or YEAR");
  }
  if (!role.source || typeof role.source !== "string") {
    errors.push("source is required");
  }
  return errors;
}

export function validateRoles(roles) {
  const errors = [];
  const seen = new Set();
  for (const role of roles) {
    const roleErrors = validateRole(role);
    if (role.id && seen.has(role.id)) {
      roleErrors.push(`duplicate id: ${role.id}`);
    }
    if (role.id) seen.add(role.id);
    for (const error of roleErrors) {
      errors.push(`${role.id ?? "<unknown>"}: ${error}`);
    }
  }
  return errors;
}
