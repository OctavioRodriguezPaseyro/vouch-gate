export class VouchError extends Error {
  readonly exitCode: number;
  readonly details: string[];

  constructor(message: string, exitCode = 2, details: string[] = []) {
    super(message);
    this.name = "VouchError";
    this.exitCode = exitCode;
    this.details = details;
  }
}
