export function writeReport(target, rows) {
  assertProdGuard(target, "production");
  return rows;
}
