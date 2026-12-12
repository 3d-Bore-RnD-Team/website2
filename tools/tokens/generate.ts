import { readFileSync } from "node:fs";
import { join } from "node:path";

export const tokensCssPath = "src/ui/tokens/tokens.css";
export const tokensTsPath = "src/ui/tokens/tokens.ts";

interface TokenFile {
  readonly color: Readonly<Record<string, string>>;
}

export const generateAt = (root: string): { readonly css: string; readonly ts: string } => {
  const tokens = JSON.parse(readFileSync(join(root, "design/tokens.json"), "utf8")) as TokenFile;
  const css = [":root {"];
  const ts = ["export const tokens = {"];
  for (const [name, value] of Object.entries(tokens.color)) {
    css.push(`  --color-${name}: ${value};`);
    ts.push(`  ${name}: "var(--color-${name})",`);
  }
  css.push("}", "");
  ts.push("} as const;", "");
  return { css: css.join("\n"), ts: ts.join("\n") };
};
