export interface Colors {
  bold(value: string): string;
  dim(value: string): string;
  red(value: string): string;
  green(value: string): string;
  yellow(value: string): string;
}

const CODES = {
  bold: 1,
  dim: 2,
  red: 31,
  green: 32,
  yellow: 33,
} as const;

export function createColors(enabled: boolean): Colors {
  const wrap = (code: number, value: string): string =>
    enabled ? `\u001b[${code}m${value}\u001b[0m` : value;

  return {
    bold: (value) => wrap(CODES.bold, value),
    dim: (value) => wrap(CODES.dim, value),
    red: (value) => wrap(CODES.red, value),
    green: (value) => wrap(CODES.green, value),
    yellow: (value) => wrap(CODES.yellow, value),
  };
}

function colorsEnabled(): boolean {
  if (process.env.NO_COLOR !== undefined) return false;
  const force = process.env.FORCE_COLOR;
  if (force === "0") return false;
  if (force === "1" || force === "2" || force === "3") return true;
  return Boolean(process.stdout.isTTY);
}

const colors = createColors(colorsEnabled());
export default colors;
