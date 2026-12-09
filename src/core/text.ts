const ANSI_CSI = /\x1b\[[0-?]*[ -/]*[@-~]/g;
const ANSI_OSC = /\x1b\][^\x07]*(?:\x07|\x1b\\)/g;
const CONTROL = /[\u0000-\u001f\u007f]+/g;

export function oneLine(value: string): string {
  return value
    .replace(ANSI_CSI, "")
    .replace(ANSI_OSC, "")
    .replace(CONTROL, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function escapeInlineMarkdown(value: string): string {
  return oneLine(value).replace(/([\\`*_[\]<>])/g, "\\$1");
}
