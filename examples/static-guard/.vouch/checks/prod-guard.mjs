#!/usr/bin/env node
// Static check that ignores comments and string literals before looking for a
// production guard. Text-based greps would accept `fixtures/comment-guard.mjs`.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const fixture = process.env.VOUCH_FIXTURE ?? ".vouch/fixtures/good.mjs";
const source = readFileSync(resolve(fixture), "utf8");
const code = stripCommentsAndStrings(source);

const guarded = /\bassertProdGuard\s*\(/.test(code);
const result = {
  status: guarded ? "pass" : "fail",
  code: guarded ? "OK" : "GUARD_MISSING",
  summary: guarded
    ? `production guard found in ${fixture}`
    : `no executable production guard in ${fixture}`,
};
if (process.env.VOUCH_RESULT_FILE) {
  const { writeFileSync } = await import("node:fs");
  writeFileSync(process.env.VOUCH_RESULT_FILE, JSON.stringify(result));
} else {
  console.log(JSON.stringify(result));
}
process.exit(result.status === "pass" ? 0 : 1);

function stripCommentsAndStrings(text) {
  let out = "";
  let state = "code";
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    const next = text[i + 1];
    if (state === "code") {
      if (ch === "/" && next === "/") {
        state = "line";
        i += 1;
        out += "  ";
      } else if (ch === "/" && next === "*") {
        state = "block";
        i += 1;
        out += "  ";
      } else if (ch === "'" || ch === '"' || ch === "`") {
        state = "string";
        out += " ";
      } else {
        out += ch;
      }
    } else if (state === "line") {
      if (ch === "\n") {
        state = "code";
        out += "\n";
      } else {
        out += " ";
      }
    } else if (state === "block") {
      if (ch === "*" && next === "/") {
        state = "code";
        i += 1;
        out += "  ";
      } else {
        out += ch === "\n" ? "\n" : " ";
      }
    } else if (state === "string") {
      if (ch === "\\") {
        i += 1;
        out += "  ";
      } else if (ch === "`") {
        state = "code";
        out += " ";
      } else if (
        (ch === "'" || ch === '"') &&
        text.slice(i - 1, i + 1) !== "\\" + ch
      ) {
        state = "code";
        out += " ";
      } else {
        out += " ";
      }
    }
  }
  return out;
}
